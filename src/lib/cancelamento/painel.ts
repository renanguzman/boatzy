import 'server-only';

import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase';
import { emailReservaCancelada } from '@/lib/emails/reserva-cliente';
import { emailGestorReservaCancelada } from '@/lib/emails/reserva-gestor';
import { registrarRecadoReservaNoChat } from '@/lib/chat-recado-reserva';
import { processarReembolsos } from './estorno';
import { registrarEventoPedido } from '@/lib/pagamentos/historico';
import type { FormaPagamentoCodigo, ReservaStatus } from '@/types/supabase';
import {
  calcularItensPagos,
  cancelamentoPagoLiberado,
  executarCancelamento,
  lerReservaCancelamento,
  pedidoDaReserva,
  type BloqueioCancelamento,
  type ItemReembolso,
  type ReservaCancelamento,
} from './cancelar';
import { prazosDeJson } from './server';
import { inicioDoPasseio, janelaNaoCompareceu } from './regras';

/**
 * Painel do gestor e da equipe — Fase C4 (SPEC §130):
 *
 * - **Cancelar reserva** (D24: gestor e equipe com acesso ao painel). Aceita aguardando pagamento
 *   (a cobrança em aberto sai) ou confirmada. Paga → o cliente recebe 100% (D26) e o gestor não
 *   recebe repasse; a multa do dono fica para depois do advogado (G06). Reserva paga sem política
 *   congelada (D27) e com o recurso desligado → suporte.
 * - **Cliente não compareceu** (D25): só registro, de 30 min a 72 h depois da saída. Não mexe em
 *   valores nem na reserva.
 *
 * Quem chama (as actions do gestor e da equipe) já autenticou e resolveu o ator — nunca exportar
 * estas funções de um arquivo `'use server'`.
 */

/** Quem age no painel: o próprio gestor (membroId null) ou um membro da equipe dele. */
export type AtorPainel = {
  userId: string;
  /** Gestor dono da reserva (`reserva.owner_id`). */
  ownerId: string;
  membroId: string | null;
  nome: string;
};

const soma = (xs: number[]) => Math.round(xs.reduce((s, x) => s + Math.round(x * 100), 0)) / 100;

// ─── Cancelar ────────────────────────────────────────────────────────────────

export type SituacaoCancelamentoPainel =
  | { pode: false; motivo: BloqueioCancelamento }
  | {
      pode: true;
      /** sem_pagamento: confirmada sem nada pago pelo Boatzy; pago: há reembolso a fazer. */
      tipo: 'sem_pagamento' | 'aguardando_pagamento' | 'pago';
      /** Tudo o que o cliente pagou (passeio + cobranças avulsas) — volta inteiro. */
      valorPago: number;
      /** O que o gestor deixa de receber (valor dos itens dos pedidos pagos). */
      gestorDeixa: number;
      formaPagamento: FormaPagamentoCodigo | null;
    };

/** Texto do bloqueio para o painel (só pt-BR). */
export const MENSAGEM_BLOQUEIO_PAINEL: Record<BloqueioCancelamento | 'mudou' | 'falha' | 'cobranca' | 'motivo' | 'valor_mudou', string> = {
  desligado: 'O cancelamento de reserva paga pelo painel ainda não está liberado. Fale com o suporte do Boatzy.',
  nao_encontrada: 'Reserva não encontrada ou sem permissão.',
  sem_politica: 'Esta reserva foi paga antes das políticas de cancelamento: o cancelamento é feito pelo suporte do Boatzy.',
  status: 'Esta reserva não pode ser cancelada pelo painel.',
  ja_comecou: 'O passeio já começou.',
  pedido: 'O pagamento desta reserva precisa de atenção do suporte (estorno, disputa ou cobrança duplicada). Fale com o suporte do Boatzy.',
  existente: 'Esta reserva já tem um reembolso registrado.',
  repassado: 'O repasse desta reserva já foi feito. Para cancelar, fale com o suporte do Boatzy.',
  mudou: 'A reserva mudou enquanto a tela estava aberta. Atualize a página.',
  falha: 'Não foi possível cancelar agora. Tente de novo em instantes.',
  cobranca: 'Não foi possível cancelar a cobrança em aberto. Tente de novo em instantes.',
  motivo: 'Escreva o motivo do cancelamento (de 10 a 500 caracteres). O cliente recebe esta mensagem.',
  valor_mudou: 'Os valores da reserva mudaram enquanto a tela estava aberta. Confira e confirme de novo.',
};

type Avaliacao =
  | { ok: false; motivo: BloqueioCancelamento }
  | {
      ok: true;
      reserva: ReservaCancelamento;
      situacao: Extract<SituacaoCancelamentoPainel, { pode: true }>;
      itens: ItemReembolso[];
      avulsasAbertas: string[];
    };

