# Ficha 14 — pi-claude-bridge (0.13.1)

## 1. Metadados e Rastreabilidade

- **Slug de auditoria:** `14-pi-claude-bridge`
- **Pacote npm:** `pi-claude-bridge` v`0.13.1`
- **Repositorio:** <https://github.com/elidickinson/pi-claude-bridge>
- **Autor:** Eli Dickinson (`elidickinson`)
- **Licenca:** MIT (`package/LICENSE:1-21` e `package/package.json:14`)
- **Categoria na auditoria:** `provedores-auth` (selecao: `top30`, rank 14, score 63.14)
- **Metricas de ecossistema (2026-11-29):** 175.046 downloads/mes, 862 stars, 226 forks, 247 commits/90d, ultimo push `2026-11-28T03:32:54Z`
- **Artefato auditado:** `~/source/pi-ext-ref/14-pi-claude-bridge/pkg/package/`
- **Tarball / integridade:** <https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.13.1.tgz> (SHA-1 `ef00da9f26758c8201ab3c2094b00a77bc0ce625`, git HEAD `28c4125166f6b0c1b43eab5c7c9b6b5a86a71be1`)
- **Base nycode comparada:** SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

O tarball contem 29 arquivos (27 arquivos texto/codigo e 2 imagens PNG em `assets/`). Todos os 24 modulos TypeScript de `src/`, mais `package.json`, `LICENSE` e `README.md`, foram lidos integralmente:

| Arquivo | Linhas | Bytes | Leitura |
| --- | ---: | ---: | --- |
| `package/package.json` | 59 | 1.733 | 100% (L1-L59) |
| `package/LICENSE` | 21 | 1.070 | 100% (L1-L21) |
| `package/README.md` | 195 | 13.064 | 100% (L1-L195) |
| `package/src/index.ts` | 2.424 | 128.614 | 100% (L1-L2424) |
| `package/src/cache-trace.ts` | 407 | 19.174 | 100% (L1-L407) |
| `package/src/session-sync.ts` | 250 | 12.492 | 100% (L1-L250) |
| `package/src/convert.ts` | 216 | 11.870 | 100% (L1-L216) |
| `package/src/models.ts` | 176 | 7.828 | 100% (L1-L176) |
| `package/src/mcp-server.ts` | 169 | 9.087 | 100% (L1-L169) |
| `package/src/query-state.ts` | 167 | 8.388 | 100% (L1-L167) |
| `package/src/message-digests.ts` | 162 | 6.311 | 100% (L1-L162) |
| `package/src/attachments.ts` | 125 | 5.941 | 100% (L1-L125) |
| `package/src/cc-child.ts` | 116 | 7.143 | 100% (L1-L116) |
| `package/src/session-transcript.ts` | 113 | 6.653 | 100% (L1-L113) |
| `package/src/prompt-stream.ts` | 102 | 4.039 | 100% (L1-L102) |
| `package/src/session-store.ts` | 102 | 3.948 | 100% (L1-L102) |
| `package/src/config.ts` | 67 | 3.070 | 100% (L1-L67) |
| `package/src/rate-limit.ts` | 58 | 2.265 | 100% (L1-L58) |
| `package/src/usage.ts` | 53 | 2.866 | 100% (L1-L53) |
| `package/src/debug.ts` | 52 | 2.202 | 100% (L1-L52) |
| `package/src/extract-tool-results.ts` | 45 | 1.967 | 100% (L1-L45) |
| `package/src/session-cwd.ts` | 38 | 1.659 | 100% (L1-L38) |
| `package/src/session-verify.ts` | 38 | 1.499 | 100% (L1-L38) |
| `package/src/transcript.ts` | 37 | 1.525 | 100% (L1-L37) |
| `package/src/query-process.ts` | 36 | 1.546 | 100% (L1-L36) |
| `package/src/log-paths.ts` | 19 | 770 | 100% (L1-L19) |
| `package/src/skills.ts` | 2 | 106 | 100% (L1-L2) |
| `package/assets/*.png` (2 arquivos) | — | 160.315 | Imagens de README |

**Cobertura efetiva:** 100% dos 27 arquivos de codigo, configuracao, licenca e documentacao lidos integralmente (5.249 linhas).

## 3. Funcao e Arquitetura

