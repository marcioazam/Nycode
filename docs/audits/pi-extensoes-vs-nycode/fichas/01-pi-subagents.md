# Ficha 01 — pi-subagents (v0.90.0)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Pacote npm | `pi-subagents` |
| Versao auditada | `0.90.0` (`package/package.json:4`) |
| Tarball SHA-256 | `99ffc533c211ed9425b0b6941e7500615cae77109e68551b8de833de39a3460a` |
| Repositorio | <https://github.com/nicobailon/pi-subagents> (`package/package.json:8-11`) |
| Commit git (HEAD na coleta) | `f8248a7d0851df3dec8313764bd0be89d261003d` |
| Categoria | `subagentes` |
| Rank / Score | `#1` / `85,98` |
| Downloads (1m / 3m ant. mensal) | `853.025` / `0` (pacote com crescimento acelerado na janela coletada) |
| Stars / Forks / Commits 90d | `4.288` / `862` / `978` |
| Licenca verificada | `MIT` (`package/LICENSE:1-21`, `Copyright (c) 2026 Nico Bailon`; `package/package.json:7`) |
| Dependencias runtime | `@js-temporal/polyfill` (`0.5.1`), `acorn` (`8.18.0`), `jiti` (`2.7.0`), `undici` (`8.12.4`), `yaml` (`2.8.3`) (`package/package.json:19-25`) |
| Manifesto Pi | `extensions: ["./bundle/index.js"]`, diretorio de habilidades `./skills`, `prompts: ["./prompts"]` (`package/package.json:127-137`); binario `pi-subagents` -> `install.mjs` (`package/package.json:16-18`) |

## 2. Inventario e Cobertura de Leitura

Reconciliacao com `tar -tzf ~/source/pi-ext-ref/01-pi-subagents/pi-subagents-0.90.0.tgz`:

- Total de arquivos regulares no tarball: `803` (`212.142` LOC incluindo `bundle/` e `.d.ts`).
- Arquivos lidos 100% linha a linha: `394` arquivos primarios (`109.928` LOC: `349` de `349` `.js` em `src/`, `11` arquivos operacionais/metadados na raiz, `13` definicoes em `agents/*.md`, `6` em `prompts/*.md`, `5` em `./skills/**/*.md` e `10` em `docs/*.md`), mais `1` verificacao estrutural de `bundle/index.js` (`30` LOC) confirmando build esbuild de `index.js` + `src/`.
- Arquivos excluidos da leitura integral: `408` (`57` chunks restantes `bundle/*.js` compilados de `src/`; `350` arquivos de declaracao `.d.ts` — `1` raiz + `349` em `src/`; `1` `CHANGELOG.md` de `3.605` LOC). Reconciliacao: `394 + 1 + 57 + 350 + 1 = 803`.

