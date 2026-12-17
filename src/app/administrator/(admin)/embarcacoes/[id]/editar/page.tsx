import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { ClipboardCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import EditarEmbarcacaoForm from '@/app/painel/(gestao)/embarcacoes/[id]/editar/_components/EditarEmbarcacaoForm';
import { dadosCancelamentoEmbarcacao } from '@/lib/cancelamento/server';

export default async function AdminEditarEmbarcacaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const { id } = await params;

  const [
    { data: emb },
    { data: imagens },
    { data: tipos },
    { data: estados },
    { data: comodidades },
    { data: comodidadesVinculadas },
    { data: equipamentosSeguranca },
    { data: equipamentosVinculados },
    { data: acessorios },
    { data: acessoriosVinculados },
    cancelamento,
  ] = await Promise.all([
    supabaseAdmin
      .from('embarcacao')
      .select('id, nome, descricao, owner_id, embarcacao_tipo_id, status, modalidade_capitao, capacidade, comprimento, comprimento_unidade, quartos, banheiros, tripulacao, municipio_id, latitude, longitude, cep, bairro, logradouro, logradouro_numero, complemento, regras')
      .eq('id', id)
      .single(),
    supabaseAdmin
      .from('embarcacao_imagens')
      .select('id, url_imagem, titulo, principal, ordem')
      .eq('embarcacao_id', id)
      .order('ordem'),
    supabaseAdmin.from('embarcacao_tipo').select('id, nome').order('nome'),
    supabaseAdmin.from('estados').select('id, uf, nome').order('nome'),
    supabaseAdmin.from('comodidade').select('id, nome').order('nome'),
    supabaseAdmin.from('embarcacao_comodidades').select('comodidade_id').eq('embarcacao_id', id),
    supabaseAdmin.from('equipamentos_seguranca').select('id, nome').order('nome'),
    supabaseAdmin.from('embarcacao_equipamentos_seguranca').select('equipamento_seguranca_id').eq('embarcacao_id', id),
    supabaseAdmin.from('acessorios').select('id, nome').order('nome'),
    supabaseAdmin.from('embarcacao_acessorios').select('acessorio_id').eq('embarcacao_id', id),
    dadosCancelamentoEmbarcacao(id),
  ]);

  if (!emb) notFound();

  const { data: gestor } = await supabaseAdmin
    .from('users')
    .select('name, email')
    .eq('id', emb.owner_id)
    .single();

  let estadoId: number | null = null;
  let municipios: { id: number; nome: string }[] = [];

  if (emb.municipio_id) {
    const { data: mun } = await supabaseAdmin
      .from('municipios')
      .select('id, estado_id')
      .eq('id', emb.municipio_id)
      .single();

    if (mun?.estado_id) {
      estadoId = mun.estado_id;
      const { data: muns } = await supabaseAdmin
        .from('municipios')
        .select('id, nome')
        .eq('estado_id', mun.estado_id)
        .order('nome');
      municipios = muns ?? [];
    }
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#0B2447]">Editar Embarcação</h1>
          <Link href={`/administrator/embarcacoes/${id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <ClipboardCheck className="h-4 w-4" /> Análise, status e histórico
          </Link>
        </div>
        {/* Edição do admin já nasce aprovada: não devolve o registro para análise. */}
        <p className="text-sm text-slate-400 mt-1">
          {gestor
            ? <>Gestor responsável: <span className="font-semibold text-slate-500">{gestor.name}</span> ({gestor.email})</>
            : 'Atualize os dados e as fotos da embarcação.'}
        </p>
      </div>

      <EditarEmbarcacaoForm
        usuarioId={user.id}
        embarcacao={{
          ...emb,
          estado_id: estadoId,
          embarcacao_imagens: imagens ?? [],
        }}
        tipos={tipos ?? []}
        estados={estados ?? []}
        municipiosIniciais={municipios}
        comodidades={comodidades ?? []}
        comodidadesIniciais={(comodidadesVinculadas ?? []).map(c => c.comodidade_id)}
        equipamentosSeguranca={equipamentosSeguranca ?? []}
        equipamentosSegurancaIniciais={(equipamentosVinculados ?? []).map(e => e.equipamento_seguranca_id)}
        acessorios={acessorios ?? []}
        acessoriosIniciais={(acessoriosVinculados ?? []).map(a => a.acessorio_id)}
        voltarHref="/administrator/embarcacoes"
        hrefDocumentacao={`/administrator/embarcacoes/${emb.id}#documentacao`}
        cancelamento={cancelamento}
      />
    </div>
  );
}
