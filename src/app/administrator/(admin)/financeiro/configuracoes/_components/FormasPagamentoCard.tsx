'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, QrCode, Loader2, Check } from 'lucide-react';
import type { FormaPagamentoCodigo, GatewayPagamento } from '@/types/supabase';
import { salvarFormaPagamento, salvarTabelaJuros } from '../actions';
import { calcularDescontoPix, DESCONTO_PIX_MAXIMO } from '@/lib/pagamentos/valores';

type Forma = {
  codigo: FormaPagamentoCodigo;
  nome: string;
  ativo: boolean;
  parcelas_max: number;
  valor_minimo_parcela: number | null;
  gateway: GatewayPagamento;
  desconto_percentual: number;
};

/** Contexto para o aviso do desconto no Pix: taxas de comissão em vigor (SPEC §124). */
type TaxasContexto = { taxaGeral: number | null; taxasProprias: number[] };

const GATEWAY_LABEL: Record<GatewayPagamento, string> = { asaas: 'Asaas', pagarme: 'Stone / Pagar.me' };

const ICONE: Record<FormaPagamentoCodigo, React.ElementType> = { pix: QrCode, cartao_credito: CreditCard };

function Toggle({ ativo, onChange, disabled }: { ativo: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ativo}
      onClick={() => onChange(!ativo)}
      disabled={disabled}
      className={`relative w-10 h-6 rounded-full transition-colors disabled:opacity-50 ${ativo ? 'bg-emerald-500' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${ativo ? 'translate-x-4' : ''}`} />
    </button>
  );
}

