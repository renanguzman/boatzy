import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowRight, ChevronRight, Clock, EyeOff } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import JsonLd from '@/components/seo/JsonLd';
import GradeRoteiros from '@/components/passeios/GradeRoteiros';
import BlocosExperiencia from '@/components/experiencias/BlocosExperiencia';
import CartaoExperienciaGrade from '@/components/experiencias/CartaoExperienciaGrade';
import { IDIOMA_PADRAO, isIdioma, type Idioma } from '@/i18n/config';
import { createClient } from '@/lib/supabase/server';
import { checkRoleInDb } from '@/lib/roles';
import { formatarData, dataISONoFuso } from '@/lib/datas';
import { metadadosPagina } from '@/lib/seo';
import { schemaArtigo, schemaBreadcrumb, schemaFaq, schemaVideo } from '@/lib/seo-schema';
import { getRoteirosParaSeo } from '@/lib/roteiros-seo';
import {
  buscarExperienciaPorSlug,
  cartaoExperiencia,
  listarExperienciasPublicadas,
  type Experiencia,
} from '@/lib/experiencias/server';
import {
  contarPalavras,
  faqNoIdioma,
  minutosDeLeitura,
  slugValido,
  textoCorrido,
  textoNoIdioma,
  textoPlano,
  textosNoIdioma,
  urlsDeImagens,
  videoDeUrl,
} from '@/lib/experiencias/modelo';

/**
 * Matéria de experiência (Conteúdo do site → Experiências, SPEC §131.4–5). O conteúdo vem do
 * banco; o endereço `/passeios/<slug>` é o mesmo das antigas páginas fixas (o que o Google já
 * indexou continua valendo). Slug antigo de matéria renomeada → 301 para o atual.
 * Rascunho: só administradores veem, sem indexação.
 */

type Props = { params: Promise<{ slug: string }> };

async function idiomaAtual(): Promise<Idioma> {
  const locale = await getLocale();
  return isIdioma(locale) ? locale : IDIOMA_PADRAO;
}

async function usuarioEhAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return !!user && (await checkRoleInDb(user.id, ['admin']));
}

/** Matéria que a requisição pode ver (publicada, ou rascunho para admin) — ou redireciona/404. */
async function carregar(slug: string): Promise<Experiencia> {
  if (!slugValido(slug)) notFound();
  const r = await buscarExperienciaPorSlug(slug);
  if (!r) notFound();
  if ('redirecionar' in r) permanentRedirect(`/passeios/${r.redirecionar}`);
  if (r.experiencia.status !== 'publicado' && !(await usuarioEhAdmin())) notFound();
  return r.experiencia;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const e = await carregar(slug);
  const [idioma, tNav] = await Promise.all([idiomaAtual(), getTranslations('Navegacao')]);
  const t = textosNoIdioma(e.textos, idioma);
  const imagem = e.imagemOg ?? e.imagemCapa;
  return metadadosPagina({
    titulo: t.seoTitulo,
    descricao: t.metaDescricao,
    caminho: `/passeios/${e.slug}`,
    tipo: 'article',
    imagem: imagem
      ? { url: imagem.url, width: imagem.largura ?? undefined, height: imagem.altura ?? undefined, alt: t.altCapa }
      : null,
    indexar: e.status === 'publicado',
    palavrasChave: t.palavrasChave,
    artigo: { publicadoEm: e.publicadoEm, atualizadoEm: e.atualizadoEm, secao: tNav('experiencias'), tags: t.palavrasChave },
  });
}

