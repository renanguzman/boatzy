import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { registrarEventoPedido } from '@/lib/pagamentos/historico';
import type {
  FormaPagamentoCodigo, GatewayPagamento, ReembolsoItem, ReembolsoMetodo, ReembolsoOrigem, ReembolsoRegra,
  ReembolsoStatus,
} from '@/types/supabase';

/**
 * Fila de reembolsos do admin (SPEC §127/§128). O estorno sai sozinho no cancelamento
 * (`estorno.ts`); aqui ficam os que falharam (tentar de novo ou marcar como feito à mão), os Pix
 * aguardando o Asaas (verificar agora) e o histórico.
 */

export type ReembolsoAdmin = {
  id: string;
  numero: number;
  reservaId: string;
  pedidoId: string;
  pedidoNumero: number | null;
  item: ReembolsoItem;
  origem: ReembolsoOrigem;
  regra: ReembolsoRegra;
  percentual: number;
  valorPago: number;
  valorItens: number;
  valorCliente: number;
  gestorMantido: number;
  boatzyMantido: number;
  status: ReembolsoStatus;
  solicitadoEm: string;
  concluidoEm: string | null;
  metodo: ReembolsoMetodo | null;
  referencia: string | null;
  erro: string | null;
  observacao: string | null;
  tentativas: number;
  proximaTentativaEm: string | null;
  cliente: string | null;
  gestor: string | null;
  itemNome: string;
  dataReserva: string;
  motivoCancelamento: string | null;
  pagamento: { id: string; forma: FormaPagamentoCodigo; gateway: GatewayPagamento; status: string } | null;
};

type Linha = {
  id: string; numero: number; reserva_id: string; pedido_id: string; item: ReembolsoItem; origem: ReembolsoOrigem;
  regra: ReembolsoRegra; percentual: number; valor_pago: number; valor_itens: number; valor_cliente: number;
  gestor_mantido: number; boatzy_mantido: number; status: ReembolsoStatus; solicitado_em: string;
  concluido_em: string | null; metodo: ReembolsoMetodo | null; referencia: string | null; erro: string | null;
  observacao: string | null; tentativas: number; proxima_tentativa_em: string | null;
  cliente: { name: string | null; email: string | null } | null;
  gestor: { name: string | null; email: string | null } | null;
  pedido: { numero: number } | null;
  reserva: { item_nome: string; data_reserva: string; cancelamento_motivo: string | null } | null;
  pagamento: { id: string; forma_pagamento: FormaPagamentoCodigo; gateway: GatewayPagamento; status: string } | null;
};

export type FiltroReembolsos = 'acao' | 'andamento' | 'concluidos' | 'todos';

/**
 * Reembolsos da fila. `acao` = falharam ou ainda não começaram; `andamento` = estorno pedido,
 * aguardando o gateway. Mais antigos primeiro nos abertos. Sem a migration: lista vazia.
 */
