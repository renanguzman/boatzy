'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, X } from 'lucide-react';
import { ajustarComissaoParceiro } from '../actions';

/** Ajuste manual do valor de uma comissão ainda não paga (motivo obrigatório, fica na auditoria). */
export default function AjustarComissaoBotao({ comissaoId, valorAtual, pedido }: { comissaoId: string; valorAtual: number; pedido: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState(String(valorAtual).replace('.', ','));
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function salvar() {
    setErro(null);
    const n = Number(valor.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) { setErro('Informe um valor maior que zero.'); return; }
    if (motivo.trim().length < 5) { setErro('Informe o motivo (mínimo de 5 caracteres).'); return; }
    iniciar(async () => {
      const r = await ajustarComissaoParceiro({ comissaoId, valor: n, motivo });
      if (!r.ok) { setErro(r.error); return; }
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} aria-label={`Ajustar a comissão do pedido #${pedido}`} className="ml-1.5 inline-flex rounded p-1 align-middle text-slate-300 hover:bg-slate-50 hover:text-[#0B2447]">
        <Pencil className="h-3.5 w-3.5" />
      </button>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 text-left" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-[#0B2447]/50" onClick={pendente ? undefined : () => setAberto(false)} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <button type="button" onClick={() => setAberto(false)} disabled={pendente} aria-label="Fechar" className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50"><X className="h-4 w-4" /></button>
            <h2 className="text-base font-bold text-[#0B2447]">Ajustar comissão do pedido #{pedido}</h2>
            <p className="mt-1 text-xs text-slate-500">Substitui o valor calculado. Só vale para esta comissão e fica registrado na auditoria.</p>
            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Novo valor (R$)
              <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-slate-700" />
            </label>
            <label className="mt-3 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Motivo
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={300} className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-slate-700" />
            </label>
            {erro && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{erro}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setAberto(false)} disabled={pendente} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancelar</button>
              <button type="button" onClick={salvar} disabled={pendente} className="inline-flex items-center gap-2 rounded-xl bg-[#0B2447] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3D91] disabled:opacity-60">
                {pendente && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
