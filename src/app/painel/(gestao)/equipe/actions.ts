'use server';

import { normalizarTelefoneMembro, telefoneMembroValido } from '@/lib/telefone-membro';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { notificarConviteEquipe } from '@/lib/emails/equipe-convite';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { onlyDigits, isValidCPF } from '@/lib/validators';
import { deleteFromR2, buildKeyFromUrl } from '@/lib/r2';
import { apagarArquivoDocumento } from '@/lib/documentos/arquivo-server';
import { validarDocumentoEquipe, type DocumentoEstrangeiroEquipe } from '@/lib/equipe-documento';
import type { EquipeFuncao } from '@/types/supabase';

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────

export type MembroFormPayload = {
  nome_completo: string;
  /** Vazio quando `estrangeiro` está preenchido. */
  cpf: string;
  /** Membro sem CPF (estrangeiro): passaporte ou registro de identificação — SPEC §104. */
  estrangeiro?: DocumentoEstrangeiroEquipe | null;
  email: string;
  telefone: string;
  /** Papel na embarcação (marinheiro, capitão, auxiliar) — opcional. */
  funcao: EquipeFuncao | '';
  /** Embarcações em que o membro é indicado como atendente. */
  embarcacaoIds: string[];
  /** Conta da plataforma a vincular (opcional). */
  vincularUserId?: string | null;
  /**
   * Painel da equipe (SPEC §122): a conta vinculada vê as reservas das embarcações marcadas e
   * pode responder às solicitações. Só vale com conta vinculada; a pessoa precisa aceitar.
   */
  acessoPainel?: boolean;
};

export type CriarMembroResult =
  | { ok: true; membroId: string }
  | { ok: false; error: string };

type ActionResult = { ok: boolean; error?: string };

export type UsuarioVinculavel = {
  id: string;
  name: string;
  /** Mascarado (jo***@gmail.com) — o gestor já informou o e-mail ou o CPF completo. */
  email: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

async function authGestor() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, error: 'Não autenticado.' };
  const ok = await checkRoleInDb(user.id, ['gestor', 'admin']);
  if (!ok) return { user: null, error: 'Acesso não autorizado.' };
  return { user, error: null };
}

function validarCampos(p: MembroFormPayload): string | null {
  if (!p.nome_completo.trim()) return 'O nome completo é obrigatório.';
  if (p.estrangeiro) {
    const v = validarDocumentoEquipe(p.estrangeiro);
    if (!v.ok) return v.erro;
  } else if (!isValidCPF(p.cpf)) {
    return 'CPF inválido.';
  }
  if (!telefoneMembroValido(p.telefone)) {
    return p.telefone.trim().startsWith('+') ? 'Telefone inválido — confira o código do país e o número.' : 'Telefone inválido — informe DDD + número.';
  }
  const email = p.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'E-mail inválido.';
  if (p.funcao && !['marinheiro', 'capitao', 'auxiliar'].includes(p.funcao)) return 'Função inválida.';
  if (!p.embarcacaoIds || p.embarcacaoIds.length === 0) {
    return 'Vincule o membro a pelo menos uma embarcação.';
  }
  return null;
}

/** Colunas de documento: CPF ou documento estrangeiro — nunca os dois (CHECK no banco). */
function colunasDocumento(p: MembroFormPayload) {
  if (p.estrangeiro) {
    const v = validarDocumentoEquipe(p.estrangeiro);
    if (v.ok) {
      return {
        cpf: null,
        tipo_documento_estrangeiro: v.valor.tipo,
        documento_estrangeiro: v.valor.documento,
        pais_documento: v.valor.pais,
      };
    }
  }
  return { cpf: onlyDigits(p.cpf), tipo_documento_estrangeiro: null, documento_estrangeiro: null, pais_documento: null };
}

function erroDuplicado(p: MembroFormPayload, mensagem?: string): string {
  if (mensagem?.includes('equipe_membro_owner_user_uniq')) {
    return 'Esta conta já está vinculada a outro membro da sua equipe.';
  }
  return p.estrangeiro ? 'Você já cadastrou um membro com este documento.' : 'Você já cadastrou um membro com este CPF.';
}

