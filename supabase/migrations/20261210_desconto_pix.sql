-- ============================================================
-- Desconto global no Pix (10/12/2026) — PRD §6.6, SPEC §124.
--
-- O admin define um % de desconto para pagamentos por Pix (Financeiro →
-- Configurações). Vale só para o pedido da RESERVA — na cobrança avulsa o
-- próprio gestor decide se dá desconto (ajuste do total).
--
-- Regras (decisões de 10/12/2026):
--   · O desconto é pago pelo Boatzy: sai da comissão, como o cupom (D7). O gestor
--     recebe sempre `valor_itens`; repasse não muda.
--   · Base = total do pedido já com cupom; limitado ao que sobra da comissão
--     (comissão − cupom) e sem deixar a cobrança abaixo de R$ 5,00.
--   · O pedido continua com o preço normal (= cartão à vista). O desconto é
--     congelado na tentativa de pagamento Pix, como os juros do cartão:
--       pagamento.valor = pedido.valor_total − valor_desconto_pix + valor_juros
--   · Contabilidade: D 3.1.05 Desconto Pix concedido.
--   · Comissão de parceiros: base = comissão − cupom − desconto Pix pago.
--
-- Sem tabela nova (GRANTs inalterados). Idempotente.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Forma de pagamento — % de desconto (só Pix)
-- ------------------------------------------------------------
ALTER TABLE public.forma_pagamento
  ADD COLUMN IF NOT EXISTS desconto_percentual numeric(5,2) NOT NULL DEFAULT 0;

ALTER TABLE public.forma_pagamento DROP CONSTRAINT IF EXISTS forma_pagamento_desconto_valido;
ALTER TABLE public.forma_pagamento
  ADD CONSTRAINT forma_pagamento_desconto_valido CHECK (
    desconto_percentual >= 0 AND desconto_percentual <= 30
    AND (desconto_percentual = 0 OR codigo = 'pix')
  );

COMMENT ON COLUMN public.forma_pagamento.desconto_percentual IS
  'Desconto (%) para quem paga com esta forma — só Pix; 0 = desligado. Vale no pedido da reserva (SPEC §124).';

-- ------------------------------------------------------------
-- 2. Pagamento — desconto Pix congelado na tentativa
-- ------------------------------------------------------------
ALTER TABLE public.pagamento
  ADD COLUMN IF NOT EXISTS desconto_pix_percentual numeric(5,2)  NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_desconto_pix      numeric(12,2) NOT NULL DEFAULT 0;

ALTER TABLE public.pagamento DROP CONSTRAINT IF EXISTS pagamento_desconto_pix_valido;
ALTER TABLE public.pagamento
  ADD CONSTRAINT pagamento_desconto_pix_valido CHECK (
    valor_desconto_pix >= 0 AND desconto_pix_percentual >= 0 AND desconto_pix_percentual <= 30
    AND ((valor_desconto_pix = 0 AND desconto_pix_percentual = 0) OR forma_pagamento = 'pix')
  );

COMMENT ON COLUMN public.pagamento.valor_desconto_pix IS
  'Desconto Pix pago pelo Boatzy (valor = pedido.valor_total − valor_desconto_pix + valor_juros) — SPEC §124.';
COMMENT ON COLUMN public.pagamento.desconto_pix_percentual IS
  'Percentual configurado quando o Pix foi gerado (snapshot) — SPEC §124.';

-- ------------------------------------------------------------
-- 3. Plano de contas
-- ------------------------------------------------------------
INSERT INTO public.conta_contabil (codigo, nome, grupo) VALUES
  ('3.1.05', 'Desconto Pix concedido', 'despesa')
ON CONFLICT (codigo) DO NOTHING;

