# Plano de eval das flags desligadas (2026-12-03)

Problema: as auditorias (`docs/audits/*`) deixaram cerca de 60 chaves desligadas (`experimental.*` e `NYCODE_*`)
esperando uma rodada de `bench/`. Nenhuma tem resultado registrado, então nenhuma pode virar padrão nem ser removida
com evidência. Este plano junta todas numa fila só, por braço, com custo estimado e regra de decisão. Nada aqui roda
sem orçamento aprovado pelo dono (`docs/bench/RUNBOOK.md`; regra de 2026-11-23: aprovação acima de US$ 15).

Fonte: levantamento de 2026-12-03 sobre `origin/main` (`ca986040f`), um item por achado aberto em cada `STATUS.md`,
`implementacao.md` ou `execucao.md`.

## Custo de referência

Um braço inteiro na `s10` (9 casos, `k = 3`) custou cerca de US$ 6,50 em 2026-12-01
(`audits/economia-contexto-2026-12-01/implementacao.md:322`). O braço `nycode` de referência não é rerodado: usa a
rodada guardada mais recente (`baseline-main-2026-12-02.md`).

## Regra de decisão (a mesma do ADR-0019)

Liga por padrão quando o limite inferior do IC90 do delta de acerto for ≥ −3 pp e a razão de custo ≤ 0,85, ou
quando o acerto sobe sem custo maior. Remove a chave (e o código) quando o delta for negativo ou o custo não cair.
Empate sem ganho de custo: remove, porque a chave desligada é código sem uso.

## Onda 1: braços que já existem em `bench/arms.toml` (sem código)

| Braço | Chaves | Origem | Suíte | Custo est. |
|---|---|---|---|---|
| `nycode-exp-audit` | 9 chaves B (`lspV2`, `webV2`, `contextIndex`, `subagentV2`, `searchV2`, `contentGuards`, `memorySearch`, `codemodeV2`, `layeredCompaction`) | pi-extensoes B-02..B-10 | `s8`, `s10` | US$ 13 |
| `nycode-opencode-b` | chaves classe B do OpenCode (02 bash, 06, 07, 08, 09, 10, 12, 16, 18, 20, 21, 22, 23) | opencode | `s9`, `s10` | US$ 13 |
| `nycode-prune-server` | `NYCODE_MICROCOMPACT=server` | claudecode 18, economia A5 | `s10` | US$ 6,50 |
| `nycode-shake` | `NYCODE_SHAKE=1` | ohmypi 10a, economia A5 | `s10` | US$ 6,50 |
| `nycode-prune-results` | `experimental.pruneToolResults` | dsh 07 etapa 1 | `s10` | US$ 6,50 |
| `nycode-bash-minimize` | `NYCODE_BASH_MINIMIZE=1` | ohmypi 09, economia A8 | `s10` | US$ 6,50 |
| `nycode-mcp-hybrid` | `NYCODE_MCP_TOOL_SEARCH=1` | economia A10 | `s10` (`long-mcp-escalations`) | US$ 6,50 |
| `nycode-mcp-toolsearch` | `tool_search` sem codemode | opencode 15 (braço já criado) | `s10` MCP | US$ 6,50 |

Onda 1: cerca de US$ 65. Um braço com várias chaves que perder vira ablação por chave na onda 3.

## Onda 2: chaves sem braço (criar o braço, sem código de produto)

