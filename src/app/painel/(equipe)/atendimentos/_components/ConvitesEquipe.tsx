'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Ship, UsersRound, X } from 'lucide-react';
import { aceitarConviteEquipe, recusarConviteEquipe } from '../actions';

type Convite = {
  membroId: string;
  gestorNome: string;
  embarcacoes: { id: string; nome: string }[];
};

/** Convites para o painel da equipe aguardando a resposta da pessoa (SPEC §122). */
export default function ConvitesEquipe({ convites }: { convites: Convite[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [emAndamento, setEmAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function responder(membroId: string, aceitar: boolean) {
    setErro(null);
    setEmAndamento(membroId);
    startTransition(async () => {
      const res = aceitar ? await aceitarConviteEquipe(membroId) : await recusarConviteEquipe(membroId);
      if (!res.ok) setErro(res.error ?? 'Não foi possível responder ao convite.');
      setEmAndamento(null);
      router.refresh();
    });
  }

  return (
    <div className="mb-6 space-y-3">
      {erro && <p className="text-xs font-medium text-red-600">{erro}</p>}
      {convites.map((c) => {
        const ocupado = pending && emAndamento === c.membroId;
        return (
          <section key={c.membroId} className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 shrink-0 rounded-xl bg-white flex items-center justify-center border border-sky-100">
                <UsersRound className="h-5 w-5 text-sky-600" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-[#0B2447]">
                  {c.gestorNome} adicionou você à equipe
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Aceitando, você passa a ver no painel as reservas destas embarcações e pode responder às
                  solicitações. Valores e relatórios continuam só com o gestor.
                </p>
                {c.embarcacoes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.embarcacoes.map((e) => (
                      <span key={e.id} className="inline-flex items-center gap-1 rounded-full bg-white border border-sky-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        <Ship className="h-3 w-3" />
                        {e.nome}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => responder(c.membroId, true)}
                    disabled={pending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Aceitar
                  </button>
                  <button
                    onClick={() => responder(c.membroId, false)}
                    disabled={pending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <X className="h-4 w-4" />
                    Recusar
                  </button>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
