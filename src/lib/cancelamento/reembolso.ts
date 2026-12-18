/**
 * Cálculo do reembolso no cancelamento — puro (sem I/O), usado na tela (prévia) e no servidor
 * (valor gravado). Decisões de 17/12/2026 (plano, item E):
 *
 * - D17: a base é o que o cliente PAGOU (com desconto Pix e juros do cartão). O que não volta ao
 *   cliente é dividido entre gestor e Boatzy na mesma proporção da venda; as tarifas do gateway
 *   são do Boatzy (inclusive no reembolso de 100%).
 * - D23: opcionais (adicionais) e cobranças avulsas pagas voltam 100%; o percentual da faixa
 *   incide só sobre o passeio.
 * - Arrependimento: até `arrependimento_ate` (gravado no pagamento) tudo volta (100%).
 * - C4 (SPEC §130): gestor, equipe e clima → integral; o suporte, em nome do cliente, usa a política
 *   ou um percentual do passeio que ele define (`manual`) — opcionais continuam voltando 100%.
 *
 * Contas em centavos para a soma bater sempre:
 *   valor pago = devolvido ao cliente + o que o gestor ainda recebe + o que fica com o Boatzy
 */

import { faixaNoInstante, type PrazoFaixa, type PrazosPolitica } from './regras';

export type RegraReembolso = 'arrependimento' | 'faixa' | 'integral' | 'manual';

export type PartesReembolso = {
  /** Parte do valor pago que corresponde ao item (passeio ou opcionais). */
  pago: number;
  /** Quanto dessa parte volta ao cliente. */
  devolvido: number;
  /** Quanto do valor do gestor (itens) nessa parte ele ainda recebe. */
  gestor: number;
};

export type CalculoReembolso = {
  regra: RegraReembolso;
  /** Percentual aplicado ao passeio (opcionais sempre 100%). */
  percentual: number;
  /** Faixa da política que valeu (null no arrependimento, no integral e no manual). */
  faixa: PrazoFaixa | null;
  /** Instante (ISO) usado no cálculo. */
  instante: string;
  valorPago: number;
  valorItens: number;
  passeio: PartesReembolso;
  opcionais: PartesReembolso;
  /** Total que volta ao cliente. */
  valorCliente: number;
  /** O que o gestor ainda recebe no repasse. */
  gestorMantido: number;
  /** O que fica com o Boatzy (comissão proporcional; as tarifas saem daqui). */
  boatzyMantido: number;
};

const cent = (v: number) => Math.round((Number(v) || 0) * 100);
const real = (c: number) => c / 100;

export type EntradaReembolso = {
  /** O que o cliente pagou no pedido (pagamento.valor). */
  valorPago: number;
  /** Valor do gestor no pedido (pedido.valor_itens = passeio + opcionais). */
  valorItens: number;
  /** Parte de `valorItens` que é de opcionais (reserva.total_adicionais). 0 na cobrança avulsa. */
  totalAdicionais: number;
  instante: Date;
} & (
  | {
      /** Gestor/equipe cancelou, clima, cobrança avulsa: tudo volta. */
      integral: true;
    }
  | {
      integral?: false;
      /** Suporte, em nome do cliente: percentual do passeio definido por ele (0–100). */
      percentualManual: number;
    }
  | {
      integral?: false;
      percentualManual?: undefined;
      prazos: PrazosPolitica;
      /** reserva.arrependimento_ate (gravado no pagamento). */
      arrependimentoAte: string | null;
    }
);

const limitarPercentual = (v: number) => Math.round(Math.min(100, Math.max(0, Number(v) || 0)) * 100) / 100;

export function calcularReembolso(e: EntradaReembolso): CalculoReembolso {
  const pago = Math.max(0, cent(e.valorPago));
  const itens = Math.max(0, cent(e.valorItens));
  const adicionais = Math.min(Math.max(0, cent(e.totalAdicionais)), itens);
  const t = e.instante.getTime();

  let regra: RegraReembolso;
  let percentual: number;
  let faixa: PrazoFaixa | null = null;
  if (e.integral) {
    regra = 'integral';
    percentual = 100;
  } else if (e.percentualManual !== undefined) {
    regra = 'manual';
    percentual = limitarPercentual(e.percentualManual);
  } else if (e.arrependimentoAte && t <= new Date(e.arrependimentoAte).getTime()) {
    regra = 'arrependimento';
    percentual = 100;
  } else {
    faixa = faixaNoInstante(e.prazos, e.instante);
    regra = 'faixa';
    percentual = Math.min(100, Math.max(0, Number(faixa.percentual) || 0));
  }

  // Parte paga de cada item, na proporção do valor do gestor (taxa, cupom, Pix e juros incidem
  // sobre o pedido inteiro).
  const pagoOpcionais = itens > 0 ? Math.round((pago * adicionais) / itens) : 0;
  const pagoPasseio = pago - pagoOpcionais;
  const itensPasseio = itens - adicionais;

  const devolvidoPasseio = Math.round((pagoPasseio * percentual) / 100);
  const devolvidoOpcionais = pagoOpcionais;
  const valorCliente = devolvidoPasseio + devolvidoOpcionais;

  // O que não volta é dividido na proporção da venda: o gestor fica com (100 − %) do passeio.
  const gestorPasseio = Math.min(
    Math.max(0, Math.round((itensPasseio * (100 - percentual)) / 100)),
    pago - valorCliente,
  );
  const boatzyMantido = pago - valorCliente - gestorPasseio;

  return {
    regra,
    percentual,
    faixa,
    instante: e.instante.toISOString(),
    valorPago: real(pago),
    valorItens: real(itens),
    passeio: { pago: real(pagoPasseio), devolvido: real(devolvidoPasseio), gestor: real(gestorPasseio) },
    opcionais: { pago: real(pagoOpcionais), devolvido: real(devolvidoOpcionais), gestor: 0 },
    valorCliente: real(valorCliente),
    gestorMantido: real(gestorPasseio),
    boatzyMantido: real(boatzyMantido),
  };
}

/**
 * Quanto o gestor recebe em cada faixa (painel e e-mail do gestor): (100 − %) do passeio; os
 * opcionais voltam ao cliente (D23).
 */
export function gestorRecebeNaFaixa(percentual: number, valorItens: number, totalAdicionais: number): number {
  const itens = Math.max(0, cent(valorItens));
  const passeio = itens - Math.min(Math.max(0, cent(totalAdicionais)), itens);
  return real(Math.max(0, Math.round((passeio * (100 - Math.min(100, Math.max(0, percentual)))) / 100)));
}

/**
 * Quando o valor de quem cancela agora muda (fim do arrependimento ou de uma faixa) e para qual
 * percentual. null quando não muda mais.
 */
export function proximaMudancaReembolso(
  prazos: PrazosPolitica,
  arrependimentoAte: string | null,
  agora: Date,
): { ate: string; percentual: number } | null {
  const pct = (t: number) =>
    arrependimentoAte && t <= new Date(arrependimentoAte).getTime()
      ? 100
      : faixaNoInstante(prazos, new Date(t)).percentual;
  const t0 = agora.getTime();
  const atual = pct(t0);
  const limites = [arrependimentoAte, ...prazos.faixas.map((f) => f.ate)]
    .filter((x): x is string => !!x && new Date(x).getTime() >= t0)
    .sort();
  for (const ate of limites) {
    const depois = pct(new Date(ate).getTime() + 1);
    if (depois !== atual) return { ate, percentual: depois };
  }
  return null;
}
