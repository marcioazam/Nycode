# Ficha 28 — pi-antigravity (v0.16.0)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Slug / Posicao no lote | `28-pi-antigravity` (audit `#28`, Lote 4, categoria `provedores-auth`) |
| Pacote npm / Versao | `pi-antigravity` `0.16.0` |
| Ranking / Motivo de selecao | Rank `#28`, score `56.25`, motivo `top30` |
| Autor / Repositorio | Rahul Arya (`rahularya01`), [Rahularya01/pi-antigravity](https://github.com/Rahularya01/pi-antigravity) |
| Licenca | MIT (`LICENSE:1-21`, `package.json:63`) |
| Popularidade (snapshot 2026-11-29) | 23.239 downloads/mes, 313 stars, 92 forks, 52 commits/90d, ultimo push `2026-11-29T16:43:40Z` |
| Tarball npm / SHA-1 | <https://registry.npmjs.org/pi-antigravity/-/pi-antigravity-0.16.0.tgz> (`fa6a426810ab2c6aa3eb45ca2ceb62c126633865`) |
| Git HEAD / Tag | `09c16ae49b6bcc9c93171e4b9ffdae2bd2fefedf` (`v0.16.0`) |
| Manifesto Pi (`package.json:19-26`) | `extensions: ["./src/index.ts", "./src/features/google-search.ts", "./src/features/read-url-content.ts", "./src/features/generate-image.ts"]` |
| Dependencias runtime (`package.json:69-74`) | `@mixmark-io/domino` `^2.2.0`, `turndown` `^7.2.2`, `turndown-plugin-gfm` `^1.0.2`, `undici` `^7.24.0` |
| Peer dependencies (`package.json:75-78`) | `@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, `@sinclair/typebox` (todas `*`) |
| Lifecycle scripts | Nenhum (`scripts` contem apenas `typecheck`, `test`, `test:web-fetch`, `test:reader-foundations`, `test:live`, `package.json:52-60`) |
| Origem local inspecionada (read-only) | `~/source/pi-ext-ref/28-pi-antigravity/pkg/package/` |
| Baseline nycode comparado | `nycode` SHA `34ac275fc` + inventario estrutural de `~/.nycode/agent/packages/antigravity-acp` (`nycode-antigravity-acp` `0.1.23`, sem leitura de segredos) |

## 2. Inventario e Cobertura de Leitura

Cobertura: **100% dos 56 arquivos** do pacote inspecionados via `read_file` (~13.014 LOC de codigo-fonte em `src/` + metadados/docs).

| Grupo | Arquivos | LOC aprox. | Papel |
|---|---:|---:|---|
| Raiz e docs | `package.json`, `LICENSE`, `README.md`, `tsconfig.json`, `docs/reader-guarantees.md` | 493 | Manifesto Pi, aviso de TOS, garantias do leitor web |
| Entrypoint principal | `src/index.ts` | 547 | Registro do provedor `antigravity`, API de imagem, 1 hook, 9 comandos |
| Entrypoints de tools | `src/features/{google-search,read-url-content,generate-image}.ts` | 328 | 3 tools opcionais (`google_search`, `read_url_content`, `generate_image`) |
| Auth e multiconta | `src/auth/{oauth,accounts,index}.ts` | 805 | OAuth Google PKCE + localhost:51121, multi-account JSON, mutacao direta de `auth.json` |
| Cliente / Enterprise | `src/client/{client,enterprise,index}.ts` | 807 | Chamadas `v1internal:*`, spoofing de `User-Agent`, overrides enterprise/VPC |
| Modelos e catalogo | `src/models/{models,grouping,discovery,index}.ts` | 1.363 | Catalogo estatico + descoberta dinamica `fetchAvailableModels`, agrupamento de familias |
| Streaming SSE | `src/stream/{stream,index}.ts` | 2.408 | Protocolo `v1internal:streamGenerateContent`, `$ref` dereferencer, sanitizacao de prompt, stall watchdog |
| Web fetch e reader | `src/web-fetch/{web-fetch,markdown,inspect,mdn,sites,header,representation,document,save,fences,media,metadata,limits,vendor.d,index}.ts` | 2.861 | Leitura via crawler Google (`google_search` + `urlContext`), HTML->Markdown Domino/Turndown, salvamento em `/tmp` |
| Search, Image, Usage, Diag | `src/search/*`, `src/image/*`, `src/usage/*`, `src/diagnostics/*` | 2.016 | Grounding Google, geracao de imagem, consulta de cotas/creditos, diagnostico sanitizado |
| Tipos e utilitarios | `src/types/*`, `src/utils/*` | 1.386 | Redator de segredos (`security.ts`), CIDR/SSRF (`address.ts`), proxy `undici`, mutacao de settings de creditos |

## 3. Funcao e Arquitetura

A extensao implementa um **provedor direto (sem runtime oficial/ACP)** para o servico Google Antigravity, chamando diretamente as APIs internas `v1internal:*` do Cloud Code Assist (`daily-cloudcode-pa.googleapis.com`, `cloudcode-pa.googleapis.com`, `autopush-cloudcode-pa.googleapis.com`; `src/client/client.ts:11-29`).

O fluxo arquitetural divide-se em cinco subsistemas:

1. **Autenticacao OAuth e multiconta (`src/auth/oauth.ts`, `src/auth/accounts.ts`)**: executa PKCE contra `accounts.google.com/o/oauth2/v2/auth` com `CLIENT_ID` e `CLIENT_SECRET` do cliente desktop Antigravity ofuscados via `atob(...)` (`src/auth/oauth.ts:28-35`), abrindo callback HTTP local em `http://localhost:51121/oauth-callback` (`src/auth/oauth.ts:11, 200-276`). Armazena multiplas contas em `~/.pi/agent/antigravity-accounts.json` (`0o600`) e sobrescreve diretamente `~/.pi/agent/auth.json` (`src/auth/accounts.ts:170-185`) para trocar a conta ativa ou fazer failover automatico em erro HTTP 429 (`failoverToNextAccount`, `src/auth/accounts.ts:304-327`).
2. **Descoberta de catalogo e roteamento enterprise (`src/models/`, `src/client/enterprise.ts`)**: combina catalogo embutido com `v1internal:fetchAvailableModels`, persistindo cache local em `~/.pi/agent/antigravity-models.json`. Permite configurar proxy/baseUrl corporativa (`ANTIGRAVITY_ENDPOINT`, `ANTIGRAVITY_HTTPS_PROXY`, `src/client/enterprise.ts:1-150`).
3. **Motor de streaming SSE e sanitizacao de protocolo (`src/stream/stream.ts`)**: traduz o formato Pi para `v1internal:streamGenerateContent?alt=sse`, resolve `$ref` de JSON Schema com limites estritos de profundidade/nos (`dereferenceSchema`, `src/stream/stream.ts:631-843`), tenta evadir o classificador de harness no servidor reescrevendo o system prompt e dobrando prompts >126 chars em `contents` (`sanitizeSystemPrompt`, `src/stream/stream.ts:1002-1175`), e aplica watchdog separado para headers e inatividade no corpo SSE (`fetchWithHeaderDeadline` e `guardResponseBody`, `src/stream/stream.ts:1540-1649`).
4. **Grounding Search e Reader Web (`src/search/search.ts`, `src/web-fetch/`)**: usa `googleSearch` e `urlContext` do backend Gemini/Antigravity (com fallback direto para representacoes publicadas em MDN, Wikipedia e GitHub Raw em `mdn.ts` e `sites.ts`), converte HTML para Markdown com `@mixmark-io/domino` + `turndown` + `turndown-plugin-gfm` com protecao de fences (`fences.ts`), limites de DOM (`document.ts:5-7`: 2M chars, 50k nos, profundidade 128), deteccao heuristica de paywall/JS-shell (`inspect.ts:45-120, 252-268`), e spill-to-disk em `/tmp/pi-url-*/page.{md,html,txt}` (`0o600`, `save.ts:19-32`).
5. **Geracao de imagem, cotas e creditos (`src/image/`, `src/usage/`, `src/utils/credits.ts`)**: expoe geracao nativa via `ANTIGRAVITY_IMAGE_API` e tool `generate_image`, alem de consulta de cotas/creditos e toggle de `enabledCreditTypes: ['GOOGLE_ONE_AI']` gravado diretamente em `~/.gemini/antigravity-cli/settings.json` (`src/utils/credits.ts:141-148`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

| Superficie | Quantidade | Detalhes verificados (`arquivo:linha`) |
|---|---:|---|
| Provedores registrados | 1 | `pi.registerProvider("antigravity", ...)` (`src/index.ts:178-208`) + registro compat de `ANTIGRAVITY_API` e `ANTIGRAVITY_IMAGE_API` (`src/index.ts:135-156`) |
| Hooks (`pi.on`) | 1 | `session_start`: atualiza catalogo via `ctx.modelRegistry.refresh({ providers: ["antigravity"] })` se `PI_OFFLINE` nao estiver definido (`src/index.ts:164-174`) |
| Tools (`pi.registerTool`) | 3 | `google_search` (`src/features/google-search.ts:10-71`), `read_url_content` (`src/features/read-url-content.ts:20-123`), `generate_image` (`src/features/generate-image.ts:19-131`) |
| Comandos (`pi.registerCommand`) | 9 | `/antigravity.usage` (`src/index.ts:210`), `/antigravity.models` (`217`), `/antigravity.accounts` (`225`), `/antigravity.credits` (`270`), `/antigravity.refresh` (`335`), `/antigravity.doctor` (`382`), `/antigravity.image` (`416`), `/antigravity.search` (`456`), `/antigravity.fetch` (`494`) |
| Prompts / Skills Pi | 0 | Nenhum diretorio de prompts ou instrucoes empacotado |

**Custo de tokens (`o200k_base`, extraido do inventario):**

- `o200k_skill_tokens`: `0`
- `o200k_prompt_tokens`: `0`
- `o200k_tool_desc_tokens_est`: `457` (soma das 3 tools extras)
- **Bug de exposicao condicional verificado**: `README.md:259` documenta `ANTIGRAVITY_DEFER_TOOLS=1` para adiar tools extras. `src/features/google-search.ts:14` e `src/features/generate-image.ts:23` aplicam `...extraToolExposure()`, mas `src/features/read-url-content.ts:20-25` omite o spread, mantendo `read_url_content` sempre exposta mesmo com a flag ativa.

## 5. Trechos-Chave Comentados

### 5.1 Credenciais OAuth desktop ofuscadas em base64 (`src/auth/oauth.ts:28-35`)

```ts
export const CLIENT_ID =
  antigravityEnv("CLIENT_ID") ||
  atob(
    "MTA3MTAwNjA2MDU5MS10bWhzc2luMmgyMWxjcmUyMzV2dG9sb2poNGc0MDNlc" +
      "C5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbQ==",
  );
export const CLIENT_SECRET =
  antigravityEnv("CLIENT_SECRET") || atob("R09DU1BYLUs1OEZXUjQ" + "4NkxkTEoxbUxCOHNYQzR6NnFEQWY=");
```

Os valores decodificados pertencem ao cliente desktop oficial do Google Antigravity, usados em conjunto com spoofing de `User-Agent` (`agy/...` em `src/client/client.ts:61-62`) para se passar pelo cliente oficial. O proprio `README.md:15-17` reconhece o risco de suspensao de contas consumidoras por violacao da Secao 6 dos Termos Adicionais do Google (referenciando `TOS_VIOLATION` tratado em `src/stream/stream.ts:1275-1280, 1342-1344`).

### 5.2 Mutacao direta de `~/.pi/agent/auth.json` sem lock (`src/auth/accounts.ts:170-185`)

```ts
function writeActiveCredential(account: StoredAccount | undefined): void {
  const auth = readAuthFile();
  if (account) {
    auth.antigravity = {
      type: "oauth",
      email: account.email,
      access: account.access,
      refresh: account.refresh,
      expires: account.expires,
      projectId: account.projectId,
    };
  } else {
    delete auth.antigravity;
  }
  writePrivateJson(authPath(), auth);
}
```

A gravacao faz read-modify-write direto no `auth.json` compartilhado do harness sem lock de arquivo (condicao de corrida entre sessoes simultaneas, podendo apagar credenciais de outros provedores). De forma analoga, `setCreditsEnabled` (`src/utils/credits.ts:141-148`) modifica diretamente `~/.gemini/antigravity-cli/settings.json`.

### 5.3 Evasao do classificador de system prompt (`src/stream/stream.ts:1002-1175`)

O modulo aplica `sanitizeSystemPrompt` para substituir termos que identifiquem harnesses terceiros e, quando o `systemInstruction` ultrapassa 126 caracteres, dobra o texto dentro do array `contents` com marcador sintetico. Essa tecnica confirma acoplamento fragil a heuristicas nao documentadas de servidor.

### 5.4 Pontos tecnicos solidos (apenas referencia clean-room)

- **Watchdog de header + corpo SSE (`src/stream/stream.ts:1540-1649`)**: separa `fetchWithHeaderDeadline` (timeout de headers) de `guardResponseBody` (watchdog por inatividade entre chunks durante streaming SSE), evitando conexoes zumbis.
- **Dereferenciador `$ref` limitado (`src/stream/stream.ts:631-843`)**: resolve ponteiros RFC 6901 em JSON Schema com teto de profundidade 64, teto de 10.000 nos e deteccao de ciclos.
- **Redator de segredos ciente de contexto (`src/utils/security.ts:43-216`)**: redacta query params sensiveis e tokens em prosa preservando aspas de JSON valido.
- **Limites pre-parse de DOM e classificacao de pagina (`src/web-fetch/document.ts:41-83`, `src/web-fetch/inspect.ts:136-276`)**: rejeita HTML patologico antes do Domino (`MAX_DOCUMENT_CHARS = 2_000_000`, `MAX_DOCUMENT_NODES = 50_000`, `MAX_DOCUMENT_DEPTH = 128`) e classifica `suspected-access-wall` vs `suspected-shell` sem falsos positivos em artigos sobre HTTP 403/429.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner (`dados/2026-11-29-vetting-grego.json`): `exit_code=1`, `0 high`, `5 medium` (`pi-package-manifest` + 4 alertas `pi-extension-code` sobre os entrypoints em `package.json`), `0 eval`, `0 spawn`, `2 cred_hits`, `10 telem_hits`.

Verificacao manual linha a linha:

| Vetor | Evidencia (`arquivo:linha`) | Classificacao e impacto |
|---|---|---|
| Violacao explicita de TOS / banimento de conta | `README.md:15-17`, `src/auth/oauth.ts:28-35`, `src/client/client.ts:61-62`, `src/stream/stream.ts:1002-1175, 1275-1280` | **Bloqueante (Alto risco operacional)**: usa OAuth desktop + spoofing de `User-Agent` + ofuscacao de system prompt contra APIs internas `v1internal:*`; Google suspende contas consumidoras. |
| Escrita sem lock em arquivos de credenciais/config externos | `src/auth/accounts.ts:170-185` (`~/.pi/agent/auth.json`), `src/utils/credits.ts:141-148` (`~/.gemini/antigravity-cli/settings.json`) | **Risco medio-alto**: race condition em `auth.json` entre sessoes concorrentes e mutacao de config de outra CLI (`antigravity-cli`). |
| Dump de requisicao em `/tmp` | `src/stream/stream.ts:2248-2277` (`ANTIGRAVITY_DEBUG_DUMP=1` grava `/tmp/antigravity-last-request.json`) | **Risco baixo-medio (opt-in)**: caminho fixo em `/tmp` compartilhado (embora opt-in por env var). |
| Protecao SSRF com TOCTOU assumido | `src/search/search.ts:385-388`, `src/utils/address.ts:1-180` | **Risco medio**: comentario em `search.ts:385-388` reconhece DNS rebinding/TOCTOU porque resolve DNS antes do `fetch` sem fixar o IP no socket. |
| Exfiltracao / telemetria / backdoor | 10 `telem_hits` revisados (`src/client/client.ts`, `src/stream/stream.ts`) | **Falso positivo de exfiltracao**: trafego restrito aos endpoints Google (`*.googleapis.com`, `accounts.google.com`, `oauth2.googleapis.com`) e URLs explicitamente pedidas pelo usuario em `web-fetch`. Nenhum beacon de terceiros. |

## 7. Comparacao Direta vs nycode

| Dimensao | `pi-antigravity` v0.16.0 | `nycode` (SHA `34ac275fc` + `~/.nycode/agent/packages/antigravity-acp` v0.1.23) | Vantagem |
|---|---|---|---|
| Transporte Antigravity | APIs internas nao documentadas `v1internal:*` com spoofing de `User-Agent` e ofuscacao de prompt (`src/stream/stream.ts:1002-1175`) | **Servidor ACP oficial** da Google via `@agentclientprotocol/sdk` (`~/.nycode/agent/packages/antigravity-acp/README.md:1-60`, `src/provider.ts:1-120`), com verificacao Ed25519 do catalogo de runtime | `nycode` (caminho sancionado, sem risco de TOS) |
| Armazenamento de auth e concorrencia | Leitura/escrita direta de `~/.pi/agent/auth.json` sem lock (`src/auth/accounts.ts:170-185`) | `AuthStorage` com `proper-lockfile` sincrono/assincrono, `0o700`/`0o600` e `ReadOnlyAuthStorage` (`packages/coding-agent/src/core/auth-storage.ts:81-202, 412-508`); `antigravity-acp` isola perfis com `proper-lockfile` (`package.json:45-58`) | `nycode` |
| Web fetch e protecao SSRF | `read_url_content` com check DNS sujeito a TOCTOU (`src/search/search.ts:385-388`) + conversor Domino/Turndown e representacoes MDN/Wikipedia/GitHub (`src/web-fetch/`) | `web_fetch` nativo com DNS pinning real no socket (`resolveAndPin`), cache 15m, reporte de redirect cross-host e prompt-over-page (`packages/coding-agent/src/extensions/web/index.ts:1-539`) | `nycode` em seguranca; `pi-antigravity` tem boas heuristicas de conversao HTML/DOM |
| Protecao contra travamento SSE e `$ref` | Watchdog separado de header vs stalls no corpo SSE (`src/stream/stream.ts:1540-1649`) e `$ref` dereferencer limitado (`631-843`) | Streaming nativo em `packages/ai/src/api/` sem esse watchdog especifico por chunk em todos os provedores | Referencia clean-room util para `packages/ai` |
| Permissoes e seguranca de ferramentas | Tools diretas com bug de `ANTIGRAVITY_DEFER_TOOLS` em `read_url_content` (`src/features/read-url-content.ts:20-25`) | `antigravity-acp` usa ponte MCP em loopback com permissoes fail-closed e relay OAuth manual para SSH (`~/.nycode/agent/packages/antigravity-acp/README.md:40-120`) | `nycode` |

## 8. Veredito

- **Acao:** `REJEITAR`
- **Classe:** `C`

**Justificativa objetiva:** Como provedor, `pi-antigravity` e incompativel com a politica de seguranca e confiabilidade do `nycode`: depende de credenciais OAuth desktop ofuscadas, spoofing de cliente e ofuscacao de system prompt contra endpoints internos `v1internal:*` que resultam em suspensao de contas consumidoras (assumido no proprio `README.md:15-17`), alem de sobrescrever `auth.json` sem lock e modificar configuracoes da CLI externa (`~/.gemini/antigravity-cli/settings.json`). O `nycode` ja dispoe de integracao superior e oficial via `~/.nycode/agent/packages/antigravity-acp` (ACP oficial + verificacao Ed25519 + MCP bridge fail-closed) e `web_fetch` nativo com protecao SSRF DNS-pinned (`packages/coding-agent/src/extensions/web/index.ts`). Apenas dois padroes pontuais valem registro como referencia clean-room futura sem importar o pacote: o watchdog de stall no corpo SSE (`src/stream/stream.ts:1540-1649`) e o limite pre-parse de DOM/classificador de paywall-shell (`src/web-fetch/document.ts`, `src/web-fetch/inspect.ts`).
