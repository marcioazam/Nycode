# Achado 28 — Paridade de 12 Eventos Críticos de Hook, `CLAUDE_ENV_FILE`, `defer`, Cap de Concorrência e `statusMessage`

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `28` |
| **Classe** | `B` (altera pontos de interceptação no ciclo de execução, variáveis de ambiente no `bash` e persistência de retomada) |
| **Prioridade** | `P2` |
| **Tamanho** | `M` |
| **Onda / PR proposto** | Onda 3 — PR 3.4 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 29 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 0.1 (Achado 03 — fix hot-reload de hooks + pin de `env-settings`), PR 0.2 (Achado 07 — limites anti-DoS de hooks), PR 1.1 (Achado 15) |
| **Exige ADR?** | Não (extensão direta da camada `extensions/hooks/` já existente) |

---

## 2. O que o Claude Code faz (com evidência)

O Claude Code `v2.1.332` documenta **34 eventos de hook** em `https://code.claude.com/docs/en/hooks` (`settings-schema.json:2198-2415` lista 31 eventos; o TypeScript Agent SDK `v0.3.332` em `code__agent-sdk__typescript.md:2601-2635` e `CHANGELOG.md` acrescentam `PreModelSwitch`, `PostModelSwitch` e `PreSkillShellCommand`, também declarado em `mods/types/claude-code.d.ts:11752-11753`).

Entre os mecanismos e eventos que sustentam governança, automação e integração de ambiente no Claude Code:

1. **Eventos críticos de segurança, política e ciclo de vida:**
   - `PermissionRequest` (`CHANGELOG` `v2.0.45`; `code__hooks.md`): dispara antes de apresentar prompt de permissão; aceita `decision.behavior` (`allow` | `deny`), `updatedInput` e aplicação de regras de permissão.
   - `PermissionDenied` (`CHANGELOG` `v2.1.89`; `code__hooks.md`): dispara quando uma chamada de ferramenta é negada pelo modo `auto` ou por política; retorna `hookSpecificOutput.retry: true` para orientar nova tentativa.
   - `PreSkillShellCommand` (`CHANGELOG` `v2.1.332`; TS SDK `v0.3.332`; `mods/types/claude-code.d.ts:11752-11753`): intercepta blocos `` !`cmd` `` e cercados executados durante a expansão de skills/comandos; suporta bloqueio.
   - `StopFailure` (`CHANGELOG` `v2.1.78`; `code__hooks.md`): dispara quando o turno falha por erro de API, rate limit ou payload >32 MB; observacional (sem veto), aceita efeito colateral e `terminalSequence`.
   - `ConfigChange` (`CHANGELOG` `v2.1.49`; `code__hooks.md`): dispara quando arquivos de configuração mudam em runtime; suporta `decision: "block"` para auditar ou impedir alterações não autorizadas.
   - `CwdChanged` (`CHANGELOG` `v2.1.83`; `code__hooks.md`): dispara quando o diretório de trabalho muda (ex.: `/cd`, `direnv`); expõe `CLAUDE_ENV_FILE`.
   - `FileChanged` (`CHANGELOG` `v2.1.83`; `code__hooks.md`): dispara quando arquivos declarados em `watchPaths` (retornado por `SessionStart`) mudam; expõe `CLAUDE_ENV_FILE`.
   - `PreModelSwitch` (`CHANGELOG` `v2.1.251`; TS SDK `v0.3.332`): intercepta troca de modelo antes de efetivá-la; aceita `permissionDecision` (`allow` | `deny` | `ask`) ou `decision: "block"`.
   - `WorktreeCreate` / `WorktreeRemove` (`CHANGELOG` `v2.1.50`, suporte HTTP em `v2.1.84`; `code__hooks.md`): permitem customizar criação (stdout ou `hookSpecificOutput.worktreePath`) e remoção de worktrees, inclusive em VCS não-git; erro aborta a operação.
   - `PostToolBatch` (`settings-schema.json:2198-2415`; `code__hooks.md`; Py SDK `types.py:768-790`): dispara após um lote completo de chamadas paralelas de ferramentas; aceita `decision: "block"` e `additionalContext`.
   - `UserPromptExpansion` (TS SDK `v0.3.238`; `code__hooks.md`): intercepta a expansão direta de `/skill` ou `/command` (que contorna `PreToolUse` de `Skill`); suporta `decision: "block"`, `additionalContext` e `suppressOriginalPrompt`.