const ERRO_PROPRIA_CONTA = 'Você não pode vincular a sua própria conta a um membro da equipe.';

/**
 * Colunas do acesso ao painel da equipe (SPEC §122) a partir do estado anterior. Trocar a conta ou
 * desligar o acesso zera o aceite; ligar (ou trocar a conta com o acesso ligado) envia novo convite.
 */
function colunasAcesso(
  anterior: { user_id: string | null; acesso_painel: boolean; acesso_aceito_em: string | null } | null,
  userVinculo: string | null,
  querAcesso: boolean,
) {
  const acesso = !!userVinculo && querAcesso;
  const contaMudou = (anterior?.user_id ?? null) !== userVinculo;
  const novoConvite = acesso && (contaMudou || !anterior?.acesso_painel);
  const manterAceite = acesso && !contaMudou && !!anterior?.acesso_aceito_em;
  return {
    colunas: {
      acesso_painel: acesso,
      acesso_aceito_em: manterAceite ? anterior!.acesso_aceito_em : null,
      ...(novoConvite ? { acesso_liberado_em: new Date().toISOString(), acesso_recusado_em: null } : {}),
    },
    novoConvite,
  };
}

async function embarcacoesDoGestor(ownerId: string, ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true;
  const unicos = [...new Set(ids)];
  const { data } = await supabaseAdmin
    .from('embarcacao')
    .select('id')
    .eq('owner_id', ownerId)
    .in('id', unicos);
  return (data?.length ?? 0) === unicos.length;
}

async function membroDoGestor(ownerId: string, membroId: string) {
  const { data } = await supabaseAdmin
    .from('equipe_membro')
    .select('id, owner_id, is_gestor, foto_url')
    .eq('id', membroId)
    .eq('owner_id', ownerId)
    .maybeSingle();
  return data;
}

async function resolverUserVinculo(vincularUserId: string | null | undefined): Promise<string | null> {
  if (!vincularUserId) return null;
  const { data } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('id', vincularUserId)
    .maybeSingle();
  return data?.id ?? null;
}

