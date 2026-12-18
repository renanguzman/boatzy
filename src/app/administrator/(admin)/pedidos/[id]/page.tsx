import { documentoEstrangeiroRotulo } from '@/lib/pagamentos/estrangeiro';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft, Receipt, User, Anchor, MapPin, Ship, CalendarDays, Users, CreditCard, QrCode, FlaskConical,
  Wallet, History, Webhook, TicketPercent, ShieldCheck, StickyNote, ExternalLink, ShoppingCart, Percent, HandCoins,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatCurrencyPrecise } from '@/lib/utils';
import { formatarDataHoraBR } from '@/lib/termos/formato';
import { PAGAMENTO_CANCELAVEL } from '@/lib/pagamentos/pedidos';
import { multiplicadorDaReserva } from '@/lib/pagamentos/valores';
import type { PagamentoStatus } from '@/types/supabase';
import { carregarDetalhePedido, type DetalhePedido, type PagamentoDetalhe } from '../_lib/detalhe';
import {
  ACAO_LABEL, ESTORNO_STATUS, EVENTO_STATUS, FORMA_LABEL, GATEWAY_INFO, MODALIDADE_LABEL, PAGAMENTO_STATUS, PARCELA_STATUS,
  PEDIDO_STATUS, RESERVA_STATUS, TRANSACAO_LABEL, formaComGateway, formatarDataCurta, formatarDocumento, formatarTelefone,
} from '../_lib/rotulos';
import PedidoAcoes from './_components/PedidoAcoes';
import CancelarCobrancaButton from './_components/CancelarCobrancaButton';
import EstornarPagamentoButton from './_components/EstornarPagamentoButton';
import CopiarValor from './_components/CopiarValor';
import { enderecoTomador } from '@/lib/pagamentos/tomador';
import { SITUACAO_ADMIN } from '@/lib/repasses/rotulos';
import { resumoDestino } from '@/lib/recebimento-tipos';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const brl = (v: number | string | null | undefined) => (v == null ? '—' : formatCurrencyPrecise(Number(v)));
const dh = (iso: string | null | undefined) => formatarDataHoraBR(iso, { segundos: true });
const PAGO: PagamentoStatus[] = ['confirmado', 'recebido', 'estornado_parcial', 'em_disputa', 'estornado'];

// ─── Blocos de apresentação ─────────────────────────────────────────────────

function Card({ titulo, icon: Icon, children, extra }: { titulo: string; icon: React.ElementType; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-100 shadow-sm">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#0B2447]"><Icon className="w-4 h-4" /> {titulo}</h2>
        {extra}
      </div>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}

function Campo({ label, children, mono = false }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">{label}</p>
      <div className={`mt-0.5 text-sm text-slate-700 break-words ${mono ? 'font-mono text-xs' : ''}`}>{children ?? '—'}</div>
    </div>
  );
}

function Badge({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <span className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}`}>{children}</span>;
}

function Linha({ label, valor, destaque, cor }: { label: React.ReactNode; valor: string; destaque?: boolean; cor?: string }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-1.5 ${destaque ? 'border-t border-slate-100 mt-1 pt-2.5' : ''}`}>
      <span className={`text-sm ${destaque ? 'font-bold text-[#0B2447]' : 'text-slate-500'}`}>{label}</span>
      <span className={`text-sm whitespace-nowrap ${destaque ? 'font-bold text-[#0B2447]' : cor ?? 'text-slate-700'}`}>{valor}</span>
    </div>
  );
}

function Json({ valor, titulo = 'Ver payload' }: { valor: unknown; titulo?: string }) {
  if (valor == null) return null;
  return (
    <details className="group">
      <summary className="cursor-pointer text-xs font-semibold text-[#0B3D91] hover:underline select-none">{titulo}</summary>
      <pre className="mt-2 text-[11px] leading-relaxed text-slate-700 bg-slate-50 border border-slate-100 rounded-lg p-3 overflow-auto max-h-96">
        {JSON.stringify(valor, null, 2)}
      </pre>
    </details>
  );
}

