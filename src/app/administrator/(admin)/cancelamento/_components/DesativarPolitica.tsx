'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Power } from 'lucide-react';
import ConfirmModal from '../../termos/_components/ConfirmModal';
import { desativarPolitica } from '../actions';

/**
 * Desativar política (D10): o admin escolhe a substituta; embarcações e passeios que a usam passam
 * para ela e os gestores são avisados. Reservas já feitas não mudam.
 */
export default function DesativarPolitica({ politicaId, nome, emUso, substitutas }: {
  politicaId: string;
  nome: string;
  emUso: number;
  /** Ativas, sem requisito de comprimento e diferentes desta. */
  substitutas: { id: string; nome: string; padrao: boolean }[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [substituta, setSubstituta] = useState(substitutas.find((s) => s.padrao)?.id ?? substitutas[0]?.id ?? '');
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirmar() {
    setErro(null);
    startTransition(async () => {
      const r = await desativarPolitica(politicaId, substituta);
      if (!r.ok) return setErro(r.error);
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
      >
        <Power className="w-4 h-4" /> Desativar
      </button>
      {aberto && (
        <ConfirmModal
          titulo={`Desativar "${nome}"?`}
          confirmLabel="Desativar"
          tom="perigo"
          pending={pending}
          erro={erro}
          onConfirm={confirmar}
          onCancel={() => setAberto(false)}
        >
          <p>
            A política deixa de aparecer para os gestores.{' '}
            {emUso > 0
              ? `As ${emUso} embarcações e passeios que a usam passam para a política escolhida abaixo, e os gestores são avisados.`
              : 'Nenhuma embarcação ou passeio a usa agora.'}{' '}
            Reservas já feitas continuam com as regras aceitas.
          </p>
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 mb-1">Substituta</span>
            <select
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
              value={substituta}
              onChange={(e) => setSubstituta(e.target.value)}
            >
              {substitutas.map((s) => (
                <option key={s.id} value={s.id}>{s.nome}{s.padrao ? ' (padrão)' : ''}</option>
              ))}
            </select>
          </label>
        </ConfirmModal>
      )}
    </>
  );
}
