import { IDIOMAS, IDIOMA_PADRAO, type Idioma } from '@/i18n/config';
import type { RegiaoLancha } from '@/lib/passeio-de-lancha';

/**
 * Experiências (Conteúdo do site → Experiências, SPEC §131) — modelo puro, sem servidor:
 * usado pelo formulário do admin (validação ao vivo) e pelo servidor (validação final).
 *
 * Textos nos 3 idiomas do site. pt-BR é obrigatório; inglês e espanhol são opcionais e,
 * campo a campo, o que faltar aparece em português.
 *
 * Texto corrido (parágrafos, itens de lista, destaques, respostas) aceita marcação simples:
 * `**negrito**`, `*itálico*` e `[texto do link](/caminho ou https://…)`.
 */

export const STATUS_EXPERIENCIA = ['rascunho', 'publicado'] as const;
export type StatusExperiencia = (typeof STATUS_EXPERIENCIA)[number];

export const REGIOES_PILAR: { valor: RegiaoLancha; rotulo: string }[] = [
  { valor: 'florianopolis', rotulo: 'Passeio de lancha em Florianópolis' },
  { valor: 'santa-catarina', rotulo: 'Passeio de lancha em Santa Catarina' },
];

export const LIMITES = {
  slug: 100,
  titulo: 140,
  tituloCurto: 90,
  resumo: 320,
  seoTitulo: 70,
  metaDescricao: 300,
  altCapa: 160,
  palavrasChave: 12,
  palavraChave: 60,
  destino: 120,
  cidade: 80,
  termos: 10,
  termo: 60,
  blocos: 120,
  paragrafo: 6000,
  tituloBloco: 160,
  itensLista: 30,
  itemLista: 1500,
  alt: 160,
  legenda: 300,
  faqItens: 20,
  faqPergunta: 250,
  faqResposta: 2000,
} as const;

/** Tamanhos que o Google mostra inteiros no resultado da busca. */
export const SEO_TITULO_IDEAL = 60;
export const META_DESCRICAO_IDEAL = 155;

export type TextoIdiomas = Partial<Record<Idioma, string>>;
export type ListaIdiomas = Partial<Record<Idioma, string[]>>;
export type Pergunta = { pergunta: string; resposta: string };
export type FaqIdiomas = Partial<Record<Idioma, Pergunta[]>>;

export type TextosExperiencia = {
  /** Título da matéria (H1 e cards). */
  titulo: string;
  /** Nome curto para links e navegação ("Passeio de lancha para a Ilha do Campeche"). */
  tituloCurto: string;
  /** Chamada de 1 ou 2 frases (listagem e páginas-pilar). */
  resumo: string;
  /** `<title>` da página, focado na busca. */
  seoTitulo: string;
  /** Meta description (resultado do Google e compartilhamento). */
  metaDescricao: string;
  /** Texto alternativo da imagem de capa. */
  altCapa: string;
  palavrasChave: string[];
};

export type CampoTexto = Exclude<keyof TextosExperiencia, 'palavrasChave'>;
export type TextosPorIdioma = Partial<Record<Idioma, Partial<TextosExperiencia>>>;

export type ImagemRef = { url: string; largura: number | null; altura: number | null };

export const TIPOS_BLOCO = [
  'paragrafo', 'titulo', 'lista', 'imagem', 'video', 'destaque', 'faq', 'porque_boatzy', 'cta',
] as const;
export type TipoBloco = (typeof TIPOS_BLOCO)[number];

