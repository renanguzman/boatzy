/** Formato de uma linha da lista de pedidos (admin) — sem dependência de servidor. */

import type {
  AsaasAmbienteDb,
  FormaPagamentoCodigo,
  GatewayPagamento,
  PagamentoStatus,
  PedidoItemTipo,
  PedidoStatus,
  PedidoTipo,
  ReservaStatus,
  ReservaTipo,
} from '@/types/supabase';

/** Pagamentos em que o dinheiro entrou (inclui os que depois tiveram estorno parcial/disputa). */
export const PAGAMENTO_COM_DINHEIRO: PagamentoStatus[] = ['confirmado', 'recebido', 'estornado_parcial', 'em_disputa'];

export type PagamentoLinha = {
  id: string;
  forma_pagamento: FormaPagamentoCodigo;
  status: PagamentoStatus;
  numero_parcelas: number;
  ambiente: AsaasAmbienteDb;
  valor_tarifa: number | null;
  valor_liquido: number | null;
  asaas_payment_id: string | null;
  /** Gateway da tentativa e ids da Pagar.me (SPEC §109). */
  gateway: GatewayPagamento;
  gateway_pedido_id: string | null;
  gateway_cobranca_id: string | null;
  /** Juros do parcelado pagos pelo cliente (cartão Pagar.me). */
  valor_juros: number;
  /** Desconto Pix pago pelo Boatzy, congelado na tentativa (SPEC §124). */
  valor_desconto_pix: number;
  desconto_pix_percentual: number;
  criado_em: string;
  recebido_em: string | null;
  credito_previsto_em: string | null;
  pagamento_cartao: { bandeira: string; ultimos_digitos: string } | { bandeira: string; ultimos_digitos: string }[] | null;
};

export type PedidoLinha = {
  id: string;
  numero: number;
  tipo: PedidoTipo;
  status: PedidoStatus;
  criado_em: string;
  expira_em: string | null;
  pago_em: string | null;
  cancelado_em: string | null;
  valor_itens: number;
  comissao_percentual: number;
  valor_comissao: number;
  valor_desconto: number;
  valor_total: number;
  cliente: { id: string; name: string; email: string; cpf_cnpj: string | null } | null;
  gestor: { id: string; name: string; email: string } | null;
  reserva: {
    id: string;
    tipo: ReservaTipo;
    item_nome: string;
    data_reserva: string;
    data_fim_reserva: string | null;
    quantidade_pessoas: number;
    status: ReservaStatus;
  } | null;
  pagamento: PagamentoLinha[];
  pedido_desconto: { cupom_codigo: string | null }[];
  /** Cobrança avulsa (SPEC §34.16) — `reserva` acima já vem preenchida com a reserva de origem. */
  avulso: {
    titulo: string;
    valor_ajuste: number;
    motivo_ajuste: string | null;
    formas_permitidas: FormaPagamentoCodigo[];
    parcelas_max: number;
  } | null;
  itens: { descricao: string; quantidade: number; valor_total: number; tipo: PedidoItemTipo }[];
};


/** Pagamento que "representa" o pedido na lista: o pago, senão a tentativa mais recente. */
export function pagamentoPrincipal(p: PedidoLinha): PagamentoLinha | null {
  if (!p.pagamento.length) return null;
  const pago = p.pagamento.find((pg) => PAGAMENTO_COM_DINHEIRO.includes(pg.status) || pg.status === 'estornado');
  if (pago) return pago;
  return [...p.pagamento].sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0];
}

export function cartaoDe(pg: PagamentoLinha | null): string | null {
  if (!pg?.pagamento_cartao) return null;
  const c = Array.isArray(pg.pagamento_cartao) ? pg.pagamento_cartao[0] : pg.pagamento_cartao;
  return c ? `${c.bandeira} •••• ${c.ultimos_digitos}` : null;
}

/** Id da cobrança no gateway da tentativa (pay_… no Asaas, ch_… na Pagar.me). */
export function idCobrancaGateway(pg: PagamentoLinha | null): string | null {
  return pg ? (pg.gateway === 'pagarme' ? pg.gateway_cobranca_id : pg.asaas_payment_id) : null;
}
