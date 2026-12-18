import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { cancelarPedidoAguardando, PAGAMENTO_PAGO } from '@/lib/pagamentos/pedidos';
import { cancelarCobrancaAvulsa } from '@/lib/pagamentos/avulso';
import { registrarEventoPedido } from '@/lib/pagamentos/historico';
import type { Idioma } from '@/i18n/config';
import type {
  CancelamentoReembolsoModo, FormaPagamentoCodigo, GatewayPagamento, Json, PedidoEventoAtor, PedidoStatus,
  ReservaCanceladaEmNomeDe, ReservaCanceladaPor, ReservaStatus,
} from '@/types/supabase';
import { COLUNAS_POLITICA_RESERVA, politicaDaReserva, prazosDeJson, type LinhaPoliticaReserva } from './server';
import { calcularReembolso, proximaMudancaReembolso, type CalculoReembolso, type RegraReembolso } from './reembolso';

/**
 * Cancelamento de reserva PAGA com reembolso — Fase C1 (SPEC §127). O cliente vê a prévia (quanto
 * volta agora), confirma, e a reserva é cancelada com o reembolso gravado numa só transação
 * (`cancelar_reserva_com_reembolso`). O estorno sai logo depois, sozinho (`estorno.ts`, SPEC §128);
 * o que falhar fica na fila do admin (Cancelamento → Reembolsos).
 *
 * C4 (SPEC §130): o cálculo dos itens pagos (`calcularItensPagos`) e a gravação
 * (`executarCancelamento`) são compartilhados com o gestor/equipe (`painel.ts`) e o suporte
 * (`suporte.ts`).
 */

// ─── Chave de ativação ───────────────────────────────────────────────────────

/** Modo do cancelamento pelo site. Sem a migration (coluna ausente) = desligado. */
export async function modoCancelamentoReembolso(): Promise<CancelamentoReembolsoModo> {
  const { data, error } = await supabaseAdmin
    .from('financeiro_config')
    .select('cancelamento_reembolso_modo')
    .eq('singleton', true)
    .maybeSingle();
  if (error || !data) return 'desligado';
  const modo = data.cancelamento_reembolso_modo;
  return modo === 'ligado' || modo === 'teste' ? modo : 'desligado';
}

/** O usuário pode cancelar reserva paga pelo site? ('teste' = só contas admin.) */
export async function cancelamentoPagoLiberado(userId: string): Promise<boolean> {
  const modo = await modoCancelamentoReembolso();
  if (modo === 'ligado') return true;
  if (modo === 'teste') return checkRoleInDb(userId, ['admin']);
  return false;
}

// ─── Contexto ────────────────────────────────────────────────────────────────

export type BloqueioCancelamento =
  | 'desligado'      // recurso desligado para este usuário
  | 'nao_encontrada' // reserva de outra pessoa ou inexistente
  | 'sem_politica'   // reserva anterior às políticas (D27: só pelo suporte)
  | 'status'         // não está num status que permite cancelar
  | 'ja_comecou'     // o passeio já começou
  | 'pedido'         // pedido não está pago, ou pagamento ambíguo
  | 'existente'      // já há reembolso registrado
  | 'repassado';     // o repasse ao gestor já foi feito: o suporte resolve à parte

/** Como o reembolso do passeio é calculado (opcionais e cobranças avulsas sempre 100% — D23). */
export type RegimeReembolso =
  | { tipo: 'politica' }
  | { tipo: 'integral' }
  | { tipo: 'manual'; percentual: number };

type PedidoLinha = {
  id: string;
  numero: number;
  status: PedidoStatus;
  valor_itens: number;
  valor_total: number;
};

type PagamentoPago = {
  id: string;
  valor: number;
  forma_pagamento: FormaPagamentoCodigo;
  gateway: GatewayPagamento;
};

type AvulsaLinha = { pedido_id: string; titulo: string; pedido: PedidoLinha };

export type ReservaCancelamento = LinhaPoliticaReserva & {
  id: string;
  cliente_id: string;
  owner_id: string;
  status: ReservaStatus;
  pagamento_exigido: boolean;
  total_adicionais: number;
  data_reserva: string;
  pedido: PedidoLinha | PedidoLinha[] | null;
};

export type ItemReembolso = {
  pedidoId: string;
  pagamentoId: string;
  item: 'reserva' | 'avulsa';
  calculo: CalculoReembolso;
};

