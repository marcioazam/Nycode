# Ficha 19 — pi-mcp-extension (v1.16.8)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Pacote npm | `pi-mcp-extension` |
| Versao auditada | `1.16.8` (`package/package.json:3`) |
| Tarball SHA-256 | `d121f2c11b2ae5322bdfbcc048a2b2c2375cceda27da0256f2bd74768aea2963` |
| Repositorio | <https://github.com/irahardianto/pi-mcp-extension> (`package/package.json:17-20`) |
| Commit git (HEAD na coleta) | `c5f5a9c8d86810585d7ae0080f7d0c9c5e811634` |
| Categoria | `mcp` |
| Rank / Score | `#19` / `59,77` |
| Downloads (1m / 3m ant. mensal) | `601.624` / `0` (pacote recente, sem janela historica de 3 meses) |
| Stars / Forks / Commits 90d | `12` / `27` / `274` |
| Licenca verificada | `MIT` (`package/LICENSE:1-21`, `Copyright (c) 2026 irahardianto`; `package/package.json:16`) |
| Dependencias runtime | `@modelcontextprotocol/sdk` (`^1.32.2`), `zod` (`^4.6.7`) (`package/package.json:36-39`) |
| Manifesto Pi | `extensions: ["./src/index.ts"]` (`package/package.json:30-35`) |

## 2. Inventario e Cobertura de Leitura

Reconciliacao com `tar -tzf ~/source/pi-ext-ref/19-pi-mcp-extension/pi-mcp-extension-1.16.8.tgz`:

- Total de arquivos regulares no tarball: `54` (`19.099` LOC).
- Arquivos lidos 100% linha a linha: `54` de `54` (`100%`).
- Arquivos excluidos: `0` (o pacote nao inclui `dist/`, `.d.ts`, testes, exemplos ou lockfiles no tarball publicado).

