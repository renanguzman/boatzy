import Link from 'next/link';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import {
  MapPin, Ship, Users, CalendarDays, CreditCard, BadgeCheck, MessageSquare, Star, ChevronRight, MessageCircle, ShieldCheck,
} from 'lucide-react';
import { getFormatos } from '@/i18n/formatos-servidor';
import { hojeISO } from '@/lib/datas';
import type { PedidoStatus, ReservaStatus } from '@/types/supabase';
import { STATUS } from '../_lib/status';
import { descontoPixDoPedido } from '@/lib/pagamentos/valores';
import ConversarDonoReserva from './ConversarDonoReserva';

export type ReservaCartao = {
  id: string;
  owner_id: string;
  tipo: 'roteiro' | 'embarcacao';
  data_reserva: string;
  flexibilidade: number | null;
  quantidade_pessoas: number;
  item_nome: string;
  total_estimado: number | null;
  status: ReservaStatus;
  observacao_gestor: string | null;
  roteiro: {
    nome: string;
    municipios: { nome: string; estados: { uf: string } | null } | null;
    roteiro_imagens: { url_imagem: string; principal: boolean }[];
  } | null;
  avaliacao: { id: string } | { id: string }[] | null;
  pedido: PedidoCartao | PedidoCartao[] | null;
};

type PedidoCartao = {
  numero: number; status: PedidoStatus; expira_em: string | null; valor_total: number;
  valor_comissao: number; valor_desconto: number;
  /** Tentativas — o valor efetivamente pago (com desconto Pix) vem da confirmada (SPEC §124). */
  pagamento: { valor: number; status: string }[] | null;
};

// Embed 1:1 pode vir como objeto ou array conforme a detecção do PostgREST.
const um = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

/**
 * Card resumido de `/minhas-reservas` (SPEC §111): o essencial (foto, nome, local, data, pessoas,
 * valor, situação) e, só quando há algo a fazer, uma faixa com a ação do momento — pagar, cobrança
 * adicional, avaliar — ou o recado do proprietário. O resto fica no detalhe (`/minhas-reservas/[id]`).
 * `compacto` (histórico): foto menor e sem o recado.
 */
