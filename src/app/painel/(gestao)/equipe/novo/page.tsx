import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import MembroForm from '../_components/MembroForm';

export default async function NovoMembroPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/painel/login');

  const { data } = await supabaseAdmin
    .from('embarcacao')
    .select('id, nome')
    .eq('owner_id', user.id)
    .order('nome', { ascending: true });
  const embarcacoes = (data ?? []) as { id: string; nome: string }[];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl">
      <Link
        href="/painel/equipe"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B2447] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar à equipe
      </Link>

      <h1 className="mt-4 text-xl sm:text-2xl font-bold text-[#0B2447]">Novo membro</h1>
      <p className="text-slate-500 mt-0.5 text-sm mb-6">
        Cadastre alguém que ajuda a cuidar das suas embarcações. Ao confirmar uma reserva, você indica quem vai atender o cliente.
      </p>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {embarcacoes.length === 0 ? (
          <p className="text-sm text-slate-500">
            Cadastre uma embarcação antes de adicionar membros à equipe.{' '}
            <Link href="/painel/embarcacoes" className="font-semibold text-[#0B3D91] hover:underline">Ir para Embarcações</Link>
          </p>
        ) : (
          <MembroForm embarcacoes={embarcacoes} />
        )}
      </div>
    </div>
  );
}
