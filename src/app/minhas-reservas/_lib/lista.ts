import type { ReservaStatus } from '@/types/supabase';

/**
 * Organização de `/minhas-reservas` (SPEC §111): duas seções em accordion, filtro por situação e
 * "Ver mais" — tudo na URL (`?status=&proximas=&historico=`), sem estado no navegador, para voltar
 * do detalhe e encontrar a lista como estava.
 */

/** Ainda vão acontecer ou esperam uma resposta/pagamento — seção aberta, a mais próxima primeiro. */
export const STATUS_PROXIMAS: ReservaStatus[] = ['pendente', 'aguardando_pagamento', 'confirmada'];
/** Encerradas — seção recolhida, a mais recente primeiro. */
export const STATUS_HISTORICO: ReservaStatus[] = ['concluida', 'cancelada', 'recusada', 'expirada'];

export const FILTROS = {
  todas: null,
  pendente: ['pendente'],
  aguardando_pagamento: ['aguardando_pagamento'],
  confirmada: ['confirmada'],
  concluida: ['concluida'],
  encerradas: ['cancelada', 'recusada', 'expirada'],
} as const satisfies Record<string, readonly ReservaStatus[] | null>;

export type Filtro = keyof typeof FILTROS;

export const POR_PAGINA = 10;
const LIMITE_MAXIMO = 200;

export function lerFiltro(valor: string | undefined): Filtro {
  return valor && valor in FILTROS ? (valor as Filtro) : 'todas';
}

/** Quantas mostrar na seção: múltiplo de POR_PAGINA entre POR_PAGINA e LIMITE_MAXIMO. */
export function lerLimite(valor: string | undefined): number {
  const n = Number.parseInt(valor ?? '', 10);
  if (!Number.isFinite(n) || n <= POR_PAGINA) return POR_PAGINA;
  return Math.min(Math.ceil(n / POR_PAGINA) * POR_PAGINA, LIMITE_MAXIMO);
}

/** Status da seção que passam pelo filtro (vazio = a seção não aparece). */
export function statusDaSecao(secao: readonly ReservaStatus[], filtro: Filtro): ReservaStatus[] {
  const permitidos = FILTROS[filtro];
  return permitidos ? secao.filter((s) => (permitidos as readonly ReservaStatus[]).includes(s)) : [...secao];
}

export function hrefLista(params: { status: Filtro; proximas?: number; historico?: number }): string {
  const q = new URLSearchParams();
  if (params.status !== 'todas') q.set('status', params.status);
  if (params.proximas && params.proximas > POR_PAGINA) q.set('proximas', String(params.proximas));
  if (params.historico && params.historico > POR_PAGINA) q.set('historico', String(params.historico));
  const s = q.toString();
  return s ? `/minhas-reservas?${s}` : '/minhas-reservas';
}
