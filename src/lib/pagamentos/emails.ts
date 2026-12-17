import 'server-only';

import { formatarData, formatarDataHora } from '@/lib/datas';
import { baseUrl, enviarEmail, esc, montarEmailHtml, type BlocoEmail } from '@/lib/emails/layout';
import { politicaEmailDaReserva } from '@/lib/emails/politica-reserva';
import type { Idioma } from '@/i18n/config';
import type { RegistroEmail } from '@/lib/comunicacao/registrar';
import type { ComunicacaoPapel } from '@/types/supabase';
import { contextoEmailCliente, html, idiomaDoClienteDaReserva, n } from '@/lib/emails/idioma';

/**
 * E-mails do fluxo de pagamento — layout padrão (`src/lib/emails/layout.ts`).
 * Falha no envio é logada e nunca interrompe o fluxo de pagamento.
 */

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (iso: string) => formatarData(iso);
const dataHoraBR = (iso: string) => formatarDataHora(iso);

function montarHtml(input: {
  nome: string;
  paragrafos: string[]; // HTML já escapado
  linhas: [string, string][]; // rótulo, valor (texto puro)
  botao?: { texto: string; url: string };
  rodape: string;
  /** Idioma do e-mail do cliente (gestor/admin: pt-BR). */
  lang?: string;
  saudacao?: (primeiroNome: string) => string;
  /** Política de cancelamento da reserva (SPEC §125.6) — bloco depois dos valores. */
  politica?: { bloco: BlocoEmail; nota: string } | null;
}): string {
  const { politica, ...resto } = input;
  return montarEmailHtml({
    ...resto,
    blocos: [{ linhas: input.linhas }, ...(politica ? [politica.bloco] : [])],
    aposBlocos: politica ? [politica.nota] : undefined,
  });
}

/** Contexto de tradução do e-mail ao cliente da reserva (idioma de `users.idioma`). */
async function cliente(reservaId: string | null | undefined) {
  const c = await contextoEmailCliente('EmailPagamento', await idiomaDoClienteDaReserva(reservaId));
  return { ...c, base: { lang: c.lang, saudacao: c.saudacao } };
}

const enviar = (to: string | null | undefined, subject: string, html: string, contexto: string, reg?: RegistroEmail) =>
  enviarEmail(to, subject, html, `pagamentos/${contexto}`, reg);

/** Registro na linha do tempo de comunicações da reserva (SPEC §96). */
const registro = (input: { reservaId?: string | null }, papel: ComunicacaoPapel, tipo: string): RegistroEmail | undefined =>
  input.reservaId ? { reservaId: input.reservaId, papel, tipo } : undefined;

export type DadosPedidoEmail = {
  reservaId: string;
  pedidoNumero: number;
  itemNome: string;
  dataReserva: string; // AAAA-MM-DD
  valorTotal: number;
  /** Cobrança avulsa do gestor (SPEC §34.16) — muda textos e links. */
  avulso?: { pedidoId: string; titulo: string } | null;
  /** Pagamento confirmado: valor cobrado e desconto Pix congelado (SPEC §124). */
  pago?: { valor: number; descontoPix: number; percentual: number } | null;
};

/** Desconto Pix vigente para o pedido — oferta no e-mail "pague até…" (SPEC §124). */
export type OfertaPixEmail = { percentual: number; valor: number; totalPix: number };

const urlCobranca = (pedidoId: string) => `${baseUrl()}/cobrancas/${pedidoId}`;
/** Rótulo do nº: "Pedido #1001" ou "Cobrança #1002". */
const rotuloNumero = (input: DadosPedidoEmail): [string, string] => [input.avulso ? 'Cobrança' : 'Pedido', `#${input.pedidoNumero}`];

