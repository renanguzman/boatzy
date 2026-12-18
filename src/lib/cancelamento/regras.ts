/**
 * Políticas de cancelamento — regras puras (SPEC §125, plano em docs/planejamento-cancelamento.md).
 *
 * Usado no admin (cadastro e simulador), no painel (escolha da política), no servidor (política
 * congelada na reserva) e, na Fase B, no site. Sem dependência de servidor.
 *
 * Faixa = antecedência mínima (horas antes do início do passeio) → percentual devolvido. A lista é
 * ordenada da maior antecedência para a menor e a última faixa tem antecedência 0: ela vale também
 * depois do início (não comparecimento). O limite é inclusivo: cancelar com exatamente 7 dias de
 * antecedência ainda cai na faixa "até 7 dias antes".
 */

import { comprimentoEmPes } from '@/lib/comprimento';

export type Faixa = { antecedencia_horas: number; percentual: number };

/** Regra de uma versão da política (o que é calculado). */
export type RegrasPolitica = {
  faixas: Faixa[];
  /** Arrependimento: janela após o pagamento (0 = sem arrependimento). */
  arrependimento_horas: number;
  /** Arrependimento só vale se faltar pelo menos isto para o passeio. */
  arrependimento_antecedencia_horas: number;
  /** null = não mencionado; false = "sem opção de crédito"; true = "com opção de crédito". */
  permite_credito: boolean | null;
};

export type VersaoPolitica = RegrasPolitica & {
  id: string;
  numero: number;
  nome: string;
  descricao_regra: string;
  descricao_usuario: string;
  descricao_usuario_en: string | null;
  descricao_usuario_es: string | null;
  publicada_em: string;
};

export type Politica = {
  id: string;
  codigo: string;
  nome: string;
  nome_en: string | null;
  nome_es: string | null;
  ordem: number;
  ativa: boolean;
  padrao: boolean;
  /** Requisito da embarcação (Rígida: 36 pés), conferido pelo admin. */
  comprimento_minimo_pes: number | null;
  /** Qualquer embarcação pode usá-la nas datas de pico. */
  liberada_em_pico: boolean;
  versao: VersaoPolitica | null;
};

export type PeriodoPico = { id: string; nome: string; data_inicio: string; data_fim: string; ativo: boolean };

export const MAX_FAIXAS = 6;
export const MAX_ANTECEDENCIA_HORAS = 8760;
export const MAX_ARREPENDIMENTO_HORAS = 168;
/** Aviso no admin quando o calendário de pico passa disto num ano (D15). */
export const DIAS_PICO_AVISO = 20;

const OFFSET_BRASILIA = '-03:00';
const HORA_MS = 3_600_000;

// ─── Faixas ──────────────────────────────────────────────────────────────────

/** Mesmas regras de `politica_faixas_validas` (migration 20261217). null = válidas. */
export function erroFaixas(faixas: Faixa[]): string | null {
  if (faixas.length < 1) return 'Inclua ao menos uma faixa.';
  if (faixas.length > MAX_FAIXAS) return `No máximo ${MAX_FAIXAS} faixas.`;
  for (let i = 0; i < faixas.length; i++) {
    const { antecedencia_horas: a, percentual: p } = faixas[i];
    if (!Number.isInteger(a) || a < 0 || a > MAX_ANTECEDENCIA_HORAS) {
      return `Faixa ${i + 1}: antecedência inválida (horas inteiras, até ${MAX_ANTECEDENCIA_HORAS}).`;
    }
    if (!Number.isFinite(p) || p < 0 || p > 100 || Math.round(p * 100) / 100 !== p) {
      return `Faixa ${i + 1}: percentual entre 0 e 100 (até 2 casas).`;
    }
    if (i > 0) {
      const ant = faixas[i - 1];
      if (a >= ant.antecedencia_horas) return `Faixa ${i + 1}: a antecedência precisa ser menor que a da faixa anterior.`;
      if (p > ant.percentual) return `Faixa ${i + 1}: o percentual não pode ser maior que o da faixa anterior.`;
    }
  }
  if (faixas[faixas.length - 1].antecedencia_horas !== 0) {
    return 'A última faixa vale até o início do passeio (antecedência 0).';
  }
  return null;
}

/** Faixas vindas do banco (jsonb) — descarta o que não for número. */
export function faixasDeJson(json: unknown): Faixa[] {
  if (!Array.isArray(json)) return [];
  return json
    .map((f) => ({
      antecedencia_horas: Number((f as Record<string, unknown>)?.antecedencia_horas),
      percentual: Number((f as Record<string, unknown>)?.percentual),
    }))
    .filter((f) => Number.isFinite(f.antecedencia_horas) && Number.isFinite(f.percentual));
}

