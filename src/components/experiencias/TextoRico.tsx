import Link from 'next/link';
import ReactMarkdown, { type Components } from 'react-markdown';
import { SITE_URL } from '@/lib/seo';

/**
 * Texto das experiências (SPEC §131): `**negrito**`, `*itálico*` e `[link](url)`. Qualquer
 * outra marcação vira texto (HTML cru é ignorado pelo react-markdown — sem XSS; ele também
 * neutraliza `javascript:` nos links).
 *
 * Link para o próprio site (`/buscar` ou `https://boatzy.app/...`) navega sem recarregar e passa
 * autoridade entre páginas; link externo abre em nova aba com `rel="noopener noreferrer"`.
 */

function caminhoInterno(href: string): string | null {
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  for (const base of [SITE_URL, SITE_URL.replace('://', '://www.')]) {
    if (href === base) return '/';
    if (href.startsWith(`${base}/`)) return href.slice(base.length);
  }
  return null;
}

const classeLink = 'font-medium text-marinho underline underline-offset-2 decoration-turquesa/60 hover:text-turquesa-escuro';

function componentes(paragrafo: string | null): Components {
  return {
    p: ({ children }) => (paragrafo ? <p className={paragrafo}>{children}</p> : <>{children}</>),
    strong: ({ children }) => <strong className="font-semibold text-slate-800">{children}</strong>,
    em: ({ children }) => <em>{children}</em>,
    a: ({ href, children }) => {
      if (!href) return <>{children}</>;
      const interno = caminhoInterno(href);
      return interno ? (
        <Link href={interno} className={classeLink}>{children}</Link>
      ) : (
        <a href={href} target="_blank" rel="noopener noreferrer" className={classeLink}>{children}</a>
      );
    },
  };
}

const INLINE = componentes(null);

/**
 * `paragrafos`: cada parágrafo do texto (separados por linha em branco) vira um `<p>` com a classe.
 * Sem ela, o texto sai em linha (dentro de um item de lista, título ou legenda).
 */
export default function TextoRico({ texto, paragrafos }: { texto: string; paragrafos?: string }) {
  return (
    <ReactMarkdown
      allowedElements={['p', 'strong', 'em', 'a']}
      unwrapDisallowed
      components={paragrafos ? componentes(paragrafos) : INLINE}
    >
      {texto}
    </ReactMarkdown>
  );
}
