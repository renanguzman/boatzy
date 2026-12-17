import 'server-only';

import { cache } from 'react';
import { headers } from 'next/headers';
import { isIP } from 'node:net';
import { supabaseAdmin } from '@/lib/supabase';
import type { Json } from '@/types/supabase';
import { comprimentoEmPes, formatarComprimento } from '@/lib/comprimento';
import type { DadosConferencia } from '@/components/administrator/ConferenciaComprimentoCard';
import type { DadosCancelamentoForm, DadosCancelamentoRoteiro } from '@/components/painel/cancelamento/SeletorPolitica';
import type { Idioma } from '@/i18n/config';
import { hojeISO } from '@/lib/datas';
import { descricaoRegra, nomePolitica } from './descricao';
import { montarPoliticaPublica, type PoliticaPasseioPublica, type PoliticaReservaPublica } from './publico';
import {
  calcularArrependimentoAte,
  calcularPrazos,
  faixasDeJson,
  inicioDoPasseio,
  politicaDePicoDoPasseio,
  resolverPoliticaEfetiva,
  situacaoRequisito,
  type ConfigPoliticaPasseio,
  type EmbarcacaoPolitica,
  type PeriodoPico,
  type Politica,
  type PoliticaEfetiva,
  type PrazosPolitica,
} from './regras';

/**
 * Leitura das políticas de cancelamento e da política congelada na reserva (SPEC §125).
 * Sem a migration 20261217 aplicada, as leituras devolvem vazio/null e o restante do sistema
 * segue como antes (a reserva só grava a política quando há uma para gravar).
 */

const SELECT_POLITICA = `
  id, codigo, nome, nome_en, nome_es, ordem, ativa, padrao, comprimento_minimo_pes, liberada_em_pico,
  versao:politica_cancelamento_versao!politica_versao_vigente_fkey (
    id, numero, nome, faixas, arrependimento_horas, arrependimento_antecedencia_horas, permite_credito,
    descricao_regra, descricao_usuario, descricao_usuario_en, descricao_usuario_es, publicada_em
  )`;

type LinhaVersao = {
  id: string; numero: number; nome: string; faixas: Json;
  arrependimento_horas: number; arrependimento_antecedencia_horas: number; permite_credito: boolean | null;
  descricao_regra: string; descricao_usuario: string; descricao_usuario_en: string | null;
  descricao_usuario_es: string | null; publicada_em: string;
};

type LinhaPolitica = Omit<Politica, 'versao' | 'comprimento_minimo_pes'> & {
  comprimento_minimo_pes: number | string | null;
  versao: LinhaVersao | LinhaVersao[] | null;
};

export function politicaDeLinha(l: LinhaPolitica): Politica {
  const v = Array.isArray(l.versao) ? l.versao[0] ?? null : l.versao;
  return {
    id: l.id,
    codigo: l.codigo,
    nome: l.nome,
    nome_en: l.nome_en,
    nome_es: l.nome_es,
    ordem: l.ordem,
    ativa: l.ativa,
    padrao: l.padrao,
    comprimento_minimo_pes: l.comprimento_minimo_pes == null ? null : Number(l.comprimento_minimo_pes),
    liberada_em_pico: l.liberada_em_pico,
    versao: v ? {
      id: v.id,
      numero: v.numero,
      nome: v.nome,
      faixas: faixasDeJson(v.faixas),
      arrependimento_horas: v.arrependimento_horas,
      arrependimento_antecedencia_horas: v.arrependimento_antecedencia_horas,
      permite_credito: v.permite_credito,
      descricao_regra: v.descricao_regra,
      descricao_usuario: v.descricao_usuario,
      descricao_usuario_en: v.descricao_usuario_en,
      descricao_usuario_es: v.descricao_usuario_es,
      publicada_em: v.publicada_em,
    } : null,
  };
}

/** Todas as políticas (ativas e inativas), na ordem de exibição. Uma leitura por requisição. */
export const carregarPoliticas = cache(async (): Promise<Politica[]> => {
  const { data, error } = await supabaseAdmin
    .from('politica_cancelamento')
    .select(SELECT_POLITICA)
    .order('ordem')
    .order('nome');
  if (error) {
    console.error('[cancelamento] falha ao carregar políticas:', error.message);
    return [];
  }
  return ((data ?? []) as unknown as LinhaPolitica[]).map(politicaDeLinha);
});

