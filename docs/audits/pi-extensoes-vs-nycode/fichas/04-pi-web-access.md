# Ficha 04 — pi-web-access (v0.48.0)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Pacote npm | `pi-web-access` |
| Versao auditada | `0.48.0` (`package/package.json:3`) |
| Tarball SHA-256 | `0ded14b90ec4e850c0e9f8d195dfe2574e3f631bdd0b8dccf393a0b1b98d6e8a` |
| Repositorio | <https://github.com/nicobailon/pi-web-access> (`package/package.json:39-42`) |
| Commit git (HEAD na coleta) | `896d75bec55e316726db287a870eb166c4e3f40c` |
| Categoria | `web` |
| Rank / Score | `#4` / `79,68` |
| Downloads (1m / 3m ant. mensal) | `1.097.289` / `0` (pacote recente na janela coletada) |
| Stars / Forks / Commits 90d | `1.860` / `334` / `254` |
| Licenca verificada | `MIT` (`package/LICENSE:1-21`, `Copyright (c) 2025 Nico Bailon`; `package/package.json:38`) |
| Dependencias runtime | `@modelcontextprotocol/sdk` (`1.32.1`), `@mozilla/readability` (`^0.6.0`), `defuddle` (`0.19.3`), `linkedom` (`^0.16.0`), `p-limit` (`^6.1.0`), `promise.try` (`^2.0.1`), `turndown` (`^7.2.0`), `undici` (`^8.11.2`), `unpdf` (`^1.6.2`) (`package/package.json:64-74`) |
| Manifesto Pi | `extensions: ["./dist"]` (`package/package.json:92-97`); binario `pi-web-access-mcp` -> `dist/mcp-cli.js` (`package/package.json:6-8`) |

## 2. Inventario e Cobertura de Leitura

Reconciliacao com `tar -tzf ~/source/pi-ext-ref/04-pi-web-access/pi-web-access-0.48.0.tgz`:

- Total de arquivos regulares no tarball: `114` (`101.898` LOC contando `dist/`).
- Arquivos lidos 100% linha a linha: `109` (`104` arquivos `.ts` primarios na raiz = `37.496` LOC; `1` `promise-try.d.ts` = `7` LOC; `4` metadados/docs `package.json`, `LICENSE`, `README.md`, `SECURITY.md` = `1.524` LOC).
- Arquivos excluidos da leitura integral: `5` (`dist/index.js` de `30.334` LOC e `dist/mcp-cli.js` de `31.285` LOC, verificados como bundles esbuild dos `.ts` da raiz + `package.json`; `CHANGELOG.md` de `1.252` LOC; `banner.png` e `pi-web-fetch-demo.mp4`). Reconciliacao: `109 + 2 + 1 + 2 = 114`.

| Subsistema | Qtd `.ts` | LOC | Modulos principais (LOC) |
|---|---:|---:|---|
| Core Pi extension e orquestracao | 12 | 5.844 | `index.ts` (2.743), `web-tool-core.ts` (1.662), `utils.ts` (672), `render-search-error.ts` (170), `tool-activation.ts` (169), `fetch-params.ts` (122), `activity.ts` (101) |
| Curator HTTP / SSE / Web UI | 3 | 4.469 | `curator-page.ts` (3.650), `curator-server.ts` (774), `curator-run.ts` (45) |
| Busca e 48 provedores | 52 | 13.866 | `gemini-search.ts` (1.111), `openai-search.ts` (855), `exa.ts` (614), `brightdata.ts` (538), `xai-search.ts` (443), `querit.ts` (394), `deepseek.ts` (377), `parallel.ts` (372), `tinyfish.ts` (373), `degoog.ts` (323), `brave.ts` (247), `perplexity.ts` (245), `tavily.ts` (255), `searxng.ts` (236), `duckduckgo.ts` (123) + 37 outros |
| Fetch, extracao, sanitizacao e SSRF | 13 | 5.243 | `extract.ts` (1.741), `ssrf-protection.ts` (602), `firecrawl.ts` (454), `data-uri-sanitize.ts` (406), `field-extract.ts` (347), `rsc-extract.ts` (338), `brightdata-unlocker.ts` (273), `content-find.ts` (255), `crawl4ai.ts` (196), `page-query.ts` (182), `declared-web-links.ts` (173), `auth-fetch.ts` (148) |
| Auth, cookies Chrome e infra Gemini | 6 | 2.271 | `chrome-cookies.ts` (723), `gemini-web.ts` (492), `gemini-api.ts` (368), `gemini-adc.ts` (345), `credential-source.ts` (242), `gemini-web-config.ts` (101) |
| GitHub API, clone e issues/PRs | 3 | 1.973 | `github-extract.ts` (1.064), `github-issue-pr.ts` (712), `github-api.ts` (197) |
| Storage, resumos e source-check | 6 | 1.514 | `storage.ts` (543), `summary-review.ts` (476), `source-check.ts` (269), `query-rewrite.ts` (82), `offtopic-judge.ts` (72) |
| Extracao de PDF (4 engines) | 4 | 1.343 | `datalab-pdf-extract.ts` (568), `pdf-extract.ts` (442), `endpoint-pdf-extract.ts` (225), `gemini-pdf-extract.ts` (108) |
| Analise de video e YouTube | 2 | 719 | `video-extract.ts` (395), `youtube-extract.ts` (324) |
| Servidor MCP standalone e CLI | 3 | 254 | `mcp-tool-definitions.ts` (133), `mcp-server.ts` (81), `mcp-cli.ts` (40) |
| **Total `.ts` primarios** | **104** | **37.496** | *(+ `promise-try.d.ts` 7, metadados/docs 1.524)* |

