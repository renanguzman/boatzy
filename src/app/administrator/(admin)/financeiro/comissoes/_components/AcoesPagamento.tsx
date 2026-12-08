'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Paperclip } from 'lucide-react';
import { enviarComprovante, validarComprovante } from '@/lib/repasses/envio';
import { anexarComprovanteParceiro, cancelarPagamentoParceiro } from '../actions';

/** Anexar comprovante e cancelar um pagamento a parceiro (linha da aba Pagamentos). */
export default function AcoesPagamento({
  pagamentoId, parceiroId, numero, temComprovante, cancelado,
}: { pagamentoId: string; parceiroId: string; numero: number; temComprovante: boolean; cancelado: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [pendente, iniciar] = useTransition();

  async function anexar(file?: File) {
    if (input.current) input.current.value = '';
    if (!file) return;
    const invalido = validarComprovante(file);
    if (invalido) { setErro(invalido); return; }
    setErro(null);
    setEnviando(true);
    const up = await enviarComprovante(file, parceiroId, pagamentoId);
    if (!up.ok) { setEnviando(false); setErro(up.erro); return; }
    const r = await anexarComprovanteParceiro({ pagamentoId, key: up.comprovante.key, nome: up.comprovante.nome });
    setEnviando(false);
    if (!r.ok) { setErro(r.error); return; }
    router.refresh();
  }

  function cancelar() {
    setErro(null);
    iniciar(async () => {
      const r = await cancelarPagamentoParceiro({ pagamentoId, motivo });
      if (!r.ok) { setErro(r.error); return; }
      setCancelando(false);
      router.refresh();
    });
  }

  if (cancelado) return null;
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-3 text-xs font-semibold">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" id={`pg-arq-${pagamentoId}`} onChange={(e) => anexar(e.target.files?.[0])} />
        <label htmlFor={`pg-arq-${pagamentoId}`} className="inline-flex cursor-pointer items-center gap-1 text-[#0B3D91] hover:underline">
          {enviando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Paperclip className="h-3 w-3" />}
          {temComprovante ? 'Trocar' : 'Anexar'}
        </label>
        <button type="button" onClick={() => setCancelando((v) => !v)} className="text-slate-400 hover:text-red-600">Cancelar pagamento</button>
      </div>
      {cancelando && (
        <div className="mt-1 w-64 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs text-slate-500">Cancelar o pagamento #{numero} devolve as comissões para “A pagar” e estorna o lançamento.</p>
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={300} placeholder="Motivo (mín. 5 caracteres)" className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
          <button type="button" onClick={cancelar} disabled={pendente} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60">
            {pendente && <Loader2 className="h-3 w-3 animate-spin" />} Confirmar cancelamento
          </button>
        </div>
      )}
      {erro && <p role="alert" className="text-xs font-medium text-red-600">{erro}</p>}
    </div>
  );
}
