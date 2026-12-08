-- ============================================================
-- PARCEIROS + INDICAÇÃO NA RESERVA — Fase 1 (SPEC §114)
--
-- O cliente pode informar, ao solicitar a reserva, como conheceu o Boatzy
-- (Parceiro Boatzy com código / Instagram / Facebook / Google / Outro). Quando
-- é um parceiro, a reserva fica atribuída a ele e (Fase 2) gera comissão.
--
-- 1. `parceiro` (criada mínima em 20260812c_cupons.sql) é ESTENDIDA: código curto
--    e único, vínculo com gestor/marinheiro, dados de Pix e regra de comissão.
-- 2. `reserva` ganha a origem da indicação + snapshot do parceiro/código.
-- 3. `parceiro_tentativa` + `registrar_tentativa_parceiro`: rate limit na
--    validação do código (impede enumerar códigos por força bruta).
--
-- A comissão do parceiro é um CUSTO abatido da comissão do Boatzy (taxa fixa em
-- R$, padrão, ou porcentagem DA COMISSÃO DO BOATZY na reserva). Esta migration só
-- guarda a regra (`comissao_tipo` / `comissao_valor` por parceiro, mais o padrão
-- global em `financeiro_config`); o cálculo, o alerta "comissão do parceiro maior que a
-- comissão da plataforma" e o pagamento ficam na Fase 2.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Parceiro — colunas novas
-- ------------------------------------------------------------
ALTER TABLE public.parceiro
  ADD COLUMN codigo             text,
  ADD COLUMN gestor_id          uuid REFERENCES public.users(id)          ON DELETE SET NULL,
  ADD COLUMN equipe_membro_id   uuid REFERENCES public.equipe_membro(id)  ON DELETE SET NULL,
  ADD COLUMN comissao_tipo      text NOT NULL DEFAULT 'fixa',
  ADD COLUMN comissao_valor     numeric(10, 2),
  ADD COLUMN pix_tipo_chave     text,
  ADD COLUMN pix_chave          text,
  ADD COLUMN titular_nome       text,
  ADD COLUMN titular_documento  text,
  ADD COLUMN observacao         text;

ALTER TABLE public.parceiro
  ADD CONSTRAINT parceiro_comissao_tipo_valido  CHECK (comissao_tipo IN ('fixa', 'percentual')),
  ADD CONSTRAINT parceiro_comissao_valor_valido CHECK (
    comissao_valor IS NULL
    OR (comissao_valor > 0 AND (comissao_tipo = 'fixa' OR comissao_valor <= 100))
  ),
  -- Marinheiro sempre vem com o gestor dono dele (a action preenche `gestor_id`).
  ADD CONSTRAINT parceiro_marinheiro_tem_gestor CHECK (equipe_membro_id IS NULL OR gestor_id IS NOT NULL),
  -- Pix: ou nada, ou completo (mesmas chaves do `gestor_recebimento`).
  ADD CONSTRAINT parceiro_pix_completo CHECK (
    (pix_chave IS NULL AND pix_tipo_chave IS NULL AND titular_nome IS NULL AND titular_documento IS NULL)
    OR (
      COALESCE(pix_tipo_chave IN ('cpf', 'cnpj', 'email', 'telefone', 'aleatoria'), false)
      AND NULLIF(btrim(pix_chave), '') IS NOT NULL
      AND COALESCE(char_length(btrim(titular_nome)) >= 2, false)
      AND COALESCE(titular_documento ~ '^[0-9]{11}$|^[0-9]{14}$', false)
    )
  );

CREATE INDEX parceiro_gestor_idx ON public.parceiro (gestor_id);
CREATE INDEX parceiro_equipe_membro_idx ON public.parceiro (equipe_membro_id);

-- ------------------------------------------------------------
-- 1b. Comissão PADRÃO de parceiro (global) — vale para o parceiro que não tem comissão própria.
-- `percentual` incide sobre a comissão do Boatzy na reserva (não sobre o valor do passeio).
-- NULL em `parceiro_comissao_padrao_valor` = ainda não definida (Fase 2 avisa o admin).
-- ------------------------------------------------------------
ALTER TABLE public.financeiro_config
  ADD COLUMN parceiro_comissao_padrao_tipo  text NOT NULL DEFAULT 'fixa',
  ADD COLUMN parceiro_comissao_padrao_valor numeric(10, 2);

ALTER TABLE public.financeiro_config
  ADD CONSTRAINT financeiro_config_parceiro_padrao_tipo CHECK (parceiro_comissao_padrao_tipo IN ('fixa', 'percentual')),
  ADD CONSTRAINT financeiro_config_parceiro_padrao_valor CHECK (
    parceiro_comissao_padrao_valor IS NULL
    OR (parceiro_comissao_padrao_valor > 0
        AND (parceiro_comissao_padrao_tipo = 'fixa' OR parceiro_comissao_padrao_valor <= 100))
  );

-- ------------------------------------------------------------
-- 2. Código curto e único
--
-- 6 caracteres de um alfabeto SEM vogais e sem 0/1 (não forma palavras e não
-- confunde O/0, I/1/L): ~387 milhões de combinações. Único no sistema inteiro:
-- confere também contra os códigos de cupom. Imutável depois de gerado.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gerar_codigo_parceiro()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_alfabeto constant text := 'BCDFGHJKMNPQRSTVWXZ23456789';
  v_codigo   text;
  v_tentativa integer := 0;