/** Cliente: o gestor aceitou — pague até o prazo. */
export async function emailPagamentoPendente(
  input: DadosPedidoEmail & { para: string; nome: string; expiraEm: string; ofertaPix?: OfertaPixEmail | null },
) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  const prazo = c.dataHora(input.expiraEm);
  const num = [input.avulso ? t('rotulos.cobranca') : t('rotulos.pedido'), `#${input.pedidoNumero}`] as [string, string];
  if (input.avulso) {
    await enviar(
      input.para,
      t('pendenteAvulsa.assunto', { prazo }),
      montarHtml({
        ...c.base,
        nome: input.nome,
        paragrafos: [html(t('pendenteAvulsa.intro', { item: n(input.itemNome), titulo: n(input.avulso.titulo), prazo: n(prazo) }))],
        linhas: [num, [t('rotulos.dataPasseio'), c.data(input.dataReserva)], [t('rotulos.total'), c.moeda(input.valorTotal)]],
        botao: { texto: t('botoes.pagarAgora'), url: urlCobranca(input.avulso.pedidoId) },
        rodape: t('rodape.fez'),
      }),
      'cobranca avulsa pendente',
      registro(input, 'cliente', 'cobranca_avulsa'),
    );
    return;
  }
  await enviar(
    input.para,
    t('pendente.assunto', { prazo }),
    montarHtml({
      ...c.base,
      nome: input.nome,
      paragrafos: [
        html(t('pendente.intro', { item: n(input.itemNome), prazo: n(prazo) })),
        ...(input.ofertaPix && input.ofertaPix.valor > 0
          ? [html(t('pendente.ofertaPix', {
            percentual: n(c.numero(input.ofertaPix.percentual)),
            valor: n(c.moeda(input.ofertaPix.totalPix)),
            economia: n(c.moeda(input.ofertaPix.valor)),
          }))]
          : []),
        html(t('pendente.depois')),
      ],
      linhas: [
        num,
        [t('rotulos.dataPasseio'), c.data(input.dataReserva)],
        [t('rotulos.total'), c.moeda(input.valorTotal)],
        ...(input.ofertaPix && input.ofertaPix.valor > 0
          ? [[t('rotulos.noPix', { percentual: c.numero(input.ofertaPix.percentual) }), c.moeda(input.ofertaPix.totalPix)] as [string, string]]
          : []),
      ],
      botao: { texto: t('botoes.pagarAgora'), url: `${baseUrl()}/reservas/${input.reservaId}/pagar` },
      rodape: t('rodape.solicitou'),
    }),
    'pagamento pendente',
    registro(input, 'cliente', 'aguardando_pagamento'),
  );
}

/** Cliente: pagamento confirmado → reserva confirmada. */
export async function emailPagamentoConfirmado(input: DadosPedidoEmail & { para: string; nome: string }) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  const num = [input.avulso ? t('rotulos.cobranca') : t('rotulos.pedido'), `#${input.pedidoNumero}`] as [string, string];
  // Valor efetivamente pago (com o desconto Pix, quando houve — SPEC §124).
  const pago = input.pago;
  const linhas: [string, string][] = [
    num,
    [t('rotulos.dataPasseio'), c.data(input.dataReserva)],
    ...(pago && pago.descontoPix > 0
      ? [[t('rotulos.descontoPix', { percentual: c.numero(pago.percentual) }), `-${c.moeda(pago.descontoPix)}`] as [string, string]]
      : []),
    [t('rotulos.totalPago'), c.moeda(pago?.valor ?? input.valorTotal)],
  ];
  if (input.avulso) {
    await enviar(
      input.para,
      t('confirmadoAvulsa.assunto', { titulo: input.avulso.titulo }),
      montarHtml({
        ...c.base,
        nome: input.nome,
        paragrafos: [html(t('confirmadoAvulsa.intro', { titulo: n(input.avulso.titulo), item: n(input.itemNome) }))],
        linhas,
        botao: { texto: t('botoes.verComprovante'), url: urlCobranca(input.avulso.pedidoId) },
        rodape: t('rodape.fez'),
      }),
      'cobranca avulsa paga',
      registro(input, 'cliente', 'pagamento_aprovado'),
    );
    return;
  }
  await enviar(
    input.para,
    t('confirmado.assunto'),
    montarHtml({
      ...c.base,
      nome: input.nome,
      paragrafos: [html(t('confirmado.intro', { item: n(input.itemNome) }))],
      linhas,
      politica: await politicaEmailDaReserva(input.reservaId, c.lang as Idioma),
      botao: { texto: t('botoes.verComprovante'), url: `${baseUrl()}/minhas-reservas/${input.reservaId}#comprovante` },
      rodape: t('rodape.fez'),
    }),
    'pagamento confirmado',
    registro(input, 'cliente', 'pagamento_aprovado'),
  );
}

