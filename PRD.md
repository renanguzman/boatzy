# PRD — Boatzy (MVP)

## 1. Visão Geral

**Nome do Produto:** Boatzy  
**Tipo:** Marketplace (SaaS + App Web/Mobile)  
**Descrição:**  
Boatzy é uma plataforma que conecta proprietários de embarcações (lanchas, iates, jet skis) a usuários interessados em alugar experiências no mar de forma simples, segura e digital.

---

## 2. Objetivo do Produto

Validar um marketplace de aluguel de embarcações, garantindo:

- Oferta (barcos cadastrados)
- Demanda (usuários interessados)
- Transações reais (reservas pagas)

---

## 3. Público-Alvo

### Usuários (Locatários)
- Turistas
- Grupos de amigos
- Famílias
- Pessoas buscando experiências no mar

### Fornecedores (Owners)
- Donos de lanchas
- Donos de iates
- Operadores de passeios náuticos

---

## 4. Stack Tecnológica

- **Frontend:** React (Next.js)
- **Backend:** Node.js (Next.js API Routes)
- **Banco de Dados:** Supabase (PostgreSQL)
- **Autenticação:** Supabase Auth (OAuth: Google, Facebook, Apple; email/senha)
- **Hospedagem:** Vercel
- **Pagamentos:** Asaas — a plataforma recebe do cliente e repassa ao gestor (em implantação por fases, ver 6.6)

### 4.1 Identidade visual — paleta oficial (24/10/2026)

Paleta oficial da marca Boatzy. **Toda tela nova ou redesenhada deve usar só estas cores** (além de
cinzas neutros e das cores semânticas de status — erro, alerta, sucesso). Detalhes de uso e tokens: `SPEC.md` §2.3.

| Cor | Hex | Papel |
|---|---|---|
| Marinho | `#0E2F4F` | Cor principal: títulos, botões principais, rodapé, fundos escuros e overlays sobre foto |
| Turquesa | `#17B5B0` | Cor de apoio: ícones e realces sobre fundo escuro, selos, tintas de fundo |
| Amarelo destaque | `#FFC844` | **Uso extraordinário — ~10% das situações**, só para dar ênfase ou destaque quando necessário |
| Gradiente | `#0E2F4F → #17B5B0` | Destaque de palavras nos títulos de seção e selos |
| Areia | `#FBF7EF` | Fundo claro alternativo das seções |
| Grafite | `#1C2B36` | Texto corrido |

**Regra do amarelo:** é cor de exceção, nunca de base. Não usar em fundos de seção, texto corrido nem
como cor padrão de botões (o botão principal é marinho). Hoje aparece só na palavra de impacto do título
do hero ("O horizonte é **seu**") e, com a mesma função, na palavra de impacto da landing do proprietário
("Lancha ancorada é dinheiro **parado**", 26/10/2026; frase invertida em 09/12/2026), nas estrelas de nota, no selo **"Preço reduzido"** dos anúncios de
venda e no botão **"Conversar com o dono"** do detalhe do roteiro (única exceção de botão, decidida em
24/10/2026) — sempre com texto marinho. Qualquer novo uso deve substituir ou justificar a ênfase, não somar.

- ✅ **Aplicada na página inicial** (hero, vitrines, avaliações, benefícios, "Inspire-se"), no
  Header, no Footer, no card de embarcação e no banner de cookies (removido em 25/10/2026).
- ✅ **Aplicada em todo o site público (24/10/2026):** busca, detalhe de roteiro e embarcação,
  reserva e pagamento, vendas, área do cliente (minha conta, reservas, favoritos, conversas,
  notificações), login/cadastro/recuperação de senha, páginas institucionais (sobre, ajuda, contato,
  termos, privacidade, experiências, passeios), termos de aceite, chat e e-mails transacionais.
  Cada cor antiga foi trocada pela mais próxima da paleta: navy e azul royal → marinho; ciano/teal
  → turquesa; fundo cinza-claro das páginas → areia; estrelas de nota → amarelo destaque; pin
  ativo do mapa da busca → turquesa. Cores com significado (erro, sucesso, alerta, status de
  reserva, previsão do tempo, ícones de redes sociais) foram mantidas.
- ✅ **Ajuste nas páginas de roteiro, embarcação e checkout (24/10/2026):** o verde usado como
  cor decorativa (selo "Verificado", checks de itens inclusos, escudo de pagamento seguro, legenda
  "menor preço" do calendário) e nas confirmações (solicitação enviada, cupom/desconto, pagamento
  confirmado, termos aceitos, link copiado) passou para turquesa; campos ativos (data, pessoas, busca)
  ganharam contorno marinho. Mesmo critério aplicado às telas de sucesso de login/senha/contato, às
  mensagens de "salvo" de Minha Conta, aos requisitos de senha e ao detalhe de vendas. Continuam
  verdes só o status "Confirmada" de Minhas reservas (legenda de status) e o ícone do WhatsApp.
- ⏳ **Pendente:** painel do gestor (`/painel`) e admin (`/administrator`) ainda usam as cores
  antigas. Exceções (26/10/2026): a landing de acesso do proprietário (`/painel/login`) já nasceu com
  a paleta oficial, e as **logos novas** substituíram as antigas no menu lateral do painel, no topo do
  painel no celular e nas telas de recuperar/redefinir senha do painel.

---

## 5. Escopo do MVP

### 5.1 Funcionalidades Core

#### Usuário (Cliente) (role: cliente)
- ✅ Cadastro/Login em `/entrar` (Supabase Auth — email/senha, Google, Facebook, Apple)
- ✅ Cadastro por e-mail coleta **celular** (seletor de país com DDI + bandeira e máscara por país; padrão Brasil +55), **CPF** (máscara `000.000.000-00` + validação de dígitos verificadores) e exige **senha forte** com checklist de requisitos que marca cada regra em tempo real (≥8 caracteres, maiúscula, minúscula, número, caractere especial), seguida do campo **Confirmar senha** (29/10/2026): o usuário digita a senha de novo e vê "As senhas coincidem" ou "As senhas não coincidem"; o cadastro só é enviado com as duas iguais. Esses campos aparecem apenas no cadastro por e-mail — o fluxo SSO permanece inalterado; celular/CPF ficam `NULL` para contas SSO até serem completados em "Minha conta". Detalhes técnicos no `SPEC.md`.
- ✅ Role `cliente` atribuída automaticamente via `/api/auth/setup-cliente` após login/cadastro
- Buscar embarcações
- Visualizar detalhes
- Solicitar reserva
- Realizar pagamento
- Avaliar embarcação

#### Dono da Embarcação (role: gestor)
- ✅ Cadastro/Login exclusivo na landing do proprietário `/painel/login`, com abas **Criar conta** e **Já tenho conta** (Supabase Auth — email/senha, Google, Facebook, Apple). `/painel/cadastro` redireciona para a aba de cadastro (26/10/2026 — ver "Landing do proprietário")
- ✅ Role `gestor` concedida só após **aprovação do admin** do pedido de acesso (desde 22/10/2026 — ver "Pedido de acesso de gestor")
- ✅ Dashboard em `/painel` com visão geral (stats)
- ✅ Menu com Agendamentos e Embarcações
- ✅ Estrutura do banco de dados para embarcações (migration 002)
- ✅ Cadastro de embarcação com seleção de comodidades (tabelas `comodidade` e `embarcacao_comodidades`, migration 007)
- ✅ Cadastro de embarcação com seleção de equipamentos de segurança (tabelas `equipamentos_seguranca` e `embarcacao_equipamentos_seguranca`, migration 20261010); seção no Step Detalhes do painel (acima de Comodidades) e exibição no detalhe público da embarcação
- ✅ Cadastro de embarcação com seleção de acessórios (tabelas `acessorios` e `embarcacao_acessorios`, migration 20261011); seção "Acessórios da Embarcação" no Step Detalhes do painel (acima de Comodidades) e exibição no detalhe público da embarcação — ver SPEC §17.2
- ✅ Tela de administração "Cadastros Auxiliares" (`/administrator/cadastros-auxiliares`): CRUD simples (adicionar, editar, excluir) para os catálogos de Acessórios, Comodidades e Equipamentos de Segurança, em 3 abas — ver SPEC §37.1
- ✅ Filtro de busca (`/buscar`) por Acessórios e Equipamentos de Segurança, além de Comodidades — agora disponíveis nas duas abas (Embarcações e Roteiros); na aba Roteiros o filtro considera a embarcação vinculada ao roteiro — ver SPEC §37.2
- Upload de imagens (em desenvolvimento) — limite de **20 MB por arquivo** no cadastro/edição de embarcação e roteiro; arquivos acima do limite são bloqueados com a mensagem "O arquivo não pode ser maior que 20 MB." (validação no client e no servidor; ver SPEC § 13 → Upload de imagens).
- Definição de preço (em desenvolvimento)
- ✅ Gerenciamento de reservas de roteiro em `/painel/agendamentos` (Confirmar/Recusar com observação — ver 6.5)

---

## 6. Funcionalidades Detalhadas

### 6.0 Cabeçalho / Navegação Global

- ✅ O `Header` (site público, desktop e mobile) tem 3 links de navegação: **Roteiros** (`/buscar`), **Embarcações** (`/buscar?tipo=embarcacao`) e **Vendas** (`/vendas`). Substituem os antigos rótulos "Charters"/"Destinos"/"Experiências", que apontavam para rotas inexistentes (`/charters`, `/destinations`, `/experiences`).
- ✅ O `Footer`, bloco "Explorar", tem 4 links: **Roteiros** (`/buscar`), **Embarcações** (`/buscar?tipo=embarcacao`), **Vendas** (`/vendas`) e **Experiências** (`/experiencias`, ver 6.10).
- ✅ No `Header`, o antigo seletor de idioma ("PT") foi substituído pelo CTA (ícone `Megaphone`, pill marinho `#0E2F4F` com ícone turquesa — paleta oficial, ver 4.1) que leva à landing do proprietário (`/painel/login`) para visitante/cliente e direto a `/painel` para quem já é gestor (desde 26/10/2026; antes ia sempre a `/painel`). Presente tanto no desktop (ao lado do botão "Entrar") quanto no menu mobile (abaixo dos links de navegação). O rótulo muda conforme quem está logado: **"Anuncie sua embarcação"** para visitante/cliente, **"Minhas embarcações"** quando o usuário logado também tem o perfil de gestor (dono de embarcação) — checado no cliente via `user_roles` (RLS permite o próprio usuário ler suas roles).
- ✅ O link **Vendas** do `Header` (desktop e mobile) ganhou um selo circular pequeno com gradiente (azul → ciano) e o ícone `Tag`, ao lado do nome — o mesmo ícone já usado para "Vendas" em outros pontos do site (menu do painel, seletor de busca). O seletor de tipo de busca da Home (`SearchTypeToggle`, hero) deixou de mostrar a aba "Vendas" — quem quer anunciar/ver embarcações à venda usa o link do `Header`. O toggle da barra de busca compacta (`/buscar`) e o da própria página `/vendas` continuam mostrando as 3 abas normalmente.
- ✅ **Seletor de idioma** no `Header` (desde 26/10/2026): bandeira + sigla (PT / EN / ES) ao lado do "Entrar" ou do menu da conta; no celular, só a bandeira, ao lado do menu. Não aparece no painel nem no admin (sempre em português). Ver a seção "Site multi-idioma".
- ✅ O botão **"Entrar"** do `Header` (usuário deslogado) oferece duas portas de acesso, bem visíveis: **"Entrar como Cliente"** (`/entrar`) e **"Entrar como Proprietário"** (`/painel/login?aba=entrar` — abre a landing já na aba de login, desde 26/10/2026). No desktop é um dropdown (mesmo padrão visual do menu do usuário logado); no mobile são dois botões sempre visíveis (sem precisar abrir submenu) dentro do menu hambúrguer.

### 6.1 Autenticação

- ✅ Login via Supabase Auth: email/senha e OAuth — disponível tanto no site público (`/entrar`, role `cliente`) quanto no painel (`/painel/login`, role `gestor`).
  - ✅ Google — configurado e em produção.
  - ✅ Facebook — configurado e em produção (foto de perfil servida por `platform-lookaside.fbsbx.com`, domínio liberado no `next.config.ts`).
  - ✅ Apple — configurado e em produção.
- ✅ Botões de login social compartilhados via componente `SocialLoginButtons` (`src/components/auth/SocialLoginButtons.tsx`).
- ✅ Os três provedores retornam ao domínio final de produção (`https://www.boatzy.app`), não ao `*.vercel.app`. O redirect é derivado de `NEXT_PUBLIC_APP_URL`; requer alinhamento entre Vercel (env), Supabase Site URL e Redirect URLs. Detalhes no `SPEC.md`.
- ✅ Um mesmo e-mail pode acumular múltiplas roles (`cliente` + `gestor`), sem precisar criar conta nova.
- ✅ Login com provedores diferentes (Google/Facebook) usando o mesmo e-mail referencia **a mesma conta** — o Supabase faz vínculo automático de identidades por e-mail verificado (verificado em produção). Detalhes técnicos no `SPEC.md`.
- ✅ Roles são armazenadas em `user_roles` (Supabase, fonte da verdade). Lidas diretamente do banco nos Server Components.
- ✅ Cliente que tenta acessar `/painel` vê o **pedido de acesso de gestor** (formulário); aprovado pelo admin, a role `gestor` é adicionada sem destruir o vínculo de cliente. ~~"Tornar-me gestor" em um clique~~ (removido em 22/10/2026).
- ✅ Recuperação de senha do cliente: `/recuperar-senha` (solicita e-mail) → e-mail com link → `/auth/confirm` (valida token e cria sessão) → `/redefinir-senha` (define nova senha). Mensagem de envio é genérica (anti-enumeração de contas) e o link funciona em qualquer navegador/dispositivo (client dedicado com `flowType: 'implicit'`, evitando a exigência de PKCE do client principal). Detalhes no `SPEC.md`.
- ✅ Recuperação de senha do gestor: mesmo fluxo, rotas espelhadas (`/painel/recuperar-senha` → `/painel/auth/confirm` → `/painel/redefinir-senha`). Ao concluir, passa por `/api/painel/setup-role` (garante o registro do usuário, idempotente) antes de entrar em `/painel` — nem ele nem a recuperação de senha atribuem roles. Detalhes no `SPEC.md`.
- ✅ **E-mails da conta com a cara do Boatzy (29/10/2026):** confirmação de cadastro, recuperação de senha e os demais e-mails do login (link de acesso, convite, troca de e-mail, código de verificação, avisos de segurança) saem com o layout do Boatzy — logo, cores, botão de ação, link alternativo para copiar e rodapé — e **no idioma do usuário** (pt-BR, inglês ou espanhol; no cadastro, o idioma em que o site estava; no painel do gestor, sempre pt-BR). Os links continuam os mesmos de antes. Funciona pelo "Send Email Hook" do Supabase: exige configurar o hook no Supabase e o segredo na Vercel (passo a passo no `SPEC.md` §98). A logo também passou a aparecer no cabeçalho de todos os e-mails do Boatzy.
- Separação de perfis:
  - Cliente — acessa o hotsite (`/`), autenticado via social/email com role `cliente`
  - Gestor (Owner) — acessa o painel (`/painel`), com role `gestor`
  - Admin — acessa o painel (futuro)

---

### 6.2 Listagem de Embarcações

Campos:

- Nome
- Tipo (lancha, iate, jet ski)
- Capacidade
- Localização — onde a embarcação fica a maior parte do tempo (texto de apoio exibido no título da seção do cadastro)
- Preço por dia
- Descrição
- Fotos

---

### 6.3 Busca e Filtros

Filtros disponíveis:

- Localização ✅
- Data ✅
- Preço ✅ (faixa mín./máx.)
- Capacidade ✅ (pessoas)
- Tipo de embarcação ✅
- Duração do passeio ✅ (faixa em horas)

Ordenação do resultado ✅: relevância (padrão), mais recentes, melhor avaliação, preço (menor/maior), duração (menor/maior).

Visualização:

- Lista ✅
- Mapa (Google Maps) ✅ — abaixo da lista, plotando os resultados da página atual

#### ✅ Implementado — Alternância de Tipo de Busca (Roteiros / Embarcações)

- A busca do site é **orientada a roteiro**: as duas abas do toggle `SearchTypeToggle` (Hero Section e barra compacta de `/buscar`) retornam **roteiros** em `/buscar` — no fim, o usuário sempre seleciona um roteiro.
- **Roteiros** (padrão): permanece como sempre foi (local, data, pessoas).
- **Embarcações**: exibe o seletor adicional **Tipo de embarcação** (`TipoEmbarcacaoPicker`) — o usuário escolhe o tipo (Lancha, Iate, Jet Ski, …) dentre os que têm roteiro ativo vinculado, mais localização, data e pessoas; o resultado lista os **roteiros vinculados a embarcações daquele tipo**.
- Os filtros (local, data, pessoas) são preservados ao alternar entre as abas (o tipo de embarcação é descartado ao voltar para Roteiros).

#### ✅ Implementado — Barra de Busca Inteligente (Hero Section)

- `LocationPicker`: autocomplete de municípios com roteiros cadastrados, opção "Próximo de mim" via geolocalização do navegador, histórico de buscas recentes (localStorage). *(Corrigido em 19/10/2026 — ver "Campo Destino funcionando".)*
- ✅ Ao abrir o campo Destino da home, aparecem os **5 destinos populares** (cidades com mais roteiros ativos) e, ao digitar, também os **roteiros pelo título** — ver "Campo Destino — destinos populares e busca por título" (24/10/2026).
- `DatePicker`: calendário de 2 meses, datas passadas bloqueadas, opções de flexibilidade (Data exata, ±1, ±2, ±3, ±7 dias), totalmente em pt-BR.
- `GuestPicker`: contador +/− com mínimo 0, dropdown.
- Navegação para `/buscar?municipio=&data=&flex=&pessoas=` ao submeter.

#### ✅ Implementado — Busca por embarcação em duas etapas (lista de embarcações → roteiros da embarcação)

- A aba **Embarcações** volta a listar **embarcações** (com foto) como primeiro resultado — não roteiros. O usuário escolhe local, data, pessoas e opcionalmente o **tipo** de embarcação (`TipoEmbarcacaoPicker`); a busca (RPC `buscar_embarcacoes`, migration `20260718`, parâmetro `p_tipo_id`) retorna as embarcações que atendem o critério **e que têm ao menos um roteiro ativo vinculado** (senão o clique não teria roteiro para mostrar).
- **Só ao clicar em uma embarcação** da lista é que o cliente vai para a página própria
  `/embarcacoes/[id]/roteiros` (ver 6.4), que mostra a embarcação em detalhe e, abaixo, **todos os
  roteiros ativos que ela realiza** — sem reaplicar local/data/pessoas (esses já serviram para achar
  a embarcação certa) e sem paginação (mostra todos, num carrossel).
- O seletor `TipoEmbarcacaoPicker` lista apenas tipos com pelo menos um roteiro ativo vinculado (mesma filosofia do autocomplete de locais).
- Em `/buscar`: chip removível "Tipo: \<nome\>", título contextualizado ("Embarcações com Lancha em …"), grid com `EmbarcacaoCard` (foto, tipo, localidade, capacidade, avaliação/favorito) — o card leva para `/embarcacoes/[id]/roteiros`, preservando os filtros atuais para o botão "voltar" daquela página.
- A rota `/embarcacoes` (listagem) **redireciona** para `/buscar?tipo=embarcacao` preservando os filtros compatíveis, caindo na etapa "lista de embarcações". O endereço `/embarcacoes/[id]` **redireciona** para `/embarcacoes/[id]/roteiros` (desde 12/10/2026 não existe mais reserva direta de embarcação — ver "Embarcação sem preço e disponibilidade próprios").
- A aba **Roteiros** (padrão) não muda: continua retornando roteiros diretamente via `buscar_roteiros`.

#### ✅ Implementado — Filtro de comodidades (busca de embarcações)

- Na aba **Embarcações** de `/buscar`, novo botão **"Comodidades"** ao lado de "Filtros" (preço/duração), com badge mostrando quantas estão selecionadas.
- Abre um painel com **busca embutida** (digitar filtra a lista na hora) e a lista de comodidades em **grid de 2 colunas com rolagem interna** — pensado para as ~37 comodidades cadastradas (lista extensa; revisão de 04/11/2026, SPEC §17.3) sem virar um popover gigante nem quebrar no celular.
- A embarcação só aparece se tiver **todas** as comodidades marcadas (não basta ter uma). Chip removível "Comodidades: N" na barra de filtros; o filtro é preservado ao trocar local/data/pessoas.
- Só existe na aba Embarcações — comodidade é um atributo da embarcação, não do roteiro.
- Detalhes técnicos: SPEC §31.

#### ✅ Implementado — Página de Resultados `/buscar`

- Barra de busca compacta no topo (reutiliza os mesmos pickers com prop `compact`).
- Chips de filtros ativos com link de remoção individual.
- Grid de roteiros (4 colunas responsivo: 1 → 2 → 3 → 4).
- ✅ **Filtros inteligentes via RPC `buscar_roteiros`:**
  - **Localização:** município exato **ou** dentro de um raio de **50 km** do centro escolhido, por distância real (haversine).
  - **Data:** considera o calendário de disponibilidade do roteiro (dias de operação + bloqueios); com flexibilidade, basta um dia livre na janela.
  - **Pessoas:** verifica a capacidade da **embarcação vinculada** ao roteiro (`capacidade >= pessoas`). Roteiros sem embarcação vinculada não aparecem quando há filtro de pessoas.
  - **Ordenação:** mais próximos primeiro quando há localização; senão, mais recentes. Paginação server-side.
- `RoteiroCard`: imagem principal, badge de localidade, meta (pessoas/duração), nome, preço base.

#### ✅ Implementado — Filtros de preço/duração e ordenação dos resultados (10/08/2026)

Vale nas **duas abas** de `/buscar` (Roteiros e Embarcações), sempre resolvido no banco (paginação continua server-side).

- **Painel "Filtros"** (o botão que existia e não fazia nada agora abre de fato), com badge da quantidade de filtros ativos:
  - **Faixa de preço** — mínimo e máximo em R$, sobre o mesmo preço exibido no card. Item sem preço cadastrado não aparece quando a faixa está ativa.
  - **Duração do passeio** — faixas prontas (Até 3 horas, 3 a 6 horas, 6 a 12 horas, Dia inteiro, Mais de 1 dia) ou mínimo/máximo em horas. Na aba Embarcações, a embarcação aparece se **algum roteiro ativo dela** estiver na faixa.
  - Faixa invertida (mínimo > máximo) é corrigida automaticamente ao aplicar.
- **Ordenar por** (select ao lado da contagem de resultados): **Relevância** (padrão — mais próximos quando há localização, senão mais recentes), **Mais recentes**, **Melhor avaliação**, **Menor preço**, **Maior preço**, **Menor duração**, **Maior duração**.
  - "Melhor avaliação" usa a mesma média bayesiana das seções "Mais Bem Avaliados" da home (muitas notas boas vencem uma única nota 5); itens sem avaliação vão para o fim da lista, nunca são escondidos.
  - Na aba Embarcações, a ordenação por duração usa a **menor** duração entre os roteiros ativos da embarcação.
- Os filtros e a ordenação viram **chips removíveis** e ficam na URL (link compartilhável), sobrevivem a uma nova busca e à troca de aba. Quando zeram o resultado, o estado vazio oferece **"Limpar preço e duração"**.
- **Impacto no cadastro:** o campo "Duração" do roteiro (painel e admin) deixou de ser texto livre e passou a ser **número + unidade** (Horas/Dias) — é o que torna o filtro e a ordenação por duração possíveis. O rótulo exibido nos cards ("4 horas", "2 dias") passa a ser gerado a partir desse par. Roteiros já cadastrados tiveram a duração convertida automaticamente; os poucos cujo texto não tinha número reconhecível ficam sem duração e só não aparecem quando o filtro de duração está ativo. Detalhes técnicos em `SPEC.md` §18.3/§18.3-A/§18.6.

#### ✅ Implementado — Filtro por Modelo de Cobrança (busca de roteiros)

- No painel **"Filtros"** de `/buscar` (aba Roteiros), nova seção **"Modelo de cobrança"** com um botão para cada modelo do roteiro (ver 6.8 → Modelos de cobrança): **Passeios (Roteiro)** e **Por Diária** (o **Por Pessoa** saiu em 12/10/2026). Multi-seleção — pode marcar mais de um.
- Nenhum selecionado = sem filtro (mostra roteiros com qualquer modelo). Com um ou mais marcados, só aparecem roteiros que tenham **pelo menos um** dos modelos escolhidos ativo.
- Só existe na aba **Roteiros** — a aba Embarcações não tem esse filtro, pois embarcação não tem preço próprio (preço é do roteiro).
- Vira **chip removível** ("Cobrança: ...") e fica na URL, como os demais filtros avançados; sobrevive a uma nova busca de destino/data/pessoas.
- Detalhes técnicos: SPEC §33.9.

#### ✅ Implementado — Mapa dos resultados na busca (10/08/2026)

- No rodapé de `/buscar` (abaixo da paginação), nas **duas abas**, um mapa do Google mostra os resultados **da página atual** — o mapa acompanha filtros, ordenação e paginação.
- **Ao passar o mouse** sobre um ponto, abre um cartão com foto, nome, embarcação (nos roteiros) ou tipo (nas embarcações), cidade/UF e preço; o cartão inteiro é um link para a página de detalhes — o mesmo destino do card do grid. Ele permanece aberto ao tirar o mouse (senão não daria para clicar) e fecha no X ou num clique no mapa.
- O mapa se enquadra automaticamente em todos os pontos. Itens **sem localização cadastrada** ficam de fora e o cabeçalho informa "X de Y com localização"; se nenhum resultado tiver coordenada, a seção nem aparece.
- Visual alinhado ao design system: moldura branca com borda suave, pinos no azul da marca e mapa sem poluição (sem pontos de interesse nem transporte).

---

### 6.4 Página da Embarcação / Roteiro

Exibir:

- Galeria de imagens
- Informações completas
- Avaliações
- Localização
- Botão "Reservar"

#### ✅ Implementado — Página de Detalhes `/roteiros/[id]`

- Galeria: imagem principal (2/3 largura) + 2 miniaturas laterais.
- Specs row: ícones com Localização, Duração, Pessoas, Preço — layout com `min-w-0` + `truncate` para evitar overflow.
- "Sobre a Embarcação": foto principal grande da embarcação (clicável, abre `EmbarcacaoFotosModal` com galeria completa e especificações), nome, tipo, modalidade de capitão e link **"Veja outros roteiros desta embarcação"** (nova aba) — ver "Detalhe do roteiro — foto da embarcação em destaque" abaixo.
- Equipamentos de Segurança, Acessórios e Comodidades a bordo: desde 24/10/2026 ficam **dentro** de "Sobre a Embarcação", num bloco recolhível "Equipamentos e Acessórios da embarcação" (ver abaixo).
- "O que está incluído": itens do catálogo vinculados ao roteiro (`roteiro_catalogo`).
- "Itinerário": timeline vertical com gradiente — **Embarque**, **paradas intermediárias cadastradas pelo gestor (0, 1 ou várias)** e **Desembarque** (ver "Paradas do itinerário do roteiro" abaixo).
- Avaliações: lista com média e comentários; **sem nenhuma avaliação a seção não aparece** e o roteiro ganha o selo "Novo no Boatzy" (desde 24/10/2026 — ver "Página do roteiro otimizada para conversão no celular").
- Sidebar `BookingCard`: seleção de data e pessoas, resumo de preço com a taxa de serviço **embutida** nos valores (dinâmica — taxa geral da plataforma ou específica do gestor dono do roteiro, configuráveis em `/administrator/taxas`; ver 6.11; desde 19/10/2026 a taxa não aparece em linha própria), total estimado, botão "Solicitar Reserva" → `/reservas/novo`.
- ✅ O calendário de data do `BookingCard` respeita a **disponibilidade do roteiro**: datas fora dos dias de operação ou bloqueadas pelo gestor aparecem riscadas e não selecionáveis (ver 6.8 → Disponibilidade do roteiro).
- ✅ Bloco **"Fale com o dono da embarcação"** na sidebar, logo abaixo de Favoritar/Compartilhar (oculto para o próprio dono vendo seu roteiro) — *substituiu o botão "Converse com o dono" em 24/10/2026*: ícone de conversa, instrução "Tire suas dúvidas antes de reservar. A conversa acontece aqui pelo Boatzy.", caixa de texto de 2 linhas e botão **"Conversar com o dono"** (secundário, para não competir com "Solicitar Reserva"). O que o cliente escreve vai como **rascunho** para o chat (`/roteiros/[id]/chat`) — ele revisa e envia lá, depois do aviso "converse pela plataforma" quando for a primeira vez; não é enviado sozinho. Sem texto, o chat abre com a mensagem padrão de sempre. Deslogado, passa pelo login e volta ao chat com o texto preservado. Ctrl/⌘ + Enter também abre a conversa. Na pré-visualização do painel, só avisa. Ver 6.8 → Chat e `SPEC.md` §75. *Desde 25/10/2026 a conversa abre em modal sobre o detalhe, com assuntos sugeridos (logado) — ver "Confirmação da reserva — conversa com o dono em modal".*

#### ✅ Implementado — Modal de Fotos da Embarcação (`EmbarcacaoFotosModal`)

- Trigger: a própria foto principal da embarcação, em tamanho grande, com o selo "📷 N fotos" sobreposto (desde 23/10/2026; antes era uma pílula "Ver fotos desta embarcação").
- Modal: backdrop escuro + blur, painel `max-w-4xl`, header gradiente navy.
- Navegação: setas ◀ ▶, teclado (ESC fecha, ← → navega), contador "N / total".
- Thumbnails: strip no rodapé com ring cyan no ativo.
- Footer de especificações: capacidade, comprimento, quartos, tripulação, modalidade do capitão.

#### ✅ Implementado (v1) — Página `/embarcacoes/[id]/roteiros`

- Destino do card da embarcação na busca (aba Embarcações, ver 6.3): mostra a embarcação em
  detalhe — galeria de fotos, badge de tipo, descrição, especificações técnicas
  (capacidade, comprimento, quartos, suítes, banheiros, tripulação) e comodidades a bordo, além do
  botão "Converse com o dono". É a página da embarcação (`/embarcacoes/[id]` redireciona para cá).
- Logo abaixo das características (Pessoas, Tripulação, Quartos, Banheiros, Comprimento), um
  **carrossel "Roteiros desta embarcação"** com todos os **roteiros ativos** que aquela embarcação
  realiza (roteiros inativos nunca aparecem); equipamentos de segurança, acessórios, comodidades e
  o botão de chat vêm depois. Clicar num roteiro leva ao detalhe normal (`/roteiros/[id]`).
- ✅ 19/10/2026 — o carrossel subiu para logo abaixo das características (antes ficava no fim da
  página) e passou a se comportar como o "Coleção de experiências" da home: ocupa a largura toda,
  mostra ~4 roteiros no desktop / ~2 no tablet / ~1 no celular com uma fatia do próximo à mostra,
  rola de lado por arraste (celular) ou pelas setas (tablet/desktop), e as setas ficam
  desabilitadas quando não há mais para onde rolar. O card do roteiro é o mesmo da busca, com as
  mesmas informações e layout.
- Botão "voltar" (na galeria) retorna à busca com os filtros originais (local/data/pessoas/tipo).
- ✅ 19/10/2026 — preço dos cards igual ao do detalhe e do checkout (com a taxa de serviço). Vindo da
  busca com data, cada card mostra o preço daquela data ("em dd/mm") e o link leva os filtros ao
  detalhe do roteiro (ver "Preço ao cliente sincronizado").
- Primeira versão — mapa de localização, avaliações e favoritar a embarcação nesta tela ficam para
  uma refinada seguinte, a pedido do usuário.

---

### 6.5 Sistema de Reservas

Fluxo (desde 30/09/2026 — ver 6.6):

1. Selecionar data, duração, pessoas e adicionais
2. Enviar a solicitação (grátis) → **Pendente**
3. Gestor aceita (ou recusa) → **Aguardando pagamento** (a data fica reservada)
4. Cliente paga pelo Boatzy (Pix ou cartão) no prazo → **Confirmada**
5. Data do passeio passa → **Concluída** (libera a avaliação)

Status: Pendente · Aguardando pagamento · Confirmada · Concluída · Recusada (gestor) · Cancelada
(cliente) · Pagamento expirado (prazo terminou sem pagamento; data liberada).

#### ✅ Implementado — Solicitação de reserva de **roteiro** (cliente → gestor)

Fluxo de **solicitação** (sem pagamento nesta etapa). Detalhes técnicos: SPEC §20.

- No detalhe do roteiro (`BookingCard`), **Data** e **Pessoas** são **obrigatórios**; se o cliente
  chegou pela busca, os campos vêm **pré-preenchidos** com os filtros (data/flex/pessoas).
- Os **adicionais** (produtos/serviços do catálogo, quando o roteiro tem algum vinculado) são
  selecionados direto no `BookingCard`, num accordion fechado por padrão — entre o campo Pessoas e
  o resumo de preço — com título persuasivo, convidando ao clique: **"Deixe seu passeio
  inesquecível!"** (chamada) / **"Este roteiro tem N opcionais para você. Clique e confira!"**
  (subtítulo), trocando para **"Torne seu passeio inesquecível"** + contagem/valor selecionado
  assim que algo é marcado — visível mesmo com o accordion fechado. Cada item marcado entra na
  linha "Adicionais" do "Valor estimado" em tempo real. Os selecionados são registrados na
  solicitação.
- ~~O detalhe do roteiro/embarcação não mostra a taxa de serviço… a taxa só é exibida em
  `/reservas/novo`.~~ Desde 19/10/2026 **nenhuma tela do cliente mostra a taxa de serviço**: todos
  os valores já vêm com ela embutida (ver "Taxa de serviço invisível ao cliente").
- "Solicitar Reserva" leva a `/reservas/novo`, que **exige login** e mostra um resumo; ao confirmar,
  cria a reserva como **Pendente** com `cliente_id`, data/hora da solicitação e **snapshot** dos
  valores e adicionais.
- **Previsão do tempo:** acima dos dados da embarcação/roteiro, `/reservas/novo` mostra um card com
  a previsão meteorológica (via Open-Meteo, API gratuita) para a data e o local escolhidos —
  temperatura, sensação térmica, vento, chance/volume de chuva, índice UV, nascer/pôr do sol e uma
  previsão hora a hora, esta numa segunda camada expansível. O card **nasce colapsado** (só o
  resumo — ícone, temperatura, condição, data — fica visível) para não ocupar espaço logo no topo
  da página; um clique no cabeçalho expande os detalhes. Deixa claro, com destaque visual e link
  para a fonte, que é uma previsão sujeita a mudanças e que o Boatzy não se responsabiliza pela
  exatidão dela. Sem coordenadas cadastradas, a seção simplesmente não aparece; para datas muito
  distantes (> 15 dias, limite da previsão diária gratuita) ou falha na consulta, mostra um aviso
  neutro (também colapsável) no lugar — nunca impede a solicitação de reserva.
  - ✅ 19/10/2026 — data distante: título "A previsão do tempo estará disponível a partir dos 15
    dias que antecedem seu passeio.", ícone de ampulheta (espera, não erro — antes uma nuvem
    cortada, que parecia falha do site) e texto aberto sem a primeira linha cortada (o mesmo corte
    no aviso de falha também foi corrigido). O limite passou de 16 para 15 dias, que é o alcance
    real da API (com 16, a data no limite caía no aviso de falha).
- No painel (`/painel/agendamentos`), o gestor vê as solicitações dos seus roteiros (Pendentes em
  destaque) e pode **Confirmar** ou **Recusar**, escrevendo uma **observação** retornada ao cliente.

**Status da reserva:** `pendente` → `confirmada` | `recusada` (gestor) | `cancelada` (cliente);
`confirmada` → `concluida` (automático, quando a data passa) | `cancelada` (cliente).

#### ✅ Implementado — Novos status: `cancelada` e `concluida` (migration 025)

- **`cancelada`** — cancelamento feito pelo **cliente** (botão "Cancelar reserva" em `/minhas-reservas`, com confirmação), permitido enquanto a reserva está `pendente` ou `confirmada`. Difere de `recusada`, que é a negativa do gestor. Grava `cancelada_em`.
- **`concluida`** — reserva `confirmada` cuja data já passou. Transição **automática (lazy)**: roda ao abrir `/minhas-reservas` e `/painel/agendamentos` (sem cron). É o gatilho para a avaliação do cliente (ver 6.7).
- Painel: calendário e detalhe exibem os 5 status (Pendente = laranja, Confirmada = verde, Recusada = vermelho, Cancelada pelo cliente = cinza, Concluída = azul), com legenda atualizada.
- Política formal de cancelamento (prazos/reembolso): cadastro, atribuição, política congelada, exibição e cancelamento com reembolso pelo cliente, gestor, equipe e suporte, estorno automático, repasse/contabilidade e "Cliente não compareceu" implementados em 17/12/2026 (§6.18); remarcação na Fase D.

#### ✅ Implementado — Agendamentos/Reservas no painel (gestor): calendário e lista

`/painel/agendamentos` (menu **Agendamentos/Reservas**) exibe todas as reservas das
embarcações/roteiros do gestor em duas abas: **Calendário** e **Lista de reservas**. Detalhes
técnicos: SPEC §20.4–20.5.

- A **última aba vista fica salva** (cookie, 1 ano): ao voltar ao menu, o gestor cai direto nela.
- **Calendário:** visualização **Mês** (default) e **Semana**, com navegação anterior/hoje/próximo.
  Dias com reserva são sinalizados por **cores de status**: Pendente = laranja, Confirmada = verde,
  Cancelada = vermelho. **Diferenciação por tipo** (roteiro vs embarcação) com ícone próprio.
  Legenda. Pendentes ficam numa lista lateral.
- **Lista de reservas (29/10/2026):** o mesmo conteúdo do calendário em forma de **linha do tempo**,
  com o marcador "Hoje". A **próxima reserva** ganha destaque máximo (card em destaque com "Hoje",
  "Amanhã" ou "Em N dias"); as **que estão por vir** têm destaque secundário; as **que já passaram**
  aparecem esmaecidas (as 3 mais recentes, com opção de ver as anteriores). Cada reserva mostra dia,
  horário, status, status do pagamento, cliente, roteiro/embarcação, pessoas e valor.
- Clicar em uma reserva (em qualquer aba) abre `/painel/agendamentos/[id]` com **todos os dados do
  cliente e do pedido**, valores e a opção de **Confirmar** ou **Cancelar**, com observação ao cliente.
- Coluna `reserva.tipo` (`roteiro`|`embarcacao`, migration 022) prepara o calendário para reservas
  de embarcação.

#### ✅ Implementado — Menu do cliente + "Minhas reservas"

- O avatar do cliente no `Header` abre um menu com **Minhas reservas**, **Minha conta** e **Sair**.
- `/minhas-reservas`: o cliente vê todas as reservas que solicitou com status, dados do pedido,
  adicionais, total e a **resposta do gestor** (observação + data). Detalhes: SPEC §20.6.
  **Reorganizada em 29/11/2026 (SPEC §111):**
  - Duas seções em accordion: **"Próximas e pendentes"** (aguardando confirmação, aguardando pagamento e
    confirmadas, aberta, da data mais próxima para a mais distante) e **"Histórico"** (concluídas, canceladas,
    recusadas e expiradas, recolhida, da mais recente para a mais antiga), cada uma com contador. Com reserva
    concluída ainda sem avaliação, o histórico mostra o selo "N para avaliar" mesmo fechado.
  - **Filtro por situação** em chips roláveis no celular (Todas, Aguardando confirmação, Aguardando pagamento,
    Confirmadas, Concluídas, Canceladas e recusadas), cada um com contador e escondido quando é zero.
  - **"Ver mais"**: 10 por seção, mais 10 a cada clique, sem perder a posição. Filtro e quantidade ficam na URL, então
    voltar do detalhe mantém a lista.
  - **Card resumido**: foto, nome, local, data, pessoas, valor (selo "Pago" se pago pelo Boatzy) e situação. Uma faixa
    aparece só quando há algo a fazer: **pagar até…** (botão Pagar), **cobrança adicional**, **avaliar** o passeio
    concluído, ou o **recado do proprietário** (2 linhas). Rodapé com "Conversar com o dono" (com contador de não
    lidas) e "Ver detalhes". No histórico o card é mais compacto.
  - Adicionais, equipe, recado completo, cancelar e comprovante ficam em **Ver detalhes** (`/minhas-reservas/[id]`).
    Os avisos do sino que apontavam para o card na lista agora abrem o detalhe da reserva.
- `/minha-conta`: o cliente vê seus dados (avatar, nome, e-mail, "cliente desde", provedores de login vinculados) e **edita** nome, CPF (máscara + validação), celular (seletor de país + máscara) e **data de nascimento** (campo opcional, tipo data, sem restrição de idade — só valida que a data existe e não é futura). Tem também a seção **"Meu endereço"** (totalmente opcional): CEP, estado, município, bairro, logradouro, número e complemento — ao preencher o CEP os demais campos são autopreenchidos via ViaCEP (mesma lógica do cadastro de roteiro). Tem também a seção **"Notificações"** com o toggle **"Receber e-mail de notificação de novas conversas"** (padrão habilitado). Quando ativo, o usuário recebe **um e-mail agrupado** avisando de mensagens de chat não lidas — nunca um e-mail por mensagem: um job (Vercel Cron, a cada 5 min) aplica uma **janela anti-bombardeio** (envia após ~5 min sem novas mensagens, no máximo ~30 min) e junta tudo num único aviso via Resend. Detalhes: SPEC §21.4c. Também **altera a senha** — mas **apenas para contas criadas por e-mail** (exige a senha atual + nova senha forte com checklist); contas somente-SSO veem um aviso de que a senha é gerenciada pelo provedor. Detalhes: SPEC §20.6 / §Minha conta.

#### ⛔ Descontinuado (12/10/2026) — Reserva de **embarcação** pelo site

> Removido: a embarcação deixou de ter preço e disponibilidade próprios e não é mais reservada
> diretamente — toda reserva nova é de roteiro. Reservas antigas do tipo embarcação continuam
> visíveis (calendário do gestor, agendamentos, "Minhas reservas", pedidos). O botão "Converse com o
> dono" foi mantido, agora na página `/embarcacoes/[id]/roteiros`. Ver "Embarcação sem preço e
> disponibilidade próprios". Histórico abaixo.

- A página `/embarcacoes/[id]` ganhou a sidebar `EmbarcacaoBookingCard` (data/pessoas obrigatórios,
  disponibilidade, preço/dia + taxa) — mesmo fluxo do roteiro, **sem adicionais**.
- Confirmação compartilha `/reservas/novo` (agora `?roteiro=` ou `?embarcacao=`) e a action
  `criarReserva` (multi-tipo).
- ⚠️ Desde a busca orientada a roteiro (ver 6.3), a listagem `/embarcacoes` redireciona para
  `/buscar` — o detalhe da embarcação e este fluxo de reserva seguem ativos, mas acessíveis apenas
  por **link direto** (sem entrada pela busca).
- Reservas de embarcação aparecem no calendário do gestor, no detalhe `/painel/agendamentos/[id]` e
  em "Minhas reservas", com o ícone/diferenciação de tipo. Detalhes: SPEC §20.7.
- ✅ Botão **"Converse com o dono"** na sidebar `EmbarcacaoBookingCard` (oculto para o próprio dono
  vendo sua embarcação) → `/embarcacoes/[id]/chat`, que abre o chat da plataforma com o dono da
  embarcação (ver 6.8 → Chat).

#### ✅ Implementado — Bloqueio automático de datas com reserva confirmada

- Uma embarcação pode realizar vários roteiros e também pode ser reservada diretamente — a partir
  de agora, uma reserva **confirmada** em qualquer um desses caminhos bloqueia a mesma data em
  **todos os outros**: nos demais roteiros que usam aquela embarcação, na reserva direta da
  embarcação e no próprio roteiro que gerou a reserva. A checagem é sempre pela embarcação (o
  recurso realmente compartilhado), não apenas pelo roteiro isolado.
- Só reserva **confirmada** bloqueia — solicitações **pendentes** continuam podendo coexistir
  livremente até o gestor decidir qual confirmar.
- O calendário de `/roteiros/[id]` já nasce refletindo isso (datas somem do
  seletor, junto dos bloqueios manuais do gestor); tentar solicitar ou confirmar uma reserva numa
  data já tomada é recusado com uma mensagem clara.
- No painel, ao abrir uma solicitação pendente cuja data já foi tomada por outra reserva
  confirmada, um aviso destacado avisa o gestor antes de ele tentar confirmar — a decisão de
  recusar continua manual, nada é feito automaticamente.
- Detalhes técnicos: `SPEC.md` §15-B → "Bloqueio por reserva confirmada".

#### ✅ Implementado — Limite de pessoas pela capacidade (01/10/2026)

- Na reserva de roteiro ou de embarcação, o número de pessoas não passa da capacidade: o seletor
  trava no máximo (o menor entre a capacidade do roteiro e a da embarcação — no modelo Por Pessoa,
  também o máximo do modelo) e mostra "Capacidade máxima: N pessoas".
- Quem chega da busca com um grupo maior tem o número ajustado ao máximo, com o aviso "Este passeio
  comporta até N pessoas — ajustamos o tamanho do grupo".
- A confirmação e a criação da reserva também validam (protege contra URL editada).
- Detalhes técnicos: SPEC §27-B.

#### ✅ Implementado — E-mail ao gestor a cada nova solicitação (01/10/2026)

- Assim que um cliente envia uma solicitação de reserva (roteiro ou embarcação), o gestor recebe um
  e-mail no mesmo padrão visual das demais comunicações do Boatzy, com tudo o que foi pedido: passeio,
  embarcação, local, data (ou período), flexibilidade, pessoas, modalidade, duração, quem solicitou e
  quando, adicionais escolhidos e os valores (quanto ele recebe, a taxa paga pelo cliente, desconto e
  total) — e um botão para abrir a solicitação no painel.
- Se o gestor não estiver logado, ele faz o login e cai direto na solicitação (antes ia para o início
  do painel).
- O e-mail não traz contato do cliente: a conversa segue pelo chat da plataforma.
- Detalhes técnicos: SPEC §20.9.

#### ✅ Implementado — Aplicação de cupom de desconto na reserva

- Em `/reservas/novo` (roteiro ou embarcação), o cliente pode informar um código de cupom antes
  de enviar a solicitação: campo + botão "Aplicar" que valida na hora (sem recarregar a página,
  como em qualquer e-commerce) e já mostra o desconto refletido no "Total estimado".
- Todas as regras do cupom (cadastradas no admin — ver 6.11) são checadas: cupom existe e está
  ativo, dentro da vigência, pedido mínimo atingido, limite de uso total e por cliente ainda
  disponíveis. Cada erro tem mensagem específica.
- O desconto sai **só da taxa de serviço** da Boatzy e é **limitado ao valor dela** (desde
  30/09/2026 — antes o excedente abatia o total). O cliente paga no mínimo o valor dos itens e o
  gestor recebe esse valor integral; quando o cupom é maior que a taxa, a tela avisa que o desconto
  foi limitado. Em reserva sem taxa de serviço, o cupom é recusado. (Desde 19/10/2026 os avisos ao
  cliente não citam a taxa: "Este cupom tem um desconto máximo por reserva…" / "Este cupom não se
  aplica a esta reserva." — a regra não mudou.)
- **Segurança contra força bruta**: 5 tentativas de cupom malsucedidas seguidas (mesmo cliente)
  bloqueiam o campo por 15 minutos, com contagem regressiva visível. A validação final é sempre
  refeita no servidor no momento do envio — o que o cliente vê na pré-visualização nunca é
  aceito "de olhos fechados".
- O uso é registrado (rastreável, para eventual repasse a um parceiro) só quando a reserva é
  efetivamente solicitada, nunca durante a pré-visualização. Se o cupom deixar de valer entre a
  pré-visualização e o envio (ex.: limite esgotado por outro cliente nesse meio-tempo), a
  solicitação não é criada e o cliente é avisado.
- O desconto aplicado aparece tanto para o cliente ("Minhas reservas") quanto para o gestor
  (`/painel/agendamentos/[id]`).
- Detalhes técnicos: `SPEC.md` §20.8.

**Próximos passos:** refinamentos do calendário (filtros por tipo/status); pagamento (Asaas, ver 6.6).

---

### 6.6 Pagamentos

Gateway: **Asaas** (substitui o Stripe Connect previsto originalmente). O Boatzy passa a
intermediar o pagamento: o cliente paga pela plataforma (Pix ou cartão), o valor fica sob controle
do Boatzy e, **48h após o passeio** (sem disputa), o valor do gestor é repassado; a comissão fica
com a plataforma. Tudo controlável pelo painel admin (cobranças, estornos, repasses, disputas,
conciliação e auditoria).

Planejamento completo — fatos da documentação do Asaas, modelo de dinheiro recomendado (custódia
Boatzy + repasse por Pix), regras de negócio, decisões pendentes e fases:
`docs/planejamento-pagamentos-asaas.md`. Implantação **por fases**, cada uma deployável.

#### ✅ Implementado — Fase 0: Fundação (30/09/2026)

- Conexão com o Asaas configurada só por variáveis de ambiente do servidor (sandbox ou produção,
  deduzido da chave; configuração incoerente é recusada).
- Recebimento de eventos do Asaas (webhook) com token de autenticação, gravação única por evento
  (o Asaas pode reenviar o mesmo evento) e processamento depois da resposta, com reprocessamento
  automático diário e manual pelo admin.
- Admin → **Financeiro → Integração**: testar a conexão (mostra o saldo da conta), ver e cadastrar o
  webhook do Boatzy na conta Asaas, reativar a fila quando o Asaas a pausar, e acompanhar/reprocessar
  os eventos recebidos.
- **Ainda não há cobrança**: nesta fase os eventos são só registrados (ficam como "ignorados") — a
  reserva continua sendo uma solicitação sem pagamento.
- Detalhes técnicos: SPEC §34.

#### ✅ Implementado — Fase 1.1: Modelo de dados e configurações (30/09/2026)

- O Boatzy passa a ter sua própria base de pagamentos para conciliação, sem depender do painel do
  Asaas: **pedido** (1 por reserva — o que o cliente paga, com número amigável #1001…),
  **pagamentos** (cada tentativa: Pix ou cartão, valores, tarifa, líquido, comprovantes),
  **descontos** (ligados ao cupom já existente), **parcelas**, **histórico de movimentos** e
  **estornos**, com o cliente ligado ao usuário interno.
- **Cartão:** guardamos só a **bandeira e os 4 últimos dígitos**. O número completo nunca passa
  pelo Boatzy (o cartão é digitado na página de pagamento do Asaas).
- Admin → **Financeiro → Configurações**: ligar/desligar Pix e cartão, **parcelamento máximo do
  cartão definido globalmente** (começa em 1x, à vista) e valor mínimo por parcela, prazo para o
  cliente pagar e horas para o repasse. Mostra a comissão vigente com atalho para **Taxas**, onde
  ela continua sendo configurada (geral e por gestor). Toda alteração fica registrada numa
  auditoria que não pode ser editada nem apagada.
- A reserva passa a guardar a taxa do gestor no momento da solicitação mesmo quando o preço é
  "a combinar" — é essa taxa que vale quando o gestor definir o preço no aceite.
- Detalhes técnicos: SPEC §34.8–34.10.

#### ✅ Decisões de negócio (30/09/2026)

- **Comissão (D7):** paga pelo **cliente**, somada ao preço (o gestor recebe o valor dos itens
  integral); a **tarifa do Asaas é absorvida pelo Boatzy**; o **cupom sai só da comissão**; vale a
  **taxa do gestor no momento da solicitação** (Admin → Taxas: geral ou específica).
- **Parcelamento (D3):** configurável globalmente no admin, começando **só à vista (1x)**.
- **Repasse (D6):** **48h após o fim do passeio**, e **somente se o gestor marcar que o passeio foi
  realizado com sucesso**.
- **Tarefas automáticas:** rodarão pelo **agendador do Supabase** — configuração pendente.

#### ✅ Implementado — Fases 1.2 e 1.3: Aceite, pagamento e confirmação (30/09/2026)

- **Novo fluxo da reserva:** o cliente solicita (grátis) → o gestor **aceita** → a reserva fica
  **Aguardando pagamento** (a data já fica reservada para ele) → o cliente paga pelo Boatzy → a
  reserva é **Confirmada** automaticamente quando o pagamento é aprovado. Sem pagamento no prazo
  (24h por padrão, nunca depois do dia do passeio), a solicitação **expira**, a cobrança é removida
  e a data volta a ficar livre.
- **Gestor:** o botão vira "Aceitar e enviar cobrança". Se o preço era "a combinar", ele informa o
  valor na hora e vê a prévia: quanto recebe, a taxa, o desconto e quanto o cliente paga. O detalhe
  da reserva mostra o pagamento (pendente até…, pago em…, valor dele).
- **Cliente:** e-mail "pague até…" com link; em "Minhas reservas", botão **Pagar**; página de
  pagamento com **Pix** (QR Code + copia e cola, confirma sozinho) ou **cartão de crédito** (página
  segura do Asaas, com parcelas dentro do limite configurado — hoje só à vista). O CPF é pedido se
  faltar no cadastro. E-mails de pagamento confirmado (cliente e gestor) e de prazo expirado.
- **Cancelamento pelo cliente:** liberado enquanto a reserva está pendente ou aguardando pagamento
  (nada é cobrado). Reserva já paga: por enquanto só combinando com o gestor — o cancelamento com
  reembolso entra na Fase 2.
- **Chave geral** em Admin → Financeiro → Configurações: "Exigir pagamento no aceite" (desligada, o
  aceite volta a confirmar direto, sem cobrança).
- Textos públicos (FAQ e página de solicitação) atualizados para o novo fluxo.
- Detalhes técnicos: SPEC §34.11–34.14.

#### ✅ Implementado — Fase 1.4: Admin → Pedidos (30/09/2026)

- Novo menu **Pedidos** no admin com **todos os pedidos da plataforma**: indicadores no topo
  (aguardando, pagos, total recebido, valor dos gestores, comissão, tarifas do Asaas e margem do
  Boatzy — seguem os filtros), busca por nº do pedido, cliente, gestor, e-mail, item, cupom ou ids do
  Asaas, filtros por status, forma de pagamento e período, ordenação, paginação e **exportação para
  Excel**.
- **Detalhe do pedido** com tudo o que aconteceu: resumo financeiro (quanto o cliente pagou, quanto é
  do gestor, comissão, desconto, tarifa do Asaas e margem), cada tentativa de pagamento com todos os
  dados da transação (ids do Asaas, datas, valores líquidos, cartão mascarado, parcelas, Pix, fatura e
  comprovante, histórico de movimentos, estornos), os eventos recebidos do Asaas, uma **linha do
  tempo** única (cliente, gestor, Asaas, sistema e admin), dados completos do cliente, do gestor e da
  reserva (com adicionais, atendentes e o aceite do termo) e o cupom usado.
- **Controle do admin**: sincronizar com o Asaas, prorrogar o prazo de pagamento, expirar o pedido,
  cancelar uma cobrança pendente, reenviar o e-mail ao cliente e registrar anotações internas — tudo
  registrado na auditoria, com motivo obrigatório nas ações que alteram o pedido. Pedidos não são
  criados nem excluídos manualmente (nascem do aceite do gestor e são registro financeiro).
- Admin → Financeiro → Integração passou a mostrar as **chaves Pix** da conta Asaas (com botão para
  criar uma chave aleatória): sem chave ativa, o Asaas recusa pagamentos por Pix — o cliente agora vê
  "Pix indisponível, use o cartão" e a falha fica registrada no pedido.
- Detalhes técnicos: SPEC §34.15.

#### ✅ Implementado — Cobrança avulsa do gestor (29/10/2026)

Depois de uma reserva confirmada (ou já concluída), o gestor pode cobrar do cliente algo que não
estava na reserva — um produto ou serviço do catálogo, uma taxa ou qualquer item com descrição livre —
e o cliente paga pelo Boatzy, com o mesmo rastreio do pagamento da reserva.

- **Gestor — detalhe da reserva (`/painel/agendamentos/[id]`)**: card **Cobranças adicionais** com
  **Nova cobrança**: título, itens (do catálogo, com valor preenchido e editável, ou livres — taxa,
  produto, serviço, outro), quantidade e valor; **total editável** (desconto ou acréscimo, com motivo
  obrigatório); formas permitidas (**Pix e/ou cartão**) e, no cartão, **em até quantas vezes**; prazo
  para pagar e recado ao cliente. Prévia: você recebe / taxa de serviço / cliente paga. Depois de
  gerada: **copiar link** e **enviar no WhatsApp** (direto para o celular do cliente, se cadastrado),
  ver itens, status, prazo, se o cliente já abriu e **cancelar** (enquanto não paga). Agendamentos
  mostram quantas cobranças estão em aberto; **Receitas** inclui as cobranças pagas (linha própria,
  "Cobrança avulsa", na data do passeio; somam na receita mas não contam como reserva).
- **Cliente**: e-mail e aviso no site ("Nova cobrança do seu passeio") com o link; **`/cobrancas/[id]`**
  com itens (valores já com a taxa embutida, como no resto do site), recado do proprietário, total,
  prazo e o mesmo checkout da reserva (Pix ou cartão, só as formas e parcelas liberadas). Em **Minhas
  reservas**, selo "N cobranças adicionais pendentes · Pagar"; no detalhe da reserva, seção
  **Cobranças adicionais** e as pagas no comprovante. Textos em pt-BR, inglês e espanhol.
- **Admin**: em **Pedidos**, filtro e selo **Avulsa**, busca pelo título/itens, colunas próprias na
  exportação; o detalhe mostra a cobrança discriminada (itens, origem catálogo/livre, ajuste e motivo,
  formas e parcelas permitidas, quem emitiu, quando o gestor copiou o link e quando o cliente abriu),
  o vínculo com o **gestor**, a **reserva/passeio** e o **pedido da reserva**; o pedido da reserva lista
  as avulsas vinculadas. Ações do admin (sincronizar, prorrogar, expirar, cancelar cobrança, reenviar
  e-mail) valem igual. **Financeiro → Configurações** ganhou o card **Cobrança avulsa do gestor**.
- **Rastreio**: cada cobrança é um pedido do tipo "avulso" — webhooks, tentativas, parcelas, cartão,
  estornos, expiração e auditoria são os mesmos do pedido da reserva; a **linha do tempo do pedido**
  (criada, link copiado/WhatsApp, aberta pelo cliente, e-mail enviado, cobrança gerada, paga, expirada,
  cancelada) passou a valer também para o pedido da reserva. GA4: `cobranca_avulsa_criada` (painel),
  `add_payment_info` e `purchase` (`item_category: cobranca_avulsa`).
- **Decisões (29/10/2026)**: (D1) a **taxa de serviço da reserva** é somada e paga pelo cliente
  (chave no admin para desligar); (D2) parcelas **até o máximo global** do admin (hoje 1x); (D3) emissão
  em reserva **confirmada ou concluída até 30 dias após o passeio** (configurável); (D4) o link **exige
  login** do cliente da reserva; (D5) a cobrança é **imutável** — para mudar, cancela e emite outra;
  (D6) só o **gestor dono** da reserva emite. Até 10 cobranças em aberto por reserva e 30 itens por
  cobrança; prazo padrão 72h, máximo 15 dias (configuráveis).
- **Regras de proteção**: a cobrança avulsa **nunca altera a reserva** (expirar/cancelar não libera a
  data); cancelar a reserva encerra as avulsas em aberto e é **bloqueado** se alguma já foi paga
  (reembolso é Fase 2). O repasse do valor da avulsa entra na Fase 3 com as mesmas regras da reserva.
- Detalhes técnicos: SPEC §34.16.

#### ✅ Implementado — Comprovante (e futura nota fiscal) em nome de outra pessoa ou empresa (29/10/2026)

No checkout (pagamento da reserva e cobrança avulsa), antes de gerar o Pix ou ir para o cartão, o
cliente escolhe **em nome de quem** sai o pagamento. Por padrão é ele mesmo (nome e CPF do cadastro).

- **Checkout**: bloco **"Comprovante e nota fiscal — Em nome de: …"** com o botão **Alterar**, que abre
  três opções: **Meu nome**, **Outra pessoa (CPF)** e **Empresa (CNPJ)**.
  - **Empresa (CNPJ)**: campo com máscara e validação dos dígitos; com o CNPJ completo e válido, o site
    consulta o **OpenCNPJ** (dados da Receita Federal) e preenche razão social, endereço (CEP, logradouro,
    número, complemento, bairro, cidade, UF) e telefone — tudo editável. Aviso quando a situação na
    Receita não é "Ativa". Se o CNPJ não for encontrado ou a consulta falhar, o cliente preenche à mão.
    Obrigatórios: razão social, CNPJ e endereço completo (telefone opcional).
  - **Outra pessoa (CPF)**: campo com máscara e validação; o CPF não preenche dados. Todos os campos são
    obrigatórios: nome completo, CPF, telefone e endereço completo (só o complemento é opcional).
  - **Endereço pelo CEP** (outra pessoa e empresa): ao completar o CEP, logradouro, bairro, cidade e UF são
    preenchidos pelo **ViaCEP** — o mesmo serviço do endereço em Minha conta — e o cursor vai para o número.
    CEP não encontrado ou consulta indisponível → aviso e preenchimento manual. Tudo editável.
  - Em nome de terceiro, o CPF do próprio cliente deixa de ser pedido. A cobrança no Asaas vai para um
    cliente (customer) com os dados escolhidos — os mesmos que o Asaas usa para emitir nota fiscal.
  - Trocar o titular depois de gerar o Pix refaz a cobrança; reabrir a página mostra o titular da
    cobrança em aberto. Textos em pt-BR, inglês e espanhol.
- **Comprovante do cliente** (`/minhas-reservas/[id]`, impresso/PDF): em nome de terceiro mostra
  **"Em nome de" / "Em nome da empresa"** com nome/razão social e CPF/CNPJ completos, **endereço** e
  **"Solicitado por"** (o cliente). Em nome próprio, segue "Pagador" com o CPF mascarado. As páginas de
  pagamento concluído (`/reservas/[id]/pagar` e `/cobrancas/[id]`) mostram "Em nome de …".
- **Painel do gestor** (`/painel/agendamentos/[id]`): o card **Pagamento** mostra "Comprovante / nota
  fiscal em nome de" com nome, documento, endereço e telefone (avisando quando a cobrança ainda está em
  aberto); as **cobranças adicionais** pagas mostram "Em nome de …".
- **Admin** (`/administrator/pedidos/[id]`): cada tentativa de pagamento mostra em nome de quem saiu
  (próprio cliente, outra pessoa ou empresa) com todos os dados; o card **Cliente** destaca "Pago em nome
  de …" quando o pagamento confirmado foi de terceiro. A linha do tempo registra o titular na cobrança
  gerada.
- Os dados ficam gravados por tentativa de pagamento (snapshot): mudar o cadastro depois não altera o
  comprovante. Pagamentos anteriores a esta funcionalidade continuam no nome do próprio cliente.
- **Pendência — nota fiscal**: a emissão de NFS-e (Asaas) ainda não está ligada; os dados do titular já
  estão gravados e no customer do Asaas para quando entrar (depende da decisão tributária D2).
- Detalhes técnicos: SPEC §97.

#### ✅ Implementado — Fase 3 (manual): repasses ao gestor, ledger e dados de recebimento (04/11/2026)

O Boatzy recebe o pagamento do cliente e **repassa ao gestor o valor dos itens**, depois do passeio. Nesta fase o
**admin paga fora (Pix/TED) e registra** na plataforma; a transferência automática pelo Asaas segue como evolução.

- **Quando o repasse é liberado**: pagamento **recebido** no Asaas (cartão só depois de liquidado, ~D+32) **+** passeio
  realizado (data final) **+** prazo de espera configurável (hoje 48h). Não depende de ação do gestor.
- **Quem fica com o quê** (visível por pedido): o gestor recebe sempre o valor dos itens; o Boatzy fica com a comissão menos o
  cupom e **absorve a tarifa do Asaas**. Cada recebimento gera lançamentos em **partidas dobradas** classificados por conta
  (saldo Asaas, obrigações com gestores, tarifa, desconto, receita de comissão) — base de balancete e conciliação.
- **Gestor — dados de recebimento**: nova tela **Recebimentos** (chave Pix ou conta bancária, titular e CPF/CNPJ) e **último
  passo do Início**. Sem esses dados o repasse não pode ser registrado para ele. Trocar o destino guarda o histórico e avisa a
  equipe por e-mail.
- **Gestor — Receitas → Repasses**: faixa "Aguardando liberação / Liberado / Já repassado", lista por situação (Aguardando,
  Liberados, Pagos) e o detalhe de cada repasse com **data, meio, destino, pedidos incluídos e comprovante**.
  Aviso por e-mail e no sino quando o repasse é feito. O gestor não vê tarifa nem comissão.
- **Admin — Financeiro → Repasses**: fila **por gestor** do que está liberado (marque os pedidos e **registre o repasse**: meio,
  data/hora, referência bancária, observação e **comprovante anexado**, que pode vir depois), abas Aguardando, Retidos e
  Repassados (filtros e exportação). Cada repasse tem sua página (destino congelado, pedidos, lançamento contábil, auditoria)
  e pode ser **cancelado com motivo** (os pedidos voltam à fila; o lançamento é revertido). O detalhe do pedido mostra a
  situação do repasse.
- **Admin — Financeiro → Relatórios**: demonstrativo por gestor, balancete, razão e **conciliação** (recebido sem lançamento,
  líquido × ledger, obrigações × a repassar, repasses sem comprovante, repasse a recuperar após reembolso/disputa), com
  **exportação para o escritório de contabilidade** (Excel/CSV: razão, balancete, demonstrativo, detalhe por pedido e repasses).
- **Pendências**: aplicar a migration no Supabase; validar o plano de contas e o regime (D2) com o contador; transferência
  automática via API (D1/D4); confirmação de realização pelo gestor (D6). Estorno contábil de reembolsos: feito para o
  reembolso de cancelamento (§6.18, C3).
- Detalhes técnicos: SPEC §101.

#### 🚧 Em implantação — Cartão de crédito via Stone (Pagar.me) e Pix no Asaas (25/11/2026)

O Boatzy passa a ter **dois gateways**: **Pix continua no Asaas** e **cartão de crédito vai para a Stone
(Pagar.me v5)**, com o formulário do cartão dentro do site (pt-BR, inglês e espanhol) e resultado na hora.
Pedido, reserva, ledger e repasses continuam únicos.

- **Decisões (25/11/2026):** conta Pagar.me **Gateway** (sem split); **custódia Boatzy** com repasse ao gestor,
  como no Pix; **cartões emitidos no exterior** (turistas) — aceite e taxa a confirmar com a Stone;
  **antecipação automática** da liquidação; parcelamento **com juros, 100% pagos pelo cliente** (à vista sem
  juros; tabela de acréscimo por nº de parcelas no admin; total a prazo informado no checkout); **antifraude
  ligado** (3DS depois); webhook com **Basic Auth**; **estorno total/parcial pelo admin** nesta entrega.
- **Estrangeiros:** pagam só com cartão (como hoje); o documento vai para a Stone como passaporte; a liberação
  de "pagadores estrangeiros" no Asaas de produção deixa de ser necessária.
- **Pendente (Stone):** tarifa/liquidação na conta Gateway (recebíveis via API ou tabela de taxas + conciliação
  pelo extrato), antifraude contratado, cartão estrangeiro, Basic Auth do webhook e domínios da tokenização.
- **✅ Implementado (25/11/2026), ainda desligado** (o cartão segue no Asaas até o admin trocar o gateway em
  Financeiro → Configurações, depois de validar no sandbox):
  - **Cliente:** formulário do cartão no próprio checkout (reserva e cobrança avulsa) — número, nome, validade, CVV,
    parcelas com juros (mostra valor à vista, parcela e total a prazo), endereço de cobrança do Brasil (com CEP) ou do
    exterior e celular com código do país. O cartão vai direto para a Stone; o Boatzy recebe só um código de uso único.
    Aprovado confirma a reserva na hora; em análise, a página acompanha sozinha; recusado mostra o motivo (limite,
    vencido, CVV, segurança…) e deixa tentar outro cartão. Estrangeiro vê o aviso de cobrança em reais. Até 5
    tentativas por hora por pedido. Comprovante mostra o código de autorização e os juros. Textos em pt-BR, inglês e espanhol.
  - **Admin:** Configurações — gateway do cartão (Stone/Pagar.me ou Asaas, para voltar atrás) e **tabela de juros**
    de 2x a 12x; Integração — aba Stone/Pagar.me (conexão, o que cadastrar no dashboard, fila de eventos do webhook);
    Pedidos — dados da Stone em cada tentativa (NSU, autorização, retorno), juros, sincronizar e **Estornar** (total ou
    parcial, com motivo e auditoria); alerta na linha do tempo quando um pagamento chega depois do pedido encerrado.
  - **Contabilidade:** contas novas (saldo Stone/Pagar.me, tarifas de cartão, receita de juros) e lançamento do
    recebimento pelo gateway.
- **✅ Ajuste (26/11/2026) — admin identifica o gateway de cada pagamento:** pedidos pagos com cartão mostram Stone/Pagar.me
  (e não Asaas) em todo o detalhe — forma e gateway, ids da Stone, tarifa/líquido "a apurar na liquidação" até a Stone
  liquidar, crédito por antecipação automática, juros do parcelado (cobrados do cliente e somados à margem), eventos dos dois
  webhooks e botão de sincronizar com o gateway certo. A lista de pedidos mostra o selo do gateway, juros e tarifa por gateway
  (indicadores e exportação), e busca pelos ids da Stone e pelo NSU/autorização. Repasses dizem "Aguardando liquidação" com o
  gateway; relatórios e conciliação somam as contas do Asaas e da Stone. Aplicar `20261126_relatorios_gateways.sql`.
- **Falta:** liquidação e tarifa do cartão (depende da resposta da Stone) — até lá o pagamento fica "confirmado" e o
  repasse ao gestor "aguardando liquidação"; estorno contábil (Fase 2); filtro por gateway na lista de Pedidos. Aplicar a migration `20261125_pagarme_cartao.sql` e configurar as variáveis `PAGARME_*`.
- Planejamento completo: `docs/planejamento-pagamentos-stone.md`. Detalhes técnicos: SPEC §109.

#### ✅ Implementado — Desconto global no Pix (10/12/2026)

O admin define um **% de desconto para quem paga com Pix**, e o site destaca essa vantagem para levar o
cliente ao Pix (mais barato para o Boatzy que o cartão).

- **Onde configurar:** Admin → Financeiro → Configurações → Formas de pagamento → linha do **Pix**: "Desconto para
  quem paga com Pix (%)", de 0% (desligado) a 30%. Mostra um exemplo com a taxa geral e avisa quando a comissão de
  algum gestor não cobre o desconto inteiro. Cada alteração fica na auditoria ("Desconto no Pix alterado").
- **Decisões (10/12/2026):**
  - (D1) **o Boatzy paga o desconto**: sai da comissão, como o cupom. O gestor recebe sempre o valor integral dos
    itens, e o repasse não muda.
  - (D2) **base = total do pedido já com cupom**; o desconto fica **limitado ao que sobra da comissão**
    (comissão − cupom) e nunca deixa a cobrança abaixo de R$ 5,00.
  - (D3) a **comissão de parceiros** é calculada sobre a comissão líquida do cupom **e** do desconto Pix.
  - (D4) o selo do desconto aparece também nas telas públicas (roteiro e solicitação).
  - (D5) **só no pagamento da reserva**: na **cobrança avulsa** o desconto global **não vale**, porque quem decide
    um desconto é o próprio gestor, ajustando o total da cobrança.
- **Quando vale:** o percentual vigente no momento em que o **Pix é gerado** fica congelado naquela cobrança. Pix já
  pago não muda. Se o admin alterar o desconto enquanto um QR está em aberto, o cliente recebe um Pix novo com o
  valor atual. O desconto só aparece quando o aceite gera cobrança ("Exigir pagamento no aceite" ligado) e o Pix
  está ativo.
- **Checkout (`/reservas/[id]/pagar`):**
  - o Pix abre selecionado, com o selo "−X%" e o preço de cada forma nos botões;
  - um quadro de oferta mostra o comparativo **Valor normal** (riscado) × **No Pix** (com "você economiza") ×
    **No cartão** (à vista e o total parcelado com juros);
  - o botão principal diz "Pagar R$ Y com Pix";
  - quem escolhe o cartão vê um lembrete "No Pix você pagaria R$ Y…" com o atalho **Pagar com Pix**;
  - no QR aparece "Desconto Pix de R$ Z já aplicado", e o resumo lateral tem a linha "No Pix (X% off)".
- **Demais telas do cliente:**
  - em Minhas reservas, o botão vira "Pagar R$ Y no Pix", com o selo "X% off no Pix · valor normal R$ …";
  - no detalhe da reserva e no comprovante aparecem a linha "Desconto Pix (X%)" e o **Total pago**;
  - o e-mail "pague até…" informa o valor no Pix e quanto o cliente economiza;
  - o e-mail de pagamento confirmado e os lembretes do passeio mostram o valor efetivamente pago;
  - a FAQ (pagamento) cita o desconto. Tudo em pt-BR, inglês e espanhol.
- **Site público:**
  - o card de reserva do roteiro mostra o selo "Até X% off pagando com Pix" e, com a data escolhida, a linha
    "No Pix (X% off) R$ Y";
  - a solicitação (`/reservas/novo`) mostra "Pagando com Pix após o aceite: R$ Y".
- **Painel do gestor:**
  - a prévia do aceite mostra "Se pagar no Pix" e explica que o desconto é pago pelo Boatzy;
  - o card de pagamento mostra "Cliente pagou (Pix)" e o desconto, deixando claro que o valor do gestor não muda;
  - Receitas e repasses continuam iguais.
- **Admin:**
  - Pedidos:
    - a lista mostra "− desc. Pix · pagou R$ …";
    - nos indicadores, "Recebido" já vem líquido do desconto Pix, e a comissão líquida e a margem o descontam;
    - a exportação ganhou as colunas "Desconto Pix (%)", "Desconto Pix (R$)" e "Total cobrado no gateway" corrigido;
    - o detalhe mostra o desconto na tentativa, no resumo ("Cliente pagou (Pix)") e na receita, e a linha do tempo
      registra a cobrança gerada com o desconto.
  - Relatórios:
    - nova conta contábil **3.1.05 Desconto Pix concedido**;
    - a coluna "Descontos" do demonstrativo soma cupom + Pix;
    - o detalhe por pedido para o contador ganhou a coluna "Desconto Pix", e a receita líquida o desconta (antes, os
      juros eram calculados como "cobrado − total" e esconderiam o desconto).
- **Pendências:** aplicar `20261210_desconto_pix.sql` no Supabase **antes** de publicar o código. O estorno contábil
  do reembolso de cancelamento já reverte a conta 3.1.05 (§6.18, C3). Selo nos cards de busca/home: não incluído, avaliar depois.
- Detalhes técnicos: SPEC §124.

#### 🔜 Próximas etapas

1. **Agendador do Supabase** a cada ~10 min para expirar pedidos e reprocessar webhooks (hoje:
   1×/dia + automaticamente quando cliente/gestor abrem as telas de reservas).
3. Fases 2 (cancelamento/estornos — inclui reembolso de cobrança avulsa e o estorno contábil), 3 (repasses:
   ✅ manual em 04/11/2026; falta a transferência automática pelo Asaas e a confirmação de realização pelo gestor),
   4 (controle total) e 5 (produção).
4. **Nota fiscal (NFS-e)** emitida pelo Asaas em nome do titular escolhido no checkout (próprio cliente,
   outra pessoa ou empresa) — dados já gravados (SPEC §97); depende de D2.

#### ⏳ Decisões pendentes (ver planejamento §12)

- Modelo aceito pelo Asaas (D1), tributação (D2), repasse de cartão x prazo de crédito (D3),
  IP fixo para repasses automáticos (D4), política de cancelamento e comissão no reembolso (D5).

---

### 6.7 Avaliações (Reviews)

#### ✅ Implementado — Avaliação pelo cliente (migration 026)

- Em `/minhas-reservas`, reservas **concluídas** exibem o botão "Avaliar experiência": nota de **1 a 5 estrelas** (obrigatória) + comentário opcional (máx. 2000 caracteres), enviados inline no card.
- **Uma avaliação por reserva** (única, sem edição); após enviar, o card mostra a avaliação feita.
- Regra do PRD §8 garantida em três camadas: UI (botão só em concluída), server action (`criarAvaliacao` valida posse + status) e RLS (INSERT exige reserva concluída do próprio cliente).

#### ✅ Implementado — Exibição pública

- `/roteiros/[id]` e `/embarcacoes/[id]`: seção "Avaliações" real (substituiu o placeholder) com **média** (estrelas + nota com 1 decimal), **contagem** e **lista de comentários** (avatar, nome, data, nota).
- A página da **embarcação** agrega também as avaliações de reservas de **roteiros** feitos naquela embarcação.
- **Card da busca** (`/buscar` e `/favoritos`): roteiros com avaliação exibem `★ média (total)` na linha do preço, no lugar do badge "Novo"; sem avaliação, nada é exibido (o badge "Novo" permanece).
- Só avaliações **aprovadas pelo admin** aparecem nesses pontos (ver 6.11) — uma avaliação recém-enviada fica com o selo "Aguardando aprovação" em `/minhas-reservas` até a moderação.

#### ✅ Implementado — Home: "Embarcações Mais Bem Avaliadas" (dinâmica)

- A seção da home deixou de usar mock: exibe as **4 embarcações mais bem avaliadas**, com todos os dados do card vindos do banco (imagem principal, tipo, nome, cidade/UF, `★ média (total)`, preço base/dia e capacidade).
- Como a avaliação é do **roteiro** (não da embarcação em si), as notas são agregadas por embarcação via `avaliacao.embarcacao_id` (copiado da reserva).
- **Ranking:** média bayesiana (fórmula IMDb) — quanto **mais avaliações** e **maior a nota**, melhor posicionada; uma única nota 5 não vence uma 4.8 com dezenas de avaliações.
- **Com localização do usuário** (permissão de geolocalização já concedida no navegador): mostra as mais bem avaliadas num raio de 100 km, completando com o topo da plataforma se a região não preencher as 4. **Sem localização:** topo da plataforma inteira. A home **não dispara** o prompt de permissão.
- **"Ver Todas"** → `/buscar?tipo=embarcacao` (busca com a aba Embarcações selecionada).
- O **coração do card** favorita/desfavorita a embarcação (ver 6.9); sem nenhuma embarcação avaliada, a seção não aparece.
- Detalhes técnicos: SPEC §18.9.

#### ✅ Implementado — Home: "Roteiros Mais Bem Avaliados" (dinâmica)

- A antiga seção "Featured Charters" virou **"Roteiros Mais Bem Avaliados"** (eyebrow "Roteiros Selecionados") e deixou de usar mock: exibe os **3 roteiros mais bem avaliados**, com o mesmo card da busca (imagem principal, tipo da embarcação, pessoas, duração, nome, cidade/UF, preço/dia e `★ média (total)`).
- **Mesmas regras da seção de embarcações:** ranking por média bayesiana (mais avaliações + maior nota); com localização do usuário (permissão já concedida) mostra os melhores num raio de 100 km, completando com o topo da plataforma; sem localização, plataforma inteira; sem nenhum roteiro avaliado, a seção não aparece.
- O **coração do card** favorita/desfavorita o roteiro (função já existente — ver 6.9).
- **"Ver Mais"** → `/buscar` (busca de roteiros).
- Detalhes técnicos: SPEC §18.9.

#### ✅ Implementado — Moderação pelo admin

- Toda avaliação nasce com status `pendente` e só é exibida publicamente depois de **aprovada** em `/administrator/avaliacoes`. Detalhes em 6.11.

#### ✅ Implementado — Home: "Coleção de experiências" (ex-"Curation of Moments")

> **18/12/2026:** as matérias abaixo passaram a ser cadastradas no admin (Conteúdo do site → Experiências, §6.19);
> a seção da home mostra as publicadas marcadas para a home, na ordem definida lá.

- Eyebrow "Inspire-se" mantida; título trocado de "Curation of Moments" para **"Coleção de experiências"**.
- A seção virou um **carrossel horizontal** (antes era um grid fixo de 4): mostra ~4 cards completos por vez em telas grandes, com uma fatia do próximo item à mostra indicando que há mais conteúdo, e setas de navegação (ocultas no mobile, onde a rolagem é por gesto de arrastar). Todos os cards agora são **passeios com página própria** (conteúdo editorial fixo, não mock) — clicáveis, levam a `/passeios/[slug]`. O mock antigo ("moments") não aparece mais na seção; o código continua preparado para completar slots vazios com ele automaticamente caso a lista de passeios fique com menos de 4 itens.
- **✅ Passeio 1 — Ilha do Campeche** (`/passeios/ilha-do-campeche`): artigo completo — "Descubra o 'Caribe Brasileiro': Roteiro Exclusivo de Barco para a Ilha do Campeche". Cobre o acesso tradicional (escunas/botes) vs. a experiência premium de lancha particular, os diferenciais do Boatzy, sugestões de atividades na ilha (snorkel, churrasco a bordo, trilhas guiadas) e dicas práticas (antecedência, vento, horário de saída), fechando com CTA para `/buscar`. Duas fotos reais da ilha (capa do card/hero + imagem no meio do artigo).
- **✅ Passeio 2 — Costa da Lagoa** (`/passeios/costa-da-lagoa`): artigo completo — "O Segredo da Costa da Lagoa: Navegando pelas Águas de Florianópolis". Cobre a travessia até a vila da Costa da Lagoa (acesso só por água), sugestões de restaurantes para ancorar (Cabral, Ponto 16, Coração de Mãe & Sabor da Costa), esportes aquáticos, a experiência de navegar com barco particular vs. baleeiras públicas e os mesmos diferenciais do Boatzy, fechando com CTA para `/buscar`. Duas fotos reais da Lagoa da Conceição (capa do card/hero + imagem no meio do artigo).
- **✅ Passeio 3 — Caixa D'Aço** (`/passeios/caixa-d-aco`): artigo completo — "O Destino Mais Badalado do Litoral: Roteiro Náutico para o Caixa D'Aço". Cobre a enseada de Porto Belo, os bares flutuantes (incluindo a curiosidade do clipe "Ai Se Eu Te Pego", do Michel Teló, gravado no local), a experiência VIP de chegar de lancha particular, dicas de ouro (saída cedo, ponto de ancoragem) e para quem é ideal (despedidas de solteiro, grupos), fechando com os mesmos diferenciais do Boatzy e CTA para `/buscar`. Três fotos reais da enseada (capa/hero + duas imagens no meio do artigo).
- **✅ Passeio 4 — Praia do Tinguá** (`/passeios/praia-do-tingua`): artigo completo — "O Refúgio Exclusivo dos Barcos: A Magia da Praia do Tinguá". Cobre a enseada de Governador Celso Ramos (acesso terrestre difícil, praticamente exclusiva para quem chega de barco), a proteção natural contra vento que deixa o mar "liso", gastronomia/estrutura à beira-mar e a experiência de ser Navegador, fechando com os mesmos diferenciais do Boatzy e CTA para `/buscar`. Duas fotos reais da enseada (capa/hero + imagem no meio do artigo).
- **✅ Passeio 5 — Praia e Ilha de Palmas** (`/passeios/praia-de-palmas`): artigo completo — "Águas de Padrão Internacional: Navegando pela Praia e Ilha de Palmas". Cobre a Ilha de Palmas em Governador Celso Ramos, o selo internacional "Bandeira Azul" já ostentado pela Praia de Palmas (mesma baía), a experiência de mergulho/snorkel como Navegador e os mesmos diferenciais do Boatzy, fechando com CTA para `/buscar`. Uma foto real da praia (capa/hero).
- Detalhes técnicos: SPEC §18.9.

#### ✅ Implementado — Home: barra de confiança (logo abaixo do hero)

- Os 4 selos passaram a ser os pontos de maior impacto de confiança **antes da busca**, alinhados 1:1 com 4 dos 6 cards de "Por que reservar com o Boatzy" (mesmos ícones): **Transparência no preço**, **Pagamento protegido**, **Cancelamento sem dor de cabeça**, **Calendário ao vivo**.
- Substituiu o conjunto anterior (Pagamento Seguro / Seguro Embarcação / Embarcações Verificadas / Seguro Completo), que tinha redundância interna (dois selos de "seguro/cobertura" quase idênticos) e repetia mensagem com a seção de benefícios mais abaixo.
- Detalhes técnicos: SPEC §18.9.

#### ✅ Implementado — Home: "Por que reservar com o Boatzy"

- Substituiu a antiga seção "Clube de Vantagens Boatzy" (assinatura fictícia, sem funcionalidade correspondente no produto).
- Grid de 6 diferenciais da plataforma, cada um com ícone, título e descrição curta: **Transparência no preço**, **Tudo sobre o barco em um só lugar**, **Calendário ao vivo**, **Personalize seu passeio**, **Cancelamento sem dor de cabeça** e **Pagamento protegido**.
- CTA **"Buscar embarcações"** → `/buscar`.
- Detalhes técnicos: SPEC §18.9.
- **Redesenho (24/10/2026)** — mais limpo, leitura rápida, inspirado no "boatsetter promise":
  - fundo claro; bloco do título em ciano bem suave ("Por que reservar com o Boatzy" / **"Navegue com
    tranquilidade"** + link **"Encontre seu roteiro"** → `/buscar`), com um card branco encaixado
    sobre a parte de baixo dele;
  - **4 garantias** de texto curto, com ícones de traço que ilustram o assunto: **Preço final, sem
    surpresa** (recibo), **Pagamento protegido** (escudo), **Cancelamento sem drama** (nuvem com sol
    e chuva — mau tempo), **Agenda de verdade** (calendário com check). Saíram "Tudo sobre o barco em
    um só lugar" e "Personalize seu passeio", e o botão "Buscar embarcações";
  - **animação de montagem** ao rolar até a seção (uma vez): o bloco do título entra pela esquerda, o
    card sobe e os 4 itens aparecem em sequência, com o círculo de destaque crescendo atrás de cada
    ícone (~1,2 s no total). Dispara só quando a seção já está no campo de visão (topo dela passando
    de 60% da altura da tela), não ao aparecer na borda de baixo. Quem pede menos movimento no sistema
    vê a seção pronta, sem animação;
  - no celular, ícone ao lado do texto (seção mais curta).

---

### 6.8 Painel do Dono (Owner Dashboard)

- Listar embarcações
- Editar dados
- Ver reservas
- Acompanhar ganhos

#### ✅ Implementado — Painel responsivo para celular (Android e iOS, Chrome e Safari)

Todo o painel do gestor (`/painel/*`) foi adaptado para uso no celular, mantendo o design system:

- **Menu lateral** vira um menu deslizante no celular/tablet (abaixo de 1024px): abre pelo botão ☰ no topo, fecha pelo **X**, tocando fora, com Esc ou ao navegar para outra tela. No computador continua fixo como antes.
- **Topo** mais compacto no celular, com o logo; o sino de notificações abre um painel que ocupa a largura da tela.
- **Listagens** (Embarcações, Roteiros, Catálogo, Vendas, Clientes, Receitas e "Últimas solicitações" do Dashboard) mostram **cards** no celular em vez de tabelas com rolagem lateral — com as mesmas ações (editar, preço, funil, chat, status/pipeline de aprovação). A ordenação por coluna segue disponível no computador.
- **Agendamentos:** as solicitações pendentes aparecem primeiro; o calendário do mês mostra pontos coloridos por status e, ao tocar num dia, lista as reservas daquele dia; a visão semanal vira uma lista de dias.
- **Funil de vendas:** colunas deslizam lateralmente (uma por vez, com encaixe).
- **Calendário de preços:** células compactas com preço abreviado (ex.: "1,2k") e atalho "Definir preço" que leva ao painel do dia.
- **Formulários e modais:** espaçamentos menores, botões de ação ocupando a largura, modais com rolagem interna; campos com fonte de 16px no celular para o Safari do iOS não dar zoom ao digitar. Respeita a área segura (notch/barra inferior) do iPhone.
- Escopo: só o painel do gestor; o site público e o painel admin não mudaram. Detalhes técnicos em `SPEC.md` §12 ("Layout responsivo").

#### ✅ Implementado — Início: primeiros passos e o que fazer agora (01/11/2026)

O antigo "Dashboard" virou **Início**, pensado para o dono de embarcação que não tem familiaridade com
tecnologia: uma pergunta por bloco, frases curtas e nenhum bloco vazio para quem está começando.

- **Saudação** ("Olá, Renan!") com uma linha que diz o que importa agora: "Siga os passos abaixo…" (quem está
  começando), "Você tem N assuntos para resolver" ou "Tudo em dia por aqui".
- **Primeiros passos** (até a primeira embarcação, o primeiro roteiro **e o perfil de operador** serem aprovados e os **dados de
  recebimento** informados):
  7 passos numerados, com barra de progresso, o **Próximo passo** destacado com um botão e o que depende da equipe Boatzy marcado
  como "aguardando":
  1. **Cadastre sua embarcação** — fotos, local e detalhes;
  2. **Envie o documento da embarcação** — TIE (ou TIEM); sem ele a embarcação não é aprovada;
  3. **Aguarde a aprovação da embarcação** — a equipe confere dados e documento (vira "Ajuste o cadastro da
     embarcação" quando devolvida, com "Ver o que ajustar");
  4. **Crie um roteiro** — trajeto, duração e preço; já pode ser feito com a embarcação em análise;
  5. **Aguarde a aprovação do roteiro** — aprovado, aparece no site (e só aparece com a embarcação aprovada);
  6. **Conte quem é você** (desde 02/11/2026) — o perfil de operador: foto e apresentação que aparecem nos passeios
     (§6.16). Sempre acionável; só vira "Próximo passo" quando os anteriores não pedem nada. Com o perfil no ar o
     passo fica feito; devolvido pela equipe, vira tarefa em "Para fazer agora".
  7. **Informe onde receber seus repasses** (desde 04/11/2026) — o **último passo**: chave Pix ou conta bancária em
     `/painel/recebimentos`. Sempre acionável. Sem isso o Boatzy não consegue depositar o valor dos passeios. Com todos os
     passos feitos o cartão some (quem já havia concluído volta a ver o cartão até informar onde receber).
  Uma linha explica a regra: "a equipe Boatzy aprova cada embarcação e cada roteiro antes de irem para o site; a
  embarcação só é aprovada com o documento (TIE)". Pode ser **ocultado** (fica uma barra "Primeiros passos · 2 de
  5 · Mostrar") — útil para quem só anuncia barco à venda. Depois do primeiro cadastro de embarcação/roteiro, o
  painel volta ao Início, onde aparece o passo seguinte.
- **Para fazer agora** — um só bloco com tudo que pede ação, cada item com o botão da ação: pedidos de reserva
  para responder (os 3 mais antigos, "Responder"), cadastros devolvidos ("Ajustar"), embarcação sem TIE
  ("Enviar") e documentos vencidos ou vencendo em até 30 dias ("Renovar"). No rodapé, "Aguardando outras
  pessoas": cadastros em análise e reservas esperando o pagamento do cliente. Sem pendências: "Tudo em dia".
  Substitui as 4 faixas coloridas e o quadro "Documentação" (a faixa de documentos do topo não aparece no Início).
- **Resumo** em 4 cartões, um assunto por cartão: **Reservas** (passeios marcados · pedidos para responder),
  **No site** (roteiros no site · embarcações aprovadas), **Documentos** (em dia / vencidos / vencendo / sem TIE)
  e **Clientes**; **Venda de barcos** (anúncios · interessados) só para quem tem anúncio.
- **Próximos passeios** — os 5 próximos passeios confirmados ("Hoje", "Amanhã", dia da semana), com cliente,
  pessoas e valor. Substitui a tabela "Últimas solicitações" (pedidos pendentes já estão em "Para fazer agora";
  o histórico completo, em Reservas).
- **Pedidos de reserva por mês** — o gráfico dos últimos 6 meses, com "Mais procurado" numa linha (substitui o
  cartão "Destaque do período"). Só aparece para quem já recebeu reservas.
- Resumo, próximos passeios e gráfico só aparecem depois do primeiro passeio no site (ou da primeira reserva).

**Menu e topo (01/11/2026):** menu em português e agrupado — **Início, Reservas, Clientes**; "Seus cadastros":
**Embarcações, Documentos, Roteiros e preços, Meu perfil, Recebimentos**; "Mais ferramentas": **Catálogo de extras, Equipe, Receitas, Venda
de embarcações**. "Admin Portal" → "Painel do proprietário"; "SUPPORT" (levava a uma página inexistente) →
**Ajuda** (central de ajuda do site, em nova aba); "SIGN OUT" → **Sair**. O topo mostra o nome da seção
(antes, "Overview" em todas). Status "Retorno" passou a se chamar **Devolvido**.

Detalhes técnicos: `SPEC.md` §97.

#### ✅ Escrever com ajuda — descrição da embarcação e do passeio (01/11/2026)

A descrição é um texto longo, e a maioria dos donos preenche pelo celular: o campo ficava vazio ou com uma
frase solta. Agora, abaixo dos campos **Descrição** da embarcação e do roteiro, o botão **"Escrever com ajuda"**
("Melhorar com ajuda" quando já há texto) abre um assistente em 2 etapas, com o mínimo de esforço:

1. **Conte e toque** — o dono **fala** (botão "Toque para falar": ditado em português pelo próprio navegador) ou
   digita do jeito dele, sem se preocupar com erros, guiado por 4 "ideias do que contar"; e **toca** nas opções que
   combinam (embarcação: para famílias, festas, casais, pesca, área com sombra…; passeio: pôr do sol, água
   cristalina, snorkel, parada para almoço, ideal para casais…), com o aviso "marque só o que é verdade". O
   assistente mostra os dados do cadastro que também vai usar (tipo, capacidade, comodidades, local; no passeio,
   embarque, paradas na ordem, chegada, duração, horário, embarcação e opcionais).
2. **Confira e aprove** — o texto vem pronto e **editável**; nada vai para o campo sem tocar em **"Usar este
   texto"** (avisa quando vai substituir o texto atual). Dá para pedir **outra versão** e há até 3 perguntas
   "para ficar ainda melhor" (ex.: "Tem área com sombra?") — tocar numa delas volta para a etapa 1 com a pergunta
   no relato, pronta para responder falando.

- **Contextos diferentes:** a embarcação ganha um texto **claro e confiável** (o que é, para quem é ideal,
  conforto, o que tem a bordo); o passeio, um texto **cativante que vende** (abre com o momento mais marcante,
  conta o percurso na ordem, para quem é ideal, convite para reservar).
- **Nada genérico, nada inventado:** o texto usa somente o cadastro, o que o dono contou e o que marcou — sem
  itens, lugares, animais, horários ou números que não foram informados, sem preço e sem contato fora da
  plataforma. Corrige erros e vícios de fala do ditado. No passeio, a Descrição passou para **depois do
  itinerário** (os fatos vêm antes do texto); sem itinerário, o assistente avisa que o texto ficaria genérico.
- **Embarcação — descrição depois dos Detalhes e obrigatória (01/11/2026):** no cadastro e na edição da embarcação, a
  Descrição saiu da etapa Informações e virou o último cartão da etapa **Detalhes** (depois de especificações, regras,
  equipamentos, acessórios e comodidades) — assim, num cadastro novo, o assistente já conhece tudo o que a embarcação
  tem. O preenchimento passou a ser **obrigatório**: sem descrição não dá para enviar o cadastro nem salvar a edição
  (o aviso sugere "Escrever com ajuda" e leva à etapa Detalhes), e a Revisão mostra o item "Descrição" em vermelho
  enquanto estiver vazia. Embarcações antigas sem descrição continuam no ar; o texto passa a ser exigido na próxima
  edição.
- **Sem IA disponível** (chave não configurada ou instabilidade): oferece "Montar um rascunho simples" com os dados
  do cadastro, também para revisar antes de usar.
- **Ditado:** funciona no Chrome (Android e computador), Edge e Safari (iPhone e Mac); onde não há, a tela sugere o
  microfone do teclado do celular. Limite de 15 textos a cada 10 minutos por pessoa.
- **Pesquisa sobre os lugares (passeio, 01/11/2026):** com o itinerário preenchido, a opção **"Pesquisar sobre os
  lugares do roteiro"** (ligada por padrão) busca na internet o que torna as praias e ilhas especiais e usa 1 ou 2
  informações reais no texto — nunca para afirmar algo sobre o serviço (horários, o que está incluso, animais
  garantidos). Na revisão aparecem as **páginas consultadas**, com links, para o dono conferir. Até 2 buscas por texto.

**Outras opções avaliadas:** só o microfone do teclado (já existe, mas não corrige nem organiza o texto); modelos
prontos para preencher lacunas (rígidos e genéricos — viraram o "rascunho simples", plano B); gerar só com os dados
do cadastro (fica genérico, principalmente no passeio — por isso o relato/opções); gravar o áudio e transcrever no
servidor (exigiria outro fornecedor de transcrição; o ditado do navegador resolve sem custo). Próximos passos
possíveis: o mesmo assistente no anúncio de venda e no nome do roteiro; sugerir paradas a partir do relato.

**IA (01/11/2026):** OpenAI, API Responses, modelo **`gpt-6-luna`** (o mais barato que tem busca na web e saída
estruturada: US$ 0,10 / 0,50 por milhão de tokens de entrada/saída; busca US$ 10 por mil buscas). Estimativa: menos de
US$ 0,001 por descrição de embarcação e cerca de US$ 0,01–0,03 por descrição de passeio com pesquisa. Se o texto não
agradar nos testes, trocar só a variável `OPENAI_MODEL_DESCRICAO` para `gpt-6.1-terra` (US$ 1 / 5, escrita mais
natural). **Para entrar no ar:** configurar `OPENAI_API_KEY` (local e Vercel). Detalhes técnicos: `SPEC.md` §98.

#### ~~Dashboard com dados reais (`/painel`)~~ (substituído pelo Início em 01/11/2026)

Todos os números são do **gestor logado** (`owner_id`):

- **Cards (clicáveis, linkam para a seção):** Agendamentos pendentes de validação (com total geral), Embarcações (com nº de ativas), Roteiros (com nº de ativos) e Clientes (distintos, com pelo menos 1 reserva).
- **Gráfico "Reservas solicitadas":** barras com a quantidade de solicitações recebidas por mês nos **últimos 6 meses** (mês com mais reservas em destaque).
- **Card "Destaque do período":** roteiro/embarcação com mais solicitações na janela de 6 meses (% do total e contagem); estado vazio com CTA quando não há reservas.
- **"Últimas solicitações de reserva":** as 6 mais recentes com item + tipo (badge), cliente, data do passeio, pessoas, total estimado, status (5 status com cores) e data da solicitação; ação "Detalhes" → `/painel/agendamentos/[id]` e "Ver todas" → calendário.
- A página roda a transição lazy `confirmada → concluída` antes de contar/exibir.

#### ✅ Implementado — Menu **Receitas** (`/painel/receitas`)

- Tela financeira do gestor: filtros por **período** (com atalhos: Este mês, Últimos 30 dias, Últimos 6 meses, Este ano), **embarcação**, **roteiro**, **cliente** e **status** (default: Confirmada + Concluída — é a base da receita, já que ainda não há pagamento integrado; o gestor pode ampliar para ver pendentes/canceladas).
- **KPIs:** receita no período, variação % vs. período anterior (mesma duração, imediatamente anterior), ticket médio, nº de reservas confirmadas, valor pendente (informativo).
- **Gráficos:** receita por mês (tendência), receita por embarcação (top 8) e por roteiro (top 8), top clientes por receita.
- **Grid de reservas** do período filtrado: ordenável por qualquer coluna, paginado (10/página), com exportação para **Excel** e **PDF** (refletindo o filtro e a ordenação atuais).
- Todos os filtros, KPIs, gráficos e grid reagem em conjunto ao mesmo estado de filtro — nunca mostram números divergentes entre si.
- **Repasses (04/11/2026)**: no topo, faixa com o que está aguardando liberação, liberado e já repassado, e o atalho **Ver meus repasses** (`/painel/receitas/repasses`, com comprovantes). Detalhes na Fase 3 de §6.6.
- Detalhes técnicos em `SPEC.md` §24 e §101.

#### ✅ Implementado — Menu **Clientes** (`/painel/clientes`)

- Lista todos os clientes que **já efetuaram pelo menos uma reserva** (de embarcação ou roteiro) com o gestor logado. Cada cliente aparece **uma única vez**.
- Exibe os dados do cliente: avatar + nome, "cliente desde" (data de cadastro), e-mail, CPF/CNPJ, total de reservas e data da última reserva.
- Apenas **busca** (nome, e-mail ou CPF/CNPJ), **ordenação por coluna** e **paginação** (10 por página), seguindo o padrão visual do grid de embarcações; a única ação por linha é abrir o **chat** (abaixo).
- O gestor **só vê e só conversa com quem tem vínculo com ele**: quem reservou um roteiro/embarcação dele, quem já puxou conversa pelo site ou um lead dos anúncios de venda dele. Abrir o chat de outra conta pelo endereço dá "não encontrado" (22/10/2026).
- Os clientes surgem automaticamente conforme fazem reservas; não há cadastro manual.

#### ✅ Implementado — Chat em tempo real Gestor ↔ Cliente (dois lados)

- **Chat em tempo real** estilo WhatsApp, só por dentro do site, usando **Supabase Realtime**. **Somente texto**, com status lida/não lida (as não lidas zeram ao abrir a conversa). A conversa é simétrica e única por par gestor↔cliente.
- **Lado gestor (painel):** a partir da lista de Clientes, o gestor abre o chat (`/painel/clientes/[id]/chat`). Cada linha tem ícone de chat com **badge de não lidas**; há um **badge com o total geral** no item `CLIENTES` da sidebar, ao vivo.
- ✅ **Sino de notificações (topbar do painel):** exibe badge com o total de mensagens não lidas dos clientes, ao vivo. Ao clicar, abre um dropdown com a lista de conversas (avatar, nome, prévia da última mensagem, tempo relativo, contagem por conversa) e atalho direto para cada chat; footer leva a Clientes. Estado vazio quando não há não lidas. **Futuramente o sino agregará outros tipos de notificação** (ex.: novas solicitações de reserva). Detalhes: SPEC §21.4b.
- **Lado cliente (site):** em **Minhas reservas**, cada reserva tem o botão **"Conversar com o gestor"** (`/minhas-reservas/[id]/chat`) com **badge de não lidas** por reserva. O **menu do usuário (dropdown)** exibe um **badge de aviso** quando há qualquer conversa não lida (no avatar e ao lado de "Minhas reservas"), atualizado ao vivo.
- ✅ **Entrada direta pelo detalhe de embarcação/roteiro:** o botão **"Converse com o dono"** em `/embarcacoes/[id]/roteiros` e `/roteiros/[id]` (oculto para o próprio dono) abre `.../chat`, que exige login (deslogado → `/entrar?redirect_to=...`, retornando ao chat após autenticar) e, uma vez logado, garante a conversa com o dono e já registra a origem (`embarcacao` ou `roteiro`) exibida no cabeçalho da conversa — mesmo padrão usado em "Conversar com o vendedor" (vendas) e "Conversar com o gestor" (reservas).
- ✅ **Aviso "converse pela plataforma" (lado cliente):** a primeira vez que o cliente abre qualquer conversa pelo site, um modal bloqueante pede confirmação de ciência ("Estou ciente") de que toda a tratativa deve ocorrer pelo chat da Boatzy e de que a plataforma **não se responsabiliza** por combinações feitas por outros meios (WhatsApp, telefone, e-mail, redes sociais). A confirmação fica registrada com data/hora na conta do cliente e não é pedida de novo. Exclusivo do lado cliente — o gestor não vê esse aviso no painel.
- ✅ **Mascaramento automático de telefone no chat:** qualquer mensagem (de cliente ou de gestor) que contenha um número em formato de telefone tem os dígitos ocultados automaticamente (ex.: `(11) 91234-5678` vira `(**) *****-****`) antes de ser salva — dificulta a combinação de continuar a negociação fora da plataforma. Aplica-se aos dois lados da conversa.
- Detalhes técnicos em `SPEC.md` §21.6 e §21.7.

#### ✅ Implementado — Precificação dinâmica (UI) — roteiros e embarcações

- Seção "Preço" nos forms de cadastro/edição (roteiro **e** embarcação) com preço base + regras (Dias da Semana, Período Anual, Data Específica).
- ✅ Melhoria de UX no bloco "Como funciona": a explicação da ordem de prioridade foi unificada em **uma única lista numerada (1→4)**, ordenada de cima para baixo pela prioridade real, eliminando a inconsistência anterior (chips e caixas em ordens opostas). Inclui exemplo de desempate.
- ✅ As abas de "Nova regra" seguem a mesma ordem de prioridade (Data Específica → Período Anual → Dias da Semana).
- **Substituído (16/10/2026):** no roteiro, a data específica passou a ser criada só pelo calendário e o conflito entre regras passou a ser resolvido pelo **maior preço** — ver "Preços especiais simplificados" abaixo.

#### ✅ Implementado — Calendário de preços do roteiro (painel do gestor, 13/10/2026)

Referência: calendário de preços do Airbnb. **Só painel do gestor** — nada muda no site do cliente.

- Na etapa **Preço** do cadastro (`/painel/roteiros/novo`) e da edição (`/painel/roteiros/[id]/editar`, também usada pelo admin), nova seção **"Calendário de preços"**: 12 meses com o **preço de cada dia já resolvido** pelas regras (preço base, dias da semana, período anual, data específica). Cada dia tem a cor da regra que o definiu (legenda) e atualiza ao vivo, antes de salvar.
- O calendário cruza preço e disponibilidade: dias bloqueados, fora dos dias de operação ou já **reservados** aparecem desabilitados; dia sem preço aparece como "Sem preço".
- **Taxa sempre clara:** taxa do Boatzy do gestor (desde 14/10/2026 no passo ② da etapa Preço, em "Entenda a taxa") e quadro **"Cliente paga × Você recebe"** (preço do passeio + taxa de X% paga pelo cliente = total do cliente; o gestor recebe 100% do preço definido). Cupom sai da comissão do Boatzy, nunca do valor do gestor. Mesma conta do checkout.
- **Clique no dia** abre o painel do dia: regra aplicada, preço atual e campo para definir um **preço específico** só para aquela data (ou para vários: modos "Dia a dia" e "Período"). "Automático" remove o ajuste e volta ao preço das regras. Ajustes aparecem como chips e só valem ao **salvar o roteiro**. Desde 16/10/2026 esse preço se chama **"Data específica"** e vence qualquer regra.
- **Prévia da regra:** ao montar uma "Nova regra", as datas afetadas ficam destacadas no calendário, com o resumo "vai valer em N datas; M continuam com o preço atual" e o motivo (data específica ou outra regra de preço igual ou maior — desde 16/10/2026).
- **Indicador de rolagem:** quando o calendário fica abaixo do formulário de preço (telas < 1280px desde 14/10/2026), um botão flutuante com seta ("Ver o calendário de preços" / "Ver a prévia no calendário" quando há uma regra em edição) aparece na etapa Preço e, ao clicar, rola suavemente até o calendário. Some quando o calendário já está na tela.
- Escopo: modelo **Roteiro (diária única)**; Por Diária tem valor fixo e não usa o calendário. Detalhes técnicos: `SPEC.md` §46.

#### ✅ Implementado — Etapa Preço guiada, com o calendário ao lado (14/10/2026)

A etapa **Preço** do cadastro e da edição de roteiro (inclusive a edição pelo admin, que usa o mesmo formulário) foi reorganizada como um passo a passo, mais compacta e sem perder nenhuma informação:

- **① Como o cliente paga:** "Roteiro (diária única)" (sempre ativo) e "Por diária" viraram dois cartões compactos lado a lado; ao ligar "Por diária", os campos valor da diária e diárias mínimas aparecem numa linha.
- **② Preço padrão por dia:** o preço base, com "Cliente paga R$ X · Você recebe R$ Y" logo abaixo. A explicação da taxa do Boatzy (que antes era uma faixa grande sempre aberta) fica em "Entenda a taxa do Boatzy (X%)", com o mesmo texto.
- **③ Preços especiais (opcional):** atalhos **Período anual** (verão, férias) e **Dias da semana** (sábado e domingo). O atalho abre a "Nova regra" já preparada (ex.: Sáb e Dom marcados, nome sugerido) com o foco no preço; o formulário avisa o que falta preencher. A regra de conflito é uma linha e a explicação completa fica em "Saiba mais". *(Até 16/10/2026 havia um terceiro atalho, "Data específica", e as regras eram numeradas pela prioridade — ver "Preços especiais simplificados".)*
- **Suas regras:** lista compacta, uma linha por regra (ícone/cor do tipo, nome, quando vale, valor, excluir), agrupada por tipo; salvas e novas juntas (selo "nova"; "será excluída" com desfazer). **Tocar numa regra destaca no calendário os dias em que ela vale**, com o resumo "vale em N datas; M continuam com o preço atual".
- **④ Confira no calendário:** o calendário de preços saiu do card separado. Em telas largas (≥ 1280px) fica **ao lado** dos passos (a etapa Preço usa uma largura maior) e acompanha a rolagem; nas demais vem logo após as regras. Ao montar ou destacar uma regra, o calendário **vai sozinho até o mês da primeira data afetada**. As cores das regras são as mesmas das células do calendário.
- Cada passo mostra ✓ quando está completo. Nenhuma regra de negócio, campo salvo ou cálculo mudou. Detalhes técnicos: `SPEC.md` §46.6.

#### ✅ Implementado — Preços especiais simplificados: data específica pelo calendário e maior preço vence (16/10/2026)

Ajuste na etapa **Preço** do roteiro (cadastro, edição e edição pelo admin) para eliminar uma função duplicada e deixar o conflito entre regras mais intuitivo.

- **Data específica só pelo calendário.** O card "Data específica" saiu do passo ③ — ele fazia o mesmo que clicar no dia do calendário e definir o preço. O passo ③ ficou com **Período anual** e **Dias da semana**, e logo abaixo um aviso: "Data específica (Réveillon, feriados)? Clique no dia no calendário e defina o preço. Ele vale acima de qualquer regra" (no celular, com o atalho "Ir para o calendário").
- **Data específica sempre vence.** O preço definido clicando num dia (antes chamado "Ajuste manual") passou a se chamar **Data específica** em todo lugar — legenda ("Data específica (vence sempre)"), chips ("N datas específicas — valem acima de qualquer regra"), painel do dia e campo de preço ("Vira data específica: vale acima de qualquer regra, mesmo que seja menor"). Vale mesmo quando é mais barato que as regras (ex.: promoção num sábado).
- **Conflito entre regras: vale o maior preço.** Quando mais de uma regra de período anual e/ou dias da semana vale no mesmo dia, o sistema cobra **a de maior preço**, seja qual for o tipo. Antes valia a ordem fixa (período anual antes de dia da semana): um sábado de verão com "Verão R$ 1.200" e "Fim de semana R$ 1.800" cobrava R$ 1.200; agora cobra R$ 1.800.
- **Ordem de decisão do preço de cada data:** ① data específica → ② maior preço entre as regras que valem no dia → ③ preço padrão. A instrução do passo ③ virou "Se duas regras valerem no mesmo dia, vale a de maior preço. A data específica vence sempre", e o "Saiba mais" explica os três níveis com exemplo. Os números de prioridade (1, 2, 3) saíram dos cards e da lista, já que a prioridade não depende mais do tipo.
- **Calendário explica o porquê:** o painel do dia mostra "N regras valem neste dia — vale a de maior preço" ou, numa data específica, "Sobrepõe N regras deste dia"; a prévia de uma regra nova diz quantas datas continuam com o preço atual e por quê (data específica ou regra de preço igual ou maior).
- **Vale para o site e o checkout:** o preço do dia no card de reserva, o valor cobrado e o "A partir de R$ X" seguem a mesma regra (migration `20261016_preco_roteiro_maior_valor.sql`, que também recalcula o "A partir de" de todos os roteiros). Datas específicas cadastradas pelo card antigo continuam valendo e aparecem como chips no calendário.
- **Correção junto:** datas específicas de vários dias seguidos (gravadas como um intervalo) voltavam na edição como uma regra solta na lista; agora reabrem como datas no calendário. Detalhes técnicos: `SPEC.md` §47.

#### ✅ Implementado — Passos da etapa Preço em accordion (16/10/2026)

- Os passos **① Como o cliente paga**, **② Preço padrão por dia** e **③ Preços especiais** viraram um **accordion**, um aberto por vez (clicar no título abre/fecha). Ao entrar na etapa, **o passo da vez (o primeiro pendente) já vem aberto** e os demais fechados: no cadastro novo, o ①; numa edição sem preços especiais, o ③; com tudo concluído, todos fechados.
- **Número → ✓:** enquanto o passo não foi preenchido aparece o número; o passo por onde começar (o próximo pendente) fica destacado em azul-marinho e os demais em cinza. Quando o passo é preenchido, o número vira um **✓ verde** ("passo concluído").
- **Próximo passo:** os passos ① e ② têm o botão "Próximo passo", liberado só quando o passo está válido (mostra "Falta: …" — valor da diária, preço padrão). Ao clicar, o passo fecha e o seguinte abre (no ②, já com o cursor no campo de preço). O ③, opcional, tem "Concluir" e fica ✓ com algum preço especial ou ao concluir sem nenhum.
- **Resumo no título:** passo concluído e fechado mostra o que foi definido — ex.: "Roteiro (diária única) + Por diária: R$ 900,00", "R$ 1.500,00 / dia · cliente paga R$ 1.725,00", "2 regras · 1 data específica" ou "Nenhum preço especial". Diária ligada sem valor mostra "Falta o valor da diária" em destaque.
- O ① nasce válido (só Roteiro), então conta como concluído ao clicar em "Próximo passo" ou quando o preço padrão já existe — na **edição** de um roteiro já configurado, os passos abrem todos com ✓ e resumo.
- **Calendário (④) continua sempre visível**, fora do accordion; o número 4 fica em destaque quando ①–③ estão concluídos. O aviso **"Clique em um dia…"** passou para **acima do calendário** (fixo); o painel para definir o preço do dia só aparece depois de selecionar um dia.
- Nenhuma regra de negócio, campo salvo ou cálculo mudou. Detalhes técnicos: `SPEC.md` §47.6.

#### ✅ Implementado — Preço e disponibilidade num calendário só, igual para gestor e cliente (17/10/2026)

As etapas **Preço** e **Disponibilidade** do cadastro/edição de roteiro viraram uma só — **"Preço e disponibilidade"** (o cadastro passou de 7 para 6 etapas) — e o calendário que o gestor personaliza é o mesmo que o cliente vê na página do roteiro.

**Gestor (painel e edição pelo admin)**
- Novo passo **③ Quando o roteiro opera**: dias da semana em que o passeio sai e **"Abrir reservas para os próximos 3 · 6 · 9 meses · 1 ano"** (padrão 3 meses), com "Clientes podem reservar até dd/mm/aaaa". Preços especiais virou ④ e o calendário ⑤.
- O **calendário** mostra, dia a dia, preço **e** situação: aberto (cor do preço), **Fechado** (cadeado), **Não opera** (dia da semana fora da operação), **Reservado** (reserva deste roteiro), **Barco ocupado** (reserva de outro roteiro do mesmo barco, com o nome do roteiro), **Barco fechado**, **fora da janela** (hachurado — editável, para deixar tudo pronto antes de abrir) e marcador de **pedido pendente**.
- Ao clicar num dia (ou vários / período / "Selecionar o mês"), a barra do dia ganha **Fechar para reservas**, **Fechar o barco inteiro** (fecha o dia em todos os roteiros do barco — ex.: manutenção), **Abrir para reservas** (inclusive um dia fora da operação, ex.: feriado numa quarta) e **Reabrir o barco**, além do preço. Dia reservado mostra a reserva e o link para Agendamentos (não se fecha um dia com reserva). Os botões de fechar têm um tom vermelho suave (bloqueio) e os de abrir/reabrir, verde.
- Chips "Disponibilidade alterada" listam dias fechados, abertos e de barco fechado, com desfazer. Tudo vale ao salvar o roteiro.

**Cliente (página do roteiro)**
- ~~Nova seção **"Disponibilidade e preços"**~~ *(removida em 19/10/2026 — o mesmo calendário, com os preços por dia, fica no campo Data do card de reserva; ver "Detalhe do roteiro sem a seção Disponibilidade e preços")* com o calendário do roteiro (2 meses no computador, 1 no celular): cada dia mostra o **valor total que o cliente vai pagar (preço + taxa de serviço)**, com o menor preço do mês em destaque; dias indisponíveis aparecem riscados, **sem dizer se estão reservados ou fechados**; o limite é a janela daquele roteiro ("Reservas abertas até…").
- O campo de data do card de reserva abre o mesmo calendário (~~com a flexibilidade ± dias~~ — rodapé de flexibilidade e "Limpar data" removidos em 19/10/2026); escolher um dia na seção preenche o card e vice-versa. No Por Diária, os dois calendários destacam o período das diárias e avisam se algum dia estiver indisponível.
- O card passou a mostrar **sempre o total com a taxa** (cabeçalho "a partir de", preço do dia, por diária) e o detalhamento passeio + adicionais + taxa de serviço = total. *(19/10/2026: a linha "Taxa de serviço" saiu — passeio e adicionais já vêm com ela embutida.)*

**Um passeio por barco por dia**
- Reserva confirmada (ou aceita aguardando pagamento) em qualquer roteiro do barco ocupa o dia — no Por Diária, o período inteiro — em **todos** os roteiros do barco: no calendário do cliente, no checkout, no aceite do gestor e na busca. O banco garante isso mesmo em aceites simultâneos (antes ele só comparava o primeiro dia da reserva: uma diária de 10 a 12 não impedia outra reserva no dia 11).
- Pedidos pendentes **não** são recusados automaticamente: o gestor decide qual aceitar. O pedido que conflita mostra o aviso no detalhe do agendamento, e a recusa já vem com uma mensagem sugerida. **Toda recusa envia ao cliente um e-mail gentil** ("não foi possível confirmar sua reserva… nenhum valor foi cobrado… que tal outra data?"), com o link para o calendário do roteiro.

**Outras correções**
- O checkout passou a recusar dia fechado ou fora dos dias de operação (antes só olhava janela e reservas — dava para burlar editando a URL).
- A busca por data passou a considerar reservas do barco, dias fechados e a janela (antes mostrava roteiros que o cliente não conseguiria reservar).
- O "A partir de R$ X" considera só os dias reserváveis dentro da janela do roteiro.

**Decisões:** total com taxa no calendário e no card do roteiro; gestor decide entre pedidos conflitantes (sem recusa automática); "fechar o barco inteiro" incluído; janelas fixas de 3/6/9/12 meses; um passeio por barco por dia (turnos ficam para o futuro). ~~Os cards da busca continuam anunciando o "a partir de" sem a taxa.~~ Revisto em 19/10/2026: os cards também mostram o valor com a taxa (ver "Preço ao cliente sincronizado"). Detalhes técnicos: `SPEC.md` §48.

#### ✅ Implementado — Barra de preço do dia fixa no calendário (16/10/2026)

Problema: ao clicar numa data do calendário de preços, o painel para definir o preço aparecia **abaixo** do calendário e, na maioria das telas, exigia rolar a página — perdendo o calendário de vista.

- Ao selecionar um ou mais dias, aparece uma **barra de preço** logo abaixo do calendário que **gruda no rodapé da tela** (acima de Voltar / Pré-visualizar / Próximo) enquanto o fim do calendário estiver fora da tela. O preço se define **sem rolar** e com o calendário à vista.
- A barra mostra: a data (ou "N dias selecionados" + intervalo), o **preço atual e de onde ele vem** (preço base, regra, data específica; "maior entre N regras" / "sobrepõe N regras"), o campo do novo preço, **Aplicar preço**, **Automático** (quando já há data específica) e ✕. Ao digitar, mostra na hora **"Cliente paga R$ X · Você recebe R$ Y · vira data específica"**; antes disso, lembra que o preço vira data específica e vale acima de qualquer regra.
- Atalhos: com mouse, o cursor já vai para o campo ao selecionar — é só digitar e apertar **Enter**; **Esc** limpa a seleção. Em tela de toque o teclado não abre sozinho (não cobre o calendário enquanto se escolhem os dias).
- A seleção continua livre: vários dias no "Dia a dia" (a barra atualiza a cada clique) e intervalo no "Período" (a barra aparece depois do segundo clique).
- O quadro detalhado "Cliente paga × Você recebe" continua abaixo do calendário. O antigo painel do dia e o botão "Definir preço deste dia" saíram (a barra substitui os dois).
- Correção junto: o calendário de preços "acompanhar a rolagem" em telas largas não funcionava dentro do card da etapa; agora funciona. Detalhes técnicos: `SPEC.md` §47.7.

#### ✅ Implementado — Menu lateral do painel: item "Roteiros / Preços"

- O item do menu lateral que leva a `/painel/roteiros` passou a se chamar **"Roteiros / Preços"**
  (exibido em maiúsculas, como os demais itens), deixando claro ao gestor que é ali que se definem
  os passeios **e** seus preços. A rota, o ícone e o passo correspondente do tutorial guiado
  (título "Roteiros / Preços") não mudaram de posição.

#### ✅ Implementado — Ativar/Desativar embarcação no grid (com cascade para roteiros)

> **Substituído (13/10/2026):** o liga/desliga de status deu lugar à **pipeline de aprovação de publicações** — ver "Pipeline de aprovação de publicações" (seção 10) e `SPEC.md` §45.

- A coluna **Status** no grid de embarcações (`/painel/embarcacoes`) virou um **toggle ativo/inativo**, acionável direto na listagem.
- Ao **desativar**, uma confirmação mostra quais **roteiros vinculados** ficarão inativos e some da busca; o gestor confirma.
- **Cascade:** desativar a embarcação desativa os roteiros vinculados; **reativar** a embarcação reativa os roteiros vinculados (comportamento simétrico).
- Itens inativos **não aparecem na busca** do cliente e retornam **404** se acessados por link direto (`/embarcacoes/[id]`, `/roteiros/[id]`).
- O grid de **roteiros** (`/painel/roteiros`) também tem o **toggle ativo/inativo** (direto, sem cascade — roteiro não tem dependentes), permitindo controle independente.
- Tecnicamente: `roteiro` ganhou a coluna `ativo`; `buscar_roteiros` passou a filtrar `ativo = true`. Detalhes em `SPEC.md` §15-C.

#### ✅ Implementado — Disponibilidade (roteiros e embarcações)

- **Substituído (17/10/2026):** a etapa "Disponibilidade" foi absorvida pela etapa **"Preço e disponibilidade"** (um calendário só, o mesmo que o cliente vê) — ver "Preço e disponibilidade num calendário só".
- Nova seção "Disponibilidade" nos forms de cadastro/edição (roteiro **e** embarcação): o gestor define os **dias da semana** de operação e **bloqueia datas específicas** (exceções) num mini-calendário, via componente compartilhado `DisponibilidadePicker`.
- Modelo: recorrência semanal + bloqueios; dia inteiro; capacidade exclusiva (1 reserva/dia). Sem dias selecionados = disponível todos os dias (sujeito a bloqueios).
- **Roteiro:** a disponibilidade é refletida no calendário público de reserva (`BookingCard`).
- **Embarcação:** a disponibilidade também é refletida no calendário público (`EmbarcacaoBookingCard`, mesmo comportamento do roteiro). Detalhes técnicos em `SPEC.md` §15-B.

#### ✅ Implementado — Tutorial guiado do painel

> **Revisto em 01/11/2026:** **9 passos**, um por área, na ordem do novo menu e sem repetições — boas-vindas →
> Início → Reservas → Clientes → Embarcações (com o TIE e a aprovação) → Documentos → Roteiros e preços →
> Mais ferramentas (catálogo, equipe, receitas e venda de barcos, num passo só) → "Pronto! Siga os Primeiros
> passos" (botão "Ver os primeiros passos"). Saíram os passos repetidos (Dashboard 2×, Roteiros 2×) e textos
> que citavam o que não existe ("receita estimada", "próximas saídas"). Quem já tinha visto a versão anterior
> vê a nova uma vez. O texto abaixo descreve a versão original.

- Na **primeira entrada** do gestor em `/painel`, um tutorial guiado abre automaticamente em overlay
  escurecido, destacando um elemento por vez (spotlight).
- Sequência de 12 passos: boas-vindas → **destaque da área de conteúdo do Dashboard** (quais
  informações ele encontra ali) → **cada item do menu lateral** com uma breve descrição
  (Dashboard, Agendamentos, Embarcações, Roteiros / Preços, Catálogo, Clientes, Receitas) → indução ao
  caminho inicial: **1) cadastrar uma embarcação** (botão que leva a `/painel/embarcacoes/novo`),
  **2) criar um roteiro** (botão que leva a `/painel/roteiros/novo`) → onde reabrir o tutorial.
- Cada passo mostra **"Passo X de N"** com barra de progresso e os botões **Próximo/Concluir**,
  **Voltar** e **Pular tutorial** (além do `X` e da tecla `Esc`).
- Um ícone (capelo) no **header, ao lado do sino de notificações**, reabre o tutorial a qualquer momento e
  exibe o tooltip **"Ver tutorial"** ao passar o mouse.
- O tutorial só abre sozinho uma vez: a conclusão/pulo é registrada no `localStorage` do navegador.
  Detalhes técnicos em `SPEC.md` §28.

---

### 6.9 Perfil do Usuário

- Dados pessoais
- Histórico de reservas
- Avaliações feitas

#### ✅ Implementado — Favoritos (migration 027)

- No detalhe do roteiro (`/roteiros/[id]`), o botão **Favoritar** salva/remove o roteiro dos favoritos do usuário logado (estado visual: coração preenchido + "Favoritado"). Deslogado, o clique leva a `/entrar` com retorno à página.
- O **coração no card** dos resultados da busca (`/buscar`) também favorita/desfavorita, com o mesmo comportamento (toggle otimista; deslogado → `/entrar` com retorno à busca com filtros). O estado inicial vem preenchido para roteiros já favoritados.
- **Menu do usuário** (dropdown do avatar e menu mobile) ganhou o item **Favoritos** → `/favoritos`: grade com os roteiros salvos (mesmo card da busca) e botão "Remover dos favoritos". Roteiros desativados depois de favoritados não aparecem (mesma regra da busca).
- Um favorito por par usuário↔roteiro. Detalhes técnicos: SPEC §23.

#### ✅ Implementado — Favoritos de embarcação (migration 20260709)

- O coração dos **cards de embarcação** (home "Embarcações Mais Bem Avaliadas") favorita/desfavorita a embarcação para o usuário logado (toggle otimista).
- **Deslogado:** o clique leva a `/entrar` e, após o login, o favorito é **concluído automaticamente** ao voltar à página (parâmetro `fav_emb` no retorno).
- `/favoritos` passou a listar **roteiros e embarcações** (seções separadas quando há os dois tipos), cada item com "Remover dos favoritos". Embarcações desativadas não aparecem.
- Um favorito por par usuário↔embarcação. Detalhes técnicos: SPEC §23.5.

#### ✅ Implementado — Compartilhar roteiro

- O botão **Compartilhar** no detalhe do roteiro abre um menu com **WhatsApp**, **Facebook**, **Instagram** e **Copiar link**.
- WhatsApp e Facebook usam os endpoints web oficiais de compartilhamento (`wa.me` e `facebook.com/sharer`). O Instagram **não possui** endpoint web de compartilhamento por URL: a opção copia o link (para colar no story/direct) e abre o Instagram.

#### ✅ Implementado — Cadastro rápido de item de catálogo dentro do formulário de roteiro

- Na seção **Catálogo** do cadastro (`/painel/roteiros/novo`) e da edição (`/painel/roteiros/[id]/editar`, também usada em `/administrator/roteiros/[id]/editar`), o gestor tem um botão **"Cadastrar novo item"**.
- O botão abre um modal na própria página com descrição, tipo (produto/serviço) e valor. Ao salvar, o item é criado no catálogo do gestor e **aparece imediatamente na listagem, já selecionado** para o roteiro.
- O gestor **não sai da página nem precisa dar refresh**: nenhuma informação já preenchida do roteiro (fotos, regras de preço, disponibilidade, endereço) é perdida.
- O botão também aparece no estado vazio (gestor sem nenhum item de catálogo), substituindo o antigo link para `/painel/catalogo`.
- Detalhes técnicos: SPEC §26.

#### ✅ Implementado — Capacidade do roteiro herdada da embarcação

- No cadastro e na edição de roteiro, ao selecionar a **Embarcação vinculada**, o campo **Capacidade máxima** é preenchido automaticamente com a capacidade cadastrada naquela embarcação.
- O valor continua editável: o gestor pode ajustá-lo manualmente depois (ex.: roteiro que opera abaixo da lotação da embarcação).
- Se a embarcação não tem capacidade cadastrada, ou se o gestor escolhe "Sem vínculo", o campo mantém o valor atual em vez de ser limpo.
- Abrir a edição de um roteiro existente **não** sobrescreve a capacidade já salva — o preenchimento só ocorre quando o gestor troca a embarcação.
- Detalhes técnicos: SPEC §27.

#### ✅ Implementado — Paradas do itinerário do roteiro

- O roteiro continua tendo **Local de partida (origem)** e **Local de chegada (destino)**, mas agora o gestor pode cadastrar, entre os dois, **quantas paradas quiser** — nenhuma, uma ou várias — no cadastro (`/painel/roteiros/novo`) e na edição (`/painel/roteiros/[id]/editar`, também usada em `/administrator/roteiros/[id]/editar`).
- Novo bloco **"Paradas do itinerário"**, logo abaixo dos campos de partida/chegada: campo de texto + botão "Adicionar" inclui uma parada; cada parada da lista pode ser reordenada (mover para cima/baixo) ou removida.
- No site, a página do roteiro (`/roteiros/[id]`) exibe a seção **"Itinerário"** com a timeline completa: Embarque → Parada 1 → Parada 2 → ... → Desembarque (rótulos "Saída"/"Chegada" até 25/10/2026), refletindo exatamente o que o gestor cadastrou.
- No formulário do roteiro (painel), os rótulos do bloco Itinerário passaram a ser **"Embarque (saída)"** e **"Desembarque (chegada)"** (antes "Partida (saída)" e "Chegada (destino)") — 25/10/2026, alinhados à timeline pública.
- Detalhes técnicos: SPEC §30.

#### ✅ Implementado — Navegação por âncoras no cadastro e na edição de roteiro

- Assim como em **Minha conta**, os formulários de cadastro (`/painel/roteiros/novo`) e edição (`/painel/roteiros/[id]/editar`, também usada em `/administrator/roteiros/[id]/editar`) ganharam uma barra fixa no topo com um atalho para cada seção do formulário: **Informações gerais, Preço, Disponibilidade, Catálogo, Localização e Imagens**.
- Clicar num atalho rola a página direto até aquela seção; o atalho da seção visível no momento fica destacado automaticamente enquanto o gestor rola a tela.
- Apenas navegação — não altera campos, validações ou o que é salvo no roteiro.
- Detalhes técnicos: SPEC §30.5.

#### ✅ Implementado — Modelos de cobrança do roteiro: Roteiro, Por Diária ~~e Por Pessoa~~

> ⛔ **Por Pessoa removido em 12/10/2026** — ver "Modelo de cobrança Por Pessoa removido". Hoje
> existem só **Roteiro** e **Por Diária**; o texto sobre Por Pessoa abaixo é histórico.

- Além do modelo já existente (**Roteiro**, diária única — preço base + regras), o gestor pode
  ativar independentemente, por roteiro, dois modelos novos, no cadastro (`/painel/roteiros/novo`)
  e na edição (`/painel/roteiros/[id]/editar`):
  - **Por Diária** — para passeios de vários dias (ex.: saída com pernoite no destino). O gestor
    define o valor da diária e a **quantidade mínima de diárias**; o cliente escolhe a data de
    saída e quantas diárias quer, e vê o check-out calculado automaticamente.
  - **Por Pessoa** — para bilheteria (ex.: festa a bordo, passeio público com vagas). O gestor
    define o valor por pessoa, a capacidade máxima (obrigatória) e, opcionalmente, um grupo
    mínimo por reserva. Escolhe também se a capacidade é **Exclusiva** (uma reserva usa o
    roteiro inteiro na data, como hoje) ou **Compartilhada** (vários clientes reservam a mesma
    data até lotar a capacidade máxima — cada um paga só pelo seu grupo).
- Um roteiro pode ter os 3 modelos ativos ao mesmo tempo. No site, o cliente que abre o roteiro
  vê uma aba para cada modelo disponível e escolhe qual quer reservar; a aba só aparece se o
  modelo estiver configurado.
- **Por Diária** sempre trava a embarcação no período inteiro (check-in até check-in + diárias
  − 1), como uma reserva exclusiva de vários dias. **Por Pessoa** no modo compartilhado permite
  que várias reservas de clientes diferentes dividam a mesma data até a capacidade máxima —
  diferente do restante do site, que continua com 1 reserva confirmada bloqueando o dia inteiro
  da embarcação.
- O resumo de "Confirmar solicitação de reserva" e a tela de detalhe do agendamento no painel
  mostram qual modelo foi usado e a conta (ex.: "3 diárias × R$ 500" ou "8 pessoas × R$ 80").
- Detalhes técnicos: SPEC §33.

### 6.10 Páginas Institucionais / Legais

#### ✅ Implementado — Sobre Nós `/sobre`

- Página estática institucional acessível pelo item "Sobre Nós" no rodapé (antes apontava para `/about`, rota inexistente/404; corrigido para `/sobre`).
- Conteúdo editorial (não jurídico) em 6 blocos: Hero ("Tornar o mar acessível."), origem em Florianópolis, "Dois lados, uma plataforma" (cliente x proprietário), princípios ("O que nos guia": Simplicidade, Acesso, Confiança), plano de expansão nacional e chamada final com 2 CTAs ("Ver embarcações" → `/buscar`, "Quero anunciar" → `/painel`) e e-mail de contato institucional `adm@boatzy.app`.
- `export const metadata` com `title`/`description` fornecidos pelo usuário.
- **Ressalva do próprio texto-fonte, repassada aqui:** a afirmação de "pagamento protegido" no bloco de princípios ("Confiança") descreve a visão de produto — a integração de pagamentos (Asaas, com repasse ao gestor) está em implantação por fases (§6.6) e **ainda não cobra reservas**. Revisar esse texto (ou adiantar a entrega da funcionalidade) antes de tratar a página como descrição 100% fiel do MVP atual.
- Detalhes técnicos: SPEC §18.8.

#### ✅ Implementado — Política de Privacidade `/privacy`

- Página estática institucional acessível pelo item "Privacidade" no rodapé.
- Conteúdo em conformidade com a LGPD (Lei nº 13.709/2018) e o Marco Civil da Internet, exigido também para publicar o login social do Facebook/Meta.
- Versão atual é uma minuta provisória (v1) com aviso de status; revisão jurídica pendente para o lançamento oficial.
- Fonte do texto: `Boatzy_Politica_Privacidade.md` (raiz do projeto).

#### ✅ Implementado — Termos de Uso `/terms`

- Página estática institucional acessível pelos itens "Termos de Uso" / "Termos" no rodapé.
- Define o Boatzy como plataforma de intermediação (não é parte do contrato de locação), responsabilidades de Anunciantes e Locatários, condutas proibidas e isenção/limitação de responsabilidade.
- Pagamentos descritos como funcionalidade futura; regido pelas leis brasileiras (CDC).
- Versão atual é uma minuta provisória (v1) com aviso de status; revisão jurídica pendente para o lançamento oficial.
- Fonte do texto: `Boatzy_Termos_Uso.md` (raiz do projeto).

#### ✅ Implementado — Página de Contato `/contact`

- Página estática institucional acessível pelo item "Contato" no rodapé (já presente na home, sem link quebrado desde a criação da página).
- Formulário com **Nome**, **E-mail**, **Assunto** (select: Contato / Dúvidas / Elogio / Comercial / Financeiro / Outros), **Mensagem** (textarea) e verificador anti-spam (soma simples de dois números, gerada e validada no servidor — sem dependência de serviço externo de captcha).
- Envio via e-mail (Resend) para **gabriela@boatzy.app**, com `reply_to` = e-mail de quem preencheu (permite responder direto no e-mail recebido).
- Campo honeypot invisível adicional contra bots simples.
- Detalhes técnicos no `SPEC.md`.

#### ✅ Implementado — Central de Ajuda / FAQ `/help`

- Página estática acessível pelo item "Central de Ajuda" no rodapé (antes um link sem destino próprio).
- Hero no padrão das demais páginas institucionais + campo de **busca** (ícone de lupa, botão de limpar) que filtra em tempo real pergunta, resposta e categoria — sem chamada ao servidor, tudo client-side.
- **19 perguntas** organizadas em 8 categorias (Reservas, Pagamentos, Conta, Embarcações e proprietários, Busca e favoritos, Avaliações, Segurança e confiança, Vendas de embarcações), cada uma em um **accordion** (clique no título expande/recolhe a resposta, com ícone de seta que gira e transição suave). Conteúdo derivado das funcionalidades já implementadas do MVP (fluxo de reserva/cancelamento, status da reserva, ausência de pagamento integrado, cadastro/edição de conta, painel do gestor, favoritos, avaliações e moderação, papel de intermediário do Boatzy, vendas de embarcações).
- Estado vazio da busca ("Nenhuma pergunta encontrada") com sugestão de contato.
- CTA final "Fale conosco" → `/contact`.
- Detalhes técnicos: `SPEC.md` §18.8.

#### ✅ Implementado — Experiências `/experiencias`

> **18/12/2026:** a lista vem das matérias publicadas no admin (§6.19), não mais de uma lista fixa no código.

- Página estática, estilo editorial/blog, acessível pelo item "Experiências" no rodapé (antes um link provisório `#`, sem página própria).
- Funciona como uma "chamada" (index) para os artigos já publicados em `/passeios/[slug]` — os mesmos 5 passeios exibidos no carrossel "Coleção de experiências" da home (`PASSEIOS_DESTAQUE`, `src/lib/passeios.ts`).
- Hero `#0B2447` com o mesmo tratamento visual da home ("Inspire-se" + título com gradiente ciano). Abaixo, o primeiro passeio aparece em destaque (card grande, imagem + título + resumo) e os demais em grade de cards (imagem, badge de localidade, título, resumo, "Ler experiência →"). Todo card é clicável e leva direto ao artigo completo em `/passeios/[slug]` — não há conteúdo próprio nesta página além das chamadas.
- CTA final "Buscar embarcações" → `/buscar`.
- Cada passeio (`Passeio` em `src/lib/passeios.ts`) ganhou os campos `resumo` (chamada curta, estilo dek de blog) e `local` (badge de cidade/UF exibido no card), usados só nesta página — o carrossel da home continua usando apenas `titulo`/`imagem`/`slug`.
- Detalhes técnicos: `SPEC.md` §18.8.

### 6.11 Área Administrativa (`/administrator`)

Área de gestão geral da plataforma Boatzy, exclusiva para usuários com a role `admin`.

**Segurança (regra central):**
- A role `admin` **só pode ser concedida via SQL direto no banco** (tabela `user_roles`). Nenhum fluxo da aplicação (endpoint, server action, tela) atribui essa role — por decisão de segurança.
- Acesso validado em duas camadas: middleware (autenticação) + layout Server Component (role no banco, fonte da verdade).
- Login próprio em `/administrator/login` com e-mail + senha, **sem** login social, cadastro ou recuperação de senha.

#### ✅ Implementado — Estrutura, login, guard e dashboard

- Layout inspirado no `/painel` (sidebar + header), com dashboard de métricas globais do sistema (usuários, gestores, embarcações, roteiros, reservas, avaliações e taxa vigente) e cards de acesso rápido aos módulos.
- Menu com os módulos previstos:
  - **Usuários** — ✅ lista de contas (somente leitura) e fila de **pedidos de gestor** (ver "Pedido de acesso de gestor")
  - **Avaliações** — ✅ implementado (ver abaixo)
  - **Embarcações** — ✅ implementado (ver abaixo), incluindo a documentação e a equipe (ver 6.14 "Visão do admin")
  - **Roteiros** — ✅ implementado (ver abaixo)
  - **Publicidade** — 🔜 gestão de espaços de publicidade (placeholder)
  - **Taxas** — ✅ implementado (ver abaixo)
  - **Pedidos** — ✅ todos os pedidos com pagamentos, transações e controles (ver 6.6)
  - **Financeiro** — 🟡 Integração com o Asaas e Configurações (ver 6.6)
  - **Tipos de embarcação** — 🔜 cadastro de tipos de embarcação (placeholder, `/administrator/tipos`)
  - **Configurações** — 🔜 parâmetros gerais da plataforma (placeholder)

#### ✅ Implementado — Gestão de Avaliações (`/administrator/avaliacoes`)

- Lista geral de **todas** as avaliações da plataforma (qualquer cliente, roteiro ou embarcação), com busca (com debounce), ordenação por coluna e **paginação no servidor** (10/25/50 registros por página, padrão 10) — apenas a página atual é carregada do banco.
- Busca por cliente (nome/e-mail), roteiro, embarcação ou comentário; ordenação disponível nas colunas Data, Nota e Status.
- Cada linha mostra: data, cliente (nome + e-mail), vínculo (roteiro ou embarcação avaliado, com o nome), nota em estrelas, comentário e status (Pendente/Aprovada).
- Ações por avaliação:
  - **Aprovar** — só quando pendente; passa a aparecer nas páginas públicas do roteiro/embarcação e no card da busca.
  - **Editar** — altera nota e/ou comentário.
  - **Excluir** — remove definitivamente (é também a forma de "reprovar": não existe estado separado de reprovada).
- Toda avaliação enviada pelo cliente nasce **pendente**; só fica pública depois de aprovada aqui. Não há SLA nem notificação de moderação — decisão de escopo desta primeira versão.

#### ✅ Implementado — Gestão de Embarcações (`/administrator/embarcacoes`)

> **Substituído (13/10/2026):** o toggle Ativo/Inativo deu lugar às abas de status, à fila "Em análise" e à tela de revisão da **pipeline de aprovação de publicações** — ver "Pipeline de aprovação de publicações" (seção 10) e `SPEC.md` §45.

- Lista geral de **todas** as embarcações da plataforma (de todos os gestores), no mesmo padrão visual da lista do `/painel`, com busca, ordenação por coluna e **paginação no servidor** (10/25/50 por página, padrão 10) — apenas a página atual é carregada do banco, para suportar grande volume de registros.
- Busca (com debounce) por nome da embarcação ou gestor (nome/e-mail); ordenação disponível nas colunas Embarcação, Status e Capacidade.
- Cada linha mostra: foto + nome + ID curto, **gestor responsável (nome + e-mail)**, tipo, status (toggle Ativo/Inativo), localização (município/UF) e capacidade.
- Ações por embarcação:
  - **Ativar/Desativar** — toggle direto na lista; desativar exige confirmação e mostra os roteiros vinculados, que ficam inativos em cascata (reativar reativa os roteiros — mesmo comportamento do painel do gestor).
  - **Editar** — abre `/administrator/embarcacoes/[id]/editar`, reutilizando o formulário completo de edição do painel (dados, endereço/mapa, comodidades, fotos). A página mostra o gestor responsável no cabeçalho.
- O admin pode editar qualquer embarcação, independentemente do dono; gestores continuam restritos às próprias (a verificação de posse das server actions passa a abrir exceção para a role `admin`).
- Não há criação nem exclusão de embarcação pelo admin nesta versão — cadastro continua sendo feito pelo gestor no `/painel`.

#### ✅ Implementado — Gestão de Roteiros (`/administrator/roteiros`)

> **Substituído (13/10/2026):** o toggle Ativo/Inativo deu lugar às abas de status, à fila "Em análise" e à tela de revisão da **pipeline de aprovação de publicações** — ver "Pipeline de aprovação de publicações" (seção 10) e `SPEC.md` §45.

- Mesma lógica do módulo de Embarcações, adaptada a roteiros: lista geral de **todos** os roteiros da plataforma (de todos os gestores), com busca, ordenação por coluna e **paginação no servidor** (10/25/50 por página, padrão 10) — apenas a página atual é carregada do banco.
- Busca (com debounce) por nome, origem, destino ou gestor (nome/e-mail); ordenação disponível nas colunas Roteiro, Duração, Pessoas e Status.
- Cada linha mostra: foto + nome + origem→destino, **gestor responsável (nome + e-mail)**, embarcação vinculada, localização (município/UF), duração, quantidade de pessoas e status (toggle Ativo/Inativo).
- Ações por roteiro:
  - **Ativar/Desativar** — toggle direto na lista, sem confirmação (roteiro é folha, não há cascata).
  - **Editar** — abre `/administrator/roteiros/[id]/editar`, reutilizando o formulário completo de edição do painel (dados, embarcação, endereço/mapa, catálogo de opcionais, fotos, regras de preço e disponibilidade). Os selects de embarcação e catálogo listam os itens **do gestor dono do roteiro** (não do admin). A página mostra o gestor responsável no cabeçalho.
- O admin pode editar qualquer roteiro, independentemente do dono; gestores continuam restritos aos próprios (mesma exceção de role `admin` nas server actions).
- Não há criação nem exclusão de roteiro pelo admin nesta versão — cadastro continua sendo feito pelo gestor no `/painel`.
- Novo item **ROTEIROS** no menu lateral do admin.

#### ✅ Implementado — Gestão de Cupons (`/administrator/cupons`)

- Único módulo administrativo com **CRUD completo** (os demais só editam/ativam registros criados fora do admin): o admin cria, lista, busca, edita e exclui cupons de desconto. Lista com busca, ordenação por coluna e **paginação no servidor** (10/25/50 por página, padrão 10), no mesmo padrão dos outros módulos.
- Cada cupom tem: código único (sem espaços, normalizado em maiúsculas), descrição interna opcional, tipo de desconto (percentual ou valor fixo em R$), teto de desconto em R$ (só para percentual), valor mínimo do pedido para valer, vigência por data (início/fim opcionais — sem as duas datas, validade é indeterminada), limite de uso total e limite de uso por cliente (ambos opcionais — em branco, ilimitado), status ativo/pausado (independente da vigência por data) e vínculo opcional a um parceiro.
- **Parceiro**: o cupom pode referenciar um parceiro (tabela `parceiro`). O cadastro completo de parceiros existe desde 08/12/2026 em **Parceiros** (ver "Parceiros e indicação na reserva"); o modal rápido do formulário do cupom continua criando só pelo nome — o código é gerado automaticamente. O cupom ligado a parceiro **não** atribui indicação nem comissão (decisão para a Fase 3).
- **Rastreabilidade de uso**: existe uma tabela de histórico (`cupom_uso`) que registra cada uso do cupom (reserva, cliente, valor do desconto aplicado) — sustenta a contagem "quantas vezes foi usado" e o repasse a um parceiro. Passou a ser alimentada de verdade desde que a aplicação do cupom no fluxo de reserva foi implementada (ver 6.5 → "Aplicação de cupom de desconto na reserva").
- Ações por cupom:
  - **Ativar/Pausar** — toggle direto na lista, sem confirmação (sem cascata).
  - **Editar** — formulário completo de edição.
  - **Excluir** — remove definitivamente, mas só quando o cupom **nunca foi usado**; um cupom com histórico de uso não pode ser excluído (preserva a rastreabilidade para o repasse) — a lista já mostra o botão desabilitado nesse caso, com a orientação de pausar em vez de excluir.
- Novo item **CUPONS** no menu lateral do admin, entre Roteiros e Publicidade.

#### ✅ Implementado — Gestão de Taxas (`/administrator/taxas`)

- **Taxa geral**: um único percentual, cobrado sobre o valor do roteiro/embarcação em toda reserva da plataforma — hoje era fixo em 12% no código; passa a ser configurável só por aqui, editável a qualquer momento pelo admin (edição inline, sem tela separada).
- **Taxa específica por gestor** (opcional): o admin pode definir, para qualquer gestor da plataforma, uma taxa diferente da geral — **maior ou menor** — com status ativo/inativo e validade opcional (data de expiração; sem data, vale indefinidamente). Um gestor sem taxa específica (ou com uma inativa/expirada) segue na taxa geral automaticamente.
- A lista de gestores tem busca (nome/e-mail), ordenação e paginação, no mesmo padrão dos outros módulos; cada linha mostra qual taxa está **realmente em vigor** para aquele gestor agora (geral ou específica), sinalizando quando existe uma taxa específica cadastrada mas fora de vigor.
- **Onde isso é aplicado:** toda solicitação de reserva (roteiro ou embarcação, ver 6.5) resolve a taxa efetiva do **gestor dono do item** no momento da solicitação — nunca do cliente que reserva — e grava um snapshot dela na reserva, preservando o histórico mesmo que a taxa do gestor mude depois.

#### ✅ Implementado — Gestão de Termos de Uso (`/administrator/termos`) — fase 1 (26/09/2026)

Cadastro dos textos dos termos que os usuários aceitam em diferentes pontos da plataforma. Primeira
fase de um escopo maior: **textos (feito)** → registro do aceite com evidências → tela de aceite →
integração na reserva e no cadastro de embarcação.

- Novo item **TERMOS DE USO** no menu lateral do admin, com CRUD no padrão da tela de Embarcações
  (lista com busca, filtro por status, ordenação e paginação; cadastro, edição, visualização e exclusão).
- **Identificadores fixos** (definidos no código) indicam onde cada termo é usado: *Reserva — cliente*,
  *Cadastro de embarcação — gestor*, *Termos gerais da plataforma* e *Política de Privacidade*.
  Cada identificador tem público-alvo (cliente, gestor ou todos).
- **Versionamento com texto imutável** (decisão de produto, para o aceite ter valor de prova):
  - o termo nasce como **rascunho**, que pode ser editado ou excluído;
  - ao **publicar**, ele passa a ser a versão **vigente**, o texto fica congelado (garantido pelo banco)
    e recebe uma impressão digital SHA-256 ("código de verificação");
  - para mudar um texto vigente, cria-se uma **nova versão**; ao publicá-la, a anterior é arquivada
    automaticamente e fica no histórico. Versões publicadas nunca são excluídas;
  - no máximo uma versão vigente e um rascunho por identificador;
  - o admin pode retirar um termo de vigência sem substituí-lo (com aviso de que os pontos que o
    exigem ficam sem texto).
- Conteúdo escrito em **Markdown**, com pré-visualização ao lado mostrando a formatação final.
  Citações (`>`) viram **cláusulas em destaque**, para atender o CDC nas cláusulas que limitam direitos.
- Cada termo define as exigências do aceite: leitura até o fim e confirmação digitada (nome
  completo, ou CPF quando cadastrado). Elas serão aplicadas na tela de aceite.
- A tela de visualização mostra o documento como o usuário o verá, os dados de autoria e publicação,
  o hash completo e o histórico de versões.
- Detalhes técnicos: SPEC §25.11.

#### ✅ Implementado — Registro de aceite dos termos (fase 2, 26/09/2026)

Base que guarda a prova de cada aceite. Ainda não há tela que a use: isso vem na fase 3.

- **Um registro por aceite**, ligado à versão exata do termo e à ação em que foi aceito (ex.: a reserva).
- **Evidências capturadas pelo servidor**, que o usuário não consegue falsificar: data e hora oficiais,
  IP, sessão autenticada, navegador e dispositivo, localização aproximada pelo IP e a página de origem.
- **Evidências do navegador:** tela, idioma, fuso horário, localização por GPS (pedida, mas opcional:
  se o usuário recusar, o aceite segue e a recusa fica registrada), tempo de leitura e se o texto foi
  lido até o fim.
- **Confirmação digitada** (decisão de produto): o usuário digita o **CPF** (ou o **CNPJ**) do cadastro
  ou, se não houver documento, o **nome completo** como está no cadastro. Se não conferir, o aceite é recusado.
- Uma cópia dos dados do termo (versão e código de verificação) e do usuário (nome, e-mail, documento)
  fica no próprio registro.
- **Os registros não podem ser alterados nem apagados**, nem por administradores. Cada aceite é
  encadeado ao anterior por um código (hash), e qualquer adulteração direta no banco é detectada por
  uma auditoria da cadeia.
- O aceite **continua existindo mesmo que o usuário exclua a conta**, porque é prova guardada por
  obrigação legal (LGPD).
- Só a versão vigente pode ser aceita. Se o termo for atualizado enquanto o usuário lê, ele precisa
  ler a nova versão.
- Detalhes técnicos: SPEC §25.11.7 e §25.11.8.

#### ✅ Implementado — Aceite do termo na reserva (fase 3, 26/09/2026)

- Na confirmação da reserva (`/reservas/novo`) aparece o bloco **"Ler e aceitar os termos"** com o
  termo vigente *Reserva — cliente*. O botão **"Confirmar solicitação" fica bloqueado até o aceite**.
- O termo abre num documento em tela cheia com apresentação formal: título, versão, data de
  vigência, código de verificação, barra de progresso da leitura e cláusulas em destaque.
- Para aceitar, o cliente precisa:
  1. **ler até o final** (o progresso aparece, com um botão para avançar);
  2. marcar **"Declaro que li integralmente e concordo"**;
  3. **digitar o CPF** (ou CNPJ) do cadastro ou, se não houver documento, o **nome completo**. A
     conferência é imediata e o dado esperado nunca é enviado ao navegador.
- Ao abrir o termo, o navegador pede a **localização**. A recusa não impede o aceite e fica registrada.
- O documento informa o que é registrado como comprovante (data, hora, IP, dispositivo e localização).
- O aceite é validado antes de criar a reserva e gravado junto com ela: **não existe reserva sem
  aceite válido**. Se o termo for atualizado durante a leitura, a página recarrega com a nova versão
  para uma nova leitura.
- Depois do envio, a tela de sucesso mostra a data e hora do aceite e um **número de protocolo**.
- Se não houver versão vigente publicada do termo, a reserva segue sem aceite, para o fluxo não travar.
- Componente reutilizável para os próximos pontos de aceite. Detalhes técnicos: SPEC §25.11.9.

#### ✅ Implementado — Consulta de aceites e comprovante em PDF (fase 5, 26/09/2026)

- Nova aba **Aceites** em Termos de Uso (`/administrator/termos/aceites`), ao lado de **Textos**.
- Lista de todos os aceites com **um único campo de busca** (nome, e-mail, CPF/CNPJ, protocolo ou id
  da reserva), filtro por termo, ordenação e paginação.
- **Ficha de cada aceite** com todas as evidências coletadas: termo e versão, titular, ação vinculada
  (com a situação atual da reserva), data, hora e sessão, rede e dispositivo, localização por IP e por
  GPS (com link para o mapa), leitura e confirmação digitada, e integridade. Mostra também a íntegra
  do texto aceito.
- **Verificação de integridade** em dois níveis: o botão "Verificar integridade" audita a cadeia
  inteira, e cada ficha mostra se aquele registro está íntegro e se o texto do termo corresponde
  exatamente ao que foi aceito.
- **Comprovante em PDF** para disputas e pedidos judiciais: ficha completa, declaração de
  imutabilidade, anexo com a íntegra do termo e, em todas as páginas, protocolo, hash, data, hora e
  autor da geração.
- Detalhes técnicos: SPEC §25.11.10.

#### ⏸️ Pendências — Termos de Uso (adiadas em 26/09/2026, para outro momento)

Ordem sugerida: 1 → 2 → 3 → 4. Os três primeiros completam a cobertura jurídica do gestor.

1. **Aceite do gestor no cadastro de embarcação** (identificador `cadastro_embarcacao_gestor`).
   O componente `TermoAceite` e as funções `validarAceite`/`gravarAceite` já estão prontos; falta
   ligá-los ao formulário de nova embarcação (`/painel/embarcacoes/novo`) e à action `criarEmbarcacao`
   (contexto `embarcacao`), no mesmo padrão da reserva.
2. **Novo aceite quando uma nova versão for publicada.** Quem aceitou uma versão anterior de um
   termo de uso contínuo (ex.: gestor) precisa aceitar a nova no próximo acesso.
3. **Comprovante por e-mail no momento do aceite** (Resend, já integrado), com o protocolo e o
   código de verificação. Cria uma prova fora do nosso próprio banco.
4. **Páginas `/terms` e `/privacy` lendo o texto vigente do banco** (identificadores
   `termos_gerais_plataforma` e `politica_privacidade`). Hoje o texto delas está fixo no código.
5. **"Meus aceites" na área do cliente e do gestor**, com a lista dos próprios aceites e o
   comprovante. O banco já permite a leitura (RLS `user_select_own`).
6. **Conteúdo e revisão jurídica:**
   - republicar o termo *Reserva — cliente* como v2 com os títulos em Markdown (`## 1. ...`). A v1
     foi colada como texto simples, e os títulos numerados viram lista e se juntam ao parágrafo seguinte;
   - atualizar a Política de Privacidade (LGPD) para citar a coleta de localização (IP e GPS), IP,
     dispositivo e CPF/nome no aceite;
   - revisão por advogado dos textos dos termos e do aviso exibido no modal de aceite.

#### 🔜 A implementar

- Conteúdo dos demais módulos (Publicidade, Tipos de embarcação, Configurações), cada um em separado.
- ~~Cadastro completo de parceiros~~ — implementado em 08/12/2026 (ver "Parceiros e indicação na reserva").

---

### 6.12 Vendas de Embarcações (novo vertical)

Além do aluguel, o gestor poderá **anunciar embarcações para venda**; o site ganha a busca
"Vendas" (3ª aba), páginas próprias de resultados e detalhes, e o painel ganha o cadastro de
anúncios e um **funil de vendas** com os leads gerados pelas interações dos usuários
(visualizou → revelou contato → favoritou → compartilhou → conversou). Plano completo e
decisões de escopo: `docs/planejamento-vendas.md`.

**Regras de produto centrais:**
- O anúncio **aproveita a embarcação já cadastrada** (fotos, ficha técnica, categoria,
  localização); o gestor só acrescenta fabricante, ano do modelo, ano de fabricação e valor.
- Um anúncio vigente por embarcação; ciclo de vida: ativo → pausado (temporário) →
  vendido/cancelado (encerram e liberam a embarcação para novo anúncio; sem exclusão).
- **Histórico de preço:** reduções são exibidas ao comprador (selo "Preço reduzido" com valor
  anterior); aumentos nunca aparecem.
- Detalhes do anúncio **exigem login**; dados do vendedor ficam ocultos até o clique em
  "Revelar contato". Visualização anônima conta apenas no contador de visualizações.
- Favoritar, compartilhar e conversar com o vendedor (chat existente) geram eventos que
  esquentam o lead no funil do gestor.

**Status por fase:**
- ✅ **Fase 1 — Fundação de dados** (migrations `20260712_vendas` + `20260713_vendas_rpcs`):
  tabelas `anuncio_venda`, `anuncio_venda_preco` (histórico), `anuncio_venda_interacao`
  (eventos do funil), favorito de anúncio, RLS completa e 4 RPCs (`buscar_anuncios_venda`,
  `registrar_visualizacao_anuncio`, `vendas_locais`, `vendas_funil`). Cadeia validada em
  Postgres local com smoke test (constraints, RPCs e RLS). Detalhes: SPEC §29.
- ✅ **Fase 2 — Painel: cadastro de anúncios** (`/painel/vendas`): novo item **VENDAS** no menu
  lateral (com passo no tutorial guiado); grid de anúncios (busca, ordenação, paginação) com
  foto/nome da embarcação, fabricante, ano modelo/fabricação, preço, **visualizações**, **leads**
  e status; toggle **Ativo/Pausado** direto no grid + ações **Marcar como vendido** e **Cancelar
  anúncio** (com confirmação — são terminais e liberam a embarcação para novo anúncio);
  cadastro (`/painel/vendas/novo`) aproveitando embarcação ativa sem anúncio vigente (card-resumo
  com os dados herdados) + campos da venda (fabricante*, anos*, valor*, detalhes); se a embarcação
  não tem categoria, o form exige e grava na embarcação; edição com **histórico de preço**
  (data, valor, variação %) — alterar o valor grava novo registro no histórico. Detalhes: SPEC §29.5.
  > **Atualização (13/10/2026):** o anúncio passou a nascer **Em análise** e só vai ao site após aprovação do admin; o toggle Ativo/Pausado virou o menu de status da pipeline (pausar, solicitar reativação, vendido, cancelar). Ver "Pipeline de aprovação de publicações".
- ✅ **Fase 3 — Site: busca e resultados de Vendas:** o toggle da busca (Hero e barras compactas)
  ganhou a 3ª aba **Vendas**, com filtros próprios: **Tipo** de embarcação (obrigatório — Lancha,
  Iate, Jet Ski…; sem ele o botão Buscar abre o seletor), **Localidade** (Estado → carrega as
  cidades do estado; cidade opcional, "Todo o estado" disponível), **Ano do modelo** (faixa
  de/até) e **Valor** (faixa min/máx) — tipo e localidade só ofertam opções **com anúncio ativo**.
  > **Correção (13/07/2026):** o filtro primário era Categoria (Passeio/Pesca/Luxo — orientada a
  > passeio, fazia a busca parecer venda de passeio) e passou a ser o **Tipo** da embarcação, que
  > é o classificador correto para venda; ajustado em toda a cadeia (busca, cadastro, cards,
  > detalhe).
  > **Atualização (27/09/2026):** a categoria de embarcação foi removida do produto (ver
  > "Remoção da categoria de embarcação").
  Resultado em página própria
  `/vendas` (não `/buscar`): barra compacta com os mesmos filtros, chips removíveis, título
  contextual, grid responsivo 1→2→3→4 de cards com selo **"Preço reduzido"** (preço anterior
  riscado) quando o valor caiu, e paginação server-side (24/página) via RPC
  `buscar_anuncios_venda`. Alternar de/para a aba Vendas descarta os filtros da outra aba (domínios
  diferentes). Detalhes: SPEC §29.6.
- ✅ **Fase 4 — Site: detalhe do anúncio (`/vendas/[id]`):**
  - **Gate de login:** deslogado vê só o teaser (galeria, nome, categoria, preço + selo de
    redução) com CTA "Entrar ou criar conta"; a visualização anônima conta no contador, mas não
    gera lead. Logado vê tudo e registra o evento `visualizou` (estágio 1 — idempotente).
  - **Conteúdo completo:** ficha técnica (fabricante, anos, capacidade, comprimento, quartos,
    suítes, banheiros, tripulação), "Sobre esta venda" + descrição da embarcação, comodidades,
    localização (mapa + bairro/cidade — endereço exato não é exposto), avaliações da embarcação
    e preço com "De R$ X por R$ Y · reduzido em DD/MM" (aumentos nunca aparecem).
  - **Vendedor oculto:** nome mascarado ("R***** G*****") no HTML; o botão **"Revelar contato"**
    busca nome/e-mail via server action autenticada e registra `revelou_contato` (estágio 2).
  - **Favoritar** (card da busca, detalhe e `/favoritos`, com auto-favorito pós-login) registra
    `favoritou` (estágio 3; desfavoritar não remove o evento); **Compartilhar** (WhatsApp/
    Facebook/Instagram/Copiar link) registra `compartilhou` (estágio 4); **"Conversar com o
    vendedor"** abre o chat da plataforma em `/vendas/[id]/chat` (conversa gestor↔cliente
    existente, mensagem pré-preenchida citando o anúncio) e registra `conversou` (estágio 5).
  - O **dono** vendo o próprio anúncio não gera eventos (não é lead) e vê atalho para o painel.
  - Detalhes: SPEC §29.7.
- ✅ **Fase 5 — Painel: funil de vendas (`/painel/vendas/funil`):** visão CRM dos leads de todos
  os anúncios do gestor (com **filtro por anúncio**, pré-selecionável via ação "Funil" no grid —
  disponível inclusive para anúncios encerrados, cujos leads ficam preservados). **Kanban de 5
  colunas** (Visitante → Interessado → Engajado → Promotor → Em negociação); o lead aparece na
  coluna do seu estágio mais quente, com avatar, nome, anúncio de interesse, badges das
  interações, tempo da última interação e **atalho para o chat** com o cliente. Cabeçalho com
  métricas reativas ao filtro: visualizações, leads no funil, em negociação e conversão
  visualização→conversa. Dashboard (`/painel`) ganhou o card **"Anúncios de venda"** (ativos +
  leads no funil) linkando para o funil; botão "Funil de vendas" também no topo de
  `/painel/vendas`. Sem drag-and-drop nesta versão (estágio é derivado dos eventos); realtime é
  refinamento futuro. Detalhes: SPEC §29.8.
- 🔜 **Fase 6 — Encerramento:** testes manuais dos fluxos ponta a ponta em produção
  (deslogado→login→lead; redução de preço; pausar/vender/cancelar; funil refletindo interações).

---

### 6.13 Equipe (funcionários da embarcação)

**Status:** ✅ Implementado (relatório de atendimentos por membro/mês fica como to-do — ver
Roadmap §12).

Novo menu **Equipe** no painel do gestor (`/painel/equipe`). O gestor cadastra as pessoas que
ajudam a cuidar das suas embarcações e, **ao confirmar uma reserva**, indica quem vai atender o
cliente — pode ser um ou mais membros da equipe e/ou **ele próprio** ("Você (gestor)"). O cliente
vê quem vai atendê-lo (nome, foto, telefone) em **Minhas reservas** assim que a reserva é
confirmada — mais segurança e previsibilidade para quem contratou.

**Cadastro de um membro:**
- Nome completo (obrigatório);
- CPF (obrigatório, validado);
- E-mail (opcional);
- Telefone (obrigatório);
- Foto (opcional) — salva no Cloudflare R2 em `equipe/{id-do-gestor}/{id-do-membro}/`;
- Embarcação(ões) em que o membro é sempre indicado como atendente (N:N, ≥ 1);
- Vínculo opcional com uma conta da plataforma. Com o vínculo, o gestor pode liberar o **painel da
  equipe** para a pessoa (ver "Painel da equipe", 09/12/2026); sem liberar, é só identidade.
- Função (opcional, 28/10/2026): Marinheiro, Capitão ou Auxiliar.

**Habilitação no cadastro do membro (01/11/2026):** o formulário do membro (novo e edição) tem a seção
**Habilitação náutica** (CHA ou CIR — recomendada para Marinheiro/Capitão, opcional para Auxiliar): foto
ou PDF, leitura automática e conferência, gravada junto com o membro. A carteira lida **preenche nome e CPF
ainda em branco** e avisa quando o nome ou o CPF da carteira diferem dos informados. Na edição, a
habilitação atual aparece com situação, "Ver arquivo" e "Substituir"/"Renovar". Ver §6.14 "Documentos nas
jornadas de cadastro".

**Cadastro automático pela habilitação (28/10/2026):** ao enviar a CHA/CIR de alguém que não está na
equipe, a pessoa é cadastrada como membro (função escolhida no envio, padrão Marinheiro), com o CPF lido
do documento e **sem telefone**. O card mostra "Cadastro incompleto — falta telefone" até o gestor
completar (ver §6.14).

**Regras:**
- Membro com histórico de atendimento não é excluído, apenas desativado.
- A ficha "Você (gestor)" é criada automaticamente, sempre ativa, não editável/excluível.
- Confirmar uma reserva exige pelo menos um atendente; a seleção pode ser ajustada depois enquanto
  a reserva estiver confirmada/concluída.

Detalhes técnicos: SPEC §32.

---

### 6.14 Documentos da embarcação e do condutor

**Status:** ✅ Implementado (28/10/2026) — fases 1 a 5. Migration `20261028_documentos.sql` a aplicar.

Novo menu **Documentos** no painel do gestor (`/painel/documentos`), logo abaixo de Embarcações. O dono
guarda os documentos das embarcações e as habilitações náuticas de quem conduz, e o Boatzy acompanha a
validade e avisa antes de vencer. A área foi pensada para crescer (abas: hoje Embarcações e Condutores;
depois, por exemplo, Manutenção).

**Documentos aceitos** (nomes da Autoridade Marítima, NORMAM-211/212):

| Documento | Sigla | De quem | Validade usual |
|---|---|---|---|
| Título de Inscrição de Embarcação | TIE | Embarcação (até 100 AB) | 5 anos |
| Título de Inscrição de Embarcação Miúda | TIEM | Embarcação miúda | 5 anos |
| Seguro DPEM (Danos Pessoais causados por Embarcações) | DPEM | Embarcação — recomendado | 1 ano |
| Provisão de Registro da Propriedade Marítima | PRPM | Embarcação (acima de 100 AB) | não vence |
| Carteira de Habilitação de Amador (Motonauta, Veleiro, Arrais, Mestre, Capitão-Amador) | CHA | Condutor | 10 anos |
| Caderneta de Inscrição e Registro (aquaviário profissional) | CIR | Condutor | informada pelo gestor |
| Outro documento (nome livre) | — | Embarcação ou condutor | opcional |

**Envio em 3 passos:** (1) o que é — de quem e qual documento, e de qual embarcação; (2) arquivo — "Tirar
foto" ou "Escolher arquivo" (JPG, PNG, WEBP ou PDF, até 20 MB); (3) conferir e salvar.

**Câmera do painel (28/10/2026):** "Tirar foto" abre a câmera dentro do painel — no celular (traseira) e
no notebook (webcam), após o gestor permitir o acesso. Uma moldura ajuda a enquadrar o documento (em pé
para o TIE, deitada para a CHA, com botão para girar). Logo após tirar a foto, o painel avalia a qualidade
— nitidez (tremida/fora de foco), iluminação (escura ou clara demais), reflexo do plástico e resolução — e
mostra "Foto boa para leitura" ou o que melhorar, com **Tirar outra** ou **Usar esta foto**. Foto escolhida
da galeria também é avaliada. Se a câmera estiver bloqueada ou indisponível, o painel explica como liberar
e oferece a câmera do próprio aparelho ou um arquivo.

**Leitura automática (sem IA):** no passo 2 o documento é lido **no próprio aparelho do gestor** — sem
custo de servidor e sem o texto sair do aparelho. PDF digital: texto extraído direto do PDF (instantâneo).
PDF em que o documento é uma **imagem** — caso da **CHA digital compartilhada pelo app gov.br** (29/10/2026),
cujo texto é só o "envelope" (título, QR Code, assinatura) — : o painel lê as imagens da carteira (frente e
verso) dentro do PDF, na resolução original, e ignora o QR Code. A data "Compartilhado em …" do gov.br não é
confundida com a validade (antes era a única coisa "lida" — e errada).
Foto: OCR em português, que acerta a posição da foto sozinho (de lado ou de cabeça para baixo). O passo 3
vem preenchido, com o selo "lido do documento" em cada campo, e o gestor **sempre confere** antes de
salvar. Testado com TIE real (foto de frente, foto girada com dois documentos e PDF): número de inscrição,
nome da embarcação e validade lidos corretamente em ~3–5 s por foto. Testado com CHA real (PDF do gov.br,
29/10/2026): todos os campos abaixo lidos corretamente em ~1,5 s (≈6 s na 1ª vez, ao carregar o leitor).
Se a leitura falhar, o gestor digita.
- O que é gravado — **embarcação:** número, proprietário, nome da embarcação no documento, emissão, validade
  e extras (tipo da embarcação, área de navegação, atividade). **Habilitação (CHA/CIR, 29/10/2026):** nome
  completo, **CPF**, número de inscrição, **categorias** (a carteira pode combinar — ex.: Mestre-Amador **e**
  Motonauta; na conferência são botões marcáveis, e Arrais/Mestre/Capitão são excludentes), data de emissão,
  validade, **limites da navegação** (só a parte em português) e **órgão emissor**. **Não** gravamos data de
  nascimento nem filiação.
- CPF da habilitação: além de ficar no documento, completa o cadastro da pessoa na Equipe quando ela ainda
  não tem CPF (nunca sobrescreve um CPF já informado nem duplica o de outro membro).
- **Validade na conferência:** logo abaixo da data, a situação com as mesmas regras do painel — "Em dia —
  válido até…", "Vence em breve — vence em N dias. Já vale pedir a renovação" (≤ 60 dias) ou "Vencido —
  venceu há N dias" (pode salvar para acompanhar; fica vencido no painel até renovar). CHA vencida há mais de
  5 anos avisa que a renovação exige refazer a prova. Se a validade passa do prazo usual a partir da emissão
  (CHA 10 anos, TIE 5…), pede para conferir a data.
- A frente do TIE não traz o proprietário: o campo vem com o nome do gestor, editável.
- Avisos na conferência: arquivo que parece de outro tipo ("parece ser um TIEM — trocar") ou de outra
  embarcação do gestor ("salvar nela"). Corrigido (29/10/2026): a foto do TIE que cita o seguro DPEM no texto
  era sugerida como "DPEM".

**Habilitação vinculada à equipe:** ao enviar CHA/CIR, o nome (e o CPF, se lido) é procurado na Equipe:
- mesmo CPF ou mesmo nome → vinculado automaticamente (inclusive à ficha "Você (gestor)");
- nome parecido → "É a mesma pessoa?" com as opções;
- ninguém → cadastro automático na equipe com a função escolhida (padrão **Marinheiro**), o CPF lido do
  documento e o telefone pendente; ao salvar, uma tela oferece "Completar cadastro".
- A pessoa passa a ser atendente das embarcações marcadas no passo 1 (uma ou várias, com "Marcar todas");
  as que ela já atendia continuam.

**Gestão de validade — bem visível:**
- **Situações:** Vencido (vermelho), Vence em breve (≤ 60 dias, âmbar), Em dia (verde) e Pendente
  (embarcação sem TIE/TIEM/PRPM).
- **Dashboard:** quadro "Documentação" logo acima dos números gerais, com os quatro contadores (clicáveis)
  e os próximos vencimentos; sem documentos, convida a enviar o primeiro.
- **Topo de todas as telas do painel:** faixa vermelha/âmbar quando há documento vencido ou vencendo em até
  30 dias, com "Ver documentos" (pode ser fechada; volta na próxima sessão ou se a situação mudar).
- **Menu:** contador no item Documentos (vermelho se houver vencido, âmbar se só vencendo).
- **Avisos automáticos:** todo dia às 8h (Brasília) — sino do painel + e-mail — a 60, 30 e 7 dias do
  vencimento e no dia (ou ao vencer), com a orientação de renovação (ex.: "peça a renovação na Capitania
  até 30 dias antes").
- **Renovação:** "Renovar" envia o documento novo do mesmo tipo; o anterior vai para o **Histórico** da
  embarcação/condutor e os avisos param.

**Tela `/painel/documentos`:** contadores (filtram a lista), abas **Embarcações** (card por embarcação com
seus documentos, pendência de TIE em destaque e DPEM como recomendação) e **Condutores** (card por pessoa da
equipe, com função, "Completar cadastro" e habilitações). Em cada documento: ver arquivo, renovar, editar e
excluir. Funciona no celular (cards empilhados).

**Privacidade:** os arquivos ficam num armazenamento **privado** (`boatzy-documentos`), abertos só pelo dono
e pela administração, por link temporário de 5 minutos. Documentos e dados da equipe aparecem **somente** no
`/painel` do gestor e no `/administrator` — nunca no site público.

**Visão do admin (28/10/2026):** a administração acompanha a documentação de todas as embarcações, com foco
no que **já venceu** ("vence em breve" só aparece quando o admin aplica o filtro). Filtro e contadores são
calculados no banco, então a lista continua rápida com o crescimento da plataforma — **requer aplicar a
migration `20261028b_documentacao_admin.sql`** antes de publicar:
- **Lista `/administrator/embarcacoes`:** nova coluna **Documentação** — *Vencida* (vermelho, com o documento
  e há quantos dias venceu), *Não enviada* (sem TIE/TIEM/PRPM) ou *Em dia* — e, numa linha discreta abaixo,
  "Equipe: N habilitações vencidas". Filtro **Documentação**: Todas / Vencida / Não enviada / Em dia e,
  separado, **Vence em até 60 dias** (só aí aparece o prazo de quem está para vencer). Combina com as abas de
  status e a busca. A célula leva ao detalhe.
- **Detalhe `/administrator/embarcacoes/[id]`:** seções **Documentação da embarcação** (documentos ativos com
  número, titular, validade, situação e "Ver arquivo"; TIE/TIEM e DPEM não enviados; histórico de
  renovações) e **Equipe e habilitações** (o gestor e as pessoas vinculadas à embarcação — função, CPF,
  telefone, e-mail, cadastro incompleto — com as CHA/CIR enviadas). Somente leitura.
- **Dashboard do admin:** quadro "N embarcações com documentação vencida" (vermelho quando há), com o total de
  habilitações vencidas da equipe em segundo plano e atalhos para a lista filtrada (Vencida e Vence em até 60
  dias).

#### ✅ Documentos nas jornadas de cadastro (01/11/2026)

O menu **Documentos** continua sendo o lugar de controle (validade, prazos, renovação, histórico). Além dele,
cada documento passou a ser pedido **no momento natural da jornada**, com a mesma experiência (câmera do
painel ou arquivo, leitura automática no aparelho, conferência dos campos com o selo "lido do documento"):

| Documento | Onde entra | Regra |
|---|---|---|
| Inscrição da embarcação (TIE, TIEM ou PRPM) e seguro DPEM | Nova etapa **Documentos** no cadastro e na edição da embarcação (antes da Revisão) | Inscrição **obrigatória para a aprovação** (01/11/2026 — dá para salvar sem e enviar depois); DPEM recomendado |
| Habilitação (CHA/CIR) de quem trabalha na embarcação | Seção **Habilitação náutica** no cadastro/edição do membro da **Equipe** | Opcional (recomendada para Marinheiro/Capitão) |
| Habilitação (CHA/CIR) do próprio gestor | **Pedido de acesso de gestor**, nova etapa **Condução** | Obrigatória só quando ele responde "Eu mesmo conduzo" |
| Outros documentos (vistorias, licenças…) | Só no menu Documentos | — |

- **Embarcação — etapa Documentos:** dois blocos, "Inscrição na Capitania" (escolhe TIE, TIEM ou PRPM) e
  "Seguro DPEM". Só documentos da embarcação — a habilitação de quem conduz **não** entra aqui. No cadastro
  novo, os arquivos sobem antes de criar a embarcação (se falhar, nada é salvo) e os documentos são gravados
  logo depois dela. Na edição, os documentos ativos aparecem resumidos (número, validade, situação, "Ver
  arquivo") com **Substituir** — ou **Renovar**, em destaque, quando vencido ou vencendo; o anterior vai para o
  histórico. Lido o nome da embarcação no TIE: com o cadastro ainda sem nome, oferece "Usar como nome do
  cadastro"; com nome diferente, avisa para conferir. O proprietário vem sugerido com o nome do gestor. A
  **Revisão** ganhou o item "Documentos" (TIE a salvar / em dia / vencido; sem TIE = aviso, que não bloqueia;
  documento com validade faltando = pendência que bloqueia). Na edição pelo admin, a etapa só aponta para a
  documentação da embarcação no administrator (o envio é do gestor).
- **Equipe:** ver §6.13. Também na página **Equipe**, o cartão **"Você (gestor) também conduz?"** (com ≥ 1
  embarcação) mostra a habilitação do gestor (situação e validade) ou convida a enviá-la — para os gestores já
  aprovados, que não passam pelo pedido de acesso.
- **Gestor — pedido de acesso:** o formulário ficou em 2 etapas: **Seus dados** → **Condução** ("Quem vai
  conduzir a embarcação nos passeios?"). "Eu mesmo conduzo" exige a CHA/CIR (com aviso se o nome/CPF da
  carteira diferir dos dados do pedido); "Um marinheiro ou capitão" orienta a cadastrar a pessoa na Equipe
  depois da aprovação. A habilitação fica na ficha "Você (gestor)" e já nasce acompanhada pelos avisos de
  validade. A equipe Boatzy vê a habilitação na fila de pedidos (sigla, número, categorias, validade,
  situação e "Ver arquivo") e o e-mail de pedido novo informa a condução. Pedido recusado e refeito
  reaproveita a habilitação já enviada (com "Substituir").
- Não muda: o menu Documentos (envio avulso, renovação, histórico, avisos), a visão do admin e a privacidade
  (arquivos no bucket privado; nada aparece no site).

#### ✅ Embarcação só é aprovada com o documento (01/11/2026)

- **Regra:** a equipe Boatzy só aprova (publica) uma embarcação com o **documento de inscrição** — TIE, TIEM ou
  PRPM — enviado e **em dia**. O seguro DPEM continua recomendado, sem bloquear. O roteiro tem aprovação própria
  e só aparece no site quando ele **e** a embarcação estão aprovados (regra que já existia).
- **Admin:** no painel de decisão da embarcação aparece o documento (sigla, número, situação, "Ver arquivo").
  Sem documento em dia, **"Aprovar" fica bloqueado** e, ao escolher "Devolver", o recado ao gestor já vem
  sugerido ("envie a foto ou o PDF do documento de inscrição…"). Com documento, aprovar exige marcar **"Conferi o
  documento"** — a conferência (sigla, número e validade) fica registrada no histórico, na observação interna.
  O servidor também recusa a aprovação sem documento em dia.
- **Gestor:** no cadastro, o bloco "Inscrição na Capitania" passou a "Obrigatório" com o texto "necessário para
  a aprovação"; a Revisão avisa "Sem TIE — a embarcação só é aprovada depois que você enviar"; ao salvar sem o
  documento, a mensagem diz que falta o TIE. Na lista de embarcações, selo vermelho **"Falta o TIE"/"TIE
  vencido"** (leva à etapa Documentos); na edição, faixa "Falta o documento da embarcação" com **"Enviar
  documento"**. No Início, é o passo 2 dos Primeiros passos (ou um item de "Para fazer agora").
- **Já aprovadas sem documento** continuam no site; o Início pede o envio, e a próxima análise (ex.: depois de
  uma edição sensível) exige o documento. Renovar o TIE não manda a embarcação para nova análise.

**Pendências para entrar no ar:** aplicar a migration; configurar a variável `R2_DOCUMENTOS_BUCKET_NAME` e o
CORS do bucket `boatzy-documentos` (ver `SPEC.md` §95.2); garantir que o token do R2 acessa o bucket novo.
Aplicar também a migration `20261029d_documento_titular_cpf.sql` (CPF do titular da habilitação). Leitura da
CHA calibrada com amostra real (PDF do gov.br); falta testar foto da carteira física/impressa.

Detalhes técnicos: `SPEC.md` §95.

### 6.15 Comunicação automática — lembretes do passeio e linha do tempo (28/10/2026)

#### ✅ Implementado — Lembretes do passeio confirmado (e-mail + aviso no site)

Todo passeio com reserva **confirmada** gera dois lembretes, cada um para o **cliente** e para o **gestor**
(dono da embarcação), por **e-mail** e **aviso no sino** (site e painel):

| Lembrete | Quando (horário de Brasília) |
|---|---|
| **Véspera (D-1)** | às 10h do dia anterior ao passeio |
| **Dia do passeio (H-3)** | 3h antes do horário de saída do roteiro. Roteiro **sem horário de saída**: às 7h do dia ("Seu passeio é hoje") |

- **Cliente** — e-mail no idioma da conta (pt-BR, en-US, es). O da véspera reforça tudo sobre o passeio:
  nome, data por extenso, saída, retorno aproximado/duração, pessoas, embarcação e código da reserva;
  **ponto de embarque** (endereço completo + "Abrir no mapa"), origem → destino; **roteiro** (paradas em
  ordem); **quem vai receber** (proprietário e equipe escalada); adicionais contratados; **regras da
  embarcação**; o que levar; **previsão do tempo**; situação do pagamento e aviso de cobrança adicional em
  aberto; link para conversar com o proprietário pelo chat. O do dia é a versão curta (horário, embarque,
  contato, tempo). O **celular do proprietário** aparece discretamente, abaixo do botão.
- **Gestor** — e-mail em pt-BR, em forma de checklist: cliente e nº de pessoas, adicionais para preparar,
  equipe escalada, financeiro (pago pelo Boatzy / você recebe, ou combinado direto), previsão do tempo e
  **alertas**: ninguém escalado, roteiro sem horário de saída, documentos vencidos (embarcação/condutores) e
  cobrança adicional em aberto. O **celular do cliente** aparece discretamente, abaixo do botão.
- **Regras:** só reservas confirmadas (o status é conferido na hora do envio — cancelada não recebe);
  passeio de várias diárias: só o primeiro dia; reserva confirmada **depois** do horário de um lembrete →
  esse lembrete fica como "Não enviado" (a confirmação já levou o aviso); nada é enviado em duplicidade;
  e-mail que falha é tentado de novo (até 3 vezes) enquanto o lembrete ainda faz sentido. Lembretes são
  transacionais — não dependem da preferência de e-mail de conversas.
- **Agendamento:** job `/api/cron/lembretes-passeio` acionado pelo **cron-job.org a cada 15 min** (o plano
  Hobby da Vercel só permite cron diário; a Vercel roda 1×/dia às 10h05 como reserva da véspera).

#### ✅ Implementado — Linha do tempo "Comunicações automáticas" dentro do passeio

Seção no detalhe da reserva para **cliente** (`/minhas-reservas/[id]`), **gestor**
(`/painel/agendamentos/[id]`) e **admin** (`/administrator/reservas/[id]`), listando tudo o que o sistema
enviou sobre a reserva: lembretes, avisos no sino e e-mails transacionais (solicitação, confirmação, recusa,
cancelamento, pagamento pendente/aprovado/recusado/expirado, reembolso, cobranças adicionais). Cada item
mostra canal (e-mail / aviso no site / WhatsApp), para quem foi, quando e a situação (Enviado, Não
entregue, Não enviado, Agendado, Aguardando integração). Os próximos lembretes aparecem como **"Previsto
para…"**. Cliente e gestor veem o destino mascarado (a•••@gmail.com); o admin vê o destino completo, o erro
técnico, o id do Resend e as tentativas. No **painel do gestor** e na **reserva do cliente** (`/minhas-reservas/[id]`) a seção é um accordion que começa
**fechado**, com o número de registros ao lado do título; ao clicar, abre a lista completa (29/10/2026).
Avisos antigos do sino entraram na linha do tempo pela migration;
e-mails enviados antes de 28/10/2026 não aparecem (não eram registrados).

#### ✅ Implementado — Admin → Reservas (`/administrator/reservas`)

Novo item **RESERVAS** no menu do admin: lista de todas as reservas (com ou sem pedido no Boatzy) com busca
(passeio, cliente/gestor por nome ou e-mail, id) e filtro por status; o detalhe mostra todos os dados da
reserva (passeio, embarque, paradas, adicionais, atendentes, recado do gestor, datas, valores, cliente,
gestor, pedidos e cobranças vinculados, aceite do termo, avaliação) e a linha do tempo de comunicações. O
detalhe do pedido ganhou o atalho "Reserva completa e comunicações".

#### 🔧 Lembretes por WhatsApp — integração pronta, aguardando templates (29/11/2026)

O envio foi implementado via RG Contact (ver §6.17). Liga quando os templates forem aprovados na Meta
(`WHATSAPP_LEMBRETES_ATIVO=true`). Plano original, mantido como histórico:

Os mesmos lembretes (véspera e dia do passeio, cliente e gestor) devem sair também por **WhatsApp** quando a
integração for implementada. Já preparado: o canal `whatsapp` existe na linha do tempo e cada lembrete grava
o item "Aguardando integração" com o celular de destino (visível só para o admin). Para ligar:
1. escolher o provedor (WhatsApp Cloud API da Meta ou um BSP, ex.: Twilio/Z-API);
2. criar e aprovar na Meta os **modelos de mensagem** (véspera e dia × cliente e gestor; cliente em pt-BR,
   en-US e es);
3. coletar o **consentimento (opt-in)** de cliente e gestor para receber mensagens;
4. normalizar `users.phone` em E.164;
5. enviar no job de lembretes (trocar o item `pendente_integracao` pelo envio real) e receber o webhook de
   status (entregue/lida) para atualizar a linha do tempo.

**Pendências para entrar no ar:** aplicar a migration `20261029b_reserva_comunicacao.sql`; criar o job no
cron-job.org (ver `SPEC.md` §96.6).

Detalhes técnicos: `SPEC.md` §96.

### 6.16 Perfil do Operador — foto, nome e apresentação (02/11/2026)

#### ✅ Implementado — Perfil do operador (gestor) com aprovação do admin

**Problema:** o cliente reserva sem saber **quem** vai conduzir o passeio, e o gestor não tem onde se apresentar.
**Solução:** cada gestor escreve um **perfil de operador** (foto, nome de exibição e apresentação) em `/painel/perfil`.
O texto só vai ao site **depois de aprovado pelo admin**. Vocabulário público: **Operador** (não "Anfitrião").

**Painel do gestor — "Meu perfil" (`/painel/perfil`)**
- Item **MEU PERFIL** no menu ("Seus cadastros", depois de Roteiros e preços), com um pontinho âmbar enquanto o
  perfil não existe, está em rascunho, foi devolvido ou retirado.
- Campos: **foto** (enviada e **enquadrada** no navegador — arrastar e zoom, retrato 4:5 — e reduzida antes do envio),
  **como quer ser chamado** (pré-preenchido com o nome da conta; pode ser pessoa ou empresa), **frase de apresentação**
  (opcional, até 90 caracteres) e **sobre você** (120 a 1.200 caracteres), mais a **autorização** de exibição pública (LGPD).
- **Escrever com ajuda (IA):** o mesmo assistente da descrição de embarcação/passeio (§6.8), agora para a apresentação:
  o gestor fala ou digita, toca em opções ("Muitos anos de experiência no mar", "Foco em segurança"…), escolhe falar
  **como pessoa** ("Sou…") ou **como empresa** ("Somos…") e recebe um texto 2–3 parágrafos escrito **só com o que
  informou** (não inventa anos de experiência, habilitações, registros ou números) e com os dados do cadastro (desde
  quando está no Boatzy, onde atua, tipos de embarcação). Ele revisa antes de usar; sem IA disponível, monta um rascunho simples.
- **Sem contato:** telefone, e-mail, links e @usuário são recusados no nome, na frase e no texto — o contato acontece
  pelo chat do Boatzy.
- **Prévia ao vivo** "Como os clientes vão ver" (a mesma seção do site) e **medidor de preenchimento** com mensagens
  que incentivam a cada etapa ("Apresente-se! Sua história é o que faz o cliente escolher você", "Ótima foto!…",
  "Tudo pronto! Envie para a equipe Boatzy revisar").
- **Salvar rascunho** ou **Enviar para análise** (só com foto, nome, texto e autorização).
- **Edição de perfil já aprovado:** a **versão aprovada continua no ar** enquanto a nova fica "em análise"; o perfil
  nunca some do site por causa de uma edição. Se o gestor edita e não reenvia, sai da fila; a equipe revisa sempre o
  que foi enviado.
- **Estados:** rascunho · em análise · aprovado · devolvido (com o recado da equipe) · retirado do ar.
- **Avisos ao gestor:** e-mail e aviso no sino do painel quando o perfil é aprovado, devolvido ou retirado; o e-mail
  de aprovação de embarcação/roteiro convida a completar o perfil quando ele ainda não está no ar.

**Primeiros passos:** o perfil é o **último passo** do setup do Início (§6.8), com texto que explica o porquê.

**Admin — Operadores (`/administrator/operadores`)**
- Novo item **OPERADORES** no menu, com contador de perfis em análise (também no card "Fila de análise" do dashboard)
  e e-mail aos admins quando um perfil é enviado.
- Lista de todos os gestores com abas por situação (Em análise, Aprovados, Devolvidos, Retirados, Rascunhos, Sem
  perfil, Todos), busca por nome/e-mail e a **avaliação média** de cada um (e quantas avaliações aguardam moderação).
- Detalhe de revisão: **prévia fiel** do que aparece no site, alternando "Versão enviada" × "No ar agora"; o que mudou
  desde a versão no ar; dados da conta, **média das avaliações aprovadas**, experiências e passeios; histórico.
- **Decisão:** Aprovar e publicar · Devolver para ajustes (observação obrigatória) · Retirar do ar (obrigatória) ·
  Restaurar. Observação ao gestor + **observação interna** (só a equipe vê). Se o gestor mexer enquanto o admin analisa,
  a decisão é recusada ("recarregue e revise de novo").
- Na revisão de embarcação e de roteiro, um cartão mostra a situação do perfil do operador, com link.

**Site — o que o cliente vê (só com perfil aprovado e no ar)**
- **Seção "Quem vai receber você"** como **última seção** das páginas do roteiro (`/roteiros/[id]`) e da embarcação
  (`/embarcacoes/[id]/roteiros`): retrato grande (4:5) com moldura turquesa, "Conheça {nome}", frase e apresentação
  (com "Ler mais"), "Membro desde", e uma faixa de números — **avaliação média** do operador (média das avaliações
  aprovadas de todas as reservas dele; "Novo" enquanto não houver), **experiências** e **passeios realizados** — com
  **Conversar com {nome}** (o chat do dono que já existe) e **Ver perfil completo**. Layout próprio (cartão editorial
  sobre `areia`, ondas discretas), tipografia Inter da marca e paleta oficial; responsivo e traduzido (pt-BR, en-US, es);
  o texto escrito pelo gestor fica em português.
- **Página do operador `/operadores/[id]`:** retrato, "Olá, eu sou {nome}", selos de reputação, apresentação completa,
  **experiências** e **embarcações** dele (cards da busca) e as **avaliações** que recebeu. Só existe com perfil aprovado
  (senão 404); título e imagem de compartilhamento (OG) com a foto dele.
- Sem perfil aprovado, **nada** disso aparece. O dono vendo a própria página enxerga "Editar meu perfil" no lugar do chat.

**Fora de escopo (futuro):** listagem `/operadores` e item "Nossos Operadores" no menu; selo "Identidade verificada";
lembretes automáticos para quem não preencheu; edição do texto pelo admin antes de aprovar; avaliações na página da
embarcação; tradução automática da apresentação.

**Pendências para entrar no ar:** aplicar a migration `20261102_operador_perfil.sql`.

Detalhes técnicos: `SPEC.md` §99.

---

### 6.17 WhatsApp — integração com o RG Contact (29/11/2026)

O Boatzy envia mensagens de WhatsApp pelo **número WABA do Boatzy**, conectado ao **RG Contact** (omnichannel
white label do ZPRO), por meio da API externa dele. Só são enviados **modelos (templates) aprovados pela Meta**.
Detalhes técnicos: SPEC §110.

#### ✅ Implementado — Base da integração
- Envio de templates com variáveis e botões. Telefone do cadastro convertido para o formato do WhatsApp (DDI + número).
  Falhas registradas com o erro do RG Contact.
- Sem as credenciais configuradas, nada é enviado e nada quebra (mesmo comportamento do e-mail sem provedor).
- Script de teste para o time validar token e templates (`scripts/whatsapp-teste.mjs`).

#### 🔧 Implementado, aguardando templates — Lembretes D-1 e H-3 por WhatsApp
- Os mesmos lembretes de §6.15 (véspera e dia do passeio, cliente e gestor) saem também por WhatsApp quando
  ligados (`WHATSAPP_LEMBRETES_ATIVO`). Cliente no idioma da conta (pt-BR, en-US, es); gestor em pt-BR.
- Mensagem curta com nome, passeio, data, horário de saída e ponto de embarque (cliente) ou cliente e nº de pessoas
  (gestor), e um botão que abre a reserva no Boatzy.
- Mesmas regras do e-mail: nada em duplicidade, até 3 tentativas em caso de falha, "Não enviado" quando a reserva foi
  confirmada tarde ou quando não há celular.
- Na linha do tempo da reserva, cliente e gestor passam a ver os WhatsApps enviados (celular mascarado). O admin vê
  também o template e o erro técnico.

#### ✅ Implementado — Verificação do celular por código (telas na rodada de 01/12/2026, abaixo)
- Código de 6 dígitos enviado por WhatsApp (template de autenticação com botão "copiar código"). Vale 10 minutos e
  aceita 5 tentativas. Reenvio só depois de 1 minuto, no máximo 5 por hora. Confirmado, o celular fica marcado como
  verificado. Trocar o celular exige verificar de novo.

#### 🔧 Implementado, aguardando templates — Solicitação e resposta da reserva por WhatsApp (29/11/2026)
Ligado por `WHATSAPP_RESERVAS_ATIVO`, junto dos e-mails que já existem:
- **Gestor**, quando o cliente envia a solicitação: "<cliente> solicitou <passeio> para <data> (<n> pessoas)", com
  botão para aceitar ou recusar no painel.
- **Cliente**, quando o gestor responde:
  - **aceita com pagamento online**: valor total e prazo para pagar, com botão "Pagar" que leva direto ao pagamento;
  - **aceita sem pagamento online** (cobrança desligada no admin): reserva confirmada;
  - **recusada**: aviso gentil, com botão para ver a reserva (onde aparece o recado do gestor).
- Cliente no idioma da conta (pt-BR, en-US, es); gestor em pt-BR. Cada envio aparece na linha do tempo da reserva.

#### ✅ Implementado (01/12/2026) — Rodada de comunicações (SPEC §112)
- **Cliente recebe e-mail ao solicitar a reserva** ("Recebemos sua solicitação"), no idioma da conta, avisando que nada foi cobrado.
- **Gestor recebe WhatsApp quando o cliente paga** a reserva (template `boatzy_pagamento_confirmado_gestor`).
- **Celular verificado por WhatsApp é obrigatório** para solicitar uma reserva. Quem entrou por Google, Facebook ou Apple e não
  tem celular informa o número na própria tela da reserva e confirma o código antes de enviar. Quem cria conta por e-mail
  (cliente ou gestor) confirma o celular logo depois do cadastro. Contas antigas só precisam verificar ao reservar. Só vale com o WhatsApp configurado.
- **Consentimento** para mensagens de WhatsApp sobre reservas, em Minha conta → Notificações. Sem propaganda.
- **Convite para avaliar o passeio por WhatsApp**: no dia seguinte ao passeio concluído (a partir das 10h), com mensagem
  simpática e botão para avaliar. Só para passeio concluído e ainda sem avaliação. Depende de template novo aprovado na Meta.
- **E-mails ao cliente em português, inglês e espanhol**: reserva aceita, confirmada, recusada, cancelada, pagamento
  (confirmado, recusado, expirado, reembolso) e cobranças avulsas. E-mails do gestor e do admin continuam em português.

#### ✅ Implementado (02/12/2026) — Celular do gestor verificado e obrigatório (SPEC §113)
- **O painel fica bloqueado** para todo gestor (novo ou antigo, por e-mail ou login social) enquanto o celular não for confirmado por
  código no WhatsApp. A tela pede o número (se faltar), envia o código e, ao confirmar, abre o painel. Admin sem o papel de gestor não é bloqueado.
- **Trocar o número** em Minha conta invalida a verificação: no próximo acesso ao painel, o gestor confirma o novo número. O perfil do painel mostra o número verificado.
- **Os avisos de WhatsApp ao gestor** (nova solicitação, pagamento aprovado, lembretes) só saem para celular verificado; sem verificação o envio é dispensado e registrado como "celular não verificado".
- Só vale com o WhatsApp configurado (`RGCONTACT_*`); sem ele ninguém receberia o código e o painel não é bloqueado.
- **Correção (02/12/2026):** o aviso de solicitação ao gestor não saía porque o template da Meta exige um cabeçalho com imagem que o sistema não enviava. Corrigido para esse e para os demais templates de reserva, pagamento e lembrete (SPEC §113.3).

#### ⏸️ Fora do escopo desta rodada / pendências
- WhatsApp apenas em português; traduções para inglês e espanhol ficam para depois.
- Reenvio automático e status entregue/lido do WhatsApp da reserva (hoje "Enviado" = aceito pelo RG Contact).
- Cancelamento, recusa de pagamento, prazo expirado, reembolso e repasse continuam só por e-mail.
- Lembrete de 48h descartado; os dois templates de 48h podem ser removidos na Meta.
- Criar e aprovar na Meta o template `boatzy_avaliacao_passeio_cliente` e conferir as credenciais e flags na Vercel
  (`RGCONTACT_*`, `WHATSAPP_RESERVAS_ATIVO`, `WHATSAPP_LEMBRETES_ATIVO`) e o job de 15 min no cron-job.org.

### 6.18 Políticas de cancelamento — Fases A, B e C (C1–C4): cadastro, atribuição, política congelada, exibição, cancelamento com reembolso (cliente, gestor, equipe, suporte e clima), estorno automático, financeiro e "Cliente não compareceu" (17/12/2026)

Plano completo (produto, fases e decisões D1–D27) em `docs/planejamento-cancelamento.md`; técnico em SPEC §125 (Fase A)
e §126 (Fase B), §127 (Fase C1), §128 (Fase C2), §129 (Fase C3) e §130 (Fase C4).
**Status:** Fases A, B, C1, C2, C3 e C4 implementadas. **Aplicar as migrations, nesta ordem,
`20261217_politicas_cancelamento.sql`, `20261218_aceite_politica_reserva.sql`, `20261219_cancelamento_reembolso.sql`,
`20261220_reembolso_automatico.sql`, `20261221_cancelamento_repasse_contabil.sql` e
`20261222_cancelamento_gestor_suporte.sql` antes do deploy.** O cancelamento de reserva paga pelo site e pelo painel
começa **desligado** (chave no admin): até ligar, reserva paga é cancelada pelo suporte, que não depende da chave.
Pendentes: D (remarcação e Garantia Clima) e E (crédito, multa do dono, texto jurídico final).

**Políticas iniciais** (cadastro com título, regra e "descrição para o usuário do site"):

| Política | Regra | Observação |
|---|---|---|
| Flexível | 100% até 24h antes · 50% com menos de 24h | Não comparecimento também recebe 50% (D6) |
| **Moderada (padrão)** | 100% até 7 dias antes · 50% de 7 dias a 48h · 0% com menos de 48h · sem opção de crédito | Embarcações existentes e novas começam nela |
| Rígida | 100% até 14 dias antes · 50% de 14 a 7 dias · 0% com menos de 7 dias | Embarcações a partir de 36 pés (conferido pela equipe) ou qualquer embarcação nas datas de pico |

- **Arrependimento:** 100% de volta em até 24h após o pagamento, se faltarem pelo menos 48h para o passeio (Rígida:
  7 dias). Configurável por política.
- **Prazos contam do horário de saída** do passeio (Brasília). Por isso o **horário de saída passou a ser
  obrigatório** no cadastro/edição do passeio (D13); passeios antigos sem horário contam a partir de 00h do dia.
- **Crédito na plataforma** (D5): o campo existe (não mencionar / sem opção / com opção), mas o crédito em si é fase
  futura.

**Admin → CANCELAMENTO** (menu novo, com contador de conferências pendentes)
- **Políticas:** criar e editar políticas com faixas de reembolso (até 6), arrependimento, comprimento mínimo,
  "liberada nas datas de pico", crédito, nome em pt/en/es e **descrição para o usuário do site** em pt/en/es (começa
  como a regra gerada; vazio em en/es mostra a regra no idioma). A **regra** é sempre gerada das faixas (D4), com
  prévia nos três idiomas e **simulador** (data/hora do passeio, do pagamento e do cancelamento → percentual).
- Toda mudança de regra, nome ou textos publica uma **versão nova** (imutável): vale só para as **reservas novas**, e os
  gestores que usam a política recebem aviso no sino e por e-mail (D9). Histórico de versões na página da política.
- Trocar a política padrão = marcar outra como padrão. **Desativar** pede a política substituta: embarcações e passeios
  passam para ela e os gestores são avisados (D10). Desativada pode ser reativada.
- **Calendário de pico:** períodos (nome, início, fim, ativo), sem sobreposição, até 60 dias cada; aviso quando o ano
  passa de 20 dias de pico. Semeados: Réveillon 2026/2027 (28/12–03/01), Carnaval 2027 (06–10/02) e Semana Santa 2027
  (25–28/03) — **datas sugeridas, revisar**.
- **Conferências:** gestor que escolhe uma política com comprimento mínimo ainda não conferido gera um pedido; a equipe
  confere no documento de inscrição e **aprova** (aplica a política) ou **recusa com motivo** (gestor avisado). O mesmo
  card aparece na revisão da embarcação no admin. Mudar o comprimento derruba a conferência (a política com requisito
  volta a ser pedido e a embarcação passa para a padrão até nova conferência).
- Tudo registrado na auditoria do admin.

**Painel do gestor**
- **Embarcação** (novo e editar): etapa **Cancelamento** antes da Revisão — escolhe a política (com a descrição para o
  usuário, selo "Padrão" e "a partir de 36 pés"), e opcionalmente "usar uma política mais rígida nas datas de pico"
  (com as próximas datas). Mostra quantos passeios herdam a política e que a mudança vale só para reservas novas.
- **Passeio** (novo e editar): etapa **Cancelamento** — "usar a da embarcação" (padrão) ou "política própria deste
  passeio" (+ pico). No passeio, política com comprimento mínimo só com o comprimento da embarcação já conferido.
- Revisão das duas telas mostra a política escolhida; o rascunho automático guarda a escolha.

**Reserva**
- Na solicitação, a reserva **congela a política** que vale para aquela data (do passeio, da embarcação, a de pico ou a
  padrão), com as datas-limite de cada faixa já calculadas, o período de pico e a versão do texto jurídico
  (Termos → identificador `politica_cancelamento`, quando publicado). No pagamento, grava até quando vale o
  arrependimento. Mudanças posteriores na política não alteram reservas já feitas.

**Fase B — onde o cliente e o gestor veem a política** (site em pt-BR, en-US e es)
- **Busca:** selo "Cancelamento grátis" no card. Com data na busca, "Cancelamento grátis até dd/mm" e só enquanto o
  prazo de 100% daquela data não passou; sem data, quando a política tem faixa de 100%.
- **Anúncio do passeio:** frase no topo ("Cancelamento Moderada: reembolso integral até 7 dias antes do passeio · Ver
  política"); na caixa de reserva, depois de escolher a data, "Cancelamento grátis até 13/12, 09:00" e, em data de
  pico, "Data de pico (Réveillon): vale a política Rígida"; seção **Política de cancelamento** com o texto da política,
  as faixas (com dia e hora depois de escolher a data), o arrependimento, as datas de pico do passeio, as regras que
  valem em qualquer política (mau tempo/autoridade: reembolso integral ou remarcação; dono cancela: 100%; não
  comparecimento: tolerância de 30 min; opcional não fornecido: devolvido) e o link para a política completa.
- **Solicitação de reserva:** resumo da política da data com as datas-limite e **aceite obrigatório** ("Li e aceito a
  política de cancelamento X desta reserva"). A reserva grava quando, de qual IP e navegador e qual versão foi
  aceita (D14). Se a política mudar entre a tela e o envio, o cliente revê e aceita de novo.
- **Pagamento** e **Minhas Reservas** (card e detalhe): a política gravada na reserva com as datas; no card, "Cancelamento
  grátis até…" enquanto valer (faixa de 100% ou arrependimento); com a reserva paga, "Se cancelar agora: …" e como
  cancelar (suporte). Comprovante mostra a política.
- **Página pública `/politica-de-cancelamento`:** políticas ativas, como os prazos são contados, regras gerais, próximas
  datas de pico, como cancelar e, quando publicado no admin (Termos → `politica_cancelamento`), o texto jurídico.
  No rodapé e no sitemap. Central de Ajuda: resposta de cancelamento atualizada e pergunta nova sobre a política.
- **E-mails:** solicitação recebida e pagamento aprovado (cliente, no idioma dele) e nova solicitação e reserva paga
  (gestor) trazem a política com as datas; o do gestor mostra quanto fica com ele em cada faixa.
- **Painel do gestor (reserva):** política da reserva, datas de cada faixa e quanto o gestor fica (percentual e valor)
  se o cliente cancelar — D17 confirmada (retido proporcional); desde a C1, sobre o passeio (opcionais voltam 100%).
- **Admin (reserva):** política congelada, prazos, início considerado, arrependimento e prova do aceite (data, IP,
  navegador).
- Fica para depois: bloquear texto próprio sobre cancelamento na descrição/regras/cortesias do anúncio.

**Fase C1 — cliente cancela a reserva paga, com o reembolso da política** (17/12/2026; SPEC §127)
- Decisões confirmadas: D17 (base = valor pago, com desconto Pix e juros; o que não volta é dividido na proporção
  gestor × Boatzy; tarifas são do Boatzy), D22 (estorno automático com fila de falhas — automação na C2), D23
  (opcionais e cobranças avulsas pagas voltam 100%; a faixa vale para o passeio), D24 (todo mundo pode cancelar:
  gestor e equipe entram na C4), D26 (gestor cancela: cliente recebe 100%; multa depois do advogado), D27 (reserva
  anterior às políticas: só pelo suporte).
- **Chave no admin** (Cancelamento → Reembolsos): Desligado (padrão; reserva paga pelo suporte) · Teste (só contas
  admin) · Ligado (todos). Ligar só com o texto jurídico final publicado (D16) e depois da C3 (repasse).
- **Minhas Reservas:** na reserva paga e antes do início do passeio, botão "Cancelar reserva" abre a prévia calculada no
  servidor: quanto volta, de quanto foi pago, o detalhe (passeio %, opcionais 100%, cobranças adicionais 100%), até
  quando o valor vale, como o dinheiro volta (mesmo meio de pagamento) e motivo opcional. Se um prazo passar enquanto a
  tela está aberta, o cliente vê o valor novo e confirma de novo. Depois, a reserva mostra "Reembolso de R$ X em
  andamento/feito".
- O cancelamento e o reembolso são gravados juntos (nada fica pela metade); cobranças avulsas em aberto são encerradas.
- E-mails de cancelamento: o cliente recebe o valor que volta; o gestor, o reembolso ao cliente, quanto ainda recebe e
  o motivo. Painel do gestor mostra o mesmo na reserva.
- **Fila de reembolsos do admin:** cada reembolso com regra, valor pago, ao cliente, gestor ainda recebe e Boatzy, e
  "Marcar como feito" (com referência) para estorno feito fora. Admin → reserva mostra quem cancelou, motivo e o
  reembolso. (Na C2 o estorno passou a sair sozinho — abaixo.)
- Textos das faixas passaram a dizer "X% do valor do passeio", e a regra geral diz que opcionais voltam 100% (D23).

**Fase C2 — estorno automático** (17/12/2026; SPEC §128)
- O estorno sai sozinho logo depois do cancelamento, no mesmo meio de pagamento: **cartão pela Pagar.me** (concluído na
  hora) e **Pix pela API do Asaas** (fica "aguardando o gateway" até o Asaas confirmar a devolução pelo webhook).
- Sem estorno em dobro: antes de tentar de novo, o sistema confere no gateway se uma tentativa anterior já passou; dois
  disparos ao mesmo tempo estornam uma vez só.
- Falhou? Novas tentativas automáticas em 15 min, 1 h e 6 h. Sem mais tentativas (ou casos que pedem conferência
  humana: estorno negado pelo Asaas, pagamento em disputa, cartão parcelado no Asaas, Pix sem confirmação em 7 dias),
  **os admins recebem e-mail** e o reembolso fica na fila **Precisam de ação**.
- Fila do admin: Precisam de ação (badge) · Aguardando o gateway · Concluídos · Todos; botões **Tentar de novo** /
  **Estornar agora**, **Verificar agora** e **Marcar como feito**, com tentativas e próxima tentativa à vista.
- O job de pagamentos (`/api/cron/pagamentos`) passa a tentar de novo e conferir os reembolsos; precisa rodar a cada
  15 min pelo cron-job.org (a Vercel só roda 1×/dia).
- Financeiro → Integração avisa quando o webhook do Asaas não assina algum evento que o Boatzy trata e tem o botão
  **Atualizar eventos** (novo: `PAYMENT_REFUND_DENIED`, estorno negado).
- O cliente continua vendo "Reembolso de R$ X em andamento" até o estorno concluir, e "feito" depois; o e-mail de
  reembolso feito sai quando o gateway confirma.

**Fase C3 — repasse, contabilidade e parceiros** (17/12/2026; SPEC §129)
- Quando o reembolso conclui, o **gestor recebe a parte dele** pela política (D17) no repasse, na mesma data em que
  receberia se o passeio tivesse acontecido (fim do passeio + prazo). Enquanto o reembolso não conclui, o pedido fica
  "retido". Se o cliente recebeu tudo de volta, "reembolsado" (nada a repassar).
- **Contabilidade:** o razão recebe o estorno do reembolso — a obrigação com o gestor cai para a parte dele, e a
  comissão, os juros, o cupom e o desconto Pix voltam na proporção do que o Boatzy devolveu; a saída de caixa é o valor
  devolvido ao cliente; a tarifa do gateway fica com o Boatzy. Competência no mês do passeio; caixa no dia do reembolso.
  No cartão da Pagar.me, o estorno contábil espera a liquidação (como o recebimento).
- **Comissão de parceiro** proporcional ao que o Boatzy reteve (cliente recebeu tudo → comissão cancelada).
- Relatórios: demonstrativo com a coluna **Reembolsado**; detalhe por pedido para o contador com "Reembolsado ao
  cliente" e "Gestor recebe"; conciliação aponta reembolso concluído sem estorno contábil.
- Telas: pedido no admin mostra reembolso, parte do gestor e a margem do Boatzy retida; repasses (admin e painel do
  gestor) marcam "reserva cancelada" e explicam o valor; comissões marcam "cancelada · proporcional".
- Se algo falhar no lançamento contábil, o reembolso conclui assim mesmo e o job refaz depois.
- **Pendente:** indicadores de receita do gestor (`/painel/receitas`) ainda sem a parte retida de reservas canceladas.

**Fase C4 — gestor, equipe, suporte, clima e "Cliente não compareceu"** (17/12/2026; SPEC §130)
- **Gestor e equipe cancelam pelo painel** (D24), na reserva aguardando pagamento ou confirmada, mesmo depois do
  início do passeio:
  - Reserva paga: o cliente recebe **100%** (D26), e o estorno, o repasse e a contabilidade seguem a C2 e a C3.
  - A reserva pendente continua sendo recusada.
  - O motivo é obrigatório (de 10 a 500 caracteres) e chega ao cliente por e-mail, no chat e na reserva.
  - O gestor vê quanto volta ao cliente e quanto deixa de receber; a equipe não vê valores.
- **Bloqueios do painel:**
  - Reserva paga antes das políticas (D27): só pelo suporte.
  - Chave do cancelamento desligada (em "Teste", só contas admin).
  - Repasse já feito.
  - Pagamento com estorno ou disputa.
- **Suporte cancela em nome de alguém** (Admin → reserva), com reserva pendente, aguardando pagamento, confirmada ou
  concluída:
  - A pedido do **cliente**: pela política, integral ou um percentual do passeio que o suporte define (opcionais
    voltam 100%).
  - A pedido do **gestor**: 100%.
  - **Clima ou autoridade marítima**: 100%, até a Garantia Clima da Fase D.
  - Prévia ao vivo, motivo obrigatório e auditoria. Não depende da chave.
- **Avisos por quem cancelou:**
  - O cliente vê "o gestor cancelou" (a equipe aparece como gestor), "o suporte cancelou" ou "cancelada por clima",
    com o motivo, nos 3 idiomas.
  - O gestor é avisado quando foi a equipe (com o nome), o suporte, o clima ou o cliente, e recebe por e-mail o
    comprovante do que ele mesmo cancelou.
  - Painel e admin mostram "Cancelada por…" e o motivo. O status passou a se chamar só "Cancelada".
- **"Cliente não compareceu"** (D25):
  - Botão no painel do gestor e da equipe, de 30 min a 72 h depois do horário de saída (aviso no próprio dia), com
    observação opcional.
  - Pode ser desfeito na mesma janela.
  - É só registro: não muda status nem dinheiro, não bloqueia avaliação e o cliente não vê. Aparece no admin
    (reserva e linha do tempo do pedido).
- **Pendente:** remarcação e Garantia Clima (Fase D); multa ao gestor que cancela (G06) e texto jurídico (Fase E);
  reembolso de opcional não fornecido.

### 6.19 Conteúdo do site — Experiências (18/12/2026)

Técnico em SPEC §131. **Status:** implementado. **Aplicar as migrations `20261223_experiencias.sql` e depois
`20261223b_experiencias_conteudo.sql` antes do deploy.** Sem elas, a home e `/experiencias` ficam sem matérias e os
guias `/passeios/...` dão "página não encontrada".

**Objetivo:** a "Coleção de experiências" (home, `/experiencias` e guias de destino das páginas de passeio de lancha)
deixa de ser fixa no código. Administradores cadastram, editam, buscam e excluem as matérias no admin, sem deploy.

- **Admin → CONTEÚDO DO SITE → Experiências** (só administradores). O menu já está preparado para outras seções do site.
  - **Lista** com busca (título, endereço, destino ou cidade), filtro (todas, publicadas ou rascunhos) e ações:
    editar, ver no site ou pré-visualizar, e excluir (com confirmação).
  - **Formulário**:
    - **Capa e chamada:** imagem de capa, texto alternativo, título, título curto e resumo.
    - **Conteúdo em blocos:** parágrafo, título de seção (H2/H3), lista, imagem com legenda, **vídeo do YouTube ou
      Vimeo** (link externo), destaque, perguntas frequentes, "Por que o Boatzy" (lista padrão de vantagens) e chamada
      final com o botão de busca. Os blocos podem ser movidos, duplicados e removidos. Os textos aceitam negrito,
      itálico e links.
    - **Google e compartilhamento:** endereço da página, título e descrição para o Google (com contador e prévia do
      resultado), palavras-chave e imagem de compartilhamento.
    - **Destino:** destino, cidade, UF, coordenadas e termos para mostrar passeios relacionados.
    - **Publicação:** rascunho ou publicada, mostrar na home, ordem e em quais páginas de passeio de lancha aparece.
  - **3 idiomas:** o português é obrigatório. Inglês e espanhol são opcionais, campo a campo; o que ficar sem tradução
    aparece em português. O formulário mostra quantos campos faltam traduzir.
  - **Imagens** enviadas direto ao armazenamento (JPG, PNG ou WEBP). Imagens retiradas da matéria ou de matéria
    excluída são apagadas.
  - Rascunho fica fora do site e do Google; o administrador pode pré-visualizar.
  - Toda criação, edição e exclusão vai para a auditoria.
  - Se duas pessoas editam a mesma matéria ao mesmo tempo, a segunda é avisada para recarregar.
- **Conteúdo atual migrado:** as 5 matérias (Ilha do Campeche, Costa da Lagoa, Caixa d'Aço, Praia do Tinguá e Praia
  e Ilha de Palmas) foram para o banco com todo o texto, as imagens e as traduções. Os endereços não mudaram.
- **SEO** (para a matéria ser encontrada e bem apresentada nas buscas):
  - Título e descrição próprios, endereço canônico e palavras-chave.
  - Compartilhamento como "artigo", com datas de publicação e atualização.
  - Dados estruturados de artigo (destino turístico com cidade, estado e coordenadas, imagens, vídeos, data, tamanho
    do texto), trilha de navegação e perguntas frequentes.
  - Sitemap com a data real de atualização e todas as imagens.
  - Data e tempo de leitura visíveis, títulos de seção com âncora, "Outras experiências" e passeios relacionados
    (links internos).
  - Endereço trocado de uma matéria publicada redireciona do antigo para o novo (301), sem perder a posição no Google.
  - Vídeo do YouTube carrega só no clique, para não pesar a página.
- **Decisões a confirmar:** a mesma ordem vale para home, `/experiencias` e páginas-pilar; coordenadas das 5 matérias
  a preencher; tradução automática para inglês/espanhol ainda não existe.

## 7. Modelagem de Dados (Simplificada)

### users

```
id
name
email
role (admin | gestor | cliente)
created_at
```

---

### boats

```
id
owner_id
name
type
capacity
location
price_per_day
description
created_at
```

---

### boat_images

```
id
boat_id
url
```

---

### reservations

```
id
boat_id
user_id
start_date
end_date
status
total_price
created_at
```

---

### reviews

```
id
boat_id
user_id
rating (1-5)
comment
created_at
```

### equipe_membro

```
id
owner_id            (gestor dono do cadastro)
user_id             (opcional — conta da plataforma vinculada)
is_gestor           (linha do próprio gestor como atendente)
nome_completo
cpf
email               (opcional)
telefone
funcao              (opcional: marinheiro | capitao | auxiliar)
foto_url            (Cloudflare R2)
ativo
created_at / updated_at
```

### equipe_membro_embarcacao  (N:N membro ↔ embarcação)

```
id
equipe_membro_id
embarcacao_id
```

### documento  (documentos da embarcação e habilitações — §6.14)

```
id
owner_id            (gestor)
escopo              (embarcacao | condutor)
tipo                (tie | tiem | dpem | prpm | cha | cir | outro)
embarcacao_id       (escopo embarcacao)
equipe_membro_id    (escopo condutor)
titulo              (tipo outro)
numero, titular, embarcacao_nome, categoria
data_emissao, data_validade
dados               (extras não sensíveis)
arquivo_key         (bucket R2 privado)
origem              (pdf | ocr | manual)
arquivado_em        (renovado → histórico)
created_at / updated_at
```

### reserva_atendente  (quem atende a reserva)

```
id
reserva_id
equipe_membro_id
```

---

## 8. Regras de Negócio

- Embarcação só é aprovada (publicada) com o documento de inscrição (TIE, TIEM ou PRPM) em dia, conferido pelo admin; roteiro só aparece no site com ele e a embarcação aprovados (01/11/2026 — §6.14)
- Apenas usuários com reserva concluída podem avaliar
- Cancelamentos devem respeitar a política congelada na reserva (§6.18; reembolso automático na Fase C)
- Passeio precisa de horário de saída: os prazos de cancelamento contam a partir dele (17/12/2026)
- Um usuário pode ter múltiplas reservas
- Um barco pode ter múltiplas avaliações

### Taxa de cobrança da plataforma

A taxa cobrada pela Boatzy em cima de cada aluguel segue a seguinte prioridade:

1. **Taxa específica do usuário** (`usuario_taxa`) — se existir, estiver ativa (`ativo = true`) e dentro da validade (`data_validade IS NULL` ou `data_validade >= hoje`), essa taxa prevalece.
2. **Taxa geral da plataforma** (`taxa_plataforma`) — aplicada quando não há taxa específica vigente para o usuário.

A taxa padrão configurada inicialmente é **10%**. Admins podem alterá-la a qualquer momento.

> **Implementação:** ao calcular o valor de uma reserva, backend e frontend **devem** chamar a função PostgreSQL `public.get_taxa_usuario(user_id uuid)`, que já encapsula toda essa lógica de fallback e validade. Nunca hardcode a taxa — sempre consulte via essa função.

---

## 9. Fluxos Principais

### Fluxo de Reserva

1. Usuário busca embarcação  
2. Seleciona datas  
3. Visualiza preço  
4. Confirma pagamento  
5. Reserva é criada  

---

### Fluxo de Cadastro de Barco

1. Owner acessa o Início do painel (Primeiros passos)  
2. Preenche dados  
3. Faz upload de imagens  
4. Envia o documento de inscrição (TIE/TIEM/PRPM) — etapa Documentos  
5. Envia para análise (o cadastro nasce **Em análise**)  
6. Admin confere o documento e aprova (publica) ou devolve com observação (**Devolvido** → owner ajusta e reenvia); sem documento em dia não há aprovação  
7. Owner cria o roteiro (pode ser durante a análise da embarcação) → aprovação do roteiro → passeio no site  

> Vale também para roteiros e anúncios de venda — ver "Pipeline de aprovação de publicações".

---

### Fluxo de Avaliação

1. Reserva finalizada  
2. Usuário recebe prompt  
3. Avalia embarcação  
4. Review é publicada  

---

## 10. Métricas de Sucesso (MVP)

- Nº de embarcações cadastradas
- Nº de reservas realizadas
- Taxa de conversão
- Ticket médio
- Nº de avaliações

---

### ✅ Remoção da categoria de embarcação (27/09/2026)

- O campo **Categoria** (Passeio, Pesca, Esporte, Luxo, Familiar) saiu do cadastro e da edição de
  embarcação (painel do gestor e admin). O **Tipo** é o único classificador da embarcação.
- Removido também de todos os outros pontos: coluna e busca da listagem do painel, coluna da
  listagem do admin, badge da página pública da embarcação.
- O módulo placeholder do admin "Categorias" virou **"Tipos de embarcação"** (`/administrator/tipos`).
- Banco: coluna `embarcacao.embarcacao_categoria_id` e tabela `embarcacao_categoria` removidas
  (dados descartados de forma permanente).

### ✅ Comprimento da embarcação em metros ou pés (27/09/2026)

- Em "Especificações técnicas" (cadastro e edição de embarcação, painel e admin), o campo
  **Comprimento** ganhou um select de unidade: **Metros** (padrão) ou **Pés**.
- O valor é guardado como digitado, junto com a unidade (sem conversão). Embarcações já
  cadastradas ficam em metros.
- Todas as telas públicas mostram o comprimento com a unidade escolhida ("8,5 m", "28 pés"):
  página da embarcação, roteiros da embarcação, detalhe do roteiro (specs e modal de fotos),
  anúncios de venda (cards e detalhe) e favoritos.

### ✅ Cabines substituído por Quartos (27/09/2026)

- O campo **Cabines** saiu do cadastro/edição de embarcação; fica só **Quartos**.
- O site passa a mostrar "Quartos" ao cliente onde antes mostrava "Cabines": página da embarcação,
  roteiros da embarcação, detalhe do roteiro (specs e modal de fotos) e detalhe do anúncio de venda.
- "Especificações técnicas" reorganizada em 3 colunas × 2 linhas: Capacidade (pessoas) ·
  Tripulação · Comprimento / Quartos · Suítes · Banheiros.
- Banco: valores de `cabines` copiados para `quartos` (quando vazio) e coluna removida.

### ✅ Galeria de imagens com título e ordem (27/09/2026)

- No cadastro e na edição de **embarcação** e de **roteiro** (painel e admin), o componente de
  imagens virou uma lista ordenável: cada foto tem um **título** (ex.: "Proa do iate", até 80
  caracteres), pode ser **reordenada** arrastando pela alça (funciona no toque, no celular) ou
  pelas setas ↑/↓, marcada como **principal** e removida com opção de **desfazer**.
- A **ordem** definida é a sequência das fotos na galeria do site; a **principal** continua sendo
  a capa dos cards e resultados de busca.
- No site, o título aparece junto da foto: no carrossel da página (foto grande e laterais), na
  galeria em tela cheia e no modal de fotos da embarcação dentro do roteiro — em roteiros,
  embarcações e anúncios de venda.
- Fotos já existentes mantêm a ordem que o site mostrava (principal primeiro). Os títulos antigos,
  que eram o nome do arquivo ("IMG_1234.jpg"), foram limpos.

### ✅ Pré-visualização da publicação (27/09/2026)

- Nos cadastros e edições de **embarcação** e de **roteiro** (painel e admin), o botão
  **"Pré-visualizar"** (no topo e ao lado de Salvar) abre a página exatamente como o cliente verá,
  com os dados preenchidos **antes de salvar** — incluindo fotos recém-adicionadas, títulos e
  ordem da galeria, preço, especificações, itinerário, mapa e card de reserva.
- A prévia usa **os mesmos componentes da página pública**: qualquer evolução do layout do site
  aparece automaticamente na prévia.
- Alterna entre **Computador** e **Celular** (layout mobile real).
- É interativa (galeria, calendário, pessoas), mas reservar, favoritar, compartilhar, chat e links
  ficam desativados, com aviso.
- Avaliações aparecem no estado vazio (a prévia não usa dados de clientes).

### ✅ Cadastro em etapas — embarcação e roteiro (27/09/2026)

- Os cadastros e edições de **embarcação** e de **roteiro** (painel e admin) passaram a ser feitos
  em **7 etapas**, com indicador de progresso clicável e navegação livre (dá para ir e voltar a
  qualquer etapa sem perder o que foi preenchido).
  - Embarcação: Informações → Detalhes (especificações + comodidades + descrição obrigatória, desde
    01/11/2026) → Localização → Fotos →
    **Documentos** → Revisão (**6 etapas** desde 01/11/2026 — a etapa Documentos recebe TIE/TIEM/PRPM e
    DPEM, ver §6.14; eram 5 desde 12/10/2026, quando Preço e Disponibilidade saíram — ver "Embarcação sem
    preço e disponibilidade próprios").
  - Roteiro: Informações → Localização → Fotos → Preço → Disponibilidade → Adicionais → Revisão.
- **Rodapé fixo** com progresso, Voltar, Pré-visualizar e "Próximo: <etapa>". No cadastro novo,
  a última etapa publica; na **edição, "Salvar alterações" fica disponível em qualquer etapa**.
- **Revisão:** checklist por etapa com atalho "Editar", avisos que não bloqueiam (ex.: menos de 5
  fotos, sem preço, sem ponto no mapa), o card exatamente como aparece na busca e acesso à
  pré-visualização completa.
- No celular: indicador compacto ("Etapa 3 de 7") com lista de etapas e botões grandes no rodapé.
- Todas as funcionalidades anteriores foram mantidas; o atalho de preço da listagem de roteiros
  abre direto na etapa Preço.

### ✅ Busca com filtros em coluna lateral — Roteiros, Embarcações e Vendas (27/09/2026)

- Os filtros das páginas de busca (`/buscar` — Roteiros e Embarcações — e `/vendas`) deixaram de
  ficar escondidos em botões ("Filtros", "Comodidades") e na barra do topo: agora **todos ficam
  visíveis numa coluna lateral**, aplicados na hora (sem botão "Buscar").
  - Roteiros: destino, data (com flexibilidade), pessoas, faixa de preço, duração e modelo de
    cobrança.
  - Embarcações: destino, data, pessoas, tipo de embarcação, faixa de preço, duração e comodidades
    (com busca e "Ver todas").
  - Vendas: tipo, estado → cidade (com quantidade de anúncios), ano do modelo e valor.
- Cabeçalho do painel com quantidade de filtros ativos e **"Limpar tudo"**; cada filtro tem seu
  "Limpar". Chips removíveis continuam acima dos resultados, com "Exibindo X–Y de N" e ordenação.
- Abas Roteiros | Embarcações | Vendas no topo da página; ao trocar entre Roteiros e Embarcações os
  filtros em comum são mantidos.
- No celular, o painel abre como gaveta ("Filtros (N)") com o botão "Ver N resultados".
- Nenhuma funcionalidade foi removida: mesmos filtros, mapa, paginação, favoritos e avaliações.

### ✅ Datas no horário de Brasília (01/10/2026)

- Todas as datas e horários exibidos no site, no painel, no admin e nos e-mails passam a seguir o
  horário de Brasília (antes, várias telas mostravam a hora 3h adiantada — ex.: "Solicitada em 23:39"
  quando eram 20:39 — porque o servidor roda em UTC). Datas de passeio não "voltam" um dia.
- Regras que dependem de "hoje" também passam a usar Brasília: validade de cupom, validade da taxa
  específica do gestor, previsão do tempo e o gráfico mensal do painel (entre 21h e meia-noite elas
  já consideravam o dia seguinte).
- Detalhes técnicos: SPEC §35.

---

### ✅ Horário de saída do passeio (10/10/2026)

- O gestor informa o **horário de saída** do passeio no step "Informações" do cadastro de roteiro
  (campo opcional — passeios sem horário fixo continuam funcionando).
- A informação aparece na página pública do roteiro, na faixa de destaques, ao lado de duração e
  capacidade.
- Detalhes técnicos: SPEC §36.1.

---

### ✅ Preço "A partir de" nos roteiros (10/10/2026)

> Atualizado em 19/10/2026: o "a partir de" passou a ser o valor **com a taxa de serviço** e, na
> busca com data, o card mostra o preço da data — ver "Preço ao cliente sincronizado".

- O card do roteiro passa a anunciar sempre **"A partir de R$ X"**, com o **menor preço que o cliente
  pode efetivamente pagar** no próximo ano, considerando todas as faixas de preço cadastradas pelo
  gestor e todos os modelos de cobrança ativos (Roteiro, Por Diária, Por Pessoa). Mesma lógica que o
  cliente já conhece de plataformas como Airbnb: o card mostra o piso e fica explícito que o valor
  depende da data.
- No card de reserva, enquanto o cliente não escolhe a data ele vê "a partir de" + o aviso de que o
  preço varia; ao escolher a data, o valor exibido passa a ser o **preço daquele dia** e o texto
  muda para "Preço para a data selecionada".
- **Correção de comportamento:** as faixas de preço por data (alta/baixa temporada, dia da semana,
  data específica) eram cadastradas no painel mas **não tinham efeito algum** — site e checkout
  sempre usavam o preço base. Agora valem na exibição, no checkout e no valor cobrado, então um
  roteiro com baixa temporada mais barata realmente vende mais barato naquele período.
- Os filtros de faixa de preço e a ordenação "Menor/Maior preço" da busca passam a usar esse mesmo
  preço mínimo, para não esconder um roteiro anunciado mais barato do que o preço base.
- Detalhes técnicos: SPEC §36.2–36.4.

---

### ✅ Capitão obrigatório como única opção no cadastro de embarcação (12/10/2026)

- No step "Informações" do cadastro/edição de embarcação (painel), o select **"Capitão"** passou a
  ter **apenas a opção "Com capitão obrigatório"** — as opções "Sem capitão (locatário pilota)" e
  "Capitão opcional" foram temporariamente removidas do select, tanto no cadastro novo quanto na
  edição. O valor padrão de embarcações novas também passou a ser `com_capitao`.
- Restrição apenas de UI (por enquanto): o campo `modalidade_capitao` e seus demais valores
  (`sem_capitao`, `opcional`) continuam existindo no banco; embarcações antigas com esses valores
  não são migradas automaticamente.
- Detalhes técnicos: SPEC §38.1.

---

### ✅ Fotos de embarcação e roteiro — envio confiável, erros claros e foto obrigatória (12/10/2026)

- **Pelo menos 1 foto é obrigatória** para salvar uma embarcação ou um roteiro (cadastro e edição).
  Continua o aviso de que o ideal são 5 ou mais — com 1 a 4 fotos o registro é salvo normalmente.
- **As fotos sobem antes de qualquer coisa ser salva.** Se alguma falhar, o cadastro **não é salvo**,
  o painel volta para a etapa Fotos e cada foto com problema mostra o motivo (ex.: sessão expirada,
  falha de conexão, arquivo corrompido, armazenamento indisponível). O usuário remove/troca a foto e
  salva de novo — as que já subiram não são enviadas outra vez. Antes, o cadastro era dado como
  "salvo com sucesso" mesmo com fotos perdidas.
- **Arquivos inválidos são barrados na hora de adicionar**, com o motivo de cada um: formato HEIC do
  iPhone (com instrução de como mudar), formato não suportado, arquivo vazio, acima de 20 MB ou
  imagem corrompida.
- **Fotos de até 20 MB sobem direto para o armazenamento (Cloudflare R2)**, sem passar pelo servidor
  da Vercel — que limita cada envio a 4,5 MB. A foto vai no tamanho original, com barra de progresso
  na miniatura, e o servidor confere depois que o arquivo gravado é mesmo uma imagem.
- O admin passa a conseguir enviar fotos ao editar cadastros de outros gestores, e fotos com o mesmo
  nome de arquivo não se sobrescrevem mais.
- Detalhes técnicos: SPEC §44.

---

### ✅ Modelo de cobrança "Por Pessoa" removido (12/10/2026)

- **Painel/admin:** o step **Preço** do roteiro passa a ter só **Roteiro (diária única)** e **Por
  Diária** — saíram o valor por pessoa, a capacidade mínima/máxima do modelo e a escolha
  Exclusivo/Compartilhado. A revisão e a pré-visualização também não mostram mais o Por Pessoa.
- **Site:** o card de reserva do roteiro mostra só as abas Roteiro e Por Diária; a confirmação da
  reserva não aceita mais o modelo (um link antigo com `modalidade=pessoa` cai no modelo Roteiro); o
  filtro **"Modelo de cobrança"** da busca perdeu a opção Por Pessoa.
- **Roteiros existentes:** quem tinha o Por Pessoa ativo (1 roteiro na base hoje — "Passeio ao Caixa
  D'aço…") tem o modelo desligado por migration, e o "a partir de" do card passa a usar o menor valor
  entre Roteiro e Por Diária (deixa de anunciar "/pessoa").
- **Disponibilidade:** sem vagas compartilhadas, toda reserva confirmada ocupa a data inteira do
  roteiro/embarcação (ou o intervalo, no Por Diária).
- **Histórico preservado:** reservas antigas Por Pessoa (nenhuma na base hoje) continuam exibidas com
  o rótulo "Por pessoa" no painel, pedidos e e-mails; as colunas ficam no banco.
- Detalhes técnicos: SPEC §43.

---

### ✅ Gestão de Embarcações (painel) — coluna Roteiros e atalho para criar roteiro (12/10/2026)

- A página passou a se chamar **"Gestão de Embarcações"**.
- Nova coluna **Roteiros** na lista: quantos roteiros estão vinculados a cada embarcação (passando o
  mouse aparecem os nomes); ordenável como as demais colunas.
- Nas ações, o ícone de "olho" (que não fazia nada) foi trocado por **"Criar roteiro com esta
  embarcação"**: abre o cadastro de novo roteiro já com a embarcação selecionada (e a capacidade
  herdada). Para embarcações inativas o atalho fica desabilitado, pois só embarcações ativas podem
  receber roteiros.
- No **administrator** (`/administrator/embarcacoes`) a lista também ganhou a coluna **Roteiros**,
  com a mesma contagem (sem ordenação por essa coluna).
- ✅ 19/10/2026 — a quantidade de roteiros ("N roteiro(s)") virou **link para a lista de roteiros do
  painel** (`/painel/roteiros`), na tabela e na versão celular. O ícone de criar roteiro ganhou um
  **tooltip evidente** (balão azul-marinho que aparece na hora, ao passar o mouse ou com o foco do
  teclado): "Crie um Roteiro a partir desta embarcação" — antes só havia a dica nativa do navegador,
  que demora e passava despercebida. O ícone desabilitado (embarcação inativa) usa o mesmo balão
  para explicar que é preciso reativar a embarcação.
- Detalhes técnicos: SPEC §42.

---

### ✅ Reserva de roteiro limitada a 3 meses à frente (12/10/2026)

> **Atualizado (17/10/2026):** a janela passou a ser **configurável por roteiro** (3, 6, 9 ou 12 meses;
> padrão 3) — ver "Preço e disponibilidade num calendário só".

- No detalhe do roteiro (site), o calendário de reserva mostra no máximo até **3 meses a partir de
  hoje** (ex.: hoje 12/10/2026 → até 12/01/2027). Datas depois disso aparecem desabilitadas, a
  navegação de meses para no limite e o calendário informa "Reservas abertas até dd/mm/aaaa".
- Se o cliente chega da busca com uma data além do limite, ela é descartada e ele escolhe outra.
- A regra também vale no servidor: uma data além do limite (ex.: URL editada) não chega à tela de
  confirmação nem cria a reserva.
- A busca (home e `/buscar`) não muda — o limite é só para reservar. No modelo Por Diária vale a data
  de check-in.
- Detalhes técnicos: SPEC §41.

---

### ✅ Bloqueio de vários dias de uma vez na disponibilidade do roteiro (12/10/2026)

> **Substituído (17/10/2026):** o calendário de disponibilidade separado saiu; fechar/abrir dias (um,
> vários, período ou o mês inteiro) agora é feito no calendário da etapa "Preço e disponibilidade".

- No step **Disponibilidade** do roteiro (painel e admin), o calendário de datas bloqueadas ganhou
  duas formas rápidas de marcar indisponibilidade, além do clique dia a dia:
  - **Modo "Período"**: o gestor clica no primeiro e no último dia (pode trocar de mês entre os
    cliques) e todo o intervalo é bloqueado de uma vez, com prévia ao passar o mouse. Começando num
    dia já bloqueado, o período é **liberado** — mesmo gesto para desfazer.
  - **"Bloquear \<mês\> inteiro"**: um clique bloqueia o mês exibido; quando o mês já está todo
    bloqueado o botão vira "Liberar \<mês\> inteiro".
- A lista de datas bloqueadas passa a mostrar **períodos** ("20/10 – 10/11/2026 · 22 dias") em vez de
  um chip por dia, com remoção do período inteiro e "Limpar todas".
- Ao lado do calendário, um **resumo para conferência** em texto, atualizado a cada clique:
  - **Período em que o roteiro estará disponível para reservas** — ex.: "Toda semana, sexta a
    domingo, a partir de hoje, sem data final — exceto nos períodos indisponíveis", com as próximas
    datas livres;
  - **Período em que o roteiro estará indisponível na plataforma** — dias da semana sem operação e
    cada período bloqueado (ex.: "31/10 a 30/11/2026 · 31 dias — 14 dias de operação bloqueados"),
    avisando quando um bloqueio não tem efeito porque o roteiro já não opera naqueles dias.
- Datas passadas nunca são afetadas. Nada muda para o cliente: as datas bloqueadas continuam
  indisponíveis no calendário de reserva do roteiro.
- Detalhes técnicos: SPEC §40.

---

### ✅ Embarcação sem preço e disponibilidade próprios (12/10/2026)

- **Motivo:** o preço e a disponibilidade só valem de fato no **roteiro** — é ele que o cliente
  reserva. Os da embarcação eram dados duplicados que o gestor precisava manter sem efeito real.
- **Cadastro/edição de embarcação (painel e admin):** saíram os steps **Preço** (preço base +
  regras de precificação dinâmica) e **Disponibilidade** (dias de operação + datas bloqueadas). O
  wizard passa a ter **5 etapas**: Informações → Detalhes → Localização → Fotos → Revisão. A
  Revisão não mostra mais preço/disponibilidade.
- **Página pública da embarcação:** acabou a **reserva direta de embarcação**. `/embarcacoes/[id]`
  redireciona para `/embarcacoes/[id]/roteiros` (embarcação em detalhe + carrossel dos roteiros
  ativos dela + "Converse com o dono"). Links antigos de confirmação (`/reservas/novo?embarcacao=…`)
  voltam para a busca. Toda reserva nova é de **roteiro**.
- **Busca, aba Embarcações:** o card não mostra preço (já não mostrava); os filtros **Faixa de
  preço** e **Data** e a ordenação **Menor/Maior preço** deixam de existir nessa aba (continuam na
  aba Roteiros). O ponto da embarcação no mapa mostra "Ver detalhes" no lugar do preço.
- **Home ("Mais bem avaliadas") e Favoritos:** o card de embarcação segue sem preço e passa a abrir
  direto `/embarcacoes/[id]/roteiros`.
- **Sem impacto:** preço, regras e disponibilidade do **roteiro**; reservas antigas do tipo
  embarcação (seguem exibidas e geridas normalmente no painel, em "Minhas reservas" e nos pedidos);
  bloqueio de datas por reserva confirmada (continua valendo pela embarcação, recurso compartilhado
  entre roteiros).
- **Banco:** nada foi apagado — `embarcacao.preco_base`, `embarcacao.disponibilidade_dias_semana`,
  `embarcacao_preco_regra`, `embarcacao_disponibilidade_bloqueio` e `get_preco_embarcacao` ficam no
  banco, sem uso pela aplicação. Só a RPC de busca de embarcações foi recriada sem os filtros de
  preço/data.
- Detalhes técnicos: SPEC §39.

---

### ✅ Pipeline de aprovação de publicações — embarcação, roteiro e anúncio de venda (13/10/2026)

**Objetivo:** só a equipe Boatzy (administrator) publica no site. O gestor cria o cadastro e o envia
para análise; pode tirar do ar quando quiser, mas para voltar sempre passa por nova análise.

**Status** (embarcação e roteiro): **Em análise · Retorno · Ativo · Inativo · Em manutenção**.
Anúncio de venda: **Em análise · Retorno · Ativo · Pausado · Vendido · Cancelado** (Pausado faz o
papel de Inativo; Vendido/Cancelado continuam terminais).

**Regras:**
- Todo cadastro novo nasce **Em análise** ao concluir o wizard (o campo Status saiu do formulário;
  o botão final virou "Enviar para análise").
- **Em análise** só sai pelo administrator: **Aprovar** (→ Ativo, publica) ou **Devolver** (→ Retorno,
  observação obrigatória). Só o admin coloca um registro no ar.
- **Retorno:** o gestor vê a observação no topo da tela de edição (e recebe e-mail), ajusta e usa
  "Reenviar para análise" (com mensagem opcional para a equipe).
- O gestor pode **Inativar** ou colocar **Em manutenção** (anúncio: **Pausar**) — o registro sai do site.
  Para voltar: "Solicitar reativação" → Em análise (nunca direto para Ativo).
- **Edição de registro Ativo:** mudar campo sensível devolve para análise (sai do site até a
  aprovação), com confirmação antes de salvar. Sensíveis — embarcação: nome, descrição, tipo, capitão,
  capacidade, comprimento, quartos, banheiros, tripulação, localização e fotos; roteiro: nome, descrição,
  origem, destino, paradas, duração, embarcação vinculada e fotos; anúncio: fabricante, anos e descrição.
  Preços, regras de preço, disponibilidade, bloqueios, horários, comodidades/acessórios/equipamentos e
  catálogo salvam direto. Edição feita pelo admin já nasce aprovada.
- **Aviso permanente ao dono:** nas telas de edição (embarcação, roteiro, anúncio), registro Ativo exibe uma
  faixa de atenção listando os campos sensíveis e avisando que alterá-los tira o registro do site até nova
  aprovação (e quais campos salvam direto). Para admin a faixa é neutra: informa que a edição já nasce aprovada.
- **Moderação:** o admin pode **retirar do ar** qualquer registro (→ Inativo; anúncio → Pausado) com
  observação obrigatória; o gestor é avisado por e-mail e pode solicitar reativação.
- **Embarcação × roteiro:** o roteiro só aparece no site se ele **e** a embarcação estiverem Ativos.
  Tirar a embarcação do ar esconde os roteiros sem mudar o status deles (voltam juntos quando a
  embarcação é reaprovada). Roteiro já pode ser criado para embarcação Em análise/Retorno/Em manutenção
  (só não para Inativa). Anúncio só aparece com a embarcação Ativa.
- Ao tirar do ar, o gestor é avisado das **reservas futuras em aberto** (continuam valendo; só novas
  reservas ficam bloqueadas).

**Timeline (histórico de status):** gestor e admin veem todo o log — data/hora (Brasília), o que
aconteceu, status resultante, quem fez (para o gestor, ações do admin aparecem como "Equipe Boatzy"),
observação e campos alterados. **Duas observações** em cada decisão do admin: a **observação ao gestor**
(visível na timeline e no e-mail) e a **observação interna** (só o admin vê).

**Telas:**
- Painel do gestor: badge de status + "Alterar" nas listagens (embarcações, roteiros, vendas); faixa de
  status com ações e observação da equipe no topo das telas de edição; timeline no fim; alerta no
  dashboard para cadastros devolvidos e em análise.
- Administrator: abas por status com contador em Embarcações, Roteiros e no novo **Anúncios de venda**
  (`/administrator/vendas`); a lista abre na fila "Em análise" (mais antigos primeiro); contador de
  pendências no menu e card "Fila de análise" no dashboard; **tela de revisão** por registro
  (`/administrator/{embarcacoes|roteiros|vendas}/[id]`) com dados, fotos, campos alterados desde a última
  aprovação (destacados), decisão (aprovar / devolver / retirar do ar) e timeline completa.
- E-mail ao gestor em aprovação, devolução e retirada do ar.

**Controle adicional registrado:** data de envio para análise (fila e SLA), nº da análise (revisões),
última aprovação e quem aprovou, data da primeira publicação e o "retrato" dos campos sensíveis na
última aprovação (base do "o que mudou").

**Registros existentes:** mantiveram o status (Ativo continua Ativo, marcado como já aprovado) e
ganharam o evento inicial "Registro anterior à aprovação de publicações" na timeline.

**Segurança (feita junto):** status só muda pela função do banco (UPDATE direto é bloqueado, inclusive
via chave pública); embarcação nunca aprovada deixou de ser legível pela chave pública; corrigidas as
policies `service_role_all` abertas a qualquer papel (16 tabelas, incluindo `user_roles`) e a falta de
verificação de posse em regras de preço, catálogo e paradas do roteiro.

**Fora de escopo / próximos passos:** previsão de retorno da manutenção; SLA/alerta de fila parada;
notificação ao admin por e-mail a cada envio; paginação/busca na lista de anúncios do admin (hoje
mostra os 100 primeiros por aba).

### ✅ Preço ao cliente sincronizado — card = detalhe = checkout (19/10/2026)

**Problema:** o mesmo roteiro aparecia com dois preços. Ex.: Ilha do Francês — "a partir de
R$ 8.000/dia" no card (página da embarcação, busca, home, favoritos, mapa) e "a partir de
R$ 9.200/dia" no detalhe do roteiro. Os dois vinham da mesma configuração do gestor; o card mostrava
o preço **sem** a taxa de serviço (15% desse gestor) e o detalhe e o checkout, **com** a taxa — o
card anunciava menos do que seria cobrado.

**Regra (vale para todo o site):** o preço que o cliente vê é sempre o **"Cliente paga"** do painel
— o preço que o gestor configurou no calendário + a taxa de serviço dele —, o mesmo valor cobrado
no checkout.
- **Sem data escolhida:** o card mostra **"a partir de"** = o menor valor que o cliente consegue
  reservar de fato (só dias abertos, dentro da janela, sem barco fechado e **sem dias já
  reservados**), entre os modelos de cobrança ativos. O detalhe do roteiro abre mostrando o mesmo
  valor (inclusive na aba Por Diária, se foi ela que gerou o "a partir de").
- **Com data (busca com data ± flexibilidade):** o card troca "a partir de" por **"em dd/mm"** e
  mostra o valor daquela data; com flexibilidade, o menor valor entre os dias do intervalo, informando
  o dia. Clicar no card abre o detalhe **já nesse dia**, com o mesmo valor.
- **No detalhe:** escolher outra data no card de reserva ou no calendário atualiza o valor na hora
  (já funcionava).
- **Busca:** o filtro de faixa de preço e a ordenação "Menor/Maior preço" usam esse mesmo valor
  (com data, o da data). O balão do mapa mostra o mesmo texto do card.
- **Página da embarcação:** quando o cliente chega pela busca com data, os cards dos roteiros mostram
  o preço da data (os que não têm dia livre no intervalo ficam no fim, com o "a partir de"), e os
  links levam os filtros ao detalhe.
- **Painel:** o card "Como o cliente verá" da etapa Revisão mostra o mesmo valor do site (com regras
  de preço, dias fechados e taxa).
- Se a taxa do gestor mudar ou vencer, os preços do site se ajustam na hora.

**Implantação:** aplicar a migration `20261019_preco_cliente_sincronizado.sql` no Supabase **antes**
do deploy do front (ela é compatível com a versão atual). Detalhes técnicos: `SPEC.md` §49.

### ✅ Taxa de serviço invisível ao cliente (19/10/2026)

O cliente nunca vê a taxa de serviço: todo valor exibido no site já é o total com ela embutida. A
taxa continua sendo cobrada e repassada como antes — muda só a apresentação. O gestor continua vendo
"Você recebe × Cliente paga" no painel.

- **Detalhe do roteiro (card de reserva):** resumo "Passeio" (ou "Diária × N") + "Adicionais" →
  "Total", sem a linha "Taxa de serviço"; textos "já com a taxa de serviço" removidos do cabeçalho,
  do calendário "Disponibilidade e preços" e da nota do total. Os adicionais (accordion) mostram o
  preço com a taxa.
- **Confirmação da reserva (`/reservas/novo`):** mesmo resumo (passeio, adicionais, desconto do
  cupom, total estimado), adicionais selecionados com a taxa embutida; aviso de cupom limitado e erro
  de cupom sem citar a taxa.
- **Pagamento (`/reservas/[id]/pagar`):** "Passeio e adicionais" já com a taxa + desconto + total.
- **Minhas reservas:** adicionais exibidos com a taxa embutida (o total já era com a taxa).
- **Central de ajuda (FAQ):** respostas sobre cupom e pagamento sem mencionar a taxa ("os valores
  exibidos no site já são o total que você paga").
- O e-mail de nova solicitação vai para o **gestor** e continua com o detalhamento da taxa.
- Detalhes técnicos: `SPEC.md` §50.

### ✅ Detalhe do roteiro sem a seção "Disponibilidade e preços" (19/10/2026)

- A seção com o calendário aberto no meio da página do roteiro foi removida: a mesma informação
  (preço de cada dia, dias indisponíveis, menor preço do mês, "Reservas abertas até…") já aparece no
  calendário do campo **Data** do card de reserva. Depois das características do roteiro vem direto
  "Sobre a Embarcação".
- O resto do comportamento não muda: a data vinda da busca continua pré-selecionada e escolher a data
  no card atualiza o valor. Detalhes técnicos: `SPEC.md` §51.

### ✅ Card de reserva do roteiro — calendário sem rodapé e coluna que acompanha o scroll (19/10/2026)

- **Calendário do campo Data:** saiu o rodapé "Data exata · ±1 dia · ±2 dias · ±3 dias · ±7 dias ·
  Limpar data" — não era funcional, porque escolher um dia já fecha o calendário. A flexibilidade
  escolhida na busca continua valendo (aparece no campo como "· ±N dias" e vai para a solicitação).
- **Coluna de reserva em telas baixas:** antes a coluna ficava presa no topo e, quando era mais alta
  que a tela, o fim do card (botão "Solicitar Reserva") ficava cortado até o fim da página. Agora:
  se o card cabe na tela, fica preso no topo como antes; se não cabe, a coluna rola junto com a
  página até o fim do card aparecer (com "Solicitar Reserva" e os selos) e só então fica fixa. Para
  ver o topo do card de novo, basta rolar para cima. Ajusta-se sozinha quando o card muda de altura
  (aba Roteiro/Por Diária, adicionais abertos, mensagem de erro) ou a janela muda de tamanho.
- **Ponto de travamento abaixo do "Converse com o dono" (25/10/2026):** a coluna passou a rolar junto
  com a página até o bloco **"Ficou com dúvida? Fale com o dono da embarcação"** aparecer inteiro, e
  só então fica fixa (antes travava no fim do card de reserva e o contato com o dono — uma das
  principais ações antes de reservar — ficava escondido). Para o próprio dono, que não vê o contato,
  continua travando no fim do card.
- Detalhes técnicos: `SPEC.md` §53.

### ✅ Home — vitrine de passeios no lugar da busca completa (03/11/2026) — em teste

**Problema (teste com usuários reais):** quem chega à home tenta buscar qualquer destino (cidade, praia,
passeio). No lançamento há poucos passeios (5, todos saindo de Florianópolis) e a busca só devolve o que
está no banco — quase toda busca terminava em "nenhum resultado", e a oferta real ficava escondida atrás
de um formulário.

**Decisão:** inverter o fluxo — **mostrar primeiro, filtrar depois**. O hero passa a ser uma vitrine com
**todos os passeios ativos**, e a busca vira um campo **discreto** que só filtra a lista na própria página.
Busca sem resultado **nunca esvazia a tela**: mostra "Ainda não navegamos por “X”" e mantém todos os
passeios à vista. Só a área do hero mudou; as demais seções da home seguem iguais por enquanto.

- **Duas opções em teste**, escolhidas pela URL (sem deploy):
  - `/?hero=mar` (**opção A, padrão**): vídeo de fundo atrás de tudo; cards imersivos (foto inteira,
    texto sobre degradê marinho) em carrossel.
  - `/?hero=areia` (**opção B**): faixa curta de vídeo com o título; abaixo, sobre o fundo areia, os mesmos
    cards da busca (`RoteiroCard`, com favorito) "emergindo" da faixa.
  - `/?hero=busca`: a **busca completa anterior** (destino + data + pessoas), **guardada** para quando
    houver mais passeios — volta a ser o padrão trocando `HERO_PADRAO` em `src/app/page.tsx`.
- Linha de contexto: "5 passeios disponíveis · Saídas de Florianópolis, SC" (expectativa honesta sobre a
  cobertura); ao filtrar, "2 passeios para “campeche”".
- Busca discreta: pílula pequena que alarga ao focar; procura em nome, descrição, cidade/UF e tipo de
  embarcação, sem diferenciar acento e maiúscula.
- **Demanda reprimida:** cada termo buscado (≥ 3 letras) vai ao GA4 (`busca_vitrine_home`, com número
  de resultados) — mostra que destinos o público pede antes de existirem passeios lá.
- Animações leves: título surge em cascata (sobe 14 px, sai de um leve desfoque); os cards têm entrada própria, rápida e em camadas (card sobe, foto "assenta" de um zoom leve, um brilho atravessa uma vez, texto chega por último); respeita
  "reduzir movimento" do sistema. Mobile first: carrossel com rolagem por toque e o próximo card à mostra;
  setas só no desktop.
- **"Novos Roteiros" retirada da home** (repetia os passeios da vitrine): com a vitrine ativa, a seção
  logo abaixo do hero passa a ser **"Novas Embarcações"**. Com `?hero=busca` (busca completa), "Novos
  Roteiros" volta a aparecer, já que nesse modo a home não mostra outra lista de passeios.
  Detalhes técnicos: `SPEC.md` §102.
- **CTA ao proprietário em "Novas Embarcações"** — "Deseja disponibilizar sua embarcação aqui?" →
  `/painel/login`. Celular: faixa marinho de ponta a ponta logo abaixo de "Ver Todas as Embarcações",
  com âncora e seta em amarelo. Desktop: botão amarelo (cor de destaque) centralizado sob a grade, com
  âncora num círculo marinho; ao passar o mouse, sobe de leve e a seta avança.
- **Hero mais enxuto (04/11/2026):** saíram o título "O horizonte é seu." e o subtítulo "Escolha seu
  passeio e reserve em poucos minutos…" — os próprios passeios são a mensagem. "Passeios de barco com
  reserva 100% online" ganhou mais destaque (maior, vira o título principal da página) e "5 passeios
  disponíveis" ficou bem maior, mantendo "Saídas de Florianópolis, SC" ao lado. **Cards maiores:** 3 por
  linha no computador (antes 4), mais altos, e ocupando quase toda a largura no celular.

---

### ✅ Campo Destino funcionando — home e busca (19/10/2026)

**Problema:** o campo "Destino" (home e filtros da busca) não sugeria nenhuma cidade — a consulta das
sugestões era bloqueada pelas permissões do banco e voltava vazia. O "Próximo de mim" trocava a
posição do cliente pela cidade com roteiro mais próxima (podendo estar a centenas de km) e, sem
permissão de localização, não fazia nada.

- **Destino:** ao digitar (a partir de 2 letras, com ou sem acento — "florianopolis" acha
  "Florianópolis"), aparecem as cidades do país; as que têm passeios no Boatzy vêm primeiro, com a
  indicação "Com passeios no Boatzy". Enter escolhe a primeira sugestão.
- **O que a busca considera:** no **roteiro**, o **ponto de saída**; na **embarcação**, a
  **localização da embarcação** — na cidade escolhida ou num raio de 50 km dela. Roteiro/embarcação
  sem o ponto marcado no mapa usa o centro da sua cidade (antes ficava fora de toda busca por raio,
  inclusive do "Próximo de mim").
- **Próximo de mim:** usa a localização real do cliente (raio de 50 km). Na primeira vez o navegador
  pede a autorização; se o cliente negar (ou já tiver bloqueado), aparece a orientação para liberar o
  acesso no navegador.
- **Sem resultado na localidade:** quando não há nada no destino escolhido, a busca mostra
  **"O Boatzy ainda não possui um Roteiro nesta localidade"** (ou **"…uma Embarcação…"** na aba
  Embarcações), com o botão para ver todos. Se há ofertas na cidade mas os outros filtros (data,
  preço…) zeraram o resultado, continua a mensagem de ajustar os filtros.
- **Implantação:** aplicar a migration `20261020_busca_destino_centro_municipio.sql` (o resto já
  funciona sem ela). Detalhes técnicos: `SPEC.md` §54.

### ✅ Header do site — logo horizontal no desktop (20/10/2026)

- No computador (a partir de 1024 px) o header mostra o **logo horizontal** ("Boatzy" por extenso,
  `logo-horizontal-header-site.svg`), ocupando melhor o espaço na horizontal; no celular e em
  tablets continua o **logo vertical**. A altura do header não muda (o hero continua no mesmo lugar).
  Detalhes: `SPEC.md` §61.
- **Menu do header redesenhado:** Roteiros, Embarcações e Vendas ficam numa **cápsula** clara com
  borda fina, cada um com ícone (os mesmos do seletor de busca do hero: pino de local, navio, etiqueta) e **divisórias** finas entre eles. Ao passar
  o mouse, o item vira um botão branco elevado com o texto azul da marca; a **página atual** fica
  marcada do mesmo jeito (Roteiros em /buscar e no detalhe do roteiro; Embarcações em
  /buscar?tipo=embarcacao e nas páginas da embarcação; Vendas em /vendas). No tablet (768–1023 px) a
  cápsula mostra só os ícones (o nome aparece ao passar o mouse), para caber ao lado do logo e dos
  botões.
- **Botão "Minhas embarcações" / "Anuncie sua embarcação":** virou uma pílula **azul-marinho cheia**
  (contraponto ao menu claro, mesma altura da cápsula), com o ícone num círculo translúcido (âncora
  para quem já é gestor; megafone para quem ainda vai anunciar). No hover o fundo clareia para o azul
  da marca, ganha um brilho suave e aparece uma setinha ↗ — sem deslocar nada no header. No menu do
  celular o botão segue o mesmo estilo.

### ✅ Home — vídeos do hero (20/10/2026)

- O fundo do hero sorteia um vídeo a cada visita entre `hero02`, `hero03` e `hero04`
  (`public/videos/`); o `hero01.mp4` saiu do sorteio. Detalhes: `SPEC.md` §60.
- **Altura do hero e "Ver mais":** no computador o hero passou a ocupar a altura da tela menos uma
  faixa (entre 540 e 640 px), deixando sempre o começo do conteúdo seguinte à mostra — numa tela de
  ~730 px aparecem os ícones da faixa de vantagens, antes escondidos. No rodapé do hero, um botão
  discreto **"VER MAIS"** com uma seta que flutua suavemente leva, rolando a página, até **"Roteiros
  Mais Bem Avaliados"** (ou à seção seguinte, se ainda não houver roteiro avaliado). No celular o hero
  mantém 600 px e o botão não aparece (a busca empilhada ocupa o espaço e rolar é natural).
- **Hero 30% menor (24/10/2026):** no computador, 70% da altura anterior (entre 378 e 448 px); título
  e espaçamentos um pouco menores para tudo caber e o "Ver mais" não encostar na busca. No celular a
  altura acompanha o conteúdo (mínimo 420 px; ~530 px com a busca empilhada, antes 600 px) — uma altura
  fixa 30% menor cortaria o título sob o header. Detalhes: `SPEC.md` §60.
- **Faixa de vantagens removida (24/10/2026):** os 4 selos sob o hero (Transparência no preço,
  Pagamento protegido, Cancelamento sem dor de cabeça, Calendário ao vivo) saíram da home para os
  roteiros aparecerem logo abaixo do hero, sem rolagem. Os mesmos pontos continuam na seção "Por que
  reservar com o Boatzy", mais abaixo.
- **Hero explica o produto (24/10/2026):** inspirado na análise do concorrente boatz.com.br, o texto
  do hero passou a dizer o que o site faz, mantendo o título da marca:
  - linha de cima: **"PASSEIOS DE BARCO COM RESERVA 100% ONLINE"** (era "Bem-vindo ao Boatzy");
  - título: "O horizonte é seu." (mantido);
  - subtítulo: **"Do roteiro ao embarque — faça tudo pelo site, com pagamento seguro, em poucos
    minutos."** (era "Explore embarcações pelo Brasil…");
  - sob a busca, os 3 passos numa linha discreta: **Busque o destino › Escolha o roteiro › Reserve e
    pague online** (no celular, sem as setas, em até 2 linhas). Substituiu o botão "Ver mais".
  - O balão "Comece sua experiência por aqui" foi mantido (por decisão de produto); enquanto aparece
    (15 s), cobre o primeiro passo no computador.
  - Altura **+10%**: no computador entre 416 e 493 px; no celular mínimo 462 px (na prática ~584 px
    com a busca empilhada e os passos).
  - Fora do escopo (não aprovado agora): link "Como funciona" no menu.
- **Seções mais próximas (24/10/2026):** menos espaço entre o hero e "Roteiros Mais Bem Avaliados"
  (metade) e entre essa seção e "Embarcações Mais Bem Avaliadas" (metade).
- **Balão no campo Destino (teste):** ao abrir a home, um balão preto translúcido (vidro fosco) com seta e um ícone de bússola — **"Comece sua experiência por aqui"** — aparece sob o campo Destino (~0,7 s depois de
  carregar) e some sozinho em 15 s, ou na hora se a pessoa clicar em qualquer campo da busca. Aparece a
  cada carregamento da home. No celular fica sobre o campo Data enquanto visível, sem bloquear o clique.

### ✅ Confirmação da reserva — bloco do roteiro com fotos e descrição (20/10/2026)

- O bloco "Roteiro" de `/reservas/novo` (antes só nome e cidade) virou um card de apresentação: **foto
  de capa** (a principal do roteiro) com degradê azul-marinho e o nome/cidade sobrepostos, até **4
  miniaturas** das demais fotos (com "+N" quando há mais) e a **descrição** do roteiro. Sem fotos, mostra
  um fundo neutro; sem descrição, não mostra o texto. A **previsão do tempo** vem logo abaixo desse card, antes de Data/Pessoas.
  - ✅ 20/10/2026 — **carrossel e tela cheia:** as miniaturas viraram um carrossel com **todas** as fotos
    (antes só 4 + "+N", sem como ver o resto): arrastar no celular, setas no computador (somem nas
    pontas), uma fatia da próxima foto à mostra. Clicar na capa ou em qualquer miniatura abre a foto em
    **tela cheia** — fundo escuro, contador "3 de 7 fotos", setas, ← → e Esc, tira de miniaturas — o
    mesmo visualizador da galeria do detalhe do roteiro. A capa ganhou o selo "7 fotos".
  - ✅ 20/10/2026 — logo abaixo do card do roteiro, o botão **"Converse com o dono da embarcação deste
    Roteiro"** (mesmo visual do "Converse com o dono" do detalhe) abre o chat com o dono **numa nova
    aba**, para o cliente não perder a confirmação. Oculto quando quem está reservando é o próprio dono. Detalhes: `SPEC.md` §59.
    *Substituído em 25/10/2026 pela conversa em modal — ver "Confirmação da reserva — conversa com o dono em
    modal, com assuntos sugeridos".*

### ✅ Aceite dos termos — dica do que digitar na confirmação de identidade (20/10/2026)

- Ao aceitar os termos da reserva, o campo de confirmação agora mostra **como começa o dado esperado**,
  para quem entrou por login social e não sabe como o cadastro ficou: CPF → "Começa com os dígitos
  **829...** — complete por inteiro, com ou sem máscara" (CNPJ: 4 dígitos); nome → "Começa com **Renan...**"
  (as 5 primeiras letras do nome cadastrado). Nunca revela o valor completo. Detalhes: `SPEC.md` §58.
- **Atualizado em 25/10/2026:** a dica passou a mostrar o **valor completo** a digitar, como está no
  cadastro — "Para confirmar que é você, digite: **829.123.456-78**" (CNPJ formatado igual) ou, no nome,
  "digite como está no cadastro: **Renan Guzman**". Objetivo: o usuário saber exatamente o que digitar.
  O dado é do próprio usuário e só vai para ele (sessão logada); a conferência no servidor não mudou.

### ✅ Card de reserva — convite aos opcionais mais visível (20/10/2026)

- O bloco "Deixe seu passeio inesquecível!" (antes borda tracejada, ícone claro, fácil de ignorar) agora
  é um card com borda e fundo em degradê ciano da marca, **ícone cheio azul→ciano** com um pontinho
  pulsante (animação desligada para quem pede menos movimento), subtítulo concreto — "3 opcionais para
  turbinar a experiência · a partir de R$ 92" — e um **link explícito "Clique para ver os opcionais ⌄"**. Com itens
  marcados vira "Seu passeio está ficando inesquecível" + "N selecionados · R$ X" + "Editar opcionais",
  num tom azul calmo (sem o pulso). Detalhes: `SPEC.md` §57.

### ✅ Detalhe do roteiro — botão "Ver N fotos" da embarcação (20/10/2026)

- Em "Sobre a Embarcação", o link discreto (nome sublinhado + câmera cinza) virou uma **pílula azul da
  marca com ícone de câmera e o texto "Ver fotos desta embarcação (7 fotos)"** ao lado do nome; no hover preenche de azul com
  sombra suave. Abre o mesmo modal de fotos. Sem fotos, não aparece. O ícone de âncora ao lado do nome virou a **foto principal da embarcação** em miniatura (40×40, cantos arredondados); sem foto, mantém a âncora. Detalhes: `SPEC.md` §56.

### ✅ Detalhe do roteiro — "Retorno Aproximado" (20/10/2026)

- Na linha de informações do roteiro, quando o gestor preencheu **Duração** e **Saída**, aparece ao
  lado da Saída o campo **"Retorno Aproximado"** = horário de saída + duração (ex.: saída 10:00 + 8
  horas → 18:00). A conta é num relógio de 24 h: se passar da meia-noite, mostra o horário certo da
  madrugada e indica o dia — "04:00 (dia seguinte)" ou, em passeios de vários dias, "10:00 (+2
  dias)". Durações quebradas contam os minutos (09:30 + 2,5 h → 12:00). Sem Duração ou sem Saída, o
  campo não aparece.
- A linha foi reorganizada em 3 colunas no computador (Duração · Saída · Retorno Aproximado /
  Capacidade · Local de partida · Embarcação); no celular continua em 2. A pré-visualização do painel mostra o
  mesmo campo. Detalhes técnicos: `SPEC.md` §55. *(Capacidade e Embarcação saíram da linha em
  24/10/2026 — ver abaixo.)*

### ✅ Modal de aceite dos termos — mais limpa e com passos claros (25/10/2026)

- **Cabeçalho claro** (sem a faixa marinho): "Documento para aceite", título em destaque e versão,
  vigência e código de verificação em pílulas discretas; barra de progresso da leitura logo abaixo.
- **Rodapé "Para concluir o aceite"** com **passos numerados** que viram ✓ quando concluídos:
  ① ler o documento até o final (com a porcentagem lida e atalho para rolar); ② **declarar que leu e
  concorda** (o cartão inteiro é clicável); ③ **confirmar a identidade** — cartão em destaque com o título
  em negrito "Digite seu CPF completo" (ou CNPJ/nome, conforme o cadastro), "Para confirmar que é você,
  digite: **829.123.456-78**" (dado completo do cadastro em destaque — até 25/10/2026 mostrava só o
  início, "829.•••.•••-••"), campo maior
  com ✓ quando o número está completo e borda vermelha se não conferir.
- **O botão diz o que falta:** "Leia até o fim" → "Marque a declaração" → "Digite seu CPF" → "Li e aceito".
- **Celular:** enquanto a pessoa lê, só o passo 1 aparece (com "Depois: declarar que concorda e confirmar
  seu CPF"), para sobrar espaço ao texto; ao terminar a leitura surgem os passos 2 e 3. No computador os
  três ficam visíveis, com 2 e 3 travados até o fim da leitura. Regras de aceite e evidências
  registradas não mudaram. Detalhes técnicos: `SPEC.md` §86.

### ✅ Confirmação da reserva — adicionar ou retirar opcionais (25/10/2026)

- Na tela **Confirmar solicitação de reserva** (`/reservas/novo`), a lista fixa "Adicionais
  selecionados" virou **"Opcionais do passeio"**: mostra **todos** os opcionais do roteiro, com os
  escolhidos no roteiro já marcados, e cada um tem o botão **"+ Adicionar"** / **"✓ Adicionado"** (no
  computador, ao passar o mouse, vira "Retirar"). Contador "N de M adicionados".
- O resumo de valores (linha "Adicionais" e **Total estimado**) atualiza na hora. O endereço da página
  acompanha a seleção, então recarregar não perde as escolhas.
- **Cupom:** se já houver um cupom aplicado e o cliente mudar os opcionais, o cupom é **revalidado
  automaticamente** com o novo total (o desconto sai da comissão, que depende do total); se deixar de
  valer, é removido com o aviso "O cupom X foi removido: …".
- O servidor continua recalculando opcionais, valores e cupom a partir dos ids ao enviar a solicitação
  (o navegador só escolhe quais). Detalhes técnicos: `SPEC.md` §85.
- **Travados após o envio (25/10/2026):** ao clicar em **"Confirmar solicitação"**, a lista de opcionais
  trava — não dá mais para adicionar nem retirar. Os botões viram selos cinza **"✓ Incluído"** /
  **"Não incluído"** (os não incluídos ficam esmaecidos) e o apoio muda para "Solicitação enviada com
  estes opcionais — não é mais possível alterar." Se o envio falhar (ex.: cupom deixou de valer, termo
  desatualizado), a lista volta a ficar editável para corrigir e tentar de novo.

### ✅ Barra fixa de reserva (celular) soma os opcionais (25/10/2026)

- Correção: ao adicionar opcionais, o valor da barra fixa do rodapé (celular) não mudava — mostrava só
  o preço do passeio. Agora ela mostra sempre o que o cliente vai pagar: com data escolhida, o mesmo
  **Total** do card de reserva (passeio + opcionais); sem data, o "a partir de" somado aos opcionais
  já adicionados. Com opcionais, a unidade vira "com opcionais"; o número faz uma animação curta ao
  mudar, para o cliente perceber a atualização. Detalhes técnicos: `SPEC.md` §84.

### ✅ Calendário de reserva — separação entre os meses (25/10/2026)

- No calendário do card de reserva (detalhe do roteiro), os dois meses lado a lado ganharam um **filete
  vertical** entre eles e o nome de cada mês passou a ficar numa **faixa** suave; a faixa do mês em que
  está a **data escolhida** fica em destaque (marinho, texto branco), deixando claro em qual mês se
  marcou. No celular segue um mês por vez. Detalhes técnicos: `SPEC.md` §83.

### ✅ Regras a bordo da embarcação (25/10/2026)

- **Painel (cadastro e edição da embarcação), step Detalhes:** nova seção **"Regras a bordo"**, entre
  "Especificações técnicas" e "Equipamentos de Segurança". O dono escreve as regras que os passageiros
  devem respeitar (ex.: "Proibido fumar a bordo", "Não é permitido levar animais") num campo de
  **tags**: cada regra vira uma etiqueta ao pressionar **Enter** ou digitar **ponto e vírgula (;)**;
  colar um texto com ";" ou várias linhas cria várias de uma vez; o × remove; Backspace com o campo
  vazio apaga a última; sair do campo guarda o que estava digitado. Até **20 regras** de até **120
  caracteres**; repetidas são ignoradas. Cada dono define as suas (por embarcação). Vale também para a
  edição feita pelo admin.
- **No site:** as regras aparecem **sempre visíveis**, logo abaixo de "O que esta embarcação possui",
  no **detalhe do roteiro** (dentro de "Sobre a Embarcação") e na **página da embarcação**: bloco
  "Regras a bordo" em card **neutro** (borda e divisórias cinza-claro, texto cinza-escuro), com o
  título em fundo cinza um pouco mais escuro com o escudo no **amarelo da paleta**, e o **vermelho só
  no ícone de proibido de cada regra** — sinaliza a regra de forma sutil, sem deixar o bloco com cara
  de erro. Sem regras, o bloco não aparece. Também na pré-visualização do painel.
- **Aprovação:** regras são texto livre e público, então contam como **alteração sensível** (como a
  descrição): incluir ou alterar regras de uma embarcação aprovada a devolve para análise do admin, com
  o aviso de confirmação antes de salvar; na revisão, o admin vê a linha "Regras a bordo" destacada
  quando mudou. Remover **todas** as regras não reenvia para análise (só tira conteúdo do site).
- Migration `supabase/migrations/20261025_embarcacao_regras.sql` **aplicada** no Supabase (25/10/2026).
  Detalhes técnicos: `SPEC.md` §82.

### ✅ "O que esta embarcação possui" — novo título e mesmo bloco na página da embarcação (25/10/2026)

- O bloco recolhível passou a se chamar **"O que esta embarcação possui (clique para expandir):"**;
  aberto, a dica muda para "(clique para recolher)". (Grafia "possui", sem acento — presente do verbo.)
- A **página da embarcação** (`/embarcacoes/[id]`) trocou as três seções abertas (Equipamentos de
  Segurança, Acessórios da Embarcação, Comodidades a bordo, em cartões grandes) pelo **mesmo bloco** do
  detalhe do roteiro: fechado com o resumo das quantidades e, aberto, placas por categoria com ícone por
  item. Fica depois de "Roteiros desta embarcação". Aberto ocupa ~592px no computador e ~847px no
  celular. Detalhes técnicos: `SPEC.md` §81.

### ✅ Detalhe do roteiro — "Equipamentos e Acessórios" mais compacto e com ícones (25/10/2026)

- O conteúdo aberto do bloco "Equipamentos e Acessórios da embarcação" foi redesenhado (inspirado no
  "O que está incluído" de um concorrente): cada categoria — Equipamentos de Segurança, Acessórios da
  Embarcação, Comodidades a bordo — vira uma **placa suave** com um ponto de cor (marinho, turquesa e
  amarelo), o título e a contagem; os itens ficam em **grade de 3 colunas no computador e 2 no
  celular**, cada um com um **ícone próprio** (colete/boia, âncora, extintor, GPS, rádio, kit de
  primeiros socorros, cooler, snorkel, ar-condicionado, micro-ondas, toldo…). Itens cujo nome não
  corresponde a nenhum ícone conhecido aparecem com um check.
- Ocupa bem menos espaço aberto: **925 → 610px no computador (−34%)** e **1.557 → 901px no celular
  (−42%)**. O cabeçalho fechado, o resumo e a animação de abrir não mudaram.
- Junto: no celular, o card "Sobre a Embarcação" ficou com margem interna um pouco menor, para sobrar
  largura aos itens. Detalhes técnicos: `SPEC.md` §80.

### ✅ Detalhe do roteiro — ajustes nos opcionais e no card de reserva (24/10/2026)

- **"Turbine seu passeio" vem antes de "Sobre a Embarcação"** (logo depois das informações do passeio).
- **Animação de atenção corrigida e reforçada:** ela não aparecia porque o servidor de desenvolvimento
  estava entregando uma versão antiga do CSS (cache do Turbopack — não era defeito do código). Agora,
  quando o bloco de opcionais fica à vista por meio segundo, ele sobe de leve, uma faixa de brilho
  atravessa o bloco, o contorno pulsa em turquesa 3 vezes e o "+" do primeiro item pulsa. No card de
  reserva a animação roda de novo quando o cliente escolhe a data. Para quem pediu menos animação no
  aparelho, só o contorno pulsa (sem movimento).
- **Opcionais no card exigem a data:** sem data escolhida, os opcionais do card ficam esmaecidos com a
  dica "escolha a data primeiro"; tocar em um deles não o inclui — mostra "Escolha a data do passeio
  para incluir opcionais." e abre o calendário. Com a data, entram normalmente e somam no subtotal.
  (Remover continua livre; a seção "Turbine seu passeio" do conteúdo segue sem essa trava.)
- **Seletor de pessoas (e de data) fecha ao tocar fora:** antes o de pessoas só fechava tocando de
  novo no campo; agora fecha ao tocar em qualquer lugar fora do campo e da janelinha de seleção,
  inclusive em outras partes do card. Detalhes técnicos: `SPEC.md` §79.

### ✅ Detalhe do roteiro — opcionais sempre à vista ("Turbine seu passeio") (24/10/2026)

Problema: com opcionais cadastrados, os clientes não percebiam que dava para abrir o bloco "Deixe seu
passeio inesquecível!" do card de reserva. Análise: o bloco tinha cara de anúncio (o olho pula
banners), escondia o conteúdo (só "4 opcionais · a partir de R$ 92", sem dizer o quê), não parecia
clicável e aparecia quando o cliente já ia para o botão de reservar; a bolinha piscando contínua
virava ruído. Decisão (opções escolhidas pelo produto):

- **Seção "Turbine seu passeio" no conteúdo**, logo abaixo de "Sobre a Embarcação": cada opcional
  numa linha com ícone (produto/serviço), nome, tipo, preço (já com a taxa) e botão **"+ Adicionar"**,
  que vira **"✓ Adicionado"**. Mostra até 4 e "Ver mais N opcionais"; com algo adicionado, rodapé
  "N opcional(is) adicionado(s) · + R$ X no total da reserva". Sem opcionais, a seção não aparece.
- **No card de reserva**, o accordion fechado saiu: entra **"Adicione ao seu passeio"** com até 3
  opcionais já visíveis (caixa de marcar, nome e "+ R$ X") e "Ver mais N opcionais".
- **Os dois lugares usam o mesmo carrinho:** adicionar na seção marca no card (e vice-versa) e soma
  na hora em "Adicionais" e no Total.
- **Animação de atenção uma única vez:** quando o bloco aparece na tela pela primeira vez, ele sobe de
  leve, a borda brilha em turquesa duas vezes e o "+"/a caixa do primeiro item pulsa; depois fica
  parado. Desligada para quem pediu menos animação no aparelho.
- **Medição (GA4):** opcional adicionado/removido, com o nome e de onde veio (seção ou card).
- Detalhes técnicos: `SPEC.md` §78.

### ✅ Detalhe do roteiro — "Ficou com dúvida?" abaixo da reserva e espaçamentos menores (24/10/2026)

- O bloco de contato agora fica **logo abaixo do card com "Solicitar Reserva"**, no celular e no
  computador (antes: no celular, no meio do conteúdo; no computador, acima do card de preço). Título
  **"Ficou com dúvida? Fale com o dono da embarcação"**, apoio "A conversa acontece aqui pelo Boatzy,
  antes de você reservar." e botão **"Conversar com o dono" em amarelo** (texto marinho), com o ícone
  em tom de amarelo para combinar.
- O card **"Por que reservar no Boatzy?"** foi removido.
- Espaços entre as seções do conteúdo reduzidos de 40px para 32px; no celular, 24px entre o conteúdo
  e o card de reserva e menos sobra antes do rodapé. Página no celular: 4.092px → ~3.770px.
  Detalhes técnicos: `SPEC.md` §77.

### ✅ Página do roteiro otimizada para conversão no celular (24/10/2026)

Análise de UX/UI com foco em compra no celular (a maior parte dos acessos). Antes, no celular, o preço
e o botão de reserva só apareciam depois de ~4 telas de rolagem (galeria, informações, embarcação,
itinerário, mapa e avaliações). Aplicado (itens 1–10 e 12–15 da análise; o item 11 — reorganizar o
card de reserva — ficou para depois):

- **Barra fixa de reserva (celular):** no rodapé da tela, sempre à mão, com "A partir de R$ X
  /passeio", "Sem cobrança agora" e o botão **"Ver datas"** (ou "Reservar", com data já escolhida).
  O botão leva ao card de reserva e já abre o calendário. Some quando o card de reserva ou o rodapé
  do site estão na tela, para não duplicar a ação. Não aparece no computador.
- **Sem medo de compromisso:** abaixo de "Solicitar Reserva", "Sem cobrança agora — você só paga
  depois que o dono confirmar."
- **Preço logo abaixo do título (celular):** "A partir de R$ 9.200 por passeio" já na primeira tela.
- **Preço claro:** a unidade "/dia" virou **"/passeio"** no card de reserva, na busca e no mapa da
  busca (o valor é do passeio inteiro, não por dia nem por pessoa); com mais de uma pessoa, o card
  mostra "≈ R$ X por pessoa (N pessoas)" abaixo do total, como referência para grupos.
- **Capacidade unificada:** em "Sobre a Embarcação", "Pessoas" virou **"Convidados"** (capacidade
  sem a tripulação); no card de reserva, "Até N pessoas a bordo, sem contar a tripulação." — antes
  apareciam "10 pessoas" e "Capacidade máxima: 8" na mesma página.
- **Galeria (celular):** deslizar com o dedo troca a foto; tocar abre a galeria em tela cheia;
  contador "1/4" no lugar dos pontinhos; setas grandes só no computador. **Dica de deslize (04/11/2026):**
  no celular, quando há mais de uma foto, uma seta pequena e discreta (sem fundo) aparece na lateral
  direita da foto e dá dois "empurrõezinhos" ao abrir a página, indicando que dá para ver a próxima;
  a da esquerda aparece a partir da 2ª foto. Vale para roteiro, embarcação e anúncio de venda. **Favoritar e compartilhar viraram
  ícones sobre a foto** (compartilhar abre a folha nativa do celular, com WhatsApp, Instagram etc.);
  no computador continuam no topo da coluna de reserva.
- **Selos do topo:** "Novo no Boatzy" (só quando o roteiro ainda não tem avaliações), "Roteiro
  Verificado" e **"Com Capitão"** (ou "Sem Capitão"/"Capitão Opcional", conforme a embarcação) no lugar
  de "Lancha incluída" — todo passeio inclui a embarcação, então o selo não informava nada. O
  "Com Capitão" saiu de "Sobre a Embarcação" para não repetir.
- **Nota junto do título:** com avaliações, "★ 4,9 · 12 avaliações" ao lado da cidade (leva à seção).
- **Avaliações:** sem nenhuma, a seção some (antes, um quadro vazio grande que passava a ideia de
  que ninguém reservou).
- **Informações do passeio:** Duração · Saída · Retorno lado a lado também no celular (ícone sobre o
  texto); quando embarque e desembarque são no mesmo lugar, mostra "Embarque e desembarque: Marina…"
  em vez de "A → A".
- **Itinerário:** só aparece quando acrescenta algo (paradas, ou saída e chegada diferentes).
- **Localização:** endereço + botões **Google Maps** e **Waze** (abrem a navegação até o embarque). No
  celular o mapa interativo só carrega se a pessoa tocar em "Ver no mapa aqui" (página mais leve e
  curta); no computador continua carregando direto.
- **"Fale com o dono" (celular):** no meio do conteúdo, depois da localização, em vez de entre o
  favoritar e o card de reserva.
- **Promessas verdadeiras:** saíram "Suporte 24/7", "Embarcações inspecionadas", "Operadores com
  antecedentes verificados" e "Cancelamento flexível" (não correspondiam ao produto). Entraram:
  "Pagamento protegido: o dono só recebe depois do passeio", "Anúncio aprovado pela equipe Boatzy" e,
  no card "Por que reservar no Boatzy?", "Preço final, sem surpresa: as taxas já estão no valor",
  "Converse com o dono pelo chat antes de reservar" e "Datas e preços atualizados pelo próprio dono".
- **Banner de cookies (todo o site, celular)** *(banner removido em 25/10/2026)*: texto curto, "Recusar opcionais" e "Aceitar todos"
  lado a lado com o mesmo peso, "Personalizar" como link — ocupa bem menos da primeira tela.
- **Calendário no celular:** passou a abrir centralizado (antes saía cortado à esquerda); legenda
  "Valores do passeio em R$, por data".
- **Medição (GA4):** novos eventos do funil — toque na barra fixa, abertura do calendário (pela barra
  ou pelo card) e data escolhida.

**Busca (`/buscar`) e vitrines da home:** os cards de roteiro e de embarcação sem avaliações ganharam
o selo **"Novo"** sobre a foto (canto superior esquerdo); o "Novo" pequeno do rodapé do card saiu
para não duplicar. A nota (★) continua no rodapé quando existe.

Resultado medido no celular (390px): página de 4.653px → 4.092px; o preço aparece já na primeira tela
e a reserva fica a um toque o tempo todo. Detalhes técnicos: `SPEC.md` §76.

### ✅ Detalhe do roteiro — equipamentos e acessórios recolhidos em "Sobre a Embarcação" (24/10/2026) — em teste

- As três seções soltas que vinham depois de "Sobre a Embarcação" — **Equipamentos de Segurança**,
  **Acessórios da Embarcação** e **Comodidades a bordo** — passaram para **dentro** do card "Sobre a
  Embarcação", logo abaixo dos números (pessoas, tripulação, quartos, banheiros, comprimento).
- Ficam num bloco que abre **fechado**, com o título **"Equipamentos e Acessórios da embarcação"** e
  um resumo das quantidades (ex.: "12 itens de segurança · 7 acessórios · 13 comodidades"). Ao
  clicar, expande com animação e mostra os itens **separados nas três categorias**, cada uma com
  ícone, nome e contador; no computador os itens ficam em 3 colunas, no celular em 1.
- Categoria sem itens não aparece; se a embarcação não tiver nenhum dos três, o bloco não aparece.
- Vale também para a pré-visualização do roteiro no painel. A página pública da embarcação
  (`/embarcacoes/[id]`) **não** mudou — segue com as listas abertas. Detalhes técnicos: `SPEC.md` §74.

### ✅ Detalhe do roteiro — linha de informações sem Capacidade e Embarcação (24/10/2026)

- **Capacidade** e **Embarcação** saíram da linha de informações do roteiro: as duas já aparecem logo
  abaixo, em "Sobre a Embarcação" (nome, tipo e número de pessoas), e o limite real de pessoas para
  reservar continua no card de reserva ("Capacidade máxima: N pessoas" — menor entre roteiro e
  embarcação, descontada a tripulação).
- A linha agora tem **Duração · Saída · Retorno Aproximado** e, na linha de baixo ocupando a largura
  toda, **Local de partida** — a rota (origem → destino) aparece inteira no computador, sem corte. No
  celular segue em 2 colunas, com o Local de partida na largura toda. Vale também para a
  pré-visualização do roteiro no painel, que usa a mesma tela. Detalhes técnicos: `SPEC.md` §73.

### ✅ Pedido de acesso de gestor com aprovação do admin (22/10/2026)

**Objetivo:** qualquer pessoa pode pedir para ser gestor (dono de embarcação), mas só a equipe Boatzy
libera o acesso ao painel. Antes, qualquer conta virava gestor em um clique.

- **Quem pede:** ao entrar em `/painel` sem ser gestor (vindo do cadastro de gestor, do login ou de
  uma conta de cliente), a pessoa vê o formulário **"Peça acesso ao painel de gestor"**: nome,
  celular, CPF ou CNPJ, estado e cidade da embarcação, quantas embarcações tem e uma mensagem
  opcional. Depois de enviar, vê **"Pedido em análise"** até a decisão.
  *(01/11/2026: o formulário ganhou a etapa **Condução** — quem conduz a própria embarcação envia a CHA/CIR
  junto com o pedido; a equipe Boatzy a vê na fila de pedidos. Ver §6.14 "Documentos nas jornadas de
  cadastro".)*
- **Equipe Boatzy:** novo menu **Usuários** no administrator, com a aba **Pedidos de gestor**
  (Pendentes, Aprovados, Recusados, com contador no menu e no card de fila do dashboard). Cada pedido
  mostra os dados informados; o admin **aprova** (observação opcional) ou **recusa** (motivo
  obrigatório), com observação interna opcional. Os admins recebem e-mail a cada pedido novo.
- **Resposta:** aprovado, a conta acessa o painel na hora e recebe e-mail. Recusado, recebe e-mail com
  o motivo, vê o motivo no painel e pode enviar um novo pedido (os dados vêm preenchidos).
- **Um pedido em análise por vez** por pessoa. Celular e CPF/CNPJ informados completam o cadastro da
  conta quando estavam vazios.
- **Gestores existentes** continuam com acesso, sem novo pedido.
- **Usuários no admin:** a aba **Usuários** lista todas as contas (nome, e-mail, papéis, CPF/CNPJ,
  celular, data de cadastro), com busca, filtro por papel e paginação. É **só consulta**: não cria
  contas nem muda papéis. O papel admin continua sendo concedido só por SQL.
- **Removido:** a tela oculta `/painel/usuarios`, que listava todas as contas para qualquer gestor e
  permitia criar contas com qualquer papel, inclusive admin.
- Detalhes técnicos: `SPEC.md` §62.

### ✅ Detalhe do roteiro — foto da embarcação em destaque e "outros roteiros" (23/10/2026)

- Em "Sobre a Embarcação", a miniatura de 40×40 virou uma **foto grande da embarcação** (≈240 px de
  largura à esquerda no computador; largura total no celular, acima do nome). Ao passar o mouse a foto
  aproxima levemente; um selo **"📷 N fotos"** sobre ela indica que, ao clicar, abre a galeria
  completa (o mesmo modal de antes, começando pela foto principal). Sem fotos, aparece um quadro com o
  ícone de âncora, sem clique.
- A pílula "Ver fotos desta embarcação (N fotos)" ao lado do nome **saiu** — a ação de fotos passou
  para a própria imagem, para não ficar com dois botões disputando espaço ao lado do nome.
- Novo link **"Veja outros roteiros desta embarcação"**, abaixo do nome/tipo, que abre **em nova aba**
  a página da embarcação (`/embarcacoes/[id]/roteiros`) com todos os roteiros que ela executa. O link
  leva junto os filtros da busca (data, flexibilidade, pessoas) e o "voltar" aponta para o roteiro de
  origem. Também aparece na pré-visualização do painel.
- Detalhes técnicos: `SPEC.md` §63.

### ✅ Central de notificações do cliente (23/10/2026)

**Objetivo:** o cliente sempre sabe, em tempo real, tudo o que acontece com seus passeios — e usa o
sino como referência única. Os avisos importantes também vão por e-mail.

- **Sino no header do site** (ao lado do menu da conta, no computador e no celular) com contador de não
  lidas. Ao clicar, abre a lista das mais recentes — ícone colorido por tipo, título, texto, "há 3d" e
  ponto azul nas não lidas — com **"Marcar todas como lidas"** e **"Ver todas as notificações"**.
- **Tempo real:** a notificação aparece sem recarregar a página; o sino balança e surge um aviso
  flutuante no canto (some sozinho em 7 s; clicável).
- **Página `/notificacoes`** (acesso pelo "Ver todas as notificações" do sino): histórico completo,
  filtro **Todas / Não lidas**, marcar todas como lidas e "Carregar mais".
- Clicar numa notificação marca como lida e leva ao lugar certo: o card da reserva em
  `/minhas-reservas` (rola até ele e destaca), a tela de pagamento ou a conversa.
- **Eventos avisados:**

| Evento | No sino | E-mail |
|---|---|---|
| Reserva confirmada (gestor aceitou, sem cobrança online) | ✅ | ✅ novo |
| Reserva aceita — aguardando pagamento (com prazo) | ✅ | ✅ (já existia) |
| Pagamento aprovado (reserva garantida) | ✅ | ✅ (já existia) |
| Pagamento recusado (cartão negado / análise de risco) — ainda dá para pagar | ✅ | ✅ novo |
| Prazo de pagamento expirado | ✅ | ✅ (já existia) |
| Reserva não aceita (recusada pelo gestor, com o recado dele) | ✅ | ✅ (já existia) |
| Reserva cancelada | ✅ | ✅ novo |
| Reembolso total ou parcial | ✅ | ✅ novo |
| Mensagem do dono da embarcação/equipe | ✅ (agrupada: "3 novas mensagens de…") | ✅ (aviso agrupado de conversas, já existia; respeita a preferência em Minha conta) |
| Passeio concluído — "Como foi seu passeio?" (convite para avaliar) | ✅ | — |

- Mensagens não viram uma notificação por mensagem: há **uma por conversa**, atualizada a cada
  mensagem nova; ao abrir a conversa ela fica lida automaticamente.
- Ao publicar, conversas com mensagens não lidas e reservas que já aguardavam pagamento entram no
  sino automaticamente.
- **Menu da conta:** em vez de só a inicial, mostra as **iniciais (nome e sobrenome) + o primeiro
  nome** (ex.: "RG Renan ⌄"), usando o nome do cadastro (Minha conta).
- **Itens do menu da conta (23/10/2026):** sem "Notificações" (o acesso é pelo sino); ordem **Minha
  conta → Minhas conversas → Minhas reservas → Favoritos → Sair**. No celular, o menu (☰) segue a mesma
  ordem e ganhou o mesmo cabeçalho do desktop (iniciais/foto, nome completo e e-mail); o sino fica
  sempre visível ao lado do ☰.
- Em **Minha conta → Notificações**, um aviso explica que os e-mails de reserva e pagamento são
  sempre enviados.
- **Fora do escopo agora:** lembrete antes do prazo de pagamento vencer; avisos ao gestor no sino do
  site (o painel tem o sino próprio); notificação push no celular.
- Detalhes técnicos: `SPEC.md` §64.

### ✅ Google Analytics 4 (23/10/2026)

**Objetivo:** medir todo o tráfego do site e do painel — de onde vêm os acessos (Google, redes
sociais, campanhas, links diretos), quem navega e como o funil de reserva converte.

- Tag do GA4 (`G-4QJF8H6EDJ`) em todas as páginas: site, painel do gestor e admin. Só é ativada em
  **produção** — testes locais e versões de pré-visualização não entram nas métricas.
- Métricas automáticas do GA4: origem/mídia/campanha (UTM), páginas, navegação interna, tempo de
  engajamento, rolagem, cliques em links externos, dispositivo, navegador, cidade/país.
- **Usuário logado** identificado pelo ID interno (nunca e-mail ou nome) e pelo **perfil**
  (cliente, gestor, admin ou visitante). O acesso de **admin** é marcado como tráfego interno, para
  poder ser excluído dos relatórios.
- **Eventos do funil** (todos com o parâmetro `area` = site/painel/admin):

| Evento | Quando |
|---|---|
| `search` | busca de passeios/embarcações (local, data, pessoas, aba, nº de resultados) |
| `view_item` | abriu o detalhe de um roteiro (preço, cidade, embarcação) |
| `begin_checkout` | abriu a tela de confirmação da solicitação de reserva |
| `solicitar_reserva` | enviou a solicitação (valor, modalidade, pessoas, cupom) |
| `add_payment_info` | gerou o Pix ou foi para o pagamento com cartão (parcelas) |
| `purchase` | pagamento confirmado (nº do pedido, valor, forma, cupom) — 1 vez por pedido |
| `iniciar_conversa` | abriu o chat com o dono (roteiro, embarcação ou anúncio de venda) |
| `clique_anunciar` | clicou em "Anuncie sua embarcação" (header ou menu do celular) |
| `sign_up` | (landing do proprietário) criou conta de gestor por e-mail ou escolheu um login social na aba "Criar conta" |
| `login` | (landing do proprietário) entrou por e-mail ou escolheu um login social na aba "Já tenho conta" |
| `solicitar_acesso_gestor` | enviou o pedido para ser gestor |
| `gestor_respondeu_reserva` | (painel) gestor aceitou ou recusou uma solicitação |

- **Configurações no painel do GA4** (feitas pelo time, fora do código): marcar eventos-chave,
  registrar as dimensões personalizadas, ativar o filtro de tráfego interno — ver `SPEC.md` §65.
- **Pendências:** registro da compra pelo servidor (Measurement Protocol) para não depender de o
  cliente ver a tela de confirmação. (O consentimento de cookies chegou a ser feito e foi removido em 25/10/2026 — ver abaixo.)
- Detalhes técnicos: `SPEC.md` §65.

### ⛔ Consentimento de cookies — LGPD (23/10/2026) — **removido em 25/10/2026**

> **Removido em 25/10/2026 (decisão de produto: a primeira versão lança sem o aviso de cookies).**
> Saíram de todo o site o banner, o modal "Personalizar" e a seção **Minha conta → Privacidade**. O
> Google Analytics voltou a **medir normalmente para todos** (cookies `_ga*` e ID interno do usuário
> logado), sem Consent Mode. A **Política de Privacidade, seção 6** foi ajustada: Medição com base no
> legítimo interesse, controle pelas configurações do navegador, sem o cookie `boatzy_consentimento`
> (minuta — vale nova revisão jurídica). A tabela `consentimento_cookies` continua no banco com o
> histórico, sem novos registros. O código está no commit `8decaa3` para reativar. O texto abaixo
> descreve como era.

- **Banner** no rodapé (site e painel; **não aparece no admin**), sem bloquear a navegação:
  "Personalizar", "Recusar opcionais" e "Aceitar todos" — recusar tem o mesmo destaque de aceitar
  (orientação da ANPD). No celular, vira uma folha inferior com botões em largura total.
- **Aparece uma única vez:** depois da primeira escolha (aceitar, recusar ou personalizar) não volta
  mais neste navegador. A escolha só é alterada em **Minha conta → Privacidade e cookies**
  ("Gerenciar cookies"); não há link no rodapé.
- **Categorias:** Necessários (sempre ativos: login, a própria escolha, preferências do site) e
  Medição (Google Analytics, opcional). Sem categoria de Marketing (não há anúncios).
- **Google Analytics em Consent Mode v2 avançado:** sem permissão, o GA não grava cookies nem
  identifica a pessoa — só envia sinais anônimos que o Google usa para estimar o tráfego de quem
  recusou. Com permissão, mede normalmente (inclusive o ID interno do usuário logado). Retirar a
  permissão apaga os cookies do GA na hora.
- **Prova do consentimento:** cada escolha é registrada no banco (categorias, data, versão da
  política, origem banner/Minha conta, navegador; usuário quando logado; sem IP).
- **Política de Privacidade, seção 6** reescrita (minuta para revisão jurídica): categorias, base
  legal, funcionamento do Consent Mode, como revogar e tabela com cada cookie/item, quem grava,
  finalidade e duração. Data de atualização: 23/10/2026.
- **Observação:** quem não tem conta só escolhe pelo banner (não há outro ponto de alteração para
  visitante, por decisão de produto).
- Detalhes técnicos: `SPEC.md` §66.

### ✅ Campo Destino — destinos populares e busca por título do roteiro (24/10/2026)

- **Destinos populares:** ao clicar no campo "Destino" (antes de digitar), aparecem as **5 cidades
  com mais roteiros ativos** (ponto de saída), com a quantidade ("4 roteiros"). Um clique escolhe a
  cidade, como uma sugestão comum. Vale também nos filtros laterais de `/buscar`, que usam o mesmo
  campo. As buscas recentes continuam logo abaixo.
- **Busca pelo título do roteiro (home, aba Roteiros):** ao digitar, além das cidades, aparece a
  seção **"Roteiros"** com até 5 roteiros ativos cujo título contém o texto (foto, título e cidade).
  Sem diferenciar acentos/maiúsculas e com as palavras em qualquer ordem ("mel ilha" acha "Ilha do
  Mel"). O clique (ou Enter) **abre o roteiro** direto. Útil para destinos que não são município
  (ilhas, praias), que a busca por cidade não acha.
- **Ordem da lista ao digitar:** cidades com passeios no Boatzy → roteiros → "Outras cidades" (sem
  passeios). Antes os roteiros ficariam abaixo de até 8 municípios sem oferta. Enter escolhe o
  primeiro item nessa ordem.
- O placeholder do campo na home passou a ser "Cidade ou nome do roteiro".
- Fora do escopo: a aba Embarcações e os filtros de `/buscar` não sugerem roteiros pelo título; não
  há página de resultados filtrada por texto (o clique leva ao roteiro).
- Detalhes técnicos: `SPEC.md` §67.

### ✅ Home — seção "Quem navegou, recomenda" com avaliações 5 estrelas (24/10/2026)

- Nova seção na home, entre "Embarcações Mais Bem Avaliadas" e "Por que reservar com o Boatzy", com
  **avaliações reais de nota 5** — só aprovadas pelo admin e **com comentário** (nota sem texto não
  convence). Até 6, mais recentes primeiro.
- Cada card: 5 estrelas, o comentário (até 6 linhas), autor como **primeiro nome + inicial do
  sobrenome** ("Renan G.", privacidade na vitrine; o detalhe do roteiro segue com o nome como está),
  mês/ano e o **roteiro avaliado** com cidade, que leva à página do roteiro.
- Só entram avaliações de roteiros ativos. Sem nenhuma avaliação elegível, a seção não aparece. Com 1
  ou 2, os cards ficam centralizados.
- Detalhes técnicos: `SPEC.md` §68.

### ✅ Home — "Novos Roteiros" e "Novas Embarcações" no lugar dos rankings de avaliação (24/10/2026)

- **Motivo:** as seções "Roteiros Mais Bem Avaliados" e "Embarcações Mais Bem Avaliadas" só exibiam
  itens com avaliação e sumiam sem nenhuma — no lançamento a home ficaria sem vitrine.
- **Agora:** **"Novos Roteiros"** mostra os 3 últimos roteiros ativos cadastrados e **"Novas
  Embarcações"** as 4 últimas embarcações ativas cadastradas que têm ao menos um roteiro ativo (o card
  leva aos roteiros da embarcação). Mais novos primeiro. O card mostra a nota quando já houver
  avaliação, senão o selo "Novo". A troca da lista pela região do usuário (quando o navegador já tem
  localização liberada) fica desligada enquanto durar este modo.
- **To-do:** voltar aos rankings "Mais Bem Avaliados" quando houver avaliações suficientes — ver
  Roadmap (§12).
- Detalhes técnicos: `SPEC.md` §69.

### ✅ Avisos do gestor em tempo real — sino do painel, e-mail e dashboard (25/10/2026)

**Objetivo:** o dono da embarcação/gestor fica sabendo na hora de tudo o que depende do cliente ou do
pagamento — dentro do painel e por e-mail — e não deixa nenhuma solicitação sem resposta. Antes, o sino
do painel só mostrava mensagens de chat, e o gestor só recebia e-mail de nova solicitação e de
pagamento aprovado.

- **Sino do painel** (header do `/painel`) passou a ter duas seções: **"Reservas e pagamentos"** (avisos
  novos, com ícone por tipo, ponto de não lido e "Marcar avisos como lidos") e **"Mensagens"** (conversas
  com mensagens não lidas, como antes). O contador soma os dois. Rodapé: "Ver agendamentos" e "Ver
  clientes". Clicar num aviso marca como lido e abre o agendamento.
- **Tempo real:** o aviso chega sem recarregar a página — o sino balança e aparece um aviso flutuante no
  canto (some em 8 s; clicável). No **dashboard** e em **Agendamentos**, os dados da tela também se
  atualizam sozinhos.
- **Badge no menu:** o item **AGENDAMENTOS** mostra em vermelho o número de **solicitações aguardando
  resposta**; atualiza ao vivo e ao navegar (some quando o gestor responde todas). O badge de mensagens
  em CLIENTES continua.
- **Dashboard:** no topo, quadro em destaque **"N solicitações de reserva aguardam sua resposta"** com as
  4 mais antigas (passeio, cliente, data, pessoas e botão "Responder") e "e mais N em Agendamentos";
  abaixo, linha informativa quando há **reservas aceitas aguardando o pagamento do cliente**.
- **Eventos avisados ao gestor:**

| Evento | Sino do painel | E-mail |
|---|---|---|
| Nova solicitação de reserva | ✅ novo | ✅ (já existia) |
| Pagamento recebido (reserva confirmada) | ✅ novo | ✅ (já existia) |
| Pagamento do cliente recusado (ainda pode pagar até o prazo) | ✅ novo | ✅ novo |
| Cliente não pagou no prazo — solicitação expirou, data livre | ✅ novo | ✅ novo |
| Cliente cancelou a reserva | ✅ novo | ✅ novo |
| Reembolso ao cliente (total ou parcial) | ✅ novo | ✅ novo |
| Mensagem de chat do cliente | ✅ (já existia) | ✅ (já existia, conforme preferência) |

- O que o próprio gestor faz (aceitar, recusar, confirmar) não gera aviso para ele. Quando ele responde
  uma solicitação, o aviso "Nova solicitação" fica lido sozinho.
- **Mesmo usuário cliente e gestor:** cada sino mostra só os seus avisos (o do site não mostra avisos
  do painel e vice-versa).
- **Lado do cliente** sem mudança: já recebia todos os avisos de reserva e pagamento no sino e por e-mail
  (ver "Central de notificações do cliente").
- **Implantação:** exige aplicar a migration `20261025b_notificacoes_gestor.sql` no Supabase (inclui
  backfill: solicitações já pendentes aparecem no sino do gestor).
- Fora do escopo por ora: aviso ao gestor de nova avaliação recebida e de passeio concluído.
- Detalhes técnicos: `SPEC.md` §87.

### ✅ Confirmação da reserva — conversa com o dono em modal, com assuntos sugeridos (25/10/2026)

**Objetivo:** tirar dúvidas com o dono com o mínimo de esforço e sem perder a tela de confirmação.

- O botão **"Converse com o dono da embarcação deste Roteiro"** (em `/reservas/novo`, abaixo do card do
  roteiro) ganhou o apoio "Tire dúvidas sem sair desta página" e agora abre a **conversa numa modal por
  cima da tela** (no celular, em tela cheia), em vez de uma nova aba. Fecha pelo **X**, por **Esc** ou
  clicando fora; no cabeçalho, o ícone **"Abrir em nova aba"** leva à mesma conversa numa aba própria.
- **Assuntos sugeridos:** com a conversa ainda vazia, a modal pergunta **"Sobre o que você quer falar?"**
  e mostra 6 cartões — Ponto de embarque, O que está incluso, Comida e bebida, Crianças a bordo, Se o
  tempo virar, Ajustar o roteiro. Um toque **escreve a mensagem no campo**, já com a abertura "Olá! Estou
  solicitando o passeio "X" para 07/11/2026, com 4 pessoas." + a pergunta; o cliente só revisa e envia
  (nada é enviado sozinho). No celular, os cartões mostram só o assunto, em duas colunas.
- Com a conversa já em andamento, os assuntos viram **chips** acima do campo (enquanto ele está vazio),
  sem a abertura.
- **Nada se perde:** fechar e reabrir a modal mantém o texto digitado e as mensagens; a confirmação da
  reserva (data, pessoas, opcionais, cupom, termo) continua intacta por trás. Mensagens do dono chegam em
  tempo real na modal.
- O campo de texto cresce com a mensagem (o assunto pré-preenchido aparece inteiro).
- Aviso "Comunicação exclusiva pela plataforma" (primeira conversa) aparece dentro da modal.
- **Também no detalhe do roteiro (25/10/2026):** o bloco "Ficou com dúvida? Fale com o dono da
  embarcação" abre a **mesma modal**, sem sair da página. O que a pessoa escreveu no bloco vai como
  rascunho; sem texto, aparecem os assuntos sugeridos — a abertura usa a data e as pessoas já escolhidas
  no card de reserva ("Olá! Tenho interesse no passeio "X" para 07/11/2026, com 2 pessoas.") ou só o
  passeio, se ainda não há data. Deslogado, continua indo para o login e volta à conversa com o texto
  preservado.
- **E-mail do dono não aparece mais no chat do cliente (25/10/2026):** no cabeçalho de todas as conversas
  do lado do cliente (roteiro, embarcação, minhas reservas, minhas conversas e vendas), o e-mail do
  dono/vendedor deu lugar a "Dono da embarcação · conversa pelo Boatzy" (ou "Vendedor · …") — coerente
  com o aviso de comunicação exclusiva pela plataforma. O e-mail também deixou de ser enviado ao
  navegador nessas telas. O painel do gestor continua mostrando o e-mail do cliente.
- Detalhes técnicos: `SPEC.md` §88.

### ✅ Recado do gestor ao responder a reserva também vai para o chat (25/10/2026)

**Objetivo:** tudo o que o gestor diz ao cliente fica registrado num ponto só — a conversa — e nada se
perde.

- Ao **aceitar** (com ou sem cobrança) ou **recusar** uma solicitação no painel, a mensagem opcional que
  o gestor escreve continua funcionando como antes (fica na reserva e no e-mail de recusa) e, **se
  preenchida**, também entra no **chat gestor ↔ cliente** como mensagem do gestor, com uma linha de
  contexto: *"Sobre sua reserva de "X" para 31/10/2026 — aceita:"* (ou *"Sobre sua solicitação de … —
  não aceita:"*) seguida do texto.
- O cliente vê a mensagem na conversa (e recebe o aviso de nova mensagem, como qualquer mensagem do
  chat); o gestor a encontra em Clientes → conversa. Se ainda não existia conversa entre os dois, ela é
  criada (origem = o roteiro/embarcação da reserva).
- Telefones digitados são mascarados, como em qualquer mensagem do chat. Campo vazio não gera mensagem.
- Abaixo dos campos de mensagem, o painel avisa: "Se preenchida, a mensagem também fica registrada no
  chat com o cliente."
- Detalhes técnicos: `SPEC.md` §89.

### ✅ Minhas reservas — página de detalhes da reserva com comprovante de pagamento (25/10/2026)

**Objetivo:** cada reserva tem a sua página, com tudo sobre aquele passeio, a situação do pagamento e,
quando pago, um comprovante.

- **Acesso:** em `/minhas-reservas`, o nome do passeio e o novo **"Ver detalhes →"** (no lugar de "Ver
  roteiro →") abrem `/minhas-reservas/[id]`; reservas pagas ganham o atalho **"Ver comprovante"**. Os
  e-mails ao cliente (reserva confirmada, pagamento confirmado, reembolso) passaram a levar direto ao
  detalhe/comprovante. Só o próprio cliente vê a reserva (de outra pessoa → página não encontrada);
  deslogado, passa pelo login e volta.
- **Cabeçalho:** foto, tipo, **código da reserva** (8 caracteres, para citar no chat/suporte), nome, local,
  situação e **linha do tempo** — Solicitação enviada → Aceita/Confirmada pelo dono → Pagamento → Dia do
  passeio / Passeio realizado, com data e hora de cada etapa; a etapa atual fica em destaque (amarelo) e
  desfechos (não aceita, cancelada, prazo expirado, reembolso) encerram a linha.
- **Seu passeio:** data (ou período) e flexibilidade, pessoas, horário de saída, retorno aproximado e
  duração, embarcação, dono da embarcação, embarque e desembarque, data da solicitação, **ponto de
  encontro** (endereço + "Abrir no mapa") e **opcionais incluídos**.
- **Situação / Resposta do dono:** o recado do dono (se houver) ou a nota da situação; **quem vai te
  atender** (reserva confirmada); **avaliação** (reserva concluída).
- **Valores** (taxas incluídas, como no checkout): passeio, opcionais, desconto/cupom e total (com o nº do
  pedido); preço a combinar explicado.
- **Pagamento**, com a próxima ação: pendente de aceite ("nada é cobrado agora"), aguardando pagamento
  (prazo + botão **Pagar**), aprovado (data/hora + **Ver comprovante** + "o dono só recebe depois do
  passeio"), reembolsado/parcial, em contestação, expirado ou cancelado ("nenhum valor foi cobrado"), ou
  confirmada sem pagamento online.
- **Ações:** conversar com o dono (com contador de não lidas), ver a página do roteiro, cancelar (quando
  permitido). Rodapé com o **aceite dos termos** (versão, data e protocolo).
- **Comprovante de pagamento** (pago, reembolsado ou em contestação): logo Boatzy, nº do pedido e código
  da reserva, **valor pago**, situação, **data e hora do pagamento**, **forma** (Pix, ou cartão com
  bandeira, final e parcelas), **pagador** (nome + CPF mascarado), recebedor (Boatzy — intermediação), **ID
  da transação**, ID Pix (end-to-end), nº da fatura, referente a (passeio, data, pessoas, opcionais),
  passeio e opcionais, desconto, total pago, **reembolsos** (valor e data) e link **"Comprovante da
  operadora"**. Botão **"Imprimir ou salvar PDF"** — a impressão sai só com o comprovante.
- **Celular:** valores, pagamento e ações vêm logo após o cabeçalho; a linha do tempo fica vertical.
- **"Conversar com o dono" em modal (25/10/2026):** no detalhe e em cada card da lista (antes "Conversar
  com o gestor", que abria outra página), a conversa abre na **mesma modal** do roteiro, por cima da tela,
  com atalho para nova aba. Assuntos sugeridos para quem já reservou — Ponto de encontro, O que levar,
  Comida e bebida, Crianças a bordo, Se o tempo virar, Alterar a reserva — e a abertura cita o passeio, a
  data e o código ("Olá! Sobre a minha reserva de "X" para 24/10/2026 (código 20166AFD)."). Ao fechar, o
  contador de não lidas atualiza. A página `/minhas-reservas/[id]/chat` continua existindo (nova aba) e o
  "voltar" dela leva ao detalhe da reserva.
- Pendência: os links das notificações do sino ainda levam à lista (`/minhas-reservas#reserva-…`), que
  agora tem "Ver detalhes" em cada card; apontar direto para o detalhe exige atualizar os triggers.
- Detalhes técnicos: `SPEC.md` §90.

### ✅ Cadastro de embarcação — copiar Detalhes e Localização de outra embarcação (25/10/2026)

**Objetivo:** agilizar o cadastro de quem tem várias embarcações parecidas ou atracadas no mesmo lugar.

- Nas etapas **Detalhes** e **Localização** do cadastro (nova embarcação e edição, no painel do gestor)
  aparece, no topo da etapa, a faixa **"Copiar de outra embarcação…"** com a lista das outras
  embarcações do gestor. **Só aparece se ele já tiver outra embarcação cadastrada** (na edição, a
  própria embarcação não entra na lista).
- Ao escolher uma embarcação, abre uma **modal com tudo que será copiado** — campos vazios aparecem como
  "Não informado" — e o aviso de que os dados **substituem** o que está preenchido na etapa. Nada muda
  no formulário até o gestor clicar em **"Copiar dados"**; "Cancelar", o X, Esc ou clique fora fecham sem
  copiar.
- **A cópia vale só para a etapa em questão:**
  - **Detalhes:** capacidade, tripulação, comprimento (com a unidade), quartos, banheiros, regras a bordo,
    equipamentos de segurança, acessórios e comodidades.
  - **Localização:** CEP, estado, município, bairro, logradouro, número, complemento e o ponto no mapa.
- Os dados copiados ficam editáveis e só são gravados ao salvar o cadastro. Na edição de uma embarcação
  Ativa, copiar campos sensíveis segue a regra de sempre (confirmação de nova análise ao salvar).
- Só copia de embarcações do próprio gestor (checado no servidor). A tela de edição do admin não mostra
  a opção.
- Detalhes técnicos: `SPEC.md` §91.

### ✅ Cadastro de roteiro — copiar Localização e Preço e disponibilidade de outro roteiro (25/10/2026)

**Objetivo:** mesma facilidade da embarcação, para quem tem vários roteiros saindo do mesmo lugar ou
com preços e agenda parecidos.

- Nas etapas **Localização** e **Preço e disponibilidade** do cadastro de roteiro (novo e edição, no
  painel do gestor) aparece a faixa **"Copiar de outro roteiro…"** com os outros roteiros do gestor —
  **só se ele já tiver outro roteiro** (na edição, o próprio roteiro não entra na lista).
- Igual à embarcação: ao escolher, uma **modal mostra tudo que será copiado** e avisa que os dados
  **substituem** os da etapa; nada muda até **"Copiar dados"**.
- **A cópia vale só para a etapa em questão:**
  - **Localização:** CEP, estado, município, bairro, logradouro, número, complemento e o ponto no mapa.
  - **Preço e disponibilidade:** como o cliente paga (diária única e, se ativo, Por diária com valor e
    mínimo de diárias), preço padrão por dia, dias de operação, janela de reservas, preços especiais
    (período anual e dias da semana), datas específicas e dias fechados/abertos do roteiro. Datas
    específicas e dias fechados/abertos são copiados **de hoje em diante**. Os **dias com a embarcação
    fechada não são copiados** (valem para a embarcação, não para o roteiro) — a modal avisa.
- Na edição, as regras de preço já salvas ficam **marcadas para exclusão** (dá para desfazer na lista) e
  as copiadas entram como novas; o histórico (datas passadas) do roteiro é mantido. Depois da cópia, os
  passos já preenchidos da etapa Preço aparecem como concluídos.
- Nada é gravado na cópia: tudo segue editável e só vai para o banco ao salvar. Só copia de roteiros do
  próprio gestor (checado no servidor); a edição do admin não mostra a opção.
- Detalhes técnicos: `SPEC.md` §92.

### ✅ Landing do proprietário — "Anuncie sua lancha" em `/painel/login` (26/10/2026)

**Objetivo:** convencer o dono de lancha a anunciar no Boatzy e, na mesma página, deixar a entrada no
sistema a um clique. A antiga tela de login do painel (só formulário, logo e cores antigas) virou uma
página de captação com o formulário de cadastro/login no topo. Referência analisada: página de
operadores de um concorrente (hero "seu barco gera renda", 3 passos, exemplo de ganhos, 4 benefícios)
— aqui com a paleta oficial (4.1), as logos novas do site e só promessas que o produto cumpre.

**Público deste primeiro momento:** donos de **lancha** (o texto fala só de lancha).

**Seções, na ordem:**
1. **Topo + formulário** (fundo marinho sobre foto aérea real de Caixa d'Aço): logo nova, "Voltar ao
   site" e "Já tenho conta"; selo "Para donos de lancha"; título **"Lancha ancorada é dinheiro
   parado."** (desde 09/12/2026; logo "Horizontal com Barco — creme") (palavra de impacto em amarelo destaque); texto curto do que o Boatzy faz; selos
   "Cadastro grátis", "Sem mensalidade", "100% do seu preço é seu"; atalho para o simulador. Ao lado
   (no celular, logo abaixo), o **cartão de acesso** com as abas **Criar conta** / **Já tenho conta**,
   login social (Google, Facebook, Apple — três botões lado a lado) e e-mail/senha.
2. **Fatos** (faixa sobre a base do topo): R$ 0 para anunciar · 100% do seu preço · Pix ou cartão, pago
   antes do passeio · 1 painel para tudo.
3. **Simulador de ganhos:** o dono arrasta o preço por passeio (R$ 500 a R$ 50.000 — máximo ampliado de R$ 6.000 em 26/10/2026) e os passeios por
   mês (1 a 20, com atalhos "1 por semana", "Todo fim de semana", "Temporada cheia") e vê quanto recebe
   por mês, na temporada de verão (4 meses) e que a taxa do Boatzy para ele é R$ 0. Aviso de que é
   simulação.
4. **Como funciona — 4 passos:** criar conta → contar sobre você (a equipe analisa e libera o painel)
   → montar o anúncio (com tutorial) → aceitar e receber.
5. **"Menos mensagem. Mais mar."** — grade de benefícios: preço por data (com miniatura de semana com
   preços e dia fechado), aviso de pedido novo (miniatura de solicitação), pagamento garantido,
   conversa organizada, opcionais que aumentam o ticket, vitrine que vende, receitas sem planilha
   (miniatura de gráfico). "E ainda": equipe e tripulação, anúncio de venda, tutorial guiado,
   avaliações.
6. **"Chega de alugar a lancha no improviso."** — comparação "Do jeito antigo" × "Com o Boatzy".
7. **Perguntas frequentes** (8, abre/fecha): custo, quando recebe, recusar pedidos, tipo de
   embarcação (lancha, sempre com capitão), por que há análise, CPF ou CNPJ, onde funciona, vender a
   lancha. Link "fale com a gente" (`/contact`).
8. **Chamada final** ("O próximo passeio de alguém pode ser na sua lancha.") com "Criar minha conta
   grátis" e "Já tenho conta", e o rodapé do site.

**Comportamento do acesso:**
- Todo botão de chamada da página (topo, chamada final, barra flutuante) rola até o cartão de acesso e
  já troca para a aba certa, com o cursor no primeiro campo.
- **Aba inicial:** `?aba=entrar` ou `?aba=cadastro` mandam; quem veio de uma página protegida do painel
  (`redirect_to`, ex.: link de e-mail) abre em "Já tenho conta"; o navegador que já entrou ou se
  cadastrou pela página antes também (cookie de 1 ano); nos demais casos, "Criar conta".
- **Barra flutuante** "Anunciar minha lancha grátis": aparece quando o cartão de acesso sai da tela
  (rolando para baixo) e some quando ele volta ou quando a chamada final aparece. No celular ocupa a
  base da tela; no computador é uma pílula no canto.
- **Cadastro por e-mail:** pede nome, e-mail e senha (mínimo 6 caracteres), como antes. Depois mostra
  "Confirme seu e-mail" com os próximos passos (abrir o link → contar sobre a lancha → a equipe libera
  o acesso). Na aba de cadastro, um aviso já antecipa que o acesso passa pela equipe Boatzy.
- **Já logado:** gestor (ou admin) é levado direto ao painel (ou à página do `redirect_to`). Quem está
  logado sem ser gestor (ex.: cliente do site) vê a página com "Que bom te ver, Fulano" e o botão
  **Continuar para o painel** (onde fica o pedido de acesso), mais "Não é você? Entrar com outra conta".
- O fluxo depois do login não mudou: setup-role → `/painel` → pedido de acesso, aprovado pelo admin.

**Ajustes ligados:**
- `/painel/cadastro` agora só redireciona para `/painel/login?aba=cadastro` (links antigos continuam
  funcionando).
- Links do site que levam o dono ao painel passaram a abrir a landing: CTA "Anuncie sua embarcação" do
  topo (desktop e celular — quem já é gestor continua indo direto a `/painel`), "Entrar como
  Proprietário" (aba de login), "Quero anunciar" da página Sobre, a pergunta "Como anuncio?" da Central
  de Ajuda e "É gestor? Acesse o Painel" de `/entrar` (aba de login).
- Logos novas no painel: menu lateral, topo no celular e telas de recuperar/redefinir senha.
- Medição: eventos `sign_up` e `login` (ver Google Analytics 4).

**Decisões:** sem números de tração inventados (os "fatos" são regras do produto); sem percentual da
taxa na página (ela é configurável por gestor — a página só diz que é paga pelo cliente); o repasse é
descrito como "depois do passeio", regra decidida (6.6, D6) cuja automação ainda está na Fase 3 de
pagamentos. Detalhes técnicos: `SPEC.md` §93.

### 🚧 Site multi-idioma — português, inglês e espanhol (em andamento, desde 26/10/2026)

O site, até então só em português, passa a ter **inglês (EUA)** e **espanhol**, para o turista
estrangeiro (principalmente argentinos, uruguaios, chilenos e americanos) navegar, reservar e
acompanhar a reserva na própria língua.

**Como funciona para o visitante:**
- Na primeira visita, o site abre no idioma configurado no navegador (inglês → en-US, espanhol → es,
  português ou qualquer outro → pt-BR).
- No topo, ao lado de "Entrar" (ou do nome, quando logado), uma bandeira discreta com a sigla (PT / EN /
  ES) abre a lista dos idiomas, cada um escrito na própria língua ("Português (Brasil)", "English (US)",
  "Español"). No celular aparece só a bandeira, ao lado do menu.
- A escolha vale na hora (a página recarrega no novo idioma) e fica guardada no navegador por 1 ano.
  Logado, também fica na conta: ao entrar em outro aparelho, o site já abre no idioma escolhido.
- Valores continuam em **reais** (a cobrança é em reais) e horários no **horário de Brasília** (o
  passeio é no Brasil); muda só o formato (ex.: R$1,500 e 10/30/2026 em inglês).

**Escopo:** todo o site público e toda a área logada do cliente. Ficam em português: **painel do gestor
e administrador** (sempre pt-BR, mesmo com outro idioma escolhido no site — a landing do proprietário
`/painel/login` também), **e-mails**, e o **conteúdo escrito pelo proprietário** (descrição do roteiro,
regras, paradas, avaliações e chat).

**Decisões (26/10/2026):**
- Idioma guardado no navegador, **sem mudar os endereços** (`/buscar` continua `/buscar`). Consequência
  aceita: o Google indexa só a versão em português. Endereços `/en/...` e `/es/...` ficam para uma fase
  futura, se SEO internacional virar prioridade.
- Termos de Uso e Privacidade: tradução de conveniência com aviso de que **prevalece a versão em
  português**; o termo de aceite do checkout continua em português, com a tela em volta traduzida.
- Espanhol **latino-americano neutro** (tratamento "tú"); bandeira da Espanha com o rótulo "Español".
- Conteúdo do proprietário fica em português nesta fase (tradução automática é fase futura).
- Glossário dos termos traduzidos: `docs/i18n-glossario.md`.

**Fases:**
- ✅ **Fase 0 — Fundação (26/10/2026):** detecção do idioma, seletor no topo (desktop e celular), escolha
  salva no navegador e na conta (sincronizada no login), painel/admin travados em português, topo,
  menus e rodapé traduzidos, título/descrição do site (Google, compartilhamento) por idioma.
- ✅ **Fase 1 — Jornada de reserva (26/10/2026):** home, busca (roteiros e embarcações, filtros, mapa),
  página do roteiro (reserva, calendário, opcionais, compartilhar, conversa com o dono), página da
  embarcação, confirmação da reserva (cupom, termo de aceite, previsão do tempo), pagamento (Pix e
  cartão), login/cadastro, recuperar e redefinir senha, e a página Experiências. Detalhes:
  - Datas, horas e valores no costume de cada idioma (inglês: 10/30/2026, 2:00 PM, R$1,500); sempre em
    reais e no horário de Brasília.
  - **Previsão do tempo em inglês com °F, mph e polegadas**; em português e espanhol continua °C, km/h e mm.
  - Nomes de países do celular no idioma do site; mapas do Google com rótulos no idioma.
  - Assuntos sugeridos do chat com o dono no idioma do cliente — a mensagem chega ao dono nesse idioma
    (sem tradução no chat por enquanto).
  - Termo de aceite: texto jurídico em português; em inglês/espanhol, aviso de que a versão em português
    é a que vale. Botões, passos e mensagens do aceite traduzidos.
  - Ajustes de passagem: a linha do preço na confirmação mostra "Passeio" (antes aparecia "Diária" também no
    modelo Roteiro); a seção "Coleção de experiências" da home deixou de ter os 4 cartões fictícios que
    nunca apareciam.
  - Ainda em português nas telas desta fase: nomes de tipos de embarcação, comodidades, acessórios e
    equipamentos (Fase 4), campos da aba Vendas (Fase 3) e conteúdo do dono.
- ✅ **Fase 2 — Área logada (26/10/2026):** minha conta, minhas reservas (lista, detalhe com linha do tempo,
  valores, situação do pagamento e comprovante, cancelamento, avaliação, chat), minhas conversas, favoritos,
  notificações (página e sino do topo). Detalhes:
  - **Minha conta → "Idioma"**: nova seção com os três idiomas (mesmo efeito do seletor do topo); fora do
    português, avisa que os e-mails do Boatzy continuam em português.
  - **Notificações no idioma do cliente**: os avisos passam a guardar os dados (passeio, data, prazo, nº do
    pedido) e o texto é montado no idioma de quem lê, inclusive os que já existiam (migration
    `20261026b_notificacoes_dados.sql`, que também preenche os antigos). Enquanto a migration não for
    aplicada, as notificações aparecem no texto em português gravado, como antes.
  - Continuam em português: e-mails, o recado escrito pelo dono, as mensagens do chat, os cartões de
    "À venda" em Favoritos (Fase 3) e o comprovante da operadora (Asaas).
- ✅ **Fase 3 — Restante do site (26/10/2026):** vendas (busca na home, resultados, filtros, anúncio,
  conversa com o vendedor), os 5 artigos de passeios, Sobre, Central de Ajuda (perguntas e busca), Contato,
  Termos de Uso, Política de Privacidade e as páginas "não encontrada" e "algo deu errado" (antes eram as
  padrão do Next, em inglês). Detalhes:
  - **Páginas legais:** tradução de conveniência em inglês e espanhol, com aviso no topo de que a versão em
    português é a que vale. O texto em português não mudou, conferido palavra a palavra.
  - **Política de Privacidade:** a tabela de cookies ganhou o `NEXT_LOCALE` (idioma escolhido, necessário,
    1 ano), criado pela internacionalização. A data da política passou para 26/10/2026.
  - **Contato:** fora do português aparece o aviso "atendemos em português; mensagens em inglês ou espanhol
    são bem-vindas". O assunto continua chegando à equipe em português.
  - **Central de Ajuda:** as respostas em inglês e espanhol citam os botões com o mesmo texto da tela; a do
    painel do proprietário avisa que o painel é em português.
  - **Artigos de passeios:** a lista "Por que escolher o Boatzy" passou a ser única. Na Costa da Lagoa, um
    item ganhou a frase "Tudo na mão, sem precisar de mensagens extras.", igual aos outros artigos.
  - **Vendas:** faixas de valor no formato de cada idioma (R$ 450 mil / R$450K); a mensagem inicial ao
    vendedor sai no idioma do cliente.
  - Continua em português: nomes dos tipos de embarcação e das comodidades (Fase 4), o texto escrito pelo
    vendedor/dono e os e-mails.
- ✅ **Fase 4 — Nomes dos catálogos (26/10/2026):** tipos de embarcação, comodidades, acessórios e equipamentos
  de segurança aparecem em inglês e espanhol em todo o site (cards, detalhe do roteiro e da embarcação,
  filtros e busca, vendas, mapa, títulos e chips). Detalhes:
  - Os 75 itens que já existem entram traduzidos pela migration `20261027_catalogos_traducoes.sql`
    (espanhol latino-americano neutro).
  - **Admin → Cadastros Auxiliares:** cada item de acessórios, comodidades e equipamentos ganhou os campos
    opcionais "Inglês" e "Espanhol", e a lista avisa quando falta tradução. Item novo sem tradução continua
    aparecendo em português até o admin preencher — nada quebra.
  - Os tipos de embarcação (Bote, Catamarã, Iate, Lancha, Veleiro) não têm tela no admin; as traduções ficam
    na migration.
  - A busca continua usando o nome em português por baixo (links compartilhados funcionam em qualquer
    idioma); só o que aparece na tela muda. Listas e filtros são ordenados em ordem alfabética do idioma.
  - Painel do gestor e admin seguem em português.

**Pontos de atenção:**
- **CPF:** estrangeiro sem CPF cadastra-se e paga com cartão internacional informando país e documento
  oficial (ver "Pagamento de estrangeiros sem CPF"); o PIX continua exigindo CPF.
- Recomendada revisão das traduções por falante nativo (ao menos reserva e pagamento) antes de divulgar.

Detalhes técnicos: `SPEC.md` §94.

### 🚧 Pagamento de estrangeiros sem CPF (03/11/2026)

Turistas de fora do Brasil (argentinos, chilenos, uruguaios…) pagam a reserva sem CPF.

**Como funciona para o cliente:**
- No cadastro por e-mail, a opção **"Não tenho CPF (sou estrangeiro)"** esconde o campo CPF — não barra mais o cadastro.
- No pagamento, quando o cadastro não tem CPF, aparece **"Sou estrangeiro e não tenho CPF"** (já marcado para quem navega em inglês ou espanhol). Marcada, a pessoa informa só o **país** e o **número de um documento oficial** (passaporte, cédula, DNI… qualquer documento com foto). O documento fica salvo no cadastro para as próximas compras.
- Estrangeiro paga **somente com cartão de crédito/débito internacional**: o PIX exige CPF/CNPJ no Asaas e é escondido, com um aviso. Quem quiser PIX pode pagar "em nome de outra pessoa" (CPF de um brasileiro).
- Gestor e admin veem o documento estrangeiro (com o país) no lugar do CPF.

**Decisões:** o Asaas não tem campo para passaporte (só CPF/CNPJ), então o cliente é criado como pagador estrangeiro, sem documento, e o documento oficial é guardado só no Boatzy; validação do documento é só tamanho/caracteres (formato varia por país). Validado no sandbox em 03/11/2026.

**Pendente para produção:** liberação de "pagadores estrangeiros" no Asaas de produção (em andamento) e aplicar a migration `20261103_pagador_estrangeiro.sql`; confirmar com o Asaas taxas e risco de chargeback de cartão internacional. Edição do documento em "Minha conta" fica para depois.

Detalhes técnicos: `SPEC.md` §100.

## 10.x Feedback de carregamento em ações (05/11/2026) — Fase 1: site/front

**Problema:** com conexão lenta, o usuário clicava em botões que navegam/enviam e, sem resposta visual, clicava de novo enquanto o sistema já carregava.

**Solução (discreta, na identidade Boatzy):**
- **Barra de progresso no topo** (turquesa, 3 px) em qualquer clique em link interno, até a página trocar. Vale para todo o site.
- **Spinner no botão** + botão desabilitado (sem clique repetido) nas ações principais que navegam: **Solicitar reserva**, **Buscar** da home (passeios, embarcações e vendas) e **Falar com o dono** (login).
- Já tinham loader e foram mantidos: login/cadastro, recuperar/redefinir senha, contato, Minha conta, confirmar reserva, pagamento, login social, favoritos e cancelar reserva.
- Respeita "reduzir movimento": o giro vira pulso suave.

**Fase 2 — painel do gestor (`/painel`) (implementada):**
- Auditados os formulários, wizards em etapas e ações do painel. A maioria já tinha loader; foram corrigidos os pontos sem feedback:
  - **Duplo envio após salvar:** em cadastro/edição de embarcação, roteiro, anúncio de venda, item de catálogo e membro da equipe, o botão voltava ao normal depois do sucesso e só navegava ~1 s depois, permitindo salvar duas vezes. Agora o botão **segue com spinner e desabilitado até a página mudar**.
  - **Sair** (menu lateral e `SignOutLink`): spinner + botão desabilitado.
  - **Excluir item do catálogo**: spinner no ícone da lixeira durante a exclusão.
  - **Filtro de status das publicações**: spinner no filtro clicado enquanto a lista recarrega.
  - **Botões que levam a um formulário** (Novo item, Nova embarcação, Novo roteiro, Anunciar, Editar, Preço, Documento…): o ícone do próprio botão vira spinner enquanto a próxima tela carrega — no computador e no celular.
  - **Cancelar** dos formulários e ação do tutorial: acendem a barra de progresso no topo (navegação por botão, não por link).

## 10.y Equipe: membro estrangeiro, sem CPF (05/11/2026)

No cadastro de membro da equipe (marinheiro, capitão, auxiliar), o campo CPF ganhou a opção **"Estrangeiro — não tenho CPF"**. Marcada, o CPF some e o gestor informa **tipo de documento** (Passaporte ou Registro de Identificação), **país emissor** e **número**. O membro é salvo com um documento **ou** com CPF, nunca os dois.

- A lista de equipe mostra o documento ("Passaporte AB123456 · Argentina") no lugar do CPF e a busca encontra pelo número.
- O aviso de "cadastro incompleto" só aparece se faltar CPF **e** documento estrangeiro (ou o telefone).
- Mesmo documento + país não se repete na equipe do mesmo gestor.

**Também incluído:**
- **Telefone internacional:** para estrangeiro, o telefone aceita número de qualquer país (código do país + número); o brasileiro segue com DDD. Aparece formatado na lista de equipe, em "Minhas reservas" (quem vai atender) e no admin.
- **Wizard de documentos:** ao cadastrar um condutor novo a partir da habilitação, dá para marcar "Estrangeiro — não tem CPF" e informar passaporte/registro de identificação.
- **Admin:** a análise de documentação da embarcação mostra o documento estrangeiro do membro no lugar do CPF.

**Decisões:** a leitura automática da carteira (CHA) só preenche CPF quando o membro não é estrangeiro. Depende de aplicar a migration `20261105_equipe_documento_estrangeiro.sql`.

## 11. Não Incluído no MVP

- Chat em tempo real
- Seguro integrado
- Sistema de assinatura
- App mobile nativo
- Inteligência de recomendação

---

## 12. Roadmap Pós-MVP

- Multi-idioma no site (pt-BR principal, en-US, es) — planejado em 03/07/2026; **em andamento desde 26/10/2026** (ver a seção "Site multi-idioma"). Futuro, depois das fases atuais: tradução automática do conteúdo do proprietário, e-mails no idioma do cliente, endereços `/en` e `/es` para SEO internacional e valor de referência em dólar.
- Chat entre usuário e dono
- Sistema de favoritos
- Experiências personalizadas
- Seguro para locação
- App mobile (React Native)
- Sistema de reputação avançado
- **TODO — Home de volta aos rankings de avaliação:** quando houver avaliações suficientes, trocar
  "Novos Roteiros" / "Novas Embarcações" de volta para "Roteiros Mais Bem Avaliados" / "Embarcações
  Mais Bem Avaliadas" (ranking bayesiano, com troca por proximidade). Passo a passo no `TODO(avaliações)`
  de `FeaturedChartersSection` e `TopRatedSection` e em `SPEC.md` §69.
- **Documentos — próximos passos** (§6.14): aba **Manutenção** na mesma área (revisões, vistorias,
  troca de óleo, com vencimento); leitura do QR Code dos documentos digitais para validar autenticidade;
  se o OCR não bastar em fotos ruins, leitura em nuvem como reserva (ex.: Google Cloud Vision, 1.000
  leituras grátis/mês); avisar o admin de embarcação ativa sem TIE válido.
- **Relatório de atendimentos da equipe** (§6.13): a nível de gestor, quantos atendimentos cada
  membro (incluindo o próprio gestor) fez num determinado mês — `reserva_atendente ⨝ reserva`
  agrupado por membro. Modelo de dados já preparado (índice `reserva_atendente_membro_idx`).

---

## 13. Riscos

- Baixa oferta inicial (marketplace vazio)
- Complexidade regulatória
- Dependência de gateways de pagamento
- Sazonalidade do mercado

---

## 14. Hipóteses a Validar

- Usuários querem alugar embarcações via app
- Donos querem monetizar seus barcos
- Modelo de comissão é sustentável
- Existe recorrência de uso

---

## 15. Definição de MVP Validado

O MVP será considerado validado quando:

- ≥ 50 embarcações cadastradas  
- ≥ 100 reservas realizadas  
- ≥ 10 avaliações reais  
- Receita recorrente iniciada  

---

## Catálogo de extras — orientação de pacotes (04/11/2026) — implementado
- Problema: o cliente não escolhe quantidade de extras; o churrasco é pacote fechado sem indicação de pessoas/valor.
- Decisão: orientar o gestor a cadastrar pacotes pré-definidos (ex.: "Churrasco para 5 pessoas…" R$ 500; "…10 pessoas…" R$ 900), com pessoas, conteúdo e valor total na descrição.
- Entrega: modal na primeira visita ao Catálogo com "Não mostrar novamente", botão "Dicas de cadastro" para reabrir e dica nos formulários de novo/editar item.
- Fora de escopo: seletor de quantidade no front.

## Cortesias do passeio (06/11/2026) — implementado
- Na etapa **Informações** do roteiro (cadastro e edição, inclusive pelo admin), novo cartão **"Cortesias do passeio"**, logo após a Descrição: o gestor lista o que o passeio oferece sem custo extra (ex.: água potável, 5kg de gelo, carvão), em tags (Enter ou `;`), até 20 itens de 120 caracteres.
- No site, o bloco aparece **entre as especificações do roteiro e "Turbine seu passeio"**, no mesmo desenho das Regras a bordo, mas em verde suave com check. Some quando não há cortesias.
- Campo sensível da publicação: incluir/alterar cortesias de um roteiro aprovado o devolve para análise (remover todas não). A análise do admin mostra a linha "Cortesias do passeio".
- Decisão: a Descrição do roteiro continua na etapa Informações, então o cartão ficou logo após ela. Cópia entre roteiros fora do escopo.


## Revisão dos catálogos da embarcação (04/11/2026) — implementado, aplicar migration
- Problema: os catálogos de **Equipamentos de Segurança**, **Acessórios** e **Comodidades** tinham itens repetidos entre si (Caiaque, Churrasqueira, Wakeboard, Stand Up, Equipamento de Mergulho, Toldo, GPS, Salva-vidas), itens na categoria errada (brinquedos aquáticos em Comodidades; escada, plataforma e iluminação em Acessórios), nomes imprecisos ("Compasso", "Mapa Náutico", "Prancha") e lacunas (colete infantil, luzes de navegação, chuveiro, tomadas, jet ski…).
- Critério adotado (vale também para novos itens em Cadastros Auxiliares):
  - **Equipamentos de Segurança:** salvatagem, incêndio, sinalização de socorro, comunicação, navegação e instrumentos, fundeio/reboque, esgotamento, primeiros socorros e detectores.
  - **Acessórios:** itens móveis de lazer e atividade — brinquedos e esportes aquáticos, mergulho, pesca e itens avulsos levados no passeio (cooler, caixa de som portátil, cadeira de praia, guarda-sol).
  - **Comodidades a bordo:** estrutura e conforto da embarcação — climatização, banheiro e chuveiro, cozinha e eletrodomésticos, entretenimento fixo, áreas (deck, flybridge, salão), escada e plataforma de banho, energia e enxoval (toalhas, roupa de cama).
- Resultado: segurança 20 → 33 itens, acessórios 20 → 29, comodidades 30 → 37; nenhum nome repetido entre os catálogos; todos com nome em inglês e espanhol.
- Sem perda de dado: as marcações das embarcações foram levadas para o item certo; quando a embarcação já tinha o item na outra categoria, ficou uma marcação só (11 casos). Itens só renomeados mantêm o mesmo cadastro, então filtros da busca já salvos continuam valendo.
- Excluídos por não terem uso nem lugar no catálogo: "Prancha" (genérico) e "Mesa de Ping Pong".
- No site, o bloco "O que esta embarcação possui" ganhou ícones para os itens novos.
- **Implantação:** aplicar a migration `20261107_revisao_catalogos_embarcacao.sql` no Supabase (idempotente). Detalhes: SPEC §17.3.

## Salvamento automático dos cadastros de embarcação e roteiro (04/11/2026) — implementado
- **Problema:** nos testes, gestores (principalmente no celular) apertavam o voltar do navegador ou fechavam a aba no meio do cadastro e perdiam tudo o que tinham preenchido, inclusive fotos e documentos.
- **Voltar = etapa anterior:** em Embarcação e Roteiro (cadastro e edição), o voltar do navegador/celular agora volta para a etapa anterior do cadastro, em vez de sair da página. Depois de enviar, o voltar não reabre um formulário vazio.
- **Rascunho automático neste aparelho:** tudo o que é preenchido (campos, fotos, documentos TIE/DPEM, preços, disponibilidade, paradas, extras e a etapa onde o gestor estava) é guardado automaticamente no próprio navegador, sem gastar internet. O rodapé mostra "Rascunho salvo neste aparelho · 14:32".
  - **Cadastro novo:** ao voltar, o formulário reabre de onde o gestor parou, com o aviso "Continuamos de onde você parou" e a opção "Começar do zero" (com confirmação).
  - **Edição:** as alterações não salvas voltam com o aviso "Recuperamos alterações que você ainda não tinha salvado" e a opção "Descartar alterações". Se a embarcação/roteiro mudou depois do rascunho (em outro aparelho ou pela equipe Boatzy), o gestor escolhe entre "Usar minhas alterações" e "Descartar e ver a versão atual".
  - **Listagens** de Embarcações e Roteiros mostram "Cadastro não concluído" / "Alterações não salvas" com "Continuar" e "Descartar".
  - **Envio interrompido** depois de a embarcação/roteiro já ter sido criado: o formulário avisa e leva à edição, sem duplicar o cadastro. Fotos que já tinham subido não sobem de novo.
- **Decisões:**
  - O rascunho fica só no aparelho/navegador onde foi feito: não continua em outro aparelho. Sincronizar pelo servidor ficou fora do escopo (exigiria subir as fotos na hora e limpar as abandonadas).
  - Na edição, a restauração é automática, com "Descartar alterações" em destaque. O plano previa perguntar antes, mas perguntar deixaria as novas alterações sem proteção enquanto o gestor não respondesse. Só há pergunta quando os dados mudaram no servidor.
  - Rascunhos são apagados ao enviar com sucesso, ao sair da conta (há documentos com dados pessoais) e depois de 30 dias.
  - Sem espaço no aparelho para as fotos, o texto é guardado e o rodapé avisa "Rascunho salvo sem as fotos". Nesse caso, fechar a aba pede confirmação.
- **Pendente:** testar em iPhone (Safari) e Android (Chrome) reais. Detalhes técnicos: SPEC §107.

## Diagnóstico do cadastro de cliente (22/11/2026)
- **Status:** logs de diagnóstico implementados (SPEC §108) para investigar falha no cadastro por e-mail/senha, e para validar Google, Facebook, Apple e cadastro direto.
- Sem mudança de escopo ou de comportamento para o usuário. A causa raiz ainda será confirmada com os logs.

## Parceiros e indicação na reserva (08/12/2026) — Fases 1 e 2 implementadas, aplicar as migrations 20261208 (aplicada) e 20261209

**Objetivo:** permitir que parceiros indiquem clientes ao Boatzy e, no futuro (Fase 2), recebam comissão por reserva. O cliente informa a origem ao solicitar a reserva; o admin cadastra os parceiros.

**Site — seção "Indicação" (opcional)** em `/reservas/novo`: bloco separado, logo abaixo do card de valores/cupom, em tom turquesa para não se confundir com o cupom, com o texto "Conte-nos como conheceu o Boatzy. Se foi através de algum parceiro, selecione o item abaixo e insira o código do parceiro." Combobox: *Selecione · Parceiro Boatzy · Instagram · Facebook · Google · Outro*.
- *Parceiro Boatzy*: abre o campo do código; ao completar (ou sair do campo/Enter) o código é conferido e aparece "Parceiro encontrado" com check, ou "Parceiro não encontrado". Nenhum dado do parceiro é exibido ao cliente.
- *Instagram / Facebook / Google*: só registra. *Outro*: texto livre (até 120 caracteres, pode ficar vazio).
- O campo é opcional; se escolher "Parceiro Boatzy", o código é obrigatório para enviar.
- Regras: código inexistente ou de parceiro desativado é recusado; **ninguém pode usar o próprio código** (conta vinculada ao parceiro, ou marinheiro vinculado com conta); 5 códigos inválidos seguidos bloqueiam por 15 minutos.
- Traduzido em pt-BR, en-US e es.

**Admin — menu PARCEIROS** (`/administrator/parceiros`): lista com busca (nome/código), filtro de status, ordenação e paginação; cadastro, edição, ativar/desativar e exclusão.
- Campos: nome; vínculo opcional com um **gestor** e/ou **marinheiro** (escolher o marinheiro já seleciona o gestor dono dele); **comissão** — taxa fixa em R$ (padrão) ou porcentagem; **Pix** (tipo de chave, chave, titular, CPF/CNPJ — opcional agora, necessário para pagar); observação.
- **Código** gerado pelo sistema: 6 caracteres curtos, sem vogais e sem 0/1 (não forma palavras e não confunde), único no sistema inteiro (inclusive contra códigos de cupom) e **imutável**.
- Desativar: o código deixa de valer para novas reservas; indicações antigas permanecem. Excluir: só parceiro nunca usado e sem cupom vinculado.
- A reserva no admin (`/administrator/reservas/[id]`) mostra a origem da indicação e o parceiro.
- Toda alteração é auditada (`financeiro_auditoria`); a chave Pix vai mascarada.

**Regra de comissão (decidida, ainda não calculada):** a comissão do parceiro é um **custo descontado da comissão do Boatzy** na reserva — não sai do valor do gestor. Tipo **fixa** (R$ por reserva, padrão) ou **porcentagem**, e a porcentagem **incide sobre a comissão do Boatzy na reserva** (não sobre o valor do passeio nem do gestor) — isso aparece explícito nos formulários, com exemplo numérico. Existe uma **comissão padrão global** (Financeiro → Configurações → "Comissão padrão de parceiros") que vale para o parceiro sem comissão própria; sem padrão e sem valor próprio, o parceiro aparece como "Definir". Só o admin vê parceiros e comissões (gestor/marinheiro não). Quando a comissão do Boatzy for menor que a do parceiro, o admin deve ser avisado.

**Fase 2 — comissão, alerta e pagamento (implementada em 08/12/2026, aplicar migration `20261209_comissao_parceiro.sql`):**
- **Só para reservas novas:** a regra de comissão (do parceiro, ou o padrão global quando ele não tem) é **congelada na reserva** no momento do pedido; reservas anteriores à migration não geram comissão.
- **Base de cálculo:** comissão do Boatzy = comissão cobrada na reserva − desconto do cupom (a tarifa do gateway **não** é abatida). Fixa: valor em R$; percentual: % dessa base.
- **Liberação:** igual ao repasse ao gestor (pagamento liquidado + passeio realizado + carência). Reserva cancelada/recusada/expirada ou em disputa fica **retida**; pagamento devolvido ao cliente vira **cancelada**.
- **Alerta:** se a comissão do parceiro for maior que a do Boatzy, a comissão é marcada "acima da comissão" (faixa de alerta em Financeiro → Parceiros e confirmação obrigatória antes de pagar). Parceiro sem regra e sem padrão global fica "sem regra" (nada é pago até definir).
- **Autoindicação:** a comissão é gerada **bloqueada** (cliente = parceiro, ou gestor dono do passeio = vínculo do parceiro) e não pode ser paga.
- **Financeiro → aba "Parceiros":** indicadores (a pagar agora, aguardando, atenção, pago no mês); abas *A pagar* (por parceiro, com Pix à vista, seleção de comissões e **registro de pagamento com comprovante**), *Aguardando*, *Atenção* e *Pagamentos* (anexar/abrir comprovante, cancelar com motivo, que estorna o lançamento). O admin pode **ajustar o valor** de uma comissão ainda não paga (motivo obrigatório, auditado).
- **Aviso nos relatórios de repasse:** as telas Repasses e Relatórios mostram um aviso fixo "Não esqueça dos parceiros", com o valor já liberado e atalho para a aba Parceiros.
- Lista de parceiros ganhou a coluna **A pagar**. Contabilidade: ao pagar, D 3.1.04 Comissões de parceiros / C 1.1.02 Banco; o cancelamento lança o estorno. Comprovantes só o admin abre.
- **Fase 3 (pendente):** decidir se cupom ligado a parceiro atribui a indicação; página do gestor com o próprio código (se desejado).

## Admin responsivo (08/12/2026) — implementado
O menu lateral do admin passou a rolar por dentro (logo e "Sair" sempre visíveis, mesmo em telas baixas) e, em telas menores que 1024px, vira uma gaveta aberta por um botão de menu no cabeçalho (fecha ao escolher um item, no Esc ou tocando fora). Detalhes em SPEC §115.


## Painel do gestor — reserva pendente (08/12/2026) — implementado
- O botão de aceitar/cancelar a reserva trava imediatamente ao clique e mostra "Enviando…", evitando cliques repetidos enquanto a tela atualiza.
- O gestor pode **conversar com o cliente antes de aceitar ou cancelar**: botão "Conversar com o cliente" no card Cliente da reserva (chat interno do site). Detalhes em SPEC §117.

## Painel do gestor — calendário com filtro de status (08/12/2026) — implementado
No calendário de Agendamentos o gestor escolhe quais status ver, com o total de cada um no mês exibido. Padrão: Pendente, Aguardando pagamento e Confirmada; Recusada, Cancelada, Concluída e Pagamento expirado só aparecem se marcados. A legenda subiu para o topo e é o próprio filtro (SPEC §118).

## Painel do gestor — Equipe com cadastro em página própria (08/12/2026) — implementado
A tela Equipe mostra só os cards dos membros e o botão "Novo membro"; cadastrar e editar acontecem em páginas próprias (SPEC §119).

## Admin — Taxas com abas e comissão de parceiros centralizada (08/12/2026) — implementado
Em Taxas, a gestão fica em duas abas: "Taxa de Gestores" e "Taxas de Parceiros" (comissão padrão + comissão aplicada a cada parceiro). Financeiro → Configurações só mostra um resumo e o atalho (SPEC §120).

## Admin — vínculo do parceiro com busca (08/12/2026) — implementado
No cadastro/edição de parceiro, gestor e marinheiro são escolhidos por um campo de busca com sugestões (otimizado para muitos registros), em vez de uma lista completa (SPEC §121).

## Painel da equipe — marinheiro vê e responde as reservas das suas embarcações (09/12/2026) — implementado
Quem está na equipe de um gestor e tem a **conta vinculada** ao cadastro pode entrar no painel com o próprio login e
acompanhar as reservas das embarcações em que trabalha. O gestor continua com acesso exclusivo a valores, pagamentos,
cobranças, chat, relatórios e cadastros.

**Como funciona**
- Na ficha do membro (Equipe → editar), o gestor vincula a conta (busca por **e-mail completo ou CPF completo**) e
  marca **"Permitir acesso ao painel da equipe"**. A pessoa recebe um convite (sino do site + e-mail) e precisa
  **aceitar**; pode recusar ou, depois, sair da equipe — o gestor é avisado. Vínculos feitos antes desta versão ficam
  sem acesso até o gestor liberar.
- O membro vê, em **Painel → Reservas** (`/painel/atendimentos`), calendário e lista com **todos os status** das
  reservas das embarcações vinculadas a ele e das em que foi escalado, de **90 dias atrás em diante**, com filtros por
  gestor e embarcação e o selo "Você está escalado".
- **Pode aceitar ou recusar solicitações** (escolhendo quem atende). A reserva registra **quem respondeu** (nome e se
  foi a equipe) e o gestor recebe um aviso. Com preço "a combinar" e cobrança online, só o gestor aceita (o valor é
  dele); a equipe pode recusar.
- **Nome e telefone do cliente só aparecem depois do pagamento** (ou da confirmação, quando não há cobrança online),
  para evitar acerto fora da plataforma. E-mail e documento do cliente nunca aparecem para a equipe.
- O acesso acompanha o cadastro: desativar o membro, desvincular a conta, desligar o acesso ou tirar a embarcação
  corta o acesso na hora.
- Quem é gestor e também trabalha na equipe de outro gestor alterna entre "Meu painel" e "Painel da equipe".
- No site, quem é só da equipe vê o botão "Painel da equipe" no topo.

**Fase 2 (pendente):** registro de visualizações (quem abriu qual reserva) e aviso ao membro quando for escalado.
Detalhes técnicos em SPEC §122.


## SEO e exposição em buscadores e redes sociais (09/12/2026) — implementado
O site passa a ser preparado para aparecer no Google/Bing e ser bem compartilhado no Facebook, Instagram e WhatsApp,
com foco em **"passeio de lancha em Florianópolis"**, **"passeio de lancha em Santa Catarina"**, "passeios de lancha",
"lanchas em Floripa", "diversão em Floripa" e "aluguel de lancha Florianópolis".

**O que entrou**
- **Páginas-pilar** `boatzy.app/passeio-de-lancha/florianopolis` e `/passeio-de-lancha/santa-catarina`: texto sobre o
  passeio, passeios disponíveis (do catálogo, sempre atualizados), menor preço "a partir de", como reservar, guias
  de destino, perguntas frequentes e chamada para a busca — nos três idiomas.
- **Home**: título "Passeio de Lancha em Florianópolis | Boatzy", H1 com o termo principal e um bloco de texto com
  links para as páginas-pilar e os guias. Rodapé com links para as páginas-pilar.
- **Cada passeio, embarcação, anúncio e operador** com título, descrição e imagem próprios no Google e no
  compartilhamento (foto principal da lancha). Passeios com preço e estrelas (dados estruturados) para o Google
  mostrar no resultado.
- **Guias de destino** (`/passeios/*`) com título focado na busca ("Passeio de Lancha na Ilha do Campeche…"), imagem
  de compartilhamento leve e, ao final, os passeios reais daquele destino. *Desde 18/12/2026 são matérias editáveis
  no admin, com SEO ampliado (§6.19).*
- `sitemap.xml` (atualizado a cada hora com o catálogo), `robots.txt`, área logada fora dos buscadores, endereço
  canônico `boatzy.app` (sem www).
- Robôs de busca e de redes sociais sempre recebem a versão em português.
- Ícones de redes sociais do rodapé deixam de ser links vazios: aparecem quando a URL do perfil for configurada.
  **Instagram (@boatzy.app) e Facebook ativos desde 09/12/2026**, abrindo em nova aba.
- **Favicon novo** (aba do navegador, atalho no celular e resultado do Google): o "B" com lancha e ondas em degradê azul.
- **Logos novos (09/12/2026):** topo da landing do `/painel` em creme; rodapé do site em branco com a esteira em degradê;
  administração (`/administrator`): amarelo na foto do login e no menu lateral (este dentro de uma placa marinho); acima
  do formulário de login, ícone quadrado + nome em degradê azul.

**Pendências fora do código (responsável: dono do produto)**: Search Console + envio do sitemap, Perfil da Empresa no
Google, verificação de domínio na Meta, perfis sociais configurados nas variáveis, redirect www → apex como 308 na
Vercel, coleta de avaliações e produção de conteúdo contínua. **Futuro:** endereços `/en` e `/es` com hreflang
(SEO internacional), slugs legíveis nos passeios (`/roteiros/passeio-ilha-do-campeche-…`). Detalhes em SPEC §123.
