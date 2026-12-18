import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import type { Database, ReservaModalidadePreco, ReservaStatus, ReservaTipo } from '@/types/supabase';

/**
 * Carrega TUDO o que se relaciona a um pedido para a tela de detalhe do admin:
 * pedido, cliente, gestor, reserva (com adicionais, atendentes, aceite do
 * termo), descontos/cupom, cada tentativa de pagamento com cartão, parcelas,
 * movimentos e estornos, os eventos crus dos webhooks (Asaas e Stone/Pagar.me) e a auditoria.
 * Cobrança avulsa (SPEC §34.16): configuração do gestor, itens, pedido da
 * reserva de origem; no pedido da reserva, as avulsas vinculadas.
 */

type Tabela<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];

export type UsuarioDetalhe = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  cpf_cnpj: string | null;
  documento_estrangeiro: string | null;
  pais_documento: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type ReservaDetalhe = {
  id: string;
  tipo: ReservaTipo;
  status: ReservaStatus;
  item_nome: string;
  roteiro_id: string | null;
  embarcacao_id: string | null;
  data_reserva: string;
  data_fim_reserva: string | null;
  flexibilidade: number | null;
  quantidade_pessoas: number;
  quantidade_diarias: number | null;
  modalidade_preco: ReservaModalidadePreco;
  preco_base: number | null;
  total_adicionais: number;
  taxa_servico: number | null;
  taxa_percent: number | null;
  total_estimado: number | null;
  cupom_id: string | null;
  cupom_codigo: string | null;
  desconto_valor: number;
  observacao_gestor: string | null;
  solicitado_em: string;
  respondido_em: string | null;
  aceita_em: string | null;
  cancelada_em: string | null;
  expirada_em: string | null;
  pagamento_exigido: boolean;
  roteiro: { nome: string; duracao_horas: number | null; municipios: { nome: string; estados: { uf: string } | null } | null } | null;
  embarcacao: { nome: string } | null;
  reserva_adicional: { id: string; descricao: string; valor: number; tipo: string }[];
  reserva_atendente: { equipe_membro: { nome_completo: string; is_gestor: boolean; telefone: string | null } | null }[];
};

export type PagamentoDetalhe = Tabela<'pagamento'> & {
  pagamento_cartao: Tabela<'pagamento_cartao'> | Tabela<'pagamento_cartao'>[] | null;
  pagamento_parcela: Tabela<'pagamento_parcela'>[];
  pagamento_transacao: Tabela<'pagamento_transacao'>[];
  pagamento_estorno: Tabela<'pagamento_estorno'>[];
  /** Em nome de quem saiu (SPEC §97); `null` = tentativa anterior à funcionalidade (o próprio cliente). */
  pagamento_tomador: Tabela<'pagamento_tomador'> | null;
};

export type AuditoriaDetalhe = Tabela<'financeiro_auditoria'> & { admin: { name: string; email: string } | null };

export type EventoPedidoDetalhe = Tabela<'pedido_evento'> & { ator: { name: string; email: string } | null };

export type AvulsoDetalhe = {
  config: Tabela<'pedido_avulso'>;
  criadoPor: { name: string; email: string } | null;
  itens: Tabela<'pedido_item'>[];
  /** Pedido da reserva de origem (null se a reserva foi confirmada sem pagamento pelo Boatzy). */
  pedidoReserva: { id: string; numero: number; status: string } | null;
};

export type AvulsaVinculada = {
  id: string;
  numero: number;
  status: string;
  titulo: string;
  valor_total: number;
  valor_itens: number;
  criado_em: string;
  pago_em: string | null;
};

export type EventoGatewayDetalhe = {
  gateway: 'asaas' | 'pagarme';
  id: string;
  evento: string;
  status: Tabela<'asaas_webhook_evento'>['status'];
  criado_gateway_em: string | null;
  recebido_em: string;
  processado_em: string | null;
  tentativas: number;
  recurso_id: string | null;
  erro: string | null;
  payload: Tabela<'asaas_webhook_evento'>['payload'];
};

