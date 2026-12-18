# Política de cancelamento e remarcação no site (R04 + R19)

**Contexto:** cada embarcação tem uma política de cancelamento, e todos os passeios vinculados a ela usam essa
política. O gestor pode escolher uma política diferente para um passeio específico. As políticas são cadastradas e
mantidas no admin: começamos com três (Flexível, Moderada e Rígida), e o admin pode criar outras com as mesmas
regras. O texto jurídico final ainda vem do advogado (A22 e A23); os percentuais das três políticas iniciais não mudam.

> Status em 17/12/2026: **Fases A, B e C (C1 a C4) implementadas e commitadas** (último commit: `3c5f0e8`,
> "complemento cancelamento"). Próxima: **Fase D (remarcação e Garantia Clima)**. Para retomar, comece pela seção
> **"Onde paramos"** logo abaixo: o que está pronto, o que falta para ir ao ar, as decisões em aberto e o que falta fazer.

## Onde paramos (para retomar)

### 1) O que está pronto

| Fase | O que faz | Migration | Técnico |
|---|---|---|---|
| **A** | Políticas no admin (versões, traduções, simulador), calendário de pico, conferência dos 36 pés, política na embarcação e no passeio, política congelada na reserva, horário de saída obrigatório | `20261217_politicas_cancelamento.sql` | SPEC §125 |
| **B** | Política em todas as telas (busca, anúncio, reserva, pagamento, Minhas reservas, painel), página `/politica-de-cancelamento`, FAQ, e-mails; aceite obrigatório na solicitação | `20261218_aceite_politica_reserva.sql` | SPEC §126 |
| **C1** | Cliente cancela reserva paga com prévia do valor; reembolso gravado junto com o cancelamento; fila no admin; chave Desligado/Teste/Ligado | `20261219_cancelamento_reembolso.sql` | SPEC §127 |
| **C2** | Estorno automático (cartão pela Pagar.me, Pix pela API do Asaas), novas tentativas, e-mail aos admins, fila "Precisam de ação" | `20261220_reembolso_automatico.sql` | SPEC §128 |
| **C3** | Repasse da parte do gestor, estorno contábil, comissão de parceiro proporcional, relatórios e conciliação | `20261221_cancelamento_repasse_contabil.sql` | SPEC §129 |
| **C4** | Gestor e equipe cancelam (100% ao cliente), suporte cancela em nome do cliente ou do gestor, clima (100%), "Cliente não compareceu", avisos por quem cancelou | `20261222_cancelamento_gestor_suporte.sql` | SPEC §130 |

Produto: PRD §6.18. Validação de cada fase: `tsc`, `eslint`, checagem de traduções, `next build` e as migrations
testadas num Postgres em memória (PGlite). Os scripts desses testes ficaram numa pasta temporária, fora do repositório.

**Como funciona hoje, com a chave Desligada (padrão):**
- O cliente cancela pelo site só a reserva sem pagamento (pendente ou aguardando pagamento), como antes.
- Gestor e equipe cancelam pelo painel a reserva aguardando pagamento e a confirmada sem pagamento pelo Boatzy.
  Reserva paga: o painel manda falar com o suporte.
- O suporte cancela qualquer reserva (pendente, aguardando pagamento, confirmada ou concluída) em Admin → reserva,
  com estorno automático. Não depende da chave.
- "Cliente não compareceu" já funciona no painel do gestor e da equipe.

**Onde está o código:**
- `src/lib/cancelamento/`:
  - Regras puras: `regras.ts` (faixas, prazos, janela do não comparecimento), `reembolso.ts` (cálculo),
    `publico.ts` e `descricao.ts` (textos da política), `rotulos.ts` (quem cancelou).
  - Servidor: `server.ts` (política efetiva e congelada), `cancelar.ts` (núcleo do cancelamento e do cliente),
    `painel.ts` (gestor, equipe e não comparecimento), `suporte.ts` (admin), `estorno.ts` e `reembolso-gateway.ts`
    (estorno no gateway), `contabil.ts` (efeitos no financeiro), `reembolsos-admin.ts` (fila).
- Telas:
  - Cliente: `src/app/minhas-reservas/`.
  - Painel: `src/app/painel/(gestao)/agendamentos/[id]` (gestor) e `src/app/painel/(equipe)/atendimentos/[id]`
    (equipe); componentes em `src/components/painel/cancelamento/`.
  - Admin: `src/app/administrator/(admin)/cancelamento/` (políticas, pico, conferências, reembolsos) e
    `src/app/administrator/(admin)/reservas/[id]` (cancelamento pelo suporte).
- Job: `src/app/api/cron/pagamentos/route.ts` (novas tentativas de estorno e efeitos no financeiro).

### 2) Para ir ao ar (checklist)

