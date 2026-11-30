import 'server-only';

import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { enviarTemplateWhatsapp, ERRO_WHATSAPP_SEM_PROVEDOR } from './cliente';
import { paraNumeroWhatsapp } from './telefone';
import { componentesCodigoVerificacao, idiomaDoTemplate, TEMPLATES_WHATSAPP } from './templates';

/**
 * Verificação do celular por código no WhatsApp (SPEC §110.4). Confirma o `users.phone` do
 * usuário logado: envia um código de 6 dígitos pelo template de autenticação e, conferido o
 * código, grava `users.phone_verificado = phone` e `phone_verificado_em`.
 *
 * Limites: código vale 10 min e aceita 5 tentativas; novo código só depois de 60 s e no máximo
 * 5 envios por hora por usuário. Um código novo substitui o anterior. Só o hash é guardado.
 */

export const VALIDADE_CODIGO_MIN = 10;
export const MAX_TENTATIVAS_CODIGO = 5;
export const INTERVALO_REENVIO_S = 60;
const MAX_ENVIOS_HORA = 5;

export type EnviarCodigoResult =
  | { ok: true; expiraEm: string; reenvioEm: string; telefone: string }
  | { ok: false; error: 'sem_telefone' | 'telefone_invalido' | 'ja_verificado' | 'aguarde' | 'limite_hora' | 'envio_falhou' | 'erro'; reenvioEm?: string };

export type ConfirmarCodigoResult =
  | { ok: true }
  | { ok: false; error: 'codigo_invalido' | 'sem_codigo' | 'expirado' | 'tentativas_esgotadas' | 'telefone_mudou' | 'erro'; restantes?: number };

const hashCodigo = (id: string, codigo: string) => createHash('sha256').update(`${id}:${codigo}`).digest('hex');

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function statusVerificacaoWhatsapp(userId: string): Promise<{ telefone: string | null; verificado: boolean; verificadoEm: string | null }> {
  const { data } = await supabaseAdmin
    .from('users')
    .select('phone, phone_verificado, phone_verificado_em')
    .eq('id', userId)
    .maybeSingle();
  const verificado = !!data?.phone && data.phone === data.phone_verificado;
  return { telefone: data?.phone ?? null, verificado, verificadoEm: verificado ? (data?.phone_verificado_em ?? null) : null };
}

