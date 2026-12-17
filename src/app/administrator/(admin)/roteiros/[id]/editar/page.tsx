import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { ClipboardCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import EditarRoteiroForm from '@/app/painel/(gestao)/roteiros/[id]/editar/_components/EditarRoteiroForm';
import { dadosCancelamentoRoteiro } from '@/lib/cancelamento/server';
import { getTaxaEfetiva } from '@/lib/taxas';
import {
  getDisponibilidadeDiasRoteiro, getFechamentosEmbarcacao, getOcupacaoRoteiro, getPedidosPendentesRoteiro,
} from '@/lib/reservas';

export default async function AdminEditarRoteiroPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const { id } = await params;

  // O roteiro vem primeiro: embarcações e catálogo dos selects são do gestor dono.
  const { data: roteiro } = await supabaseAdmin
    .from('roteiro')
    .select('id, owner_id, embarcacao_id, nome, descricao, cortesias, duracao, duracao_horas, quantidade_pessoas, origem, destino, municipio_id, cep, bairro, logradouro, logradouro_numero, complemento, latitude, longitude, preco_base, preco_diaria_ativo, preco_diaria_valor, preco_diaria_minimo, disponibilidade_dias_semana, janela_reserva_meses, horario_saida')
    .eq('id', id)
    .single();

  if (!roteiro) notFound();

  const [
    { data: gestor },
    { data: imagens },
    { data: regras },
    { data: estados },
    { data: embarcacoes },
    { data: catalogo },
    { data: catalogoVinculado },
    { data: paradas },
  ] = await Promise.all([
    supabaseAdmin.from('users').select('name, email').eq('id', roteiro.owner_id).single(),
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
    supabaseAdmin
      .from('embarcacao')
      .select('id, nome, capacidade')
      .eq('owner_id', roteiro.owner_id)
      // Inativa não recebe roteiro; a já vinculada continua selecionável.
      .or(roteiro.embarcacao_id ? `status.neq.inativo,id.eq.${roteiro.embarcacao_id}` : 'status.neq.inativo')
      .order('nome'),
    supabaseAdmin
      .from('catalogo')
      .select('id, descricao, valor, tipo')
      .eq('owner_id', roteiro.owner_id)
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
  ]);

  // Calendário de preço e disponibilidade: taxa do gestor dono, exceções do
  // roteiro, barco fechado, reservas (do roteiro e dos outros roteiros do
  // barco) e pedidos pendentes.
  const [taxaPercent, disponibilidade, fechamentosBarco, ocupacao, pedidosPendentes, cancelamento] = await Promise.all([
    getTaxaEfetiva(roteiro.owner_id),
    getDisponibilidadeDiasRoteiro(roteiro.id),
    getFechamentosEmbarcacao(roteiro.embarcacao_id),
    getOcupacaoRoteiro({ roteiroId: roteiro.id, embarcacaoId: roteiro.embarcacao_id }),
    getPedidosPendentesRoteiro(roteiro.id),
    dadosCancelamentoRoteiro(roteiro.owner_id, roteiro.id),
  ]);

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
    <div className="p-8">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#0B2447]">Editar Roteiro</h1>
          <Link href={`/administrator/roteiros/${id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <ClipboardCheck className="h-4 w-4" /> Análise, status e histórico
          </Link>
        </div>
        {/* Edição do admin já nasce aprovada: não devolve o registro para análise. */}
        <p className="text-sm text-slate-400 mt-1">
          {gestor
            ? <>Gestor responsável: <span className="font-semibold text-slate-500">{gestor.name}</span> ({gestor.email})</>
            : 'Atualize os dados e fotos do roteiro de passeio.'}
        </p>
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
        embarcacoes={embarcacoes ?? []}
        catalogo={(catalogo ?? []) as { id: string; descricao: string; valor: number; tipo: 'produto' | 'servico' }[]}
        catalogoIniciais={(catalogoVinculado ?? []).map(c => ({
          catalogoId: c.catalogo_id,
          valorCustomizado: c.valor_customizado != null ? String(c.valor_customizado) : '',
        }))}
        disponibilidadeInicial={disponibilidade}
        fechamentosBarcoIniciais={fechamentosBarco}
        paradasIniciais={(paradas ?? []).map(p => p.nome)}
        voltarHref="/administrator/roteiros"
        taxaPercent={taxaPercent}
        ocupacaoInicial={ocupacao}
        pedidosPendentes={pedidosPendentes}
      />
    </div>
  );
}
