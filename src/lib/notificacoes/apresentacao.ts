import {
  Ban,
  BadgeCheck,
  BellRing,
  CalendarCheck,
  CircleAlert,
  Clock,
  CreditCard,
  FileWarning,
  HandCoins,
  Inbox,
  Landmark,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Star,
  TimerOff,
  UserRound,
  UsersRound,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { Database, NotificacaoTipo } from '@/types/supabase';

/** Central de notificações — apresentação compartilhada (sino do site, /notificacoes e sino do painel). */

export type Notificacao = Database['public']['Tables']['notificacao']['Row'];

type Visual = { icone: LucideIcon; cor: string; rotulo: string };

/** Ícone, cores do quadrado do ícone e rótulo do filtro por tipo. */
export const VISUAL_NOTIFICACAO: Record<NotificacaoTipo, Visual> = {
  reserva_solicitada: { icone: Inbox, cor: 'bg-amber-50 text-amber-600', rotulo: 'Nova solicitação' },
  reserva_confirmada: { icone: CalendarCheck, cor: 'bg-emerald-50 text-emerald-600', rotulo: 'Reserva confirmada' },
  reserva_recusada: { icone: XCircle, cor: 'bg-rose-50 text-rose-500', rotulo: 'Reserva não aceita' },
  reserva_cancelada: { icone: Ban, cor: 'bg-rose-50 text-rose-500', rotulo: 'Reserva cancelada' },
  reserva_expirada: { icone: TimerOff, cor: 'bg-amber-50 text-amber-600', rotulo: 'Prazo expirado' },
  reserva_concluida: { icone: Star, cor: 'bg-amber-50 text-amber-500', rotulo: 'Avalie seu passeio' },
  aguardando_pagamento: { icone: Clock, cor: 'bg-amber-50 text-amber-600', rotulo: 'Aguardando pagamento' },
  pagamento_aprovado: { icone: BadgeCheck, cor: 'bg-emerald-50 text-emerald-600', rotulo: 'Pagamento aprovado' },
  pagamento_recusado: { icone: CreditCard, cor: 'bg-rose-50 text-rose-500', rotulo: 'Pagamento recusado' },
  reembolso: { icone: RotateCcw, cor: 'bg-sky-50 text-sky-600', rotulo: 'Reembolso' },
  mensagem: { icone: MessageCircle, cor: 'bg-marinho/10 text-marinho', rotulo: 'Mensagem' },
  documento_vencendo: { icone: FileWarning, cor: 'bg-amber-50 text-amber-600', rotulo: 'Documento vencendo' },
  cobranca_avulsa: { icone: HandCoins, cor: 'bg-sky-50 text-sky-600', rotulo: 'Cobrança' },
  lembrete_passeio: { icone: BellRing, cor: 'bg-turquesa/10 text-turquesa-escuro', rotulo: 'Lembrete do passeio' },
  perfil_operador_aprovado: { icone: UserRound, cor: 'bg-emerald-50 text-emerald-600', rotulo: 'Perfil aprovado' },
  perfil_operador_ajustes: { icone: UserRound, cor: 'bg-amber-50 text-amber-600', rotulo: 'Ajustes no perfil' },
  repasse_realizado: { icone: Landmark, cor: 'bg-emerald-50 text-emerald-600', rotulo: 'Repasse realizado' },
  equipe_convite: { icone: UsersRound, cor: 'bg-sky-50 text-sky-600', rotulo: 'Convite da equipe' },
  equipe_resposta: { icone: UsersRound, cor: 'bg-sky-50 text-sky-600', rotulo: 'Resposta da equipe' },
  politica_cancelamento: { icone: ShieldCheck, cor: 'bg-marinho/10 text-marinho', rotulo: 'Política de cancelamento' },
};

export function visualNotificacao(tipo: string): Visual {
  return VISUAL_NOTIFICACAO[tipo as NotificacaoTipo] ?? { icone: CircleAlert, cor: 'bg-slate-100 text-slate-500', rotulo: 'Aviso' };
}

/**
 * Título gravado (pt-BR) — mensagens agrupadas mostram a contagem. É o texto dos avisos sem `dados`
 * (gestor, antigos); os do cliente são montados no idioma por `useTextoNotificacao`.
 */
export function tituloNotificacao(n: Pick<Notificacao, 'tipo' | 'titulo' | 'quantidade'>): string {
  if (n.tipo === 'mensagem' && n.quantidade > 1) {
    return n.titulo.replace(/^Nova mensagem de /, `${n.quantidade} novas mensagens de `);
  }
  return n.titulo;
}


/**
 * Avisos antigos (e os triggers) apontam para o card na lista — `/minhas-reservas#reserva-<id>`. Com a
 * lista paginada e o histórico recolhido (SPEC §111) o card pode não estar na tela: vai direto ao detalhe.
 */
export function hrefNotificacao(link: string): string {
  const m = /^\/minhas-reservas#reserva-([0-9a-f-]{36})$/i.exec(link);
  return m ? `/minhas-reservas/${m[1]}` : link;
}