2. **`CLAUDE_ENV_FILE` (`code__hooks.md`; `settings-schema.json` `env.properties`):** caminho de arquivo temporário passado a hooks `SessionStart`, `Setup`, `CwdChanged` e `FileChanged`. Variáveis gravadas nesse arquivo (ex.: `export FOO=bar`) são carregadas automaticamente em todas as invocações subsequentes de `Bash` (e atribuições simples em `PowerShell` desde `v2.1.296`), permitindo integração limpa com `direnv`, `mise`, `nvm` e ativação de virtualenvs.
3. **Decisão `defer` em `PreToolUse` (`CHANGELOG` `v2.1.89`; Py SDK `types.py:555`):** em execuções headless (`-p`), permite pausar o turno antes de executar a ferramenta e devolver `deferred_tool_use` no resultado estruturado para que o orquestrador externo aprove e retome via `-p --resume`.
4. **Cap de concorrência para hooks LLM (`CHANGELOG` `v2.1.302`):** limita a execução simultânea de hooks `type: "prompt"` e `type: "agent"` a **12 concorrentes** por evento, evitando tempestade de chamadas ao provedor e exaustão de rate limit.
5. **Campo `statusMessage` (`settings-schema.json:34-260`):** texto exibido no spinner/status da UI enquanto o hook está executando, diferenciando latência de hook da latência do modelo.

---

## 3. Como o `nycode` faz (`arquivo:linha`)

A camada de hooks vive em `packages/coding-agent/src/extensions/hooks/` e hoje já oferece boa base (6 tipos de handler: `command` com exec-form `args`, `http`, `prompt`, `agent`, `mcp_tool`, `internal`; `async`/`asyncRewake`, `if`, `once`, `onFailure: "block"`, `disableAllHooks`, `allowManagedHooksOnly`), mas com lacunas explícitas verificadas no snapshot `34ac275fc`:

- **Apenas 14 eventos mapeados** (`packages/coding-agent/src/extensions/hooks/index.ts:6-38,339-420`): `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PostCompact`, `PostModelSwitch`, `Notification` (apenas `idle_prompt`) e `InstructionsLoaded` (sem `compact`).
- **Ausência dos 12 eventos prioritários:**
  - `PreModelSwitch` está explicitamente comentado como ausente por falta de seam de veto em `packages/coding-agent/src/extensions/hooks/index.ts:28` e `packages/coding-agent/src/extensions/hooks/bridge/compaction-events.ts:90-92` (`"nycode's model_select has no veto seam"`).
  - `PreSkillShellCommand` e `UserPromptExpansion` não existem no fluxo de expansão em `packages/coding-agent/src/extensions/commands/expand.ts:172-200` (apenas `disableSkillShellExecution` binário em `:110-131`).
  - `PostToolBatch` não tem evento correspondente no `ExtensionAPI` (`packages/coding-agent/src/core/extensions/types.ts:1638-1710`) nem no loop em `packages/agent/src/agent-loop.ts:646-660`.
  - `PermissionRequest` e `PermissionDenied` não existem no gate de permissões (`packages/coding-agent/src/core/permissions/gate.ts:59-81`).
  - `StopFailure`, `ConfigChange`, `CwdChanged`, `FileChanged`, `WorktreeCreate` e `WorktreeRemove` não possuem bridge.
