# Achado 12 — Protocolo RPC Bidirecional, Fix `RpcClient`, `builtInExtensions` e `WarmQuery`

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; evolução de protocolo de controle/SDK fora da janela do modelo) |
| **Prioridade** | P2 |
| **Tamanho** | G |
| **Onda / PR proposto** | Onda 4 — `PR 4.1` (depende de `PR 0.3` e `PR 3.5`; exige ADR de contrato wire RPC v2 em `docs/ADR.md`) |

---

## O que o Claude Code faz (com evidência)

A auditoria integral do Python Agent SDK (`claude-agent-sdk` `0.2.189`, MIT) e do TypeScript Agent SDK (`@anthropic-ai/claude-agent-sdk` `0.3.332`, documentação `code__agent-sdk__typescript.md`) mostra como o Claude Code opera programaticamente sobre subprocesso JSONL:

1. **Protocolo de controle bidirecional tipado (`claude-agent-sdk-py-ref/src/claude_agent_sdk/_internal/query.py:339-924`, `types.py:2919-3024`):**
   - Três envelopes de controle sobre stdin/stdout JSONL: `control_request` (`request_id`, `request.subtype`), `control_response` (`success` | `error`) e `control_cancel_request` (`:474-480`, cancela a task em voo associada ao `request_id`).
   - **Handshake explícito `initialize` (`query.py:339-417`):** elimina esperas cegas por `sleep`; registra `hooks` (com verificação fail-closed de `hook_on_failure_supported` quando há `onFailure: "block"`), `agents`, `skills` e devolve snapshot das capacidades do servidor.
   - **Callbacks CLI → Host:** `can_use_tool` (`:640-693`, com contexto completo de permissão e resposta `allow` com `updatedInput` ou `deny` com `message`/`interrupt`), `hook_callback` (`:695-709`, invocado por `callback_id`) e `mcp_message` (`:711-729`, ponte JSON-RPC para servidores MCP in-process no host).
   - **Comandos Host → CLI:** `interrupt`, `set_permission_mode`, `set_model`, `rewind_files` (`user_message_id`), `mcp_status`, `mcp_reconnect` (`serverName`), `mcp_toggle` (`serverName`, `enabled`), `stop_task` (`task_id`) e `get_context_usage` (`:843-845`, retornando decomposição detalhada por categoria: `totalTokens`, `maxTokens`, `percentage`, `memoryFiles`, `mcpTools`, `agents`, `autoCompactThreshold`, `isAutoCompactEnabled`).
2. **Pré-aquecimento de subprocessos no TS SDK (`code__agent-sdk__typescript.md:89-205,833-881`, `CHANGELOG.md` `0.2.89`, `0.3.281`, `0.3.282`, `0.3.314`):**
   - `startup()` → `WarmQuery`: inicia o subprocesso e conclui o handshake `initialize` antes da chegada do primeiro prompt (~20× menor latência percebida no 1º turno).
   - `prewarm()` → `SpareProcess.claim({ prompt, options })`: mantém processo reserva antes mesmo de conhecer `cwd` ou sessão (~230–260 MB RAM ociosa).
   - A API V2 preview (`unstable_v2_*`) foi depreciada em `0.2.133` e removida definitivamente em `0.3.142` (`CHANGELOG.md:1181,1223`) em favor de `query()` + `startup()`/`prewarm()`.

---

## Como o `nycode` faz

Inspeção direta em `origin/main` (`34ac275fc`):