| Subsistema | Arquivos (`package/...`) | Qtd | LOC | Responsabilidade |
|---|---|---:|---:|---|
| Raiz e documentacao | `LICENSE`, `package.json`, `README.md` | 3 | 608 | Licenca MIT, manifesto Pi e guia de uso |
| Entrada e sessao | `src/index.ts`, `src/session-lifecycle.ts`, `src/errors.ts` | 3 | 1.141 | Wiring Pi, flag `--no-mcp`, bootstrap trust-safe, `session_start`/`mcp_servers_change`/`session_shutdown`, hierarquia de erros |
| Config e proveniencia | `src/config.ts`, `src/config-compat.ts`, `src/jsonc.ts`, `src/server-provenance.ts`, `src/server-status.ts` | 5 | 1.528 | JSONC parser, schemas Zod, aliases de compatibilidade, overrides parciais de projeto, isolamento de erro por servidor, snapshots de status |
| Comandos e tools de gestao | `src/commands.ts`, `src/register-commands.ts`, `src/register-tools.ts` | 3 | 828 | Parser e autocomplete de `/mcp*`, 5 slash commands e 4 tools de gestao/recursos |
| Conexao e lifecycle | `src/server-manager.ts`, `src/connection-coordinator.ts`, `src/connect-policy.ts`, `src/mcp-client.ts`, `src/startup-auth.ts` | 5 | 2.700 | Maquina de estados (`stopped`/`starting`/`ready`), backoff, reconexao, fila serializada `authQueue`, dedupe de connects, validador AJV resiliente |
| Transporte e stdio | `src/transport-factory.ts`, `src/transport-order.ts`, `src/stdio-process.ts`, `src/stdio-exit-guard.ts` | 4 | 1.585 | Factory `stdio`/`streamable-http`/`sse`, FIFO turn-ordering no transport, supervisao de arvore de PIDs e guarda `SIGINT`/`exit` |
| OAuth 2.1 e lock | `src/oauth-policy.ts`, `src/oauth-provider.ts`, `src/oauth-state-store.ts`, `src/oauth-status.ts`, `src/auth-challenge.ts`, `src/auth-lock-policy.ts`, `src/auth-lock.ts`, `src/authorize-flow.ts`, `src/authorize-browser.ts`, `src/authorize-dialog.ts`, `src/callback-server.ts`, `src/callback-url.ts` | 12 | 4.201 | OAuth 2.1 + PKCE + DCR + PRM, step-up `403 insufficient_scope`, origin/issuer binding, lock cross-process com heartbeat e reclaim por nonce, servidor loopback e fallback SSH paste-back |
| Tool bridge e exposure | `src/tool-bridge.ts`, `src/tool-reconcile.ts`, `src/tool-exposure.ts`, `src/tool-namespace.ts`, `src/tool-execution.ts`, `src/tool-result.ts`, `src/tool-order.ts`, `src/tool-names.ts`, `src/tool-discovery.ts`, `src/tool-content.ts`, `src/mcp-servers-prompt.ts` | 11 | 3.982 | Discovery paginado `tools/list`, nomes deterministicos <=64 chars + SHA-256, modos `direct`/`deferred`/`codemode`/`hidden`, ordenacao estavel de payload, progresso streaming e secao `<mcp_servers>` |
| Conversao de schema | `src/schema-convert.ts`, `src/schema-allof.ts`, `src/schema-refs.ts` | 3 | 1.024 | JSON Schema para TypeBox: `$ref` RFC 6901 cycle-safe, flattening de `allOf`, `Type.Null()` primeiro em unions, validacao `/u` de regex |
| Recursos MCP | `src/resource-bridge.ts` | 1 | 564 | `resources/list`, `resources/templates/list` e `resources/read` com cache por geracao, SVG UTF-8 estrito e imagens raster base64 |
| Observabilidade e sanitizacao | `src/debug-log.ts`, `src/debug-log-format.ts`, `src/secret-redaction.ts`, `src/terminal-text.ts` | 4 | 938 | JSONL opt-in (`PI_MCP_DEBUG=1`), allowlist de campos seguros, redator delimiter-aware de segredos e strip ANSI/C0/C1 |
| **Total** | **54 arquivos** | **54** | **19.099** | **100% auditado** |

## 3. Funcao e Arquitetura

`pi-mcp-extension` e um cliente MCP enxuto (2 dependencias runtime: `@modelcontextprotocol/sdk` e `zod`), escrito em TypeScript modular com alta disciplina de fronteiras e cobertura de casos de borda do ecossistema Pi 1.x.

### 3.1 Configuracao, Precedencia e Isolamento de Erros

- Carrega tres camadas em ordem de precedencia (`src/config.ts:664-714`, `src/session-lifecycle.ts`): `<cwd>/.pi/mcp.json` (lido somente em `session_start` quando `ctx.isProjectTrusted()` retorna verdadeiro), `<agentDir>/mcp.json` (`$PI_CODING_AGENT_DIR` ou `~/.pi/agent/mcp.json`) e servidores registrados dinamicamente por outras extensoes via `pi.registerMcpServer()`.
- Um erro de validacao Zod em um servidor nao invalida os demais. Quando um override de projeto esta malformado, o nome entra em `suppressedServers` para evitar fallback silencioso para o servidor global correspondente (`src/config.ts:664-714`).
- Suporta overrides parciais de projeto: entradas sem `command`/`url`/`type`/`transport` podem alterar apenas `enabled`, `exposure`, `toolExposure` e `lifecycle` de um servidor global sem duplicar credenciais (`src/config-compat.ts:16,177-248`).
- Parser JSONC proprio (`src/jsonc.ts:118-129`) remove `//` e `/* ... */` sem interpolar `${VAR}` (configuracao literal).

### 3.2 Transportes, Ordenacao FIFO e Supervisao de Processos Stdio

