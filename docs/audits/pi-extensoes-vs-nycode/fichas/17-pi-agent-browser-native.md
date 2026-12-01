# Ficha 17 — pi-agent-browser-native (v0.9.47)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
| --- | --- |
| Pacote npm | `pi-agent-browser-native` (`0.9.47`) |
| Repositório | `fitchmultz/pi-agent-browser-native` ([GitHub](https://github.com/fitchmultz/pi-agent-browser-native)) |
| Autor | Mitch Fultz (`fitchmultz`) |
| Categoria | `browser` |
| Ranking / Score | `#17` (`60.41`; `51.704` downloads/mês; `262` stars) |
| Licença | `MIT` (`package/package.json:17`, `package/LICENSE:1-21`) |
| Tarball / SHA-256 | `pi-agent-browser-native-0.9.47.tgz` / `7549afa914899641f739157a5a1595288c65812c561be552daee4dfc05c54de1` |
| Commit upstream (`git_head`) | `3c5174dcd4a2a71f398bc2f1d8cf8a4075fdfda1` |
| Diretório auditado | `~/source/pi-ext-ref/17-pi-agent-browser-native/pkg/package/` |
| Baseline nycode | Worktree limpa no SHA `34ac275fc` |
| Dependências runtime | `cross-spawn` (`7.0.6`), `path-key` (`3.1.1`), `semver` (`7.8.6`), `stream-chain` (`4.2.6`), `stream-json` (`3.7.0`), `strip-json-comments` (`5.0.3`), `which` (`2.0.2`) (`package/package.json:150-158`) |
| Scripts de lifecycle npm | `prepare: "node ./scripts/prepare.mjs"` (`package/package.json:133`), `prepublishOnly` (`129`) |
| Requisitos externos | Node `^24.22.3 \|\| >=26.13.1` (`package.json:27`), Pi `>=1.7.0` (`scripts/doctor.mjs:55`), CLI externo `agent-browser >=0.45.0` no `PATH` (`scripts/agent-browser-target.mjs:2-4`) |

## 2. Inventario e Cobertura de Leitura

O tarball contém 51 arquivos regulares reconciliados (`76.801` LOC totais). O arquivo principal `package/dist/extensions/agent-browser/index.js` tem `44.965` LOC (`1.802.713` bytes), mas **não contém bibliotecas de `node_modules` embutidas**: `scripts/build.mjs:74-89` empacota com esbuild (`packages: "external"`, não minificado) **334 módulos TypeScript próprios** da extensão (zero marcadores `// node_modules/...`, 366 marcadores `// dist/...`).

| Grupo | Arquivos | LOC | Cobertura |
| --- | ---: | ---: | --- |
| Raiz (`package.json`, `LICENSE`, `README.md`, `platform-smoke.config.mjs`) | 4 | 371 | 100% via `read_file` |
| `package/dist/packaged/lib/**` (`runtime`, `browser-session-conversion`, `config-policy`, `parsing`, `playbook`, `results/snapshot`) | 6 | 9.809 | 100% via `read_file` |
| `package/dist/extensions/agent-browser/index.js` | 1 | 44.965 | Mapa integral de blocos + leitura direta de todas as seções de registro Pi, lifecycle, spawn, socket storage, config/credenciais, tools, web search, Electron e entrypoint (`L1-100`, `1145-1205`, `13285-14370`, `15668-15760`, `28050-28540`, `36343-38800`, `41095-41605`, `42318-42379`, `42550-42800`, `44645-44965`) + varredura exaustiva de APIs/spawn/rede |
| `package/scripts/**` (`prepare`, `build`, `doctor`, `config`, `capability-*`, `convert-browser-session`, `platform-smoke/*`) | 26 | 4.864 | 100% dos scripts principais + inspeção/varredura de `platform-smoke/*` |
| `package/docs/**` + `CHANGELOG.md` | 14 | 16.792 | 100% de `ELECTRON`, `SESSION_STORAGE`, `PERFORMANCE`, `REQUIREMENTS` + leitura extensa de `ARCHITECTURE` e `TOOL_CONTRACT` |

## 3. Funcao e Arquitetura

`pi-agent-browser-native` expõe o CLI externo `agent-browser` (da Vercel Labs, baseado em daemon persistente + Playwright/Chromium/Firefox BiDi/Lightpanda) como família de ferramentas nativas do Pi, compensando o caráter stateful do CLI com uma camada densa de orquestração (~45k LOC):

1. **Execução de subprocesso e sockets privados (`package/dist/extensions/agent-browser/index.js:13287-14366`)**:
   - Invoca `agent-browser` diretamente via `child_process.spawn` (sem `shell: true` em POSIX) ou `cross-spawn` no Windows (com bypass do shim `.cmd` oficial em `resolveWindowsStockLauncher`, `index.js:13848-13929`).
   - Injeta `--json` por padrão (`buildExecutionPlan`, `dist/packaged/lib/runtime.js:3156-3196`), aplica janela de graça de 100 ms entre `exit` e `close` para pipes herdados pelo daemon (`index.js:13354-13402`) e timeout padrão de 35s (`index.js:14362`).
   - Valida diretório privado de sockets Unix (`/tmp/piab-<uid>`) de modo fail-closed (ancestralidade confiável, UID do usuário, permissão `0700`, ausência de symlinks e limite de 103 bytes, `index.js:13931-14162`).
2. **Sessões, locks cross-process e journal JSONL (`dist/packaged/lib/runtime.js:1687-3021`, `browser-session-conversion.js:1-3045`)**:
   - Deriva sessão raiz determinística `pi-root-<sha256(rootSessionId)[0:24]>` compartilhável entre sessão pai e subagentes, criando sessões gerenciadas (`sessionMode: "fresh"`) quando flags launch-scoped mudam (`--headed`, `--profile`, `--allowed-domains`, `--cdp`, `--engine`, `runtime.js:1230-1387`).
   - Coordena acesso concorrente entre processos por claims em disco + socket Unix de liveness (`index.js:16684-16691`) com identidade anti-reuso de PID (`/proc/<pid>/stat` + `boot_id` no Linux, `ps -p <pid> -o lstart=` em UTC no POSIX, `dist/packaged/lib/results/snapshot.js:100-281`).
   - Persiste transições em `agent-browser-transition` via `pi.appendEntry` (`index.js:4291`) com fallback streaming (`stream-json` + `stream-chain`) para journals acima de 1 MiB.
3. **Proteção de refs `@eN`, compactação de snapshots e redação (`dist/packaged/lib/results/snapshot.js:750-2874`, `runtime.js:1791-2198`)**:
   - Bloqueia uso de `@eN` obsoletos antes do spawn após navegação, mutação, troca de aba ou reinício do daemon.
   - Compacta snapshots acima de `6.000` chars / `80` linhas / `60` refs (`snapshot.js:2832-2834`), preservando regiões semânticas (`main`/`article`/`dialog`) e controles prioritários (`snapshot.js:1167-1244`), e salva o payload completo **já redatado** em arquivo spill privado (orçamento 32 MiB/sessão, `snapshot.js:595`).
   - Redige tokens, headers (`Bearer`/`Basic`/`Cookie`), query params e argumentos sensíveis (`--headers`, `--cdp-headers`, `--password`, `--proxy`, `cookies set`, `storage set`).
4. **Electron, busca web opcional e configuração em camadas (`dist/packaged/lib/config-policy.js:1-586`)**:
   - Gerencia descoberta, launch isolado com `--user-data-dir` temporário + `--remote-debugging-port=0`, probe CDP local (`127.0.0.1`) e cleanup de apps Electron (`index.js:27972-28150`).
   - Config em 3 camadas (`~/.pi/config/pi-agent-browser-native/config.json`, `.pi/config/...` apenas quando `ctx.isProjectTrusted()` e sem `--no-approve` em `index.js:38659-38661`, e `PI_AGENT_BROWSER_CONFIG`), mais ferramenta opcional `agent_browser_web_search` (Exa/Brave).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

Manifesto em `package/package.json:76-80`: `extensions: ["./dist/extensions/agent-browser/index.js"]`.

### Tools registradas (7 no total; `namespace: "browser"`)

| Tool | Local (`index.js`) | `exposure` | Descrição (chars / est. o200k) |
| --- | --- | --- | --- |
| `agent_browser` | `L41374-41384` | Sempre ativa | 181 chars (~46 tok) + `BROWSER_GUIDANCE` (7 regras, ~557 tok) |
| `agent_browser_web_search` | `L38597-38628, L38693-38703` | Condicional (credencial Exa/Brave) | 162 chars (~41 tok) + `WEB_SEARCH_GUIDANCE` (~58 tok) |
| `agent_browser_action` | `L41387-41397` | `"deferred"` | 95 chars (~24 tok) |
| `agent_browser_qa` | `L41400-41410` | `"deferred"` | 88 chars (~22 tok) |
| `agent_browser_electron` | `L41413-41423` | `"deferred"` | 74 chars (~19 tok) |
| `agent_browser_source` | `L41426-41436` | `"deferred"` | 82 chars (~21 tok) |
| `agent_browser_network_source` | `L41437-41447` | `"deferred"` | 69 chars (~18 tok) |

### Hooks, comandos e demais superfícies

- **Hooks `pi.on(...)` (8 registros em 5 eventos)**: `message_end` (`index.js:38734`), `before_agent_start` #1 (`38739`, popula `sections.agent_browser`), `session_start` #1 (`41170`), `session_tree` #1 (`41171`), `session_shutdown` (`41172`), `session_start` #2 (`41478`, auto-ativa `tool_search`), `session_tree` #2 (`41479`) e `before_agent_start` #2 (`41480`).
- **Comandos (`registerCommand`)**: `0`. **Flags (`registerFlag`)**: `0`. **Shortcuts**: `0`. **Widgets/Status**: `0`.
- **Renderizadores de tool**: `renderCall` / `renderResult` memoizado em `index.js:37733-37780, 44917-44927`.
- **Entradas de sessão**: `agent-browser-transition` (`index.js:4291`) e `RECORDING_RESERVATION_ENTRY_TYPE` (`39189`).

### Custo de tokens (`o200k_base`)

O extrator estático registra `o200k_skill_tokens: 0`, `o200k_prompt_tokens: 0` e `o200k_tool_desc_tokens_est: 0` (por não detectar o registro dentro do bundle compilado). Pela medição direta das strings no bundle `index.js`, o custo real no turno inicial é **~600-650 tokens** (`agent_browser` + `BROWSER_GUIDANCE` + schema), mantendo as 5 tools especializadas fora do prompt inicial via `exposure: "deferred"` + `tool_search`.

## 5. Trechos-Chave Comentados

### 5.1 Entrypoint conservador sem carregar config de projeto antes do trust (`package/dist/extensions/agent-browser/index.js:44956-44962`)

```js
function agentBrowserExtension(pi, { beforeExecute } = {}) {
  const runtime = new BrowserRuntime(pi, beforeExecute);
  runtime.prompt.register();
  registerBrowserLifecycle(runtime);
  registerBrowserTools(runtime);
  runtime.prompt.registerWebSearch(loadAgentBrowserConfigSync({ cwd: process.cwd(), includeProjectConfig: false }));
}
```

Evita carregar `.pi/config/pi-agent-browser-native/config.json` antes de `session_start` confirmar `ctx.isProjectTrusted()`.

### 5.2 Validação fail-closed do diretório de socket Unix (`package/dist/extensions/agent-browser/index.js:14029-14050`)

```js
async function validatePosixDirectory(socketDir, uid) {
  const metadata = await lstat(socketDir);
  if (!metadata.isDirectory()) {
    return "the path is not a directory";
  }
  if (metadata.isSymbolicLink()) {
    return "the directory is a symlink";
  }
  if (metadata.uid !== uid) {
    return `the directory is owned by uid ${metadata.uid}, not uid ${uid}`;
  }
  if ((metadata.mode & 511) !== 448) {
    return `the directory mode is ${(metadata.mode & 511).toString(8)}, not 700`;
  }
  if (!await new SocketStorageInspection(uid).ancestry(socketDir)) {
    return "an ancestor became untrusted during validation";
  }
  if (!await new SocketStorageInspection(uid).entries(socketDir)) {
    return "the directory contains a foreign-owned, symlink, special, or excessively deep entry";
  }
  return void 0;
}
```

Bloqueia symlink attacks e sequestro de socket em `/tmp` validando ancestralidade e conteúdo recursivo antes de iniciar o daemon.

### 5.3 Spawn de `agent-browser` sem shell intermediário (`package/dist/extensions/agent-browser/index.js:13422-13427`)

```js
const spawnBrowser = processPlatform === "win32" && (options.stockLauncher === void 0 || options.stockLauncher.length === 0) ? crossSpawn : spawn;
this.child = spawnBrowser(options.stockLauncher ?? "agent-browser", options.args, {
  cwd: options.cwd,
  env: options.env,
  stdio: ["pipe", "pipe", "pipe"]
});
```

Passa `args` como array direto sem `shell: true` em POSIX e bypassa o shim `.cmd` no Windows quando reconhece o layout oficial do npm.

### 5.4 Execução via shell para credenciais `!command` (`package/dist/extensions/agent-browser/index.js:37151-37169`)

```js
async function resolveCommandCredential(rawValue, signal) {
  const command = rawValue.slice(1).trim();
  if (command.length === 0) {
    return void 0;
  }
  try {
    const result = await exec(command, {
      signal,
      timeout: SECRET_COMMAND_TIMEOUT_MS,
      maxBuffer: 1024 * 1024
    });
    const value = result.stdout.trim();
    return value.length > 0 ? value : void 0;
  } catch (error) { ... }
}
```

Único `child_process.exec` via shell no runtime; restrito a chaves configuradas com prefixo `!` em `config.json`.

### 5.5 Script `prepare.mjs` para instalação via git (`package/scripts/prepare.mjs:106-125`)

```js
async function main() {
  const installedTemporaryDevDependencies = !canResolveBuildDependencies();
  if (installedTemporaryDevDependencies) {
    await runNpm(INSTALL_DEV_DEPENDENCIES_ARGS);
  }
  let buildFailed = false;
  try {
    await execFile(process.execPath, [join(process.cwd(), "scripts", "build.mjs")], {
      cwd: process.cwd(),
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (error) {
    buildFailed = true;
    throw error;
  } finally {
    if (installedTemporaryDevDependencies) {
      await pruneAfterBuild(buildFailed);
    }
  }
}
```

Instala `devDependencies` com `--ignore-scripts`, compila via `scripts/build.mjs` e faz `npm prune --omit=dev --ignore-scripts` no `finally`.

## 6. Vetting de Seguranca (presente-de-grego)

- **Triagem automatizada (`2026-11-29-vetting-grego.json`)**: `0` `critical`, `1` `high` (`npm-lifecycle-script`: `prepare: "node ./scripts/prepare.mjs"` em `package/package.json:133`), `1` `medium` (`pi-package-manifest`), `1` `low` (`file-too-large` em `package/dist/extensions/agent-browser/index.js`, 1,8 MB).
- **Análise do item HIGH (`package/scripts/prepare.mjs:1-130`)**: não é malicioso nem exfiltra dados. Não executa em `npm install` vindo do registry npm; executa apenas em instalações via git/diretório local, onde baixa `devDependencies` com `--ignore-scripts`, recompila `dist/` e aplica `npm prune`. Ponto de atenção operacional: em install-from-git gera tráfego de rede adicional e muta `node_modules`.
- **Análise do item LOW (`file-too-large`)**: os `1.802.713` bytes de `index.js` são 334 módulos próprios compilados sem minificação (`packages: "external"`, zero `node_modules` escondidos), decisão documentada em `docs/PERFORMANCE.md:245` para manter stack traces legíveis com startup ~58 ms.
- **Verificação dos `telem_hits` e `external_hosts`**:
  - `telem_hits` em `browser-session-conversion.js:1274,1490` e `snapshot.js:1250-1411`: **100% falsos positivos** (`sentry_key` em regex de **redação** de segredos; `segment` na segmentação de árvore de acessibilidade).
  - `external_hosts` (`app.example.com`, `agent-browser.dev`, `github.com`): apenas exemplos e mensagens de erro/ajuda. As únicas chamadas `fetch()` no código são `http://127.0.0.1:<port>/json/{version,list}` (CDP local do Electron, `index.js:15705`) e `https://api.exa.ai/search` / `https://api.search.brave.com/res/v1/web/search` (`index.js:38289, 38312-38313`, somente se `agent_browser_web_search` for configurado).
- **Riscos inerentes ao domínio**:
  1. **`!command` via `exec` (`index.js:37157`)**: se o usuário aprovar um repositório malicioso como trusted, um `.pi/config/pi-agent-browser-native/config.json` pode definir comando shell na chave de busca.
  2. **Sem sandbox própria de rede/URL**: não restringe `file://`, `localhost`/`169.254.169.254` ou `--profile` por padrão (delega para flags upstream `--allowed-domains`/`--action-policy` do `agent-browser`).
  3. **`agent_browser_electron` (`index.js:28100`)**: lança executáveis que passem na checagem estrutural de app Electron (gate de corretude, não fronteira de segurança, como adverte `docs/ELECTRON.md:136,279`).

Classificação de segurança: **limpo / transparente** (excelente higiene de sockets e redação; riscos são os inerentes a automação de navegador sem proxy de rede próprio).

## 7. Comparacao Direta vs nycode

O nycode adota uma arquitetura mais limpa e desacoplada para automação de navegador e desktop via **MCP diferido**:

| Dimensão | `pi-agent-browser-native` (`v0.9.47`) | nycode (`34ac275fc` + `~/.nycode/agent/mcp.json`) |
| --- | --- | --- |
| Integração de browser | Wrapper de 44.965 LOC sobre CLI externo `agent-browser >=0.45.0` (spawn de 3-5 subprocessos por ação qualificada, `docs/PERFORMANCE.md:48-59`) | Servidor MCP `playwright` em `http://127.0.0.1:6041/mcp` (`exposure: "deferred"`, `timeout: 60`) e `computer-use-linux` (`exposure: "deferred"`) em `~/.nycode/agent/mcp.json`, via `packages/coding-agent/src/extensions/mcp/index.ts:1-150` |
| Custo inicial de tokens | ~600-650 tokens fixos (`agent_browser` + `BROWSER_GUIDANCE`); 5 tools sob `deferred` | **0 tokens** de schema de browser no prompt inicial (`exposure: "deferred"` só declara tools após `tool_search`, `mcp/index.ts:13-14, 118-122`) |
| Governança / permissões | Extensão Pi in-process; exige flags manuais no CLI | Todas as chamadas MCP passam pelo pipeline de `tool_call`/`tool_result` e extensões de permissão do nycode (`mcp/index.ts:20-21`) |
| Truncamento e spill de resultados | Compactação semântica de snapshot ARIA + spill privado **já redatado** (32 MiB/sessão) | `packages/coding-agent/src/extensions/mcp/tools.ts:4-10, 85-107` corta texto >20 KB (mantendo início e fim) e grava saída completa em arquivo temporário (`saveToTempFile`, `mcp/tools.ts:62-64`), porém **sem redação de tokens/cookies** antes de gravar |
| Segurança de diretórios em `/tmp` | `validatePosixDirectory` (`index.js:14029-14050`) verifica ancestralidade + entradas + `0700` + UID | `packages/coding-agent/src/extensions/image-open/index.ts:45-57` já valida `lstatSync` + UID + `0700` + `wx` em `/tmp`, mas sem checagem de ancestralidade |
| Busca web embutida | `agent_browser_web_search` (Exa/Brave) | Já coberto no nycode por `web-search` e MCPs diferidos (`keenable`, `exa`, `brave-search`, `firecrawl`, `octen`, `parallel`, `perplexity`) em `~/.nycode/agent/mcp.json` |
| Apps desktop Electron | Suporte dedicado (`discover -> launch -> CDP -> cleanup`) | Coberto parcialmente por `computer-use-linux` MCP (GUI OS), sem lifecycle CDP dedicado para Electron |

## 8. Veredito

- **Ação**: `ADOTAR ideia (clean-room)`
- **Classe**: `C`

**Justificativa**: o nycode já cobre automação web e busca de forma mais leve, com custo inicial zero de contexto e permissões unificadas via MCP diferido (`playwright` e `computer-use-linux` em `~/.nycode/agent/mcp.json` sobre `packages/coding-agent/src/extensions/mcp/`), dispensando 45k LOC de cola em torno do CLI externo `agent-browser`. Mesmo assim, o pacote traz duas ideias de engenharia defensiva maduras que valem adoção pontual clean-room: (1) redação de headers/tokens/cookies sensíveis antes de gravar saídas truncadas em arquivos temporários de spill (`packages/coding-agent/src/extensions/mcp/tools.ts:62-107`) e (2) validação fail-closed de ancestralidade de diretórios temporários/sockets em `/tmp` (`validatePosixDirectory`).
