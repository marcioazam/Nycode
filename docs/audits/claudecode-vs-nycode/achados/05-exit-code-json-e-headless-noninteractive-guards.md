# Achado 05 — Exit Code `1` em `--mode json`, Guards Headless e Alinhamento de Schema

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; corrige código de saída em CI, travamento em `-p` e drift de schema TypeBox) |
| **Prioridade** | P0 |
| **Tamanho** | P |
| **Status** | Proposto (Onda 0 — PR 0.3) |

---

## 1. O que o Claude Code faz

Três contratos verificados na documentação oficial (`https://code.claude.com/docs/en/headless`, `https://code.claude.com/docs/en/cli-reference`, coletados em `2026-11-29`, `v2.1.332`), `claude-agent-sdk-py-ref/src/claude_agent_sdk/_errors.py:28-117` e `settings-schema.json:31-281,2457-2492`:

1. **Código de saída não-zero consistente em modos estruturados de saída:** em `-p --output-format json` e `-p --output-format stream-json`, uma execução cujo turno final termina com erro de API, abort ou limite/falha retorna exit code diferente de `0` (capturado como `ProcessError` / `ResultError` no SDK Python `_errors.py:28-117`), impedindo que pipelines de CI tratem uma falha do modelo como sucesso.
2. **Modo não-interativo (`-p`) jamais abre prompt bloqueante no stdin:** em `-p` ou quando `stdin`/`stdout` não é um TTY, o Claude Code nunca bloqueia aguardando confirmação interativa no terminal (`cli-help/root.txt:170-179`); qualquer ambiguidade ou confirmação ausente falha imediatamente com erro explícito e exit code não-zero (ou segue o comportamento explícito da flag).
3. **JSON Schema de settings sincronizado com os campos aceitos em runtime:** `settings-schema.json:31-262` declara todos os 5 tipos de handler de hook (`command` com `args`, `shell`, `timeout`, `onFailure`, `async`, `asyncRewake`, `if`, `statusMessage`; `prompt`; `agent`; `http` com `url`, `headers`, `allowedEnvVars`, `onFailure`; `mcp_tool` com `server`, `tool`, `input`, `onFailure`) e `statusLine` inclui `refreshInterval` (`:2457-2492`).

---

## 2. Como o `nycode` faz

Verificado diretamente em `origin/main` (`34ac275fc`):

1. **`--mode json` retorna `exitCode = 0` em falha de LLM (`error` / `aborted` / `length`):**
   - `packages/coding-agent/src/modes/print-mode.ts:145-168`:

     ```ts
     if (mode === "text") {
        const state = session.state;
        const lastMessage = state.messages[state.messages.length - 1];
        if (lastMessage?.role === "assistant") {
           const assistantMsg = lastMessage as AssistantMessage;
           if (assistantMsg.stopReason === "error" || assistantMsg.stopReason === "aborted") {
              console.error(assistantMsg.errorMessage || `Request ${assistantMsg.stopReason}`);
              exitCode = 1;
           } else {
              ...
              if (assistantMsg.stopReason === "length") {
                 console.error("Response was truncated: the model reached its output token limit.");
                 exitCode = 1;
              }
           }
        }
     }
     return exitCode;
     ```

   - Toda a inspeção de `lastMessage.stopReason` está presa dentro de `if (mode === "text")`. Em `nycode -p --mode json`, quando a chamada ao provedor falha com 401/429/500 (`stopReason === "error"`), é abortada (`"aborted"`) ou trunca no limite de saída (`"length"`), o evento é emitido no stream JSONL, mas `runPrintMode` retorna `exitCode = 0`. Scripts de CI e orquestradores que verificam `$?` interpretam a falha como sucesso.
2. **`--session <id-de-outro-projeto>` trava aguardando `stdin` em modo `-p` / CI:**
   - `packages/coding-agent/src/main.ts:434-456`: quando `resolveSessionPath(parsed.session, cwd, sessionDir)` encontra a sessão em outro projeto (`case "global"`, `:442-450`), o código executa incondicionalmente:

     ```ts
     console.log(chalk.yellow(`Session found in different project: ${resolved.cwd}`));
     const shouldFork = await promptConfirm("Fork this session into current directory?");
     ```

   - Não há verificação de modo não-interativo (`parsed.print`, `parsed.mode === "json"`, `parsed.mode === "rpc"`, `!process.stdin.isTTY`). Além de travar esperando entrada humana em CI, imprime `console.log(...)` em `stdout`, corrompendo o stream JSONL de `--mode json` / `--mode rpc`.
