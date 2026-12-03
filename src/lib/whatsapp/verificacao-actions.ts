'use server';

import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { paraNumeroWhatsapp } from './telefone';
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

/**
 * Grava o celular do usuário logado (E.164, vindo do `PhoneInput`) para depois verificá-lo. Usado na
 * reserva por quem entrou por Google/Facebook/Apple e não tem celular. Trocar o número invalida a
 * verificação anterior (verificado = `phone_verificado = phone`, SPEC §110.4).
 */
export async function definirCelularWhatsapp(e164: string): Promise<{ ok: true } | { ok: false; error: 'nao_autenticado' | 'telefone_invalido' | 'erro' }> {
  const userId = await usuarioLogado();
  if (!userId) return { ok: false, error: 'nao_autenticado' };
  const bruto = typeof e164 === 'string' ? e164.trim() : '';
  if (!bruto.startsWith('+') || !paraNumeroWhatsapp(bruto)) return { ok: false, error: 'telefone_invalido' };
  const { error } = await supabaseAdmin.from('users').update({ phone: `+${bruto.replace(/\D/g, '')}` }).eq('id', userId);
  if (error) {
    console.error('[whatsapp/verificacao] definir celular', userId, error.message);
    return { ok: false, error: 'erro' };
  }
  return { ok: true };
}