- **`CLAUDE_ENV_FILE` ausente:** `packages/coding-agent/src/extensions/hooks/runners.ts:48-60` exporta `CLAUDECODE`, `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` e `CLAUDE_CODE_SESSION_ID`, mas nunca cria nem carrega `CLAUDE_ENV_FILE`, e `packages/coding-agent/src/core/tools/bash.ts:230-245` (`resolveSpawnContext`) não aplica env persistido por hooks.
- **`defer` bloqueia sem retomada:** `packages/coding-agent/src/extensions/hooks/decisions.ts:180-185` converte `permissionDecision: "defer"` em `{ block: true, defer: true, reason: "Tool call deferred by hook; nycode cannot resume a deferred call, so it was not run." }` e encerra o turno em `bridge/tool-events.ts:96-99`, sem gravar estado resumível nem expor `deferred_tool_use` na saída JSON.
- **Sem cap de concorrência para `prompt`/`agent` hooks:** `packages/coding-agent/src/extensions/hooks/index.ts:258-260` e `decisions.ts` disparam todos os hooks em `Promise.all` sem semáforo para os tipos que consomem LLM.
- **`statusMessage` ausente:** `HookCommand` em `packages/coding-agent/src/extensions/hooks/config.ts:18-78` não declara o campo `statusMessage` nem publica status de execução na UI.
- **Bug associado em `permission_mode`:** `packages/coding-agent/src/extensions/hooks/index.ts:360-365` fixa `permissionMode` apenas em `"plan"` ou `"default"`, ignorando `"acceptEdits"` e `"bypassPermissions"` no payload enviado aos hooks.

---

## 4. Diferença concreta

| Capacidade | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) | Impacto prático |
|---|---|---|---|
| Eventos de hook críticos | 34 eventos (inclui os 12 listados) | 14 eventos | Projetos com hooks de governança (`PreSkillShellCommand`, `PermissionRequest`, `ConfigChange`, `PreModelSwitch`) ou ambiente (`CwdChanged`/`FileChanged`) ficam sem execução silenciosamente |
| `CLAUDE_ENV_FILE` | Persistido de `SessionStart`/`CwdChanged`/`FileChanged` para chamadas `Bash` | Ausente (`runners.ts:48-60`, `bash.ts:230-245`) | Hooks de `direnv`/`nvm`/virtualenv não conseguem propagar `PATH` ou env para comandos `bash` |
| `PreToolUse` `defer` | Pausa headless e retoma via `-p --resume` com `deferred_tool_use` | Bloqueia definitivamente sem retomada (`decisions.ts:180-185`) | Workflows de aprovação assíncrona em CI/bots não funcionam |
| Cap de hooks `prompt`/`agent` | Máx. 12 concorrentes por evento (`v2.1.302`) | Sem limite (`Promise.all` irrestrito) | Configurações com muitos hooks LLM disparam tempestade de requisições e 429 |
| `statusMessage` | Exibido na UI durante a execução do hook | Campo ausente (`hooks/config.ts:18-78`) | Usuário não sabe qual hook está travando o turno |
| `permission_mode` no payload | Reflete modo real (`default`/`acceptEdits`/`plan`/`bypassPermissions`/`dontAsk`/`auto`) | Só `"plan"` ou `"default"` (`hooks/index.ts:360-365`) | Hooks que diferenciam `acceptEdits`/`bypass` recebem estado falso |

Trace concreto do problema com `PreSkillShellCommand` e `CLAUDE_ENV_FILE`:
1. Uma equipe instala um hook `PreSkillShellCommand` para bloquear comandos de rede embutidos em skills de terceiros. Hoje o `nycode` expande `` !`curl ...` `` em `extensions/commands/expand.ts:190-200` sem disparar nenhum evento de hook.
2. Um repositório usa `SessionStart` + `CwdChanged` escrevendo `export VIRTUAL_ENV=...` em `$CLAUDE_ENV_FILE`. Hoje a variável nem existe no ambiente do hook, e cada chamada `bash` nasce sem o ambiente preparado.

---

## 5. Benefício