- [ ] **Migrations no Supabase, nesta ordem:** 20261217 (aplicada em 17/12/2026) → 20261218 → 20261219 → 20261220 →
  20261221 → 20261222. Sem a 20261222, o cancelamento pelo painel e pelo suporte falha. Para ver quais já estão no
  banco (SQL Editor):

  ```sql
  SELECT '20261217' AS migration, to_regclass('public.politica_cancelamento') IS NOT NULL AS aplicada
  UNION ALL SELECT '20261218', EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reserva' AND column_name = 'politica_aceite_ip')
  UNION ALL SELECT '20261219', to_regclass('public.reembolso') IS NOT NULL
  UNION ALL SELECT '20261220', EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reembolso' AND column_name = 'proxima_tentativa_em')
  UNION ALL SELECT '20261221', EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'comissao_parceiro' AND column_name = 'reembolso_id')
  UNION ALL SELECT '20261222', EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reserva' AND column_name = 'cancelada_por_nome');
  ```
- [ ] Deploy do código depois das migrations.
- [ ] **Asaas:** em Admin → Financeiro → Integração, clicar em **Atualizar eventos** do webhook (passa a receber
  `PAYMENT_REFUND_DENIED`, estorno negado).
- [ ] **cron-job.org:** job a cada 15 min, `GET https://boatzy.app/api/cron/pagamentos` (sem www), com o header
  `Authorization: Bearer <CRON_SECRET>`. Conferir se já existe; a Vercel roda só 1 vez por dia.
- [ ] **Texto jurídico final** da política (advogado, A22 e A23) publicado no Termos. É condição para ligar (D16).
- [ ] **Contador:** validar o estorno contábil (contas 2.1.01, 4.1.01, 4.1.02, 3.1.02 e 3.1.05; competência no mês
  do passeio, caixa no dia do reembolso).
- [ ] **Chave em Teste** (Admin → Cancelamento → Reembolsos) e teste ponta a ponta. No modo Teste, o cancelamento
  de reserva paga só aparece para contas que também são admin, tanto no papel de cliente quanto no de gestor.
  - Cliente cancela reserva paga no Pix e no cartão: na faixa de 100%, na de 50%, na de 0% e dentro das 24 h de
    arrependimento.
  - Gestor cancela reserva paga (cliente recebe 100%). Equipe cancela sem ver valores, e o gestor é avisado com o
    nome do membro.
  - Suporte cancela a pedido do cliente (pela política, integral e com percentual), a pedido do gestor e por clima.
  - Conferir em cada caso: estorno no gateway, fila de reembolsos, repasse do gestor, lançamento no razão, comissão
    de parceiro, e-mails e sino nos 3 idiomas.
  - "Cliente não compareceu": marcar depois de 30 min da saída, desfazer e conferir no admin.
  - Marcar os "Critérios de aceite" (mais abaixo) que passarem.
- [ ] **Chave em Ligado.**

### 3) Decisões em aberto

- **Da Fase C4:** implementadas com uma escolha padrão, falta confirmar (D28 a D35 na tabela de Decisões, no fim).
- **Da Fase D:** D18, D19, D20, D21 e a parte de remarcação da D24 (quem responde ao pedido: só o gestor ou também a
  equipe).
- **Da Fase E:** G06 (multa do dono), A22 e A23 (texto jurídico) e o formato do crédito (D5).

### 4) O que falta fazer

**Fase D — Remarcação** (próxima; mexe em dinheiro)
- Cliente: botão "Pedir remarcação" em Minhas reservas, com as datas livres do barco e a diferença de preço antes de
  confirmar. Uma remarcação por reserva, exceto por clima (item 5).
- Dono: aviso com Aceitar e Recusar e o prazo de 24 h visível. O pedido expira sozinho (job no cron-job.org mais a
  verificação ao abrir a tela).
- Diferença de preço: a mais é cobrada no aceite, e a data só muda depois do pagamento; a menos é devolvida (D18).
- Recusa ou expiração: o cliente pode cancelar pela data do pedido (D19).
- Remarcação para data de pico reaplica a Rígida, mostrada antes de confirmar (D20).
- **Garantia Clima completa:** depois que o suporte marca "clima", o cliente escolhe entre remarcar (opção mostrada
  primeiro) e reembolso integral. São 7 dias para escolher; sem escolha, reembolso automático (D21). Hoje o suporte
  só cancela com 100%.
- Na nova data: recalcular e gravar as datas-limite da política; lembretes D-1/H-3 com a data na chave.
- Admin: histórico de remarcações na reserva.
- Modelo previsto: tabela `reserva_remarcacao` (seção B do plano de implementação).

**Fase E — Depois**
- Multa do dono que cancela (G06): 0%, 10% ou 20% (mínimo R$ 150), descontada dos próximos repasses, só depois do
  advogado. Hoje o botão do gestor só avisa e devolve 100% ao cliente.
- Opção de crédito na plataforma (D5).
- Texto jurídico final (A22 e A23).

