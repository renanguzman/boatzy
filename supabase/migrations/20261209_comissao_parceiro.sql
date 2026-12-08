-- ============================================================
-- COMISSÃO DO PARCEIRO — Fase 2 (SPEC §116)
--
-- A reserva indicada por um parceiro (20261208_parceiros_indicacao.sql) gera uma comissão
-- paga pelo Boatzy, DESCONTADA da comissão do Boatzy na reserva (nunca do valor do gestor):
--   comissão do Boatzy = pedido.valor_comissao − pedido.valor_desconto (taxa de serviço já líquida de cupom)
--   fixa       → valor em R$ por reserva
--   percentual → % DA comissão do Boatzy na reserva
-- Quando a comissão do parceiro passa da comissão do Boatzy, a linha fica sinalizada
-- (`acima_da_comissao`) para o admin ser avisado.
--
-- Só NOVAS reservas geram comissão (as colunas de indicação são novas; nenhuma reserva antiga
-- tem parceiro).
--
--   reserva.parceiro_comissao_*   regra vigente na SOLICITAÇÃO (snapshot)
--   comissao_parceiro             1 por pedido de reserva pago: regra aplicada, base e valor (snapshot)
--   parceiro_pagamento / _item    lote de pagamento ao parceiro (Pix manual, comprovante, cancelável)
--   comissao_parceiro_situacao    (view) a regra única de elegibilidade — a MESMA dos repasses ao gestor
--
-- Funções (só service_role): sincronizar_comissoes_parceiro, registrar_pagamento_parceiro,
-- cancelar_pagamento_parceiro, ajustar_comissao_parceiro.
-- Contabilidade (base caixa): ao pagar, D 3.1.04 Comissões de parceiros · C 1.1.02 Banco.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Snapshot da regra na reserva
-- ------------------------------------------------------------
ALTER TABLE public.reserva
  ADD COLUMN parceiro_comissao_tipo  text,
  ADD COLUMN parceiro_comissao_valor numeric(10, 2);

ALTER TABLE public.reserva
  ADD CONSTRAINT reserva_parceiro_comissao_valida CHECK (
    (parceiro_comissao_tipo IS NULL AND parceiro_comissao_valor IS NULL)
    OR (parceiro_comissao_tipo IN ('fixa', 'percentual') AND parceiro_comissao_valor > 0
        AND (parceiro_comissao_tipo = 'fixa' OR parceiro_comissao_valor <= 100))
  );

-- ------------------------------------------------------------
-- 2. Comissão (1 por pedido de reserva pago)
-- ------------------------------------------------------------
CREATE TABLE public.comissao_parceiro (
  id                uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  reserva_id        uuid           NOT NULL UNIQUE REFERENCES public.reserva(id)  ON DELETE RESTRICT,
  pedido_id         uuid           NOT NULL UNIQUE REFERENCES public.pedido(id)   ON DELETE RESTRICT,
  parceiro_id       uuid           NOT NULL REFERENCES public.parceiro(id)        ON DELETE RESTRICT,

  regra_tipo        text           NOT NULL,                 -- regra aplicada: 'fixa' | 'percentual'
  regra_valor       numeric(10,2),                           -- NULL = nenhuma regra definida (parceiro nem padrão)
  regra_origem      text           NOT NULL,                 -- 'reserva' (snapshot) | 'parceiro' | 'padrao' | 'nenhuma'
  comissao_boatzy   numeric(12,2)  NOT NULL,                 -- base: valor_comissao − valor_desconto do pedido
  valor             numeric(12,2),                           -- a pagar ao parceiro (NULL = sem regra)
  acima_da_comissao boolean        NOT NULL DEFAULT false,   -- valor > comissao_boatzy → avisar o admin
  bloqueada_motivo  text,                                    -- 'autoindicacao'

  ajustado_por      uuid           REFERENCES public.users(id) ON DELETE SET NULL,
  ajustado_em       timestamptz,
  ajuste_motivo     text,
  criado_em         timestamptz    NOT NULL DEFAULT now(),
  atualizado_em     timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT comissao_parceiro_regra_tipo_valida CHECK (regra_tipo IN ('fixa', 'percentual')),
  CONSTRAINT comissao_parceiro_regra_origem_valida CHECK (regra_origem IN ('reserva', 'parceiro', 'padrao', 'nenhuma')),
  CONSTRAINT comissao_parceiro_valores_validos CHECK (comissao_boatzy >= 0 AND (valor IS NULL OR valor >= 0)),
  CONSTRAINT comissao_parceiro_bloqueio_valido CHECK (bloqueada_motivo IS NULL OR bloqueada_motivo IN ('autoindicacao'))
);

