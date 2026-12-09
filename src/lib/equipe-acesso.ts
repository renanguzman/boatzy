import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { getAtendentesDaReserva, getAtendenteOptions, resolveEmbarcacaoIdDaReserva } from '@/lib/equipe';
import { getDatasReservadasEmbarcacao, haConflitoReservaRoteiro } from '@/lib/reservas';
import { getFinanceiroConfig } from '@/lib/financeiro/config';
import type { AtendenteOption } from '@/lib/equipe-types';
import type { EquipeFuncao, ReservaModalidadePreco, ReservaStatus, ReservaTipo } from '@/types/supabase';

/**
 * Painel da equipe (SPEC §122) — acesso de um membro da equipe às reservas das
 * embarcações em que trabalha, derivado do vínculo `equipe_membro.user_id`.
 *
 * Regra de escopo: função SQL `equipe_reservas_visiveis` (migration
 * 20261209b_equipe_acesso_painel.sql) — única fonte da verdade. Daqui só saem
 * DTOs com colunas permitidas: NENHUM valor financeiro, e nome/telefone do
 * cliente só depois do pagamento (ou da confirmação, sem cobrança online).
 */

/** Janela de histórico (mesmo valor fixo da função SQL): passeios que terminaram há até 90 dias. */
export const JANELA_HISTORICO_EQUIPE_DIAS = 90;

export type VinculoEquipe = {
  membroId: string;
  ownerId: string;
  gestorNome: string;
  nomeNaEquipe: string;
  funcao: EquipeFuncao | null;
  /** A pessoa já aceitou o convite (sem aceite, nada aparece). */
  aceito: boolean;
  liberadoEm: string | null;
  embarcacoes: { id: string; nome: string }[];
};

type VinculoRow = {
  id: string;
  owner_id: string;
  nome_completo: string;
  funcao: EquipeFuncao | null;
  acesso_aceito_em: string | null;
  acesso_liberado_em: string | null;
  gestor: { name: string | null } | null;
  equipe_membro_embarcacao: { embarcacao: { id: string; nome: string; owner_id: string } | null }[];
};

/**
 * Vínculos de equipe do usuário com acesso liberado pelo gestor (aceitos ou
 * aguardando aceite). Membro inativo, ficha do gestor e vínculo consigo mesmo
 * ficam de fora.
 */
