'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarDays, HelpCircle, LayoutDashboard, LogOut, X } from 'lucide-react';
import clsx from 'clsx';
import { createClient } from '@/lib/supabase/client';
import { useMenuMobile } from './MenuMobile';
import Spinner from '@/components/ui/Spinner';
import { iniciarBarraNavegacao } from '@/components/ui/BarraProgressoNavegacao';
import { apagarTodosRascunhos } from '@/lib/rascunhos/armazenamento';

/**
 * Menu do painel da EQUIPE (SPEC §122): só as reservas das embarcações em que a pessoa
 * trabalha. Separado da Sidebar do gestor de propósito — nenhuma consulta/assinatura do
 * gestor (pendentes por owner_id, chat) roda aqui.
 */
export default function SidebarEquipe({
  pendentes = 0,
  ehGestor = false,
}: {
  /** Solicitações pendentes visíveis à pessoa (badge de RESERVAS). */
  pendentes?: number;
  /** A pessoa também é gestora: link de volta para o próprio painel. */
  ehGestor?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabaseRef = useRef(createClient());
  const { aberto, fechar } = useMenuMobile();
  const [saindo, setSaindo] = useState(false);

  async function handleSignOut() {
    if (saindo) return;
    setSaindo(true);
    iniciarBarraNavegacao();
    await Promise.all([supabaseRef.current.auth.signOut(), apagarTodosRascunhos()]);
    router.push('/painel/login');
  }

  const ativo = pathname.startsWith('/painel/atendimentos');
  const item = 'flex items-center gap-3 px-3 py-3 lg:py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all duration-150';

  return (
    <>
      <div
        aria-hidden="true"
        onClick={fechar}
        className={clsx(
          'fixed inset-0 z-40 bg-[#0B2447]/50 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden',
          aberto ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        id="painel-menu"
        aria-label="Menu do painel da equipe"
        className={clsx(
          'fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] h-dvh bg-white border-r border-slate-200 flex flex-col',
          'transition-[transform,visibility] duration-300 ease-out',
          'lg:static lg:z-auto lg:shrink-0 lg:w-[260px] lg:max-w-none lg:h-full lg:translate-x-0 lg:visible lg:shadow-none',
          aberto ? 'translate-x-0 visible shadow-2xl' : '-translate-x-full invisible',
        )}
      >
        <div className="px-6 py-5 lg:py-6 flex items-start justify-between gap-3">
          <Link href="/painel/atendimentos" className="block">
            <Image src="/images/logo-horizontal-header-site.svg" alt="Boatzy" width={459} height={130} className="h-9 lg:h-10 w-auto mb-1.5" priority />
            <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase ml-1 block">
              Painel da equipe
            </span>
          </Link>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar menu"
            className="lg:hidden -mr-2 p-2.5 rounded-xl text-slate-500 hover:bg-slate-50 hover:text-[#0B2447] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-2 space-y-0.5">
          <Link
            href="/painel/atendimentos"
            onClick={fechar}
            className={clsx(
              item,
              ativo ? 'bg-[#0B2447] text-white shadow-md shadow-[#0B2447]/20' : 'text-slate-500 hover:bg-slate-50 hover:text-[#0B2447]',
            )}
          >
            <CalendarDays className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">RESERVAS</span>
            {pendentes > 0 && (
              <span
                title={`${pendentes} solicitaç${pendentes === 1 ? 'ão' : 'ões'} aguardando resposta`}
                className="min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none"
              >
                {pendentes > 99 ? '99+' : pendentes}
              </span>
            )}
          </Link>

          {ehGestor && (
            <Link href="/painel" className={clsx(item, 'mt-4 text-slate-500 hover:bg-slate-50 hover:text-[#0B2447]')}>
              <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1">MEU PAINEL DE GESTOR</span>
            </Link>
          )}
        </nav>

        <div className="px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-0.5 border-t border-slate-100 lg:border-0">
          <Link
            href="/help"
            target="_blank"
            rel="noopener noreferrer"
            className={clsx(item, 'text-slate-500 hover:bg-slate-50 hover:text-[#0B2447]')}
          >
            <HelpCircle className="w-4 h-4" />
            AJUDA
          </Link>
          <button
            onClick={handleSignOut}
            disabled={saindo}
            aria-busy={saindo}
            className={clsx(item, 'w-full text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-70 disabled:cursor-wait')}
          >
            {saindo ? <Spinner /> : <LogOut className="w-4 h-4" />}
            SAIR
          </button>
        </div>
      </aside>
    </>
  );
}
