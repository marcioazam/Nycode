# Mapa do código por camada (lanes C1 a C4)

`main` em `17d117a78`. Caminhos relativos a `packages/coding-agent/src/` salvo indicação. "Padrão" é o estado sem
nenhuma configuração. Cada local foi aberto ou localizado com `rg` nesta auditoria. As lanes foram executadas no
thread principal, porque os subagentes estavam indisponíveis.

## C1. Prefixo fixo: system prompt, índices, schemas, descoberta de ferramentas

| mecanismo | onde | padrão | flag ou chave | origem |
|:-|:-|:-|:-|:-|
| montagem das seções (`addendum`, `project_context`, `skills`, `cwd`) | `core/system-prompt.ts:191-204` | ligado | | núcleo |
| fronteira entre prefixo estável e parte dinâmica | `core/system-prompt.ts:280` | ligado | | ohmypi 01 |
| dedupe de arquivos de contexto contidos | `core/system-prompt.ts:107` | ligado | | ohmypi 05 |
| teto de 32 KiB por arquivo de contexto | `core/resource-loader.ts:227-232` | desligado | `NYCODE_CONTEXT_BUDGET` | codex 16 |
| catálogo de skills com orçamento de 8.000 caracteres | `core/skills.ts:326-329, 589-624` | **ligado, sem flag** | | claudecode 26 (PR #465) |
| índice de subagentes no prompt | `extensions/subagent/index.ts:544` | ligado, sem orçamento | | núcleo |
| índice de memória (200 linhas ou 25 KB) | `extensions/memory/index.ts:39, 48, 541` | ligado | `experimental.freezeMemorySnapshot` (desligado) | ohmypi 02 |
| bloco `mcp_servers` (nomes e instruções, sem schemas) | `extensions/mcp/index.ts:187` | ligado | | núcleo |
| exposição de ferramentas MCP (`codemode`, `deferred`, `direct`, `hidden`) | `core/mcp-servers.ts:61, 85-88, 173` | `codemode` | `exposure`, `toolExposure` | núcleo |
| híbrido: `tool_search` junto com `codemode` | `extensions/mcp/config.ts:29-32, 302` | desligado | `autoEnableToolSearch`, `NYCODE_MCP_TOOL_SEARCH` | decisão de 2026-11-25 |
| `tool_search` (ranking BM25) | `extensions/tool-search/tool.ts:262, 294` | ativo quando há ferramenta diferida | | núcleo |
| carga tardia nativa do provedor | `packages/ai/src/api/anthropic-messages.ts:363, 2000` (`defer_loading`, `tool_reference`); `packages/ai/src/api/openai-responses-shared.ts:253-260, 497-525` | ligado onde o modelo aceita | | núcleo |
| declaração de ferramentas no lugar, sem reescrever o prefixo | `packages/ai/src/utils/transcript.ts:228-262` | ligado | | núcleo |
| mensagens de sistema posteriores | `packages/ai/src/utils/transcript.ts:105-120` | mantidas quando o modelo aceita; senão dobradas na primeira | | zcode 10 (rejeição) |
| teto de 5.000 bytes por schema de entrada MCP | `packages/mcp/src/input-schema.ts:3` | ligado | | codex 19 |
| regras por caminho, anexadas sob demanda | `extensions/claude-rules/index.ts:11` | ligado | | ADR-0003 |
| imports de contexto (`@arquivo`) | `extensions/context-imports/index.ts:208` | ligado | | núcleo |
| seção `docs` reduzida a ponteiro | `extensions/docs-pointer/pointer.ts:19` | ligado | | D B4 |
| sessão headless enxuta (sem `subagent`, `memory`, `lsp_*`, `todo`, sem `<skills>`) | `extensions/headless-lean/index.ts:15-26` | ligado em `-p` | `NYCODE_HEADLESS_LEAN`, `_TRIM`, `_TOOLS`, `_FLOOR` | spec 0002 |
| filho de subagente sem catálogo de skills | `extensions/subagent/routing/apply.ts:17` | ligado para filho roteado | `NYCODE_SUBAGENT_NO_SKILLS` | roteamento |

## C2. Saídas de ferramenta

| mecanismo | onde | padrão | flag ou chave | origem |
|:-|:-|:-|:-|:-|
| corte geral: 2.000 linhas ou 50 KB | `core/tools/truncate.ts:11-13` | ligado | | núcleo |
| `bash`: cauda, com caminho da saída completa | `core/tools/bash.ts:542-546` | ligado | | núcleo |
| `bash`: saída condensada por filtro (5 famílias) | `core/tools/bash.ts:46-60, 624`; `core/bash-minimizer.ts:17-60` | desligado | `NYCODE_BASH_MINIMIZE` | ohmypi 09 |
| `bash`: código de saída 1 semântico | `core/tools/bash.ts:368` | desligado | `NYCODE_BASH_SEMANTIC_EXIT` | zcode 24 |
| `read`: cabeça, com `offset` e `limit` | `core/tools/read.ts:24, 621-630` | ligado | | núcleo |
| `read`: stub para releitura de arquivo inalterado | `core/tools/read.ts:153`; `core/tools/file-read-state.ts:5` | desligado | `NYCODE_READ_DEDUP` | zcode 09 |
| `read`: leitores estruturados (SQLite, JSON, arquivo) | `core/structured-read/index.ts:1, 19` | desligado | `NYCODE_STRUCTURED_READ` | ohmypi 23 |
| `grep` 100 resultados, linha de 500 caracteres, sobra em disco | `core/tools/grep.ts:63, 278` | ligado | | dsh 09 |
| `find` 1.000 resultados, sobra em disco | `core/tools/find.ts:50, 373` | ligado | | dsh 09 |
| `ls` 500 entradas | `core/tools/ls.ts:22` | ligado | | núcleo |
| MCP: 20 KB para o modelo, resto em arquivo; teto rígido de 500.000 caracteres | `packages/mcp/src/output-limit.ts:9-11, 31`; `packages/mcp/src/client.ts:49-52` | ligado | | núcleo |
| `web_fetch`: 30.000 caracteres; resumo por modelo rápido quando há `prompt` | `extensions/web/index.ts:47, 357-390` | ligado | | claudecode 23 |
| `codemode`: 10.000 tokens de saída do script | `extensions/codemode/execute.ts:315` | ligado | | núcleo |
| contexto de hook: prévia e arquivo quando grande | `extensions/hooks/decisions.ts:49-58` | desligado | `NYCODE_HOOK_OUTPUT_SPILL` | codex 31 |
| `run`: teto do log | `extensions/run/shell.ts:38` | ligado | `NYCODE_RUN_MAX_LOG_BYTES` | núcleo |
| LSP: diagnóstico pós-edição só com erros | `extensions/lsp/index.ts:539` | ligado | | harness |
| moldura do retorno de subagente | `extensions/subagent/handback/index.ts:2` | desligado | `NYCODE_SUBAGENT_HANDBACK_FRAME` | zcode 25 |
| imagens redimensionadas | `core/settings-defaults.ts:59` | ligado | `images.autoResize` | núcleo |

## C3. Compactação, poda, cache e memória

| mecanismo | onde | padrão | flag ou chave | origem |
|:-|:-|:-|:-|:-|
| compactação por resumo ao atingir o teto | `core/settings-defaults.ts:19-24`; `core/compaction/threshold.ts`; `core/agent-session.ts:1556-1564` | ligado, 250.000 tokens | `compaction.maxContextTokens`, `NYCODE_COMPACT_AT`, `modelThresholds` | K9 |
| teto por sessão | `core/compaction/session-limit.ts`; `extensions/contexto/index.ts` | sob demanda | `/contexto` | K18 |
| resumo enxuto acima de 40.000 caracteres | `extensions/contexto/index.ts:7` | ligado | `NYCODE_COMPACT_SUMMARY_MAX` | harness |
| extração segura do resumo | `core/compaction/summary-checkpoint.ts` | ligado | | zcode 11 |
| reuso de cache no pedido de resumo | `core/compaction/summary-recovery.ts:1-17` | desligado | `NYCODE_COMPACT_CACHE_REUSE` | zcode 22 |
| corte progressivo quando o resumo estoura | `core/compaction/summary-recovery.ts:12-14` | desligado | `NYCODE_COMPACT_PTL_RETRY` | zcode 22 |
| disjuntor de recompactação em laço | `core/compaction/auto-compact-breaker.ts:25`; `core/agent-session.ts:4255` | desligado | `NYCODE_AUTOCOMPACT_BREAKER` | zcode 07 |
| reinjeção pós-compactação (5 arquivos, skills, plano) | `core/compaction/post-compact.ts` | ligado | orçamentos em `DEFAULT_POST_COMPACT_BUDGETS` | claudecode 21 |
| compactação em pausa (65 min, 50% da janela) | `core/compaction/idle.ts:6-7, 64-76, 142-170`; `core/agent-session.ts:706-733` | ligado, mas inócuo em janela de 1M (F-03) | `compaction.idleMinutes`, `idleThresholdRatio` | claudecode 21 |
| microcompactação escalonada por settings | `core/compaction/microcompact.ts:100-125`; `core/agent-session.ts:1115` | desligado (`mode: "off"`) | `microcompact.*` | claudecode 18 |
| microcompactação determinística por env | `core/compaction/microcompact.ts:370`; `core/agent-session.ts:1158` | desligado | `NYCODE_MICROCOMPACT` | zcode 08 |
| edição de contexto no servidor da Anthropic | `core/compaction/microcompact.ts:1-8`; `packages/ai/src/api/anthropic-messages.ts:280-282` | desligado | `contextManagement.*` | claudecode 18 |
| poda de resultado grande antes do resumo (8.192 → 4.096 + 1.024 caracteres) | `core/compaction/tool-result-pruner.ts`; `core/agent-session.ts:4271, 4965` | desligado | `experimental.pruneToolResults` | dsh 07 |
| leitura superada por leitura mais nova | `core/compaction/tool-result-pruning.ts:13-61`; `core/agent-session.ts:1377` | desligado | `NYCODE_READ_SUPERSEDE` | ohmypi 08 |
| `shake`: resultado antigo em disco com ponteiro | `core/compaction/tool-result-pruning.ts:63-110`; `core/agent-session.ts:1396` | desligado | `NYCODE_SHAKE` | ohmypi 10 |
| descarte de imagens antigas no estouro | `core/agent-session.ts:4144` | desligado | `experimental.imageOffloadOnOverflow` | dsh 09 |
| estimativa de contexto por delta ancorado | `core/agent-session.ts:5600` | desligado | `experimental.anchoredContextDelta` | dsh 32 |
| cache de 1 h no prefixo (tools e system) | `extensions/prefix-cache-1h/index.ts:1-30` | `auto`: só sessão interativa | `harness.prefixCache1h`, `NYCODE_PREFIX_CACHE_1H` | D B4 |
| aquecimento de cache em pausa (até 30 min, por economia esperada) | `core/cache-warmer.ts:123-160, 194-197, 253-255`; `core/settings-defaults.ts:78` | `"idle"` | `cacheWarming` | núcleo (2026-11-09) |
| pré-aquecimento com zero tokens de saída | `core/cache-warmer.ts:123` | desligado | `NYCODE_CACHE_PREWARM` | ohmypi 12 |
| retenção longa de cache da OpenAI | `packages/ai/src/api/openai-responses.ts:79-87`; `openai-completions.ts:308` | "short" | `NYCODE_CACHE_RETENTION=long` | núcleo |
| classificador de causa de perda de cache | `core/cache-stats.ts:14-20, 44, 202`; `modes/interactive/mode-actions/commands.ts:401` | ligado, por sessão | `showCacheMissNotices` (desligado) | claudecode 08 |
| teste de continuidade do prefixo | `test/suite/prefix-continuity.*` | teste | | zcode 02 |
| busca em sessões passadas (FTS5, diferida) | `core/session-search.ts:2`; `extensions/context-usage/index.ts:120` | desligado | `experimental.sessionSearch` | dsh 15 |

## C4. Laços, orçamentos, subagentes, medição, roteamento e verbosidade

| mecanismo | onde | padrão | flag ou chave | origem |
|:-|:-|:-|:-|:-|
| portão de conclusão | `extensions/completion-gate/index.ts:152` | ligado | `NYCODE_COMPLETION_GATE` | harness |
| portão de plano | `extensions/plan-gate/index.ts:317` | ligado | `NYCODE_PLAN_GATE` | harness |
| `/goal` com orçamento de tokens e de minutos | `extensions/goal/session.ts:82`; `extensions/goal/guided.ts:2` | sob demanda | `--budget-tokens`, `--max-minutes` | codex 18 |
| guarda de laço | `core/agent-session.ts:1020`; `core/settings-nycode.ts:27` | desligado | `experimental.loopGuard` | dsh classe B |
| guardas contra turnos desperdiçados | `extensions/tool-guards/index.ts:2` | desligado | por guarda | auditoria, achado 14 |
| aviso de chamada repetida | `packages/agent/src/types.ts:337` | ligado | `NYCODE_DISABLE_LOOP_WARNING` | zcode 23 |
| bloqueio após chamadas idênticas | `extensions/diagnostico/observabilidade/trilha.ts:151` | ligado (6) | `NYCODE_DIAG_TOOL_LACO_BLOQUEIO` | harness |
| continuação quando a saída estoura | `packages/agent/src/agent-loop.ts:462` | desligado | `NYCODE_OUTPUT_TOKEN_CONTINUE` | zcode 23 |
| orçamento em dólares e máximo de turnos | `cli/args.ts:391, 407`; `main.ts:842` | sob demanda | `--max-budget-usd`, `--max-turns`, `NYCODE_MAX_BUDGET_USD` | claudecode 09 |
| orçamento por árvore de subagentes (64 execuções, US$ 20, profundidade 3) | `extensions/subagent/nesting/index.ts:4-8, 75-76` | ligado | `NYCODE_SUBAGENT_BUDGET`, `_COST_BUDGET`, `_MAX_DEPTH` | harness |
| subagente herdando o prefixo do pai | `extensions/subagent/delegation.ts:2`; `extensions/subagent/core/run.ts:445-450` | desligado | `experimental.subagentForkContext` | dsh 10 |
| sessão do subagente fora de `sessions/` | `extensions/subagent/core/run.ts:71, 406-447` | diretório temporário | | núcleo |
| totais de uso da sessão | `core/usage-totals.ts:35` | ligado | | claudecode 08 |
| uso fora das mensagens (`cache_warm`, `btw`, título) | `core/session-manager.ts:101, 1967` | ligado | | claudecode 08 |
| `/context` com detalhe por componente | `extensions/context-usage/index.ts:154` | ligado | | zcode 20 |
| contratos de telemetria (OTLP) | `packages/telemetry/src/{metrics,otlp,memory}.ts` | exportação opcional | `NYCODE_TELEMETRY` | codex 22 |
| relatórios de sessão já existentes (uso por dia, contexto máximo, tokens por ferramenta) | `scripts/stats.ts`, `scripts/session-context-stats.mjs`, `scripts/tool-stats.ts` | sob demanda | | upstream |
| métricas do bench sobre transcrições | `bench/metrics/{trace,summary,classify}.py` | sob demanda | | bench |
| braços A/B por variável de ambiente | `bench/arms.toml:29-56` | sob demanda | `env = {...}` | bench |
| modelo rápido para tarefas auxiliares | `extensions/_shared/model/fast-model.ts:5, 78` | ligado | `NYCODE_FAST_MODEL` | claudecode 23 |
| modelo local | `extensions/llama/index.ts:42` | sob demanda | | núcleo |
| fallback de modelo | `core/settings-defaults.ts:109` | ligado em sobrecarga | `fallback.*` | claudecode 17 |
| política de roteamento de subagentes | `extensions/subagent/routing/policy.ts:5` | por arquivo | `subagent-routing.json` | harness |
| esforço alto no início e no fim | `extensions/effort-sandwich/index.ts:21` | conforme settings | `NYCODE_EFFORT_SANDWICH` | spec 0009 |
| código mínimo (`ponytail`) | `extensions/ponytail/index.ts:111` | ligado | `/ponytail` | D-54 |
| estilos de saída | `extensions/output-styles/index.ts:242` | sob demanda | | núcleo |
| piso de instruções em headless | `extensions/headless-lean/index.ts:15-18` | ligado | `NYCODE_HEADLESS_FLOOR` | spec 0002 |

## Verificações por execução

Código real do `main`, sem alterar arquivo rastreado. A worktree recebeu `node_modules`, `dist/` e os dados de modelo
gerados (`npm ci --ignore-scripts` e `npm run build`), todos ignorados pelo git.

F-03, controlador de compactação em pausa (`core/compaction/idle.ts`):

```text
{"window":1000000,"tokens":249000,"threshold":500000,"fired":false,"compacted":0}
{"window":1000000,"tokens":163000,"threshold":500000,"fired":false,"compacted":0}
{"window":200000,"tokens":163000,"threshold":100000,"fired":true,"compacted":1}
```

Cadeia completa do F-03 com `resolveModelCompactionLimit` (`core/compaction/threshold.ts`) e
`computeIdleCompactionThreshold`, padrões sem variável de ambiente; a janela vem do dado
gerado de modelos (`packages/ai/src/providers/data/anthropic.json` no checkout principal, ignorado pelo git:
`claude-opus-5-5` com `contextWindow` 1000000), e as sessões medidas tiveram prompts de até 999.851 tokens nesse modelo. A segunda linha mostra o
limiar com a base proposta em A6.3:

```text
{"model":"claude-opus-5-5","window":1000000,"compaction_cap":250000,"idle_minutes":65,"idle_threshold":500000,"reachable":false}
{"proposed_base":"min(window, cap)","idle_threshold":125000,"reachable":true}
```

F-01, `formatSkillsForPrompt(skills, "read")` sobre o catálogo real do dono (48 skills, extraídas do log desta sessão),
sem nenhuma variável de ambiente:

```text
{"catalog_chars_in_running_binary":18416,"skills_in":48,"output_chars_main":7969,"entries":48,
 "with_description":16,"with_location":16,"name_only_without_location":32}
header line: Use the read tool to load a skill's file when the task matches its description.
last entry: <skill> <name>diagnose</name> </skill>
```

Presença das flags no binário em uso (`grep -a -c` no executável `2.0.3`): `cacheWarming` 20, `NYCODE_PREFIX_CACHE_1H`
2, `NYCODE_MCP_TOOL_SEARCH` 2; as outras dezoito, 0.

## Gate rodado sobre `17d117a78` mais os documentos da auditoria

Depois de `npm ci --ignore-scripts` e `npm run build` (que gera os dados de modelo) na worktree:

```text
npm run check   -> exit 1: 65 erros TS2345, todos "Argument of type '"<modelo aposentado>"' is not assignable"
                   (claude-sonnet-4-5, gemini-2.5-flash, qwen/qwen3.6-27b) em arquivos de teste
./test.sh       -> exit 1: para em scripts/session-context-stats.test.mjs (S09R0-5), que espera claude-sonnet-4-5
vitest (3 arquivos: skills, microcompact, microcompact-and-idle) -> 25 passam, 1 falha
                   (compaction-microcompact.test.ts usa getModel("anthropic", "claude-sonnet-4-5"))
git status      -> só docs/audits/economia-contexto-2026-12-01/ (sem rastreio)
PR #479 OPEN    -> fix(coding-agent): move tests and the OpenCode default off models retired ... (51 arquivos)
```

Os testes de skills existentes passam com o defeito F-01 presente: a suíte não cobre o caso de catálogo acima do
orçamento com carregador `read`.

## Gate rodado sobre `main` + PR #479 (`9bd2bab39`), worktree descartável

```text
npm ci --ignore-scripts -> exit 0
npm run build           -> exit 0
npm run check           -> exit 0 (0 erros TS)
./test.sh               -> exit 0: vitest 1.620 arquivos, 28.597 testes aprovados, 0 falhos; node:test 213 aprovados, 0 falhos
CI remoto do PR #479    -> build-check, ci-static, test (coding-agent | durable | chord | other), bench-pr: SUCCESS; ci-security: FAILURE
CI remoto do main       -> build-check, test (coding-agent), test (other), ci-security: FAILURE
osv-scanner (lockfile do main) -> 1 grupo HIGH/CRITICAL: cross-spawn@7.0.6 sev=9.2 GHSA-ghv9-86vm-4v8m
PR #478 (cross-spawn 7.1.2)    -> package-lock.json da raiz em 7.1.2; packages/coding-agent/install-lock/package-lock.json ainda em 7.0.6
markdownlint (config do repo)  -> exit 0 nos 7 arquivos da auditoria
```

## Conferência cruzada do parser de medição

```text
parser desta auditoria: messages=4006 sessions=20 input=12.430.919 output=2.885.906 cacheRead=618.839.321 cacheWrite=6.273.189 custo=US$ 149,6825
scripts/stats.ts:       messages=4005 sessions=20 input=12.430.917 output=2.884.800 cacheRead=618.220.750 cacheWrite=6.265.859 custo=US$ 149,4412
```

Mesmo diretório (`--home-marcio-source-nycode--`) e período; a diferença de uma mensagem é o turno em curso.