/** Períodos de pico ativos (calendário do admin). */
export const carregarPeriodosPico = cache(async (): Promise<PeriodoPico[]> => {
  const { data, error } = await supabaseAdmin
    .from('periodo_pico')
    .select('id, nome, data_inicio, data_fim, ativo')
    .eq('ativo', true)
    .order('data_inicio');
  if (error) {
    console.error('[cancelamento] falha ao carregar o calendário de pico:', error.message);
    return [];
  }
  return data ?? [];
});

type RoteiroPolitica = ConfigPoliticaPasseio & {
  horario_saida: string | null;
  embarcacao: EmbarcacaoPolitica | null;
};

async function configDoRoteiro(roteiroId: string): Promise<RoteiroPolitica | null> {
  const { data, error } = await supabaseAdmin
    .from('roteiro')
    .select(`
      politica_cancelamento_id, politica_pico_id, horario_saida,
      embarcacao ( politica_cancelamento_id, politica_pico_id, comprimento, comprimento_unidade, comprimento_conferido_em )
    `)
    .eq('id', roteiroId)
    .maybeSingle();
  if (error) {
    console.error('[cancelamento] falha ao ler a política do passeio:', error.message);
    return null;
  }
  return (data as unknown as RoteiroPolitica | null) ?? null;
}

/** Política que vale para o passeio na data (com o horário de saída, para os prazos). */
export async function politicaEfetivaDoRoteiro(
  roteiroId: string,
  dataISO: string,
): Promise<{ efetiva: PoliticaEfetiva; horarioSaida: string | null } | null> {
  const [config, politicas, periodos] = await Promise.all([
    configDoRoteiro(roteiroId), carregarPoliticas(), carregarPeriodosPico(),
  ]);
  if (!config || politicas.length === 0) return null;
  const efetiva = resolverPoliticaEfetiva({
    passeio: config, embarcacao: config.embarcacao, politicas, periodos, dataISO,
  });
  return efetiva ? { efetiva, horarioSaida: config.horario_saida } : null;
}

/** Versão vigente do texto jurídico da política (Termos → `politica_cancelamento`), se publicada. */
export async function termoPoliticaVigenteId(): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from('termos_uso_plataforma')
    .select('id')
    .eq('identificador', 'politica_cancelamento')
    .eq('status', 'publicado')
    .maybeSingle();
  return data?.id ?? null;
}

/** Colunas da reserva com a política congelada na solicitação (item 6 do plano). */
export type SnapshotPoliticaReserva = {
  politica_versao_id: string;
  politica_prazos: Json;
  inicio_passeio_em: string;
  periodo_pico_nome: string | null;
  politica_termo_id: string | null;
};

/**
 * Política que a reserva vai guardar: versão aplicada, faixas com as datas-limite já calculadas a
 * partir do início do passeio (data + horário de saída, Brasília), período de pico e versão do
 * texto jurídico. null quando não há política (migration não aplicada) — a reserva segue sem ela.
 */
export async function snapshotPoliticaReserva(roteiroId: string, dataISO: string): Promise<SnapshotPoliticaReserva | null> {
  const [r, termoId] = await Promise.all([politicaEfetivaDoRoteiro(roteiroId, dataISO), termoPoliticaVigenteId()]);
  if (!r) return null;
  const inicio = inicioDoPasseio(dataISO, r.horarioSaida);
  const prazos = calcularPrazos(inicio, r.efetiva.politica.versao);
  return {
    politica_versao_id: r.efetiva.politica.versao.id,
    politica_prazos: prazos as unknown as Json,
    inicio_passeio_em: inicio.toISOString(),
    periodo_pico_nome: r.efetiva.pico?.nome ?? null,
    politica_termo_id: termoId,
  };
}

/**
 * Prova do aceite da política na solicitação (D14): quando, de qual IP e navegador. A versão
 * aceita é a `politica_versao_id` do snapshot — conferida com a que a tela mostrou.
 */
export async function evidenciasAceitePolitica(): Promise<{
  politica_aceita_em: string;
  politica_aceite_ip: string | null;
  politica_aceite_user_agent: string | null;
}> {
  const h = await headers();
  const candidato = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip')?.trim() || null;
  return {
    politica_aceita_em: new Date().toISOString(),
    politica_aceite_ip: candidato && isIP(candidato) ? candidato : null,
    politica_aceite_user_agent: h.get('user-agent')?.slice(0, 1000) ?? null,
  };
}

