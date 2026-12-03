'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ShieldCheck } from 'lucide-react';
import VerificarCelular from '@/components/auth/VerificarCelular';
import SignOutLink from '@/components/painel/SignOutLink';

/**
 * Bloqueio do painel enquanto o celular do gestor não estiver confirmado por código no WhatsApp
 * (SPEC §113). Renderizado pelo layout de `(gestao)` no lugar das páginas; ao confirmar, o
 * `router.refresh()` refaz o layout no servidor e o painel abre.
 */
export default function VerificarCelularGestor({ celularAtual }: { celularAtual: string | null }) {
  const router = useRouter();
  const t = useTranslations('VerificarCelular');
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F8F9FB] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50">
            <ShieldCheck className="h-6 w-6 text-teal-500" />
          </div>
          <h1 className="text-xl font-bold text-[#0B2447]">{t('gestorTitulo')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('gestorSubtitulo')}</p>
        </div>
        <VerificarCelular celularAtual={celularAtual} contexto="gestor" onVerificado={() => router.refresh()} />
        <div className="mt-4 text-center">
          <SignOutLink className="text-sm font-semibold text-slate-500 hover:text-slate-700">Sair da conta</SignOutLink>
        </div>
      </div>
    </div>
  );
}
