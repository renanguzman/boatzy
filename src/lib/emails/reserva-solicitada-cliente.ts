import 'server-only';

import { getTranslations } from 'next-intl/server';
import { supabaseAdmin } from '@/lib/supabase';
import { formatarData } from '@/lib/datas';
import { IDIOMA_PADRAO, isIdioma, type Idioma } from '@/i18n/config';
import { baseUrl, enviarEmail, esc, montarEmailHtml } from './layout';
import { politicaEmailDaReserva } from './politica-reserva';

/**
 * E-mail ao cliente confirmando que a solicitação de reserva foi recebida (SPEC §112): o gestor
 * ainda vai responder e nada foi cobrado. No idioma do cliente (`users.idioma`). Disparado por
 * `criarReserva` em `after()`; falha só é logada. Não envia quando o gestor solicita o próprio item.
 */
export async function emailSolicitacaoRecebida(reservaId: string): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from('reserva')
      .select(
        `id, owner_id, cliente_id, item_nome, data_reserva, data_fim_reserva, quantidade_pessoas,
         roteiro ( nome ), cliente:users!reserva_cliente_id_fkey ( name, email, idioma )`,
      )
      .eq('id', reservaId)
      .maybeSingle();
    const r = data as unknown as {
      id: string; owner_id: string; cliente_id: string; item_nome: string; data_reserva: string;
      data_fim_reserva: string | null; quantidade_pessoas: number;
      roteiro: { nome: string } | null;
      cliente: { name: string | null; email: string | null; idioma: string | null } | null;
    } | null;
    if (!r || r.owner_id === r.cliente_id || !r.cliente?.email) return;

    const idioma: Idioma = isIdioma(r.cliente.idioma) ? r.cliente.idioma : IDIOMA_PADRAO;
    const t = await getTranslations({ locale: idioma, namespace: 'EmailSolicitacaoCliente' });
    const item = r.roteiro?.nome ?? r.item_nome;
    const dm = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;
    const politica = await politicaEmailDaReserva(r.id, idioma);
    const periodo = r.data_fim_reserva && r.data_fim_reserva !== r.data_reserva
      ? `${formatarData(r.data_reserva, dm, idioma)} – ${formatarData(r.data_fim_reserva, dm, idioma)}`
      : formatarData(r.data_reserva, { weekday: 'long', ...dm }, idioma);

    await enviarEmail(
      r.cliente.email,
      t('assunto'),
      montarEmailHtml({
        nome: r.cliente.name ?? '',
        paragrafos: [esc(t('intro', { item, data: periodo })), esc(t('semCobranca'))],
        blocos: [
          { linhas: [[t('rotulos.passeio'), item], [t('rotulos.data'), periodo], [t('rotulos.pessoas'), String(r.quantidade_pessoas)]] },
          ...(politica ? [politica.bloco] : []),
        ],
        aposBlocos: politica ? [politica.nota] : undefined,
        botao: { texto: t('botao'), url: `${baseUrl()}/minhas-reservas/${r.id}` },
        rodape: t('rodape'),
        lang: idioma,
        saudacao: (nome) => (idioma === 'en-US' ? `Hi, ${nome}!` : idioma === 'es' ? `¡Hola, ${nome}!` : `Olá, ${nome}!`),
      }),
      'solicitação recebida',
      { reservaId, papel: 'cliente', tipo: 'solicitacao_recebida' },
    );
  } catch (err) {
    console.error('[emails/reserva-solicitada-cliente]', reservaId, err instanceof Error ? err.message : err);
  }
}