async function sincronizarEmbarcacoes(membroId: string, ids: string[]): Promise<void> {
  const unicos = [...new Set(ids)];

  const { data: atuais } = await supabaseAdmin
    .from('equipe_membro_embarcacao')
    .select('embarcacao_id')
    .eq('equipe_membro_id', membroId);

  const setAtual = new Set((atuais ?? []).map((r) => r.embarcacao_id));
  const setNovo = new Set(unicos);

  const remover = [...setAtual].filter((id) => !setNovo.has(id));
  const inserir = unicos.filter((id) => !setAtual.has(id));

  if (remover.length > 0) {
    await supabaseAdmin
      .from('equipe_membro_embarcacao')
      .delete()
      .eq('equipe_membro_id', membroId)
      .in('embarcacao_id', remover);
  }
  if (inserir.length > 0) {
    await supabaseAdmin
      .from('equipe_membro_embarcacao')
      .insert(inserir.map((embarcacao_id) => ({ equipe_membro_id: membroId, embarcacao_id })));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Actions — CRUD de membro
// ─────────────────────────────────────────────────────────────────────────────

export async function criarMembro(payload: MembroFormPayload): Promise<CriarMembroResult> {
  const { user, error } = await authGestor();
  if (!user) return { ok: false, error: error! };

  const erroCampos = validarCampos(payload);
  if (erroCampos) return { ok: false, error: erroCampos };

  if (!(await embarcacoesDoGestor(user.id, payload.embarcacaoIds))) {
    return { ok: false, error: 'Uma das embarcações selecionadas não é sua.' };
  }

  const userVinculo = await resolverUserVinculo(payload.vincularUserId);
  if (userVinculo === user.id) return { ok: false, error: ERRO_PROPRIA_CONTA };
  const acesso = colunasAcesso(null, userVinculo, !!payload.acessoPainel);

  const { data, error: insErr } = await supabaseAdmin
    .from('equipe_membro')
    .insert({
      owner_id: user.id,
      user_id: userVinculo,
      ...acesso.colunas,
      is_gestor: false,
      nome_completo: payload.nome_completo.trim(),
      ...colunasDocumento(payload),
      email: payload.email.trim() || null,
      telefone: normalizarTelefoneMembro(payload.telefone),
      funcao: payload.funcao || null,
      ativo: true,
    })
    .select('id')
    .single();

  if (insErr || !data) {
    if (insErr?.code === '23505') {
      return { ok: false, error: erroDuplicado(payload, insErr.message) };
    }
    return { ok: false, error: insErr?.message ?? 'Erro ao salvar o membro.' };
  }

  await sincronizarEmbarcacoes(data.id, payload.embarcacaoIds);
  if (acesso.novoConvite) after(() => notificarConviteEquipe(data.id));

  revalidatePath('/painel/equipe');
  return { ok: true, membroId: data.id };
}

export async function atualizarMembro(
  membroId: string,
  payload: MembroFormPayload,
): Promise<ActionResult> {
  const { user, error } = await authGestor();
  if (!user) return { ok: false, error: error! };

  const membro = await membroDoGestor(user.id, membroId);
  if (!membro) return { ok: false, error: 'Membro não encontrado ou sem permissão.' };
  if (membro.is_gestor) return { ok: false, error: 'A ficha do gestor não é editável por aqui.' };

  const erroCampos = validarCampos(payload);
  if (erroCampos) return { ok: false, error: erroCampos };

  if (!(await embarcacoesDoGestor(user.id, payload.embarcacaoIds))) {
    return { ok: false, error: 'Uma das embarcações selecionadas não é sua.' };
  }

  const userVinculo = await resolverUserVinculo(payload.vincularUserId);
  if (userVinculo === user.id) return { ok: false, error: ERRO_PROPRIA_CONTA };

  const { data: anterior } = await supabaseAdmin
    .from('equipe_membro')
    .select('user_id, acesso_painel, acesso_aceito_em')
    .eq('id', membroId)
    .maybeSingle();
  const acesso = colunasAcesso(anterior, userVinculo, !!payload.acessoPainel);

  const { error: updErr } = await supabaseAdmin
    .from('equipe_membro')
    .update({
      user_id: userVinculo,
      ...acesso.colunas,
      nome_completo: payload.nome_completo.trim(),
      ...colunasDocumento(payload),
      email: payload.email.trim() || null,
      telefone: normalizarTelefoneMembro(payload.telefone),
      funcao: payload.funcao || null,
    })
    .eq('id', membroId);

  if (updErr) {
    if (updErr.code === '23505') {
      return { ok: false, error: erroDuplicado(payload, updErr.message) };
    }
    return { ok: false, error: updErr.message };
  }

  await sincronizarEmbarcacoes(membroId, payload.embarcacaoIds);
  if (acesso.novoConvite) after(() => notificarConviteEquipe(membroId));

  revalidatePath('/painel/equipe');
  revalidatePath(`/painel/equipe/${membroId}/editar`);
  return { ok: true };
}

export async function salvarFotoMembro(membroId: string, urlImagem: string): Promise<ActionResult> {
  const { user, error } = await authGestor();
  if (!user) return { ok: false, error: error! };

  const membro = await membroDoGestor(user.id, membroId);
  if (!membro) return { ok: false, error: 'Membro não encontrado ou sem permissão.' };

  // Remove a foto anterior do R2 (se houver e for diferente).
  if (membro.foto_url && membro.foto_url !== urlImagem) {
    await deleteFromR2(buildKeyFromUrl(membro.foto_url)).catch(() => null);
  }

  const { error: updErr } = await supabaseAdmin
    .from('equipe_membro')
    .update({ foto_url: urlImagem })
    .eq('id', membroId);

  if (updErr) return { ok: false, error: updErr.message };

  revalidatePath('/painel/equipe');
  revalidatePath(`/painel/equipe/${membroId}/editar`);
  return { ok: true };
}

export async function removerFotoMembro(membroId: string): Promise<ActionResult> {
  const { user, error } = await authGestor();
  if (!user) return { ok: false, error: error! };

  const membro = await membroDoGestor(user.id, membroId);
  if (!membro) return { ok: false, error: 'Membro não encontrado ou sem permissão.' };

  if (membro.foto_url) {
    await deleteFromR2(buildKeyFromUrl(membro.foto_url)).catch(() => null);
  }

  const { error: updErr } = await supabaseAdmin
    .from('equipe_membro')
    .update({ foto_url: null })
    .eq('id', membroId);

  if (updErr) return { ok: false, error: updErr.message };

  revalidatePath('/painel/equipe');
  revalidatePath(`/painel/equipe/${membroId}/editar`);
  return { ok: true };
}

export async function alternarAtivoMembro(membroId: string, ativo: boolean): Promise<ActionResult> {
  const { user, error } = await authGestor();
  if (!user) return { ok: false, error: error! };

  const membro = await membroDoGestor(user.id, membroId);
  if (!membro) return { ok: false, error: 'Membro não encontrado ou sem permissão.' };
  if (membro.is_gestor) return { ok: false, error: 'A ficha do gestor está sempre ativa.' };

  const { error: updErr } = await supabaseAdmin
    .from('equipe_membro')
    .update({ ativo })
    .eq('id', membroId);

  if (updErr) return { ok: false, error: updErr.message };

  revalidatePath('/painel/equipe');
  return { ok: true };
}

export async function excluirMembro(membroId: string): Promise<ActionResult> {
  const { user, error } = await authGestor();
  if (!user) return { ok: false, error: error! };

  const membro = await membroDoGestor(user.id, membroId);
  if (!membro) return { ok: false, error: 'Membro não encontrado ou sem permissão.' };
  if (membro.is_gestor) return { ok: false, error: 'A ficha do gestor não pode ser excluída.' };

  // Histórico: se já atendeu reservas, não exclui — apenas desativa.
  const { count } = await supabaseAdmin
    .from('reserva_atendente')
    .select('id', { count: 'exact', head: true })
    .eq('equipe_membro_id', membroId);

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error: 'Este membro já atendeu reservas. Desative-o em vez de excluir para preservar o histórico.',
    };
  }

  if (membro.foto_url) {
    await deleteFromR2(buildKeyFromUrl(membro.foto_url)).catch(() => null);
  }

  // Habilitações do membro saem junto (ON DELETE CASCADE): apaga os arquivos do bucket privado.
  const { data: docs } = await supabaseAdmin
    .from('documento')
    .select('arquivo_key')
    .eq('equipe_membro_id', membroId);
  await Promise.all((docs ?? []).map((d) => apagarArquivoDocumento(d.arquivo_key)));

  const { error: delErr } = await supabaseAdmin
    .from('equipe_membro')
    .delete()
    .eq('id', membroId);

  if (delErr) return { ok: false, error: delErr.message };

  revalidatePath('/painel/equipe');
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Actions — vínculo com conta da plataforma
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Busca de conta para vincular. Como o vínculo pode dar acesso às reservas (SPEC §122), só por
 * **e-mail completo** ou **CPF completo** — sem busca parcial por nome, que expunha dados de
 * qualquer usuário e facilitava vincular a pessoa errada. Devolve o e-mail mascarado.
 */
export async function buscarUsuarioParaVincular(termo: string): Promise<UsuarioVinculavel[]> {
  const { user } = await authGestor();
  if (!user) return [];

  const q = termo.trim().toLowerCase();
  const digits = onlyDigits(q);
  let consulta = supabaseAdmin.from('users').select('id, name, email').neq('id', user.id).limit(3);

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) {
    // ilike sem curingas = igualdade sem diferenciar maiúsculas; escapa % e _ digitados.
    consulta = consulta.ilike('email', q.replace(/[%_\\]/g, (c) => `\\${c}`));
  } else if (!/[a-z@]/.test(q) && digits.length === 11 && isValidCPF(digits)) {
    consulta = consulta.eq('cpf_cnpj', digits);
  } else {
    return [];
  }

  const { data } = await consulta;
  return (data ?? []).map((u) => ({ id: u.id, name: u.name, email: mascararEmail(u.email) }));
}

function mascararEmail(email: string | null): string {
  if (!email) return '';
  const [local, dominio] = email.split('@');
  if (!dominio) return email;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(3, local.length - 2))}@${dominio}`;
}
