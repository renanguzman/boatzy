-- ============================================================
-- Políticas de cancelamento — Fase A (17/12/2026)
-- Plano: docs/planejamento-cancelamento.md · PRD §6.18 · SPEC §125.
--
-- • `politica_cancelamento` + `politica_cancelamento_versao`: políticas cadastradas no admin.
--   A regra (faixas de antecedência → %) e os textos ficam na VERSÃO, imutável; editar gera
--   uma versão nova (reservas antigas guardam a que aceitaram). Seed: Flexível, Moderada
--   (padrão) e Rígida.
-- • `periodo_pico`: calendário de pico do admin (Rígida liberada a qualquer barco).
-- • `embarcacao`: política (herdada pelos passeios), política de pico, pedido de política que
--   depende da conferência do comprimento e a conferência em si.
-- • `roteiro`: política própria opcional (NULL = herda da embarcação).
-- • `reserva`: política congelada na solicitação (versão, prazos já calculados, início do
--   passeio, período de pico, arrependimento gravado no pagamento, versão do texto jurídico).
-- • Aviso `politica_cancelamento` no sino do gestor.
--
-- Idempotente. Tabelas novas com RLS + GRANTs (AGENTS.md).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Faixas válidas
--    [{ "antecedencia_horas": 168, "percentual": 100 }, …] — antecedência mínima (horas
--    inteiras) estritamente decrescente, a última = 0; percentual 0–100 (2 casas), nunca
--    maior que o da faixa anterior (cancelar mais perto do passeio não devolve mais).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.politica_faixas_validas(p_faixas jsonb)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_item     jsonb;
  v_ant      numeric;
  v_pct      numeric;
  v_ant_prev numeric := NULL;
  v_pct_prev numeric := NULL;
  v_n        int;
BEGIN
  IF p_faixas IS NULL OR jsonb_typeof(p_faixas) <> 'array' THEN RETURN false; END IF;
  v_n := jsonb_array_length(p_faixas);
  IF v_n < 1 OR v_n > 6 THEN RETURN false; END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_faixas) LOOP
    IF jsonb_typeof(v_item) <> 'object'
       OR jsonb_typeof(v_item -> 'antecedencia_horas') IS DISTINCT FROM 'number'
       OR jsonb_typeof(v_item -> 'percentual') IS DISTINCT FROM 'number' THEN
      RETURN false;
    END IF;
    v_ant := (v_item ->> 'antecedencia_horas')::numeric;
    v_pct := (v_item ->> 'percentual')::numeric;
    IF v_ant <> trunc(v_ant) OR v_ant < 0 OR v_ant > 8760 THEN RETURN false; END IF;
    IF v_pct < 0 OR v_pct > 100 OR v_pct <> round(v_pct, 2) THEN RETURN false; END IF;
    IF v_ant_prev IS NOT NULL AND (v_ant >= v_ant_prev OR v_pct > v_pct_prev) THEN RETURN false; END IF;
    v_ant_prev := v_ant;
    v_pct_prev := v_pct;
  END LOOP;

  RETURN v_ant_prev = 0;
END;
$$;