type Contexto = {
  reserva: ReservaCancelamento;
  itens: ItemReembolso[];
  avulsasAbertas: string[];
  formaPagamento: FormaPagamentoCodigo;
  agora: Date;
};

const um = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

/** Pedido do passeio (tipo `reserva`) da reserva, se houver. */
export const pedidoDaReserva = (r: ReservaCancelamento): PedidoLinha | null => um(r.pedido);

async function pagamentoPagoDoPedido(pedidoId: string): Promise<PagamentoPago | null> {
  const { data } = await supabaseAdmin
    .from('pagamento')
    .select('id, valor, forma_pagamento, gateway')
    .eq('pedido_id', pedidoId)
    .in('status', PAGAMENTO_PAGO);
  // Mais de um pagamento pago (cobrança duplicada) precisa do suporte.
  return data && data.length === 1 ? (data[0] as PagamentoPago) : null;
}

/** Reserva com a política congelada e o pedido do passeio (base de todo cancelamento). */
export async function lerReservaCancelamento(reservaId: string): Promise<ReservaCancelamento | null> {
  const { data } = await supabaseAdmin
    .from('reserva')
    .select(`id, cliente_id, owner_id, status, pagamento_exigido, total_adicionais, data_reserva, ${COLUNAS_POLITICA_RESERVA},
             pedido ( id, numero, status, valor_itens, valor_total )`)
    .eq('id', reservaId)
    .maybeSingle();
  return (data as unknown as ReservaCancelamento | null) ?? null;
}

export type ItensPagos = {
  itens: ItemReembolso[];
  /** Cobranças avulsas ainda em aberto (encerradas junto com o cancelamento). */
  avulsasAbertas: string[];
  formaPagamento: FormaPagamentoCodigo | null;
};

/**
 * Pedidos pagos da reserva — o do passeio (se pago) e as cobranças avulsas pagas — com o
 * reembolso calculado no instante `agora`. O passeio segue o `regime`; as avulsas voltam 100%
 * (D23). Bloqueia o que o site não resolve sozinho: pedido estornado/em disputa, pagamento
 * duplicado, reembolso já registrado e repasse já feito ao gestor.
 */
export async function calcularItensPagos(
  reserva: ReservaCancelamento,
  agora: Date,
  regime: RegimeReembolso,
): Promise<{ ok: true; v: ItensPagos } | { ok: false; motivo: BloqueioCancelamento }> {
  const pedido = pedidoDaReserva(reserva);
  if (pedido && ['reembolsado', 'reembolsado_parcial', 'em_disputa'].includes(pedido.status)) {
    return { ok: false, motivo: 'pedido' };
  }
  const pedidoPago = pedido?.status === 'pago' ? pedido : null;

  const [pagamento, { data: avulsasData }, { count: existentes }] = await Promise.all([
    pedidoPago ? pagamentoPagoDoPedido(pedidoPago.id) : Promise.resolve(null),
    supabaseAdmin
      .from('pedido_avulso')
      .select('pedido_id, titulo, pedido!inner ( id, numero, status, valor_itens, valor_total )')
      .eq('reserva_id', reserva.id),
    supabaseAdmin
      .from('reembolso')
      .select('id', { count: 'exact', head: true })
      .eq('reserva_id', reserva.id)
      .neq('status', 'cancelado'),
  ]);
  if (pedidoPago && !pagamento) return { ok: false, motivo: 'pedido' };
  if (existentes) return { ok: false, motivo: 'existente' };

  const avulsas = (avulsasData ?? []) as unknown as AvulsaLinha[];
  // Cobrança avulsa em disputa ou já estornada em parte: o suporte resolve.
  if (avulsas.some((a) => a.pedido.status === 'em_disputa' || a.pedido.status === 'reembolsado_parcial')) {
    return { ok: false, motivo: 'pedido' };
  }

  const itens: ItemReembolso[] = [];
  if (pedidoPago && pagamento) {
    const base = {
      valorPago: Number(pagamento.valor),
      valorItens: Number(pedidoPago.valor_itens),
      totalAdicionais: Number(reserva.total_adicionais),
      instante: agora,
    };
    let calculo: CalculoReembolso;
    if (regime.tipo === 'integral') {
      calculo = calcularReembolso({ ...base, integral: true });
    } else if (regime.tipo === 'manual') {
      calculo = calcularReembolso({ ...base, percentualManual: regime.percentual });
    } else {
      const prazos = prazosDeJson(reserva.politica_prazos);
      if (!prazos) return { ok: false, motivo: 'sem_politica' };
      calculo = calcularReembolso({ ...base, prazos, arrependimentoAte: reserva.arrependimento_ate });
    }
    itens.push({ pedidoId: pedidoPago.id, pagamentoId: pagamento.id, item: 'reserva', calculo });
  }

  let formaPagamento: FormaPagamentoCodigo | null = pagamento?.forma_pagamento ?? null;
  for (const a of avulsas.filter((x) => x.pedido.status === 'pago')) {
    const pag = await pagamentoPagoDoPedido(a.pedido_id);
    if (!pag) return { ok: false, motivo: 'pedido' };
    formaPagamento ??= pag.forma_pagamento;
    itens.push({
      pedidoId: a.pedido_id,
      pagamentoId: pag.id,
      item: 'avulsa',
      calculo: calcularReembolso({
        valorPago: Number(pag.valor),
        valorItens: Number(a.pedido.valor_itens),
        totalAdicionais: 0,
        instante: agora,
        integral: true,
      }),
    });
  }

  // Repasse já feito ao gestor: o dinheiro já saiu do Boatzy (o banco também confere).
  if (itens.length) {
    const { count: repassados } = await supabaseAdmin
      .from('repasse_item')
      .select('id', { count: 'exact', head: true })
      .in('pedido_id', itens.map((i) => i.pedidoId))
      .eq('cancelado', false);
    if (repassados) return { ok: false, motivo: 'repassado' };
  }

  return {
    ok: true,
    v: {
      itens,
      avulsasAbertas: avulsas.filter((a) => a.pedido.status === 'aguardando_pagamento').map((a) => a.pedido_id),
      formaPagamento,
    },
  };
}

