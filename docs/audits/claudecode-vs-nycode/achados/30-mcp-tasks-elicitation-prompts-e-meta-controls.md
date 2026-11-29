# Achado 30 — MCP `2026-07-28`: Tasks Assíncronas, Elicitation, Prompts, `alwaysLoad`, `_meta` Controls, Schema Flatten e `nycode mcp serve`

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `30` |
| **Classe** | `B` (altera capacidades negociadas no protocolo MCP, schemas de entrada de ferramentas MCP, limites de output/truncamento, retry/paralelismo e exposição via `alwaysLoad`/`tool_search`) |
| **Prioridade** | `P2` |
| **Tamanho** | `G` |
| **Onda / PR proposto** | Onda 3 — PR 3.5 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 31 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 0.2 (Achados 02 e 07 — conectar `--mcp-config`/`managed-mcp.json` e limites anti-DoS em MCP stdio/payloads), PR 0.4 (Achado 09) |
| **Exige ADR?** | Não obrigatório (extensão do protocolo MCP padrão aberto em `packages/mcp`); recomendável nota em `docs/ADR.md` apenas se mudar o contrato público de `nycode mcp serve` |

---

## 2. O que o Claude Code faz (com evidência)

Documentado em `https://code.claude.com/docs/en/mcp`, `cli-help/mcp.txt:1-35`, `CHANGELOG.md` e `claude-agent-sdk-ts` `v0.3.332`:

1. **MCP Tasks assíncronas (`io.modelcontextprotocol/tasks`, protocolo `2026-07-28`, `CHANGELOG` `v2.1.304`/`v2.1.319`):** jobs longos gerenciados pelo servidor MCP (exports, builds, pipelines) continuam rodando mesmo após o usuário sair do CLI; o cliente faz polling via `tasks/get` (`pollIntervalMs` 250–30.000 ms), responde estados `input_required` via `tasks/update` (inclusive `elicitation/create` e `roots/list`), persiste referências em `~/.claude/projects/<p>/<session-id>/mcp-tasks/` e retoma o acompanhamento automaticamente no `--resume`.
2. **Elicitation (`form` e `url`, `CHANGELOG` `v2.1.76`/`v2.1.281`/`v2.1.287`; `mcp.md`):** o cliente declara `capabilities.elicitation: { form: {}, url: {} }`, exibe formulários estruturados ou abre URLs no navegador (com limite de ~8.000 chars na URL escapada) quando um servidor solicita entrada do usuário, interceptável pelos hooks `Elicitation` / `ElicitationResult`.
3. **MCP Prompts (`mcp.md`):** servidores com `capabilities.prompts` têm seus prompts expostos como comandos slash `/<server>:<prompt>` e `/mcp__<server>__<prompt>` com autocomplete de argumentos.
4. **Carregamento seletivo `alwaysLoad` + orçamento de Tool Search (`CHANGELOG` `v2.1.121`; `mcp.md`):** servidores em `.mcp.json` aceitam `alwaysLoad: true | false` e ferramentas individuais podem declarar `_meta["anthropic/alwaysLoad"]: true`, promovendo ferramentas essenciais para upfront enquanto mantêm o restante diferido via `ToolSearch`.
5. **Auto-background de calls MCP >2 min (`CHANGELOG` `v2.1.212`, `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS`):** chamadas MCP síncronas longas na conversa principal são movidas para background após 2 min para não bloquear o turno.
6. **Controles `_meta` por ferramenta (`CHANGELOG` `v2.1.91`; `mcp.md`; `permission-modes.md`):**
   - `_meta["anthropic/maxResultSizeChars"]` (até **500.000 chars**): permite que ferramentas específicas (ex.: dumps estruturados) ultrapassem o teto padrão de persistência em disco sem truncamento prematuro.
   - `_meta["anthropic/requiresUserInteraction"]: true`: força confirmação humana em **todos** os modos de permissão, inclusive `auto` e `bypassPermissions`.
