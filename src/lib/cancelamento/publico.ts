/**
 * Política de cancelamento como o site mostra (Fase B — SPEC §125.6). Módulo puro: monta a política
 * já no idioma do visitante (no servidor) e calcula as datas-limite para a data escolhida (no
 * navegador, sem nova ida ao servidor). As datas mostradas usam as mesmas regras de `regras.ts`
 * que congelam a política na reserva — o que o cliente vê é o que vale no cálculo do reembolso.
 */

import type { Idioma } from '@/i18n/config';
import { descricaoArrependimento, descricaoParaUsuario, descricaoRegra, nomePolitica } from './descricao';
import {
  calcularPrazos,
  cancelamentoGratisAte,
  hhmm,
  inicioDoPasseio,
  periodoPicoDaData,
  type Faixa,
  type PeriodoPico,
  type Politica,
  type PrazosPolitica,
  type VersaoPolitica,
} from './regras';

export type PoliticaExibicao = {
  versaoId: string;
  codigo: string;
  /** Título no idioma do visitante. */
  nome: string;
  /** "Descrição para o usuário do site" no idioma (sem tradução, a regra gerada no idioma). */
  descricao: string;
  /** Regra gerada das faixas: "100% até 7 dias antes · 50% de 7 dias a 48h · …". */
  regra: string;
  /** "Arrependimento: 100% até 24h depois do pagamento, …" (ou "sem arrependimento"). */
  textoArrependimento: string;
  faixas: Faixa[];
  arrependimento: { horas: number; antecedencia_horas: number };
  permite_credito: boolean | null;
};

export type PeriodoPicoPublico = Pick<PeriodoPico, 'nome' | 'data_inicio' | 'data_fim'>;

/** Política de um passeio para o site: a de sempre e, se o dono ligou, a das datas de pico. */
export type PoliticaPasseioPublica = {
  base: PoliticaExibicao;
  /** Política nas datas de pico (null = o passeio não muda de política no pico). */
  pico: PoliticaExibicao | null;
  /** Períodos de pico de hoje em diante — só quando `pico` existe. */
  periodosPico: PeriodoPicoPublico[];
  /** 'HH:MM' de saída (Brasília) — de onde os prazos são contados; null = 00h do dia (D13). */
  horarioSaida: string | null;
};

export function politicaExibicao(p: Politica & { versao: VersaoPolitica }, idioma: Idioma): PoliticaExibicao {
  const v = p.versao;
  return {
    versaoId: v.id,
    codigo: p.codigo,
    nome: idioma === 'pt-BR' ? v.nome : nomePolitica(p, idioma),
    descricao: descricaoParaUsuario(p, idioma),
    regra: descricaoRegra(v, idioma),
    textoArrependimento: descricaoArrependimento(v, idioma),
    faixas: v.faixas,
    arrependimento: { horas: v.arrependimento_horas, antecedencia_horas: v.arrependimento_antecedencia_horas },
    permite_credito: v.permite_credito,
  };
}

export function montarPoliticaPublica(params: {
  base: Politica & { versao: VersaoPolitica };
  pico: (Politica & { versao: VersaoPolitica }) | null;
  periodos: PeriodoPico[];
  horarioSaida: string | null;
  idioma: Idioma;
  /** 'AAAA-MM-DD' de hoje em Brasília — períodos já encerrados ficam de fora. */
  hoje: string;
}): PoliticaPasseioPublica {
  const { base, pico, periodos, horarioSaida, idioma, hoje } = params;
  const usaPico = !!pico && pico.id !== base.id;
  return {
    base: politicaExibicao(base, idioma),
    pico: usaPico ? politicaExibicao(pico, idioma) : null,
    periodosPico: usaPico
      ? periodos
          .filter((p) => p.ativo && p.data_fim >= hoje)
          .map(({ nome, data_inicio, data_fim }) => ({ nome, data_inicio, data_fim }))
      : [],
    horarioSaida: hhmm(horarioSaida),
  };
}

/** Política que vale numa data (a de pico, se a data cair num período de pico do passeio). */
export function politicaNaData(
  p: PoliticaPasseioPublica,
  dataISO: string | null | undefined,
): { politica: PoliticaExibicao; periodo: PeriodoPicoPublico | null } {
  if (dataISO && p.pico) {
    const periodo = periodoPicoDaData(p.periodosPico.map((x) => ({ ...x, id: '', ativo: true })), dataISO);
    if (periodo) return { politica: p.pico, periodo: { nome: periodo.nome, data_inicio: periodo.data_inicio, data_fim: periodo.data_fim } };
  }
  return { politica: p.base, periodo: null };
}

export type PrazosNaData = {
  politica: PoliticaExibicao;
  periodo: PeriodoPicoPublico | null;
  inicio: Date;
  prazos: PrazosPolitica;
  /** Prazo do cancelamento grátis (ISO), `sempre` (todas as faixas 100%) ou `nunca`. */
  gratis: { ate: string | null; sempre: boolean; nunca: boolean };
};

/** Datas-limite de cada faixa para o passeio na data (mesma conta da reserva). */
export function prazosNaData(p: PoliticaPasseioPublica, dataISO: string): PrazosNaData {
  const { politica, periodo } = politicaNaData(p, dataISO);
  const inicio = inicioDoPasseio(dataISO, p.horarioSaida);
  const prazos = calcularPrazos(inicio, {
    faixas: politica.faixas,
    arrependimento_horas: politica.arrependimento.horas,
    arrependimento_antecedencia_horas: politica.arrependimento.antecedencia_horas,
    permite_credito: politica.permite_credito,
  });
  return { politica, periodo, inicio, prazos, gratis: cancelamentoGratisAte(prazos) };
}

