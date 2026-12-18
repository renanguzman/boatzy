import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CalendarClock } from 'lucide-react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CabecalhoLegal from '@/components/legal/CabecalhoLegal';
import TermoMarkdown from '@/components/termos/TermoMarkdown';
import FaixasCancelamento from '@/components/cancelamento/FaixasCancelamento';
import { metadadosPagina } from '@/lib/seo';
import { supabaseAdmin } from '@/lib/supabase';
import { getFormatos } from '@/i18n/formatos-servidor';
import { hojeISO } from '@/lib/datas';
import { carregarPeriodosPico, carregarPoliticas } from '@/lib/cancelamento/server';
import { politicaUtilizavel } from '@/lib/cancelamento/regras';
import { politicaExibicao } from '@/lib/cancelamento/publico';
import { modoCancelamentoReembolso } from '@/lib/cancelamento/cancelar';

/**
 * Página pública da política de cancelamento (SPEC §125.6): as políticas ativas (geradas das
 * mesmas regras usadas no cálculo), as regras gerais, o calendário de pico e, quando publicado no
 * admin (Termos → `politica_cancelamento`), o texto jurídico completo.
 */

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Cancelamento.pagina');
  return metadadosPagina({ titulo: t('metaTitulo'), descricao: t('metaDescricao'), caminho: '/politica-de-cancelamento' });
}

const tituloClass = 'text-xl font-semibold text-grafite';

export default async function PoliticaCancelamentoPage() {
  const [t, f, politicas, periodos, { data: termo }, modo] = await Promise.all([
    getTranslations('Cancelamento'),
    getFormatos(),
    carregarPoliticas(),
    carregarPeriodosPico(),
    supabaseAdmin
      .from('termos_uso_plataforma')
      .select('titulo, conteudo, publicado_em')
      .eq('identificador', 'politica_cancelamento')
      .eq('status', 'publicado')
      .maybeSingle(),
    modoCancelamentoReembolso(),
  ]);

  const ativas = politicas.filter(politicaUtilizavel).sort((a, b) => a.ordem - b.ordem);
  const exibicao = ativas.map((p) => ({ ...politicaExibicao(p, f.idioma), id: p.id, pico: p.liberada_em_pico }));
  const hoje = hojeISO();
  const proximosPicos = ativas.some((p) => p.liberada_em_pico) ? periodos.filter((p) => p.data_fim >= hoje) : [];

  // Última atualização: a versão de política (ou do texto jurídico) publicada mais recentemente.
  const atualizadoEm = [termo?.publicado_em, ...ativas.map((p) => p.versao.publicada_em)]
    .filter((x): x is string => !!x)
    .sort()
    .at(-1) ?? hoje;

  const links = {
    reservas: (texto: ReactNode) => <Link href="/minhas-reservas" className="text-marinho underline hover:no-underline">{texto}</Link>,
    contato: (texto: ReactNode) => <Link href="/contact" className="text-marinho underline hover:no-underline">{texto}</Link>,
  };

  return (
    <>
      <Header />

      <main className="flex-1 bg-areia">
        <CabecalhoLegal titulo={t('pagina.titulo')} atualizadoEm={atualizadoEm} />

        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-slate-700 leading-relaxed">{t('pagina.intro')}</p>

          <article className="mt-10 space-y-10 text-slate-700 leading-relaxed">
            <section>
              <h2 className={tituloClass}>{t('pagina.comoFunciona.titulo')}</h2>
              <p className="mt-3">{t('pagina.comoFunciona.p1')}</p>
              <p className="mt-3">{t('pagina.comoFunciona.p2')}</p>
            </section>

            {exibicao.length > 0 && (
              <section>
                <h2 className={tituloClass}>{t('pagina.politicas.titulo')}</h2>
                <div className="mt-4 space-y-4">
                  {exibicao.map((p) => (
                    <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <h3 className="text-base font-bold text-marinho">{t('nomePolitica', { nome: p.nome })}</h3>
                      <p className="mt-1 text-sm text-slate-600">{p.descricao}</p>
                      <FaixasCancelamento faixas={p.faixas} className="mt-4" />
                      <p className="mt-3 text-xs text-slate-500">{p.textoArrependimento}</p>
                      {p.pico && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <CalendarClock className="h-3.5 w-3.5 shrink-0" /> {t('pagina.politicas.pico')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className={tituloClass}>{t('regras.titulo')}</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5">
                <li>{t('regras.clima')}</li>
                <li>{t('regras.dono')}</li>
                <li>{t('regras.naoComparecimento')}</li>
                <li>{t('regras.opcionais')}</li>
              </ul>
            </section>

            <section>
              <h2 className={tituloClass}>{t('pagina.pico.titulo')}</h2>
              <p className="mt-3">{t('pagina.pico.p1')}</p>
              {proximosPicos.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                  {proximosPicos.map((p) => (
                    <li key={p.id}>
                      {t('periodo', {
                        nome: p.nome,
                        inicio: f.data(p.data_inicio, { day: '2-digit', month: '2-digit' }),
                        fim: f.data(p.data_fim, { day: '2-digit', month: '2-digit', year: 'numeric' }),
                      })}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className={tituloClass}>{t('pagina.cancelar.titulo')}</h2>
              <p className="mt-3">{t.rich('pagina.cancelar.p1', links)}</p>
              {/* Reserva paga: pelo site quando o cancelamento com reembolso está ligado (SPEC §127). */}
              <p className="mt-3">{t.rich(modo === 'ligado' ? 'pagina.cancelar.p2Site' : 'pagina.cancelar.p2', links)}</p>
            </section>

            {termo?.conteudo && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className={tituloClass}>{termo.titulo || t('pagina.juridico')}</h2>
                <TermoMarkdown conteudo={termo.conteudo} className="mt-4" />
              </section>
            )}
          </article>
        </div>
      </main>

      <Footer />
    </>
  );
}
