'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Painel da equipe (SPEC §122): sem o sino do gestor (Realtime), recarrega os dados do
 * servidor quando a aba volta ao foco e a cada minuto com a aba visível.
 */
export default function AtualizarEquipe({ intervaloMs = 60_000 }: { intervaloMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const id = window.setInterval(atualizar, intervaloMs);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', atualizar);
    };
  }, [router, intervaloMs]);

  return null;
}