BEGIN
  LOOP
    v_codigo := '';
    FOR i IN 1..6 LOOP
      v_codigo := v_codigo || substr(v_alfabeto, 1 + floor(random() * length(v_alfabeto))::integer, 1);
    END LOOP;

    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.parceiro WHERE codigo = v_codigo)
          AND NOT EXISTS (SELECT 1 FROM public.cupom    WHERE upper(codigo) = v_codigo);

    v_tentativa := v_tentativa + 1;
    IF v_tentativa >= 100 THEN
      RAISE EXCEPTION 'Não foi possível gerar um código de parceiro único.';
    END IF;
  END LOOP;

  RETURN v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.parceiro_codigo_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Sempre gerado pelo sistema: qualquer valor enviado é ignorado.
    NEW.codigo := public.gerar_codigo_parceiro();
  ELSIF OLD.codigo IS NOT NULL AND NEW.codigo IS DISTINCT FROM OLD.codigo THEN
    RAISE EXCEPTION 'O código do parceiro não pode ser alterado.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER parceiro_codigo
  BEFORE INSERT OR UPDATE ON public.parceiro
  FOR EACH ROW EXECUTE FUNCTION public.parceiro_codigo_trigger();

-- Parceiros já cadastrados pelo modal do cupom ganham código agora.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM public.parceiro WHERE codigo IS NULL LOOP
    UPDATE public.parceiro SET codigo = public.gerar_codigo_parceiro() WHERE id = r.id;
  END LOOP;
END;
$$;

ALTER TABLE public.parceiro
  ALTER COLUMN codigo SET NOT NULL,
  ADD CONSTRAINT parceiro_codigo_formato CHECK (codigo ~ '^[BCDFGHJKMNPQRSTVWXZ2-9]{6}$');
CREATE UNIQUE INDEX parceiro_codigo_uidx ON public.parceiro (codigo);

-- ------------------------------------------------------------
-- 3. Reserva — origem da indicação
-- ------------------------------------------------------------
ALTER TABLE public.reserva
  ADD COLUMN indicacao_origem text,
  ADD COLUMN indicacao_outro  text,
  ADD COLUMN parceiro_id      uuid REFERENCES public.parceiro(id) ON DELETE RESTRICT,
  ADD COLUMN parceiro_codigo  text;

ALTER TABLE public.reserva
  ADD CONSTRAINT reserva_indicacao_origem_valida CHECK (
    indicacao_origem IS NULL OR indicacao_origem IN ('parceiro', 'instagram', 'facebook', 'google', 'outro')
  ),
  ADD CONSTRAINT reserva_indicacao_coerente CHECK (
    COALESCE(indicacao_origem = 'parceiro', false) = (parceiro_id IS NOT NULL)
    AND COALESCE(indicacao_origem = 'parceiro', false) = (parceiro_codigo IS NOT NULL)
    AND (COALESCE(indicacao_origem = 'outro', false) OR indicacao_outro IS NULL)
    AND (indicacao_outro IS NULL OR char_length(indicacao_outro) BETWEEN 1 AND 120)
  );

CREATE INDEX reserva_parceiro_idx ON public.reserva (parceiro_id) WHERE parceiro_id IS NOT NULL;
CREATE INDEX reserva_indicacao_origem_idx ON public.reserva (indicacao_origem) WHERE indicacao_origem IS NOT NULL;

-- ------------------------------------------------------------
-- 4. Rate limit da validação do código (por cliente)
-- 5 códigos inexistentes seguidos bloqueiam por 15 minutos.
-- ------------------------------------------------------------
CREATE TABLE public.parceiro_tentativa (
  cliente_id    uuid        PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  tentativas    integer     NOT NULL DEFAULT 0,
  bloqueado_ate timestamptz,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.parceiro_tentativa ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parceiro_tentativa TO anon, authenticated, service_role;
CREATE POLICY "service_role_all" ON public.parceiro_tentativa
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.registrar_tentativa_parceiro(
  p_cliente_id uuid,
  p_sucesso    boolean
)
RETURNS TABLE (bloqueado boolean, bloqueado_ate timestamptz)
LANGUAGE plpgsql
AS $$
DECLARE
  v_tentativas    integer;
  v_bloqueado_ate timestamptz;
BEGIN
  INSERT INTO public.parceiro_tentativa (cliente_id)
  VALUES (p_cliente_id)
  ON CONFLICT (cliente_id) DO NOTHING;

  SELECT pt.tentativas, pt.bloqueado_ate
    INTO v_tentativas, v_bloqueado_ate
  FROM public.parceiro_tentativa pt
  WHERE pt.cliente_id = p_cliente_id
  FOR UPDATE;

  IF v_bloqueado_ate IS NOT NULL AND v_bloqueado_ate > now() THEN
    RETURN QUERY SELECT true, v_bloqueado_ate;
    RETURN;
  END IF;

  IF p_sucesso THEN
    UPDATE public.parceiro_tentativa
    SET tentativas = 0, bloqueado_ate = NULL, atualizado_em = now()
    WHERE cliente_id = p_cliente_id;
    RETURN QUERY SELECT false, NULL::timestamptz;
    RETURN;
  END IF;

  v_tentativas := v_tentativas + 1;

  IF v_tentativas >= 5 THEN
    v_bloqueado_ate := now() + interval '15 minutes';
    UPDATE public.parceiro_tentativa
    SET tentativas = 0, bloqueado_ate = v_bloqueado_ate, atualizado_em = now()
    WHERE cliente_id = p_cliente_id;
    RETURN QUERY SELECT true, v_bloqueado_ate;
  ELSE
    UPDATE public.parceiro_tentativa
    SET tentativas = v_tentativas, bloqueado_ate = NULL, atualizado_em = now()
    WHERE cliente_id = p_cliente_id;
    RETURN QUERY SELECT false, NULL::timestamptz;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.gerar_codigo_parceiro() TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_tentativa_parceiro(uuid, boolean) TO service_role;

NOTIFY pgrst, 'reload schema';
