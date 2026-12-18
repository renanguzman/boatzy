import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { IDIOMA_PADRAO, LOCALE_OPEN_GRAPH, isIdioma } from '@/i18n/config';

/**
 * SEO do site público (SPEC §123): domínio canônico, metadados por página
 * (título, descrição, canonical, Open Graph e Twitter) e dados das redes sociais.
 *
 * O domínio canônico é `https://boatzy.app` (sem www — o www redireciona para ele).
 * Não usa `NEXT_PUBLIC_APP_URL`: essa variável aponta para localhost no
 * desenvolvimento e pode estar com www na Vercel (é a base dos links de e-mail/auth).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://boatzy.app').trim().replace(/\/+$/, '');

export const NOME_SITE = 'Boatzy';

/** Imagem de compartilhamento padrão (1200×630, ~160 KB — WhatsApp/Facebook/Instagram). */
export const IMAGEM_OG_PADRAO = '/images/og/boatzy.jpg';

/** URL absoluta no domínio canônico (aceita caminho relativo ou URL completa). */
export function urlAbsoluta(caminho: string): string {
  if (/^https?:\/\//i.test(caminho)) return caminho;
  return `${SITE_URL}${caminho.startsWith('/') ? '' : '/'}${caminho}`;
}

/** Texto corrido em uma linha, cortado em `max` caracteres (meta description ~155). */
export function resumirTexto(texto: string | null | undefined, max = 155): string {
  const limpo = (texto ?? '').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return limpo;
  return `${limpo.slice(0, max - 1).replace(/\s+\S*$/, '').trimEnd()}…`;
}

/**
 * Perfis oficiais nas redes sociais. Vão no rodapé e no `sameAs` da organização
 * (liga o site aos perfis para o Google/Meta). A env sobrescreve; vazios = não aparecem.
 */
export const REDES_SOCIAIS = {
  instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL?.trim() || 'https://www.instagram.com/boatzy.app',
  facebook: process.env.NEXT_PUBLIC_FACEBOOK_URL?.trim() || 'https://www.facebook.com/profile.php?id=61596435144822',
  youtube: process.env.NEXT_PUBLIC_YOUTUBE_URL?.trim() || '',
  tiktok: process.env.NEXT_PUBLIC_TIKTOK_URL?.trim() || '',
};

export function perfisSociais(): string[] {
  return Object.values(REDES_SOCIAIS).filter(Boolean);
}

export type ImagemSeo = { url: string; alt?: string; width?: number; height?: number };

/**
 * Metadados completos de uma página pública. O Next substitui o `openGraph` do
 * layout inteiro quando a página define o seu (não mescla), então tudo que o
 * compartilhamento precisa (site, idioma, imagem) é repetido aqui.
 */
export async function metadadosPagina(opts: {
  titulo: string;
  descricao: string;
  /** Caminho canônico, sem query (ex.: `/passeios/ilha-do-campeche`). */
  caminho: string;
  imagem?: ImagemSeo | null;
  tipo?: 'website' | 'article';
  /** false = noindex (a página continua acessível, só fica fora da busca). */
  indexar?: boolean;
  /** `<meta name="keywords">` (o Google ignora; Bing e outros buscadores ainda leem). */
  palavrasChave?: string[];
  /** Matéria (`tipo: 'article'`): datas, seção e tags do Open Graph. */
  artigo?: { publicadoEm?: string | null; atualizadoEm?: string | null; secao?: string; tags?: string[] };
}): Promise<Metadata> {
  const locale = await getLocale();
  const descricao = resumirTexto(opts.descricao, 160);
  const imagem: ImagemSeo = opts.imagem?.url
    ? opts.imagem
    : { url: IMAGEM_OG_PADRAO, width: 1200, height: 630, alt: opts.titulo };
  const og = {
    title: opts.titulo,
    description: descricao,
    url: opts.caminho,
    siteName: NOME_SITE,
    locale: LOCALE_OPEN_GRAPH[isIdioma(locale) ? locale : IDIOMA_PADRAO],
    images: [{ ...imagem, alt: imagem.alt ?? opts.titulo }],
  };
  const artigo = opts.artigo;
  return {
    title: { absolute: opts.titulo },
    description: descricao,
    ...(opts.palavrasChave?.length ? { keywords: opts.palavrasChave } : {}),
    alternates: { canonical: opts.caminho },
    openGraph: opts.tipo === 'article'
      ? {
          ...og,
          type: 'article',
          ...(artigo?.publicadoEm ? { publishedTime: artigo.publicadoEm } : {}),
          ...(artigo?.atualizadoEm ? { modifiedTime: artigo.atualizadoEm } : {}),
          ...(artigo?.secao ? { section: artigo.secao } : {}),
          ...(artigo?.tags?.length ? { tags: artigo.tags } : {}),
          authors: [NOME_SITE],
        }
      : { ...og, type: 'website' },
    twitter: {
      card: 'summary_large_image',
      title: opts.titulo,
      description: descricao,
      images: [imagem.url],
    },
    ...(opts.indexar === false ? { robots: { index: false, follow: true } } : {}),
  };
}