1. **Protocolo RPC existente (`packages/coding-agent/src/modes/rpc/rpc-types.ts:20-75`, `rpc-mode.ts`):**
   - Usa JSONL estrito LF-only com 33 comandos de entrada (incluindo diferenciais que o CC não tem: `steer`, `follow_up`, `clear_queue`, `set_steering_mode`, `set_follow_up_mode`, `fork`, `clone`, `get_tree`, `get_entries`, `compact`, `bash`).
   - **Lacunas de controle:** faltam `initialize`, `control_cancel_request`, callbacks `can_use_tool` e `hook_callback`, `set_permission_mode`, `rewind_files`, `mcp_status`, `mcp_reconnect`, `mcp_toggle`, `stop_task`, e `get_context_usage` detalhado (`core/agent-session.ts:4464-4507` retorna apenas `{ tokens, contextWindow, percent }` e nem sequer está exposto em `rpc-types.ts`).
   - **Defeitos em `rpc-mode.ts`:**
     - `editor()` (`:259-276`) cria entrada em `pendingExtensionRequests` sem timeout nem cancelamento, podendo ficar pendente para sempre.
     - `custom()` (`:233-236`) retorna `undefined as never` (pode quebrar extensões que desestruturam o retorno).
     - No comando `prompt` (`:425-429`), qualquer exceção lançada após `preflightSucceeded = true` é silenciosamente engolida no `.catch()`.
2. **Defeitos críticos no `RpcClient` (`packages/coding-agent/src/modes/rpc/rpc-client.ts`):**
   - **Não responde `extension_ui_request` (`:523-543`):** `handleLine()` só resolve `data.type === "response"` e repassa todo o resto para `eventListeners`. Se qualquer extensão ou gate de permissão chamar `ctx.ui.confirm`/`select`/`input`/`editor`, o subprocesso bloqueia aguardando `extension_ui_response` e o `RpcClient` trava até estourar o timeout.
   - **Espera cega de 100 ms no boot (`:132-139`):** `await new Promise((resolve) => setTimeout(resolve, 100))` sem handshake `initialize`.
   - **Timeout fixo de 30 s (`:583`):** não configurável por chamada (quebra comandos longos como `compact` ou `bash`).
3. **Exportação incompleta no SDK TypeScript (`packages/coding-agent/src/index.ts:414-419`):**
   - Exporta apenas `createCodemodeExtension`, `createMcpExtension` e `createToolSearchExtension`, omitindo `builtInExtensions` (`src/extensions/index.ts:62-131`). Consumidores de `createAgentSession()` (`core/sdk.ts:205-250`) não têm acesso direto ao conjunto padrão de extensões da CLI.
4. **Sem pré-aquecimento (`WarmQuery`):** cada execução via `RpcClient` paga todo o custo de spawn Node + carregamento de extensões + descoberta de recursos na hora do primeiro prompt.

---

## Diferença concreta

| Capacidade | Claude Code / Agent SDKs | `nycode` (`34ac275fc`) |
|---|---|---|
| Handshake de inicialização | `initialize` explícito + capacidades | `setTimeout(100)` em `rpc-client.ts:133` |
| Resposta a prompts/UI no cliente | `can_use_tool` + `onElicitation` | `RpcClient` ignora `extension_ui_request` (`rpc-client.ts:523-543`) → deadlock |
| Cancelamento de requisição em voo | `control_cancel_request` | Ausente (`editor()` sem timeout/abort em `rpc-mode.ts:259-276`) |
| Callbacks de permissão e hooks sobre fio | `can_use_tool`, `hook_callback` | Ausente |
| Controles de sessão no fio | `set_permission_mode`, `rewind_files`, `mcp_status/reconnect/toggle`, `stop_task`, `get_context_usage` detalhado | Todos ausentes em `rpc-types.ts` |
| Paridade SDK in-process vs CLI | Mesmas capacidades | `builtInExtensions` não exportado em `src/index.ts:414-419` |
| Pré-aquecimento de subprocesso | `startup()` (`WarmQuery`) / `prewarm()` (`SpareProcess`) | Ausente |

---

## Benefício

