import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft, MapPin, Ship, Users, CalendarDays, ShoppingCart, User, Phone, Clock, MessageSquare,
  Lock, UserCheck, Crown, Ban,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { expirarPedidosVencidosSemFalhar } from '@/lib/pagamentos/pedidos';
import { formatarTelefoneMembro } from '@/lib/telefone-membro';
import { formatarData, formatarDataHora } from '@/lib/datas';
import { getReservaEquipeDetalhe } from '@/lib/equipe-acesso';
import type { ReservaStatus } from '@/types/supabase';
import AdicionarAoCalendario from '../../../(gestao)/agendamentos/[id]/_components/AdicionarAoCalendario';
import RespostaEquipe from './_components/RespostaEquipe';
import { quemCancelouReserva } from '@/lib/cancelamento/cancelar';
import {
  MENSAGEM_BLOQUEIO_PAINEL, situacaoCancelamentoPainel, situacaoNaoCompareceu, type AtorPainel,
} from '@/lib/cancelamento/painel';
import { rotuloQuemCancelou } from '@/lib/cancelamento/rotulos';
import CancelarReservaPainel from '@/components/painel/cancelamento/CancelarReservaPainel';
import NaoCompareceuPainel from '@/components/painel/cancelamento/NaoCompareceuPainel';
import { cancelarReservaEquipe, desfazerNaoCompareceuEquipe, registrarNaoCompareceuEquipe } from '../actions';

const STATUS: Record<ReservaStatus, { label: string; badge: string }> = {
  pendente: { label: 'Pendente', badge: 'bg-amber-100 text-amber-700' },
  aguardando_pagamento: { label: 'Aguardando pagamento', badge: 'bg-violet-100 text-violet-700' },
  expirada: { label: 'Pagamento expirado', badge: 'bg-slate-100 text-slate-500' },
  confirmada: { label: 'Confirmada', badge: 'bg-emerald-100 text-emerald-700' },
  recusada: { label: 'Recusada', badge: 'bg-red-100 text-red-600' },
  cancelada: { label: 'Cancelada', badge: 'bg-slate-200 text-slate-600' },
  concluida: { label: 'Concluída', badge: 'bg-sky-100 text-sky-700' },
};

