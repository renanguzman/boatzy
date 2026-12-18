import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { removerCobranca } from '@/lib/asaas/cobrancas';
import { mensagemErroAsaas } from '@/lib/asaas/client';
import { estornarCobranca } from '@/lib/pagarme/pedidos';
import { mensagemErroPagarme, PagarmeError } from '@/lib/pagarme/client';
import type { PagamentoStatus, PedidoEventoAtor, PedidoTipo } from '@/types/supabase';
import {
  emailGestorPedidoExpirado, emailPagamentoConfirmado, emailPedidoExpirado, emailReservaPaga, type DadosPedidoEmail,
} from './emails';
import { registrarEventoPedido } from './historico';
import { whatsappPagamentoConfirmadoGestor } from '@/lib/whatsapp/reserva';
import { gravarArrependimento } from '@/lib/cancelamento/server';

/**
 * Ciclo de vida do pedido (SPEC §34.11):
 *
 *   aceite do gestor → pedido `aguardando_pagamento` + reserva `aguardando_pagamento` (segura a data)
 *   pagamento confirmado (webhook) → pedido `pago` + reserva `confirmada`
 *   prazo vencido sem pagamento → cobranças removidas no Asaas → pedido `expirado` + reserva `expirada`
 *
 * Cobrança avulsa (`pedido.tipo = 'avulso'`, SPEC §34.16): mesmo ciclo, mas
 * NUNCA altera a reserva (que já está confirmada/concluída).
 *
 * Toda transição é guardada pelo status de origem (UPDATE … WHERE status = …),
 * então chamadas repetidas ou concorrentes não fazem nada a mais.
 */

/** Pagamentos em que nada foi pago — podem ser removidos no Asaas. */
export const PAGAMENTO_CANCELAVEL: PagamentoStatus[] = ['pendente', 'em_analise', 'vencido'];
/** Pagamentos com dinheiro confirmado. */
export const PAGAMENTO_PAGO: PagamentoStatus[] = ['confirmado', 'recebido'];

/**
 * Prazo para pagar: `horas` após o aceite, mas nunca depois do fim do dia do
 * passeio (a reserva só tem data — horário de Brasília, sem horário de verão).
 */
export function calcularExpiracao(agora: Date, horas: number, dataReserva: string): Date {
  const pelaJanela = new Date(agora.getTime() + horas * 3_600_000);
  const fimDoDiaDoPasseio = new Date(`${dataReserva}T23:59:59-03:00`);
  return pelaJanela < fimDoDiaDoPasseio ? pelaJanela : fimDoDiaDoPasseio;
}

/**
 * Remove no gateway (Asaas; Pagar.me se a análise ainda não terminou) as cobranças ainda não pagas do pedido e marca os pagamentos
 * como `cancelado`. Devolve `ok: false` se alguma remoção falhou (ex.: a
 * cobrança acabou de ser paga) — quem chamou não deve encerrar o pedido.
 */
export async function cancelarCobrancasPendentes(
  pedidoId: string,
  opts: { excetoPagamentoId?: string } = {},
): Promise<{ ok: boolean; erro?: string }> {
  let consulta = supabaseAdmin
    .from('pagamento')
    .select('id, gateway, asaas_payment_id, asaas_parcelamento_id, gateway_cobranca_id')
    .eq('pedido_id', pedidoId)
    .in('status', PAGAMENTO_CANCELAVEL);
  if (opts.excetoPagamentoId) consulta = consulta.neq('id', opts.excetoPagamentoId);
  const { data: pendentes, error } = await consulta;
  if (error) return { ok: false, erro: error.message };

  let erro: string | undefined;
  for (const p of pendentes ?? []) {
    if (p.asaas_payment_id) {
      try {
        await removerCobranca({ paymentId: p.asaas_payment_id, parcelamentoId: p.asaas_parcelamento_id });
      } catch (err) {
        erro = mensagemErroAsaas(err);
        console.error('[pagamentos/pedidos] falha ao remover cobrança', p.asaas_payment_id, erro);
        continue;
      }
    }
    // Cartão na Pagar.me ainda em análise/pendente: cancela a cobrança para não ser capturada depois.
    if (p.gateway === 'pagarme' && p.gateway_cobranca_id) {
      try {
        await estornarCobranca(p.gateway_cobranca_id);
      } catch (err) {
        if (!(err instanceof PagarmeError && err.status === 404)) {
          erro = mensagemErroPagarme(err);
          console.error('[pagamentos/pedidos] falha ao cancelar cobrança Pagar.me', p.gateway_cobranca_id, erro);
          continue;
        }
      }
    }
    // O movimento "cancelamento" entra no histórico pelo webhook PAYMENT_DELETED.
    await supabaseAdmin
      .from('pagamento')
      .update({ status: 'cancelado' })
      .eq('id', p.id)
      .in('status', PAGAMENTO_CANCELAVEL);
  }
  return erro ? { ok: false, erro } : { ok: true };
}

