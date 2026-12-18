import Link from 'next/link';
import { Newspaper, Sparkles } from 'lucide-react';

/** Abas do módulo Conteúdo do site (SPEC §131). Novas seções do site entram aqui. */
const ABAS = [
  { chave: 'experiencias', href: '/administrator/conteudo/experiencias', label: 'Experiências', icon: Sparkles },
] as const;

export function CabecalhoConteudo({ acao }: { acao?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#0B2447]/5 flex items-center justify-center">
          <Newspaper className="w-5 h-5 text-[#0B2447]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0B2447]">Conteúdo do site</h1>
          <p className="text-sm text-slate-500">
            Matérias e textos que aparecem no site público. Só administradores publicam.
          </p>
        </div>
      </div>
      {acao}
    </div>
  );
}

export default function ConteudoAbas({ ativa }: { ativa: (typeof ABAS)[number]['chave'] }) {
  return (
    <nav className="flex gap-1 border-b border-slate-200 mb-6 overflow-x-auto">
      {ABAS.map(({ chave, href, label, icon: Icon }) => (
        <Link
          key={chave}
          href={href}
          className={`flex items-center gap-2 px-4 py-2.5 -mb-px text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
            chave === ativa
              ? 'border-[#0B2447] text-[#0B2447]'
              : 'border-transparent text-slate-400 hover:text-[#0B2447]'
          }`}
        >
          <Icon className="w-4 h-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