`pi-claude-bridge` registra o provedor `claude-bridge` (`src/index.ts:2399-2423`, `src/convert.ts:8`) que executa modelos Claude atraves do **Claude Agent SDK oficial** (`@anthropic-ai/claude-agent-sdk` v`0.3.321`, `package/package.json:36`), consumindo a assinatura Claude do usuario (`claude auth login`) enquanto mantem execucao de tools, sessao e historico sob controle do Pi (`package/README.md:5-16, 46-51`).

A arquitetura resolve quatro problemas dificeis de integracao entre dois loops de agente:

1. **Ponte de tools in-process via MCP com bloqueio cooperativo (`src/mcp-server.ts:1-169`, `src/index.ts:873-894, 974-983, 1849-1863`):**
   - Lanca o Claude Code com `tools: []` e `permissionMode: "bypassPermissions"` (`src/index.ts:2043-2044`), servindo todas as tools do Pi em um servidor MCP in-process (`mcp__custom-tools__<nome>`, `src/skills.ts:1-2`).
   - Para evitar perda de schemas aninhados do TypeBox numa ida-e-volta Zod, registra handlers diretamente em `server.server.setRequestHandler` (`src/mcp-server.ts:144-166`), achatando combinadores raiz `anyOf`/`oneOf`/`allOf` com nota textual de restricao (`flattenRootCombinators`, `src/mcp-server.ts:108-137`) e pareando resultados exatamente via `_meta["claudecode/toolUseId"]` (`src/mcp-server.ts:40, 158-161`).
   - Quando Claude emite `tool_use`, `processStreamEvent` ou `processAssistantMessage` encerra o stream do Pi (`endToolUseTurn`, `src/index.ts:1003-1007`) enquanto o handler MCP estaciona em uma Promise (`pendingToolCalls`, `src/index.ts:888-890`). Quando o Pi executa a tool e chama `streamSimple` de volta, `deliverToolResults` (`src/index.ts:1642-1693`) resolve a Promise e desbloqueia o mesmo subprocesso Claude Code.
2. **Injecao de steers em meio de turno respeitando FIFO de stdin (`src/prompt-stream.ts:1-102`, `src/index.ts:1629-1669`):**
   - Mantem `prompt: AsyncIterable<SDKUserMessage>` aberto durante toda a query. `deliverToolResults` aguarda `await c.promptStream.push(...)` (cuja Promise so resolve apos o `yield` concluir a escrita em stdin) antes de liberar os handlers MCP, garantindo que o steer chegue ao dreno do Claude Code antes do `tool_result`.
3. **Sincronizacao de historico com cache-hit maximo via digests SHA-256 (`src/message-digests.ts:1-162`, `src/session-sync.ts:1-250`, `src/session-transcript.ts:1-113`, `src/session-store.ts:1-102`):**
   - Mantem um espelho por `piSessionId` em `globalThis[Symbol.for("claude-bridge:sessionRegistry")]` (`src/index.ts:73-87`) e persiste ponteiros atomicamente (`0o700`/`0o600`, rename atomico) em `<agentDir>/claude-bridge/sessions/s-<sha256>.json` (`src/session-store.ts:9-98`).
   - `syncSharedSession` (`src/index.ts:575-670`) classifica cada chamada nova numa matriz de 8 casos (linhas 605-607): `reuse` (mesmos digests), `fork` (`forkSession: true, resumeSessionAt`), `prefix-write` (copia prefixo fisico do JSONL do CC + reimporta sufixo com `cc-session-io`), `rebuild` ou `clean-start`.
   - Preserva expansoes `@file` do CC (`src/attachments.ts:63-125`) e blocos `tool_result` originais gravados pelo CC (`recordedToolResults`, `src/session-transcript.ts:87-103`) para nao quebrar cache ou reenviar saidas truncadas em formato diferente.
   - `QueryProcess` (`src/query-process.ts:6-36`) usa o hook `spawnClaudeCodeProcess` do SDK para aguardar o evento `close` real do filho antes de gravar/ler arquivos JSONL.
   - Chamadas `cacheRetention: "none"` (compactacao/resumo de branch) sao roteadas para `runIsolatedSummary` (`persistSession: false`, `tools: []`, `settingSources: []`, `src/index.ts:379-481, 1771-1775`).
