import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import type { Database } from '@/types/supabase';

export type FormaPagamento = Database['public']['Tables']['forma_pagamento']['Row'];
export type FinanceiroConfig = Database['public']['Tables']['financeiro_config']['Row'];

/** Formas de pagamento em ordem de exibição (inclui as inativas — filtre `ativo` no checkout). */
export async function getFormasPagamento(): Promise<FormaPagamento[]> {
  const { data, error } = await supabaseAdmin.from('forma_pagamento').select('*').order('ordem');
  if (error) throw new Error(`Falha ao ler formas de pagamento: ${error.message}`);
  return data ?? [];
}

/** Parâmetros do financeiro (singleton criado pela migration 20260930b). */
export async function getFinanceiroConfig(): Promise<FinanceiroConfig> {
  const { data, error } = await supabaseAdmin.from('financeiro_config').select('*').eq('singleton', true).single();
  if (error || !data) throw new Error(`Falha ao ler financeiro_config: ${error?.message ?? 'sem registro'}`);
  return data;
}

/** Acréscimo (%) por nº de parcelas — juros do cartão pagos pelo cliente (SPEC §109). */
export async function getTabelaJuros(): Promise<Record<number, number>> {
  const { data, error } = await supabaseAdmin.from('forma_pagamento_juros').select('parcelas, acrescimo_percentual');
  if (error) throw new Error(`Falha ao ler a tabela de juros: ${error.message}`);
  return Object.fromEntries((data ?? []).map((l) => [l.parcelas, Number(l.acrescimo_percentual)]));
}

/**
 * Desconto (%) do Pix configurado no admin (SPEC §124), para exibir nas telas.
 * 0 se o Pix está desligado, sem desconto, se o aceite não gera cobrança
 * ("Exigir pagamento no aceite" desligado) ou se a migration ainda não foi
 * aplicada (nunca quebra a tela). O checkout calcula pelas formas do pedido.
 */
export async function getDescontoPixPercentual(): Promise<number> {
  const [{ data, error }, { data: cfg }] = await Promise.all([
    supabaseAdmin.from('forma_pagamento').select('ativo, desconto_percentual').eq('codigo', 'pix').maybeSingle(),
    supabaseAdmin.from('financeiro_config').select('exigir_pagamento').eq('singleton', true).maybeSingle(),
  ]);
  if (error || !data || !data.ativo || !cfg?.exigir_pagamento) return 0;
  return Math.max(0, Number(data.desconto_percentual) || 0);
}