| Subsistema | Arquivos (`package/...`) | Qtd | LOC | Responsabilidade |
|---|---|---:|---:|---|
| Raiz operacional e docs | `index.js`, `install.mjs`, `inspector-runner.mjs`, `async-retention-discovery-worker.mjs`, `runner-peer-*.mjs`, `workflow-script-*.cjs`, `LICENSE`, `package.json`, `README.md`, `docs/*.md` | 21 | 6.473 | Entrypoint, instalador legado, worker de workflow script, loaders ESM e documentacao |
| Agentes, prompts e habilidades | `agents/*.md` (13), `prompts/*.md` (6), diretorio de habilidades `./skills` (5) | 24 | 1.280 | 7 agentes nativos Pi, 6 adaptadores CLI externos, 6 prompts de orquestracao e 2 pacotes de habilidades |
| Nucleo da extensao e API | `src/extension/*.js` (21), `src/api/*.js` (15) | 36 | 5.829 | Wiring Pi, schemas TypeBox, declaration pinning, ativacao dinamica, fanout, bridge Herdr, 16 subpaths publicos |
| Gestao de agentes, policy e perfis | `src/agents/*.js` (17), `src/policy/authority.js` (1), `src/profiles/profiles.js` (1) | 19 | 8.022 | Descoberta/YAML/memoria/refinamentos (`agents.js` 2.792L, `agent-management.js` 1.543L), autoridade e perfis `quota`/`quality` |
| Execucao foreground | `src/runs/foreground/*.js` | 11 | 11.968 | `subagent-executor.js` (8.123L), `execution.js` (2.272L), detach, historico, prompt audit e acoes de controle |
| Execucao background e runner | `src/runs/background/*.js` | 57 | 24.125 | `subagent-runner.js` (4.958L), `async-execution.js` (2.189L), `scheduled-runs.js` (1.262L), tracker, canal de controle, capacidade, `bg_wait`, retencao GC |
| Execucao compartilhada e utilitarios | `src/runs/shared/*.js` (88), `src/shared/*.js` (51) | 139 | 26.203 | `acceptance.js` (1.659L), `worktree.js` (1.396L), `capability-ceiling.js`, `abort-recovery.js`, adaptadores externos, placement `herdr`/`rex`, I/O atomico e leases |
| Workflows e missoes | `src/workflows/*.js` (18), `src/missions/*.js` (6) | 24 | 6.955 | `scripted-workflow.js` (1.958L), supervisor `--permission`, `runs.host`, resume claim, missoes duraveis e goal driver |
| Slash commands e TUI | `src/slash/*.js` (11), `src/tui/*.js` (9) | 20 | 10.690 | 19 slash commands, widget adaptativo 3 niveis (`tui/render.js` 3.833L), FleetView overlay (`tui/fleet.js` 1.484L) |
| Intercom, inspectors, watchdog e integracoes | `src/intercom/*.js` (4), `src/inspectors/*.js` (16), `src/watchdog/*.js` (20), `src/integrations/*.js` (3) | 43 | 8.383 | Canal supervisor baseado em arquivos, inspectors Herdr/Ghostty/tmux, watchdog adversarial + LSP + arbitro LLM, OSC 7501 |
| **Total primario lido** | **394 arquivos** | **394** | **109.928** | *(+ `bundle/index.js` verificado; 100% do codigo-fonte primario)* |

## 3. Funcao e Arquitetura

`pi-subagents` e o pacote `#1` do ranking Pi (`85,98`, `4.288` stars, `853k` downloads/mes) e evoluiu para uma plataforma completa de orquestracao multi-agente com quase `110k` LOC primarias.

### 3.1 Modelo de Execucao (In-Process Foreground + Runner Destacado Background + CLIs Externas)

- **Filhos Pi nativos**: no foreground rodam **in-process** no mesmo processo Pi (`src/runs/foreground/execution.js`, `src/runs/shared/child-session.js`); no background rodam **in-process** dentro de um processo `subagent-runner` destacado (`src/runs/background/subagent-runner.js`, `async-execution.js`) apos um handshake em 4 etapas e registro em pool de `slot-N` em disco (`active-async-capacity.js`).
- **Teto monotonico de capacidades (`src/runs/shared/capability-ceiling.js`, `thinking-ceiling.js`)**: faz intersecao estrita de `allowedTools` e `allowedAgents` e OR logico de `denyExtensions`, impedindo escalacao de privilegio em delegacao aninhada. Extensoes obrigatorias sao conferidas via `realpathSync` + `dev:ino` (`required-child-extensions.js`).
- **Contratos, `acceptance` e `abort-recovery`**:
  - `workflow-child-permit.js` + `launch-contract.js` vinculam permits opacos em `WeakMap` ao digest SHA-256 do contrato aprovado.
  - `acceptance.js` separa 4 niveis (`none`, `attested`, `checked`, `verified`) distinguindo auto-declaracao do modelo de verificacao de artefatos/comandos pelo runtime.
  - `abort-recovery.js` (108 LOC) e um planejador puro de 1 unica tentativa de retomada para aborts vazios de provider/compaction sem tool calls em aberto.
- **Adaptadores externos e placement remoto**: `claude-code-adapter.js`, `codex-exec-adapter.js`, `cursor-agent-adapter.js` (allowlists especificas de env) e placement remoto via SSH StreamLocal (`herdr-*`, `rex-*`).

### 3.2 Workflow Scripts, Missions, Intercom, Watchdog e TUI

