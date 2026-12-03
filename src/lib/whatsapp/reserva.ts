import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import type { ComunicacaoPapel } from '@/types/supabase';
import { enviarTemplateWhatsapp, ERRO_WHATSAPP_SEM_PROVEDOR, whatsappConfigurado } from './cliente';
import { paraNumeroWhatsapp } from './telefone';
import {
  avaliacaoPasseioCliente,
  pagamentoConfirmadoGestor,
  reservaAceitaCliente,
  reservaSolicitadaGestor,
  respostaReservaCliente,
  type DadosReservaWhatsapp,
} from './templates';
import type { ComponenteTemplate } from './cliente';

/**
 * WhatsApp da solicitação e da resposta da reserva (SPEC §110.8). Ligado por
 * `WHATSAPP_RESERVAS_ATIVO=true` (só depois dos templates aprovados na Meta). Chamado em `after()`
 * junto dos e-mails: nunca lança, e falha só fica registrada.
 *
 * Cada envio vira um item `canal='whatsapp'` em `reserva_comunicacao`, com chave única
 * 'whatsapp:<tipo>:<reserva>:<papel>'. Rodar de novo não repete o envio (tentativa única).
 */

const ativo = () => process.env.WHATSAPP_RESERVAS_ATIVO === 'true';

type Mensagem = { template: string; idioma: string; componentes: ComponenteTemplate[] };

type Carregada = { dados: DadosReservaWhatsapp; ownerId: string; clienteId: string; telCliente: string | null; telGestor: string | null; gestorSemVerificacao: boolean };

async function carregar(reservaId: string): Promise<Carregada | null> {
  const { data } = await supabaseAdmin
    .from('reserva')
    .select(
      `id, owner_id, cliente_id, item_nome, data_reserva, data_fim_reserva, quantidade_pessoas,
       roteiro ( nome ), cliente:users!reserva_cliente_id_fkey ( name, phone, idioma )`,
    )
    .eq('id', reservaId)
    .maybeSingle();
  const r = data as unknown as {
    id: string; owner_id: string; cliente_id: string; item_nome: string; data_reserva: string;
    data_fim_reserva: string | null; quantidade_pessoas: number;
    roteiro: { nome: string } | null; cliente: { name: string | null; phone: string | null; idioma: string | null } | null;
  } | null;
  if (!r) return null;
  const { data: gestor } = await supabaseAdmin.from('users').select('name, phone, phone_verificado').eq('id', r.owner_id).maybeSingle();
  // O gestor só recebe WhatsApp no celular confirmado por código (SPEC §113).
  const gestorSemVerificacao = whatsappConfigurado() && !!gestor?.phone && gestor.phone !== gestor.phone_verificado;
  return {
    ownerId: r.owner_id,
    clienteId: r.cliente_id,
    telCliente: r.cliente?.phone ?? null,
    telGestor: gestorSemVerificacao ? null : (gestor?.phone ?? null),
    gestorSemVerificacao,
    dados: {
      reservaId: r.id,
      passeio: r.roteiro?.nome ?? r.item_nome,
      dataReserva: r.data_reserva,
      dataFimReserva: r.data_fim_reserva,
      pessoas: r.quantidade_pessoas,
      cliente: { nome: r.cliente?.name?.trim() || 'Cliente', idioma: r.cliente?.idioma ?? null },
      gestor: { nome: gestor?.name?.trim() || 'Proprietário' },
    },
  };
}

