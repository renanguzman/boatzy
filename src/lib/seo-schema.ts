import { NOME_SITE, SITE_URL, perfisSociais, resumirTexto, urlAbsoluta } from '@/lib/seo';

/**
 * Dados estruturados schema.org (JSON-LD) do site público — SPEC §123.3.
 * Renderizados por `<JsonLd>` (src/components/seo/JsonLd.tsx). Regra do Google:
 * o JSON-LD só pode descrever o que a página mostra (preço, nota, perguntas).
 */

type Json = Record<string, unknown>;

export const ID_ORGANIZACAO = `${SITE_URL}/#organizacao`;
export const ID_SITE = `${SITE_URL}/#site`;

/** Região atendida — Florianópolis e litoral de Santa Catarina. */
const AREA_ATENDIDA = [
  { '@type': 'City', name: 'Florianópolis', containedInPlace: { '@type': 'State', name: 'Santa Catarina' } },
  { '@type': 'State', name: 'Santa Catarina', containedInPlace: { '@type': 'Country', name: 'Brasil' } },
];

export function schemaOrganizacao(descricao: string): Json {
  const sameAs = perfisSociais();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ID_ORGANIZACAO,
    name: NOME_SITE,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: urlAbsoluta('/images/logo.png'), width: 952, height: 817 },
    image: urlAbsoluta('/images/og/boatzy.jpg'),
    description: descricao,
    areaServed: AREA_ATENDIDA,
    knowsAbout: ['Passeios de lancha', 'Aluguel de lancha', 'Passeios de barco', 'Turismo náutico'],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function schemaSite(descricao: string, idioma: string): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': ID_SITE,
    name: NOME_SITE,
    alternateName: ['Boatzy App', 'boatzy.app'],
    url: SITE_URL,
    description: descricao,
    inLanguage: idioma,
    publisher: { '@id': ID_ORGANIZACAO },
  };
}

export function schemaBreadcrumb(itens: { nome: string; caminho: string }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: itens.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.nome,
      item: urlAbsoluta(item.caminho),
    })),
  };
}

export function schemaFaq(perguntas: { pergunta: string; resposta: string }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: perguntas.map((p) => ({
      '@type': 'Question',
      name: p.pergunta,
      acceptedAnswer: { '@type': 'Answer', text: p.resposta },
    })),
  };
}

export function schemaListaItens(nome: string, itens: { nome: string; caminho: string; imagem?: string | null }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: nome,
    numberOfItems: itens.length,
    itemListElement: itens.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.nome,
      url: urlAbsoluta(item.caminho),
      ...(item.imagem ? { image: urlAbsoluta(item.imagem) } : {}),
    })),
  };
}

/** Destino de uma matéria (`about`): lugar turístico com cidade, UF e, se houver, coordenadas. */
export type DestinoSchema = {
  nome: string;
  cidade?: string | null;
  uf?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

function schemaDestino(d: DestinoSchema): Json {
  const endereco = d.cidade || d.uf
    ? {
        address: {
          '@type': 'PostalAddress',
          ...(d.cidade ? { addressLocality: d.cidade } : {}),
          ...(d.uf ? { addressRegion: d.uf } : {}),
          addressCountry: 'BR',
        },
      }
    : {};
  return {
    '@type': 'TouristDestination',
    name: d.nome,
    ...endereco,
    ...(d.latitude != null && d.longitude != null
      ? { geo: { '@type': 'GeoCoordinates', latitude: d.latitude, longitude: d.longitude } }
      : {}),
    ...(d.cidade ? { containedInPlace: { '@type': 'City', name: d.cidade } } : {}),
  };
}

/**
 * Matéria (Conteúdo do site → Experiências, SPEC §131.5): `Article` com datas, autor e editor
 * (a organização), imagens, palavras-chave, destino e os vídeos da página.
 */
export function schemaArtigo(opts: {
  titulo: string;
  descricao: string;
  caminho: string;
  imagens: string[];
  idioma: string;
  destino: DestinoSchema;
  publicadoEm?: string | null;
  atualizadoEm?: string | null;
  palavrasChave?: string[];
  secao?: string;
  palavras?: number;
  videos?: Json[];
}): Json {
  const url = urlAbsoluta(opts.caminho);
  const autor = { '@type': 'Organization', '@id': ID_ORGANIZACAO, name: NOME_SITE, url: SITE_URL };
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#artigo`,
    headline: opts.titulo.slice(0, 110),
    description: opts.descricao,
    image: [...new Set(opts.imagens)].map(urlAbsoluta),
    inLanguage: opts.idioma,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    isPartOf: { '@id': ID_SITE },
    author: autor,
    publisher: { '@id': ID_ORGANIZACAO },
    ...(opts.publicadoEm ? { datePublished: opts.publicadoEm } : {}),
    ...(opts.atualizadoEm ? { dateModified: opts.atualizadoEm } : {}),
    ...(opts.palavrasChave?.length ? { keywords: opts.palavrasChave.join(', ') } : {}),
    ...(opts.secao ? { articleSection: opts.secao } : {}),
    ...(opts.palavras ? { wordCount: opts.palavras } : {}),
    about: schemaDestino(opts.destino),
    contentLocation: schemaDestino(opts.destino),
    ...(opts.videos?.length ? { video: opts.videos } : {}),
  };
}

