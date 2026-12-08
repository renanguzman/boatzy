'use client';

import { useEffect, useState } from 'react';
import AdminSidebar, { type FilaAnalise } from './AdminSidebar';
import AdminHeader from './AdminHeader';

/**
 * Estrutura responsiva do admin: no desktop (lg+) o menu fica fixo à esquerda; abaixo disso vira uma
 * gaveta aberta pelo botão do cabeçalho (fecha ao escolher um item, no Esc ou tocando fora).
 */
export default function AdminShell({ pendentes, children }: {
  pendentes?: Record<FilaAnalise, number>;
  children: React.ReactNode;
}) {
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    if (!menuAberto) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuAberto(false); };
    document.addEventListener('keydown', onKey);
    // Evita rolar a página por trás da gaveta.
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = anterior;
    };
  }, [menuAberto]);

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F8F9FB]">
      {/* Fundo escurecido da gaveta (só abaixo de lg) */}
      <div
        aria-hidden
        onClick={() => setMenuAberto(false)}
        className={`fixed inset-0 z-30 bg-slate-900/40 transition-opacity duration-200 lg:hidden ${
          menuAberto ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <AdminSidebar pendentes={pendentes} aberto={menuAberto} onFechar={() => setMenuAberto(false)} />

      <div className="flex min-w-0 flex-1 flex-col overflow-auto">
        <AdminHeader onAbrirMenu={() => setMenuAberto(true)} menuAberto={menuAberto} />
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
