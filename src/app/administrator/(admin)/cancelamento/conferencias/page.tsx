import { listarConferenciasPendentes } from '@/lib/cancelamento/server';
import ConferenciaComprimentoCard from '@/components/administrator/ConferenciaComprimentoCard';
import CancelamentoAbas, { CabecalhoCancelamento } from '../_components/CancelamentoAbas';

export const metadata = { title: 'Conferências de comprimento — Admin Boatzy' };

export default async function ConferenciasPage() {
  const pendentes = await listarConferenciasPendentes();

  return (
    <div className="p-4 sm:p-8">
      <CabecalhoCancelamento />
      <CancelamentoAbas ativa="conferencias" conferencias={pendentes.length} />
      <p className="mb-4 text-sm text-slate-500">
        Gestores que pediram uma política com comprimento mínimo. Confira o comprimento no documento de inscrição
        da embarcação: aprovar aplica a política às reservas novas; recusar mantém a atual e avisa o gestor.
      </p>
      {pendentes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Nenhuma conferência pendente.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
          {pendentes.map((d) => <ConferenciaComprimentoCard key={d.embarcacaoId} dados={d} mostrarLink />)}
        </div>
      )}
    </div>
  );
}