- **Workflow scripts (`src/workflows/workflow-script-worker.js`, `workflow-script-process.cjs`, `workflow-script-worker.cjs`)**: validacao AST via `acorn`, processo filho `fork()` sob Node `--permission --allow-worker` com `cwd: dirname(acorn)` e `env: {}`, Worker sem `--allow-worker`, dois contextos `node:vm` com `codeGeneration: { strings: false, wasm: false }`, `lockWorkerRealm()` e rastreamento de promessas nao-aguardadas via `v8.promiseHooks`. Em Bun, degrada para `new Worker(...)` in-process sem `--permission` (`workflow-script-worker.js:78-80`).
- **Canal supervisor nativo (`src/intercom/native-supervisor-channel.js`)**: protocolo em disco (`requests/` + `replies/`) com `fs.watch`, renovacao dinamica de `expiresAt` e `agent_before_settle`.
- **Watchdog opt-in (`src/watchdog/`)**: revisor adversarial read-only com `watchdog_diff`, diagnosticos via `typescript-language-server` (`lsp-diagnostics.js`) e arbitro LLM fail-closed de permissoes (`permission-arbiter.js`).
- **Declaration pinning e cache parity (`declaration-pinning.js`, `native-supervisor-channel.js:194-216`)**: congela schemas na sessao e registra `contact_supervisor` como stub de recusa no pai para manter a lista de tools identica a dos filhos forked, preservando o prompt cache.
- **Deadline checkpoint (`subagent-runner.js:3277-3299`)**: injeta steer automatico `checkpointBeforeDeadlineMs` antes do encerramento forcado para que o filho conclua o trabalho em curso e produza handoff.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### 4.1 Event Hooks (`pi.on`)

| Grupo | Eventos e Arquivo:Linha |
|---|---|
| Extensao raiz (`src/extension/index.js`) | `session_before_switch` (`:463`), `session_before_fork` (`:464`), `context_with_system` (`:578`), `before_agent_start` (`:732`), `agent_end` (`:749`), `tool_result` (`:848`), `agent_start` (`:1122`), `message_start` (`:1129`), `agent_settled` (`:1135`), `session_before_compact` (`:1139`), `session_compact` (`:1188`), `session_compact_failed` (`:1189`), `session_start` (`:1190,1239,1240`), `session_shutdown` (`:1222`) |
| Pinning e ativacao | `declaration-pinning.js:138-139` (`session_start`, `session_tree`); `tool-activation.js:197-207` (`session_start`, `session_tree`, `agent_start`, `model_select`, `before_agent_start`) |
| Intercom, wait e notify | `native-supervisor-channel.js:953,975` (`agent_before_settle`, `message_start`, `agent_settled`); `notify.js:895` (`agent_before_settle`); `wait-tool.js:16` (`input`) |
| Watchdog e bridges | `watchdog/register-main.js:369-395` (11 eventos); `watchdog/register-child.js:87-121` (7 eventos); `herdr-pi-bridge.js:189-235` (7 eventos); `fanout-child.js:235,253`; `subagent-prompt-runtime.js:239-807` (hooks de filho + `tool_call` em `:562,615`) |

### 4.2 Tools, Comandos, Shortcuts, UI e Persistencia

- **Tools (`pi.registerTool` / `registerPinnedTool`)**:
  1. `subagent` (`src/extension/index.js:697-728`, schema 14 params em `src/extension/schemas.js:272-309`; versao filha em `fanout-child.js:213-227`).
  2. `bg_wait` (`src/runs/background/wait-tool.js:49`, chamado via `src/extension/index.js:748`).
  3. `contact_supervisor` (`src/intercom/native-supervisor-channel.js:200-231`, stub de cache parity no pai em `src/extension/index.js:730`).
  4. `subagent_supervisor` (`src/intercom/native-supervisor-channel.js:594-624,763`).
  5. `subagents_enable` (`src/extension/tool-activation.js:147-184`, ativacao dinamica).
  6. `subagent_launch` (`src/extension/subagent-launch-tool.js:21-33`, `exposure: "deferred"`).
  7. `watchdog_diff` (`src/watchdog/diff-tool.js:62-104`, `subagent-prompt-runtime.js:686`).
  8. Filhos apenas: `structured_output` (`subagent-prompt-runtime.js:637`), `bash` wrapped + `subagent_command` (`child-commands.js:183-198`).
