'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Menu, X, User, Briefcase, LogOut, Loader2, CalendarCheck, UserCog, Heart, MessageCircle, Megaphone, Tag, Anchor, ArrowUpRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { authorizeRealtime } from '@/lib/supabase/realtime';
import type { User as SupabaseUser, RealtimeChannel } from '@supabase/supabase-js';
import UserMenu, { identificacaoUsuario } from './UserMenu';
import EntrarMenu from './EntrarMenu';
import NavPrincipal from './NavPrincipal';
import SeletorIdioma from './SeletorIdioma';
import SinoNotificacoes from '@/components/notificacoes/SinoNotificacoes';
import { rastrear } from '@/lib/analytics';
import { isRotaInterna } from '@/i18n/config';
import { apagarTodosRascunhos } from '@/lib/rascunhos/armazenamento';

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [naoLidas, setNaoLidas] = useState(0);
  const [isGestor, setIsGestor] = useState(false);
  // Membro da equipe de um gestor com acesso ao painel (SPEC §122) — sem ser gestor.
  const [isEquipe, setIsEquipe] = useState(false);
  const [perfil, setPerfil] = useState<{ name: string; avatar_url: string | null } | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const t = useTranslations('Header');
  const tNav = useTranslations('Navegacao');

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Se o usuário logado também tem o perfil de gestor (dono de embarcação) — troca o
  // rótulo do CTA "Anuncie sua embarcação" por "Minhas embarcações". RLS permite ao
  // próprio usuário ler suas linhas em `user_roles` (policy `user_read_own_roles`).
  useEffect(() => {
    if (!user) {
      setIsGestor(false);
      return;
    }
    let active = true;
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'gestor')
      .maybeSingle()
      .then(({ data }) => {
        if (active) setIsGestor(!!data);
      });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!user) {
      setIsEquipe(false);
      return;
    }
    let active = true;
    supabase.rpc('sou_membro_equipe').then(({ data }) => {
      if (active) setIsEquipe(data === true);
    });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // CTA do painel: gestor → painel; só equipe → painel da equipe; demais → landing do gestor.
  const soEquipe = isEquipe && !isGestor;
  const hrefPainel = isGestor ? '/painel' : soEquipe ? '/painel/atendimentos' : '/painel/login';
  const anunciar = !isGestor && !soEquipe;

  // Nome e foto do cadastro (`users`, editáveis em Minha conta) — o metadata do
  // login pode estar desatualizado ou sem nome (conta criada por e-mail).
  useEffect(() => {
    if (!user) {
      setPerfil(null);
      return;
    }
    let active = true;
    supabase
      .from('users')
      .select('name, avatar_url')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setPerfil(data ?? null);
      });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Total de mensagens de chat não lidas (cliente), mantido ao vivo via Realtime.
  useEffect(() => {
    if (!user) return;
    let active = true;
    let channel: RealtimeChannel | undefined;
    async function refetch() {
      const { data } = await supabase.rpc('chat_total_nao_lidas_cliente');
      if (active) setNaoLidas(Number(data ?? 0));
    }
    (async () => {
      await authorizeRealtime(supabase);
      if (!active) return;
      await refetch();
      channel = supabase
        .channel('header:nao-lidas-cliente')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mensagem' }, () => {
          void refetch();
        })
        .subscribe();
    })();
    return () => {
      active = false;
      if (channel) void supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function handleSignOut() {
    // Rascunhos dos cadastros do painel têm dados (e documentos) do usuário (SPEC §107).
    await Promise.all([supabase.auth.signOut(), apagarTodosRascunhos()]);
    router.refresh();
  }

  const entrarUrl = `/entrar?redirect_to=${encodeURIComponent(pathname)}`;
  const avatarUrl = (perfil?.avatar_url ?? user?.user_metadata?.avatar_url ?? undefined) as string | undefined;
  const displayName = (perfil?.name?.trim() || user?.user_metadata?.full_name || user?.user_metadata?.name || '') as string;
  // Painel e admin (landing do gestor, pré-visualização) ficam sempre em pt-BR — sem seletor.
  const mostrarSeletorIdioma = !isRotaInterna(pathname);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2" id="header-logo">
            {/* Celular/tablet: logo vertical. Desktop (lg+): logo horizontal, 52px de
                altura — preenche na horizontal sem mudar a altura do header (h-16). */}
            <Image src="/images/logo-vertical.svg" alt="Boatzy" width={282} height={290} className="h-14 w-auto object-contain lg:hidden" priority />
            <Image src="/images/logo-horizontal-header-site.svg" alt="Boatzy" width={459} height={130} className="hidden lg:block h-[52px] w-auto object-contain" priority />
          </Link>

          {/* Desktop Navigation */}
          <NavPrincipal />

          {/* Right Side Actions */}
          <div className="flex items-center gap-3">
            {/* CTA do painel — pílula azul-marinho (contraponto ao menu claro), mesma
                altura da cápsula do menu; ícone num círculo translúcido e seta ↗ no hover. */}
            <Link
              href={hrefPainel}
              onClick={() => { if (anunciar) rastrear('clique_anunciar', { posicao: 'header' }); }}
              className="group hidden md:inline-flex items-center gap-2 rounded-full bg-marinho py-1.5 pl-1.5 pr-4 text-sm font-semibold text-white shadow-sm ring-1 ring-marinho/10 transition-all duration-200 hover:bg-marinho-escuro hover:shadow-md hover:shadow-marinho/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors group-hover:bg-white/15">
                {!anunciar
                  ? <Anchor className="h-3.5 w-3.5 text-turquesa" strokeWidth={2} />
                  : <Megaphone className="h-3.5 w-3.5 text-turquesa" strokeWidth={2} />}
              </span>
              {isGestor ? tNav('minhasEmbarcacoes') : soEquipe ? tNav('painelDaEquipe') : tNav('anuncieSuaEmbarcacao')}
              <ArrowUpRight className="-ml-0.5 h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-80" />
            </Link>

            {/* Notificações do cliente (todas as larguras) */}
            {!authLoading && user && <SinoNotificacoes userId={user.id} />}

            {/* Idioma — ao lado do "Entrar" / menu da conta; no celular, ao lado do menu */}
            {mostrarSeletorIdioma && <SeletorIdioma />}

            {/* Auth */}
            <div className="hidden md:flex items-center">
              {authLoading ? (
                <Loader2 className="w-5 h-5 animate-spin text-slate-300" />
              ) : user ? (
                <UserMenu
                  displayName={displayName}
                  email={(user.email ?? '') as string}
                  avatarUrl={avatarUrl}
                  naoLidas={naoLidas}
                  onSignOut={handleSignOut}
                />
              ) : (
                <EntrarMenu entrarClienteUrl={entrarUrl} />
              )}
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? t('fecharMenu') : t('abrirMenu')}
              aria-expanded={mobileMenuOpen}
              className="md:hidden rounded-lg border border-slate-200 p-2"
            >
              {mobileMenuOpen ? <X className="h-5 w-5 text-slate-700" /> : <Menu className="h-5 w-5 text-slate-700" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 py-4 animate-in slide-in-from-top">
            <nav className="flex flex-col gap-1">
              <Link href="/buscar" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg">
                {tNav('roteiros')}
              </Link>
              <Link href="/buscar?tipo=embarcacao" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg">
                {tNav('embarcacoes')}
              </Link>
              <Link href="/vendas" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg">
                {tNav('vendas')}
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-marinho to-turquesa text-white">
                  <Tag className="h-2.5 w-2.5" />
                </span>
              </Link>
              <Link
                href={hrefPainel}
                onClick={() => { setMobileMenuOpen(false); if (anunciar) rastrear('clique_anunciar', { posicao: 'menu_mobile' }); }}
                className="mx-3 mt-2 flex items-center justify-center gap-2 rounded-full bg-marinho px-4 py-2.5 text-sm font-semibold text-white"
              >
                {!anunciar ? <Anchor className="h-4 w-4 text-turquesa" /> : <Megaphone className="h-4 w-4 text-turquesa" />}
                {isGestor ? tNav('minhasEmbarcacoes') : soEquipe ? tNav('painelDaEquipe') : tNav('anuncieSuaEmbarcacao')}
              </Link>
              <hr className="border-slate-100 my-1" />
              {!authLoading && !user && (
                <div className="px-3 py-1 space-y-2">
                  <p className="px-0 pb-1 text-xs font-bold text-slate-400 tracking-wider uppercase">
                    {t('comoQuerEntrar')}
                  </p>
                  <Link
                    href={entrarUrl}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl bg-marinho px-4 py-3 text-sm font-semibold text-white"
                  >
                    <User className="h-4 w-4" />
                    {t('entrarComoCliente')}
                  </Link>
                  <Link
                    href="/painel/login?aba=entrar"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-marinho"
                  >
                    <Briefcase className="h-4 w-4" />
                    {t('entrarComoProprietario')}
                  </Link>
                </div>
              )}
              {!authLoading && user && (
                <>
                  {/* Identificação — mesmo cabeçalho do menu da conta no desktop */}
                  <div className="mx-3 mb-1 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-3">
                    {avatarUrl ? (
                      <Image src={avatarUrl} alt={displayName} width={40} height={40} className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-marinho text-xs font-bold tracking-wide text-white">
                        {identificacaoUsuario(displayName, user.email ?? '').iniciais}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-marinho">{displayName || tNav('minhaConta')}</p>
                      {user.email && <p className="truncate text-xs text-slate-400">{user.email}</p>}
                    </div>
                  </div>
                  <Link
                    href="/minha-conta"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <UserCog className="h-4 w-4 text-slate-400" />
                    {tNav('minhaConta')}
                  </Link>
                  <Link
                    href="/minhas-conversas"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <MessageCircle className="h-4 w-4 text-slate-400" />
                    {tNav('minhasConversas')}
                    {naoLidas > 0 && (
                      <span className="ml-auto min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
                        {naoLidas > 99 ? '99+' : naoLidas}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/minhas-reservas"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <CalendarCheck className="h-4 w-4 text-slate-400" />
                    {tNav('minhasReservas')}
                  </Link>
                  <Link
                    href="/favoritos"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <Heart className="h-4 w-4 text-slate-400" />
                    {tNav('favoritos')}
                  </Link>
                  <hr className="border-slate-100 my-1" />
                  <button
                    onClick={() => { handleSignOut(); setMobileMenuOpen(false); }}
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-red-500 hover:bg-red-50 rounded-lg w-full text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    {tNav('sair')}
                  </button>
                </>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