CREATE INDEX comissao_parceiro_parceiro_idx ON public.comissao_parceiro (parceiro_id, criado_em DESC);

CREATE TRIGGER comissao_parceiro_atualizado_em BEFORE UPDATE ON public.comissao_parceiro
  FOR EACH ROW EXECUTE FUNCTION public.financeiro_set_atualizado_em();

-- ------------------------------------------------------------
-- 3. Pagamento ao parceiro (lote) e itens — espelho de repasse / repasse_item
-- ------------------------------------------------------------
CREATE TABLE public.parceiro_pagamento (
  id                  uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  numero              bigint         GENERATED ALWAYS AS IDENTITY (START WITH 1001) UNIQUE,
  parceiro_id         uuid           NOT NULL REFERENCES public.parceiro(id) ON DELETE RESTRICT,
  valor_total         numeric(12,2)  NOT NULL,
  status              text           NOT NULL DEFAULT 'pago',
  metodo              text           NOT NULL,
  pago_em             timestamptz    NOT NULL,
  pago_por            uuid           REFERENCES public.users(id) ON DELETE SET NULL,
  referencia          text,
  observacao          text,
  destino_snapshot    jsonb          NOT NULL,                -- parceiro + Pix congelados no pagamento
  comprovante_key     text,                                   -- R2 (bucket privado)
  comprovante_nome    text,
  cancelado_em        timestamptz,
  cancelado_por       uuid           REFERENCES public.users(id) ON DELETE SET NULL,
  motivo_cancelamento text,
  criado_em           timestamptz    NOT NULL DEFAULT now(),
  atualizado_em       timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT parceiro_pagamento_status_valido CHECK (status IN ('pago', 'cancelado')),
  CONSTRAINT parceiro_pagamento_metodo_valido CHECK (metodo IN ('pix', 'ted', 'doc', 'outro')),
  CONSTRAINT parceiro_pagamento_valor_positivo CHECK (valor_total > 0),
  CONSTRAINT parceiro_pagamento_cancelamento_coerente CHECK ((status = 'cancelado') = (cancelado_em IS NOT NULL))
);

CREATE INDEX parceiro_pagamento_parceiro_idx ON public.parceiro_pagamento (parceiro_id, pago_em DESC);
CREATE INDEX parceiro_pagamento_pago_em_idx  ON public.parceiro_pagamento (pago_em DESC);

CREATE TRIGGER parceiro_pagamento_atualizado_em BEFORE UPDATE ON public.parceiro_pagamento
  FOR EACH ROW EXECUTE FUNCTION public.financeiro_set_atualizado_em();

CREATE TABLE public.parceiro_pagamento_item (
  id            uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  pagamento_id  uuid           NOT NULL REFERENCES public.parceiro_pagamento(id) ON DELETE RESTRICT,
  comissao_id   uuid           NOT NULL REFERENCES public.comissao_parceiro(id)  ON DELETE RESTRICT,
  valor         numeric(12,2)  NOT NULL,                      -- snapshot de comissao_parceiro.valor
  cancelado     boolean        NOT NULL DEFAULT false,
  criado_em     timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT parceiro_pagamento_item_valor_positivo CHECK (valor > 0)
);

-- Uma comissão só entra em um pagamento vigente (o cancelamento do lote a libera).
CREATE UNIQUE INDEX parceiro_pagamento_item_vigente_uidx ON public.parceiro_pagamento_item (comissao_id) WHERE NOT cancelado;
CREATE INDEX parceiro_pagamento_item_pagamento_idx ON public.parceiro_pagamento_item (pagamento_id);

-- Só o admin (service_role) lê e escreve: parceiro e comissão não aparecem para gestor/marinheiro.
ALTER TABLE public.comissao_parceiro        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parceiro_pagamento       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parceiro_pagamento_item  ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.comissao_parceiro, public.parceiro_pagamento, public.parceiro_pagamento_item
  TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.parceiro_pagamento_numero_seq TO anon, authenticated, service_role;