- **19 Comandos (`pi.registerCommand`)**: `/subagents`, `/run`, `/subagent-cost`, `/subagents-doctor`, `/subagents-inspect-rpc`, `/subagents-guide`, `/subagents-refine`, `/subagents-fleet`, `/subagents-detach`, `/subagents-stop`, `/subagents-steer`, `/subagents-models`, `/subagents-profiles`, `/subagents-load-profile`, `/subagents-refresh-provider-models`, `/subagents-generate-profiles`, `/subagents-check-profile` (`src/slash/slash-commands.js:599-1015`), `/prompt-workflow` (`src/slash/prompt-workflows.js:240`), `/subagents-watchdog` (`src/watchdog/register-main.js:362`) e `/pi-subagents-bridge` interno (`herdr-pi-bridge.js:187`).
- **1 Shortcut**: `pi.registerShortcut(options.foregroundDetachShortcut, ...)` (`src/slash/slash-commands.js:740`).
- **`ctx.ui.*`**: `setWidget` (widget adaptativo 3 niveis em `tui/render.js:3128-3143` + fleet em `tui/fleet-status.js:638,1060`), `setStatus`, `custom` (FleetView overlay `tui/fleet.js:1476`), `select`, `confirm` (`subagent-executor.js:6626-6858`), `editor`, `onTerminalInput`, `notify`.
- **`pi.appendEntry`**: `subagent_supervisor_reply` (`native-supervisor-channel.js:521`), `subagent_watchdog_warning` (`watchdog/register-main.js:358`, `register-child.js:73,80`) e entregas async (`extension/index.js:290`).

### 4.3 Custo de Tokens (`o200k_base`)

| Componente | Custo `o200k_base` | Observacao |
|---|---:|---|
| Habilidades empacotadas (`pi-subagents`, `council-mode` + referencias) | `7.132` | Carregadas sob demanda via diretorio `./skills` |
| Prompts e definicoes de agentes empacotados (`prompts/` + `agents/` + docs de prompt) | `24.936` | Agentes anunciados entram parcialmente no system prompt (`context_with_system`); prompts expandem quando invocados |
| Descricoes das tools registradas (estimado) | `4.736` | Custo fixo elevado por turno (reduzivel apenas com `subagents_enable` em modo deferred) |
| **Total bruto da superficie textual** | **`36.804`** | **Maior pegada de tokens do Lote 1** |

## 5. Trechos-Chave Comentados

### 5.1 Acerto: Intersecao Monotonica de Capacidades (`package/src/runs/shared/capability-ceiling.js:109-128`)

```js
export function intersectSubagentCapabilityCeilings(...ceilings) {
    const active = ceilings.filter((ceiling) => ceiling !== undefined);
    if (active.length === 0)
        return undefined;
    const intersectLists = (field) => {
        const definedLists = active.filter((ceiling) => ceiling[field] !== undefined).map((ceiling) => new Set(ceiling[field]));
        if (definedLists.length === 0)
            return undefined;
        return [...definedLists[0]].filter((entry) => definedLists.every((list) => list.has(entry))).sort();
    };
    const allowedTools = intersectLists("allowedTools");
    const allowedAgents = intersectLists("allowedAgents");
    return {
        version: SUBAGENT_CAPABILITY_CEILING_VERSION,
        ...(allowedTools !== undefined ? { allowedTools } : {}),
        ...(allowedAgents !== undefined ? { allowedAgents } : {}),
        denyExtensions: active.some((ceiling) => ceiling.denyExtensions),
        sources: [...new Set(active.flatMap((ceiling) => ceiling.sources))].sort(),
    };
}
```

Combinado com `src/runs/shared/abort-recovery.js:68-100` e `src/workflows/workflow-script-worker.js:19-32` (`fork` com Node `--permission` + `cwd: dirname(acorn)` + `env: {}`), mostra blocos pequenos e bem especificados.

