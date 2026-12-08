'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { registrarAuditoria } from '@/lib/financeiro/auditoria';
import { ehUuid } from '@/lib/upload-imagem-server';
import { apagarArquivoDocumento } from '@/lib/documentos/arquivo-server';
import { keyDoComprovanteValida } from '@/lib/repasses/comprovante-server';
import { METODOS_REPASSE } from '@/lib/repasses/rotulos';
import type { RepasseMetodo } from '@/types/supabase';

/**
 * Ações do admin em Financeiro → Parceiros (SPEC §116). Como nos repasses, o Pix é feito fora do
 * sistema; aqui se REGISTRA o pagamento (lote + itens + lançamento contábil) de forma atômica.
 */

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function requireAdmin(): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!(await checkRoleInDb(user.id, ['admin']))) return { ok: false, error: 'Acesso não autorizado.' };
  return { ok: true, userId: user.id };
}

const ERROS_DO_BANCO: Record<string, string> = {
  parceiro_sem_pix: 'Este parceiro não tem Pix completo (chave, tipo e titular). Edite o cadastro do parceiro antes de pagar.',
  comissao_nao_liberada: 'Alguma comissão não está mais liberada (já paga, bloqueada ou ainda no prazo). Atualize a tela e tente de novo.',
  sem_comissoes: 'Selecione ao menos uma comissão.',
  data_futura: 'A data do pagamento não pode ser futura.',
  metodo_invalido: 'Meio de pagamento inválido.',
  apenas_admin: 'Acesso não autorizado.',
  parceiro_inexistente: 'Parceiro não encontrado.',
  motivo_obrigatorio: 'Informe o motivo (mínimo de 5 caracteres).',
  valor_invalido: 'Informe um valor maior que zero.',
  comissao_inexistente: 'Comissão não encontrada.',
  comissao_ja_paga: 'Esta comissão já foi paga: não dá para ajustar o valor.',
  pagamento_inexistente: 'Pagamento não encontrado.',
  pagamento_ja_cancelado: 'Este pagamento já foi cancelado.',
};

function mensagemDoBanco(texto: string | undefined): string {
  const achado = Object.keys(ERROS_DO_BANCO).find((k) => texto?.includes(k));
  return achado ? ERROS_DO_BANCO[achado] : 'Não foi possível concluir agora. Tente novamente.';
}

const conhecido = (msg: string) => Object.keys(ERROS_DO_BANCO).some((k) => msg.includes(k));

function revalidar() {
  revalidatePath('/administrator/financeiro/comissoes');
  revalidatePath('/administrator/financeiro/repasses');
  revalidatePath('/administrator/financeiro/relatorios');
  revalidatePath('/administrator/parceiros');
}

export type RegistrarPagamentoParceiroEntrada = {
  /** Id que o pagamento terá — o mesmo da pasta do comprovante enviado antes. */
  pagamentoId: string;
  parceiroId: string;
  comissaoIds: string[];
  metodo: RepasseMetodo;
  /** ISO com fuso (o formulário envia o horário de Brasília). */
  pagoEm: string;
  referencia: string;
  observacao: string;
  comprovante: { key: string; nome: string } | null;
};

export async function registrarPagamentoParceiro(
  e: RegistrarPagamentoParceiroEntrada,
): Promise<Resultado<{ numero: number; valorTotal: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const falhou = async (error: string) => {
    if (e.comprovante && ehUuid(e.parceiroId) && ehUuid(e.pagamentoId) && keyDoComprovanteValida(e.comprovante.key, e.parceiroId, e.pagamentoId)) {
      await apagarArquivoDocumento(e.comprovante.key);
    }
    return { ok: false as const, error };
  };

  if (!ehUuid(e.pagamentoId) || !ehUuid(e.parceiroId) || !e.comissaoIds.length || !e.comissaoIds.every(ehUuid)) {
    return falhou('Dados do pagamento inválidos. Atualize a tela e tente de novo.');
  }
  if (!METODOS_REPASSE.includes(e.metodo)) return falhou('Escolha o meio de pagamento.');
  const pagoEm = new Date(e.pagoEm);
  if (Number.isNaN(pagoEm.getTime())) return falhou('Informe a data e a hora do pagamento.');
  const referencia = e.referencia.trim();
  const observacao = e.observacao.trim();
  if (referencia.length > 120) return falhou('A referência bancária aceita até 120 caracteres.');
  if (observacao.length > 500) return falhou('A observação aceita até 500 caracteres.');
  if (e.comprovante && !keyDoComprovanteValida(e.comprovante.key, e.parceiroId, e.pagamentoId)) {
    return falhou('Comprovante inválido. Envie o arquivo de novo.');
  }

  const { data, error } = await supabaseAdmin.rpc('registrar_pagamento_parceiro', {
    p_pagamento_id: e.pagamentoId,
    p_parceiro: e.parceiroId,
    p_comissoes: e.comissaoIds,
    p_metodo: e.metodo,
    p_pago_em: pagoEm.toISOString(),
    p_referencia: referencia || null,
    p_observacao: observacao || null,
    p_admin: auth.userId,
    p_comprovante_key: e.comprovante?.key ?? null,
    p_comprovante_nome: e.comprovante?.nome.slice(0, 200) ?? null,
  });
  if (error || !data) {
    if (error && !conhecido(error.message)) console.error('[comissoes] falha ao registrar pagamento:', error);
    return falhou(mensagemDoBanco(error?.message));
  }

  await registrarAuditoria({
    adminId: auth.userId, acao: 'parceiro_pagamento.registrar', entidade: 'parceiro_pagamento', entidadeId: e.pagamentoId,
    depois: {
      numero: data.numero, valor_total: data.valor_total, parceiro_id: e.parceiroId, metodo: e.metodo,
      pago_em: pagoEm.toISOString(), referencia: referencia || null, comissoes: e.comissaoIds, comprovante: !!e.comprovante,
    },
  });
  revalidar();
  return { ok: true, numero: data.numero, valorTotal: Number(data.valor_total) };
}

