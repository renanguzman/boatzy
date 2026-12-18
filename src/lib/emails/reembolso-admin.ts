import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { formatarData, formatarDataHora } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { baseUrl, enviarEmail, esc, montarEmailHtml } from './layout';

/**
 * Alerta à equipe Boatzy (todos os admins) quando um reembolso automático falha e não há mais
 * tentativa automática agendada (SPEC §128): alguém precisa olhar a fila. Nunca lança.
 */
export async function notificarAdminsReembolsoFalhou(reembolsoId: string): Promise<void> {
  try {
    const [{ data: r }, { data: admins }] = await Promise.all([
      supabaseAdmin
        .from('reembolso')
        .select(`numero, valor_cliente, erro, tentativas, solicitado_em,
                 reserva:reserva!reembolso_reserva_id_fkey ( item_nome, data_reserva ),
                 pagamento:pagamento!reembolso_pagamento_id_fkey ( forma_pagamento, gateway )`)
        .eq('id', reembolsoId)
        .maybeSingle(),
      supabaseAdmin.from('user_roles').select('users ( name, email )').eq('role', 'admin'),
    ]);
    if (!r) return;
    const reserva = r.reserva as unknown as { item_nome: string; data_reserva: string } | null;
    const pagamento = r.pagamento as unknown as { forma_pagamento: string; gateway: string } | null;
    const forma = pagamento
      ? `${pagamento.forma_pagamento === 'pix' ? 'Pix' : 'Cartão'} · ${pagamento.gateway === 'pagarme' ? 'Pagar.me' : 'Asaas'}`
      : '—';
    const url = `${baseUrl()}/administrator/cancelamento/reembolsos`;

    for (const row of admins ?? []) {
      const admin = row.users as unknown as { name: string | null; email: string | null } | null;
      if (!admin?.email) continue;
      const html = montarEmailHtml({
        nome: admin.name ?? '',
        paragrafos: [
          `O estorno automático do <strong>reembolso #${r.numero}</strong> não deu certo e não há nova tentativa agendada.`,
          `Motivo: ${esc(r.erro ?? 'não informado')}`,
          'Confira na fila: tente de novo ou faça o estorno no painel do gateway e marque como feito.',
        ],
        blocos: [{
          titulo: 'Reembolso',
          linhas: [
            ['Passeio', reserva?.item_nome ?? '—'],
            ['Data do passeio', reserva?.data_reserva ? formatarData(reserva.data_reserva) : '—'],
            ['Valor ao cliente', formatCurrencyPrecise(Number(r.valor_cliente))],
            ['Pagamento', forma],
            ['Tentativas', String(r.tentativas)],
            ['Solicitado em', formatarDataHora(r.solicitado_em)],
          ],
        }],
        botao: { texto: 'Abrir a fila de reembolsos', url },
        rodape: 'Você recebeu este e-mail porque é administrador do Boatzy.',
      });
      await enviarEmail(admin.email, `Reembolso #${r.numero} precisa de atenção`, html, `reembolso falhou ${reembolsoId}`);
    }
  } catch (err) {
    console.error('[reembolso] falha ao avisar os admins', reembolsoId, err instanceof Error ? err.message : err);
  }
}
