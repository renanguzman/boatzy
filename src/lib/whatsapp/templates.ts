/**
 * Templates do WhatsApp que o Boatzy envia (SPEC §110.3). Os nomes, categorias, idiomas e a
 * ordem das variáveis daqui precisam bater EXATAMENTE com os modelos aprovados na Meta (criados
 * no RG Contact ou no WhatsApp Manager). Mudou o modelo lá → muda aqui.
 *
 * Variáveis são posicionais ({{1}}, {{2}}…). A Meta recusa parâmetro vazio, com quebra de linha,
 * tab ou mais de 4 espaços seguidos — `texto()` normaliza.
 */
import { formatarData, formatarDataHora, opcoesHora } from '@/lib/datas';
import { formatCurrencyPrecise } from '@/lib/utils';
import { IDIOMA_PADRAO, LOCALE_INTL, isIdioma, type Idioma } from '@/i18n/config';
import type { ComponenteTemplate } from './cliente';
import type { MarcoLembrete } from '@/lib/comunicacao/agenda';

/** Código de idioma da Meta por idioma do site. */
const IDIOMA_META: Record<Idioma, string> = { 'pt-BR': 'pt_BR', 'en-US': 'en_US', es: 'es' };

type DefinicaoTemplate = {
  nome: string;
  categoria: 'AUTHENTICATION' | 'UTILITY';
  /** Idiomas aprovados na Meta; os demais caem no primeiro da lista. */
  idiomas: Idioma[];
};

