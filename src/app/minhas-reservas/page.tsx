import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { Idioma } from '@/i18n/config';
import { COLUNAS_POLITICA_RESERVA, politicasDasReservas, type LinhaPoliticaReserva } from '@/lib/cancelamento/server';
import { gratisAteReserva } from '@/lib/cancelamento/publico';
import Link from 'next/link';
import { Compass, ChevronDown, Star } from 'lucide-react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { concluirReservasVencidas } from '@/lib/reservas';
import { expirarPedidosVencidosSemFalhar } from '@/lib/pagamentos/pedidos';
import { resumoAvulsasPorReserva } from '@/lib/pagamentos/avulso';
import { getDescontoPixPercentual } from '@/lib/financeiro/config';
import type { ReservaStatus } from '@/types/supabase';
import CartaoReserva, { type ReservaCartao } from './_components/CartaoReserva';
import {
  FILTROS, POR_PAGINA, STATUS_HISTORICO, STATUS_PROXIMAS, hrefLista, lerFiltro, lerLimite, statusDaSecao, type Filtro,
} from './_lib/lista';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('MinhasReservas'))('metaTitulo') };
}

const SELECT_CARTAO = `id, owner_id, tipo, data_reserva, flexibilidade, quantidade_pessoas, item_nome, total_estimado,
  status, observacao_gestor, ${COLUNAS_POLITICA_RESERVA},
  pedido ( numero, status, expira_em, valor_total, valor_comissao, valor_desconto, pagamento ( valor, status ) ),
  roteiro ( nome, municipios ( nome, estados ( uf ) ), roteiro_imagens ( url_imagem, principal ) ),
  avaliacao ( id )`;

type Secao = 'proximas' | 'historico';