export type Bloco =
  | { id: string; tipo: 'paragrafo'; texto: TextoIdiomas }
  | { id: string; tipo: 'titulo'; nivel: 2 | 3; texto: TextoIdiomas }
  | { id: string; tipo: 'lista'; ordenada: boolean; itens: ListaIdiomas }
  | { id: string; tipo: 'imagem'; url: string; largura: number | null; altura: number | null; alt: TextoIdiomas; legenda: TextoIdiomas }
  | { id: string; tipo: 'video'; url: string; titulo: TextoIdiomas; legenda: TextoIdiomas }
  | { id: string; tipo: 'destaque'; titulo: TextoIdiomas; texto: TextoIdiomas }
  | { id: string; tipo: 'faq'; titulo: TextoIdiomas; itens: FaqIdiomas }
  | { id: string; tipo: 'porque_boatzy'; titulo: TextoIdiomas; intro: TextoIdiomas }
  | { id: string; tipo: 'cta'; titulo: TextoIdiomas; texto: TextoIdiomas };

/** Nome e explicação de cada tipo de bloco (admin). */
export const INFO_BLOCO: Record<TipoBloco, { nome: string; dica: string }> = {
  paragrafo: { nome: 'Parágrafo', dica: 'Texto corrido. Aceita **negrito**, *itálico* e [links](/buscar).' },
  titulo: { nome: 'Título de seção', dica: 'Subtítulo (H2 ou H3): organiza a matéria e ajuda o Google a entender o assunto.' },
  lista: { nome: 'Lista', dica: 'Um item por linha. Pode ser com marcadores ou numerada.' },
  imagem: { nome: 'Imagem', dica: 'Foto no meio do texto, com texto alternativo (acessibilidade e Google Imagens).' },
  video: { nome: 'Vídeo', dica: 'Link do YouTube ou do Vimeo. O vídeo só carrega quando a pessoa clica (página mais rápida).' },
  destaque: { nome: 'Destaque', dica: 'Caixa em destaque para uma dica ou informação importante.' },
  faq: { nome: 'Perguntas frequentes', dica: 'Perguntas e respostas. Também vão para o Google como dados estruturados (FAQ).' },
  porque_boatzy: { nome: '"Por que o Boatzy"', dica: 'Título e introdução próprios + a lista padrão de vantagens do Boatzy (traduzida).' },
  cta: { nome: 'Chamada final', dica: 'Caixa com título, texto e o botão "Buscar embarcações".' },
};

// ─── Leitura por idioma (com volta ao português) ─────────────────────────────

const limpo = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function textoNoIdioma(t: TextoIdiomas | undefined, idioma: Idioma): string {
  return limpo(t?.[idioma]) || limpo(t?.[IDIOMA_PADRAO]);
}

export function listaNoIdioma(t: ListaIdiomas | undefined, idioma: Idioma): string[] {
  const doIdioma = (t?.[idioma] ?? []).map(limpo).filter(Boolean);
  return doIdioma.length ? doIdioma : (t?.[IDIOMA_PADRAO] ?? []).map(limpo).filter(Boolean);
}

export function faqNoIdioma(t: FaqIdiomas | undefined, idioma: Idioma): Pergunta[] {
  const validas = (lista: Pergunta[] | undefined) =>
    (lista ?? []).map((p) => ({ pergunta: limpo(p.pergunta), resposta: limpo(p.resposta) })).filter((p) => p.pergunta && p.resposta);
  const doIdioma = validas(t?.[idioma]);
  return doIdioma.length ? doIdioma : validas(t?.[IDIOMA_PADRAO]);
}

export function textosNoIdioma(textos: TextosPorIdioma, idioma: Idioma): TextosExperiencia {
  const no = textos[idioma] ?? {};
  const pt = textos[IDIOMA_PADRAO] ?? {};
  const campo = (c: CampoTexto) => limpo(no[c]) || limpo(pt[c]);
  const chaves = (no.palavrasChave ?? []).filter(Boolean).length ? no.palavrasChave! : pt.palavrasChave ?? [];
  return {
    titulo: campo('titulo'),
    tituloCurto: campo('tituloCurto') || campo('titulo'),
    resumo: campo('resumo'),
    seoTitulo: campo('seoTitulo') || campo('titulo'),
    metaDescricao: campo('metaDescricao') || campo('resumo'),
    altCapa: campo('altCapa') || campo('titulo'),
    palavrasChave: chaves.map(limpo).filter(Boolean),
  };
}

