-- ============================================================
-- WhatsApp via RG Contact (ZPRO) — 29/11/2026 — SPEC §110.
--
-- 1. users.phone_verificado / phone_verificado_em: o celular confirmado por
--    código no WhatsApp. "Verificado" = phone_verificado = phone — trocar o
--    celular invalida a verificação sem precisar de trigger para limpar.
--    Só o servidor (service_role) grava esses campos: a policy user_update_own
--    deixa o usuário atualizar a própria linha, então o trigger abaixo
--    descarta qualquer mudança neles vinda de anon/authenticated.
--
-- 2. verificacao_whatsapp: códigos de 6 dígitos enviados por template de
--    autenticação. Guarda só o hash do código; expira em 10 min; até 5
--    tentativas. Acesso só pelo servidor (sem policy para authenticated).
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS phone_verificado    text,
  ADD COLUMN IF NOT EXISTS phone_verificado_em timestamptz;

COMMENT ON COLUMN public.users.phone_verificado IS
  'Celular (E.164) confirmado por código no WhatsApp. Verificado quando igual a users.phone. Só o servidor grava.';
COMMENT ON COLUMN public.users.phone_verificado_em IS
  'Quando phone_verificado foi confirmado. Só o servidor grava.';

CREATE OR REPLACE FUNCTION public.trg_users_protege_verificacao_whatsapp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- anon/authenticated (Data API com a sessão do usuário) não marcam o próprio celular como verificado.
  IF coalesce(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.phone_verificado    := OLD.phone_verificado;
    NEW.phone_verificado_em := OLD.phone_verificado_em;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_protege_verificacao_whatsapp ON public.users;
CREATE TRIGGER users_protege_verificacao_whatsapp
  BEFORE UPDATE OF phone_verificado, phone_verificado_em ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.trg_users_protege_verificacao_whatsapp();

-- ------------------------------------------------------------
-- Códigos de verificação
-- ------------------------------------------------------------
CREATE TABLE public.verificacao_whatsapp (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  telefone      text        NOT NULL,              -- E.164 para o qual o código foi enviado
  codigo_hash   text        NOT NULL,              -- sha256 hex de '<id>:<código>'
  expira_em     timestamptz NOT NULL,
  tentativas    integer     NOT NULL DEFAULT 0,
  status        text        NOT NULL DEFAULT 'enviado',
  erro          text,                              -- falha no envio (RG Contact / Meta)
  ticket_id     text,                              -- ticketId devolvido pelo RG Contact
  verificado_em timestamptz,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT verificacao_whatsapp_status_valido
    CHECK (status IN ('enviado', 'falhou', 'verificado', 'substituido'))
);

CREATE INDEX verificacao_whatsapp_user_idx ON public.verificacao_whatsapp (user_id, criado_em DESC);

ALTER TABLE public.verificacao_whatsapp ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.verificacao_whatsapp TO anon, authenticated, service_role;

CREATE POLICY service_role_all ON public.verificacao_whatsapp
  TO service_role USING (true) WITH CHECK (true);
-- Sem policy para anon/authenticated: o código nunca é lido pelo navegador.
