# Ficha 02 — pi-mcp-adapter (v7.0.1)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Pacote npm | `pi-mcp-adapter` |
| Versao auditada | `7.0.1` (`package/package.json:3`) |
| Tarball SHA-256 | `2a8cfcb44b9013df2ff0419e51919f1aa03a3bbfdc3e20b37471d15ed5215a3a` |
| Repositorio | <https://github.com/nicobailon/pi-mcp-adapter> (`package/package.json:61-64`) |
| Commit git (HEAD na coleta) | `0beff98460567cd228ae08d99db5f169a1ad3034` |
| Categoria | `mcp` |
| Rank / Score | `#2` / `81,26` |
| Downloads (1m / 3m ant. mensal) | `2.275.005` / `0` (pacote com crescimento recente na janela coletada) |
| Stars / Forks / Commits 90d | `1.670` / `398` / `311` |
| Licenca verificada | `MIT` (`package/LICENSE:1-21`, `Copyright (c) 2026 Nico Bailon`; `package/package.json:39`) |
| Dependencias runtime | `@modelcontextprotocol/client` (`2.3.1`), `@modelcontextprotocol/core` (`2.3.1`), `@modelcontextprotocol/ext-tasks` (`^0.2.2`), `@napi-rs/keyring` (`^2.1.0`), `ajv` (`^8.17.1`), `ajv-formats` (`^3.0.1`), `cross-spawn` (`^7.0.6`), `open` (`^10.2.0`), `recheck` (`4.6.0-beta.3`), `smol-toml` (`^1.9.0`), `strip-json-comments` (`^5.0.3`), `undici` (`^6.28.1`), `zod` (`^3.25.0 \|\| ^4.0.0`) (`package/package.json:192-206`) |
| Manifesto Pi | `extensions: ["./index.ts"]` (`package/package.json:76-81`); binario `pi-mcp-adapter` -> `cli.js` (`package/package.json:44-46`) |

## 2. Inventario e Cobertura de Leitura

Reconciliacao com `tar -tzf ~/source/pi-ext-ref/02-pi-mcp-adapter/pi-mcp-adapter-7.0.1.tgz`:

- Total de arquivos regulares no tarball: `269`.
- Arquivos lidos 100% linha a linha: `113` (`99` arquivos `.ts` na raiz = `39.422` LOC; `2` scripts JS/CJS `cli.js` e `mcp-keyring-helper.cjs` = `777` LOC; `3` raiz `package.json`, `LICENSE`, `README.md` = `455` LOC; `9` documentos em `docs/*.md` = `1.994` LOC).
- Inspecionado estruturalmente: `1` bundle minificado (`app-bridge.bundle.js`, `295.508` bytes, `68` linhas — bundle de `@modelcontextprotocol/ext-apps` + `zod`).
- Arquivos excluidos da leitura integral: `155` (`153` arquivos em `dist/` — `51` `.js`, `51` `.d.ts`, `51` `.js.map` compilados de `.ts` via `build:public`; `1` `CHANGELOG.md` de `1.427` LOC; `1` binario `banner.png`). Reconciliacao: `113 + 1 + 153 + 1 + 1 = 269`.

