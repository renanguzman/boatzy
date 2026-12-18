'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, HandCoins, Landmark } from 'lucide-react';
import { formatarData } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { ROTULO_TIPO_CHAVE, formatarChavePix } from '@/lib/recebimento-tipos';
import type { GrupoParceiro } from '../_lib/consulta';
import RegistrarPagamentoParceiroModal from './RegistrarPagamentoParceiroModal';
import AjustarComissaoBotao from './AjustarComissaoBotao';

const brl = formatCurrencyPrecise;

/** Comissões liberadas por parceiro: marque o que entra no pagamento e registre. */
export default function FilaComissoes({ grupos }: { grupos: GrupoParceiro[] }) {
  const [desmarcadas, setDesmarcadas] = useState<Set<string>>(new Set());
  const [aberto, setAberto] = useState<GrupoParceiro | null>(null);

  if (grupos.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center shadow-sm">
        <HandCoins className="mx-auto h-8 w-8 text-slate-300" />
        <p className="mt-3 text-sm font-semibold text-[#0B2447]">Nenhuma comissão de parceiro liberada agora</p>
        <p className="mt-1 text-xs text-slate-500">
          Uma comissão é liberada na mesma regra do repasse ao gestor: pagamento liquidado, passeio realizado e prazo de espera vencido. Só reservas novas (pedidas com um código de parceiro) geram comissão.
        </p>
      </div>
    );
  }

  const alternar = (id: string) =>
    setDesmarcadas((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id); else novo.add(id);
      return novo;
    });
  const marcadasDe = (g: GrupoParceiro) => g.comissoes.filter((c) => !desmarcadas.has(c.comissao_id));

  return (
    <div className="space-y-5">
      {grupos.map((g) => {
        const marcadas = marcadasDe(g);
        const valor = marcadas.reduce((s, c) => s + Number(c.valor ?? 0), 0);
        const todas = marcadas.length === g.comissoes.length;
        const p = g.parceiro;
        return (
          <section key={p.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            <header className="flex flex-col gap-3 border-b border-slate-100 p-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0B2447]">{p.nome} <span className="ml-1 font-mono text-xs font-semibold text-slate-400">{p.codigo}</span></h2>
                {g.temPix ? (
                  <p className="mt-2 flex items-start gap-2 text-sm text-slate-700">
                    <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span className="min-w-0 break-words">
                      Pix · {p.pix_tipo_chave ? ROTULO_TIPO_CHAVE[p.pix_tipo_chave] : 'chave'} {formatarChavePix(p.pix_tipo_chave, p.pix_chave)}
                      <span className="block text-xs text-slate-500">Titular: {p.titular_nome}</span>
                    </span>
                  </p>
                ) : (
                  <p role="alert" className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    Este parceiro não tem Pix completo. <Link href={`/administrator/parceiros/${p.id}/editar`} className="underline">Edite o cadastro</Link> para poder registrar o pagamento.
                  </p>
                )}
              </div>
              <div className="shrink-0 text-left lg:text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Selecionado</p>
                <p className="text-xl font-bold text-[#0B2447]">{brl(valor)}</p>
                <p className="text-xs text-slate-400">de {brl(g.total)} liberados</p>
                <button
                  type="button"
                  disabled={!g.temPix || marcadas.length === 0}
                  onClick={() => setAberto(g)}
                  className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#0B2447] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B3D91] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <HandCoins className="h-4 w-4" /> Registrar pagamento
                </button>
              </div>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="w-10 px-5 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar todas as comissões de ${p.nome}`}
                        checked={todas}
                        onChange={() => setDesmarcadas((atual) => {
                          const novo = new Set(atual);
                          for (const c of g.comissoes) { if (todas) novo.add(c.comissao_id); else novo.delete(c.comissao_id); }
                          return novo;
                        })}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </th>
                    <th className="px-2 py-2.5">Pedido</th>
                    <th className="px-2 py-2.5">Passeio</th>
                    <th className="px-2 py-2.5">Liberada em</th>
                    <th className="px-2 py-2.5 text-right">Comissão do Boatzy</th>
                    <th className="px-5 py-2.5 text-right">A pagar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {g.comissoes.map((c) => (
                    <tr key={c.comissao_id} className={desmarcadas.has(c.comissao_id) ? 'opacity-50' : ''}>
                      <td className="px-5 py-2.5">
                        <input type="checkbox" aria-label={`Incluir a comissão do pedido #${c.pedido_numero}`} checked={!desmarcadas.has(c.comissao_id)} onChange={() => alternar(c.comissao_id)} className="h-4 w-4 rounded border-slate-300" />
                      </td>
                      <td className="px-2 py-2.5">
                        <Link href={`/administrator/pedidos/${c.pedido_id}`} className="font-semibold text-[#0B3D91] hover:underline">#{c.pedido_numero}</Link>
                      </td>
                      <td className="px-2 py-2.5 text-slate-700">
                        <span className="block max-w-[220px] truncate">{c.item_nome}</span>
                        <span className="text-xs text-slate-400">{c.fim_passeio ? formatarData(c.fim_passeio) : '—'}</span>
                      </td>
                      <td className="px-2 py-2.5 text-slate-500">{c.liberado_em ? formatarData(c.liberado_em) : '—'}</td>
                      <td className="px-2 py-2.5 text-right text-slate-600">{brl(Number(c.comissao_boatzy))}</td>
                      <td className="px-5 py-2.5 text-right">
                        <span className="font-semibold text-[#0B2447]">{brl(Number(c.valor ?? 0))}</span>
                        {c.acima_da_comissao && (
                          <span title="A comissão do parceiro é maior que a comissão do Boatzy nesta reserva." className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">acima da comissão</span>
                        )}
                        {c.ajuste_motivo && <span title={c.ajuste_motivo} className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">ajustada</span>}
                        {c.reembolso_id && (
                          <span
                            title={`Reserva cancelada com reembolso: a comissão segue o que o Boatzy reteve (${(Number(c.proporcao_retida ?? 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)${c.valor_integral != null ? ` — era ${brl(Number(c.valor_integral))}` : ''}.`}
                            className="ml-1.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700"
                          >
                            cancelada · proporcional
                          </span>
                        )}
                        <AjustarComissaoBotao comissaoId={c.comissao_id} valorAtual={Number(c.valor ?? 0)} pedido={c.pedido_numero} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {aberto && (
        <RegistrarPagamentoParceiroModal
          key={`${aberto.parceiro.id}:${marcadasDe(aberto).map((c) => c.comissao_id).join(',')}`}
          parceiro={aberto.parceiro}
          comissaoIds={marcadasDe(aberto).map((c) => c.comissao_id)}
          valorTotal={marcadasDe(aberto).reduce((s, c) => s + Number(c.valor ?? 0), 0)}
          acimaDaComissao={marcadasDe(aberto).filter((c) => c.acima_da_comissao).length}
          onFechar={() => setAberto(null)}
        />
      )}
    </div>
  );
}