**Itens soltos (sem fase definida)**
- Reembolso de opcional não fornecido (itens 4 e 9): devolver 100% do opcional sem cancelar a reserva.
- Bloquear texto próprio sobre cancelamento na descrição do anúncio, nas regras a bordo, nas cortesias e no assistente
  de descrição (item 8).
- `/painel/receitas` ainda não soma a parte que o gestor recebe de reservas canceladas (ela aparece nos repasses).
- Cartão parcelado no Asaas: o estorno continua manual.
- Avisos por WhatsApp (os templates precisam de aprovação da Meta).

### 5) Como retomar

1. Ler esta seção e o PRD §6.18. Os detalhes técnicos estão no SPEC §125 a §130.
2. Conferir o checklist "Para ir ao ar": migrations aplicadas, chave e cron.
3. Responder as decisões em aberto (D18 a D21, D24 na remarcação e D28 a D35).
4. Pedir "vamos para a Fase D". O desenho da remarcação está nas seções B, C e D do plano de implementação.
---

## 1. As políticas

Prazos contados a partir do **horário de início do passeio**, no fuso de Florianópolis (America/Sao_Paulo);
percentual sobre o **valor pago pelo cliente**.

| Política | Reembolso |
|---|---|
| Flexível | 100% até 24h antes · 50% com menos de 24h |
| Moderada (**padrão**) | 100% até 7 dias antes · 50% de 7 dias a 48h · 0% com menos de 48h · **sem opção de crédito** |
| Rígida | 100% até 14 dias antes · 50% de 14 a 7 dias · 0% com menos de 7 dias |

**A descrição é a própria regra.** Cada política tem:

- **Título** (ex.: "Moderada");
- **Descrição (regra):** descreve exatamente como o reembolso é calculado. A política é cadastrada como **faixas**
  (antecedência mínima → percentual) e a descrição é montada a partir delas — não é texto livre;
- **Descrição para o usuário do site:** texto livre, mais claro para o cliente final (pode começar como cópia da
  regra). É o que aparece no site, nos três idiomas; sem tradução, o site mostra a regra no idioma.

Como as faixas funcionam:

- Cada faixa vale a partir de uma antecedência mínima. Ex.: na Moderada, cancelar com 7 dias ou mais de
  antecedência → 100%; entre 7 dias e 48h → 50%; com menos de 48h → 0%.
- O limite é inclusivo: cancelar com exatamente 7 dias de antecedência ainda cai na faixa de 100%.
- A última faixa vale também depois do início do passeio (não comparecimento, item 3).

Em faixas (antecedência mínima em horas → %):

| Política | Faixas |
|---|---|
| Flexível | 24h → 100% · 0h → 50% |
| Moderada | 168h → 100% · 48h → 50% · 0h → 0% |
| Rígida | 336h → 100% · 168h → 50% · 0h → 0% |

## 1.1 Políticas gerenciadas no admin

O admin cadastra políticas novas e mantém as existentes, seguindo a mesma dinâmica das três iniciais:

- **Título** (pt-BR, com tradução em inglês e espanhol) e **faixas** (antecedência mínima + percentual). A
  descrição (regra) é gerada a partir das faixas e das opções abaixo, com pré-visualização nos três idiomas e um
  simulador (escolhe uma data e vê as datas-limite).
- **Descrição para o usuário do site** (pt-BR, inglês e espanhol), editável, pré-preenchida com a regra.
- **Opções de regra** que hoje aparecem nas três políticas:
  - **Arrependimento de 24h** (item 3): janela após o pagamento (24h) e antecedência mínima exigida para valer
    (48h; 7 dias na Rígida);
  - **Requisito de comprimento** da embarcação (Rígida: 36 pés ou mais);
  - **Liberada em datas de pico** para qualquer embarcação (Rígida);
  - **Opção de crédito** (crédito na plataforma em vez de reembolso — a Moderada não tem; o crédito em si é uma
    fase futura, D5).
- **Padrão:** uma política é a padrão (Moderada), pré-selecionada no cadastro de embarcação nova.
- **Ativa / inativa** e **ordem** de exibição.
- **Versões:** alterar as regras ou os textos de uma política gera uma nova versão. Reservas já feitas guardam a
  versão aceita (item 6); as novas usam a vigente.

## 2. Atribuição: embarcação e passeio

- A política é escolhida **na embarcação**. Todos os passeios vinculados a ela usam essa política.
- O gestor pode marcar, em um passeio, **"usar outra política para este passeio"** e escolher uma diferente.
- Passeio sem embarcação vinculada escolhe a própria política (padrão: a política padrão).
- Trocar a política da embarcação muda a dos passeios que herdam (não a dos que têm política própria) — e só para
  reservas novas (item 5). A tela avisa quantos passeios serão afetados.

## 3. Quem pode usar a Rígida (requisitos)

- Barco com **36 pés ou mais** pode usar a Rígida em todos os passeios. O comprimento é conferido pelo documento da
  embarcação.
- Qualquer barco pode usar a Rígida **só nas datas de pico**, se o dono ligar a opção "Usar a Rígida nas datas de
  pico".
