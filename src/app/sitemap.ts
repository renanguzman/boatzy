import type { MetadataRoute } from 'next';
import { supabaseAdmin } from '@/lib/supabase';
import { SITE_URL, urlAbsoluta } from '@/lib/seo';
import { listarExperienciasPublicadas } from '@/lib/experiencias/server';
import { urlsDeImagens } from '@/lib/experiencias/modelo';
import { REGIOES_LANCHA } from '@/lib/passeio-de-lancha';
import { listarOperadoresPublicos } from '@/lib/operador';

/**
 * sitemap.xml (SPEC §123.2): páginas institucionais, páginas-pilar de passeio de
 * lancha, experiências publicadas (SPEC §131, com a data da última edição e todas as
 * imagens da matéria) e o catálogo vivo (roteiros e embarcações ativos,
 * operadores aprovados, anúncios de venda ativos). Regenerado a cada hora.
 */
export const revalidate = 3600;

type Imagem = { url_imagem: string; principal: boolean };

function imagensOrdenadas(imgs: Imagem[] | null | undefined): string[] {
  return [...(imgs ?? [])].sort((a, b) => Number(b.principal) - Number(a.principal)).slice(0, 5).map((i) => i.url_imagem);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const agora = new Date();

  const estaticas: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: agora, changeFrequency: 'daily', priority: 1, images: [urlAbsoluta('/images/og/boatzy.jpg')] },
    ...REGIOES_LANCHA.map((r) => ({
      url: urlAbsoluta(`/passeio-de-lancha/${r.regiao}`),
      lastModified: agora,
      changeFrequency: 'daily' as const,
      priority: 0.95,
      images: [urlAbsoluta(r.imagem)],
    })),
    { url: urlAbsoluta('/buscar'), lastModified: agora, changeFrequency: 'daily', priority: 0.9 },
    { url: urlAbsoluta('/experiencias'), lastModified: agora, changeFrequency: 'weekly', priority: 0.8 },
    { url: urlAbsoluta('/vendas'), lastModified: agora, changeFrequency: 'daily', priority: 0.6 },
    { url: urlAbsoluta('/sobre'), changeFrequency: 'yearly', priority: 0.5 },
    { url: urlAbsoluta('/help'), changeFrequency: 'monthly', priority: 0.4 },
    { url: urlAbsoluta('/contact'), changeFrequency: 'yearly', priority: 0.4 },
    { url: urlAbsoluta('/politica-de-cancelamento'), changeFrequency: 'monthly', priority: 0.4 },
    { url: urlAbsoluta('/terms'), changeFrequency: 'yearly', priority: 0.2 },
    { url: urlAbsoluta('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
  ];

  const [roteiros, embarcacoes, anuncios, operadores, experiencias] = await Promise.all([
    supabaseAdmin.from('roteiro').select('id, updated_at, roteiro_imagens ( url_imagem, principal )').eq('ativo', true),
    supabaseAdmin.from('embarcacao').select('id, updated_at, embarcacao_imagens ( url_imagem, principal )').eq('status', 'ativo'),
    supabaseAdmin.from('anuncio_venda').select('id, updated_at').eq('status', 'ativo'),
    listarOperadoresPublicos(),
    listarExperienciasPublicadas(),
  ]);

  const dinamicas: MetadataRoute.Sitemap = [
    ...experiencias.map((e) => ({
      url: urlAbsoluta(`/passeios/${e.slug}`),
      lastModified: new Date(e.atualizadoEm),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
      images: urlsDeImagens(e).map(urlAbsoluta),
    })),
    ...((roteiros.data ?? []) as unknown as { id: string; updated_at: string; roteiro_imagens: Imagem[] }[]).map((r) => ({
      url: urlAbsoluta(`/roteiros/${r.id}`),
      lastModified: new Date(r.updated_at),
      changeFrequency: 'daily' as const,
      priority: 0.9,
      images: imagensOrdenadas(r.roteiro_imagens),
    })),
    ...((embarcacoes.data ?? []) as unknown as { id: string; updated_at: string; embarcacao_imagens: Imagem[] }[]).map((e) => ({
      url: urlAbsoluta(`/embarcacoes/${e.id}/roteiros`),
      lastModified: new Date(e.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
      images: imagensOrdenadas(e.embarcacao_imagens),
    })),
    ...((anuncios.data ?? []) as { id: string; updated_at: string }[]).map((a) => ({
      url: urlAbsoluta(`/vendas/${a.id}`),
      lastModified: new Date(a.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    })),
    ...operadores.map((o) => ({
      url: urlAbsoluta(`/operadores/${o.ownerId}`),
      lastModified: new Date(o.atualizadoEm),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    })),
  ];

  return [...estaticas, ...dinamicas];
}
