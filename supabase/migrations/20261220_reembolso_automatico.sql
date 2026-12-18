-- ============================================================
-- Reembolso automático — Fase C2 (17/12/2026)
-- Plano: docs/planejamento-cancelamento.md (Fase C) · PRD §6.18 · SPEC §128.
--
-- O estorno sai sozinho no cancelamento (cartão pela Pagar.me, Pix pela API do Asaas). Quando
-- falha, ou quando o Pix fica aguardando a confirmação do Asaas, o job de pagamentos volta a
-- olhar o reembolso em `proxima_tentativa_em`. NULL = nada agendado (concluído ou precisa do admin).
--
-- Depende de 20261219_cancelamento_reembolso.sql. Idempotente.
-- ============================================================

ALTER TABLE public.reembolso
  ADD COLUMN IF NOT EXISTS proxima_tentativa_em timestamptz;

COMMENT ON COLUMN public.reembolso.proxima_tentativa_em IS
  'Quando o job tenta de novo (falhou) ou confere no gateway (processando). NULL = nada agendado (SPEC §128).';

CREATE INDEX IF NOT EXISTS reembolso_agenda_idx
  ON public.reembolso (proxima_tentativa_em)
  WHERE status IN ('pendente', 'processando', 'falhou') AND proxima_tentativa_em IS NOT NULL;
