'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { QrCode, CreditCard, Loader2, Copy, Check, ShieldCheck, Clock, FlaskConical } from 'lucide-react';
import type { FormaPagamentoCodigo } from '@/types/supabase';
import { rastrear } from '@/lib/analytics';
import { maskCPF } from '@/lib/validators';
import { useFormatos } from '@/i18n/formatos';
import { consultarStatusPedido, pagarPedido } from '@/lib/pagamentos/actions-cliente';
import { TOMADOR_VAZIO, validarTomador, type CampoTomador, type TomadorForm } from '@/lib/pagamentos/tomador';
import { normalizarDocumentoEstrangeiro, opcoesPaises, validarDocumentoEstrangeiro } from '@/lib/pagamentos/estrangeiro';
import type { FormaPermitida } from '@/lib/pagamentos/checkout';
import TomadorPagamento from './TomadorPagamento';
import CartaoPagarme, { type TitularCartao } from './CartaoPagarme';
import OfertaPix from './OfertaPix';

/** Forma do checkout (com o gateway e, no cartão da Pagar.me, a tabela de juros) — SPEC §109. */
export type FormaCheckout = FormaPermitida;

/**
 * Checkout do cliente (Pix / cartão) — usado na página de pagamento da reserva
 * e na da cobrança avulsa (SPEC §34.12/§34.16).
 */
type Props = {
  pedidoId: string;
  /** Página onde o checkout está (volta para as formas após o retorno do cartão). */
  caminho: string;
  valorTotal: number;
  expiraEm: string;
  formas: FormaCheckout[];
  precisaCpf: boolean;
  /** Sem CPF no cadastro: valores iniciais do "Sou estrangeiro" (SPEC §100). */
  estrangeiroInicial: { ativo: boolean; pais: string; documento: string };
  /** Nome e CPF do cadastro — em nome de quem sai o pagamento por padrão (SPEC §97). */
  titular: { nome: string; documento: string | null };
  /** Tomador de terceiro da cobrança pendente (o checkout reabre com ele). */
  tomadorInicial: TomadorForm | null;
  formaInicial: FormaPagamentoCodigo | null;
  /** QR do Pix já gerado (recarregar a página não cria outra cobrança). */
  pixInicial: Pix | null;
  retornoCartao: boolean;
  sandbox: boolean;
  /** Chave pública da Pagar.me (tokenização no navegador); `null` = cartão da Pagar.me indisponível. */
  pagarmePublicKey: string | null;
  /** Celular do cadastro, para pré-preencher o cartão (antifraude). */
  telefoneInicial: string | null;
};

/** QR do Pix + valor cobrado nele (com o desconto Pix, quando houver — SPEC §124). */
export type Pix = { imagem: string; payload: string; expiraEm: string | null; valor: number };

const ICONE: Record<FormaPagamentoCodigo, React.ElementType> = { pix: QrCode, cartao_credito: CreditCard };

function formatRestante(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h > 0 ? `${h}h ${m.toString().padStart(2, '0')}min` : `${m}min`;
}

