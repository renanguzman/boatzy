import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { registrarEventoPedido } from '@/lib/pagamentos/historico';
import { somaEstornosAsaas } from '@/lib/asaas/cobrancas';
import type { AsaasCobranca } from '@/lib/asaas/tipos';
import { notificarAdminsReembolsoFalhou } from '@/lib/emails/reembolso-admin';

/**
 * Estado do reembolso a partir do gateway (SPEC §128). Separado de `estorno.ts` para o webhook do
 * Asaas poder chamar sem dependência circular. Nunca lança — falha só é logada.
 */

/** Conclui o reembolso (e o estorno vinculado). */
export async function concluirReembolsoGateway(
  reembolsoId: string,
  opts: { pagamentoEstornoId?: string | null; metodo?: 'gateway' | 'manual' } = {},
): Promise<boolean> {
  const agora = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from('reembolso')
    .update({
      status: 'concluido',
      concluido_em: agora,
      metodo: opts.metodo ?? 'gateway',
      erro: null,
      proxima_tentativa_em: null,
      ...(opts.pagamentoEstornoId ? { pagamento_estorno_id: opts.pagamentoEstornoId } : {}),
    })
    .eq('id', reembolsoId)
    .in('status', ['pendente', 'processando', 'falhou'])
    .select('id, pedido_id, valor_cliente, pagamento_estorno_id')
    .maybeSingle();
  if (!data) return false;
  if (data.pagamento_estorno_id) {
    await supabaseAdmin
      .from('pagamento_estorno')
      .update({ status: 'concluido', concluido_em: agora })
      .eq('id', data.pagamento_estorno_id)
      .neq('status', 'concluido');
  }
  await registrarEventoPedido({
    pedidoId: data.pedido_id,
    evento: 'reembolso_concluido',
    atorPapel: 'sistema',
    dados: { reembolso_id: reembolsoId, valor: Number(data.valor_cliente), metodo: opts.metodo ?? 'gateway' },
  });
  return true;
}

/**
 * Marca falha. `proxima` = nova tentativa automática (null = precisa do admin, que é avisado por
 * e-mail — menos quando foi o próprio admin quem tentou e já viu o erro na tela).
 */
export async function falharReembolso(
  reembolsoId: string,
  erro: string,
  proxima: Date | null,
  opts: { avisarAdmins?: boolean } = {},
): Promise<void> {
  const { data } = await supabaseAdmin
    .from('reembolso')
    .update({ status: 'falhou', erro: erro.slice(0, 2000), proxima_tentativa_em: proxima?.toISOString() ?? null })
    .eq('id', reembolsoId)
    .neq('status', 'concluido')
    .select('pagamento_estorno_id')
    .maybeSingle();
  if (data?.pagamento_estorno_id) {
    await supabaseAdmin
      .from('pagamento_estorno')
      .update({ status: 'cancelado' })
      .eq('id', data.pagamento_estorno_id)
      .in('status', ['solicitado', 'em_andamento']);
  }
  if (!proxima && opts.avisarAdmins !== false) await notificarAdminsReembolsoFalhou(reembolsoId);
}

/**
 * Cobrança do Asaas chegou (webhook ou consulta): conclui os reembolsos do pagamento cujo valor já
 * foi estornado (`refunds[].status = DONE`, ou a cobrança toda REFUNDED) e marca como falha os que
 * estavam aguardando e tiveram o estorno negado/cancelado (PAYMENT_REFUND_DENIED).
 */
export async function sincronizarReembolsosDaCobranca(input: {
  pagamentoId: string;
  cobranca: AsaasCobranca;
  evento: string | null;
  motivoNegado?: string | null;
}): Promise<void> {
  try {
    const { data: reembolsos, error } = await supabaseAdmin
      .from('reembolso')
      .select('id, status, valor_cliente')
      .eq('pagamento_id', input.pagamentoId)
      .in('status', ['pendente', 'processando', 'falhou'])
      .order('solicitado_em', { ascending: true });
    if (error || !reembolsos?.length) return;

    const { feitos, emAndamento, cancelados } = somaEstornosAsaas(input.cobranca);
    const tudoEstornado = input.cobranca.status === 'REFUNDED';
    let saldoFeito = feitos;
    for (const r of reembolsos) {
      const valor = Number(r.valor_cliente);
      if (tudoEstornado || saldoFeito >= valor - 0.005) {
        saldoFeito -= valor;
        await concluirReembolsoGateway(r.id);
        continue;
      }
      // Negado: o evento do Asaas, ou um estorno cancelado sem outro que cubra o valor. Cobrança sem
      // `refunds` (resposta incompleta) não conta como negada — a conferência do job decide depois.
      const negado = input.evento === 'PAYMENT_REFUND_DENIED' || (cancelados > 0 && feitos + emAndamento < valor - 0.005);
      if (r.status === 'processando' && negado) {
        await falharReembolso(r.id, input.motivoNegado?.trim() || 'O Asaas negou ou cancelou o estorno.', null);
      }
    }
  } catch (err) {
    console.error('[reembolso] falha ao sincronizar com a cobrança', input.pagamentoId, err instanceof Error ? err.message : err);
  }
}