async function enviar(reservaId: string, papel: ComunicacaoPapel, tipo: string, telefone: string | null, msg: Mensagem, semVerificacao = false) {
  const chave = `whatsapp:${tipo}:${reservaId}:${papel}`;
  const semNumero = !paraNumeroWhatsapp(telefone);
  const { data: item, error } = await supabaseAdmin
    .from('reserva_comunicacao')
    .insert({
      reserva_id: reservaId,
      tipo,
      papel,
      canal: 'whatsapp',
      status: semNumero ? 'dispensado' : 'agendado',
      erro: semNumero ? (semVerificacao ? 'celular_nao_verificado' : 'sem_contato') : null,
      destino: telefone,
      assunto: msg.template,
      chave,
    })
    .select('id')
    .maybeSingle();
  if (error) {
    if (error.code !== '23505') console.error('[whatsapp/reserva] registrar', reservaId, tipo, error.message);
    return; // 23505: já enviado
  }
  if (!item || semNumero) return;

  const r = await enviarTemplateWhatsapp({ telefone: telefone!, template: msg.template, idioma: msg.idioma, componentes: msg.componentes });
  await supabaseAdmin.from('reserva_comunicacao').update({
    status: r.ok ? 'enviado' : 'falhou',
    provedor_id: r.ok ? (r.messageId ?? r.ticketId) : null,
    erro: r.ok ? null : r.error === 'no_provider' ? ERRO_WHATSAPP_SEM_PROVEDOR : r.error,
    tentativas: 1,
    enviado_em: r.ok ? new Date().toISOString() : null,
  }).eq('id', item.id);
  if (!r.ok) console.error('[whatsapp/reserva] envio', reservaId, tipo, r.error);
}

async function protegido(nome: string, reservaId: string, fn: () => Promise<void>) {
  if (!ativo()) return;
  try {
    await fn();
  } catch (err) {
    console.error(`[whatsapp/reserva] ${nome}`, reservaId, err instanceof Error ? err.message : err);
  }
}

/** Gestor: "<cliente> solicitou <passeio> — aceite ou recuse no painel". */
export function whatsappSolicitacaoGestor(reservaId: string) {
  return protegido('solicitacao', reservaId, async () => {
    const c = await carregar(reservaId);
    if (!c || c.ownerId === c.clienteId) return; // gestor solicitando o próprio item
    await enviar(reservaId, 'gestor', 'reserva_solicitada', c.telGestor, reservaSolicitadaGestor(c.dados), c.gestorSemVerificacao);
  });
}

/** Cliente: reserva aceita, pague até <prazo> (cobrança online ligada). */
export function whatsappReservaAceitaPagamento(reservaId: string, valorTotal: number, expiraEm: string) {
  return protegido('aceita', reservaId, async () => {
    const c = await carregar(reservaId);
    if (!c) return;
    await enviar(reservaId, 'cliente', 'aguardando_pagamento', c.telCliente, reservaAceitaCliente(c.dados, valorTotal, expiraEm));
  });
}

/** Cliente: reserva confirmada (aceite sem cobrança online) ou recusada pelo gestor. */
export function whatsappRespostaReserva(reservaId: string, resposta: 'confirmada' | 'recusada') {
  return protegido(resposta, reservaId, async () => {
    const c = await carregar(reservaId);
    if (!c) return;
    const tipo = resposta === 'confirmada' ? 'reserva_confirmada' : 'reserva_recusada';
    await enviar(reservaId, 'cliente', tipo, c.telCliente, respostaReservaCliente(resposta, c.dados));
  });
}

/** Gestor: "<cliente> pagou a reserva de <passeio>" — pagamento confirmado pelo webhook (SPEC §112). */
export function whatsappPagamentoConfirmadoGestor(reservaId: string, valorGestor: number) {
  return protegido('pagamento_confirmado', reservaId, async () => {
    const c = await carregar(reservaId);
    if (!c || c.ownerId === c.clienteId) return;
    await enviar(reservaId, 'gestor', 'pagamento_aprovado', c.telGestor, pagamentoConfirmadoGestor(c.dados, valorGestor), c.gestorSemVerificacao);
  });
}

/** Cliente: convite para avaliar o passeio concluído (SPEC §112). Tentativa única por reserva. */
export function whatsappAvaliacaoPasseio(reservaId: string) {
  return protegido('avaliacao', reservaId, async () => {
    const c = await carregar(reservaId);
    if (!c || c.ownerId === c.clienteId) return;
    await enviar(reservaId, 'cliente', 'reserva_concluida', c.telCliente, avaliacaoPasseioCliente(c.dados));
  });
}
