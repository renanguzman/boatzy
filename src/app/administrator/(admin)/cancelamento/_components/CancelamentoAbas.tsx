import Link from 'next/link';
import { CalendarRange, ListChecks, Scale, Undo2 } from 'lucide-react';
import { contarReembolsosPendentes } from '@/lib/cancelamento/reembolsos-admin';

const ABAS = [
  { chave: 'politicas', href: '/administrator/cancelamento', label: 'Políticas', icon: Scale },
  { chave: 'pico', href: '/administrator/cancelamento/pico', label: 'Calendário de pico', icon: CalendarRange },
  { chave: 'conferencias', href: '/administrator/cancelamento/conferencias', label: 'Conferências', icon: ListChecks },
  { chave: 'reembolsos', href: '/administrator/cancelamento/reembolsos', label: 'Reembolsos', icon: Undo2 },
] as const;

/** Abas do módulo Cancelamento (SPEC §125/§127). */
export default async function CancelamentoAbas({ ativa, conferencias = 0 }: {
  ativa: (typeof ABAS)[number]['chave'];
  /** Pedidos de política aguardando a conferência do comprimento. */
  conferencias?: number;
}) {
  const reembolsos = await contarReembolsosPendentes();
  const badge: Partial<Record<(typeof ABAS)[number]['chave'], number>> = { conferencias, reembolsos };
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
          {(badge[chave] ?? 0) > 0 && (
            <span className="min-w-5 rounded-full bg-amber-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">
              {badge[chave]}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

export function CabecalhoCancelamento({ acao }: { acao?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#0B2447]/5 flex items-center justify-center">
          <Scale className="w-5 h-5 text-[#0B2447]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0B2447]">Cancelamento</h1>
          <p className="text-sm text-slate-500">
            Políticas de cancelamento que os gestores escolhem por embarcação ou passeio, datas de pico,
            conferência do comprimento e reembolsos.
          </p>
        </div>
      </div>
      {acao}
    </div>
  );
}
