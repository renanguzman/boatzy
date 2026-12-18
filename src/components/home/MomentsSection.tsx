import { getLocale } from 'next-intl/server';
import { IDIOMA_PADRAO, isIdioma } from '@/i18n/config';
import { cartaoExperiencia, listarExperienciasPublicadas } from '@/lib/experiencias/server';
import MomentsCarrossel from './MomentsCarrossel';

/**
 * "Coleção de experiências" da home: experiências publicadas e marcadas para a home, na ordem
 * do admin (Conteúdo do site → Experiências, SPEC §131). Sem nenhuma, a seção não aparece.
 */
export default async function MomentsSection() {
  const [locale, experiencias] = await Promise.all([getLocale(), listarExperienciasPublicadas({ home: true })]);
  if (experiencias.length === 0) return null;
  const idioma = isIdioma(locale) ? locale : IDIOMA_PADRAO;
  return <MomentsCarrossel itens={experiencias.map((e) => cartaoExperiencia(e, idioma))} />;
}