| Chaves | Origem | Suíte |
|---|---|---|
| `NYCODE_SHELL_ENV_FILTER`, `NYCODE_CONTEXT_BUDGET`, `NYCODE_HOOK_OUTPUT_SPILL`, `NYCODE_STDIN_FRAMING` | codex 11, 16, 31, 35 | `s1`, `s2` |
| `experimental.freezeMemorySnapshot`, `imageOffloadOnOverflow`, `emptyResponseRetry`, `sessionSearch`, `anchoredContextDelta`, `subagentForkContext` | dsh 08, 09, 11, 15, 32, 10 | `s10`, `s5` |
| `NYCODE_READ_SUPERSEDE`, `NYCODE_LSP_LEDGER`, `NYCODE_LSP_SYMBOL`, `NYCODE_CACHE_PREWARM`, `NYCODE_STREAM_EDIT_GUARD`, `NYCODE_GENERATED_GUARD`, `NYCODE_WEB_ALTERNATE`, `NYCODE_SECRETS_OBFUSCATE`, `NYCODE_STRUCTURED_READ`, `NYCODE_DAP`, `NYCODE_LEAK_HEAL` | ohmypi 08, 11, 12, 14, 18, 20, 23, 29 | `s8`, `s10`, `s11` |
| `NYCODE_AUTOCOMPACT_BREAKER`, `NYCODE_READ_DEDUP`, `NYCODE_CODEMODE_PRECHECK`, `NYCODE_SUBAGENT_STALL_WARN`, `NYCODE_COMPACT_PTL_RETRY`, `NYCODE_OUTPUT_TOKEN_CONTINUE`, `NYCODE_EDIT_MATCHERS`, `NYCODE_SUBAGENT_HEADLESS_SETTLE`, `NYCODE_SUBAGENT_HANDBACK_FRAME`, `NYCODE_STRICT_SCHEMA_FOLD`, `NYCODE_STRICT_PROVIDER_SCOPE` | zcode 07, 09, 14, 15, 22, 23, 24, 25, 26 | `s5`, `s10` |
| `compaction.algorithmicFallback` (padrão `true` desde o #515; ADR-0026 aceita sem esta medição em 2026-12-10), `calibrateCharsPerToken` | pi-ext r2 06 | `s10` |
| `NYCODE_MCP_ENV_FILTER` | pi-ext B-11 | compatibilidade com os servidores MCP reais (sem custo de modelo) |

Agrupar por suíte: um braço por linha da tabela, cerca de US$ 6,50 a 13 cada; onda 2 inteira perto de US$ 50.

## Duplicações que esperam a medição

Consolidar só depois da onda que cobre a chave, porque unificar muda comportamento medido
(`audits/claudecode-vs-nycode/integracao-main-2026-11-30.md:308-320`):
- `outputSchema` de subagente: `experimental.subagentOutputSchema` (dsh 31) e `NYCODE_SUBAGENT_TYPED` (ohmypi 15).
- `NYCODE_OUTPUT_TOKEN_CONTINUE` (zcode 23) e `experimental.outputTokenContinue` (opencode 09): mesmo mecanismo.
- `experimental.sessionSearch`: mesma chave em dsh 15 e opencode 14.
- `NYCODE_READ_BEFORE_EDIT`, `NYCODE_BASH_SEMANTIC_EXIT` (zcode 24) contra `FileReadState` e `classifyBashExit` já
  ligados pelo #465: candidatos a remoção direta, sem eval, se o código ligado cobrir o mesmo caso.
- `NYCODE_AUTOCOMPACT_BREAKER` (zcode 07) contra o 3-strike do #465.

## Fora do bench (decisão do dono)

- dsh 12 (preset minimal + PTY), dsh 29 (rota `/anthropic` do DeepSeek), kimi K24 (três abordagens no modo plano),
  economia A6.2 (quebra de cache no modo plano), unidade B da engenharia-harness e kimi K12.2 (texto da TUI, #500):
  sem eval possível no bench atual ou dependem de gosto.
- kimi K10.2 e K17.3-4: esperam o merge do épico `epic/codebase-review-2026-12-01`.
- opencode 13 (`openaiLowVerbosity`): só mede com chave de API OpenAI ou Azure.
- qualidade Q-04 e Q-09: precisam de uma suíte não saturada; desenho próprio.

## Ideias de intake que esperam a medição (2026-12-14)

Do intake de 10 repositórios de 2026-12-14. Nenhuma tem código nem braço ainda; cada uma só vira trabalho depois da
medição que a precede.

- Aposta perdida (lost bet): se o modelo pede de novo uma saída que o índice de contexto substituiu, devolvê-la inteira.
  Hoje, entre as saídas de texto acima de 8 KiB de chamadas feitas direto pelo modelo, só voltam inteiras as do `read`
  paginado (`offset` ou `limit`) e as das ferramentas que o índice não toca (`context_search`, `question`, `todo`,
  `memory`); as outras voltam como início, trechos, fim e o handle
  (`packages/coding-agent/src/core/context-index/replace.ts:60-69`).
- Recall pós-compact ranqueado pelo próximo prompt, em vez do journal fixo
  (`packages/coding-agent/src/core/context-index/journal.ts:45`;
  `packages/coding-agent/src/extensions/compaction-controls/context-index.ts`).
- Seção de decisões no journal: hoje ele só tem `request`, `edited` e `error`
  (`packages/coding-agent/src/core/context-index/journal.ts:12`).
- Os três itens acima esperam o braço `nycode-exp-audit` medir `experimental.contextIndex`. Fonte da ideia:
  mksglu/context-mode@8567571 (Elastic-2.0): só reimplementação clean-room, sem copiar texto nem código.
- `allowed_tools` da Responses API: restringe as tools sem mudar o array, o que preserva o cache
  (developers.openai.com/api/docs/guides/prompt-caching). O core só repassa `toolChoice`
  (`packages/ai/src/api/openai/openai-responses.ts:395-396`) e as tools ativas mudam em runtime (por exemplo
  `packages/coding-agent/src/extensions/plan-mode`). Precisa de chave de API OpenAI, fora do bench atual.

## Execução

Por onda: `python3 bench/run.py` com o braço e `--budget-usd` explícito (RUNBOOK, fila única). Cada resultado vai para
`docs/bench/rounds/` e atualiza o `STATUS.md` da auditoria de origem; a decisão de padrão ou remoção entra em
`docs/ADR.md`.