1. **Eliminação de deadlocks em integrações headless/RPC:** corrigir `RpcClient` para responder `extension_ui_request` (com fallback `{ cancelled: true }`) e propagar erros pós-preflight torna o modo RPC confiável para automação, frontends alternativos (como `apps/p2`/`apps/p3`) e harnesses externos.
2. **Controle programático completo sem fork de código:** `can_use_tool`, `hook_callback`, `set_permission_mode`, `rewind_files`, `mcp_*`, `stop_task` e `get_context_usage` detalhado permitem construir orquestradores, IDEs e clientes multi-linguagem (incluindo um futuro SDK Python leve) sobre o mesmo binário `nycode --mode rpc`.
3. **Paridade do SDK TypeScript:** exportar `builtInExtensions` em `src/index.ts` elimina o descompasso entre o que `nycode` faz na CLI e o que `createAgentSession()` expõe programaticamente.
4. **Redução drástica de latência no 1º turno em automação:** `WarmRpcClient` (`startup()`) conclui o boot Node + `initialize` antes da chegada da tarefa do usuário.

---

## Custo

- **Tokens / turno:** `0` (alterações exclusivamente no plano de controle RPC/SDK).
- **Latência:** reduzida (remove o `setTimeout(100)` fixo em favor de `initialize` orientado a evento; `WarmRpcClient` amortiza o tempo de boot para ~0 ms na chegada do prompt). Quando um processo `Spare` ocioso está pré-aquecido (opt-in), consome ~120–200 MB de RAM enquanto espera `claim()`.
- **Manutenção:** alta — protocolo RPC passa a ter versão e contrato bidirecional documentado em `docs/ADR.md`, exigindo testes de compatibilidade de fio, tratamento de cancelamento concorrente e prevenção de vazamento de processos filhos (`WarmQuery` / `SpareProcess`).

---

## Riscos

1. **Quebra de clientes RPC existentes:** mudar envelopes de comandos já publicados (`prompt`, `get_state`, etc.) quebraria integradores atuais (ex.: `apps/p2` ou scripts).
   - *Mitigação:* evoluir de forma estritamente **aditiva** (RPC v2 mantém todos os 33 comandos v1 intactos; `initialize` é opcional para clientes v1 e negocia capacidades para v2).
2. **Deadlock reentrante em callbacks `can_use_tool` / `hook_callback`:** se o host chamar um comando RPC síncrono de volta enquanto responde um `control_request` sem despacho concorrente, os dois lados travam.
   - *Mitigação:* no `rpc-mode.ts` e no `RpcClient`, despachar `control_request` de forma assíncrona (não bloqueando o loop de leitura de stdin/stdout), suportar `control_cancel_request` com `AbortController` e aplicar timeout configurável com fail-closed em `can_use_tool`.
3. **Processos órfãos no modo `WarmQuery` / `SpareProcess`:** se o processo pai morrer sem chamar `stop()`, o filho pré-aquecido pode sobreviver.
   - *Mitigação:* encerrar o subprocesso automaticamente quando `stdin` receber `EOF` (comportamento já garantido em `rpc-mode.ts` ao drenar comandos ativos) e registrar cleanup em `exit`/`SIGINT`/`SIGTERM` no cliente.

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os contratos de protocolo e ciclos de vida de pré-aquecimento foram derivados da documentação pública do TypeScript Agent SDK (`code.claude.com/docs/en/agent-sdk/typescript`) e da leitura da interface do Python Agent SDK (`anthropics/claude-agent-sdk-python`, licença MIT). Toda a implementação é desenhada do zero sobre `modes/rpc/` e `core/sdk.ts` do `nycode`, usando apenas sintaxe TypeScript apagável (erasable) e uniões discriminadas com tag explícita conforme `AGENTS.md`.

---

## Spec de execução

### Arquivos a tocar

- `docs/ADR.md`: registrar ADR do protocolo RPC bidirecional v2 (versionamento aditivo, fail-closed em `can_use_tool`, semântica de `control_cancel_request` e `WarmQuery`).
- `packages/coding-agent/src/modes/rpc/rpc-types.ts`:
  - Adicionar novos comandos: `initialize`, `set_permission_mode`, `rewind_files`, `mcp_status`, `mcp_reconnect`, `mcp_toggle`, `stop_task`, `get_context_usage`, `control_cancel_request`.
  - Adicionar envelopes bidirecionais tipados (união discriminada): `RpcControlRequest` (`can_use_tool`, `hook_callback`), `RpcControlResponse`, `RpcPromptErrorEvent`.
  - Definir `RpcContextUsageBreakdown` (total, janela, percentual, por categoria: `system`, `tools`, `projectContext`, `skills`, `messages`, `toolResults`, `autoCompactThreshold`, `autoCompactEnabled`).