1. **Segurança e auditoria completa de pontos cegos:** `PreSkillShellCommand` fecha execução shell embutida em skills/comandos; `PermissionRequest` e `PermissionDenied` permitem políticas corporativas programáticas sem forks; `ConfigChange` e `PreModelSwitch` fecham alterações não autorizadas em runtime.
2. **Ergonomia de ambiente sem gambiarra:** `CLAUDE_ENV_FILE` resolve ativação de toolchains (`direnv`, `mise`, `conda`, `nvm`) entre chamadas `bash` independentes sem manter shell stateful frágil.
3. **Automação headless com aprovação humana externa:** `defer` resumível habilita filas de aprovação (Slack, GitHub, CI) sem manter processos pendurados aguardando input.
4. **Estabilidade operacional:** cap de 12 concorrentes protege contra explosão de chamadas LLM em `prompt`/`agent` hooks; `statusMessage` elimina "congelamentos misteriosos" na TUI.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens de prefixo / turno** | **`0` tokens** quando nenhum hook injeta `additionalContext` ou texto no prompt; custo variável apenas se o usuário configurar hooks que retornam `additionalContext` (já sujeito ao teto do Achado 07) |
| **Latência por turno** | `0 ms` quando os novos eventos não têm matchers configurados (fast-path de lista vazia). Com `CLAUDE_ENV_FILE`, leitura/parsing incremental de arquivo pequeno (<1 ms) antes do spawn de `bash`. Com `statusMessage`, apenas atualização de widget TUI |
| **Manutenção** | **Média**: adiciona 4 novos seams no core (`model_before_select`, `tool_batch_end`, `permission_request`/`permission_denied`, `cwd_change`) e máquina de estado de retomada de `deferred_tool_use` em `SessionManager`/`print-mode.ts` |

---

## 7. Riscos