/**
 * Carrega a reserva do cliente e calcula o reembolso de cada pedido pago (reserva + cobranças
 * avulsas pagas, que voltam 100% — D23) no instante `agora`.
 */
async function carregarContexto(
  reservaId: string,
  clienteId: string,
  agora: Date,
): Promise<{ ok: true; ctx: Contexto } | { ok: false; motivo: BloqueioCancelamento }> {
  const reserva = await lerReservaCancelamento(reservaId);
  if (!reserva || reserva.cliente_id !== clienteId) return { ok: false, motivo: 'nao_encontrada' };
  if (reserva.status !== 'confirmada') return { ok: false, motivo: 'status' };

  const prazos = prazosDeJson(reserva.politica_prazos);
  if (!prazos || !reserva.inicio_passeio_em) return { ok: false, motivo: 'sem_politica' };
  if (agora.getTime() >= new Date(reserva.inicio_passeio_em).getTime()) return { ok: false, motivo: 'ja_comecou' };

  const pedido = pedidoDaReserva(reserva);
  if (!pedido || pedido.status !== 'pago') return { ok: false, motivo: 'pedido' };

  const r = await calcularItensPagos(reserva, agora, { tipo: 'politica' });
  if (!r.ok) return r;
  if (r.v.itens[0]?.item !== 'reserva' || !r.v.formaPagamento) return { ok: false, motivo: 'pedido' };

  return {
    ok: true,
    ctx: { reserva, itens: r.v.itens, avulsasAbertas: r.v.avulsasAbertas, formaPagamento: r.v.formaPagamento, agora },
  };
}

// ─── Prévia ──────────────────────────────────────────────────────────────────

/** O que a tela mostra antes de confirmar (serializável). */
export type PreviaCancelamento = {
  politicaNome: string;
  regra: RegraReembolso;
  /** Percentual aplicado ao passeio. */
  percentual: number;
  /** Total pago (reserva + cobranças avulsas pagas). */
  valorPago: number;
  /** Total que volta ao cliente. */
  valorCliente: number;
  passeio: { pago: number; devolvido: number };
  opcionais: { pago: number; devolvido: number } | null;
  avulsas: { pago: number; devolvido: number } | null;
  /** Até quando este valor vale e para quanto muda depois. */
  validoAte: string | null;
  depois: number | null;
  formaPagamento: FormaPagamentoCodigo;
  calculadoEm: string;
};

const soma = (xs: number[]) => Math.round(xs.reduce((s, x) => s + Math.round(x * 100), 0)) / 100;

