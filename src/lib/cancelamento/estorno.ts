import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { AsaasError, mensagemErroAsaas } from '@/lib/asaas/client';
import { lerAsaasConfig } from '@/lib/asaas/config';
import { consultarCobranca, estornarCobrancaAsaas, somaEstornosAsaas } from '@/lib/asaas/cobrancas';
import { lerPagarmeConfig } from '@/lib/pagarme/config';
import { estornarPagamentoCartao } from '@/lib/pagamentos/admin';
import { aplicarCobranca } from '@/lib/pagamentos/webhook';
import { sincronizarPagamentoPagarme } from '@/lib/pagamentos/pagarme';
import type {
  AsaasAmbienteDb, FormaPagamentoCodigo, GatewayPagamento, Json, PagamentoEstornoOrigem, PagamentoStatus, ReembolsoOrigem,
  ReembolsoStatus,
} from '@/types/supabase';
import { concluirReembolsoGateway, falharReembolso } from './reembolso-gateway';

/**
 * Estorno automático do reembolso — Fase C2 (SPEC §128). Chamado logo depois do cancelamento
 * (`after()`), pelo admin ("Tentar de novo" / "Verificar agora") e pelo job de pagamentos.
 *
 * - Cartão (Pagar.me): estorno síncrono → concluído na hora.
 * - Pix (Asaas): o pedido de estorno é aceito e a devolução é assíncrona → fica `processando` até
 *   o webhook (PAYMENT_REFUNDED / PARTIALLY_REFUNDED → concluído; REFUND_DENIED → falhou). O job
 *   confere os que ficaram parados.
 * - Antes de repetir qualquer tentativa, confere no gateway se um estorno anterior já passou (evita
 *   estorno em dobro depois de timeout).
 * - Falha com nova tentativa: 15 min, 1 h, 6 h (4 tentativas no total). Sem tentativa automática →
 *   avisa os admins por e-mail (menos quando foi o admin quem tentou: ele vê o erro na tela).
 */

const MAX_TENTATIVAS = 4;
const ESPERA_TENTATIVA_MIN = [15, 60, 360];
const CONFERIR_PROCESSANDO_MIN = 15;
const DIAS_SEM_CONFIRMACAO = 7;

const minutos = (n: number) => new Date(Date.now() + n * 60_000);

type PagamentoReembolso = {
  id: string;
  pedido_id: string;
  forma_pagamento: FormaPagamentoCodigo;
  gateway: GatewayPagamento;
  ambiente: AsaasAmbienteDb;
  status: PagamentoStatus;
  valor: number;
  numero_parcelas: number;
  asaas_payment_id: string | null;
  gateway_pedido_id: string | null;
};

type ReembolsoLinha = {
  id: string;
  numero: number;
  status: ReembolsoStatus;
  origem: ReembolsoOrigem;
  valor_cliente: number;
  tentativas: number;
  solicitado_em: string;
  reserva_id: string;
  pagamento_estorno_id: string | null;
  pagamento: PagamentoReembolso | null;
};

export type ResultadoEstorno =
  | { ok: true; situacao: 'concluido' | 'processando' }
  | { ok: false; erro: string };

const ORIGEM_ESTORNO: Record<ReembolsoOrigem, PagamentoEstornoOrigem> = {
  cliente: 'cliente', gestor: 'gestor', equipe: 'gestor', suporte: 'admin', clima: 'admin',
};

async function carregar(id: string): Promise<ReembolsoLinha | null> {
  const { data } = await supabaseAdmin
    .from('reembolso')
    .select(`id, numero, status, origem, valor_cliente, tentativas, solicitado_em, reserva_id, pagamento_estorno_id,
             pagamento:pagamento!reembolso_pagamento_id_fkey ( id, pedido_id, forma_pagamento, gateway, ambiente, status, valor,
                       numero_parcelas, asaas_payment_id, gateway_pedido_id )`)
    .eq('id', id)
    .maybeSingle();
  return (data as unknown as ReembolsoLinha | null) ?? null;
}

