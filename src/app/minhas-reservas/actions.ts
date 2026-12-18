'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { getLocale, getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { cancelarPedidoAguardando } from '@/lib/pagamentos/pedidos';
import { cancelarAvulsasDaReserva } from '@/lib/pagamentos/avulso';
import { emailReservaCancelada } from '@/lib/emails/reserva-cliente';
import { emailGestorReservaCancelada } from '@/lib/emails/reserva-gestor';
import {
  cancelarReservaPagaCliente,
  previaCancelamentoCliente,
  type BloqueioCancelamento,
  type PreviaCancelamento,
} from '@/lib/cancelamento/cancelar';
import { processarReembolsos } from '@/lib/cancelamento/estorno';
import { isIdioma, IDIOMA_PADRAO, type Idioma } from '@/i18n/config';

type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Cancelamento pelo CLIENTE: permitido enquanto a reserva está 'pendente',
 * 'aguardando_pagamento' (a cobrança é removida no Asaas antes) ou
 * 'confirmada' SEM pagamento pelo Boatzy. Reserva paga só é cancelada com a
 * política de reembolso (Fase 2). Difere de 'recusada' (negativa do gestor).
 * Grava cancelada_em.
 */
export async function cancelarReserva(reservaId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const t = await getTranslations('MinhasReservas.erros');
  if (!user) return { ok: false, error: t('sessao') };

  const { data: reserva } = await supabaseAdmin
    .from('reserva')
    .select('id, cliente_id, status, pagamento_exigido')
    .eq('id', reservaId)
    .single();

  if (!reserva || reserva.cliente_id !== user.id) {
    return { ok: false, error: t('naoEncontrada') };
  }
  if (reserva.status === 'confirmada' && reserva.pagamento_exigido) {
    return {
      ok: false,
      error: t('pagaNaoCancela'),
    };
  }
  if (reserva.status !== 'pendente' && reserva.status !== 'confirmada' && reserva.status !== 'aguardando_pagamento') {
    return { ok: false, error: t('naoPodeCancelar') };
  }

  if (reserva.status === 'aguardando_pagamento') {
    const cancelamento = await cancelarPedidoAguardando(reservaId, 'Cancelado pelo cliente');
    if (!cancelamento.ok) return { ok: false, error: cancelamento.erro ?? t('naoFoiPossivelAgora') };
  }

  // Cobranças avulsas do gestor (SPEC §34.16): as em aberto são encerradas; se alguma já foi paga, a
  // reserva só é cancelada com reembolso (Fase 2).
  if (reserva.status === 'confirmada') {
    const avulsas = await cancelarAvulsasDaReserva(reservaId, 'Reserva cancelada pelo cliente');
    if (!avulsas.ok) return { ok: false, error: avulsas.temPaga ? t('pagaNaoCancela') : t('naoFoiPossivelAgora') };
  }

  const { error } = await supabaseAdmin
    .from('reserva')
    .update({ status: 'cancelada', cancelada_em: new Date().toISOString(), cancelada_por: 'cliente', cancelada_por_usuario: user.id })
    .eq('id', reservaId)
    .eq('status', reserva.status);

  if (error) {
    console.error('[cancelarReserva] falha:', error);
    return { ok: false, error: t('erroCancelar') };
  }

  // Comprovante ao cliente e aviso ao gestor por e-mail (o in-app de ambos vem do trigger
  // `notificacao_reserva`, SPEC §64/§87).
  after(() => Promise.all([emailReservaCancelada(reservaId), emailGestorReservaCancelada(reservaId)]));

  revalidatePath('/minhas-reservas');
  revalidatePath(`/minhas-reservas/${reservaId}`);
  revalidatePath('/painel/agendamentos');
  return { ok: true };
}

// ─── Reserva paga: cancelamento com reembolso (SPEC §127) ────────────────────

type ResultadoPrevia = { ok: true; previa: PreviaCancelamento } | { ok: false; error: string };

async function idiomaAtual(): Promise<Idioma> {
  const locale = await getLocale();
  return isIdioma(locale) ? locale : IDIOMA_PADRAO;
}