- Abaixo de 36 pés, a Rígida aparece desabilitada, com a explicação: "Disponível para barcos a partir de 36 pés ou
  em datas de pico."
- **Calendário de pico** no admin, editável pela Gabi, com nome, início e fim de cada período. Inicial: Réveillon,
  Carnaval e Semana Santa, no máximo cerca de 20 dias por ano. Mudanças no calendário não afetam reservas já
  feitas.
- Com políticas criadas no admin, esses dois requisitos viram opções da política (item 1.1).

## 4. Regras que valem acima de qualquer política

- **24h grátis (arrependimento):** o cliente recebe 100% se cancelar em até 24h depois do pagamento, desde que
  faltem pelo menos 48h para o passeio (7 dias na Rígida).
- **Garantia Clima** (nome provisório): o suporte marca a reserva como "cancelada por clima ou autoridade". O
  cliente então escolhe entre reembolso integral e remarcação, e a remarcação aparece primeiro. Nesse caso, a
  remarcação não depende do aceite do dono.
- **Dono/gestor cancela:** o cliente recebe 100%.
- **Não comparecimento:** tolerância de 30 min; depois disso, vale a última faixa da política.
- **Opcionais não fornecidos:** 100% de devolução. A taxa do Boatzy cai na mesma proporção do reembolso.

## 5. Pedir remarcação (qualquer política)

- Botão "Pedir remarcação" em "Minhas reservas": o cliente escolhe a nova data entre as disponíveis do barco.
- O pedido não cancela nem altera a reserva original até o dono aceitar.
- O dono recebe um aviso e tem 24h para aceitar ou recusar. Sem resposta, o pedido expira e o cliente é avisado.
- Se o dono recusar ou o pedido expirar, o cliente mantém a reserva ou cancela pela tabela. O reembolso é calculado
  pela data e hora do pedido de remarcação.
- Se houver diferença de preço, ela aparece antes de confirmar: o cliente paga a mais ou recebe a diferença.
- Uma remarcação por reserva. Na nova data, as datas-limite de cancelamento são recalculadas e gravadas na reserva.

## 6. Política congelada na reserva

- A reserva guarda a política aplicada (e a versão dela), a versão do texto jurídico e as datas-limite já
  calculadas.
- Se o dono trocar a política (da embarcação ou do passeio), ou se o admin alterar as regras da política, a
  mudança vale só para reservas novas. A tela de edição precisa avisar o dono disso.

## 7. Onde mostrar para o cliente

- [x] Card na busca: selo "Cancelamento grátis" quando a data ainda permitir.
- [x] Topo do anúncio: nome da política e uma frase ("Moderada: reembolso integral até 7 dias antes").
- [x] Caixa de reserva, depois que o cliente escolhe a data: "Cancelamento grátis até 13/12, 09h". Em data de pico,
  mostrar também: "Data de pico: vale a política Rígida."
- [x] Seção "Política de cancelamento" no anúncio: as faixas com datas reais, as 24h grátis, a Garantia Clima e o
  link para a política completa.
- [x] Resumo antes do pagamento: a mesma informação, mais o aceite da política, que o contrato exige. *(Fase B: o
  aceite fica na solicitação, que é quando a política é congelada; o pagamento mostra o resumo.)*
- [ ] Confirmação, e-mail e "Minhas reservas": política e datas. O botão "Cancelar" mostra o valor a devolver antes
  de confirmar, e ao lado fica o botão "Pedir remarcação". *(Fase B: política e datas ✅; C1: "Cancelar reserva" com o
  valor a devolver ✅, atrás da chave do admin; Pedir remarcação na Fase D.)*
- [x] Página pública /politica-de-cancelamento e Central de Ajuda.

## 8. Onde mostrar para o dono

- [x] Cadastro e edição da **embarcação**: seletor das políticas ativas, com a padrão (Moderada) pré-selecionada e
  a descrição de cada uma.
- [x] Cadastro e edição do **passeio**: "Usar a política da embarcação (nome)" ou escolher outra para este passeio.
- [x] Opção "Rígida nas datas de pico", na embarcação (herdada pelos passeios) ou no calendário.
- [x] Na solicitação e no painel da reserva: a política da reserva e quanto o dono recebe em cada faixa se o
  cliente cancelar. *(Base: D17 recomendada — retido proporcional.)*
- [ ] Pedido de remarcação: aviso com a nova data, a diferença de preço e os botões Aceitar e Recusar, com o prazo
  de 24h visível.
- [ ] Botão "Cancelar reserva" do dono: aviso das consequências antes de confirmar. A multa só entra depois que o
  advogado confirmar (G06): 0% com mais de 30 dias, 10% de 7 a 30 dias, 20% (mínimo R$ 150) com menos de 7 dias,
  descontada dos próximos repasses. *(C4 ✅: botão no painel do gestor e da equipe, com o valor que volta ao cliente
  (100%), o que o dono deixa de receber, motivo obrigatório e confirmação de ciência. Falta a multa — Fase E.)*