export type DetalhePedido = {
  pedido: Tabela<'pedido'>;
  cliente: UsuarioDetalhe | null;
  gestor: UsuarioDetalhe | null;
  descontos: Tabela<'pedido_desconto'>[];
  reserva: ReservaDetalhe | null;
  pagamentos: PagamentoDetalhe[];
  /** Eventos crus dos webhooks — Asaas (Pix) e Pagar.me (cartão), em ordem de chegada (SPEC §109). */
  eventos: EventoGatewayDetalhe[];
  auditoria: AuditoriaDetalhe[];
  clienteAsaas: Tabela<'cliente_asaas'>[];
  aceites: { id: string; evidencia_hash: string; aceito_em: string; termo_versao: number; termo_identificador: string }[];
  cupom: { id: string; codigo: string; tipo_desconto: string; valor: number; ativo: boolean } | null;
  cupomUso: { valor_desconto: number; criado_em: string } | null;
  taxaAtualGestor: { percent: number; origem: 'geral' | 'especifica' } | null;
  /** Só no pedido de tipo 'avulso'. */
  avulso: AvulsoDetalhe | null;
  /** Só no pedido da reserva: cobranças avulsas da mesma reserva. */
  avulsasVinculadas: AvulsaVinculada[];
  /** Linha do tempo de negócio (`pedido_evento`). */
  eventosPedido: EventoPedidoDetalhe[];
  /** Situação do repasse ao gestor (SPEC §101); null enquanto o pedido não foi pago. */
  repasse: RepasseDoPedido | null;
};

export type RepasseDoPedido = {
  situacao: Database['public']['Views']['pedido_repasse_situacao']['Row']['situacao'];
  liberado_em: string | null;
  repasse_id: string | null;
  repasse_numero: number | null;
  repasse_pago_em: string | null;
  /** Destino de recebimento ativo do gestor (null = ainda não informou). */
  recebimento: Tabela<'gestor_recebimento'> | null;
  /** Lançamento contábil do recebimento já feito? Se não, a conciliação aponta. */
  lancado: boolean;
  /** O que vai ao gestor: valor dos itens ou, no cancelamento com reembolso, a parte dele (SPEC §129). */
  valor_repassar: number;
  reembolso_id: string | null;
  reembolso_status: Database['public']['Views']['pedido_repasse_situacao']['Row']['reembolso_status'];
  reembolso_valor_cliente: number | null;
  /** Estorno contábil do reembolso já lançado? */
  estornoLancado: boolean;
};

const USUARIO = 'id, name, email, phone, cpf_cnpj, documento_estrangeiro, pais_documento, avatar_url, created_at';

