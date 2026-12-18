import Link from 'next/link';
import { contarConferenciasPendentes, termoPoliticaVigenteId } from '@/lib/cancelamento/server';
import { modoCancelamentoReembolso } from '@/lib/cancelamento/cancelar';
import { listarReembolsos, type FiltroReembolsos } from '@/lib/cancelamento/reembolsos-admin';
import CancelamentoAbas, { CabecalhoCancelamento } from '../_components/CancelamentoAbas';
import ModoCancelamento from '../_components/ModoCancelamento';
import FilaReembolsos from '../_components/FilaReembolsos';

export const metadata = { title: 'Reembolsos — Admin Boatzy' };

const FILTROS: { chave: FiltroReembolsos; rotulo: string }[] = [
  { chave: 'acao', rotulo: 'Precisam de ação' },
  { chave: 'andamento', rotulo: 'Aguardando o gateway' },
  { chave: 'concluidos', rotulo: 'Concluídos' },
  { chave: 'todos', rotulo: 'Todos' },
];

/** Reembolsos de cancelamento (SPEC §127/§128): chave do recurso e fila de estornos. */
export default async function ReembolsosPage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const sp = await searchParams;
  const filtro: FiltroReembolsos = FILTROS.some((f) => f.chave === sp.filtro) ? (sp.filtro as FiltroReembolsos) : 'acao';
  const [conferencias, modo, termoId, reembolsos] = await Promise.all([
    contarConferenciasPendentes(),
    modoCancelamentoReembolso(),
    termoPoliticaVigenteId(),
    listarReembolsos(filtro),
  ]);

  return (
    <div className="p-4 sm:p-8">
      <CabecalhoCancelamento />
      <CancelamentoAbas ativa="reembolsos" conferencias={conferencias} />

      <div className="space-y-6">
        <ModoCancelamento modo={modo} termoPublicado={!!termoId} />

        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            {FILTROS.map((f) => (
              <Link
                key={f.chave}
                href={f.chave === 'acao' ? '/administrator/cancelamento/reembolsos' : `/administrator/cancelamento/reembolsos?filtro=${f.chave}`}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                  filtro === f.chave ? 'bg-[#0B2447] text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
                }`}
              >
                {f.rotulo}
              </Link>
            ))}
          </div>
          <FilaReembolsos reembolsos={reembolsos} />
        </div>
      </div>
    </div>
  );
}