/** "Florianópolis, SC" (badge de localidade). */
export function localDe(e: { cidade: string; uf: string }): string {
  return [e.cidade.trim(), e.uf.trim()].filter(Boolean).join(', ');
}

// ─── Texto corrido ───────────────────────────────────────────────────────────

/** Tira a marcação simples (`**`, `*`, links) — meta description, contagem de palavras. */
export function textoPlano(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Todo o texto visível da matéria num idioma (contagem de palavras / tempo de leitura). */
export function textoCorrido(blocos: Bloco[], idioma: Idioma): string {
  const partes: string[] = [];
  for (const b of blocos) {
    switch (b.tipo) {
      case 'paragrafo':
      case 'titulo':
        partes.push(textoNoIdioma(b.texto, idioma));
        break;
      case 'lista':
        partes.push(...listaNoIdioma(b.itens, idioma));
        break;
      case 'destaque':
        partes.push(textoNoIdioma(b.titulo, idioma), textoNoIdioma(b.texto, idioma));
        break;
      case 'faq':
        for (const p of faqNoIdioma(b.itens, idioma)) partes.push(p.pergunta, p.resposta);
        break;
      case 'porque_boatzy':
      case 'cta':
        partes.push(textoNoIdioma(b.titulo, idioma));
        break;
      default:
        break;
    }
  }
  return textoPlano(partes.filter(Boolean).join(' '));
}

export function contarPalavras(texto: string): number {
  return texto ? texto.split(/\s+/).filter(Boolean).length : 0;
}

/** Minutos de leitura (~200 palavras por minuto; mínimo 1). */
export function minutosDeLeitura(palavras: number): number {
  return Math.max(1, Math.round(palavras / 200));
}

// ─── Slug ────────────────────────────────────────────────────────────────────

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function slugificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITES.slug)
    .replace(/-+$/g, '');
}

export function slugValido(slug: string): boolean {
  return SLUG.test(slug) && slug.length <= LIMITES.slug;
}

// ─── Vídeo ───────────────────────────────────────────────────────────────────

export type VideoInfo = {
  provedor: 'youtube' | 'vimeo';
  id: string;
  /** URL do player (iframe). */
  embed: string;
  /** Página do vídeo no provedor. */
  pagina: string;
  /** Miniatura pública (YouTube). Vimeo não tem miniatura sem a API. */
  miniatura: string | null;
};

/** Lê links do YouTube (watch, youtu.be, shorts, embed, live) e do Vimeo. null = não reconhecido. */
export function videoDeUrl(url: string): VideoInfo | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www\.|m\.|music\.)/, '');

  let yt: string | null = null;
  if (host === 'youtu.be') yt = u.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') yt = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      yt = m?.[1] ?? null;
    }
  }
  if (yt && /^[A-Za-z0-9_-]{11}$/.test(yt)) {
    return {
      provedor: 'youtube',
      id: yt,
      embed: `https://www.youtube-nocookie.com/embed/${yt}`,
      pagina: `https://www.youtube.com/watch?v=${yt}`,
      miniatura: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`,
    };
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = u.pathname.match(/(?:^|\/)(\d{6,12})(?:\/|$)/);
    if (m) {
      return {
        provedor: 'vimeo',
        id: m[1],
        embed: `https://player.vimeo.com/video/${m[1]}`,
        pagina: `https://vimeo.com/${m[1]}`,
        miniatura: null,
      };
    }
  }
  return null;
}

// ─── Dados do cadastro ───────────────────────────────────────────────────────

