'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, AlertTriangle, CalendarRange, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import ConfirmModal from '../../termos/_components/ConfirmModal';
import { excluirPeriodoPico, salvarPeriodoPico } from '../actions';
import { DIAS_PICO_AVISO, diasDePicoPorAno, type PeriodoPico } from '@/lib/cancelamento/regras';
import { formatarData, hojeISO } from '@/lib/datas';
import { Field, inputCls, SectionCard } from './ui';

type Edicao = { id: string | null; nome: string; dataInicio: string; dataFim: string; ativo: boolean };

const VAZIO: Edicao = { id: null, nome: '', dataInicio: '', dataFim: '', ativo: true };

function dias(p: Pick<PeriodoPico, 'data_inicio' | 'data_fim'>): number {
  const t = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  return (t(p.data_fim) - t(p.data_inicio)) / 86_400_000 + 1;
}

/**
 * Calendário de pico (SPEC §125): nas datas ativas, a política "liberada em pico" (Rígida) vale
 * para qualquer embarcação que a escolheu para o pico. Mudanças só valem para reservas novas.
 */
export default function PeriodosPico({ periodos }: { periodos: PeriodoPico[] }) {
  const router = useRouter();
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [excluir, setExcluir] = useState<PeriodoPico | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const hoje = hojeISO();
  const porAno = diasDePicoPorAno(periodos);
  const anosAcima = Object.entries(porAno).filter(([, n]) => n > DIAS_PICO_AVISO);

  function salvar() {
    if (!edicao) return;
    setErro(null);
    startTransition(async () => {
      const r = await salvarPeriodoPico(edicao.id, {
        nome: edicao.nome, dataInicio: edicao.dataInicio, dataFim: edicao.dataFim, ativo: edicao.ativo,
      });
      if (!r.ok) return setErro(r.error);
      setEdicao(null);
      router.refresh();
    });
  }

  function confirmarExclusao() {
    if (!excluir) return;
    setErro(null);
    startTransition(async () => {
      const r = await excluirPeriodoPico(excluir.id);
      if (!r.ok) return setErro(r.error);
      setExcluir(null);
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      <div className="xl:col-span-3">
        <SectionCard
          icon={CalendarRange}
          title="Períodos de pico"
          extra={(
            <button
              type="button"
              onClick={() => { setErro(null); setEdicao({ ...VAZIO }); }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0B2447] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B3D91]"
            >
              <Plus className="w-3.5 h-3.5" /> Novo período
            </button>
          )}
        >
          {anosAcima.length > 0 && (
            <p className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              {anosAcima.map(([ano, n]) => `${ano}: ${n} dias`).join(' · ')} de pico — acima de {DIAS_PICO_AVISO} dias no ano.
              Nessas datas a política de pico vale para qualquer embarcação que a escolheu.
            </p>
          )}
          {periodos.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum período cadastrado.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {periodos.map((p) => {
                const passado = p.data_fim < hoje;
                return (
                  <li key={p.id} className={`flex flex-wrap items-center gap-3 py-3 ${passado || !p.ativo ? 'opacity-60' : ''}`}>
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-sm font-semibold text-[#0B2447]">
                        {p.nome}
                        {!p.ativo && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Inativo</span>}
                        {passado && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">Encerrado</span>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatarData(p.data_inicio)} a {formatarData(p.data_fim)} · {dias(p)} {dias(p) === 1 ? 'dia' : 'dias'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setErro(null); setEdicao({ id: p.id, nome: p.nome, dataInicio: p.data_inicio, dataFim: p.data_fim, ativo: p.ativo }); }}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-[#0B2447]"
                      aria-label={`Editar ${p.nome}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setErro(null); setExcluir(p); }}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Excluir ${p.nome}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="xl:col-span-2 space-y-4">
        {edicao ? (
          <SectionCard
            icon={edicao.id ? Pencil : Plus}
            title={edicao.id ? 'Editar período' : 'Novo período'}
            extra={(
              <button type="button" onClick={() => setEdicao(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Fechar">
                <X className="w-4 h-4" />
              </button>
            )}
          >
            <div className="space-y-4">
              <Field label="Nome" required>
                <input
                  className={inputCls}
                  value={edicao.nome}
                  maxLength={60}
                  placeholder="Ex.: Réveillon 2027/2028"
                  onChange={(e) => setEdicao({ ...edicao, nome: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Início" required>
                  <input className={inputCls} type="date" value={edicao.dataInicio} onChange={(e) => setEdicao({ ...edicao, dataInicio: e.target.value })} />
                </Field>
                <Field label="Fim" required>
                  <input className={inputCls} type="date" value={edicao.dataFim} min={edicao.dataInicio || undefined} onChange={(e) => setEdicao({ ...edicao, dataFim: e.target.value })} />
                </Field>
              </div>
              <label className="flex items-center gap-2.5 text-sm text-slate-700">
                <input type="checkbox" className="accent-[#0B2447]" checked={edicao.ativo} onChange={(e) => setEdicao({ ...edicao, ativo: e.target.checked })} />
                Ativo
              </label>
              <p className="text-xs text-slate-400">
                Vale pela data do passeio (em várias diárias, a data de início). Reservas já feitas não mudam.
              </p>
              {erro && (
                <p className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {erro}
                </p>
              )}
              <button
                type="button"
                onClick={salvar}
                disabled={pending}
                className="w-full flex items-center justify-center gap-2 bg-[#0B2447] hover:bg-[#0B3D91] text-white text-sm font-semibold px-5 py-2.5 rounded-xl disabled:opacity-60"
              >
                {pending && <Loader2 className="w-4 h-4 animate-spin" />} Salvar período
              </button>
            </div>
          </SectionCard>
        ) : (
          <div className="rounded-2xl border border-slate-100 bg-white p-5 text-sm text-slate-500 shadow-sm">
            <p className="font-semibold text-[#0B2447] mb-1">Como funciona</p>
            <p>
              Nas datas de pico, a embarcação ou o passeio que marcou &ldquo;usar a política de pico&rdquo; aplica a política
              liberada em pico (ex.: Rígida), mesmo sem cumprir o comprimento mínimo. Fora delas, volta à política normal.
            </p>
          </div>
        )}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 text-sm shadow-sm">
          <p className="font-semibold text-[#0B2447] mb-2">Dias de pico por ano</p>
          {Object.keys(porAno).length === 0 ? (
            <p className="text-slate-500">—</p>
          ) : (
            <ul className="space-y-1">
              {Object.entries(porAno).map(([ano, n]) => (
                <li key={ano} className="flex justify-between">
                  <span className="text-slate-600">{ano}</span>
                  <span className={n > DIAS_PICO_AVISO ? 'font-semibold text-amber-700' : 'text-slate-700'}>{n} dias</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {excluir && (
        <ConfirmModal
          titulo={`Excluir "${excluir.nome}"?`}
          confirmLabel="Excluir"
          tom="perigo"
          pending={pending}
          erro={erro}
          onConfirm={confirmarExclusao}
          onCancel={() => setExcluir(null)}
        >
          <p>As reservas novas nessas datas deixam de usar a política de pico. Reservas já feitas não mudam.</p>
        </ConfirmModal>
      )}
    </div>
  );
}
