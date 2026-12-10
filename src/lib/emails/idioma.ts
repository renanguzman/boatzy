import 'server-only';

import { getTranslations } from 'next-intl/server';
import { supabaseAdmin } from '@/lib/supabase';
import { formatarData, formatarDataHora } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { IDIOMA_PADRAO, isIdioma, type Idioma } from '@/i18n/config';
import { esc } from './layout';

/**
 * Apoio dos e-mails do cliente em pt-BR, en-US e es (SPEC §112): idioma de `users.idioma`, textos
 * de `messages/*` e formatos de data e valor no idioma. O gestor/admin segue em pt-BR (painel).
 */

const SAUDACAO: Record<Idioma, (nome: string) => string> = {
  'pt-BR': (n) => `Olá, ${n}!`,
  'en-US': (n) => `Hi, ${n}!`,
  es: (n) => `¡Hola, ${n}!`,
};

/** Idioma do cliente da reserva (pt-BR se não houver). */
export async function idiomaDoClienteDaReserva(reservaId: string | null | undefined): Promise<Idioma> {
  if (!reservaId) return IDIOMA_PADRAO;
  try {
    const { data } = await supabaseAdmin
      .from('reserva')
      .select('cliente:users!reserva_cliente_id_fkey ( idioma )')
      .eq('id', reservaId)
      .maybeSingle();
    const idioma = (data as unknown as { cliente: { idioma: string | null } | null } | null)?.cliente?.idioma;
    return isIdioma(idioma) ? idioma : IDIOMA_PADRAO;
  } catch {
    return IDIOMA_PADRAO; // e-mail nunca pode derrubar o fluxo que o dispara
  }
}

/** Destaque em negrito dentro de um texto traduzido: passe `n(valor)` como parâmetro e use `html()` no resultado. */
export const n = (valor: string | number): string => `\u0001${valor}\u0002`;

/** Texto traduzido (com `n()`) → HTML escapado, com os destaques em <strong>. */
export const html = (texto: string): string => esc(texto).replace(/\u0001/g, '<strong>').replace(/\u0002/g, '</strong>');

/** Mesmo texto sem os marcadores (assuntos, rótulos). */
export const puro = (texto: string): string => texto.replace(/[\u0001\u0002]/g, '');

export async function contextoEmailCliente(namespace: 'EmailPagamento' | 'EmailReserva', idioma: Idioma) {
  const t = await getTranslations({ locale: idioma, namespace });
  return {
    idioma,
    t,
    lang: idioma,
    saudacao: SAUDACAO[idioma],
    moeda: (v: number) => formatCurrencyPrecise(v, idioma),
    /** Número no idioma do cliente (ex.: percentual "2,5"). */
    numero: (v: number) => v.toLocaleString(idioma, { maximumFractionDigits: 2 }),
    data: (iso: string, opts?: Intl.DateTimeFormatOptions) => formatarData(iso, opts, idioma),
    dataHora: (iso: string) => formatarDataHora(iso, {}, idioma),
  };
}