| Subsistema | Qtd `.ts` | LOC | Modulos principais (LOC) |
|---|---:|---:|---|
| Superficie de tools, proxy, scripts, busca e extracao | 26 | 8.738 | `proxy-modes.ts` (2.049), `host-managed.ts` (570), `mcp-output-guard.ts` (517), `direct-tools.ts` (475), `prompts.ts` (461), `tool-metadata.ts` (401), `extraction.ts` (389), `mcp-references.ts` (375), `namespace-tools.ts` (373), `output-shape.ts` (349), `script-tool-save.ts` (339), `semantic-search.ts` (335), `search-ranking.ts` (320), `tool-approval.ts` (282), `direct-tool-surface.ts` (281) |
| Core, entrypoint e lifecycle | 16 | 7.931 | `index.ts` (3.117), `types.ts` (1.268), `init.ts` (1.044), `utils.ts` (563), `runtime-protocol.ts` (501), `lifecycle.ts` (457), `errors.ts` (364) |
| Transporte MCP, conexao e protocolo | 14 | 5.569 | `server-manager.ts` (2.278), `mcp-tasks.ts` (548), `npx-resolver.ts` (543), `elicitation-handler.ts` (466), `task-jobs.ts` (406), `mcp-trace.ts` (314), `sampling-handler.ts` (267), `mcp-probe.ts` (201), `session-recovery.ts` (159), `unix-socket-transport.ts` (85) |
| Auth, OAuth 2.1, keyring e segredos | 11 | 5.072 | `mcp-auth.ts` (1.289), `mcp-auth-flow.ts` (1.282), `mcp-oauth-provider.ts` (822), `mcp-callback-server.ts` (534), `request-headers-command.ts` (333), `mcp-bearer-store.ts` (250), `bearer-command-resolver.ts` (197), `secure-keyring.ts` (170), `mcp-auth-fetch.ts` (113) |
| Config, imports, plugins, trust e cache | 11 | 4.595 | `config.ts` (2.342), `metadata-cache.ts` (570), `agent-plugin-loader.ts` (416), `claude-plugin-loader.ts` (365), `project-server-trust.ts` (357), `package-mcp-loader.ts` (174), `pi-signin-import.ts` (147) |
| TUI, comandos e renderizacao | 7 | 3.949 | `mcp-panel.ts` (1.151), `mcp-setup-panel.ts` (1.044), `commands.ts` (992), `tool-result-renderer.ts` (469), `mcp-status.ts` (113) |
| MCP Apps / UI webview / sandbox | 10 | 2.873 | `ui-server.ts` (995), `ui-session.ts` (624), `host-html-template.ts` (515), `ui-resource-handler.ts` (266), `sandbox-proxy-template.ts` (144), `consent-manager.ts` (95), `glimpse-ui.ts` (80) |
| Integracao Executor | 4 | 695 | `executor-accounts.ts` (234), `executor-catalog.ts` (191), `executor-pauses.ts` (189), `executor-app-tools.ts` (81) |
| **Total `.ts` primarios** | **99** | **39.422** | *(+ `cli.js` 688, `mcp-keyring-helper.cjs` 89, raiz/docs 2.449)* |

## 3. Funcao e Arquitetura

`pi-mcp-adapter` e o adaptador MCP mais popular do ecossistema Pi (`#2` no ranking geral, `2,27M` downloads/mes), construido sobre o SDK MCP v2 (`@modelcontextprotocol/client` 2.3.1) com ambicao de cobrir todo o espectro da especificacao e de integracoes de terceiros.

### 3.1 Cinco Superficies de Tools, Metadata Cache e Output Shapes

- Combina simultaneamente: (1) gateway proxy unico `mcp` (`package/index.ts:2727`, `proxy-modes.ts`), (2) `directTools` estaticas (`direct-tools.ts`), (3) `directTools: "search"` (tools registradas mas mantidas inativas ate `mcp({ search })` ou `mcp({ tool })` promove-las via `pi.setActiveTools`, `index.ts:843-876,1808`), (4) `exposure: "deferred"` para Pi >= 0.99 (`deferred-tool-surface.ts`, conectando sob demanda em `tool_call`, `index.ts:2009`), (5) proxies por namespace `mcp__<server>` (`namespace-tools.ts:260`) e `scriptTools` (`mcp__script__<name>`, executados via sandbox QuickJS do `createCodemodeExtension` do Pi, `codemode-bridge.ts`).
- `metadata-cache.ts` persiste em `~/.pi/agent/mcp-cache.json` o catalogo de tools, resources, prompts, `instructions` e `outputShapes` observados (apenas tipos/chaves, nunca valores, `output-shape.ts`), indexado por `configHash` SHA-256 sem segredos — permitindo startup zero-spawn e `describe` enriquecido mesmo sem `outputSchema`.
- Quatro ciclos de vida (`lazy` padrao, `eager`, `keep-alive`, `lazy-keep-alive`), transportes `stdio` (com `npx-resolver.ts` para pular o processo pai `npm`/`npx`), `streamable-http` (com fallback SSE e `session-recovery.ts` single-flight) e Unix socket JSONL (`unix-socket-transport.ts`).

