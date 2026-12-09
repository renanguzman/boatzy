-- ============================================================
-- TESTES — Painel da equipe (SPEC §122) — regra de visibilidade
--
-- Rode no SQL Editor do Supabase (papel postgres) DEPOIS de aplicar
-- a migration 20261209b_equipe_acesso_painel.sql. Tudo acontece numa
-- transação desfeita no fim (ROLLBACK): nenhum dado fica gravado.
--
-- Usa dados reais: escolhe o gestor/embarcação com mais reservas e
-- uma conta qualquer sem vínculo de equipe; cria só a ficha de teste
-- em equipe_membro. Cada verificação imprime "OK Axx" (NOTICE) ou
-- interrompe com "FALHOU Axx" (ASSERT).
--
-- O SQL Editor do Supabase não mostra NOTICE: por isso o script SEMPRE
-- termina com um erro proposital que traz o resultado ("RESULTADO: …",
-- "SEM DADOS: …" ou "FALHOU …") — o erro também desfaz tudo.
-- ============================================================

BEGIN;

DO $$
DECLARE
  v_gestor   uuid;
  v_emb      uuid;
  v_u1       uuid;
  v_membro   uuid;
  v_esperado int;
  v_obtido   int;
  v_hoje     date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_reserva  uuid;
  v_outra    uuid;
  v_ok       text[] := '{}';
