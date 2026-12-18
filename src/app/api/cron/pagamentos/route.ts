import { NextResponse } from 'next/server';
import { reprocessarPendentes } from '@/lib/asaas/eventos';
import { reprocessarPendentesPagarme } from '@/lib/pagarme/eventos';
import { lerPagarmeConfig } from '@/lib/pagarme/config';
import { expirarPedidosVencidos } from '@/lib/pagamentos/pedidos';
import { processarReembolsosAgendados } from '@/lib/cancelamento/estorno';
import { processarEfeitosReembolsos } from '@/lib/cancelamento/contabil';

// Job agendado dos pagamentos (Vercel Cron, ver vercel.json; futuramente o
// agendador do Supabase a cada ~10 min):
//   1) reprocessa eventos de webhook do Asaas e da Pagar.me (cartão, SPEC §109)
//      pendentes/com erro/travados —
//      antes da expiração, para um pagamento já confirmado não virar "expirado";
//   2) expira pedidos com prazo de pagamento vencido (remove as cobranças no
//      Asaas e libera a data);
//   3) reembolsos de cancelamento (SPEC §128): estorna os pendentes esquecidos,
//      tenta de novo as falhas agendadas e confere no Asaas os Pix em processamento;
//   4) efeitos financeiros dos reembolsos concluídos que faltaram (SPEC §129): estorno
//      contábil e comissão de parceiro proporcional.
// Protegido por CRON_SECRET, no mesmo padrão de /api/cron/notificar-conversas.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function autorizado(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // sem secret configurado, não roda (fail-safe)
  const auth = request.headers.get('authorization');
  return auth === `Bearer ${secret}`;
}

async function handler(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    const webhooks = await reprocessarPendentes();
    const webhooksPagarme = lerPagarmeConfig().ok ? await reprocessarPendentesPagarme() : null;
    const pedidosExpirados = await expirarPedidosVencidos();
    const reembolsos = await processarReembolsosAgendados();
    const efeitosReembolso = await processarEfeitosReembolsos();
    return NextResponse.json({ ok: true, webhooks, webhooksPagarme, pedidosExpirados, reembolsos, efeitosReembolso });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'erro';
    console.error('[cron/pagamentos]', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

// A Vercel aciona via GET; POST fica disponível para testes manuais.
export const GET = handler;
export const POST = handler;