type ReservaEmail = { id: string; item_nome: string; data_reserva: string };

export type DadosEmailPedido = {
  numero: number;
  status: string;
  tipo: PedidoTipo;
  expira_em: string | null;
  valor_total: number;
  valor_itens: number;
  valor_comissao: number;
  valor_desconto: number;
  /** Tentativa confirmada: valor cobrado e desconto Pix (SPEC §124). */
  pago: { valor: number; descontoPix: number; percentual: number } | null;
  /** Reserva do pedido — no avulso, a reserva de origem da cobrança. */
  reserva_id: string;
  reserva: ReservaEmail | null;
  avulso: { pedidoId: string; titulo: string } | null;
  cliente: { name: string; email: string } | null;
  gestor: { name: string; email: string } | null;
};

/** Pedido + reserva (de origem, no avulso) + cliente/gestor, para os e-mails. */
export async function dadosParaEmail(pedidoId: string): Promise<DadosEmailPedido | null> {
  const { data } = await supabaseAdmin
    .from('pedido')
    .select(
      `id, numero, status, tipo, expira_em, valor_total, valor_itens, valor_comissao, valor_desconto,
       pagamento ( valor, status, valor_desconto_pix, desconto_pix_percentual ),
       reserva:reserva_id ( id, item_nome, data_reserva ),
       pedido_avulso ( titulo, reserva:reserva_id ( id, item_nome, data_reserva ) ),
       cliente:users!pedido_cliente_id_fkey ( name, email ),
       gestor:users!pedido_gestor_id_fkey ( name, email )`,
    )
    .eq('id', pedidoId)
    .single();
  const d = data as unknown as (Omit<DadosEmailPedido, 'reserva_id' | 'avulso' | 'pago'> & {
    id: string;
    pedido_avulso: { titulo: string; reserva: ReservaEmail | null } | null;
    pagamento: { valor: number; status: string; valor_desconto_pix: number; desconto_pix_percentual: number }[] | null;
  }) | null;
  if (!d) return null;
  const pa = Array.isArray(d.pedido_avulso) ? (d.pedido_avulso[0] ?? null) : d.pedido_avulso;
  const reserva = d.tipo === 'avulso' ? pa?.reserva ?? null : d.reserva;
  return {
    numero: d.numero,
    status: d.status,
    tipo: d.tipo,
    expira_em: d.expira_em,
    valor_total: d.valor_total,
    valor_itens: d.valor_itens,
    valor_comissao: d.valor_comissao,
    valor_desconto: d.valor_desconto,
    pago: (() => {
      const pg = (d.pagamento ?? []).find((p) => (PAGAMENTO_PAGO as string[]).includes(p.status));
      return pg
        ? { valor: Number(pg.valor), descontoPix: Number(pg.valor_desconto_pix ?? 0), percentual: Number(pg.desconto_pix_percentual ?? 0) }
        : null;
    })(),
    reserva_id: reserva?.id ?? '',
    reserva,
    avulso: d.tipo === 'avulso' && pa ? { pedidoId: d.id, titulo: pa.titulo } : null,
    cliente: d.cliente,
    gestor: d.gestor,
  };
}

/** Campos comuns dos e-mails do pedido (null se a reserva não foi encontrada). */
export function baseEmailPedido(d: DadosEmailPedido): DadosPedidoEmail | null {
  if (!d.reserva) return null;
  return {
    reservaId: d.reserva_id,
    pedidoNumero: d.numero,
    itemNome: d.reserva.item_nome,
    dataReserva: d.reserva.data_reserva,
    valorTotal: Number(d.valor_total),
    avulso: d.avulso,
    pago: d.pago,
  };
}