3. **Drift entre `settings-nycode-schema.ts` e o runtime de `hooks` e `statusLine`:**
   - `packages/coding-agent/src/core/settings-nycode-schema.ts:145-156` declara `HookCommandSchema` apenas com `{ type: "command", command, timeout? }` e `{ type: "internal", name, timeout? }`, omitindo completamente os outros 4 tipos já implementados em `packages/coding-agent/src/extensions/hooks/config.ts:18-78` (`http`, `prompt`, `agent`, `mcp_tool`) e os campos `args`, `shell`, `onFailure`, `if`, `async`, `asyncRewake`, `once`, `url`, `headers`, `allowedEnvVars`, `prompt`, `model`, `systemPrompt`, `server`, `tool`, `input`.
   - `packages/coding-agent/src/core/settings-nycode-schema.ts:163-167` declara `StatusLineSettingsSchema` apenas com `type`, `command` e `padding`, omitindo `refreshInterval` já implementado em `packages/coding-agent/src/extensions/status-line/config.ts:15-26` (mínimo `1`).
   - Como resultado, editores usando o JSON Schema gerado do `nycode` acusam erros falsos em configurações válidas de `hooks` e `statusLine`.

---

## 3. Diferença concreta

| Problema | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| `--mode json` / `stream-json` com `stopReason` `error`/`aborted`/`length` | Sai com exit code não-zero | `modes/print-mode.ts:145-168` sai com **`0`** |
| `--session <id>` de outro projeto em `-p` / non-TTY | Nunca bloqueia em prompt interativo nem polui `stdout` | `main.ts:442-450` escreve em `stdout` e chama `promptConfirm(...)` bloqueante |
| Schema de `hooks` e `statusLine` | Schema cobre os 5 tipos + todos os campos ativos + `refreshInterval` | `settings-nycode-schema.ts:145-167` omite `http`/`prompt`/`agent`/`mcp_tool`, `args`/`shell`/`onFailure`/`if`/`async`/`asyncRewake`/`once` e `refreshInterval` |

---

## 4. Benefício

1. **Confiabilidade imediata em CI, subagentes e automação:** `nycode --mode json -p` passa a sinalizar falhas de LLM, abortos e truncamento pelo exit code `1`, eliminando falsos positivos silenciosos em pipelines.
2. **Fim de travamentos e corrupção de stdout em scripts:** retomar uma sessão cross-project em modo headless falha rápido com mensagem clara em `stderr` (instruindo usar `--fork <id>`), sem travar o stdin nem injetar texto humano no stream JSONL.
3. **Intellisense e validação de `settings.json` consistentes:** desenvolvedores e ferramentas de validação que usam o schema TypeBox do `nycode` deixam de receber alertas falsos ao configurar hooks HTTP/prompt/agent/mcp_tool ou `statusLine.refreshInterval`.

---

## 5. Custo

- **Tokens por turno:** `0` (sem alteração em prompt, tools ou mensagens do modelo).
- **Latência:** `0 ms`.
- **Manutenção:** baixo — reduz a divergência entre schema e implementação.

---

## 6. Riscos

