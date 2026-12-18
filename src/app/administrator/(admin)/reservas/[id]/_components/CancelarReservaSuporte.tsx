'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Ban, Loader2, X } from 'lucide-react';
import { formatCurrencyPrecise } from '@/lib/utils';
import type { EscolhaSuporte, PreviaSuporte, QuemPediuSuporte } from '@/lib/cancelamento/suporte';
import { cancelarReservaAdmin, previaCancelamentoAdmin } from '../actions';

type TipoRegime = 'politica' | 'integral' | 'manual';

const FORMA: Record<string, string> = { pix: 'Pix', cartao_credito: 'cartão de crédito' };

const QUEM: { valor: QuemPediuSuporte; rotulo: string; dica: string }[] = [
  { valor: 'cliente', rotulo: 'Cliente', dica: 'Pela política da reserva, integral ou um percentual do passeio.' },
  { valor: 'gestor', rotulo: 'Gestor', dica: 'O cliente recebe 100% e o gestor não recebe repasse (D26).' },
  { valor: 'clima', rotulo: 'Clima ou autoridade', dica: 'O cliente recebe 100% (Garantia Clima).' },
];

/**
 * Admin → reserva → "Cancelar reserva" do suporte (SPEC §130). A prévia é recalculada no servidor a
 * cada escolha; ao confirmar, o servidor confere o valor de novo (um prazo da política pode ter
 * passado). O estorno sai sozinho depois (SPEC §128).
 */
export default function CancelarReservaSuporte({ reservaId, temPolitica }: { reservaId: string; temPolitica: boolean }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [quem, setQuem] = useState<QuemPediuSuporte>('cliente');
  const [tipo, setTipo] = useState<TipoRegime>(temPolitica ? 'politica' : 'integral');
  const [percentual, setPercentual] = useState('50');
  const [motivo, setMotivo] = useState('');
  const [previa, setPrevia] = useState<PreviaSuporte | null>(null);
  const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [enviando, setEnviando] = useState(false);
  const ocupado = pending || enviando;

  const escolha: EscolhaSuporte = {
    quem,
    regime: tipo === 'manual'
      ? { tipo: 'manual', percentual: Number(percentual.replace(',', '.')) }
      : { tipo },
  };
  const chave = JSON.stringify(escolha);

  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    const id = setTimeout(async () => {
      setCarregando(true);
      const r = await previaCancelamentoAdmin(reservaId, JSON.parse(chave) as EscolhaSuporte);
      if (!vivo) return;
      setCarregando(false);
      if (r.ok) {
        setPrevia(r.previa);
        setErroPrevia(null);
      } else {
        setPrevia(null);
        setErroPrevia(r.error);
      }
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(id);
    };
  }, [aberto, chave, reservaId]);

  function confirmar() {
    if (!previa || ocupado || motivo.trim().length < 10) return;
    setErro(null);
    setEnviando(true);
    startTransition(async () => {
      const r = await cancelarReservaAdmin(reservaId, escolha, motivo, previa.valorCliente);
      if (!r.ok) {
        setErro(r.error);
        if (r.previa) setPrevia(r.previa);
        setEnviando(false);
      } else {
        router.refresh();
      }
    });
  }

  if (!aberto) {
    return (
      <button
        onClick={() => setAberto(true)}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
      >
        <Ban className="h-4 w-4" /> Cancelar reserva (suporte)
      </button>
    );
  }

  const radio = 'flex items-start gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer';
  const marcado = 'border-[#0B3D91] bg-[#0B3D91]/5';
  const livre = 'border-slate-200 hover:bg-slate-50';

  return (
    <section className="rounded-2xl border border-red-200 bg-white shadow-sm p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-red-700">
        <AlertTriangle className="h-4 w-4" /> Cancelar reserva (suporte)
      </h2>

      <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Quem pediu</p>
      <div className="mt-1.5 space-y-1.5">
        {QUEM.map((q) => (
          <label key={q.valor} className={`${radio} ${quem === q.valor ? marcado : livre}`}>
            <input type="radio" className="mt-1" checked={quem === q.valor} onChange={() => setQuem(q.valor)} />
            <span>
              <span className="font-semibold text-slate-700">{q.rotulo}</span>
              <span className="block text-xs text-slate-500">{q.dica}</span>
            </span>
          </label>
        ))}
      </div>

      {quem === 'cliente' && (
        <>
          <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Reembolso do passeio</p>
          <div className="mt-1.5 space-y-1.5">
            <label className={`${radio} ${tipo === 'politica' ? marcado : livre} ${temPolitica ? '' : 'opacity-50 cursor-not-allowed'}`}>
              <input type="radio" className="mt-1" disabled={!temPolitica} checked={tipo === 'politica'} onChange={() => setTipo('politica')} />
              <span>
                <span className="font-semibold text-slate-700">Pela política da reserva</span>
                <span className="block text-xs text-slate-500">
                  {temPolitica ? 'A faixa de agora (arrependimento incluído).' : 'Esta reserva não tem política congelada (D27).'}
                </span>
              </span>
            </label>
            <label className={`${radio} ${tipo === 'integral' ? marcado : livre}`}>
              <input type="radio" className="mt-1" checked={tipo === 'integral'} onChange={() => setTipo('integral')} />
              <span className="font-semibold text-slate-700">Integral (100%)</span>
            </label>
            <label className={`${radio} ${tipo === 'manual' ? marcado : livre}`}>
              <input type="radio" className="mt-1" checked={tipo === 'manual'} onChange={() => setTipo('manual')} />
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700">Outro percentual do passeio</span>
                {tipo === 'manual' && (
                  <span className="inline-flex items-center gap-1">
                    <input
                      inputMode="decimal"
                      value={percentual}
                      onChange={(e) => setPercentual(e.target.value.replace(/[^0-9.,]/g, ''))}
                      className="w-20 rounded-md border border-slate-200 px-2 py-1 text-sm"
                    />
                    <span className="text-sm text-slate-500">%</span>
                  </span>
                )}
              </span>
            </label>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">Opcionais e cobranças avulsas pagas voltam 100% em qualquer caso (D23).</p>
        </>
      )}

      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm">
        {carregando && !previa ? (
          <p className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Calculando…</p>
        ) : erroPrevia ? (
          <p className="text-red-600">{erroPrevia}</p>
        ) : previa ? (
          <Previa previa={previa} />
        ) : null}
      </div>

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-slate-600">Motivo (o cliente e o gestor recebem esta mensagem)</span>
        <textarea
          value={motivo}
          onChange={(e) => setMotivo(e.target.value.slice(0, 500))}
          rows={3}
          placeholder="Ex.: ressaca prevista e porto fechado pela Capitania."
          className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-700"
        />
      </label>

      {erro && <p className="mt-3 text-xs font-medium text-red-600">{erro}</p>}

      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={confirmar}
          disabled={!previa || ocupado || carregando || motivo.trim().length < 10}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          {ocupado ? 'Cancelando…' : 'Confirmar cancelamento'}
        </button>
        <button
          onClick={() => {
            setAberto(false);
            setErro(null);
          }}
          disabled={ocupado}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          Voltar
        </button>
      </div>
    </section>
  );
}