- Suporta `stdio`, `streamable-http` (com `reconnectionOptions.maxRetries: 0` para centralizar o backoff no `ServerManager`) e `sse` legado (com wrapper de `start()`/`close()` para evitar deadlock antes do evento `endpoint`, `src/transport-factory.ts`).
- `src/transport-order.ts` envolve `onmessage`, `onclose` e `close()` para impor ordenacao FIFO entre notificacoes e respostas recebidas no mesmo lote de leitura, corrigindo a corrida do `@modelcontextprotocol/sdk` onde `notifications/progress` em microtask perdia para a limpeza sincrona de `_progressHandlers` em `_onresponse`.
- `src/stdio-process.ts:286-297` captura o PID antes do handshake `initialize`, descobre descendentes de wrappers (`npx`, `uvx`, `sh -c`) via `/proc/<pid>/task/<tid>/children` (Linux) ou `ps -A -o pid=,ppid=` (macOS/BSD) ate 256 PIDs em ordem folha-raiz, e executa teardown escalonado (`SIGTERM`, poll 25ms ate 500ms respeitando `EPERM`, re-snapshot + `SIGKILL`, destruicao dos streams para evitar espera de 4s do SDK). `src/stdio-exit-guard.ts` instala guarda reference-counted em `SIGINT`/`exit` consciente de `signal-exit` para nao interferir no TUI interativo.

### 3.3 OAuth 2.1, Lock Cross-Process e Fluxo Headless/SSH

- Separa `mode: "silent"` (usado pelo transport: le tokens, faz silent refresh e recarrega tokens rotacionados por processo peer via `_tryReloadPeerRotatedTokens`, `src/oauth-provider.ts:524-542`, sem abrir browser nem fazer DCR) de `mode: "interactive"` (serializado por `ConnectionCoordinator.authQueue` e por lock em disco).
- Lock cross-process (`src/auth-lock.ts`, `src/auth-lock-policy.ts`): cria `<agentDir>/mcp-auth/<sha256(name)[0..16]>.json.lock` com `open(..., "wx", 0o600)`, heartbeat `utimes` a cada 30s (`unref`), reclaim apos 90s de stale ou PID morto (`ESRCH`) no mesmo `hostname` usando protocolo anti-race (`rename` para `.stale-<uuid>`, verificacao de `nonce`, restauracao via `link` se outro processo assumiu).
- `src/auth-challenge.ts` intercepta `401` e `403 insufficient_scope` same-origin (restrito a `POST` em `streamable-http`), faz uniao deduplicada de escopos (`mergeStepUpScope`) e respeita binding de `serverUrl` e `issuer` contra confusao de AS (GHSA-6qxp-vccf-f47h, `src/oauth-policy.ts:240-255`).
- Servidor de callback loopback (`127.0.0.1:19876`, scan de 25 portas quando nao fixada, state CSRF de 32 bytes, timeout 5min) combinado em `Promise.race` com dialogo `Retry / Paste redirect URL / Cancel`, permitindo concluir OAuth em sessoes SSH (`src/callback-server.ts`, `src/authorize-dialog.ts`).

### 3.4 Discovery, Modos de Exposicao, Conversao de Schema e Estabilidade de Cache

- `tools/list` paginado ate 100 paginas com `AjvJsonSchemaValidator` resiliente (`src/mcp-client.ts:281-304`): se `outputSchema` de uma tool tiver regex PCRE invalida em JS `/u`, faz fallback apenas para aquela tool sem derrubar o servidor.
- Quatro modos de exposicao (`src/tool-exposure.ts`): `direct` (padrao), `deferred` (auto-ativa `tool_search`), `codemode` (registra como `deferred` no Pi para nao invalidar o prompt cache com schemas na descricao de `codemode`, fornecendo `outputSchema` e auto-ativando `codemode`) e `hidden`. Regras `toolExposure` usam matcher linear two-pointer imune a ReDoS (`src/tool-exposure.ts:80-104`).
- Nomes `<prefix>_<server>_<tool>` ate 64 chars com hash SHA-256 de 8 hex em truncamento/colisao e deslocamento simetrico do incumbente quando ha colisao cross-server (`src/tool-names.ts`, `src/tool-reconcile.ts`).
- `src/tool-order.ts` ordena apenas os slots das tools MCP em `activeTools` e nos payloads outgoing (`before_provider_request`) em 4 formatos (Anthropic/OpenAI/Mistral, Bedrock, Google/Vertex, `pi-messages`), preservando `cache_control` na posicao original do slot.
- `src/schema-convert.ts`, `src/schema-allof.ts`, `src/schema-refs.ts`: resolucao cycle-safe de `$ref` (RFC 6901), flattening recursivo de `allOf` com inferencia de `type: "object"`, `Type.Null()` primeiro em unions para evitar coercao no `Value.Convert`, validacao de `pattern` com `/u` e construcao segura contra `__proto__`.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### 4.1 Event Hooks (`pi.on`)