- [x] "Cliente não compareceu": registro no painel (gestor e equipe), de 30 min a 72 h depois da saída, desfazível;
  não muda status nem dinheiro e o cliente não vê. *(C4.)*
- [ ] Não permitir texto próprio sobre cancelamento na descrição do anúncio.

## 9. Onde configurar no admin

- [x] Políticas de cancelamento: cadastro, edição (com versões), padrão, ativa/inativa, traduções, simulador.
- [x] Calendário de pico: nome, início e fim de cada período.
- [x] Conferência do comprimento da embarcação pelo documento (libera a Rígida para 36 pés ou mais).
- [ ] Reserva: marcar "cancelada por clima ou autoridade", cancelar em nome do cliente ou do dono, reembolso de
  opcional não fornecido; ver a política congelada, as datas-limite e o histórico de remarcações. *(C4 ✅: cancelar
  em nome do cliente — pela política, integral ou percentual definido —, do dono (100%) ou por clima (100%), com
  prévia, motivo e auditoria; quem cancelou, o motivo e o não comparecimento aparecem na reserva. Faltam o reembolso
  de opcional não fornecido e o histórico de remarcações — Fase D.)*
- [x] Reembolsos: cálculo, estorno no gateway e fila dos que falharam. *(C1: cálculo e fila ✅; C2: estorno automático
  — cartão pela Pagar.me, Pix pela API do Asaas —, novas tentativas, e-mail aos admins e fila "Precisam de ação" ✅.
  Cartão parcelado no Asaas continua manual.)*

## Critérios de aceite

- [ ] O reembolso calculado bate com a tabela em todas as faixas e nas regras do item 4. *(C1: faixas, limite
  inclusivo, arrependimento, opcionais e avulsas 100%, Pix com desconto e juros testados; C4: dono e clima = 100%,
  percentual do suporte e janela do não comparecimento testados. Falta a Garantia Clima — Fase D.)*
- [ ] Um passeio sem política própria usa a da embarcação; com política própria, usa a dele.
- [ ] Uma política criada no admin aparece, é calculada e é congelada na reserva igual às três iniciais.
- [ ] Uma reserva em data de pico mostra e aplica a Rígida só se o dono ligou a opção.
- [ ] Mudar a política da embarcação, do passeio ou as regras da política no admin não altera reservas existentes.
- [ ] As datas mostradas ao cliente são as mesmas usadas no cálculo do reembolso.
- [ ] Um pedido de remarcação recusado ou expirado calcula o reembolso pela data do pedido.
- [ ] Uma reserva só pode ser remarcada uma vez, exceto por clima.

**Depende de:** texto final do advogado (A22 e A23) · multa do dono (G06) · definição da opção de crédito.

**Fora do escopo agora:** tarifa flexível paga e seguro de cancelamento.

---

# Plano de implementação

Análise do sistema atual em 17/12/2026 (PRD, SPEC e código). Cada fase termina com PRD/SPEC atualizados e com
`tsc`, `eslint`, `next build` e as migrations exercitadas em PGlite.

## A. O que existe hoje e muda

| Hoje | Impacto |
|---|---|
| Só o cliente cancela, e só reserva **sem pagamento** (`src/app/minhas-reservas/actions.ts`); paga → "fale com o gestor". O gestor não cancela reserva confirmada. | Cancelamento com reembolso pelo cliente, pelo gestor e pelo suporte é novo. |
| Estorno só de cartão na Pagar.me, pelo admin (`src/lib/pagamentos/admin.ts` → `estornarPagamentoCartao`). Pix no Asaas é estornado à mão no painel do Asaas. | Estorno de Pix via API do Asaas (`POST /payments/{id}/refund`) é novo. |
| View `pedido_repasse_situacao` repassa sempre `valor_itens` e marca como **retido** pedido `reembolsado_parcial` ou reserva cancelada. | Com reembolso parcial o gestor nunca receberia a parte dele: a view passa a repassar `valor_itens − parte do gestor devolvida`. |
| Estorno contábil pendente desde a Fase 2 (SPEC §101, §109, §124); cartão da Pagar.me não chega a `recebido` (F4). | Lançamento do estorno (inverso proporcional de 2.1.01, 4.1.01, 3.1.02, 3.1.05) tratando pagamento ainda sem recebimento lançado. |
| Comissão de parceiros sobre a comissão cheia (§116). | Proporcional ao que o Boatzy retém. |
| Trigger de aviso `cancelada` assume "só o cliente cancela". | Ramifica por `cancelada_por` (cliente, gestor, suporte, clima). |
| Lembretes D-1/H-3 com chave reserva + marco (§96). | Depois da remarcação, a chave precisa incluir a data para reenviar. |
| O documento (TIE) não guarda comprimento; `comprimento` já é campo sensível (volta para análise). | Conferência do comprimento pelo admin. |
| `roteiro.horario_saida` é opcional. | Passa a ser obrigatório no cadastro e na edição (D13); passeios antigos sem horário contam a partir das 00h. |
| Passeio pode não ter embarcação (`roteiro.embarcacao_id` NULL). | Passeio sem embarcação tem política própria obrigatória. |
| Crons da Vercel 1×/dia. | Expiração das 24h da remarcação por job no cron-job.org + transição lazy. |