export default async function ExperienciaPage({ params }: Props) {
  const { slug } = await params;
  const e = await carregar(slug);
  const idioma = await idiomaAtual();
  const [tArtigo, tNav, tLancha, tExp, todas, roteiros] = await Promise.all([
    getTranslations('ArtigoPasseio'),
    getTranslations('Navegacao'),
    getTranslations('PasseioDeLancha'),
    getTranslations('Experiencias'),
    listarExperienciasPublicadas(),
    getRoteirosParaSeo({ uf: e.uf || undefined, termos: e.termosRoteiros, limite: 3 }),
  ]);

  const t = textosNoIdioma(e.textos, idioma);
  const caminho = `/passeios/${e.slug}`;
  const palavras = contarPalavras(textoCorrido(e.blocos, idioma));
  const minutos = minutosDeLeitura(palavras);
  const publicado = e.publicadoEm ?? e.atualizadoEm;
  const atualizadoNoutroDia = e.publicadoEm && dataISONoFuso(new Date(e.atualizadoEm)) !== dataISONoFuso(new Date(e.publicadoEm));
  const dataLonga = (v: string) => formatarData(v, { day: 'numeric', month: 'long', year: 'numeric' }, idioma);

  // Outras experiências: as seguintes na ordem do admin (circular) — cada matéria liga a outras 3.
  const pos = todas.findIndex((x) => x.id === e.id);
  const outras = [...todas.slice(pos + 1), ...todas.slice(0, Math.max(pos, 0))]
    .filter((x) => x.id !== e.id)
    .slice(0, 3)
    .map((x) => cartaoExperiencia(x, idioma));

  // Dados estruturados: artigo (com vídeos), trilha e perguntas frequentes.
  const videos = e.blocos.flatMap((b) => {
    if (b.tipo !== 'video') return [];
    const v = videoDeUrl(b.url);
    if (!v) return [];
    const miniatura = v.miniatura ?? e.imagemCapa?.url;
    if (!miniatura) return [];
    return [schemaVideo({
      nome: textoNoIdioma(b.titulo, idioma) || t.titulo,
      descricao: textoNoIdioma(b.legenda, idioma) || t.metaDescricao,
      miniatura,
      embed: v.embed,
      pagina: v.pagina,
      publicadoEm: publicado,
    })];
  });
  const perguntas = e.blocos.flatMap((b) => (b.tipo === 'faq' ? faqNoIdioma(b.itens, idioma) : []));

  return (
    <div className="min-h-screen flex flex-col">
      <JsonLd
        dados={[
          schemaArtigo({
            titulo: t.titulo,
            descricao: t.metaDescricao,
            caminho,
            imagens: urlsDeImagens(e),
            idioma,
            destino: { nome: e.destino, cidade: e.cidade, uf: e.uf, latitude: e.latitude, longitude: e.longitude },
            publicadoEm: e.publicadoEm,
            atualizadoEm: e.atualizadoEm,
            palavrasChave: t.palavrasChave,
            secao: tNav('experiencias'),
            palavras,
            videos,
          }),
          schemaBreadcrumb([
            { nome: tLancha('comum.inicio'), caminho: '/' },
            { nome: tNav('experiencias'), caminho: '/experiencias' },
            { nome: t.tituloCurto, caminho },
          ]),
          ...(perguntas.length
            ? [schemaFaq(perguntas.map((p) => ({ pergunta: p.pergunta, resposta: textoPlano(p.resposta) })))]
            : []),
        ]}
      />
      <Header />

      <main className="flex-1 bg-white">
        {e.status !== 'publicado' && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-800 text-sm">
            <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2">
              <EyeOff className="h-4 w-4 shrink-0" />
              {tArtigo('rascunho')}
            </div>
          </div>
        )}

        {/* Capa */}
        <section className="relative h-[50vh] min-h-[360px] flex items-end bg-marinho">
          {e.imagemCapa && <Image src={e.imagemCapa.url} alt={t.altCapa} fill priority sizes="100vw" className="object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-marinho/90 via-marinho/30 to-transparent" />
          <div className="relative z-10 mx-auto max-w-3xl w-full px-4 sm:px-6 lg:px-8 py-10">
            <nav aria-label="breadcrumb" className="mb-3">
              <ol className="flex flex-wrap items-center gap-1 text-xs text-white/80">
                <li><Link href="/" className="hover:text-white">{tLancha('comum.inicio')}</Link></li>
                <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
                <li><Link href="/experiencias" className="hover:text-white">{tNav('experiencias')}</Link></li>
              </ol>
            </nav>
            <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">{t.titulo}</h1>
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-white/80">
              {e.publicadoEm && (
                <time dateTime={e.publicadoEm}>{tArtigo('publicadoEm', { data: dataLonga(e.publicadoEm) })}</time>
              )}
              {atualizadoNoutroDia && (
                <>
                  <span aria-hidden>·</span>
                  <time dateTime={e.atualizadoEm}>{tArtigo('atualizadoEm', { data: dataLonga(e.atualizadoEm) })}</time>
                </>
              )}
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {tArtigo('leitura', { minutos })}
              </span>
            </p>
          </div>
        </section>

        {/* Conteúdo */}
        <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 text-slate-700 leading-relaxed space-y-5">
          <BlocosExperiencia blocos={e.blocos} idioma={idioma} tituloMateria={t.titulo} />
        </article>

        {/* Passeios do destino, outras experiências e páginas-pilar (links internos). */}
        <section className="bg-slate-50 border-t border-slate-100">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
            {roteiros.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <h2 className="text-xl sm:text-2xl font-bold text-marinho">{tLancha('comum.disponiveisTitulo')}</h2>
                  <Link href="/buscar" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-marinho hover:text-turquesa-escuro">
                    {tLancha('comum.verTodos')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <GradeRoteiros roteiros={roteiros} />
              </div>
            )}

            {outras.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <h2 className="text-xl sm:text-2xl font-bold text-marinho">{tArtigo('outrasTitulo')}</h2>
                  <Link href="/experiencias" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-marinho hover:text-turquesa-escuro">
                    {tArtigo('verTodas')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {outras.map((c) => (
                    <CartaoExperienciaGrade key={c.slug} cartao={c} rotuloLer={tExp('lerExperiencia')} />
                  ))}
                </div>
              </div>
            )}

            <p className="text-sm text-slate-600">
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
