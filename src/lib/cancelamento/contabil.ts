import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';

/**
 * Efeitos do reembolso concluído no financeiro — Fase C3 (SPEC §129). O gatilho do banco já lança o
 * estorno contábil e ajusta a comissão do parceiro quando o reembolso conclui; isto refaz o que
 * faltou (falha no gatilho, recebimento lançado depois). Chamado pelo job de pagamentos e pela
 * conciliação. Nunca lança: devolve quantos efeitos aplicou (0 sem a migration).
 */
export async function processarEfeitosReembolsos(): Promise<number> {
  const { data, error } = await supabaseAdmin.rpc('processar_efeitos_reembolsos');
  if (error) {
    if (!/function .* does not exist|Could not find the function/i.test(error.message)) {
      console.error('[reembolso] falha ao refazer os efeitos financeiros', error.message);
    }
    return 0;
  }
  return Number(data ?? 0);
}