- `packages/coding-agent/src/modes/rpc/rpc-mode.ts`:
  - Implementar `initialize` (retornando `{ protocolVersion: 2, capabilities, sessionId, commands, activeTools, model }`, registrando `hookCallbacks` e `canUseToolEnabled`).
  - Conectar `can_use_tool` ao caminho de aprovação em `core/permissions/gate.ts` e `hook_callback` a `extensions/hooks/`.
  - Implementar `control_cancel_request` cancelando `AbortController` de `pendingExtensionRequests` (inclusive `editor` em `:259-276`, agora com timeout/abort) e callbacks em voo.
  - Implementar handlers para `set_permission_mode`, `rewind_files` (delegando a `extensions/git-checkpoint`), `mcp_status`/`mcp_reconnect`/`mcp_toggle` (delegando ao runtime MCP), `stop_task` (delegando a `extensions/run/registry.ts` e `subagent`) e `get_context_usage` detalhado.
  - Em `prompt` (`:425-429`), emitir `{ type: "prompt_error", id, error }` quando ocorrer falha após `preflightSucceeded`.
- `packages/coding-agent/src/modes/rpc/rpc-client.ts`:
  - Adicionar `uiHandler` e `controlHandler` em `RpcClientOptions`; atualizar `handleLine` (`:523-543`) para despachar `extension_ui_request` e `control_request` de forma assíncrona e enviar a resposta (fallback `{ cancelled: true }` para `extension_ui_request` e `{ behavior: "deny", message: "No can_use_tool handler" }` para `can_use_tool`).
  - Substituir `setTimeout(100)` (`:133`) por handshake `initialize` em `start()`.
  - Tornar timeout configurável em `RpcClientOptions.requestTimeoutMs` e por chamada em `send()`.
  - Expor métodos tipados para todos os novos comandos (`setPermissionMode`, `rewindFiles`, `getMcpStatus`, `reconnectMcpServer`, `toggleMcpServer`, `stopTask`, `getContextUsage`, `cancelControlRequest`).
- `packages/coding-agent/src/modes/rpc/warm-client.ts` *(novo — < 250 linhas)*:
  - `startupRpcClient(options)` → `WarmRpcClient` (processo já inicializado, pronto para `prompt()` imediato).
  - `SpareRpcPool` opt-in com `prewarm()` e `claim({ cwd, sessionPath, model })` (usando transição de cwd/sessão já existente).
- `packages/coding-agent/src/core/agent-session.ts`: adicionar `getContextUsageBreakdown()` decompondo tokens por categoria a partir de `buildSessionProjection()` e `buildSystemPromptSections()`.
- `packages/coding-agent/src/index.ts`: exportar `builtInExtensions` (`:414-419`), `WarmRpcClient`, `startupRpcClient`, `SpareRpcPool` e novos tipos RPC.

### Contrato

1. **Handshake `initialize`:**
   - Cliente envia `{ id, type: "initialize", capabilities?: { canUseTool?: boolean, hooks?: HookRegistration[] } }`.
   - Servidor responde `{ id, type: "response", command: "initialize", success: true, data: { protocolVersion: 2, capabilities: [...], sessionId, model, commands, activeTools } }`.
   - Se `hooks` contiver algum matcher com `onFailure: "block"` e a capacidade não estiver ativa, o cliente falha fechado antes de enviar qualquer prompt.
2. **Callback `can_use_tool` (CLI → Host):**
   - Servidor envia `{ type: "control_request", request_id, request: { kind: "can_use_tool", toolName, input, toolCallId, reason, blockedPath? } }`.
   - Host responde `{ type: "control_response", request_id, response: { kind: "allow", updatedInput? } | { kind: "deny", message, interrupt? } }`.
   - Se o host cancelar ou fechar, ou se estourar timeout, falha fechado (`deny`).