export async function enviarCodigoVerificacao(userId: string): Promise<EnviarCodigoResult> {
  const { data: user, error: erroUser } = await supabaseAdmin
    .from('users')
    .select('phone, phone_verificado, idioma')
    .eq('id', userId)
    .maybeSingle();
  if (erroUser || !user) return { ok: false, error: 'erro' };
  if (!user.phone) return { ok: false, error: 'sem_telefone' };
  if (!paraNumeroWhatsapp(user.phone)) return { ok: false, error: 'telefone_invalido' };
  if (user.phone === user.phone_verificado) return { ok: false, error: 'ja_verificado' };

  // Limites de envio.
  const umaHoraAtras = new Date(Date.now() - 3_600_000).toISOString();
  const { data: recentes } = await supabaseAdmin
    .from('verificacao_whatsapp')
    .select('criado_em')
    .eq('user_id', userId)
    .gte('criado_em', umaHoraAtras)
    .order('criado_em', { ascending: false });
  const ultimo = recentes?.[0]?.criado_em ? new Date(recentes[0].criado_em).getTime() : 0;
  const liberadoEm = ultimo + INTERVALO_REENVIO_S * 1000;
  if (Date.now() < liberadoEm) return { ok: false, error: 'aguarde', reenvioEm: new Date(liberadoEm).toISOString() };
  if ((recentes?.length ?? 0) >= MAX_ENVIOS_HORA) return { ok: false, error: 'limite_hora' };

  // Código anterior ainda pendente deixa de valer.
  await supabaseAdmin
    .from('verificacao_whatsapp')
    .update({ status: 'substituido' })
    .eq('user_id', userId)
    .eq('status', 'enviado');

  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const id = crypto.randomUUID();
  const expiraEm = new Date(Date.now() + VALIDADE_CODIGO_MIN * 60_000).toISOString();
  const { error: erroInsert } = await supabaseAdmin.from('verificacao_whatsapp').insert({
    id,
    user_id: userId,
    telefone: user.phone,
    codigo_hash: hashCodigo(id, codigo),
    expira_em: expiraEm,
  });
  if (erroInsert) {
    console.error('[whatsapp/verificacao] insert', userId, erroInsert.message);
    return { ok: false, error: 'erro' };
  }

  const { meta } = idiomaDoTemplate('codigoVerificacao', user.idioma);
  const r = await enviarTemplateWhatsapp({
    telefone: user.phone,
    template: TEMPLATES_WHATSAPP.codigoVerificacao.nome,
    idioma: meta,
    componentes: componentesCodigoVerificacao(codigo),
  });
  if (!r.ok) {
    const erro = r.error === 'no_provider' ? ERRO_WHATSAPP_SEM_PROVEDOR : r.error;
    await supabaseAdmin.from('verificacao_whatsapp').update({ status: 'falhou', erro }).eq('id', id);
    console.error('[whatsapp/verificacao] envio', userId, erro);
    return { ok: false, error: 'envio_falhou' };
  }
  await supabaseAdmin.from('verificacao_whatsapp').update({ ticket_id: r.messageId ?? r.ticketId }).eq('id', id);

  return {
    ok: true,
    expiraEm,
    reenvioEm: new Date(Date.now() + INTERVALO_REENVIO_S * 1000).toISOString(),
    telefone: user.phone,
  };
}

export async function confirmarCodigoVerificacao(userId: string, codigoDigitado: string): Promise<ConfirmarCodigoResult> {
  const codigo = codigoDigitado.replace(/\D/g, '');
  if (codigo.length !== 6) return { ok: false, error: 'codigo_invalido' };

  const { data: item } = await supabaseAdmin
    .from('verificacao_whatsapp')
    .select('id, telefone, codigo_hash, expira_em, tentativas')
    .eq('user_id', userId)
    .eq('status', 'enviado')
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!item) return { ok: false, error: 'sem_codigo' };
  if (new Date(item.expira_em).getTime() <= Date.now()) return { ok: false, error: 'expirado' };
  if (item.tentativas >= MAX_TENTATIVAS_CODIGO) return { ok: false, error: 'tentativas_esgotadas' };

  // Conta a tentativa antes de conferir — UPDATE condicional: duas requisições simultâneas não
  // ganham tentativas extras.
  const { data: contada } = await supabaseAdmin
    .from('verificacao_whatsapp')
    .update({ tentativas: item.tentativas + 1 })
    .eq('id', item.id)
    .eq('tentativas', item.tentativas)
    .select('id')
    .maybeSingle();
  if (!contada) return { ok: false, error: 'erro' };

  if (!iguais(hashCodigo(item.id, codigo), item.codigo_hash)) {
    const restantes = MAX_TENTATIVAS_CODIGO - (item.tentativas + 1);
    return { ok: false, error: restantes > 0 ? 'codigo_invalido' : 'tentativas_esgotadas', restantes };
  }

  const { data: user } = await supabaseAdmin.from('users').select('phone').eq('id', userId).maybeSingle();
  if (!user?.phone || user.phone !== item.telefone) return { ok: false, error: 'telefone_mudou' };

  const agora = new Date().toISOString();
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    supabaseAdmin.from('verificacao_whatsapp').update({ status: 'verificado', verificado_em: agora }).eq('id', item.id),
    supabaseAdmin.from('users').update({ phone_verificado: item.telefone, phone_verificado_em: agora }).eq('id', userId),
  ]);
  if (e1 || e2) {
    console.error('[whatsapp/verificacao] confirmar', userId, e1?.message ?? e2?.message);
    return { ok: false, error: 'erro' };
  }
  return { ok: true };
}
