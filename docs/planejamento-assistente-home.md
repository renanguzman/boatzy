# Planejamento — Assistente (personagem) na home — MVP

> Status: **planejado, não iniciado** (10/12/2026). Próximo passo: fase 1.

## Objetivo

Um personagem na página inicial que conversa com o usuário, pergunta o que ele deseja e ajuda em duas coisas apenas:

1. **Buscar passeios disponíveis** com o que já existe no site.
2. **Responder dúvidas sobre o site** com base na FAQ (`/help`).

## Contexto que embasa o plano

- O projeto já usa OpenAI (API Responses) em `src/lib/descricao/gerar.ts`, com rate limit em memória em `src/app/api/painel/descricao/route.ts` — seguir o mesmo padrão, sem provedor novo.
- A busca já tem contrato de querystring em `src/app/buscar/_lib/filtros.ts` (`BuscaSearchParams`, `buildBuscarUrl`) e é resolvida pela RPC `buscar_roteiros`, chamada em `src/app/buscar/page.tsx`.
- A FAQ são 19 perguntas em `messages/{pt-BR,en-US,es}` (`Ajuda.faq.*`), listadas em `src/app/help/_components/FaqContent.tsx` — cabe inteira no prompt, sem RAG.

## Princípio

O personagem **não tem busca própria**: traduz a intenção do usuário para o mesmo contrato de `/buscar` e chama a mesma RPC. Preço, disponibilidade e regras ficam idênticos ao resto do site (taxa invisível, limite de 3 meses, fuso de Brasília). Nunca inventa preço nem disponibilidade — só o que a ferramenta devolveu.

## Rotas

| Rota | Tipo | Situação | Papel |
|---|---|---|---|
| `/` | página | alterada | Monta `<Assistente>` no hero |
| `POST /api/assistente` | route handler | **nova** | Conversa (streaming) |
| `/buscar?municipio=…&data=…&pessoas=…` | página | existente | Destino do "Ver todos os resultados" |
| `/roteiros/[id]` | página | existente | Destino de cada card sugerido |
| `/help?pergunta=<id>` | página | pequena alteração | Abre a pergunta citada já expandida |
| `/contact` | página | existente | Fallback para assuntos fora do escopo |
| `/api/buscar/locais`, `/api/buscar/roteiros` | API | refatoradas | Lógica extraída para lib compartilhada, sem mudar comportamento |

Sem página nova. No celular, a conversa abre como bottom sheet na própria home.

### `POST /api/assistente`

Entrada (stateless — histórico fica no cliente, em `sessionStorage`; servidor corta para as últimas ~10 mensagens, máx. ~500 caracteres cada):

```ts
{ mensagens: { papel: 'usuario' | 'assistente'; texto: string }[]; locale: 'pt-BR' | 'en-US' | 'es' }
```

Saída em stream de eventos (NDJSON):

```ts
| { tipo: 'texto'; delta: string }
| { tipo: 'passeios'; itens: PasseioSugerido[]; urlBusca: string }   // urlBusca = buildBuscarUrl(...)
| { tipo: 'faq'; ids: IdPergunta[] }                                  // vira link /help?pergunta=<id>
| { tipo: 'sugestoes'; chips: string[] }                              // próximas perguntas rápidas
| { tipo: 'fim' } | { tipo: 'erro'; mensagem: string }
```

Ferramentas do modelo (funções server-side, sem fetch HTTP para o próprio site):

1. `resolver_destino(texto)` — reaproveita a lógica de `/api/buscar/locais` → `municipio_id` / `lat,lng` / rótulo; também procura no título dos roteiros (lógica de `/api/buscar/roteiros`) para lugares que não são município ("Ilha do Mel").
2. `buscar_passeios({ destino, data, flex, pessoas, preco_max, duracao_min, duracao_max, tipo_embarcacao, ordenar })` — chama a RPC `buscar_roteiros`, devolve top 3–5 (`id`, nome, localidade, preço exibido, duração, nota, imagem) + `urlBusca`.
3. FAQ sem ferramenta — as 19 perguntas vão no system prompt no idioma do usuário; o modelo informa o `id` da pergunta usada.

Regras do servidor:

- Rate limit por IP (sem login): ex. 20 mensagens / 10 min.
- Máx. 3 chamadas de ferramenta por resposta; `maxDuration = 30`.
- Validar argumentos das ferramentas: data entre hoje e +3 meses, pessoas em faixa razoável, tipo de embarcação existente.
- Data de hoje e dia da semana em Brasília (`hojeISO()`) no prompt, para entender "sábado que vem".
- Escopo travado: só passeios e FAQ; fora disso, redireciona com educação para `/contact`. Conteúdo de roteiros entra como dado, nunca instrução (prompt injection).
- Modelo via `OPENAI_MODEL_ASSISTENTE` (padrão: o mesmo modelo barato da descrição).

## Arquivos previstos

```
src/lib/busca/roteiros.ts         ← extraído de buscar/page.tsx (RPC + montagem dos resultados)
src/lib/busca/locais.ts           ← extraído de api/buscar/locais/route.ts
src/lib/assistente/instrucoes.ts  ← persona, regras, FAQ do locale, data de hoje
src/lib/assistente/ferramentas.ts ← definição e execução de resolver_destino / buscar_passeios
src/lib/assistente/tipos.ts       ← contrato dos eventos (compartilhado com o front)
src/app/api/assistente/route.ts
src/components/assistente/Assistente.tsx       ← personagem, balão, input, chips, cards
src/components/assistente/PasseioMiniCard.tsx
messages/*  (chave Assistente)                  ← textos fixos da UI nos 3 idiomas
```

## Fluxo de exemplo

1. Home: personagem diz *"Oi! Que tipo de passeio você procura?"* + chips ("Passeio neste fim de semana", "Para 8 pessoas", "Como funciona o cancelamento?").
2. Usuário: "quero levar 6 pessoas pra Ilha do Mel sábado".
3. Modelo → `resolver_destino("Ilha do Mel")` → `buscar_passeios({ destino, data: <sábado>, pessoas: 6 })`.
4. UI: texto curto + 3 cards (link `/roteiros/[id]`) + botão "Ver todos" (`/buscar?…&data=…&pessoas=6`).
5. Sem resultado: sugere flexibilizar (datas flexíveis, menos filtros, região próxima) — nunca inventa.

## Fases

1. Extrair a busca para `src/lib/busca` (sem mudar comportamento; `/buscar` e as rotas de API passam a usar a lib).
2. `/api/assistente`: prompt, ferramentas, streaming, rate limit, validações.
3. Componente `<Assistente>` na home (compatível com os heros `mar`, `areia` e `busca`).
4. FAQ: suporte a `/help?pergunta=<id>`.
5. i18n nos 3 idiomas (`npm run i18n:verificar`) + eventos de analytics (abriu, mostrou passeios, clicou card, clicou "ver todos").
6. Documentação: PRD §6.18 (escopo MVP e fora de escopo) e seção no SPEC (contrato da API, eventos, ferramentas).

## Fora do MVP

Fazer reservas pelo assistente, consultar "minhas reservas", personagem nas demais páginas, persistir conversas no banco (exigiria tabela nova com GRANTs), voz.

## Decisões pendentes

1. **Nome e visual do personagem** — ilustração SVG simples com 2–3 expressões ou algo animado (impacta a fase 3).
2. **Posição na home** — recomendação: bloco fixo no hero, ao lado da vitrine; alternativa: balão flutuante no canto.
3. **Registrar conversas anonimizadas** para melhorar o prompt — recomendação: deixar para a fase seguinte.