export async function carregarDetalhePedido(id: string): Promise<DetalhePedido | null> {
  const { data: bruto } = await supabaseAdmin
    .from('pedido')
    .select(
      `*, cliente:users!pedido_cliente_id_fkey ( ${USUARIO} ),
       gestor:users!pedido_gestor_id_fkey ( ${USUARIO} ),
       pedido_desconto ( * ),
       pedido_avulso ( * ),
       pedido_item ( * )`,
    )
    .eq('id', id)
    .maybeSingle();
  if (!bruto) return null;

  const { cliente, gestor, pedido_desconto, pedido_avulso, pedido_item, ...pedido } = bruto as unknown as Tabela<'pedido'> & {
    cliente: UsuarioDetalhe | null;
    gestor: UsuarioDetalhe | null;
    pedido_desconto: Tabela<'pedido_desconto'>[];
    pedido_avulso: Tabela<'pedido_avulso'> | Tabela<'pedido_avulso'>[] | null;
    pedido_item: Tabela<'pedido_item'>[];
  };
  const configAvulso = Array.isArray(pedido_avulso) ? (pedido_avulso[0] ?? null) : pedido_avulso;
  // Reserva do pedido — na cobrança avulsa, a reserva de origem.
  const reservaId = pedido.reserva_id ?? configAvulso?.reserva_id ?? '';

  const [reservaRes, pagamentosRes, auditoriaRes, clienteAsaasRes, aceitesRes, taxaEspRes, taxaGeralRes] = await Promise.all([
    supabaseAdmin
      .from('reserva')
      .select(
        `id, tipo, status, item_nome, roteiro_id, embarcacao_id, data_reserva, data_fim_reserva, flexibilidade,
         quantidade_pessoas, quantidade_diarias, modalidade_preco, preco_base, total_adicionais, taxa_servico,
         taxa_percent, total_estimado, cupom_id, cupom_codigo, desconto_valor, observacao_gestor, solicitado_em,
         respondido_em, aceita_em, cancelada_em, expirada_em, pagamento_exigido,
         roteiro ( nome, duracao_horas, municipios ( nome, estados ( uf ) ) ),
         embarcacao ( nome ),
         reserva_adicional ( id, descricao, valor, tipo ),
         reserva_atendente ( equipe_membro ( nome_completo, is_gestor, telefone ) )`,
      )
      .eq('id', reservaId)
      .maybeSingle(),
    supabaseAdmin
      .from('pagamento')
      .select('*, pagamento_cartao ( * ), pagamento_parcela ( * ), pagamento_transacao ( * ), pagamento_estorno ( * ), pagamento_tomador ( * )')
      .eq('pedido_id', id)
      .order('criado_em', { ascending: true }),
    supabaseAdmin
      .from('financeiro_auditoria')
      .select('*')
      .eq('entidade', 'pedido')
      .eq('entidade_id', id)
      .order('criado_em', { ascending: true }),
    cliente
      ? supabaseAdmin.from('cliente_asaas').select('*').eq('user_id', cliente.id)
      : Promise.resolve({ data: [] as Tabela<'cliente_asaas'>[] }),
    supabaseAdmin
      .from('termos_uso_aceite')
      .select('id, evidencia_hash, aceito_em, termo_versao, termo_identificador')
      .eq('contexto_tipo', 'reserva')
      .eq('contexto_id', reservaId),
    supabaseAdmin
      .from('usuario_taxa')
      .select('taxa_percent, ativo, data_validade')
      .eq('user_id', pedido.gestor_id)
      .maybeSingle(),
    supabaseAdmin.from('taxa_plataforma').select('taxa_percent').eq('singleton', true).maybeSingle(),
  ]);

  const reserva = (reservaRes.data ?? null) as unknown as ReservaDetalhe | null;
  const pagamentos = ((pagamentosRes.data ?? []) as unknown as PagamentoDetalhe[]).map((p) => ({
    ...p,
    pagamento_tomador: (Array.isArray(p.pagamento_tomador) ? p.pagamento_tomador[0] : p.pagamento_tomador) ?? null,
    pagamento_parcela: [...(p.pagamento_parcela ?? [])].sort((a, b) => a.numero - b.numero),
    pagamento_transacao: [...(p.pagamento_transacao ?? [])].sort((a, b) => a.ocorrido_em.localeCompare(b.ocorrido_em)),
    pagamento_estorno: [...(p.pagamento_estorno ?? [])].sort((a, b) => a.solicitado_em.localeCompare(b.solicitado_em)),
  }));

  // Eventos crus do webhook: pelas cobranças e parcelas deste pedido.
  const idsAsaas = [
    ...new Set(
      pagamentos.flatMap((p) => [p.asaas_payment_id, ...p.pagamento_parcela.map((pp) => pp.asaas_payment_id)]).filter((v): v is string => !!v),
    ),
  ];
  // Pagar.me: pelo pedido (or_) e pela cobrança (ch_) e pelos eventos já ligados aos movimentos.
  const idsPagarme = [...new Set(pagamentos.flatMap((p) => [p.gateway_pedido_id, p.gateway_cobranca_id]).filter((v): v is string => !!v))];
  const idsEventosPagarme = [...new Set(
    pagamentos.flatMap((p) => p.pagamento_transacao.map((t) => t.gateway_evento_id)).filter((v): v is string => !!v),
  )];
  const [asaasRes, pagarmeRecursoRes, pagarmeIdRes] = await Promise.all([
    idsAsaas.length
      ? supabaseAdmin.from('asaas_webhook_evento').select('*').in('recurso_id', idsAsaas)
      : Promise.resolve({ data: [] as Tabela<'asaas_webhook_evento'>[] }),
    idsPagarme.length
      ? supabaseAdmin.from('pagarme_webhook_evento').select('*').in('recurso_id', idsPagarme)
      : Promise.resolve({ data: [] as Tabela<'pagarme_webhook_evento'>[] }),
    idsEventosPagarme.length
      ? supabaseAdmin.from('pagarme_webhook_evento').select('*').in('id', idsEventosPagarme)
      : Promise.resolve({ data: [] as Tabela<'pagarme_webhook_evento'>[] }),
  ]);
  const eventosPagarme = new Map(
    [...(pagarmeRecursoRes.data ?? []), ...(pagarmeIdRes.data ?? [])].map((e) => [e.id, e]),
  );
  type EventoBase = Omit<EventoGatewayDetalhe, 'gateway' | 'criado_gateway_em'>;
  const base = (e: EventoBase): EventoBase => ({
    id: e.id, evento: e.evento, status: e.status, recebido_em: e.recebido_em, processado_em: e.processado_em,
    tentativas: e.tentativas, recurso_id: e.recurso_id, erro: e.erro, payload: e.payload,
  });
  const eventos: EventoGatewayDetalhe[] = [
    ...(asaasRes.data ?? []).map((e) => ({ ...base(e), gateway: 'asaas' as const, criado_gateway_em: e.criado_asaas_em })),
    ...[...eventosPagarme.values()].map((e) => ({ ...base(e), gateway: 'pagarme' as const, criado_gateway_em: e.criado_gateway_em })),
  ].sort((a, b) => a.recebido_em.localeCompare(b.recebido_em));

  // Nome dos admins da auditoria.
  const auditoriaBruta = (auditoriaRes.data ?? []) as Tabela<'financeiro_auditoria'>[];
  const idsAdmins = [...new Set(auditoriaBruta.map((a) => a.admin_id).filter((v): v is string => !!v))];
  const { data: admins } = idsAdmins.length
    ? await supabaseAdmin.from('users').select('id, name, email').in('id', idsAdmins)
    : { data: [] as { id: string; name: string; email: string }[] };
  const adminPorId = new Map((admins ?? []).map((a) => [a.id, a]));

  // Cupom (cadastro atual) + registro de uso desta reserva.
  // Cobrança avulsa não tem cupom (o da reserva vale só para o pedido da reserva).
  const cupomId = pedido.tipo === 'avulso' ? null : pedido_desconto.find((d) => d.cupom_id)?.cupom_id ?? reserva?.cupom_id ?? null;
  const [cupomRes, usoRes] = cupomId
    ? await Promise.all([
        supabaseAdmin.from('cupom').select('id, codigo, tipo_desconto, valor, ativo').eq('id', cupomId).maybeSingle(),
        supabaseAdmin
          .from('cupom_uso')
          .select('valor_desconto, criado_em')
          .eq('cupom_id', cupomId)
          .eq('reserva_id', reservaId)
          .maybeSingle(),
      ])
    : [{ data: null }, { data: null }];

  // Taxa que valeria HOJE para o gestor (para comparar com a congelada no pedido).
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const esp = taxaEspRes.data;
  const especificaVigente = esp && esp.ativo && (!esp.data_validade || esp.data_validade >= hoje);
  const taxaAtualGestor = especificaVigente
    ? { percent: Number(esp.taxa_percent), origem: 'especifica' as const }
    : taxaGeralRes.data
      ? { percent: Number(taxaGeralRes.data.taxa_percent), origem: 'geral' as const }
      : null;

  // Cobrança avulsa ↔ pedido da reserva, e a linha do tempo de negócio.
  const [eventosPedidoRes, vinculadasRes, origemRes, criadorRes] = await Promise.all([
    supabaseAdmin.from('pedido_evento').select('*').eq('pedido_id', id).order('criado_em', { ascending: true }),
    pedido.tipo === 'reserva' && reservaId
      ? supabaseAdmin
          .from('pedido_avulso')
          .select('titulo, pedido!inner ( id, numero, status, valor_total, valor_itens, criado_em, pago_em )')
          .eq('reserva_id', reservaId)
          .order('criado_em', { ascending: true })
      : Promise.resolve({ data: [] }),
    configAvulso
      ? supabaseAdmin.from('pedido').select('id, numero, status').eq('reserva_id', configAvulso.reserva_id).eq('tipo', 'reserva').maybeSingle()
      : Promise.resolve({ data: null }),
    configAvulso?.criado_por
      ? supabaseAdmin.from('users').select('name, email').eq('id', configAvulso.criado_por).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const eventosPedidoBrutos = (eventosPedidoRes.data ?? []) as Tabela<'pedido_evento'>[];
  const idsAtores = [...new Set(eventosPedidoBrutos.map((e) => e.ator_id).filter((v): v is string => !!v))];
  const { data: atores } = idsAtores.length
    ? await supabaseAdmin.from('users').select('id, name, email').in('id', idsAtores)
    : { data: [] as { id: string; name: string; email: string }[] };
  const atorPorId = new Map((atores ?? []).map((a) => [a.id, a]));

  // Repasse ao gestor: situação (view), destino de recebimento e se o recebimento já foi lançado no ledger.
  const [situacaoRes, recebimentoRes, lancamentoRes] = await Promise.all([
    supabaseAdmin
      .from('pedido_repasse_situacao')
      .select('situacao, liberado_em, repasse_id, repasse_numero, repasse_pago_em, valor_repassar, reembolso_id, reembolso_status, reembolso_valor_cliente')
      .eq('pedido_id', id)
      .maybeSingle(),
    supabaseAdmin.from('gestor_recebimento').select('*').eq('owner_id', pedido.gestor_id).eq('ativo', true).maybeSingle(),
    supabaseAdmin.from('lancamento_lote').select('id', { count: 'exact', head: true }).eq('pedido_id', id).eq('tipo', 'recebimento'),
  ]);
  const reembolsoId = situacaoRes.data?.reembolso_id ?? null;
  const { count: estornos } = reembolsoId
    ? await supabaseAdmin.from('lancamento_lote').select('id', { count: 'exact', head: true }).eq('origem_ref', `reembolso:${reembolsoId}`)
    : { count: 0 };
  const repasse: RepasseDoPedido | null = situacaoRes.data
    ? {
        ...situacaoRes.data,
        valor_repassar: Number(situacaoRes.data.valor_repassar),
        recebimento: recebimentoRes.data ?? null,
        lancado: (lancamentoRes.count ?? 0) > 0,
        estornoLancado: (estornos ?? 0) > 0,
      }
    : null;

  return {
    pedido,
    cliente,
    gestor,
    descontos: pedido_desconto ?? [],
    reserva,
    pagamentos,
    eventos,
    auditoria: auditoriaBruta.map((a) => ({ ...a, admin: a.admin_id ? adminPorId.get(a.admin_id) ?? null : null })),
    clienteAsaas: (clienteAsaasRes.data ?? []) as Tabela<'cliente_asaas'>[],
    aceites: aceitesRes.data ?? [],
    cupom: cupomRes.data
      ? { ...cupomRes.data, valor: Number(cupomRes.data.valor), tipo_desconto: String(cupomRes.data.tipo_desconto) }
      : null,
    cupomUso: usoRes.data ? { valor_desconto: Number(usoRes.data.valor_desconto), criado_em: usoRes.data.criado_em } : null,
    taxaAtualGestor,
    avulso: configAvulso
      ? {
          config: configAvulso,
          criadoPor: (criadorRes.data as { name: string; email: string } | null) ?? null,
          itens: [...(pedido_item ?? [])].sort((a, b) => a.ordem - b.ordem),
          pedidoReserva: (origemRes.data as { id: string; numero: number; status: string } | null) ?? null,
        }
      : null,
    avulsasVinculadas: ((vinculadasRes.data ?? []) as unknown as { titulo: string; pedido: Omit<AvulsaVinculada, 'titulo'> }[])
      .map((v) => ({ ...v.pedido, titulo: v.titulo })),
    eventosPedido: eventosPedidoBrutos.map((e) => ({ ...e, ator: e.ator_id ? atorPorId.get(e.ator_id) ?? null : null })),
    repasse,
  };
}