export async function anexarComprovanteParceiro(input: { pagamentoId: string; key: string; nome: string }): Promise<Resultado> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  if (!ehUuid(input.pagamentoId)) return { ok: false, error: 'Pagamento inválido.' };

  const { data: pg } = await supabaseAdmin
    .from('parceiro_pagamento').select('parceiro_id, comprovante_key, comprovante_nome').eq('id', input.pagamentoId).maybeSingle();
  if (!pg) return { ok: false, error: 'Pagamento não encontrado.' };
  if (!keyDoComprovanteValida(input.key, pg.parceiro_id, input.pagamentoId)) {
    await apagarArquivoDocumento(input.key);
    return { ok: false, error: 'Comprovante inválido. Envie o arquivo de novo.' };
  }
  const { error } = await supabaseAdmin
    .from('parceiro_pagamento')
    .update({ comprovante_key: input.key, comprovante_nome: input.nome.slice(0, 200) })
    .eq('id', input.pagamentoId);
  if (error) {
    console.error('[comissoes] falha ao anexar comprovante:', error);
    await apagarArquivoDocumento(input.key);
    return { ok: false, error: 'Não foi possível anexar agora. Tente novamente.' };
  }
  if (pg.comprovante_key && pg.comprovante_key !== input.key) await apagarArquivoDocumento(pg.comprovante_key);

  await registrarAuditoria({
    adminId: auth.userId, acao: 'parceiro_pagamento.comprovante', entidade: 'parceiro_pagamento', entidadeId: input.pagamentoId,
    antes: { comprovante: pg.comprovante_nome }, depois: { comprovante: input.nome },
  });
  revalidar();
  return { ok: true };
}

export async function cancelarPagamentoParceiro(input: { pagamentoId: string; motivo: string }): Promise<Resultado> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  if (!ehUuid(input.pagamentoId)) return { ok: false, error: 'Pagamento inválido.' };
  const motivo = input.motivo.trim();
  if (motivo.length < 5) return { ok: false, error: ERROS_DO_BANCO.motivo_obrigatorio };

  const { data: antes } = await supabaseAdmin
    .from('parceiro_pagamento').select('numero, valor_total, parceiro_id, status').eq('id', input.pagamentoId).maybeSingle();
  const { error } = await supabaseAdmin.rpc('cancelar_pagamento_parceiro', { p_pagamento: input.pagamentoId, p_admin: auth.userId, p_motivo: motivo });
  if (error) {
    if (!conhecido(error.message)) console.error('[comissoes] falha ao cancelar pagamento:', error);
    return { ok: false, error: mensagemDoBanco(error.message) };
  }
  await registrarAuditoria({
    adminId: auth.userId, acao: 'parceiro_pagamento.cancelar', entidade: 'parceiro_pagamento', entidadeId: input.pagamentoId,
    antes, depois: { status: 'cancelado' }, motivo,
  });
  revalidar();
  return { ok: true };
}

/** Ajuste manual do valor de uma comissão ainda não paga (ex.: negociação com o parceiro). */
export async function ajustarComissaoParceiro(input: { comissaoId: string; valor: number; motivo: string }): Promise<Resultado> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  if (!ehUuid(input.comissaoId)) return { ok: false, error: 'Comissão inválida.' };
  if (!Number.isFinite(input.valor) || input.valor <= 0) return { ok: false, error: ERROS_DO_BANCO.valor_invalido };
  const motivo = input.motivo.trim();
  if (motivo.length < 5) return { ok: false, error: ERROS_DO_BANCO.motivo_obrigatorio };

  const { data, error } = await supabaseAdmin.rpc('ajustar_comissao_parceiro', {
    p_comissao: input.comissaoId, p_valor: Math.round(input.valor * 100) / 100, p_motivo: motivo, p_admin: auth.userId,
  });
  if (error || !data) {
    if (error && !conhecido(error.message)) console.error('[comissoes] falha ao ajustar:', error);
    return { ok: false, error: mensagemDoBanco(error?.message) };
  }
  await registrarAuditoria({
    adminId: auth.userId, acao: 'comissao_parceiro.ajustar', entidade: 'comissao_parceiro', entidadeId: input.comissaoId,
    antes: { valor: data.antes }, depois: { valor: data.depois }, motivo,
  });
  revalidar();
  return { ok: true };
}
