'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { reservaVisivelEquipe } from '@/lib/equipe-acesso';
import { getFinanceiroConfig } from '@/lib/financeiro/config';
import { responderReservaComo, type ActionResult, type AtorResposta } from '@/lib/resposta-reserva';
import {
  cancelarPeloPainel,
  desfazerNaoCompareceuPeloPainel,
  registrarNaoCompareceuPeloPainel,
} from '@/lib/cancelamento/painel';

/**
 * Ações do MEMBRO DA EQUIPE no painel (SPEC §122). Toda ação revalida o vínculo
 * no servidor — nada vem do cliente além dos ids.
 */

async function usuarioLogado() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// ─────────────────────────────────────────────────────────────────────────────
// Convite
// ─────────────────────────────────────────────────────────────────────────────

/** Convite liberado pelo gestor para esta conta (membro ativo, não a ficha do gestor). */
async function conviteDoUsuario(userId: string, membroId: string) {
  const { data } = await supabaseAdmin
    .from('equipe_membro')
    .select('id, owner_id, nome_completo, acesso_aceito_em')
    .eq('id', membroId)
    .eq('user_id', userId)
    .eq('ativo', true)
    .eq('is_gestor', false)
    .eq('acesso_painel', true)
    .neq('owner_id', userId)
    .maybeSingle();
  return data;
}

export async function aceitarConviteEquipe(membroId: string): Promise<ActionResult> {
  const user = await usuarioLogado();
  if (!user) return { ok: false, error: 'Não autenticado.' };

  const convite = await conviteDoUsuario(user.id, membroId);
  if (!convite) return { ok: false, error: 'Convite não encontrado.' };
  if (convite.acesso_aceito_em) return { ok: true };

  const { error } = await supabaseAdmin
    .from('equipe_membro')
    .update({ acesso_aceito_em: new Date().toISOString(), acesso_recusado_em: null })
    .eq('id', membroId)
    .eq('user_id', user.id);
  if (error) return { ok: false, error: error.message };

  await avisarGestorConvite(convite.owner_id, membroId, convite.nome_completo, 'aceitou');
  revalidatePath('/painel/atendimentos');
  revalidatePath('/painel/equipe');
  return { ok: true };
}

export async function recusarConviteEquipe(membroId: string): Promise<ActionResult> {
  const user = await usuarioLogado();
  if (!user) return { ok: false, error: 'Não autenticado.' };

  const convite = await conviteDoUsuario(user.id, membroId);
  if (!convite) return { ok: false, error: 'Convite não encontrado.' };

  // Recusar (ou sair da equipe depois de aceitar) desliga o acesso; o gestor pode liberar de novo.
  const { error } = await supabaseAdmin
    .from('equipe_membro')
    .update({ acesso_painel: false, acesso_aceito_em: null, acesso_recusado_em: new Date().toISOString() })
    .eq('id', membroId)
    .eq('user_id', user.id);
  if (error) return { ok: false, error: error.message };

  await avisarGestorConvite(convite.owner_id, membroId, convite.nome_completo, convite.acesso_aceito_em ? 'saiu' : 'recusou');
  revalidatePath('/painel/atendimentos');
  revalidatePath('/painel/equipe');
  return { ok: true };
}

async function avisarGestorConvite(
  ownerId: string,
  membroId: string,
  nome: string,
  resposta: 'aceitou' | 'recusou' | 'saiu',
): Promise<void> {
  const titulo = {
    aceitou: `${nome} aceitou o acesso ao painel da equipe`,
    recusou: `${nome} recusou o acesso ao painel da equipe`,
    saiu: `${nome} deixou o painel da equipe`,
  }[resposta];
  const { error } = await supabaseAdmin.from('notificacao').insert({
    user_id: ownerId,
    publico: 'gestor',
    tipo: 'equipe_resposta',
    titulo,
    mensagem:
      resposta === 'aceitou'
        ? 'A partir de agora essa pessoa vê as reservas das embarcações vinculadas a ela.'
        : 'Essa pessoa não vê mais as reservas. Você pode liberar o acesso de novo na ficha dela.',
    link: `/painel/equipe/${membroId}/editar`,
    chave: `gestor:equipe_convite:${membroId}:${resposta}:${Date.now()}`,
  });
  if (error) console.error('[equipe] falha ao avisar o gestor sobre o convite:', error);
}

// ─────────────────────────────────────────────────────────────────────────────
// Resposta à solicitação de reserva (D2: a equipe pode aceitar ou recusar)
// ─────────────────────────────────────────────────────────────────────────────

/** Ator da resposta: o membro, em nome do gestor dono da reserva — só se a reserva for visível a ele. */
async function atorEquipe(reservaId: string): Promise<AtorResposta | { erro: string }> {
  const user = await usuarioLogado();
  if (!user) return { erro: 'Não autenticado.' };

  const acesso = await reservaVisivelEquipe(user.id, reservaId);
  if (!acesso) return { erro: 'Reserva não encontrada ou sem permissão.' };

  const { data: membro } = await supabaseAdmin
    .from('equipe_membro')
    .select('nome_completo')
    .eq('id', acesso.membroId)
    .maybeSingle();

  return {
    userId: user.id,
    ownerId: acesso.ownerId,
    membroId: acesso.membroId,
    nome: membro?.nome_completo?.trim() || 'Equipe',
  };
}

export async function confirmarReservaEquipe(
  reservaId: string,
  observacao?: string,
  atendenteIds?: string[],
): Promise<ActionResult> {
  const ator = await atorEquipe(reservaId);
  if ('erro' in ator) return { ok: false, error: ator.erro };

  // Preço "a combinar" com cobrança online: o valor é decisão do gestor (a equipe não vê valores).
  const { data: r } = await supabaseAdmin.from('reserva').select('preco_base').eq('id', reservaId).maybeSingle();
  let exigirPagamento = false;
  try {
    exigirPagamento = (await getFinanceiroConfig()).exigir_pagamento;
  } catch {
    // sem configuração financeira → aceite sem cobrança
  }
  if (exigirPagamento && r?.preco_base == null) {
    return { ok: false, error: 'Esta reserva está com preço a combinar: só o gestor pode aceitá-la.' };
  }

  return responderReservaComo(ator, reservaId, 'confirmada', observacao, atendenteIds);
}

export async function recusarReservaEquipe(reservaId: string, observacao?: string): Promise<ActionResult> {
  const ator = await atorEquipe(reservaId);
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return responderReservaComo(ator, reservaId, 'recusada', observacao);
}

// ─────────────────────────────────────────────────────────────────────────────
// Cancelamento e "cliente não compareceu" (D24/D25 — SPEC §130)
// ─────────────────────────────────────────────────────────────────────────────

type Resultado = { ok: true } | { ok: false; error: string };

/** A equipe cancela em nome do gestor: paga → o cliente recebe 100%; o gestor é avisado. */
export async function cancelarReservaEquipe(reservaId: string, motivo: string): Promise<Resultado> {
  const ator = await atorEquipe(reservaId);
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return cancelarPeloPainel(ator, reservaId, motivo, null);
}

export async function registrarNaoCompareceuEquipe(reservaId: string, obs: string): Promise<Resultado> {
  const ator = await atorEquipe(reservaId);
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return registrarNaoCompareceuPeloPainel(ator, reservaId, obs || null);
}

export async function desfazerNaoCompareceuEquipe(reservaId: string): Promise<Resultado> {
  const ator = await atorEquipe(reservaId);
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return desfazerNaoCompareceuPeloPainel(ator, reservaId);
}
