# Status de implementacao (ZCode v4.0.0 -> nycode)

Atualizado em 2026-11-29. Branch `docs/zcode-vs-nycode-audit`, PR #455.

## Finalizado

### Trilha 1 (commit a61b9130f): achados 01, 21
- Gate de camadas (`scripts/ci/lint/boundaries/layer_boundaries.py`), closure de dist do codemode, baseline DDL SQLite do durable, headers de binarios (`scripts/ci/release/binary_headers.py`).
- Correcao de drift de catalogo nos testes baseten e qwen-token-plan.

### Trilha 2 (commit 7a37e97a6): achados 04, 05, 16, 17, 18, 19, 20
- Trust por digest, timeout de handshake MCP, fencing por `branchGeneration`, `required` sem defaults.
- Isolamento de git (`utils/safe-git.ts`), busca de PATH sem spawn, SHA-256 de fd/rg.
- Ordem `!`/`@file` antes de `$ARGUMENTS`, guarda de ciclos de symlink em skills.
- `sanitizeErrorText`, redacao em crash/bug-report, merge de CA, escrita atomica (`utils/atomic-write.ts`).
- JSONL linear, RPC stop/abort, Job Object suspenso no Windows, startTime em `/proc`, `/context` com breakdown.

### Trilha 3 (commits da track 3; ver git log): achados 02, 03, 06, 13, 23, 26
- 03: jitter positivo em `provider-retry.ts`; classificador de codigos de negocio em `retry.ts`.
- 26: `foldUnsupportedKeywords` em `constrained-sampling.ts` (flag `NYCODE_STRICT_SCHEMA_FOLD=1`); `AimdConcurrencyController` e `ProviderStopError` em `subagent/core/concurrency.ts`; AIMD no codemode durable (`NYCODE_CODEMODE_PROVIDER_STOP=1` para fail-fast); `preferProviderOrError` / `NYCODE_STRICT_PROVIDER_SCOPE=1` em `model-resolver.ts`.
- 13: retry unico de completion vazia e `signedReasoningReset` via `appendContextEdit` em `agent-session.ts`.
- 23: agrupamento contiguo de lotes, aviso de repeticao >=3 no toolResult, continuacao `length` (`NYCODE_OUTPUT_TOKEN_CONTINUE=1`) em `agent-loop.ts`.
- 02/06: `test/suite/prefix-continuity.*` e `session-state-matrix.test.ts`.

**Verificacao da trilha 3 (2026-11-29):** testes diretos verdes — `agent-loop-hardening` (3), `zcode-track3-loop-retry-aimd` (6, apos correcao do script de fila do teste de signedReasoningReset: o handler agora e reutilizavel porque o repair consome uma chamada extra na mesma turn), `prefix-continuity` + `session-state-matrix` (4), `agent` (99, suite toda), `ai` (88 nos 3 arquivos tocados), `durable/codemode` (59), mais suites de regressao de `coding-agent` (retry-events, codemode, boundaries, runtime, prompt, compaction: 140+). `npm run check` verificado verde.

## Pendente

- Trilha 4 (nenhum codigo escrito): achados 07, 08, 09, 10, 11, 12, 14, 15, 22, 24, 25.
- Gates completos: `./test.sh` integral, `scripts/ci/run-static.sh` (diff-cover >= 80%), `bench-pr` honesto.
- Titulo/labels/corpo da PR como Epic.
- CHANGELOGs `## [Unreleased]` das trilhas 1-3 (ADR/spec ficaram como pendencia documentada; ver prompt goal).

## Decisoes de design em aberto
- Comportamento do modelo (classe B) so entra por padrao se for correcao de bug sem tokens; o resto fica atras de flag `NYCODE_*` ate eval.
- Trilha 3 mudou `AgentLoopConfig` (campos novos, todos opcionais).