CREATE POLICY "service_role_all" ON public.comissao_parceiro       FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all" ON public.parceiro_pagamento      FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all" ON public.parceiro_pagamento_item FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ------------------------------------------------------------
-- 4. Contabilidade: tipo de lote novo + conta de despesa
--    (3.1.03 já é "Tarifas de cartão Stone/Pagar.me"; 1.1.02 é o banco que paga os repasses)
-- ------------------------------------------------------------
ALTER TABLE public.lancamento_lote DROP CONSTRAINT lancamento_lote_tipo_valido;
ALTER TABLE public.lancamento_lote ADD CONSTRAINT lancamento_lote_tipo_valido
  CHECK (tipo IN ('recebimento', 'repasse', 'estorno', 'ajuste', 'comissao_parceiro'));

INSERT INTO public.conta_contabil (codigo, nome, grupo) VALUES
  ('3.1.04', 'Comissões de parceiros', 'despesa')
ON CONFLICT (codigo) DO NOTHING;
UPDATE public.conta_contabil SET nome = 'Banco (repasses a gestores e comissões)' WHERE codigo = '1.1.02';

-- ------------------------------------------------------------
-- 5. Sincronização: cria a comissão dos pedidos de reserva pagos com parceiro e preenche
--    as que estavam sem regra. Idempotente; chamada ao abrir/atualizar as telas financeiras.
--    Regra aplicada: snapshot da reserva › regra do parceiro › padrão global › nenhuma.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sincronizar_comissoes_parceiro()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_criadas integer;
  v_pad_tipo  text;
  v_pad_valor numeric(10,2);
