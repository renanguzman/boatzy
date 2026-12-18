'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2, ShieldCheck, X, XCircle } from 'lucide-react';
import { useFormatos } from '@/i18n/formatos';
import { rotuloReembolso } from '@/lib/cancelamento/publico';
import type { PreviaCancelamento } from '@/lib/cancelamento/cancelar';
import { useQuandoPrazo } from '@/components/cancelamento/FaixasCancelamento';
import { cancelarReservaPaga, previaCancelamento } from '../actions';

/**
 * Cancelamento de reserva PAGA pelo cliente (SPEC §127): abre a prévia calculada no servidor
 * (quanto volta agora, pela política congelada na reserva) e confirma. Se um prazo passar entre
 * a prévia e a confirmação, o servidor devolve o valor novo e o cliente confirma de novo.
 */
export default function CancelarReservaPaga({ reservaId }: { reservaId: string }) {
  const router = useRouter();
  const t = useTranslations('Cancelamento');
  const tc = useTranslations('Cancelamento.cancelar');
  const tFaixa = useTranslations('Cancelamento.faixa');
  const tComum = useTranslations('Comum');
  const f = useFormatos();
  const quando = useQuandoPrazo();
  const [aberto, setAberto] = useState(false);
  const [previa, setPrevia] = useState<PreviaCancelamento | null>(null);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [carregando, startCarregar] = useTransition();
  const [enviando, startEnviar] = useTransition();

  function abrir() {
    setAberto(true);
    setPrevia(null);
    setErro(null);
    setAviso(null);
    startCarregar(async () => {
      const r = await previaCancelamento(reservaId);
      if (r.ok) setPrevia(r.previa);
      else setErro(r.error);
    });
  }

  function fechar() {
    if (enviando) return;
    setAberto(false);
  }

  function confirmar() {
    if (!previa) return;
    setErro(null);
    setAviso(null);
    startEnviar(async () => {
      const r = await cancelarReservaPaga(reservaId, previa.valorCliente, motivo);
      if (r.ok) {
        setAberto(false);
        router.refresh();
        return;
      }
      if (r.previa) {
        setPrevia(r.previa);
        setAviso(r.error);
      } else {
        setErro(r.error);
      }
    });
  }

  const pct = (n: number) => f.numero(n, { maximumFractionDigits: 2 });
  const depois = previa?.depois != null
    ? rotuloReembolso(previa.depois, (chave, vars) => tFaixa(chave, vars), pct)
    : null;
  const detalhar = previa && (previa.opcionais || previa.avulsas || previa.percentual < 100);

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-red-500 hover:text-red-700 transition-colors"
      >
        <XCircle className="h-4 w-4" />
        {tc('botao')}
      </button>

      {aberto && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="cancelar-titulo">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={fechar} />

          <div className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 pt-5 pb-4">
              <div>
                <h2 id="cancelar-titulo" className="text-lg font-bold text-marinho">{tc('titulo')}</h2>
                {previa?.politicaNome && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-turquesa-escuro" />
                    {t('nomePolitica', { nome: previa.politicaNome })}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={fechar}
                disabled={enviando}
                aria-label={tComum('fechar')}
                className="p-2 -mr-2 rounded-full text-slate-400 hover:text-marinho hover:bg-slate-100 transition shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="space-y-4 px-5 py-5">
              {carregando && !previa && (
                <p className="flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> {tc('calculando')}
                </p>
              )}

              {previa && (
                <>
                  <div className="rounded-2xl bg-slate-50 px-4 py-4 text-center">
                    <p className="text-xs font-semibold text-slate-500">{tc('voceRecebe')}</p>
                    <p className="mt-1 text-3xl font-bold text-marinho">{f.moedaCentavos(previa.valorCliente)}</p>
                    <p className="text-xs text-slate-500">{tc('deTotal', { total: f.moedaCentavos(previa.valorPago) })}</p>
                  </div>

                  {previa.regra === 'arrependimento' && (
                    <p className="rounded-lg bg-turquesa/10 px-3 py-2 text-xs font-semibold text-turquesa-escuro">{tc('arrependimento')}</p>
                  )}
                  {previa.valorCliente === 0 && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{tc('semValor')}</p>
                  )}

                  {detalhar && (
                    <dl className="space-y-1.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-600">{tc('linhaPasseio', { percentual: pct(previa.percentual) })}</dt>
                        <dd className="font-semibold text-marinho">{f.moedaCentavos(previa.passeio.devolvido)}</dd>
                      </div>
                      {previa.opcionais && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-600">{tc('linhaOpcionais')}</dt>
                          <dd className="font-semibold text-marinho">{f.moedaCentavos(previa.opcionais.devolvido)}</dd>
                        </div>
                      )}
                      {previa.avulsas && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-600">{tc('linhaAvulsas')}</dt>
                          <dd className="font-semibold text-marinho">{f.moedaCentavos(previa.avulsas.devolvido)}</dd>
                        </div>
                      )}
                    </dl>
                  )}

                  {previa.validoAte && depois && (
                    <p className="text-xs text-slate-500">{tc('validoAte', { quando: quando(previa.validoAte), resultado: depois })}</p>
                  )}

                  {previa.valorCliente > 0 && (
                    <p className="text-xs text-slate-500">
                      {tc('comoVolta', { forma: tc(`formas.${previa.formaPagamento}`) })}
                      {previa.formaPagamento === 'cartao_credito' && <> {tc('comoVoltaCartao')}</>}
                    </p>
                  )}

                  <label className="block">
                    <span className="text-xs font-semibold text-slate-600">{tc('motivo')}</span>
                    <textarea
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                      maxLength={500}
                      rows={2}
                      placeholder={tc('motivoPlaceholder')}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-marinho/20"
                    />
                  </label>

                  <p className="text-[11px] text-slate-400">{tc('naoDesfaz')}</p>
                </>
              )}

              {aviso && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{aviso}</p>}
              {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{erro}</p>}
            </div>

            <footer className="flex gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={fechar}
                disabled={enviando}
                className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                {tComum('voltar')}
              </button>
              {previa && (
                <button
                  type="button"
                  onClick={confirmar}
                  disabled={enviando}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
                  {tc('confirmar')}
                </button>
              )}
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
