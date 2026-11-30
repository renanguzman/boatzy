'use server';

import { createClient } from '@/lib/supabase/server';
import {
  confirmarCodigoVerificacao,
  enviarCodigoVerificacao,
  statusVerificacaoWhatsapp,
  type ConfirmarCodigoResult,
  type EnviarCodigoResult,
} from './verificacao';

/**
 * Server actions da verificação do celular por WhatsApp (SPEC §110.4) — sempre do usuário logado
 * (o telefone é o `users.phone` dele; nunca vem do navegador). Prontas para a tela de cadastro /
 * "Minha conta" / painel quando os gatilhos forem definidos.
 */

async function usuarioLogado(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function obterStatusWhatsapp() {
  const userId = await usuarioLogado();
  if (!userId) return null;
  return statusVerificacaoWhatsapp(userId);
}

export async function solicitarCodigoWhatsapp(): Promise<EnviarCodigoResult | { ok: false; error: 'nao_autenticado' }> {
  const userId = await usuarioLogado();
  if (!userId) return { ok: false, error: 'nao_autenticado' };
  return enviarCodigoVerificacao(userId);
}

export async function confirmarCodigoWhatsapp(codigo: string): Promise<ConfirmarCodigoResult | { ok: false; error: 'nao_autenticado' }> {
  const userId = await usuarioLogado();
  if (!userId) return { ok: false, error: 'nao_autenticado' };
  if (typeof codigo !== 'string') return { ok: false, error: 'codigo_invalido' };
  return confirmarCodigoVerificacao(userId, codigo);
}