async function avaliar(reservaId: string, ator: AtorPainel, agora: Date): Promise<Avaliacao> {
  const reserva = await lerReservaCancelamento(reservaId);
  if (!reserva || reserva.owner_id !== ator.ownerId) return { ok: false, motivo: 'nao_encontrada' };

  if (reserva.status === 'aguardando_pagamento') {
    return {
      ok: true,
      reserva,
      situacao: { pode: true, tipo: 'aguardando_pagamento', valorPago: 0, gestorDeixa: 0, formaPagamento: null },
      itens: [],
      avulsasAbertas: [],
    };
  }
  if (reserva.status !== 'confirmada') return { ok: false, motivo: 'status' };

  // Gestor/equipe cancelou: tudo volta ao cliente (D26).
  const r = await calcularItensPagos(reserva, agora, { tipo: 'integral' });
  if (!r.ok) return r;
  const { itens, avulsasAbertas, formaPagamento } = r.v;
  if (!itens.length) {
    return {
      ok: true,
      reserva,
      situacao: { pode: true, tipo: 'sem_pagamento', valorPago: 0, gestorDeixa: 0, formaPagamento: null },
      itens,
      avulsasAbertas,
    };
  }

  // D27: passeio pago antes das políticas → só o suporte.
  if (pedidoDaReserva(reserva)?.status === 'pago' && !prazosDeJson(reserva.politica_prazos)) {
    return { ok: false, motivo: 'sem_politica' };
  }
  // Mesma chave do cancelamento pelo site (D16): desligado → suporte; teste → só contas admin.
  if (!(await cancelamentoPagoLiberado(ator.userId))) return { ok: false, motivo: 'desligado' };

  return {
    ok: true,
    reserva,
    situacao: {
      pode: true,
      tipo: 'pago',
      valorPago: soma(itens.map((i) => i.calculo.valorPago)),
      gestorDeixa: soma(itens.map((i) => i.calculo.valorItens)),
      formaPagamento,
    },
    itens,
    avulsasAbertas,
  };
}

/**
 * O que o bloco "Cancelar reserva" mostra (a action confere tudo de novo). Para a equipe os valores
 * vêm zerados: ela não vê valores (SPEC §122).
 */
export async function situacaoCancelamentoPainel(reservaId: string, ator: AtorPainel): Promise<SituacaoCancelamentoPainel> {
  const a = await avaliar(reservaId, ator, new Date());
  if (!a.ok) return { pode: false, motivo: a.motivo };
  return ator.membroId ? { ...a.situacao, valorPago: 0, gestorDeixa: 0, formaPagamento: null } : a.situacao;
}

export type ResultadoCancelamentoPainel =
  | { ok: true; reembolsoIds: string[] }
  | { ok: false; motivo: keyof typeof MENSAGEM_BLOQUEIO_PAINEL; erro?: string };

/**
 * Cancela pelo painel. `valorEsperado` é o total pago mostrado na tela (0 sem pagamento): se uma
 * cobrança avulsa foi paga nesse meio tempo, devolve `valor_mudou` sem cancelar.
 */
export async function cancelarReservaPainel(input: {
  reservaId: string;
  ator: AtorPainel;
  motivo: string;
  /** null = não confere (equipe: não vê valores). */
  valorEsperado: number | null;
}): Promise<ResultadoCancelamentoPainel> {
  const motivo = input.motivo.replace(/\s+/g, ' ').trim();
  if (motivo.length < 10 || motivo.length > 500) return { ok: false, motivo: 'motivo' };

  const a = await avaliar(input.reservaId, input.ator, new Date());
  if (!a.ok) return { ok: false, motivo: a.motivo };
  if (input.valorEsperado != null && Math.abs(a.situacao.valorPago - Number(input.valorEsperado)) >= 0.01) {
    return { ok: false, motivo: 'valor_mudou' };
  }

  const res = await executarCancelamento({
    reserva: a.reserva,
    quem: {
      por: input.ator.membroId ? 'equipe' : 'gestor',
      usuarioId: input.ator.userId,
      nome: input.ator.nome,
      membroId: input.ator.membroId,
      papel: 'gestor',
    },
    motivo,
    itens: a.itens,
    avulsasAbertas: a.avulsasAbertas,
  });
  if (!res.ok) return { ok: false, motivo: res.motivo, erro: res.erro };
  return { ok: true, reembolsoIds: res.reembolsoIds };
}

function revalidarTelas(reservaId: string) {
  revalidatePath('/painel/agendamentos');
  revalidatePath(`/painel/agendamentos/${reservaId}`);
  revalidatePath('/painel/atendimentos');
  revalidatePath(`/painel/atendimentos/${reservaId}`);
  revalidatePath('/minhas-reservas');
  revalidatePath(`/minhas-reservas/${reservaId}`);
}