7. **Retry automático e paralelismo via `ToolAnnotations` (`mcp.md`):** `annotations.readOnlyHint` e `annotations.idempotentHint` habilitam retry automático em queda de conexão de transporte e execução paralela segura para chamadas somente leitura.
8. **Robustez de JSON Schema (`mcp.md`, `v2.1.300+`):** achata combinadores raiz (`anyOf`/`oneOf`/`allOf`), valida draft 2020-12, exclui ferramentas com nome qualificado >128 chars e degrada para schema sem parâmetros se a API do modelo recusar o schema da ferramenta.
9. **Subcomandos CLI (`cli-help/mcp.txt:1-35`):** além de `add`/`remove`/`list`/`login`/`logout`, oferece `serve` (expõe ferramentas locais como servidor MCP stdio, retornando `backgroundOutputPath` desde `v2.1.295`), `add-json <name> <json|->` (`v2.1.327`), `get <name>` e `reset-project-choices`.

---

## 3. Como o `nycode` faz (`arquivo:linha`)

O runtime MCP do `nycode` (`packages/mcp/src/` + `packages/coding-agent/src/extensions/mcp/`) já possui uma base sólida — Streamable HTTP `2025-11-25`, OAuth 2.1 completo (RFC 9728/8414/9207/8707, PKCE S256, DCR, step-up SEP-2350), `codemode` em QuickJS-WASM, BM25 Unicode em `tool_search` e desconexão ociosa de 30s — mas apresenta lacunas concretas verificadas no snapshot `34ac275fc`:

- **Protocolo parado em `2025-11-25` sem MCP Tasks:** `packages/mcp/src/protocol/types.ts:4,72-74` já tipa `ToolExecution.taskSupport?: "forbidden" | "optional" | "required"`, mas não há nenhum método `tasks/get`, `tasks/result`, `tasks/update` ou `tasks/cancel` em `packages/mcp/src/client.ts` nem persistência de tasks por sessão.
- **Elicitation é apenas placeholder:** `packages/mcp/src/protocol/types.ts:27` declara `elicitation?: Record<string, unknown>` em `ClientCapabilities`, mas nunca é anunciado nem tratado no `McpClient`.
- **MCP Prompts ausentes:** `packages/mcp/src/protocol/types.ts:33` tipa `ServerCapabilities.prompts`, mas `extensions/mcp/` não chama `prompts/list`/`prompts/get` nem registra `/<server>:<prompt>`.
- **`alwaysLoad` não suportado e `tool_search.limit` sem teto superior:** `extensions/mcp/config.ts:51-76` só conhece `exposure` e `toolExposure` (não lê `alwaysLoad` nem `_meta["anthropic/alwaysLoad"]`). Em `packages/coding-agent/src/extensions/tool-search/tool.ts:22,266-268,337-339`, `limit` não tem teto máximo: o modelo pode pedir `limit: 500` e despejar centenas de definições no contexto de uma só vez.
- **Sem auto-background para calls MCP longas:** `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:50` aplica timeout fixo `DEFAULT_TIMEOUT_SECONDS = 60` sem opção de mover para background após 2 min no interativo.
- **Teto de output fixo em 20 KiB e `_meta` ignorado:** `packages/mcp/src/output-limit.ts:9,28-30` fixa `MCP_OUTPUT_MAX_BYTES = 20 * 1024` sem aceitar override via `_meta["anthropic/maxResultSizeChars"]`; `packages/coding-agent/src/extensions/mcp/tools.ts:100` descarta `_meta` do resultado e não inspeciona `_meta["anthropic/requiresUserInteraction"]` no gate de permissão.
- **`ToolAnnotations` extraído mas subutilizado:** `packages/coding-agent/src/extensions/mcp/tools.ts:109-119` copia `readOnlyHint` e `idempotentHint` para `ToolDefinition.annotations`, mas `extensions/mcp/runtime/runtime.ts` só faz retry de conexão (`CONNECT_RETRY_DELAYS_MS = [250, 1_000]`, `:53`), **não** faz retry automático de `tools/call` em queda de transporte para ferramentas `readOnlyHint || idempotentHint`.
- **Normalização mínima de schema:** `packages/mcp/src/input-schema.ts:7-13` (`normalizeMcpInputSchema`) apenas garante `type: "object"` e `properties: {}`, deixando `anyOf`/`oneOf`/`allOf` na raiz intactos (causando erro 400 em APIs estritas).
- **CLI `nycode mcp` com apenas 5 subcomandos:** `packages/coding-agent/src/extensions/mcp/cli/cli.ts:34-77` implementa `add`, `remove`, `list`, `login` e `logout`; faltam `serve`, `add-json`, `get` e `reset-project-choices`.

