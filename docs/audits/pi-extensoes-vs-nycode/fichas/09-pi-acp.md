# Ficha 09 — pi-acp (0.0.35)

## 1. Metadados e Rastreabilidade

- **Slug de auditoria:** `09-pi-acp`
- **Pacote npm:** `pi-acp` v`0.0.35`
- **Repositorio:** <https://github.com/svkozak/pi-acp>
- **Autor:** Sergii Kozak (`svkozak`)
- **Licenca:** MIT (`package/LICENSE:1-21` e `package/package.json:5`)
- **Categoria na auditoria:** `provedores-auth` (selecao: `top30`, rank 9, score 68.57)
- **Metricas de ecossistema (2026-11-29):** 1.342.815 downloads/mes, 799 stars, 226 forks, 14 commits/90d, ultimo push `2026-11-21T02:38:25Z`
- **Artefato auditado:** `~/source/pi-ext-ref/09-pi-acp/pkg/package/`
- **Tarball / integridade:** <https://registry.npmjs.org/pi-acp/-/pi-acp-0.0.35.tgz> (SHA-1 `6d5f9de50f680356145a15e33e819523241eb264`, git HEAD `41fb17a54f4599a0ca4723887cce0f40aaea325a`, tag `v0.0.35`)
- **Base Nycode comparada:** SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

O tarball publicado contem 5 arquivos (sem `src/`; bundle tsup ESM com sourcemap inline em `dist/index.js.map`):

| Arquivo | Linhas | Bytes | Leitura |
| --- | ---: | ---: | --- |
| `package/package.json` | 64 | 1.508 | 100% (L1-L64) |
| `package/LICENSE` | 21 | 1.069 | 100% (L1-L21) |
| `package/README.md` | 209 | 7.960 | 100% (L1-L209) |
| `package/dist/index.js` | 3.164 | 108.213 | 100% (L1-L3164) |
| `package/dist/index.js.map` | 1 | 219.874 | Metadado de build (bundle lido 100%) |

**Cobertura efetiva:** 100% do codigo executavel, manifesto, licenca e documentacao lidos integralmente.

## 3. Funcao e Arquitetura

`pi-acp` nao e uma extensao carregada in-process pelo Pi (nao possui campo `pi` em `package/package.json:1-64`). Trata-se de um binario CLI standalone (`bin["pi-acp"] = "dist/index.js"`, `package/package.json:29-31`) que atua como adaptador **servidor ACP** (Agent Client Protocol, JSON-RPC 2.0 NDJSON sobre stdio) para expor o `pi` a editores compatíveis com ACP, com foco no Zed (`package/README.md:5-9`).

A arquitetura do bundle `package/dist/index.js` divide-se em dois blocos:

1. **Wrapper de subprocesso RPC (`src/pi-rpc/*`, `dist/index.js:54-347`):**
   - `PiRpcProcess.spawn` (`dist/index.js:129-183`) inicia `pi --mode rpc --no-themes` (ou `PI_ACP_PI_COMMAND`, `dist/index.js:2089`) via `spawn` (ou `cross-spawn` para `.cmd`/`.bat` no Windows, `dist/index.js:67-71, 133`).
   - Multiplexa comandos NDJSON por `id` (`crypto.randomUUID()`, `dist/index.js:293-331`) com timeout opcional (`SESSION_STATS_TIMEOUT_MS = 1000`, `dist/index.js:93`), separando respostas `{ type: "response" }` de eventos assincronos (`dist/index.js:112-117`) e capturando linhas nao-JSON iniciais como `preludeLines` (`dist/index.js:107-111`).
