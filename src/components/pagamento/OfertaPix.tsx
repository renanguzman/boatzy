'use client';

import { useTranslations } from 'next-intl';
import { QrCode, Zap, ArrowRight, Tag } from 'lucide-react';
import { useFormatos } from '@/i18n/formatos';
import { valorParcelado, type DescontoPix, type TabelaJuros } from '@/lib/pagamentos/valores';

/**
 * Oferta do desconto no Pix no checkout (SPEC §124). Com o Pix selecionado,
 * mostra o comparativo completo (valor normal × Pix × cartão); com o cartão,
 * vira um lembrete compacto com o atalho "Pagar com Pix".
 */
export default function OfertaPix({
  desconto, valorTotal, pixSelecionado, cartao, onEscolherPix,
}: {
  desconto: DescontoPix;
  /** Valor normal (= cartão à vista). */
  valorTotal: number;
  pixSelecionado: boolean;
  /** Cartão disponível neste pedido: maior nº de parcelas e tabela de juros (Pagar.me). */
  cartao: { parcelasMax: number; juros: TabelaJuros | null } | null;
  onEscolherPix: () => void;
}) {
  const t = useTranslations('Pagamento.ofertaPix');
  const f = useFormatos();
  const percentual = f.numero(desconto.percentual, { maximumFractionDigits: 2 });
  const economia = f.moedaCentavos(desconto.valor);

  if (!pixSelecionado) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-turquesa/40 bg-turquesa/5 px-4 py-3">
        <p className="flex-1 flex items-start gap-2 text-sm text-slate-700">
          <Tag className="h-4 w-4 text-turquesa-escuro shrink-0 mt-0.5" />
          <span>
            {t.rich('lembrete', {
              valor: f.moedaCentavos(desconto.totalPix),
              economia,
              b: (texto) => <strong className="text-turquesa-escuro">{texto}</strong>,
            })}
          </span>
        </p>
        <button
          type="button"
          onClick={onEscolherPix}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-turquesa-escuro hover:bg-turquesa px-3 py-2 text-xs font-semibold text-white transition-colors shrink-0"
        >
          <QrCode className="h-3.5 w-3.5" /> {t('trocarParaPix')} <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  const maxParcelado = cartao && cartao.parcelasMax > 1 ? valorParcelado(valorTotal, cartao.parcelasMax, cartao.juros) : null;

  return (
    <div className="rounded-2xl border border-turquesa/50 bg-gradient-to-br from-turquesa/10 via-white to-destaque/10 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-marinho">{t('titulo', { valor: economia })}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
            <Zap className="h-3.5 w-3.5 text-turquesa-escuro" /> {t('vantagens')}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-destaque px-2.5 py-1 text-xs font-extrabold text-marinho shadow-sm">
          {t('selo', { percentual })}
        </span>
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500">{t('valorNormal')}</dt>
          <dd className="text-slate-400 line-through">{f.moedaCentavos(valorTotal)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 rounded-lg bg-white/80 border border-turquesa/30 px-3 py-2 -mx-1">
          <dt className="flex items-center gap-1.5 font-semibold text-turquesa-escuro">
            <QrCode className="h-4 w-4" /> {t('noPix')}
          </dt>
          <dd className="text-right">
            <span className="block text-lg font-extrabold text-turquesa-escuro">{f.moedaCentavos(desconto.totalPix)}</span>
            <span className="block text-[11px] font-semibold text-turquesa-escuro">{t('economia', { valor: economia })}</span>
          </dd>
        </div>
        {cartao && (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-500">{t('noCartao')}</dt>
            <dd className="text-right text-slate-600">
              <span className="block">{t('cartaoAVista', { valor: f.moedaCentavos(valorTotal) })}</span>
              {maxParcelado && (
                <span className="block text-[11px] text-slate-400">
                  {t('cartaoParcelado', { n: maxParcelado.parcelas, valor: f.moedaCentavos(maxParcelado.total) })}
                </span>
              )}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
