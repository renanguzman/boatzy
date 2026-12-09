'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Handshake, Loader2, Check, Info } from 'lucide-react';
import { salvarComissaoParceiro } from '../../financeiro/configuracoes/actions';
import {
  BASE_COMISSAO_PERCENTUAL, REGRA_ABATIMENTO_COMISSAO, ROTULO_COMISSAO_TIPO, exemploComissao,
} from '@/lib/parceiros';
import type { ParceiroComissaoTipo } from '@/types/supabase';

type Props = { tipo: ParceiroComissaoTipo; valor: number | null };

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20';

/** Comissão padrão de parceiro: vale para todo parceiro sem comissão própria (SPEC §114). */
export default function ComissaoParceiroCard({ tipo, valor }: Props) {
  const router = useRouter();
  const [tipoAtual, setTipoAtual] = useState<ParceiroComissaoTipo>(tipo);
  const [valorAtual, setValorAtual] = useState(valor != null ? String(valor) : '');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ ok: boolean; texto: string } | null>(null);

  const alterado = tipoAtual !== tipo || valorAtual !== (valor != null ? String(valor) : '');
  const percentual = tipoAtual === 'percentual';
  const numero = Number(valorAtual.replace(',', '.'));
  const exemplo = exemploComissao({ tipo: tipoAtual, valor: Number.isFinite(numero) && valorAtual.trim() ? numero : null });

  async function handleSalvar() {
    setSalvando(true);
    setMensagem(null);
    const r = await salvarComissaoParceiro({ tipo: tipoAtual, valor: valorAtual });
    setSalvando(false);
    if (r.ok) {
      setMensagem({ ok: true, texto: 'Salvo.' });
      router.refresh();
    } else {
      setMensagem({ ok: false, texto: r.error });
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-400 tracking-wide uppercase">Comissão padrão de parceiros</p>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            Vale para todo parceiro que não tem comissão própria no <Link href="/administrator/parceiros" className="font-semibold text-[#0B2447] hover:underline">cadastro do parceiro</Link>.
          </p>
        </div>
        <Handshake className="w-4 h-4 text-slate-300" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <span className="text-xs font-semibold text-slate-500">Tipo</span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(['fixa', 'percentual'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tipoAtual === t}
                disabled={salvando}
                onClick={() => setTipoAtual(t)}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  tipoAtual === t ? 'border-[#0B2447] bg-[#0B2447] text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {ROTULO_COMISSAO_TIPO[t]}
              </button>
            ))}
          </div>
          <span className="block text-[11px] text-slate-400 mt-1">Padrão: taxa fixa por reserva.</span>
        </div>

        <label className="block">
          <span className="text-xs font-semibold text-slate-500">
            {percentual ? 'Porcentagem da comissão do Boatzy (%)' : 'Valor por reserva (R$)'}
          </span>
          <input
            type="number"
            min={0}
            max={percentual ? 100 : undefined}
            step="0.01"
            placeholder="não definida"
            value={valorAtual}
            onChange={(e) => setValorAtual(e.target.value)}
            disabled={salvando}
            className={inputCls}
          />
          <span className="block text-[11px] text-slate-400 mt-1">Em branco = sem padrão (o parceiro sem comissão própria fica pendente).</span>
        </label>
      </div>

      <div className="mt-4 flex gap-2.5 rounded-xl bg-sky-50 border border-sky-100 px-4 py-3 text-xs text-sky-800">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>{percentual ? <strong>{BASE_COMISSAO_PERCENTUAL}</strong> : REGRA_ABATIMENTO_COMISSAO}</p>
          {percentual && <p>{REGRA_ABATIMENTO_COMISSAO}</p>}
          {exemplo && <p className="font-medium">{exemplo}</p>}
        </div>
      </div>

      {(alterado || mensagem) && (
        <div className="flex items-center gap-3 mt-5">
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
          {mensagem && <span className={`text-sm ${mensagem.ok ? 'text-emerald-600' : 'text-red-600'}`}>{mensagem.texto}</span>}
        </div>
      )}
    </div>
  );
}