## B. Modelo de dados (proposta)

Todas as tabelas novas com RLS + GRANTs (AGENTS.md); funções com `CURRENT_DATE`/`now()::date` com
`SET timezone = 'America/Sao_Paulo'`; valores novos de enum em migration separada.

```
politica_cancelamento                         -- identidade + requisitos (admin)
  id, codigo (único: flexivel | moderada | rigida | …), nome, nome_en, nome_es,
  ordem, ativa, padrao (índice único parcial: só uma),
  comprimento_minimo_pes numeric NULL,        -- Rígida: 36
  liberada_em_pico boolean,                   -- Rígida: true
  versao_vigente_id → politica_cancelamento_versao
politica_cancelamento_versao                  -- regras, imutável depois de publicada
  id, politica_id, numero,
  faixas jsonb [{ antecedencia_horas, percentual }],   -- ordenadas, última = 0h
  arrependimento_horas (24), arrependimento_antecedencia_horas (48 | 168),
  permite_credito boolean, publicada_em, publicada_por
periodo_pico
  id, nome, data_inicio, data_fim, ativo, criado_por/em, atualizado_em
embarcacao
  + politica_cancelamento_id NOT NULL (backfill: padrão)
  + usar_politica_pico boolean
  + comprimento_conferido_em / comprimento_conferido_por
roteiro
  + politica_cancelamento_id NULL (NULL = herda da embarcação)
  + usar_politica_pico boolean NULL (NULL = herda)
reserva  (snapshot no momento da solicitação)
  + politica_cancelamento_id, politica_versao_id, politica_nome, periodo_pico_nome
  + politica_faixas jsonb                     -- faixas com as datas-limite já calculadas
  + inicio_passeio_em timestamptz
  + arrependimento_ate timestamptz            -- gravado no pagamento
  + politica_texto_termo_id, politica_aceita_em
  + cancelada_por (cliente | gestor | suporte | clima), cancelamento_motivo
reserva_remarcacao
  id, reserva_id, origem (cliente | clima), datas anterior/nova, status (pendente | aceita |
  recusada | expirada | cancelada …), solicitado_em, expira_em, respondido_em/por,
  valores (itens anterior/novo, diferença), pedido da diferença, reembolso da diferença
reembolso
  id, reserva_id, pedido_id, motivo (cliente | gestor | clima | opcional | remarcacao | suporte),
  faixa aplicada, percentual, base, valor_cliente, parte_gestor, parte_boatzy,
  status (pendente | processando | concluido | falhou), ligação com pagamento_estorno
```

**Política efetiva** (uma função, usada na tela e no servidor): política do passeio ?? política da embarcação →
se a data cai num período de pico e a opção de pico está ligada, a política liberada em pico → se a embarcação
não cumpre o requisito de comprimento, a padrão (com aviso ao gestor).

## C. Mapa do que é afetado

**Regras (código)**
- `src/lib/cancelamento/` (puro): faixas, descrição gerada (3 idiomas), datas-limite, arrependimento, reembolso,
  requisitos (36 pés = 10,97 m — o comprimento pode estar em metros ou pés), pico, política efetiva.
- Estorno: Pix no Asaas (novo) e cartão na Pagar.me (reuso); orquestração do reembolso com fila de falhas.
- Remarcação: pedir, aceitar (troca a data; o EXCLUDE do banco impede conflito), recusar, expirar.

**Site (pt-BR, en-US, es)**
- Busca (`RoteiroCard`): selo "Cancelamento grátis" (o select da busca já é por `roteiro`, não precisa mexer na RPC).
- `/roteiros/[id]`: política no topo (`RoteiroDetalheView`), linha "Cancelamento grátis até…" e aviso de pico no
  `BookingCard`, seção "Política de cancelamento".
- `/reservas/novo`: resumo + aceite (congela a política em `criarReserva`). `/reservas/[id]/pagar`: resumo.
- `/minhas-reservas` (card, detalhe e comprovante): política e datas, Cancelar com o valor, Pedir remarcação
  (calendário reaproveitado do `CalendarioReserva`), escolha da Garantia Clima.
- `/politica-de-cancelamento` (nova, sitemap, rodapé); FAQ (hoje diz que reserva paga não se cancela pelo site),
  "Cancelamento sem drama" da home, textos de clima nos artigos de passeios.

**Painel do gestor**
- Embarcação (`NovaEmbarcacaoForm`/`EditarEmbarcacaoForm`, etapas, revisão, rascunho, copiar dados): seletor de
  política, Rígida desabilitada abaixo de 36 pés, opção de pico, aviso "vale só para reservas novas · N passeios".
