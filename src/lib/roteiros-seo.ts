import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { getAvaliacoesResumoPorRoteiro } from '@/lib/avaliacoes';
import type { RoteiroCardData } from '@/app/buscar/_components/RoteiroCard';
import type { RoteiroTopCard } from '@/lib/roteiros-top';
import type { SlugPasseio } from '@/lib/passeios';

/**
 * Roteiros ativos para as páginas de conteúdo (SPEC §123.4–5): páginas-pilar
 * `/passeio-de-lancha/<regiao>` e artigos `/passeios/<slug>`. Filtra pela cidade
 * ou UF de saída e põe primeiro os que citam o destino no nome.
 */

const SELECT = `id, nome, descricao, quantidade_pessoas, preco_minimo_cliente, preco_minimo_modelo, duracao, duracao_horas,
   municipios ( nome, estados ( uf ) ),
   roteiro_imagens ( url_imagem, principal ),
   embarcacao ( embarcacao_tipo ( nome ) )`;

/** Trechos do nome do roteiro que indicam cada destino dos artigos. */
export const TERMOS_DESTINO: Record<SlugPasseio, string[]> = {
  'ilha-do-campeche': ['campeche'],
  'costa-da-lagoa': ['costa da lagoa', 'lagoa da conceicao'],
  'caixa-d-aco': ['caixa d', 'porto belo'],
  'praia-do-tingua': ['tingua'],
  'praia-de-palmas': ['palmas'],
};

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export async function getRoteirosParaSeo(opts: {
  municipio?: string;
  uf?: string;
  /** Roteiros cujo nome contém algum destes trechos vêm primeiro. */
  termos?: string[];
  limite?: number;
}): Promise<RoteiroTopCard[]> {
  const { data, error } = await supabaseAdmin
    .from('roteiro')
    .select(SELECT)
    .eq('ativo', true)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) {
    console.error('[roteiros-seo] falha ao buscar roteiros:', error);
    return [];
  }

  const municipio = opts.municipio ? normalizar(opts.municipio) : null;
  const uf = opts.uf?.toUpperCase() ?? null;
  const termos = (opts.termos ?? []).map(normalizar);

  const filtrados = ((data ?? []) as unknown as RoteiroCardData[]).filter((r) => {
    if (municipio && normalizar(r.municipios?.nome ?? '') !== municipio) return false;
    if (uf && r.municipios?.estados?.uf?.toUpperCase() !== uf) return false;
    return true;
  });

  const resumo = await getAvaliacoesResumoPorRoteiro(filtrados.map((r) => r.id));
  const relevancia = (r: RoteiroCardData) => (termos.some((t) => normalizar(r.nome).includes(t)) ? 1 : 0);

  return filtrados
    .map((r) => ({ ...r, media: resumo.get(r.id)?.media ?? 0, total: resumo.get(r.id)?.total ?? 0 }))
    .sort((a, b) => relevancia(b) - relevancia(a) || b.total - a.total)
    .slice(0, opts.limite ?? 12);
}