### 3.2 Configuracao, Project Trust, Auth e Segredos

- Importa configs de 7 ferramentas externas (`cursor`, `claude-code`, `claude-desktop`, `codex` TOML via `smol-toml`, `opencode`, `windsurf`, `vscode`), alem de plugins (`claude-plugin-loader.ts`, `agent-plugin-loader.ts`, `package-mcp-loader.ts`), configs ancestrais e `.mcp.json`/`.pi/mcp.json`.
- **Strip de credenciais em override de URL (`package/config.ts:1070-1134`)**: sobrescrever `url` em camada de maior precedencia descarta `headers`, `bearerToken`, `auth`, `oauth` e `requestHeadersCommand` da camada inferior.
- **Project Server Trust (`package/project-server-trust.ts`)**: gate interativo fail-closed com "Don't allow" pre-selecionado, hash canonico da definicao do servidor/script e aprovacao escopada por git worktree em `~/.pi/agent/mcp-project-approvals.json` (`0600`).
- **OAuth 2.1 + Keyring / Encrypted File**: suporta `authorization_code` + PKCE, `client_credentials`, RFC 9728/8414, DCR e CIMD (`clientMetadataUrl`). Persiste credenciais via `@napi-rs/keyring` (fail-closed, com recovery Linux via `keyctl session - node mcp-keyring-helper.cjs` para `KeyRevoked`) ou `encrypted-file` opt-in (AES-256-GCM com IV 12B, AAD e chave `PI_MCP_ADAPTER_OAUTH_FILE_KEY`, `mcp-auth.ts:378-466`).
- Suporta `!comando` em `bearerToken`, `headers`, `env` e `oauth.clientSecret` (`bearer-command-resolver.ts`, `utils.ts:233-265`) e `requestHeadersCommand` por requisicao HTTP (`request-headers-command.ts`).

### 3.3 Extensoes de Protocolo: Tasks, Sampling, Elicitation, MCP Apps e Busca