async function montarPrevia(ctx: Contexto, idioma: Idioma): Promise<PreviaCancelamento> {
  const politica = await politicaDaReserva(ctx.reserva as unknown as LinhaPoliticaReserva & { id: string }, idioma);
  const principal = ctx.itens[0].calculo;
  const avulsas = ctx.itens.filter((i) => i.item === 'avulsa').map((i) => i.calculo);
  const prazos = prazosDeJson(ctx.reserva.politica_prazos)!;
  const mudanca = proximaMudancaReembolso(prazos, ctx.reserva.arrependimento_ate, ctx.agora);
  return {
    politicaNome: politica?.nome ?? '',
    regra: principal.regra,
    percentual: principal.percentual,
    valorPago: soma(ctx.itens.map((i) => i.calculo.valorPago)),
    valorCliente: soma(ctx.itens.map((i) => i.calculo.valorCliente)),
    passeio: { pago: principal.passeio.pago, devolvido: principal.passeio.devolvido },
    opcionais: principal.opcionais.pago > 0 ? { pago: principal.opcionais.pago, devolvido: principal.opcionais.devolvido } : null,
    avulsas: avulsas.length
      ? { pago: soma(avulsas.map((a) => a.valorPago)), devolvido: soma(avulsas.map((a) => a.valorCliente)) }
      : null,
    validoAte: mudanca?.ate ?? null,
    depois: mudanca?.percentual ?? null,
    formaPagamento: ctx.formaPagamento,
    calculadoEm: ctx.agora.toISOString(),
  };
}

export async function previaCancelamentoCliente(
  reservaId: string,
  clienteId: string,
  idioma: Idioma,
): Promise<{ ok: true; previa: PreviaCancelamento } | { ok: false; motivo: BloqueioCancelamento }> {
  if (!(await cancelamentoPagoLiberado(clienteId))) return { ok: false, motivo: 'desligado' };
  const r = await carregarContexto(reservaId, clienteId, new Date());
  if (!r.ok) return r;
  return { ok: true, previa: await montarPrevia(r.ctx, idioma) };
}

/**
 * A reserva pode ser cancelada com reembolso pelo site agora? (Para mostrar o botão; a action
 * confere tudo de novo.)
 */
export async function podeCancelarComReembolso(reservaId: string, clienteId: string): Promise<boolean> {
  if (!(await cancelamentoPagoLiberado(clienteId))) return false;
  return (await carregarContexto(reservaId, clienteId, new Date())).ok;
}

// ─── Cancelamento ────────────────────────────────────────────────────────────

/** Quem cancela (vai para `reserva.cancelada_por*`, `reembolso.origem` e a linha do tempo). */
export type QuemCancela = {
  por: ReservaCanceladaPor;
  usuarioId: string | null;
  /** Nome congelado (gestor, membro da equipe ou admin) — C4. */
  nome?: string | null;
  /** Ficha do membro da equipe (`equipe_membro`). */
  membroId?: string | null;
  /** Suporte cancelou a pedido de quem. */
  emNomeDe?: ReservaCanceladaEmNomeDe | null;
  /** Papel na linha do tempo do pedido (`pedido_evento`). */
  papel: PedidoEventoAtor;
};

export type FalhaExecucao = 'mudou' | 'repassado' | 'cobranca' | 'falha';

const MOTIVO_SISTEMA: Record<ReservaCanceladaPor, string> = {
  cliente: 'Reserva cancelada pelo cliente',
  gestor: 'Reserva cancelada pelo gestor',
  equipe: 'Reserva cancelada pela equipe do gestor',
  suporte: 'Reserva cancelada pelo suporte do Boatzy',
  clima: 'Reserva cancelada por clima ou autoridade',
};

export const limparMotivo = (m: string | null | undefined) => m?.replace(/\s+/g, ' ').trim().slice(0, 500) || null;

/**
 * Grava o cancelamento: encerra a cobrança em aberto (reserva aguardando pagamento), cancela a
 * reserva e insere os reembolsos numa só transação (`cancelar_reserva_com_reembolso`), registra a
 * linha do tempo de cada pedido e encerra as cobranças avulsas em aberto. Não confere permissão
 * nem valores: quem chama já fez isso. Os e-mails e o estorno saem depois (actions, `after()`).
 */