2. **Servidor ACP e camada de traducao (`src/acp/*`, `dist/index.js:11-53, 349-3098`):**
   - `AgentSideConnection` sobre `ndJsonStream(input, output)` em stdio (`dist/index.js:3118-3141`).
   - `PiAcpAgent` (`dist/index.js:1958-2795`) implementa `initialize`, `newSession`, `loadSession`, `listSessions`, `deleteSession`, `prompt`, `cancel`, `setSessionMode`, `setSessionConfigOption` e `unstable_setSessionModel`.
   - `SessionStore` (`dist/index.js:411-436`) persiste o mapa `sessionId -> { cwd, sessionFile }` em `~/.pi/pi-acp/session-map.json` (`dist/index.js:384-389`), complementado por varredura direta dos `.jsonl` em `~/.pi/agent/sessions` (ou `sessionDir` configurado) em `pi-sessions.ts` (`dist/index.js:1547-1802`).
   - `PiAcpSession` (`dist/index.js:813-1427`) traduz eventos do `pi --mode rpc` em notificacoes ACP `session/update`:
     - `text_delta` -> `agent_message_chunk` e `thinking_delta` -> `agent_thought_chunk` (`dist/index.js:1076-1091`).
     - `toolcall_*` e `tool_execution_*` -> `tool_call` / `tool_call_update` com maquina de estado monotonica (`pending -> in_progress -> completed`, `dist/index.js:831-834, 1111-1143`) para impedir regressao visual por deltas atrasados.
     - Snapshots pre-edicao em memoria (`fileSnapshots`) no `tool_execution_start` de `edit`/`write` para inferir numero de linha 1-based (`findUniqueLineNumber`, `dist/index.js:653-664, 1179-1184`) e emitir diff estruturado ACP `{ type: "diff", path, oldText, newText }` no `tool_execution_end` (`dist/index.js:1249-1269`).
     - Streaming incremental de `bash` usando `_meta.terminal_info`, `_meta.terminal_output` (via delta de prefixo `bashOutputDelta`, `dist/index.js:592-594, 1018-1032`) e `_meta.terminal_exit`.
     - Ponte de `extension_ui_request` (`select` e `confirm`) para `conn.requestPermission` (`dist/index.js:1347-1426`); `input`/`editor` sao cancelados com aviso textual (`dist/index.js:1361-1371`).
     - Fila client-side de prompts (`turnQueue`, `dist/index.js:876-898`) e encerramento de turno somente em `agent_settled` (`dist/index.js:835-838, 1339-1342`) apos publicar `usage_update` via `get_session_stats` (`dist/index.js:975-990`).
     - Fluxo `--terminal-login` (`dist/index.js:12-47, 3101-3117`) para o ACP Registry abrir `pi` interativo no terminal quando faltam credenciais (`RequestError.authRequired`, `dist/index.js:351-375, 2119-2132`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

Por ser um adaptador externo via processo RPC (nao uma extensao Pi), nao registra hooks, tools nem comandos dentro do runtime Pi:

- **Manifesto `pi`:** ausente (`package/package.json:1-64`).
- **Hooks Pi registrados:** 0.
- **Tools registradas:** 0.
- **Comandos slash expostos no cliente ACP (`dist/index.js:1906-1946, 2200-2557`):** 8 comandos embutidos interceptados no adaptador (`/compact`, `/autocompact`, `/export`, `/session`, `/name`, `/steering`, `/follow-up`, `/changelog`), mais prompts Markdown carregados de `~/.pi/agent/prompts` e `<cwd>/.pi/prompts` (`dist/index.js:495-502`), mais comandos de `get_commands` do RPC (filtrando `source === "extension"`, `dist/index.js:1877-1896`).
- **Dependencias de runtime (`package/package.json:47-51`):** `@agentclientprotocol/sdk`, `cross-spawn`, `zod`.
- **Custo de tokens `o200k_base` no contexto do modelo:**
  - Prompt/system injection: **0 tokens** (`o200k_prompt_tokens = 0`).
  - Documentos auxiliares carregados no modelo: **0 tokens** (`o200k_skill_tokens = 0`).
  - Descricoes de tools: **0 tokens** injetados no modelo (a metrica automatizada estimou 99 tokens por literais internos do bundle, mas nenhuma tool e registrada no agente).
  - Nota operacional: o bloco `startupInfo` (`dist/index.js:2969-3083`) e enviado apenas como `agent_message_chunk` ao cliente ACP (UI do editor), sem entrar no historico do modelo.

## 5. Trechos-Chave Comentados

1. **Acoplamento a `agent_settled` e publicacao de contexto antes de fechar o turno (`package/dist/index.js:975-990, 1339-1342`):**

```js
  async publishContextUsage() {
    try {
      if (typeof this.proc.getSessionStats === "function") {
        const update = toUsageUpdate(await this.proc.getSessionStats(SESSION_STATS_TIMEOUT_MS));
        if (update) this.emit(update);
      }
    } catch {
    }
    await this.flushEmits();
  }
  async settleTurn() {
    await this.publishContextUsage();
    const reason = this.cancelRequested ? "cancelled" : "end_turn";
    this.pendingTurn?.resolve(reason);
```

Evita encerrar `session/prompt` prematuramente durante `auto_retry` ou `auto_compaction`, garantindo ordem de entrega dos `session/update` via cadeia `lastEmit` (`dist/index.js:958-969`).

### 5.2 Snapshot pre-edicao para diff estruturado ACP e linha 1-based (`package/dist/index.js:1169-1190, 1249-1269`)

```js
        const isFileMutation = toolName === "edit" || toolName === "write";
        let snapshotOldText;
        if (isFileMutation) {
          this.fileMutationToolCallIds.add(toolCallId);
          const p = getToolPath(args);
          if (p) {
            try {
              const abs = isAbsolute(p) ? p : resolvePath(this.cwd, p);
              snapshotOldText = readFileSync3(abs, "utf8");
              this.fileSnapshots.set(toolCallId, { path: p, oldText: snapshotOldText });
```

Solução engenhosa para clientes ACP como Zed exibirem diff nativo sem protocolo proprio no RPC, mas tem race condition intrinseca se duas mutacoes tocarem o mesmo arquivo e faz leitura sincrona do disco inteiro (`readFileSync`).

### 5.3 Ponte de UI de extensoes Pi (`select`/`confirm`) para `requestPermission` ACP (`package/dist/index.js:1383-1426`)

```js
    const permissionOptions = options.map((name, index2) => ({
      optionId: `${CHOICE_OPTION_PREFIX}${index2}`,
      name,
      kind: "allow_once"
    }));
    const selected = await this.requestExtensionPermission(id, ev, permissionOptions);
```

Mapeia dialogos `extension_ui_request` do modo RPC para opcoes de permissao ACP com fallback fail-closed (`cancelled: true`) em caso de erro ou metodo nao suportado (`input`/`editor`).

### 5.4 Chamada sincrona a `npm view` na abertura de toda sessao (`package/dist/index.js:2142-2148, 2949-2968`)

```js
function buildUpdateNotice() {
  try {
    const piVersion = spawnSync("pi", ["--version"], { encoding: "utf-8" });
    ...
    const latestRes = spawnSync("npm", ["view", "@earendil-works/pi-coding-agent", "version"], {
      encoding: "utf-8",
      timeout: 800
    });
```

Executa `spawnSync("npm", ["view", ...])` bloqueando o event loop por ate 800 ms em cada `newSession`, mesmo quando `quietStartup: true`, gerando trafego de rede inesperado para o registry npm.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado automatizado (`docs/audits/pi-extensoes-vs-nycode/dados/2026-11-29-vetting-grego.json`): exit code 1, 1 achado `high`:

- **`npm-lifecycle-script` (`high`, `package/package.json:44`):** `"prepack": "npm run build"`. Roda apenas em `npm pack`/publish ou instalacao direta de repositorio git, nao na instalacao de tarball do registry npm. Risco real: baixo.

Achados da auditoria manual (nao capturados pelo scanner estatico):

- **Trafego de rede silencioso e bloqueante por sessao (`dist/index.js:2957-2960`):** `buildUpdateNotice()` dispara `spawnSync("npm", ["view", "@earendil-works/pi-coding-agent", "version"])` em toda `newSession`, sem respeitar modo offline (`NYCODE_OFFLINE`).
- **Execucao de subprocessos (`spawn`/`crossSpawn`/`spawnSync`):**
  - `dist/index.js:133-138`: spawn de `pi --mode rpc --no-themes` com `PI_ACP_PI_COMMAND` (controlado pelo ambiente do usuario/editor).
  - `dist/index.js:2375, 2386`: `which pi` / `npm root -g` sob demanda em `/changelog`.
  - `dist/index.js:2951, 2973`: `pi --version` hardcoded (ignora `PI_ACP_PI_COMMAND`).
  - `dist/index.js:3104`: `spawnSync(cmd, [], { shell: shouldUseShellForPiCommand(cmd) })` em `--terminal-login` (usa `shell: true` apenas para `.cmd`/`.bat` no Windows).
- **Exclusao de arquivos de sessao (`dist/index.js:1977, 2750`):** `unlinkSync(sessionFile)` em `cleanupFailedNewSession` e `deleteSession`; opera sobre caminhos resolvidos pelo mapa de sessoes ou diretorio de sessoes do Pi.
- **Ausencia de sandbox ACP:** nao delega `fs/*` nem `terminal/*` ao cliente; todas as tools rodam com privilegios do processo `pi` filho (`package/README.md:201`).
- **Nenhum `eval`, nenhuma exfiltracao de credenciais, nenhuma telemetria oculta.**

## 7. Comparacao Direta vs Nycode

| Dimensao | `pi-acp` (0.0.35) | `nycode` (SHA `34ac275fc`) |
| --- | --- | --- |
| Papel no protocolo ACP | **Servidor ACP** (expoe o agente para editores como Zed/JetBrains) | Nao possui modo servidor ACP nativo; possui apenas cliente ACP externo local (`~/.nycode/agent/packages/antigravity-acp`, `package.json:1-68`) |
| Protocolo headless nativo | Consome `pi --mode rpc` via subprocesso (`dist/index.js:131`) | Possui `--mode rpc` completo in-process (`packages/coding-agent/src/modes/rpc/rpc-mode.ts:55-200` e `rpc-client.ts`) |
| Bridges de UI de extensoes | Traduz `extension_ui_request` (`select`/`confirm`) para ACP `requestPermission` (`dist/index.js:1347-1426`) | Emite `extension_ui_request` no modo RPC (`packages/coding-agent/src/modes/rpc/rpc-mode.ts:134-166`), sem adaptador ACP |
| Diff estruturado de edicoes | Snapshot sincrono em disco antes/depois de `edit`/`write` (`dist/index.js:1169-1269`) | `edit` ja calcula `details.diff` e `details.patch` antes de gravar (`packages/coding-agent/src/core/tools/edit.ts:194, 211`, `edit-diff.ts:589-626`) |
| Higiene de rede / offline | Chama `npm view` sincrono em cada `newSession` (`dist/index.js:2957`) | Respeita `NYCODE_OFFLINE` e isola acessos de rede |
| Suporte a comandos de extensoes | Exclui `source === "extension"` (`dist/index.js:1879, 1887`) | Comandos e extensoes integrados no runtime de sessao |

O `nycode` nao possui adaptador ou modo servidor ACP (`--mode acp`) para rodar como agente externo dentro de editores ACP (Zed, JetBrains, etc.). Como o `nycode` ja tem `AgentSessionRuntime` e `--mode rpc` in-process, um eventual modo `--mode acp` nativo no `nycode` seria arquiteturalmente superior ao `pi-acp`: eliminaria o salto de subprocesso, reaproveitaria diretamente `details.diff`/`details.patch` de `edit.ts` sem race condition de snapshot em disco, exporia comandos de extensoes e nao faria `npm view` sincrono.

## 8. Veredito

- **Acao:** `ADICIONAR capacidade`
- **Classe:** `B`
- **Justificativa:** O `nycode` hoje nao pode ser plugado como agente externo em editores ACP (Zed, JetBrains). O `pi-acp` prova a demanda (1,34M downloads/mes, rank 9) e traz padroes uteis de traducao ACP (estado monotonico de `tool_call`, `agent_settled` antes de resolver `session/prompt`, `usage_update`, ponte de `select`/`confirm` para `requestPermission`, `terminal-auth`). Entretanto, nao vale adotar o codigo do `pi-acp` como wrapper de subprocesso acoplado a caminhos `~/.pi` e com `npm view` sincrono: caso suporte a editores ACP entre no roadmap, implementar `--mode acp` nativo (clean-room) diretamente sobre `AgentSessionRuntime` em `packages/coding-agent/src/modes/`.