type Contexto = { porAdmin: boolean };

/** Falha: agenda nova tentativa (se ainda couber e `retentar`) ou deixa para o admin. */
async function falhar(
  r: Pick<ReembolsoLinha, 'id'>, tentativas: number, erro: string, retentar: boolean, ctx: Contexto,
): Promise<ResultadoEstorno> {
  const espera = ESPERA_TENTATIVA_MIN[Math.min(Math.max(tentativas, 1), ESPERA_TENTATIVA_MIN.length) - 1];
  const proxima = retentar && tentativas < MAX_TENTATIVAS ? minutos(espera) : null;
  await falharReembolso(r.id, erro, proxima, { avisarAdmins: !ctx.porAdmin });
  console.error('[reembolso] estorno falhou', r.id, erro, proxima ? `(nova tentativa ${proxima.toISOString()})` : '(admin)');
  return { ok: false, erro };
}

const descricaoEstorno = (r: Pick<ReembolsoLinha, 'numero' | 'reserva_id'>) =>
  `Reembolso #${r.numero} — cancelamento da reserva ${r.reserva_id.slice(0, 8).toUpperCase()} (Boatzy)`;

// ─── Tentativa ───────────────────────────────────────────────────────────────

/**
 * Faz o estorno de um reembolso `pendente` ou `falhou`. Nunca lança: o resultado fica gravado no
 * reembolso (e o admin é avisado quando não há mais tentativa automática). `porAdmin` = clique em
 * "Tentar de novo" / "Verificar agora".
 */
export async function processarReembolso(id: string, opts: { porAdmin?: boolean } = {}): Promise<ResultadoEstorno> {
  const ctx: Contexto = { porAdmin: !!opts.porAdmin };
  try {
    const r = await carregar(id);
    if (!r) return { ok: false, erro: 'Reembolso não encontrado.' };
    if (r.status === 'concluido') return { ok: true, situacao: 'concluido' };
    if (r.status === 'processando') return { ok: true, situacao: 'processando' };
    if (r.status !== 'pendente' && r.status !== 'falhou') return { ok: false, erro: 'Este reembolso não pode ser processado.' };
    if (Number(r.valor_cliente) <= 0) {
      await concluirReembolsoGateway(r.id);
      return { ok: true, situacao: 'concluido' };
    }

    // Trava: só um processo estorna (dois cliques, job e after() ao mesmo tempo). Se cair no meio,
    // o job confere em 15 min.
    const tentativas = r.tentativas + 1;
    const { data: travado } = await supabaseAdmin
      .from('reembolso')
      .update({ status: 'processando', tentativas, erro: null, metodo: 'gateway', proxima_tentativa_em: minutos(CONFERIR_PROCESSANDO_MIN).toISOString() })
      .eq('id', r.id)
      .in('status', ['pendente', 'falhou'])
      .select('id')
      .maybeSingle();
    if (!travado) return { ok: true, situacao: 'processando' };

    const p = r.pagamento;
    if (!p) return falhar(r, tentativas, 'Reembolso sem pagamento vinculado: faça o estorno à mão e marque como feito.', false, ctx);
    return p.gateway === 'pagarme'
      ? await estornarCartaoPagarme(r, p, tentativas, ctx)
      : await estornarAsaas(r, p, tentativas, ctx);
  } catch (err) {
    console.error('[reembolso] erro inesperado', id, err);
    const r = await carregar(id).catch(() => null);
    if (r?.status === 'processando') return falhar(r, r.tentativas, err instanceof Error ? err.message : 'Erro inesperado.', true, ctx);
    return { ok: false, erro: err instanceof Error ? err.message : 'Erro inesperado.' };
  }
}

