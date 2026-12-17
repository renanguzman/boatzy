import { supabaseAdmin } from '@/lib/supabase';
import { contarConferenciasPendentes } from '@/lib/cancelamento/server';
import CancelamentoAbas, { CabecalhoCancelamento } from '../_components/CancelamentoAbas';
import PeriodosPico from '../_components/PeriodosPico';

export const metadata = { title: 'Calendário de pico — Admin Boatzy' };

export default async function CalendarioPicoPage() {
  const [{ data }, conferencias] = await Promise.all([
    supabaseAdmin
      .from('periodo_pico')
      .select('id, nome, data_inicio, data_fim, ativo')
      .order('data_inicio', { ascending: false }),
    contarConferenciasPendentes(),
  ]);

  return (
    <div className="p-4 sm:p-8">
      <CabecalhoCancelamento />
      <CancelamentoAbas ativa="pico" conferencias={conferencias} />
      <PeriodosPico periodos={data ?? []} />
    </div>
  );
}
