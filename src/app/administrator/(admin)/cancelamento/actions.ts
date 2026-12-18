'use server';

import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { registrarAuditoria } from '@/lib/financeiro/auditoria';
import {
  erroFaixas,
  MAX_ARREPENDIMENTO_HORAS,
  MAX_ANTECEDENCIA_HORAS,
  type Faixa,
  type RegrasPolitica,
} from '@/lib/cancelamento/regras';
import { descricaoRegra } from '@/lib/cancelamento/descricao';
import {
  donosQueUsamPolitica,
  notificarConferenciaComprimento,
  notificarPoliticaAlterada,
  notificarPoliticaDesativada,
} from '@/lib/emails/politica-cancelamento';
import type { CancelamentoReembolsoModo, Json } from '@/types/supabase';
import { concluirReembolsoManual } from '@/lib/cancelamento/reembolsos-admin';
import { processarReembolso, verificarReembolso } from '@/lib/cancelamento/estorno';

/**
 * Administração das políticas de cancelamento (SPEC §125): cadastro com versão imutável,
 * desativação com substituta, calendário de pico e conferência do comprimento.
 * Toda mudança vai para a auditoria (`financeiro_auditoria`).
 */

type Resultado = { ok: true } | { ok: false; error: string };

async function exigirAdmin(): Promise<{ ok: true; adminId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!(await checkRoleInDb(user.id, ['admin']))) return { ok: false, error: 'Acesso não autorizado.' };
  return { ok: true, adminId: user.id };
}

function revalidar() {
  revalidatePath('/administrator/cancelamento', 'layout');
}

// ---------------------------------------------------------------------------
// Políticas
// ---------------------------------------------------------------------------

export type PoliticaPayload = {
  /** Só na criação; depois é fixo (identifica a política no código e nos relatórios). */
  codigo?: string;
  nome: string;
  nomeEn: string;
  nomeEs: string;
  ordem: number;
  padrao: boolean;
  /** Reativar uma política inativa. Desativar é pelo fluxo próprio (escolhe a substituta). */
  ativa: boolean;
  comprimentoMinimoPes: number | null;
  liberadaEmPico: boolean;
  faixas: Faixa[];
  arrependimentoHoras: number;
  arrependimentoAntecedenciaHoras: number;
  permiteCredito: boolean | null;
  descricaoUsuario: string;
  descricaoUsuarioEn: string;
  descricaoUsuarioEs: string;
};

const ERROS_RPC: Record<string, string> = {
  faixas_invalidas: 'As faixas de reembolso são inválidas.',
  padrao_invalida: 'A política padrão precisa estar ativa e não pode ter requisito de comprimento.',
  politica_nao_encontrada: 'Política não encontrada.',
  padrao_sem_substituta: 'Para trocar a política padrão, marque outra política como padrão.',
  desativar_pelo_fluxo: 'Use "Desativar" para escolher a política que substitui esta.',
  codigo_duplicado: 'Já existe uma política com esse código.',
  ja_inativa: 'Esta política já está inativa.',
  padrao_nao_desativa: 'A política padrão não pode ser desativada. Marque outra como padrão antes.',
  substituta_invalida: 'Escolha uma política ativa (e diferente desta) como substituta.',
  substituta_com_requisito: 'A substituta não pode ter requisito de comprimento.',
};

function erroDaRpc(mensagem: string | undefined): string {
  const chave = Object.keys(ERROS_RPC).find((k) => mensagem?.includes(k));
  return chave ? ERROS_RPC[chave] : (mensagem ?? 'Não foi possível salvar.');
}

const inteiro = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : NaN);

