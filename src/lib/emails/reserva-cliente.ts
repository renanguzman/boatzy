import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { baseUrl, enviarEmail, montarEmailHtml } from './layout';
import { contextoEmailCliente, html, n } from './idioma';
import { isIdioma, IDIOMA_PADRAO } from '@/i18n/config';
import { getTranslations } from 'next-intl/server';
import { quemCancelouReserva, reembolsoDaReserva } from '@/lib/cancelamento/cancelar';

/**
 * E-mails ao cliente sobre a reserva que não passam pelo pagamento online
 * (o aviso in-app correspondente é gravado pelo trigger `notificacao_reserva`,
 * SPEC §64). Carregam os dados pela reserva; falha no envio só é logada.
 */

type DadosReserva = {
  item_nome: string;
  data_reserva: string;
  data_fim_reserva: string | null;
  observacao_gestor: string | null;
  roteiro: { nome: string } | null;
  cliente: { name: string | null; email: string | null; idioma: string | null } | null;
};

async function carregar(reservaId: string): Promise<DadosReserva | null> {
  const { data } = await supabaseAdmin
    .from('reserva')
    .select('item_nome, data_reserva, data_fim_reserva, observacao_gestor, roteiro ( nome ), cliente:users!reserva_cliente_id_fkey ( name, email, idioma )')
    .eq('id', reservaId)
    .maybeSingle();
  return (data as unknown as DadosReserva | null) ?? null;
}

type Ctx = Awaited<ReturnType<typeof contextoEmailCliente>>;

function periodo(r: DadosReserva, c: Ctx): string {
  return r.data_fim_reserva && r.data_fim_reserva !== r.data_reserva
    ? `${c.data(r.data_reserva)} ${c.t('ate')} ${c.data(r.data_fim_reserva)}`
    : c.data(r.data_reserva, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Gestor confirmou a reserva sem cobrança online (pagamento combinado direto). */
export async function emailReservaConfirmada(reservaId: string) {
  const r = await carregar(reservaId);
  if (!r) return;
  const c = await contextoEmailCliente('EmailReserva', isIdioma(r.cliente?.idioma) ? r.cliente.idioma : IDIOMA_PADRAO);
  const { t } = c;
  const item = r.roteiro?.nome ?? r.item_nome;
  await enviarEmail(
    r.cliente?.email,
    t('confirmada.assunto', { item }),
    montarEmailHtml({
      lang: c.lang,
      saudacao: c.saudacao,
      nome: r.cliente?.name ?? '',
      paragrafos: [
        html(t('confirmada.intro', { item: n(item) })),
        ...(r.observacao_gestor?.trim() ? [html(t('confirmada.recado', { texto: r.observacao_gestor.trim() }))] : []),
        html(t('confirmada.duvida')),
      ],
      blocos: [{ linhas: [[t('rotulos.passeio'), item], [t('rotulos.data'), periodo(r, c)]] }],
      botao: { texto: t('botoes.verReserva'), url: `${baseUrl()}/minhas-reservas/${reservaId}` },
      rodape: t('rodape.fez'),
    }),
    'reserva confirmada',
    { reservaId, papel: 'cliente', tipo: 'reserva_confirmada' },
  );
}

/**
 * Cancelamento da reserva (comprovante para o cliente). C4 (SPEC §130): o texto muda conforme quem
 * cancelou — o próprio cliente, o gestor (ou a equipe dele), o suporte ou clima/autoridade — e o
 * motivo vai junto quando não foi o cliente.
 */
export async function emailReservaCancelada(reservaId: string) {
  const r = await carregar(reservaId);
  if (!r) return;
  const idioma = isIdioma(r.cliente?.idioma) ? r.cliente.idioma : IDIOMA_PADRAO;
  const [c, tc, reembolso, quem] = await Promise.all([
    contextoEmailCliente('EmailReserva', idioma),
    getTranslations({ locale: idioma, namespace: 'Cancelamento.email' }),
    reembolsoDaReserva(reservaId),
    quemCancelouReserva(reservaId),
  ]);
  const { t } = c;
  const item = r.roteiro?.nome ?? r.item_nome;
  const por = quem?.por === 'equipe' ? 'gestor' : (quem?.por ?? 'cliente');
  const pela = por === 'cliente' || (por === 'suporte' && quem?.emNomeDe === 'cliente' && reembolso?.regra !== 'manual');
  // Reserva paga cancelada com reembolso (SPEC §127): quanto volta, em vez de "nada foi cobrado".
  const sobreValor = !reembolso
    ? t('cancelada.nada')
    : reembolso.valorCliente <= 0
      ? (pela ? tc('semReembolso') : tc('semReembolsoValor'))
      : reembolso.valorCliente >= reembolso.valorPago
        ? tc('reembolsoIntegral', { valor: n(c.moeda(reembolso.valorCliente)) })
        : pela
          ? tc('reembolso', { valor: n(c.moeda(reembolso.valorCliente)), total: n(c.moeda(reembolso.valorPago)) })
          : tc('reembolsoValor', { valor: n(c.moeda(reembolso.valorCliente)), total: n(c.moeda(reembolso.valorPago)) });
  const intro = {
    cliente: 'cancelada.intro',
    gestor: 'cancelada.introGestor',
    suporte: 'cancelada.introSuporte',
    clima: 'cancelada.introClima',
  } as const;
  const linhas: [string, string][] = [[t('rotulos.passeio'), item], [t('rotulos.data'), periodo(r, c)]];
  if (reembolso) {
    linhas.push([tc('rotuloPago'), c.moeda(reembolso.valorPago)], [tc('rotuloReembolso'), c.moeda(reembolso.valorCliente)]);
  }
  await enviarEmail(
    r.cliente?.email,
    t('cancelada.assunto', { item }),
    montarEmailHtml({
      lang: c.lang,
      saudacao: c.saudacao,
      nome: r.cliente?.name ?? '',
      paragrafos: [
        html(t(intro[por], { item: n(item), periodo: n(periodo(r, c)) })),
        ...(por !== 'cliente' && quem?.motivo ? [html(t('cancelada.motivo', { motivo: quem.motivo }))] : []),
        html(sobreValor),
      ],
      blocos: [{ linhas }],
      botao: reembolso
        ? { texto: t('botoes.verReserva'), url: `${baseUrl()}/minhas-reservas/${reservaId}` }
        : { texto: t('botoes.buscarPasseios'), url: `${baseUrl()}/buscar` },
      rodape: t('rodape.tinha'),
    }),
    'reserva cancelada',
    { reservaId, papel: 'cliente', tipo: 'reserva_cancelada' },
  );
}