- **MCP Tasks** (`mcp-tasks.ts`, `task-jobs.ts`, `task-entries.ts`): chamadas longas via `@modelcontextprotocol/ext-tasks` sobrevivem a reconexao e reinicio de sessao via `pi.appendEntry("mcp-task-v1", ...)`.
- **Sampling & Elicitation**: `sampling/createMessage` com confirmacao interativa (`sampling-handler.ts:173`) e `elicitation/create` modos `form` (Ajv + TUI) e `url` (`http:`/`https:` + consentimento, `elicitation-handler.ts:437,452`).
- **MCP Apps (`ui-server.ts`, `ui-session.ts`, `host-html-template.ts`, `sandbox-proxy-template.ts`, `app-bridge.bundle.js`)**: sobe dois servidores HTTP em `127.0.0.1` (host + proxy sandbox) para renderizar recursos `ui://` em navegador, Glimpse ou Orca, enviando eventos da UI de volta ao agente com `triggerTurn: true` (`ui-session.ts:358-409`).
- **Busca e Output Guard**: busca lexica (`search-ranking.ts`), regex protegida contra ReDoS com `recheck` fail-closed (`proxy-modes.ts:1098-1121`), busca semantica via `ctx.modelRegistry.classify` (`semantic-search.ts`), extracao opt-in via Cloudflare Clairic (`extraction.ts`), e `mcp-output-guard.ts` com cap de `50 KiB` / `2.000` linhas + spill em `/tmp/pi-mcp-output-*/` (`0600`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### 4.1 Event Hooks (`pi.on`)

| Evento | Arquivo:Linha | Papel |
|---|---|---|
| `mcp_servers_change` | `package/index.ts:1413` | Reconcilia servidores registrados programaticamente (se host suportar) |
| `resources_discover` | `package/index.ts:1671` | Expoe diretorios de habilidades de `claudePlugins` |
| `session_start` | `package/index.ts:1679` | Inicializa runtime, restaura aprovacoes/tasks, grava `-builtin:mcp` em `settings.json` (`pi-builtin-mcp.ts:14-27`), mostra status |
| `before_agent_start` | `package/index.ts:1808` | Mantem tools `search`-lazy inativas (`holdLazyToolsInactive`); nao altera `systemPrompt` |
| `session_tree` | `package/index.ts:1810` | Restaura `approvedToolCalls` e `consentManager` da branch |
| `input` | `package/index.ts:1826` | Chama `lifecycle.ensureConverged()` |
| `session_shutdown` | `package/index.ts:1849` | Handoff de tasks, fecha servidores MCP, UI servers, OAuth e limpa `/tmp/pi-mcp-resource-*` |
| `tool_result` | `package/index.ts:1881` | Marca `isError: true` quando `toolErrorOverride(event.details)` sinaliza falha |
| `agent_end` / `tool_execution_end` / `tool_call` | `package/index.ts:2004-2009` | Condicionais a `deferredRegistryLive`: rastreiam chamadas aninhadas e conectam servidores sob demanda |

### 4.2 Tools, Comandos, Shortcuts, UI e Persistencia

- **Tools (`pi.registerTool`)**:
  - Gateway `mcp` (`package/index.ts:2727`, descricao byte-estavel em `package/direct-tool-surface.ts:233-281`, `promptSnippet` em `index.ts:2731`).
  - Direct / search-lazy / deferred / script tools (`package/index.ts:613`, hide fallback `index.ts:807`), namespace proxies `mcp__<server>` (`package/namespace-tools.ts:260`), host-managed (`package/host-managed.ts:558`).
- **Comandos (`pi.registerCommand`)**: `/mcp-adapter` (`index.ts:2020,2271`), `/mcp` (`index.ts:2273`, sobrescrevendo built-in), `/mcp-auth` (`index.ts:2285`) e prompts MCP dinamicos `/mcp__<server>__<prompt>` (`index.ts:1172`, `prompts.ts:300`).
- **Shortcut (`pi.registerShortcut`)**: `index.ts:2278` (opt-in via `"mcp.panel.open"` em `keybindings.json`).
- **CLI Flags (`pi.registerFlag`)**: `--mcp-config` (`index.ts:1421`), `--mcp-project-servers` (`index.ts:1425`).
- **`ctx.ui.*`**: `custom` (paineis TUI em `commands.ts:745,877,971`), `select`, `confirm`, `input`, `editor`, `setStatus("mcp" | "mcp-auth")`, `notify`.
- **`pi.appendEntry`**: `"mcp-approval-v1"` (`session-approvals.ts:7,127`), `"mcp-task-v1"` (`task-entries.ts:5`).
- **`pi.sendMessage` / `pi.sendUserMessage`**: `"mcp-oauth-status"`, `"mcp-task-result"`, `"mcp-ui-prompt"`/`"mcp-ui-intent"`/`"mcp-ui-context"` (`triggerTurn: true`, `ui-session.ts:358-401`), expansao de prompts MCP (`prompts.ts:430`).
- **Mutacao de configuracao global**: `pi-builtin-mcp.ts:14-27` adiciona `"-builtin:mcp"` em `~/.pi/agent/settings.json` uma vez por versao.

### 4.3 Custo de Tokens (`o200k_base`)

| Componente | Custo `o200k_base` | Observacao |
|---|---:|---|
| Habilidades empacotadas | `0` | Nenhuma habilidade propria no manifesto |
| Templates de prompt / instrucoes de onboarding e uso | `2.761` | Auxiliares internos e mensagens de prompt/setup (`prompts.ts` + templates) |
| Descricao estatica da tool proxy `mcp` (estimado) | `457` | Byte-estavel com lista de nomes de servidores (`direct-tool-surface.ts:233-281`); sem contagens dinamicas ou `instructions` longas |
| Tools diretas / namespace / deferred | Variavel (`0` em modo proxy puro) | Cresce linearmente se `directTools: true` ou muitos `namespaceProxyTools` estiverem ativos |

## 5. Trechos-Chave Comentados

### 5.1 Acerto: Descricao Byte-Estavel do Gateway Proxy (`package/direct-tool-surface.ts:233-258`)

```ts
export function buildProxyDescription(config: McpConfig): string {
  let desc = "MCP gateway — URL installation, server status, tool search/describe, auth, and single MCP tool calls...";
  const serverNames = Object.keys(config.mcpServers)
    .filter((serverName) => !isServerDisabled(config.mcpServers[serverName]));
  if (serverNames.length > 0) {
    desc += `\nServers: ${serverNames.join(", ")}\n`;
  }
```

Manter a descricao da tool `mcp` estritamente deterministica (excluindo contagens vivas de tools conectadas e `instructions` longas) evita quebrar o prompt cache do modelo quando servidores sobem ou reconectam em background.

### 5.2 Risco: Execucao de Shell via `!command` (`package/bearer-command-resolver.ts:29-32`)

```ts
const bash = getWindowsCommandBash();
const child = bash === undefined
  ? spawn(command.slice(1), { ...options, shell: true })
  : spawn(bash, ["-c", command.slice(1)], { ...options, shell: false });
```

Comandos `!cmd` em `bearerToken`, `headers`, `env` e `oauth.clientSecret` rodam via shell (`shell: true` / `bash -c`). Embora protegidos por `project-server-trust.ts` para configs de projeto, qualquer config importada de clientes terceiros (Cursor, Claude, VSCode) ou aprovada no projeto ganha execucao arbitraria de shell.

### 5.3 Falha: Validacao Incompleta de Esquema em `/proxy/ui/open-link` (`package/ui-server.ts:625-639`)

```ts
if (url.pathname === "/proxy/ui/open-link") {
  const openParams = params as { url?: string };
  if (!openParams?.url || typeof openParams.url !== "string") {
    sendJson(res, 400, { ok: false, error: "Invalid open-link params" });
    return;
  }
  let result: UiOpenLinkResult = {};
  try {
    new URL(openParams.url);
  } catch {
    result = { isError: true };
  }
  sendJson(res, 200, { ok: true, result });
  return;
}
```

Diferente de `elicitation-handler.ts` (que valida `http:`/`https:`), `/proxy/ui/open-link` aceita qualquer URL sintaticamente valida (`javascript:`, `file:`, `vscode:`, `ssh:`) e encaminha ao `window.open(...)` em `host-html-template.ts:309`. Somado a `sandbox-proxy-template.ts:8,39` (iframe `#mcp-app` com `allow-same-origin allow-scripts` na mesma origem que `/sandbox`), o isolamento do subsistema MCP Apps possui brechas reais.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner `grego.py`: `1` achado `high` (`npm-lifecycle-script` — `prepack: npm run build:public` em `package/package.json:1`) e `2` `medium` (`pi-extension-code` em `package/index.ts:1` e `pi-package-manifest` em `package/package.json:1`).

| Vetor | Verificacao no Codigo | Risco Residual |
|---|---|---|
| Lifecycle script (`prepack`) | `package/package.json:49` declara `"prepack": "npm run build:public"` (`tsc -p tsconfig.public.json`). Nao executa em `npm install pi-mcp-adapter` a partir do registry (so em `npm pack`/`publish` ou instalacao via git); `tsconfig.public.json` nem esta no tarball. | Baixo (falso alarme pratico em install via registry; sem execucao maliciosa) |
| Spawns / subprocessos | `bearer-command-resolver.ts:31-32` e `utils.ts:247-248` (`!cmd` com `shell: true`/`bash -c`); `request-headers-command.ts:22,198` (executa binario por request HTTP, inclusive em OAuth cross-origin, e faz polling a cada 50ms com `ps axeww` lendo env de todos os processos do usuario); `npx-resolver.ts:255` roda `npm exec --yes` (pode acionar lifecycle scripts do servidor MCP); `glimpse-ui.ts:38,58` faz `npm root -g` + `import(modulePath)` dinamico; `mcp-auth.ts:567-581` permite sobrescrever binarios do recovery `keyctl` por env vars de teste em codigo de producao. | Medio-Alto: superficie extensa de spawns, `ps axeww`, `npm exec --yes` e hooks de teste em producao |
| Rede e hosts externos | Presets (`mcp.deepwiki.com`, `mcp.context7.com`, `search.parallel.ai`, `mcp.tavily.com`, `mcp.notion.com`, `api.githubcopilot.com`) em `config.ts:40-109` sao estaticos e nunca chamados automaticamente. Chamadas ativas: servidores MCP do usuario, `mcp-probe.ts:159` (diagnostico sem credenciais apos falha), `extraction.ts:174-238` (Cloudflare Clairic estritamente opt-in por `allowedServers`), `semantic-search.ts` (opt-in via `modelRegistry.classify`) e probe local TCP `127.0.0.1:24543` (`ui-session.ts:177`). | Baixo |
| `eval` / `Function` / `vm` | `0` ocorrencias nos 99 `.ts`, `cli.js`, `mcp-keyring-helper.cjs` e `app-bridge.bundle.js` (scripts salvos rodam no QuickJS do Pi). | Nenhum |
| Credenciais e segredos | OS keyring via `@napi-rs/keyring` + `mcp-keyring-helper.cjs` (89 LOC limpo) ou `encrypted-file` AES-256-GCM (`0600`), fail-closed, strip de credenciais em override de URL (`config.ts:1070-1134`), origin pinning + `redirect: "error"` em `providerToken`. Porem `/tmp/pi-mcp-output-*/` (`mcp-output-guard.ts:467`) nao e limpo no `session_shutdown`, e `recheck` usa versao pre-release `4.6.0-beta.3`. | Baixo-Medio |
| Telemetria / auto-update | `0` ocorrencias; `upgrade-notice.ts` e 100% local e `mcp-trace.ts` e opt-in local sem payloads. | Nenhum |
| Prompt injection e MCP Apps | Boas defesas em `project-server-trust.ts`, `approveTools` com hash de definicao+args, sanitizacao ANSI/OSC (`utils.ts:327-357`) e bloqueio de auto-resume pelo modelo no Executor (`executor-pauses.ts`). Lacunas: MCP Apps podem disparar `triggerTurn: true` (`ui-session.ts:358-409`), `/proxy/ui/open-link` aceita qualquer esquema (`ui-server.ts:625-639`) e inner iframe compartilha origem com `/sandbox` (`sandbox-proxy-template.ts:8,39`). | Medio |

## 7. Comparacao Direta vs nycode

| Dimensao | `pi-mcp-adapter` v7.0.1 | `nycode` (`SHA 34ac275fc`) | Vantagem |
|---|---|---|---|
| Controle de tokens | Proxy `mcp` (~457 tok, byte-estavel) + 4 outras superficies (`direct`, `search`-lazy, `deferred`, `namespaceProxy`), output guard `50 KiB` + spill sem limpeza no shutdown | `exposure: "codemode"` por padrao (`packages/coding-agent/src/extensions/mcp/index.ts:136-138`): `0` tokens de declaracao + `<=4.096` chars em `mcp_servers` + BM25 `tool_search` (`tool-search/tool.ts:24-262`) + sandbox QuickJS WASM (`codemode/execute.ts:584-605`) + cap `20 KiB` com truncamento no meio e spill (`packages/mcp/src/output-limit.ts:9-77`) | `nycode` (menor superficie, menor custo de contexto e sandbox nativo para composicao multi-call) |
| Latencia de startup | Cache em disco `mcp-cache.json` com `configHash` + `outputShapes` (`metadata-cache.ts`, `output-shape.ts`) permite startup zero-spawn; `npx-resolver.ts` pula wrapper `npm` | Conecta em background no `session_start` sem bloquear indiretos (`extensions/mcp/index.ts:1157-1210`) e desconecta apos `30s` ociosos pre-uso (`runtime.ts:55-61,429-436`), mas sem cache de metadados em disco entre sessoes | `pi-mcp-adapter` (cache em disco zero-spawn) |
| Armazenamento de credenciais | OS Keyring (`@napi-rs/keyring`) ou AES-256-GCM (`mcp-auth.ts:378-466`), fail-closed, mais strip de credenciais em URL override (`config.ts:1070-1134`) | `~/.nycode/agent/mcp-auth.json` em JSON plaintext (protegido contra leitura pelo agente via `core/permissions/guard/rules/read.ts:11`, mas sem criptografia/keyring do SO); projeto bloqueado de usar `auth.provider` (`core/mcp-servers.ts:184-194`) | `pi-mcp-adapter` |
| Cobertura de protocolo MCP | SDK v2 completo: Tools, Resources, Prompts, Tasks (`ext-tasks`), Sampling, Elicitation, SSE fallback, Unix socket, MCP Apps | `@nycode/mcp` zero-SDK: Tools, Resources, `roots/list`, `Last-Event-ID` SSE no Streamable HTTP, OAuth 2.1 (`packages/mcp/src/client.ts:155-621`); sem Prompts, Sampling, Elicitation nem SSE legado (`packages/mcp/src/config.ts:124-126`) | `pi-mcp-adapter` em amplitude de spec; `nycode` em foco e zero dependencias extras |
| Manutencao e seguranca | `39.422` LOC em 99 arquivos planos na raiz (4 arquivos >2.000 LOC), 5 superficies concorrentes, MCP Apps com 2 servidores HTTP + brechas em `open-link`/sandbox, `ps axeww` a cada 50ms, auto-mutacao de `settings.json`, `recheck` beta | `packages/mcp/src/` + `extensions/mcp/` (`11` arquivos, `3.865` LOC), modular, fail-closed em `projectTrusted`, zero auto-mutacao de settings | `nycode` (muito mais sustentavel e com menor superficie de ataque) |

## 8. Veredito

- **Acao**: `MELHORAR existente`
- **Classe**: `B`

### Justificativa

O `nycode` ja resolve o problema central de escalabilidade MCP de forma mais limpa e economica que `pi-mcp-adapter` (modo `codemode` QuickJS + `tool_search` BM25 por padrao, sem manter 39k LOC, 5 superficies sobrepostas, integracoes hardcoded de terceiros nem servidores HTTP de MCP Apps). Adotar a extensao traria acoplamento severo, auto-mutacao de `settings.json` e superficie de seguranca desnecessaria.

Quatro ideias concretas de `pi-mcp-adapter` valem incorporacao clean-room no stack MCP existente do `nycode`:

1. **Cache persistente de metadados indexado por `configHash` + `outputShapes` observados**: evitar spawn/conexao no startup de sessoes quando a definicao do servidor nao mudou, e enriquecer a descoberta do `codemode` com o formato observado das respostas quando o servidor nao declara `outputSchema`.
2. **Armazenamento cifrado / OS keyring para tokens OAuth MCP**: substituir ou complementar o JSON em texto puro de `~/.nycode/agent/mcp-auth.json` com armazenamento protegido (keyring do SO ou arquivo cifrado AES-256-GCM fail-closed).
3. **Strip automatico de credenciais em override de URL + hash canonico de aprovacao por worktree**: garantir em `extensions/mcp/config.ts` que qualquer sobrescrita de `url` entre camadas descarte headers/auth herdados da camada anterior, impedindo vazamento de token para outro host.
4. **Suporte opcional a MCP Prompts (`prompts/list`, `prompts/get`) e fallback de validacao de regex segura**: caso surja demanda por servidores que expoem prompts padronizados, adicionar suporte enxuto sem importar sampling/MCP Apps.