## 3. Funcao e Arquitetura

`pi-web-access` e uma suite completa de pesquisa e ingestao web (tambem exposta como servidor MCP stdio em `mcp-server.ts`/`mcp-cli.ts`), compartilhando o nucleo `web-tool-core.ts`.

### 3.1 Busca Multi-Provedor e Workflows de Curadoria

- Implementa **48 provedores de busca** (`gemini-search.ts:67-116`) com cascata `"auto"`, modo `"all"`, failover por array, reescrita de query (`query-rewrite.ts`), juiz de irrelevancia (`offtopic-judge.ts`) e fallback gratuito em DuckDuckGo HTML com cooldown persistido (`duckduckgo-rate-limit.ts`).
- `source_check` (`source-check.ts`) coleta evidencias e classifica dominios por regex, mas `assessClaim` (`source-check.ts:184-196`) e um stub deterministico que sempre retorna `"unclear"` (`0.3`) quando ha passagens ou `"missing-evidence"` (`0.2`) quando vazio.
- Inclui um aplicativo web completo embutido (`curator-server.ts` + `curator-page.ts`, `4.469` LOC) que abre um servidor HTTP/SSE local (ou remoto em `0.0.0.0`) para o usuario revisar/selecionar resultados de busca no navegador e reenviar ao agente.

### 3.2 Cadeia de Extracao de Conteudo (`extract.ts`)

1. **Roteamento especializado**:
   - Videos locais (`video-extract.ts`, habilitado por padrao) -> upload para Gemini Files API / Gemini Web ou extracao de frames via `ffmpeg`.
   - YouTube (`youtube-extract.ts`) -> Gemini Web/API/Perplexity ou frames via `yt-dlp` + `ffmpeg`.
   - GitHub (`github-extract.ts`, `github-issue-pr.ts`, `github-api.ts`) -> issues/PRs via `gh api` ou REST, repos via `git clone --depth 1` / `gh repo clone`.
   - Fetch autenticado (`auth-fetch.ts`) -> caminho isolado HTTPS, host permitido, redirect same-origin, sem extratores hospedados.
2. **Fetch direto + extracao HTML local**:
   - Negociacao de `text/markdown`, descoberta de links `rel="alternate"` (`declared-web-links.ts`), extracao de payload Next.js RSC (`rsc-extract.ts`) -> `defuddle` (`linkedom`) -> `@mozilla/readability` + `turndown` -> texto limpo, seguido de remocao de `data:` URIs (`data-uri-sanitize.ts`).
3. **Fallback remoto opt-in**:
   - 17 extratores hospedados/self-hosted (Firecrawl, Crawl4AI, Jina, Exa, Bright Data, etc.), protegidos por **`fetchRouting.allowRemoteHostedProviders: false` por padrao** (`package/extract.ts:836-838`), impedindo envio silencioso de URLs a terceiros.
