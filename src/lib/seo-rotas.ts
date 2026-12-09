/**
 * Rotas fora da busca (SPEC §123.1): área logada, fluxos de conta/pagamento,
 * APIs, chats e a página de demonstração `/boats`. Usadas no `robots.txt`
 * (src/app/robots.ts) e no header `X-Robots-Tag: noindex` do proxy.
 *
 * Sem dependências de servidor: o proxy também importa este arquivo.
 */
export const ROTAS_PRIVADAS = [
  '/api/',
  '/painel',
  '/administrator',
  '/auth/',
  '/entrar',
  '/recuperar-senha',
  '/redefinir-senha',
  '/verificar-celular',
  '/minha-conta',
  '/minhas-reservas',
  '/minhas-conversas',
  '/favoritos',
  '/notificacoes',
  '/pagar/',
  '/cobrancas/',
  '/reservas/',
  '/boats/',
];

/** Esta rota deve ficar fora dos buscadores? (chats de qualquer página incluídos). */
export function ehRotaPrivada(pathname: string): boolean {
  if (/\/chat(\/|$)/.test(pathname)) return true;
  return ROTAS_PRIVADAS.some((r) =>
    r.endsWith('/') ? pathname.startsWith(r) || pathname === r.slice(0, -1) : pathname === r || pathname.startsWith(`${r}/`),
  );
}
