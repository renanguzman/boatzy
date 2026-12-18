import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { formatarData } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { quemCancelouReserva, reembolsoDaReserva } from '@/lib/cancelamento/cancelar';
import { baseUrl, enviarEmail, esc, montarEmailHtml } from './layout';

/**
 * E-mails ao gestor sobre a reserva que não passam pelo pagamento online
 * (o aviso in-app correspondente é gravado pelo trigger `notificacao_reserva`,
 * SPEC §87). Carregam os dados pela reserva; falha no envio só é logada.
 */

type DadosReserva = {
  item_nome: string;
  data_reserva: string;
  data_fim_reserva: string | null;
  quantidade_pessoas: number;
  owner_id: string;
  roteiro: { nome: string } | null;
  cliente: { name: string | null } | null;
  gestor: { name: string | null; email: string | null } | null;
};

async function carregar(reservaId: string): Promise<DadosReserva | null> {
  const { data } = await supabaseAdmin
    .from('reserva')
    .select(
      `item_nome, data_reserva, data_fim_reserva, quantidade_pessoas, owner_id, roteiro ( nome ),
       cliente:users!reserva_cliente_id_fkey ( name )`,
    )
    .eq('id', reservaId)
    .maybeSingle();
  if (!data) return null;
  const { data: gestor } = await supabaseAdmin.from('users').select('name, email').eq('id', data.owner_id).maybeSingle();
  return { ...(data as unknown as Omit<DadosReserva, 'gestor'>), gestor: gestor ?? null };
}

function periodo(r: DadosReserva): string {
  return r.data_fim_reserva && r.data_fim_reserva !== r.data_reserva
    ? `${formatarData(r.data_reserva)} a ${formatarData(r.data_fim_reserva)}`
    : formatarData(r.data_reserva, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Cancelamento da reserva, para o gestor. C4 (SPEC §130): assunto e texto conforme quem cancelou —
 * cliente, o próprio gestor (comprovante), alguém da equipe, o suporte ou clima/autoridade.
 */
export async function emailGestorReservaCancelada(reservaId: string) {
  const r = await carregar(reservaId);
  if (!r) return;
  const item = r.roteiro?.nome ?? r.item_nome;
  const cliente = r.cliente?.name?.trim() || 'O cliente';
  // Reserva paga (SPEC §127): quanto volta ao cliente e quanto o gestor ainda recebe.
  const [reembolso, quem] = await Promise.all([reembolsoDaReserva(reservaId), quemCancelouReserva(reservaId)]);
  const por = quem?.por ?? 'cliente';
  const motivo = quem?.motivo ?? null;
  const data = formatarData(r.data_reserva);

  const cabecalho: Record<typeof por, { assunto: string; intro: string; rotuloMotivo: string }> = {
    cliente: {
      assunto: `Reserva cancelada pelo cliente — ${item} em ${data}`,
      intro: `<strong>${esc(cliente)}</strong> cancelou a reserva de <strong>${esc(item)}</strong> para <strong>${esc(periodo(r))}</strong>.`,
      rotuloMotivo: 'Motivo informado',
    },
    gestor: {
      assunto: `Você cancelou a reserva — ${item} em ${data}`,
      intro: `Você cancelou a reserva de <strong>${esc(cliente)}</strong> para <strong>${esc(item)}</strong> em <strong>${esc(periodo(r))}</strong>. O cliente já foi avisado.`,
      rotuloMotivo: 'Motivo enviado ao cliente',
    },
    equipe: {
      assunto: `Reserva cancelada pela sua equipe — ${item} em ${data}`,
      intro: `<strong>${esc(quem?.nome ?? 'Alguém da sua equipe')}</strong>, da sua equipe, cancelou a reserva de <strong>${esc(cliente)}</strong> para <strong>${esc(item)}</strong> em <strong>${esc(periodo(r))}</strong>. O cliente já foi avisado.`,
      rotuloMotivo: 'Motivo enviado ao cliente',
    },
    suporte: {
      assunto: `Reserva cancelada pelo suporte do Boatzy — ${item} em ${data}`,
      intro: `O suporte do Boatzy cancelou${quem?.emNomeDe === 'gestor' ? ', a seu pedido,' : quem?.emNomeDe === 'cliente' ? ', a pedido do cliente,' : ''} a reserva de <strong>${esc(cliente)}</strong> para <strong>${esc(item)}</strong> em <strong>${esc(periodo(r))}</strong>.`,
      rotuloMotivo: 'Motivo',
    },
    clima: {
      assunto: `Reserva cancelada por clima ou autoridade — ${item} em ${data}`,
      intro: `A reserva de <strong>${esc(cliente)}</strong> para <strong>${esc(item)}</strong> em <strong>${esc(periodo(r))}</strong> foi cancelada pelo suporte do Boatzy por condições do tempo ou ordem da autoridade marítima.`,
      rotuloMotivo: 'Motivo',
    },
  };
  const cab = cabecalho[por];

  const sobreValor = !reembolso
    ? ['Nenhum valor foi cobrado pelo Boatzy nesta reserva.']
    : [
        reembolso.valorCliente >= reembolso.valorPago
          ? `O cliente recebe de volta tudo o que pagou: <strong>${formatCurrencyPrecise(reembolso.valorCliente)}</strong>.`
          : `${por === 'cliente' ? 'Pela política de cancelamento da reserva, o' : 'O'} cliente recebe <strong>${formatCurrencyPrecise(reembolso.valorCliente)}</strong> de volta.`,
        reembolso.gestorMantido > 0
          ? `Você recebe <strong>${formatCurrencyPrecise(reembolso.gestorMantido)}</strong> no repasse, depois da data do passeio.`
          : 'Neste cancelamento não há valor a repassar para você.',
      ];
  const linhas: [string, string][] = [
    ['Cliente', cliente],
    ['Passeio', item],
    ['Data', periodo(r)],
    ['Pessoas', String(r.quantidade_pessoas)],
  ];
  if (motivo) linhas.push([cab.rotuloMotivo, motivo]);
  if (reembolso) {
    linhas.push(['Reembolso ao cliente', formatCurrencyPrecise(reembolso.valorCliente)], ['Você recebe', formatCurrencyPrecise(reembolso.gestorMantido)]);
  }
  await enviarEmail(
    r.gestor?.email,
    cab.assunto,
    montarEmailHtml({
      nome: r.gestor?.name ?? '',
      paragrafos: [cab.intro, ...sobreValor],
      blocos: [{ linhas }],
      botao: { texto: 'Ver no painel', url: `${baseUrl()}/painel/agendamentos/${reservaId}` },
      rodape: `Você recebe este e-mail porque é o gestor de ${item} no Boatzy.`,
    }),
    'reserva cancelada (gestor)',
    { reservaId, papel: 'gestor', tipo: 'reserva_cancelada' },
  );
}