/**
 * Pagamento confirmado: pedido → `pago`, reserva → `confirmada` (só no pedido
 * da reserva), remove as outras cobranças pendentes do mesmo pedido (ex.: um
 * Pix gerado antes de o cliente pagar no cartão) e avisa cliente e gestor. Idempotente.
 * Devolve false se o pedido não estava aguardando pagamento.
 */
export async function confirmarPedidoPago(pedidoId: string): Promise<boolean> {
  const pagoEm = new Date();
  const { data: pedido } = await supabaseAdmin
    .from('pedido')
    .update({ status: 'pago', pago_em: pagoEm.toISOString() })
    .eq('id', pedidoId)
    .eq('status', 'aguardando_pagamento')
    .select('id, reserva_id, tipo')
    .maybeSingle();
  if (!pedido) return false;
  await registrarEventoPedido({ pedidoId, evento: 'pago' });

  if (pedido.tipo === 'reserva' && pedido.reserva_id) {
    const { error } = await supabaseAdmin
      .from('reserva')
      .update({ status: 'confirmada' })
      .eq('id', pedido.reserva_id)
      .eq('status', 'aguardando_pagamento');
    if (error) console.error('[pagamentos/pedidos] falha ao confirmar reserva', pedido.reserva_id, error.message);
    // Arrependimento da política de cancelamento: 100% até 24h após o pagamento (SPEC §125).
    else await gravarArrependimento(pedido.reserva_id, pagoEm);
  }

  await cancelarCobrancasPendentes(pedidoId);

  const d = await dadosParaEmail(pedidoId);
  const base = d ? baseEmailPedido(d) : null;
  if (d && base) {
    await Promise.all([
      emailPagamentoConfirmado({ ...base, para: d.cliente?.email ?? '', nome: d.cliente?.name ?? '' }),
      emailReservaPaga({
        ...base,
        para: d.gestor?.email ?? '',
        nome: d.gestor?.name ?? '',
        clienteNome: d.cliente?.name ?? 'O cliente',
        valorItens: Number(d.valor_itens),
      }),
    ]);
    // WhatsApp ao gestor só no pedido da reserva (a cobrança avulsa não tem template).
    if (pedido.tipo === 'reserva') await whatsappPagamentoConfirmadoGestor(base.reservaId, Number(d.valor_itens));
  }
  return true;
}

export type ResultadoExpiracao = 'expirado' | 'confirmado' | 'cobranca_nao_removida' | 'nao_aguardando';

/**
 * Encerra UM pedido aguardando pagamento: remove as cobranças no Asaas (para
 * não poderem mais ser pagas), marca pedido `expirado` e reserva `expirada`
 * (libera a data) e avisa cliente e gestor. Se já existe pagamento confirmado
 * (webhook ainda não aplicado), confirma o pedido em vez de expirar. Se alguma
 * cobrança não pôde ser removida, não encerra (tenta de novo depois).
 */
