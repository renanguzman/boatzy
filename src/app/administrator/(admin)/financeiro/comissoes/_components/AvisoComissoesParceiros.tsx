import Link from 'next/link';
import { Handshake } from 'lucide-react';
import { formatCurrencyPrecise } from '@/lib/utils';
import { resumoAviso } from '../_lib/consulta';

/**
 * Lembrete fixo nas telas de repasse/relatórios: além dos gestores, é preciso pagar os parceiros
 * (SPEC §116). Mostra o que já está liberado e leva à aba Parceiros.
 */
export default async function AvisoComissoesParceiros() {
  const r = await resumoAviso().catch(() => null);
  if (!r) return null;
  const pendente = r.comissoes > 0;
  return (
    <div role="note" className={`mb-5 flex flex-col gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${pendente ? 'border-teal-200 bg-teal-50 text-teal-900' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
      <p className="flex items-start gap-2">
        <Handshake className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Não esqueça dos parceiros:</strong>{' '}
          {pendente
            ? <>há <strong>{formatCurrencyPrecise(r.valor)}</strong> liberados para {r.parceiros} parceiro(s) ({r.comissoes} comissão(ões)), além dos repasses aos gestores.</>
            : 'nenhuma comissão de parceiro liberada agora. Elas aparecem na aba Parceiros assim que o passeio acontece e o prazo vence.'}
          {r.alertas > 0 && <> {r.alertas} comissão(ões) pedem atenção (valor acima da comissão do Boatzy ou sem regra).</>}
        </span>
      </p>
      <Link href="/administrator/financeiro/comissoes" className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2447] ring-1 ring-slate-200 hover:bg-slate-50">
        Abrir Parceiros
      </Link>
    </div>
  );
}