// 29/11/2026: todos cadastrados na Meta só em pt_BR — cliente en-US/es recebe em português. Ao aprovar as
// traduções (mesmo nome, mesmas variáveis e botões), acrescente 'en-US' / 'es' em `idiomas`.
export const TEMPLATES_WHATSAPP = {
  codigoVerificacao: { nome: 'boatzy_codigo_verificacao', categoria: 'AUTHENTICATION', idiomas: ['pt-BR'] },
  lembreteClienteD1: { nome: 'boatzy_lembrete_cliente_d1', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  lembreteClienteDia: { nome: 'boatzy_lembrete_cliente_dia', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  lembreteGestorD1: { nome: 'boatzy_lembrete_gestor_d1', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  lembreteGestorDia: { nome: 'boatzy_lembrete_gestor_dia', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  reservaSolicitadaGestor: { nome: 'boatzy_reserva_solicitada_gestor', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  reservaAceitaCliente: { nome: 'boatzy_reserva_aceita_cliente', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  reservaConfirmadaCliente: { nome: 'boatzy_reserva_confirmada_cliente', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  reservaRecusadaCliente: { nome: 'boatzy_reserva_recusada_cliente', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  avaliacaoPasseioCliente: { nome: 'boatzy_avaliacao_passeio_cliente', categoria: 'UTILITY', idiomas: ['pt-BR'] },
  pagamentoConfirmadoGestor: { nome: 'boatzy_pagamento_confirmado_gestor', categoria: 'UTILITY', idiomas: ['pt-BR'] },
} as const satisfies Record<string, DefinicaoTemplate>;

export type ChaveTemplate = keyof typeof TEMPLATES_WHATSAPP;

/** Idioma do usuário (users.idioma) → { idioma do site usado, código da Meta } aceito pelo template. */
export function idiomaDoTemplate(chave: ChaveTemplate, idiomaUsuario: string | null | undefined): { idioma: Idioma; meta: string } {
  const aceitos: readonly Idioma[] = TEMPLATES_WHATSAPP[chave].idiomas;
  const idioma = isIdioma(idiomaUsuario) && aceitos.includes(idiomaUsuario) ? idiomaUsuario : (aceitos[0] ?? IDIOMA_PADRAO);
  return { idioma, meta: IDIOMA_META[idioma] };
}

function texto(valor: string | number | null | undefined, max = 200): string {
  const limpo = String(valor ?? '').replace(/\s+/g, ' ').trim();
  if (!limpo) return '—';
  return limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo;
}

const corpo = (...valores: (string | number | null | undefined)[]): ComponenteTemplate => ({
  type: 'body',
  parameters: valores.map((v) => ({ type: 'text' as const, text: texto(v) })),
});

/**
 * Cabeçalho IMAGE dos templates que o têm na Meta (confirmado em 02/12/2026 com testes reais): a Meta recusa o envio
 * (#132012/#132018) se o cabeçalho faltar ou sobrar. A imagem precisa ser pública — por isso sempre o domínio de produção,
 * mesmo em localhost.
 */
const URL_IMAGEM_CABECALHO = 'https://boatzy.app/images/whatsapp/boatzy-whatsapp-header.jpg';
const cabecalho = (): ComponenteTemplate => ({
  type: 'header',
  parameters: [{ type: 'image', image: { link: URL_IMAGEM_CABECALHO } }],
});

/** Botão de URL dinâmica (índice 0): a parte variável da URL do modelo. */
const botaoUrl = (sufixo: string): ComponenteTemplate => ({
  type: 'button',
  sub_type: 'url',
  index: '0',
  parameters: [{ type: 'text', text: sufixo }],
});

// ─── Código de verificação (AUTHENTICATION, botão "Copiar código") ───────────────────────────
// Corpo fixo da Meta: "*{{1}}* é seu código de verificação." (+ aviso de segurança e validade).
// O botão de copiar código também recebe o código, como parâmetro de botão 'url' índice 0.
export function componentesCodigoVerificacao(codigo: string): ComponenteTemplate[] {
  return [corpo(codigo), botaoUrl(codigo)];
}

// ─── Lembretes do passeio (UTILITY) ──────────────────────────────────────────────────────────

const SEM_HORARIO: Record<Idioma, string> = {
  'pt-BR': 'a confirmar com o proprietário',
  'en-US': 'to be confirmed with the owner',
  es: 'a confirmar con el propietario',
};
const SEM_EMBARQUE: Record<Idioma, string> = {
  'pt-BR': 'veja os detalhes da reserva',
  'en-US': 'see your booking details',
  es: 'consulta los detalles de la reserva',
};

function horario(hhmm: string | null | undefined, idioma: Idioma): string {
  const m = /^(\d{2}):(\d{2})/.exec(hhmm ?? '');
  if (!m) return SEM_HORARIO[idioma];
  return new Date(Date.UTC(2026, 0, 1, Number(m[1]), Number(m[2])))
    .toLocaleTimeString(LOCALE_INTL[idioma], { ...opcoesHora(idioma), timeZone: 'UTC' });
}

/** "sábado, 06/12" / "Saturday, 12/06" / "sábado, 06/12". */
function dataCurta(dataISO: string, idioma: Idioma): string {
  return formatarData(dataISO, { weekday: 'long', day: '2-digit', month: '2-digit' }, idioma);
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] || nome;

export type DadosLembreteWhatsapp = {
  reservaId: string;
  passeio: string;
  dataReserva: string;
  horarioSaida: string | null;
  /** Ponto de embarque (endereço numa linha) ou origem. */
  embarque: string | null;
  cliente: { nome: string; idioma: string | null };
  gestor: { nome: string };
  pessoas: number;
};

/**
 * Cliente — boatzy_lembrete_cliente_d1 (pt_BR/en_US/es):
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} data · {{4}} horário de saída · {{5}} ponto de embarque
 *   botão URL: https://boatzy.app/minhas-reservas/{{1}}  ← id da reserva
 * Cliente — boatzy_lembrete_cliente_dia:
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} horário de saída · {{4}} ponto de embarque
 *   botão URL: https://boatzy.app/minhas-reservas/{{1}}
 */
export function lembreteCliente(marco: MarcoLembrete, d: DadosLembreteWhatsapp) {
  const chave: ChaveTemplate = marco === 'd1' ? 'lembreteClienteD1' : 'lembreteClienteDia';
  const { idioma, meta } = idiomaDoTemplate(chave, d.cliente.idioma);
  const nome = primeiroNome(d.cliente.nome);
  const embarque = d.embarque || SEM_EMBARQUE[idioma];
  const hora = horario(d.horarioSaida, idioma);
  const body = marco === 'd1'
    ? corpo(nome, d.passeio, dataCurta(d.dataReserva, idioma), hora, embarque)
    : corpo(nome, d.passeio, hora, embarque);
  // D-1 não tem cabeçalho; o do dia tem.
  const componentes = marco === 'd1' ? [body, botaoUrl(d.reservaId)] : [cabecalho(), body, botaoUrl(d.reservaId)];
  return { template: TEMPLATES_WHATSAPP[chave].nome, idioma: meta, componentes };
}

/**
 * Gestor — boatzy_lembrete_gestor_d1 (pt_BR):
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} data · {{4}} horário de saída · {{5}} cliente · {{6}} nº de pessoas
 *   botão URL: https://boatzy.app/painel/agendamentos/{{1}}  ← id da reserva
 * Gestor — boatzy_lembrete_gestor_dia (pt_BR):
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} horário de saída · {{4}} cliente · {{5}} nº de pessoas
 *   sem botão
 */
export function lembreteGestor(marco: MarcoLembrete, d: DadosLembreteWhatsapp) {
  const chave: ChaveTemplate = marco === 'd1' ? 'lembreteGestorD1' : 'lembreteGestorDia';
  const { idioma, meta } = idiomaDoTemplate(chave, 'pt-BR');
  const hora = horario(d.horarioSaida, idioma);
  const body = marco === 'd1'
    ? corpo(primeiroNome(d.gestor.nome), d.passeio, dataCurta(d.dataReserva, idioma), hora, d.cliente.nome, d.pessoas)
    : corpo(primeiroNome(d.gestor.nome), d.passeio, hora, d.cliente.nome, d.pessoas);
  // Sem cabeçalho nos dois; o "do dia" também não tem botão (confirmado com testes reais na Meta).
  return { template: TEMPLATES_WHATSAPP[chave].nome, idioma: meta, componentes: marco === 'd1' ? [body, botaoUrl(d.reservaId)] : [body] };
}

// ─── Solicitação e resposta da reserva (UTILITY) ─────────────────────────────────────────────

/** "domingo, 06/12" ou, com várias diárias, "06/12 a 08/12" / "12/06 to 12/08" / "06/12 al 08/12". */
function periodo(dataReserva: string, dataFim: string | null | undefined, idioma: Idioma): string {
  if (!dataFim || dataFim === dataReserva) return dataCurta(dataReserva, idioma);
  const dm = { day: '2-digit', month: '2-digit' } as const;
  const sep = idioma === 'en-US' ? 'to' : idioma === 'es' ? 'al' : 'a';
  return `${formatarData(dataReserva, dm, idioma)} ${sep} ${formatarData(dataFim, dm, idioma)}`;
}

export type DadosReservaWhatsapp = {
  reservaId: string;
  passeio: string;
  dataReserva: string;
  dataFimReserva: string | null;
  pessoas: number;
  cliente: { nome: string; idioma: string | null };
  gestor: { nome: string };
};

/**
 * Gestor — boatzy_reserva_solicitada_gestor (pt_BR), logo após o cliente solicitar:
 *   {{1}} primeiro nome do gestor · {{2}} nome do cliente · {{3}} passeio · {{4}} data · {{5}} nº de pessoas
 *   botão URL: https://boatzy.app/painel/agendamentos/{{1}}  ← id da reserva
 */
export function reservaSolicitadaGestor(d: DadosReservaWhatsapp) {
  const { idioma, meta } = idiomaDoTemplate('reservaSolicitadaGestor', 'pt-BR');
  return {
    template: TEMPLATES_WHATSAPP.reservaSolicitadaGestor.nome,
    idioma: meta,
    componentes: [
      cabecalho(),
      corpo(primeiroNome(d.gestor.nome), d.cliente.nome, d.passeio, periodo(d.dataReserva, d.dataFimReserva, idioma), d.pessoas),
      botaoUrl(d.reservaId),
    ],
  };
}

/**
 * Cliente — boatzy_reserva_aceita_cliente (pt_BR/en_US/es), gestor aceitou e o pagamento é pelo Boatzy:
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} data · {{4}} valor total · {{5}} prazo para pagar (data e hora)
 *   botão URL: https://boatzy.app/pagar/{{1}}  ← id da reserva (redireciona para /reservas/<id>/pagar)
 */
export function reservaAceitaCliente(d: DadosReservaWhatsapp, valorTotal: number, expiraEm: string) {
  const { idioma, meta } = idiomaDoTemplate('reservaAceitaCliente', d.cliente.idioma);
  return {
    template: TEMPLATES_WHATSAPP.reservaAceitaCliente.nome,
    idioma: meta,
    componentes: [
      cabecalho(),
      corpo(
        primeiroNome(d.cliente.nome),
        d.passeio,
        periodo(d.dataReserva, d.dataFimReserva, idioma),
        formatCurrencyPrecise(valorTotal, idioma),
        formatarDataHora(expiraEm, {}, idioma),
      ),
      botaoUrl(d.reservaId),
    ],
  };
}

/**
 * Cliente — boatzy_reserva_confirmada_cliente (pt_BR/en_US/es), gestor aceitou sem cobrança online
 * (Admin → Financeiro → "exigir pagamento" desligado): a reserva já está confirmada.
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} data
 *   botão URL: https://boatzy.app/minhas-reservas/{{1}}
 *
 * Cliente — boatzy_reserva_recusada_cliente (pt_BR/en_US/es), gestor recusou:
 *   {{1}} primeiro nome · {{2}} passeio · {{3}} data
 *   botão URL: https://boatzy.app/minhas-reservas/{{1}}  (lá aparece o recado do gestor)
 */
export function respostaReservaCliente(resposta: 'confirmada' | 'recusada', d: DadosReservaWhatsapp) {
  const chave: ChaveTemplate = resposta === 'confirmada' ? 'reservaConfirmadaCliente' : 'reservaRecusadaCliente';
  const { idioma, meta } = idiomaDoTemplate(chave, d.cliente.idioma);
  return {
    template: TEMPLATES_WHATSAPP[chave].nome,
    idioma: meta,
    componentes: [cabecalho(), corpo(primeiroNome(d.cliente.nome), d.passeio, periodo(d.dataReserva, d.dataFimReserva, idioma)), botaoUrl(d.reservaId)],
  };
}

/**
 * Gestor — boatzy_pagamento_confirmado_gestor (pt_BR), cliente pagou a reserva:
 *   "Pagamento confirmado! {{1}} pagou a reserva de {{2}} para {{3}}. Valor: {{4}}. A reserva está garantida."
 *   {{1}} nome do cliente · {{2}} passeio · {{3}} data · {{4}} valor do gestor (itens, sem taxa do Boatzy)
 *   cabeçalho imagem, sem botão
 */
export function pagamentoConfirmadoGestor(d: DadosReservaWhatsapp, valorGestor: number) {
  const { idioma, meta } = idiomaDoTemplate('pagamentoConfirmadoGestor', 'pt-BR');
  return {
    template: TEMPLATES_WHATSAPP.pagamentoConfirmadoGestor.nome,
    idioma: meta,
    // Com cabeçalho e SEM botão (confirmado com testes reais na Meta).
    componentes: [
      cabecalho(),
      corpo(d.cliente.nome, d.passeio, periodo(d.dataReserva, d.dataFimReserva, idioma), formatCurrencyPrecise(valorGestor, idioma)),
    ],
  };
}

/**
 * Cliente — boatzy_avaliacao_passeio_cliente (pt_BR), dia seguinte ao passeio concluído:
 *   {{1}} primeiro nome · {{2}} passeio
 *   botão URL: https://boatzy.app/minhas-reservas/{{1}}  ← id da reserva (lá está o formulário de avaliação)
 * Texto sugerido (cadastrar na Meta): ver SPEC §112.
 */
export function avaliacaoPasseioCliente(d: DadosReservaWhatsapp) {
  const { meta } = idiomaDoTemplate('avaliacaoPasseioCliente', d.cliente.idioma);
  return {
    template: TEMPLATES_WHATSAPP.avaliacaoPasseioCliente.nome,
    idioma: meta,
    componentes: [cabecalho(), corpo(primeiroNome(d.cliente.nome), d.passeio), botaoUrl(d.reservaId)],
  };
}
