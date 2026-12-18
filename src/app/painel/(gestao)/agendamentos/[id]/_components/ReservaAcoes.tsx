'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Check, X, Loader2, User, Crown, Pencil, MessageCircle } from 'lucide-react';
import type { AtendenteOption } from '@/lib/equipe-types';
import type { ReservaModalidadePreco, ReservaStatus } from '@/types/supabase';
import { calcularValoresPedido, calcularDescontoPix } from '@/lib/pagamentos/valores';
import { formatCurrencyPrecise } from '@/lib/utils';
import { confirmarReserva, recusarReserva, definirAtendentes } from '../../actions';
import { rastrear } from '@/lib/analytics';

type Status = ReservaStatus;

/** Dados para o aceite com pagamento (preço "a combinar" + prévia dos valores). */
export type DadosAceite = {
  exigirPagamento: boolean;
  horasPrazoPagamento: number;
  precoBase: number | null;
  modalidade: ReservaModalidadePreco;
  multiplicador: number;
  totalAdicionais: number;
  taxaPercent: number | null;
  descontoValor: number;
  /** Desconto (%) do Pix configurado no admin — pago pelo Boatzy (SPEC §124). */
  descontoPixPercentual?: number;
};

type Props = {
  reservaId: string;
  status: Status;
  atendenteOptions: AtendenteOption[];
  atendentesAtuais: string[];
  aceite: DadosAceite;
  /**
   * Mensagem sugerida ao abrir "Recusar" — quando a data já foi ocupada por
   * outra reserva do barco. O cliente a recebe no e-mail de recusa.
   */
  sugestaoRecusa?: string;
  /** Reserva cancelada: quem cancelou e o motivo (SPEC §130). */
  cancelamento?: { rotulo: string; motivo: string | null } | null;
};

const RESOLVIDA_LABEL: Record<Exclude<Status, 'pendente' | 'confirmada' | 'concluida' | 'aguardando_pagamento'>, string> = {
  recusada: 'Esta reserva foi recusada.',
  cancelada: 'Esta reserva foi cancelada.',
  expirada: 'O prazo de pagamento desta reserva expirou sem pagamento.',
};

const ROTULO_PRECO: Record<ReservaModalidadePreco, string> = {
  roteiro: 'Valor do passeio',
  diaria: 'Valor por diária',
  pessoa: 'Valor por pessoa',
};

