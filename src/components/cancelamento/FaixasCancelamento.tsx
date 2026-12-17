'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useFormatos } from '@/i18n/formatos';
import type { Idioma } from '@/i18n/config';
import { textoAntecedencia } from '@/lib/cancelamento/descricao';
import type { Faixa, PrazoFaixa } from '@/lib/cancelamento/regras';
import { rotuloReembolso, rotulosFaixas } from '@/lib/cancelamento/publico';

/** "13/12, 09:00" — prazo de cancelamento no horário de Brasília. */
export function useQuandoPrazo(): (iso: string) => string {
  const t = useTranslations('Cancelamento');
  const f = useFormatos();
  return (iso) => t('dataHora', { data: f.data(iso, { day: '2-digit', month: '2-digit' }), hora: f.hora(iso) });
}

function corPercentual(p: number): string {
  if (p >= 100) return 'bg-turquesa';
  if (p > 0) return 'bg-amber-400';
  return 'bg-slate-300';
}

/**
 * Faixas da política: com as datas reais (prazos calculados para a data do passeio) ou relativas
 * ("Até 7 dias antes") quando ainda não há data. A última faixa vale também para o não comparecimento.
 */
export default function FaixasCancelamento({
  faixas,
  className = '',
}: {
  /** Com `ate` (datas-limite) mostra dia e hora; sem, mostra a antecedência. */
  faixas: (Faixa | PrazoFaixa)[];
  className?: string;
}) {
  const t = useTranslations('Cancelamento.faixa');
  const idioma = useLocale() as Idioma;
  const f = useFormatos();
  const quando = useQuandoPrazo();
  const n = faixas.length;
  const periodos = rotulosFaixas(
    faixas,
    (chave, vars) => t(chave, vars),
    quando,
    (horas) => textoAntecedencia(horas, idioma),
  );
  const reembolso = (p: number) =>
    rotuloReembolso(p, (chave, vars) => t(chave, vars), (x) => f.numero(x, { maximumFractionDigits: 2 }));

  return (
    <ul className={`space-y-2.5 ${className}`}>
      {faixas.map((faixa, i) => (
        <li key={i} className="flex items-start gap-3 text-sm">
          <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${corPercentual(faixa.percentual)}`} aria-hidden />
          <span className="min-w-0">
            <span className="font-semibold text-grafite">{periodos[i]}</span>
            <span className="text-slate-600"> · {reembolso(faixa.percentual)}</span>
            {i === n - 1 && n > 1 && (
              <span className="block text-xs text-slate-400">{t('naoComparecimento')}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
