import type { SlugPasseio } from '@/lib/passeios';

/**
 * Páginas-pilar de SEO `/passeio-de-lancha/<regiao>` (SPEC §123.4): miram as
 * buscas "passeio de lancha em Florianópolis" / "… em Santa Catarina". Texto em
 * `PasseioDeLancha.<regiao>` (messages/*\/passeio-de-lancha.json); os passeios
 * listados vêm do banco, filtrados pela cidade/estado de saída do roteiro.
 *
 * Região nova = entrada aqui + textos nos três idiomas + imagem OG.
 */
export type RegiaoLancha = 'florianopolis' | 'santa-catarina';

export type ConfigRegiaoLancha = {
  regiao: RegiaoLancha;
  /** Filtro dos roteiros: município de saída (nome exato) ou UF. */
  filtro: { municipio: string } | { uf: string };
  /** Imagem de compartilhamento (1200×630, public/images/og). */
  imagem: string;
  /** Imagem grande do topo da página. */
  imagemHero: string;
  /** Artigos de destino ligados a partir desta página. */
  destinos: SlugPasseio[];
};

export const REGIOES_LANCHA: ConfigRegiaoLancha[] = [
  {
    regiao: 'florianopolis',
    filtro: { municipio: 'Florianópolis' },
    imagem: '/images/og/ilha-do-campeche.jpg',
    imagemHero: '/images/passeios/costa-da-lagoa.png',
    destinos: ['ilha-do-campeche', 'costa-da-lagoa', 'praia-do-tingua', 'praia-de-palmas', 'caixa-d-aco'],
  },
  {
    regiao: 'santa-catarina',
    filtro: { uf: 'SC' },
    imagem: '/images/og/caixa-d-aco.jpg',
    imagemHero: '/images/passeios/praia-do-tingua.png',
    destinos: ['caixa-d-aco', 'praia-do-tingua', 'praia-de-palmas', 'ilha-do-campeche', 'costa-da-lagoa'],
  },
];

export function configRegiao(regiao: string): ConfigRegiaoLancha | null {
  return REGIOES_LANCHA.find((r) => r.regiao === regiao) ?? null;
}
