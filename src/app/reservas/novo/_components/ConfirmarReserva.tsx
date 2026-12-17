'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2, Tag, X, AlertCircle, Clock, ShieldCheck } from 'lucide-react';
import { criarReserva, validarCupom, type IndicacaoReserva as IndicacaoValor, type ModalidadeReserva } from '../actions';
import { useFormatos, type Formatos } from '@/i18n/formatos';
import { calcularDescontoPix, calcularValoresPedido, valoresParaCliente } from '@/lib/pagamentos/valores';
import { rastrear } from '@/lib/analytics';
import TermoAceite from '@/components/termos/TermoAceite';
import VerificarCelular from '@/components/auth/VerificarCelular';
import { useSelecaoOpcionais } from './OpcionaisCheckout';
import IndicacaoReserva from './IndicacaoReserva';
import AceitePoliticaCancelamento from './AceitePoliticaCancelamento';
import { prazosNaData, type PoliticaPasseioPublica } from '@/lib/cancelamento/publico';
import type { AceiteTermoCliente, TermoParaAceite } from '@/lib/termos/tipos';
import type { CupomTipoDesconto } from '@/types/supabase';

type Props = {
  roteiroId: string;
  data: string;
  flex: number;
  pessoas: number;
  /** Modelo de cobrança escolhido no BookingCard do roteiro. */
  modalidade: ModalidadeReserva;
  /** Quantidade de diárias — só relevante quando `modalidade === 'diaria'`. */
  diarias?: number;
  /** Valor unitário do modelo (dia, diária ou pessoa). */
  precoUnitario: number | null;
  /** Multiplicador do subtotal: diárias, pessoas, ou 1 (modelo Roteiro). */
  multiplicador: number;
  /**
   * Taxa de serviço efetiva (%) do gestor dono do alvo — resolvida no servidor
   * (ver SPEC §14). Só entra na conta: o cliente vê os valores com ela embutida.
   */
  taxaPercent: number;
  /** Termo `reserva_cliente` vigente — quando presente, o aceite é obrigatório para enviar. */
  termo: TermoParaAceite | null;
  /** Celular da conta e se já foi verificado por WhatsApp; `exigido` falso quando o WhatsApp não está configurado. */
  celular: { exigido: boolean; atual: string | null; verificado: boolean };
  /** Desconto (%) do Pix configurado no admin — prévia do valor no Pix (SPEC §124). 0 = sem desconto. */
  descontoPixPercentual?: number;
  /** Política de cancelamento do passeio — resumo na data e aceite obrigatório (D14). null = sem política. */
  politicaCancelamento?: PoliticaPasseioPublica | null;
};

type CupomAplicado = {
  codigo: string;
  tipoDesconto: CupomTipoDesconto;
  valor: number;
  descontoValor: number;
  limitadoTaxa: boolean;
};

function formatDesconto(c: CupomAplicado, f: Formatos): string {
  return c.tipoDesconto === 'percentual'
    ? `${f.numero(c.valor, { maximumFractionDigits: 2 })}%`
    : f.moeda(c.valor);
}

function formatContagem(ms: number): string {
  const totalSeg = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSeg / 60);
  const seg = totalSeg % 60;
  return `${min}m ${seg.toString().padStart(2, '0')}s`;
}