/** `reserva.politica_prazos` lido do banco (ou null se a reserva não tem política). */
export function prazosDeJson(json: unknown): PrazosPolitica | null {
  if (!json || typeof json !== 'object') return null;
  const j = json as Record<string, unknown>;
  if (!Array.isArray(j.faixas)) return null;
  const arr = (j.arrependimento ?? {}) as Record<string, unknown>;
  return {
    faixas: (j.faixas as Record<string, unknown>[]).map((f) => ({
      antecedencia_horas: Number(f.antecedencia_horas),
      percentual: Number(f.percentual),
      ate: typeof f.ate === 'string' ? f.ate : null,
    })),
    arrependimento: { horas: Number(arr.horas ?? 0), antecedencia_horas: Number(arr.antecedencia_horas ?? 0) },
    permite_credito: typeof j.permite_credito === 'boolean' ? j.permite_credito : null,
  };
}

/**
 * Pagamento confirmado: grava até quando vale o arrependimento (100% em até 24h após o pagamento,
 * se faltar a antecedência mínima da política). Reserva sem política congelada: nada a gravar.
 * Nunca lança — falha só é logada.
 */
export async function gravarArrependimento(reservaId: string, pagoEm: Date): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from('reserva')
      .select('politica_prazos, inicio_passeio_em')
      .eq('id', reservaId)
      .maybeSingle();
    const prazos = prazosDeJson(data?.politica_prazos);
    if (!data?.inicio_passeio_em || !prazos) return;
    const ate = calcularArrependimentoAte(pagoEm, new Date(data.inicio_passeio_em), prazos.arrependimento);
    const { error } = await supabaseAdmin
      .from('reserva')
      .update({ arrependimento_ate: ate?.toISOString() ?? null })
      .eq('id', reservaId);
    if (error) console.error('[cancelamento] falha ao gravar o arrependimento', reservaId, error.message);
  } catch (err) {
    console.error('[cancelamento] falha ao gravar o arrependimento', reservaId, err);
  }
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export type UsoPolitica = { embarcacoes: number; passeios: number; pico: number; pedidos: number };

/** Quantas embarcações/passeios usam cada política (principal, de pico e pedidos de conferência). */
export async function usoDasPoliticas(): Promise<Record<string, UsoPolitica>> {
  const [{ data: embs }, { data: rots }] = await Promise.all([
    supabaseAdmin.from('embarcacao').select('politica_cancelamento_id, politica_pico_id, politica_solicitada_id'),
    supabaseAdmin.from('roteiro').select('politica_cancelamento_id, politica_pico_id').not('politica_cancelamento_id', 'is', null),
  ]);
  const uso: Record<string, UsoPolitica> = {};
  const de = (id: string) => (uso[id] ??= { embarcacoes: 0, passeios: 0, pico: 0, pedidos: 0 });
  for (const e of embs ?? []) {
    if (e.politica_cancelamento_id) de(e.politica_cancelamento_id).embarcacoes++;
    if (e.politica_pico_id) de(e.politica_pico_id).pico++;
    if (e.politica_solicitada_id) de(e.politica_solicitada_id).pedidos++;
  }
  for (const r of rots ?? []) {
    if (r.politica_cancelamento_id) de(r.politica_cancelamento_id).passeios++;
    if (r.politica_pico_id) de(r.politica_pico_id).pico++;
  }
  return uso;
}

/** Pedidos de política que dependem da conferência do comprimento (contador do menu). */
export async function contarConferenciasPendentes(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from('embarcacao')
    .select('id', { count: 'exact', head: true })
    .not('politica_solicitada_id', 'is', null);
  return error ? 0 : count ?? 0;
}

const SELECT_CONFERENCIA = `id, nome, owner_id, comprimento, comprimento_unidade, politica_cancelamento_id,
  politica_solicitada_id, politica_solicitada_em, comprimento_conferido_em`;

type LinhaConferencia = {
  id: string; nome: string | null; owner_id: string | null; comprimento: number | null; comprimento_unidade: string | null;
  politica_cancelamento_id: string; politica_solicitada_id: string | null; politica_solicitada_em: string | null;
  comprimento_conferido_em: string | null;
};

