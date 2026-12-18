-- ============================================================
-- Conteúdo do site — Experiências (SPEC §131)
--
-- Matérias da seção "Coleção de experiências" (home), da listagem /experiencias e das
-- páginas /passeios/<slug>. Antes eram páginas fixas no código; agora o admin cadastra,
-- edita, publica e exclui em Admin → Conteúdo do site → Experiências.
--
-- Textos nos 3 idiomas do site em `textos` (jsonb por idioma) e o corpo em `blocos`
-- (jsonb, lista de blocos com texto por idioma). O formato é validado no servidor
-- (src/lib/experiencias/modelo.ts); aqui ficam as regras que o banco garante.
--
-- Escrita só pelo servidor (service_role); leitura pública só das publicadas.
-- Idempotente. O conteúdo inicial (as 5 matérias que existiam) vem na 20261223b.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.experiencia (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Endereço da página: /passeios/<slug>. Slugs antigos redirecionam (301) para o atual.
  slug                text NOT NULL,
  slugs_anteriores    text[] NOT NULL DEFAULT '{}',
  status              text NOT NULL DEFAULT 'rascunho',
  -- Ordem no carrossel da home, na listagem e nas páginas-pilar (a primeira é o destaque).
  ordem               integer NOT NULL DEFAULT 0,
  mostrar_na_home     boolean NOT NULL DEFAULT true,
  -- Páginas-pilar /passeio-de-lancha/<regiao> em que a matéria aparece.
  regioes_pilar       text[] NOT NULL DEFAULT '{}',
  -- Destino (nome próprio, não traduzido) — `about` do JSON-LD.
  destino             text NOT NULL,
  cidade              text,
  uf                  text,
  latitude            numeric(9, 6),
  longitude           numeric(9, 6),
  -- Trechos do nome dos passeios do destino (passeios relacionados no fim da matéria).
  termos_roteiros     text[] NOT NULL DEFAULT '{}',
  imagem_capa         text,
  imagem_capa_largura integer,
  imagem_capa_altura  integer,
  -- Imagem de compartilhamento (1200×630). Sem ela, vale a capa.
  imagem_og           text,
  imagem_og_largura   integer,
  imagem_og_altura    integer,
  textos              jsonb NOT NULL DEFAULT '{}'::jsonb,
  blocos              jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Título em pt-BR, para busca e ordenação no admin.
  titulo              text GENERATED ALWAYS AS (textos #>> '{pt-BR,titulo}') STORED,
  publicado_em        timestamptz,
  criado_em           timestamptz NOT NULL DEFAULT now(),
  atualizado_em       timestamptz NOT NULL DEFAULT now(),
  criado_por          uuid REFERENCES public.users(id) ON DELETE SET NULL,
  atualizado_por      uuid REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT experiencia_slug_unico UNIQUE (slug),
  CONSTRAINT experiencia_slug_formato
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 100),
  CONSTRAINT experiencia_status_valido CHECK (status IN ('rascunho', 'publicado')),
  CONSTRAINT experiencia_publicada_completa
    CHECK (status <> 'publicado' OR (publicado_em IS NOT NULL AND imagem_capa IS NOT NULL)),
  CONSTRAINT experiencia_regioes_validas
    CHECK (regioes_pilar <@ ARRAY['florianopolis', 'santa-catarina']::text[]),
  CONSTRAINT experiencia_destino_tamanho CHECK (char_length(btrim(destino)) BETWEEN 1 AND 120),
  CONSTRAINT experiencia_uf_formato CHECK (uf IS NULL OR uf ~ '^[A-Z]{2}$'),
  CONSTRAINT experiencia_coordenadas CHECK (
    (latitude IS NULL) = (longitude IS NULL)
    AND (latitude IS NULL OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
  ),
  CONSTRAINT experiencia_dimensoes CHECK (
    COALESCE(imagem_capa_largura, 1) > 0 AND COALESCE(imagem_capa_altura, 1) > 0
    AND COALESCE(imagem_og_largura, 1) > 0 AND COALESCE(imagem_og_altura, 1) > 0
  ),
  CONSTRAINT experiencia_textos_objeto CHECK (jsonb_typeof(textos) = 'object'),
  CONSTRAINT experiencia_blocos_lista CHECK (jsonb_typeof(blocos) = 'array')
);

COMMENT ON TABLE public.experiencia IS
  'Matérias de destino (Conteúdo do site → Experiências): /passeios/<slug>, /experiencias e carrossel da home. SPEC §131.';

-- Site: publicadas na ordem. Redirecionamento: busca pelo slug antigo.
CREATE INDEX IF NOT EXISTS experiencia_publicadas_idx
  ON public.experiencia (ordem, titulo) WHERE status = 'publicado';
CREATE INDEX IF NOT EXISTS experiencia_slugs_anteriores_idx
  ON public.experiencia USING gin (slugs_anteriores);

DROP TRIGGER IF EXISTS experiencia_atualizado_em ON public.experiencia;
CREATE TRIGGER experiencia_atualizado_em
  BEFORE UPDATE ON public.experiencia
  FOR EACH ROW EXECUTE FUNCTION public.financeiro_set_atualizado_em();

-- RLS: leitura pública só das publicadas; escrita só pelo servidor (service_role ignora RLS).
ALTER TABLE public.experiencia ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.experiencia TO anon, authenticated, service_role;

DROP POLICY IF EXISTS experiencia_leitura_publicada ON public.experiencia;
CREATE POLICY experiencia_leitura_publicada ON public.experiencia
  FOR SELECT TO anon, authenticated
  USING (status = 'publicado');

COMMIT;

NOTIFY pgrst, 'reload schema';
