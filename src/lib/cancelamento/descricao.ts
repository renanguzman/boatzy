/**
 * Descrição (regra) de uma política de cancelamento, gerada das faixas — D4: a descrição é a
 * própria regra, nunca texto livre. Módulo puro, nos três idiomas do site.
 *
 * pt-BR reproduz a tabela do plano: "100% até 7 dias antes · 50% de 7 dias a 48h · 0% com menos
 * de 48h · sem opção de crédito".
 */

import type { Idioma } from '@/i18n/config';
import type { Faixa, Politica, RegrasPolitica } from './regras';

type Dicionario = {
  dias: (n: number) => string;
  horas: (n: number) => string;
  /** Só o número quando as duas pontas são dias: "de 14 a 7 dias". */
  numeroDias: (n: number) => string;
  primeira: (p: string, a: string) => string;
  meio: (p: string, de: string, ate: string) => string;
  ultima: (p: string, a: string) => string;
  unica: (p: string) => string;
  credito: Record<'true' | 'false', string>;
  arrependimento: (horas: string, antecedencia: string) => string;
  semArrependimento: string;
  decimal: string;
};

const DICIONARIOS: Record<Idioma, Dicionario> = {
  'pt-BR': {
    dias: (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`,
    horas: (n) => `${n}h`,
    numeroDias: (n) => String(n),
    primeira: (p, a) => `${p} até ${a} antes`,
    meio: (p, de, ate) => `${p} de ${de} a ${ate}`,
    ultima: (p, a) => `${p} com menos de ${a}`,
    unica: (p) => `${p} em qualquer cancelamento`,
    credito: { false: 'sem opção de crédito', true: 'com opção de crédito' },
    arrependimento: (h, a) => `Arrependimento: 100% até ${h} depois do pagamento, se faltarem pelo menos ${a} para o passeio.`,
    semArrependimento: 'Sem arrependimento após o pagamento.',
    decimal: ',',
  },
  'en-US': {
    dias: (n) => `${n} ${n === 1 ? 'day' : 'days'}`,
    horas: (n) => `${n}h`,
    numeroDias: (n) => String(n),
    primeira: (p, a) => `${p} up to ${a} before`,
    meio: (p, de, ate) => `${p} from ${de} to ${ate} before`,
    ultima: (p, a) => `${p} within ${a} of the trip`,
    unica: (p) => `${p} on any cancellation`,
    credito: { false: 'no credit option', true: 'credit option available' },
    arrependimento: (h, a) => `Change of mind: 100% up to ${h} after payment, if the trip is at least ${a} away.`,
    semArrependimento: 'No change-of-mind window after payment.',
    decimal: '.',
  },
  es: {
    dias: (n) => `${n} ${n === 1 ? 'día' : 'días'}`,
    horas: (n) => `${n} h`,
    numeroDias: (n) => String(n),
    primeira: (p, a) => `${p} hasta ${a} antes`,
    meio: (p, de, ate) => `${p} de ${de} a ${ate} antes`,
    ultima: (p, a) => `${p} con menos de ${a}`,
    unica: (p) => `${p} en cualquier cancelación`,
    credito: { false: 'sin opción de crédito', true: 'con opción de crédito' },
    arrependimento: (h, a) => `Arrepentimiento: 100% hasta ${h} después del pago, si faltan al menos ${a} para el paseo.`,
    semArrependimento: 'Sin arrepentimiento después del pago.',
    decimal: ',',
  },
};

/** Antecedência em dias quando é múltiplo de 24h a partir de 3 dias ("7 dias"); senão em horas ("48h"). */
function emDias(horas: number): boolean {
  return horas >= 72 && horas % 24 === 0;
}

export function textoAntecedencia(horas: number, idioma: Idioma = 'pt-BR'): string {
  const d = DICIONARIOS[idioma];
  return emDias(horas) ? d.dias(horas / 24) : d.horas(horas);
}

function percentual(p: number, d: Dicionario): string {
  const n = Number.isInteger(p) ? String(p) : p.toFixed(2).replace(/0+$/, '').replace('.', d.decimal);
  return `${n}%`;
}

function textoFaixas(faixas: Faixa[], d: Dicionario, idioma: Idioma): string[] {
  const n = faixas.length;
  if (n === 1) return [d.unica(percentual(faixas[0].percentual, d))];
  return faixas.map((f, i) => {
    const p = percentual(f.percentual, d);
    if (i === 0) return d.primeira(p, textoAntecedencia(f.antecedencia_horas, idioma));
    const anterior = faixas[i - 1].antecedencia_horas;
    if (i === n - 1) return d.ultima(p, textoAntecedencia(anterior, idioma));
    const ambasEmDias = emDias(anterior) && emDias(f.antecedencia_horas);
    const de = ambasEmDias ? d.numeroDias(anterior / 24) : textoAntecedencia(anterior, idioma);
    return d.meio(p, de, textoAntecedencia(f.antecedencia_horas, idioma));
  });
}

/** "100% até 7 dias antes · 50% de 7 dias a 48h · 0% com menos de 48h · sem opção de crédito". */
export function descricaoRegra(
  regras: Pick<RegrasPolitica, 'faixas' | 'permite_credito'>,
  idioma: Idioma = 'pt-BR',
): string {
  const d = DICIONARIOS[idioma];
  const partes = textoFaixas(regras.faixas, d, idioma);
  if (regras.permite_credito !== null) partes.push(d.credito[regras.permite_credito ? 'true' : 'false']);
  return partes.join(' · ');
}

/** "Arrependimento: 100% até 24h depois do pagamento, se faltarem pelo menos 48h para o passeio." */
export function descricaoArrependimento(
  regras: Pick<RegrasPolitica, 'arrependimento_horas' | 'arrependimento_antecedencia_horas'>,
  idioma: Idioma = 'pt-BR',
): string {
  const d = DICIONARIOS[idioma];
  if (regras.arrependimento_horas <= 0) return d.semArrependimento;
  return d.arrependimento(
    textoAntecedencia(regras.arrependimento_horas, idioma),
    textoAntecedencia(regras.arrependimento_antecedencia_horas, idioma),
  );
}

/** Título da política no idioma (cai no pt-BR sem tradução). */
export function nomePolitica(p: Pick<Politica, 'nome' | 'nome_en' | 'nome_es'>, idioma: Idioma = 'pt-BR'): string {
  if (idioma === 'en-US') return p.nome_en?.trim() || p.nome;
  if (idioma === 'es') return p.nome_es?.trim() || p.nome;
  return p.nome;
}

/**
 * Texto para o usuário do site no idioma. Sem tradução, mostra a regra gerada no idioma (nunca o
 * texto em outro idioma).
 */
export function descricaoParaUsuario(p: Politica, idioma: Idioma = 'pt-BR'): string {
  const v = p.versao;
  if (!v) return '';
  if (idioma === 'en-US') return v.descricao_usuario_en?.trim() || descricaoRegra(v, idioma);
  if (idioma === 'es') return v.descricao_usuario_es?.trim() || descricaoRegra(v, idioma);
  return v.descricao_usuario.trim() || descricaoRegra(v, idioma);
}
