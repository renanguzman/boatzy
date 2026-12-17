import type { EtapaDef } from '@/components/painel/etapas/IndicadorEtapas';
import type { ItemRevisao } from '@/components/painel/etapas/RevisaoChecklist';
import type { GaleriaItem } from '@/components/painel/GaleriaImagensEditor';
import type { RoteiroCardData } from '@/app/buscar/_components/RoteiroCard';
import type { ReservaModalidadePreco } from '@/types/supabase';
import { duracaoParaHoras, duracaoTexto, type DuracaoUnidade } from '@/lib/duracao';
import { FOTOS_RECOMENDADAS } from '@/lib/upload';
import { decomporPreco } from '@/lib/precos-calendario';
import { calendarioPreview, type AgendaPreview } from '@/components/preview/montar';

/**
 * Etapas do cadastro/edição de roteiro (`NovoRoteiroForm` e
 * `EditarRoteiroForm`) — mesma sequência lógica da embarcação.
 */
export const ETAPAS_ROTEIRO: EtapaDef[] = [
  { id: 'informacoes',     label: 'Informações',     desc: 'Nome, duração e itinerário' },
  { id: 'localizacao',     label: 'Localização',     desc: 'Ponto de partida' },
  { id: 'fotos',           label: 'Fotos',           desc: 'Galeria e títulos' },
  { id: 'preco',           label: 'Preço e disponibilidade', desc: 'Preços, dias e calendário' },
  { id: 'adicionais',      label: 'Adicionais',      desc: 'Produtos e serviços' },
  { id: 'cancelamento',    label: 'Cancelamento',    desc: 'Política de cancelamento' },
  { id: 'revisao',         label: 'Revisão',         desc: 'Conferir e salvar' },
];

