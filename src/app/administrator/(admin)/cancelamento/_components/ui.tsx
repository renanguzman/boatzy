/** Peças visuais do módulo Cancelamento — sem estado, servem a páginas (servidor) e formulários (cliente). */

export const inputCls = `w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800
  placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20
  focus:border-[#0B2447]/40 transition bg-white disabled:bg-slate-50 disabled:text-slate-400`;

export function SectionCard({ icon: Icon, title, children, extra }: {
  icon: React.ElementType; title: string; children: React.ReactNode; extra?: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2.5 px-6 py-4 border-b border-slate-100 bg-slate-50/50">
        <Icon className="w-4 h-4 text-[#0B2447]" />
        <h2 className="flex-1 text-sm font-bold text-[#0B2447] tracking-wide uppercase">{title}</h2>
        {extra}
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

export function Field({ label, required, hint, children }: {
  label: string; required?: boolean; hint?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}
