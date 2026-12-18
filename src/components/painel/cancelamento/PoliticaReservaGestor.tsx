import { getTranslations } from 'next-intl/server';
import { ShieldCheck } from 'lucide-react';
import { formatarData, formatarDataHora, formatarHora } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { textoAntecedencia } from '@/lib/cancelamento/descricao';
import { rotulosFaixas, type PoliticaReservaPublica } from '@/lib/cancelamento/publico';
import { gestorRecebeNaFaixa } from '@/lib/cancelamento/reembolso';

/**
 * Painel → reserva: a política congelada na solicitação e, em cada faixa, quanto volta ao cliente
 * e quanto fica com o gestor se o cliente cancelar (SPEC §125.6). O que não volta é dividido na
 * proporção da venda (D17); os opcionais voltam 100% ao cliente, então o gestor fica com a parte
 * do passeio (D23).
 */
export default async function PoliticaReservaGestor({
  politica,
  valorGestor,
  totalAdicionais = 0,
}: {
  politica: PoliticaReservaPublica;
  /** Valor do gestor (passeio + opcionais) — com ele, a faixa mostra o valor em reais. */
  valorGestor: number | null;
  /** Parte de `valorGestor` que é de opcionais (voltam 100% ao cliente). */
  totalAdicionais?: number;
}) {
  const t = await getTranslations({ locale: 'pt-BR', namespace: 'Cancelamento' });
  const quando = (iso: string) =>
    t('dataHora', { data: formatarData(iso, { day: '2-digit', month: '2-digit' }), hora: formatarHora(iso) });
  const faixas = politica.prazos.faixas;
  const periodos = rotulosFaixas(faixas, (chave, vars) => t(`faixa.${chave}`, vars), quando, (h) => textoAntecedencia(h));
  const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
      <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0B2447]">
        <ShieldCheck className="h-4 w-4" /> Política de cancelamento
      </h2>
      <p className="mt-1 text-sm font-semibold text-slate-700">{politica.nome}</p>
      {politica.periodoPico && (
        <p className="mt-0.5 text-xs font-medium text-amber-700">Data de pico ({politica.periodoPico}).</p>
      )}

      <ul className="mt-3 space-y-2.5 text-sm">
        {faixas.map((f, i) => {
          const fica = 100 - f.percentual;
          return (
            <li key={i}>
              <p className="font-semibold text-slate-700">{periodos[i]}</p>
              <p className="text-xs text-slate-500">
                Cliente recebe {pct(f.percentual)} · você fica com{' '}
                <span className="font-semibold text-emerald-700">
                  {pct(fica)}
                  {valorGestor != null && fica > 0 && ` (${formatCurrencyPrecise(gestorRecebeNaFaixa(f.percentual, valorGestor, totalAdicionais))})`}
                </span>
              </p>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
        {politica.arrependimentoAte && (
          <p>Arrependimento: até {formatarDataHora(politica.arrependimentoAte)} o cliente recebe 100%.</p>
        )}
        {totalAdicionais > 0 && <p>Os opcionais voltam 100% ao cliente em qualquer faixa; o percentual vale para o passeio.</p>}
        <p>Se você cancelar, o cliente recebe 100%. Mau tempo ou ordem da autoridade marítima: reembolso integral ou remarcação.</p>
        <p>Mudanças na política valem só para reservas novas — esta reserva segue a política acima.</p>
      </div>
    </section>
  );
}
