import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Lightbulb } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Idioma } from '@/i18n/config';
import {
  faqNoIdioma,
  listaNoIdioma,
  slugificar,
  textoNoIdioma,
  videoDeUrl,
  type Bloco,
} from '@/lib/experiencias/modelo';
import TextoRico from './TextoRico';
import VideoExperiencia from './VideoExperiencia';

/** Corpo de uma experiência (SPEC §131.4): um elemento semântico por bloco. */

const h2Class = 'pt-6 text-2xl sm:text-3xl font-bold text-marinho scroll-mt-24';
const h3Class = 'pt-3 text-xl sm:text-2xl font-semibold text-marinho scroll-mt-24';

/** Tags do texto padrão "Por que o Boatzy" (`ArtigoPasseio.porQue`, com <b>). */
const marcacao = {
  b: (texto: ReactNode) => <strong className="font-semibold text-slate-800">{texto}</strong>,
};

const VANTAGENS = ['transparencia', 'tudoSobreBarco', 'calendario', 'personalize', 'cancelamento', 'pagamento'] as const;

/** Âncoras dos títulos (`#como-chegar`): links diretos para a seção e "saltos" no resultado do Google. */
function ancoras(blocos: Bloco[], idioma: Idioma): Map<string, string> {
  const usadas = new Map<string, number>();
  const mapa = new Map<string, string>();
  for (const b of blocos) {
    if (b.tipo !== 'titulo') continue;
    const base = slugificar(textoNoIdioma(b.texto, idioma)).slice(0, 60) || 'secao';
    const n = (usadas.get(base) ?? 0) + 1;
    usadas.set(base, n);
    mapa.set(b.id, n === 1 ? base : `${base}-${n}`);
  }
  return mapa;
}

export default async function BlocosExperiencia({
  blocos,
  idioma,
  tituloMateria,
}: {
  blocos: Bloco[];
  idioma: Idioma;
  tituloMateria: string;
}) {
  const t = await getTranslations('ArtigoPasseio');
  const ids = ancoras(blocos, idioma);

  return (
    <>
      {blocos.map((b) => {
        switch (b.tipo) {
          case 'paragrafo': {
            const texto = textoNoIdioma(b.texto, idioma);
            return texto ? (
              <div key={b.id} className="space-y-4">
                <TextoRico texto={texto} paragrafos="leading-relaxed" />
              </div>
            ) : null;
          }
          case 'titulo': {
            const texto = textoNoIdioma(b.texto, idioma);
            if (!texto) return null;
            return b.nivel === 3
              ? <h3 key={b.id} id={ids.get(b.id)} className={h3Class}>{texto}</h3>
              : <h2 key={b.id} id={ids.get(b.id)} className={h2Class}>{texto}</h2>;
          }
          case 'lista': {
            const itens = listaNoIdioma(b.itens, idioma);
            if (!itens.length) return null;
            const Lista = b.ordenada ? 'ol' : 'ul';
            return (
              <Lista key={b.id} className={`space-y-3 pl-5 ${b.ordenada ? 'list-decimal' : 'list-disc'}`}>
                {itens.map((item, i) => (
                  <li key={i} className="pl-1"><TextoRico texto={item} /></li>
                ))}
              </Lista>
            );
          }
          case 'imagem': {
            if (!b.url) return null;
            const legenda = textoNoIdioma(b.legenda, idioma);
            return (
              <figure key={b.id} className="space-y-2">
                <div className="relative h-72 w-full overflow-hidden rounded-2xl sm:h-96">
                  <Image
                    src={b.url}
                    alt={textoNoIdioma(b.alt, idioma) || tituloMateria}
                    fill
                    sizes="(min-width: 768px) 768px, 100vw"
                    className="object-cover"
                  />
                </div>
                {legenda && <figcaption className="text-center text-sm text-slate-500">{legenda}</figcaption>}
              </figure>
            );
          }
          case 'video': {
            const video = videoDeUrl(b.url);
            if (!video) return null;
            const titulo = textoNoIdioma(b.titulo, idioma) || tituloMateria;
            const legenda = textoNoIdioma(b.legenda, idioma);
            return (
              <figure key={b.id} className="space-y-2">
                <VideoExperiencia video={video} titulo={titulo} rotuloAssistir={t('assistirVideo', { titulo })} />
                <figcaption className="text-center text-sm text-slate-500">
                  {legenda || titulo}
                  {' · '}
                  <a href={video.pagina} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-marinho">
                    {video.provedor === 'youtube' ? 'YouTube' : 'Vimeo'}
                  </a>
                </figcaption>
              </figure>
            );
          }
          case 'destaque': {
            const texto = textoNoIdioma(b.texto, idioma);
            if (!texto) return null;
            const titulo = textoNoIdioma(b.titulo, idioma);
            return (
              <aside key={b.id} className="flex gap-3 rounded-2xl border border-turquesa/30 bg-turquesa/5 p-5">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-turquesa-escuro" aria-hidden />
                <div className="space-y-2">
                  {titulo && <p className="font-semibold text-marinho">{titulo}</p>}
                  <TextoRico texto={texto} paragrafos="leading-relaxed" />
                </div>
              </aside>
            );
          }
          case 'faq': {
            const perguntas = faqNoIdioma(b.itens, idioma);
            if (!perguntas.length) return null;
            return (
              <section key={b.id} className="space-y-5">
                <h2 className={h2Class}>{textoNoIdioma(b.titulo, idioma) || t('faqTitulo')}</h2>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100">
                  {perguntas.map((p, i) => (
                    <div key={i} className="p-5">
                      <h3 className="font-semibold text-marinho">{p.pergunta}</h3>
                      <div className="mt-2 space-y-2 text-slate-600">
                        <TextoRico texto={p.resposta} paragrafos="leading-relaxed" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          case 'porque_boatzy': {
            const titulo = textoNoIdioma(b.titulo, idioma);
            const intro = textoNoIdioma(b.intro, idioma);
            return (
              <section key={b.id} className="space-y-4">
                {titulo && <h2 className={h2Class}>{titulo}</h2>}
                {intro && <TextoRico texto={intro} paragrafos="leading-relaxed" />}
                <ul className="list-disc space-y-3 pl-5">
                  {VANTAGENS.map((chave) => (
                    <li key={chave} className="pl-1">{t.rich(`porQue.${chave}`, marcacao)}</li>
                  ))}
                </ul>
              </section>
            );
          }
          case 'cta': {
            const titulo = textoNoIdioma(b.titulo, idioma);
            const texto = textoNoIdioma(b.texto, idioma);
            return (
              <div key={b.id} className="rounded-2xl bg-marinho px-6 py-10 text-center sm:px-12">
                {titulo && <p className="text-lg font-semibold italic text-white">{titulo}</p>}
                {texto && <p className="mt-3 text-slate-300"><TextoRico texto={texto} /></p>}
                <Link
                  href="/buscar"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-marinho transition-colors hover:bg-slate-100"
                >
                  {t('buscarEmbarcacoes')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          }
        }
      })}
    </>
  );
}
