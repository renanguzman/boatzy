'use client';

import { useState, useEffect, useTransition, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import {
  Search, ChevronUp, ChevronDown, Pencil, Trash2, Handshake, Copy, Check,
  ChevronsLeft, ChevronsRight, ChevronLeft, ChevronRight, Loader2, AlertTriangle,
} from 'lucide-react';
import { alternarStatusParceiro, excluirParceiro } from '../actions';
import { resolverComissao, resumoComissao, type RegraComissao } from '@/lib/parceiros';
import { formatCurrencyPrecise } from '@/lib/utils';
import type { ParceiroComissaoTipo } from '@/types/supabase';

const PAGE_SIZES = [10, 25, 50];

export type AdminParceiroListItem = {
  id: string;
  nome: string;
  codigo: string;
  ativo: boolean;
  comissaoTipo: ParceiroComissaoTipo;
  comissaoValor: number | null;
  temPix: boolean;
  gestorNome: string | null;
  marinheiroNome: string | null;
  indicacoes: number;
  /** Comissão já liberada e ainda não paga (R$). */
  aPagar: number;
};

type SortKey = 'nome' | 'codigo' | 'status' | 'created_at';

type Props = { parceiros: AdminParceiroListItem[]; total: number; page: number; perPage: number; comissaoPadrao: RegraComissao };

function getPageNumbers(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  if (current > 3) pages.push('…');
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push('…');
  pages.push(total);
  return pages;
}

function ThSortable({ col, label, className = '', sortKey, sortDir, onSort }: {
  col: SortKey; label: string; className?: string; sortKey: SortKey; sortDir: 'asc' | 'desc'; onSort: (col: SortKey) => void;
}) {
  const active = sortKey === col;
  return (
    <th onClick={() => onSort(col)} className={`pb-3 px-4 text-[10px] font-bold tracking-wider uppercase cursor-pointer select-none whitespace-nowrap ${className}`}>
      <div className="flex items-center gap-1 text-slate-400 hover:text-[#0B2447] transition-colors">
        {label}
        <span className="flex flex-col">
          <ChevronUp className={`w-2.5 h-2.5 -mb-0.5 ${active && sortDir === 'asc' ? 'text-[#0B2447]' : 'text-slate-300'}`} />
          <ChevronDown className={`w-2.5 h-2.5 ${active && sortDir === 'desc' ? 'text-[#0B2447]' : 'text-slate-300'}`} />
        </span>
      </div>
    </th>
  );
}

function ThPlain({ label, className = '' }: { label: string; className?: string }) {
  return <th className={`pb-3 px-4 text-[10px] font-bold text-slate-400 tracking-wider uppercase whitespace-nowrap ${className}`}>{label}</th>;
}

export default function AdminParceirosGrid({ parceiros, total, page, perPage, comissaoPadrao }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const sortKey = (searchParams.get('sort') ?? 'created_at') as SortKey;
  const sortDir = searchParams.get('dir') === 'asc' ? 'asc' : 'desc';
  const status = searchParams.get('status') ?? '';

  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [isNavigating, startNavigation] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  const setParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '') params.delete(key);
        else params.set(key, value);
      }
      startNavigation(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
    },
    [router, pathname, searchParams],
  );

  // Busca com debounce: só consulta o servidor após 400ms sem digitação.
  useEffect(() => {
    const current = searchParams.get('q') ?? '';
    if (search === current) return;
    const t = setTimeout(() => setParams({ q: search, page: null }), 400);
    return () => clearTimeout(t);
  }, [search, searchParams, setParams]);

  function handleToggle(item: AdminParceiroListItem) {
    if (pendingId) return;
    setPendingId(item.id);
    startTransition(async () => {
      const r = await alternarStatusParceiro(item.id, !item.ativo);
      if (!r.ok) alert(r.error);
      setPendingId(null);
      router.refresh();
    });
  }

  async function handleDelete(item: AdminParceiroListItem) {
    if (!confirm(`Excluir o parceiro "${item.nome}"? Esta ação não pode ser desfeita.`)) return;
    setDeletingId(item.id);
    const result = await excluirParceiro(item.id);
    if (result.ok) router.refresh();
    else alert(result.error);
    setDeletingId(null);
  }

  async function copiar(item: AdminParceiroListItem) {
    try {
      await navigator.clipboard.writeText(item.codigo);
      setCopiadoId(item.id);
      setTimeout(() => setCopiadoId((c) => (c === item.id ? null : c)), 1500);
    } catch { /* sem permissão de área de transferência */ }
  }

  function handleSort(key: SortKey) {
    if (sortKey === key) setParams({ dir: sortDir === 'asc' ? 'desc' : 'asc', page: null });
    else setParams({ sort: key, dir: 'asc', page: null });
  }

  const goToPage = (n: number) => setParams({ page: n <= 1 ? null : String(n) });
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div>
      <div className="mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          {isNavigating
            ? <Loader2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 animate-spin pointer-events-none" />
            : <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />}
          <input
            type="text"
            placeholder="Buscar por nome ou código..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 focus:border-[#0B2447]/40 transition"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setParams({ status: e.target.value, page: null })}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 cursor-pointer"
        >
          <option value="">Todos os status</option>
          <option value="ativos">Ativos</option>
          <option value="inativos">Desativados</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {parceiros.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Handshake className="w-12 h-12 text-slate-200 mb-4" />
            <p className="text-sm font-medium text-slate-500">
              {search || status ? 'Nenhum parceiro encontrado' : 'Nenhum parceiro cadastrado'}
            </p>
            {(search || status) && <p className="text-xs text-slate-400 mt-1">Tente outros termos de busca ou filtros.</p>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100">
                  <ThSortable col="nome" label="Parceiro" className="pl-6" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <ThSortable col="codigo" label="Código" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <ThPlain label="Vínculo" />
                  <ThPlain label="Comissão" />
                  <ThPlain label="Indicações" />
                  <ThPlain label="A pagar" />
                  <ThSortable col="status" label="Status" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                  <th className="pb-3 px-4 pr-6 text-[10px] font-bold text-slate-400 tracking-wider uppercase text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {parceiros.map((p) => {
                  const isPending = pendingId === p.id;
                  const isDeleting = deletingId === p.id;
                  const jaUsado = p.indicacoes > 0;
                  return (
                    <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 pl-6 pr-4">
                        <p className="text-sm font-semibold text-[#0B2447] leading-tight">{p.nome}</p>
                        {!p.temPix && <p className="text-[10px] text-amber-600 mt-0.5">Sem Pix cadastrado</p>}
                      </td>

                      <td className="py-4 px-4">
                        <button
                          type="button"
                          onClick={() => copiar(p)}
                          title="Copiar código"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 px-2.5 py-1 font-mono text-sm font-bold tracking-widest text-[#0B2447] transition"
                        >
                          {p.codigo}
                          {copiadoId === p.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-400" />}
                        </button>
                      </td>

                      <td className="py-4 px-4 text-sm text-slate-600">
                        {p.marinheiroNome ? (
                          <>
                            <p className="whitespace-nowrap">{p.marinheiroNome}</p>
                            <p className="text-[10px] text-slate-400">marinheiro{p.gestorNome ? ` · ${p.gestorNome}` : ''}</p>
                          </>
                        ) : p.gestorNome ? (
                          <>
                            <p className="whitespace-nowrap">{p.gestorNome}</p>
                            <p className="text-[10px] text-slate-400">gestor</p>
                          </>
                        ) : <span className="text-slate-300 text-xs">—</span>}
                      </td>

                      <td className="py-4 px-4">
                        {(() => {
                          const c = resolverComissao({ tipo: p.comissaoTipo, valor: p.comissaoValor }, comissaoPadrao);
                          if (c.valor == null) {
                            return (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 whitespace-nowrap">
                                <AlertTriangle className="w-3 h-3" /> Definir
                              </span>
                            );
                          }
                          return (
                            <>
                              <span className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${
                                c.origem === 'padrao' ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700'
                              }`}>
                                {resumoComissao(c.tipo, c.valor)}
                              </span>
                              <p className="text-[10px] text-slate-400 mt-1">
                                {c.tipo === 'fixa' ? 'taxa fixa' : '% da comissão do Boatzy'}
                                {c.origem === 'padrao' ? ' · padrão' : ''}
                              </p>
                            </>
                          );
                        })()}
                      </td>

                      <td className="py-4 px-4 text-sm font-medium text-slate-700">{p.indicacoes}</td>

                      <td className="py-4 px-4 text-sm whitespace-nowrap">
                        {p.aPagar > 0 ? (
                          <Link href={`/administrator/financeiro/comissoes?parceiro=${p.id}`} className="font-semibold text-emerald-700 hover:underline">
                            {formatCurrencyPrecise(p.aPagar)}
                          </Link>
                        ) : <span className="text-slate-300 text-xs">—</span>}
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={p.ativo}
                            disabled={isPending}
                            onClick={() => handleToggle(p)}
                            title={p.ativo ? 'Desativar parceiro' : 'Ativar parceiro'}
                            className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${p.ativo ? 'bg-emerald-500' : 'bg-slate-300'}`}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${p.ativo ? 'translate-x-4' : 'translate-x-0.5'}`} />
                          </button>
                          {isPending
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                            : <span className={`text-[11px] font-semibold ${p.ativo ? 'text-emerald-700' : 'text-slate-500'}`}>{p.ativo ? 'Ativo' : 'Desativado'}</span>}
                        </div>
                      </td>

                      <td className="py-4 px-4 pr-6">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/administrator/parceiros/${p.id}/editar`}
                            title="Editar"
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-[#0B2447] hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          <button
                            title={jaUsado ? 'Parceiro com indicações — desative em vez de excluir' : 'Excluir'}
                            disabled={jaUsado || isDeleting}
                            onClick={() => handleDelete(p)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-400"
                          >
                            {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <p className="text-xs text-slate-400">
                Mostrando <span className="font-semibold text-slate-600">{(page - 1) * perPage + 1}–{Math.min(page * perPage, total)}</span> de{' '}
                <span className="font-semibold text-slate-600">{total}</span> parceiros
              </p>
              <label className="flex items-center gap-1.5 text-xs text-slate-400">
                Por página:
                <select
                  value={perPage}
                  onChange={(ev) => setParams({ per: ev.target.value === '10' ? null : ev.target.value, page: null })}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20 cursor-pointer"
                >
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button onClick={() => goToPage(1)} disabled={page === 1} title="Primeira página" className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronsLeft className="w-3.5 h-3.5" /></button>
                <button onClick={() => goToPage(Math.max(1, page - 1))} disabled={page === 1} title="Página anterior" className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronLeft className="w-3.5 h-3.5" /></button>
                {getPageNumbers(page, totalPages).map((n, i) =>
                  n === '…' ? (
                    <span key={`e-${i}`} className="w-7 h-7 flex items-center justify-center text-xs text-slate-400">…</span>
                  ) : (
                    <button key={n} onClick={() => goToPage(n)} className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${n === page ? 'bg-[#0B2447] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}>{n}</button>
                  ),
                )}
                <button onClick={() => goToPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} title="Próxima página" className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronRight className="w-3.5 h-3.5" /></button>
                <button onClick={() => goToPage(totalPages)} disabled={page === totalPages} title="Última página" className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronsRight className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