/**
 * Action do painel (gestor ou equipe): cancela e, depois da resposta, manda os e-mails, dispara o
 * estorno (SPEC §128) e registra o motivo no chat com o cliente.
 */
export async function cancelarPeloPainel(
  ator: AtorPainel,
  reservaId: string,
  motivo: string,
  valorEsperado: number | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await cancelarReservaPainel({ reservaId, ator, motivo, valorEsperado });
  if (!r.ok) return { ok: false, error: r.motivo === 'cobranca' && r.erro ? r.erro : MENSAGEM_BLOQUEIO_PAINEL[r.motivo] };

  const ids = r.reembolsoIds;
  after(() =>
    Promise.all([
      emailReservaCancelada(reservaId),
      emailGestorReservaCancelada(reservaId),
      processarReembolsos(ids),
      registrarRecadoReservaNoChat({ reservaId, gestorId: ator.ownerId, texto: motivo, resposta: 'cancelada' }),
    ]),
  );
  revalidarTelas(reservaId);
  if (ids.length) revalidatePath('/administrator/cancelamento/reembolsos');
  return { ok: true };
}

export async function registrarNaoCompareceuPeloPainel(
  ator: AtorPainel,
  reservaId: string,
  obs: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await registrarNaoCompareceu({ reservaId, ator, obs });
  if (!r.ok) return { ok: false, error: r.erro };
  revalidarTelas(reservaId);
  return { ok: true };
}

export async function desfazerNaoCompareceuPeloPainel(
  ator: AtorPainel,
  reservaId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await desfazerNaoCompareceu({ reservaId, ator });
  if (!r.ok) return { ok: false, error: r.erro };
  revalidarTelas(reservaId);
  return { ok: true };
}

// ─── Cliente não compareceu (D25) ────────────────────────────────────────────

export type RegistroNaoCompareceu = {
  em: string;
  porNome: string | null;
  /** Registrado por alguém da equipe (não o próprio gestor). */
  equipe: boolean;
  obs: string | null;
};

export type SituacaoNaoCompareceu = {
  registrado: RegistroNaoCompareceu | null;
  /** Botão liberado de `de` (saída + 30 min) até `ate` (saída + 72 h). */
  de: string;
  ate: string;
  podeRegistrar: boolean;
  podeDesfazer: boolean;
  /** Mostrar "disponível a partir de…" (o passeio é hoje e ainda não chegou a hora). */
  aviso: boolean;
};

type LinhaNaoCompareceu = {
  id: string;
  owner_id: string;
  status: ReservaStatus;
  data_reserva: string;
  inicio_passeio_em: string | null;
  roteiro: { horario_saida: string | null } | null;
  nao_compareceu_em: string | null;
  nao_compareceu_por_nome: string | null;
  nao_compareceu_membro_id: string | null;
  nao_compareceu_obs: string | null;
  pedido: { id: string } | { id: string }[] | null;
};

const STATUS_NAO_COMPARECEU: ReservaStatus[] = ['confirmada', 'concluida'];

/** Sem a migration da C4 (colunas ausentes) devolve null e o painel esconde o botão. */
async function lerNaoCompareceu(reservaId: string): Promise<LinhaNaoCompareceu | null> {
  const { data, error } = await supabaseAdmin
    .from('reserva')
    .select(`id, owner_id, status, data_reserva, inicio_passeio_em, roteiro ( horario_saida ),
             nao_compareceu_em, nao_compareceu_por_nome, nao_compareceu_membro_id, nao_compareceu_obs, pedido ( id )`)
    .eq('id', reservaId)
    .maybeSingle();
  if (error) return null;
  return (data as unknown as LinhaNaoCompareceu | null) ?? null;
}

function calcularSituacao(r: LinhaNaoCompareceu, agora: Date): SituacaoNaoCompareceu | null {
  const registrado: RegistroNaoCompareceu | null = r.nao_compareceu_em
    ? { em: r.nao_compareceu_em, porNome: r.nao_compareceu_por_nome, equipe: !!r.nao_compareceu_membro_id, obs: r.nao_compareceu_obs }
    : null;
  const ativo = STATUS_NAO_COMPARECEU.includes(r.status);
  if (!ativo && !registrado) return null;

  const inicio = r.inicio_passeio_em ? new Date(r.inicio_passeio_em) : inicioDoPasseio(r.data_reserva, r.roteiro?.horario_saida);
  const { de, ate } = janelaNaoCompareceu(inicio);
  const t = agora.getTime();
  const naJanela = t >= de.getTime() && t <= ate.getTime();
  if (!registrado && t > ate.getTime()) return null;
  // Antes da janela: só mostra o aviso no próprio dia (12 h antes da saída).
  const aviso = ativo && !registrado && t < de.getTime() && t >= inicio.getTime() - 12 * 3_600_000;
  if (!registrado && !naJanela && !aviso) return null;

  return {
    registrado,
    de: de.toISOString(),
    ate: ate.toISOString(),
    podeRegistrar: ativo && !registrado && naJanela,
    podeDesfazer: ativo && !!registrado && t <= ate.getTime(),
    aviso,
  };
}