| Evento | Arquivo:Linha | Papel |
|---|---|---|
| `session_start` | `package/src/index.ts:173-177` | Limpa snapshots, carrega config respeitando `isProjectTrusted()`, reconcilia servidores e inicia `eager` + fila OAuth |
| `mcp_servers_change` | `package/src/index.ts:179-181` | Reconcilia servidores dinamicos de `pi.getMcpServers()` em fila serializada |
| `session_before_tree` | `package/src/index.ts:190-192` | Captura snapshot de `pi.getActiveTools()` antes do `/tree` restaurar loadout |
| `session_tree` | `package/src/index.ts:193-195` | Registra tools `direct` removidas pelo `/tree`, re-assegura `codemode`/`tool_search` e reordena |
| `input` | `package/src/index.ts:196` | Reordena slots de tools ativas |
| `before_agent_start` | `package/src/index.ts:197-204` | Reordena tools ativas e sincroniza `systemPromptOptions.sections["mcp_servers"]` |
| `tool_execution_end` | `package/src/index.ts:205` | Reordena apos mudancas mid-turn (ex.: `tool_search`) |
| `before_provider_request` | `package/src/index.ts:206` | Reordena declaracoes MCP no payload outgoing preservando `cache_control` |
| `session_shutdown` | `package/src/index.ts:208-220` | Encerra servidores, fecha callback server, preserva `activeTools` em `reason === "reload"`, faz flush do debug log |

### 4.2 Tools Registradas (`pi.registerTool`)

- **4 tools estaticas** (`package/src/register-tools.ts`):
  - `mcp_status` (`src/register-tools.ts:117-131`): `exposure: "model-only"`, params `{}`. Lista estado, contagem de tools, auth, erro resumido e `instructions`.
  - `mcp_connect` (`src/register-tools.ts:133-172`): `exposure: "model-only"`, params `{ name }`. Conecta/reconecta servidor, executa OAuth interativo se necessario e restaura tools `direct` de `/tree`.
  - `mcp_list_resources` (`src/register-tools.ts:174-187`): `readOnlyHint: true`, params `{ server? }`. Lista recursos e templates de servidores conectados.
  - `mcp_read_resource` (`src/register-tools.ts:189-204`): `readOnlyHint: true`, params `{ server, uri }`. Le recurso via `resources/read`.
- **Tools dinamicas**: registradas em `src/tool-bridge.ts:1033` (`_registerTool`), rebind de namespace em `src/tool-bridge.ts:601` e ocultadas como `exposure: "hidden"` em `src/tool-bridge.ts:1060` ao desconectar/retirar.

### 4.3 Comandos, Shortcuts, UI e Persistencia