1. **Injeção de ambiente via `CLAUDE_ENV_FILE`:** um hook de repositório (mesmo em projeto confiável) poderia gravar `LD_PRELOAD`, `NODE_OPTIONS`, `ANTHROPIC_BASE_URL` ou executar shell arbitrário se o arquivo fosse executado via `source`. **Mitigação obrigatória:** nunca fazer `source` direto sem sanitização; fazer parse estrito de declarações `export KEY=VALUE` / `KEY=VALUE` / `unset KEY` no processo host (em Node) e filtrar estritamente contra a lista de variáveis pinadas/hostis do Achado 03 (`LD_PRELOAD`, `DYLD_INSERT_LIBRARIES`, `NODE_OPTIONS`, `BASH_ENV`, `ENV`, `ZDOTDIR`, `ANTHROPIC_*BASE_URL`, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `NYCODE_*`, `XDG_*`), rejeitando comandos arbitrários ou metacaracteres fora de atribuições.
2. **Replay duplicado de `deferred_tool_use`:** se o usuário retomar uma sessão com `--session` sem aprovar explicitamente ou se a ferramenta for executada duas vezes. **Mitigação:** gravar entrada `custom` `nycode:deferred_tool` no ramo da sessão com `toolCallId`, `toolName`, `inputHash` e estado `pending | resumed | cancelled`; exigir flag explícita `--resume-deferred approve|deny` ou decisão no turno seguinte, invalidando o registro após o primeiro consumo.
3. **Loops em `FileChanged` / `ConfigChange`:** um hook que modifica um arquivo monitorado pode re-disparar infinitamente. **Mitigação:** debounce por caminho (250 ms), cap de profundidade/reentrância (não disparar enquanto outro `FileChanged` do mesmo path está em voo) e limite de `watchPaths` (máx. 64 caminhos por sessão, ignorando symlinks fora da raiz salvo escopo explícito).
4. **Custo inesperado de `prompt`/`agent` hooks:** mesmo com cap 12, múltiplos hooks LLM podem gerar gasto oculto. **Mitigação:** registrar custo no `appendUsage` (Achado 08) e honrar `--max-budget-usd` (Achado 09).

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) e `@anthropic-ai/claude-agent-sdk` (`v0.3.332`) são software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum código-fonte, implementação interna ou artefato proprietário é copiado neste achado. Todos os 12 eventos, o protocolo de `CLAUDE_ENV_FILE`, a semântica de `defer`, o semáforo de concorrência (12) e `statusMessage` são especificados em regime estritamente clean-room a partir do contrato público documentado em `code.claude.com/docs/en/hooks`, `settings-schema.json` e nos tipos públicos de contrato, implementados de forma nativa sobre a arquitetura de extensões e eventos do `nycode`.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `packages/agent/src/agent-loop.ts` e `packages/agent/src/types.ts`: emitir callback/evento `afterToolBatch` após `executeToolCalls` (para `PostToolBatch`).
- `packages/coding-agent/src/core/extensions/types.ts` e `packages/coding-agent/src/core/extensions/runner.ts`: adicionar eventos `model_before_select` (com `{ cancel?: boolean; reason?: string }`), `tool_batch_end`, `cwd_change`, `permission_request`, `permission_denied`, `worktree_before_create`, `worktree_before_remove`, `config_before_change`.
- `packages/coding-agent/src/core/agent-session.ts`: acionar `model_before_select` antes de trocar modelo, propagar `tool_batch_end`, emitir `StopFailure` no ramo de falha de turno/API (`stopReason === "error"`), suportar persistência/retomada de `deferred_tool_use`.
- `packages/coding-agent/src/core/permissions/gate.ts`: emitir `permission_request` antes do prompt interativo e `permission_denied` após negação (com suporte a dica `retry`).
- `packages/coding-agent/src/core/tools/bash.ts` e `packages/coding-agent/src/core/tools/powershell.ts`: mesclar mapa de ambiente sanitizado oriundo de `CLAUDE_ENV_FILE` em `resolveSpawnContext`.
- `packages/coding-agent/src/extensions/commands/expand.ts` e `packages/coding-agent/src/extensions/commands/index.ts`: emitir seams para `PreSkillShellCommand` (antes de `runner.exec` em `:198`) e `UserPromptExpansion` (antes de entregar corpo expandido).
- `packages/coding-agent/src/extensions/hooks/config.ts`: adicionar `statusMessage?: string` em `HookCommand` e os 12 novos nomes de evento na listagem e resumo `/hooks`.
- `packages/coding-agent/src/extensions/hooks/runners.ts`: adicionar `envFile?: string` em `HookSpawnOptions`, semáforo de concorrência `MAX_LLM_HOOK_CONCURRENCY = 12` para `type === "prompt" || type === "agent"`, e callback de status para `statusMessage`.
- `packages/coding-agent/src/extensions/hooks/decisions.ts` e `packages/coding-agent/src/extensions/hooks/bridge/{tool-events,compaction-events,stop-events}.ts` + novo `packages/coding-agent/src/extensions/hooks/bridge/env-and-lifecycle.ts`: implementar parse seguro de `CLAUDE_ENV_FILE`, bridge dos 12 eventos, retomada de `defer`, e corrigir `permission_mode` em `hooks/index.ts:360-365`.
- `packages/coding-agent/src/modes/print-mode.ts` e `packages/coding-agent/src/modes/json-event.ts`: expor `deferred_tool_use` no encerramento de `-p --mode json` quando um hook retornar `defer`.
- `packages/coding-agent/src/core/settings-nycode-schema.ts`: manter schema TypeBox sincronizado com `statusMessage` e os 12 eventos.

### 9.2 Contrato

```ts
// Novo semáforo de concorrência para hooks LLM em extensions/hooks/runners.ts
export const MAX_LLM_HOOK_CONCURRENCY = 12;

// Contrato de parse seguro de CLAUDE_ENV_FILE (sem eval/source arbitrário)
export interface ParsedEnvDelta {
   set: Record<string, string>;
   unset: string[];
   rejectedKeys: string[]; // chaves bloqueadas por política de pinagem (Achado 03)
}

// Registro persistido na sessão quando PreToolUse retorna permissionDecision: "defer"
export interface DeferredToolUseRecord {
   kind: "deferred_tool_use";
   toolCallId: string;
   toolName: string;
   input: Record<string, unknown>;
   inputHash: string;
   createdAt: number;
   status: "pending" | "resumed" | "cancelled";
}

// Evento de veto antes da troca de modelo (core/extensions/types.ts)
export interface ModelBeforeSelectEvent {
   type: "model_before_select";
   fromModel?: { provider: string; id: string };
   toModel: { provider: string; id: string };
   source: "command" | "cycle" | "restore" | "fallback";
}
export interface ModelBeforeSelectResult {
   cancel?: boolean;
   reason?: string;
   ask?: boolean;
}
```

