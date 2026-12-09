import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';

/** Opção de um campo de busca (gestor ou marinheiro). `gestorId` só existe no marinheiro (dono da equipe). */
export type OpcaoVinculo = { id: string; titulo: string; subtitulo: string; gestorId?: string };

const LIMITE = 12;
/** Remove caracteres que quebram a sintaxe do or()/ilike do PostgREST. */
const limpar = (q: string) => q.trim().replace(/[,()"%*\\]/g, '').slice(0, 60);

/** Busca de gestores por nome ou e-mail (vazio = primeiros em ordem alfabética). */
export async function buscarGestores(q: string): Promise<OpcaoVinculo[]> {
  const termo = limpar(q);
  let query = supabaseAdmin
    .from('users')
    .select('id, name, email, user_roles!inner ( role )')
    .eq('user_roles.role', 'gestor')
    .order('name', { ascending: true })
    .limit(LIMITE);
  if (termo) query = query.or(`name.ilike.%${termo}%,email.ilike.%${termo}%`);
  const { data } = await query;
  return ((data ?? []) as unknown as { id: string; name: string; email: string }[])
    .map((u) => ({ id: u.id, titulo: u.name, subtitulo: u.email }));
}

/** Busca de marinheiros (equipe ativa com função "marinheiro"), opcionalmente só os de um gestor. */
export async function buscarMarinheiros(q: string, gestorId: string | null): Promise<OpcaoVinculo[]> {
  const termo = limpar(q);
  let query = supabaseAdmin
    .from('equipe_membro')
    .select('id, nome_completo, owner_id, owner:owner_id ( name )')
    .eq('funcao', 'marinheiro')
    .eq('ativo', true)
    .eq('is_gestor', false)
    .order('nome_completo', { ascending: true })
    .limit(LIMITE);
  if (gestorId) query = query.eq('owner_id', gestorId);
  if (termo) query = query.ilike('nome_completo', `%${termo}%`);
  const { data } = await query;
  return ((data ?? []) as unknown as { id: string; nome_completo: string; owner_id: string; owner: { name: string } | null }[])
    .map((m) => ({ id: m.id, titulo: m.nome_completo, subtitulo: `Equipe de ${m.owner?.name ?? '—'}`, gestorId: m.owner_id }));
}

/** Rótulos do vínculo já salvo (edição), sem carregar listas. */
export async function carregarVinculoAtual(
  gestorId: string | null, equipeMembroId: string | null,
): Promise<{ gestor: OpcaoVinculo | null; marinheiro: OpcaoVinculo | null }> {
  const [g, m] = await Promise.all([
    gestorId ? supabaseAdmin.from('users').select('id, name, email').eq('id', gestorId).maybeSingle() : null,
    equipeMembroId
      ? supabaseAdmin.from('equipe_membro').select('id, nome_completo, owner_id, owner:owner_id ( name )').eq('id', equipeMembroId).maybeSingle()
      : null,
  ]);
  const gd = g?.data as { id: string; name: string; email: string } | null | undefined;
  const md = m?.data as unknown as { id: string; nome_completo: string; owner_id: string; owner: { name: string } | null } | null | undefined;
  return {
    gestor: gd ? { id: gd.id, titulo: gd.name, subtitulo: gd.email } : null,
    marinheiro: md ? { id: md.id, titulo: md.nome_completo, subtitulo: `Equipe de ${md.owner?.name ?? '—'}`, gestorId: md.owner_id } : null,
  };
}
