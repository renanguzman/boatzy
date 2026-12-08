import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertTriangle, BadgeCheck, Clock, HandCoins, Wallet } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatCurrencyPrecise } from '@/lib/utils';
import { formatarData } from '@/lib/datas';
import { METODO_REPASSE } from '@/lib/repasses/rotulos';
import { SITUACAO_COMISSAO, ROTULO_COMISSAO_TIPO } from '@/lib/parceiros';
import FinanceiroAbas from '../_components/FinanceiroAbas';
import FilaComissoes from './_components/FilaComissoes';
import AcoesPagamento from './_components/AcoesPagamento';
import {
  ABAS_COMISSOES, carregarAPagar, carregarIndicadores, carregarLista, carregarPagamentos,
  listarParceirosComComissao, lerFiltros, type AbaComissoes, type FiltrosComissoes,
} from './_lib/consulta';

const brl = formatCurrencyPrecise;
const ABA_ROTULO: Record<AbaComissoes, string> = { a_pagar: 'A pagar', aguardando: 'Aguardando', atencao: 'Atenção', pagamentos: 'Pagamentos' };

function Indicador({ label, valor, sub, icon: Icon, cor }: { label: string; valor: string; sub?: string; icon: React.ElementType; cor: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <Icon className={`h-4 w-4 ${cor}`} />
      </div>
      <p className="mt-2 text-xl font-bold text-[#0B2447]">{valor}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>}
    </div>
  );
}

function href(f: FiltrosComissoes, extra: Record<string, string | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ aba: f.aba, parceiro: f.parceiro, ...extra })) if (v) p.set(k, v);
  return `/administrator/financeiro/comissoes?${p.toString()}`;
}

const th = 'px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400';
const controle = 'rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20';

