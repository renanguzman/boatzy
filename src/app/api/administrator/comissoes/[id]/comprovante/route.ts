import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { urlAssinadaDocumento } from '@/lib/documentos/arquivo-server';
import { ehUuid } from '@/lib/upload-imagem-server';
import { checkRoleInDb } from '@/lib/roles';

/**
 * Abre o comprovante de um pagamento a parceiro (bucket privado — SPEC §116). Só o admin:
 * o parceiro não tem login, então não há outro leitor.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) return NextResponse.json({ error: 'Comprovante não encontrado.' }, { status: 404 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sessão expirada.' }, { status: 401 });
  if (!(await checkRoleInDb(user.id, ['admin']))) return NextResponse.json({ error: 'Comprovante não encontrado.' }, { status: 404 });

  const { data: pg } = await supabaseAdmin
    .from('parceiro_pagamento').select('comprovante_key, comprovante_nome').eq('id', id).maybeSingle();
  if (!pg?.comprovante_key) return NextResponse.json({ error: 'Comprovante não encontrado.' }, { status: 404 });

  try {
    const url = await urlAssinadaDocumento(pg.comprovante_key, pg.comprovante_nome);
    return NextResponse.redirect(url, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[comissoes] falha ao assinar leitura do comprovante:', e);
    return NextResponse.json({ error: 'O armazenamento não respondeu. Tente novamente.' }, { status: 502 });
  }
}
