import Link from 'next/link';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { REDES_SOCIAIS } from '@/lib/seo';

export default function Footer() {
  const t = useTranslations('Footer');
  const tNav = useTranslations('Navegacao');
  const tLancha = useTranslations('SecaoLanchaHome');
  // Perfis oficiais (variáveis NEXT_PUBLIC_*_URL — SPEC §123.7); sem URL, o ícone não aparece.
  const temRedes = Boolean(REDES_SOCIAIS.instagram || REDES_SOCIAIS.facebook || REDES_SOCIAIS.youtube);
  return (
    <footer className="bg-marinho text-white" id="footer">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 py-12 border-b border-white/10">
          {/* Brand */}
          <div className="md:col-span-1">
            <Image
              src="/images/logo-horizontal-branco-degrade.svg"
              alt="Boatzy"
              width={299}
              height={100}
              className="h-10 w-auto mb-4"
            />
            <p className="text-sm text-slate-300 leading-relaxed">
              {t('slogan')}
            </p>
            {temRedes && <div className="flex gap-3 mt-4">
              {REDES_SOCIAIS.instagram && (
              <a
                href={REDES_SOCIAIS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                aria-label="Instagram"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
              </a>
              )}
              {REDES_SOCIAIS.facebook && (
              <a
                href={REDES_SOCIAIS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                aria-label="Facebook"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              </a>
              )}
              {REDES_SOCIAIS.youtube && (
              <a
                href={REDES_SOCIAIS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                aria-label="YouTube"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
              </a>
              )}
            </div>}
          </div>

          {/* Explorar */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              {t('explorar')}
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/buscar" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {tNav('roteiros')}
                </Link>
              </li>
              <li>
                <Link href="/buscar?tipo=embarcacao" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {tNav('embarcacoes')}
                </Link>
              </li>
              <li>
                <Link href="/vendas" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {tNav('vendas')}
                </Link>
              </li>
              <li>
                <Link href="/experiencias" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {tNav('experiencias')}
                </Link>
              </li>
              <li>
                <Link href="/passeio-de-lancha/florianopolis" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {tLancha('linkFloripa')}
                </Link>
              </li>
              <li>
                <Link href="/passeio-de-lancha/santa-catarina" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {tLancha('linkSC')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Empresa */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              {t('empresa')}
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/sobre" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {t('sobreNos')}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {t('contato')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Suporte */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              {t('suporte')}
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/help" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {t('centralDeAjuda')}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {t('termosDeUso')}
                </Link>
              </li>
              <li>
                <Link href="/politica-de-cancelamento" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {t('politicaCancelamento')}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-sm text-slate-300 hover:text-white transition-colors">
                  {t('privacidade')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="flex flex-col md:flex-row items-center justify-between py-6 gap-4">
          <p className="text-xs text-slate-400">
            {t('direitos', { ano: new Date().getFullYear() })}
          </p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="text-xs text-slate-400 hover:text-white transition-colors">
              {t('privacidade')}
            </Link>
            <Link href="/terms" className="text-xs text-slate-400 hover:text-white transition-colors">
              {t('termos')}
            </Link>
            <Link href="/contact" className="text-xs text-slate-400 hover:text-white transition-colors">
              {t('contato')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