-- ------------------------------------------------------------
-- 4. Recebimento: igual a 20261125_pagarme_cartao.sql + o desconto Pix.
--    D caixa líquido · D tarifa · D 3.1.02 cupom · D 3.1.05 desconto Pix
--    C 2.1.01 valor_itens · C 4.1.01 comissão · C 4.1.02 juros
--    Σ D = valor + cupom + desconto Pix = itens + comissão + juros = Σ C
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lancar_recebimento_pagamento(p_pagamento uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET timezone = 'America/Sao_Paulo'
SET search_path = public
AS $$
DECLARE
  p        public.pagamento%ROWTYPE;
  pe       public.pedido%ROWTYPE;
  v_ref    text := 'pagamento:' || p_pagamento || ':recebimento';
  v_fim    date;
  v_caixa  date;
  v_lote   uuid;
  v_conta_caixa  text;
  v_conta_tarifa text;
  v_linhas jsonb;
BEGIN
  SELECT * INTO p FROM pagamento WHERE id = p_pagamento;
  IF NOT FOUND OR p.status <> 'recebido' OR p.valor_liquido IS NULL THEN RETURN NULL; END IF;
  IF p.numero_parcelas > 1 AND (
       SELECT count(*) FROM pagamento_parcela pp WHERE pp.pagamento_id = p.id AND pp.status = 'recebido'
     ) < p.numero_parcelas THEN
    RETURN NULL;
  END IF;

  SELECT * INTO pe FROM pedido WHERE id = p.pedido_id;
  IF NOT FOUND OR pe.status NOT IN ('pago', 'reembolsado_parcial', 'em_disputa', 'reembolsado') THEN RETURN NULL; END IF;

  SELECT id INTO v_lote FROM lancamento_lote WHERE origem_ref = v_ref;
  IF FOUND THEN RETURN v_lote; END IF;

  IF EXISTS (SELECT 1 FROM lancamento_lote WHERE pedido_id = pe.id AND tipo = 'recebimento') THEN
    RAISE EXCEPTION 'pedido_ja_lancado: o pedido % já tem recebimento lançado por outro pagamento', pe.numero;
  END IF;

  IF p.gateway = 'pagarme' THEN
    v_conta_caixa := '1.1.03'; v_conta_tarifa := '3.1.03';
  ELSE
    v_conta_caixa := '1.1.01'; v_conta_tarifa := '3.1.01';
  END IF;

  v_caixa := (COALESCE(p.recebido_em, now()) AT TIME ZONE 'America/Sao_Paulo')::date;
  SELECT COALESCE(r.data_fim_reserva, r.data_reserva) INTO v_fim
    FROM reserva r
    LEFT JOIN pedido_avulso pa ON pa.pedido_id = pe.id
   WHERE r.id = COALESCE(pe.reserva_id, pa.reserva_id);

  v_linhas := jsonb_build_array(
    jsonb_build_object('conta', v_conta_caixa,  'natureza', 'D', 'valor', p.valor_liquido),
    jsonb_build_object('conta', v_conta_tarifa, 'natureza', 'D', 'valor', p.valor - p.valor_liquido),
    jsonb_build_object('conta', '3.1.02',       'natureza', 'D', 'valor', pe.valor_desconto),
    jsonb_build_object('conta', '2.1.01',       'natureza', 'C', 'valor', pe.valor_itens),
    jsonb_build_object('conta', '4.1.01',       'natureza', 'C', 'valor', pe.valor_comissao)
  );
  IF p.valor_desconto_pix > 0 THEN
    v_linhas := v_linhas || jsonb_build_array(jsonb_build_object('conta', '3.1.05', 'natureza', 'D', 'valor', p.valor_desconto_pix));
  END IF;
  IF p.valor_juros > 0 THEN
    v_linhas := v_linhas || jsonb_build_array(jsonb_build_object('conta', '4.1.02', 'natureza', 'C', 'valor', p.valor_juros));
  END IF;

  RETURN registrar_lancamentos(
    v_ref, 'recebimento', 'Pagamento recebido — pedido #' || pe.numero,
    pe.id, p.id, NULL, pe.gestor_id, COALESCE(v_fim, v_caixa), v_caixa, NULL, NULL,
    v_linhas
  );
END;
$$;

REVOKE ALL ON FUNCTION public.lancar_recebimento_pagamento(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lancar_recebimento_pagamento(uuid) TO service_role;

-- ------------------------------------------------------------
-- 5. Demonstrativo por gestor: "desconto" passa a somar cupom (3.1.02) + desconto Pix (3.1.05).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.demonstrativo_gestores(p_de date, p_ate date, p_base text DEFAULT 'competencia')
RETURNS TABLE (
  gestor_id uuid, pedidos bigint, bruto numeric, tarifa numeric, desconto numeric,
  comissao numeric, devido numeric, repassado numeric
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT lt.gestor_id,
         count(DISTINCT lt.pedido_id) FILTER (WHERE lt.tipo = 'recebimento'),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.natureza = 'D' AND l.conta_codigo IN ('1.1.01', '3.1.01', '1.1.03', '3.1.03')), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo IN ('3.1.01', '3.1.03')), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo IN ('3.1.02', '3.1.05')), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo = '4.1.01'), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.tipo = 'recebimento' AND l.conta_codigo = '2.1.01' AND l.natureza = 'C'), 0),
         COALESCE(sum(l.valor) FILTER (WHERE lt.repasse_id IS NOT NULL AND l.conta_codigo = '2.1.01' AND l.natureza = 'D'), 0)
         - COALESCE(sum(l.valor) FILTER (WHERE lt.repasse_id IS NOT NULL AND l.conta_codigo = '2.1.01' AND l.natureza = 'C'), 0)
    FROM lancamento_lote lt
    JOIN lancamento_financeiro l ON l.lote_id = lt.id
   WHERE lt.gestor_id IS NOT NULL
     AND (CASE WHEN p_base = 'caixa' THEN lt.data_caixa ELSE lt.data_competencia END) BETWEEN p_de AND p_ate
   GROUP BY lt.gestor_id;
$$;

REVOKE ALL ON FUNCTION public.demonstrativo_gestores(date, date, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.demonstrativo_gestores(date, date, text) TO service_role;

-- ------------------------------------------------------------
-- 6. Comissão de parceiros: base = comissão − cupom − desconto Pix do pagamento confirmado.
--    Igual a 20261209_comissao_parceiro.sql §5, mudando só a base.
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
      GREATEST(0, pe.valor_comissao - pe.valor_desconto - COALESCE((
        SELECT max(pg.valor_desconto_pix) FROM pagamento pg
         WHERE pg.pedido_id = pe.id AND pg.status IN ('confirmado', 'recebido')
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

REVOKE ALL ON FUNCTION public.sincronizar_comissoes_parceiro() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sincronizar_comissoes_parceiro() TO service_role;
