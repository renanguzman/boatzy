'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ShieldCheck } from 'lucide-react';
import { useFormatos } from '@/i18n/formatos';
import type { Idioma } from '@/i18n/config';
import { descricaoArrependimento } from '@/lib/cancelamento/descricao';
import { reembolsoAgora, type PoliticaReservaPublica } from '@/lib/cancelamento/publico';
import FaixasCancelamento, { useQuandoPrazo } from './FaixasCancelamento';

/**
 * Política congelada na reserva (Minhas reservas, pagamento): faixas com as datas gravadas na
 * solicitação, arrependimento e, se pedido, quanto volta se cancelar agora.
 */
export default function ResumoPoliticaReserva({
  politica,
  mostrarAgora = false,
  mostrarComoCancelar = false,
  className = '',
}: {
  politica: PoliticaReservaPublica;
  /** "Se cancelar agora: reembolso integral" — só faz sentido para reserva paga. */
  mostrarAgora?: boolean;
  mostrarComoCancelar?: boolean;
  className?: string;
}) {
  const t = useTranslations('Cancelamento');
  const tFaixa = useTranslations('Cancelamento.faixa');
  const idioma = useLocale() as Idioma;
  const f = useFormatos();
  const quando = useQuandoPrazo();
  const [agora] = useState(() => Date.now());

  const percentualAgora = mostrarAgora ? reembolsoAgora(politica, new Date(agora)) : null;
  const textoAgora = percentualAgora == null
    ? null
    : percentualAgora >= 100
      ? tFaixa('integral')
      : percentualAgora <= 0
        ? tFaixa('nenhum')
        : tFaixa('parcial', { percentual: f.numero(percentualAgora, { maximumFractionDigits: 2 }) });

  const arrependimentoValido = politica.arrependimentoAte && new Date(politica.arrependimentoAte).getTime() > agora;

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 ${className}`}>
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-turquesa-escuro shrink-0" />
        <h3 className="text-sm font-bold text-marinho">{t('reserva.titulo')}</h3>
      </div>
      <p className="mt-1 text-sm font-semibold text-grafite">{t('nomePolitica', { nome: politica.nome })}</p>
      {politica.periodoPico && (
        <p className="mt-1 text-xs font-medium text-amber-700">{t('reserva.picoAplicado', { periodo: politica.periodoPico })}</p>
      )}

      <FaixasCancelamento faixas={politica.prazos.faixas} className="mt-3" />

      <p className="mt-3 text-xs text-slate-500">
        {arrependimentoValido
          ? t('reserva.arrependimentoAte', { quando: quando(politica.arrependimentoAte!) })
          : descricaoArrependimento(
              { arrependimento_horas: politica.prazos.arrependimento.horas, arrependimento_antecedencia_horas: politica.prazos.arrependimento.antecedencia_horas },
              idioma,
            )}
      </p>

      {textoAgora && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-marinho">
          {t('reserva.agora', { resultado: textoAgora })}
        </p>
      )}

      {mostrarComoCancelar && (
        <p className="mt-2 text-xs text-slate-500">
          {t.rich('comoCancelar', {
            contato: (texto) => <Link href="/contact" className="font-semibold text-marinho underline hover:no-underline">{texto}</Link>,
          })}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        {politica.aceitaEm ? <span>{t('reserva.aceitaEm', { data: f.dataHora(politica.aceitaEm) })}</span> : <span />}
        <Link href="/politica-de-cancelamento" className="font-semibold text-marinho hover:underline">
          {t('politicaCompleta')}
        </Link>
      </div>
    </div>
  );
}