function Previa({ previa }: { previa: PreviaSuporte }) {
  const brl = formatCurrencyPrecise;
  if (previa.tipo === 'aguardando_pagamento') {
    return <p className="text-slate-600">O cliente ainda não pagou: a cobrança em aberto é cancelada. Sem reembolso.</p>;
  }
  if (previa.tipo === 'sem_pagamento') {
    return <p className="text-slate-600">Nada foi pago pelo Boatzy nesta reserva: só o cancelamento e os avisos.</p>;
  }
  const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        <span className="text-slate-500">Pago</span><span className="text-right font-medium text-slate-700">{brl(previa.valorPago)}</span>
        <span className="font-semibold text-slate-700">Volta ao cliente</span><span className="text-right font-bold text-[#0B2447]">{brl(previa.valorCliente)}</span>
        <span className="text-slate-500">Gestor ainda recebe</span><span className="text-right text-slate-700">{brl(previa.gestorMantido)}</span>
        <span className="text-slate-500">Fica com o Boatzy</span><span className="text-right text-slate-700">{brl(previa.boatzyMantido)}</span>
      </div>
      <ul className="border-t border-slate-200 pt-1.5 text-xs text-slate-500 space-y-0.5">
        {previa.passeio && previa.percentual != null && (
          <li>
            Passeio: {pct(previa.percentual)} de {brl(previa.passeio.pago)} = {brl(previa.passeio.devolvido)}
            {previa.regra === 'arrependimento' ? ' (arrependimento)' : previa.regra === 'faixa' ? ` (faixa da política ${previa.politicaNome ?? ''})` : ''}
          </li>
        )}
        {previa.opcionais && <li>Opcionais: 100% = {brl(previa.opcionais.devolvido)}</li>}
        {previa.avulsas && <li>Cobranças avulsas: 100% = {brl(previa.avulsas.devolvido)}</li>}
        {previa.formaPagamento && <li>Estorno pelo mesmo meio: {FORMA[previa.formaPagamento] ?? previa.formaPagamento}.</li>}
        {previa.jaComecou && previa.regra === 'faixa' && <li>O passeio já começou: vale a última faixa da política.</li>}
      </ul>
    </div>
  );
}