function validarPolitica(p: PoliticaPayload, criando: boolean): string | null {
  if (criando && !/^[a-z0-9_]{2,40}$/.test(p.codigo ?? '')) {
    return 'O código deve ter de 2 a 40 caracteres: letras minúsculas, números e "_".';
  }
  const nome = p.nome.trim();
  if (nome.length < 2 || nome.length > 60) return 'O nome deve ter de 2 a 60 caracteres.';
  if (p.nomeEn.trim().length > 60 || p.nomeEs.trim().length > 60) return 'Os nomes traduzidos têm no máximo 60 caracteres.';
  const ordem = inteiro(p.ordem);
  if (!(ordem >= 0 && ordem <= 999)) return 'A ordem deve ser um número de 0 a 999.';

  const erro = erroFaixas(p.faixas);
  if (erro) return erro;

  const arr = inteiro(p.arrependimentoHoras);
  if (!(arr >= 0 && arr <= MAX_ARREPENDIMENTO_HORAS)) {
    return `O arrependimento deve ser de 0 a ${MAX_ARREPENDIMENTO_HORAS} horas.`;
  }
  const ant = inteiro(p.arrependimentoAntecedenciaHoras);
  if (!(ant >= 0 && ant <= MAX_ANTECEDENCIA_HORAS)) return 'A antecedência mínima do arrependimento é inválida.';

  if (p.comprimentoMinimoPes != null) {
    if (!(p.comprimentoMinimoPes > 0 && p.comprimentoMinimoPes <= 300)) return 'O comprimento mínimo deve ser de 1 a 300 pés.';
    if (p.padrao) return 'A política padrão não pode ter requisito de comprimento.';
  }
  if (p.padrao && !p.ativa) return 'A política padrão precisa estar ativa.';

  for (const [rotulo, texto, obrigatorio] of [
    ['português', p.descricaoUsuario, true],
    ['inglês', p.descricaoUsuarioEn, false],
    ['espanhol', p.descricaoUsuarioEs, false],
  ] as const) {
    const t = texto.trim();
    if (!t && !obrigatorio) continue;
    if (t.length < 10 || t.length > 1000) return `A descrição para o usuário (${rotulo}) deve ter de 10 a 1000 caracteres.`;
  }
  return null;
}

export async function salvarPolitica(
  id: string | null,
  p: PoliticaPayload,
): Promise<{ ok: true; id: string; numero: number; novaVersao: boolean } | { ok: false; error: string }> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;

  const erro = validarPolitica(p, id == null);
  if (erro) return { ok: false, error: erro };

  const faixas = [...p.faixas]
    .map((f) => ({ antecedencia_horas: f.antecedencia_horas, percentual: f.percentual }))
    .sort((a, b) => b.antecedencia_horas - a.antecedencia_horas);
  const regras: RegrasPolitica = {
    faixas,
    arrependimento_horas: p.arrependimentoHoras,
    arrependimento_antecedencia_horas: p.arrependimentoAntecedenciaHoras,
    permite_credito: p.permiteCredito,
  };

  let antes: unknown = null;
  if (id) {
    const { data } = await supabaseAdmin
      .from('politica_cancelamento')
      .select('*, versao:politica_cancelamento_versao!politica_versao_vigente_fkey (*)')
      .eq('id', id)
      .maybeSingle();
    if (!data) return { ok: false, error: ERROS_RPC.politica_nao_encontrada };
    antes = data;
  }

  const { data, error } = await supabaseAdmin.rpc('salvar_politica_cancelamento', {
    p_id: id as unknown as string,
    p_politica: {
      codigo: p.codigo ?? null,
      nome: p.nome.trim(),
      nome_en: p.nomeEn.trim(),
      nome_es: p.nomeEs.trim(),
      ordem: p.ordem,
      padrao: p.padrao,
      ativa: p.ativa,
      comprimento_minimo_pes: p.comprimentoMinimoPes,
      liberada_em_pico: p.liberadaEmPico,
    },
    p_regras: {
      faixas,
      arrependimento_horas: p.arrependimentoHoras,
      arrependimento_antecedencia_horas: p.arrependimentoAntecedenciaHoras,
      permite_credito: p.permiteCredito,
      // A regra é sempre gerada das faixas (D4): o texto nunca diverge do cálculo.
      descricao_regra: descricaoRegra(regras, 'pt-BR'),
      descricao_usuario: p.descricaoUsuario.trim(),
      descricao_usuario_en: p.descricaoUsuarioEn.trim(),
      descricao_usuario_es: p.descricaoUsuarioEs.trim(),
    } as unknown as Json,
    p_admin: auth.adminId,
  });
  if (error || !data) return { ok: false, error: erroDaRpc(error?.message) };

  const r = data as { id: string; versao_id: string; numero: number; nova_versao: boolean };
  await registrarAuditoria({
    adminId: auth.adminId,
    acao: id ? 'politica_cancelamento.atualizar' : 'politica_cancelamento.criar',
    entidade: 'politica_cancelamento',
    entidadeId: r.id,
    antes,
    depois: { ...p, versao: r.numero, nova_versao: r.nova_versao },
  });

  // D9: política em uso ganhou versão nova — avisa os gestores (vale só para reservas novas).
  if (id && r.nova_versao) {
    const regra = descricaoRegra(regras, 'pt-BR');
    after(async () => {
      const donos = await donosQueUsamPolitica(r.id);
      await notificarPoliticaAlterada({ donos, versaoId: r.versao_id, nome: p.nome.trim(), numero: r.numero, regra });
    });
  }

  revalidar();
  return { ok: true, id: r.id, numero: r.numero, novaVersao: r.nova_versao };
}

