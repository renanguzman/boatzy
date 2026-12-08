'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, AlertTriangle, CheckCircle, Loader2, Paperclip, X } from 'lucide-react';
import { FUSO_HORARIO } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { ROTULO_TIPO_CHAVE, formatarChavePix } from '@/lib/recebimento-tipos';
import { METODO_REPASSE, METODOS_REPASSE } from '@/lib/repasses/rotulos';
import { enviarComprovante, validarComprovante } from '@/lib/repasses/envio';
import type { PixTipoChave, RepasseMetodo } from '@/types/supabase';
import { registrarPagamentoParceiro } from '../actions';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 focus:border-[#0B2447]/40';
const labelCls = 'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400';

function agoraEmBrasilia(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: FUSO_HORARIO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date()).replace(' ', 'T');
}

export default function RegistrarPagamentoParceiroModal({
  parceiro, comissaoIds, valorTotal, acimaDaComissao, onFechar,
}: {
  parceiro: { id: string; nome: string; pix_tipo_chave: PixTipoChave | null; pix_chave: string | null; titular_nome: string | null };
  comissaoIds: string[];
  valorTotal: number;
  /** Quantas das comissões selecionadas custam mais que a comissão do Boatzy na reserva. */
  acimaDaComissao: number;
  onFechar: () => void;
}) {
  const router = useRouter();
  const [metodo, setMetodo] = useState<RepasseMetodo>('pix');
  const [pagoEm, setPagoEm] = useState(agoraEmBrasilia);
  const [referencia, setReferencia] = useState('');
  const [observacao, setObservacao] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [ciente, setCiente] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ numero: number; valor: number } | null>(null);
  const [pendente, iniciar] = useTransition();
  const inputArquivo = useRef<HTMLInputElement>(null);

  const pagamentoId = useMemo(() => crypto.randomUUID(), []);
  const ocupado = pendente || progresso !== null;

  function escolherArquivo(file?: File) {
    if (inputArquivo.current) inputArquivo.current.value = '';
    if (!file) return;
    const motivo = validarComprovante(file);
    if (motivo) { setErro(motivo); return; }
    setErro(null);
    setArquivo(file);
  }

  function confirmar() {
    setErro(null);
    if (!pagoEm) { setErro('Informe a data e a hora do pagamento.'); return; }
    if (acimaDaComissao > 0 && !ciente) { setErro('Confirme que está ciente de que a comissão do parceiro supera a do Boatzy.'); return; }
    iniciar(async () => {
      let comprovante: { key: string; nome: string } | null = null;
      if (arquivo) {
        setProgresso(0);
        const up = await enviarComprovante(arquivo, parceiro.id, pagamentoId, setProgresso);
        setProgresso(null);
        if (!up.ok) { setErro(up.erro); return; }
        comprovante = up.comprovante;
      }
      const res = await registrarPagamentoParceiro({
        pagamentoId, parceiroId: parceiro.id, comissaoIds, metodo,
        pagoEm: `${pagoEm}:00-03:00`, referencia, observacao, comprovante,
      });
      if (!res.ok) { setErro(res.error); return; }
      setFeito({ numero: res.numero, valor: res.valorTotal });
      router.refresh();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-pg-parceiro">
      <div className="absolute inset-0 bg-[#0B2447]/50 backdrop-blur-[2px]" onClick={ocupado ? undefined : onFechar} />
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <button type="button" onClick={onFechar} disabled={ocupado} aria-label="Fechar" className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 disabled:opacity-40">
          <X className="h-4 w-4" />
        </button>

        {feito ? (
          <div className="py-4 text-center">
            <CheckCircle className="mx-auto h-10 w-10 text-emerald-500" />
            <h2 className="mt-3 text-lg font-bold text-[#0B2447]">Pagamento #{feito.numero} registrado</h2>
            <p className="mt-1 text-sm text-slate-500">{formatCurrencyPrecise(feito.valor)} para {parceiro.nome}.</p>
            <button type="button" onClick={onFechar} className="mt-5 rounded-xl bg-[#0B2447] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B3D91]">Fechar</button>
          </div>
        ) : (
          <>
            <h2 id="titulo-pg-parceiro" className="text-lg font-bold text-[#0B2447]">Registrar pagamento ao parceiro</h2>
            <p className="mt-1 text-sm text-slate-500">
              Registre o pagamento que você <strong>já fez</strong> ao parceiro. Isso não movimenta dinheiro: grava o pagamento e o lançamento contábil (custo de comissão).
            </p>

            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-[#0B2447]">{parceiro.nome}</p>
              {parceiro.pix_chave && (
                <p className="mt-0.5 break-words text-slate-600">
                  Pix · {parceiro.pix_tipo_chave ? ROTULO_TIPO_CHAVE[parceiro.pix_tipo_chave] : 'chave'} {formatarChavePix(parceiro.pix_tipo_chave, parceiro.pix_chave)}
                </p>
              )}
              {parceiro.titular_nome && <p className="text-xs text-slate-500">Titular: {parceiro.titular_nome}</p>}
              <p className="mt-3 flex items-baseline justify-between border-t border-slate-200 pt-3">
                <span className="text-xs text-slate-500">{comissaoIds.length === 1 ? '1 comissão' : `${comissaoIds.length} comissões`}</span>
                <span className="text-xl font-bold text-[#0B2447]">{formatCurrencyPrecise(valorTotal)}</span>
              </p>
            </div>

            {acimaDaComissao > 0 && (
              <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <p className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  {acimaDaComissao === 1 ? '1 comissão custa' : `${acimaDaComissao} comissões custam`} mais do que o Boatzy ganhou na reserva (prejuízo na venda).
                </p>
                <label className="mt-2 flex items-start gap-2 font-medium">
                  <input type="checkbox" checked={ciente} onChange={(e) => setCiente(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-amber-300" />
                  Estou ciente e quero pagar mesmo assim.
                </label>
              </div>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pp-metodo" className={labelCls}>Meio</label>
                <select id="pp-metodo" value={metodo} onChange={(e) => setMetodo(e.target.value as RepasseMetodo)} className={inputCls}>
                  {METODOS_REPASSE.map((m) => <option key={m} value={m}>{METODO_REPASSE[m]}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pp-data" className={labelCls}>Pago em (horário de Brasília)</label>
                <input id="pp-data" type="datetime-local" value={pagoEm} max={agoraEmBrasilia()} onChange={(e) => setPagoEm(e.target.value)} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pp-ref" className={labelCls}>Referência bancária (opcional)</label>
                <input id="pp-ref" value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={120} placeholder="ID da transação / código E2E do Pix" className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pp-obs" className={labelCls}>Observação (opcional)</label>
                <textarea id="pp-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={500} rows={2} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <span className={labelCls}>Comprovante (opcional — pode anexar depois)</span>
                <input ref={inputArquivo} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" id="pp-arquivo" onChange={(e) => escolherArquivo(e.target.files?.[0])} />
                {arquivo ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm">
                    <span className="flex min-w-0 items-center gap-2 text-slate-700"><Paperclip className="h-4 w-4 shrink-0 text-slate-400" /><span className="truncate">{arquivo.name}</span></span>
                    <button type="button" onClick={() => setArquivo(null)} disabled={ocupado} className="shrink-0 text-xs font-semibold text-slate-400 hover:text-red-600">Remover</button>
                  </div>
                ) : (
                  <label htmlFor="pp-arquivo" className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3.5 py-3 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50">
                    <Paperclip className="h-4 w-4" /> Anexar foto ou PDF
                  </label>
                )}
                {progresso !== null && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full bg-[#0B3D91] transition-all" style={{ width: `${progresso}%` }} />
                  </div>
                )}
              </div>
            </div>

            {erro && (
              <p role="alert" className="mt-4 flex items-start gap-2 text-sm font-medium text-red-600">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {erro}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={onFechar} disabled={ocupado} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancelar</button>
              <button type="button" onClick={confirmar} disabled={ocupado} className="inline-flex items-center gap-2 rounded-xl bg-[#0B2447] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B3D91] disabled:opacity-60">
                {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar pagamento de {formatCurrencyPrecise(valorTotal)}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