- Passeio (`NovoRoteiroForm`/`EditarRoteiroForm`): "usar a da embarcação" ou política própria.
- `/painel/agendamentos/[id]`: política e quanto o gestor recebe por faixa; "Cancelar reserva"; pedido de
  remarcação com Aceitar/Recusar, diferença e contagem de 24h.
- Agendamentos (lista/calendário), Início ("Para fazer agora"), sino, receitas e repasses.
- Bloqueio de texto sobre cancelamento na descrição, regras a bordo e cortesias, e no assistente de descrição.

**Admin**
- Políticas de cancelamento (CRUD, versões, simulador, traduções) e Calendário de pico.
- Aprovação da embarcação: "Conferi o comprimento no documento".
- Reservas → detalhe: política congelada, prazos, remarcações, clima, cancelar em nome, reembolso de opcional.
- Pedidos e Financeiro: reembolsos, fila de falhas, repasses ajustados, relatórios e conciliação, parceiros.
- Termos: identificador `politica_cancelamento` (texto jurídico versionado).

**Comunicações**
- E-mails ao cliente (3 idiomas) e ao gestor; avisos no sino (tipos novos no CHECK).
- WhatsApp fora desta rodada (templates novos precisam de aprovação da Meta).
- Job no cron-job.org para expirar remarcações (parâmetros entregues na implementação).

## D. Fases

| Fase | Conteúdo | Mexe em dinheiro? |
|---|---|---|
| **A — Base** ✅ 17/12/2026 | Regras puras; tabelas de políticas (seed das 3) e admin de políticas; calendário de pico; conferência de comprimento; atribuição na embarcação e no passeio; política efetiva; política congelada na reserva; identificador no Termos; horário de saída obrigatório | Não |
| **B — Exibição** ✅ 17/12/2026 | Todas as telas do site e do painel, página pública, FAQ, e-mails com a política; aceite obrigatório na solicitação (IP e navegador) | Não |
| **C — Cancelamento com reembolso** ✅ 17/12/2026 | Cliente, gestor e suporte/clima; estorno Pix e cartão; repasse, ledger e parceiros; avisos | Sim |
| ↳ **C1** ✅ 17/12/2026 | Cálculo (D17/D23), cliente cancela a reserva paga com prévia do valor, reembolso gravado junto com o cancelamento, fila do admin (estorno do cartão pela Pagar.me ou registro manual do Pix), chave Desligado/Teste/Ligado, e-mails, painel e admin | Registra; estorno pelo admin |
| ↳ **C2** ✅ 17/12/2026 | Estorno automático no cancelamento (cartão pela Pagar.me, Pix pela API do Asaas), conferência antes de repetir, novas tentativas em 15 min/1 h/6 h, e-mail aos admins, fila "Precisam de ação" / "Aguardando o gateway", job de pagamentos a cada 15 min (cron-job.org), evento `PAYMENT_REFUND_DENIED` | Sim |
| ↳ **C3** ✅ 17/12/2026 | Repasse da parte do gestor (`gestor_mantido`) na data original do passeio, estorno contábil proporcional (com 3.1.05), comissão de parceiros proporcional, demonstrativo com "Reembolsado", conciliação | Sim |
| ↳ **C4** ✅ 17/12/2026 | Gestor e equipe cancelam (100% ao cliente), suporte em nome de alguém (política, integral ou percentual), clima (100%), "Cliente não compareceu", avisos por quem cancelou | Sim |
| **D — Remarcação** ⏭️ próxima | Pedido, prazo de 24h, diferença de preço, limite de 1, Garantia Clima, lembretes reagendados | Sim |
| **E — Depois** | Opção de crédito (quando definida), multa do dono (G06), texto jurídico final | Sim |

## E. Decisões

✅ = decidido · ⏳ = pendente (recomendação entre parênteses).

