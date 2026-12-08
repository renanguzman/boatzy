import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';

export type GestorOption = { id: string; nome: string; email: string };
export type MarinheiroOption = { id: string; nome: string; gestorId: string; gestorNome: string };

/** Gestores e marinheiros (equipe ativa com função "marinheiro") que podem ser vinculados a um parceiro. */
export async function carregarOpcoesVinculo(): Promise<{ gestores: GestorOption[]; marinheiros: MarinheiroOption[] }> {
  const [{ data: roles }, { data: membros }] = await Promise.all([
    supabaseAdmin.from('user_roles').select('users ( id, name, email )').eq('role', 'gestor'),
    supabaseAdmin
      .from('equipe_membro')
      .select('id, nome_completo, owner_id, owner:owner_id ( name )')
      .eq('funcao', 'marinheiro')
      .eq('ativo', true)
      .eq('is_gestor', false)
      .order('nome_completo', { ascending: true }),
  ]);

  const gestores = ((roles ?? []) as unknown as { users: { id: string; name: string; email: string } | null }[])
    .map((r) => r.users)
    .filter((u): u is { id: string; name: string; email: string } => !!u)
    .map((u) => ({ id: u.id, nome: u.name, email: u.email }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const marinheiros = ((membros ?? []) as unknown as {
    id: string; nome_completo: string; owner_id: string; owner: { name: string } | null;
  }[]).map((m) => ({ id: m.id, nome: m.nome_completo, gestorId: m.owner_id, gestorNome: m.owner?.name ?? '—' }));

  return { gestores, marinheiros };
}