function dadosDeConferencia(e: LinhaConferencia, politicas: Politica[], gestorNome: string | null): DadosConferencia {
  const pol = (id: string | null) => (id ? politicas.find((p) => p.id === id) ?? null : null);
  const solicitada = pol(e.politica_solicitada_id);
  return {
    embarcacaoId: e.id,
    embarcacaoNome: e.nome ?? '',
    gestorNome,
    comprimentoTexto: e.comprimento != null ? formatarComprimento(e.comprimento, e.comprimento_unidade) : null,
    pes: comprimentoEmPes(e.comprimento, e.comprimento_unidade),
    politicaAtual: pol(e.politica_cancelamento_id)?.nome ?? '—',
    solicitada: solicitada ? { nome: solicitada.nome, minimoPes: solicitada.comprimento_minimo_pes } : null,
    solicitadaEm: e.politica_solicitada_em,
    conferidoEm: e.comprimento_conferido_em,
  };
}

/** Card de conferência na página da embarcação (admin). */
export async function dadosConferenciaEmbarcacao(embarcacaoId: string): Promise<DadosConferencia | null> {
  const [{ data, error }, politicas] = await Promise.all([
    supabaseAdmin.from('embarcacao').select(SELECT_CONFERENCIA).eq('id', embarcacaoId).maybeSingle(),
    carregarPoliticas(),
  ]);
  if (error || !data || politicas.length === 0) return null;
  return dadosDeConferencia(data as LinhaConferencia, politicas, null);
}

/** Fila de conferências (pedidos de política com comprimento mínimo), mais antigos primeiro. */
export async function listarConferenciasPendentes(): Promise<DadosConferencia[]> {
  const [{ data, error }, politicas] = await Promise.all([
    supabaseAdmin
      .from('embarcacao')
      .select(SELECT_CONFERENCIA)
      .not('politica_solicitada_id', 'is', null)
      .order('politica_solicitada_em', { ascending: true }),
    carregarPoliticas(),
  ]);
  if (error) {
    console.error('[cancelamento] falha ao listar conferências:', error.message);
    return [];
  }
  const linhas = (data ?? []) as LinhaConferencia[];
  // owner_id da embarcação não tem FK declarada no PostgREST: nomes à parte.
  const ids = [...new Set(linhas.map((e) => e.owner_id).filter(Boolean))] as string[];
  const { data: donos } = ids.length
    ? await supabaseAdmin.from('users').select('id, name').in('id', ids)
    : { data: [] as { id: string; name: string | null }[] };
  const nomes = new Map((donos ?? []).map((u) => [u.id, u.name]));
  return linhas.map((e) => dadosDeConferencia(e, politicas, (e.owner_id && nomes.get(e.owner_id)) || null));
}

// ─── Painel: escolha da política ─────────────────────────────────────────────

export type EscolhaPolitica = { politicaId: string; picoId: string | null };

export type ResultadoEscolha =
  | { ok: true; aplicada: boolean; solicitada: boolean }
  | { ok: false; error: string };

function validarPico(politicas: Politica[], picoId: string | null): string | null {
  if (!picoId) return null;
  const pico = politicas.find((p) => p.id === picoId);
  if (!pico || !pico.ativa || !pico.versao || !pico.liberada_em_pico) {
    return 'A política escolhida para as datas de pico não está disponível.';
  }
  return null;
}

/**
 * Grava a política da embarcação (chamar DEPOIS de gravar o comprimento: o trigger do banco já
 * derrubou a conferência se ele mudou). Política com comprimento mínimo ainda não conferido vira
 * pedido (D12): a atual continua valendo até o admin conferir. Comprimento abaixo do mínimo: erro.
 */