export async function executarCancelamento(input: {
  reserva: ReservaCancelamento;
  quem: QuemCancela;
  motivo: string | null;
  itens: ItemReembolso[];
  avulsasAbertas: string[];
}): Promise<{ ok: true; reembolsoIds: string[] } | { ok: false; motivo: FalhaExecucao; erro?: string }> {
  const { reserva, quem, itens } = input;
  const motivo = limparMotivo(input.motivo);
  const ator = { id: quem.usuarioId, papel: quem.papel };

  // Aceita aguardando pagamento: a cobrança em aberto sai antes (se já foi paga, não cancela).
  if (reserva.status === 'aguardando_pagamento') {
    const c = await cancelarPedidoAguardando(reserva.id, MOTIVO_SISTEMA[quem.por], ator);
    if (!c.ok) return { ok: false, motivo: 'cobranca', erro: c.erro };
  }

  const reembolsos = itens.map((i) => ({
    pedido_id: i.pedidoId,
    pagamento_id: i.pagamentoId,
    item: i.item,
    regra: i.calculo.regra,
    percentual: i.calculo.percentual,
    valor_pago: i.calculo.valorPago,
    valor_itens: i.calculo.valorItens,
    valor_cliente: i.calculo.valorCliente,
    gestor_mantido: i.calculo.gestorMantido,
    boatzy_mantido: i.calculo.boatzyMantido,
    calculo: i.calculo,
  }));
  // `p_quem` só quando há o que gravar: o cancelamento do cliente segue funcionando com a
  // assinatura da C1 enquanto a migration da C4 não estiver aplicada.
  const pQuem = quem.nome || quem.membroId || quem.emNomeDe
    ? { nome: quem.nome ?? null, membro_id: quem.membroId ?? null, em_nome_de: quem.emNomeDe ?? null }
    : null;

  const { data: ids, error } = await supabaseAdmin.rpc('cancelar_reserva_com_reembolso', {
    p_reserva: reserva.id,
    p_status_esperado: reserva.status,
    p_cancelada_por: quem.por,
    p_usuario: quem.usuarioId,
    p_motivo: motivo,
    p_reembolsos: reembolsos as unknown as Json,
    ...(pQuem ? { p_quem: pQuem as unknown as Json } : {}),
  });
  if (error) {
    if (/pedido_repassado/.test(error.message)) return { ok: false, motivo: 'repassado' };
    if (/reserva_mudou|pedido_mudou/.test(error.message)) return { ok: false, motivo: 'mudou' };
    console.error('[cancelamento] falha ao cancelar', reserva.id, quem.por, error.message);
    return { ok: false, motivo: 'falha' };
  }

  // Linha do tempo de cada pedido + cobranças avulsas ainda em aberto encerradas.
  await Promise.all(
    itens.map((i, n) =>
      registrarEventoPedido({
        pedidoId: i.pedidoId,
        evento: 'cancelamento_reembolso',
        atorId: quem.usuarioId,
        atorPapel: quem.papel,
        dados: {
          reembolso_id: (ids ?? [])[n] ?? null,
          valor_cliente: i.calculo.valorCliente,
          percentual: i.calculo.percentual,
          regra: i.calculo.regra,
          cancelada_por: quem.por,
          ...(quem.nome ? { nome: quem.nome } : {}),
          ...(quem.emNomeDe ? { em_nome_de: quem.emNomeDe } : {}),
          motivo,
        },
      }),
    ),
  );
  for (const pedidoId of input.avulsasAbertas) {
    const res = await cancelarCobrancaAvulsa({
      pedidoId, ator: { id: null, papel: 'sistema' }, motivo: MOTIVO_SISTEMA[quem.por], avisarCliente: false,
    });
    if (!res.ok) console.error('[cancelamento] cobrança avulsa em aberto não foi cancelada', pedidoId, res.error);
  }

  return { ok: true, reembolsoIds: (ids ?? []) as string[] };
}

export type ResultadoCancelamento =
  | { ok: true; valorCliente: number; reembolsoIds: string[] }
  | { ok: false; motivo: BloqueioCancelamento | 'mudou' | 'falha' }
  | { ok: false; motivo: 'valor_mudou'; previa: PreviaCancelamento };

/**
 * Cancela a reserva paga pelo cliente. `valorEsperado` é o que a tela mostrou: se um prazo passou
 * entre a prévia e a confirmação, devolve a prévia nova (`valor_mudou`) sem cancelar.
 */
