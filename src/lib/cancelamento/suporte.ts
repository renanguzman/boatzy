import 'server-only';

import type { FormaPagamentoCodigo, ReservaStatus } from '@/types/supabase';
import {
  calcularItensPagos,
  executarCancelamento,
  lerReservaCancelamento,
  type BloqueioCancelamento,
  type FalhaExecucao,
  type ItemReembolso,
  type RegimeReembolso,
  type ReservaCancelamento,
} from './cancelar';
import { politicaDaReserva, prazosDeJson, type LinhaPoliticaReserva } from './server';
import type { RegraReembolso } from './reembolso';

/**
 * Cancelamento pelo SUPORTE (admin) — Fase C4 (SPEC §130). Vale com a chave do cancelamento em
 * qualquer modo (é a ferramenta do suporte, inclusive para reservas sem política — D27).
 *
 * - A pedido do **cliente**: pela política da reserva no instante (depois do início vale a última
 *   faixa — não comparecimento), integral, ou um percentual do passeio definido pelo suporte.
 * - A pedido do **gestor**: 100% ao cliente (D26).
 * - **Clima ou autoridade**: 100% ao cliente (até a Fase D, quando o cliente poderá remarcar).
 *
 * Opcionais e cobranças avulsas pagas voltam 100% em todos os casos (D23). Status aceitos:
 * pendente, aguardando pagamento, confirmada e concluída (passeio que não aconteceu).
 */

export type QuemPediuSuporte = 'cliente' | 'gestor' | 'clima';

export type EscolhaSuporte = {
  quem: QuemPediuSuporte;
  /** Só a pedido do cliente; gestor e clima são sempre integrais. */
  regime: RegimeReembolso;
};

export type PreviaSuporte = {
  status: ReservaStatus;
  tipo: 'sem_pagamento' | 'aguardando_pagamento' | 'pago';
  temPolitica: boolean;
  politicaNome: string | null;
  /** O passeio já começou (pela política vale a última faixa). */
  jaComecou: boolean;
  regra: RegraReembolso | null;
  /** Percentual aplicado ao passeio. */
  percentual: number | null;
  valorPago: number;
  valorCliente: number;
  gestorMantido: number;
  boatzyMantido: number;
  passeio: { pago: number; devolvido: number } | null;
  opcionais: { pago: number; devolvido: number } | null;
  avulsas: { pago: number; devolvido: number } | null;
  formaPagamento: FormaPagamentoCodigo | null;
  calculadoEm: string;
};

const STATUS_SUPORTE: ReservaStatus[] = ['pendente', 'aguardando_pagamento', 'confirmada', 'concluida'];

export const MENSAGEM_BLOQUEIO_SUPORTE: Record<BloqueioCancelamento | FalhaExecucao | 'motivo' | 'valor_mudou' | 'percentual', string> = {
  desligado: 'Cancelamento indisponível.',
  nao_encontrada: 'Reserva não encontrada.',
  sem_politica: 'Esta reserva não tem política congelada: escolha reembolso integral ou um percentual.',
  status: 'Só é possível cancelar reservas pendentes, aguardando pagamento, confirmadas ou concluídas.',
  ja_comecou: 'O passeio já começou.',
  pedido: 'O pagamento desta reserva já foi estornado, está em disputa ou tem cobrança duplicada: resolva no pedido e no gateway.',
  existente: 'Esta reserva já tem um reembolso registrado (veja Cancelamento → Reembolsos).',
  repassado: 'O repasse desta reserva ao gestor já foi feito: cancele o repasse antes (ou trate o reembolso à parte).',
  mudou: 'A reserva mudou enquanto a tela estava aberta. Atualize a página.',
  cobranca: 'Não foi possível cancelar a cobrança em aberto no gateway. Tente de novo.',
  falha: 'Não foi possível cancelar agora. Tente de novo em instantes.',
  motivo: 'Escreva o motivo (de 10 a 500 caracteres). O cliente e o gestor recebem esta mensagem.',
  valor_mudou: 'Os valores mudaram enquanto a tela estava aberta. Confira a prévia e confirme de novo.',
  percentual: 'Informe um percentual do passeio entre 0 e 100.',
};

const soma = (xs: number[]) => Math.round(xs.reduce((s, x) => s + Math.round(x * 100), 0)) / 100;

function regimeEfetivo(e: EscolhaSuporte): RegimeReembolso | null {
  if (e.quem !== 'cliente') return { tipo: 'integral' };
  if (e.regime.tipo === 'manual') {
    const p = Number(e.regime.percentual);
    return Number.isFinite(p) && p >= 0 && p <= 100 ? { tipo: 'manual', percentual: Math.round(p * 100) / 100 } : null;
  }
  return e.regime;
}

type Avaliacao =
  | { ok: false; motivo: BloqueioCancelamento | 'percentual' }
  | { ok: true; reserva: ReservaCancelamento; itens: ItemReembolso[]; avulsasAbertas: string[]; previa: PreviaSuporte };