/** Situação do botão "Cliente não compareceu" (null = não aparece). */
export async function situacaoNaoCompareceu(reservaId: string, ownerId: string): Promise<SituacaoNaoCompareceu | null> {
  const r = await lerNaoCompareceu(reservaId);
  if (!r || r.owner_id !== ownerId) return null;
  return calcularSituacao(r, new Date());
}

const um = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export async function registrarNaoCompareceu(input: {
  reservaId: string;
  ator: AtorPainel;
  obs: string | null;
}): Promise<{ ok: true } | { ok: false; erro: string }> {
  const r = await lerNaoCompareceu(input.reservaId);
  if (!r || r.owner_id !== input.ator.ownerId) return { ok: false, erro: 'Reserva não encontrada ou sem permissão.' };
  const sit = calcularSituacao(r, new Date());
  if (!sit?.podeRegistrar) {
    return {
      ok: false,
      erro: sit?.registrado
        ? 'O não comparecimento já foi registrado.'
        : 'O registro fica disponível de 30 minutos a 72 horas depois do horário de saída, com a reserva confirmada.',
    };
  }
  const obs = input.obs?.replace(/\s+/g, ' ').trim().slice(0, 500) || null;
  const em = new Date().toISOString();

  const { data, error } = await supabaseAdmin
    .from('reserva')
    .update({
      nao_compareceu_em: em,
      nao_compareceu_por: input.ator.userId,
      nao_compareceu_membro_id: input.ator.membroId,
      nao_compareceu_por_nome: input.ator.nome.slice(0, 120),
      nao_compareceu_obs: obs,
    })
    .eq('id', r.id)
    .is('nao_compareceu_em', null)
    .in('status', STATUS_NAO_COMPARECEU)
    .select('id')
    .maybeSingle();
  if (error) {
    console.error('[nao-compareceu] falha ao registrar', r.id, error.message);
    return { ok: false, erro: 'Não foi possível registrar agora. Tente de novo em instantes.' };
  }
  if (!data) return { ok: false, erro: 'A reserva mudou enquanto a tela estava aberta. Atualize a página.' };

  const pedido = um(r.pedido);
  if (pedido) {
    await registrarEventoPedido({
      pedidoId: pedido.id,
      evento: 'nao_compareceu',
      atorId: input.ator.userId,
      atorPapel: 'gestor',
      dados: { nome: input.ator.nome, equipe: !!input.ator.membroId, obs },
    });
  }
  return { ok: true };
}

export async function desfazerNaoCompareceu(input: {
  reservaId: string;
  ator: AtorPainel;
}): Promise<{ ok: true } | { ok: false; erro: string }> {
  const r = await lerNaoCompareceu(input.reservaId);
  if (!r || r.owner_id !== input.ator.ownerId) return { ok: false, erro: 'Reserva não encontrada ou sem permissão.' };
  const sit = calcularSituacao(r, new Date());
  if (!sit?.podeDesfazer) return { ok: false, erro: 'O prazo para desfazer este registro terminou (72 horas depois da saída).' };

  const { data, error } = await supabaseAdmin
    .from('reserva')
    .update({
      nao_compareceu_em: null,
      nao_compareceu_por: null,
      nao_compareceu_membro_id: null,
      nao_compareceu_por_nome: null,
      nao_compareceu_obs: null,
    })
    .eq('id', r.id)
    .not('nao_compareceu_em', 'is', null)
    .select('id')
    .maybeSingle();
  if (error) {
    console.error('[nao-compareceu] falha ao desfazer', r.id, error.message);
    return { ok: false, erro: 'Não foi possível desfazer agora. Tente de novo em instantes.' };
  }
  if (!data) return { ok: false, erro: 'A reserva mudou enquanto a tela estava aberta. Atualize a página.' };

  const pedido = um(r.pedido);
  if (pedido) {
    await registrarEventoPedido({
      pedidoId: pedido.id,
      evento: 'nao_compareceu_desfeito',
      atorId: input.ator.userId,
      atorPapel: 'gestor',
      dados: { nome: input.ator.nome, equipe: !!input.ator.membroId, registrado_em: r.nao_compareceu_em },
    });
  }
  return { ok: true };
}
