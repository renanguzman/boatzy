'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { AlertTriangle, Check, Crown, Loader2, Lock, MessageCircle, User, X } from 'lucide-react';
import type { AtendenteOption } from '@/lib/equipe-types';
import { rastrear } from '@/lib/analytics';
import { confirmarReservaEquipe, recusarReservaEquipe } from '../../actions';

type Props = {
  reservaId: string;
  /** Opções de atendente com o nome já pronto para exibir (gestor com o nome dele). */
  atendenteOptions: AtendenteOption[];
  /** Ficha da pessoa logada — vem pré-selecionada ao aceitar. */
  membroId: string;
  temConflito: boolean;
  /** Preço "a combinar" com cobrança online: só o gestor pode aceitar. */
  aceiteSoGestor: boolean;
  exigirPagamento: boolean;
  horasPrazoPagamento: number;
};

const SUGESTAO_RECUSA =
  'Infelizmente esta data não está mais disponível para o passeio. Ficaremos felizes em receber você em outra data!';

/**
 * Resposta da EQUIPE a uma solicitação pendente (SPEC §122, D2): aceitar (escolhendo quem
 * atende) ou recusar. Sem valores — com preço "a combinar" e cobrança online, só o gestor aceita.
 * A reserva registra quem respondeu.
 */
export default function RespostaEquipe({
  reservaId, atendenteOptions, membroId, temConflito, aceiteSoGestor, exigirPagamento, horasPrazoPagamento,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [enviando, setEnviando] = useState(false);
  const ocupado = pending || enviando;
  const [acao, setAcao] = useState<'confirmar' | 'recusar' | null>(null);
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [selecionados, setSelecionados] = useState<string[]>(() =>
    atendenteOptions.some((o) => o.id === membroId) ? [membroId] : atendenteOptions.filter((o) => !o.is_gestor).map((o) => o.id),
  );

  function toggle(id: string) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function submeter() {
    if (!acao || ocupado) return;
    setErro(null);
    setEnviando(true);
    startTransition(async () => {
      const res =
        acao === 'confirmar'
          ? await confirmarReservaEquipe(reservaId, observacao, selecionados)
          : await recusarReservaEquipe(reservaId, observacao);
      if (!res.ok) {
        setErro(res.error ?? 'Erro ao processar.');
        setEnviando(false);
      } else {
        rastrear('gestor_respondeu_reserva', { resposta: acao === 'confirmar' ? 'aceitou' : 'recusou', origem: 'equipe' });
        router.refresh();
      }
    });
  }

  const textarea = (placeholder: string) => (
    <>
      <textarea
        value={observacao}
        onChange={(e) => setObservacao(e.target.value)}
        rows={3}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/30"
      />
      <p className="-mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
        <MessageCircle className="h-3 w-3 shrink-0" />
        Se preenchida, a mensagem também fica registrada no chat do gestor com o cliente.
      </p>
    </>
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
      <h2 className="text-sm font-bold text-[#0B2447] mb-4">Responder solicitação</h2>

      {temConflito && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          Esta data já tem outra reserva confirmada (ou aguardando pagamento) para este barco. Aceitar vai falhar —
          recuse e o cliente recebe um aviso convidando a escolher outra data.
        </div>
      )}

      {erro && <p className="mb-3 text-xs font-medium text-red-600">{erro}</p>}

      {acao === 'confirmar' ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Quem vai atender o cliente?</p>
            {atendenteOptions.length === 0 ? (
              <p className="text-xs text-amber-600">Nenhuma pessoa disponível nesta embarcação. Fale com o gestor.</p>
            ) : (
              <div className="space-y-1.5">
                {atendenteOptions.map((o) => {
                  const checked = selecionados.includes(o.id);
                  return (
                    <label
                      key={o.id}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                        checked ? 'border-emerald-400 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input type="checkbox" className="accent-emerald-600" checked={checked} onChange={() => toggle(o.id)} />
                      <span className="w-7 h-7 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                        {o.foto_url ? (
                          <Image src={o.foto_url} alt={o.nome_completo} width={28} height={28} className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-slate-300" />
                        )}
                      </span>
                      <span className="flex items-center gap-1 truncate">
                        {o.is_gestor && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        {o.id === membroId ? 'Você' : o.nome_completo}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          {exigirPagamento && (
            <p className="text-xs text-slate-500">
              O cliente recebe a cobrança e terá até {horasPrazoPagamento}h para pagar pelo Boatzy. Enquanto isso, a data
              fica reservada; sem pagamento no prazo, a solicitação expira.
            </p>
          )}
          {textarea('Observação ao cliente (opcional) — ponto de encontro, instruções…')}
          <div className="flex items-center gap-2">
            <button
              onClick={submeter}
              disabled={ocupado}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {ocupado ? 'Enviando…' : exigirPagamento ? 'Aceitar e enviar cobrança' : 'Confirmar'}
            </button>
            <button
              onClick={() => { setAcao(null); setErro(null); }}
              disabled={ocupado}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Voltar
            </button>
          </div>
        </div>
      ) : acao === 'recusar' ? (
        <div className="space-y-3">
          {textarea('Mensagem ao cliente (opcional) — vai no e-mail de recusa.')}
          <div className="flex items-center gap-2">
            <button
              onClick={submeter}
              disabled={ocupado}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
              {ocupado ? 'Recusando…' : 'Recusar reserva'}
            </button>
            <button
              onClick={() => { setAcao(null); setErro(null); }}
              disabled={ocupado}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Voltar
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {aceiteSoGestor ? (
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-500">
              <Lock className="h-4 w-4 text-slate-400 shrink-0" />
              Esta solicitação está com preço a combinar: só o gestor pode aceitá-la (ele informa o valor). Você ainda pode recusar.
            </div>
          ) : (
            <button
              onClick={() => setAcao('confirmar')}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Check className="h-4 w-4" />
              {exigirPagamento ? 'Aceitar reserva' : 'Confirmar reserva'}
            </button>
          )}
          <button
            onClick={() => {
              setAcao('recusar');
              if (temConflito && !observacao.trim()) setObservacao(SUGESTAO_RECUSA);
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 px-4 py-2.5 text-sm font-semibold"
          >
            <X className="h-4 w-4" />
            Recusar reserva
          </button>
          <p className="pt-1 text-[11px] text-slate-400">Sua resposta fica registrada com o seu nome e o gestor é avisado.</p>
        </div>
      )}
    </section>
  );
}
