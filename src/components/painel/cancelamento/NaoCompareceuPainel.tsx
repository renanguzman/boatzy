'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, UserX } from 'lucide-react';
import { formatarDataHora, formatarHora } from '@/lib/datas';
import type { SituacaoNaoCompareceu } from '@/lib/cancelamento/painel';

type Resultado = { ok: true } | { ok: false; error: string };

/**
 * Painel → "Cliente não compareceu" (D25, SPEC §130): o gestor ou a equipe registra, de 30 min a
 * 72 h depois da saída, que o cliente não apareceu. É só um registro — não cancela a reserva, não
 * muda valores e o cliente não vê. Pode ser desfeito dentro do mesmo prazo.
 */
export default function NaoCompareceuPainel({
  reservaId,
  situacao,
  registrar,
  desfazer,
}: {
  reservaId: string;
  situacao: SituacaoNaoCompareceu;
  registrar: (reservaId: string, obs: string) => Promise<Resultado>;
  desfazer: (reservaId: string) => Promise<Resultado>;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [obs, setObs] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function executar(fn: () => Promise<Resultado>) {
    setErro(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setErro(res.error);
      else {
        setAberto(false);
        router.refresh();
      }
    });
  }

  const reg = situacao.registrado;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
      <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0B2447]">
        <UserX className="h-4 w-4" /> Comparecimento
      </h2>

      {reg ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Cliente não compareceu</p>
          <p className="mt-0.5 text-xs">
            Registrado{reg.porNome ? ` por ${reg.porNome}${reg.equipe ? ' (equipe)' : ''}` : ''} em {formatarDataHora(reg.em)}.
          </p>
          {reg.obs && <p className="mt-1 text-xs">Observação: {reg.obs}</p>}
          {situacao.podeDesfazer && (
            <button
              onClick={() => {
                if (window.confirm('Desfazer o registro de não comparecimento?')) executar(() => desfazer(reservaId));
              }}
              disabled={pending}
              className="mt-2 text-xs font-semibold text-amber-800 underline disabled:opacity-50"
            >
              {pending ? 'Desfazendo…' : 'Desfazer'}
            </button>
          )}
        </div>
      ) : situacao.podeRegistrar ? (
        aberto ? (
          <div className="mt-3 space-y-3">
            <p className="text-xs text-slate-500">
              Registre que o cliente não apareceu. É só um registro: não cancela a reserva, não muda valores e o cliente
              não vê. Fica no histórico da reserva para o suporte.
            </p>
            <textarea
              value={obs}
              onChange={(e) => setObs(e.target.value.slice(0, 500))}
              rows={2}
              placeholder="Observação (opcional) — ex.: esperamos até 9h40 e tentamos ligar duas vezes."
              className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/30"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={() => executar(() => registrar(reservaId, obs))}
                disabled={pending}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserX className="h-4 w-4" />}
                Registrar
              </button>
              <button
                onClick={() => {
                  setAberto(false);
                  setErro(null);
                }}
                disabled={pending}
                className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setAberto(true)}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50"
          >
            <UserX className="h-4 w-4" /> Cliente não compareceu
          </button>
        )
      ) : situacao.aviso ? (
        <p className="mt-2 text-xs text-slate-500">
          Se o cliente não aparecer, você pode registrar o não comparecimento a partir das {formatarHora(situacao.de)} (30
          minutos depois da saída).
        </p>
      ) : null}

      {erro && <p className="mt-2 text-xs font-medium text-red-600">{erro}</p>}
    </section>
  );
}
