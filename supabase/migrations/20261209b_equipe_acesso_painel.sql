-- ============================================================
-- PAINEL DA EQUIPE — membro com conta vinculada vê (e responde)
-- as reservas das embarcações em que trabalha (SPEC §122).
--
-- Até aqui `equipe_membro.user_id` era só identidade. Agora, com o
-- acesso LIBERADO pelo gestor e ACEITO pela pessoa, o membro entra no
-- painel (/painel/atendimentos) e vê as reservas do gestor nas
-- embarcações vinculadas a ele — e as em que foi escalado.
--
-- O acesso é DERIVADO do vínculo (sem papel em user_roles): desativar,
-- desvincular a conta, desligar o acesso, tirar a embarcação ou excluir
-- o membro corta o acesso na hora.
--
-- Sem policy nova em `reserva`: RLS é por linha e liberaria colunas
-- financeiras pela API. O membro só lê pelo servidor (service role),
-- com as colunas permitidas; a função abaixo é a regra única de escopo.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- 1. Acesso ao painel no cadastro do membro
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.equipe_membro
  -- Gestor liberou. DEFAULT false: vínculos antigos não passam a ver nada sozinhos.
  ADD COLUMN acesso_painel       boolean     NOT NULL DEFAULT false,
  ADD COLUMN acesso_liberado_em  timestamptz NULL,
  -- A pessoa aceitou o convite (sem aceite, nada aparece).
  ADD COLUMN acesso_aceito_em    timestamptz NULL,
  -- A pessoa recusou o convite (o gestor é avisado; liberar de novo reenvia).
  ADD COLUMN acesso_recusado_em  timestamptz NULL;

-- Uma conta só pode estar em um membro de cada gestor. Duplicatas antigas
-- (mesma conta em duas fichas do mesmo gestor) ficam só na ficha mais recente.
WITH dup AS (
  SELECT id,
         row_number() OVER (PARTITION BY owner_id, user_id ORDER BY updated_at DESC, created_at DESC) AS n
  FROM public.equipe_membro
  WHERE user_id IS NOT NULL AND NOT is_gestor
)
UPDATE public.equipe_membro m
SET user_id = NULL
FROM dup
WHERE dup.id = m.id AND dup.n > 1;

CREATE UNIQUE INDEX equipe_membro_owner_user_uniq
  ON public.equipe_membro (owner_id, user_id)
  WHERE user_id IS NOT NULL AND NOT is_gestor;

CREATE INDEX equipe_membro_user_acesso_idx
  ON public.equipe_membro (user_id)
  WHERE acesso_painel AND ativo;

-- ─────────────────────────────────────────────────────────────
-- 2. Quem respondeu a solicitação (gestor ou membro da equipe)
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.reserva
  ADD COLUMN respondido_por           uuid NULL REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN respondido_por_membro_id uuid NULL REFERENCES public.equipe_membro(id) ON DELETE SET NULL,
  -- Nome congelado: o histórico sobrevive à exclusão do membro/conta.
  ADD COLUMN respondido_por_nome      text NULL;

