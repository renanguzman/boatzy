import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarCheck, ChevronDown, ChevronRight, CreditCard, MapPin, Search } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import JsonLd from '@/components/seo/JsonLd';
import GradeRoteiros from '@/components/passeios/GradeRoteiros';
import { getFormatos } from '@/i18n/formatos-servidor';
import { IDIOMA_PADRAO, isIdioma } from '@/i18n/config';
import { cartaoExperiencia, listarExperienciasPublicadas } from '@/lib/experiencias/server';
import { REGIOES_LANCHA, configRegiao, type RegiaoLancha } from '@/lib/passeio-de-lancha';
import { getRoteirosParaSeo } from '@/lib/roteiros-seo';
import { metadadosPagina } from '@/lib/seo';
import { schemaBreadcrumb, schemaFaq, schemaListaItens } from '@/lib/seo-schema';

/**
 * Páginas-pilar de SEO (SPEC §123.4): "Passeio de lancha em Florianópolis" e
 * "… em Santa Catarina". Texto editorial (intro, como funciona, FAQ) + os
 * passeios ativos da região, vindos do banco, + links para os guias de destino (experiências
 * publicadas e marcadas para a região — Conteúdo do site → Experiências, SPEC §131).
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return REGIOES_LANCHA.map((r) => ({ regiao: r.regiao }));
}

type Props = { params: Promise<{ regiao: string }> };

/** Perguntas do FAQ de cada região, na ordem de exibição (`PasseioDeLancha.<regiao>.faq.<chave>`). */
const FAQ: Record<RegiaoLancha, string[]> = {
  florianopolis: ['preco', 'roteiros', 'habilitacao', 'epoca', 'pessoas', 'clima'],
  'santa-catarina': ['onde', 'preco', 'caixa', 'habilitacao', 'epoca'],
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { regiao } = await params;
  const config = configRegiao(regiao);
  if (!config) return {};
  const t = await getTranslations(`PasseioDeLancha.${config.regiao}`);
  return metadadosPagina({
    titulo: t('metaTitulo'),
    descricao: t('metaDescricao'),
    caminho: `/passeio-de-lancha/${config.regiao}`,
    imagem: { url: config.imagem, width: 1200, height: 630, alt: t('titulo') },
  });
}

