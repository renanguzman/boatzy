import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import type { RegraComissao } from '@/lib/parceiros';

/** Comissão padrão de parceiro (`financeiro_config`) — vale quando o parceiro não tem comissão própria. */
export async function getComissaoPadraoParceiro(): Promise<RegraComissao> {
  const { data } = await supabaseAdmin
    .from('financeiro_config')
    .select('parceiro_comissao_padrao_tipo, parceiro_comissao_padrao_valor')
    .eq('singleton', true)
    .maybeSingle();
  return {
    tipo: data?.parceiro_comissao_padrao_tipo ?? 'fixa',
    valor: data?.parceiro_comissao_padrao_valor != null ? Number(data.parceiro_comissao_padrao_valor) : null,
  };
}

/**
 * Cria as comissões dos pedidos de reserva pagos com parceiro (e calcula as que estavam sem regra).
 * Idempotente e barata; chamada ao abrir as telas financeiras. Falha só é logada — a tela segue com
 * o que já existe.
 */
export async function sincronizarComissoesParceiro(): Promise<void> {
  const { error } = await supabaseAdmin.rpc('sincronizar_comissoes_parceiro');
  if (error) console.error('[parceiros] falha ao sincronizar comissões:', error.message);
}
