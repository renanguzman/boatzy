'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarClock, ShieldCheck } from 'lucide-react';
import { useFormatos } from '@/i18n/formatos';
import type { Idioma } from '@/i18n/config';
import { textoAntecedencia } from '@/lib/cancelamento/descricao';
import {
  antecedenciaReembolsoIntegral,
  politicaNaData,
  prazosNaData,
  type PoliticaPasseioPublica,
} from '@/lib/cancelamento/publico';
import FaixasCancelamento, { useQuandoPrazo } from '@/components/cancelamento/FaixasCancelamento';
import { useDataReserva } from './DataReservaContext';

const ANCORA = 'politica-cancelamento';

/** Topo do anúncio: "Cancelamento Moderada: reembolso integral até 7 dias antes do passeio · Ver política". */
export function TopoPoliticaCancelamento({ politica }: { politica: PoliticaPasseioPublica }) {
  const t = useTranslations('Cancelamento');
  const idioma = useLocale() as Idioma;
  const base = politica.base;
  const integral = antecedenciaReembolsoIntegral(base);
  const negrito = { b: (texto: React.ReactNode) => <strong className="font-semibold text-grafite">{texto}</strong> };

  return (
    <a
      href={`#${ANCORA}`}
      className="group mb-8 -mt-3 flex items-start gap-2.5 rounded-xl bg-turquesa/10 px-3.5 py-2.5 text-sm text-slate-700 hover:bg-turquesa/15 transition-colors"
    >
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-turquesa-escuro" />
      <span className="min-w-0">
        {integral != null
          ? t.rich('topo', { ...negrito, nome: base.nome, prazo: textoAntecedencia(integral, idioma) })
          : t.rich('topoSemIntegral', { ...negrito, nome: base.nome })}
        <span className="ml-1.5 font-semibold text-marinho group-hover:underline">{t('verPolitica')}</span>
      </span>
    </a>
  );
}

/**
 * Caixa de reserva, depois de escolher a data: "Cancelamento grátis até 13/12, 09:00" e, em data
 * de pico com outra política, o aviso "Data de pico: vale a política Rígida".
 */
export function LinhaCancelamentoGratis({ politica, dataISO }: { politica: PoliticaPasseioPublica; dataISO: string }) {
  const t = useTranslations('Cancelamento');
  const quando = useQuandoPrazo();
  const [agora] = useState(() => Date.now());
  const { gratis, periodo, politica: vigente } = prazosNaData(politica, dataISO);

  let texto: string;
  let ok = true;
  if (gratis.sempre) texto = t('gratisSempre');
  else if (gratis.nunca) { texto = t('semGratis'); ok = false; }
  else if (gratis.ate && new Date(gratis.ate).getTime() > agora) texto = t('gratisAte', { quando: quando(gratis.ate) });
  else { texto = t('gratisEncerrado'); ok = false; }

  return (
    <div className="mt-3 space-y-1.5">
      <a href={`#${ANCORA}`} className={`flex items-center gap-2 text-xs font-semibold hover:underline ${ok ? 'text-turquesa-escuro' : 'text-slate-500'}`}>
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        {texto}
      </a>
      {periodo && (
        <p className="flex items-start gap-2 text-xs font-medium text-amber-700">
          <CalendarClock className="mt-px h-3.5 w-3.5 shrink-0" />
          {t('pico', { periodo: periodo.nome, nome: vigente.nome })}
        </p>
      )}
    </div>
  );
}

/** Seção "Política de cancelamento" do anúncio — com a data escolhida, as faixas viram datas reais. */
export function PoliticaCancelamentoSecao({ politica }: { politica: PoliticaPasseioPublica }) {
  const t = useTranslations('Cancelamento');
  const f = useFormatos();
  const { data } = useDataReserva();
  const naData = data ? prazosNaData(politica, data) : null;
  const vigente = naData?.politica ?? politicaNaData(politica, null).politica;
  const periodoLabel = (p: { nome: string; data_inicio: string; data_fim: string }) =>
    t('periodo', {
      nome: p.nome,
      inicio: f.data(p.data_inicio, { day: '2-digit', month: '2-digit' }),
      fim: f.data(p.data_fim, { day: '2-digit', month: '2-digit', year: 'numeric' }),
    });

  return (
    <div id={ANCORA} className="mb-8 scroll-mt-24">
      <h2 className="text-xl font-bold text-marinho mb-4">{t('titulo')}</h2>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-base font-semibold text-grafite">{t('nomePolitica', { nome: vigente.nome })}</p>
        <p className="mt-1 text-sm text-slate-600 leading-relaxed">{vigente.descricao}</p>

        {naData?.periodo && (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            <CalendarClock className="mt-px h-3.5 w-3.5 shrink-0" />
            {t('pico', { periodo: naData.periodo.nome, nome: vigente.nome })}
          </p>
        )}

        <FaixasCancelamento faixas={naData ? naData.prazos.faixas : vigente.faixas} className="mt-4" />

        <p className="mt-3 text-xs text-slate-500">
          {!naData
            ? t('escolhaData')
            : politica.horarioSaida
              ? t('contadoSaida', { hora: f.horario(politica.horarioSaida) })
              : t('contadoMeiaNoite')}
        </p>
        <p className="mt-1 text-xs text-slate-500">{vigente.textoArrependimento}</p>

        {politica.pico && !naData?.periodo && (
          <p className="mt-3 text-xs text-slate-500">
            {t('picoAviso', { nome: politica.pico.nome })}
            {politica.periodosPico.length > 0 && (
              <> {t('periodosPico', { lista: politica.periodosPico.map(periodoLabel).join('; ') })}</>
            )}
          </p>
        )}
      </div>

      <div className="mt-4 rounded-2xl bg-slate-50 p-5">
        <p className="text-sm font-semibold text-grafite">{t('regras.titulo')}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>{t('regras.clima')}</li>
          <li>{t('regras.dono')}</li>
          <li>{t('regras.naoComparecimento')}</li>
          <li>{t('regras.opcionais')}</li>
        </ul>
        <Link href="/politica-de-cancelamento" className="mt-3 inline-block text-sm font-semibold text-marinho hover:underline">
          {t('politicaCompleta')}
        </Link>
      </div>
    </div>
  );
}