export default async function PasseioDeLanchaPage({ params }: Props) {
  const { regiao } = await params;
  const config = configRegiao(regiao);
  if (!config) notFound();

  const [t, tLancha, tComum, f, locale, experiencias] = await Promise.all([
    getTranslations(`PasseioDeLancha.${config.regiao}`),
    getTranslations('PasseioDeLancha'),
    getTranslations('PasseioDeLancha.comum'),
    getFormatos(),
    getLocale(),
    listarExperienciasPublicadas({ regiao: config.regiao }),
  ]);
  const idioma = isIdioma(locale) ? locale : IDIOMA_PADRAO;

  const roteiros = await getRoteirosParaSeo({ ...config.filtro, limite: 12 });
  const precos = roteiros.map((r) => r.preco_minimo_cliente).filter((p): p is number => p != null && p > 0);
  const menorPreco = precos.length > 0 ? Math.min(...precos) : null;

  const caminho = `/passeio-de-lancha/${config.regiao}`;
  // Perguntas da região (`PasseioDeLancha.<regiao>.faq.<chave>`) — a chave é montada
  // a partir de FAQ, por isso o cast (o tipo do next-intl não cruza região × chave).
  type ChaveLancha = Parameters<typeof tLancha>[0];
  const perguntas = FAQ[config.regiao].map((chave) => ({
    pergunta: tLancha(`${config.regiao}.faq.${chave}.pergunta` as ChaveLancha),
    resposta: tLancha(`${config.regiao}.faq.${chave}.resposta` as ChaveLancha),
  }));
  const destinos = experiencias.map((e) => cartaoExperiencia(e, idioma));
  const outras = REGIOES_LANCHA.filter((r) => r.regiao !== config.regiao);

  const passos = [
    { chave: 'escolha', icone: Search },
    { chave: 'data', icone: CalendarCheck },
    { chave: 'pague', icone: CreditCard },
  ] as const;

  return (
    <div className="min-h-screen flex flex-col">
      <JsonLd
        dados={[
          schemaBreadcrumb([
            { nome: tComum('inicio'), caminho: '/' },
            { nome: t('titulo'), caminho },
          ]),
          schemaFaq(perguntas),
          ...(roteiros.length > 0
            ? [
                schemaListaItens(
                  t('titulo'),
                  roteiros.map((r) => ({
                    nome: r.nome,
                    caminho: `/roteiros/${r.id}`,
                    imagem: (r.roteiro_imagens.find((i) => i.principal) ?? r.roteiro_imagens[0])?.url_imagem,
                  })),
                ),
              ]
            : []),
        ]}
      />
      <Header />

      <main className="flex-1 bg-white">
        {/* Hero */}
        <section className="relative min-h-[420px] h-[55vh] flex items-end">
          <Image src={config.imagemHero} alt={t('titulo')} fill priority sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-marinho/95 via-marinho/40 to-marinho/10" />
          <div className="relative z-10 mx-auto max-w-6xl w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <nav aria-label="breadcrumb" className="mb-4">
              <ol className="flex items-center gap-1 text-xs text-white/80">
                <li><Link href="/" className="hover:text-white">{tComum('inicio')}</Link></li>
                <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
                <li aria-current="page">{tComum('trilha')}</li>
              </ol>
            </nav>
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-turquesa">{t('sobretitulo')}</p>
            <h1 className="mt-2 text-3xl sm:text-5xl font-bold text-white tracking-tight">{t('titulo')}</h1>
            <p className="mt-4 max-w-2xl text-base sm:text-lg text-slate-200">{t('subtitulo')}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/buscar"
                className="inline-flex items-center gap-2 rounded-xl bg-turquesa hover:bg-turquesa/90 text-marinho text-sm font-semibold px-5 py-3 transition-colors"
              >
                {tComum('ctaBotao')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {menorPreco != null && (
                <span className="rounded-full bg-white/15 backdrop-blur px-4 py-2 text-sm font-medium text-white">
                  {tComum('aPartirDe', { valor: f.moeda(menorPreco) })}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Passeios disponíveis */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-marinho">{tComum('disponiveisTitulo')}</h2>
              <p className="mt-2 text-slate-600">{tComum('disponiveisTexto')}</p>
            </div>
            <Link href="/buscar" className="hidden md:inline-flex items-center gap-1.5 text-sm font-medium text-marinho hover:text-turquesa-escuro">
              {tComum('verTodos')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {roteiros.length > 0 ? (
            <GradeRoteiros roteiros={roteiros} />
          ) : (
            <p className="rounded-2xl bg-slate-50 px-6 py-8 text-center text-slate-600">
              {tComum('vazio')}{' '}
              <Link href="/buscar" className="font-semibold text-marinho underline underline-offset-2">{tComum('verTodos')}</Link>
            </p>
          )}
        </section>

        {/* Por que */}
        <section className="bg-slate-50">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 text-slate-700 leading-relaxed">
            <h2 className="text-2xl sm:text-3xl font-bold text-marinho">{t('introTitulo')}</h2>
            <p className="mt-5">{t('intro1')}</p>
            <p className="mt-4">{t('intro2')}</p>
            <p className="mt-4">{t('intro3')}</p>
          </div>
        </section>

        {/* Como funciona */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="text-2xl sm:text-3xl font-bold text-marinho text-center">{tComum('comoFuncionaTitulo')}</h2>
          <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {passos.map(({ chave, icone: Icone }, i) => (
              <li key={chave} className="rounded-2xl border border-slate-100 shadow-sm p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-marinho text-white">
                    <Icone className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-semibold text-turquesa-escuro">{i + 1}</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-marinho">{tComum(`passos.${chave}.titulo`)}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{tComum(`passos.${chave}.texto`)}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Destinos (guias) */}
        {destinos.length > 0 && <section className="bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <h2 className="text-2xl sm:text-3xl font-bold text-marinho">{tComum('destinosTitulo')}</h2>
            <p className="mt-2 text-slate-600">{tComum('destinosTexto')}</p>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinos.map((p) => (
                <Link
                  key={p.slug}
                  href={`/passeios/${p.slug}`}
                  className="group rounded-2xl overflow-hidden bg-white border border-slate-100 shadow-sm hover:shadow-lg transition-shadow"
                >
                  <div className="relative h-44 bg-slate-100">
                    {p.imagem && (
                      <Image
                        src={p.imagem}
                        alt={p.alt}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    )}
                  </div>
                  <div className="p-5">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-marinho">
                      <MapPin className="h-3.5 w-3.5" />
                      {p.local}
                    </span>
                    <h3 className="mt-2 font-semibold text-marinho group-hover:text-turquesa-escuro transition-colors">
                      {p.tituloCurto}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2">{p.resumo}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-marinho">
                      {tComum('lerGuia')}
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>}

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <h2 className="text-2xl sm:text-3xl font-bold text-marinho">{tComum('faqTitulo')}</h2>
          <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
            {perguntas.map((p) => (
              <details key={p.pergunta} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-marinho">
                  <h3 className="text-base">{p.pergunta}</h3>
                  <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-slate-600 leading-relaxed">{p.resposta}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pb-16">
          <div className="rounded-2xl bg-marinho text-center px-6 py-10 sm:px-12">
            <h2 className="text-white text-xl sm:text-2xl font-semibold">{tComum('ctaTitulo')}</h2>
            <p className="mt-3 text-slate-300">{tComum('ctaTexto')}</p>
            <Link
              href="/buscar"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-marinho text-sm font-semibold px-6 py-3 transition-colors"
            >
              {tComum('ctaBotao')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {outras.length > 0 && (
            <p className="mt-8 text-center text-sm text-slate-600">
              {tComum('vejaTambem')}:{' '}
              {outras.map((r, i) => (
                <span key={r.regiao}>
                  {i > 0 && ' · '}
                  <OutraRegiao regiao={r.regiao} />
                </span>
              ))}
            </p>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

async function OutraRegiao({ regiao }: { regiao: RegiaoLancha }) {
  const t = await getTranslations(`PasseioDeLancha.${regiao}`);
  return (
    <Link href={`/passeio-de-lancha/${regiao}`} className="font-semibold text-marinho underline underline-offset-2 hover:text-turquesa-escuro">
      {t('titulo')}
    </Link>
  );
}
