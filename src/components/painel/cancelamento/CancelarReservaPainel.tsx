'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Ban, Loader2, MessageCircle, X } from 'lucide-react';
import { formatCurrencyPrecise } from '@/lib/utils';
import type { SituacaoCancelamentoPainel } from '@/lib/cancelamento/painel';

type Resultado = { ok: true } | { ok: false; error: string };

const FORMA: Record<string, string> = { pix: 'Pix', cartao_credito: 'cartão de crédito' };

/**
 * Painel → "Cancelar reserva" para reserva já aceita (SPEC §130). O gestor (ou a equipe) escreve o
 * motivo, que vai ao cliente por e-mail e no chat. Reserva paga: o cliente recebe 100% e não há
 * repasse (D26) — a equipe vê o aviso sem valores. Quando o painel não pode cancelar (reserva paga
 * antes das políticas, recurso desligado, repasse feito…), mostra o caminho pelo suporte.
 */
export default function CancelarReservaPainel({
  reservaId,
  situacao,
  mensagemBloqueio,
  modo,
  cancelar,
}: {
  reservaId: string;
  situacao: SituacaoCancelamentoPainel;
  /** Texto do bloqueio (só quando o caminho é o suporte). */
  mensagemBloqueio?: string | null;
  modo: 'gestor' | 'equipe';
  cancelar: (reservaId: string, motivo: string, valorEsperado: number) => Promise<Resultado>;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [ciente, setCiente] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [enviando, setEnviando] = useState(false);
  const ocupado = pending || enviando;

  if (!situacao.pode) {
    if (!mensagemBloqueio) return null;
    return (
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0B2447]">
          <Ban className="h-4 w-4" /> Cancelar reserva
        </h2>
        <p className="mt-2 text-xs text-slate-500">{mensagemBloqueio}</p>
      </section>
    );
  }

  const pago = situacao.tipo === 'pago';
  const motivoOk = motivo.trim().length >= 10;
  const podeEnviar = motivoOk && (!pago || ciente) && !ocupado;

  function enviar() {
    if (!podeEnviar) return;
    setErro(null);
    setEnviando(true);
    startTransition(async () => {
      const res = await cancelar(reservaId, motivo, situacao.pode ? situacao.valorPago : 0);
      if (!res.ok) {
        setErro(res.error);
        setEnviando(false);
      } else {
        router.refresh();
      }
    });
  }

  if (!aberto) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
        <button
          onClick={() => setAberto(true)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
        >
          <X className="h-4 w-4" /> Cancelar reserva
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-red-200 bg-white shadow-sm p-4 sm:p-5">
      <h2 className="flex items-center gap-1.5 text-sm font-bold text-red-700">
        <AlertTriangle className="h-4 w-4" /> Cancelar reserva
      </h2>

      <div className="mt-3 space-y-2 text-sm text-slate-600">
        {pago && modo === 'gestor' && (
          <>
            <p>
              O cliente recebe de volta <strong>tudo o que pagou: {formatCurrencyPrecise(situacao.valorPago)}</strong>
              {situacao.formaPagamento ? ` (${FORMA[situacao.formaPagamento] ?? situacao.formaPagamento})` : ''}.
            </p>
            <p>
              Você <strong>não recebe repasse</strong> desta reserva ({formatCurrencyPrecise(situacao.gestorDeixa)}).
            </p>
          </>
        )}
        {pago && modo === 'equipe' && (
          <p>
            A reserva está paga: o cliente recebe de volta <strong>tudo o que pagou</strong> e o gestor não recebe
            repasse desta reserva. O gestor é avisado.
          </p>
        )}
        {situacao.tipo === 'aguardando_pagamento' && (
          <p>O cliente ainda não pagou: a cobrança em aberto é cancelada.</p>
        )}
        {situacao.tipo === 'sem_pagamento' && (
          <p>
            O pagamento desta reserva não passou pelo Boatzy. Se algum valor foi pago direto, combine a devolução com o
            cliente.
          </p>
        )}
        <p className="text-xs text-slate-500">
          A data volta a ficar disponível e o cliente recebe um e-mail com o motivo. O cancelamento não pode ser desfeito.
        </p>
      </div>

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-slate-600">Motivo (o cliente recebe esta mensagem)</span>
        <textarea
          value={motivo}
          onChange={(e) => setMotivo(e.target.value.slice(0, 500))}
          rows={3}
          placeholder="Ex.: a embarcação está em manutenção e não poderá sair nesta data."
          className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/30"
        />
      </label>
      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
        <MessageCircle className="h-3 w-3 shrink-0" />
        A mensagem também fica registrada no chat com o cliente. Mínimo de 10 caracteres.
      </p>

      {pago && (
        <label className="mt-3 flex items-start gap-2 text-xs text-slate-600">
          <input type="checkbox" className="mt-0.5 accent-red-600" checked={ciente} onChange={(e) => setCiente(e.target.checked)} />
          <span>
            {modo === 'gestor'
              ? 'Entendo que o cliente recebe 100% do valor pago e que não há repasse para mim.'
              : 'Entendo que o cliente recebe de volta tudo o que pagou.'}
          </span>
        </label>
      )}

      {erro && <p className="mt-3 text-xs font-medium text-red-600">{erro}</p>}

      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={enviar}
          disabled={!podeEnviar}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          {ocupado ? 'Cancelando…' : 'Confirmar cancelamento'}
        </button>
        <button
          onClick={() => {
            setAberto(false);
            setErro(null);
          }}
          disabled={ocupado}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          Voltar
        </button>
      </div>
    </section>
  );
}
