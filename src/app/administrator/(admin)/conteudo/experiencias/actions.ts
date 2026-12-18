'use server';

import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRoleInDb } from '@/lib/roles';
import { registrarAuditoria } from '@/lib/financeiro/auditoria';
import { ehUuid } from '@/lib/upload-imagem-server';
import {
  errosExperiencia,
  normalizarExperiencia,
  urlsDeImagens,
  type ErroExperiencia,
} from '@/lib/experiencias/modelo';
import { obterExperienciaPorId } from '@/lib/experiencias/server';
import { apagarImagensExperiencia, imagemExperienciaAceita } from '@/lib/experiencias/upload-server';
import type { Json } from '@/types/supabase';

/**
 * Conteúdo do site → Experiências (SPEC §131.3): cadastro, edição e exclusão das matérias.
 * Só administradores; toda mudança vai para a auditoria (`financeiro_auditoria`).
 */

async function exigirAdmin(): Promise<{ ok: true; adminId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sua sessão expirou. Entre novamente no admin.' };
  if (!(await checkRoleInDb(user.id, ['admin']))) return { ok: false, error: 'Acesso não autorizado.' };
  return { ok: true, adminId: user.id };
}

/** O site lê do banco a cada visita; isto garante que nada fique preso em cache. */
function revalidar(slugs: string[]) {
  revalidatePath('/administrator/conteudo', 'layout');
  revalidatePath('/');
  revalidatePath('/experiencias');
  for (const s of new Set(slugs)) revalidatePath(`/passeios/${s}`);
  revalidatePath('/passeio-de-lancha/[regiao]', 'page');
  revalidatePath('/sitemap.xml');
}

const resumo = (e: { slug: string; status: string; textos: unknown }) => ({
  slug: e.slug,
  status: e.status,
  titulo: (e.textos as { 'pt-BR'?: { titulo?: string } })?.['pt-BR']?.titulo ?? null,
});

export type ResultadoSalvar =
  | { ok: true; id: string; slug: string; atualizadoEm: string }
  | { ok: false; error: string; erros?: ErroExperiencia[] };