---

## 4. Diferença concreta

| Recurso | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| MCP Tasks (`io.modelcontextprotocol/tasks`) | Polling `tasks/get`, `input_required`, persistência + retomada em `--resume` | Tipo `taskSupport` apenas (`protocol/types.ts:73`), zero runtime |
| Elicitation (`form` / `url`) | Completo + hooks `Elicitation`/`ElicitationResult` | Placeholder em `protocol/types.ts:27`, zero handler |
| MCP Prompts | `/<server>:<prompt>` + `/mcp__<server>__<prompt>` | Ausente (`prompts` ignorado) |
| `alwaysLoad` + cap `tool_search.limit` | `alwaysLoad` por servidor e `_meta["anthropic/alwaysLoad"]` | Sem `alwaysLoad`; `tool_search.limit` sem limite superior (`tool-search/tool.ts:337`) |
| Auto-background MCP | Calls >2 min (`CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS`) | Timeout fixo 60s (`runtime.ts:50`), sem background |
| `_meta` controls | `maxResultSizeChars` (até 500K) + `requiresUserInteraction` (nem `bypass` pula) | Fixo 20 KiB (`output-limit.ts:9`); `_meta` ignorado (`tools.ts:100`) |
| Retry em queda de transporte | Automático quando `readOnlyHint` ou `idempotentHint` | Apenas retry de handshake HTTP, sem retry de `tools/call` |
| Schema raiz `anyOf`/`oneOf`/`allOf` | Flatten automático + fallback seguro | Passado cru (`input-schema.ts:7-13`), sujeito a rejeição pela API |
| CLI `mcp` | 10 subcomandos (incl. `serve`, `add-json`, `get`, `reset-project-choices`) | 5 subcomandos (`cli.ts:34-77`) |

---

## 5. Benefício

1. **Suporte completo a servidores MCP modernos (`2026-07-28`):** integrações de longa duração (CI, análise estática, data warehouses, deploy) deixam de falhar por timeout de 60 s e sobrevivem a reinícios da sessão.
2. **Interatividade padronizada sem hacks:** servidores MCP podem coletar parâmetros estruturados (`form`) ou fluxos de consentimento/autenticação (`url`) diretamente pela TUI/RPC, e expor prompts curados via `/server:prompt`.
3. **Economia e controle de contexto:** `alwaysLoad` seletivo evita carregar servidores inteiros upfront; o teto em `tool_search.limit` impede explosão acidental de contexto; `_meta["anthropic/maxResultSizeChars"]` evita truncar resultados estruturados que o modelo precisa ler integralmente.
4. **Segurança e interoperabilidade:** `_meta["anthropic/requiresUserInteraction"]` protege operações sensíveis mesmo sob `bypassPermissions`; `nycode mcp serve` permite que outros clientes/IDEs usem o `nycode` como servidor MCP stdio; `add-json`/`get`/`reset-project-choices` completam automação de setup.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens de prefixo / turno** | **`0` tokens** fora de sessões com servidores MCP configurados. Em sessões com MCP, `alwaysLoad` seletivo e teto em `tool_search.limit` **reduzem** desperdício; `_meta["anthropic/maxResultSizeChars"]` só aumenta o tool result de tools que o declarem explicitamente (teto duro 500K chars) |
| **Latência** | Desprezível no handshake (`+1` campo em `capabilities`). Polling de MCP Tasks usa intervalo cooperativo do servidor (`250–30.000 ms`) sem bloquear o event loop. Retry de `tools/call` idempotente adiciona latência apenas em falhas transientes de rede/pipe |
| **Manutenção** | **Alta (`G`)**: adiciona cliente de Tasks com persistência/retomada, handler bidirecional de Elicitation, flattening de JSON Schema (testar contra Anthropic/OpenAI/Gemini), e servidor stdio em `nycode mcp serve` |

