'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Clock, CreditCard, Loader2, QrCode, RefreshCw, RotateCcw } from 'lucide-react';
import { formatarData, formatarDataHora } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import type { ReembolsoAdmin } from '@/lib/cancelamento/reembolsos-admin';
import type { ReembolsoStatus } from '@/types/supabase';
import { marcarReembolsoFeito, tentarReembolsoDeNovo, verificarReembolsoAgora } from '../actions';
import { inputCls } from './ui';

const STATUS: Record<ReembolsoStatus, { rotulo: string; cls: string }> = {
  pendente: { rotulo: 'Na fila', cls: 'bg-amber-50 text-amber-700' },
  processando: { rotulo: 'Aguardando o gateway', cls: 'bg-sky-50 text-sky-700' },
  falhou: { rotulo: 'Falhou', cls: 'bg-red-50 text-red-700' },
  concluido: { rotulo: 'Concluído', cls: 'bg-emerald-50 text-emerald-700' },
  cancelado: { rotulo: 'Cancelado', cls: 'bg-slate-100 text-slate-500' },
};

const ORIGEM: Record<ReembolsoAdmin['origem'], string> = {
  cliente: 'Cliente cancelou',
  gestor: 'Gestor cancelou',
  equipe: 'Equipe cancelou',
  suporte: 'Suporte cancelou',
  clima: 'Clima / autoridade',
};

function regra(r: ReembolsoAdmin): string {
  if (r.item === 'avulsa') return 'Cobrança avulsa · 100%';
  if (r.regra === 'arrependimento') return 'Arrependimento · 100%';
  if (r.regra === 'integral') return 'Integral · 100%';
  if (r.regra === 'manual') return `Definido pelo suporte · ${r.percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% do passeio`;
  return `Faixa da política · ${r.percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% do passeio`;
}

/**
 * Fila de reembolsos (SPEC §127/§128). O estorno sai sozinho no cancelamento; aqui o admin tenta de
 * novo os que falharam, confere os que aguardam o gateway ou registra um estorno feito fora.
 */