function Pessoa({ u, papel }: { u: DetalhePedido['cliente']; papel: string }) {
  if (!u) return <p className="text-sm text-slate-400">Usuário não encontrado.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
          {u.avatar_url ? (
            <Image src={u.avatar_url} alt={u.name} width={40} height={40} className="w-full h-full object-cover" />
          ) : (
            <User className="w-4 h-4 text-slate-300" />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-700 truncate">{u.name}</p>
          <p className="text-[11px] text-slate-400">{papel} · desde {formatarDataCurta(u.created_at)}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2.5">
        <Campo label="E-mail">{u.email}</Campo>
        <Campo label="Telefone">{formatarTelefone(u.phone)}</Campo>
        <Campo label={u.cpf_cnpj || !u.documento_estrangeiro ? 'CPF / CNPJ' : 'Documento (estrangeiro)'}>
          {u.cpf_cnpj ? formatarDocumento(u.cpf_cnpj) : (documentoEstrangeiroRotulo(u.documento_estrangeiro, u.pais_documento) ?? '—')}
        </Campo>
        <Campo label="ID do usuário"><CopiarValor valor={u.id} curto /></Campo>
      </div>
    </div>
  );
}

// ─── Linha do tempo ─────────────────────────────────────────────────────────

type ItemTempo = { em: string; titulo: string; detalhe?: string; origem: 'cliente' | 'gestor' | 'gateway' | 'sistema' | 'admin' };

const ORIGEM_COR: Record<ItemTempo['origem'], string> = {
  cliente: 'bg-sky-500',
  gestor: 'bg-indigo-500',
  gateway: 'bg-emerald-500',
  sistema: 'bg-slate-400',
  admin: 'bg-amber-500',
};
const ORIGEM_LABEL: Record<ItemTempo['origem'], string> = {
  cliente: 'Cliente', gestor: 'Gestor', gateway: 'Gateway', sistema: 'Sistema', admin: 'Admin',
};

function montarLinhaDoTempo(d: DetalhePedido): ItemTempo[] {
  const itens: ItemTempo[] = [];
  const r = d.reserva;
  const p = d.pedido;
  const avulso = p.tipo === 'avulso';
  if (r && !avulso) {
    itens.push({ em: r.solicitado_em, titulo: 'Reserva solicitada', detalhe: `${r.item_nome} · ${r.quantidade_pessoas} pessoa(s)`, origem: 'cliente' });
    for (const a of d.aceites) {
      itens.push({ em: a.aceito_em, titulo: `Termo da reserva aceito (v${a.termo_versao})`, detalhe: `Protocolo ${a.evidencia_hash.slice(0, 12).toUpperCase()}`, origem: 'cliente' });
    }
  }
  itens.push(
    avulso
      ? {
          em: p.criado_em,
          titulo: `${d.avulso?.criadoPor?.name ?? 'Gestor'} emitiu a cobrança avulsa #${p.numero}`,
          detalhe: `${d.avulso?.config.titulo ?? ''} · total ${brl(p.valor_total)} · prazo ${dh(p.expira_em)}`,
          origem: 'gestor',
        }
      : {
          em: r?.aceita_em ?? p.criado_em,
          titulo: `Gestor aceitou — pedido #${p.numero} gerado`,
          detalhe: `Total ${brl(p.valor_total)} · prazo inicial para pagar calculado a partir do aceite`,
          origem: 'gestor',
        },
  );
  // Rastreio de negócio (pedido_evento) que não aparece nos outros registros.
  for (const e of d.eventosPedido) {
    const dados = (e.dados ?? {}) as Record<string, unknown>;
    const titulo = EVENTO_PEDIDO_LABEL[e.evento];
    if (!titulo) continue;
    if (e.evento === 'cancelado' && e.ator_papel !== 'gestor') continue; // já vem de cancelado_em
    itens.push({
      em: e.criado_em,
      titulo: e.evento === 'link_copiado' && dados.canal === 'whatsapp' ? 'Gestor enviou o link pelo WhatsApp' : titulo,
      detalhe: [
        e.ator?.name,
        typeof dados.para === 'string' ? dados.para : null,
        typeof dados.valor_cliente === 'number' ? `ao cliente: ${formatCurrencyPrecise(dados.valor_cliente)}` : null,
        typeof dados.valor === 'number' && e.evento === 'reembolso_concluido' ? formatCurrencyPrecise(dados.valor) : null,
        typeof dados.motivo === 'string' ? dados.motivo : null,
        typeof dados.obs === 'string' ? dados.obs : null,
      ]
        .filter(Boolean).join(' · ') || undefined,
      origem: e.ator_papel === 'gestor' ? 'gestor' : e.ator_papel === 'cliente' ? 'cliente' : e.ator_papel === 'admin' ? 'admin' : 'sistema',
    });
  }
  d.pagamentos.forEach((pg, i) => {
    for (const t of pg.pagamento_transacao) {
      itens.push({
        em: t.ocorrido_em,
        titulo: `${TRANSACAO_LABEL[t.tipo] ?? t.tipo} — tentativa ${i + 1} (${FORMA_LABEL[pg.forma_pagamento]}${pg.numero_parcelas > 1 ? ` ${pg.numero_parcelas}x` : ''})`,
        detalhe: [
          t.valor != null ? brl(t.valor) : null,
          t.tipo === 'criacao' && Number(pg.valor_desconto_pix) > 0 ? `com desconto Pix de ${brl(pg.valor_desconto_pix)}` : null,
          t.status_asaas ?? t.status_gateway, pg.asaas_payment_id ?? pg.gateway_cobranca_id,
          GATEWAY_INFO[pg.gateway].label,
        ].filter(Boolean).join(' · '),
        origem: t.tipo === 'criacao' || t.tipo === 'falha_criacao' ? 'cliente' : 'gateway',
      });
    }
    for (const e of pg.pagamento_estorno) {
      itens.push({ em: e.solicitado_em, titulo: `Estorno ${ESTORNO_STATUS[e.status].label.toLowerCase()}`, detalhe: `${brl(e.valor)} · ${e.motivo}`, origem: e.origem === 'admin' ? 'admin' : 'gateway' });
    }
  });
  if (p.pago_em) {
    itens.push({ em: p.pago_em, titulo: avulso ? 'Cobrança avulsa paga' : 'Pedido pago — reserva confirmada', detalhe: 'E-mails de confirmação enviados ao cliente e ao gestor', origem: 'sistema' });
  }
  if (p.cancelado_em) {
    itens.push({
      em: p.cancelado_em,
      titulo: p.status === 'expirado' ? (avulso ? 'Cobrança expirada' : 'Pedido expirado — data liberada') : avulso ? 'Cobrança cancelada' : 'Pedido cancelado',
      detalhe: p.motivo_cancelamento ?? undefined,
      origem: 'sistema',
    });
  }
  if (r?.cancelada_em && !avulso) itens.push({ em: r.cancelada_em, titulo: 'Cliente cancelou a reserva', origem: 'cliente' });
  for (const a of d.auditoria) {
    itens.push({
      em: a.criado_em,
      titulo: `${a.admin?.name ?? 'Admin'}: ${ACAO_LABEL[a.acao] ?? a.acao}`,
      detalhe: a.motivo ?? undefined,
      origem: 'admin',
    });
  }
  return itens.sort((a, b) => a.em.localeCompare(b.em));
}

/** Eventos de `pedido_evento` mostrados na linha do tempo (os demais já vêm de outros registros). */
const EVENTO_PEDIDO_LABEL: Record<string, string> = {
  link_copiado: 'Gestor copiou o link da cobrança',
  visualizado: 'Cliente abriu a página da cobrança',
  email_enviado: 'E-mail da cobrança enviado ao cliente',
  cancelado: 'Gestor cancelou a cobrança',
  pago_apos_encerramento: 'ATENÇÃO: pagamento confirmado depois do pedido encerrado — estorne ou reative',
  cancelamento_reembolso: 'Reserva cancelada com reembolso (ver Cancelamento → Reembolsos)',
  nao_compareceu: 'Gestor/equipe registrou: cliente não compareceu',
  nao_compareceu_desfeito: 'Registro de não comparecimento desfeito',
  reembolso_concluido: 'Reembolso ao cliente concluído',
};

const TIPO_ITEM_LABEL: Record<string, string> = { produto: 'Produto', servico: 'Serviço', taxa: 'Taxa', outro: 'Outro' };

// ─── Pagamento (tentativa) ──────────────────────────────────────────────────

const TOMADOR_LABEL = { proprio: 'Próprio cliente', cpf: 'Outra pessoa (CPF)', cnpj: 'Empresa (CNPJ)' } as const;

/** Em nome de quem a tentativa saiu — dados do comprovante e da futura nota fiscal (SPEC §97). */
function TomadorPagamento({ pg }: { pg: PagamentoDetalhe }) {
  const t = pg.pagamento_tomador;
  if (!t) {
    return <p className="text-xs text-slate-400">Comprovante / nota em nome do próprio cliente (tentativa anterior ao registro do tomador).</p>;
  }
  return (
    <div className={`rounded-xl border px-4 py-3 ${t.tipo === 'proprio' ? 'border-slate-100 bg-slate-50/60' : 'border-sky-100 bg-sky-50/60'}`}>
      <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-2">
        Comprovante / nota fiscal em nome de · {TOMADOR_LABEL[t.tipo]}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Campo label={t.tipo === 'cnpj' ? 'Razão social' : 'Nome'}>{t.nome}</Campo>
        {t.pais
          ? <Campo label="Documento (estrangeiro)"><CopiarValor valor={documentoEstrangeiroRotulo(t.documento, t.pais) ?? t.documento} /></Campo>
          : <Campo label={t.tipo === 'cnpj' ? 'CNPJ' : 'CPF'}><CopiarValor valor={formatarDocumento(t.documento)} /></Campo>}
        {t.nome_fantasia && <Campo label="Nome fantasia">{t.nome_fantasia}</Campo>}
        {t.telefone && <Campo label="Telefone">{formatarTelefone(t.telefone)}</Campo>}
        {t.email && <Campo label="E-mail">{t.email}</Campo>}
        {enderecoTomador(t) && <div className="md:col-span-2"><Campo label="Endereço">{enderecoTomador(t)}</Campo></div>}
      </div>
    </div>
  );
}

function PagamentoCard({ pg, indice }: { pg: PagamentoDetalhe; indice: number }) {
  const cartao = Array.isArray(pg.pagamento_cartao) ? pg.pagamento_cartao[0] : pg.pagamento_cartao;
  const FormaIcon = pg.forma_pagamento === 'cartao_credito' ? CreditCard : QrCode;
  const cancelavel = PAGAMENTO_CANCELAVEL.includes(pg.status);
  // Cartão na Pagar.me (SPEC §109): ids e dados da adquirente; estorno pelo admin.
  const pagarme = pg.gateway === 'pagarme';
  const gw = GATEWAY_INFO[pg.gateway].label;
  // Na Stone/Pagar.me, tarifa e líquido só existem depois da liquidação (antecipação automática).
  const aApurar = pagarme && pg.valor_liquido == null && ['confirmado', 'estornado_parcial', 'em_disputa'].includes(pg.status);
  const estornado = pg.pagamento_estorno.filter((e) => e.status !== 'cancelado').reduce((s, e) => s + Number(e.valor), 0);
  const maxEstorno = Math.round((Number(pg.valor) - estornado) * 100) / 100;
  const estornavel = pagarme && ['confirmado', 'recebido', 'estornado_parcial'].includes(pg.status) && maxEstorno > 0;

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#0B2447]">
          <FormaIcon className="w-4 h-4" />
          Tentativa {indice} · {FORMA_LABEL[pg.forma_pagamento]}
          <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${GATEWAY_INFO[pg.gateway].cls}`}>{gw}</span>
          {pg.numero_parcelas > 1 && <span className="text-slate-500 font-normal">em {pg.numero_parcelas}x</span>}
          {pg.ambiente === 'sandbox' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
              <FlaskConical className="w-3 h-3" /> Sandbox
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Badge cls={PAGAMENTO_STATUS[pg.status].cls}>{PAGAMENTO_STATUS[pg.status].label}</Badge>
          {(pg.status_asaas ?? pg.status_gateway) && <span className="font-mono text-[10px] text-slate-400">{pg.status_asaas ?? pg.status_gateway}</span>}
        </div>
      </div>

      <div className="p-4 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Campo label={Number(pg.valor_juros) > 0 ? 'Valor cobrado (com juros)' : Number(pg.valor_desconto_pix) > 0 ? 'Valor cobrado (com desconto Pix)' : 'Valor cobrado'}>{brl(pg.valor)}</Campo>
          {Number(pg.valor_desconto_pix) > 0 && (
            <>
              <Campo label="Valor do pedido">{brl(Number(pg.valor) + Number(pg.valor_desconto_pix))}</Campo>
              <Campo label={`Desconto Pix (${Number(pg.desconto_pix_percentual).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%, pago pelo Boatzy)`}>
                {brl(Number(pg.valor_desconto_pix))}
              </Campo>
            </>
          )}
          {Number(pg.valor_juros) > 0 && (
            <>
              <Campo label="Valor do pedido">{brl(Number(pg.valor) - Number(pg.valor_juros))}</Campo>
              <Campo label="Juros do parcelado (cliente)">{brl(Number(pg.valor_juros))}</Campo>
            </>
          )}
          <Campo label={`Líquido (${gw})`}>{aApurar ? <span className="text-slate-400">a apurar na liquidação</span> : brl(pg.valor_liquido)}</Campo>
          <Campo label={pagarme ? `Tarifa ${gw} (MDR + antecipação)` : `Tarifa ${gw}`}>
            {aApurar ? <span className="text-slate-400">a apurar na liquidação</span> : brl(pg.valor_tarifa)}
          </Campo>
          {pg.forma_pagamento === 'cartao_credito' && <Campo label="Parcelas">{pg.numero_parcelas === 1 ? 'À vista (1x)' : `${pg.numero_parcelas}x`}</Campo>}
          <Campo label="Criada em">{dh(pg.criado_em)}</Campo>
          {!pagarme && <Campo label="Vencimento">{formatarDataCurta(pg.vencimento)}</Campo>}
          <Campo label={pagarme ? 'Autorizado e capturado em' : 'Confirmado em'}>{dh(pg.confirmado_em)}</Campo>
          <Campo label={pagarme ? 'Liquidado em' : 'Recebido em'}>{dh(pg.recebido_em)}</Campo>
          <Campo label="Crédito previsto">
            {pg.credito_previsto_em
              ? formatarDataCurta(pg.credito_previsto_em)
              : aApurar ? <span className="text-slate-400">antecipação automática — a confirmar</span> : '—'}
          </Campo>
          <Campo label="Atualizado em">{dh(pg.atualizado_em)}</Campo>
          {!pagarme && <Campo label="Nº da fatura">{pg.numero_fatura ?? '—'}</Campo>}
          <Campo label="Ambiente">{pg.ambiente === 'sandbox' ? 'Sandbox' : 'Produção'}</Campo>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Campo label={pagarme ? 'ID do pagamento (Boatzy = code do pedido)' : 'ID do pagamento (Boatzy = externalReference)'}><CopiarValor valor={pg.id} /></Campo>
          {pagarme ? (
            <>
              <Campo label="Pedido (Pagar.me)">{pg.gateway_pedido_id ? <CopiarValor valor={pg.gateway_pedido_id} /> : '—'}</Campo>
              <Campo label="Cobrança (Pagar.me)">{pg.gateway_cobranca_id ? <CopiarValor valor={pg.gateway_cobranca_id} /> : '—'}</Campo>
              <Campo label="Cliente na Pagar.me">{pg.gateway_customer_id ? <CopiarValor valor={pg.gateway_customer_id} /> : '—'}</Campo>
            </>
          ) : (
            <>
              <Campo label="ID da cobrança (Asaas)">{pg.asaas_payment_id ? <CopiarValor valor={pg.asaas_payment_id} /> : '—'}</Campo>
              <Campo label="ID do parcelamento (Asaas)">{pg.asaas_parcelamento_id ? <CopiarValor valor={pg.asaas_parcelamento_id} /> : '—'}</Campo>
              <Campo label="Cliente no Asaas">{pg.asaas_customer_id ? <CopiarValor valor={pg.asaas_customer_id} /> : '—'}</Campo>
            </>
          )}
          {pg.forma_pagamento === 'pix' && (
            <>
              <Campo label="Transação Pix (Asaas)">{pg.pix_transacao_id ? <CopiarValor valor={pg.pix_transacao_id} curto /> : '—'}</Campo>
              <Campo label="QR Code válido até">{dh(pg.pix_qrcode_expira_em)}</Campo>
            </>
          )}
        </div>

        <TomadorPagamento pg={pg} />

        {pg.forma_pagamento === 'pix' && pg.pix_qrcode_payload && (
          <Campo label="Pix copia e cola"><CopiarValor valor={pg.pix_qrcode_payload} curto /></Campo>
        )}

        {cartao && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3">
            <CreditCard className="w-5 h-5 text-[#0B2447]" />
            <div>
              <p className="text-sm font-semibold text-slate-700">{cartao.bandeira} •••• {cartao.ultimos_digitos}</p>
              <p className="text-[11px] text-slate-400">Registrado em {dh(cartao.criado_em)} · o Boatzy guarda só a bandeira e os 4 últimos dígitos</p>
              {(cartao.adquirente_nsu || cartao.codigo_autorizacao || cartao.codigo_retorno) && (
                <p className="text-[11px] text-slate-500 mt-1">
                  {[
                    cartao.nome_portador && `Portador: ${cartao.nome_portador}`,
                    cartao.adquirente && `Adquirente: ${cartao.adquirente}`,
                    cartao.adquirente_nsu && `NSU: ${cartao.adquirente_nsu}`,
                    cartao.codigo_autorizacao && `Autorização: ${cartao.codigo_autorizacao}`,
                    cartao.adquirente_tid && `TID: ${cartao.adquirente_tid}`,
                    cartao.codigo_retorno && `Retorno: ${cartao.codigo_retorno}${cartao.mensagem_retorno ? ` — ${cartao.mensagem_retorno}` : ''}`,
                  ].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          {pg.fatura_url && (
            <a href={pg.fatura_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3D91] hover:underline">
              <ExternalLink className="w-3.5 h-3.5" /> Fatura no Asaas
            </a>
          )}
          {pg.comprovante_url && (
            <a href={pg.comprovante_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3D91] hover:underline">
              <ExternalLink className="w-3.5 h-3.5" /> Comprovante
            </a>
          )}
          {cancelavel && <CancelarCobrancaButton pagamentoId={pg.id} />}
          {estornavel && <EstornarPagamentoButton pagamentoId={pg.id} maximo={maxEstorno} />}
        </div>

        {pg.pagamento_parcela.length > 0 && (
          <div>
            <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-2">Parcelas</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100">
                    <th className="py-1.5 pr-3">#</th><th className="py-1.5 pr-3">Cobrança</th><th className="py-1.5 pr-3">Valor</th>
                    <th className="py-1.5 pr-3">Líquido</th><th className="py-1.5 pr-3">Status</th><th className="py-1.5 pr-3">Vencimento</th>
                    <th className="py-1.5 pr-3">Crédito previsto</th><th className="py-1.5">Recebida</th>
                  </tr>
                </thead>
                <tbody>
                  {pg.pagamento_parcela.map((pp) => (
                    <tr key={pp.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-1.5 pr-3">{pp.numero}/{pp.total}</td>
                      <td className="py-1.5 pr-3 font-mono">{pp.asaas_payment_id ?? pp.gateway_recebivel_id ?? '—'}</td>
                      <td className="py-1.5 pr-3">{brl(pp.valor)}</td>
                      <td className="py-1.5 pr-3">{brl(pp.valor_liquido)}</td>
                      <td className="py-1.5 pr-3"><Badge cls={PARCELA_STATUS[pp.status].cls}>{PARCELA_STATUS[pp.status].label}</Badge></td>
                      <td className="py-1.5 pr-3">{formatarDataCurta(pp.vencimento)}</td>
                      <td className="py-1.5 pr-3">{formatarDataCurta(pp.credito_previsto_em)}</td>
                      <td className="py-1.5">{dh(pp.recebido_em)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div>
          <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-2">Movimentos da transação</p>
          {pg.pagamento_transacao.length === 0 ? (
            <p className="text-xs text-slate-400">Nenhum movimento registrado.</p>
          ) : (
            <ul className="space-y-2">
              {pg.pagamento_transacao.map((t) => (
                <li key={t.id} className="rounded-lg border border-slate-100 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-700">{TRANSACAO_LABEL[t.tipo] ?? t.tipo}</span>
                    <span className="text-xs text-slate-400">{dh(t.ocorrido_em)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-[11px] text-slate-500">
                    {t.valor != null && <span>{brl(t.valor)}</span>}
                    {(t.status_asaas ?? t.status_gateway) && <span className="font-mono">{t.status_asaas ?? t.status_gateway}</span>}
                    {t.asaas_evento_id && (
                      <Link href={`/administrator/financeiro/integracao?q=${encodeURIComponent(t.asaas_evento_id)}`} className="font-mono text-[#0B3D91] hover:underline">
                        evento {t.asaas_evento_id.slice(0, 18)}…
                      </Link>
                    )}
                    {t.gateway_evento_id && (
                      <Link href={`/administrator/financeiro/integracao?gateway=pagarme&q=${encodeURIComponent(t.gateway_evento_id)}`} className="font-mono text-[#0B3D91] hover:underline">
                        evento {t.gateway_evento_id.slice(0, 18)}…
                      </Link>
                    )}
                  </div>
                  {t.payload != null && <div className="mt-1.5"><Json valor={t.payload} /></div>}
                </li>
              ))}
            </ul>
          )}
        </div>

        {pg.pagamento_estorno.length > 0 && (
          <div>
            <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-2">Estornos</p>
            <ul className="space-y-2">
              {pg.pagamento_estorno.map((e) => (
                <li key={e.id} className="rounded-lg border border-amber-100 bg-amber-50/40 px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">{brl(e.valor)} · {e.origem}</span>
                    <Badge cls={ESTORNO_STATUS[e.status].cls}>{ESTORNO_STATUS[e.status].label}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{e.motivo}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Solicitado {dh(e.solicitado_em)}{e.concluido_em ? ` · concluído ${dh(e.concluido_em)}` : ''}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Json valor={pg.ultimo_payload} titulo={`Último estado da cobrança recebido do ${gw} (JSON)`} />
      </div>
    </div>
  );
}

// ─── Página ─────────────────────────────────────────────────────────────────

export default async function AdminPedidoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const d = await carregarDetalhePedido(id);
  if (!d) notFound();

  const { pedido: p, reserva: r } = d;
  const pagamentoPago = [...d.pagamentos].reverse().find((pg) => PAGO.includes(pg.status)) ?? null;
  // Gateway/forma que valem para o resumo: o do pagamento pago, senão o da última tentativa (SPEC §109).
  const pagamentoRef = pagamentoPago ?? d.pagamentos[d.pagamentos.length - 1] ?? null;
  const gwPago = pagamentoRef ? GATEWAY_INFO[pagamentoRef.gateway].label : null;
  const pagoNaPagarme = pagamentoPago?.gateway === 'pagarme';
  const juros = Number(pagamentoPago?.valor_juros ?? 0);
  // Desconto Pix (SPEC §124): pago pelo Boatzy, sai da comissão como o cupom.
  const descontoPix = Number(pagamentoPago?.valor_desconto_pix ?? 0);
  const tarifa = pagamentoPago?.valor_tarifa != null ? Number(pagamentoPago.valor_tarifa) : null;
  const receitaBoatzy = Number(p.valor_comissao) - Number(p.valor_desconto) - descontoPix;
  // Cancelamento com reembolso (SPEC §129): o Boatzy fica com o que sobra do pagamento depois do
  // cliente e do gestor (já inclui a parte proporcional dos juros).
  const rpReembolso = d.repasse?.reembolso_id ? d.repasse : null;
  const boatzyRetido = rpReembolso && pagamentoPago
    ? Number(pagamentoPago.valor) - Number(rpReembolso.reembolso_valor_cliente ?? 0) - rpReembolso.valor_repassar
    : null;
  const margem = tarifa != null ? (boatzyRetido ?? receitaBoatzy + juros) - tarifa : null;
  const aguardandoLiquidacao = !!pagamentoPago && pagamentoPago.valor_liquido == null;
  const gateways = [...new Set(d.pagamentos.map((pg) => pg.gateway))];
  const clientesPagarme = [...new Map(
    d.pagamentos.filter((pg) => pg.gateway === 'pagarme' && pg.gateway_customer_id).map((pg) => [`${pg.ambiente}:${pg.gateway_customer_id}`, pg]),
  ).values()];
  const multiplicador = r ? multiplicadorDaReserva(r) : 1;
  const localidade = r?.roteiro?.municipios
    ? `${r.roteiro.municipios.nome}${r.roteiro.municipios.estados ? `, ${r.roteiro.municipios.estados.uf}` : ''}`
    : null;
  const linhaDoTempo = montarLinhaDoTempo(d);
  const anotacoes = d.auditoria.filter((a) => a.acao === 'pedido.anotacao');
  const ambientes = [...new Set(d.pagamentos.map((pg) => pg.ambiente))];

  return (
    <div className="p-8 space-y-6">
      <Link href="/administrator/pedidos" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B2447]">
        <ArrowLeft className="h-4 w-4" /> Pedidos
      </Link>

      {/* Cabeçalho */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0B2447]/5 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5 text-[#0B2447]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[#0B2447]">{d.avulso ? 'Cobrança avulsa' : 'Pedido'} #{p.numero}</h1>
              <Badge cls={PEDIDO_STATUS[p.status].cls}>{PEDIDO_STATUS[p.status].label}</Badge>
              {d.avulso && <Badge cls="bg-sky-50 text-sky-700"><HandCoins className="w-3 h-3 inline -mt-0.5 mr-1" />Avulsa</Badge>}
              {r && <Badge cls={RESERVA_STATUS[r.status].cls}>Reserva: {RESERVA_STATUS[r.status].label}</Badge>}
              {ambientes.includes('sandbox') && (
                <Badge cls="bg-amber-50 text-amber-700"><FlaskConical className="w-3 h-3 inline -mt-0.5 mr-1" />Sandbox</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Criado em {dh(p.criado_em)}</span>
              <span>Atualizado em {dh(p.atualizado_em)}</span>
              <CopiarValor valor={p.id} />
            </p>
          </div>
        </div>
        <PedidoAcoes pedidoId={p.id} status={p.status} gateways={gateways} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Coluna principal */}
        <div className="xl:col-span-2 space-y-6">
          {/* Cobrança avulsa — configuração do gestor e itens discriminados (SPEC §34.16) */}
          {d.avulso && (
            <Card
              titulo="Cobrança avulsa"
              icon={HandCoins}
              extra={
                d.avulso.pedidoReserva ? (
                  <Link href={`/administrator/pedidos/${d.avulso.pedidoReserva.id}`} className="text-xs font-semibold text-[#0B3D91] hover:underline">
                    Pedido da reserva #{d.avulso.pedidoReserva.numero}
                  </Link>
                ) : <span className="text-[11px] text-slate-400">Reserva sem pedido no Boatzy</span>
              }
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="col-span-2"><Campo label="Título">{d.avulso.config.titulo}</Campo></div>
                <Campo label="Emitida por">{d.avulso.criadoPor ? `${d.avulso.criadoPor.name} (${d.avulso.criadoPor.email})` : '—'}</Campo>
                <Campo label="Emitida em">{dh(d.avulso.config.criado_em)}</Campo>
                <Campo label="Formas permitidas">{d.avulso.config.formas_permitidas.map((f) => FORMA_LABEL[f]).join(' · ')}</Campo>
                <Campo label="Parcelas (máx.)">{d.avulso.config.parcelas_max}x</Campo>
                <Campo label="Link copiado pelo gestor">{dh(d.avulso.config.link_copiado_em)}</Campo>
                <Campo label="Aberta pelo cliente">{dh(d.avulso.config.visualizado_em)}</Campo>
                {d.avulso.config.mensagem_cliente && (
                  <div className="col-span-2 md:col-span-4"><Campo label="Recado ao cliente">{d.avulso.config.mensagem_cliente}</Campo></div>
                )}
                <div className="col-span-2 md:col-span-4">
                  <Campo label="Link do cliente (exige login)"><CopiarValor valor={`${(process.env.NEXT_PUBLIC_APP_URL ?? 'https://boatzy.app').trim().replace(/\/+$/, '')}/cobrancas/${p.id}`} /></Campo>
                </div>
              </div>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100">
                      <th className="py-1.5 pr-3">Item</th><th className="py-1.5 pr-3">Tipo</th><th className="py-1.5 pr-3">Origem</th>
                      <th className="py-1.5 pr-3 text-right">Qtd.</th><th className="py-1.5 pr-3 text-right">Unitário</th><th className="py-1.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.avulso.itens.map((i) => (
                      <tr key={i.id} className="border-b border-slate-50">
                        <td className="py-1.5 pr-3 text-slate-700">{i.descricao}</td>
                        <td className="py-1.5 pr-3">{TIPO_ITEM_LABEL[i.tipo] ?? i.tipo}</td>
                        <td className="py-1.5 pr-3">{i.origem === 'catalogo' ? 'Catálogo' : 'Livre'}</td>
                        <td className="py-1.5 pr-3 text-right">{Number(i.quantidade).toLocaleString('pt-BR')}</td>
                        <td className="py-1.5 pr-3 text-right">{brl(i.valor_unitario)}</td>
                        <td className="py-1.5 text-right font-medium">{brl(i.valor_total)}</td>
                      </tr>
                    ))}
                    <tr><td colSpan={5} className="py-1.5 pr-3 text-right text-slate-500">Soma dos itens</td><td className="py-1.5 text-right">{brl(d.avulso.config.valor_calculado)}</td></tr>
                    {Number(d.avulso.config.valor_ajuste) !== 0 && (
                      <tr>
                        <td colSpan={5} className="py-1.5 pr-3 text-right text-slate-500">Ajuste do gestor{d.avulso.config.motivo_ajuste ? ` — ${d.avulso.config.motivo_ajuste}` : ''}</td>
                        <td className="py-1.5 text-right">{Number(d.avulso.config.valor_ajuste) > 0 ? '+' : ''}{brl(d.avulso.config.valor_ajuste)}</td>
                      </tr>
                    )}
                    <tr><td colSpan={5} className="py-1.5 pr-3 text-right font-semibold text-[#0B2447]">Valor do gestor</td><td className="py-1.5 text-right font-semibold text-[#0B2447]">{brl(p.valor_itens)}</td></tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Resumo financeiro */}
          <Card titulo="Resumo financeiro" icon={Wallet}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1">O que o cliente paga</p>
                {r && !d.avulso && r.preco_base != null && (
                  <Linha
                    label={`${MODALIDADE_LABEL[r.modalidade_preco] ?? 'Preço'}${multiplicador > 1 ? ` (${brl(r.preco_base)} × ${multiplicador})` : ''}`}
                    valor={brl(Number(r.preco_base) * multiplicador)}
                  />
                )}
                {r && !d.avulso && Number(r.total_adicionais) > 0 && <Linha label="Adicionais" valor={brl(r.total_adicionais)} />}
                <Linha label="Valor dos itens (do gestor)" valor={brl(p.valor_itens)} />
                <Linha label={`Taxa de serviço (${Number(p.comissao_percentual).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%)`} valor={brl(p.valor_comissao)} />
                {Number(p.valor_desconto) > 0 && <Linha label="Desconto (cupom)" valor={`−${brl(p.valor_desconto)}`} cor="text-emerald-600" />}
                <Linha label="Total do pedido" valor={brl(p.valor_total)} destaque />
                {descontoPix > 0 && pagamentoPago && (
                  <>
                    <Linha
                      label={`Desconto Pix (${Number(pagamentoPago.desconto_pix_percentual).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%, pago pelo Boatzy)`}
                      valor={`−${brl(descontoPix)}`}
                      cor="text-emerald-600"
                    />
                    <Linha label="Cliente pagou (Pix)" valor={brl(pagamentoPago.valor)} destaque />
                  </>
                )}
                {juros > 0 && pagamentoPago && (
                  <>
                    <Linha label={`Juros do parcelado (${pagamentoPago.numero_parcelas}x, pagos pelo cliente)`} valor={`+${brl(juros)}`} />
                    <Linha label="Total cobrado no cartão" valor={brl(pagamentoPago.valor)} destaque />
                  </>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1">Resultado</p>
                {pagamentoRef && (
                  <Linha
                    label="Forma · gateway"
                    valor={`${formaComGateway(pagamentoRef)}${pagamentoRef.forma_pagamento === 'cartao_credito' ? ` · ${pagamentoRef.numero_parcelas}x` : ''}`}
                  />
                )}
                <Linha
                  label={`Recebido ${gwPago ? `no ${gwPago}` : 'no gateway'} (líquido)`}
                  valor={aguardandoLiquidacao ? 'a apurar na liquidação' : brl(pagamentoPago?.valor_liquido)}
                />
                <Linha
                  label={`Tarifa ${gwPago ?? 'do gateway'}${pagoNaPagarme ? ' (MDR + antecipação)' : ''} — absorvida`}
                  valor={tarifa != null ? `−${brl(tarifa)}` : aguardandoLiquidacao ? 'a apurar' : '—'}
                  cor="text-amber-600"
                />
                {d.repasse?.reembolso_id ? (
                  <>
                    <Linha label="Reembolso ao cliente (cancelamento)" valor={`−${brl(d.repasse.reembolso_valor_cliente)}`} cor="text-red-600" />
                    <Linha label="Repasse ao gestor (parte dele)" valor={brl(d.repasse.valor_repassar)} cor="text-sky-700" />
                  </>
                ) : (
                  <Linha label="Repasse ao gestor" valor={brl(p.valor_itens)} cor="text-sky-700" />
                )}
                {boatzyRetido != null ? (
                  <Linha label="Receita Boatzy retida no cancelamento" valor={brl(boatzyRetido)} />
                ) : (
                  <>
                    <Linha
                      label={descontoPix > 0 ? 'Receita Boatzy (comissão − cupom − desconto Pix)' : 'Receita Boatzy (comissão − desconto)'}
                      valor={brl(receitaBoatzy)}
                    />
                    {juros > 0 && <Linha label="Juros do parcelado (receita)" valor={`+${brl(juros)}`} />}
                  </>
                )}
                <Linha
                  label={boatzyRetido != null ? 'Margem Boatzy (retido − tarifa)' : juros > 0 ? 'Margem Boatzy (+ juros − tarifa)' : 'Margem Boatzy (− tarifa)'}
                  valor={margem != null ? brl(margem) : pagamentoPago ? 'após a liquidação' : 'após o pagamento'}
                  destaque
                />
                {margem != null && margem < 0 && <p className="text-xs text-red-600 mt-1">Margem negativa neste pedido.</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 pt-4 border-t border-slate-100">
              <Campo label="Prazo para pagar">{dh(p.expira_em)}</Campo>
              <Campo label="Pago em">{dh(p.pago_em)}</Campo>
              <Campo label="Encerrado em">{dh(p.cancelado_em)}</Campo>
              <Campo label="Crédito previsto">
                {pagamentoPago?.credito_previsto_em
                  ? formatarDataCurta(pagamentoPago.credito_previsto_em)
                  : pagoNaPagarme && aguardandoLiquidacao ? 'Antecipação automática (Stone) — a confirmar' : '—'}
              </Campo>
              {p.motivo_cancelamento && <div className="col-span-2 md:col-span-4"><Campo label="Motivo do encerramento">{p.motivo_cancelamento}</Campo></div>}
              <div className="col-span-2 md:col-span-4 text-xs text-slate-500">
                {d.avulso ? 'Taxa da reserva aplicada à cobrança' : 'Taxa congelada na solicitação'}: <b>{Number(p.comissao_percentual).toLocaleString('pt-BR')}%</b>
                {d.taxaAtualGestor && (
                  <> · taxa que valeria hoje para este gestor: <b>{d.taxaAtualGestor.percent.toLocaleString('pt-BR')}%</b> ({d.taxaAtualGestor.origem === 'especifica' ? 'específica' : 'geral'})</>
                )}
              </div>
            </div>

            {/* Divisão do pedido e situação do repasse (SPEC §101) */}
            {d.repasse && (() => {
              const rp = d.repasse;
              const sit = SITUACAO_ADMIN[rp.situacao];
              return (
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-2">Repasse ao gestor</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span title={sit.dica} className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${sit.cls}`}>
                      {sit.label}{rp.situacao === 'aguardando_recebimento' && gwPago ? ` · ${gwPago}` : ''}
                    </span>
                    {rp.repasse_id && rp.repasse_numero != null ? (
                      <Link href={`/administrator/financeiro/repasses/${rp.repasse_id}`} className="text-xs font-semibold text-[#0B3D91] hover:underline">
                        Repasse #{rp.repasse_numero}{rp.repasse_pago_em ? ` · pago em ${dh(rp.repasse_pago_em)}` : ''}
                      </Link>
                    ) : rp.liberado_em ? (
                      <span className="text-xs text-slate-500">
                        {rp.situacao === 'a_repassar' ? 'Liberado desde' : 'Libera em'} {formatarDataCurta(rp.liberado_em)}
                      </span>
                    ) : null}
                    {rp.situacao === 'a_repassar' && (
                      <Link href={`/administrator/financeiro/repasses?gestor=${p.gestor_id}`} className="text-xs font-semibold text-[#0B3D91] hover:underline">Ir para a fila de repasses</Link>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Destino do gestor: {rp.recebimento ? resumoDestino(rp.recebimento) : <b className="text-amber-700">ainda não informou onde receber</b>}
                  </p>
                  {!rp.lancado && pagamentoPago?.status === 'recebido' && (
                    <p className="mt-1 text-xs text-amber-700">Recebimento ainda sem lançamento contábil — verifique na conciliação.</p>
                  )}
                  {rp.reembolso_id && (
                    <p className="mt-1 text-xs text-slate-500">
                      Reserva cancelada com reembolso: o gestor recebe {brl(rp.valor_repassar)} de {brl(p.valor_itens)}
                      {rp.reembolso_status !== 'concluido'
                        ? ' quando o reembolso ao cliente concluir.'
                        : rp.estornoLancado
                          ? ' · estorno contábil lançado.'
                          : rp.lancado
                            ? <> · <b className="text-amber-700">estorno contábil pendente</b> (veja a conciliação).</>
                            : ' · o estorno contábil entra junto com o lançamento do recebimento.'}
                    </p>
                  )}
                </div>
              );
            })()}
          </Card>

          {/* Pagamentos */}
          <Card
            titulo={`Pagamentos e transações (${d.pagamentos.length} tentativa${d.pagamentos.length === 1 ? '' : 's'})`}
            icon={CreditCard}
          >
            {d.pagamentos.length === 0 ? (
              <p className="text-sm text-slate-400">O cliente ainda não iniciou nenhum pagamento.</p>
            ) : (
              <div className="space-y-4">
                {[...d.pagamentos].reverse().map((pg) => (
                  <PagamentoCard key={pg.id} pg={pg} indice={d.pagamentos.indexOf(pg) + 1} />
                ))}
              </div>
            )}
          </Card>

          {/* Linha do tempo */}
          <Card titulo="Linha do tempo" icon={History}>
            <ol className="relative border-l border-slate-200 ml-2 space-y-4">
              {linhaDoTempo.map((it, i) => (
                <li key={i} className="ml-4">
                  <span className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${ORIGEM_COR[it.origem]}`} />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-medium text-slate-700">{it.titulo}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{ORIGEM_LABEL[it.origem]}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{dh(it.em)}</p>
                  {it.detalhe && <p className="text-xs text-slate-500 mt-0.5 break-words">{it.detalhe}</p>}
                </li>
              ))}
            </ol>
          </Card>

          {/* Eventos do webhook */}
          <Card
            titulo={`Eventos recebidos dos gateways (${d.eventos.length})`}
            icon={Webhook}
            extra={
              <Link
                href={gateways.length === 1 && gateways[0] === 'pagarme' ? '/administrator/financeiro/integracao?gateway=pagarme' : '/administrator/financeiro/integracao'}
                className="text-xs font-semibold text-[#0B3D91] hover:underline"
              >
                Fila de eventos
              </Link>
            }
          >
            {d.eventos.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum evento de webhook (Asaas ou Stone/Pagar.me) para as cobranças deste pedido.</p>
            ) : (
              <ul className="space-y-2">
                {d.eventos.map((e) => (
                  <li key={e.id} className="rounded-lg border border-slate-100 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${GATEWAY_INFO[e.gateway].cls}`}>{GATEWAY_INFO[e.gateway].label}</span>
                        <span className="font-mono text-xs font-semibold text-[#0B2447]">{e.evento}</span>
                      </span>
                      <Badge cls={EVENTO_STATUS[e.status].cls}>{EVENTO_STATUS[e.status].label}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-[11px] text-slate-500">
                      <span>Criado no {GATEWAY_INFO[e.gateway].label} {dh(e.criado_gateway_em)}</span>
                      <span>Recebido {dh(e.recebido_em)}</span>
                      <span>Processado {dh(e.processado_em)}</span>
                      <span>{e.tentativas} tentativa(s)</span>
                      <span className="font-mono">{e.recurso_id}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5 break-all">{e.id}</p>
                    {e.erro && <p className="mt-1 text-xs text-red-600">{e.erro}</p>}
                    <div className="mt-1.5"><Json valor={e.payload} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Coluna lateral */}
        <div className="space-y-6">
          <Card titulo="Cliente" icon={User}>
            <Pessoa u={d.cliente} papel="Cliente" />
            {pagamentoPago?.pagamento_tomador && pagamentoPago.pagamento_tomador.tipo !== 'proprio' && (
              <div className="mt-4 pt-3 border-t border-slate-100">
                <Campo label={`Pago em nome de · ${TOMADOR_LABEL[pagamentoPago.pagamento_tomador.tipo]}`}>
                  {pagamentoPago.pagamento_tomador.nome} · {formatarDocumento(pagamentoPago.pagamento_tomador.documento)}
                </Campo>
              </div>
            )}
            {d.clienteAsaas.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                {d.clienteAsaas.map((c) => (
                  <Campo key={c.ambiente} label={`Cliente no Asaas (${c.ambiente === 'sandbox' ? 'sandbox' : 'produção'})`}>
                    <CopiarValor valor={c.asaas_customer_id} />
                  </Campo>
                ))}
              </div>
            )}
            {clientesPagarme.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                {clientesPagarme.map((pg) => (
                  <Campo key={`${pg.ambiente}:${pg.gateway_customer_id}`} label={`Cliente na Stone/Pagar.me (${pg.ambiente === 'sandbox' ? 'sandbox' : 'produção'})`}>
                    <CopiarValor valor={pg.gateway_customer_id!} />
                  </Campo>
                ))}
              </div>
            )}
          </Card>

          <Card titulo="Gestor (dono da embarcação)" icon={Anchor}>
            <Pessoa u={d.gestor} papel="Gestor" />
            {d.repasse && (
              <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
                <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 block mb-0.5">Dados de recebimento</span>
                {d.repasse.recebimento
                  ? <>{resumoDestino(d.repasse.recebimento)}<br />Titular: {d.repasse.recebimento.titular_nome}</>
                  : <b className="text-amber-700">Ainda não informou</b>}
              </p>
            )}
          </Card>

          <Card titulo="Reserva" icon={CalendarDays}>
            {!r ? (
              <p className="text-sm text-slate-400">Reserva não encontrada.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  {r.tipo === 'embarcacao' ? <Ship className="w-4 h-4 text-slate-400 mt-0.5" /> : <MapPin className="w-4 h-4 text-slate-400 mt-0.5" />}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-700">{r.roteiro?.nome ?? r.item_nome}</p>
                    <p className="text-[11px] text-slate-400">
                      {r.tipo === 'embarcacao' ? 'Reserva de embarcação' : 'Reserva de roteiro'}{localidade ? ` · ${localidade}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-3 mt-1">
                      <Link href={`/administrator/reservas/${r.id}`} className="text-xs font-semibold text-[#0B3D91] hover:underline">Reserva completa e comunicações</Link>
                      {r.roteiro_id && (
                        <Link href={`/administrator/roteiros/${r.roteiro_id}/editar`} className="text-xs font-semibold text-[#0B3D91] hover:underline">Roteiro no admin</Link>
                      )}
                      {r.embarcacao_id && (
                        <Link href={`/administrator/embarcacoes/${r.embarcacao_id}/editar`} className="text-xs font-semibold text-[#0B3D91] hover:underline">Embarcação no admin</Link>
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Status"><Badge cls={RESERVA_STATUS[r.status].cls}>{RESERVA_STATUS[r.status].label}</Badge></Campo>
                  <Campo label="Modalidade">{MODALIDADE_LABEL[r.modalidade_preco] ?? r.modalidade_preco}</Campo>
                  <Campo label={r.data_fim_reserva ? 'Período' : 'Data do passeio'}>
                    {formatarDataCurta(r.data_reserva)}{r.data_fim_reserva && r.data_fim_reserva !== r.data_reserva ? ` → ${formatarDataCurta(r.data_fim_reserva)}` : ''}
                  </Campo>
                  <Campo label="Pessoas"><span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-slate-400" />{r.quantidade_pessoas}</span></Campo>
                  {r.quantidade_diarias != null && <Campo label="Diárias">{r.quantidade_diarias}</Campo>}
                  {r.flexibilidade ? <Campo label="Flexibilidade">± {r.flexibilidade} dia(s)</Campo> : null}
                  {r.roteiro?.duracao_horas != null && <Campo label="Duração">{r.roteiro.duracao_horas}h</Campo>}
                  {r.embarcacao && <Campo label="Embarcação">{r.embarcacao.nome}</Campo>}
                  <Campo label="Solicitada em">{dh(r.solicitado_em)}</Campo>
                  <Campo label="Aceita em">{dh(r.aceita_em)}</Campo>
                  {r.cancelada_em && <Campo label="Cancelada em">{dh(r.cancelada_em)}</Campo>}
                  {r.expirada_em && <Campo label="Expirada em">{dh(r.expirada_em)}</Campo>}
                  <Campo label="ID da reserva"><CopiarValor valor={r.id} curto /></Campo>
                </div>
                {r.reserva_adicional.length > 0 && (
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5"><ShoppingCart className="w-3.5 h-3.5" /> Adicionais</p>
                    {r.reserva_adicional.map((a) => (
                      <div key={a.id} className="flex justify-between text-xs text-slate-600">
                        <span>{a.descricao} <span className="text-slate-400 uppercase text-[10px]">{a.tipo}</span></span>
                        <span>{brl(a.valor)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {r.reserva_atendente.length > 0 && (
                  <Campo label="Atendentes">
                    {r.reserva_atendente
                      .map((a) => a.equipe_membro)
                      .filter((m): m is NonNullable<typeof m> => !!m)
                      .map((m) => `${m.is_gestor ? 'Gestor' : m.nome_completo}${m.telefone ? ` (${formatarTelefone(m.telefone)})` : ''}`)
                      .join(', ')}
                  </Campo>
                )}
                {r.observacao_gestor && <Campo label="Observação do gestor ao cliente">{r.observacao_gestor}</Campo>}
                {d.avulsasVinculadas.length > 0 && (
                  <div className="rounded-lg bg-sky-50/60 border border-sky-100 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-sky-800 mb-1.5"><HandCoins className="w-3.5 h-3.5" /> Cobranças avulsas ({d.avulsasVinculadas.length})</p>
                    {d.avulsasVinculadas.map((a) => (
                      <Link key={a.id} href={`/administrator/pedidos/${a.id}`} className="flex justify-between gap-2 text-xs text-slate-600 hover:text-[#0B3D91] py-0.5">
                        <span className="min-w-0 truncate">#{a.numero} · {a.titulo}</span>
                        <span className="shrink-0">{brl(a.valor_total)} · {PEDIDO_STATUS[a.status as keyof typeof PEDIDO_STATUS]?.label ?? a.status}</span>
                      </Link>
                    ))}
                  </div>
                )}
                {!d.avulso && d.aceites.map((a) => (
                  <Link key={a.id} href={`/administrator/termos/aceites/${a.id}`}
                    className="flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-800 hover:bg-emerald-50">
                    <ShieldCheck className="w-4 h-4" /> Termo da reserva aceito (v{a.termo_versao}) em {dh(a.aceito_em)} · ver evidências
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {!d.avulso && <Card titulo="Descontos e cupom" icon={TicketPercent}>
            {d.descontos.length === 0 ? (
              <p className="text-sm text-slate-400">Sem desconto.</p>
            ) : (
              <div className="space-y-3">
                {d.descontos.map((ds) => (
                  <div key={ds.id} className="rounded-lg border border-slate-100 px-3 py-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-slate-700">
                        {ds.tipo === 'cupom' ? `Cupom ${ds.cupom_codigo}` : ds.tipo === 'manual' ? 'Desconto manual' : 'Promocional'}
                      </span>
                      <span className="text-emerald-600">−{brl(ds.valor)}</span>
                    </div>
                    {ds.descricao && <p className="text-[11px] text-slate-400 mt-0.5">{ds.descricao}</p>}
                    {ds.percentual != null && <p className="text-[11px] text-slate-400">{Number(ds.percentual)}%</p>}
                  </div>
                ))}
                {d.cupom && (
                  <div className="text-xs text-slate-500 space-y-1">
                    <p className="flex items-center gap-1"><Percent className="w-3 h-3" /> Cupom cadastrado: {d.cupom.tipo_desconto === 'percentual' ? `${d.cupom.valor}%` : brl(d.cupom.valor)} · {d.cupom.ativo ? 'ativo' : 'inativo'}</p>
                    {d.cupomUso && <p>Uso registrado em {dh(d.cupomUso.criado_em)} ({brl(d.cupomUso.valor_desconto)} na solicitação)</p>}
                    <Link href={`/administrator/cupons/${d.cupom.id}/editar`} className="font-semibold text-[#0B3D91] hover:underline">Abrir cupom</Link>
                  </div>
                )}
                <p className="text-[11px] text-slate-400">O desconto sai só da taxa de serviço (limitado a ela).</p>
              </div>
            )}
          </Card>}

          <Card titulo={`Anotações internas (${anotacoes.length})`} icon={StickyNote}>
            {anotacoes.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhuma anotação. Use o botão “Anotação” no topo.</p>
            ) : (
              <ul className="space-y-2">
                {anotacoes.map((a) => (
                  <li key={a.id} className="rounded-lg bg-amber-50/60 border border-amber-100 px-3 py-2">
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{a.motivo}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{a.admin?.name ?? 'Admin'} · {dh(a.criado_em)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card titulo={`Auditoria (${d.auditoria.length})`} icon={ShieldCheck}>
            {d.auditoria.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhuma ação manual do admin neste pedido.</p>
            ) : (
              <ul className="space-y-2">
                {[...d.auditoria].reverse().map((a) => (
                  <li key={a.id} className="rounded-lg border border-slate-100 px-3 py-2">
                    <p className="text-sm font-medium text-slate-700">{ACAO_LABEL[a.acao] ?? a.acao}</p>
                    <p className="text-[11px] text-slate-400">{a.admin?.name ?? 'Admin'} ({a.admin?.email ?? '—'}) · {dh(a.criado_em)}</p>
                    {a.motivo && a.acao !== 'pedido.anotacao' && <p className="text-xs text-slate-500 mt-1">Motivo: {a.motivo}</p>}
                    {(a.antes != null || a.depois != null) && (
                      <div className="mt-1.5"><Json valor={{ antes: a.antes, depois: a.depois }} titulo="Antes / depois" /></div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