export default function ConfirmarReserva({
  roteiroId, data, flex, pessoas, modalidade, diarias,
  precoUnitario, multiplicador, taxaPercent, termo, celular, descontoPixPercentual = 0,
  politicaCancelamento = null,
}: Props) {
  const router = useRouter();
  const t = useTranslations('ConfirmarReserva');
  const tReservar = useTranslations('Reservar');
  const f = useFormatos();
  const tComum = useTranslations('Comum');
  const tCancelamento = useTranslations('Cancelamento');
  // Opcionais: escolhidos no roteiro e ajustáveis aqui (OpcionaisCheckout) — mesmo estado.
  const { selecionados: adicionaisIds, totalAdicionais, setTravado } = useSelecaoOpcionais();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviada, setEnviada] = useState(false);
  const [celularOk, setCelularOk] = useState(celular.verificado);

  // Opcionais travados do clique em "Confirmar solicitação" em diante; destrava se o envio falhar.
  useEffect(() => {
    setTravado(loading || enviada);
  }, [loading, enviada, setTravado]);

  // Política de cancelamento na data (mesmas datas que a reserva grava) e o aceite dela (D14).
  const politicaNaData = politicaCancelamento ? prazosNaData(politicaCancelamento, data) : null;
  const [politicaAceita, setPoliticaAceita] = useState(false);

  // Aceite do termo da reserva (feito no modal do TermoAceite).
  const [aceiteTermo, setAceiteTermo] = useState<AceiteTermoCliente | null>(null);
  const [comprovanteAceite, setComprovanteAceite] = useState<{ evidenciaHash: string; aceitoEm: string } | null>(null);

  // Cupom — pré-visualização em tempo real (não recarrega a página).
  const [cupomInput, setCupomInput] = useState('');
  const [cupomAplicado, setCupomAplicado] = useState<CupomAplicado | null>(null);
  const [validando, setValidando] = useState(false);
  const [erroCupom, setErroCupom] = useState<string | null>(null);
  const [bloqueadoAte, setBloqueadoAte] = useState<Date | null>(null);
  const [agora, setAgora] = useState(() => Date.now());

  // Indicação (opcional): parceiro / Instagram / Facebook / Google / outro — SPEC §114.
  const [indicacao, setIndicacao] = useState<IndicacaoValor | null>(null);

  // GA4: início do checkout (tela de confirmação da solicitação) — SPEC §65.
  useEffect(() => {
    const total = precoUnitario != null
      ? valoresParaCliente({ precoUnitario, multiplicador, totalAdicionais, taxaPercent, descontoCupom: 0 }).total
      : undefined;
    rastrear('begin_checkout', {
      currency: 'BRL',
      value: total,
      items: [{ item_id: roteiroId, item_category: 'roteiro', quantity: 1, price: total }],
      modalidade,
      pessoas,
    });
    // Só ao abrir a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Contagem regressiva do bloqueio por tentativas — atualiza a cada segundo até liberar.
  useEffect(() => {
    if (!bloqueadoAte) return;
    const t = setInterval(() => {
      if (bloqueadoAte.getTime() <= Date.now()) {
        setBloqueadoAte(null);
        setErroCupom(null);
      } else {
        setAgora(Date.now());
      }
    }, 1000);
    return () => clearInterval(t);
  }, [bloqueadoAte]);

  const bloqueado = bloqueadoAte != null && bloqueadoAte.getTime() > agora;

  // Opcionais mudaram com cupom aplicado: o desconto sai da comissão, que depende do total — revalida
  // o mesmo código com a nova seleção (validação ok não conta como tentativa); se deixar de valer, sai.
  const chaveOpcionais = adicionaisIds.join(',');
  const chaveAnterior = useRef(chaveOpcionais);
  useEffect(() => {
    if (chaveAnterior.current === chaveOpcionais) return;
    chaveAnterior.current = chaveOpcionais;
    const codigo = cupomAplicado?.codigo;
    if (!codigo) return;
    let cancelado = false;
    (async () => {
      const result = await validarCupom({
        roteiroId, adicionaisIds, codigo, modalidade, diarias, pessoas, data,
      });
      if (cancelado) return;
      if (result.ok) {
        setCupomAplicado(result.cupom);
      } else {
        setCupomAplicado(null);
        setErroCupom(t('cupomRemovido', { codigo, motivo: result.error }));
      }
    })();
    return () => { cancelado = true; };
    // Só reage à troca de opcionais.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveOpcionais]);

  async function handleAplicarCupom() {
    if (validando || bloqueado || !cupomInput.trim()) return;
    setValidando(true);
    setErroCupom(null);
    const result = await validarCupom({
      roteiroId, adicionaisIds, codigo: cupomInput, modalidade, diarias, pessoas, data,
    });
    setValidando(false);
    if (result.ok) {
      setCupomAplicado(result.cupom);
      setCupomInput('');
    } else {
      setErroCupom(result.error);
      if (result.bloqueadoAte) setBloqueadoAte(new Date(result.bloqueadoAte));
    }
  }

  function handleRemoverCupom() {
    setCupomAplicado(null);
    setErroCupom(null);
  }

  async function handleConfirm() {
    if (loading || enviada) return;
    setTravado(true);
    setLoading(true);
    setError(null);
    const result = await criarReserva({
      roteiroId, data, flex, pessoas, adicionaisIds, modalidade, diarias,
      cupomCodigo: cupomAplicado?.codigo,
      indicacao: indicacao ?? undefined,
      aceiteTermo: aceiteTermo ?? undefined,
      aceitePolitica: politicaNaData && politicaAceita ? { versaoId: politicaNaData.politica.versaoId } : undefined,
    });
    setLoading(false);
    if (result.ok) {
      setComprovanteAceite(result.aceite);
      setEnviada(true);
      rastrear('solicitar_reserva', {
        currency: 'BRL',
        value: valores?.total,
        item_id: roteiroId,
        modalidade,
        pessoas,
        cupom: cupomAplicado?.codigo,
      });
    } else if (result.aceiteCodigo === 'politica_ausente' || result.aceiteCodigo === 'politica_mudou') {
      // Política mudou (ou não foi aceita): recarrega para mostrar a vigente e pede o aceite de novo.
      setError(result.error);
      setPoliticaAceita(false);
      if (result.aceiteCodigo === 'politica_mudou') router.refresh();
    } else if (result.aceiteCodigo) {
      // Problema no aceite: exige nova leitura. Se o termo mudou (ou foi
      // publicado agora), recarrega a página para exibir a versão vigente.
      setError(result.error);
      setAceiteTermo(null);
      if (result.aceiteCodigo === 'versao_desatualizada' || result.aceiteCodigo === 'aceite_ausente') {
        router.refresh();
      }
    } else {
      setError(result.error);
      // Se o cupom deixou de valer entre a pré-visualização e o envio, não fica "aplicado" na tela.
      setCupomAplicado(null);
    }
  }

  const aguardandoAceite = !!termo && !aceiteTermo;
  const aguardandoPolitica = !!politicaNaData && !politicaAceita;
  const aguardandoCelular = celular.exigido && !celularOk;

  if (enviada) {
    return (
      <div className="mt-6 rounded-2xl border border-turquesa/40 bg-turquesa/10 p-6 text-center">
        <CheckCircle2 className="h-10 w-10 text-turquesa mx-auto mb-3" />
        <h2 className="text-lg font-bold text-marinho">{t('enviada.titulo')}</h2>
        <p className="text-sm text-turquesa-escuro mt-1">
          {t.rich('enviada.texto', { b: (texto) => <strong>{texto}</strong> })}
        </p>
        {comprovanteAceite && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/70 border border-turquesa/40 px-3 py-1 text-[11px] text-marinho">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t.rich('enviada.aceite', {
              data: f.dataHora(comprovanteAceite.aceitoEm),
              protocolo: comprovanteAceite.evidenciaHash.slice(0, 12).toUpperCase(),
              mono: (texto) => <span className="font-mono">{texto}</span>,
            })}
          </p>
        )}
        <div className="mt-5 flex items-center justify-center gap-3">
          <Link
            href="/buscar"
            className="px-5 py-2.5 bg-marinho hover:bg-marinho-escuro text-white text-sm font-semibold rounded-xl transition-colors"
          >
            {t('enviada.explorar')}
          </Link>
        </div>
      </div>
    );
  }

  // Mesma conta do pedido, com a taxa de serviço embutida nas linhas (o cliente
  // não vê a taxa separada). O desconto do cupom já vem limitado do servidor.
  const valores = precoUnitario != null
    ? valoresParaCliente({
        precoUnitario, multiplicador, totalAdicionais, taxaPercent,
        descontoCupom: cupomAplicado?.descontoValor ?? 0,
      })
    : null;

  // Prévia do desconto no Pix (SPEC §124): mesma conta do checkout, com o cupom já aplicado.
  const descontoPix = precoUnitario != null && descontoPixPercentual > 0
    ? (() => {
        const v = calcularValoresPedido({
          precoUnitario, multiplicador, totalAdicionais, taxaPercent, descontoCupom: cupomAplicado?.descontoValor ?? 0,
        });
        return calcularDescontoPix({
          valorTotal: v.valorTotal, percentual: descontoPixPercentual, comissaoDisponivel: v.valorComissao - v.valorDesconto,
        });
      })()
    : null;

  return (
    <>
      {/* Valores + cupom */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-5">
          {valores ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">
                    {tReservar(`linha.${modalidade}`)}
                    {multiplicador > 1 ? ` × ${multiplicador}` : ''}
                  </span>
                  <span className="font-medium text-grafite">{f.moeda(valores.passeio)}</span>
                </div>
                {totalAdicionais > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">{tReservar('adicionais')}</span>
                    <span className="font-medium text-grafite">{f.moeda(valores.adicionais)}</span>
                  </div>
                )}
                {cupomAplicado && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-turquesa-escuro">{t('desconto', { codigo: cupomAplicado.codigo })}</span>
                    <span className="font-medium text-turquesa-escuro">-{f.moeda(valores.desconto)}</span>
                  </div>
                )}
                {cupomAplicado?.limitadoTaxa && (
                  <p className="text-xs text-slate-400">{t('descontoMaximo')}</p>
                )}
              </div>

              {/* Cupom de desconto */}
              <div className="pt-4 border-t border-slate-100">
                {cupomAplicado ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-turquesa/10 border border-turquesa/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2 text-sm text-marinho min-w-0">
                      <Tag className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {t.rich('cupomAplicado', {
                          codigo: cupomAplicado.codigo,
                          mono: (texto) => <strong className="font-mono">{texto}</strong>,
                        })}
                        <span className="text-turquesa-escuro"> ({formatDesconto(cupomAplicado, f)})</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoverCupom}
                      title={t('removerCupom')}
                      className="text-turquesa-escuro hover:text-marinho transition shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={cupomInput}
                        onChange={(e) => setCupomInput(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAplicarCupom();
                          }
                        }}
                        disabled={bloqueado || validando}
                        placeholder={t('codigoCupom')}
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase tracking-wide text-grafite placeholder:text-slate-400 placeholder:font-sans placeholder:tracking-normal placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-marinho/20 focus:border-marinho/40 transition disabled:bg-slate-50 disabled:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={handleAplicarCupom}
                        disabled={bloqueado || validando || !cupomInput.trim()}
                        className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold text-marinho transition flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {validando ? <Loader2 className="h-4 w-4 animate-spin" /> : tComum('aplicar')}
                      </button>
                    </div>
                    {bloqueado && bloqueadoAte ? (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        {t('muitasTentativas', { tempo: formatContagem(bloqueadoAte.getTime() - agora) })}
                      </p>
                    ) : erroCupom ? (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {erroCupom}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <span className="text-base font-bold text-marinho">{t('totalEstimado')}</span>
                <span className="text-xl font-bold text-marinho">{f.moeda(valores.total)}</span>
              </div>
              {descontoPix && descontoPix.valor > 0 && (
                <p className="mt-2 rounded-lg bg-turquesa/10 px-3 py-2 text-xs font-semibold text-turquesa-escuro">
                  {tReservar('pix.solicitacao', {
                    valor: f.moedaCentavos(descontoPix.totalPix),
                    percentual: f.numero(descontoPix.percentual, { maximumFractionDigits: 2 }),
                  })}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              {t('precoACombinar')}
            </p>
          )}
        </div>
      </div>

      {/* Indicação (opcional) — seção separada, logo abaixo dos valores e do cupom */}
      <IndicacaoReserva onChange={setIndicacao} disabled={loading} />

      {politicaNaData && (
        <AceitePoliticaCancelamento
          naData={politicaNaData}
          horarioSaida={politicaCancelamento?.horarioSaida ?? null}
          aceita={politicaAceita}
          onChange={(v) => { setPoliticaAceita(v); setError(null); }}
          disabled={loading}
        />
      )}

      {termo && (
        <div className="mt-6">
          <TermoAceite
            key={termo.id}
            termo={termo}
            aceite={aceiteTermo}
            onAceitar={(a) => { setAceiteTermo(a); setError(null); }}
            finalidade={t('finalidadeTermo')}
            disabled={loading}
          />
        </div>
      )}

      {celular.exigido && !celular.verificado && (
        <div className="mt-6">
          <VerificarCelular celularAtual={celular.atual} onVerificado={() => { setCelularOk(true); setError(null); }} />
        </div>
      )}

      <div className="mt-6">
        {error && (
          <p className="mb-3 text-sm font-medium text-red-600 text-center" role="alert">
            {error}
          </p>
        )}
        <button
          onClick={handleConfirm}
          disabled={loading || aguardandoAceite || aguardandoPolitica || aguardandoCelular}
          className="w-full bg-marinho hover:bg-marinho-escuro disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('enviando')}
            </>
          ) : (
            t('confirmar')
          )}
        </button>
        {aguardandoPolitica && (
          <p className="mt-2 text-xs font-medium text-slate-500 text-center">
            {tCancelamento('aceite.pendente')}
          </p>
        )}
        {aguardandoAceite && (
          <p className="mt-2 text-xs font-medium text-slate-500 text-center">
            {t('leiaTermos')}
          </p>
        )}
        <p className="mt-2 text-xs text-slate-400 text-center">
          {t('naoCobrado')}
        </p>
      </div>
    </>
  );
}
