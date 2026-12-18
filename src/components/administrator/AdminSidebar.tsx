'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  LayoutDashboard,
  Star,
  Ship,
  MapPin,
  TicketPercent,
  Megaphone,
  Percent,
  Tags,
  FileText,
  Settings,
  Wallet,
  Receipt,
  CalendarCheck,
  LogOut,
  LayoutList,
  BadgeDollarSign,
  Users,
  UserCheck,
  Handshake,
  CalendarX2,
  Newspaper,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import { apagarTodosRascunhos } from '@/lib/rascunhos/armazenamento';

type ItemMenu = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact: boolean;
  /** Sub-menu: aparece logo abaixo do item (ex.: Conteúdo do site → Experiências). */
  filhos?: { href: string; label: string }[];
};

const navItems: ItemMenu[] = [
  { href: '/administrator', label: 'DASHBOARD', icon: LayoutDashboard, exact: true },
  { href: '/administrator/usuarios', label: 'USUÁRIOS', icon: Users, exact: false },
  { href: '/administrator/operadores', label: 'OPERADORES', icon: UserCheck, exact: false },
  { href: '/administrator/avaliacoes', label: 'AVALIAÇÕES', icon: Star, exact: false },
  { href: '/administrator/embarcacoes', label: 'EMBARCAÇÕES', icon: Ship, exact: false },
  { href: '/administrator/roteiros', label: 'ROTEIROS', icon: MapPin, exact: false },
  { href: '/administrator/vendas', label: 'ANÚNCIOS DE VENDA', icon: BadgeDollarSign, exact: false },
  { href: '/administrator/cupons', label: 'CUPONS', icon: TicketPercent, exact: false },
  { href: '/administrator/parceiros', label: 'PARCEIROS', icon: Handshake, exact: false },
  { href: '/administrator/publicidade', label: 'PUBLICIDADE', icon: Megaphone, exact: false },
  {
    href: '/administrator/conteudo',
    label: 'CONTEÚDO DO SITE',
    icon: Newspaper,
    exact: false,
    filhos: [{ href: '/administrator/conteudo/experiencias', label: 'Experiências' }],
  },
  { href: '/administrator/taxas', label: 'TAXAS', icon: Percent, exact: false },
  { href: '/administrator/cancelamento', label: 'CANCELAMENTO', icon: CalendarX2, exact: false },
  { href: '/administrator/reservas', label: 'RESERVAS', icon: CalendarCheck, exact: false },
  { href: '/administrator/pedidos', label: 'PEDIDOS', icon: Receipt, exact: false },
  { href: '/administrator/financeiro', label: 'FINANCEIRO', icon: Wallet, exact: false },
  { href: '/administrator/tipos', label: 'TIPOS', icon: Tags, exact: false },
  { href: '/administrator/cadastros-auxiliares', label: 'CADASTROS AUXILIARES', icon: LayoutList, exact: false },
  { href: '/administrator/termos', label: 'TERMOS DE USO', icon: FileText, exact: false },
  { href: '/administrator/configuracoes', label: 'CONFIGURAÇÕES', icon: Settings, exact: false },
];

export type FilaAnalise = 'embarcacao' | 'roteiro' | 'anuncio_venda' | 'solicitacao_gestor' | 'operador_perfil' | 'conferencia_comprimento';

/** Itens com fila de análise (pipeline de aprovação e pedidos de gestor) — contador ao lado do rótulo. */
const PENDENTES_POR_HREF: Record<string, FilaAnalise> = {
  '/administrator/usuarios': 'solicitacao_gestor',
  '/administrator/operadores': 'operador_perfil',
  '/administrator/embarcacoes': 'embarcacao',
  '/administrator/roteiros': 'roteiro',
  '/administrator/vendas': 'anuncio_venda',
  '/administrator/cancelamento': 'conferencia_comprimento',
};

export default function AdminSidebar({ pendentes, aberto = false, onFechar }: {
  /** Registros Em análise por entidade (pipeline de aprovação) e pedidos de gestor pendentes. */
  pendentes?: Record<FilaAnalise, number>;
  /** Abaixo de lg o menu é uma gaveta: `aberto` a mostra. No desktop é sempre visível. */
  aberto?: boolean;
  onFechar?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    // Rascunhos das edições têm dados do usuário que está saindo (SPEC §107).
    await Promise.all([supabase.auth.signOut(), apagarTodosRascunhos()]);
    router.push('/administrator/login');
  }

  return (
    <aside
      aria-label="Menu da administração"
      className={clsx(
        // Gaveta fixa abaixo de lg; coluna fixa do layout a partir de lg. `h-dvh` acompanha a barra do navegador.
        'fixed inset-y-0 left-0 z-40 flex h-dvh w-[260px] max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl',
        'transition-transform duration-200 ease-out lg:static lg:z-auto lg:max-w-none lg:translate-x-0 lg:shadow-none',
        aberto ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      <div className="flex shrink-0 items-start justify-between px-6 py-4 lg:py-6">
        <Link href="/administrator" className="block">
          {/* Logo amarelo sobre placa marinho: amarelo direto no branco não tem contraste. */}
          <span className="mb-1.5 inline-flex rounded-xl bg-marinho px-3.5 py-2.5">
            <Image src="/images/logo-horizontal-barco-amarelo.svg" alt="Boatzy" width={459} height={130} className="h-7 w-auto" priority />
          </span>
          <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase ml-1 block">
            Administração Geral
          </span>
        </Link>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar menu"
          className="-mr-2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* O menu rola por dentro: logo e "Sair" continuam visíveis em telas baixas. */}
      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-4 pb-2">
        {navItems.map(({ href, label, icon: Icon, exact, filhos }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <div key={href}>
              <Link
                href={href}
                onClick={onFechar}
                className={clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all duration-150',
                  active
                    ? 'bg-[#0B2447] text-white shadow-md shadow-[#0B2447]/20'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-[#0B2447]',
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="flex-1">{label}</span>
                {(() => {
                  const n = PENDENTES_POR_HREF[href] ? pendentes?.[PENDENTES_POR_HREF[href]] ?? 0 : 0;
                  return n > 0 ? (
                    <span
                      title={`${n} aguardando análise`}
                      className={clsx(
                        'min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold',
                        active ? 'bg-white text-[#0B2447]' : 'bg-amber-500 text-white',
                      )}
                    >
                      {n}
                    </span>
                  ) : null;
                })()}
              </Link>
              {filhos && (
                <ul className="mt-0.5 mb-1 ml-5 space-y-0.5 border-l border-slate-200 pl-3">
                  {filhos.map((filho) => {
                    const filhoAtivo = pathname.startsWith(filho.href);
                    return (
                      <li key={filho.href}>
                        <Link
                          href={filho.href}
                          onClick={onFechar}
                          aria-current={filhoAtivo ? 'page' : undefined}
                          className={clsx(
                            'block rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
                            filhoAtivo ? 'bg-slate-100 text-[#0B2447]' : 'text-slate-500 hover:bg-slate-50 hover:text-[#0B2447]',
                          )}
                        >
                          {filho.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-slate-100 px-4 py-3">
        <button
          onClick={handleSignOut}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-xs font-semibold tracking-wide text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all duration-150"
        >
          <LogOut className="w-4 h-4" />
          SAIR
        </button>
      </div>
    </aside>
  );
}
