import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import JsonLd from '@/components/seo/JsonLd';
import GradeRoteiros from '@/components/passeios/GradeRoteiros';
import { PASSEIOS_DESTAQUE, type SlugPasseio } from '@/lib/passeios';
import { metadadosPagina } from '@/lib/seo';
import { schemaArtigo, schemaBreadcrumb } from '@/lib/seo-schema';
import { getRoteirosParaSeo, TERMOS_DESTINO } from '@/lib/roteiros-seo';

/**
 * Peças comuns dos artigos de /passeios/* (SPEC §94.11). O texto vem de
 * `ArtigoPasseio.<slug>` (passeios-artigos.json) com marcação <b>/<em> via `t.rich`.
 */

export const headingClass = 'text-2xl sm:text-3xl font-bold text-marinho';
export const bulletListClass = 'mt-4 space-y-3 list-disc pl-5';

/** Tags aceitas no texto rico dos artigos. */
export const marcacao = {
  b: (texto: ReactNode) => <strong>{texto}</strong>,
  em: (texto: ReactNode) => <em>{texto}</em>,
};

/** Imagem de compartilhamento do artigo (1200×630 em public/images/og). */
export function imagemOgPasseio(slug: SlugPasseio): string {
  return `/images/og/${slug}.jpg`;
}

/**
 * Metadados do artigo (SPEC §123.5): título focado na busca ("Passeio de lancha
 * na/no <destino>"), descrição, canonical e Open Graph com a imagem do destino.
 */
export async function metadadosPasseio(slug: SlugPasseio): Promise<Metadata> {
  const t = await getTranslations('ArtigoPasseio');
  return metadadosPagina({
    titulo: t(`${slug}.seoTitulo`),
    descricao: t(`${slug}.metaDescricao`),
    caminho: `/passeios/${slug}`,
    tipo: 'article',
    imagem: { url: imagemOgPasseio(slug), width: 1200, height: 630, alt: t(`${slug}.seoTitulo`) },
  });
}

export async function LayoutArtigo({
  slug,
  imagem,
  alt,
  children,
}: {
  slug: SlugPasseio;
  imagem: string;
  alt: string;
  children: ReactNode;
}) {
  const [tPasseios, tArtigo, tNav, tLancha, locale] = await Promise.all([
    getTranslations('Passeios'),
    getTranslations('ArtigoPasseio'),
    getTranslations('Navegacao'),
    getTranslations('PasseioDeLancha'),
    getLocale(),
  ]);
  const titulo = tPasseios(`${slug}.titulo`);
  const caminho = `/passeios/${slug}`;
  const passeio = PASSEIOS_DESTAQUE.find((p) => p.slug === slug);
  // Passeios reais do destino (os que citam o lugar no nome vêm primeiro) — liga o guia à reserva.
  const roteiros = await getRoteirosParaSeo({ uf: 'SC', termos: TERMOS_DESTINO[slug], limite: 3 });

  return (
    <div className="min-h-screen flex flex-col">
      <JsonLd
        dados={[
          schemaArtigo({
            titulo,
            descricao: tArtigo(`${slug}.metaDescricao`),
            caminho,
            imagem: imagemOgPasseio(slug),
            idioma: locale,
            local: passeio ? `${passeio.destino}, ${passeio.local}` : 'Santa Catarina',
          }),
          schemaBreadcrumb([
            { nome: tLancha('comum.inicio'), caminho: '/' },
            { nome: tNav('experiencias'), caminho: '/experiencias' },
            { nome: tLancha(`comum.destinos.${slug}`), caminho },
          ]),
        ]}
      />
      <Header />

      <main className="flex-1 bg-white">
        {/* Hero */}
        <section className="relative h-[50vh] min-h-[360px] flex items-end">
          <Image src={imagem} alt={alt} fill priority className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-marinho/90 via-marinho/30 to-transparent" />
          <div className="relative z-10 mx-auto max-w-3xl w-full px-4 sm:px-6 lg:px-8 py-10">
            <nav aria-label="breadcrumb" className="mb-3">
              <ol className="flex flex-wrap items-center gap-1 text-xs text-white/80">
                <li><Link href="/" className="hover:text-white">{tLancha('comum.inicio')}</Link></li>
                <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
                <li><Link href="/experiencias" className="hover:text-white">{tNav('experiencias')}</Link></li>
              </ol>
            </nav>
            <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">{titulo}</h1>
          </div>
        </section>

        {/* Conteúdo */}
        <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 text-slate-700 leading-relaxed space-y-8">
          {children}
        </article>

        {/* Passeios disponíveis + páginas-pilar (SPEC §123.5) */}
        <section className="bg-slate-50 border-t border-slate-100">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
            {roteiros.length > 0 && (
              <>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <h2 className="text-xl sm:text-2xl font-bold text-marinho">{tLancha('comum.disponiveisTitulo')}</h2>
                  <Link href="/buscar" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-marinho hover:text-turquesa-escuro">
                    {tLancha('comum.verTodos')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <GradeRoteiros roteiros={roteiros} />
              </>
            )}
            <p className={`${roteiros.length > 0 ? 'mt-8' : ''} text-sm text-slate-600`}>
              {tLancha('comum.vejaTambem')}:{' '}
              <Link href="/passeio-de-lancha/florianopolis" className="font-semibold text-marinho underline underline-offset-2 hover:text-turquesa-escuro">
                {tLancha('florianopolis.titulo')}
              </Link>
              {' · '}
              <Link href="/passeio-de-lancha/santa-catarina" className="font-semibold text-marinho underline underline-offset-2 hover:text-turquesa-escuro">
                {tLancha('santa-catarina.titulo')}
              </Link>
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

/** Imagem no meio do artigo. */
export function Figura({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="relative w-full h-72 sm:h-96 rounded-2xl overflow-hidden">
      <Image src={src} alt={alt} fill className="object-cover" />
    </figure>
  );
}

/** "Por que escolher o Boatzy?" — lista padrão de 6 vantagens (`ArtigoPasseio.porQue`). */
export async function PorQueBoatzy({ titulo, intro }: { titulo: string; intro: string }) {
  const t = await getTranslations('ArtigoPasseio.porQue');
  return (
    <section>
      <h2 className={headingClass}>{titulo}</h2>
      <p className="mt-4">{intro}</p>
      <ul className={bulletListClass}>
        {(['transparencia', 'tudoSobreBarco', 'calendario', 'personalize', 'cancelamento', 'pagamento'] as const).map((chave) => (
          <li key={chave}>{t.rich(chave, marcacao)}</li>
        ))}
      </ul>
    </section>
  );
}

/** CTA final para a busca. */
export async function CtaPasseio({ titulo, texto }: { titulo: string; texto: string }) {
  const t = await getTranslations('ArtigoPasseio');
  return (
    <div className="rounded-2xl bg-marinho text-center px-6 py-10 sm:px-12">
      <p className="text-white text-lg font-semibold italic">{titulo}</p>
      <p className="mt-3 text-slate-300">{texto}</p>
      <Link
        href="/buscar"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-marinho text-sm font-semibold px-6 py-3 transition-colors"
      >
        {t('buscarEmbarcacoes')}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
