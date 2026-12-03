import 'server-only';

import { IDIOMA_PADRAO } from '@/i18n/config';
import { baseUrl, enviarEmail, montarEmailHtml } from './layout';
import { contextoEmailCliente, html, idiomaDoClienteDaReserva, n } from './idioma';

/**
 * E-mail gentil ao cliente quando o gestor recusa a solicitação de reserva —
 * inclusive quando a data foi ocupada por outra reserva do mesmo barco (o
 * gestor decide qual pedido aceitar; os demais recebem este aviso). Nenhum
 * valor é cobrado de uma solicitação pendente, e o e-mail convida o cliente a
 * escolher outra data no mesmo roteiro. No idioma do cliente (SPEC §112). Falha no envio só é logada.
 */
export async function emailReservaRecusada(input: {
  /** Registra o envio na linha do tempo de comunicações da reserva (SPEC §96). */
  reservaId: string;
  para: string | null | undefined;
  nome: string;
  itemNome: string;
  /** Roteiro da reserva — o botão leva ao calendário dele. null = reserva de embarcação. */
  roteiroId: string | null;
  dataReserva: string; // AAAA-MM-DD
  dataFimReserva: string | null;
  /** Mensagem que o gestor escreveu ao recusar (opcional). */
  observacao: string | null;
}) {
  const c = await contextoEmailCliente('EmailReserva', await idiomaDoClienteDaReserva(input.reservaId).catch(() => IDIOMA_PADRAO));
  const { t } = c;
  const periodo = input.dataFimReserva && input.dataFimReserva !== input.dataReserva
    ? `${c.data(input.dataReserva)} ${t('ate')} ${c.data(input.dataFimReserva)}`
    : c.data(input.dataReserva, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

  const paragrafos = [
    html(t('recusada.intro', { item: n(input.itemNome), periodo: n(periodo) })),
    ...(input.observacao ? [html(t('recusada.recado', { texto: input.observacao }))] : []),
    html(t('recusada.tranquilo')),
  ];

  const url = input.roteiroId ? `${baseUrl()}/roteiros/${input.roteiroId}` : `${baseUrl()}/buscar`;
  await enviarEmail(
    input.para,
    t('recusada.assunto'),
    montarEmailHtml({
      lang: c.lang,
      saudacao: c.saudacao,
      nome: input.nome,
      paragrafos,
      blocos: [{ linhas: [[t('rotulos.passeio'), input.itemNome], [t('rotulos.dataSolicitada'), periodo]] }],
      botao: { texto: input.roteiroId ? t('botoes.outrasDatas') : t('botoes.buscarPasseios'), url },
      rodape: t('rodape.solicitou'),
    }),
    'reserva recusada',
    { reservaId: input.reservaId, papel: 'cliente', tipo: 'reserva_recusada' },
  );
}
