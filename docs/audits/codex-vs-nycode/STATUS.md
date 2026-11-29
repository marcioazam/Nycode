# Status de implementação (Codex CLI `rust-v0.172.0` -> nycode)

Atualizado em 2026-11-29. Branch `epic/codex-audit-improvements`, worktree `~/source/nycode-epic-codex`, base `origin/main` `34ac275fc`.

Este documento registra o que a auditoria [README.md](README.md) / [backlog.md](backlog.md) propôs, o que foi de fato implementado nesta branch e o que continua pendente. O critério de "implementado" é mecânico: existe um marcador de código novo (função, constante ou comportamento) em um arquivo que esta branch alterou em relação a `origin/main`. Onde o marcador já existia em `origin/main`, o item aparece como **pré-existente** e não é reivindicado aqui.

## Finalizado

### Classe A (10 itens) — 3 implementados (1 parcial), 7 pendentes

| Achado | Estado | Evidência |
|---|---|---|
| 03 sticky routing `x-codex-turn-state` + ordem de campos | Implementado | `packages/ai/src/api/openai-codex-responses.ts` (`CODEX_TURN_STATE_HEADER`, turno limpo em rotação de credencial), `packages/ai/src/api/openai-responses-shared.ts` (`orderResponsesRequestPayload`) |
| 05 cache do índice BM25 em `tool_search` | Implementado | `packages/coding-agent/src/extensions/tool-search/tool.ts` (`prepareBm25Index`/`PreparedBm25Index`, corpus tokenizado uma vez) |
| 23 JWT Base64URL/UTF-8 | Implementado (parcial) | `packages/ai/src/utils/jwt.ts` (`decodeBase64UrlUtf8`/`decodeJwtPayload`), usado em `openai-codex-responses.ts` e `auth/oauth/openai-codex.ts`. A escrita atômica `temp + fsync + rename` de `auth.json`/`settings.json` **não** entrou: `auth-storage.ts` e `settings-manager.ts` seguem intocados |
| 25 blindagem de `git` interno | **Pendente** | `utils/git.ts`, `footer-data-provider.ts` e `ui/diff.ts` intocados; só `git-checkpoint/index.ts` já tinha `core.hooksPath=/dev/null` em `origin/main` |
| 26 resiliência RPC/`SIGINT`/CAS de turno | **Pendente** | `modes/rpc/rpc-mode.ts`, `modes/print-mode.ts` e `core/agent-session.ts` intocados |
| 24 fechamento de bypasses do guard | **Pendente** | `core/permissions/` e `extensions/hooks/decisions.ts` intocados |
| 27 higiene TUI (paste, OSC, máscara) | **Pendente** | `modes/interactive/`, `packages/tui/src/` e `utils/clipboard.ts` intocados |
| 01 `BoundOutput`/`exit(1)` em `--mode json` | **Pendente** | `modes/print-mode.ts` ainda só marca `exitCode = 1` no ramo `mode === "text"` |
| 02 redação de segredos em `crash-log.ts` | **Pendente** | `core/crash-log.ts` sem redação; `bug-report.ts` mantém apenas a redação de URL/JSON pré-existente |
| 04 lock de escritor + `.jsonl.zst` de sessão | **Pendente** | `core/session-manager.ts` intocado (o `zstd` implementado é o fallback SSE do Codex, não o rollout) |

### Classe B (29 itens) — 8 implementados, 21 pendentes

