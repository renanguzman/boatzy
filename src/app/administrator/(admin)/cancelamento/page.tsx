import Link from 'next/link';
import { Plus, Ruler, Star, Sun } from 'lucide-react';
import { carregarPoliticas, contarConferenciasPendentes, usoDasPoliticas } from '@/lib/cancelamento/server';
import { descricaoArrependimento } from '@/lib/cancelamento/descricao';
import CancelamentoAbas, { CabecalhoCancelamento } from './_components/CancelamentoAbas';

export const metadata = { title: 'Cancelamento — Admin Boatzy' };

export default async function AdminCancelamentoPage() {
  const [politicas, uso, conferencias] = await Promise.all([
    carregarPoliticas(), usoDasPoliticas(), contarConferenciasPendentes(),
  ]);

  return (
    <div className="p-4 sm:p-8">
      <CabecalhoCancelamento
        acao={(
          <Link
            href="/administrator/cancelamento/nova"
            className="flex items-center gap-2 bg-[#0B2447] hover:bg-[#0B3D91] text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors shadow-md shadow-[#0B2447]/10 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nova política
          </Link>
        )}
      />
      <CancelamentoAbas ativa="politicas" conferencias={conferencias} />

      {politicas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Nenhuma política cadastrada. Confira se a migration <code>20261217_politicas_cancelamento</code> foi aplicada.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
          {politicas.map((p) => {
            const u = uso[p.id] ?? { embarcacoes: 0, passeios: 0, pico: 0, pedidos: 0 };
            return (
              <Link
                key={p.id}
                href={`/administrator/cancelamento/${p.id}`}
                className={`group rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${
                  p.ativa ? 'border-slate-100' : 'border-slate-100 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0B2447] group-hover:underline">{p.nome}</h2>
                    <p className="text-xs text-slate-400">
                      {p.codigo} · versão {p.versao?.numero ?? '—'}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {p.padrao && (
                      <span className="flex items-center gap-1 rounded-full bg-[#0B2447] px-2 py-0.5 text-[11px] font-semibold text-white">
                        <Star className="w-3 h-3" /> Padrão
                      </span>
                    )}
                    {!p.ativa && (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Inativa</span>
                    )}
                    {p.comprimento_minimo_pes != null && (
                      <span className="flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                        <Ruler className="w-3 h-3" /> {p.comprimento_minimo_pes.toLocaleString('pt-BR')} pés
                      </span>
                    )}
                    {p.liberada_em_pico && (
                      <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                        <Sun className="w-3 h-3" /> Pico
                      </span>
                    )}
                  </div>
                </div>
                {p.versao && (
                  <>
                    <p className="mt-3 text-sm text-slate-700">{p.versao.descricao_regra}</p>
                    <p className="mt-1 text-xs text-slate-500">{descricaoArrependimento(p.versao)}</p>
                  </>
                )}
                <p className="mt-4 text-xs text-slate-500">
                  {u.embarcacoes} {u.embarcacoes === 1 ? 'embarcação' : 'embarcações'} · {u.passeios} {u.passeios === 1 ? 'passeio próprio' : 'passeios próprios'}
                  {u.pico > 0 && ` · ${u.pico} no pico`}
                  {u.pedidos > 0 && ` · ${u.pedidos} aguardando conferência`}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
