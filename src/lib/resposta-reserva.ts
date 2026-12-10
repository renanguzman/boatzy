import 'server-only';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getDatasReservadasEmbarcacao, haConflitoReservaRoteiro } from '@/lib/reservas';
import { getAtendenteOptions, resolveEmbarcacaoIdDaReserva } from '@/lib/equipe';
import { getTaxaEfetiva } from '@/lib/taxas';
import { getDescontoPixPercentual, getFinanceiroConfig } from '@/lib/financeiro/config';
import { calcularExpiracao } from '@/lib/pagamentos/pedidos';
import { emailPagamentoPendente } from '@/lib/pagamentos/emails';
import { emailReservaRecusada } from '@/lib/emails/reserva-recusada';
import { emailReservaConfirmada } from '@/lib/emails/reserva-cliente';
import { registrarRecadoReservaNoChat } from '@/lib/chat-recado-reserva';
import { whatsappReservaAceitaPagamento, whatsappRespostaReserva } from '@/lib/whatsapp/reserva';
import { calcularValoresPedido, descontoPixDoPedido, multiplicadorDaReserva, VALOR_MINIMO_COBRANCA } from '@/lib/pagamentos/valores';
import type { ReservaModalidadePreco } from '@/types/supabase';

/**
 * Resposta a uma solicitação de reserva (aceitar/recusar) e definição de atendentes — núcleo
 * compartilhado entre o gestor (`/painel/agendamentos`) e a equipe (`/painel/atendimentos`,
 * SPEC §122). NÃO é um módulo de server actions: quem chama já autenticou e resolveu o `ator`
 * (as actions do gestor e da equipe). Nunca exportar estas funções de um arquivo `'use server'`.
 */

export type ActionResult = { ok: boolean; error?: string };

/** Quem está respondendo: o próprio gestor ou um membro da equipe dele. */
export type AtorResposta = {
  /** Conta logada que fez a ação. */
  userId: string;
  /** Gestor dono da reserva (`reserva.owner_id`). */
  ownerId: string;
  /** Ficha do membro em `equipe_membro` — null quando é o próprio gestor. */
  membroId: string | null;
  /** Nome congelado em `reserva.respondido_por_nome`. */
  nome: string;
};

export const CONFLITO_MSG =
  'Não é possível confirmar: já existe outra reserva confirmada (ou aguardando pagamento) para esta data.';

/**
 * Corrida com outra confirmação simultânea: as restrições EXCLUDE
 * `reserva_*_periodo_ocupado_excl` (migration 20261017, intervalo inteiro —
 * 23P01) substituíram os índices únicos por data (23505).
 */
function ehConflitoDeData(code: string | undefined): boolean {
  return code === '23P01' || code === '23505';
}

/** Converte o valor digitado ("1.234,56" ou "1234.56") em número; null se inválido. */
function paraNumero(v: string | undefined): number | null {
  if (!v || !v.trim()) return null;
  const limpo = v.trim().replace(/\s/g, '');
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : null;
}

/** Colunas de auditoria gravadas junto com a resposta (SPEC §122). */
function colunasRespondidoPor(ator: AtorResposta) {
  return {
    respondido_por: ator.userId,
    respondido_por_membro_id: ator.membroId,
    respondido_por_nome: ator.nome,
  };
}

function revalidarTelas(reservaId: string) {
  revalidatePath('/painel/agendamentos');
  revalidatePath(`/painel/agendamentos/${reservaId}`);
  revalidatePath('/painel/atendimentos');
  revalidatePath(`/painel/atendimentos/${reservaId}`);
}

export type ReservaParaChecagem = {
  tipo: 'roteiro' | 'embarcacao';
  roteiro_id: string | null;
  embarcacao_id: string | null;
  data_reserva: string;
  data_fim_reserva: string | null;
  modalidade_preco: 'roteiro' | 'diaria' | 'pessoa';
  quantidade_pessoas: number;
  roteiro: {
    embarcacao_id: string | null;
  } | null;
};

/**
 * Regrava os atendentes (equipe / próprio gestor) de uma reserva, validando
 * que cada id é uma opção legítima para a embarcação da reserva.
 */