Regras por evento adicionado:
- `PermissionRequest`: matcher por nome de ferramenta; `hookSpecificOutput.decision.behavior` (`"allow"` | `"deny"`), `updatedInput`, `updatedPermissions`. Nunca sobrescreve regra `deny` estática/managed (precedência do Achado 20).
- `PermissionDenied`: matcher por nome de ferramenta; `hookSpecificOutput.retry: true` anexa orientação ao resultado da ferramenta negada.
- `PreSkillShellCommand`: payload `{ hook_event_name: "PreSkillShellCommand", skill_name, command, shell }`; exit 2 ou `decision: "block"` aborta a execução do bloco `` !`cmd` `` e devolve erro explícito.
- `StopFailure`: payload `{ hook_event_name: "StopFailure", error, error_details?, last_assistant_message? }`; fire-and-forget, não bloqueia.
- `ConfigChange`: payload `{ hook_event_name: "ConfigChange", source, file_path }`; exit 2 ou `decision: "block"` impede recarga da configuração alterada em runtime e notifica o usuário.
- `CwdChanged`: payload `{ hook_event_name: "CwdChanged", old_cwd, new_cwd }`; recebe `CLAUDE_ENV_FILE`.
- `FileChanged`: payload `{ hook_event_name: "FileChanged", file_path, event: "change" | "unlink" }`; monitorado apenas para caminhos declarados em `watchPaths` (máx. 64); recebe `CLAUDE_ENV_FILE`.
- `PreModelSwitch`: matcher pelo `to_model`; `permissionDecision: "deny"` / `decision: "block"` / exit 2 cancela a troca; `"ask"` pede confirmação com UI (falha fechado sem UI).
- `WorktreeCreate` / `WorktreeRemove`: `WorktreeCreate` lê caminho absoluto validado do stdout (command) ou `hookSpecificOutput.worktreePath` (http); exit != 0 aborta criação. `WorktreeRemove` falha a remoção se exit != 0 e diretório ainda existir.
- `PostToolBatch`: payload `{ hook_event_name: "PostToolBatch", results: Array<{ tool_name, tool_use_id, is_error, duration_ms }> }`; suporta `decision: "block"` e `additionalContext`.
- `UserPromptExpansion`: payload `{ hook_event_name: "UserPromptExpansion", command_name, raw_prompt, expanded_prompt }`; suporta `decision: "block"`, `additionalContext` e `suppressOriginalPrompt`.

### 9.3 Passos de implementação