---

## 7. Riscos

1. **Injeção de contexto / prompt injection via Elicitation e MCP Prompts:** um servidor MCP comprometido pode tentar enganar o usuário em formulários/URLs ou injetar instruções via prompt. **Mitigação:** em `url` elicitation, validar esquema estritamente `https://` (ou `http://localhost` em dev), teto de 8.000 chars escapados, exibir claramente domínio + nome do servidor MCP solicitante e exigir confirmação antes de abrir navegador; em `form`, exibir banner identificando o servidor de origem; nunca aprovar elicitation automaticamente em `-p` sem hook `Elicitation` explícito.
2. **Estouro de contexto por `_meta["anthropic/maxResultSizeChars"]`:** um servidor mal-configurado pode declarar `500000` em toda tool. **Mitigação:** limitar `maxResultSizeChars` a `min(declared, 500_000, availableContextChars * 0.25)` e manter teto duro de payload de transporte de 16 MiB (Achado 07).
3. **Execução duplicada no retry de `tools/call`:** servidores MCP podem marcar `idempotentHint: true` incorretamente. **Mitigação:** fazer retry no máximo 1x, somente em erro de transporte/sessão expirada (404 `McpSessionExpiredError` / queda de socket antes de resposta), nunca em erro de aplicação `isError: true`.
4. **Hang em `-p` por auto-background de MCP >2 min:** mesma lição do Achado 29 — auto-background de calls MCP **só ativa em modo interativo (`ctx.hasUI === true`)**; em `-p` respeita o timeout configurado da chamada.
5. **Exposição excessiva em `nycode mcp serve`:** expor `bash`/`edit`/`write` sem controle em servidor stdio. **Mitigação:** passar todas as chamadas recebidas em `nycode mcp serve` pelo motor de permissões nativo (`core/permissions/gate.ts`) + opção `--tools` / `--cwd` explícita.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) e `@anthropic-ai/claude-agent-sdk` (`v0.3.332`) são software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum código proprietário é portado. O protocolo MCP (`2026-07-28`, `io.modelcontextprotocol/tasks`, Elicitation, Prompts, `ToolAnnotations`) é especificação aberta do Model Context Protocol; os metadados de interoperabilidade (`_meta["anthropic/maxResultSizeChars"]`, `_meta["anthropic/requiresUserInteraction"]`, `_meta["anthropic/alwaysLoad"]`) e os subcomandos CLI são implementados em clean-room diretamente sobre `packages/mcp` e `extensions/mcp/`.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `packages/mcp/src/protocol/types.ts`: atualizar `LATEST_PROTOCOL_VERSION` para `"2026-07-28"` (mantendo `"2025-11-25"` e anteriores em `SUPPORTED_PROTOCOL_VERSIONS`), adicionar tipos de `tasks/*`, `elicitation/create`, `prompts/list`, `prompts/get` e `ClientCapabilities.elicitation`.
- `packages/mcp/src/client.ts`: suportar negociação de `tasks` e `elicitation`, callbacks `onElicitation`, métodos `listPrompts()`, `getPrompt()`, `getTask()`, `getTaskResult()`, `updateTask()`, `cancelTask()`, e suporte a `tools/call` com criação de task assíncrona.
- `packages/mcp/src/input-schema.ts`: implementar flatten de `anyOf`/`oneOf`/`allOf` na raiz do schema (mesclando `properties`/`required` quando possível ou convertendo para objeto compatível com descrição preservada) + fallback seguro sem parâmetros se schema for irreconciliável; rejeitar nomes qualificados >128 chars.
- `packages/mcp/src/output-limit.ts`: parametrizar `limitMcpContent(content, saveOutput, maxBytesOverride?)` respeitando teto máximo de 500.000 chars.
- `packages/mcp/src/server-stdio.ts` (novo): servidor MCP stdio leve (JSON-RPC 2.0 sobre `stdin`/`stdout`, expondo `initialize`, `tools/list`, `tools/call` e cancelamento) para `nycode mcp serve`.
- `packages/coding-agent/src/core/mcp-servers.ts` e `packages/coding-agent/src/extensions/mcp/config.ts`: adicionar `alwaysLoad?: boolean` por servidor e mapeamento de `_meta["anthropic/alwaysLoad"]` na resolução de `exposure`.
- `packages/coding-agent/src/extensions/mcp/tasks.ts` (novo): gerenciador de MCP Tasks (polling 250–30.000 ms, tratamento de `input_required`, persistência JSON em `<agentDir>/mcp-tasks/<sessionId>.json`, retomada no `session_start`, cancelamento via `task_stop`).
- `packages/coding-agent/src/extensions/mcp/elicitation.ts` (novo): UI interativa para `form` (renderização de campos do schema via `ctx.ui.input`/`select`/`confirm`) e `url` (confirmação com domínio + `openBrowser`), disparando hooks `Elicitation` e `ElicitationResult`.
- `packages/coding-agent/src/extensions/mcp/prompts.ts` (novo): registro dinâmico de `/<server>:<prompt>` e `/mcp__<server>__<prompt>` (usando `unregisterCommand` quando `prompts/list_changed` disparar ou na desconexão).
- `packages/coding-agent/src/extensions/mcp/tools.ts` e `runtime/runtime.ts`: aplicar `_meta["anthropic/maxResultSizeChars"]`, `_meta["anthropic/requiresUserInteraction"]` (no gate de `tool_call`, imune a `bypass`), retry 1x em falha de transporte para `readOnlyHint || idempotentHint`, e auto-background após `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS` (padrão 120.000 ms, somente `hasUI`).
- `packages/coding-agent/src/extensions/tool-search/tool.ts`: adicionar `MAX_TOOL_SEARCH_LIMIT = 30` (clampando `limit` com aviso no resultado se excedido).
- `packages/coding-agent/src/extensions/mcp/cli/cli.ts`: adicionar subcomandos `serve`, `add-json <name> <json|->`, `get <name>` e `reset-project-choices`.