-- ------------------------------------------------------------
-- 2. Política (identidade, requisitos, exibição)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.politica_cancelamento (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo                  text NOT NULL UNIQUE CHECK (codigo ~ '^[a-z0-9_]{2,40}$'),
  nome                    text NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 2 AND 60),
  nome_en                 text CHECK (nome_en IS NULL OR char_length(nome_en) <= 60),
  nome_es                 text CHECK (nome_es IS NULL OR char_length(nome_es) <= 60),
  ordem                   smallint NOT NULL DEFAULT 0,
  ativa                   boolean NOT NULL DEFAULT true,
  padrao                  boolean NOT NULL DEFAULT false,
  -- Requisito da embarcação (Rígida: 36 pés), conferido pelo admin no documento.
  comprimento_minimo_pes  numeric(6,2) CHECK (comprimento_minimo_pes IS NULL OR comprimento_minimo_pes > 0),
  -- Qualquer embarcação pode usá-la nas datas de pico (Rígida).
  liberada_em_pico        boolean NOT NULL DEFAULT false,
  versao_vigente_id       uuid,
  criado_por              uuid REFERENCES public.users(id) ON DELETE SET NULL,
  criado_em               timestamptz NOT NULL DEFAULT now(),
  atualizado_por          uuid REFERENCES public.users(id) ON DELETE SET NULL,
  atualizado_em           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT politica_padrao_valida CHECK (NOT padrao OR (ativa AND comprimento_minimo_pes IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS politica_cancelamento_padrao_uniq
  ON public.politica_cancelamento (padrao) WHERE padrao;

COMMENT ON TABLE public.politica_cancelamento IS
  'Política de cancelamento (admin). Regras e textos na versão vigente (politica_cancelamento_versao) — SPEC §125.';

-- ------------------------------------------------------------
-- 3. Versão (regra + textos) — imutável
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.politica_cancelamento_versao (
  id                                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  politica_id                       uuid NOT NULL REFERENCES public.politica_cancelamento(id) ON DELETE RESTRICT,
  numero                            integer NOT NULL CHECK (numero >= 1),
  nome                              text NOT NULL,                 -- título na publicação (prova)
  faixas                            jsonb NOT NULL CHECK (public.politica_faixas_validas(faixas)),
  -- Arrependimento: 100% se cancelar até `horas` depois do pagamento, desde que faltem
  -- pelo menos `antecedencia_horas` para o passeio. 0 hora = sem arrependimento.
  arrependimento_horas              integer NOT NULL DEFAULT 24 CHECK (arrependimento_horas BETWEEN 0 AND 168),
  arrependimento_antecedencia_horas integer NOT NULL DEFAULT 48 CHECK (arrependimento_antecedencia_horas BETWEEN 0 AND 8760),
  -- Crédito na plataforma em vez de reembolso: NULL = não mencionado; false = "sem opção de
  -- crédito"; true = "com opção de crédito" (o crédito em si é fase futura — D5).
  permite_credito                   boolean,
  descricao_regra                   text NOT NULL,                 -- gerada das faixas (pt-BR)
  descricao_usuario                 text NOT NULL CHECK (char_length(btrim(descricao_usuario)) BETWEEN 10 AND 1000),
  descricao_usuario_en              text CHECK (descricao_usuario_en IS NULL OR char_length(descricao_usuario_en) <= 1000),
  descricao_usuario_es              text CHECK (descricao_usuario_es IS NULL OR char_length(descricao_usuario_es) <= 1000),
  publicada_em                      timestamptz NOT NULL DEFAULT now(),
  publicada_por                     uuid REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT politica_versao_numero_uniq UNIQUE (politica_id, numero)
);

CREATE OR REPLACE FUNCTION public.politica_versao_imutavel()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'versao_imutavel: versões de política de cancelamento não podem ser alteradas nem excluídas';
END;
$$;

DROP TRIGGER IF EXISTS politica_versao_imutavel_trg ON public.politica_cancelamento_versao;
CREATE TRIGGER politica_versao_imutavel_trg
  BEFORE UPDATE OR DELETE ON public.politica_cancelamento_versao
  FOR EACH ROW EXECUTE FUNCTION public.politica_versao_imutavel();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'politica_versao_vigente_fkey') THEN
    ALTER TABLE public.politica_cancelamento
      ADD CONSTRAINT politica_versao_vigente_fkey
      FOREIGN KEY (versao_vigente_id) REFERENCES public.politica_cancelamento_versao(id) ON DELETE RESTRICT;
  END IF;
END $$;

DROP TRIGGER IF EXISTS politica_cancelamento_atualizado_em ON public.politica_cancelamento;
CREATE TRIGGER politica_cancelamento_atualizado_em
  BEFORE UPDATE ON public.politica_cancelamento
  FOR EACH ROW EXECUTE FUNCTION public.financeiro_set_atualizado_em();

-- ------------------------------------------------------------
-- 4. Seed — Flexível, Moderada (padrão) e Rígida
-- ------------------------------------------------------------
INSERT INTO public.politica_cancelamento (codigo, nome, nome_en, nome_es, ordem, padrao, comprimento_minimo_pes, liberada_em_pico)
VALUES
  ('flexivel', 'Flexível', 'Flexible', 'Flexible', 1, false, NULL, false),
  ('moderada', 'Moderada', 'Moderate', 'Moderada', 2, true,  NULL, false),
  ('rigida',   'Rígida',   'Strict',   'Estricta', 3, false, 36,   true)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO public.politica_cancelamento_versao
  (politica_id, numero, nome, faixas, arrependimento_horas, arrependimento_antecedencia_horas, permite_credito,
   descricao_regra, descricao_usuario, descricao_usuario_en, descricao_usuario_es)
SELECT p.id, 1, p.nome, s.faixas::jsonb, 24, s.antecedencia, s.credito, s.regra, s.pt, s.en, s.es
  FROM public.politica_cancelamento p
  JOIN (VALUES
    ('flexivel',
     '[{"antecedencia_horas":24,"percentual":100},{"antecedencia_horas":0,"percentual":50}]',
     48, NULL::boolean,
     '100% até 24h antes · 50% com menos de 24h',
     'Cancele até 24 horas antes do passeio e receba o valor pago de volta. Com menos de 24 horas, você recebe 50% do valor pago.',
     'Cancel up to 24 hours before the trip and get back what you paid. With less than 24 hours'' notice, you get 50% of the amount paid.',
     'Cancela hasta 24 horas antes del paseo y recibe de vuelta lo que pagaste. Con menos de 24 horas, recibes el 50% del valor pagado.'),
    ('moderada',
     '[{"antecedencia_horas":168,"percentual":100},{"antecedencia_horas":48,"percentual":50},{"antecedencia_horas":0,"percentual":0}]',
     48, false,
     '100% até 7 dias antes · 50% de 7 dias a 48h · 0% com menos de 48h · sem opção de crédito',
     'Cancele até 7 dias antes do passeio e receba o valor pago de volta. Entre 7 dias e 48 horas antes, você recebe 50% do valor pago. Com menos de 48 horas, não há reembolso. Esta política não oferece crédito na plataforma.',
     'Cancel up to 7 days before the trip and get back what you paid. Between 7 days and 48 hours before, you get 50% of the amount paid. With less than 48 hours'' notice, there is no refund. This policy does not offer platform credit.',
     'Cancela hasta 7 días antes del paseo y recibe de vuelta lo que pagaste. Entre 7 días y 48 horas antes, recibes el 50% del valor pagado. Con menos de 48 horas, no hay reembolso. Esta política no ofrece crédito en la plataforma.'),
    ('rigida',
     '[{"antecedencia_horas":336,"percentual":100},{"antecedencia_horas":168,"percentual":50},{"antecedencia_horas":0,"percentual":0}]',
     168, NULL::boolean,
     '100% até 14 dias antes · 50% de 14 a 7 dias · 0% com menos de 7 dias',
     'Cancele até 14 dias antes do passeio e receba o valor pago de volta. Entre 14 e 7 dias antes, você recebe 50% do valor pago. Com menos de 7 dias, não há reembolso.',
     'Cancel up to 14 days before the trip and get back what you paid. Between 14 and 7 days before, you get 50% of the amount paid. With less than 7 days'' notice, there is no refund.',
     'Cancela hasta 14 días antes del paseo y recibe de vuelta lo que pagaste. Entre 14 y 7 días antes, recibes el 50% del valor pagado. Con menos de 7 días, no hay reembolso.')
  ) AS s(codigo, faixas, antecedencia, credito, regra, pt, en, es) ON s.codigo = p.codigo
 WHERE p.versao_vigente_id IS NULL
   AND NOT EXISTS (SELECT 1 FROM public.politica_cancelamento_versao v WHERE v.politica_id = p.id);

UPDATE public.politica_cancelamento p
   SET versao_vigente_id = v.id
  FROM public.politica_cancelamento_versao v
 WHERE v.politica_id = p.id AND v.numero = 1 AND p.versao_vigente_id IS NULL;

-- ------------------------------------------------------------
-- 5. Calendário de pico
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.periodo_pico (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome            text NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 2 AND 60),
  data_inicio     date NOT NULL,
  data_fim        date NOT NULL,
  ativo           boolean NOT NULL DEFAULT true,
  criado_por      uuid REFERENCES public.users(id) ON DELETE SET NULL,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  atualizado_por  uuid REFERENCES public.users(id) ON DELETE SET NULL,
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT periodo_pico_datas_validas CHECK (data_fim >= data_inicio AND data_fim - data_inicio <= 60)
);