- **Subagentes internos que invocam `nycode --mode json -p` (`extensions/subagent/core/run.ts`):** verificar como o executor de subagentes trata exit code `1` quando o filho termina com `stopReason === "error" | "aborted" | "length"`. Em `subagent/core/run.ts`, um erro/abort do filho **deve** mesmo ser reportado como falha, mas convém validar na suíte de testes de subagentes que nenhuma expectativa antiga assumia exit code `0` em caso de `error`/`aborted`/`length`.
- **Múltiplos prompts posicionais em `runPrintMode` (`print-mode.ts:137-143`):** se o primeiro prompt falhar com `error`/`aborted` e houver mensagens subsequentes, convém checar o `stopReason` após cada prompt (ou no mínimo garantir que uma falha anterior não seja mascarada, ou interromper o loop quando `stopReason === "error" || "aborted"`).
- **Schema de `hooks` com campos opcionais e tipos estritos:** manter compatibilidade com `{ command: "..." }` sem `type` explícito se `hooks/config.ts:88` aceitar `type` omitido (`type?: "command"`), para não rejeitar configs válidas existentes.

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código ou definição de schema proprietário é portável. Esta especificação é clean-room, corrigindo bugs internos do próprio `nycode` e alinhando `settings-nycode-schema.ts` às estruturas já implementadas em `extensions/hooks/config.ts` e `extensions/status-line/config.ts`.

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/modes/print-mode.ts` (mover avaliação de `stopReason` para fora de `if (mode === "text")`).
2. `packages/coding-agent/src/main.ts` (proteger `case "global"` de `--session` em `:442-450` contra execução não-interativa / non-TTY).
3. `packages/coding-agent/src/core/settings-nycode-schema.ts` (alinhar `HookCommandSchema` e `StatusLineSettingsSchema`).
4. Testes em `packages/coding-agent/test/print-mode.test.ts` (ou equivalente), `test/main-session.test.ts` e `test/settings-schema.test.ts`.

### Contrato técnico

1. **`packages/coding-agent/src/modes/print-mode.ts:145-168`:**
   - Extrair a verificação da última mensagem do assistente **para fora** de `if (mode === "text")`:

     ```ts
     const state = session.state;
     const lastMessage = state.messages[state.messages.length - 1];
     if (lastMessage?.role === "assistant") {
        const assistantMsg = lastMessage as AssistantMessage;
        if (assistantMsg.stopReason === "error" || assistantMsg.stopReason === "aborted") {
           console.error(assistantMsg.errorMessage || `Request ${assistantMsg.stopReason}`);
           exitCode = 1;
        } else {
           if (mode === "text") {
              for (const content of assistantMsg.content) {
                 if (content.type === "text") {
                    writeRawStdout(`${content.text}\n`);
                 }
              }
           }
           if (assistantMsg.stopReason === "length") {
              console.error("Response was truncated: the model reached its output token limit.");
              exitCode = 1;
           }
        }
     }
     ```

   - Garantir que todas as mensagens de erro em `--mode json` vão exclusivamente para `stderr` (`console.error`), preservando `stdout` como JSONL válido.
2. **`packages/coding-agent/src/main.ts:442-450`:**
   - Determinar `const isNonInteractive = Boolean(parsed.print) || parsed.mode === "json" || parsed.mode === "rpc" || !process.stdin.isTTY;`.
   - No `case "global":` de `if (parsed.session)`:
     - Se `isNonInteractive`: escrever em `console.error(...)`: `"Session '${parsed.session}' belongs to a different project (${resolved.cwd}). Pass --fork ${parsed.session} to fork it into the current directory in non-interactive mode."` e sair com `process.exit(1)`.
     - Se interativo (`!isNonInteractive`): manter o `promptConfirm` atual (preferencialmente gravando o aviso em `console.error` para não poluir stdout caso redirecionado).
3. **`packages/coding-agent/src/core/settings-nycode-schema.ts:145-167`:**
   - Atualizar `HookCommandSchema` para `Type.Union` cobrindo todas as variantes suportadas em `extensions/hooks/config.ts:18-78`:
     - `command`: `type: Type.Optional(Type.Literal("command"))`, `command: Type.String()`, `args?: string[]`, `shell?: "bash" | "powershell"`, `timeout?: number (>= 0)`, `onFailure?: "continue" | "block"`, `if?: string`, `async?: boolean`, `asyncRewake?: boolean`, `once?: boolean`.
     - `http`: `type: Type.Literal("http")`, `url: Type.String()`, `headers?: Record<string, string>`, `allowedEnvVars?: string[]`, `timeout?: number (>= 0)`, `onFailure?: "continue" | "block"`, `if?: string`, `once?: boolean`.
     - `prompt`: `type: Type.Literal("prompt")`, `prompt: Type.String()`, `model?: string`, `timeout?: number (>= 0)`, `onFailure?: "continue" | "block"`, `if?: string`, `once?: boolean`.
     - `agent`: `type: Type.Literal("agent")`, `prompt: Type.String()`, `model?: string`, `systemPrompt?: string`, `timeout?: number (>= 0)`, `onFailure?: "continue" | "block"`, `if?: string`, `once?: boolean`.
     - `mcp_tool`: `type: Type.Literal("mcp_tool")`, `server: Type.String()`, `tool: Type.String()`, `input?: Record<string, unknown>`, `timeout?: number (>= 0)`, `onFailure?: "continue" | "block"`, `if?: string`, `once?: boolean`.
     - `internal`: `type: Type.Literal("internal")`, `name: Type.String()`, `timeout?: number (>= 0)`.
   - Atualizar `StatusLineSettingsSchema`: adicionar `refreshInterval: Type.Optional(Type.Number({ minimum: 1 }))` (matching `extensions/status-line/config.ts:23-24`).
   - Verificar também se `SettingsSchema` / geração de JSON Schema de docs precisa de regeneração via scripts do repo (se aplicável).

### Passos ordenados

1. Corrigir `modes/print-mode.ts:145-168` e verificar testes de `print-mode` e `subagent`.
2. Corrigir `main.ts:442-450` com guarda `isNonInteractive`.
3. Atualizar `core/settings-nycode-schema.ts:145-167` para espelhar `extensions/hooks/config.ts` e `extensions/status-line/config.ts`.
4. Escrever testes unitários/integração usando o faux provider (`test/suite/harness.ts` ou mock de `AgentSession`) para `--mode json`, `--session` cross-project e validação TypeBox.
5. Executar `npm run check` e Vitest nos arquivos alterados e na suíte de subagentes.

### Testes unitários e de integração

1. **`print-mode` com `--mode json` (faux provider):**
   - `stopReason: "stop"` -> retorna `0` e `stdout` contém apenas linhas JSON válidas.
   - `stopReason: "error"` -> retorna `1`, `stdout` continua JSONL válido (sem prose de erro), erro vai para `stderr`.
   - `stopReason: "aborted"` -> retorna `1`.
   - `stopReason: "length"` -> retorna `1` com aviso em `stderr`.
2. **`--session` cross-project em modo não-interativo:**
   - Com `-p` ou `--mode json` ou `stdin.isTTY === false`, abrir sessão de outro `cwd` retorna exit code `1` imediatamente sem aguardar stdin e sem imprimir em `stdout`.
   - Com `--fork <id>` no mesmo cenário, continua funcionando sem prompt.
3. **Validação de schema (`TypeCompiler` / `Value.Check` sobre `NycodeSettingsProperties`):**
   - Validar exemplos positivos de cada um dos 6 tipos de hook (`command` com `args`/`shell`/`async`/`asyncRewake`/`onFailure`/`if`/`once`, `http`, `prompt`, `agent`, `mcp_tool`, `internal`) e `statusLine` com `refreshInterval: 5`.
   - Validar rejeição de valores inválidos (`refreshInterval: 0`, `onFailure: "invalid"`, `http` sem `url`).

### Plano de eval

**N/A — Achado Classe A.** Nenhuma mudança em prompts, tool schemas ou comportamento de turno bem-sucedido (`0` tokens/turno). Verificação determinística via testes com faux provider e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- `runPrintMode` com `mode: "json"` retorna `1` em `stopReason` `"error"`, `"aborted"` e `"length"`, e `0` em `"stop"`/`"toolUse"`, mantendo `stdout` 100% JSONL válido.
- `--session` apontando para outro projeto em modo `-p`, `--mode json`, `--mode rpc` ou non-TTY nunca invoca `promptConfirm`, não escreve em `stdout` e sai com código `1`.
- `HookCommandSchema` e `StatusLineSettingsSchema` em `core/settings-nycode-schema.ts` validam todas as variantes e campos suportados por `extensions/hooks/config.ts` e `extensions/status-line/config.ts`.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) verdes.

---

## 10. Rollback

Reversão simples por `git revert <commit>` no PR 0.3. Nenhuma migração de disco ou mudança de formato persistido.
