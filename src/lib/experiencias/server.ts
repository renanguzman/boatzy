import 'server-only';

import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase';
import type { Idioma } from '@/i18n/config';
import type { RegiaoLancha } from '@/lib/passeio-de-lancha';
import type { Database, ExperienciaStatus } from '@/types/supabase';
import {
  localDe,
  normalizarExperiencia,
  textosNoIdioma,
  type DadosExperiencia,
} from './modelo';

/**
 * Leitura das experiências (Conteúdo do site → Experiências, SPEC §131). Escrita: actions do
 * admin (`src/app/administrator/(admin)/conteudo/experiencias/actions.ts`).
 *
 * Sem a migration 20261223 (tabela ausente) as listas voltam vazias — o site não quebra.
 */

type Linha = Database['public']['Tables']['experiencia']['Row'];

export type Experiencia = DadosExperiencia & {
  id: string;
  slugsAnteriores: string[];
  publicadoEm: string | null;
  atualizadoEm: string;
  criadoEm: string;
};

export const COLUNAS_EXPERIENCIA = `id, slug, slugs_anteriores, status, ordem, mostrar_na_home, regioes_pilar, destino, cidade, uf,
  latitude, longitude, termos_roteiros, imagem_capa, imagem_capa_largura, imagem_capa_altura, imagem_og, imagem_og_largura,
  imagem_og_altura, textos, blocos, titulo, publicado_em, criado_em, atualizado_em`;

const numero = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

export function experienciaDeLinha(r: Linha): Experiencia {
  const dados = normalizarExperiencia({
    slug: r.slug,
    status: r.status,
    ordem: r.ordem,
    mostrarNaHome: r.mostrar_na_home,
    regioesPilar: r.regioes_pilar,
    destino: r.destino,
    cidade: r.cidade ?? '',
    uf: r.uf ?? '',
    latitude: numero(r.latitude),
    longitude: numero(r.longitude),
    termosRoteiros: r.termos_roteiros,
    imagemCapa: r.imagem_capa ? { url: r.imagem_capa, largura: r.imagem_capa_largura, altura: r.imagem_capa_altura } : null,
    imagemOg: r.imagem_og ? { url: r.imagem_og, largura: r.imagem_og_largura, altura: r.imagem_og_altura } : null,
    textos: r.textos,
    blocos: r.blocos,
  });
  return {
    ...dados,
    slug: r.slug,
    id: r.id,
    slugsAnteriores: r.slugs_anteriores ?? [],
    publicadoEm: r.publicado_em,
    atualizadoEm: r.atualizado_em,
    criadoEm: r.criado_em,
  };
}

// ─── Site ────────────────────────────────────────────────────────────────────

/** Publicadas, na ordem do admin. `home`: só as marcadas para a home; `regiao`: página-pilar. */
export async function listarExperienciasPublicadas(opts: { home?: boolean; regiao?: RegiaoLancha } = {}): Promise<Experiencia[]> {
  let q = supabaseAdmin
    .from('experiencia')
    .select(COLUNAS_EXPERIENCIA)
    .eq('status', 'publicado')
    .order('ordem', { ascending: true })
    .order('titulo', { ascending: true });
  if (opts.home) q = q.eq('mostrar_na_home', true);
  if (opts.regiao) q = q.contains('regioes_pilar', [opts.regiao]);
  const { data, error } = await q;
  if (error) {
    console.error('[experiencias] falha ao listar publicadas:', error.message);
    return [];
  }
  return ((data ?? []) as unknown as Linha[]).map(experienciaDeLinha);
}

export type BuscaPorSlug = { experiencia: Experiencia } | { redirecionar: string } | null;

/**
 * Matéria pelo endereço (qualquer status — a página decide quem vê o rascunho). Endereço antigo
 * de uma matéria renomeada → `redirecionar` (301 para o atual). Uma chamada por requisição
 * (metadados e página).
 */
export const buscarExperienciaPorSlug = cache(async (slug: string): Promise<BuscaPorSlug> => {
  const { data, error } = await supabaseAdmin
    .from('experiencia')
    .select(COLUNAS_EXPERIENCIA)
    .eq('slug', slug)
    .maybeSingle();
  if (error) {
    console.error('[experiencias] falha ao buscar por slug:', error.message);
    return null;
  }
  if (data) return { experiencia: experienciaDeLinha(data as unknown as Linha) };

  const { data: antiga } = await supabaseAdmin
    .from('experiencia')
    .select('slug')
    .contains('slugs_anteriores', [slug])
    .eq('status', 'publicado')
    .limit(1)
    .maybeSingle();
  return antiga ? { redirecionar: antiga.slug } : null;
});

/** O que os cards (home, listagem, páginas-pilar, "outras experiências") mostram. */
export type CartaoExperiencia = {
  slug: string;
  titulo: string;
  tituloCurto: string;
  resumo: string;
  local: string;
  imagem: string | null;
  alt: string;
};

export function cartaoExperiencia(e: Experiencia, idioma: Idioma): CartaoExperiencia {
  const t = textosNoIdioma(e.textos, idioma);
  return {
    slug: e.slug,
    titulo: t.titulo,
    tituloCurto: t.tituloCurto,
    resumo: t.resumo,
    local: localDe(e),
    imagem: e.imagemCapa?.url ?? null,
    alt: t.altCapa,
  };
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export type FiltroAdmin = { q?: string; status?: ExperienciaStatus | 'todos' };

export async function listarExperienciasAdmin(filtro: FiltroAdmin = {}): Promise<Experiencia[]> {
  let q = supabaseAdmin
    .from('experiencia')
    .select(COLUNAS_EXPERIENCIA)
    .order('ordem', { ascending: true })
    .order('titulo', { ascending: true })
    .limit(500);
  if (filtro.status && filtro.status !== 'todos') q = q.eq('status', filtro.status);
  // Remove o que quebra a sintaxe do or() do PostgREST.
  const termo = (filtro.q ?? '').trim().replace(/[,()"*%\\]/g, ' ').trim();
  if (termo) {
    q = q.or([`titulo.ilike.%${termo}%`, `slug.ilike.%${termo}%`, `destino.ilike.%${termo}%`, `cidade.ilike.%${termo}%`].join(','));
  }
  const { data, error } = await q;
  if (error) {
    console.error('[experiencias] falha ao listar (admin):', error.message);
    return [];
  }
  return ((data ?? []) as unknown as Linha[]).map(experienciaDeLinha);
}

export async function obterExperienciaPorId(id: string): Promise<Experiencia | null> {
  const { data, error } = await supabaseAdmin
    .from('experiencia')
    .select(COLUNAS_EXPERIENCIA)
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return experienciaDeLinha(data as unknown as Linha);
}

/** A tabela existe? (sem a migration, o admin mostra o aviso em vez de uma lista vazia). */
export async function tabelaExperienciasDisponivel(): Promise<boolean> {
  const { error } = await supabaseAdmin.from('experiencia').select('id', { head: true, count: 'exact' }).limit(1);
  return !error;
}