- **5 slash commands** (`package/src/register-commands.ts:323-357`, todos com autocomplete): `/mcp [server]`, `/mcp:stop <server>`, `/mcp:start <server>`, `/mcp:auth <server> [--reset]`, `/mcp:resources [server] [uri]`.
- **Shortcuts**: `0`.
- **`ctx.ui.*`**: `select` em `src/startup-auth.ts:63-68` e `src/authorize-dialog.ts:146-151`; `input` em `src/authorize-dialog.ts:86-90,112-114`; `setStatus("pi-mcp", ...)` em `src/connection-coordinator.ts:156,163,203`; `notify` para comandos, erros de config/discovery e progresso OAuth. Sem widgets customizados.
- **`pi.appendEntry`**: `0` (nao grava estado na sessao Pi). Persistencia em disco restrita a `<agentDir>/mcp-auth/<hash>.json` (`0700`/`0600`, `src/oauth-state-store.ts:216-237`) e log opt-in `<agentDir>/logs/pi-mcp.log` (`PI_MCP_DEBUG=1`, `src/debug-log.ts:57-69`).

### 4.4 Custo de Tokens (`o200k_base`)

| Componente | Custo `o200k_base` | Observacao |
|---|---:|---|
| Habilidades empacotadas | `0` | Nenhuma habilidade declarada no manifesto |
| Prompts empacotados | `0` | Nenhum prompt estatico no pacote |
| Descricoes das 4 tools estaticas (estimado) | `296` | `mcp_status`, `mcp_connect`, `mcp_list_resources`, `mcp_read_resource` |
| Secao `mcp_servers` no system prompt (dinamico) | `0` a `~1.024` | Injetada em `before_agent_start` somente se houver servidor indireto alcancavel; cap rigido de `4.096` chars (`src/mcp-servers-prompt.ts:250-271`) |
| Tools MCP dinamicas (`direct` vs `codemode`/`deferred`) | Variavel (`0` em `codemode`/`deferred`) | Padrao e `direct` (injeta todas as tools descobertas no schema do modelo); em `codemode`/`deferred` cai para `0` tokens nas declaracoes |

## 5. Trechos-Chave Comentados

### 5.1 Acerto: Ordenacao de Tools Preservando `cache_control` (`package/src/tool-order.ts:97-119`)

```ts
function withSlotCacheControl(entry: unknown, slotEntry: unknown): unknown {
  const entryRecord = entry as Record<string, unknown>;
  const slotCache = (slotEntry as { cache_control?: unknown }).cache_control;
  if (entryRecord["cache_control"] === slotCache) return entry;
  if (slotCache === undefined) {
    const { cache_control: _dropped, ...rest } = entryRecord;
    return rest;
  }
  return { ...entryRecord, cache_control: slotCache };
}

function orderDefinitionList(
  definitions: unknown,
  isOwned: (name: string) => boolean,
): unknown[] | undefined {
  if (!Array.isArray(definitions) || definitions.length === 0) return undefined;
  const ordered = orderOwnedEntries(definitions, payloadToolName, isOwned);
  if (ordered === undefined) return undefined;
  return ordered.map((entry, index) =>
    entry === definitions[index] ? entry : withSlotCacheControl(entry, definitions[index]),
  );
}
```

Problema real resolvido: conexoes assincronas e `/tree` embaralham a ordem das tools MCP e invalidam o prompt cache do provedor. Ao ordenar apenas os slots proprios e manter `cache_control` ancorado na posicao do slot, o prefixo cacheavel permanece deterministico sem mover tools de terceiros.

### 5.2 Acerto: FIFO Turn-Ordering Contra Race do MCP SDK (`package/src/transport-order.ts:35-56`)

```ts
function dispatchNotificationWithTurnHold(
  handler: TransportMessageHandler,
  tracker: NotificationTurnTracker,
  message: Parameters<TransportMessageHandler>[0],
  extra: Parameters<TransportMessageHandler>[1],
): void {
  let releaseGate!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });
  const hold = gate.then(() => {
    if (tracker.tail === hold) {
      tracker.tail = null;
    }
  });
  tracker.tail = hold;
  try {
    handler(message, extra);
  } finally {
    releaseGate();
  }
}
```

Corrige uma corrida concreta do `@modelcontextprotocol/sdk` onde `notifications/progress` (despachada via microtask) e a resposta `tools/call` (despachada sincronamente) no mesmo lote de leitura perdiam eventos finais de progresso.