-- Períodos ativos não se sobrepõem (gist em daterange é nativo).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodo_pico_sem_sobreposicao') THEN
    ALTER TABLE public.periodo_pico
      ADD CONSTRAINT periodo_pico_sem_sobreposicao
      EXCLUDE USING gist (daterange(data_inicio, data_fim, '[]') WITH &&) WHERE (ativo);
  END IF;
END $$;

DROP TRIGGER IF EXISTS periodo_pico_atualizado_em ON public.periodo_pico;
CREATE TRIGGER periodo_pico_atualizado_em
  BEFORE UPDATE ON public.periodo_pico
  FOR EACH ROW EXECUTE FUNCTION public.financeiro_set_atualizado_em();

-- Períodos iniciais (Réveillon, Carnaval e Semana Santa 2027) — a Gabi revisa no admin.
INSERT INTO public.periodo_pico (nome, data_inicio, data_fim)
SELECT v.nome, v.inicio::date, v.fim::date
  FROM (VALUES
    ('Réveillon 2026/2027', '2026-12-28', '2027-01-03'),
    ('Carnaval 2027',       '2027-02-06', '2027-02-10'),
    ('Semana Santa 2027',   '2027-03-25', '2027-03-28')
  ) AS v(nome, inicio, fim)
 WHERE NOT EXISTS (SELECT 1 FROM public.periodo_pico);