export async function cancelarReservaPagaCliente(input: {
  reservaId: string;
  clienteId: string;
  valorEsperado: number;
  motivo: string | null;
  idioma: Idioma;
}): Promise<ResultadoCancelamento> {
  if (!(await cancelamentoPagoLiberado(input.clienteId))) return { ok: false, motivo: 'desligado' };
  const r = await carregarContexto(input.reservaId, input.clienteId, new Date());
  if (!r.ok) return r;
  const { ctx } = r;

  const valorCliente = soma(ctx.itens.map((i) => i.calculo.valorCliente));
  if (Math.abs(valorCliente - Number(input.valorEsperado)) >= 0.01) {
    return { ok: false, motivo: 'valor_mudou', previa: await montarPrevia(ctx, input.idioma) };
  }

  const res = await executarCancelamento({
    reserva: ctx.reserva,
    quem: { por: 'cliente', usuarioId: input.clienteId, papel: 'cliente' },
    motivo: input.motivo,
    itens: ctx.itens,
    avulsasAbertas: ctx.avulsasAbertas,
  });
  if (!res.ok) return { ok: false, motivo: res.motivo === 'repassado' ? 'repassado' : res.motivo === 'mudou' ? 'mudou' : 'falha' };
  return { ok: true, valorCliente, reembolsoIds: res.reembolsoIds };
}

// ─── Leitura (telas e e-mails) ───────────────────────────────────────────────

export type ResumoReembolsoReserva = {
  valorPago: number;
  valorCliente: number;
  gestorMantido: number;
  /** Todos concluídos (ou nada a devolver). */
  concluido: boolean;
  concluidoEm: string | null;
  regra: RegraReembolso;
  percentual: number;
};

export type QuemCancelouReserva = {
  por: ReservaCanceladaPor;
  /** Nome congelado (gestor, membro da equipe ou admin). null antes da C4 ou quando foi o cliente. */
  nome: string | null;
  emNomeDe: ReservaCanceladaEmNomeDe | null;
  motivo: string | null;
};

/**
 * Quem cancelou a reserva e o motivo (telas e e-mails). Lê as colunas da C4 e, se a migration
 * ainda não foi aplicada, só as da C1. null se a reserva não foi cancelada.
 */
export async function quemCancelouReserva(reservaId: string): Promise<QuemCancelouReserva | null> {
  const completo = await supabaseAdmin
    .from('reserva')
    .select('status, cancelada_por, cancelamento_motivo, cancelada_por_nome, cancelada_em_nome_de')
    .eq('id', reservaId)
    .maybeSingle();
  if (!completo.error) {
    const d = completo.data;
    if (!d || d.status !== 'cancelada') return null;
    return {
      por: d.cancelada_por ?? 'cliente',
      nome: d.cancelada_por_nome?.trim() || null,
      emNomeDe: d.cancelada_em_nome_de ?? null,
      motivo: d.cancelamento_motivo?.trim() || null,
    };
  }
  const { data } = await supabaseAdmin
    .from('reserva')
    .select('status, cancelada_por, cancelamento_motivo')
    .eq('id', reservaId)
    .maybeSingle();
  if (!data || data.status !== 'cancelada') return null;
  return { por: data.cancelada_por ?? 'cliente', nome: null, emNomeDe: null, motivo: data.cancelamento_motivo?.trim() || null };
}

/** Soma dos reembolsos vigentes da reserva (reserva + avulsas). null se não há. */
export async function reembolsoDaReserva(reservaId: string): Promise<ResumoReembolsoReserva | null> {
  const { data, error } = await supabaseAdmin
    .from('reembolso')
    .select('item, regra, percentual, valor_pago, valor_cliente, gestor_mantido, status, concluido_em')
    .eq('reserva_id', reservaId)
    .neq('status', 'cancelado');
  if (error || !data?.length) return null;
  const principal = data.find((d) => d.item === 'reserva') ?? data[0];
  const concluidos = data.filter((d) => d.status === 'concluido');
  return {
    valorPago: soma(data.map((d) => Number(d.valor_pago))),
    valorCliente: soma(data.map((d) => Number(d.valor_cliente))),
    gestorMantido: soma(data.map((d) => Number(d.gestor_mantido))),
    concluido: concluidos.length === data.length,
    concluidoEm: concluidos.length === data.length
      ? concluidos.map((d) => d.concluido_em ?? '').sort().at(-1) || null
      : null,
    regra: principal.regra,
    percentual: Number(principal.percentual),
  };
}
