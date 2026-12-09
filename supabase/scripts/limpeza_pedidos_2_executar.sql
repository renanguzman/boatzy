-- ============================================================
-- LIMPEZA DE PEDIDOS — FASE 2: EXECUÇÃO (DESTRUTIVO, IRREVERSÍVEL)
--
-- PRÉ-REQUISITOS: backup feito; dry-run conferido (FKs fora do escopo = vazio);
-- crons pausados. Rodar no SQL Editor (role postgres, dona das tabelas).
-- Tudo em UMA transação: qualquer erro ou ASSERT falho desfaz tudo.
--
-- Mantém: users, user_roles, perfis, catálogo, equipe, parceiro, cupom (sem usos),
-- taxas, formas de pagamento, financeiro_config, plano de contas, gestor_recebimento.
-- ============================================================
BEGIN;

-- Ledger é append-only: libera só durante a limpeza (reabilitado abaixo)
ALTER TABLE public.lancamento_financeiro DISABLE TRIGGER USER;
ALTER TABLE public.lancamento_lote       DISABLE TRIGGER USER;

-- 1) Financeiro (folhas → raiz)
DELETE FROM public.parceiro_pagamento_item;
DELETE FROM public.parceiro_pagamento;
DELETE FROM public.comissao_parceiro;
DELETE FROM public.repasse_item;
DELETE FROM public.repasse;
DELETE FROM public.lancamento_financeiro;
DELETE FROM public.lancamento_lote;

-- 2) Pagamentos
DELETE FROM public.pagamento_estorno;
DELETE FROM public.pagamento_transacao;
DELETE FROM public.pagamento_cartao;
DELETE FROM public.pagamento_tomador;
DELETE FROM public.pagamento_parcela;
DELETE FROM public.pagamento;

-- 3) Pedidos
DELETE FROM public.pedido_avulso;
DELETE FROM public.pedido_desconto;
DELETE FROM public.pedido_evento;
DELETE FROM public.pedido_item;
DELETE FROM public.pedido;

-- 4) Rastros ligados a reserva (antes da reserva, por clareza)
DELETE FROM public.cupom_uso;
DELETE FROM public.notificacao WHERE reserva_id IS NOT NULL OR conversa_id IS NOT NULL;
DELETE FROM public.reserva_comunicacao;

-- 5) Reservas
DELETE FROM public.avaliacao;
DELETE FROM public.reserva_atendente;
DELETE FROM public.reserva_adicional;
DELETE FROM public.reserva;

-- 6) Chat (decisão do usuário: apagar tudo)
DELETE FROM public.mensagem;
DELETE FROM public.conversa;

-- 7) Logs de gateway, vínculos sandbox e contadores de bloqueio
DELETE FROM public.asaas_webhook_evento;
DELETE FROM public.pagarme_webhook_evento;
DELETE FROM public.cliente_asaas;
DELETE FROM public.cupom_tentativa;
DELETE FROM public.parceiro_tentativa;

-- 8) Auditoria só do que é pedido (mantém a de config/cadastros)
DELETE FROM public.financeiro_auditoria
 WHERE entidade IN ('pedido','pagamento','repasse','parceiro_pagamento','comissao_parceiro');

-- 9) Reabilita triggers do ledger
ALTER TABLE public.lancamento_financeiro ENABLE TRIGGER USER;
ALTER TABLE public.lancamento_lote       ENABLE TRIGGER USER;

-- 10) Numeração volta a 1001
ALTER SEQUENCE public.pedido_numero_seq             RESTART WITH 1001;
ALTER SEQUENCE public.repasse_numero_seq            RESTART WITH 1001;
ALTER SEQUENCE public.parceiro_pagamento_numero_seq RESTART WITH 1001;

-- 11) Verificação: tudo zerado, senão ROLLBACK automático
DO $$
DECLARE t text; n bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'reserva','reserva_adicional','reserva_atendente','reserva_comunicacao','avaliacao',
    'pedido','pedido_item','pedido_desconto','pedido_evento','pedido_avulso',
    'pagamento','pagamento_parcela','pagamento_transacao','pagamento_cartao','pagamento_estorno','pagamento_tomador',
    'repasse','repasse_item','lancamento_lote','lancamento_financeiro',
    'comissao_parceiro','parceiro_pagamento','parceiro_pagamento_item','cupom_uso',
    'asaas_webhook_evento','pagarme_webhook_evento','cliente_asaas','conversa','mensagem']
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', t) INTO n;
    ASSERT n = 0, format('Tabela %s ainda tem %s linhas', t, n);
  END LOOP;
  -- triggers do ledger realmente reativados
  ASSERT (SELECT count(*) FROM pg_trigger WHERE tgrelid IN
          ('public.lancamento_lote'::regclass,'public.lancamento_financeiro'::regclass)
          AND NOT tgisinternal AND tgenabled = 'D') = 0, 'Triggers do ledger ficaram desabilitados';
  -- dados preservados
  ASSERT (SELECT count(*) FROM public.users) > 0, 'users vazio — abortando';
END $$;

COMMIT;

-- Conferência pós-commit (rode separado)
-- SELECT * FROM public.users LIMIT 1;
-- SELECT nextval('public.pedido_numero_seq');  -- NÃO rode: consome o 1001. Use: SELECT last_value, is_called FROM public.pedido_numero_seq;
