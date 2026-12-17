import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { listarTimeline, ultimaDecisaoAdmin } from '@/lib/publicacao/server';
import AvisoStatusPublicacao from '@/components/publicacao/AvisoStatusPublicacao';
import TimelinePublicacao from '@/components/publicacao/TimelinePublicacao';
import EditarRoteiroForm from './_components/EditarRoteiroForm';
import { dadosCancelamentoRoteiro } from '@/lib/cancelamento/server';
import { getTaxaEfetiva } from '@/lib/taxas';
import {
  getDisponibilidadeDiasRoteiro, getFechamentosEmbarcacao, getOcupacaoRoteiro, getPedidosPendentesRoteiro,
} from '@/lib/reservas';

export default async function EditarRoteiroPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/painel/login');

  const { id } = await params;

  const [
    { data: roteiro },
    { data: imagens },
    { data: regras },
    { data: estados },
    { data: embarcacoes },
    { data: catalogo },
    { data: catalogoVinculado },
    { data: paradas },
    { data: outrosRoteiros },
    timeline,
    ultimaDecisao,
    isAdmin,
  ] = await Promise.all([
    supabaseAdmin
      .from('roteiro')
      .select('id, embarcacao_id, nome, descricao, cortesias, duracao, duracao_horas, quantidade_pessoas, origem, destino, municipio_id, cep, bairro, logradouro, logradouro_numero, complemento, latitude, longitude, preco_base, preco_diaria_ativo, preco_diaria_valor, preco_diaria_minimo, disponibilidade_dias_semana, janela_reserva_meses, horario_saida, status, enviado_analise_em')
      .eq('id', id)
      .eq('owner_id', user.id)
      .single(),
    supabaseAdmin
      .from('roteiro_imagens')
      .select('id, url_imagem, titulo, principal, ordem')
      .eq('roteiro_id', id)
      .order('ordem'),
    supabaseAdmin
      .from('roteiro_preco_regra')
      .select('id, nome, valor, tipo, prioridade, ativo, dias_semana, periodo_mes_inicio, periodo_dia_inicio, periodo_mes_fim, periodo_dia_fim, data_inicio, data_fim')
      .eq('roteiro_id', id)
      .order('prioridade', { ascending: false }),
    supabaseAdmin.from('estados').select('id, uf, nome').order('nome'),
    // Embarcação inativa não recebe roteiro novo (a vinculada continua listada abaixo).
    supabaseAdmin
      .from('embarcacao')
      .select('id, nome, capacidade, status')
      .eq('owner_id', user.id)
      .order('nome'),
    supabaseAdmin
      .from('catalogo')
      .select('id, descricao, valor, tipo')
      .eq('owner_id', user.id)
      .order('tipo')
      .order('descricao'),
    supabaseAdmin
      .from('roteiro_catalogo')
      .select('catalogo_id, valor_customizado')
      .eq('roteiro_id', id),
    supabaseAdmin
      .from('roteiro_parada')
      .select('nome')
      .eq('roteiro_id', id)
      .order('ordem'),
    supabaseAdmin.from('roteiro').select('id, nome').eq('owner_id', user.id).neq('id', id).order('nome'),
    listarTimeline('roteiro', id, { incluirInterna: false }),
    ultimaDecisaoAdmin('roteiro', id),
    checkRoleInDb(user.id, ['admin']),
  ]);

  if (!roteiro) notFound();

  // Calendário de preço e disponibilidade: taxa do gestor dono, exceções do
  // roteiro, barco fechado, reservas (do roteiro e dos outros roteiros do
  // barco) e pedidos pendentes.
  const [taxaPercent, disponibilidade, fechamentosBarco, ocupacao, pedidosPendentes, cancelamento] = await Promise.all([
    getTaxaEfetiva(user.id),
    getDisponibilidadeDiasRoteiro(roteiro.id),
    getFechamentosEmbarcacao(roteiro.embarcacao_id),
    getOcupacaoRoteiro({ roteiroId: roteiro.id, embarcacaoId: roteiro.embarcacao_id }),
    getPedidosPendentesRoteiro(roteiro.id),
    dadosCancelamentoRoteiro(user.id, roteiro.id),
  ]);

  const embarcacoesSelecionaveis = (embarcacoes ?? [])
    .filter(e => e.status !== 'inativo' || e.id === roteiro.embarcacao_id)
    .map(({ id: embId, nome, capacidade }) => ({ id: embId, nome, capacidade }));

  let estadoId: number | null = null;
  let municipios: { id: number; nome: string }[] = [];

  if (roteiro.municipio_id) {
    const { data: mun } = await supabaseAdmin
      .from('municipios')
      .select('id, estado_id')
      .eq('id', roteiro.municipio_id)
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
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0B2447]">Editar Roteiro</h1>
        <p className="text-sm text-slate-400 mt-1">
          Navegue pelas etapas e salve as alterações a qualquer momento.
        </p>
      </div>

      <div className="max-w-4xl">
        <AvisoStatusPublicacao
          ehAdmin={isAdmin}
          entidade="roteiro" id={roteiro.id} nome={roteiro.nome} status={roteiro.status}
          enviadoAnaliseEm={roteiro.enviado_analise_em} ultimaDecisao={ultimaDecisao}
        />
      </div>

      <EditarRoteiroForm
        usuarioId={user.id}
        cancelamento={cancelamento}
        roteiro={{
          ...roteiro,
          estado_id: estadoId,
          roteiro_imagens: imagens ?? [],
          roteiro_preco_regra: (regras ?? []) as {
            id: string; nome: string; valor: number; tipo: string;
            prioridade: number; ativo: boolean;
            dias_semana: number[] | null;
            periodo_mes_inicio: number | null; periodo_dia_inicio: number | null;
            periodo_mes_fim: number | null; periodo_dia_fim: number | null;
            data_inicio: string | null; data_fim: string | null;
          }[],
        }}
        estados={estados ?? []}
        municipiosIniciais={municipios}
        embarcacoes={embarcacoesSelecionaveis}
        catalogo={(catalogo ?? []) as { id: string; descricao: string; valor: number; tipo: 'produto' | 'servico' }[]}
        catalogoIniciais={(catalogoVinculado ?? []).map(c => ({
          catalogoId: c.catalogo_id,
          valorCustomizado: c.valor_customizado != null ? String(c.valor_customizado) : '',
        }))}
        disponibilidadeInicial={disponibilidade}
        fechamentosBarcoIniciais={fechamentosBarco}
        paradasIniciais={(paradas ?? []).map(p => p.nome)}
        avisarNovaAnalise={roteiro.status === 'ativo' && !isAdmin}
        taxaPercent={taxaPercent}
        ocupacaoInicial={ocupacao}
        pedidosPendentes={pedidosPendentes}
        roteirosParaCopiar={outrosRoteiros ?? []}
      />

      <div className="mt-6 max-w-4xl">
        <TimelinePublicacao eventos={timeline} />
      </div>
    </div>
  );
}