3. **Cancelamento (`control_cancel_request`):**
   - Qualquer lado envia `{ type: "control_cancel_request", request_id }` para abortar um diálogo `extension_ui_request` ou callback `control_request` em andamento, liberando o `Map` de pendências imediatamente.
4. **Compatibilidade v1:** clientes que não chamam `initialize` continuam operando normalmente nos 33 comandos existentes.

### Passos

1. Escrever e aprovar o ADR do protocolo RPC v2 em `docs/ADR.md`.
2. Implementar `getContextUsageBreakdown()` em `agent-session.ts`.
3. Atualizar `rpc-types.ts` e `rpc-mode.ts` com `initialize`, novos comandos, `control_cancel_request`, `can_use_tool`, `hook_callback` e emissão de `prompt_error`.
4. Corrigir `RpcClient` (`rpc-client.ts`): handler de `extension_ui_request`/`control_request`, troca de `setTimeout(100)` por `initialize`, timeout configurável e métodos tipados.
5. Exportar `builtInExtensions` em `packages/coding-agent/src/index.ts`.
6. Implementar `warm-client.ts` (`startupRpcClient` e `SpareRpcPool` opt-in).

### Testes

- `packages/coding-agent/test/modes/rpc-bidirectional.test.ts`:
  - `RpcClient` com `uiHandler` respondendo `select`/`confirm`/`input`/`editor` e fallback automático `{ cancelled: true }` sem handler (provando ausência de deadlock).
  - Handshake `initialize` sem `sleep` fixo e erro limpo quando o processo filho morre no boot.
  - Fluxo `can_use_tool` (`allow` com `updatedInput`, `deny` com `interrupt`, e fail-closed em erro/timeout).
  - Fluxo `hook_callback` (`PreToolUse` bloqueando/anotando) e `control_cancel_request` abortando callback lento em voo.
  - Comandos `set_permission_mode`, `rewind_files`, `mcp_status`/`mcp_reconnect`/`mcp_toggle`, `stop_task` e `get_context_usage` detalhado.
  - `prompt_error` emitido em falha pós-preflight.
- `packages/coding-agent/test/modes/rpc-warm-client.test.ts`:
  - `startupRpcClient()` entrega o 1º prompt após `initialize` prévio; encerramento limpa o processo filho sem órfãos.
- `packages/coding-agent/test/core/sdk-builtins-export.test.ts`: importa `builtInExtensions` a partir do entrypoint público `src/index.ts`.
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

N/A — Achado **Classe A**. Não altera prompts, schemas enviados ao modelo, outputs de ferramentas nem o comportamento do agente (`0` tokens extras).

---

## Critério de aceite

1. ADR do protocolo RPC v2 registrado em `docs/ADR.md`.
2. `RpcClient` responde `extension_ui_request` sem deadlock, inicializa via handshake `initialize` (sem `setTimeout(100)`) e aceita timeout configurável.
3. Todos os novos comandos (`set_permission_mode`, `rewind_files`, `mcp_status`, `mcp_reconnect`, `mcp_toggle`, `stop_task`, `get_context_usage`, `control_cancel_request`) e callbacks (`can_use_tool`, `hook_callback`) passam nos testes de integração com provider `faux`.
4. `builtInExtensions` é exportado em `packages/coding-agent/src/index.ts`.
5. `startupRpcClient()` (`WarmRpcClient`) funciona sem vazar processos filhos.
6. `npm run check`, `./test.sh` e `bench-pr` verdes.

---

## Rollback

- Como a evolução é aditiva sobre os 33 comandos existentes, clientes v1 não são afetados.
- `WarmRpcClient` e `SpareRpcPool` são opt-in; não são usados pelo fluxo padrão da CLI.
- Reversão integral via `git revert <sha>` sem impacto em arquivos de sessão ou configuração do usuário.