async function estornarCartaoPagarme(r: ReembolsoLinha, p: PagamentoReembolso, tentativas: number, ctx: Contexto): Promise<ResultadoEstorno> {
  const cfg = lerPagarmeConfig();
  if (!cfg.ok) return falhar(r, tentativas, `Pagar.me não configurada: ${cfg.erro}`, true, ctx);
  if (cfg.config.ambiente !== p.ambiente) {
    return falhar(r, tentativas, `Pagamento do ambiente ${p.ambiente}, mas a Pagar.me deste servidor é ${cfg.config.ambiente}.`, false, ctx);
  }

  // Tentativa anterior pode ter estornado antes de cair: confere na Pagar.me antes de pedir de novo.
  let status = p.status;
  if (tentativas > 1) {
    const c = await conferirPagarme(r, p);
    if (c.situacao === 'estornado') return { ok: true, situacao: 'concluido' };
    status = c.status;
  }
  if (status === 'estornado' || status === 'estornado_parcial' || status === 'estorno_em_andamento' || status === 'em_disputa') {
    return falhar(
      r, tentativas,
      'O pagamento já tem estorno ou disputa na Pagar.me. Confira no painel da Pagar.me e marque como feito se o valor já voltou.',
      false, ctx,
    );
  }
  if (status !== 'confirmado' && status !== 'recebido') {
    return falhar(r, tentativas, `O pagamento está "${status}": não dá para estornar automaticamente.`, false, ctx);
  }

  const res = await estornarPagamentoCartao({
    pagamentoId: p.id,
    valor: Number(r.valor_cliente),
    motivo: descricaoEstorno(r),
    adminId: null,
    origem: ORIGEM_ESTORNO[r.origem],
  });
  if (!res.ok) return falhar(r, tentativas, res.erro, true, ctx);
  await concluirReembolsoGateway(r.id, { pagamentoEstornoId: res.estornoId });
  return { ok: true, situacao: 'concluido' };
}

/**
 * Sincroniza o pedido na Pagar.me e vê se o estorno deste reembolso já passou (valor cancelado da
 * cobrança cobre o reembolso — antes do cancelamento o pagamento estava inteiro). Se passou,
 * registra o estorno e conclui o reembolso.
 */
async function conferirPagarme(
  r: ReembolsoLinha, p: PagamentoReembolso,
): Promise<{ situacao: 'estornado' } | { situacao: 'nao'; status: PagamentoStatus }> {
  const s = p.gateway_pedido_id ? await sincronizarPagamentoPagarme(p.gateway_pedido_id).catch(() => null) : null;
  const { data: atual } = await supabaseAdmin.from('pagamento').select('status').eq('id', p.id).maybeSingle();
  const status = (atual?.status ?? p.status) as PagamentoStatus;
  const cancelado = s?.cobranca ? Number(s.cobranca.canceled_amount ?? 0) / 100 : 0;
  if (cancelado < Number(r.valor_cliente) - 0.005) return { situacao: 'nao', status };

  const { data: estorno } = await supabaseAdmin
    .from('pagamento_estorno')
    .insert({
      pagamento_id: p.id,
      valor: Number(r.valor_cliente),
      motivo: descricaoEstorno(r),
      origem: ORIGEM_ESTORNO[r.origem],
      status: 'concluido',
      solicitado_por: null,
      concluido_em: new Date().toISOString(),
      payload: (s?.cobranca ?? null) as unknown as Json,
    })
    .select('id')
    .maybeSingle();
  await concluirReembolsoGateway(r.id, { pagamentoEstornoId: estorno?.id ?? null });
  return { situacao: 'estornado' };
}