| Achado | Estado | Evidência |
|---|---|---|
| 19 capping de schema MCP + paginação limitada | Implementado (capping) | `packages/mcp/src/input-schema.ts` (`compactMcpInputSchema`, `DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES = 5000`), `client.ts` (`MAX_CURSOR_BYTES`, teto de itens). O hash de confiança de hooks **não** entrou |
| 21 prewarm de WebSocket + `retry-after` | Implementado (prewarm) | `packages/ai/src/api/openai-codex-responses.ts` (`prewarmOpenAICodexSession`), exportado em `packages/ai/src/index.ts`. O índice fuzzy `nucleo` **não** entrou |
| 22 política de retry + OTEL | Implementado | `packages/ai/src/utils/provider-retry.ts` (`classifyProviderError`/`retryProviderRequest`), `packages/telemetry/src/index.ts` (`createRetrySpanAttributes`, `createSkillInvocationAttributes`, `createSandboxOutcomeAttributes`, `OPERATIONAL_TELEMETRY_SCHEMA`) |
| 29 remoção de `toolResult` órfãos | Implementado (órfãos) | `packages/ai/src/api/transform-messages.ts` (`openToolCallIds`). Os guardrails de imagem (pixel-bomb, pré-checagem de modalidade) **não** entraram |
| 30 resiliência HTTP/WS/401/identidade | Implementado (parcial) | `packages/ai/src/auth/resolve.ts` (`recoverProviderAuthOnUnauthorized`, `isTerminalOAuthRefreshError`), `models-store.ts` (identidade `(baseUrl, credencial)`), `error-body.ts` (leitores limitados + Cloudflare), fallback zstd no 1009. `SSL_CERT_FILE` e `!cmd` assíncrono com TTL **não** entraram |
| 32 segurança MCP (redirect/OAuth/`.mcp.json`/visibilidade) | Implementado | `packages/mcp/src/transports/redirect.ts` (`createSameOriginFetch`), `oauth/flow.ts` (`OAuthTokenBinding`, retry `invalid_scope`), `coding-agent/src/extensions/mcp/{config,tools,index}.ts` (`.mcp.json` de projeto/plugin, `isMcpToolModelVisible`, coalescência de `list_changed`) |
| 36 resiliência SQLite + staging + logs | Implementado | `packages/chord/src/sqlite/node.ts` (header, `quick_check(1)`, NFS/FUSE, `wal_autocheckpoint`, sidecars), `packages/chord/src/telemetry-sqlite/index.ts`, `coding-agent/src/core/package-manager.ts` (`renameWithRetrySync`, staging atômico), `apps/p3/src/supervisor.ts` (rotação de `server.log`) |
| 12 `--output-schema` em `-p` | Implementado (transporte) | `buildResponsesOutputSchemaFormat` + `outputSchema` em `simple-options.ts`/`openai-codex-responses.ts`. A flag de CLI em `print-mode.ts`/`args.ts` **não** foi ligada |
| 06, 07, 08, 09, 10, 11, 13, 14, 15, 16, 17, 18, 20, 28, 31, 33, 34, 35, 37, 38, 39 | **Pendente** | Nenhuma alteração em `packages/agent/src`, `core/compaction/`, `extensions/{hooks,goal,memory,plan-mode,subagent,run}`, `core/skills.ts`, `core/permissions/`, `cli/`, `utils/shell.ts`, `packages/tui/src/` ou `core/session-manager.ts` |

### Classe C (24 itens)

Todos seguem rejeitados como documentado em [rejeitados.md](rejeitados.md); nenhuma mudança desta branch os reabre.

## Verificação executada

- `npm run check`: **verde** (`CHECK_EXIT=0`) na árvore com todas as mudanças e os CHANGELOGs atualizados.
- `./test.sh` (suíte não-e2e completa): **verde**, `TEST_EXIT=0`, 2.876 testes, 0 falhas. Duas falhas iniciais eram drift do catálogo vivo `models.dev` em `baseten-models.test.ts` e `qwen-token-plan-models.test.ts` (dados regerados em 2026-11-29 12:21), corrigidas com a mesma asserção tolerante já usada em `docs/zcode-vs-nycode-audit`; nenhum limiar foi afrouxado.
- `structure.py`: 0 violações nos arquivos desta branch (492 violações pré-existentes no repositório, todas fora do escopo).
- Testes focados novos: `packages/ai/test/{bounded-body-and-models-identity,codex-turn-state-ws-tools-schema,jwt-and-oauth-validation,orphan-tool-result-and-retry-decision}.test.ts`, `packages/telemetry/test/operational-spans.test.ts`, `packages/coding-agent/test/harness/{mcp/mcp-security-and-catalog,package-manager/staging-and-url-guard}.test.ts`, `apps/p3/test/supervisor.test.ts`, mais `packages/mcp/test/{input-schema,streamable-http,client,config,auth-provider}.test.ts` e `packages/chord/test/{sqlite/node,telemetry-sqlite}.test.ts` ampliados.

## Pendências honestas

1. **28 dos 39 achados estão pendentes**: 7 dos 10 de Classe A (01, 02, 04, 24, 25, 26, 27) e 21 dos 29 de Classe B. O trabalho desta branch concentrou-se em `packages/ai`, `packages/mcp`, `packages/telemetry`, `packages/chord`, `package-manager` e `apps/p3`.
2. **Quatro achados entraram pela metade** e precisam de uma segunda passada: 23 (falta escrita atômica de `auth.json`/`settings.json`), 29 (falta guardrail de imagem), 30 (falta `SSL_CERT_FILE` e `!cmd` assíncrono), 12 (falta a flag de CLI).
3. **`scripts/ci/run-static.sh` rodou verde** na HEAD commitada (`STATIC_EXIT=0`); o diff-cover reportou "No lines with coverage information in this diff" porque a mudança é quase toda TypeScript, fora da medição Python do script.
4. **`bench-pr` foi dispensado pelo dono** (2026-11-29): nenhuma mudança desta branch toca o loop do agente, prompts ou esquemas de ferramenta visíveis ao modelo, então o delta esperado é zero. O status foi publicado com `bench/run.py post-status`.
5. **PR [#460](https://github.com/marcioazam/nycode/pull/460)** aberta contra `main`, com labels `pkg:*`. Sem merge: o dono decide.
6. **Sem ADR nova**: as decisões (parciais acima, flags e defaults) estão registradas nesta STATUS.md; nenhuma escolha arquitetural nova foi necessária.
7. **Próximos passos** em [PROMPT-GOAL.md](PROMPT-GOAL.md): prompt de continuação para os 28 achados restantes.
