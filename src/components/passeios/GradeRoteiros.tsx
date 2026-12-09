import RoteiroCard from '@/app/buscar/_components/RoteiroCard';
import { createClient } from '@/lib/supabase/server';
import { getFavoritosRoteiroSet, type RoteiroTopCard } from '@/lib/roteiros-top';

/**
 * Grade de cards de roteiro das páginas de conteúdo (SPEC §123.4–5) — os mesmos
 * cards da busca, com o favorito do usuário logado.
 */
export default async function GradeRoteiros({ roteiros }: { roteiros: RoteiroTopCard[] }) {
  if (roteiros.length === 0) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const favoritos = user ? await getFavoritosRoteiroSet(user.id, roteiros.map((r) => r.id)) : new Set<string>();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {roteiros.map((r) => (
        <RoteiroCard
          key={r.id}
          roteiro={r}
          initialFavorito={favoritos.has(r.id)}
          avaliacaoResumo={r.total > 0 ? { media: r.media, total: r.total } : null}
        />
      ))}
    </div>
  );
}