export default function FilaReembolsos({ reembolsos }: { reembolsos: ReembolsoAdmin[] }) {
  const router = useRouter();
  const [manual, setManual] = useState<{ id: string; referencia: string; observacao: string } | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [emAndamento, setEmAndamento] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function executar(id: string, acao: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setErros((e) => ({ ...e, [id]: '' }));
    setEmAndamento(id);
    startTransition(async () => {
      const r = await acao();
      setEmAndamento(null);
      if (!r.ok) return setErros((e) => ({ ...e, [id]: r.error }));
      setManual(null);
      router.refresh();
    });
  }

  if (reembolsos.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Nenhum reembolso aqui.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reembolsos.map((r) => {
        const aberto = r.status === 'pendente' || r.status === 'falhou' || r.status === 'processando';
        const ocupado = pending && emAndamento === r.id;
        return (
          <div key={r.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0B2447]">
                  Reembolso #{r.numero}
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].rotulo}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{ORIGEM[r.origem]}</span>
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  <Link href={`/administrator/reservas/${r.reservaId}`} className="font-semibold hover:underline">{r.itemNome}</Link>
                  {r.dataReserva && <> · {formatarData(r.dataReserva)}</>}
                  {r.pedidoNumero != null && (
                    <> · <Link href={`/administrator/pedidos/${r.pedidoId}`} className="hover:underline">pedido #{r.pedidoNumero}</Link></>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  Cliente: {r.cliente ?? '—'} · Gestor: {r.gestor ?? '—'} · solicitado em {formatarDataHora(r.solicitadoEm)}
                </p>
                {r.motivoCancelamento && <p className="mt-1 text-xs text-slate-500">Motivo: “{r.motivoCancelamento}”</p>}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Devolver ao cliente</p>
                <p className="text-xl font-bold text-[#0B2447]">{formatCurrencyPrecise(r.valorCliente)}</p>
                <p className="flex items-center justify-end gap-1 text-xs text-slate-500">
                  {r.pagamento?.forma === 'cartao_credito' ? <CreditCard className="h-3.5 w-3.5" /> : <QrCode className="h-3.5 w-3.5" />}
                  {r.pagamento?.forma === 'cartao_credito' ? 'Cartão' : 'Pix'}
                  {r.pagamento && ` · ${r.pagamento.gateway === 'pagarme' ? 'Pagar.me' : 'Asaas'}`}
                </p>
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-5">
              <div><dt className="text-slate-400">Regra</dt><dd className="font-semibold text-slate-700">{regra(r)}</dd></div>
              <div><dt className="text-slate-400">Pago</dt><dd className="font-semibold text-slate-700">{formatCurrencyPrecise(r.valorPago)}</dd></div>
              <div><dt className="text-slate-400">Gestor (itens)</dt><dd className="font-semibold text-slate-700">{formatCurrencyPrecise(r.valorItens)}</dd></div>
              <div><dt className="text-slate-400">Gestor ainda recebe</dt><dd className="font-semibold text-emerald-700">{formatCurrencyPrecise(r.gestorMantido)}</dd></div>
              <div><dt className="text-slate-400">Fica com o Boatzy</dt><dd className="font-semibold text-slate-700">{formatCurrencyPrecise(r.boatzyMantido)}</dd></div>
            </dl>

            {r.status === 'concluido' && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {r.valorCliente > 0
                  ? <>Estorno {r.metodo === 'gateway' ? 'feito no gateway' : 'registrado à mão'} em {r.concluidoEm ? formatarDataHora(r.concluidoEm) : '—'}{r.referencia && <> · ref. {r.referencia}</>}</>
                  : 'Nada a devolver.'}
              </p>
            )}
            {r.erro && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-red-700"><AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />{r.erro}</p>
            )}
            {aberto && (r.tentativas > 0 || r.proximaTentativaEm) && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                {r.tentativas > 0 && <>{r.tentativas} tentativa{r.tentativas > 1 ? 's' : ''}</>}
                {r.tentativas > 0 && r.proximaTentativaEm && ' · '}
                {r.proximaTentativaEm
                  ? <>{r.status === 'processando' ? 'próxima conferência' : 'nova tentativa automática'} em {formatarDataHora(r.proximaTentativaEm)}</>
                  : r.status === 'falhou' && 'sem nova tentativa automática'}
              </p>
            )}

            {aberto && (
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                {r.status === 'processando' && (
                  <p className="text-xs text-slate-500">
                    Estorno pedido ao {r.pagamento?.gateway === 'pagarme' ? 'Pagar.me' : 'Asaas'}. Conclui sozinho quando o gateway confirmar.
                  </p>
                )}
                {manual?.id === r.id ? (
                  <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <input
                      className={inputCls}
                      placeholder="Referência (ID do estorno)"
                      value={manual.referencia}
                      maxLength={200}
                      onChange={(e) => setManual({ ...manual, referencia: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder="Observação (opcional)"
                      value={manual.observacao}
                      maxLength={1000}
                      onChange={(e) => setManual({ ...manual, observacao: e.target.value })}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => executar(r.id, () => marcarReembolsoFeito(r.id, manual.referencia, manual.observacao))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2447] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3D91] disabled:opacity-50"
                      >
                        {ocupado && <Loader2 className="h-4 w-4 animate-spin" />} Registrar
                      </button>
                      <button
                        type="button"
                        onClick={() => setManual(null)}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setManual({ id: r.id, referencia: '', observacao: '' })}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#0B2447] hover:bg-slate-50"
                    >
                      Marcar como feito
                    </button>
                    {r.status === 'processando' ? (
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => executar(r.id, () => verificarReembolsoAgora(r.id))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2447] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3D91] disabled:opacity-50"
                      >
                        {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Verificar agora
                      </button>
                    ) : r.valorCliente > 0 && (
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => {
                          const meio = r.pagamento?.gateway === 'pagarme' ? 'no cartão do cliente pela Pagar.me' : 'ao cliente pelo Asaas';
                          if (window.confirm(`Estornar ${formatCurrencyPrecise(r.valorCliente)} ${meio}?`)) {
                            executar(r.id, () => tentarReembolsoDeNovo(r.id));
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2447] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3D91] disabled:opacity-50"
                      >
                        {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                        {r.status === 'falhou' ? 'Tentar de novo' : 'Estornar agora'}
                      </button>
                    )}
                  </div>
                )}
                {erros[r.id] && <p className="text-right text-xs font-medium text-red-600">{erros[r.id]}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