export async function desativarPolitica(id: string, substitutaId: string): Promise<Resultado> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;
  if (!substitutaId) return { ok: false, error: ERROS_RPC.substituta_invalida };

  const { data: pols } = await supabaseAdmin.from('politica_cancelamento').select('id, nome').in('id', [id, substitutaId]);
  const nome = pols?.find((x) => x.id === id)?.nome ?? '';
  const substituta = pols?.find((x) => x.id === substitutaId)?.nome ?? '';

  const { data, error } = await supabaseAdmin.rpc('desativar_politica_cancelamento', {
    p_id: id, p_substituta: substitutaId, p_admin: auth.adminId,
  });
  if (error) return { ok: false, error: erroDaRpc(error.message) };
  const donos = (data ?? []) as string[];

  await registrarAuditoria({
    adminId: auth.adminId,
    acao: 'politica_cancelamento.desativar',
    entidade: 'politica_cancelamento',
    entidadeId: id,
    antes: { ativa: true, nome },
    depois: { ativa: false, substituta_id: substitutaId, substituta, gestores_afetados: donos.length },
  });

  if (donos.length > 0) {
    after(() => notificarPoliticaDesativada({ donos, politicaId: id, nome, substituta }));
  }
  revalidar();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Calendário de pico
// ---------------------------------------------------------------------------

export type PeriodoPicoPayload = { nome: string; dataInicio: string; dataFim: string; ativo: boolean };

const DATA = /^\d{4}-\d{2}-\d{2}$/;

function validarPeriodo(p: PeriodoPicoPayload): string | null {
  const nome = p.nome.trim();
  if (nome.length < 2 || nome.length > 60) return 'O nome deve ter de 2 a 60 caracteres.';
  if (!DATA.test(p.dataInicio) || !DATA.test(p.dataFim)) return 'Informe as datas de início e fim.';
  if (p.dataFim < p.dataInicio) return 'A data final não pode ser anterior à inicial.';
  const dias = (Date.parse(`${p.dataFim}T00:00:00Z`) - Date.parse(`${p.dataInicio}T00:00:00Z`)) / 86_400_000 + 1;
  if (dias > 60) return 'Um período de pico tem no máximo 60 dias.';
  return null;
}

function erroPeriodo(code: string | undefined, mensagem: string | undefined): string {
  if (code === '23P01') return 'Esse período se sobrepõe a outro período de pico ativo.';
  return mensagem ?? 'Não foi possível salvar o período.';
}

export async function salvarPeriodoPico(id: string | null, p: PeriodoPicoPayload): Promise<Resultado> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;
  const erro = validarPeriodo(p);
  if (erro) return { ok: false, error: erro };

  const registro = { nome: p.nome.trim(), data_inicio: p.dataInicio, data_fim: p.dataFim, ativo: p.ativo };
  let antes: unknown = null;
  let periodoId = id;
  if (id) {
    const { data: atual } = await supabaseAdmin.from('periodo_pico').select('*').eq('id', id).maybeSingle();
    if (!atual) return { ok: false, error: 'Período não encontrado.' };
    antes = atual;
    const { error } = await supabaseAdmin.from('periodo_pico').update({ ...registro, atualizado_por: auth.adminId }).eq('id', id);
    if (error) return { ok: false, error: erroPeriodo(error.code, error.message) };
  } else {
    const { data, error } = await supabaseAdmin
      .from('periodo_pico')
      .insert({ ...registro, criado_por: auth.adminId, atualizado_por: auth.adminId })
      .select('id')
      .single();
    if (error || !data) return { ok: false, error: erroPeriodo(error?.code, error?.message) };
    periodoId = data.id;
  }

  await registrarAuditoria({
    adminId: auth.adminId,
    acao: id ? 'periodo_pico.atualizar' : 'periodo_pico.criar',
    entidade: 'periodo_pico',
    entidadeId: periodoId,
    antes,
    depois: registro,
  });
  revalidar();
  return { ok: true };
}