4. **Catalogo dinamico, janela 1M conservadora e telemetria de cota (`src/models.ts:1-176`, `src/rate-limit.ts:1-58`, `src/usage.ts:1-53`):**
   - Deriva modelos do catalogo Anthropic do `pi-ai` (`getModels("anthropic")`, removendo snapshots datados e adicionando modelos gated como `claude-mythos-5-2`/`5-1`, `src/models.ts:26-40`).
   - Aplica sufixo `[1m]` apenas em modelos medidos (`MEASURED_ONE_M`) ou autorizados por `plan`/`longContextExtraUsage` (`PLAN_GATED_ONE_M`), com escape `forceTwoHundredK` (`src/models.ts:104-149`).
   - Converte `rate_limit_event` do SDK em cabecalhos `anthropic-ratelimit-unified-*` entregues a `onResponse` (`src/rate-limit.ts:31-58`), e rotula rejeicoes de cota com `"Claude quota exceeded — rate limit"` para evitar retries em janela de horas (`src/index.ts:349-353`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Manifesto `pi` (`package/package.json:54-58`):** `extensions: ["./src/index.ts"]` (sem skills nem prompts proprios).
- **Provedor registrado (`src/index.ts:2399-2423`):** `claude-bridge` (`api: "claude-bridge"`, `baseUrl: "claude-bridge"`, `apiKey: "not-used"`), com politica de instancia unica por `Symbol.for("claude-bridge:activeStreamSimple")` e registro tardio em `session_start` para registros isolados de subagentes (`src/index.ts:2408-2423`).
- **Tools registradas:** 0 (o antigo `AskClaude` foi extraido para pacote separado; `src/index.ts:2314-2320` apenas avisa usuarios legados).
- **Comandos slash registrados:** 0.
- **Hooks registrados (`src/index.ts:2305-2370, 2415`):**
  - `session_start`: registra `piUI`, `rememberSessionCwd`, heranca de estado em `fork` (`inheritSessionState`) e registro tardio do provedor.
  - `session_before_compact` e `session_before_tree`: associa `event.signal` ao `sessionId` para que resumos isolados usem o `cwd` correto (`src/session-cwd.ts:15-21`).
  - `agent_start`: limpa `rejectedToolCalls` residuais.
  - `session_shutdown`: limpa `cwd`, encerra queries estacionadas daquela sessao (`closeSessionQueries`) e libera `ACTIVE_STREAM_SIMPLE_KEY`.
  - `session_compact` e `session_tree`: marca `dirtyTail` e `historyStale` via `sponsorMarkRebuildForSession` cross-instancia (`Symbol.for("claude-bridge:markRebuildHooks")`).
  - `tool_call`: injeta `timeout = 120` em chamadas `bash` sem `timeout` e nao-background quando `ctx.model?.provider === "claude-bridge"` (`src/index.ts:2365-2370`).
- **Custo de tokens `o200k_base`:**
  - `o200k_skill_tokens = 0`, `o200k_prompt_tokens = 0`, `o200k_tool_desc_tokens_est = 0` no lado Pi.
  - **Custo oculto no lado Claude Code:** por padrao (`systemPromptPreset: "claude_code"`, `src/config.ts:64`, `src/index.ts:2066-2068`), o preset completo do Claude Code e prefixado antes do system prompt do Pi (aumentando tokens de sistema, mitigado parcialmente por `includeGitInstructions: false` e `claudeMdExcludes`, `src/index.ts:2059-2065`). Alem disso, nomes de tools ganham o prefixo `mcp__custom-tools__`.

## 5. Trechos-Chave Comentados

1. **Achatamento de combinadores raiz JSON Schema no MCP server sem perda por Zod (`package/src/mcp-server.ts:108-137`):**

```ts
function flattenRootCombinators(schema: Record<string, unknown>): { schema: Record<string, unknown>; note?: string } {
  const combinators = ROOT_COMBINATORS.filter((key) => key in schema);
  if (combinators.length === 0) return { schema };
  ...
  const flat: Record<string, unknown> = { ...rest, type: "object", properties };
  if (required.length > 0) flat.required = required;
  else delete flat.required;
  return { schema: flat, note: combinatorNote(combinators, branchesOf) };
}
```

Resolve um bug real da API Anthropic/Claude Code que descarta tools com `anyOf`/`oneOf`/`allOf` na raiz, preservando as restricoes em linguagem natural na descricao.

### 5.2 Deteccao automatica de extensoes que quebram prompt cache (`package/src/index.ts:234-264`)

```ts
  if (previous && start > previous.index && !rewritten) {
    const missing = previous.digests.findIndex((digest, i) => {
      const now = messages[previous.index + i];
      return now?.role !== "user" || digestMessage(now) !== digest;
    });
    if (missing !== -1) {
      dropped = previous.dropped + 1;
      ...
      if (dropped === DROPPED_TURNS_BEFORE_WARNING) {
        piUI?.notify(`Claude bridge: an extension adds a message to every request without saving it ("${quote}"), so every request rewrites the whole prompt cache...`, "warning");
      }
    }
  }
```

Diagnostica uma classe sutil de degradacao de cache: extensoes que injetam mensagens efemeras no hook `context` sem persisti-las no historico.

### 5.3 Higiene defensiva de ambiente e bloqueio de configuracao por repositorio (`package/src/cc-child.ts:34-76` e `package/src/config.ts:1-6`)

```ts
export function ccChildEnv(overrides: Record<string, string> = {}, parent: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const storage = Object.keys(overrides).filter((name) => SESSION_STORAGE_VARS.includes(name.toUpperCase()));
  if (storage.length) throw new Error(`claude-bridge: provider env can't set ${storage.join(", ")}...`);
  const env: NodeJS.ProcessEnv = { ...parent };
  if (parent.CLAUDECODE) for (const name of PARENT_SESSION_VARS) delete env[name];
```

Recusa configuracao local de projeto (`config.ts:3-4`) para evitar que um repositorio clonado aponte `pathToClaudeCodeExecutable` para binario arbitrario, usa `settingSources: ["user"]` (`src/index.ts:2050`) para nao executar hooks/`apiKeyHelper` de `.claude/settings.json` do repositorio, e desliga telemetria/MCP cloud do filho (`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`, `ENABLE_CLAUDEAI_MCP_SERVERS=0`).

### 5.4 Sintese de cabecalhos unificados de cota a partir de `rate_limit_event` (`package/src/rate-limit.ts:31-58`)

```ts
export function rateLimitResponse(info: RateLimitInfo): ProviderResponse {
  const headers: Record<string, string> = {};
  const set = (name: string, value: string | number | undefined) => {
    if (value !== undefined) headers[`${HEADER_PREFIX}-${name}`] = String(value);
  };
  set("status", info.status);
  ...
  return { status: HTTP_OK, headers };
}
```

Permite que extensoes de barra de status e monitoramento de cota escritas para o provedor `anthropic` funcionem sem alteracao sobre `claude-bridge`.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado automatizado (`docs/audits/pi-extensoes-vs-nycode/dados/2026-11-29-vetting-grego.json`): exit code 1, 0 `high`, 3 `medium`, 1 `low`:

- **`pi-package-manifest` / `pi-extension-code` (`medium`, `package/package.json:54`, `package/src/index.ts:1`):** codigo TypeScript carregado in-process; auditado 100%.
- **`credential-path` (`medium`, `package/src/index.ts:2002`):** falso positivo em comentario explicando `strictMcpConfig` (nao le `~/.claude.json`; pelo contrario, bloqueia o carregamento automatico de MCPs dele).
- **`network-hosts` (`low`, `package/src/index.ts:1`):** URL de abertura de issue no GitHub em aviso de diagnostico (`src/index.ts:540`).

Achados da auditoria manual:

- **Sem scripts de lifecycle npm (`package/package.json:28-33`):** nenhum `prepare`/`postinstall`/`prepack`.
- **Execucao de subprocessos:** `QueryProcess.spawn` (`src/query-process.ts:13-25`) spawna apenas o binario do Claude Code passado pelo `@anthropic-ai/claude-agent-sdk` (sem `shell: true`), com `permissionMode: "bypassPermissions"` (justificado porque `tools: []` remove todas as tools nativas do CC, restando apenas as tools do Pi via MCP).
- **Seguranca de repositorio nao confiavel (ponto positivo):** explicitamente ignora `.claude/settings.json` de projetos (`settingSources: ["user"]`, `src/index.ts:2046-2050`) e nao le config por projeto (`src/config.ts:3-4`).
- **Gravacao em disco:** manipula arquivos de sessao em `~/.claude/projects/` (via `cc-session-io`) e ponteiros `0o600` em `<agentDir>/claude-bridge/sessions/` (`src/session-store.ts:81-97`). Modo de trace `CLAUDE_BRIDGE_TRACE_DIR` / `CLAUDE_BRIDGE_TRACE_RAW=1` / `CLAUDE_BRIDGE_TRACE_PROXY` e opt-in por variavel de ambiente (`src/cache-trace.ts:59-64`) e grava com modo `0o600`, recusando symlinks (`lstatSync`, `src/cache-trace.ts:356-357`).
- **Risco de manutencao (fragilidade interna):** depende de variaveis e contratos nao documentados do Claude Code CLI (`CLAUDE_CODE_ELEGANT_MEADOW`, `CLAUDE_CODE_SILENT_TURN_REMINDER`, `_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL`, `_meta["claudecode/toolUseId"]`, formato interno JSONL via `cc-session-io`).
- **Nenhum `eval`, nenhuma exfiltracao, nenhuma telemetria oculta.**

## 7. Comparacao Direta vs nycode

| Dimensao | `pi-claude-bridge` (0.13.1) | `nycode` (SHA `34ac275fc`) |
| --- | --- | --- |
| Acesso a assinatura Claude Pro/Max | Via subprocesso `@anthropic-ai/claude-agent-sdk` + `claude auth login` | OAuth nativo direto na API Anthropic (`packages/ai/src/auth/oauth/anthropic.ts:140-307`) com stealth mode (`packages/ai/src/api/anthropic-messages.ts:109-120`) |
| Execucao de tools e historico | Ponte MCP in-process + espelho JSONL em `~/.claude/projects/` com matriz de 8 casos (`src/index.ts:575-670`) | Direto na Messages API sem subprocesso intermediario nem sincronizacao de JSONL |
| Compatibilidade de schemas JSON | `flattenRootCombinators` achata `anyOf`/`oneOf`/`allOf` na raiz preservando restricao na descricao (`src/mcp-server.ts:108-137`) | Sem achatamento equivalente de combinadores raiz para servidores MCP/provedores que os rejeitam |
| Deteccao de quebra de prompt cache | `noticeDroppedTurn` detecta extensoes que injetam mensagens efemeras por turno (`src/index.ts:234-264`) | Nao possui detector automatico equivalente de mensagens efemeras quebrando cache |
| Cabecalhos de rate limit | Sintetiza `anthropic-ratelimit-unified-*` a partir de eventos do SDK (`src/rate-limit.ts:31-58`) | Recebe cabecalhos reais diretamente da resposta HTTP da API Anthropic |
| Timeout padrao em `bash` | Injeta 120 s via `tool_call` apenas para `claude-bridge` (`src/index.ts:2365-2370`) | `packages/coding-agent/src/core/tools/bash-timeout.ts` e `bash.ts` gerenciam timeouts nativamente |
| Padrao de provedor backed por CLI externo | Subprocesso gerenciado + `ccChildEnv` + `QueryProcess` | Provedores `devin` (`packages/coding-agent/src/extensions/devin/provider.ts:62-172`), `llama` (`packages/coding-agent/src/extensions/llama/index.ts:42-230`) e local `antigravity-acp` (`~/.nycode/agent/packages/antigravity-acp/src/provider.ts:22-120`) |

Enquanto o fluxo OAuth direto do `nycode` (`packages/ai/src/auth/oauth/anthropic.ts`) funcionar contra a API da Anthropic, o `nycode` tem uma arquitetura muito mais limpa, barata em latencia/tokens e livre da fragilidade de espelhar sessoes JSONL do Claude Code. Ainda assim, o `pi-claude-bridge` e uma peca de engenharia notavel com tres ideias reaproveitaveis em clean-room (achatamento de combinadores raiz em schemas MCP/tools, detector de cache-busting por mensagens efemeras e padrao rigoroso de isolamento de ambiente/config para provedores baseados em CLI).

## 8. Veredito

- **Acao:** `ADOTAR ideia (clean-room)`
- **Classe:** `B`
- **Justificativa:** Nao faz sentido incorporar o provedor `claude-bridge` (e sua dependencia pesada/fragil em `@anthropic-ai/claude-agent-sdk` + `cc-session-io`) ao core do `nycode` enquanto o OAuth nativo em `packages/ai/src/auth/oauth/anthropic.ts` cobre Claude Pro/Max sem subprocesso nem overhead de preset. Contudo, vale adotar em clean-room: (1) o achatamento de combinadores raiz (`anyOf`/`oneOf`/`allOf`) com nota de restricao para compatibilidade de schemas MCP/Anthropic (`src/mcp-server.ts:108-137`), (2) o detector de mensagens efemeras que invalidam prompt cache entre turnos (`src/index.ts:234-264`), e (3) manter a arquitetura documentada como plano de contingencia caso a Anthropic restrinja clientes OAuth fora do Agent SDK.
