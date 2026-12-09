-- ============================================================
-- LIMPEZA DE PEDIDOS — FASE 1: DRY-RUN (somente leitura)
-- Rode no SQL Editor do Supabase. NÃO altera nada.
-- ============================================================

-- 1) Contagem do que SERÁ apagado
SELECT 'reserva' t, count(*) FROM public.reserva UNION ALL
SELECT 'reserva_adicional', count(*) FROM public.reserva_adicional UNION ALL
SELECT 'reserva_atendente', count(*) FROM public.reserva_atendente UNION ALL
SELECT 'reserva_comunicacao', count(*) FROM public.reserva_comunicacao UNION ALL
SELECT 'avaliacao', count(*) FROM public.avaliacao UNION ALL
SELECT 'pedido', count(*) FROM public.pedido UNION ALL
SELECT 'pedido_item', count(*) FROM public.pedido_item UNION ALL
SELECT 'pedido_desconto', count(*) FROM public.pedido_desconto UNION ALL
SELECT 'pedido_evento', count(*) FROM public.pedido_evento UNION ALL
SELECT 'pedido_avulso', count(*) FROM public.pedido_avulso UNION ALL
SELECT 'pagamento', count(*) FROM public.pagamento UNION ALL
SELECT 'pagamento_parcela', count(*) FROM public.pagamento_parcela UNION ALL
SELECT 'pagamento_transacao', count(*) FROM public.pagamento_transacao UNION ALL
SELECT 'pagamento_cartao', count(*) FROM public.pagamento_cartao UNION ALL
SELECT 'pagamento_estorno', count(*) FROM public.pagamento_estorno UNION ALL
SELECT 'pagamento_tomador', count(*) FROM public.pagamento_tomador UNION ALL
SELECT 'repasse', count(*) FROM public.repasse UNION ALL
SELECT 'repasse_item', count(*) FROM public.repasse_item UNION ALL
SELECT 'lancamento_lote', count(*) FROM public.lancamento_lote UNION ALL
SELECT 'lancamento_financeiro', count(*) FROM public.lancamento_financeiro UNION ALL
SELECT 'comissao_parceiro', count(*) FROM public.comissao_parceiro UNION ALL
SELECT 'parceiro_pagamento', count(*) FROM public.parceiro_pagamento UNION ALL
SELECT 'parceiro_pagamento_item', count(*) FROM public.parceiro_pagamento_item UNION ALL
SELECT 'cupom_uso', count(*) FROM public.cupom_uso UNION ALL
SELECT 'cupom_tentativa', count(*) FROM public.cupom_tentativa UNION ALL
SELECT 'parceiro_tentativa', count(*) FROM public.parceiro_tentativa UNION ALL
SELECT 'notificacao (todas)', count(*) FROM public.notificacao UNION ALL
SELECT 'notificacao (c/ reserva)', count(*) FROM public.notificacao WHERE reserva_id IS NOT NULL UNION ALL
SELECT 'asaas_webhook_evento', count(*) FROM public.asaas_webhook_evento UNION ALL
SELECT 'pagarme_webhook_evento', count(*) FROM public.pagarme_webhook_evento UNION ALL
SELECT 'financeiro_auditoria (pedido/pgto/repasse/comissão)', count(*) FROM public.financeiro_auditoria
  WHERE entidade IN ('pedido','pagamento','repasse','parceiro_pagamento','comissao_parceiro') UNION ALL
SELECT 'cliente_asaas', count(*) FROM public.cliente_asaas UNION ALL
SELECT 'conversa', count(*) FROM public.conversa UNION ALL
SELECT 'mensagem', count(*) FROM public.mensagem;

-- 2) FKs de tabelas FORA do escopo apontando para tabelas do escopo.
--    Resultado esperado: vazio. Se aparecer linha, PARE e revise o script.
SELECT c.conrelid::regclass AS tabela_dependente, c.confrelid::regclass AS aponta_para,
       CASE c.confdeltype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT'
         WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' ELSE c.confdeltype::text END AS on_delete
FROM pg_constraint c
WHERE c.contype = 'f'
  AND c.confrelid::regclass::text IN (
    'reserva','pedido','pagamento','pagamento_parcela','repasse','lancamento_lote',
    'comissao_parceiro','parceiro_pagamento','conversa','asaas_webhook_evento','pagarme_webhook_evento')
  AND c.conrelid::regclass::text NOT IN (
    'reserva_adicional','reserva_atendente','reserva_comunicacao','avaliacao','pedido_item',
    'pedido_desconto','pedido_evento','pedido_avulso','pagamento','pagamento_parcela',
    'pagamento_transacao','pagamento_cartao','pagamento_estorno','pagamento_tomador','repasse',
    'repasse_item','lancamento_lote','lancamento_financeiro','comissao_parceiro',
    'parceiro_pagamento','parceiro_pagamento_item','cupom_uso','notificacao','mensagem',
    'pedido','reserva')
ORDER BY 1;

-- 3) Chaves de comprovantes no R2 a remover DEPOIS (Fase 3)
SELECT 'repasse' origem, comprovante_key FROM public.repasse WHERE comprovante_key IS NOT NULL
UNION ALL
SELECT 'parceiro_pagamento', comprovante_key FROM public.parceiro_pagamento WHERE comprovante_key IS NOT NULL;

-- 4) Sequences que serão reiniciadas (valor atual)
SELECT 'pedido_numero_seq' s, last_value FROM public.pedido_numero_seq UNION ALL
SELECT 'repasse_numero_seq', last_value FROM public.repasse_numero_seq UNION ALL
SELECT 'parceiro_pagamento_numero_seq', last_value FROM public.parceiro_pagamento_numero_seq;

-- 5) Valores de financeiro_auditoria.entidade existentes (para conferir o filtro)
SELECT entidade, count(*) FROM public.financeiro_auditoria GROUP BY 1 ORDER BY 2 DESC;
