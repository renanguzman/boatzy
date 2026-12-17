import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { politicaPublicaDoRoteiro } from '@/lib/cancelamento/server';
import type { Idioma } from '@/i18n/config';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import EventoAnalytics from '@/components/analytics/EventoAnalytics';
import RoteiroDetalheView, { type RoteiroDetalheDados } from './_components/RoteiroDetalheView';
import type { AvaliacaoPublica } from '@/components/avaliacoes/AvaliacoesSection';
import { supabaseAdmin } from '@/lib/supabase';
import { createClient } from '@/lib/supabase/server';
import { getCalendarioRoteiro, somarDiasISO } from '@/lib/reservas';
import { getTaxaEfetiva } from '@/lib/taxas';
import { getDescontoPixPercentual } from '@/lib/financeiro/config';
import { getOperadorPublico } from '@/lib/operador';
import OperadorSecaoSite from '@/components/operador/OperadorSecaoSite';
import { dataMaximaReservaISO, hojeISO } from '@/lib/datas';
import { DIAS_APOS_JANELA, diasParaCliente, type CalendarioCliente } from '@/lib/disponibilidade';
import { escolherDiaDoPreco } from '@/lib/precos-roteiro';
import type { ReservaModalidadePreco } from '@/types/supabase';
import JsonLd from '@/components/seo/JsonLd';
import { metadadosPagina, resumirTexto } from '@/lib/seo';
import { schemaBreadcrumb, schemaRoteiro } from '@/lib/seo-schema';

type RoteiroDetalhe = RoteiroDetalheDados & {
  owner_id: string;
  embarcacao_id: string | null;
  janela_reserva_meses: number;
  /** Modelo do "a partir de" anunciado no card. */
  preco_minimo_modelo: ReservaModalidadePreco | null;
  /** "A partir de" com a taxa — o preço do JSON-LD (o mesmo do card). */
  preco_minimo_cliente: number | null;
};

type RoteiroMeta = {
  id: string;
  nome: string;
  descricao: string | null;
  municipios: { nome: string; estados: { uf: string } | null } | null;
  roteiro_imagens: { url_imagem: string; principal: boolean; ordem: number | null }[];
  embarcacao: { embarcacao_tipo: { nome: string } | null } | null;
};

/** Dados do título/descrição/imagem de compartilhamento (SPEC §123.5). */
const getRoteiroMeta = cache(async (id: string): Promise<RoteiroMeta | null> => {
  const { data } = await supabaseAdmin
    .from('roteiro')
    .select('id, nome, descricao, municipios ( nome, estados ( uf ) ), roteiro_imagens ( url_imagem, principal, ordem ), embarcacao ( embarcacao_tipo ( nome ) )')
    .eq('id', id)
    .eq('ativo', true)
    .maybeSingle();
  return (data as unknown as RoteiroMeta | null) ?? null;
});

/** "Lancha" → "lancha" no meio da frase (em inglês o tipo fica como está). */
function tipoNaFrase(tipo: string | null | undefined, locale: string): string {
  const nome = tipo?.trim() || 'Lancha';
  return locale === 'en-US' ? nome : nome.toLowerCase();
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const roteiro = await getRoteiroMeta(id);
  if (!roteiro) return { robots: { index: false } };

  const [t, locale] = await Promise.all([getTranslations('SeoPaginas.roteiro'), getLocale()]);
  const tipo = tipoNaFrase(roteiro.embarcacao?.embarcacao_tipo?.nome, locale);
  const cidade = roteiro.municipios?.nome;
  const texto = resumirTexto(roteiro.descricao, 120);
  const imagem = [...roteiro.roteiro_imagens].sort(
    (a, b) => Number(b.principal) - Number(a.principal) || (a.ordem ?? 0) - (b.ordem ?? 0),
  )[0];

  return metadadosPagina({
    titulo: cidade ? t('titulo', { nome: roteiro.nome, tipo, cidade }) : t('tituloSemLocal', { nome: roteiro.nome, tipo }),
    descricao: cidade
      ? texto
        ? t('descricao', { tipo, cidade, texto })
        : t('descricaoPadrao', { tipo, cidade })
      : texto || roteiro.nome,
    caminho: `/roteiros/${roteiro.id}`,
    imagem: imagem ? { url: imagem.url_imagem, alt: roteiro.nome } : null,
  });
}


