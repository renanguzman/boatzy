import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { IDIOMA_PADRAO, isIdioma } from '@/i18n/config';
import { cartaoExperiencia, listarExperienciasPublicadas } from '@/lib/experiencias/server';

/**
 * Bloco de texto da home (SPEC §123.4): explica o que é o Boatzy com os termos
 * que as pessoas buscam ("passeio de lancha em Florianópolis", "diversão em
 * Floripa"…) e liga às páginas-pilar e aos guias de destino — links internos
 * que levam autoridade da home para essas páginas.
 */
export default async function PasseiosLanchaSection() {
  const [t, locale, experiencias] = await Promise.all([
    getTranslations('SecaoLanchaHome'),
    getLocale(),
    listarExperienciasPublicadas(),
  ]);
  const idioma = isIdioma(locale) ? locale : IDIOMA_PADRAO;
  // Guias de destino = experiências publicadas (Conteúdo do site → Experiências, SPEC §131).
  const destinos = experiencias.map((e) => cartaoExperiencia(e, idioma));

  return (
    <section className="py-12 md:py-16 bg-white" id="passeios-de-lancha">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16">
        <div>
          <p className="text-xs font-semibold text-turquesa-escuro uppercase tracking-widest mb-1">{t('sobretitulo')}</p>
          <h2 className="text-2xl md:text-3xl font-bold text-marinho">{t('titulo')}</h2>
          <p className="mt-4 text-slate-600 leading-relaxed">{t('texto1')}</p>
          <p className="mt-3 text-slate-600 leading-relaxed">{t('texto2')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/passeio-de-lancha/florianopolis"
              className="inline-flex items-center gap-2 rounded-full bg-marinho hover:bg-marinho/90 text-white text-sm font-semibold px-5 py-2.5 transition-colors"
            >
              {t('linkFloripa')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/passeio-de-lancha/santa-catarina"
              className="inline-flex items-center gap-2 rounded-full border border-marinho/20 hover:border-marinho text-marinho text-sm font-semibold px-5 py-2.5 transition-colors"
            >
              {t('linkSC')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        {destinos.length > 0 && <div>
          <h3 className="text-sm font-semibold text-marinho uppercase tracking-wider">{t('destinosTitulo')}</h3>
          <ul className="mt-4 divide-y divide-slate-100 border-y border-slate-100">
            {destinos.map((p) => (
              <li key={p.slug}>
                <Link href={`/passeios/${p.slug}`} className="group flex items-center justify-between gap-4 py-3.5">
                  <span>
                    <span className="block font-medium text-marinho group-hover:text-turquesa-escuro transition-colors">
                      {p.tituloCurto}
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3" />
                      {p.local}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-marinho group-hover:translate-x-0.5 transition-all" />
                </Link>
              </li>
            ))}
          </ul>
        </div>}
      </div>
    </section>
  );
}