/** Exclui o período. Reservas já feitas guardam o nome do período que valeu — nada se perde. */
export async function excluirPeriodoPico(id: string): Promise<Resultado> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;
  const { data: atual } = await supabaseAdmin.from('periodo_pico').select('*').eq('id', id).maybeSingle();
  if (!atual) return { ok: false, error: 'Período não encontrado.' };
  const { error } = await supabaseAdmin.from('periodo_pico').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  await registrarAuditoria({
    adminId: auth.adminId, acao: 'periodo_pico.excluir', entidade: 'periodo_pico', entidadeId: id, antes: atual,
  });
  revalidar();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Conferência do comprimento (D12)
// ---------------------------------------------------------------------------

/**
 * Aprovar: marca o comprimento como conferido e aplica a política pedida pelo gestor.
 * Recusar: descarta o pedido (a embarcação segue com a política atual) e avisa o gestor.
 * Sem pedido pendente, aprovar só registra a conferência (libera escolhas futuras).
 */
export async function decidirConferenciaComprimento(
  embarcacaoId: string,
  aprovar: boolean,
  motivo?: string,
): Promise<Resultado> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;
  const motivoLimpo = motivo?.trim() || null;
  if (!aprovar && (!motivoLimpo || motivoLimpo.length < 5)) {
    return { ok: false, error: 'Informe o motivo da recusa (mínimo 5 caracteres).' };
  }

  const { data: emb } = await supabaseAdmin
    .from('embarcacao')
    .select(`id, nome, owner_id, comprimento, comprimento_unidade, politica_cancelamento_id, politica_solicitada_id,
      politica_solicitada_em, comprimento_conferido_em`)
    .eq('id', embarcacaoId)
    .maybeSingle();
  if (!emb) return { ok: false, error: 'Embarcação não encontrada.' };
  if (aprovar && emb.comprimento == null) return { ok: false, error: 'A embarcação não tem comprimento informado.' };
  if (!aprovar && !emb.politica_solicitada_id) return { ok: false, error: 'Não há pedido de política para recusar.' };

  const solicitadaId = emb.politica_solicitada_id;
  let politicaNome = '';
  if (solicitadaId) {
    const { data: pol } = await supabaseAdmin
      .from('politica_cancelamento')
      .select('nome, ativa, comprimento_minimo_pes')
      .eq('id', solicitadaId)
      .maybeSingle();
    politicaNome = pol?.nome ?? '';
    if (aprovar && !pol?.ativa) return { ok: false, error: 'A política pedida foi desativada. Recuse o pedido.' };
  }

  const agora = new Date().toISOString();
  const update = aprovar
    ? {
      comprimento_conferido_em: agora,
      comprimento_conferido_por: auth.adminId,
      ...(solicitadaId ? { politica_cancelamento_id: solicitadaId } : {}),
      politica_solicitada_id: null,
      politica_solicitada_em: null,
    }
    : { politica_solicitada_id: null, politica_solicitada_em: null };

  // Guarda contra decisão dupla/concorrente: só aplica se o pedido ainda é o mesmo.
  let q = supabaseAdmin.from('embarcacao').update(update).eq('id', embarcacaoId);
  q = solicitadaId ? q.eq('politica_solicitada_id', solicitadaId) : q.is('politica_solicitada_id', null);
  const { data: atualizada, error } = await q.select('id').maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!atualizada) return { ok: false, error: 'O pedido mudou enquanto você decidia. Recarregue a página.' };

  await registrarAuditoria({
    adminId: auth.adminId,
    acao: aprovar ? 'politica_cancelamento.conferencia_aprovada' : 'politica_cancelamento.conferencia_recusada',
    entidade: 'embarcacao',
    entidadeId: embarcacaoId,
    antes: {
      comprimento: emb.comprimento, unidade: emb.comprimento_unidade,
      politica_cancelamento_id: emb.politica_cancelamento_id, politica_solicitada_id: solicitadaId,
      comprimento_conferido_em: emb.comprimento_conferido_em,
    },
    depois: update,
    motivo: motivoLimpo,
  });

  if (solicitadaId && emb.owner_id) {
    after(() => notificarConferenciaComprimento({
      ownerId: emb.owner_id as string,
      embarcacaoId,
      embarcacaoNome: emb.nome ?? 'sua embarcação',
      politicaNome,
      aprovada: aprovar,
      motivo: motivoLimpo,
      quando: agora,
    }));
  }

  revalidar();
  revalidatePath(`/administrator/embarcacoes/${embarcacaoId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Cancelamento com reembolso — Fase C1 (SPEC §127)
// ---------------------------------------------------------------------------

const MODOS: CancelamentoReembolsoModo[] = ['desligado', 'teste', 'ligado'];

/** Liga/desliga o cancelamento de reserva paga pelo site ('teste' = só contas admin). */
export async function salvarModoCancelamento(modo: CancelamentoReembolsoModo): Promise<Resultado> {
  const adm = await exigirAdmin();
  if (!adm.ok) return adm;
  if (!MODOS.includes(modo)) return { ok: false, error: 'Modo inválido.' };

  const { data: antes } = await supabaseAdmin
    .from('financeiro_config')
    .select('cancelamento_reembolso_modo')
    .eq('singleton', true)
    .maybeSingle();
  const { error } = await supabaseAdmin
    .from('financeiro_config')
    .update({ cancelamento_reembolso_modo: modo, atualizado_por: adm.adminId, atualizado_em: new Date().toISOString() })
    .eq('singleton', true);
  if (error) {
    console.error('[cancelamento] falha ao salvar o modo', error.message);
    return { ok: false, error: 'Não foi possível salvar. Confira se a migration 20261219_cancelamento_reembolso foi aplicada.' };
  }
  await registrarAuditoria({
    adminId: adm.adminId,
    acao: 'cancelamento.modo',
    entidade: 'financeiro_config',
    antes: { cancelamento_reembolso_modo: antes?.cancelamento_reembolso_modo ?? null } as Json,
    depois: { cancelamento_reembolso_modo: modo } as Json,
  });
  revalidar();
  revalidatePath('/minhas-reservas', 'layout');
  return { ok: true };
}

/** Tenta o estorno de novo no gateway (reembolso pendente ou que falhou) — SPEC §128. */
export async function tentarReembolsoDeNovo(id: string): Promise<Resultado> {
  const adm = await exigirAdmin();
  if (!adm.ok) return adm;
  const r = await processarReembolso(id, { porAdmin: true });
  await registrarAuditoria({
    adminId: adm.adminId,
    acao: 'reembolso.tentar',
    entidade: 'reembolso',
    entidadeId: id,
    depois: (r.ok ? { situacao: r.situacao } : { erro: r.erro }) as Json,
  });
  revalidar();
  return r.ok ? { ok: true } : { ok: false, error: r.erro };
}

/** Confere no gateway um reembolso em processamento (Pix aguardando o Asaas). */
export async function verificarReembolsoAgora(id: string): Promise<Resultado> {
  const adm = await exigirAdmin();
  if (!adm.ok) return adm;
  const r = await verificarReembolso(id, { porAdmin: true });
  revalidar();
  return r.ok ? { ok: true } : { ok: false, error: r.erro };
}

/** O estorno foi feito fora (painel do Asaas): registra como feito. */
export async function marcarReembolsoFeito(id: string, referencia: string, observacao: string): Promise<Resultado> {
  const adm = await exigirAdmin();
  if (!adm.ok) return adm;
  const r = await concluirReembolsoManual({ id, adminId: adm.adminId, referencia, observacao });
  if (!r.ok) return { ok: false, error: r.erro };
  await registrarAuditoria({
    adminId: adm.adminId,
    acao: 'reembolso.concluir_manual',
    entidade: 'reembolso',
    entidadeId: id,
    depois: { referencia: referencia || null, observacao: observacao || null } as Json,
  });
  revalidar();
  return { ok: true };
}