export type DadosExperiencia = {
  slug: string;
  status: StatusExperiencia;
  ordem: number;
  mostrarNaHome: boolean;
  regioesPilar: RegiaoLancha[];
  destino: string;
  cidade: string;
  uf: string;
  latitude: number | null;
  longitude: number | null;
  termosRoteiros: string[];
  imagemCapa: ImagemRef | null;
  imagemOg: ImagemRef | null;
  textos: TextosPorIdioma;
  blocos: Bloco[];
};

export function novoIdBloco(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function blocoVazio(tipo: TipoBloco): Bloco {
  const id = novoIdBloco();
  switch (tipo) {
    case 'paragrafo': return { id, tipo, texto: {} };
    case 'titulo': return { id, tipo, nivel: 2, texto: {} };
    case 'lista': return { id, tipo, ordenada: false, itens: {} };
    case 'imagem': return { id, tipo, url: '', largura: null, altura: null, alt: {}, legenda: {} };
    case 'video': return { id, tipo, url: '', titulo: {}, legenda: {} };
    case 'destaque': return { id, tipo, titulo: {}, texto: {} };
    case 'faq': return { id, tipo, titulo: {}, itens: {} };
    case 'porque_boatzy': return { id, tipo, titulo: {}, intro: {} };
    case 'cta': return { id, tipo, titulo: {}, texto: {} };
  }
}

/** URLs de todas as imagens da matéria (capa, compartilhamento e blocos). */
export function urlsDeImagens(d: Pick<DadosExperiencia, 'imagemCapa' | 'imagemOg' | 'blocos'>): string[] {
  const urls = [d.imagemCapa?.url, d.imagemOg?.url, ...d.blocos.map((b) => (b.tipo === 'imagem' ? b.url : null))];
  return [...new Set(urls.filter((u): u is string => !!u))];
}

// ─── Normalização e validação ────────────────────────────────────────────────

type Objeto = Record<string, unknown>;
const ehObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : '');
const linha = (v: unknown, max: number) => texto(v, max).replace(/\s+/g, ' ');
const inteiroOuNulo = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 100_000 ? v : null);

function textoIdiomas(v: unknown, max: number, umaLinha = false): TextoIdiomas {
  const o = ehObjeto(v) ? v : {};
  const r: TextoIdiomas = {};
  for (const i of IDIOMAS) {
    const s = umaLinha ? linha(o[i], max) : texto(o[i], max);
    if (s) r[i] = s;
  }
  return r;
}

function listaIdiomas(v: unknown): ListaIdiomas {
  const o = ehObjeto(v) ? v : {};
  const r: ListaIdiomas = {};
  for (const i of IDIOMAS) {
    const itens = (Array.isArray(o[i]) ? o[i] : []).map((x) => linha(x, LIMITES.itemLista)).filter(Boolean).slice(0, LIMITES.itensLista);
    if (itens.length) r[i] = itens;
  }
  return r;
}

function faqIdiomas(v: unknown): FaqIdiomas {
  const o = ehObjeto(v) ? v : {};
  const r: FaqIdiomas = {};
  for (const i of IDIOMAS) {
    const itens = (Array.isArray(o[i]) ? o[i] : [])
      .filter(ehObjeto)
      .map((p) => ({ pergunta: linha(p.pergunta, LIMITES.faqPergunta), resposta: texto(p.resposta, LIMITES.faqResposta) }))
      .filter((p) => p.pergunta || p.resposta)
      .slice(0, LIMITES.faqItens);
    if (itens.length) r[i] = itens;
  }
  return r;
}

function imagemRef(v: unknown): ImagemRef | null {
  if (!ehObjeto(v)) return null;
  const url = linha(v.url, 1000);
  return url ? { url, largura: inteiroOuNulo(v.largura), altura: inteiroOuNulo(v.altura) } : null;
}