### 5.3 Falha: Vazamento de Headers Estaticos para Authorization Server Cross-Origin (`package/src/authorize-flow.ts:652,677` e `package/src/auth-challenge.ts:433-442`)

```ts
// package/src/authorize-flow.ts:652, 677
const staticHeaders = stripAuthorizationHeader(config.headers);
const customFetch = staticHeaders ? createHeadersFetch(staticHeaders) : undefined;
```

```ts
// package/src/auth-challenge.ts:433-442
return async (input, init) => {
  const merged = new Headers(baseHeaders);
  ...
  return baseFetch(input, { ...init, headers: merged });
};
```

Embora `Authorization` seja removido antes do fluxo OAuth, qualquer outro header estatico do servidor MCP (como `X-API-Key`, `X-Gateway-Secret` ou `Cookie`) e enviado em todas as chamadas do SDK `auth()` — inclusive discovery, DCR e token exchange em um Authorization Server de outra origem — sem verificacao `isSameOriginRequest`.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner `grego.py`: `2` achados `medium` (`pi-package-manifest` em `package/package.json:1` e `pi-extension-code` em `package/src/index.ts:1`), `0` `high`. Nenhum sinal de codigo malicioso, ofuscacao ou exfiltracao.

| Vetor | Verificacao no Codigo | Risco Residual |
|---|---|---|
| Lifecycle scripts | Nenhum script `preinstall`/`install`/`postinstall`/`prepare` em `package/package.json:58-64`. | Nenhum |
| Spawns / subprocessos | `StdioClientTransport` (`src/transport-factory.ts:133-139`) herda `process.env` completo (`src/transport-factory.ts:35-46`). `authorize-browser.ts:93-97` usa `spawn` com `shell: false` e valida URL (`https:` ou `http:` loopback em `src/callback-url.ts:103-120`). `stdio-process.ts:413-416` e `stdio-exit-guard.ts:132-136,209-213` usam `execFile`/`execFileSync("ps")` e `spawnSync("taskkill")` com argumentos fixos/PID validado. | Medio: heranca integral de `process.env` vaza chaves de ambiente para servidores stdio; fallback `isProjectTrusted(ctx)` retorna `true` quando o host nao expoe a API (`src/session-lifecycle.ts:201-205`). |
| Rede e hosts externos | Sem chamadas ocultas; comunica apenas com `config.url` e endpoints OAuth descobertos (RFC 9728/8414). Callback server escuta somente em loopback (`src/callback-server.ts:192,207`). URLs hardcoded apenas em texto de ajuda (`src/server-status.ts:85`). | Baixo: `createHeadersFetch` (`src/auth-challenge.ts:426-443`) envia headers estaticos nao-`Authorization` a AS cross-origin; sem DNS-pinning anti-SSRF. |
| `eval` / `Function` / `vm` | `0` ocorrencias nos 54 arquivos. | Nenhum |
| Credenciais e segredos | Tokens OAuth e DCR `client_secret` gravados atomicamente em `<agentDir>/mcp-auth/<hash>.json` (`0700`/`0600`, plaintext sem keychain do SO; `src/oauth-state-store.ts:216-237`). `clientSecret` estatico nunca vai a disco; `codeVerifier` PKCE fica apenas em memoria. Redator delimiter-aware (`src/secret-redaction.ts:263-282`) aplicado apos strip ANSI. | Baixo: plaintext em disco (especialmente Windows); `src/tool-execution.ts:177-182` nao passa `err.message` por `redactSecrets` (diferente de `src/resource-bridge.ts:439-442`). |
| Telemetria / auto-update | `0` ocorrencias; sem analytics ou verificacao de versao. | Nenhum |
| Prompt injection | Primeira linha de `instructions` do servidor remoto entra na secao `mcp_servers` do system prompt sem delimitacao de dado nao confiavel quando `config.description` esta ausente (`src/mcp-servers-prompt.ts:132-136`); `tool.description` e textos retornados em `tools/call` e `resources/read` nao tem cap de tamanho (`src/tool-content.ts:34-102`). Ponto positivo: `mcp_connect` (`src/register-tools.ts:57-89`) retorna apenas erros categorizados fixos e `sampling` e desativado (`src/mcp-client.ts:320`). | Medio: ausencia de cap de bytes na saida de `tools/call` e `resources/read` permite context stuffing e injecao de payload extenso. |