export async function expirarPedido(pedidoId: string, motivo: string): Promise<ResultadoExpiracao> {
  const { data: pedido } = await supabaseAdmin
    .from('pedido')
    .select('id, reserva_id, status, tipo')
    .eq('id', pedidoId)
    .maybeSingle();
  if (!pedido || pedido.status !== 'aguardando_pagamento') return 'nao_aguardando';

  const { count: pagos } = await supabaseAdmin
    .from('pagamento')
    .select('id', { count: 'exact', head: true })
    .eq('pedido_id', pedido.id)
    .in('status', PAGAMENTO_PAGO);
  if (pagos) {
    await confirmarPedidoPago(pedido.id);
    return 'confirmado';
  }

  const cancelamento = await cancelarCobrancasPendentes(pedido.id);
  if (!cancelamento.ok) return 'cobranca_nao_removida';

  const agora = new Date().toISOString();
  const { data: expirado } = await supabaseAdmin
    .from('pedido')
    .update({ status: 'expirado', cancelado_em: agora, motivo_cancelamento: motivo })
    .eq('id', pedido.id)
    .eq('status', 'aguardando_pagamento')
    .select('id')
    .maybeSingle();
  if (!expirado) return 'nao_aguardando';
  await registrarEventoPedido({ pedidoId: pedido.id, evento: 'expirado', dados: { motivo } });

  // Só o pedido da reserva segura a data; a cobrança avulsa nunca mexe na reserva.
  if (pedido.tipo === 'reserva' && pedido.reserva_id) {
    await supabaseAdmin
      .from('reserva')
      .update({ status: 'expirada', expirada_em: agora })
      .eq('id', pedido.reserva_id)
      .eq('status', 'aguardando_pagamento');
  }

  const d = await dadosParaEmail(pedido.id);
  const base = d ? baseEmailPedido(d) : null;
  if (d && base) {
    await Promise.all([
      emailPedidoExpirado({ ...base, para: d.cliente?.email ?? '', nome: d.cliente?.name ?? '' }),
      emailGestorPedidoExpirado({
        ...base, para: d.gestor?.email ?? '', nome: d.gestor?.name ?? '', clienteNome: d.cliente?.name ?? 'O cliente',
      }),
    ]);
  }
  return 'expirado';
}

/** Encerra os pedidos cujo prazo de pagamento passou (cron + chamadas lazy). */
export async function expirarPedidosVencidos(limite = 25): Promise<number> {
  const { data: vencidos, error } = await supabaseAdmin
    .from('pedido')
    .select('id')
    .eq('status', 'aguardando_pagamento')
    .lt('expira_em', new Date().toISOString())
    .order('expira_em')
    .limit(limite);
  if (error) {
    console.error('[pagamentos/pedidos] falha ao listar pedidos vencidos', error.message);
    return 0;
  }

  let expirados = 0;
  for (const pedido of vencidos ?? []) {
    if ((await expirarPedido(pedido.id, 'Prazo de pagamento expirado')) === 'expirado') expirados++;
  }
  return expirados;
}

/** Versão para chamar ao carregar páginas (transição lazy): nunca lança. */
export async function expirarPedidosVencidosSemFalhar(): Promise<void> {
  try {
    await expirarPedidosVencidos();
  } catch (err) {
    console.error('[pagamentos/pedidos] expiração lazy falhou', err instanceof Error ? err.message : err);
  }
}

/**
 * Cancela o pedido de uma reserva que ainda aguarda pagamento (ex.: o cliente
 * cancelou a solicitação). Remove as cobranças no Asaas antes; se alguma já
 * foi paga, não cancela.
 */
export async function cancelarPedidoAguardando(
  reservaId: string,
  motivo: string,
  ator: { id: string | null; papel: PedidoEventoAtor } = { id: null, papel: 'cliente' },
): Promise<{ ok: boolean; erro?: string }> {
  const { data: pedido } = await supabaseAdmin
    .from('pedido')
    .select('id, status')
    .eq('reserva_id', reservaId)
    .eq('tipo', 'reserva')
    .maybeSingle();
  if (!pedido || pedido.status !== 'aguardando_pagamento') return { ok: true };

  const cancelamento = await cancelarCobrancasPendentes(pedido.id);
  if (!cancelamento.ok) return { ok: false, erro: 'Não foi possível cancelar a cobrança. Tente novamente em instantes.' };

  const { count: pagos } = await supabaseAdmin
    .from('pagamento')
    .select('id', { count: 'exact', head: true })
    .eq('pedido_id', pedido.id)
    .in('status', PAGAMENTO_PAGO);
  if (pagos) return { ok: false, erro: 'Esta reserva já foi paga.' };

  const { data: cancelado } = await supabaseAdmin
    .from('pedido')
    .update({ status: 'cancelado', cancelado_em: new Date().toISOString(), motivo_cancelamento: motivo })
    .eq('id', pedido.id)
    .eq('status', 'aguardando_pagamento')
    .select('id')
    .maybeSingle();
  if (cancelado) await registrarEventoPedido({ pedidoId: pedido.id, evento: 'cancelado', atorId: ator.id, atorPapel: ator.papel, dados: { motivo } });
  return { ok: true };
}