/** Gestor: o cliente pagou — reserva confirmada. */
export async function emailReservaPaga(input: DadosPedidoEmail & { para: string; nome: string; clienteNome: string; valorItens: number }) {
  if (input.avulso) {
    await enviar(
      input.para,
      `Cobrança paga — ${input.avulso.titulo}`,
      montarHtml({
        nome: input.nome,
        paragrafos: [
          `<strong>${esc(input.clienteNome)}</strong> pagou a cobrança <strong>${esc(input.avulso.titulo)}</strong>, referente a <strong>${esc(input.itemNome)}</strong>.`,
          'O repasse segue as mesmas regras do pagamento da reserva.',
        ],
        linhas: [
          rotuloNumero(input),
          ['Data do passeio', dataBR(input.dataReserva)],
          ['Seu valor', brl(input.valorItens)],
        ],
        botao: botaoPainel(input.reservaId),
        rodape: RODAPE_GESTOR,
      }),
      'gestor cobranca avulsa paga',
      registro(input, 'gestor', 'pagamento_aprovado'),
    );
    return;
  }
  await enviar(
    input.para,
    `Reserva paga — ${input.itemNome} em ${dataBR(input.dataReserva)}`,
    montarHtml({
      nome: input.nome,
      paragrafos: [
        `<strong>${esc(input.clienteNome)}</strong> concluiu o pagamento. A reserva de <strong>${esc(input.itemNome)}</strong> está <strong>confirmada</strong>.`,
        'O repasse do seu valor é feito após o passeio, depois que você confirmar no painel que ele foi realizado.',
      ],
      linhas: [
        ['Pedido', `#${input.pedidoNumero}`],
        ['Data do passeio', dataBR(input.dataReserva)],
        ['Seu valor', brl(input.valorItens)],
      ],
      politica: await politicaEmailDaReserva(input.reservaId, 'pt-BR', { gestor: true }),
      botao: { texto: 'Ver no painel', url: `${baseUrl()}/painel/agendamentos/${input.reservaId}` },
      rodape: 'Você recebe este e-mail porque é gestor no Boatzy.',
    }),
    'reserva paga',
    registro(input, 'gestor', 'pagamento_aprovado'),
  );
}

/** Cliente: o prazo de pagamento acabou. */
export async function emailPedidoExpirado(input: DadosPedidoEmail & { para: string; nome: string }) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  const num = [input.avulso ? t('rotulos.cobranca') : t('rotulos.pedido'), `#${input.pedidoNumero}`] as [string, string];
  const linhas: [string, string][] = [num, [t('rotulos.dataPasseio'), c.data(input.dataReserva)]];
  if (input.avulso) {
    await enviar(
      input.para,
      t('expiradoAvulsa.assunto', { titulo: input.avulso.titulo }),
      montarHtml({
        ...c.base,
        nome: input.nome,
        paragrafos: [html(t('expiradoAvulsa.intro', { titulo: n(input.avulso.titulo), item: n(input.itemNome) })), html(t('expiradoAvulsa.duvidas'))],
        linhas,
        botao: { texto: t('botoes.verReserva'), url: `${baseUrl()}/minhas-reservas/${input.reservaId}` },
        rodape: t('rodape.fez'),
      }),
      'cobranca avulsa expirada',
      registro(input, 'cliente', 'cobranca_avulsa'),
    );
    return;
  }
  await enviar(
    input.para,
    t('expirado.assunto'),
    montarHtml({
      ...c.base,
      nome: input.nome,
      paragrafos: [html(t('expirado.intro', { item: n(input.itemNome) })), html(t('expirado.nova'))],
      linhas,
      botao: { texto: t('botoes.buscarPasseios'), url: `${baseUrl()}/buscar` },
      rodape: t('rodape.solicitou'),
    }),
    'pedido expirado',
    registro(input, 'cliente', 'reserva_expirada'),
  );
}

