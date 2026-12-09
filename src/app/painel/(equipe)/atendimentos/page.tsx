import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { CalendarDays, Ship } from 'lucide-react';
import clsx from 'clsx';
import { createClient } from '@/lib/supabase/server';
import { concluirReservasVencidas } from '@/lib/reservas';
import { expirarPedidosVencidosSemFalhar } from '@/lib/pagamentos/pedidos';
import { getVinculosEquipe, listarReservasEquipe, JANELA_HISTORICO_EQUIPE_DIAS } from '@/lib/equipe-acesso';
import AgendamentosVisoes from '../../(gestao)/agendamentos/_components/AgendamentosVisoes';
import { COOKIE_VISAO_AGENDAMENTOS, parseVisao } from '../../(gestao)/agendamentos/_components/visao';
import ConvitesEquipe from './_components/ConvitesEquipe';
import SairDaEquipe from './_components/SairDaEquipe';

const MODO_EQUIPE = { baseHref: '/painel/atendimentos', equipe: true } as const;

/**
 * Reservas da equipe (SPEC §122): as reservas do(s) gestor(es) nas embarcações vinculadas à
 * pessoa (e as em que ela foi escalada), sem valores. Convites pendentes aparecem no topo.
 */
export default async function AtendimentosPage({
  searchParams,
}: {
  searchParams: Promise<{ gestor?: string; embarcacao?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/painel/login');

  // Transições lazy antes de listar: pagamento vencido → expirada; confirmada com data passada → concluída.
  await expirarPedidosVencidosSemFalhar();
  await concluirReservasVencidas();

  const [vinculos, todas, { gestor, embarcacao }] = await Promise.all([
    getVinculosEquipe(user.id),
    listarReservasEquipe(user.id),
    searchParams,
  ]);

  const convites = vinculos.filter((v) => !v.aceito);
  const aceitos = vinculos.filter((v) => v.aceito);
  const variosGestores = aceitos.length > 1;

  const gestorSel = aceitos.find((v) => v.ownerId === gestor)?.ownerId ?? null;
  const embarcacoesFiltro = aceitos
    .filter((v) => !gestorSel || v.ownerId === gestorSel)
    .flatMap((v) => v.embarcacoes);
  const embarcacaoSel = embarcacoesFiltro.find((e) => e.id === embarcacao)?.id ?? null;

  const eventos = todas.filter(
    (r) => (!gestorSel || r.ownerId === gestorSel) && (!embarcacaoSel || r.embarcacaoId === embarcacaoSel),
  );
  const pendentes = eventos.filter((e) => e.status === 'pendente').length;
  const visaoInicial = parseVisao((await cookies()).get(COOKIE_VISAO_AGENDAMENTOS)?.value);

  const href = (g: string | null, e: string | null) => {
    const q = new URLSearchParams();
    if (g) q.set('gestor', g);
    if (e) q.set('embarcacao', e);
    const s = q.toString();
    return s ? `/painel/atendimentos?${s}` : '/painel/atendimentos';
  };
  const chip = (ativo: boolean) =>
    clsx(
      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
      ativo ? 'border-[#0B2447] bg-[#0B2447] text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
    );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex items-start sm:items-center gap-3">
        <div className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-xl bg-indigo-50 flex items-center justify-center">
          <CalendarDays className="w-5 h-5 text-indigo-500" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B2447]">Reservas</h1>
          <p className="text-slate-500 mt-0.5 text-sm">
            {aceitos.length > 0
              ? `Reservas das embarcações em que você trabalha${variosGestores ? '' : ` com ${aceitos[0].gestorNome}`}.`
              : 'Aceite o convite abaixo para ver as reservas.'}
            {pendentes > 0 && (
              <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 text-amber-700 px-2 py-0.5 text-xs font-semibold">
                {pendentes} pendente{pendentes !== 1 ? 's' : ''}
              </span>
            )}
          </p>
        </div>
      </div>

      {convites.length > 0 && <ConvitesEquipe convites={convites} />}

      {aceitos.length > 0 && (
        <>
          {(variosGestores || embarcacoesFiltro.length > 1) && (
            <div className="mb-4 space-y-2">
              {variosGestores && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Gestor</span>
                  <Link href={href(null, null)} className={chip(!gestorSel)}>Todos</Link>
                  {aceitos.map((v) => (
                    <Link key={v.ownerId} href={href(v.ownerId, null)} className={chip(gestorSel === v.ownerId)}>
                      {v.gestorNome}
                    </Link>
                  ))}
                </div>
              )}
              {embarcacoesFiltro.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Embarcação</span>
                  <Link href={href(gestorSel, null)} className={chip(!embarcacaoSel)}>Todas</Link>
                  {embarcacoesFiltro.map((e) => (
                    <Link key={e.id} href={href(gestorSel, e.id)} className={chip(embarcacaoSel === e.id)}>
                      <Ship className="h-3.5 w-3.5" />
                      {e.nome}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <AgendamentosVisoes eventos={eventos} visaoInicial={visaoInicial} modo={MODO_EQUIPE} />

          <p className="mt-4 text-xs text-slate-400">
            Mostramos as reservas a partir de {JANELA_HISTORICO_EQUIPE_DIAS} dias atrás. Nome e telefone do cliente
            aparecem depois do pagamento. Valores e relatórios ficam com o gestor.
          </p>
        </>
      )}

      {aceitos.length > 0 && (
        <ul className="mt-8 space-y-1 text-xs text-slate-400">
          {aceitos.map((v) => (
            <li key={v.membroId}>
              Você está na equipe de <strong className="text-slate-500">{v.gestorNome}</strong>
              {v.embarcacoes.length > 0 && <> ({v.embarcacoes.map((e) => e.nome).join(', ')})</>} ·{' '}
              <SairDaEquipe membroId={v.membroId} gestorNome={v.gestorNome} />
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-slate-400">
        Também tem embarcação?{' '}
        <Link href="/painel?solicitar=1" className="font-semibold text-[#0B3D91] hover:underline">
          Anuncie no Boatzy
        </Link>
      </p>
    </div>
  );
}