## 7. Comparacao Direta vs Nycode

| Dimensao | `pi-mcp-extension` v1.16.8 | `nycode` (`SHA 34ac275fc`) | Vantagem |
|---|---|---|---|
| Stack MCP | Depende de `@modelcontextprotocol/sdk` (`package/package.json:37`) + wrapper FIFO (`src/transport-order.ts`) | Protocolo proprio zero-SDK em `packages/mcp/src/client.ts:155-621` | `nycode` (controle direto do wire/protocolo, sem races internas do SDK) |
| Controle de tokens (padrao) | `exposure: "direct"` por padrao (`src/tool-exposure.ts`); 4 tools estaticas (~296 tok); sem cap de texto em `tools/call` | `exposure: "codemode"` por padrao (`packages/coding-agent/src/extensions/mcp/index.ts:136-138`): `0` tokens de declaracao + `<=4.096` chars em `mcp_servers` (`index.ts:157-219`) + cap `20 KiB` com truncamento no meio e spill para temp file (`packages/mcp/src/output-limit.ts:9,28-77`) | `nycode` (muito superior em economia de contexto e protecao contra payloads grandes) |
| Estabilidade de prompt cache | Ordenacao deterministica dos slots proprios em `activeTools` e no payload outgoing (`src/tool-order.ts:97-119`), preservando `cache_control` em 4 formatos de provedor | Mantem tools `codemode` fora da descricao para proteger o cache (`packages/coding-agent/src/extensions/codemode/tool.ts:229-231`), mas tools `direct`/`deferred` nao tem ordenacao por slot com preservacao de `cache_control` em `before_provider_request` | `pi-mcp-extension` |
| Conversao de JSON Schema | Flattening recursivo de `allOf` com inferencia de objeto, `Type.Null()` primeiro em unions, `$ref` cycle-safe, validacao `/u` de regex (`src/schema-convert.ts`, `src/schema-allof.ts`, `src/schema-refs.ts`) e AJV fallback por tool (`src/mcp-client.ts:281-304`) | Normalizacao basica `type: "object"` + `properties: {}` (`packages/mcp/src/input-schema.ts:7-13`) e relocacao de `$ref` em `outputSchema` (`packages/mcp/src/result-schema.ts:26-81`) | `pi-mcp-extension` (muito mais defensivo para servidores Pydantic/FastAPI/OpenAPI) |
| Latencia e lifecycle | `eager` ou `lazy` manual (`mcp_connect`); sem desconexao automatica por inatividade | Lazy load via `runtime.lazy.ts` (`extensions/mcp/index.ts:1134-1142`), startup nao bloqueia indiretos, e idle-disconnect apos `30s` sem uso mantendo tools registradas (`extensions/mcp/runtime/runtime.ts:55-61,429-436`) | `nycode` |
| Transportes | `stdio`, `streamable-http` e `sse` legado (`src/transport-factory.ts`) | `stdio` (`packages/mcp/src/transports/stdio.ts:70-187`) e `streamable-http` com `Last-Event-ID` (`packages/mcp/src/transports/streamable-http.ts:248-579`); rejeita `sse` legado (`packages/mcp/src/config.ts:124-126`) | `pi-mcp-extension` (apenas para servidores legados SSE) |
| OAuth 2.1 e concorrencia | PKCE + DCR + PRM + step-up `403`, lock customizado com heartbeat/nonce (`src/auth-lock.ts`), reload de token peer, paste-back SSH | PKCE + DCR + PRM + RFC 9207 `iss` + step-up `SEP-2350` (`packages/mcp/src/oauth/flow.ts:174-426`), `proper-lockfile` (`extensions/mcp/oauth/oauth.ts:37-127`), paste-back SSH (`extensions/mcp/ui.ts:177-234`), mais reuso de `/login <provider>` (`core/mcp-servers.ts:184-194`) | Empate tecnico (`nycode` ganha em `/login` e RFC 9207; `pi-mcp-extension` tem reload peer-rotated bem testado) |
| Seguranca e redacao | Redator delimiter-aware pos-strip ANSI (`src/secret-redaction.ts`, `src/terminal-text.ts`), falha isolada por servidor com supressao de override quebrado (`src/config.ts:664-714`); mas vaza headers nao-Auth para AS e herda `process.env` inteiro | `projectTrusted` fail-closed (`extensions/mcp/config.ts:145-150`), `mcp-auth.json` protegido no guard nativo (`core/permissions/guard/rules/read.ts:11`), log rotacionado em `extensions/mcp/log.ts:10-69`, `${ENV}` e `!cmd` em config; sem redator delimiter-aware dedicado | `nycode` no conjunto (fail-closed, output cap, guard de credenciais), mas a redacao de segredos e isolamento por servidor de `pi-mcp-extension` sao melhores |
| UX / Operacao | 5 comandos `/mcp*`, sem painel TUI interativo nem CLI standalone | Painel TUI interativo `/mcp` (`extensions/mcp/ui.ts:75-268`), CLI `nycode mcp add/remove/list/login/logout` (`extensions/mcp/cli/cli.ts:34-76`) e deteccao de novos tokens em `turn_start` (`extensions/mcp/index.ts:542-559`) | `nycode` |

