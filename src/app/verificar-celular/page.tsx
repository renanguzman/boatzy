import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { statusVerificacaoWhatsapp } from '@/lib/whatsapp/verificacao';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import VerificarCelularPagina from './VerificarCelularPagina';

export const dynamic = 'force-dynamic';

/**
 * Verificação do celular logo depois do cadastro por e-mail (cliente e gestor) — SPEC §112. O
 * `setup-cliente` e o `setup-role` mandam para cá quando a conta é nova. Quem já verificou segue direto.
 */
export default async function VerificarCelularPage({ searchParams }: { searchParams: Promise<{ redirect_to?: string }> }) {
  const { redirect_to } = await searchParams;
  const destino = redirect_to && redirect_to.startsWith('/') && !redirect_to.startsWith('//') ? redirect_to : '/';

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?redirect_to=${encodeURIComponent(`/verificar-celular?redirect_to=${destino}`)}`);

  const status = await statusVerificacaoWhatsapp(user.id);
  if (status.verificado) redirect(destino);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <VerificarCelularPagina celularAtual={status.telefone} destino={destino} />
      </main>
      <Footer />
    </div>
  );
}
