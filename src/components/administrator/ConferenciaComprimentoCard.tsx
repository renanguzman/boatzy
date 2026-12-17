'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, Ruler, XCircle } from 'lucide-react';
import { decidirConferenciaComprimento } from '@/app/administrator/(admin)/cancelamento/actions';
import { formatarDataHora } from '@/lib/datas';

export type DadosConferencia = {
  embarcacaoId: string;
  embarcacaoNome: string;
  gestorNome?: string | null;
  /** Como o gestor informou (ex.: "11,5 m"). */
  comprimentoTexto: string | null;
  /** Convertido para pés (1 casa). */
  pes: number | null;
  politicaAtual: string;
  solicitada: { nome: string; minimoPes: number | null } | null;
  solicitadaEm: string | null;
  conferidoEm: string | null;
};

/**
 * Conferência do comprimento (D12): o gestor pediu uma política que exige comprimento mínimo; o
 * admin confere no documento de inscrição e aprova (aplica a política) ou recusa (com motivo).
 * Sem pedido, permite só registrar a conferência.
 */
export default function ConferenciaComprimentoCard({ dados, mostrarLink = false }: {
  dados: DadosConferencia;
  /** Na fila de conferências: link para a página da embarcação (documentos). */
  mostrarLink?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const abaixo = dados.solicitada?.minimoPes != null && dados.pes != null && dados.pes < dados.solicitada.minimoPes;

  function decidir(aprovar: boolean) {
    setErro(null);
    startTransition(async () => {
      const r = await decidirConferenciaComprimento(dados.embarcacaoId, aprovar, aprovar ? undefined : motivo);
      if (!r.ok) return setErro(r.error);
      setRecusando(false);
      setMotivo('');
      router.refresh();
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/50">
        <Ruler className="w-4 h-4 text-[#0B2447]" />
        <h2 className="flex-1 text-sm font-bold text-[#0B2447] tracking-wide uppercase">Política de cancelamento</h2>
        {dados.solicitada && (
          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">Conferir</span>
        )}
      </div>
      <div className="p-5 space-y-3 text-sm">
        {mostrarLink && (
          <p className="font-semibold text-[#0B2447]">
            {dados.embarcacaoNome}
            {dados.gestorNome && <span className="font-normal text-slate-500"> · {dados.gestorNome}</span>}
          </p>
        )}
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          <dt className="text-slate-500">Política atual</dt>
          <dd className="text-slate-800 font-medium">{dados.politicaAtual}</dd>
          <dt className="text-slate-500">Comprimento</dt>
          <dd className="text-slate-800 font-medium">
            {dados.comprimentoTexto ?? 'não informado'}
            {dados.pes != null && <span className="text-slate-500"> ({dados.pes.toLocaleString('pt-BR')} pés)</span>}
          </dd>
          <dt className="text-slate-500">Conferido</dt>
          <dd className="text-slate-800">{dados.conferidoEm ? formatarDataHora(dados.conferidoEm) : 'não'}</dd>
        </dl>

        {dados.solicitada ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-amber-900">
            O gestor pediu a política <strong>{dados.solicitada.nome}</strong>
            {dados.solicitada.minimoPes != null && <> (a partir de {dados.solicitada.minimoPes.toLocaleString('pt-BR')} pés)</>}
            {dados.solicitadaEm && <> em {formatarDataHora(dados.solicitadaEm)}</>}. Confira o comprimento no documento de
            inscrição (TIE/TIEM) antes de aprovar.
            {abaixo && <p className="mt-1 font-semibold">O comprimento informado está abaixo do mínimo.</p>}
          </div>
        ) : !dados.conferidoEm && dados.pes != null ? (
          <p className="text-slate-500">Sem pedido pendente. Você pode registrar a conferência para liberar políticas com comprimento mínimo.</p>
        ) : null}

        {mostrarLink && (
          <Link
            href={`/administrator/embarcacoes/${dados.embarcacaoId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2447] hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Ver embarcação e documentos
          </Link>
        )}

        {recusando && (
          <textarea
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            rows={3}
            placeholder="Motivo (o gestor recebe): ex.: o documento mostra 10,2 m."
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        )}

        {erro && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {erro}
          </p>
        )}

        {(dados.solicitada || (!dados.conferidoEm && dados.pes != null)) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {!recusando && (
              <button
                type="button"
                disabled={pending || abaixo}
                onClick={() => decidir(true)}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                {dados.solicitada ? 'Comprimento conferido — aplicar' : 'Marcar como conferido'}
              </button>
            )}
            {dados.solicitada && (
              recusando ? (
                <>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => decidir(false)}
                    className="flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                    Recusar pedido
                  </button>
                  <button type="button" onClick={() => setRecusando(false)} className="px-2 text-xs font-semibold text-slate-500 hover:underline">
                    Cancelar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setRecusando(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <XCircle className="w-3.5 h-3.5" /> Recusar
                </button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