/** Cliente: cartão negado / reprovado na análise — ainda dá para pagar até o prazo. */
export async function emailPagamentoRecusado(input: DadosPedidoEmail & { para: string; nome: string; expiraEm: string | null }) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  const prazo = input.expiraEm ? c.dataHora(input.expiraEm) : null;
  const num = [input.avulso ? t('rotulos.cobranca') : t('rotulos.pedido'), `#${input.pedidoNumero}`] as [string, string];
  if (input.avulso) {
    await enviar(
      input.para,
      t('recusado.assunto'),
      montarHtml({
        ...c.base,
        nome: input.nome,
        paragrafos: [
          html(t('recusadoAvulsa.intro', { titulo: n(input.avulso.titulo) })),
          html(prazo ? t('recusadoAvulsa.ainda', { prazo: n(prazo) }) : t('recusadoAvulsa.tente')),
        ],
        linhas: [num, [t('rotulos.total'), c.moeda(input.valorTotal)]],
        botao: { texto: t('botoes.tentarNovamente'), url: urlCobranca(input.avulso.pedidoId) },
        rodape: t('rodape.fez'),
      }),
      'cobranca avulsa recusada',
      registro(input, 'cliente', 'pagamento_recusado'),
    );
    return;
  }
  await enviar(
    input.para,
    t('recusado.assunto'),
    montarHtml({
      ...c.base,
      nome: input.nome,
      paragrafos: [
        html(t('recusado.intro', { item: n(input.itemNome) })),
        html(prazo ? t('recusado.continua', { prazo: n(prazo) }) : t('recusado.tente')),
      ],
      linhas: [num, [t('rotulos.dataPasseio'), c.data(input.dataReserva)], [t('rotulos.total'), c.moeda(input.valorTotal)]],
      botao: { texto: t('botoes.tentarNovamente'), url: `${baseUrl()}/reservas/${input.reservaId}/pagar` },
      rodape: t('rodape.solicitou'),
    }),
    'pagamento recusado',
    registro(input, 'cliente', 'pagamento_recusado'),
  );
}

/** Cliente: estorno total ou parcial do pedido. */
export async function emailReembolso(input: DadosPedidoEmail & { para: string; nome: string; parcial: boolean }) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  const intro = input.avulso
    ? t(input.parcial ? 'reembolso.avulsaParcial' : 'reembolso.avulsaTotal', { titulo: n(input.avulso.titulo) })
    : t(input.parcial ? 'reembolso.pedidoParcial' : 'reembolso.pedidoTotal', { item: n(input.itemNome) });
  await enviar(
    input.para,
    t(input.parcial ? 'reembolso.assuntoParcial' : 'reembolso.assuntoTotal'),
    montarHtml({
      ...c.base,
      nome: input.nome,
      paragrafos: [html(intro), html(t('reembolso.prazo'))],
      linhas: [
        [input.avulso ? t('rotulos.cobranca') : t('rotulos.pedido'), `#${input.pedidoNumero}`],
        [t('rotulos.dataPasseio'), c.data(input.dataReserva)],
        [t('rotulos.totalPedido'), c.moeda(input.valorTotal)],
      ],
      botao: input.avulso
        ? { texto: t('botoes.verCobranca'), url: urlCobranca(input.avulso.pedidoId) }
        : { texto: t('botoes.verReserva'), url: `${baseUrl()}/minhas-reservas/${input.reservaId}#comprovante` },
      rodape: t('rodape.fez'),
    }),
    'reembolso',
    registro(input, 'cliente', 'reembolso'),
  );
}

/* ── Gestor: status de pagamento que dependem do cliente (SPEC §87) ── */

type DadosGestorEmail = DadosPedidoEmail & { para: string; nome: string; clienteNome: string };

const botaoPainel = (reservaId: string) => ({ texto: 'Ver no painel', url: `${baseUrl()}/painel/agendamentos/${reservaId}` });
const RODAPE_GESTOR = 'Você recebe este e-mail porque é gestor no Boatzy.';