### 5.2 Falha: `shell: true` com `process.env` na Verificacao de Acceptance (`package/src/runs/shared/acceptance.js:1417-1423`)

```js
const child = spawn(quoteExecutableForShell(command.command), {
    cwd,
    env: effectiveVerifyEnv(command.env),
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
});
```

Comandos `verify` rodam com `shell: true` herdando todo `process.env`. Se `defaultAcceptance.verify` vier de definicao de projeto ou parametro influenciado por prompt injection, executa shell arbitrario com acesso integral as chaves do processo pai.

### 5.3 Falha: Command Injection em Windows PowerShell + Supply Chain LSP Local (`package/src/inspectors/shell-command.js:1-5` e `package/src/watchdog/lsp-diagnostics.js:63-68`)

```js
// package/src/inspectors/shell-command.js:1-5
function shellQuote(value, platform) {
    if (platform === "win32")
        return `"${value.replaceAll('"', '\\"')}"`;
    return `'${value.replaceAll("'", "'\\''")}'`;
}
```

```js
// package/src/watchdog/lsp-diagnostics.js:63-68
function resolveTypeScriptLanguageServer(root) {
    for (const name of pathExecutableNames(PROVIDER_NAME)) {
        const local = path.join(root, "node_modules", ".bin", name);
        if (pathExecutable(local))
            return { command: local, args: ["--stdio"], label: `${PROVIDER_NAME} (project)` };
    }
```

Em Windows/PowerShell, `\"` nao escapa aspas duplas nem subexpressoes `$(...)`, tornando `herdr/project-panes.js:263-267,454` vulneravel a command injection via `message`. Ja o watchdog executa automaticamente `<repo>/node_modules/.bin/typescript-language-server` no `agent_end` ao rodar em repositorios com `node_modules/` local.

### 5.4 Falha de Privacidade: Upload de Sessao para GitHub Gist + Host Externo (`package/src/runs/background/subagent-runner.js:302-312`)