function normalizarBloco(v: unknown): Bloco | null {
  if (!ehObjeto(v) || !(TIPOS_BLOCO as readonly string[]).includes(v.tipo as string)) return null;
  const id = typeof v.id === 'string' && /^[a-z0-9]{4,16}$/i.test(v.id) ? v.id : novoIdBloco();
  const tipo = v.tipo as TipoBloco;
  switch (tipo) {
    case 'paragrafo': return { id, tipo, texto: textoIdiomas(v.texto, LIMITES.paragrafo) };
    case 'titulo': return { id, tipo, nivel: v.nivel === 3 ? 3 : 2, texto: textoIdiomas(v.texto, LIMITES.tituloBloco, true) };
    case 'lista': return { id, tipo, ordenada: v.ordenada === true, itens: listaIdiomas(v.itens) };
    case 'imagem': return {
      id, tipo, url: linha(v.url, 1000), largura: inteiroOuNulo(v.largura), altura: inteiroOuNulo(v.altura),
      alt: textoIdiomas(v.alt, LIMITES.alt, true), legenda: textoIdiomas(v.legenda, LIMITES.legenda, true),
    };
    case 'video': return {
      id, tipo, url: linha(v.url, 500), titulo: textoIdiomas(v.titulo, LIMITES.tituloBloco, true),
      legenda: textoIdiomas(v.legenda, LIMITES.legenda, true),
    };
    case 'destaque': return { id, tipo, titulo: textoIdiomas(v.titulo, LIMITES.tituloBloco, true), texto: textoIdiomas(v.texto, LIMITES.paragrafo) };
    case 'faq': return { id, tipo, titulo: textoIdiomas(v.titulo, LIMITES.tituloBloco, true), itens: faqIdiomas(v.itens) };
    case 'porque_boatzy': return { id, tipo, titulo: textoIdiomas(v.titulo, LIMITES.tituloBloco, true), intro: textoIdiomas(v.intro, LIMITES.paragrafo) };
    case 'cta': return { id, tipo, titulo: textoIdiomas(v.titulo, LIMITES.tituloBloco, true), texto: textoIdiomas(v.texto, LIMITES.legenda) };
  }
}

function textosPorIdioma(v: unknown): TextosPorIdioma {
  const o = ehObjeto(v) ? v : {};
  const r: TextosPorIdioma = {};
  for (const i of IDIOMAS) {
    const t = ehObjeto(o[i]) ? (o[i] as Objeto) : {};
    const chaves = (Array.isArray(t.palavrasChave) ? t.palavrasChave : [])
      .map((x) => linha(x, LIMITES.palavraChave))
      .filter(Boolean);
    const item: Partial<TextosExperiencia> = {
      titulo: linha(t.titulo, LIMITES.titulo),
      tituloCurto: linha(t.tituloCurto, LIMITES.tituloCurto),
      resumo: linha(t.resumo, LIMITES.resumo),
      seoTitulo: linha(t.seoTitulo, LIMITES.seoTitulo),
      metaDescricao: linha(t.metaDescricao, LIMITES.metaDescricao),
      altCapa: linha(t.altCapa, LIMITES.altCapa),
      palavrasChave: [...new Set(chaves)].slice(0, LIMITES.palavrasChave),
    };
    const temAlgo = Object.values(item).some((x) => (Array.isArray(x) ? x.length > 0 : !!x));
    if (temAlgo) r[i] = item;
  }
  return r;
}