/**
 * Cancelamento grátis ainda possível para a data, no instante `agora`: o prazo da faixa de 100%
 * não passou. Sem data: a política tem alguma faixa de 100%.
 */
export function cancelamentoGratisDisponivel(
  p: PoliticaPasseioPublica,
  dataISO: string | null | undefined,
  agora: Date = new Date(),
): { disponivel: boolean; ate: string | null } {
  if (!dataISO) return { disponivel: p.base.faixas.some((f) => f.percentual >= 100), ate: null };
  const { gratis } = prazosNaData(p, dataISO);
  if (gratis.nunca) return { disponivel: false, ate: null };
  if (gratis.sempre) return { disponivel: true, ate: null };
  return { disponivel: !!gratis.ate && new Date(gratis.ate).getTime() > agora.getTime(), ate: gratis.ate };
}

/** Primeira faixa de 100% (a do topo do anúncio: "reembolso integral até 7 dias antes"). */
export function antecedenciaReembolsoIntegral(politica: Pick<PoliticaExibicao, 'faixas'>): number | null {
  const integrais = politica.faixas.filter((f) => f.percentual >= 100);
  return integrais.length ? integrais[integrais.length - 1].antecedencia_horas : null;
}

// ─── Política congelada na reserva ───────────────────────────────────────────

/** O que a reserva guardou na solicitação, pronto para exibir (Minhas reservas, pagamento, e-mails). */
export type PoliticaReservaPublica = {
  nome: string;
  descricao: string;
  /** Faixas com as datas-limite calculadas na solicitação — as que valem no reembolso. */
  prazos: PrazosPolitica;
  /** Início do passeio (ISO) usado no cálculo. */
  inicio: string;
  /** Nome do período de pico que fez valer a política de pico. */
  periodoPico: string | null;
  /** Até quando vale o arrependimento (gravado no pagamento). */
  arrependimentoAte: string | null;
  aceitaEm: string | null;
};

/** Percentual de reembolso de quem cancela agora (arrependimento conta como 100%). */
export function reembolsoAgora(p: PoliticaReservaPublica, agora: Date = new Date()): number {
  if (p.arrependimentoAte && agora.getTime() <= new Date(p.arrependimentoAte).getTime()) return 100;
  const t = agora.getTime();
  const faixa = p.prazos.faixas.find((f) => f.ate === null || t <= new Date(f.ate).getTime());
  return faixa?.percentual ?? 0;
}

/**
 * Até quando a reserva ainda cancela de graça (faixa de 100% ou arrependimento, o que for mais
 * tarde). `{ ate: null }` = grátis a qualquer momento; null = o prazo já passou (ou não existe).
 */
export function gratisAteReserva(p: PoliticaReservaPublica, agora: Date = new Date()): { ate: string | null } | null {
  const gratis = cancelamentoGratisAte(p.prazos);
  if (gratis.sempre) return { ate: null };
  const t = agora.getTime();
  const futuros = [gratis.ate, p.arrependimentoAte]
    .filter((x): x is string => !!x && new Date(x).getTime() > t)
    .sort();
  return futuros.length ? { ate: futuros[futuros.length - 1] } : null;
}

// ─── Rótulos das faixas (tela e e-mail) ──────────────────────────────────────

export type ChaveFaixa = 'ate' | 'entre' | 'depois' | 'qualquer' | 'relAte' | 'relEntre' | 'relMenos';
export type ChaveReembolso = 'integral' | 'parcial' | 'nenhum';

/**
 * "Até 13/12, 09:00" · "De 13/12, 09:00 a 18/12, 09:00" · "Depois de 18/12, 09:00" (com as
 * datas-limite) ou "Até 7 dias antes" · "De 7 dias a 48h antes" · "Com menos de 48h…" (sem data).
 * Os textos vêm de `Cancelamento.faixa` (next-intl) — `t` recebe a chave e as variáveis.
 */
export function rotulosFaixas(
  faixas: (Faixa | PrazoFaixaLike)[],
  t: (chave: ChaveFaixa, vars?: Record<string, string>) => string,
  quando: (iso: string) => string,
  antecedencia: (horas: number) => string,
): string[] {
  const n = faixas.length;
  const ate = (x: Faixa | PrazoFaixaLike | undefined) => (x && 'ate' in x ? x.ate ?? null : null);
  const comDatas = faixas.some((x) => ate(x));
  return faixas.map((atual, i) => {
    if (n === 1) return t('qualquer');
    const anterior = faixas[i - 1];
    if (comDatas) {
      const a = ate(atual);
      const b = ate(anterior);
      if (i === 0 && a) return t('ate', { quando: quando(a) });
      if (i === n - 1 && b) return t('depois', { quando: quando(b) });
      if (a && b) return t('entre', { de: quando(b), ate: quando(a) });
    }
    if (i === 0) return t('relAte', { prazo: antecedencia(atual.antecedencia_horas) });
    if (i === n - 1) return t('relMenos', { prazo: antecedencia(anterior.antecedencia_horas) });
    return t('relEntre', { de: antecedencia(anterior.antecedencia_horas), ate: antecedencia(atual.antecedencia_horas) });
  });
}

type PrazoFaixaLike = Faixa & { ate?: string | null };

/** "Reembolso integral" · "50% do valor do passeio" · "Sem reembolso do passeio". */
export function rotuloReembolso(
  percentual: number,
  t: (chave: ChaveReembolso, vars?: Record<string, string>) => string,
  numero: (n: number) => string,
): string {
  if (percentual >= 100) return t('integral');
  if (percentual <= 0) return t('nenhum');
  return t('parcial', { percentual: numero(percentual) });
}
