# SPEC — Boatzy (MVP)

## 1. Overview

**Product:** Boatzy  
**Type:** Marketplace de aluguel de embarcações  
**Arquitetura:** Fullstack (Next.js)  
**Deploy:** Vercel  

---

## 2. Arquitetura do Sistema

### 2.1 Stack

- Frontend: React (Next.js - App Router)
- Backend: Next.js API Routes (Node.js)
- Database: Supabase (PostgreSQL)
- Auth: Supabase Auth (OAuth: Google, Facebook, Apple; email/senha)
- Storage: Supabase Storage
- Payments: Asaas (intermediação + repasse ao gestor — em implantação por fases, ver §34)

---

### 2.2 Arquitetura Geral

Client (React / Next.js)
        ↓
Next.js API (Server)
        ↓
Supabase Auth (Sessions / OAuth)
        ↓
Supabase (DB + Storage)
        ↓
Asaas (Payments — cobrança, webhooks, repasses)

---

### 2.3 Design system — paleta oficial (24/10/2026)

Tokens de cor do Tailwind v4 declarados em `@theme inline` de `src/app/globals.css` — geram as
classes `bg-*`, `text-*`, `border-*`, `ring-*`, `from-*`/`to-*`, `fill-*` etc., inclusive com
opacidade (`bg-marinho/90`, `bg-turquesa/10`). **Não usar hex solto (`[#...]`) para cores da marca.**

| Token | Hex | Uso |
|---|---|---|
| `marinho` | `#0E2F4F` | Títulos (`text-marinho`), botões principais (`bg-marinho`), links, Footer, overlays de foto (`from-marinho/70`), ícones ativos |
| `turquesa` | `#17B5B0` | Ícones/eyebrow sobre fundo escuro (`text-turquesa`), fim do gradiente, tintas (`bg-turquesa/10`, `/15`, `/35`) |
| `destaque` | `#FFC844` | Ênfase pontual (~10%): palavra de impacto do hero (home e landing do proprietário `/painel/login` — §93), estrelas de nota (`fill-destaque text-destaque`), selo "Preço reduzido" de vendas (`bg-destaque text-marinho`; na sidebar `bg-destaque/30 text-marinho`), botão "Conversar com o dono" do roteiro (`bg-destaque text-marinho`, única exceção de botão) |
| `areia` | `#FBF7EF` | Fundo das seções alternadas (`bg-areia`) |
| `grafite` | `#1C2B36` | Texto corrido; também é o `--foreground` (cor padrão do `body`) |
| gradiente | — | `bg-gradient-to-r from-marinho to-turquesa` (texto com `bg-clip-text text-transparent`) |

Variantes derivadas (fora da paleta, existem só por necessidade técnica):

| Token | Hex | Motivo |
|---|---|---|
| `turquesa-escuro` | `#0D7A76` | Turquesa puro tem 2,5:1 sobre branco — reprova WCAG AA para texto. Usar em texto pequeno turquesa sobre branco/areia (eyebrows, links em hover, selo "Novo"): 5,2:1 no branco, 4,8:1 na areia |
| `marinho-escuro` | `#0A2238` | `hover:` de botões/fundos `bg-marinho` |

Contrastes de referência: branco sobre marinho 13,6:1; grafite sobre areia 13,6:1; turquesa sobre
marinho 5,4:1; amarelo sobre marinho 8,8:1. Branco sobre turquesa (2,5:1) **não** deve ser usado
para texto. Neutros continuam na escala `slate` do Tailwind; cores semânticas (vermelho de erro,
âmbar de alerta, cores de status de reserva) ficam fora da paleta de marca.

Variáveis CSS legadas `--primary`, `--primary-dark`, `--accent`, `--accent-teal` e `--navy` foram
removidas (não tinham uso). `::selection` passou para `#0E2F4F`.

**Referências antigas:** seções deste SPEC escritas antes de 24/10/2026 citam `#0B2447`, `#0B3D91`,
`#092E6E` e `cyan-*`/`teal-*`. No site público elas foram trocadas pelos tokens acima (mapeamento
completo em §70 e §71); no painel e no admin continuam valendo até a migração deles.

---

## 3. Modelos de Dados

### Users

id UUID PK  
clerk_id VARCHAR  
name VARCHAR  
email VARCHAR  
role VARCHAR (client | owner)  
created_at TIMESTAMP  

---

### Boats

id UUID PK  
owner_id UUID  
name VARCHAR  
type VARCHAR  
capacity INT  
location VARCHAR  
price_per_day INT  
description TEXT  
created_at TIMESTAMP  

---

### BoatImages

id UUID PK  
boat_id UUID  
url TEXT  

---

### Reservations

id UUID PK  
boat_id UUID  
user_id UUID  
start_date DATE  
end_date DATE  
status VARCHAR  
total_price INT  
created_at TIMESTAMP  

---

### Reviews

id UUID PK  
boat_id UUID  
user_id UUID  
rating INT (1-5)  
comment TEXT  
created_at TIMESTAMP  

---

## 4. API Endpoints

### Boats

GET /api/boats  
GET /api/boats/:id  
POST /api/boats  
PUT /api/boats/:id  
DELETE /api/boats/:id  

---

### Reservations

POST /api/reservations  
GET /api/reservations  
PATCH /api/reservations/:id  

---

### Payments

POST /api/payments/create-intent  

---

### Reviews

POST /api/reviews  
GET /api/reviews/:boat_id  

---

## 5. Regras de Negócio

- Apenas usuários autenticados podem reservar  
- Apenas owners podem criar embarcações  
- Usuário só pode avaliar após reserva concluída  
- Taxa da plataforma: dinâmica — ver seção 14  
- Sem conflito de datas  

---

## 6. Integração de pagamentos (Asaas)

O Stripe Connect previsto originalmente foi substituído pelo **Asaas**. A integração está em
implantação por fases — contrato técnico em **§34** e planejamento completo em
`docs/planejamento-pagamentos-asaas.md`.

A comissão da plataforma continua vindo do mecanismo de taxas já existente (§14): `taxa_efetiva`
resolvida via `get_taxa_usuario` do **gestor** e gravada como snapshot em `reserva.taxa_percent` /
`reserva.taxa_servico`. As regras de como essa comissão se combina com tarifa do Asaas, cupom e
repasse ainda serão definidas (decisão D7 do planejamento).

---

## 7. Upload de Imagens

- Supabase Storage  
- URL pública salva no banco  

---

## 8. Segurança

- **Auth via Supabase Auth** (`@supabase/ssr`) com suporte a email/senha e OAuth (Google, Facebook, Apple).
- Sessões gerenciadas via cookies HTTP-only, renovadas automaticamente pelo middleware.
- Middleware (`src/proxy.ts`): cria client Supabase SSR, chama `getUser()` para renovar a sessão, redireciona rotas `/painel/**` não autenticadas para `/painel/login`.
- Rotas públicas do painel: `/painel/login`, `/painel/cadastro`, `/painel/auth/*`, `/api/painel/setup-role`.
- Gating por role: `src/app/painel/(gestao)/layout.tsx` consulta `user_roles` no Supabase para verificar se o usuário tem `gestor` ou `admin`. Usuários sem a role veem o **pedido de acesso de gestor** (formulário, "em análise" ou "recusado"); o papel só é concedido quando o admin aprova — ver §62.
- `SUPABASE_SERVICE_ROLE_KEY` nunca exposta ao browser — usada apenas em `src/lib/supabase/admin.ts` (`server-only`).
- Validação de inputs e open-redirect mitigation em todas as rotas de callback.  

---

## 9. Fluxos

Reserva de roteiro (implementado — ver §20):  
Cliente → Busca → Detalhe do roteiro (data/pessoas/adicionais) → Login → `/reservas/novo` (confirma) → Reserva **Pendente** → Gestor Confirma/Recusa no painel  

Cadastro:  
Owner → Cria barco → Upload → Publica  

Avaliação:  
Reserva concluída → Avaliação → Publicação  

---

## 10. Deploy

Variáveis:

SUPABASE_URL  
SUPABASE_KEY  
CLERK_API_KEY  
ASAAS_API_KEY / ASAAS_API_URL / ASAAS_WEBHOOK_TOKEN (ver §34.1)  

---

## 11. Modelagem de Dados — Supabase

### Tabela `users`

```sql
id          uuid primary key                     -- = auth.users.id (FK)
name        text not null
email       text not null unique
cpf_cnpj    text                                 -- CPF do cliente (só dígitos), coletado no cadastro por e-mail
phone       text                                 -- celular em E.164 (ex.: +5511912345678), coletado no cadastro por e-mail
birthday    date
avatar_url  text
endereco_cep          text                       -- endereço opcional (editado em "Minha conta")
endereco_estado_id    integer references estados(id)
endereco_municipio_id integer references municipios(id)
endereco_bairro       text
endereco_logradouro   text
endereco_numero       text
endereco_complemento  text
notif_email_conversas boolean not null default true  -- e-mail (agrupado) de novas conversas
created_at  timestamptz default now()
updated_at  timestamptz default now()
```

`users.id` referencia `auth.users(id) ON DELETE CASCADE`.  
RLS habilitado: usuário lê/atualiza apenas o próprio registro.

`cpf_cnpj` e `phone` são **NULLABLE**: só são preenchidos no cadastro por e-mail em `/entrar` (via `user_metadata` → `setup-cliente`). Contas criadas por SSO (Google/Facebook/Apple) não fornecem esses dados no cadastro e ficam `NULL` até serem completadas em "Minha conta".

Migration: `supabase/migrations/001_create_users_table.sql`  
Migration de migração Clerk→Supabase: `supabase/migrations/20260517_clerk_to_supabase_auth.sql`  
Migration da coluna `phone`: `supabase/migrations/20260719_users_phone.sql`  
Migration das colunas de endereço: `supabase/migrations/20260719b_users_endereco.sql` (todas NULLABLE — endereço é opcional)  
Migration da preferência de notificação: `supabase/migrations/20260719c_users_notif_conversas.sql` (`notif_email_conversas`, default `true`)

Clientes Supabase:
- `createClient()` de `@/lib/supabase/client` — browser, anon key, RLS ativo
- `createClient()` de `@/lib/supabase/server` — Server Components / Route Handlers, SSR com cookies
- `supabaseAdmin` de `@/lib/supabase/admin` — server-only, service role, bypassa RLS

GRANTs da Data API: desde 30/10/2026 o Supabase não concede acesso automático a tabelas novas em `public`. Toda migration que cria tabela deve incluir `GRANT SELECT, INSERT, UPDATE, DELETE ON public.<tabela> TO anon, authenticated, service_role` (e `GRANT USAGE, SELECT` na sequence, se houver identity/serial). O service role ignora RLS, mas não ignora GRANT. A migration `supabase/migrations/20260927_grants_data_api.sql` aplica esses grants a todas as tabelas e sequences já existentes (idempotente; em produção não altera nada, garante apenas que um banco recriado pelas migrations fique acessível).

---

## 12. Painel do Gestor (`/painel`)

Módulo independente do hotsite, acessível apenas por usuários cuja lista de roles inclua `'gestor'` ou `'admin'`.

### Estrutura de rotas

| Rota | Descrição | Auth |
|------|-----------|------|
| `/painel/login` | Landing do proprietário + cadastro/login de gestores (§93) | Pública |
| `/painel/cadastro` | Redireciona para `/painel/login?aba=cadastro` (§93) | Pública |
| `/painel` | Início: primeiros passos, para fazer agora, resumo, agenda (§97) | gestor/admin |
| `/painel/agendamentos` | Listagem/gestão de reservas (Confirmar/Recusar) — ver §20 | gestor/admin |
| `/painel/embarcacoes` | CRUD de embarcações | gestor/admin |
| `/painel/clientes` | Clientes com reserva no gestor + chat (ver §21) | gestor/admin |
| `/painel/documentos` | Documentos da embarcação e habilitações, com validade (§95) | gestor/admin |
| `/painel/documentos/novo` | Envio em 3 passos com leitura automática (§95.4) | gestor/admin |
| `/painel/documentos/[id]/editar` | Edição dos dados / troca do arquivo (§95) | gestor/admin |

> `/painel/usuarios` foi **removida** em 22/10/2026 (listava todas as contas e criava usuários com qualquer papel, inclusive `admin`). A consulta de contas passou para `/administrator/usuarios`, somente leitura — §62.

### Layout responsivo (mobile — Chrome/Safari, Android/iOS)

Breakpoints Tailwind padrão; o painel é "desktop a partir de `lg` (1024px)".

**Shell** (`src/app/painel/(gestao)/layout.tsx`):
- `<MenuMobileProvider>` → `<TutorialProvider>` → `div.painel-shell.flex.h-dvh` (usa `dvh` em vez de
  `100vh`: no Safari/Chrome mobile acompanha a barra de endereço). A coluna de conteúdo é
  `min-w-0 overflow-hidden`; o único scroller é o `<main>` (`overflow-y-auto overflow-x-hidden
  overscroll-contain`, `padding-bottom: env(safe-area-inset-bottom)`).
- `src/components/painel/MenuMobile.tsx` — contexto do menu em telas `< lg`:
  ```ts
  export function MenuMobileProvider(props: { children: React.ReactNode }): JSX.Element;
  export function useMenuMobile(): { aberto: boolean; abrir(): void; fechar(): void; alternar(): void };
  ```
  Fecha sozinho ao trocar de rota (ajuste de estado no render ao mudar `usePathname()`), com `Esc` e
  ao cruzar para `≥ 1024px`; enquanto aberto trava a rolagem do `body`.
- `Sidebar` (`#painel-menu`): `≥ lg` coluna fixa de 260px (como antes); `< lg` **drawer** `fixed`
  (280px, máx. 85vw) que desliza da esquerda (`translate-x` + `visibility` — fechado fica
  `invisible`, fora da ordem de foco), com backdrop navy/50 clicável e botão **X**. Itens com
  `py-3` no mobile (alvo de toque ≥ 44px); nav rolável; rodapé respeita `safe-area-inset-bottom`.
- `Header`: `h-14` no mobile / `h-16` no desktop. `< lg` mostra o botão hambúrguer (`aria-controls=
  "painel-menu"`, `aria-expanded`) + logo (link para `/painel`); o título só aparece `≥ lg`.
- `NotificacoesBell`: dropdown vira `fixed inset-x-3 top-[3.75rem]` no `< sm` (não vaza da tela) e
  lista com `max-h-[60dvh]`.
- `globals.css`: em `(pointer: coarse) and (max-width: 1023px)`, `input/select/textarea` dentro de
  `.painel-shell` ficam com `font-size: 16px` — evita o zoom automático do Safari iOS ao focar.

**Padrões aplicados às telas**
- Raiz das páginas: `p-4 sm:p-6 lg:p-8`; títulos `text-xl sm:text-2xl`; cabeçalho título+ações
  empilha no mobile (`flex-col gap-4 sm:flex-row`), botões de ação centralizados/largura total.
- **Tabelas → cards** abaixo de `md` (768px): Dashboard (últimas solicitações), Embarcações,
  Roteiros, Catálogo, Vendas, Clientes e Receitas renderizam uma `<ul className="md:hidden">` com um
  card por registro (mesmos dados-chave e ações; `AcoesStatusGestor` incluso) e a tabela original
  fica `hidden md:block`. Ordenação por coluna continua só no desktop; busca e paginação valem nos dois.
- Paginação: botões 32px no mobile (`w-8 h-8 sm:w-7 sm:h-7`); "primeira/última página" só `≥ sm`.
- Agendamentos: pendentes aparecem **antes** do calendário (`order-first xl:order-none`, lista com
  `max-h-[22rem]`). Calendário `< md`: visão **Mês** = grade compacta com pontos coloridos por status;
  tocar num dia mostra a lista daquele dia abaixo (`DiaLista`). Visão **Semana** = lista vertical de
  dias. Desktop inalterado.
- Funil de vendas: colunas do kanban em carrossel horizontal com `scroll-snap` (85% da largura no
  celular, 45% no tablet); `≥ lg` volta às 5 colunas.
- Receitas: filtros em 2 colunas (De/Até lado a lado), KPIs 2×N, top clientes sem a coluna de
  contagem no mobile.
- `CalendarioPrecos`: células `h-12` com preço compacto (`brlCurto`: "350", "1,2k") no `< sm`;
  botão "Definir preço deste dia / dos N dias" (`xl:hidden`) rola até o painel do dia
  (`#calendario-precos-dia`). `DisponibilidadePicker`: dias da semana em `grid-cols-7`.
- Formulários: `SectionCard` com `p-4 sm:p-6`; botões Cancelar/Salvar dividem a largura no mobile;
  recuos `ml-8` viram `ml-0 sm:ml-8`. Modais (`CatalogoSelector`, `AcoesStatusGestor`,
  `ConfirmarNovaAnaliseModal`) com `max-h-[90dvh] overflow-y-auto`.
- Alvos de toque de ícones de ação: 40px (`w-10 h-10`) nos cards mobile.

### Dashboard (`/painel`)

> **Substituído em 01/11/2026 pelo Início — ver §97.** O texto abaixo descreve a versão anterior.

`src/app/painel/(gestao)/page.tsx` — Server Component (era template mock `'use client'`; reescrito
com dados reais). Valida sessão (`redirect /painel/login`), chama `concluirReservasVencidas()` e
carrega em paralelo (`Promise.all`, via `supabaseAdmin`, tudo filtrado por `owner_id = user.id`):
`embarcacao (id, status)`, `roteiro (id, ativo)` e `reserva` completa (com embed
`cliente:users!reserva_cliente_id_fkey ( name )`, `order solicitado_em desc`).

- **Cards** (grid 4, cada um é `<Link>` para a seção): Agendamentos pendentes (valor =
  `status='pendente'`; sub = total; alerta âmbar quando > 0), Embarcações (sub = ativas), Roteiros
  (sub = ativos), Clientes (`Set` de `cliente_id`).
- **Gráfico de barras** (HTML/CSS, sem lib): solicitações por mês nos últimos 6 meses — buckets
  montados a partir do mês corrente (`MESES_CURTOS` pt-BR), agregação em memória por
  `solicitado_em`; barra do maior mês em navy (`#0B2447`), demais em slate; contagem acima da barra.
- **Destaque do período:** agrupa reservas da janela por alvo (`tipo:roteiro_id|embarcacao_id`),
  exibe o mais solicitado (nome, % do total da janela, contagem, tipo) com link para
  `/painel/agendamentos`; fallback sem reservas → CTA "Gerenciar roteiros".
- **Últimas solicitações:** tabela com as 6 reservas mais recentes — item + badge de tipo
  (roteiro/embarcação), cliente, data do passeio, pessoas, total estimado (`formatCurrency`),
  status (mapa dos 5 status com cores), solicitada em, link "Detalhes" →
  `/painel/agendamentos/[id]`; header com "Ver todas". Estado vazio com borda tracejada.
- Ícone `Map` do lucide importado como `MapIcon` (evita sombrear o construtor global `Map`).

### Modelo multi-role

Um usuário pode ter mais de uma role com o mesmo e-mail (ex.: `['cliente', 'gestor']`). A fonte da verdade é a tabela Supabase `user_roles` (chave única `(user_id, role)`). Roles são lidas diretamente do banco pelos Server Components — não há cache em JWT (a menos que o Custom Access Token Hook seja habilitado no Supabase Dashboard).

Helpers em `src/lib/roles.ts` (`server-only`):
- `getRolesFromDb(userId)` — lê roles do Supabase via `user_id = auth.uid`.
- `addRole(userId, role)` — upsert idempotente em `user_roles`.
- `checkRoleInDb(userId, roles)` — verifica se o usuário tem pelo menos uma das roles (fonte da verdade).

### Provedores OAuth suportados

| Provedor | Supabase Provider ID | Status        | Origem da foto de perfil          |
|----------|----------------------|---------------|-----------------------------------|
| Google   | `google`             | ✅ Configurado | `*.googleusercontent.com`         |
| Facebook | `facebook`           | ✅ Configurado | `platform-lookaside.fbsbx.com`    |
| Apple    | `apple`              | ✅ Configurado | —                                 |

Configurados no Supabase Dashboard → Authentication → Providers.  
Redirect URI obrigatória: `https://SEU_PROJECT.supabase.co/auth/v1/callback`

**Domínio de retorno (produção):** o `redirectTo` dos três provedores é montado a partir de `NEXT_PUBLIC_APP_URL`, e **não** mais de `window.location.origin` — isso evita que o login social retorne ao domínio `*.vercel.app`. Para o domínio final `https://www.boatzy.app` funcionar, três pontos devem estar alinhados:
- **Vercel** → `NEXT_PUBLIC_APP_URL = https://www.boatzy.app`
- **Supabase** → Authentication → URL Configuration → **Site URL** = `https://www.boatzy.app`
- **Supabase** → **Redirect URLs** (allow list): `https://www.boatzy.app/auth/callback`, `https://www.boatzy.app/painel/auth/callback`, `https://www.boatzy.app/auth/confirm`, `https://www.boatzy.app/painel/auth/confirm`, `http://localhost:3000/auth/confirm` e `http://localhost:3000/painel/auth/confirm` (dev — recuperação de senha do site e do painel)

**Domínios de imagem (`next.config.ts`):** os avatares dos provedores são renderizados com `next/image`, portanto o host precisa estar em `images.remotePatterns`. Liberados: `*.googleusercontent.com`, `*.fbcdn.net` e `platform-lookaside.fbsbx.com` (Facebook entrega a foto de perfil por este último, não por `*.fbcdn.net`). Alterar `next.config.ts` exige reiniciar o servidor de dev.

**Configuração do Facebook (Meta for Developers):** app do tipo Empresa com produto *Login do Facebook*; em *Login do Facebook → Configurações*, a Redirect URI do Supabase deve constar em "URIs de redirecionamento do OAuth válidos"; App ID e App Secret (App settings → Basic) vão em Authentication → Providers → Facebook no Supabase. Em modo de desenvolvimento, só contas com papel no app conseguem logar; publicar exige URL de política de privacidade.

### Vínculo de identidades (mesmo e-mail, múltiplos provedores)

O Supabase Auth faz **vínculo automático de identidades** quando o e-mail é o mesmo **e verificado** pelo provedor: as identidades (`google`, `facebook`, …) apontam para o **mesmo `auth.users.id`**. O código reforça isso — `setup-cliente` e `setup-role` fazem upsert de `public.users` **pela chave `user.id`** (nunca por e-mail), de modo que um mesmo `auth.users.id` sempre mapeia para uma única linha em `public.users` → uma só conta no Boatzy.

Verificação (SQL Editor do Supabase): um único `user_id` com múltiplas linhas em `auth.identities` confirma o vínculo.
```sql
select u.id as user_id, u.email, i.provider
from auth.users u
join auth.identities i on i.user_id = u.id
where u.email = 'EMAIL'
order by i.provider;
```
> ⚠️ `public.users.email` é `NOT NULL UNIQUE`. Caso o vínculo automático não ocorra (ex.: e-mail não verificado pelo provedor), o Supabase criaria um segundo `auth.users` com o mesmo e-mail e o insert em `public.users` violaria a unicidade — hoje esse erro não é tratado em `setup-cliente`/`setup-role`. Confirmado em produção que Google + Facebook com e-mail verificado vinculam corretamente.

Os botões de login social são renderizados pelo componente compartilhado `SocialLoginButtons` (`src/components/auth/SocialLoginButtons.tsx`), usado em `/entrar` e `/painel/login` (`/painel/cadastro` só redireciona desde 26/10/2026). Ele recebe `onProvider(provider)` e gerencia o próprio estado de loading; a prop opcional `compacto` (landing do painel, §93) põe os três botões lado a lado só com o nome do provedor (`aria-label` "Continuar com X"); cada tela monta o `redirectTo` apropriado (site → `/auth/callback`; painel → `/painel/auth/callback`). Todas as telas derivam a URL base de `NEXT_PUBLIC_APP_URL` (helper `baseUrl()` em `/entrar`; constante `APP_URL` no painel), com fallback para `window.location.origin` apenas se a env não estiver definida — assim os três provedores sempre retornam ao domínio de produção.

### Login de Cliente no Site (`/entrar`)

`src/app/entrar/page.tsx` (`'use client'`) — login/cadastro do cliente com email/senha **e** OAuth (Google/Facebook/Apple).

- `redirect_to` (query param) preserva a página de origem.
- **Email/senha:** `signInWithPassword` / `signUp`, depois `window.location.href = /api/auth/setup-cliente?redirect_to=...`.
- **OAuth:** `signInWithOAuth({ provider, options: { redirectTo: `${baseUrl()}/auth/callback?next=/api/auth/setup-cliente?redirect_to=...` } })`, onde `baseUrl()` = `NEXT_PUBLIC_APP_URL ?? window.location.origin`.
- Em qualquer caminho a role resultante é `cliente`.

#### Campos do cadastro por e-mail (celular, CPF e senha forte)

O formulário de **criar conta** (modo `cadastro`) coleta, além de nome/e-mail/senha, o **celular** e o **CPF**. Esses campos **só aparecem no cadastro por e-mail** — o fluxo OAuth não os usa e permanece inalterado.

- **Celular** — componente `src/components/auth/PhoneInput.tsx` (`'use client'`): seletor de país (DDI + bandeira emoji, com busca) + campo de número nacional com máscara por país. A lista de países fica em `src/lib/countries.ts` (Brasil é o padrão, `+55`, máscara `(##) #####-####`). O componente emite `{ e164, valid }` via `onChange`; `valid` exige a quantidade de dígitos da máscara do país (fallback genérico: 8–15 dígitos). O valor final é montado em **E.164** (`dial + dígitos`, ex.: `+5511912345678`).
- **CPF** — `input` com máscara progressiva `000.000.000-00` (`maskCPF`) e validação de dígitos verificadores (`isValidCPF`), ambos em `src/lib/validators.ts`. Rejeita sequências repetidas. Persistido como **só dígitos** em `users.cpf_cnpj`.
- **Senha forte** — `src/lib/validators.ts` exporta `PASSWORD_RULES` (≥8 caracteres, 1 maiúscula, 1 minúscula, 1 número, 1 caractere especial) e `isStrongPassword`. O componente `src/components/auth/PasswordRequirements.tsx` mostra a lista de requisitos abaixo do campo e marca cada regra com um check (verde) em tempo real conforme o usuário digita.
- **Confirmar senha** (29/10/2026) — campo `#confirm-password` logo abaixo dos requisitos (só no modo `cadastro`; estado `confirmPassword`, limpo em `resetForm`), com o próprio botão mostrar/ocultar e `autoComplete="new-password"`. Abaixo dele, `#confirm-password-status` (`aria-live="polite"`): ✓ `Auth.senhasIguais` quando iguais; ✗ `Auth.senhasDiferentes` (borda vermelha, `aria-invalid`) quando diferentes — só depois que a confirmação alcança o tamanho da senha ou após tentar enviar, para não acusar erro no meio da digitação. i18n: `Auth.confirmarSenha`, `confirmarSenhaPlaceholder`, `senhasIguais`, `senhasDiferentes` (pt-BR, en-US, es).
- **Validação no submit:** `handleCadastro` bloqueia o envio (antes de chamar `signUp`) se CPF, celular ou senha forem inválidos ou se a confirmação não for igual à senha, exibindo mensagens específicas; os erros de campo (CPF/celular) só destacam em vermelho após a primeira tentativa (`attemptedSubmit`).
- **Transporte até o banco:** os valores vão em `signUp({ options: { data: { full_name, cpf, phone } } })` → gravados no `user_metadata` do `auth.users` → lidos por `setup-cliente` (após a confirmação de e-mail) e persistidos em `public.users` (`cpf_cnpj`, `phone`) **apenas no insert** do registro.

### Recuperação de senha (site e painel)

Duas superfícies, cada uma com seu próprio trio de rotas (todas públicas — ver `painelPublicRoutes` em `src/proxy.ts` para as do painel; as do site não são protegidas pelo proxy):

| | Site (cliente) | Painel (gestor) |
|---|---|---|
| Solicitar | `/recuperar-senha` | `/painel/recuperar-senha` |
| Confirmar token | `GET /auth/confirm` | `GET /painel/auth/confirm` |
| Definir nova senha | `/redefinir-senha` | `/painel/redefinir-senha` |

Mesmo padrão já usado no OAuth (`/auth/callback` vs `/painel/auth/callback`): **rotas de confirmação separadas por superfície, cada uma com destino fixo** (não um `next` dinâmico por query) — evita que a URL do `redirectTo` (comparada por inteiro contra a allow list do Supabase) varie e quebre a validação.

1. **`/recuperar-senha`** / **`/painel/recuperar-senha`** (`'use client'`) — form de e-mail que chama `resetPasswordForEmail` com `redirectTo` apontando para a rota de confirmação da própria superfície (sem query string). O card de sucesso é **genérico** ("Se existir uma conta para…") mesmo para e-mail inexistente — anti-enumeração de contas (o Supabase também não revela). A versão do site lê `?error=link-invalido` via `useSearchParams` (exige o wrapper `<Suspense>`, mesmo padrão de `/entrar`); a do painel idem. Não redireciona usuário já logado — pessoa logada pode legitimamente redefinir a senha.
2. **`GET /auth/confirm`** / **`GET /painel/auth/confirm`** (`src/app/auth/confirm/route.ts` e `src/app/painel/auth/confirm/route.ts`) — valida o token do e-mail via `verifyOtp({ type, token_hash })` (client SSR compartilhado de `@/lib/supabase/server`), grava a sessão nos cookies e redireciona para o destino fixo da sua superfície (`/redefinir-senha` ou `/painel/redefinir-senha`). Qualquer falha → volta para a tela de solicitação da mesma superfície com `?error=link-invalido`. A versão do site ainda aceita um `next` opcional por query (aceita **apenas caminhos relativos** — guarda anti-open-redirect), mas nada no app o utiliza hoje além do default.
3. **`/redefinir-senha`** / **`/painel/redefinir-senha`** (`'use client'`) — máquina de estados `checking | no-session | form | success`. No mount, `getUser()`: sem sessão → card "Link inválido ou expirado" com CTA para a tela de solicitação da mesma superfície. Com sessão → form nova senha + confirmação (`minLength=6`, validação local de igualdade) → `supabase.auth.updateUser({ password })` → card "Senha redefinida!". Erro de sessão no submit (`session_expired`/`session_not_found`) rebaixa para `no-session`. **Diferença entre as duas:** no site o botão de sucesso leva para `/`; no painel, o botão ("Entrar no Painel") aponta para `GET /api/painel/setup-role` — mesmo endpoint usado após login/cadastro do gestor — garantindo (upsert idempotente) o registro em `users` antes de entrar em `/painel`. Nem ele nem a recuperação de senha atribuem roles (§62).

**Client dedicado com `flowType: 'implicit'` só para `resetPasswordForEmail`** (`src/lib/supabase/reset-password-client.ts`, usado pelas duas telas de solicitação). Os clients padrão (`@/lib/supabase/client` e `server`) usam `@supabase/ssr`, que força `flowType: 'pkce'` (não é configurável — `createBrowserClient.js`/`createServerClient.js` sobrescrevem qualquer `flowType` passado nas options). Se as telas de solicitação usassem esse client compartilhado, o `resetPasswordForEmail` enviaria um `code_challenge` ao Supabase e guardaria o `code_verifier` correspondente em cookie — o token do e-mail viria prefixado com `pkce_` e só poderia virar sessão **no mesmo navegador/perfil** que fez o pedido (via `exchangeCodeForSession`, que lê esse cookie). Isso quebra o caso comum de abrir o e-mail de recuperação em outro navegador, app de e-mail ou dispositivo.

O client dedicado usa `@supabase/supabase-js` puro (não `@supabase/ssr`) com `{ flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }` — sem tocar no client/sessão principal do app. Sem `code_challenge`, o Supabase gera um `token_hash` "puro", validável via `verifyOtp` independentemente de cookies locais, então o link funciona em qualquer navegador ou dispositivo.

Ambas as rotas de confirmação mantêm um fallback defensivo: se algum token chegar prefixado com `pkce_` (não deveria acontecer no fluxo atual), usam `exchangeCodeForSession(token_hash)` em vez de `verifyOtp` — mas nesse caso só funciona no mesmo navegador que originou o pedido.

**Desde 29/10/2026 os e-mails da conta saem pelo Send Email Hook (§98)** — o link abaixo é montado em código
(`linkRecuperacao`, `src/lib/emails/conta.ts`) com o mesmo formato; o template do Dashboard deixa de ser usado
enquanto o hook estiver ligado. Formato (antes no template "Reset Password", Dashboard → Authentication → Emails → Templates):
```html
{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery&next=/redefinir-senha
```
`{{ .RedirectTo }}` (e não `{{ .SiteURL }}`) resolve para a URL que a tela de solicitação passou em `redirectTo` — o mesmo template serve as duas superfícies sem alteração (o `&next=/redefinir-senha` fixo é ignorado por `/painel/auth/confirm`, que sempre redireciona para `/painel/redefinir-senha` independente da query). **A URL do `redirectTo` precisa estar na allow list** (ver "Domínio de retorno" acima, agora com 4 entradas de confirmação); caso contrário o Supabase a substitui silenciosamente pelo Site URL — verificado em teste (`generate_link` com uma URL fora da allow list devolveu o Site URL em vez do `redirect_to` enviado).

**Erros traduzidos** (helpers locais por página, via `error.code` com fallback em mensagem): `over_email_send_rate_limit`/`over_request_rate_limit`, `email_address_invalid`, `same_password`, `weak_password`, `otp_expired` (via redirect de erro das rotas de confirmação).

**Notas de comportamento:**
- A sessão criada pelo recovery é uma sessão completa — após redefinir, o usuário está logado.
- No site, o fluxo não passa por `/api/auth/setup-cliente`; irrelevante para quem já tem conta (role já existe). No painel, o botão de sucesso passa por `/api/painel/setup-role` de propósito, para garantir o registro em `users`; sem a role `gestor`, o painel mostra o pedido de acesso (§62).
- Scanners de e-mail corporativos podem consumir o link via GET antes do usuário (limitação aceita do fluxo GET, adotado pela própria doc do Supabase; mitigação futura: página intermediária com botão de confirmação).
- `src/proxy.ts` inclui `/painel/recuperar-senha` e `/painel/redefinir-senha` em `painelPublicRoutes` (e `/painel/auth/**` já cobria `/painel/auth/confirm`) — sem isso, quem não está logado (o público-alvo da recuperação de senha) seria barrado antes mesmo de ver o formulário.

### Endpoints de atribuição

Ambos são **aditivos** (não substituem roles existentes):

- `GET /api/painel/setup-role`
  1. Lê sessão via `createClient()` SSR.
  2. Upsert do usuário em `users` com `id = auth.uid()`.
  3. **Não concede papel** (desde 22/10/2026): o `gestor` vem da aprovação do pedido pelo admin (§62).
  4. Redireciona para `/painel` (ou o destino guardado), onde quem não é gestor vê o pedido de acesso.

- `GET /api/auth/setup-cliente?redirect_to=/...`
  1. Mesmo fluxo de upsert. **No insert** (primeiro acesso), grava também `cpf_cnpj` e `phone` lidos do `user_metadata` (`user.user_metadata.cpf` / `.phone`) — presentes só no cadastro por e-mail; `NULL` no SSO. No **update** (logins seguintes) esses campos não são tocados, para não sobrescrever dados editados em "Minha conta".
  2. `addRole(userId, 'cliente')`.
  3. Redireciona para `redirect_to` (caminho relativo apenas).

### Callback OAuth

- `/painel/auth/callback` — para OAuth iniciado no painel; após trocar code por session, redireciona para `/api/painel/setup-role`.
- `/auth/callback?next=...` — para OAuth iniciado no site público; redireciona para `next` (geralmente `/api/auth/setup-cliente?redirect_to=...`).

### Verificação de acesso

Layout do painel (`src/app/painel/(gestao)/layout.tsx`) consulta `user_roles` no banco:
```ts
const { data: rows } = await supabaseAdmin.from('user_roles').select('role').eq('user_id', user.id);
const canAccess = roles.includes('gestor') || roles.includes('admin');
```

Usuário sem role adequada vê o componente `SolicitacaoGestor` (§62): formulário de pedido, pedido em análise ou pedido recusado com a observação da equipe.

---

## 13. Modelagem de Dados — Embarcações

Migration: `supabase/migrations/002_create_embarcacao_tables.sql`

### Tabela `estados`

```sql
id         integer primary key          -- código IBGE
uf         char(2) not null
nome       text not null
latitude   numeric
longitude  numeric
regiao     text
```

RLS: leitura pública, escrita apenas via service role.

---

### Tabela `municipios`

```sql
id           integer primary key          -- código IBGE
nome         text not null
latitude     numeric
longitude    numeric
capital      boolean default false
estado_id    integer FK → estados(id)
siafi_id     integer
ddd          integer
fuso_horario text
```

RLS: leitura pública, escrita apenas via service role.

---

### Tabela `embarcacao_tipo` (auxiliar)

```sql
id   uuid primary key default gen_random_uuid()
nome text not null unique
```

Seeds iniciais: Lancha, Iate, Jet Ski, Veleiro, Catamarã, Barco de Pesca, Escuna, Bote.

---

### ~~Tabela `embarcacao_categoria`~~ (removida)

Removida em `supabase/migrations/20260927b_remove_embarcacao_categoria.sql` (27/09/2026), junto com
a coluna `embarcacao.embarcacao_categoria_id` e o índice `embarcacao_categoria_id_idx`. O tipo
(`embarcacao_tipo`) é o único classificador da embarcação.

---

### Tabela `embarcacao`

```sql
id                      uuid primary key default gen_random_uuid()
owner_id                uuid not null FK → users(id)
nome                    text not null
descricao               text
capacidade              integer
comprimento             numeric(6,2)          -- valor como digitado, na unidade abaixo
comprimento_unidade     text not null default 'm'  -- 'm' (metros) | 'pes' (pés); CHECK
quartos                 integer
suites                  integer
tripulacao              integer
embarcacao_tipo_id      uuid FK → embarcacao_tipo(id)
municipio_id            integer FK → municipios(id)
latitude                numeric(10,7)         -- coordenada exata da atracação
longitude               numeric(10,7)
cep                     char(8)
bairro                  text
logradouro              text
logradouro_numero       text
complemento             text
created_at              timestamptz default now()
updated_at              timestamptz default now()
```

RLS:
- service role: acesso total.
- owner autenticado: SELECT / INSERT / UPDATE sobre seus próprios registros.
- público: SELECT (listagem no hotsite).


**Cabines → Quartos** (migration `20260927d_embarcacao_cabines_para_quartos.sql`, pós-deploy): a
coluna `cabines` foi removida (valor copiado para `quartos` onde este estava vazio). O cadastro
não tem mais o campo Cabines; as telas públicas (`EmbarcacaoInfoSection`, `/roteiros/[id]` e
`EmbarcacaoFotosModal`, `/vendas/[id]`) mostram **Quartos**. Grid de "Especificações técnicas" do
form: 3 colunas × 2 linhas — Capacidade (pessoas) · Tripulação · Comprimento / Quartos · Suítes ·
Banheiros (no mobile, 2 colunas com Comprimento em largura total).

**Seção "Localização" do cadastro/edição:** `SectionCard` (local a `NovaEmbarcacaoForm` e
`EditarEmbarcacaoForm`) ganhou a prop opcional `subtitle`, exibida entre parênteses em fonte
normal ao lado do título em caixa alta. Na Localização: "Onde sua embarcação fica a maior parte
do tempo".

**Comprimento em metros ou pés** (migration `20260927c_embarcacao_comprimento_unidade.sql`): o
gestor escolhe a unidade num `<select>` ao lado do campo "Comprimento", no cadastro e na edição
(`NovaEmbarcacaoForm` / `EditarEmbarcacaoForm`; payloads `CriarEmbarcacaoPayload` /
`AtualizarEmbarcacaoPayload` ganharam `comprimento_unidade: ComprimentoUnidade`, validado na
action com fallback `'m'`). Não há conversão: `comprimento` guarda o número digitado e
`comprimento_unidade` diz em que unidade ele está. Registros anteriores ficaram com `'m'` (default).

Helper `src/lib/comprimento.ts` (módulo puro):
- `type ComprimentoUnidade = 'm' | 'pes'`, `COMPRIMENTO_UNIDADES` (opções do select),
  `isComprimentoUnidade(v)`.
- `formatarComprimento(valor, unidade)` → `"8,5 m"`, `"28 pés"`, `"1 pé"` (pt-BR, até 2 casas);
  `null` para vazio/zero.

Toda exibição de comprimento usa o helper: `EmbarcacaoInfoSection` (`/embarcacoes/[id]` e
`/embarcacoes/[id]/roteiros`), detalhe do roteiro `/roteiros/[id]` (card de specs e
`EmbarcacaoFotosModal`), `/vendas/[id]` e `AnuncioVendaCard` (nova prop `comprimentoUnidade`,
preenchida em `/vendas` e `/favoritos`). Todos esses selects incluem `comprimento_unidade`.

---

### Tabela `embarcacao_imagens`

Migration: `supabase/migrations/003_embarcacao_imagens.sql`

```sql
id             uuid primary key default gen_random_uuid()
embarcacao_id  uuid not null FK → embarcacao(id) ON DELETE CASCADE
url_imagem     text not null
titulo         text                    -- legenda exibida no site ("Proa do iate"), máx. 80
principal      boolean not null default false   -- capa nos cards/listagens
ordem          integer not null default 0       -- posição na galeria (0 = primeira)
data_criacao   timestamptz not null default now()
```

`roteiro_imagens` tem a mesma estrutura (`roteiro_id` no lugar de `embarcacao_id`), incluindo
`titulo` e `ordem`.

RLS:
- service role: acesso total.
- público: SELECT.
- owner autenticado: INSERT / UPDATE / DELETE sobre imagens das suas embarcações.

> `data_criacao` foi adicionado também à tabela `embarcacao` (migration 003).

### Galeria de imagens — título e ordem (embarcações e roteiros)

Migration `supabase/migrations/20260927e_imagens_titulo_ordem.sql` (aditiva, **pré-deploy**):
adiciona `ordem` em `embarcacao_imagens` e `roteiro_imagens`, faz o backfill (principal primeiro,
depois `data_criacao` — a ordem que o site já mostrava), zera os títulos que eram nomes de
arquivo (o upload antigo gravava `file.name` em `titulo`) e cria índices `(pai_id, ordem)`.

**Editor (painel):** `src/components/painel/GaleriaImagensEditor.tsx` (client), usado em
`NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`, `NovoRoteiroForm` e `EditarRoteiroForm` (também nas
edições do admin, que reutilizam esses forms).
- Props: `items: GaleriaItem[]`, `onChange(items)`, `disabled?`, `onError?(msg)`, `exemploTitulo?`.
- `GaleriaItem = { key; id?; url; file?; titulo; principal; status?: 'uploading'|'done'|'error' }`
  — a **posição no array é a ordem**; `id` = imagem salva, `file` = nova (enviada no submit).
- `itensDeImagensSalvas(rows)` converte as linhas do banco (ordenadas) em itens.
- Lista vertical: alça de arraste (`@dnd-kit` — mouse, toque com `delay: 80ms`, teclado), setas
  ↑/↓, campo de título (máx. `TITULO_IMAGEM_MAX` = 80), "Tornar principal", remover com
  **Desfazer** (6 s). Sempre há exatamente uma principal quando há fotos.
- Área de envio compacta quando já há fotos. Arquivos > 20 MB são recusados via `onError`.

**Submit:** novo → upload na ordem da lista com `salvarImagem`/`salvarImagemRoteiro({ …, titulo,
principal, ordem })`. Editar → (1) `excluirImagem*` para ids que saíram da lista; (2)
`atualizarImagens(embarcacaoId, [{ id, titulo, ordem, principal }])` /
`atualizarImagensRoteiro(roteiroId, …)` para as salvas (substituem `definirPrincipal*`, removidas);
(3) upload das novas com a sua `ordem`. Títulos passam por `normalizarTituloImagem` no servidor.

**Helper** `src/lib/galeria.ts` (puro): `TITULO_IMAGEM_MAX`, `normalizarTituloImagem`,
`ordenarImagens` (`ordem` asc, principal desempata).

**Site:** `/roteiros/[id]`, `/embarcacoes/[id]`, `/embarcacoes/[id]/roteiros` e `/vendas/[id]`
selecionam `ordem` e ordenam com `ordenarImagens` (antes: principal primeiro). `GaleriaRoteiro`
mostra o título sobre a foto principal do carrossel, sobre as fotos laterais (desktop,
`LegendaLateral`) e em destaque no modal de tela cheia; miniaturas têm `title`/`aria-label`.
`EmbarcacaoFotosModal` (detalhe do roteiro) usa a mesma ordem e mostra o título em faixa com
gradiente. Cards/listagens continuam usando a **principal** como capa.

### Cadastro em etapas (wizard) — embarcação e roteiro

Os quatro formulários (`NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`, `NovoRoteiroForm`,
`EditarRoteiroForm`; o admin reutiliza os de edição) são divididos em etapas — **6 na embarcação**
(Preço e Disponibilidade saíram em 12/10/2026, §39; Documentos entrou em 01/11/2026, §95.10) e **7 no roteiro**. Continua sendo
**um único `<form>`** com um único estado: cada grupo de seções fica num
`<div hidden={etapas.atual !== N}>`, então nada é desmontado ao trocar de etapa (mapa, calendário,
galeria e dados permanecem).

| # | Embarcação (`ETAPAS_EMBARCACAO`) | Roteiro (`ETAPAS_ROTEIRO`) |
|---|---|---|
| 1 | Informações (nome*, tipo, capitão, status) | Informações (nome*, descrição*, embarcação, duração, capacidade, itinerário) |
| 2 | Detalhes (especificações + comodidades + **descrição\*** — desde 01/11/2026, §98.6) | Localização de partida |
| 3 | Localização | Fotos |
| 4 | Fotos | Preço (modelos de cobrança) |
| 5 | Documentos (TIE/TIEM/PRPM e DPEM — §95.10) | Disponibilidade |
| 6 | Revisão | Adicionais (catálogo) |
| 7 | — | Revisão |

Definições e montagem da revisão: `embarcacoes/_components/etapasEmbarcacao.ts`
(`ETAPAS_EMBARCACAO`, `ETAPA_EMB`, `revisaoEmbarcacao`) e `roteiros/_components/etapasRoteiro.ts`
(`ETAPAS_ROTEIRO`, `ETAPA_ROT`, `revisaoRoteiro`).

Componentes compartilhados (`src/components/painel/etapas/`):
- `useEtapas(total, { todasVisitadas?, ids? })` → `{ atual, visitadas, topoRef, ir, restaurar, proxima,
  anterior, ehPrimeira, ehUltima }`. Navegação livre; ao trocar rola até `topoRef`. Na edição todas começam
  visitadas. `ids` habilita link direto por hash (`/painel/roteiros/[id]/editar#preco` — usado
  pelo atalho de preço do `RoteirosGrid`) e o **histórico por etapa** (§107.1): `ir(i)` grava `#id`
  com `history.pushState`, então o voltar do navegador volta de etapa. `ir(i, { historico: false })`
  só troca a etapa (usado ao seguir o hash). `restaurar({ atual, visitadas })` devolve a etapa de um
  rascunho (§107).
- `IndicadorEtapas({ etapas, atual, visitadas, onIr })` — desktop: trilha horizontal clicável
  (✓ concluída, anel = atual, cinza = pendente); celular: etapa atual + barra segmentada + menu
  "Ver etapas".
- `RodapeEtapas` — rodapé `sticky bottom-0`: progresso, Voltar, Pré-visualizar, Próximo e o único
  `type="submit"`. `modo="novo"`: avança e publica na última etapa ("Publicar embarcação/roteiro").
  `modo="editar"`: **"Salvar alterações" em qualquer etapa** + avançar como botão secundário.
  No celular, Voltar/Pré-visualizar viram ícones de 48 px. Prop opcional `status` (ReactNode):
  linha discreta acima dos botões — usada pelo `StatusRascunho` (§107.4).
- `RevisaoChecklist({ itens: ItemRevisao[] })` — `status: 'ok' | 'aviso' | 'erro'` + "Editar"
  (vai à etapa). Avisos não bloqueiam (ex.: menos de 5 fotos, sem preço, sem ponto no mapa).

Etapa Revisão: checklist + **card real da busca** (`EmbarcacaoCard` / `RoteiroCard`, dentro de
`<div inert>`) + botão Pré-visualizar.

Validação: os campos obrigatórios não usam mais o atributo `required` (um campo obrigatório
numa etapa oculta bloquearia o envio sem aviso). O `handleSubmit` valida (embarcação: nome;
roteiro: nome e descrição), mostra o erro e leva à etapa 1. `Enter` em um `<input>` não envia o
formulário (`bloquearEnter` no `onKeyDown` do form).

Removidos: atalhos com scroll-spy dos roteiros (`SECOES_ROTEIRO`) e o banner de pré-visualização no
topo dos forms (o botão agora fica no rodapé e na Revisão).

### Pré-visualização da publicação (embarcação e roteiro)

Botão **"Pré-visualizar"** no rodapé fixo das etapas (`RodapeEtapas`) e na etapa Revisão
(`src/components/preview/BotaoPreview.tsx`) de `NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`, `NovoRoteiroForm` e `EditarRoteiroForm` (e nas
edições do admin, que reutilizam os forms). Mostra a página pública com os dados **ainda não
salvos** (inclusive fotos novas, como URLs `blob:`).

**Fonte única do layout.** O conteúdo das páginas públicas foi extraído para views sem hooks nem
imports de servidor, usadas tanto pela página real quanto pela prévia:
- `src/app/embarcacoes/[id]/_components/EmbarcacaoDetalheView.tsx` — `EmbarcacaoDetalheDados` +
  `{ avaliacoes, ehDono, datasBloqueadas, initialData?, initialFlex?, initialPessoas? }`.
- `src/app/roteiros/[id]/_components/RoteiroDetalheView.tsx` — `RoteiroDetalheDados` +
  `{ avaliacoes, ehDono, isFavorito, datasBloqueadas, vagasPessoaOcupadas, initial* }`.
- `/embarcacoes/[id]/page.tsx` e `/roteiros/[id]/page.tsx` agora só buscam dados e renderizam
  `Header` + view + `Footer`. Qualquer mudança de layout feita na view vale para a prévia.

**Rotas de prévia** `/painel/preview/embarcacao` e `/painel/preview/roteiro` (protegidas pelo
proxy do painel, `noindex`, sem sidebar): `Header` + `PreviewReceptor` + `Footer`.
`PreviewReceptor` (`src/app/painel/preview/_components/`) faz o handshake e renderiza a view com
avaliações vazias, sem favorito e `ehDono = false`.

**Protocolo** (`src/components/preview/mensagens.ts`, `postMessage` mesma origem): iframe envia
`boatzy:preview-pronto`; o pai responde `boatzy:preview-dados` com
`PreviewDados = { tipo: 'embarcacao', embarcacao } | { tipo: 'roteiro', roteiro, datasBloqueadas }`.
A prévia da embarcação renderiza `EmbarcacaoDetalheView` (galeria + informações + carrossel de
roteiros, vazio na prévia) — o mesmo layout de `/embarcacoes/[id]/roteiros` (§39).

**Modal** `PreviewPublicacaoModal` (`src/components/preview/`): tela cheia, alterna
**Computador / Celular** (iframe com 392 px de largura em moldura de celular — breakpoints reais
do site); barra de navegador fictícia no modo computador; Esc fecha. Em telas < 1024 px abre em
modo celular e o seletor fica oculto abaixo de `md`.

**Montagem dos dados** (`src/components/preview/montar.ts`): `montarPreviewEmbarcacao` e
`montarPreviewRoteiro` convertem o estado do form (strings/ids/`GaleriaItem`) nas estruturas das
views, espelhando as derivações das actions (duração via `duracaoParaHoras`/`duracaoTexto`,
diária mínima ≥ 1, valores só com o modelo ativo, catálogo com `valor_customizado`).
A embarcação vinculada ao roteiro vem de `buscarEmbarcacaoParaPreview(embarcacaoId)`
(`src/lib/preview-actions.ts`, server action; gestor só as próprias, admin qualquer uma) e fica
em cache enquanto a seleção não muda.

**Ações desativadas na prévia:** contexto `ModoPreview` (`src/components/preview/ModoPreview.tsx`,
`useModoPreview()`); `BookingCard` valida normalmente mas não navega
para `/reservas/novo`; `RoteiroAcoes` não favorita nem abre o compartilhar; o receptor bloqueia
cliques em qualquer `<a href>` (header, voltar, chat). Em todos os casos aparece o aviso
"Pré-visualização — ações e links ficam desativados". Fora da prévia não há provider (sem efeito).

### Upload de imagens (embarcações e roteiros)

As imagens são enviadas ao Cloudflare R2 pelas rotas:
- `POST /api/painel/embarcacoes/upload` e `POST /api/painel/embarcacoes/presigned-url`
- `POST /api/painel/roteiros/upload`

**Limites de arquivo** centralizados em `src/lib/upload.ts` (módulo neutro, importado tanto pelas rotas de API quanto pelos formulários no client):
- `MAX_IMAGE_SIZE_MB = 20` / `MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024` — tamanho máximo por arquivo: **20 MB**.
- `MAX_IMAGE_SIZE_ERROR` — mensagem exibida ao usuário quando o arquivo excede o limite (`"O arquivo não pode ser maior que 20 MB."`).

Validação em duas camadas:
- **Client** (`addFiles` nos formulários de cadastro/edição de embarcação e roteiro): arquivos acima do limite são descartados antes do upload e a mensagem `MAX_IMAGE_SIZE_ERROR` é exibida no banner de feedback do formulário.
- **Servidor** (rotas acima): rejeitam com `400` e a mesma mensagem caso o `size`/`file.size` exceda `MAX_IMAGE_SIZE_BYTES`.

Tipos permitidos: `image/jpeg`, `image/png`, `image/webp` (a rota de presigned-url também aceita `image/gif`).

---

## 14. Taxas da Plataforma

Migrations: `supabase/migrations/004_taxas_plataforma.sql` (modelagem — `taxa_plataforma`,
`usuario_taxa`, `get_taxa_usuario`) e `supabase/migrations/20260812e_taxas_reserva.sql` (liga a
reserva na taxa real — ver nota "OBRIGATÓRIO" abaixo).

### Tabela `taxa_plataforma` (singleton)

```sql
id           uuid primary key default gen_random_uuid()
taxa_percent numeric(5,2) not null check (taxa_percent between 0 and 100)
descricao    text
singleton    boolean not null default true unique check (singleton = true)  -- garante 1 linha
created_at   timestamptz not null default now()
updated_at   timestamptz not null default now()
```

Seed inicial: `10.00` (10%), nunca consumido pelo app. A migration `20260812e_taxas_reserva.sql`
atualiza o registro para `12.00` (o valor que já era cobrado via constante hardcoded — ver nota
abaixo) no momento em que a reserva passa a ler daqui de verdade, para não mudar preço de ninguém.
Editável em `/administrator/taxas` (ver §25.10).

RLS:
- service role: acesso total.
- público: SELECT (necessário para exibir a taxa no checkout/hotsite).

---

### Tabela `usuario_taxa`

```sql
id             uuid primary key default gen_random_uuid()
user_id        uuid not null unique FK → users(id) ON DELETE CASCADE
taxa_percent   numeric(5,2) not null check (taxa_percent between 0 and 100)
ativo          boolean not null default true
data_validade  date                    -- null = sem expiração; preenchido = expira no final do dia
observacao     text
created_at     timestamptz not null default now()
updated_at     timestamptz not null default now()
```

RLS:
- service role: acesso total.
- usuário autenticado: SELECT sobre seu próprio registro.

Gerenciada em `/administrator/taxas` (ver §25.10) — um registro por gestor (`UNIQUE(user_id)`),
criado/editado/removido via `upsert`/`delete` nas server actions do módulo. Vazia até a
implementação deste módulo (nenhum gestor teve taxa específica antes disso).

---

### Função `get_taxa_usuario`

```sql
public.get_taxa_usuario(p_user_id uuid) → numeric(5,2)
```

Resolve a taxa efetiva de um usuário com a seguinte lógica:

```
SE existe usuario_taxa onde
     user_id = p_user_id
     AND ativo = true
     AND (data_validade IS NULL OR data_validade >= CURRENT_DATE)
ENTÃO retorna usuario_taxa.taxa_percent
SENÃO retorna taxa_plataforma.taxa_percent
```

> **OBRIGATÓRIO:** todo cálculo de reserva no backend e qualquer exibição de taxa no frontend **deve** consultar essa função. Nunca hardcode o valor da taxa. Implementado via o helper `src/lib/taxas.ts`
> (`getTaxaEfetiva(ownerId)`, `server-only`) — chamado a partir do **dono (gestor) do roteiro/embarcação** sendo reservado, nunca do cliente que reserva. Consumido em `reservas/novo` (resumo/`ConfirmarReserva`)
> e `reservas/novo/actions.ts` (`resolverAlvo`, cálculo autoritativo — ver §20.1/§20.3). Antes desta implementação, esses pontos tinham `SERVICE_FEE_RATE = 0.12`
> hardcoded e duplicado, sem nunca ler esta função — histórico preservado no git.
>
> **`BookingCard`/`EmbarcacaoBookingCard` deixaram de exibir e de buscar essa taxa** (ver §20.2c) —
> a página de detalhe (roteiro/embarcação) mostra só "Diária" + "Adicionais" → "Valor estimado", sem
> a linha "Taxa de serviço"; ela só aparece, com o valor e o total finais, na confirmação
> (`/reservas/novo`), que já a recalculava de forma independente e autoritativa no servidor.

**Exemplo de uso no backend (Supabase RPC):**

```ts
const { data } = await supabaseAdmin.rpc('get_taxa_usuario', {
  p_user_id: dbUserId,
});
const taxaPercent: number = data; // ex.: 8.50
```

**Exemplo de uso direto no SQL (ao criar reserva):**

```sql
SELECT public.get_taxa_usuario('uuid-do-usuario') AS taxa;
```

---

## 15. Precificação Dinâmica de Embarcações

> ⛔ **Sem uso desde 12/10/2026 (§39):** o cadastro de embarcação não tem mais o step Preço e nenhuma
> tela/consulta lê `embarcacao.preco_base`, `embarcacao_preco_regra` ou `get_preco_embarcacao`.
> Estrutura mantida no banco (sem DROP). Preço existe só no roteiro (§33/§36).

Migration: `supabase/migrations/006_embarcacao_precificacao.sql`

### Coluna `preco_base` em `embarcacao`

```sql
preco_base  numeric(10,2)   -- valor padrão por dia; null = sem preço definido
```

Fallback quando nenhuma regra ativa se aplicar à data pesquisada.

---

### Tabela `embarcacao_preco_regra`

```sql
id                  uuid primary key
embarcacao_id       uuid not null FK → embarcacao(id) ON DELETE CASCADE
nome                text not null          -- ex: "Fim de Semana", "Verão 2025"
valor               numeric(10,2) not null
tipo                preco_regra_tipo       -- 'dia_semana' | 'periodo_anual' | 'data_fixa'
prioridade          integer default 0      -- desempate entre regras do mesmo tipo (maior vence)
ativo               boolean default true

-- tipo = 'dia_semana'
dias_semana         integer[]              -- 0=dom … 6=sab

-- tipo = 'periodo_anual'
periodo_mes_inicio  integer                -- 1–12
periodo_dia_inicio  integer                -- 1–31
periodo_mes_fim     integer
periodo_dia_fim     integer

-- tipo = 'data_fixa'
data_inicio         date
data_fim            date

created_at / updated_at
```

Constraints CHECK garantem que os campos corretos para cada `tipo` estejam preenchidos.

#### Camadas de prioridade (maior → menor)

| Camada | tipo | Exemplo |
|--------|------|---------|
| 1ª | `data_fixa` | Réveillon 29/12–02/01: R$ 3.000 |
| 2ª | `periodo_anual` | Verão (01/12–28/02): R$ 2.000 |
| 3ª | `dia_semana` | Sábado e domingo: R$ 1.500 |
| 4ª | — | `preco_base`: R$ 1.000 |

Dentro do mesmo tipo, `prioridade DESC` quebra empates.

#### Suporte a períodos que cruzam o ano

O tipo `periodo_anual` detecta automaticamente cruzamento de ano (ex: dezembro → março) comparando `inicio_mmdd` vs `fim_mmdd`. O campo `mmdd = mes * 100 + dia` é calculado na função, sem coluna extra.

RLS:
- service role: acesso total.
- owner autenticado: SELECT / INSERT / UPDATE / DELETE sobre regras das suas embarcações.
- público: SELECT (exibição de preço no hotsite).

---

### Função `get_preco_embarcacao`

```sql
public.get_preco_embarcacao(p_embarcacao_id uuid, p_data date) → numeric(10,2)
```

Resolve o preço efetivo de uma embarcação para uma data específica percorrendo as camadas em ordem de prioridade. Retorna `NULL` se `preco_base` também for nulo.

**OBRIGATÓRIO:** toda exibição de preço no frontend e todo cálculo de reserva no backend devem chamar essa função. Nunca leia `preco_base` diretamente para exibir ao usuário.

**Exemplo de uso no backend (Supabase RPC):**
```ts
const { data: preco } = await supabaseAdmin.rpc('get_preco_embarcacao', {
  p_embarcacao_id: embarcacaoId,
  p_data: '2025-12-31',         // date da reserva desejada
});
// preco: 3000.00 (regra data_fixa de Réveillon)
```

**Exemplo de uso na listagem (múltiplas embarcações):**
```ts
const { data: precos } = await supabaseAdmin.rpc('get_precos_embarcacoes', {
  p_embarcacao_ids: ids,         // uuid[]
  p_data: searchDate,
});
// precos: [{ embarcacao_id, preco_efetivo }, ...]
```

### Função `get_precos_embarcacoes`

```sql
public.get_precos_embarcacoes(p_embarcacao_ids uuid[], p_data date)
  → TABLE (embarcacao_id uuid, preco_efetivo numeric(10,2))
```

Batch da função anterior. Use na tela de busca do hotsite para resolver preços de todas as embarcações listadas em uma única chamada RPC.

---

## 15-B. Disponibilidade (Roteiro e Embarcação)

Migrations: `supabase/migrations/015_roteiro_disponibilidade.sql` (roteiro) e `supabase/migrations/016_embarcacao_disponibilidade.sql` (embarcação).

> ⛔ **Sem uso desde 12/10/2026 (§39):** a parte de **embarcação** (`embarcacao.disponibilidade_dias_semana` e
> `embarcacao_disponibilidade_bloqueio`) não é mais editada nem lida. Continua valendo o
> **bloqueio por reserva confirmada** pela embarcação (recurso compartilhado entre roteiros).

O mesmo modelo se aplica a **roteiro** e **embarcação** — as descrições abaixo usam `roteiro` como exemplo; para embarcação, troque `roteiro` por `embarcacao` e `roteiro_disponibilidade_bloqueio` por `embarcacao_disponibilidade_bloqueio` (coluna `embarcacao_id` no lugar de `roteiro_id`).

Modelo escolhido: **recorrência semanal + bloqueio de datas pontuais**, granularidade de **dia inteiro**, capacidade **exclusiva (1 reserva por dia)**.

### Coluna `disponibilidade_dias_semana` em `roteiro` / `embarcacao`

```sql
disponibilidade_dias_semana smallint[]   -- dias da semana que opera (0=Dom..6=Sáb)
```

- `NULL` ou vazio = **sem restrição de dia da semana** (disponível todos os dias, sujeito apenas aos bloqueios). Garante retrocompatibilidade com roteiros já cadastrados.
- Preenchido = o roteiro só fica disponível nos dias da semana listados.
- A action grava `null` quando o array vem vazio (não persiste `{}`).

### Tabela `roteiro_disponibilidade_bloqueio`

```sql
id          uuid PK
roteiro_id  uuid FK → roteiro ON DELETE CASCADE
data        date NOT NULL          -- data bloqueada (exceção)
motivo      text                   -- opcional (reservado para uso futuro)
created_at  timestamptz
UNIQUE (roteiro_id, data)
```

RLS: `service_role` total; `public_read` (SELECT liberado); owner pode INSERT/DELETE nos bloqueios dos seus roteiros/embarcações (via `EXISTS` em `roteiro`/`embarcacao` com `owner_id = auth.uid()`).

### Regra de disponibilidade efetiva (frontend)

Uma data está **indisponível** quando:
1. `disponibilidade_dias_semana` está definido **e** o dia da semana da data **não** está incluído; **ou**
2. a data consta em `roteiro_disponibilidade_bloqueio`.

> Capacidade exclusiva (1 reserva **confirmada** por dia) é aplicada automaticamente a partir das
> reservas já persistidas — ver "Bloqueio por reserva confirmada" logo abaixo.

### Bloqueio por reserva confirmada (embarcação como recurso compartilhado)

Além da disponibilidade manual acima, uma data fica **automaticamente indisponível** quando já
existe uma **reserva confirmada** que a ocupa — a embarcação é o recurso físico realmente escasso
(pode atender vários roteiros), então uma reserva confirmada em qualquer um deles, ou uma reserva
direta da embarcação, bloqueia a data nos demais. Só `status = 'confirmada'` bloqueia; `pendente`
não bloqueia nada (várias solicitações pendentes podem coexistir até o gestor decidir).

> **Desde 17/10/2026 (§48)** os índices únicos viraram restrições **EXCLUDE por intervalo de datas**
> (`reserva_embarcacao_periodo_ocupado_excl` / `reserva_roteiro_periodo_ocupado_excl`, btree_gist,
> erro 23P01): o intervalo inteiro de uma reserva Por Diária passa a contar, não só `data_reserva`.

> **Desde a Fase 1.2 de pagamentos (migration `20260930d_reserva_pagamento.sql`)** a reserva
> **aguardando pagamento** também segura a data: os índices viraram
> `reserva_embarcacao_data_ocupada_uniq` / `reserva_roteiro_data_ocupada_uniq`
> (`WHERE status IN ('confirmada','aguardando_pagamento')`) e `src/lib/reservas.ts` usa
> `STATUS_QUE_OCUPAM_DATA` nas consultas de disponibilidade. Ver §34.11.

- **Camada de banco** (`supabase/migrations/20260721_reserva_bloqueio_confirmada.sql`): dois
  índices únicos parciais em `reserva` — `reserva_embarcacao_data_confirmada_uniq
  (embarcacao_id, data_reserva) WHERE status='confirmada'` e `reserva_roteiro_data_confirmada_uniq
  (roteiro_id, data_reserva) WHERE status='confirmada'`. O segundo é necessário mesmo quando o
  roteiro tem embarcação vinculada: `reserva.embarcacao_id` é um **snapshot** do momento da
  solicitação (como `item_nome`/`preco_base`) e `atualizarRoteiro` permite trocar/remover a
  embarcação vinculada a qualquer momento sem validação — sem esse segundo índice, um roteiro
  religado a outra embarcação depois de já ter reserva confirmada ficaria sem proteção.
- **Camada de leitura** — `src/lib/reservas.ts`: `getDatasReservadasEmbarcacao(embarcacaoId)`
  (reserva direta OU de qualquer roteiro que usa a embarcação) e
  `getDatasReservadasRoteiro({ roteiroId, embarcacaoId })` (protege sempre o roteiro por
  `roteiro_id` +, quando há vínculo atual, também por `embarcacao_id`). As páginas
  `/roteiros/[id]` e `/embarcacoes/[id]` mesclam o resultado ao array `datasBloqueadas` que já
  existia (bloqueios manuais) antes de passar para `BookingCard`/`EmbarcacaoBookingCard` — nenhuma
  mudança nesses dois componentes, que já tratam a lista como opaca.
- **Camada de escrita:** `criarReserva` (`src/app/reservas/novo/actions.ts`) recusa a solicitação
  se a data já estiver confirmada para a embarcação/roteiro; `responderReserva`
  (`src/app/painel/(gestao)/agendamentos/actions.ts`, usada por `confirmarReserva`) roda a mesma
  checagem antes de confirmar (usando o **vínculo atual** do roteiro via embed `roteiro (
  embarcacao_id )`, não o snapshot da própria reserva) e trata `error.code === '23505'` do
  `UPDATE` como rede de segurança contra corrida concorrente.
- **Aviso visual (painel):** `/painel/agendamentos/[id]` mostra um banner de alerta acima de
  `ReservaAcoes` quando a reserva pendente exibida já está em conflito com outra confirmada — a
  ação de recusar continua manual (decisão de produto: avisar, não recusar automaticamente).

### Painel (cadastro/edição)

- **Removido em 17/10/2026 (§48):** a disponibilidade do roteiro passou para o calendário da etapa "Preço e disponibilidade" (`CalendarioPrecos`); `salvarBloqueiosRoteiro` virou `salvarDisponibilidadeRoteiro` e `roteiro_disponibilidade_bloqueio` virou `roteiro_disponibilidade_dia`.
- Componente `src/components/painel/DisponibilidadePicker.tsx`: chips de dias da semana + mini-calendário para marcar/desmarcar bloqueios + lista de datas bloqueadas (props genéricas: `diasSemana`, `bloqueios` e callbacks). Seleção em lote desde 12/10/2026 — ver §40.
- Usado nos forms `NovoRoteiroForm`/`EditarRoteiroForm` (seção "Disponibilidade"). Os forms de embarcação deixaram de usá-lo (§39).
- Server actions:
  - Roteiro: `criarRoteiro`/`atualizarRoteiro` gravam `disponibilidade_dias_semana`; `salvarBloqueiosRoteiro(roteiroId, datas[])`.
  - Embarcação: removido em §39 (`salvarBloqueiosEmbarcacao` não existe mais; `criarEmbarcacao`/`atualizarEmbarcacao` não gravam `disponibilidade_dias_semana`).
  - Substitui o conjunto de bloqueios (delete-all + insert). Datas trafegam como `'yyyy-mm-dd'`.

### Hotsite (calendário público)

- `DatePicker` (`src/components/home/search/DatePicker.tsx`) recebe prop opcional `isDateDisabled?: (date: Date) => boolean`; datas indisponíveis aparecem riscadas e não clicáveis (além das datas passadas).
- **Roteiro:** `BookingCard` recebe `diasOperacao` e `datasBloqueadas`, monta `isDateDisabled` e repassa ao `DatePicker`. A página `/roteiros/[id]` inclui `disponibilidade_dias_semana` e `roteiro_disponibilidade_bloqueio ( data )` na query.
- **Embarcação:** não tem mais calendário público — `EmbarcacaoBookingCard` foi removido (§39).

---

## 15-C. Status (ativação) de Embarcação e Roteiro

> **Substituído (13/10/2026) pela §45 — Pipeline de aprovação de publicações.** O toggle e o cascade descritos abaixo não existem mais: `roteiro.ativo` passou a ser derivado por trigger e todo status muda por `transicionar_publicacao`.

Migration: `supabase/migrations/019_roteiro_ativo.sql` (coluna `roteiro.ativo`). Embarcação já tinha `status` (`ativo` | `inativo` | `em_manutencao`, migration 005).

### Modelo

- `embarcacao.status` controla a visibilidade da embarcação no hotsite (`buscar_embarcacoes` filtra `status = 'ativo'`).
- `roteiro.ativo boolean NOT NULL DEFAULT true` controla a do roteiro (`buscar_roteiros` filtra `ativo = true`).

### Toggle no painel + cascade

- **Grid** `src/app/painel/(gestao)/embarcacoes/_components/EmbarcacoesGrid.tsx`: a coluna **Status** é um *switch* ativo/inativo. A listagem carrega os roteiros vinculados via embed `roteiro ( id, nome )`. Coluna **Roteiros** (ordenável) com a contagem desse embed — ver §42.
- **Server action** `alternarStatusEmbarcacao(embarcacaoId, 'ativo' | 'inativo')` (`src/app/painel/(gestao)/embarcacoes/actions.ts`):
  - Valida auth + role (`gestor`/`admin`) + posse.
  - Atualiza `embarcacao.status`.
  - **Cascade simétrico:** `UPDATE roteiro SET ativo = (novoStatus = 'ativo') WHERE embarcacao_id = :id`. Desativar a embarcação desativa os roteiros vinculados; reativar reativa.
  - `revalidatePath('/painel/embarcacoes')` e `/painel/roteiros`.
- **Confirmação:** desativar abre um modal listando os roteiros vinculados que ficarão inativos. Reativar é direto.

### Toggle no grid de roteiros

- **Grid** `src/app/painel/(gestao)/roteiros/_components/RoteirosGrid.tsx`: coluna **Status** com o mesmo *switch* ativo/inativo. Roteiro é "folha" (sem dependentes), então o toggle é **direto nos dois sentidos**, sem modal nem cascade.
- **Server action** `alternarStatusRoteiro(roteiroId, ativo)` (`src/app/painel/(gestao)/roteiros/actions.ts`): valida auth + role + posse, atualiza `roteiro.ativo` e `revalidatePath('/painel/roteiros')`.
- O status do roteiro pode divergir do cascade da embarcação (controle independente do gestor).

### Bloqueio de acesso direto

As páginas públicas de detalhe retornam **404** para itens inativos: `/embarcacoes/[id]` filtra `status = 'ativo'`; `/roteiros/[id]` filtra `ativo = true`.

---

## 16. Localização Geográfica (Google Maps)

Migration: `supabase/migrations/010_embarcacao_coordenadas.sql`

Colunas adicionadas em `embarcacao`: `latitude numeric(10,7)`, `longitude numeric(10,7)`.

### Integração no formulário

- Pacote: `@react-google-maps/api`
- Variável de ambiente: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
- APIs Google habilitadas: Maps JavaScript API, Geocoding API, Places API
- Componente `MapaPicker` (`_components/MapaPicker.tsx`): renderiza mapa interativo com marcador arrastável.
- Fluxo: ao preencher o CEP, o endereço é geocodificado automaticamente e o marcador é posicionado. O usuário pode clicar ou arrastar o marcador para o ponto exato de atracação.

---

## 17. Comodidades de Embarcações

Migration: `supabase/migrations/007_comodidades.sql`

### Tabela `comodidade` (catálogo)

```sql
id    uuid primary key default gen_random_uuid()
nome  text not null unique
```

Seeds iniciais (histórico — catálogo vigente em §17.3): Churrasqueira, TV com Satélite, Internet WiFi, Ar-Condicionado, Cozinha Completa, Som Ambiente, Jet Ski incluso, Prancha de Stand Up, Equipamento de Mergulho, Geladeira, Banheiro a bordo, Toldo/Cobertura, Âncora, GPS Náutico, Salva-vidas completo.

RLS: leitura pública; escrita apenas via service role.

---

### Tabela `embarcacao_comodidades` (ligação N:N)

```sql
id              uuid primary key default gen_random_uuid()
embarcacao_id   uuid not null FK → embarcacao(id) ON DELETE CASCADE
comodidade_id   uuid not null FK → comodidade(id) ON DELETE CASCADE
UNIQUE (embarcacao_id, comodidade_id)
```

RLS:
- service role: acesso total.
- público: SELECT.
- owner autenticado: INSERT / DELETE sobre comodidades das suas embarcações.

---

### Server Actions

- `getComodidades()` — lista todas as comodidades ordenadas por nome.
- `salvarComodidades(embarcacaoId, comodidadeIds[])` — insere os vínculos em `embarcacao_comodidades`.

### UI

Seção "Comodidades" no formulário de cadastro de embarcação: chips clicáveis (toggle). Comodidades selecionadas são salvas após a criação da embarcação e das regras de preço.

---

## 17.1 Equipamentos de Segurança de Embarcações

Migration: `supabase/migrations/20261010_equipamentos_seguranca.sql`

### Tabela `equipamentos_seguranca` (catálogo)

```sql
id    uuid primary key default gen_random_uuid()
nome  text not null unique
```

Seeds iniciais (histórico — catálogo vigente em §17.3): Colete Salva-Vidas, Boia Circular, Sinalizador de Fumaça, Sinalizador Luminoso, Extintor de Incêndio, Âncora e Corrente, Kit de Primeiros Socorros, Bote Salva-Vidas, Rádio VHF, EPIRB (Radiobaliza), Espelho de Sinalização, Apito de Neblina, Lanterna Estanque, Cabo de Reboque, Bomba de Porão, Cinto de Segurança Náutico, Mapa Náutico, Compasso, GPS, Detector de Monóxido de Carbono.

RLS: leitura pública; escrita apenas via service role. GRANTs para `anon`, `authenticated`, `service_role`.

---

### Tabela `embarcacao_equipamentos_seguranca` (ligação N:N)

```sql
id                        uuid primary key default gen_random_uuid()
embarcacao_id             uuid not null FK → embarcacao(id) ON DELETE CASCADE
equipamento_seguranca_id  uuid not null FK → equipamentos_seguranca(id) ON DELETE CASCADE
UNIQUE (embarcacao_id, equipamento_seguranca_id)
```

RLS:
- service role: acesso total.
- público: SELECT.
- owner autenticado: INSERT / DELETE sobre equipamentos das suas embarcações.

GRANTs para `anon`, `authenticated`, `service_role`.

---

### Server Actions

- `getEquipamentosSeguranca()` — lista todos os equipamentos ordenados por nome (`novo/actions.ts`).
- `salvarEquipamentosSeguranca(embarcacaoId, equipamentoIds[])` — insere os vínculos em `embarcacao_equipamentos_seguranca` (`novo/actions.ts`).
- `atualizarEquipamentosSeguranca(embarcacaoId, equipamentoIds[])` — substitui o conjunto de vínculos (`[id]/editar/actions.ts`).

### UI — Painel

Seção "Equipamentos de Segurança" no Step **Detalhes** do formulário de embarcação (cadastro e edição), posicionada **acima** da seção "Comodidades". Chips clicáveis com toggle. Ícone `ShieldCheck`.

### UI — Hotsite

Seção "Equipamentos de Segurança" na página de detalhe da embarcação (`EmbarcacaoItensSection`, em `EmbarcacaoInfoSection.tsx`), exibida **antes** de "Comodidades a bordo". Grid 3 colunas com ícone `CheckCircle2` em azul. Exibida somente quando há ao menos um equipamento vinculado.

---

## 17.2 Acessórios de Embarcações

Migration: `supabase/migrations/20261011_acessorios.sql`. Mesma arquitetura de §17.1 (catálogo +
tabela de ligação N:N), aplicada a acessórios de lazer e uso a bordo.

### Tabela `acessorios` (catálogo)

```sql
id    uuid primary key default gen_random_uuid()
nome  text not null unique
```

Seeds iniciais (histórico — catálogo vigente em §17.3): Prancha de Stand Up Paddle, Caiaque, Prancha de Surf, Boia Rebocável, Banana Boat,
Wakeboard, Esqui Aquático, Kit de Snorkel, Equipamento de Mergulho, Vara de Pesca, Churrasqueira,
Cooler / Caixa Térmica, Caixa de Som Bluetooth, Toalhas, Escada de Mergulho, Plataforma de Banho,
Tenda de Sol / Toldo, Rede de Descanso, Carregador USB, Iluminação Subaquática.

RLS: leitura pública; escrita apenas via service role. GRANTs para `anon`, `authenticated`,
`service_role`.

---

### Tabela `embarcacao_acessorios` (ligação N:N)

```sql
id             uuid primary key default gen_random_uuid()
embarcacao_id  uuid not null FK → embarcacao(id) ON DELETE CASCADE
acessorio_id   uuid not null FK → acessorios(id) ON DELETE CASCADE
UNIQUE (embarcacao_id, acessorio_id)
```

Índice `ea_embarcacao_idx (embarcacao_id)`.

RLS:
- service role: acesso total.
- público: SELECT.
- owner autenticado: INSERT / DELETE sobre acessórios das suas embarcações.

GRANTs para `anon`, `authenticated`, `service_role`.

---

### Server Actions

- `getAcessorios()` — lista todos os acessórios ordenados por nome (`novo/actions.ts`).
- `salvarAcessorios(embarcacaoId, acessorioIds[])` — insere os vínculos em `embarcacao_acessorios`
  (`novo/actions.ts`).
- `atualizarAcessorios(embarcacaoId, acessorioIds[])` — substitui o conjunto de vínculos
  (`[id]/editar/actions.ts`).

Helper de leitura: `getTodosAcessorios()` em `src/lib/acessorios.ts` (`server-only`).

### UI — Painel

Seção "Acessórios da Embarcação" no Step **Detalhes** do formulário de embarcação (cadastro, edição
do gestor e edição do admin), posicionada **acima** da seção "Comodidades" e abaixo de "Equipamentos
de Segurança". Chips clicáveis com toggle. Ícone `Waves` (`LifeBuoy` já identifica Tripulação nos
specs).

### UI — Hotsite

Seção "Acessórios da Embarcação" em `EmbarcacaoItensSection` (`EmbarcacaoInfoSection.tsx`), entre "Equipamentos de Segurança" e
"Comodidades a bordo". Grid 3 colunas com `CheckCircle2` em azul, exibida só quando há vínculo.

Mesma seção no bloco "Sobre a Embarcação" de `RoteiroDetalheView`, na mesma posição relativa. O embed
`embarcacao_acessorios ( acessorios ( nome ) )` foi adicionado a `/embarcacoes/[id]`,
`/embarcacoes/[id]/roteiros`, `/roteiros/[id]` e `buscarEmbarcacaoParaPreview`
(`src/lib/preview-actions.ts`).

**Pré-visualização:** `montarPreviewEmbarcacao` passou a receber
`equipamentosSeguranca`/`equipamentosSegurancaSelecionados` e `acessorios`/`acessoriosSelecionados`,
mapeando os itens marcados no formulário. Antes `embarcacao_equipamentos_seguranca` ia fixo como `[]`
— a prévia não mostrava o que o gestor acabara de marcar; corrigido junto com esta entrega.

---

## 17.3 Revisão dos catálogos da embarcação (04/11/2026)

Migration: `supabase/migrations/20261107_revisao_catalogos_embarcacao.sql` — só dados (sem mudança de
schema/GRANT), em transação, **idempotente**. Os seeds de §17, §17.1 e §17.2 ficam como histórico; o
catálogo vigente é o desta seção.

### Critério de cada catálogo

| Tabela | Contém |
|---|---|
| `equipamentos_seguranca` | Salvatagem, incêndio, sinalização de socorro, comunicação, navegação/instrumentos, fundeio/reboque, esgotamento, primeiros socorros, detectores |
| `acessorios` | Itens móveis de lazer/atividade: brinquedos e esportes aquáticos, mergulho, pesca, itens avulsos levados no passeio |
| `comodidade` | Estrutura e conforto: climatização, banheiro/chuveiro, cozinha e eletrodomésticos, entretenimento fixo, áreas, escada/plataforma de banho, energia, enxoval |

Nenhum nome se repete entre as três tabelas (comparação sem acento/caixa).

### Etapas da migration

1. **Renomear no lugar** (mesmo `id`, traduções atualizadas; pula se o novo nome já existir):
   - comodidade: Banheiro a bordo → Banheiro a Bordo; Internet WiFi → Wi-Fi; Toldo/Cobertura → Toldo / Cobertura.
   - acessorios: Caixa de Som Bluetooth → Caixa de Som Portátil (Bluetooth); Vara de Pesca → Equipamento de Pesca.
   - equipamentos_seguranca: Apito de Neblina → Buzina / Apito de Neblina; Bote Salva-Vidas → Balsa Salva-Vidas;
     Cinto de Segurança Náutico → Arnês e Linha de Vida; Compasso → Bússola / Agulha Magnética; GPS → GPS Náutico;
     Mapa Náutico → Carta Náutica.
2. **Inserir** itens novos e destinos de mudança de categoria, com `nome_en`/`nome_es`
   (`ON CONFLICT (nome)` só preenche tradução vazia; não sobrescreve edição do admin).
3. **Mover** (copia os vínculos da origem para o destino com `ON CONFLICT DO NOTHING` e exclui a origem;
   o `ON DELETE CASCADE` remove os vínculos antigos). Destino inexistente → `RAISE EXCEPTION` (aborta tudo).

   | Origem | → Destino |
   |---|---|
   | comodidade: Boia, Bote de Apoio, Cadeira de Praia, Caiaque, Equipamento de Mergulho, Macarrão flutuante, Máscara de mergulho, Pé de pato, Prancha de Stand Up, Tapete flutuante, Wakeboard | acessorios: Boia Inflável, Bote de Apoio (Tender), Cadeira de Praia, Caiaque, Equipamento de Mergulho, Macarrão Flutuante, Máscara de Mergulho, Nadadeiras (Pé de Pato), Prancha de Stand Up Paddle, Tapete Flutuante, Wakeboard |
   | comodidade: GPS Náutico, Salva-vidas completo | equipamentos_seguranca: GPS Náutico, Colete Salva-Vidas |
   | acessorios: Churrasqueira, Tenda de Sol / Toldo, Carregador USB, Escada de Mergulho, Iluminação Subaquática, Plataforma de Banho, Toalhas | comodidade: Churrasqueira, Toldo / Cobertura, Tomadas USB, Escada de Banho, Iluminação Subaquática, Plataforma de Banho, Toalhas |

4. **Excluir** de `comodidade`: Prancha, Mesa de Ping Pong — só se nenhuma embarcação usar.

Efeito nos dados de 04/11/2026 (6 embarcações): 163 → 152 vínculos — as 11 diferenças são a mesma
embarcação marcada com o mesmo item nas duas tabelas (Churrasqueira ×3, GPS ×3, Stand Up ×3,
Equipamento de Mergulho ×2). Validado num Postgres 18 local com cópia dos dados: todo vínculo original
existe no destino, `id` dos itens mantidos/renomeados preservado, 2ª execução sem alteração.

Itens movidos de tabela ganham `id` novo: um link antigo de `/buscar` com o `id` de origem no filtro
simplesmente deixa de filtrar por ele. Renomeados mantêm o `id`.

### Catálogo vigente

**`equipamentos_seguranca` (33):** Âncora e Corrente; AIS (Identificação Automática); Arnês e Linha de
Vida; Balde / Bartedouro; Balsa Salva-Vidas; Boia Circular; Bomba de Porão; Bússola / Agulha Magnética;
Buzina / Apito de Neblina; Cabo de Reboque; Carta Náutica; Chave de Emergência (Kill Switch); Colete
Salva-Vidas; Colete Salva-Vidas Infantil; Detector de Fumaça; Detector de Gás; Detector de Monóxido de
Carbono; EPIRB (Radiobaliza); Espelho de Sinalização; Extintor de Incêndio; GPS Náutico; Holofote de
Busca; Kit de Primeiros Socorros; Lanterna Estanque; Luzes de Navegação; Radar; Rádio VHF; Remos;
Sinalizador de Fumaça; Sinalizador Luminoso; Sistema Fixo de Combate a Incêndio; Sonda de Profundidade
(Ecobatímetro); Telefone Satelital.

**`acessorios` (29):** Banana Boat; Binóculo; Bodyboard; Boia Inflável; Boia Rebocável; Bote de Apoio
(Tender); Cadeira de Praia; Caiaque; Caixa de Som Portátil (Bluetooth); Câmera à Prova d'Água; Cooler /
Caixa Térmica; Equipamento de Mergulho; Equipamento de Pesca; Esqui Aquático; Guarda-Sol; Jet Ski; Jogos
de Tabuleiro; Kit de Snorkel; Macarrão Flutuante; Máscara de Mergulho; Nadadeiras (Pé de Pato); Piscina
Flutuante; Prancha de Stand Up Paddle; Prancha de Surf; Rede de Descanso; Roupa de Neoprene; Scooter
Subaquático (Seabob); Tapete Flutuante; Wakeboard.

**`comodidade` (37):** Adega Climatizada; Água Quente; Ar-Condicionado; Banheira de Hidromassagem;
Banheiro a Bordo; Bar a Bordo; Churrasqueira; Chuveiro de Água Doce; Cozinha Completa; Deck para Sol;
Dessalinizador; Escada de Banho; Estabilizador Antibalanço; Flybridge; Fogão / Cooktop; Forno; Frigobar;
Gerador de Energia; Geladeira; Iluminação Subaquática; Máquina de Café; Máquina de Gelo; Mesa de Jantar;
Micro-ondas; Plataforma de Banho; Rede de Proa (Trampolim); Roupa de Cama; Salão Interno; Smart TV; Som
Ambiente; Toalhas; Toldo / Cobertura; Tomadas 110V/220V; Tomadas USB; TV com Satélite; Ventiladores; Wi-Fi.

### Ícones no site

`ICONE_POR_NOME` (`src/components/boat/EquipamentosEmbarcacao.tsx`) ganhou regras para os itens novos
(Lightbulb, Radar, Phone, Map, Megaphone, Power, Plug, Camera, Binoculars, Fan, Coffee, Sofa, Armchair,
Dices) e reordenou casos ambíguos: luzes antes de "navega", detector antes de "fumaca", adega antes de
"climatiz", câmera antes de "agua", roupa de cama antes de "roupa". Sem regra → `Check`
(Arnês, Cabo de Reboque, Espelho, Remos, Rede de Descanso, Rede de Proa, Estabilizador).

---

## 18. Hotsite — Busca e Roteiros

### 18.1 API de Localização

**`GET /api/buscar/locais`**

> **Reescrita em 19/10/2026 (§54).** Antes lia `roteiro` com o cliente anônimo — o RLS não deixa o
> público ler `roteiro`, a consulta voltava vazia e o campo Destino nunca sugeria nada.

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `q` | string (≥ 2 letras) | Texto do autocomplete; menos de 2 letras → `[]` |
| `populares` | `1` | **Desde 24/10/2026 (§67):** ignora `q` e devolve os 5 municípios com mais roteiros ativos (empate → A–Z) |

Retorna até 8 `LocalResult`:
```ts
type LocalResult = {
  id: number;         // municipio_id (IBGE)
  nome: string;
  uf: string;
  estado: string;
  latitude: number | null;
  longitude: number | null;
  temOfertas: boolean; // roteiro ativo saindo daqui ou embarcação ativa localizada aqui
  totalRoteiros: number; // roteiros ativos com ponto de saída aqui (§67)
};
```

Lê com `supabaseAdmin` (só dados públicos de município). Busca em **todos** os 5.571 municípios,
sem diferenciar acentos/maiúsculas (`normalize('NFD')`), para o cliente poder buscar um lugar sem
oferta (a busca então avisa "O Boatzy ainda não possui…"). Ordem: com oferta → começa com o texto →
A–Z. Cache em memória por instância: municípios 24 h (carregados em páginas de 1.000 em paralelo —
limite da Data API), "com oferta" 5 min. O parâmetro `lat`/`lng` saiu: o "Próximo de mim" busca pela
coordenada do usuário com raio (o município de centro mais próximo nem sempre é onde o usuário está).

---

### 18.2 Componentes de Busca

Localizados em `src/components/home/search/`.

#### `LocationPicker`

```ts
type LocationValue =
  | { type: 'place'; id: number; nome: string; uf: string }
  | { type: 'geo'; lat: number; lng: number; label: string };

type Props = {
  value: LocationValue | null;
  onChange: (v: LocationValue) => void;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  compact?: boolean;
  semRotulo?: boolean;
  buscarRoteiros?: boolean; // §67 — sugere roteiros pelo título (HeroSection, aba Roteiros)
};
```

- Dropdown com "Próximo de mim" (geolocation), histórico recente (localStorage key `boatzy_recent_locations`), e sugestões da API (debounce 300ms).
- **Desde 19/10/2026 (§54):** "Próximo de mim" gera `{ type: 'geo', lat, lng, label: 'Próximo de mim' }`
  (`ROTULO_PROXIMO_DE_MIM`) com a coordenada do usuário — antes trocava pelo município *com roteiro*
  mais próximo, que podia estar longe. `getCurrentPosition` dispara o pedido de permissão do
  navegador; erro `PERMISSION_DENIED` (ou contexto inseguro/sem suporte) mostra aviso âmbar
  (`role="alert"`) explicando como liberar; outros erros → "Não foi possível obter sua localização
  agora…". Opções: `enableHighAccuracy: false`, `timeout: 15s`, `maximumAge: 5 min`. Enter escolhe a
  1ª sugestão (se ainda estiver carregando, escolhe quando chegar); Esc fecha. Sugestão com oferta
  mostra "· Com passeios no Boatzy". Buscas recentes guardam só municípios.
- `compact` reduz o trigger para tamanho menor (usado em `SearchBarCompact`).

#### `DatePicker`

```ts
type DateValue = { date: Date; flexibility: number };

type Props = {
  value: DateValue | null;
  onChange: (v: DateValue | null) => void;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  compact?: boolean;
};
```

- Calendário de 2 meses, navegação por mês, datas passadas desabilitadas.
- Botões de flexibilidade: 0 (Data exata), 1, 2, 3, 7 (dias).
- Display: "15 de jun." ou "15 de jun. ±2 dias".
- Clicar em um dia aplica a seleção imediatamente (`onChange` no clique), preenche o campo e **fecha o dropdown** — não há botão "Confirmar". Para ajustar a flexibilidade depois, reabre-se o calendário: clicar num chip de flexibilidade aplica na hora (`onChange`) e mantém o dropdown aberto.

#### `GuestPicker`

```ts
type Props = {
  value: number;
  onChange: (v: number) => void;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  compact?: boolean;
};
```

- Dropdown com contador Minus/Plus, mínimo 0.

---

### 18.3 Página de Busca `/buscar`

> **Layout atual (27/09/2026) — filtros em coluna lateral (`/buscar` e `/vendas`).** A barra
> compacta sticky (`SearchBarCompact`, `VendasSearchBar`) e os popovers "Filtros"
> (`FiltrosAvancados`) e "Comodidades" (`ComodidadesFiltro`) foram **removidos e substituídos** por
> um painel lateral com todos os filtros visíveis. O contrato de querystring, as RPCs e os chips
> não mudaram — as menções a esses componentes nas seções abaixo são histórico.
>
> - **Estrutura da página:** `Header` → título + contagem + abas (`AbasBusca`) → grid
>   `lg:grid-cols-[18rem_minmax(0,1fr)]`: painel de filtros | resultados (faixa "Exibindo X–Y de N",
>   `OrdenarSelect` em /buscar, chips removíveis, grade `sm:2 / xl:3` colunas, paginação e, em
>   /buscar, `MapaResultados`). Tudo dentro de `NavegacaoBuscaProvider`.
> - **Componentes compartilhados** (`src/components/busca/`):
>   - `NavegacaoBusca.tsx` — `NavegacaoBuscaProvider` + `useNavegacaoBusca()` (`ir(url)` com
>     `router.push(url, { scroll: false })` dentro de `useTransition`; `pendente`) e
>     `AreaResultados` (esmaece a grade com `aria-busy` enquanto a nova busca carrega).
>   - `PainelFiltros.tsx` — card lateral (≥ lg) / gaveta em tela cheia (< lg, botão "Filtros (N)",
>     Esc fecha, trava a rolagem, rodapé "Ver N resultados"); cabeçalho com contagem de grupos
>     ativos, "Limpar tudo" (mantém aba e ordenação) e spinner de "Atualizando".
>   - `CamposFiltro.tsx` — `FiltroSecao` (título com ícone + ação "Limpar" por filtro),
>     `ChipFiltro`, `CheckFiltro` (role checkbox), `ContadorFiltro` (−/+, 0 = "Qualquer"),
>     `CampoFiltro` (moldura p/ pickers com dropdown) e `FaixaNumerica` (mín./máx.; aplica ao sair
>     do campo, com Enter ou "Aplicar"; faixa invertida é normalizada).
> - **`/buscar` — `FiltrosLaterais.tsx`:** Destino (`LocationPicker`, `semRotulo`), Data
>   (`DatePicker`, `semRotulo`, `alinhamentoPainel="esquerda"`), Quantidade de pessoas (`ContadorFiltro`, aplica
>   após 500 ms de pausa), **Tipo de embarcação** (chips; só aba Embarcações), Faixa de preço,
>   Duração (presets `DURACAO_PRESETS` + faixa em horas), **Modelo de cobrança** (só aba Roteiros),
>   **Comodidades** (só aba Embarcações: busca por nome, checkboxes, 8 visíveis + "Ver todas",
>   selecionadas primeiro). Cada alteração vai direto para a URL (`buildBuscarUrl`, `pagina` zerada).
> - **`AbasBusca.tsx`** (`src/app/buscar/_components/`): Roteiros ↔ Embarcações mantém os filtros
>   comuns e descarta os exclusivos da outra aba (`modelo_preco` ↔ `tipo_embarcacao`/`comodidades`);
>   Vendas navega para `/vendas`. Também usado em `/vendas` (`aba="venda"`).
> - **`/vendas` — `FiltrosVendaLaterais.tsx`:** Tipo (chips "Todos" + tipos com anúncio ativo),
>   Localização (selects nativos Estado → Cidade, com contagem de anúncios, derivados de
>   `getFiltrosVenda().locais`), Ano do modelo e Valor (`FaixaNumerica`). URL por
>   `src/app/vendas/_lib/filtros.ts` (`VendasSearchParams`, `buildVendasUrl`), usado também pela página.
> - **Pickers da home — novas props opcionais** (sem efeito na home): `DatePicker.alinhamentoPainel`
>   (`'centro'` padrão | `'esquerda'`) e `semRotulo` em `LocationPicker`/`DatePicker`.

**Arquivo:** `src/app/buscar/page.tsx` (Server Component)

**Query params:**

| Param | Tipo | Descrição |
|-------|------|-----------|
| `municipio` | number | ID do município filtrado |
| `local` | string | Label exibido no chip de filtro |
| `lat` + `lng` | number | Centro para busca "perto de mim" (raio 50 km) |
| `data` | YYYY-MM-DD | Data da busca |
| `flex` | number | Flexibilidade em dias |
| `pessoas` | number | Tamanho do grupo |
| `pagina` | number | Página atual (padrão: 1) |
| `tipo` | `'embarcacao'` | Aba ativa da busca (exibe o seletor de tipo na barra compacta) |
| `tipo_embarcacao` | uuid | Filtro pelo tipo da embarcação (`embarcacao_tipo.id`) — na aba Embarcações filtra a própria embarcação; combinado com `p_tipo_id` |
| `tipo_nome` | string | Rótulo do tipo para chip/título (evita query extra) |
| `embarcacao_id` | uuid | Embarcação escolhida na lista da aba Embarcações — presente, a página mostra os roteiros dela em vez da lista |
| `embarcacao_nome` | string | Nome da embarcação escolhida, para o título (evita query extra) |
| `preco_min` / `preco_max` | number | Faixa de preço sobre `preco_base` (reais) — vale nas duas abas |
| `duracao_min` / `duracao_max` | number | Faixa de duração do passeio, em **horas** (1 dia = 24 h) |
| `ordenar` | string | `relevancia` (padrão, omitido da URL) \| `recentes` \| `avaliacao` \| `preco_asc` \| `preco_desc` \| `duracao_asc` \| `duracao_desc` |

**Contrato de querystring:** `src/app/buscar/_lib/filtros.ts` (módulo puro, compartilhado entre a página e os Client Components) exporta `BuscaSearchParams`, `ORDENACOES`/`Ordenacao`/`ORDENACAO_PADRAO`, `normalizarOrdenacao()` (valor inválido cai no padrão), `parseNumeroPositivo()`, `buildBuscarUrl(atuais, alteracoes)` (chave com valor vazio/`null` sai da URL) e `contarFiltrosAvancados()`. Os Client Components **não** usam `useSearchParams` — recebem `params` por prop da página e navegam com `router.push(buildBuscarUrl(...))`; qualquer mudança de filtro/ordenação zera `pagina`.

**Filtros aplicados (via RPC `buscar_roteiros` — migrations 018/019/020/024/`20260810b`):**

> **Correção (migration 020):** `buscar_roteiros` e `buscar_embarcacoes` retornavam erro `42804` (`double precision` × `numeric` na coluna `distancia_km`), pois a expressão haversine (`acos/cos/sin/radians`) é `double precision` mas a coluna de retorno é `numeric`. A página engolia o erro e exibia "nenhum resultado". A 020 faz cast explícito da distância para `numeric` em ambas as funções. A página passou a logar `rpcError`.

Mesma mecânica de `buscar_embarcacoes` (ver §18.6), com **uma diferença no filtro de pessoas**: a capacidade considerada é a da **embarcação vinculada** ao roteiro (`roteiro.embarcacao_id → embarcacao.capacidade >= pessoas`), **não** o campo `roteiro.quantidade_pessoas` (este segue apenas para exibição no card). Roteiros **sem** embarcação vinculada (ou cuja embarcação não tem `capacidade`) **não aparecem** quando o filtro de pessoas está ativo.

- **Localização:** município exato OU ≤ 50 km do centro (haversine), usando `roteiro.latitude/longitude`.
- **Data:** disponibilidade via `roteiro.disponibilidade_dias_semana` + `roteiro_disponibilidade_bloqueio`; com `flex`, basta um dia livre na janela.
- **Tipo de embarcação (migration 024):** parâmetro `p_tipo_id uuid DEFAULT NULL` — quando informado, o roteiro só aparece se a **embarcação vinculada** tiver `embarcacao_tipo_id = p_tipo_id`. Roteiros sem embarcação vinculada não aparecem com o filtro ativo (mesma regra do filtro de pessoas). `NULL` = sem filtro (aba Roteiros intocada). A 024 dá `DROP` na assinatura de 9 parâmetros (020) antes do `CREATE` para evitar overload ambíguo no PostgREST.
- **Faixa de preço (migration `20260810b`):** `p_preco_min` / `p_preco_max numeric DEFAULT NULL` sobre `roteiro.preco_base` — o mesmo valor exibido no card. Roteiro **sem** `preco_base` não aparece quando há faixa ativa.
- **Faixa de duração (migration `20260810b`):** `p_duracao_min` / `p_duracao_max numeric DEFAULT NULL` sobre `roteiro.duracao_horas` (ver §18.3-A). Roteiro sem `duracao_horas` não aparece com a faixa ativa (mesma regra do filtro de pessoas).
- **Ordenação (migration `20260810b`):** `p_ordenar text DEFAULT NULL`. `NULL`/`'relevancia'` mantém a regra histórica (distância quando há centro, senão `created_at` desc); `'recentes'` força `created_at` desc; `'preco_asc'`/`'preco_desc'` e `'duracao_asc'`/`'duracao_desc'` ordenam pelas colunas correspondentes com `NULLS LAST`; `'avaliacao'` ordena pelo **score bayesiano** (mesma fórmula IMDb de `roteiros_top_avaliados`: `m = 5`, `C` = média global das avaliações aprovadas), com itens sem avaliação em `NULLS LAST` — nunca excluídos. Toda ordenação explícita ignora a distância e usa `created_at DESC` como desempate estável (paginação consistente). A página chama a RPC (ids + total) e busca os detalhes com `.in('id', ids)` preservando a ordem.
- `GRANT EXECUTE` para `anon, authenticated, service_role`.

#### 18.3-A `roteiro.duracao_horas` — duração numérica (migration `20260810_roteiro_duracao_horas`)

`roteiro.duracao` sempre foi `text` livre ("4 horas", "3 dias / 2 noites"): serve para exibir, mas não permite filtrar por faixa nem ordenar. A migration adiciona `duracao_horas numeric(6,2) CHECK (> 0)`, com **backfill** por regex sobre o texto existente (primeiro número encontrado; `dia|noite|pernoite|diária` multiplica por 24; "meia hora" → 0.5, "meio dia" → 12) — registros sem número reconhecível ficam `NULL`. Convenção: **1 dia = 24 horas**. Índices parciais: `roteiro_duracao_horas_idx` e `roteiro_preco_base_idx` (ambos `WHERE ativo = true`), `embarcacao_preco_base_idx` (`WHERE status = 'ativo'`, na `20260810b`).

**Helpers** (`src/lib/duracao.ts`, módulo puro usado no painel, nas server actions e em `/buscar`):

```ts
type DuracaoUnidade = 'horas' | 'dias';
duracaoParaHoras(valor: string | number, unidade): number | null  // aceita vírgula decimal; arredonda p/ numeric(6,2)
horasParaPartes(horas): { valor: string; unidade }                // múltiplo exato de 24 volta como dias
duracaoTexto(horas): string | null                                // rótulo gravado em roteiro.duracao ("4 horas", "2 dias")
DURACAO_PRESETS                                                   // faixas do painel de filtros
faixaDuracaoLabel(min, max) / faixaPrecoLabel(min, max)           // rótulos dos chips
```

**Cadastro (painel e admin):** o campo "Duração" do formulário de roteiro (novo e editar) passou a ser **número + unidade** (Horas/Dias). O payload das server actions trocou `duracao: string` por `duracao_valor: string` + `duracao_unidade: DuracaoUnidade`; a action deriva `duracao_horas` (via `duracaoParaHoras`) e o rótulo `duracao` (via `duracaoTexto`) — texto e número nunca divergem, porque o texto não é mais digitado. As queries de `/painel/roteiros/[id]/editar` e `/administrator/roteiros/[id]/editar` passaram a selecionar `duracao_horas`.

**Dois modos em `/buscar` (resolvidos pelos mesmos `searchParams`):**

- `abaEmbarcacao = tipo === 'embarcacao' || tipo_embarcacao != null'` → `modoListaEmbarcacoes = abaEmbarcacao` — chama a RPC `buscar_embarcacoes` (ver §18.6) com `p_tipo_id`; renderiza `EmbarcacaoCard` (`src/components/ui/EmbarcacaoCard.tsx`) em vez de `RoteiroCard`, com `href` apontando para `` `/embarcacoes/<id>/roteiros?voltar=<url atual de /buscar, encodeURIComponent>` `` (a prop `href` do card é opcional — sem ela, o card usado em "Mais Bem Avaliadas" continua indo para `/embarcacoes/[id]`). Avaliação/favorito via `getAvaliacoesResumoPorEmbarcacao` e `getFavoritosEmbarcacaoSet`. Título contextualizado ("Embarcações com \<tipo\> em …"), chip removível "Tipo: \<nome\>" e estado vazio com "Limpar filtro de tipo".
- Modo roteiro (default, `!abaEmbarcacao`): inalterado — RPC `buscar_roteiros` com `p_tipo_id` sempre `null`.
- A aba "Embarcações" do `SearchTypeToggle` (Hero e barra compacta) sempre navega para `/buscar?tipo=embarcacao[&tipo_embarcacao=&tipo_nome=]`, o que cai no modo "lista de embarcações". A rota `/embarcacoes` (sem id) também redireciona para lá.
- Clicar numa embarcação da lista **sai de `/buscar`**: vai para a página própria
  `/embarcacoes/[id]/roteiros` (ver §18.7-B), que mostra a embarcação em detalhe + um carrossel com
  os roteiros ativos dela. `/buscar` não tem mais um terceiro modo para isso.

**Helper `getTiposEmbarcacaoComRoteiro()`** (`src/lib/tipos-embarcacao.ts`, `server-only`): retorna `{ id, nome }[]` dos tipos com pelo menos um roteiro **ativo** com embarcação vinculada daquele tipo (dedupe em memória, ordenado por nome). Usado pela home (`HeroSection`) e por `/buscar` (`SearchBarCompact`) via props.

**Componentes:**
- `src/app/buscar/_components/SearchBarCompact.tsx` — barra compacta (`'use client'`), reutiliza pickers com `compact` prop, navega via `router.push()`. Props: `tipo?: 'roteiro' | 'embarcacao'` (padrão `'roteiro'`), `tiposEmbarcacao?: TipoEmbarcacaoValue[]`, `initialTipoEmbarcacao?` e `filtrosPreservados?: Record<string, string>` (preço/duração/ordenação em vigor, reanexados à nova URL — valem nas duas abas de `/buscar`; a aba Vendas, que tem página própria, os descarta). Renderiza o `SearchTypeToggle`; na aba Embarcações exibe o `TipoEmbarcacaoPicker` como primeiro campo. Alternar a aba preserva local/data/pessoas e navega sempre para `/buscar` (a aba Embarcações acrescenta `tipo=embarcacao`).
- `src/app/buscar/_components/RoteiroCard.tsx` — card de roteiro (`'use client'`), imagem, localidade, specs (inclui badge com o tipo da embarcação vinculada, ícone `Ship`), preço.
- `src/app/buscar/_components/FiltrosAvancados.tsx` — botão "Filtros" (com badge da quantidade ativa) que abre um painel com **faixa de preço** (min/max em R$) e **duração do passeio** (chips de preset `DURACAO_PRESETS` + min/max em horas). Props: `params: BuscaSearchParams`, `ativos: number`. Abrir o painel recopia o rascunho da URL (padrão do `ValorVendaPicker`); "Aplicar" normaliza faixa invertida (troca os extremos) e navega; fecha ao clicar fora.
- `src/app/buscar/_components/OrdenarSelect.tsx` — select "Ordenar por" (ícone `ArrowUpDown`), à direita da linha de filtros, ao lado da contagem de resultados. Props: `params: BuscaSearchParams`, `valor: Ordenacao`. Escolher `relevancia` remove o param da URL.
- `src/app/buscar/_components/MapaResultados.tsx` — mapa dos resultados (ver §18.3-B).

#### 18.3-B Mapa dos resultados (`MapaResultados.tsx`)

Bloco no rodapé de `/buscar` (depois da paginação) com um Google Map plotando os resultados **da página atual**, nas duas abas. `'use client'`, `@react-google-maps/api` (`GoogleMap`, `MarkerF`, `InfoWindowF`) — a mesma dependência de `LocalizacaoMap`.

```ts
type PontoMapa = {
  id: string; nome: string; lat: number; lng: number;
  href: string;              // o mesmo destino do card
  subtitulo: string | null;  // nome da embarcação (roteiros) / tipo (embarcações)
  localidade: string | null; preco: number | null; imagem: string | null;
};
type Props = { pontos: PontoMapa[]; totalResultados: number; itemLabelPlural: string };
```

- **Dados:** `ROTEIRO_SELECT` passou a trazer `latitude, longitude` e `embarcacao ( nome, … )`; o select de embarcações, `latitude, longitude`. A página guarda as linhas cruas (`roteirosRows` / `embarcacoesRows`) e monta `pontosMapa` **depois** de `detalheQuery`, porque os hrefs dependem dela. Helpers locais `localidadeDe()` e `temCoordenada()`.
- **Sem coordenada, sem ponto:** itens sem `latitude`/`longitude` ficam de fora e o cabeçalho informa "X de Y com localização" (quando todos têm, mostra "N <itens> nesta página"). Com zero pontos o componente retorna `null` — nenhuma moldura vazia.
- **Enquadramento:** `onLoad` faz `fitBounds` com padding 64 sobre todos os pontos; com um único ponto, `setCenter` + `zoom` 14 (o `fitBounds` daria zoom máximo).
- **Interação:** `onMouseOver` no pin abre o `InfoWindowF` (imagem, nome, subtítulo, localidade, preço e seta) que é um `<Link>` inteiro para o detalhe. O card **não** fecha ao sair do pin — só no X ou num clique no mapa (`onClick` do `GoogleMap`) — senão seria impossível clicar no link. `disableAutoPan: true` para o mapa não saltar a cada hover.
- **Pin:** SVG inline (data URI) nas cores da paleta (§2.3) — marinho `#0E2F4F`; ativo em turquesa `#17B5B0` com escala 1.15. `MAP_OPTIONS` desliga POIs e transporte (`styles`), `gestureHandling: 'cooperative'`, sem street view nem controle de tipo de mapa.
- **Libraries:** `['places']`, idênticas às de `LocalizacaoMap` — o loader do `@react-google-maps/api` é singleton por sessão e alerta se for chamado com opções diferentes numa navegação client-side.
- **CSS:** `src/app/globals.css` ajusta o `InfoWindow` ao design system (`.gm-style-iw-c`: raio 1rem, padding compacto, sombra da marca, `outline: none` no container — que o Maps foca ao abrir — e botão de fechar reduzido).

**Chips e estado vazio:** as faixas de preço e duração viram chips removíveis ("Preço: R$ 500 a R$ 1.500", "Duração: 3 a 6 horas") — `removeKey` `'preco'`/`'duracao'` limpa o par min/max. Quando o resultado é vazio com preço/duração ativos, o estado vazio ganha o botão **"Limpar preço e duração"** (ao lado de "Limpar filtro de tipo", quando aplicável).

#### `SearchTypeToggle` (`src/components/home/search/SearchTypeToggle.tsx`)

```ts
type SearchType = 'roteiro' | 'embarcacao';
type Props = { value: SearchType; onChange: (v: SearchType) => void; variant?: 'dark' | 'light' };
```

Segmented control (Roteiros / Embarcações) usado na Hero Section (`variant="dark"`) e no `SearchBarCompact` (`variant="light"`). As duas abas resultam em **roteiros** em `/buscar`; a aba Embarcações apenas acrescenta o filtro por tipo da embarcação vinculada.

#### `TipoEmbarcacaoPicker` (`src/components/home/search/TipoEmbarcacaoPicker.tsx`)

```ts
type TipoEmbarcacaoValue = { id: string; nome: string };
type Props = {
  options: TipoEmbarcacaoValue[];   // tipos com roteiro ativo vinculado (carregados no servidor)
  value: TipoEmbarcacaoValue | null;
  onChange: (v: TipoEmbarcacaoValue | null) => void;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  compact?: boolean;
};
```

Dropdown no padrão dos demais pickers (trigger com rótulo "Embarcação", lista com ícone `Ship`, clique seleciona/desmarca e fecha). Exibido na Hero e na barra compacta **apenas** quando a aba Embarcações está ativa; seleção opcional (sem tipo, a busca equivale à aba Roteiros). A `HeroSection` passou a receber `tiposEmbarcacao` por props (a home `src/app/page.tsx` virou async e chama `getTiposEmbarcacaoComRoteiro()`).

**Tipo `RoteiroCardData`:**
```ts
type RoteiroCardData = {
  id: string;
  nome: string;
  descricao: string;
  quantidade_pessoas: number | null;
  preco_base: number | null;
  duracao: string | null;
  municipios: { nome: string; estados: { uf: string } | null } | null;
  roteiro_imagens: { url_imagem: string; principal: boolean }[];
  embarcacao: { embarcacao_tipo: { nome: string } | null } | null;
};
```

---

### 18.4 Página de Detalhe `/roteiros/[id]`

**Arquivo:** `src/app/roteiros/[id]/page.tsx` (Server Component)

**Query Supabase (select completo):**
```ts
.select(`
  id, nome, descricao, origem, destino, duracao, quantidade_pessoas, preco_base,
  latitude, longitude,
  municipios ( nome, estados ( uf, nome ) ),
  roteiro_imagens ( id, url_imagem, titulo, principal, ordem ),
  embarcacao (
    nome, capacidade, comprimento, quartos, tripulacao, modalidade_capitao,
    embarcacao_tipo ( nome ),
    embarcacao_comodidades ( comodidade ( nome ) ),
    embarcacao_imagens ( id, url_imagem, titulo, principal, ordem )
  ),
  roteiro_catalogo ( id, valor_customizado, catalogo ( id, descricao, valor, tipo ) )
`)
```

**Componentes client:**
- `src/app/roteiros/[id]/_components/BookingCard.tsx` — gerencia estado de data/hóspedes, calcula taxa de serviço (dinâmica via `taxaPercent`, prop resolvida no servidor por `getTaxaEfetiva` — ver §14), navega para `/reservas/novo?roteiro=...&data=...&pessoas=...`.
- `src/app/roteiros/[id]/_components/EmbarcacaoFotosModal.tsx` — modal de fotos da embarcação (ver 18.5).

**Tipo `RoteiroDetalhe`:**
```ts
type RoteiroDetalhe = {
  id: string;
  nome: string;
  descricao: string | null;
  origem: string | null;
  destino: string | null;
  duracao: string | null;
  quantidade_pessoas: number | null;
  preco_base: number | null;
  latitude: number | null;
  longitude: number | null;
  municipios: { nome: string; estados: { uf: string; nome: string } | null } | null;
  roteiro_imagens: { id: string; url_imagem: string; titulo: string | null; principal: boolean }[];
  embarcacao: {
    nome: string;
    capacidade: number | null;
    comprimento: number | null;
    quartos: number | null;
    tripulacao: number | null;
    modalidade_capitao: string;
    embarcacao_tipo: { nome: string } | null;
    embarcacao_comodidades: { comodidade: { nome: string } | null }[];
    embarcacao_imagens: { id: string; url_imagem: string; titulo: string | null; principal: boolean }[];
  } | null;
  roteiro_catalogo: {
    id: string;
    valor_customizado: number | null;
    catalogo: { id: string; descricao: string; valor: number; tipo: string } | null;
  }[];
};
```

---

### 18.6 Busca de Embarcações — RPC `buscar_embarcacoes` (consumida por `/buscar`)

**Arquivo consumidor:** `src/app/buscar/page.tsx`, modo `modoListaEmbarcacoes` (ver §18.3). A rota
`src/app/embarcacoes/page.tsx` (sem id) segue existindo só como **redirect** para
`/buscar?tipo=embarcacao`, preservando os params compatíveis (`municipio`, `local`, `lat`, `lng`,
`data`, `flex`, `pessoas`, `pagina`). `/embarcacoes/[id]` (§18.7) é só um redirect para a página de
roteiros da embarcação (§18.7-B), que é o destino do card na busca. Quem renderiza o card é
`src/components/ui/EmbarcacaoCard.tsx` (o mesmo da seção "Mais Bem Avaliadas" da home e de
Favoritos — ver §18.9), cujo `href` padrão é `/embarcacoes/[id]/roteiros` (a busca passa um `href`
com `?voltar=`). O card **não tem preço** (`EmbarcacaoCardData` sem `preco_base`). O componente
órfão `src/app/embarcacoes/_components/EmbarcacaoCard.tsx` foi apagado (§39).

**Filtros da RPC `buscar_embarcacoes` (migration 017/020/`20260718_buscar_embarcacoes_tipo`/`20260810b`/`20261011c`/`20261012`):**

A página delega os filtros à função SQL `public.buscar_embarcacoes(...)`, que resolve tudo em uma chamada e retorna os **ids ordenados + total** (para paginação). A página então busca os detalhes (joins) com `.in('id', ids)`, **preservando a ordem** retornada.

```ts
const { data: rpcRows } = await supabaseAdmin.rpc('buscar_embarcacoes', {
  p_municipio_id, p_lat, p_lng, p_raio_km: 50,
  p_pessoas, p_limit, p_offset, p_tipo_id,
  p_duracao_min, p_duracao_max, p_ordenar,
  p_comodidade_ids, p_acessorio_ids, p_equipamento_seguranca_ids,
});
// rpcRows: { id, distancia_km, total }[]  (já ordenado conforme p_ordenar)
```

Regras da função:
- **Roteiro ativo obrigatório (migration `20260718`):** só aparecem embarcações com `EXISTS (SELECT 1 FROM roteiro WHERE embarcacao_id = e.id AND ativo = true)` — sem isso, o clique no card levaria a uma lista vazia de roteiros.
- **Tipo (migration `20260718`):** parâmetro `p_tipo_id uuid DEFAULT NULL` — quando informado, só embarcações com `embarcacao_tipo_id = p_tipo_id`. Mesmo padrão de `DROP FUNCTION IF EXISTS` + `CREATE` de `buscar_roteiros`/migration 024, para evitar overload ambíguo no PostgREST.
- **Localização:** centro = `lat/lng` ("perto de mim") ou coordenadas do `municipio_id`. Aparece se `municipio_id` bater **exato** OU se a distância (haversine) ao centro for ≤ **50 km**. Sem centro = sem filtro de local.
- **Pessoas:** `capacidade >= pessoas`.
- **Data e faixa de preço:** **removidas** na migration `20261012` (§39) — `p_data`, `p_flex`, `p_preco_min` e `p_preco_max` não existem mais; a embarcação não tem preço nem disponibilidade próprios.
- **Faixa de duração (migration `20260810b`):** a embarcação não tem duração própria — `p_duracao_min`/`p_duracao_max` exigem `EXISTS` de um roteiro **ativo** vinculado com `duracao_horas` dentro da faixa.
- **Ordenação (migration `20260810b`):** mesmo `p_ordenar` de `buscar_roteiros` (ver §18.3), **exceto `preco_asc`/`preco_desc`** (removidas em `20261012`; a UI nem oferece essas opções na aba Embarcações — `ordenacoesDaAba(true)` — e um `?ordenar=preco_*` na URL cai em `relevancia`). `relevancia` (padrão) = por distância quando há centro, senão `created_at` desc — embarcações sem coordenadas só aparecem pelo match exato de município (ordenadas por último, `NULLS LAST`). `duracao_asc`/`duracao_desc` usam a **menor** `duracao_horas` entre os roteiros ativos da embarcação (o "a partir de" que o cliente vê em `/embarcacoes/[id]/roteiros`); `avaliacao` usa o score bayesiano sobre `avaliacao.embarcacao_id`.
- `GRANT EXECUTE` para `anon, authenticated, service_role` (busca anônima no hotsite).

> A aba Embarcações não exibe preço nem filtra/ordena por preço ou data (`FiltrosLaterais` oculta
> "Data" e "Faixa de preço" quando `abaEmbarcacao`; chips de data/preço não aparecem; o ponto do
> mapa vem com `preco: null`). Os params continuam na URL ao trocar de aba e voltam a valer na aba
> Roteiros.

### 18.7 Detalhe da Embarcação `/embarcacoes/[id]`

> ⛔ **Desde 12/10/2026 (§39)** a rota só faz `redirect` para `/embarcacoes/[id]/roteiros`
> preservando a querystring. O conteúdo abaixo é histórico (reserva direta de embarcação).

**Arquivo:** `src/app/embarcacoes/[id]/page.tsx` (Server Component).

Carrega a embarcação com tipo, município, comodidades e imagens. Reutiliza `GaleriaRoteiro` (com prop `voltarHref="/embarcacoes"`) e `LocalizacaoMap` de `roteiros/[id]/_components`.

Seções: `EmbarcacaoInfoSection` (badge de tipo, título + localidade, descrição, grid de specs — capacidade, comprimento, quartos, suítes, banheiros, tripulação — e comodidades; ver §18.7-B), mapa + endereço, `AvaliacoesSection` (avaliações reais, agregadas de reservas de roteiros feitos na embarcação), e a sidebar de reserva `EmbarcacaoBookingCard` (data/pessoas obrigatórios, disponibilidade, preço/dia + taxa de serviço → `/reservas/novo?embarcacao=...`). Ver §20.7.

> A query lê `searchParams` (`data`/`flex`/`pessoas`) para pré-preencher o `EmbarcacaoBookingCard` quando o cliente chega pela busca, e inclui `disponibilidade_dias_semana` + `embarcacao_disponibilidade_bloqueio ( data )`.

> `GaleriaRoteiro` ganhou prop `voltarHref?: string` (padrão `/buscar`) para o botão "voltar".

### 18.7-B Roteiros da Embarcação `/embarcacoes/[id]/roteiros`

**Arquivo:** `src/app/embarcacoes/[id]/roteiros/page.tsx` (Server Component). Destino do card na
busca por embarcação (§18.3/§18.6) — v1, a ser refinada.

- Renderiza `EmbarcacaoDetalheView` (`src/app/embarcacoes/[id]/_components/`): galeria +
  `EmbarcacaoInfoSection` + `RoteirosCarousel` + `EmbarcacaoItensSection` + botão **"Converse com o
  dono"** (oculto quando `ehDono`, calculado com `owner_id`). A mesma view é usada pela
  pré-visualização do painel (§39), que passa `roteiros={[]}` (mostra o estado vazio do carrossel).
- 404 quando `status != 'ativo'`.
- Query da embarcação: `id, nome, descricao, capacidade, comprimento, quartos, suites, banheiros,
  tripulacao, embarcacao_tipo(nome), municipios(nome, estados(uf)),
  embarcacao_comodidades(comodidade(nome)), embarcacao_imagens(id, url_imagem, titulo, principal, ordem)`
  + `owner_id` (para `ehDono`).
- Query dos roteiros: `roteiro` filtrando `embarcacao_id = :id AND ativo = true`, ordenados por
  `created_at desc`, **sem paginação** (mostra todos no carrossel). Mesmo shape de `RoteiroCardData`
  (`src/app/buscar/_components/RoteiroCard.tsx`). Avaliação/favorito por roteiro via
  `getAvaliacoesResumoPorRoteiro` e a mesma query de `favorito` usada em `/buscar`.
- `searchParams.voltar` (URL codificada, opcional) vira o `voltarHref` da `GaleriaRoteiro` — link
  "voltar" para a busca com os filtros originais; sem o param, cai em `/buscar?tipo=embarcacao`.
- Filtros da busca (desde 19/10/2026, §49): lê `data/flex/pessoas`; com data, cada card mostra o preço
  na data (`roteiro_preco_exibicao`) e o link leva os filtros ao detalhe do roteiro.
- Layout (desde 19/10/2026): `GaleriaRoteiro` → `EmbarcacaoInfoSection` (badges, título,
  descrição e specs — Pessoas, Tripulação, Quartos, Banheiros, Comprimento; **sem** sidebar de
  reserva — o objetivo aqui é escolher um roteiro, não reservar a embarcação) → `RoteirosCarousel`
  com o título "Roteiros desta embarcação" (logo abaixo das specs, na largura total `max-w-7xl`,
  `mb-12`) → `EmbarcacaoItensSection` (equipamentos de segurança, acessórios, comodidades) → botão
  "Converse com o dono". O bloco de informações e o de itens ficam em `max-w-4xl`; o carrossel
  ocupa a largura toda para caber ~4 cards. Antes o carrossel ficava no fim da página, depois das
  comodidades e do botão de chat.
- Fora do escopo desta v1 (a pedido do usuário, que vai refinar depois): mapa de localização,
  avaliações e favoritar a embarcação nesta tela.

**`EmbarcacaoInfoSection`** (`src/app/embarcacoes/[id]/_components/EmbarcacaoInfoSection.tsx`) —
extraído de `/embarcacoes/[id]/page.tsx` para ser compartilhado pelas duas páginas: badges
(tipo/"Embarcação Verificada"), título + localidade, descrição e specs row. O mesmo arquivo exporta
**`EmbarcacaoItensSection`** (export nomeado, mesmas props) com as listas de equipamentos de
segurança, acessórios e comodidades — separadas em 19/10/2026 para a view poder encaixar o
carrossel de roteiros entre as specs e as listas.
Props: só os campos que esse bloco usa (`nome`, `descricao`, `capacidade`, `comprimento`, `quartos`,
`suites`, `banheiros`, `tripulacao`, `embarcacao_tipo`, `municipios`,
`embarcacao_comodidades`).

**`RoteirosCarousel`** (`src/components/ui/RoteirosCarousel.tsx`, `'use client'`) — primeiro
carrossel horizontal do projeto. Recebe `items: { roteiro, initialFavorito, avaliacaoResumo }[]` já
resolvidos pela página (evita passar `Set`/`Map`, não serializáveis de Server → Client Component),
`title?` e `query?`. Os cards são o `RoteiroCard` da busca, sem alteração. Desde 19/10/2026 segue o
mesmo comportamento do carrossel "Coleção de experiências" da home (`MomentsSection`, §18.9):
- Container `flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide`; no mobile sangra
  até a borda (`-mx-4 px-4`) com `scroll-px-4` para o snap respeitar o respiro de 16px do 1º card.
- Itens `shrink-0 snap-start` com largura responsiva `w-[78%] sm:w-[44%] lg:w-[22%]` (~4 cards em
  `lg`, ~2 em `sm`, ~1 no mobile), sempre com uma fatia do próximo à mostra.
- Setas `ChevronLeft`/`ChevronRight` (só quando `items.length > 1`) ficam `hidden sm:flex` — no
  mobile a navegação é por arraste — e rolam `clientWidth * 0.9`. Estado
  `canScrollPrev`/`canScrollNext` (listener de `scroll` + `resize`) desabilita a seta quando não há
  mais para onde rolar naquele sentido.
- Estado vazio: "Esta embarcação não tem roteiros ativos no momento." (borda tracejada).

### 18.5 Modal de Fotos da Embarcação

**Arquivo:** `src/app/roteiros/[id]/_components/EmbarcacaoFotosModal.tsx`

**Props:**
```ts
type Props = {
  /** URL da foto principal — exibida grande como gatilho da galeria (desde 23/10/2026, ver §63). */
  capa: string | null;
  embarcacao: {
    nome: string;
    capacidade: number | null;
    comprimento: number | null;
    quartos: number | null;
    tripulacao: number | null;
    modalidade_capitao: string;
    embarcacao_tipo: { nome: string } | null;
    embarcacao_imagens: { id: string; url_imagem: string; titulo: string | null; principal: boolean }[];
  };
};
```

- Imagem principal (`principal: true`) ordenada primeira.
- `z-index: 200` para sobrepor todos os demais elementos.
- `document.body.style.overflow = 'hidden'` enquanto aberto.
- Teclado: ESC fecha, ← / → navega entre fotos.

---

## 18.8 Páginas Institucionais / Legais

### Sobre Nós `/sobre`

**Arquivo:** `src/app/sobre/page.tsx` (Server Component estático, sem props nem fetch).

- Renderiza `Header` + conteúdo + `Footer` (mesmo padrão das demais páginas do hotsite), mas com
  layout de landing institucional (não article jurídico) — alterna faixas claras/escuras.
- **Hero:** `min-h-[60vh]`, fundo `hero-yacht.png` (`object-cover`) + overlay
  `bg-gradient-to-r from-[#0B2447]/95 via-[#0B2447]/75 to-[#0B2447]/40`, título "Tornar o mar
  acessível." (`text-4xl sm:text-5xl`) + subtítulo, alinhados à esquerda em `max-w-2xl`.
- **Seção 1 e Seção 4** (narrativa, "Nasceu em Florianópolis..." / "Começamos por
  Florianópolis..."): texto corrido em `max-w-3xl`, mesmo padrão tipográfico das páginas
  institucionais legais (`h2` `text-2xl sm:text-3xl md:text-4xl font-bold text-[#0B2447]`,
  parágrafos `text-slate-600`). Última frase da Seção 4 em destaque (`font-semibold`).
- **Seção 2** ("Dois lados, uma plataforma"): fundo `bg-slate-50`, grid de 2 cards brancos
  (`rounded-2xl border border-slate-100 shadow-sm`) com ícone (`Compass`/`Ship`, `lucide-react`) —
  cliente x proprietário.
- **Seção 3** ("O que nos guia"): reaproveita o padrão visual exato do `BenefitsSection` da home —
  cartão full-width `rounded-3xl` com `benefits-bg.png` de fundo (overlay `#0B2447`) e grid de 3
  cards "glass" (`bg-white/5 backdrop-blur-sm border border-white/10`) com ícone
  (`Sparkles`/`Waves`/`ShieldCheck`): Simplicidade, Acesso, Confiança.
- **Chamada final:** seção `bg-[#0B2447]` full-bleed com 2 cards (`bg-white/5 backdrop-blur-sm`),
  cada um com uma frase + botão — "Ver embarcações" → `/buscar` (botão branco) e "Quero anunciar"
  → `/painel` (botão gradiente ciano/teal, mesmo estilo do CTA "Anuncie sua embarcação" do
  `Header`). Linha de fechamento com `mailto:adm@boatzy.app`.
- `export const metadata`: title/description fornecidos pelo usuário (texto final revisado, sem
  o aviso de "minuta provisória" das páginas de Termos/Privacidade — este conteúdo não é jurídico).
- Acessada pelo link "Sobre Nós" do `Footer` (`src/components/layout/Footer.tsx`) — **corrigido de
  `/about` (rota inexistente, 404) para `/sobre`**, único lugar do código que referenciava a rota
  antiga.
- **Ressalva de conteúdo (não é bug de código):** o card "Confiança" da Seção 3 afirma "pagamento
  protegido" — a integração de pagamentos via Stripe Connect (split automático, ver §14/PRD §6.6)
  ainda não está implementada no produto. Repassado ao usuário; texto publicado como fornecido, à
  espera de revisão antes de tratar a página como descrição 100% fiel do MVP atual.

### Política de Privacidade `/privacy`

**Arquivo:** `src/app/privacy/page.tsx` (Server Component estático, sem props nem fetch).

- Renderiza `Header` + conteúdo + `Footer` (mesmo padrão das demais páginas do hotsite).
- Conteúdo HTML/JSX hardcoded a partir de `Boatzy_Politica_Privacidade.md` (raiz do projeto), com seções 1–12 da LGPD, tabela de finalidades/bases legais e aviso de status (minuta v1).
- `export const metadata` define `title`/`description` próprios da página.
- Acessada pelos links "Privacidade" do `Footer` (`src/components/layout/Footer.tsx`).
- Pré-requisito para publicar o login social do Facebook/Meta (URL de política de privacidade exigida ao sair do modo de desenvolvimento).

### Termos de Uso `/terms`

**Arquivo:** `src/app/terms/page.tsx` (Server Component estático, sem props nem fetch).

- Mesmo padrão da Política de Privacidade: `Header` + conteúdo + `Footer`, hero `#0B2447`, aviso de status (minuta v1) e `export const metadata`.
- Conteúdo HTML/JSX hardcoded a partir de `Boatzy_Termos_Uso.md` (raiz do projeto), com seções 1–14.
- Links internos para `/privacy` (seções 1 e 10) via `next/link`.
- Acessada pelos links "Termos de Uso" / "Termos" do `Footer` (`src/components/layout/Footer.tsx`).

### Contato `/contact`

**Arquivos:**
- `src/app/contact/page.tsx` — Server Component (`export const dynamic = 'force-dynamic'`, pois gera um desafio anti-spam novo por request). Hero `#0B2447` + card de formulário + coluna lateral (Suporte "Respondemos em até 2 dias úteis" + Boatzy), mesmo padrão visual das demais páginas institucionais (`Header` + `Footer`). O e-mail de destino (`gabriela@boatzy.app`) não é exibido na UI — só aparece internamente em `actions.ts`.
- `src/app/contact/_components/ContactForm.tsx` (`'use client'`) — formulário controlado.
- `src/app/contact/actions.ts` — Server Actions `enviarContato()` e `novoDesafioCaptcha()`.
- `src/lib/contato-captcha.ts` — geração/verificação do desafio anti-spam (HMAC-SHA256, sem estado em sessão/DB).
- `src/lib/email.ts` — `sendEmail()` ganhou o parâmetro opcional `replyTo` (mapeado para `reply_to` na API do Resend).

**Campos do formulário:** Nome, E-mail, **Assunto** (`<select>` com as opções `ASSUNTOS_CONTATO`: Contato / Dúvidas / Elogio / Comercial / Financeiro / Outros, exportado de `actions.ts`), Mensagem (`<textarea>`, 10–5000 caracteres).

**Anti-spam (sem serviço externo):**
- **Honeypot:** campo `empresa` oculto (`className="hidden"`, `tabIndex={-1}`, `aria-hidden`) — se vier preenchido, a action retorna sucesso silenciosamente (não avisa o bot) sem enviar e-mail.
- **Desafio matemático assinado:** `gerarDesafioCaptcha()` sorteia `a`, `b` (1–9) e assina `HMAC-SHA256(a:b)` com `SUPABASE_SERVICE_ROLE_KEY` (fallback `RESEND_API_KEY`, depois uma constante fixa) como segredo — reaproveita um segredo já existente no ambiente, sem exigir nova env var. O desafio (`{a, b, token}`) viaja no formulário; `verificarDesafioCaptcha()` reconfere a assinatura e a soma no servidor, sem sessão. Botão de "atualizar" (`RefreshCw`) chama `novoDesafioCaptcha()` para trocar a conta a qualquer momento; em caso de erro de validação, o form busca um novo desafio automaticamente.

**Envio:** `enviarContato()` valida os campos manualmente (sem zod, seguindo o padrão do restante do projeto) e chama `sendEmail()` com `to: 'gabriela@boatzy.app'`, `replyTo: <e-mail do formulário>` — permite responder direto no e-mail recebido. HTML escapado (`escapeHtml`) antes de montar o corpo do e-mail.

Acessada pelos links "Contato" do `Footer` (`src/components/layout/Footer.tsx`), tanto no bloco "Empresa" quanto na barra inferior — ambos já apontavam para `/contact`; a rota estava inexistente (404) até esta implementação.

### Central de Ajuda / FAQ `/help`

**Arquivos:**
- `src/app/help/page.tsx` — Server Component estático (`export const metadata`). Renderiza `Header` + hero `#0B2447` (título + subtítulo, `max-w-3xl`) + `Footer`, mesmo padrão das demais páginas institucionais. O conteúdo interativo fica isolado em `FaqContent`.
- `src/app/help/_components/FaqContent.tsx` (`'use client'`) — dono do estado de busca/accordion.

**Conteúdo:** array local `FAQ_ITEMS` (sem tabela no banco — conteúdo editorial fixo, mesmo padrão de `/sobre`) com `{ categoria, pergunta, resposta }`; `resposta` aceita JSX (para linkar `next/link` a `/buscar`, `/minhas-reservas`, `/minha-conta`, `/painel`, `/favoritos`, `/minhas-conversas`, `/vendas`, `/contact`, `/terms`, `/privacy`, `/entrar`). 19 perguntas em 8 categorias (`Reservas`, `Pagamentos`, `Conta`, `Embarcações e proprietários`, `Busca e favoritos`, `Avaliações`, `Segurança e confiança`, `Vendas de embarcações`), renderizadas agrupadas por categoria na ordem de primeira ocorrência (`CATEGORIAS = Array.from(new Set(...))`).

**Busca:**
- Campo controlado (`useState`), ícone `Search` (lucide-react) fixo à esquerda, botão de limpar (`X`) que só aparece com texto digitado.
- Filtro 100% client-side, sem chamada ao servidor: `useMemo` compara o termo (lowercase, trim) contra `pergunta`, `categoria` e o texto puro extraído de `resposta` via helper `extrairTexto()` (percorre a árvore de `React.ReactNode` recursivamente, concatenando apenas texto — ignora JSX/props não textuais).
- Contador de resultados ("N pergunta(s) encontrada(s)") só aparece com busca ativa; categorias sem nenhum item correspondente somem da lista; sem nenhum resultado, mostra estado vazio com sugestão de contato.

**Accordion:**
- Cada item é um `button` (`aria-expanded`) que alterna sua presença num `Set<number>` de índices abertos (`abertos`) — vários itens podem ficar abertos ao mesmo tempo (não é exclusivo).
- Expansão via `grid-rows-[0fr]` → `grid-rows-[1fr]` + `overflow-hidden` no wrapper interno (técnica de "grid transition" para altura automática, sem JS medindo altura), `transition-all duration-200`; ícone `ChevronDown` gira 180° quando aberto.
- Sem dependência de Radix/shadcn (não presentes no projeto) — accordion e busca implementados como componente próprio, seguindo o padrão visual de cards (`bg-white rounded-2xl shadow-sm border border-slate-100`) usado em `/contact`.

**CTA final:** card `bg-[#0B2447]` com ícone `MessageCircle`, texto "Não encontrou sua resposta?" e botão "Fale conosco" → `/contact`.

Acessada pelo link "Central de Ajuda" do `Footer` (`src/components/layout/Footer.tsx`, bloco "Suporte") — antes apontava para `/help`, rota inexistente (404), até esta implementação.

### Experiências `/experiencias`

> **18/12/2026:** a lista passou a vir do banco (`listarExperienciasPublicadas`, §131.4); `PASSEIOS_DESTAQUE` e
> `src/lib/passeios.ts` foram removidos. O visual abaixo continua o mesmo.

**Arquivo:** `src/app/experiencias/page.tsx` (Server Component estático, sem props nem fetch).

- Página-índice estilo blog editorial que funciona como "chamada" para os artigos já existentes em `/passeios/[slug]` — não tem conteúdo textual próprio além dos resumos, todo card leva direto ao artigo completo. Reaproveita os mesmos 5 itens do carrossel "Coleção de experiências" da home (`PASSEIOS_DESTAQUE`, `src/lib/passeios.ts`, ver §18.9).
- **Hero:** `bg-[#0B2447]`, eyebrow "Inspire-se" + título com gradiente ciano/teal (`bg-clip-text`), mesmo tom visual do cabeçalho da seção `MomentsSection` da home.
- **Card em destaque:** primeiro item de `PASSEIOS_DESTAQUE` renderizado maior (`grid md:grid-cols-2`, imagem à esquerda, badge de localidade + título + resumo + "Ler experiência" à direita), link único (`Link` envolvendo o card inteiro) para `/passeios/[slug]`.
- **Grid dos demais:** `grid sm:grid-cols-2 lg:grid-cols-3`, cards com imagem (`h-52 object-cover`, zoom no hover), badge de localidade (`MapPin`, `lucide-react`), título, resumo e "Ler experiência →" — mesmo padrão visual de card (`rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg`) usado em `/sobre` e `/contact`.
- **CTA final:** card `bg-[#0B2447]` full-width com botão gradiente `from-[#0B3D91] to-cyan-500` "Buscar embarcações" → `/buscar` (mesmo estilo do CTA "Anuncie sua embarcação" do `Header`).
- **`Passeio` (`src/lib/passeios.ts`) ganhou 2 campos novos**, usados só por esta página (a `MomentsSection` da home continua lendo apenas `slug`/`titulo`/`imagem`):
  - `resumo: string` — chamada curta (dek), derivada da `description` de metadata de cada artigo em `/passeios/[slug]`.
  - `local: string` — cidade/UF exibida como badge no card (ex.: "Florianópolis, SC", "Porto Belo, SC", "Governador Celso Ramos, SC").
- `export const metadata`: title/description próprios da página.
- Acessada pelo link "Experiências" do `Footer` (`src/components/layout/Footer.tsx`, bloco "Explorar") — **corrigido de `href="#"` (placeholder sem destino) para `/experiencias`**.

---

## 18.9 Home — seções "Mais Bem Avaliados" (embarcações e roteiros)

Migrations: `supabase/migrations/20260709b_embarcacoes_top_avaliadas.sql` e
`supabase/migrations/20260709c_roteiros_top_avaliados.sql`.

As seções "Embarcações Mais Bem Avaliadas" (`TopRatedSection`, 4 cards) e "Roteiros Mais Bem
Avaliados" (`FeaturedChartersSection`, ex-"Featured Charters", 3 cards) da home deixaram de usar
mock e passaram a ser 100% dinâmicas (dados do banco), com a mesma mecânica.

### RPCs `embarcacoes_top_avaliadas` / `roteiros_top_avaliados`

```sql
embarcacoes_top_avaliadas(p_lat numeric, p_lng numeric, p_raio_km numeric = 100, p_limit int = 4)
roteiros_top_avaliados   (p_lat numeric, p_lng numeric, p_raio_km numeric = 100, p_limit int = 3)
  → TABLE (id uuid, media numeric, total bigint, score numeric)
```

- As avaliações são de **roteiros** (§22): `roteiros_top_avaliados` agrega por
  `avaliacao.roteiro_id` (só roteiros `ativo = true`); `embarcacoes_top_avaliadas` agrega pelo
  `embarcacao_id` copiado da reserva (só embarcações `status = 'ativo'`). Ambas consideram apenas
  avaliações `aprovada`.
- **Ranking** por média bayesiana (fórmula IMDb): `score = (v/(v+m))·R + (m/(v+m))·C`, com
  `R` = média do item, `v` = nº de avaliações, `C` = média global da plataforma e `m = 5`.
  Assim, "mais avaliações + maior nota" vence uma única nota 5. Desempate: `total`, depois `media`.
- Com `p_lat`/`p_lng`, considera apenas itens num raio de `p_raio_km` (haversine sobre as
  coordenadas da embarcação/do roteiro, mesmo cálculo das buscas 017/018); sem centro, plataforma
  inteira. `GRANT EXECUTE` para `anon/authenticated/service_role`.

### Server helper — `src/lib/embarcacoes-top.ts`

- `getEmbarcacoesTopAvaliadas({ lat?, lng?, limit = 4 })` → `EmbarcacaoTopCard[]` (`id`, `nome`,
  `preco_base`, `capacidade`, `tipo`, `localidade`, `imagem` principal, `media`, `total`). Chama a
  RPC e busca os detalhes (`embarcacao` + joins) preservando a ordem do ranking. **Fallback:** com
  localização e menos resultados que o limite na região (raio 100 km), completa com o topo global
  (sem duplicatas).
- `getFavoritosEmbarcacaoSet(userId, ids)` → `Set` com as embarcações já favoritadas (coração
  preenchido nos cards).

### Server helper — `src/lib/roteiros-top.ts`

Espelho do anterior para roteiros: `getRoteirosTopAvaliados({ lat?, lng?, limit = 3 })` →
`RoteiroTopCard[]` (`RoteiroCardData` do card da busca + `media`/`total`), com o mesmo fallback
regional→global; e `getFavoritosRoteiroSet(userId, ids)`.

### APIs — `GET /api/embarcacoes/top-avaliadas` e `GET /api/roteiros/top-avaliados` (`?lat=&lng=`)

`src/app/api/embarcacoes/top-avaliadas/route.ts` e `src/app/api/roteiros/top-avaliados/route.ts`:
validam `lat`/`lng` (400 se ausentes) e retornam `{ items: (…TopCard & { favorito: boolean })[] }`
(favorito resolvido pela sessão do cookie, `false` deslogado). Usadas pelos clients da home para
trocar a lista global pela localizada.

### Componentes

- **`TopRatedSection`** (`src/components/home/TopRatedSection.tsx`, Server Component `async`):
  busca o top 4 **global** de embarcações (SSR) + favoritos do usuário logado e renderiza o header
  da seção. Sem nenhuma embarcação avaliada na plataforma, a seção não é renderizada
  (`return null`). Link **"Ver Todas"** (desktop e CTA mobile) → `/buscar?tipo=embarcacao` (busca
  com a aba Embarcações selecionada).
- **`FeaturedChartersSection`** (`src/components/home/FeaturedChartersSection.tsx`, Server
  Component `async`): mesmo padrão para o top 3 **global** de roteiros. Textos: eyebrow "Roteiros
  Selecionados", título "Roteiros Mais Bem Avaliados". Link **"Ver Mais"** (desktop e CTA mobile)
  → `/buscar`. Sem roteiro avaliado, `return null`.
- **`TopRatedBoats`** / **`FeaturedRoteiros`** (`src/components/home/…`, `'use client'`): renderizam
  os grids. No mount, se a permissão de geolocalização **já estiver concedida**
  (`navigator.permissions.query({ name: 'geolocation' })` → `granted`), obtêm a posição e trocam a
  lista pela resposta da API correspondente. **Não disparam** o prompt de permissão na home; sem
  permissão, permanece a lista global (regra do PRD: com localização → mais bem avaliados perto do
  usuário; sem → plataforma inteira).
- **`EmbarcacaoCard`** (`src/components/ui/EmbarcacaoCard.tsx`, `'use client'`): card de embarcação
  (imagem principal, badge do tipo, nome, localidade, `★ média (total)` ou badge "Novo",
  `preco_base`/dia, "até N pessoas"), link para `/embarcacoes/[id]`, coração favoritável (ver
  §23.5). Os roteiros reutilizam o **`RoteiroCard`** da busca (favoritar já existente). O antigo
  `BoatCard` (mock) ficou órfão e foi removido.
- ~~**`TrustBadges`**~~ — **removido em 24/10/2026** (componente apagado; a home passa do hero direto
  para "Roteiros Mais Bem Avaliados"; os mesmos pontos seguem no `BenefitsSection`). Histórico: barra de 4
  selos logo abaixo do hero (`grid-cols-2 md:grid-cols-4`, ícone circular + título + descrição de
  uma linha). Os 4 pontos e ícones (`Tag`, `ShieldCheck`, `CalendarX2`, `CalendarClock`, todos
  `lucide-react`) foram escolhidos entre os 6 do `BenefitsSection` como os de maior peso de
  confiança **antes da busca** (preço, pagamento, cancelamento, disponibilidade real) — decisão
  tomada com o usuário via `AskUserQuestion` para evitar redundância entre as duas seções.
  Substituiu o conjunto anterior (Pagamento Seguro / Seguro Embarcação / Embarcações Verificadas /
  Seguro Completo), que tinha dois selos quase idênticos de seguro/cobertura.
- **`BenefitsSection`** (`src/components/home/BenefitsSection.tsx`, Server Component estático):
  seção "Por que reservar com o Boatzy" da home — cartão full-width `rounded-3xl` com
  `benefits-bg.png` de fundo (overlay `#0B2447`), header centralizado (eyebrow + título com destaque
  em gradiente ciano/teal) e grid de 6 cards (`sm:grid-cols-2 lg:grid-cols-3`, "glass" —
  `bg-white/5 backdrop-blur-sm border border-white/10`) com ícone (`lucide-react`), título e
  descrição curta: Transparência no preço, Tudo sobre o barco em um só lugar, Calendário ao vivo,
  Personalize seu passeio, Cancelamento sem dor de cabeça, Pagamento protegido. CTA "Buscar
  embarcações" → `/buscar`. Substituiu a antiga seção "Clube de Vantagens Boatzy" (assinatura/CTA
  "Assine Agora" sem destino — funcionalidade de assinatura nunca existiu no produto).
  **Redesenho em 24/10/2026:** `py-16 bg-white overflow-hidden`, `max-w-6xl`. Tudo dentro de
  `MontagemAoRolar` (ver abaixo). Bloco do título `rounded-3xl bg-gradient-to-br from-turquesa/10
  to-marinho/[0.06]`, `lg:w-[46%]`, eyebrow + h2 "Navegue com tranquilidade" + link "Encontre seu
  roteiro" (`#benefits-cta`, `/buscar`). Card `-mt-12 md:-mt-14 lg:ml-[12%] rounded-3xl bg-white
  ring-1 ring-slate-100` + sombra navy, `<ul>` `sm:grid-cols-2 lg:grid-cols-4`; cada item: ícone
  `lucide-react` `h-8 w-8 text-marinho strokeWidth 1.6` centralizado sobre círculo `from-turquesa/35
  to-turquesa/15` (`inset-1 translate-x-1 translate-y-1` — mesmo deslocamento em todos; antes ficava
  preso ao canto inferior direito e caía em partes diferentes de cada desenho), título `font-bold text-marinho`, texto
  `text-sm text-slate-500`; no celular `flex gap-4` (ícone ao lado). Itens: `ReceiptText` "Preço
  final, sem surpresa", `ShieldCheck` "Pagamento protegido", `CloudSunRain` "Cancelamento sem drama",
  `CalendarCheck2` "Agenda de verdade". Animação: bloco `-translate-x-8 → 0`, card `translate-y-6 →
  0` (`delay-150`), itens idem com `transitionDelay` 350 + i×110 ms, círculo `scale-0 → 100` em 500 +
  i×110 ms; `duration-700 ease-out`, `motion-reduce:transition-none`. `benefits-bg.png` segue usado em
  `/sobre`.
- **`MontagemAoRolar`** (`src/components/ui/MontagemAoRolar.tsx`, `'use client'`): wrapper
  `group/montagem` com `data-montado` (false → true quando o topo do bloco passa da linha dos 60% da
  tela — `rootMargin: '0px 0px -40% 0px'`, `threshold: 0`; uma vez, depois desconecta o
  `IntersectionObserver`). Antes era `threshold: 0.25` e disparava com o bloco ainda na borda de
  baixo — a animação acabava antes de o usuário olhar. Sem IO ou com `prefers-reduced-motion: reduce` → `true`
  direto. Os filhos animam com `group-data-[montado=true]/montagem:`. Reutilizável em outras seções.
- **`MomentsSection`** — *18/12/2026: virou Server Component que lê as matérias do banco (`mostrar_na_home`, §131.4)
  e passa para `MomentsCarrossel` (o carrossel descrito abaixo); as páginas fixas dos 5 passeios descritas a seguir
  foram substituídas por `/passeios/[slug]` dinâmica, com o mesmo conteúdo migrado para o banco.*
  (`src/components/home/MomentsSection.tsx`, `'use client'` — precisa de
  estado/refs para o carrossel): seção "Coleção de experiências" (eyebrow "Inspire-se" preservada;
  título trocado de "Curation of Moments"). Lista de cards (`h-64 md:h-80`) montada por `ITENS`:
  concatena `PASSEIOS_DESTAQUE` (`src/lib/passeios.ts` — conteúdo editorial fixo dos passeios com
  página própria) com o restante de `moments` (`src/lib/mock-data.ts`, mock antigo — hoje vazio, com
  os 5 passeios preenchendo todos os slots, mas mantido como fallback automático caso a lista de
  passeios fique menor que 4). Cada item vira `<Link href="/passeios/{slug}">` quando tem passeio
  associado, ou `<div>` (não clicável) quando ainda é o mock antigo.
  - **Carrossel:** container `flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide`
    (a classe `.scrollbar-hide`, usada também por `RoteirosCarousel` mas até então nunca definida no
    CSS — dead class — foi implementada em `src/app/globals.css`). Cada card tem largura responsiva
    `w-[78%] sm:w-[44%] lg:w-[22%]` — a proporção não fecha exatamente 4/2/1 cards por breakpoint de
    propósito, deixando uma fatia do próximo card visível como indicação de scroll. Setas
    `ChevronLeft`/`ChevronRight` (mesmo padrão visual do `RoteirosCarousel`) ficam `hidden sm:flex`
    (mobile navega por gesto de arrastar) e chamam `scrollBy(container.clientWidth * 0.9)`, com
    `scroll-snap` do CSS ajustando o alinhamento final ao card mais próximo. Estado
    `canScrollPrev`/`canScrollNext` (via listener de `scroll` + `resize`) desabilita visualmente a
    seta quando não há mais para onde rolar naquele sentido.
  - **Passeio 1 — Ilha do Campeche** (`slug: 'ilha-do-campeche'`): título "Descubra o 'Caribe
    Brasileiro': Roteiro Exclusivo de Barco para a Ilha do Campeche". Imagem do card/hero:
    `public/images/passeios/ilha-do-campeche.jpg` (foto real, enviada pelo usuário).
  - **Página própria** `src/app/passeios/ilha-do-campeche/page.tsx` — Server Component estático,
    mesmo padrão `Header` + hero (imagem full-bleed, `object-[center_20%]` para compensar o
    enquadramento retrato da foto original em um banner largo e baixo — sem o ajuste, o corte
    automático do `object-cover` mostrava só água) + `Footer` das demais páginas institucionais.
    Artigo completo (`<article>`, mesma tipografia das páginas institucionais — `h2` com
    `text-2xl sm:text-3xl font-bold text-[#0B2447]`, `<ul>`/`<ol>` com `list-disc`/`list-decimal`):
    problema do acesso tradicional (escunas/botes) → experiência premium de lancha particular →
    diferenciais do Boatzy (mesma lista de benefícios da home, reaproveitada em prosa) → atividades
    na ilha (snorkel, churrasco a bordo, trilhas guiadas) → dicas práticas (antecedência, vento,
    horário) → CTA final (cartão `bg-[#0B2447]`) para `/buscar`. Segunda foto real
    (`ilha-do-campeche_01.JPG`) inserida como imagem full-width no meio do artigo, ilustrando a
    seção do acesso tradicional (mostra os barcos/lotação da praia — coerente com o texto).
  - **Passeio 2 — Costa da Lagoa** (`slug: 'costa-da-lagoa'`): título "O Segredo da Costa da Lagoa:
    Navegando pelas Águas de Florianópolis". Imagem do card/hero:
    `public/images/passeios/costa-da-lagoa.png` (foto real, píer ao pôr do sol na Lagoa da
    Conceição).
  - **Página própria** `src/app/passeios/costa-da-lagoa/page.tsx` — mesmo padrão estrutural e de
    tipografia da página do Campeche (`Header` + hero full-bleed + `Footer`, `<article>` com os
    mesmos estilos de `h2`/`<ul>`). Conteúdo: introdução à Lagoa da Conceição → gastronomia e acesso
    exclusivo por água à vila da Costa da Lagoa → sugestões de restaurantes para ancorar (Restaurante
    Cabral/Ponto 19, Ponto 16/cachoeira, Coração de Mãe & Sabor da Costa) → esportes aquáticos
    (SUP/Wakeboard) → experiência de navegar com barco particular vs. baleeiras públicas → mesmos 6
    diferenciais do Boatzy em prosa → CTA final para `/buscar`. Segunda foto real
    (`costa-da-lagoa-01.png`, vista aérea do canal/píer de barcos) inserida como imagem full-width no
    meio do artigo, logo após a seção "A Experiência de ser um Navegador" (menciona as
    &quot;baleeiras&quot; — coerente com a foto).
  - **Passeio 3 — Caixa D'Aço** (`slug: 'caixa-d-aco'`): título "O Destino Mais Badalado do
    Litoral: Roteiro Náutico para o Caixa D'Aço". Imagem do card/hero:
    `public/images/passeios/caixa-d-aco.png` (foto real, vista aérea da enseada em Porto Belo).
  - **Página própria** `src/app/passeios/caixa-d-aco/page.tsx` — mesmo padrão estrutural e de
    tipografia dos dois artigos anteriores. Conteúdo: introdução à enseada de Porto Belo → os bares
    flutuantes e a curiosidade do clipe "Ai Se Eu Te Pego" (Michel Teló, gravado no local) →
    experiência VIP de chegar de lancha particular, com dica de ouro (sair cedo, trajeto a partir de
    Floripa/BC) e público-alvo (despedidas de solteiro, grupos) → mesmos 6 diferenciais do Boatzy em
    prosa → CTA final para `/buscar`. Duas fotos reais no meio do artigo:
    `caixa-d-aco-02.png` (bar flutuante com banda ao vivo e banhistas), logo após a seção dos bares
    flutuantes; `caixa-d-aco-01.png` (dezenas de barcos ancorados lado a lado), logo após a seção da
    experiência VIP — cada uma ilustrando o trecho do texto que a precede.
  - **Nota de implementação (bug recorrente):** em listas com `<strong>Rótulo:</strong> texto` na
    mesma linha JSX, uma ocorrência isolada por artigo perdeu o espaço entre `</strong>` e a palavra
    seguinte no HTML renderizado, apesar do código-fonte ter um espaço normal (confirmado por `od -c`
    — sem caractere invisível). Causa não identificada (não é um padrão reproduzível: itens
    estruturalmente idênticos no mesmo arquivo renderizam corretamente). Correção aplicada nos casos
    encontrados: espaço trocado por `{' '}` explícito logo após o `</strong>`. Os três artigos foram
    reverificados item a item via `eval` no browser após a correção.
  - **Passeio 4 — Praia do Tinguá** (`slug: 'praia-do-tingua'`): título "O Refúgio Exclusivo dos
    Barcos: A Magia da Praia do Tinguá". Imagem do card/hero:
    `public/images/passeios/praia-do-tingua.png` (foto real, vista aérea da enseada em Governador
    Celso Ramos).
  - **Página própria** `src/app/passeios/praia-do-tingua/page.tsx` — mesmo padrão estrutural e de
    tipografia dos três artigos anteriores. Conteúdo: introdução à enseada de Governador Celso
    Ramos → o "clube privado" ao ar livre (acesso terrestre difícil, proteção natural contra vento
    que deixa o mar "liso") → gastronomia e estrutura à beira-mar (trapiches, embarcações de apoio)
    → "Assuma o Leme" (experiência de ser Navegador) → mesmos 6 diferenciais do Boatzy em prosa →
    CTA final para `/buscar`. Segunda foto real (`praia-do-tingua-01.png`, amanhecer com barcos em
    água parada) inserida como imagem full-width logo após a seção do "clube privado", reforçando
    visualmente a descrição do mar liso/calmo. Todos os itens de lista já escritos com `{' '}`
    explícito após o `</strong>` (precaução contra o bug de espaço acima) e reverificados via `eval`
    no browser.
  - **Passeio 5 — Praia e Ilha de Palmas** (`slug: 'praia-de-palmas'`): título "Águas de Padrão
    Internacional: Navegando pela Praia e Ilha de Palmas". Imagem do card/hero:
    `public/images/passeios/praia-de-palmas.png` (foto real, vista aérea da praia em Governador
    Celso Ramos). Único artigo até agora com apenas 1 foto (sem imagem no meio do texto).
  - **Página própria** `src/app/passeios/praia-de-palmas/page.tsx` — mesmo padrão estrutural e de
    tipografia dos artigos anteriores. Conteúdo: introdução à Ilha de Palmas → o selo internacional
    "Bandeira Azul" (já ostentado pela Praia de Palmas, mesma baía) e a qualidade da água →
    experiência de Navegador (snorkel, costões rochosos, ilha desabitada) → mesmos 6 diferenciais do
    Boatzy em prosa → CTA final para `/buscar`. Itens de lista com `{' '}` explícito após o
    `</strong>` e reverificados via `eval` no browser.

---

## 19. Futuro

- Chat — **implementado nos dois lados** (gestor e cliente), em tempo real (ver §21)
- Notificações  
- App mobile  
- Antifraude
- Tela do cliente para acompanhar suas reservas (status + observação do gestor) — ver §20
- Reserva de **embarcação** pelo site (hoje só roteiro — ver §20)
- Pagamento na reserva (Asaas — em implantação por fases, ver §34) — hoje a reserva ainda é apenas solicitação sem cobrança
- Filtros adicionais na busca (tipo de embarcação, faixa de preço)
- Visualização em mapa no `/buscar`
- Avaliações reais em `/roteiros/[id]`

---

## 20. Reservas de Roteiro (solicitação do cliente → painel do gestor)

Migration: `supabase/migrations/021_reservas_roteiro.sql`

Fluxo de **solicitação** de reserva de roteiro feito pelo cliente no site. A reserva nasce
**`pendente`** e o gestor (owner do roteiro) a **confirma** ou **recusa** no painel, com uma
observação retornada ao cliente. **Sem etapa de pagamento** neste momento (solicitação apenas).

> Escopo: reserva de **roteiro** (§20.2–20.3) e de **embarcação** (§20.7). O fluxo, o resumo
> (`/reservas/novo`) e a action `criarReserva` são compartilhados pelos dois tipos.

### 20.1 Modelo de dados

Enum `reserva_status`: `'pendente' | 'confirmada' | 'recusada' | 'cancelada' | 'concluida'`
(os dois últimos: migration 025).

- `recusada` = negativa do **gestor**; `cancelada` = cancelamento do **cliente** (grava
  `reserva.cancelada_em timestamptz`, migration 025), permitido em `pendente`/`confirmada`.
- `concluida` = `confirmada` com `data_reserva` no passado. Transição **lazy** via
  `concluirReservasVencidas()` (`src/lib/reservas.ts`, `server-only`): `UPDATE` global
  (`status='confirmada' AND data_reserva < hoje` no fuso `America/Sao_Paulo`), chamado no início de
  `/minhas-reservas` e `/painel/agendamentos`. Sem cron. `concluida` habilita a avaliação (§22).
Enum `reserva_tipo` (migration 022): `'roteiro' | 'embarcacao'`. Constraint `reserva_tipo_alvo_chk`
garante coerência: tipo `roteiro` exige `roteiro_id`; tipo `embarcacao` exige `embarcacao_id`.
Em reservas de embarcação, `item_nome` guarda o **nome da embarcação** (título-snapshot) e não há
`reserva_adicional` (adicionais só existem para roteiro, via `roteiro_catalogo`).

#### Tabela `reserva`

```sql
id                 uuid PK
tipo               reserva_tipo NOT NULL DEFAULT 'roteiro'        -- 'roteiro' | 'embarcacao' (migration 022)
roteiro_id         uuid FK → roteiro(id) ON DELETE CASCADE        -- nullable (migration 022): null em reserva de embarcação
embarcacao_id      uuid FK → embarcacao(id) ON DELETE SET NULL   -- derivado do roteiro / alvo da reserva de embarcação
cliente_id         uuid FK → users(id) ON DELETE CASCADE          -- quem solicitou (logado)
owner_id           uuid FK → users(id) ON DELETE CASCADE          -- gestor (roteiro.owner_id)
-- solicitação
data_reserva       date NOT NULL
flexibilidade      smallint                                       -- dias (do filtro de busca)
quantidade_pessoas integer NOT NULL
-- snapshot de valores no momento da solicitação
item_nome          text NOT NULL                                  -- nome-snapshot do alvo (roteiro ou embarcação); renomeado de roteiro_nome na migration 023
preco_base         numeric(12,2)
total_adicionais   numeric(12,2) NOT NULL DEFAULT 0
taxa_servico       numeric(12,2)                                  -- valor em R$ da taxa de serviço aplicada
taxa_percent       numeric(5,2)                                   -- snapshot da % efetiva do gestor na solicitação (migration 20260812e; ver §14). Desde 30/09/2026 gravada SEMPRE, inclusive com preço "a combinar" (taxa_servico NULL) — o pedido (§34.8) usa essa taxa no aceite
total_estimado     numeric(12,2)                                  -- já líquido de desconto de cupom (ver §20.8)
-- cupom aplicado (migration 20260812d_cupom_reserva_bloqueio.sql) — ver §20.8
cupom_id           uuid FK → cupom(id) ON DELETE SET NULL
cupom_codigo       text                                           -- snapshot do código
desconto_valor     numeric(12,2) NOT NULL DEFAULT 0
-- status / resposta do gestor
status             reserva_status NOT NULL DEFAULT 'pendente'  -- pendente | aguardando_pagamento | confirmada | recusada | cancelada | concluida | expirada (§34.11)
pagamento_exigido  boolean NOT NULL DEFAULT false              -- aceite gerou pedido (migration 20260930d)
aceita_em / expirada_em  timestamptz                           -- aceite do gestor / prazo de pagamento vencido
observacao_gestor  text
solicitado_em      timestamptz NOT NULL DEFAULT now()
respondido_em      timestamptz
created_at / updated_at  timestamptz (trigger update_reserva_updated_at)
```

#### Tabela `reserva_adicional` (snapshot dos itens do catálogo escolhidos)

```sql
id                  uuid PK
reserva_id          uuid FK → reserva(id) ON DELETE CASCADE
roteiro_catalogo_id uuid FK → roteiro_catalogo(id) ON DELETE SET NULL  -- referência
descricao           text NOT NULL          -- snapshot
valor               numeric(12,2) NOT NULL  -- snapshot
tipo                catalogo_tipo NOT NULL  -- snapshot ('produto'|'servico')
created_at          timestamptz
```

> **Snapshot:** `item_nome`, preços/totais e os itens em `reserva_adicional` são gravados no
> momento da solicitação. Mudanças posteriores no roteiro ou no catálogo **não** alteram reservas já
> registradas.

**RLS:**
- `reserva`: `service_role` total; cliente `SELECT`/`INSERT` onde `cliente_id = auth.uid()`; owner
  `SELECT`/`UPDATE` onde `owner_id = auth.uid()` (confirmar/recusar).
- `reserva_adicional`: `service_role` total; `SELECT` para cliente **ou** owner via `EXISTS` na
  `reserva` pai.
- As escritas reais rodam via `supabaseAdmin` nas server actions, validando posse no código.

Tipos TS adicionados em `src/types/supabase.ts`: tabelas `reserva`/`reserva_adicional` e
`export type ReservaStatus`.

**Índices únicos parciais** (migration `20260721_reserva_bloqueio_confirmada.sql`, além dos quatro
já existentes): `reserva_embarcacao_data_confirmada_uniq (embarcacao_id, data_reserva)` e
`reserva_roteiro_data_confirmada_uniq (roteiro_id, data_reserva)`, ambos `WHERE status =
'confirmada'` — impedem duas reservas confirmadas conflitantes no nível de banco. Detalhes e
motivação em §15-B → "Bloqueio por reserva confirmada".

### 20.2 Detalhe do roteiro — campos obrigatórios + pré-preenchimento

- `BookingCard` (`src/app/roteiros/[id]/_components/BookingCard.tsx`): **Data** e **Pessoas** são
  obrigatórios; clicar em "Solicitar Reserva" sem data exibe erro inline e não navega.
- Novas props `initialData` (`'yyyy-mm-dd'`), `initialFlex`, `initialPessoas` inicializam os campos.
- A página `/roteiros/[id]` lê `searchParams` (`data`/`flex`/`pessoas`) e repassa ao `BookingCard`.
- `RoteiroCard` (`src/app/buscar/_components/RoteiroCard.tsx`) recebe prop `query` e monta o href
  `/roteiros/[id]?data=...&flex=...&pessoas=...`; `/buscar` monta essa querystring a partir dos
  filtros ativos → o detalhe vem **pré-preenchido** quando o cliente chega pela busca.
- Ao confirmar, `BookingCard` navega para `/reservas/novo?roteiro=...&data=...&flex=...&pessoas=...&adicionais=id1,id2`.

### 20.2b Seletor de adicionais dentro do `BookingCard` (accordion)

- *(Removido em 24/10/2026 — substituído por `OpcionaisRoteiro`, ver §78.)*
- **Arquivo:** `src/app/roteiros/[id]/_components/AddonsAccordion.tsx` (`'use client'`) — consome
  `useCart()` (`CartContext.tsx`, já existente: `addons`/`selectedIds`/`toggle`/`selectedAddons`/
  `totalAdicionais`) e é renderizado dentro do próprio `BookingCard`, entre o campo **Pessoas** e o
  resumo de preço — substituiu o antigo `AddonsSection.tsx` (removido), que ficava numa seção à
  parte na coluna principal, longe do preço/CTA de reserva.
- **Gatilho do accordion:** fechado por padrão, com visual propositalmente chamativo (borda
  tracejada `border-[#0B3D91]/40`, fundo gradiente sutil `from-[#0B3D91]/5 to-cyan-500/5`, ícone
  `Sparkles`) e **copy persuasiva** para o cliente querer clicar — sem seleção: título **"Deixe seu
  passeio inesquecível!"** + subtítulo `"Este roteiro tem N opcionais para você. Clique e
  confira!"`; assim que algo é marcado, o título muda para **"Torne seu passeio inesquecível"** e o
  subtítulo passa a `"N selecionado(s) · R$ X"` (em destaque azul) — visível mesmo com o accordion
  fechado, deixando claro que os itens compõem o total.
- **Painel expandido:** mesma técnica de altura automática do accordion do FAQ (`grid-rows-[0fr]` →
  `grid-rows-[1fr]` + `overflow-hidden`, `transition-all duration-200`), lista vertical dos itens do
  catálogo (ícone por tipo — `Wrench` serviço / `Package` produto —, descrição, preço ou "Incluso",
  botão circular `+`/`✓`); clicar no item inteiro chama `toggle(item.id)`. Aviso "Todos são
  opcionais e somam ao total estimado da reserva" quando nada está selecionado ainda.
- Sem tabela nem componente próprios de "mini-carrinho": a lista de selecionados com botão de
  remover que existia solta no `BookingCard` foi removida — remover um item agora é clicar nele de
  novo dentro do accordion (mesmo gesto do `AddonsSection` original). O resumo de preço
  (`Diária`/`Adicionais` → `Valor estimado`, ver §20.2c) continua reagindo a `totalAdicionais`
  normalmente.
- `EmbarcacaoBookingCard` **não** ganhou este accordion — reserva de embarcação não tem adicionais
  (PRD §6.5).

### 20.2c Taxa de serviço oculta no detalhe — só aparece na confirmação

- **Motivação:** evitar ruído/confusão de preço na página de detalhe (roteiro/embarcação) antes de o
  cliente sequer confirmar data e pessoas; a taxa de serviço passou a ser mostrada só no momento em
  que já importa de verdade — a confirmação da solicitação.
- **`BookingCard`** (`src/app/roteiros/[id]/_components/BookingCard.tsx`) e
  **`EmbarcacaoBookingCard`** (`src/app/embarcacoes/[id]/_components/EmbarcacaoBookingCard.tsx`)
  perderam a prop `taxaPercent` e toda a lógica de `serviceFee`/`total` que dependia dela. O resumo
  de preço agora mostra só `Diária` (+ `Adicionais`, no roteiro, quando há selecionados) e um bloco
  final **"Valor estimado"** (antes "Total estimado") = `preço + adicionais`, **sem** a taxa — com
  uma nota abaixo: *"A taxa de serviço é calculada e exibida na confirmação da reserva."*
- As páginas `/roteiros/[id]` e `/embarcacoes/[id]` deixaram de chamar `getTaxaEfetiva()` e de
  passar `taxaPercent` a esses componentes — nada mais na página de detalhe depende dela.
- **Nada muda no cálculo real:** `/reservas/novo` (`ConfirmarReserva.tsx`) continua chamando
  `getTaxaEfetiva()` de forma independente no servidor (nunca recebe a taxa por prop/URL vinda do
  detalhe) e é lá que a linha "Taxa de serviço (`N`%)" e o "Total estimado" (já com taxa, cupom
  etc.) aparecem — comportamento inalterado, ver §20.3.

### 20.3 Página `/reservas/novo` (confirmação + criação) — roteiro

**Arquivo:** `src/app/reservas/novo/page.tsx` (Server Component). Só `?roteiro=<id>`: desde §39 não
há reserva direta de embarcação — `?embarcacao=<id>` (links antigos) cai no redirect "sem alvo"
para `/buscar`. `criarReserva`/`validarCupom` recebem `roteiroId` (sem `tipo`/`embarcacaoId`) e a
reserva é sempre gravada com `tipo = 'roteiro'`. As menções a embarcação abaixo são históricas.

- **Gate de auth:** `createClient()` SSR + `getUser()`; se não logado, redireciona para
  `/entrar?redirect_to=<url atual>`. Sem alvo → `/buscar` (roteiro) ou `/embarcacoes` (embarcação);
  faltando `data`/`pessoas` válidos → volta ao detalhe do alvo.
- Carrega o alvo (ativo), incluindo `owner_id` — usado para resolver `taxaPercent` via
  `getTaxaEfetiva` (ver §14). Para **roteiro**, reconstrói os adicionais a partir dos ids da query;
  para **embarcação**, não há adicionais. Exibe resumo (tipo, nome, localidade, data, pessoas,
  adicionais quando houver, diária + taxa de serviço (dinâmica) + total estimado).
- Componente client `_components/ConfirmarReserva.tsx` (props `tipo`, `roteiroId?`, `embarcacaoId?`,
  `preco`, `totalAdicionais`, `taxaPercent`, …): desenha o bloco "Valores" (Diária, Adicionais, Taxa de serviço,
  Desconto quando houver cupom aplicado, Total estimado) — esse bloco saiu de `page.tsx` para cá
  porque precisa reagir ao cupom em tempo real (ver §20.8). Botão "Confirmar solicitação" →
  server action `criarReserva`; em sucesso mostra "Solicitação enviada! (Pendente)".

**Server action `criarReserva`** (`src/app/reservas/novo/actions.ts`):
```ts
criarReserva(input: {
  tipo: 'roteiro' | 'embarcacao',
  roteiroId?, embarcacaoId?, data, flex?, pessoas, adicionaisIds[], cupomCodigo?
}) → { ok: true, reservaId } | { ok: false, error }
```
Revalida auth e recarrega o alvo **no servidor** via `resolverAlvo()` (não confia em valores do
client) — helper interno reaproveitado também pela pré-visualização de cupom (`validarCupom`, ver
§20.8). Para roteiro, recarrega os adicionais; para embarcação, carrega `embarcacao` ativa
(preço/owner). **Recusa a solicitação se a data já tiver reserva confirmada** para a embarcação (ou
o roteiro, quando sem vínculo) — `getDatasReservadasEmbarcacao`/`getDatasReservadasRoteiro`
(`src/lib/reservas.ts`, ver §15-B). Recalcula `preco_base`/`total_adicionais`/`taxa_servico`/`taxa_percent` (este último via `getTaxaEfetiva(alvo.ownerId)` — ver §14);
se `cupomCodigo` vier preenchido, valida e aplica o desconto (§20.8) antes de calcular
`total_estimado`. Insere `reserva` (status `pendente`, `tipo`, `cliente_id = user.id`, `owner_id`,
`roteiro_id`/`embarcacao_id` conforme o tipo, `cupom_id`/`cupom_codigo`/`desconto_valor`) +
(roteiro) linhas em `reserva_adicional` (snapshot). Se o insert dos adicionais falhar, a reserva é
revertida; se o registro do uso do cupom perder uma corrida de limite (§20.8), a reserva também é
revertida.

### 20.3b Previsão do tempo na confirmação (Open-Meteo)

- **Motivação:** ajudar o cliente a se planejar (roupa, protetor solar, expectativa de vento/mar)
  no momento em que ele já escolheu data e local — antes de confirmar a solicitação.
- **`src/lib/weather.ts`** — `buscarPrevisaoTempo(lat, lng, dataISO)`, `server-only`. Chama a API
  pública e gratuita do [Open-Meteo](https://open-meteo.com) (`GET
  https://api.open-meteo.com/v1/forecast`, sem chave/autenticação), pedindo os campos diários
  (`weathercode`, `temperature_2m_max/min`, `apparent_temperature_max`, `precipitation_sum`,
  `precipitation_probability_max`, `windspeed_10m_max`, `windgusts_10m_max`, `uv_index_max`,
  `sunrise`, `sunset`) e horários (`temperature_2m`, `weathercode`, `precipitation_probability`,
  filtrados para 06h–20h) só para a data pedida (`start_date=end_date=dataISO`), `timezone=auto`.
  Cache via `fetch(..., { next: { revalidate: 1800 } })` (30 min) — não precisa ser tempo real.
- **Nunca lança/quebra a página de reserva.** Retorna um `ResultadoPrevisao` com 3 estados:
  - `{ status: 'ok', previsao }` — dados completos.
  - `{ status: 'fora-do-alcance' }` — a data está a mais de **15 dias** de hoje
    (`DIAS_MAX_PREVISAO = 15`; até 19/10/2026 era 16). A previsão diária gratuita do Open-Meteo
    cobre 16 dias **contando hoje** (hoje + 15) — verificado contra a API em 19/10/2026: `start_date`
    = hoje + 16 responde `error: true` ("out of allowed range"), então com o limite 16 essa data caía
    no estado `indisponivel` em vez do aviso. Checado
    **localmente antes** de chamar a API (evita requisição desnecessária); datas negativas (passado)
    também caem aqui por segurança, embora não devam ocorrer (calendário já bloqueia).
  - `{ status: 'indisponivel' }` — qualquer falha de rede/parsing/HTTP não-2xx (`try/catch` + log
    em `console.error`, nunca propaga).
- **Coordenadas:** `src/app/reservas/novo/page.tsx` passou a selecionar `latitude, longitude` do
  `roteiro`/`embarcacao` (coordenada exata, quando cadastrada) **e** `municipios ( latitude,
  longitude )` como fallback (centro do município) — usa a primeira que existir
  (`alvo.latitude ?? alvo.municipios?.latitude`, idem `longitude`). Sem nenhuma das duas, a seção
  simplesmente não aparece (`buscarPrevisaoTempo` não é chamado).
- **Componente:** `src/app/reservas/novo/_components/PrevisaoTempoCard.tsx` (`'use client'`, só
  para os toggles — o fetch em si é 100% server-side). Renderizado **acima** do card "Alvo"
  (embarcação/roteiro) em `page.tsx`, com `dataLabel` formatado sem o sufixo de flexibilidade
  (`formatDateLabel(data, 0)` — a previsão é sempre para o dia exato escolhido, não para a janela
  de flexibilidade).
  - **A div inteira nasce colapsada** (`aberto`, `useState(false)`) para ocupar pouco espaço no
    topo da página de confirmação — só o cabeçalho compacto fica visível (ícone, temperatura,
    condição, badge da data) até o cliente clicar nele; o resto (estatísticas, sol, hora a hora,
    rodapé de fonte) fica num `<div>` irmão do cabeçalho, expandido com a mesma técnica
    `grid-rows-[0fr]→[1fr]` + `overflow-hidden` usada nos demais accordions do site. O cabeçalho é
    sempre um `<button>` (nunca envolve outro `<button>`, para não aninhar elementos interativos —
    o toggle de "Ver previsão hora a hora", abaixo, fica fora dele) com `ChevronDown` que gira
    180° quando aberto.
  - **Card "ok":** cabeçalho com faixa em gradiente que muda pela `paleta` da condição
    (`ensolarado` / `nublado` / `chuvoso` / `tempestuoso`, mapeada a partir do [WMO weather code]
    retornado pelo Open-Meteo — tabela completa em `TABELA_CODIGOS`), ícone grande (`lucide-react`,
    lookup estático `CODIGO_ICONE` — **não** uma função que retorna componente, para não disparar o
    lint `react-hooks/static-components`; mesmo padrão de `cfg.icon` já usado em
    `CatalogoSelector.tsx`), temperatura máx/mín, condição + localidade, sensação térmica. No corpo
    expansível: grid de 4 estatísticas (Vento + rajada, Chance de chuva, Volume esperado, Índice UV
    com rótulo qualitativo — Baixo/Moderado/Alto/Muito alto/Extremo), linha de nascer/pôr do sol, e
    um **segundo accordion aninhado "Ver previsão hora a hora"** (também fechado por padrão) com
    tira horizontal rolável de cards por hora (ícone, hora, temperatura, % de chuva quando > 0).
  - **Card "fora-do-alcance":** mesmo padrão de cabeçalho clicável + corpo expansível, tom neutro
    (não é erro), ícone `CloudOff`; expandido explica o motivo e sugere voltar mais perto da data.
  - **Card "indisponivel":** mesmo padrão, tom neutro; expandido mostra mensagem curta deixando
    claro que **não afeta a solicitação de reserva**.
  - **Rodapé de fonte/disclaimer** (`RodapeFonte`, igual nos 3 estados): ícone `Info` + texto
    deixando explícito que é previsão sujeita a mudanças, só informativa, e que **o Boatzy não se
    responsabiliza pela exatidão dos dados nem pelas condições reais no dia do passeio** — seguido
    de link "Fonte: Open-Meteo.com" (`https://open-meteo.com`, `target="_blank" rel="noopener
    noreferrer"`, ícone `ExternalLink`).

### 20.4 Painel — `/painel/agendamentos` (Agendamentos/Reservas: calendário e lista)

**Arquivos:** `src/app/painel/(gestao)/agendamentos/page.tsx` + `_components/AgendamentosVisoes.tsx`
+ `_components/AgendamentosCalendar.tsx` + `_components/ReservasLista.tsx` + `_components/visao.ts`
+ `actions.ts`. Item do menu lateral: **AGENDAMENTOS/RESERVAS** (rota inalterada).

Todas as reservas dos roteiros/embarcações do gestor (`owner_id`) em duas visualizações (abas).

- A página (Server Component) carrega os eventos: `id, tipo, data_reserva, data_fim_reserva,
  quantidade_diarias, status, item_nome, quantidade_pessoas, modalidade_preco, total_estimado,
  pagamento_exigido` + embeds `cliente:users!reserva_cliente_id_fkey ( name )`,
  `roteiro ( horario_saida )` e `pedido ( status, valor_total )` (pedido principal, 1:1), ordenados
  por `data_reserva`; soma `avulsas_abertas` por reserva via `resumoAvulsasPorReserva` (§34.16).
  Contador de pendentes e de cobranças adicionais em aberto no cabeçalho.
- **Abas** (`AgendamentosVisoes`, `'use client'`): **Calendário** | **Lista de reservas**. A última
  aba escolhida fica no cookie `painel_agendamentos_visao` (`calendario`|`lista`, `path=/painel`,
  1 ano), gravado por `salvarVisao()` e lido no servidor por `parseVisao()` (`visao.ts`) — a página
  já abre na última visão, sem piscar. Sem cookie/valor inválido → `calendario`.
- `AgendamentosCalendar` (`'use client'`, tipo `ReservaEvento`; exporta `STATUS`, `TIPO`, `WEEKDAYS`,
  `MESES` reutilizados pela lista):
  - **Views:** mês (default) e semana, via segmented control; navegação anterior/hoje/próximo.
  - **Cores por status:** Pendente = âmbar/laranja, Confirmada = verde, Recusada = vermelho,
    Cancelada pelo cliente = cinza, Concluída = azul (sky). **Ícone por tipo:** roteiro = `MapPin`,
    embarcação = `Ship`. Legenda no rodapé (derivada do mapa `STATUS`).
  - Cada reserva é um *chip* clicável agrupado por `data_reserva`; no mês mostra até 3 + "+N mais".
    O chip leva a `/painel/agendamentos/[id]`.
- **Painel lateral de pendentes** (`_components/PendentesList.tsx`, só na aba Calendário): quando há
  reservas `pendente`, divide o espaço em **70% calendário / 30% lista** (`grid xl:grid-cols-10` →
  `col-span-7` + `col-span-3`), exibindo ao lado apenas as pendentes (cliente, tipo, roteiro, data,
  pessoas; link para o detalhe; sticky + scroll). Sem pendentes, o calendário ocupa a largura inteira.
- **Lista de reservas** (`ReservasLista`, `'use client'`): linha do tempo vertical, agrupada por mês,
  com o marcador **Hoje** (dia de `hojeISO()`, Brasília). Três níveis de destaque:
  1. **Próxima reserva** — card em gradiente marinho com as reservas *ativas* (`pendente`,
     `aguardando_pagamento`, `confirmada`) do dia mais próximo ≥ hoje (mais de uma se caírem no mesmo
     dia), com contagem relativa ("Hoje", "Amanhã", "Em N dias") e botão "Ver detalhes".
  2. **Por vir** — demais reservas de hoje em diante, em cards brancos com ponto colorido do status;
     futuras recusadas/canceladas/expiradas aparecem esmaecidas.
  3. **Já passaram** — reservas com data < hoje, esmaecidas; mostra as 3 mais recentes e o botão
     "Ver N reservas anteriores" expande o restante.
  - Cada item: dia da semana/dia/mês, horário (`roteiro.horario_saida` HH:MM; embarcação sem horário
    → "Dia inteiro"; roteiro sem horário → "Horário a combinar"), período e nº de diárias quando
    `data_fim_reserva` ≠ `data_reserva`, cliente, item, pessoas, valor (`pedido.valor_total` ou
    `total_estimado`), badge de **status** da reserva, badge de **pagamento** e badge de cobranças
    adicionais em aberto. Ordenação: `data_reserva`, depois `horario_saida`.
  - **Pagamento** (`pagamentoDe`): com pedido → status do pedido (Pago, Aguardando pagamento,
    Pagamento expirado/cancelado, Reembolsado [parcialmente], Pagamento em disputa); sem pedido →
    `pendente` = "Cobrança após o aceite", `confirmada`/`concluida` = "Pagamento direto com o cliente",
    demais = "Sem cobrança".
  - Clique em qualquer item → `/painel/agendamentos/[id]` (todos os detalhes). Cabeçalho com contagem
    "por vir" / "já passaram"; estado vazio quando não há reservas.

### 20.5 Painel — detalhe da reserva `/painel/agendamentos/[id]`

**Arquivos:** `src/app/painel/(gestao)/agendamentos/[id]/page.tsx` +
`_components/ReservaAcoes.tsx`.

- Server Component: valida auth e **posse** (`owner_id = user.id`); 404 caso contrário. Carrega a
  reserva completa com `cliente:users!reserva_cliente_id_fkey ( name, email, cpf_cnpj, avatar_url )`,
  `roteiro ( nome, embarcacao_id, municipios … )`, `embarcacao ( nome )` e `reserva_adicional`.
- Exibe: tipo + status, dados do cliente, detalhes do pedido (data, pessoas, embarcação, solicitado
  em), adicionais, breakdown de valores e a observação já registrada.
- **Aviso de conflito:** quando a reserva está `pendente` e a mesma data já foi tomada por outra
  reserva **confirmada** (mesma embarcação ou mesmo roteiro — mesma checagem de §15-B), um banner
  âmbar aparece acima de `ReservaAcoes` avisando que a confirmação vai falhar; a decisão de recusar
  continua manual (nada é feito automaticamente).
- `ReservaAcoes` (`'use client'`): para reservas **pendentes**, botões **Confirmar** / **Cancelar
  reserva** abrem um textarea de observação; chamam as server actions e dão `router.refresh()`.
  Para reservas já resolvidas, mostra aviso de que não há ações pendentes.
- `AdicionarAoCalendario` (`'use client'`): botão **"Adicionar ao Google Calendar"** que abre o
  template `https://calendar.google.com/calendar/render?action=TEMPLATE&...` em nova aba, com o
  evento de **dia inteiro** já preenchido — `text` = `"<item> — <cliente>"`, `dates` = data da
  reserva (fim exclusivo no dia seguinte), `location` = localidade e `details` com cliente, pessoas,
  embarcação, adicionais e total. (A reserva é de granularidade diária — sem horário específico.)

**Server actions** (`actions.ts`, reutilizadas pelo detalhe):
- `confirmarReserva(reservaId, observacao?)` → `status = 'confirmada'`.
- `recusarReserva(reservaId, observacao?)` → `status = 'recusada'`.
- Ambas validam auth + role `gestor`/`admin` + posse (`owner_id`), gravam `observacao_gestor` e
  `respondido_em = now()`, e `revalidatePath('/painel/agendamentos')`.
- `confirmarReserva` primeiro checa se a data já está confirmada para a embarcação/roteiro (mesma
  lógica de §15-B, usando o vínculo **atual** do roteiro via embed `roteiro ( embarcacao_id )`, não
  o snapshot em `reserva.embarcacao_id`) — se houver conflito, retorna erro sem atualizar. O
  `UPDATE` também trata `error.code === '23505'` (violação dos índices únicos parciais) como a
  mesma mensagem de conflito, como rede de segurança contra confirmação concorrente.

### 20.5b Painel — Clientes `/painel/clientes`

**Arquivos:** `src/app/painel/(gestao)/clientes/page.tsx` +
`_components/ClientesGrid.tsx`.

- **Server Component:** valida auth (sem sessão → `/painel/login`). Via `supabaseAdmin`, consulta
  `reserva` filtrando `owner_id = user.id`, selecionando `solicitado_em` +
  `cliente:users!reserva_cliente_id_fkey ( id, name, email, cpf_cnpj, avatar_url, created_at )`.
- **Agregação em memória:** as linhas de reserva são agrupadas por `cliente.id` num `Map`, de modo
  que cada cliente aparece **uma única vez**, acumulando `total_reservas` (contagem) e
  `ultima_reserva` (maior `solicitado_em`). `cliente_desde` = `users.created_at`. Resultado tipado
  como `ClienteListItem[]`.
- `ClientesGrid` (`'use client'`): **lista somente leitura, sem ações**. Colunas: Cliente
  (avatar + nome + "cliente desde"), E-mail, CPF/CNPJ, Reservas, Última reserva. Suporta **busca**
  (nome, e-mail ou CPF/CNPJ), **ordenação por coluna** (`nome`, `email`, `cpf`, `total_reservas`,
  `ultima_reserva`) e **paginação** client-side (`PAGE_SIZE = 10`). Ordenação inicial:
  `ultima_reserva desc`. Mesmo padrão visual de `EmbarcacoesGrid`. Avatares dependem dos
  `images.remotePatterns` já liberados (Google/Facebook) em `next.config.ts` (ver §13).

### 20.6 Cliente — menu do usuário + `/minhas-reservas`

**Menu do usuário (`src/components/layout/UserMenu.tsx`):** o avatar no `Header` vira um *dropdown*
(click-outside/ESC fecham) com cabeçalho (nome/email) e itens **Minhas reservas**
(`/minhas-reservas`), **Minha conta** (`/minha-conta`) e **Sair**. No mobile, os mesmos links
aparecem no menu sanfonado para usuários logados.

**`/minhas-reservas`** (`src/app/minhas-reservas/page.tsx`, Server Component):
- Gate de auth: sem sessão → `/entrar?redirect_to=/minhas-reservas`.
- Lista as reservas onde `cliente_id = user.id` (via `supabaseAdmin`), ordenadas por
  `solicitado_em desc`, com `roteiro ( nome, municipios …, roteiro_imagens )`, `embarcacao ( nome )`
  e `reserva_adicional`.
- A página chama `concluirReservasVencidas()` antes de listar (transição lazy → `concluida`).
- Cada card mostra tipo, status (rótulos do cliente: Pendente = "Aguardando confirmação",
  Confirmada, Recusada, Cancelada, Concluída), data, pessoas, adicionais, total estimado, **a
  resposta do gestor** (`observacao_gestor` + `respondido_em`) ou uma nota de estado quando ainda
  não respondida, e link "Ver roteiro".
- **Cancelar reserva** (`_components/CancelarReservaButton.tsx`, `'use client'`): visível em
  `pendente`/`confirmada`; confirmação inline ("Cancelar esta reserva?" → Sim/Voltar) e chama a
  server action `cancelarReserva(reservaId)` (`src/app/minhas-reservas/actions.ts`): valida sessão +
  posse (`cliente_id`) + status permitido, grava `status='cancelada'` + `cancelada_em=now()`,
  revalida `/minhas-reservas` e `/painel/agendamentos`.
- **Avaliar** (reserva `concluida`): ver §22.

**`/minha-conta`** (`src/app/minha-conta/page.tsx`, Server Component): gate de auth (sem sessão →
`/entrar?redirect_to=/minha-conta`). Carrega o registro de `public.users` (`name, email, cpf_cnpj,
phone, birthday, avatar_url, created_at`) via `supabaseAdmin` e deriva os **provedores de login** de
`user.identities[].provider` ∪ `user.app_metadata.providers` (fallback `['email']`).
`canChangePassword = providers.includes('email')`. Passa tudo para o client `MinhaContaForm`.

**`_components/MinhaContaForm.tsx`** (`'use client'`) — no topo, uma **barra de atalhos** (`<nav>`
sticky abaixo do `Header`, `top-16`) com "tabs-âncora" (Dados pessoais, Meu endereço, Notificações,
Segurança); clicar faz `scrollIntoView({behavior:'smooth'})` até a seção (cada seção tem `id` +
`scroll-mt-32` para não ficar sob o header/barra). Um `IntersectionObserver` (scroll-spy) destaca o
atalho da seção visível. Abaixo, os blocos:
1. **Cartão de identidade:** avatar (ou inicial do nome), nome, e-mail, "cliente desde"
   (`created_at` em pt-BR) e chips dos provedores vinculados (`E-mail e senha`, `Google`, …).
2. **Dados pessoais:** edita **nome**, **CPF** (`maskCPF` + `isValidCPF`), **celular**
   (`PhoneInput` com `initialE164` pré-preenchido) e **data de nascimento** (`<input type="date">`,
   coluna `users.birthday`, já existente desde a migration `001_create_users_table.sql` mas sem
   nenhuma tela que a editasse até aqui). **Campo opcional** — sem asterisco de obrigatório, rótulo
   com o sufixo "(opcional)"; se vazio, grava `NULL`. Quando preenchido, `isValidBirthday`
   (`src/lib/validators.ts`) exige uma data real (rejeita ex. `2023-02-30`, que o `Date` do JS
   normalizaria silenciosamente para março) e **não futura** — sem qualquer restrição de idade
   mínima/máxima. O próprio input já tem `max` = data de hoje (bloqueio nativo no seletor do
   navegador), e a mesma checagem roda de novo no client antes do submit e na server action (defesa
   em profundidade). E-mail é **somente leitura** (troca de e-mail exige reconfirmação no Auth —
   fora de escopo). Salva via server action **`atualizarPerfil`** (`src/lib/conta-actions.ts`,
   `'use server'`): valida sessão + nome + CPF + data de nascimento, faz `update` em `public.users`
   (`name, cpf_cnpj` só dígitos, `phone` E.164 ou `null`, `birthday` `'yyyy-mm-dd'` ou `null`,
   `updated_at`) com `supabaseAdmin`, e `revalidatePath('/minha-conta')`.
3. **Meu endereço (opcional):** CEP, estado (select de `estados`), município (select dependente,
   carregado por estado), bairro, logradouro, número e complemento — **todos opcionais**. Reusa a
   **mesma lógica do cadastro de roteiro**: ao digitar o CEP (8 dígitos) consulta o **ViaCEP**
   (`https://viacep.com.br/ws/{cep}/json/`), autopreenche logradouro/bairro, mapeia `uf` → estado,
   carrega os municípios daquele estado e casa o município por nome normalizado. Os municípios vêm
   da server action **`getMunicipiosByEstado`** (`conta-actions.ts`, consulta `municipios` por
   `estado_id`); a página já entrega `estados` e os `municipiosIniciais` do endereço salvo. Salva via
   **`atualizarEndereco`** (`conta-actions.ts`, `'use server'`): grava `endereco_*` em `public.users`
   (estado/município como id; campos vazios viram `NULL`) e `revalidatePath('/minha-conta')`.
4. **Notificações:** toggle **"Receber e-mail de notificação de novas conversas"**
   (`notif_email_conversas`, padrão **habilitado**). Salva **na hora** ao alternar (UI otimista com
   rollback em erro) via server action **`atualizarNotifEmailConversas(ativo)`** (`conta-actions.ts`).
   O toggle é um `<button role="switch">` acessível. O envio de e-mail em si é descrito em
   "§ Notificação de novas conversas por e-mail".
5. **Segurança:** só quando `canChangePassword`. Form de troca de senha (senha atual + nova senha
   forte com `PasswordRequirements` + confirmação). No submit: **reautentica** com
   `signInWithPassword({ email, senha atual })` (client SSR) — se falhar → "Senha atual incorreta" —
   e então `updateUser({ password })`. Contas somente-SSO não veem o form: mostram um aviso de que a
   senha é gerenciada pelo provedor. Reusa `isStrongPassword`/`PASSWORD_RULES` de
   `src/lib/validators.ts` — mesma política do cadastro.

`PhoneInput` ganhou a prop opcional `initialE164`: deduz país (DDI de maior comprimento que casa o
prefixo) + dígitos nacionais para pré-preencher o campo.

### 20.7 Reserva de embarcação (cliente)

> ⛔ **Descontinuada em 12/10/2026 (§39):** `EmbarcacaoBookingCard` apagado, `/embarcacoes/[id]`
> redireciona e `/reservas/novo` só aceita roteiro. Reservas antigas com `tipo = 'embarcacao'`
> continuam exibidas/geridas (painel, "Minhas reservas", pedidos, `getDatasReservadasEmbarcacao`).
> Texto abaixo mantido como histórico.

Espelha o fluxo de roteiro (§20.2–20.3), **sem adicionais** (não existe `embarcacao_catalogo`).

- **`EmbarcacaoBookingCard`** (`src/app/embarcacoes/[id]/_components/EmbarcacaoBookingCard.tsx`,
  `'use client'`): sidebar da página `/embarcacoes/[id]` com **Data** e **Pessoas** obrigatórios,
  calendário respeitando `disponibilidade_dias_semana` + `embarcacao_disponibilidade_bloqueio`, e
  breakdown (diária + taxa de serviço dinâmica, via prop `taxaPercent` — ver §14 + total). Aceita `initialData`/`initialFlex`/`initialPessoas`
  (pré-preenchimento). Ao confirmar, navega para
  `/reservas/novo?embarcacao=...&data=...&flex=...&pessoas=...`.
- **`EmbarcacaoCard`** (`src/app/embarcacoes/_components/EmbarcacaoCard.tsx`) recebe prop `query` e
  monta o href `/embarcacoes/[id]?data=...&flex=...&pessoas=...`; `/embarcacoes` monta essa
  querystring a partir dos filtros ativos → o detalhe vem **pré-preenchido** ao chegar pela busca.
- O restante (confirmação em `/reservas/novo`, criação via `criarReserva`, calendário do painel,
  detalhe `/painel/agendamentos/[id]`, "Minhas reservas") já trata `tipo = 'embarcacao'`.

### 20.8 Aplicação de cupom de desconto na reserva

Migration: `supabase/migrations/20260812d_cupom_reserva_bloqueio.sql`. Fecha o ciclo aberto pelo
módulo de Cupons do admin (§25.9): o cliente aplica o código em `/reservas/novo`, com validação em
tempo real e proteção contra tentativa por força bruta.

**Onde o desconto incide:** sai **só da taxa de serviço** — desde 30/09/2026 (decisão D7 de
pagamentos) o desconto é **limitado ao valor da taxa** (`limitarDescontoATaxa` em
`reservas/novo/actions.ts`; antes o excedente abatia o total). O cliente paga no mínimo o valor dos
itens e o gestor recebe esse valor integral. Reserva sem taxa (0%) recusa o cupom. A pré-visualização
devolve `limitadoTaxa` e a tela mostra "O desconto do cupom é limitado ao valor da taxa de serviço".
Em termos de cálculo: `desconto_valor = min(desconto_do_cupom, taxa_servico)` e
`total_estimado = (preco_base × multiplicador + total_adicionais + taxa_servico) - desconto_valor`.
`preco_base`/`total_adicionais`/`taxa_servico` continuam gravados exatamente como seriam **sem**
cupom — o desconto nunca altera o valor que o gestor cadastrou, só o campo novo `desconto_valor` e,
por consequência, `total_estimado`.

**Modelo de dados** — `reserva` ganha `cupom_id`/`cupom_codigo` (snapshot)/`desconto_valor` (ver
§20.1). Nova tabela de rate limit:

```sql
cupom_tentativa (
  cliente_id    uuid PK FK → users(id) ON DELETE CASCADE
  tentativas    integer NOT NULL DEFAULT 0
  bloqueado_ate timestamptz
  atualizado_em timestamptz NOT NULL DEFAULT now()
)
```

RLS: `service_role_all` (só acessada via `supabaseAdmin` nos server actions).

**Duas funções `plpgsql`, únicas operações que precisam ser atômicas** (`SELECT ... FOR UPDATE`,
`GRANT EXECUTE` restrito a `service_role`):

- `registrar_tentativa_cupom(p_cliente_id, p_sucesso) → (bloqueado, bloqueado_ate)` — trava a
  linha do cliente em `cupom_tentativa`, incrementa (ou zera, se `p_sucesso`) o contador; **5
  tentativas malsucedidas seguidas bloqueiam por 15 minutos**. Chamada a cada tentativa de aplicar
  cupom, tanto na pré-visualização quanto no envio da reserva. Enquanto já bloqueado, não mexe nos
  contadores — só devolve o horário de liberação.
- `registrar_uso_cupom(p_cupom_id, p_cliente_id, p_reserva_id, p_valor_desconto) → boolean` —
  trava a linha do cupom e **re-checa** `ativo`/vigência/`limite_uso_total`/`limite_uso_por_cliente`
  antes de inserir em `cupom_uso`; devolve `false` se algo mudou entre a pré-visualização e o envio
  (corrida de limite). É a trava final — a pré-visualização sozinha não é suficiente para garantir
  o limite sob concorrência.

**`src/app/reservas/novo/actions.ts`** ganha três helpers internos reaproveitados por
`criarReserva` e `validarCupom`:
- `resolverAlvo(input)` — busca roteiro/embarcação + preço + adicionais no servidor (extraído do
  que já existia dentro de `criarReserva`).
- `validarRegrasCupom(codigo, clienteId, subtotal)` — busca o cupom (código normalizado em
  maiúsculas) e valida, nesta ordem, com mensagem específica: existe → `ativo` → vigência
  (`data_inicio`/`data_fim`) → `valor_minimo_pedido` (contra `subtotal` = diária + adicionais, sem
  taxa de serviço) → `limite_uso_total` (conta `cupom_uso`) → `limite_uso_por_cliente` (conta
  `cupom_uso` filtrado por cliente). Calcula o desconto bruto (percentual com teto
  `valor_desconto_maximo`, ou valor fixo).
- `checarBloqueioCupom(clienteId)` — leitura simples de `cupom_tentativa` (não consome tentativa).

**Server action `validarCupom`** (pré-visualização — botão "Aplicar" em `ConfirmarReserva.tsx`):
```ts
validarCupom(input: {
  tipo, roteiroId?, embarcacaoId?, adicionaisIds[], codigo
}) → { ok: true, cupom: { codigo, tipoDesconto, valor, descontoValor } }
  | { ok: false, error, bloqueadoAte? }
```
Checa bloqueio → resolve alvo (preço real do banco, nunca confia num subtotal do cliente) → roda
`validarRegrasCupom` → chama `registrar_tentativa_cupom` (sucesso ou falha) → devolve o resultado.
**Não** grava em `cupom_uso` — é só pré-visualização; a gravação de uso só acontece quando a
reserva é de fato criada em `criarReserva` (ver §20.3), que roda a mesma validação como última
checagem antes de inserir e nunca confia no resultado da pré-visualização.

**UI — `ConfirmarReserva.tsx`:** campo de código + botão "Aplicar" (Enter também dispara) — some
quando `preco` é `null` (preço a combinar). Cupom aplicado vira um chip verde com o desconto e um
"x" para remover (client-side, sem chamar o servidor). Quando bloqueado, o campo fica desabilitado
com contagem regressiva ("Muitas tentativas — tente novamente em Xm Ys", atualizada a cada
segundo a partir de `bloqueadoAte`). O bloco "Valores" recalcula localmente a cada mudança do
cupom, com a mesma fórmula do servidor (`taxaPercent` recebido como prop, resolvido no servidor —
mesma convenção de `BookingCard`/`EmbarcacaoBookingCard`; ver §14).

**Exibição do desconto onde a reserva já aparece:** linha "Desconto (cupom CÓDIGO)" condicional
(`desconto_valor > 0`) em `/minhas-reservas` (cliente) e `/painel/agendamentos/[id]` (gestor,
seção "Valores" da sidebar). Telas que só mostram `total_estimado` em lista não precisam de
mudança — o valor já vem líquido do banco.

---

### 20.9 E-mail ao gestor a cada nova solicitação (01/10/2026)

**Disparo:** `criarReserva` (`src/app/reservas/novo/actions.ts`), só quando a reserva foi criada com
sucesso (depois do aceite do termo e do registro do cupom), via `after(() =>
notificarGestorNovaSolicitacao(reserva.id))` — roda depois da resposta ao cliente; falha nunca afeta
a solicitação (é logada). Não envia quando o gestor é o próprio solicitante.

**`src/lib/emails/reserva-solicitada.ts`**
- `notificarGestorNovaSolicitacao(reservaId)` — carrega a reserva (cliente, roteiro com duração e
  município, embarcação com município, adicionais) + o gestor (`users` pelo `owner_id`) + a
  `financeiro_config` (prazo de pagamento, se a cobrança estiver ligada) e envia. Nunca lança.
- `montarEmailNovaSolicitacao(dados)` — puro (assunto + HTML). Assunto: `Nova solicitação de reserva —
  <item> em <dd/mm/aaaa>`. Conteúdo:
  - **Solicitação:** tipo, passeio/embarcação, embarcação do roteiro, local, data (com dia da semana)
    ou período com nº de diárias, flexibilidade, pessoas, modalidade, duração, solicitado por (nome do
    cliente — sem e-mail/telefone, o contato segue pelo chat da plataforma) e solicitado em (Brasília);
  - **Adicionais escolhidos** (descrição, produto/serviço, valor);
  - **Valores:** preço (× diárias/pessoas), adicionais, **valor do gestor**, taxa de serviço paga pelo
    cliente, desconto/cupom e total estimado do cliente; com preço "a combinar", um aviso de que o
    valor é informado no aceite;
  - texto sobre o prazo de pagamento após o aceite (ou texto genérico com a cobrança desligada);
  - botão **Ver solicitação no painel** → `/painel/agendamentos/<id>` + lembrete do chat.

**Layout compartilhado — `src/lib/emails/layout.ts`:** `montarEmailHtml({ nome, paragrafos, blocos[{
titulo?, linhas, destacarUltima? }], botao?, aposBotao?, rodape })`, `esc`, `baseUrl`, `enviarEmail`
(loga e nunca lança). Mesmo visual do aviso de conversas; os e-mails de pagamento
(`src/lib/pagamentos/emails.ts`) passaram a usá-lo. Rótulos curtos não quebram linha.

**Link do e-mail com gestor deslogado** (`src/lib/painel-destino.ts`): o proxy manda para
`/painel/login?redirect_to=<caminho original>`; a tela de login guarda o caminho no cookie
`boatzy_painel_destino` (10 min — cookie em vez de query no redirect do OAuth, que precisa bater
exatamente com a allow list do Supabase); `/api/painel/setup-role` redireciona para ele no fim do login
(e-mail/senha ou social) e apaga o cookie. `destinoPainelSeguro` só aceita caminhos internos de
`/painel` (recusa host externo, `//`, `..`, `/login`, `/auth/`, caracteres especiais).

Validação: HTML renderizado com uma solicitação real (navegador headless, sem erros); redirecionamento
do proxy conferido; validador de destino testado contra URLs maliciosas.

---

## 21. Chat em tempo real (Gestor ↔ Cliente)

Migrations: `supabase/migrations/20260627_chat.sql` (núcleo + RPCs do gestor) e
`20260628_chat_cliente.sql` (RPCs do cliente). **Os dois lados estão implementados** — painel do
gestor (§21.3–21.4) e site do cliente (§21.5). A conversa é simétrica (mesmas tabelas).

### 21.1 Modelo de dados

**`conversa`** — uma por par gestor↔cliente:
```sql
id          uuid pk default gen_random_uuid()
gestor_id   uuid not null FK → users(id) ON DELETE CASCADE
cliente_id  uuid not null FK → users(id) ON DELETE CASCADE
created_at  timestamptz default now()
updated_at  timestamptz default now()
UNIQUE (gestor_id, cliente_id)
CHECK (gestor_id <> cliente_id)  -- migration 20260707_conversa_bloqueia_self_chat.sql
```

> ⚠️ **Conversa consigo mesmo:** como uma mesma conta pode acumular as roles `cliente` e
> `gestor` (§6.1), é possível — sem a guarda abaixo — abrir uma conversa em que
> `gestor_id = cliente_id`. Isso já aconteceu em produção: o sino de notificações
> (§21.4) contava normalmente as mensagens não lidas, mas o link sempre caía em 404,
> pois `abrirConversa` (`src/app/painel/(gestao)/clientes/actions.ts`) recusa reabrir
> conversa consigo mesmo. A migration `20260707_conversa_bloqueia_self_chat.sql` limpou
> a conversa órfã existente, adicionou a CHECK constraint acima e reforçou as três RPCs
> de contagem (`chat_nao_lidas_por_cliente`, `chat_total_nao_lidas`,
> `chat_conversas_nao_lidas`) com `gestor_id <> cliente_id`, como defesa em profundidade.

**`mensagem`**:
```sql
id           uuid pk
conversa_id  uuid not null FK → conversa(id) ON DELETE CASCADE
remetente_id uuid not null FK → users(id) ON DELETE CASCADE
conteudo     text not null CHECK (char_length 1..4000)
lida_em      timestamptz        -- null = não lida; preenchida quando o destinatário lê
created_at   timestamptz default now()
```
Trigger `mensagem_bump_conversa` (AFTER INSERT) atualiza `conversa.updated_at`. Índices:
`mensagem (conversa_id, created_at)` e parcial `(conversa_id) WHERE lida_em IS NULL`.

**RLS** (`users.id == auth.uid()`): em ambas as tabelas, `service_role_all`. `conversa`:
SELECT/INSERT para participantes (`gestor_id = auth.uid() OR cliente_id = auth.uid()`). `mensagem`:
SELECT/INSERT/UPDATE só para participantes da conversa (subquery); INSERT exige
`remetente_id = auth.uid()`.

**Realtime:** `mensagem` tem `REPLICA IDENTITY FULL` e está em `supabase_realtime`. A entrega ao
browser é filtrada pela RLS de SELECT (cada usuário só recebe as conversas das quais participa).

> ⚠️ **Autorização do Realtime no browser:** como a sessão vem por cookie (`@supabase/ssr`), o socket
> do Realtime conecta como `anon` por padrão e a RLS descarta todos os eventos. Antes de qualquer
> `.subscribe()` é obrigatório chamar `authorizeRealtime(supabase)` (`src/lib/supabase/realtime.ts`),
> que faz `supabase.realtime.setAuth(session.access_token)`. Usado por `ChatBox`, `Sidebar`
> (gestor) e `Header` (cliente).

**RPCs** (`security definer`, `p_gestor uuid DEFAULT auth.uid()`):
- `chat_nao_lidas_por_cliente(p_gestor)` → `(cliente_id, total)`: mensagens do cliente ainda não
  lidas, por cliente.
- `chat_total_nao_lidas(p_gestor)` → `bigint`: total geral (badge da sidebar).

Tipos correspondentes adicionados à mão em `src/types/supabase.ts` (`conversa`, `mensagem` e as
duas funções).

### 21.2 Server actions — `src/app/painel/(gestao)/clientes/actions.ts`

- `abrirConversa(clienteId)` (em `clientes/actions.ts`): valida sessão + role `gestor`/`admin`;
  devolve a `conversa` existente do par `(gestor_id, cliente_id)`. Sem conversa, só cria (`upsert`)
  se o usuário tiver **vínculo** com o gestor: reserva com `owner_id` = gestor ou interação em
  anúncio de venda do gestor (lead do funil). Sem vínculo → erro e a página do chat dá 404 — o gestor
  não abre chat nem vê nome/e-mail de contas aleatórias pelo id na URL (22/10/2026, §62).

**Actions genéricas compartilhadas** — `src/lib/chat-actions.ts` (`'use server'`, usadas pelos dois
lados):
- `enviarMensagem(conversaId, conteudo)`: valida participação; insere `mensagem` com
  `remetente_id = user.id`; revalida `/painel/clientes` e `/minhas-reservas`.
- `marcarConversaComoLida(conversaId)`: `lida_em = now()` nas mensagens da **outra** parte ainda não
  lidas. (Usada pelo ChatBox no client; nas páginas de chat o "marcar lida" é feito inline via
  `supabaseAdmin` para não revalidar durante o render do Server Component.)

### 21.3 Página de chat do gestor — `/painel/clientes/[id]/chat`

`page.tsx` (Server Component, protegido pelo layout `(gestao)`): carrega o cliente, garante a
conversa (`abrirConversa`), marca as recebidas como lidas (inline) e carrega as mensagens em ordem
cronológica. Renderiza `ChatBox`.

**`src/components/chat/ChatBox.tsx`** (`'use client'`, **compartilhado** gestor/cliente): estilo
WhatsApp (bolhas à direita = minhas, à esquerda = interlocutor, separadores por dia, auto-scroll).
Props: `conversaId`, `meId`, `interlocutor {name,email,avatar_url}`, `voltarHref`, `voltarLabel`,
`mensagensIniciais`. Assina Realtime `channel('conversa:'+id).on('postgres_changes',
{ event:'INSERT', table:'mensagem', filter:'conversa_id=eq.'+id })` com **dedupe por `id`**; ao
receber mensagem da outra parte chama `marcarConversaComoLida`. Envio via `enviarMensagem` (a bolha
aparece pelo eco do Realtime). Enter envia, Shift+Enter quebra linha.

### 21.4 Badges de não lidas

- **Lista de Clientes** (`clientes/page.tsx` + `_components/ClientesGrid.tsx`): a página chama
  `chat_nao_lidas_por_cliente` e injeta `nao_lidas` em cada `ClienteListItem`; o grid ganhou a coluna
  **Chat** com `MessageCircle` linkando para `/painel/clientes/[id]/chat` e badge vermelho quando
  `nao_lidas > 0`.
- **Sidebar** (`src/components/painel/Sidebar.tsx`): recebe `naoLidas` inicial do layout
  (`chat_total_nao_lidas`) e mantém o total **ao vivo** — assina `postgres_changes` em `mensagem`
  (qualquer evento; a RLS limita às conversas do gestor) e rechama `chat_total_nao_lidas()` a cada
  evento, exibindo badge no item `CLIENTES`.

### 21.4b Sino de notificações do painel (`NotificacoesBell`)

Migration `028_chat_conversas_nao_lidas.sql` — RPC `chat_conversas_nao_lidas(p_gestor DEFAULT
auth.uid())` (`security definer`, `GRANT` a `authenticated`/`service_role`, mesmo padrão das demais
RPCs de chat): retorna, por conversa com mensagens do **cliente** ainda não lidas —
`(conversa_id, cliente_id, cliente_nome, cliente_avatar, total, ultima_mensagem, ultima_em)`,
ordenado pela mensagem mais recente. Necessária porque a RLS de `users` impede o browser de ler
nome/avatar de terceiros.

`src/components/painel/NotificacoesBell.tsx` (`'use client'`), renderizado pelo `Header` do painel
(substituiu o sino estático do template):

- **Badge:** contagem total de não lidas sobre o sino (99+), some quando zero.
- **Dados ao vivo:** `authorizeRealtime` + fetch inicial da RPC + assinatura `postgres_changes` em
  `mensagem` com refetch a cada evento (mesmo padrão da `Sidebar`).
- **Dropdown** (click-outside/ESC fecham): lista de conversas com avatar (fallback inicial), nome,
  preview da última mensagem, tempo relativo ("há 5 min"/"há 2 h"/data) e badge por conversa; item
  → `/painel/clientes/[id]/chat`. Estado vazio ("Nenhuma notificação nova") e footer "Ver todos os
  clientes" → `/painel/clientes`.
- Escopo atual: apenas chat. O componente é o ponto de agregação para **futuras notificações**
  (novas solicitações de reserva etc.).

### 21.4c Notificação de novas conversas por e-mail (agrupada)

Avisa por e-mail quem tem mensagens de chat **não lidas**, sem enviar um e-mail por mensagem —
agrupa numa **janela anti-bombardeio**. Vale para os dois lados (gestor e cliente); respeita a
preferência `users.notif_email_conversas` (toggle em "Minha conta → Notificações", padrão `true`).

**Contexto da conversa ("origem"):** como a conversa é única por par gestor↔cliente e reutilizada,
a migration `20260720_conversa_origem.sql` adiciona `conversa.origem_tipo`
(`venda`|`roteiro`|`embarcacao`), `origem_id` e `origem_label`, gravando a **última** origem a partir
da qual o chat foi aberto. Quem grava: `/vendas/[id]/chat` (venda + nome da embarcação) e
`/minhas-reservas/[id]/chat` (embarcação/roteiro + `item_nome`) — no `upsert` da conversa. As demais
páginas de chat (`/minhas-conversas/[id]/chat`, `/painel/clientes/[id]/chat`) apenas **leem** e
exibem. O `ChatBox` recebe a prop `contexto` e mostra um **selo** ("Embarcação: {nome}") no header
(helper `src/lib/conversa-origem.ts`, compartilhado client/server). Conversas abertas só pelo painel
ou pelo hub não alteram a origem (mantêm a última).

**Contato direto pelo detalhe de embarcação/roteiro:** `src/app/embarcacoes/[id]/chat/page.tsx` e
`src/app/roteiros/[id]/chat/page.tsx` (Server Components), acionadas pelo botão **"Converse com o
dono"** em `EmbarcacaoBookingCard`/`BookingCard` (props `ehDono`, calculada nas respectivas
`page.tsx` a partir do `owner_id` do item comparado a `auth.getUser()`; oculta o CTA quando o
visitante é o próprio dono). Ambas seguem o **mesmo molde** de `/vendas/[id]/chat`: gate de auth
(`/entrar?redirect_to=/embarcacoes/[id]/chat` ou `/roteiros/[id]/chat`), busca do item **ativo**
(`embarcacao.status = 'ativo'` / `roteiro.ativo = true`, senão 404), guarda de self-chat (dono
tentando acessar a própria URL de chat é redirecionado de volta ao detalhe), `upsert` idempotente da
conversa gravando `origem_tipo: 'embarcacao' | 'roteiro'`, `origem_id` (id do item) e `origem_label`
(nome do item), e mensagem pré-preenchida ("Olá! Tenho interesse n[a/o] "...") apenas quando a
conversa ainda está vazia. `voltarHref` aponta de volta ao detalhe do item.

**Peças:**
- Migration `20260719d_chat_notificacao_email.sql`: coluna `mensagem.notificada_em timestamptz`
  (carimba mensagens já incluídas em algum e-mail; índice parcial `WHERE lida_em IS NULL AND
  notificada_em IS NULL`) + RPC **`chat_notificacoes_pendentes()`** (`security definer`, **só**
  `service_role`): retorna uma linha por **(destinatário, conversa)** — `recipient_id/email/name`,
  `recipient_is_gestor`, `conversa_id`, `cliente_id`, `origem_tipo`, `origem_label`, `remetente_nome`,
  `qtd`, `primeira_em`, `ultima_em`, `msg_ids[]` — considerando apenas mensagens
  `lida_em IS NULL AND notificada_em IS NULL` de destinatários com `notif_email_conversas = true`.
  Destinatário = o participante que **não** enviou. (Recriada em `20260720_conversa_origem.sql` para
  trazer `cliente_id` + origem.)
- `src/lib/notificacoes-conversa.ts` (`server-only`) — `processarNotificacoesConversas()`: agrupa por
  destinatário e aplica a regra: **envia** se a mensagem mais recente já tem ≥ `NOTIF_QUIET_MINUTES`
  (rajada acalmou) **ou** a mais antiga já espera ≥ `NOTIF_MAX_WAIT_MINUTES` (teto); senão **adia**
  para a próxima rodada. Padrões: 5 e 30 min (via env). Monta **um** e-mail HTML por destinatário
  (lista remetentes + quantidades + **selo do contexto** da conversa quando houver; cada linha é um
  **link direto para aquela conversa**). O deep-link segue o papel: cliente →
  `/minhas-conversas/{conversa_id}/chat`, gestor → `/painel/clientes/{cliente_id}/chat`. O botão
  principal vai direto à conversa quando há só uma, ou ao hub (`/minhas-conversas` ou
  `/painel/clientes`) quando há várias. Envia e só então carimba `notificada_em` nos `msg_ids` — se o
  envio falhar, não carimba (reenvia na próxima rodada).
- `src/lib/email.ts` (`server-only`) — `sendEmail({to,subject,html})` via **Resend** (REST API por
  `fetch`, sem dependência nova). Usa `RESEND_API_KEY` + `EMAIL_FROM`; sem a chave, vira no-op logado.
- `src/app/api/cron/notificar-conversas/route.ts` — aciona `processarNotificacoesConversas`.
  Protegida por `CRON_SECRET` (checa `Authorization: Bearer <CRON_SECRET>`, que a Vercel envia
  automaticamente); sem o secret responde 401. `GET` (Vercel Cron) e `POST` (teste manual).
- `vercel.json` — `crons`: `/api/cron/notificar-conversas` a cada 5 min (`*/5 * * * *`).

**Envs** (`.env.example`): `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `NOTIF_QUIET_MINUTES`,
`NOTIF_MAX_WAIT_MINUTES`. Mensagens que o destinatário ler antes da rodada saem naturalmente do
conjunto (`lida_em` deixa de ser nulo) e não geram e-mail.

### 21.5 Lado do cliente (site público)

Migration `20260628_chat_cliente.sql` — RPCs espelhadas na direção do cliente (contam mensagens
enviadas pelo **gestor**, `remetente_id = conversa.gestor_id`, não lidas):
- `chat_nao_lidas_por_gestor(p_cliente)` → `(gestor_id, total)`.
- `chat_total_nao_lidas_cliente(p_cliente)` → `bigint`.

**Página de chat** — `/minhas-reservas/[id]/chat` (`src/app/minhas-reservas/[id]/chat/page.tsx`,
Server Component): gate de auth (`/entrar?redirect_to=…`); carrega a `reserva` por `[id]` **exigindo
`cliente_id = user.id`** (autorização), obtém o gestor (`owner_id` → `users`), garante a conversa
(`upsert` inline), marca as recebidas como lidas (inline) e carrega as mensagens. Renderiza o
`ChatBox` compartilhado com `interlocutor` = gestor e `voltarHref="/minhas-reservas"`, dentro de um
shell `h-screen` (Header + área de chat com scroll interno).

**Lista "Minhas reservas"** (`src/app/minhas-reservas/page.tsx`): o `select` passou a incluir
`owner_id`; a página chama `chat_nao_lidas_por_gestor` e, no rodapé de cada reserva, adiciona o link
**"Conversar com o gestor"** (`MessageCircle` → `/minhas-reservas/[id]/chat`) com badge vermelho
quando há não lidas daquele gestor.

**Navegação do `Header`** (`src/components/layout/Header.tsx`, blocos desktop `#main-nav` e mobile):
3 links — **Roteiros** → `/buscar`, **Embarcações** → `/buscar?tipo=embarcacao`, **Vendas** → `/vendas`.

**Navegação do `Footer`** (`src/components/layout/Footer.tsx`, bloco "Explorar"): 4 links —
**Roteiros** → `/buscar`, **Embarcações** → `/buscar?tipo=embarcacao`, **Vendas** → `/vendas`,
**Experiências** → `#` (placeholder, página ainda não existe).

**Seletor de idioma** (`Header`, desde 26/10/2026): `SeletorIdioma` à esquerda do "Entrar"/menu da
conta — ver §94.4.

**CTA "Anuncie sua embarcação" / "Minhas embarcações"** (`Header`): substituiu o antigo seletor de
idioma (globo + "PT"; o atual é o da §94.4). Link para `/painel` (login/cadastro de gestor), estilizado como pill —
`bg-marinho text-white` com hover `bg-marinho-escuro` e ícone `Megaphone`/`Anchor` em `text-turquesa`
(lucide-react) — paleta oficial, §2.3. Renderizado no
bloco de ações à direita (desktop, ao lado do botão "Entrar") e também no menu mobile, logo abaixo
dos 3 links de navegação.

Rótulo dinâmico: `Header` (client component) mantém `isGestor` em estado, resolvido num `useEffect`
que dispara quando `user` muda — `supabase.from('user_roles').select('role').eq('user_id',
user.id).eq('role', 'gestor').maybeSingle()`, permitido pela RLS `user_read_own_roles` (`user_id =
auth.uid()`, migration `20260517_clerk_to_supabase_auth.sql`). Deslogado ou sem a role: mostra
"Anuncie sua embarcação". Logado com a role `gestor`: mostra "Minhas embarcações" — mesmo link
(`/painel`) e ícone nos dois casos, só o texto muda.

**Selo do link Vendas** (`Header`): círculo de 16px `bg-gradient-to-br from-marinho to-turquesa`
com o ícone `Tag` (lucide-react, `h-2.5 w-2.5`, branco) ao lado do texto "Vendas", nas duas versões
do link (nav desktop e menu mobile) — mesmo ícone já usado para "Vendas" em `SearchTypeToggle` e no
menu do painel (`Sidebar.tsx`), aqui como selo visual em vez de rótulo de aba.

**`SearchTypeToggle` (`src/components/home/search/SearchTypeToggle.tsx`)**: ganhou a prop opcional
`showVendas` (padrão `true`) — quando `false`, filtra a opção "Vendas" da lista de abas renderizada
sem alterar `SearchType`/lógica de navegação (só oculta a aba; `searchType === 'venda'` continua um
estado válido, apenas inatingível pela UI onde a aba está oculta). `HeroSection.tsx` (busca da Home)
passa `showVendas={false}` — quem quer o vertical de Vendas usa o link do `Header`. `SearchBarCompact.tsx`
(`/buscar`) e `VendasSearchBar.tsx` (`/vendas`) não passam a prop e continuam com as 3 abas.

**Botão "Entrar" com duas portas de acesso** (`src/components/layout/EntrarMenu.tsx`): substitui o
antigo link único `/entrar`. Mesmo padrão de dropdown do `UserMenu.tsx` (click-outside, ESC, `ChevronDown`
rotacionando), com duas opções:
- **Entrar como Cliente** → `entrarClienteUrl` (prop calculada no `Header`, `/entrar?redirect_to=<pathname atual>`).
- **Entrar como Proprietário** → `/painel`.

Renderizado só no bloco desktop (`hidden md:flex`) do `Header`, no lugar do antigo `<Link id="auth-button">`.
No mobile, em vez de dropdown, o `Header` renderiza as duas opções diretamente como botões sempre
visíveis (sem interação extra para revelar) — "Entrar como Cliente" sólido marinho (`bg-marinho`) e
"Entrar como Proprietário" outline (`border border-slate-200`), abaixo do CTA "Anuncie sua embarcação"
no menu hambúrguer.

**Header / UserMenu** (`src/components/layout/Header.tsx` + `UserMenu.tsx`): para usuários logados, o
`Header` busca `chat_total_nao_lidas_cliente()` e mantém o total **ao vivo** (assina `postgres_changes`
em `mensagem`, refetch a cada evento). Passa `naoLidas` ao `UserMenu`, que exibe um badge no gatilho
do dropdown (sobre o avatar) e ao lado de **"Minhas reservas"** (também no menu mobile do Header).

### 21.6 Aviso "converse pela plataforma" (lado cliente, bloqueante)

Migration: `supabase/migrations/20260720b_users_chat_aviso.sql` — coluna
`users.chat_aviso_ciente_em timestamptz` (NULL = ainda não confirmou; preenchida = timestamp do
aceite, guardado como evidência, não é apenas uma flag local/`localStorage`).

- **`ChatBox`** ganhou a prop opcional `avisoCienteInicial?: boolean`. Quando `false`, renderiza um
  modal bloqueante (`fixed inset-0 z-50`, backdrop escurecido/blur, **sem** botão de fechar nem
  dismiss por clique fora) com o texto legal (ver abaixo) e o botão **"Estou ciente"**; a textarea e
  o botão de envio ficam `disabled` enquanto o modal está pendente (defesa em profundidade, além do
  overlay já bloquear cliques). `undefined` (valor padrão, prop omitida) **nunca** exibe o modal —
  é o caso do chat do gestor.
- **Texto do modal:** explica que a Boatzy é uma plataforma de intermediação e recomenda que toda
  comunicação/negociação ocorra pelo chat da plataforma, e declara que a Boatzy **não se
  responsabiliza** por tratativas, acordos, pagamentos, danos ou prejuízos combinados por outros
  meios (WhatsApp, telefone, e-mail, redes sociais) não formalizados dentro da plataforma. O texto é
  genérico o bastante para caber nos quatro contextos de origem (venda/roteiro/embarcação/reserva),
  já que o mesmo `ChatBox` é compartilhado por todos.
- **Confirmação:** `confirmarAvisoChat()` (`src/lib/chat-actions.ts`) grava
  `chat_aviso_ciente_em = now()` para o usuário logado via `supabaseAdmin` (bypassa RLS, mesmo
  padrão das demais actions de chat). O dismiss do modal no client é **otimista**: fecha mesmo se a
  persistência falhar, para não travar o chat inteiro por uma instabilidade pontual — nesse caso o
  aviso volta a aparecer na próxima conversa aberta.
- **Onde é lido:** as 5 páginas de chat do **site** (`/vendas/[id]/chat`, `/minhas-reservas/[id]/chat`,
  `/minhas-conversas/[id]/chat`, `/embarcacoes/[id]/chat`, `/roteiros/[id]/chat`) consultam
  `users.chat_aviso_ciente_em` do usuário logado (Server Component, `supabaseAdmin`) e passam
  `avisoCienteInicial={valor != null}` ao `ChatBox`. `/painel/clientes/[id]/chat` (lado do gestor)
  **não** passa a prop — o aviso é exclusivo do lado cliente, por decisão de produto.
- ⚠️ **Depende da migration estar aplicada** no banco antes de funcionar: sem a coluna, a leitura
  retorna vazio (Supabase não lança exceção, só popula `error`), o que faz `avisoCienteInicial`
  computar `false` e o modal aparecer sempre — o dismiss otimista evita que isso trave o chat, mas o
  aceite nunca fica persistido até a migration rodar.

### 21.7 Mascaramento de telefone nas mensagens

`src/lib/mascarar-telefone.ts` — `mascararTelefones(texto: string): string`. Heurística por regex
(não é NLP, não é infalível — é uma barreira, não uma garantia) que localiza sequências no formato
de telefone brasileiro — com ou sem DDI (`+55`), com ou sem DDD entre parênteses, com **um único
separador** (espaço, ponto ou hífen) entre um bloco de 4–5 dígitos (o `9` de celular é opcional) e um
bloco final de 4 dígitos — e substitui cada dígito encontrado por `*`, preservando os separadores
(ex.: `"(11) 91234-5678"` → `"(**) *****-****"`).

- **Aplicado em `enviarMensagem`** (`src/lib/chat-actions.ts`), **antes do INSERT** — a mensagem já
  é gravada mascarada; o número em texto puro nunca chega a ser persistido. Como é o único ponto de
  entrada de mensagens do chat (`'use server'`, compartilhado pelos dois lados), a regra vale nos
  dois sentidos da conversa — gestor tentando passar o telefone é mascarado da mesma forma que o
  cliente.
- **Por que antes de gravar, e não só na exibição:** um único ponto de aplicação cobre
  automaticamente a entrega em tempo real (Realtime replica a linha já mascarada), o histórico, e o
  e-mail de notificação agrupada (§21.4c, que lê `mensagem.conteudo`) — sem precisar duplicar a
  lógica em cada lugar que renderiza mensagens.
- **Falsos positivos/negativos aceitos como trade-off:** datas (`20-01-2026`, dois separadores) e
  valores monetários (`R$ 12.500,00`) não batem com o padrão (não têm o formato exato "bloco de
  4/5 + um separador + bloco de 4"); uma sequência numérica longa sem separador (8–13 dígitos, ex.:
  um código qualquer) pode ser mascarada por engano; number "spelling" com um separador por dígito
  (ex.: `"1 1 9 8 7 6 5 4 3 2 1"`) não é detectado. Validado manualmente com 18 casos (positivos e
  negativos) antes de integrar.

---

## 22. Avaliações (cliente → roteiro/embarcação)

Migration: `supabase/migrations/026_avaliacoes.sql`. Regra (PRD §6.7/§8): apenas o cliente de uma
reserva **`concluida`** avalia — nota 1–5 obrigatória + comentário opcional; **uma avaliação por
reserva**, sem edição.

### 22.1 Modelo de dados

#### Tabela `avaliacao`

```sql
id            uuid PK
reserva_id    uuid NOT NULL UNIQUE FK → reserva(id) ON DELETE CASCADE   -- 1 avaliação por reserva
cliente_id    uuid NOT NULL FK → users(id) ON DELETE CASCADE
roteiro_id    uuid FK → roteiro(id) ON DELETE CASCADE       -- copiado da reserva no insert
embarcacao_id uuid FK → embarcacao(id) ON DELETE SET NULL  -- copiado da reserva no insert
nota          smallint NOT NULL CHECK (nota BETWEEN 1 AND 5)
comentario    text CHECK (<= 2000 chars)
status        avaliacao_status NOT NULL DEFAULT 'pendente'  -- 'pendente' | 'aprovada' (migration 20260708)
created_at    timestamptz
```

Índices parciais por `roteiro_id` e `embarcacao_id`. `roteiro_id`/`embarcacao_id` são **snapshot da
reserva** para consulta direta nas páginas públicas: o roteiro lista por `roteiro_id`; a embarcação
por `embarcacao_id` — o que inclui avaliações de **roteiros feitos naquela embarcação** (a reserva de
roteiro carrega `embarcacao_id` derivado).

**RLS:** `service_role_all`; `public_read` (SELECT liberado — média/lista no hotsite);
`cliente_insert` (INSERT `authenticated` exige `cliente_id = auth.uid()` **e** `EXISTS` reserva do
próprio cliente com `status = 'concluida'`). As escritas reais rodam via `supabaseAdmin` na server
action, que revalida tudo.

Tipos TS: tabela `avaliacao` adicionada em `src/types/supabase.ts`; `ReservaStatus` ampliado.

### 22.2 Server action — `criarAvaliacao`

`src/app/minhas-reservas/actions.ts`:

```ts
criarAvaliacao(reservaId, nota, comentario) → { ok: true } | { ok: false, error }
```

Valida sessão; `nota` inteira 1–5; `comentario.trim()` ≤ 2000 (vazio → `null`); recarrega a reserva
no servidor e exige `cliente_id = user.id` e `status = 'concluida'`; insere copiando
`roteiro_id`/`embarcacao_id` da reserva. Violação do UNIQUE (`23505`) → "Você já avaliou esta
reserva.". Revalida `/minhas-reservas`, `/roteiros/[id]` e `/embarcacoes/[id]`.

### 22.3 UI — cliente (`/minhas-reservas`)

`_components/AvaliacaoReserva.tsx` (`'use client'`), renderizado apenas em reservas `concluida`
(o select da página embeda `avaliacao ( nota, comentario, created_at )`; o embed 1:1 pode vir como
objeto ou array — a página normaliza):

- **Sem avaliação:** botão "Avaliar experiência" → form inline com 5 estrelas (hover + clique),
  textarea opcional (maxLength 2000) e "Enviar avaliação" / "Agora não".
- **Com avaliação:** bloco somente leitura ("Sua avaliação" + estrelas + comentário + data).

### 22.4 UI — exibição pública

`src/components/avaliacoes/AvaliacoesSection.tsx` (Server Component compartilhado): recebe
`avaliacoes: AvaliacaoPublica[]` + `emptyLabel`. Header com média (estrelas + nota 1 decimal
pt-BR) e contagem; lista com avatar (fallback inicial do nome), nome, data, estrelas e comentário;
estado vazio com borda tracejada. Não há formulário nas páginas públicas — avaliação só via reserva
concluída.

Consumo: `/roteiros/[id]` busca por `roteiro_id`; `/embarcacoes/[id]` por `embarcacao_id` (ambas via
`supabaseAdmin`, `order created_at desc`, embed `cliente:users!avaliacao_cliente_id_fkey`). Ambas
filtram `status = 'aprovada'` — só avaliações moderadas pelo admin aparecem publicamente (ver 25.6).

### 22.5 Média no card da busca (`RoteiroCard`)

Helper `getAvaliacoesResumoPorRoteiro(roteiroIds)` (`src/lib/avaliacoes.ts`, `server-only`): uma
query em lote (`avaliacao.select('roteiro_id, nota').in(...)`) agregada em memória →
`Map<roteiroId, { media, total }>`. Usado por `/buscar` e `/favoritos`, que passam
`avaliacaoResumo` a cada `RoteiroCard`. No card (linha do preço): com avaliações, exibe
`★ 4,8 (12)` (estrela âmbar, média 1 decimal pt-BR, total no `title`) **no lugar** do badge
"Novo"; sem avaliações, mantém o badge "Novo".

---

## 23. Favoritos e Compartilhamento (roteiro e embarcação)

Migrations: `supabase/migrations/027_favoritos.sql` e
`supabase/migrations/20260709_favoritos_embarcacao.sql`.

### 23.1 Modelo de dados

#### Tabela `favorito`

```sql
id            uuid PK
user_id       uuid NOT NULL FK → users(id) ON DELETE CASCADE
roteiro_id    uuid FK → roteiro(id) ON DELETE CASCADE        -- nullable desde 20260709
embarcacao_id uuid FK → embarcacao(id) ON DELETE CASCADE     -- adicionada em 20260709
created_at    timestamptz
UNIQUE (user_id, roteiro_id)
UNIQUE parcial (user_id, embarcacao_id) WHERE embarcacao_id IS NOT NULL
CHECK num_nonnulls(roteiro_id, embarcacao_id) = 1            -- exatamente um alvo
```

Índices `(user_id, created_at DESC)` e parcial em `embarcacao_id`. **RLS:** `service_role_all`;
SELECT/INSERT/DELETE apenas do próprio usuário (`user_id = auth.uid()`). Tipos TS em
`src/types/supabase.ts`.

### 23.2 Server action — `alternarFavorito`

`src/lib/favoritos-actions.ts` (`'use server'`, compartilhada):

```ts
alternarFavorito(roteiroId) → { ok: true, favorito: boolean } | { ok: false, error: 'nao_autenticado' | 'erro' }
```

Toggle idempotente (insere se não existe, remove se existe; corrida `23505` tratada como já
favoritado). `'nao_autenticado'` sinaliza ao client o redirect para `/entrar`. Revalida `/favoritos`
e `/roteiros/[id]`.

### 23.3 UI — detalhe do roteiro (`RoteiroAcoes`)

`src/app/roteiros/[id]/_components/RoteiroAcoes.tsx` (`'use client'`), renderizado pelo
`BookingCard` (novas props `roteiroNome` e `initialFavorito`; a página resolve o estado inicial via
sessão SSR + `favorito.maybeSingle()`):

- **Favoritar:** toggle otimista (alterna na hora, reverte se a action falhar); deslogado →
  `router.push('/entrar?redirect_to=<pathname>')`. Estado ativo: coração preenchido + "Favoritado".
- **Compartilhar:** dropdown (click-outside fecha) com:
  - **WhatsApp** — `https://wa.me/?text=<texto + url>`;
  - **Facebook** — `https://www.facebook.com/sharer/sharer.php?u=<url>` (popup);
  - **Instagram** — não há endpoint web de share por URL: copia o link (`navigator.clipboard`) e
    abre `instagram.com` (hint "copia o link para o story/direct");
  - **Copiar link** — clipboard com feedback "Link copiado!" (2,5s).
  - URL = `window.location.href`; texto = `Confira o roteiro "<nome>" no Boatzy!`. Ícones de marca
    (Facebook/Instagram) são SVGs inline — a `lucide-react` atual não exporta brand icons.

### 23.3b Coração no card da busca (`RoteiroCard`)

`RoteiroCard` ganhou a prop `initialFavorito?: boolean` e o coração do card virou toggle funcional:
`preventDefault/stopPropagation` (o botão fica dentro do `<Link>` do card), toggle otimista via
`alternarFavorito`, e deslogado → `/entrar?redirect_to=<pathname+search>` (preserva os filtros da
busca no retorno). Estado ativo: coração vermelho preenchido. A página `/buscar` resolve o estado
inicial em lote: sessão SSR + `favorito.select('roteiro_id').in('roteiro_id', ids)` → `Set` passado
aos cards. Em `/favoritos`, os cards recebem `initialFavorito` fixo (`true`).

### 23.4 Página `/favoritos` + menu

- **Menu:** item **Favoritos** (ícone `Heart`) no `UserMenu` (dropdown) e no menu mobile do
  `Header`, entre "Minhas reservas" e "Minha conta".
- **`/favoritos`** (`src/app/favoritos/page.tsx`, Server Component): gate de auth
  (`/entrar?redirect_to=/favoritos`); consulta `favorito` do usuário (`order created_at desc`) com
  embed do `roteiro` (campos do card + `ativo`) **e** da `embarcacao` (campos do card + `status`);
  filtra `roteiro.ativo = true` / `embarcacao.status = 'ativo'` em memória (item desativado some,
  favorito permanece no banco). Exibe duas grades — **Roteiros** (`RoteiroCard`) e **Embarcações**
  (`EmbarcacaoCard`) — com cabeçalhos apenas quando os dois tipos existem; cada card acompanha
  `_components/RemoverFavoritoButton.tsx` (`'use client'`: aceita `roteiroId` OU `embarcacaoId`,
  chama a action correspondente + `router.refresh()`). Estado vazio com CTA "Explorar roteiros".

### 23.5 Favoritar embarcação

- **Server action** `alternarFavoritoEmbarcacao(embarcacaoId)` (`src/lib/favoritos-actions.ts`):
  mesma semântica/retorno de `alternarFavorito`, gravando em `favorito.embarcacao_id`. Revalida
  `/favoritos`.
- **`EmbarcacaoCard`** (`src/components/ui/EmbarcacaoCard.tsx`): coração com toggle otimista;
  deslogado → `/entrar?redirect_to=<pathname+search com fav_emb=<id>>`.
- **Auto-favorito pós-login:** ao voltar do login, o card detecta `fav_emb=<seu id>` na URL,
  remove o parâmetro (`history.replaceState`) e conclui o favorito automaticamente — cumpre o
  fluxo "deslogado → login → favoritado" sem novo clique.
- Estado inicial resolvido no servidor (home §18.9 e `/favoritos`) via
  `getFavoritosEmbarcacaoSet`.

## 24. Receitas do gestor (`/painel/receitas`)

Tela financeira do painel — filtros por período/embarcação/roteiro/cliente/status, KPIs, gráficos
e um grid exportável (Excel/PDF). Não há Stripe integrado (ver `PRD.md` §5.1); todo o dado
financeiro vem do snapshot já existente em `reserva.total_estimado`.

**Definição de receita:** soma de `total_estimado` das reservas com `status IN ('confirmada',
'concluida')` — é o default do filtro de Status na tela, mas o gestor pode ampliar (ex.: incluir
`pendente`) e, nesse caso, os KPIs/gráficos refletem literalmente o que estiver selecionado (um
único filtro unificado alimenta KPIs, gráficos e grid — sem lógica dupla "receita real vs. exibida").

### 24.1 Arquitetura

Segue o padrão já usado em `clientes/page.tsx` + `ClientesGrid.tsx`: Server Component busca **todas**
as reservas do gestor (sem filtro de servidor) via `supabaseAdmin`, Client Component filtra/agrega/
pagina tudo em memória (`useMemo`). Sem RPC de agregação — volume de um único gestor não justifica.

- **`src/app/painel/(gestao)/receitas/page.tsx`** — chama `concluirReservasVencidas()` (mesma
  transição lazy do dashboard/agendamentos) e busca:
  ```ts
  supabaseAdmin.from('reserva').select(`
    id, tipo, data_reserva, item_nome, quantidade_pessoas,
    preco_base, total_adicionais, taxa_servico, total_estimado, status, solicitado_em,
    cliente:users!reserva_cliente_id_fkey ( id, name ),
    roteiro ( id, nome ), embarcacao ( id, nome )
  `).eq('owner_id', user.id)
  ```
- **`_lib/types.ts`** — `ReservaReceita` (shape da query acima) e `Filtros` (`de`, `ate`,
  `embarcacaoId`, `roteiroId`, `clienteId`, `status: ReservaStatus[]`).
- **`_lib/constants.ts`** — `STATUS_LABEL`/`STATUS_BADGE`/`TIPO_LABEL` (mapas de exibição) e
  `STATUS_RECEITA = ['confirmada', 'concluida']` (default do filtro de status).
- **`_lib/periodo.ts`** — presets de período (`presetEsteMes`, `presetUltimos30Dias`,
  `presetUltimos6Meses`, `presetEsteAno`) e `periodoAnterior(de, ate)` (janela imediatamente
  anterior, mesma duração — usada na comparação % dos KPIs) via `Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo' })`, mesmo padrão de `hojeBrasil()` em `src/lib/reservas.ts`.
- **`_lib/export.ts`** — `exportReceitasExcel` (lib `xlsx`, instalada a partir do CDN oficial da
  SheetJS — `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` — porque a versão publicada no
  registro público do npm, 0.18.5, tem vulnerabilidades altas sem correção disponível ali) e
  `exportReceitasPdf` (`jspdf` + `jspdf-autotable`), ambas operando sobre o array filtrado+ordenado
  (não paginado) do grid.
- **`_components/ReceitasView.tsx`** — orquestrador: guarda o estado de `Filtros` (default:
  período = mês atual, status = `STATUS_RECEITA`), deriva as opções dos selects (embarcação/
  roteiro/cliente únicos presentes nas reservas do gestor, não uma query separada), aplica o
  filtro unificado, e calcula via `useMemo`: KPIs, tendência mensal (preenche todos os meses do
  período, mesmo com valor zero, para o gráfico não ter buracos), ranking por embarcação/roteiro
  (top 8) e top clientes (top 8).
- **`_components/FiltrosReceitas.tsx`** — período (`<input type="date">` + atalhos de preset),
  `<select>` nativo para embarcação/roteiro/cliente, pills toggle para status.
- **`_components/ReceitasInsights.tsx`** — KPI tiles (receita, variação % vs. período anterior,
  ticket médio, reservas confirmadas, valor pendente informativo) + gráficos `recharts` (ver §24.2).
- **`_components/ReceitasGrid.tsx`** — clone do padrão `ClientesGrid` (`ThSortable`, `PAGE_SIZE=10`,
  paginação idêntica), com os botões Exportar Excel/PDF no header.

### 24.2 Gráficos (`recharts`)

Desenhados com o skill `dataviz` do projeto. Cor de marca única para todas as barras: `#1857C4`
— o navy/azul originais do app (`#0B2447`/`#0B3D91`) são bons para texto mas escuros/pouco
saturados demais como cor de mark de gráfico (falham lightness band e chroma floor no validador
do skill); `#1857C4` é uma variação mais clara da mesma família que passa em todos os checks
contra fundo branco. Ink dos textos permanece `#0B2447`.

- **Receita por mês** — barra vertical, uma série (sem legenda — regra do skill: série única não
  precisa de legend box).
- **Receita por embarcação / por roteiro** — barra horizontal, top 8. Nomes de embarcação/roteiro
  costumam ser títulos longos; o tick do eixo Y usa um renderer customizado (`TickTruncado`) que
  trunca para ~16 caracteres com reticências — o nome completo continua no tooltip (hover).
- Status da variação % (KPI) usa a paleta de status fixa do skill (`#0ca30c` bom / `#d03b3b`
  crítico), sempre com ícone (`TrendingUp`/`TrendingDown`) + texto — nunca cor isolada.

---

## 25. Área Administrativa (`/administrator`)

Área de gestão geral da plataforma, acessível somente a usuários com a role `admin`.

### 25.1 Segurança e controle de acesso

- **Role `admin`**: existe no enum `user_role` e na tabela `user_roles` desde a migration 001.
  **Nenhum código da aplicação concede essa role** — não há endpoint, server action ou tela de
  auto-atribuição (o `gestor` também não: vem da aprovação do pedido em `/administrator/usuarios/solicitacoes`, §62). A concessão é feita
  exclusivamente via SQL direto no banco:

  ```sql
  INSERT INTO public.user_roles (user_id, role) VALUES ('<auth.users.id>', 'admin');
  ```

- **Camada 1 — middleware (`src/proxy.ts`)**: toda rota `/administrator/*` exige usuário
  autenticado; não autenticado → redirect `/administrator/login` (única rota pública da área).
- **Camada 2 — layout do grupo `(admin)`** (`src/app/administrator/(admin)/layout.tsx`, Server
  Component): consulta a role no banco via `checkRoleInDb(user.id, ['admin'])` (`src/lib/roles.ts`,
  usa `supabaseAdmin` — fonte da verdade). Sem a role → tela "Acesso Restrito" (sem botão de
  auto-atribuição), apenas com "Voltar ao Site" e sign out.
- **Login** (`/administrator/login`, Client Component): apenas `signInWithPassword` (e-mail +
  senha). Sem login social, sem cadastro, sem recuperação de senha. O login **não** atribui role
  nem faz upsert de usuário — só autentica; a validação da role acontece no layout.

### 25.2 Estrutura de arquivos

```
src/app/administrator/
  layout.tsx                  → passthrough (isola a árvore do root layout do site)
  login/page.tsx              → login e-mail/senha (estático)
  (admin)/
    layout.tsx                → guard admin + AdminSidebar + AdminHeader
    page.tsx                  → dashboard (métricas globais)
    avaliacoes/
      page.tsx                → gestão de avaliações (lista + moderação)
      actions.ts               → aprovarAvaliacao, editarAvaliacao, excluirAvaliacao
      _components/AvaliacoesGrid.tsx → tabela client (busca, ordenação, paginação, modais)
    embarcacoes/
      page.tsx                → gestão de todas as embarcações (lista + gestor)
      actions.ts              → alternarStatusEmbarcacaoAdmin
      _components/AdminEmbarcacoesGrid.tsx → tabela client (busca, ordenação, paginação, toggle)
      [id]/editar/page.tsx    → edição admin (reutiliza EditarEmbarcacaoForm do painel)
    roteiros/
      page.tsx                → gestão de todos os roteiros (lista + gestor)
      actions.ts              → alternarStatusRoteiroAdmin
      _components/AdminRoteirosGrid.tsx → tabela client (busca, ordenação, paginação, toggle)
      [id]/editar/page.tsx    → edição admin (reutiliza EditarRoteiroForm do painel)
    cupons/
      page.tsx                → gestão de cupons (lista, CRUD completo)
      actions.ts              → criarCupom, atualizarCupom, excluirCupom, alternarStatusCupom, criarParceiro
      novo/page.tsx            → cadastro de cupom (CupomForm)
      [id]/editar/page.tsx    → edição de cupom (CupomForm)
      _components/AdminCuponsGrid.tsx → tabela client (busca, ordenação, paginação, toggle, excluir)
      _components/CupomForm.tsx → form único (criar + editar), com modal de cadastro rápido de parceiro
    termos/
      page.tsx                → gestão dos termos de uso (lista de versões; busca, filtro de status, ordenação, paginação)
      actions.ts              → criarTermo, atualizarTermo, publicarTermo, criarNovaVersao, arquivarTermo, excluirTermo
      novo/page.tsx           → cadastro de rascunho (TermoForm)
      [id]/page.tsx           → visualização (documento renderizado + detalhes, hash, ações, histórico de versões)
      [id]/editar/page.tsx    → edição (só rascunho; publicado/arquivado redireciona para a visualização)
      _components/AdminTermosGrid.tsx   → tabela client
      _components/TermoForm.tsx         → form único (criar + editar) com editor Markdown + pré-visualização
      _components/TermoAcoesPainel.tsx  → ações da tela de visualização
      _components/useTermoAcoes.tsx     → hook das ações de ciclo de vida + modais de confirmação
      _components/ConfirmModal.tsx, TermoStatusBadge.tsx
    pedidos/                  → §34.15
      page.tsx                → lista de todos os pedidos + indicadores (seguem os filtros)
      actions.ts              → exportarPedidos, sincronizarPedido, prorrogarPrazo, expirarPedidoAgora,
                                cancelarCobranca, reenviarEmail, anotarPedido
      [id]/page.tsx           → detalhe completo do pedido
      [id]/_components/PedidoAcoes.tsx, CancelarCobrancaButton.tsx, CopiarValor.tsx
      _components/AdminPedidosGrid.tsx → tabela client (busca, filtros, ordenação, paginação, exportação XLSX)
      _lib/consulta.ts (server-only), detalhe.ts (server-only), linha.ts (tipos/helpers), rotulos.ts
    financeiro/
      page.tsx                → redireciona para integracao/ (dashboard financeiro entra na Fase 4)
      _components/FinanceiroAbas.tsx → abas Integração | Configurações
      configuracoes/
        page.tsx              → formas de pagamento, parcelamento, prazos, comissão (§34.9)
        actions.ts            → salvarFormaPagamento, salvarPrazosFinanceiro
        _components/FormasPagamentoCard.tsx, PrazosCard.tsx
      integracao/
        page.tsx              → conexão com o Asaas, webhooks da conta e fila de eventos (§34.7)
        actions.ts            → testarConexaoAsaas, cadastrarWebhookAsaas, reativarWebhookAsaas,
                                reprocessarEventoAsaas, reprocessarPendentesAsaas
        _components/ConexaoAsaasCard.tsx, WebhooksAsaasCard.tsx, EventosWebhookGrid.tsx
    publicidade/page.tsx      → placeholder
    taxas/page.tsx            → placeholder
    tipos/page.tsx            → placeholder (tipos de embarcação)
    configuracoes/page.tsx    → placeholder
src/components/administrator/
  AdminSidebar.tsx            → menu (Client Component), sign out → /administrator/login
  AdminHeader.tsx             → header com badge "Admin", nome e avatar do usuário
  ModuloEmConstrucao.tsx      → placeholder padrão dos módulos ainda não implementados
```

Layout visual clonado do padrão do `/painel` (sidebar 260px branca, header 16, fundo `#F8F9FB`,
navy `#0B2447`/`#0B3D91`).

### 25.3 Dashboard (`/administrator`)

Server Component; carrega em paralelo (`Promise.all`, via `supabaseAdmin`, **sem filtro de dono**
— visão global):

- Contagens (`count: exact, head: true`): `users`, `user_roles` (role `gestor`), `embarcacao`,
  `roteiro`, `reserva` (total e `status = pendente`), `avaliacao` (`status = aprovada`, para bater
  com o rótulo "publicadas por clientes" do card).
- Taxa geral vigente: `taxa_plataforma.taxa_percent` (`singleton = true`).

Renderiza 6 stat cards + grid de cards de acesso rápido aos 6 módulos.

### 25.4 Menu (AdminSidebar)

| Rota | Item | Status |
|---|---|---|
| `/administrator` | Dashboard | ✅ implementado |
| `/administrator/operadores` | Operadores (perfil do operador, §99) | ✅ implementado (02/11/2026) |
| `/administrator/avaliacoes` | Avaliações | ✅ implementado |
| `/administrator/embarcacoes` | Embarcações | ✅ implementado |
| `/administrator/roteiros` | Roteiros | ✅ implementado |
| `/administrator/cupons` | Cupons | ✅ implementado |
| `/administrator/publicidade` | Publicidade | 🔜 placeholder |
| `/administrator/taxas` | Taxas | ✅ implementado |
| `/administrator/pedidos` | Pedidos | ✅ implementado (§34.15) |
| `/administrator/financeiro` | Financeiro | 🟡 Integração (§34.7) e Configurações (§34.9) |
| `/administrator/tipos` | Tipos de embarcação | 🔜 placeholder |
| `/administrator/termos` | Termos de Uso | ✅ implementado |
| `/administrator/configuracoes` | Configurações | 🔜 placeholder |

### 25.5 Tipos

- `taxa_plataforma` adicionada ao `Database` em `src/types/supabase.ts` (Row/Insert/Update),
  refletindo a migration 004.

### 25.6 Módulo — Avaliações (`/administrator/avaliacoes`)

Gestão de todas as avaliações da plataforma (ver também seção 22). Migration:
`supabase/migrations/20260708_avaliacao_status.sql`.

**Moderação (novo):** a tabela `avaliacao` ganhou a coluna `status avaliacao_status NOT NULL
DEFAULT 'pendente'` (enum `'pendente' | 'aprovada'`). Avaliações já existentes antes da migration
foram marcadas `'aprovada'` (não somem do site); toda avaliação nova nasce `'pendente'` e só passa
a aparecer nas páginas públicas depois que o admin aprova. A policy RLS `public_read` foi trocada
para `USING (status = 'aprovada')` — mas como as páginas públicas leem via `supabaseAdmin` (service
role, ignora RLS), o filtro `status = 'aprovada'` é replicado explicitamente nas queries:
`/roteiros/[id]`, `/embarcacoes/[id]` (seção de avaliações) e `getAvaliacoesResumoPorRoteiro`
(`src/lib/avaliacoes.ts`, usado pelos cards de `/buscar` e `/favoritos`). Em `/minhas-reservas`, o
cliente continua vendo a própria avaliação assim que envia (query via `supabaseAdmin`, sem filtro
de status) — `AvaliacaoReserva.tsx` exibe o selo "Aguardando aprovação" enquanto `status =
'pendente'`.

**`page.tsx`** (Server Component): **paginação, busca e ordenação server-side** com o mesmo
esquema de query string dos módulos Embarcações/Roteiros (25.7/25.8): `q`, `page`,
`per` ∈ {10, 25, 50} (padrão 10), `sort`, `dir`; `.range()` + `{ count: 'exact' }`; desempate por
`id`. Detalhes:
- Colunas ordenáveis: `data` → `created_at`, `nota`, `status` (colunas diretas da tabela;
  Cliente e Vínculo, que vêm de embeds, não são ordenáveis).
- Busca: `or(comentario.ilike, cliente_id.in.(...), roteiro_id.in.(...), embarcacao_id.in.(...))`
  — os ids são resolvidos antes por três queries paralelas (`users` por name/email ilike,
  `roteiro` e `embarcacao` por nome ilike, limit 100 cada). Termo sanitizado (remove `,()"`).
- Embeds da página atual: `cliente:users!avaliacao_cliente_id_fkey ( name, email )`,
  `roteiro ( id, nome )` e `embarcacao ( id, nome )`.

**`AvaliacoesGrid.tsx`** (Client Component): controlado por URL, como em 25.7 (busca com
debounce de 400ms, ordenação, página e tamanho de página via search params; `useTransition`
mostra spinner no campo de busca). Colunas: Data, Cliente (nome + e-mail), Vínculo
(badge "Roteiro: nome" ou "Embarcação: nome"), Nota (estrelas), Comentário (truncado, `title` com
o texto completo), Status (Pendente/Aprovada) e Ações:
- **Aprovar** (ícone check, só quando `status = 'pendente'`) → `aprovarAvaliacao`.
- **Editar** (ícone lápis, sempre visível) → abre modal com estrelas + textarea, salva via
  `editarAvaliacao`.
- **Excluir** (ícone lixeira, sempre visível) → modal de confirmação, remove via `excluirAvaliacao`.

Não há estado "reprovada": reprovar uma avaliação pendente é simplesmente excluí-la.

**`actions.ts`**: `aprovarAvaliacao(id)`, `editarAvaliacao(id, { nota, comentario })` (valida nota
inteira 1–5 e comentário ≤ 2000 chars) e `excluirAvaliacao(id)`. Todas exigem sessão + role `admin`
(`checkRoleInDb`) e operam via `supabaseAdmin`; revalidam `/administrator/avaliacoes`.

### 25.7 Módulo — Embarcações (`/administrator/embarcacoes`)

Gestão de todas as embarcações da plataforma, clonando o padrão da lista do
`/painel/embarcacoes` com a adição da coluna **Gestor**.

**`page.tsx`** (Server Component): **paginação, busca e ordenação server-side**, dirigidas por
query string (`q`, `page`, `per`, `sort`, `dir`) — apenas a página atual vem do banco, via
`.range()` + `{ count: 'exact' }`. Detalhes:
- `per` ∈ {10, 25, 50} (padrão 10); `page` ≥ 1; desempate por `id` no `order` para paginação
  estável quando a coluna ordenada repete valores.
- Colunas ordenáveis: apenas colunas diretas da tabela (`nome`, `status`, `capacidade`,
  `created_at`) — colunas de embeds (gestor, tipo, localização) não são ordenáveis.
- Busca: `or(nome.ilike.%q%, owner_id.in.(...))`, onde os `owner_ids` são resolvidos antes por
  uma query em `users` (`name`/`email` ilike, limit 100) — assim a busca cobre o gestor sem FK
  declarada no PostgREST. O termo é sanitizado (remove `,()"`) para não quebrar a sintaxe do
  `or()`.
- Embeds da página atual: `embarcacao_tipo`, `municipios ( estados )`,
  `embarcacao_imagens` e `roteiro`. Gestores resolvidos em segunda query apenas para os
  `owner_ids` da página e associados em memória (`gestor: { name, email } | null`).

**`AdminEmbarcacoesGrid.tsx`** (Client Component): controlado por URL — busca (debounce de
400ms), ordenação, página e tamanho de página (`10/25/50`) atualizam os search params via
`router.replace` (`useTransition` mostra spinner no campo de busca durante a navegação). Mantém
o toggle de status com modal de confirmação ao desativar (lista os roteiros vinculados). Ações:
apenas **Editar** → `/administrator/embarcacoes/[id]/editar`. Toggle chama
`alternarStatusEmbarcacaoAdmin`.

**`actions.ts`**: `alternarStatusEmbarcacaoAdmin(id, 'ativo' | 'inativo')` — exige sessão + role
`admin` (`checkRoleInDb`), atualiza `embarcacao.status` **sem checagem de posse** e replica o
cascade do painel (`roteiro.ativo` acompanha o status); revalida `/administrator/embarcacoes`.

**`[id]/editar/page.tsx`** (Server Component): mesma carga de dados da página de edição do painel
(embarcação sem filtro de `owner_id`, imagens, regras de preço, tipos, estados,
comodidades, bloqueios de disponibilidade), mais o gestor responsável (exibido no subtítulo).
Reutiliza `EditarEmbarcacaoForm` do painel via import direto, passando o novo prop opcional
`voltarHref="/administrator/embarcacoes"` (default `/painel/embarcacoes`), usado no botão
Cancelar e no redirect pós-salvamento.

**Autorização compartilhada (mudança nas actions do painel):** o admin edita qualquer embarcação
pelas mesmas server actions do gestor. Em
`painel/(gestao)/embarcacoes/[id]/editar/actions.ts` (`getAuthorizedUser`) e em
`painel/(gestao)/embarcacoes/novo/actions.ts` (`salvarImagem`), a checagem de posse
(`owner_id = user.id`) passa a ser aplicada **apenas quando o usuário não tem a role `admin`**;
gestores seguem restritos às próprias embarcações. As demais actions reutilizadas
(`atualizarEmbarcacao`, `atualizarComodidades`, `excluirImagem`, `excluirRegra`,
`definirPrincipal`, `salvarBloqueiosEmbarcacao`) já passam por `getAuthorizedUser`; `criarRegra`
exige apenas sessão (comportamento pré-existente).

### 25.8 Módulo — Roteiros (`/administrator/roteiros`)

Mesma arquitetura do módulo Embarcações (25.7), adaptada a roteiros. Novo item **ROTEIROS**
(ícone `MapPin`) no `AdminSidebar`, entre Embarcações e Publicidade.

**`page.tsx`** (Server Component): **paginação, busca e ordenação server-side** com o mesmo
esquema de query string de 25.7 (`q`, `page`, `per` ∈ {10, 25, 50}, `sort`, `dir`;
`.range()` + `{ count: 'exact' }`; desempate por `id`). Diferenças:
- Colunas ordenáveis: `nome`, `duracao`, `pessoas` → `quantidade_pessoas`, `status` → `ativo`,
  `created_at`.
- Busca: `or(nome.ilike, origem.ilike, destino.ilike, owner_id.in.(...))` — owner_ids do gestor
  resolvidos antes em `users`, como em 25.7.
- Embeds da página atual: `embarcacao ( nome )`, `municipios ( estados )` e `roteiro_imagens`.
  Gestores resolvidos em segunda query apenas para os `owner_ids` da página.

**`AdminRoteirosGrid.tsx`** (Client Component): controlado por URL, como em 25.7 (busca com
debounce de 400ms, ordenação, página e tamanho de página via search params). Toggle de status
direto, sem modal (roteiro é folha, sem cascata). Ações: apenas **Editar** →
`/administrator/roteiros/[id]/editar`. Toggle chama `alternarStatusRoteiroAdmin`.

**`actions.ts`**: `alternarStatusRoteiroAdmin(id, ativo)` — exige sessão + role `admin`
(`checkRoleInDb`), atualiza `roteiro.ativo` **sem checagem de posse**; revalida
`/administrator/roteiros`.

**`[id]/editar/page.tsx`** (Server Component): busca o roteiro primeiro (sem filtro de
`owner_id`) porque os selects de **embarcação** e **catálogo** do formulário devem listar os
itens do gestor dono do roteiro (`owner_id = roteiro.owner_id`), não do admin. Demais cargas
(imagens, regras de preço, estados, catálogo vinculado, bloqueios) iguais à página do painel,
mais o gestor responsável (exibido no subtítulo). Reutiliza `EditarRoteiroForm` do painel via
import direto, passando o novo prop opcional `voltarHref="/administrator/roteiros"` (default
`/painel/roteiros`).

**Autorização compartilhada (mudança nas actions do painel):** em
`painel/(gestao)/roteiros/[id]/editar/actions.ts` (`getAuthorizedUser`) e em
`painel/(gestao)/roteiros/novo/actions.ts` (`salvarImagemRoteiro`), a checagem de posse
(`owner_id = user.id`) passa a ser aplicada **apenas quando o usuário não tem a role `admin`**.
As demais actions reutilizadas (`atualizarRoteiro`, `atualizarCatalogoRoteiro`,
`excluirImagemRoteiro`, `definirPrincipalRoteiro`, `excluirRegraRoteiro`,
`salvarBloqueiosRoteiro`) já passam por `getAuthorizedUser`; `criarRegraRoteiro` exige apenas
sessão (comportamento pré-existente).

### 25.9 Módulo — Cupons (`/administrator/cupons`)

Único módulo do admin com **CRUD completo** (os demais só editam/ativam registros criados fora
do admin — cupom é criado e excluído pelo próprio admin). Migration:
`supabase/migrations/20260812c_cupons.sql`. Escopo desta entrega original: só o cadastro/gestão
do cupom — a aplicação real no fluxo de reserva (`/reservas/novo`) foi implementada depois, com
o schema que já vinha pronto para isso (`cupom_uso`, ver abaixo); detalhes em §20.8.

#### Modelagem de dados

**Tabela `parceiro`** — criada mínima nesta migration e **estendida** em 08/12/2026 (§114:
código, vínculo com gestor/marinheiro, comissão e Pix). O trecho abaixo é só o desenho original.

```sql
id         uuid primary key default gen_random_uuid()
nome       text not null
ativo      boolean not null default true
created_at timestamptz not null default now()
updated_at timestamptz not null default now()
```

**Tabela `cupom`**:

```sql
id                     uuid primary key default gen_random_uuid()
codigo                 text not null unique              -- normalizado: A-Z0-9_- (sem espaço)
descricao              text                               -- nota interna, não exibida ao cliente
tipo_desconto          cupom_tipo_desconto not null       -- enum: 'percentual' | 'valor_fixo'
valor                  numeric(10,2) not null              -- CHECK > 0; se percentual, CHECK <= 100
valor_desconto_maximo  numeric(10,2)                       -- teto em R$; só aceito se tipo = percentual
valor_minimo_pedido    numeric(10,2)                       -- total mínimo do roteiro p/ o cupom valer
data_inicio            date                                -- NULL = já vale
data_fim               date                                -- NULL = validade indeterminada
limite_uso_total       integer                             -- NULL = ilimitado
limite_uso_por_cliente integer                             -- NULL = ilimitado por cliente
ativo                  boolean not null default true       -- pausa manual, independe da vigência por data
parceiro_id            uuid references parceiro(id) on delete set null
created_at             timestamptz not null default now()
updated_at             timestamptz not null default now()
```

**Tabela `cupom_uso`** (histórico de uso — vazia até a integração futura com o checkout, mas já
pronta para rastrear "quantas vezes foi usado" e sustentar o repasse a um parceiro):

```sql
id             uuid primary key default gen_random_uuid()
cupom_id       uuid not null references cupom(id) on delete restrict  -- trava exclusão de cupom já usado
reserva_id     uuid references reserva(id) on delete set null
cliente_id     uuid references users(id) on delete set null
valor_desconto numeric(10,2) not null
criado_em      timestamptz not null default now()
```

RLS: `service_role_all` nas três tabelas — sem policy pública (todo o CRUD passa por
`supabaseAdmin` no admin, mesmo padrão de avaliação/embarcação/roteiro).

#### `page.tsx` (lista)

Server Component, mesmo esquema de query string dos demais módulos do admin (`q`, `page`,
`per` ∈ {10, 25, 50}, `sort`, `dir`; `.range()` + `{ count: 'exact' }`; desempate por `id`).
- Colunas ordenáveis: `codigo`, `valor` (rótulo "Desconto"), `data_fim` (rótulo "Vigência"),
  `ativo` (rótulo "Status"), `created_at`.
- Busca: `or(codigo.ilike, descricao.ilike, parceiro_id.in.(...))`, com os `parceiro_id`s do
  termo resolvidos antes numa query em `parceiro` (mesmo padrão de resolução de `owner_id` por
  nome/e-mail usado em Roteiros/Embarcações/Avaliações).
- Embed `cupom_uso(count)` no select — conta os usos por cupom sem precisar de coluna
  desnormalizada (evita contador dessincronizado enquanto não existe uso real).

#### `AdminCuponsGrid.tsx` (lista, client)

Mesmo padrão de `AdminRoteirosGrid` (busca com debounce de 400ms, ordenação e paginação via
search params). Colunas: Código, Desconto (badge + teto/mínimo como subtexto), Vigência
(datas ou "Indeterminada"), Usos (`x / limite` ou `x / ilimitado` + limite por cliente como
subtexto), Parceiro, Status (toggle Ativo/Pausado, direto, sem cascata) e Ações:
- **Editar** → `/administrator/cupons/[id]/editar`.
- **Excluir** (`confirm()` nativo, mesmo padrão de `excluirCatalogo`) — botão vem
  **desabilitado com tooltip** quando o cupom já tem algum uso (`usosCount > 0`).

#### `CupomForm.tsx` (criar + editar, um componente só)

Form único reaproveitado por `novo/page.tsx` e `[id]/editar/page.tsx` (recebe `cupom?` —
presente = modo edição). Seções: Identificação (código, descrição, toggle ativo), Desconto
(tipo, valor, teto — habilitado só se percentual —, valor mínimo do pedido), Vigência e
limites (data início/fim, limite total, limite por cliente) e Parceiro (select + botão "+
Novo parceiro").

O botão "+ Novo parceiro" abre um modal simples (só nome) que chama `criarParceiro` e insere o
parceiro recém-criado na lista local + seleciona automaticamente — mesmo espírito do
`NovoItemModal` dentro de `CatalogoSelector` (§26): cadastro rápido de uma entidade
relacionada simples sem sair do formulário principal. Como o modal é renderizado dentro do
`<form>` do cupom, o botão "Salvar" do modal é `type="button"` com `onClick` (evita disparar o
submit do form pai).

#### `actions.ts`

- `criarCupom(payload)` / `atualizarCupom(id, payload)` — exigem sessão + role `admin`
  (`checkRoleInDb`), validam no servidor (código obrigatório e no formato `^[A-Z0-9_-]+$`,
  valor > 0 e ≤ 100 se percentual, teto só aceito com tipo percentual, datas com fim ≥ início,
  limites ≥ 1 quando preenchidos) e tratam `error.code === '23505'` como "Já existe um cupom
  com esse código."; revalidam `/administrator/cupons`.
- `alternarStatusCupom(id, ativo)` — toggle direto, sem cascata (mesmo padrão de
  `alternarStatusRoteiroAdmin`).
- `excluirCupom(id)` — antes de deletar, conta usos em `cupom_uso`; se houver algum, retorna
  erro amigável sem tentar o delete. O `ON DELETE RESTRICT` do FK é a rede de segurança para
  corrida com um uso concorrente (também tratado via `error.code === '23503'`).
- `criarParceiro(nome)` — cadastro rápido usado pelo modal do `CupomForm` (o código vem do
  trigger do banco). O cadastro completo está em `/administrator/parceiros` (§114).

### Tipos

`src/types/supabase.ts` ganhou `CupomTipoDesconto` e os blocos `Row/Insert/Update` de
`parceiro`, `cupom` e `cupom_uso`, refletindo a migration `20260812c_cupons.sql`.

---

### 25.10 Módulo — Taxas (`/administrator/taxas`)

Só edita registros que **já existiam no banco desde a migration 004** (§14) mas nunca tinham UI nem
eram lidos pela reserva — este módulo é o que os liga. Migration `20260812e_taxas_reserva.sql`
(alinha o seed e adiciona `reserva.taxa_percent`).

`page.tsx` (Server Component): guarda de auth (`if (!user) redirect('/administrator/login')` — role
`admin` já é gate do layout `(admin)`, ver §25.1). Busca a taxa geral (`getTaxaGeral()`,
`src/lib/taxas.ts`) e a lista de gestores em duas etapas — mesmo padrão da busca por parceiro em
Cupons (§25.9): `user_roles` (`role = 'gestor'`) → ids → `users.select(...).in('id', ids)` com busca
(nome/e-mail), ordenação (Nome/Cadastro) e paginação no servidor (10/25/50, padrão 10); depois busca
`usuario_taxa` para os ids da página atual e mescla em memória (evita depender do formato de embed
1:1 do PostgREST).

- **`TaxaGeralCard`** (client): mostra a % vigente com edição inline (input + salvar), chama
  `atualizarTaxaGeral(percent)`.
- **`AdminTaxasGestoresGrid`** (client): busca com debounce, ordenação por coluna, paginação — mesmo
  padrão visual dos outros módulos. Coluna **"Taxa aplicada"** mostra a taxa que **está realmente em
  vigor agora** para aquele gestor (badge "Global · X%" em cinza ou "Específica · Y%" em azul,
  seguindo a mesma lógica de `get_taxa_usuario`: específica só conta se `ativo` e dentro da
  `data_validade`); quando existe uma taxa específica cadastrada mas **fora de vigor** (inativa ou
  expirada), um aviso âmbar deixa isso explícito, para não confundir com a que está valendo.
- **`TaxaGestorModal`** (client, padrão de modal `fixed inset-0` copiado de `AvaliacoesGrid.tsx`):
  campos taxa % (0–100, 2 casas — pode ser maior **ou** menor que a geral), ativo (toggle), validade
  (data opcional, vazio = sem expiração), observação (opcional, uso interno). Botões Salvar /
  Remover taxa específica (só aparece se já existir override) / Cancelar.

#### `actions.ts`

- `atualizarTaxaGeral(percent)` — exige sessão + role `admin`, valida `0 ≤ percent ≤ 100`, `update`
  no singleton `taxa_plataforma`; revalida `/administrator/taxas`.
- `salvarTaxaGestor({ userId, taxaPercent, ativo, dataValidade, observacao })` — mesma validação de
  percentual, `upsert` em `usuario_taxa` com `onConflict: 'user_id'` (cria se não existe, atualiza se
  existe — um registro por gestor); revalida.
- `removerTaxaGestor(userId)` — `delete` do override; o gestor volta a valer pela taxa geral;
  revalida.

Sem mudanças em `AdminSidebar.tsx` (item **TAXAS** já existia apontando pra cá) nem no layout
`(admin)`.

---

### 25.11 Módulo — Termos de Uso (`/administrator/termos`)

Cadastro dos **textos** dos termos aceitos pelos usuários em diferentes pontos da plataforma
(reserva do cliente, cadastro de embarcação do gestor, etc.). É a fase 1 de um escopo maior — ver
§25.11.7–25.11.8 para o **registro de aceite** (fase 2).

#### 25.11.1 Modelo de dados — migration `20260926_termos_uso_plataforma.sql`

Enum `termo_uso_status`: `rascunho` | `publicado` | `arquivado`.

Tabela `termos_uso_plataforma` — **cada linha é uma versão** de um termo:

| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `identificador` | text NOT NULL | agrupa as versões; `CHECK ~ '^[a-z0-9_]+$'`; lista fixa no código (§25.11.3) |
| `versao` | int NOT NULL | atribuída pelo trigger de INSERT (`max + 1` por identificador, com `pg_advisory_xact_lock`); `UNIQUE (identificador, versao)` |
| `titulo` | text NOT NULL | não vazio |
| `conteudo` | text NOT NULL | Markdown, não vazio |
| `conteudo_hash` | text | SHA-256 hex de `titulo || '\n\n' || conteudo`, calculado **pelo banco** na publicação |
| `descricao_interna` | text | nota do admin, não exibida ao usuário |
| `status` | termo_uso_status | default `rascunho` |
| `exige_rolagem_completa` | bool, default true | consumido pelo componente de aceite (fase 3) |
| `exige_confirmacao_digitada` | bool, default true | nome completo (ou CPF, quando cadastrado) — fase 3 |
| `criado_por`, `publicado_por` | uuid → `users(id)` ON DELETE SET NULL | |
| `publicado_em` | timestamptz | início da vigência (carimbado pelo trigger) |
| `arquivado_em` | timestamptz | fim da vigência (carimbado pelo trigger) |
| `data_cadastro`, `data_atualizacao` | timestamptz | |

Constraints/índices: `termos_uso_publicacao_coerente` (rascunho ⇒ sem data/hash de publicação;
publicado ⇒ com data+hash, sem arquivamento; arquivado ⇒ tudo preenchido); índices únicos parciais
`termos_uso_um_publicado_idx` e `termos_uso_um_rascunho_idx` (no máx. **1 vigente e 1 rascunho por
identificador**).

#### 25.11.2 Regras garantidas no banco (triggers)

- **INSERT** (`termos_uso_before_insert`): só aceita `status = 'rascunho'`; atribui `versao`; zera
  campos de publicação; força `data_cadastro = now()`.
- **UPDATE** (`termos_uso_before_update`): `identificador`, `versao`, `criado_por` e `data_cadastro`
  imutáveis sempre. Rascunho: edição livre, ou transição → `publicado` (carimba `publicado_em` e
  calcula `conteudo_hash`). Publicado/arquivado: título, conteúdo, hash, exigências e dados de
  publicação **congelados** ("Termo publicado não pode ser alterado — crie uma nova versão.");
  única transição permitida é `publicado → arquivado` (carimba `arquivado_em`). Qualquer outra
  transição é recusada.
- **DELETE** (`termos_uso_before_delete`): só rascunhos.
- **RPC `publicar_termo_uso(p_termo_id, p_publicado_por)`**: numa transação, arquiva a versão vigente
  do identificador e publica o rascunho. `EXECUTE` só para `service_role`.
- **RLS**: `service_role_all`; `anon`/`authenticated` leem **apenas** `status = 'publicado'`
  (necessário para exibir o termo antes do aceite).

Validado em Postgres (PGlite) com smoke test: rascunho duplicado, insert publicado, identificador
inválido, edição/exclusão de publicado, dupla publicação e `arquivado → publicado` recusados; hash
confere; anon só vê a versão vigente e não executa a RPC.

#### 25.11.3 Identificadores fixos — `src/lib/termos/identificadores.ts`

`TERMOS_IDENTIFICADORES` (label, descrição, `publicoAlvo: 'cliente' | 'gestor' | 'todos'`):
`reserva_cliente`, `cadastro_embarcacao_gestor`, `termos_gerais_plataforma`, `politica_privacidade`.
Helpers: `isTermoIdentificador`, `termoIdentificadorLabel`, `TERMO_PUBLICO_ALVO_LABEL`. O público-alvo
é propriedade do identificador (não coluna). Novo ponto de aceite = nova entrada aqui + integração no fluxo.

#### 25.11.4 Server actions (`termos/actions.ts`)

Todas exigem role `admin` (`requireAdmin`, que também devolve o `userId` para autoria).

| Action | Comportamento |
|---|---|
| `criarTermo(payload)` | insere rascunho (`criado_por`); `23505` ⇒ "já existe um rascunho em andamento" |
| `atualizarTermo(id, payload)` | update com `.eq('status','rascunho')`; 0 linhas ⇒ erro |
| `publicarTermo(id)` | RPC `publicar_termo_uso` |
| `criarNovaVersao(id)` | copia título/conteúdo/exigências/descrição para um novo rascunho do mesmo identificador |
| `arquivarTermo(id)` | `publicado → arquivado` sem substituto |
| `excluirTermo(id)` | só rascunho |

`TermoPayload = { identificador, titulo, conteudo, descricaoInterna, exigeRolagemCompleta, exigeConfirmacaoDigitada }`.

#### 25.11.5 Telas

- **Lista** (`page.tsx` + `AdminTermosGrid`): mesmo padrão de Embarcações (URL params `q`, `status`,
  `sort` ∈ identificador/titulo/versao/status/data_cadastro, `dir`, `page`, `per` ∈ 10/25/50; busca
  com debounce 400 ms em título/identificador). Ações por linha: visualizar; se rascunho, editar/
  publicar/excluir; senão, nova versão.
- **Form** (`TermoForm`): identificador (select da lista fixa; desabilita os que já têm rascunho;
  travado na edição), título, descrição interna, toggles de exigências, editor Markdown com
  pré-visualização lado a lado (abas no mobile). Informa qual versão será criada. Salva sempre como
  rascunho e redireciona para a visualização.
- **Visualização** (`[id]/page.tsx`): documento renderizado com cabeçalho formal (título, versão,
  vigência, código de verificação = 12 primeiros chars do hash), detalhes, hash SHA-256 completo,
  ações (`TermoAcoesPainel`) e histórico de versões do identificador.
- Modais de confirmação (`useTermoAcoes`): publicar (avisa da imutabilidade e do arquivamento
  automático da vigente), retirar de vigência, excluir rascunho.

#### 25.11.6 Renderização — `src/components/termos/TermoMarkdown.tsx`

`react-markdown` + `remark-gfm` (tabelas). HTML cru é ignorado (sem XSS). Tipografia formal com
componentes mapeados; `> citação` vira **cláusula em destaque** (caixa âmbar — CDC art. 54, §4º).
Reutilizado pela tela de aceite nas próximas fases.

#### 25.11.7 Registro de aceite — migration `20260926b_termos_uso_aceite.sql` (fase 2)

Tabela `termos_uso_aceite` — **append-only**, uma linha por aceite:

| Grupo | Colunas | Origem |
|---|---|---|
| Cadeia | `sequencia` (bigint, UNIQUE), `hash_formato` (=1), `hash_anterior`, `evidencia_hash` | trigger |
| Termo | `termo_id` → `termos_uso_plataforma(id)` **ON DELETE RESTRICT**; snapshot `termo_identificador`, `termo_versao`, `termo_conteudo_hash` | app (id) / trigger (snapshot) |
| Usuário | `user_id` (uuid **sem FK**); snapshot `usuario_nome`, `usuario_email`, `usuario_cpf_cnpj` | app (id) / trigger (snapshot de `users`) |
| Contexto | `contexto_tipo` (`^[a-z_]+$`, ex. `reserva`, `embarcacao`), `contexto_id` (uuid) | app |
| Servidor | `aceito_em` (forçado `now()`), `ip` (inet), `ip_cadeia` (x-forwarded-for), `user_agent`, `sessao_id` (claim `session_id` do JWT), `origem_url` (Referer), `dispositivo_tipo`/`sistema_operacional`/`navegador` (derivados do UA no servidor), `geo_ip_cidade`/`_regiao`/`_pais`/`_latitude`/`_longitude` (headers `x-vercel-ip-*`) | servidor |
| Navegador | `tela_resolucao`, `idioma`, `fuso_horario`, `cliente_data_hora`, `geo_gps_status` (`concedida`/`negada`/`indisponivel`/`tempo_esgotado`/`erro`/`nao_solicitada`), `geo_gps_latitude`/`_longitude`/`_precisao_m`, `confirmacao_tipo` (`nome`/`cpf`/`cnpj`), `confirmacao_valor`, `confirmacao_confere`, `termo_aberto_em`, `tempo_leitura_seg` (calculado no servidor), `rolou_ate_fim` | navegador (sanitizado no servidor) |

Constraints: GPS coerente (`concedida` ⇔ coordenadas presentes), confirmação coerente (as 3 colunas
nulas juntas ou preenchidas juntas), dispositivo e status de GPS em listas fechadas.
Índices: `(user_id, aceito_em DESC)`, `(contexto_tipo, contexto_id)`, `(termo_id)`.

**Por que `user_id` sem FK:** a prova precisa sobreviver à exclusão da conta (LGPD art. 7º, VI e
art. 16 — exercício regular de direitos); um `ON DELETE SET NULL` alteraria um registro imutável.
A identidade fica também no snapshot de nome/e-mail/documento.

**Trigger BEFORE INSERT** (`termos_uso_aceite_before_insert`): recusa termo que não esteja
`publicado`; copia os snapshots do termo e do usuário (recusa usuário inexistente); força
`aceito_em = now()`; sob `pg_advisory_xact_lock` global atribui `sequencia = última + 1` e
`hash_anterior = evidencia_hash` do último; calcula `evidencia_hash`. Colunas preenchidas pelo trigger
ficam fora do tipo `Insert` (os `NOT NULL` são checados depois do trigger).

**Hash:** `evidencia_hash = SHA-256(termos_uso_aceite_canonico(r))`, em que a forma canônica v1 é um
`jsonb_build_object` com **lista explícita** de campos (inclui `hash_anterior`), avaliado com
`SET timezone = 'UTC'`. Colunas futuras não alteram hashes antigos (entrariam num `hash_formato` 2).

**Imutabilidade:** triggers BEFORE UPDATE/DELETE (linha) e BEFORE TRUNCATE (statement) sempre
lançam exceção, inclusive para o service role.

**RPC `verificar_cadeia_termos_aceite()`** (só `service_role`): percorre por `sequencia` e retorna
`(sequencia, aceite_id, problema)` para buraco na sequência, elo quebrado ou hash que não confere.
Vazio = cadeia íntegra.

**RLS:** `service_role_all`; `user_select_own` (authenticated lê só `user_id = auth.uid()`). Sem
política de INSERT para clientes: só o servidor grava.

Validado em Postgres (PGlite): aceite de rascunho recusado; cadeia encadeada; `aceito_em` forjado
ignorado; UPDATE/DELETE/TRUNCATE recusados; cadeia íntegra também com outro fuso de sessão;
exclusão do usuário mantém o aceite; RLS (lê só os próprios, não insere); adulteração e remoção
feitas com triggers desligados são detectadas pela auditoria.

#### 25.11.8 Camada de aplicação — `src/lib/termos/`

| Arquivo | Conteúdo |
|---|---|
| `tipos.ts` | `EvidenciasCliente`, `GeoGps`/`GeoGpsStatus`, `ConfirmacaoTipo`, `DispositivoTipo`, `AceiteContexto` (`tipo: 'reserva' \| 'embarcacao'`, `id?`), `TermoParaAceite`, `AceiteErroCodigo` (puro) |
| `confirmacao.ts` | `definirConfirmacao(user)` → CPF (11 dígitos) / CNPJ (14) de `users.cpf_cnpj`, senão nome; `confereConfirmacao` (documento: só dígitos; nome: sem acento, minúsculas, espaços colapsados) (puro) |
| `dispositivo.ts` | `identificarDispositivo(ua, secChUaMobile)` → tipo/SO/navegador (puro) |
| `evidencias-cliente.ts` | navegador: `coletarAmbienteNavegador()`, `solicitarGeolocalizacao(timeoutMs)` (nunca rejeita; recusa/timeout viram status) |
| `aceite.ts` (`server-only`) | `obterTermoParaAceite`, `validarAceite`, `gravarAceite`, `registrarAceite` |

Fluxo no servidor:
1. `obterTermoParaAceite(identificador, userId)` → versão vigente + a confirmação exigida **deste**
   usuário (`null` se o termo não exige), para a tela de aceite.
2. `validarAceite({ identificador, termoId, userId, contexto, evidencias })` — **não grava**. Falhas
   (`{ ok: false, codigo, error }`): `termo_indisponivel`, `versao_desatualizada` (`termoId` ≠
   vigente: o termo mudou durante a leitura), `leitura_incompleta` (exige rolagem e
   `rolouAteFim ≠ true`), `confirmacao_invalida`, `usuario_invalido`. Sanitiza tudo o que vem do
   navegador (tamanhos, faixas de lat/lng, datas; `termoAbertoEm` fora de [agora − 24h, agora] é
   descartado) e captura as evidências de servidor (IP válido via `net.isIP`, headers Vercel,
   `getClaims()`).
3. `gravarAceite(preparado, contextoId)` → `{ ok, aceiteId, evidenciaHash, aceitoEm }`.
4. `registrarAceite(input)` = validar + gravar, quando o id do contexto já existe.

Uso previsto na reserva (fase 3): `validarAceite` antes de criar a reserva e `gravarAceite` logo
depois, com o id dela, para que não exista reserva sem aceite válido.

#### 25.11.9 Tela de aceite + integração na reserva (fase 3)

**Componente `src/components/termos/TermoAceite.tsx`** (client, reutilizável). Props: `termo:
TermoParaAceite`, `aceite: AceiteTermoCliente | null` (controlado pelo pai), `onAceitar`,
`finalidade` (texto do bloco), `disabled`. Usar com `key={termo.id}` (nova versão remonta e zera a leitura).
- Bloco resumo: pendente (título, versão, vigência, botão "Ler e aceitar os termos") ou aceito
  (verde, com versão e código de verificação, link "Ver termos").
- Modal (tela cheia no mobile; `max-w-3xl` no desktop; trava a rolagem da página; ESC fecha):
  cabeçalho navy formal (título, versão, vigência, código de verificação = 12 primeiros caracteres
  de `conteudoHash`), barra de progresso da leitura, `TermoMarkdown`, marcador "Fim do documento".
  Rodapé: enquanto não rolou até o fim (≥ 98% ou texto sem rolagem), mostra o progresso e um botão
  para rolar; depois, a caixa "li integralmente e concordo" e, se `termo.confirmacao`, o campo de
  confirmação (máscara de CPF/CNPJ ou nome). Aviso de transparência (LGPD) sobre o que é registrado.
- Evidências: `termoAbertoEm` na 1ª abertura; `solicitarGeolocalizacao()` disparado em segundo plano
  ao abrir (o pedido de permissão do navegador aparece aí); ao clicar "Li e aceito", confere a
  confirmação via server action `conferirConfirmacaoDigitada` (`src/lib/termos/actions.ts`; retorna
  só ok/erro — o valor esperado nunca vai ao navegador), aguarda o GPS e monta o
  `AceiteTermoCliente { termoId, evidencias }` com `coletarAmbienteNavegador()`.

**Reserva (`/reservas/novo`)**
- `page.tsx` carrega `obterTermoParaAceite('reserva_cliente', user.id)` em paralelo com a previsão do
  tempo e passa `termo` ao `ConfirmarReserva`.
- `ConfirmarReserva` renderiza `TermoAceite` acima do botão, que fica desabilitado até o aceite
  ("Leia e aceite os termos acima…"). Envia `aceiteTermo` no `criarReserva`. Com `aceiteCodigo` no
  erro, limpa o aceite; em `versao_desatualizada`/`aceite_ausente` faz `router.refresh()` para
  carregar a versão vigente. No sucesso, mostra "Aceite dos termos registrado em … · Protocolo XXXX"
  (12 primeiros caracteres de `evidencia_hash`).
- `criarReserva` (`CriarReservaInput.aceiteTermo?: AceiteTermoCliente`):
  1. se há versão vigente de `reserva_cliente`: sem `aceiteTermo` ⇒ erro `aceite_ausente`; senão
     `validarAceite` (contexto `reserva`) **antes** do cupom e da criação da reserva;
  2. sem versão vigente publicada, a reserva segue sem aceite;
  3. após inserir a reserva e os adicionais, `gravarAceite(preparado, reserva.id)`; se falhar, a
     reserva é excluída (adicionais em cascade) e o erro retorna;
  4. o aceite é gravado **antes** do uso do cupom: se o cupom falhar depois, a reserva é desfeita
     mas o aceite permanece (imutável; `contexto_id` sem FK).
- `CriarReservaResult`: sucesso com `aceite: { evidenciaHash, aceitoEm } | null`; erro com
  `aceiteCodigo?: AceiteErroCodigo | 'aceite_ausente'`.

#### 25.11.10 Consulta de aceites no admin (`/administrator/termos/aceites`) (fase 5)

Abas **Textos | Aceites** (`termos/_components/TermosAbas.tsx`) no topo das duas listas.

```
termos/aceites/
  page.tsx                          → lista (server): busca, filtro por termo, ordenação, paginação
  actions.ts                        → verificarCadeiaAceites() (admin; RPC + contagem total)
  [id]/page.tsx                     → ficha de evidências + integridade + íntegra do texto + PDF
  _components/AdminAceitesGrid.tsx  → tabela client
  _components/VerificarCadeiaButton.tsx → auditoria da cadeia inteira (painel com o resultado)
  _components/BaixarComprovanteButton.tsx → gera o PDF no navegador (import dinâmico do jsPDF)
  _lib/ficha.ts                     → montarFicha / montarComprovante (estrutura única tela + PDF)
  _lib/comprovante-pdf.ts           → gerarComprovantePdf (jsPDF + jspdf-autotable)
src/lib/termos/formato.ts           → formatarDataHoraBR (fuso America/Sao_Paulo), protocoloAceite
```

**Lista.** URL params: `q`, `termo` (identificador), `sort` ∈ `aceito_em` (ordena por `sequencia`) /
`usuario_nome`, `dir`, `page`, `per`. A busca `q` monta um `or()`: `usuario_nome`/`usuario_email`
ilike; se ≥ 3 dígitos, `usuario_cpf_cnpj` ilike; se hex (6–64), `evidencia_hash` ilike prefixo
(protocolo); se UUID, `id`/`contexto_id`/`user_id` eq. Colunas: protocolo + sequência, data/hora,
pessoa, termo + versão, ação (contexto), dispositivo/navegador, localização (IP; pino verde quando
há GPS).

**Ficha (`[id]`).** Carrega o aceite, a versão do termo, a reserva do contexto (item, data, status;
se não existir, "desfeita após o aceite"), a auditoria da cadeia (RPC) e o admin logado. Duas
verificações de integridade:
1. cadeia: problemas da RPC com `aceite_id` deste registro (hash que não confere / elo quebrado);
2. texto: `sha256(titulo + "\n\n" + conteudo)` calculado no Node (`node:crypto`) × `termo_conteudo_hash`
   (validado: igual ao hash calculado pelo Postgres).
Seções (`montarFicha`): Termo aceito · Titular · Ação vinculada · Data, hora e sessão · Rede e
dispositivo · Localização (links para o Google Maps) · Leitura e confirmação · Integridade do
registro. Lateral: botão do PDF, selo "Registro íntegro"/"Falha de integridade", link para a
versão do termo. Rodapé: íntegra do texto (`<details>`).

**Comprovante PDF** (A4): cabeçalho navy com protocolo; uma tabela por seção (valores técnicos em
courier; destaques em verde/vermelho); declaração sobre imutabilidade e encadeamento; anexo com a
íntegra do termo (títulos Markdown em negrito, citações recuadas); rodapé em todas as páginas com
protocolo, hash completo, data e hora da geração, admin que gerou e paginação. Caracteres fora de
WinAnsi (fonte padrão do jsPDF) são descartados; setas viram `->`. Arquivo `comprovante-aceite-<PROTOCOLO>.pdf`.

## 26. Cadastro rápido de item de catálogo no formulário de roteiro

### 26.1 UI — `CatalogoSelector`

`painel/(gestao)/roteiros/_components/CatalogoSelector.tsx` (usado por `NovoRoteiroForm` e
`EditarRoteiroForm`, incluindo a edição via `/administrator/roteiros/[id]/editar`) ganha um botão
**"Cadastrar novo item"** que abre um modal (`NovoItemModal`, no mesmo arquivo) com os campos
`descricao`, `tipo` (`produto` | `servico`) e `valor`.

O modal é renderizado **dentro** do `<form>` do roteiro, então não usa um `<form>` aninhado: o
submit é um `<button type="button">` com `onClick`, evitando disparar o submit do roteiro.

Novo prop obrigatório:

```ts
onCatalogoCriado: (item: CatalogoItem) => void;
```

### 26.2 Fluxo

1. O modal chama a server action existente `criarCatalogo` (`painel/(gestao)/catalogo/novo/actions.ts`),
   que persiste o item (`owner_id = user.id`) e retorna `{ ok: true, catalogoId }`.
2. O `CatalogoSelector` monta o `CatalogoItem` localmente (id retornado + valores do formulário),
   chama `onCatalogoCriado(item)` e **já marca o item como selecionado** no roteiro, com
   `valorCustomizado` igual ao valor padrão.
3. `NovoRoteiroForm` / `EditarRoteiroForm` mantêm o catálogo em estado
   (`const [catalogo, setCatalogo] = useState(catalogoInicial)`) e apenas fazem `[...c, item]`.

Não há `router.refresh()` nem navegação: o restante do formulário do roteiro (fotos, regras de
preço, disponibilidade, campos já preenchidos) permanece intacto. A persistência do vínculo
`roteiro_catalogo` continua acontecendo só no submit do roteiro
(`salvarCatalogoRoteiro` / `atualizarCatalogoRoteiro`).

### 26.3 Estado vazio

Quando o gestor ainda não tem itens de catálogo, o seletor deixa de mostrar apenas o link para
`/painel/catalogo` e passa a exibir o mesmo botão de cadastro rápido.

---

## 27. Capacidade do roteiro herdada da embarcação vinculada

Ao trocar o select **"Embarcação vinculada"** em `NovoRoteiroForm` e `EditarRoteiroForm`, o campo
**"Capacidade máxima"** (`quantidade_pessoas`) é preenchido com `embarcacao.capacidade`.

As três páginas que alimentam esses formulários passaram a incluir `capacidade` no select da
embarcação (`painel/(gestao)/roteiros/novo/page.tsx`,
`painel/(gestao)/roteiros/[id]/editar/page.tsx`,
`administrator/(admin)/roteiros/[id]/editar/page.tsx`), e o tipo local virou:

```ts
type Embarcacao = { id: string; nome: string; capacidade: number | null };
```

Regras do handler `setEmbarcacao(embarcacaoId)`:

- `capacidade` preenchida → sobrescreve `quantidade_pessoas`, inclusive se o campo já tinha valor.
- `capacidade` nula (coluna é `integer NULL`) ou opção **"Sem vínculo"** → mantém o valor atual do
  campo, em vez de limpá-lo.
- O disparo é **apenas no `onChange`** do select: abrir a edição de um roteiro existente não
  reescreve a capacidade já salva, e o gestor pode ajustar o número manualmente depois de escolher
  a embarcação.

---

### 27-B Limite de pessoas na reserva (01/10/2026)

O número de pessoas de uma reserva não pode passar da capacidade. Regra única em
`src/lib/capacidade.ts` → `capacidadeMaxima(...limites)`: o **menor** valor cadastrado (nulos/≤ 0
ignorados; `null` = sem limite) entre:

- **Roteiro:** `roteiro.quantidade_pessoas` (capacidade do roteiro, herdada da embarcação — §27) e
  `embarcacao.capacidade` da embarcação vinculada; no modelo **Por Pessoa**, também
  `preco_pessoa_capacidade_maxima` (no compartilhado, o seletor ainda respeita as vagas restantes da data).
- **Reserva direta da embarcação:** `embarcacao.capacidade`.

Camadas:
1. **Card de reserva** (`BookingCard` — prop `capacidade`, calculada em `RoteiroDetalheView`;
   `EmbarcacaoBookingCard` — prop `capacidade`): o `GuestPicker` recebe `max` (botão "+" desabilitado
   e "Máximo de N pessoas" no seletor); texto "Capacidade máxima: N pessoas." abaixo do campo. Número
   vindo da busca (`?pessoas=`) acima do limite é **ajustado ao máximo** com o aviso "Este passeio /
   Esta embarcação comporta até N pessoas — ajustamos o tamanho do grupo." Trocar para o modelo Por
   Pessoa com máximo menor também ajusta. `handleReserve` revalida.
2. **Confirmação (`/reservas/novo`):** grupo acima do limite (URL editada) → redireciona para o
   detalhe com `data`/`pessoas`/`flex`, onde o card ajusta e avisa.
3. **Servidor (`criarReserva`):** `resolverAlvo` carrega `quantidade_pessoas` + `embarcacao (
   capacidade )` (roteiro) ou `capacidade` (embarcação) e expõe `capacidadeMaxima`; acima dela →
   erro "Este passeio comporta no máximo N pessoas." (`mensagemCapacidadeExcedida`).

Validado no navegador (roteiro e embarcação com capacidade 12, chegando com 14 e 20 pessoas).

---

## 28. Tutorial guiado do painel (`/painel`)

> **Revisto em 01/11/2026 (§97.5):** 9 passos, chave `boatzy:tutorial-painel:v2`, novos alvos
> `nav-documentos` e `nav-grupo-ferramentas`; os passos 28.3 abaixo são da versão anterior.

Onboarding em overlay que apresenta o dashboard, o menu lateral e induz o gestor a cadastrar uma
embarcação e depois criar um roteiro.

### 28.1 Arquivos

| Arquivo | Papel |
| --- | --- |
| `src/components/painel/TutorialPainel.tsx` | `TutorialProvider`, `useTutorial()`, `TutorialButton` e o overlay (`TutorialOverlay`) |
| `src/app/painel/(gestao)/layout.tsx` | Envolve o painel com `<TutorialProvider>`; `<main data-tour="dashboard-content">` |
| `src/components/painel/Sidebar.tsx` | `data-tour` em cada item do menu + no botão "Nova Embarcação". Rótulo do item `/painel/roteiros` (`nav-roteiros`) é **`ROTEIROS / PREÇOS`** (título do passo do tutorial: "Roteiros / Preços") |
| `src/components/painel/Header.tsx` | Renderiza `<TutorialButton />` ao lado do `NotificacoesBell` |
| `src/components/painel/MenuMobile.tsx` | No `< lg` o menu é um drawer: o `TutorialOverlay` chama `abrir()` nos passos cujo alvo está no menu (`data-tour="nav-*"` / `nova-embarcacao`), `fechar()` nos demais e ao sair; remede o alvo 350ms depois (fim da animação do drawer) |

### 28.2 Contrato dos componentes

```ts
export function TutorialProvider(props: { children: React.ReactNode }): JSX.Element;
export function useTutorial(): { abrir: () => void };
export function TutorialButton(): JSX.Element; // ícone GraduationCap + tooltip "Ver tutorial"

type Passo = {
  alvo: string | null;   // seletor CSS; null = card centralizado, sem spotlight
  titulo: string;
  descricao: string;
  acao?: { label: string; href: string }; // botão que fecha o tutorial e navega
};
```

### 28.3 Passos (12)

1. Boas-vindas (sem alvo) · 2. `dashboard-content` · 3–9. itens do menu (`nav-dashboard`,
`nav-agendamentos`, `nav-embarcacoes`, `nav-roteiros`, `nav-catalogo`, `nav-clientes`,
`nav-receitas`) · 10. `nova-embarcacao` (ação → `/painel/embarcacoes/novo`) ·
11. `nav-roteiros` (ação → `/painel/roteiros/novo`) · 12. `btn-tutorial`.

### 28.4 Marcadores `data-tour`

`dashboard-content`, `nav-dashboard`, `nav-agendamentos`, `nav-embarcacoes`, `nav-roteiros`,
`nav-catalogo`, `nav-clientes`, `nav-receitas`, `nova-embarcacao`, `btn-tutorial`.

### 28.5 Mecânica

- **Spotlight:** um `div` posicionado sobre o `getBoundingClientRect()` do alvo (padding 8px) com
  `box-shadow: 0 0 0 9999px rgba(11,36,71,.72)` — escurece todo o resto sem cobrir o alvo. Passo sem
  alvo usa overlay cheio (`bg-[#0B2447]/75`). Uma camada `inset-0` bloqueia interação com a página.
- **Medição:** `useLayoutEffect` + `requestAnimationFrame`, com listeners de `resize` e `scroll`
  (capture). O retângulo é guardado como `{ alvo, rect }` e só é usado se `alvo` for o do passo atual.
- **Posicionamento do card:** ao lado do alvo quando ele é estreito (`width < 50vw`, caso do menu),
  abaixo/acima quando é largo (conteúdo), sempre com clamp nas bordas do viewport.
- **Controles:** "Passo X de N" + barra de progresso, "Voltar", "Próximo"/"Concluir",
  "Pular tutorial", `X` de fechar; teclado `Esc`, `←`, `→`.
- **Persistência:** `localStorage['boatzy:tutorial-painel:v1'] = 'concluido'`. Abre sozinho (após
  600ms) apenas em `/painel` quando a chave não existe; qualquer forma de encerrar grava a chave.
  Acesso ao `localStorage` é protegido por `try/catch` (modo privado).

---

## 29. Módulo de Vendas de Embarcações (fundação de dados)

Migrations: `supabase/migrations/20260712_vendas.sql` (tabelas, RLS, favorito) e
`supabase/migrations/20260713_vendas_rpcs.sql` (RPCs). Plano completo do módulo:
`docs/planejamento-vendas.md`. **Status: Fases 1–5 implementadas** (dados §29.1–29.4 · painel
cadastro §29.5 · site busca §29.6 · site detalhe/interações §29.7 · funil no painel §29.8).
Resta a Fase 6 (testes manuais ponta a ponta em produção).

Cadeia de migrations validada de ponta a ponta em Postgres Supabase descartável (Docker,
`supabase/postgres:15.8.1.085`), incluindo smoke test de constraints, RPCs e RLS (anon, lead
autenticado e gestor).

### 29.1 Modelo de dados

#### Enums

```sql
anuncio_venda_status   ENUM ('ativo', 'pausado', 'vendido', 'cancelado')
anuncio_interacao_tipo ENUM ('visualizou', 'revelou_contato', 'favoritou', 'compartilhou', 'conversou')
```

#### Tabela `anuncio_venda`

```sql
id              uuid PK default gen_random_uuid()
embarcacao_id   uuid NOT NULL FK → embarcacao(id) ON DELETE CASCADE
owner_id        uuid NOT NULL FK → users(id) ON DELETE CASCADE  -- denormalizado p/ RLS e funil
fabricante      text NOT NULL
ano_modelo      integer NOT NULL CHECK (1900..2100)
ano_fabricacao  integer NOT NULL CHECK (1900..2100)
preco           numeric(12,2) NOT NULL CHECK (> 0)   -- preço vigente
descricao_venda text
status          anuncio_venda_status NOT NULL default 'ativo'
visualizacoes   bigint NOT NULL default 0            -- contador (anônimo + logado)
created_at / updated_at (trigger anuncio_venda_updated_at_trigger)
```

- **UNIQUE parcial** `(embarcacao_id) WHERE status IN ('ativo','pausado')` — um anúncio
  vigente por embarcação; `vendido` e `cancelado` encerram o ciclo e liberam novo anúncio
  (vendido = negócio concluído; cancelado = anúncio encerrado sem venda).
- Dados técnicos/fotos/categoria/localização vêm da `embarcacao` vinculada (fonte única, sem
  duplicação). Validações relacionais dos anos (modelo × fabricação) ficam na server action.
- **Sem DELETE** (nem policy): ciclo de vida é status, preservando histórico e leads.
- Índices: `owner_id`, `status`, `preco`, `ano_modelo`.
- **RLS:** `service_role_all`; público (anon+authenticated) SELECT só de anúncio `ativo` **com
  embarcação ativa** (regra §15-C); owner SELECT (qualquer status), INSERT (exige ser dono da
  embarcação) e UPDATE dos próprios.

#### Tabela `anuncio_venda_preco` (histórico, append-only)

```sql
id uuid PK · anuncio_id uuid NOT NULL FK → anuncio_venda ON DELETE CASCADE
preco numeric(12,2) NOT NULL CHECK (> 0) · created_at timestamptz
```

- Escrita na server action junto com INSERT/UPDATE do anúncio (sem trigger, decisão de escopo);
  o selo público "Preço reduzido" compara o vigente com o registro imediatamente anterior.
- Índice `(anuncio_id, created_at DESC)`. **RLS:** leitura pública apenas de anúncios
  publicamente visíveis (ou do próprio owner); INSERT só do owner; sem UPDATE/DELETE.

#### Tabela `anuncio_venda_interacao` (eventos do funil, append-only)

```sql
id uuid PK · anuncio_id FK → anuncio_venda · user_id FK → users
tipo anuncio_interacao_tipo NOT NULL · created_at timestamptz
UNIQUE (anuncio_id, user_id, tipo)   -- registro idempotente, 1 evento de cada tipo por lead
```

- Só usuário **logado** gera evento; visualização anônima conta apenas em
  `anuncio_venda.visualizacoes`. Desfavoritar não remove o evento (o funil mede interesse
  demonstrado). O **estágio do lead é derivado** dos eventos na RPC `vendas_funil` — nunca
  persistido.
- Índices: `(anuncio_id, tipo)` e `(user_id)`. **RLS:** INSERT do próprio `user_id` apenas em
  anúncio publicamente visível; SELECT do próprio usuário **ou** do dono do anúncio; sem
  UPDATE/DELETE.

#### `favorito` — novo alvo

Coluna `anuncio_venda_id uuid FK` (nullable); `favorito_um_alvo_check` recriada com
`num_nonnulls(roteiro_id, embarcacao_id, anuncio_venda_id) = 1`; UNIQUE parcial
`(user_id, anuncio_venda_id)` + índice parcial — mesmo padrão da `20260709_favoritos_embarcacao`.

### 29.2 RPCs (`20260713_vendas_rpcs.sql`)

- **`buscar_anuncios_venda(p_tipo_id, p_estado_id, p_municipio_id, p_ano_min, p_ano_max,
  p_preco_min, p_preco_max, p_limit=24, p_offset=0)`** → `(id, total)` — mesmo padrão de
  `buscar_roteiros` (ids + total; a página compõe detalhes via select/embed). Todos os filtros
  opcionais na RPC (a UI torna o tipo obrigatório); tipo/estado/município resolvidos
  via `embarcacao` → `municipios`; ano filtra `ano_modelo`; só anúncio ativo + embarcação ativa;
  ordena por `created_at DESC`. GRANT anon/authenticated/service_role.
- **`registrar_visualizacao_anuncio(p_anuncio)`** → void — incrementa `visualizacoes` (só anúncio
  publicamente visível). `SECURITY DEFINER` (anon/authenticated não têm UPDATE na tabela).
  GRANT anon/authenticated/service_role.
- **`vendas_locais()`** → `(estado_id, estado_nome, uf, municipio_id, municipio_nome, total)` —
  municípios (com estado) que possuem anúncio ativo, para os selects de localidade (só oferta o
  que existe, filosofia de `/api/buscar/locais`). O client agrupa por estado. GRANT
  anon/authenticated/service_role. Embarcação sem `municipio_id` não aparece aqui nem no filtro
  de localidade.
- **`vendas_funil(p_gestor DEFAULT auth.uid())`** → `(anuncio_id, embarcacao_nome, user_id,
  lead_nome, lead_avatar, eventos text[], estagio, ultima_interacao)` — um lead por par
  anúncio↔usuário; `estagio` = evento mais quente (1 visualizou · 2 revelou_contato ·
  3 favoritou · 4 compartilhou · 5 conversou; a "temperatura" mora só nesta função).
  `SECURITY DEFINER` (RLS de `users` impede o browser de ler nome/avatar de terceiros, mesmo
  motivo de `chat_conversas_nao_lidas`) com **guarda anti-spoof** `p_gestor = auth.uid() OR
  auth.uid() IS NULL` — endurecimento sobre o padrão das RPCs de chat: gestor autenticado não
  consulta funil alheio; service role (auth.uid() nulo) passa qualquer `p_gestor`. GRANT apenas
  authenticated/service_role.

### 29.3 Tipos TypeScript

`src/types/supabase.ts`: tipos `AnuncioVendaStatus` e `AnuncioInteracaoTipo`; tabelas
`anuncio_venda`, `anuncio_venda_preco`, `anuncio_venda_interacao` (Row/Insert/Update +
Relationships); `favorito` com `anuncio_venda_id`; as 4 RPCs em `Functions`; enums registrados
em `Enums`.

### 29.4 Convenção de nomes de migration

A migration de RPCs foi nomeada `20260713_…` (e não `20260712b_…`) porque o sufixo alfabético
gera **ordem ambígua** conforme o locale do sort (`_` × letras) — detectado ao validar a cadeia
completa em container. Ao criar migrations no mesmo dia, preferir avançar a data/prefixo
numérico a sufixar letras.

### 29.4-B Correção — busca por TIPO, não categoria (13/07/2026)

Migration `20260714_vendas_busca_por_tipo.sql`. A busca de Vendas é de **embarcação**, então o
filtro primário obrigatório é o **tipo** (`embarcacao_tipo`: Lancha, Iate, Jet Ski…), não a
**categoria** (`embarcacao_categoria`: Passeio, Pesca, Luxo…), que é orientada a passeio e fazia a
busca "parecer venda de passeio". A migration faz **DROP + CREATE** de `buscar_anuncios_venda`
(o Postgres não permite renomear parâmetro de entrada com `CREATE OR REPLACE`), trocando
`p_categoria_id`/`embarcacao_categoria_id` por `p_tipo_id`/`embarcacao_tipo_id`. Validada em
Postgres descartável (filtro por tipo, sem filtro, tipo+preço, `vendas_locais`).

Ajustes de código correspondentes (todos os "locais necessários"):
- **Picker:** `CategoriaVendaPicker` → `TipoVendaPicker` (rótulo "Tipo", ícone `Ship`).
- **Filtros:** `getFiltrosVenda()` retorna `{ tipos, locais }` (embed `embarcacao_tipo`);
  `build-url` usa o param `tipo` (era `categoria`).
- **Busca/UI:** `HeroSection` (prop `tiposVenda`), `VendasSearchBar` (prop `tipos`), página
  `/vendas` (param `tipo`, chip "Tipo: …", título, card badge de tipo), `AnuncioVendaCard.tipo`,
  `/favoritos` (embed `embarcacao_tipo`).
- **Cadastro:** `AnuncioForm`/`actions`/`novo`/`editar` exigem **tipo** quando a embarcação não
  tem (grava `embarcacao_tipo_id`); selects carregam `embarcacao_tipo`.
- **Detalhe `/vendas/[id]`:** removido o badge de categoria (mostra só o tipo), para consistência.
  _(27/09/2026: a categoria de embarcação foi depois removida do produto e do banco — ver
  tabela `embarcacao_categoria` (removida).)_

### 29.5 Painel do gestor — módulo Vendas (`/painel/vendas`) — Fase 2

Estrutura em `src/app/painel/(gestao)/vendas/` (protegida pelo layout `(gestao)`):

| Arquivo | Papel |
| --- | --- |
| `page.tsx` | Grid: anúncios do gestor (embed `embarcacao` + imagens) + leads por anúncio via RPC `vendas_funil` (`supabaseAdmin`, `p_gestor` explícito — service role passa a guarda) |
| `_components/VendasGrid.tsx` | `'use client'` — busca (nome/fabricante), ordenação por coluna, paginação (10/pág, padrão dos grids); toggle Ativo/Pausado; modal de confirmação para encerramento (vendido/cancelado) |
| `_components/AnuncioForm.tsx` | Form compartilhado novo/editar (`modo`), card-resumo da embarcação, categoria condicional, histórico de preço na edição |
| `_components/embarcacao-option.ts` | `EmbarcacaoRow`/`toOption`/`EMBARCACAO_OPTION_SELECT` — shape do select de embarcação |
| `novo/page.tsx` | Elegíveis = embarcações **ativas** do gestor **sem anúncio vigente** (`status IN (ativo,pausado)`); estado vazio com CTAs |
| `[id]/editar/page.tsx` | Posse via `owner_id`; anúncio encerrado redireciona ao grid; carrega histórico (`anuncio_venda_preco` desc) |
| `actions.ts` | Server actions (abaixo) |

**Server actions** (`actions.ts`, padrão `checkRoleInDb(['gestor','admin'])` + posse via `supabaseAdmin`):

- `criarAnuncio(payload)` — valida campos (fabricante, anos 1900..ano+1, preço > 0); exige
  embarcação própria **e ativa**; sem categoria → exige `categoriaId` e grava na embarcação;
  INSERT do anúncio + primeiro registro em `anuncio_venda_preco`; `23505` (UNIQUE parcial) vira
  erro amigável "já possui anúncio vigente".
- `atualizarAnuncio(anuncioId, payload)` — embarcação vinculada não muda; anúncio encerrado não
  edita; se o preço mudou, INSERT no histórico (é o que alimenta o selo "Preço reduzido").
- `alterarStatusAnuncio(anuncioId, novoStatus)` — ativo ↔ pausado (toggle direto no grid);
  vendido/cancelado são terminais (modal de confirmação na UI; não há reabertura nem DELETE).

**Sidebar/Tutorial:** item `VENDAS` (ícone `Tag`, `data-tour="nav-vendas"`) entre ROTEIROS / PREÇOS e
CATÁLOGO; novo passo no tutorial guiado (§28 — a sequência passou de 12 para **13 passos**, com
o passo Vendas entre Roteiros e Catálogo; marcador `nav-vendas` adicionado à lista do §28.4).

Validação da fase: `tsc`, ESLint e `next build` (rotas `/painel/vendas`, `/novo`,
`/[id]/editar`). Validações relacionais entre anos (modelo × fabricação) ficaram para o
refinamento — o form/action valida apenas faixas.

### 29.6 Site — busca e resultados de Vendas (`/vendas`) — Fase 3

**Aba no toggle:** `SearchTypeToggle` ganhou `'venda'` (`SearchType = 'roteiro' | 'embarcacao' |
'venda'`, ícone `Tag`) — Hero e barras compactas.

**Pickers de venda** — `src/components/home/search/venda/` (mesmo padrão visual do
`TipoEmbarcacaoPicker`, opções carregadas no servidor):

| Componente | Valor | Observações |
| --- | --- | --- |
| `TipoVendaPicker` | `{ id, nome } \| null` | **Obrigatório** — buscar sem tipo abre o seletor em vez de navegar. Usa `embarcacao_tipo` (Lancha, Iate, Jet Ski…), **não** `embarcacao_categoria` (Passeio/Pesca/Luxo, orientada a passeio) — a venda é de embarcação |
| `LocalidadeVendaPicker` | `{ estadoId, estadoNome, uf, municipioId?, municipioNome? } \| null` | Dropdown em 2 etapas (estados → cidades do estado, com "Todo o estado" e contagens); cidade opcional |
| `AnoVendaPicker` | `{ min, max }` (strings) | Faixa de/até com rascunho local + "Aplicar"; normaliza faixa invertida |
| `ValorVendaPicker` | `{ min, max }` (strings) | Idem faixa/normalização |
| `labels.ts` | — | Helpers **puros** `anoVendaLabel()`/`valorVendaLabel()`/`valorCompacto()` ("R$ 450 mil", "R$ 1,2 mi") em módulo **neutro** (sem `'use client'`) — a página `/vendas` (Server Component) os chama no servidor; os pickers importam e re-exportam. Definir esses helpers no arquivo `'use client'` quebra em runtime ("Attempted to call … from the server but … is on the client"). |
| `build-url.ts` | — | `buildVendaSearchUrl(state)` → `/vendas?categoria=&estado=&cidade=&ano_min=&ano_max=&preco_min=&preco_max=` (compartilhado Hero/barra) |

**Fonte das opções** — `src/lib/vendas-filtros.ts` (`server-only`): `getFiltrosVenda()` retorna
`{ tipos, locais }` — tipos com anúncio **ativo** (embed `anuncio_venda → embarcacao →
embarcacao_tipo`, dedupe) e locais via RPC `vendas_locais`. **Decisão:** não foi criada a
rota `/api/vendas/locais` prevista no plano — as opções são passadas por props do Server
Component, como o `TipoEmbarcacaoPicker` já faz (não há autocomplete/fetch dinâmico que
justifique API).

**Integração:**
- `HeroSection` (novas props `categoriasVenda`/`locaisVenda`, injetadas por `src/app/page.tsx` via
  `getFiltrosVenda()`): na aba Vendas a barra troca os pickers (local/data/pessoas → categoria/
  localidade/ano/valor) e o submit navega para `/vendas`.
- `SearchBarCompact` (`/buscar`): selecionar a aba Vendas navega para `/vendas` (filtros de
  roteiro são descartados — domínios diferentes). No sentido inverso, `VendasSearchBar` navega
  para `/buscar` / `/buscar?tipo=embarcacao`.

**Página `/vendas`** (`src/app/vendas/page.tsx`, Server Component — mesmo esqueleto de `/buscar`):
- Query params: `categoria, estado, cidade, ano_min, ano_max, preco_min, preco_max, pagina`.
  Rótulos de chips/título resolvidos em memória a partir de `getFiltrosVenda()` (sem query extra).
- RPC `buscar_anuncios_venda` (ids + total, 24/página) → detalhes via select/embed preservando a
  ordem; **preço anterior** resolvido em lote: `anuncio_venda_preco` dos ids da página ordenado
  desc, tomando o 2º registro de cada anúncio.
- UI: barra compacta sticky (`VendasSearchBar`), chips removíveis por filtro, título contextual
  ("<Categoria> à venda em <Cidade, UF>"), grid 1→2→3→4, paginação server-side, estado vazio com
  "Limpar filtros".
- `_components/AnuncioVendaCard.tsx`: imagem principal, selo **"Preço reduzido ↓"** (só quando
  vigente < anterior; aumento nunca aparece), badge de categoria, nome, fabricante · ano
  modelo/fabricação, localidade, capacidade, comprimento, preço em destaque + anterior riscado.
  Link → `/vendas/[id]` (detalhe é a Fase 4; até lá o link resulta em 404). O coração de
  favoritar entra na Fase 4 junto com os eventos de lead.

### 29.7 Site — detalhe do anúncio (`/vendas/[id]`) — Fase 4

**Página** (`src/app/vendas/[id]/page.tsx`, Server Component):
- Carrega o anúncio com `status = 'ativo'` + embarcação embed; embarcação fora de `'ativo'` →
  `notFound()` (pausado/vendido/cancelado idem).
- **Contador:** chama `registrar_visualizacao_anuncio` a cada abertura (anônimo e logado).
- **Gate de login:** deslogado recebe o *teaser* — galeria (`GaleriaRoteiro` reutilizada), badges
  (selo de redução/categoria/tipo), nome, localidade e preço + CTA
  `/entrar?redirect_to=/vendas/[id]`. Nenhum dado sensível (vendedor, ficha completa) é enviado.
- **Logado:** registra `visualizou` (INSERT idempotente; `23505` ignorado; **dono não registra**),
  e renderiza ficha técnica (fabricante/anos do anúncio + specs da embarcação), "Sobre esta
  venda" (`descricao_venda`), descrição/comodidades da embarcação, mapa (`LocalizacaoMap`; só
  bairro/cidade no texto — logradouro não é exposto na venda), avaliações (`AvaliacoesSection`
  por `embarcacao_id`) e a sidebar.
- **Selo de redução:** últimos 2 registros de `anuncio_venda_preco`; reduzido = vigente <
  anterior; a data exibida é a do registro vigente.

**Sidebar** (`_components/VendaSidebar.tsx`, `'use client'`):
- Preço (com "De X por Y · reduzido em DD/MM"), card do vendedor com **nome mascarado no
  servidor** (`mascararNome`: "R***** G*****") — o nome completo/e-mail nunca vão pré-renderizados.
- **Revelar contato** → `revelarContatoVendedor` (abaixo); **Conversar com o vendedor** →
  `/vendas/[id]/chat`; **Favoritar/Compartilhar** no padrão §23.3 (ícones de marca inline).
- `ehDono`: dono vê "Este é o seu anúncio" + atalho ao painel; sem revelar/chat/favorito.

**Server actions** (`src/lib/vendas-actions.ts`):
- Helper `registrarInteracao` — INSERT idempotente em `anuncio_venda_interacao`; **ignora o
  dono** (gestor não é lead de si mesmo). Usada por todas as actions.
- `revelarContatoVendedor(anuncioId)` → valida sessão + anúncio visível; registra
  `revelou_contato`; retorna `{ nome, email, avatar_url }`. (Telefone: questão em aberto §9 do
  plano — `users` não tem o campo.)
- `registrarCompartilhamentoAnuncio(anuncioId)` → registra `compartilhou` (deslogado não pontua;
  o share em si roda no client).
- `alternarFavoritoAnuncio(anuncioId)` (**`favoritos-actions.ts`**) — mesma semântica das demais;
  ao favoritar registra `favoritou` (desfavoritar não remove o evento).

**Chat** (`/vendas/[id]/chat/page.tsx` — espelho de `/minhas-reservas/[id]/chat`):
- Gate de auth; anúncio visível; **dono → redirect ao anúncio** (a CHECK de `conversa` bloqueia
  self-chat); upsert da conversa gestor↔cliente (única por par, §21 — sem alteração no modelo);
  registra `conversou`; zera não lidas; `ChatBox` com `voltarHref` ao anúncio.
- `ChatBox` ganhou a prop opcional **`rascunhoInicial`** — em conversa vazia, o campo vem
  pré-preenchido: `Olá! Tenho interesse na "<nome>" anunciada por R$ X. Podemos conversar?`.
- O comprador reencontra a conversa pelo próprio anúncio; a página "Minhas conversas" segue como
  questão em aberto (§9 do plano).

**Card e favoritos:**
- `AnuncioVendaCard` ganhou o coração (toggle otimista; deslogado → `/entrar` com `fav_anuncio=<id>`
  no retorno e **auto-favorito pós-login**, padrão §23.5); `/vendas` resolve o `Set` de favoritos
  do usuário em lote.
- `/favoritos` ganhou a seção **"À venda"** (`AnuncioVendaCard` + `RemoverFavoritoButton` com novo
  prop `anuncioVendaId`); anúncios pausados/encerrados ou de embarcação inativa não aparecem;
  cabeçalhos de seção exibidos quando há mais de um tipo.

### 29.8 Painel — funil de vendas (`/painel/vendas/funil`) — Fase 5

**Página** (`funil/page.tsx`, Server Component, protegida pelo layout `(gestao)`):
- Carrega os anúncios do gestor (id, status, `visualizacoes`, preço, nome da embarcação) e os
  leads via RPC `vendas_funil` (`supabaseAdmin` com `p_gestor` explícito — service role passa a
  guarda anti-spoof). Aceita `?anuncio=<id>` como filtro inicial (é o link da ação "Funil" do
  grid).

**Board** (`funil/_components/FunilBoard.tsx`, `'use client'`):
- **Filtro por anúncio** (select; "Todos os anúncios" default) — todo o board e as métricas
  reagem em memória (dados já carregados; sem nova query).
- **Métricas:** Visualizações (soma do contador dos anúncios filtrados), Leads no funil,
  Em negociação (estágio 5) e conversão Visualização→conversa (%).
- **Kanban 5 colunas** (accent color por coluna): 1 Visitante (slate) · 2 Interessado (sky) ·
  3 Engajado (amber) · 4 Promotor (violet) · 5 Em negociação (emerald). O lead entra na coluna
  do `estagio` (evento mais quente, derivado na RPC — sem drag-and-drop nesta versão).
- **Card do lead:** avatar (ou inicial), nome, tempo relativo da última interação, nome do
  anúncio (no modo "Todos"), badges com ícone por evento (tooltip) e atalho de **chat** →
  `/painel/clientes/[user_id]/chat` (o lead é um cliente; a conversa é a mesma do §21).
- Estado vazio orientando como os leads surgem. Colunas com placeholder tracejado quando vazias.

**Entradas:**
- Grid `/painel/vendas`: ação **Funil** (ícone `Filter`) por linha — vigentes e **encerrados**
  (leads são preservados; anúncio encerrado tem só essa ação) — e botão "Funil de vendas" no
  header da página.
- Dashboard `/painel`: 5º card **"Anúncios de venda"** (nº ativos + "N leads no funil", dot verde
  quando há leads) → `/painel/vendas/funil`; grid de stats passou de `xl:grid-cols-4` para
  `xl:grid-cols-5`; consultas do dashboard ganharam `anuncio_venda` + `vendas_funil` no
  `Promise.all`.

**Refinamentos futuros (fora desta versão):** realtime no board (padrão do sino §21.4b),
drag-and-drop/movimentação manual de estágio, notificação de novos leads no sino.

### 29.9 "Minhas conversas" — hub de chat do cliente (correção pós-Fase 4)

Migration `20260715_chat_conversas_cliente.sql`. **Problema:** a conversa gestor↔cliente é única
por par (§21); o comprador que conversava sobre uma **venda sem ter reserva** não tinha por onde
reabrir a conversa — o único acesso do cliente ao chat era `/minhas-reservas/[id]/chat` (indexado
por reserva). O badge de não lidas aparecia, mas sem destino para a conversa de venda.

**RPC** `chat_conversas_cliente(p_cliente DEFAULT auth.uid())` → `(conversa_id, gestor_id,
gestor_nome, gestor_avatar, ultima_mensagem, ultima_em, nao_lidas)` — espelho do lado cliente de
`chat_conversas_nao_lidas` (§21.4b), mas lista **todas** as conversas do cliente **com pelo menos
uma mensagem** (não só as com não lidas). `security definer` (RLS de `users` esconde nome/avatar
do gestor) + guarda `p_cliente = auth.uid() OR auth.uid() IS NULL`.

**Páginas:**
- `/minhas-conversas` (`page.tsx`, Server Component): lista via RPC (`supabaseAdmin`,
  `p_cliente` explícito) com avatar/nome do gestor, preview da última mensagem, tempo relativo e
  badge de não lidas; item → `/minhas-conversas/[conversa_id]/chat`. Estado vazio com CTA.
- `/minhas-conversas/[id]/chat` (`[id]/chat/page.tsx`): chat indexado pela **própria conversa**
  (não por reserva/anúncio) — cobre qualquer conversa gestor↔cliente, inclusive venda. Autoriza
  por `conversa.cliente_id = user.id`, zera não lidas, `ChatBox` com `voltarHref="/minhas-conversas"`.

**Menu:** novo item **"Minhas conversas"** (ícone `MessageCircle`) no `UserMenu` (dropdown) e no
menu mobile do `Header`, acima de "Minhas reservas". O **badge de não lidas do cliente
(`chat_total_nao_lidas_cliente`, ao vivo) migrou para este item** — é agora o hub canônico de
chat; "Minhas reservas" deixou de exibir o badge (evita duplicidade). O acesso contextual por
reserva (`/minhas-reservas/[id]/chat`) e por anúncio (`/vendas/[id]/chat`) permanece.

> Resolve a questão em aberto §9 do plano ("onde o cliente reencontra a conversa de venda").

## 30. Paradas do itinerário do roteiro

Permite ao gestor cadastrar quantos pontos intermediários quiser entre a partida (`origem`) e a
chegada (`destino`) de um roteiro — zero, uma ou várias paradas — em vez de o roteiro ter apenas
os dois pontos fixos de antes.

### 30.1 Modelo de dados

Migration `20260812_roteiro_paradas.sql`. As colunas `roteiro.origem` e `roteiro.destino`
(partida/chegada) são **mantidas como estão** — a novidade é a tabela abaixo, que guarda os
pontos **entre** elas, em ordem:

```sql
CREATE TABLE public.roteiro_parada (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  roteiro_id  uuid        NOT NULL REFERENCES public.roteiro(id) ON DELETE CASCADE,
  ordem       integer     NOT NULL,
  nome        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (roteiro_id, ordem)
);
```

`ordem` é 0-based, atribuída pela posição no array ao salvar (sem gaps). RLS espelha
`roteiro_disponibilidade_bloqueio` (§15-A): `service_role_all`, `public_read` (necessário para a
página pública `/roteiros/[id]`), `owner_insert`/`owner_delete` restritos ao dono do roteiro via
`EXISTS (... roteiro.owner_id = auth.uid())`. Sem policy de `UPDATE`: a action sempre
**substitui** o conjunto inteiro (delete + insert), como já é feito para bloqueios de
disponibilidade e para os itens de catálogo do roteiro.

### 30.2 Actions

`salvarParadasRoteiro(roteiroId, paradas: string[])`, em duas cópias que seguem o mesmo padrão
já usado por `salvarBloqueiosRoteiro`/`atualizarCatalogoRoteiro`:

- `src/app/painel/(gestao)/roteiros/novo/actions.ts` — checa apenas usuário autenticado (roteiro
  acabou de ser criado pelo próprio fluxo).
- `src/app/painel/(gestao)/roteiros/[id]/editar/actions.ts` — via `getAuthorizedUser(roteiroId)`
  (gestor dono ou admin).

Comportamento: apaga todas as paradas existentes do roteiro e insere as recebidas, atribuindo
`ordem` pela posição no array (nomes em branco são descartados). Lista vazia → roteiro fica sem
paradas (apenas partida/chegada, como antes).

### 30.3 Formulário (cadastro e edição)

`NovoRoteiroForm.tsx` e `EditarRoteiroForm.tsx` (compartilhado entre `/painel/roteiros` e
`/administrator/roteiros`), na seção **Informações gerais**, substituíram os dois campos soltos
"Local de partida (origem)" / "Local de chegada (destino)" por um único bloco **"Itinerário"**
(`md:col-span-2`) que apresenta partida, paradas e chegada como **uma linha do tempo contínua**
— mesma linguagem visual da timeline pública (§30.4), para deixar visualmente óbvio que os três
fazem parte de um único itinerário e a ordem em que aparecem é a ordem em que serão exibidos:

- Container `relative pl-6` com uma linha vertical de gradiente (`from-[#0B3D91] via-sky-300
  to-cyan-400`) atravessando todos os pontos; cada ponto é um círculo (`absolute -left-6`)
  colorido por papel — partida em navy (`#0B3D91`), paradas em `sky-400`, "adicionar parada" com
  contorno tracejado (indica que ainda não é um ponto salvo), chegada em `cyan-400`.
- Ordem fixa de cima para baixo: **Partida** (input ligado a `form.origem`) → **Parada 1..N**
  (uma linha por parada, com posição no rótulo) → **Adicionar parada** (campo + botão, também
  aceita Enter) → **Chegada** (input ligado a `form.destino`).
  Rótulos exibidos (25/10/2026): **"Embarque (saída)"** no ponto de `form.origem` e
  **"Desembarque (chegada)"** no de `form.destino` (antes "Partida (saída)" / "Chegada (destino)");
  colunas `origem`/`destino` inalteradas.
- Estado local `paradas: { localId: string; nome: string }[]` (edição parte de `paradasIniciais:
  string[]`, carregado via `roteiro_parada` ordenado por `ordem`).
- Cada parada tem botões para mover para cima/baixo (reordenar) e remover (`Trash2`) — mesmo
  padrão visual da lista de "Regras de preço" já existente no form.
- No submit, após criar/atualizar o roteiro, chama `salvarParadasRoteiro(roteiroId, nomes)` com
  os nomes na ordem exibida.

### 30.4 Exibição pública — `/roteiros/[id]`

A query da página passou a buscar `roteiro_parada ( nome )` ordenado por `ordem`
(`.order('ordem', { referencedTable: 'roteiro_parada' })`). A seção **"Itinerário"** (timeline
vertical com gradiente) passou a renderizar, entre "Embarque" (`origem`) e "Desembarque" (`destino`)
— rótulos "Saída"/"Chegada" até 25/10/2026 —,
um ponto por parada cadastrada, rotulado "Parada 1", "Parada 2", etc. A seção só aparece quando
há origem, destino **ou** ao menos uma parada (antes só considerava origem/destino).

### 30.5 Navegação por âncoras (cadastro e edição)

`NovoRoteiroForm.tsx` e `EditarRoteiroForm.tsx` ganharam uma barra de atalhos fixa (`sticky
top-4 z-10`, acima da primeira seção), no mesmo padrão de `/minha-conta`
(`MinhaContaForm.tsx`), com um botão por seção do formulário, na ordem em que aparecem:

**Informações gerais · Preço · Disponibilidade · Catálogo · Localização · Imagens**

- Cada `SectionCard` recebeu um `id` (`informacoes-gerais`, `preco`, `disponibilidade`,
  `catalogo`, `localizacao`, `imagens`) e a classe `scroll-mt-24`, para que o clique no atalho
  role a página até o topo da seção sem escondê-la atrás da barra.
- Clique no atalho chama `scrollIntoView({ behavior: 'smooth', block: 'start' })`.
- Um `IntersectionObserver` (`rootMargin: '-96px 0px -55% 0px'`) faz o scroll-spy: destaca
  (`aria-current`, fundo `#0B2447`) o atalho da seção atualmente visível enquanto o gestor rola a
  página, mesma lógica usada em `MinhaContaForm.tsx`.
- Só altera a navegação/UX do formulário — não muda campos, validações nem os payloads enviados
  às actions.

## 31. Filtro de comodidades — busca de embarcações (`/buscar?tipo=embarcacao`)

Permite ao cliente filtrar embarcações pelas comodidades desejadas (Ar-Condicionado, Churrasqueira,
Wi-Fi, etc. — catálogo de 25 itens em `comodidade`, §17). Só existe na aba **Embarcações** de
`/buscar`: comodidade é atributo da embarcação, não do roteiro, então `buscar_roteiros` não foi
alterada.

### 31.1 RPC `buscar_embarcacoes` — novo parâmetro

Migration `20260812b_buscar_embarcacoes_comodidades.sql` (DROP + CREATE, mesmo motivo de sempre:
mudança na lista de parâmetros). Novo parâmetro `p_comodidade_ids uuid[] DEFAULT NULL`:

```sql
AND (
  p_comodidade_ids IS NULL
  OR NOT EXISTS (
    SELECT 1 FROM unnest(p_comodidade_ids) AS req(comodidade_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.embarcacao_comodidades ec
      WHERE ec.embarcacao_id = e.id AND ec.comodidade_id = req.comodidade_id
    )
  )
)
```

Semântica **E** (não OU): a embarcação precisa ter **todas** as comodidades selecionadas, não
apenas uma — é o comportamento esperado de um filtro de múltiplos atributos (mesmo padrão de
marketplaces como Airbnb). Array vazio no front nunca é enviado — vira `null` (sem filtro).

### 31.2 Contrato de URL e dados

- `src/app/buscar/_lib/filtros.ts`: novo campo `comodidades?: string` em `BuscaSearchParams`
  (ids separados por vírgula, ex: `?comodidades=uuid1,uuid2`) + `parseComodidadeIds()`.
- `src/lib/comodidades.ts` (novo, `server-only`): `getTodasComodidades()` — todas as comodidades
  cadastradas, ordenadas por nome (sem restringir a "só as que têm embarcação ativa vinculada";
  mesma filosofia das faixas de preço/duração, que também não pré-filtram os próprios limites).
- `src/app/buscar/page.tsx`: busca `comodidades` via `getTodasComodidades()` **apenas** quando
  `modoListaEmbarcacoes` é true; passa `p_comodidade_ids` à RPC; chip removível "Comodidades: N"
  na barra de filtros ativos; entra em `filtrosPreservados` do `SearchBarCompact` (mantém o
  filtro ao trocar local/data/pessoas); estado vazio ganha o botão "Limpar filtros" (rótulo
  genérico quando há comodidades selecionadas, e não só "Limpar preço e duração").

### 31.3 Componente `ComodidadesFiltro.tsx`

Botão-pílula própria (rótulo "Comodidades", badge com a contagem quando há seleção), ao lado do
`FiltrosAvancados` (preço/duração) — mesmo padrão visual (`border-[#0B2447]` quando ativo/aberto),
mas dropdown **independente**: até 25 itens é considerado uma lista extensa demais para caber no
popover de preço/duração sem prejudicar a UX dos dois.

- **Estado local (rascunho)**: reinicia a partir da URL sempre que o popover abre — mesmo
  contrato do `FiltrosAvancados` (evita que um chip removido "reapareça" ao reabrir o popover).
- **Busca embutida**: campo de texto no topo do painel filtra a lista em tempo real (sem acento —
  normaliza via `NFD`), essencial para navegar 25 opções rápido, principalmente no mobile.
- **Lista em grid 2 colunas** (`sm:grid-cols-2`), dentro de um container com `max-h-56
  overflow-y-auto` — a lista rola internamente em vez de esticar o popover indefinidamente.
  Cada opção é um `<label>` nativo (`<input type="checkbox" className="sr-only">` + caixa
  customizada), com `title` no `<label>` para o nome completo no hover quando truncado.
- **Posicionamento responsivo do painel** — bug real encontrado e corrigido: como este botão não
  é o primeiro da linha de filtros (vem depois do "Filtros"), ancorar o painel com `left-0`
  relativo ao próprio botão (como o `FiltrosAvancados` faz, seguro por ser sempre o 1º botão)
  cortava o painel fora da tela no mobile. Fix: `left-1/2 -translate-x-1/2` (centralizado sob o
  botão) + `w-80` no mobile; `sm:left-0 sm:translate-x-0` + `sm:w-96` no desktop (restaura o
  ancoramento à esquerda, com espaço de sobra em telas largas). `max-w-[calc(100vw-2rem)]`
  como rede de segurança em qualquer tamanho de tela.
- Ações **Limpar** / **Aplicar** (rótulo mostra a contagem do rascunho) — mesmo rodapé do
  `FiltrosAvancados`.

## 32. Equipe (funcionários da embarcação) — `/painel/equipe`

Cadastro, no painel do gestor, das pessoas que ajudam a cuidar das embarcações. Serve a dois
propósitos: (1) organizar a equipe do gestor; (2) na **confirmação de uma reserva**, indicar
ao cliente quem vai atendê-lo no passeio (nome, foto e telefone) — dado exibido em
`/minhas-reservas`. Semente para o relatório futuro de atendimentos por membro/mês.

### 32.1 Modelo de dados — migration `20260830_equipe.sql`

**`equipe_membro`** — a pessoa (pertence a um gestor):

| coluna | tipo | notas |
|---|---|---|
| `id` | uuid PK | |
| `owner_id` | uuid NOT NULL → `users(id)` ON DELETE CASCADE | gestor dono do cadastro |
| `user_id` | uuid NULL → `users(id)` ON DELETE SET NULL | vínculo opcional com uma conta da plataforma. Com `acesso_painel` + `acesso_aceito_em`, dá acesso ao **painel da equipe** (§122); sem isso é só identidade. Nunca dá o papel `gestor` |
| `is_gestor` | boolean NOT NULL DEFAULT false | linha que representa o **próprio gestor** como atendente ("Você (gestor)") |
| `nome_completo` | text NOT NULL | |
| `cpf` | text NULL | obrigatório no formulário de membro; NULL na linha do gestor (herda de `users.cpf_cnpj`) |
| `email` | text NULL | opcional |
| `telefone` | text NULL | só dígitos; obrigatório no formulário de membro |
| `foto_url` | text NULL | URL pública no R2 |
| `ativo` | boolean NOT NULL DEFAULT true | desativar preserva histórico |
| `created_at` / `updated_at` | timestamptz | trigger `update_equipe_membro_updated_at` |

Índices: `equipe_membro_owner_idx`, `equipe_membro_user_idx`; únicos parciais
`equipe_membro_owner_cpf_uniq (owner_id, cpf) WHERE cpf IS NOT NULL` e
`equipe_membro_owner_gestor_uniq (owner_id) WHERE is_gestor` (uma linha do gestor por gestor).

**`equipe_membro_embarcacao`** — vínculo N:N membro ↔ embarcação
(`equipe_membro_id`, `embarcacao_id`, `UNIQUE(equipe_membro_id, embarcacao_id)`, ambos ON DELETE
CASCADE). O membro é indicado como atendente nas embarcações vinculadas.

**`reserva_atendente`** — quem atende a reserva
(`reserva_id`, `equipe_membro_id`, `UNIQUE(reserva_id, equipe_membro_id)`, ambos ON DELETE
CASCADE). FK único para `equipe_membro` — a opção "Você (gestor)" também é uma linha de
`equipe_membro` (`is_gestor = true`), então o relatório futuro fica uniforme
(`GROUP BY equipe_membro_id`). Índices `reserva_atendente_reserva_idx`,
`reserva_atendente_membro_idx`.

**RLS** (backend usa `supabaseAdmin`; policies são a rede de segurança):
- `equipe_membro`: `service_role_all`; gestor faz SELECT/INSERT/UPDATE/DELETE onde
  `owner_id = auth.uid()` (DELETE só com `is_gestor = false`); **cliente** faz SELECT de um membro
  quando ele está indicado numa reserva sua (`reserva_atendente ⨝ reserva` com
  `cliente_id = auth.uid()`).
- `equipe_membro_embarcacao`: `service_role_all`; gestor `FOR ALL` via EXISTS em `equipe_membro`
  do `owner_id`.
- `reserva_atendente`: `service_role_all`; gestor (dono da reserva) `FOR ALL`; cliente (dono da
  reserva) só SELECT.

### 32.2 Foto no Cloudflare R2

- `buildEquipeKey(gestorId, membroId, filename)` em `src/lib/r2.ts` →
  `equipe/{gestorId}/{membroId}/{filename}` (pasta `equipe` + pasta com o id do gestor).
- Rota `POST /api/painel/equipe/upload` (`src/app/api/painel/equipe/upload/route.ts`): valida
  sessão + role `gestor|admin`, confere `equipe_membro.owner_id = user.id`, aplica
  `MAX_IMAGE_SIZE_BYTES` e tipos `image/jpeg|png|webp`, faz `PutObjectCommand` e devolve
  `{ publicUrl, key }`. Fluxo: cria a linha do membro → upload com `membroId` → `salvarFotoMembro`.
- Troca/remoção de foto e exclusão do membro removem o objeto anterior via
  `deleteFromR2(buildKeyFromUrl(foto_url))`.

### 32.3 Helpers — `src/lib/equipe.ts` (+ tipos em `src/lib/equipe-types.ts`)

- `ensureGestorEquipeMembro(ownerId)` → garante a linha `is_gestor = true` (idempotente) e
  devolve o id. Chamada no 1º acesso a `/painel/equipe` e antes de montar a confirmação.
- `resolveEmbarcacaoIdDaReserva(r)` → embarcação vigente: `reserva.embarcacao_id` (tipo
  `embarcacao`) ou `roteiro.embarcacao_id ?? reserva.embarcacao_id` (tipo `roteiro`).
- `getAtendenteOptions(ownerId, embarcacaoId)` → "Você (gestor)" + membros **ativos** vinculados
  à embarcação (gestor primeiro).
- `getAtendentesDaReserva(reservaId)` → atendentes já indicados (para painel e cliente).

### 32.4 Telas do painel

- `/painel/equipe` (`page.tsx`): header + formulário "Novo membro" (`NovoMembroForm` →
  `MembroForm`) + `EquipeGrid` (cards com foto, CPF/telefone mascarados, badges das embarcações,
  badge "conta vinculada", total de atendimentos, ações editar / ativar-desativar / excluir).
  Exige ≥ 1 embarcação cadastrada.
- `/painel/equipe/[id]/editar` (`page.tsx` + `MembroForm` em modo edição): mesmos campos, troca de
  foto, re-vínculo de embarcações, vínculo/desvínculo de conta. A linha `is_gestor` redireciona
  para `/painel/equipe` (não editável).
- **Actions** (`equipe/actions.ts`): `criarMembro`, `atualizarMembro`, `salvarFotoMembro`,
  `removerFotoMembro`, `alternarAtivoMembro`, `excluirMembro` (bloqueada se houver
  `reserva_atendente` — só desativar), `buscarUsuarioParaVincular(termo)` (nome/e-mail/CPF, ≥ 3
  chars). Validação: `isValidCPF`, telefone 10–11 dígitos, e-mail opcional, embarcações do próprio
  gestor. CPF duplicado → erro amigável (23505).
- **Habilitação no formulário (01/11/2026, §95.10):** `MembroForm` tem a seção `DocumentoEmbutido`
  (CHA/CIR; selo "Opcional" para Auxiliar, senão "Recomendado") + prop `habilitacaoAtual` (a edição carrega
  `habilitacaoDoMembro`). A leitura completa nome/CPF vazios (`completarComHabilitacao`, updates funcionais)
  e há aviso quando nome (`similaridadeNomes < SIMILARIDADE_SUGESTAO`) ou CPF divergem. Ao salvar: confere
  (`erroDosRascunhos`) → sobe o arquivo (`enviarArquivosDosRascunhos`) → `criarMembro`/`atualizarMembro` →
  `registrarRascunhos(…, { membroId })`. Falha só no documento: cadastro novo segue para a edição do membro;
  edição mantém o rascunho para nova tentativa.
- `/painel/equipe` mostra o cartão **"Você (gestor) também conduz?"** (`CartaoGestorCondutor`, com ≥ 1
  embarcação): habilitação do gestor (`habilitacaoDoGestor`) com selo e prazo → "Ver em Documentos" /
  "Renovar habilitação", ou "Enviar minha habilitação" → `/painel/documentos/novo?escopo=condutor&tipo=cha&membro=<ficha>`.

### 32.5 Confirmação da reserva — indicação de atendente(s)

`agendamentos/actions.ts` (núcleo em `src/lib/resposta-reserva.ts` desde §122, compartilhado com a equipe):
- `confirmarReserva(reservaId, observacao?, atendenteIds?)` — **atendentes obrigatórios** (≥ 1).
  `definirAtendentesInterno` valida cada id contra `getAtendenteOptions` da embarcação da reserva
  e regrava `reserva_atendente` (delete + insert) na mesma operação do update de status. Mantém a
  checagem de conflito de datas.
- `definirAtendentes(reservaId, atendenteIds)` — ajusta os atendentes de uma reserva já
  `confirmada`/`concluida` sem mexer no status.

`agendamentos/[id]/page.tsx`: carrega `getAtendenteOptions` + `getAtendentesDaReserva`, passa para
`ReservaAcoes`; inclui a lista no texto do evento do Google Calendar. `ReservaAcoes` mostra
checkboxes (pré-seleção: membros vinculados; se nenhum, "Você (gestor)") no fluxo de confirmar e um
painel "Equipe que vai atender" com edição quando a reserva já está confirmada/concluída.

### 32.6 Exibição para o cliente

`/minhas-reservas`: `select` inclui
`reserva_atendente ( equipe_membro:equipe_membro_id ( nome_completo, foto_url, telefone, is_gestor ) )`.
Bloco "Quem vai te atender" (foto, nome ou "Gestor da embarcação", telefone mascarado) renderizado
só quando `status ∈ {confirmada, concluida}` e há atendentes.

### 32.6-B Função e cadastro automático (28/10/2026)

- `equipe_membro.funcao text NULL CHECK (funcao IN ('marinheiro','capitao','auxiliar'))` (migration
  `20261028_documentos.sql`). `MembroForm` tem o select "Função" (opcional); `criarMembro`/`atualizarMembro`
  validam e gravam (`MembroFormPayload.funcao: EquipeFuncao | ''`).
- Membro criado pela habilitação (§95.5) nasce com `telefone = NULL` (e `cpf` NULL se não lido). `EquipeGrid`
  mostra a função e o selo "Cadastro incompleto — falta …" (link para editar); a edição mostra o aviso.
  `validarCampos` continua exigindo CPF e telefone ao salvar pela tela da Equipe.
- `excluirMembro` apaga do bucket privado os arquivos das habilitações do membro antes do DELETE (cascade).

### 32.7 Futuro (to-do)

Relatório a nível de gestor: nº de atendimentos por membro em um mês —
`reserva_atendente ⨝ reserva` com `owner_id`, `status ∈ {confirmada, concluida}` e
`data_reserva` no período, `GROUP BY equipe_membro_id` (inclui "Você (gestor)"). Índice
`reserva_atendente_membro_idx` já preparado.

## 33. Modelos de cobrança do roteiro — Roteiro / Por Diária / Por Pessoa

> ⛔ **Por Pessoa removido em 12/10/2026 (§43).** Só Roteiro e Por Diária estão ativos; as
> menções a Por Pessoa/capacidade compartilhada nesta seção são históricas.

Até aqui um roteiro só tinha um jeito de cobrar: **preço base** (R$/dia, + `roteiro_preco_regra`)
com data única e capacidade exclusiva (1 reserva confirmada bloqueia o dia inteiro, na embarcação
inteira). Esta seção acrescenta dois modelos novos, que o gestor ativa **independentemente** por
roteiro — um roteiro pode oferecer os 3 ao mesmo tempo, e o cliente escolhe entre os que estiverem
disponíveis ao reservar. Migration: `supabase/migrations/20260907_roteiro_modelos_cobranca.sql`.

### 33.1 Os 3 modelos

1. **Roteiro (diária única)** — já existia, sem mudança de comportamento: `roteiro.preco_base` +
   `roteiro_preco_regra` (dia da semana/período anual/data fixa — cadastrados mas ainda **não**
   resolvidos na exibição/cobrança, ver nota no fim de 33.5), 1 data, capacidade exclusiva.
2. **Por Diária** — passeio de vários dias (ex.: saída com pernoite no destino). Cliente escolhe
   a data de **check-in** e a **quantidade de diárias**; check-out = check-in + diárias − 1.
   Sempre exclusivo: trava a embarcação no intervalo inteiro, igual ao modelo Roteiro só que
   abrangendo várias datas seguidas.
3. **Por Pessoa** — bilheteria: valor fixo por pessoa. A capacidade é controlada por
   `roteiro.preco_pessoa_modo_capacidade`:
   - `exclusivo` (padrão) — uma reserva usa o roteiro inteiro na data, só muda a forma de cobrar.
   - `compartilhado` — várias reservas de clientes diferentes dividem a mesma data até atingir
     `preco_pessoa_capacidade_maxima` (obrigatória quando o modelo está ativo); `preco_pessoa_capacidade_minima`
     é o grupo mínimo por reserva (opcional).

### 33.2 Modelo de dados

`roteiro` ganhou `preco_diaria_ativo/valor/minimo` e `preco_pessoa_ativo/valor/capacidade_minima/capacidade_maxima/modo_capacidade`
(o modelo Roteiro não tem flag própria — permanece implicitamente ativo quando há preço/regra,
como antes). `reserva` ganhou `modalidade_preco` (enum `reserva_modalidade_preco`:
`roteiro`|`diaria`|`pessoa`), `quantidade_diarias` e `data_fim_reserva` (checkout; só preenchidos
no modo diária). `reserva.preco_base` passa a significar **valor unitário do modelo usado** (dia,
diária ou pessoa) — o subtotal é `preco_base × multiplicador + total_adicionais`, onde o
multiplicador é `quantidade_diarias` (diária), `quantidade_pessoas` (pessoa) ou `1` (roteiro).
Reserva direta de embarcação (`tipo='embarcacao'`, sem roteiro) fica de fora — sempre
`modalidade_preco='roteiro'`, só `embarcacao.preco_base`.

### 33.3 Painel — cadastro e edição (`NovoRoteiroForm.tsx` / `EditarRoteiroForm.tsx`)

Dentro da `SectionCard id="preco"`, antes do bloco "Preço base", um seletor **"Modelo de
cobrança"**: card fixo "Roteiro (diária única)" (sempre disponível) + dois cards clicáveis
("Por Diária", "Por Pessoa") que revelam os campos do modelo ao ativar. Por Pessoa inclui os dois
botões "Exclusivo"/"Compartilhado" para `preco_pessoa_modo_capacidade`. Validado em
`criarRoteiro`/`atualizarRoteiro` (`novo/actions.ts`, `[id]/editar/actions.ts`): modelo ativo exige
valor preenchido; Por Pessoa ativo exige capacidade máxima.

### 33.4 Disponibilidade e capacidade — `src/lib/reservas.ts`

`getDisponibilidadeRoteiro({ roteiroId, embarcacaoId, pessoaModoCapacidade })` substitui a antiga
`getDatasReservadasRoteiro`: busca as reservas **confirmadas** do roteiro OU da embarcação
vinculada (mesmo critério de sempre — recurso físico compartilhado entre roteiros), expande cada
uma pelo intervalo real (`data_reserva` → `data_fim_reserva ?? data_reserva`, via `expandirIntervalo`)
e separa em:
- `datasExclusivasOcupadas: string[]` — Roteiro, Diária, Pessoa-exclusivo, ou qualquer reserva de
  OUTRO roteiro que compartilhe a embarcação.
- `vagasPessoaOcupadas: Record<string, number>` — soma de `quantidade_pessoas` das reservas Por
  Pessoa **deste** roteiro, só quando ele está em modo compartilhado.

`haConflitoReservaRoteiro(...)` (usado ao confirmar uma solicitação pendente no painel) aplica a
mesma lógica para checar se UMA reserva específica conflita com o que já está confirmado — no modo
compartilhado, só conflita se ultrapassar a capacidade máxima somada. `somarDiasISO`/`expandirIntervalo`
são os helpers de data (UTC-noon, sem depender de fuso) reaproveitados também em `reservas/novo/actions.ts`.

### 33.5 Cliente — `/roteiros/[id]` + `BookingCard.tsx`

A página busca `getDisponibilidadeRoteiro` (com `pessoaModoCapacidade` do roteiro) e mescla
`datasExclusivasOcupadas` aos bloqueios manuais antes de passar como `datasBloqueadas` ao
`BookingCard`, que também recebe `vagasPessoaOcupadas` e a config dos 3 modelos.

`BookingCard` mostra uma aba por modelo ativo (nenhuma aba quando só há 1 modelo disponível).
Cada aba reaproveita `DatePicker`/`GuestPicker` (generalizado com `label`/`min`/`max`/`singular`/`plural`
para servir tanto "Pessoas" quanto "Diárias"): Roteiro é o fluxo de sempre; Diária soma um stepper
de diárias (mínimo = `preco_diaria_minimo`) e mostra o check-out calculado; Pessoa desabilita datas
esgotadas (`vagasRestantes = capacidade_maxima − ocupadas`, só quando compartilhado) e limita o
`GuestPicker` a essas vagas. "Solicitar Reserva" acrescenta `modalidade` (+ `diarias` quando
aplicável) na querystring para `/reservas/novo`.

> **Achado desta fase, corrigido em §36:** `roteiro_preco_regra` (dia da semana/período anual/data
> fixa do modelo Roteiro) era cadastrado no painel mas nunca lido para resolver o preço
> exibido/cobrado — tanto aqui quanto em `reservas/novo` usava-se `preco_base` puro, e
> `get_preco_roteiro(roteiro_id, data)` (criada nesta seção) ficou órfã. A §36 liga essa função ao
> detalhe e ao checkout e introduz `roteiro.preco_minimo` para o "A partir de R$ X" dos cards.

### 33.6 `/reservas/novo` — confirmação e criação

`page.tsx` lê `modalidade`/`diarias` da query, valida contra os modelos realmente ativos do
roteiro (cai para `'roteiro'` se inválido/indisponível — parâmetro de URL não é fonte confiável) e
resolve `precoUnitario`/`multiplicador`/`rotuloLinha` para a prévia; mostra "Período" (check-in →
check-out) em vez de "Data" no modo diária.

`actions.ts`: `resolverAlvo` passou a receber `modalidade`/`diarias`/`pessoas`, valida o modelo
contra os `*_ativo` do roteiro, resolve `precoUnitario`/`multiplicador` e devolve também
`precoDiariaMinimo`/`pessoaCapacidadeMinima`/`pessoaCapacidadeMaxima`/`pessoaModoCapacidade` para
validação. `criarReserva`: valida diárias mínimas / grupo mínimo, calcula `dataFim` (diária),
checa disponibilidade via `getDisponibilidadeRoteiro` (intervalo inteiro no modo diária; capacidade
somada no modo pessoa compartilhado) e grava `modalidade_preco`/`quantidade_diarias`/`data_fim_reserva`.
`subtotal`/`taxa_servico`/cupom seguem a mesma fórmula de sempre, só trocando o preço fixo por
`precoUnitario × multiplicador`. `validarCupom` (pré-visualização do cupom) segue a mesma resolução.
`ConfirmarReserva.tsx` troca a prop única `preco` por `precoUnitario`/`multiplicador`/`rotuloLinha`
e repassa `modalidade`/`diarias` às duas actions.

### 33.7 Painel — exibição da modalidade nas reservas

`agendamentos/actions.ts` e `agendamentos/[id]/page.tsx` usam `haConflitoReservaRoteiro` no lugar
do antigo bloqueio por data única. `agendamentos/[id]/page.tsx` mostra um badge do modelo
("Roteiro (diária única)"/"Por Diária"/"Por Pessoa") junto ao tipo da reserva, o período
check-in→check-out quando é diária, e a linha de valor detalha `unitário × quantidade`
("Diária (R$ 500 × 3)"/"Pessoa (R$ 80 × 8)"). `PendentesList.tsx` (sidebar de pendentes) mostra uma
etiqueta curta "Diária"/"Pessoa" ao lado do nome do item (nada para o modelo Roteiro, que é o
padrão).

### 33.8 Cards de listagem — "a partir de"

`RoteiroCard.tsx` (`precoExibicaoRoteiro`): quando o roteiro não tem `preco_base`, cai para o
menor valor entre Por Diária/Por Pessoa ativos, com rótulo **"a partir de"** (é um valor unitário,
não o total do dia) e a unidade correspondente (`/diária`, `/pessoa`). Os novos campos são
opcionais no tipo `RoteiroCardData` — cartões que ainda não os buscam continuam mostrando "Consulte
o preço" sem quebrar. Aplicado em `favoritos/page.tsx` e `embarcacoes/[id]/roteiros/page.tsx`
(queries diretas em `roteiro`). **Não aplicado** à busca principal (`/buscar`) nem aos destaques da
home (`src/lib/roteiros-top.ts`) — a query de detalhe do card em `/buscar`
(`ROTEIRO_SELECT`, `src/app/buscar/page.tsx`) ainda não busca os campos de Diária/Pessoa, então o
card lá continua mostrando só o preço do modelo Roteiro ou "Consulte o preço"; estender isso
(e os destaques da home) fica para uma fase futura. O filtro por modelo de cobrança do §33.9,
porém, já funciona em `/buscar` independente disso — ele decide QUAIS roteiros aparecem, não como
o preço é rotulado no card.

### 33.9 Filtro "Modelo de cobrança" — busca de roteiros (`/buscar`)

Migration `20260907b_buscar_roteiros_modelo_preco.sql`: `buscar_roteiros` ganhou
`p_modelos_preco text[] DEFAULT NULL` — array com qualquer combinação de `'roteiro'` | `'diaria'` |
`'pessoa'`. `NULL`/vazio = sem filtro (comportamento anterior). Com valores, um roteiro entra no
resultado se tiver **pelo menos um** dos modelos selecionados ativo (`preco_base IS NOT NULL` /
`preco_diaria_ativo` / `preco_pessoa_ativo` — OR entre os valores escolhidos, mesmo espírito do
filtro de comodidades). Só existe em `buscar_roteiros` — `buscar_embarcacoes` não ganhou esse
parâmetro (reserva direta de embarcação não tem esses submodelos, fora de escopo, ver §33).

Contrato de URL: `src/app/buscar/_lib/filtros.ts` — `BuscaSearchParams.modelo_preco` (valores
separados por vírgula, ex. `?modelo_preco=diaria,pessoa`), `MODELOS_PRECO` (rótulos: "Passeios
(Roteiro)", "Por Diária", "Por Pessoa"), `parseModelosPreco()` (filtra só valores válidos) e
`contarFiltrosAvancados()` atualizado para contar esse filtro.

UI: dentro do dropdown **"Filtros"** já existente (`FiltrosAvancados.tsx`), nova seção "Modelo de
cobrança" com um botão-pill por modelo (multi-seleção independente, mesmo estilo visual dos presets
de duração) — só renderizada na aba Roteiros (`!abaEmbarcacao`, calculado de `params.tipo`/
`params.tipo_embarcacao` como no resto da página). `buscar/page.tsx` passa
`p_modelos_preco` na chamada da RPC, adiciona o chip "Cobrança: ..." (removível), inclui
`modelo_preco` no reset "Limpar filtros" do estado vazio e em `filtrosPreservados` repassado ao
`SearchBarCompact` (troca de destino/data/pessoas não derruba o filtro).

---

## 34. Pagamentos — Asaas (em implantação por fases)

Planejamento completo (fatos da documentação do Asaas, modelo de dinheiro, regras, decisões
pendentes e fases): `docs/planejamento-pagamentos-asaas.md`. Esta seção registra só o que **já está
implementado**.

| Fase | Entrega | Status |
|------|---------|--------|
| 0 — Fundação | Env vars, `src/lib/asaas/`, fila de webhooks, endpoint, cron, tela Integração no admin | ✅ 30/09/2026 |
| 1.1 — Modelo + configuração | Tabelas `pedido`/`pagamento`/…, `financeiro_config`, `financeiro_auditoria`, admin Financeiro → Configurações | ✅ 30/09/2026 |
| 1.2 — Aceite → pedido → cobrança | Status novos da reserva, aceite gera pedido, página de pagamento do cliente | ✅ 30/09/2026 |
| 1.3 — Confirmação por webhook | Handlers `PAYMENT_*`, pedido pago → reserva confirmada, expiração, e-mails | ✅ 30/09/2026 (ledger adiado para a Fase 3) |
| 1.4 — Admin: Pedidos | Menu Pedidos: lista com indicadores/filtros/exportação + detalhe completo com controles do admin | ✅ 30/09/2026 |
| Cobrança avulsa | Gestor cobra à parte após a reserva (pedido `tipo = 'avulso'`), página `/cobrancas/[id]`, admin discriminado — §34.16 | ✅ 29/10/2026 |
| 2 — Cancelamento e estornos | Política configurável, estornos | 🔜 |
| 3 — Repasses | **Manual** (admin paga fora e registra): dados de recebimento, ledger de partidas dobradas, fila e lotes de repasse, comprovante, relatórios/conciliação — §101 | ✅ 04/11/2026 (transferência automática via API, validação de saque e confirmação de realização pelo gestor seguem 🔜; dependem de D1–D4) |
| 4 — Controle total | Dashboard, conciliação, disputas, auditoria | 🔜 |
| 5 — Produção | Chaves e webhooks de produção, homologação | 🔜 |

Pendência de infraestrutura: jobs a cada ~10 min pelo **agendador do Supabase** (`pg_cron` +
`pg_net` chamando as rotas `/api/cron/*`) — configurar depois; até lá, cron diário da Vercel.

Decisões de negócio (planejamento §12): comissão paga pelo cliente somada ao preço, tarifa do
Asaas absorvida pelo Boatzy, cupom sai só da comissão, vale a taxa da solicitação (D7);
parcelamento global configurável começando em 1x (D3); repasse 48h após o fim do passeio **e só
com a realização confirmada pelo gestor** (D6).

### 34.1 Variáveis de ambiente

```
ASAAS_API_KEY=\$aact_hmlg_...     # "\$" obrigatório: sem ele o Next expande "$aact_…" como variável
ASAAS_API_URL=https://api-sandbox.asaas.com/v3   # opcional — padrão deduzido do prefixo da chave
ASAAS_WEBHOOK_TOKEN=...           # 32–255 caracteres, sem espaços (ex.: openssl rand -hex 32)
```

- **Ambiente** deduzido do prefixo da chave: `$aact_hmlg_` = sandbox, `$aact_prod_` = produção.
  Se `ASAAS_API_URL` for informada e não bater com o ambiente da chave (chave de produção apontando
  para o sandbox ou o contrário), a configuração é recusada.
- Chave que não começa com `$aact_` → erro explícito sugerindo o escape do `$`. Uma barra inicial
  literal (`\$aact_…`, comum ao colar no painel da Vercel, onde o `$` **não** precisa de escape) é
  removida antes da validação — as duas formas funcionam.
- Sem `ASAAS_WEBHOOK_TOKEN` válido o endpoint de webhook recusa tudo (401 — fail-safe).

### 34.2 Módulo `src/lib/asaas/` (todo `server-only`, exceto `tipos.ts`)

| Arquivo | Conteúdo |
|---------|----------|
| `config.ts` | `lerAsaasConfig()` → `{ ok, config: { apiUrl, apiKey, ambiente } }` ou `{ ok: false, erro }`; `lerTokenWebhook()`; `urlWebhookSugerida()` (`NEXT_PUBLIC_APP_URL` + `/api/webhooks/asaas`) |
| `client.ts` | `asaasRequest<T>(caminho, { metodo, corpo, query, timeoutMs })` — headers `access_token` + `User-Agent: Boatzy/1.0 (Next.js; <ambiente>)`, timeout 15s, `cache: 'no-store'`. Erros viram `AsaasError { status, codigo, erros[], esperarSegundos }`: `429` não repete (lê `RateLimit-Reset`); timeout → `codigo = 'timeout'` (em POST, **consultar antes de repetir**). Nunca loga chave nem corpo. `mensagemErroAsaas(err)` para exibir ao admin |
| `tipos.ts` | `AsaasLista<T>`, `AsaasSaldo`, `AsaasWebhookConfig`, `AsaasEventoPayload` |
| `financeiro.ts` | `consultarSaldo()` → `GET /finance/balance` |
| `webhooks.ts` | `EVENTOS_ASSINADOS` (PAYMENT_* e TRANSFER_* relevantes), `listarWebhooks()` (`GET /webhooks`), `criarWebhook({ url, email, authToken })` (`POST /webhooks`, `sendType: SEQUENTIALLY`, `apiVersion: 3`), `reativarFilaWebhook(id)` (`PUT /webhooks/{id}` com `interrupted: false`), `atualizarEventosWebhook(id)` (`PUT /webhooks/{id}` com `events` = lista do Boatzy — §128) |
| `eventos.ts` | Fila de eventos — ver §34.4 |

### 34.3 Tabela `asaas_webhook_evento` — migration `20260930_asaas_webhook_evento.sql`

```sql
id               text PK            -- id do evento no Asaas (chave de idempotência)
evento           text NOT NULL      -- ex.: 'PAYMENT_RECEIVED'
recurso_tipo     text               -- chave do objeto no payload: 'payment', 'transfer'…
recurso_id       text               -- id do objeto (pay_…, id da transferência)
payload          jsonb NOT NULL     -- corpo recebido, sem alteração
criado_asaas_em  timestamptz        -- dateCreated (horário de Brasília → -03:00)
recebido_em      timestamptz NOT NULL DEFAULT now()
status           text NOT NULL DEFAULT 'pendente'  -- pendente | processando | processado | ignorado | erro
tentativas       integer NOT NULL DEFAULT 0
erro             text
processado_em    timestamptz
atualizado_em    timestamptz NOT NULL DEFAULT now()
```

Índices: `(status, recebido_em)`, `(recurso_id)`, `(evento, recebido_em DESC)`. RLS: só
`service_role_all`; GRANTs explícitos da Data API (AGENTS.md).

**Função `asaas_webhook_evento_reservar(p_id text, p_minutos_travado int DEFAULT 10)`** →
`SETOF asaas_webhook_evento`: `UPDATE … SET status = 'processando', tentativas = tentativas + 1`
só se o evento estiver `pendente`/`erro` ou travado em `processando` há mais de N minutos. É a
trava que impede o `after()` do endpoint e o cron de processarem o mesmo evento ao mesmo tempo.
`EXECUTE` só para `service_role`.

Tipo TS: `AsaasWebhookEventoStatus` e a tabela/função em `src/types/supabase.ts` (+ tipo `Json`).

### 34.4 Processamento — `src/lib/asaas/eventos.ts`

- `validarPayloadEvento(corpo)` — exige `id` (string ≤ 255) e `event` (`^[A-Z_]{3,80}$`).
- `registrarEvento(payload)` — `upsert … onConflict: 'id', ignoreDuplicates: true`; identifica
  `recurso_tipo`/`recurso_id` pela ordem de preferência `payment`, `transfer`, `anticipation`,
  `subscription`, `invoice`, `bill`, `pixTransaction` (senão, o primeiro objeto do payload). O objeto
  `account` (conta que gerou o evento, presente em todo payload) nunca é o recurso. Lança erro se o
  banco falhar.
- `processarEvento(id)` — reserva via RPC; executa o handler do tipo de evento; grava `processado`
  / `ignorado` / `erro` (mensagem truncada em 2000 caracteres). Devolve o status final ou `null`
  (não elegível).
- **Registro de handlers** `HANDLERS: Partial<Record<evento, HandlerEventoAsaas>>` — Fase 0: vazio;
  **desde a Fase 1.3** todos os `PAYMENT_*` de `EVENTOS_ASSINADOS` → `tratarEventoCobranca` (§34.11).
  Eventos sem handler (`TRANSFER_*` até a Fase 3) são gravados e marcados `ignorado`. Handlers precisam ser idempotentes no
  negócio (transições guardadas) e podem devolver `'ignorado'` quando o evento não se aplica.
- `reprocessarPendentes(limite = 50)` — sequencial, em ordem de chegada: `pendente`, `erro` com
  `tentativas < MAX_TENTATIVAS_AUTOMATICAS` (8) e `processando` travado há mais de 10 min.
- `reprocessarEventoManual(id)` — admin: volta `erro`/`ignorado` para `pendente` e processa na hora
  (ignora o limite de tentativas). `processado` nunca é reprocessado.

### 34.5 Endpoint — `POST /api/webhooks/asaas` (`src/app/api/webhooks/asaas/route.ts`)

1. Header `asaas-access-token` comparado com `ASAAS_WEBHOOK_TOKEN` em tempo constante (SHA-256 +
   `timingSafeEqual`). Inválido ou token não configurado → `401`.
2. JSON inválido ou payload fora do formato → `400`.
3. `registrarEvento` → falha no banco → `500` (o Asaas reenvia).
4. `after(() => processarEvento(id))` — também em duplicatas, para recuperar um evento que ficou
   pendente. Responde `200 { ok: true }`.

`maxDuration = 60`. O proxy (`src/proxy.ts`) passa pela rota sem redirecionar (só protege
`/painel` e `/administrator`).

### 34.6 Cron — `GET|POST /api/cron/pagamentos`

(Substituiu `/api/cron/asaas-webhooks` na Fase 1.3 — uma rota só, para não passar do número de crons
do plano Hobby.) Mesmo padrão de `/api/cron/notificar-conversas` (`Authorization: Bearer
<CRON_SECRET>`, fail-safe sem secret). Em ordem: `reprocessarPendentes()` (webhooks — antes, para um
pagamento já confirmado não virar "expirado"), `expirarPedidosVencidos()` (§34.11) e, desde a C2 do cancelamento,
`processarReembolsosAgendados()` (§128). Responde `{ ok, webhooks: { total, processados, ignorados, erros },
webhooksPagarme, pedidosExpirados, reembolsos: { processados, conferidos } }`. Agendado em
`vercel.json` **1×/dia** (`30 9 * * *`) — limite do plano Hobby. **Pendência:** agendador do
Supabase (`pg_cron` + `pg_net`) a cada ~10 min. Até lá a expiração também roda de forma lazy ao
abrir `/minhas-reservas`, `/reservas/[id]/pagar`, `/painel/agendamentos` (+ detalhe) e antes da
checagem de disponibilidade em `criarReserva`.

### 34.7 Admin — `/administrator/financeiro/integracao`

`/administrator/financeiro` redireciona para cá até existir o dashboard (Fase 4). Novo item
**FINANCEIRO** (ícone `Wallet`) no `AdminSidebar`, depois de Taxas.

- **ConexaoAsaasCard** — ambiente (badge Sandbox/Produção), URL da API, chave e token do webhook
  configurados (sim/não — nunca exibe valores), erro de configuração e botão **Testar conexão**
  (`testarConexaoAsaas` → saldo da conta + latência).
- **WebhooksAsaasCard** — webhooks cadastrados na conta (lidos da API a cada render): situação
  (Ativo / Fila pausada / Desativado), nº de eventos, tipo de envio, token, falhas penalizadas, aviso
  se a URL difere da deste ambiente (comparação ignora `www.` e barra final — `www.boatzy.app`
  redireciona para `boatzy.app`). **Cadastrar** (`cadastrarWebhookAsaas`: exige token
  configurado, URL `https` pública — recusa localhost —, e-mail válido e URL ainda não cadastrada;
  antes de cadastrar faz um `POST` sem token na URL com `redirect: 'manual'` e só aceita o `401
  { error: 'unauthorized' }` do próprio endpoint — recusa redirecionamento (ex.: `www` → domínio
  sem `www`, que o Asaas não segue), `404` (código não publicado) e qualquer outra resposta)
  e **Reativar fila** quando `interrupted` (`reativarWebhookAsaas`, com confirmação).
- **ChavesPixCard** — chaves Pix da conta (`GET /pix/addressKeys`, `src/lib/asaas/pix.ts`) com status
  (ativa / aguardando ativação / excluída) e alerta quando não há chave ativa (o Asaas recusa cobrança
  Pix com "Não há nenhuma chave Pix disponível para receber cobranças"). Botão **Criar chave
  aleatória** (`criarChavePixAsaas` → `POST /pix/addressKeys { type: 'EVP' }`, só se não houver chave
  ativa/pendente; auditado como `asaas.chave_pix.criar`).
- **EventosWebhookGrid** — totais por status (clicáveis como filtro), busca (id do evento, id do
  recurso, tipo), paginação 10/25/50 no servidor, linha expansível com datas, erro e payload JSON;
  **Reprocessar** por evento (`erro`/`ignorado`/`pendente`) e **Reprocessar pendentes** (lote).

Todas as actions exigem sessão + role `admin` (`checkRoleInDb`). Cadastro de webhook e reativação
de fila são logados no servidor; a trilha de auditoria em banco (`financeiro_auditoria`) entra junto
com as ações que movem dinheiro (Fase 1+).

### 34.8 Modelo de dados — pedido e pagamento (Fase 1.1) — migration `20260930b_pagamentos_modelo.sql`

Hierarquia: `reserva` → **`pedido`** (1 por reserva) → **`pagamento`** (1 por cobrança no Asaas) →
`pagamento_cartao` / `pagamento_parcela` / `pagamento_transacao` / `pagamento_estorno`;
`pedido` → `pedido_desconto` (→ `cupom`). Mapeamento da arquitetura de referência
(orders/payments/…) e justificativas: planejamento §6.1. Trigger `financeiro_set_atualizado_em()`
mantém `atualizado_em` nas tabelas mutáveis. FKs para `reserva`/`users` com `ON DELETE RESTRICT`.

**`forma_pagamento`** (seed: `pix` ordem 1; `cartao_credito` ordem 2, `parcelas_max = 1`)
```sql
codigo text PK ('^[a-z_]+$') | nome text | codigo_asaas text UNIQUE ('PIX'|'CREDIT_CARD')
ativo boolean DEFAULT true | ordem smallint | parcelas_max smallint DEFAULT 1 (1–12; >1 só no cartão)
valor_minimo_parcela numeric(12,2) NULL (> 0) | criado_em | atualizado_em
```

**`cliente_asaas`** — `PK (user_id, ambiente)`; `user_id` FK users CASCADE; `ambiente`
`'sandbox'|'producao'`; `asaas_customer_id` text UNIQUE; `criado_em`.

**`pedido`**
```sql
id uuid PK | numero bigint IDENTITY (1001…) UNIQUE
reserva_id uuid UNIQUE FK reserva RESTRICT | cliente_id, gestor_id uuid FK users RESTRICT
valor_itens numeric(12,2)        -- preço + adicionais (do gestor)
comissao_percentual numeric(5,2) -- = reserva.taxa_percent (0–100)
valor_comissao numeric(12,2)     -- taxa de serviço paga pelo cliente
valor_desconto numeric(12,2) DEFAULT 0
valor_total numeric(12,2)        -- CHECK = GREATEST(0, itens + comissão − desconto)
status text DEFAULT 'aguardando_pagamento'  -- aguardando_pagamento | pago | expirado | cancelado |
                                            -- reembolsado | reembolsado_parcial | em_disputa
expira_em, pago_em, cancelado_em timestamptz | motivo_cancelamento text | criado_em | atualizado_em
tipo text DEFAULT 'reserva'      -- 'reserva' | 'avulso' (migration 20261029 — §34.16)
```
Índices: `(cliente_id, criado_em DESC)`, `(gestor_id, criado_em DESC)`, `(status, expira_em)`, `(tipo, status)`.
Desde 29/10/2026 `reserva_id` é **NULL no pedido avulso** (CHECK `(tipo = 'reserva') = (reserva_id IS NOT
NULL)`) e continua UNIQUE: os embeds `reserva → pedido(...)` seguem 1:1 e nunca trazem cobranças avulsas.

**`pedido_desconto`** — `pedido_id` FK CASCADE; `tipo` `cupom|manual|promocional`; `cupom_id` FK
`cupom` SET NULL (+ `cupom_codigo` snapshot, obrigatório se `tipo = 'cupom'`); `descricao`;
`percentual` (0–100, opcional); `valor` (> 0, R$ abatidos); `criado_por` (admin no manual);
`criado_em`. O uso do cupom continua em `cupom_uso` (§20.8).

**`pagamento`**
```sql
id uuid PK                      -- vai como externalReference na cobrança do Asaas
pedido_id FK pedido RESTRICT | forma_pagamento FK forma_pagamento | ambiente 'sandbox'|'producao'
numero_parcelas smallint DEFAULT 1 (1–12; >1 só cartão)
asaas_payment_id text UNIQUE NULL | asaas_parcelamento_id | asaas_customer_id | status_asaas (cru)
valor numeric(12,2) (> 0) | valor_liquido | valor_tarifa GENERATED (valor − valor_liquido) STORED
status text DEFAULT 'pendente'  -- pendente | em_analise | confirmado | recebido | recusado | vencido |
                                -- cancelado | estorno_em_andamento | estornado | estornado_parcial | em_disputa
vencimento date | fatura_url | numero_fatura | comprovante_url
pix_qrcode_payload | pix_qrcode_expira_em | pix_transacao_id
confirmado_em | recebido_em | credito_previsto_em date | ultimo_payload jsonb | criado_em | atualizado_em
```

**`pagamento_cartao`** — `pagamento_id` PK FK CASCADE; `bandeira` (`^[A-Z_]{2,30}$`, ex.: VISA,
MASTERCARD, ELO, AMEX, UNKNOWN); `ultimos_digitos char(4)` (`^[0-9]{4}$`); `criado_em`. Vem de
`payment.creditCard` (`creditCardBrand`, `creditCardNumber` = 4 últimos dígitos). O número
completo, CVV e validade **nunca** passam pelo Boatzy (o cartão é digitado na fatura do Asaas).

**`pagamento_parcela`** — `pagamento_id` FK CASCADE; `numero`/`total` (2–12, `UNIQUE (pagamento_id,
numero)`); `valor`, `valor_liquido`; `asaas_payment_id` UNIQUE; `status` (`pendente|confirmado|
recebido|cancelado|estornado|em_disputa`) + `status_asaas`; `vencimento`, `credito_previsto_em`,
`recebido_em`.

**`pagamento_transacao`** — `pagamento_id` FK CASCADE; `parcela_id` opcional; `tipo`
(`^[a-z_]+$`: criacao, confirmacao, recebimento, vencimento, cancelamento, recusa, estorno,
estorno_parcial, chargeback…); `status_asaas`; `valor`; `ocorrido_em`; `asaas_evento_id` UNIQUE FK
`asaas_webhook_evento` SET NULL (idempotência por evento); `payload`.

**`pagamento_estorno`** — `pagamento_id` FK RESTRICT; `parcela_id`; `valor` (> 0); `motivo`;
`origem` (`cliente|gestor|admin|chargeback|asaas`); `status` (`solicitado|em_andamento|concluido|
cancelado`); `solicitado_por`; `comprovante_url`; `payload`; `solicitado_em`, `concluido_em`.

**`financeiro_config`** (singleton, padrão de `taxa_plataforma`) — `horas_prazo_pagamento`
(DEFAULT 24, 1–168), `horas_repasse_apos_passeio` (DEFAULT 48, 0–720), `repasse_automatico`
(DEFAULT false), `atualizado_por`, `atualizado_em`.

**`financeiro_auditoria`** — `admin_id`, `acao` (`^[a-z_.]+$`), `entidade`, `entidade_id`, `antes`,
`depois` (jsonb), `motivo`, `criado_em`. **Append-only**: trigger recusa UPDATE, DELETE e TRUNCATE.

**RLS + GRANTs:** todas com `service_role_all` e GRANTs explícitos (+ `USAGE` em
`pedido_numero_seq`). Leitura direta: `forma_pagamento` pública; `pedido`, `pedido_desconto`,
`pagamento`, `pagamento_parcela` para o cliente **ou** o gestor do pedido; `pagamento_cartao` só
para o cliente. Validado em Postgres local: total incoerente, Pix parcelado e final de cartão
inválido são recusados; exclusão de reserva com pedido é bloqueada.

Tipos TS em `src/types/supabase.ts`: tabelas + `PedidoStatus`, `PagamentoStatus`,
`PagamentoParcelaStatus`, `PedidoDescontoTipo`, `FormaPagamentoCodigo`, `AsaasAmbienteDb`,
`PagamentoEstornoOrigem`, `PagamentoEstornoStatus`.

### 34.9 Admin — `/administrator/financeiro/configuracoes`

Abas do módulo (`FinanceiroAbas`): **Integração** | **Configurações**.

- **FormasPagamentoCard** — por forma: liga/desliga (não deixa desativar a última ativa); no
  cartão, **parcelamento máximo global** (1x "só à vista" a 12x) e valor mínimo por parcela
  (opcional). Action `salvarFormaPagamento({ codigo, ativo, parcelasMax, valorMinimoParcela })`.
- **PrazosCard** — prazo para pagar após o aceite (horas) e horas após o passeio para o repasse
  (com a ressalva de que o repasse também exige a confirmação de realização pelo gestor). Action
  `salvarPrazosFinanceiro({ horasPrazoPagamento, horasRepasseAposPasseio })`.
- **Comissão da plataforma** (somente leitura) — taxa geral vigente, nº de gestores com taxa
  específica em vigor, as regras D7 e o atalho para **Admin → Taxas** (onde a comissão é
  configurada — §25.10; o Financeiro não duplica essa configuração).
- **Desconto no Pix** (10/12/2026) — campo na linha do Pix do `FormasPagamentoCard`; ver §124.
- **Últimas alterações** — 5 registros mais recentes de `financeiro_auditoria`.

Actions exigem sessão + role `admin` e gravam `financeiro_auditoria` com antes/depois. Se a
migration não estiver aplicada, a tela mostra um aviso em vez de quebrar.

### 34.10 Helpers — `src/lib/financeiro/` (`server-only`)

- `config.ts` — `getFormasPagamento()` (ordenadas, inclui inativas), `getFinanceiroConfig()`;
  tipos `FormaPagamento`, `FinanceiroConfig`.
- `auditoria.ts` — `registrarAuditoria({ adminId, acao, entidade, entidadeId, antes, depois,
  motivo })`; chamar depois da alteração dar certo (falha ao auditar é logada, não desfaz a ação).

### 34.11 Fluxo da reserva com pagamento (Fases 1.2 + 1.3)

**Migrations** (aplicar **nesta ordem**, cada uma numa execução separada — o Postgres não deixa
usar um valor novo de enum na mesma transação em que foi criado):

1. `20260930c_reserva_status_pagamento.sql` — `reserva_status` ganha `aguardando_pagamento` e `expirada`.
2. `20260930d_reserva_pagamento.sql` — `reserva.pagamento_exigido boolean DEFAULT false`,
   `aceita_em`, `expirada_em`; índices de bloqueio de data passam a valer também para
   `aguardando_pagamento` (renomeados `*_ocupada_uniq`); `financeiro_config.exigir_pagamento boolean
   DEFAULT true` (chave geral).

O código depende das duas: publicar **depois** de aplicá-las.

**Máquina de estados**

```
reserva:  pendente ──aceite──▶ aguardando_pagamento ──pago──▶ confirmada ──data passou──▶ concluida
             │                        ├─prazo venceu─▶ expirada   (data liberada)
             └─recusa─▶ recusada      └─cliente cancela─▶ cancelada (cobrança removida no Asaas)
pedido:   aguardando_pagamento ──▶ pago | expirado | cancelado   (pago ──▶ reembolsado[_parcial] | em_disputa via webhook)
```

**Aceite do gestor** — `confirmarReserva(reservaId, observacao, atendenteIds, precoUnitario?)`
(`src/app/painel/(gestao)/agendamentos/actions.ts`). Checa conflito de data e grava atendentes como
antes. Se `financeiro_config.exigir_pagamento` (e a config for legível) → `aceitarComPagamento`:

1. Preço: `reserva.preco_base`, ou `precoUnitario` informado pelo gestor quando era "a combinar"
   (valor por diária/pessoa/roteiro, conforme a modalidade; aceita "1.234,56").
2. Taxa: `reserva.taxa_percent` (congelada na solicitação — D7); reservas antigas sem taxa usam
   `getTaxaEfetiva(owner)`.
3. Valores: `calcularValoresPedido` (`src/lib/pagamentos/valores.ts`, puro — também usado na prévia
   do painel): itens = preço × multiplicador + adicionais; comissão = `round(itens × taxa%)` (reais
   inteiros, como na solicitação); desconto = cupom **limitado à comissão**; total. Mínimo R$ 5,00.
4. Prazo: `calcularExpiracao` = min(agora + `horas_prazo_pagamento`, 23:59:59 do dia do passeio,
   Brasília). Data já passada → erro.
5. `reserva` → `aguardando_pagamento` (guardado por `status = 'pendente'`; `23505` = conflito de
   data), com `pagamento_exigido`, `aceita_em`, `respondido_em`, observação e os valores recalculados.
6. `pedido` + `pedido_desconto` (cupom). Se o pedido falhar, a reserva volta exatamente ao que era.
7. E-mail "Sua reserva foi aceita — pague até…" ao cliente.

Com a chave desligada, o aceite confirma direto (fluxo anterior). `definirAtendentes` aceita
`aguardando_pagamento`. `responderReserva` agora só altera reservas `pendente`.

**Cobrança — `src/lib/asaas/`**

- `clientes.ts` → `garantirClienteAsaas({ userId, ambiente, nome, cpfCnpj, email, celular })`:
  `cliente_asaas` → senão busca no Asaas por `externalReference = userId` → senão `POST /customers`
  com `notificationDisabled: true` (o Boatzy manda os próprios e-mails).
- `cobrancas.ts` → `criarCobranca` (`POST /payments`; parcelado: `installmentCount` + `totalValue`;
  cartão com `callback.successUrl` = `/reservas/[id]/pagar?retorno=1` — se o Asaas recusar por falta
  de domínio cadastrado em Minha Conta → Informações, recria sem o callback), `consultarCobranca`,
  `buscarCobrancaPorReferencia` (parcelas compartilham a referência; devolve a 1ª),
  `removerCobranca` (`DELETE /payments/{id}` ou `DELETE /installments/{id}`; 404 = removida),
  `obterQrCodePix` (`GET /payments/{id}/pixQrCode`). Contratos validados no sandbox em 30/09/2026.

**Checkout — `src/lib/pagamentos/checkout.ts`**

`iniciarPagamento({ pedidoId, userId, forma, parcelas, cpf? })` (desde 29/10/2026 por **pedido** — da
reserva ou avulso) → Pix `{ imagem, payload, expiraEm }` ou cartão `{ faturaUrl }`. Valida pedido (do
cliente, `aguardando_pagamento`, dentro do prazo, ≥ R$5), forma e parcelas permitidas por
`formasPermitidasDoPedido(formas, pedido)` (formas ativas; no avulso ∩ `pedido_avulso.formas_permitidas`
e parcelas ≤ `min(global, pedido_avulso.parcelas_max)`; `opcoesParcelas`: 1..máx, respeitando o valor
mínimo por parcela e R$5 por parcela). `caminhoPagamentoPedido(pedido)` dá a página de retorno do
cartão (`/reservas/[id]/pagar` ou `/cobrancas/[id]`); descrição no Asaas do avulso: `Boatzy · Cobrança
#N · <título> · ref. <item> <data>`. Grava `pedido_evento('cobranca_gerada')`. Recusa se já há pagamento confirmado. Reaproveita a cobrança
pendente da mesma forma/parcelas; senão remove as pendentes (`cancelarCobrancasPendentes`) e cria
outra. CPF: `users.cpf_cnpj` válido ou o informado (validado e salvo). Grava o `pagamento` **antes**
da cobrança (`externalReference = pagamento.id`); em timeout/erro de rede consulta o Asaas pela
referência antes de desistir. Registra movimento `criacao`. Se a cobrança não puder ser criada, a
tentativa fica `cancelado` e ganha um movimento `falha_criacao` com a mensagem do Asaas no payload
(visível em Admin → Pedidos); Pix recusado por falta de chave Pix na conta → mensagem ao cliente
"Pix indisponível no momento, use o cartão". `retomarPixPendente(pedidoId)` devolve
o QR do Pix pendente para a página já abrir com ele. Desde 29/10/2026 aceita `tomador` (pagamento em nome
de outra pessoa ou empresa, snapshot em `pagamento_tomador`) — §97.

**Webhooks → `src/lib/pagamentos/webhook.ts`** (`tratarEventoCobranca`, registrado em
`src/lib/asaas/eventos.ts` para todos os `PAYMENT_*` assinados)

- Localiza o `pagamento` por `asaas_payment_id` → `externalReference` → `asaas_parcelamento_id`.
  Cobrança fora do checkout do Boatzy → `ignorado`.
- Status: `PAYMENT_DELETED` → cancelado; risco reprovado/captura recusada → recusado;
  `PARTIALLY_REFUNDED` → estornado_parcial; demais pelo `payment.status` (PENDING/AUTHORIZED →
  pendente, AWAITING_RISK_ANALYSIS → em_analise, CONFIRMED → confirmado, RECEIVED → recebido,
  OVERDUE → vencido, REFUND_* → estorno_em_andamento, REFUNDED → estornado, CHARGEBACK_* → em_disputa).
  Evento atrasado não regride o caminho feliz (pendente < em_analise/vencido < confirmado < recebido).
- Atualiza valores/datas/links (`valor_liquido`, `confirmado_em`, `recebido_em`,
  `credito_previsto_em`, comprovante, `pix_transacao_id`, `ultimo_payload`); cartão →
  `pagamento_cartao` (bandeira + 4 últimos dígitos, validados); parcelado → `pagamento_parcela` (upsert
  por `(pagamento_id, numero)`; líquido do pagamento = soma quando todas chegam); histórico →
  `pagamento_transacao` (1 linha por evento, `asaas_evento_id` único).
- confirmado/recebido → `confirmarPedidoPago`; estorno/disputa → pedido `reembolsado[_parcial]` /
  `em_disputa` (só a partir de `pago`). Pagamento de pedido já encerrado → log de alerta (estorno
  manual — Fase 2).

**Pedidos — `src/lib/pagamentos/pedidos.ts`**

- `confirmarPedidoPago(pedidoId)` — pedido `aguardando_pagamento` → `pago`; reserva → `confirmada`;
  remove as outras cobranças pendentes do pedido; e-mails ao cliente e ao gestor. Idempotente.
- `expirarPedidosVencidos(limite = 25)` — pedidos com `expira_em` passado: se já há pagamento
  confirmado → confirma; senão remove as cobranças no Asaas (se falhar, tenta na próxima rodada —
  nunca expira pedido com cobrança ainda pagável) → pedido `expirado` → reserva `expirada` +
  `expirada_em` (libera a data) → e-mail. `expirarPedidosVencidosSemFalhar()` para chamadas lazy.
- `cancelarCobrancasPendentes(pedidoId, { excetoPagamentoId })`, `cancelarPedidoAguardando(reservaId,
  motivo)` (cliente cancelou), `calcularExpiracao`, `PAGAMENTO_CANCELAVEL`, `PAGAMENTO_PAGO`.

**E-mails — `src/lib/pagamentos/emails.ts`** (Resend, layout do aviso de conversas):
`emailPagamentoPendente` (cliente, com link "Pagar agora"), `emailPagamentoConfirmado` (cliente),
`emailReservaPaga` (gestor, com o valor dele), `emailPedidoExpirado` (cliente). Falha é logada.

### 34.12 Telas

- **Cliente — `/reservas/[id]/pagar`** (`page.tsx` + `src/lib/pagamentos/actions-cliente.ts`
  [`pagarPedido({ pedidoId, … })`, `consultarStatusPedido(pedidoId)`] + `src/components/pagamento/
  CheckoutPagamento.tsx` [props `pedidoId`, `caminho`], compartilhados com `/cobrancas/[id]` — §34.16): resumo (itens, taxa com %, desconto
  do cupom, total, nº do pedido); prazo com contagem regressiva; escolha Pix/cartão (formas ativas);
  CPF quando falta no cadastro; parcelas quando o limite > 1. Pix: QR (base64) + copia e cola +
  acompanhamento a cada 5s no **nosso banco** até o webhook confirmar. Cartão: redireciona para a
  fatura do Asaas (o cartão nunca passa pelo Boatzy); no retorno (`?retorno=1`) mostra "Confirmando
  seu pagamento…" e acompanha. Estados finais: pago (forma, cartão mascarado, comprovante), expirado,
  cancelado. Aviso de sandbox com o cartão de teste. Sem login → `/entrar?redirect_to=…`.
- **Cliente — `/minhas-reservas`**: status "Aguardando pagamento" (botão **Pagar R$ X** + prazo) e
  "Pagamento expirado"; selo "Pagamento confirmado · Pedido #N". Cancelar: `pendente`,
  `aguardando_pagamento` (remove a cobrança antes) e `confirmada` **sem** pagamento pelo Boatzy;
  reserva paga não é cancelável pelo site até a Fase 2 (mensagem orienta a falar com o gestor).
- **Gestor — `/painel/agendamentos/[id]`**: botão "Aceitar reserva" / "Aceitar e enviar cobrança";
  campo de preço quando "a combinar" (rótulo por modalidade) + prévia (você recebe / taxa / desconto /
  cliente paga); card **Pagamento** (status do pedido, nº, cliente paga, você recebe, prazo ou data
  do pagamento). Status novos no calendário, dashboard e receitas.
- **Admin — Financeiro → Configurações**: card "Cobrança e prazos" ganhou a chave **Exigir pagamento
  no aceite** (`exigir_pagamento`, auditada).
- **Textos públicos**: FAQ (confirmação, status, cancelamento, cupom, pagamento) e subtítulo de
  `/reservas/novo` descrevem o fluxo com pagamento.

### 34.13 Configuração necessária no Asaas

- **Site da conta** (Minha Conta → Informações): `https://boatzy.app` — sem ele o cartão funciona,
  mas a fatura não volta sozinha para o Boatzy (mostra o botão "Ir para o site").
- **Chave Pix** cadastrada (QR dinâmico) — feito no sandbox em 30/09/2026.

### 34.14 Decisões desta fase

- **Ledger (`lancamento_financeiro`) adiado para a Fase 3** (✅ entregue em 04/11/2026, §101): `pedido` + `pagamento` +
  `pagamento_transacao` já dão a trilha de conciliação da cobrança; o ledger entra junto com repasses
  e compensação de chargeback, que é onde ele é necessário.
- Cupom limitado ao valor da comissão (D7c) aplicado na solicitação (`validarCupom`/`criarReserva`,
  com aviso "limitado ao valor da taxa de serviço"; cupom sem efeito em reserva sem taxa é recusado)
  e no aceite.

### 34.15 Admin — Pedidos (`/administrator/pedidos`) — Fase 1.4

Menu **PEDIDOS** (ícone `Receipt`) no `AdminSidebar`, antes de Financeiro; card de acesso no dashboard.
Pedido não é criado nem excluído pelo admin: nasce do aceite do gestor e é registro financeiro
(FKs `RESTRICT`); os controles abaixo cobrem as intervenções seguras.

**Lista** (`page.tsx` + `_lib/consulta.ts` + `_components/AdminPedidosGrid.tsx`)

- Consulta única com embeds: pedido + cliente/gestor (`users!pedido_*_fkey`) + reserva
  (`reserva:reserva_id`) + pagamentos (com `pagamento_cartao`) + `pedido_desconto`. Traz **todos** os
  pedidos que batem com os filtros (até 5.000, aviso se truncar) e faz indicadores, ordenação e
  paginação em memória — por isso dá para ordenar por cliente/gestor e os indicadores seguem os
  filtros. Transição lazy de expiração antes de listar.
- **Busca livre** (debounce 400ms): nº do pedido (`#1001` ou `1001`), UUID (pedido, reserva, cliente,
  gestor), nome/e-mail de cliente ou gestor, nome do item, ids do Asaas (`pay_…`, `cus_…`,
  parcelamento) e código de cupom — resolvida em cláusulas `or()` a partir de consultas auxiliares.
- **Filtros**: status do pedido, forma de pagamento (pedidos com ao menos uma tentativa nessa forma),
  período de criação (de/até, horário de Brasília). **Ordenação**: nº, criação, cliente, gestor, data
  do passeio, total, status. **Paginação**: 10/25/50/100 (padrão 25). Linha inteira clicável.
- **Indicadores**: pedidos (e expirados/cancelados), aguardando (qtd + R$), pagos, recebido (GMV),
  valor dos gestores, comissão líquida (comissão − desconto), tarifas Asaas, margem Boatzy (comissão
  líquida − tarifas; vermelho se negativa).
- **Colunas**: pedido (nº + id curto), cliente, gestor, item/tipo/data/pessoas, pagamento (forma,
  parcelas, sandbox, cartão mascarado, nº de tentativas), valores (total, gestor, comissão, desconto +
  cupom, tarifa), status do pedido + do pagamento principal (o pago ou a tentativa mais recente), datas
  (criação, prazo, pago, encerrado).
- **Exportar Excel** (`exportarPedidos(querystring)` → linhas planas → `xlsx` no navegador): mesmos
  filtros da tela, ~30 colunas (pessoas, reserva, valores, cupom, forma, cartão, status, ids do Asaas,
  ambiente, tarifa, líquido, prazo, pago em, crédito previsto).

**Detalhe** (`[id]/page.tsx` + `_lib/detalhe.ts`)

- Cabeçalho: nº, status do pedido e da reserva, selo Sandbox, criado/atualizado, id copiável e a barra
  de ações.
- **Resumo financeiro**: preço × multiplicador, adicionais, valor dos itens (gestor), taxa (%), desconto,
  total; recebido líquido no Asaas, tarifa, a repassar ao gestor, receita Boatzy (comissão − desconto),
  **margem** (− tarifa); prazo, pago em, encerrado em + motivo, crédito previsto; taxa congelada ×
  taxa que valeria hoje para o gestor (geral/específica).
- **Pagamentos e transações** (uma seção por tentativa, mais recente primeiro): forma, parcelas,
  ambiente, status normalizado + cru; valor, líquido, tarifa; criação, vencimento, confirmação,
  recebimento, crédito previsto, atualização; nº da fatura; ids copiáveis (pagamento = externalReference,
  cobrança, parcelamento, cliente Asaas, transação Pix), QR válido até, copia-e-cola; cartão
  (bandeira •••• final); links da fatura e do comprovante; parcelas (tabela); **movimentos**
  (`pagamento_transacao`, com link para o evento na fila de integração e payload); estornos; último
  estado JSON da cobrança. Botão **Cancelar cobrança** nas tentativas pendentes/em análise/vencidas.
- **Linha do tempo unificada** (cliente/gestor/Asaas/sistema/admin): solicitação, aceite do termo,
  aceite do gestor, cada movimento de cada tentativa, estornos, pagamento, expiração/cancelamento,
  cancelamento pelo cliente e ações do admin.
- **Eventos recebidos do Asaas**: `asaas_webhook_evento` das cobranças/parcelas do pedido, com status de
  processamento, datas, tentativas, erro e payload.
- Laterais: **Cliente** e **Gestor** (avatar, e-mail, telefone, CPF/CNPJ, id, desde; cliente no Asaas
  por ambiente), **Reserva** (item com links para roteiro/embarcação no admin, localidade, status,
  modalidade, período, pessoas, diárias, flexibilidade, duração, embarcação, datas de
  solicitação/aceite/cancelamento/expiração, adicionais, atendentes, observação do gestor, link para as
  evidências do aceite do termo), **Descontos e cupom** (registro do desconto, cupom cadastrado, uso
  registrado, link para o cupom), **Anotações internas**, **Auditoria** (ação, admin, data, motivo,
  antes/depois).

**Controles do admin** (`actions.ts` → `src/lib/pagamentos/admin.ts`; todos exigem role `admin` e gravam
`financeiro_auditoria` com `entidade = 'pedido'`; os que mudam o pedido exigem motivo ≥ 5 caracteres)

| Ação | O que faz | Auditoria |
|---|---|---|
| Sincronizar com o Asaas | `sincronizarPedidoComAsaas`: consulta cada cobrança (parcelado: `GET /payments?installment=`) e aplica o estado atual com a mesma lógica do webhook (`aplicarCobranca`, sem gerar movimento); cobrança 404 ainda pendente → cancelada | `pedido.sincronizar` (resumo das alterações) |
| Prorrogar prazo | `prorrogarPrazoPedido`: novo prazo = max(prazo, agora) + N horas (1–168), limitado ao fim do dia do passeio | `pedido.prorrogar` (antes/depois) + motivo |
| Expirar agora | `expirarPedido` (mesma rotina do cron): remove as cobranças, pedido `expirado`, reserva `expirada`, e-mail; se já havia pagamento confirmado, confirma em vez de expirar | `pedido.expirar` + motivo |
| Cancelar cobrança | `cancelarPagamentoPendente`: remove no Asaas uma tentativa não paga | `pagamento.cancelar` + motivo |
| Reenviar e-mail | "pague até…" (aguardando) ou "pagamento confirmado" (pago) | `pedido.reenviar_email` |
| Anotação | Nota interna livre (até 2.000 caracteres) | `pedido.anotacao` |

Estorno pelo admin entra na Fase 2 (política de cancelamento).

**Refatorações de apoio**: `src/lib/pagamentos/webhook.ts` expõe `aplicarCobranca(cobranca, {evento,
eventoId, ocorridoEm})` (usada pelo webhook e pela sincronização; com `evento = null`, cobrança
`deleted` → cancelado e nenhum movimento é gravado); `src/lib/pagamentos/pedidos.ts` expõe
`expirarPedido(pedidoId, motivo)` (o lote `expirarPedidosVencidos` usa essa função) e
`dadosParaEmail`; `src/lib/asaas/cobrancas.ts` ganhou `listarCobrancasDoParcelamento`; tipos com a
relação `pagamento_estorno → pagamento`.

### 34.16 Cobrança avulsa do gestor (29/10/2026)

Depois da reserva confirmada/concluída, o gestor cobra do cliente um valor extra (produto/serviço do
catálogo ou item livre). A cobrança é um **`pedido` de tipo `'avulso'`**: `pagamento`, `pagamento_transacao`,
parcelas, cartão, estornos, webhook (`tratarEventoCobranca` localiza pelo `pagamento`), cron de expiração e
Admin → Pedidos funcionam iguais. A reserva **nunca** é alterada pela avulsa.

**Decisões (PRD §6.6):** D1 comissão = `reserva.taxa_percent` (ou `getTaxaEfetiva`) somada e paga pelo
cliente, desligável em `financeiro_config.avulso_cobrar_comissao` (mesma conta do pedido: reais inteiros);
D2 parcelas ≤ `forma_pagamento.parcelas_max` global (e valor mínimo por parcela); D3 emissão em reserva
`confirmada`/`concluida` até `avulso_dias_apos_passeio` (30) dias após `coalesce(data_fim_reserva,
data_reserva)`; D4 link exige login do cliente do pedido (outro usuário → 404); D5 imutável — cancela e
emite outra; D6 só `reserva.owner_id`. Limites: `MAX_AVULSAS_ABERTAS = 10` por reserva, `MAX_ITENS_AVULSO =
30`, mínimo R$ 5,00 (Asaas).

#### Migration `20261029_cobranca_avulsa.sql`

- `pedido.tipo` (`'reserva' | 'avulso'`, DEFAULT `'reserva'`), `reserva_id` NULLável + CHECK
  `pedido_tipo_reserva_coerente`; índice `(tipo, status)`.
- `financeiro_config`: `avulso_prazo_padrao_horas` (72, 1–1440), `avulso_prazo_max_dias` (15, 1–60),
  `avulso_dias_apos_passeio` (30, 0–365), `avulso_cobrar_comissao` (true).
- **`pedido_avulso`** (1:1, `pedido_id` PK FK CASCADE): `reserva_id` NOT NULL FK RESTRICT, `titulo` (2–120),
  `mensagem_cliente` (≤1000), `formas_permitidas text[]` (⊆ {pix, cartao_credito}, ≥1), `parcelas_max`
  (1–12; >1 só com cartão), `valor_calculado` (soma dos itens), `valor_ajuste` (total editado − soma;
  ≠0 exige `motivo_ajuste`), `criado_por`, `link_copiado_em`, `visualizado_em`, `criado_em`. Índice
  `(reserva_id, criado_em DESC)`. Só uma FK para `pedido` (o pedido da reserva de origem é derivado por
  `reserva_id`), para o embed `pedido → pedido_avulso(...)` não ficar ambíguo.
- **`pedido_item`** (genérica): `pedido_id` FK CASCADE, `ordem`, `origem` (`catalogo|livre`), `catalogo_id`
  FK SET NULL, `tipo` (`produto|servico|taxa|outro`), `descricao` (snapshot, 1–200), `quantidade` (>0,
  ≤9999), `valor_unitario`, `valor_total` (CHECK = round(qtd × unit, 2) ± R$ 0,01).
- **`pedido_evento`** (append-only — trigger `financeiro_auditoria_imutavel`): `pedido_id`, `evento`
  (`^[a-z_]{3,40}$`), `ator_id`, `ator_papel` (`gestor|cliente|admin|sistema`), `dados jsonb`, `criado_em`.
  Eventos: `criado`, `email_enviado`, `link_copiado` (`{canal: copiar|whatsapp}`), `visualizado`,
  `cobranca_gerada`, `pago`, `expirado`, `cancelado`, e os de webhook `reembolsado`/`reembolsado_parcial`/
  `em_disputa` — gravados também para o pedido da reserva.
- RLS + **GRANTs** (AGENTS.md) nas 3 tabelas; `participante_select` (cliente ou gestor do pedido) em
  `pedido_avulso` e `pedido_item`; `pedido_evento` só service role.
- **RPC `criar_pedido_avulso(p_reserva_id, p_gestor_id, p_titulo, p_mensagem, p_formas, p_parcelas_max,
  p_valor_calculado, p_valor_ajuste, p_motivo_ajuste, p_valor_itens, p_comissao_percentual, p_valor_comissao,
  p_valor_total, p_expira_em, p_itens jsonb)` → `{ id, numero }`** — numa transação: confere dono e status
  (`reserva_invalida`, `reserva_status_invalido`, `itens_invalidos`), grava pedido + pedido_avulso + itens +
  `pedido_evento('criado')` e a notificação do cliente. `EXECUTE` só `service_role`; `SET timezone`.
- Notificações: tipo **`cobranca_avulsa`** no CHECK. `trg_notificacao_pedido` ramifica no avulso (INSERT
  não avisa; `pago` → `pagamento_aprovado` cliente `{item, numero, titulo, avulso: true}` + gestor;
  reembolso; `expirado`/`cancelado` → `cobranca_avulsa` `{evento: expirada|cancelada, numero, titulo}` e,
  se expirado, gestor). `trg_notificacao_pagamento` (recusa) usa link `/cobrancas/[id]` no avulso. Link do
  cliente: `/cobrancas/<pedido_id>`; do gestor: `/painel/agendamentos/<reserva_id>`.
- Validada em PGlite (Postgres 16): 39 cenários — criação, transação sem órfãos, CHECKs, notificações por
  status, fluxo da reserva inalterado, append-only e RLS.

#### Servidor — `src/lib/pagamentos/`

- **`avulso.ts`**: `criarCobrancaAvulsa(input)` (valida posse, `motivoBloqueioAvulso`, limite de abertas,
  título/itens, itens de catálogo só do próprio gestor — tipo vem do catálogo —, valores
  `calcularValoresAvulso`, formas ∩ ativas, parcelas por `opcoesParcelas`, prazo 1h..`avulso_prazo_max_dias`;
  chama a RPC e envia `emailCobrancaAvulsaCriada`), `cancelarCobrancaAvulsa({ pedidoId, ator, motivo,
  gestorId?, avisarCliente? })` (remove cobranças no Asaas; recusa se já pago), `cancelarAvulsasDaReserva`
  (antes de cancelar a reserva; bloqueia se houver paga/em disputa), `registrarLinkCopiado`,
  `registrarVisualizacao`, `listarCobrancasDaReserva` (`CobrancaAvulsa[]`), `resumoAvulsasPorReserva`,
  `limiteEmissaoAvulso`, `taxaDaCobrancaAvulsa`, `opcoesFormasAvulso`.
- **`valores.ts`**: `totalItemAvulso`, `calcularValoresAvulso({ itens, valorFinal?, taxaPercent })` →
  `{ valorItens, valorComissao, valorDesconto: 0, valorTotal, valorCalculado, valorAjuste }`,
  `linhasAvulsoParaCliente` (taxa distribuída proporcionalmente nas linhas; arredondamento na última).
- **`historico.ts`**: `registrarEventoPedido({ pedidoId, evento, atorId?, atorPapel?, dados? })`.
- **`pedidos.ts`**: `dadosParaEmail` normalizado (`tipo`, `reserva_id`/`reserva` de origem, `avulso: {
  pedidoId, titulo } | null`) + `baseEmailPedido(d)`; `confirmarPedidoPago` e `expirarPedido` só tocam a
  reserva quando `tipo = 'reserva'`; `cancelarPedidoAguardando` filtra `tipo = 'reserva'`.
- **`emails.ts`**: `DadosPedidoEmail.avulso` muda textos/links dos e-mails existentes (pendente, confirmado,
  pago ao gestor, expirado, recusado, reembolso); novos `emailCobrancaAvulsaCriada` (itens com a taxa
  embutida) e `emailCobrancaAvulsaCancelada`.
- **`admin.ts`**: `prorrogarPrazoPedido` no avulso limita a `agora + avulso_prazo_max_dias`.
- `src/app/minhas-reservas/actions.ts` (`cancelarReserva`): reserva `confirmada` → `cancelarAvulsasDaReserva`.

#### Gestor — `/painel/agendamentos/[id]`

- `cobrancas-actions.ts` (`'use server'`, role gestor/admin + posse na lib): `emitirCobrancaAvulsa`,
  `cancelarCobrancaAvulsaGestor`, `registrarCompartilhamentoCobranca(pedidoId, canal)`.
- `_components/CobrancasAvulsas.tsx` (card; some se não há cobranças e não pode emitir) e
  `NovaCobrancaModal.tsx` (props: `reservaId`, `catalogo`, `formas`, `taxaPercent`, `prazoPadraoHoras`,
  `prazoMaxDias`, `baseUrl`, `clienteTelefone`, `itemNome`); `compartilhar.ts` → `linkWhatsAppCobranca`
  (`wa.me/55<celular>` quando há telefone). GA4 `cobranca_avulsa_criada`.
- `/painel/agendamentos`: chip "N cobranças adicionais em aberto". `/painel/receitas`: avulsas pagas
  (`pago|reembolsado_parcial|em_disputa`) viram linhas `ReservaReceita` com `avulsa: { titulo, numero }`
  (valor = `pedido.valor_total`, data/status/cliente da reserva de origem); não contam em "reservas".

#### Cliente

- **`/cobrancas/[id]`** (`src/app/cobrancas/[id]/page.tsx`, `noindex`): sem login → `/entrar?redirect_to=…`;
  pedido avulso de outro cliente → 404. Itens via `linhasAvulsoParaCliente`, recado, total, checkout
  compartilhado (formas do pedido), estados pago (GA4 `purchase` com `item_category: 'cobranca_avulsa'`),
  expirada/cancelada. `after(() => registrarVisualizacao(...))`.
- `/minhas-reservas`: selo com `resumoAvulsasPorReserva`. `/minhas-reservas/[id]`:
  `_components/CobrancasAdicionais.tsx` na coluna lateral + avulsas pagas no comprovante.
- i18n: namespace **`Cobranca`** (`messages/*/reserva.json`) e `Notificacoes.textos.cobranca_avulsa` /
  `pagamento_aprovado.mensagemAvulso`; `useTextoNotificacao` lê `dados.{titulo, avulso, evento}`. Glossário:
  Cobrança (avulsa) = Charge / Cobro.

#### Admin

- **Pedidos (lista)**: `FiltrosPedidos.tipo` (`?tipo=reserva|avulso`), select "Reservas e avulsas", selo
  **Avulsa**, título + "ref. <item>"; `PedidoLinha` ganhou `tipo`, `avulso`, `itens` e, no avulso, `reserva`
  = reserva de origem; busca também por título, descrição de item e id da reserva de origem; indicadores
  `avulsas { qtd, pagas, valorPago }`; exportação com tipo, título, itens, ajuste/motivo, formas, parcelas e
  id da reserva.
- **Pedido (detalhe)**: `DetalhePedido.avulso { config, criadoPor, itens, pedidoReserva }`,
  `avulsasVinculadas` (no pedido da reserva) e `eventosPedido`; card **Cobrança avulsa** (itens, ajuste,
  formas, parcelas, emissor, link copiado/aberto, link do cliente), linha do tempo com os eventos de
  `pedido_evento`; cupom e "Descontos" ocultos no avulso.
- **Financeiro → Configurações**: `CobrancaAvulsaCard` + action `salvarCobrancaAvulsa` (auditoria
  `financeiro_config.cobranca_avulsa`).

---

## 35. Datas e fuso horário (01/10/2026)

**Regra:** toda data/hora exibida e todo "hoje" calculado seguem o **horário de Brasília**
(`America/Sao_Paulo`). O servidor (Vercel) e o Postgres do Supabase rodam em **UTC** — sem fuso
explícito, um horário aparecia 3h adiantado (ex.: "Solicitada em 23:39" para 20:39) e
`new Date().toISOString().slice(0, 10)` virava o dia seguinte entre 21h e meia-noite.

**`src/lib/datas.ts`** (sem dependências; funciona no servidor e no navegador):

| Função | Uso |
|---|---|
| `FUSO_HORARIO` | `'America/Sao_Paulo'` — passar como `timeZone` em qualquer `toLocale*String`/`Intl.DateTimeFormat` de data |
| `formatarData(valor, opts?)` | Data (padrão `30/09/2026`); aceita timestamp ISO ou `'AAAA-MM-DD'` |
| `formatarDataHora(valor, { segundos? })` | `30/09/2026, 20:39` |
| `formatarHora(valor)` | `20:39` |
| `hojeISO()` / `dataISONoFuso(date)` | `'AAAA-MM-DD'` de hoje / de um instante, em Brasília |
| `partesNoFuso(date)` | `{ ano, mes (0–11), dia }` em Brasília (agrupamentos por mês) |
| `paraData(valor)` | Campo só de data (`data_reserva`, `data_validade`…) vira meio-dia UTC — nunca cai no dia anterior |

(`src/lib/termos/formato.ts` → `formatarDataHoraBR` e `src/lib/reservas.ts` → `hojeBrasil` já seguiam
a regra.)

**Ajustado em 01/10/2026** — exibição: detalhe do agendamento (solicitada/respondida), "Minhas
reservas", página de pagamento, confirmação de reserva, busca, cards e seção de avaliações, chat
(hora das mensagens e separadores "Hoje/Ontem"), sino de notificações, "Minhas conversas", Minha
conta, dashboard do gestor, clientes, receitas (grid, exportação, períodos), agendamentos pendentes,
usuários da equipe, vendas (formulário, funil, página do anúncio), admin (avaliações, taxas), e-mails
de pagamento, descrição da cobrança no Asaas, `formatDate` de `src/lib/utils.ts`. Lógica: vigência do
cupom em `/reservas/novo` (`hojeISO`), janela da previsão do tempo, vigência da taxa específica no
grid do admin, gráfico mensal do dashboard do gestor (`partesNoFuso`), data máxima de nascimento,
nomes dos arquivos exportados, e a data enviada pela busca da home (partes locais do DatePicker em vez
de `toISOString()`).

**Banco** — migration `20261001_funcoes_fuso_brasilia.sql`: `get_taxa_usuario` (vigência da taxa
específica) e `registrar_uso_cupom` (vigência do cupom) usam `CURRENT_DATE`; passaram a rodar com
`SET timezone = 'America/Sao_Paulo'` (só dentro da função — o resto do banco segue em UTC). Validado
em Postgres local: dentro da função, 02:30 UTC de 01/10 é 30/09.

**Não alterado (de propósito):** calendários e seletores de data no navegador (`DatePicker`,
`BookingCard`, `DisponibilidadePicker`, `AgendamentosCalendar`) trabalham com datas de calendário no
fuso de quem usa; `src/lib/reservas.ts` faz aritmética de datas ao meio-dia UTC (seguro). Datas
enviadas ao banco continuam em ISO/UTC (`timestamptz`).

---

## 36. Horário de saída e preço "A partir de" do roteiro (10/10/2026)

### 36.1 `roteiro.horario_saida`

Migration `20261010c_roteiro_horario_saida.sql`: coluna `horario_saida TIME` em `public.roteiro`
(nullable — passeio sem horário fixo). Cadastrada no step **Informações** do wizard de roteiro
(`NovoRoteiroForm`/`EditarRoteiroForm`, `<input type="time">` ao lado de "Capacidade máxima") e
propagada por `CriarRoteiroPayload`/`AtualizarRoteiroPayload` (`horario_saida: string`, gravado com
`.trim() || null`).

No front, `RoteiroDetalheView` exibe o campo na faixa de specs com ícone `AlarmClock` e rótulo
"Saída", cortando os segundos que o Postgres devolve (`horario_saida.slice(0, 5)`). O SELECT de
`/roteiros/[id]` e o tipo `RoteiroDetalheDados` incluem a coluna; `montarPreviewRoteiro` repassa o
valor digitado para a pré-visualização.

### 36.2 Preço mínimo — `roteiro.preco_minimo`

**Problema.** O preço do modelo Roteiro varia por data (`roteiro_preco_regra`: `data_fixa` >
`periodo_anual` > `dia_semana` > `preco_base` — **precedência alterada em 16/10/2026, ver §47**), e os modelos Por Diária/Por Pessoa podem estar
ativos em paralelo. Card, detalhe, checkout e busca liam `preco_base` puro, então um roteiro de base
R$ 1.500 com regra de baixa temporada a R$ 800 anunciava e cobrava R$ 1.500 sempre (achado de §33).

**Solução.** Migration `20261010d_roteiro_preco_minimo.sql` materializa três colunas em `roteiro`:

| Coluna | Conteúdo |
|---|---|
| `preco_minimo` | menor preço alcançável nos próximos 365 dias, entre **todos** os modelos ativos |
| `preco_minimo_modelo` | `'roteiro' \| 'diaria' \| 'pessoa'` — define a unidade exibida (/dia, /diária, /pessoa) |
| `preco_minimo_roteiro` | menor preço **só** do modelo Roteiro (usado pela aba Roteiro do card de reserva) |

`calcular_preco_minimo_roteiro(roteiro_id, preco_base, diaria_ativo, diaria_valor, pessoa_ativo,
pessoa_valor)` retorna `(preco, modelo, preco_roteiro)`. Recebe os valores por parâmetro (e não só o
id) para funcionar no trigger `BEFORE` de `roteiro`, onde a linha nova ainda não está visível.

O cálculo **varre a janela de 365 dias** aplicando a mesma precedência de `get_preco_roteiro`, em vez
de simplesmente tirar o `MIN` das regras. É isso que garante um valor alcançável de fato: se as
regras de `dia_semana` cobrem os 7 dias, `preco_base` não entra no mínimo; uma `data_fixa` já vencida
é ignorada. Empates entre modelos preferem a oferta mais forte (`roteiro` > `diaria` > `pessoa`),
para não anunciar "/pessoa" quando o mesmo valor compra o barco inteiro. Roda com
`SET timezone = 'America/Sao_Paulo'` (usa `CURRENT_DATE` — ver §35).

**Manutenção da coluna:**

- `trg_roteiro_preco_minimo` — `BEFORE INSERT OR UPDATE OF preco_base, preco_diaria_ativo,
  preco_diaria_valor, preco_pessoa_ativo, preco_pessoa_valor`. O `UPDATE OF` é o que evita
  reentrância quando o trigger das regras grava `preco_minimo`.
- `trg_roteiro_preco_regra_preco_minimo` — `AFTER INSERT OR UPDATE OR DELETE` em
  `roteiro_preco_regra`, chama `recalcular_preco_minimo_roteiro(id)`.
- `recalcular_precos_minimos_roteiros()` + `/api/cron/preco-minimo` (Vercel Cron, `10 3 * * *`,
  protegido por `CRON_SECRET`): a janela de 365 dias desliza com o calendário, então preços de alta
  temporada entram e datas fixas vencem. Sem esse job o "A partir de" envelheceria.
- Índice parcial `roteiro_preco_minimo_idx (preco_minimo) WHERE ativo = true`.

### 36.3 Exibição

> **Atualizado em 19/10/2026 (§49):** o card passou a exibir `preco_minimo_cliente` (com a taxa) ou,
> com data na busca, o preço da data (`roteiro_preco_exibicao`). O texto abaixo descreve a versão de
> 10/10.

`src/lib/precos-roteiro.ts` centraliza a exibição: `precoExibicaoRoteiro({ preco_minimo,
preco_minimo_modelo })` devolve `{ valor, unidade }` (ou `null` → "Consulte o preço") e
`formatarPreco` formata em BRL sem centavos. `RoteiroCardData` passou a carregar
`preco_minimo`/`preco_minimo_modelo` em lugar de `preco_base` + os quatro campos dos modelos, e o
card **sempre** mostra o rótulo "a partir de". Os SELECTs de `/buscar`, `/favoritos`,
`/embarcacoes/[id]/roteiros` e `lib/roteiros-top.ts` foram ajustados; `revisaoRoteiro`
(pré-visualização do painel) calcula o mínimo a partir dos modelos do formulário, com o mesmo
desempate.

`BookingCard` recebe `precoMinimoRoteiro`. Sem data escolhida, a aba Roteiro mostra "a partir de
R$ X" + "O preço varia conforme a data escolhida"; ao escolher a data, `getPrecoRoteiroNaData`
(`src/lib/precos-roteiro-actions.ts` → RPC `get_preco_roteiro`) traz o preço daquele dia e o texto
vira "Preço para a data selecionada". Por Diária e Por Pessoa têm valor fixo e não exibem "a partir
de".

### 36.4 Busca e checkout

`20261010e_buscar_roteiros_preco_minimo.sql`: a faixa `p_preco_min`/`p_preco_max` e a ordenação
`preco_asc`/`preco_desc` da RPC `buscar_roteiros` passaram de `preco_base` para `preco_minimo` — sem
isso um roteiro anunciado a R$ 800 ficaria fora de um filtro "até R$ 1.000". O marcador do mapa de
`/buscar` também usa `preco_minimo`. O filtro `p_modelos_preco` continua olhando
`preco_base IS NOT NULL` / `*_ativo`, que é o que indica o modelo configurado.

No checkout, `resolverAlvo` ganhou `data?: string` e o modelo Roteiro resolve o preço por
`precoRoteiroNaData(roteiroId, data, preco_base)` — wrapper da RPC `get_preco_roteiro` com fallback
em `preco_base` (sem data ou em erro da RPC). `/reservas/novo/page.tsx` usa a mesma resolução na
prévia, e `validarCupom`/`ConfirmarReserva` passaram a enviar `data` para o desconto incidir sobre o
preço do dia. `reserva.preco_base` continua sendo o snapshot do valor unitário cobrado.

**GRANTs:** `get_preco_roteiro` ganhou `GRANT EXECUTE ... TO anon, authenticated, service_role`
(nunca havia sido exposta na Data API) + `NOTIFY pgrst, 'reload schema'`.

---

## 37. Cadastros Auxiliares (admin) + filtro de busca por catálogo auxiliar (11/10/2026)

### 37.1 Painel admin — `/administrator/cadastros-auxiliares`

Tela de CRUD simples (id + nome) para os 3 catálogos auxiliares da embarcação — até aqui só
seedados por migration, sem interface de gestão: `acessorios` (§17.2), `comodidade` (§17) e
`equipamentos_seguranca` (§17.1). Item "CADASTROS AUXILIARES" adicionado ao `AdminSidebar`
(ícone `LayoutList`), entre "TIPOS" e "TERMOS DE USO". A rota herda o gate de admin do
`layout.tsx` de `/administrator/(admin)` — a própria página não precisa checar auth.

**UI:** `page.tsx` (server component) busca as 3 listas em paralelo e repassa para
`CadastrosAuxiliaresTabs` (client), que alterna entre 3 abas — Acessórios, Comodidades,
Equipamentos de Segurança — cada uma renderizando `EntidadeAuxiliarManager` (também genérico,
reutilizado 3×): campo "Adicionar" + busca local (a partir de 7 itens) + lista com edição inline
(trocar nome por um input, Enter salva, Esc cancela) e exclusão. Após qualquer mutação, o
componente chama `router.refresh()` para a página buscar a lista atualizada do servidor — mesmo
padrão de `AdminCuponsGrid`.

**Exclusão com aviso de vínculo:** a ligação com embarcação (`embarcacao_acessorios` etc.) é
`ON DELETE CASCADE`, então excluir um item do catálogo remove silenciosamente o vínculo de toda
embarcação que o tinha marcado. Para isso não passar despercebido, as actions de exclusão
(`excluirAcessorio`/`excluirComodidade`/`excluirEquipamentoSeguranca`) contam os vínculos antes de
apagar: sem `confirmado`, retornam `{ error: 'EM_USO', vinculos: N }` se N > 0; o client mostra um
`confirm()` com a contagem e, se aceito, repete a chamada com `confirmado: true`.

**Server actions:** `src/app/administrator/(admin)/cadastros-auxiliares/actions.ts` — 9 funções
(criar/atualizar/excluir × 3 entidades), cada uma com seu próprio `requireAdmin()` inline
(`checkRoleInDb(['admin'])`, mesmo padrão de `cupons/actions.ts`). Validação de nome compartilhada
(`validarNome`: trim, não vazio, máx. 80 caracteres) e tratamento do erro de UNIQUE
(`error.code === '23505'`) com mensagem amigável. Escrita nessas 3 tabelas é exclusiva do admin —
RLS de `comodidade`/`acessorios`/`equipamentos_seguranca` não libera INSERT/UPDATE/DELETE para
`anon`/`authenticated`, só `service_role` (usado pelas actions via `supabaseAdmin`).

**GRANTs:** `comodidade` foi criada na migration 007, antes da exigência de GRANTs explícitos do
Supabase, e nunca precisou de escrita pela aplicação. Migration `20261011b_grants_comodidade.sql`
acrescenta `GRANT SELECT, INSERT, UPDATE, DELETE ... TO anon, authenticated, service_role` —
necessário agora que o admin escreve na tabela (mesmo via `service_role`, que não ignora GRANT,
só RLS; ver AGENTS.md).

Seed de `acessorios` (20 itens) já existia desde a criação da tabela — migration
`20261011_acessorios.sql` (§17.2), nenhuma nova migration de seed foi necessária.

### 37.2 Busca — filtro por Acessórios e Equipamentos de Segurança (+ Comodidades nas duas abas)

**Antes:** `/buscar` só filtrava por Comodidades, e apenas na aba Embarcações — a aba Roteiros não
tinha filtro de catálogo auxiliar algum (`buscar_roteiros` nem recebia esses parâmetros).

**Agora:** os 3 catálogos (Comodidades, Acessórios, Equipamentos de Segurança) filtram as duas
abas. Como os 3 são atributos da **embarcação**, não do roteiro, o filtro na aba Roteiros resolve
via a embarcação vinculada (`roteiro.embarcacao_id`): um roteiro sem embarcação vinculada não
atende a nenhum desses filtros e cai fora da lista sempre que algum está ativo — mesma regra já
aplicada ao filtro de pessoas/capacidade.

**Banco** (`20261011c_buscar_filtros_catalogo_auxiliar.sql`, DROP + CREATE nas duas funções porque
a assinatura muda):
- `buscar_embarcacoes` ganha `p_acessorio_ids uuid[]` e `p_equipamento_seguranca_ids uuid[]` (já
  tinha `p_comodidade_ids` desde 20260812b). Mesma semântica E de antes: a embarcação precisa ter
  **todos** os ids informados.
- `buscar_roteiros` ganha `p_comodidade_ids`, `p_acessorio_ids` e `p_equipamento_seguranca_ids`,
  checando os vínculos de `r.embarcacao_id` nas 3 tabelas de ligação.
- Tipos das duas RPCs em `src/types/supabase.ts` corrigidos para refletir também os parâmetros que
  já existiam e estavam faltando ali (`p_comodidade_ids` em `buscar_embarcacoes`,
  `p_modelos_preco` em `buscar_roteiros`).

**Front:**
- `filtros.ts`: `parseComodidadeIds` generalizada para `parseIdsCsv` (reaproveitada pelos 3
  catálogos); `BuscaSearchParams` ganha `acessorios` e `equipamentos_seguranca` (mesmo formato CSV
  de ids que `comodidades` já usava).
- `src/components/busca/CamposFiltro.tsx` ganha `FiltroMultiSelect` — extrai a lógica que antes
  vivia inline em `FiltrosLaterais` só para Comodidades (busca local + "ver todas" + selecionados
  no topo) para um componente reutilizável, já que agora os 3 catálogos precisam dela.
- `FiltrosLaterais.tsx`: seção "Comodidades" deixa de ser exclusiva da aba Embarcações; novas
  seções "Acessórios" (ícone `Waves`) e "Equipamentos de Segurança" (ícone `ShieldCheck`), as 3
  usando `FiltroMultiSelect`. Contador de filtros ativos (`grupos`) e chips de
  `/buscar/page.tsx` seguem o mesmo padrão de "Comodidades: N".
- `/buscar/page.tsx`: comodidades/acessórios/equipamentos agora são buscados (`Promise.all`) e
  passados para `FiltrosLaterais` independente da aba; os dois `rpc()` (`buscar_embarcacoes` e
  `buscar_roteiros`) passam os 3 novos parâmetros; `catalogoAuxiliarAtivo` (true se qualquer um dos
  3 tiver seleção) substitui a checagem que antes só olhava `comodidadeIds.length` nos estados
  vazios e no botão "Limpar filtros" — agora válido nas duas abas.

---

## 38. Capitão obrigatório como única opção no cadastro de embarcação (12/10/2026)

### 38.1 UI — step "Informações" (painel)

O select "Capitão" do step "Informações" do cadastro/edição de embarcação, no painel
(`NovaEmbarcacaoForm.tsx` e `EditarEmbarcacaoForm.tsx`, ambos em
`src/app/painel/(gestao)/embarcacoes/`), teve as `<option>` **"Sem capitão (locatário pilota)"**
(`sem_capitao`) e **"Capitão opcional"** (`opcional`) removidas — restou só
**"Com capitão obrigatório"** (`com_capitao`). O estado inicial do cadastro novo
(`modalidade_capitao`) também passou de `'sem_capitao'` para `'com_capitao'`.

Mudança só de UI: o tipo `ModalidadeCapitao` (`src/types/supabase.ts`) e a coluna
`modalidade_capitao` no banco continuam aceitando os 3 valores — nada foi alterado em migration,
action (`actions.ts` dos dois formulários) ou nas telas públicas/admin que leem o campo
(`EmbarcacaoDetalheView`, `RoteiroDetalheView`, admin `embarcacoes/[id]/editar`). Embarcação
existente com `modalidade_capitao` igual a `sem_capitao`/`opcional` mantém o valor salvo até ser
editada; ao abrir essa embarcação no formulário de edição, o select não casa com nenhuma `<option>`
(fica em branco visualmente) até o gestor escolher "Com capitão obrigatório" e salvar.

---

## 39. Embarcação sem preço e disponibilidade próprios (12/10/2026)

Preço e disponibilidade passam a existir **só no roteiro**. Nada foi apagado do banco: as
estruturas da embarcação ficam sem uso pela aplicação (§15 e §15-B marcadas).

### 39.1 Cadastro/edição (painel e admin)

- `ETAPAS_EMBARCACAO`/`ETAPA_EMB` (`src/app/painel/(gestao)/embarcacoes/_components/etapasEmbarcacao.ts`):
  `informacoes 0 → detalhes 1 → localizacao 2 → fotos 3 → revisao 4`. `revisaoEmbarcacao` perdeu os
  args `diasOperacao`, `bloqueios`, `totalRegras` e `form.preco_base`, e os itens "Preço" e
  "Disponibilidade"; `card` sem `preco_base`.
- `NovaEmbarcacaoForm` / `EditarEmbarcacaoForm`: removidos preço base, regras (estado, UI,
  `PRECO_NIVEIS`, `TIPO_CONFIG`…), `DisponibilidadePicker`, `diasOperacao`/`bloqueios`. Prop
  `bloqueiosIniciais` e o campo `embarcacao_preco_regra` de `EmbarcacaoData` saíram do form de edição;
  as páginas de edição (painel e admin) não consultam mais `embarcacao_preco_regra` nem
  `embarcacao_disponibilidade_bloqueio` nem selecionam `preco_base`/`disponibilidade_dias_semana`.
- Actions: `CriarEmbarcacaoPayload`/`AtualizarEmbarcacaoPayload` sem `preco_base` e
  `disponibilidade_dias_semana` (o insert/update não toca nessas colunas — registros antigos mantêm
  o valor). Apagadas `criarRegra`, `salvarBloqueiosEmbarcacao` (nas duas actions) e `excluirRegra`.
- Pré-visualização: `montarPreviewEmbarcacao` sem `diasOperacao`/`bloqueios`/`preco_base`/
  `modalidade_capitao`/endereço; `PreviewDados` de embarcação = `{ tipo: 'embarcacao', embarcacao }`.

### 39.2 Site público

- `/embarcacoes/[id]` (`page.tsx`): `redirect` para `/embarcacoes/[id]/roteiros` com a mesma
  querystring.
- `EmbarcacaoDetalheView` reescrita: `EmbarcacaoDetalheDados = EmbarcacaoInfo & { id, embarcacao_imagens }`;
  props `{ embarcacao, roteiros: RoteiroCarouselItem[], voltarHref, ehDono }`. Usada por
  `/embarcacoes/[id]/roteiros` e por `PreviewReceptor` (`roteiros=[]`, `ehDono=false`).
- `EmbarcacaoBookingCard.tsx` e o órfão `src/app/embarcacoes/_components/EmbarcacaoCard.tsx` apagados.
- Chat com o dono: o CTA "Converse com o dono" foi para `EmbarcacaoDetalheView`;
  `/embarcacoes/[id]/chat` volta (e redireciona o próprio dono) para `/embarcacoes/[id]/roteiros`.
- `EmbarcacaoCardData` sem `preco_base`; `href` padrão `/embarcacoes/[id]/roteiros`.
  `getEmbarcacoesTopAvaliadas` (`EmbarcacaoTopCard`) e `/favoritos` não selecionam mais `preco_base`.

### 39.3 Reserva

- `/reservas/novo`: só `?roteiro=`. `CriarReservaInput`/`ValidarCupomInput`/`ResolverAlvoInput`
  com `roteiroId: string` obrigatório, sem `tipo`/`embarcacaoId`; `resolverAlvo` perdeu o ramo de
  embarcação; checagem de conflito sempre por `getDisponibilidadeRoteiro` (que já valida pela
  embarcação vinculada); insert com `tipo: 'roteiro'`. `ConfirmarReserva` recebe `roteiroId`.
- O enum/coluna `reserva.tipo` mantém `'embarcacao'` para o histórico; `getDatasReservadasEmbarcacao`
  segue em uso pelo painel (conflito de reservas antigas).

### 39.4 Busca

- Migration `20261012_buscar_embarcacoes_sem_preco_disponibilidade.sql`: DROP + CREATE de
  `buscar_embarcacoes` sem `p_data`, `p_flex`, `p_preco_min`, `p_preco_max` e sem as ordenações
  `preco_asc`/`preco_desc`. Nova assinatura:
  `(integer, numeric, numeric, numeric, integer, integer, integer, uuid, numeric, numeric, text, uuid[], uuid[], uuid[])`
  + `GRANT EXECUTE` para `anon, authenticated, service_role` + `NOTIFY pgrst, 'reload schema'`.
  Tipos atualizados em `src/types/supabase.ts`.
- `src/app/buscar/_lib/filtros.ts`: `ordenacoesDaAba(abaEmbarcacao)`; `normalizarOrdenacao(valor, abaEmbarcacao)`
  e `contarFiltrosAvancados(params, abaEmbarcacao)` ganharam o segundo argumento (preço não conta na
  aba Embarcações). `OrdenarSelect` recebe `abaEmbarcacao`.
- `FiltrosLaterais`: seções "Data" e "Faixa de preço" só na aba Roteiros (também fora da contagem
  de filtros ativos). `/buscar/page.tsx`: chamada da RPC sem os 4 params, chips de data/preço só na
  aba Roteiros, ponto do mapa da embarcação com `preco: null`, botão do estado vazio "Limpar duração".

---

## 40. Bloqueio de datas em lote no calendário de disponibilidade do roteiro (12/10/2026)

> **Substituído em 17/10/2026 (§48):** `DisponibilidadePicker` foi removido; fechar/abrir dias (um, vários,
> período, mês) é feito no `CalendarioPrecos` da etapa "Preço e disponibilidade".

`DisponibilidadePicker` (`src/components/painel/DisponibilidadePicker.tsx`) — mesma interface de
props; nada muda nas actions (`salvarBloqueiosRoteiro` continua substituindo o conjunto) nem no
banco (`roteiro_disponibilidade_bloqueio`, uma linha por data).

- **Datas como string ISO** (`'yyyy-mm-dd'`) com aritmética em UTC (`somarDias`, `intervalo`,
  `diaDaSemana`); "hoje" via `hojeISO()` (`src/lib/datas.ts`, fuso de Brasília). Datas passadas
  nunca são bloqueadas/liberadas pelas ações em lote (`aplicar` filtra `d >= hoje`).
- **Modo de seleção** (segmented control no topo do card): `dia` (padrão, comportamento anterior —
  clique alterna um dia; dias fora de operação desabilitados) e `periodo`.
- **Modo período:** 1º clique fixa `inicio`; o 2º aplica a ação a todo o intervalo
  `[min, max]` (pode trocar de mês entre os cliques). A ação é **bloquear**, ou **liberar** se o dia
  inicial já estava bloqueado. Prévia ao passar o mouse (vermelho = bloquear, verde = liberar),
  faixa de dica com "Cancelar" e `Esc` cancela. Dias fora de operação podem ser início/fim e entram no
  intervalo (ficam gravados — não têm efeito enquanto o dia da semana não opera, mas mantêm o
  período contínuo se a operação mudar).
- **Atalho do mês visível:** "Bloquear \<mês\> inteiro" grava todos os dias futuros do mês
  (incluindo fora de operação); vira "Liberar \<mês\> inteiro" quando todos os dias **reserváveis**
  (futuros e em operação) já estão bloqueados. Desabilitado se o mês não tem dia reservável.
- **Lista de bloqueios agrupada** (`agruparConsecutivas`): datas consecutivas viram um chip
  "20/10 – 10/11/2026 · 22 dias" (o X remove o intervalo inteiro); contador total e
  "Limpar todas" quando há mais de um grupo.
- **Resumo para conferência** (coluna à direita do calendário em `lg+`, abaixo dele no celular;
  `aria-live="polite"`), derivado só das props — atualiza a cada clique:
  - *Disponível para reservas:* dias de operação em texto (`descreverDiasSemana`: semana começando
    na segunda, 3+ dias seguidos viram "sexta a domingo"), "a partir de hoje, sem data final" e as 4
    próximas datas livres (varre até 400 dias; sem nenhuma, aviso em âmbar).
  - *Indisponível na plataforma:* dias da semana sem operação + períodos bloqueados **futuros**
    agrupados (até 6, depois "+ N outros períodos"); por período mostra quantos dias de operação são
    de fato afetados, ou "Sem efeito" quando o período cai só em dias que não operam.

---

## 41. Antecedência máxima de reserva do roteiro — 3 meses (12/10/2026)

> **Atualizado em 17/10/2026 (§48):** a janela é por roteiro (`roteiro.janela_reserva_meses`: 3/6/9/12,
> padrão 3). `MESES_ANTECEDENCIA_RESERVA` virou só o padrão; `dataMaximaReservaISO(meses, hoje?)`. O site
> e o checkout validam pela função SQL `roteiro_periodo_indisponivel`; o `DatePicker` deixou de ser usado
> no card de reserva (substituído por `CalendarioReserva`).

- **Regra única** em `src/lib/datas.ts` (client-safe): `MESES_ANTECEDENCIA_RESERVA = 3` e
  `dataMaximaReservaISO(meses?)` → `hojeISO()` (Brasília) + N meses, dia ajustado ao último dia do
  mês quando não existe (30/11 + 3 → 28/02). Ex.: hoje 12/10/2026 → última data 12/01/2027.
- **`DatePicker`** (`src/components/home/search/DatePicker.tsx`): nova prop opcional
  `dataMaxima?: Date`. Dias depois dela ficam desabilitados (mesmo estilo de data passada, `title`
  "Reservas abertas até dd/mm/aaaa"); a seta "próximo" desabilita quando o 2º mês exibido é o mês da
  data máxima; o cabeçalho mostra "Reservas abertas até dd/mm/aaaa". Sem a prop, nada muda — a busca
  (home/`/buscar`) continua sem limite.
- **`BookingCard`** (`/roteiros/[id]`): passa `dataMaxima`; `initialData` vinda da busca além do
  limite é descartada; `handleReserve` recusa data além do limite com mensagem.
- **Servidor:** `/reservas/novo/page.tsx` redireciona para `/roteiros/[id]` quando `data >
  dataMaximaReservaISO()` (o detalhe descarta a data); `criarReserva` recusa com erro. O check-in é
  o que conta — no modelo Por Diária o check-out pode passar do limite.

---

## 42. Lista de embarcações do painel — título, coluna Roteiros e atalho "Criar roteiro" (12/10/2026)

- `src/app/painel/(gestao)/embarcacoes/page.tsx`: título **"Gestão de Embarcações"** (era "Vessel
  Directory"); subtítulo sem "disponibilidade" (não existe mais na embarcação, §39).
- `EmbarcacoesGrid`:
  - Nova coluna **Roteiros** entre Capacidade e Ações — `item.roteiro.length` (embed já existente,
    conta roteiros ativos e inativos), pill ciano "N roteiro(s)" com os nomes no `title`, ou
    "Nenhum". `SortKey` ganhou `'roteiros'`.
  - Ação **"Visualizar" (olho, sem função) removida**; no lugar, **"Criar roteiro com esta
    embarcação"** (ícone `MapPinPlus`) → `/painel/roteiros/novo?embarcacao=<id>`. Embarcação não
    ativa mostra o ícone desabilitado (o cadastro de roteiro só lista embarcações `ativo`).
  - **19/10/2026:** pill "N roteiro(s)" virou `<Link href="/painel/roteiros">` (tabela e lista
    mobile; hover com sublinhado e `bg-cyan-100`; nomes continuam no `title`). Tooltip local `Dica`
    (CSS puro: `group/dica` + `group-hover`/`group-focus-within`, `role="tooltip"`, fundo
    `#0B2447`, seta, abre à esquerda do ícone e dentro da altura da linha para não ser cortado pelo
    `overflow-x-auto` da tabela) no ícone de criar roteiro — texto `DICA_CRIAR_ROTEIRO` = "Crie um
    Roteiro a partir desta embarcação" (também no `aria-label`) — e no ícone desabilitado ("Solicite
    a reativação da embarcação para criar um roteiro com ela", `aria-disabled`). O `title` nativo
    saiu desses dois ícones. Verificado em rota temporária (removida): links, tooltip visível no
    hover e no foco, oculto sem hover.
- `/painel/roteiros/novo/page.tsx` lê `searchParams.embarcacao` e repassa `embarcacaoInicialId` ao
  `NovoRoteiroForm`, que inicia com `embarcacao_id` preenchido e herda a capacidade da embarcação
  (mesma regra de `setEmbarcacao`). Id fora da lista de embarcações ativas do gestor é ignorado.
- **Admin** (`/administrator/embarcacoes`, `AdminEmbarcacoesGrid`): mesma coluna **Roteiros** (pill
  "N roteiro(s)" com nomes no `title`, ou "Nenhum"), a partir do embed `roteiro ( id, nome )` que a
  página já carregava. **Não ordenável** — a ordenação do admin é server-side (`SORT_COLUMNS`) e só
  cobre colunas da própria tabela `embarcacao`.

---

## 43. Remoção do modelo de cobrança "Por Pessoa" (12/10/2026)

- **Banco:** migration `20261012b_desativar_modelo_por_pessoa.sql` faz
  `UPDATE roteiro SET preco_pessoa_ativo = false WHERE preco_pessoa_ativo` — dispara
  `trg_roteiro_preco_minimo` e recalcula `preco_minimo`/`preco_minimo_modelo`. Sem DROP: colunas
  `preco_pessoa_*`, enum `'pessoa'` em `reserva.modalidade_preco`, `calcular_preco_minimo_roteiro` e
  o ramo `'pessoa'` de `buscar_roteiros` continuam, inertes. `src/types/supabase.ts` inalterado.
- **Painel:** `NovoRoteiroForm`/`EditarRoteiroForm` sem o bloco Por Pessoa (estado, UI, payload);
  `CriarRoteiroPayload`/`AtualizarRoteiroPayload` sem `preco_pessoa_*` e sem as validações do modelo;
  insert/update não tocam mais nessas colunas. `revisaoRoteiro` (`etapasRoteiro.ts`) e
  `montarPreviewRoteiro` sem Por Pessoa; páginas de edição (painel/admin) não selecionam as colunas.
- **Disponibilidade (`src/lib/reservas.ts`):** `getDisponibilidadeRoteiro` (com
  `vagasPessoaOcupadas`) virou `getDatasOcupadasRoteiro({ roteiroId, embarcacaoId }) → string[]` —
  toda reserva que ocupa data trava o dia (ou intervalo). `haConflitoReservaRoteiro` recebe só
  `{ roteiroId, embarcacaoId, dataReserva, dataFimReserva }` (agendamentos atualizados).
- **Site:** `RoteiroDetalheDados` sem `preco_pessoa_*`; `RoteiroDetalheView` sem
  `vagasPessoaOcupadas`; `BookingCard` com `Modalidade = 'roteiro' | 'diaria'` e limite de pessoas
  = `capacidadeMaxima(capacidade)`; `/roteiros/[id]` usa `getDatasOcupadasRoteiro`.
- **Reserva:** `src/app/reservas/novo/actions.ts` exporta
  `ModalidadeReserva = Exclude<ReservaModalidadePreco, 'pessoa'>`, usado em `CriarReservaInput`,
  `ValidarCupomInput`, `ResolverAlvoInput` e `ConfirmarReserva`; `resolverAlvo` sem o ramo pessoa
  (grupo mínimo, vagas). A página ignora `?modalidade=pessoa` (cai em `roteiro`).
- **Busca:** `MODELOS_PRECO` = `roteiro`, `diaria` (`parseModelosPreco` descarta `pessoa` vindo da URL).
- **Mantido para histórico:** rótulos de `'pessoa'` em `agendamentos/[id]`, `ReservaAcoes`,
  `pedidos/_lib/rotulos.ts`, `emails/reserva-solicitada.ts`, `pagamentos/valores.ts` e
  `precos-roteiro.ts` (unidade `/pessoa`).

---

## 44. Upload de fotos (embarcação e roteiro) — envio antes de salvar, erros claros, mínimo de 1 foto (12/10/2026)

### 44.1 Fluxo no salvar (4 formulários: `NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`, `NovoRoteiroForm`, `EditarRoteiroForm`)

1. Validações dos campos; **sem foto → erro** `MENSAGEM_SEM_FOTOS` e vai para a etapa Fotos.
2. **Envia as fotos novas primeiro** (`enviarFotosNovas`, `src/lib/galeria-upload.ts`). Cada item
   passa por `status: 'uploading' → 'done' | 'error'` com `erro` (mensagem) e `urlEnviada`. Com
   qualquer falha: `mensagemFalhaEnvio(n)`, volta para a etapa Fotos e **nada é salvo**. Numa nova
   tentativa, fotos já enviadas (`urlEnviada`) não sobem de novo.
3. Cadastro **novo**: o id do registro é gerado no navegador (`crypto.randomUUID()`, guardado num
   `useRef` entre tentativas) e as fotos sobem para a pasta dele antes de o registro existir. Depois
   `criarEmbarcacao`/`criarRoteiro` recebem `id` + `imagens: ImagemNovaPayload[]`
   (`{ url, titulo, principal, ordem }`), validam (`prepararImagensNovas`: mínimo 1, URL do bucket,
   exatamente uma principal), inserem o registro **com esse id** e as linhas de `*_imagens`; se as
   fotos não puderem ser registradas, o registro é apagado (rollback) e a action devolve erro.
   Id duplicado (`23505`) → mensagem de "já cadastrado".
4. **Edição**: após o envio, segue o fluxo de antes (atualizar dados, excluir removidas, atualizar
   título/ordem/principal) e registra as novas com `salvarImagem`/`salvarImagemRoteiro` usando a
   URL já enviada. Se o registro de alguma falhar (erro de banco), mostra erro e não redireciona.
5. `salvarImagem`/`salvarImagemRoteiro` recusam URL fora do bucket (`ehUrlDoStorage`).

### 44.2 Envio direto ao R2 com URL assinada (sem passar pela Vercel)

A Vercel limita o corpo de requisição de funções a 4,5 MB (413). Por isso o arquivo **não passa pela
rota**: o navegador envia direto ao bucket R2 por uma URL assinada. Fluxo por foto
(`enviarImagem`, `src/lib/galeria-upload.ts`):

1. `POST /api/painel/{embarcacoes|roteiros}/upload` `{ acao: 'preparar', entidadeId, nome, tipo, tamanho }`
   → `{ uploadUrl, key }`. O servidor valida sessão, papel, permissão no registro, tipo (JPG/PNG/WEBP)
   e tamanho (≤ 20 MB) e assina um `PutObjectCommand` com **`content-length` e `content-type`
   assinados** (`signableHeaders`), válido por 10 min — um PUT com outro tamanho ou tipo recebe 403
   do R2 (testado).
2. `PUT uploadUrl` direto no R2 via `XMLHttpRequest` (header `Content-Type` = tipo do arquivo), com
   progresso (`GaleriaItem.progresso`, barra + % na miniatura).
3. `POST …/upload` `{ acao: 'confirmar', entidadeId, key }` → `{ publicUrl }`. O servidor confere que a
   key é da pasta do registro, lê `bytes=0-15` do objeto e valida a assinatura binária (JPG/PNG/WEBP)
   e o tamanho; se inválido, **apaga o objeto** e devolve erro.

Mensagens de falha: rede/CORS ("não foi possível enviar ao armazenamento…"), 403 no PUT (link
expirado/recusado), timeout, 401 (sessão), `{ error }` da rota. A otimização forçada de fotos > 4 MB
foi removida — as fotos sobem no tamanho original (até 20 MB). Removidos também a rota órfã
`/api/painel/embarcacoes/presigned-url` e `buildR2Key`.

`validarImagem(file)` (ao adicionar no `GaleriaImagensEditor`) continua barrando HEIC/HEIF, tipo
fora de JPG/PNG/WEBP, arquivo vazio, acima de 20 MB e imagem que não decodifica.

**Pré-requisito — CORS do bucket R2** (`boatzy-prod`, aplicado em 12/10/2026 via `PutBucketCors`):
`AllowedOrigins` = `https://boatzy.app`, `https://www.boatzy.app`, `http://localhost:3000`,
`http://localhost:3001`; `AllowedMethods` = GET/PUT/POST/DELETE; `AllowedHeaders` = `content-type`;
`ExposeHeaders` = `ETag`; `MaxAgeSeconds` = 3600. Outra origem (ex.: deploy de preview `*.vercel.app`
ou novo domínio) precisa ser incluída — senão o navegador bloqueia o PUT no preflight e a foto falha
com "não foi possível enviar ao armazenamento de imagens". Testado: PUT de 23 MB pelo navegador → 200.

### 44.3 Servidor — `src/lib/upload-imagem-server.ts` (`processarUploadImagemGaleria`)

Rotas `/api/painel/embarcacoes/upload` e `/api/painel/roteiros/upload` são wrappers dele (JSON, sem
arquivo). Registro existente: dono **ou admin**; inexistente (cadastro novo, id gerado no navegador):
pasta do próprio usuário. Key `{embarcacoes|roteiros}/{ownerId}/{id}/{8 chars aleatórios}-{nome}` —
arquivos com o mesmo nome não se sobrescrevem. Falha no R2 → 502 com mensagem.

### 44.4 `GaleriaImagensEditor`

- `GaleriaItem` ganhou `erro?`, `urlEnviada?` e `progresso?`; prop `onError` removida (recusas aparecem no próprio
  editor: lista "N arquivos não foram adicionados" com nome + motivo, fechável).
- Item com erro: borda vermelha + "Não enviada (arquivo): motivo"; a linha continua editável e
  removível (só fica travada durante o envio). Resumo "N fotos não foram enviadas" acima da lista.
- Contador: vermelho sem fotos ("Obrigatório: pelo menos 1"), âmbar de 1 a 4 ("X de 5 recomendadas —
  não impede salvar"), verde com 5+. Constantes `FOTOS_MINIMAS = 1` e `FOTOS_RECOMENDADAS = 5` em
  `src/lib/upload.ts` (usadas também na Revisão, onde 0 fotos agora é `erro`).

## 45. Pipeline de aprovação de publicações — embarcação, roteiro e anúncio de venda (13/10/2026)

Só o admin publica. Migrations: `20261013_publicacao_status_enum.sql` (valores de enum, separada porque
o Postgres não usa valor novo de enum na mesma transação), `20261013b_publicacao_pipeline.sql` (pipeline)
e `20261013c_rls_service_role_all_restrito.sql` (correção de segurança, ver 45.8). **Aplicar as três, em
ordem, antes do deploy do código.**

### 45.1 Status

| Entidade | Enum | Valores |
|---|---|---|
| `embarcacao.status` | `publicacao_status` (ex-`embarcacao_status`, renomeado) | `em_analise`, `retorno`, `ativo`, `inativo`, `em_manutencao` |
| `roteiro.status` (nova) | `publicacao_status` | idem |
| `anuncio_venda.status` | `anuncio_venda_status` | `em_analise`, `retorno`, `ativo`, `pausado`, `vendido`, `cancelado` |

Rótulo do `retorno` na interface: **"Devolvido"** desde 01/11/2026 (`STATUS_INFO`; o valor no banco não mudou).
Aprovação de embarcação exige o documento de inscrição em dia e conferido — §95.11.

Default das três: `em_analise`. TS: `PublicacaoStatus` (`EmbarcacaoStatus` é alias) e `AnuncioVendaStatus`
em `src/types/supabase.ts`.

**`roteiro.ativo` passou a ser derivado** (trigger `publicacao_2_deriva_ativo` + `publicacao_propaga_roteiros`
na embarcação): `ativo = status = 'ativo' AND (embarcacao_id IS NULL OR embarcação.status = 'ativo')`. É o
"visível no site"; as RPCs de busca e as páginas públicas continuam filtrando `ativo = true`. Escrita direta
em `ativo` é sobrescrita. O cascade manual das server actions foi removido.

Índice único de anúncio vigente por embarcação agora cobre `em_analise, retorno, ativo, pausado`.

### 45.2 Colunas de controle (nas 3 tabelas)

`status_alterado_em`, `enviado_analise_em` (fila/SLA), `aprovado_em`, `aprovado_por` (FK users),
`primeira_aprovacao_em`, `revisao` (nº de envios para análise), `snapshot_aprovado jsonb` (campos sensíveis
na última aprovação). Índices parciais `*_fila_analise_idx (enviado_analise_em) WHERE status='em_analise'`.

### 45.3 Matriz de transições (`publicacao_tipo_transicao`, espelhada em `src/lib/publicacao/config.ts`)

Embarcação / roteiro:

| Papel | De → Para | Tipo do evento |
|---|---|---|
| gestor | `retorno` → `em_analise` | `envio_analise` |
| gestor | `inativo`/`em_manutencao` → `em_analise` | `reativacao` |
| gestor | `ativo` → `em_analise` | `edicao_sensivel` (automático, ver 45.5) |
| gestor | `em_analise`/`retorno`/`ativo`/`em_manutencao` → `inativo` | `inativacao` |
| gestor | `ativo` → `em_manutencao` | `manutencao` |
| admin | `em_analise` → `ativo` | `aprovacao` |
| admin | `em_analise` → `retorno` | `retorno` (observação obrigatória) |
| admin | `em_analise`/`retorno`/`ativo`/`em_manutencao` → `inativo` | `moderacao` (observação obrigatória) |

Anúncio: gestor `retorno→em_analise` (`envio_analise`), `pausado→em_analise` (`reativacao`),
`ativo→em_analise` (`edicao_sensivel`), `ativo→pausado` (`pausa`), `ativo|pausado→vendido` (`venda`),
`em_analise|retorno|ativo|pausado→cancelado` (`cancelamento`); admin `em_analise→ativo` (`aprovacao`),
`em_analise→retorno` (`retorno`), `em_analise|retorno|ativo→pausado` (`moderacao`). Gestor nunca chega
a `ativo`.

### 45.4 Funções SQL (EXECUTE só para `service_role`)

- `transicionar_publicacao(p_entidade, p_id, p_para, p_ator_id, p_ator_papel, p_observacao?, p_observacao_interna?, p_campos?) → jsonb`
  — porta única. `SELECT … FOR UPDATE`; gestor precisa ser o `owner_id`; valida a matriz; exige observação
  em `retorno`/`moderacao`; atualiza status + controle (`em_analise` → `enviado_analise_em`, `revisao+1`;
  `aprovacao` → `aprovado_em/por`, `primeira_aprovacao_em`, `snapshot_aprovado`); grava `publicacao_evento`.
  Erros: `entidade_invalida`, `papel_invalido`, `registro_nao_encontrado`, `sem_permissao`,
  `status_inalterado`, `transicao_invalida`, `observacao_obrigatoria` (traduzidos em `src/lib/publicacao/server.ts`).
- `publicacao_snapshot(entidade, id) → jsonb` — campos sensíveis normalizados (trim, vazio = NULL, CEP só
  dígitos; fotos = conjunto de URLs ordenado; paradas na ordem). Chaves: embarcação `nome, descricao,
  embarcacao_tipo_id, modalidade_capitao, capacidade, comprimento, comprimento_unidade, quartos, banheiros,
  tripulacao, localizacao{…}, fotos`; roteiro `nome, descricao, origem, destino, embarcacao_id,
  duracao_horas, paradas, fotos`; anúncio `fabricante, ano_modelo, ano_fabricacao, descricao_venda`.
- `publicacao_campos_alterados(entidade, id) → text[]` — chaves que diferem do `snapshot_aprovado`
  (NULL = nunca aprovado).
- `publicacao_verificar_edicao(entidade, id, ator_id, ator_papel) → text[]` — ver 45.5.

### 45.5 Edição sensível

Toda server action que grava campo sensível chama `verificarEdicaoSensivel` no fim: `atualizarEmbarcacao`,
`excluirImagem`, `salvarImagem`, `atualizarRoteiro`, `salvarParadasRoteiro` (novo e editar),
`excluirImagemRoteiro`, `salvarImagemRoteiro`, `atualizarAnuncio` (e a embarcação, se o anúncio gravou o tipo).
Regras de `publicacao_verificar_edicao`:
- status `ativo` + papel `gestor` + campos alterados → `transicionar_publicacao(… 'em_analise' …, p_campos)`;
- status `ativo` + papel `admin` → atualiza `snapshot_aprovado` (edição do admin já é aprovada);
- status `em_analise` + `gestor` e último evento `edicao_sensivel` → só atualiza `campos_alterados` desse
  evento (as várias actions de um mesmo salvamento — dados, fotos, paradas — consolidam a lista);
- demais: no-op.
No cliente, `EditarEmbarcacaoForm`/`EditarRoteiroForm`/`AnuncioForm` detectam os mesmos campos e, se
`avisarNovaAnalise` (registro ativo e quem edita não é admin), abrem `ConfirmarNovaAnaliseModal` antes de salvar.
`AvisoStatusPublicacao` (props novas: `ehAdmin?: boolean`) renderiza, quando `status === 'ativo'`, um callout fixo no topo
da edição: para gestor (âmbar) lista os campos sensíveis da entidade (`AVISO_EDICAO`) e os que salvam direto; para
admin (`ehAdmin`, cinza) informa que a edição já nasce aprovada. As páginas de embarcação e roteiro passam `ehAdmin={isAdmin}`;
o anúncio de venda é só do gestor.

### 45.6 Timeline — `publicacao_evento`

`id, embarcacao_id | roteiro_id | anuncio_venda_id (exatamente um — CHECK num_nonnulls), owner_id, tipo
(criacao, envio_analise, reativacao, edicao_sensivel, aprovacao, retorno, moderacao, inativacao,
manutencao, pausa, venda, cancelamento, migracao), status_anterior, status_novo, observacao (visível ao
gestor), observacao_interna (só admin), campos_alterados text[], ator_id, ator_papel (gestor|admin|sistema),
created_at`. RLS habilitada **só com policy de service_role**: toda leitura passa pelo servidor
(`listarTimeline(entidade, id, { incluirInterna })`), que omite a observação interna e mostra o admin como
"Equipe Boatzy" para o gestor.

### 45.7 Triggers

- `publicacao_1_insert` (BEFORE INSERT, 3 tabelas): força `status='em_analise'`, `revisao=1`,
  `enviado_analise_em=now()` e zera os campos de aprovação — ignora o status enviado.
- `publicacao_evento_criacao` (AFTER INSERT): evento `criacao`.
- `publicacao_1_protege` (BEFORE UPDATE): bloqueia mudança de `status` ou das colunas de controle fora de
  `transicionar_publicacao`/`publicacao_verificar_edicao` (flag de transação `boatzy.transicao_publicacao`).
  Erro `status_protegido` (P0001). Fecha a brecha do `owner_update_own` via chave pública.
- `publicacao_2_deriva_ativo` (roteiro) e `publicacao_propaga_roteiros` (embarcação) — 45.1.

### 45.8 RLS

- `embarcacao.public_read`: `primeira_aprovacao_em IS NOT NULL OR owner OR admin` — cadastro nunca aprovado
  não é lido pela chave pública; os já publicados continuam legíveis (joins de reservas/chat/favoritos). As
  telas públicas filtram `status = 'ativo'` explicitamente.
- `20261013c`: `ALTER POLICY service_role_all … TO service_role` em 16 tabelas (`users`, `user_roles`,
  `usuario_taxa`, `taxa_plataforma`, `estados`, `municipios`, `embarcacao*`, `comodidade`, `acessorios`,
  `equipamentos_seguranca` e vínculos). Sem `TO`, a policy valia para PUBLIC (leitura/escrita total com a
  chave anon, inclusive auto-atribuição de `admin`).
- `podeGerenciarRoteiro` (`roteiros/novo/actions.ts`): `criarRegraRoteiro`, `salvarCatalogoRoteiro` e
  `salvarParadasRoteiro` passaram a exigir dono ou admin.

### 45.9 Código

- `src/lib/publicacao/config.ts` (client-safe): tipos, `STATUS_INFO` (rótulo/cores/descrição),
  `TIPO_EVENTO_LABEL`, `CAMPO_SENSIVEL_LABEL`, `tipoTransicao` (espelho), `acoesGestor(entidade, status)`.
- `src/lib/publicacao/server.ts` (server-only): `transicionarPublicacao`, `verificarEdicaoSensivel`,
  `camposAlteradosDesdeAprovacao`, `listarTimeline`, `ultimaDecisaoAdmin`, `contarPendentesAnalise`,
  `contarPorStatus`.
- `src/lib/publicacao/actions.ts` (server actions): `alterarStatusPublicacao(entidade, id, para, mensagem?)`
  (gestor; papel `gestor`, posse validada no banco), `decidirPublicacaoAdmin({ entidade, id, decisao:
  'aprovar'|'devolver'|'moderar', observacao, observacaoInterna })` (admin; e-mail ao gestor via `after()`),
  `contarReservasFuturas(entidade, id)` (reservas pendente/aguardando_pagamento/confirmada a partir de hoje).
- `src/lib/emails/publicacao-decisao.ts`: `notificarGestorDecisaoPublicacao` (aprovação/retorno/moderação;
  nunca envia a observação interna).
- Componentes `src/components/publicacao/`: `StatusPublicacaoBadge`, `AcoesStatusGestor` (modo `grid` |
  `pagina`; modal com mensagem opcional, roteiros afetados e reservas futuras), `AvisoStatusPublicacao`
  (faixa do topo da edição), `TimelinePublicacao`, `ConfirmarNovaAnaliseModal`, `PainelDecisaoAdmin`,
  `FiltroStatusPublicacao` (abas `?st=`), `RevisaoAdmin` (cabeçalho, campos alterados, galeria, dados).
- Removidas: `alternarStatusEmbarcacao`, `alternarStatusRoteiro`, `alternarStatusEmbarcacaoAdmin`,
  `alternarStatusRoteiroAdmin`, `alterarStatusAnuncio` (e os arquivos `actions.ts` que só as continham).

### 45.10 Rotas

- Painel: listagens com badge + "Alterar"; edição de embarcação/roteiro/anúncio com `AvisoStatusPublicacao`
  + timeline; dashboard com alerta de devolvidos/em análise. Roteiro novo/edição lista embarcações não
  inativas (+ a vinculada).
- Administrator: `/administrator/embarcacoes`, `/roteiros` (abas `st`, padrão `em_analise` quando há fila,
  ordenada por `enviado_analise_em` asc), **`/administrator/vendas`** (novo, até 100 por aba), revisão em
  `/administrator/{embarcacoes|roteiros|vendas}/[id]`; contador por item no `AdminSidebar` (prop
  `pendentes` vinda do layout) e card "Fila de análise" no dashboard.

### 45.11 Migração de dados

Status mantidos; roteiro com `ativo=false` só por causa da embarcação desativada vira `status='ativo'`
(reaparece quando a embarcação voltar, como no cascade antigo); demais `ativo=false` → `inativo`. Todos os
registros existentes recebem `aprovado_em = primeira_aprovacao_em = created_at`, `snapshot_aprovado` atual e
um evento `migracao`.

### 45.12 Teste

Validado em Postgres local (PGlite) aplicando as 83 migrations com dados legados: matriz completa (válidas e
inválidas por papel), observação obrigatória, bloqueio de UPDATE direto (service role e gestor via RLS),
edição sensível (gestor devolve, admin atualiza snapshot, consolidação de campos), derivação/propagação de
`roteiro.ativo`, ciclo do anúncio e índice de vigente, RLS de leitura e permissões das funções.
Observação: `embarcacao.banheiros`/`tripulacao` existem em produção mas não em nenhuma migration
(drift pré-existente).

---

## 46. Calendário de preços do roteiro — painel do gestor (13/10/2026)

Só painel (`/painel/roteiros/novo`, `/painel/roteiros/[id]/editar` e a edição do admin, que reaproveita o form). **Sem migration, sem endpoint novo e sem mudança no site do cliente.**

### 46.1 Resolvedor em TypeScript — `src/lib/precos-calendario.ts` (puro, client-safe)

- `resolverPrecoNaData(precoBase, regras, 'AAAA-MM-DD') → { valor, origem, regra, concorrentes }` é **espelho** da função SQL `get_preco_roteiro` (§33/§36/§47), que continua sendo a fonte da verdade do site e do checkout. Precedência desde 16/10/2026 (§47): `data_fixa` (data específica) vence sempre > **maior `valor`** entre `periodo_anual` (cruza o ano) e `dia_semana` > `preco_base`; regra `ativo=false` é ignorada. Existe só para mostrar o efeito das regras **antes de salvar**. Se a precedência mudar no SQL, mudar aqui.
- Tipos/conversores: `RegraPreco`, `regraDeBanco` (linha de `roteiro_preco_regra`), `regraDeFormulario`/`previaDeFormulario` (regra digitada; `null` até ficar calculável).
- `decomporPreco(preco, taxaPercent) → { voceRecebe, taxaPercent, taxaValor, clientePaga }` usa `calcularValoresPedido` (`lib/pagamentos/valores.ts`): comissão = `round(preço × taxa%)` somada ao preço; o gestor recebe o preço integral (decisão D7).
- Datas em ISO com aritmética UTC (`somarDiasISO`, `diaDaSemanaISO`, `intervaloISO`); "hoje" via `hojeISO()` (fuso de Brasília).

### 46.2 Data específica (preço de um dia) — antes "Ajuste manual"

Reutiliza `roteiro_preco_regra`: regra `tipo='data_fixa'`, `nome='Data específica'` (`NOME_DATA_ESPECIFICA`; até 16/10/2026 `'Ajuste manual'`), `data_inicio..data_fim` (um dia ou intervalo de dias seguidos de mesmo valor) e `prioridade=100` (`PRIORIDADE_DATA_ESPECIFICA`; as demais regras usam 0). Desde §47 **toda** regra `data_fixa` é data específica (só o calendário cria esse tipo), sem depender de nome/prioridade. Funções: `ehDataEspecificaBanco` (`tipo === 'data_fixa'`), `ajustesDeBanco` (regras → `Record<data, valor>`; sobrepostas resolvem como no SQL), `compactarAjustes` (mapa → intervalos), `ajustesComoRegras`.

Nos forms, os ajustes ficam em estado `ajustes: Record<string, number>`, **fora** da lista "Regras salvas" (aparecem como chips no calendário). No salvar: `NovoRoteiroForm` cria uma regra por intervalo compactado; `EditarRoteiroForm` só mexe se mudaram — apaga as regras de ajuste salvas (`excluirRegraRoteiro`) e recria os intervalos (`criarRegraRoteiro`). Preço não é campo sensível do pipeline de aprovação (§45): ajustar não devolve o roteiro para análise.

### 46.3 Componente — `src/components/painel/CalendarioPrecos.tsx` (`'use client'`)

Props: `precoBase: number|null`, `regras: RegraPreco[]` (sem ajustes), `ajustes`, `onAjustesChange`, `diasOperacao: number[]`, `bloqueios: string[]`, `datasOcupadas: string[]`, `taxaPercent: number`, `previaRegra?: RegraPreco|null`, `previaTitulo?: string` (ver §46.6).

- Janela de 365 dias a partir de hoje (a mesma do `preco_minimo`, §36). Dia desabilitado: passado, fora da janela, reservado, bloqueado ou fora dos dias de operação.
- Modos de seleção "Dia a dia" (toggle múltiplo) e "Período" (início/fim, como o `DisponibilidadePicker`); painel do dia com regra aplicada, campo de preço, "Aplicar preço" (se igual ao automático, remove o ajuste) e "Automático".
- Quadro "Você recebe × Cliente paga" (valor digitado ou preço do dia; sem seleção, exemplo com o preço base).
- Prévia da regra em edição: destaca as datas em que ela vence e conta as que continuam com o preço atual, separando o motivo (`comDataEspecifica` / `comPrecoMaior`, §47).

### 46.3b Indicador de rolagem — `src/components/painel/IndicadorRolagem.tsx`

Props `{ alvoId, ativo, rotulo }`. Botão `fixed` (acima do `RodapeEtapas`, `bottom-28`) com seta animada (`motion-safe:animate-bounce`). Um `IntersectionObserver` (`rootMargin: '0px 0px -25% 0px'`) mostra o botão só enquanto o alvo está **abaixo** da tela (`!isIntersecting && boundingClientRect.top > 0`); some quando o alvo entra na vista ou ficou para trás. Clique: `scrollIntoView({ behavior: 'smooth', block: 'start' })` (`auto` com `prefers-reduced-motion`); a `SectionCard id="calendario-precos"` tem `scroll-mt-24`. Usado dentro da `EtapaPreco` (§46.6) com `ativo={etapas.atual === ETAPA_ROT.preco}`; o alvo `#calendario-precos` é a coluna do calendário.

### 46.6 Etapa Preço guiada — `src/app/painel/(gestao)/roteiros/_components/EtapaPreco.tsx` (14/10/2026)

Componente `'use client'` compartilhado por `NovoRoteiroForm` e `EditarRoteiroForm` (que renderizam
`<SectionCard id="preco"><EtapaPreco …/></SectionCard>`; o card separado `calendario-precos` e o
`IndicadorRolagem` dos forms saíram — vivem dentro do componente).

```ts
export type RegraListada = {
  id: string;            // mesmo id da `regra` (id do banco ou localId)
  regra: RegraPreco;
  estado: 'salva' | 'nova' | 'excluir';
};
type Props = {
  precoBase: string; onPrecoBaseChange(v: string): void;
  diariaAtivo: boolean; onDiariaAtivoChange(v: boolean): void;
  diariaValor: string; onDiariaValorChange(v: string): void;
  diariaMinimo: string; onDiariaMinimoChange(v: string): void;
  regras: RegraListada[];
  onAdicionarRegra(r: RegraFormulario): void;
  onRemoverRegra(id: string): void;      // salva: alterna exclusão; nova: remove
  ajustes: Record<string, number>; onAjustesChange(a: Record<string, number>): void;
  diasOperacao: number[]; bloqueios: string[]; datasOcupadas: string[]; taxaPercent: number;
  ativa: boolean;                        // etapa visível (liga o IndicadorRolagem)
};
```

- Estado interno: formulário da nova regra (`RegraFormulario | null`), regra em destaque, "Entenda a
  taxa" e "Saiba mais". O estado das regras continua nos forms (`regras` no novo;
  `regrasExistentes` + `novasRegras` na edição), mapeado para `RegraListada[]` — o salvar não mudou.
- Layout: `grid xl:grid-cols-12` — passos ①–③ em `xl:col-span-5` (`@container`; grades internas por
  container query) e ④ calendário em `xl:col-span-7 xl:sticky xl:top-4` (`id="calendario-precos"`,
  alvo do `IndicadorRolagem`). Os forms usam `max-w-4xl` e `xl:max-w-6xl` só na etapa Preço.
- Atalhos de regra (`TIPOS`, cores = `ORIGEM` do calendário): `periodo_anual` (âmbar, nome sugerido
  "Alta temporada", Dez/01→Fev/28) e `dia_semana` (azul, nome sugerido "Fim de semana", Dom+Sáb).
  Até 16/10/2026 havia também `data_fixa` e os tipos eram numerados pela prioridade (§47).
  `faltaNaRegra()` diz o que falta; trocar o tipo mantém nome/preço digitados (troca só nome sugerido).
- `previaRegra` passada ao calendário = prévia do formulário aberto **ou** a regra tocada na lista
  (`previaTitulo`: "Onde vale a regra “…”").
- `CalendarioPrecos` (§46.3) ganhou: prop `previaTitulo?`; não duplica a prévia se ela já está em
  `regras` (mesmo id); ao mudar a primeira data afetada da prévia, navega até aquele mês (ajuste de
  estado no render); layout calendário × painel do dia por container query (`@container` +
  `@4xl:flex-row`, botão "Definir preço" `@4xl:hidden`). A faixa da taxa saiu do calendário (texto
  igual no passo ② da `EtapaPreco`).

### 46.4 Dados vindos do servidor

Os forms ganharam `taxaPercent` (obrigatório) e, na edição, `datasOcupadas`. As páginas buscam: `getTaxaEfetiva(ownerId)` (`lib/taxas.ts`, taxa do **gestor dono** — no admin, `roteiro.owner_id`) e `getDatasOcupadasRoteiro` (`lib/reservas.ts`, reservas `confirmada`/`aguardando_pagamento` do roteiro e da embarcação vinculada). No cadastro novo `datasOcupadas` é vazio. A taxa mostrada é a vigente hoje; a que vale é a gravada na reserva ao ser solicitada (§34).

### 46.5 Fora do escopo
Site do cliente (`BookingCard`/DatePicker públicos), o modelo Por Diária (valor fixo) e o calendário de agendamentos (`/painel/agendamentos`) não foram alterados.

---

## 47. Preços especiais: data específica pelo calendário e maior preço vence (16/10/2026)

Etapa Preço do roteiro (`/painel/roteiros/novo`, `/painel/roteiros/[id]/editar` e a edição do admin) +
resolução do preço no banco (site e checkout).

### 47.1 Regra de negócio

Preço do modelo Roteiro numa data:

1. **Data específica** (`data_fixa`) — o preço definido clicando no dia do `CalendarioPrecos`. Vence qualquer
   regra, **mesmo mais barata**. Entre `data_fixa` sobrepostas: maior `prioridade`, depois maior `valor`.
2. **Maior preço** entre as regras recorrentes que valem na data (`periodo_anual` e `dia_semana`, de
   qualquer tipo). Empate de valor (só afeta o rótulo da origem no painel): `periodo_anual`, depois maior
   `prioridade`, depois a primeira da lista.
3. `preco_base`.

Antes: ordem fixa por tipo (`data_fixa` > `periodo_anual` > `dia_semana`), e no mesmo tipo a maior
`prioridade`. Regras com valor menor que `preco_base` continuam valendo (o conflito é só entre regras).
Embarcação (`get_preco_embarcacao`, sem uso pela aplicação desde §39) não foi alterada.

### 47.2 Migration — `supabase/migrations/20261016_preco_roteiro_maior_valor.sql`

- `CREATE OR REPLACE public.get_preco_roteiro(uuid, date) → numeric(10,2)` (mesma assinatura): passo 1
  `ORDER BY prioridade DESC, valor DESC LIMIT 1` em `data_fixa`; passo 2 `MAX(valor)` das regras
  `periodo_anual`/`dia_semana` ativas que cobrem a data. Ganhou `SET search_path = public` e `COMMENT`.
- `CREATE OR REPLACE public.calcular_preco_minimo_roteiro(...)` (mesma assinatura e `RETURNS TABLE`; mantém
  `SET timezone = 'America/Sao_Paulo'`): só o CTE `precos_dia` muda, para a mesma precedência.
- Re-`GRANT EXECUTE` das duas para `anon, authenticated, service_role`;
  `SELECT recalcular_precos_minimos_roteiros()` (backfill do "A partir de"; só grava `preco_minimo*`, não
  dispara a proteção de status do §45); `NOTIFY pgrst, 'reload schema'`. Idempotente.

### 47.3 Front — `src/lib/precos-calendario.ts`

| Antes | Agora |
|---|---|
| `PrecoDoDia.manual: boolean` | `PrecoDoDia.concorrentes: number` — regras `periodo_anual`/`dia_semana` que valem na data (com 2+, venceu a de maior preço; com `data_fixa`, são as sobrepostas). Data específica = `origem === 'data_fixa'`. |
| `ehAjusteManual`, `isManualBanco` (nome + prioridade + 1 dia) | `ehDataEspecificaBanco(r)` = `r.tipo === 'data_fixa'` |
| `NOME_AJUSTE_MANUAL`, `PRIORIDADE_AJUSTE_MANUAL` | `NOME_DATA_ESPECIFICA = 'Data específica'`, `PRIORIDADE_DATA_ESPECIFICA = 100` |
| `RegraFormulario.tipo: PrecoRegraTipo` + `dataInicio`/`dataFim` | `RegraFormulario.tipo: TipoRegraRecorrente` (`Exclude<PrecoRegraTipo, 'data_fixa'>`), sem campos de data |

`ajustesDeBanco` passou a ler **todas** as `data_fixa` ativas (inclusive intervalos de vários dias e as
criadas pelo card antigo), aplicando as sobrepostas em ordem crescente de `prioridade`/`valor` (a vencedora
do SQL fica por último). Corrige um bug: o `isManualBanco` antigo exigia `data_inicio = data_fim`, então um
intervalo gravado por `compactarAjustes` reabria na edição como regra comum na lista.

Forms: `RegraLocal = RegraFormulario & { localId }` em `NovoRoteiroForm`/`EditarRoteiroForm` (saíram
`dataInicio`/`dataFim` do salvar). Na edição, a lista de regras exclui `ehDataEspecificaBanco` e, se as
datas mudaram, todas as `data_fixa` são apagadas e regravadas como `NOME_DATA_ESPECIFICA`.

### 47.4 Front — componentes

- `EtapaPreco`: `TIPOS` só com `periodo_anual`/`dia_semana` (grid de 2 cards e abas de 2 no `FormRegra`;
  sem badges numéricos — ícone do tipo na lista). Aviso tracejado violeta "Data específica … clique no dia no
  calendário … vale acima de qualquer regra" com botão `xl:hidden` "Ir para o calendário" (`scrollIntoView`
  em `#calendario-precos`, `auto` com `prefers-reduced-motion`). Instrução: "Se duas regras valerem no mesmo
  dia, vale a de maior preço. A data específica vence sempre"; `PRECO_NIVEIS` com 3 níveis (data específica →
  maior preço → preço padrão). Passo ③ fica ✓ com regra **ou** data específica.
- `CalendarioPrecos`: `ORIGEM` sem `manual`; `data_fixa` = "Data específica" (violeta + ícone de lápis), na
  legenda "(vence sempre)"; chips violeta "N datas específicas — valem acima de qualquer regra". Painel do
  dia: "Data específica — vale acima de qualquer regra" + "Sobrepõe N regras deste dia", ou "N regras valem
  neste dia — vale a de maior preço"; dica sob o campo de preço. Prévia: `comDataEspecifica` /
  `comPrecoMaior` com o texto do motivo (`MotivosSobreposicao`).

### 47.5 Testes

- Postgres em memória (PGlite): estado anterior (get_preco_roteiro de 20260907 + 20261010d) → migration
  nova. Cenário fixo antes × depois (sábado de verão 1.200 → 1.800; sábado de baixa 800 → 1.800; data
  específica mais barata continua valendo; dia sem regra = base), paridade SQL × `resolverPrecoNaData` em
  16.440 datas de 40 roteiros aleatórios (com empates, inativas, períodos que cruzam o ano, `data_fixa`
  sobrepostas), `preco_minimo`/`preco_minimo_roteiro` × mínimo em TS, GRANTs e reaplicação da migration.
- Ida e volta `compactarAjustes` → banco → `ajustesDeBanco` (intervalos e `data_fixa` legadas).
- Navegador (headless, 1440px e 390px): cards, instrução, "Saiba mais", painel do dia, aplicar data
  específica, prévia com e sem efeito, atalho para o calendário; sem erros de console. `tsc` e `eslint` limpos.

### 47.6 Passos ①–③ em accordion (16/10/2026)

`EtapaPreco` (só UI; props e salvar inalterados):

- Estado novo: `aberto: 1 | 2 | 3 | null` (um por vez; ao montar, `proximo` — o primeiro passo pendente
  —, ou `null` se todos concluídos; inicializador preguiçoso do `useState`, sem foco automático) e
  `confirmados: (1 | 2 | 3)[]`. Como o componente fica montado ao trocar de etapa (`hidden` nos forms),
  o estado sobrevive à navegação entre etapas.
- Conclusão (`feito`): ① `passo1Ok && (confirmado || passo2Ok)` — o padrão (só Roteiro) já é válido, então
  exige confirmação ou preço padrão existente (edição); ② `precoBase > 0`; ③ `regras ativas || datas
  específicas || confirmado`. `proximo` = primeiro passo não feito (ou 4). `EstadoPasso`: `feito` (✓ verde),
  `atual` (aberto ou próximo — número azul-marinho), `pendente` (número cinza). O ④ do calendário usa
  `atual` quando `proximo === 4`.
- `Passo` (item do accordion): `<section id>` + `<h3><button aria-expanded aria-controls>` com número/✓,
  título, linha (subtítulo; fechado e feito → `resumo`; fechado com `pendencia` → texto âmbar) e chevron.
  Conteúdo `role="region"` com `inert` quando fechado e animação de altura `grid-rows-[0fr]→[1fr]`
  (`motion-reduce:transition-none`). Ids via `useId()`.
- `RodapePasso`: "Próximo passo" (①/②, `disabled` + "Falta: …" enquanto inválido) e "Concluir" (③, oculto
  com o formulário de nova regra aberto). `concluirPasso(n)` confirma, abre `n+1` e, no próximo frame,
  foca o primeiro `input` do passo (`preventScroll`) e faz `scrollIntoView({ block: 'nearest' })`.
- Fechar o ③ limpa a regra em destaque (`destaqueId`); o rascunho de nova regra (`rf`) é mantido.
- `CalendarioPrecos`: o texto "Clique em um dia…" virou um aviso fixo no topo do componente (acima da
  prévia e do calendário); o card `#calendario-precos-dia` só é renderizado com dia selecionado. O
  subtítulo do ④ na `EtapaPreco` deixou de repetir a instrução de clique.
- Teste (navegador headless, 1440px e 390px, rota temporária removida): fluxo novo (fechados → ① →
  bloqueio sem valor da diária → ✓ + resumo → ② com foco no preço → ✓ ao digitar → ③ → Concluir) e
  edição (todos ✓ com resumo); aviso acima do calendário; sem erros de console; `tsc`/`eslint` limpos.

### 47.7 Barra de preço do dia (sticky) — `CalendarioPrecos` (16/10/2026)

- O card `#calendario-precos-dia` (painel lateral) e o botão `@4xl:hidden` "Definir preço deste dia" saíram.
  No lugar, uma barra `role="region"` (`aria-label="Definir preço dos dias selecionados"`) renderizada na
  coluna do calendário, **logo após o card do calendário** e antes dos chips de datas específicas, com
  `sticky bottom-[6.75rem] z-10` — fica acima do `RodapeEtapas` (`sticky bottom-0`, ~6,25rem de altura).
  Por estar no mesmo contêiner do calendário, gruda no rodapé enquanto o fim do calendário está fora da tela
  e volta ao fluxo normal quando há espaço.
- Visível quando `selecionados.length > 0 && !inicio` (no modo Período, só após o 2º clique). Conteúdo: título
  (dia por extenso ou "N dias selecionados" + intervalo), "Atual" + origem (`ORIGEM[origem]`, nome da regra,
  `concorrentes`), input `#preco-dia` (Enter → `aplicarAjuste`, Esc → `limparSelecao`), "Aplicar preço",
  "Automático" (se algum selecionado tem ajuste) e ✕; linha final com `decomporPreco(valorDigitado)`
  ("Cliente paga · Você recebe · vira data específica") ou o aviso de data específica.
- Foco: `focarPrecoDia()` (no `requestAnimationFrame`, `preventScroll`) só com `matchMedia('(pointer: fine)')`
  — na 1ª seleção do "Dia a dia" e ao fechar o intervalo do "Período". Em toque não foca (o teclado virtual
  cobriria o calendário).
- O quadro "Você recebe × Cliente paga" continua na coluna/área lateral; título "Dias selecionados" e texto
  próprio com vários dias sem valor digitado.
- **`SectionCard` (Novo/EditarRoteiroForm): `overflow-hidden` → `overflow-clip`.** `overflow: hidden` cria
  um contêiner de rolagem e anulava todo `position: sticky` interno — inclusive o `xl:sticky xl:top-4` da
  coluna do calendário (§46.6), que não acompanhava a rolagem. `overflow: clip` recorta os cantos igual,
  sem criar contêiner de rolagem.
- Teste (headless, layout do painel reproduzido: `main` com `overflow-y-auto`, `SectionCard` e o
  `RodapeEtapas` real; rota temporária removida): 1440×730 e 390×844 — barra inteira visível acima do
  rodapé, foco no campo, Enter aplica (célula vira "Data específica"), vários dias, Esc, Período (barra só
  após o 2º clique), no fim da página a barra fica 12px abaixo do calendário; sem rolagem horizontal nem
  erros de console.

---

## 48. Preço e disponibilidade num calendário só — gestor e cliente (17/10/2026)

As etapas "Preço" e "Disponibilidade" do roteiro viraram **"Preço e disponibilidade"** (`ETAPAS_ROTEIRO`
7 → 6; `ETAPA_ROT = { informacoes: 0, localizacao: 1, fotos: 2, preco: 3, adicionais: 4, revisao: 5 }`), e
o calendário que o gestor configura é o mesmo que o cliente vê. Regra: **um barco faz um passeio por dia**.

### 48.1 Migration `supabase/migrations/20261017_disponibilidade_roteiro.sql` (idempotente)

| Objeto | O quê |
|---|---|
| `roteiro.janela_reserva_meses smallint NOT NULL DEFAULT 3` | `CHECK IN (3, 6, 9, 12)` (`chk_roteiro_janela_reserva`). Data máxima = hoje (Brasília) + N meses (dia ajustado ao fim do mês). |
| `roteiro_disponibilidade_dia (roteiro_id, data, disponivel, created_at)` | PK `(roteiro_id, data)`. `false` = dia fechado; `true` = dia aberto fora de `disponibilidade_dias_semana`. RLS `service_role_all` + `owner_all` (dono via `roteiro.owner_id`); GRANTs. Os bloqueios de `roteiro_disponibilidade_bloqueio` foram copiados como `false`; a tabela antiga fica **sem uso** (remover numa migration futura). |
| `embarcacao_disponibilidade_bloqueio` | Volta a valer: **barco fechado** na data → fecha todos os roteiros do barco. |
| `reserva_embarcacao_periodo_ocupado_excl` / `reserva_roteiro_periodo_ocupado_excl` | `EXCLUDE USING gist (embarcacao_id \| roteiro_id WITH =, daterange(data_reserva, COALESCE(data_fim_reserva, data_reserva), '[]') WITH &&) WHERE status IN ('confirmada','aguardando_pagamento')` — substituem `reserva_*_data_ocupada_uniq` (que só comparavam `data_reserva`). Extensão `btree_gist` (schema `extensions`). Violação = **23P01**. |
| `roteiro_situacao_dia(roteiro, data) → text` | **Fonte única.** Ordem: `passado` → `ocupado` (reserva do roteiro OU do barco vinculado cobrindo a data) → `barco_fechado` → `fechado` → `nao_opera` (sem abertura) → `fora_janela` → `disponivel`; NULL = roteiro inexistente. `SECURITY DEFINER`, `SET timezone = 'America/Sao_Paulo'`. |
| `roteiro_calendario(roteiro, de, ate) → (data, situacao, preco)` | Situação + `get_preco_roteiro` por dia (máx. 400 dias). Calendário do site. |
| `roteiro_periodo_indisponivel(roteiro, inicio, fim) → text` | NULL = pode reservar; senão a situação do 1º dia que impede. Saída precisa ser `disponivel`; nos dias seguintes (Por Diária) `nao_opera`/`fora_janela` não impedem. Checkout. |
| `roteiro_dia_reservavel(roteiro, data) → boolean` | Só sim/não — usado pela busca. |
| Permissões | `roteiro_situacao_dia`, `roteiro_calendario`, `roteiro_periodo_indisponivel`: **só `service_role`** (não expõem "ocupado × fechado" pela Data API). `roteiro_dia_reservavel`: anon/authenticated/service_role. |
| `buscar_roteiros` | Mesma assinatura; filtro de data = `EXISTS (dia de data±flex WHERE roteiro_dia_reservavel(r.id, dia))` (antes: só dias da semana + bloqueios; ignorava reservas, barco e janela). |
| `calcular_preco_minimo_roteiro` | **Nova assinatura** `(roteiro, embarcacao, preco_base, dias_semana smallint[], janela_meses smallint, diaria_ativo, diaria_valor, pessoa_ativo, pessoa_valor)`: varre só a janela do roteiro e só dias reserváveis (opera ou aberto; não fechado; barco não fechado). Reservas não entram (o "a partir de" não oscila). `recalcular_preco_minimo_roteiro` e `trg_roteiro_preco_minimo` atualizados; o trigger de `roteiro` dispara também em `disponibilidade_dias_semana`, `janela_reserva_meses`, `embarcacao_id`. Triggers **por comando** (tabelas de transição) em `roteiro_disponibilidade_dia` e `embarcacao_disponibilidade_bloqueio` recalculam uma vez por roteiro afetado. Backfill no fim. |

### 48.2 Espelho TS — `src/lib/disponibilidade.ts` (puro, client-safe)

- `SituacaoDia`, `AgendaRoteiro { hoje, dataMaxima, diasOperacao, diasRoteiro, barcoFechado, ocupadas }`,
  `situacaoDoDia(agenda, iso)` e `periodoIndisponivel(situacaoDe, inicio, fim)` — espelhos de
  `roteiro_situacao_dia`/`roteiro_periodo_indisponivel` (painel pré-visualiza o que não foi salvo; o site
  valida o período Por Diária na hora).
- `JANELAS_RESERVA_MESES = [3, 6, 9, 12]`, `JANELA_RESERVA_PADRAO`, `janelaValida(n)`.
- Cliente: `StatusPublico = 'disponivel' | 'nao_opera' | 'fora_janela' | 'indisponivel'` (ocupado/fechado/barco
  fechado/passado viram `indisponivel`), `DiaReserva { data, status, preco, total }` (`total` = preço + taxa via
  `decomporPreco`), `CalendarioCliente { dias, dataMaxima, taxaPercent }`, `diasParaCliente(linhasSQL, taxa)`,
  `calendarioClienteLocal({ agenda, precoDoDia, taxaPercent, ate })`, `DIAS_APOS_JANELA = 31`,
  `mensagemIndisponivel(situacao, dataMaxima)`.
- Painel: `OcupacaoDia { data, status, reservaId, roteiroId, roteiroNome, mesmoRoteiro }`, `agruparDatas(datas)`.

### 48.3 Servidor

- `src/lib/reservas.ts`: `getOcupacaoRoteiro({ roteiroId|null, embarcacaoId })` (reservas que ocupam, com origem),
  `getPedidosPendentesRoteiro(roteiroId) → Record<data, n>`, `getFechamentosEmbarcacao(embarcacaoId)`,
  `getDisponibilidadeDiasRoteiro(roteiroId)`, `getCalendarioRoteiro(roteiro, de, ate)` (RPC),
  `getMotivoPeriodoIndisponivel(roteiro, inicio, fim)` (RPC; erro → `'ocupado'`, recusa por segurança).
- `src/lib/disponibilidade-actions.ts` (`'use server'`, dono ou admin): `salvarDisponibilidadeRoteiro(roteiroId,
  dias)` (substitui o conjunto), `salvarFechamentosEmbarcacao(embarcacaoId, adicionar, remover)` (só a diferença —
  o barco é compartilhado), `carregarAgendaEmbarcacao(embarcacaoId, roteiroId|null)` (ao escolher/trocar o barco no
  form). `salvarBloqueiosRoteiro` (novo e edição) foi removido.
- `criarRoteiro`/`atualizarRoteiro`: payload `janela_reserva_meses` (validado por `janelaValida`).
- Checkout: `criarReserva` e `/reservas/novo/page.tsx` validam o período com `getMotivoPeriodoIndisponivel` (janela do
  roteiro, dias de operação, dias/barco fechados, reservas do barco) — antes não checavam operação nem bloqueios.
  `AlvoResolvido.janelaMeses`.
- Agendamentos: conflito = `23P01` ou `23505` (`ehConflitoDeData`). **Toda recusa** dispara (via `after()`)
  `emailReservaRecusada` (`src/lib/emails/reserva-recusada.ts`): tom gentil, mensagem do gestor, "nenhum valor foi
  cobrado", botão "Ver outras datas" → `/roteiros/[id]`. Sem recusa automática: o detalhe do pedido em conflito mostra
  o aviso (agora citando outro roteiro do mesmo barco) e `ReservaAcoes` recebe `sugestaoRecusa`, que preenche a
  mensagem ao abrir "Recusar".

### 48.4 Painel

- `EtapaPreco`: props novas `onDiasOperacaoChange`, `janelaMeses`/`onJanelaMesesChange`, `diasRoteiro`/
  `onDiasRoteiroChange`, `fechamentosBarco` (null = sem barco)/`onFechamentosBarcoChange`, `ocupacao`,
  `pedidosPendentes`; saíram `bloqueios`/`datasOcupadas`. Passos ①–④ (`NumPasso = 1..4`); ③ "Quando o roteiro opera"
  (chips de dias — vazio = todos, mínimo 1 — e radiogroup 3/6/9/12) conta como feito ao confirmar ou se o roteiro já
  chegou com preço (`jaConfigurado`); calendário = ⑤.
- `CalendarioPrecos`: props novas `janelaMeses`, `diasRoteiro`, `onDiasRoteiroChange`, `fechamentosBarco`,
  `onFechamentosBarcoChange`, `ocupacao`, `pedidosPendentes`. Situação por `situacaoDoDia`; células por situação
  (`CELULA_FECHADA`, `HACHURA` para fora da janela, ícones lock/ship/calendar-check, ponto âmbar de pendente). Dia
  ocupado → barra de informação (`aria-label="Reserva do dia selecionado"`) com link para o agendamento; demais →
  barra com preço + linha "Disponibilidade" (`fecharDias`, `abrirDias` — remove o fechamento ou grava abertura
  excepcional —, `fecharBarco`, `reabrirBarco`). "Selecionar o mês" seleciona os dias editáveis do mês. Chips
  "Disponibilidade alterada" (`ChipDatas`). Calendário cobre 12 meses mesmo com janela menor.
- Forms: estado `janelaMeses`, `diasRoteiro`, `agendaBarco { embarcacaoId, base, fechamentos, ocupacao }` (recarregado
  ao trocar a embarcação). Salvar: `salvarDisponibilidadeRoteiro` + diferença de `fechamentos` × `base`. Páginas de
  edição (painel e admin) carregam disponibilidade, fechamentos, ocupação e pendentes.
- `revisaoRoteiro`: args `janelaMeses`/`diasRoteiro` (saiu `bloqueios`); item Disponibilidade aponta para `ETAPA_ROT.preco`.
- Pré-visualização: `PreviewDados` de roteiro = `{ roteiro, calendario: CalendarioCliente }`; `montarPreviewRoteiro`
  recebe `agenda { diasOperacao, janelaMeses, diasRoteiro, fechamentosBarco, ocupacao, regras, ajustes, taxaPercent }`
  e monta o calendário com `calendarioClienteLocal`. `RoteiroDetalheDados` perdeu `preco_minimo_roteiro`.

### 48.5 Site — `/roteiros/[id]`

- `page.tsx`: `getCalendarioRoteiro(id, hoje, dataMaxima + 31)` + `getTaxaEfetiva(owner)` → `CalendarioCliente`.
- `RoteiroDetalheView` (prop `calendario`, saiu `datasBloqueadas`): `DataReservaProvider` (data — da busca só se
  `disponivel` —, flex, modalidade, diárias) e a seção `DisponibilidadeSecao` (`#disponibilidade`; no celular,
  atalho "Continuar a reserva" → `#reservar`). *(Seção removida em 19/10/2026 — §51.)*
- `CalendarioReserva` (client): meses lado a lado (1 no celular), total compacto por dia, menor preço do mês em verde,
  indisponível riscado, fora da janela apagado, período Por Diária destacado com conflito em vermelho + mensagem.
- `BookingCard`: props `calendario` (saíram `precoMinimoRoteiro`, `diasOperacao`, `datasBloqueadas`, `initialData`,
  `initialFlex`); data/flex/modalidade/diárias do contexto; campo de data abre `CalendarioReserva` + flexibilidade;
  preço do dia vem do calendário (sem RPC por data); cabeçalho e detalhamento com taxa (`calcularValoresPedido`:
  passeio + adicionais + taxa = total). `getPrecoRoteiroNaData` segue usado só em `/reservas/novo`.

### 48.6 Testes

- PGlite (migrations reais 012/20260907/20261010d/20261016 → 20261017, duas vezes): bloqueio legado migrado; janela
  só 3/6/9/12; EXCLUDE (diária 10–12 × dia 11 de outro roteiro do barco → 23P01; pendente coexiste; aceitar pendente
  em conflito → 23P01; cancelada não ocupa); **paridade SQL × TS** em 11.970 dias e 750 períodos de 30 roteiros
  aleatórios em 6 barcos compartilhados (todas as 7 situações); preço mínimo (janela 3 × 12, dia fechado, barco
  fechado, dia fora da operação aberto, reserva não altera); busca (barco ocupado some nos dois roteiros, flex, janela
  3 × 6); permissões. 12.750 verificações + as 16.553 do §47.
- Navegador (headless, rotas temporárias removidas): painel 1440px (passos, janela, situações das células, barras,
  abrir/fechar/fechar o barco, chips, selecionar o mês) e site 1440/390px (total com taxa, indisponíveis sem motivo,
  sincronia seção × card, popover com flexibilidade, Por Diária com conflito). `tsc` e `eslint` limpos.

## 49. Preço ao cliente sincronizado — card = detalhe = checkout (19/10/2026)

**Problema.** O card de roteiro (busca, mapa, home, favoritos, página da embarcação) anunciava
`roteiro.preco_minimo` — o preço do **gestor**, sem a taxa de serviço —, enquanto o detalhe do roteiro
(cabeçalho do card de reserva e calendário "Disponibilidade e preços") e o checkout mostram e cobram
o valor **com** a taxa ("Cliente paga" no painel). Ex.: Ilha do Francês, menor dia R$ 7.999,97 +
15% → card "a partir de R$ 8.000", detalhe "a partir de R$ 9.200". Além disso o mínimo do card
contava dias já reservados (o detalhe não), o detalhe abria sempre na aba Roteiro (o card podia ter
anunciado a diária) e a busca com data ignorava a data no preço.

**Regra única.** Todo preço exibido ao cliente = preço do gestor no dia + taxa efetiva do gestor
(`get_taxa_usuario`), com a conta de `calcularValoresPedido` (`src/lib/pagamentos/valores.ts`).
- **Sem data:** "a partir de" = menor valor entre os dias **reserváveis** da janela (regra de
  `roteiro_situacao_dia`, inclusive sem os dias ocupados por reserva) e os modelos ativos (Roteiro,
  só com `preco_base`; Por Diária, valor fixo). Desempate: Roteiro.
- **Com data ± flex:** menor valor entre os dias reserváveis do intervalo; desempate Roteiro, depois o
  dia mais próximo da data pedida. O card mostra **"em dd/mm"** no lugar de "a partir de" e o link
  leva essa data ao detalhe, que abre nela e mostra o mesmo valor.
- A taxa é aplicada **na leitura** (não é materializada): mudança ou vencimento da taxa do gestor
  reflete na hora, sem cron/trigger.

### 49.1 Migration `supabase/migrations/20261019_preco_cliente_sincronizado.sql` (idempotente)

Compatível com o código anterior (só cria funções e acrescenta colunas ao retorno da busca) —
aplicar **antes** do deploy do front.

| Objeto | O que faz |
|---|---|
| `valor_cliente(p_valor numeric, p_taxa numeric) → numeric(10,2)` (IMMUTABLE) | `round(v,2) + floor(round(v,2)::float8 × taxa/100 + 0.5)` — espelho exato de `calcularValoresPedido` (Math.round sobre double; o `round()` de float8 do Postgres arredonda metade para o par). |
| `preco_minimo_cliente(r roteiro) → numeric(10,2)` | **Campo computado** do PostgREST: `valor_cliente(r.preco_minimo, get_taxa_usuario(r.owner_id))`. Selecionável como coluna (`select('…, preco_minimo_cliente, preco_minimo_modelo')`), inclusive em recursos embutidos. |
| `roteiro_preco_exibicao(p_roteiro_id, p_data date = NULL, p_flex int = 0) → (preco, modelo, data)` | Fonte única do preço do card. Sem data: `preco_minimo_cliente` + `preco_minimo_modelo` (data NULL). Com data: regra "com data ± flex" acima, via `roteiro_situacao_dia = 'disponivel'` + `get_preco_roteiro` + `preco_diaria_*` (flex limitado a 31). Nenhuma linha = sem preço/sem dia reservável. SECURITY DEFINER; EXECUTE para `anon, authenticated, service_role`. |
| `calcular_preco_minimo_roteiro` (mesma assinatura da 20261017) | Passa a excluir dias com reserva `confirmada`/`aguardando_pagamento` do roteiro **ou do barco** (mesmo `daterange` de `roteiro_situacao_dia`); o modelo Roteiro só conta com `preco_base` não nulo; dia com preço 0 não conta. |
| `trg_reserva_preco_minimo` + triggers `trg_reserva_preco_minimo_ins_del` (AFTER INSERT/DELETE) e `trg_reserva_preco_minimo_upd` (AFTER UPDATE OF status, data_reserva, data_fim_reserva, roteiro_id, embarcacao_id) | Por linha (UPDATE com lista de colunas não aceita tabelas de transição). Quando a reserva entra ou sai dos status que ocupam o dia e não está inteira no passado, recalcula `preco_minimo` do roteiro e de todos os roteiros do barco. |
| `buscar_roteiros` (DROP + CREATE, **mesmos parâmetros**) | Retorno ganha `preco_exibicao numeric`, `preco_exibicao_modelo text`, `preco_exibicao_data date` (`LATERAL roteiro_preco_exibicao(r.id, p_data, p_flex)`, calculado só para quem passou nos demais filtros). Faixa `p_preco_min/max` e ordenação `preco_asc/desc` passam a usar `preco_exibicao` — o valor que o card mostra (com data, o da data). |

Fim da migration: `recalcular_precos_minimos_roteiros()` + `NOTIFY pgrst, 'reload schema'`.
`preco_minimo` (gestor, sem taxa) continua existindo — índice, cron diário e triggers inalterados.

### 49.2 Front

- **`src/lib/precos-roteiro.ts`**: `PrecoMinimoRoteiro = { preco_minimo_cliente, preco_minimo_modelo }`;
  `PrecoNaData = { valor, modelo, data }`; `precoExibicaoRoteiro(r, naData?) → { valor, unidade, rotulo }`
  (`rotulo` = `'a partir de'` ou `rotuloNaData(data)` = `'em dd/mm'`, via `formatarData`);
  `hrefRoteiro(id, query?, precoNaData?)` (link do detalhe; com preço na data, troca `data` pela data
  anunciada); `precoNaDataDeLinha(linha)` (linha de `roteiro_preco_exibicao`/`preco_exibicao*` →
  `PrecoNaData | null`); `escolherDiaDoPreco({ dias, data, flex, temModeloRoteiro, diaria })` —
  **espelho TS** da regra "com data" sobre o calendário que o detalhe já carrega.
- **`RoteiroCard`**: prop opcional `precoNaData` (substitui o "a partir de"; rótulo acima do valor vem
  de `precoInfo.rotulo`; `href` via `hrefRoteiro`). Layout inalterado.
- **SELECTs dos cards** (`/buscar`, `/favoritos`, `/embarcacoes/[id]/roteiros`, `lib/roteiros-top.ts`):
  `preco_minimo` → `preco_minimo_cliente`.
- **`/buscar`**: lê `preco_exibicao*` das linhas da RPC (`precoNaDataPorId`) e passa ao card e ao mapa.
  `PontoMapa.preco` virou `PrecoExibicao | null` (`MapaResultados` mostra "A partir de R$ X/dia" ou
  "Em dd/mm R$ X/dia"). O link do card/pin de **embarcação** leva `data/flex/pessoas` além de `voltar`.
- **`/embarcacoes/[id]/roteiros`**: lê `data/flex/pessoas`; com data, chama `roteiro_preco_exibicao`
  por roteiro (`Promise.all`) e repassa `precoNaData` + `query` ao `RoteirosCarousel`
  (`RoteiroCarouselItem.precoNaData`; `EmbarcacaoDetalheView` ganhou `query?`). Roteiros sem dia
  reservável no intervalo mostram o "a partir de" e vão para o fim do carrossel.
- **`/roteiros/[id]`**: select inclui `preco_minimo_modelo`. Com `?data`, `escolherDiaDoPreco` define o
  dia (com flex, o mais barato do intervalo — fallback para links sem a data anunciada) e o modelo
  iniciais; sem data, abre no modelo do "a partir de" (`preco_minimo_modelo`). `RoteiroDetalheView`
  ganhou `initialModalidade?`. Escolher outra data continua atualizando o valor (`DataReservaContext`).
- **Painel — card da Revisão** (`etapasRoteiro.ts`): `revisaoRoteiro` recebe `agenda: AgendaPreview`
  (no lugar de `diasOperacao/janelaMeses/diasRoteiro` soltos) e calcula o "a partir de" com taxa sobre
  `calendarioPreview(precoBase, agenda)` — extraída de `montarPreviewRoteiro`
  (`src/components/preview/montar.ts`), a mesma da prévia da página — e a diária com `decomporPreco`.
  Os dois formulários montam `agendaPreview` uma vez e passam à Revisão e à prévia.
- **Tipos** (`src/types/supabase.ts`): `roteiro.Row.preco_minimo_cliente` (só leitura),
  `Functions.roteiro_preco_exibicao`, retorno novo de `buscar_roteiros`.

### 49.3 Testes

- PGlite (esquema mínimo + migrations reais 20261010d → 20261016 → 20261017 → 20261019, a última duas
  vezes): `valor_cliente` × `calcularValoresPedido` em 20.040 valores/taxas sem divergência (inclui
  bordas ".5"); "a partir de" = menor total do calendário (o que o detalhe calcula) com regras de período
  e dia da semana, diária mais barata e roteiro sem `preco_base`; reserva confirmada de outro roteiro do
  barco, cancelamento, pendente, intervalo Por Diária aguardando pagamento, DELETE e reserva passada;
  taxa do gestor alterada/vencida refletindo na hora; `roteiro_preco_exibicao` × `escolherDiaDoPreco`
  (TS real transpilado) em 525 combinações data/flex com dias fechados, barco fechado e reservado;
  busca (preço sem/com data, faixa no limite exato, roteiro sem preço fora da faixa, ordenação);
  permissão de `anon`. 584 verificações.

## 50. Taxa de serviço invisível ao cliente (19/10/2026)

Nenhuma tela do cliente mostra a taxa de serviço (linha, percentual ou "já com a taxa"): todo valor
exibido já é o "Cliente paga". Cobrança, repasse, snapshots (`reserva.taxa_servico/taxa_percent`,
`pedido.valor_comissao`) e o painel do gestor (Você recebe × Cliente paga) **não mudam**.

**Helpers** (`src/lib/pagamentos/valores.ts`, puros):
- `precoComTaxa(preco, taxaPercent)` — preço de um item com a taxa embutida
  (`calcularValoresPedido` com um item).
- `valoresParaCliente({ precoUnitario, multiplicador, totalAdicionais, taxaPercent, descontoCupom })`
  → `{ passeio, adicionais, desconto, total }`: mesma conta de `calcularValoresPedido`, com a taxa
  distribuída nas linhas. `passeio = precoComTaxa(preço × n)` (igual ao cabeçalho/calendário);
  `adicionais = itens + comissão − passeio` — fica com o arredondamento (a comissão é em reais
  inteiros sobre o pedido todo), então as linhas somam exatamente o total cobrado. Efeito colateral
  conhecido: a linha "Adicionais" pode diferir em R$ 1 da soma dos adicionais exibidos um a um (com
  preços com centavos/ímpares; com preços redondos não ocorre).

**Telas:**
- `BookingCard` (`/roteiros/[id]`): `valoresParaCliente` no resumo — "Passeio"/"Diárias × N" +
  "Adicionais" + "Total"; sem linha de taxa; textos do cabeçalho "Valor para a data selecionada." /
  "O preço varia conforme a data." (Por Diária sem texto); nota do total só sobre o cupom.
- `CartProvider` recebe `taxaPercent` (do calendário) e expõe `precoCliente(preco)`;
  `AddonsAccordion` mostra cada adicional e a soma dos selecionados com a taxa. `totalAdicionais`
  continua pelo preço do gestor (entra na conta).
- `CalendarioReserva` (legenda "Valores em R$ por dia"; título do dia sem "(com a taxa)") e
  `DisponibilidadeSecao` ("Escolha o dia do passeio. Os valores são por dia." — seção removida depois, §51).
- `/reservas/novo`: adicionais selecionados com `precoComTaxa`; `ConfirmarReserva` usa
  `valoresParaCliente` (passeio, adicionais, desconto, total estimado), sem linha de taxa; aviso de
  cupom limitado: "Este cupom tem um desconto máximo por reserva — o valor acima já é o máximo.";
  `MSG_CUPOM_SEM_TAXA` (actions) = "Este cupom não se aplica a esta reserva."
- `/reservas/[id]/pagar`: "Passeio e adicionais" = `valor_itens + valor_comissao`; sem linha de taxa
  (`comissao_percentual` saiu do select).
- `/minhas-reservas`: select inclui `taxa_percent`; adicionais exibidos com `precoComTaxa(valor,
  taxa_percent ?? 0)`.
- FAQ (`/help`): respostas de cupom e pagamento sem citar a taxa.
- `/boats/[id]` (página antiga com dados mockados, sem links): linha "Taxa de serviço & tripulação"
  removida (valor somado à linha das diárias).
- Fica com a taxa (destinatário é o gestor): e-mail `reserva-solicitada`.

**Testes:** `valoresParaCliente` em 200.000 combinações (preço, diárias, adicionais, taxas 0–18,75%,
cupom): linhas somam o total de `calcularValoresPedido`, passeio = `precoComTaxa`, adicionais ≥ 0.
Navegador (`/roteiros/[id]` com data e adicional): nenhuma ocorrência de "taxa" na página; Passeio
R$ 9.200 + Adicionais R$ 92 = Total R$ 9.292 (mesmo total do checkout).

## 51. Detalhe do roteiro sem a seção "Disponibilidade e preços" (19/10/2026)

- `RoteiroDetalheView` não renderiza mais a seção do calendário aberto (`#disponibilidade`); o
  componente `src/app/roteiros/[id]/_components/DisponibilidadeSecao.tsx` foi apagado (era o único
  uso). O calendário continua no popover do campo Data do `BookingCard` (`CalendarioReserva`, mesmo
  componente: preço por dia, menor preço do mês, indisponíveis riscados, janela de reservas, período
  Por Diária).
- `DataReservaContext` segue em uso (data/flex/modelo/diárias pré-preenchidos da busca e lidos pelo
  `BookingCard`); comentários atualizados.
- Verificação: navegador em `/roteiros/[id]` — nenhuma seção "Disponibilidade e preços"; o popover
  do campo Data mostra os preços por dia. `tsc` e `eslint` limpos.

## 52. Previsão do tempo na confirmação — aviso de data distante (19/10/2026)

`src/app/reservas/novo/_components/PrevisaoTempoCard.tsx` (ver §20.3b):
- Estado `fora-do-alcance`: ícone `Hourglass` (lucide, `strokeWidth 1.75`, `text-[#0B3D91]`, fundo
  `from-sky-50 to-cyan-50 ring-sky-100`) no lugar de `CloudOff`; título "A previsão do tempo estará
  disponível a partir dos 15 dias que antecedem seu passeio."; corpo "Seu passeio está marcado para
  {data}. Volte a esta página nos 15 dias anteriores para conferir as condições esperadas em
  {localidade}."
- Corte da 1ª linha ao expandir: o parágrafo do corpo tinha `-mt-2` dentro do wrapper
  `overflow-hidden` da animação `grid-rows` — a margem negativa empurrava o topo do texto para fora
  da área visível. Removida nos estados `fora-do-alcance` e `indisponivel` (este mantém `CloudOff`,
  é falha de fato).
- `src/lib/weather.ts`: `DIAS_MAX_PREVISAO` 16 → 15 (alcance real da API; ver §20.3b).
- Verificação: rota temporária (removida) com os dois estados, 900px — topo do texto = topo da área
  visível (sem corte); `tsc`/`eslint` limpos.

## 53. Card de reserva do roteiro — calendário sem rodapé e coluna que acompanha o scroll (19/10/2026)

`src/app/roteiros/[id]/_components/BookingCard.tsx`:
- **Rodapé do popover de data removido:** `FLEX_OPCOES` (Data exata/±1/±2/±3/±7 dias) e "Limpar data"
  saíram — escolher o dia já fecha o popover. `setFlex` deixou de ser usado no card; o `flex` do
  `DataReservaContext` (vindo da busca) continua exibido no campo e enviado a `/reservas/novo`.
- **Coluna sticky com topo calculado:** a coluna (`containerRef`, antes `sticky top-24`) usa
  `style={{ top }}` com `top = min(TOPO_STICKY = 96, innerHeight − (cardRef.offsetTop +
  cardRef.offsetHeight) − RESPIRO_INFERIOR = 16)`. Card cabe na tela → 96px (igual a antes); não cabe
  → `top` menor/negativo na medida exata para a coluna rolar até o fim do card de reserva ficar 16px
  acima da borda inferior e então fixar. Recalculado por `ResizeObserver` (coluna e card) e `resize`
  da janela. ~~A âncora é o fim do card de preço (botão + selos).~~ **Desde 25/10/2026 a âncora é o
  fim do `ContatoDono`** ("Ficou com dúvida? Fale com o dono da embarcação"), medido por `contatoRef`
  (wrapper `<div>` do `ContatoDono`): `top = min(96, innerHeight − (contatoRef.offsetTop +
  contatoRef.offsetHeight) − 16)`. A coluna só fixa depois que o contato com o dono aparece inteiro —
  antes travava no fim do card de preço e o contato ficava escondido abaixo da dobra. Sem o contato
  (`ehDono`), a âncora volta a ser `cardRef`.
- Verificação (navegador): 1280×700 → `top` 69px, card fixa com o fim a 16px da borda e o botão
  visível; com os adicionais abertos → `top` −221px, mesmo comportamento; 1280×800/1100 (card cabe)
  → 96px. Popover sem "Data exata"/"Limpar data". `tsc`/`eslint` limpos.

## 54. Campo Destino — sugestões, "Próximo de mim" e localidade sem ofertas (19/10/2026)

**Causas.** (1) `GET /api/buscar/locais` lia `roteiro` com o cliente anônimo; o RLS bloqueia a
leitura pública de `roteiro`, então a lista vinha vazia e o campo nunca sugeria nada. (2) "Próximo de
mim" substituía a coordenada pelo município com roteiro mais próximo e não tratava permissão negada.
(3) Roteiro/embarcação sem coordenada exata ficava fora de toda busca por raio.

- **API** (`src/app/api/buscar/locais/route.ts`): ver §18.1 — `supabaseAdmin`, todos os municípios,
  sem acento, com-oferta primeiro, cache em memória, `temOfertas`.
- **`LocationPicker`**: ver §18.2 — "Próximo de mim" com a coordenada real + tratamento de
  permissão; Enter/Esc; buscas recentes só de municípios. `FiltrosLaterais` usa
  `ROTULO_PROXIMO_DE_MIM` para `?lat&lng`.
- **`/buscar`** (`page.tsx`): com destino (`municipio` ou `lat`+`lng`) e `total = 0`, roda a mesma RPC
  só com a localização (`p_limit 1`); se também vier vazia → título `MSG_SEM_ROTEIRO_NA_LOCALIDADE`
  ("O Boatzy ainda não possui um Roteiro nesta localidade") / `MSG_SEM_EMBARCACAO_NA_LOCALIDADE`
  ("…uma Embarcação…") + "Experimente outro destino…"; senão mantém "Nenhum roteiro/embarcação
  encontrado" (o vazio vem dos outros filtros).
- **Migration `supabase/migrations/20261020_busca_destino_centro_municipio.sql`** (CREATE OR REPLACE,
  mesma assinatura e retorno; GRANTs mantidos): `buscar_roteiros` (base 20261019) e
  `buscar_embarcacoes` (base 20261012) calculam a posição com `CROSS JOIN LATERAL (COALESCE(x.latitude,
  municipio.latitude), COALESCE(x.longitude, municipio.longitude))` — ponto de saída do roteiro /
  localização da embarcação; sem ela, o centro do município — no filtro de raio e na distância
  (`distancia_km`, ordenação). Regra do destino inalterada: município exato **ou** raio (50 km).
- **Testes:** PGlite com as migrations reais (20261010d → 20261012 → 20261016 → 20261017 → 20261019 →
  20261020 ×2): sem coordenada entra pelo centro do município (perto de mim, município vizinho no
  raio), coordenada exata tem precedência (raio 2 km), cidade distante vazia, distância/ordem pelo
  centro, sem destino sem filtro. Navegador: sugestões sem acento com "Com passeios no Boatzy", Enter
  imediato com cache frio (campo preenchido em < 1 s), busca por Florianópolis (4 roteiros, 3
  embarcações), Salvador (mensagens de roteiro e embarcação), "Próximo de mim" com permissão (busca por
  `lat/lng`, "Roteiros próximos a você") e negada (aviso), filtro de preço numa cidade com ofertas
  ("Nenhum roteiro encontrado"), filtros laterais (São José). `tsc`/`eslint` limpos.

## 55. Detalhe do roteiro — "Retorno Aproximado" (20/10/2026)

- `src/lib/duracao.ts` (puro): `horarioRetorno(horarioSaida, duracaoHoras) → { horario: 'HH:MM',
  diasDepois } | null` — minutos da saída + `round(duracaoHoras × 60)`, módulo 1.440 (relógio de 24
  h); `diasDepois = floor(total / 1.440)`. Aceita `time` do banco ('HH:MM' ou 'HH:MM:SS'); null sem
  saída, sem duração, duração ≤ 0 ou horário inválido. `retornoTexto` → "18:00" / "04:00 (dia
  seguinte)" / "10:00 (+2 dias)".
- `RoteiroDetalheDados` ganhou `duracao_horas` (selecionado em `/roteiros/[id]/page.tsx`; na prévia
  do painel, `montarPreviewRoteiro` usa `duracaoParaHoras` do formulário). A grade de specs de
  `RoteiroDetalheView` passou de `md:grid-cols-4` para `md:grid-cols-3`; novo item "Retorno
  Aproximado" (ícone `AlarmClockCheck`) logo após "Saída", só quando `horarioRetorno` não é null; o
  sufixo de dia aparece em `text-xs text-slate-500`.
- Testes: 15 casos do helper (inclui 10:00 + 8 h = 18:00, 22:00 + 6 h = 04:00 do dia seguinte,
  23:30 + 0,5 h, frações, 24 h, 48 h, 20:00 + 30 h = 02:00 +2 dias, entradas inválidas → null).
  Navegador: Ilha do Campeche 18:00, Caixa D'aço 15:30, Ilha do Francês (sem saída) sem o campo;
  1280 px em 2 linhas de 3, 390 px em 2 colunas. `tsc`/`eslint` limpos.

## 56. Botão "Ver N fotos" da embarcação no detalhe do roteiro (20/10/2026)

`EmbarcacaoFotosModal`: o gatilho (nome sublinhado pontilhado + `Camera` + contagem + `ExternalLink`
no hover) foi trocado por nome em texto simples + `<button>` pílula `border-[#0B3D91]/20
bg-[#0B3D91]/5 text-[#0B3D91]` com `Camera` e "Ver fotos desta embarcação ({total} foto(s))" (hover: fundo `#0B3D91`, texto
branco, sombra; `focus-visible` com outline; `aria-label` descritivo). Só renderiza com `total > 0`.
O modal é inalterado. Verificado no navegador (clique abre o modal). `tsc`/`eslint` limpos.

- **Miniatura (20/10/2026):** em `RoteiroDetalheView` o quadrado `h-10 w-10` do bloco "Sobre a Embarcação"
  mostra `next/image` (`fill`, `object-cover`, `sizes="40px"`) da foto `principal` de
  `embarcacao_imagens` (senão a 1ª por `ordenarImagens`); sem imagens, mantém o ícone `Anchor`.

## 57. Convite aos opcionais no card de reserva (20/10/2026)

`AddonsAccordion` (só o cabeçalho; lista e lógica inalteradas): container `rounded-2xl` com borda
`cyan-200` + degradê `from-cyan-50 via-white to-[#0B3D91]/[0.06]` e sombra (estado vazio) ou borda
`#0B3D91/40` + fundo `#0B3D91/[0.04]` (com seleção). Ícone `Sparkles` branco em quadrado 44px
`from-[#0B3D91] to-cyan-500`; ponto `animate-ping` (`motion-safe`) só sem seleção. Subtítulo com o
menor adicional pago via `precoCliente` (taxa embutida); affordance "Clique para ver os opcionais"/"Ocultar opcionais"/"Editar opcionais" +
`ChevronDown`. Validado no navegador (fechado, aberto com seleção). `tsc`/`eslint` limpos.

## 58. Aceite de termos — dica da confirmação (20/10/2026)

`ConfirmacaoExigida` (`src/lib/termos/tipos.ts`) ganhou `dica: string`, preenchida por
`definirConfirmacao` (`confirmacao.ts`): CPF → 3 primeiros dígitos + "...", CNPJ → 4 + "...", nome →
`inicioDoNome(name, 5)` (5 primeiras letras, espaços preservados: "Ana Ma...") + "...". `TermoAceite`
exibe a dica acima do campo ("Começa com os dígitos/Começa com … — complete por inteiro"). A
validação no servidor é a mesma (com/sem máscara; nome sem acento/caixa). Testado: 829..., 1234...,
Renan..., Ana Ma..., Jo.... `tsc`/`eslint` limpos.

**25/10/2026 — dica com o valor completo:** `definirConfirmacao` passou a devolver em `dica` o valor
inteiro do cadastro: CPF/CNPJ formatados por `formatarDocumento` (novo, `confirmacao.ts`:
`000.000.000-00` / `00.000.000/0000-00`), nome com espaços colapsados. `inicioDoNome` foi removida. A
dica só chega ao próprio usuário: `obterTermoParaAceite(…, user.id)` é chamada com o usuário da sessão
(`reservas/novo/page.tsx` e `actions.ts`). `TermoAceite`: `previaDocumento` removida; apoio "Para
confirmar que é você, digite[ como está no cadastro]:" + pílula com `dica` (`font-mono` só em CPF/CNPJ).
`confereConfirmacao` inalterada.

## 59. Confirmação da reserva — card do roteiro (20/10/2026)

`src/app/reservas/novo/page.tsx` (Server Component): a consulta do roteiro passa a trazer `descricao` e
`roteiro_imagens ( url_imagem, principal, ordem )`. `fotos = ordenarImagens(...)` com a principal na
frente. Bloco "Alvo": capa `h-52 sm:h-64` (`next/image` fill, `priority`) + degradê
`from-[#0B2447]/85`, selo "Roteiro", título e localidade em branco; grade de 4 miniaturas
(`aspect-[4/3]`, a última com overlay "+N"); descrição em `whitespace-pre-line`. Demais blocos
(Data/Pessoas, adicionais, valores) inalterados. `tsc`/`eslint` limpos; a rota exige login, então a
verificação visual fica para a conta do usuário.

- **Ordem (20/10/2026):** o card do roteiro foi separado do card de Data/Pessoas/adicionais; sequência
  em `/reservas/novo`: card do roteiro → `PrevisaoTempoCard` → card de Data/Pessoas/adicionais →
  `ConfirmarReserva`.

- **20/10/2026:** o rótulo "Rota" da grade de specs de `RoteiroDetalheView` passou a "Local de partida" (valor inalterado).

- **Carrossel + lightbox (20/10/2026):** o modal de tela cheia de `GaleriaRoteiro` foi extraído para
  `src/components/ui/FotosLightbox.tsx` (controlado: `images`, `nome`, `indice`, `onMudar`, `onFechar`;
  teclado ← → Esc e trava do scroll do body) e é usado pela galeria do detalhe e por
  `src/app/reservas/novo/_components/GaleriaReserva.tsx` (client): capa clicável (`cursor-zoom-in`,
  selo "N fotos") + carrossel `overflow-x-auto snap-x` com todas as demais fotos (`w-[30%] sm:w-[23%]`,
  fatia da próxima à mostra; setas `sm:flex` que somem nas pontas via scroll/resize; hover com ícone
  `Expand`). A página passa `roteiro_imagens ( id, url_imagem, titulo, principal, ordem )`. Validado em
  rota temporária (removida) com as 7 fotos reais do Caixa D'aço — capa e miniaturas abrem o lightbox,
  setas/teclado navegam, Esc fecha — e na galeria pública do detalhe (lightbox extraído). `tsc`/`eslint`.

- **Chat na confirmação (20/10/2026):** `/reservas/novo/page.tsx` renderiza, entre o card do roteiro e a
  previsão, `<a href="/roteiros/{id}/chat" target="_blank" rel="noopener noreferrer">` (mesma rota e
  estilo do botão do `BookingCard`; ícones `MessageCircle` + `ExternalLink`, `sr-only` "abre em uma nova
  aba"), só quando `user.id !== roteiro.owner_id`. A rota de chat já exige login e registra a origem
  `roteiro` da conversa.

## 60. Home — vídeos do hero (20/10/2026)

`src/components/home/HeroSection.tsx`: `HERO_VIDEOS` (sorteio no cliente, após a montagem, para não
divergir da hidratação) passou a `['/videos/hero02.mp4', '/videos/hero03.mp4', '/videos/hero04.mp4']`
— `hero01.mp4` removido do sorteio. O arquivo continua em `public/videos/` (sem uso).

- **Altura + "Ver mais" (20/10/2026):** `<section id="hero-section">` = `h-[600px] md:h-[calc(100svh-8rem)]
  md:min-h-[540px] md:max-h-[640px]` (8rem = header `h-16` + ~64px do conteúdo seguinte à mostra).
  Botão `hidden md:flex` no rodapé do hero ("Ver mais", `text-[11px] uppercase tracking-[0.2em]
  text-white/75`, `ChevronDown` com `motion-safe:animate-[ver-mais_2.2s_ease-in-out_infinite]` —
  keyframe `ver-mais` em `globals.css`, 3px + opacidade). `irParaConteudo` rola até
  `#featured-charters-section` (ou o próximo irmão do hero, quando a seção não renderiza por falta de
  avaliações) com `window.scrollTo(top − 64px do header)`, `smooth` salvo `prefers-reduced-motion`.
  Medido no navegador: 1180×730 → hero 602px, 63px de conteúdo à mostra; 1440×900 e 1920×1080 → 640px;
  clique leva a seção a 64px do topo; 390px → botão oculto. `tsc`/`eslint` limpos.
- **Hero 30% menor (24/10/2026):** `<section>` = `min-h-[420px] md:h-[calc((100svh-8rem)*0.7)]
  md:min-h-[378px] md:max-h-[448px]`; o bloco de conteúdo = `min-h-[420px] py-8 md:min-h-0 md:h-full
  md:py-0 md:pb-12` (o `pb-12` reserva o rodapé do "Ver mais", que foi para `bottom-3`). Kicker
  `mb-2 md:mb-3`; `h1` `text-4xl md:text-5xl lg:text-6xl mb-3` (era `md:text-6xl lg:text-7xl mb-4`);
  subtítulo `text-sm md:text-lg mb-6` (era `text-base … mb-10`). Medido: 1440×900 → hero 448px,
  30px entre a barra e o "Ver mais"; 1280×720 → 414px, 13px; 390×844 → 532px, conteúdo inteiro
  abaixo do header.
- **Texto, passos e +10% (24/10/2026):** `<section>` = `min-h-[462px] md:h-[calc((100svh-8rem)*0.77)]
  md:min-h-[416px] md:max-h-[493px]`; conteúdo `min-h-[462px] py-8 md:min-h-0 md:h-full md:py-0` (sem
  o `pb-12`). Kicker "Passeios de barco com reserva 100% online" (`text-xs md:text-sm tracking-wider
  md:tracking-widest`, cabe em 1 linha em 390px); subtítulo "Do roteiro ao embarque — faça tudo pelo
  site, com pagamento seguro, em poucos minutos.". **"Ver mais" removido** (botão, `irParaConteudo`,
  `ChevronDown` e o keyframe `ver-mais` de `globals.css`). No lugar, `<ol>` `PASSOS` (`Search` /
  `Ship` / `CreditCard` em `text-cyan-300` + texto `text-white/80`, `ChevronRight` entre eles só a
  partir de `sm`, `flex-wrap`). Balão do Destino mantido. Medido: 1440×900 → 493px; 1280×720 → 456px;
  390×844 → 584px (passos em 2 linhas).
- **Espaçamento das seções (24/10/2026):** `FeaturedChartersSection` `py-16` → `py-8` e
  `TopRatedSection` `py-16` → `pt-8 pb-16`. Medido em 1440px: hero → kicker "Roteiros selecionados"
  32px (era 64); fim dos roteiros → "Coleção de destaque" 64px (era 128).

- **Balão do Destino (20/10/2026):** `HeroSection` — estado `dicaDestino` (timers: entra em 700 ms,
  sai em +15 s; limpos no unmount); `open(panel)` zera a dica. Elemento `absolute left-3 top-full mt-3`
  dentro do wrapper do `LocationPicker`, `pointer-events-none`, transição de opacidade/translate (500
  ms), fundo `bg-black/70 backdrop-blur-md` (seta idem, quadrado girado 45°), `Compass` `strokeWidth 1.5` `text-white/80`; oculto também enquanto
  `active === 'location'`. Mostrado a cada carregamento (sem `sessionStorage`). Medido no navegador:
  opacidade 0 no início, 1 em 1,5 s, 0 após o tempo (5 s na 1ª versão; agora 15 s), 0 ao clicar no Destino.

## 61. Header do site — logo por resolução (20/10/2026)

`src/components/layout/Header.tsx`: duas `<Image priority>` no `#header-logo` — `logo-vertical.svg`
(`h-14`, `lg:hidden`) e `logo-horizontal-header-site.svg` (459×130, `hidden lg:block h-[52px] w-auto`
≈ 184px de largura). Breakpoint `lg` (1024px): entre `md` e `lg` o menu já aparece e o logo largo
apertaria os links. Header segue `h-16`. Medido: 390/900px → vertical 54×56; 1024/1440px → horizontal
184×52; header 65px e topo do hero em 65px nos quatro tamanhos. `tsc`/`eslint` limpos.

- **Menu principal (20/10/2026):** `src/components/layout/NavPrincipal.tsx` (client) substitui o `<nav>`
  de links soltos do `Header`. `<nav id="main-nav" aria-label="Menu principal">` em pílula
  (`rounded-full border-slate-200/80 bg-slate-50/80 p-1`) com `MapPin`/`Ship`/`Tag` (os mesmos do `SearchTypeToggle`)
  (`strokeWidth 1.75`), divisórias `h-4 w-px bg-slate-200` (ocultas ao lado do item ativo), hover/ativo
  `bg-white text-[#0B3D91] shadow-sm` + ícone `text-cyan-600`, `aria-current="page"`. Item ativo por
  `usePathname` + `useSearchParams().get('tipo')` dentro de `<Suspense>` (fallback: o mesmo menu sem
  ativo — exigência do `useSearchParams` em rota pré-renderizada). `md`–`lg`: só ícones
  (`hidden lg:inline` no rótulo; `title`/`aria-label`). Medido: folga logo↔menu↔ações de 88px (768),
  21px (1024, com rótulos); sem estouro horizontal; ativo correto em /, /buscar, /buscar?tipo=embarcacao,
  /vendas, /roteiros/[id]. `tsc`/`eslint` limpos.

- **CTA do painel (20/10/2026):** `Header` — `<Link href="/painel">` `bg-[#0B2447] text-white rounded-full
  py-1.5 pl-1.5 pr-4` (40px, alinhado à cápsula do menu), ícone em `h-7 w-7 rounded-full bg-white/10
  ring-white/15` (`Anchor` se `isGestor`, senão `Megaphone`; `text-cyan-300`), hover `bg-[#0B3D91]` +
  `shadow-[#0B3D91]/25`, `ArrowUpRight` com espaço reservado (só opacidade/translate no hover, para não
  deslocar o menu — medido: posição do menu igual antes/no hover). Menu mobile: mesmo fundo e ícones.
  Itens do `NavPrincipal` com `px-3 xl:px-4` para manter folga em 1024px (21px; 768px → 76px; 1440px →
  137px; sem estouro). `tsc`/`eslint` limpos.

## 62. Pedido de acesso de gestor e Usuários no admin (22/10/2026)

**Problema:** qualquer conta virava `gestor` em um clique (`/api/painel/setup-role` e botão "Tornar-me
gestor"), e a rota oculta `/painel/usuarios` deixava qualquer gestor listar todas as contas e criar
usuários com o papel vindo do formulário — inclusive `admin`.

**Mudanças**
- `/painel/usuarios` (página, `CreateUserForm`, action `createUser`) **removida**. Nenhum fluxo da
  aplicação cria contas com papel escolhido.
- `GET /api/painel/setup-role` só garante a linha em `users` e redireciona; **não concede papel**.
- O papel `gestor` só é concedido pela aprovação do admin. Gestores já existentes não mudam.
- Chat do gestor restrito a quem tem vínculo (ver §21.2).

**Banco** — `supabase/migrations/20261022_solicitacao_gestor.sql`
- Enum `solicitacao_gestor_status`: `pendente | aprovada | recusada`.
- Tabela `solicitacao_gestor`: `user_id` → `users`, `status`, `nome`, `telefone` (E.164),
  `documento` (11 ou 14 dígitos), `estado_id`, `municipio_id`, `qtd_embarcacoes` (1–999),
  `mensagem` (≤ 1000), `observacao` (ao solicitante), `observacao_interna`, `decidido_em`,
  `decidido_por`, `created_at`, `updated_at`. Índice único parcial: **um pedido `pendente` por
  usuário**; recusado pode ser refeito (novo registro). RLS: `service_role_all` (TO service_role) e
  `user_select_own` (SELECT, `user_id = auth.uid()`); GRANTs da Data API.
- `decidir_solicitacao_gestor(p_id, p_aprovar, p_admin_id, p_observacao, p_observacao_interna)
  RETURNS uuid` — `SECURITY DEFINER`, EXECUTE só para `service_role`. Exige que `p_admin_id` seja
  admin, trava o pedido (`FOR UPDATE`), exige `pendente`, exige observação na recusa, grava a decisão
  e, se aprovado, insere `gestor` em `user_roles` **na mesma transação**. Erros:
  `apenas_admin`, `solicitacao_inexistente`, `solicitacao_ja_decidida`, `observacao_obrigatoria`.
- Validada em PGlite: pedido pendente duplicado, não-admin decidindo, recusa sem observação, dupla
  decisão, RLS (lê só os próprios, não insere) e EXECUTE negado a `authenticated`.

**Painel (solicitante)**
- `src/app/painel/(gestao)/layout.tsx`: sem `gestor`/`admin`, renderiza
  `src/components/painel/SolicitacaoGestor.tsx` no lugar do shell, com o último pedido
  (`ultimaSolicitacaoGestor`), estados e o perfil (nome, celular, CPF/CNPJ) para pré-preencher.
  Estados: **formulário** (sem pedido), **em análise** (pendente, com resumo) e **recusado**
  (observação da equipe + formulário pré-preenchido para novo pedido).
- `solicitarAcessoGestor(input)` (`src/lib/solicitacao-gestor-actions.ts`, `'use server'`): valida
  sessão, recusa quem já é gestor/admin, valida nome, celular E.164, CPF ou CNPJ
  (`isValidCpfOuCnpj`), município do estado escolhido, quantidade (1–999) e mensagem; insere o
  pedido (23505 → "Você já tem um pedido em análise"); completa `users.phone`/`cpf_cnpj` só se
  vazios; `after()` → e-mail a todos os admins.
- **Etapa Condução (01/11/2026, §95.10):** `SolicitacaoGestor` em 2 etapas (`passo` 0 = dados, 1 =
  condução; `hidden` mantém os campos montados; o submit do passo 0 valida e avança). `SolicitarAcessoGestorInput`
  ganhou `conducao: 'proprio' | 'equipe'` e `habilitacao: DocumentoPayload | null`; prop `habilitacao` (atual,
  do layout via `habilitacaoDoGestor`) para pedido refeito e para o "Pedido em análise".
- `/painel/cadastro`: o aviso pós-cadastro diz que o acesso passa pela aprovação da equipe. *(Desde
  26/10/2026 o cadastro é a aba "Criar conta" de `/painel/login`, que mantém o aviso — §93.)*

**Administrator** — novo menu **USUÁRIOS** (contador de pedidos pendentes), com abas
(`UsuariosAbas`):
- `/administrator/usuarios` — lista de **todas as contas, somente leitura**: busca por nome, e-mail,
  CPF/CNPJ ou celular; filtro por papel (cliente/gestor/admin via `user_roles!inner`); ordenação por
  nome ou cadastro; paginação no servidor (10/25/50). Colunas: usuário, papéis, CPF/CNPJ, celular,
  cadastro. Não cria contas nem altera papéis.
- `/administrator/usuarios/solicitacoes` — fila por status (Pendentes, Aprovados, Recusados, com
  contadores), 20 por página; pendentes do mais antigo ao mais novo. Cartão com e-mail, celular,
  documento, cidade, embarcações, mensagem e, se decidido, quem decidiu, quando e as observações.
  **Aprovar** (observação opcional) e **Recusar** (observação obrigatória) + observação interna, via
  `decidirSolicitacaoGestor` (`usuarios/actions.ts`) → RPC → `after()` e-mail ao solicitante.
- Dashboard: "Pedidos de gestor" entra no card de fila de análise; card de módulo "Usuários".
- Contagem: `contarSolicitacoesGestorPendentes()` (`src/lib/solicitacao-gestor.ts`).

**E-mails** — `src/lib/emails/solicitacao-gestor.ts` (layout padrão `montarEmailHtml`):
`notificarAdminsNovaSolicitacao` (para cada `user_roles.role = 'admin'`, botão "Analisar pedido") e
`notificarSolicitanteDecisao` (aprovado → "Entrar no painel"; recusado → observação + convite a novo
pedido). A observação interna nunca vai.

**Utilitários** — `src/lib/validators.ts`: `isValidCNPJ`, `maskCpfCnpj`, `isValidCpfOuCnpj`;
`src/lib/countries.ts`: `formatarTelefoneE164`.

## 63. Detalhe do roteiro — foto grande da embarcação e link "outros roteiros" (23/10/2026)

**`RoteiroDetalheDados.embarcacao`** ganhou `id: string`. Selecionado em `src/app/roteiros/[id]/page.tsx`
(`embarcacao ( id, nome, … )`) e em `buscarEmbarcacaoParaPreview` (`src/lib/preview-actions.ts`), que
alimenta a pré-visualização do painel.

**`EmbarcacaoFotosModal`** — nova prop `capa: string | null` (substitui a miniatura e a pílula do §56).
O gatilho passa a ser um `<button>` com `next/image` (`fill`, `object-cover`, hover `scale-105`,
`sizes="(min-width: 640px) 240px, 100vw"`) em `aspect-[16/10] w-full sm:w-60`, degradê inferior e
selo branco "`Camera` N foto(s)" (`bottom-2.5 left-2.5`; hover azul `#0B3D91`). O `aria-label`
descritivo foi mantido. Abre o modal no índice da `capa` dentro de `ordenarImagens` (fallback 0). Sem
`capa` ou sem imagens: quadro `bg-[#0B3D91]/10` com `Anchor`, não clicável. O nome da embarcação deixou de
ser renderizado pelo componente.

**`RoteiroDetalheView`** — bloco "Sobre a Embarcação": `flex-col sm:flex-row` com o modal (foto) à
esquerda e, à direita, nome (`text-lg font-semibold`), tipo, badge de modalidade de capitão e o link
`<a target="_blank" rel="noopener noreferrer">` "Veja outros roteiros desta embarcação" (`Ship` +
`ExternalLink`, `sm:mt-auto` para alinhar à base da foto). `href` =
`/embarcacoes/{embarcacao.id}/roteiros?data=&flex=&pessoas=&voltar=/roteiros/{roteiro.id}` (os três
filtros só quando presentes em `initialData`/`initialFlex`/`initialPessoas`). Sem `embarcacao.id`, o
link não renderiza. O grid de especificações abaixo não mudou.

Verificado no navegador (1280 px e 390 px; link com `target=_blank` e href correto; sem erros no
console). `tsc`/`eslint` limpos.

## 64. Central de notificações do cliente (23/10/2026)

> **25/10/2026:** a tabela `notificacao` ganhou `publico` ('cliente' | 'gestor') e passou a servir também o
> sino do painel do gestor — ver §87.

### 64.1 Modelo — `public.notificacao` (migration `20261023_notificacoes.sql`)

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid → `users` | destinatário (cliente) |
| `tipo` | text CHECK | `reserva_confirmada`, `reserva_recusada`, `reserva_cancelada`, `reserva_expirada`, `reserva_concluida`, `aguardando_pagamento`, `pagamento_aprovado`, `pagamento_recusado`, `reembolso`, `mensagem` (`NotificacaoTipo` em `src/types/supabase.ts`) |
| `titulo`, `mensagem` | text | texto pronto, em pt-BR (datas em Brasília) |
| `link` | text | caminho relativo (`/minhas-reservas#reserva-<id>`, `/reservas/<id>/pagar`, `/minhas-conversas/<id>/chat`) |
| `reserva_id` / `conversa_id` | uuid | ON DELETE CASCADE |
| `chave` | text | idempotência: único por `(user_id, chave)` |
| `quantidade` | int | mensagens agrupadas (tipo `mensagem`) |
| `lida_em` | timestamptz | null = não lida |
| `criada_em` | timestamptz | mensagem agrupada: momento da última |

Índices: `notificacao_chave_uniq (user_id, chave) WHERE chave IS NOT NULL`;
`notificacao_mensagem_aberta_uniq (user_id, conversa_id) WHERE tipo='mensagem' AND lida_em IS NULL`
(uma aberta por conversa); `(user_id, criada_em DESC)`; parcial de não lidas.

RLS: `service_role_all`; `user_select_own` (SELECT); `user_update_own` (UPDATE — marcar como lida pelo
browser). Ninguém além do banco/servidor insere. GRANTs da Data API conforme AGENTS.md. Tabela no
`supabase_realtime`.

### 64.2 Geração — triggers (SECURITY DEFINER, `search_path=public`, fuso America/Sao_Paulo)

Helper `notificar(user, tipo, titulo, mensagem, link, reserva_id, chave)` — `INSERT … ON CONFLICT
(user_id, chave) DO NOTHING`; `notificacao_item_nome(reserva_id)` = nome atual do roteiro ou
`item_nome`. EXECUTE revogado de `anon`/`authenticated`.

| Trigger | Quando | Notificação (chave) |
|---|---|---|
| `notificacao_reserva` | `reserva` AFTER UPDATE OF status (mudou) | `confirmada` (exceto vinda de `aguardando_pagamento` — coberta por "Pagamento aprovado"), `recusada` (+ recado do gestor, 200 chars), `cancelada`, `expirada`, `concluida` — `reserva:<id>:<status>` |
| `notificacao_pedido_insert` | `pedido` AFTER INSERT em `aguardando_pagamento` | prazo `expira_em` — `pedido:<id>:aguardando_pagamento` |
| `notificacao_pedido_status` | `pedido` status → `pago` / `reembolsado` / `reembolsado_parcial` | `pedido:<id>:<status>` |
| `notificacao_pagamento_recusado` | `pagamento` status → `recusado` com pedido ainda `aguardando_pagamento` | `pagamento:<id>:recusado` |
| `notificacao_mensagem` | `mensagem` AFTER INSERT de quem não é o `conversa.cliente_id` | upsert na notificação aberta da conversa: título "Nova mensagem de <nome>", texto = 160 chars, `quantidade + 1`, `criada_em = now()` |
| `notificacao_mensagem_lida` | `mensagem.lida_em` preenchida | marca lida a notificação `mensagem` da conversa do leitor |

Por estarem no banco, cobrem todos os caminhos (ação do gestor, webhook Asaas, cron, expiração lazy,
`concluirReservasVencidas`, admin). Backfill na migration: conversas com mensagens não lidas e pedidos
aguardando pagamento dentro do prazo.

### 64.3 E-mails (aplicação)

Os existentes continuam (`emailPagamentoPendente`, `emailPagamentoConfirmado`, `emailPedidoExpirado`,
`emailReservaRecusada`, aviso agrupado de conversas — cron `/api/cron/notificar-conversas`). Novos:

- `src/lib/emails/reserva-cliente.ts`: `emailReservaConfirmada(reservaId)` — `responderReserva`
  (agendamentos/actions) via `after()` quando confirma sem cobrança; `emailReservaCancelada(reservaId)`
  — `cancelarReserva` (minhas-reservas/actions) via `after()`.
- `src/lib/pagamentos/emails.ts`: `emailPagamentoRecusado` (botão "Tentar novamente" →
  `/reservas/<id>/pagar`) e `emailReembolso` (`parcial`). Disparados em `aplicarCobranca`
  (`webhook.ts`): recusa quando o status aplicado passa a `recusado` na parcela principal e o pedido
  aguarda pagamento; reembolso quando o UPDATE do pedido realmente muda para
  `reembolsado`/`reembolsado_parcial`. Helper `avisarCliente` nunca lança. `dadosParaEmail` passou a
  trazer `status` e `expira_em`.

### 64.4 Interface

- `src/lib/notificacoes/apresentacao.ts` — tipo `Notificacao`, `VISUAL_NOTIFICACAO` (ícone lucide +
  cores por tipo), `tituloNotificacao` (agrupadas: "N novas mensagens de…"), `quandoNotificacao`
  ("agora", "há 5 min", "há 3 h", "há 2d", dd/mm).
- `src/components/notificacoes/useNotificacoes(userId, { limite, apenasNaoLidas, onNova })` — lista
  + contagem de não lidas (`count: 'exact'`), canal Realtime `postgres_changes` filtrado por
  `user_id=eq.<id>` (após `authorizeRealtime`), `onNova` em INSERT ou UPDATE recente não lido;
  `marcarLida(id)` e `marcarTodasLidas()` otimistas (UPDATE com a sessão do usuário).
- `NotificacaoItem` (link + marca lida; `compacto` = 2 linhas) e `SinoNotificacoes` (botão 40px com
  badge vermelho, dropdown `sm:w-[24rem]` / `fixed inset-x-3` no celular, skeleton, vazio, toast
  `role=status` com `animate-aviso` e sino `animate-sino` — keyframes em `globals.css`, desligados em
  `prefers-reduced-motion`).
- `Header` — renderiza `SinoNotificacoes` para logados em todas as larguras; lê `users.name` e
  `avatar_url` do próprio usuário (policy `user_read_own`) com fallback no metadata. Menu mobile
  (logado): cartão `bg-slate-50` com foto/iniciais, nome e e-mail, depois Minha conta → Minhas
  conversas → Minhas reservas → Favoritos → `<hr>` → Sair.
- `UserMenu` — gatilho com iniciais + primeiro nome (`max-w-[7.5rem] truncate`), calculados por
  `identificacaoUsuario(displayName, email)` (exportada; 1ª letra do primeiro e do último nome; sem
  nome, a parte local do e-mail) — também usada no menu mobile. Itens: Minha conta, Minhas conversas,
  Minhas reservas, Favoritos, Sair (sem "Notificações": o acesso é pelo sino).
- `/notificacoes` (`src/app/notificacoes/page.tsx`, exige login) + `ListaNotificacoes` (abas
  Todas/Não lidas, páginas de 20).
- `/minhas-reservas`: cada card tem `id="reserva-<id>"`, `scroll-mt-24` e anel em `:target`.
- `MinhaContaForm` — nota de que e-mails de reserva/pagamento são sempre enviados.

Verificado: `tsc`/`eslint` limpos; páginas compilam; visual do dropdown e do menu conferido no
navegador com dados de exemplo. Ponto de atenção: o cron de conversas está diário em `vercel.json`.

## 65. Google Analytics 4 (23/10/2026)

**Carga** — `src/components/analytics/GoogleAnalytics.tsx` no `<body>` do layout raiz
(`src/app/layout.tsx`): dois `next/script` `afterInteractive` (gtag.js + `gtag('config', GA_ID)`).
Renderiza só se `VERCEL_ENV === 'production'` (fora da Vercel: `NODE_ENV === 'production'`). ID:
`NEXT_PUBLIC_GA_ID`, padrão `G-4QJF8H6EDJ` (`GA_ID` em `src/lib/analytics.ts`). Sem
`@next/third-parties` (não instalado; `next/script` dá controle de `set`/eventos). Sem CSP no projeto
— se uma for criada, liberar `googletagmanager.com` e `*.google-analytics.com`.

**Page views** — automáticos: o `config` envia o 1º; as navegações client-side do App Router geram
`page_view` pela medição otimizada do GA4 (eventos de histórico). Não enviar `page_view` manual
(duplicaria).

**`src/lib/analytics.ts`** (client-safe): `rastrear(evento, params)` — acrescenta `area`
(`site`/`painel`/`admin` pelo pathname) e espera o `gtag` existir (até ~6 s, 300 ms por tentativa;
sem tag, no-op). `rastrearUmaVez(chave, …)` — dedupe por navegador em `localStorage` (`ga:<chave>`).
`identificarUsuario(userId, perfil)` — `gtag('set', { user_id })`, `user_properties.perfil` e, para
admin, `traffic_type: 'internal'`.

**Componentes** — `IdentificarUsuario` (dentro do `GoogleAnalytics`): `getUser` + `onAuthStateChange`
(SIGNED_IN/SIGNED_OUT) → papéis em `user_roles` (RLS própria) → perfil admin > gestor > cliente;
deslogado = visitante. `EventoAnalytics({ evento, params, chave, umaVez })`: dispara ao montar em
páginas server-side; guarda por `useRef` (uma vez por `chave`, inclusive no StrictMode); `chave`
nova → novo envio.

**Eventos**

| Evento | Onde | Parâmetros |
|---|---|---|
| `search` | `src/app/buscar/page.tsx` (só página 1; chave = local/município/data/pessoas/aba/tipo) | `search_term` (`local` ou aba), `aba`, `data_passeio`, `pessoas`, `resultados` |
| `view_item` | `src/app/roteiros/[id]/page.tsx` (não na prévia do painel) | `currency`, `value` (`preco_base`), `items[]` (id, nome, `roteiro`, cidade, embarcação) |
| `begin_checkout` | `ConfirmarReserva` (montagem) | `value` (`valoresParaCliente`, sem cupom), `items`, `modalidade`, `pessoas` |
| `solicitar_reserva` | `ConfirmarReserva` (`criarReserva` ok) | `value`, `item_id`, `modalidade`, `pessoas`, `cupom` |
| `add_payment_info` | `CheckoutPagamento.pagar` (cobrança criada) | `value`, `payment_type`, `parcelas` |
| `purchase` | `/reservas/[id]/pagar` com pedido `pago` (`umaVez`) | `transaction_id` (nº do pedido — o GA deduplica), `value`, `payment_type`, `coupon`, `items` |
| `iniciar_conversa` | `/roteiros/[id]/chat`, `/embarcacoes/[id]/chat`, `/vendas/[id]/chat` (`umaVez` por item) | `origem`, `item_id` |
| `clique_anunciar` | `Header` (CTA desktop e menu mobile, só para quem não é gestor) | `posicao` |
| `sign_up` | `AcessoGestorForm` (§93): `signUp` ok, ou clique em login social na aba "Criar conta" | `method` (`email`/provedor), `perfil: 'gestor'` |
| `login` | `AcessoGestorForm` (§93): `signInWithPassword` ok, ou clique em login social na aba "Já tenho conta" | `method`, `perfil: 'gestor'` |
| `solicitar_acesso_gestor` | `SolicitacaoGestor` (envio ok) | `qtd_embarcacoes` |
| `gestor_respondeu_reserva` | `ReservaAcoes` (painel) | `resposta` (`aceitou`/`recusou`) |

**Configuração no GA4 (admin, fora do código)**
1. Eventos-chave: `purchase`, `solicitar_reserva`, `iniciar_conversa`, `solicitar_acesso_gestor`.
2. Dimensões personalizadas — evento: `area`, `aba`, `modalidade`, `origem`, `posicao`, `resposta`,
   `payment_type`; usuário: `perfil`. Métrica: `resultados`, `pessoas`.
3. Admin → Coleta → Filtros de dados → "Internal Traffic" → **Ativo** (o código envia
   `traffic_type=internal` para admins).
4. Identidade nos relatórios: "Combinada" (usa o User-ID); Google Signals para dados demográficos;
   retenção de dados em 14 meses; vincular o Search Console.

**Limitações** — o 1º `page_view` sai antes do `set` de user_id/perfil (só os seguintes levam);
`purchase` depende do cliente ver a tela de pedido pago (webhook confirma no servidor) — evolução:
Measurement Protocol em `confirmarPedidoPago` com `client_id` capturado no checkout. Consentimento
de cookies (LGPD): §66 — removido em 25/10/2026.

Verificado em dev forçando a tag (hits respondidos com 204 no navegador de teste): carregamento do
roteiro → 1 `page_view` + 1 `view_item`; navegação interna para a busca → 1 `search` + 1 `page_view`.
Sem a tag (dev normal), nenhum script do Google e nenhum erro. `tsc`/`eslint` limpos.

## 66. Consentimento de cookies — LGPD + Consent Mode v2 (23/10/2026) — REMOVIDO (25/10/2026)

> **Removido em 25/10/2026.** Apagados `src/lib/consentimento.ts`, `src/lib/consentimento-actions.ts`,
> `src/components/consentimento/` (`BannerCookies`, `PreferenciasCookies`, `useConsentimento`) e
> `src/app/minha-conta/_components/PrivacidadeCookies.tsx`; `<BannerCookies />` saiu do layout raiz e a
> seção/aba `#privacidade` saiu de `MinhaContaForm`. `GoogleAnalytics.tsx` e `IdentificarUsuario.tsx`
> voltaram à versão anterior a `8decaa3`: sem `gtag('consent', …)` (GA grava `_ga*` para todos) e
> `user_id` enviado sempre para usuário logado. `privacy/page.tsx` §6: Medição por legítimo interesse
> (art. 7º, IX), controle pelo navegador, linha `boatzy_consentimento` removida da tabela, duração dos
> `_ga*` sem "só com sua permissão"; data 25/10/2026. A tabela `consentimento_cookies` (migration
> `20261023b`) **foi mantida** (histórico; sem escrita). Para reativar: restaurar os arquivos do commit
> `8decaa3`. O texto abaixo é o registro de como funcionava.

**Cookie** `boatzy_consentimento` (1st party, `Path=/`, `SameSite=Lax`, `Secure` em https,
`Max-Age` 365 d **renovado a cada visita** por `renovarConsentimento()` no banner) com JSON
`{ id (uuid anônimo do navegador), medicao: boolean, v (versão da política), em (ISO) }`.
`VERSAO_POLITICA_COOKIES = '2026-10-23'` (só registro; o banner não reaparece por troca de versão).

**`src/lib/consentimento.ts`** (client-safe): `lerConsentimento`, `parseConsentimento`,
`snapshotConsentimento`/`assinarConsentimento` (para `useSyncExternalStore`; evento de janela
`boatzy:consentimento`), `salvarConsentimento(medicao)` → grava o cookie, `gtag('consent','update',
{ analytics_storage })`, apaga `_ga`, `_ga_*`, `_gid` (host + cada domínio-pai) ao recusar e dispara o
evento. **`src/lib/consentimento-actions.ts`** — server action `registrarConsentimento({ visitanteId,
medicao, versaoPolitica, origem })`: valida uuid/origem, liga `user_id` da sessão, guarda `user-agent`
(400 chars); nunca lança.

**GA** (`GoogleAnalytics.tsx`): o script inline vem antes do gtag.js e faz `gtag('consent','default',
{ analytics_storage, ad_storage, ad_user_data, ad_personalization: 'denied', wait_for_update: 500 })`,
`set ads_data_redaction`, lê o cookie e, se `medicao === true`, `consent update granted` — tudo antes
do `config` (1ª página já medida para quem aceitou). Modo **avançado**: negado → pings sem cookie
(`gcs=G100`); concedido → `gcs=G101` e cookies `_ga*`. `IdentificarUsuario` só envia `user_id` com
Medição aceita e reaplica no evento de consentimento.

**Interface** — `src/components/consentimento/`: `useConsentimento()` (`pronto` false no
servidor/hidratação → sem piscar; `escolher(medicao, origem)` salva e registra), `BannerCookies` (no
`<body>` do layout raiz; oculto em `/administrator*` e para quem já tem o cookie; botões "Recusar
opcionais" e "Aceitar todos" com o mesmo estilo; mobile: folha inferior, botões empilhados),
`PreferenciasCookies` (modal `role=dialog`, Necessários travado, switch Medição, "Salvar escolhas" /
"Aceitar todos"; ESC/clique fora fecham; bottom-sheet no celular). Minha conta:
`src/app/minha-conta/_components/PrivacidadeCookies.tsx` (seção `#privacidade`, aba "Privacidade",
status atual + "Gerenciar cookies", origem `minha_conta`).

**Banco** — migration `20261023b_consentimento_cookies.sql`: `consentimento_cookies (id,
visitante_id, user_id → users ON DELETE SET NULL, medicao, versao_politica, origem CHECK
banner|minha_conta, user_agent, criado_em)`; índices por visitante e por usuário; RLS
`service_role_all` + `user_select_own`; GRANTs da Data API. Histórico: a escolha vigente é a linha mais
recente.

**Política** — `src/app/privacy/page.tsx` §6 (`id="cookies"`, âncora usada pelo banner/modal):
categorias e bases legais (art. 7º I, V, IX), Consent Mode, registro da escolha, revogação em Minha
conta, tabela (`sb-…-auth-token`, `boatzy_consentimento`, `boatzy_recent_locations`,
`boatzy:tutorial-painel:v1`, `ga:…`, `_ga`, `_ga_4QJF8H6EDJ`) e transferência internacional (Google).

Verificado no navegador com a tag forçada em dev (hits respondidos com 204): antes da escolha —
banner visível, nenhum cookie `_ga`, `page_view` com `gcs=G100`; "Aceitar todos" — banner some,
`_ga`/`_ga_4QJF8H6EDJ` criados, hits `G101`; "Recusar opcionais" — só `boatzy_consentimento`, hits
`G100`; `/administrator/login` — sem banner. Visual conferido em 1280 px e 390 px (banner e modal).
`tsc`/`eslint` limpos. A revogação em Minha conta (exige login) não foi exercitada no navegador.

## 67. Campo Destino — destinos populares e busca por título do roteiro (24/10/2026)

- **`GET /api/buscar/locais?populares=1`** (`src/app/api/buscar/locais/route.ts`): top 5 municípios
  por nº de roteiros `ativo = true` (`municipio_id` = ponto de saída), empate → A–Z. O cache de
  ofertas (5 min) passou a guardar `{ ids, roteirosPorMunicipio }`; `LocalResult` ganhou
  `totalRoteiros` (também nas respostas de `?q=`).
- **`GET /api/buscar/roteiros?q=`** (novo, `src/app/api/buscar/roteiros/route.ts`): `q` ≥ 2 letras
  (senão `[]`); até 5 roteiros ativos cujo título normalizado (NFD, sem acento, minúsculo) contém
  **todas** as palavras de `q`; ordem: título que começa com `q` → A–Z. Lê com `supabaseAdmin` (RLS
  não libera `roteiro` ao público); índice `{ id, nome, chave, localidade }` em cache por instância
  (5 min), carregado em páginas de 1.000. A imagem (`roteiro_imagens`, principal ou a primeira) é
  buscada só para os 5 resultados. Erro → 500 `{ error }`.
  ```ts
  type RoteiroSugestao = { id: string; nome: string; localidade: string | null; imagem: string | null };
  ```
- **`LocationPicker`**: ao abrir, `carregarPopulares()` (promise em módulo — uma requisição por
  visita; falha limpa a promise para tentar de novo) → seção "Destinos populares" (ícone
  `TrendingUp`) quando a busca está vazia, antes de "Buscas recentes". Com `buscarRoteiros`, o
  debounce de 300 ms consulta `/api/buscar/locais` e `/api/buscar/roteiros` em paralelo
  (`buscarLista<T>`, erro → `[]`). Render ao digitar: cidades com `temOfertas` → seção "Roteiros"
  (`<Link href="/roteiros/{id}">`, miniatura `next/image` 36 px ou ícone `Ship` — também quando a imagem falha, via `onError` → `imagensComErro`) → "Outras cidades"
  (cabeçalho só quando há roteiros). Enter/escolha ao carregar (`escolherPrimeira`) segue essa ordem;
  roteiro abre via `window.location.href`. Placeholder com `buscarRoteiros`: "Cidade ou nome do
  roteiro". O dropdown ganhou `text-left` (herdava `text-center` do hero nos cabeçalhos de seção).
- **`HeroSection`**: `buscarRoteiros={searchType === 'roteiro'}`. `FiltrosLaterais` não passa a prop
  (só ganha os destinos populares).
- **Testes:** navegador (dev, 1400 px): abrir o campo mostra "Florianópolis, SC · 4 roteiros"; "ilha"
  → seção Roteiros (Ilha do Campeche, Ilha do Francês, com foto) antes de "Outras cidades";
  "florian" → Florianópolis com passeios primeiro; "campeche" + Enter abre
  `/roteiros/d9b5920c-…`. Sem erros no console. `tsc`/`eslint` limpos.

## 68. Home — "Quem navegou, recomenda" (avaliações 5 estrelas) (24/10/2026)

- **`getAvaliacoesCincoEstrelas(limit = 6)`** (`src/lib/avaliacoes.ts`, server-only): `avaliacao` com
  `status = 'aprovada'`, `nota = 5`, `roteiro_id` e `comentario` não nulos, `created_at desc`,
  `limit × 3` de folga; descarta comentário só com espaços; busca os roteiros (`ativo = true`,
  `municipios ( nome, estados ( uf ) )`) numa segunda query (não há FK `avaliacao → roteiro` declarada
  para embed) e descarta os inativos. Autor via `users!avaliacao_cliente_id_fkey ( name, avatar_url )`
  reduzido por `nomeCurto` ("Ana Souza Lima" → "Ana L."; um nome só fica igual; vazio → "Cliente
  Boatzy").
  ```ts
  type AvaliacaoDestaque = {
    id: string; comentario: string; created_at: string;
    autor: string; avatarUrl: string | null;
    roteiro: { id: string; nome: string; localidade: string | null } | null;
  };
  ```
- **`AvaliacoesHomeSection`** (`src/components/home/AvaliacoesHomeSection.tsx`, Server Component):
  `null` sem avaliações; `#avaliacoes-section`, `bg-areia`, cabeçalho no padrão das seções da
  home ("Avaliações reais" / "Quem navegou, recomenda"). Cards em `flex flex-wrap justify-center`
  (`w-full md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]`): 5 `Star` `fill-destaque`, `Quote`, comentário
  `line-clamp-6 whitespace-pre-line`, avatar (ou inicial), autor, mês/ano (`formatarData(…, { month:
  'long', year: 'numeric' })`), rodapé `<Link href="/roteiros/{id}">` com nome · cidade (truncado,
  `title` com o texto completo).
- **`src/app/page.tsx`**: Hero → FeaturedCharters → TopRated → **AvaliacoesHome** → Benefits → Moments.
- **Testes:** navegador (1440px) com a única avaliação 5★ aprovada da base: card centralizado, "Renan
  G.", "julho de 2026", link para o roteiro. `tsc`/`eslint` limpos.

## 69. Home — vitrines por "últimos cadastrados" enquanto não há avaliações (24/10/2026)

- **`getRoteirosRecentes(limit = 3)`** (`src/lib/roteiros-top.ts`): `roteiro` `ativo = true`,
  `created_at desc`, mesmo select do card da busca; agrega `getAvaliacoesResumoPorRoteiro` (sem
  avaliação → `media 0, total 0`). Retorna `RoteiroTopCard[]`.
- **`getEmbarcacoesRecentes(limit = 4)`** (`src/lib/embarcacoes-top.ts`): ids de `embarcacao_id` de
  roteiros ativos → `embarcacao` nesses ids com `status = 'ativo'`, `created_at desc`; agrega
  `getAvaliacoesResumoPorEmbarcacao`. Select e montagem do card extraídos para `DETALHE_SELECT` /
  `paraCard` (compartilhados com `getEmbarcacoesTopAvaliadas`).
- **`FeaturedChartersSection`** / **`TopRatedSection`**: usam as funções acima; títulos "Novos
  Roteiros" / "Novas Embarcações" (kickers mantidos); `null` sem itens.
- **`FeaturedRoteiros`** / **`TopRatedBoats`**: nova prop `porProximidade` (padrão `true`); as seções
  passam `false` → não chamam `/api/roteiros/top-avaliados` / `/api/embarcacoes/top-avaliadas`.
  `avaliacaoResumo` vai `null` quando `total = 0` (card mostra "Novo").
- **TODO(avaliações) — como reverter:** nas duas seções, trocar `getRoteirosRecentes(3)` por
  `getRoteirosTopAvaliados({ limit: 3 })` e `getEmbarcacoesRecentes(4)` por
  `getEmbarcacoesTopAvaliadas({ limit: 4 })`, remover `porProximidade={false}` e restaurar os títulos
  "… Mais Bem Avaliados/Avaliadas". RPCs, rotas de proximidade e funções do ranking continuam no código.
- **Testes:** navegador (1440px) comparado ao banco: roteiros Ilha do Campeche, Tinguá, Ilha do
  Francês (Itapema, inativo, fora); embarcações Dagarana, Danifer - Fairline Squadron 55, Luxury 52ft
  (Danifer em análise e Blue Horizon Star sem roteiro, fora). `tsc`/`eslint` limpos.


## 70. Paleta oficial aplicada à home (24/10/2026)

Tokens e regras: §2.3. Arquivos migrados: `src/app/globals.css`, `src/components/home/**`
(seções e pickers da busca, inclusive `search/venda/*`), `src/components/layout/{Header,Footer,NavPrincipal,EntrarMenu,UserMenu}.tsx`,
`src/components/ui/EmbarcacaoCard.tsx` e `src/components/consentimento/BannerCookies.tsx`.
Header, Footer, card e banner são compartilhados — a mudança aparece em todas as páginas que os usam.

| Antes | Depois |
|---|---|
| `#0B2447` e `#0B3D91` (texto, fundo, borda, ring, overlay) | `marinho` |
| `hover:bg-[#092E6E]`, `hover:bg-[#0B3D91]` sobre fundo navy | `hover:bg-marinho-escuro` |
| Gradiente de título `from-[#0B3D91] to-cyan-500` / selo `to-cyan-400` | `from-marinho to-turquesa` |
| `text-cyan-300` (sobre fundo escuro) | `text-turquesa` |
| `text-cyan-600` / `text-cyan-700` / `text-emerald-600` (sobre claro) | `text-turquesa-escuro` |
| `bg-cyan-50`, `from-cyan-50`, `from-cyan-200/80 to-teal-200/80` | `bg-turquesa/10`, `from-turquesa/10`, `from-turquesa/35 to-turquesa/15` |
| `DatePicker` intervalo `bg-cyan-100 text-cyan-800` | `bg-turquesa/15 text-marinho` |
| Estrelas `fill-amber-400 text-amber-400` | `fill-destaque text-destaque` |
| Hero "seu" com gradiente `cyan-300 → teal-300` | `text-destaque` (único amarelo de texto da home) |
| Seções `bg-slate-50/50` (Novos Roteiros, Avaliações, Inspire-se) | `bg-areia` |
| `text-slate-800` (títulos de card) | `text-grafite` |

Mantidos de propósito: escala `slate` para neutros, `amber-50/800` do aviso de geolocalização e
`red-*` de erro (semânticos). **Testes:** navegador 1366px — hero, vitrines, avaliações, benefícios
e Footer renderizados com os novos tokens (Footer `rgb(14, 47, 79)`), 0 erros de console.

## 71. Paleta oficial aplicada a todo o site público (24/10/2026)

Escopo: `src/app/**` e `src/components/**` exceto `src/app/{administrator,painel,api}` e
`src/components/{painel,administrator}`; mais `src/lib/notificacoes/apresentacao.ts` (ícone
"Mensagem" da central de notificações), `src/lib/emails/layout.ts` e `src/lib/notificacoes-conversa.ts`
(e-mails). Componentes compartilhados com o painel (ex.: `chat/`, `publicacao/`) também mudaram lá.
79 arquivos `.tsx/.ts` migrados por script (mapeamento abaixo, aplicado linha a linha).

Mapeamento, além do de §70:

| Antes | Depois |
|---|---|
| `from-[#0B3D91] to-[#0B2447]` / `from-[#0B2447] to-[#0B3D91]` (fundos escuros com texto branco: cards "Por que reservar", cabeçalho do modal de fotos, ícone do lightbox) | `from-marinho to-marinho-escuro` / `from-marinho-escuro to-marinho` |
| `hover:X-marinho` igual à base `X-marinho` após a troca (antes navy → royal) | `hover:bg/border-marinho-escuro`, `hover:text-turquesa-escuro` |
| `[#092E6E]` | `marinho-escuro` |
| `shadow-[#0B3D91]/25` | `shadow-marinho/25` |
| `border-cyan-200` | `border-turquesa/40` |
| `bg-cyan-400/500`, `ring-cyan-400` (pontos, anel da miniatura ativa) | `bg-turquesa`, `ring-turquesa` |
| `text-cyan-200…500` / `text-cyan-600…800` | `text-turquesa` / `text-turquesa-escuro` |
| Título em gradiente `from-cyan-300/400 to-teal-300/400` sobre fundo escuro (`/experiencias`) | `text-turquesa` (gradiente oficial some sobre marinho) |
| `/sobre` CTA `from-cyan-500 to-teal-500 … text-white` | `bg-turquesa hover:brightness-110 text-marinho` (branco sobre turquesa = 2,5:1) |
| `/sobre` ícones `from-cyan-500/20 to-teal-500/20` | `from-turquesa/25 to-turquesa/10` |
| Itinerário do roteiro: paradas `bg-[#5B8DEF]` | `bg-turquesa/60` (entre o marinho da saída e o turquesa da chegada) |
| Estrelas `fill-amber-400 text-amber-400` (busca, `/boats/[id]`, avaliações, avaliar reserva) | `fill-destaque text-destaque` |
| `text-slate-800` / `text-slate-900` (texto) | `text-grafite` |
| Fundo de página `min-h-screen … bg-slate-50`, `<main className="flex-1 bg-slate-50">`, `<section … bg-slate-50>` | `bg-areia` |
| `MapaResultados` pin `#0B2447` / ativo `#0B3D91` | `#0E2F4F` / ativo `#17B5B0` |
| E-mails: `#0B2447` e `#0B3D91` (cabeçalho, títulos, botão) | `#0E2F4F` |
| E-mail de conversa: selo `background:#e8eefb;color:#0B3D91` | `background:#E3F6F6;color:#0D7A76` |
| Contato (`contact/actions.ts`): título do e-mail interno `#0B2447` | `#0E2F4F` |

Mantidos de propósito: `slate-*` neutros (inclusive `bg-slate-50` de inputs, hovers e cartões
internos), vermelho/verde/âmbar semânticos, violeta/céu/índigo dos status em `minhas-reservas` e
da `PrevisaoTempoCard` (inclusive `to-cyan-50` do degradê de céu), laranja de "devolvido para
ajustes" (`publicacao/`), cores oficiais de Google/Facebook/Instagram e `bg-[#F8F9FB]` do `ChatBox`.

**Testes:** `tsc --noEmit` e `eslint` nos arquivos alterados limpos; navegador 1366px em `/buscar`,
`/roteiros/[id]`, `/sobre`, `/help`, `/vendas`, `/entrar`, `/contact` — todas 200, sem erro de
console, cores da paleta aplicadas (fundo areia, botões/abas marinho, selos turquesa).

## 72. Paleta — verde decorativo/sucesso e campos ativos no site público (24/10/2026)

Complemento de §71, que tinha mantido `emerald-*`/`green-*` como semântico. Nas páginas de roteiro
(`roteiros/[id]/_components/*`), embarcação (`embarcacoes/[id]/*`, `boats/[id]`), checkout
(`reservas/novo/*`, `reservas/[id]/pagar/*`), `termos/TermoAceite`, vendas, Minha Conta, Minhas
reservas, telas de login/senha/contato e `auth/PasswordRequirements`, o verde era cor de marca ou de
confirmação e foi trocado:

| Antes | Depois |
|---|---|
| `bg-emerald-50`, `bg-emerald-50/70`, `bg-green-50` | `bg-turquesa/10` |
| `bg-green-100` | `bg-turquesa/15` |
| `bg-emerald-400/20` | `bg-turquesa/20` |
| `border-emerald-200` | `border-turquesa/40` |
| `bg-emerald-400/500` (pontos, legenda "menor preço") | `bg-turquesa` |
| `text-emerald-500`, `text-green-500` (ícones) | `text-turquesa` |
| `text-emerald-600/700`, `text-green-600/700` (texto) | `text-turquesa-escuro` |
| `text-emerald-800/900` (texto sobre tinta clara) | `text-marinho` |
| `TermoAceite` barra de leitura: andamento `bg-turquesa` / concluída `bg-emerald-500` | `bg-turquesa` / `bg-turquesa-escuro` |
| Vendas "Preço reduzido" `bg-emerald-600 text-white` (selo) / `text-emerald-600` (sidebar) | `bg-destaque text-marinho` / pílula `bg-destaque/30 text-marinho` |
| Campo ativo `border-slate-800 ring-slate-800` (`BookingCard`) e `ring-slate-800` (pickers da busca) | `border-marinho ring-marinho` / `ring-marinho` |
| `DatePicker` flexibilidade selecionada `bg-slate-800 border-slate-800` | `bg-marinho border-marinho` |
| `GuestPicker` `hover:border-slate-800 hover:text-grafite` | `hover:border-marinho hover:text-marinho` |

Mantidos: `STATUS_CONFIG` "Confirmada" de `minhas-reservas/page.tsx` (`bg-emerald-100 text-emerald-700`
— legenda de status), ícone do WhatsApp (`MessageCircle text-emerald-500` em `RoteiroAcoes` e
`VendaSidebar`), âmbar de alerta, vermelho de erro, `PrevisaoTempoCard`, véus de modal
(`bg-slate-900/40…85`) e fundo do visualizador de fotos (`bg-slate-900/950`).

**Testes:** `tsc`/`eslint` limpos; navegador 1366px em `/roteiros/[id]` (campo de data ativo com
contorno marinho, selos turquesa) e `/embarcacoes/[id]` sem erro de console. Checkout não
renderizado no teste (exige sessão e reserva), conferido por código: nenhuma cor fora da paleta
além das semânticas listadas.

## 73. Detalhe do roteiro — specs sem Capacidade e Embarcação (24/10/2026)

- `src/app/roteiros/[id]/_components/RoteiroDetalheView.tsx`: removidos da grade de specs os itens
  "Capacidade" (`roteiro.quantidade_pessoas`, ícone `Users` — import removido) e "Embarcação"
  (`roteiro.embarcacao.nome`, ícone `Anchor`, que segue importado para o selo "… incluída"). A grade
  continua `grid-cols-2 md:grid-cols-3`; "Local de partida" ganhou `col-span-full` (linha própria,
  `truncate` só corta em telas estreitas). Ordem: Duração · Saída · Retorno Aproximado / Local de partida.
- Dados não mudaram: `quantidade_pessoas` segue sendo usado no `capacidade` do `BookingCard`
  (`capacidadeMaxima(roteiro.quantidade_pessoas, embarcacao.capacidade − tripulacao)`); nome e
  capacidade da embarcação seguem no bloco "Sobre a Embarcação". A prévia do painel
  (`montarPreviewRoteiro` → `RoteiroDetalheView`) herda a mudança.
- **Testes:** `tsc`/`eslint` limpos; navegador 1366px e 390px em `/roteiros/[id]` — 4 itens na
  grade (Duração, Saída, Retorno Aproximado, Local de partida), rota completa no desktop, sem erro de console.

## 74. Detalhe do roteiro — accordion "Equipamentos e Acessórios da embarcação" (24/10/2026)

- **Novo `src/app/roteiros/[id]/_components/EquipamentosEmbarcacao.tsx`** (`'use client'`):
  ```ts
  type CategoriaEquipamentos = {
    titulo: string;
    singular: string; plural: string;      // rótulos da contagem no resumo fechado
    icone: 'seguranca' | 'acessorios' | 'comodidades';  // → ShieldCheck | Waves | Sofa
    itens: string[];
  };
  props: { categorias: CategoriaEquipamentos[] }
  ```
  O ícone vai por **chave** (mapa `ICONES` no componente) porque `RoteiroDetalheView` é Server
  Component e não pode passar componentes/funções como prop para um Client Component (gerava 500
  "Functions cannot be passed directly to Client Components").
- Visual: cartão `mt-5 rounded-xl border border-slate-100 bg-white` dentro do card "Sobre a
  Embarcação". Cabeçalho = `<button aria-expanded aria-controls>`: ícone `ListChecks` em
  `bg-turquesa/10 text-turquesa-escuro`, título "Equipamentos e Acessórios da embarcação"
  (`text-sm font-semibold text-marinho`), resumo `text-xs text-slate-500` ("N itens de segurança ·
  N acessórios · N comodidades", singular/plural por categoria, só das não vazias), botão circular com
  `ChevronDown` (`bg-slate-100` fechado → `bg-marinho text-white` aberto, seta gira 180°).
- Expansão: `grid` + `grid-rows-[0fr]→[1fr]` (`duration-300`), mesmo padrão de `AddonsAccordion` e
  do FAQ; conteúdo com `inert` quando fechado (fora do foco e da árvore de acessibilidade). Começa
  fechado. Foco do cabeçalho: `outline-none focus-visible:ring-2 ring-inset ring-marinho/25` com
  `rounded-xl` (antes um outline marinho de cantos retos aparecia após o clique).
- Aberto (layout "ficha técnica", revisado em 24/10/2026): contêiner `border-t px-4 sm:px-5 pt-5
  pb-6 space-y-7`; por categoria uma `<section>` com `<h3>` = ícone `h-3.5 text-marinho` + título
  `text-[11px] font-semibold uppercase tracking-wider text-marinho` (mesmo padrão dos rótulos de
  specs do site) + contagem "N itens" à direita (`ml-auto text-[11px] text-slate-400 tabular-nums`);
  `<ul>` `grid-cols-1 sm:grid-cols-2 sm:gap-x-8` (2 colunas no máximo — 3 quebrava nomes longos e
  desalinhava as linhas); cada `<li>` é uma linha `min-h-10 py-2 border-t border-slate-100` com
  `Check` `h-3.5 strokeWidth 2.5 text-turquesa-escuro` (sem círculo) + nome `text-sm
  text-slate-700`.
- Retorna `null` se as três listas estiverem vazias; categoria vazia é omitida.
- `RoteiroDetalheView`: removidos os três blocos `mb-10` (Equipamentos de Segurança / Acessórios da
  Embarcação / Comodidades a bordo); as listas viram `string[]` via `flatMap` dos joins
  (`embarcacao_equipamentos_seguranca[].equipamentos_seguranca.nome`,
  `embarcacao_acessorios[].acessorios.nome`, `embarcacao_comodidades[].comodidade.nome`, ignorando
  `null`), na ordem em que já vinham. Imports `CheckCircle2`, `ShieldCheck` e `Waves` saíram da view.
  Sem mudança de dados/queries. `EmbarcacaoInfoSection` (`/embarcacoes/[id]`) não foi alterada.
- **Testes:** `tsc`/`eslint` limpos; navegador 1366px e 390px: fechado mostra "12 itens de segurança
  · 7 acessórios · 13 comodidades" com `aria-expanded=false`; clique → `true`, 3 categorias com
  contadores 12/7/13; sem erro de console.

## 75. Detalhe do roteiro — bloco "Fale com o dono da embarcação" com mensagem inicial (24/10/2026)

- **Novo `src/app/roteiros/[id]/_components/ContatoDono.tsx`** (`'use client'`, props `{ roteiroId }`):
  `<form>` `rounded-2xl border border-slate-200 p-5 shadow-sm` (mesma moldura do card de preço) com
  ícone `MessageCircle` em `bg-turquesa/10 text-turquesa-escuro`, `<label>` "Fale com o dono da
  embarcação" (`text-sm font-semibold text-marinho`) ligado ao `<textarea>` por `useId`, instrução
  `text-xs text-slate-500`, `<textarea rows={2} maxLength={4000}>` (placeholder "Olá! Gostaria de
  saber se…", foco `ring-marinho/20`) e botão submit "Conversar com o dono" + `ArrowRight`,
  **secundário** (`bg-marinho/[0.06] text-marinho hover:bg-marinho hover:text-white`).
  Submit (ou Ctrl/⌘+Enter): `useModoPreview().ativo` → `avisar()`; senão `router.push`
  `/roteiros/{id}/chat?mensagem={encodeURIComponent(texto.trim())}` (sem `?mensagem` se vazio).
- **`BookingCard`:** renderiza `{!ehDono && <ContatoDono roteiroId />}` logo após `RoteiroAcoes`
  (Favoritar/Compartilhar), antes do card de preço; o `<Link>` "Converse com o dono" que ficava
  entre o card de preço e "Por que reservar no Boatzy?" foi removido (imports `Link` e
  `MessageCircle` saíram).
- **`/roteiros/[id]/chat/page.tsx`:** passou a receber `searchParams: Promise<{ mensagem?: string |
  string[] }>`; `mensagemDigitada` = primeiro valor, `trim()`, `slice(0, 4000)` (teto de
  `enviarMensagem`), vazio → `undefined`. `rascunhoInicial = mensagemDigitada ?? (conversa vazia ?
  mensagem padrão : undefined)` — o texto digitado vale mesmo em conversa que já tem histórico. Não
  há envio automático: o `ChatBox` só pré-preenche o campo (e o aviso "converse pela plataforma"
  continua bloqueando até a ciência). Deslogado: `redirect('/entrar?redirect_to=' +
  encodeURIComponent('/roteiros/{id}/chat?mensagem=…'))` — antes o `redirect_to` ia sem encode e sem
  query; `setup-cliente` segue aceitando só caminhos relativos.
- `src/app/help/_components/FaqContent.tsx`: resposta "É possível conversar com o proprietário…"
  cita o bloco do roteiro e o botão da embarcação.
- `/embarcacoes/[id]` (`EmbarcacaoBookingCard`) **não** mudou — segue com o botão "Converse com o dono".
- **Testes:** `tsc`/`eslint` limpos; navegador: texto digitado → `/roteiros/{id}/chat?mensagem=Olá!
  O passeio aceita crianças de 5 anos?` → 307 para `/entrar?redirect_to=…chat%3Fmensagem%3D…` com o
  texto preservado; layout conferido em 1366px e 390px, sem erro de console. O pré-preenchimento no
  `ChatBox` logado não foi exercitado no teste (exige sessão) — usa o mesmo `rascunhoInicial` já existente.

## 76. Detalhe do roteiro — otimização de conversão no celular (24/10/2026)

Arquivos em `src/app/roteiros/[id]/_components/` salvo indicação. Breakpoint "celular" = `< lg` (1024px).

- **`BarraReservaMobile.tsx` (novo, client):** props `{ rotulo, valor: string | null, unidade, acao,
  onAcao, card: RefObject<HTMLElement | null> }`. `fixed inset-x-0 bottom-0 z-40 lg:hidden`,
  `bg-white/95 backdrop-blur-md`, `pb-[calc(0.75rem+env(safe-area-inset-bottom))]`; à esquerda rótulo
  (`text-[10px] uppercase`), valor (`text-lg font-bold text-marinho`) + unidade e "Sem cobrança agora"
  (`text-turquesa-escuro`); à direita botão `bg-marinho`. `IntersectionObserver` (threshold 0.15) no
  card de preço (`card`) e em `#footer`: visível qualquer um → `translate-y-full` + `inert` +
  `aria-hidden`. (Ficava abaixo do banner de cookies, `z-[70]`, removido em 25/10/2026.)
- **`BookingCard`:** renderiza a barra como último filho do contêiner (dentro de `containerRef`, então
  tocar nela não dispara o "clique fora" que fecha o calendário): `rotulo` = data escolhida
  (`formatarData` dia/semana/mês) | "A partir de" | "Por diária"; `valor` = `precoCabecalho`;
  `acao` = "Reservar" com data, "Ver datas" sem. `abrirReservaPelaBarra()` rola até o campo de data
  (`campoDataRef`, `top − 88px`, `smooth`) e, sem data, `setActive('date')`.
  - `MODALIDADE_INFO.roteiro.unidade` `'/dia'` → `'/passeio'`.
  - `RoteiroAcoes` e `ContatoDono` envolvidos em `hidden lg:block` (no celular vão para a galeria e
    para o conteúdo).
  - Capacidade: "Até N pessoa(s) a bordo, sem contar a tripulação." (antes "Capacidade máxima: N").
  - Abaixo do Total, com `guests > 1`: "≈ {total / guests} por pessoa (N pessoas)" (`text-xs
    text-turquesa-escuro`, alinhado à direita).
  - Abaixo do CTA (e do erro): "Sem cobrança agora — você só paga depois que o dono confirmar."
  - Selos: `ShieldCheck` "Pagamento protegido: o dono só recebe depois do passeio" (repasse 48h após o
    passeio — PRD D6) e `BadgeCheck` "Anúncio aprovado pela equipe Boatzy" (pipeline de aprovação);
    `Headphones`/"Suporte 24/7" removido. "Por que reservar no Boatzy?" (layout inalterado): "Preço
    final, sem surpresa: as taxas já estão no valor", "Converse com o dono pelo chat antes de
    reservar", "Datas e preços atualizados pelo próprio dono".
  - Dropdown do calendário: `left-1/2 -translate-x-1/2` no celular, `sm:right-0` a partir do sm
    (antes `right-0` sempre → saía da tela à esquerda em 390px).
- **GA4 (`rastrear`, `src/lib/analytics.ts`):** `reserva_barra_clique { item_id, com_data }`,
  `reserva_calendario_aberto { item_id, origem: 'barra' | 'card' }` (só ao abrir, não ao fechar),
  `reserva_data_escolhida { item_id, data, modalidade }`. Somam-se a `view_item`/`begin_checkout`/
  `iniciar_conversa` (§65).
- **`GaleriaRoteiro`:** nova prop `acoes?: ReactNode` (canto superior direito, `lg:hidden`, com
  `stopPropagation`). Toque: `onTouchStart`/`onTouchEnd` na foto principal; deslocamento horizontal
  ≥ 40px e maior que o vertical troca a foto (`LIMIAR_SWIPE`); clique sem deslize abre o
  `FotosLightbox` (todas as larguras, `cursor-zoom-in`). Pontinhos → contador `Camera` "n/total"
  (`bg-black/55`, `lg:hidden`, abre o lightbox). Setas `hidden lg:flex`. "Ver todas" do celular
  removido (o contador cumpre o papel); no desktop sem fotos laterais segue "Ver todas".
  **Dica de deslize (04/11/2026):** com `total > 1`, botões `lg:hidden` (`h-9 w-7`, sem fundo,
  `text-white/80`, `ChevronRight`/`ChevronLeft` `h-6 w-6` com `drop-shadow`) nas laterais
  (`right-1`/`left-1`, centro vertical); direita sempre (carrossel circular), esquerda só com
  `current > 0`; clique avança/volta com `stopPropagation` (não abre o lightbox). Na 1ª foto a seta
  direita usa `.animate-dica-deslize` (`globals.css`: `translateX` 0→4px→0, 1,2 s, atraso 0,8 s,
  2 repetições, só sob `prefers-reduced-motion: no-preference`).
- **`RoteiroAcoes`:** prop `variante?: 'barra' | 'sobreFoto'` (padrão `barra`, igual ao anterior).
  `sobreFoto`: dois botões redondos `h-10 w-10 bg-white/90` só com ícone (`aria-label`); compartilhar
  usa `navigator.share({ title, text, url })` quando existe (cancelamento ignorado), senão o menu
  próprio abrindo para baixo (`top-full`).
- **`LocalizacaoRoteiro.tsx` (novo, client):** props `{ lat, lng, endereco: ReactNode }`. Mapa
  (`LocalizacaoMap`) se `ehDesktop || pediuMapa`; `ehDesktop` via `useSyncExternalStore` sobre
  `matchMedia('(min-width: 1024px)')` (snapshot do servidor `false` → sem divergência de hidratação).
  Atalhos: `https://www.google.com/maps/search/?api=1&query={lat},{lng}` e
  `https://waze.com/ul?ll={lat},{lng}&navigate=yes` (nova aba); botão "Ver no mapa aqui" no celular.
- **`RoteiroDetalheView`:**
  - Galeria recebe `acoes={<RoteiroAcoes variante="sobreFoto" … />}`.
  - Selos: "Novo no Boatzy" (`Sparkles`) só com `avaliacoes.length === 0` (antes "Novo" fixo),
    "Roteiro Verificado", e `ShipWheel` + `modalidadeLabel[embarcacao.modalidade_capitao]` (antes
    `Anchor` + "{tipo} incluída"); a pílula de capitão saiu de "Sobre a Embarcação".
  - Linha sob o título: cidade + (com avaliações) `Star` + média + contagem, link `#avaliacoes`.
  - `precoTopo` (`lg:hidden`): no modelo inicial (`initialModalidade` ou a mesma regra do
    `DataReservaProvider`), menor `total` entre os dias `disponivel` do calendário, ou
    `decomporPreco(preco_diaria_valor, taxaPercent).clientePaga` na diária; "por passeio"/"por diária".
  - Specs: `grid-cols-3` sempre; no celular ícone acima do texto (`flex-col`, ícone `h-9`), "Retorno
    aprox." (sm+: "Retorno Aproximado"). `mesmoLocal` (origem = destino, sem caixa/espaços) → rótulo
    "Embarque e desembarque" e um só local; o local não trunca no celular.
  - "Sobre a Embarcação": "Pessoas" (`capacidade`) → "Convidados" (`capacidade − tripulacao`, só se > 0).
  - Itinerário só se `roteiro_parada.length > 0` ou origem e destino presentes e diferentes.
  - Localização via `LocalizacaoRoteiro` (endereço passado como `endereco`).
  - `ContatoDono` em `lg:hidden mb-10` depois da localização (oculto para o dono).
  - `AvaliacoesSection` só com avaliações, dentro de `#avaliacoes` (`scroll-mt-24`).
- **`CalendarioReserva`:** legenda "Valores do passeio em R$, por data" (antes "por dia").
- **`src/lib/precos-roteiro.ts`:** `UNIDADE.roteiro` `'/dia'` → `'/passeio'` (cards de `/buscar`, mapa
  da busca e vitrines que usam `precoExibicaoRoteiro`).
- **Cards (`src/app/buscar/_components/RoteiroCard.tsx`, `src/components/ui/EmbarcacaoCard.tsx`):**
  sem `avaliacaoResumo` → selo `absolute top-3 left-3` (`bg-white/95 text-marinho text-[10px] font-bold`,
  `Sparkles text-turquesa-escuro`) "Novo"; a pílula "Novo" do rodapé foi removida (a nota segue lá).
- **`src/components/consentimento/BannerCookies.tsx`:** celular com texto curto (`sm:hidden`/`hidden
  sm:inline`), `p-4` + safe-area, "Recusar opcionais"/"Aceitar todos" em `grid-cols-2` (mesmo estilo),
  "Personalizar" como link sublinhado `text-xs`; sm+ igual ao anterior (Personalizar, Recusar, Aceitar).
- **Testes:** `tsc`/`eslint` limpos. Navegador 390px: altura 4.653 → 4.092px; barra visível no topo
  ("A partir de R$ 9.200/passeio · Sem cobrança agora · Ver datas"), oculta com o card de reserva na
  tela; "Ver datas" abre o calendário dentro da tela (x 16–374 de 390); deslize sintético 1/4 → 2/4;
  seções exibidas: Sobre a Embarcação e Localização (itinerário redundante e avaliações vazias
  ocultos); selos "Novo no Boatzy | Roteiro Verificado | Com Capitão"; `/buscar` com selo "Novo" e
  "/passeio". 1366px: barra `display: none`, coluna de reserva inalterada. Sem erro de console.
  Não testado: `navigator.share` real (headless não tem a folha nativa) e Waze/Google Maps em aparelho.

## 77. Detalhe do roteiro — contato abaixo da reserva, sem "Por que reservar", espaçamentos (24/10/2026)

- **`BookingCard`:** ordem da coluna = `RoteiroAcoes` (`hidden lg:block`) → card de preço (`cardRef`) →
  `{!ehDono && <ContatoDono />}` → `BarraReservaMobile`. Removidos o `ContatoDono` `hidden lg:block`
  acima do card de preço e o card "Por que reservar no Boatzy?" (gradiente marinho com 3 itens).
- **`RoteiroDetalheView`:** removido o `ContatoDono` `lg:hidden` do conteúdo (e o import). Seções da
  coluna principal `mb-10` → `mb-8` (specs, Sobre a Embarcação, Itinerário, Localização); coluna com
  `[&>*:last-child]:mb-0`; grade `gap-10` → `gap-6 lg:gap-10`; `section#roteiro-content` `pb-16` →
  `pb-10 lg:pb-16`.
- **`ContatoDono`:** rótulo "Ficou com dúvida? Fale com o dono da embarcação"; apoio "A conversa
  acontece aqui pelo Boatzy, antes de você reservar."; ícone `MessageCircle text-marinho` em
  `bg-destaque/25`; botão `bg-destaque text-marinho font-bold shadow-sm shadow-destaque/40
  hover:brightness-95` (antes `bg-marinho/[0.06]`, secundário).
- **Testes:** `tsc`/`eslint` limpos; 390px: altura 4.092 → 3.767px, "Por que reservar" ausente, ordem
  Localização (1600) → Solicitar Reserva (2386) → "Ficou com dúvida?" (2614); 1366px: contato abaixo do
  card de preço na coluna fixa. Sem erro de console.

## 78. Detalhe do roteiro — opcionais à vista (`OpcionaisRoteiro`) (24/10/2026)

- **Novo `src/app/roteiros/[id]/_components/OpcionaisRoteiro.tsx`** (`'use client'`), props
  `{ roteiroId: string; variante: 'conteudo' | 'card' }`; lê `useCart()` (`addons`, `selectedIds`,
  `toggle`, `selectedAddons`, `precoCliente`) — o `CartProvider` já envolve conteúdo e coluna de
  reserva em `RoteiroDetalheView`, então as duas variantes compartilham a seleção. `null` sem addons.
  - `VISIVEIS = { conteudo: 4, card: 3 }`; botão "Ver mais N opcional(is)" (`text-turquesa-escuro`)
    mostra o resto (não recolhe de volta).
  - Preço exibido: `precoCliente(preco)` (taxa embutida); `preco = 0` → "Incluso".
  - **`card`:** rótulo `text-[10px] uppercase` "Adicione ao seu passeio" (mesmo padrão de Data/Pessoas);
    caixa `rounded-xl border-turquesa/40 bg-turquesa/[0.04]`, `<ul divide-y>`; cada linha é um
    `<button aria-pressed>` com quadrado de marcação `h-5 w-5 rounded-md border-2` (marcado:
    `bg-marinho border-marinho` + `Check`), nome `text-sm` e "+ R$ X" à direita.
  - **`conteudo`:** `<h2>` "Turbine seu passeio" + apoio; cartão `rounded-2xl border-slate-200`,
    linhas com ícone `Wrench` (serviço) / `Package` (produto) em quadrado `h-10`, nome, tipo
    (`text-[10px] uppercase`; no celular o preço vai ao lado do tipo, a partir do sm numa coluna
    própria) e botão `aria-pressed` + `aria-label` "Adicionar|Remover {nome}": desmarcado
    `border-marinho/25 text-marinho` "+ Adicionar", marcado `bg-marinho text-white` "✓ Adicionado";
    linha marcada `bg-turquesa/[0.06]`. Rodapé `aria-live="polite"` com quantidade e soma.
  - **Atenção uma vez:** `useApareceuUmaVez()` — `IntersectionObserver` (threshold 0.35) que liga
    `apareceu` na primeira interseção e desconecta. Com `apareceu`: contêiner `.animate-opcionais`
    e, no primeiro item não marcado, `.animate-opcionais-pulso`.
  - **GA4:** `opcional_adicionado` / `opcional_removido` `{ item_id: roteiroId, opcional: descricao,
    origem: variante }` antes do `toggle`.
- **`src/app/globals.css`:** keyframes `opcionais-entrada` (opacity .35→1, translateY 12px→0, 0,5s),
  `opcionais-brilho` (`box-shadow` 0→4px `rgb(23 181 176 / .35)`, 1s × 2, após 0,5s) e
  `opcionais-pulso` (scale 1→1,2, 0,6s × 2, após 1,2s); classes `.animate-opcionais` e
  `.animate-opcionais-pulso`; `prefers-reduced-motion: reduce` → `animation: none`.
- **`BookingCard`:** `<AddonsAccordion />` → `<OpcionaisRoteiro roteiroId variante="card" />` (mesma
  posição: depois de Pessoas, antes do detalhamento). **`AddonsAccordion.tsx` removido** (sem outros usos).
- **`RoteiroDetalheView`:** `<OpcionaisRoteiro roteiroId variante="conteudo" />` entre "Sobre a
  Embarcação" e Itinerário/Localização.
- **Testes:** `tsc`/`eslint` limpos. 390px: nenhuma `.animate-opcionais` no carregamento → 1 ao rolar
  até a seção; "+ Adicionar" em "Água e Refrigerante para até 10 pessoas" → marcado também no card,
  "Adicionais R$ 115", Total R$ 9.200 → R$ 9.315 (dia 26/10). 1366px: seção com preço em coluna e
  card com 3 itens + "Ver mais 1 opcional". Sem erro de console.

## 79. Detalhe do roteiro — ordem, animação, trava de data e fechar seletores (24/10/2026)

- **Ordem (`RoteiroDetalheView`):** `<OpcionaisRoteiro variante="conteudo" />` passou para antes do bloco
  "Sobre a Embarcação" (depois da grade de specs).
- **Animação (`src/app/globals.css`):** nova keyframe `opcionais-faixa` (faixa `linear-gradient(105deg,
  transparent 35%, rgb(23 181 176 / .22) 50%, transparent 65%)` em `background-image`, `background-size
  250% 100%`, posição 150% → −50%, 1,1s, após 0,4s); `opcionais-entrada` 16px; `opcionais-brilho` 6px a
  0,45, 0,9s × 3; `opcionais-pulso` scale 1,25 × 3 após 1s. `prefers-reduced-motion`: só
  `opcionais-brilho` (sem faixa, deslocamento ou escala).
  - Causa de "não aparece": o CSS servido pelo `next dev` não continha as regras (cache persistente
    `.next/dev/cache/turbopack` desatualizado, 13 GB); resolvido limpando o cache e reiniciando o dev
    server. Não afeta build de produção.
- **`OpcionaisRoteiro`:**
  - `useApareceuUmaVez`: `threshold 0.5` + `ESPERA_VISIVEL_MS = 450` (timer cancelado se sair da
    tela); `ref` no wrapper externo (não remonta).
  - `card`: caixa animada com `key={data ? 'com-data' : 'sem-data'}` → remonta e reanima ao escolher a data.
  - Nova prop `onFaltaData?: () => void`. `travadoSemData = variante === 'card' && !data`
    (`useDataReserva`): linhas não marcadas `opacity-55` + `aria-disabled`; rótulo ganha "escolha a
    data primeiro"; `alternar()` em item não marcado sem data → `setAvisoData(true)`, `onFaltaData()`
    e não chama `toggle`. Aviso `role="alert"` (`text-amber-700`, `CalendarDays`) "Escolha a data do
    passeio para incluir opcionais." enquanto não houver data. Remover não é travado; a variante
    `conteudo` não tem trava.
- **`BookingCard`:**
  - `pedirDataParaOpcionais()`: rola até `campoDataRef` (−88px, smooth), `rastrear('reserva_calendario_aberto',
    { origem: 'opcionais' })` e `setActive('date')`; passado como `onFaltaData`.
  - Fechar seletores: listener `pointerdown` no `document` (antes `mousedown` fora do `containerRef`
    inteiro) — mantém aberto só se o alvo estiver dentro do campo ativo: `campoDataRef` (campo + dropdown
    do calendário) para `date`, novo `campoPessoasRef` (wrapper do `GuestPicker`, inclui o dropdown) para
    `guests`; qualquer outro toque → `setActive(null)`. Botões que abrem o calendário (barra fixa,
    opcionais) chamam `setActive('date')` no `click`, depois do `pointerdown`.
- **Testes:** `tsc`/`eslint` limpos. 390px: ordem "Turbine seu passeio → Sobre a Embarcação →
  Localização"; animações `opcionais-entrada/faixa/brilho/pulso` rodando ao rolar até a seção; card sem
  data: toque em "Água e Refrigerante" → 0 marcados, aviso exibido, calendário aberto; com 26/10, "Gelo
  Filtrado" → Adicionais R$ 92, Total R$ 9.292; seletor de pessoas aberto → toque fora → fechado. Sem
  erro de console.

## 80. `EquipamentosEmbarcacao` — placas por categoria, grade compacta e ícone por item (25/10/2026)

Substitui o layout "ficha técnica" do conteúdo aberto (§74, revisão de 24/10). Cabeçalho, resumo,
`aria-*`, `inert` e a expansão por `grid-rows` seguem iguais.

- **Cor por categoria:** `ESTILO` (antes `ICONES`) indexado pela mesma chave `icone` da prop
  (`'seguranca' | 'acessorios' | 'comodidades'` — `RoteiroDetalheView` não mudou): ponto `bg-marinho` /
  `bg-turquesa` / `bg-destaque`; ícones `text-marinho` / `text-turquesa-escuro` / `text-turquesa-escuro`
  (amarelo só no ponto — ícone amarelo sobre fundo claro não teria contraste).
- **Ícone por item:** `ICONE_POR_NOME: [RegExp, LucideIcon][]` testado sobre o nome sem acento e em
  minúsculas (`normalize('NFD')` + remoção de `\u0300–\u036f`), primeira regra que casa; sem regra →
  `Check`. Ordem do mais específico ao geral (ex.: `frigobar` → `Refrigerator` antes de `cooler|termica|gelo`
  → `Snowflake`; `escada` e `snorkel` antes de `mergulho`; `\bsom\b`, `\btv\b`, `\bwc\b`, `\bsup\b`
  com fronteira de palavra). Cobre os 32 itens atuais do catálogo (Âncora → `Anchor`, Boia/Colete →
  `LifeBuoy`, Bomba de Porão → `Droplets`, Detector de Monóxido → `Siren`, Sinalizador de Fumaça →
  `CloudFog`, Sinalizador Luminoso → `Flashlight`, Toalhas → `Shirt`, Toldo → `Umbrella` etc.) e
  prevê termos comuns ainda não cadastrados (chuveiro, Wi-Fi, TV, cabine, vinho, cerveja, água).
- **Layout aberto:** contêiner `border-t p-2 sm:p-4 space-y-2 sm:space-y-3`; por categoria
  `<section className="rounded-xl bg-slate-50/80 px-2.5 py-3 sm:px-4">` com `<h3>` = ponto `h-2 w-2` +
  título `text-[13px] font-semibold text-marinho` + "N itens" (`ml-auto text-[11px] text-slate-400`);
  `<ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 sm:gap-x-4 gap-y-2.5">`, `<li>` `flex
  items-start gap-2 text-[13px] leading-snug text-slate-700` com ícone `h-4 w-4 strokeWidth 1.75` (sem
  filetes entre linhas; nomes longos quebram em 2 linhas).
- **`RoteiroDetalheView`:** card "Sobre a Embarcação" `p-5` → `p-4 sm:p-5`.
- **Testes:** `tsc`/`eslint` limpos; altura do bloco aberto (cabeçalho + conteúdo) 925 → 610px em
  1366px e 1.557 → 901px em 390px; mapeamento conferido nos 32 itens; sem erro de console.

## 81. Bloco "O que esta embarcação possui" compartilhado (roteiro + embarcação) (25/10/2026)

- **Arquivo movido:** `src/app/roteiros/[id]/_components/EquipamentosEmbarcacao.tsx` →
  **`src/components/boat/EquipamentosEmbarcacao.tsx`** (mesmo componente, props e visual de §74/§80).
  Raiz sem margem própria (o `mt-5` saiu; quem usa decide o espaçamento).
- **Título:** "O que esta embarcação possui" + `<span class="font-normal text-slate-500">` "(clique para
  expandir):" / "(clique para recolher):" conforme `aberto`. O nome acessível do botão acompanha o texto.
- **Novo `src/lib/embarcacao-itens.ts`:** `categoriasDaEmbarcacao(e)` recebe os joins
  `embarcacao_equipamentos_seguranca` / `embarcacao_acessorios` / `embarcacao_comodidades` e devolve as
  três `CategoriaEquipamentos` (títulos, singular/plural, chave de cor, `itens` sem joins nulos). Puro —
  usado em Server Components (só importa o tipo do componente client).
- **`RoteiroDetalheView`:** monta com `categoriasDaEmbarcacao(roteiro.embarcacao)` dentro de
  `<div className="mt-5">` (antes, array literal na própria view).
- **`EmbarcacaoItensSection`** (`src/app/embarcacoes/[id]/_components/EmbarcacaoInfoSection.tsx`):
  em vez das três seções `mb-10` com `<h2>` e grade de cartões `CheckCircle2`, renderiza
  `<div className="mb-10"><EquipamentosEmbarcacao categorias={categoriasDaEmbarcacao(embarcacao)} /></div>`.
  Imports `CheckCircle2`, `ShieldCheck`, `Waves` removidos. Posição na página inalterada (depois do
  carrossel "Roteiros desta embarcação").
- **Testes:** `tsc`/`eslint` limpos; roteiro: botão "O que esta embarcação possui (clique para
  expandir): | 12 itens de segurança · 7 acessórios · 13 comodidades" → após clique "(clique para
  recolher)"; embarcação: `<h2>` restantes só "Roteiros desta embarcação", bloco aberto 592px (1366) /
  847px (390). Sem erro de console.

## 82. Regras a bordo da embarcação (`embarcacao.regras`) (25/10/2026)

**Banco — `supabase/migrations/20261025_embarcacao_regras.sql`:**
- `embarcacao.regras text[] NOT NULL DEFAULT '{}'` + `CHECK (cardinality(regras) <= 20)`
  (`embarcacao_regras_limite`). Coluna em tabela existente — sem GRANT novo.
- `publicacao_snapshot` recriada (mesma definição de `20261013b_publicacao_pipeline.sql`) com
  `|| CASE WHEN cardinality(e.regras) > 0 THEN jsonb_build_object('regras', to_jsonb(e.regras)) ELSE
  '{}' END` no ramo `embarcacao`. A chave só existe com regras porque `publicacao_campos_alterados`
  itera as chaves do snapshot atual e compara com `snapshot_aprovado`; uma chave sempre presente
  (`null`/`[]`) marcaria toda embarcação aprovada antes da migration como alterada. Consequência:
  zerar a lista não é detectado como edição sensível.
- **Aplicar no Supabase antes de usar** (sem a coluna, os selects com `regras` retornam erro → 404).

**Normalização — `src/lib/embarcacao-regras.ts`:** `MAX_REGRAS = 20`, `MAX_CARACTERES_REGRA = 120`;
`normalizarRegra` (colapsa espaços, trim, corta em 120), `separarRegras` (split por `;` e `\n`),
`normalizarRegras(lista: unknown)` (só strings, sem vazias, dedupe sem diferenciar caixa, até 20).
Usada no componente, nas actions (o servidor não confia no cliente) e na prévia.

**Painel:**
- **`src/components/painel/RegrasInput.tsx`** (client, `{ value: string[]; onChange }`): contêiner
  `rounded-xl border` com tags `bg-red-50 border-red-100 text-red-700` + `Ban` + botão × (`aria-label`);
  `<input>` com Enter → confirma; `;` digitado fecha as partes anteriores; colar com `;`/quebra de linha
  → `separarRegras`; Backspace vazio → remove a última; `onBlur` → confirma o texto pendente;
  desabilitado com 20; ajuda + contador "N/20" (`aria-describedby`). Enter não envia o formulário
  (`preventDefault` no input; o form já bloqueia Enter em inputs).
- **`NovaEmbarcacaoForm` / `EditarEmbarcacaoForm`:** estado `regras` (edição: `embarcacao.regras`),
  `SectionCard icon={ScrollText} title="Regras a bordo"` entre Especificações técnicas e Equipamentos
  de Segurança (step Detalhes); enviado em `criarEmbarcacao`/`atualizarEmbarcacao` e passado a
  `montarPreviewEmbarcacao`. Tipos do estado do form com `Omit<…, 'regras'>`. Na edição,
  `camposSensiveisAlterados()` inclui `'regras'` quando a lista normalizada não é vazia e difere da
  salva (espelha o snapshot) → modal "voltará para análise".
- **Actions:** `CriarEmbarcacaoPayload` / `AtualizarEmbarcacaoPayload` ganham `regras: string[]`;
  insert/update gravam `normalizarRegras(payload.regras)`.
- Selects de edição com `regras`: `/painel/embarcacoes/[id]/editar/page.tsx` e
  `/administrator/embarcacoes/[id]/editar/page.tsx` (repassam via `...emb`).

**Admin — revisão (`/administrator/embarcacoes/[id]`):** select com `regras`; linha "Regras a bordo"
(`join(' · ')`, `chave: 'regras'`, destacada quando alterada). `CAMPO_SENSIVEL_LABEL.regras = 'Regras a bordo'`.

**Site:**
- **`src/components/boat/RegrasEmbarcacao.tsx`** (server-safe, `{ regras }`; `null` sem regras):
  `<section aria-label>` `rounded-xl border-slate-100 bg-white` (neutro, igual a
  `EquipamentosEmbarcacao`); cabeçalho `bg-slate-100/70 border-b border-slate-100`, com `ShieldAlert
  text-destaque` (amarelo da paleta), "Regras a bordo" (`text-marinho`) e contagem; `<ul divide-y
  divide-slate-100>` com `Ban text-red-500` + texto `text-sm text-slate-700`. Vermelho só nos ícones
  das regras (25/10/2026).
- `RoteiroDetalheView`: logo abaixo de `EquipamentosEmbarcacao`, dentro de "Sobre a Embarcação"
  (`mt-3`); `RoteiroDetalheDados.embarcacao.regras: string[]`; select do roteiro (`embarcacao ( …,
  regras, … )`) e da prévia (`src/lib/preview-actions.ts`).
- `EmbarcacaoItensSection` (página da embarcação): abaixo do bloco recolhível (`mt-3`);
  `EmbarcacaoInfo.regras: string[]`; select de `/embarcacoes/[id]/roteiros/page.tsx`.
- `montarPreviewEmbarcacao`: novo arg `regras` → `embarcacao.regras = normalizarRegras(regras)`.
- `src/types/supabase.ts`: `regras` em Row/Insert/Update de `embarcacao`.

**Testes:** `tsc`/`eslint` limpos. Migration aplicada (25/10/2026): `select('id, regras')` ok; `/roteiros/[id]` e
`/embarcacoes/[id]/roteiros` → 200 (sem regras cadastradas, o bloco não aparece). Exibição com regras e
o campo de tags no painel dependem de cadastro pelo gestor (não testados com dados reais).

## 83. `CalendarioReserva` — separação entre os meses (25/10/2026)

- Grade dos meses: com `meses === 2`, `sm:grid-cols-2 sm:gap-0`; 1º mês `sm:pr-5`, 2º `hidden sm:block
  sm:border-l sm:border-slate-200 sm:pl-5` (filete vertical). Celular: um mês por vez (inalterado).
- `Mes`: nome do mês numa faixa `mb-2 rounded-lg py-1.5 text-center text-sm font-semibold`; `temSelecionada`
  (a data selecionada pertence ao mês) → `bg-marinho text-white`, senão `bg-slate-50 text-marinho`.
- **Testes:** `tsc`/`eslint` limpos; 1366px: data escolhida em 01/11 → ao reabrir, "Novembro 2026" em
  destaque e "Dezembro 2026" neutra; sem erro de console.

## 84. `BarraReservaMobile` — valor com opcionais (25/10/2026)

- **`BookingCard`:** `useCart()` também expõe `precoCliente`. `valorBarra = valores ? valores.total :
  precoCabecalho != null ? precoCabecalho + Σ precoCliente(opcional.preco) : null` (com data — ou na
  diária — é exatamente o Total do card; sem data, "a partir de" + opcionais com a taxa embutida).
  `unidadeBarra` = "com opcionais" (há opcionais) | "total (N diárias)" (diária com N > 1) |
  `MODALIDADE_INFO[modalidade].unidade`. Antes a barra recebia só `precoCabecalho` (preço do dia).
- **`BarraReservaMobile`:** o valor é um `<span key={valor}>` com `animate-aviso` (reanima a cada
  mudança de valor).
- **Testes:** 390px — início "R$ 9.200/passeio"; sem data + Água (R$ 115) → "A partir de R$ 9.315 com
  opcionais"; 26/10 → "R$ 9.315"; + Gelo (R$ 92) → "R$ 9.407", igual ao "Total R$ 9.407" do card.
  `tsc`/`eslint` limpos; sem erro de console.

## 85. `/reservas/novo` — opcionais editáveis na confirmação (25/10/2026)

- **`page.tsx`:** busca **todos** os `roteiro_catalogo` do roteiro (`id, valor_customizado, catalogo (
  descricao, valor, tipo )`, sem filtrar por ids) → `opcionais: OpcionalCheckout[]` (valor do gestor).
  Os ids de `?adicionais=` viram só a seleção inicial (`iniciais`; ids que não são do roteiro são
  ignorados). O bloco estático "Adicionais selecionados" saiu; o card de Data/Pessoas e o
  `ConfirmarReserva` ficam dentro de `<SelecaoOpcionaisProvider opcionais iniciais roteiroId>`, e no
  card entra `<OpcionaisCheckout taxaPercent />`. `ConfirmarReserva` não recebe mais `adicionaisIds`
  nem `totalAdicionais` por prop. Imports `ShoppingCart`, `formatCurrency`, `precoComTaxa` removidos.
- **`_components/OpcionaisCheckout.tsx`** (novo, client):
  - `SelecaoOpcionaisProvider` / `useSelecaoOpcionais()` → `{ opcionais, selecionados (ordem da lista),
    alternar(id), totalAdicionais (Σ valor do gestor) }`. `alternar` registra GA4
    `opcional_adicionado|opcional_removido { item_id, opcional, origem: 'checkout' }` e atualiza a URL com
    `history.replaceState` (`adicionais=` com os ids, ou removido se vazio) — sem recarregar.
  - `OpcionaisCheckout`: `null` sem opcionais; cabeçalho "Opcionais do passeio" + "N de M adicionados" +
    apoio; `<ul>` com ícone `Wrench`/`Package`, nome, tipo, preço `precoComTaxa(valor, taxaPercent)`
    ("Incluso" se 0) e botão `aria-pressed`/`aria-label` "Adicionar|Retirar {nome}": desmarcado
    `border-marinho/25`, marcado `bg-marinho text-white` "✓ Adicionado" (com `group-hover` → `X`
    "Retirar").
- **`ConfirmarReserva`:** `const { selecionados: adicionaisIds, totalAdicionais } = useSelecaoOpcionais()`
  (alimenta resumo, `validarCupom` e `criarReserva`). Efeito em `adicionaisIds.join(',')` (ignora o
  valor inicial via `useRef`): com cupom aplicado, chama `validarCupom` com o mesmo código e a nova
  seleção — ok → atualiza `cupomAplicado`; falha → remove e mostra "O cupom {código} foi removido:
  {erro}". Validação bem-sucedida não conta como tentativa (`registrar_tentativa_cupom` com
  `p_sucesso = true`).
- **Trava após o envio (25/10/2026):** o contexto ganhou `travado` / `setTravado`; `alternar` não faz
  nada com `travado`. `ConfirmarReserva` sincroniza `setTravado(loading || enviada)` num efeito e chama
  `setTravado(true)` já no início de `handleConfirm` (que também ignora clique repetido com `loading ||
  enviada`) — falha no envio destrava. Travado, `OpcionaisCheckout` troca o botão por selo
  `bg-slate-100` "✓ Incluído" / "🔒 Não incluído" (linha não incluída com `opacity-50`) e o apoio por
  "Solicitação enviada com estes opcionais — não é mais possível alterar." (`Lock`).
- **Segurança:** inalterada — `criarReserva`/`validarCupom` resolvem os opcionais pelos ids no
  servidor, restritos ao `roteiro_id`, com o valor atual do catálogo.
- **Testes:** `tsc`/`eslint` limpos; rota compila (sem sessão → 307 para `/entrar`). Fluxo logado não
  exercitado no teste automatizado (exige sessão de cliente).

## 86. `TermoAceite` — modal redesenhada (25/10/2026)

Arquivo `src/components/termos/TermoAceite.tsx` (só a modal; o bloco-resumo e a lógica de aceite —
`podeAceitar`, `conferirConfirmacaoDigitada`, evidências, ESC/scroll lock — não mudaram).
- **Contêiner:** `sm:rounded-3xl`, véu `bg-slate-900/50`.
- **Cabeçalho:** branco, `border-b`; eyebrow `ShieldCheck` "Documento para aceite" (`text-turquesa-escuro`),
  `h2#termo-titulo` `text-marinho`, metadados em pílulas `bg-slate-100` (Versão, Vigente desde, Código
  `font-mono`); fechar em botão redondo `text-slate-400`.
- **Rodapé** (`bg-white`, sombra superior): título "Para concluir o aceite" e passos com o componente
  local `Passo({ numero, feito })` (círculo `bg-marinho/10` → `bg-turquesa-escuro` + `Check`):
  - ① leitura: "Leia o documento até o final (N%)" (rola 85% da área) ou "Documento lido até o final.".
  - ② `<label>` cartão `rounded-2xl border-2` (marcado: `border-turquesa bg-turquesa/[0.06]`) com o
    checkbox (`accent-marinho`).
  - ③ (se `termo.confirmacao`) cartão `border-marinho/25` → `border-turquesa` quando completo; título
    "Digite seu CPF completo" / "Digite o CNPJ completo" / "Digite seu nome completo"; apoio "Para confirmar
    que é você, digite[ como está no cadastro]:" + pílula `bg-destaque/30` (`font-mono` em CPF/CNPJ) com a
    `dica` completa (`829.123.456-78`) — até 25/10/2026, `previaDocumento` mostrava `829.•••.•••-••`; input
    `text-base py-3 pl-10` com `Fingerprint`, borda vermelha com `erro`, `CheckCircle2` quando
    `confirmacaoCompleta` (11/14 dígitos; nome com ≥ 2 palavras — o conteúdo segue conferido no servidor).
  - ②③ em `sm:grid-cols-2`; até ler: desktop `opacity-50 pointer-events-none` (+ inputs `disabled`),
    celular `hidden` com a linha "Depois: declarar que concorda e confirmar {rotulo}.".
  - Botão: rótulo progressivo `enviando ? 'Confirmando…' : !rolouAteFim ? 'Leia até o fim' : !concordo ?
    'Marque a declaração' : confirmação vazia ? 'Digite {rotulo}' : 'Li e aceito'`; desabilitado
    `bg-slate-200 text-slate-500`.
- **Testes:** `tsc`/`eslint` limpos; inspeção visual em página temporária (removida) com termo fictício
  (CPF, dica "829..."): 1366px e 390px, sequência do botão Leia até o fim → Marque a declaração → Digite
  seu CPF → Li e aceito, máscara "829.123.456-78"; celular com área de leitura de 475px antes de ler.
  Sem erro de console.

## 87. Avisos do gestor — notificações do painel, e-mails e badges (25/10/2026)

**Banco — migration `20261025b_notificacoes_gestor.sql`** (sobre a §64):
- `notificacao.publico text NOT NULL DEFAULT 'cliente'` (`CHECK IN ('cliente','gestor')`); índice
  `notificacao_nao_lidas_idx` passou a `(user_id, publico) WHERE lida_em IS NULL`. Novo tipo
  `reserva_solicitada` no `CHECK` de `tipo` (só gestor).
- `notificar_gestor(user, tipo, titulo, mensagem, reserva_id, chave)` (SECURITY DEFINER, sem EXECUTE
  público): grava `publico='gestor'`, `link = '/painel/agendamentos/<reserva>'`, `chave = 'gestor:' ||
  chave` (não colide com a do cliente quando gestor = cliente), idempotente. `notificacao_cliente_nome
  (reserva)` → nome do cliente ou "O cliente".
- `notificar_gestor_nova_solicitacao(p_reserva_id)` — `GRANT EXECUTE TO service_role`; só age em
  reserva `pendente`. Chamada por `criarReserva` (`supabaseAdmin.rpc`) **depois** de adicionais, aceite e
  cupom (não é trigger de INSERT: a reserva pode ser desfeita nesses passos). Erro só é logado.
- Triggers recriados (comportamento do cliente idêntico ao da §64) + gestor:
  - `trg_notificacao_reserva`: saindo de `pendente` → marca lido o `reserva_solicitada` do gestor;
    `cancelada` → "Reserva cancelada pelo cliente" (só o cliente cancela); `expirada` → "Pagamento não
    feito no prazo".
  - `trg_notificacao_pedido`: `pago` → "Pagamento recebido"; `reembolsado`/`reembolsado_parcial` →
    "Reembolso (parcial) ao cliente". Destinatário `pedido.gestor_id`.
  - `trg_notificacao_pagamento`: `recusado` (pedido ainda aguardando) → "Pagamento do cliente recusado".
  - `SET timezone = 'America/Sao_Paulo'` nos três e em `notificar_gestor_nova_solicitacao`.
- Backfill: `reserva_solicitada` para toda reserva `pendente`.

**Tipos (`src/types/supabase.ts`):** `NotificacaoPublico = 'cliente' | 'gestor'`; `publico` em
Row/Insert/Update de `notificacao`; `NotificacaoTipo` + `reserva_solicitada`; RPC
`notificar_gestor_nova_solicitacao`. `VISUAL_NOTIFICACAO.reserva_solicitada` (`Inbox`, âmbar, "Nova
solicitação").

**`useNotificacoes(userId, { publico = 'cliente', … })`:** lista, contagem e "marcar todas" filtram por
`publico`; o canal Realtime (filtro só por `user_id`) ignora eventos do outro público. Sino do site e
`/notificacoes` seguem no padrão `'cliente'`.

**Painel:**
- `NotificacoesBell({ userId })` (Header passa `user?.id`): seções "Reservas e pagamentos"
  (`useNotificacoes` com `publico: 'gestor'`, `NotificacaoItem compacto`) e "Mensagens" (RPC
  `chat_conversas_nao_lidas`, como antes); badge = não lidos + mensagens; toast 8 s (`animate-aviso`,
  sino `animate-sino`); "Marcar avisos como lidos"; rodapé "Ver agendamentos" / "Ver clientes". Aviso
  novo dispara `window` event `EVENTO_AVISO_GESTOR` (`'boatzy:aviso-gestor'`, exportado do componente).
- `Sidebar({ naoLidas, pendentes, userId })`: badge em AGENDAMENTOS = reservas `pendente` do
  `owner_id` (valor inicial do layout; recontado pelo client — RLS `owner_select_own` — a cada mudança
  de `pathname` e no `EVENTO_AVISO_GESTOR`). Layout `(gestao)` conta `pendentes` com `supabaseAdmin`.
- `AtualizarAoVivo` (no layout, abaixo do Header): `router.refresh()` no `EVENTO_AVISO_GESTOR`, só em
  `/painel` e `/painel/agendamentos*` (formulários não são recarregados).
- Dashboard (`/painel`): quadro âmbar com `solicitacoesPendentes` (status `pendente`, mais antigas
  primeiro, até 4 com link para `/painel/agendamentos/[id]` + "e mais N") e linha violeta com o total
  `aguardando_pagamento`.

**E-mails ao gestor (novos):**
- `src/lib/pagamentos/emails.ts`: `emailGestorPedidoExpirado`, `emailGestorPagamentoRecusado`
  (`expiraEm`), `emailGestorReembolso` (`parcial`) — botão "Ver no painel".
- `src/lib/emails/reserva-gestor.ts`: `emailGestorReservaCancelada(reservaId)` (gestor carregado por
  `owner_id`).
- Chamadas: `expirarPedido` (junto do e-mail do cliente); webhook — recusado e reembolso via
  `avisarPorEmail` (antes `avisarCliente`), cliente e gestor em `Promise.all`; `cancelarReserva`
  (`after`, cliente + gestor). Os de nova solicitação e pagamento recebido já existiam.

**Testes:** `tsc`/`eslint` limpos. A migration não foi aplicada nem exercitada a partir desta sessão
(sem acesso ao banco); fluxo ao vivo não testado no navegador (exige login de gestor).

## 88. Conversa com o dono em modal na confirmação da reserva + assuntos sugeridos (25/10/2026)

- **`src/lib/chat-roteiro.ts`** (novo, server-only): `carregarChatRoteiro(roteiroId, userId)` →
  `{ ok: true, dados: ChatRoteiroDados } | { ok: false, motivo: 'nao_encontrado' | 'dono' }`. Extraído de
  `/roteiros/[id]/chat/page.tsx` sem mudar a regra: roteiro `ativo`, dono ≠ cliente, upsert de `conversa`
  (`origem_tipo 'roteiro'`), zera não lidas do dono, mensagens em ordem, `avisoCiente`
  (`users.chat_aviso_ciente_em`). A página passou a usá-lo (rascunho `?mensagem=`/padrão inalterado).
- **`src/app/roteiros/[id]/chat/actions.ts`** (novo): server action `abrirChatRoteiro(roteiroId)` — exige
  sessão; devolve os dados ou `{ ok: false, error }`.
- **`ChatBox`** — novas props opcionais (página inalterada sem elas):
  - `onFechar` → modo modal: sem "voltar" (`voltarHref` virou opcional), cabeçalho com
    `abrirEmNovaAbaHref` (`ExternalLink`, `target=_blank`) + fechar (`X`); selo de contexto sempre como
    faixa abaixo do cabeçalho; paddings menores; aviso "Comunicação exclusiva" `absolute` (dentro da
    modal), com `max-h-full overflow-y-auto`.
  - `sugestoes: SugestaoChat[]` (`{ rotulo, texto, icone? }`, tipo exportado) e `saudacao`. Conversa vazia →
    "Sobre o que você quer falar?" + grade 2 colunas de cartões (`aria-pressed` quando o campo termina com
    o texto; descrição só ≥ sm). Com mensagens → chips roláveis acima do campo, só com o campo vazio.
    `escolherSugestao` preenche `saudacao + '\n' + texto` (conversa vazia) ou só `texto`, foca o campo e
    põe o cursor no fim. Nada é enviado automaticamente.
  - Textarea com auto-altura (`scrollHeight`, até `max-h-32`).
- **`src/components/chat/ChatDonoModal.tsx`** (novo, client): `{ roteiroId, roteiroNome, dataLabel, pessoas }`.
  Botão (mesmo visual + "Tire dúvidas sem sair desta página", `aria-haspopup="dialog"`); 1ª abertura chama
  `abrirChatRoteiro` (estados carregando/erro com "Tentar de novo" e "Abrir em nova aba"). Modal
  `fixed inset-0 z-[80]`, painel `h-[100dvh]` no celular / `sm:max-w-xl sm:h-[min(44rem,90dvh)]`
  arredondado, `role="dialog" aria-modal`, `animate-fade-in`; Esc, clique no fundo e X fecham (foco volta
  ao botão); `body overflow hidden` enquanto aberta. Depois de aberta uma vez fica **montada** (`hidden`
  ao fechar) — rascunho, mensagens e canal Realtime preservados. 6 `SUGESTOES` fixas (embarque, incluso,
  comida e bebida, crianças, tempo, ajustar roteiro); `saudacao` com nome, data e pessoas. GA4
  `rastrearUmaVez('iniciar_conversa:roteiro:<id>', 'iniciar_conversa', { origem: 'reserva', item_id })`
  — mesma chave de deduplicação da página de chat.
- **`/reservas/novo/page.tsx`:** o `<a target=_blank>` virou `<ChatDonoModal … dataLabel={formatarData(data)} />`
  (oculto para o dono); imports `MessageCircle`/`ExternalLink` removidos.
- **Testes:** `tsc`/`eslint` limpos. Visual conferido numa página temporária (removida) com o `ChatBox` em
  modo modal e dados fictícios: 1280×800 e 390×844 — conversa vazia com cartões, clique preenche o campo
  com saudação + pergunta (valor conferido), conversa com mensagens mostra os chips; sem erro de console.
  O fluxo real (login, server action, envio) não foi exercitado no navegador.
- **Atualização (25/10/2026) — detalhe do roteiro + e-mail oculto:**
  - `ChatDonoModal.tsx` agora exporta `ChatDonoDialog` (controlado: `{ roteiroId, aberto, onFechar,
    saudacao, rascunho?: { texto, versao }, origem: 'reserva' | 'roteiro', onSemSessao? }`, renderizado
    com `createPortal(…, document.body)` — quem abre pode estar dentro da coluna `sticky` do
    `BookingCard`) e `saudacaoPasseio(nome, { verbo, dataLabel, pessoas })`. O default `ChatDonoModal`
    (botão da confirmação) usa o diálogo com `origem: 'reserva'`.
  - `abrirChatRoteiro` devolve `semSessao: true` sem login; o diálogo chama `onSemSessao`.
  - `ChatBox`: prop `rascunhoExterno { texto, versao }` — troca o campo quando `versao` muda (modal já
    montada reaberta com texto novo).
  - `ContatoDono` (`/roteiros/[id]`): props `roteiroNome`, `dataISO`, `pessoas` (do `BookingCard`). Enviar
    → abre `ChatDonoDialog` (`origem: 'roteiro'`); com texto, `rascunho` com nova `versao`; ao fechar,
    limpa o campo do bloco. Sem sessão → `router.push('/roteiros/<id>/chat?mensagem=…')` (login e volta,
    como antes). Pré-visualização do painel: só avisa.
  - E-mail do interlocutor: `Interlocutor` ganhou `descricao?` e `email` virou opcional; o cabeçalho
    mostra `descricao ?? email`. Páginas do cliente (`/roteiros|embarcacoes|vendas/[id]/chat`,
    `/minhas-reservas/[id]/chat`, `/minhas-conversas/[id]/chat`) e `carregarChatRoteiro` não selecionam
    mais `email` do dono/vendedor e passam `descricao` ("Dono da embarcação · conversa pelo Boatzy" /
    "Vendedor · conversa pelo Boatzy"). Painel do gestor inalterado (mostra o e-mail do cliente).
  - Testes: `tsc`/`eslint` limpos; no navegador, deslogado no detalhe do roteiro: digitar "Tem colete
    infantil?" + "Conversar com o dono" → `/entrar?redirect_to=/roteiros/<id>/chat?mensagem=Tem colete
    infantil?`, sem erro de console. Modal logada não exercitada (exige sessão).

## 89. Recado do gestor (aceite/recusa) registrado no chat (25/10/2026)

- **`src/lib/chat-recado-reserva.ts`** (novo, server-only): `registrarRecadoReservaNoChat({ reservaId,
  gestorId, texto, resposta: 'aceita' | 'recusada' })`. Sem texto (trim) ou `cliente_id === gestorId` →
  nada. Upsert de `conversa` (`onConflict gestor_id,cliente_id`; `origem_tipo` `roteiro`/`embarcacao`,
  `origem_id`, `origem_label` = nome atual do roteiro ou `item_nome`) e insert em `mensagem`
  (`remetente_id` = gestor) com `"{contexto}\n\n{mascararTelefones(texto)}"`, até 4000 caracteres.
  Contexto: `Sobre sua reserva de "{item}" para {dd/mm/aaaa[ a dd/mm/aaaa]} — aceita:` / `Sobre sua
  solicitação de … — não aceita:`. `revalidatePath('/painel/clientes' | '/minhas-reservas')`. Nunca
  lança (erros logados).
- **Chamadas** (`src/app/painel/(gestao)/agendamentos/actions.ts`): `aceitarComPagamento` depois do
  pedido criado (antes do e-mail de cobrança); `responderReserva` depois do update bem-sucedido (aceite sem
  cobrança e recusa). `reserva.observacao_gestor` e o e-mail de recusa seguem iguais.
- A mensagem dispara os mesmos efeitos de qualquer mensagem do gestor: trigger `notificacao_mensagem`
  (sino do cliente, §64), Realtime no `ChatBox` e e-mail agrupado de conversas (cron, respeita
  `notif_email_conversas`).
- **`ReservaAcoes`**: dica `MessageCircle` "Se preenchida, a mensagem também fica registrada no chat com
  o cliente." abaixo dos textareas de aceite e de recusa.
- Testes: `tsc`/`eslint` limpos. Fluxo não exercitado no navegador (exige sessão de gestor e reserva
  pendente).

## 90. `/minhas-reservas/[id]` — detalhe da reserva do cliente + comprovante (25/10/2026)

- **`page.tsx`**: exige sessão (`/entrar?redirect_to=/minhas-reservas/<id>`) e renderiza
  `<DetalheReserva reservaId clienteId />`.
- **`_components/DetalheReserva.tsx`** (server): `expirarPedidosVencidosSemFalhar` +
  `concluirReservasVencidas`; `reserva` com `.eq('cliente_id', clienteId)` (senão `notFound()`), embeds
  `roteiro (nome, origem, destino, horario_saida, duracao_horas, endereço, lat/lng, municipios, roteiro_imagens)`,
  `embarcacao`, `reserva_adicional`, `reserva_atendente → equipe_membro`, `avaliacao`, `pedido (…, pedido_desconto)`.
  Em paralelo: `pagamento` do pedido (`forma_pagamento, numero_parcelas, valor, status, confirmado_em,
  recebido_em, numero_fatura, comprovante_url, fatura_url, asaas_payment_id, pix_transacao_id,
  pagamento_cartao (bandeira, ultimos_digitos), pagamento_estorno (valor, status, solicitado_em,
  concluido_em)`), `users` (nome + `cpf_cnpj` do cliente; nome do dono), `termos_uso_aceite`
  (`contexto_tipo 'reserva'`, `contexto_id` = reserva → versão, `aceito_em`, protocolo via
  `protocoloAceite`) e `chat_nao_lidas_por_gestor`.
  - Pagamento do comprovante = o mais recente com status em `PAGAMENTO_PAGO` + `estornado`,
    `estornado_parcial`, `em_disputa`, `estorno_em_andamento`. Comprovante só com pedido `pago`,
    `reembolsado`, `reembolsado_parcial` ou `em_disputa`.
  - `montarEtapas(r, pedido)` → `{ titulo, detalhe, estado: feito | atual | falhou | futuro }` (linha
    horizontal ≥ sm, vertical no celular).
  - Valores: `valoresParaCliente` (taxa embutida, `multiplicadorDaReserva`); total = `pedido.valor_total`
    se houver pedido. Comprovante: "Passeio e opcionais" = `valor_itens + valor_comissao`, desconto,
    total pago = `pagamento.valor`.
  - Data do pagamento: `pedido.pago_em ?? pagamento.confirmado_em ?? recebido_em` (`confirmado_em` da
    Asaas pode vir sem hora). CPF/CNPJ mascarado (`***.456.789-**`); bandeiras por nome legível.
  - Impressão: tudo tem `print:hidden` exceto `#comprovante` (sem borda/sombra no print).
  - `StatusPagamento` (situação + ação) e `SeloPedido`; datas com `formatarDataHoraBR`/`formatarData`
    (fuso de Brasília), `dataLonga` com só a 1ª letra maiúscula.
- **`_components/BotaoImprimir.tsx`** (client): `window.print()`.
- **`src/app/minhas-reservas/_lib/status.ts`**: `STATUS` (rótulo, selo, ícone, nota por `ReservaStatus`)
  extraído da lista, usado pela lista e pelo detalhe.
- **Lista (`/minhas-reservas`)**: título com link para o detalhe; "Ver roteiro →" → "Ver detalhes →";
  linha "Pagamento confirmado" com "Ver comprovante" (`#comprovante`).
- **`cancelarReserva`**: também `revalidatePath('/minhas-reservas/<id>')`.
- **E-mails**: `emailReservaConfirmada` → `/minhas-reservas/<id>`; `emailPagamentoConfirmado` ("Ver
  comprovante") e `emailReembolso` → `/minhas-reservas/<id>#comprovante`.
- **Pendente:** links das notificações in-app (triggers da §64/§87) seguem `/minhas-reservas#reserva-<id>`.
- **Testes:** `tsc`/`eslint` limpos. Visual conferido com reservas reais numa página temporária (removida)
  que renderizava `DetalheReserva` sem sessão: paga no cartão (1280px e 390px), pendente (1280px) e
  `emulateMedia('print')` (só o comprovante). Sem erro de console. Fluxo logado pela rota real não
  exercitado (exige sessão do cliente).
- **Atualização (25/10/2026) — chat das reservas em modal:**
  - `src/lib/chat-roteiro.ts` → **`src/lib/chat-dono.ts`**: `abrirConversa` (interno) +
    `carregarChatRoteiro(roteiroId, clienteId)` + **`carregarChatReserva(reservaId, clienteId)`** (reserva
    precisa ser do cliente; origem = roteiro/embarcação da reserva, `origem_label = item_nome`). Tipo
    `ChatDonoDados` (antes `ChatRoteiroDados`) com `origemTipo`/`origemLabel` no lugar de `roteiroNome`.
  - `src/app/minhas-reservas/[id]/chat/actions.ts` (novo): `abrirChatReserva(reservaId)` (`semSessao` sem
    login). A página `/minhas-reservas/[id]/chat` usa `carregarChatReserva`; "voltar" → `/minhas-reservas/<id>`.
  - `ChatDonoDialog`: `alvo: { tipo: 'roteiro' | 'reserva'; id }` (no lugar de `roteiroId`), `sugestoes`
    (padrão = antes de reservar; exporta `SUGESTOES_RESERVA`), `origem` + `'minhas_reservas'`; nova aba →
    `/roteiros/<id>/chat` ou `/minhas-reservas/<id>/chat`; GA4 `iniciar_conversa` só com alvo roteiro.
    Selo de contexto a partir de `origemTipo/origemLabel`.
  - `src/app/minhas-reservas/_components/ConversarDonoReserva.tsx` (novo, client): `{ reservaId, itemNome,
    dataLabel, naoLidas, variante: 'botao' | 'link' }`; abre o diálogo com `SUGESTOES_RESERVA` e a saudação
    `Olá! Sobre a minha reserva de "{item}" para {dd/mm/aaaa} (código {8 chars}).`; ao fechar,
    `router.refresh()` (contador de não lidas). Usado no detalhe (`botao`) e no rodapé dos cards da lista
    (`link`, texto "Conversar com o dono").
  - Testes: `tsc`/`eslint` limpos; no navegador (página temporária, removida), o clique abre a modal na
    mesma URL (sem sessão → aviso "Entre na sua conta…"), sem erro de console. Conversa logada não exercitada.

## 91. Cadastro de embarcação — copiar dados de outra embarcação (Detalhes / Localização) (25/10/2026)

- **Action** `buscarDadosParaCopia(embarcacaoId, etapa: 'detalhes' | 'localizacao')` em
  `src/app/painel/(gestao)/embarcacoes/novo/actions.ts` → `{ ok: true, dados: DadosCopia } | { ok: false, error }`.
  Exige sessão, `ehUuid(embarcacaoId)` e `.eq('owner_id', user.id)` (só embarcações do próprio gestor).
  Valores já no formato dos campos do form (strings; `''` = vazio).
  - `DadosCopiaDetalhes` (`etapa: 'detalhes'`): `nome`, `capacidade`, `tripulacao`, `comprimento`,
    `comprimento_unidade`, `quartos`, `banheiros`, `regras: string[]`, `equipamentos`, `acessorios`,
    `comodidades: { id, nome }[]` (embeds `embarcacao_equipamentos_seguranca → equipamentos_seguranca`,
    `embarcacao_acessorios → acessorios`, `embarcacao_comodidades → comodidade`, ordenados por nome).
  - `DadosCopiaLocalizacao` (`etapa: 'localizacao'`): `nome`, `cep` (mascarado `00000-000`), `estado_id`,
    `estado` ("Nome (UF)"), `municipio_id`, `municipio`, `bairro`, `logradouro`, `logradouro_numero`,
    `complemento`, `latitude`, `longitude` (embed `municipios (nome, estado_id, estados (uf, nome))`).
- **Componente genérico** `src/components/painel/CopiarDeOutroCadastro.tsx` (desde §92): faixa + select +
  modal; a localização usa `LocalizacaoCopia`/`localizacaoParaCopia`/`SELECT_LOCALIZACAO_COPIA` de
  `src/lib/copia-cadastro.ts` (comum a embarcação e roteiro; `DadosCopiaLocalizacao = LocalizacaoCopia & { etapa }`).
- **Wrapper** `embarcacoes/_components/CopiarDadosEmbarcacao.tsx`
  (`{ embarcacoes: EmbarcacaoCopiavel[]; etapa; onCopiar(dados) }`, `EmbarcacaoCopiavel = { id, nome }`):
  faixa tracejada com `<select>` "Copiar de outra embarcação…"; ao escolher chama a action e abre a modal
  de confirmação com o resumo da etapa (`ResumoDetalhes` / `ResumoLocalizacao`; vazio = "Não informado").
  `onCopiar` só é chamado em **"Copiar dados"**; Cancelar/X/Esc/backdrop fecham e limpam o select.
  Retorna `null` com lista vazia.
- **Forms** `NovaEmbarcacaoForm` e `EditarEmbarcacaoForm`: nova prop opcional
  `embarcacoesParaCopiar?: EmbarcacaoCopiavel[]` (default `[]`); o componente fica no topo das etapas
  Detalhes e Localização.
  - `copiarDetalhes(d)`: substitui `capacidade`, `tripulacao`, `comprimento`, `comprimento_unidade`,
    `quartos`, `banheiros`, `regras` e as seleções de equipamentos, acessórios e comodidades.
  - `copiarLocalizacao(d)`: substitui CEP, estado, endereço e lat/lng; limpa `cepError`, recarrega os
    municípios do estado (`getMunicipiosByEstado`) e então define `municipio_id`.
- **Páginas:** `/painel/embarcacoes/novo` busca `embarcacao (id, nome)` do `owner_id` (ordem por nome);
  `/painel/embarcacoes/[id]/editar` faz o mesmo com `.neq('id', id)`. A edição do admin
  (`/administrator/embarcacoes/[id]/editar`) não passa a prop → opção oculta.
- Nada é gravado na cópia: os dados entram no estado do form e seguem o fluxo normal de salvar (na edição
  de embarcação Ativa, `camposSensiveisAlterados` continua pedindo confirmação de nova análise).
- Testes: `tsc`/`eslint` limpos; consultas da action validadas no banco (embeds de catálogo e
  município/estado retornando dados reais). Fluxo logado no navegador não exercitado.

## 92. Cadastro de roteiro — copiar dados de outro roteiro (Localização / Preço e disponibilidade) (25/10/2026)

- **Componente genérico** `src/components/painel/CopiarDeOutroCadastro.tsx` (client), extraído do §91:
  `CopiarDeOutroCadastro<T extends { nome }>({ opcoes: OpcaoCopia[], chamada, rotuloSelect, titulo,
  buscar(id) → { ok, dados } | { ok: false, error }, resumo(dados) → ReactNode, onCopiar(dados) })`.
  Faixa tracejada + `<select>`; ao escolher, busca e abre a modal (título "`titulo` de “nome”?", aviso de
  substituição, Cancelar / **Copiar dados**; Esc, X e backdrop fecham). `null` sem opções. Blocos do
  resumo exportados: `LinhaResumo`, `GrupoResumo` (chips, com `vazio`), `ResumoLocalizacao`.
- **`src/lib/copia-cadastro.ts`** (puro): `LocalizacaoCopia`, `localizacaoParaCopia(row)`, `cepMascarado`,
  `SELECT_LOCALIZACAO_COPIA` (`… municipios ( nome, estado_id, estados ( uf, nome ) )`).
- **Action** `buscarDadosRoteiroParaCopia(roteiroId, etapa: 'localizacao' | 'preco')` em
  `roteiros/novo/actions.ts` → `{ ok: true, dados: DadosCopiaRoteiro } | { ok: false, error }`. Exige
  sessão, `ehUuid` e `roteiro.owner_id = user.id`.
  - `DadosCopiaRoteiroLocalizacao = LocalizacaoCopia & { etapa: 'localizacao' }`.
  - `DadosCopiaRoteiroPreco` (`etapa: 'preco'`): `nome`, `preco_base`, `preco_diaria_ativo`,
    `preco_diaria_valor`, `preco_diaria_minimo` (strings do form), `disponibilidade_dias_semana`,
    `janela_reserva_meses` (`janelaValida`), `regras: RegraFormulario[]` (só `roteiro_preco_regra` ativas
    `dia_semana`/`periodo_anual`), `ajustes` (`ajustesDeBanco` filtrado `>= hojeISO()`) e `diasRoteiro`
    (`roteiro_disponibilidade_dia` com `data >= hojeISO()`). Fechamentos do barco
    (`embarcacao_fechamento`) **não** entram.
- **Wrapper** `roteiros/_components/CopiarDadosRoteiro.tsx` (`{ roteiros: RoteiroCopiavel[]; etapa;
  onCopiar }`): resumo de localização (`ResumoLocalizacao`) ou de preço (`ResumoPreco`: como o cliente
  paga, preço padrão, dias de operação, janela; chips de preços especiais, datas específicas — intervalos
  compactados com `compactarAjustes` —, dias fechados e dias abertos fora da operação; nota sobre "de hoje
  em diante" e barco fechado).
- **Forms** `NovoRoteiroForm` / `EditarRoteiroForm`: prop opcional `roteirosParaCopiar?: RoteiroCopiavel[]`
  (default `[]`); componente no topo das etapas Localização e Preço.
  - `copiarLocalizacao(d)`: igual ao da embarcação (substitui endereço e lat/lng, recarrega municípios e
    então define `municipio_id`).
  - `copiarPreco(d)` — novo: substitui os campos de preço do `form`, `regras` (novos `localId`),
    `ajustes`, `diasOperacao`, `janelaMeses` e `diasRoteiro`. Edição: `regrasExistentes` todas com
    `markedForDelete: true`, copiadas em `novasRegras`; `ajustes` e `diasRoteiro` mantêm as chaves
    `< hojeISO()` do próprio roteiro e recebem as copiadas (o salvar já grava por diferença/substituição).
  - Estado `copiasPreco` (contador) é a `key` da `EtapaPreco`: a cópia remonta a etapa, e os passos
    válidos aparecem como concluídos (`jaConfigurado`).
- **Páginas:** `/painel/roteiros/novo` busca `roteiro (id, nome)` do `owner_id` (ordem por nome);
  `/painel/roteiros/[id]/editar` idem com `.neq('id', id)`. Admin não passa a prop → opção oculta.
- Testes: `tsc`/`eslint` limpos; consultas da action validadas no banco (localização com município/estado,
  campos de preço, regras e `roteiro_disponibilidade_dia`). Fluxo logado no navegador não exercitado.

## 93. Landing do proprietário + acesso do gestor — `/painel/login` (26/10/2026)

Página de captação do dono de lancha com o formulário de cadastro/login embutido. Substitui a tela de
login do painel e absorve o cadastro (`/painel/cadastro`).

### 93.1 Arquivos

| Arquivo | Tipo | Papel |
|---|---|---|
| `src/app/painel/login/page.tsx` | Server Component | Landing (seções estáticas, `metadata`), decide aba inicial e sessão |
| `src/app/painel/login/_components/AcessoGestorForm.tsx` | client | Cartão de acesso: abas, social, e-mail/senha, "confirme seu e-mail", "já conectado" |
| `src/app/painel/login/_components/SimuladorGanhos.tsx` | client | Simulador (2 `range` + atalhos), saída `aria-live` |
| `src/app/painel/login/_components/IrParaAcesso.tsx` | client | Botão de CTA → `abrirAcesso(aba)` |
| `src/app/painel/login/_components/BarraAcessoFlutuante.tsx` | client | CTA fixo controlado por `IntersectionObserver` |
| `src/app/painel/login/_lib/acesso.ts` | módulo comum (sem `'use client'`) | `AbaAcesso`, cookie, evento, `resolverAbaInicial` |
| `src/app/painel/cadastro/page.tsx` | Server Component | `redirect('/painel/login?aba=cadastro')` |

`_lib/acesso.ts` não leva `'use client'` porque o Server Component importa dele constantes e
`resolverAbaInicial` (constante importada de módulo de cliente chegaria como referência de cliente).

### 93.2 Server Component (`page.tsx`)

- `searchParams: Promise<…>` (Next 16): lê `aba` e `redirect_to`.
- `createClient()` (server) → `auth.getUser()`. Com sessão, consulta `user_roles` via `supabaseAdmin`;
  `gestor`/`admin` → `redirect(destinoPainelSeguro(redirect_to) ?? '/painel')`. Sem papel de gestor →
  `usuario = { nome: user_metadata.full_name ?? name, email }`, passado ao formulário.
- `resolverAbaInicial(aba, redirectTo, cookies().has('boatzy_painel_conta'))`:
  `aba` válido (`entrar`|`cadastro`) → ele; senão `redirect_to` ou cookie → `entrar`; senão `cadastro`.
- Página dinâmica (searchParams/cookies/sessão). `metadata.title` "Anuncie sua lancha no Boatzy — …".
- Fora do grupo `(gestao)`: não herda sidebar nem checagem de papel. Rota já pública no `proxy.ts`.

### 93.3 Contratos

```ts
// _lib/acesso.ts
type AbaAcesso = 'cadastro' | 'entrar';
const COOKIE_JA_ENTROU_PAINEL = 'boatzy_painel_conta';   // 1 ano, path=/, samesite=lax
const ID_FORMULARIO_ACESSO = 'acesso';                   // id do cartão de acesso
resolverAbaInicial(aba?: string, redirectTo?: string, jaEntrou: boolean): AbaAcesso
lembrarQueJaEntrou(): void                               // grava o cookie (browser)
abrirAcesso(aba): void      // CustomEvent 'boatzy:abrir-acesso-gestor' + scrollIntoView(center)
                            // + foco no 1º input (preventScroll), respeitando prefers-reduced-motion
aoAbrirAcesso(cb): () => void                            // inscrição; devolve o unsubscribe

// componentes
<AcessoGestorForm abaInicial: AbaAcesso usuario: { nome; email } | null />
<IrParaAcesso aba className>{children}</IrParaAcesso>
<BarraAcessoFlutuante aba rotulo />   // observa #acesso e #chamada-final
<SimuladorGanhos />                   // sem props
<SocialLoginButtons … compacto? />    // nova prop, padrão false
```

### 93.4 `AcessoGestorForm`

- **Cadastro:** `supabase.auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo:
  `${APP_URL}/painel/auth/callback` } })` — mesmo contrato da antiga `/painel/cadastro` (senha ≥ 6).
  Sucesso → estado "Confirme seu e-mail" (3 próximos passos) + `lembrarQueJaEntrou()`.
- **Entrar:** `signInWithPassword` → `lembrarQueJaEntrou()` + `lembrarDestino()` (cookie
  `boatzy_painel_destino` a partir de `redirect_to`, §20.9 / `painel-destino.ts`) →
  `location.href = '/api/painel/setup-role'`.
- **Social:** `signInWithOAuth({ provider, options: { redirectTo: `${APP_URL}/painel/auth/callback` } })`,
  com os mesmos cookies antes do redirect.
- **Já conectado (`usuario`):** link `/painel` (pedido de acesso, §62) e "Entrar com outra conta"
  (`signOut()` → `/painel/login?aba=entrar`).
- Erros traduzidos por aba (`traduzirErroLogin` / `traduzirErroCadastro`, mesmos textos das telas
  antigas; "já registrado" orienta a usar "Já tenho conta"). Abas com `role=tablist/tab` e
  `aria-selected`; erro com `role=alert`.

### 93.5 Simulador e conteúdo

- `porMes = preco × passeios`; temporada = `porMes × 4` (`MESES_TEMPORADA`, dez–mar). Faixas: preço
  500–50.000 (`PRECO_MIN`/`PRECO_MAX`; máximo era 6.000 até 26/10/2026; passo 100, padrão 1.500), passeios 1–20 (padrão 4); atalhos 4/8/16. Formata com
  `formatarPreco` (`src/lib/precos-roteiro.ts`). Base: o gestor recebe 100% do preço (PRD 6.6, D7).
- Textos derivados do produto: taxa paga pelo cliente (§14), aceite/recusa com e-mail ao cliente (§20,
  §48), pagamento antes do passeio (§34), aprovação do gestor (§62) e das publicações (§45), capitão
  obrigatório (§38), calendário de preços (§46), chat (§21), receitas (§24), equipe (§32), catálogo de
  opcionais, vendas (§29), tutorial (§28). As miniaturas (semana de preços, solicitação, gráfico) são
  ilustrações `aria-hidden`, sem dados reais.
- Imagens: `passeios/caixa-d-aco.png` (hero, `priority`), `yacht-card-2.png` (simulador, só ≥ lg),
  `yacht-card-1.png` (comparativo, 25% de opacidade), `passeios/praia-do-tingua.png` (chamada final).
  Logos: `logo-horizontal-barco-creme.svg` no topo (459×130, creme `#FBF7EF`, `h-8 sm:h-9`, desde 09/12/2026);
  `logo-nome-horizontal.svg` (texto creme) segue em `painel/recuperar-senha` e `painel/redefinir-senha`. Rodapé: `Footer`
  do site, com `logo-horizontal-branco-degrade.svg` (mesma arte, texto branco `#FFF` + esteira em degradê; recorte
  `viewBox 38.5 32.5 299 100.25`, `h-10`) desde 09/12/2026 — vale para home, /painel e todas as páginas com `Footer`.
- Animação de entrada dos 4 passos com `MontagemAoRolar` (mesmo padrão da home); FAQ com
  `<details>/<summary>` (sem JS).

### 93.6 Links e logos alterados

- `Header`: CTA "Anuncie sua embarcação" → `isGestor ? '/painel' : '/painel/login'` (desktop e menu
  mobile); "Entrar como Proprietário" (mobile) e `EntrarMenu` → `/painel/login?aba=entrar`.
- `/sobre` ("Quero anunciar") e `FaqContent` ("Painel do Proprietário") → `/painel/login`;
  `/entrar` ("Acesse o Painel") → `/painel/login?aba=entrar`.
- Logos antigas (`logo.png`, `logo-white.png`) trocadas: `components/painel/Sidebar.tsx` →
  `logo-horizontal-header-site.svg`; `components/painel/Header.tsx` (celular) → `logo-vertical.svg`;
  `painel/recuperar-senha` e `painel/redefinir-senha` → `logo-nome-horizontal.svg` (painel escuro) e
  `logo-horizontal-header-site.svg` (lado claro). Ainda usam `logo.png`: `/entrar`, `/recuperar-senha`,
  `/redefinir-senha` (site), comprovante em `/minhas-reservas/[id]`, login e menu do admin.

### 93.7 Validação

`tsc` e `eslint` limpos. Navegador headless (1440 px e 390 px): sem erros de console, sem rolagem
horizontal; aba padrão "Criar conta"; "Já tenho conta" do topo troca a aba e foca o e-mail; barra
flutuante aparece no meio da página, volta ao formulário na aba de cadastro e some na chamada final;
simulador ("Todo fim de semana" → R$ 12.000); FAQ abre; `?aba=entrar`; login inválido → "E-mail ou
senha incorretos."; `/painel/cadastro` → `/painel/login?aba=cadastro`; `/painel/agendamentos`
deslogado → `?redirect_to=…` em "Já tenho conta". Não exercitado: cadastro real por e-mail, login social
e estado "já conectado" (exigem conta).

## 94. Internacionalização do site — pt-BR, en-US, es (26/10/2026)

Site público e área logada do cliente em três idiomas, com **next-intl 4.14** (compatível com Next 16),
sem prefixo na URL. Painel, administrador, e-mails e conteúdo do gestor ficam em pt-BR. Produto e fases:
PRD, seção "Site multi-idioma". Glossário: `docs/i18n-glossario.md`.

### 94.1 Arquivos

| Arquivo | Papel |
|---|---|
| `src/i18n/config.ts` | `IDIOMAS` (`pt-BR`, `en-US`, `es`), `IDIOMA_PADRAO`, `COOKIE_IDIOMA` (`NEXT_LOCALE`), `OPCOES_COOKIE_IDIOMA` (1 ano, `lax`), `HEADER_AREA`, `isRotaInterna`, `isIdioma`, `NOMES_IDIOMA`, `LOCALE_INTL`, `LOCALE_OPEN_GRAPH`, `idiomaDoAcceptLanguage`. Sem dependência de servidor (usado no proxy e no cliente) |
| `src/i18n/request.ts` | `getRequestConfig` do next-intl: resolve o idioma (§94.2), carrega `messages/<idioma>`, `timeZone: FUSO_HORARIO` |
| `src/i18n/actions.ts` | Server action `alterarIdioma(idioma)` (§94.4) |
| `src/i18n/formatos.ts` | `criarFormatos(t, idioma)`, `useFormatos()`, `nomesMeses`, `nomesDiasSemana`, `formatarDataLocal` (§94.5) |
| `src/i18n/formatos-servidor.ts` | `getFormatos()` (`server-only`) — o mesmo para funções `async` do servidor |
| `src/i18n/rotulos.ts` | `useRotulos()` — enums do banco no idioma (hoje `capitao(modalidade_capitao)`) |
| `src/lib/google-maps.ts` | `useGoogleMaps()` — loader único dos mapas, com `language` do documento (§94.9) |
| `messages/<idioma>/*.json` + `index.ts` | Mensagens por área (§94.3) |
| `src/types/next-intl.d.ts` | `AppConfig` (`Locale: Idioma`, `Messages: Mensagens`) — chaves tipadas |
| `scripts/i18n-verificar.mjs` | `npm run i18n:verificar` — paridade das traduções |
| `src/components/layout/SeletorIdioma.tsx` | Seletor do Header (client) |
| `src/components/layout/BandeiraIdioma.tsx` | Bandeiras redondas em SVG (BR, US, ES) |
| `supabase/migrations/20261026_users_idioma.sql` | `users.idioma` |
| `next.config.ts` | `createNextIntlPlugin('./src/i18n/request.ts')` |

### 94.2 Resolução do idioma (por requisição)

1. **Rota interna** → `pt-BR`. O `proxy.ts` apaga o `x-boatzy-area` recebido e, quando
   `isRotaInterna(pathname)` (`/painel`, `/administrator`, `/api/painel`), define `x-boatzy-area:
   interno` na request repassada (`NextResponse.next({ request })` leva os headers alterados, como já
   faz com os cookies do Supabase).
2. **Cookie `NEXT_LOCALE`** válido → ele. Só é gravado por escolha explícita (seletor) ou pelo login.
3. **`Accept-Language`** → `idiomaDoAcceptLanguage`: ordena pelos pesos `q` e casa o idioma-base
   (`pt-*` → pt-BR, `en-*` → en-US, `es-*` → es). A detecção não grava cookie.
4. `pt-BR`. Crawlers sem `Accept-Language` (Googlebot) recebem pt-BR.

`getTranslations({ locale })` com idioma explícito ignora as regras acima (parâmetro `locale` do
`getRequestConfig`). O layout raiz usa `getLocale()` em `<html lang>` e `generateMetadata` traduzido
(`Metadados.raiz`: título, descrição, `keywords` separadas por vírgula, `og:locale` via
`LOCALE_OPEN_GRAPH`). `<NextIntlClientProvider>` sem props no layout raiz herda locale, mensagens e fuso
do servidor (hoje vão todas as mensagens ao cliente; quando os textos longos das fases 1–3 entrarem,
passar só os namespaces usados por componentes cliente).

Como o idioma vem de `cookies()`/`headers()`, **todas as páginas passam a ser dinâmicas** (`ƒ` no
build) — `/sobre`, `/terms`, `/privacy` e `/passeios/*` eram estáticas.

### 94.3 Mensagens

- `messages/pt-BR` é a fonte. Cada JSON é uma área com um ou mais namespaces no 1º nível. O `index.ts`
  da pasta espalha os JSONs num objeto e exporta `type Mensagens`; os de `en-US`/`es` declaram
  `const mensagens: Mensagens`, então **chave faltando em uma tradução é erro de `tsc`**, assim como
  `t('chave')` inexistente (`AppConfig`). Arquivos (Fase 1):

  | JSON | Namespaces |
  |---|---|
  | `comum.json` | `Comum` (buscar, limpar, aplicar, fechar…), `Formatos` (§94.5) |
  | `layout.json` | `Navegacao`, `Header`, `SeletorIdioma`, `Footer` |
  | `metadados.json` | `Metadados` |
  | `home.json` | `Hero`, `Home` |
  | `busca.json` | `CamposBusca` (destino, data, pessoas/diárias, tipo), `Busca` (/buscar, chips, ordenação, filtros, mapa), `Filtros` |
  | `cards.json` | `Cards`, `Galeria` |
  | `roteiro.json` | `Roteiro`, `Reservar` (card de reserva), `Disponibilidade`, `Calendario`, `Opcionais`, `AcoesRoteiro`, `ContatoDono`, `Embarcacao`, `Avaliacoes` |
  | `chat.json` | `Chat` (saudação, sugestões, diálogo, caixa, aviso, erros) |
  | `reserva.json` | `NovaReserva`, `ConfirmarReserva`, `OpcionaisCheckout`, `GaleriaReserva`, `Clima`, `Termos`, `ErrosReserva`, `Pagamento` |
  | `auth.json` | `Auth`, `RecuperarSenha`, `RedefinirSenha` |
  | `passeios.json` | `Passeios.<slug>` (título e resumo), `Experiencias` |
- Chaves em camelCase português (`anuncieSuaEmbarcacao`), namespaces em PascalCase. Variáveis e plural
  em ICU: `"{count, plural, one {# mensagem não lida} other {# mensagens não lidas}}"`.
- `npm run i18n:verificar`: mesmos arquivos nas 3 pastas, cada um importado no `index.ts`, nenhuma chave
  faltando ou sobrando, mesmas variáveis ICU em cada texto e nenhum texto vazio. Sai com código 1 se falhar.
- ESLint `react/jsx-no-literals` (erro) nas pastas já traduzidas (lista em `eslint.config.mjs`, cresce a
  cada fase; `components/home/search/venda/**` fica de fora até a Fase 3). Liberados: pontuação/símbolos
  (`· — – - / | + × % → ‹ › … , : ( ) °`) e nomes de marca (Boatzy, Pix, WhatsApp, Facebook, Instagram,
  YouTube, Google Maps, Waze).
- Textos com marcação usam `t.rich` com tags próprias (`<destaque>`, `<b>`, `<mono>`, `<link>`).
- Erros de server actions do site saem no idioma do cliente via `getTranslations` (o painel recebe pt-BR
  pela trava do proxy, então libs compartilhadas — termos, chat — podem traduzir sem afetar o painel).
- Hoje todas as mensagens (~46 KB de JSON por idioma) vão ao navegador pelo `NextIntlClientProvider`;
  com os textos longos da Fase 3 (artigos, FAQ, páginas legais), passar só os namespaces de cliente.
- Uso: `useTranslations('Ns')` em componentes cliente e Server Components síncronos;
  `getTranslations('Ns')` em funções `async` do servidor (páginas, `generateMetadata`, server actions).

### 94.4 Seletor de idioma (`SeletorIdioma`)

- No `Header`, logo antes do bloco de autenticação: desktop à esquerda do "Entrar"/`UserMenu`, celular
  à esquerda do botão do menu. Oculto em rotas internas (`isRotaInterna(pathname)` — landing do
  gestor e pré-visualizações usam o `Header` do site).
- Botão `#seletor-idioma`: `BandeiraIdioma` 20 px + sigla e chevron só em `lg+`; `aria-label`
  `SeletorIdioma.alterar` ("Idioma: {idioma}. Alterar idioma"). Menu no padrão do `EntrarMenu`
  (`role="menu"`, itens `menuitemradio` com `aria-checked` e `lang`, nome nativo de `NOMES_IDIOMA`,
  check no atual, spinner no escolhido); fecha com clique fora/Esc.
- Escolha: `alterarIdioma(idioma)` valida, grava o cookie e, com usuário logado, `users.idioma`
  (`supabaseAdmin`, erro só registrado) → `rastrear('troca_idioma', { de, para })` →
  `window.location.reload()`. Recarga completa de propósito: `useJsApiLoader` do Google Maps lança erro
  se for chamado de novo com outro `language` na mesma página.

### 94.5 Formatação

Fuso sempre `America/Sao_Paulo` e moeda sempre BRL. Muda o formato, via `LOCALE_INTL` (`es` → `es-AR`,
porque `es` puro formata moeda como "1500 BRL") e `currencyDisplay: 'narrowSymbol'`:

| Função | Assinatura | pt-BR | en-US | es |
|---|---|---|---|---|
| `formatarData` (`lib/datas`) | `(valor, opts?, idioma = 'pt-BR')` | 30/10/2026 | 10/30/2026 | 30/10/2026 |
| `formatarDataHora` | `(valor, { segundos }?, idioma)` | 30/10/2026, 20:39 | 10/30/2026, 8:39 PM | 30/10/2026, 20:39 |
| `formatarHora` | `(valor, idioma)` | 20:39 | 8:39 PM | 20:39 |
| `formatCurrency` (`lib/utils`) | `(valor, idioma)` | R$ 1.500 | R$1,500 | R$ 1.500 |
| `formatCurrencyPrecise` | `(valor, idioma)` | R$ 1.500,50 | R$1,500.50 | R$ 1.500,50 |
| `formatarPreco` (`lib/precos-roteiro`) | `(valor, idioma)` | R$ 1.500 | R$1,500 | R$ 1.500 |

Hora 24h (`hourCycle: 'h23'`, `opcoesHora` exportada de `lib/datas`) em pt-BR e es; 12h em en-US. O
padrão `pt-BR` mantém painel e admin como estavam.

**`useFormatos()` / `getFormatos()`** (o site usa estes, não as funções acima diretamente):
`data`, `dataHora`, `hora`, `horario('HH:MM')` (saída, retorno, sol), `dataLocal(Date)` (datas montadas no
fuso do navegador pelos calendários, sem `timeZone`), `numero`, `preco`, `moeda`, `moedaCentavos`,
`meses()`, `diasSemana('short' | 'narrow' | 'long')`, `pessoas(n)`, `duracao(horas)` (de
`roteiro.duracao_horas`), `retorno({ horario, diasDepois })`, `comprimento(valor, unidade)` ("45 ft" /
"45 pés" / "45 pies"), `unidadePreco(modelo)`, `rotuloPreco(precoExibicao)`, `capacidadeExcedida(max)`.
Mensagens em `Formatos`. As libs (`duracaoTexto`, `formatarComprimento`, `precoExibicaoRoteiro().rotulo`,
`mensagemIndisponivel`…) continuam em pt-BR para o painel.

### 94.6 Idioma na conta (`users.idioma`)

- Coluna `idioma text NULL`, `CHECK (idioma IS NULL OR idioma IN ('pt-BR','en-US','es'))`. NULL =
  nunca escolheu. Sem GRANT novo (coluna em tabela existente). Tipos em `src/types/supabase.ts`.
- Login do cliente (`/api/auth/setup-cliente`, por onde passam e-mail, cadastro e OAuth):
  `sincronizarIdioma(userId)` — **vale a escolha mais recente**: cookie válido diferente do perfil →
  grava no perfil; sem cookie e perfil com idioma → grava o cookie. Erros só são registrados (o login
  nunca depende disso; até a migration ser aplicada, a leitura falha e nada muda).

### 94.7 Status das fases

| Fase | Escopo | Status |
|---|---|---|
| 0 | Fundação (§94.1–94.6), `Header`, `EntrarMenu`, `UserMenu`, `NavPrincipal`, `Footer`, metadados raiz | ✅ 26/10/2026 |
| 1 | Home, `/buscar`, `/roteiros/[id]` (+ `/chat`), `/embarcacoes/[id]/roteiros` (+ `/chat`), `/reservas/novo`, `/reservas/[id]/pagar`, `/entrar`, recuperar/redefinir senha, `/experiencias`; componentes de card, galeria, chat com o dono, termos, auth — §94.9 | ✅ 26/10/2026 |
| 2 | `/minha-conta` (+ seção "Idioma"), `/minhas-reservas` (+ `[id]`, `[id]/chat`), `/minhas-conversas` (+ `[id]/chat`), `/favoritos`, `/notificacoes`, `SinoNotificacoes`/`NotificacaoItem` — §94.10 | ✅ 26/10/2026 |
| 3 | `/vendas` (+ `[id]`, `[id]/chat`, campos `components/home/search/venda/*`), `/passeios/*`, `/sobre`, `/help`, `/contact`, `/terms`, `/privacy`, `not-found`, `error` — §94.11 | ✅ 26/10/2026 |
| 4 | `nome_en`/`nome_es` em `embarcacao_tipo`, `comodidade`, `acessorios`, `equipamentos_seguranca` (fallback para `nome`), dicionário `src/i18n/catalogo*` e formulário de cadastros auxiliares — §94.12 | ✅ 26/10/2026 |

O wrapper de navegação (`src/i18n/navigation.ts`) previsto no plano não foi criado: sem prefixo de URL
ele só repassaria `next/link`. Se um dia houver `/en` e `/es`, a troca é mecânica (imports de
`next/link`/`next/navigation` → `createNavigation` do next-intl) junto com a ida das rotas para
`app/[locale]`.

### 94.8 Validação (Fase 0)

`tsc`, `eslint` e `next build` limpos; `i18n:verificar` ok. Testes negativos: chave inexistente em
`t()` e chave faltando em `en-US` quebram o `tsc`; variável trocada (`{name}` × `{nome}`) e chave
sobrando são apontadas pelo script. `curl`: `Accept-Language: en-US` → `<html lang="en-US">` e título em
inglês; `es-AR` → es; cookie `en-US` vence navegador `es`; `/painel/login` com cookie `es` → pt-BR, sem
seletor. Navegador headless: navegador em inglês abre em inglês; troca PT → EN → ES pelo seletor
recarrega no idioma, cookie `NEXT_LOCALE` gravado (1 ano, Lax); sem erros de console; sem rolagem
horizontal em 1024, 768 e 375 px; menu do celular em espanhol. Não exercitado: gravação em
`users.idioma` e sincronização no login (exigem conta e a migration aplicada).

### 94.9 Fase 1 — mudanças de contrato

- **Preço do card:** `PrecoExibicao` ganhou `modelo` e `data` (`null` = "a partir de"); o site monta
  unidade e rótulo com `f.unidadePreco`/`f.rotuloPreco`. `unidade`/`rotulo` (pt-BR) seguem para o painel.
- **Duração:** `RoteiroCardData.duracao_horas` (opcional) — selecionado em `roteiros-top`, `/buscar`,
  `/favoritos` e `/embarcacoes/[id]/roteiros`; o card mostra `f.duracao(duracao_horas)`, com
  `roteiro.duracao` (rótulo gravado em pt-BR) como reserva. `DURACAO_PRESETS` passou a ter `id`
  (`Busca.duracaoPresets.<id>`); `faixaDuracaoLabel`/`faixaPrecoLabel` saíram (os chips montam a faixa
  com `Busca.faixa`).
- **Busca:** `MODELOS_PRECO` e `ORDENACOES` viraram listas de valores (rótulos em `Busca.modelosPreco` /
  `Busca.ordenar`). `LocationValue` `geo` sem `label` (o texto "Próximo de mim" vem de
  `CamposBusca.local.proximoDeMim`; `ROTULO_PROXIMO_DE_MIM` saiu). `GuestPicker`: `unidade`
  (`'pessoas' | 'diarias'`) no lugar de `label/singular/plural`. `ContadorFiltro`: `formatar`,
  `rotuloRemover`, `rotuloAdicionar` no lugar de `singular/plural`. `MapaResultados` sem `itemLabelPlural`.
- **Disponibilidade:** `motivoIndisponivel(situação)` → chave de `Disponibilidade.*`
  (`fora_janela`, `nao_opera`, `passado`, `inexistente`, `invalido`, `indisponivel`; recebem `{data}`).
- **Embarcação:** `categoriasDaEmbarcacao` sem `titulo/singular/plural` (texto em
  `Embarcacao.categorias.<icone>`). `useRotulos().capitao()` para `modalidade_capitao`.
- **Chat com o dono:** `saudacaoPasseio(t, nome, { acao: 'interesse' | 'solicitando', dataLabel, pessoas })`;
  `useSugestoesChat('roteiro' | 'reserva')` substitui `SUGESTOES_RESERVA`. Descrição do dono e erros de
  `abrirChatRoteiro`/`abrirChatReserva` no idioma. As sugestões são inseridas no idioma do cliente e
  chegam assim ao dono (sem tradução no chat).
- **Termos:** `TermoAceite` recebe `finalidade` já traduzida; o rótulo da confirmação sai de
  `Termos.rotuloConfirmacao.<tipo>` (`ConfirmacaoExigida.rotulo` em pt-BR fica para o painel). Em
  en-US/es mostra `Termos.avisoIdioma` sobre o documento, que é renderizado com `lang="pt-BR"`. Erros de
  `validarAceite`, `gravarAceite` e `conferirConfirmacaoDigitada` no idioma.
- **Confirmação/pagamento:** `ConfirmarReserva` sem `rotuloLinha` (usa `Reservar.linha.<modalidade>` — antes
  mostrava "Diária" também no modelo Roteiro). Erros de `criarReserva`, `validarCupom`, `iniciarPagamento`
  e `pagarReserva` no idioma; nome da forma de pagamento por código (`Pagamento.formas`). A descrição da
  cobrança no Asaas continua em pt-BR.
- **Previsão do tempo:** condição por código WMO (`Clima.codigos.<código>`); en-US em °F, mph e polegadas.
- **Auth:** `PasswordRule.id` tipado (rótulo em `Auth.regrasSenha.<id>`); países do celular pelo
  `Intl.DisplayNames` (busca aceita o nome no idioma e em pt-BR); `translateError` das páginas devolve
  chaves.
- **Google Maps (`useGoogleMaps`):** os três mapas (busca, roteiro e `MapaPicker` do painel) usam o mesmo
  loader e as mesmas opções; `language` = `<html lang>` da primeira carga (`pt-BR`, `en`, `es-419`), fixo
  até recarregar — evita o erro do loader com opções diferentes numa navegação client-side.
- **Passeios:** `Passeio` sem `titulo`/`resumo` (em `Passeios.<slug>`); `slug` tipado (`SlugPasseio`). A
  home deixou de completar a seção com os `moments` fictícios (nunca apareciam: há 5 passeios e 4 moments).
- Fora desta fase: `/boats/[id]` (página antiga com dados fictícios, sem links para ela).

**Validação (Fase 1):** `tsc`, `eslint` e `next build` limpos; `i18n:verificar` ok. Navegador headless em
en-US e es: home, `/buscar` (roteiros e embarcações), `/roteiros/[id]`, `/embarcacoes/[id]/roteiros`,
`/entrar`, `/recuperar-senha`, `/experiencias` sem erros de console e sem palavras de interface em pt-BR
no inglês (lista de 34 termos); calendário de reserva (es: D L M M J V S, título do dia "Lunes, 26/10/2026 —
R$ 9.200,00") e DatePicker da home (en: "October 2026", Sun–Sat, "±2 days"); card de reserva completo em
espanhol após escolher a data; 375 px sem rolagem horizontal. Não exercitados (exigem conta logada):
`/reservas/novo`, `/reservas/[id]/pagar`, termo de aceite e chat.

### 94.10 Fase 2 — área logada

- **Mensagens:** `messages/<idioma>/conta.json` (`MinhaConta`, `MinhasConversas`, `Favoritos`),
  `minhas-reservas.json` (`StatusReserva.<status>.{label,note}`, `MinhasReservas` — lista, cancelar,
  avaliação, erros, chat —, `DetalheReserva` — etapas, comprovante, selo, statusPagamento) e
  `notificacoes.json` (`Notificacoes` — página, sino, `tempo`, `textos.<tipo>.{titulo,mensagem}`).
- **Status da reserva:** `STATUS_RESERVA` (`minhas-reservas/_lib/status.ts`) ficou só com a parte visual
  (`{ badge, Icon, noteClass }`); rótulo e nota vêm de `StatusReserva.<status>`.
- **Detalhe da reserva:** `montarEtapas(r, pedido, t, f)`; datas/valores por `getFormatos()`/`useFormatos()`
  (`formatarDataHoraBR`, `formatCurrencyPrecise`, `duracaoTexto` e `retornoTexto` saíram do arquivo).
  Bandeiras do cartão seguem como nomes próprios. Aceite dos termos via `t.rich('termosAceitos')`.
- **Minha conta:** `SecaoIdioma` (`minha-conta/_components/SecaoIdioma.tsx`, âncora `#idioma`) — rádio com
  os três idiomas; chama `alterarIdioma()` e recarrega; em en-US/es mostra `MinhaConta.idioma.emailsPt`.
  As actions de `conta-actions`/`favoritos-actions` já devolviam códigos (`nome_invalido`, `erro`…),
  traduzidos na tela. Os erros de `chat-actions` não são exibidos ao cliente (seguem em pt-BR).
- **Notificações (`notificacao.dados jsonb`)** — migration `20261026b_notificacoes_dados.sql`:
  - Coluna `dados jsonb NULL` (sem GRANT novo). `notificar(...)` ganhou o 8º parâmetro `p_dados jsonb`
    (DROP + CREATE); os triggers `trg_notificacao_reserva`, `_pedido`, `_pagamento` e `_mensagem` passam,
    nas notificações do cliente: `item`, `data` ('AAAA-MM-DD'), `prazo` (timestamptz), `numero`,
    `parcial`, `recado`, `remetente`. Helper `notificacao_item_nome_ou_nulo`. `SET timezone` reaplicado.
  - Backfill de `dados` nas notificações de cliente existentes.
  - Front: `useTextoNotificacao()` (`components/notificacoes/useTextoNotificacao.ts`) →
    `{ texto(n) → { titulo, mensagem }, quando(iso) }`. Com `dados`, monta por `tipo` com
    `Notificacoes.textos.*`; sem `dados` (antes da migration e avisos do gestor) usa `tituloNotificacao(n)`
    e `n.mensagem`. `quandoNotificacao` saiu de `lib/notificacoes/apresentacao.ts`. A leitura usa
    `select('*')`, então funciona antes e depois da migration. Mensagens do chat e o recado do dono não
    são traduzidos. E-mails continuam em pt-BR.
- **Minhas conversas:** tempo relativo com `Notificacoes.tempo` + `MinhasConversas.diasAtras`; datas
  antigas por `f.data`. Chat por conversa usa `Chat.descricaoDono`.
- **ESLint:** `react/jsx-no-literals` passa a valer também em `app/minha-conta`, `app/minhas-reservas`,
  `app/minhas-conversas`, `app/favoritos`, `app/notificacoes` e `components/notificacoes`.

**Validação (Fase 2):** `tsc`, `eslint` (projeto inteiro) e `next build` limpos; `i18n:verificar` ok;
varredura de texto fixo nas pastas da fase sem sobras (só símbolos). Não exercitado no navegador: todas as
telas da fase exigem conta logada; a migration `20261026b` ainda não estava aplicada.

### 94.11 Fase 3 — restante do site

- **Mensagens novas:** `vendas.json` (`CamposVenda`, `Vendas`, `Venda`), `passeios-artigos.json`
  (`ArtigoPasseio` — comum + um bloco por slug), `institucional.json` (`Sobre`, `Ajuda`, `Contato`, `Erros`)
  e `legal.json` (`Legal`, `TermosUso`, `PoliticaPrivacidade`; `Termos` continua sendo o termo de aceite).
- **Vendas:** `anoVendaLabel(v, t)` e `valorVendaLabel(v, t, f)` (`venda/labels.ts`) recebem o tradutor
  `CamposVenda` e os formatos; `valorCompacto(v, f)` usa o novo `f.moedaCompacta` (Intl `notation:
  'compact'`, BRL — pt-BR mantém "R$ 450 mil"/"R$ 1,2 mi"). `AnuncioVendaCard`, detalhe e `VendaSidebar` usam
  `f.moeda`/`f.comprimento`/`f.data` (saíram os `Intl.NumberFormat('pt-BR')` locais). Ordenação de estados e
  cidades com `localeCompare` no idioma. O rascunho do chat de venda (`Venda.chat.rascunho`) sai no idioma do
  cliente. A exceção `components/home/search/venda/**` saiu do ESLint.
- **Passeios** (*substituído pelo §131 em 18/12/2026 — os textos das matérias foram para o banco*):
  `app/passeios/_components/Artigo.tsx` — `LayoutArtigo` (hero com `Passeios.<slug>.titulo`),
  `Figura`, `PorQueBoatzy` (`ArtigoPasseio.porQue.*`, 6 itens; Campeche mantém lista própria de 5), `CtaPasseio`,
  `metadadosPasseio(slug)` e `marcacao` (`<b>`, `<em>` em `t.rich`).
- **Ajuda:** `FaqContent` — perguntas em `Ajuda.faq.<id>.{pergunta,resposta}` e categorias em
  `Ajuda.categorias.<id>`; links nas respostas por tag (`<reservas>`, `<buscar>`, `<entrar>`, `<conta>`,
  `<painel>`, `<conversas>`, `<favoritos>`, `<termos>`, `<privacidade>`, `<vendas>`) e `<b>`. A busca usa o texto
  puro (`t.markup`); `extrairTexto` saiu.
- **Contato:** `ASSUNTOS_CONTATO` continua em pt-BR (valor enviado à equipe); rótulo por `CHAVE_ASSUNTO` →
  `Contato.assuntos.<chave>`. Erros de `enviarContato` no idioma (`Contato.erros.*`). `Contato.aviso` (atendimento
  em português) só fora do pt-BR.
- **Legais:** `components/legal/CabecalhoLegal` (título, `Legal.atualizacao` com `f.data`, e `Legal.avisoTraducao`
  fora do pt-BR). Texto em `TermosUso.sN.*`/`PoliticaPrivacidade.sN.*` com tags `<b>`, `<em>`, `<privacidade>`,
  `<email>`. Tabela de cookies da privacidade gerada de `COOKIES` (nome técnico não se traduz) e com o
  `NEXT_LOCALE`; atualização da política: 26/10/2026.
- **404/erro:** `app/not-found.tsx` (servidor, com `Header`/`Footer`, `Erros.naoEncontrada`) e `app/error.tsx`
  (cliente, `unstable_retry` do Next 16, `Erros.inesperado`, mostra o `digest`). Valem para o site todo; no
  painel/admin saem em pt-BR pela trava do proxy.
- **ESLint:** `react/jsx-no-literals` também em `app/vendas`, `app/passeios`, `app/sobre`, `app/help`,
  `app/contact`, `app/terms`, `app/privacy`, `app/not-found.tsx`, `app/error.tsx`, `components/legal` e
  `components/home/search/venda`.

**Validação (Fase 3):** `tsc`, `eslint` (projeto inteiro) e `next build` limpos; `i18n:verificar` ok (18
arquivos). Fidelidade do pt-BR: palavras do JSX antigo (HEAD) comparadas com a página renderizada — Termos,
5 artigos e Sobre idênticos; Privacidade só com a data e a linha do `NEXT_LOCALE`; Costa da Lagoa com a frase
unificada da lista.

### 94.12 Fase 4 — nomes dos catálogos

- **Migration `20261027_catalogos_traducoes.sql`:** `nome_en text` e `nome_es text` (NULL) em `embarcacao_tipo`,
  `comodidade`, `acessorios` e `equipamentos_seguranca` (coluna nova em tabela existente: sem GRANT), mais
  `UPDATE` com as traduções dos 75 itens atuais (5 tipos, 30 comodidades, 20 acessórios, 20 equipamentos),
  casando por `nome` e sem sobrescrever tradução já preenchida. `nome` continua sendo o pt-BR e a chave de
  exibição no painel/admin, a unicidade e as URLs. Tipos em `src/types/supabase.ts`.
- **Por que dicionário e não `select nome_en`:** os nomes aparecem em ~25 consultas (cards, detalhes, busca,
  favoritos, vendas, home). Em vez de mexer em todas, o site traduz na hora de exibir, pelo `nome` em pt-BR:
  - `src/i18n/catalogo.ts` (puro): `CategoriaCatalogo` (`tipo | comodidade | acessorio | equipamento`),
    `DadosCatalogo` (`nome pt-BR → nome no idioma`), `criarTradutorCatalogo`, `ordenarPorCatalogo`.
  - `src/i18n/catalogo-servidor.ts`: `carregarDadosCatalogo(idioma)` (4 consultas leves; **pt-BR não consulta**;
    cache em memória de 60 s por instância; se a consulta falha, por exemplo antes da migration, devolve vazio
    e o site mostra pt-BR) e `getCatalogo()` → `{ traduzir, dados, localeIntl }` para páginas e actions.
  - `src/i18n/CatalogoProvider.tsx` (cliente): contexto alimentado pelo layout raiz e `useCatalogo()` →
    `{ traduzir(categoria, nome), ordenar(itens, categoria) }`. `src/i18n/NomeCatalogo.tsx`: `<NomeCatalogo
    categoria nome />`, para componentes de servidor síncronos (que não usam contexto).
  - Sem tradução (NULL ou item novo) → `traduzir` devolve o `nome` em pt-BR.
- **Onde traduz:** `EmbarcacaoCard`, `RoteiroCard`, `AnuncioVendaCard` (selo do tipo); `EquipamentosEmbarcacao`
  (itens, ordenados no idioma; o ícone continua escolhido pelo nome em pt-BR); `EmbarcacaoFotosModal`;
  `EmbarcacaoInfoSection`, `RoteiroDetalheView` e `vendas/[id]` (via `NomeCatalogo`); seletores
  `TipoEmbarcacaoPicker` e `TipoVendaPicker`; filtros laterais de busca e de vendas (`FiltroMultiSelect` ganhou
  `categoria`, que traduz, busca e ordena pelo nome do idioma); título, chips e mensagens de "nenhum resultado"
  de `/buscar` e `/vendas`; subtítulo dos pontos do mapa.
- **URLs:** `tipo_nome` continua gravando o nome em pt-BR; `/buscar` o traduz ao montar o título e os chips.
  Assim, um link compartilhado abre no idioma de quem o recebe.
- **Admin (`/administrator/cadastros-auxiliares`):** `criar*`/`atualizar*` de acessório, comodidade e equipamento
  recebem `nomeEn` e `nomeEs` (opcionais, até 80 caracteres; vazio vira NULL); `EntidadeAuxiliarManager` mostra
  os campos na criação e na edição e avisa "Sem tradução …" nos itens incompletos. Tipos de embarcação não têm
  tela de admin.
- **Fora do escopo:** nome de município/estado (vêm do IBGE), conteúdo escrito pelo dono, e-mails.

**Validação (Fase 4):** `tsc`, `eslint` e `next build` limpos; `i18n:verificar` ok. Migration aplicada: 75/75 itens com en e es. Sem a migration o site abriu normalmente em pt-BR (fallback). Navegador (build de produção) em en-US e es: selo do tipo (Speedboat/Yate), seletores e filtros de tipo, filtros de comodidade (Air conditioning/Aire acondicionado, Barbecue grill/Parrilla), itens de segurança do roteiro traduzidos e ordenados no idioma, título da busca com o tipo traduzido e sem erros de console. Não exercitado: telas do admin (exigem login de admin).

## 95. Documentos da embarcação e do condutor — `/painel/documentos` (28/10/2026)

Gestor envia documentos das embarcações (TIE, TIEM, DPEM, PRPM, outro) e habilitações dos condutores (CHA,
CIR, outro); o painel acompanha a validade e avisa antes de vencer. Requisitos: PRD §6.14.

### 95.1 Modelo de dados — migration `20261028_documentos.sql`

**`documento`** (RLS + GRANTs para anon/authenticated/service_role; policies `service_role_all`
TO service_role e `owner_*` com `owner_id = auth.uid()`):

| coluna | tipo | notas |
|---|---|---|
| `id` | uuid PK | gerado no navegador no cadastro (o arquivo sobe antes do registro) |
| `owner_id` | uuid → users ON DELETE CASCADE | |
| `escopo` | text `embarcacao`/`condutor` | |
| `tipo` | text `tie`/`tiem`/`dpem`/`prpm`/`cha`/`cir`/`outro` | |
| `embarcacao_id` | uuid → embarcacao ON DELETE CASCADE | obrigatório no escopo embarcação |
| `equipe_membro_id` | uuid → equipe_membro ON DELETE CASCADE | obrigatório no escopo condutor |
| `titulo` | text | obrigatório no tipo `outro` (CHECK) |
| `numero`, `titular`, `embarcacao_nome`, `categoria` | text | `categoria`: lista separada por vírgula na ordem `arrais`\|`mestre`\|`capitao` (no máx. uma), `motonauta`, `veleiro` — ex.: `mestre,motonauta` (`normalizarCategorias`) |
| `titular_cpf` | text CHECK `^[0-9]{11}$` | CPF do titular da habilitação (só escopo condutor, só se válido) — migration `20261029d_documento_titular_cpf.sql` |
| `data_emissao`, `data_validade` | date | validade NULL = não vence |
| `dados` | jsonb `{}` | embarcação: `tipo_embarcacao`, `area_navegacao`, `atividade`, `qtd_passageiros`, `qtd_tripulantes`; condutor: `limites_navegacao` (≤ 120), `orgao_emissor` (≤ 80) |
| `arquivo_key`, `arquivo_nome`, `arquivo_tipo`, `arquivo_tamanho` | | objeto no bucket privado |
| `origem` | text `pdf`/`ocr`/`manual` | como os campos foram preenchidos |
| `arquivado_em` | timestamptz | não nulo = histórico (renovado) |
| `created_at`, `updated_at` | timestamptz | trigger `documento_updated_at_trigger` |

CHECK `documento_alvo_valido` amarra escopo × alvo × tipo. Índices: owner, embarcacao, membro,
`documento_validade_ativos_idx (owner_id, data_validade) WHERE arquivado_em IS NULL`; únicos parciais
`documento_embarcacao_tipo_ativo_uniq` / `documento_membro_tipo_ativo_uniq` (um ativo por alvo e tipo,
exceto `outro`). Também na migration: `equipe_membro.funcao` (§32.6-B) e o tipo `documento_vencendo` no
CHECK `notificacao_tipo_valido`.

**Tipos TS** (`src/types/supabase.ts`): `DocumentoTipo`, `DocumentoEscopo`, `DocumentoOrigem`,
`EquipeFuncao`, tabela `documento`, `equipe_membro.funcao`, `NotificacaoTipo` + `documento_vencendo`
(`VISUAL_NOTIFICACAO`: `FileWarning`, âmbar). Sino do painel: seção "Reservas, pagamentos e documentos".

### 95.2 Arquivos — bucket R2 privado

- `R2_DOCUMENTOS_BUCKET` em `src/lib/r2.ts` = env `R2_DOCUMENTOS_BUCKET_NAME` (padrão `boatzy-documentos`),
  mesmas credenciais do R2. Key `documentos/{ownerId}/{documentoId}/{8 chars}-{nome}`.
- `src/lib/documentos/arquivo-server.ts`: `processarUploadDocumento` (rota
  `POST /api/painel/documentos/upload`) — mesmo fluxo da §44.2: `{acao:'preparar', documentoId, nome, tipo,
  tamanho}` → `{uploadUrl, key}` (PUT assinado com content-type/length, 10 min) e `{acao:'confirmar',
  documentoId, key}` → `{key}` (lê `bytes=0-15` e confere JPG/PNG/WEBP/`%PDF-`; inválido é apagado). Tipos
  `TIPOS_ARQUIVO_DOCUMENTO`, máx. 20 MB. Documento existente: só o dono. Nunca devolve URL pública.
- `GET /api/painel/documentos/[id]/arquivo` → confere dono e redireciona para URL assinada de 5 min
  (`urlAssinadaDocumento`, `inline`). `apagarArquivoDocumento(key)` na troca de arquivo e na exclusão.
- Quem envia (`podeEnviarDocumentos`, 01/11/2026): `gestor`/`admin` **ou** usuário sem esses papéis e **sem
  pedido de acesso `pendente`** — o solicitante sobe a própria habilitação antes de enviar o pedido (§95.10).
- Navegador: `src/lib/documentos/envio.ts` — `validarArquivoDocumento`, `enviarArquivoDocumento(file, id,
  onProgresso)` → `ArquivoEnviado { key, nome, tipo, tamanho }`.
- **Pré-requisito — CORS do bucket `boatzy-documentos`** (mesma regra do `boatzy-prod`): origens
  `https://boatzy.app`, `https://www.boatzy.app`, `http://localhost:3000`, `http://localhost:3001`; métodos
  GET/PUT; header `content-type`; MaxAge 3600. Sem isso o PUT falha no preflight ("Não foi possível enviar
  ao armazenamento de documentos"). **Não configurado a partir desta sessão** (sem credenciais do R2 no
  ambiente local). O token do R2 precisa ter acesso ao bucket novo.

### 95.3 Registro de tipos e validade

- `src/lib/documentos/tipos.ts` (neutro): `TIPOS_DOCUMENTO: Record<DocumentoTipo, TipoDocumentoInfo>`
  (`sigla`, `nome`, `descricao`, `validadeAnos`, `renovacao`, rótulos, `temCategoria`, `temTitulo`),
  `TIPOS_POR_ESCOPO`, `TIPOS_INSCRICAO` (`tie`,`tiem`,`prpm`), `CATEGORIAS_CHA` (`{ valor, rotulo, amador }`),
  `normalizarCategorias` (ordem canônica, só uma categoria `amador`), `rotuloCategoria` ("Mestre-Amador e
  Motonauta"), `FUNCOES_EQUIPE`, `nomeCurtoDocumento`, `DadosDocumento`, `extrasDocumento(dados)` (extras
  exibidos nas listas do painel e do admin, junto com `CPF 000.000.000-00`). Tipo novo = entrada aqui + valor
  no CHECK.
- `src/lib/documentos/validade.ts`: `situacaoValidade(validade, hoje?)` → `vencido` (< 0 dia) |
  `vence_em_breve` (≤ `DIAS_ALERTA` = 60) | `em_dia` | `sem_validade`; `diasParaVencer`, `textoPrazo`,
  `marcoAviso` (`MARCOS_AVISO` = 60, 30, 7, 0 → o mais urgente alcançado), `DIAS_FAIXA_TOPO` = 30,
  `VISUAL_SITUACAO`, `ResumoValidade`. "Hoje" via `hojeISO()` (Brasília).
- Validade obrigatória quando `validadeAnos != null` (TIE, TIEM, DPEM, CHA); PRPM/CIR/outro opcional.

### 95.4 Leitura automática (sem IA, no navegador)

- `src/lib/documentos/ocr.ts` — `lerDocumento(file, { embarcacoesConhecidas, pessoasConhecidas,
  onProgresso })` → `{ origem: 'pdf'|'ocr', campos: CamposLidos, confianca }`. Import dinâmico de
  `pdfjs-dist@5.7.284` (worker pelo jsDelivr na mesma versão) e `tesseract.js@7.0.0` (motor + `por` pelo
  jsDelivr, em cache no navegador após a 1ª vez).
  1. PDF com texto (≥ 40 caracteres e `pontuarTexto ≥ 2`) **e** `lerCampos` achou número e validade:
     resultado direto (`origem: 'pdf'`).
  1b. Senão (29/10/2026 — CHA do gov.br: o texto do PDF é só o envelope e a carteira é imagem):
     `imagensDoPdf` — `getOperatorList()` da 1ª página, `paintImageXObject` → `page.objs`/`commonObjs.get`
     (ImageBitmap ou `data` RGB/RGBA; `kind` 1 = máscara, ignorado); fica com imagens de lado ≥ 200 px e
     ≥ 120 mil px, as 3 maiores, na ordem do documento; descarta QR Code (`pareceQrCode`: ~quadrada e > 90%
     dos pixels quase pretos/brancos). Resolução original (lado maior ≥ `LADO_MINIMO_PDF` = 800, ≤ 2000) —
     medido: a CHA de 800 px leu todos os campos em 1×, e perdeu categoria/emissão ampliada 2×–3× ou na
     página renderizada. Sem imagem útil → página renderizada (como antes). OCR das imagens (`origem:
     'ocr'`), completado pelos campos do texto do PDF.
  2. Foto/PDF escaneado: canvas com orientação EXIF, lado maior 1600–2000 px, tons de cinza + contraste
     esticado (percentis 1–99). Tesseract `PSM.SPARSE_TEXT` (11) — o modo que leu os campos nas molduras
     do TIE (comparado com PSM 3 e 6). Rotações 0°, 270°, 90°, 180°, até `pontuarTexto ≥ 6` e confiança ≥ 55
     ou `pontuarTexto ≥ 3` e confiança ≥ 80 (o verso da CHA tem poucas palavras-chave)
     (nota = pontos×10 + confiança/10). Várias imagens (frente e verso): cada uma na sua melhor rotação —
     o verso começa pela da frente — e os textos são concatenados antes de `lerCampos`. Se faltar validade ou número, passadas extras na melhor rotação —
     binarizada (limiar 150) e, se ainda faltar, nitidez reforçada (máscara 3×3) —, completando só os
     campos vazios.
  - `anosValidade` (do tipo escolhido: TIE/TIEM 5, CHA 10, DPEM 1) vai para `lerCampos`.
- `src/lib/documentos/leitura.ts` (puro) — `lerCampos(texto, { embarcacoesConhecidas, pessoasConhecidas,
  anoAtual })` → `CamposLidos { tipoDetectado, numero, titular, embarcacaoNome, categoria, cpf, dataEmissao,
  dataValidade, tipoEmbarcacao, areaNavegacao, atividade, limitesNavegacao, orgaoEmissor }`:
  - linhas do envelope digital (`RE_LINHA_ENVELOPE`: "Compartilhado…", "Assinado…", "Gerado em", validar.iti)
    não fornecem datas — a data de compartilhamento do gov.br era lida como validade;
  - validade: maior data plausível — até `ano + anosValidade` do tipo (sem tipo: +11) e no máximo 6 anos
    atrás. Descarta erros de OCR como "2037" num TIE (vale 5 anos) ou "2087", e a data de inscrição; a
    leitura fica vazia e as passadas extras tentam de novo. Preferência pelas 6 linhas após
    "VALIDADE/VENCIMENTO/VIGÊNCIA";
  - número: `\d{3}[A-Z]\d{8,11}` (ex.: 441M2016005268) ou 9–11 dígitos (ex.: 3810498173), excluindo CPF
    válido, com bônus perto de "INSCRIÇÃO/NÚMERO/APÓLICE/REGISTRO";
  - nome da embarcação/titular: nome conhecido do gestor achado no texto (`encontrarNomeNoTexto`) ou linha
    em maiúsculas após o rótulo; CPF com dígito verificador (gravado em `titular_cpf` na habilitação);
  - categorias: nas 4 linhas a partir do rótulo "CATEGORIA" (sem rótulo: texto todo, só formas
    inequívocas) — Capitão > Mestre > Arrais (uma) + Motonauta + Veleiro → `normalizarCategorias`;
  - limites da navegação: 1ª linha em maiúsculas após "LIMITES DA NAVEGAÇÃO", parte antes do " / " (pula a
    tradução em inglês, que às vezes vem antes), em frase ("Costeira. Quando pilotando moto aquática,
    interior"); órgão emissor: linha "CAPITANIA/DELEGACIA/AGÊNCIA DOS|DA|DE…" de preferência após "ÓRGÃO DE
    EMISSÃO", com `nomeApresentavel`;
  - tipo: "MIÚDA" → tiem, "HABILITAÇÃO DE AMADOR" → cha, "CADERNETA" → cir, "PROPRIEDADE MARÍTIMA" → prpm,
    "TÍTULO DE INSCRI…" → tie, "DPEM" (depois do título do TIE — o TIE cita o DPEM no texto).
- **Validação:** navegador (Chromium headless, página temporária já removida) com as amostras reais do
  gestor — TIE de frente (4,3 s), foto girada 90° com TIE+TIEM (3,2 s) e PDF digital (0,26 s): número
  3810498173, embarcação DANIFER e validade 14/09/2027 corretos nos três. CHA: só texto simulado (amostra
  real pendente). TIEM recortado da foto de baixa resolução não teve o número lido.
- **Validação CHA (29/10/2026):** Chromium headless (página temporária já removida) com o PDF real da CHA
  compartilhada pelo gov.br: número 441A2004004024, nome, CPF, categorias `mestre,motonauta`, emissão
  08/04/2025, validade 08/04/2035, limites e órgão emissor corretos — 1,3 s (5,9 s com o carregamento do
  Tesseract), confiança 88. Regressão: TIE de frente e TIE girado continuam com número, embarcação e
  validade corretos (e o girado agora detectado como `tie`, não `dpem`). Antes, o mesmo PDF só devolvia
  "validade" = 29/10/2026 (data do compartilhamento). O QR Code do VIO é binário assinado (ECDSA), sem
  formato público — não é usado.

### 95.5 Vínculo do condutor com a equipe — `src/lib/documentos/nomes.ts` + `server.ts`

- `normalizarNome`, `tokensNome` (sem partículas de/da/dos…), `similaridadeNomes` (1 = mesmos nomes;
  ≥ 0,85 = mesmo primeiro e último; senão Jaccard), `SIMILARIDADE_SUGESTAO` = 0,6, `nomeApresentavel`.
- `analisarCondutor(ownerId, nome, cpf)` → `exato` (mesmo CPF ou nome) | `similar` (até 3 candidatos) |
  `novo`. Action `analisarCondutorDocumento(nome, cpf)` (chamada com debounce no passo 3).
- `criarDocumento` com `condutor: { modo: 'existente', membroId } | { modo: 'novo', nome, cpf, funcao }`:
  novo → `equipe_membro` (`nomeApresentavel`, CPF se válido — senão o `cpf` do documento —, `telefone NULL`,
  `funcao`); mesmo CPF já na equipe → reutiliza. Existente sem CPF (não gestor) → `completarCpfMembro`
  grava o CPF do documento, se nenhum outro membro do gestor o tiver (respeita
  `equipe_membro_owner_cpf_uniq`; nunca sobrescreve). Vincula às `embarcacoesDoCondutorIds` (uma ou várias, só as do gestor) em
  `equipe_membro_embarcacao` (upsert, só acrescenta — os vínculos que a pessoa já tinha continuam).
  Devolve `membroCriado` → tela "Completar cadastro".

### 95.6 Telas e visibilidade

- **Server** (`src/lib/documentos/server.ts`): `listarDocumentos`, `obterDocumento`,
  `listarEmbarcacoesDoGestor`, `listarCondutores` (gestor primeiro; `incompleto` = sem CPF ou telefone),
  `getResumoDocumentos(ownerId)` (vencidos, venceEmBreve, emDia+semValidade, pendentes = embarcações sem
  `TIPOS_INSCRICAO` ativo, urgentes = vencidos + ≤ 30 dias), `proximosVencimentos(ownerId, n)`.
- **Actions** (`documentos/actions.ts`): `DocumentoPayload` tem `cpf` (com ou sem máscara) e `categoria`
  em lista; `criarDocumento` (valida tipo × escopo, datas, validade ≥ emissão, categorias conhecidas, CPF
  válido quando informado no escopo condutor → `titular_cpf`; `dadosLimpos(dados, escopo)` aceita só os
  extras do escopo; key na pasta do documento; arquiva o ativo do mesmo alvo/tipo e desfaz se o insert falhar),
  `atualizarDocumento` (tipo e alvo fixos; troca de arquivo apaga o anterior), `excluirDocumento`.
  Revalidam `/painel/documentos` e o layout `/painel`.
- `/painel/documentos` (`page.tsx` + `PainelDocumentos`): `ResumoValidadeCards` (filtram; `?situacao=` e
  `?aba=condutores` iniciais), abas Embarcações/Condutores, `CartaoAlvo` (pior situação, "+ Documento",
  Histórico), `LinhaDocumento` (ver arquivo, Renovar → `novo?escopo&alvo&tipo`, editar, excluir),
  `LinhaPendente` (TIE/TIEM faltando em destaque; DPEM recomendado; "Enviar CHA").
- `/painel/documentos/novo` (`DocumentoWizard`, que desde 01/11/2026 usa as peças compartilhadas da §95.10): passos O que é → Arquivo → Conferir e salvar; atalhos por
  query (`escopo`, `tipo`, `embarcacao`, `membro`, validados no servidor); aviso de substituição; campos
  com selo "lido do documento"; proprietário sugerido com o nome do gestor; "Usar emissão + N anos";
  `SecaoCondutor` (só a função no cadastro novo — o CPF fica nos campos do documento). Habilitação:
  "CPF do condutor" (máscara; a busca na equipe só usa CPF válido), categorias como botões marcáveis
  (`alternarCategoria`), "Limites da navegação" e "Órgão emissor" (em `dados`). `SituacaoDaValidade` sob a
  validade: `situacaoValidade`/`textoPrazo` (vencido vermelho, vence em breve âmbar, em dia verde com a data),
  CHA vencida > 5 anos → refazer a prova, validade > emissão + `validadeAnos` → "confira a data". `/painel/documentos/[id]/editar`: mesmo componente com `documento`.
- Compartilhados (`src/components/painel/documentos/`): `SeloValidade` (`validade` ou `situacao`),
  `PrazoValidade`, `ResumoValidadeCards` (`onSelecionar` ou `hrefBase`), `AlertaDocumentos`.
- Layout `(gestao)`: `getResumoDocumentos` junto dos badges → `Sidebar documentos={{ alerta, vencidos }}`
  (item DOCUMENTOS abaixo de EMBARCAÇÕES; badge vermelho com vencido, âmbar só vencendo) e
  `<AlertaDocumentos vencidos urgentes />` abaixo do Header (some em `/painel/documentos*`; fechar grava a
  assinatura `vencidos:urgentes` no `sessionStorage`).
- Dashboard (`/painel`): seção "Documentação" antes dos cards de estatística (só com ≥ 1 embarcação):
  contadores como links + 3 próximos vencimentos, ou CTA "Enviar primeiro documento".

### 95.7 Avisos — `/api/cron/documentos-validade`

- `vercel.json`: `0 11 * * *` (08h Brasília). `CRON_SECRET` como os demais. Busca documentos ativos com
  validade ≤ hoje + 60; para cada `marcoAviso` não nulo grava `notificacao` (`publico 'gestor'`, tipo
  `documento_vencendo`, link `/painel/documentos`, chave `gestor:doc:<id>:<marco>:<validade>` — 23505 = já
  avisado). Um e-mail por gestor com os novos avisos (`src/lib/emails/documentos-vencimento.ts`,
  `montarEmailVencimentos`).

**Testes:** `tsc` e `eslint` limpos; leitura validada no navegador (§95.4); telas conferidas visualmente
(desktop e 390 px) com dados fictícios. Não exercitado: migration (sem acesso ao banco), upload ao bucket
privado (CORS/credenciais), actions e cron contra o banco, telas logadas como gestor.

### 95.8 Câmera do painel e qualidade da foto (28/10/2026)

O "Tirar foto" com `<input capture="environment">` só abre a câmera no celular; no notebook abria o
explorador de arquivos. Agora o painel tem câmera própria.

- `src/components/painel/documentos/CameraDocumento.tsx` (movido de `documentos/_components/` em 01/11/2026 — §95.10; portal em `document.body`, tela cheia, `z-[80]`):
  - `getUserMedia({ video: { facingMode: { ideal: 'environment' }, width 1920, height 1080 } })`; troca
    de câmera (`enumerateDevices`, `deviceId`) quando há mais de uma; trava a rolagem; Esc fecha; desliga
    as faixas ao fechar.
  - Moldura de enquadramento calculada pela área do vídeo (88% da largura / 72% da altura), proporção
    `retrato` 1,42 (TIE) ou `paisagem` 0,63 (CHA/CIR — padrão do escopo condutor), com botão para girar.
  - Captura: mapeia a moldura (tela, `object-cover`) para o quadro do vídeo, com folga de 6%, e recorta.
    Com `ImageCapture` (Chrome/Android), usa `takePhoto()` na resolução cheia do sensor quando a proporção
    bate com a do vídeo; senão, o quadro do vídeo (Safari/iPhone). JPEG 0,92 → `File`.
  - Revisão: `avaliarQualidadeDe(canvas)` → "Foto boa para leitura" (Tirar outra / **Usar esta foto**) ou
    "A foto pode não ser lida bem" com os problemas e dicas (Usar mesmo assim / **Tirar outra**); chips
    Nitidez, Iluminação, Sem reflexo, Resolução.
  - Erros: `NotAllowedError`/`SecurityError` → "Acesso à câmera bloqueado" (como liberar, inclusive no
    iPhone); sem `isSecureContext`/API → "A câmera não abre por aqui"; `NotFoundError` → sem câmera;
    `NotReadableError` → em uso. Ações: Tentar de novo, **Usar a câmera do aparelho** (o `<input
    capture>` nativo) e Escolher arquivo. Obs.: a câmera do navegador exige HTTPS (ou localhost) —
    acesso por IP da rede (`http://192.168…`) cai no plano B.
- `src/lib/documentos/qualidade-foto.ts` (puro): `avaliarQualidade(pixelsRGBA ~640px, ladoMenorOriginal)`
  → `{ boa, problemas: ('tremida'|'escura'|'clara'|'reflexo'|'pequena')[], medidas }`. Nitidez = variância
  do Laplaciano (mínimo 600); brilho médio 70–225; reflexo = fração de pixels ≥ 250 (máx. 6%); lado
  menor ≥ 600 px. `MENSAGEM_PROBLEMA` (título + dica). Calibração com o TIE real: o OCR leu todos os
  campos até nitidez ~830 e falhou a partir de ~490 (desfoque σ1,2); escura, estourada e com reflexo
  simulados foram detectados.
- `DocumentoWizard`: "Tirar foto" abre a câmera; a foto da câmera já chega avaliada e a da galeria é
  avaliada ao escolher (`createImageBitmap`). No passo 3, foto ruim ou leitura vazia mostram aviso com
  **Tirar outra foto**; o painel do arquivo tem "Tirar outra" e "Trocar arquivo". Entradas de arquivo
  sempre montadas (a câmera recorre a elas) e zeradas após cada escolha (permite o mesmo arquivo de novo).
- **Validação (navegador headless, câmera simulada filmando o TIE real):** celular 390 px — câmera ao
  vivo com moldura, captura, "Foto boa para leitura" e leitura de nº, nome e validade (14/09/2027);
  versão desfocada → "Foto tremida ou fora de foco"; sem permissão → tela de acesso bloqueado. Regressão
  do envio por arquivo (as duas fotos) ok. Não testado em aparelho real (iPhone/Android) nem o
  `takePhoto()` de resolução cheia.

### 95.9 Documentação no administrator (28/10/2026)

Admin acompanha a documentação de todas as embarcações; foco no que já venceu — "vence em breve" só com
filtro explícito. Requisitos: PRD §6.14 "Visão do admin". Somente leitura.

- **Migration `20261028b_documentacao_admin.sql`** (filtro e contadores no banco — antes a lista lia todos os
  documentos e mandava os ids na URL):
  - `situacao_documentacao(embarcacao) → text` e `documentacao_vencendo(embarcacao) → boolean`: **campos
    calculados do PostgREST** — filtráveis na própria consulta da lista (`?situacao_documentacao=eq.vencida`,
    `?documentacao_vencendo=is.true`), junto com status, busca, `count: 'exact'` e paginação.
  - `contar_documentacao_embarcacoes(p_status text DEFAULT NULL) → (vencida, nao_enviada, em_dia, vencendo)`:
    uma passada (GROUP BY dos documentos + LEFT JOIN em `embarcacao`); `p_status` NULL = todas.
  - Índice parcial `documento_embarcacao_ativos_idx (embarcacao_id, data_validade, tipo) WHERE arquivado_em
    IS NULL AND escopo = 'embarcacao'`.
  - "Hoje" = `(now() AT TIME ZONE 'America/Sao_Paulo')::date` explícito (sem `SET timezone`, para o planner
    poder embutir as funções SQL); 60 dias = `DIAS_ALERTA`; inscrição = `TIPOS_INSCRICAO` — manter em
    sincronia com `validade.ts`/`tipos.ts`. `EXECUTE` só para `service_role` (revogado de PUBLIC/anon/
    authenticated); `NOTIFY pgrst, 'reload schema'`.
  - Validada num Postgres 17 em memória (PGlite) com 8 casos (sem documentos, só DPEM, DPEM vencido com TIE
    em dia, vence hoje, venceu ontem, vence em 20 dias, vencido arquivado + novo, aba por status): funções e
    contadores coerentes com `situacaoValidade`; anon sem `EXECUTE`.

- **`src/lib/documentos/admin.ts`** (server-only):
  - `SituacaoDocumentacao` = `vencida` (algum documento ativo da embarcação vencido) > `nao_enviada` (sem
    `TIPOS_INSCRICAO` ativo — inclui embarcação sem nenhum documento) > `em_dia`. `FiltroDocumentacao` =
    situação | `vencendo` (algum documento em `vence_em_breve`, ≤ `DIAS_ALERTA`); `FILTROS_DOCUMENTACAO`.
  - `mapaEmbarcacoes(ids)` (interno): documentos ativos **só das embarcações informadas** (a página atual) →
    situação, `total`, `vencidos[]`, `vencendo[]` (`DocResumido { tipo, titulo, data_validade }`, mais antigo
    primeiro) — para o detalhe da célula (qual documento, há quantos dias).
  - `aplicarFiltroDocumentacao(query, filtro)` → `.filter('situacao_documentacao', 'eq', filtro)` ou
    `.filter('documentacao_vencendo', 'is', true)` na consulta da lista.
  - `contarDocumentacaoAdmin(status | null)` → RPC `contar_documentacao_embarcacoes` (chips da aba atual).
  - `documentacaoDasEmbarcacoes([{ id, owner_id }])` → `Map<id, DocumentacaoEmbarcacao>` com
    `habilitacoesVencidas`: CHA/CIR/outro ativos vencidos do gestor dono (`equipe_membro.is_gestor`) + dos
    membros **ativos** vinculados em `equipe_membro_embarcacao`.
  - `resumoDocumentacaoAdmin()` → `{ embarcacoesVencidas, habilitacoesVencidas }` (dashboard: RPC com
    `p_status` NULL + contagem `head` das habilitações vencidas).
  - `documentacaoDaEmbarcacao(embarcacaoId, ownerId)` → `{ documentos, equipe: MembroComHabilitacoes[] }`
    (documentos da embarcação ativos + histórico; equipe = gestor + vinculados, gestor primeiro, depois
    ativos, por nome; cada um com seus documentos de condutor).
- **`/administrator/embarcacoes`** (`page.tsx`): `?doc=vencida|nao_enviada|em_dia|vencendo` combinado com
  `st` e `q`; `FiltroDocumentacaoAdmin` (`_components/`, chips; "Vencida" em vermelho quando > 0; "Vence em
  até 60 dias" separado e tracejado). `AdminEmbarcacaoListItem.documentacao` → coluna **Documentação**
  (`CelulaDocumentacao`): selo Vencido / Não enviada / Em dia + detalhe ("DPEM · venceu há 57 dias", "falta
  TIE/TIEM", "2 documentos"); com `doc=vencendo`, selo "Vence em breve" + prazo; linha "Equipe: N
  habilitações vencidas" quando houver. Link para `/administrator/embarcacoes/[id]#documentacao`.
- **`/administrator/embarcacoes/[id]`**: `_components/DocumentacaoAdmin.tsx` (server) —
  `DocumentosEmbarcacaoAdmin` (`#documentacao`; selo da embarcação pela mesma regra; linhas com sigla, nº,
  validade, titular/extras, enviado em, "dados lidos do arquivo"; selo do documento sem "vence em breve" —
  aparece como Em dia; faltando TIE/TIEM e DPEM; `<details>` Histórico) e `EquipeHabilitacoesAdmin`
  (`#equipe`; cartão por pessoa: Gestor (proprietário), função, Inativo, Cadastro incompleto, CPF/telefone/
  e-mail, habilitações e histórico). Na coluna da esquerda, após "Dados da embarcação".
- **Dashboard** (`/administrator`): quadro abaixo da fila de análise — vermelho com "Ver embarcações"
  (`?st=todos&doc=vencida`) quando há vencida; atalho "Vence em até 60 dias" (`?st=todos&doc=vencendo`);
  habilitações vencidas da equipe em linha secundária.
- **Arquivo:** `GET /api/painel/documentos/[id]/arquivo` aceita o dono **ou** quem tem role `admin`
  (`checkRoleInDb`); qualquer outro → 404. Documentos e dados da equipe só são lidos no `/painel` (dono) e
  no `/administrator` (via `supabaseAdmin`, atrás do guard de admin); nenhuma tela pública os consulta.
- **Tipos:** `Functions.contar_documentacao_embarcacoes` em `src/types/supabase.ts`.
- **Validação:** `tsc`/`eslint` limpos; consultas (versão em JS, antes da migration) conferidas contra o banco (5 embarcações: 4 não enviadas,
  1 em dia — Blue Horizon Star com TIE; filtros e contadores coerentes) e telas renderizadas numa página
  temporária (já removida) com casos fictícios: vencida + equipe, sem documentos, só DPEM, em dia vencendo em
  20 dias, membro inativo/incompleto. Não exercitado logado como admin no navegador.

### 95.10 Documentos nas jornadas de cadastro (01/11/2026)

PRD §6.14 "Documentos nas jornadas de cadastro". Cada documento entra no cadastro correlato, com a mesma
leitura/conferência do menu Documentos; o menu segue como central de validade.

**Peças compartilhadas** (refatoradas a partir do `DocumentoWizard`, que passou a usá-las — comportamento igual):
- `src/lib/documentos/rascunho.ts` (neutro): `CamposDocumento`, `CampoLido`, `ExtraCondutor`, `CAMPOS_VAZIOS`,
  `somarAnos`, `aplicarLeitura(campos lidos, tipo, escopo) → { campos, dados, lidos, tipoSugerido }`,
  `AVISO_LEITURA_VAZIA/FALHOU`, `erroConferencia(tipo, escopo, campos)` (validade obrigatória, validade ≥
  emissão, título no "outro", CPF válido), `RascunhoDocumento` (`id` gerado no navegador, `arquivo: File`,
  campos, dados, origem, lidos, qualidade, avisoLeitura, tipoSugerido), `DocumentoAtual` (resumo do ativo:
  id, tipo, titulo, numero, titular, categoria, data_validade, tem_arquivo), `DocumentoPayload` e
  `CondutorPayload` (movidos das actions — arquivo `'use server'` **não pode reexportar tipos**: o compilador
  trata `export type { … }` como export de runtime e quebra o módulo), `payloadDoRascunho(r, arquivo, alvo)`.
- `src/lib/documentos/envio.ts`: `enviarArquivoRascunho(r, onProgresso)` — `WeakMap<File>` evita subir de
  novo o mesmo arquivo/documento numa nova tentativa de salvar.
- `src/lib/documentos/registro.ts` (server-only): `validarCamposDocumento`, `cpfTitular`, `dadosLimpos`,
  `texto`, `dataOuNull`, `arquivoDoDocumento(arquivo, ownerId, docId)` e `inserirDocumento(ownerId, payload,
  { embarcacaoId } | { membroId })` (arquiva o ativo do mesmo tipo/alvo, insere, desfaz o arquivamento se o
  insert falhar; 23505 → "já foi salvo"). Usados por `documentos/actions.ts` e pelo pedido de acesso.
- `src/lib/documentos/server.ts`: `documentosAtivosDe(ownerId, alvo)`, `habilitacaoDoMembro`,
  `habilitacaoDoGestor(ownerId) → { membroId, documento }` (não cria a ficha), `habilitacoesDosGestores(ids)
  → Map<ownerId, DocumentoAtual>` (`membro:equipe_membro_id!inner(is_gestor)` + `.eq('membro.is_gestor',
  true)`; CHA preferida à CIR).
- `src/components/painel/documentos/`: `CameraDocumento.tsx` (movido de `documentos/_components/`),
  `useSeletorArquivo({ formato, sigla, onArquivo })` (entradas ocultas + câmera em portal + validação +
  avaliação da foto da galeria; devolve `{ abrirCamera, abrirArquivos, erro, elementos }`),
  `ConferenciaDocumento.tsx` (`Campo`, `MensagemErro`, `AvisoSubstituicao`, `SituacaoDaValidade`,
  `CamposConferencia` — grade por container query `@min-[30rem]:grid-cols-2`, 2 colunas no wizard/cadastros e
  1 no cartão do pedido e no celular) e **`DocumentoEmbutido`** (controlado: `valor`/`onChange` com
  `RascunhoDocumento | null`; props `escopo`, `tipos` (chips quando > 1), `titulo`, `descricao`, `selo`
  (recomendado/obrigatório/opcional), `icone`, `atual` (resumo + "Ver arquivo" + "Substituir"/"Renovar"),
  `embarcacoesConhecidas`, `pessoasConhecidas`, `titularSugerido`, `placeholderEmbarcacao`, `onLeitura`,
  `avisos`, `desabilitado` (`<fieldset disabled>`)). Estados: resumo do atual → zona de envio → leitura
  (progresso + "Pular a leitura") → conferência (miniatura, "Tirar outra"/"Trocar arquivo", avisos de
  leitura/qualidade, "parece ser um …", `CamposConferencia`, aviso de substituição só quando o tipo é o mesmo
  do atual). Nova foto num rascunho existente mescla a leitura nos campos (como o wizard).
- `src/app/painel/(gestao)/documentos/_lib/rascunhos.ts` (cliente): `erroDosRascunhos`,
  `enviarArquivosDosRascunhos(rs, onProgresso) → erro | null`, `registrarRascunhos(rs, alvo) → { falhas,
  salvos }` (`criarDocumento` com `condutor: { modo: 'existente' }` ou `embarcacaoId`).

**Embarcação** — `ETAPAS_EMBARCACAO` ganhou `documentacao` (índice 4; `revisao` = 5; link `#documentacao`).
`embarcacoes/_components/EtapaDocumentacao.tsx`: `RascunhosEmbarcacao { inscricao, dpem }`,
`DocumentosEmbarcacaoAtuais { inscricao, dpem, outros }`; blocos TIE/TIEM/PRPM e DPEM; aviso de nome
(`onUsarNome` com o cadastro vazio; `similaridadeNomes < 0,6` com nome diferente). `docRevisao(rascunho, atual)` +
`revisaoEmbarcacao({ documentacao })` → item "Documentos" (`erro` se o rascunho não passa em
`erroConferencia`; `aviso` sem inscrição ou com inscrição/DPEM vencido).
- `NovaEmbarcacaoForm` (+ prop `proprietarioSugerido` = `users.name`, da página): valida → fotos → arquivos dos
  documentos → `criarEmbarcacao` → catálogos → `registrarRascunhos({ embarcacaoId })`; falha só no documento →
  mensagem e redireciona para `/painel/embarcacoes/[id]/editar#documentacao`.
- `EditarEmbarcacaoForm`: prop `documentacao?: { atuais, proprietarioSugerido }` (página do gestor:
  `documentosAtivosDe` — inscrição na ordem TIE > TIEM > PRPM, DPEM e a contagem do resto) e `hrefDocumentacao`
  (admin: a etapa mostra só o link para `/administrator/embarcacoes/[id]#documentacao`). Documentos são gravados
  ao "Salvar alterações" (não são campo sensível da publicação); falha parcial tira os gravados do formulário e
  faz `router.refresh()`.

**Pedido de acesso** — `solicitarAcessoGestor`: `conducao` obrigatória; `proprio` exige `habilitacao` válida
(escopo condutor, CHA/CIR, `validarCamposDocumento`, arquivo na pasta do usuário) **ou** habilitação ativa já
existente. Depois do insert do pedido e de completar `users.phone/cpf_cnpj`: `ensureGestorEquipeMembro` (criada
só agora, porque herda o celular — exibido ao cliente como atendente), `telefone` da ficha completado se nulo e
`inserirDocumento(…, { membroId: ficha })`; falha aqui só é logada (o pedido já foi enviado). E-mail aos admins
com a linha "Condução". Admin: `usuarios/solicitacoes/page.tsx` → `habilitacoesDosGestores` → `SolicitacoesLista`
(`habilitacoes: Record<userId, DocumentoAtual>`, bloco "Habilitação náutica" com selo e "Ver arquivo" — a rota
do arquivo já aceita admin). A resposta de condução **não** é gravada no pedido (sem coluna nova): sem
habilitação a fila mostra "Não enviada".

**Validação (01/11/2026):** `tsc`/`eslint` limpos. Navegador headless numa página temporária (já removida) com
dados fictícios e imagens sintéticas de TIE e CHA: etapa Documentos nova (leitura do TIE em ~6 s — número,
nome, emissão, validade; proprietário sugerido; "Usar como nome do cadastro"; revisão "TIE a salvar") e de
edição (resumo do TIE em dia e DPEM vencido com "Renovar"; substituição com aviso; nome divergente; validade
apagada → pendência na revisão); membro (todos os campos da CHA, nome/CPF preenchidos, aviso de CPF divergente,
selo "Opcional" para Auxiliar); pedido de acesso (etapa 2, validações, aviso de nome, upload sem sessão →
"Sua sessão expirou"); regressão do `DocumentoWizard` (TIE e CHA, "Quem é o condutor?"); celular 390 px sem
estouro. Consultas novas executadas no banco (somente leitura) sem erro. Encontrado e corrigido: reexportação
de tipos no `documentos/actions.ts` derrubava o módulo de actions em runtime. **Não exercitado:** gravação real
(sessão de gestor, bucket privado e inserts), envio do pedido com habilitação e a fila do admin com dados.
### 95.11 Regra de aprovação da embarcação — documento de inscrição (01/11/2026)

PRD §6.14 "Embarcação só é aprovada com o documento". Sem migration.

- `src/lib/documentos/aprovacao.ts` (neutro): `escolherInscricao(docs)` (entre TIE/TIEM/PRPM ativos, o em dia na
  ordem TIE > TIEM > PRPM; senão o primeiro), `pendenciaInscricao(doc) → 'nao_enviado' | 'vencido' | null`
  (PRPM sem validade = em dia), `rotuloPendenciaInscricao` ("Falta o TIE" / "TIE vencido"). DPEM fora da regra.
- `src/lib/documentos/server.ts`: `inscricoesDoGestor(ownerId) → Map<embarcacaoId, DocumentoAtual>` e
  `inscricaoDaEmbarcacao(embarcacaoId)` (qualquer dono, para o admin).
- **Servidor:** `decidirPublicacaoAdmin` ganhou `documentoConferido?: boolean`. Embarcação + `aprovar`: sem
  inscrição → erro "Falta o documento de inscrição…"; vencida → erro; sem `documentoConferido` → erro. Aprovando,
  prefixa a observação interna do evento com "Documento conferido na aprovação: TIE nº …, válido até …".
- **Admin:** `PainelDecisaoAdmin` ganhou `inscricao?: DocumentoAtual | null` (só embarcação;
  `/administrator/embarcacoes/[id]` passa `inscricaoDaEmbarcacao`). Mostra o documento (sigla, nº,
  `SeloValidade`, "Ver arquivo") ou o alerta vermelho; "Aprovar e publicar" desabilitado com pendência; ao
  escolher "Devolver" com pendência e observação vazia, preenche `PEDIDO_DOCUMENTO`; aprovar exige o checkbox
  "Conferi o documento da embarcação".
- **Gestor:** `AvisoStatusPublicacao` ganhou `pendenciaDocumento` (a edição da embarcação passa
  `pendenciaInscricao(escolherInscricao(documentosAtivos))`; admin `null`) → faixa vermelha com link
  `#documentacao`. `useEtapas` passou a ouvir `hashchange` (o link da mesma página abre a etapa).
  `EmbarcacoesGrid` recebe `pendenciaDocumento` por item (`embarcacoes/page.tsx` via `inscricoesDoGestor`) →
  `SeloDocumento` (exceto inativa). `EtapaDocumentacao`: inscrição com selo "obrigatorio" e textos da regra;
  revisão "Sem TIE — a embarcação só é aprovada depois que você enviar". `NovaEmbarcacaoForm`: mensagem conforme
  houver TIE; **primeira embarcação** redireciona ao Início (`/painel`); `NovoRoteiroForm` idem para o primeiro roteiro.
- Embarcações já aprovadas sem documento continuam no ar; a regra vale na próxima aprovação.

## 96. Comunicações da reserva — lembretes do passeio e linha do tempo (28/10/2026)

PRD §6.15. Lembretes D-1/H-3 por e-mail e aviso no sino para cliente e gestor; linha do tempo de tudo o que o
sistema envia sobre a reserva, visível a cliente, gestor e admin; WhatsApp como pendência preparada.

### 96.1 Banco — migration `20261029b_reserva_comunicacao.sql`

- **`reserva_comunicacao`** (histórico): `id`, `reserva_id` (FK CASCADE), `tipo` (`^[a-z0-9_]{3,40}$` —
  `lembrete_d1`, `lembrete_h3` ou o tipo do aviso/e-mail: `reserva_confirmada`, `pagamento_aprovado`…),
  `papel` (`cliente`|`gestor`, o destinatário), `canal` (`email`|`notificacao`|`whatsapp`), `status`
  (`agendado`|`enviado`|`falhou`|`dispensado`|`pendente_integracao`), `destino`, `assunto`, `resumo`, `erro`
  (no `dispensado`, o motivo: `confirmada_tarde`|`janela_perdida`|`sem_contato`), `provedor_id` (Resend),
  `tentativas`, `chave` (**UNIQUE total** — NULLs não colidem; índice parcial impediria o `upsert` do
  supabase-js), `notificacao_id` (FK SET NULL), `agendado_para`, `enviado_em`, `criado_em`, `atualizado_em`.
  Índice `(reserva_id, criado_em)`.
- RLS + GRANTs da Data API; `service_role_all`; `participante_select` (cliente ou dono da reserva). Sem
  escrita para `authenticated`.
- `trg_reserva_comunicacao_protege` (BEFORE UPDATE/DELETE + TRUNCATE): UPDATE só muda o resultado do envio
  (reserva, tipo, papel, canal, chave e criado_em são fixos; atualiza `atualizado_em`); DELETE só pelo CASCADE
  da reserva.
- `notificacao.tipo` ganha **`lembrete_passeio`**.
- **`trg_notificacao_comunicacao`** (AFTER INSERT em `notificacao`, SECURITY DEFINER): aviso com `reserva_id`
  (exceto `mensagem`) vira item `canal='notificacao'`, `papel = publico`, `assunto = titulo`, `chave =
  'notificacao:<id>'`. **Backfill** dos avisos existentes.

### 96.2 Agenda — `src/lib/comunicacao/agenda.ts` (pura)

`agendaLembretes(dataReserva, horarioSaida) → { partida, janelas: { d1, h3 } }`, cada janela `[inicio, fim)`:
- `d1`: início às `HORA_LEMBRETE_D1` (10:00) do dia anterior; fim = início do H-3.
- `h3`: início = partida − 3h; fim = partida. Sem horário de saída: início às `HORA_LEMBRETE_SEM_HORARIO`
  (07:00) do dia; fim ao meio-dia.
- Instantes montados com offset fixo `-03:00` (Brasília sem horário de verão desde 2019). Ex.: saída 02:00 do
  dia 14 → H-3 às 23:00 do dia 13.

### 96.3 Job — `GET|POST /api/cron/lembretes-passeio` → `processarLembretesPasseio()` (`src/lib/comunicacao/lembretes.ts`)

- `Authorization: Bearer <CRON_SECRET>` (sem secret → 401, fail-safe). `maxDuration` 60.
  Resposta: `{ ok, reservas, enviados, falhas, dispensados }`.
- Busca reservas `confirmada` com `data_reserva` entre hoje e amanhã (Brasília) com alguma janela já
  iniciada; carrega os dados (`carregarDadosPasseio`) e confere de novo o status.
- Por marco com janela iniciada:
  - `dispensado` (um item por papel, chave do e-mail, `upsert ignoreDuplicates`) quando a reserva foi
    confirmada depois do início da janela (`confirmadaEm` = `pedido.pago_em` se pago pelo Boatzy, senão
    `aceita_em ?? respondido_em`) ou quando a janela fechou sem envio;
  - senão, para cliente e gestor: aviso no sino (`notificacao` tipo `lembrete_passeio`; chave
    `lembrete:<reserva>:<marco>` / `gestor:lembrete:<reserva>:<marco>`; 23505 = já avisado); item WhatsApp
    `pendente_integracao` (chave `…:whatsapp`, destino = `users.phone`); e-mail.
- **E-mail idempotente** (`reservar`): INSERT `agendado` com a chave `lembrete:<reserva>:<marco>:<papel>:email`;
  se já existe, só retoma `falhou` com `tentativas < 3` ou `agendado` parado há > 10 min — UPDATE condicional
  (`status` + `atualizado_em` iguais aos lidos) para duas execuções não enviarem o mesmo e-mail. Depois do
  `sendEmail` grava `enviado` (+ `provedor_id`, `enviado_em`) ou `falhou` (+ `erro`; sem `RESEND_API_KEY` →
  "Provedor de e-mail não configurado"). Sem e-mail cadastrado → `dispensado` / `sem_contato`.
- Extras carregados só quando há envio (`carregarExtras`): previsão (`buscarPrevisaoTempo`, Open-Meteo),
  cobranças avulsas `aguardando_pagamento` e documentos do dono com `data_validade` < dia do passeio (escopo
  `condutor` ou a embarcação do passeio).

### 96.4 E-mails — `src/lib/emails/lembrete-passeio.ts`

- `montarLembreteCliente(d, marco, extras)` (async): idioma de `users.idioma` (fallback pt-BR) via
  `getTranslations({ locale, namespace: 'EmailLembrete' })` + `criarFormatos` — funciona fora de requisição.
  Variantes `d1` (completa), `h3`, `hoje` (H-3 sem horário). Blocos: passeio, embarque, roteiro (paradas),
  contatos, contratados, regras, o que levar (só `d1`), tempo (condição só em pt-BR — `weather.ts` não
  traduz), pagamento (só `d1`). Celular do gestor em `aposBotao` (`formatarCelular`).
- `montarLembreteGestor(d, marco, extras)` (pt-BR): checklist + alertas (sem equipe, sem horário, documentos
  vencidos, cobranças em aberto). Celular do cliente em `aposBotao`.
- `montarEmailHtml` ganhou `saudacao?: (primeiroNome) => string` e `lang?` (padrão "Olá, Nome!" / `pt-BR`).
- Mensagens: `messages/*/comunicacoes.json` (namespaces `Comunicacoes` e `EmailLembrete`, nas 3 pastas e
  `index.ts`); `Notificacoes.textos.lembrete_passeio` (`tituloD1`, `tituloH3 {horario}`, `tituloHoje`,
  `mensagem {item, data}`) — `useTextoNotificacao` lê `dados { item, data, horario, marco }`.
  `VISUAL_NOTIFICACAO.lembrete_passeio` (`BellRing`).

### 96.5 Registro dos e-mails existentes — `enviarEmail(to, subject, html, contexto, registro?)`

- `registro?: RegistroEmail` (`{ reservaId, papel, tipo }`, `src/lib/comunicacao/registrar.ts`) grava o
  resultado em `reserva_comunicacao` (`registrarEmail`); falha ao registrar só é logada. `enviarEmail` agora
  devolve o `SendEmailResult` (ou null sem destinatário).
- Ligado em: `emailReservaConfirmada`/`emailReservaCancelada` (cliente), `emailGestorReservaCancelada`,
  `notificarGestorNovaSolicitacao` (`reserva_solicitada`), `emailReservaRecusada` (ganhou `reservaId`) e todos
  os de `src/lib/pagamentos/emails.ts` (helper `registro(input, papel, tipo)`; `emailCobrancaAvulsaCriada`
  ganhou `reservaId?`, passado por `criarCobrancaAvulsa`). E-mails sem reserva (contato, publicação,
  solicitação de gestor, documentos, conversas) não entram.

### 96.6 Agendamento — cron-job.org (job novo)

| Campo | Valor |
|---|---|
| Título | `Boatzy — Lembretes do passeio` |
| URL | `https://boatzy.app/api/cron/lembretes-passeio` (domínio **sem www** — `www.boatzy.app` responde 307 para ele e o cron-job.org não segue redirect) |
| Agenda | a cada 15 minutos (`*/15 * * * *`), fuso `America/Sao_Paulo` |
| Método | `GET` |
| Header | `Authorization: Bearer <CRON_SECRET>` (o mesmo valor da env `CRON_SECRET` na Vercel) |
| Timeout | 60 s |
| Sucesso | HTTP 200 com `{"ok":true,…}`; 401 = segredo errado; 500 = erro (ver logs da Vercel) |
| Notificações | avisar em falha |

Reserva na Vercel: `vercel.json` → `/api/cron/lembretes-passeio` às `5 13 * * *` (10:05 Brasília; cobre o
D-1 se o cron-job.org falhar). Rodar a mais é seguro (idempotente).

### 96.7 Linha do tempo — `ComunicacoesReserva` (`src/components/comunicacao/ComunicacoesReserva.tsx`)

- Server Component `{ reservaId, visao: 'cliente'|'gestor'|'admin', status, dataReserva, horarioSaida, recolhivel? }`; lê
  com `supabaseAdmin` (quem chama já validou o acesso); textos de `Comunicacoes` (pt-BR no painel/admin).
- Itens em ordem cronológica: ícone do canal, tipo (`tipos.<tipo>`, senão "Comunicação"), canal · "para
  você / para o cliente / para o proprietário" · destino, assunto, motivo do `dispensado`, data/hora e selo
  de status. cliente/gestor: destino por `mascararDestino` e **sem** itens `whatsapp`; admin: destino
  completo + `erro`/`provedor_id`/`tentativas`.
- Reserva `confirmada`: marcos sem item e com janela aberta aparecem como "Previsto para <início>".
- Usada em `/minhas-reservas/[id]` (coluna principal, após avaliação), `/painel/agendamentos/[id]` (coluna
  principal, ao final; o select passou a trazer `roteiro.horario_saida`) e `/administrator/reservas/[id]`.
- `recolhivel` (29/10/2026 — usado em `/painel/agendamentos/[id]` e `/minhas-reservas/[id]`): a seção vira `<details>` nativo, **fechado
  por padrão**, com `<summary>` (título + contador + subtítulo + `ChevronDown` que gira com `group-open`); o
  contador é o total de itens (registros + previstos), com `aria-label` `Comunicacoes.contador` (plural ICU,
  pt-BR/en-US/es). Aberto, a lista é a mesma. Sem JS no cliente. O admin segue aberto.

### 96.8 Admin — `/administrator/reservas`

- `page.tsx`: lista paginada (25) por `data_reserva` desc; `?q=` (UUID → id; senão `item_nome` ilike ou
  cliente/gestor por nome/e-mail) e `?status=`. Menu **RESERVAS** (`CalendarCheck`) no `AdminSidebar`.
- `[id]/page.tsx`: todos os dados da reserva (passeio, embarque, paradas, adicionais, atendentes, recado,
  datas, valores, cliente e gestor — `users!reserva_owner_id_fkey` —, pedido e cobranças avulsas com link para
  `/administrator/pedidos/[id]`, aceite do termo, avaliação) + `ComunicacoesReserva visao="admin"`. O detalhe
  do pedido linka "Reserva completa e comunicações".

### 96.9 Pendência — WhatsApp

> **29/11/2026:** integração implementada via RG Contact (SPEC §110). O envio é ligado por `WHATSAPP_LEMBRETES_ATIVO`
> depois da aprovação dos templates. O texto abaixo é o histórico.

Canal e status prontos (`whatsapp` / `pendente_integracao`, gravados pelo job com o celular de destino).
Falta: provedor, modelos aprovados pela Meta (D-1/H-3 × cliente/gestor × idiomas do cliente), opt-in, telefone
em E.164, envio no job (`registrarWhatsappPendente` → envio real) e webhook de status. Ver PRD §6.15.

### 96.10 Validação

`tsc`, `eslint` e `npm run i18n:verificar` limpos. Agenda conferida (saída 14:00, 02:00 e sem horário). Os 4
e-mails renderizados numa rota temporária (já removida) com dados fictícios — cliente D-1 pt-BR, H-3 en-US,
"hoje" es e gestor D-1. Rotas novas respondem (job sem segredo → 401; admin → login). **Não exercitado:** a
migration não foi aplicada a partir desta sessão; job, linha do tempo e telas logadas não testados contra o
banco.

---

## 97. Pagamento em nome de outra pessoa ou empresa — comprovante e futura nota fiscal (29/10/2026)

PRD §6.6 ("Comprovante (e futura nota fiscal) em nome de outra pessoa ou empresa"). No checkout o cliente
escolhe o **tomador** do pagamento: ele mesmo (padrão), outra pessoa (CPF) ou empresa (CNPJ). A cobrança do
Asaas vai para um customer com esses dados e o snapshot é exibido no comprovante, no painel do gestor e no
admin.

### 97.1 Banco — migration `20261029c_pagamento_tomador.sql`

**`pagamento_tomador`** (1:1 com `pagamento`, `pagamento_id` PK FK CASCADE):

```sql
tipo text           -- 'proprio' | 'cpf' | 'cnpj'
nome text           -- nome completo ou razão social (2–200)
documento text      -- só dígitos: 11 (CPF) ou 14 (CNPJ), coerente com o tipo
nome_fantasia, email text NULL
telefone text NULL  -- ^[0-9]{10,11}$
cep text NULL       -- ^[0-9]{8}$
logradouro, numero, complemento, bairro, cidade text NULL | uf text NULL (^[A-Z]{2}$)
criado_em timestamptz
```

CHECKs: terceiro (`cpf`/`cnpj`) exige CEP, logradouro, número, bairro, cidade e UF; `cpf` exige telefone.
RLS + GRANTs da Data API; `service_role_all`; `participante_select` (cliente ou gestor do pedido). Escrita
só pelo servidor. **Sem linha** = tentativa anterior à funcionalidade → o próprio cliente.

Tipos TS: `PagamentoTomadorTipo` e a tabela em `src/types/supabase.ts`.

### 97.2 Módulo puro — `src/lib/pagamentos/tomador.ts` (cliente e servidor)

- `TomadorForm` (valores do formulário, com máscara), `Tomador` (normalizado = colunas da tabela),
  `TomadorRegistro` (linha), `CampoTomador` (campos que podem ser recusados), `TOMADOR_VAZIO`, `UFS`.
- `validarTomador(form) → { ok, tomador } | { ok: false, campo }` — CPF: `isValidCPF`, nome com 2+ palavras,
  telefone 10–11 dígitos, endereço completo; CNPJ: `isValidCNPJ`, razão social, endereço completo,
  telefone opcional. Robusto a payload malformado (campos ausentes viram `''`).
- `mesmoTomador(gravado, desejado)` — decide se a cobrança pendente pode ser reaproveitada.
- `tomadorParaForm(linha)` (reabre o checkout), `enderecoTomador`, `documentoTomador` (máscara completa),
  `documentoMascarado` (miolo visível — movida de `DetalheReserva`), `maskTelefoneBR`.
- `maskCNPJ` novo em `src/lib/validators.ts`.

### 97.3 Consulta de CNPJ — `src/lib/cnpj.ts` (`server-only`)

`consultarCnpj(cnpj) → { ok: true, dados: DadosCnpj } | { ok: false, motivo }` — `GET
https://api.opencnpj.org/{14 dígitos}` (sem chave, timeout 8s, `no-store`). 404 → `nao_encontrado`, 429 →
`limite`, falha/timeout → `indisponivel`, dígito verificador errado → `invalido` (sem chamar a API).
Mapeamento: `razao_social`, `nome_fantasia`, `situacao_cadastral`, `tipo_logradouro + logradouro` (sem
repetir o tipo), `numero` (`SN` → `S/N`), `complemento`, `bairro`, `cep`, `municipio`, `uf`, 1º telefone que
não é fax. Server action `consultarCnpjTomador(cnpj)` em `src/lib/pagamentos/actions-cliente.ts` — só para
usuário logado (não vira proxy público).

### 97.4 Asaas — `garantirClienteAsaasTomador({ userId, tomador })` (`src/lib/asaas/clientes.ts`)

Um customer por (cliente Boatzy, documento): `externalReference = "<userId>:<documento>"`. Busca por essa
referência → `PUT /customers/{id}` com os dados atuais (nome/endereço podem ter mudado) ou `POST /customers`.
Corpo: `name`, `cpfCnpj`, `company` (CNPJ: nome fantasia ou razão social), `phone` (10 dígitos) /
`mobilePhone` (11), `postalCode`, `address`, `addressNumber`, `complement`, `province` (bairro),
`notificationDisabled: true`. O vínculo do próprio cliente (`cliente_asaas`) não é tocado.

### 97.5 Checkout — `iniciarPagamento({ …, tomador? })` (`src/lib/pagamentos/checkout.ts`)

- `pagarPedido({ pedidoId, forma, parcelas, cpf?, tomador? })` repassa o `TomadorForm` (omitido/`null` = próprio).
- Terceiro: revalida com `validarTomador` (erro → `{ ok: false, error, campo }`, mensagens em
  `Pagamento.tomador.erros.*`); **não exige** o CPF do cliente; customer por `garantirClienteAsaasTomador`
  (400 do Asaas → `Pagamento.erros.tomadorRecusado` com o motivo).
- Próprio: fluxo anterior (CPF do cadastro ou informado) + snapshot `tipo='proprio'` (nome, CPF, e-mail,
  celular do cadastro).
- A cobrança pendente só é reaproveitada se forma, parcelas **e tomador** (`mesmoTomador`) forem iguais;
  senão é removida no Asaas e refeita.
- `pagamento_tomador` é gravado logo após o `pagamento` e **antes** da cobrança; se falhar, a tentativa vira
  `cancelado` e o cliente vê `Pagamento.erros.iniciar` (o comprovante nunca sai em nome errado).
- `pedido_evento('cobranca_gerada').dados` ganha `tomador_tipo`, `tomador_nome`, `tomador_documento`.

### 97.6 Telas

- **`CheckoutPagamento`** — props novas `titular: { nome, documento }` (cadastro) e `tomadorInicial:
  TomadorForm | null` (tomador da cobrança pendente). Campo de CPF do cliente só com tomador próprio.
  Validação local antes de chamar o servidor.
- **`TomadorPagamento`** (`src/components/pagamento/TomadorPagamento.tsx`) — resumo "Em nome de …" +
  **Alterar/Fechar**; seletor Meu nome / Outra pessoa (CPF) / Empresa (CNPJ). CNPJ: máscara, validação,
  consulta automática ao completar 14 dígitos válidos (spinner, ignora resposta de CNPJ já trocado), campos
  editáveis exibidos após a consulta (ou após falha, para preenchimento manual), aviso de situação ≠ "Ativa",
  nome fantasia. CPF: nome completo, CPF, telefone e endereço (CEP, logradouro, número, complemento
  opcional, bairro, cidade, UF em `<select>`). Campo recusado reabre o painel e fica destacado.
  **CEP → endereço** (componente `Endereco`, CPF e CNPJ): com 8 dígitos, `GET https://viacep.com.br/ws/{cep}/json/`
  direto do navegador (mesmo serviço de `MinhaContaForm`); preenche `logradouro`, `bairro`, `localidade` →
  cidade e `uf` (só sobrescreve com valor não vazio; UF validada contra `UFS`), foca o número quando veio
  logradouro, ignora resposta de CEP já trocado e não repete a consulta do mesmo CEP. `erro` → aviso
  `Pagamento.tomador.cep.naoEncontrado`; falha de rede → `Pagamento.tomador.cep.erro`. O CEP preenchido pelo
  OpenCNPJ não dispara o ViaCEP (só a digitação).
- **`/reservas/[id]/pagar` e `/cobrancas/[id]`** — carregam `users.name` e `pagamento_tomador` da pendente;
  no estado pago, "Em nome de {nome · documento}" (`Pagamento.emNomeDe`).
- **`/minhas-reservas/[id]` (comprovante impresso)** — `pagamento_tomador ( * )` no select. Terceiro:
  `comprovante.emNomeDe` / `emNomeDeEmpresa` (nome + CPF/CNPJ completos), `solicitadoPor` (cliente) e
  `endereco`. Próprio: `pagador` com o snapshot (ou o cadastro, sem linha) e documento mascarado.
- **Gestor — `/painel/agendamentos/[id]`** — `pedido.id` no select; busca o tomador do pagamento pago (ou
  em aberto) e mostra nome, nome fantasia, documento completo, endereço e telefone no card **Pagamento**.
  `CobrancaAvulsa.em_nome_de` (`src/lib/pagamentos/avulso.ts`, via `pedido → pagamento → pagamento_tomador`
  do pagamento pago/estornado) aparece em **Cobranças adicionais**.
- **Admin — `/administrator/pedidos/[id]`** — `PagamentoDetalhe.pagamento_tomador` (`carregarDetalhePedido`);
  bloco "Comprovante / nota fiscal em nome de" em cada tentativa (tipo, nome/razão social, documento
  copiável, nome fantasia, telefone, e-mail, endereço) e "Pago em nome de …" no card **Cliente**.
- i18n (pt-BR, en-US, es): `Pagamento.emNomeDe`, `Pagamento.tomador.*` (inclui `cep.{naoEncontrado, erro}`), `Pagamento.erros.tomadorRecusado`,
  `DetalheReserva.comprovante.{emNomeDe, emNomeDeEmpresa, solicitadoPor, endereco}`.

### 97.7 Pendência — nota fiscal

Emissão de NFS-e pelo Asaas (`/invoices`) ainda não implementada (depende de D2 — planejamento §12). O customer
de terceiro já leva endereço completo; o snapshot em `pagamento_tomador` é a fonte para a emissão.

### 97.8 Validação

`tsc`, `eslint` e `npm run i18n:verificar` limpos. `validarTomador`/`mesmoTomador`/`enderecoTomador` e
`consultarCnpj` exercitados por script (CPF válido/sem telefone/nome curto/inválido; CNPJ sem telefone;
consulta real ao OpenCNPJ: encontrado, outro CNPJ e dígito inválido); ViaCEP conferido (CEP existente e
inexistente → `"erro": "true"`). **Não exercitado:** a migration não foi
aplicada a partir desta sessão; criação/atualização do customer no Asaas sandbox e o fluxo logado de ponta a
ponta não foram testados. **Aplicar a migration antes de publicar** — o checkout e as telas leem
`pagamento_tomador`.

---

## 98. E-mails da conta com o layout do Boatzy — Send Email Hook do Supabase Auth (29/10/2026)

PRD §6.1. Os e-mails do Supabase Auth (confirmação de cadastro, recuperação de senha e os demais) saíam com
o template padrão em inglês. Agora o Supabase chama um hook do Boatzy, que monta o e-mail com o layout
transacional (logo, cores, botão, rodapé) no idioma do usuário e envia pelo Resend.

### 98.1 Fluxo

`signUp` / `resetPasswordForEmail` / … → Supabase Auth → **`POST /api/auth/email-hook`**
(`src/app/api/auth/email-hook/route.ts`) → `verificarAssinaturaHook` → `enviosDoHook(payload)` →
`sendEmail` (Resend, `EMAIL_FROM`). Com o hook ligado, o Supabase **não usa mais o SMTP nem os templates**
do Dashboard.

- Resposta: `200 {}` quando enviou. Erro → `{ error: { http_code, message } }` (401 assinatura, 400 payload,
  500 sem `SEND_EMAIL_HOOK_SECRET` ou falha no Resend) — o Supabase devolve a falha a quem pediu, que pode
  tentar de novo (melhor que "enviar" nada).
- Rota fora da proteção do `proxy` (não é `/painel` nem `/administrator`).

### 98.2 Assinatura — `src/lib/supabase/email-hook.ts` (`server-only`)

Standard Webhooks sem dependência: headers `webhook-id`, `webhook-timestamp`, `webhook-signature`
(`v1,<base64>`, várias separadas por espaço); HMAC-SHA256 de `<id>.<timestamp>.<corpo cru>` com o segredo
(`v1,whsec_<base64>` → base64 decodificado); `timingSafeEqual`; tolerância de 5 min. Tipos
`AcaoEmailAuth` (14 ações do Supabase) e `PayloadEmailHook`. Conferido contra a lib `standardwebhooks@1.0.0`
(válida, várias assinaturas, corpo alterado, segredo errado, timestamp velho, sem headers).

### 98.3 Conteúdo — `src/lib/emails/conta.ts` (`server-only`)

`enviosDoHook(payload) → { para, assunto, html }[]`. Grupos de texto (`EmailConta.*` em `messages/*/auth.json`):

| Ação | Grupo | Botão / link |
|---|---|---|
| `signup` | `cadastro` | "Confirmar meu e-mail" → `/auth/v1/verify?token=<token_hash>&type=signup&redirect_to=<emailRedirectTo>` |
| `recovery` | `senha` | "Redefinir minha senha" → `<redirect_to>?token_hash=…&type=recovery&next=/redefinir-senha` (só se `redirect_to` terminar em `/auth/confirm`; senão `<site_url>/auth/confirm`) |
| `magiclink`, `email` | `acesso` | "Entrar no Boatzy" → verify |
| `invite` | `convite` | "Aceitar convite" → verify |
| `email_change` | `trocaEmail` | verify; troca segura = 2 e-mails (`token_hash_new` → e-mail **atual**, `token_hash` → **novo** — nomes invertidos, doc do Supabase) |
| `reauthentication` | `codigo` | sem link; bloco "Código" com `token` |
| `*_notification` | `seguranca` | sem link; frase por evento (`seguranca.eventos.*`) |

Todos: título "Olá, {primeiro nome}!" (ou "Olá!"), aviso de uso único (com link), aviso "se não foi você",
link em texto para copiar e rodapé. `montarEmailHtml` ganhou `titulo?` (substitui a saudação).

**Idioma**: `redirect_to` em `/painel/` → pt-BR; senão `user_metadata.idioma` → `users.idioma` → pt-BR. O
cadastro do site grava `idioma: useLocale()` no `user_metadata` (`/entrar`); o do painel grava `'pt-BR'`
(`AcessoGestorForm`). Nome: `user_metadata.full_name`/`name` → `users.name`.

### 98.4 Logo nos e-mails

`cabecalhoEmailHtml()` (`src/lib/emails/layout.ts`): cabeçalho navy com `<img>` de
`${NEXT_PUBLIC_APP_URL}/images/logo_name.png` (versão branca, PNG 120×36 — clientes de e-mail não exibem SVG;
`alt="Boatzy"` em branco se as imagens estiverem bloqueadas). Usado por `montarEmailHtml` (todos os e-mails
transacionais) e pelo aviso de novas conversas (`src/lib/notificacoes-conversa.ts`).

### 98.5 Configuração (uma vez, no Supabase)

1. Dashboard → **Authentication → Hooks** → **Send Email** → tipo **HTTPS**, URL
   `https://boatzy.app/api/auth/email-hook` (domínio sem `www` — o `www` responde 307) → **Generate secret**.
2. Vercel → env **`SEND_EMAIL_HOOK_SECRET`** = o segredo gerado (`v1,whsec_…`) → redeploy.
3. Ativar o hook **depois** do deploy com a env (antes disso a rota recusa e os e-mails da conta param).
4. O `EMAIL_FROM` do Resend passa a ser o remetente desses e-mails (antes: SMTP do Supabase).

Para voltar ao comportamento anterior, basta desativar o hook (SMTP + templates do Dashboard voltam a valer).

### 98.6 Validação

`tsc`, `eslint`, `npm run i18n:verificar` limpos. E-mails renderizados numa rota temporária (já removida) com
dados fictícios: cadastro pt-BR e en-US, recuperação es, código pt-BR — logo, botão, link alternativo e
rodapé corretos. Rota sem segredo → 500 `Hook de e-mail não configurado.` **Não exercitado:** hook ligado no
Supabase e envio real pelo Resend.

## 97. Início do painel, menu e tutorial — foco no dono que está começando (01/11/2026)

PRD §6.8 "Início: primeiros passos e o que fazer agora". O antigo dashboard (§12 "Dashboard") foi refeito.

### 97.1 Arquivos

| Arquivo | Papel |
|---|---|
| `src/app/painel/(gestao)/page.tsx` | Server Component: carrega e monta os blocos |
| `src/app/painel/(gestao)/_components/inicio/passos.ts` | Puro: `montarPrimeirosPassos({ embarcacoes, roteiros, inscricoes })` |
| `src/app/painel/(gestao)/_components/inicio/PrimeirosPassosCard.tsx` | Client: lista de passos + ocultar (`localStorage`) |
| `src/app/painel/(gestao)/_components/inicio/BlocosInicio.tsx` | `ParaFazerAgora`, `Resumo`, `ProximosPasseios`, `Desempenho` (sem estado) |

### 97.2 Dados (`Promise.all`, `supabaseAdmin`, `owner_id = user.id`)

`embarcacao (id, nome, status, primeira_aprovacao_em, enviado_analise_em)`, `roteiro (id, nome, status, ativo,
embarcacao_id, primeira_aprovacao_em, enviado_analise_em)`, `reserva` (como antes), `anuncio_venda`, RPC
`vendas_funil`, `getResumoDocumentos`, `proximosVencimentos(6)`, `inscricoesDoGestor`, `users.name`.
`concluirReservasVencidas()` antes de tudo.

### 97.3 Primeiros passos (`montarPrimeirosPassos`)

- Embarcação acompanhada = a de maior prioridade (`ativo` > `retorno` > `em_analise` > `em_manutencao` >
  `inativo`); roteiro = o de maior prioridade dessa embarcação (senão qualquer um).
- `Passo { id, titulo, descricao, estado: 'feito'|'fazer'|'aguardando'|'depois', situacao?, alerta?, acao? }`:
  1. `embarcacao` — feito se existe; senão "Cadastrar embarcação" → `/painel/embarcacoes/novo`;
  2. `documento` — `pendenciaInscricao`; ação → `/painel/embarcacoes/[id]/editar#documentacao`;
  3. `aprovacao_embarcacao` — `ativo` feito; `retorno` → "Ajuste o cadastro da embarcação" (alerta, ação editar);
     `em_analise` → aguardando "Em análise desde …" (ou "depois" enquanto falta documento); inativa/manutenção →
     "Embarcação fora do site" + "Pedir para voltar ao site";
  4. `roteiro` — liberado com qualquer embarcação; ação → `/painel/roteiros/novo?embarcacao=[id]`;
  5. `aprovacao_roteiro` — `ativo` (visível) feito; `status='ativo'` sem a embarcação aprovada → aguardando
     "entra no site quando a embarcação for aprovada"; `retorno`/inativo como no passo 3;
  6. `perfil` (02/11/2026, §99.7) — último passo, **sempre acionável** ("Conte quem é você" → `/painel/perfil`).
     `montarPrimeirosPassos({ …, perfil: PerfilInicio })`, `PerfilInicio = { status, enviado_analise_em, noAr } | null`
     (`noAr` = há `publicado` e `status ≠ 'retirado'`): `noAr` → feito ("Perfil no ar"; alerta se `devolvido`);
     `em_analise` → aguardando; `devolvido`/`retirado` → fazer + alerta ("Ver o que ajustar"); `rascunho` → "Continuar meu perfil".
  7. `recebimento` (04/11/2026, §101.4) — **o último passo**: "Informe onde receber seus repasses" → `/painel/recebimentos`;
     `montarPrimeirosPassos({ …, temRecebimento })` (há `gestor_recebimento` ativo) → feito ("Dados de recebimento informados").
     Sempre acionável, como o perfil. `completo` agora exige também `temRecebimento`: quem já havia concluído os passos volta a
     ver o cartão até informar onde receber (intencional).
- `noSite` = alguma embarcação **e** algum roteiro com `primeira_aprovacao_em` (o dono já opera: libera os blocos de
  negócio do Início e volta a listar embarcação/roteiro nas pendências). `completo` = `noSite` **e** passo `perfil`
  feito **e** `temRecebimento` → só então o cartão some (estável: pausar tudo depois não o traz de volta). `embarcacaoId`/`roteiroId` voltam
  para não repetir esses itens nas pendências **enquanto `!noSite`**. Perfil `devolvido`/`retirado` fora do cartão
  (ex.: aprovado antes e devolvido numa edição) vira item "Meu perfil" em **Para fazer agora**.
- `PrimeirosPassosCard`: barra de progresso (`concluidos`/7; título "Falta pouco: apresente-se e informe onde receber" quando `noSite`), linha da regra de aprovação, o primeiro `fazer` é o
  "Próximo passo" (caixa destacada + botão principal; laranja se `alerta`); os demais `fazer` têm botão
  secundário. Ocultar: `localStorage['boatzy:inicio:primeiros-passos-oculto']`, lido com `useSyncExternalStore`
  (evento `boatzy:primeiros-passos`), vira uma barra com "Mostrar".

### 97.4 Demais blocos

- `ParaFazerAgora({ tarefas, aguardando })` — `Tarefa { id, icone, titulo, detalhe?, tom, itens[{ titulo, sub?,
  href, acao }], mais? }`. Montadas na página, nesta ordem: pedidos pendentes (mais antigos primeiro, 3 itens +
  "Ver todos"), devolvidos (embarcação/roteiro fora dos passos + anúncios), embarcações sem inscrição
  (`nao_enviado`, não inativas, fora dos passos), documentos vencidos ou vencendo em ≤ `DIAS_FAIXA_TOPO` dias
  (exclui a inscrição da embarcação dos passos). `aguardando`: em análise (fora dos passos) e
  `aguardando_pagamento`. Renderizado se há tarefa/aguardando ou se a parte de negócio aparece ("Tudo em dia").
- Parte de negócio só com `completo || reservas.length > 0`: `Resumo` (cartões Reservas — confirmadas a partir de
  hoje + pedidos; No site — `roteiro.ativo` + embarcações `ativo`; Documentos — vencidos > vencendo > sem TIE >
  "Em dia"; Clientes; Venda de barcos só com anúncio), `ProximosPasseios` (5 confirmadas `data_reserva >=
  hojeISO()`, "Hoje"/"Amanhã"/dia da semana via `diasParaVencer`) e `Desempenho` (6 meses + mais procurado; só
  com reservas). Removidos: tabela "Últimas solicitações", cartão "Destaque", as 4 faixas e o quadro Documentação.
- `AlertaDocumentos` (faixa do topo) não aparece em `/painel`.

### 97.5 Menu, topo e tutorial

- `Sidebar`: `GRUPOS_MENU` — sem título (Início `House`, Reservas, Clientes), "Seus cadastros"
  (`data-tour="nav-grupo-cadastros"`: Embarcações, Documentos, Roteiros e preços), "Mais ferramentas"
  (`nav-grupo-ferramentas`: Catálogo de extras, Equipe, Receitas, Venda de embarcações). "Painel do proprietário",
  **Ajuda** → `/help` (nova aba; `/painel/suporte` não existia), **Sair**. `data-tour` dos itens mantidos.
- `Header`: `title` opcional; sem ele, `tituloDaSecao(pathname)` (Início, Reservas…; padrão "Painel do proprietário").
- `TutorialPainel`: `STORAGE_KEY = 'boatzy:tutorial-painel:v2'`; 9 passos — boas-vindas (sem alvo), `nav-dashboard`,
  `nav-agendamentos`, `nav-clientes`, `nav-embarcacoes`, `nav-documentos`, `nav-roteiros`, `nav-grupo-ferramentas`,
  `btn-tutorial` (ação "Ver os primeiros passos" → `/painel`). Contador "X de 9" (sem "Passo", para não confundir
  com os Primeiros passos). `ALVOS_DO_MENU` já cobre `nav-grupo-*` (abre a gaveta no celular).

### 97.6 Validação

`tsc`/`eslint` limpos. Página temporária (já removida) com dados fictícios, navegador headless: Início em 6
estados (sem embarcação, sem documento, em análise, devolvida, roteiro em análise, operando) — passos, próximo
passo e ações corretos; menu agrupado, tutorial de ponta a ponta (9 passos) no computador e no celular (gaveta
abre no passo do menu); 390 px sem estouro; `PainelDecisaoAdmin` sem documento (Aprovar desabilitado, recado
sugerido) e com documento (exige "Conferi"); faixa da edição com documento faltando. Consultas novas executadas
no banco (somente leitura). **Não exercitado:** Início logado com dados reais, aprovação real pelo admin.

## 98. Assistente de descrição — embarcação e passeio (01/11/2026)

PRD §6.8 "Escrever com ajuda". Botão abaixo do campo Descrição de `NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`
(também no admin), `NovoRoteiroForm` e `EditarRoteiroForm`; o texto só é aplicado com aprovação.

> **02/11/2026 — terceiro alvo, `operador`** (apresentação do perfil do operador, §99.5): `AlvoDescricao =
> 'embarcacao' | 'roteiro' | 'operador'`; `PedidoDescricao.voz?: 'primeira' | 'empresa'`; `TEXTO_MAXIMO` por alvo (operador 1.200).

### 98.1 Arquivos

| Arquivo | Papel |
|---|---|
| `src/lib/descricao/assistente.ts` | Neutro: `AlvoDescricao`, `FatoDescricao`, `PedidoDescricao`, `RespostaDescricao`, `LIMITES_DESCRICAO`, `DESTAQUES[alvo]`, `IDEIAS[alvo]`, `podeGerar`, `rascunhoSimples` |
| `src/lib/descricao/gerar.ts` | Server-only: prompt por alvo + chamada à OpenAI (`gerarDescricao(pedido, fatos)`) |
| `src/app/api/painel/descricao/route.ts` | `POST`: auth gestor/admin, validação, limite, fatos da embarcação do roteiro, `maxDuration = 60` |
| `src/components/painel/descricao/useDitado.ts` | Ditado (Web Speech API, `pt-BR`) |
| `src/components/painel/descricao/AssistenteDescricao.tsx` | Botão + diálogo (gaveta no celular) em 2 etapas |
| `src/app/painel/(gestao)/embarcacoes/_components/descricaoEmbarcacao.ts` | `fatosEmbarcacao(...)`, `avisoDescricaoEmbarcacao` |
| `src/app/painel/(gestao)/roteiros/_components/descricaoRoteiro.ts` | `fatosRoteiro(...)`, `avisoDescricaoRoteiro` |

Dependência: `openai` (^7.47.0) — substituiu `@anthropic-ai/sdk` em 01/11/2026. Variáveis (em `.env.example`):
`OPENAI_API_KEY` (obrigatória para a IA) e `OPENAI_MODEL_DESCRICAO` (opcional, padrão `gpt-6-luna`).

### 98.2 Contrato

```ts
type FatoDescricao = { rotulo: string; valor: string };
type PedidoDescricao = {
  alvo: 'embarcacao' | 'roteiro'; fatos: FatoDescricao[]; relato: string; destaques: string[];
  textoAtual: string; embarcacaoId?: string | null; versaoAnterior?: string | null;
  pesquisar?: boolean; // só roteiro — busca na web sobre os lugares do itinerário
};
type FonteDescricao = { titulo: string; url: string };
type RespostaDescricao =
  | { ok: true; texto: string; sugestoes: string[]; fontes: FonteDescricao[] }
  | { ok: false; error: string; semIa?: boolean };
// POST /api/painel/descricao — corpo PedidoDescricao → RespostaDescricao
// 200 ok · 400 inválido/vazio · 401 sem sessão · 403 sem papel · 429 limite · 502 erro da IA · 503 semIa
```

- Validação no servidor: até 30 fatos (rótulo ≤ 60, valor ≤ 400), 20 destaques (≤ 80), relato/texto atual ≤ 4000;
  exige relato ≥ 10 caracteres, um destaque ou texto atual (`podeGerar`).
- Limite: 15 pedidos por usuário a cada 10 min (`Map` em memória da instância — freio de custo, não garantia global).
- Roteiro com `embarcacaoId`: o servidor troca o fato "Embarcação" por um resumo (nome, tipo, comprimento,
  capacidade) e acrescenta "A bordo da embarcação" (comodidades) — do próprio gestor; admin, qualquer uma.

### 98.3 Geração (`gerarDescricao`) — OpenAI, API Responses (desde 01/11/2026)

- `new OpenAI().responses.create({ model: OPENAI_MODEL_DESCRICAO || 'gpt-6-luna', instructions: SISTEMA[alvo], input,
  reasoning: { effort: 'low' }, max_output_tokens: 6000, text: { format: { type: 'json_schema', name: 'descricao',
  strict: true, schema: { texto, sugestoes } } }, store: false })`. `store: false`: o conteúdo não fica guardado na
  OpenAI.
- Roteiro com `pesquisar`: `tools: [{ type: 'web_search', search_context_size: 'low', user_location: { type:
  'approximate', country: 'BR', timezone: 'America/Sao_Paulo', city/region da "Cidade de partida" } }]`,
  `max_tool_calls: 2` (cada busca custa US$ 0,01) e `include: ['web_search_call.action.sources']`. Se a API recusar
  saída estruturada junto com a busca (`BadRequestError`), repete o pedido sem `text.format` e o JSON vem pelo prompt
  (`lerJson` aceita JSON puro ou o primeiro objeto do texto).
- Fontes: citações `url_citation` das mensagens + `web_search_call.action.sources` (sem repetir, máx. 8) → mostradas
  ao dono na revisão (a OpenAI pede citações visíveis quando se exibe resultado de busca).
- `SISTEMA[alvo]`: regras de veracidade (serviço/embarcação só com o informado; sem preço, contato, links ou fontes no
  texto; corrigir ditado; tags são dado) + bloco de pesquisa (só sobre os lugares do itinerário, 1–2 informações
  confirmadas, nunca sobre o serviço) + estilo por alvo, como antes. Sugestões: até 3 perguntas.
- Pós-processamento: tira markdown e URLs, normaliza parágrafos, máx. 3000 caracteres.
- Erros (classes da SDK): `AuthenticationError`/`PermissionDeniedError`, chave ausente e demais `APIError` → `semIa`
  (o diálogo oferece o rascunho simples); `RateLimitError` → "sobrecarregado" (`insufficient_quota` = sem créditos →
  `semIa`, registrado no log); recusa (`refusal`) e `status: 'incomplete'` → erro amigável.
- Custos (tabela oficial, nov/2026): `gpt-6-luna` US$ 0,10 entrada / 0,50 saída por 1M tokens; `gpt-6.1-terra`
  US$ 1 / 5; busca na web US$ 10 por mil buscas + tokens do conteúdo pesquisado.

### 98.4 Interface (`AssistenteDescricao`)

- Props: `alvo`, `valorAtual`, `fatos` (recalculados a cada render pelo formulário), `embarcacaoId?`, `aviso?`,
  `onAplicar(texto)`. Roteiro com lugares no itinerário (`temLugaresParaPesquisar`): caixa "Pesquisar sobre os
  lugares do roteiro" (marcada por padrão); na revisão, `<details>` "Pesquisamos em N páginas" com os links. Botão "Escrever com ajuda" / "Melhorar com ajuda" + linha de apoio.
- Diálogo em portal (`z-[70]`, trava a rolagem, Esc fecha): **contar** — relato (texto com ditado; o parcial
  aparece enquanto fala, o campo fica só leitura), ideias, destaques (`aria-pressed`), fatos usados + `aviso`;
  "Gerar descrição" desabilitado sem `podeGerar` (ou texto atual). **revisar** — texto editável com contagem de
  palavras, sugestões (tocar = volta ao relato com a pergunta e foco no fim), "Outra versão" (`versaoAnterior`),
  "Usar este texto" (aplica e fecha), "Voltar". Erro `semIa` → "Montar um rascunho simples" (`rascunhoSimples`).
- `useDitado(aoReconhecer)`: `SpeechRecognition`/`webkitSpeechRecognition`, `continuous: false` +
  `interimResults` com reinício a cada pausa (evita repetição do modo contínuo no Android), limite de 3 min, erros
  `not-allowed`/`network` com orientação; `suportado` via `useSyncExternalStore` (sem suporte → dica do microfone
  do teclado).
- Formulários de roteiro: o campo Descrição foi para **depois do Itinerário** na etapa Informações (placeholder novo,
  `rows=5`, `resize-y`); embarcação: cartão próprio no fim da etapa Detalhes (§98.6). `aviso`: embarcação sem
  capacidade e sem comodidades → "preencha a capacidade e as comodidades aqui em cima"; roteiro sem itinerário →
  "preencha o itinerário".

### 98.5 Validação

`tsc`/`eslint` limpos. Rota temporária (já removida): sem credencial, `gerarDescricao` devolve `semIa` sem
exceção; `POST /api/painel/descricao` sem sessão → 401. Página temporária (já removida), navegador headless, com a
API simulada: botão de falar disponível no Chromium, "Gerar" desabilitado sem conteúdo, corpo do pedido (relato,
destaques, 6 fatos), carregando → revisão, sugestão volta ao relato, "Usar este texto" aplica e o botão vira
"Melhorar com ajuda"; celular (390 px) com 503 `semIa` → rascunho simples, "Outra versão" oculta.
Após a troca para a OpenAI: sem `OPENAI_API_KEY`, `gerarDescricao` (com pesquisa) devolve `semIa` sem exceção;
caixa de pesquisa visível e marcada, `pesquisar: true` no pedido, fontes listadas com links em nova aba (API simulada).
Com chave real (01/11/2026, `gpt-6-luna`): pedido simples, `text.format` (json_schema) e `web_search` +
`text.format` no mesmo pedido responderam `completed` (busca ~4–5 s) — a repetição sem formato fica só como proteção.
Produção: sem `OPENAI_API_KEY` no projeto da Vercel o log mostra `[descricao] falha ao chamar a OpenAI: Error: Missing
credentials…` e o diálogo oferece o rascunho simples. **Não exercitado:** ditado com microfone em aparelho real
(iPhone/Android).

### 98.6 Descrição da embarcação — depois dos Detalhes e obrigatória (01/11/2026)

- `NovaEmbarcacaoForm` e `EditarEmbarcacaoForm` (também no admin): o campo saiu de Informações e virou o cartão
  **"Descrição"** (ícone `PenLine`) no **fim da etapa Detalhes**, depois de Comodidades — no cadastro novo o assistente
  já recebe tipo, medidas, regras, equipamentos, acessórios e comodidades como fatos. Rótulo "O que o cliente vai ler
  sobre a embarcação" com `*`, `rows=5`. `ETAPAS_EMBARCACAO[detalhes].desc` = "Comodidades e descrição".
- **Obrigatória:**
  - Servidor: `criarEmbarcacao` e `atualizarEmbarcacao` recusam `descricao` vazia ("A descrição da embarcação é
    obrigatória.") e gravam `descricao.trim()` (não mais `|| null`). A coluna `embarcacao.descricao` continua
    anulável no banco (embarcações antigas sem texto seguem válidas até a próxima edição).
  - Cadastro: `handleSubmit` confere depois do nome; vazia → feedback com a dica de "Escrever com ajuda" e volta para
    `ETAPA_EMB.detalhes`.
  - Edição: `camposObrigatoriosOk()` (nome + descrição) roda em `handleSubmit` **antes** do diálogo de nova análise e
    de novo em `salvar()`.
  - Revisão (`revisaoEmbarcacao`, `form.descricao` no tipo): item **"Descrição"** entre Detalhes e Localização — vazia
    = `erro` ("A descrição é obrigatória…"), preenchida = `ok` com os primeiros 120 caracteres; "Editar" leva a
    Detalhes.



---

## 99. Perfil do Operador — foto, nome e apresentação aprovados pelo admin (02/11/2026)

PRD §6.16. O gestor se apresenta ao cliente; o conteúdo só vai ao site depois da aprovação do admin, e editar um
perfil aprovado **não** o tira do ar. Vocabulário público: **Operador**.

### 99.1 Banco — migration `20261102_operador_perfil.sql`

- **`operador_perfil`** (1 linha por gestor, `owner_id` PK → `users`): rascunho nas colunas `nome_publico` (≤ 80),
  `headline` (≤ 90), `bio` (≤ 1.200), `foto_url`, `consentimento_em`; `status` ∈ `rascunho | em_analise | aprovado |
  devolvido | retirado`; `enviado_analise_em`; **`publicado jsonb`** (`{nome_publico, headline, bio, foto_url}` — a
  única versão que o site lê); `aprovado_em/por`, `primeira_aprovacao_em`, `revisao`; `created_at/updated_at`.
  `CHECK`s: `retirado`/`aprovado` exigem `publicado`. Índice parcial da fila (`enviado_analise_em WHERE status='em_analise'`).
- **`operador_perfil_evento`** (histórico imutável — trigger bloqueia `UPDATE`): `tipo` ∈ `enviado | recolhido | aprovado |
  devolvido | retirado | restaurado`, `status_anterior/novo`, `observacao` (visível ao gestor), `observacao_interna` (só
  admin), `snapshot jsonb`, `ator_id`, `ator_papel`.
- **RLS/GRANTs:** ambas com RLS, `GRANT … TO anon, authenticated, service_role`, policy `service_role_all TO service_role`.
  `operador_perfil` tem `user_select_own`; **nenhuma policy de escrita para `authenticated`** (o gestor não se autoaprova).
  `operador_perfil_evento` não tem policy para `authenticated` (a observação interna nunca chega ao navegador).
- **Trigger `operador_perfil_1_protege`:** `status`, `publicado`, `enviado_analise_em`, `aprovado_*`, `primeira_aprovacao_em`
  e `revisao` só mudam dentro das funções (flag de transação `boatzy.operador_perfil_transicao`).
- **`salvar_operador_perfil(p_owner, p_nome, p_headline, p_bio, p_foto_url, p_consentimento, p_enviar, p_versao) → jsonb
  {status, enviado, foto_antiga, atualizado_em}`** (`SECURITY DEFINER`, só `service_role`): grava o rascunho; com
  `p_enviar` exige perfil completo (nome ≥ 2, bio ≥ 120, foto, consentimento — `perfil_incompleto`) e vai a `em_analise`
  (ou, se o conteúdo é igual ao publicado, permanece `aprovado`); sem `p_enviar` em `em_analise` com mudança, **recolhe** da
  fila (`rascunho` ou `aprovado`). `p_versao` (= `updated_at` conhecido) recusa edição concorrente (`perfil_desatualizado`).
  `foto_antiga` = arquivo do rascunho que saiu e **não** está no ar (o servidor apaga do R2).
- **`decidir_operador_perfil(p_owner, p_decisao 'aprovar'|'devolver'|'retirar'|'restaurar', p_admin_id, p_observacao,
  p_observacao_interna, p_versao) → jsonb {status, revisao, foto_antiga}`**: valida admin (`apenas_admin`), trava a linha;
  `aprovar`/`devolver` só em `em_analise`; `devolver`/`retirar` exigem observação; `retirar` exige `publicado`; `restaurar`
  só de `retirado`. `aprovar` copia o rascunho para `publicado`, incrementa `revisao` e devolve a foto antiga do ar.
- **`operador_resumos_publicos(p_owners uuid[])`** (em lote): `media` (média das avaliações **aprovadas** das reservas do
  operador — `avaliacao ⋈ reserva.owner_id`; `NULL` sem avaliações), `total_avaliacoes`, `avaliacoes_pendentes`,
  `experiencias_ativas` (`roteiro.ativo`), `embarcacoes_ativas` (`status='ativo'`) e `passeios_realizados` (reservas
  `confirmada`/`concluida` com `data_reserva` anterior a "hoje" **no fuso de Brasília**).
- `notificacao_tipo_valido` ganhou `perfil_operador_aprovado` e `perfil_operador_ajustes`.

### 99.2 Leitura no servidor — `src/lib/operador.ts` (`server-only`) e `src/lib/operador-tipos.ts` (cliente e servidor)

- `getOperadorPublico(ownerId): OperadorPublico | null` — **o único lugar** com o filtro "versão aprovada e não retirada"
  (as páginas públicas leem com `supabaseAdmin`, que ignora RLS). Seleciona só colunas seguras (nunca e-mail, telefone,
  CPF). `null` → a seção não renderiza e `/operadores/[id]` dá 404.
- `getResumosOperadores`, `getResumoOperador`, `getOperadorPerfil`, `listarEventosPerfil(ownerId, {incluirInterna})`,
  `apagarFotoPerfil` (só a pasta do próprio operador), `contarPerfisOperadorPendentes`.
- `operador-tipos.ts`: `OPERADOR_LIMITES`, `OperadorPublico`, `PerfilRascunho`, `validarPerfilParaEnvio`, `completudePerfil`,
  `contemContato` (telefone com DDD, e-mail, link, @usuário — intervalos como "2010-2020" não contam),
  `normalizarTextoPerfil`, `primeiroNome` ("BOAT RENT" → "Boat Rent"), `FOTO_EXEMPLO`, `montarOperadorPublico`,
  `STATUS_PERFIL_INFO`.

### 99.3 Painel — `/painel/perfil`

- `perfil/page.tsx` (server) + `_components/PerfilForm.tsx` (cliente, `useState` + `useTransition`, sem libs) +
  `AvisoStatusPerfil.tsx`. Menu: `Sidebar` (item MEU PERFIL, `tour: 'nav-perfil'`, pontinho `perfilPendente` vindo do
  `(gestao)/layout.tsx`), `Header` (`TITULOS`), tutorial (novo passo, chave `v2` mantida).
- `actions.ts` → `salvarPerfil({ nome, headline, bio, fotoUrl, consentimento, enviar, versao })`: autentica
  (`gestor|admin`), valida tamanhos e **contato** mesmo no rascunho, exige que `fotoUrl` esteja em `perfil/{userId}/`
  (`ehFotoDePerfilDe`), chama `salvar_operador_perfil` e, em `after()`: `apagarFotoPerfil(foto_antiga)` e, se enviou,
  `notificarAdminsPerfilEnviado`. Revalida `/painel`, `/painel/perfil` e as telas do admin.
- **Foto:** `lib/imagem-perfil.ts` + `components/painel/perfil/EnquadrarFoto.tsx` (canvas: arrastar + zoom, quadro 4:5,
  exporta 800×1000 em WebP — JPEG onde o navegador não codifica WebP — respeitando a orientação EXIF; sem dependência nova).
  Envio: `POST /api/painel/perfil/upload` (`FormData`, gestor/admin, tipo jpeg/png/webp, assinatura binária via
  `conteudoEhImagem`, ≤ 4 MB) → R2 `perfil/{userId}/{uuid}.{ext}` (`buildPerfilKey`) → `{ publicUrl, key }`.
  A foto só é vinculada ao perfil no "Salvar".

### 99.4 Início — último passo e mensagens

`passos.ts` (§97.3) ganhou o passo `perfil`; `page.tsx` carrega `operador_perfil` no `Promise.all`; `PrimeirosPassosCard`
usa `noSite`. `emails/publicacao-decisao.ts`: ao **aprovar** embarcação/roteiro, se o perfil não está no ar, acrescenta o
convite "Completar meu perfil". Mensagens por etapa em `PerfilForm.mensagem()` (sem estatísticas inventadas).

### 99.5 Assistente de IA — alvo `operador`

`lib/descricao/assistente.ts` (`DESTAQUES.operador`, `IDEIAS.operador`, `rascunhoSimples`, `TEXTO_MAXIMO`, `voz`),
`gerar.ts` (`SISTEMA.operador` com `VERACIDADE_OPERADOR`: usa **somente** o que o operador informou — nunca inventa anos,
títulos, registros ou números; 1ª pessoa do singular ou do plural; sem busca na web; `limparTexto` corta em 1.200 sem
quebrar a frase), `api/painel/descricao/route.ts` (aceita `alvo:'operador'`; os **fatos** vêm do servidor —
`lib/descricao/fatos-operador.ts`: "Membro do Boatzy desde", "Atua em", "Embarcações" —, só o `Nome` vem do formulário) e
`AssistenteDescricao.tsx` (`TEXTOS.operador`, seletor "Como pessoa / Como empresa").

### 99.6 Admin — `/administrator/operadores`

- `AdminSidebar`: item OPERADORES + `FilaAnalise` `'operador_perfil'` (badge, `contarPerfisOperadorPendentes`); dashboard:
  "Perfis de operador" em `filaAnalise`.
- `operadores/page.tsx` (server, sem estado no navegador): gestores (`user_roles`) ⟕ `operador_perfil` ⟕
  `operador_resumos_publicos`; abas `?st=` (`em_analise` por padrão se houver fila), busca `?q=` (formulário GET, sem
  acento), `?per=`/`?page=`; filtragem em memória (poucos gestores no MVP).
- `operadores/[id]/page.tsx`: prévia fiel (`OperadorSecao`) com abas `?ver=enviada|no-ar`, "O que mudou", dados da conta,
  média/total e avaliações a moderar, `PainelDecisaoPerfil`, `TimelinePerfil` (com observação interna).
- `actions.ts` → `decidirPerfilOperador({ ownerId, decisao, observacao, observacaoInterna, versao })`: `requireAdmin`,
  RPC `decidir_operador_perfil`, `after()`: `apagarFotoPerfil` e `notificarGestorDecisaoPerfil` (e-mail + aviso no sino,
  chave idempotente `gestor:perfil:{owner}:{revisao}:{decisao}`); a observação interna **nunca** vai ao gestor.
- `components/administrator/PerfilOperadorAdmin.tsx`: cartão com a situação do perfil na revisão de embarcação e de roteiro.

### 99.7 Site

- `components/operador/OperadorSecao.tsx` (cliente, **sem imports de servidor** — as views de detalhe são compartilhadas
  com a prévia do painel): cartão `rounded-3xl bg-areia`, ondas SVG, retrato 4:5 com moldura turquesa deslocada e selo
  "Membro desde", eyebrow + título com o primeiro nome em gradiente marinho→turquesa, apresentação com "Ler mais"
  (`aria-expanded`; recolhida em texto corrido), faixa de números (⭐ média ou "Novo" · experiências · passeios — itens
  zerados somem), ações (`acao` + "Ver perfil completo"). `acao` fica isolada num wrapper (`display: contents`) porque vem de
  Server Component. Tipografia Inter (a fonte da marca) e tokens `marinho`/`turquesa`/`areia`/`destaque`.
- `OperadorSecaoSite.tsx` (server): `ehDono` → "Editar meu perfil"; senão `OperadorChatBotao` — roteiro: `ChatDonoDialog` em
  modal (`AlvoChatDono {tipo:'roteiro'}`; sem sessão → `/roteiros/[id]/chat`); embarcação: link `/embarcacoes/[id]/chat`.
- Páginas: `roteiros/[id]/page.tsx` (`getOperadorPublico(owner_id)` no `Promise.all`; `RoteiroDetalheView` ganhou o slot
  `operadorSecao`, depois do grid e dentro dos providers → última seção, também no celular) e
  `embarcacoes/[id]/roteiros/page.tsx` (`EmbarcacaoDetalheView`, slot `operadorSecao` depois do chat). A prévia do painel não passa o slot.
- **`/operadores/[id]`:** `page.tsx` (`generateMetadata` com título e `openGraph.images` = foto; `notFound()` sem perfil
  aprovado) + `_components/OperadorHero.tsx`; experiências (`RoteiroCard`), embarcações (`EmbarcacaoCard`), avaliações
  (`AvaliacoesSection` ganhou `resumo?: {media, total}` para o cabeçalho refletir **todas** as avaliações; lista = 12 mais
  recentes, via `avaliacao ⋈ reserva.owner_id`).
- i18n: `messages/{pt-BR,en-US,es}/operador.json` (namespace `Operador`, `Operador.pagina`; `titulo` usa o tag
  `<destaque>`); `eslint.config.mjs` inclui `src/components/operador/**` e `src/app/operadores/**` em `jsx-no-literals`.

### 99.8 Validação (02/11/2026)

- **SQL** (Postgres 18 local, tabelas-stub + a migration): rascunho/enviar/aprovar/devolver/retirar/restaurar; versão no ar
  preservada ao editar; recolher da fila; `foto_antiga` nos três casos; trigger de proteção; `CHECK` de tamanho; RLS (gestor lê
  o próprio perfil, `UPDATE` não afeta linhas, funções negadas a `authenticated`, eventos invisíveis); resumo (média só de
  aprovadas = 4,50 com 5 e 4; pendente fora; experiências, embarcações e passeios; operador sem dados → `NULL`).
- **Navegador:** seção e hero renderizados em 1280 px e 390 px (sem rolagem horizontal, sem erros de console; corrigidos
  moldura esticada, `…` solto na bio recolhida e aviso de `key`).
- `tsc --noEmit`, `npm run lint` e `npm run i18n:verificar` limpos.
- **Não exercitado (precisa do banco com a migration aplicada):** fluxo completo painel → admin → site com dados reais,
  upload real ao R2, geração real com `OPENAI_API_KEY`, e-mails (Resend) e aviso no sino.
- **Pendência para entrar no ar:** aplicar `20261102_operador_perfil.sql`.

---

## 100. Pagador estrangeiro (sem CPF) — 03/11/2026

Turista sem CPF paga com **cartão de crédito/débito internacional**. **PIX não está disponível** sem CPF/CNPJ (o Asaas recusa a cobrança PIX de customer sem documento).

### 100.1 O que o Asaas aceita (validado no sandbox em 03/11/2026)
- `POST /customers` com `foreignCustomer: true` e **sem** `cpfCnpj` → 200. Exige a conta liberada para "Pagadores estrangeiros" (sandbox: Configurações; produção: pedido ao Asaas, até 4 dias úteis; sem a liberação a API devolve 400).
- Passaporte/DNI em `cpfCnpj` → 400 "O CPF/CNPJ informado é inválido." O Asaas não tem campo para documento estrangeiro: o documento fica só no Boatzy.
- Cobrança `CREDIT_CARD` (à vista e parcelada) → 200. `PIX` e `UNDEFINED` → 400 "é necessário preencher o CPF ou CNPJ do cliente".

### 100.2 Banco — migration `20261103_pagador_estrangeiro.sql`
- `users.documento_estrangeiro` (A–Z/0–9, 4–20, normalizado) e `users.pais_documento` (ISO alfa-2), com `CHECK` coerente.
- `pagamento_tomador.pais` (ISO alfa-2). Quando preenchido, o próprio cliente pagou como estrangeiro (`tipo = 'proprio'`) e `documento` guarda o documento estrangeiro (a constraint `pagamento_tomador_documento_valido` aceita alfanumérico só nesse caso). `telefone` fica `NULL`.
- Sem tabela nova (nenhum GRANT adicional).

### 100.3 Código
- `src/lib/pagamentos/estrangeiro.ts` (puro): lista de países (AR/UY/CL no topo, nomes via `Intl.DisplayNames` no idioma da tela), `normalizarDocumentoEstrangeiro` (tira espaços/pontos/hífens, maiúsculas), `validarDocumentoEstrangeiro` (país da lista + 4–20 alfanuméricos; sem dígito verificador, varia por país), `estrangeiroInicial` (checkout abre marcado se já há documento salvo ou se o idioma não é pt-BR), mascaramento e rótulo para painéis.
- `src/lib/asaas/clientes.ts` → `garantirClienteAsaasEstrangeiro`: customer `foreignCustomer: true`, sem `cpfCnpj`, `externalReference = "<userId>:estrangeiro"` (separado do customer com CPF de `cliente_asaas`).
- `src/lib/pagamentos/checkout.ts` → `iniciarPagamento({ …, estrangeiro?: { pais, documento } })`: revalida no servidor; **rejeita `pix`** (`erros.pixEstrangeiro`); ignora `estrangeiro` se o pagamento sai em nome de terceiro (CPF/CNPJ dele); grava `users.documento_estrangeiro/pais_documento`; snapshot em `pagamento_tomador` com `pais`; 400 do Asaas (conta sem liberação) → `erros.estrangeiroIndisponivel` + log. `mesmoTomador(gravado, desejado, estrangeiro)` não reaproveita cobrança entre CPF ↔ estrangeiro nem com outro documento.
- `pagarPedido` (`actions-cliente.ts`) repassa `estrangeiro`.
- `CheckoutPagamento`: com CPF faltando no cadastro (`precisaCpf`), aparece "Sou estrangeiro e não tenho CPF"; marcado, troca o campo CPF por **País do documento** + **Documento de identidade** (qualquer documento oficial com foto) e esconde o PIX. Props novas: `estrangeiroInicial`. As duas páginas (`/reservas/[id]/pagar`, `/cobrancas/[id]`) passam o valor inicial.
- Cadastro `/entrar`: "Não tenho CPF (sou estrangeiro)" oculta o CPF; o metadata do signup vai sem `cpf` e o documento é pedido no pagamento.
- Telas: admin (pedido, reserva) e painel do gestor (agendamento) mostram o documento estrangeiro com o país quando não há CPF; "Minhas reservas" (comprovante) mostra o documento mascarado.
- i18n: `Pagamento.estrangeiro.*`, `Pagamento.erros.{paisInvalido,documentoEstrangeiroInvalido,pixEstrangeiro,estrangeiroIndisponivel}` e `Auth.semCpf` em pt-BR, en-US e es.

### 100.4 Pendências
- Aplicar `20261103_pagador_estrangeiro.sql` e ter "pagadores estrangeiros" liberado no Asaas de **produção**.
- Não coberto: edição do documento estrangeiro em "Minha conta"; listas/CSV do admin (`cpf_cnpj`) e busca por documento estrangeiro; taxa e chargeback de cartão internacional (confirmar com o Asaas).

---

## 101. Repasses ao gestor, ledger contábil e dados de recebimento — Fase 3 manual (04/11/2026)

O Boatzy recebe 100% do valor no Asaas (sem split) e **repassa ao gestor o valor dos itens** (`pedido.valor_itens`) depois do
passeio. O admin **paga fora** (Pix/TED) e **registra** na plataforma; tudo vira partida dobrada para balancete e exportação
ao contador. Decisões: elegibilidade automática (sem confirmação de realização pelo gestor — D6 vira evolução); repasse **por
lote** do gestor; tarifa do Asaas absorvida pelo Boatzy e cupom abatido só da comissão (D7).

### 101.1 Banco — migration `20261104_repasses.sql`
Todas com RLS + GRANTs; escrita só por `supabaseAdmin`/funções `SECURITY DEFINER` (execução só `service_role`).
- `gestor_recebimento` — `owner_id`, `tipo` (`pix`|`conta`), `pix_tipo_chave`/`pix_chave`, `banco_codigo`/`banco_nome`/`agencia`/`conta`/`conta_digito`/`tipo_conta`, `titular_nome`, `titular_documento` (11/14 dígitos), `ativo`. Índice único parcial: **1 ativo por gestor**; troca = nova linha e a anterior vira histórico. RLS: o gestor lê o próprio.
- `repasse` (lote) — `numero` (identity, desde 1001), `gestor_id`, `valor_total`, `status` (`pago`|`cancelado`), `metodo` (`pix`|`ted`|`doc`|`outro`), `pago_em`, `pago_por`, `referencia` (E2E/ID), `observacao`, `destino_snapshot jsonb` (destino + nome/documento do gestor **congelados**), `comprovante_key`/`comprovante_nome`, `cancelado_*`. RLS: o gestor lê os próprios.
- `repasse_item` — `repasse_id`, `pedido_id`, `valor` (snapshot), `cancelado`. **Índice único parcial `(pedido_id) WHERE NOT cancelado`**: um pedido não entra em dois repasses vigentes.
- `conta_contabil` (plano de contas, seed — **validar com o contador**; `codigo_contabilidade` mapeia ao plano do escritório): `1.1.01` Saldo na conta Asaas · `1.1.02` Banco (repasses) · `2.1.01` Obrigações com gestores · `3.1.01` Tarifas do Asaas · `3.1.02` Descontos e cupons · `4.1.01` Receita de comissão.
- `lancamento_lote` (cabeçalho, `origem_ref` UNIQUE = idempotência; `tipo` recebimento|repasse|estorno|ajuste; `data_competencia`, `data_caixa`; `pedido_id`/`pagamento_id`/`repasse_id`/`gestor_id`; `estorno_de`) e `lancamento_financeiro` (partidas: `conta_codigo`, `natureza` D|C, `valor > 0`). **Append-only** (trigger recusa UPDATE/DELETE/TRUNCATE) e **todo lote fecha em zero** (constraint trigger deferida). Só `service_role`.
- `notificacao_tipo_valido` ganhou `repasse_realizado`.

**View `pedido_repasse_situacao`** (`security_invoker`, só `service_role`) — a única regra de elegibilidade, usada por admin e painel. `situacao`: `repassado` (há `repasse_item` vigente) › `reembolsado` › `retido` (pedido ≠ `pago` ou reserva cancelada/recusada/expirada) › `aguardando_recebimento` (pagamento não liquidado; parcelado só liquida com **todas** as parcelas `recebido`) › `aguardando_passeio` (agora < 00:00 de Brasília do dia seguinte ao fim do passeio) › `aguardando_prazo` (+ `financeiro_config.horas_repasse_apos_passeio`) › `a_repassar`. Fim do passeio = `coalesce(data_fim_reserva, data_reserva)` (na avulsa, a reserva de origem); **não depende** de `reserva.status = 'concluida'` (transição lazy que ignora `data_fim_reserva`). Também expõe `liberado_em`, valores e `repasse_*`.

**Funções SQL**
- `lancar_recebimento_pagamento(pagamento)` — pagamento `recebido` (e liquidado, com `valor_liquido`) e pedido pago → lote `pagamento:<id>:recebimento`: **D** `1.1.01` líquido · **D** `3.1.01` tarifa · **D** `3.1.02` desconto → **C** `2.1.01` valor_itens · **C** `4.1.01` comissão (Σ D = bruto + desconto = Σ C). Competência = fim do passeio; caixa = dia do recebimento (BRT). Idempotente; devolve NULL "ainda não é hora". Chamada pelo webhook (`aplicarCobranca` → `lancarRecebimento`, falha só logada).
- `registrar_repasse(...)` — atômico: valida admin, meio, data não futura, gestor **com destino ativo** (`gestor_sem_recebimento`), trava os pedidos e exige `situacao = 'a_repassar'` de todos (`pedido_nao_liberado`); grava repasse (com snapshot), itens e o lote **D** `2.1.01` / **C** `1.1.02`.
- `cancelar_repasse(repasse, admin, motivo≥5)` — marca cancelado, libera os itens e lança o inverso (`repasse:<id>:cancelamento`).
- `salvar_gestor_recebimento(owner, jsonb)` — troca atômica do destino (advisory lock).
- `balancete(de, ate, base)` e `demonstrativo_gestores(de, ate, base)` — base `competencia` (padrão) ou `caixa`.
- Backfill na própria migration: pagamentos já `recebido` ganham lançamento.

### 101.2 Código compartilhado
- `src/lib/recebimento-tipos.ts` (puro): `validarRecebimento` (CPF/CNPJ/e-mail/celular `+55…`/chave aleatória; banco COMPE 3 dígitos, agência/conta numéricas, titular CPF/CNPJ válido), `BANCOS`, `resumoDestino(d, ocultar)`, `formatarChavePix`.
- `src/lib/repasses/rotulos.ts` (`SITUACAO_ADMIN`, `SITUACAO_GESTOR`, `METODO_REPASSE`, `ACAO_REPASSE`), `comprovante-server.ts` (upload), `envio.ts` (cliente), `src/lib/emails/repasse.ts` (avisos).
- **Comprovante**: bucket R2 **privado** de documentos (mesmo fluxo preparar → PUT assinado → confirmar de §95.2; `conteudoValido` e `putNoStorage`/`chamarRota` foram exportados para reuso). Key `repasses/{gestorId}/{repasseId}/{8}-{nome}`; o `repasseId` é gerado no navegador, então o arquivo sobe antes do registro (e é apagado se o registro falhar). Envio: `POST /api/administrator/repasses/upload` (só admin). Leitura: `GET /api/painel/repasses/[id]/comprovante` (dono do repasse ou admin → redirect para URL assinada de 5 min).

### 101.3 Admin — Financeiro (`/administrator/financeiro/*`)
Abas novas **Repasses** e **Relatórios**; `/administrator/financeiro` agora abre em Repasses. `requireAdmin()` por `actions.ts`, `registrarAuditoria` em toda ação (`repasse.registrar`, `repasse.cancelar`, `repasse.comprovante`).
- `/repasses` — indicadores (a repassar agora, aguardando, retido, repassado no mês); abas **A repassar** (por gestor, com checkbox por pedido, destino exibido, alertas "sem destino" e "titular com CPF/CNPJ diferente do cadastro", botão **Registrar repasse** bloqueado sem destino) · **Aguardando** · **Retidos** · **Repassados** (filtros gestor/período/meio/sem comprovante, paginação, export Excel/CSV). Modal de registro: meio, data/hora (Brasília, `-03:00`), referência, observação, comprovante opcional.
- `/repasses/[id]` — pagamento, destino congelado, pedidos incluídos, lançamento contábil, auditoria; ações **anexar/trocar comprovante** e **cancelar** (motivo obrigatório).
- Pedido (`/administrator/pedidos/[id]`): o "Resumo financeiro" mostra a situação do repasse, previsão, link do lote, destino do gestor e aviso de recebimento sem lançamento.
- `/relatorios` — **Demonstrativo** por gestor (bruto, tarifa, descontos, comissão, devido, repassado; saldo acumulado a repassar), **Balancete** (confere débitos = créditos), **Razão** (filtro de conta/gestor, paginado) e **Conciliação** (pagamentos recebidos sem lançamento, líquido × ledger, obrigações × pedidos a repassar, partidas fechando, repasses sem comprovante, repasses a recuperar após reembolso/disputa). Exportações (Excel/CSV, `;` e BOM): razão, balancete, demonstrativo, **detalhe por pedido** e repasses do período — com CPF/CNPJ e código na contabilidade.

### 101.4 Painel do gestor
- `/painel/recebimentos` — Pix (tipo + chave) **ou** conta bancária; titular + CPF/CNPJ (aviso se diferente do cadastro). Cada mudança envia e-mail ao admin (chave mascarada). Item **RECEBIMENTOS** no menu (pontinho âmbar enquanto falta) e último passo do Início (§97.3).
- `/painel/receitas`: faixa **Aguardando liberação / Liberado / Já repassado** + banner quando há valor a receber sem destino. `/painel/receitas/repasses` (abas Todos, Aguardando, Liberados, Pagos; só o valor dos itens — nunca tarifa/comissão) e `/painel/receitas/repasses/[id]` (data, meio, destino mascarado, referência, pedidos, **comprovante**). Repasse cancelado some da vista do gestor (o pedido volta a "liberado").
- Aviso ao registrar: e-mail + sino (`repasse_realizado`).

### 101.5 Validação (04/11/2026)
`tsc`, `eslint` e `next build` limpos. A migration foi exercitada num Postgres em WASM (PGlite) com esquema mínimo: elegibilidade (a repassar / aguardando passeio / prazo / recebimento), lançamento idempotente e balanceado, imutabilidade, bloqueio sem destino, pedido não liberado, data futura, duplicidade, cancelamento (inverso) e re-repasse, troca de destino, balancete e demonstrativo.

### 101.6 Pendências
- **Aplicar `20261104_repasses.sql` no Supabase** (inclui backfill) e conferir se o CORS do bucket privado de documentos aceita o PUT do `/administrator`.
- Plano de contas e regime (competência × caixa, D2) a validar com o contador; cartão só reconhece/repassa quando liquida (D+32; parcelado, todas as parcelas).
- Fora do escopo: transferência automática via API do Asaas e validação de saque (D1/D4); confirmação de realização pelo gestor (D6); estorno contábil de reembolsos (**feito para o reembolso de cancelamento — §129**; estorno manual fora desse fluxo a conciliação sinaliza); verificação/carência na troca de chave Pix; status do repasse no detalhe do agendamento do gestor.



## 102. Home — vitrine de passeios no hero (`HeroVitrine`) (03/11/2026)

### 102.1 Seleção do hero — `src/app/page.tsx`
- `searchParams.hero` ∈ `'busca' | 'mar' | 'areia'`; inválido/ausente → `HERO_PADRAO` (`'mar'`).
- `'busca'` → `HeroSection` (busca completa, inalterado; carrega `getTiposEmbarcacaoComRoteiro` e `getFiltrosVenda` só nesse modo).
- `'mar' | 'areia'` → `HeroVitrineServidor`: `getRoteirosRecentes(LIMITE_VITRINE = 24)` + `getFavoritosRoteiroSet` do usuário logado → `<HeroVitrine variante roteiros>`. Sem roteiro ativo → cai para `HeroSection`.
- `FeaturedChartersSection` ("Novos Roteiros") só é renderizada com `modo === 'busca'`; na vitrine, a ordem fica: hero → `TopRatedSection` ("Novas Embarcações") → `AvaliacoesHomeSection` → `BenefitsSection` → `MomentsSection`.

### 102.1.1 CTA ao proprietário — `TopRatedSection.tsx`
- Dois `<Link href="/painel/login">` com o texto `Home.novasEmbarcacoes.ctaProprietario` (pt-BR, en-US, es), ícone `Anchor`:
  - `md:hidden`: faixa `-mx-4 mt-8` em gradiente `marinho → marinho-escuro`, ícone e seta em `destaque`; a seção passa a `pt-8 md:pb-16` (no celular a faixa encosta na seção seguinte).
  - `hidden md:flex`: pílula `bg-destaque text-marinho` centralizada (`mt-10`), sombra `shadow-destaque/30`, ícone em círculo `bg-marinho`; hover `-translate-y-0.5` e seta `translate-x-1`.
- Vale para todos os modos do hero.

### 102.2 Componentes — `src/components/home/vitrine/`
| arquivo | papel |
|---|---|
| `HeroVitrine.tsx` (client) | Props `{ roteiros: FeaturedRoteiroItem[]; variante: 'mar' \| 'areia' }`. Vídeo de fundo sorteado no cliente (mesma lista do `HeroSection`), `h1` só com `Hero.sobretitulo` (`text-sm sm:text-base md:text-lg font-semibold uppercase text-turquesa`; desde 04/11/2026 sem `Hero.titulo` nem subtítulo), linha de contagem (`text-lg md:text-2xl font-bold`) / cidades (separador "·" só a partir do `sm`), `BuscaDiscreta`, carrossel `snap-x` (86% / 48% / 3 por linha no `lg`: `calc((100%-2rem)/3)`) e setas no `lg`. `mar` usa `CartaoVitrine`; `areia` usa `RoteiroCard`. Mantém `id="hero-section"`. |
| `CartaoVitrine.tsx` (client) | Card imersivo (`h-[25rem] md:h-[28rem]`, nome `text-xl`, `sizes` 86vw/48vw/33vw): imagem principal, selo nota (`★ média (total)`) ou "Novo", cidade/UF, nome, tipo · pessoas · duração, preço (`precoExibicaoRoteiro` + `useFormatos`). Link `hrefRoteiro(id)`. |
| `BuscaDiscreta.tsx` (client) | `<input type="search">` em pílula (`role="search"`), `tom: 'escuro' \| 'claro'`; botão limpar (`Comum.limpar`). |
| `filtrar.ts` | `normalizar` (NFD sem acento, minúsculo), `filtrarRoteiros(roteiros, termo, traduzirTipo)` (todas as palavras precisam aparecer em nome, descrição, cidade, UF, tipo pt-BR ou traduzido), `cidadesDeSaida`. |

- Filtro 100% no cliente (sem rota/RPC nova). Termo sem resultado → exibe a lista inteira + aviso `Hero.vitrine.semResultadoTitulo/Texto`. Ao digitar, o carrossel volta ao início.
- Cidades na linha de contexto só quando são ≤ 3.
- GA4: `rastrear('busca_vitrine_home', { termo, resultados, variante })`, debounce 1,2 s, termo ≥ 3 caracteres.

### 102.3 Animação — `globals.css`
- `.vitrine-surge` (keyframes `vitrine-surge`: `opacity 0`, `translateY(14px) scale(.985)`, `blur(3px)` → normal; 0,8 s `cubic-bezier(.22,1,.36,1)`, `both`). Cascata por `style.animationDelay` (título 0/80/160 ms; barra 240 ms; cards 320 ms + 90 ms × índice). `key` dos cards = `id` (cards que permanecem no filtro não reanimam). `prefers-reduced-motion` desliga.
- **Cards** (desde 03/11/2026) usam entrada própria, mais rápida e em camadas, sincronizada pela variável `--atraso` no wrapper (`280 ms + 70 ms × índice`):
  `.vitrine-card` (sobe 18 px e cresce de 96%, 0,55 s, `cubic-bezier(.16,1,.3,1)`) → `.vitrine-card-foto` (wrapper da imagem: zoom 112% → 100%, 1 s — no wrapper para não travar o zoom do hover) → `.vitrine-card-brilho` (faixa diagonal branca 16% atravessa uma vez, +150 ms) → `.vitrine-card-texto` (bloco inferior sobe 6 px, +200 ms). Na variante `areia` (`RoteiroCard`) só a camada do wrapper se aplica. `prefers-reduced-motion` desliga todas.

### 102.4 i18n
- Novo namespace `Hero.vitrine` (pt-BR, en-US, es): `buscaPlaceholder`, `buscaRotulo`, `disponiveis` (plural), `saidas`, `resultados` (plural + `termo`), `semResultadoTitulo`, `semResultadoTexto`, `anterior`, `proximo`, `verTodos` ("Ver todos os passeios" → `/buscar`, pílula com borda em gradiente marinho→turquesa, seta em círculo turquesa; hover preenche com o gradiente).

### 102.5 Validação
`tsc` e `eslint` limpos; conferido no navegador (390 px e 1440 px) nas duas variantes, filtro com resultado ("campeche" → 1) e sem resultado ("Búzios"), sem erros de console.


## 103. Feedback de carregamento — Fase 1 site/front (05/11/2026)

- **`src/components/ui/Spinner.tsx`** — `<Spinner tamanho={16} className? />`: SVG anel fino, `currentColor` (herda a cor do botão), `aria-hidden`. Classe `.boatzy-spinner` (`globals.css`): gira 0,75 s; em `prefers-reduced-motion` vira pulso de opacidade.
- **`src/components/ui/BarraProgressoNavegacao.tsx`** — montada no `app/layout.tsx` dentro de `<Suspense>`. Listener `click` (captura) em `document`: link `<a>` interno, botão esquerdo, sem modificadores/`target`/`download`, destino com pathname+search diferente → fase `andando` (barra `.barra-nav-andando`, 0→88% em 8 s, desacelerando). Quando `pathname`+`searchParams` mudam → `concluindo` (100% + fade, 350 ms). Limite de segurança de 20 s. Não faz `preventDefault`.
- **`src/lib/hooks/useNavegacaoPendente.ts`** — `{ pendente, setPendente, navegar(url) }`: marca pendente e faz `window.location.assign`; limpa em `pageshow` com `persisted` (voltar pelo histórico).
- **Aplicado em:** `BookingCard` (CTA "Solicitar", `disabled` + `aria-busy` + Spinner; não dispara no modo preview), `HeroSection` (botão Buscar, 3 abas), `ContatoDono` (Spinner enquanto vai ao login).
- **Convenção para novos botões:** estado pendente → `disabled` + `aria-busy` + `<Spinner />` no lugar do ícone (ou antes do rótulo); nunca esconder o rótulo se couber.
- **Fora desta fase:** painel (`/painel`) e admin; sugestões de roteiro da busca (`LocationPicker`, navega por `window.location`) e "Sair" (menu fecha ao clicar).

### 103.1 Fase 2 — painel (05/11/2026)
- `BarraProgressoNavegacao` exporta **`iniciarBarraNavegacao()`**: dispara o evento `boatzy:navegacao-inicio` e acende a barra para navegações que não vêm de `<a>` (`router.push` em botões, sair, tutorial). Usada em `Sidebar`, `SignOutLink`, `TutorialPainel` e nos botões Cancelar de `NovoCatalogoForm`, `EditarCatalogoForm`, `AnuncioForm`, `MembroForm`.
- **Regra de formulário com redirecionamento atrasado:** quando o sucesso faz `setTimeout(() => router.push(...))`, **não** chamar `setSubmitting(false)` antes — o botão permanece em loading até a rota trocar (evita duplo envio). Aplicado em `NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`, `NovoRoteiroForm`, `EditarRoteiroForm`, `AnuncioForm`, `NovoCatalogoForm`, `EditarCatalogoForm`, `MembroForm`.
- `Sidebar` / `SignOutLink`: estado `saindo` (`disabled`, `aria-busy`, `<Spinner />`). `CatalogoGrid`: `<Spinner />` no botão excluir (`deleting === item.id`). `FiltroStatusPublicacao`: `useTransition` pendente + `alvo` mostram `<Spinner tamanho={12} />` no filtro clicado.
- Já cobertos antes (mantidos): `RodapeEtapas` (Salvando…), CEP/municípios, OCR de documentos, upload de galeria/foto, `CopiarDeOutroCadastro`, ações de reserva/cobrança, equipe, perfil, recebimentos, login/recuperar/redefinir senha do painel.

### 103.2 Botões/links que levam a formulários — loader no próprio botão (05/11/2026)
- **`src/components/ui/IconeLink.tsx`** — `<IconeLink tamanho={16}>{ícone}</IconeLink>` usado DENTRO de `<Link>`: com `useLinkStatus().pending` troca o ícone por `<Spinner tamanho />` do mesmo tamanho (sem mudar o layout). Sem filhos (`<IconeLink />`), aparece só durante o carregamento, antes do rótulo (links de texto ganham `inline-flex items-center gap-1.5`).
- **Aplicado em todos os links para formulário do painel:** Nova embarcação / Novo roteiro / Novo item (catálogo) / Anunciar / Documento (novo), ícones Editar, Preço e Criar roteiro nos grids (cards mobile `w-10 h-10` e tabela desktop `w-8 h-8`), "Completar cadastro", "Cadastrar embarcação", passos do "Primeiros passos", atalho "Cadastrar embarcação" da Sidebar, links de documento/habilitação.
- **Mobile:** a barra de topo e o spinner dependem de clique/toque (`click` dispara no toque), sem hover. Os cards dos grids no celular usam os mesmos links com ícone trocado; o botão Buscar da home mostra spinner + rótulo em largura total.
- **Convenção:** todo novo `<Link>` que leva a um formulário usa `IconeLink`.

---

## 104. Equipe — membro estrangeiro sem CPF (05/11/2026)

### 104.1 Banco — migration `20261105_equipe_documento_estrangeiro.sql`
- `equipe_membro.tipo_documento_estrangeiro` (`passaporte` | `registro_identificacao`), `documento_estrangeiro` (A–Z/0–9, 4–20, normalizado), `pais_documento` (ISO alfa-2).
- `CHECK equipe_membro_documento_estrangeiro_valido`: os três nulos **ou** os três válidos com `cpf IS NULL` (um ou outro).
- Índice único parcial `equipe_membro_owner_doc_estrangeiro_uniq (owner_id, pais_documento, documento_estrangeiro)`. Sem tabela nova → sem GRANT adicional.

### 104.2 Código
- `src/lib/equipe-documento.ts` (puro): `TIPOS_DOCUMENTO_EQUIPE`, `ROTULO_TIPO_DOCUMENTO_EQUIPE`, `validarDocumentoEquipe` (tipo + país + número, reusa `validarDocumentoEstrangeiro` do §100), `membroTemDocumento`, `documentoEstrangeiroEquipeRotulo`.
- `equipe/actions.ts`: `MembroFormPayload.estrangeiro?: { tipo, pais, documento } | null`. Com `estrangeiro`, valida o documento em vez do CPF; `colunasDocumento` grava um ou outro (zera o oposto); duplicidade devolve "…com este documento".
- `MembroForm`: checkbox "Estrangeiro — não tenho CPF" esconde o CPF e mostra Tipo / País emissor / Número (`normalizarDocumentoEstrangeiro`). Leitura da CHA não preenche CPF e não compara CPF quando marcado.
- `EquipeGrid`, `equipe/page.tsx`, `equipe/[id]/editar/page.tsx`: carregam as novas colunas, exibem o documento, busca por número, "cadastro incompleto" usa `membroTemDocumento`.
- `lib/documentos/server.ts`: `incompleto` dos condutores considera o documento estrangeiro.
- `src/types/supabase.ts`: colunas novas em `equipe_membro`.

### 104.3 Telefone internacional, wizard de documentos e admin
- `src/lib/telefone-membro.ts`: brasileiro = só dígitos com DDD (10–11, como antes); **estrangeiro = E.164 com "+"** (8–15 dígitos). `telefoneMembroValido`, `normalizarTelefoneMembro` (o "+" distingue os formatos no banco), `formatarTelefoneMembro` (usa `formatarTelefoneE164`), `telefoneMembroInternacional`. Sem mudança de schema (coluna `telefone` já é texto).
- `MembroForm`: com "Estrangeiro" marcado, o Telefone vira `PhoneInput` (país + número; ponto de partida = telefone salvo ou o BR digitado como +55). `equipe/actions.ts` valida/normaliza com os helpers acima.
- Exibição do telefone do membro com os helpers: `EquipeGrid`, `minhas-reservas` (lista e detalhe — "Quem vai te atender"), admin (`pedidos/_lib/rotulos.ts#formatarTelefone`, `DocumentacaoAdmin`).
- **Wizard de documentos (condutor novo):** `CondutorPayload` `{ modo: 'novo' }` ganhou `estrangeiro?: DocumentoEstrangeiroEquipe | null`. `SecaoCondutor` tem o checkbox "Estrangeiro — não tem CPF" + tipo/país/número; `salvar()` valida com `validarDocumentoEquipe`; `resolverCondutor` (`documentos/actions.ts`) cria o membro com `cpf = NULL` + documento, ou reaproveita quem já tem o mesmo país + documento.
- **Admin:** `lib/documentos/admin.ts` traz as colunas novas; `DocumentacaoAdmin` mostra "Passaporte AB123456 · Argentina" no lugar do CPF e o "Cadastro incompleto" usa `membroTemDocumento`.

### 104.4 Pendências
- **Aplicar a migration** `20261105_equipe_documento_estrangeiro.sql` (as telas de equipe, condutores e a análise do admin selecionam as colunas novas).
- Não coberto: telefone internacional em "Minha conta"/outras telas que não são de equipe; membro **existente** do wizard não recebe documento estrangeiro automaticamente (edição na Equipe).

---

## 105. Catálogo de extras — orientação ao gestor (04/11/2026)
- O cliente seleciona cada extra como item único (sem quantidade). Itens compostos (ex.: churrasco) devem ser cadastrados como **pacotes fechados**, um por tamanho, com pessoas atendidas + conteúdo na descrição e o preço total em Valor.
- **`catalogo/_components/OrientacaoCatalogo.tsx`** (client): modal (portal) com a orientação e exemplos (churrasco 5 e 10 pessoas). Abre sozinho na primeira visita a `/painel/catalogo`; checkbox "Não mostrar novamente" grava `localStorage['boatzy:catalogo-orientacao-oculta'] = '1'` (por navegador). Botão **"Dicas de cadastro"** ao lado de "Novo item" reabre sempre. Fecha com Esc/clique fora/Entendi.
- `NovoCatalogoForm` / `EditarCatalogoForm`: placeholder e hint do campo Descrição reforçam a regra. Sem mudança de banco ou endpoints.

---

## 106. Cortesias do passeio (`roteiro.cortesias`) (06/11/2026)

**Banco — `supabase/migrations/20261106_roteiro_cortesias.sql`:** `roteiro.cortesias text[] NOT NULL DEFAULT '{}'` + `CHECK (cardinality(cortesias) <= 20)` (`roteiro_cortesias_limite`). Coluna em tabela existente — sem GRANT novo. `publicacao_snapshot('roteiro')` ganha a chave `cortesias` **só quando há itens** (mesmo critério das regras da embarcação); campo sensível (`CAMPO_SENSIVEL_LABEL.cortesias = 'Cortesias do passeio'`). **Aplicar a migration** (a página do roteiro e os forms selecionam a coluna).

**Normalização:** reusa `normalizarRegras` de `src/lib/embarcacao-regras.ts` (trim, sem vazias/duplicadas, até 20 itens de 120 caracteres).

**Painel:** `CriarRoteiroPayload` / `AtualizarRoteiroPayload` ganharam `cortesias: string[]` (normalizado no servidor em `criarRoteiro`/`atualizarRoteiro`). `NovoRoteiroForm` / `EditarRoteiroForm`: estado `cortesias` (edição: `roteiro.cortesias`) e `SectionCard id="cortesias" icon={Gift} title="Cortesias do passeio"` ao final da etapa **Informações**, logo após o cartão de Descrição. Campo = `RegrasInput variante="cortesias"` (tags verdes com check; Enter/`;` separam). Edição: `camposSensiveisAlterados` inclui `cortesias` quando a lista mudou e há cortesias. `montarPreviewRoteiro` recebe `cortesias`.

**Site:** `RoteiroDetalheDados.cortesias: string[]`; `/roteiros/[id]` seleciona a coluna. `src/components/boat/CortesiasRoteiro.tsx` renderiza o bloco entre a linha de especificações e `OpcionaisRoteiro` ("Turbine seu passeio"): mesmo desenho de `RegrasEmbarcacao`, em verde suave (`emerald`) com ícone de presente e check por item, grade de 2 colunas ≥ sm; não renderiza sem cortesias. i18n: `Roteiro.cortesias.{titulo,descricao,contagem}` em pt-BR/en-US/es.

**Admin:** `/administrator/roteiros/[id]` mostra "Cortesias do passeio" (destacada quando alterada); edição pelo admin reaproveita o form do painel.

Não coberto: cópia de cortesias entre roteiros (`CopiarDadosRoteiro`).

---

## 107. Rascunho automático dos cadastros de embarcação e roteiro (04/11/2026)

Problema: formulários longos (sobretudo no celular) perdiam tudo — dados, fotos e documentos —
quando o gestor apertava o voltar do navegador ou fechava/recarregava a aba. Dois motivos: as
etapas do wizard não criavam entradas no histórico (o voltar saía do cadastro) e todo o estado
vivia só em `useState` (os `File` só sobem ao enviar). No Android, abrir câmera/galeria também pode
descartar a aba em segundo plano.

Vale para `NovaEmbarcacaoForm`, `EditarEmbarcacaoForm`, `NovoRoteiroForm` e `EditarRoteiroForm`
(painel e edição pelo admin). Sem mudança de banco, endpoints ou dependências.

### 107.1 Voltar do navegador = etapa anterior
- `useEtapas.ir()` grava `#<id-da-etapa>` com `window.history.pushState` (integrado ao router do
  Next — o `popstate` restaura a mesma árvore, sem recarregar nem perder estado).
- Listeners `popstate` + `hashchange`: abre a etapa do hash sem gravar de novo; hash vazio = 1ª etapa.
  O voltar só sai do cadastro a partir da entrada inicial.
- Após enviar/salvar com sucesso, os forms usam `router.replace` (antes `push`): o voltar não cai
  num formulário vazio.

### 107.2 Armazenamento e hook
**`src/lib/rascunhos/armazenamento.ts`** (só navegador; falha vira resultado, nunca exceção):
- IndexedDB `boatzy-rascunhos` v1 com duas lojas: `rascunhos` (keyPath `chave`; o JSON do formulário,
  regravado a cada mudança) e `arquivos` (keyPath `id = "{chave}|{idArquivo}"`, índice `chave`; cada
  `File` gravado **uma vez** quando entra e apagado quando sai — nunca regravado a cada letra).
- `RegistroRascunho<D> = { chave, versao, dados, etapa: { atual, visitadas }, base, arquivos: string[],
  atualizadoEm, criadoId?, resumo: { titulo, fotos } }`.
- `chaveRascunho(usuarioId, 'embarcacao' | 'roteiro', 'novo' | id)` → `"{usuarioId}:{entidade}:{alvo}"`
  (separa gestor e admin no mesmo navegador).
- `gravarRascunho(registro, novos, remover)`: uma transação (arquivos novos + remoções + JSON). Sem
  espaço/Blob recusado → regrava só o JSON (`'sem-arquivos'`); sem IndexedDB (ou `open` sem resposta
  em 3 s) → **plano B** no `localStorage` (`boatzy-rascunho:{chave}`, só JSON). `lerRascunho` usa o
  JSON mais recente entre os dois.
- `apagarRascunho`, `listarRascunhos(prefixo)`, `apagarTodosRascunhos()` (logout),
  `limparRascunhosVencidos()` (validade `VALIDADE_RASCUNHO_MS` = 30 dias, 1× por carregamento),
  `pedirArmazenamentoPersistente()` (`navigator.storage.persist()` ao guardar o 1º arquivo).

**`src/lib/rascunhos/useRascunhoCadastro.ts`** —
`useRascunhoCadastro({ chave, versao, dados, arquivos, etapa, resumo, conferirServidor?, aplicar })` →
`{ status, salvoEm, aviso, carregando, descartar, usarRascunho, fecharAviso, limpar, marcarCriado }`.
- `dados` = estado serializável (JSON); `arquivos` = `Record<idArquivo, File>`; `aplicar(dados,
  arquivos, etapa | null)` devolve o estado ao formulário e retorna quantos arquivos não voltaram.
- Ao abrir: lê o rascunho. Versão diferente ou vencido → apaga. `criadoId` → apaga e avisa
  `{ tipo: 'criado' }`. Edição (`conferirServidor`) com `base` diferente → `{ tipo: 'conflito' }`
  e **não grava** até o gestor decidir. Senão aplica e avisa `{ tipo: 'restaurado', perdidos }`.
- `base` = assinatura (FNV-1a do JSON, `assinatura()`) do **estado inicial do formulário**, que vem
  só do servidor — cobre exatamente os campos editáveis (status de aprovação etc. não contam). Por
  isso a serialização não pode ter nada aleatório.
- Grava 600 ms após a última mudança; **na hora** ao trocar de etapa, em `visibilitychange: hidden`,
  `pagehide`, `beforeunload` e ao desmontar (link do painel). Fila: nunca duas gravações juntas.
  Igual ao estado inicial → não grava (e apaga o rascunho, se o gestor desfez tudo).
- `beforeunload` só segura a saída quando algo **não** ficou guardado (`status` `erro`/`sem-arquivos`).
- `status`: `carregando | limpo | salvando | salvo | sem-arquivos | erro`.
- `descartar()`: apaga e reaplica o estado inicial (na edição, os dados do servidor).
  `usarRascunho()`: conflito → aplica mesmo assim. `limpar()`: envio concluído — apaga e para de
  gravar. `marcarCriado(id)`: cadastro novo já criado no servidor (passos seguintes ainda podem falhar).

**`src/lib/rascunhos/arquivos.ts`**: `galeriaParaRascunho` / `galeriaDoRascunho` (`ImagemRascunho
= { key, id?, url?, titulo, principal, urlEnviada? }`; arquivo `foto:{key}`; fotos salvas que não
existem mais no servidor são ignoradas; progresso/status não entram, `urlEnviada` sim — foto que já
subiu numa tentativa não sobe de novo) e `documentoParaRascunho` / `documentoDoRascunho`
(`RascunhoDocumento` sem `arquivo`; arquivo `doc:{id}`).

### 107.3 O que cada cadastro guarda
- **Embarcação** — `embarcacoes/_components/rascunhoEmbarcacao.ts` (`VERSAO_RASCUNHO_EMBARCACAO = 1`,
  `rascunhoDaEmbarcacao`, `embarcacaoDoRascunho`): `form`, regras a bordo, equipamentos, acessórios,
  comodidades (filtrados pelos itens ativos ao restaurar), fotos, documentos (TIE/TIEM/PRPM e DPEM,
  com o arquivo) e `novoId`.
- **Roteiro** — `roteiros/_components/rascunhoRoteiro.ts` (`VERSAO_RASCUNHO_ROTEIRO = 1`,
  `rascunhoDoRoteiro`, `roteiroDoRascunho`, `aplicarFechamentos`): `form`, cortesias, paradas (só os
  nomes), parada sendo digitada, regras novas, regras salvas marcadas para excluir (edição), preços
  por data (`ajustes`), dias de operação, janela, dias abertos/fechados, extras do catálogo
  (filtrados pelos existentes), fotos, `novoId` e a **diferença** dos dias fechados do barco
  (`{ embarcacaoId, adicionar, remover }` — aplicada sobre a agenda quando ela carrega). Embarcação
  que não existe mais volta vazia. A `EtapaPreco` é remontada (`copiasPreco`).
- Não entram (recarregados/recalculados): municípios (recarregados pelo `estado_id`), agenda/ocupação
  do barco, consulta de CEP, mensagens, prévia.
- `novoIdRef` virou estado `novoId` nos forms novos (entra no rascunho: a pasta das fotos já
  enviadas continua a mesma).
- Envio: após `criarEmbarcacao`/`criarRoteiro` ok → `marcarCriado(id)`; sucesso final → `limpar()`
  (embarcação com falha no documento: `limpar()` antes de ir à edição). Edição: `limpar()` no sucesso.
  Falhas parciais mantêm o rascunho.
- Mudou o formato de `dados`? Suba a versão (rascunhos antigos são descartados).

### 107.4 Interface
- `src/components/painel/rascunho/AvisoRascunho.tsx` — `{ rascunho, modo, entidade, artigo,
  hrefCriado? }`, logo abaixo do `IndicadorEtapas`:
  - restaurado (novo): "Continuamos de onde você parou (hoje às 14:32)" + "Começar do zero";
  - restaurado (edição): "Recuperamos alterações que você ainda não tinha salvado" + "Descartar
    alterações" — ambos com confirmação; aviso de fotos/documentos não recuperados;
  - conflito: "Usar minhas alterações" / "Descartar e ver a versão atual";
  - criado: "Seu roteiro / Sua embarcação já foi enviada…" + "Abrir a edição".
- `StatusRascunho.tsx` (no `RodapeEtapas`, prop `status`): "Rascunho salvo neste aparelho · 14:32";
  durante a gravação mantém o horário anterior (não pisca); `sem-arquivos` e `erro` em âmbar/vermelho.
- `RascunhosPendentes.tsx` (`{ usuarioId, entidade }`) no topo de `/painel/embarcacoes` e
  `/painel/roteiros`: "Cadastro não concluído: <nome>" / "Alterações não salvas: <nome>", quando,
  nº de fotos, "Continuar" (→ `/novo` ou `/[id]/editar`) e "Descartar" (com confirmação).
- `quando.ts` → `quandoRascunho(ms)`: "hoje às", "ontem às", "dd/mm às" (fuso de Brasília).
- Páginas (painel e admin) passam `usuarioId={user.id}` aos quatro forms (sem ele, desligado).

### 107.5 Privacidade e limites
- Fica **só neste aparelho/navegador** (não sincroniza entre aparelhos).
- Logout apaga todos os rascunhos do aparelho (`apagarTodosRascunhos` em `Sidebar`, `SignOutLink`,
  `AdminSidebar`, `Header` e "trocar de conta" do `AcessoGestorForm`) — documentos têm dados pessoais.
- Duas abas no mesmo cadastro: vale a última gravação.
- Fotos que estavam sendo escolhidas no instante em que o Android descartou a aba não voltam (nunca
  chegaram à página).
- Verificado em Chromium headless com um formulário de teste usando o mesmo hook/armazenamento/
  `useEtapas`: gravação, restauração com fotos (inclusive 3 MB), voltar entre etapas, recarga
  imediata (< 600 ms), remoção de foto, descartar, desfazer manual, `limpar`, conflito na edição,
  `criado` e logout. Ainda não testado em iPhone/Android reais nem nas telas logadas do painel.

## 108. Logs do fluxo de cadastro/login (22/11/2026)

- Helper `src/lib/log-auth.ts`: `logAuth(etapa, nivel, dados)`, `detalharErro(err)` e `mascararEmail(email)`. Todo log tem o prefixo `[auth]` (filtrável no terminal, no console do navegador e nos logs da Vercel). Nunca registra senha, token, CPF nem e-mail completo.
- Pontos instrumentados:
  - `/entrar` (cliente): `cadastro:signUp:inicio|ok|erro|email-ja-existe`, `login:senha:ok|erro`, `social:inicio|erro`. O `ok` do cadastro traz `userId`, `sessaoCriada` e `identidades`; `identidades` vazio indica e-mail já cadastrado (o Supabase não devolve erro nesse caso).
  - `/auth/callback`: `callback:erro-do-provedor` (`error`/`error_description` na URL, ex.: Apple/Facebook mal configurados ou hook de e-mail falhando), `callback:sem-code`, `callback:exchange-erro`, `callback:ok`.
  - `/api/auth/setup-cliente`: `setup-cliente:inicio` (provedor, userId), `users:busca-erro|insert-erro|update-erro|criado`, `role-erro`, `fim`. Antes, os erros de insert/upsert eram descartados em silêncio.
  - `/api/auth/email-hook`: `email-hook:recebido` (indica se `SEND_EMAIL_HOOK_SECRET` e `RESEND_API_KEY` estão configurados), `assinatura-invalida`, `payload-invalido`, `processando`, `enviado`, além dos erros de envio já existentes.
  - `addRole` (`src/lib/roles.ts`) passa a registrar falha do upsert.
- Não há mudança de contrato nem de comportamento.

---

## 109. Cartão de crédito via Stone / Pagar.me (v5) — Pix continua no Asaas (25/11/2026)

Planejamento, decisões D-S1…D-S8 e pendências com a Stone: `docs/planejamento-pagamentos-stone.md`.
Status: **F1–F3 implementadas + admin** (fundação, modelo de dados, checkout transparente, webhook, juros,
estorno). **F4 pendente** (liquidação/tarifa da conta Gateway → `recebido` + ledger), aguardando a Stone.

### 109.1 Variáveis de ambiente
- `PAGARME_SECRET_KEY` (`sk_test_…` sandbox / `sk_…` produção) e `NEXT_PUBLIC_PAGARME_PUBLIC_KEY`
  (`pk_test_…` / `pk_…`) — do mesmo ambiente, senão `lerPagarmeConfig()` recusa. `PAGARME_API_URL` opcional
  (padrão `https://api.pagar.me/core/v5`).
- `PAGARME_WEBHOOK_USER` / `PAGARME_WEBHOOK_PASSWORD` (≥ 16 caracteres): Basic Auth do webhook (D-S7).
- Dashboard da Pagar.me: webhook `…/api/webhooks/pagarme` com Basic Auth e os eventos listados em
  Admin → Financeiro → Integração → aba Stone/Pagar.me; **domínios permitidos** (boatzy.app; `localhost` no sandbox).

### 109.2 Banco — migration `20261125_pagarme_cartao.sql`
- `forma_pagamento.gateway` (`asaas` | `pagarme`; CHECK pix ⇒ asaas). Nasce `asaas` no cartão — o admin liga a
  Pagar.me em Configurações (chave de rollback).
- `forma_pagamento_juros` (nova; `parcelas` 2–12 PK, `acrescimo_percentual` 0–100, `atualizado_por/em`), seed
  2–12 com 0. RLS + GRANTs; leitura pública.
- `pagamento`: `gateway` (default `asaas`), `gateway_pedido_id` (`or_`), `gateway_cobranca_id` (`ch_`, UNIQUE),
  `gateway_customer_id`, `status_gateway` (`<charge.status>/<last_transaction.status>`), `valor_juros`
  (`valor = pedido.valor_total + valor_juros`; juros só no cartão). CHECK: ids do Asaas só com `gateway=asaas` e
  ids da Pagar.me só com `gateway=pagarme`.
- `pagamento_cartao`: `nome_portador`, `adquirente`, `adquirente_nsu`, `adquirente_tid`, `codigo_autorizacao`,
  `codigo_retorno` (ABECS), `mensagem_retorno`.
- `pagamento_parcela.gateway_recebivel_id`; `pagamento_transacao.gateway`, `status_gateway`, `gateway_evento_id`
  (FK `pagarme_webhook_evento`, UNIQUE); `pagamento_estorno.origem` + `pagarme`.
- `pagarme_webhook_evento` (espelho de `asaas_webhook_evento`: `id` = `hook_…`, `evento`, `recurso_tipo/id`,
  `payload`, `criado_gateway_em`, `status` pendente|processando|processado|ignorado|erro, `tentativas`…) +
  RPC `pagarme_webhook_evento_reservar(p_id, p_minutos_travado)` (só service_role).
- Ledger: contas `1.1.03 Saldo Stone/Pagar.me`, `3.1.03 Tarifas de cartão (MDR)`, `4.1.02 Receita de juros de
  parcelamento`; `lancar_recebimento_pagamento` escolhe caixa/tarifa pelo gateway e credita `valor_juros` em 4.1.02.
- Tipos: `GatewayPagamento` e as colunas/tabela novas em `src/types/supabase.ts`.

### 109.3 Módulo `src/lib/pagarme/` (server-only, exceto `tipos.ts`)
- `config.ts`: `lerPagarmeConfig()`, `lerCredenciaisWebhook()`, `urlWebhookPagarmeSugerida()`.
- `client.ts`: `pagarmeRequest` (Basic Auth `sk:`; timeout 20 s; `PagarmeError {status, codigo: timeout|rede|config|rate_limit|nao_encontrado}`),
  `paraCentavos`/`deCentavos`, `mensagemErroPagarme`.
- `pedidos.ts`: `criarPedidoCartao` (`POST /orders`, `code` = id do `pagamento`, 1 item, `customer` inline,
  `credit_card { installments, statement_descriptor: 'BOATZY', operation_type: 'auth_and_capture', card_token,
  card.billing_address }`, timeout 40 s), `consultarPedido`, `consultarCobranca`, `buscarPedidoPorCode`
  (recuperação de timeout), `estornarCobranca` (`DELETE /charges/{id}`, `amount` = parcial), `testarConexao`.
- `eventos.ts`: `validarPayloadPagarme`, `registrarEventoPagarme`, `processarEventoPagarme` (prefixos `order.`,
  `charge.`, `chargeback.`; demais = `ignorado`), `reprocessarPendentesPagarme`, `reprocessarEventoPagarmeManual`.

### 109.4 Camada de pagamentos (`src/lib/pagamentos/`)
- `checkout.ts`: `FormaPermitida` ganhou `gateway` e `juros` (tabela só no cartão Pagar.me);
  `formasDoCheckout(pedido)` (formas permitidas cujo gateway está configurado); `carregarPedidoCheckout(pedidoId, userId)`
  (pedido do cliente, aguardando, no prazo, ≥ mínimo). `iniciarPagamento` agora atende só o Asaas (Pix e cartão em rollback).
- `cartao.ts` → `pagarComCartao({ pedidoId, userId, cardToken, parcelas, endereco, telefone, cpf?, estrangeiro?, tomador? })`:
  valida token (`token_…`), pedido, forma/parcelas, endereço de cobrança + celular, titular (terceiro CPF/CNPJ;
  estrangeiro → `document_type: PASSPORT`; próprio com CPF); bloqueia se já há pago/em análise; **limite 5 tentativas/h
  por pedido**; cancela Pix pendente; recalcula juros (`valorParcelado`); grava `pagamento` (`gateway=pagarme`) +
  `pagamento_tomador`; cria o pedido; timeout → `buscarPedidoPorCode`; aplica a resposta síncrona. Retorno
  `{ ok: true, situacao: 'aprovado' | 'em_analise' }` ou `{ ok: false, error, campo?, motivo? }`.
- `pagarme.ts`: `statusDaCobrancaPagarme` (paid→confirmado; pending/processing→em_analise; failed→recusado;
  canceled→cancelado/recusado/estornado; refunded/partial_refunded; chargedback/`chargeback.received`→em_disputa),
  transições protegidas (pago não volta a análise/recusa; estorno/disputa não voltam a pago), `aplicarPedidoPagarme`
  (localiza por `gateway_pedido_id` ou `code`; atualiza pagamento, cartão/adquirente, movimento; efeitos no pedido),
  `tratarEventoPagarme` (reconsulta `/orders` — nunca confia no corpo), `sincronizarPagamentoPagarme`, `motivoRecusa`.
  `recebido` **não** vem daqui (F4).
- `webhook.ts`: efeitos no pedido extraídos para `aplicarEfeitosNoPedido` (comum aos gateways). Pagamento confirmado
  em pedido já encerrado grava `pedido_evento` `pago_apos_encerramento` (alerta na linha do tempo do admin).
  E-mail de recusa só em recusa assíncrona (webhook).
- `pedidos.ts` → `cancelarCobrancasPendentes` também cancela cobrança da Pagar.me ainda em análise.
- `cartao-dados.ts` (puro): `validarDadosCobranca` (BR: CEP 8 dígitos, UF, bairro; exterior: código postal, estado
  livre), `enderecoParaPagarme` (`line_1` = "número, rua, bairro"), `ddiDoPais`.
- `valores.ts`: `valorParcelado(valorAVista, parcelas, tabela)` → `{ percentual, juros, total, parcela }` (1x sem juros).
- `admin.ts`: `sincronizarPedidoComAsaas` sincroniza também as tentativas da Pagar.me; `cancelarPagamentoPendente`
  cancela na Pagar.me; `estornarPagamentoCartao` (total/parcial; grava `pagamento_estorno` origem `admin`; reconsulta).
- `financeiro/config.ts`: `getTabelaJuros()`.

### 109.5 Endpoints e jobs
- `POST /api/webhooks/pagarme`: Basic Auth (comparação por hash em tempo constante) → grava → 200 → `after()`.
- `/api/cron/pagamentos`: reprocessa também a fila da Pagar.me (`webhooksPagarme` na resposta).

### 109.6 Telas
- **Checkout** (`/reservas/[id]/pagar`, `/cobrancas/[id]`): `CheckoutPagamento` recebe `pagarmePublicKey` e
  `telefoneInicial`; no cartão da Pagar.me renderiza `CartaoPagarme` (número com Luhn, nome, validade, CVV, parcelas com
  juros e total a prazo, endereço de cobrança BR/exterior com ViaCEP, celular com DDI, aviso de cobrança em BRL para
  endereço no exterior, descritor BOATZY). Tokenização no navegador: `POST https://api.pagar.me/core/v5/tokens?appId=<pk>`
  → só o token vai para a server action `pagarPedidoCartao`. Aprovado → `router.refresh()`; em análise → tela de
  acompanhamento (polling do status do pedido). i18n `Pagamento.cartao.*` (pt-BR/en/es).
- **Comprovante** (`/minhas-reservas/[id]`): id da cobrança Pagar.me, código de autorização, linha "Juros do
  parcelamento (Nx)" e processadora no rodapé (`comprovante.processado` com `{processadora}`).
- **Admin → Financeiro → Configurações**: gateway do cartão (Pagar.me | Asaas) e **tabela de juros** 2x–12x
  (`salvarTabelaJuros`, não decrescente, auditoria `forma_pagamento.juros`).
- **Admin → Financeiro → Integração**: abas Asaas · Pix / Stone · Cartão (`?gateway=pagarme`): `ConexaoPagarmeCard`
  (chaves, Basic Auth, cartão ligado, URL do webhook, eventos, domínios, testar conexão) e a fila de eventos
  (`EventosWebhookGrid` com prop `gateway`).
- **Admin → Pedidos → detalhe**: selo do gateway, ids `or_`/`ch_`/`cus_`, adquirente/NSU/autorização/retorno, juros,
  **Estornar** (`EstornarPagamentoButton` → `estornarPagamento(pagamentoId, valor, motivo)`, auditoria `pagamento.estornar`).

### 109.6.1 Admin ciente do gateway em pedidos, repasses e relatórios (26/11/2026)
- Rótulos: `GATEWAY_INFO` + `formaComGateway()` (`pedidos/_lib/rotulos.ts`); `GATEWAY_LABEL` (`lib/repasses/rotulos.ts`);
  situação `aguardando_recebimento` virou **"Aguardando liquidação"** (o detalhe e a fila acrescentam "· Asaas" / "· Stone/Pagar.me").
- **Lista de pedidos**: `PagamentoLinha` ganhou `gateway`, `gateway_pedido_id`, `gateway_cobranca_id`, `valor_juros`; selo do
  gateway na coluna de pagamento; "+ juros" e "Tarifa Asaas|Stone" nos valores; busca por `or_`/`ch_`/`cus_` da Pagar.me e por
  NSU/código de autorização; indicadores `tarifas` (com `tarifasPorGateway`), `juros` e margem = comissão líquida + juros − tarifas;
  exportação com Gateway, juros, total cobrado no gateway, id da cobrança no gateway e id do pedido Pagar.me (`idCobrancaGateway`).
- **Detalhe do pedido**: resumo com "Forma · gateway", líquido/tarifa do gateway do pagamento ("a apurar na liquidação" na Stone
  enquanto não liquida; tarifa = MDR + antecipação), juros (linhas "Juros do parcelado" e "Total cobrado no cartão"; receita de
  juros entra na margem), crédito previsto "Antecipação automática (Stone) — a confirmar"; tentativa da Pagar.me sem
  Vencimento/Nº da fatura, com "Autorizado e capturado em" / "Liquidado em"; movimentos com `status_gateway` e link para o evento
  da Pagar.me; card de eventos com os dois webhooks (`EventoGatewayDetalhe`, selo por gateway); cliente na Stone/Pagar.me
  (`gateway_customer_id`); botão "Sincronizar com o Asaas | a Stone/Pagar.me | os gateways" (`PedidoAcoes.gateways`).
  `sincronizarPedidoComAsaas` → `sincronizarPedidoComGateways`.
- **Repasses**: `PedidoFila.gateway` (lido de `pagamento`); "Aguardando <gateway>" / "<gateway> credita em …".
- **Relatórios**: conciliação "líquido × ledger" soma 1.1.01 (Asaas) + 1.1.03 (Stone/Pagar.me); detalhe por pedido com forma,
  gateway e juros (receita líquida = comissão − desconto + juros − tarifa). Migration `20261126_relatorios_gateways.sql`:
  `demonstrativo_gestores` soma caixa/tarifa das contas dos dois gateways (1.1.01/3.1.01 + 1.1.03/3.1.03).

### 109.7 Pendências
- **F4**: liquidação/tarifa na conta Gateway (`/payables` ou API de conciliação da Stone; senão tabela de MDR +
  "captura + N dias") → `valor_liquido`, `recebido`, `pagamento_parcela`, `lancarRecebimento`. Até lá, pagamentos de
  cartão da Pagar.me ficam `confirmado` e o repasse em "aguardando recebimento".
- Estorno contábil (ledger) e ajuste de repasse após estorno: feitos para o reembolso de cancelamento (§129); no cartão da
  Pagar.me o estorno contábil espera o recebimento (F4).
- Validar no sandbox: endpoint de tokens (`/tokens?appId=`), `billing_address` dentro de `card` com `card_token`,
  `PASSPORT` com DNI/cédula, códigos de recusa, formato dos webhooks.
- Filtro por gateway na lista de Pedidos (a forma de pagamento já separa Pix × cartão).

---

## 110. WhatsApp via RG Contact (ZPRO) — envio de templates WABA (29/11/2026)

PRD §6.17. O número WABA do Boatzy está conectado ao **RG Contact** (omnichannel white label do ZPRO —
doc da API: https://ajuda.zdg.com.br/central-do-assinante/referencia-da-api). O Boatzy só envia **templates
aprovados pela Meta** (fora da janela de 24h aberta pelo cliente, mensagem livre não é entregue). Os gatilhos
ligados nesta fase são os lembretes D-1/H-3 e a solicitação/resposta da reserva (§110.8), cada um atrás de uma flag. A verificação do celular está pronta no
servidor, mas ainda não aparece em nenhuma tela.

### 110.1 Variáveis de ambiente

| Env | Uso |
|---|---|
| `RGCONTACT_API_URL` | URL base da API externa **com o id da API**, sem barra final: `https://api.rgcontact.com/v2/api/external/<apiId>` |
| `RGCONTACT_API_BEARER_TOKEN` | Token gerado ao criar/renovar a API no RG Contact (`Authorization: Bearer`) |
| `WHATSAPP_LEMBRETES_ATIVO` | `true` liga o envio dos lembretes por WhatsApp; outro valor mantém `pendente_integracao` |
| `WHATSAPP_RESERVAS_ATIVO` | `true` liga o WhatsApp da solicitação e da resposta da reserva (§110.8); outro valor não envia nem registra |

Sem URL/token, `enviarTemplateWhatsapp` não chama nada e devolve `{ ok:false, error:'no_provider' }` (gravado como
"Provedor de WhatsApp não configurado…").

### 110.2 API do RG Contact usada

- `POST {base}/template`: template sem variáveis. `POST {base}/templateBody`: template com `components`.
  (`POST {base}/templateMarketingBody` existe para marketing. **Não usamos**: lembrete e código são utilidade/autenticação.)
- Corpo: `{ number: "5511999999999", isClosed: true, validateNumber: false, templateData: { messaging_product:
  "whatsapp", to, type: "template", template: { name, language: { code }, components? } } }`. `templateData` é o
  payload da Cloud API da Meta. `validateNumber: false` é a recomendação do ZPRO para WABA (número exatamente como
  enviado, sem ajuste do 9º dígito). `isClosed: true` fecha o atendimento depois do envio (não ocupa a fila; resposta do
  cliente abre um novo).
- Sucesso: `{ success: true, data: { message, ticketId, info: { id: 'wamid…', message_status: 'accepted' } } }`. O
  **wamid** (ou o ticketId, se não vier) é gravado em `provedor_id` / `ticket_id`. `accepted` = aceito na fila da Meta;
  a entrega é assíncrona e pode falhar depois.
- Situação: `GET {base}/getMessageByMessageId?messageId=<wamid>` → `data.ack` (-1 falhou · 0 pendente · 1 enviada ·
  2 entregue · 3 lida), atualizado pelos webhooks de status da Meta no RG Contact. Helper `consultarMensagemWhatsapp`
  (`cliente.ts`); ainda não há job que sincronize o status na linha do tempo. O código de erro da Meta não vem nessa
  resposta (ver no atendimento do RG Contact ou no WhatsApp Manager).
- Erros: 400 `ERR_INVALID_TEMPLATE_DATA` | `ERR_INVALID_TEMPLATE_COMPONENTS` | `ERR_INVALID_TEMPLATE_PARAMETER` |
  `ERR_MISSING_NUMBER_OR_BSUID`; 401 token inválido. Gravados como `rgcontact_<status>: <detalhe>`. Timeout 15 s.
- **Não há webhook de status** (entregue/lida) documentado no ZPRO: "enviado" significa aceito pelo RG Contact. A Meta
  ainda pode filtrar ou atrasar a entrega.

### 110.3 Módulo `src/lib/whatsapp/`

- `telefone.ts` (puro): `paraNumeroWhatsapp(tel)`. E.164 `+5511…` vira `5511…`, BR sem DDI (10–11 dígitos) vira `55…`
  e o resto, `null`.
- `cliente.ts` (server-only): `enviarTemplateWhatsapp({ telefone, template, idioma, componentes?, fecharTicket? })` →
  `{ ok:true, ticketId } | { ok:false, error, status? }`. `whatsappConfigurado()`. `ERRO_WHATSAPP_SEM_PROVEDOR`.
  Tipos `ComponenteTemplate` / `ParametroTemplate` (body, header texto/imagem, botão `url`/`quick_reply`).
- `templates.ts`: catálogo `TEMPLATES_WHATSAPP` e montagem dos `components`. Parâmetros normalizados (sem quebras de linha,
  sem vazio → "—", máx. 200 caracteres). Idioma: `users.idioma` → `pt_BR|en_US|es`; idioma não aprovado no template cai no
  primeiro da lista. **29/11/2026: todos cadastrados na Meta só em `pt_BR`** — `idiomas: ['pt-BR']` em todos; cliente
  en-US/es recebe em português até as traduções serem aprovadas (então acrescentar o idioma no catálogo).

| Chave | Nome na Meta | Categoria | Idiomas | Variáveis (ordem) | Botão (índice 0) |
|---|---|---|---|---|---|
| `codigoVerificacao` | `boatzy_codigo_verificacao` | AUTHENTICATION | pt_BR | {{1}} código | copiar código (recebe o código) |
| `lembreteClienteD1` | `boatzy_lembrete_cliente_d1` | UTILITY | pt_BR | nome · passeio · data · horário · embarque | URL `https://boatzy.app/minhas-reservas/{{1}}` (id da reserva) |
| `lembreteClienteDia` | `boatzy_lembrete_cliente_dia` | UTILITY | pt_BR | nome · passeio · horário · embarque | idem |
| `lembreteGestorD1` | `boatzy_lembrete_gestor_d1` | UTILITY | pt_BR | nome · passeio · data · horário · cliente · pessoas | URL `https://boatzy.app/painel/agendamentos/{{1}}` |
| `lembreteGestorDia` | `boatzy_lembrete_gestor_dia` | UTILITY | pt_BR | nome · passeio · horário · cliente · pessoas | idem |
| `reservaSolicitadaGestor` | `boatzy_reserva_solicitada_gestor` | UTILITY | pt_BR | nome do gestor · cliente · passeio · data · pessoas | URL `https://boatzy.app/painel/agendamentos/{{1}}` |
| `reservaAceitaCliente` | `boatzy_reserva_aceita_cliente` | UTILITY | pt_BR | nome · passeio · data · valor total · prazo para pagar | URL `https://boatzy.app/pagar/{{1}}` |
| `reservaConfirmadaCliente` | `boatzy_reserva_confirmada_cliente` | UTILITY | pt_BR | nome · passeio · data | URL `https://boatzy.app/minhas-reservas/{{1}}` |
| `reservaRecusadaCliente` | `boatzy_reserva_recusada_cliente` | UTILITY | pt_BR | nome · passeio · data | URL `https://boatzy.app/minhas-reservas/{{1}}` |

  Data: "domingo, 06/12" (por idioma). Horário: "09:30" / "9:30 AM"; sem horário de saída vira "a confirmar com o
  proprietário". Embarque: endereço do roteiro ou origem; sem nenhum, "veja os detalhes da reserva". O H-3 e o "hoje"
  (roteiro sem horário) usam o mesmo template `_dia`.
- `verificacao.ts` (server-only) e `verificacao-actions.ts` (server actions do usuário logado) — §110.4.

### 110.4 Verificação do celular por código — migration `20261129_whatsapp.sql`

- `users.phone_verificado` (E.164 confirmado) e `users.phone_verificado_em`. **Verificado = `phone_verificado = phone`**:
  trocar o celular invalida sem trigger. `trg_users_protege_verificacao_whatsapp` (BEFORE UPDATE OF essas colunas)
  descarta mudanças vindas de `anon`/`authenticated` (a policy `user_update_own` permite update da própria linha).
- `verificacao_whatsapp`: `id`, `user_id` (FK CASCADE), `telefone`, `codigo_hash` (sha256 de `<id>:<código>`),
  `expira_em`, `tentativas`, `status` (`enviado`|`falhou`|`verificado`|`substituido`), `erro`, `ticket_id`,
  `verificado_em`, `criado_em`. RLS + GRANTs; só `service_role_all` (nenhuma leitura pelo navegador).
- `enviarCodigoVerificacao(userId)`: código de 6 dígitos (`crypto.randomInt`) para o `users.phone` atual. O código vale
  10 min. Reenvio só depois de 60 s e no máximo 5 envios por hora. O código pendente anterior vira `substituido`. Erros:
  `sem_telefone`, `telefone_invalido`, `ja_verificado`, `aguarde` (+`reenvioEm`), `limite_hora`, `envio_falhou`, `erro`.
- `confirmarCodigoVerificacao(userId, codigo)`: no máximo 5 tentativas por código. A tentativa é contada por UPDATE
  condicional antes de conferir, e a comparação usa `timingSafeEqual`. Se o celular mudou depois do envio, responde
  `telefone_mudou`. Sucesso → `status='verificado'` + `users.phone_verificado/_em`. Erros: `codigo_invalido` (+`restantes`),
  `sem_codigo`, `expirado`, `tentativas_esgotadas`, `telefone_mudou`, `erro`.
- Actions (`'use server'`): `obterStatusWhatsapp()`, `solicitarCodigoWhatsapp()`, `confirmarCodigoWhatsapp(codigo)`. O
  telefone nunca vem do navegador. **Ainda não usadas por nenhuma tela**: os gatilhos (cadastro do cliente, cadastro do
  gestor, Minha conta) serão definidos depois.

### 110.5 Lembretes D-1/H-3 por WhatsApp (`src/lib/comunicacao/lembretes.ts`)

- `WHATSAPP_LEMBRETES_ATIVO=true`: para cada marco e papel, `enviarWhatsappLembrete` segue o mesmo fluxo do e-mail:
  `reservar` a chave `lembrete:<reserva>:<marco>:<papel>:whatsapp`, enviar e gravar `enviado`/`falhou` (`assunto` =
  nome do template, `provedor_id` = ticketId). Falha é tentada de novo até 3 vezes enquanto a janela estiver aberta.
  Sem celular válido: `dispensado` / `sem_contato`. `dispensar` (confirmada tarde / janela perdida) passa a gravar também
  os itens de WhatsApp.
- `reservar` também retoma itens `pendente_integracao` (gravados antes da integração ser ligada).
- Desligado: comportamento anterior (`registrarWhatsappPendente`).
- Opt-in: os lembretes vão para o `users.phone` cadastrado, sem exigir verificação nem opt-in separado (pendência
  §110.7).

### 110.6 Linha do tempo e teste manual

- `ComunicacoesReserva`: cliente e gestor passam a ver os itens de WhatsApp, exceto os `pendente_integracao`. O
  `assunto` (nome do template) só aparece para o admin. O destino continua mascarado (`•••• 5678`).
- `scripts/whatsapp-teste.mjs`: `node --env-file=.env.local scripts/whatsapp-teste.mjs <numero> [template] [idioma]
  [params…] [--codigo N] [--url sufixo] [--imagem URL]` (template), `<numero> --texto "…"` (texto livre, só com a janela
  de 24h aberta) e `--status <wamid>` (ack da entrega). Imprime o payload e a resposta crua do RG Contact.
- 29/11/2026: teste com `lembrete_passeio_48h` (MARKETING, cabeçalho IMAGE) → `accepted`, mas `ack -1` (não entregue).
  Imagem pública OK (200, image/jpeg); contato resolvido pela Meta sem o 9º dígito (`554899149452`).
- Validação do token sem enviar mensagem: `GET {base}/listChannels` (só leitura) — em 29/11/2026 respondeu 200 com o
  canal `waba` `CONNECTED`.

### 110.7 Pendências

- Templates da tabela §110.3 e os de §112 aprovados na Meta em 30/11/2026 (`boatzy_pagamento_confirmado_gestor` em análise, tratado como aprovado). Os dois de 48h (`boatzy_lembrete_passeio_48h`, `lembrete_passeio_48h`) foram descartados — sem gatilho; podem ser removidos na Meta. Configurar `RGCONTACT_API_URL`
  e `RGCONTACT_API_BEARER_TOKEN` na Vercel. Ligar `WHATSAPP_LEMBRETES_ATIVO` / `WHATSAPP_RESERVAS_ATIVO` quando os
  respectivos templates estiverem aprovados.
- Gatilhos da verificação (telas): cadastro do cliente (`/entrar` → depois do `setup-cliente`), cadastro do gestor
  (`/painel/cadastro`), Minha conta / perfil do painel. Decidir se é obrigatório ou opcional.
- Opt-in/consentimento explícito para WhatsApp no cadastro (texto junto ao campo de celular) e opção de descadastro.
- Status de entrega/leitura: o ZPRO não documenta webhook de status. Avaliar `GET {base}/getMessageByMessageId` (pede o
  `wamid`, que a resposta do envio não devolve) ou o webhook de mensagens do RG Contact.
- **Não exercitado**: a migration não foi aplicada a partir desta sessão; nenhum envio real foi feito (token ausente no
  `.env.local`). Validado: `tsc`, `eslint` e os payloads gerados pelos templates.

### 110.8 Solicitação e resposta da reserva por WhatsApp — `src/lib/whatsapp/reserva.ts` (29/11/2026)

Ligado por `WHATSAPP_RESERVAS_ATIVO=true`. Disparado em `after()`, junto dos e-mails já existentes:

| Momento | Onde | Função | Para | Template | `tipo` na linha do tempo |
|---|---|---|---|---|---|
| Cliente solicita a reserva | `criarReserva` (`src/app/reservas/novo/actions.ts`) | `whatsappSolicitacaoGestor` | gestor | `boatzy_reserva_solicitada_gestor` | `reserva_solicitada` |
| Gestor aceita com cobrança online | `aceitarComPagamento` (`painel/(gestao)/agendamentos/actions.ts`) | `whatsappReservaAceitaPagamento(id, valorTotal, expiraEm)` | cliente | `boatzy_reserva_aceita_cliente` | `aguardando_pagamento` |
| Gestor aceita sem cobrança online | `responderReserva` → `confirmada` | `whatsappRespostaReserva(id, 'confirmada')` | cliente | `boatzy_reserva_confirmada_cliente` | `reserva_confirmada` |
| Gestor recusa | `responderReserva` → `recusada` | `whatsappRespostaReserva(id, 'recusada')` | cliente | `boatzy_reserva_recusada_cliente` | `reserva_recusada` |

- Item em `reserva_comunicacao` (`canal='whatsapp'`, `assunto` = nome do template). A chave única
  `whatsapp:<tipo>:<reserva>:<papel>` impede envio duplicado. Tentativa única, sem reenvio automático. Sem celular
  válido: `dispensado`/`sem_contato`. Nunca lança.
- Não envia ao gestor quando ele mesmo é o cliente (`owner_id = cliente_id`).
- Data: dia único "domingo, 06/12"; várias diárias "06/12 a 08/12" (en "to", es "al"). Valor em `formatCurrencyPrecise`
  no idioma do cliente. Prazo em `formatarDataHora` (Brasília).
- **Atalho `GET /pagar/[reservaId]`** (`src/app/pagar/[reservaId]/route.ts`): redireciona para `/reservas/<id>/pagar`
  (id que não é UUID vai para `/minhas-reservas`). Existe porque a Meta só aceita a variável no **final** da URL do botão.

---

## 111. Minhas reservas — seções, filtro, "Ver mais" e card resumido (29/11/2026)

PRD §6.5 ("Menu do cliente + Minhas reservas"). Substitui a lista única de cards completos de `/minhas-reservas`.

### 111.1 Arquivos
- `src/app/minhas-reservas/page.tsx`: Server Component com `searchParams` (`Promise`).
- `src/app/minhas-reservas/_lib/lista.ts` (puro): `STATUS_PROXIMAS` (`pendente`, `aguardando_pagamento`, `confirmada`),
  `STATUS_HISTORICO` (`concluida`, `cancelada`, `recusada`, `expirada`), `FILTROS` (`todas`, `pendente`,
  `aguardando_pagamento`, `confirmada`, `concluida`, `encerradas` = cancelada+recusada+expirada), `POR_PAGINA = 10`,
  `lerFiltro`, `lerLimite` (múltiplo de 10, de 10 a 200), `statusDaSecao`, `hrefLista`.
- `src/app/minhas-reservas/_components/CartaoReserva.tsx`: Server Component do card. Props `{ r, usuarioId, naoLidas,
  avulsa, compacto? }`.

### 111.2 URL e consultas
- `?status=<filtro>&proximas=<n>&historico=<n>`. Os chips trocam o filtro e zeram as quantidades. O "Ver mais" soma 10
  na seção. Links com `scroll={false}`.
- Antes de listar: `expirarPedidosVencidosSemFalhar()` + `concluirReservasVencidas()` (lazy, como antes).
- Resumo leve: `reserva.select('status, avaliacao ( id )').eq('cliente_id')`, usado em contadores de chips e seções,
  "restantes" e "para avaliar" (concluída sem avaliação).
- Por seção (só a parte visível): `in('status', statusDaSecao)`, `order(data_reserva)` (asc em próximas, desc no
  histórico), depois `solicitado_em desc`, `range(0, limite-1)`. Select enxuto: pedido (`numero, status, expira_em,
  valor_total`), roteiro (nome, município/UF, imagens), `avaliacao(id)`.
- `resumoAvulsasPorReserva` e `chat_nao_lidas_por_gestor` só para as reservas visíveis.

### 111.3 Seções (`<details>` nativo, sem JS)
- "Próximas e pendentes": sempre aberta. Sem itens com o filtro "todas": vazio com "Explorar roteiros".
- "Histórico": recolhido por padrão. Abre quando há filtro, quando não há próximas ou quando `historico > 10`. Selo
  `paraAvaliar` no `summary`.
- Seção cujo status não passa pelo filtro não aparece. Filtro sem resultado: "Nenhuma reserva com esta situação" e
  "Ver todas".

### 111.4 Card
- O topo inteiro é link para o detalhe: foto (64 px no celular, 96×80 no desktop; 56 px no compacto), tipo, nome (2
  linhas), local (fora do compacto), data curta (`weekday short, dd, mês short`, com ano quando não é o ano atual; `±N
  dias` da flexibilidade), pessoas, valor (`pedido.valor_total` se pago ou aguardando, senão `total_estimado`) com "Pago"
  e selo de status.
- Faixas, só quando aplicável: aguardando pagamento → `pagueAte` + "Pagar {valor}" (`/reservas/<id>/pagar`); cobrança
  avulsa aberta → `Cobranca.pendentes` + pagar (detalhe); concluída sem avaliação → `avaliarTexto` + "Avaliar"
  (`/minhas-reservas/<id>#avaliacao`; `DetalheReserva` ganhou `id="avaliacao"`); recado do gestor (2 linhas, fora do
  compacto, em pendente/aguardando/confirmada/recusada).
- Rodapé: `ConversarDonoReserva` (variante `link`, com não lidas; desabilitado quando dono = cliente) + "Ver
  detalhes". No compacto, o rodapé só aparece com mensagens não lidas.
- Saíram da lista e continuam no detalhe: adicionais, desconto, equipe, recado completo, cancelar, comprovante.

### 111.5 Links do sino — `hrefNotificacao(link)` (`src/lib/notificacoes/apresentacao.ts`)
Os triggers gravam `/minhas-reservas#reserva-<id>`. `NotificacaoItem` e o toast do `SinoNotificacoes` reescrevem esse
link para `/minhas-reservas/<id>`, porque o card pode não estar visível com paginação ou histórico recolhido. Vale
também para avisos antigos; os triggers não mudaram.

### 111.6 i18n
`MinhasReservas.{secaoProximas, secaoHistorico, contadorSecao, paraAvaliar, verMais, semProximas, filtroVazio,
limparFiltro, recadoProprietario, avaliarTexto, avaliarBotao, pago, detalhes, filtros.*}` em pt-BR, en-US e es.

### 111.7 Validação
`tsc`, `eslint` e `i18n:verificar` limpos. Sem login, a rota redireciona para `/entrar`. O card e as seções foram
renderizados numa rota temporária (já removida) com dados fictícios, em 390 px e 1100 px: sem erros no console e sem
corte ou sobreposição. **Não exercitado:** a página logada contra o banco (consultas por seção, contadores, "Ver
mais").

---

## 112. Rodada de comunicações — solicitação recebida, pagamento ao gestor, verificação do celular, pós-passeio e e-mails em 3 idiomas (01/12/2026)

PRD §6.17. Decisões fechadas com o time em 01/12/2026 a partir do mapa de comunicações.

### 112.1 E-mail "Recebemos sua solicitação de reserva" (cliente)
- `src/lib/emails/reserva-solicitada-cliente.ts` → `emailSolicitacaoRecebida(reservaId)`, em `after()` de `criarReserva`
  (`src/app/reservas/novo/actions.ts`). Idioma de `users.idioma`; namespace `EmailSolicitacaoCliente`
  (`messages/*/comunicacoes.json`). Não envia quando `owner_id = cliente_id`. Linha do tempo: tipo `solicitacao_recebida`.

### 112.2 WhatsApp ao gestor quando o pagamento é aprovado
- Template `boatzy_pagamento_confirmado_gestor` (UTILITY, pt_BR): `{{1}}` cliente · `{{2}}` passeio · `{{3}}` data ·
  `{{4}}` valor do gestor (`pedido.valor_itens`). Botão URL `https://boatzy.app/painel/agendamentos/{{1}}` (id da reserva).
  Texto: "Pagamento confirmado! {{1}} pagou a reserva de {{2}} para {{3}}. Valor: {{4}}. A reserva está garantida."
- `whatsappPagamentoConfirmadoGestor(reservaId, valorGestor)` (`src/lib/whatsapp/reserva.ts`), chamado em
  `confirmarPedidoPago` (`src/lib/pagamentos/pedidos.ts`) só para pedido `tipo='reserva'` (cobrança avulsa não envia).
  Flag `WHATSAPP_RESERVAS_ATIVO`; chave `whatsapp:pagamento_aprovado:<reserva>:gestor`; tentativa única.

### 112.3 Verificação do celular por WhatsApp
- `VerificarCelular` (`src/components/auth/VerificarCelular.tsx`, namespace `VerificarCelular` em `auth.json`): pede o número
  (`PhoneInput`) quando a conta não tem, envia o código e confere. Usa `definirCelularWhatsapp(e164)` (nova action em
  `verificacao-actions.ts`: grava `users.phone`, só E.164 com "+") e as actions de §110.4.
- **Reserva:** `criarReserva` recusa com `celularNaoVerificado: true` enquanto `statusVerificacaoWhatsapp(user).verificado`
  for falso. `/reservas/novo` passa `celular={{ exigido, atual, verificado }}` e `ConfirmarReserva` mostra o bloco e
  desabilita "Confirmar solicitação" até verificar. Vale para todos (inclusive contas Google/Facebook/Apple sem celular).
- **Cadastro por e-mail (cliente e gestor):** conta nova com `provider = 'email'` é enviada a `/verificar-celular?redirect_to=`
  por `api/auth/setup-cliente` e `api/painel/setup-role`. A página redireciona se já verificado. Contas existentes não passam por aqui.
- **Só vale com o provedor configurado** (`whatsappConfigurado()`): sem `RGCONTACT_*` ninguém recebe código e travaria o
  cadastro e a reserva. Gestor: a página é pedida no cadastro e o painel é bloqueado até verificar (§113); a reserva do cliente também é trava rígida.
- **Consentimento:** parágrafo em Minha conta → Notificações (`Conta.notificacoes.whatsapp`): ao informar e verificar o
  celular, autoriza mensagens de WhatsApp sobre reservas; sem propaganda; para parar, falar com adm@boatzy.app.

### 112.4 Convite para avaliar o passeio (WhatsApp)
- Template `boatzy_avaliacao_passeio_cliente` (pt_BR): `{{1}}` primeiro nome · `{{2}}` passeio; botão URL
  `https://boatzy.app/minhas-reservas/{{1}}` (id da reserva). **Precisa ser criado e aprovado na Meta.** Texto sugerido:
  "Olá, {{1}}! 🌊 Que bom ter você a bordo! Esperamos que o passeio {{2}} tenha sido incrível. Conta pra gente como foi? Sua
  avaliação leva menos de 1 minuto, ajuda outros viajantes a escolherem o passeio ideal e valoriza quem recebeu você. E se
  tiver boas histórias ou fotos, compartilhe com os amigos — o mar fica ainda melhor quando é dividido! ⚓" Botão: "Avaliar meu passeio".
- `processarConvitesAvaliacao()` (`src/lib/comunicacao/pos-passeio.ts`), chamado por `/api/cron/lembretes-passeio` (cron-job.org,
  15 min): conclui reservas vencidas (`concluirReservasVencidas`) e, a partir das 10h de Brasília do dia seguinte ao fim do
  passeio e até 3 dias depois, convida o cliente de cada reserva `concluida` sem `avaliacao`. Cancelada, recusada, expirada
  ou só confirmada não recebe. `whatsappAvaliacaoPasseio` (flag `WHATSAPP_RESERVAS_ATIVO`), chave
  `whatsapp:reserva_concluida:<reserva>:cliente`, tentativa única. Resposta do job: `avaliacoes` = nº de convites tentados.

### 112.5 E-mails do cliente em pt-BR, en-US e es
- `src/lib/emails/idioma.ts`: `idiomaDoClienteDaReserva`, `contextoEmailCliente` (textos, `moeda`, `data`, `dataHora` no idioma),
  e `n()`/`html()` (negrito em texto traduzido sem HTML nas mensagens).
- Traduzidos (namespaces `EmailPagamento` e `EmailReserva` em `comunicacoes.json`): pagamento pendente (aceita), confirmado,
  prazo expirado, recusado, reembolso, cobrança avulsa (criada, paga, expirada, recusada, cancelada) e, de reserva,
  confirmada, cancelada e recusada. Idioma de `users.idioma`. **Gestor e admin seguem em pt-BR** (painel).
- `Conta.idioma.emailsPt` atualizado (e-mails de conta e reservas no idioma escolhido; WhatsApp ainda em português).

### 112.6 Fora desta rodada
- Reenvio automático e status entregue/lido do WhatsApp da reserva (decisão C). WhatsApp em en-US/es. WhatsApp para
  cancelamento, recusa de pagamento, expiração, reembolso e repasse (decisão 4: só e-mail). Lembrete de 48h (descartado).

### 112.7 Validação
`tsc`, `eslint` e `i18n:verificar` limpos; as 237 mensagens novas conferidas com `intl-messageformat`. **Não exercitado:**
envios reais, a verificação com o RG Contact e o fluxo logado de reserva contra o banco.

---

## 113. Celular do gestor verificado e obrigatório no painel (02/12/2026)

### 113.1 Bloqueio do painel
- `src/app/painel/(gestao)/layout.tsx`: para quem tem o papel `gestor` (admin sem `gestor` passa direto) e com `whatsappConfigurado()`,
  consulta `statusVerificacaoWhatsapp(user.id)`. Se `verificado = false` (`phone_verificado ≠ phone`), renderiza
  `VerificarCelularGestor` no lugar de toda a navegação e das páginas. Cobre gestores antigos e de login social.
- `src/components/painel/VerificarCelularGestor.tsx` (client): tela cheia com `VerificarCelular contexto="gestor"`; `onVerificado` →
  `router.refresh()` (refaz o layout no servidor e o painel abre). Tem "Sair da conta" (`SignOutLink`).
- `VerificarCelular` ganhou a prop `contexto: 'cliente' | 'gestor'` (texto `descricaoGestor`); novas chaves em
  `VerificarCelular` (`auth.json`, 3 idiomas): `descricaoGestor`, `gestorTitulo`, `gestorSubtitulo`.
- Só o layout bloqueia a interface: server actions e rotas de API do painel não checam a verificação.
- Trocar o celular em Minha conta invalida a verificação (§110.4) e o bloqueio volta no próximo carregamento do painel.
- `/painel/perfil` mostra o número verificado com atalho para Minha conta.
- O fluxo de §112.3 (`/verificar-celular` logo após cadastro por e-mail) continua como está.

### 113.2 Envios ao gestor só para celular verificado
- `whatsapp/reserva.ts` (`carregar`): `telGestor = null` e `gestorSemVerificacao = true` quando `whatsappConfigurado()` e
  `users.phone ≠ phone_verificado`. `enviar(..., semVerificacao)` grava `dispensado` com `erro = 'celular_nao_verificado'`
  (em vez de `sem_contato`) para `reserva_solicitada` e `pagamento_aprovado`.
- `comunicacao/dados-passeio.ts`: `gestor.celularVerificado`. `lembretes.ts` (`enviarWhatsappLembrete`): lembrete D-1/H-3 do gestor
  vira `dispensado` / `celular_nao_verificado`. O e-mail não é afetado.

### 113.3 Estrutura real dos templates na Meta (testada em 02/12/2026)
O envio do aviso de solicitação ao gestor falhou com `#132012 Parameter format does not match` porque o template tem
**cabeçalho IMAGE**, que o código não mandava. Testes reais (RG Contact → número do admin) mostraram a estrutura de cada um;
`templates.ts` agora monta exatamente isto (`cabecalho()` = `https://boatzy.app/images/whatsapp/boatzy-whatsapp-header.jpg`, sempre o
domínio de produção porque a Meta precisa baixar a imagem):

| Template | Cabeçalho imagem | Variáveis | Botão URL |
|---|---|---|---|
| `boatzy_reserva_solicitada_gestor` | sim | 5 | sim |
| `boatzy_reserva_aceita_cliente` | sim | 5 | sim |
| `boatzy_reserva_confirmada_cliente` / `_recusada_cliente` | sim | 3 | sim |
| `boatzy_avaliacao_passeio_cliente` | sim | 2 | sim |
| `boatzy_lembrete_cliente_dia` | sim | 4 | sim |
| `boatzy_lembrete_cliente_d1` | não | 5 | sim |
| `boatzy_lembrete_gestor_d1` | não | 6 | sim |
| `boatzy_lembrete_gestor_dia` | não | 5 | **não** |
| `boatzy_pagamento_confirmado_gestor` | sim | 4 | **não** |

Se a Meta recusar de novo com `#132012`/`#132018`, a estrutura do template na Meta mudou: ajustar o catálogo. Não conferido:
`boatzy_codigo_verificacao` (já funcionava).

### 113.4 Validação
`tsc`, `eslint` e `i18n:verificar` limpos. Estrutura dos templates testada com envios reais (§113.3). **Não exercitado:** o bloqueio
logado no navegador e a troca de número pelo Minha conta.


## 114. Parceiros e indicação na reserva — Fase 1 (08/12/2026)

O cliente informa, ao solicitar a reserva, como conheceu o Boatzy; se for um parceiro, a reserva fica atribuída a ele. O admin
cadastra os parceiros. **A comissão ainda não é calculada** (Fase 2) — a Fase 1 guarda a regra e a atribuição.

### 114.1 Banco — migration `20261208_parceiros_indicacao.sql` (**aplicar no Supabase**)
- **`parceiro`** (extensão da tabela de §25/cupons): `codigo text NOT NULL` (único, `^[BCDFGHJKMNPQRSTVWXZ2-9]{6}$`),
  `gestor_id → users`, `equipe_membro_id → equipe_membro` (ambos `ON DELETE SET NULL`; CHECK: marinheiro exige gestor),
  `comissao_tipo` (`fixa` padrão | `percentual`), `comissao_valor numeric(10,2)` NULL (> 0; ≤ 100 se percentual),
  `pix_tipo_chave`/`pix_chave`/`titular_nome`/`titular_documento` (CHECK: tudo ou nada, mesmas regras de `gestor_recebimento`),
  `observacao`. Índices em `gestor_id` e `equipe_membro_id`.
- **Código**: `gerar_codigo_parceiro()` — 6 caracteres de `BCDFGHJKMNPQRSTVWXZ23456789` (sem vogais, 0 e 1), loop de retry,
  confere contra `parceiro.codigo` **e** `cupom.codigo`. Trigger `parceiro_codigo`: no INSERT **sempre** gera (ignora o valor enviado);
  no UPDATE recusa qualquer mudança. Parceiros antigos (do modal do cupom) recebem código no backfill.
- **`reserva`**: `indicacao_origem` (`parceiro|instagram|facebook|google|outro`), `indicacao_outro` (1–120), `parceiro_id → parceiro`
  **`ON DELETE RESTRICT`**, `parceiro_codigo` (snapshot). CHECKs NULL-safe: `parceiro_id`/`parceiro_codigo` existem se e só se a origem
  é `parceiro`; `indicacao_outro` só com `outro`. Índices parciais em `parceiro_id` e `indicacao_origem`.
- **Comissão padrão global**: `financeiro_config.parceiro_comissao_padrao_tipo` (`fixa` padrão | `percentual`) e
  `parceiro_comissao_padrao_valor numeric(10,2)` NULL (> 0; ≤ 100 se percentual; NULL = não definida). Vale para o parceiro com
  `comissao_valor` NULL. `percentual` **sempre incide sobre a comissão do Boatzy na reserva** (taxa de serviço), nunca sobre o valor do passeio/gestor.
- **Rate limit**: `parceiro_tentativa` (RLS + GRANTs, só `service_role`) e `registrar_tentativa_parceiro(cliente, sucesso)` — mesmo
  desenho de `registrar_tentativa_cupom`: 5 falhas seguidas = bloqueio de 15 min; sucesso zera.
- Validada em PGlite com esquema mínimo: backfill, código imutável/único (303 distintos) e dentro do alfabeto, todos os CHECKs
  (inclui o furo de NULL do Pix, corrigido), `RESTRICT` na exclusão, rate limit. **Não aplicada** no banco do projeto.

### 114.2 Site — `/reservas/novo`
- `_components/IndicacaoReserva.tsx` (client): combobox + campos condicionais; estados do código `ocioso | validando | ok | erro`;
  valida ao completar 6 caracteres, ao sair do campo ou no Enter; descarta respostas atrasadas; sobe o valor ao pai via `onChange`.
  É uma **seção própria** (`<section>` turquesa `bg-turquesa/5`, ícone `Handshake`, título "Indicação (opcional)" + texto "Conte-nos como conheceu o Boatzy. Se foi
  através de algum parceiro, selecione o item abaixo e insira o código do parceiro." — chave `descricao`), montada em `ConfirmarReserva.tsx` **fora do card de valores**,
  logo abaixo dele e acima do termo; aparece também com preço "a combinar" e fica desabilitada durante o envio. O tom turquesa a distingue do cupom (branco/cinza).
- `actions.ts`: `validarCodigoParceiro(codigo)` → `{ ok } | { ok:false, error, bloqueadoAte? }` (exige login; **nunca devolve dados do
  parceiro**). `CriarReservaInput.indicacao?: { origem, codigo?, outro? }`. `resolverIndicacao` roda em `criarReserva` e grava
  `indicacao_origem/_outro/parceiro_id/parceiro_codigo` — a validação é refeita no servidor.
  `buscarParceiroPorCodigo`: normaliza (`normalizarCodigoParceiro`), confere bloqueio (leitura direta de `parceiro_tentativa`), busca
  parceiro **ativo**, chama a RPC de tentativa (formato inválido conta como erro), e recusa **autoindicação** (`parceiro.gestor_id` ou
  `equipe_membro.user_id` = cliente).
- i18n (3 idiomas, `reserva.json`): `ConfirmarReserva.indicacao.*` e `ErrosReserva.indicacao.*`.
- `src/lib/parceiros.ts` (puro): `ORIGENS_INDICACAO`, `ROTULO_ORIGEM_INDICACAO`, `ROTULO_COMISSAO_TIPO`, `INDICACAO_OUTRO_MAX`,
  `CODIGO_PARCEIRO_REGEX`, `normalizarCodigoParceiro`, `codigoParceiroValido`, `resumoComissao`.

### 114.3 Admin — `/administrator/parceiros`
- Item **PARCEIROS** no `AdminSidebar` (após Cupons). Arquivos em `src/app/administrator/(admin)/parceiros/`: `page.tsx` (lista,
  server: busca `nome|codigo`, filtro `status=ativos|inativos`, ordenação, paginação 10/25/50, contagem de indicações via `reserva ( count )`),
  `novo/`, `[id]/editar/`, `_components/AdminParceirosGrid.tsx`, `_components/ParceiroForm.tsx`, `_lib/opcoes-vinculo.ts`
  (gestores = `user_roles.role = 'gestor'`; marinheiros = `equipe_membro` ativo com `funcao = 'marinheiro'`, sem a linha do gestor).
- `actions.ts` (`requireAdmin` devolve o id para auditoria): `criarParceiro(payload)`, `atualizarParceiro(id, payload)`,
  `alternarStatusParceiro(id, ativo)`, `excluirParceiro(id)`. `ParceiroPayload`: `nome`, `gestorId`, `equipeMembroId`, `comissaoTipo`,
  `comissaoValor` (string; vazio = não definida), `pixTipoChave`, `pixChave`, `titularNome`, `titularDocumento`, `observacao`, `ativo`.
  Marinheiro → `gestor_id` = `owner_id` dele (conflito com o gestor escolhido é erro); gestor avulso precisa ter a role; Pix passa por
  `validarRecebimento`. Excluir é recusado com indicações (reserva) ou cupons vinculados.
  Auditoria `parceiro.criar|atualizar|ativar|desativar|excluir` em `financeiro_auditoria` (Pix mascarado).
- `/administrator/reservas/[id]`: card **Indicação** (origem, parceiro com link, código, texto de "Outro"); `Linha.valor` aceita `ReactNode`.
- **Comissão efetiva** (`src/lib/parceiros.ts`, puro): `resolverComissao(parceiro, padrao)` → própria quando `valor ≠ null`, senão o padrão
  (tipo e valor andam juntos), com `origem: 'parceiro'|'padrao'|'nenhuma'`; `exemploComissao`, `BASE_COMISSAO_PERCENTUAL` e
  `REGRA_ABATIMENTO_COMISSAO` (textos fixos dos formulários). `src/lib/parceiros-config.ts` → `getComissaoPadraoParceiro()` (server-only).
  O `ParceiroForm` mostra o padrão global como dica, o exemplo numérico ao vivo e o aviso da base; a lista mostra "· padrão" e "% da comissão do Boatzy".
- **Financeiro → Configurações**: card `ComissaoParceiroCard` + action `salvarComissaoParceiro({ tipo, valor })` (auditoria
  `financeiro_config.comissao_parceiro`; revalida `/administrator/parceiros`).
- `src/types/supabase.ts`: `IndicacaoOrigem`, `ParceiroComissaoTipo`, colunas novas em `parceiro`/`reserva`, tabela `parceiro_tentativa`,
  RPC `registrar_tentativa_parceiro`.

### 114.4 Decisões (08/12/2026)
- Comissão = taxa **fixa** (padrão) ou **porcentagem**, **descontada da comissão do Boatzy**; alerta ao admin quando a comissão do Boatzy
  < comissão do parceiro. Elegibilidade/pagamento como os repasses (pagamento liquidado + passeio realizado + carência), pagamento manual
  por Pix com destaque nos relatórios de repasse. Autoindicação bloqueada. Cupom com parceiro não atribui indicação por ora.
  Marinheiro só aparece para o admin. O cliente vê só "Parceiro encontrado".

### 114.5 Validação e pendências
`tsc`, `eslint` e `i18n:verificar` limpos; migration exercitada em PGlite. **Não exercitado:** o fluxo no navegador (depende da migration
aplicada no Supabase).
- **Fase 2:** implementada — ver §116.
- **Fase 3:** cupom ligado a parceiro; página do gestor com o próprio código (se desejado).
- Base da porcentagem e padrão global: **decididos** (08/12/2026) — ver §114.1 e §114.3.


## 115. Admin responsivo — menu rolável e gaveta em telas menores (08/12/2026)

O menu lateral do `/administrator` tinha largura fixa (260px) e não rolava: com 18 itens, em telas baixas o logo e o "Sair" eram cortados e,
em telas estreitas, ocupava metade da página.
- `src/components/administrator/AdminShell.tsx` (client, novo) — monta o layout do admin (`h-dvh`): estado `menuAberto`, fundo escurecido,
  Esc fecha, trava o scroll da página enquanto a gaveta está aberta. O `(admin)/layout.tsx` (server) só valida a role, calcula `pendentes` e renderiza `AdminShell`.
- `AdminSidebar`: **≥ `lg` (1024px)** coluna fixa de 260px; **< `lg`** gaveta (`fixed`, `-translate-x-full` → `translate-x-0`, `max-w-[85vw]`) com botão fechar;
  fecha ao tocar num item. Cabeçalho (logo) e rodapé ("Sair") são `shrink-0`; **só a lista de itens rola** (`overflow-y-auto`, `min-h-0`).
  Exporta o tipo `FilaAnalise`.
- `AdminHeader`: botão hambúrguer (`lg:hidden`, `aria-label`/`aria-expanded`), padding `px-4 sm:px-8`, título com `truncate`.
- Não exercitado no navegador (exige login de admin); só `tsc` e `eslint`.


## 116. Comissão de parceiros — Fase 2 (08/12/2026)

### 116.1 Banco — migration `20261209_comissao_parceiro.sql` (**aplicar no Supabase**, depois da 20261208)
- `reserva.parceiro_comissao_tipo/valor`: **snapshot** da regra (parceiro ou padrão global) gravado em `criarReserva` (`resolverIndicacao`). Reservas sem snapshot e sem parceiro não geram nada ("só para novas").
- `comissao_parceiro` (reserva_id e pedido_id UNIQUE): `regra_tipo/valor/origem` (`reserva|parceiro|padrao|nenhuma`), `comissao_boatzy` (= `pedido.valor_comissao − valor_desconto`, sem tarifa de gateway), `valor`, `acima_da_comissao`, `bloqueada_motivo` (`autoindicacao`), `ajustado_por/em`, `ajuste_motivo`.
- `parceiro_pagamento` (`numero` identity desde 1001; `status pago|cancelado`; `destino_snapshot` jsonb; `comprovante_key/nome`; campos de cancelamento) e `parceiro_pagamento_item` (índice único parcial em `comissao_id WHERE NOT cancelado`). RLS só service_role + GRANTs.
- Contas: `3.1.04 Comissões de parceiros` (despesa); `1.1.02` renomeada "Banco (repasses a gestores e comissões)"; `lancamento_lote_tipo_valido` aceita `comissao_parceiro`.
- Funções (SECURITY DEFINER, só service_role): `sincronizar_comissoes_parceiro()` (idempotente; cria para pedidos de reserva pagos com parceiro e calcula as "sem regra" quando houver regra), view `comissao_parceiro_situacao` (`paga|bloqueada|cancelada|retida|sem_regra|aguardando_recebimento|aguardando_liberacao|a_pagar`, elegibilidade derivada ao vivo de `pedido_repasse_situacao`), `registrar_pagamento_parceiro(...)` (erros `apenas_admin, metodo_invalido, data_futura, sem_comissoes, parceiro_inexistente, parceiro_sem_pix, comissao_nao_liberada`; lançamento D 3.1.04 / C 1.1.02, `origem_ref = parceiro_pagamento:<id>`), `cancelar_pagamento_parceiro(...)` (estorno), `ajustar_comissao_parceiro(...)` (valor > 0, motivo ≥ 5, recusa comissão já paga).

### 116.2 Admin — `/administrator/financeiro/comissoes` (aba "Parceiros" do Financeiro)
- `page.tsx` + `_lib/consulta.ts` (sincroniza antes de listar; `carregarIndicadores/APagar/Lista/Pagamentos`), `actions.ts` (`registrarPagamentoParceiro`, `anexarComprovanteParceiro`, `cancelarPagamentoParceiro`, `ajustarComissaoParceiro`; todas exigem admin e gravam `financeiro_auditoria` `parceiro_pagamento.*` / `comissao_parceiro.ajustar`).
- Componentes: `FilaComissoes`, `RegistrarPagamentoParceiroModal` (exige confirmação quando há comissão "acima da comissão"), `AjustarComissaoBotao`, `AcoesPagamento`, `AvisoComissoesParceiros` (servidor; usado em Repasses e Relatórios).
- Comprovante: upload reutiliza `/api/administrator/repasses/upload` (pasta `repasses/{parceiroId}/{pagamentoId}/`); leitura em `GET /api/administrator/comissoes/[id]/comprovante` (só admin, URL assinada de 5 min).
- Lista de parceiros: coluna "A pagar" (soma de `a_pagar`) com link para a aba filtrada.
- Rótulos: `SITUACAO_COMISSAO` e `SITUACOES_EM_ABERTO` em `src/lib/parceiros.ts`; `sincronizarComissoesParceiro()` em `src/lib/parceiros-config.ts`.

### 116.3 Validação e pendências
`tsc` e `eslint` limpos; migration exercitada em PGlite (precedência da regra, percentual, alerta, autoindicação bloqueada, idempotência, pagamento/cancelamento, razão balanceado, reembolso). **Não exercitado:** o fluxo no navegador (depende da migration aplicada e de login de admin). Fase 3 segue pendente (cupom ligado a parceiro).


## 117. Reserva pendente no painel: feedback do aceite e conversa antecipada (08/12/2026)
- `agendamentos/[id]/_components/ReservaAcoes.tsx`: ao confirmar/recusar, o estado `enviando` trava os botões (e Voltar) no clique e só é liberado se a action falhar; em sucesso o formulário continua aberto e travado (não volta aos botões iniciais) até o `router.refresh()` trocar o bloco. Rótulos "Enviando…"/"Cancelando…". Evita cliques repetidos durante o refresh.
- `agendamentos/[id]/page.tsx`: o card **Cliente** tem o botão "Conversar com o cliente" (`/painel/clientes/{cliente_id}/chat`) em qualquer status, inclusive antes de aceitar/cancelar. `abrirConversa` já aceita qualquer cliente com reserva no gestor (`clienteVinculadoAoGestor`); sem mudança de banco.

## 118. Calendário de agendamentos: filtro por status com totais (08/12/2026)
`agendamentos/_components/AgendamentosCalendar.tsx`: a legenda (antes no rodapé) virou uma **barra de filtro no topo** do calendário, logo abaixo de Mês/Semana. Cada status é um botão (`role=checkbox`) com o **total do mês exibido** (conta todos os status, marcados ou não). Padrão: Pendente, Aguardando pagamento e Confirmada; os demais só aparecem quando marcados; "Restaurar padrão" aparece quando o filtro difere. O filtro vale para mês, semana e a lista do dia no mobile. A legenda Roteiro/Embarcação ficou na mesma barra (≥ lg). Estado só no cliente (não persiste).
UI: título "Filtrar por status" + dica "Marque para mostrar… mostrando X de 7"; cada status é um botão com **caixa de seleção** (preenchida na cor do status e com ✓ quando ativo; vazia, borda tracejada e texto riscado/apagado quando oculto); links "Mostrar todos" e "Restaurar padrão".

## 119. Equipe do painel: cadastro em página própria (08/12/2026)
`/painel/equipe` passou a ser só a lista em cards (+ cartão "Você (gestor) também conduz?"), com o botão **Novo membro** no cabeçalho (e no estado vazio). O formulário que ficava na lista foi para `/painel/equipe/novo` (`equipe/novo/page.tsx`, usa `MembroForm`; sem embarcação cadastrada mostra o aviso com link para Embarcações). A edição continua em `/painel/equipe/[id]/editar`. Após salvar, ambos voltam para a lista. `NovoMembroForm.tsx` foi removido.

## 120. Taxas em abas e comissão de parceiros centralizada (08/12/2026)
`/administrator/taxas` ganhou abas por `?aba=`: **Taxa de Gestores** (padrão; taxa geral + taxas específicas, como antes) e **Taxas de Parceiros** (`?aba=parceiros`): card `ComissaoParceiroCard` (movido de `financeiro/configuracoes/_components/` para `taxas/_components/`; a action `salvarComissaoParceiro` segue em `financeiro/configuracoes/actions.ts`, agora revalidando também `/administrator/taxas`) + tabela com a comissão aplicada a cada parceiro (própria/padrão, "Não definida" em âmbar) e link Editar. Em **Financeiro → Configurações** ficou só um cartão "Comissão de parceiros" (valor padrão atual + link "Gerenciar taxas de parceiros"), como o da Comissão da plataforma. A auditoria `financeiro_config.comissao_parceiro` continua listada em "Últimas alterações" de Configurações.

## 121. Parceiros: vínculo com busca (combobox) em vez de lista completa (08/12/2026)
O vínculo gestor/marinheiro do cadastro do parceiro deixou de carregar todas as opções num `<select>`. `parceiros/_components/BuscaVinculo.tsx` é um combobox (`role=combobox/listbox`, teclado ↑ ↓ Enter Esc, fecha ao clicar fora) que consulta o servidor ao focar/digitar (atraso de 250 ms, respostas atrasadas descartadas, até 12 resultados, sinalizando "digite para refinar"). A seleção aparece como cartão com botão ✕ para remover.
- Server actions (só admin): `pesquisarGestoresVinculo(q)` e `pesquisarMarinheirosVinculo(q, gestorId)` em `parceiros/actions.ts`, sobre `buscarGestores` (users com role gestor; nome/e-mail) e `buscarMarinheiros` (equipe ativa função marinheiro; nome; restrita à equipe do gestor escolhido) de `_lib/opcoes-vinculo.ts`. `carregarVinculoAtual` traz só os rótulos já salvos na edição.
- Regras mantidas: escolher o marinheiro seleciona o gestor dono; trocar o gestor descarta marinheiro de outra equipe. `ParceiroForm` recebe `gestorInicial/marinheiroInicial` no lugar das listas.

## 122. Painel da equipe — membro vê e responde as reservas das suas embarcações (09/12/2026)

Membro da equipe (§32) com **conta vinculada** entra no painel com o próprio login e vê as reservas do gestor nas
embarcações em que trabalha; pode **aceitar ou recusar** solicitações. Valores, pagamento, cobranças, chat,
relatórios e todos os cadastros continuam só com o gestor. O acesso é **derivado do vínculo** (sem papel em
`user_roles`): desativar, desvincular a conta, desligar o acesso, tirar a embarcação ou excluir o membro corta o
acesso no próximo carregamento.

### 122.1 Banco — migration `20261209b_equipe_acesso_painel.sql` (**aplicar no Supabase antes do deploy**)
- `equipe_membro`: `acesso_painel boolean NOT NULL DEFAULT false` (gestor liberou; vínculos antigos ficam **sem**
  acesso até o gestor liberar), `acesso_liberado_em`, `acesso_aceito_em` (pessoa aceitou), `acesso_recusado_em`.
  Índice único parcial `equipe_membro_owner_user_uniq (owner_id, user_id) WHERE user_id IS NOT NULL AND NOT is_gestor`
  (a migration zera `user_id` das duplicatas antigas, mantendo a ficha mais recente) e `equipe_membro_user_acesso_idx`.
- `reserva`: `respondido_por` (→ users, SET NULL), `respondido_por_membro_id` (→ equipe_membro, SET NULL),
  `respondido_por_nome` (texto congelado) — quem aceitou/recusou (gestor ou equipe).
- `equipe_reservas_visiveis(p_user uuid, p_reserva uuid DEFAULT NULL)` → `(reserva_id, owner_id, equipe_membro_id,
  escalado)`. **Regra única de escopo:** membro com `user_id = p_user`, `owner_id <> p_user`, ativo, não `is_gestor`,
  `acesso_painel` e `acesso_aceito_em` preenchidos; reserva do mesmo `owner_id`; embarcação **vigente** da reserva
  (mesma regra de `resolveEmbarcacaoIdDaReserva`: tipo `embarcacao` → `reserva.embarcacao_id`; `roteiro` →
  `COALESCE(roteiro.embarcacao_id, reserva.embarcacao_id)`) vinculada ao membro **e** ainda do mesmo gestor — ou o
  membro está em `reserva_atendente` (escalado); `COALESCE(data_fim_reserva, data_reserva) >= CURRENT_DATE - 90`.
  Todos os status. `SECURITY DEFINER`, `STABLE`, `timezone = America/Sao_Paulo`; **EXECUTE só `service_role`**
  (recebe o usuário por parâmetro).
- `sou_membro_equipe()` → boolean por `auth.uid()` (vínculo com acesso liberado, aceito ou pendente); EXECUTE
  `authenticated`/`service_role` — usado pelo cabeçalho do site.
- **Sem policy nova em `reserva`**: RLS é por linha e liberaria colunas financeiras pela API. A equipe só lê pelo
  servidor (`supabaseAdmin`) com colunas permitidas.
- `notificacao_tipo_valido` + `equipe_convite` (pessoa, público `cliente`, link `/painel/atendimentos`) e
  `equipe_resposta` (gestor, público `gestor`).

### 122.2 Servidor
- `src/lib/equipe-acesso.ts` (`server-only`): `getVinculosEquipe(userId)`, `reservasVisiveisEquipe(userId, reservaId?)`,
  `reservaVisivelEquipe`, `listarReservasEquipe` (DTO `ReservaEquipeEvento`, compatível com `ReservaEvento`, campos
  financeiros sempre nulos), `getReservaEquipeDetalhe` (DTO `ReservaEquipeDetalhe`: adicionais sem valor, atendentes,
  opções de atendente, conflito de data, `aceiteSoGestor`), `contarPendentesEquipe`, `contatoClienteLiberado`.
- **Dados do cliente (D5):** nome e telefone só com `status ∈ {confirmada, concluida}` e, se `pagamento_exigido`,
  pedido com `pago_em` — evita negociação fora da plataforma. E-mail e CPF/documento nunca.
- `src/lib/resposta-reserva.ts` (`server-only`, **não** é módulo de actions): núcleo de aceitar/recusar movido de
  `agendamentos/actions.ts` — `responderReservaComo(ator, …)`, `definirAtendentesInterno`, `aceitarComPagamento`,
  avisos ao cliente. `AtorResposta = { userId, ownerId, membroId | null, nome }` grava `respondido_por*` e, quando é a
  equipe, avisa o gestor no sino (`equipe_resposta`, chave `gestor:equipe_resposta:<reserva>`). Recusa ignorada se a
  reserva já não está pendente (checagem antes de mexer nos atendentes).
- `agendamentos/actions.ts` (gestor): `confirmarReserva`, `recusarReserva`, `definirAtendentes` agora montam o ator
  do gestor e chamam o núcleo. Só o gestor ajusta atendentes depois do aceite.
- `(equipe)/atendimentos/actions.ts` (equipe): `aceitarConviteEquipe`, `recusarConviteEquipe` (também "sair da
  equipe": desliga `acesso_painel`, avisa o gestor), `confirmarReservaEquipe`, `recusarReservaEquipe`. Cada action
  revalida o vínculo (`reservaVisivelEquipe`); a equipe **não aceita** reserva com preço "a combinar" quando a cobrança
  online está ligada (o valor é do gestor).
- `src/lib/emails/equipe-convite.ts` → `notificarConviteEquipe(membroId)`: aviso no sino do site + e-mail "Ver convite".

### 122.3 Telas
- **Grupo `src/app/painel/(equipe)/`** com layout próprio (não passa pela trava de papel do `(gestao)`): exige login e
  ≥ 1 vínculo liberado (senão `/painel`). `SidebarEquipe` (RESERVAS com badge de pendentes; "Meu painel de gestor"
  se a pessoa também é gestora), `Header modo="equipe"` (sem sino/tutorial), `AtualizarEquipe` (refresh no foco e a
  cada 60 s).
- `/painel/atendimentos`: convites pendentes (`ConvitesEquipe`: Aceitar/Recusar), filtros por gestor/embarcação
  (`?gestor=&embarcacao=`), `AgendamentosVisoes` com `modo={ baseHref: '/painel/atendimentos', equipe: true }`,
  "Sair da equipe" (`SairDaEquipe`), link "Anuncie no Boatzy" → `/painel?solicitar=1`.
- `/painel/atendimentos/[id]`: detalhe só leitura (cliente bloqueado até o pagamento, dados da reserva, adicionais
  sem valor, observação, equipe escalada, "Respondida por …", Google Calendar). Pendente → `RespostaEquipe`
  (aceitar escolhendo atendentes — a própria pessoa pré-selecionada — ou recusar). Fora do escopo → `notFound()`.
- Componentes de agendamentos reaproveitados via contexto `agendamentos/_components/modo.tsx`
  (`ModoAgendamentosProvider`): `baseHref` dos links e, em modo equipe, sem selo de pagamento/cobranças; selo
  "Você está escalado" (`ReservaEvento.escalado`).
- `(gestao)/layout.tsx`: sem papel de gestor e com vínculo → `redirect('/painel/atendimentos')`, exceto com o header
  `x-boatzy-solicitar-gestor` (posto pelo `proxy.ts` em `/painel?solicitar=1`; constante `HEADER_SOLICITAR_GESTOR` em
  `painel-destino.ts`). Gestor com vínculo em outra equipe vê "PAINEL DA EQUIPE" na `Sidebar` (`temEquipe`).
- Gestor: `MembroForm` ganhou "Permitir acesso ao painel da equipe" (só com conta; padrão ligado ao escolher uma
  conta) e a situação do convite; `EquipeGrid` mostra "Acesso ao painel ativo" / "Convite ao painel pendente";
  detalhe da reserva mostra "Respondida … por Fulano [equipe]".
- `criarMembro`/`atualizarMembro`: payload `acessoPainel`; bloqueiam vincular a própria conta; trocar a conta ou
  desligar zera o aceite; ligar/trocar conta envia novo convite (`after`). `23505` em `equipe_membro_owner_user_uniq`
  → "Esta conta já está vinculada a outro membro da sua equipe."
- `buscarUsuarioParaVincular` **endurecida**: só e-mail completo (ilike sem curingas) ou CPF completo válido; exclui a
  própria conta; até 3 resultados; devolve nome + e-mail mascarado (sem CPF).
- Site: `layout/Header.tsx` chama `sou_membro_equipe()`; quem é só equipe vê "Painel da equipe"
  (`Navegacao.painelDaEquipe` em pt-BR/en-US/es) → `/painel/atendimentos`.

### 122.4 Testes
- `supabase/scripts/testes_acesso_equipe.sql` (BEGIN … ROLLBACK, dados reais + ficha de teste): A01/A03 escopo
  exato, A02/A12 nada fora do gestor/embarcação, A06 janela, A07 desligado/pendente, A08 inativo, A09
  desvinculado, A10/D4 escalado sem embarcação, A13 gestor de si mesmo, A16 conta duplicada, A14 permissões,
  B03 filtro por reserva, B06 sem policy de equipe em `reserva`, A15 timezone.
- Roteiro manual (navegador, depois da migration): login do membro → `/painel/atendimentos`; rotas do gestor
  redirecionam; detalhe de reserva de outra embarcação = 404; HTML sem valores/CPF/e-mail; aceitar/recusar grava
  "Respondida por" e avisa o gestor; preço a combinar bloqueia o aceite da equipe; cliente aparece só após pagamento;
  desligar o acesso / desativar / tirar embarcação corta na hora; gestor que também é equipe alterna entre os painéis.


## 123. SEO — indexação, dados estruturados e páginas-pilar de passeio de lancha (09/12/2026)

Objetivo: o site público ser encontrado no Google/Bing e compartilhado bem no Facebook/Instagram/WhatsApp para
"passeio(s) de lancha", "passeio de lancha em Florianópolis/Floripa", "… em Santa Catarina", "lanchas",
"diversão em Floripa", "aluguel de lancha Florianópolis". Domínio canônico **`https://boatzy.app`** (sem www).

### 123.1 Rastreamento — `src/app/robots.ts`, `src/lib/seo-rotas.ts`, `src/proxy.ts`
- `robots.txt`: `Allow: /`; `Disallow` para `ROTAS_PRIVADAS` (`/api/`, `/painel`, `/administrator`, `/auth/`,
  `/entrar`, `/recuperar-senha`, `/redefinir-senha`, `/verificar-celular`, `/minha-conta`, `/minhas-reservas`,
  `/minhas-conversas`, `/favoritos`, `/notificacoes`, `/pagar/`, `/cobrancas/`, `/reservas/`, `/boats/` — página
  de demonstração com dados fictícios), `/*/chat` e `/*?hero=`; `Sitemap: https://boatzy.app/sitemap.xml`.
- Proxy: `ehRotaPrivada(pathname)` → header `X-Robots-Tag: noindex, nofollow` (reforço do robots.txt).
- `/embarcacoes/[id]` redireciona com **308** (`permanentRedirect`) para `/embarcacoes/[id]/roteiros`.

### 123.2 Sitemap — `src/app/sitemap.ts` (`revalidate = 3600`)
Home, `/passeio-de-lancha/<regiao>`, `/buscar`, `/experiencias`, `/passeios/<slug>` (do banco, com `lastModified` e
imagens — §131.5), `/vendas`, institucionais e o
catálogo vivo: roteiros `ativo` (`/roteiros/<id>`, `lastModified = updated_at`, até 5 imagens — image sitemap),
embarcações `status = 'ativo'` (`/embarcacoes/<id>/roteiros`), anúncios `anuncio_venda.status = 'ativo'`
(`/vendas/<id>`) e operadores com página pública (`listarOperadoresPublicos()` em `src/lib/operador.ts`, mesma regra
de `getOperadorPublico`).

### 123.3 Metadados e JSON-LD
- `src/lib/seo.ts`: `SITE_URL` (`NEXT_PUBLIC_SITE_URL` || `https://boatzy.app` — **não** usa `NEXT_PUBLIC_APP_URL`),
  `urlAbsoluta`, `resumirTexto(texto, max=155)`, `REDES_SOCIAIS`/`perfisSociais()` (env `NEXT_PUBLIC_*_URL`),
  `metadadosPagina({ titulo, descricao, caminho, imagem?, tipo?, indexar? })` → `title.absolute`, description,
  `alternates.canonical`, Open Graph completo (siteName, locale, url, imagem 1200×630) e Twitter
  `summary_large_image`. Toda página pública usa esse helper (o Next não mescla `openGraph` do layout).
- Layout raiz: `metadataBase`, título/descrição/keywords (`Metadados.raiz`), `robots` (googleBot
  `max-image-preview: large`), OG/Twitter com `/images/og/boatzy.jpg`, `verification` (Google, Meta
  `facebook-domain-verification`, Bing `msvalidate.01`) e `facebook.appId` — tudo por env (§123.7). Sem canonical no
  layout (seria herdado por todas as páginas).
- `src/components/seo/JsonLd.tsx` (escapa `<`) + `src/lib/seo-schema.ts`: `schemaOrganizacao` (logo, areaServed
  Florianópolis/SC, `sameAs`), `schemaSite`, `schemaBreadcrumb`, `schemaFaq`, `schemaListaItens`, `schemaArtigo`,
  `schemaRoteiro` (`Product` + `additionalType TouristTrip`, `Offer` com `preco_minimo_cliente` em BRL,
  `AggregateRating` e até 5 `Review` com só o primeiro nome do autor — apenas avaliações aprovadas exibidas na página).
- Onde aparece: raiz (Organization + WebSite), `/roteiros/[id]` (Product + Breadcrumb), `/embarcacoes/[id]/roteiros`
  (Breadcrumb + ItemList dos roteiros), `/passeio-de-lancha/<regiao>` (Breadcrumb + FAQPage + ItemList),
  `/passeios/<slug>` (Article + Breadcrumb), `/experiencias` (ItemList).
- Títulos dinâmicos (namespace `SeoPaginas` em `messages/*/passeio-de-lancha.json`):
  roteiro `"{nome} — Passeio de {tipo} em {cidade} | Boatzy"` (descrição = prefixo + descrição do roteiro, imagem
  principal como og:image; `getRoteiroMeta` com `React.cache`), embarcação, anúncio de venda, `/buscar` (canonical
  sem filtros; `?tipo=embarcacao` tem título e canonical próprios). Roteiro/embarcação/anúncio inexistente →
  `robots: { index: false }`.

### 123.4 Páginas-pilar — `src/app/passeio-de-lancha/[regiao]/page.tsx`
- Config em `src/lib/passeio-de-lancha.ts` (`REGIOES_LANCHA`: `florianopolis` filtra `municipios.nome =
  'Florianópolis'`; `santa-catarina` filtra UF `SC`; `imagem` OG, `imagemHero`). Os guias de destino vêm do banco
  (`experiencia.regioes_pilar`, §131.4) — `destinos` saiu da config em 18/12/2026. `generateStaticParams`
  + `dynamicParams = false` (região desconhecida → 404).
- Conteúdo: hero com H1, trilha visível, "a partir de" (menor `preco_minimo_cliente` dos roteiros listados),
  grade de roteiros (`getRoteirosParaSeo` em `src/lib/roteiros-seo.ts` + `GradeRoteiros` em
  `src/components/passeios/`), texto editorial, "como reservar" (3 passos), guias de destino, FAQ em `<details>`
  (mesmo texto do FAQPage), CTA e link para a outra região. Textos: `PasseioDeLancha.{comum,florianopolis,santa-catarina}`.
- Home: `PasseiosLanchaSection` (namespace `SecaoLanchaHome`) com texto e links internos para as páginas-pilar e
  os 5 guias; H1 da home = `Hero.sobretitulo` ("Passeios de lancha em Florianópolis com reserva 100% online").
- Rodapé: links "Passeio de lancha em Florianópolis / Santa Catarina" em Explorar.

### 123.5 Guias de destino — `src/app/passeios/[slug]/page.tsx`
> **18/12/2026:** os guias saíram das páginas fixas (`_components/Artigo.tsx`, `src/lib/passeios.ts`,
> `TERMOS_DESTINO`) e passaram a ser matérias do banco, editadas no admin — ver **§131**. URLs, título focado na busca,
> `og:type article`, imagem `/images/og/<slug>.jpg`, Article + Breadcrumb e os 3 roteiros relacionados continuam,
> agora com datas, palavras-chave, destino estruturado, vídeos e FAQ (§131.5).

### 123.6 Idioma para robôs — `src/i18n/config.ts` (`ehRobo`), `src/i18n/request.ts`
User-agent de buscador/pré-visualização (Googlebot, Bingbot, facebookexternalhit, WhatsApp, Telegram, Applebot,
GPTBot, PerplexityBot…) recebe sempre **pt-BR**, independentemente de `Accept-Language` — o idioma não vai na URL,
então a versão indexada/compartilhada é a do público principal. Humanos seguem a regra do §94.2.

### 123.7 Imagens e variáveis
- `public/images/og/*.jpg`: 1200×630, 130–210 KB (boatzy, 5 destinos) — geradas das fotos do site.
- Env (todas opcionais, `.env.example`): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`,
  `NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION`, `NEXT_PUBLIC_FACEBOOK_APP_ID`,
  `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_FACEBOOK_URL`, `NEXT_PUBLIC_YOUTUBE_URL`, `NEXT_PUBLIC_TIKTOK_URL`.
  Sem URL de rede social, o ícone do rodapé não aparece (antes eram links `#`). Padrões no código (`REDES_SOCIAIS` em
  `src/lib/seo.ts`, sobrescrevíveis pela env): Instagram `https://www.instagram.com/boatzy.app` e Facebook
  `https://www.facebook.com/profile.php?id=61596435144822` — ícones no rodapé (nova aba) e `sameAs` da Organization.

### 123.8 Ícones do site (favicon) — `src/app/` (09/12/2026)
- Ícone oficial: "B" com lancha e ondas em degradê `#0E2F4F → #17B5B0` (arte enviada pelo dono do produto).
- `src/app/icon.svg`: o SVG original com `viewBox` recortado para quadrado (`53.7 42 150 150`), para o símbolo ocupar
  a aba inteira → `<link rel="icon" type="image/svg+xml" sizes="any">`.
- `src/app/favicon.ico`: 16, 32 e 48 px gerados do SVG (fallback para Safari antigo e para o Google, que pede
  múltiplos de 48 px) → `<link rel="icon" sizes="48x48">`.
- `src/app/apple-icon.png`: 180×180, fundo branco e 20 px de respiro (o iOS pinta a transparência de preto).
- `src/app/icon.png` (ícone antigo) removido. Para trocar o ícone de novo, substitua `icon.svg` e gere `.ico`/`apple-icon`
  a partir dele com o `sharp`, que já está no projeto.

### 123.9 Logos por área (09/12/2026)
| Área | Arquivo | Uso |
|---|---|---|
| `/painel` (landing, topo) | `public/images/logo-horizontal-barco-creme.svg` (459×130, `#FBF7EF`) | `h-8 sm:h-9` sobre o hero marinho |
| Rodapé (`Footer`: home, `/painel`, demais) | `public/images/logo-horizontal-branco-degrade.svg` (texto branco + esteira em degradê; `viewBox 38.5 32.5 299 100.25`) | `h-10` |
| `/administrator/login` (foto) | `public/images/logo-horizontal-barco-amarelo.svg` (459×130, `#FFC844`) | `h-12` + `drop-shadow`, com faixa em degradê marinho no topo da foto para contraste |
| `/administrator/login` (formulário) | `public/images/logo-icone-quadrado-nome-degrade.svg` (441×129, ícone quadrado + nome em degradê `#0E2F4F → #17B5B0`) | `h-11`, direto no fundo branco |
| `AdminSidebar` | `logo-horizontal-barco-amarelo.svg` | dentro de uma placa `bg-marinho` arredondada (`h-7`): amarelo direto no branco não tem contraste |

`logo-white.png` e `logo.png` deixam de ser usados na administração (`logo.png` segue nas telas do cliente e no JSON-LD).

---

## 124. Desconto global no Pix (10/12/2026)

PRD §6.6 ("Desconto global no Pix"). O admin define um % de desconto para quem paga com Pix. O desconto é **pago pelo Boatzy**:
sai da comissão, como o cupom (D7). Vale **só no pedido da reserva**; a cobrança avulsa não tem desconto global, porque o
gestor ajusta o total. Modelo igual ao dos juros do cartão (§109), com o sinal trocado: o **pedido continua com o preço normal**
(= cartão à vista), e o desconto é congelado na **tentativa** Pix.

```
pagamento.valor = pedido.valor_total − pagamento.valor_desconto_pix + pagamento.valor_juros
```

### 124.1 Banco — migration `20261210_desconto_pix.sql` (idempotente, sem tabela nova)

- `forma_pagamento.desconto_percentual numeric(5,2) NOT NULL DEFAULT 0`. CHECK `forma_pagamento_desconto_valido`:
  entre 0 e 30, e diferente de 0 só no `pix`.
- `pagamento.desconto_pix_percentual numeric(5,2)` e `pagamento.valor_desconto_pix numeric(12,2)` (default 0). CHECK
  `pagamento_desconto_pix_valido`: valores ≥ 0, percentual ≤ 30 e diferente de 0 só em `forma_pagamento = 'pix'`.
- Plano de contas: `3.1.05 Desconto Pix concedido` (despesa). O código `3.1.04` já é "Comissões de parceiros".
- `lancar_recebimento_pagamento` (recriada a partir de 20261125) ganha `D 3.1.05 valor_desconto_pix` quando > 0. O
  lançamento continua fechando: débitos = líquido + tarifa + cupom + desconto Pix = itens + comissão + juros = créditos.
- `demonstrativo_gestores` (recriada a partir de 20261126): a coluna `desconto` soma `3.1.02` + `3.1.05`.
- `sincronizar_comissoes_parceiro` (recriada a partir de 20261209 §5): base =
  `comissão − cupom − max(valor_desconto_pix)` da tentativa `confirmado|recebido` (D3).
- Tipos em `src/types/supabase.ts`: `forma_pagamento.desconto_percentual` e os dois campos de `pagamento`.
- Aplicar **antes** do deploy. Sem a migration, `getDescontoPixPercentual()` devolve 0, mas o checkout lê `forma_pagamento.*`
  e grava as colunas novas no insert do `pagamento`, e esse insert falharia.

### 124.2 Regra pura — `src/lib/pagamentos/valores.ts`

- `DESCONTO_PIX_MAXIMO = 30`.
- `calcularDescontoPix({ valorTotal, percentual, comissaoDisponivel })` → `DescontoPix { percentual, valor, totalPix, limitado }`:
  `valor = min(round2(total × %), comissaoDisponivel, total − VALOR_MINIMO_COBRANCA)`. Quando o valor dá 0, o retorno tem
  `percentual: 0` (sem oferta).
- `descontoPixDoPedido(pedido, percentual)`: pedido `avulso` → sem desconto; reserva → `comissaoDisponivel =
  valor_comissao − valor_desconto`.
- A mesma função é usada no checkout (servidor e cliente), no card do roteiro, na solicitação, na prévia do gestor, nos
  e-mails e na configuração do admin (exemplo).

### 124.3 Configuração e leitura — `src/lib/financeiro/config.ts` + admin

- `getDescontoPixPercentual()`: o percentual **para exibir** nas telas. Devolve 0 se o Pix está inativo, se
  `financeiro_config.exigir_pagamento = false` ou em caso de erro.
- Admin → Financeiro → Configurações (`FormasPagamentoCard` → `DescontoPix`):
  - campo do desconto, com exemplo pela taxa geral e aviso de taxas que não cobrem o desconto inteiro
    (`d > t/(100+t)·100`; a página passa `taxaGeral` e `taxasProprias`);
  - a ação `salvarFormaPagamento` recebe `descontoPercentual` (só Pix, 0–30, no máximo 2 casas);
  - auditoria `forma_pagamento.desconto` ("Desconto no Pix alterado") quando o percentual muda;
  - `revalidatePath('/', 'layout')` para os selos públicos.

### 124.4 Checkout — `src/lib/pagamentos/checkout.ts`

- `FormaPermitida.desconto: DescontoPix | null` (só no Pix, só na reserva, só com `valor > 0`). Novo tipo `PedidoFormas`
  (`valor_total`, `avulso?`, `valor_comissao?`, `valor_desconto?`); sem comissão informada, não há desconto.
- `PedidoCheckout` ganhou `valor_comissao` e `valor_desconto`.
- `iniciarPagamento`:
  - no Pix com desconto, `valorCobrado = desconto.totalPix`, usado na cobrança do Asaas, no `pagamento.valor`, nos
    movimentos `criacao`/`falha_criacao` e no `pedido_evento('cobranca_gerada')` (`valor`, `desconto_pix`,
    `desconto_pix_percentual`);
  - grava `valor_desconto_pix` e `desconto_pix_percentual` (snapshot);
  - a cobrança pendente só é reaproveitada se o **valor** também for igual (desconto alterado → cancela e cria outra).
- `PixParaPagar.valor`: valor do QR.
- `retomarPixPendente(pedidoId, valorEsperado?)` devolve `null` se o QR pendente tem outro valor; o cliente gera um novo.
- Cartão (`cartao.ts`, Pagar.me) não muda: `desconto` é sempre `null` fora do Pix.
- O webhook do Asaas grava `pagamento.valor = cobranca.value`, que já é o valor com desconto, sem conflito.

### 124.5 Telas

| Tela | O que mudou |
|---|---|
| `CheckoutPagamento` + `OfertaPix` (novo) | Pix pré-selecionado quando há desconto. Botões com selo "−X%" e preço por forma. `OfertaPix`: com Pix selecionado, mostra o comparativo valor normal (riscado) × Pix (economia) × cartão (à vista e máximo parcelado via `valorParcelado`); com cartão selecionado, vira o lembrete com o atalho "Pagar com Pix". CTA "Pagar R$ Y com Pix". Cabeçalho com o valor do Pix e o normal riscado. No QR: "Desconto Pix de R$ Z já aplicado". GA4: `add_payment_info.value` = valor da forma + `discount`; novo evento `pix_oferta_trocou`. |
| `/reservas/[id]/pagar` | Formas com comissão e cupom do pedido. Resumo com a linha "No Pix (X% off)". Pago: "Desconto Pix (X%)" e "Total pago" pela tentativa. `purchase.value` = valor pago + `discount`. |
| `/cobrancas/[id]` | Sem mudança de regra: avulsa nunca tem desconto. |
| `/minhas-reservas` (`CartaoReserva`) | Prop `descontoPixPercentual` (lido uma vez na página). Botão "Pagar R$ Y no Pix" + selo "X% off no Pix · valor normal". Valor do card pago = valor da tentativa confirmada. |
| `/minhas-reservas/[id]` (`DetalheReserva`) | Valores: linha "Desconto Pix" + "Total pago" (pago) ou "No Pix (X% off)" (aguardando). `StatusPagamento` com botão "Pagar R$ Y no Pix". Comprovante: linha "Desconto Pix (X%)". |
| `/roteiros/[id]` (`BookingCard`) | Selo "Até X% off pagando com Pix" no cabeçalho; com a data escolhida, a linha "No Pix (X% off)" abaixo do total. |
| `/reservas/novo` (`ConfirmarReserva`) | "Pagando com Pix após o aceite: R$ Y (X% off)", já com o cupom. |
| Painel `/painel/agendamentos/[id]` | Prévia do aceite (`ReservaAcoes`, `descontoPixPercentual`): "Se pagar no Pix". Card Pagamento: "Cliente pagou (Pix)" ou "(R$ Y no Pix)", com a nota de que o valor do gestor não muda. |
| Admin `/administrator/pedidos` | `PagamentoLinha.valor_desconto_pix/desconto_pix_percentual`. Indicadores: `descontosPix`; `pagos.valor` = Σ (total − desconto Pix); `comissaoLiquida` − desconto Pix (a margem herda). Grid com a linha "− desc. Pix · pagou". Exportação: "Desconto Pix (%)", "Desconto Pix (R$)", "Total cobrado no gateway" = total − desconto + juros. |
| Admin `/administrator/pedidos/[id]` | Tentativa: "Valor cobrado (com desconto Pix)", "Valor do pedido", "Desconto Pix". Resumo: "Desconto Pix" + "Cliente pagou (Pix)". Resultado: receita = comissão − cupom − desconto Pix. Linha do tempo: "com desconto Pix de R$ …". |
| Admin relatórios | `detalhePedidosPeriodo` lê `valor_juros` e `valor_desconto_pix` da tentativa. A exportação usa essas colunas (corrige "juros = cobrado − total") e ganhou "Desconto Pix (R$)". Demonstrativo: "Descontos (cupom + Pix)". |

### 124.6 E-mails e comunicações

- `emailPagamentoPendente({ …, ofertaPix })`: parágrafo `pendente.ofertaPix` + linha `rotulos.noPix`. Chamado com
  `descontoPixDoPedido(...)` no aceite (`resposta-reserva.ts`) e no reenvio pelo admin (`reenviarEmailPedido`).
- `emailPagamentoConfirmado`: `DadosPedidoEmail.pago` (vindo de `dadosParaEmail`/`baseEmailPedido`) → linha
  `rotulos.descontoPix` + "Total pago" com o valor cobrado.
- `contextoEmailCliente` ganhou `numero()`.
- `carregarDadosPasseio` (lembretes): `pagamento.valorTotal` = valor da tentativa confirmada quando pago pelo Boatzy.
- WhatsApp "aceita — pague até…": inalterado. O template aprovado pela Meta não tem campo para o desconto.

### 124.7 i18n (pt-BR, en-US, es)

`Pagamento.ofertaPix.*` (reserva.json), `MinhasReservas.pagarPix` / `ofertaPix` (minhas-reservas.json),
`Reservar.pix.*` (roteiro.json), `EmailPagamento.rotulos.noPix` / `descontoPix` e `EmailPagamento.pendente.ofertaPix`
(comunicacoes.json), e a FAQ `Ajuda.faq.pagamento.resposta` (institucional.json).

### 124.8 Pendências

- Aplicar a migration no Supabase. Validar no sandbox: Pix com desconto → webhook → `lancar_recebimento_pagamento`
  fechando (débito = crédito) → demonstrativo e detalhe por pedido.
- ~~Estorno contábil (Fase 2): reverter também a conta 3.1.05~~ — feito no estorno do reembolso (§129).
- Selo nos cards de busca/home: não incluído.

## 125. Políticas de cancelamento — Fase A (17/12/2026)

PRD §6.18. Plano e decisões (D1–D27) em `docs/planejamento-cancelamento.md`. Fase A = cadastro, atribuição, política
efetiva e política congelada na reserva. **Não** há exibição ao cliente (Fase B), reembolso (Fase C) nem remarcação
(Fase D). Sem a migration aplicada, as leituras devolvem vazio e tudo segue como antes (a reserva só grava a política
quando há uma).

### 125.1 Banco — migration `20261217_politicas_cancelamento.sql` (idempotente)

- `politica_faixas_validas(jsonb) → boolean` (IMMUTABLE): array de 1–6 objetos `{antecedencia_horas int 0–8760,
  percentual 0–100 (2 casas)}`, antecedência estritamente decrescente, percentual não crescente, última com 0h.
- **`politica_cancelamento`**: `id`, `codigo` (único, `^[a-z0-9_]{2,40}$`, fixo), `nome`, `nome_en`, `nome_es`, `ordem`,
  `ativa`, `padrao` (índice único parcial: uma só), `comprimento_minimo_pes numeric(5,2)`, `liberada_em_pico`,
  `versao_vigente_id` (FK `politica_versao_vigente_fkey`), `criado_por/em`, `atualizado_por/em`. CHECK: padrão é ativa
  e sem requisito.
- **`politica_cancelamento_versao`** (imutável — trigger `politica_versao_imutavel` bloqueia UPDATE/DELETE):
  `politica_id`, `numero` (único por política), `nome`, `faixas jsonb` (CHECK válidas), `arrependimento_horas` (0–168,
  default 24), `arrependimento_antecedencia_horas` (default 48), `permite_credito boolean NULL` (null = não mencionado),
  `descricao_regra`, `descricao_usuario` (10–1000), `descricao_usuario_en/es`, `publicada_em/por`.
- Seed: Flexível (ordem 1, crédito null, antecedência do arrependimento 48h), **Moderada** (ordem 2, padrão, crédito
  false), Rígida (ordem 3, 36 pés, liberada em pico, antecedência 168h). Regras idênticas à tabela do PRD.
- **`periodo_pico`**: `nome`, `data_inicio`, `data_fim`, `ativo`, auditoria; CHECK fim ≥ início e ≤ 60 dias; EXCLUDE
  gist `periodo_pico_sem_sobreposicao` (daterange `[]`) entre ativos. Seed de 3 períodos (revisar).
- **`embarcacao`** + `politica_cancelamento_id` (NOT NULL, backfill com a padrão), `politica_pico_id`,
  `politica_solicitada_id`, `politica_solicitada_em`, `comprimento_conferido_em`, `comprimento_conferido_por`.
  Triggers: `embarcacao_politica_padrao_trg` (BEFORE INSERT: sem política → padrão) e
  `embarcacao_comprimento_conferencia_trg` (BEFORE UPDATE OF comprimento/unidade: limpa a conferência; política atual
  com requisito vira `politica_solicitada_id` e a embarcação passa para a padrão).
- **`roteiro`** + `politica_cancelamento_id` (null = herda da embarcação), `politica_pico_id`; CHECK
  `roteiro_politica_pico_coerente` (pico só com política própria).
- **`reserva`** + `politica_versao_id`, `politica_prazos jsonb`, `inicio_passeio_em`, `periodo_pico_nome`,
  `arrependimento_ate`, `politica_termo_id` (FK `termos_uso_plataforma`), `politica_aceita_em` (Fase B).
  `politica_prazos = { faixas: [{antecedencia_horas, percentual, ate|null}], arrependimento: {horas,
  antecedencia_horas}, permite_credito }`.
- `notificacao_tipo_valido` + `'politica_cancelamento'`.
- RPC **`salvar_politica_cancelamento(p_id, p_politica jsonb, p_regras jsonb, p_admin) → {id, versao_id, numero,
  nova_versao}`**: cria/atualiza; nova versão só quando nome, regras ou textos mudam; marcar como padrão desmarca a
  anterior na mesma transação. Erros: `faixas_invalidas`, `padrao_invalida`, `politica_nao_encontrada`,
  `padrao_sem_substituta`, `desativar_pelo_fluxo`, `codigo_duplicado`.
- RPC **`desativar_politica_cancelamento(p_id, p_substituta, p_admin) → uuid[]`** (gestores afetados): move embarcações e
  passeios para a substituta (ativa, sem requisito); pico vai para a substituta se ela for liberada em pico, senão
  NULL; pedidos pendentes dela caem. Erros: `politica_nao_encontrada`, `ja_inativa`, `padrao_nao_desativa`,
  `substituta_invalida`, `substituta_com_requisito`.
- RPCs: SECURITY DEFINER, EXECUTE só `service_role`. Tabelas novas: RLS + GRANTs (AGENTS.md), policies
  `service_role_all` e `public_select`. Validada em PGlite (30 cenários).

### 125.2 Regras puras — `src/lib/cancelamento/`

- `regras.ts`: tipos (`Faixa`, `RegrasPolitica`, `VersaoPolitica`, `Politica`, `PeriodoPico`, `PrazosPolitica`,
  `EmbarcacaoPolitica`, `PoliticaEfetiva`, `OpcaoPolitica`); `erroFaixas` (mesmas regras do banco), `faixasDeJson`,
  `hhmm`, `horarioSaidaValido`, `inicioDoPasseio(data, horario)` (−03:00; sem horário = 00h), `calcularPrazos`,
  `faixaNoInstante` (limite inclusivo), `cancelamentoGratisAte`, `calcularArrependimentoAte(pagoEm, inicio, arr)` =
  min(pagoEm + horas, início − antecedência) ou null, `periodoPicoDaData`, `diasDePicoPorAno`, `situacaoRequisito`
  (`livre|cumpre|falta_conferir|abaixo|sem_embarcacao`, via `comprimentoEmPes` de `src/lib/comprimento.ts`,
  1 pé = 0,3048 m), `politicaPadrao`, **`resolverPoliticaEfetiva({passeio, embarcacao, politicas, periodos, dataISO})`**
  (própria do passeio ?? da embarcação → na data de pico, a de pico escolhida → requisito/ativa, senão a da embarcação e
  por fim a padrão, com `ajuste`), `opcoesDePolitica(politicas, embarcacao, {noPasseio})`, `politicasDePico`.
- `descricao.ts`: `descricaoRegra(regras, idioma)` (pt-BR reproduz a tabela; en-US e es), `descricaoArrependimento`,
  `textoAntecedencia` (dias quando ≥ 72h e múltiplo de 24), `nomePolitica`, `descricaoParaUsuario` (fallback para a
  regra no idioma).
- `server.ts` (server-only): `carregarPoliticas()` e `carregarPeriodosPico()` (React `cache`), `politicaEfetivaDoRoteiro`,
  `termoPoliticaVigenteId`, **`snapshotPoliticaReserva(roteiroId, dataISO)`**, `prazosDeJson`, **`gravarArrependimento
  (reservaId, pagoEm)`**, `usoDasPoliticas`, `contarConferenciasPendentes`, `dadosConferenciaEmbarcacao`,
  `listarConferenciasPendentes`, **`aplicarPoliticaEmbarcacao(id, {politicaId, picoId})`** (requisito não conferido →
  pedido; abaixo do mínimo → erro; manter a atual descarta pedido pendente), **`validarPoliticaRoteiro(embarcacaoId,
  escolha|null, atual)`**, `dadosCancelamentoEmbarcacao(id|null)`, `dadosCancelamentoRoteiro(ownerId, roteiroId|null)`.

### 125.3 Reserva e pagamento

- `criarReserva` (`src/app/reservas/novo/actions.ts`): `snapshotPoliticaReserva(roteiroId, data)` espalhado no insert
  (`politica_versao_id`, `politica_prazos`, `inicio_passeio_em`, `periodo_pico_nome`, `politica_termo_id`). Diárias:
  vale a data de início (D15).
- `confirmarPedidoPago` (`src/lib/pagamentos/pedidos.ts`): depois de confirmar a reserva, `gravarArrependimento
  (reservaId, pagoEm)` → `reserva.arrependimento_ate` (nunca lança).
- Termos: identificador fixo `politica_cancelamento` (`src/lib/termos/identificadores.ts`, público `todos`); a versão
  publicada vai em `reserva.politica_termo_id`.

### 125.4 Admin — `/administrator/cancelamento`

- Menu **CANCELAMENTO** (`AdminSidebar`, ícone `CalendarX2`); `FilaAnalise` + `'conferencia_comprimento'` com contagem no
  layout (`contarConferenciasPendentes`).
- Rotas: `/` (cards das políticas com uso), `/nova`, `/[id]` (form + versões + `DesativarPolitica`), `/pico`
  (`PeriodosPico`), `/conferencias` (`ConferenciaComprimentoCard` por pedido). Abas em `CancelamentoAbas`.
- `PoliticaForm` (cliente): faixas em horas/dias, arrependimento, crédito tri-estado, requisito e pico, nomes e
  descrições pt/en/es (sincronizadas com a regra até serem editadas), regra gerada nos 3 idiomas e simulador.
  `ui.tsx` (SectionCard/Field/inputCls) sem estado, usado por páginas e formulários.
- Actions (`cancelamento/actions.ts`, `exigirAdmin`): `salvarPolitica` (regra sempre gerada por `descricaoRegra`;
  auditoria `politica_cancelamento.criar|atualizar`; nova versão em política existente → `after()`
  `notificarPoliticaAlterada`), `desativarPolitica` (auditoria `.desativar`; `notificarPoliticaDesativada`),
  `salvarPeriodoPico`/`excluirPeriodoPico` (auditoria `periodo_pico.*`; 23P01 = sobreposição),
  `decidirConferenciaComprimento(embarcacaoId, aprovar, motivo?)` (guarda otimista em `politica_solicitada_id`;
  auditoria `.conferencia_aprovada|recusada`; `notificarConferenciaComprimento`).
- `ConferenciaComprimentoCard` (`src/components/administrator/`) também na revisão `/administrator/embarcacoes/[id]`.
- Avisos (`src/lib/emails/politica-cancelamento.ts`): sino `tipo = 'politica_cancelamento'` (chave
  `gestor:politica:…`, 23505 = já avisado) + e-mail (`montarEmailHtml`). `VISUAL_NOTIFICACAO` com ícone `ShieldCheck`.

### 125.5 Painel do gestor

- `SeletorPolitica` (`src/components/painel/cancelamento/`): modos `embarcacao` e `passeio` (`herdar`), opções de
  `opcoesDePolitica`, política atual descontinuada continua selecionável, toggle de pico com próximas datas.
  Exporta `ValorPolitica`, `DadosCancelamentoForm`, `DadosCancelamentoRoteiro`, `EmbarcacaoComPolitica`,
  `resumoPolitica`, `avisoEscolha`, `valorInicialRoteiro`, `politicaDaEmbarcacao`.
- Embarcação: `ETAPAS_EMBARCACAO` + `cancelamento` (índice 5; revisão 6); `revisaoEmbarcacao({politica})`;
  rascunho v2 (`politica`). `EditarEmbarcacaoForm`/`NovaEmbarcacaoForm` recebem `cancelamento`; a conferência só vale
  se o comprimento do form não mudou. Gravação: action `atualizarPoliticaCancelamento(embarcacaoId, escolha)`
  (`[id]/editar/actions.ts`) chamada depois de gravar o comprimento (no novo, depois de criar). Admin usa o mesmo form.
- Passeio: `ETAPAS_ROTEIRO` + `cancelamento` (índice 5; revisão 6); `revisaoRoteiro({politica})` e horário de saída
  obrigatório no checklist; rascunho v2. Payload `politica?: {politicaId, picoId} | null` (null = herda; ausente = não
  mexe) validado por `validarPoliticaRoteiro`. **`horario_saida` obrigatório** em `criarRoteiro`/`atualizarRoteiro`
  (`horarioSaidaValido`, HH:MM 00:00–23:59) e no form (`required`). Sem constraint no banco: legados contam 00h.

## 126. Políticas de cancelamento — Fase B: exibição (17/12/2026)

PRD §6.18. Continua a §125: o cliente e o gestor passam a **ver** a política (site nos 3 idiomas, painel, admin e
e-mails) e a solicitação exige o **aceite** da política (D14). Nada muda em dinheiro: cancelar reserva paga continua
pelo suporte (Fase C).

### 126.1 Banco — migration `20261218_aceite_politica_reserva.sql` (idempotente)

- `reserva` + `politica_aceite_ip inet`, `politica_aceite_user_agent text` (prova do aceite, capturada no servidor).
  `politica_aceita_em` (Fase A) passa a ser gravada. Só colunas novas: sem GRANT. **Aplicar antes do deploy** — o
  insert de `criarReserva` grava as colunas novas sempre que o passeio tem política.

### 126.2 Módulo puro — `src/lib/cancelamento/publico.ts`

- `PoliticaExibicao` (`versaoId`, `codigo`, `nome`/`descricao`/`regra`/`textoArrependimento` já no idioma, `faixas`,
  `arrependimento`, `permite_credito`) e `politicaExibicao(politica, idioma)`.
- `PoliticaPasseioPublica = { base, pico|null, periodosPico (de hoje em diante, só com pico), horarioSaida 'HH:MM'|null }`
  e `montarPoliticaPublica({base, pico, periodos, horarioSaida, idioma, hoje})`.
- `politicaNaData(p, data)` (a de pico se a data cair num período), **`prazosNaData(p, data)`** → `{politica, periodo,
  inicio, prazos, gratis}` com `inicioDoPasseio` + `calcularPrazos` (mesma conta que congela a reserva),
  `cancelamentoGratisDisponivel(p, data|null, agora)` (selo da busca), `antecedenciaReembolsoIntegral`.
- `PoliticaReservaPublica` (política congelada pronta para exibir: `nome`, `descricao`, `prazos`, `inicio`,
  `periodoPico`, `arrependimentoAte`, `aceitaEm`), `reembolsoAgora(p, agora)` (arrependimento = 100%; limite
  inclusivo), `gratisAteReserva(p, agora)` (o mais tarde entre a faixa de 100% e o arrependimento; null = passou).
- `rotulosFaixas(faixas, t, quando, antecedencia)` ("Até 13/12, 09:00" · "De … a …" · "Depois de …" com datas;
  "Até 7 dias antes" · "De 7 dias a 48h antes" · "Com menos de 48h de antecedência" sem data) e
  `rotuloReembolso(p, t, numero)` — usados na tela, nos e-mails e no painel/admin.
- `regras.ts` + `politicaDePicoDoPasseio(passeio, embarcacao, politicas)` (agora usada por `resolverPoliticaEfetiva`).

### 126.3 Servidor — `src/lib/cancelamento/server.ts`

- `politicaPublicaDoRoteiro(roteiroId, idioma)` e `politicasPublicasDosRoteiros(ids, idioma)` (busca, uma leitura).
- `COLUNAS_POLITICA_RESERVA` (string para o `select`), `LinhaPoliticaReserva`, **`politicasDasReservas(reservas,
  idioma)`** (versões numa leitura, embed `politica_cancelamento_versao_politica_id_fkey` para o nome traduzido) e
  `politicaDaReserva(reserva, idioma)`.
- `evidenciasAceitePolitica()` → `{politica_aceita_em, politica_aceite_ip (x-forwarded-for, isIP),
  politica_aceite_user_agent}`.

### 126.4 Solicitação — aceite obrigatório (D14)

- `CriarReservaInput.aceitePolitica?: { versaoId }`. Em `criarReserva`, o snapshot é calculado antes do cupom; com
  política: sem aceite → `aceiteCodigo: 'politica_ausente'` (`ErrosReserva.aceitePolitica`); versão diferente da
  vigente para a data → `'politica_mudou'` (`ErrosReserva.politicaMudou`). Insert: snapshot + evidências.
- `/reservas/novo`: a página carrega `politicaPublicaDoRoteiro`; `ConfirmarReserva` calcula `prazosNaData` e mostra
  `AceitePoliticaCancelamento` (nome, texto, aviso de pico, faixas com datas, horário de referência, arrependimento,
  regras gerais, checkbox "Li e aceito…" com link para a política completa). Botão de envio desabilitado sem o aceite;
  `politica_mudou` desmarca e faz `router.refresh()`.

### 126.5 Site

- Mensagens: `messages/{pt-BR,en-US,es}/cancelamento.json` (namespace `Cancelamento`, registrado nos 3 `index.ts`).
- Componentes: `src/components/cancelamento/FaixasCancelamento.tsx` (cliente; `useQuandoPrazo`) e
  `ResumoPoliticaReserva.tsx` (cliente; `mostrarAgora`, `mostrarComoCancelar`).
- `/roteiros/[id]`: a página passa `politicaCancelamento` a `RoteiroDetalheView` (prop opcional — a prévia do painel
  não passa). `PoliticaCancelamento.tsx`: `TopoPoliticaCancelamento` (depois das especificações, âncora
  `#politica-cancelamento`), `PoliticaCancelamentoSecao` (antes das avaliações; usa `useDataReserva` — com data, faixas
  com dia e hora; sem data, relativas; aviso/datas de pico; regras gerais; link) e `LinhaCancelamentoGratis` no
  `BookingCard` (depois de escolher a data: "Cancelamento grátis até…", "a qualquer momento", "já passou" ou "não tem";
  aviso de pico).
- Busca (`/buscar`): `politicasPublicasDosRoteiros` + `cancelamentoGratisDisponivel` (data do preço com flex, senão a
  data da busca) → prop `cancelamentoGratis?: {ate}|null` do `RoteiroCard` ("Cancelamento grátis" / "… até dd/mm").
  Outros usos do card não passam a prop.
- `/reservas/[id]/pagar`: `ResumoPoliticaReserva` abaixo do resumo (com "se cancelar agora" e "como cancelar" só com o
  pedido pago).
- `/minhas-reservas`: `SELECT_CARTAO` + colunas da política; `gratisAteReserva` nas próximas → prop
  `cancelamentoGratis` do `CartaoReserva`. Detalhe: `ResumoPoliticaReserva` (pendente/aguardando/confirmada) e
  "Política de cancelamento: X" no comprovante.
- **`/politica-de-cancelamento`** (dinâmica): políticas ativas (`politicaExibicao` + faixas relativas +
  arrependimento + selo de pico), regras gerais, próximos períodos de pico, como cancelar e, se publicado, o texto
  jurídico (Termos → `politica_cancelamento`, `TermoMarkdown`). `CabecalhoLegal` com a data da versão mais recente.
  Sitemap (`monthly`, 0.4), rodapé (Suporte → "Política de cancelamento", `Footer.politicaCancelamento`).
- Central de Ajuda: `Ajuda.faq.cancelar` reescrita (reserva paga → suporte, reembolso pela política aceita) e nova
  `Ajuda.faq.politicaCancelamento`; tags `<politica>` e `<contato>` em `FaqContent`. Home: `cancelamento.descricao`.

### 126.6 E-mails

- `src/lib/emails/politica-reserva.ts` → `politicaEmailDaReserva(reservaId, idioma, {gestor})` = `{bloco, nota}` (null
  sem política; nunca lança). Cliente: faixas com datas no idioma; gestor (pt-BR): "Cliente recebe X% do passeio · você
  fica com Y% do passeio" (+ nota "opcionais voltam 100%", §127). Nota: arrependimento (data, se já gravada) + pico.
- `montarEmailHtml` + `aposBlocos?: string[]` (parágrafos pequenos depois dos blocos). `montarHtml` dos e-mails de
  pagamento + `politica?`.
- Com o bloco: `emailSolicitacaoRecebida` (cliente), `notificarGestorNovaSolicitacao` (gestor),
  `emailPagamentoConfirmado` (cliente, só reserva) e `emailReservaPaga` (gestor, só reserva).

### 126.7 Painel e admin

- `/painel/agendamentos/[id]`: `PoliticaReservaGestor` (`src/components/painel/cancelamento/`, servidor) na lateral,
  para pendente/aguardando/confirmada: faixas com datas e, em cada uma, quanto fica com o gestor (percentual e valor
  sobre `pedido.valor_itens`, ou preço × multiplicador + opcionais sem pedido) — D17 confirmada (retido proporcional);
  desde a C1 (§127) o valor é sobre o passeio (`gestorRecebeNaFaixa`: opcionais voltam 100%, D23); arrependimento,
  regras gerais e "mudanças valem só para reservas novas".
- `/administrator/reservas/[id]`: cartão "Política de cancelamento" (faixas com data, início considerado,
  arrependimento, aceite, IP e navegador — lidos à parte para não quebrar sem a migration 20261218).

## 127. Cancelamento com reembolso — Fase C1: cálculo, cancelamento pelo cliente e fila de reembolsos (17/12/2026)

PRD §6.18 · plano `docs/planejamento-cancelamento.md` (Fase C). Decisões de 17/12/2026: **D17** (base = valor pago, com
desconto Pix e juros; o que não volta é dividido na proporção gestor × Boatzy; tarifas do gateway são do Boatzy), **D22**
(estorno automático com fila de falhas — automação na C2), **D23** (opcionais e cobranças avulsas pagas voltam 100%; a
faixa incide só sobre o passeio), **D24** (todo mundo pode cancelar — gestor e equipe na C4), **D26** (gestor cancela:
cliente recebe 100%; multa depois do advogado), **D27** (reserva sem política congelada: só pelo suporte).

Escopo da C1: o **cliente** cancela a reserva paga pelo site; o reembolso é calculado, gravado e entra numa **fila do
admin**, que estorna o cartão pela Pagar.me (botão) ou registra o estorno do Pix feito no painel do Asaas. Fica para
depois: estorno automático e Pix pela API do Asaas (C2); repasse, ledger e parceiros (C3); gestor, equipe, suporte,
clima e "cliente não compareceu" (C4).

### 127.1 Banco — migration `20261219_cancelamento_reembolso.sql` (**aplicar antes do deploy**)
- `financeiro_config.cancelamento_reembolso_modo text NOT NULL DEFAULT 'desligado'` (CHECK `desligado|teste|ligado`).
  `teste` = só contas com papel `admin` veem o botão nas próprias reservas pagas.
- `reserva`: `cancelada_por` (CHECK `cliente|gestor|equipe|suporte|clima`), `cancelada_por_usuario` (→ users, SET NULL),
  `cancelamento_motivo` (≤ 500). Backfill: canceladas antigas = `cliente`. O cancelamento sem pagamento
  (`cancelarReserva`) também grava `cancelada_por`/`cancelada_por_usuario`.
- **`reembolso`**: `numero` (identity desde 1001), `reserva_id`, `pedido_id`, `pagamento_id`, `cliente_id`, `gestor_id`
  (do pedido), `origem` (= quem cancelou), `item` (`reserva|avulsa`), `regra` (`arrependimento|faixa|integral`),
  `percentual` (sobre o passeio), `valor_pago`, `valor_itens`, `valor_cliente`, `gestor_mantido`, `boatzy_mantido`,
  `calculo jsonb` (o `CalculoReembolso` inteiro), `status` (`pendente|processando|concluido|falhou|cancelado`),
  `solicitado_em/por`, `concluido_em/por`, `metodo` (`gateway|manual`), `referencia`, `pagamento_estorno_id`, `erro`,
  `tentativas`, `observacao`. CHECKs: `valor_pago = valor_cliente + gestor_mantido + boatzy_mantido`, valores ≥ 0,
  `gestor_mantido ≤ valor_itens`, `concluido ⇔ concluido_em`. Índice único parcial `(pedido_id) WHERE status <> 'cancelado'`
  (um vigente por pedido). Trigger `financeiro_set_atualizado_em`. RLS: `service_role_all`; cliente e gestor leem os
  próprios. GRANTs na tabela e na sequence `reembolso_numero_seq`.
- **`cancelar_reserva_com_reembolso(p_reserva, p_status_esperado, p_cancelada_por, p_usuario, p_motivo, p_reembolsos jsonb)
  → uuid[]`** (SECURITY DEFINER, EXECUTE só `service_role`): trava a reserva (`reserva_mudou` se saiu do status esperado),
  cancela com quem/motivo, trava cada pedido (`pedido_mudou` se não está `pago`) e insere os reembolsos numa só
  transação. Reembolso de R$ 0 nasce `concluido` (a divisão fica registrada). O trigger `notificacao_reserva` continua
  gerando os avisos do sino.
- Validada no PGlite: idempotência, backfill, status/pedido mudou, soma que não fecha (nada muda), um vigente por pedido,
  R$ 0 concluído, motivo vazio → NULL.

### 127.2 Regras puras — `src/lib/cancelamento/reembolso.ts`
- `calcularReembolso(entrada)` → `CalculoReembolso { regra, percentual, faixa, instante, valorPago, valorItens, passeio,
  opcionais, valorCliente, gestorMantido, boatzyMantido }`, em centavos. Entrada: `valorPago` (pagamento.valor),
  `valorItens` (pedido.valor_itens), `totalAdicionais` (reserva.total_adicionais; 0 na avulsa), `instante` e
  `{ integral: true }` ou `{ prazos, arrependimentoAte }`. Até `arrependimento_ate` → 100%; senão `faixaNoInstante`
  (limite inclusivo). Parte paga dos opcionais = pago × adicionais / itens (volta 100%); do passeio volta o percentual;
  o gestor fica com (100 − %) do passeio (≤ o que não voltou); o Boatzy com o resto.
- `gestorRecebeNaFaixa(percentual, valorItens, totalAdicionais)` — painel e e-mail do gestor (Fase B ajustada ao D23).
- `proximaMudancaReembolso(prazos, arrependimentoAte, agora)` → `{ ate, percentual } | null` ("este valor vale até…").

### 127.3 Servidor — `src/lib/cancelamento/cancelar.ts` (`server-only`)
- `modoCancelamentoReembolso()` (sem a migration = `desligado`), `cancelamentoPagoLiberado(userId)`.
- `carregarContexto` (interno): reserva do cliente `confirmada`, com política congelada (`sem_politica`), antes do início
  (`ja_comecou`), pedido `pago` com exatamente um pagamento pago (`pedido`), sem reembolso vigente (`existente`), avulsas
  sem disputa. Calcula a reserva + cada cobrança avulsa paga (`integral`).
- `previaCancelamentoCliente(reservaId, clienteId, idioma)` → `PreviaCancelamento { politicaNome, regra, percentual,
  valorPago, valorCliente, passeio, opcionais, avulsas, validoAte, depois, formaPagamento, calculadoEm }`.
- `podeCancelarComReembolso(reservaId, clienteId)` (mostra o botão).
- `cancelarReservaPagaCliente({ reservaId, clienteId, valorEsperado, motivo, idioma })`: recalcula; diferença ≥ R$ 0,01
  do valor mostrado → `valor_mudou` + prévia nova (não cancela); chama a função do banco; registra `pedido_evento`
  `cancelamento_reembolso` em cada pedido; cancela as cobranças avulsas em aberto.
- `reembolsoDaReserva(reservaId)` → `ResumoReembolsoReserva { valorPago, valorCliente, gestorMantido, concluido,
  concluidoEm, regra, percentual }` (soma dos vigentes; null sem reembolso ou sem a migration).
- `src/lib/cancelamento/reembolsos-admin.ts`: `listarReembolsos(filtro)`, `contarReembolsosPendentes()`,
  `concluirReembolsoManual(...)` (`concluido`/`manual` + referência; registra `pedido_evento` `reembolso_concluido`).
  O estorno pelo gateway saiu daqui na C2 (§128). O e-mail "reembolso feito" continua saindo do efeito do estorno no
  pedido (`aplicarEfeitosNoPedido`).
- `cancelarReservaPagaCliente` devolve `reembolsoIds` (C2: a action dispara o estorno com eles).

### 127.4 Site (pt-BR, en-US, es)
- Actions em `src/app/minhas-reservas/actions.ts`: `previaCancelamento(reservaId)` e `cancelarReservaPaga(reservaId,
  valorEsperado, motivo)` (mensagens `Cancelamento.cancelar.erros.*`; `valor_mudou` devolve a prévia nova).
- `CancelarReservaPaga.tsx` (modal): "Se cancelar agora, você recebe R$ X de R$ Y pagos", arrependimento, detalhe
  (passeio %, opcionais 100%, cobranças adicionais 100%), "vale até… depois: …", como volta (Pix/cartão), motivo opcional,
  confirmação. `DetalheReserva`: botão quando `podeCancelarComReembolso`; "como cancelar pelo suporte" some quando o
  botão aparece; reserva cancelada com reembolso → etapas "Cancelada por você" + "Reembolso de R$ X em andamento/feito"
  e quadro **Reembolso** (pago, a devolver/devolvido, situação).
- Textos: `Cancelamento.cancelar.*`, `Cancelamento.reembolso.*`, `Cancelamento.email.*`; faixas agora dizem "X% do valor do
  passeio" / "Sem reembolso do passeio" e a regra geral dos opcionais diz que voltam 100% (D23). Com o modo `ligado`,
  `/politica-de-cancelamento` usa `pagina.cancelar.p2Site` e a Central de Ajuda `Ajuda.faq.cancelar.respostaSite`
  (`FaqContent` prop `cancelamentoPeloSite`).
- E-mails de cancelamento: cliente (`emailReservaCancelada`) com "você recebe R$ X de volta (de R$ Y pagos)" ou "sem valor
  a devolver" e botão "Ver reserva"; gestor (`emailGestorReservaCancelada`) com reembolso ao cliente, "você recebe R$ Z no
  repasse" e o motivo.

### 127.5 Painel e admin
- Painel `/painel/agendamentos/[id]`: `ReembolsoReservaGestor` (reserva paga cancelada: regra, motivo, reembolso ao
  cliente, quanto o gestor recebe, situação do estorno). `PoliticaReservaGestor` usa `gestorRecebeNaFaixa` (opcionais
  voltam 100%).
- Admin → Cancelamento → aba **Reembolsos** (`/administrator/cancelamento/reembolsos`, badge com os pendentes):
  `ModoCancelamento` (Desligado / Teste / Ligado; aviso do D16 e de que o repasse só é ajustado na C3) e
  `FilaReembolsos` (valores pago, gestor, gestor ainda recebe, Boatzy; filtros e ações da C2 em §128.5). Ações
  `salvarModoCancelamento` e `marcarReembolsoFeito` com auditoria (`cancelamento.modo`, `reembolso.concluir_manual`).
- Admin → reserva: "Cancelada por", motivo e cartão **Reembolso**. Admin → pedido: eventos `cancelamento_reembolso` e
  `reembolso_concluido` na linha do tempo.

### 127.6 Pendências
- **Aplicar `20261219_cancelamento_reembolso.sql`** (o cancelamento sem pagamento também grava `cancelada_por`).
- Não ligar o modo `ligado` antes da C3: a view `pedido_repasse_situacao` ainda marca como **retido** todo pedido de
  reserva cancelada, então a parte do gestor (`gestor_mantido`) não é repassada sozinha. E, pelo D16, só com o texto
  jurídico final publicado.
- ~~C2: Pix pela API do Asaas, estorno automático, fila só com falhas~~ — feito (§128).
- ~~C3: repasse de `gestor_mantido`, estorno contábil e comissão de parceiros proporcional~~ — feito (§129).
- ~~C4: cancelamento pelo gestor/equipe (100%), suporte em nome de alguém, clima, "Cliente não compareceu"; avisos por
  `cancelada_por`~~ — feito (§130).

## 128. Cancelamento com reembolso — Fase C2: estorno automático (17/12/2026)

PRD §6.18 · plano `docs/planejamento-cancelamento.md` (Fase C) · decisão **D22** (estorno automático; falhas em fila no
admin). O estorno sai sozinho logo depois do cancelamento: **cartão pela Pagar.me** (síncrono → concluído na hora) e
**Pix pela API do Asaas** (o Asaas aceita o pedido e devolve depois → `processando` até o webhook). O job de pagamentos
tenta de novo as falhas e confere os que ficaram parados; quando não há mais tentativa automática, os admins recebem
e-mail e o reembolso fica na fila "Precisam de ação".

### 128.1 Banco — migration `20261220_reembolso_automatico.sql` (**aplicar depois da 20261219**)
- `reembolso.proxima_tentativa_em timestamptz`: quando o job tenta de novo (`falhou`) ou confere no gateway
  (`processando`). NULL = nada agendado (concluído ou precisa do admin).
- Índice parcial `reembolso_agenda_idx (proxima_tentativa_em) WHERE status IN ('pendente','processando','falhou') AND
  proxima_tentativa_em IS NOT NULL`. Idempotente; validada no PGlite (trava de concorrência, agenda, CHECKs da C1).

### 128.2 Gateway
- Asaas (`src/lib/asaas/cobrancas.ts`): `estornarCobrancaAsaas(paymentId, { valor?, descricao? })` →
  `POST /v3/payments/{id}/refund` (sem `value` = total; Pix aceita parciais) e devolve a cobrança;
  `somaEstornosAsaas(cobranca)` → `{ feitos, emAndamento, cancelados }` a partir de `refunds[]` (só `DONE` é estorno
  feito; `CANCELLED` foi negado/cancelado; o resto está andando).
- Asaas (`src/lib/asaas/webhooks.ts`): `PAYMENT_REFUND_DENIED` entra em `EVENTOS_ASSINADOS` (motivo em
  `additionalInfo.denialReason`, tipo de transação `estorno_negado`); `atualizarEventosWebhook(id)` (`PUT
  /webhooks/{id}` com a lista do Boatzy). Admin → Financeiro → Integração: o card de webhooks mostra os eventos que
  faltam no webhook cadastrado e o botão **Atualizar eventos** (action `atualizarEventosWebhookAsaas`).
- Webhook Asaas (`src/lib/pagamentos/webhook.ts`): `aplicarCobranca` aceita `motivoEstornoNegado`; cobrança
  RECEIVED/CONFIRMED com estorno `DONE` vira `estornado_parcial` (uma consulta depois não volta o pagamento para
  "recebido"); no fim chama `sincronizarReembolsosDaCobranca` (pagamento à vista).
- Pagar.me (`src/lib/pagamentos/admin.ts`): `estornarPagamentoCartao` aceita `adminId: null` e `origem`
  (`PagamentoEstornoOrigem`, padrão `admin`) e devolve `estornoId`.

### 128.3 Estado do reembolso — `src/lib/cancelamento/reembolso-gateway.ts` (`server-only`)
Separado do orquestrador para o webhook chamar sem dependência circular; nunca lança.
- `concluirReembolsoGateway(id, { pagamentoEstornoId?, metodo? })`: `concluido` (+ `concluido_em`, limpa erro e agenda),
  `pagamento_estorno` vinculado → `concluido`, `pedido_evento` `reembolso_concluido` (ator `sistema`).
- `falharReembolso(id, erro, proxima, { avisarAdmins? })`: `falhou` + erro + `proxima_tentativa_em`; estorno vinculado
  em aberto → `cancelado`; sem `proxima`, e-mail aos admins (`notificarAdminsReembolsoFalhou`, em
  `src/lib/emails/reembolso-admin.ts`, todos os `user_roles` admin; nunca lança) — menos quando foi o admin quem tentou.
- `sincronizarReembolsosDaCobranca({ pagamentoId, cobranca, evento, motivoNegado })`: cobrança `REFUNDED` ou estornos
  `DONE` ≥ valor → conclui; `PAYMENT_REFUND_DENIED` (ou estorno `CANCELLED` sem outro que cubra) num `processando` →
  falha com o motivo do Asaas, sem nova tentativa automática. Resposta sem `refunds` não conta como negada.

### 128.4 Orquestrador — `src/lib/cancelamento/estorno.ts` (`server-only`)
- `processarReembolso(id, { porAdmin? })` → `ResultadoEstorno` (`{ ok, situacao: concluido|processando }` ou erro;
  nunca lança). Só `pendente`/`falhou`; R$ 0 conclui sem gateway. **Trava**: `UPDATE … SET status='processando',
  tentativas+1, proxima_tentativa_em=agora+15min WHERE status IN ('pendente','falhou')` — dois disparos ao mesmo tempo
  estornam uma vez só; se o processo cair no meio, o job confere em 15 min.
  - **Cartão (Pagar.me)**: confere o ambiente (`lerPagarmeConfig().config.ambiente` = `pagamento.ambiente`); da 2ª
    tentativa em diante sincroniza o pedido antes e, se `canceled_amount` já cobre o reembolso, registra o
    `pagamento_estorno` e conclui sem estornar de novo; pagamento já estornado/em disputa ou fora de
    `confirmado|recebido` → admin; senão `estornarPagamentoCartao({ adminId: null, origem })` → concluído.
  - **Asaas (Pix; cartão à vista)**: confere o ambiente; parcelado → admin (estorno pelo painel do Asaas). Sempre
    consulta a cobrança antes de pedir: se estornos feitos + em andamento já cobrem o valor (timeout anterior, estorno
    pelo painel), só aplica a cobrança e não pede de novo. Senão `estornarCobrancaAsaas` (sem valor quando é o total
    e não houve estorno antes), grava `pagamento_estorno` `em_andamento` vinculado, aplica a cobrança devolvida e fica
    `processando` (conclui na hora se o Asaas já marcou `DONE`).
  - Origem do estorno: cliente → `cliente`; gestor/equipe → `gestor`; suporte/clima → `admin`. Descrição
    "Reembolso #N — cancelamento da reserva XXXXXXXX (Boatzy)".
  - **Falha**: novas tentativas automáticas em 15 min, 1 h e 6 h (4 no total); depois, admin por e-mail. Timeout/rede/5xx
    do Asaas = inconclusivo (a próxima tentativa confere antes). Ambiente diferente, cobrança sem id, parcelado,
    disputa → direto ao admin.
- `verificarReembolso(id, { porAdmin? })`: só `processando`. Asaas: consulta + `aplicarCobranca` (conclui ou falha pelo
  `refunds`); sem pedido de estorno no Asaas → nova tentativa; ainda andando → próxima conferência em 1 h; mais de 7
  dias sem confirmação → admin. Pagar.me (tentativa interrompida): estorno encontrado → conclui; sem estorno →
  nova tentativa; pagamento em outro status → admin.
- `processarReembolsos(ids)`: em sequência, logo depois do cancelamento (`after()` da action `cancelarReservaPaga`, junto
  com os e-mails).
- `processarReembolsosAgendados(limite = 20)` → `{ processados, conferidos }`: `pendente` há mais de 5 min (o `after()`
  caiu), `falhou` e `processando` com `proxima_tentativa_em` vencida. Sem a migration, não faz nada.

### 128.5 Admin e job
- Fila (`/administrator/cancelamento/reembolsos`): filtros **Precisam de ação** (`pendente`/`falhou`, padrão; é o número
  do badge), **Aguardando o gateway** (`processando`), Concluídos, Todos. Cada reembolso mostra tentativas e a próxima
  tentativa/conferência. Ações: **Estornar agora** / **Tentar de novo** (`tentarReembolsoDeNovo`, auditoria
  `reembolso.tentar`), **Verificar agora** (`verificarReembolsoAgora`) e **Marcar como feito** (agora também em
  `processando`; limpa a agenda).
- `/api/cron/pagamentos` chama `processarReembolsosAgendados()` depois de reprocessar webhooks e expirar pedidos
  (resposta ganha `reembolsos`). O `vercel.json` só roda 1×/dia (09:30 UTC): **cadastrar no cron-job.org** a URL
  `https://boatzy.app/api/cron/pagamentos` (sem www), GET, header `Authorization: Bearer <CRON_SECRET>`, a cada 15 min,
  timeout 60 s. Idempotente.
- Simulação com gateways falsos (45 cenários: cartão, Pix total/parcial, negado, timeout, 400, parcelado, ambiente,
  disputa, trava, R$ 0, conferências e agenda) — todos passaram.

### 128.6 Pendências
- **Aplicar `20261220_reembolso_automatico.sql`**; no Asaas, **Atualizar eventos** do webhook (recebe
  `PAYMENT_REFUND_DENIED`); cadastrar o job no cron-job.org.
- Não ligar o modo `ligado` antes da C3 (repasse de `gestor_mantido`) e do texto jurídico final (D16).
- Cartão parcelado no Asaas continua manual (`POST /installments/{id}/refund` estorna o parcelamento todo).

## 129. Cancelamento com reembolso — Fase C3: repasse, contabilidade e parceiros (17/12/2026)

PRD §6.18 · plano `docs/planejamento-cancelamento.md` (Fase C) · decisão **D17** (o que não volta ao cliente é dividido
gestor × Boatzy; tarifas do gateway são do Boatzy). Quando o reembolso de um cancelamento **conclui**, o financeiro
passa a refletir a divisão gravada no reembolso (`valor_pago = valor_cliente + gestor_mantido + boatzy_mantido`):
o gestor recebe a parte dele no repasse, o razão recebe o estorno e a comissão do parceiro fica proporcional.

### 129.1 Banco — migration `20261221_cancelamento_repasse_contabil.sql` (**aplicar depois da 20261220**)
Numa transação (`BEGIN … COMMIT`); idempotente. Validada no PGlite com as migrations reais de repasse (20261104),
parceiros (20261209), desconto Pix (20261210) e reembolso (20261219/20261220): 39 verificações.
- `comissao_parceiro`: `reembolso_id` (→ reembolso), `proporcao_retida numeric(9,6)` (0–1), `valor_integral`,
  `comissao_boatzy_integral` (valores antes do ajuste). CHECK: proporção só com reembolso.
- **`lancar_estorno_reembolso(reembolso) → uuid`** (SECURITY DEFINER, fuso de Brasília): reembolso `concluido` com
  `valor_cliente > 0` → lote `estorno` `reembolso:<id>` (idempotente), `estorno_de` = o recebimento do pedido. Lê os
  valores do **próprio lote do recebimento** (itens 2.1.01, comissão 4.1.01, juros 4.1.02, cupom 3.1.02, desconto Pix
  3.1.05, caixa 1.1.01/1.1.03). Partidas: **D 2.1.01** (itens − `gestor_mantido`) · **D 4.1.01 / D 4.1.02 / C 3.1.02 /
  C 3.1.05** na proporção `f = parte do Boatzy que voltou ÷ parte do Boatzy no pagamento` (a comissão fecha o
  arredondamento; negativa vira crédito) · **C caixa do gateway** (`valor_cliente`). A tarifa não volta. Competência =
  a do recebimento (o passeio); caixa = dia em que o reembolso concluiu. Sem recebimento lançado (cartão da Pagar.me
  antes da liquidação — F4) devolve NULL e espera. Valores incoerentes (`gestor_mantido` > itens lançados, parte do
  Boatzy fora de 0..total) → `estorno_incoerente` (nada gravado).
- **`aplicar_reembolso_comissao_parceiro(reembolso) → boolean`**: só item `reserva`, comissão ainda não paga e não
  ajustada. `proporcao_retida = boatzy_mantido ÷ (valor_pago − valor_itens)` (0 se o Boatzy não tinha parte);
  `comissao_boatzy` e `valor` × proporção (vale para fixa e percentual); guarda os integrais e recalcula
  `acima_da_comissao`.
- **Gatilho `reembolso_concluido_efeitos`** (AFTER INSERT OR UPDATE OF status em `reembolso`): ao virar `concluido`
  (inclusive o de R$ 0, que nasce concluído) chama as duas funções, cada uma num bloco com `EXCEPTION` — erro vira
  `WARNING` no log e **nunca impede concluir o reembolso**.
- **`processar_efeitos_reembolsos() → integer`**: refaz estornos que faltam (reembolso concluído, recebimento lançado,
  sem lote `reembolso:<id>`) e comissões não ajustadas; devolve quantos fez. Também roda no fim da migration.
- **View `pedido_repasse_situacao`** (recriada; colunas novas no fim: `reembolso_id`, `reembolso_status`,
  `reembolso_valor_cliente`, `gestor_mantido`): com reembolso de cancelamento vigente, `valor_repassar = gestor_mantido`
  e a situação é `retido` (reembolso ainda não concluído ou pedido em disputa) › `reembolsado` (`gestor_mantido = 0`) ›
  a cadeia de sempre (liquidação, **data original do passeio** + prazo). Sem reembolso, a regra de antes não muda.
  `liquidado` passa a valer também quando o recebimento já foi lançado (o estorno parcial tira o pagamento de
  `recebido`).
- **View `comissao_parceiro_situacao`** (recriada; colunas novas `reembolso_id`, `proporcao_retida`, `valor_integral`):
  ajustada pelo reembolso → `cancelada` se o valor zerou, `retida` se o pedido saiu de `pago`/`reembolsado_parcial`,
  senão segue liquidação e liberação. Antes de o reembolso concluir, a reserva cancelada deixa a comissão `retida`.
- `sincronizar_comissoes_parceiro()` (redefinida a partir de 20261210): cria também para pedido `reembolsado_parcial`
  com reembolso concluído; lê o desconto Pix de pagamento já estornado; a regra fixa que chega depois ("sem regra") é
  multiplicada pela proporção; no fim aplica a proporção às comissões de reembolsos concluídos.
- `demonstrativo_gestores(de, ate, base)` (recriada — muda o retorno): coluna nova **`reembolsado`** (C do caixa nos
  lotes `estorno` com pagamento) e `devido`, `comissao`, `desconto` líquidos dos estornos.
- Permissões: funções só `service_role`.

### 129.2 Código
- `src/lib/cancelamento/contabil.ts`: `processarEfeitosReembolsos()` (RPC; nunca lança; sem a migration = 0). Chamado
  pelo `/api/cron/pagamentos` (resposta ganha `efeitosReembolso`) e no início de `carregarConciliacao`.
- Tipos (`src/types/supabase.ts`): colunas novas de `comissao_parceiro` e das duas views; funções novas; `reembolsado`
  no demonstrativo.
- **Conciliação** (`financeiro/relatorios/_lib/consulta.ts`): "Valor líquido" considera também pagamentos já
  estornados/em disputa (o estorno credita o caixa e não mexe nos débitos); "Obrigações" usa `valor_itens` enquanto o
  reembolso não conclui e só aponta reembolsado sem reembolso de cancelamento (estorno manual); item novo
  **"Reembolsos de cancelamento sem estorno contábil"** (concluído, recebimento lançado, sem lote).
- **Demonstrativo**: coluna "Reembolsado" na tela e na exportação. **Detalhe por pedido** (contador): "Reembolsado ao
  cliente" e "Gestor recebe"; a receita líquida do Boatzy num pedido cancelado é `valor pago − cliente − gestor −
  tarifa`.
- **Admin → pedido**: com reembolso, o resultado mostra "Reembolso ao cliente", "Repasse ao gestor (parte dele)",
  "Receita Boatzy retida no cancelamento" e a margem (retido − tarifa); o bloco do repasse diz quanto o gestor recebe e
  se o estorno contábil foi lançado.
- **Repasses**: selo "cancelada" no pedido (filas do admin e lista do gestor, com "Você recebe R$ X de R$ Y pela
  política de cancelamento" ou "não há repasse"). Rótulo `retido` do admin com a dica nova.
- **Comissões de parceiros**: selo "cancelada · proporcional" com a proporção e o valor original.
- Chave do cancelamento (Admin → Cancelamento → Reembolsos): o aviso do modo "Ligado" deixou de dizer que o repasse é
  ajustado à mão.

### 129.3 Pendências
- **Aplicar `20261221_cancelamento_repasse_contabil.sql`** (depois da 20261220).
- Cartão da Pagar.me: o estorno contábil espera a liquidação (F4), como o recebimento.
- `/painel/receitas` (indicadores de receita do gestor por reserva) ainda não soma a parte retida de reservas
  canceladas; o valor aparece nos repasses.
- Plano de contas e tratamento do estorno a validar com o contador (D2).

## 130. Cancelamento com reembolso — Fase C4: gestor, equipe, suporte, clima e "Cliente não compareceu" (17/12/2026)

PRD §6.18 · plano `docs/planejamento-cancelamento.md` (Fase C, itens 8 e 9) · decisões **D24** (gestor e equipe com
acesso ao painel podem cancelar), **D25** ("Cliente não compareceu" é só registro, no painel, por gestor ou equipe),
**D26** (gestor/equipe cancelou → o cliente recebe 100%; multa ao gestor só depois do advogado, G06) e **D27** (reserva
paga sem política congelada → só o suporte cancela).

### 130.1 Banco — migration `20261222_cancelamento_gestor_suporte.sql` (**aplicar depois da 20261221**)
Numa transação; idempotente. Validada no PGlite junto com 20261104, 20261209, 20261210 e 20261219–20261221: 34
verificações (assinatura antiga, gestor, equipe, suporte, clima, regra manual, repasse feito, sem pagamento, pendente,
concluída, constraints e permissões). Os testes da C1, C2 e C3 continuam passando.
- `reserva`, colunas novas:
  - `cancelada_por_nome` (≤ 120): nome de quem cancelou, gravado na hora.
  - `cancelada_por_membro_id` (→ `equipe_membro`, `ON DELETE SET NULL`).
  - `cancelada_em_nome_de` (`cliente` | `gestor`): só com `cancelada_por = 'suporte'`.
  - `nao_compareceu_em`, `nao_compareceu_por` (→ `users`), `nao_compareceu_membro_id`, `nao_compareceu_por_nome`
    (≤ 120) e `nao_compareceu_obs` (≤ 500).
- CHECKs: `reserva_cancelada_em_nome_de_valido`, `reserva_cancelada_por_nome_tamanho`,
  `reserva_nao_compareceu_coerente` (sem `nao_compareceu_em`, os demais campos são nulos) e
  `reserva_nao_compareceu_textos`.
- `reembolso_regra_valida` aceita **`manual`** (percentual do passeio definido pelo suporte).
- **`cancelar_reserva_com_reembolso(…, p_quem jsonb DEFAULT '{}')`**: a assinatura de 6 argumentos foi substituída
  (quem chama sem `p_quem` continua funcionando). `p_quem = { nome, membro_id, em_nome_de }`, todos opcionais;
  `em_nome_de` só é gravado para o suporte. Recusa com **`pedido_repassado`** se o pedido já tem `repasse_item` não
  cancelado. Só `service_role`.
- **`trg_notificacao_reserva`** (recriada a partir da 20261026b), ramo `cancelada` por `cancelada_por` (nulo = cliente):
  - Cliente: `dados.por` = `cliente` | `gestor` (a equipe aparece como gestor) | `suporte` | `clima`, com texto pt-BR
    próprio; o sino traduz por `dados.por`.
  - Gestor: nada quando ele mesmo cancelou; "Reserva cancelada pela equipe" (com o nome do membro), "pelo suporte",
    "por clima ou autoridade" ou "pelo cliente" (como antes).
  - Registrar ou desfazer o não comparecimento não mexe no status e não gera aviso.

### 130.2 Regras
- `src/lib/cancelamento/reembolso.ts`: `EntradaReembolso` ganhou `{ percentualManual }` → regra `manual` (0–100,
  limitado); opcionais e avulsas pagas continuam voltando 100%.
- `src/lib/cancelamento/regras.ts`: `NAO_COMPARECEU_TOLERANCIA_MIN = 30`, `NAO_COMPARECEU_PRAZO_HORAS = 72` e
  `janelaNaoCompareceu(inicio) → { de, ate }`.
- `src/lib/cancelamento/rotulos.ts` (puro): `rotuloQuemCancelou(quem, 'gestor' | 'equipe' | 'admin')` e
  `textoRegraReembolso(regra, percentual, por)`.

### 130.3 Servidor
- **`cancelar.ts`** (refatorado; o fluxo do cliente não mudou):
  - `calcularItensPagos(reserva, agora, regime)` com `RegimeReembolso` = `politica` | `integral` | `manual`; bloqueio
    novo `repassado`.
  - `executarCancelamento({ reserva, quem, motivo, itens, avulsasAbertas })`: cancela antes a cobrança em aberto
    (`cancelarPedidoAguardando`, com o ator certo no evento), chama a RPC, grava o evento `cancelamento_reembolso`
    (com `cancelada_por`, nome e em nome de quem) e cancela as avulsas abertas. Erros: `mudou` | `repassado` |
    `cobranca` | `falha`.
  - `quemCancelouReserva(id)` → `{ por, nome, emNomeDe, motivo }` (sem a migration lê só `cancelada_por` e o motivo).
- **`painel.ts`** (gestor e equipe):
  - `situacaoCancelamentoPainel(reservaId, ator)` → `sem_pagamento` | `aguardando_pagamento` | `pago`, com valor pago
    e quanto o gestor deixa de receber (zerados para a equipe) ou o motivo do bloqueio (`MENSAGEM_BLOQUEIO_PAINEL`).
  - Pode cancelar `aguardando_pagamento` e `confirmada`, inclusive depois do início do passeio. A `pendente` segue
    pela recusa.
  - Reserva paga: reembolso **integral**. Exige política congelada (D27) e a chave do cancelamento ligada (`teste` só
    para contas admin); repasse já feito bloqueia.
  - `cancelarReservaPainel` / `cancelarPeloPainel(ator, reservaId, motivo, valorEsperado)`:
    - Motivo obrigatório, de 10 a 500 caracteres; vai ao cliente (e-mail, chat, detalhe da reserva).
    - `valorEsperado` (gestor) confere o total pago da tela; a equipe manda `null`.
    - `cancelada_por` = `equipe` quando há `membroId`, senão `gestor`; papel do evento: `gestor`.
    - Em `after()`: e-mails, `processarReembolsos` e recado no chat (`registrarRecadoReservaNoChat`, resposta
      `cancelada`).
  - Não comparecimento:
    - `situacaoNaoCompareceu(reservaId, ownerId)`: o início vem de `inicio_passeio_em` ou da data + horário de saída.
      Registra de 30 min a 72 h depois da saída, com a reserva `confirmada` ou `concluida`. Desfaz dentro da mesma
      janela. Aviso "a partir das HH:MM" desde 12 h antes da saída.
    - `registrarNaoCompareceu` / `desfazerNaoCompareceu`: update condicional e evento do pedido `nao_compareceu` /
      `nao_compareceu_desfeito` (papel `gestor`, com nome e observação).
    - Não bloqueia avaliação nem convite.
- **`suporte.ts`** (admin):
  - `previaCancelamentoSuporte(reservaId, escolha)` e `cancelarReservaSuporte({ reservaId, adminId, adminNome, escolha,
    motivo, valorEsperado })`.
  - Status aceitos: `pendente`, `aguardando_pagamento`, `confirmada` e `concluida`.
  - `escolha.quem`:
    - `cliente`: regime `politica` (se houver política congelada), `integral` ou `manual`. Depois do início vale a
      última faixa.
    - `gestor` e `clima`: sempre integral.
  - Grava `cancelada_por` = `suporte` (com `cancelada_em_nome_de`) ou `clima`; papel `admin`. Não depende da chave do
    cancelamento.
  - Na falta de `valorEsperado`, confere o valor ao cliente da prévia.
- `pedidos.ts`: `cancelarPedidoAguardando(reservaId, motivo, ator)` (ator padrão: cliente).

### 130.4 Telas
- **Painel do gestor** (`/painel/agendamentos/[id]`):
  - `NaoCompareceuPainel` e `CancelarReservaPainel`. Este último abre no clique, mostra o valor que volta ao cliente
    e o que o gestor deixa de receber, e pede o motivo e a confirmação de ciência.
  - Reserva cancelada: "Cancelada por…" e o motivo (`ReservaAcoes.cancelamento`).
  - `ReembolsoReservaGestor` mostra quem cancelou e a regra.
  - Actions: `cancelarReservaGestor`, `registrarNaoCompareceuGestor` e `desfazerNaoCompareceuGestor`.
- **Painel da equipe** (`/painel/atendimentos/[id]`):
  - Os mesmos componentes em `modo="equipe"`, sem valores.
  - Seção "Reserva cancelada".
  - Actions: `cancelarReservaEquipe`, `registrarNaoCompareceuEquipe` e `desfazerNaoCompareceuEquipe`.
- Status `cancelada` passou de "Cancelada pelo cliente" para **"Cancelada"** no painel, no calendário e no admin.
- **Admin → reserva** (`/administrator/reservas/[id]`):
  - Cartão `CancelarReservaSuporte`, com quem pediu, regime, prévia ao vivo, motivo e confirmação. Se o valor mudou,
    a prévia é refeita.
  - Campos "Quem cancelou", "Motivo do cancelamento" e "Cliente não compareceu".
  - Actions `previaCancelamentoAdmin` e `cancelarReservaAdmin`, com auditoria `reserva.cancelar`.
- **Admin → pedido**: eventos `nao_compareceu` e `nao_compareceu_desfeito` (com a observação); o rótulo
  `cancelamento_reembolso` ficou genérico.
- **Admin → Cancelamento → Reembolsos**: regra `manual` = "Definido pelo suporte · X% do passeio".
- **Site** (`/minhas-reservas/[id]`, 3 idiomas):
  - A etapa, a nota do status e o motivo variam por quem cancelou: gestor, suporte ou clima.
  - O cliente nunca vê a equipe nem o não comparecimento.

### 130.5 Avisos
- E-mail ao cliente (`emailReservaCancelada`):
  - Intro por quem cancelou (`introGestor`, `introSuporte`, `introClima`).
  - Motivo, quando não foi o cliente.
  - Valor: `reembolsoIntegral`, `reembolso` (pela política), `reembolsoValor` (manual), `semReembolso` ou
    `semReembolsoValor`.
- E-mail ao gestor (`emailGestorReservaCancelada`): assunto e intro por quem cancelou ("Você cancelou…" quando foi ele)
  e o motivo; com reembolso integral, "o cliente recebe de volta tudo o que pagou".
- Sino: `Notificacoes.textos.reserva_cancelada.mensagemGestor`, `mensagemSuporte` e `mensagemClima`.
- Sem e-mail ao admin quando o gestor cancela; WhatsApp fora do escopo.

### 130.6 Pendências
- **Aplicar `20261222_cancelamento_gestor_suporte.sql`** (depois da 20261221). Sem ela, o cancelamento pelo painel e
  pelo suporte falha (a RPC não tem `p_quem`), e o botão "Cliente não compareceu" não aparece.
- Remarcação e escolha da Garantia Clima: Fase D. Hoje "clima" = cancelamento com 100% pelo suporte.
- Multa ao gestor que cancela (G06) e texto jurídico final (D16): Fase E.
- Reembolso de opcional não fornecido: não entrou.

## 131. Conteúdo do site — Experiências (matérias editoriais no banco) (18/12/2026)

PRD §6.19. As 5 matérias de `/passeios/<slug>` (antes páginas fixas em `src/app/passeios/<slug>/page.tsx` com textos em
`messages/*/passeios-artigos.json`) passam a vir da tabela `experiencia`, editadas no admin. **As URLs não mudaram**
(`/passeios/<slug>`, já indexadas). Removidos: as 5 páginas fixas, `src/app/passeios/_components/Artigo.tsx`,
`src/lib/passeios.ts` (`PASSEIOS_DESTAQUE`, `SlugPasseio`), `TERMOS_DESTINO` (`roteiros-seo.ts`), `destinos`
(`passeio-de-lancha.ts`), os blocos por slug de `ArtigoPasseio`, o namespace `Passeios` e `PasseioDeLancha.comum.destinos`.

### 131.1 Banco
- **`20261223_experiencias.sql`** (estrutura) e **`20261223b_experiencias_conteudo.sql`** (as 5 matérias que já estavam
  no site, nos 3 idiomas, com 65 blocos — `ON CONFLICT (slug) DO NOTHING`). Aplicar nesta ordem. Validadas no PGlite
  (26 verificações: seed, constraints, coluna gerada, gatilho, RLS, idempotência).
- Tabela `public.experiencia`:
  - `id uuid`, `slug` (único, `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 100), `slugs_anteriores text[]` (endereços antigos que
    redirecionam com 301; índice GIN).
  - `status` (`rascunho` | `publicado`), `ordem int` (menor primeiro em todo o site), `mostrar_na_home bool`,
    `regioes_pilar text[]` (⊆ `florianopolis`, `santa-catarina`).
  - Destino: `destino` (1–120), `cidade`, `uf` (`^[A-Z]{2}$`), `latitude`/`longitude numeric(9,6)` (as duas ou nenhuma),
    `termos_roteiros text[]` (palavras buscadas no nome dos roteiros para "passeios relacionados").
  - Imagens: `imagem_capa` (+ `_largura`/`_altura`) e `imagem_og` (+ dimensões; opcional, 1200×630).
  - `textos jsonb` — `{ "pt-BR": {titulo, tituloCurto, resumo, seoTitulo, metaDescricao, altCapa, palavrasChave[]}, "en-US": …, "es": … }`.
  - `blocos jsonb` — array de blocos (§131.2).
  - `titulo text GENERATED ALWAYS AS (textos #>> '{pt-BR,titulo}') STORED` (busca e ordenação no admin).
  - `publicado_em` (primeira publicação; mantida nas edições), `criado_em`, `atualizado_em` (gatilho
    `financeiro_set_atualizado_em`), `criado_por`/`atualizado_por` → `users`.
  - CHECK `experiencia_publicada_completa`: publicada exige `publicado_em` e `imagem_capa`.
- RLS ligada + GRANTs da Data API. Policy `experiencia_leitura_publicada` (SELECT, anon/authenticated) só para
  `status = 'publicado'`. Escrita só pelo servidor (`supabaseAdmin`) nas actions do admin.
- Seed: `publicado_em` = data em que cada página entrou no git; coordenadas em branco (preencher no admin);
  `metaTitulo` antigo da Ilha do Campeche (não usado) não foi migrado.

### 131.2 Modelo — `src/lib/experiencias/modelo.ts` (puro; cliente e servidor)
- Texto por idioma com **volta ao português campo a campo** (`textoNoIdioma`, `listaNoIdioma`, `faqNoIdioma`,
  `textosNoIdioma` — `tituloCurto`/`seoTitulo`/`altCapa` caem no título; `metaDescricao` no resumo).
- Blocos (`Bloco`, `TIPOS_BLOCO`, `INFO_BLOCO`), todos com `id` (`[a-z0-9]{4,16}`):
  `paragrafo` (texto) · `titulo` (`nivel` 2|3) · `lista` (`ordenada`, itens) · `imagem` (`url`, dimensões, `alt`,
  `legenda`) · `video` (`url` YouTube/Vimeo, `titulo`, `legenda`) · `destaque` (título opcional + texto) · `faq`
  (título opcional + perguntas) · `porque_boatzy` (título + introdução + lista padrão `ArtigoPasseio.porQue.*`) ·
  `cta` (título + texto + botão "Buscar embarcações").
- Marcação inline nos textos: `**negrito**`, `*itálico*`, `[link](/caminho)` (renderizada por `TextoRico`).
- `videoDeUrl(url)`: YouTube (`watch`, `youtu.be`, `shorts`, `embed`, `live`, `m.`) → embed
  `youtube-nocookie.com` + miniatura `i.ytimg.com/vi/<id>/hqdefault.jpg`; Vimeo → `player.vimeo.com`. Outros
  domínios → `null`.
- `normalizarExperiencia(unknown)` (corta tamanhos — `LIMITES` —, descarta tipos/idiomas desconhecidos) e
  `errosExperiencia(d, imagemAceita)`: rascunho exige slug, título pt (≥ 5), destino, UF e formatos; **publicar** exige
  em pt título curto, resumo, título e descrição para o Google, alt da capa, capa, ≥ 1 parágrafo e cada bloco preenchido.
  Erros de bloco vêm como `campo = 'bloco:<id>'`. `pendenciasTraducao(d, idioma)` conta campos sem tradução.
- `slugificar` (acentos fora, apóstrofo vira hífen: "Caixa d'Aço" → `caixa-d-aco`), `contarPalavras`,
  `minutosDeLeitura`, `urlsDeImagens`.
- Simulação (fora do repo): as 5 matérias do seed passam na validação de publicação e não perdem nada na normalização.

### 131.3 Servidor, upload e admin
- `src/lib/experiencias/server.ts` (server-only): `listarExperienciasPublicadas({ home?, regiao? })` (ordem, título;
  erro → `[]`), `buscarExperienciaPorSlug` (`React.cache`; `{ experiencia }` em qualquer status, `{ redirecionar }`
  para slug antigo de publicada, ou `null`), `cartaoExperiencia(e, idioma)` → `CartaoExperiencia`,
  `listarExperienciasAdmin({ q, status })` (ilike em título/slug/destino/cidade), `obterExperienciaPorId`,
  `tabelaExperienciasDisponivel`.
- Upload: `POST /api/administrator/conteudo/upload` → `processarUploadImagemExperiencia`
  (`src/lib/experiencias/upload-server.ts`): só admin; `preparar` (URL assinada do R2, JPG/PNG/WEBP até
  `MAX_IMAGE_SIZE_MB`) e `confirmar` (confere a assinatura binária). Chave
  `conteudo/experiencias/<id>/<rand8>-<nome>.<ext>`. `imagemExperienciaAceita(url)` aceita esse prefixo do storage ou
  `/images/...` do próprio site. O cliente usa `enviarImagem` (agora exportada de `src/lib/galeria-upload.ts`).
- Actions (`src/app/administrator/(admin)/conteudo/experiencias/actions.ts`):
  - `salvarExperiencia({ id, atualizadoEmBase, dados })` → `{ ok, id, slug, atualizadoEm }` | `{ ok: false, error, erros? }`.
    Normaliza e valida; recusa edição concorrente (compara `atualizado_em`); recusa slug em uso; ao mudar o slug de
    uma publicada, guarda o antigo em `slugs_anteriores` (e o tira de outras matérias se for reaproveitado);
    `publicado_em` só na primeira publicação; auditoria `experiencia.criar`/`experiencia.editar`
    (`financeiro_auditoria`); imagens que saíram da matéria são apagadas do storage depois da resposta (`after`).
  - `excluirExperiencia(id)`: auditoria `experiencia.excluir` e apaga as imagens.
  - Ambas revalidam `/administrator/conteudo` (layout), `/`, `/experiencias`, `/passeios/<slug>` (o endereço novo e
    o anterior, quando mudou), `/passeio-de-lancha/[regiao]` e `/sitemap.xml`.
- Menu: item **CONTEÚDO DO SITE** (`Newspaper`) com submenu **Experiências** no `AdminSidebar` (tipo `ItemMenu` ganhou
  `filhos?`; submenu sempre visível, indentado, com `aria-current`). `/administrator/conteudo` redireciona para
  Experiências. Cabeçalho e abas em `conteudo/_components/ConteudoAbas.tsx` (novas seções entram em `ABAS`).
- Telas:
  - `/administrator/conteudo/experiencias`: busca (GET `q`) + filtro (`status`), contagem, linhas com miniatura,
    status, Home, páginas-pilar, ordem, endereço, local, "Atualizada em" (`formatarDataHora`) e ações Editar,
    Ver no site/Pré-visualizar e Excluir (`BotaoExcluirExperiencia`, com confirmação). Aviso se a tabela não existe.
  - `/nova` (id gerado no servidor, `proximaOrdem` = maior ordem + 1) e `/[id]` → `FormExperiencia` (cliente):
    seletor de idioma com contagem de pendências (pt-BR obrigatório; nos outros, o texto pt aparece como sugestão);
    **Capa e chamada** (capa, alt, título, título curto, resumo); **Conteúdo** (`EditorBlocos`: adicionar no fim ou
    abaixo de qualquer bloco, mover, duplicar, remover); **Google e compartilhamento** (endereço gerado do destino até
    ser editado, título e descrição com contador do ideal 60/155, prévia do resultado do Google, palavras-chave,
    imagem 1200×630); **Publicação** (rascunho/publicada, mostrar na home, ordem, páginas-pilar); **Destino**
    (destino, cidade, UF, latitude/longitude, termos dos passeios relacionados). Barra de salvar fixa no rodapé,
    erros por campo, aviso ao sair com alterações. `CampoImagem` envia na hora e grava largura × altura.

### 131.4 Site público
- `/passeios/[slug]` (`src/app/passeios/[slug]/page.tsx`, dinâmica):
  - slug inválido/inexistente → 404; slug antigo → `permanentRedirect` (301); **rascunho só para admin**, com faixa
    "Rascunho" e `noindex`.
  - Hero com trilha, H1, data de publicação/atualização (`<time dateTime>`) e tempo de leitura; blocos
    (`BlocosExperiencia`); passeios relacionados (`getRoteirosParaSeo({ uf, termos, limite: 3 })`); "Outras
    experiências" (3 seguintes na ordem, circular); links das páginas-pilar.
  - Componentes em `src/components/experiencias/`: `BlocosExperiencia` (servidor; títulos com âncora `id`
    slugificada, imagens `next/image` com `figcaption`, `porque_boatzy` com `t.rich`), `TextoRico` (react-markdown só
    com `p/strong/em/a`; link interno → `next/link`, externo → nova aba `noopener noreferrer`),
    `VideoExperiencia` (cliente; YouTube como "fachada": miniatura + botão, iframe nocookie só no clique; Vimeo com
    iframe `loading="lazy"`), `CartaoExperienciaGrade`.
- Textos fixos em `messages/*/passeios-artigos.json` (`ArtigoPasseio`): `porQue.*`, `buscarEmbarcacoes`,
  `publicadoEm`, `atualizadoEm`, `leitura`, `outrasTitulo`, `verTodas`, `faqTitulo`, `assistirVideo`, `rascunho`.
- `/experiencias`: lista do banco (a primeira é o destaque); JSON-LD ItemList + Breadcrumb.
- Home: `MomentsSection` (servidor; `mostrar_na_home`) → `MomentsCarrossel` (cliente, o carrossel de antes); some se
  não houver matéria. `PasseiosLanchaSection` lista os destinos do banco.
- Páginas-pilar: seção de guias de destino lê `listarExperienciasPublicadas({ regiao })`; some se vazia.
- `next.config.ts`: `i.ytimg.com` em `images.remotePatterns`.

### 131.5 SEO
- Metadados (`metadadosPagina`, `src/lib/seo.ts`, que ganhou `palavrasChave` → `keywords` e `artigo`): `title`
  absoluto = título para o Google; description; canonical `/passeios/<slug>`; Open Graph **`article`** com
  `publishedTime`, `modifiedTime`, `section`, `tags` e `authors`; imagem OG (ou capa) com dimensões reais; Twitter
  `summary_large_image`; `robots` noindex em rascunho.
- JSON-LD (`src/lib/seo-schema.ts`):
  - `schemaArtigo` (reescrita): `Article` com `@id`, `headline` (≤ 110), `description`, todas as imagens,
    `datePublished`/`dateModified`, `inLanguage`, `author`/`publisher` Organization, `mainEntityOfPage`,
    `isPartOf` WebSite, `keywords`, `articleSection`, `wordCount`, `about` e `contentLocation` =
    `TouristDestination` (nome, `PostalAddress` cidade/UF/BR, `geo` quando há coordenadas, `containedInPlace`) e
    `video` (`schemaVideo` → `VideoObject` com nome, descrição, miniatura, `embedUrl`, `uploadDate`).
  - `BreadcrumbList` (Início › Experiências › título curto) e `FAQPage` quando há bloco de perguntas.
- Sitemap: cada matéria publicada com `lastModified = atualizado_em` e **todas as imagens** (image sitemap).
- Na página: um H1, H2/H3 com âncoras, `alt` em toda imagem, links internos (outras experiências, pilares,
  roteiros), datas visíveis.
- Robôs continuam recebendo pt-BR (§123.6); traduções servem a quem navega em inglês/espanhol.

### 131.6 Pendências
- **Aplicar `20261223_experiencias.sql` e depois `20261223b_experiencias_conteudo.sql`** antes do deploy. Sem elas, a
  home e `/experiencias` ficam sem matérias e `/passeios/<slug>` dá 404.
- Imagens órfãs: imagens enviadas numa matéria nova que nunca foi salva ficam no storage.
- Tradução automática (en/es) a partir do português: não entrou.
