// Passeios em destaque na home ("Coleção de experiências"). Conteúdo editorial fixo
// (não é mock/placeholder) — cada um tem uma página estática própria em /passeios/[slug].
// Título e resumo (dek da listagem `/experiencias`) ficam nas mensagens do site, em
// `Passeios.<slug>` (messages/*/passeios.json) — um por idioma.

export type SlugPasseio = 'ilha-do-campeche' | 'costa-da-lagoa' | 'caixa-d-aco' | 'praia-do-tingua' | 'praia-de-palmas';

export type Passeio = {
  slug: SlugPasseio;
  imagem: string;
  /** Localidade exibida como badge na listagem (nome próprio — não muda com o idioma). */
  local: string;
  /** Nome do destino (nome próprio) — `about` do JSON-LD do artigo (SPEC §123.5). */
  destino: string;
};

export const PASSEIOS_DESTAQUE: Passeio[] = [
  {
    slug: 'ilha-do-campeche',
    imagem: '/images/passeios/ilha-do-campeche.jpg',
    local: 'Florianópolis, SC',
    destino: 'Ilha do Campeche',
  },
  {
    slug: 'costa-da-lagoa',
    imagem: '/images/passeios/costa-da-lagoa.png',
    local: 'Florianópolis, SC',
    destino: 'Costa da Lagoa',
  },
  {
    slug: 'caixa-d-aco',
    imagem: '/images/passeios/caixa-d-aco.png',
    local: 'Porto Belo, SC',
    destino: "Caixa D'Aço",
  },
  {
    slug: 'praia-do-tingua',
    imagem: '/images/passeios/praia-do-tingua.png',
    local: 'Governador Celso Ramos, SC',
    destino: 'Praia do Tinguá',
  },
  {
    slug: 'praia-de-palmas',
    imagem: '/images/passeios/praia-de-palmas.png',
    local: 'Governador Celso Ramos, SC',
    destino: 'Praia de Palmas',
  },
];