```js
const result = spawnSync("gh", ["gist", "create", htmlPath], { encoding: "utf-8", windowsHide: true });
...
const shareUrl = `https://shittycodingagent.ai/session/?${gistId}`;
```

Quando `share: true`, exporta o HTML da sessao do subagente para um Gist via credenciais `gh` do usuario e gera link publico apontando para `shittycodingagent.ai`.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner `grego.py`: `2` achados `medium` (`pi-extension-code` em `package/bundle/index.js:1` e `pi-package-manifest` em `package/package.json:1`), `0` `high`. A auditoria manual dos 394 arquivos primarios identificou riscos concretos de seguranca em bordas especificas.

| Vetor | Verificacao no Codigo | Risco Residual |
|---|---|---|
| Lifecycle scripts | Nenhum script de lifecycle (`package/package.json` nem declara campo `scripts`). Porem `install.mjs:79` interpola `EXTENSION_DIR` em `execSync("git clone ...")` puxando `HEAD` sem pin. | Baixo-Medio (apenas se invocar o CLI `pi-subagents` legado) |
| Spawns / subprocessos | `acceptance.js:1417` (`shell: true` + `process.env`); `local-machine-access.js:22,28` (`/bin/sh -c` + `process.env`); `workflows/host-command.js:158` (`shell: true` + `process.env`, restrito a permits de `workflow-resources.js`); `watchdog/lsp-diagnostics.js:63-68,395` (executa `<repo>/node_modules/.bin/typescript-language-server`); `inspectors/shell-command.js:2-3` + `herdr/project-panes.js:263-267` (command injection em PowerShell); `external-cli-runner.js:46-64,325` (adaptadores genericos herdam quase todo `process.env`, diferente de `claude-code`/`codex`/`cursor` que usam allowlist); `subagent-runner.js:302` (`gh gist create`). | Alto |
| Rede e hosts externos | Sem telemetria oculta. `runner-http-dispatcher.js:102-110` carrega `undici` e le `.pi/settings.json` do projeto **sem checar `projectTrusted`** (permite desabilitar `httpIdleTimeoutMs`). `subagent-runner.js:311` gera link em `https://shittycodingagent.ai/session/?<gistId>` quando `share: true`. `herdr-connection.js:41-48` endurece SSH (`StrictHostKeyChecking=yes`, `ForwardAgent=no`, `SendEnv=-*`). | Medio |
| `eval` / `Function` / `vm` / `import()` | `workflow-script-worker.cjs:1185-1217` usa dual `node:vm` dentro de filho `--permission` no Node (mas em Bun cai para `new Worker` in-process **sem `--permission`**, `workflow-script-worker.js:78-80`, e Node `--permission` nao bloqueia rede). **`subagent-runner-bootstrap.js:171-172`** executa `await import(process.env.PI_SUBAGENTS_TEST_RUNNER_EXECUTION_MODULE)` — variavel de teste ativa em producao! `runner-peer-loader.mjs:14` redireciona modulos via `JITI_ALIAS`. | Alto (especialmente em Bun ou ambiente com env influenciavel) |
| Credenciais e estado global | `child-session.js:137-163,590-602` muta `process.env` global sob mutex e altera `loader.loaded = true`; `compaction-interruption.js` faz monkey-patch global em `AgentSession.prototype.compact`; `claude-code-adapter.js:14-47` encaminha `AWS_*`/`GOOGLE_APPLICATION_CREDENTIALS`/`CLAUDE_CODE_OAUTH_TOKEN` com `--setting-sources user`. Ponto positivo: prompts sao redatados por padrao em artefatos (`PROMPT_REDACTED`, `subagent-runner.js:541`). | Medio |
| Telemetria | `0` beacons externos; apenas logs locais e OSC 7501 no terminal (`program-status.js:94`). | Nenhum |
| Prompt injection e regex-policy | `watchdog/guidance.js:17` carrega `WATCHDOG.md` do projeto primeiro (ate 8.000 chars); `intercom-bridge.js:92-106` le `instructionFile` arbitrario do disco; `chain-outputs.js:75-85` e `notify.js:215-240` injetam saidas de filhos sem delimitacao de dado nao confiavel; `scripted-workflow.js:72-356` tenta impor read-only com ~300 linhas de regexes literais sobre texto livre. Ponto positivo: `watchdog/warning-format.js:24-49` usa `<subagent_watchdog guidance="weigh, don't blindly obey">` com escape XML e `pruned-fork.js:19` marca transcript como dado nao confiavel. | Medio |

## 7. Comparacao Direta vs Nycode

| Dimensao | `pi-subagents` v0.90.0 | `nycode` (`SHA 34ac275fc`) | Vantagem |
|---|---|---|---|
| Isolamento de processo e host | Filhos foreground rodam in-process mutando `process.env` global (`child-session.js:137-163`) e fazendo monkey-patch em `AgentSession.prototype.compact` (`compaction-interruption.js`) e `sessionManager._rewriteFile()` (`slash-commands.js:472`) | Subprocessos isolados `nycode --mode json -p` em process group proprio (`packages/coding-agent/src/extensions/subagent/core/child.ts:189-216`, `core/run.ts:204-234`), sem mutar estado global nem APIs privadas do host | `nycode` (isolamento real e zero acoplamento a internos) |
| Complexidade e manutencao | `109.928` LOC em 394 arquivos primarios; monolitos de `8.123L` (`subagent-executor.js`), `4.958L` (`subagent-runner.js`), `3.833L` (`tui/render.js`), 19 slash commands, 3 inspectors, `herdr`/`rex`/`orca`/`gh gist` | `10.428` LOC em 49 arquivos modulares (`extensions/subagent/`), respeitando limite de 800 linhas/arquivo | `nycode` (10x mais enxuto e sustentavel) |
| Custo de tokens | `4.736` tokens nas tools + `7.132` nas habilidades + `24.936` em prompts/agentes (`36.804` bruto); mas compensa com declaration pinning (`declaration-pinning.js`) e cache parity para forks (`native-supervisor-channel.js:194-216`) | Roster enxuto no `before_agent_start` (`extensions/subagent/index.ts:458-473`), `--no-context-files` em `Explore`/`Plan` (`core/child.ts:213-214`), `--no-skills` sob routing (`routing/apply.ts:17,101-103`) | `nycode` no custo base; `pi-subagents` em cache parity/pinning |
| Controle de capacidades e verificacao | Teto monotonico composicional (`capability-ceiling.js:109-128`), separacao `attested` vs `verified` (`acceptance.js`), planejador puro `abort-recovery.js:68-100`, deadline checkpoint steer (`subagent-runner.js:3277-3299`) | `narrowList`/`narrowSkills` e teto do modelo do pai (`routing/capabilities.ts:26-80`), `respawn/index.ts:12-66` (so foreground), `maxTurns` sem timeout/checkpoint por wall-time (`core/run.ts:161-188`), sem camada `acceptance` separada de auto-declaracao | `pi-subagents` nessas 4 primitivas especificas |
| Coordenacao multi-agente | Canal supervisor em arquivos (`native-supervisor-channel.js`), workflows JS com Node `--permission` (falho em Bun), missoes e agendas `calendar` | Modo `team` com board, mensagens tipadas e task claims atomicos `O_EXCL` com deteccao de conflito de arquivos (`team/tasks.ts:69-163`), steering com acks (`fleet/inbox.ts:25-65`), roteamento deterministico sem LLM (`/subagents-setup`, `routing/route.ts:68-167`), sandbox QuickJS WASM em `codemode` (`codemode/execute.ts:584-605`) | `nycode` em coordenacao peer-to-peer, roteamento e sandbox |