/** Vídeo incorporado na matéria (YouTube/Vimeo) — `VideoObject` (aparece na aba Vídeos do Google). */
export function schemaVideo(opts: {
  nome: string;
  descricao: string;
  miniatura: string;
  embed: string;
  pagina: string;
  publicadoEm: string;
}): Json {
  return {
    '@type': 'VideoObject',
    name: opts.nome,
    description: opts.descricao,
    thumbnailUrl: [urlAbsoluta(opts.miniatura)],
    uploadDate: opts.publicadoEm,
    embedUrl: opts.embed,
    url: opts.pagina,
    publisher: { '@id': ID_ORGANIZACAO },
  };
}

/** Só o primeiro nome do autor da avaliação vai no JSON-LD. */
function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? '').trim().split(/\s+/)[0] || 'Cliente Boatzy';
}

/**
 * Passeio (roteiro) como `Product` com oferta, nota e avaliações — é o tipo que
 * gera estrelas e preço no resultado do Google. `TouristTrip` entra como tipo
 * adicional (descreve o passeio para buscadores e IAs).
 */
export function schemaRoteiro(opts: {
  id: string;
  nome: string;
  descricao: string | null;
  imagens: string[];
  municipio: string | null;
  uf: string | null;
  tipoEmbarcacao: string | null;
  embarcacao: string | null;
  duracaoHoras: number | null;
  capacidade: number | null;
  /** "A partir de", já com a taxa — o mesmo valor do card. */
  precoMinimo: number | null;
  avaliacaoMedia: number;
  avaliacaoTotal: number;
  avaliacoes: { nota: number; comentario: string | null; autor: string | null; data: string }[];
}): Json {
  const url = urlAbsoluta(`/roteiros/${opts.id}`);
  const local = [opts.municipio, opts.uf].filter(Boolean).join(', ');
  const descricao = resumirTexto(opts.descricao, 500) || opts.nome;
  const produto: Json = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    additionalType: 'https://schema.org/TouristTrip',
    '@id': `${url}#passeio`,
    name: opts.nome,
    description: descricao,
    url,
    sku: opts.id,
    image: opts.imagens.slice(0, 6).map(urlAbsoluta),
    brand: { '@type': 'Brand', name: NOME_SITE },
    category: opts.tipoEmbarcacao ? `Passeio de ${opts.tipoEmbarcacao.toLowerCase()}` : 'Passeio de barco',
    ...(local ? { areaServed: local } : {}),
    additionalProperty: [
      ...(opts.embarcacao ? [{ '@type': 'PropertyValue', name: 'Embarcação', value: opts.embarcacao }] : []),
      ...(opts.duracaoHoras ? [{ '@type': 'PropertyValue', name: 'Duração', value: opts.duracaoHoras, unitCode: 'HUR' }] : []),
      ...(opts.capacidade ? [{ '@type': 'PropertyValue', name: 'Capacidade (pessoas)', value: opts.capacidade }] : []),
      ...(local ? [{ '@type': 'PropertyValue', name: 'Saída', value: local }] : []),
    ],
  };
  if (opts.precoMinimo != null && opts.precoMinimo > 0) {
    produto.offers = {
      '@type': 'Offer',
      url,
      price: Number(opts.precoMinimo.toFixed(2)),
      priceCurrency: 'BRL',
      availability: 'https://schema.org/InStock',
      seller: { '@id': ID_ORGANIZACAO },
    };
  }
  if (opts.avaliacaoTotal > 0) {
    produto.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(opts.avaliacaoMedia.toFixed(1)),
      reviewCount: opts.avaliacaoTotal,
      bestRating: 5,
      worstRating: 1,
    };
    produto.review = opts.avaliacoes.slice(0, 5).map((a) => ({
      '@type': 'Review',
      reviewRating: { '@type': 'Rating', ratingValue: a.nota, bestRating: 5, worstRating: 1 },
      author: { '@type': 'Person', name: primeiroNome(a.autor) },
      datePublished: a.data.slice(0, 10),
      ...(a.comentario ? { reviewBody: a.comentario } : {}),
    }));
  }
  return produto;
}