/** Limpa o que veio do formulário (corta tamanhos, descarta o que não é do formato). */
export function normalizarExperiencia(v: unknown): DadosExperiencia {
  const o = ehObjeto(v) ? v : {};
  const regioes = (Array.isArray(o.regioesPilar) ? o.regioesPilar : []).filter(
    (r): r is RegiaoLancha => REGIOES_PILAR.some((p) => p.valor === r),
  );
  const coord = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : null);
  const termos = (Array.isArray(o.termosRoteiros) ? o.termosRoteiros : [])
    .map((x) => linha(x, LIMITES.termo).toLowerCase())
    .filter(Boolean);
  return {
    slug: linha(o.slug, LIMITES.slug + 20).toLowerCase(),
    status: o.status === 'publicado' ? 'publicado' : 'rascunho',
    ordem: typeof o.ordem === 'number' && Number.isInteger(o.ordem) ? Math.min(Math.max(o.ordem, 0), 9999) : 0,
    mostrarNaHome: o.mostrarNaHome !== false,
    regioesPilar: [...new Set(regioes)],
    destino: linha(o.destino, LIMITES.destino),
    cidade: linha(o.cidade, LIMITES.cidade),
    uf: linha(o.uf, 2).toUpperCase(),
    latitude: coord(o.latitude),
    longitude: coord(o.longitude),
    termosRoteiros: [...new Set(termos)].slice(0, LIMITES.termos),
    imagemCapa: imagemRef(o.imagemCapa),
    imagemOg: imagemRef(o.imagemOg),
    textos: textosPorIdioma(o.textos),
    blocos: (Array.isArray(o.blocos) ? o.blocos : []).map(normalizarBloco).filter((b): b is Bloco => b !== null),
  };
}

export type ErroExperiencia = { campo: string; mensagem: string };

/**
 * Problemas que impedem salvar. Rascunho: só o mínimo (título, slug, destino e formatos).
 * Publicar: a matéria completa em português — o que o Google e o visitante vão ver.
 * `imagemAceita` (servidor) confere se a imagem é do armazenamento do Boatzy ou do site.
 */
export function errosExperiencia(
  d: DadosExperiencia,
  imagemAceita: (url: string) => boolean = () => true,
): ErroExperiencia[] {
  const erros: ErroExperiencia[] = [];
  const add = (campo: string, mensagem: string) => erros.push({ campo, mensagem });
  const pt = d.textos[IDIOMA_PADRAO] ?? {};
  const publicar = d.status === 'publicado';

  if (!slugValido(d.slug)) add('slug', 'Endereço inválido: use letras minúsculas, números e hífens (ex.: ilha-do-campeche).');
  if (!pt.titulo || pt.titulo.length < 5) add('titulo', 'Escreva o título em português (mínimo de 5 caracteres).');
  if (!d.destino) add('destino', 'Informe o destino (ex.: Ilha do Campeche).');
  if (d.uf && !/^[A-Z]{2}$/.test(d.uf)) add('uf', 'UF com 2 letras (ex.: SC).');
  if ((d.latitude === null) !== (d.longitude === null)) add('coordenadas', 'Informe latitude e longitude juntas (ou deixe as duas em branco).');
  if (d.latitude !== null && (d.latitude < -90 || d.latitude > 90)) add('coordenadas', 'Latitude fora do intervalo (-90 a 90).');
  if (d.longitude !== null && (d.longitude < -180 || d.longitude > 180)) add('coordenadas', 'Longitude fora do intervalo (-180 a 180).');
  if (d.blocos.length > LIMITES.blocos) add('blocos', `No máximo ${LIMITES.blocos} blocos por matéria.`);

  for (const img of [d.imagemCapa, d.imagemOg]) {
    if (img && !imagemAceita(img.url)) add('imagens', 'Uma das imagens não foi enviada corretamente. Envie de novo.');
  }

  d.blocos.forEach((b, i) => {
    const n = `Bloco ${i + 1} (${INFO_BLOCO[b.tipo].nome})`;
    if (b.tipo === 'imagem' && b.url && !imagemAceita(b.url)) add(`bloco:${b.id}`, `${n}: a imagem não foi enviada corretamente. Envie de novo.`);
    if (b.tipo === 'video' && b.url && !videoDeUrl(b.url)) add(`bloco:${b.id}`, `${n}: link não reconhecido. Use um link do YouTube ou do Vimeo.`);
  });

  if (!publicar) return erros;

  const obrigatorio: [CampoTexto, string][] = [
    ['tituloCurto', 'título curto'],
    ['resumo', 'resumo'],
    ['seoTitulo', 'título para o Google'],
    ['metaDescricao', 'descrição para o Google'],
    ['altCapa', 'texto alternativo da capa'],
  ];
  for (const [campo, nome] of obrigatorio) {
    if (!pt[campo]) add(campo, `Para publicar, preencha o ${nome} em português.`);
  }
  if (!d.imagemCapa) add('imagemCapa', 'Para publicar, envie a imagem de capa.');
  if (!d.blocos.some((b) => b.tipo === 'paragrafo' && textoNoIdioma(b.texto, IDIOMA_PADRAO))) {
    add('blocos', 'Para publicar, a matéria precisa de pelo menos um parágrafo de texto.');
  }

  d.blocos.forEach((b, i) => {
    const n = `Bloco ${i + 1} (${INFO_BLOCO[b.tipo].nome})`;
    const campo = `bloco:${b.id}`;
    switch (b.tipo) {
      case 'paragrafo':
      case 'titulo':
        if (!textoNoIdioma(b.texto, IDIOMA_PADRAO)) add(campo, `${n}: está vazio em português.`);
        break;
      case 'lista':
        if (!listaNoIdioma(b.itens, IDIOMA_PADRAO).length) add(campo, `${n}: escreva pelo menos um item em português.`);
        break;
      case 'imagem':
        if (!b.url) add(campo, `${n}: envie a imagem.`);
        if (!textoNoIdioma(b.alt, IDIOMA_PADRAO)) add(campo, `${n}: escreva o texto alternativo em português.`);
        break;
      case 'video':
        if (!b.url) add(campo, `${n}: cole o link do vídeo.`);
        if (!textoNoIdioma(b.titulo, IDIOMA_PADRAO)) add(campo, `${n}: escreva o título do vídeo em português.`);
        break;
      case 'destaque':
        if (!textoNoIdioma(b.texto, IDIOMA_PADRAO)) add(campo, `${n}: escreva o texto em português.`);
        break;
      case 'faq':
        if (!faqNoIdioma(b.itens, IDIOMA_PADRAO).length) add(campo, `${n}: escreva pelo menos uma pergunta com resposta em português.`);
        break;
      case 'porque_boatzy':
      case 'cta':
        if (!textoNoIdioma(b.titulo, IDIOMA_PADRAO)) add(campo, `${n}: escreva o título em português.`);
        break;
    }
  });
  return erros;
}

