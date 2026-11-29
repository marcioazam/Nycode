# Status de implementação (oh-my-pi v19.2.1 -> nycode)

Atualizado em 2026-11-29. Branch `docs/ohmypi-vs-nycode-audit`, PR #452 (OPEN, base `main`).

Referência de escopo: [backlog.md](backlog.md) (10 Classe A + 19 Classe B), fichas em `achados/01..29`.

## Finalizado

### Trilha 1 — `7d0570d6b` (cache, contexto e memória)

- **01** Isolamento de `<cwd>` do prefixo em cache: `buildAnthropicSystemBlocks` separa o bloco volátil em `packages/ai/src/api/anthropic-messages.ts`; vale para TUI, `-p` e subagentes (antes só o headless fazia `splitCwd`).
- **02** `<memory>` congelado por sessão em `extensions/memory/index.ts` (snapshot no `session_start`), então `memory save` no meio da conversa não invalida o `cacheRead` de 1h.
- **05** Deduplicação de arquivos de contexto contidos (`dedupeContainedContextFiles`) + prazo de descoberta `CONTEXT_DISCOVERY_DEADLINE_MS = 5s` em `core/resource-loader.ts` e `core/system-prompt.ts`.
- **12** (pacote): `prewarm` com `maxTokens: 0` e fallback para 1 (`core/cache-warmer.ts`), `/btw` reaproveitando prefixo quente (`core/ephemeral-turn.ts` + `extensions/ui/btw.ts`), checkpoints de mensagem a cada 15 (`ANTHROPIC_CHECKPOINT_INTERVAL`) e `replay-policy` (`packages/agent/src/replay-policy.ts`, ligado em `agent-loop.ts`).
- **29** (buffer): `withReplaySafeStreamRetry` em `packages/ai/src/utils/stream-replay-retry.ts`.

### Trilha 2 — `505861d9d` (resiliência de stream, orçamentos, fallback e credenciais)

- **06** `ensureUniqueToolCallIds` ligado no `agent-loop.ts` (IDs `<= 40` chars, `_dupN` sem colisão); `extractRetryAfterMs` em `utils/retry.ts` (headers `Retry-After`/`retry-after-ms` e dica no texto do erro) via callback `getRetryHeaders`.
- **19** `fallbackChains` declarativo e `retry.provider.maxInFlightRequests` (`extensions/fallback-chains/index.ts` + `ModelRuntime.acquireProviderSlot`), desligados sob `/travar-modelos`, `NYCODE_BENCH=1` e `NYCODE_NO_FALLBACK=1`.
- **24** (TS puro) `enforceProviderImageBudget` ligado em `transformMessages` (teto por mensagem/requisição e bytes, preserva as imagens mais novas) e `compaction.modelThresholds` (`core/compaction/threshold.ts`). Rust/`ast_grep` seguem rejeitados.
- **25** Pool multi-conta em `core/auth-storage.ts` (`CredentialPoolEntry`) + afinidade de sessão por hash não reversível (`core/credential-pin.ts`, entrada `nycode.credential-pin` no JSONL).
- **27** (parte) `isMediaPayloadRejected` separa 413 de mídia/bytes de `ContextOverflow` em `utils/overflow.ts`; `withStreamIdleTimeout` em `utils/stream-idle.ts`.
- **29** (parte) `healLeakedReasoningText` / `escapeHarmonyControlTokens` em `utils/leaked-thinking.ts` (respeita cercas Markdown).
- **03** (parte) `fitOutputTokensToContextWindow` em `api/simple-options.ts`.

### Trilha 3 — worktree (CLI, timeouts, MCP, guarda fail-closed)

- **26** Re-parse em dois estágios das flags de extensão (`reconcileExtensionFlags` em `cli/args.ts`, aplicado em `main.ts`), `--flag=false`/`--flag=0` para booleanas, teto de `@file` (5 MiB texto / 25 MiB imagem) e sniff binário/UTF-8 (`cli/file-processor.ts`), nomes `NYCODE_*`/`PI_*` no bug report (`core/bug-report.ts`).
- **04** `pathScopedModels` em `settings.json` resolvido por prefixo de diretório mais longo em `core/model-resolver.ts` + `SettingsManager.getEnabledModels(cwd)`.
- **07** Tabela central de timeouts (`core/tools/timeouts.ts`) consumida por MCP e `ExtensionRunner`; reconexão transparente de sessão MCP (`isRecoverableMcpSessionError`: `-32001`, `ECONNRESET`, `EPIPE`, `UND_ERR_SOCKET`, `Transport is closed`) em `extensions/mcp/runtime/runtime.ts`.
- **28** `emitToolCall` fail-closed com timeout pausado enquanto um diálogo de UI está aberto (`core/extensions/runner.ts`, escape `NYCODE_GUARD_FAIL_OPEN=1`), `ManagedTimers` (timers `unref` + limpeza no `session_shutdown`), guarda anti-`Enter` de 250 ms no cartão de confirmação e orientação inline ao recusar (`extensions/folha/confirm.ts` + `core/permissions/gate.ts`).

## Pendente

- **Helpers exportados e ainda não ligados ao caminho de produção** (contrato pronto, testes verdes, zero mudança de comportamento hoje):
  - **03** `fitOutputTokensToContextWindow` — falta chamar em `api/*.ts`/`agent-session.ts`.
  - **27** `isMediaPayloadRejected` e `withStreamIdleTimeout` — falta usar em `agent-session.ts` e no loop de stream.
  - **29** `withReplaySafeStreamRetry` e `healLeakedReasoningText` — falta envolver o stream em `api/*.ts`.
  - **07** `resolveToolTimeoutMs` — falta ler o setting e propagar para os tools.
- **Achados sem código**: 08 (`read-supersede`), 09 (minimizador de `bash`), 10 (`shake`/`SessionHandoff`), 11 (`DiagnosticsLedger` LSP), 13 (`hashline`, benchmark primeiro), 14 (guarda de loop/edição em stream), 15 (`outputSchema`/`isolated` em subagente), 16 (`/guided-goal` + `tokenBudget`), 17 (turno vazio + barreiras `shared`/`exclusive`), 18 (`web_search` API-first), 20 (ofuscação de segredos), 21 (RPC v2/ACP), 22 (`/commit` seletivo), 23 (DAP + leitores estruturados).
- **Gates completos**: `npm run check` verde em 2026-11-29; `./test.sh` e `scripts/ci/run-static.sh` (diff-cover >= 80%) e `bench-pr` ainda não rodados na HEAD final.
- **CHANGELOGs**: não escritos de propósito — a branch não é `main` e o repositório só aceita entrada de changelog em mudança para `main`.
- **PR #452**: título/corpo ainda como auditoria documental; falta virar Epic com a tabela achado → commit → teste.

## Decisões de design

- Achado de Classe B que muda comportamento do modelo só entra por padrão se for correção de bug sem custo de token; o resto fica atrás de flag `NYCODE_*` até eval (mesma regra da auditoria ZCode).
- Nada de Rust/Bazel/`bun:sqlite`: o que dependia disso foi portado em TS puro (24) ou rejeitado (`rejeitados.md`).
- O `CacheWarmer` nunca faz `prewarm` quando o endpoint já recusou `maxTokens: 0` (memória por modelo na sessão).