/** Aceita "1.234,56" ou "1234.56". */
function lerValor(v: string): number | null {
  const limpo = v.trim().replace(/\s/g, '');
  if (!limpo) return null;
  const n = Number(limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function PreviaValores({ aceite, precoDigitado }: { aceite: DadosAceite; precoDigitado: string }) {
  const preco = aceite.precoBase ?? lerValor(precoDigitado);
  if (preco == null || aceite.taxaPercent == null) return null;
  const v = calcularValoresPedido({
    precoUnitario: preco,
    multiplicador: aceite.multiplicador,
    totalAdicionais: aceite.totalAdicionais,
    taxaPercent: aceite.taxaPercent,
    descontoCupom: aceite.descontoValor,
  });
  const pix = calcularDescontoPix({
    valorTotal: v.valorTotal,
    percentual: aceite.descontoPixPercentual ?? 0,
    comissaoDisponivel: v.valorComissao - v.valorDesconto,
  });
  return (
    <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs space-y-1">
      <div className="flex justify-between text-slate-500"><span>Você recebe</span><span className="font-semibold text-slate-700">{formatCurrencyPrecise(v.valorItens)}</span></div>
      <div className="flex justify-between text-slate-500"><span>Taxa de serviço (paga pelo cliente)</span><span>{formatCurrencyPrecise(v.valorComissao)}</span></div>
      {v.valorDesconto > 0 && (
        <div className="flex justify-between text-emerald-600"><span>Desconto do cupom</span><span>-{formatCurrencyPrecise(v.valorDesconto)}</span></div>
      )}
      <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-[#0B2447]"><span>Cliente paga</span><span>{formatCurrencyPrecise(v.valorTotal)}</span></div>
      {pix.valor > 0 && (
        <>
          <div className="flex justify-between text-slate-500"><span>Se pagar no Pix ({pix.percentual}% off)</span><span>{formatCurrencyPrecise(pix.totalPix)}</span></div>
          <p className="text-[11px] text-slate-400">O desconto no Pix é pago pelo Boatzy — o seu valor não muda.</p>
        </>
      )}
    </div>
  );
}

function selecaoPadrao(options: AtendenteOption[], atuais: string[]): string[] {
  if (atuais.length > 0) return atuais.filter((id) => options.some((o) => o.id === id));
  const membros = options.filter((o) => !o.is_gestor).map((o) => o.id);
  if (membros.length > 0) return membros;
  const gestor = options.find((o) => o.is_gestor);
  return gestor ? [gestor.id] : [];
}

function ListaAtendentes({
  options,
  selecionados,
  onToggle,
}: {
  options: AtendenteOption[];
  selecionados: string[];
  onToggle: (id: string) => void;
}) {
  if (options.length === 0) {
    return (
      <p className="text-xs text-amber-600">
        Nenhuma pessoa disponível. Vincule membros da equipe a esta embarcação em{' '}
        <a href="/painel/equipe" className="underline">
          Equipe
        </a>
        .
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      {options.map((o) => {
        const checked = selecionados.includes(o.id);
        return (
          <label
            key={o.id}
            className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
              checked ? 'border-emerald-400 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <input type="checkbox" className="accent-emerald-600" checked={checked} onChange={() => onToggle(o.id)} />
            <span className="w-7 h-7 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
              {o.foto_url ? (
                <Image src={o.foto_url} alt={o.nome_completo} width={28} height={28} className="w-full h-full object-cover" />
              ) : (
                <User className="w-3.5 h-3.5 text-slate-300" />
              )}
            </span>
            <span className="flex items-center gap-1 truncate">
              {o.is_gestor && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
              {o.is_gestor ? 'Você (gestor)' : o.nome_completo}
            </span>
          </label>
        );
      })}
    </div>
  );
}

export default function ReservaAcoes({ reservaId, status, atendenteOptions, atendentesAtuais, aceite, sugestaoRecusa, cancelamento }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Trava os botões logo no clique e os mantém travados até a página atualizada substituir este bloco
  // (o router.refresh() leva alguns instantes; sem isso o gestor clica de novo achando que nada aconteceu).
  const [enviando, setEnviando] = useState(false);
  const ocupado = pending || enviando;
  const [acao, setAcao] = useState<'confirmar' | 'recusar' | null>(null);
  const [editandoAtendentes, setEditandoAtendentes] = useState(false);
  const [observacao, setObservacao] = useState('');
  const [selecionados, setSelecionados] = useState<string[]>(
    selecaoPadrao(atendenteOptions, atendentesAtuais),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [precoDigitado, setPrecoDigitado] = useState('');
  const precisaPreco = aceite.exigirPagamento && aceite.precoBase == null;

  function toggle(id: string) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  // ── Reserva aceita (aguardando pagamento), confirmada ou concluída: editar atendentes ──
  if (status === 'confirmada' || status === 'concluida' || status === 'aguardando_pagamento') {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-[#0B2447]">Equipe que vai atender</h2>
          {!editandoAtendentes && (
            <button
              onClick={() => {
                setSelecionados(selecaoPadrao(atendenteOptions, atendentesAtuais));
                setEditandoAtendentes(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B3D91] hover:underline"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </button>
          )}
        </div>

        {erro && <p className="mb-3 text-xs font-medium text-red-600">{erro}</p>}

        {editandoAtendentes ? (
          <div className="space-y-3">
            <ListaAtendentes options={atendenteOptions} selecionados={selecionados} onToggle={toggle} />
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setErro(null);
                  startTransition(async () => {
                    const res = await definirAtendentes(reservaId, selecionados);
                    if (!res.ok) setErro(res.error ?? 'Erro ao salvar.');
                    else {
                      setEditandoAtendentes(false);
                      router.refresh();
                    }
                  });
                }}
                disabled={pending}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Salvar
              </button>
              <button
                onClick={() => {
                  setEditandoAtendentes(false);
                  setErro(null);
                }}
                disabled={pending}
                className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : atendentesAtuais.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma pessoa indicada ainda.</p>
        ) : (
          <ul className="space-y-2">
            {atendenteOptions
              .filter((o) => atendentesAtuais.includes(o.id))
              .map((o) => (
                <li key={o.id} className="flex items-center gap-2.5 text-sm text-slate-700">
                  <span className="w-7 h-7 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                    {o.foto_url ? (
                      <Image src={o.foto_url} alt={o.nome_completo} width={28} height={28} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </span>
                  <span className="flex items-center gap-1">
                    {o.is_gestor && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                    {o.is_gestor ? 'Você (gestor)' : o.nome_completo}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>
    );
  }

  // ── Reserva recusada / cancelada ─────────────────────────────────────────
  if (status !== 'pendente') {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
        <p className="text-sm text-slate-500">
          {status === 'cancelada' && cancelamento ? `${cancelamento.rotulo}.` : RESOLVIDA_LABEL[status]} Não há ações pendentes.
        </p>
        {status === 'cancelada' && cancelamento?.motivo && (
          <p className="mt-1 text-xs text-slate-500">Motivo: “{cancelamento.motivo}”</p>
        )}
      </section>
    );
  }

  // ── Reserva pendente ────────────────────────────────────────────────────
  function submeter() {
    if (!acao || ocupado) return;
    setErro(null);
    setEnviando(true);
    startTransition(async () => {
      const res =
        acao === 'confirmar'
          ? await confirmarReserva(reservaId, observacao, selecionados, precisaPreco ? precoDigitado : undefined)
          : await recusarReserva(reservaId, observacao);
      if (!res.ok) {
        setErro(res.error ?? 'Erro ao processar.');
        setEnviando(false);
      } else {
        // GA4: resposta do gestor à solicitação — SPEC §65.
        rastrear('gestor_respondeu_reserva', { resposta: acao === 'confirmar' ? 'aceitou' : 'recusou' });
        // Mantém o formulário (travado) até o refresh trocar o bloco: voltar à tela inicial
        // aqui reexibiria, por instantes, os botões "Aceitar/Cancelar" clicáveis.
        router.refresh();
      }
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
      <h2 className="text-sm font-bold text-[#0B2447] mb-4">Responder solicitação</h2>

      {erro && <p className="mb-3 text-xs font-medium text-red-600">{erro}</p>}

      {acao === 'confirmar' ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Quem vai atender o cliente?</p>
            <ListaAtendentes options={atendenteOptions} selecionados={selecionados} onToggle={toggle} />
          </div>
          {precisaPreco && (
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">
                {ROTULO_PRECO[aceite.modalidade]} (preço a combinar)
                {aceite.multiplicador > 1 && <span className="font-normal text-slate-400"> · × {aceite.multiplicador}</span>}
              </span>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
                <input
                  inputMode="decimal"
                  value={precoDigitado}
                  onChange={(e) => setPrecoDigitado(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="0,00"
                  className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/30"
                />
              </div>
            </label>
          )}
          {aceite.exigirPagamento && <PreviaValores aceite={aceite} precoDigitado={precoDigitado} />}
          {aceite.exigirPagamento && (
            <p className="text-xs text-slate-500">
              O cliente terá até {aceite.horasPrazoPagamento}h para pagar pelo Boatzy. Enquanto isso, a data fica reservada;
              sem pagamento no prazo, a solicitação expira e a data é liberada.
            </p>
          )}
          <textarea
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            rows={3}
            placeholder="Observação ao cliente (opcional) — ponto de encontro, instruções…"
            className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/30"
          />
          <p className="-mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
            <MessageCircle className="h-3 w-3 shrink-0" />
            Se preenchida, a mensagem também fica registrada no chat com o cliente.
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={submeter}
              disabled={ocupado}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {ocupado ? 'Enviando…' : aceite.exigirPagamento ? 'Aceitar e enviar cobrança' : 'Confirmar'}
            </button>
            <button
              onClick={() => {
                setAcao(null);
                setErro(null);
              }}
              disabled={ocupado}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Voltar
            </button>
          </div>
        </div>
      ) : acao === 'recusar' ? (
        <div className="space-y-3">
          <textarea
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            rows={3}
            placeholder="Mensagem ao cliente (opcional) — vai no e-mail de recusa."
            className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/30"
          />
          <p className="-mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
            <MessageCircle className="h-3 w-3 shrink-0" />
            Se preenchida, a mensagem também fica registrada no chat com o cliente.
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={submeter}
              disabled={ocupado}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
              {ocupado ? 'Cancelando…' : 'Cancelar reserva'}
            </button>
            <button
              onClick={() => {
                setAcao(null);
                setErro(null);
              }}
              disabled={ocupado}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Voltar
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <button
            onClick={() => {
              setSelecionados(selecaoPadrao(atendenteOptions, atendentesAtuais));
              setAcao('confirmar');
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Check className="h-4 w-4" />
            {aceite.exigirPagamento ? 'Aceitar reserva' : 'Confirmar reserva'}
          </button>
          <button
            onClick={() => {
              setAcao('recusar');
              if (sugestaoRecusa && !observacao.trim()) setObservacao(sugestaoRecusa);
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 px-4 py-2.5 text-sm font-semibold"
          >
            <X className="h-4 w-4" />
            Cancelar reserva
          </button>
        </div>
      )}
    </section>
  );
}