export const ETAPA_ROT = {
  informacoes: 0, localizacao: 1, fotos: 2, preco: 3, adicionais: 4, cancelamento: 5, revisao: 6,
} as const;

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Checklist da etapa Revisão + dados do card de busca, a partir do estado do form. */
export function revisaoRoteiro(args: {
  form: {
    nome: string; descricao: string; embarcacao_id: string;
    duracao_valor: string; duracao_unidade: DuracaoUnidade; quantidade_pessoas: string;
    horario_saida: string;
    origem: string; destino: string;
    preco_base: string;
    preco_diaria_ativo: boolean; preco_diaria_valor: string;
    estado_id: string; municipio_id: string; latitude: string; longitude: string;
  };
  embarcacoes: { id: string; nome: string }[];
  estados: { id: number; uf: string }[];
  municipios: { id: number; nome: string }[];
  paradas: { nome: string }[];
  imagens: GaleriaItem[];
  /**
   * Preço e disponibilidade ainda não salvos (mesma agenda da prévia da página):
   * dias de operação, janela, dias fechados/abertos, regras de preço e taxa.
   */
  agenda: AgendaPreview;
  totalAdicionais: number;
  /** Etapa Cancelamento: resumo da política (ausente = sem políticas cadastradas). */
  politica?: { resumo: string; aviso: string | null } | null;
  ir: (etapa: number) => void;
}): { itens: ItemRevisao[]; card: RoteiroCardData } {
  const { form, ir } = args;
  const duracao = duracaoTexto(duracaoParaHoras(form.duracao_valor, form.duracao_unidade));
  const embarcacao = args.embarcacoes.find(e => e.id === form.embarcacao_id)?.nome ?? null;
  const municipio = args.municipios.find(m => String(m.id) === form.municipio_id)?.nome ?? null;
  const uf = args.estados.find(e => String(e.id) === form.estado_id)?.uf ?? null;
  const localidade = municipio ? (uf ? `${municipio}, ${uf}` : municipio) : null;
  const temMapa = !!form.latitude && !!form.longitude;
  const nFotos = args.imagens.length;
  const nParadas = args.paradas.filter(p => p.nome.trim()).length;

  const precoBase = form.preco_base ? Number(form.preco_base) : null;
  const diaria = form.preco_diaria_ativo && form.preco_diaria_valor ? Number(form.preco_diaria_valor) : null;
  const modelos = [
    precoBase != null && `Passeio ${brl(precoBase)}`,
    diaria != null && `Diária ${brl(diaria)}`,
  ].filter(Boolean) as string[];

  // Prévia do "A partir de" do card como o site vai mostrar (já com a taxa):
  // mesma regra do banco (`calcular_preco_minimo_roteiro` + `preco_minimo_cliente`)
  // sobre o calendário ainda não salvo — menor total entre os dias disponíveis
  // no modelo Roteiro, ou a diária com a taxa. Desempate: roteiro > diária.
  const totaisRoteiro = precoBase != null
    ? calendarioPreview(precoBase, args.agenda).dias.flatMap(d => (d.status === 'disponivel' && d.total != null ? [d.total] : []))
    : [];
  const candidatosPreco: { valor: number; modelo: ReservaModalidadePreco }[] = [
    ...(totaisRoteiro.length > 0 ? [{ valor: Math.min(...totaisRoteiro), modelo: 'roteiro' as const }] : []),
    ...(diaria != null ? [{ valor: decomporPreco(diaria, args.agenda.taxaPercent).clientePaga, modelo: 'diaria' as const }] : []),
  ];
  const precoMinimo = candidatosPreco.length > 0
    ? candidatosPreco.reduce((a, b) => (a.valor <= b.valor ? a : b))
    : null;

  const faltaObrigatorio = !form.nome.trim() || !form.descricao.trim() || !form.horario_saida;

  const itens: ItemRevisao[] = [
    {
      label: 'Informações gerais',
      status: faltaObrigatorio ? 'erro' : !duracao ? 'aviso' : 'ok',
      resumo: faltaObrigatorio
        ? 'Nome, descrição e horário de saída do roteiro são obrigatórios.'
        : [
            form.nome.trim(),
            `saída às ${form.horario_saida}`,
            duracao ?? 'Duração não informada',
            form.quantidade_pessoas ? plural(Number(form.quantidade_pessoas), 'pessoa', 'pessoas') : null,
            embarcacao,
            nParadas ? plural(nParadas, 'parada', 'paradas') : null,
          ].filter(Boolean).join(' · '),
      onEditar: () => ir(ETAPA_ROT.informacoes),
    },
    {
      label: 'Localização de partida',
      status: localidade && temMapa ? 'ok' : 'aviso',
      resumo: localidade
        ? localidade + (temMapa ? '' : ' — marque o ponto no mapa')
        : 'Informe o município e o ponto de partida no mapa.',
      onEditar: () => ir(ETAPA_ROT.localizacao),
    },
    {
      label: 'Fotos',
      status: nFotos === 0 ? 'erro' : nFotos >= FOTOS_RECOMENDADAS ? 'ok' : 'aviso',
      resumo: nFotos === 0
        ? 'Nenhuma foto — envie pelo menos 1 (obrigatório para salvar).'
        : nFotos < FOTOS_RECOMENDADAS
          ? `${plural(nFotos, 'foto', 'fotos')} — recomendamos pelo menos ${FOTOS_RECOMENDADAS}.`
          : plural(nFotos, 'foto', 'fotos'),
      onEditar: () => ir(ETAPA_ROT.fotos),
    },
    {
      label: 'Preço',
      status: modelos.length > 0 ? 'ok' : 'aviso',
      resumo: modelos.length > 0 ? modelos.join(' · ') : 'Nenhum preço informado — o site mostrará "Consulte o preço".',
      onEditar: () => ir(ETAPA_ROT.preco),
    },
    {
      label: 'Disponibilidade',
      status: 'ok',
      resumo: [
        args.agenda.diasOperacao.length === 0 || args.agenda.diasOperacao.length === 7
          ? 'Todos os dias'
          : [...args.agenda.diasOperacao].sort().map(d => DIAS[d]).join(', '),
        `reservas para os próximos ${args.agenda.janelaMeses === 12 ? '12 meses (1 ano)' : `${args.agenda.janelaMeses} meses`}`,
        ...(() => {
          const fechados = Object.values(args.agenda.diasRoteiro).filter(v => v === false).length;
          const abertos = Object.values(args.agenda.diasRoteiro).filter(v => v === true).length;
          return [
            fechados > 0 ? plural(fechados, 'dia fechado', 'dias fechados') : null,
            abertos > 0 ? plural(abertos, 'dia aberto fora da operação', 'dias abertos fora da operação') : null,
          ].filter((x): x is string => x != null);
        })(),
      ].join(' · '),
      onEditar: () => ir(ETAPA_ROT.preco),
    },
    {
      label: 'Adicionais',
      status: 'ok',
      resumo: args.totalAdicionais > 0
        ? plural(args.totalAdicionais, 'item do catálogo', 'itens do catálogo')
        : 'Nenhum adicional — opcional.',
      onEditar: () => ir(ETAPA_ROT.adicionais),
    },
    ...(args.politica ? [{
      label: 'Política de cancelamento',
      status: args.politica.aviso ? 'erro' as const : 'ok' as const,
      resumo: args.politica.aviso ? `${args.politica.resumo} — ${args.politica.aviso}` : args.politica.resumo,
      onEditar: () => ir(ETAPA_ROT.cancelamento),
    }] : []),
  ];

  const card: RoteiroCardData = {
    id: 'preview',
    nome: form.nome.trim() || 'Nome do roteiro',
    descricao: form.descricao.trim(),
    quantidade_pessoas: form.quantidade_pessoas ? Number(form.quantidade_pessoas) : null,
    preco_minimo_cliente: precoMinimo?.valor ?? null,
    preco_minimo_modelo: precoMinimo?.modelo ?? null,
    duracao,
    municipios: municipio ? { nome: municipio, estados: uf ? { uf } : null } : null,
    roteiro_imagens: args.imagens.map(i => ({ url_imagem: i.url, principal: i.principal })),
    embarcacao: null,
  };

  return { itens, card };
}