async function estornarAsaas(r: ReembolsoLinha, p: PagamentoReembolso, tentativas: number, ctx: Contexto): Promise<ResultadoEstorno> {
  const cfg = lerAsaasConfig();
  if (!cfg.ok) return falhar(r, tentativas, `Asaas não configurado: ${cfg.erro}`, true, ctx);
  if (cfg.config.ambiente !== p.ambiente) {
    return falhar(r, tentativas, `Pagamento do ambiente ${p.ambiente}, mas o Asaas deste servidor é ${cfg.config.ambiente}.`, false, ctx);
  }
  if (!p.asaas_payment_id) return falhar(r, tentativas, 'Pagamento sem cobrança no Asaas: faça o estorno à mão e marque como feito.', false, ctx);
  if (p.numero_parcelas > 1) {
    return falhar(r, tentativas, 'Cartão parcelado no Asaas: faça o estorno pelo painel do Asaas e marque como feito.', false, ctx);
  }

  const valor = Number(r.valor_cliente);
  try {
    // Antes de pedir: um estorno anterior (timeout, painel do Asaas) já cobre o valor?
    const atual = await consultarCobranca(p.asaas_payment_id);
    const soma = somaEstornosAsaas(atual);
    if (atual.status === 'REFUNDED' || soma.feitos + soma.emAndamento >= valor - 0.005) {
      await aplicarCobranca(atual, { evento: null, eventoId: null, ocorridoEm: null });
      return { ok: true, situacao: (await carregar(r.id))?.status === 'concluido' ? 'concluido' : 'processando' };
    }

    const total = valor >= Number(p.valor) - 0.005 && soma.feitos === 0 && soma.emAndamento === 0;
    const resposta = await estornarCobrancaAsaas(p.asaas_payment_id, {
      valor: total ? null : valor,
      descricao: descricaoEstorno(r),
    });

    const { data: estorno } = await supabaseAdmin
      .from('pagamento_estorno')
      .insert({
        pagamento_id: p.id,
        valor,
        motivo: descricaoEstorno(r),
        origem: ORIGEM_ESTORNO[r.origem],
        status: 'em_andamento',
        solicitado_por: null,
        payload: resposta as unknown as Json,
      })
      .select('id')
      .maybeSingle();
    await supabaseAdmin
      .from('reembolso')
      .update({ pagamento_estorno_id: estorno?.id ?? null })
      .eq('id', r.id);

    // Aplica a cobrança devolvida (status "estorno em andamento" ou já estornada) e conclui se o
    // Asaas já marcou o estorno como feito.
    await aplicarCobranca(resposta, { evento: null, eventoId: null, ocorridoEm: null });
    const depois = await carregar(r.id);
    return { ok: true, situacao: depois?.status === 'concluido' ? 'concluido' : 'processando' };
  } catch (err) {
    // Timeout/rede: o estorno pode ter passado — a próxima tentativa confere antes de pedir de novo.
    const inconclusivo = err instanceof AsaasError && (err.status === 0 || err.status >= 500);
    const msg = inconclusivo
      ? `${mensagemErroAsaas(err)} A próxima tentativa confere no Asaas antes de pedir de novo.`
      : mensagemErroAsaas(err);
    return falhar(r, tentativas, msg, true, ctx);
  }
}

// ─── Conferência (processando) ───────────────────────────────────────────────

/**
 * Confere no gateway um reembolso `processando` (Pix aguardando o Asaas, ou tentativa que caiu no
 * meio): conclui, marca falha ou agenda nova conferência.
 */
