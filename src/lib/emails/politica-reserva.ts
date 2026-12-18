import 'server-only';

import { getTranslations } from 'next-intl/server';
import { supabaseAdmin } from '@/lib/supabase';
import { formatarData, formatarHora } from '@/lib/datas';
import { LOCALE_INTL, type Idioma } from '@/i18n/config';
import { descricaoArrependimento, textoAntecedencia } from '@/lib/cancelamento/descricao';
import { rotuloReembolso, rotulosFaixas, type PoliticaReservaPublica } from '@/lib/cancelamento/publico';
import { COLUNAS_POLITICA_RESERVA, politicaDaReserva, type LinhaPoliticaReserva } from '@/lib/cancelamento/server';
import { esc, type BlocoEmail } from './layout';

/**
 * Bloco "Política de cancelamento" dos e-mails da reserva (SPEC §125.6): as faixas com as
 * datas-limite gravadas na solicitação e uma nota com o arrependimento. Cliente: no idioma dele.
 * Gestor (`gestor: true`, pt-BR): em cada faixa, quanto volta ao cliente e quanto fica com o gestor.
 * Reserva sem política (anterior ao recurso): null — o e-mail segue sem o bloco.
 */
export async function politicaEmailDaReserva(
  reservaId: string,
  idioma: Idioma,
  { gestor = false }: { gestor?: boolean } = {},
): Promise<{ bloco: BlocoEmail; nota: string } | null> {
  try {
    const { data } = await supabaseAdmin
      .from('reserva')
      .select(`id, ${COLUNAS_POLITICA_RESERVA}`)
      .eq('id', reservaId)
      .maybeSingle();
    if (!data) return null;
    const politica = await politicaDaReserva(data as unknown as LinhaPoliticaReserva & { id: string }, gestor ? 'pt-BR' : idioma);
    if (!politica) return null;
    return montarPoliticaEmail(politica, gestor ? 'pt-BR' : idioma, gestor);
  } catch (err) {
    console.error('[emails/politica-reserva]', reservaId, err instanceof Error ? err.message : err);
    return null;
  }
}

async function montarPoliticaEmail(
  politica: PoliticaReservaPublica,
  idioma: Idioma,
  gestor: boolean,
): Promise<{ bloco: BlocoEmail; nota: string }> {
  const t = await getTranslations({ locale: idioma, namespace: 'Cancelamento' });
  const quando = (iso: string) =>
    t('dataHora', { data: formatarData(iso, { day: '2-digit', month: '2-digit' }, idioma), hora: formatarHora(iso, idioma) });
  const numero = (n: number) => n.toLocaleString(LOCALE_INTL[idioma], { maximumFractionDigits: 2 });
  const faixas = politica.prazos.faixas;
  const periodos = rotulosFaixas(
    faixas,
    (chave, vars) => t(`faixa.${chave}`, vars),
    quando,
    (horas) => textoAntecedencia(horas, idioma),
  );

  const linhas: [string, string][] = faixas.map((f, i) => [
    periodos[i],
    gestor
      ? `Cliente recebe ${numero(f.percentual)}% do passeio · você fica com ${numero(100 - f.percentual)}% do passeio`
      : rotuloReembolso(f.percentual, (chave, vars) => t(`faixa.${chave}`, vars), numero),
  ]);

  const arrependimento = politica.arrependimentoAte && new Date(politica.arrependimentoAte).getTime() > Date.now()
    ? t('reserva.arrependimentoAte', { quando: quando(politica.arrependimentoAte) })
    : descricaoArrependimento(
        {
          arrependimento_horas: politica.prazos.arrependimento.horas,
          arrependimento_antecedencia_horas: politica.prazos.arrependimento.antecedencia_horas,
        },
        idioma,
      );
  const pico = politica.periodoPico ? ` ${t('reserva.picoAplicado', { periodo: politica.periodoPico })}` : '';

  return {
    bloco: { titulo: `${t('titulo')} — ${politica.nome}`, linhas },
    nota: esc(`${arrependimento}${pico}${gestor ? ' Os opcionais voltam 100% ao cliente em qualquer faixa.' : ''}`),
  };
}