const DATA_LONGA: Intl.DateTimeFormatOptions = { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' };

/**
 * Detalhe da reserva para a EQUIPE (SPEC §122) — somente leitura, sem valores, pagamento,
 * cobranças, comunicações ou chat. Nome/telefone do cliente só depois do pagamento. Reserva
 * fora do escopo da pessoa → 404 (mesma resposta de um id inexistente).
 */
export default async function AtendimentoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/painel/login');

  await expirarPedidosVencidosSemFalhar();

  const r = await getReservaEquipeDetalhe(user.id, id);
  if (!r) notFound();

  const s = STATUS[r.status];
  // Cancelar (D24) e "cliente não compareceu" (D25) — SPEC §130. A equipe não vê valores.
  const ator: AtorPainel = { userId: user.id, ownerId: r.ownerId, membroId: r.membroId, nome: '' };
  const [quemCancelou, cancelarSituacao, naoCompareceu] = await Promise.all([
    r.status === 'cancelada' ? quemCancelouReserva(r.id) : Promise.resolve(null),
    r.status === 'aguardando_pagamento' || r.status === 'confirmada'
      ? situacaoCancelamentoPainel(r.id, ator)
      : Promise.resolve(null),
    situacaoNaoCompareceu(r.id, r.ownerId),
  ]);
  const bloqueioCancelar = cancelarSituacao && !cancelarSituacao.pode
    && ['desligado', 'sem_politica', 'pedido', 'existente', 'repassado'].includes(cancelarSituacao.motivo)
    ? MENSAGEM_BLOQUEIO_PAINEL[cancelarSituacao.motivo]
    : null;
  const TipoIcon = r.tipo === 'embarcacao' ? Ship : MapPin;
  const periodo =
    r.modalidade_preco === 'diaria' && r.data_fim_reserva
      ? `${formatarData(r.data_reserva, DATA_LONGA)} → ${formatarData(r.data_fim_reserva, DATA_LONGA)}${
          r.quantidade_diarias ? ` · ${r.quantidade_diarias} diária${r.quantidade_diarias > 1 ? 's' : ''}` : ''
        }`
      : `${formatarData(r.data_reserva, DATA_LONGA)}${
          r.flexibilidade && r.flexibilidade > 0 ? ` (± ${r.flexibilidade} dia${r.flexibilidade > 1 ? 's' : ''})` : ''
        }`;

  const nomeAtendente = (a: { is_gestor: boolean; nome_completo: string }) =>
    a.is_gestor ? `${r.gestorNome} (gestor)` : a.nome_completo;

  const detalhesEvento = [
    r.tipo === 'embarcacao' ? 'Reserva de embarcação · Boatzy' : 'Reserva de roteiro · Boatzy',
    '',
    r.cliente ? `Cliente: ${r.cliente.nome}${r.cliente.telefone ? ` (${formatarTelefoneMembro(r.cliente.telefone)})` : ''}` : null,
    `Pessoas: ${r.quantidade_pessoas}`,
    r.embarcacaoNome ? `Embarcação: ${r.embarcacaoNome}` : null,
    r.horario_saida ? `Saída: ${r.horario_saida.slice(0, 5)}` : null,
    r.adicionais.length > 0 ? `Adicionais: ${r.adicionais.map((a) => a.descricao).join(', ')}` : null,
    r.atendentes.length > 0 ? `Atende: ${r.atendentes.map(nomeAtendente).join(', ')}` : null,
  ]
    .filter((l) => l !== null)
    .join('\n');

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl">
      <Link
        href="/painel/atendimentos"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B2447] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar às reservas
      </Link>

      <div className="mt-4 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <TipoIcon className="h-3.5 w-3.5" />
            {r.tipo === 'embarcacao' ? 'Reserva de embarcação' : 'Reserva de roteiro'}
            <span className="normal-case tracking-normal font-medium">· {r.gestorNome}</span>
          </div>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold text-[#0B2447]">{r.titulo}</h1>
          {r.localidade && (
            <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4" /> {r.localidade}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {r.escalado && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1.5 text-xs font-semibold text-teal-700">
              <UserCheck className="h-3.5 w-3.5" /> Você está escalado
            </span>
          )}
          <span className={`shrink-0 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-semibold ${s.badge}`}>{s.label}</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Cliente — só depois do pagamento (evita negociação fora da plataforma). */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#0B2447] mb-4">Cliente</h2>
            {r.cliente ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2.5 text-slate-700">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  {r.cliente.nome}
                </div>
                {r.cliente.telefone && (
                  <a
                    href={`tel:${r.cliente.telefone.startsWith('+') ? r.cliente.telefone : `+55${r.cliente.telefone.replace(/\D/g, '')}`}`}
                    className="flex items-center gap-2.5 text-[#0B3D91] hover:underline"
                  >
                    <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                    {formatarTelefoneMembro(r.cliente.telefone)}
                  </a>
                )}
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-100 p-3 text-sm text-slate-500">
                <Lock className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                Nome e telefone do cliente aparecem quando a reserva estiver paga e confirmada.
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#0B2447] mb-4">Detalhes da reserva</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-2.5">
                <CalendarDays className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                    {r.modalidade_preco === 'diaria' ? 'Período' : 'Data'}
                  </p>
                  <p className="text-slate-700 capitalize">{periodo}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Saída</p>
                  <p className="text-slate-700">
                    {r.horario_saida ? r.horario_saida.slice(0, 5) : r.tipo === 'embarcacao' ? 'Dia inteiro' : 'Horário a combinar'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Pessoas</p>
                  <p className="text-slate-700">{r.quantidade_pessoas}</p>
                </div>
              </div>
              {r.embarcacaoNome && (
                <div className="flex items-start gap-2.5">
                  <Ship className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Embarcação</p>
                    <p className="text-slate-700">{r.embarcacaoNome}</p>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Solicitada em</p>
                  <p className="text-slate-700">{formatarDataHora(r.solicitado_em)}</p>
                </div>
              </div>
            </div>

            {r.adicionais.length > 0 && (
              <div className="mt-5 rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <ShoppingCart className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-xs font-semibold text-slate-600">Adicionais para preparar</span>
                </div>
                <ul className="space-y-1.5">
                  {r.adicionais.map((a) => (
                    <li key={a.id} className="text-sm text-slate-600">
                      {a.descricao}
                      <span className="ml-2 text-[10px] uppercase tracking-wider text-slate-400">{a.tipo}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {r.observacao_gestor && (
            <section className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
              <div className="flex items-center gap-1.5 mb-2">
                <MessageSquare className="h-4 w-4 text-indigo-500" />
                <span className="text-sm font-semibold text-indigo-700">Observação enviada ao cliente</span>
              </div>
              <p className="text-sm text-slate-600">{r.observacao_gestor}</p>
            </section>
          )}
        </div>

        <div className="space-y-5">
          {r.status === 'pendente' ? (
            <RespostaEquipe
              reservaId={r.id}
              atendenteOptions={r.atendenteOptions.map((o) => ({ ...o, nome_completo: nomeAtendente(o) }))}
              membroId={r.membroId}
              temConflito={r.temConflito}
              aceiteSoGestor={r.aceiteSoGestor}
              exigirPagamento={r.exigirPagamento}
              horasPrazoPagamento={r.horasPrazoPagamento}
            />
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
              <h2 className="text-sm font-bold text-[#0B2447] mb-3">Equipe que vai atender</h2>
              {r.atendentes.length === 0 ? (
                <p className="text-sm text-slate-500">Ninguém escalado.</p>
              ) : (
                <ul className="space-y-2">
                  {r.atendentes.map((a) => (
                    <li key={a.id} className="flex items-center gap-2.5 text-sm text-slate-700">
                      <span className="w-7 h-7 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                        {a.foto_url ? (
                          <Image src={a.foto_url} alt={a.nome_completo} width={28} height={28} className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-slate-300" />
                        )}
                      </span>
                      <span className="flex items-center gap-1">
                        {a.is_gestor && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                        {a.id === r.membroId ? 'Você' : nomeAtendente(a)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {r.respondido_em && (
                <p className="mt-4 text-xs text-slate-400">
                  Respondida{r.respondido_por_nome ? ` por ${r.respondido_por_nome}` : ''} em {formatarDataHora(r.respondido_em)}.
                </p>
              )}
            </section>
          )}

          {quemCancelou && (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0B2447]">
                <Ban className="h-4 w-4" /> Reserva cancelada
              </h2>
              <p className="mt-2 text-sm text-slate-600">{rotuloQuemCancelou(quemCancelou, 'equipe')}.</p>
              {quemCancelou.motivo && <p className="mt-1 text-xs text-slate-500">Motivo: “{quemCancelou.motivo}”</p>}
            </section>
          )}

          {naoCompareceu && (
            <NaoCompareceuPainel
              reservaId={r.id}
              situacao={naoCompareceu}
              registrar={registrarNaoCompareceuEquipe}
              desfazer={desfazerNaoCompareceuEquipe}
            />
          )}

          {cancelarSituacao && (
            <CancelarReservaPainel
              reservaId={r.id}
              situacao={cancelarSituacao}
              mensagemBloqueio={bloqueioCancelar}
              modo="equipe"
              cancelar={cancelarReservaEquipe}
            />
          )}

          {(r.status === 'confirmada' || r.status === 'aguardando_pagamento') && (
            <AdicionarAoCalendario
              titulo={r.cliente ? `${r.titulo} — ${r.cliente.nome}` : r.titulo}
              dataReserva={r.data_reserva}
              detalhes={detalhesEvento}
              local={r.localidade}
            />
          )}
        </div>
      </div>
    </div>
  );
}
