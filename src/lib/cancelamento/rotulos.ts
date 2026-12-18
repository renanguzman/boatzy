/**
 * Rótulos de "quem cancelou" (pt-BR) para o painel do gestor, o da equipe e o admin — SPEC §130.
 * Puro (sem I/O): usado em componentes de servidor e de cliente.
 */

import type { ReembolsoRegra, ReservaCanceladaEmNomeDe, ReservaCanceladaPor } from '@/types/supabase';

export type QuemCancelou = {
  por: ReservaCanceladaPor;
  nome: string | null;
  emNomeDe: ReservaCanceladaEmNomeDe | null;
};

export type VisaoCancelamento = 'gestor' | 'equipe' | 'admin';

/** "Cancelada pelo cliente", "Cancelada por você", "Cancelada por Fulano (equipe)"… */
export function rotuloQuemCancelou(q: QuemCancelou, visao: VisaoCancelamento): string {
  const nome = q.nome?.trim() || null;
  switch (q.por) {
    case 'gestor':
      if (visao === 'gestor') return 'Cancelada por você';
      return visao === 'admin' && nome ? `Cancelada pelo gestor (${nome})` : 'Cancelada pelo gestor';
    case 'equipe':
      if (visao === 'admin') return `Cancelada pela equipe do gestor${nome ? ` (${nome})` : ''}`;
      return `Cancelada por ${nome ?? 'alguém da equipe'} (equipe)`;
    case 'suporte': {
      const pedido = q.emNomeDe === 'gestor' ? ', a pedido do gestor' : q.emNomeDe === 'cliente' ? ', a pedido do cliente' : '';
      return `Cancelada pelo suporte do Boatzy${pedido}${visao === 'admin' && nome ? ` (${nome})` : ''}`;
    }
    case 'clima':
      return `Cancelada por clima ou autoridade${visao === 'admin' && nome ? ` (registrado por ${nome})` : ''}`;
    default:
      return 'Cancelada pelo cliente';
  }
}

/** Como o reembolso foi calculado, em uma frase (painel e admin). */
export function textoRegraReembolso(regra: ReembolsoRegra, percentual: number, por: ReservaCanceladaPor | null): string {
  const pct = `${percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  switch (regra) {
    case 'arrependimento':
      return 'Cancelada no prazo de arrependimento: o valor pago volta inteiro ao cliente.';
    case 'manual':
      return `Definido pelo suporte: o cliente recebe ${pct} do passeio; os opcionais voltam 100%.`;
    case 'integral':
      if (por === 'gestor' || por === 'equipe') return 'Cancelada pelo lado do gestor: o cliente recebe de volta tudo o que pagou.';
      if (por === 'clima') return 'Cancelada por clima ou autoridade: o cliente recebe de volta tudo o que pagou.';
      return 'Reembolso integral ao cliente.';
    default:
      return `Pela política da reserva, o cliente recebe ${pct} do passeio; os opcionais voltam 100%.`;
  }
}