export async function verificarReembolso(id: string, opts: { porAdmin?: boolean } = {}): Promise<ResultadoEstorno> {
  const ctx: Contexto = { porAdmin: !!opts.porAdmin };
  try {
    const r = await carregar(id);
    if (!r) return { ok: false, erro: 'Reembolso não encontrado.' };
    if (r.status === 'concluido') return { ok: true, situacao: 'concluido' };
    if (r.status !== 'processando') return { ok: false, erro: 'Só reembolsos em processamento são conferidos.' };
    const p = r.pagamento;
    if (!p) return falhar(r, r.tentativas, 'Reembolso sem pagamento vinculado.', false, ctx);

    if (p.gateway === 'pagarme') {
      // Cartão é síncrono: processando aqui = a tentativa caiu no meio. A Pagar.me diz se passou.
      const c = await conferirPagarme(r, p);
      if (c.situacao === 'estornado') return { ok: true, situacao: 'concluido' };
      if (c.status !== 'confirmado' && c.status !== 'recebido') {
        return falhar(
          r, r.tentativas,
          `A tentativa de estorno foi interrompida e o pagamento está "${c.status}" na Pagar.me. Confira o valor no painel da Pagar.me.`,
          false, ctx,
        );
      }
      return falhar(r, r.tentativas, 'A tentativa de estorno foi interrompida e a Pagar.me não mostra estorno.', true, ctx);
    }

    if (!p.asaas_payment_id) return falhar(r, r.tentativas, 'Pagamento sem cobrança no Asaas.', false, ctx);
    const cobranca = await consultarCobranca(p.asaas_payment_id);
    await aplicarCobranca(cobranca, { evento: null, eventoId: null, ocorridoEm: null });
    const depois = await carregar(r.id);
    if (!depois || depois.status !== 'processando') {
      return depois?.status === 'concluido' ? { ok: true, situacao: 'concluido' } : { ok: false, erro: 'O estorno não foi confirmado.' };
    }
    // Pedido de estorno sem registro no Asaas (caiu antes de chegar): tenta de novo.
    const soma = somaEstornosAsaas(cobranca);
    if (soma.feitos + soma.emAndamento < Number(r.valor_cliente) - 0.005 && cobranca.status !== 'REFUND_REQUESTED' && cobranca.status !== 'REFUND_IN_PROGRESS') {
      return falhar(r, r.tentativas, 'O Asaas não mostra o pedido de estorno.', true, ctx);
    }
    const dias = (Date.now() - new Date(r.solicitado_em).getTime()) / 86_400_000;
    if (dias > DIAS_SEM_CONFIRMACAO) {
      return falhar(r, r.tentativas, `O Asaas não confirmou o estorno em ${DIAS_SEM_CONFIRMACAO} dias. Confira no painel do Asaas.`, false, ctx);
    }
    await supabaseAdmin
      .from('reembolso')
      .update({ proxima_tentativa_em: minutos(60).toISOString() })
      .eq('id', r.id)
      .eq('status', 'processando');
    return { ok: true, situacao: 'processando' };
  } catch (err) {
    console.error('[reembolso] falha ao conferir', id, err instanceof Error ? err.message : err);
    await supabaseAdmin
      .from('reembolso')
      .update({ proxima_tentativa_em: minutos(60).toISOString() })
      .eq('id', id)
      .eq('status', 'processando');
    return { ok: false, erro: err instanceof AsaasError ? mensagemErroAsaas(err) : 'Não foi possível conferir agora.' };
  }
}

// ─── Lotes ───────────────────────────────────────────────────────────────────

/** Logo depois do cancelamento: estorna cada reembolso, um por vez. Nunca lança. */
export async function processarReembolsos(ids: string[]): Promise<void> {
  for (const id of ids) await processarReembolso(id);
}

export type ResumoReembolsosAgendados = { processados: number; conferidos: number };

/**
 * Job de pagamentos: pendentes esquecidos (o `after()` caiu), falhas com nova tentativa vencida e
 * processando com conferência vencida.
 */
export async function processarReembolsosAgendados(limite = 20): Promise<ResumoReembolsosAgendados> {
  const agora = new Date().toISOString();
  const cincoMinAtras = new Date(Date.now() - 5 * 60_000).toISOString();
  const [{ data: pendentes, error: e1 }, { data: falhas }, { data: processando }] = await Promise.all([
    supabaseAdmin.from('reembolso').select('id').eq('status', 'pendente').lte('solicitado_em', cincoMinAtras).limit(limite),
    supabaseAdmin.from('reembolso').select('id').eq('status', 'falhou').lte('proxima_tentativa_em', agora).limit(limite),
    supabaseAdmin.from('reembolso').select('id').eq('status', 'processando').lte('proxima_tentativa_em', agora).limit(limite),
  ]);
  if (e1) return { processados: 0, conferidos: 0 }; // sem a migration
  const tentar = [...(pendentes ?? []), ...(falhas ?? [])].map((r) => r.id);
  for (const id of tentar) await processarReembolso(id);
  for (const r of processando ?? []) await verificarReembolso(r.id);
  return { processados: tentar.length, conferidos: (processando ?? []).length };
}
