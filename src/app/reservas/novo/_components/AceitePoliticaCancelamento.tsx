'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CalendarClock, ShieldCheck } from 'lucide-react';
import { useFormatos } from '@/i18n/formatos';
import type { PrazosNaData } from '@/lib/cancelamento/publico';
import FaixasCancelamento from '@/components/cancelamento/FaixasCancelamento';

/**
 * Resumo da política de cancelamento da data, com o aceite obrigatório (D14). As datas são as
 * mesmas que ficam gravadas na reserva e valem no cálculo do reembolso.
 */
export default function AceitePoliticaCancelamento({
  naData,
  horarioSaida,
  aceita,
  onChange,
  disabled = false,
}: {
  naData: PrazosNaData;
  horarioSaida: string | null;
  aceita: boolean;
  onChange: (aceita: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('Cancelamento');
  const f = useFormatos();
  const { politica, periodo, prazos } = naData;

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-turquesa-escuro shrink-0" />
        <h2 className="text-sm font-bold text-marinho">{t('aceite.titulo')}</h2>
      </div>
      <p className="mt-2 text-sm font-semibold text-grafite">{t('nomePolitica', { nome: politica.nome })}</p>
      <p className="mt-1 text-sm text-slate-600 leading-relaxed">{politica.descricao}</p>

      {periodo && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          <CalendarClock className="mt-px h-3.5 w-3.5 shrink-0" />
          {t('pico', { periodo: periodo.nome, nome: politica.nome })}
        </p>
      )}

      <FaixasCancelamento faixas={prazos.faixas} className="mt-4" />

      <p className="mt-3 text-xs text-slate-500">
        {horarioSaida ? t('contadoSaida', { hora: f.horario(horarioSaida) }) : t('contadoMeiaNoite')}
      </p>
      <p className="mt-1 text-xs text-slate-500">{politica.textoArrependimento}</p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-slate-500">
        <li>{t('regras.clima')}</li>
        <li>{t('regras.dono')}</li>
        <li>{t('regras.naoComparecimento')}</li>
      </ul>

      <label className={`mt-4 flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors ${aceita ? 'border-turquesa/50 bg-turquesa/10' : 'border-slate-200 bg-slate-50'} ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
        <input
          type="checkbox"
          checked={aceita}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-marinho"
        />
        <span className="text-grafite">
          {t('aceite.checkbox', { nome: politica.nome })}{' '}
          <Link href="/politica-de-cancelamento" target="_blank" className="font-semibold text-marinho underline hover:no-underline">
            {t('politicaCompleta')}
          </Link>
        </span>
      </label>
    </div>
  );
}
