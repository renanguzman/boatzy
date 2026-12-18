import Image from 'next/image';
import Link from 'next/link';
import { AlertTriangle, ExternalLink, Eye, Home, MapPin, Pencil, Plus, Search } from 'lucide-react';
import { formatarDataHora } from '@/lib/datas';
import { localDe, REGIOES_PILAR, textosNoIdioma } from '@/lib/experiencias/modelo';
import { listarExperienciasAdmin, tabelaExperienciasDisponivel, type FiltroAdmin } from '@/lib/experiencias/server';
import ConteudoAbas, { CabecalhoConteudo } from '../_components/ConteudoAbas';
import BotaoExcluirExperiencia from './_components/BotaoExcluirExperiencia';

export const metadata = { title: 'Experiências — Conteúdo do site — Admin Boatzy' };

type SearchParams = { q?: string; status?: string };

const FILTROS: { valor: NonNullable<FiltroAdmin['status']>; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todas' },
  { valor: 'publicado', rotulo: 'Publicadas' },
  { valor: 'rascunho', rotulo: 'Rascunhos' },
];

/** Conteúdo do site → Experiências (SPEC §131.3): lista com busca e filtro. */
export default async function AdminExperienciasPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const status = FILTROS.some((f) => f.valor === sp.status) ? (sp.status as FiltroAdmin['status']) : 'todos';

  const [disponivel, experiencias, todas] = await Promise.all([
    tabelaExperienciasDisponivel(),
    listarExperienciasAdmin({ q, status }),
    listarExperienciasAdmin(),
  ]);
  const publicadas = todas.filter((e) => e.status === 'publicado').length;

  return (
    <div className="p-4 sm:p-8">
      <CabecalhoConteudo
        acao={(
          <Link
            href="/administrator/conteudo/experiencias/nova"
            className="flex items-center gap-2 bg-[#0B2447] hover:bg-[#0B3D91] text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors shadow-md shadow-[#0B2447]/10 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nova experiência
          </Link>
        )}
      />
      <ConteudoAbas ativa="experiencias" />

      {!disponivel && (
        <div className="mb-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <p>
            A tabela de experiências ainda não existe no banco. Aplique as migrations{' '}
            <code className="font-mono">20261223_experiencias.sql</code> e{' '}
            <code className="font-mono">20261223b_experiencias_conteudo.sql</code> (esta traz as 5 matérias que já estavam no site).
          </p>
        </div>
      )}

      <p className="mb-4 text-sm text-slate-500">
        Matérias da seção <strong>Coleção de experiências</strong> da home, da página <strong>/experiencias</strong> e dos
        guias de destino das páginas-pilar. {publicadas} publicada{publicadas === 1 ? '' : 's'} · {todas.length - publicadas}{' '}
        rascunho{todas.length - publicadas === 1 ? '' : 's'}.
      </p>

      {/* Busca (GET: o filtro fica no endereço) */}
      <form className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center" action="/administrator/conteudo/experiencias">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Buscar por título, endereço, destino ou cidade"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-800 focus:border-[#0B2447] focus:outline-none focus:ring-2 focus:ring-[#0B2447]/10"
          />
        </div>
        <select
          name="status"
          defaultValue={status}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#0B2447] focus:outline-none"
        >
          {FILTROS.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
        </select>
        <button type="submit" className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-[#0B2447] hover:bg-slate-200">
          Buscar
        </button>
      </form>

      {experiencias.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {q || status !== 'todos' ? 'Nenhuma experiência encontrada com esse filtro.' : 'Nenhuma experiência cadastrada ainda.'}
        </div>
      ) : (
        <ul className="space-y-3">
          {experiencias.map((e) => {
            const t = textosNoIdioma(e.textos, 'pt-BR');
            const publicada = e.status === 'publicado';
            return (
              <li key={e.id} className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-28">
                  {e.imagemCapa && <Image src={e.imagemCapa.url} alt={t.altCapa} fill sizes="112px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${publicada ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {publicada ? 'Publicada' : 'Rascunho'}
                    </span>
                    {e.mostrarNaHome && (
                      <span className="flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                        <Home className="h-3 w-3" /> Home
                      </span>
                    )}
                    {e.regioesPilar.map((r) => (
                      <span key={r} className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                        {REGIOES_PILAR.find((p) => p.valor === r)?.rotulo.replace('Passeio de lancha em ', 'Pilar: ')}
                      </span>
                    ))}
                    <span className="text-[11px] text-slate-400">ordem {e.ordem}</span>
                  </div>
                  <p className="mt-1.5 font-semibold text-[#0B2447] leading-snug">{t.titulo || '(sem título)'}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-mono">/passeios/{e.slug}</span>
                    {localDe(e) && (
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{e.destino} · {localDe(e)}</span>
                    )}
                    <span>Atualizada em {formatarDataHora(e.atualizadoEm)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={`/administrator/conteudo/experiencias/${e.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2447] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B3D91]"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Editar
                  </Link>
                  <a
                    href={`/passeios/${e.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {publicada ? <ExternalLink className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {publicada ? 'Ver no site' : 'Pré-visualizar'}
                  </a>
                  <BotaoExcluirExperiencia id={e.id} titulo={t.titulo} publicada={publicada} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
