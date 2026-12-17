import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import NovoRoteiroForm from './_components/NovoRoteiroForm';
import { dadosCancelamentoRoteiro } from '@/lib/cancelamento/server';
import { getTaxaEfetiva } from '@/lib/taxas';

export default async function NovoRoteiroPage({
  searchParams,
}: {
  searchParams: Promise<{ embarcacao?: string }>;
}) {
  const { embarcacao: embarcacaoInicialId } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/painel/login');

  const [{ data: estados }, { data: embarcacoes }, { data: catalogo }, taxaPercent, { data: outrosRoteiros }, cancelamento] = await Promise.all([
    supabaseAdmin.from('estados').select('id, uf, nome').order('nome'),
    supabaseAdmin
      .from('embarcacao')
      .select('id, nome, capacidade')
      .eq('owner_id', user.id)
      // Embarcação ainda em análise já pode receber roteiro: ele só aparece no
      // site quando os dois estiverem aprovados.
      .neq('status', 'inativo')
      .order('nome'),
    supabaseAdmin
      .from('catalogo')
      .select('id, descricao, valor, tipo')
      .eq('owner_id', user.id)
      .order('tipo')
      .order('descricao'),
    getTaxaEfetiva(user.id),
    supabaseAdmin.from('roteiro').select('id, nome').eq('owner_id', user.id).order('nome'),
    dadosCancelamentoRoteiro(user.id, null),
  ]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0B2447]">Novo Roteiro</h1>
        <p className="text-sm text-slate-400 mt-1">
          Preencha em etapas — você pode ir e voltar entre elas quando quiser.
        </p>
      </div>

      <NovoRoteiroForm
        usuarioId={user.id}
        cancelamento={cancelamento}
        estados={estados ?? []}
        embarcacoes={embarcacoes ?? []}
        embarcacaoInicialId={embarcacaoInicialId}
        taxaPercent={taxaPercent}
        roteirosParaCopiar={outrosRoteiros ?? []}
        catalogo={(catalogo ?? []) as { id: string; descricao: string; valor: number; tipo: 'produto' | 'servico' }[]}
      />
    </div>
  );
}