/** Gestor: o cliente não pagou dentro do prazo — a data voltou a ficar livre. */
export async function emailGestorPedidoExpirado(input: DadosGestorEmail) {
  if (input.avulso) {
    await enviar(
      input.para,
      `Cobrança não paga no prazo — ${input.avulso.titulo}`,
      montarHtml({
        nome: input.nome,
        paragrafos: [
          `<strong>${esc(input.clienteNome)}</strong> não pagou a cobrança <strong>${esc(input.avulso.titulo)}</strong> (referente a <strong>${esc(input.itemNome)}</strong>) dentro do prazo, e ela foi encerrada.`,
          'Se ainda quiser cobrar, emita uma nova cobrança no detalhe da reserva.',
        ],
        linhas: [rotuloNumero(input), ['Data do passeio', dataBR(input.dataReserva)]],
        botao: botaoPainel(input.reservaId),
        rodape: RODAPE_GESTOR,
      }),
      'gestor cobranca avulsa expirada',
      registro(input, 'gestor', 'cobranca_avulsa'),
    );
    return;
  }
  await enviar(
    input.para,
    `Pagamento não feito no prazo — ${input.itemNome} em ${dataBR(input.dataReserva)}`,
    montarHtml({
      nome: input.nome,
      paragrafos: [
        `<strong>${esc(input.clienteNome)}</strong> não pagou <strong>${esc(input.itemNome)}</strong> dentro do prazo, e a solicitação expirou.`,
        'A data voltou a ficar disponível para outras reservas. Nenhum valor foi cobrado do cliente.',
      ],
      linhas: [
        ['Pedido', `#${input.pedidoNumero}`],
        ['Data do passeio', dataBR(input.dataReserva)],
      ],
      botao: botaoPainel(input.reservaId),
      rodape: RODAPE_GESTOR,
    }),
    'gestor pedido expirado',
    registro(input, 'gestor', 'reserva_expirada'),
  );
}

/** Gestor: o pagamento do cliente foi recusado — ele ainda pode pagar até o prazo. */
export async function emailGestorPagamentoRecusado(input: DadosGestorEmail & { expiraEm: string | null }) {
  await enviar(
    input.para,
    `Pagamento do cliente recusado — ${input.itemNome} em ${dataBR(input.dataReserva)}`,
    montarHtml({
      nome: input.nome,
      paragrafos: [
        `O pagamento de <strong>${esc(input.clienteNome)}</strong> para <strong>${esc(input.avulso?.titulo ?? input.itemNome)}</strong> não foi aprovado pela operadora.`,
        input.avulso
          ? (input.expiraEm ? `O cliente ainda pode pagar até <strong>${esc(dataHoraBR(input.expiraEm))}</strong>.` : 'O cliente ainda pode tentar novamente.')
          : input.expiraEm
          ? `A data continua segurada até <strong>${esc(dataHoraBR(input.expiraEm))}</strong>: o cliente pode tentar com outro cartão ou pagar por Pix. Se não pagar, a solicitação expira sozinha.`
          : 'O cliente pode tentar com outro cartão ou pagar por Pix.',
      ],
      linhas: [
        ['Pedido', `#${input.pedidoNumero}`],
        ['Data do passeio', dataBR(input.dataReserva)],
        ['Total', brl(input.valorTotal)],
      ],
      botao: botaoPainel(input.reservaId),
      rodape: RODAPE_GESTOR,
    }),
    'gestor pagamento recusado',
    registro(input, 'gestor', 'pagamento_recusado'),
  );
}