function LinhaForma({ forma, juros, pagarmeConfigurada, taxas }: {
  forma: Forma; juros: Record<number, number>; pagarmeConfigurada: boolean; taxas: TaxasContexto;
}) {
  const router = useRouter();
  const ehCartao = forma.codigo === 'cartao_credito';
  const ehPix = forma.codigo === 'pix';
  const descontoInicial = Number(forma.desconto_percentual ?? 0) > 0 ? String(forma.desconto_percentual).replace('.', ',') : '';
  const [desconto, setDesconto] = useState(descontoInicial);
  const [ativo, setAtivo] = useState(forma.ativo);
  const [parcelas, setParcelas] = useState(forma.parcelas_max);
  const [gateway, setGateway] = useState<GatewayPagamento>(forma.gateway);
  const [minimo, setMinimo] = useState(forma.valor_minimo_parcela != null ? String(forma.valor_minimo_parcela) : '');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ ok: boolean; texto: string } | null>(null);

  const alterado =
    ativo !== forma.ativo ||
    gateway !== forma.gateway ||
    parcelas !== forma.parcelas_max ||
    minimo !== (forma.valor_minimo_parcela != null ? String(forma.valor_minimo_parcela) : '') ||
    (ehPix && desconto !== descontoInicial);

  async function handleSalvar() {
    setSalvando(true);
    setMensagem(null);
    const r = await salvarFormaPagamento({
      codigo: forma.codigo, ativo, parcelasMax: parcelas, valorMinimoParcela: minimo, gateway,
      ...(ehPix ? { descontoPercentual: desconto } : {}),
    });
    setSalvando(false);
    if (r.ok) {
      setMensagem({ ok: true, texto: 'Salvo.' });
      router.refresh();
    } else {
      setMensagem({ ok: false, texto: r.error });
    }
  }

  const Icon = ICONE[forma.codigo] ?? CreditCard;

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-50 flex items-center justify-center">
            <Icon className="w-4 h-4 text-[#0B2447]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-700">{forma.nome}</p>
            <p className="text-xs text-slate-400">
              {ativo ? 'Disponível no pagamento' : 'Oculta no pagamento'} · processada por {GATEWAY_LABEL[forma.gateway]}
            </p>
          </div>
        </div>
        <Toggle ativo={ativo} onChange={setAtivo} disabled={salvando} />
      </div>

      {ehCartao && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 ml-12">
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-slate-500">Gateway do cartão</span>
            <select
              value={gateway}
              onChange={(e) => setGateway(e.target.value as GatewayPagamento)}
              disabled={salvando}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 cursor-pointer"
            >
              <option value="pagarme" disabled={!pagarmeConfigurada && forma.gateway !== 'pagarme'}>
                Stone / Pagar.me — formulário no site, juros pagos pelo cliente{pagarmeConfigurada ? '' : ' (não configurada)'}
              </option>
              <option value="asaas">Asaas — página de pagamento do Asaas (legado / rollback)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Parcelamento máximo</span>
            <select
              value={parcelas}
              onChange={(e) => setParcelas(Number(e.target.value))}
              disabled={salvando}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 cursor-pointer"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n === 1 ? '1x (só à vista)' : `até ${n}x`}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500">Valor mínimo por parcela (R$)</span>
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder="Sem mínimo"
              value={minimo}
              onChange={(e) => setMinimo(e.target.value)}
              disabled={salvando || parcelas === 1}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 disabled:bg-slate-50 disabled:text-slate-400"
            />
          </label>
          <p className="sm:col-span-2 text-[11px] text-slate-400">
            Vale para todos os pedidos gerados a partir da alteração.{' '}
            {gateway === 'pagarme'
              ? 'Na Stone/Pagar.me, os juros do parcelado são pagos pelo cliente (tabela abaixo); o à vista não tem juros.'
              : 'No Asaas, o parcelado não cobra juros do cliente — a tarifa maior é absorvida pelo Boatzy.'}
          </p>
        </div>
      )}

      {ehPix && <DescontoPix valor={desconto} onChange={setDesconto} disabled={salvando} taxas={taxas} />}

      {ehCartao && forma.gateway === 'pagarme' && <TabelaJuros juros={juros} parcelasMax={forma.parcelas_max} />}

      {(alterado || mensagem) && (
        <div className="flex items-center gap-3 mt-4 ml-12">
          {alterado && (
            <button
              type="button"
              onClick={handleSalvar}
              disabled={salvando}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B2447] text-white text-sm font-semibold hover:bg-[#0B3D91] disabled:opacity-50 transition-colors"
            >
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Salvar
            </button>
          )}
          {mensagem && (
            <span className={`text-sm ${mensagem.ok ? 'text-emerald-600' : 'text-red-600'}`}>{mensagem.texto}</span>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Desconto (%) para quem paga com Pix — pago pelo Boatzy, sai da comissão (como o
 * cupom) e vale só no pedido da reserva (SPEC §124). Mostra um exemplo e avisa quando
 * a comissão de algum gestor não cobre o desconto inteiro.
 */
function DescontoPix({ valor, onChange, disabled, taxas }: {
  valor: string; onChange: (v: string) => void; disabled: boolean; taxas: TaxasContexto;
}) {
  const percentual = Number(valor.replace(',', '.')) || 0;
  const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Exemplo com a taxa geral: R$ 1.000 em itens do gestor.
  const taxa = taxas.taxaGeral ?? 0;
  const itens = 1000;
  const comissao = Math.round(itens * (taxa / 100));
  const exemplo = calcularDescontoPix({ valorTotal: itens + comissao, percentual, comissaoDisponivel: comissao });

  // O desconto inteiro cabe na comissão quando d ≤ t / (1 + t) (sem cupom).
  const cabe = (t: number) => percentual <= (t / (100 + t)) * 100 + 1e-9;
  const limitadosGeral = taxas.taxaGeral != null && percentual > 0 && !cabe(taxas.taxaGeral);
  const limitadosProprios = percentual > 0 ? taxas.taxasProprias.filter((t) => !cabe(t)).length : 0;

  return (
    <div className="mt-4 ml-12 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
      <label className="block max-w-xs">
        <span className="text-xs font-semibold text-slate-600">Desconto para quem paga com Pix (%)</span>
        <input
          inputMode="decimal"
          placeholder="0 = sem desconto"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20"
        />
      </label>
      <p className="mt-2 text-[11px] text-slate-500">
        De 0% a {DESCONTO_PIX_MAXIMO}%. Pago pelo Boatzy: sai da comissão (como o cupom), o gestor recebe o valor integral.
        Calculado sobre o total já com cupom e limitado ao que sobra da comissão. Vale para os Pix gerados a partir da alteração,
        só no pagamento da reserva (na cobrança avulsa quem decide o desconto é o gestor). O checkout e as páginas dos passeios
        destacam a vantagem.
      </p>
      {percentual > 0 && taxas.taxaGeral != null && (
        <p className="mt-2 text-[11px] text-slate-600">
          Exemplo com a taxa geral ({taxa.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%): passeio de {moeda(itens)} →
          cliente paga <b>{moeda(itens + comissao)}</b> no cartão e <b>{moeda(exemplo.totalPix)}</b> no Pix
          (desconto de {moeda(exemplo.valor)}; comissão do Boatzy cai de {moeda(comissao)} para {moeda(comissao - exemplo.valor)}).
        </p>
      )}
      {(limitadosGeral || limitadosProprios > 0) && (
        <p className="mt-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          {limitadosGeral && 'A taxa geral não cobre o desconto inteiro: '}
          {limitadosProprios > 0 && `${limitadosProprios} gestor(es) com taxa específica não cobrem o desconto inteiro: `}
          nesses pedidos o desconto fica limitado ao valor da comissão (o cliente vê o valor real no checkout).
        </p>
      )}
    </div>
  );
}

/**
 * Acréscimo (%) sobre o valor à vista para cada nº de parcelas — juros 100% pagos
 * pelo cliente (SPEC §109). Deve cobrir o MDR parcelado + a antecipação do contrato Stone.
 */
function TabelaJuros({ juros, parcelasMax }: { juros: Record<number, number>; parcelasMax: number }) {
  const router = useRouter();
  const inicial = () => Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 2, String(juros[i + 2] ?? 0)]));
  const [tabela, setTabela] = useState<Record<number, string>>(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ ok: boolean; texto: string } | null>(null);
  const alterada = Object.entries(tabela).some(([n, v]) => Number(v.replace(',', '.')) !== (juros[Number(n)] ?? 0));
  const zerada = Array.from({ length: parcelasMax - 1 }, (_, i) => i + 2).every((n) => !(juros[n] > 0));

  async function salvar() {
    setSalvando(true);
    setMensagem(null);
    const r = await salvarTabelaJuros(tabela);
    setSalvando(false);
    setMensagem(r.ok ? { ok: true, texto: 'Tabela salva.' } : { ok: false, texto: r.error });
    if (r.ok) router.refresh();
  }

  return (
    <div className="mt-5 ml-12 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="text-xs font-semibold text-slate-500">Juros do parcelamento (acréscimo sobre o valor à vista)</p>
      <p className="text-[11px] text-slate-400 mt-0.5 mb-3">
        Pago pelo cliente. O checkout mostra o valor à vista, a parcela e o total a prazo. Parcelas acima do máximo ficam guardadas.
      </p>
      {parcelasMax > 1 && zerada && (
        <p className="mb-3 text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          Tabela zerada: o parcelado está saindo sem juros (custo absorvido pelo Boatzy).
        </p>
      )}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
          <label key={n} className={`block ${n > parcelasMax ? 'opacity-50' : ''}`}>
            <span className="text-[11px] font-semibold text-slate-500">{n}x (%)</span>
            <input
              inputMode="decimal"
              value={tabela[n]}
              onChange={(e) => setTabela((t) => ({ ...t, [n]: e.target.value }))}
              disabled={salvando}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20"
            />
          </label>
        ))}
      </div>
      {(alterada || mensagem) && (
        <div className="flex items-center gap-3 mt-3">
          {alterada && (
            <button
              type="button"
              onClick={salvar}
              disabled={salvando}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B2447] text-white text-sm font-semibold hover:bg-[#0B3D91] disabled:opacity-50 transition-colors"
            >
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Salvar tabela
            </button>
          )}
          {mensagem && <span className={`text-sm ${mensagem.ok ? 'text-emerald-600' : 'text-red-600'}`}>{mensagem.texto}</span>}
        </div>
      )}
    </div>
  );
}

export default function FormasPagamentoCard({ formas, juros, pagarmeConfigurada, taxaGeral, taxasProprias }: {
  formas: Forma[];
  juros: Record<number, number>;
  pagarmeConfigurada: boolean;
  taxaGeral: number | null;
  taxasProprias: number[];
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <p className="text-xs font-semibold text-slate-400 tracking-wide uppercase">Formas de pagamento</p>
      <p className="text-sm text-slate-500 mt-1 mb-5">Quais formas o cliente pode usar, o desconto no Pix e o parcelamento do cartão.</p>
      <ul className="divide-y divide-slate-100">
        {formas.map((f) => (
          <LinhaForma
            key={`${f.codigo}-${f.ativo}-${f.parcelas_max}-${f.valor_minimo_parcela}-${f.gateway}-${f.desconto_percentual}`}
            forma={f}
            juros={juros}
            pagarmeConfigurada={pagarmeConfigurada}
            taxas={{ taxaGeral, taxasProprias }}
          />
        ))}
      </ul>
    </div>
  );
}
