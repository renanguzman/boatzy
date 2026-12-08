import Link from 'next/link';
import { FileSpreadsheet, Handshake, HandCoins, PlugZap, SlidersHorizontal } from 'lucide-react';

const ABAS = [
  { chave: 'repasses', href: '/administrator/financeiro/repasses', label: 'Repasses', icon: HandCoins },
  { chave: 'comissoes', href: '/administrator/financeiro/comissoes', label: 'Parceiros', icon: Handshake },
  { chave: 'relatorios', href: '/administrator/financeiro/relatorios', label: 'Relatórios', icon: FileSpreadsheet },
  { chave: 'integracao', href: '/administrator/financeiro/integracao', label: 'Integração', icon: PlugZap },
  { chave: 'configuracoes', href: '/administrator/financeiro/configuracoes', label: 'Configurações', icon: SlidersHorizontal },
] as const;

/** Abas do módulo Financeiro (novas telas entram aqui a cada fase — ver SPEC §34). */
export default function FinanceiroAbas({ ativa }: { ativa: (typeof ABAS)[number]['chave'] }) {
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
      {ABAS.map(({ chave, href, label, icon: Icon }) => (
        <Link
          key={chave}
          href={href}
          className={`flex shrink-0 items-center gap-2 px-4 py-2.5 -mb-px text-sm font-semibold border-b-2 transition-colors ${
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