export default async function AdminComissoesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const f = lerFiltros(await searchParams);
  const [k, parceiros] = await Promise.all([carregarIndicadores(), listarParceirosComComissao()]);

  const aPagar = f.aba === 'a_pagar' ? await carregarAPagar(f.parceiro) : null;
  const lista = f.aba === 'aguardando' || f.aba === 'atencao' ? await carregarLista(f.aba, f.parceiro) : null;
  const pagamentos = f.aba === 'pagamentos' ? await carregarPagamentos(f.parceiro) : null;
  const totalAtencao = k.atencao.alertas + k.atencao.semRegra + k.atencao.bloqueadas + k.atencao.retidas;

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B2447]/5">
          <Wallet className="h-5 w-5 text-[#0B2447]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0B2447]">Financeiro</h1>
          <p className="text-sm text-slate-500">
            Comissões dos parceiros: o que está liberado para pagar, o que aguarda e o que já foi pago. A comissão é um custo descontado da comissão do Boatzy
            (nunca do gestor) e é liberada na mesma regra do repasse ao gestor. Só reservas novas, pedidas com código de parceiro, geram comissão.
          </p>
        </div>
      </div>

      <FinanceiroAbas ativa="comissoes" />

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador label="A pagar agora" valor={brl(k.aPagar.valor)} sub={`${k.aPagar.comissoes} comissão(ões) · ${k.aPagar.parceiros} parceiro(s)`} icon={HandCoins} cor="text-emerald-500" />
        <Indicador label="Aguardando liberação" valor={brl(k.aguardando.valor)} sub={`${k.aguardando.comissoes} comissão(ões): passeio, prazo ou liquidação`} icon={Clock} cor="text-sky-500" />
        <Indicador label="Atenção" valor={String(totalAtencao)} sub={`${k.atencao.alertas} acima da comissão · ${k.atencao.semRegra} sem regra · ${k.atencao.bloqueadas + k.atencao.retidas} bloq./retidas`} icon={AlertTriangle} cor={totalAtencao ? 'text-amber-500' : 'text-slate-300'} />
        <Indicador label="Pago no mês" valor={brl(k.pagoMes.valor)} sub={`${k.pagoMes.pagamentos} pagamento(s)`} icon={BadgeCheck} cor="text-teal-600" />
      </div>

      {k.atencao.alertas > 0 && (
        <p role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {k.atencao.alertas} comissão(ões) de parceiro custam mais do que o Boatzy ganhou na reserva. Veja na aba{' '}
          <Link href={href(f, { aba: 'atencao' })} className="font-semibold underline">Atenção</Link>.
        </p>
      )}

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Situação">
        {ABAS_COMISSOES.map((a) => (
          <Link key={a} href={href(f, { aba: a })} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${a === f.aba ? 'bg-[#0B2447] text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-[#0B2447]'}`}>
            {ABA_ROTULO[a]}
          </Link>
        ))}
      </nav>

      <form method="GET" className="mb-5 flex flex-wrap items-end gap-3">
        <input type="hidden" name="aba" value={f.aba} />
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Parceiro
          <select name="parceiro" defaultValue={f.parceiro ?? ''} className={`${controle} mt-1 block min-w-[200px] normal-case tracking-normal`}>
            <option value="">Todos</option>
            {parceiros.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-xl bg-[#0B2447] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B3D91]">Filtrar</button>
        {f.parceiro && <Link href={href({ ...f, parceiro: null }, {})} className="pb-2.5 text-sm font-semibold text-slate-400 hover:text-[#0B2447]">Limpar</Link>}
      </form>

      {(aPagar?.truncado || lista?.truncado) && (
        <p className="mb-4 rounded-xl border border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-700">Mostrando as primeiras 3.000 comissões — filtre por parceiro para ver o restante.</p>
      )}

      {aPagar && <FilaComissoes grupos={aPagar.grupos} />}

      {lista && (
        <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead><tr className="border-b border-slate-100">
              <th className={th}>Pedido</th><th className={th}>Parceiro</th><th className={th}>Passeio</th><th className={th}>Situação</th>
              <th className={th}>Regra</th><th className={`${th} text-right`}>Comissão do Boatzy</th><th className={`${th} text-right`}>Parceiro</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-50">
              {lista.linhas.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">Nada por aqui.</td></tr>}
              {lista.linhas.map((c) => {
                const s = SITUACAO_COMISSAO[c.situacao];
                return (
                  <tr key={c.comissao_id}>
                    <td className="px-4 py-3"><Link href={`/administrator/pedidos/${c.pedido_id}`} className="font-semibold text-[#0B3D91] hover:underline">#{c.pedido_numero}</Link></td>
                    <td className="px-4 py-3 text-slate-700">{c.parceiro_nome} <span className="font-mono text-xs text-slate-400">{c.parceiro_codigo}</span></td>
                    <td className="px-4 py-3 text-slate-600"><span className="block max-w-[200px] truncate">{c.item_nome}</span><span className="text-xs text-slate-400">{c.fim_passeio ? formatarData(c.fim_passeio) : '—'}</span></td>
                    <td className="px-4 py-3">
                      <span title={s.dica} className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${s.cls}`}>{s.label}</span>
                      {c.acima_da_comissao && c.situacao !== 'bloqueada' && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">acima da comissão</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {c.regra_origem === 'nenhuma' ? '—' : `${ROTULO_COMISSAO_TIPO[c.regra_tipo]} ${c.regra_tipo === 'percentual' ? `${c.regra_valor}%` : brl(Number(c.regra_valor ?? 0))}`}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{brl(Number(c.comissao_boatzy))}</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#0B2447]">{c.valor == null ? '—' : brl(Number(c.valor))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pagamentos && (
        <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead><tr className="border-b border-slate-100">
              <th className={th}>Pagamento</th><th className={th}>Pago em</th><th className={th}>Parceiro</th><th className={th}>Meio</th>
              <th className={th}>Comissões</th><th className={th}>Comprovante</th><th className={`${th} text-right`}>Valor</th><th className={th}>Ações</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-50">
              {pagamentos.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">Nenhum pagamento a parceiros ainda.</td></tr>}
              {pagamentos.map((r) => (
                <tr key={r.id} className={r.status === 'cancelado' ? 'opacity-60' : ''}>
                  <td className="px-4 py-3 font-semibold text-[#0B2447]">#{r.numero}{r.status === 'cancelado' && <span title={r.motivo_cancelamento ?? ''} className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">cancelado</span>}</td>
                  <td className="px-4 py-3 text-slate-600">{formatarData(r.pago_em)}</td>
                  <td className="px-4 py-3 text-slate-700">{r.parceiro_nome}</td>
                  <td className="px-4 py-3 text-slate-600">{METODO_REPASSE[r.metodo]}</td>
                  <td className="px-4 py-3 text-slate-600">{r.itens}</td>
                  <td className="px-4 py-3">
                    {r.comprovante_key
                      ? <a href={`/api/administrator/comissoes/${r.id}/comprovante`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#0B3D91] hover:underline">Abrir</a>
                      : <span className={`text-xs font-semibold ${r.status === 'pago' ? 'text-amber-600' : 'text-slate-400'}`}>{r.status === 'pago' ? 'Pendente' : '—'}</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#0B2447]">{brl(Number(r.valor_total))}</td>
                  <td className="px-4 py-3"><AcoesPagamento pagamentoId={r.id} parceiroId={r.parceiro_id} numero={r.numero} temComprovante={!!r.comprovante_key} cancelado={r.status === 'cancelado'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