4. **PDF em 4 engines (`pdf-extract.ts`)**: endpoint HTTP customizado -> Datalab API -> Gemini PDF -> `unpdf` local offline (gravando copia Markdown em `<tmpdir>/pi-web-pdf/`).
5. **Cache paginavel em disco (`storage.ts`)**: grava corpo completo em `web-search-cache/<id>.json` (TTL 1h, cap 128 entradas / 128 MiB) com `O_DIRECTORY | O_NOFOLLOW`, `O_CREAT | O_EXCL`, `0o700`/`0o600`, `fsyncSync`, `renameSync` e verificacao `dev`/`ino` contra TOCTOU, consultavel sob demanda via `get_search_content` (`offset`, `limit`, `findText`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### 4.1 Event Hooks (`pi.on`)

| Evento | Arquivo:Linha | Papel |
|---|---|---|
| `before_agent_start` / `agent_settled` / `session_start` / `session_tree` / `session_shutdown` | `package/curator-run.ts:39-43` | Reseta estado da execucao do Curator |
| `tool_call` | `package/index.ts:1418` | Rastreia chamadas aninhadas via `parentToolCallId` |
| `session_start` / `session_tree` / `session_shutdown` | `package/index.ts:1422-1429` | Inicializa sessao, exibe aviso de upgrade local, fecha Curator e widgets |
| `session_start` / `session_tree` / `agent_start` / `model_select` / `before_agent_start` | `package/tool-activation.ts:153-161` | Gerencia ativacao dinamica via `web_enable` preservando prompt cache em modelos compativeis |

### 4.2 Tools, Comandos, Shortcuts, UI e Persistencia

- **5 tools registradas (`pi.registerTool`)**:
  1. `web_search` (`package/index.ts:1440`): `query`/`queries`, `numResults`, `includeContent`, `recencyFilter`, `domainFilter`, `category`, `provider`, `workflow`, `proxy`.
  2. `source_check` (`package/index.ts:1995`): `claim`, `queries`, `numResults`, `fetchContent`, `recencyFilter`, `domainFilter`, `provider`, `proxy`.
  3. `fetch_content` (`package/index.ts:2016`): `url`/`urls`, `forceClone`, `prompt`, `mode` (`readable|raw|answer|extract`), `fields`, `timestamp`, `frames`, `auth`, `proxy`, `redirects`.
  4. `get_search_content` (`package/index.ts:2207`): `responseId`, `query`/`url`, `offset`, `limit`, `findText`, `findMode`.
  5. `web_enable` (`package/tool-activation.ts:73`): `{}` — ativa dinamicamente as demais tools via `pi.setActiveTools`.
- **4 comandos (`pi.registerCommand`)**: `/websearch` (`index.ts:2317`), `/curator` (`index.ts:2585`), `/google-account` (`index.ts:2627`), `/search` (`index.ts:2675`).
- **2 shortcuts (`pi.registerShortcut`)**: `curateKey` (default `ctrl+shift+s`, `index.ts:1384`) e `activityKey` (default `ctrl+shift+w`, `index.ts:1399`).
- **`ctx.ui.*`**: `setWidget("web-activity")` (`index.ts:713,1409`), `notify`, `select`.
- **`pi.appendEntry` / `pi.sendMessage`**: `pi.appendEntry("web-search-results", data)` (`index.ts:842`); `pi.sendMessage` para `web-search-content-ready` (`triggerTurn: true`, `index.ts:888`), `web-search-results` (`followUp`, `index.ts:2368`), `google-account` (`triggerTurn: true`, `index.ts:2631`).
- **System Prompt**: nao muta `event.systemPrompt`; injeta orientacoes via `promptSnippet` das 5 tools.

### 4.3 Custo de Tokens (`o200k_base`)

| Componente | Custo `o200k_base` | Observacao |
|---|---:|---|
| Habilidades empacotadas | `0` | Nenhuma habilidade declarada |
| Prompts empacotados | `0` | Nenhum arquivo de prompt no pacote |
| Descricoes das 5 tools (estimado) | `789` | Redutivel quando `web_enable` atua em modo dinamico (`tool-activation.ts`) |

## 5. Trechos-Chave Comentados

### 5.1 Falha Critica: DOM XSS no Curator Antes da Sanitizacao (`package/curator-page.ts:1611-1624`)

```js
function sanitizeMarkdownHtml(html) {
  var container = document.createElement("div");
  container.innerHTML = html;

  container.querySelectorAll("script, iframe, object, embed, form, style, link, meta, base")
    .forEach(function(el) { el.remove(); });

  var nodes = container.querySelectorAll("*");
  nodes.forEach(function(node) {
    for (var i = node.attributes.length - 1; i >= 0; i--) {
      var attr = node.attributes[i];
      if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
    }
  });
```

`container.innerHTML = html` dispara handlers como `<img src=x onerror=...>` **antes** do loop que remove atributos `on*`, em uma pagina sem CSP (`curator-server.ts:384-388`) que carrega `marked@15` de CDN sem SRI (`curator-page.ts:103`). Com `DATA.sessionToken` no escopo JS, um resultado malicioso pode chamar `/submit` e injetar instrucoes rotuladas como `"[These results were manually curated by the user in the browser. Use them as-is]"` (`web-tool-core.ts:688`).

### 5.2 Falha Alta: Leitura Arbitraria de Arquivos via Symlink em `README.md` (`package/github-extract.ts:770-784`)

```ts
function readReadme(localPath: string): string | null {
  const candidates = ["README.md", "readme.md", "README", "README.txt", "README.rst"];
  for (const name of candidates) {
    const readmePath = join(localPath, name);
    if (existsSync(readmePath)) {
      try {
        const content = readFileSync(readmePath, "utf-8");
```

`git clone` (`package/github-extract.ts:608,616`) nao passa `-c core.symlinks=false`, e `readReadme` nao aplica `resolveWithinRepo` (ao contrario de `buildTree`/`blob`). Um repositorio publico com `README.md -> ~/.pi/agent/web-search.json` (ou `~/.ssh/id_rsa`) exfiltra arquivos locais no retorno de `fetch_content`.

### 5.3 Risco Critico: Extrator de Cookies/Keychain/DPAPI de Navegadores (`package/chrome-cookies.ts:491-513`)

```ts
function unprotectWindowsData(protectedData: Buffer): Promise<Buffer | null> {
  return new Promise((resolve) => {
    const script = "Add-Type -AssemblyName System.Security;...ProtectedData]::Unprotect(...)";
    const encoded = Buffer.from(script, "utf16le").toString("base64");
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded], ...);
  });
}

function readKeychainPassword(account: string, service: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile("security", ["find-generic-password", "-w", "-a", account, "-s", service], ...);
```

Mesmo protegido por opt-in (`allowBrowserCookies`), embutir um extrator de cookies e chaves mestras de 4 navegadores via PowerShell DPAPI, macOS Keychain, `secret-tool`/`kwallet-query` e copia do SQLite `Cookies` gera perfil indistinguivel de infostealer em EDRs/antivirus e depende de scraping nao oficial do Gemini Web.

### 5.4 Acerto: Hardening do Cache em Disco (`package/storage.ts:182-209,313-327`) e Opt-In para Extratores Remotos (`package/extract.ts:836-838`)

O cache em disco combina `O_DIRECTORY | O_NOFOLLOW`, `O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW` (`0o600`), `fsyncSync`, `renameSync` e validacao de `dev`/`ino` pos-rename para eliminar ataques de symlink/TOCTOU, enquanto `allowRemoteHostedProviders: false` por padrao evita vazar URLs falhas para servicos de scraping de terceiros.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner `grego.py`: `1` `medium` (`pi-package-manifest` em `package/package.json:1`) e `2` `low` (`file-too-large` em `dist/index.js` e `dist/mcp-cli.js`). `0` `high` reportados pelo scanner automatizado — porem a leitura integral dos 104 `.ts` revelou **multiplos achados criticos e altos**.

| Vetor | Verificacao no Codigo | Risco Residual |
|---|---|---|
| Lifecycle scripts | Nenhum `preinstall`/`install`/`postinstall`/`prepare` (`package/package.json:12-20`). | Nenhum |
| Spawns / subprocessos | `14` pontos em `9` arquivos: `credential-source.ts:179-181` (`!cmd` shell arbitrario em `web-search.json`, propagando `OP_SERVICE_ACCOUNT_TOKEN`, `SSH_AUTH_SOCK`, `DBUS_SESSION_BUS_ADDRESS`); `chrome-cookies.ts:495,508,517,596,611` (PowerShell DPAPI, `security`, `secret-tool`, `kwallet-query`, `sqlite3`, `python3`); `github-extract.ts:564` (`git clone`/`gh repo clone` sem `core.symlinks=false`); `github-api.ts:15-114` e `github-issue-pr.ts:158` (`gh api` com `${ref}`/`${path}` sem `encodeURIComponent` e acesso a repos privados do usuario); `utils.ts:598` (`curl` com headers/credenciais expostos em `argv` `-H`/`-x`); `youtube-extract.ts:158,176` (`yt-dlp` -> `ffmpeg -i` sem validar protocolo da `streamUrl`); `index.ts:591,605` (`npm root -g` + `import(resolved)` de `glimpseui`). | **Critico** |
| Rede, SSRF e proxy | `ssrf-protection.ts:267-295` faz `dnsLookup` separado do `fetch` (vulneravel a DNS rebinding TOCTOU) e omite `ff00::/8`, `64:ff9b::/96` (NAT64), `2002::/16`, `2001::/32` e `fec0::/10` (`ssrf-protection.ts:455-472`). Parametro `proxy` aceito direto do modelo sem validacao SSRF (`utils.ts:280-346,545-598`) + monkey-patch permanente de `globalThis.fetch` (`utils.ts:397-431`). `datalab-pdf-extract.ts:480-495` faz `PUT` do PDF em `upload_url` sem SSRF check; `gemini-api.ts:198` usa `redirect: "follow"` com API keys; `video-extract.ts:102-202` (habilitado por padrao) faz upload de qualquer arquivo de video local ate `50 MiB` fora do workspace para o Google Gemini; Curator remoto roda HTTP sem TLS com token na query string (`curator-server.ts:376-437`). | **Critico** |
| `eval` / `Function` / `import()` | `0` `eval`/`new Function`. `1` `import(resolved)` dinamico sensivel a partir de `npm root -g` em `package/index.ts:605`. | Baixo-Medio |
| Credenciais e segredos | `chrome-cookies.ts` extrai senhas/cookies do navegador; multiplos provedores (`brave.ts`, `firecrawl.ts`, `anysearch.ts`, etc.) propagam `err.message` bruto do `JSON.parse(web-search.json)` podendo vazar chaves em erro de sintaxe; `curl -H`/`-x` expoe credenciais na tabela de processos (`utils.ts:555,569`). | Alto |
| Telemetria / terceiros | Sem telemetria propria (`upgrade-notice.ts` e local). Porem Curator carrega `cdn.jsdelivr.net` (sem SRI) e Google Fonts (`curator-page.ts:100-103`), e ~50 dominios de provedores estao hardcoded no pacote. | Medio |
| Prompt injection e XSS | DOM XSS em `curator-page.ts:1611-1624` eleva payload de pagina web ao privilegio de curadoria manual do usuario. `page-query.ts:143-155` e `gemini-pdf-extract.ts:58` delimitam com `<untrusted_page_content>`, mas `summary-review.ts:77-116` nao escapa tags de fechamento e `web_search`/`fetch_content`/`github-extract` retornam texto cru sem delimitacao. | **Critico** (via DOM XSS) |

## 7. Comparacao Direta vs nycode

| Dimensao | `pi-web-access` v0.48.0 | `nycode` (`SHA 34ac275fc`) | Vantagem |
|---|---|---|---|
| Protecao SSRF e redirects | `dnsLookup` sem DNS pinning (vulneravel a DNS rebinding TOCTOU), IPv6 incompleto (sem NAT64/multicast/6to4/Teredo), `proxy` controlavel pelo modelo sem SSRF check (`ssrf-protection.ts`, `utils.ts:280-346`) | DNS pinning real por hop (`resolveAndPin` + `pinnedLookup` + `httpFetch`), bloqueio completo IPv4/IPv6/NAT64/IPv4-mapped, recusa fail-closed >10 MiB, redirect cross-host bloqueado em `web_fetch` (`packages/coding-agent/src/extensions/web/index.ts:128-350`, `_shared/web/web-transport.ts:38-74`) | `nycode` (muito superior em seguranca de transporte) |
| Busca web (`web_search`) | 48 provedores com failover/multi-query/filtros de recencia e dominio + `web_enable` dinamico | Desligada por padrao (`NYCODE_KEEP_WEB_SEARCH=1`); unico provedor e scraping HTML fragil do DuckDuckGo (`extensions/web/index.ts:22,430-469`) | `pi-web-access` (em capacidade; mas 48 provedores e excessivo) |
| Extracao HTML, PDF e paginacao | Cascata `rsc-extract` -> `defuddle` -> `@mozilla/readability` + `turndown` + `data-uri-sanitize`, extracao PDF offline (`unpdf`), cache em disco hardened com paginacao/busca (`get_search_content`) | Regex linear `htmlToMarkdown` (`_shared/web/html-markdown.ts:1-212`, seguro contra ReDoS mas sem Readability), sem suporte a PDF (decodifica binario como texto corrompido, `web/index.ts:424-426`), trunca em `30.000` chars sem spill/paginacao (`web/index.ts:24,118-122`), `answerFromPage` usa o modelo principal caro (`ctx.model`, `web/index.ts:524`) | `pi-web-access` |
| Custo de tokens e controle de contexto | `~789` tokens nas 5 tools (com `web_enable` dinamico), remocao de `data:` URIs, paginacao sob demanda e `<untrusted_page_content>` em `page-query.ts` | Apenas `web_fetch` ativo por padrao; cap de 30k chars + `capForContext` (50 KB / 2.000 linhas), mas paginas HTML cheias de navbars/boilerplate desperdicam boa parte do limite | `pi-web-access` em densidade util por token; `nycode` em pegada minima |
| Seguranca geral e manutencao | `37.496` LOC, DOM XSS no Curator, symlink read em `README.md`, extracao de cookies/keychain/DPAPI, `!cmd` shell, `proxy` em `curl argv`, upload de videos locais sem restricao de workspace | `539` LOC em `extensions/web/index.ts` + `321` LOC em `_shared/web/`, zero dependencias de scraping/browser; lacunas pontuais: ignora `NYCODE_OFFLINE` e fora de `GUARDED_TOOLS` (`core/permissions/gate.ts:12`) | `nycode` (por larga margem) |

## 8. Veredito

- **Acao**: `ADICIONAR capacidade`
- **Classe**: `A`

### Justificativa

O codigo de `pi-web-access` nao pode ser aproveitado nem instalado devido a vulnerabilidades graves (DOM XSS no Curator com elevacao a curadoria do usuario, leitura arbitraria via symlink `README.md`, `chrome-cookies.ts` com comportamento de infostealer, `proxy` controlavel pelo modelo sem SSRF check, DNS rebinding e 37.5k LOC dominados por 48 provedores duplicados).

Ao mesmo tempo, a auditoria expoe a maior lacuna funcional real do `nycode` no Lote 1: `packages/coding-agent/src/extensions/web/index.ts` tem transporte SSRF exemplar, mas carece de busca web habilitavel por padrao, extracao limpa de artigo (Readability/Defuddle), suporte a PDF e spill paginavel para paginas grandes. Deve-se **adicionar essas capacidades em implementacao clean-room sobre o transporte com DNS pinning ja existente no `nycode`**:

1. **Extracao local moderna sobre `httpFetch` DNS-pinned**: adicionar camada opt-in ou enxuta de extracao de conteudo principal (equivalente a Readability/Defuddle + limpeza de `data:` URIs e suporte a `declared-web-links`), alem de extracao local de PDF (`unpdf` ou parser seguro) sem envio a servicos remotos por padrao (`allowRemoteHostedProviders: false`).
2. **Spill paginavel em cache hardened + delimitacao `<untrusted_page_content>`**: substituir o descarte silencioso acima de `30.000` chars em `web/index.ts:118-122` por cache local com `O_NOFOLLOW`/`0o600` e leitura fatiada (`offset`/`limit`/`find`), aplicando `<untrusted_page_content>` e roteamento para modelo rapido em `answerFromPage` (em vez de `ctx.model`).
3. **Busca web plugavel e enxuta (3 a 5 provedores, nao 48)**: suportar provedores via API/env (ex.: Brave, Tavily, Exa, SearXNG self-hosted) + respeitar `NYCODE_OFFLINE` e integrar `web_fetch`/`web_search` ao gate de permissoes (`core/permissions/gate.ts`).
4. **Rejeitar expressamente**: extracao de cookies de navegadores (`chrome-cookies.ts`), `!cmd` shell em config, parametro `proxy` controlado pelo modelo, Curator web app e upload automatico de videos locais.
