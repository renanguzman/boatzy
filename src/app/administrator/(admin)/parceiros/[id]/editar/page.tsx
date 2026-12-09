import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getComissaoPadraoParceiro } from '@/lib/parceiros-config';
import ParceiroForm, { type ParceiroInicial } from '../../_components/ParceiroForm';
import { carregarVinculoAtual } from '../../_lib/opcoes-vinculo';

export default async function EditarParceiroPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const { id } = await params;

  const [{ data: p }, comissaoPadrao, { count: indicacoes }] = await Promise.all([
    supabaseAdmin.from('parceiro').select('*').eq('id', id).maybeSingle(),
    getComissaoPadraoParceiro(),
    supabaseAdmin.from('reserva').select('id', { count: 'exact', head: true }).eq('parceiro_id', id),
  ]);
  if (!p) notFound();
  const vinculo = await carregarVinculoAtual(p.gestor_id, p.equipe_membro_id);

  const inicial: ParceiroInicial = {
    id: p.id,
    nome: p.nome,
    codigo: p.codigo,
    ativo: p.ativo,
    gestorId: p.gestor_id,
    equipeMembroId: p.equipe_membro_id,
    comissaoTipo: p.comissao_tipo,
    comissaoValor: p.comissao_valor != null ? Number(p.comissao_valor) : null,
    pixTipoChave: p.pix_tipo_chave,
    pixChave: p.pix_chave,
    titularNome: p.titular_nome,
    titularDocumento: p.titular_documento,
    observacao: p.observacao,
    indicacoes: indicacoes ?? 0,
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0B2447]">Editar parceiro</h1>
        <p className="text-sm text-slate-400 mt-1">
          Atualize as informações de <span className="font-semibold">{p.nome}</span>.
        </p>
      </div>
      <ParceiroForm gestorInicial={vinculo.gestor} marinheiroInicial={vinculo.marinheiro} comissaoPadrao={comissaoPadrao} parceiro={inicial} />
    </div>
  );
}