export default async function RoteiroDetalhePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ data?: string; flex?: string; pessoas?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const { data, error } = await supabaseAdmin
    .from('roteiro')
    .select(`
      id, owner_id, embarcacao_id, nome, descricao, cortesias, origem, destino, duracao, duracao_horas, quantidade_pessoas, preco_base,
      preco_diaria_ativo, preco_diaria_valor, preco_diaria_minimo, preco_minimo_modelo, preco_minimo_cliente,
      disponibilidade_dias_semana, janela_reserva_meses, horario_saida,
      latitude, longitude, cep, bairro, logradouro, logradouro_numero, complemento,
      municipios ( nome, estados ( uf, nome ) ),
      roteiro_imagens ( id, url_imagem, titulo, principal, ordem ),
      roteiro_parada ( nome ),
      embarcacao ( id, nome, capacidade, comprimento, comprimento_unidade, quartos, banheiros, tripulacao, modalidade_capitao, regras,
        embarcacao_tipo ( nome ),
        embarcacao_comodidades ( comodidade ( nome ) ),
        embarcacao_equipamentos_seguranca ( equipamentos_seguranca ( nome ) ),
        embarcacao_acessorios ( acessorios ( nome ) ),
        embarcacao_imagens ( id, url_imagem, titulo, principal, ordem )
      ),
      roteiro_catalogo (
        id, valor_customizado,
        catalogo ( id, descricao, valor, tipo )
      )
    `)
    .eq('id', id)
    .eq('ativo', true)
    .order('ordem', { referencedTable: 'roteiro_parada' })
    .single();

  if (error || !data) notFound();

  const roteiro = data as unknown as RoteiroDetalhe;

  // Calendário do roteiro — o mesmo que o gestor configura no painel, pela
  // função SQL única (`roteiro_calendario`): disponibilidade (dias de operação,
  // dias/barco fechados, reservas de qualquer roteiro do barco, janela) e preço
  // de cada dia, com o total que o cliente paga (taxa do gestor dono). Carrega
  // um mês além da janela para os dias seguintes de uma reserva Por Diária.
  const hoje = hojeISO();
  const dataMaxima = dataMaximaReservaISO(roteiro.janela_reserva_meses, hoje);
  const [linhasCalendario, taxaPercent, operador, descontoPixPercentual, politicaCancelamento] = await Promise.all([
    getCalendarioRoteiro(roteiro.id, hoje, somarDiasISO(dataMaxima, DIAS_APOS_JANELA)),
    getTaxaEfetiva(roteiro.owner_id),
    // Perfil do operador: só a versão aprovada (SPEC §99); sem ela, a seção não aparece.
    getOperadorPublico(roteiro.owner_id),
    // Desconto no Pix (SPEC §124): selo no card de reserva.
    getDescontoPixPercentual(),
    // Política de cancelamento no idioma do visitante (SPEC §125.6).
    getLocale().then((idioma) => politicaPublicaDoRoteiro(roteiro.id, idioma as Idioma)),
  ]);
  const calendario: CalendarioCliente = {
    dias: diasParaCliente(linhasCalendario, taxaPercent),
    dataMaxima,
    taxaPercent,
  };

  // Abre no mesmo dia e modelo que o card anunciou, para o cabeçalho mostrar o
  // mesmo valor. Com data (± flex): a regra de `roteiro_preco_exibicao` sobre
  // este calendário. Sem data: o modelo do "a partir de" (`preco_minimo_modelo`).
  const flex = sp.flex ? Math.max(0, parseInt(sp.flex) || 0) : 0;
  const diariaAtiva = roteiro.preco_diaria_ativo && roteiro.preco_diaria_valor != null;
  const escolha = sp.data
    ? escolherDiaDoPreco({
        dias: calendario.dias,
        data: sp.data,
        flex,
        temModeloRoteiro: roteiro.preco_base != null,
        diaria: diariaAtiva ? roteiro.preco_diaria_valor : null,
      })
    : null;
  const modalidadeInicial: 'roteiro' | 'diaria' =
    escolha?.modelo
    ?? ((roteiro.preco_minimo_modelo === 'diaria' && diariaAtiva) || roteiro.preco_base == null ? 'diaria' : 'roteiro');

  // Avaliações de reservas concluídas deste roteiro (mais recentes primeiro).
  const { data: avaliacoesData } = await supabaseAdmin
    .from('avaliacao')
    .select('id, nota, comentario, created_at, cliente:users!avaliacao_cliente_id_fkey ( name, avatar_url )')
    .eq('roteiro_id', id)
    .eq('status', 'aprovada')
    .order('created_at', { ascending: false });
  const avaliacoes = (avaliacoesData ?? []) as unknown as AvaliacaoPublica[];

  // Estado inicial do favorito (false quando deslogado).
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let isFavorito = false;
  if (user) {
    const { data: fav } = await supabaseAdmin
      .from('favorito')
      .select('id')
      .eq('user_id', user.id)
      .eq('roteiro_id', id)
      .maybeSingle();
    isFavorito = fav != null;
  }
  // Dono vendo o próprio roteiro: sem CTA de chat (não conversa consigo mesmo).
  const ehDono = user?.id === roteiro.owner_id;

  // Dados estruturados (SPEC §123.3): preço "a partir de", nota e avaliações visíveis na página.
  const tTrilha = await getTranslations('PasseioDeLancha');
  const notaMedia = avaliacoes.length > 0 ? avaliacoes.reduce((s, a) => s + Number(a.nota), 0) / avaliacoes.length : 0;
  const imagensSeo = [...(roteiro.roteiro_imagens ?? []), ...(roteiro.embarcacao?.embarcacao_imagens ?? [])]
    .sort((a, b) => Number(b.principal) - Number(a.principal) || (a.ordem ?? 0) - (b.ordem ?? 0))
    .map((i) => i.url_imagem);
  const regiaoTrilha = roteiro.municipios?.nome === 'Florianópolis' ? 'florianopolis' : 'santa-catarina';
  const jsonLd = [
    schemaRoteiro({
      id: roteiro.id,
      nome: roteiro.nome,
      descricao: roteiro.descricao,
      imagens: imagensSeo,
      municipio: roteiro.municipios?.nome ?? null,
      uf: roteiro.municipios?.estados?.uf ?? null,
      tipoEmbarcacao: roteiro.embarcacao?.embarcacao_tipo?.nome ?? null,
      embarcacao: roteiro.embarcacao?.nome ?? null,
      duracaoHoras: roteiro.duracao_horas ?? null,
      capacidade: roteiro.quantidade_pessoas ?? null,
      precoMinimo: roteiro.preco_minimo_cliente,
      avaliacaoMedia: notaMedia,
      avaliacaoTotal: avaliacoes.length,
      avaliacoes: avaliacoes.map((a) => ({
        nota: Number(a.nota),
        comentario: a.comentario,
        autor: a.cliente?.name ?? null,
        data: a.created_at,
      })),
    }),
    schemaBreadcrumb([
      { nome: tTrilha('comum.inicio'), caminho: '/' },
      { nome: tTrilha(`${regiaoTrilha}.titulo`), caminho: `/passeio-de-lancha/${regiaoTrilha}` },
      { nome: roteiro.nome, caminho: `/roteiros/${roteiro.id}` },
    ]),
  ];

  return (
    <div className="min-h-screen bg-white">
      <JsonLd dados={jsonLd} />
      <Header />
      {/* GA4: visualização do roteiro (funil de reserva — SPEC §65) */}
      <EventoAnalytics
        evento="view_item"
        chave={roteiro.id}
        params={{
          currency: 'BRL',
          value: roteiro.preco_base ?? undefined,
          items: [{
            item_id: roteiro.id,
            item_name: roteiro.nome,
            item_category: 'roteiro',
            item_category2: roteiro.municipios?.nome,
            item_brand: roteiro.embarcacao?.nome,
            price: roteiro.preco_base ?? undefined,
          }],
        }}
      />
      <RoteiroDetalheView
        roteiro={roteiro}
        avaliacoes={avaliacoes}
        ehDono={ehDono}
        isFavorito={isFavorito}
        calendario={calendario}
        initialData={escolha?.data ?? sp.data}
        initialFlex={flex || undefined}
        initialModalidade={modalidadeInicial}
        initialPessoas={sp.pessoas ? parseInt(sp.pessoas) : undefined}
        descontoPixPercentual={descontoPixPercentual}
        politicaCancelamento={politicaCancelamento}
        operadorSecao={operador ? (
          <div className="mt-10 lg:mt-14">
            <OperadorSecaoSite operador={operador} ehDono={ehDono} roteiro={{ id: roteiro.id, nome: roteiro.nome }} />
          </div>
        ) : undefined}
      />
      <Footer />
    </div>
  );
}