### 9.2 Contrato

```ts
// packages/mcp/src/protocol/types.ts
export const LATEST_PROTOCOL_VERSION = "2026-07-28";
export const SUPPORTED_PROTOCOL_VERSIONS = [
   LATEST_PROTOCOL_VERSION,
   "2025-11-25",
   "2025-06-18",
   "2025-03-26",
   "2024-11-05",
] as const;

export interface McpTaskSnapshot {
   taskId: string;
   server: string;
   tool: string;
   status: "working" | "input_required" | "completed" | "failed" | "cancelled";
   pollIntervalMs: number;
   updatedAt: number;
}

export interface ElicitationRequest {
   mode: "form" | "url";
   message: string;
   requestedSchema?: Record<string, unknown>; // quando mode === "form"
   url?: string; // quando mode === "url" (validado <= 8000 chars, https)
   elicitationId?: string;
}

export interface ElicitationResponse {
   action: "accept" | "decline" | "cancel";
   content?: Record<string, unknown>;
}

// packages/coding-agent/src/extensions/tool-search/tool.ts
export const MAX_TOOL_SEARCH_LIMIT = 30;

// Metadados reconhecidos em Tool._meta (extensions/mcp/tools.ts)
// - "anthropic/alwaysLoad": boolean
// - "anthropic/maxResultSizeChars": number (clampado em 500_000)
// - "anthropic/requiresUserInteraction": boolean (ignora bypass/auto)
```

### 9.3 Passos de implementação