| # | Decisão | Status |
|---|---|---|
| D1 | Faixas das 3 políticas | ✅ 17/12/2026 — tabela do item 1 |
| D2 | Onde fica a política | ✅ 17/12/2026 — na embarcação, herdada pelos passeios, com política própria opcional no passeio |
| D3 | Políticas criadas no admin | ✅ 17/12/2026 — sim, com a mesma dinâmica das 3 iniciais |
| D4 | Descrição gerada das faixas, sem texto livre; título traduzido pelo admin | ✅ 17/12/2026 — sim; além do título e da regra, a política tem a **descrição para o usuário do site** (texto livre, 3 idiomas) |
| D5 | O que é a "opção de crédito" e se entra agora | ✅ 17/12/2026 — crédito na plataforma; a opção fica guardada na política e o crédito é construído numa fase própria |
| D6 | Flexível termina em 50%: não comparecimento na Flexível devolve 50% | ✅ 17/12/2026 — cancelou com menos de 24h, recebe 50% do valor pago |
| D7 | Arrependimento de 24h configurável por política (janela e antecedência mínima) | ✅ 17/12/2026 — sim |
| D8 | Pico: opção na política "liberada em pico"; chave ligada na embarcação e herdada pelos passeios | ✅ 17/12/2026 — sim |
| D9 | Editar política em uso: nova versão para reservas novas + aviso aos gestores | ✅ 17/12/2026 — sim |
| D10 | Desativar política em uso: admin escolhe a substituta, gestores avisados | ✅ 17/12/2026 — sim |
| D11 | Embarcações atuais recebem a Moderada gravada; trocar a padrão só muda a pré-seleção | ✅ 17/12/2026 — sim |
| D12 | 36 pés: admin confere o comprimento; escolher a Rígida sem conferência pede a conferência e mantém a política anterior até lá | ✅ 17/12/2026 — sim |
| D13 | Passeio sem horário de saída: prazos contados das 00h do dia | ✅ 17/12/2026 — sim, e o horário de saída passa a ser **obrigatório** no passeio |
| D14 | Aceite da política: caixa de seleção gravada na reserva (versão, data/hora, IP) | ✅ 17/12/2026 — sim |
| D15 | Pico: aviso acima de ~20 dias/ano; várias diárias = vale a data de início; menu CANCELAMENTO no admin (Políticas · Calendário de pico) | ✅ 17/12/2026 — sim |
| D16 | Texto jurídico provisório como rascunho; reembolso só vai ao ar com o texto final? | ✅ 17/12/2026 — sim (rascunho provisório no Termos) |
| D17 | Base do percentual: valor pago (com desconto Pix e juros); retido dividido em proporção gestor × Boatzy; no 100% o Boatzy absorve as tarifas | ✅ 17/12/2026 — sim |
| D18 | Remarcação mais cara: diferença cobrada no aceite; a data só muda após o pagamento; sem pagamento, nada muda. Mais barata: diferença devolvida | ⏳ (sim) |
| D19 | Após remarcação recusada/expirada, o cliente tem 48h para cancelar pela data do pedido | ⏳ (sim) |
| D20 | Remarcação para data de pico reaplica a política de pico (mostrado antes de confirmar) | ⏳ (sim) |
| D21 | Garantia Clima: 7 dias para escolher; sem escolha, reembolso integral automático | ⏳ (sim) |
| D22 | Reembolso automático no gateway; falhas em fila no admin | ✅ 17/12/2026 — sim (feito na C2) |
| D23 | Cancelamento do passeio: opcionais e cobranças avulsas pagas voltam 100%; a faixa incide só sobre o passeio | ✅ 17/12/2026 — sim |
| D24 | Só o gestor responde remarcação e cancela; a equipe só vê | ✅ 17/12/2026 — **todo mundo pode cancelar** (gestor e equipe com acesso ao painel). Resposta à remarcação: confirmar na Fase D |
| D25 | Botão "Cliente não compareceu" (após 30 min), só registro | ✅ 17/12/2026 — sim, só no painel (o cliente não vê); **gestor e equipe** podem marcar (confirmado) |
| D26 | Multa do dono depois do advogado (G06); agora só o aviso + 100% ao cliente | ✅ 17/12/2026 — sim |
| D27 | Reservas pagas antes do recurso: cancelamento só pelo suporte | ✅ 17/12/2026 — sim (reserva sem política congelada) |
| D28 | (C4) A chave do cancelamento (Desligado/Teste/Ligado) vale também para gestor e equipe em reserva paga; o suporte não depende dela | ⏳ implementado assim (confirmar) |
| D29 | (C4) Gestor e equipe cancelam reserva aguardando pagamento ou confirmada, mesmo depois do início do passeio; a pendente continua sendo recusada | ⏳ implementado assim (confirmar) |
| D30 | (C4) Motivo obrigatório no cancelamento pelo gestor, pela equipe e pelo suporte (10 a 500 caracteres), mostrado ao cliente | ⏳ implementado assim (confirmar) |
| D31 | (C4) Repasse já feito ao gestor bloqueia o cancelamento para todos; o suporte precisa cancelar o repasse antes | ⏳ implementado assim (confirmar) |
| D32 | (C4) O suporte cancela até reserva concluída; a pedido do cliente depois do início vale a última faixa da política | ⏳ implementado assim (confirmar) |
| D33 | (C4) "Cliente não compareceu": de 30 min a 72 h depois da saída, pode ser desfeito na mesma janela, não muda status nem dinheiro e não bloqueia a avaliação | ⏳ implementado assim (confirmar) |
| D34 | (C4) Para o cliente, o cancelamento feito pela equipe aparece como "o gestor cancelou" | ⏳ implementado assim (confirmar) |
| D35 | (C4) Admins não recebem e-mail quando o gestor ou a equipe cancela (o reembolso aparece na fila do admin) | ⏳ implementado assim (confirmar) |