-- ─────────────────────────────────────────────────────────────
-- 3. Regra única de visibilidade da equipe
-- ─────────────────────────────────────────────────────────────
-- Reservas que `p_user` vê como membro de equipe (opcionalmente só `p_reserva`):
--   membro ativo, não é a ficha do gestor, acesso liberado e aceito;
--   mesma reserva do gestor dono do membro;
--   embarcação vigente da reserva (tipo embarcacao → reserva.embarcacao_id;
--   roteiro → roteiro.embarcacao_id, com fallback no snapshot) vinculada ao
--   membro E ainda do mesmo gestor — ou o membro está escalado na reserva;
--   passeio que termina de 90 dias atrás em diante (horário de Brasília).
-- Mesma regra de `resolveEmbarcacaoIdDaReserva` (src/lib/equipe.ts).
CREATE OR REPLACE FUNCTION public.equipe_reservas_visiveis(p_user uuid, p_reserva uuid DEFAULT NULL)
RETURNS TABLE (reserva_id uuid, owner_id uuid, equipe_membro_id uuid, escalado boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH membros AS (
    SELECT m.id, m.owner_id
    FROM equipe_membro m
    WHERE m.user_id = p_user
      AND m.owner_id <> p_user
      AND m.ativo
      AND NOT m.is_gestor
      AND m.acesso_painel
      AND m.acesso_aceito_em IS NOT NULL
  ),
  candidatas AS (
    SELECT r.id AS reserva_id,
           r.owner_id,
           CASE WHEN r.tipo = 'embarcacao' THEN r.embarcacao_id
                ELSE COALESCE(ro.embarcacao_id, r.embarcacao_id) END AS embarcacao_id
    FROM reserva r
    LEFT JOIN roteiro ro ON ro.id = r.roteiro_id
    WHERE r.owner_id IN (SELECT owner_id FROM membros)
      AND (p_reserva IS NULL OR r.id = p_reserva)
      AND COALESCE(r.data_fim_reserva, r.data_reserva) >= CURRENT_DATE - 90
  )
  SELECT c.reserva_id,
         c.owner_id,
         m.id AS equipe_membro_id,
         EXISTS (
           SELECT 1 FROM reserva_atendente ra
           WHERE ra.reserva_id = c.reserva_id AND ra.equipe_membro_id = m.id
         ) AS escalado
  FROM candidatas c
  JOIN membros m ON m.owner_id = c.owner_id
  WHERE EXISTS (
          SELECT 1
          FROM equipe_membro_embarcacao me
          JOIN embarcacao e ON e.id = me.embarcacao_id
          WHERE me.equipe_membro_id = m.id
            AND me.embarcacao_id = c.embarcacao_id
            AND e.owner_id = m.owner_id
        )
     OR EXISTS (
          SELECT 1 FROM reserva_atendente ra
          WHERE ra.reserva_id = c.reserva_id AND ra.equipe_membro_id = m.id
        );
$$;

-- "Hoje" da janela de histórico é o dia de Brasília (AGENTS.md — Datas e fuso).
ALTER FUNCTION public.equipe_reservas_visiveis(uuid, uuid) SET timezone = 'America/Sao_Paulo';

-- Recebe o usuário por parâmetro: só o servidor (service role) pode chamar.
REVOKE ALL ON FUNCTION public.equipe_reservas_visiveis(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.equipe_reservas_visiveis(uuid, uuid) TO service_role;

-- O usuário logado tem algum vínculo de equipe com acesso liberado (aceito ou
-- aguardando aceite)? Usado pelo cabeçalho do site para mostrar "Painel da equipe".
CREATE OR REPLACE FUNCTION public.sou_membro_equipe()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM equipe_membro m
    WHERE m.user_id = auth.uid()
      AND m.owner_id <> auth.uid()
      AND m.ativo
      AND NOT m.is_gestor
      AND m.acesso_painel
  );
$$;

REVOKE ALL ON FUNCTION public.sou_membro_equipe() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sou_membro_equipe() TO authenticated, service_role;

-- ─────────────────────────────────────────────────────────────
-- 4. Novos avisos
--    equipe_convite  → pessoa (sino do site): "Fulano adicionou você à equipe"
--    equipe_resposta → gestor (sino do painel): membro respondeu uma
--                      solicitação ou o convite
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.notificacao DROP CONSTRAINT notificacao_tipo_valido;
ALTER TABLE public.notificacao ADD CONSTRAINT notificacao_tipo_valido CHECK (tipo IN (
  'reserva_solicitada',
  'reserva_confirmada', 'reserva_recusada', 'reserva_cancelada', 'reserva_expirada', 'reserva_concluida',
  'aguardando_pagamento', 'pagamento_aprovado', 'pagamento_recusado', 'reembolso', 'mensagem',
  'documento_vencendo', 'cobranca_avulsa', 'lembrete_passeio',
  'perfil_operador_aprovado', 'perfil_operador_ajustes',
  'repasse_realizado',
  'equipe_convite', 'equipe_resposta'
));

NOTIFY pgrst, 'reload schema';