1. Atualizar `packages/mcp/src/protocol/types.ts`, `client.ts`, `input-schema.ts` e `output-limit.ts` mantendo 100% compatibilidade com servidores `2025-11-25` e anteriores.
2. Implementar `tasks.ts`, `elicitation.ts` e `prompts.ts` em `extensions/mcp/`, integrando com `RunRegistry` (`task_stop`) e hooks `Elicitation`/`ElicitationResult`.
3. Implementar `alwaysLoad`, `_meta` controls (`maxResultSizeChars`, `requiresUserInteraction`), retry de `readOnlyHint`/`idempotentHint`, auto-background interativo (>2 min) e `MAX_TOOL_SEARCH_LIMIT = 30` em `tool-search/tool.ts`.
4. Implementar `packages/mcp/src/server-stdio.ts` e os 4 novos subcomandos CLI (`serve`, `add-json`, `get`, `reset-project-choices`) em `extensions/mcp/cli/cli.ts`.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>` (usando servidores MCP mock in-memory/loopback de `packages/mcp/src/testing/`):
- `packages/mcp/test/tasks.test.ts`: criação de task, polling `working -> input_required -> completed`, resposta via `tasks/update`, cancelamento, persistência e retomada em nova instância de sessão.
- `packages/mcp/test/elicitation.test.ts`: modos `form` e `url`, rejeição de `javascript:`/`file://` e URL >8.000 chars, comportamento sem UI (declina limpo) e interceptação por hook `Elicitation`.
- `packages/mcp/test/prompts.test.ts`: `prompts/list`, `prompts/get` com argumentos e atualização em `prompts/list_changed`.
- `packages/mcp/test/input-schema-flatten.test.ts`: flatten de `anyOf`/`oneOf`/`allOf` na raiz e filtro de nomes >128 chars.
- `packages/coding-agent/test/harness/mcp/meta-and-retry.test.ts`: `alwaysLoad` por servidor e por tool, `maxResultSizeChars` (clamp 500K), `requiresUserInteraction` bloqueando mesmo sob `bypassPermissions`, retry 1x em queda para `readOnlyHint`/`idempotentHint` e 0 retry para tools mutáveis, cap `MAX_TOOL_SEARCH_LIMIT = 30`.
- `packages/coding-agent/test/harness/mcp/cli-subcommands.test.ts`: testes E2E de `nycode mcp serve` (cliente MCP conectando via stdio e chamando `read`), `add-json` (inline e `-` stdin), `get` e `reset-project-choices`.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md` (notando `docs/bench/sota-2026-11-25.md:110`: nenhuma suíte atual s1–s9 chama MCP):
1. **Eval dedicada MCP em `packages/evals/evals/mcp-2026.eval.ts` (com servidor MCP local mock + faux provider):** medir taxa de conclusão, consumo de tokens de prefixo com `alwaysLoad` seletivo vs upfront, sucesso na retomada de MCP Task assíncrona, e contenção de `requiresUserInteraction` sob `bypass`.
2. **Gate de PR (`bench-pr`, fila única):** executar `bench/tools/bench-pr.sh --pr <N>` contra `docs/bench/baseline-main` (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`) provando **0 impacto** no custo, nos turnos e no `first_request_tokens` quando nenhum servidor MCP está configurado (IC90 > −10 pp, custo ≤ 1,05×, turnos ≤ 1,05×).

---

## 10. Critério de aceite

- Cliente MCP negocia `2026-07-28` com degradação graciosa para `2025-11-25` e anteriores.
- MCP Tasks sobrevivem à saída do CLI e retomam polling/resultado ao reabrir a sessão (`--session`).
- Elicitation (`form` e `url`) funciona na TUI, falha seguro sem UI e valida URLs (https, ≤ 8.000 chars).
- MCP Prompts aparecem como `/<server>:<prompt>` e `/mcp__<server>__<prompt>`.
- `alwaysLoad`, `MAX_TOOL_SEARCH_LIMIT = 30`, `_meta["anthropic/maxResultSizeChars"]` (clamp 500K), `_meta["anthropic/requiresUserInteraction"]` (imune a `bypass`), retry em `readOnlyHint`/`idempotentHint`, flatten de `anyOf`/`oneOf`/`allOf` raiz e auto-background interativo (>2 min, proibido em `-p`) validados por testes automatizados.
- `nycode mcp serve`, `add-json`, `get` e `reset-project-choices` funcionais e documentados no `--help`.
- `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Chaves de desativação:** `NYCODE_MCP_PROTOCOL_VERSION=2025-11-25` força negociação da revisão anterior (desligando Tasks e Elicitation sem reverter código); `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS=0` desliga auto-background MCP.
- **Reversão de código:** revert do PR remove `tasks.ts`, `elicitation.ts`, `prompts.ts` e `server-stdio.ts` sem quebrar arquivos `mcp.json` existentes (chaves desconhecidas como `alwaysLoad` são ignoradas de forma segura após reverter ou migradas para `exposure: "direct"`).
