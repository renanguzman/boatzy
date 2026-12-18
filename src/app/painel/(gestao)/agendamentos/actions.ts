'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import {
  definirAtendentesInterno,
  responderReservaComo,
  type ActionResult,
  type AtorResposta,
  type ReservaParaChecagem,
} from '@/lib/resposta-reserva';
import {
  cancelarPeloPainel,
  desfazerNaoCompareceuPeloPainel,
  registrarNaoCompareceuPeloPainel,
} from '@/lib/cancelamento/painel';

/**
 * Ações do GESTOR sobre as próprias reservas. O núcleo (aceite com/sem pagamento, conflito de
 * datas, atendentes, avisos) fica em `src/lib/resposta-reserva.ts`, compartilhado com o painel
 * da equipe (SPEC §122).
 */

/** Gestor logado como ator da resposta (dono das reservas que vai responder). */
async function atorGestor(): Promise<AtorResposta | { erro: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: 'Não autenticado.' };

  const autorizado = await checkRoleInDb(user.id, ['gestor', 'admin']);
  if (!autorizado) return { erro: 'Acesso não autorizado.' };

  const { data: perfil } = await supabaseAdmin.from('users').select('name').eq('id', user.id).maybeSingle();
  return { userId: user.id, ownerId: user.id, membroId: null, nome: perfil?.name?.trim() || 'Gestor' };
}

/**
 * Aceite do gestor. Com a cobrança ligada, gera o pedido e a reserva fica
 * aguardando o pagamento do cliente; `precoUnitario` é obrigatório quando o
 * preço da reserva é "a combinar" (valor por diária/pessoa/roteiro, conforme a
 * modalidade). Com a cobrança desligada, confirma direto (fluxo anterior).
 */
export async function confirmarReserva(
  reservaId: string,
  observacao?: string,
  atendenteIds?: string[],
  precoUnitario?: string,
): Promise<ActionResult> {
  const ator = await atorGestor();
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return responderReservaComo(ator, reservaId, 'confirmada', observacao, atendenteIds, precoUnitario);
}

export async function recusarReserva(reservaId: string, observacao?: string): Promise<ActionResult> {
  const ator = await atorGestor();
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return responderReservaComo(ator, reservaId, 'recusada', observacao);
}

/**
 * Ajusta os atendentes de uma reserva JÁ confirmada (ou concluída), sem
 * alterar o status. Usado na tela de detalhe do agendamento. Só o gestor.
 */
export async function definirAtendentes(
  reservaId: string,
  atendenteIds: string[],
): Promise<ActionResult> {
  const ator = await atorGestor();
  if ('erro' in ator) return { ok: false, error: ator.erro };

  const { data: reserva } = await supabaseAdmin
    .from('reserva')
    .select('id, owner_id, status, tipo, roteiro_id, embarcacao_id, data_reserva, roteiro ( embarcacao_id )')
    .eq('id', reservaId)
    .eq('owner_id', ator.ownerId)
    .single();

  if (!reserva) return { ok: false, error: 'Reserva não encontrada ou sem permissão.' };

  const r = reserva as unknown as ReservaParaChecagem & { id: string; status: string };
  if (r.status !== 'confirmada' && r.status !== 'concluida' && r.status !== 'aguardando_pagamento') {
    return { ok: false, error: 'Só é possível definir atendentes de uma reserva aceita.' };
  }

  const res = await definirAtendentesInterno(ator.ownerId, r, atendenteIds);
  if (!res.ok) return res;

  revalidatePath('/painel/agendamentos');
  revalidatePath(`/painel/agendamentos/${reservaId}`);
  revalidatePath('/painel/atendimentos');
  return { ok: true };
}

// ─── Cancelamento e não comparecimento (SPEC §130) ───────────────────────────

type Resultado = { ok: true } | { ok: false; error: string };

/**
 * O gestor cancela a reserva aceita (aguardando pagamento ou confirmada). Paga → o cliente recebe
 * 100% (D26). `valorEsperado` = total pago mostrado no aviso (0 sem pagamento).
 */
export async function cancelarReservaGestor(reservaId: string, motivo: string, valorEsperado: number): Promise<Resultado> {
  const ator = await atorGestor();
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return cancelarPeloPainel(ator, reservaId, motivo, valorEsperado);
}

/** "Cliente não compareceu" (D25): só registro, de 30 min a 72 h depois da saída. */
export async function registrarNaoCompareceuGestor(reservaId: string, obs: string): Promise<Resultado> {
  const ator = await atorGestor();
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return registrarNaoCompareceuPeloPainel(ator, reservaId, obs || null);
}

export async function desfazerNaoCompareceuGestor(reservaId: string): Promise<Resultado> {
  const ator = await atorGestor();
  if ('erro' in ator) return { ok: false, error: ator.erro };
  return desfazerNaoCompareceuPeloPainel(ator, reservaId);
}
