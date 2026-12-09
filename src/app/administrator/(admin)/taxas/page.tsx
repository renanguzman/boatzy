import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Percent, Users, Handshake } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getTaxaGeral } from '@/lib/taxas';
import { getComissaoPadraoParceiro } from '@/lib/parceiros-config';
import { resolverComissao, resumoComissao } from '@/lib/parceiros';
import ComissaoParceiroCard from './_components/ComissaoParceiroCard';
import TaxaGeralCard from './_components/TaxaGeralCard';
import AdminTaxasGestoresGrid, { type AdminGestorTaxaItem } from './_components/AdminTaxasGestoresGrid';

const PAGE_SIZES = [10, 25, 50] as const;

// Colunas ordenáveis no servidor (colunas diretas da tabela users).
const SORT_COLUMNS: Record<string, string> = {
  nome: 'name',
  cadastro: 'created_at',
};

type SearchParams = { aba?: string; q?: string; page?: string; per?: string; sort?: string; dir?: string };

export default async function AdminTaxasPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/administrator/login');

  const sp = await searchParams;
  const aba: 'gestores' | 'parceiros' = sp.aba === 'parceiros' ? 'parceiros' : 'gestores';
  const perPage = PAGE_SIZES.includes(Number(sp.per) as (typeof PAGE_SIZES)[number]) ? Number(sp.per) : 10;
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const sortCol = SORT_COLUMNS[sp.sort ?? ''] ?? 'name';
  const ascending = sp.dir !== 'desc';
  // Remove caracteres que quebram a sintaxe do or() do PostgREST.
  const q = (sp.q ?? '').trim().replace(/[,()"]/g, '');

  const taxaGeral = await getTaxaGeral();

  // Ids de todos os usuários com role 'gestor' — universo de quem pode ter taxa específica.
  const { data: gestorRoles } = await supabaseAdmin
    .from('user_roles')
    .select('user_id')
    .eq('role', 'gestor');
  const gestorIds = [...new Set((gestorRoles ?? []).map((r) => r.user_id))];

  let gestores: AdminGestorTaxaItem[] = [];
  let total = 0;

  if (gestorIds.length > 0) {
    let query = supabaseAdmin
      .from('users')
      .select('id, name, email, created_at', { count: 'exact' })
      .in('id', gestorIds);

    if (q) query = query.or(`name.ilike.%${q}%,email.ilike.%${q}%`);

    // Desempate por id para paginação estável quando a coluna ordenada repete valores.
    const { data, count } = await query
      .order(sortCol, { ascending })
      .order('id', { ascending: true })
      .range((page - 1) * perPage, page * perPage - 1);

    total = count ?? 0;
    const rows = data ?? [];
    const pageIds = rows.map((r) => r.id);

    const { data: overrides } =
      pageIds.length > 0
        ? await supabaseAdmin
            .from('usuario_taxa')
            .select('user_id, taxa_percent, ativo, data_validade, observacao')
            .in('user_id', pageIds)
        : { data: [] as { user_id: string; taxa_percent: number; ativo: boolean; data_validade: string | null; observacao: string | null }[] };

    const overridesByUser = new Map((overrides ?? []).map((o) => [o.user_id, o]));

    gestores = rows.map((r) => {
      const override = overridesByUser.get(r.id) ?? null;
      return {
        id: r.id,
        name: r.name,
        email: r.email,
        createdAt: r.created_at,
        taxaEspecifica: override
          ? {
              taxaPercent: Number(override.taxa_percent),
              ativo: override.ativo,
              dataValidade: override.data_validade,
              observacao: override.observacao,
            }
          : null,
      };
    });
  }

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#0B2447]/5 flex items-center justify-center">
          <Percent className="w-5 h-5 text-[#0B2447]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0B2447]">Taxas</h1>
          <p className="text-sm text-slate-500">
            Taxa geral e taxas específicas dos gestores, e a comissão paga aos parceiros.
          </p>
        </div>
      </div>

      <nav className="mb-6 flex gap-1 border-b border-slate-200" aria-label="Tipo de taxa">
        {([
          { chave: 'gestores', label: 'Taxa de Gestores', icon: Users, href: '/administrator/taxas' },
          { chave: 'parceiros', label: 'Taxas de Parceiros', icon: Handshake, href: '/administrator/taxas?aba=parceiros' },
        ] as const).map(({ chave, label, icon: Icon, href }) => (
          <Link
            key={chave}
            href={href}
            aria-current={chave === aba ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-2 px-4 py-2.5 -mb-px text-sm font-semibold border-b-2 transition-colors ${
              chave === aba ? 'border-[#0B2447] text-[#0B2447]' : 'border-transparent text-slate-400 hover:text-[#0B2447]'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </Link>
        ))}
      </nav>

      {aba === 'gestores' ? (
        <>
      <div className="mb-8">
        <TaxaGeralCard taxaAtual={taxaGeral} />
      </div>

      <AdminTaxasGestoresGrid
        gestores={gestores}
        total={total}
        page={page}
        perPage={perPage}
        taxaGeralPercent={taxaGeral?.taxaPercent ?? null}
      />
        </>
      ) : (
        <TaxasParceiros />
      )}
    </div>
  );
}

/** Aba "Taxas de Parceiros": comissão padrão (editável) + a comissão efetiva de cada parceiro. */
async function TaxasParceiros() {
  const [padrao, { data }] = await Promise.all([
    getComissaoPadraoParceiro(),
    supabaseAdmin
      .from('parceiro')
      .select('id, nome, codigo, ativo, comissao_tipo, comissao_valor')
      .order('nome', { ascending: true })
      .limit(500),
  ]);
  const parceiros = data ?? [];

  return (
    <div className="space-y-6">
      <ComissaoParceiroCard tipo={padrao.tipo} valor={padrao.valor} />

      <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-sm font-bold text-[#0B2447]">Comissão de cada parceiro</h2>
            <p className="text-xs text-slate-500">Quem não tem valor próprio usa o padrão acima. A comissão própria é definida no cadastro do parceiro.</p>
          </div>
          <Link href="/administrator/parceiros" className="text-sm font-semibold text-[#0B3D91] hover:underline">Ver parceiros</Link>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-6 py-2.5">Parceiro</th>
                <th className="px-3 py-2.5">Código</th>
                <th className="px-3 py-2.5">Comissão aplicada</th>
                <th className="px-3 py-2.5">Origem</th>
                <th className="px-6 py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {parceiros.length === 0 && (
                <tr><td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-400">Nenhum parceiro cadastrado.</td></tr>
              )}
              {parceiros.map((p) => {
                const c = resolverComissao({ tipo: p.comissao_tipo, valor: p.comissao_valor != null ? Number(p.comissao_valor) : null }, padrao);
                return (
                  <tr key={p.id} className={p.ativo ? '' : 'opacity-60'}>
                    <td className="px-6 py-3 font-semibold text-[#0B2447]">
                      {p.nome}{!p.ativo && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">inativo</span>}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs font-semibold tracking-widest text-slate-600">{p.codigo}</td>
                    <td className="px-3 py-3 text-slate-700">
                      {c.valor == null ? <span className="font-semibold text-amber-600">Não definida</span> : resumoComissao(c.tipo, c.valor)}
                      {c.valor != null && c.tipo === 'percentual' && <span className="block text-[10px] text-slate-400">da comissão do Boatzy</span>}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">{c.origem === 'parceiro' ? 'Própria' : c.origem === 'padrao' ? 'Padrão' : '—'}</td>
                    <td className="px-6 py-3 text-right">
                      <Link href={`/administrator/parceiros/${p.id}/editar`} className="text-xs font-semibold text-[#0B3D91] hover:underline">Editar</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
