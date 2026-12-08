import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getComissaoPadraoParceiro } from '@/lib/parceiros-config';
import ParceiroForm from '../_components/ParceiroForm';
import { carregarOpcoesVinculo } from '../_lib/opcoes-vinculo';

export default async function NovoParceiroPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const [{ gestores, marinheiros }, comissaoPadrao] = await Promise.all([carregarOpcoesVinculo(), getComissaoPadraoParceiro()]);

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0B2447]">Novo parceiro</h1>
        <p className="text-sm text-slate-400 mt-1">
          O código do parceiro é gerado automaticamente ao salvar.
        </p>
      </div>
      <ParceiroForm gestores={gestores} marinheiros={marinheiros} comissaoPadrao={comissaoPadrao} />
    </div>
  );
}