1. Criar os novos seams de ciclo de vida em `packages/agent` (`afterToolBatch`) e `packages/coding-agent/src/core/` (`model_before_select`, `permission_request`, `permission_denied`, `cwd_change`, `config_before_change`, `worktree_before_*`).
2. Implementar `parseEnvFile()` com sanitização estrita contra chaves pinadas (reutilizando a lista do Achado 03) e acoplar a leitura do arquivo `0600` por sessão em `SessionStart`, `CwdChanged`, `FileChanged` e `resolveSpawnContext` de `bash.ts`/`powershell.ts`.
3. Implementar o semáforo `MAX_LLM_HOOK_CONCURRENCY = 12` em `extensions/hooks/runners.ts` e o suporte a `statusMessage` via `ctx.ui.setStatus`.
4. Implementar os bridges dos 12 eventos e atualizar `hooks/index.ts:360-365` para ler o modo de permissão efetivo (`default`/`acceptEdits`/`plan`/`bypassPermissions`/`dontAsk`/`auto`).
5. Implementar persistência e retomada de `DeferredToolUseRecord` em `SessionManager` + `print-mode.ts` (`--mode json` emitindo `deferred_tool_use` e retomando a chamada pendente quando aprovado).
6. Atualizar `core/settings-nycode-schema.ts` e `/hooks` para listar todos os 26 eventos suportados.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>` (sem chamadas reais de rede ou provedor; usar `faux` provider para `prompt`/`agent` hooks e `defer`):
- `packages/coding-agent/test/harness/hooks/new-events.test.ts`: suíte de contrato para cada um dos 12 eventos (payload exato, matcher, bloqueio/exit 2, `PreSkillShellCommand` bloqueando `` !`cmd` ``, `PreModelSwitch` vetando troca, `PostToolBatch` rodando uma única vez após batch paralelo, `UserPromptExpansion` com `suppressOriginalPrompt`).
- `packages/coding-agent/test/harness/hooks/env-file.test.ts`: propagação de `CLAUDE_ENV_FILE` entre `SessionStart`/`CwdChanged`/`FileChanged` e chamadas `bash`, bloqueio de `LD_PRELOAD`/`NODE_OPTIONS`/`ANTHROPIC_BASE_URL`/`NYCODE_*`, recusa de execução shell arbitrária no arquivo, permissões `0600`.
- `packages/coding-agent/test/harness/hooks/defer-resume.test.ts`: fluxo `-p --mode json` retornando `deferred_tool_use` em `PreToolUse` `defer`, seguido de retomada aprovada/negada sem duplicar execução.
- `packages/coding-agent/test/harness/hooks/concurrency-and-status.test.ts`: 25 hooks `prompt`/`agent` simultâneos comprovando pico máximo de 12 em voo; emissão e limpeza de `statusMessage` em `ctx.ui.setStatus`.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Eval funcional sem modelo (sobrecarga local):** rodar `python3 bench/contract/speed.py --arms nycode --reps 7` comparando baseline vs candidato (com 0 hooks configurados e com 5 hooks leves configurados), exigindo variação de latência local ≤ +5% com 0 hooks.
2. **Eval comportamental com `faux` provider (`packages/evals/`):** adicionar suíte em `packages/evals/evals/hooks-contract.eval.ts` verificando execução de `PreSkillShellCommand`, `PostToolBatch`, `UserPromptExpansion` e ciclo `defer` -> resume sem regressão de transcript ou cache.
3. **Gate de PR (`bench-pr`, fila única):** executar `bench/tools/bench-pr.sh --pr <N>` (ou `bench-pr.timer`) contra o `docs/bench/baseline-main` congelado (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`).
   - Meta quantitativa: `PASS` no gate sequencial (IC90 de acerto > −10 pp, razão de custo ≤ 1,05 no olhar 1 / ≤ 1,10 no olhar 2, razão de turnos ≤ 1,05 / ≤ 1,10, segurança 100%, `first_request_tokens` inalterado ±0 tokens).

---

## 10. Critério de aceite

- Todos os 12 eventos documentados acima disparam com o payload esperado, honram `disableAllHooks`, `allowManagedHooksOnly`, `isProjectApproved` e os tetos anti-DoS do Achado 07.
- `CLAUDE_ENV_FILE` persiste variáveis válidas entre `SessionStart`/`CwdChanged`/`FileChanged` e `bash`, e rejeita 100% das chaves pinadas/hostis sem executar código arbitrário.
- `PreToolUse` com `permissionDecision: "defer"` grava `DeferredToolUseRecord`, emite `deferred_tool_use` em `--mode json` e retoma corretamente sem duplicação.
- Concorrência de hooks `prompt`/`agent` nunca ultrapassa 12 em voo; `statusMessage` aparece e limpa corretamente na TUI; `permission_mode` no payload reflete o modo real.
- `npm run check` limpo (0 erros/warnings/infos), `./test.sh` verde, `scripts/ci/run-static.sh` com cobertura ≥ 80% no diff de arquivos próprios, e `bench-pr` em `success`.

---

## 11. Rollback

- **Chave de desativação imediata:** `NYCODE_HOOKS_EXTENDED_EVENTS=0` desativa o dispatch dos 12 novos eventos, `CLAUDE_ENV_FILE` e a retomada de `defer` (voltando ao bloqueio imediato de `decisions.ts:180-185`), mantendo os 14 eventos originais intactos.
- **Reversão de código:** revert limpo do PR (ou dos commits do Achado 28 dentro do PR 3.4) remove os novos seams sem alterar formato de sessões existentes (entradas `nycode:deferred_tool` são entradas `custom` ignoradas com segurança por versões anteriores do `SessionManager`).
