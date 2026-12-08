'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Menu, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

interface AdminHeaderProps {
  title?: string;
  /** Abre o menu (gaveta) em telas menores que lg. */
  onAbrirMenu?: () => void;
  menuAberto?: boolean;
}

export default function AdminHeader({ title = 'Administração', onAbrirMenu, menuAberto = false }: AdminHeaderProps) {
  const [user, setUser] = useState<User | null>(null);
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const displayName = (user?.user_metadata?.full_name ?? user?.email ?? 'Administrador') as string;
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="h-16 shrink-0 bg-white border-b border-slate-200 flex items-center justify-between gap-3 px-4 sm:px-8">
      <div className="flex min-w-0 items-center gap-2">
        {onAbrirMenu && (
          <button
            type="button"
            onClick={onAbrirMenu}
            aria-label="Abrir menu"
            aria-expanded={menuAberto}
            className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#0B2447] hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <h2 className="truncate text-sm font-semibold text-[#0B2447]">{title}</h2>
      </div>

      <div className="flex items-center gap-4">
        <span className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B2447]/5 text-[#0B2447] text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          Admin
        </span>

        <div className="pl-2 border-l border-slate-200 flex items-center gap-3">
          <span className="hidden md:block text-sm text-slate-600">{displayName}</span>
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={displayName}
              width={36}
              height={36}
              className="rounded-full w-9 h-9 object-cover border-2 border-slate-100"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#0B2447] flex items-center justify-center border-2 border-slate-100">
              <span className="text-white text-sm font-bold">{initial}</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