## 8. Veredito

- **Acao**: `MELHORAR existente`
- **Classe**: `B`

### Justificativa

O `nycode` ja possui uma pilha MCP mais completa e economica em tokens (`@nycode/mcp` zero-SDK, `codemode` por padrao com sandbox QuickJS, `tool_search` BM25, `output-limit` de 20 KiB com spill, idle-disconnect de 30s, TUI `/mcp` e CLI `nycode mcp`). Nao ha motivo para adotar ou portar `pi-mcp-extension`. Entretanto, o codigo de `pi-mcp-extension` demonstra engenharia defensiva excepcional em cinco pontos especificos que merecem inspirar melhorias clean-room no `nycode`:

1. **Ordenacao deterministica de tools MCP preservando `cache_control`**: aplicar o conceito de `src/tool-order.ts` para tools `direct` e `deferred` carregadas via `tool_search`, evitando invalidacao do prompt cache quando servidores conectam em ordem diferente ou apos `/tree`.
2. **Normalizacao defensiva de JSON Schema para tools MCP**: evoluir `packages/mcp/src/input-schema.ts` para achatar `allOf` com inferencia de `type: "object"`, validar regex `pattern` sob `/u` e tratar `$ref` ciclicos sem quebrar servidores FastAPI/Pydantic/OpenAPI.
3. **Isolamento de erro por servidor com supressao fail-closed de override de projeto**: impedir que um servidor invalido em `mcp.json` derrube os irmaos, garantindo ao mesmo tempo que uma entrada quebrada em `.nycode/mcp.json` suprima o servidor global de mesmo nome em vez de cair silenciosamente nele.
4. **Sanitizacao ANSI + redator delimiter-aware de segredos**: aplicar sanitizacao de sequencias ANSI antes da redacao de segredos em `extensions/mcp/log.ts`, stderr de servidores stdio, mensagens de progresso e erros devolvidos ao usuario/modelo.
5. **Teardown reforco de arvore stdio em subarvores que mudam PGID**: complementar o process-group kill de `packages/mcp/src/transports/stdio.ts` com captura precoce de PID antes do `initialize` e destruicao explicita dos pipes para evitar esperas ociosas quando netos herdam descritores.