async function mensagemBloqueio(motivo: BloqueioCancelamento | 'mudou' | 'falha'): Promise<string> {
  const t = await getTranslations('Cancelamento.cancelar.erros');
  return t(motivo);
}

/** Quanto volta se o cliente cancelar agora (calculado no servidor, na hora). */
export async function previaCancelamento(reservaId: string): Promise<ResultadoPrevia> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: await mensagemBloqueio('nao_encontrada') };
  const r = await previaCancelamentoCliente(reservaId, user.id, await idiomaAtual());
  return r.ok ? r : { ok: false, error: await mensagemBloqueio(r.motivo) };
}

type ResultadoCancelarPaga =
  | { ok: true }
  | { ok: false; error: string; previa?: PreviaCancelamento };

/**
 * Cancela a reserva paga com o reembolso da política. `valorEsperado` é o que a tela mostrou: se
 * um prazo passou nesse meio tempo, devolve a prévia nova para o cliente confirmar de novo.
 */
export async function cancelarReservaPaga(
  reservaId: string,
  valorEsperado: number,
  motivo: string,
): Promise<ResultadoCancelarPaga> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: await mensagemBloqueio('nao_encontrada') };

  const r = await cancelarReservaPagaCliente({
    reservaId, clienteId: user.id, valorEsperado, motivo: motivo || null, idioma: await idiomaAtual(),
  });
  if (!r.ok) {
    if (r.motivo === 'valor_mudou') {
      const t = await getTranslations('Cancelamento.cancelar');
      return { ok: false, error: t('valorMudou'), previa: r.previa };
    }
    return { ok: false, error: await mensagemBloqueio(r.motivo) };
  }

  // E-mails do cancelamento e o estorno automático (SPEC §128) — depois da resposta ao cliente.
  const reembolsoIds = r.reembolsoIds;
  after(() =>
    Promise.all([
      emailReservaCancelada(reservaId),
      emailGestorReservaCancelada(reservaId),
      processarReembolsos(reembolsoIds),
    ]),
  );

  revalidatePath('/minhas-reservas');
  revalidatePath(`/minhas-reservas/${reservaId}`);
  revalidatePath('/painel/agendamentos');
  revalidatePath('/administrator/cancelamento/reembolsos');
  return { ok: true };
}

/**
 * Avaliação pelo CLIENTE: apenas reservas 'concluida', uma avaliação por
 * reserva (UNIQUE reserva_id). roteiro_id/embarcacao_id são copiados da
 * reserva para consulta direta nas páginas públicas.
 */
export async function criarAvaliacao(
  reservaId: string,
  nota: number,
  comentario: string,
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const t = await getTranslations('MinhasReservas.erros');
  if (!user) return { ok: false, error: t('sessao') };

  if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
    return { ok: false, error: t('nota') };
  }
  const texto = comentario.trim();
  if (texto.length > 2000) {
    return { ok: false, error: t('comentarioLongo') };
  }

  const { data: reserva } = await supabaseAdmin
    .from('reserva')
    .select('id, cliente_id, status, roteiro_id, embarcacao_id')
    .eq('id', reservaId)
    .single();

  if (!reserva || reserva.cliente_id !== user.id) {
    return { ok: false, error: t('naoEncontrada') };
  }
  if (reserva.status !== 'concluida') {
    return { ok: false, error: t('soConcluidas') };
  }

  const { error } = await supabaseAdmin.from('avaliacao').insert({
    reserva_id: reservaId,
    cliente_id: user.id,
    roteiro_id: reserva.roteiro_id,
    embarcacao_id: reserva.embarcacao_id,
    nota,
    comentario: texto || null,
  });

  if (error) {
    // 23505 = unique_violation (avaliação já existe para a reserva)
    if (error.code === '23505') {
      return { ok: false, error: t('jaAvaliou') };
    }
    console.error('[criarAvaliacao] falha:', error);
    return { ok: false, error: t('erroAvaliar') };
  }

  revalidatePath('/minhas-reservas');
  if (reserva.roteiro_id) revalidatePath(`/roteiros/${reserva.roteiro_id}`);
  if (reserva.embarcacao_id) revalidatePath(`/embarcacoes/${reserva.embarcacao_id}`);
  return { ok: true };
}
