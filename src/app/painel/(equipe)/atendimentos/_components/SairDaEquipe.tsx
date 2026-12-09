'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { recusarConviteEquipe } from '../actions';

/** A pessoa deixa a equipe de um gestor (desliga o próprio acesso; o gestor é avisado) — SPEC §122. */
export default function SairDaEquipe({ membroId, gestorNome }: { membroId: string; gestorNome: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Sair da equipe de ${gestorNome}? Você deixa de ver as reservas dessas embarcações.`)) return;
        startTransition(async () => {
          await recusarConviteEquipe(membroId);
          router.refresh();
        });
      }}
      className="font-semibold text-slate-500 hover:text-red-600 hover:underline disabled:opacity-60"
    >
      {pending ? 'Saindo…' : 'Sair da equipe'}
    </button>
  );
}