export async function aplicarPoliticaEmbarcacao(embarcacaoId: string, escolha: EscolhaPolitica): Promise<ResultadoEscolha> {
  const politicas = await carregarPoliticas();
  if (politicas.length === 0) return { ok: true, aplicada: false, solicitada: false }; // migration ausente
  const { data: emb, error } = await supabaseAdmin
    .from('embarcacao')
    .select('politica_cancelamento_id, politica_pico_id, politica_solicitada_id, comprimento, comprimento_unidade, comprimento_conferido_em')
    .eq('id', embarcacaoId)
    .maybeSingle();
  if (error || !emb) return { ok: false, error: 'Embarcação não encontrada.' };

  const erroPico = validarPico(politicas, escolha.picoId);
  if (erroPico) return { ok: false, error: erroPico };

  const escolhida = politicas.find((p) => p.id === escolha.politicaId);
  const mesma = escolha.politicaId === emb.politica_cancelamento_id;
  if (!escolhida || (!mesma && (!escolhida.ativa || !escolhida.versao))) {
    return { ok: false, error: 'A política de cancelamento escolhida não está disponível.' };
  }

  const update: {
    politica_cancelamento_id?: string; politica_pico_id: string | null;
    politica_solicitada_id?: string | null; politica_solicitada_em?: string | null;
  } = { politica_pico_id: escolha.picoId };
  let aplicada = false;
  let solicitada = false;

  if (mesma) {
    // Manteve a atual: um pedido pendente de outra política é descartado.
    if (emb.politica_solicitada_id) Object.assign(update, { politica_solicitada_id: null, politica_solicitada_em: null });
  } else if (escolha.politicaId === emb.politica_solicitada_id) {
    solicitada = true; // pedido já registrado — continua aguardando a conferência
  } else {
    const s = situacaoRequisito(escolhida, emb);
    if (s === 'livre' || s === 'cumpre') {
      Object.assign(update, { politica_cancelamento_id: escolhida.id, politica_solicitada_id: null, politica_solicitada_em: null });
      aplicada = true;
    } else if (s === 'falta_conferir') {
      Object.assign(update, { politica_solicitada_id: escolhida.id, politica_solicitada_em: new Date().toISOString() });
      solicitada = true;
    } else {
      const pes = (escolhida.comprimento_minimo_pes ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      return {
        ok: false,
        error: `A política ${escolhida.nome} é para embarcações a partir de ${pes} pés${escolhida.liberada_em_pico ? ' (ou só nas datas de pico)' : ''}.`,
      };
    }
  }

  const { error: errUpd } = await supabaseAdmin.from('embarcacao').update(update).eq('id', embarcacaoId);
  if (errUpd) return { ok: false, error: errUpd.message };
  return { ok: true, aplicada, solicitada };
}

/**
 * Política própria do passeio (null = usa a da embarcação). No passeio, política com comprimento
 * mínimo só com o comprimento da embarcação já conferido (o pedido de conferência é na embarcação).
 */
export async function validarPoliticaRoteiro(
  embarcacaoId: string | null,
  escolha: EscolhaPolitica | null,
  atual: { politicaId: string | null } = { politicaId: null },
): Promise<{ ok: true; valores: { politica_cancelamento_id: string | null; politica_pico_id: string | null } } | { ok: false; error: string }> {
  if (!escolha) return { ok: true, valores: { politica_cancelamento_id: null, politica_pico_id: null } };
  const politicas = await carregarPoliticas();
  if (politicas.length === 0) return { ok: true, valores: { politica_cancelamento_id: null, politica_pico_id: null } };

  const erroPico = validarPico(politicas, escolha.picoId);
  if (erroPico) return { ok: false, error: erroPico };
  const escolhida = politicas.find((p) => p.id === escolha.politicaId);
  const mesma = escolha.politicaId === atual.politicaId;
  if (!escolhida || (!mesma && (!escolhida.ativa || !escolhida.versao))) {
    return { ok: false, error: 'A política de cancelamento escolhida não está disponível.' };
  }
  if (!mesma && escolhida.comprimento_minimo_pes != null) {
    const { data: emb } = embarcacaoId
      ? await supabaseAdmin.from('embarcacao').select('comprimento, comprimento_unidade, comprimento_conferido_em').eq('id', embarcacaoId).maybeSingle()
      : { data: null };
    const s = situacaoRequisito(escolhida, emb ?? null);
    if (s !== 'cumpre') {
      return {
        ok: false,
        error: s === 'falta_conferir'
          ? `Para usar a ${escolhida.nome} no passeio, escolha-a primeiro na embarcação: a equipe Boatzy confere o comprimento.`
          : `A política ${escolhida.nome} é para embarcações a partir de ${(escolhida.comprimento_minimo_pes).toLocaleString('pt-BR')} pés.`,
      };
    }
  }
  return { ok: true, valores: { politica_cancelamento_id: escolhida.id, politica_pico_id: escolha.picoId } };
}

/** Etapa Cancelamento da embarcação no painel (id null = cadastro novo, começa na padrão). */
export async function dadosCancelamentoEmbarcacao(embarcacaoId: string | null): Promise<DadosCancelamentoForm | null> {
  const [politicas, periodos] = await Promise.all([carregarPoliticas(), carregarPeriodosPico()]);
  if (politicas.length === 0) return null;
  if (!embarcacaoId) {
    return {
      politicas, periodos,
      atual: { politicaId: politicas.find((p) => p.padrao)?.id ?? null, picoId: null },
      solicitada: null, conferidoEm: null, passeiosQueHerdam: 0,
    };
  }
  const [{ data: emb }, { count }] = await Promise.all([
    supabaseAdmin
      .from('embarcacao')
      .select('politica_cancelamento_id, politica_pico_id, politica_solicitada_id, politica_solicitada_em, comprimento_conferido_em')
      .eq('id', embarcacaoId)
      .maybeSingle(),
    supabaseAdmin
      .from('roteiro')
      .select('id', { count: 'exact', head: true })
      .eq('embarcacao_id', embarcacaoId)
      .is('politica_cancelamento_id', null),
  ]);
  if (!emb) return null;
  return {
    politicas,
    periodos,
    atual: { politicaId: emb.politica_cancelamento_id, picoId: emb.politica_pico_id },
    solicitada: emb.politica_solicitada_id ? { id: emb.politica_solicitada_id, em: emb.politica_solicitada_em } : null,
    conferidoEm: emb.comprimento_conferido_em,
    passeiosQueHerdam: count ?? 0,
  };
}

/** Etapa Cancelamento do passeio no painel (roteiroId null = cadastro novo). */
export async function dadosCancelamentoRoteiro(ownerId: string, roteiroId: string | null): Promise<DadosCancelamentoRoteiro | null> {
  const [politicas, periodos, { data: embs }, { data: rot }] = await Promise.all([
    carregarPoliticas(),
    carregarPeriodosPico(),
    supabaseAdmin
      .from('embarcacao')
      .select('id, politica_cancelamento_id, politica_pico_id, comprimento, comprimento_unidade, comprimento_conferido_em')
      .eq('owner_id', ownerId),
    roteiroId
      ? supabaseAdmin.from('roteiro').select('politica_cancelamento_id, politica_pico_id').eq('id', roteiroId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (politicas.length === 0) return null;
  return {
    politicas,
    periodos,
    atual: { politicaId: rot?.politica_cancelamento_id ?? null, picoId: rot?.politica_pico_id ?? null },
    embarcacoes: (embs ?? []).map((e) => ({
      id: e.id,
      politicaId: e.politica_cancelamento_id,
      picoId: e.politica_pico_id,
      comprimento: e.comprimento,
      comprimento_unidade: e.comprimento_unidade,
      comprimento_conferido_em: e.comprimento_conferido_em,
    })),
  };
}

// ─── Site (Fase B) ───────────────────────────────────────────────────────────

/** Política do passeio para o site, já no idioma (a de sempre + a das datas de pico, se houver). */
function publicaDeConfig(
  config: RoteiroPolitica,
  politicas: Politica[],
  periodos: PeriodoPico[],
  idioma: Idioma,
  hoje: string,
): PoliticaPasseioPublica | null {
  const efetiva = resolverPoliticaEfetiva({ passeio: config, embarcacao: config.embarcacao, politicas, periodos, dataISO: null });
  if (!efetiva) return null;
  return montarPoliticaPublica({
    base: efetiva.politica,
    pico: politicaDePicoDoPasseio(config, config.embarcacao, politicas),
    periodos,
    horarioSaida: config.horario_saida,
    idioma,
    hoje,
  });
}

/** Página do passeio, reserva e pagamento: política que o cliente vê (null = sem políticas cadastradas). */
export async function politicaPublicaDoRoteiro(roteiroId: string, idioma: Idioma): Promise<PoliticaPasseioPublica | null> {
  const [config, politicas, periodos] = await Promise.all([
    configDoRoteiro(roteiroId), carregarPoliticas(), carregarPeriodosPico(),
  ]);
  if (!config || politicas.length === 0) return null;
  return publicaDeConfig(config, politicas, periodos, idioma, hojeISO());
}

/** Busca: política de vários passeios numa leitura só. */
export async function politicasPublicasDosRoteiros(
  ids: string[],
  idioma: Idioma,
): Promise<Map<string, PoliticaPasseioPublica>> {
  const mapa = new Map<string, PoliticaPasseioPublica>();
  if (ids.length === 0) return mapa;
  const [{ data, error }, politicas, periodos] = await Promise.all([
    supabaseAdmin
      .from('roteiro')
      .select(`
        id, politica_cancelamento_id, politica_pico_id, horario_saida,
        embarcacao ( politica_cancelamento_id, politica_pico_id, comprimento, comprimento_unidade, comprimento_conferido_em )
      `)
      .in('id', ids),
    carregarPoliticas(),
    carregarPeriodosPico(),
  ]);
  if (error) console.error('[cancelamento] falha ao ler a política dos passeios:', error.message);
  if (politicas.length === 0) return mapa;
  const hoje = hojeISO();
  for (const linha of (data ?? []) as unknown as (RoteiroPolitica & { id: string })[]) {
    const p = publicaDeConfig(linha, politicas, periodos, idioma, hoje);
    if (p) mapa.set(linha.id, p);
  }
  return mapa;
}

/** Colunas da reserva com a política congelada (para as telas e e-mails da reserva). */
export const COLUNAS_POLITICA_RESERVA =
  'politica_versao_id, politica_prazos, inicio_passeio_em, periodo_pico_nome, arrependimento_ate, politica_aceita_em';

export type LinhaPoliticaReserva = {
  politica_versao_id: string | null;
  politica_prazos: unknown;
  inicio_passeio_em: string | null;
  periodo_pico_nome: string | null;
  arrependimento_ate: string | null;
  politica_aceita_em: string | null;
};

type LinhaVersaoReserva = {
  id: string;
  nome: string;
  descricao_usuario: string;
  descricao_usuario_en: string | null;
  descricao_usuario_es: string | null;
  politica: { nome: string; nome_en: string | null; nome_es: string | null } | null;
};

/**
 * Política congelada de várias reservas, no idioma (nome e texto da versão aceita; prazos gravados
 * na solicitação). Reserva sem política (anterior ao recurso) fica fora do mapa.
 */
export async function politicasDasReservas<T extends LinhaPoliticaReserva & { id: string }>(
  reservas: T[],
  idioma: Idioma,
): Promise<Map<string, PoliticaReservaPublica>> {
  const mapa = new Map<string, PoliticaReservaPublica>();
  const versaoIds = [...new Set(reservas.map((r) => r.politica_versao_id).filter((id): id is string => !!id))];
  if (versaoIds.length === 0) return mapa;
  const { data, error } = await supabaseAdmin
    .from('politica_cancelamento_versao')
    .select(`
      id, nome, descricao_usuario, descricao_usuario_en, descricao_usuario_es,
      politica:politica_cancelamento!politica_cancelamento_versao_politica_id_fkey ( nome, nome_en, nome_es )
    `)
    .in('id', versaoIds);
  if (error) console.error('[cancelamento] falha ao ler as versões das reservas:', error.message);
  const versoes = new Map(((data ?? []) as unknown as LinhaVersaoReserva[]).map((v) => [v.id, v]));
  for (const r of reservas) {
    const v = r.politica_versao_id ? versoes.get(r.politica_versao_id) : null;
    const prazos = prazosDeJson(r.politica_prazos);
    if (!v || !prazos || !r.inicio_passeio_em) continue;
    const nome = idioma === 'pt-BR' || !v.politica ? v.nome : nomePolitica(v.politica, idioma);
    const descricao = idioma === 'en-US' ? v.descricao_usuario_en : idioma === 'es' ? v.descricao_usuario_es : v.descricao_usuario;
    mapa.set(r.id, {
      nome,
      descricao: descricao?.trim() || descricaoRegra({ faixas: prazos.faixas, permite_credito: prazos.permite_credito }, idioma),
      prazos,
      inicio: r.inicio_passeio_em,
      periodoPico: r.periodo_pico_nome,
      arrependimentoAte: r.arrependimento_ate,
      aceitaEm: r.politica_aceita_em,
    });
  }
  return mapa;
}

/** Política congelada de uma reserva (ver `politicasDasReservas`). */
export async function politicaDaReserva(
  reserva: LinhaPoliticaReserva & { id: string },
  idioma: Idioma,
): Promise<PoliticaReservaPublica | null> {
  return (await politicasDasReservas([reserva], idioma)).get(reserva.id) ?? null;
}
