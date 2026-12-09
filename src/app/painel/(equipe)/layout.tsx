import { redirect } from 'next/navigation';
import Header from '@/components/painel/Header';
import SidebarEquipe from '@/components/painel/SidebarEquipe';
import AtualizarEquipe from '@/components/painel/AtualizarEquipe';
import { MenuMobileProvider } from '@/components/painel/MenuMobile';
import { createClient } from '@/lib/supabase/server';
import { checkRoleInDb } from '@/lib/roles';
import { contarPendentesEquipe, getVinculosEquipe } from '@/lib/equipe-acesso';

/**
 * Painel da EQUIPE (SPEC §122) — para quem tem conta vinculada a um membro da equipe de um
 * gestor, com o acesso liberado. Não exige o papel `gestor` (o acesso vem do vínculo) e não
 * passa pelo layout do gestor: as telas daqui só mostram o que `src/lib/equipe-acesso.ts` libera.
 */
export default async function EquipeLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/painel/login');

  const vinculos = await getVinculosEquipe(user.id);
  // Sem nenhum vínculo liberado (nem convite pendente): não há painel da equipe.
  if (vinculos.length === 0) redirect('/painel');

  const [pendentes, ehGestor] = await Promise.all([
    contarPendentesEquipe(user.id),
    checkRoleInDb(user.id, ['gestor']),
  ]);

  return (
    <MenuMobileProvider>
      <div className="painel-shell flex h-dvh overflow-hidden bg-[#F8F9FB]">
        <SidebarEquipe pendentes={pendentes} ehGestor={ehGestor} />
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <Header modo="equipe" />
          <AtualizarEquipe />
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain pb-[env(safe-area-inset-bottom)]">
            {children}
          </main>
        </div>
      </div>
    </MenuMobileProvider>
  );
}