export async function listarReembolsos(filtro: FiltroReembolsos, limite = 200): Promise<ReembolsoAdmin[]> {
  let q = supabaseAdmin
    .from('reembolso')
    .select(`
      id, numero, reserva_id, pedido_id, item, origem, regra, percentual, valor_pago, valor_itens, valor_cliente,
      gestor_mantido, boatzy_mantido, status, solicitado_em, concluido_em, metodo, referencia, erro, observacao,
      tentativas, proxima_tentativa_em,
      cliente:users!reembolso_cliente_id_fkey ( name, email ),
      gestor:users!reembolso_gestor_id_fkey ( name, email ),
      pedido:pedido!reembolso_pedido_id_fkey ( numero ),
      reserva:reserva!reembolso_reserva_id_fkey ( item_nome, data_reserva, cancelamento_motivo ),
      pagamento:pagamento!reembolso_pagamento_id_fkey ( id, forma_pagamento, gateway, status )
    `)
    .limit(limite);
  if (filtro === 'acao') q = q.in('status', ['pendente', 'falhou']).order('solicitado_em', { ascending: true });
  else if (filtro === 'andamento') q = q.eq('status', 'processando').order('solicitado_em', { ascending: true });
  else if (filtro === 'concluidos') q = q.eq('status', 'concluido').order('concluido_em', { ascending: false });
  else q = q.order('solicitado_em', { ascending: false });

  const { data, error } = await q;
  if (error) {
    console.error('[reembolsos] falha ao listar', error.message);
    return [];
  }
  return ((data ?? []) as unknown as Linha[]).map((l) => ({
    id: l.id,
    numero: Number(l.numero),
    reservaId: l.reserva_id,
    pedidoId: l.pedido_id,
    pedidoNumero: l.pedido?.numero ?? null,
    item: l.item,
    origem: l.origem,
    regra: l.regra,
    percentual: Number(l.percentual),
    valorPago: Number(l.valor_pago),
    valorItens: Number(l.valor_itens),
    valorCliente: Number(l.valor_cliente),
    gestorMantido: Number(l.gestor_mantido),
    boatzyMantido: Number(l.boatzy_mantido),
    status: l.status,
    solicitadoEm: l.solicitado_em,
    concluidoEm: l.concluido_em,
    metodo: l.metodo,
    referencia: l.referencia,
    erro: l.erro,
    observacao: l.observacao,
    tentativas: Number(l.tentativas ?? 0),
    proximaTentativaEm: l.proxima_tentativa_em ?? null,
    cliente: l.cliente?.name ?? l.cliente?.email ?? null,
    gestor: l.gestor?.name ?? l.gestor?.email ?? null,
    itemNome: l.reserva?.item_nome ?? '',
    dataReserva: l.reserva?.data_reserva ?? '',
    motivoCancelamento: l.reserva?.cancelamento_motivo ?? null,
    pagamento: l.pagamento
      ? { id: l.pagamento.id, forma: l.pagamento.forma_pagamento, gateway: l.pagamento.gateway, status: l.pagamento.status }
      : null,
  }));
}

/** Precisam de ação (falharam ou não começaram) — badge da aba. */
export async function contarReembolsosPendentes(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from('reembolso')
    .select('id', { count: 'exact', head: true })
    .in('status', ['pendente', 'falhou']);
  return error ? 0 : (count ?? 0);
}

/** O admin fez o estorno fora (painel do Asaas, Pix manual) e registra aqui. */
export async function concluirReembolsoManual(input: {
  id: string;
  adminId: string;
  referencia: string | null;
  observacao: string | null;
}): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { data: r } = await supabaseAdmin
    .from('reembolso')
    .select('id, pedido_id, valor_cliente, status')
    .eq('id', input.id)
    .maybeSingle();
  if (!r || !['pendente', 'processando', 'falhou'].includes(r.status)) {
    return { ok: false, erro: 'Reembolso não encontrado ou já concluído.' };
  }
  const { data } = await supabaseAdmin
    .from('reembolso')
    .update({
      status: 'concluido',
      concluido_em: new Date().toISOString(),
      concluido_por: input.adminId,
      metodo: 'manual',
      referencia: input.referencia?.trim().slice(0, 200) || null,
      observacao: input.observacao?.trim().slice(0, 1000) || null,
      erro: null,
      proxima_tentativa_em: null,
    })
    .eq('id', input.id)
    .in('status', ['pendente', 'processando', 'falhou'])
    .select('id')
    .maybeSingle();
  if (!data) return { ok: false, erro: 'O reembolso mudou de situação. Atualize a página.' };
  await registrarEventoPedido({
    pedidoId: r.pedido_id, evento: 'reembolso_concluido', atorId: input.adminId, atorPapel: 'admin',
    dados: { reembolso_id: input.id, valor: Number(r.valor_cliente), metodo: 'manual', referencia: input.referencia },
  });
  return { ok: true };
}