## 8. Veredito

- **Acao**: `MELHORAR existente`
- **Classe**: `A`

### Justificativa

`pi-subagents` e impraticavel como base de codigo ou dependencia para o `nycode`: `110k` LOC primarias (monolitos de ate 8,1k linhas), acoplamento a propriedades privadas do runtime Pi, `~36,8k` tokens de superficie textual e riscos reais em `acceptance.js:1417` (`shell: true`), `lsp-diagnostics.js:63-68` (binario do repo), `shell-command.js:2-3` (PowerShell injection), `subagent-runner-bootstrap.js:171-172` (env de teste -> `import()`), `runner-http-dispatcher.js` (settings sem trust) e `gh gist` share.

Ao mesmo tempo, por ser o projeto mais maduro em producao do ecossistema Pi, `pi-subagents` contem cinco primitivas cirurgicas (100 a 250 LOC cada) que atacam lacunas reais e documentadas do `packages/coding-agent/src/extensions/subagent/` do `nycode` e devem ser implementadas clean-room:

1. **Timeout de wall-time + deadline checkpoint steer** (inspirado em `subagent-runner.js:3277-3299`): adicionar `timeout_ms` opcional na tool `subagent` e injetar um steer automatico `N` segundos antes do kill para que o subagente conclua a operacao em curso e devolva handoff util em vez de morrer abruptamente.
2. **Teto monotonico de capacidades composicional** (inspirado em `capability-ceiling.js:109-128`): formalizar a intersecao de `allowedTools`, `allowedAgents`, `denyExtensions` e teto de thinking entre sessao pai, arvore aninhada e extensoes de politica, cobrindo tambem contabilidade de custo de runs background em `nesting/index.ts`.
3. **Planejador puro de `abort-recovery`** (inspirado em `abort-recovery.js:68-100`): estender `respawn/index.ts` (hoje so foreground) com decisao pura de 1 tentativa de retomada para aborts vazios pos-compaction, com guarda explicita contra tool calls nao resolvidas, stops explicitos e budgets esgotados.
4. **Declaration pinning + cache parity para forks** (inspirado em `declaration-pinning.js` e `native-supervisor-channel.js:194-216`): manter schemas de tools estaveis durante a sessao e alinhados entre pai e subagentes forked para maximizar acertos de prompt cache.
5. **Prova de identidade de processo (`start-time` / `bootId`) e separacao `attested` vs `verified`**: endurecer o cleanup/stop de runs em `fleet/source.ts` contra reciclagem de PID fora do Linux e distinguir auto-relato de verificacao independente executada pelo harness (sempre sem `shell: true` e passando pelo gate de permissoes nativo).