export default async function CartaoReserva({
  r,
  usuarioId,
  naoLidas,
  avulsa,
  compacto = false,
  descontoPixPercentual = 0,
  cancelamentoGratis = null,
}: {
  r: ReservaCartao;
  usuarioId: string;
  naoLidas: number;
  avulsa: { abertas: number; valorAberto: number } | undefined;
  compacto?: boolean;
  /** Desconto (%) do Pix configurado no admin (SPEC §124) — destaca o valor no Pix ao pagar. */
  descontoPixPercentual?: number;
  /** Cancelamento grátis ainda possível (`ate` null = a qualquer momento) — SPEC §125.6. */
  cancelamentoGratis?: { ate: string | null } | null;
}) {
  const [t, tStatus, tTipo, tPessoas, tChat, tCob, tCanc, f] = await Promise.all([
    getTranslations('MinhasReservas'),
    getTranslations('StatusReserva'),
    getTranslations('Pagamento.tipo'),
    getTranslations('CamposBusca.quantidade.pessoas'),
    getTranslations('Chat'),
    getTranslations('Cobranca'),
    getTranslations('Cancelamento'),
    getFormatos(),
  ]);

  const s = STATUS[r.status];
  const TipoIcon = r.tipo === 'embarcacao' ? Ship : MapPin;
  const nome = r.roteiro?.nome ?? r.item_nome;
  const municipio = r.roteiro?.municipios;
  const localidade = municipio ? (municipio.estados ? `${municipio.nome}, ${municipio.estados.uf}` : municipio.nome) : null;
  const imgs = r.roteiro?.roteiro_imagens ?? [];
  const img = (imgs.find((i) => i.principal) ?? imgs[0])?.url_imagem ?? null;
  const pedido = um(r.pedido);
  const avaliada = !!um(r.avaliacao);
  const href = `/minhas-reservas/${r.id}`;

  const mesmoAno = r.data_reserva.slice(0, 4) === hojeISO().slice(0, 4);
  const dataLabel = f.data(r.data_reserva, {
    weekday: 'short', day: '2-digit', month: 'short', ...(mesmoAno ? {} : { year: 'numeric' }),
  });
  // Pago: o valor cobrado na tentativa confirmada (com o desconto Pix, se houve).
  const pagoValor = pedido?.status === 'pago'
    ? (pedido.pagamento ?? []).find((pg) => pg.status === 'confirmado' || pg.status === 'recebido')?.valor
    : undefined;
  const valor = pedido && (pedido.status === 'pago' || pedido.status === 'aguardando_pagamento')
    ? Number(pagoValor ?? pedido.valor_total)
    : r.total_estimado != null ? Number(r.total_estimado) : null;

  const aguardandoPagamento = r.status === 'aguardando_pagamento' && pedido?.status === 'aguardando_pagamento';
  const descontoPix = aguardandoPagamento && pedido && descontoPixPercentual > 0
    ? descontoPixDoPedido({ tipo: 'reserva', ...pedido }, descontoPixPercentual)
    : null;
  const cobrancaAberta = (avulsa?.abertas ?? 0) > 0;
  const paraAvaliar = r.status === 'concluida' && !avaliada;
  const mostrarRecado = !compacto && !!r.observacao_gestor && STATUS_COM_RECADO.includes(r.status);
  // Conta cliente+gestor não conversa consigo mesma (o chat recusa gestor_id = cliente_id).
  const podeConversar = r.owner_id !== usuarioId && (!compacto || naoLidas > 0);

  return (
    <article id={`reserva-${r.id}`} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden target:ring-2 target:ring-marinho/40">
      <Link href={href} className="group flex items-start gap-3 p-3 sm:p-4 hover:bg-slate-50/60 transition-colors">
        <div className={`relative shrink-0 overflow-hidden rounded-xl bg-slate-100 ${compacto ? 'h-14 w-14' : 'h-16 w-16 sm:h-20 sm:w-24'}`}>
          {img ? (
            <Image src={img} alt="" fill className="object-cover" sizes={compacto ? '56px' : '(min-width: 640px) 96px, 64px'} />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <TipoIcon className="h-5 w-5 text-slate-300" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <TipoIcon className="h-3 w-3" /> {tTipo(r.tipo)}
              </p>
              <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-marinho group-hover:text-turquesa-escuro sm:text-base">
                {nome}
              </h3>
              {localidade && !compacto && (
                <p className="mt-0.5 truncate text-xs text-slate-500">{localidade}</p>
              )}
            </div>
            <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 group-hover:text-marinho" aria-hidden />
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 capitalize">
              <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
              {r.flexibilidade && r.flexibilidade > 0 ? t('dataFlex', { data: dataLabel, count: r.flexibilidade }) : dataLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {tPessoas('valor', { count: r.quantidade_pessoas })}
            </span>
            {valor != null && (
              <span className="inline-flex items-center gap-1 font-semibold text-marinho">
                {f.moeda(valor)}
                {pedido?.status === 'pago' && (
                  <span className="inline-flex items-center gap-0.5 font-medium text-turquesa-escuro">
                    <BadgeCheck className="h-3.5 w-3.5" /> {t('pago')}
                  </span>
                )}
              </span>
            )}
          </div>

          <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${s.badge}`}>
            <s.Icon className="h-3 w-3" />
            {tStatus(`${r.status}.label`)}
          </span>
          {cancelamentoGratis && !compacto && (
            <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-turquesa-escuro">
              <ShieldCheck className="h-3 w-3 shrink-0" />
              {cancelamentoGratis.ate
                ? tCanc('gratisAte', { quando: tCanc('dataHora', { data: f.data(cancelamentoGratis.ate, { day: '2-digit', month: '2-digit' }), hora: f.hora(cancelamentoGratis.ate) }) })
                : tCanc('gratisSempre')}
            </p>
          )}
        </div>
      </Link>

      {/* Ação do momento */}
      {aguardandoPagamento && (
        <Faixa
          classe="border-violet-200 bg-violet-50 text-violet-800"
          texto={pedido?.expira_em ? t('pagueAte', { data: f.dataHora(pedido.expira_em) }) : t('pagamentoPendente', { numero: pedido!.numero })}
          oferta={descontoPix && descontoPix.valor > 0
            ? t('ofertaPix', {
              percentual: f.numero(descontoPix.percentual, { maximumFractionDigits: 2 }),
              valor: f.moedaCentavos(Number(pedido!.valor_total)),
            })
            : undefined}
          acao={{
            href: `/reservas/${r.id}/pagar`,
            rotulo: descontoPix && descontoPix.valor > 0
              ? t('pagarPix', { valor: f.moedaCentavos(descontoPix.totalPix) })
              : t('pagar', { valor: f.moeda(Number(pedido!.valor_total)) }),
            Icon: CreditCard,
          }}
        />
      )}
      {cobrancaAberta && (
        <Faixa
          classe="border-violet-200 bg-violet-50 text-violet-800"
          texto={tCob('pendentes', { count: avulsa!.abertas })}
          acao={{ href, rotulo: tCob('pagar', { valor: f.moedaCentavos(avulsa!.valorAberto) }), Icon: CreditCard }}
        />
      )}
      {paraAvaliar && (
        <Faixa
          classe="border-sky-100 bg-sky-50 text-sky-800"
          texto={t('avaliarTexto')}
          acao={{ href: `${href}#avaliacao`, rotulo: t('avaliarBotao'), Icon: Star }}
        />
      )}
      {mostrarRecado && (
        <div className="px-3 pb-3 sm:px-4">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2">
            <p className="flex items-center gap-1 text-xs font-semibold text-indigo-700">
              <MessageSquare className="h-3.5 w-3.5" /> {t('recadoProprietario')}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{r.observacao_gestor}</p>
          </div>
        </div>
      )}

      {/* Rodapé: conversar + ver detalhes */}
      {(podeConversar || !compacto) && (
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-3 py-2.5 sm:px-4">
          {podeConversar ? (
            <ConversarDonoReserva reservaId={r.id} itemNome={nome} dataLabel={f.data(r.data_reserva)} naoLidas={naoLidas} variante="link" />
          ) : (
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-300">
              <MessageCircle className="h-4 w-4" /> {tChat('conversarComDono')}
            </span>
          )}
          <Link href={href} className="text-sm font-semibold text-marinho hover:text-turquesa-escuro transition-colors">
            {t('detalhes')}
          </Link>
        </div>
      )}
    </article>
  );
}

/** Recado só faz sentido enquanto a reserva está em andamento ou quando foi recusada. */
const STATUS_COM_RECADO: ReservaStatus[] = ['pendente', 'aguardando_pagamento', 'confirmada', 'recusada'];

function Faixa({
  classe,
  texto,
  oferta,
  acao,
}: {
  classe: string;
  texto: string;
  /** Destaque da oferta (ex.: desconto no Pix — SPEC §124). */
  oferta?: string;
  acao: { href: string; rotulo: string; Icon: React.ElementType };
}) {
  return (
    <div className="px-3 pb-3 sm:px-4">
      <div className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${classe}`}>
        <div>
          <p className="text-xs font-medium sm:text-sm">{texto}</p>
          {oferta && (
            <p className="mt-1 inline-flex rounded-full bg-turquesa/15 px-2 py-0.5 text-[11px] font-bold text-turquesa-escuro">{oferta}</p>
          )}
        </div>
        <Link
          href={acao.href}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-marinho px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-marinho-escuro"
        >
          <acao.Icon className="h-4 w-4" />
          {acao.rotulo}
        </Link>
      </div>
    </div>
  );
}