export default function CheckoutPagamento({
  pedidoId, caminho, valorTotal, expiraEm, formas: formasRecebidas, precisaCpf, estrangeiroInicial, titular, tomadorInicial, formaInicial, pixInicial,
  retornoCartao, sandbox, pagarmePublicKey, telefoneInicial,
}: Props) {
  // Cartão da Pagar.me sem chave pública não tem como tokenizar: fica fora da lista.
  const formas = formasRecebidas.filter((fm) => fm.gateway !== 'pagarme' || !!pagarmePublicKey);
  const router = useRouter();
  const t = useTranslations('Pagamento');
  const f = useFormatos();
  // Com desconto no Pix, o Pix abre selecionado (SPEC §124).
  const temDescontoPix = formas.some((fm) => fm.codigo === 'pix' && fm.desconto);
  const [formaSel, setForma] = useState<FormaPagamentoCodigo>(formaInicial ?? (temDescontoPix ? 'pix' : formas[0]?.codigo) ?? 'pix');
  const [parcelas, setParcelas] = useState(1);
  const [cpf, setCpf] = useState('');
  const [estrangeiro, setEstrangeiro] = useState(precisaCpf && estrangeiroInicial.ativo);
  const [pais, setPais] = useState(estrangeiroInicial.pais);
  const [docEstrangeiro, setDocEstrangeiro] = useState(estrangeiroInicial.documento);
  const [tomador, setTomador] = useState<TomadorForm>(tomadorInicial ?? TOMADOR_VAZIO);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<{ texto: string; campo?: 'cpf' | 'pais' | 'documentoEstrangeiro' | CampoTomador } | null>(null);
  const proprio = tomador.tipo === 'proprio';
  const idioma = useLocale();
  const paises = useMemo(() => opcoesPaises(idioma), [idioma]);
  // Sem CPF só há cartão (o Asaas exige CPF/CNPJ para o Pix); em nome de terceiro vale o CPF/CNPJ dele.
  const semCpf = proprio && precisaCpf && estrangeiro;
  const formasVisiveis = semCpf ? formas.filter((fm) => fm.codigo !== 'pix') : formas;
  const pixOculto = formasVisiveis.length < formas.length;
  const forma = formasVisiveis.some((fm) => fm.codigo === formaSel) ? formaSel : (formasVisiveis[0]?.codigo ?? formaSel);
  const [pix, setPix] = useState<Pix | null>(pixInicial);
  const [copiado, setCopiado] = useState(false);
  const [restante, setRestante] = useState(() => new Date(expiraEm).getTime() - Date.now());

  const formaAtual = formasVisiveis.find((f) => f.codigo === forma);
  // Desconto Pix (SPEC §124): só aparece quando o Pix está disponível para este titular.
  const descontoPix = formasVisiveis.find((fm) => fm.codigo === 'pix')?.desconto ?? null;
  const formaCartao = formasVisiveis.find((fm) => fm.codigo === 'cartao_credito') ?? null;
  const valorDaForma = (codigo: FormaPagamentoCodigo) => (codigo === 'pix' && descontoPix ? descontoPix.totalPix : valorTotal);
  const cartaoPagarme = forma === 'cartao_credito' && formaAtual?.gateway === 'pagarme' && !!pagarmePublicKey;
  // Cartão da Pagar.me em análise (antifraude): acompanha até o webhook decidir.
  const [analisando, setAnalisando] = useState(false);
  const acompanhando = !!pix || retornoCartao || analisando;

  // Contagem regressiva do prazo.
  useEffect(() => {
    const t = setInterval(() => setRestante(new Date(expiraEm).getTime() - Date.now()), 30_000);
    return () => clearInterval(t);
  }, [expiraEm]);

  // Acompanha o pedido (lendo o nosso banco — a confirmação vem pelo webhook).
  useEffect(() => {
    if (!acompanhando) return;
    const t = setInterval(async () => {
      const { status } = await consultarStatusPedido(pedidoId);
      if (status && status !== 'aguardando_pagamento') router.refresh();
    }, 5_000);
    return () => clearInterval(t);
  }, [acompanhando, pedidoId, router]);

  /** Valida o titular (CPF, estrangeiro ou terceiro) escolhido acima das formas; `null` = mostrou o erro. */
  function prepararTitular(): TitularCartao | null {
    setErro(null);
    if (semCpf) {
      const v = validarDocumentoEstrangeiro({ pais, documento: docEstrangeiro });
      if (!v.ok) {
        setErro({ texto: t(v.campo === 'pais' ? 'erros.paisInvalido' : 'erros.documentoEstrangeiroInvalido'), campo: v.campo });
        return null;
      }
    } else if (proprio && precisaCpf && !cpf) {
      setErro({ texto: t('informeCpf'), campo: 'cpf' });
      return null;
    }
    if (!proprio) {
      const v = validarTomador(tomador);
      if (!v.ok) {
        const chave = v.campo === 'documento' ? (tomador.tipo === 'cnpj' ? 'cnpj' : 'cpf') : v.campo;
        setErro({ texto: t(`tomador.erros.${chave}`), campo: v.campo });
        return null;
      }
    }
    return {
      cpf: proprio && precisaCpf && !semCpf ? cpf : undefined,
      estrangeiro: semCpf ? { pais, documento: normalizarDocumentoEstrangeiro(docEstrangeiro) } : null,
      tomador: proprio ? null : tomador,
    };
  }

  async function pagar(formaEscolhida: FormaPagamentoCodigo) {
    if (!prepararTitular()) return;
    setCarregando(true);
    setErro(null);
    const r = await pagarPedido({
      pedidoId,
      forma: formaEscolhida,
      parcelas,
      cpf: proprio && precisaCpf && !semCpf ? cpf : undefined,
      estrangeiro: semCpf ? { pais, documento: normalizarDocumentoEstrangeiro(docEstrangeiro) } : null,
      tomador: proprio ? null : tomador,
    });
    if (!r.ok) {
      setCarregando(false);
      setErro({ texto: r.error, campo: r.campo });
      return;
    }
    // GA4: forma de pagamento escolhida e cobrança gerada — SPEC §65.
    rastrear('add_payment_info', {
      currency: 'BRL',
      value: valorDaForma(formaEscolhida),
      payment_type: formaEscolhida === 'pix' ? 'pix' : 'cartao_credito',
      parcelas: formaEscolhida === 'cartao_credito' ? parcelas : 1,
      ...(formaEscolhida === 'pix' && descontoPix ? { discount: descontoPix.valor } : {}),
    });
    if (r.forma === 'pix') {
      setPix(r.pix);
      setCarregando(false);
    } else {
      window.location.assign(r.faturaUrl); // página segura do Asaas (cartão no Asaas só em rollback)
    }
  }

  /** Resultado do cartão da Pagar.me: aprovado → página recarrega já paga; em análise → acompanha. */
  function resultadoCartao(r: { ok: boolean; situacao?: 'aprovado' | 'em_analise'; campo?: string }) {
    if (!r.ok) {
      // Erro de titular (CPF/estrangeiro/terceiro) aparece acima, junto do campo.
      if (r.campo && !r.campo.startsWith('cobranca.')) setErro({ texto: '', campo: r.campo as NonNullable<typeof erro>['campo'] });
      return;
    }
    if (r.situacao === 'aprovado') router.refresh();
    else setAnalisando(true);
  }

  /** Atalho do lembrete (cartão selecionado → Pix com desconto). */
  function escolherPix() {
    setForma('pix');
    setErro(null);
    rastrear('pix_oferta_trocou', { currency: 'BRL', value: descontoPix?.totalPix, discount: descontoPix?.valor });
  }

  async function copiar() {
    if (!pix) return;
    await navigator.clipboard.writeText(pix.payload);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  }

  if ((retornoCartao || analisando) && !pix) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 text-center">
        <Loader2 className="h-8 w-8 text-marinho animate-spin mx-auto" />
        <h2 className="mt-3 text-lg font-bold text-marinho">{t('confirmando')}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {analisando ? t('cartao.analiseTexto') : t('confirmandoTexto')}
        </p>
        <button
          type="button"
          onClick={() => { setAnalisando(false); router.replace(caminho); }}
          className="mt-4 text-sm font-medium text-marinho hover:underline"
        >
          {t('voltarFormas')}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('totalAPagar')}</p>
          {(pix ? pix.valor < valorTotal : forma === 'pix' && !!descontoPix) ? (
            <p className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-turquesa-escuro">{f.moedaCentavos(pix ? pix.valor : descontoPix!.totalPix)}</span>
              <span className="text-sm text-slate-400 line-through">{f.moedaCentavos(valorTotal)}</span>
            </p>
          ) : (
            <p className="text-2xl font-bold text-marinho">{f.moedaCentavos(valorTotal)}</p>
          )}
        </div>
        <div className="text-right text-xs text-slate-500">
          <p className="flex items-center gap-1 justify-end"><Clock className="h-3.5 w-3.5" /> {t('prazo')}</p>
          <p className="font-semibold text-slate-700">{restante > 0 ? formatRestante(restante) : t('encerrado')}</p>
        </div>
      </div>

      {sandbox && (
        <div className="mx-5 mt-5 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-100 px-3 py-2 text-xs text-amber-800">
          <FlaskConical className="h-4 w-4 shrink-0 mt-0.5" />
          {t('sandbox')}
        </div>
      )}

      {/* Formas de pagamento */}
      {!pix && (
        <div className="p-5 space-y-5">
          <div className={`grid gap-3 ${formasVisiveis.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {formasVisiveis.map((fm) => {
              const Icon = ICONE[fm.codigo] ?? CreditCard;
              const ativo = fm.codigo === forma;
              const comDesconto = fm.codigo === 'pix' && !!fm.desconto;
              return (
                <button
                  key={fm.codigo}
                  type="button"
                  onClick={() => {
                    if (comDesconto && forma !== 'pix') return escolherPix();
                    setForma(fm.codigo);
                    setErro(null);
                  }}
                  className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                    ativo
                      ? comDesconto ? 'border-turquesa-escuro bg-turquesa/10 text-turquesa-escuro ring-1 ring-turquesa-escuro' : 'border-marinho bg-marinho/5 text-marinho'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  {comDesconto && (
                    <span className="absolute -top-2.5 right-2 rounded-full bg-destaque px-2 py-0.5 text-[10px] font-extrabold text-marinho shadow-sm">
                      {t('ofertaPix.seloBotao', { percentual: f.numero(fm.desconto!.percentual, { maximumFractionDigits: 2 }) })}
                    </span>
                  )}
                  <span className="flex items-center gap-2"><Icon className="h-4 w-4" /> {fm.nome}</span>
                  {descontoPix && (
                    <span className={`text-xs font-medium ${comDesconto ? 'text-turquesa-escuro' : 'text-slate-400'}`}>
                      {f.moedaCentavos(valorDaForma(fm.codigo))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {descontoPix && (
            <OfertaPix
              desconto={descontoPix}
              valorTotal={valorTotal}
              pixSelecionado={forma === 'pix'}
              cartao={formaCartao
                ? { parcelasMax: Math.max(...formaCartao.opcoesParcelas), juros: formaCartao.juros }
                : null}
              onEscolherPix={escolherPix}
            />
          )}

          <TomadorPagamento
            titular={titular}
            valor={tomador}
            onChange={setTomador}
            erroCampo={erro?.campo && erro.campo !== 'cpf' && erro.campo !== 'pais' && erro.campo !== 'documentoEstrangeiro' ? erro.campo : null}
          />

          {proprio && precisaCpf && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={estrangeiro}
                  onChange={(e) => {
                    setEstrangeiro(e.target.checked);
                    setErro(null);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-marinho focus:ring-marinho/30"
                />
                {t('estrangeiro.flag')}
              </label>

              {estrangeiro ? (
                <div className="space-y-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-600">{t('estrangeiro.pais')}</span>
                    <select
                      value={pais}
                      onChange={(e) => setPais(e.target.value)}
                      className={`mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-marinho/20 cursor-pointer ${
                        erro?.campo === 'pais' ? 'border-red-300' : 'border-slate-200'
                      }`}
                    >
                      <option value="">{t('estrangeiro.paisPlaceholder')}</option>
                      {paises.map((p, i) => (
                        <option key={p.codigo} value={p.codigo}>{p.nome}{p.destaque && !paises[i + 1]?.destaque ? ' ─────' : ''}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-600">{t('estrangeiro.documento')}</span>
                    <input
                      autoComplete="off"
                      value={docEstrangeiro}
                      onChange={(e) => setDocEstrangeiro(e.target.value.toUpperCase().slice(0, 30))}
                      placeholder={t('estrangeiro.documentoPlaceholder')}
                      className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-marinho/20 ${
                        erro?.campo === 'documentoEstrangeiro' ? 'border-red-300' : 'border-slate-200'
                      }`}
                    />
                    <span className="block mt-1 text-[11px] text-slate-400">{t('estrangeiro.ajuda')}</span>
                  </label>
                  {pixOculto && <p className="text-[11px] text-slate-500">{t('estrangeiro.semPix')}</p>}
                </div>
              ) : (
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{t('cpfPagador')}</span>
                  <input
                    inputMode="numeric"
                    value={cpf}
                    onChange={(e) => setCpf(maskCPF(e.target.value))}
                    placeholder="000.000.000-00"
                    className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-marinho/20 ${
                      erro?.campo === 'cpf' ? 'border-red-300' : 'border-slate-200'
                    }`}
                  />
                  <span className="block mt-1 text-[11px] text-slate-400">{t('cpfAjuda')}</span>
                </label>
              )}
            </div>
          )}

          {cartaoPagarme && formaAtual && pagarmePublicKey ? (
            <CartaoPagarme
              pedidoId={pedidoId}
              valorTotal={valorTotal}
              opcoesParcelas={formaAtual.opcoesParcelas}
              juros={formaAtual.juros ?? {}}
              publicKey={pagarmePublicKey}
              prepararTitular={prepararTitular}
              paisInicial={semCpf ? pais : 'BR'}
              tomadorEndereco={proprio ? null : tomador}
              telefoneInicial={telefoneInicial}
              bloqueado={restante <= 0}
              onResultado={resultadoCartao}
            />
          ) : (
          <>
          {forma === 'cartao_credito' && formaAtual && formaAtual.opcoesParcelas.length > 1 && (
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">{t('parcelamento')}</span>
              <select
                value={parcelas}
                onChange={(e) => setParcelas(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-marinho/20 cursor-pointer"
              >
                {formaAtual.opcoesParcelas.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? t('aVista', { valor: f.moedaCentavos(valorTotal) }) : t('parcelas', { n, valor: f.moedaCentavos(valorTotal / n) })}
                  </option>
                ))}
              </select>
            </label>
          )}

          {forma === 'cartao_credito' && (
            <p className="flex items-start gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-turquesa-escuro shrink-0" />
              {t('cartaoSeguro')}
            </p>
          )}

          {erro && <p className="text-sm text-red-600">{erro.texto}</p>}

          <button
            type="button"
            onClick={() => pagar(forma)}
            disabled={carregando || restante <= 0}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white transition-colors ${
              forma === 'pix' && descontoPix
                ? 'bg-turquesa-escuro hover:bg-turquesa py-3.5 text-base shadow-md shadow-turquesa/30'
                : 'bg-marinho hover:bg-marinho-escuro'
            }`}
          >
            {carregando ? <Loader2 className="h-4 w-4 animate-spin" /> : forma === 'pix' ? <QrCode className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
            {forma === 'pix'
              ? descontoPix ? t('ofertaPix.gerarPixValor', { valor: f.moedaCentavos(descontoPix.totalPix) }) : t('gerarPix')
              : t('pagarCartao')}
          </button>
          </>
          )}
          {/* No cartão da Pagar.me, erros do titular aparecem aqui (os do cartão ficam no próprio formulário). */}
          {cartaoPagarme && erro?.texto && <p className="text-sm text-red-600">{erro.texto}</p>}
        </div>
      )}

      {/* Pix gerado */}
      {pix && (
        <div className="p-5 space-y-4 text-center">
          {pix.valor < valorTotal && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-turquesa/10 px-3 py-1 text-xs font-semibold text-turquesa-escuro">
              {t('ofertaPix.descontoAplicado', { valor: f.moedaCentavos(Math.round((valorTotal - pix.valor) * 100) / 100) })}
            </p>
          )}
          <p className="text-sm text-slate-600">{t('abraApp')}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem base64 gerada pelo Asaas */}
          <img
            src={`data:image/png;base64,${pix.imagem}`}
            alt={t('qrAlt')}
            width={220}
            height={220}
            className="mx-auto rounded-xl border border-slate-100"
          />
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-600 mb-1">{t('copiaECola')}</p>
            <div className="flex items-stretch gap-2">
              <input readOnly value={pix.payload} className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600" />
              <button
                type="button"
                onClick={copiar}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 px-3 text-sm font-semibold text-marinho"
              >
                {copiado ? <Check className="h-4 w-4 text-turquesa-escuro" /> : <Copy className="h-4 w-4" />}
                {copiado ? t('copiado') : t('copiar')}
              </button>
            </div>
          </div>
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> {t('aguardando')}
          </p>
          <button
            type="button"
            onClick={() => { setPix(null); setErro(null); }}
            className="text-sm font-medium text-marinho hover:underline"
          >
            {t('outraForma')}
          </button>
        </div>
      )}
    </div>
  );
}