BEGIN
  -- Gestor + embarcação vigente com mais reservas na janela.
  SELECT x.owner_id, x.emb INTO v_gestor, v_emb
  FROM (
    SELECT r.owner_id,
           CASE WHEN r.tipo = 'embarcacao' THEN r.embarcacao_id ELSE COALESCE(ro.embarcacao_id, r.embarcacao_id) END AS emb
    FROM reserva r LEFT JOIN roteiro ro ON ro.id = r.roteiro_id
    WHERE COALESCE(r.data_fim_reserva, r.data_reserva) >= v_hoje - 90
  ) x
  JOIN embarcacao e ON e.id = x.emb AND e.owner_id = x.owner_id
  GROUP BY x.owner_id, x.emb
  ORDER BY count(*) DESC
  LIMIT 1;

  IF v_gestor IS NULL THEN
    RAISE EXCEPTION 'SEM DADOS: nenhuma reserva nos últimos 90 dias com embarcação — testes pulados.';
  END IF;

  SELECT u.id INTO v_u1 FROM users u
  WHERE u.id <> v_gestor
    AND NOT EXISTS (SELECT 1 FROM equipe_membro m WHERE m.user_id = u.id)
  LIMIT 1;
  IF v_u1 IS NULL THEN
    RAISE EXCEPTION 'SEM DADOS: nenhuma conta sem vínculo de equipe para usar no teste.';
  END IF;

  -- Esperado (regra reimplementada de forma independente da função).
  SELECT count(*) INTO v_esperado
  FROM reserva r LEFT JOIN roteiro ro ON ro.id = r.roteiro_id
  WHERE r.owner_id = v_gestor
    AND (CASE WHEN r.tipo = 'embarcacao' THEN r.embarcacao_id ELSE COALESCE(ro.embarcacao_id, r.embarcacao_id) END) = v_emb
    AND COALESCE(r.data_fim_reserva, r.data_reserva) >= v_hoje - 90;
  RAISE NOTICE 'Cenário: gestor %, embarcação %, conta %, % reserva(s) esperada(s)', v_gestor, v_emb, v_u1, v_esperado;

  -- Ficha de teste: acesso DESLIGADO (padrão).
  INSERT INTO equipe_membro (owner_id, user_id, nome_completo, ativo)
  VALUES (v_gestor, v_u1, 'TESTE equipe §122', true)
  RETURNING id INTO v_membro;
  INSERT INTO equipe_membro_embarcacao (equipe_membro_id, embarcacao_id) VALUES (v_membro, v_emb);

  -- A07a — vínculo sem acesso liberado não vê nada (inclui vínculos antigos: DEFAULT false).
  SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1);
  ASSERT v_obtido = 0, format('FALHOU A07a: sem acesso liberado viu %s', v_obtido);
  RAISE NOTICE 'OK A07a — acesso desligado: 0';
  v_ok := v_ok || 'A07a'::text;

  -- A07b — liberado mas não aceito: nada.
  UPDATE equipe_membro SET acesso_painel = true, acesso_liberado_em = now() WHERE id = v_membro;
  SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1);
  ASSERT v_obtido = 0, format('FALHOU A07b: convite pendente viu %s', v_obtido);
  RAISE NOTICE 'OK A07b — convite pendente: 0';
  v_ok := v_ok || 'A07b'::text;

  -- sou_membro_equipe considera o convite pendente (link no cabeçalho do site).
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1)::text, true);
  ASSERT (SELECT sou_membro_equipe()), 'FALHOU sou_membro_equipe com convite pendente';
  RAISE NOTICE 'OK sou_membro_equipe() — true com convite pendente';
  v_ok := v_ok || 'sou_membro_equipe()'::text;

  -- A01/A03 — aceito: vê exatamente as reservas da embarcação vigente (inclui roteiros).
  UPDATE equipe_membro SET acesso_aceito_em = now() WHERE id = v_membro;
  SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1);
  ASSERT v_obtido = v_esperado, format('FALHOU A01: esperado %s, obtido %s', v_esperado, v_obtido);
  RAISE NOTICE 'OK A01/A03 — acesso ativo: % reserva(s)', v_obtido;
  v_ok := v_ok || 'A01/A03'::text;

  -- A02/A12 — nada de outro gestor nem de outra embarcação.
  SELECT count(*) INTO v_obtido
  FROM equipe_reservas_visiveis(v_u1) v
  JOIN reserva r ON r.id = v.reserva_id
  LEFT JOIN roteiro ro ON ro.id = r.roteiro_id
  WHERE v.owner_id <> v_gestor
     OR r.owner_id <> v_gestor
     OR ((CASE WHEN r.tipo = 'embarcacao' THEN r.embarcacao_id ELSE COALESCE(ro.embarcacao_id, r.embarcacao_id) END) IS DISTINCT FROM v_emb
         AND NOT v.escalado);
  ASSERT v_obtido = 0, format('FALHOU A02: %s reserva(s) fora do escopo', v_obtido);
  RAISE NOTICE 'OK A02/A12 — nada fora do gestor/embarcação';
  v_ok := v_ok || 'A02/A12'::text;

  -- A06 — janela de 90 dias (Brasília).
  SELECT count(*) INTO v_obtido
  FROM equipe_reservas_visiveis(v_u1) v JOIN reserva r ON r.id = v.reserva_id
  WHERE COALESCE(r.data_fim_reserva, r.data_reserva) < v_hoje - 90;
  ASSERT v_obtido = 0, 'FALHOU A06: reserva fora da janela de histórico';
  RAISE NOTICE 'OK A06 — janela de histórico';
  v_ok := v_ok || 'A06'::text;

  -- Filtro por reserva (detalhe): a visível volta 1 linha; outra do gestor fora do escopo, 0.
  SELECT reserva_id INTO v_reserva FROM equipe_reservas_visiveis(v_u1) LIMIT 1;
  IF v_reserva IS NOT NULL THEN
    SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1, v_reserva);
    ASSERT v_obtido = 1, 'FALHOU detalhe: reserva visível não voltou';
    SELECT r.id INTO v_outra FROM reserva r
    WHERE r.id NOT IN (SELECT reserva_id FROM equipe_reservas_visiveis(v_u1)) LIMIT 1;
    IF v_outra IS NOT NULL THEN
      SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1, v_outra);
      ASSERT v_obtido = 0, 'FALHOU B03: reserva fora do escopo voltou no detalhe';
    END IF;
    RAISE NOTICE 'OK B03 — filtro por reserva';
    v_ok := v_ok || 'B03'::text;

    -- A10 / D4 — tirar a embarcação: some tudo, exceto onde a pessoa foi escalada.
    INSERT INTO reserva_atendente (reserva_id, equipe_membro_id) VALUES (v_reserva, v_membro);
    DELETE FROM equipe_membro_embarcacao WHERE equipe_membro_id = v_membro;
    SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1);
    ASSERT v_obtido = 1, format('FALHOU A10/D4: esperado 1 (escalado), obtido %s', v_obtido);
    ASSERT (SELECT escalado FROM equipe_reservas_visiveis(v_u1, v_reserva)), 'FALHOU D4: escalado = false';
    RAISE NOTICE 'OK A10/D4 — sem embarcação, só a reserva em que foi escalado';
    v_ok := v_ok || 'A10/D4'::text;
    DELETE FROM reserva_atendente WHERE reserva_id = v_reserva AND equipe_membro_id = v_membro;
    INSERT INTO equipe_membro_embarcacao (equipe_membro_id, embarcacao_id) VALUES (v_membro, v_emb);
  END IF;

  -- A08 — membro inativo: nada.
  UPDATE equipe_membro SET ativo = false WHERE id = v_membro;
  SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1);
  ASSERT v_obtido = 0, 'FALHOU A08: inativo ainda vê';
  RAISE NOTICE 'OK A08 — inativo: 0';
  v_ok := v_ok || 'A08'::text;
  UPDATE equipe_membro SET ativo = true WHERE id = v_membro;

  -- A09 — conta desvinculada: nada.
  UPDATE equipe_membro SET user_id = NULL WHERE id = v_membro;
  SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_u1);
  ASSERT v_obtido = 0, 'FALHOU A09: desvinculado ainda vê';
  RAISE NOTICE 'OK A09 — desvinculado: 0';
  v_ok := v_ok || 'A09'::text;
  UPDATE equipe_membro SET user_id = v_u1 WHERE id = v_membro;

  -- A13 — vínculo com a própria conta do gestor não gera visibilidade.
  UPDATE equipe_membro SET user_id = v_gestor WHERE id = v_membro;
  SELECT count(*) INTO v_obtido FROM equipe_reservas_visiveis(v_gestor) WHERE owner_id = v_gestor;
  ASSERT v_obtido = 0, 'FALHOU A13: gestor como membro de si mesmo';
  RAISE NOTICE 'OK A13 — gestor não é "equipe" de si mesmo';
  v_ok := v_ok || 'A13'::text;
  UPDATE equipe_membro SET user_id = v_u1 WHERE id = v_membro;

  -- A16 — a mesma conta duas vezes no mesmo gestor: bloqueado.
  BEGIN
    INSERT INTO equipe_membro (owner_id, user_id, nome_completo) VALUES (v_gestor, v_u1, 'TESTE duplicado');
    ASSERT false, 'FALHOU A16: duplicata aceita';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'OK A16 — conta duplicada no mesmo gestor bloqueada';
    v_ok := v_ok || 'A16'::text;
  END;

  -- A14 — permissões: só service_role chama a função de visibilidade.
  ASSERT NOT has_function_privilege('authenticated', 'public.equipe_reservas_visiveis(uuid,uuid)', 'EXECUTE'),
    'FALHOU A14: authenticated pode executar equipe_reservas_visiveis';
  ASSERT NOT has_function_privilege('anon', 'public.equipe_reservas_visiveis(uuid,uuid)', 'EXECUTE'),
    'FALHOU A14: anon pode executar equipe_reservas_visiveis';
  ASSERT has_function_privilege('service_role', 'public.equipe_reservas_visiveis(uuid,uuid)', 'EXECUTE'),
    'FALHOU A14: service_role sem acesso';
  ASSERT NOT has_function_privilege('anon', 'public.sou_membro_equipe()', 'EXECUTE'),
    'FALHOU A14: anon pode executar sou_membro_equipe';
  RAISE NOTICE 'OK A14 — permissões das funções';
  v_ok := v_ok || 'A14'::text;

  -- B06 — nenhuma policy de reserva para a equipe (colunas financeiras não vazam pela API).
  ASSERT NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'reserva' AND qual ILIKE '%equipe%'
  ), 'FALHOU B06: há policy de reserva baseada em equipe';
  RAISE NOTICE 'OK B06 — reserva sem policy de equipe';
  v_ok := v_ok || 'B06'::text;

  -- A15 — fuso de Brasília na função.
  ASSERT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'equipe_reservas_visiveis'
      AND 'TimeZone=America/Sao_Paulo' = ANY (proconfig)
  ) OR EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'equipe_reservas_visiveis'
      AND 'timezone=America/Sao_Paulo' = ANY (proconfig)
  ), 'FALHOU A15: função sem timezone America/Sao_Paulo';
  RAISE NOTICE 'OK A15 — timezone da função';
  v_ok := v_ok || 'A15'::text;

  RAISE EXCEPTION 'RESULTADO: TODOS OS TESTES PASSARAM (%) — % reserva(s) no cenário (gestor %, embarcação %). Erro proposital: desfaz os dados de teste.',
    array_to_string(v_ok, ', '), v_esperado, v_gestor, v_emb;
END $$;

ROLLBACK;