export async function salvarExperiencia(input: {
  id: string;
  /** `atualizado_em` da versão aberta no formulário (null = cadastro novo). */
  atualizadoEmBase: string | null;
  dados: unknown;
}): Promise<ResultadoSalvar> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;
  if (!ehUuid(input.id)) return { ok: false, error: 'Cadastro inválido. Recarregue a página.' };

  const d = normalizarExperiencia(input.dados);
  const erros = errosExperiencia(d, imagemExperienciaAceita);
  if (erros.length) return { ok: false, error: erros[0].mensagem, erros };

  const atual = await obterExperienciaPorId(input.id);
  if (input.atualizadoEmBase && !atual) {
    return { ok: false, error: 'Esta matéria foi excluída por outra pessoa. Copie o que precisar e recarregue a página.' };
  }
  if (atual && input.atualizadoEmBase !== atual.atualizadoEm) {
    return { ok: false, error: 'Esta matéria foi alterada por outra pessoa enquanto você editava. Recarregue a página para ver a versão atual.' };
  }

  const { data: mesmoSlug } = await supabaseAdmin
    .from('experiencia')
    .select('id')
    .eq('slug', d.slug)
    .neq('id', input.id)
    .limit(1);
  if (mesmoSlug?.length) {
    return { ok: false, error: `Já existe outra matéria com o endereço /passeios/${d.slug}. Escolha outro.`, erros: [{ campo: 'slug', mensagem: 'Endereço em uso.' }] };
  }

  // Endereço antigo de matéria que já foi publicada continua funcionando (301 para o novo).
  let anteriores = atual?.slugsAnteriores ?? [];
  if (atual && atual.slug !== d.slug && atual.publicadoEm) anteriores = [...anteriores, atual.slug];
  anteriores = [...new Set(anteriores.filter((s) => s !== d.slug))].slice(-20);

  // O endereço escolhido pode ter sido de outra matéria no passado: passa a ser desta.
  const { data: herdeiras } = await supabaseAdmin
    .from('experiencia')
    .select('id, slugs_anteriores')
    .contains('slugs_anteriores', [d.slug])
    .neq('id', input.id);
  for (const h of herdeiras ?? []) {
    await supabaseAdmin
      .from('experiencia')
      .update({ slugs_anteriores: (h.slugs_anteriores ?? []).filter((s: string) => s !== d.slug) })
      .eq('id', h.id);
  }

  const agora = new Date().toISOString();
  const linha = {
    slug: d.slug,
    slugs_anteriores: anteriores,
    status: d.status,
    ordem: d.ordem,
    mostrar_na_home: d.mostrarNaHome,
    regioes_pilar: d.regioesPilar,
    destino: d.destino,
    cidade: d.cidade || null,
    uf: d.uf || null,
    latitude: d.latitude,
    longitude: d.longitude,
    termos_roteiros: d.termosRoteiros,
    imagem_capa: d.imagemCapa?.url ?? null,
    imagem_capa_largura: d.imagemCapa?.largura ?? null,
    imagem_capa_altura: d.imagemCapa?.altura ?? null,
    imagem_og: d.imagemOg?.url ?? null,
    imagem_og_largura: d.imagemOg?.largura ?? null,
    imagem_og_altura: d.imagemOg?.altura ?? null,
    textos: d.textos as Json,
    blocos: d.blocos as unknown as Json,
    // A data de publicação é a primeira: despublicar e publicar de novo não a muda (Google).
    publicado_em: atual?.publicadoEm ?? (d.status === 'publicado' ? agora : null),
    atualizado_por: auth.adminId,
  };

  const resposta = atual
    ? await supabaseAdmin.from('experiencia').update(linha).eq('id', input.id).select('id, slug, atualizado_em').single()
    : await supabaseAdmin
        .from('experiencia')
        .insert({ ...linha, id: input.id, criado_por: auth.adminId })
        .select('id, slug, atualizado_em')
        .single();
  if (resposta.error || !resposta.data) {
    if (resposta.error?.code === '23505') {
      return { ok: false, error: `Já existe outra matéria com o endereço /passeios/${d.slug}. Escolha outro.` };
    }
    console.error('[experiencias] falha ao salvar:', resposta.error?.message);
    return { ok: false, error: 'Não foi possível salvar agora. Tente de novo em instantes.' };
  }

  await registrarAuditoria({
    adminId: auth.adminId,
    acao: atual ? 'experiencia.editar' : 'experiencia.criar',
    entidade: 'experiencia',
    entidadeId: input.id,
    antes: atual ? resumo(atual) : null,
    depois: resumo({ slug: d.slug, status: d.status, textos: d.textos }),
  });

  // Imagens que saíram da matéria deixam de ocupar o armazenamento.
  if (atual) {
    const novas = new Set(urlsDeImagens(d));
    const removidas = urlsDeImagens(atual).filter((u) => !novas.has(u));
    if (removidas.length) after(() => apagarImagensExperiencia(removidas));
  }

  revalidar([d.slug, ...(atual ? [atual.slug] : [])]);
  return { ok: true, id: resposta.data.id, slug: resposta.data.slug, atualizadoEm: resposta.data.atualizado_em };
}

export async function excluirExperiencia(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await exigirAdmin();
  if (!auth.ok) return auth;
  if (!ehUuid(id)) return { ok: false, error: 'Cadastro inválido.' };

  const atual = await obterExperienciaPorId(id);
  if (!atual) return { ok: false, error: 'Esta matéria não existe mais. Recarregue a página.' };

  const { error } = await supabaseAdmin.from('experiencia').delete().eq('id', id);
  if (error) {
    console.error('[experiencias] falha ao excluir:', error.message);
    return { ok: false, error: 'Não foi possível excluir agora. Tente de novo em instantes.' };
  }

  await registrarAuditoria({
    adminId: auth.adminId,
    acao: 'experiencia.excluir',
    entidade: 'experiencia',
    entidadeId: id,
    antes: resumo(atual),
  });
  const imagens = urlsDeImagens(atual);
  if (imagens.length) after(() => apagarImagensExperiencia(imagens));

  revalidar([atual.slug]);
  return { ok: true };
}
