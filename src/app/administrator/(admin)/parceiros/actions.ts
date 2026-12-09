'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { registrarAuditoria } from '@/lib/financeiro/auditoria';
import { formatarChavePix, validarRecebimento } from '@/lib/recebimento-tipos';
import type { ParceiroComissaoTipo, PixTipoChave } from '@/types/supabase';
import { buscarGestores, buscarMarinheiros, type OpcaoVinculo } from './_lib/opcoes-vinculo';

type AuthResult = { ok: true; adminId: string } | { ok: false; error: string };

async function requireAdmin(): Promise<AuthResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!(await checkRoleInDb(user.id, ['admin']))) return { ok: false, error: 'Acesso não autorizado.' };
  return { ok: true, adminId: user.id };
}

type ActionResult = { ok: true } | { ok: false; error: string };

export type ParceiroPayload = {
  nome: string;
  gestorId: string | null;
  equipeMembroId: string | null;
  comissaoTipo: ParceiroComissaoTipo;
  /** Em branco = comissão ainda não definida. */
  comissaoValor: string;
  /** Pix opcional no cadastro (obrigatório só para pagar a comissão): ou tudo em branco, ou tudo preenchido. */
  pixTipoChave: PixTipoChave;
  pixChave: string;
  titularNome: string;
  titularDocumento: string;
  observacao: string;
  ativo: boolean;
};

type SalvarResult = { ok: true; parceiroId: string; codigo: string } | { ok: false; error: string };

function paraNumero(v: string): number | null {
  const t = v.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

type Registro = {
  nome: string;
  gestor_id: string | null;
  equipe_membro_id: string | null;
  comissao_tipo: ParceiroComissaoTipo;
  comissao_valor: number | null;
  pix_tipo_chave: PixTipoChave | null;
  pix_chave: string | null;
  titular_nome: string | null;
  titular_documento: string | null;
  observacao: string | null;
  ativo: boolean;
};

/** Valida o formulário e devolve o registro a gravar (vínculo com marinheiro herda o gestor dono dele). */
async function montarRegistro(p: ParceiroPayload): Promise<{ ok: true; registro: Registro } | { ok: false; error: string }> {
  const nome = p.nome.trim().replace(/\s+/g, ' ');
  if (nome.length < 2) return { ok: false, error: 'Informe o nome do parceiro.' };
  if (nome.length > 120) return { ok: false, error: 'O nome do parceiro deve ter até 120 caracteres.' };

  if (p.comissaoTipo !== 'fixa' && p.comissaoTipo !== 'percentual') {
    return { ok: false, error: 'Tipo de comissão inválido.' };
  }
  const valor = paraNumero(p.comissaoValor);
  if (p.comissaoValor.trim() && valor === null) return { ok: false, error: 'Valor da comissão inválido.' };
  if (valor !== null) {
    if (valor <= 0) return { ok: false, error: 'O valor da comissão deve ser maior que zero.' };
    if (p.comissaoTipo === 'percentual' && valor > 100) return { ok: false, error: 'A comissão percentual não pode passar de 100%.' };
  }

  // Vínculo: marinheiro (equipe_membro) → o gestor é o dono dele; gestor avulso → precisa ter a role.
  let gestorId = p.gestorId || null;
  const equipeMembroId = p.equipeMembroId || null;

  if (equipeMembroId) {
    const { data: membro } = await supabaseAdmin
      .from('equipe_membro')
      .select('id, owner_id, funcao')
      .eq('id', equipeMembroId)
      .maybeSingle();
    if (!membro) return { ok: false, error: 'Marinheiro não encontrado.' };
    if (membro.funcao !== 'marinheiro') return { ok: false, error: 'O vínculo só aceita membros da equipe com função de marinheiro.' };
    if (gestorId && gestorId !== membro.owner_id) {
      return { ok: false, error: 'O marinheiro escolhido não pertence ao gestor selecionado.' };
    }
    gestorId = membro.owner_id;
  } else if (gestorId) {
    const { data: role } = await supabaseAdmin
      .from('user_roles')
      .select('user_id')
      .eq('user_id', gestorId)
      .eq('role', 'gestor')
      .maybeSingle();
    if (!role) return { ok: false, error: 'O usuário escolhido não é um gestor.' };
  }

  // Pix: opcional, mas se começou a preencher precisa estar completo e válido.
  const temPix = !!(p.pixChave.trim() || p.titularNome.trim() || p.titularDocumento.trim());
  let pix: Pick<Registro, 'pix_tipo_chave' | 'pix_chave' | 'titular_nome' | 'titular_documento'> = {
    pix_tipo_chave: null, pix_chave: null, titular_nome: null, titular_documento: null,
  };
  if (temPix) {
    const v = validarRecebimento({
      tipo: 'pix',
      pixTipoChave: p.pixTipoChave,
      pixChave: p.pixChave,
      bancoCodigo: '', bancoNome: '', agencia: '', conta: '', contaDigito: '', tipoConta: 'corrente',
      titularNome: p.titularNome,
      titularDocumento: p.titularDocumento,
    });
    if (!v.ok) return { ok: false, error: Object.values(v.erros)[0] ?? 'Dados de Pix inválidos.' };
    pix = {
      pix_tipo_chave: v.dados.pix_tipo_chave,
      pix_chave: v.dados.pix_chave,
      titular_nome: v.dados.titular_nome,
      titular_documento: v.dados.titular_documento,
    };
  }

  return {
    ok: true,
    registro: {
      nome,
      gestor_id: gestorId,
      equipe_membro_id: equipeMembroId,
      comissao_tipo: p.comissaoTipo,
      comissao_valor: valor,
      ...pix,
      observacao: p.observacao.trim() || null,
      ativo: p.ativo,
    },
  };
}

/** Versão sem a chave Pix inteira, para a trilha de auditoria. */
function paraAuditoria(r: Registro | Record<string, unknown>) {
  const { pix_chave, pix_tipo_chave, ...resto } = r as Registro;
  return { ...resto, pix: pix_chave ? formatarChavePix(pix_tipo_chave, pix_chave, true) : null };
}

export async function criarParceiro(payload: ParceiroPayload): Promise<SalvarResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const montado = await montarRegistro(payload);
  if (!montado.ok) return montado;

  // O código é gerado pelo banco (trigger) — curto, único no sistema, imutável.
  const { data, error } = await supabaseAdmin
    .from('parceiro')
    .insert(montado.registro)
    .select('id, codigo')
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? 'Erro ao cadastrar o parceiro.' };

  await registrarAuditoria({
    adminId: auth.adminId, acao: 'parceiro.criar', entidade: 'parceiro', entidadeId: data.id,
    depois: { ...paraAuditoria(montado.registro), codigo: data.codigo },
  });
  revalidatePath('/administrator/parceiros');
  return { ok: true, parceiroId: data.id, codigo: data.codigo };
}