export async function definirAtendentesInterno(
  ownerId: string,
  reserva: ReservaParaChecagem & { id: string },
  atendenteIds: string[],
): Promise<ActionResult> {
  const embarcacaoId = resolveEmbarcacaoIdDaReserva(reserva);
  const opcoes = await getAtendenteOptions(ownerId, embarcacaoId);
  const permitidos = new Set(opcoes.map((o) => o.id));

  const ids = [...new Set(atendenteIds)].filter((id) => permitidos.has(id));

  if (ids.length === 0) {
    return { ok: false, error: 'Selecione ao menos uma pessoa para atender a reserva.' };
  }

  await supabaseAdmin.from('reserva_atendente').delete().eq('reserva_id', reserva.id);

  const { error } = await supabaseAdmin
    .from('reserva_atendente')
    .insert(ids.map((equipe_membro_id) => ({ reserva_id: reserva.id, equipe_membro_id })));

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

type ReservaParaPedido = {
  id: string;
  status: string;
  cliente_id: string;
  item_nome: string;
  data_reserva: string;
  modalidade_preco: ReservaModalidadePreco;
  quantidade_diarias: number | null;
  quantidade_pessoas: number;
  preco_base: number | null;
  total_adicionais: number;
  taxa_percent: number | null;
  taxa_servico: number | null;
  desconto_valor: number;
  total_estimado: number | null;
  cupom_id: string | null;
  cupom_codigo: string | null;
  observacao_gestor: string | null;
};

/**
 * Aceite com pagamento: calcula os valores (com o preço informado pelo gestor
 * se era "a combinar"), coloca a reserva em `aguardando_pagamento` (segura a
 * data), gera o pedido (+ desconto do cupom) e avisa o cliente. A comissão usa
 * a taxa congelada na SOLICITAÇÃO (`reserva.taxa_percent`, decisão D7); o
 * cupom fica limitado à comissão. Se o pedido falhar, a reserva volta ao que era.
 */
async function aceitarComPagamento(params: {
  reservaId: string;
  ator: AtorResposta;
  observacao?: string;
  precoUnitario?: string;
  horasPrazo: number;
}): Promise<ActionResult> {
  const { ator } = params;
  const { data } = await supabaseAdmin
    .from('reserva')
    .select(
      `id, status, cliente_id, item_nome, data_reserva, modalidade_preco, quantidade_diarias, quantidade_pessoas,
       preco_base, total_adicionais, taxa_percent, taxa_servico, desconto_valor, total_estimado,
       cupom_id, cupom_codigo, observacao_gestor`,
    )
    .eq('id', params.reservaId)
    .eq('owner_id', ator.ownerId)
    .single();
  const r = data as unknown as ReservaParaPedido | null;
  if (!r) return { ok: false, error: 'Reserva não encontrada ou sem permissão.' };
  if (r.status !== 'pendente') return { ok: false, error: 'Esta reserva não está mais pendente.' };

  const precoUnitario = r.preco_base != null ? Number(r.preco_base) : paraNumero(params.precoUnitario);
  if (precoUnitario == null || precoUnitario <= 0) {
    return { ok: false, error: 'Informe o valor do passeio para enviar a cobrança ao cliente.' };
  }

  // Reservas anteriores a 30/09/2026 com preço "a combinar" não guardavam a taxa.
  const taxaPercent = r.taxa_percent != null ? Number(r.taxa_percent) : await getTaxaEfetiva(ator.ownerId);
  const valores = calcularValoresPedido({
    precoUnitario,
    multiplicador: multiplicadorDaReserva(r),
    totalAdicionais: Number(r.total_adicionais),
    taxaPercent,
    descontoCupom: Number(r.desconto_valor),
  });
  if (valores.valorTotal < VALOR_MINIMO_COBRANCA) {
    return { ok: false, error: `O total precisa ser de pelo menos R$ ${VALOR_MINIMO_COBRANCA},00 para pagamento online.` };
  }

  const agora = new Date();
  const expiraEm = calcularExpiracao(agora, params.horasPrazo, r.data_reserva);
  if (expiraEm <= agora) return { ok: false, error: 'A data desta reserva já passou.' };

  const observacao = params.observacao?.trim() ? params.observacao.trim() : null;

  // 1) Reserva → aguardando_pagamento (o índice único parcial segura a data).
  const { data: aceita, error: erroReserva } = await supabaseAdmin
    .from('reserva')
    .update({
      status: 'aguardando_pagamento',
      pagamento_exigido: true,
      aceita_em: agora.toISOString(),
      respondido_em: agora.toISOString(),
      ...colunasRespondidoPor(ator),
      observacao_gestor: observacao,
      preco_base: precoUnitario,
      taxa_percent: taxaPercent,
      taxa_servico: valores.valorComissao,
      desconto_valor: valores.valorDesconto,
      total_estimado: valores.valorTotal,
    })
    .eq('id', r.id)
    .eq('status', 'pendente')
    .select('id')
    .maybeSingle();
  if (erroReserva) {
    if (ehConflitoDeData(erroReserva.code)) return { ok: false, error: CONFLITO_MSG };
    return { ok: false, error: erroReserva.message };
  }
  if (!aceita) return { ok: false, error: 'Esta reserva não está mais pendente.' };

  // 2) Pedido (+ desconto do cupom).
  const { data: pedido, error: erroPedido } = await supabaseAdmin
    .from('pedido')
    .insert({
      reserva_id: r.id,
      cliente_id: r.cliente_id,
      gestor_id: ator.ownerId,
      valor_itens: valores.valorItens,
      comissao_percentual: taxaPercent,
      valor_comissao: valores.valorComissao,
      valor_desconto: valores.valorDesconto,
      valor_total: valores.valorTotal,
      expira_em: expiraEm.toISOString(),
    })
    .select('id, numero')
    .single();

  if (!erroPedido && pedido && r.cupom_id && valores.valorDesconto > 0) {
    const { error: erroDesconto } = await supabaseAdmin.from('pedido_desconto').insert({
      pedido_id: pedido.id,
      tipo: 'cupom',
      cupom_id: r.cupom_id,
      cupom_codigo: r.cupom_codigo ?? '',
      descricao: 'Cupom aplicado na solicitação',
      valor: valores.valorDesconto,
    });
    if (erroDesconto) console.error('[agendamentos] falha ao registrar desconto do pedido', pedido.id, erroDesconto.message);
  }

  if (erroPedido || !pedido) {
    console.error('[agendamentos] falha ao gerar pedido — revertendo aceite', r.id, erroPedido?.message);
    await supabaseAdmin
      .from('reserva')
      .update({
        status: 'pendente',
        pagamento_exigido: false,
        aceita_em: null,
        respondido_em: null,
        respondido_por: null,
        respondido_por_membro_id: null,
        respondido_por_nome: null,
        observacao_gestor: r.observacao_gestor,
        preco_base: r.preco_base,
        taxa_percent: r.taxa_percent,
        taxa_servico: r.taxa_servico,
        desconto_valor: r.desconto_valor,
        total_estimado: r.total_estimado,
      })
      .eq('id', r.id);
    return { ok: false, error: 'Não foi possível gerar o pedido. Tente novamente.' };
  }

  // 3) Recado também no chat do gestor com o cliente (SPEC §89).
  await registrarRecadoReservaNoChat({ reservaId: r.id, gestorId: ator.ownerId, texto: observacao, resposta: 'aceita' });

  // 4) Avisa o cliente (falha no e-mail não desfaz o aceite).
  const { data: cliente } = await supabaseAdmin.from('users').select('name, email').eq('id', r.cliente_id).single();
  await emailPagamentoPendente({
    para: cliente?.email ?? '',
    nome: cliente?.name ?? '',
    reservaId: r.id,
    pedidoNumero: pedido.numero,
    itemNome: r.item_nome,
    dataReserva: r.data_reserva,
    valorTotal: valores.valorTotal,
    expiraEm: expiraEm.toISOString(),
    // Desconto no Pix vigente (SPEC §124): o e-mail já mostra a vantagem.
    ofertaPix: descontoPixDoPedido(
      { tipo: 'reserva', valor_total: valores.valorTotal, valor_comissao: valores.valorComissao, valor_desconto: valores.valorDesconto },
      await getDescontoPixPercentual(),
    ),
  });
  // WhatsApp "aceita — pague até…" (SPEC §110.8), depois da resposta.
  after(() => whatsappReservaAceitaPagamento(r.id, valores.valorTotal, expiraEm.toISOString()));
  if (ator.membroId) after(() => avisarGestorRespostaEquipe(r.id, ator, 'aceita'));

  revalidarTelas(r.id);
  revalidatePath('/minhas-reservas');
  return { ok: true };
}

/**
 * Aceita (`confirmada`) ou recusa uma solicitação pendente em nome do `ator`. A posse
 * (`reserva.owner_id = ator.ownerId`) é conferida aqui; a permissão do ator sobre aquele
 * gestor é responsabilidade de quem chama.
 */
export async function responderReservaComo(
  ator: AtorResposta,
  reservaId: string,
  status: 'confirmada' | 'recusada',
  observacao?: string,
  atendenteIds?: string[],
  precoUnitario?: string,
): Promise<ActionResult> {
  // Garante posse: a reserva deve pertencer a um roteiro/embarcação do gestor.
  // roteiro ( embarcacao_id ) traz o vínculo ATUAL do roteiro — não usar
  // reserva.embarcacao_id isoladamente aqui, pois ele é um snapshot do
  // momento da solicitação e pode estar desatualizado se o gestor trocou a
  // embarcação vinculada do roteiro depois (EditarRoteiroForm permite).
  const { data: reserva } = await supabaseAdmin
    .from('reserva')
    .select(`
      id, owner_id, status, tipo, roteiro_id, embarcacao_id, data_reserva,
      data_fim_reserva, modalidade_preco, quantidade_pessoas,
      roteiro ( embarcacao_id )
    `)
    .eq('id', reservaId)
    .eq('owner_id', ator.ownerId)
    .single();

  if (!reserva) return { ok: false, error: 'Reserva não encontrada ou sem permissão.' };

  const r = reserva as unknown as ReservaParaChecagem & { id: string; status: string };
  if (r.status !== 'pendente') return { ok: false, error: 'Esta reserva não está mais pendente.' };

  // Ao CONFIRMAR: a embarcação (ou o roteiro, sempre) não pode já ter outra
  // reserva confirmada na mesma data (ou intervalo, no modelo Por Diária) —
  // a própria reserva ainda está pendente neste momento, então nunca conta
  // contra si mesma.
  if (status === 'confirmada') {
    const haConflito =
      r.tipo === 'embarcacao'
        ? (await getDatasReservadasEmbarcacao(r.embarcacao_id!)).includes(r.data_reserva)
        : await haConflitoReservaRoteiro({
            roteiroId: r.roteiro_id!,
            embarcacaoId: r.roteiro?.embarcacao_id ?? null,
            dataReserva: r.data_reserva,
            dataFimReserva: r.data_fim_reserva,
          });
    if (haConflito) {
      return { ok: false, error: CONFLITO_MSG };
    }

    // Atendentes são obrigatórios na confirmação.
    const resAtendentes = await definirAtendentesInterno(ator.ownerId, r, atendenteIds ?? []);
    if (!resAtendentes.ok) return resAtendentes;
  }

  // Com a cobrança ligada (Admin → Financeiro → Configurações), o aceite gera o
  // pedido e a reserva fica aguardando o pagamento do cliente (SPEC §34.11).
  if (status === 'confirmada') {
    let exigirPagamento = false;
    let horasPrazo = 24;
    try {
      const cfg = await getFinanceiroConfig();
      exigirPagamento = cfg.exigir_pagamento;
      horasPrazo = cfg.horas_prazo_pagamento;
    } catch (err) {
      console.error('[agendamentos] financeiro_config indisponível — aceite sem cobrança', err);
    }
    if (exigirPagamento) {
      return aceitarComPagamento({ reservaId, ator, observacao, precoUnitario, horasPrazo });
    }
  }

  const { data: respondida, error } = await supabaseAdmin
    .from('reserva')
    .update({
      status,
      observacao_gestor: observacao?.trim() ? observacao.trim() : null,
      respondido_em: new Date().toISOString(),
      ...colunasRespondidoPor(ator),
    })
    .eq('id', reservaId)
    .eq('status', 'pendente')
    .select('id')
    .maybeSingle();

  if (!error && !respondida) return { ok: false, error: 'Esta reserva não está mais pendente.' };

  if (error) {
    // Corrida com outra confirmação simultânea — a checagem acima cobre o
    // caso não concorrente; a restrição do banco é a rede de segurança.
    if (ehConflitoDeData(error.code)) return { ok: false, error: CONFLITO_MSG };
    return { ok: false, error: error.message };
  }

  // Recado também no chat do gestor com o cliente (SPEC §89).
  await registrarRecadoReservaNoChat({
    reservaId, gestorId: ator.ownerId, texto: observacao, resposta: status === 'confirmada' ? 'aceita' : 'recusada',
  });

  // Recusa: aviso gentil ao cliente por e-mail (depois da resposta).
  if (status === 'recusada') {
    const observacaoCliente = observacao?.trim() ? observacao.trim() : null;
    after(() => avisarClienteRecusa(reservaId, observacaoCliente));
    after(() => whatsappRespostaReserva(reservaId, 'recusada'));
  }
  // Confirmação sem cobrança online: avisa o cliente (o in-app vem do trigger, SPEC §64).
  if (status === 'confirmada') {
    after(() => emailReservaConfirmada(reservaId));
    after(() => whatsappRespostaReserva(reservaId, 'confirmada'));
  }
  // Resposta dada pela equipe: o gestor fica sabendo no sino do painel (SPEC §122).
  if (ator.membroId) {
    after(() => avisarGestorRespostaEquipe(reservaId, ator, status === 'confirmada' ? 'confirmada' : 'recusada'));
  }

  revalidarTelas(reservaId);
  return { ok: true };
}

/** E-mail ao cliente da reserva recusada (falha só é logada). */
async function avisarClienteRecusa(reservaId: string, observacao: string | null): Promise<void> {
  const { data } = await supabaseAdmin
    .from('reserva')
    .select('item_nome, roteiro_id, data_reserva, data_fim_reserva, roteiro ( nome ), cliente:users!reserva_cliente_id_fkey ( name, email )')
    .eq('id', reservaId)
    .maybeSingle();
  if (!data) return;
  const r = data as unknown as {
    item_nome: string; roteiro_id: string | null; data_reserva: string; data_fim_reserva: string | null;
    roteiro: { nome: string } | null; cliente: { name: string | null; email: string | null } | null;
  };
  await emailReservaRecusada({
    reservaId,
    para: r.cliente?.email,
    nome: r.cliente?.name ?? '',
    itemNome: r.roteiro?.nome ?? r.item_nome,
    roteiroId: r.roteiro_id,
    dataReserva: r.data_reserva,
    dataFimReserva: r.data_fim_reserva,
    observacao,
  });
}

const VERBO_RESPOSTA = {
  aceita: 'aceitou (aguardando pagamento)',
  confirmada: 'confirmou',
  recusada: 'recusou',
} as const;

/** Aviso no sino do painel do gestor: um membro da equipe respondeu a solicitação (SPEC §122). */
async function avisarGestorRespostaEquipe(
  reservaId: string,
  ator: AtorResposta,
  resposta: keyof typeof VERBO_RESPOSTA,
): Promise<void> {
  const { data } = await supabaseAdmin
    .from('reserva')
    .select('item_nome, data_reserva, roteiro ( nome )')
    .eq('id', reservaId)
    .maybeSingle();
  const r = data as unknown as { item_nome: string; data_reserva: string; roteiro: { nome: string } | null } | null;
  const [ano, mes, dia] = (r?.data_reserva ?? '').split('-');
  const quando = dia ? ` de ${dia}/${mes}/${ano}` : '';
  const { error } = await supabaseAdmin.from('notificacao').insert({
    user_id: ator.ownerId,
    publico: 'gestor',
    tipo: 'equipe_resposta',
    titulo: `${ator.nome} ${VERBO_RESPOSTA[resposta]} uma reserva`,
    mensagem: `${r?.roteiro?.nome ?? r?.item_nome ?? 'Reserva'}${quando} — resposta dada pela sua equipe.`,
    link: `/painel/agendamentos/${reservaId}`,
    reserva_id: reservaId,
    chave: `gestor:equipe_resposta:${reservaId}`,
  });
  if (error && error.code !== '23505') console.error('[equipe] falha ao avisar o gestor:', error);
}
