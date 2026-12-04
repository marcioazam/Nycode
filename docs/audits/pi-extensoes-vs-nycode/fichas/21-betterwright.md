# Ficha 21 — betterwright (v2.9.1)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
| --- | --- |
| Pacote npm | `betterwright` (`2.9.1`) |
| Repositório | `BetterWright/betterwright` ([GitHub](https://github.com/BetterWright/betterwright)) |
| Autor | The BetterWright Project and contributors |
| Categoria | `browser` |
| Ranking / Score | `#21` (`59.05`; `35.375` downloads/mês; `357` stars) |
| Licença | `MIT` (`package/package.json:162`, `package/LICENSE:1-21`); dependência runtime `@ghostery/adblocker-playwright` usa licença **MPL-2.0** |
| Tarball / SHA-256 | `betterwright-2.9.1.tgz` / `fce1a0cb3289c642619d143dbaf4ff70645d2405a61e99a691541a2427e449f6` |
| Commit upstream (`git_head`) | `7aee003e7b627e292f852963b4ae40b569f41e21` |
| Diretório auditado | `~/source/pi-ext-ref/21-betterwright/pkg/package/` |
| Baseline Nycode | Worktree limpa no SHA `34ac275fc` |
| Dependências runtime | `@ghostery/adblocker-playwright` (`2.18.2`), `playwright-core` (`1.61.1`), `tldts` (`7.4.9`); `optionalDependencies`: `ws` (`8.21.0`), `patchright-core` (`1.61.1`), `rookie-cookies` (`0.6.0`) (`package/package.json:131-135, 183-187`) |
| Scripts de lifecycle npm | Nenhum script de install (`package/package.json:101-118` tem apenas `prepublishOnly` e scripts de dev); `engines.bun: ">=1.4.0"` (`119-121`) |

## 2. Inventario e Cobertura de Leitura

O tarball contém 187 arquivos regulares reconciliados (`58.957` LOC totais): 111 arquivos JS compilados (`dist/bin/` + `dist/src/`), 22 declarações `types/*.d.ts`, 8 arquivos de instruções/habilidades (`SKILL.md` + 7 em `package/skills/`), 33 documentos em `docs/`, 9 arquivos raiz e 4 exemplos. Foram lidos **100% na íntegra 71 arquivos centrais (~37.650 LOC)** cobrindo todo o núcleo executável, extensão Pi, prompts/instruções, segurança, vault, cookies, CAPTCHA, proxy, worker, daemon, auth, live-view e local-ai; os 116 arquivos auxiliares/docs/tipos restantes (~21.307 LOC) foram mapeados por inventário, cabeçalho e exports.

| Grupo | Arquivos | Cobertura |
| --- | ---: | --- |
| Raiz (`package.json`, `LICENSE`, `NOTICE.md`, `SECURITY.md`, `README.md`, `SKILL.md`) | 6 | 100% lidos integralmente (`621` LOC) |
| Guias em `package/skills/*/SKILL.md` (`1password`, `bitwarden`, `browser-console`, `checkout-verification`, `credential-manager`, `full-stack-e2e-review`, `github`) | 7 | 100% lidos integralmente (`404` LOC) |
| Núcleo `package/dist/src/*.js` (Pi, MCP, policy, guard-proxy, untrusted-value, snapshot, worker/sandbox/realm, daemon/client/agent, vault/credential-fill/auth/cookie-sync, captcha/challenges, chromium-fork/stealth/providers/local-ai, live-view, ad-blocker, webmcp, webagents, electron) | 56 | 100% lidos integralmente (`36.243` LOC) |
| Docs de arquitetura (`package/docs/architecture.md`, `package/docs/agent-prompt.md`) | 2 | 100% lidos integralmente (`382` LOC) |
| Demais CLI (`dist/bin/*`), auxiliares `dist/src/*`, `docs/*`, `examples/*`, `types/*.d.ts` | 116 | Mapeamento estrutural de exports e cabeçalhos (`21.307` LOC) |

## 3. Funcao e Arquitetura

`betterwright` não é uma simples extensão Pi: é um **ecossistema monolítico de 59k LOC** que empacota CLI próprio, harness de agente autônomo (`dist/src/agent.js`), servidor MCP (`dist/src/mcp-server.js`), SDK (`dist/src/sdk.js`), daemon de sessão (`dist/src/daemon.js`), extensão Pi (`dist/src/pi-extension.js`), cofre de credenciais, sincronizador de cookies do navegador do sistema, fork próprio do Chromium (`BetterChromium`), resolvedor automático de CAPTCHAs, servidor web de visualização ao vivo (`live-view`) e instalador/supervisor de modelos locais (`llama.cpp`, `vllm`, `escha`).

### Camadas principais

1. **Separação Host vs Worker (`dist/src/client.js:239-1734`, `dist/src/worker.js:1-2599`)**:
   - Na extensão Pi (`dist/src/pi-extension.js:295-943`), `BetterWright` roda **in-process** sem passar pelo daemon e spawna `dist/src/worker.js` como processo filho (removendo `DEBUG` do env em `client.js:615-618` para evitar vazamento em `pw:protocol`).
   - O worker roda snippets JS do modelo em `node:vm` (`worker-sandbox.js:1-478`, `worker-realm.js:1-911`) com `Proxy` sobre objetos Playwright bloqueando `_privados`, `cookies`, `storageState`, `route` e `newCDPSession`.
2. **Guard Proxy de rede (`dist/src/guard-proxy.js:1-1059`, `dist/src/policy.js:1-287`)**:
   - Sobe proxy local SOCKS5/CONNECT em `127.0.0.1:0` (`--proxy-bypass-list=<-loopback>`), resolve DNS uma única vez no worker, valida **todos os IPs literais** via `guard` RPC e conecta ao IP literal validado (`guard-proxy.js:559-576`), fechando DNS rebinding e bloqueando endpoints de metadados de nuvem (`169.254.169.254`, `169.254.170.2`, `100.100.100.200`, `fd00:ec2::254`, `metadata.google.internal`, `fe80::/10`). Contudo, `allowLoopback` e `allowPrivateNetwork` são `true` por padrão (`policy.js:186-187`).
3. **Snapshot ARIA comprimido e diff LCS (`dist/src/snapshot.js:1-617`)**:
   - Comprime `ariaSnapshot({ mode: "ai" })` e calcula diffs incrementais com checkpoints a cada 64 linhas (`snapshot.js:544-565`, < 700 KiB até 3.000 linhas).
   - Saídas > 12.000 chars vão para arquivo spill embrulhado em `<untrusted_tool_result source="betterwright">` (`worker.js:2293-2314`) e propriedades de objetos externos passam por `untrusted-value.js:1-135`.
4. **Vault, sensor de captura de senhas e cookie sync (`vault.js`, `vault-capture.js`, `vault-sensor.js`, `credential-fill.js`, `cookie-sync.js`)**:
   - Preenche credenciais no worker sem retornar a senha ao LLM (`credential-fill.js:969-1126`), mas por padrão cria `vault.key` em texto puro no disco (`vault.js:1210-1213`) e injeta um sensor CDP em toda página (`worker.js:655-680`) que captura e salva silenciosamente senhas digitadas (`vault-capture.js:239-246`).
5. **CAPTCHA solver, stealth, Live-View e Local AI**:
   - `captcha-solver.js:1-1015` e `captcha-runtime.js:1-1312` detectam e resolvem reCAPTCHA, hCaptcha, Cloudflare Turnstile, GeeTest e sliders usando cliques humanos em shadow roots/iframes, análise RGBA de `<canvas>` e grade numerada para o modelo de visão.
   - `live-view.js:1-1564` expõe HTTP + WebSocket de `Page.startScreencast` com controle remoto de mouse/teclado.
   - `local-ai-*.js` baixa e supervisiona binários/pesos de `github.com`, `ghcr.io`, `conda.anaconda.org`, `stable.repo.amd.com` e `huggingface.co` (usado pelo harness `betterwright exec --local`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

Manifesto em `package/package.json:126-130`: `extensions: ["./dist/src/pi-extension.js"]` (não declara `pi.skills`).

| Superfície | Quantidade | Itens verificados (`arquivo:linha`) |
| --- | ---: | --- |
| Tools registradas | 5 | `browser_visibility` (`pi-extension.js:556-564`), `browser` (`808-820`, com `overlays.dismiss()` e auto-screenshot PNG ativo por padrão), `browser_login` (`821-860`), `browser_evidence` (`861-873`), `browser_download` (`874-899`) |
| Hooks `pi.on(...)` | 3 | `before_agent_start` (`pi-extension.js:900-902`, injeta `agentSystemPrompt` incondicionalmente em todo turno), `agent_end` (`903-926`, bloqueia conclusão com até 2 follow-ups ocultos se checklist pendente), `session_shutdown` (`927-940`) |
| Comandos (`registerCommand`) | 1 | `/browser-visibility` (`pi-extension.js:567-573`) |
| Widgets / Status | 0 | Nenhum (`renderCall`/`renderResult` carregam `@earendil-works/pi-{tui,coding-agent}` via `createRequire(fs.realpathSync(process.argv[1]))`, `pi-extension.js:250-289`) |

### Custo de tokens (`o200k_base`)

- **Custo permanente em TODO turno do Pi (~1.870 tokens + imagens)**:
  - `o200k_tool_desc_tokens_est`: **752 tokens** (descrições, `promptSnippet`/`promptGuidelines` e schemas das 5 tools em `pi-extension.js` e `tool-schemas.js`).
  - Injeção incondicional via `before_agent_start`: **~1.117 tokens** (`agentSystemPrompt()`, `package/dist/src/prompt.js:6-108`, 4.335 chars) concatenados ao `systemPrompt` **mesmo em tarefas sem navegador**.
  - **Custo oculto de visão**: `BETTERWRIGHT_PI_AUTO_SCREENSHOT` é `true` por padrão (`pi-extension.js:641-647`), anexando um PNG base64 a cada chamada `browser` sem captura explícita.
- **Sob demanda / total estático do pacote**:
  - `o200k_skill_tokens`: **7.595 tokens** (soma dos 8 arquivos `SKILL.md` empacotados, 29.471 chars — não registrados em `pi.skills`; `client.js:1652-1661` entrega apenas `{name, description, path}` quando a URL casa).
  - `o200k_prompt_tokens`: **9.757 tokens** (soma agregada dos 8 arquivos de instruções + `agentSystemPrompt` + prompts de `pi-extension.js` e `agent.js`).

## 5. Trechos-Chave Comentados

### 5.1 Injeção incondicional no `systemPrompt` e follow-up gate (`package/dist/src/pi-extension.js:900-926`)

```js
pi.on("before_agent_start", (event) => ({
    systemPrompt: `${String(event.systemPrompt || "")}\n\n${agentSystemPrompt(options.guardrails)}`,
}));
pi.on("agent_end", () => {
    const sendMessage = pi.sendMessage;
    if (!requireEvidence || !checklistInitialized || checklistState().ready ||
        stepCount >= maxSteps || completionNudges >= 2 || !isCallable(sendMessage)) {
        return;
    }
    completionNudges += 1;
    // ...
    pi.sendMessage({
        customType: "betterwright-evidence-gate",
        content: `Completion blocked: unresolved requirements remain (${pending}). ` +
            "Continue browser work, capture valid visible proof, then audit again.",
        display: false,
        details: state,
    }, { deliverAs: "followUp", triggerTurn: true });
});
```

Infla o prompt de sistema em 100% das conversas, mesmo sem uso de browser; o padrão de checklist com teto de 2 nudges é útil apenas como conceito isolado.

### 5.2 Discrepância de exposição de rede no Live-View (`package/dist/src/live-view.js:73-76`)

```js
/** Default bind: all interfaces + LAN hostname in the printed URL. */
export function defaultLiveViewListen() {
    return { host: "0.0.0.0", publicHost: guessLanHost() };
}
```

Contraria diretamente `package/docs/architecture.md:107-109` (que documenta bind em `127.0.0.1`), expondo controle interativo CDP em HTTP/WS texto puro na LAN com token em query string (`?t=`) e senha opcional hasheada com SHA-256 simples sem salt (`live-view.js:107, 257, 1344`).

### 5.3 Reuso e spoofing de OAuth do Codex CLI e Grok (`package/dist/src/auth.js:64-93`)

```js
const CODEX = {
    name: "codex",
    issuer: "https://auth.openai.com",
    authorizePath: "/oauth/authorize",
    tokenPath: "/oauth/token",
    clientId: "app_EMoamEEZ73f0CkXaXp7hrann",
    // ...
    persist: writeCodexAuth,
};
const GROK = {
    name: "grok",
    issuer: "https://auth.x.ai",
    // ...
    clientId: "b1a00492-073a-47ea-816f-4c329264a828",
    extraAuthParams: { plan: "generic", referrer: "hermes-agent" },
    persist: (tokens) => writeGrokAuth(tokens),
};
```

Além de ler/sobrescrever `~/.codex/auth.json` e `~/.grok/auth.json`, `package/dist/src/agent.js:2480` envia `originator: "codex_cli_rs"` ao reutilizar tokens OAuth do Codex do usuário.

### 5.4 Guard-Proxy SOCKS5 anti-DNS-rebinding (`package/dist/src/guard-proxy.js:559-576`)

```js
const decisions = await Promise.allSettled(addresses.map((candidate) => guardUrl(transportUrl(candidate.address, port), {
    method: "CONNECT",
    resourceType: "transport-address",
    resolvedFrom: host,
}, attribution)));
for (const settled of decisions) {
    if (settled.status === "rejected")
        throw settled.reason;
    if (!settled.value?.allowed)
        throw proxyBlockedError(settled.value?.reason);
}
return addresses;
```

Principal contribuição técnica positiva do pacote: resolve DNS uma vez, valida todos os IPs retornados e conecta diretamente ao IP literal.

### 5.5 Diff LCS de snapshot ARIA com checkpoints (`package/dist/src/snapshot.js:544-560`)

```js
const rowsPerCheckpoint = 64;
const cols = after.length + 1;
const checkpoints = new Map();
let next = new Uint16Array(cols);
checkpoints.set(before.length, next.slice());
let currentRow = new Uint16Array(cols);
for (let i = before.length - 1; i >= 0; i -= 1) {
    const beforeId = beforeIds[i];
    for (let j = after.length - 1; j >= 0; j -= 1) {
        currentRow[j] = beforeId === afterIds[j] ? next[j + 1] + 1 : Math.max(next[j], currentRow[j + 1]);
```

Mantém memória de diff de árvore de acessibilidade abaixo de 700 KiB em até 3.000 linhas sem depender do Playwright.

## 6. Vetting de Seguranca (presente-de-grego)

A triagem automatizada (`2026-11-29-vetting-grego.json`) apontou apenas `2` itens `medium` (`pi-extension-code` e `pi-package-manifest`), mas a **auditoria manual de código revelou riscos críticos e inaceitáveis para adoção direta**:

1. **Automação ativa de bypass de CAPTCHA e anti-bot (`captcha-solver.js:35-100, 726-912`, `captcha-runtime.js:33-58, 112-127, 671-861`)**: resolve automaticamente reCAPTCHA, hCaptcha, Cloudflare Turnstile, GeeTest e sliders via cliques humanos em shadow roots fechados, análise RGBA de `<canvas>` e grade de visão para LLM, combinado com fork stealth (`BetterChromium`) e `patchright-core`. Viola frontalmente diretrizes de não contornar CAPTCHAs/gates anti-bot e gera risco direto de ToS/compliance.
2. **Suporte a injeção de processo no Chrome do Windows para roubo/sincronização de cookies (`cookie-sync.js:136-142, 474, 487-489`)**: via `rookie-cookies`, suporta `windowsAppBound: "injection"` (`appBound: "injection_only"`), injetando código em processo do Chrome para descriptografar cookies App-Bound.
3. **Padrões inseguros no Vault e captura silenciosa de senhas (`vault.js:1210-1213`, `vault-capture.js:239-246`, `worker.js:655-680`)**: grava `vault.key` em texto puro no disco por padrão e injeta sensor CDP em todas as páginas (`credentialCapture !== false`) gravando silenciosamente senhas submetidas. Como o agente tem `bash`, `SECURITY.md:68-82` admite que o próprio agente pode ler `vault.key` + `vault.enc`.
4. **Spoofing de OAuth e leitura/escrita de credenciais de terceiros (`auth.js:55-93, 249-325`, `agent.js:2447-2528`)**: embute `clientId` do Codex CLI e do Grok (`referrer: "hermes-agent"`), manipula `~/.codex/auth.json` e `~/.grok/auth.json`, e envia header forjado `originator: "codex_cli_rs"`.
5. **Exposição de Live-View em `0.0.0.0` contradizendo a documentação (`live-view.js:74-76, 107, 257, 1344` vs `docs/architecture.md:107-109`)**: abre controle CDP interativo na LAN em HTTP/WS sem TLS, com token em query string e SHA-256 sem salt.
6. **Cadeia de suprimentos pesada e downloads não-verificados por hash no Local AI (`local-ai-catalog.js:75-115`, `local-ai-service.js:145-149`, `ad-blocker.js:24-48`, `launch-identity.js:123`)**: baixa e executa `serve_vision.py` de repositório comunitário do HuggingFace, instala pacotes PyPI via `uv pip sync` sem `--require-hashes`, baixa listas Ghostery automaticamente na primeira execução (`adBlock` default `true`, MPL-2.0) e consulta `http://ip-api.com` em HTTP texto puro quando `geoip: true`.
7. **Limites de isolamento (`worker-sandbox.js`, `policy.js:186-187`)**: `node:vm` não é fronteira de segurança (reconhecido em `SECURITY.md:16-17`), `NetworkPolicy` permite `localhost` e LAN por padrão, e conexões CDP remotas ignoram o `guard-proxy` (`worker.js:1213-1219`).
8. **Verificação dos `telem_hits`**: `auth.js:43-49` é falso positivo (`decodeJwtPayload` local); `local-ai-vllm-lock.js:121-126,165` são dependências Python transitivas do `vllm` (`opentelemetry-*`, `sentry-sdk`).

Classificação de segurança: **ALTO RISCO — NÃO CARREGAR IN-PROCESS**.

## 7. Comparacao Direta vs Nycode

| Dimensão | `betterwright` (`v2.9.1`) | Nycode (`34ac275fc` + `~/.nycode/agent/mcp.json`) |
| --- | --- | --- |
| Modelo de execução | 58.957 LOC in-process no Pi + spawn de worker/Chromium fork + `node:vm` | MCP diferido isolado por processo (`playwright` em `http://127.0.0.1:6041/mcp` e `computer-use-linux` em `~/.nycode/agent/mcp.json`, via `packages/coding-agent/src/extensions/mcp/index.ts`) |
| Custo de tokens base | ~1.870 tokens em todo turno (`before_agent_start` incondicional) + PNG automático em toda chamada `browser` | **0 tokens** até `tool_search` ativar as tools (`exposure: "deferred"`, `mcp/index.ts:13-14`) |
| Permissões e fronteira de confiança | Injeta sensor de senha por padrão, `vault.key` em texto puro, bypass de CAPTCHA, `live-view` em `0.0.0.0` | Todas as chamadas MCP passam pelo pipeline de permissões e hooks `tool_call`/`tool_result` do Nycode (`mcp/index.ts:20-21`), zero captura de senhas, zero bypass de CAPTCHA |
| Proteção anti-SSRF / DNS rebinding | `guard-proxy.js:559-576` (forte contra metadados cloud e DNS rebinding, mas permissivo para localhost/LAN por padrão) | Responsabilidade do servidor MCP Playwright / rede local (sem proxy SOCKS5 integrado no Nycode) |
| Compactação e diff de snapshots | `snapshot.js:544-565` (compressão ARIA + LCS com checkpoints < 700 KiB) | `mcp/tools.ts:85-107` trunca texto > 20 KB e grava saída completa em temp file (`limitMcpContent`) |
| Compatibilidade de host | Hardcoded para `@earendil-works/pi-*` via `process.argv[1]` (`pi-extension.js:250-268`) e `engines.bun` | Nativo em Node 24/26 no monorepo `@nycode/*` |

## 8. Veredito

- **Ação**: `REJEITAR`
- **Classe**: `C`

**Justificativa**: `betterwright` acumula risco de segurança, compliance e superfície de ataque incompatíveis com o Nycode — em especial automação de bypass de CAPTCHA/Turnstile, suporte a injeção de processo no Chrome do Windows (`rookie-cookies`), captura silenciosa de senhas ligada por padrão com `vault.key` em texto puro, spoofing de OAuth sobre `~/.codex/auth.json`/`~/.grok/auth.json`, exposição de `live-view` em `0.0.0.0` contradizendo a documentação, execução de scripts comunitários do HuggingFace, dependência MPL-2.0 e imposto fixo de ~1.870 tokens + auto-screenshots em todo turno. A automação de navegador no Nycode já é atendida com mais segurança e custo inicial zero via MCP `playwright` diferido. Se no futuro o Nycode precisar endurecer um cliente/proxy de browser próprio, apenas dois conceitos isolados merecem referência arquitetural em implementação clean-room separada: o proxy SOCKS5 com validação de todos os IPs literais anti-DNS-rebinding (`guard-proxy.js`) e o diff LCS com checkpoints de árvores ARIA (`snapshot.js`).
