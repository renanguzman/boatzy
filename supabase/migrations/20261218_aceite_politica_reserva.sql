-- ============================================================
-- Política de cancelamento — aceite na reserva (Fase B, D14 — SPEC §125.6)
-- ============================================================
-- A solicitação de reserva exige marcar "Li e aceito a política de cancelamento". A reserva já
-- guarda a versão aceita (`politica_versao_id`) e quando (`politica_aceita_em`, Fase A); aqui
-- entram o IP e o navegador de quem aceitou, capturados no servidor.
--
-- Só colunas novas em tabela existente: nenhum GRANT novo é necessário.
-- Idempotente.
-- ============================================================

ALTER TABLE public.reserva
  ADD COLUMN IF NOT EXISTS politica_aceite_ip          inet,
  ADD COLUMN IF NOT EXISTS politica_aceite_user_agent  text;

COMMENT ON COLUMN public.reserva.politica_aceita_em IS
  'Quando o cliente marcou "Li e aceito a política de cancelamento" na solicitação (versão em politica_versao_id) — SPEC §125.6.';
COMMENT ON COLUMN public.reserva.politica_aceite_ip IS
  'IP de quem aceitou a política de cancelamento (x-forwarded-for, capturado no servidor).';
COMMENT ON COLUMN public.reserva.politica_aceite_user_agent IS
  'Navegador (user-agent) de quem aceitou a política de cancelamento.';
