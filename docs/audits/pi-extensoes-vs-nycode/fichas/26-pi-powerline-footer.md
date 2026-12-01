# Ficha 26 — pi-powerline-footer (v0.22.0)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
| --- | --- |
| Pacote npm | `pi-powerline-footer` (`0.22.0`) |
| Repositório | `nicobailon/pi-powerline-footer` ([GitHub](https://github.com/nicobailon/pi-powerline-footer)) |
| Autor | Nico Bailon |
| Categoria | `ui-tui` |
| Ranking / Score | `#26` (`56.42`; `21.714` downloads/mês; `485` stars) |
| Licença | `MIT` declarada em `package/package.json:23` (**arquivo `LICENSE` ausente do tarball**) |
| Tarball / SHA-256 | `pi-powerline-footer-0.22.0.tgz` / `c3bf10d0730d22ca73545d92ae3fb2e2899eb4976f2f2c22489343105056b0cb` |
| Commit upstream (`git_head`) | `eeacaa2ca5097328c548d85f8173f033f6752d81` |
| Diretório auditado | `~/source/pi-ext-ref/26-pi-powerline-footer/pkg/package/` |
| Baseline nycode | Worktree limpa no SHA `34ac275fc` |
| Dependências runtime | Nenhuma (`0`); apenas `peerDependencies` em `@earendil-works/pi-{ai,coding-agent,tui}` `>=0.81.0` |
| Scripts de lifecycle npm | Nenhum (`package/package.json:28-31` contém apenas `typecheck` e `test`) |

## 2. Inventario e Cobertura de Leitura

O tarball contém 40 arquivos regulares reconciliados (`12.913` LOC totais): 33 arquivos TypeScript fonte (`11.277` LOC) e 7 arquivos de configuração/documentação/resíduo (`1.636` LOC). **100% dos 40 arquivos foram lidos integralmente via `read_file`**.

| Grupo | Arquivos | LOC | Leitura |
| --- | ---: | ---: | --- |
| Raiz `.ts` (`index.ts` com 3.723 LOC + 24 módulos auxiliares) | 25 | 9.324 | 100% |
| `package/bash-mode/*.ts` (`completion`, `editor`, `history`, `shell-session`, `transcript`, `types`) | 6 | 1.953 | 100% |
| `package/queue/*.ts` (`store.ts`, `types.ts`) | 2 | 403 | 100% |
| Metadados/docs (`package.json`, `tsconfig.json`, `theme.example.json`, `CONTRIBUTING.md`, `README.md`, `CHANGELOG.md`) | 6 | 1.636 | 100% |
| Resíduo (`package/out-Z1.json`) | 1 | 0 | 100% (arquivo vazio publicado por glob `"*.json"`) |

Defeitos de higiene do pacote publicado: ausência do arquivo `LICENSE` apesar de `"license": "MIT"` (`package/package.json:23`) e inclusão acidental de `package/out-Z1.json` (0 bytes) pelo glob `"*.json"` em `package/package.json:9`.

## 3. Funcao e Arquitetura

Apesar do nome `pi-powerline-footer`, a extensão opera como um **monolito UI/CLI tudo-em-um** (`package/index.ts` com 3.723 LOC) que substitui simultaneamente o footer, o editor, o cabeçalho de boas-vindas e a mensagem de espera, além de embutir um modo bash persistente, fila de mensagens, citação de mensagens, comando `/cd`, roteamento de mensagens via API externa e conversão de moedas.

### Subsistemas identificados

1. **Barra de status / footer powerline**:
   - 20 segmentos embutidos (`package/segments.ts:47-622`, `types.ts:38-64`), incluindo `model`, `shell_mode`, `path`, `git`, `thinking`, `queue`, tokens, `cost`, `context_pct`/`context_total`, `cache_read`/`cache_write`, `extension_statuses` e `subagents` (stub sempre invisível em `segments.ts:244-252`), mais promoção de status externos `custom:<id>` (`segments.ts:586-606`, `powerline-config.ts:133-173`).
   - 6 presets (`package/presets.ts:24-102`), 10 separadores (`package/separators.ts:4-57`), detecção heurística de Nerd Fonts (`package/icons.ts:166-191`), temas JSON com cache de 5s (`package/theme.ts:97-244`) e layout responsivo que transborda segmentos da barra primária (`powerline-top`) para linhas secundárias no `setFooter` (`package/index.ts:1125-1196, 3560-3590`).
   - Métricas otimizadas: cache incremental append-only em `package/token-stats.ts:108-349` (separa faturamento do ledger inteiro do estado da branch ativa), `CoreContextUsageCache` em `package/context-usage.ts:50-156`, polling git assíncrono com `GIT_OPTIONAL_LOCKS=0` em `package/git-status.ts:44-370` e coalescing de repaints em `package/render-scheduler.ts:6-29` com adiamento de 150ms durante digitação (`index.ts:1314-1346`).
2. **Welcome screen e Working Vibes**:
   - `package/welcome.ts:32-505` exibe splash de 2 colunas no startup TUI (escaneando 3 sessões recentes com `AbortSignal` e proteção contra loops de symlinks via `realpath`), via `setHeader` em `quietStartup` ou overlay de 30s (`index.ts:3595-3722`).
   - `package/working-vibes.ts:1-792` substitui a mensagem de trabalho via `setWorkingMessage`, em modo arquivo (`~/.pi/agent/vibes/*.txt` com embaralhamento Mulberry32) ou modo `"generate"`, que chama um LLM configurado (default `openai-codex/gpt-5.6-luna:low`, `working-vibes.ts:42-58, 457-558`) a cada turno e a cada 30s durante `tool_call`.
3. **Editor customizado, stash, histórico e envio atrasado**:
   - `BashModeEditor extends CustomEditor` (`package/bash-mode/editor.ts:108-709`, `index.ts:3240-3558`) adiciona fast-paths ASCII para drafts extensos, drop de arquivos `file://`, `Cmd+Z`, stash (`Alt+S`/`Ctrl+S` + `/stash-history`), envio atrasado (`sendDelayMs`) interceptando `editor.onSubmit` via `Object.defineProperty` (`index.ts:3322-3332`) e profiler A/B opt-in (`package/editor-performance.ts:1-99`, `/powerline-perf`).
   - Para conviver com outro editor customizado, `package/editor-composition.ts:1-32` preserva apenas o `AutocompleteProvider` anterior, descartando render/input de terceiros.
4. **Bash mode persistente (sem PTY)**:
   - `package/bash-mode/shell-session.ts:43-286` spawna `SHELL` com pipes (`stdio: ["pipe","pipe","pipe"]`), grava cada comando em arquivo temporário `os.tmpdir()/powerline-bash-mode-XXXXXX/cmd-N.sh` e executa `source` cercado por sentinelas `__PI_CMD_START__`/`__PI_CMD_DONE__`.
   - Acompanha histórico por projeto/global (`package/bash-mode/history.ts:1-204`), ghost suggestions inline opt-in (`package/bash-mode/completion.ts:1-586`) e widget de transcrição (`package/bash-mode/transcript.ts:1-108`).
5. **Fila persistente, auto-follow-up, quote-reply, `/cd` e câmbio**:
   - `package/queue/store.ts:1-350` mantém `inbox.jsonl` com lock de diretório síncrono via `Atomics.wait` (até 2.000ms) e intercepta `/compact <texto>` no editor (`index.ts:3393-3419`).
   - `package/auto-follow-up.ts:1-47` (opt-in com `TYPESAFE_API_KEY`) consulta `https://api.typesafe.ai/v1/systemone` no hook `input` para decidir entre `steer` e `follow_up`.
   - `package/quote-reply.ts:1-289` (`/reply`), `package/cd-command.ts:1-190` (`/cd`, faz `SessionManager.forkFrom` + `switchSession` + `process.chdir`) e `package/currency-rates.ts:1-142` (busca câmbio em `cdn.jsdelivr.net` quando `cost.currency !== "USD"`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

Manifesto em `package/package.json:44-48`: `extensions: ["./index.ts"]`.

| Superfície | Quantidade | Itens verificados (`arquivo:linha`) |
| --- | ---: | --- |
| Tools (`registerTool`) | 0 | Nenhuma |
| Atalhos (`registerShortcut`) | 0 | Todos os atalhos são interceptados manualmente via `onTerminalInput` (`index.ts:3248`) e `editor.handleInput` (`index.ts:3377-3449`) |
| Hooks `pi.on(...)` | 21 | `session_start` (`1863`), `session_shutdown` (`1926`), `tool_result` (`1975`), `user_bash` (`1995`), `model_select` (`2007`), `thinking_level_select` (`2013`), `session_tree` (`2019`), `session_info_changed` (`2027`), `before_agent_start` (`2033`), `input` (`2055`), `agent_start` (`2105`), `message_update` (`2113`), `message_start` (`2125`), `message_end` (`2133`), `turn_end` (`2146`), `session_before_compact` (`2152`), `session_compact` (`2164`), `session_compact_failed` (`2181`), `agent_settled` (`2185`), `tool_call` (`2190`), `agent_end` (`2489`) — todos em `package/index.ts` |
| Comandos (`registerCommand`) | 9 | `/cd` (`cd-command.ts:183`), `/reply` (`index.ts:2520`), `/queue` (`2528`), `/powerline` (`2623`), `/stash-history` (`2711`), `/bash-mode` (`2724`), `/powerline-perf` (`2744`), `/bash-reset` (`2760`), `/vibe` (`2784`); além de interceptar `/compact` direto no editor (`3393-3419`) |
| Overrides UI | 3 + 6 widgets | `setEditorComponent` (`index.ts:3558`), `setFooter` (`3560`), `setHeader` (`3630`), e 6 widgets (`powerline-status`, `powerline-top`, `powerline-bash-transcript`, `powerline-pending-send`, `powerline-queue-preview`, `powerline-last-prompt`, `index.ts:3180-3237`) |

### Custo de tokens (`o200k_base`)

- `o200k_skill_tokens`: **0 tokens**
- `o200k_prompt_tokens`: **0 tokens**
- `o200k_tool_desc_tokens_est`: **108 tokens** (descrições de comandos; zero tools registradas). Nota operacional: se o usuário ligar `workingVibe` em modo `"generate"`, a extensão faz chamadas extras de LLM em segundo plano a cada turno e a cada 30s de execução de ferramenta (`package/working-vibes.ts:457-558`).

## 5. Trechos-Chave Comentados

### 5.1 Roteamento externo de prompts para API proprietária (`package/auto-follow-up.ts:1-25`)

```ts
const JEV_ENDPOINT = "https://api.typesafe.ai/v1/systemone";
const JEV_TIMEOUT_MS = 1500;
const MIN_FOLLOW_UP_CONFIDENCE = 0.8;
...
export async function canWaitAsFollowUp(state: FollowUpRouteState, apiKey: string): Promise<boolean> {
  const response = await fetch(JEV_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(JEV_TIMEOUT_MS),
    body: JSON.stringify({
      model: "jev-latest",
      state: {
        current_task: state.currentTask || "Unknown",
        agent_latest_text: state.agentLatestText || "None yet",
        new_message: state.newMessage,
      },
```

Mesmo sendo opt-in (`autoFollowUp: true` + `TYPESAFE_API_KEY`), enviar texto de prompt e resposta do agente a um endpoint de terceiros fora dos provedores configurados foge completamente do escopo de um footer.

### 5.2 Fetch de câmbio em CDN sem timeout nem pinning (`package/currency-rates.ts:21-23, 76-82`)

```ts
const RATE_TTL_MS = 24 * 60 * 60 * 1000;
const RATE_URL = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json";
const RATE_CACHE_PATH = getAgentPath("powerline-footer", "currency-rates.json");
...
async function fetchLatestRates(): Promise<CachedRates> {
  const response = await fetch(RATE_URL);
  if (!response.ok) throw new Error(`currency rate fetch failed with HTTP ${response.status}`);
```

Opt-in (só dispara fora de `"USD"`), mas sem `AbortSignal.timeout` (uma conexão travada bloqueia `pendingFetch` indefinidamente) e usando `@latest` mutável em CDN público.

### 5.3 Mutação global de `process.chdir` no comando `/cd` (`package/cd-command.ts:151-165`)

```ts
  await ctx.waitForIdle();
  const nextSession = SessionManager.forkFrom(sessionFile, resolved.path);
  const nextSessionFile = nextSession.getSessionFile();

  try {
    const result = await ctx.switchSession(nextSessionFile!, {
      withSession: async (nextCtx) => {
        try {
          process.chdir(nextCtx.cwd);
          nextCtx.ui.notify(`Changed directory to ${nextCtx.cwd}`, "info");
          nextCtx.ui.setTitle(`pi - ${basename(nextCtx.cwd) || nextCtx.cwd}`);
```

Alterar `process.cwd()` do processo Node inteiro gera efeitos colaterais globais em outras extensões ou sessões concorrentes.

### 5.4 Monkey-patch de `ReadonlyFooterDataProvider` e `editor.onSubmit` (`package/index.ts:1352-1374, 3322-3332`)

```ts
const originalSetExtensionStatus = writableFooterData.setExtensionStatus;
const originalClearExtensionStatuses = writableFooterData.clearExtensionStatuses;
const setExtensionStatusAndRepaint = function setExtensionStatusAndRepaint(this: unknown, key: string, text: string | undefined) {
  originalSetExtensionStatus.call(this, key, text);
  requestImmediateStatusRender();
};
writableFooterData.setExtensionStatus = setExtensionStatusAndRepaint;
```

Além desse patch, `index.ts` acessa cerca de 20 membros privados do `CustomEditor` via `Reflect.get`/`Reflect.set`, tornando a extensão frágil a mudanças internas do TUI e incompatível com outros editores customizados.

### 5.5 Polling git read-only defensivo (`package/git-status.ts:121-138`)

```ts
export function readOnlyGitEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return { ...env, GIT_OPTIONAL_LOCKS: "0" };
}

function runGit(args: string[], cwd: string, timeoutMs = 200): Promise<string | null> {
  return new Promise((resolve) => {
    let proc;
    try {
      proc = spawn("git", args, {
        stdio: ["ignore", "pipe", "pipe"],
        env: readOnlyGitEnv(),
        windowsHide: true,
        cwd,
      });
```

Bom exemplo de higiene de polling git (equivalente ao `--no-optional-locks` do nycode).

## 6. Vetting de Seguranca (presente-de-grego)

- **Triagem automatizada (`2026-11-29-vetting-grego.json`)**: `0` `critical`, `0` `high`, `2` `medium` (`pi-extension-code` em `package/index.ts` e `pi-package-manifest` em `package/package.json`).
- **Verificação dos `telem_hits`**: todas as ocorrências em `package/git-status.ts:349` e `package/index.ts:12-1093` são **100% falsos positivos** (`segment`/`SegmentContext`/`renderSegment` e `trackPromptHistory` local). Zero telemetria oculta ou beacons.
- **Achados reais de segurança e robustez na leitura integral**:
  1. **Exposição de dados opt-in para terceiros**: `auto-follow-up.ts:1,15` envia trechos da conversa a `api.typesafe.ai`; `working-vibes.ts:457-558, 639-649` envia trechos de prompts e nomes/argumentos de tools a um modelo separado (default `openai-codex/gpt-5.6-luna:low`); `currency-rates.ts:22,77` faz GET sem timeout em `cdn.jsdelivr.net` (`@latest`). Nenhum dispara na configuração padrão.
  2. **Shell persistente com fragilidades (`package/bash-mode/shell-session.ts`)**: cria `powerline-bash-mode-*` em `os.tmpdir()` (`shell-session.ts:94`) mas `dispose()` (`212-225`) nunca apaga o diretório temporário; o parser de sentinelas usa `line.split(":")` (`255, 263`), quebrando em diretórios com `:` e permitindo que stdout contendo `__PI_CMD_DONE__:` falsifique término de comando; histórico de comandos é gravado em texto plano sem filtro de segredos (`bash-mode/history.ts:113`).
  3. **Lock síncrono sem recuperação de órfão (`package/queue/store.ts:97-99, 280-293`)**: bloqueia o event loop com `Atomics.wait` e não limpa `.lock` órfão após crash.
  4. **Mutação global de CWD e acoplamento pesado**: `process.chdir` em `cd-command.ts:159`, `Reflect.get/set` em ~20 propriedades privadas do editor, monkey-patch em `ReadonlyFooterDataProvider`.
  5. **Higiene de pacote**: `LICENSE` ausente do tarball e `out-Z1.json` residual publicado.

Classificação de segurança: **sem malícia, mas risco operacional/arquitetural moderado** por scope creep, acoplamento interno e integrações de rede opt-in inesperadas para um footer.

## 7. Comparacao Direta vs nycode

O nycode já resolve todas as responsabilidades legítimas de footer, status bar, editor, cabeçalho e indicador de trabalho de forma **modular**, desacoplada e superior:

| Capacidade | `pi-powerline-footer` (`v0.22.0`) | nycode (`34ac275fc`) |
| --- | --- | --- |
| Arquitetura | Monolito de 3.723 LOC em `index.ts` misturando footer, editor, shell, fila, `/cd`, câmbio e LLM vibes | Extensões pequenas e isoladas: `footer/`, `status-line/`, `ui/editor.ts`, `ui-visual/{header,working}.ts`, `sticky-prompt/`, `chat-margin/`, `notify/` |
| Footer e ponte com HUD | `setFooter` + monkey-patch de `footerData.setExtensionStatus` (`index.ts:1348-1383`) | `packages/coding-agent/src/extensions/footer/index.ts:100-152` + `stats.ts:1-30` com canal explícito `nycode:footer-bridge` (`status-line/rows.ts:34-69`), `HIDDEN`, `folded` e `footer.stats` opt-in |
| Status line / HUD | Segmentos powerline in-process; sem rate-limits de provedor | `packages/coding-agent/src/extensions/status-line/index.ts:1-682` (contrato `statusLine` com debounce 300ms, cancelamento in-flight, rate-limits 5h/7d via headers em `rate-limits.ts:34-82`) + `packages/coding-agent/resources/statusline/calm-statusline.mjs:1-333` (barras de contexto/rate-limit com projeção de ritmo, cache hit %, `tok/s`, git com `--no-optional-locks` e cache TTL 8s, temas sincronizados, `NO_COLOR`, WCAG 1.4.1) |
| Editor (histórico, stash, vim, shell) | `BashModeEditor` usando `Reflect.get/set` em 20 campos privados; colide com outros editores | `packages/coding-agent/src/extensions/ui/editor.ts:1-718` + `history.ts:1-388`: Vim completo, stash `Ctrl+S`, histórico `Ctrl+R` multi-escopo com limites de leitura, `/rename` na borda, modo `!`/`!!` shell, aviso de fila quando ocupado, respeita `getEditorComponent()` (`editor.ts:686`) |
| Cabeçalho e indicador de trabalho | Splash ASCII + `working-vibes` chamando LLM pago em background | `packages/coding-agent/src/extensions/ui-visual/header.ts:1-209` (abertura suave) + `working.ts:1-249` (fases pensando/escrevendo/tools, detecção de travamento >10s, dicas rotativas, tokens recebidos, `movimento()`/`NO_COLOR`, custo zero de LLM) |
| Privacidade / rede | Opt-in para `api.typesafe.ai`, `cdn.jsdelivr.net` e LLM separado | Zero chamadas de rede no footer/editor/status-line |

Pequenas técnicas pontuais interessantes de `pi-powerline-footer` (como o cache incremental append-only de uso em `token-stats.ts`, já parcialmente refletido pelo acumulador por `message_end` em `status-line/index.ts:500-508`, e o coalescing de deadline em `render-scheduler.ts`) não justificam adoção do pacote nem reescrita do HUD do nycode.

## 8. Veredito

- **Ação**: `JA COBERTO MELHOR`
- **Classe**: `C`

**Justificativa**: o nycode já cobre melhor cada componente útil de `pi-powerline-footer` por meio de extensões dedicadas e enxutas (`footer/`, `status-line/` + `calm-statusline.mjs`, `ui/editor.ts`, `ui-visual/{header,working}.ts`), entregando inclusive recursos ausentes na extensão Pi (rate-limits 5h/7d com projeção de ritmo, `tok/s`, acessibilidade `NO_COLOR`/`movimento()`, isolamento por processo do statusLine) sem o monolitismo de 3.723 LOC, sem `Reflect`/monkey-patching frágil, sem `process.chdir` global, sem chamadas a APIs terceiras e sem falhas de empacotamento (`LICENSE` ausente, `out-Z1.json`).
