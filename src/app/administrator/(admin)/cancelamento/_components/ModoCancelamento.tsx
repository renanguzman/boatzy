'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Loader2, Power } from 'lucide-react';
import type { CancelamentoReembolsoModo } from '@/types/supabase';
import { salvarModoCancelamento } from '../actions';
import { SectionCard } from './ui';

const OPCOES: { modo: CancelamentoReembolsoModo; titulo: string; texto: string }[] = [
  {
    modo: 'desligado',
    titulo: 'Desligado',
    texto: 'Reserva paga só é cancelada pelo suporte. O cliente vê "fale com o suporte".',
  },
  {
    modo: 'teste',
    titulo: 'Teste (só admin)',
    texto: 'Só contas com papel admin veem o botão "Cancelar reserva" nas próprias reservas pagas.',
  },
  {
    modo: 'ligado',
    titulo: 'Ligado',
    texto: 'Todo cliente cancela a reserva paga pelo site, com o reembolso da política.',
  },
];

/**
 * Chave do cancelamento com reembolso pelo site (SPEC §127). Pelo D16, só vai para "Ligado" com o
 * texto jurídico final publicado no Termos.
 */
export default function ModoCancelamento({ modo, termoPublicado }: { modo: CancelamentoReembolsoModo; termoPublicado: boolean }) {
  const router = useRouter();
  const [escolhido, setEscolhido] = useState(modo);
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function salvar() {
    setErro(null);
    startTransition(async () => {
      const r = await salvarModoCancelamento(escolhido);
      if (!r.ok) return setErro(r.error);
      router.refresh();
    });
  }

  return (
    <SectionCard icon={Power} title="Cancelamento pelo site">
      <div className="grid gap-3 sm:grid-cols-3">
        {OPCOES.map((o) => (
          <label
            key={o.modo}
            className={`cursor-pointer rounded-xl border p-3.5 transition ${
              escolhido === o.modo ? 'border-[#0B2447] bg-[#0B2447]/5' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[#0B2447]">
              <input
                type="radio"
                name="modo-cancelamento"
                checked={escolhido === o.modo}
                onChange={() => setEscolhido(o.modo)}
                className="accent-[#0B2447]"
              />
              {o.titulo}
              {modo === o.modo && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">atual</span>}
            </span>
            <span className="mt-1 block text-xs text-slate-500">{o.texto}</span>
          </label>
        ))}
      </div>

      {escolhido === 'ligado' && (
        <div className="mt-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-px h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p>Pela decisão D16, o reembolso só vai ao ar com o texto jurídico final da política publicado no Termos.</p>
            {!termoPublicado && <p className="font-semibold">O texto `politica_cancelamento` ainda não está publicado.</p>}
            <p>
              Quando o reembolso conclui, o gestor recebe a parte dele no repasse (na data em que o passeio aconteceria), o
              razão recebe o estorno e a comissão do parceiro fica proporcional. Cancelamento pelo gestor, equipe, suporte
              e clima chega na Fase C4.
            </p>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
        <button
          type="button"
          onClick={salvar}
          disabled={pending || escolhido === modo}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B2447] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B3D91] disabled:opacity-50"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar
        </button>
      </div>
    </SectionCard>
  );
}