// ─── Início do passeio e prazos ──────────────────────────────────────────────

/** 'HH:MM' de um `time` do banco ('HH:MM:SS'), ou null. */
export function hhmm(horario: string | null | undefined): string | null {
  const m = /^(\d{2}):(\d{2})/.exec(horario ?? '');
  return m ? `${m[1]}:${m[2]}` : null;
}

/** 'HH:MM' válido (00:00–23:59) ou null — horário de saída é obrigatório no passeio (D13). */
export function horarioSaidaValido(horario: string | null | undefined): string | null {
  const h = hhmm(horario?.trim());
  return h && /^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : null;
}

/**
 * Início do passeio no horário de Brasília (sem horário de verão desde 2019). Passeio sem horário
 * de saída (cadastros antigos): 00h do dia (D13).
 */
export function inicioDoPasseio(dataISO: string, horarioSaida: string | null | undefined): Date {
  return new Date(`${dataISO}T${hhmm(horarioSaida) ?? '00:00'}:00${OFFSET_BRASILIA}`);
}

// ─── Não comparecimento (D25, SPEC §130) ─────────────────────────────────────

/** Tolerância depois da saída antes de o gestor poder registrar "cliente não compareceu". */
export const NAO_COMPARECEU_TOLERANCIA_MIN = 30;
/** Até quando (depois da saída) o registro pode ser feito ou desfeito. */
export const NAO_COMPARECEU_PRAZO_HORAS = 72;

/** Janela do botão "Cliente não compareceu": de saída + 30 min até saída + 72 h. */
export function janelaNaoCompareceu(inicio: Date): { de: Date; ate: Date } {
  const t = inicio.getTime();
  return {
    de: new Date(t + NAO_COMPARECEU_TOLERANCIA_MIN * 60_000),
    ate: new Date(t + NAO_COMPARECEU_PRAZO_HORAS * 3_600_000),
  };
}

export type PrazoFaixa = Faixa & {
  /** Último instante (ISO) em que esta faixa vale; null na última faixa (vale sempre depois). */
  ate: string | null;
};

/** O que fica congelado em `reserva.politica_prazos`. */
export type PrazosPolitica = {
  faixas: PrazoFaixa[];
  arrependimento: { horas: number; antecedencia_horas: number };
  permite_credito: boolean | null;
};

export function calcularPrazos(inicio: Date, regras: RegrasPolitica): PrazosPolitica {
  const ultima = regras.faixas.length - 1;
  return {
    faixas: regras.faixas.map((f, i) => ({
      ...f,
      ate: i === ultima ? null : new Date(inicio.getTime() - f.antecedencia_horas * HORA_MS).toISOString(),
    })),
    arrependimento: { horas: regras.arrependimento_horas, antecedencia_horas: regras.arrependimento_antecedencia_horas },
    permite_credito: regras.permite_credito,
  };
}

/** Faixa que vale num instante (a primeira cujo prazo ainda não passou). */
export function faixaNoInstante(prazos: PrazosPolitica, instante: Date): PrazoFaixa {
  const t = instante.getTime();
  return prazos.faixas.find((f) => f.ate === null || t <= new Date(f.ate).getTime()) ?? prazos.faixas[prazos.faixas.length - 1];
}

/**
 * Até quando o cancelamento é grátis (100%): o prazo da última faixa de 100%. `null` com `sempre`
 * quando todas as faixas devolvem 100%; `nunca` quando nenhuma devolve.
 */
export function cancelamentoGratisAte(prazos: PrazosPolitica): { ate: string | null; sempre: boolean; nunca: boolean } {
  const integrais = prazos.faixas.filter((f) => f.percentual >= 100);
  if (integrais.length === 0) return { ate: null, sempre: false, nunca: true };
  const ultima = integrais[integrais.length - 1];
  return { ate: ultima.ate, sempre: ultima.ate === null, nunca: false };
}

/**
 * Arrependimento (item 4 do plano): 100% se cancelar até `horas` depois do pagamento, desde que
 * faltem pelo menos `antecedencia_horas` para o passeio. O prazo efetivo é o menor dos dois; null
 * quando não se aplica (sem arrependimento ou pagamento já perto demais do passeio).
 */
export function calcularArrependimentoAte(
  pagoEm: Date,
  inicio: Date,
  arrependimento: { horas: number; antecedencia_horas: number },
): Date | null {
  if (arrependimento.horas <= 0) return null;
  const fimJanela = pagoEm.getTime() + arrependimento.horas * HORA_MS;
  const limitePasseio = inicio.getTime() - arrependimento.antecedencia_horas * HORA_MS;
  const ate = Math.min(fimJanela, limitePasseio);
  return ate > pagoEm.getTime() ? new Date(ate) : null;
}