-- ------------------------------------------------------------
-- 6. Embarcação — política herdada pelos passeios
-- ------------------------------------------------------------
ALTER TABLE public.embarcacao
  ADD COLUMN IF NOT EXISTS politica_cancelamento_id  uuid REFERENCES public.politica_cancelamento(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS politica_pico_id          uuid REFERENCES public.politica_cancelamento(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS politica_solicitada_id    uuid REFERENCES public.politica_cancelamento(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS politica_solicitada_em    timestamptz,
  ADD COLUMN IF NOT EXISTS comprimento_conferido_em  timestamptz,
  ADD COLUMN IF NOT EXISTS comprimento_conferido_por uuid REFERENCES public.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.embarcacao.politica_cancelamento_id IS
  'Política de cancelamento em vigor — herdada pelos passeios sem política própria (SPEC §125).';
COMMENT ON COLUMN public.embarcacao.politica_pico_id IS
  'Política usada nas datas de pico (só políticas liberadas em pico); NULL = desligado.';
COMMENT ON COLUMN public.embarcacao.politica_solicitada_id IS
  'Política pedida pelo gestor que depende da conferência do comprimento pelo admin; até lá vale a atual.';

UPDATE public.embarcacao
   SET politica_cancelamento_id = (SELECT id FROM public.politica_cancelamento WHERE padrao LIMIT 1)
 WHERE politica_cancelamento_id IS NULL;

ALTER TABLE public.embarcacao ALTER COLUMN politica_cancelamento_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS embarcacao_politica_solicitada_idx
  ON public.embarcacao (politica_solicitada_em) WHERE politica_solicitada_id IS NOT NULL;

-- Embarcação nova sem política explícita recebe a padrão.
CREATE OR REPLACE FUNCTION public.embarcacao_politica_padrao()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.politica_cancelamento_id IS NULL THEN
    SELECT id INTO NEW.politica_cancelamento_id FROM public.politica_cancelamento WHERE padrao LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS embarcacao_politica_padrao_trg ON public.embarcacao;
CREATE TRIGGER embarcacao_politica_padrao_trg
  BEFORE INSERT ON public.embarcacao
  FOR EACH ROW EXECUTE FUNCTION public.embarcacao_politica_padrao();

-- Comprimento alterado: a conferência cai. Se a política em vigor exige comprimento, ela volta a
-- ser um pedido (aguardando nova conferência) e a embarcação passa a usar a padrão.
CREATE OR REPLACE FUNCTION public.embarcacao_comprimento_conferencia()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_requisito numeric;
BEGIN
  IF NEW.comprimento IS NOT DISTINCT FROM OLD.comprimento
     AND NEW.comprimento_unidade IS NOT DISTINCT FROM OLD.comprimento_unidade THEN
    RETURN NEW;
  END IF;

  NEW.comprimento_conferido_em := NULL;
  NEW.comprimento_conferido_por := NULL;

  SELECT comprimento_minimo_pes INTO v_requisito
    FROM public.politica_cancelamento WHERE id = NEW.politica_cancelamento_id;
  IF v_requisito IS NOT NULL THEN
    NEW.politica_solicitada_id := NEW.politica_cancelamento_id;
    NEW.politica_solicitada_em := now();
    SELECT id INTO NEW.politica_cancelamento_id FROM public.politica_cancelamento WHERE padrao LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS embarcacao_comprimento_conferencia_trg ON public.embarcacao;
CREATE TRIGGER embarcacao_comprimento_conferencia_trg
  BEFORE UPDATE OF comprimento, comprimento_unidade ON public.embarcacao
  FOR EACH ROW EXECUTE FUNCTION public.embarcacao_comprimento_conferencia();

-- ------------------------------------------------------------
-- 7. Passeio — política própria opcional
-- ------------------------------------------------------------
ALTER TABLE public.roteiro
  ADD COLUMN IF NOT EXISTS politica_cancelamento_id uuid REFERENCES public.politica_cancelamento(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS politica_pico_id         uuid REFERENCES public.politica_cancelamento(id) ON DELETE RESTRICT;

ALTER TABLE public.roteiro DROP CONSTRAINT IF EXISTS roteiro_politica_pico_coerente;
ALTER TABLE public.roteiro
  ADD CONSTRAINT roteiro_politica_pico_coerente
  CHECK (politica_pico_id IS NULL OR politica_cancelamento_id IS NOT NULL);

COMMENT ON COLUMN public.roteiro.politica_cancelamento_id IS
  'Política própria do passeio; NULL = usa a da embarcação (política e pico) — SPEC §125.';

-- ------------------------------------------------------------
-- 8. Reserva — política congelada na solicitação
-- ------------------------------------------------------------
ALTER TABLE public.reserva
  ADD COLUMN IF NOT EXISTS politica_versao_id  uuid REFERENCES public.politica_cancelamento_versao(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS politica_prazos     jsonb,
  ADD COLUMN IF NOT EXISTS inicio_passeio_em   timestamptz,
  ADD COLUMN IF NOT EXISTS periodo_pico_nome   text,
  ADD COLUMN IF NOT EXISTS arrependimento_ate  timestamptz,
  ADD COLUMN IF NOT EXISTS politica_termo_id   uuid REFERENCES public.termos_uso_plataforma(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS politica_aceita_em  timestamptz;

COMMENT ON COLUMN public.reserva.politica_prazos IS
  'Faixas da política com as datas-limite calculadas na solicitação: { faixas: [{ antecedencia_horas, percentual, ate }], arrependimento: { horas, antecedencia_horas }, permite_credito } — SPEC §125.';
COMMENT ON COLUMN public.reserva.arrependimento_ate IS
  'Até quando o cancelamento devolve 100% pelo arrependimento (gravado no pagamento); NULL = não se aplica.';

-- ------------------------------------------------------------
-- 9. Aviso no sino do gestor
-- ------------------------------------------------------------
ALTER TABLE public.notificacao DROP CONSTRAINT IF EXISTS notificacao_tipo_valido;
ALTER TABLE public.notificacao ADD CONSTRAINT notificacao_tipo_valido CHECK (tipo IN (
  'reserva_solicitada',
  'reserva_confirmada', 'reserva_recusada', 'reserva_cancelada', 'reserva_expirada', 'reserva_concluida',
  'aguardando_pagamento', 'pagamento_aprovado', 'pagamento_recusado', 'reembolso', 'mensagem',
  'documento_vencendo', 'cobranca_avulsa', 'lembrete_passeio',
  'perfil_operador_aprovado', 'perfil_operador_ajustes',
  'repasse_realizado',
  'equipe_convite', 'equipe_resposta',
  'politica_cancelamento'
));

-- ------------------------------------------------------------
-- 10. Salvar política (admin) — atômico
--     p_politica: { codigo?, nome, nome_en, nome_es, ordem, padrao, ativa, comprimento_minimo_pes,
--                   liberada_em_pico }
--     p_regras:   { faixas, arrependimento_horas, arrependimento_antecedencia_horas,
--                   permite_credito, descricao_regra, descricao_usuario, descricao_usuario_en,
--                   descricao_usuario_es }
--     Cria a versão nova só quando a regra, os textos ou o título mudaram.
--     Erros: faixas_invalidas, padrao_invalida, politica_nao_encontrada, padrao_sem_substituta,
--            desativar_pelo_fluxo, codigo_duplicado.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.salvar_politica_cancelamento(
  p_id       uuid,
  p_politica jsonb,
  p_regras   jsonb,
  p_admin    uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id        uuid := p_id;
  v_atual     public.politica_cancelamento%ROWTYPE;
  v_versao    public.politica_cancelamento_versao%ROWTYPE;
  v_nova      boolean := false;
  v_versao_id uuid;
  v_numero    int;
  v_nome      text := btrim(p_politica ->> 'nome');
  v_padrao    boolean := COALESCE((p_politica ->> 'padrao')::boolean, false);
  v_ativa     boolean := COALESCE((p_politica ->> 'ativa')::boolean, true);
  v_req       numeric := NULLIF(p_politica ->> 'comprimento_minimo_pes', '')::numeric;
  v_credito   boolean := CASE WHEN p_regras ? 'permite_credito' AND jsonb_typeof(p_regras -> 'permite_credito') = 'boolean'
                              THEN (p_regras ->> 'permite_credito')::boolean END;
BEGIN
  IF NOT public.politica_faixas_validas(p_regras -> 'faixas') THEN
    RAISE EXCEPTION 'faixas_invalidas';
  END IF;
  IF v_padrao AND (NOT v_ativa OR v_req IS NOT NULL) THEN
    RAISE EXCEPTION 'padrao_invalida';
  END IF;

  IF v_id IS NULL THEN
    BEGIN
      INSERT INTO public.politica_cancelamento
        (codigo, nome, nome_en, nome_es, ordem, ativa, padrao, comprimento_minimo_pes, liberada_em_pico, criado_por, atualizado_por)
      VALUES (
        p_politica ->> 'codigo', v_nome,
        NULLIF(btrim(p_politica ->> 'nome_en'), ''), NULLIF(btrim(p_politica ->> 'nome_es'), ''),
        COALESCE((p_politica ->> 'ordem')::smallint, 0), true, false, v_req,
        COALESCE((p_politica ->> 'liberada_em_pico')::boolean, false), p_admin, p_admin)
      RETURNING id INTO v_id;
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'codigo_duplicado';
    END;
    v_nova := true;
  ELSE
    SELECT * INTO v_atual FROM public.politica_cancelamento WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'politica_nao_encontrada'; END IF;
    IF v_atual.padrao AND NOT v_padrao THEN RAISE EXCEPTION 'padrao_sem_substituta'; END IF;
    IF v_atual.ativa AND NOT v_ativa THEN RAISE EXCEPTION 'desativar_pelo_fluxo'; END IF;

    UPDATE public.politica_cancelamento
       SET nome = v_nome,
           nome_en = NULLIF(btrim(p_politica ->> 'nome_en'), ''),
           nome_es = NULLIF(btrim(p_politica ->> 'nome_es'), ''),
           ordem = COALESCE((p_politica ->> 'ordem')::smallint, ordem),
           ativa = v_ativa,
           comprimento_minimo_pes = v_req,
           liberada_em_pico = COALESCE((p_politica ->> 'liberada_em_pico')::boolean, liberada_em_pico),
           atualizado_por = p_admin
     WHERE id = v_id;

    SELECT * INTO v_versao FROM public.politica_cancelamento_versao WHERE id = v_atual.versao_vigente_id;
    v_nova := v_versao.id IS NULL
      OR v_versao.nome IS DISTINCT FROM v_nome
      OR v_versao.faixas IS DISTINCT FROM (p_regras -> 'faixas')
      OR v_versao.arrependimento_horas IS DISTINCT FROM (p_regras ->> 'arrependimento_horas')::int
      OR v_versao.arrependimento_antecedencia_horas IS DISTINCT FROM (p_regras ->> 'arrependimento_antecedencia_horas')::int
      OR v_versao.permite_credito IS DISTINCT FROM v_credito
      OR v_versao.descricao_regra IS DISTINCT FROM (p_regras ->> 'descricao_regra')
      OR v_versao.descricao_usuario IS DISTINCT FROM btrim(p_regras ->> 'descricao_usuario')
      OR v_versao.descricao_usuario_en IS DISTINCT FROM NULLIF(btrim(p_regras ->> 'descricao_usuario_en'), '')
      OR v_versao.descricao_usuario_es IS DISTINCT FROM NULLIF(btrim(p_regras ->> 'descricao_usuario_es'), '');
  END IF;

  IF v_padrao THEN
    UPDATE public.politica_cancelamento SET padrao = false WHERE padrao AND id <> v_id;
    UPDATE public.politica_cancelamento SET padrao = true WHERE id = v_id AND NOT padrao;
  END IF;

  IF v_nova THEN
    SELECT COALESCE(max(numero), 0) + 1 INTO v_numero
      FROM public.politica_cancelamento_versao WHERE politica_id = v_id;
    INSERT INTO public.politica_cancelamento_versao
      (politica_id, numero, nome, faixas, arrependimento_horas, arrependimento_antecedencia_horas, permite_credito,
       descricao_regra, descricao_usuario, descricao_usuario_en, descricao_usuario_es, publicada_por)
    VALUES (
      v_id, v_numero, v_nome, p_regras -> 'faixas',
      COALESCE((p_regras ->> 'arrependimento_horas')::int, 24),
      COALESCE((p_regras ->> 'arrependimento_antecedencia_horas')::int, 48),
      v_credito,
      p_regras ->> 'descricao_regra',
      btrim(p_regras ->> 'descricao_usuario'),
      NULLIF(btrim(p_regras ->> 'descricao_usuario_en'), ''),
      NULLIF(btrim(p_regras ->> 'descricao_usuario_es'), ''),
      p_admin)
    RETURNING id INTO v_versao_id;
    UPDATE public.politica_cancelamento SET versao_vigente_id = v_versao_id WHERE id = v_id;
  ELSE
    v_versao_id := v_versao.id;
    v_numero := v_versao.numero;
  END IF;

  RETURN jsonb_build_object('id', v_id, 'versao_id', v_versao_id, 'numero', v_numero, 'nova_versao', v_nova);
END;
$$;

-- ------------------------------------------------------------
-- 11. Desativar política em uso (admin escolhe a substituta) — D10
--     Embarcações e passeios que a usam passam para a substituta; o pico vai para a substituta
--     se ela for liberada em pico (senão desliga); pedidos pendentes dela caem.
--     Devolve os gestores afetados (para o aviso).
--     Erros: politica_nao_encontrada, ja_inativa, padrao_nao_desativa, substituta_invalida,
--            substituta_com_requisito.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.desativar_politica_cancelamento(
  p_id         uuid,
  p_substituta uuid,
  p_admin      uuid
)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pol    public.politica_cancelamento%ROWTYPE;
  v_sub    public.politica_cancelamento%ROWTYPE;
  v_pico   uuid;
  v_owners uuid[];
BEGIN
  SELECT * INTO v_pol FROM public.politica_cancelamento WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'politica_nao_encontrada'; END IF;
  IF NOT v_pol.ativa THEN RAISE EXCEPTION 'ja_inativa'; END IF;
  IF v_pol.padrao THEN RAISE EXCEPTION 'padrao_nao_desativa'; END IF;

  SELECT * INTO v_sub FROM public.politica_cancelamento WHERE id = p_substituta FOR UPDATE;
  IF NOT FOUND OR p_substituta = p_id OR NOT v_sub.ativa OR v_sub.versao_vigente_id IS NULL THEN
    RAISE EXCEPTION 'substituta_invalida';
  END IF;
  IF v_sub.comprimento_minimo_pes IS NOT NULL THEN RAISE EXCEPTION 'substituta_com_requisito'; END IF;
  v_pico := CASE WHEN v_sub.liberada_em_pico THEN v_sub.id END;

  WITH e AS (
    UPDATE public.embarcacao SET
      politica_cancelamento_id = CASE WHEN politica_cancelamento_id = p_id THEN p_substituta ELSE politica_cancelamento_id END,
      politica_pico_id         = CASE WHEN politica_pico_id = p_id THEN v_pico ELSE politica_pico_id END,
      politica_solicitada_em   = CASE WHEN politica_solicitada_id = p_id THEN NULL ELSE politica_solicitada_em END,
      politica_solicitada_id   = CASE WHEN politica_solicitada_id = p_id THEN NULL ELSE politica_solicitada_id END
     WHERE p_id IN (politica_cancelamento_id, politica_pico_id, politica_solicitada_id)
    RETURNING owner_id
  ), r AS (
    UPDATE public.roteiro SET
      politica_cancelamento_id = CASE WHEN politica_cancelamento_id = p_id THEN p_substituta ELSE politica_cancelamento_id END,
      politica_pico_id         = CASE WHEN politica_pico_id = p_id THEN v_pico ELSE politica_pico_id END
     WHERE p_id IN (politica_cancelamento_id, politica_pico_id)
    RETURNING owner_id
  )
  SELECT array_agg(DISTINCT x.owner_id) INTO v_owners
    FROM (SELECT owner_id FROM e UNION SELECT owner_id FROM r) x;

  UPDATE public.politica_cancelamento SET ativa = false, atualizado_por = p_admin WHERE id = p_id;
  RETURN COALESCE(v_owners, ARRAY[]::uuid[]);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.salvar_politica_cancelamento(uuid, jsonb, jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.desativar_politica_cancelamento(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.salvar_politica_cancelamento(uuid, jsonb, jsonb, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.desativar_politica_cancelamento(uuid, uuid, uuid) TO service_role;

-- ------------------------------------------------------------
-- 12. RLS + GRANTs (AGENTS.md) — leitura pública (o site mostra as políticas), escrita só service role
-- ------------------------------------------------------------
ALTER TABLE public.politica_cancelamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.politica_cancelamento_versao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.periodo_pico ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.politica_cancelamento TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.politica_cancelamento_versao TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.periodo_pico TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "service_role_all" ON public.politica_cancelamento;
DROP POLICY IF EXISTS "public_select" ON public.politica_cancelamento;
CREATE POLICY "service_role_all" ON public.politica_cancelamento FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "public_select" ON public.politica_cancelamento FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "service_role_all" ON public.politica_cancelamento_versao;
DROP POLICY IF EXISTS "public_select" ON public.politica_cancelamento_versao;
CREATE POLICY "service_role_all" ON public.politica_cancelamento_versao FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "public_select" ON public.politica_cancelamento_versao FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "service_role_all" ON public.periodo_pico;
DROP POLICY IF EXISTS "public_select" ON public.periodo_pico;
CREATE POLICY "service_role_all" ON public.periodo_pico FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "public_select" ON public.periodo_pico FOR SELECT TO anon, authenticated USING (true);

NOTIFY pgrst, 'reload schema';