BEGIN
  SELECT parceiro_comissao_padrao_tipo, parceiro_comissao_padrao_valor
    INTO v_pad_tipo, v_pad_valor
    FROM financeiro_config WHERE singleton LIMIT 1;

  WITH candidatos AS (
    SELECT
      pe.id AS pedido_id, r.id AS reserva_id, pa.id AS parceiro_id,
      GREATEST(0, pe.valor_comissao - pe.valor_desconto) AS base,
      CASE
        WHEN r.parceiro_comissao_valor IS NOT NULL THEN r.parceiro_comissao_tipo
        WHEN pa.comissao_valor         IS NOT NULL THEN pa.comissao_tipo
        WHEN v_pad_valor               IS NOT NULL THEN v_pad_tipo
        ELSE pa.comissao_tipo
      END AS r_tipo,
      CASE
        WHEN r.parceiro_comissao_valor IS NOT NULL THEN r.parceiro_comissao_valor
        WHEN pa.comissao_valor         IS NOT NULL THEN pa.comissao_valor
        ELSE v_pad_valor
      END AS r_valor,
      CASE
        WHEN r.parceiro_comissao_valor IS NOT NULL THEN 'reserva'
        WHEN pa.comissao_valor         IS NOT NULL THEN 'parceiro'
        WHEN v_pad_valor               IS NOT NULL THEN 'padrao'
        ELSE 'nenhuma'
      END AS r_origem,
      -- Autoindicação: o parceiro é o próprio cliente, ou é (ou trabalha para) o gestor dono do passeio.
      CASE WHEN r.cliente_id IN (pa.gestor_id, em.user_id)
             OR r.owner_id   IN (pa.gestor_id, em.owner_id)
           THEN 'autoindicacao' END AS bloqueio
    FROM pedido pe
    JOIN reserva r  ON r.id  = pe.reserva_id
    JOIN parceiro pa ON pa.id = r.parceiro_id
    LEFT JOIN equipe_membro em ON em.id = pa.equipe_membro_id
   WHERE pe.tipo = 'reserva' AND pe.status = 'pago' AND r.parceiro_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM comissao_parceiro c WHERE c.pedido_id = pe.id)
  ),
  calculadas AS (
    SELECT c.*,
      CASE WHEN c.r_valor IS NULL THEN NULL
           WHEN c.r_tipo = 'fixa' THEN c.r_valor
           ELSE round(c.base * c.r_valor / 100, 2) END AS v
    FROM candidatos c
  ),
  ins AS (
    INSERT INTO comissao_parceiro
      (reserva_id, pedido_id, parceiro_id, regra_tipo, regra_valor, regra_origem, comissao_boatzy, valor,
       acima_da_comissao, bloqueada_motivo)
    SELECT reserva_id, pedido_id, parceiro_id, r_tipo, r_valor, r_origem, base, v,
           (bloqueio IS NULL AND v IS NOT NULL AND v > base), bloqueio
      FROM calculadas
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_criadas FROM ins;

  -- Comissões sem regra à época: agora que existe regra (do parceiro ou o padrão), calcula.
  -- Só enquanto não foram pagas.
  UPDATE comissao_parceiro cp
     SET regra_tipo   = x.r_tipo,
         regra_valor  = x.r_valor,
         regra_origem = x.r_origem,
         valor        = x.v,
         acima_da_comissao = (cp.bloqueada_motivo IS NULL AND x.v > cp.comissao_boatzy)
    FROM (
      SELECT c.id,
        CASE WHEN pa.comissao_valor IS NOT NULL THEN pa.comissao_tipo ELSE v_pad_tipo END AS r_tipo,
        COALESCE(pa.comissao_valor, v_pad_valor) AS r_valor,
        CASE WHEN pa.comissao_valor IS NOT NULL THEN 'parceiro' ELSE 'padrao' END AS r_origem,
        CASE WHEN COALESCE(pa.comissao_valor, v_pad_valor) IS NULL THEN NULL
             WHEN (CASE WHEN pa.comissao_valor IS NOT NULL THEN pa.comissao_tipo ELSE v_pad_tipo END) = 'fixa'
               THEN COALESCE(pa.comissao_valor, v_pad_valor)
             ELSE round(c.comissao_boatzy * COALESCE(pa.comissao_valor, v_pad_valor) / 100, 2) END AS v
        FROM comissao_parceiro c
        JOIN parceiro pa ON pa.id = c.parceiro_id
       WHERE c.valor IS NULL AND c.bloqueada_motivo IS NULL
         AND NOT EXISTS (SELECT 1 FROM parceiro_pagamento_item i WHERE i.comissao_id = c.id AND NOT i.cancelado)
    ) x
   WHERE cp.id = x.id AND x.v IS NOT NULL;

  RETURN COALESCE(v_criadas, 0);
END;
$$;

-- ------------------------------------------------------------
-- 6. View: situação de cada comissão (regra única de elegibilidade)
--    Reaproveita `pedido_repasse_situacao` (liquidação + fim do passeio + carência do repasse).
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW public.comissao_parceiro_situacao
WITH (security_invoker = on) AS
SELECT
  cp.id AS comissao_id, cp.reserva_id, cp.pedido_id, cp.parceiro_id,
  pa.nome AS parceiro_nome, pa.codigo AS parceiro_codigo,
  pe.numero AS pedido_numero, r.item_nome, r.cliente_id,
  s.fim_passeio, s.liberado_em, s.liquidado,
  cp.regra_tipo, cp.regra_valor, cp.regra_origem, cp.comissao_boatzy, cp.valor,
  cp.acima_da_comissao, cp.bloqueada_motivo, cp.ajuste_motivo, cp.criado_em,
  ppi.pagamento_id,
  CASE
    WHEN ppi.id IS NOT NULL                                              THEN 'paga'
    WHEN cp.bloqueada_motivo IS NOT NULL                                 THEN 'bloqueada'
    WHEN pe.status = 'reembolsado'                                       THEN 'cancelada'
    WHEN pe.status <> 'pago' OR r.status IN ('cancelada', 'recusada', 'expirada') OR s.pedido_id IS NULL
                                                                         THEN 'retida'
    WHEN cp.valor IS NULL OR cp.valor <= 0                               THEN 'sem_regra'
    WHEN NOT s.liquidado                                                 THEN 'aguardando_recebimento'
    WHEN s.liberado_em IS NULL OR now() < s.liberado_em                  THEN 'aguardando_liberacao'
    ELSE 'a_pagar'
  END AS situacao
FROM public.comissao_parceiro cp
JOIN public.parceiro pa ON pa.id = cp.parceiro_id
JOIN public.pedido   pe ON pe.id = cp.pedido_id
JOIN public.reserva  r  ON r.id  = cp.reserva_id
LEFT JOIN public.pedido_repasse_situacao s ON s.pedido_id = cp.pedido_id
LEFT JOIN public.parceiro_pagamento_item ppi ON ppi.comissao_id = cp.id AND NOT ppi.cancelado;

REVOKE ALL ON public.comissao_parceiro_situacao FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.comissao_parceiro_situacao TO service_role;

-- ------------------------------------------------------------
-- 7. Registrar o pagamento ao parceiro (lote) — atômico: pagamento + itens + lançamento
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_pagamento_parceiro(
  p_pagamento_id     uuid,
  p_parceiro         uuid,
  p_comissoes        uuid[],
  p_metodo           text,
  p_pago_em          timestamptz,
  p_referencia       text,
  p_observacao       text,
  p_admin            uuid,
  p_comprovante_key  text,
  p_comprovante_nome text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET timezone = 'America/Sao_Paulo'
SET search_path = public
AS $$
DECLARE
  v_ids       uuid[];
  v_parceiro  public.parceiro%ROWTYPE;
  v_total     numeric(12,2);
  v_liberadas integer;
  v_numero    bigint;
  v_dia       date;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = p_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'apenas_admin';
  END IF;
  IF p_metodo NOT IN ('pix', 'ted', 'doc', 'outro') THEN RAISE EXCEPTION 'metodo_invalido'; END IF;
  IF p_pago_em > now() + interval '5 minutes' THEN RAISE EXCEPTION 'data_futura'; END IF;

  SELECT array_agg(DISTINCT x) INTO v_ids FROM unnest(p_comissoes) AS x;
  IF v_ids IS NULL OR cardinality(v_ids) = 0 THEN RAISE EXCEPTION 'sem_comissoes'; END IF;

  SELECT * INTO v_parceiro FROM parceiro WHERE id = p_parceiro;
  IF NOT FOUND THEN RAISE EXCEPTION 'parceiro_inexistente'; END IF;
  IF v_parceiro.pix_chave IS NULL THEN RAISE EXCEPTION 'parceiro_sem_pix'; END IF;

  -- Trava as comissões e confere que todas estão liberadas para este parceiro.
  PERFORM 1 FROM comissao_parceiro WHERE id = ANY (v_ids) FOR UPDATE;
  SELECT count(*), COALESCE(sum(valor), 0) INTO v_liberadas, v_total
    FROM comissao_parceiro_situacao
   WHERE comissao_id = ANY (v_ids) AND parceiro_id = p_parceiro AND situacao = 'a_pagar';
  IF v_liberadas <> cardinality(v_ids) THEN RAISE EXCEPTION 'comissao_nao_liberada'; END IF;

  INSERT INTO parceiro_pagamento
    (id, parceiro_id, valor_total, metodo, pago_em, pago_por, referencia, observacao,
     destino_snapshot, comprovante_key, comprovante_nome)
  VALUES
    (p_pagamento_id, p_parceiro, v_total, p_metodo, p_pago_em, p_admin,
     NULLIF(btrim(p_referencia), ''), NULLIF(btrim(p_observacao), ''),
     jsonb_build_object(
       'parceiro_nome', v_parceiro.nome, 'parceiro_codigo', v_parceiro.codigo,
       'pix_tipo_chave', v_parceiro.pix_tipo_chave, 'pix_chave', v_parceiro.pix_chave,
       'titular_nome', v_parceiro.titular_nome, 'titular_documento', v_parceiro.titular_documento
     ),
     NULLIF(btrim(p_comprovante_key), ''), NULLIF(btrim(p_comprovante_nome), ''))
  RETURNING numero INTO v_numero;

  INSERT INTO parceiro_pagamento_item (pagamento_id, comissao_id, valor)
  SELECT p_pagamento_id, s.comissao_id, s.valor
    FROM comissao_parceiro_situacao s
   WHERE s.comissao_id = ANY (v_ids);

  v_dia := (p_pago_em AT TIME ZONE 'America/Sao_Paulo')::date;
  PERFORM registrar_lancamentos(
    'parceiro_pagamento:' || p_pagamento_id, 'comissao_parceiro',
    'Comissão de parceiro #' || v_numero || ' — ' || v_parceiro.nome,
    NULL, NULL, NULL, NULL, v_dia, v_dia, p_admin, NULL,
    jsonb_build_array(
      jsonb_build_object('conta', '3.1.04', 'natureza', 'D', 'valor', v_total),
      jsonb_build_object('conta', '1.1.02', 'natureza', 'C', 'valor', v_total)
    )
  );

  RETURN jsonb_build_object('id', p_pagamento_id, 'numero', v_numero, 'valor_total', v_total, 'comissoes', cardinality(v_ids));
END;
$$;

-- ------------------------------------------------------------
-- 8. Cancelar o pagamento — libera as comissões e lança o inverso
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancelar_pagamento_parceiro(p_pagamento uuid, p_admin uuid, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET timezone = 'America/Sao_Paulo'
SET search_path = public
AS $$
DECLARE
  v      public.parceiro_pagamento%ROWTYPE;
  v_orig uuid;
  v_dia  date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = p_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'apenas_admin';
  END IF;
  IF char_length(btrim(COALESCE(p_motivo, ''))) < 5 THEN RAISE EXCEPTION 'motivo_obrigatorio'; END IF;

  SELECT * INTO v FROM parceiro_pagamento WHERE id = p_pagamento FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'pagamento_inexistente'; END IF;
  IF v.status <> 'pago' THEN RAISE EXCEPTION 'pagamento_ja_cancelado'; END IF;

  UPDATE parceiro_pagamento
     SET status = 'cancelado', cancelado_em = now(), cancelado_por = p_admin, motivo_cancelamento = btrim(p_motivo)
   WHERE id = p_pagamento;
  UPDATE parceiro_pagamento_item SET cancelado = true WHERE pagamento_id = p_pagamento;

  SELECT id INTO v_orig FROM lancamento_lote WHERE origem_ref = 'parceiro_pagamento:' || p_pagamento;
  PERFORM registrar_lancamentos(
    'parceiro_pagamento:' || p_pagamento || ':cancelamento', 'estorno',
    'Cancelamento do pagamento de comissão #' || v.numero,
    NULL, NULL, NULL, NULL, v_dia, v_dia, p_admin, v_orig,
    jsonb_build_array(
      jsonb_build_object('conta', '1.1.02', 'natureza', 'D', 'valor', v.valor_total),
      jsonb_build_object('conta', '3.1.04', 'natureza', 'C', 'valor', v.valor_total)
    )
  );

  RETURN jsonb_build_object('id', p_pagamento, 'numero', v.numero);
END;
$$;

-- ------------------------------------------------------------
-- 9. Ajuste manual do valor (resolve o alerta "acima da comissão do Boatzy") — motivo obrigatório
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ajustar_comissao_parceiro(p_comissao uuid, p_valor numeric, p_motivo text, p_admin uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.comissao_parceiro%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = p_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'apenas_admin';
  END IF;
  IF char_length(btrim(COALESCE(p_motivo, ''))) < 5 THEN RAISE EXCEPTION 'motivo_obrigatorio'; END IF;
  IF p_valor IS NULL OR p_valor <= 0 THEN RAISE EXCEPTION 'valor_invalido'; END IF;

  SELECT * INTO c FROM comissao_parceiro WHERE id = p_comissao FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'comissao_inexistente'; END IF;
  IF EXISTS (SELECT 1 FROM parceiro_pagamento_item WHERE comissao_id = p_comissao AND NOT cancelado) THEN
    RAISE EXCEPTION 'comissao_ja_paga';
  END IF;

  UPDATE comissao_parceiro
     SET valor = round(p_valor, 2),
         acima_da_comissao = (bloqueada_motivo IS NULL AND round(p_valor, 2) > comissao_boatzy),
         ajustado_por = p_admin, ajustado_em = now(), ajuste_motivo = btrim(p_motivo)
   WHERE id = p_comissao;

  RETURN jsonb_build_object('id', p_comissao, 'antes', c.valor, 'depois', round(p_valor, 2));
END;
$$;

-- ------------------------------------------------------------
-- 10. Permissões: só o servidor (service role) chama.
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION public.sincronizar_comissoes_parceiro() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_pagamento_parceiro(uuid, uuid, uuid[], text, timestamptz, text, text, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancelar_pagamento_parceiro(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ajustar_comissao_parceiro(uuid, numeric, text, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.sincronizar_comissoes_parceiro() TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_pagamento_parceiro(uuid, uuid, uuid[], text, timestamptz, text, text, uuid, text, text)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.cancelar_pagamento_parceiro(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ajustar_comissao_parceiro(uuid, numeric, text, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