// ─── Pico ────────────────────────────────────────────────────────────────────

/** Período de pico ativo que contém a data (reserva de várias diárias: vale a data de início — D15). */
export function periodoPicoDaData(periodos: PeriodoPico[], dataISO: string): PeriodoPico | null {
  return periodos.find((p) => p.ativo && p.data_inicio <= dataISO && dataISO <= p.data_fim) ?? null;
}

function diaUTC(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Dias de pico (ativos) por ano civil — período que vira o ano conta em cada ano. */
export function diasDePicoPorAno(periodos: PeriodoPico[]): Record<number, number> {
  const total: Record<number, number> = {};
  for (const p of periodos) {
    if (!p.ativo) continue;
    for (let t = diaUTC(p.data_inicio); t <= diaUTC(p.data_fim); t += 86_400_000) {
      const ano = new Date(t).getUTCFullYear();
      total[ano] = (total[ano] ?? 0) + 1;
    }
  }
  return total;
}

// ─── Requisito de comprimento ────────────────────────────────────────────────

export type EmbarcacaoPolitica = {
  politica_cancelamento_id: string;
  politica_pico_id: string | null;
  politica_solicitada_id?: string | null;
  comprimento: number | null;
  comprimento_unidade: string | null;
  comprimento_conferido_em: string | null;
};

export type SituacaoRequisito =
  | 'livre'           // a política não exige comprimento
  | 'cumpre'          // comprimento conferido e suficiente
  | 'falta_conferir'  // comprimento informado é suficiente, mas o admin ainda não conferiu
  | 'abaixo'          // comprimento informado abaixo do mínimo (ou não informado)
  | 'sem_embarcacao'; // passeio sem embarcação vinculada

export function situacaoRequisito(
  politica: Pick<Politica, 'comprimento_minimo_pes'>,
  embarcacao: Pick<EmbarcacaoPolitica, 'comprimento' | 'comprimento_unidade' | 'comprimento_conferido_em'> | null,
): SituacaoRequisito {
  const minimo = politica.comprimento_minimo_pes;
  if (minimo == null) return 'livre';
  if (!embarcacao) return 'sem_embarcacao';
  const pes = comprimentoEmPes(embarcacao.comprimento, embarcacao.comprimento_unidade);
  if (pes == null || pes < minimo) return 'abaixo';
  return embarcacao.comprimento_conferido_em ? 'cumpre' : 'falta_conferir';
}

/** Política com versão vigente e ativa — pode ser aplicada a reservas novas. */
export function politicaUtilizavel(p: Politica | null | undefined): p is Politica & { versao: VersaoPolitica } {
  return !!p && p.ativa && !!p.versao;
}

export function politicaPadrao(politicas: Politica[]): (Politica & { versao: VersaoPolitica }) | null {
  const p = politicas.find((x) => x.padrao);
  return politicaUtilizavel(p) ? p : null;
}

// ─── Política efetiva ────────────────────────────────────────────────────────

export type ConfigPoliticaPasseio = {
  /** Política própria do passeio (null = herda da embarcação). */
  politica_cancelamento_id: string | null;
  politica_pico_id: string | null;
};

export type PoliticaEfetiva = {
  politica: Politica & { versao: VersaoPolitica };
  /** De onde veio a política aplicada. */
  origem: 'passeio' | 'embarcacao' | 'padrao';
  /** Período de pico que fez valer a política de pico (null fora do pico). */
  pico: PeriodoPico | null;
  /** A escolhida não pôde ser aplicada (inativa ou requisito não cumprido) e caiu para outra. */
  ajuste: 'requisito' | 'inativa' | null;
};

/**
 * Política que o passeio usa nas datas de pico (a do passeio, se tiver política própria; senão a da
 * embarcação), quando está ativa e liberada em pico. null = o passeio não muda de política no pico.
 */
export function politicaDePicoDoPasseio(
  passeio: ConfigPoliticaPasseio | null,
  embarcacao: Pick<EmbarcacaoPolitica, 'politica_pico_id'> | null,
  politicas: Politica[],
): (Politica & { versao: VersaoPolitica }) | null {
  const picoId = passeio?.politica_cancelamento_id ? passeio.politica_pico_id : embarcacao?.politica_pico_id ?? null;
  const pico = picoId ? politicas.find((p) => p.id === picoId) ?? null : null;
  return politicaUtilizavel(pico) && pico.liberada_em_pico ? pico : null;
}

/**
 * Política que vale para um passeio numa data:
 * 1. política do passeio (se tiver própria) ou da embarcação;
 * 2. na data de pico, a política de pico escolhida (liberada em pico — vale para qualquer barco);
 * 3. a escolhida precisa estar ativa e cumprir o requisito de comprimento; senão, a da embarcação
 *    (quando a escolhida era a do passeio) e, por fim, a padrão.
 */
export function resolverPoliticaEfetiva(params: {
  passeio: ConfigPoliticaPasseio | null;
  embarcacao: EmbarcacaoPolitica | null;
  politicas: Politica[];
  periodos: PeriodoPico[];
  /** Data do passeio (início, para várias diárias). Sem data: ignora o pico. */
  dataISO: string | null;
}): PoliticaEfetiva | null {
  const { passeio, embarcacao, politicas, periodos, dataISO } = params;
  const porId = (id: string | null | undefined) => (id ? politicas.find((p) => p.id === id) ?? null : null);
  const propria = !!passeio?.politica_cancelamento_id;
  const origem = propria ? 'passeio' : 'embarcacao';

  if (dataISO) {
    const periodo = periodoPicoDaData(periodos, dataISO);
    const pico = periodo ? politicaDePicoDoPasseio(passeio, embarcacao, politicas) : null;
    if (periodo && pico) return { politica: pico, origem, pico: periodo, ajuste: null };
  }

  const aceita = (p: Politica | null): p is Politica & { versao: VersaoPolitica } =>
    politicaUtilizavel(p) && ['livre', 'cumpre'].includes(situacaoRequisito(p, embarcacao));

  const escolhida = porId(propria ? passeio?.politica_cancelamento_id : embarcacao?.politica_cancelamento_id);
  if (aceita(escolhida)) return { politica: escolhida, origem, pico: null, ajuste: null };

  const ajuste = escolhida ? (politicaUtilizavel(escolhida) ? 'requisito' : 'inativa') : null;
  if (propria) {
    const daEmbarcacao = porId(embarcacao?.politica_cancelamento_id);
    if (aceita(daEmbarcacao)) return { politica: daEmbarcacao, origem: 'embarcacao', pico: null, ajuste };
  }
  const padrao = politicaPadrao(politicas);
  return padrao ? { politica: padrao, origem: 'padrao', pico: null, ajuste } : null;
}

// ─── Opções no painel ────────────────────────────────────────────────────────

export type OpcaoPolitica = {
  politica: Politica & { versao: VersaoPolitica };
  /** pode escolher; precisa da conferência do comprimento (vira pedido); não pode. */
  estado: 'disponivel' | 'conferencia' | 'indisponivel';
  /** Explicação quando não está disponível ou depende de conferência. */
  motivo: string | null;
};

function textoRequisito(p: Politica): string {
  const pes = (p.comprimento_minimo_pes ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `Disponível para barcos a partir de ${pes} pés${p.liberada_em_pico ? ' ou em datas de pico' : ''}.`;
}

/**
 * Políticas que o gestor pode escolher. Na embarcação, a que exige comprimento ainda não conferido
 * vira pedido de conferência (D12). No passeio (`noPasseio`), só vale com o comprimento já conferido.
 */
export function opcoesDePolitica(
  politicas: Politica[],
  embarcacao: Pick<EmbarcacaoPolitica, 'comprimento' | 'comprimento_unidade' | 'comprimento_conferido_em'> | null,
  { noPasseio = false }: { noPasseio?: boolean } = {},
): OpcaoPolitica[] {
  return politicas
    .filter(politicaUtilizavel)
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((politica) => {
      const s = situacaoRequisito(politica, embarcacao);
      if (s === 'livre' || s === 'cumpre') return { politica, estado: 'disponivel' as const, motivo: null };
      if (s === 'falta_conferir' && !noPasseio) {
        return {
          politica,
          estado: 'conferencia' as const,
          motivo: 'A equipe Boatzy confere o comprimento no documento da embarcação. Até lá, vale a política atual.',
        };
      }
      if (s === 'falta_conferir') {
        return { politica, estado: 'indisponivel' as const, motivo: 'Escolha na embarcação: o comprimento ainda precisa ser conferido pela equipe Boatzy.' };
      }
      if (s === 'sem_embarcacao') {
        return { politica, estado: 'indisponivel' as const, motivo: `${textoRequisito(politica)} Vincule uma embarcação ao passeio.` };
      }
      return { politica, estado: 'indisponivel' as const, motivo: textoRequisito(politica) };
    });
}

/** Políticas que podem ser usadas nas datas de pico (opção "Usar … nas datas de pico"). */
export function politicasDePico(politicas: Politica[]): (Politica & { versao: VersaoPolitica })[] {
  return politicas.filter((p): p is Politica & { versao: VersaoPolitica } => politicaUtilizavel(p) && p.liberada_em_pico)
    .sort((a, b) => a.ordem - b.ordem);
}
