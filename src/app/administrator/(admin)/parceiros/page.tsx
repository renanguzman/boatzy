import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Handshake, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getComissaoPadraoParceiro } from '@/lib/parceiros-config';
import AdminParceirosGrid, { type AdminParceiroListItem } from './_components/AdminParceirosGrid';

const PAGE_SIZES = [10, 25, 50] as const;

// Colunas ordenáveis no servidor (colunas da própria tabela parceiro).
const SORT_COLUMNS: Record<string, string> = {
  nome: 'nome',
  codigo: 'codigo',
  status: 'ativo',
  created_at: 'created_at',
};

type SearchParams = { q?: string; page?: string; per?: string; sort?: string; dir?: string; status?: string };

export default async function AdminParceirosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const sp = await searchParams;
  const perPage = PAGE_SIZES.includes(Number(sp.per) as (typeof PAGE_SIZES)[number]) ? Number(sp.per) : 10;
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const sortCol = SORT_COLUMNS[sp.sort ?? ''] ?? 'created_at';
  const ascending = sp.dir === 'asc';
  const status = sp.status === 'ativos' || sp.status === 'inativos' ? sp.status : '';
  // Remove caracteres que quebram a sintaxe do or() do PostgREST.
  const q = (sp.q ?? '').trim().replace(/[,()"%]/g, '');

  let query = supabaseAdmin
    .from('parceiro')
    .select(`
      id, nome, codigo, ativo, comissao_tipo, comissao_valor, pix_chave, created_at,
      gestor:gestor_id ( name ),
      equipe_membro:equipe_membro_id ( nome_completo ),
      reserva ( count )
    `, { count: 'exact' });

  if (q) query = query.or(`nome.ilike.%${q}%,codigo.ilike.%${q}%`);
  if (status === 'ativos') query = query.eq('ativo', true);
  if (status === 'inativos') query = query.eq('ativo', false);

  // Desempate por id para paginação estável quando a coluna ordenada repete valores.
  const [{ data, count }, comissaoPadrao] = await Promise.all([
    query
      .order(sortCol, { ascending })
      .order('id', { ascending: true })
      .range((page - 1) * perPage, page * perPage - 1),
    getComissaoPadraoParceiro(),
  ]);

  const rows = (data ?? []) as unknown as {
    id: string;
    nome: string;
    codigo: string;
    ativo: boolean;
    comissao_tipo: 'fixa' | 'percentual';
    comissao_valor: number | null;
    pix_chave: string | null;
    created_at: string;
    gestor: { name: string } | null;
    equipe_membro: { nome_completo: string } | null;
    reserva: { count: number }[];
  }[];

  // Comissão já liberada (a pagar) por parceiro da página — SPEC §116.
  const aPagarPorParceiro = new Map<string, number>();
  if (rows.length) {
    const { data: liberadas } = await supabaseAdmin
      .from('comissao_parceiro_situacao')
      .select('parceiro_id, valor')
      .eq('situacao', 'a_pagar')
      .in('parceiro_id', rows.map((r) => r.id));
    for (const c of liberadas ?? []) aPagarPorParceiro.set(c.parceiro_id, (aPagarPorParceiro.get(c.parceiro_id) ?? 0) + Number(c.valor ?? 0));
  }

  const parceiros: AdminParceiroListItem[] = rows.map((r) => ({
    id: r.id,
    nome: r.nome,
    codigo: r.codigo,
    ativo: r.ativo,
    comissaoTipo: r.comissao_tipo,
    comissaoValor: r.comissao_valor != null ? Number(r.comissao_valor) : null,
    temPix: !!r.pix_chave,
    gestorNome: r.gestor?.name ?? null,
    marinheiroNome: r.equipe_membro?.nome_completo ?? null,
    indicacoes: r.reserva[0]?.count ?? 0,
    aPagar: aPagarPorParceiro.get(r.id) ?? 0,
  }));

  return (
    <div className="p-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0B2447]/5 flex items-center justify-center">
            <Handshake className="w-5 h-5 text-[#0B2447]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0B2447]">Parceiros</h1>
            <p className="text-sm text-slate-500">
              Quem indica clientes ao Boatzy. Cada parceiro tem um código próprio, informado pelo
              cliente ao solicitar a reserva, e uma comissão descontada da comissão do Boatzy.
            </p>
          </div>
        </div>
        <Link
          href="/administrator/parceiros/novo"
          className="flex items-center gap-2 bg-[#0B2447] hover:bg-[#0B3D91] text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors shadow-md shadow-[#0B2447]/10 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Novo parceiro
        </Link>
      </div>

      <AdminParceirosGrid parceiros={parceiros} total={count ?? 0} page={page} perPage={perPage} comissaoPadrao={comissaoPadrao} />
    </div>
  );
}
