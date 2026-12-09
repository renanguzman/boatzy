import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { HEADER_AREA, isRotaInterna } from '@/i18n/config';
import { HEADER_SOLICITAR_GESTOR } from '@/lib/painel-destino';
import { ehRotaPrivada } from '@/lib/seo-rotas';

const painelPublicRoutes = [
  /^\/painel\/login(\/|$)/,
  /^\/painel\/cadastro(\/|$)/,
  /^\/painel\/auth(\/|$)/,
  /^\/painel\/recuperar-senha(\/|$)/,
  /^\/painel\/redefinir-senha(\/|$)/,
  /^\/api\/painel\/setup-role(\/|$)/,
];

function isPainelPublic(pathname: string) {
  return painelPublicRoutes.some((re) => re.test(pathname));
}

// Área administrativa (/administrator) — única rota pública é o login.
// A validação da role `admin` acontece no layout do grupo (admin), via banco.
const administratorPublicRoutes = [/^\/administrator\/login(\/|$)/];

function isAdministratorPublic(pathname: string) {
  return administratorPublicRoutes.some((re) => re.test(pathname));
}

export async function proxy(request: NextRequest) {
  // Painel e administrador ficam sempre em pt-BR (src/i18n/request.ts). O header
  // só é definido aqui — o que vier do navegador é descartado. Vai junto da
  // request repassada abaixo (`NextResponse.next({ request })`).
  request.headers.delete(HEADER_AREA);
  if (isRotaInterna(request.nextUrl.pathname)) request.headers.set(HEADER_AREA, 'interno');
  // `/painel?solicitar=1`: membro da equipe sem papel de gestor quer ver o pedido de acesso de
  // gestor em vez de ir ao painel da equipe (SPEC §122). Layouts não recebem a query — vai por header.
  request.headers.delete(HEADER_SOLICITAR_GESTOR);
  if (request.nextUrl.pathname === '/painel' && request.nextUrl.searchParams.get('solicitar') === '1') {
    request.headers.set(HEADER_SOLICITAR_GESTOR, '1');
  }

  // Cria a resposta base e o cliente Supabase SSR que lê/escreve cookies.
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Propaga os cookies atualizados tanto na request quanto na response.
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANTE: getUser() é obrigatório aqui para que o middleware
  // possa renovar tokens de sessão expirados nos cookies.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Protege rotas do painel — redireciona para login se não autenticado.
  if (
    pathname.startsWith('/painel') &&
    !isPainelPublic(pathname) &&
    !user
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/painel/login';
    // Volta para a página pedida depois do login (ex.: link de e-mail) — ver src/lib/painel-destino.ts.
    loginUrl.search = '';
    if (pathname !== '/painel' && !pathname.startsWith('/api/')) {
      loginUrl.searchParams.set('redirect_to', `${pathname}${request.nextUrl.search}`);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Protege a área administrativa — redireciona para o login do admin se não autenticado.
  if (
    pathname.startsWith('/administrator') &&
    !isAdministratorPublic(pathname) &&
    !user
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/administrator/login';
    return NextResponse.redirect(loginUrl);
  }

  // Área logada, APIs e chats ficam fora dos buscadores (SPEC §123.1) — reforça o robots.txt.
  if (ehRotaPrivada(pathname)) supabaseResponse.headers.set('X-Robots-Tag', 'noindex, nofollow');

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