export async function getVinculosEquipe(userId: string): Promise<VinculoEquipe[]> {
  const { data, error } = await supabaseAdmin
    .from('equipe_membro')
    .select(
      `id, owner_id, nome_completo, funcao, acesso_aceito_em, acesso_liberado_em,
       gestor:users!equipe_membro_owner_id_fkey ( name ),
       equipe_membro_embarcacao ( embarcacao ( id, nome, owner_id ) )`,
    )
    .eq('user_id', userId)
    .eq('ativo', true)
    .eq('is_gestor', false)
    .eq('acesso_painel', true)
    .neq('owner_id', userId);
  if (error) {
    console.error('[equipe-acesso] falha ao ler vínculos:', error.message);
    return [];
  }

  return ((data ?? []) as unknown as VinculoRow[])
    .map((m) => ({
      membroId: m.id,
      ownerId: m.owner_id,
      gestorNome: m.gestor?.name?.trim() || 'Gestor',
      nomeNaEquipe: m.nome_completo,
      funcao: m.funcao,
      aceito: m.acesso_aceito_em != null,
      liberadoEm: m.acesso_liberado_em,
      embarcacoes: m.equipe_membro_embarcacao
        .map((v) => v.embarcacao)
        .filter((e): e is NonNullable<typeof e> => !!e && e.owner_id === m.owner_id)
        .map((e) => ({ id: e.id, nome: e.nome }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    }))
    .sort((a, b) => a.gestorNome.localeCompare(b.gestorNome, 'pt-BR'));
}

export type VisibilidadeEquipe = {
  reservaId: string;
  ownerId: string;
  membroId: string;
  escalado: boolean;
};

/** Todas as reservas visíveis ao usuário como equipe (ou só `reservaId`). */
export async function reservasVisiveisEquipe(userId: string, reservaId?: string): Promise<VisibilidadeEquipe[]> {
  const { data, error } = await supabaseAdmin.rpc('equipe_reservas_visiveis', {
    p_user: userId,
    p_reserva: reservaId ?? null,
  });
  if (error) {
    console.error('[equipe-acesso] falha ao calcular visibilidade:', error.message);
    return [];
  }
  return (data ?? []).map((v) => ({
    reservaId: v.reserva_id,
    ownerId: v.owner_id,
    membroId: v.equipe_membro_id,
    escalado: v.escalado,
  }));
}

/** A reserva é visível ao usuário como equipe? Devolve o vínculo que dá acesso ou null. */
export async function reservaVisivelEquipe(userId: string, reservaId: string): Promise<VisibilidadeEquipe | null> {
  if (!/^[0-9a-f-]{36}$/i.test(reservaId)) return null;
  const [v] = await reservasVisiveisEquipe(userId, reservaId);
  return v ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Dados do cliente (D5): só depois do pagamento — evita negociação por fora.
// ─────────────────────────────────────────────────────────────────────────────

type PedidoPago = { pago_em: string | null } | { pago_em: string | null }[] | null;

/**
 * Nome e telefone do cliente liberados para a equipe: reserva confirmada/concluída
 * e, quando a cobrança é pelo Boatzy, com o pedido pago.
 */
export function contatoClienteLiberado(r: { status: ReservaStatus; pagamento_exigido: boolean; pedido: PedidoPago }): boolean {
  if (r.status !== 'confirmada' && r.status !== 'concluida') return false;
  if (!r.pagamento_exigido) return true;
  const pedido = Array.isArray(r.pedido) ? (r.pedido[0] ?? null) : r.pedido;
  return !!pedido?.pago_em;
}

// ─────────────────────────────────────────────────────────────────────────────
// Lista / calendário
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reserva na lista/calendário da equipe. Mesmo formato de `ReservaEvento` (para reaproveitar os
 * componentes do gestor), com os campos financeiros sempre nulos.
 */
export type ReservaEquipeEvento = {
  id: string;
  tipo: ReservaTipo;
  data_reserva: string;
  data_fim_reserva: string | null;
  quantidade_diarias: number | null;
  status: ReservaStatus;
  item_nome: string;
  quantidade_pessoas: number;
  modalidade_preco: ReservaModalidadePreco;
  /** null até o pagamento (D5). */
  cliente: { name: string } | null;
  roteiro: { horario_saida: string | null } | null;
  total_estimado: null;
  pagamento_exigido: false;
  pedido: null;
  avulsas_abertas: 0;
  // Próprios da equipe
  escalado: boolean;
  ownerId: string;
  embarcacaoId: string | null;
  embarcacaoNome: string | null;
};

type ReservaListaRow = {
  id: string;
  owner_id: string;
  tipo: ReservaTipo;
  data_reserva: string;
  data_fim_reserva: string | null;
  quantidade_diarias: number | null;
  status: ReservaStatus;
  item_nome: string;
  quantidade_pessoas: number;
  modalidade_preco: ReservaModalidadePreco;
  pagamento_exigido: boolean;
  embarcacao_id: string | null;
  cliente: { name: string } | null;
  roteiro: { horario_saida: string | null; embarcacao_id: string | null } | null;
  pedido: PedidoPago;
};

export async function listarReservasEquipe(userId: string): Promise<ReservaEquipeEvento[]> {
  const visiveis = await reservasVisiveisEquipe(userId);
  if (visiveis.length === 0) return [];
  const porId = new Map(visiveis.map((v) => [v.reservaId, v]));

  const linhas: ReservaListaRow[] = [];
  const ids = [...porId.keys()];
  // Lotes para não estourar o tamanho da URL do PostgREST.
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await supabaseAdmin
      .from('reserva')
      .select(
        `id, owner_id, tipo, data_reserva, data_fim_reserva, quantidade_diarias, status, item_nome,
         quantidade_pessoas, modalidade_preco, pagamento_exigido, embarcacao_id,
         cliente:users!reserva_cliente_id_fkey ( name ),
         roteiro ( horario_saida, embarcacao_id ),
         pedido ( pago_em )`,
      )
      .in('id', ids.slice(i, i + 150));
    if (error) console.error('[equipe-acesso] falha ao listar reservas:', error.message);
    linhas.push(...((data ?? []) as unknown as ReservaListaRow[]));
  }

  const embarcacaoIds = [...new Set(linhas.map((r) => resolveEmbarcacaoIdDaReserva(r)).filter((x): x is string => !!x))];
  const { data: embarcacoes } = embarcacaoIds.length
    ? await supabaseAdmin.from('embarcacao').select('id, nome').in('id', embarcacaoIds)
    : { data: [] as { id: string; nome: string }[] };
  const nomeEmbarcacao = new Map((embarcacoes ?? []).map((e) => [e.id, e.nome]));

  return linhas
    .map((r): ReservaEquipeEvento => {
      const embarcacaoId = resolveEmbarcacaoIdDaReserva(r);
      return {
        id: r.id,
        tipo: r.tipo,
        data_reserva: r.data_reserva,
        data_fim_reserva: r.data_fim_reserva,
        quantidade_diarias: r.quantidade_diarias,
        status: r.status,
        item_nome: r.item_nome,
        quantidade_pessoas: r.quantidade_pessoas,
        modalidade_preco: r.modalidade_preco,
        cliente: contatoClienteLiberado(r) && r.cliente?.name ? { name: r.cliente.name } : null,
        roteiro: r.roteiro ? { horario_saida: r.roteiro.horario_saida } : null,
        total_estimado: null,
        pagamento_exigido: false,
        pedido: null,
        avulsas_abertas: 0,
        escalado: porId.get(r.id)?.escalado ?? false,
        ownerId: r.owner_id,
        embarcacaoId,
        embarcacaoNome: embarcacaoId ? nomeEmbarcacao.get(embarcacaoId) ?? null : null,
      };
    })
    .sort((a, b) => a.data_reserva.localeCompare(b.data_reserva));
}

// ─────────────────────────────────────────────────────────────────────────────
// Detalhe
// ─────────────────────────────────────────────────────────────────────────────

export type ReservaEquipeDetalhe = {
  id: string;
  ownerId: string;
  membroId: string;
  gestorNome: string;
  escalado: boolean;
  tipo: ReservaTipo;
  status: ReservaStatus;
  titulo: string;
  localidade: string | null;
  data_reserva: string;
  data_fim_reserva: string | null;
  flexibilidade: number | null;
  modalidade_preco: ReservaModalidadePreco;
  quantidade_diarias: number | null;
  quantidade_pessoas: number;
  horario_saida: string | null;
  embarcacaoNome: string | null;
  solicitado_em: string;
  respondido_em: string | null;
  respondido_por_nome: string | null;
  observacao_gestor: string | null;
  /** Só descrição e tipo — sem valores. */
  adicionais: { id: string; descricao: string; tipo: string }[];
  /** null até o pagamento (D5). */
  cliente: { nome: string; telefone: string | null } | null;
  atendentes: AtendenteOption[];
  /** Opções para escalar ao aceitar (gestor + membros ativos da embarcação). */
  atendenteOptions: AtendenteOption[];
  temConflito: boolean;
  /** Com cobrança online e preço "a combinar", só o gestor pode aceitar (precisa informar o valor). */
  aceiteSoGestor: boolean;
  exigirPagamento: boolean;
  horasPrazoPagamento: number;
};

type ReservaDetalheRow = {
  id: string;
  owner_id: string;
  tipo: ReservaTipo;
  status: ReservaStatus;
  roteiro_id: string | null;
  embarcacao_id: string | null;
  item_nome: string;
  data_reserva: string;
  data_fim_reserva: string | null;
  flexibilidade: number | null;
  modalidade_preco: ReservaModalidadePreco;
  quantidade_diarias: number | null;
  quantidade_pessoas: number;
  preco_base: number | null;
  pagamento_exigido: boolean;
  solicitado_em: string;
  respondido_em: string | null;
  respondido_por_nome: string | null;
  observacao_gestor: string | null;
  cliente: { name: string; phone: string | null } | null;
  roteiro: {
    nome: string;
    embarcacao_id: string | null;
    horario_saida: string | null;
    municipios: { nome: string; estados: { uf: string } | null } | null;
  } | null;
  reserva_adicional: { id: string; descricao: string; tipo: string }[];
  pedido: PedidoPago;
};

/** Detalhe da reserva para a equipe, ou null se ela não é visível ao usuário (→ 404). */
export async function getReservaEquipeDetalhe(userId: string, reservaId: string): Promise<ReservaEquipeDetalhe | null> {
  const acesso = await reservaVisivelEquipe(userId, reservaId);
  if (!acesso) return null;

  const { data } = await supabaseAdmin
    .from('reserva')
    .select(
      `id, owner_id, tipo, status, roteiro_id, embarcacao_id, item_nome, data_reserva, data_fim_reserva,
       flexibilidade, modalidade_preco, quantidade_diarias, quantidade_pessoas, preco_base, pagamento_exigido,
       solicitado_em, respondido_em, respondido_por_nome, observacao_gestor,
       cliente:users!reserva_cliente_id_fkey ( name, phone ),
       roteiro ( nome, embarcacao_id, horario_saida, municipios ( nome, estados ( uf ) ) ),
       reserva_adicional ( id, descricao, tipo ),
       pedido ( pago_em )`,
    )
    .eq('id', reservaId)
    .eq('owner_id', acesso.ownerId)
    .maybeSingle();
  if (!data) return null;
  const r = data as unknown as ReservaDetalheRow;

  const embarcacaoId = resolveEmbarcacaoIdDaReserva(r);

  let exigirPagamento = false;
  let horasPrazoPagamento = 24;
  try {
    const cfg = await getFinanceiroConfig();
    exigirPagamento = cfg.exigir_pagamento;
    horasPrazoPagamento = cfg.horas_prazo_pagamento;
  } catch {
    // migration financeira ainda não aplicada → fluxo sem cobrança
  }

  const pendente = r.status === 'pendente';
  const [embarcacao, gestor, atendentes, atendenteOptions, temConflito] = await Promise.all([
    embarcacaoId
      ? supabaseAdmin.from('embarcacao').select('nome').eq('id', embarcacaoId).maybeSingle().then(({ data: e }) => e)
      : Promise.resolve(null),
    supabaseAdmin.from('users').select('name').eq('id', r.owner_id).maybeSingle().then(({ data: g }) => g),
    getAtendentesDaReserva(r.id),
    pendente ? getAtendenteOptions(r.owner_id, embarcacaoId) : Promise.resolve([] as AtendenteOption[]),
    pendente
      ? r.tipo === 'embarcacao'
        ? r.embarcacao_id
          ? getDatasReservadasEmbarcacao(r.embarcacao_id).then((d) => d.includes(r.data_reserva))
          : Promise.resolve(false)
        : r.roteiro_id
          ? haConflitoReservaRoteiro({
              roteiroId: r.roteiro_id,
              embarcacaoId: r.roteiro?.embarcacao_id ?? null,
              dataReserva: r.data_reserva,
              dataFimReserva: r.data_fim_reserva,
            })
          : Promise.resolve(false)
      : Promise.resolve(false),
  ]);

  const liberado = contatoClienteLiberado(r);
  const municipio = r.roteiro?.municipios;

  return {
    id: r.id,
    ownerId: r.owner_id,
    membroId: acesso.membroId,
    gestorNome: gestor?.name?.trim() || 'Gestor',
    escalado: acesso.escalado,
    tipo: r.tipo,
    status: r.status,
    titulo: r.roteiro?.nome ?? r.item_nome,
    localidade: municipio ? (municipio.estados ? `${municipio.nome}, ${municipio.estados.uf}` : municipio.nome) : null,
    data_reserva: r.data_reserva,
    data_fim_reserva: r.data_fim_reserva,
    flexibilidade: r.flexibilidade,
    modalidade_preco: r.modalidade_preco,
    quantidade_diarias: r.quantidade_diarias,
    quantidade_pessoas: r.quantidade_pessoas,
    horario_saida: r.roteiro?.horario_saida ?? null,
    embarcacaoNome: embarcacao?.nome ?? null,
    solicitado_em: r.solicitado_em,
    respondido_em: r.respondido_em,
    respondido_por_nome: r.respondido_por_nome,
    observacao_gestor: r.observacao_gestor,
    adicionais: r.reserva_adicional.map((a) => ({ id: a.id, descricao: a.descricao, tipo: a.tipo })),
    cliente: liberado && r.cliente ? { nome: r.cliente.name, telefone: r.cliente.phone } : null,
    atendentes,
    atendenteOptions,
    temConflito,
    aceiteSoGestor: exigirPagamento && r.preco_base == null,
    exigirPagamento,
    horasPrazoPagamento,
  };
}

/** Pendentes visíveis ao usuário como equipe (badge do menu da equipe). */
export async function contarPendentesEquipe(userId: string): Promise<number> {
  const visiveis = await reservasVisiveisEquipe(userId);
  if (visiveis.length === 0) return 0;
  const ids = visiveis.map((v) => v.reservaId).slice(0, 300);
  const { count } = await supabaseAdmin
    .from('reserva')
    .select('id', { count: 'exact', head: true })
    .in('id', ids)
    .eq('status', 'pendente');
  return count ?? 0;
}
