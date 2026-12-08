import type { IndicacaoOrigem, ParceiroComissaoTipo, SituacaoComissao } from '@/types/supabase';

/**
 * Parceiros e indicação na reserva (SPEC §114). Módulo puro — usado pelo checkout
 * (cliente + servidor) e pelo admin.
 */

/** Origens que o cliente escolhe no combobox "Indicação" (a ordem é a da tela). */
export const ORIGENS_INDICACAO: IndicacaoOrigem[] = ['parceiro', 'instagram', 'facebook', 'google', 'outro'];

export const ROTULO_ORIGEM_INDICACAO: Record<IndicacaoOrigem, string> = {
  parceiro: 'Parceiro Boatzy',
  instagram: 'Instagram',
  facebook: 'Facebook',
  google: 'Google',
  outro: 'Outro',
};

export const ROTULO_COMISSAO_TIPO: Record<ParceiroComissaoTipo, string> = {
  fixa: 'Taxa fixa (R$)',
  percentual: 'Porcentagem (%)',
};

export const INDICACAO_OUTRO_MAX = 120;

/** Código do parceiro: 6 caracteres, sem vogais e sem 0/1 (espelha `gerar_codigo_parceiro()` no banco). */
export const CODIGO_PARCEIRO_REGEX = /^[BCDFGHJKMNPQRSTVWXZ2-9]{6}$/;

/** Maiúsculas, sem espaços, hífen ou pontos — como o cliente pode digitar ("bcd-fgh"). */
export function normalizarCodigoParceiro(valor: string): string {
  return valor.toUpperCase().replace(/[\s\-_.]+/g, '');
}

export function codigoParceiroValido(codigo: string): boolean {
  return CODIGO_PARCEIRO_REGEX.test(codigo);
}

/** Texto curto da regra de comissão, para listas e cabeçalhos: "R$ 50,00" ou "10%". */
export function resumoComissao(tipo: ParceiroComissaoTipo, valor: number | null): string {
  if (valor == null) return 'Não definida';
  return tipo === 'percentual'
    ? `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
    : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Regra de comissão: valor em R$ (`fixa`) ou % da comissão do Boatzy na reserva (`percentual`). */
export type RegraComissao = { tipo: ParceiroComissaoTipo; valor: number | null };

/**
 * Texto fixo mostrado em todos os formulários: a porcentagem NUNCA incide sobre o valor do passeio
 * nem sobre o valor do gestor, só sobre a comissão (taxa de serviço) que o Boatzy ganha na reserva.
 */
export const BASE_COMISSAO_PERCENTUAL =
  'A porcentagem incide sobre a comissão do Boatzy na reserva — não sobre o valor do passeio nem sobre o valor do gestor.';

export const REGRA_ABATIMENTO_COMISSAO =
  'Em qualquer tipo, a comissão do parceiro é descontada da comissão do Boatzy (não sai do valor do gestor).';

/** Exemplo numérico para o admin conferir a regra: "Comissão do Boatzy de R$ 200,00 × 10% = R$ 20,00 ao parceiro". */
export function exemploComissao(regra: RegraComissao, comissaoBoatzy = 200): string | null {
  if (regra.valor == null || regra.valor <= 0) return null;
  const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  if (regra.tipo === 'fixa') return `Em cada reserva, o parceiro recebe ${brl(regra.valor)} (saem da comissão do Boatzy).`;
  const valor = Math.round(comissaoBoatzy * regra.valor) / 100;
  return `Ex.: comissão do Boatzy de ${brl(comissaoBoatzy)} × ${regra.valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% = ${brl(valor)} ao parceiro.`;
}

/**
 * Regra que vale para um parceiro: a própria, quando definida; senão o padrão global. O tipo e o
 * valor andam juntos (nunca o tipo do parceiro com o valor do padrão).
 */
export function resolverComissao(
  parceiro: RegraComissao,
  padrao: RegraComissao,
): RegraComissao & { origem: 'parceiro' | 'padrao' | 'nenhuma' } {
  if (parceiro.valor != null) return { ...parceiro, origem: 'parceiro' };
  if (padrao.valor != null) return { ...padrao, origem: 'padrao' };
  return { tipo: parceiro.tipo, valor: null, origem: 'nenhuma' };
}

type RotuloSituacao = { label: string; cls: string; dica: string };

/** Rótulos da situação da comissão do parceiro (admin — Financeiro → Parceiros, SPEC §116). */
export const SITUACAO_COMISSAO: Record<SituacaoComissao, RotuloSituacao> = {
  a_pagar: { label: 'A pagar', cls: 'bg-emerald-50 text-emerald-700', dica: 'Liberada: já pode ser paga ao parceiro.' },
  aguardando_liberacao: {
    label: 'Aguardando liberação', cls: 'bg-sky-50 text-sky-700',
    dica: 'Pagamento liquidado, mas o passeio ainda não aconteceu ou está dentro do prazo de espera (o mesmo do repasse ao gestor).',
  },
  aguardando_recebimento: {
    label: 'Aguardando liquidação', cls: 'bg-amber-50 text-amber-700',
    dica: 'O cliente pagou, mas o gateway ainda não liquidou o valor.',
  },
  sem_regra: {
    label: 'Sem regra', cls: 'bg-amber-100 text-amber-800',
    dica: 'O parceiro não tem comissão própria e não há comissão padrão definida. Defina uma e a comissão é calculada.',
  },
  bloqueada: { label: 'Bloqueada', cls: 'bg-red-50 text-red-700', dica: 'Autoindicação: o parceiro é o próprio cliente ou o gestor dono do passeio. Não gera comissão.' },
  retida: { label: 'Retida', cls: 'bg-red-50 text-red-700', dica: 'Disputa ou reserva encerrada (cancelada, recusada ou expirada): não pagar sem conferir.' },
  cancelada: { label: 'Cancelada', cls: 'bg-slate-100 text-slate-500', dica: 'Pagamento devolvido ao cliente: nada a pagar ao parceiro.' },
  paga: { label: 'Paga', cls: 'bg-teal-50 text-teal-700', dica: 'Já incluída em um pagamento ao parceiro.' },
};

/** Situações em que a comissão ainda pode virar pagamento (e, portanto, o alerta de valor alto importa). */
export const SITUACOES_EM_ABERTO: SituacaoComissao[] = ['a_pagar', 'aguardando_liberacao', 'aguardando_recebimento', 'sem_regra'];