/** Gestor: o pedido do cliente foi estornado (total ou parcial). */
export async function emailGestorReembolso(input: DadosGestorEmail & { parcial: boolean }) {
  await enviar(
    input.para,
    `${input.parcial ? 'Reembolso parcial' : 'Reembolso'} ao cliente — ${input.itemNome} em ${dataBR(input.dataReserva)}`,
    montarHtml({
      nome: input.nome,
      paragrafos: [
        input.avulso
          ? `${input.parcial ? 'Parte do valor' : 'O valor'} da cobrança <strong>${esc(input.avulso.titulo)}</strong> de <strong>${esc(input.clienteNome)}</strong> foi estornado ao cliente.`
          : `${input.parcial ? 'Parte do valor' : 'O valor'} do pedido de <strong>${esc(input.clienteNome)}</strong> para <strong>${esc(input.itemNome)}</strong> foi estornado ao cliente.`,
        'Se tiver dúvidas sobre o reembolso ou o repasse, fale com o suporte do Boatzy.',
      ],
      linhas: [
        ['Pedido', `#${input.pedidoNumero}`],
        ['Data do passeio', dataBR(input.dataReserva)],
        ['Total do pedido', brl(input.valorTotal)],
      ],
      botao: botaoPainel(input.reservaId),
      rodape: RODAPE_GESTOR,
    }),
    'gestor reembolso',
    registro(input, 'gestor', 'reembolso'),
  );
}

/* ── Cobrança avulsa (SPEC §34.16) ── */

/** Cliente: o gestor emitiu uma cobrança avulsa — itens já com a taxa embutida. */
export async function emailCobrancaAvulsaCriada(input: {
  /** Reserva de origem — registra o envio na linha do tempo da reserva. */
  reservaId?: string | null;
  para: string;
  nome: string;
  gestorNome: string;
  pedidoId: string;
  pedidoNumero: number;
  titulo: string;
  itemNome: string;
  dataReserva: string;
  itens: { descricao: string; quantidade: number; valor: number }[];
  valorTotal: number;
  expiraEm: string;
  mensagem: string | null;
}) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  const prazo = c.dataHora(input.expiraEm);
  const qtd = (q: number) => (q === 1 ? '' : `${q.toLocaleString(c.idioma)} × `);
  await enviar(
    input.para,
    t('avulsaCriada.assunto', { titulo: input.titulo, prazo }),
    montarEmailHtml({
      lang: c.lang,
      saudacao: c.saudacao,
      nome: input.nome,
      paragrafos: [
        html(t('avulsaCriada.intro', { gestor: n(input.gestorNome), item: n(input.itemNome), data: c.data(input.dataReserva), titulo: n(input.titulo) })),
        ...(input.mensagem ? [html(t('avulsaCriada.recado', { texto: input.mensagem }))] : []),
        html(t('avulsaCriada.pague', { prazo: n(prazo) })),
      ],
      blocos: [
        { titulo: t('rotulos.itens'), linhas: input.itens.map((i): [string, string] => [`${qtd(i.quantidade)}${i.descricao}`, c.moeda(i.valor)]) },
        { linhas: [[t('rotulos.cobranca'), `#${input.pedidoNumero}`], [t('rotulos.total'), c.moeda(input.valorTotal)]], destacarUltima: true },
      ],
      botao: { texto: t('botoes.pagarAgora'), url: urlCobranca(input.pedidoId) },
      rodape: t('rodape.fez'),
    }),
    'cobranca avulsa criada',
    registro(input, 'cliente', 'cobranca_avulsa'),
  );
}

/** Cliente: o gestor cancelou a cobrança avulsa. */
export async function emailCobrancaAvulsaCancelada(input: DadosPedidoEmail & { para: string; nome: string; avulso: { pedidoId: string; titulo: string } }) {
  const c = await cliente(input.reservaId);
  const { t } = c;
  await enviar(
    input.para,
    t('avulsaCancelada.assunto', { titulo: input.avulso.titulo }),
    montarHtml({
      ...c.base,
      nome: input.nome,
      paragrafos: [html(t('avulsaCancelada.intro', { titulo: n(input.avulso.titulo), item: n(input.itemNome) }))],
      linhas: [[t('rotulos.cobranca'), `#${input.pedidoNumero}`], [t('rotulos.dataPasseio'), c.data(input.dataReserva)]],
      botao: { texto: t('botoes.verReserva'), url: `${baseUrl()}/minhas-reservas/${input.reservaId}` },
      rodape: t('rodape.fez'),
    }),
    'cobranca avulsa cancelada',
    registro(input, 'cliente', 'cobranca_avulsa'),
  );
}
