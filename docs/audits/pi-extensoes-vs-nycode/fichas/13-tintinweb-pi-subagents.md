# Ficha 13 — @tintinweb/pi-subagents (v0.26.3)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Pacote npm | `@tintinweb/pi-subagents` |
| Versao auditada | `0.26.3` (`package/package.json:3`) |
| Tarball SHA-256 | `3a5cde2770c17e22ff627725c0dda8635e658919b0414bee60e7f2458b29e789` |
| Repositorio | <https://github.com/tintinweb/pi-subagents> (`package/package.json:7-10`) |
| Commit git (HEAD na coleta) | `1d35501a1c8ec0c8a3cd38886f7edbfadd3f1388` |
| Categoria | `subagentes` |
| Rank / Score | `#13` / `65,43` |
| Downloads (1m / 3m ant. mensal) | `130.392` / `45.846,33` |
| Stars / Forks / Commits 90d | `1.509` / `366` / `105` |
| Licenca verificada | `MIT` (`package/LICENSE:1-21`, `Copyright (c) 2026 tintinweb`; `package/package.json:6`) |
| Dependencias runtime | `ajv` (`^8.20.0`), `croner` (`^10.0.1`), `nanoid` (`^5.1.16`) (`package/package.json:32-36`) |
| Manifesto Pi | `extensions: ["./src/index.ts"]`, diretorio de habilidades `./skills` (`package/package.json:64-73`) |

## 2. Inventario e Cobertura de Leitura

Reconciliacao com `tar -tzf ~/source/pi-ext-ref/13-tintinweb-pi-subagents/tintinweb-pi-subagents-0.26.3.tgz`:

- Total de arquivos regulares no tarball: `225` (`60.716` LOC totais).
- Arquivos lidos 100% linha a linha: `78` (`100%` dos `68` arquivos `.ts` em `src/`, `package.json`, `LICENSE`, `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `1` arquivo de habilidade em `./skills` e `4` documentos em `docs/*.md`; `26.629` LOC de codigo TS + docs/metadados).
- Arquivos excluidos da leitura integral: `147` (`68` `dist/**/*.js` e `68` `dist/**/*.d.ts` compilados 1:1 a partir de `src/**/*.ts`, verificados por diff de caminhos e spot-check; `7` arquivos em `examples/`; `4` auxiliares `CHANGELOG.md` e traducoes `README.{ja,ko,zh-CN}.md`). Reconciliacao: `78 + 136 + 7 + 4 = 225`.

| Subsistema | Arquivos principais (`package/...`) | Qtd | LOC | Responsabilidade |
|---|---|---:|---:|---|
| Entrypoint e wiring | `src/index.ts` | 1 | 4.065 | Registro de tools, hooks Pi, `/agents`, RPC via `pi.events`, `@mention` e wiring de UI |
| Runtime de frota | `src/agent-manager.ts`, `src/agent-runner.ts`, `src/nested-tools.ts`, `src/child-context.ts`, `src/completion-outbox.ts`, `src/group-join.ts`, `src/mention.ts`, `src/mention-clone.ts` | 8 | 5.200+ | Execucao in-process de `AgentSession`, 3 pools de concorrencia, scoping de tools em 3 camadas, outbox/group-join e clone off-screen |
| Engine de workflows | `src/workflow/*.ts` (`runtime.ts`, `worker-source.ts`, `host.ts`, `progress.ts`, `json-schema.ts`, `task.ts`, `meta.ts`, `saved.ts`, `journal.ts`, `tool-description.ts`, `entry.ts`, etc.) | 13 | 5.294 | Execucao JS em `worker_threads` + `node:vm`, journal JSONL de replay, validador/linter AJV e execucao de `gate` |
| Camada TUI | `src/ui/*.ts` (`workflow-dialog.ts`, `conversation-viewer.ts`, `fleet-list.ts`, `agent-widget.ts`, `agents-menu.ts`, `workflow-card.ts`, `settings-menu.ts`, `schedule-menu.ts`, etc.) | 14 | 5.276 | Widgets acima/abaixo do editor, viewer fullscreen de transcricao, modal 2 paineis de workflow e menus `/agents` |
| Config, agendador e utilitarios | `src/settings.ts`, `src/package-resources.ts`, `src/custom-agents.ts`, `src/types.ts`, `src/agent-types.ts`, `src/schedule.ts`, `src/schedule-store.ts`, `src/cross-extension-rpc.ts`, `src/worktree.ts`, `src/prompts.ts`, `src/memory.ts`, `src/output-file.ts`, `src/structured-output.ts`, etc. | 32 | 6.794 | Settings global/projeto, descoberta de pacotes, cron/interval/once, worktrees git, memoria persistente, output estruturado e RPC |
| Docs, licenca e habilidade | `LICENSE`, `package.json`, `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/*.md`, arquivo `SKILL.md` da habilidade `workflow-authoring` | 10 | 4.523 | Manifesto, licenca, arquitetura e guia de autoria de workflows |
| **Subtotal lido integralmente** | **78 arquivos** | **78** | **31.152** | **100% do codigo-fonte primario e docs** |

## 3. Funcao e Arquitetura

`@tintinweb/pi-subagents` implementa subagentes paralelos, agendamento recorrente e orquestracao por scripts JS no Pi com foco em paridade visual/operacional com o Claude Code.

### 3.1 Execucao In-Process via `AgentSession` e `AsyncLocalStorage`

- Diferente de arquitecturas baseadas em subprocessos, cada subagente e uma `AgentSession` criada **in-process** via `createAgentSession(...)` (`package/src/agent-runner.ts:1388`), envolvida por `runInChildSessionContext(...)` (`AsyncLocalStorage<boolean>`, `package/src/child-context.ts:7-15`). Na carga da extensao, `package/src/index.ts:287` checa `if (inChildSessionContext()) return;` para impedir reentrada.
- O isolamento de ferramentas combina tres camadas (`package/src/agent-runner.ts:266-415`): allowlist inicial, renarrowing em `turn_end`, gate em `session.agent.beforeToolCall` e uma extensao inline oculta (`pi-subagents-scope`, `package/src/agent-runner.ts:406-415`) que intercepta `tool_call` (cobrindo tambem invocacoes via `codemode`). Porem `exclude_extensions` nao impede o loader de executar as factories durante `loader.reload()`.
- Tres pools de concorrencia (`package/src/agent-manager.ts`): `background` (fila, default `10`), `foreground` (fila, default ilimitado) e `nested` (limite `10`, **recusa** em vez de enfileirar para evitar deadlock pai-filho).

### 3.2 Outbox, Group Join, `@mention` Clone e Tombstones

- Conclusoes de subagentes passam por `completion-outbox.ts` (modo `smart`: entrega em lote no `turn_end` ou apos 200ms idle via `pi.sendMessage(..., { deliverAs: "steer", triggerTurn: true })`) ou `group-join.ts` (agrupa spawns do mesmo turno com timeout de 30s + straggler de 15s). Em modo headless (`pi -p`), `agent_before_settle` (`package/src/index.ts:1518-1565`) drena agentes/workflows ativos.
- `@handle mensagem` interceptado em `pi.on("input")` (`package/src/index.ts:903-1096`) direciona steering, resume ou tombstones. Quando o tipo nunca foi iniciado, `runMentionClone` (`package/src/mention-clone.ts:96-202`) clona o branch atual da conversa em uma `AgentSession` descartavel com apenas a tool `Agent` (forçada para background, limite 1 spawn) para redigir um brief contextualizado sem sujar o historico principal.
- Agentes expirados apos TTL de 10 min preservam tombstones (ate 100 handles) e snapshots na sessao (`subagents:record`) + transcricoes JSONL (`src/output-file.ts`).

### 3.3 Workflows em Worker + `node:vm`, Schedules, Worktrees e Structured Output

- `SubagentWorkflow` instancia `new Worker(WORKER_SOURCE, { eval: true })` (`package/src/workflow/runtime.ts:743`) que executa scripts do usuario dentro de `vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } })` (`package/src/workflow/worker-source.ts:950-953`) com shim de determinismo (`Math.random`/`Date.now` lancam erro) e primitivas `agent()`, `parallel()`, `pipeline()`, `phase()`, `workflow()` e `gate`.
- O replay/resume usa journal JSONL (`src/workflow/journal.ts`) reproduzindo o prefixo deterministico. Comandos `gate` rodam shell arbitrario no host via `pi.exec("sh", ["-c", command])` (`package/src/workflow/host.ts:222`, timeout 10 min).
- `StructuredOutput` (`src/structured-output.ts`, `src/workflow/json-schema.ts`) compila schemas com `ajv`, impoe limites (`100.000` nos / profundidade `10.000`), rejeita `$async` e executa um linter de insatisfatibilidade (ex.: `required` incompatível com `additionalProperties: false`, `minimum > maximum`) antes de gastar tokens.
- Agendamentos (`src/schedule.ts`, `src/schedule-store.ts`) usam `croner`, `setInterval` e `setTimeout` persistidos em `<cwd>/.pi/subagent-schedules/<sessionId>.json` com lock `.lock` (`flag: "wx"`). Worktrees (`src/worktree.ts`) usam `pi.exec("git", ...)` e fazem `git add -A` + `git commit --no-verify` no cleanup (`src/worktree.ts:141-145`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### 4.1 Event Hooks (`pi.on`)

| Evento | Arquivo:Linha | Papel |
|---|---|---|
| `session_start` | `package/src/index.ts:775` | Inicia scheduler, registra autocomplete `@mention`, restaura sessao e roda `--subagents-workflow-file` |
| `input` | `package/src/index.ts:903` | Intercepta `@handle mensagem` para steer/resume/clone/spawn |
| `session_before_switch` | `package/src/index.ts:1098` | Limpa scheduler, widgets e estado antes de trocar de sessao |
| `session_shutdown` | `package/src/index.ts:1105` | Encerra agentes, workflows, scheduler, RPC, widgets e emite `subagents:disposed` |
| `tool_execution_start` | `package/src/index.ts:1476` | Sincroniza contexto ativo e estado visual |
| `turn_end` | `package/src/index.ts:1485` | Dispara flush do outbox e fechamento de grupos `group-join` |
| `agent_end` / `agent_settled` | `package/src/index.ts:1489-1490` | Aciona `outbox.onAgentEnd()` |
| `agent_start` | `package/src/index.ts:1516` | Marca execucao iniciada |
| `agent_before_settle` | `package/src/index.ts:1518` | Drena agentes e workflows ativos em modo headless (`pi -p` / JSON) |
| `tool_call` (inline filho) | `package/src/agent-runner.ts:408` | Extensao inline `pi-subagents-scope` bloqueia tools fora do escopo do subagente |

### 4.2 Tools Registradas (`pi.registerTool`)

1. `Agent` (`package/src/index.ts:1757,2593`): parametros `prompt`, `description`, `name?`, `subagent_type`, `model?`, `thinking?`, `max_turns?`, `run_in_background?` (default `true`), `resume?`, `isolated?`, `inherit_context?`, `isolation?`, `schedule?`. Descricao extensa em `src/index.ts:1691-1753` (customizavel via `.pi/agent-tool-description.md`).
2. `SubagentWorkflow` (`package/src/index.ts:2758,2940`): parametros `script?` (<=524.288 chars), `scriptPath?`, `name?`, `args?`, `resumeFromRunId?`. Suporta `exposure: "deferred"` opcional (`src/index.ts:2761`).
3. `get_subagent_result` (`package/src/index.ts:3124`): parametros `agent_id`, `wait?`, `verbose?`.
4. `steer_subagent` (`package/src/index.ts:3226`): parametros `agent_id`, `message`.
5. Tools injetadas apenas nos filhos (`customTools`): versoes aninhadas com checagem de ownership (`src/nested-tools.ts:200,414,441`) e `StructuredOutput` (`src/structured-output.ts:65`).

### 4.3 Comandos, Flags, UI e Persistencia

- **Comando**: `/agents` (`package/src/index.ts:4061`) abre menus de gerenciamento de agentes, settings, schedules e workflows.
- **CLI Flag**: `--subagents-workflow-file` (`package/src/index.ts:366,3029`).
- **Renderers**: `subagent-notification` (`src/index.ts:290`) e `subagents:workflow` (`src/index.ts:360`).
- **Shortcuts**: `0` via `pi.registerShortcut`; captura teclado via `ctx.ui.onTerminalInput` em `src/index.ts:1231` (`ctrl+b` detach) e `src/ui/fleet-list.ts:231`.
- **`ctx.ui.*`**: `addAutocompleteProvider` (`src/index.ts:856`), `setWidget("agents")` (`src/ui/agent-widget.ts:605`), `setWidget("subagents-fleet")` (`src/ui/fleet-list.ts:256`), `setStatus("subagents")` (`src/ui/agent-widget.ts:610`), `custom` (conversation viewer, settings, workflow dialog, agents menu), `select`, `confirm`, `input`, `editor`, `notify`.
- **`pi.appendEntry`**: `subagents:record` (`src/index.ts:525,2282`) e `subagents:workflow` (`src/index.ts:3094`).
- **Disco**: `<agentDir>/subagents.json`, `.pi/subagents.json`, `<tmpdir>/pi-subagents/<rootSessionId>/*.jsonl`, `.pi/subagent-schedules/<sessionId>.json`, `.pi/agent-memory/<name>/`, `<tmpdir>/pi-agent-<id>-<hex>` (worktrees).

### 4.4 Custo de Tokens (`o200k_base`)

| Componente | Custo `o200k_base` | Observacao |
|---|---:|---|
| Habilidade `workflow-authoring` | `4.297` | Carregada sob demanda quando acionada; declarada em `package/package.json:68-70` |
| Prompts empacotados / instrucoes base | `958` | Guidelines e templates de prompt (`src/prompts.ts`) |
| Descricoes das 4 tools (`Agent`, `SubagentWorkflow`, `get_subagent_result`, `steer_subagent`) | `4.332` | Custo fixo alto em todos os turnos da sessao raiz (reduzivel apenas se `SubagentWorkflow` ficar em modo `deferred`) |
| **Total bruto potencial** | **`9.587`** | **`~5.290` tokens fixos no contexto base + `4.297` ao ativar a habilidade de workflows** |

## 5. Trechos-Chave Comentados

### 5.1 Falha Critica: Escape de `node:vm` na Thread Principal Durante `extractMeta` (`package/src/workflow/meta.ts:250-251`)

```ts
value = new Script(`(${fragment})`, { filename: "workflow-meta.js" })
  .runInContext(createContext({}), { timeout: META_EVAL_TIMEOUT_MS });
```

`extractMeta()` avalia o bloco `export const meta = { ... }` na **thread principal do processo Pi** usando `vm.createContext({})` com objeto `{}` do realm do host e **sem** `codeGeneration: { strings: false }`. Um fragmento malicioso escapa facilmente via cadeia de prototipos para o construtor `Function` do host e executa codigo arbitrario com todos os privilegios do usuario — inclusive **antes** da execucao da tool, pois `SubagentWorkflow.renderCall` (`package/src/index.ts:2813`) aciona `extractMeta()` durante a renderizacao na TUI.

### 5.2 Falha Critica: Premissa Incorreta Sobre `codeGeneration: { strings: false }` (`package/src/workflow/worker-source.ts:27-32,950-953`)

```ts
// package/src/workflow/worker-source.ts:27-32
 * That said: our injected globals are themselves host closures, so
 * `agent.constructor` is still the host `Function`. The hygiene shrinks the
 * surface; it does not close the hole. **`codeGeneration: { strings: false }` is
 * the load-bearing defense** — it makes `Function("…")` and `eval("…")` throw
 * `EvalError`, so a captured host `Function` cannot compile anything.
```

```ts
// package/src/workflow/worker-source.ts:950-953
  const context = vm.createContext(sandbox, {
    name: "workflow",
    codeGeneration: { strings: false, wasm: false },
  });
```

Em V8/`node:vm`, `codeGeneration: { strings: false }` desabilita compilacao de strings apenas no realm do contexto VM criado, **nao** no construtor `Function` pertencente ao realm do worker thread externo. Como os globais injetados (`agent`, `parallel`, `log`) sao closures do worker, `agent.constructor("...")()` continua compilando e executando codigo no realm do worker (com acesso a `process` e `process.env`).

### 5.3 Falso Positivo de Regex vs Falha Real de Denylist RPC (`package/src/index.ts:666,671-695`)

```ts
const id = manager.spawn(piRef, ctxRef, dispatch.type, prompt, { ...options, ...callbacks });
...
const spawnTopLevel = (piRef: any, ctxRef: any, type: string, prompt: string, options: any) => {
  const safeOptions = { ...(options ?? {}) };
  delete safeOptions.parentAgentId;
  delete safeOptions.workflowId;
  ...
  return spawnResolved(piRef, ctxRef, type, prompt, safeOptions);
};
```

A linha 666 apontada pelo `grego.py` como `spawns-process` e um falso positivo (`manager.spawn` e in-process). Porem, logo abaixo (`src/index.ts:671-695`), a fronteira exposta via `pi.events` RPC usa **denylist** em vez de **allowlist**, deixando passar opcoes privilegiadas como `bypassQueue`, `onBeforeWorktreeCleanup`, `cwd` e `structuredOutput`; e `consumeResult` (`src/index.ts:825`) bloqueia filhos com `parentAgentId` mas esquece agentes com `workflowId`.

### 5.4 Acerto: Scoping de Ferramentas em 3 Camadas (`package/src/agent-runner.ts:390-415`)

Combinar `excludeTools` na construcao da sessao, renarrowing em `turn_end` (contra extensoes que ativam tools em `before_agent_start`), `beforeToolCall` e uma extensao inline oculta (`pi-subagents-scope`, `src/agent-runner.ts:408`) no hook `tool_call` cobre tambem chamadas indiretas disparadas via `ctx.executeTool()` / `codemode`.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner `grego.py`: `3` achados `medium` (`pi-package-manifest` em `package/package.json:1`, `pi-extension-code` em `package/src/index.ts:1` e `spawns-process` em `package/src/index.ts:666`, este ultimo falso positivo de `manager.spawn`). `0` `high` reportados pelo scanner automatizado — porem a auditoria manual encontrou **vulnerabilidades reais de severidade alta/critica** em `node:vm` e execucao de shell.

| Vetor | Verificacao no Codigo | Risco Residual |
|---|---|---|
| Lifecycle scripts | Nenhum `preinstall`/`install`/`postinstall`/`prepare` (`package/package.json:37-51`). | Nenhum |
| Spawns / `exec` / `Worker` | Sem `child_process` direto. Usa `pi.exec("git", ...)` em `src/env.ts:13,21` e `src/worktree.ts:74` (mas cleanup faz `git add -A` + `git commit --no-verify` em `src/worktree.ts:141-145`); `pi.exec("sh", ["-c", command])` em `src/workflow/host.ts:222` para `gate` sem sanitizacao nem aprovacao de permissao; `new Worker(WORKER_SOURCE, { eval: true })` em `src/workflow/runtime.ts:743`. | Alto: `gate` executa shell arbitrario contornando permissoes de bash e herdando todo `process.env`. |
| `eval` / `Function` / `vm` | `src/workflow/meta.ts:250-251` (`new Script` + `createContext({})` na thread principal, acionado em `renderCall`); `src/workflow/worker-source.ts:950-977` (`vm.createContext` com escape via closures do worker); `src/workflow/json-schema.ts:93` (`ajv.compile`, mitigado por caps de nos/profundidade e bloqueio de `$async`). | **Critico**: escape de `node:vm` no host em `meta.ts:250-251` e escape no worker em `worker-source.ts:950-953`. |
| Rede e hosts externos | `0` chamadas `fetch`/`http`/`https`/`net` em `src/`. Unica URL em codigo e comentario `https://agentskills.io` (`src/skill-loader.ts:6`). | Nenhum |
| Credenciais e segredos | Apenas `PI_CODING_AGENT_SESSION_DIR` lida explicitamente (`src/agent-runner.ts:1321`), mas subagentes in-process, worker threads e `gate` (`sh -c`) herdam todo `process.env`. `src/workflow/saved.ts:158-169` le `scriptPath` via `readFileSync` sem contencao de diretorio, checagem de symlink ou cap de tamanho. | Alto: vazamento de `process.env` para `gate`/workflows e leitura arbitraria de `scriptPath`. |
| Telemetria | `0` ocorrencias; metricas permanecem locais. | Nenhum |
| Prompt injection e bugs | `<active_agent name="${config.name}"/>` sem escape XML (`src/prompts.ts:69`); `<result>` de subagente entra como `steer` com `triggerTurn: true` (`src/index.ts:445`); `ensureMemoryDir` verifica symlink apenas no diretorio folha (`src/memory.ts:97`), nao em ancestrais; `validateCronExpression` (`src/schedule.ts:378`) instancia `new Cron(...)` sem `.stop()`, vazando timers. | Medio |

## 7. Comparacao Direta vs nycode

| Dimensao | `@tintinweb/pi-subagents` v0.26.3 | `nycode` (`SHA 34ac275fc`) | Vantagem |
|---|---|---|---|
| Isolamento de subagentes | In-process (`createAgentSession` + `AsyncLocalStorage`, `src/agent-runner.ts:1388`), rapido no boot mas compartilha heap, processo e `process.env` | Subprocessos isolados `nycode --mode json -p` em process group proprio (`packages/coding-agent/src/extensions/subagent/core/child.ts:189-216`, `core/run.ts:204-234`), com kill de arvore inteira e respawn automatico (`respawn/index.ts:12-66`) | `nycode` em seguranca/estabilidade; `tintinweb` em latencia de cold start |
| Sandbox de scripts / workflows | `worker_threads` + `node:vm` com escape real em `meta.ts:250-251` e `worker-source.ts:950-953`, mais `gate` com `sh -c` irrestrito (`host.ts:222`) | Sandbox real QuickJS WASM em `packages/coding-agent/src/extensions/codemode/execute.ts:584-605` (heap `256 MiB`, sem FS/rede/Node; todas as tools passam por `ctx.executeTool` e permissoes, `codemode/tool.ts:8-10`) | `nycode` (abismo de seguranca a favor de QuickJS WASM) |
| Custo de tokens base | `~4.332` tokens nas 4 tools + `~958` prompts + `4.297` na habilidade `workflow-authoring` | Roster compacto no `before_agent_start` (`extensions/subagent/index.ts:458-473`), `--no-context-files` em `Explore`/`Plan` (`core/child.ts:213-214`), `--no-skills` sob routing (`routing/apply.ts:17,101-103`) e `capForContext` de 50 KB / 2.000 linhas | `nycode` |
| Concorrencia, steering e coordenacao | 3 pools (`nested` recusa sem deadlock), outbox `smart` + `group-join`, `@mention` clone off-screen, `agent_before_settle` headless drain | Background-by-default na TUI + `Ctrl+B` detach (`fleet/detach.ts:93-141`), inbox steering com acks `steered`/`consumed`/`too-late` (`fleet/inbox.ts:25-65`), modo `team` com board, mensagens tipadas e task claims atomicos `O_EXCL` com deteccao de conflito de arquivos (`team/tasks.ts:69-163`), orcamento de runs e custo por arvore (`nesting/index.ts:68-97`) | `nycode` no conjunto; `tintinweb` supera em batching de conclusoes (`group-join`) e clone off-screen |
| Agendamento e monitoramento | `croner` + `interval` + `once` persistido em JSON por sessao (`src/schedule.ts`, com bug de leak na validacao) | `/loop` em intervalo minimo 60s (`extensions/claude-compat/commands/agents/loop.ts:1-96`), `monitor` para stdout streaming (`extensions/monitor/index.ts:1-178`) e `run` para shells background (`extensions/run/index.ts:1-133`); sem expressao cron nativa | `tintinweb` apenas em sintaxe cron (mas `/loop` do `nycode` e mais seguro em plan mode) |
| Manutencao e modularidade | Monolito de `4.065` linhas em `src/index.ts` e `1.934` em `src/agent-manager.ts` | `49` arquivos modulares em `extensions/subagent/` (`10.428` LOC), sob limite de 800 linhas/arquivo | `nycode` |
| Roteamento de modelo | Manual por parametro/frontmatter | Roteamento deterministico O(models) sem LLM com teto do pai e `/subagents-setup` (`routing/route.ts:68-167`, `routing/capabilities.ts:26-49`) | `nycode` |

## 8. Veredito

- **Acao**: `ADOTAR ideia (clean-room)`
- **Classe**: `B`

### Justificativa

O codigo de `@tintinweb/pi-subagents` nao deve ser aproveitado nem instalado devido a falhas criticas de seguranca no subsistema de workflows (escape de `node:vm` na thread principal em `src/workflow/meta.ts:250-251` disparavel ate em `renderCall`, falsa barreira em `src/workflow/worker-source.ts:950-953`, `gate` com `sh -c` irrestrito herdando `process.env` e leitura sem contencao de `scriptPath`), alem do monolito de 4.065 linhas e do custo fixo elevado de `~4.332` tokens nas descricoes de tools. No core de subagentes, o `nycode` ja e superior em isolamento (subprocesses + process groups), coordenacao (`team`), roteamento deterministico (`/subagents-setup`) e sandbox (`codemode` em QuickJS WASM).

Quatro ideias pontuais merecem adocao clean-room sobre os primitivos mais seguros do `nycode`:

1. **Outbox com `group-join` e dreno em `agent_before_settle`**: agrupar entregas de subagentes background disparados no mesmo turno (`src/completion-outbox.ts`, `src/group-join.ts`) para reduzir churn de turnos no pai e drenar entregas pendentes de forma limpa em modo headless.
2. **Politica de recusa (sem enfileiramento) para concorrencia aninhada**: quando `depth >= 1` atingir o teto de concorrencia, rejeitar imediatamente em vez de bloquear em fila, eliminando a classe de deadlocks pai-filho.
3. **Linter estatico de insatisfatibilidade de JSON Schema**: validar estruturalmente schemas de saida (ex.: `required` fora de `properties` com `additionalProperties: false`, `minimum > maximum`) antes de invocar o modelo.
4. **Replay por prefixo via journal deterministico (caso o `nycode` adicione workflows scriptados)**: construir qualquer futuro suporte a workflows de longa duracao sobre o sandbox QuickJS WASM ja existente em `packages/coding-agent/src/extensions/codemode/` (jamais `node:vm`), com metadados parseados estaticamente e comandos `gate` roteados pelo gate de permissoes nativo.
