'use server';

import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { registrarAuditoria } from '@/lib/financeiro/auditoria';
import { emailReservaCancelada } from '@/lib/emails/reserva-cliente';
import { emailGestorReservaCancelada } from '@/lib/emails/reserva-gestor';
import { processarReembolsos } from '@/lib/cancelamento/estorno';
import {
  cancelarReservaSuporte,
  MENSAGEM_BLOQUEIO_SUPORTE,
  previaCancelamentoSuporte,
  type EscolhaSuporte,
  type PreviaSuporte,
} from '@/lib/cancelamento/suporte';
import type { Json } from '@/types/supabase';

/**
 * Admin → reserva: o suporte cancela a reserva a pedido do cliente, do gestor ou por clima/autoridade
 * (SPEC §130). Toda confirmação vai para a auditoria (`reserva.cancelar`).
 */

async function exigirAdmin(): Promise<{ ok: true; adminId: string; nome: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!(await checkRoleInDb(user.id, ['admin']))) return { ok: false, error: 'Acesso não autorizado.' };
  const { data: perfil } = await supabaseAdmin.from('users').select('name').eq('id', user.id).maybeSingle();
  return { ok: true, adminId: user.id, nome: perfil?.name?.trim() || 'Suporte Boatzy' };
}

export async function previaCancelamentoAdmin(
  reservaId: string,
  escolha: EscolhaSuporte,
): Promise<{ ok: true; previa: PreviaSuporte } | { ok: false; error: string }> {
  const adm = await exigirAdmin();
  if (!adm.ok) return adm;
  const r = await previaCancelamentoSuporte(reservaId, escolha);
  return r.ok ? r : { ok: false, error: MENSAGEM_BLOQUEIO_SUPORTE[r.motivo] };
}

export async function cancelarReservaAdmin(
  reservaId: string,
  escolha: EscolhaSuporte,
  motivo: string,
  valorEsperado: number,
): Promise<{ ok: true } | { ok: false; error: string; previa?: PreviaSuporte }> {
  const adm = await exigirAdmin();
  if (!adm.ok) return adm;

  const r = await cancelarReservaSuporte({
    reservaId, adminId: adm.adminId, adminNome: adm.nome, escolha, motivo, valorEsperado,
  });
  if (!r.ok) {
    return {
      ok: false,
      error: r.motivo === 'cobranca' && r.erro ? r.erro : MENSAGEM_BLOQUEIO_SUPORTE[r.motivo],
      ...(r.previa ? { previa: r.previa } : {}),
    };
  }

  await registrarAuditoria({
    adminId: adm.adminId,
    acao: 'reserva.cancelar',
    entidade: 'reserva',
    entidadeId: reservaId,
    depois: {
      quem: escolha.quem,
      regime: escolha.quem === 'cliente' ? escolha.regime : { tipo: 'integral' },
      status_anterior: r.previa.status,
      valor_pago: r.previa.valorPago,
      valor_cliente: r.previa.valorCliente,
      gestor_mantido: r.previa.gestorMantido,
      reembolsos: r.reembolsoIds,
    } as unknown as Json,
    motivo,
  });

  const ids = r.reembolsoIds;
  after(() =>
    Promise.all([emailReservaCancelada(reservaId), emailGestorReservaCancelada(reservaId), processarReembolsos(ids)]),
  );

  revalidatePath(`/administrator/reservas/${reservaId}`);
  revalidatePath('/administrator/reservas');
  revalidatePath('/administrator/cancelamento/reembolsos');
  revalidatePath('/painel/agendamentos');
  revalidatePath(`/painel/agendamentos/${reservaId}`);
  revalidatePath('/minhas-reservas');
  revalidatePath(`/minhas-reservas/${reservaId}`);
  return { ok: true };
}
