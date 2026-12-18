import { Undo2 } from 'lucide-react';
import { formatarDataHora } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import type { ResumoReembolsoReserva } from '@/lib/cancelamento/cancelar';
import { rotuloQuemCancelou, textoRegraReembolso, type QuemCancelou } from '@/lib/cancelamento/rotulos';

/**
 * Painel → reserva paga cancelada (SPEC §127/§130): quem cancelou, quanto volta ao cliente e quanto o
 * gestor ainda recebe no repasse. `visao = equipe` esconde os valores (SPEC §122).
 */
export default function ReembolsoReservaGestor({
  reembolso,
  motivo,
  quem = null,
  visao = 'gestor',
}: {
  reembolso: ResumoReembolsoReserva;
  motivo: string | null;
  quem?: QuemCancelou | null;
  visao?: 'gestor' | 'equipe';
}) {
  const regra = textoRegraReembolso(reembolso.regra, reembolso.percentual, quem?.por ?? null);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
      <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0B2447]">
        <Undo2 className="h-4 w-4" /> Cancelamento e reembolso
      </h2>
      {quem && <p className="mt-1 text-xs font-semibold text-slate-600">{rotuloQuemCancelou(quem, visao)}</p>}
      <p className="mt-1 text-xs text-slate-500">{regra}</p>
      {motivo && <p className="mt-1 text-xs text-slate-500">Motivo informado: “{motivo}”</p>}
      {visao === 'gestor' && (
      <dl className="mt-3 space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-slate-500">Reembolso ao cliente</dt>
          <dd className="font-semibold text-slate-700">{formatCurrencyPrecise(reembolso.valorCliente)}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5">
          <dt className="font-semibold text-slate-700">Você recebe</dt>
          <dd className="font-bold text-emerald-700">{formatCurrencyPrecise(reembolso.gestorMantido)}</dd>
        </div>
      </dl>
      )}
      <p className="mt-2 text-[11px] text-slate-400">
        {reembolso.valorCliente <= 0
          ? 'Nada a devolver ao cliente.'
          : reembolso.concluido && reembolso.concluidoEm
            ? `Estorno ao cliente feito em ${formatarDataHora(reembolso.concluidoEm)}.`
            : 'O Boatzy está fazendo o estorno ao cliente.'}
        {visao === 'gestor' && reembolso.gestorMantido > 0 && ' O valor que fica com você entra no repasse depois da data do passeio.'}
      </p>
    </section>
  );
}
