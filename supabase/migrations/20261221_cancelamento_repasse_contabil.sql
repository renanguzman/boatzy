-- ============================================================
-- Cancelamento com reembolso — Fase C3: repasse, contabilidade e parceiros (17/12/2026)
-- Plano: docs/planejamento-cancelamento.md (Fase C) · PRD §6.18 · SPEC §129 · decisão D17.
--
-- Quando o reembolso de um cancelamento CONCLUI (o dinheiro voltou ao cliente):
--   1. Repasse: o gestor recebe `reembolso.gestor_mantido` (em vez de `pedido.valor_itens`), na
--      mesma data em que receberia se o passeio tivesse acontecido (fim do passeio + prazo).
--      Antes de concluir, o pedido fica "retido".
--   2. Contabilidade: lote `estorno` (`reembolso:<id>`), inverso do recebimento na proporção do
--      que voltou: D 2.1.01 (itens − parte do gestor) · D 4.1.01 / 4.1.02 e C 3.1.02 / 3.1.05 na
--      proporção da parte do Boatzy que voltou · C caixa do gateway (valor ao cliente). A tarifa do
--      gateway não volta (D17: é do Boatzy). Competência = a do recebimento; caixa = dia do reembolso.
--      Sem recebimento lançado (cartão da Pagar.me antes da liquidação — F4), o estorno espera.
--   3. Comissão de parceiro: proporcional ao que o Boatzy reteve (boatzy_mantido ÷ parte do Boatzy
--      no pagamento); 0 → "cancelada".
--   4. Demonstrativo por gestor ganha "reembolsado" e passa a descontar os estornos de devido,
--      comissão e descontos.
--
-- Um gatilho em `reembolso` aplica 2 e 3 quando o status vira `concluido` (falha só gera aviso no
-- log: nunca impede concluir o reembolso); `processar_efeitos_reembolsos()` refaz o que faltou
-- (job de pagamentos e conciliação).
--
-- Depende de 20261104, 20261209, 20261210, 20261219 e 20261220. Idempotente.
-- Recria as views `pedido_repasse_situacao` e `comissao_parceiro_situacao` (transação única).
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Comissão de parceiro: registro do ajuste pelo cancelamento
-- ------------------------------------------------------------
ALTER TABLE public.comissao_parceiro
  ADD COLUMN IF NOT EXISTS reembolso_id             uuid REFERENCES public.reembolso(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS proporcao_retida         numeric(9,6),
  ADD COLUMN IF NOT EXISTS valor_integral           numeric(12,2),
  ADD COLUMN IF NOT EXISTS comissao_boatzy_integral numeric(12,2);

ALTER TABLE public.comissao_parceiro DROP CONSTRAINT IF EXISTS comissao_parceiro_proporcao_valida;
ALTER TABLE public.comissao_parceiro ADD CONSTRAINT comissao_parceiro_proporcao_valida CHECK (
  (reembolso_id IS NULL AND proporcao_retida IS NULL)
  OR (reembolso_id IS NOT NULL AND proporcao_retida BETWEEN 0 AND 1)
);

COMMENT ON COLUMN public.comissao_parceiro.proporcao_retida IS
  'Cancelamento com reembolso: parte do Boatzy que ficou retida (0–1). valor e comissao_boatzy já estão multiplicados por ela; os originais ficam em *_integral (SPEC §129).';

-- ------------------------------------------------------------
-- 2. Estorno contábil do reembolso
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lancar_estorno_reembolso(p_reembolso uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET timezone = 'America/Sao_Paulo'
SET search_path = public
AS $$
DECLARE
  r        public.reembolso%ROWTYPE;
  pe       public.pedido%ROWTYPE;
  v_ref    text;
  v_lote   uuid;
  v_rec    public.lancamento_lote%ROWTYPE;
  v_caixa_conta text;
  v_itens  numeric(12,2);
  v_com    numeric(12,2);
  v_jur    numeric(12,2);
  v_cup    numeric(12,2);
  v_dpix   numeric(12,2);
  v_boatzy numeric(12,2);   -- parte do Boatzy no pagamento (= valor pago − itens)
  v_volta  numeric(12,2);   -- quanto da parte do Boatzy voltou ao cliente
  v_f      numeric;
  v_jur_r  numeric(12,2);
  v_cup_r  numeric(12,2);
  v_dpix_r numeric(12,2);
  v_com_r  numeric(12,2);
  v_linhas jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO r FROM reembolso WHERE id = p_reembolso;
  IF NOT FOUND OR r.status <> 'concluido' OR r.valor_cliente <= 0 THEN RETURN NULL; END IF;

  v_ref := 'reembolso:' || r.id;
  SELECT id INTO v_lote FROM lancamento_lote WHERE origem_ref = v_ref;
  IF FOUND THEN RETURN v_lote; END IF;

  -- Sem recebimento lançado ainda (ex.: cartão da Pagar.me antes da liquidação): espera.
  SELECT * INTO v_rec FROM lancamento_lote
   WHERE pedido_id = r.pedido_id AND tipo = 'recebimento'
   ORDER BY criado_em LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT * INTO pe FROM pedido WHERE id = r.pedido_id;

  -- Valores efetivamente lançados no recebimento (o próprio lote é a fonte).
  SELECT
    COALESCE(sum(valor) FILTER (WHERE conta_codigo = '2.1.01' AND natureza = 'C'), 0),
    COALESCE(sum(valor) FILTER (WHERE conta_codigo = '4.1.01' AND natureza = 'C'), 0),
    COALESCE(sum(valor) FILTER (WHERE conta_codigo = '4.1.02' AND natureza = 'C'), 0),
    COALESCE(sum(valor) FILTER (WHERE conta_codigo = '3.1.02' AND natureza = 'D'), 0),
    COALESCE(sum(valor) FILTER (WHERE conta_codigo = '3.1.05' AND natureza = 'D'), 0),
    max(conta_codigo) FILTER (WHERE conta_codigo IN ('1.1.01', '1.1.03') AND natureza = 'D')
  INTO v_itens, v_com, v_jur, v_cup, v_dpix, v_caixa_conta
  FROM lancamento_financeiro WHERE lote_id = v_rec.id;

  IF r.gestor_mantido > v_itens THEN
    RAISE EXCEPTION 'estorno_incoerente: gestor mantém % mas o recebimento lançou % de itens', r.gestor_mantido, v_itens;
  END IF;

  v_boatzy := v_com + v_jur - v_cup - v_dpix;
  v_volta  := r.valor_cliente - (v_itens - r.gestor_mantido);
  IF v_volta < 0 OR v_volta > v_boatzy THEN
    RAISE EXCEPTION 'estorno_incoerente: parte do Boatzy a devolver % fora de 0..%', v_volta, v_boatzy;
  END IF;

  -- Cada componente da parte do Boatzy volta na mesma proporção; a comissão fecha o arredondamento.
  v_f      := CASE WHEN v_boatzy > 0 THEN v_volta / v_boatzy ELSE 0 END;
  v_jur_r  := round(v_jur  * v_f, 2);
  v_cup_r  := round(v_cup  * v_f, 2);
  v_dpix_r := round(v_dpix * v_f, 2);
  v_com_r  := v_volta - v_jur_r + v_cup_r + v_dpix_r;

  v_linhas := jsonb_build_array(
    jsonb_build_object('conta', '2.1.01', 'natureza', 'D', 'valor', v_itens - r.gestor_mantido),
    jsonb_build_object('conta', '4.1.01', 'natureza', CASE WHEN v_com_r >= 0 THEN 'D' ELSE 'C' END, 'valor', abs(v_com_r)),
    jsonb_build_object('conta', '4.1.02', 'natureza', 'D', 'valor', v_jur_r),
    jsonb_build_object('conta', '3.1.02', 'natureza', 'C', 'valor', v_cup_r),
    jsonb_build_object('conta', '3.1.05', 'natureza', 'C', 'valor', v_dpix_r),
    jsonb_build_object('conta', COALESCE(v_caixa_conta, '1.1.01'), 'natureza', 'C', 'valor', r.valor_cliente)
  );

  RETURN registrar_lancamentos(
    v_ref, 'estorno',
    'Reembolso #' || r.numero || ' — cancelamento, pedido #' || pe.numero,
    pe.id, r.pagamento_id, NULL, pe.gestor_id,
    v_rec.data_competencia,
    (COALESCE(r.concluido_em, now()) AT TIME ZONE 'America/Sao_Paulo')::date,
    r.concluido_por, v_rec.id,
    v_linhas
  );
END;
$$;

-- ------------------------------------------------------------
-- 3. Comissão de parceiro proporcional ao que o Boatzy reteve
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.aplicar_reembolso_comissao_parceiro(p_reembolso uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r      public.reembolso%ROWTYPE;
  c      public.comissao_parceiro%ROWTYPE;
  v_net  numeric(12,2);
  v_prop numeric(9,6);
  v_base numeric(12,2);
  v_val  numeric(12,2);
BEGIN
  SELECT * INTO r FROM reembolso WHERE id = p_reembolso;
  IF NOT FOUND OR r.status <> 'concluido' OR r.item <> 'reserva' THEN RETURN false; END IF;

  SELECT * INTO c FROM comissao_parceiro WHERE pedido_id = r.pedido_id FOR UPDATE;
  IF NOT FOUND OR c.reembolso_id IS NOT NULL THEN RETURN false; END IF;
  -- Já paga ao parceiro: não mexe (o admin decide se recupera).
  IF EXISTS (SELECT 1 FROM parceiro_pagamento_item WHERE comissao_id = c.id AND NOT cancelado) THEN RETURN false; END IF;

  v_net  := r.valor_pago - r.valor_itens;
  v_prop := CASE WHEN v_net > 0 THEN LEAST(1, GREATEST(0, r.boatzy_mantido / v_net)) ELSE 0 END;
  v_base := round(c.comissao_boatzy * v_prop, 2);
  v_val  := CASE WHEN c.valor IS NULL THEN NULL ELSE round(c.valor * v_prop, 2) END;

  UPDATE comissao_parceiro
     SET reembolso_id = r.id,
         proporcao_retida = v_prop,
         valor_integral = c.valor,
         comissao_boatzy_integral = c.comissao_boatzy,
         comissao_boatzy = v_base,
         valor = v_val,
         acima_da_comissao = (c.bloqueada_motivo IS NULL AND v_val IS NOT NULL AND v_val > v_base)
   WHERE id = c.id;
  RETURN true;
END;
$$;

-- ------------------------------------------------------------
-- 4. Gatilho: reembolso concluído → estorno contábil + comissão do parceiro.
--    Erros viram aviso no log (o reembolso conclui de qualquer jeito); o job refaz.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reembolso_concluido_efeitos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status <> 'concluido' OR (TG_OP = 'UPDATE' AND OLD.status = 'concluido') THEN RETURN NULL; END IF;
  BEGIN
    PERFORM lancar_estorno_reembolso(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'reembolso %: estorno contábil não lançado (%)', NEW.id, SQLERRM;
  END;
  BEGIN
    PERFORM aplicar_reembolso_comissao_parceiro(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'reembolso %: comissão do parceiro não ajustada (%)', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS reembolso_concluido_efeitos ON public.reembolso;
CREATE TRIGGER reembolso_concluido_efeitos
  AFTER INSERT OR UPDATE OF status ON public.reembolso
  FOR EACH ROW EXECUTE FUNCTION public.reembolso_concluido_efeitos();

-- ------------------------------------------------------------
-- 5. Refaz o que faltou (job de pagamentos, conciliação e esta migration).
--    Devolve quantos estornos foram lançados + comissões ajustadas.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.processar_efeitos_reembolsos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r     record;
  v_n   integer := 0;
BEGIN
  FOR r IN
    SELECT rb.id FROM reembolso rb
     WHERE rb.status = 'concluido' AND rb.valor_cliente > 0
       AND EXISTS (SELECT 1 FROM lancamento_lote l WHERE l.pedido_id = rb.pedido_id AND l.tipo = 'recebimento')
       AND NOT EXISTS (SELECT 1 FROM lancamento_lote l WHERE l.origem_ref = 'reembolso:' || rb.id)
     ORDER BY rb.concluido_em
  LOOP
    BEGIN
      IF lancar_estorno_reembolso(r.id) IS NOT NULL THEN v_n := v_n + 1; END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'reembolso %: estorno contábil não lançado (%)', r.id, SQLERRM;
    END;
  END LOOP;

  FOR r IN
    SELECT rb.id FROM reembolso rb
      JOIN comissao_parceiro c ON c.pedido_id = rb.pedido_id
     WHERE rb.status = 'concluido' AND rb.item = 'reserva' AND c.reembolso_id IS NULL
  LOOP
    BEGIN
      IF aplicar_reembolso_comissao_parceiro(r.id) THEN v_n := v_n + 1; END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'reembolso %: comissão do parceiro não ajustada (%)', r.id, SQLERRM;
    END;
  END LOOP;

  RETURN v_n;
END;
$$;

-- ------------------------------------------------------------
-- 6. View do repasse (recriada): parte do gestor no cancelamento com reembolso
--    Colunas novas no fim: reembolso_id, reembolso_status, reembolso_valor_cliente, gestor_mantido.
--    `liquidado` também vale quando o recebimento já foi lançado (o estorno parcial tira o
--    pagamento de `recebido`, mas o dinheiro entrou).
-- ------------------------------------------------------------
DROP VIEW IF EXISTS public.comissao_parceiro_situacao;
DROP VIEW IF EXISTS public.pedido_repasse_situacao;

CREATE VIEW public.pedido_repasse_situacao
WITH (security_invoker = on) AS
WITH cfg AS (
  SELECT horas_repasse_apos_passeio AS horas FROM public.financeiro_config LIMIT 1
),
pag AS (
  SELECT DISTINCT ON (p.pedido_id)
    p.pedido_id,
    p.id               AS pagamento_id,
    p.status           AS pagamento_status,
    p.forma_pagamento,
    p.recebido_em,
    p.credito_previsto_em,
    p.valor            AS pagamento_valor,
    p.valor_liquido,
    p.valor_tarifa,
    ((p.status = 'recebido' AND (
       p.numero_parcelas = 1
       OR (SELECT count(*) FROM public.pagamento_parcela pp
            WHERE pp.pagamento_id = p.id AND pp.status = 'recebido') >= p.numero_parcelas
    ))
    OR EXISTS (SELECT 1 FROM public.lancamento_lote ll WHERE ll.pagamento_id = p.id AND ll.tipo = 'recebimento')
    ) AS liquidado
  FROM public.pagamento p
  WHERE p.status IN ('confirmado', 'recebido', 'estornado_parcial', 'estornado', 'em_disputa')
  ORDER BY p.pedido_id, (p.status = 'recebido') DESC, p.criado_em DESC
),
rb AS (
  SELECT DISTINCT ON (x.pedido_id) x.pedido_id, x.id, x.status, x.valor_cliente, x.gestor_mantido
    FROM public.reembolso x
   WHERE x.status <> 'cancelado'
   ORDER BY x.pedido_id, x.solicitado_em DESC
),
base AS (
  SELECT
    pe.id AS pedido_id, pe.numero, pe.tipo, pe.gestor_id, pe.cliente_id,
    pe.status AS pedido_status, pe.pago_em,
    pe.valor_itens, pe.valor_comissao, pe.valor_desconto, pe.valor_total,
    r.id AS reserva_id, r.status AS reserva_status, r.data_reserva,
    COALESCE(r.data_fim_reserva, r.data_reserva) AS fim_passeio,
    pag.pagamento_id, pag.pagamento_status, pag.forma_pagamento, pag.recebido_em, pag.credito_previsto_em,
    pag.pagamento_valor, pag.valor_liquido, pag.valor_tarifa, pag.liquidado,
    ri.repasse_id, rep.numero AS repasse_numero, rep.pago_em AS repasse_pago_em,
    rb.id AS reembolso_id, rb.status AS reembolso_status, rb.valor_cliente AS reembolso_valor_cliente,
    rb.gestor_mantido,
    cfg.horas
  FROM public.pedido pe
  JOIN pag ON pag.pedido_id = pe.id
  CROSS JOIN cfg
  LEFT JOIN public.pedido_avulso pa ON pa.pedido_id = pe.id
  LEFT JOIN public.reserva r ON r.id = COALESCE(pe.reserva_id, pa.reserva_id)
  LEFT JOIN public.repasse_item ri ON ri.pedido_id = pe.id AND NOT ri.cancelado
  LEFT JOIN public.repasse rep ON rep.id = ri.repasse_id
  LEFT JOIN rb ON rb.pedido_id = pe.id
  WHERE pe.status IN ('pago', 'reembolsado_parcial', 'em_disputa', 'reembolsado')
)
SELECT
  b.pedido_id, b.numero, b.tipo, b.gestor_id, b.cliente_id, b.pedido_status, b.pago_em,
  b.valor_itens, b.valor_comissao, b.valor_desconto, b.valor_total,
  b.reserva_id, b.reserva_status, b.data_reserva, b.fim_passeio,
  b.pagamento_id, b.pagamento_status, b.forma_pagamento, b.recebido_em, b.credito_previsto_em,
  b.pagamento_valor, b.valor_liquido, b.valor_tarifa, b.liquidado,
  b.repasse_id, b.repasse_numero, b.repasse_pago_em,
  -- Cancelamento com reembolso: o gestor recebe a parte dele (D17); sem reembolso, o valor dos itens.
  CASE WHEN b.reembolso_id IS NOT NULL THEN b.gestor_mantido ELSE b.valor_itens END AS valor_repassar,
  -- 00:00 do dia seguinte ao fim do passeio (Brasília) + prazo configurado
  CASE WHEN b.fim_passeio IS NULL THEN NULL
       ELSE ((b.fim_passeio + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') + make_interval(hours => b.horas)
  END AS liberado_em,
  CASE
    WHEN b.repasse_id IS NOT NULL                                            THEN 'repassado'
    -- Cancelamento com reembolso (C3)
    WHEN b.reembolso_id IS NOT NULL AND b.pedido_status = 'em_disputa'       THEN 'retido'
    WHEN b.reembolso_id IS NOT NULL AND b.reembolso_status <> 'concluido'    THEN 'retido'
    WHEN b.reembolso_id IS NOT NULL AND b.gestor_mantido = 0                 THEN 'reembolsado'
    WHEN b.reembolso_id IS NOT NULL AND b.pedido_status = 'reembolsado'      THEN 'retido'
    -- Sem reembolso de cancelamento (regra de sempre)
    WHEN b.reembolso_id IS NULL AND b.pedido_status = 'reembolsado'          THEN 'reembolsado'
    WHEN b.reembolso_id IS NULL AND (b.pedido_status <> 'pago'
      OR b.reserva_status IN ('cancelada', 'recusada', 'expirada'))          THEN 'retido'
    WHEN NOT b.liquidado                                                     THEN 'aguardando_recebimento'
    WHEN b.fim_passeio IS NULL
      OR now() < ((b.fim_passeio + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') THEN 'aguardando_passeio'
    WHEN now() < ((b.fim_passeio + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') + make_interval(hours => b.horas)
                                                                             THEN 'aguardando_prazo'
    ELSE 'a_repassar'
  END AS situacao,
  b.reembolso_id, b.reembolso_status, b.reembolso_valor_cliente, b.gestor_mantido
FROM base b;

REVOKE ALL ON public.pedido_repasse_situacao FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pedido_repasse_situacao TO service_role;

-- ------------------------------------------------------------
-- 7. View da comissão de parceiro (recriada): cancelamento com reembolso
--    Colunas novas no fim: reembolso_id, proporcao_retida, valor_integral.
-- ------------------------------------------------------------
CREATE VIEW public.comissao_parceiro_situacao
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
    -- Cancelamento com reembolso concluído (C3): proporcional ao que o Boatzy reteve
    WHEN cp.reembolso_id IS NOT NULL AND cp.valor IS NOT NULL AND cp.valor <= 0 THEN 'cancelada'
    WHEN cp.reembolso_id IS NOT NULL AND pe.status NOT IN ('pago', 'reembolsado_parcial') THEN 'retida'
    WHEN cp.reembolso_id IS NULL
     AND (pe.status <> 'pago' OR r.status IN ('cancelada', 'recusada', 'expirada')) THEN 'retida'
    WHEN s.pedido_id IS NULL                                             THEN 'retida'
    WHEN cp.valor IS NULL OR cp.valor <= 0                               THEN 'sem_regra'
    WHEN NOT s.liquidado                                                 THEN 'aguardando_recebimento'
    WHEN s.liberado_em IS NULL OR now() < s.liberado_em                  THEN 'aguardando_liberacao'
    ELSE 'a_pagar'
  END AS situacao,
  cp.reembolso_id, cp.proporcao_retida, cp.valor_integral
FROM public.comissao_parceiro cp
JOIN public.parceiro pa ON pa.id = cp.parceiro_id
JOIN public.pedido   pe ON pe.id = cp.pedido_id
JOIN public.reserva  r  ON r.id  = cp.reserva_id
LEFT JOIN public.pedido_repasse_situacao s ON s.pedido_id = cp.pedido_id
LEFT JOIN public.parceiro_pagamento_item ppi ON ppi.comissao_id = cp.id AND NOT ppi.cancelado;

REVOKE ALL ON public.comissao_parceiro_situacao FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.comissao_parceiro_situacao TO service_role;

-- ------------------------------------------------------------
-- 8. Sincronização das comissões (igual a 20261210 §6, com o cancelamento):
--    · cria também para pedido `reembolsado_parcial` com reembolso concluído;
--    · desconto Pix lido também de pagamento já estornado;
--    · "sem regra" que ganha regra: a fixa também é proporcional;
--    · no fim, aplica a proporção às comissões de reembolsos concluídos.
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
  v_rb record;
BEGIN
  SELECT parceiro_comissao_padrao_tipo, parceiro_comissao_padrao_valor
    INTO v_pad_tipo, v_pad_valor
    FROM financeiro_config WHERE singleton LIMIT 1;

  WITH candidatos AS (
    SELECT
      pe.id AS pedido_id, r.id AS reserva_id, pa.id AS parceiro_id,
      GREATEST(0, pe.valor_comissao - pe.valor_desconto - COALESCE((
        SELECT max(pg.valor_desconto_pix) FROM pagamento pg
         WHERE pg.pedido_id = pe.id AND pg.status IN ('confirmado', 'recebido', 'estornado_parcial', 'estornado')
      ), 0)) AS base,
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
   WHERE pe.tipo = 'reserva' AND r.parceiro_id IS NOT NULL
     AND (pe.status = 'pago'
          OR (pe.status = 'reembolsado_parcial'
              AND EXISTS (SELECT 1 FROM reembolso rb WHERE rb.pedido_id = pe.id AND rb.status = 'concluido')))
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
  -- Só enquanto não foram pagas. Cancelada com reembolso: a fixa também vale a proporção retida
  -- (a percentual já parte da base proporcional).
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
               THEN round(COALESCE(pa.comissao_valor, v_pad_valor) * COALESCE(c.proporcao_retida, 1), 2)
             ELSE round(c.comissao_boatzy * COALESCE(pa.comissao_valor, v_pad_valor) / 100, 2) END AS v
        FROM comissao_parceiro c
        JOIN parceiro pa ON pa.id = c.parceiro_id
       WHERE c.valor IS NULL AND c.bloqueada_motivo IS NULL
         AND NOT EXISTS (SELECT 1 FROM parceiro_pagamento_item i WHERE i.comissao_id = c.id AND NOT i.cancelado)
    ) x
   WHERE cp.id = x.id AND x.v IS NOT NULL;

  -- Reembolsos concluídos cuja comissão nasceu agora (ou antes do gatilho): aplica a proporção.
  FOR v_rb IN
    SELECT rb.id FROM reembolso rb
      JOIN comissao_parceiro c ON c.pedido_id = rb.pedido_id
     WHERE rb.status = 'concluido' AND rb.item = 'reserva' AND c.reembolso_id IS NULL
  LOOP
    PERFORM aplicar_reembolso_comissao_parceiro(v_rb.id);
  END LOOP;

  RETURN COALESCE(v_criadas, 0);
END;
$$;

-- ------------------------------------------------------------
-- 9. Demonstrativo por gestor: coluna `reembolsado` (devolvido aos clientes) e estornos
--    descontados de devido, comissão e descontos. Muda o retorno → recria.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.demonstrativo_gestores(date, date, text);

CREATE FUNCTION public.demonstrativo_gestores(p_de date, p_ate date, p_base text DEFAULT 'competencia')
RETURNS TABLE (
  gestor_id uuid, pedidos bigint, bruto numeric, tarifa numeric, desconto numeric,
  comissao numeric, devido numeric, repassado numeric, reembolsado numeric
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT lt.gestor_id,
         count(DISTINCT lt.pedido_id) FILTER (WHERE lt.tipo = 'recebimento'),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.natureza = 'D' AND l.conta_codigo IN ('1.1.01', '3.1.01', '1.1.03', '3.1.03')), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo IN ('3.1.01', '3.1.03')), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo IN ('3.1.02', '3.1.05')), 0)
         - COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'estorno' AND lt.pagamento_id IS NOT NULL AND l.conta_codigo IN ('3.1.02', '3.1.05') AND l.natureza = 'C'), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo = '4.1.01'), 0)
         - COALESCE(sum(CASE WHEN l.natureza = 'D' THEN l.valor ELSE -l.valor END)
             FILTER (WHERE lt.tipo = 'estorno' AND lt.pagamento_id IS NOT NULL AND l.conta_codigo = '4.1.01'), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo = '2.1.01' AND l.natureza = 'C'), 0)
         - COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'estorno' AND lt.pagamento_id IS NOT NULL AND l.conta_codigo = '2.1.01' AND l.natureza = 'D'), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.repasse_id IS NOT NULL AND l.conta_codigo = '2.1.01' AND l.natureza = 'D'), 0)
         - COALESCE(sum(l.valor) FILTER (WHERE lt.repasse_id IS NOT NULL AND l.conta_codigo = '2.1.01' AND l.natureza = 'C'), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'estorno' AND lt.pagamento_id IS NOT NULL AND l.conta_codigo IN ('1.1.01', '1.1.03') AND l.natureza = 'C'), 0)
    FROM lancamento_lote lt
    JOIN lancamento_financeiro l ON l.lote_id = lt.id
   WHERE lt.gestor_id IS NOT NULL
     AND (CASE WHEN p_base = 'caixa' THEN lt.data_caixa ELSE lt.data_competencia END) BETWEEN p_de AND p_ate
   GROUP BY lt.gestor_id;
$$;

-- ------------------------------------------------------------
-- 10. Permissões: só o servidor (service role) chama.
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION public.lancar_estorno_reembolso(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.aplicar_reembolso_comissao_parceiro(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.processar_efeitos_reembolsos() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reembolso_concluido_efeitos() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sincronizar_comissoes_parceiro() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demonstrativo_gestores(date, date, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lancar_estorno_reembolso(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.aplicar_reembolso_comissao_parceiro(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.processar_efeitos_reembolsos() TO service_role;
GRANT EXECUTE ON FUNCTION public.sincronizar_comissoes_parceiro() TO service_role;
GRANT EXECUTE ON FUNCTION public.demonstrativo_gestores(date, date, text) TO service_role;

-- ------------------------------------------------------------
-- 11. Reembolsos concluídos antes desta migration (modo teste).
-- ------------------------------------------------------------
SELECT public.processar_efeitos_reembolsos();

COMMIT;

NOTIFY pgrst, 'reload schema';