export default async function MinhasReservasPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; proximas?: string; historico?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?redirect_to=/minhas-reservas');

  const sp = await searchParams;
  const filtro = lerFiltro(sp.status);
  const limite: Record<Secao, number> = { proximas: lerLimite(sp.proximas), historico: lerLimite(sp.historico) };
  const t = await getTranslations('MinhasReservas');

  // Transições lazy antes de listar: pagamento vencido → expirada; confirmada com data passada → concluída.
  await expirarPedidosVencidosSemFalhar();
  await concluirReservasVencidas();

  // Contagem por situação (linhas leves) — chips, contadores das seções, "Ver mais" e "para avaliar".
  const { data: resumo } = await supabaseAdmin
    .from('reserva')
    .select('status, avaliacao ( id )')
    .eq('cliente_id', user.id);
  const linhasResumo = (resumo ?? []) as unknown as { status: ReservaStatus; avaliacao: unknown }[];
  const porStatus = new Map<ReservaStatus, number>();
  let paraAvaliar = 0;
  for (const l of linhasResumo) {
    porStatus.set(l.status, (porStatus.get(l.status) ?? 0) + 1);
    const avaliada = Array.isArray(l.avaliacao) ? l.avaliacao.length > 0 : !!l.avaliacao;
    if (l.status === 'concluida' && !avaliada) paraAvaliar++;
  }
  const contar = (lista: readonly ReservaStatus[]) => lista.reduce((n, s) => n + (porStatus.get(s) ?? 0), 0);

  const statusSecao: Record<Secao, ReservaStatus[]> = {
    proximas: statusDaSecao(STATUS_PROXIMAS, filtro),
    historico: statusDaSecao(STATUS_HISTORICO, filtro),
  };
  const totalSecao: Record<Secao, number> = { proximas: contar(statusSecao.proximas), historico: contar(statusSecao.historico) };

  // Só a página visível de cada seção vem do banco.
  const buscar = async (secao: Secao): Promise<ReservaCartao[]> => {
    if (statusSecao[secao].length === 0 || totalSecao[secao] === 0) return [];
    const { data } = await supabaseAdmin
      .from('reserva')
      .select(SELECT_CARTAO)
      .eq('cliente_id', user.id)
      .in('status', statusSecao[secao])
      .order('data_reserva', { ascending: secao === 'proximas' })
      .order('solicitado_em', { ascending: false })
      .range(0, limite[secao] - 1);
    return (data ?? []) as unknown as ReservaCartao[];
  };
  const [proximas, historico] = await Promise.all([buscar('proximas'), buscar('historico')]);
  const visiveis = [...proximas, ...historico];

  // Cobranças avulsas em aberto e mensagens não lidas — só das reservas na tela.
  const [avulsas, naoLidasRes, descontoPixPercentual] = await Promise.all([
    resumoAvulsasPorReserva(visiveis.filter((r) => r.status === 'confirmada' || r.status === 'concluida').map((r) => r.id)),
    visiveis.length ? supabaseAdmin.rpc('chat_nao_lidas_por_gestor', { p_cliente: user.id }) : Promise.resolve({ data: [] }),
    // Desconto no Pix (SPEC §124): só importa se há reserva aguardando pagamento.
    visiveis.some((r) => r.status === 'aguardando_pagamento') ? getDescontoPixPercentual() : Promise.resolve(0),
  ]);
  // Cancelamento grátis ainda possível nas próximas (política congelada — SPEC §125.6).
  const politicas = await politicasDasReservas(
    proximas as unknown as (LinhaPoliticaReserva & { id: string })[],
    (await getLocale()) as Idioma,
  );
  const agora = new Date();
  const gratisPorReserva = new Map(
    [...politicas].flatMap(([id, p]) => {
      const g = gratisAteReserva(p, agora);
      return g ? [[id, g] as const] : [];
    }),
  );
  const naoLidasPorGestor = new Map<string, number>(
    ((naoLidasRes.data ?? []) as { gestor_id: string; total: number }[]).map((r) => [r.gestor_id, Number(r.total)]),
  );

  const total = linhasResumo.length;
  const chips = (Object.keys(FILTROS) as Filtro[])
    .map((k) => ({ k, n: k === 'todas' ? total : contar(FILTROS[k] as readonly ReservaStatus[]) }))
    .filter((c) => c.k === 'todas' || c.n > 0 || c.k === filtro);

  const secoes: { id: Secao; titulo: string; itens: ReservaCartao[]; aberta: boolean }[] = [
    { id: 'proximas', titulo: t('secaoProximas'), itens: proximas, aberta: true },
    {
      id: 'historico',
      titulo: t('secaoHistorico'),
      itens: historico,
      // Recolhido por padrão; aberto quando é o que o filtro pede, quando não há próximas ou após "Ver mais".
      aberta: filtro !== 'todas' || totalSecao.proximas === 0 || limite.historico > POR_PAGINA,
    },
  ];
  const secoesVisiveis = secoes.filter((s) => statusSecao[s.id].length > 0 && (totalSecao[s.id] > 0 || s.id === 'proximas'));

  return (
    <div className="min-h-screen flex flex-col bg-areia">
      <Header />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 sm:py-10">
        <h1 className="text-2xl font-bold text-marinho">{t('titulo')}</h1>
        <p className="text-sm text-slate-500 mt-1">{t('subtitulo')}</p>

        {total === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-200 bg-white p-12 flex flex-col items-center text-center">
            <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
              <Compass className="h-7 w-7 text-slate-300" />
            </div>
            <h2 className="text-lg font-semibold text-slate-700">{t('vazioTitulo')}</h2>
            <p className="text-sm text-slate-400 mt-1 max-w-sm">{t('vazioTexto')}</p>
            <Link href="/buscar" className="mt-6 px-5 py-2.5 bg-marinho hover:bg-marinho-escuro text-white text-sm font-semibold rounded-xl transition-colors">
              {t('explorar')}
            </Link>
          </div>
        ) : (
          <>
            {/* Filtro por situação — chips roláveis no celular */}
            <nav aria-label={t('filtros.rotulo')} className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none]">
              <ul className="flex w-max gap-2 pb-1">
                {chips.map(({ k, n }) => {
                  const ativo = k === filtro;
                  return (
                    <li key={k}>
                      <Link
                        href={hrefLista({ status: k })}
                        scroll={false}
                        aria-current={ativo ? 'page' : undefined}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          ativo ? 'border-marinho bg-marinho text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-marinho/40'
                        }`}
                      >
                        {t(`filtros.${k}`)}
                        <span className={`rounded-full px-1.5 text-[10px] ${ativo ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>{n}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {secoesVisiveis.every((s) => totalSecao[s.id] === 0) && filtro !== 'todas' ? (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                <p className="text-sm text-slate-500">{t('filtroVazio')}</p>
                <Link href="/minhas-reservas" className="mt-3 inline-block text-sm font-semibold text-marinho hover:underline">
                  {t('limparFiltro')}
                </Link>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {secoesVisiveis.map((s) => {
                  const restantes = totalSecao[s.id] - s.itens.length;
                  return (
                    <details key={s.id} open={s.aberta} className="group/secao">
                      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl py-2 select-none [&::-webkit-details-marker]:hidden">
                        <h2 className="text-base font-bold text-marinho">{s.titulo}</h2>
                        <span
                          className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-500 border border-slate-200"
                          aria-label={t('contadorSecao', { count: totalSecao[s.id] })}
                        >
                          {totalSecao[s.id]}
                        </span>
                        {s.id === 'historico' && paraAvaliar > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                            <Star className="h-3 w-3" /> {t('paraAvaliar', { count: paraAvaliar })}
                          </span>
                        )}
                        <ChevronDown className="ml-auto h-5 w-5 text-slate-400 transition-transform group-open/secao:rotate-180" aria-hidden />
                      </summary>

                      {s.itens.length === 0 ? (
                        <div className="mt-2 rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center">
                          <p className="text-sm text-slate-500">{t('semProximas')}</p>
                          <Link href="/buscar" className="mt-2 inline-block text-sm font-semibold text-marinho hover:underline">
                            {t('explorar')}
                          </Link>
                        </div>
                      ) : (
                        <div className="mt-2 space-y-3">
                          {s.itens.map((r) => (
                            <CartaoReserva
                              key={r.id}
                              r={r}
                              usuarioId={user.id}
                              naoLidas={naoLidasPorGestor.get(r.owner_id) ?? 0}
                              avulsa={avulsas[r.id]}
                              compacto={s.id === 'historico'}
                              descontoPixPercentual={descontoPixPercentual}
                              cancelamentoGratis={gratisPorReserva.get(r.id) ?? null}
                            />
                          ))}
                        </div>
                      )}

                      {restantes > 0 && (
                        <div className="mt-3 flex justify-center">
                          <Link
                            href={hrefLista({
                              status: filtro,
                              ...limite,
                              [s.id]: limite[s.id] + POR_PAGINA,
                            })}
                            scroll={false}
                            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-marinho shadow-sm hover:border-marinho/40 transition-colors"
                          >
                            {t('verMais', { count: restantes })}
                          </Link>
                        </div>
                      )}
                    </details>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