async function avaliar(reservaId: string, escolha: EscolhaSuporte, agora: Date): Promise<Avaliacao> {
  const regime = regimeEfetivo(escolha);
  if (!regime) return { ok: false, motivo: 'percentual' };
  const reserva = await lerReservaCancelamento(reservaId);
  if (!reserva) return { ok: false, motivo: 'nao_encontrada' };
  if (!STATUS_SUPORTE.includes(reserva.status)) return { ok: false, motivo: 'status' };

  const temPolitica = !!prazosDeJson(reserva.politica_prazos);
  let itens: ItemReembolso[] = [];
  let avulsasAbertas: string[] = [];
  let formaPagamento: FormaPagamentoCodigo | null = null;
  if (reserva.status === 'confirmada' || reserva.status === 'concluida') {
    const r = await calcularItensPagos(reserva, agora, regime);
    if (!r.ok) return r;
    ({ itens, avulsasAbertas, formaPagamento } = r.v);
  }

  const politica = temPolitica
    ? await politicaDaReserva(reserva as unknown as LinhaPoliticaReserva & { id: string }, 'pt-BR')
    : null;
  const principal = itens.find((i) => i.item === 'reserva')?.calculo ?? null;
  const avulsas = itens.filter((i) => i.item === 'avulsa').map((i) => i.calculo);
  const tipo: PreviaSuporte['tipo'] = itens.length ? 'pago' : reserva.status === 'aguardando_pagamento' ? 'aguardando_pagamento' : 'sem_pagamento';

  return {
    ok: true,
    reserva,
    itens,
    avulsasAbertas,
    previa: {
      status: reserva.status,
      tipo,
      temPolitica,
      politicaNome: politica?.nome ?? null,
      jaComecou: !!reserva.inicio_passeio_em && agora.getTime() >= new Date(reserva.inicio_passeio_em).getTime(),
      regra: principal?.regra ?? (avulsas.length ? 'integral' : null),
      percentual: principal?.percentual ?? (avulsas.length ? 100 : null),
      valorPago: soma(itens.map((i) => i.calculo.valorPago)),
      valorCliente: soma(itens.map((i) => i.calculo.valorCliente)),
      gestorMantido: soma(itens.map((i) => i.calculo.gestorMantido)),
      boatzyMantido: soma(itens.map((i) => i.calculo.boatzyMantido)),
      passeio: principal ? { pago: principal.passeio.pago, devolvido: principal.passeio.devolvido } : null,
      opcionais: principal && principal.opcionais.pago > 0
        ? { pago: principal.opcionais.pago, devolvido: principal.opcionais.devolvido }
        : null,
      avulsas: avulsas.length
        ? { pago: soma(avulsas.map((a) => a.valorPago)), devolvido: soma(avulsas.map((a) => a.valorCliente)) }
        : null,
      formaPagamento,
      calculadoEm: agora.toISOString(),
    },
  };
}

export async function previaCancelamentoSuporte(
  reservaId: string,
  escolha: EscolhaSuporte,
): Promise<{ ok: true; previa: PreviaSuporte } | { ok: false; motivo: BloqueioCancelamento | 'percentual' }> {
  const a = await avaliar(reservaId, escolha, new Date());
  return a.ok ? { ok: true, previa: a.previa } : a;
}

export type ResultadoCancelamentoSuporte =
  | { ok: true; previa: PreviaSuporte; reembolsoIds: string[] }
  | { ok: false; motivo: keyof typeof MENSAGEM_BLOQUEIO_SUPORTE; erro?: string; previa?: PreviaSuporte };

/**
 * Cancela pela escolha do suporte. `valorEsperado` = o que a prévia mostrou como devolvido ao
 * cliente: se um prazo da política passou nesse meio tempo, devolve a prévia nova sem cancelar.
 */
export async function cancelarReservaSuporte(input: {
  reservaId: string;
  adminId: string;
  adminNome: string;
  escolha: EscolhaSuporte;
  motivo: string;
  valorEsperado: number;
}): Promise<ResultadoCancelamentoSuporte> {
  const motivo = input.motivo.replace(/\s+/g, ' ').trim();
  if (motivo.length < 10 || motivo.length > 500) return { ok: false, motivo: 'motivo' };

  const a = await avaliar(input.reservaId, input.escolha, new Date());
  if (!a.ok) return { ok: false, motivo: a.motivo };
  if (Math.abs(a.previa.valorCliente - Number(input.valorEsperado || 0)) >= 0.01) {
    return { ok: false, motivo: 'valor_mudou', previa: a.previa };
  }
  const clima = input.escolha.quem === 'clima';
  const res = await executarCancelamento({
    reserva: a.reserva,
    quem: {
      por: clima ? 'clima' : 'suporte',
      usuarioId: input.adminId,
      nome: input.adminNome,
      emNomeDe: clima ? null : input.escolha.quem === 'gestor' ? 'gestor' : 'cliente',
      papel: 'admin',
    },
    motivo,
    itens: a.itens,
    avulsasAbertas: a.avulsasAbertas,
  });
  if (!res.ok) return { ok: false, motivo: res.motivo, erro: res.erro };
  return { ok: true, previa: a.previa, reembolsoIds: res.reembolsoIds };
}