export async function atualizarParceiro(parceiroId: string, payload: ParceiroPayload): Promise<SalvarResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const montado = await montarRegistro(payload);
  if (!montado.ok) return montado;

  const { data: antes } = await supabaseAdmin.from('parceiro').select('*').eq('id', parceiroId).maybeSingle();
  if (!antes) return { ok: false, error: 'Parceiro não encontrado.' };

  const { data, error } = await supabaseAdmin
    .from('parceiro')
    .update(montado.registro)
    .eq('id', parceiroId)
    .select('id, codigo')
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? 'Erro ao salvar o parceiro.' };

  await registrarAuditoria({
    adminId: auth.adminId, acao: 'parceiro.atualizar', entidade: 'parceiro', entidadeId: parceiroId,
    antes: paraAuditoria(antes), depois: paraAuditoria(montado.registro),
  });
  revalidatePath('/administrator/parceiros');
  return { ok: true, parceiroId: data.id, codigo: data.codigo };
}

/** Ativa/desativa: parceiro desativado deixa de ser aceito em novas reservas; o histórico permanece. */
export async function alternarStatusParceiro(parceiroId: string, ativo: boolean): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const { error } = await supabaseAdmin.from('parceiro').update({ ativo }).eq('id', parceiroId);
  if (error) return { ok: false, error: error.message };

  await registrarAuditoria({
    adminId: auth.adminId, acao: ativo ? 'parceiro.ativar' : 'parceiro.desativar',
    entidade: 'parceiro', entidadeId: parceiroId, depois: { ativo },
  });
  revalidatePath('/administrator/parceiros');
  return { ok: true };
}

/**
 * Exclusão definitiva — só de parceiro que nunca foi usado (nenhuma reserva indicada) e que não
 * está vinculado a cupom. Os demais devem ser desativados. O FK `reserva.parceiro_id … RESTRICT`
 * é a rede de segurança para uma corrida com uma reserva nova.
 */
export async function excluirParceiro(parceiroId: string): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const [{ count: reservas }, { count: cupons }] = await Promise.all([
    supabaseAdmin.from('reserva').select('id', { count: 'exact', head: true }).eq('parceiro_id', parceiroId),
    supabaseAdmin.from('cupom').select('id', { count: 'exact', head: true }).eq('parceiro_id', parceiroId),
  ]);
  if ((reservas ?? 0) > 0) {
    return { ok: false, error: 'Este parceiro já recebeu indicações e não pode ser excluído — desative-o em vez disso.' };
  }
  if ((cupons ?? 0) > 0) {
    return { ok: false, error: 'Este parceiro está vinculado a cupons. Desvincule-os (ou desative o parceiro) antes de excluir.' };
  }

  const { data: antes } = await supabaseAdmin.from('parceiro').select('*').eq('id', parceiroId).maybeSingle();
  const { error } = await supabaseAdmin.from('parceiro').delete().eq('id', parceiroId);
  if (error) {
    if (error.code === '23503') {
      return { ok: false, error: 'Este parceiro já recebeu indicações e não pode ser excluído — desative-o em vez disso.' };
    }
    return { ok: false, error: error.message };
  }

  await registrarAuditoria({
    adminId: auth.adminId, acao: 'parceiro.excluir', entidade: 'parceiro', entidadeId: parceiroId,
    antes: antes ? paraAuditoria(antes) : null,
  });
  revalidatePath('/administrator/parceiros');
  return { ok: true };
}

/** Busca (digitação) de gestores para o vínculo do parceiro — só admin. */
export async function pesquisarGestoresVinculo(q: string): Promise<OpcaoVinculo[]> {
  const auth = await requireAdmin();
  if (!auth.ok) return [];
  return buscarGestores(q);
}

/** Busca (digitação) de marinheiros para o vínculo do parceiro — só admin; `gestorId` restringe à equipe dele. */
export async function pesquisarMarinheirosVinculo(q: string, gestorId: string | null): Promise<OpcaoVinculo[]> {
  const auth = await requireAdmin();
  if (!auth.ok) return [];
  return buscarMarinheiros(q, gestorId);
}
