-- ============================================================
-- Cancelamento com reembolso — Fase C4: gestor, equipe, suporte, clima e "cliente não compareceu"
-- (17/12/2026). Plano: docs/planejamento-cancelamento.md (Fase C) · PRD §6.18 · SPEC §130.
-- Decisões: D24 (todo mundo pode cancelar), D25 ("cliente não compareceu" só como registro, no
-- painel, gestor e equipe), D26 (gestor cancela → cliente recebe 100%; multa depois), D27 (reserva
-- paga sem política congelada → só pelo suporte).
--
--   1. `reserva`: nome de quem cancelou (congelado), membro da equipe, "em nome de" (suporte) e o
--      registro do não comparecimento (quando, quem, observação).
--   2. `reembolso.regra` + 'manual' (percentual do passeio definido pelo suporte).
--   3. `cancelar_reserva_com_reembolso` ganha `p_quem jsonb` (nome, membro_id, em_nome_de) e recusa
--      pedido já repassado ao gestor (`pedido_repassado`).
--   4. Avisos do sino no cancelamento ramificam por `cancelada_por` (cliente, gestor, equipe,
--      suporte, clima). O cliente recebe `dados.por` para o site montar o texto no idioma.
--
-- Depende de 20261026b (notificações), 20261104 (repasses), 20261209b (equipe) e 20261219.
-- Idempotente. Só colunas novas em tabelas existentes: sem GRANT de tabela.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Reserva: quem cancelou e não comparecimento
-- ------------------------------------------------------------
ALTER TABLE public.reserva
  ADD COLUMN IF NOT EXISTS cancelada_por_nome        text,
  ADD COLUMN IF NOT EXISTS cancelada_por_membro_id   uuid REFERENCES public.equipe_membro(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cancelada_em_nome_de      text,
  ADD COLUMN IF NOT EXISTS nao_compareceu_em         timestamptz,
  ADD COLUMN IF NOT EXISTS nao_compareceu_por        uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS nao_compareceu_membro_id  uuid REFERENCES public.equipe_membro(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS nao_compareceu_por_nome   text,
  ADD COLUMN IF NOT EXISTS nao_compareceu_obs        text;

ALTER TABLE public.reserva DROP CONSTRAINT IF EXISTS reserva_cancelada_em_nome_de_valido;
ALTER TABLE public.reserva ADD CONSTRAINT reserva_cancelada_em_nome_de_valido CHECK (
  cancelada_em_nome_de IS NULL
  OR (cancelada_em_nome_de IN ('cliente', 'gestor') AND cancelada_por IS NOT DISTINCT FROM 'suporte')
);

ALTER TABLE public.reserva DROP CONSTRAINT IF EXISTS reserva_cancelada_por_nome_tamanho;
ALTER TABLE public.reserva ADD CONSTRAINT reserva_cancelada_por_nome_tamanho CHECK (
  cancelada_por_nome IS NULL OR char_length(cancelada_por_nome) <= 120
);

ALTER TABLE public.reserva DROP CONSTRAINT IF EXISTS reserva_nao_compareceu_coerente;
ALTER TABLE public.reserva ADD CONSTRAINT reserva_nao_compareceu_coerente CHECK (
  nao_compareceu_em IS NOT NULL
  OR (nao_compareceu_por IS NULL AND nao_compareceu_membro_id IS NULL
      AND nao_compareceu_por_nome IS NULL AND nao_compareceu_obs IS NULL)
);

ALTER TABLE public.reserva DROP CONSTRAINT IF EXISTS reserva_nao_compareceu_textos;
ALTER TABLE public.reserva ADD CONSTRAINT reserva_nao_compareceu_textos CHECK (
  (nao_compareceu_obs IS NULL OR char_length(nao_compareceu_obs) <= 500)
  AND (nao_compareceu_por_nome IS NULL OR char_length(nao_compareceu_por_nome) <= 120)
);

COMMENT ON COLUMN public.reserva.cancelada_por_nome IS
  'Nome de quem cancelou (gestor, membro da equipe ou admin), congelado no cancelamento (SPEC §130).';
COMMENT ON COLUMN public.reserva.cancelada_em_nome_de IS
  'Suporte cancelou a pedido de quem: cliente (política ou percentual do suporte) | gestor (100%) (SPEC §130).';
COMMENT ON COLUMN public.reserva.nao_compareceu_em IS
  'D25: o gestor/equipe registrou que o cliente não compareceu (30 min após a saída). Só registro: não mexe em valores (SPEC §130).';

-- ------------------------------------------------------------
-- 2. Reembolso: percentual definido pelo suporte
-- ------------------------------------------------------------
ALTER TABLE public.reembolso DROP CONSTRAINT IF EXISTS reembolso_regra_valida;
ALTER TABLE public.reembolso ADD CONSTRAINT reembolso_regra_valida
  CHECK (regra IN ('arrependimento', 'faixa', 'integral', 'manual'));

-- ------------------------------------------------------------
-- 3. Cancelar a reserva e gravar os reembolsos numa só transação (C1 + quem cancelou)
--    p_quem: { nome, membro_id, em_nome_de } — todos opcionais.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.cancelar_reserva_com_reembolso(uuid, text, text, uuid, text, jsonb);

CREATE OR REPLACE FUNCTION public.cancelar_reserva_com_reembolso(
  p_reserva uuid,
  p_status_esperado text,
  p_cancelada_por text,
  p_usuario uuid,
  p_motivo text,
  p_reembolsos jsonb,
  p_quem jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reserva public.reserva%ROWTYPE;
  v_item    jsonb;
  v_pedido  public.pedido%ROWTYPE;
  v_valor   numeric(12,2);
  v_id      uuid;
  v_ids     uuid[] := '{}';
  v_quem    jsonb := coalesce(p_quem, '{}'::jsonb);
BEGIN
  SELECT * INTO v_reserva FROM public.reserva WHERE id = p_reserva FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'reserva_nao_encontrada'; END IF;
  IF v_reserva.status::text <> p_status_esperado THEN RAISE EXCEPTION 'reserva_mudou'; END IF;

  UPDATE public.reserva
     SET status = 'cancelada',
         cancelada_em = now(),
         cancelada_por = p_cancelada_por,
         cancelada_por_usuario = p_usuario,
         cancelamento_motivo = NULLIF(btrim(coalesce(p_motivo, '')), ''),
         cancelada_por_nome = NULLIF(left(btrim(coalesce(v_quem->>'nome', '')), 120), ''),
         cancelada_por_membro_id = NULLIF(v_quem->>'membro_id', '')::uuid,
         cancelada_em_nome_de = CASE WHEN p_cancelada_por = 'suporte'
                                     THEN NULLIF(v_quem->>'em_nome_de', '') END
   WHERE id = p_reserva;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_reembolsos, '[]'::jsonb)) LOOP
    SELECT * INTO v_pedido FROM public.pedido WHERE id = (v_item->>'pedido_id')::uuid FOR UPDATE;
    IF NOT FOUND OR v_pedido.status <> 'pago' THEN RAISE EXCEPTION 'pedido_mudou'; END IF;
    -- Repasse já feito ao gestor: o dinheiro saiu; o suporte resolve à parte.
    IF EXISTS (SELECT 1 FROM public.repasse_item ri WHERE ri.pedido_id = v_pedido.id AND NOT ri.cancelado) THEN
      RAISE EXCEPTION 'pedido_repassado';
    END IF;
    v_valor := (v_item->>'valor_cliente')::numeric;

    INSERT INTO public.reembolso (
      reserva_id, pedido_id, pagamento_id, cliente_id, gestor_id, origem, item, regra, percentual,
      valor_pago, valor_itens, valor_cliente, gestor_mantido, boatzy_mantido, calculo,
      status, solicitado_por, concluido_em
    ) VALUES (
      p_reserva, v_pedido.id, NULLIF(v_item->>'pagamento_id', '')::uuid, v_pedido.cliente_id, v_pedido.gestor_id,
      p_cancelada_por, coalesce(v_item->>'item', 'reserva'), v_item->>'regra', (v_item->>'percentual')::numeric,
      (v_item->>'valor_pago')::numeric, (v_item->>'valor_itens')::numeric, v_valor,
      (v_item->>'gestor_mantido')::numeric, (v_item->>'boatzy_mantido')::numeric, coalesce(v_item->'calculo', '{}'::jsonb),
      CASE WHEN v_valor = 0 THEN 'concluido' ELSE 'pendente' END, p_usuario,
      CASE WHEN v_valor = 0 THEN now() ELSE NULL END
    )
    RETURNING id INTO v_id;
    v_ids := v_ids || v_id;
  END LOOP;

  RETURN v_ids;
END;
$$;

REVOKE ALL ON FUNCTION public.cancelar_reserva_com_reembolso(uuid, text, text, uuid, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancelar_reserva_com_reembolso(uuid, text, text, uuid, text, jsonb, jsonb) TO service_role;

-- ------------------------------------------------------------
-- 4. Avisos da reserva (igual a 20261026b, com o cancelamento por quem cancelou)
--    Cliente: `dados.por` = cliente | gestor (inclui a equipe) | suporte | clima.
--    Gestor: avisado quando não foi ele mesmo quem cancelou.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_notificacao_reserva()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item text := public.notificacao_item_nome(NEW.id);
  v_data text := to_char(NEW.data_reserva, 'DD/MM/YYYY');
  v_link text := '/minhas-reservas#reserva-' || NEW.id;
  v_chave text := 'reserva:' || NEW.id || ':' || NEW.status::text;
  v_dados jsonb := jsonb_build_object(
    'item', public.notificacao_item_nome_ou_nulo(NEW.id),
    'data', to_char(NEW.data_reserva, 'YYYY-MM-DD'));
  v_por text;
  v_por_cliente text;
  v_cliente_nome text;
BEGIN
  -- Saiu de "pendente": a solicitação foi respondida (ou cancelada) — o aviso do gestor fica lido.
  IF OLD.status::text = 'pendente' THEN
    UPDATE public.notificacao
       SET lida_em = now()
     WHERE user_id = NEW.owner_id
       AND publico = 'gestor'
       AND tipo = 'reserva_solicitada'
       AND reserva_id = NEW.id
       AND lida_em IS NULL;
  END IF;

  CASE NEW.status::text
    WHEN 'confirmada' THEN
      -- Pago pelo Boatzy: o aviso é "Pagamento aprovado" (trigger do pedido).
      IF OLD.status::text = 'aguardando_pagamento' THEN RETURN NEW; END IF;
      PERFORM public.notificar(NEW.cliente_id, 'reserva_confirmada', 'Reserva confirmada',
        format('O gestor confirmou sua reserva de %s para %s. Bom passeio!', v_item, v_data),
        v_link, NEW.id, v_chave, v_dados);
    WHEN 'recusada' THEN
      PERFORM public.notificar(NEW.cliente_id, 'reserva_recusada', 'Reserva não aceita',
        format('O gestor não pôde aceitar sua solicitação de %s para %s.', v_item, v_data)
          || CASE WHEN NULLIF(btrim(NEW.observacao_gestor), '') IS NOT NULL
                  THEN ' Recado do gestor: "' || left(btrim(NEW.observacao_gestor), 200) || '"'
                  ELSE '' END,
        v_link, NEW.id, v_chave,
        v_dados || jsonb_build_object('recado', left(NULLIF(btrim(NEW.observacao_gestor), ''), 200)));
    WHEN 'cancelada' THEN
      v_por := COALESCE(NEW.cancelada_por, 'cliente');
      v_por_cliente := CASE v_por WHEN 'equipe' THEN 'gestor' ELSE v_por END;
      v_cliente_nome := public.notificacao_cliente_nome(NEW.id);

      PERFORM public.notificar(NEW.cliente_id, 'reserva_cancelada', 'Reserva cancelada',
        CASE v_por_cliente
          WHEN 'gestor'  THEN format('O gestor cancelou sua reserva de %s para %s.', v_item, v_data)
          WHEN 'suporte' THEN format('O suporte do Boatzy cancelou sua reserva de %s para %s.', v_item, v_data)
          WHEN 'clima'   THEN format('Sua reserva de %s para %s foi cancelada por condições do tempo ou ordem da autoridade marítima.', v_item, v_data)
          ELSE format('Sua reserva de %s para %s foi cancelada.', v_item, v_data)
        END,
        v_link, NEW.id, v_chave, v_dados || jsonb_build_object('por', v_por_cliente));

      CASE v_por
        WHEN 'gestor' THEN
          NULL; -- foi o próprio gestor (o comprovante vai por e-mail)
        WHEN 'equipe' THEN
          PERFORM public.notificar_gestor(NEW.owner_id, 'reserva_cancelada', 'Reserva cancelada pela equipe',
            format('%s, da sua equipe, cancelou a reserva de %s (%s) para %s.',
              COALESCE(NULLIF(btrim(NEW.cancelada_por_nome), ''), 'Alguém'), v_item, v_cliente_nome, v_data),
            NEW.id, v_chave);
        WHEN 'suporte' THEN
          PERFORM public.notificar_gestor(NEW.owner_id, 'reserva_cancelada', 'Reserva cancelada pelo suporte',
            format('O suporte do Boatzy cancelou a reserva de %s (%s) para %s.', v_item, v_cliente_nome, v_data),
            NEW.id, v_chave);
        WHEN 'clima' THEN
          PERFORM public.notificar_gestor(NEW.owner_id, 'reserva_cancelada', 'Reserva cancelada por clima ou autoridade',
            format('A reserva de %s (%s) para %s foi cancelada por condições do tempo ou ordem da autoridade marítima.',
              v_item, v_cliente_nome, v_data),
            NEW.id, v_chave);
        ELSE
          PERFORM public.notificar_gestor(NEW.owner_id, 'reserva_cancelada', 'Reserva cancelada pelo cliente',
            format('%s cancelou a reserva de %s para %s.', v_cliente_nome, v_item, v_data),
            NEW.id, v_chave);
      END CASE;
    WHEN 'expirada' THEN
      PERFORM public.notificar(NEW.cliente_id, 'reserva_expirada', 'Prazo de pagamento expirado',
        format('O prazo para pagar %s (%s) terminou e a solicitação expirou. Nenhum valor foi cobrado.', v_item, v_data),
        v_link, NEW.id, v_chave, v_dados);
      PERFORM public.notificar_gestor(NEW.owner_id, 'reserva_expirada', 'Pagamento não feito no prazo',
        format('%s não pagou %s (%s) dentro do prazo e a solicitação expirou. A data voltou a ficar disponível.',
          public.notificacao_cliente_nome(NEW.id), v_item, v_data),
        NEW.id, v_chave);
    WHEN 'concluida' THEN
      PERFORM public.notificar(NEW.cliente_id, 'reserva_concluida', 'Como foi seu passeio?',
        format('Conte como foi %s — sua avaliação ajuda outros navegantes.', v_item),
        v_link, NEW.id, v_chave, v_dados - 'data');
    ELSE
      NULL;
  END CASE;
  RETURN NEW;
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