/** Quantos campos de texto da matéria ainda estão sem tradução no idioma (indicador do admin). */
export function pendenciasTraducao(d: DadosExperiencia, idioma: Idioma): number {
  if (idioma === IDIOMA_PADRAO) return 0;
  const t = d.textos[idioma] ?? {};
  const pt = d.textos[IDIOMA_PADRAO] ?? {};
  let faltam = (['titulo', 'tituloCurto', 'resumo', 'seoTitulo', 'metaDescricao', 'altCapa'] as CampoTexto[])
    .filter((c) => pt[c] && !t[c]).length;
  const falta = (x: TextoIdiomas) => !!x[IDIOMA_PADRAO] && !x[idioma];
  for (const b of d.blocos) {
    switch (b.tipo) {
      case 'paragrafo':
      case 'titulo':
        if (falta(b.texto)) faltam++;
        break;
      case 'lista':
        if (b.itens[IDIOMA_PADRAO]?.length && !b.itens[idioma]?.length) faltam++;
        break;
      case 'imagem':
        if (falta(b.alt)) faltam++;
        break;
      case 'video':
        if (falta(b.titulo)) faltam++;
        break;
      case 'destaque':
        if (falta(b.texto)) faltam++;
        break;
      case 'faq':
        if (b.itens[IDIOMA_PADRAO]?.length && !b.itens[idioma]?.length) faltam++;
        break;
      case 'porque_boatzy':
      case 'cta':
        if (falta(b.titulo)) faltam++;
        break;
    }
  }
  return faltam;
}
