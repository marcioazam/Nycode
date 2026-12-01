# Achado 10 — Extracao Web (Readability/PDF), Cache Paginavel Hardened e Busca Plugavel

- **Classificacao:** Classe B (adiciona/altera capacidade voltada ao modelo e superficie de ferramentas/prompts; exige eval pareado em `packages/evals/` e/ou `bench/`)
- **Acao:** ADICIONAR capacidade (evoluir `packages/coding-agent/src/extensions/web/` sobre o transporte `httpFetch` DNS-pinned existente)
- **Prioridade:** P1
- **Tamanho:** G
- **Extensoes de origem:** `pi-web-access` (`0.48.0`, licenca `MIT`, [04-pi-web-access.md](../fichas/04-pi-web-access.md))

## 1. Problema e Trace Concreto no nycode

O modulo web nativo do nycode (`packages/coding-agent/src/extensions/web/index.ts:1-539` e `packages/coding-agent/src/extensions/_shared/web/web-transport.ts:38-74`) ja possui um transporte de rede superior em seguranca contra SSRF — com DNS pinning real por hop (`resolveAndPin` + `pinnedLookup` + `httpFetch`), bloqueio completo de faixas privadas IPv4/IPv6/NAT64 (`web/index.ts:128-150`), teto fail-closed de 10 MiB (`web/index.ts:32`) e bloqueio de redirect cross-host (`web/index.ts:504-514`).

Contudo, quatro lacunas funcionais e de seguranca limitam o aproveitamento real desse transporte:

1. **Extracao basica e sem suporte a PDF (`web/index.ts:424-426`):** `pageBody()` aplica apenas `htmlToMarkdown` baseado em regex linear (`_shared/web/html-markdown.ts:1-212`) e trata qualquer resposta nao-HTML como texto cru. Paginas modernas com navbars/sidebars extensos consomem quase todo o teto de `30.000` chars (`web/index.ts:24,118-122`) com ruido ou `data:` URIs gigantes, e URLs de PDF sao decodificadas como binario corrompido.
2. **Descarte silencioso acima de 30k chars sem paginacao e `answerFromPage` usando modelo caro sem delimitacao (`web/index.ts:118-122,400-421,523-529`):**
   - Trace concreto: o agente chama `web_fetch({ url: "https://docs.example.com/spec" })`. O conteudo convertido tem 110k chars; `capFetchChars()` (`web/index.ts:118-122`) corta tudo apos 30.000 chars sem gravar o restante para leitura sob demanda. Se o agente passa `prompt`, `answerFromPage()` (`web/index.ts:407-417,524`) invoca `ctx.model` (o modelo principal caro) passando o corpo da pagina **sem delimitacao** `<untrusted_page_content>`.
3. **`web_search` desligada por padrao e presa a scraping fragil (`web/index.ts:22,430-469`):** `web_search` so ativa com `NYCODE_KEEP_WEB_SEARCH=1` e faz scraping HTML de `html.duckduckgo.com` (`web/index.ts:22`), que falha com frequencia sob rate limit.
4. **Lacunas de governanca (`web/index.ts:431-538`, `core/permissions/gate.ts:12`):** `web_fetch` e `web_search` nao verificam `NYCODE_OFFLINE` e nao estao integrados a `GUARDED_TOOLS` em `packages/coding-agent/src/core/permissions/gate.ts:12`.

## 2. Como as Extensoes Pi Resolvem

`pi-web-access@0.48.0` valida quatro pecas arquiteturais de alto valor — apesar de o pacote em si ser inaceitavel por vulnerabilidades graves (DOM XSS em `curator-page.ts:1611-1624`, symlink read em `github-extract.ts:770-784`, extracao de cookies/DPAPI em `chrome-cookies.ts:491-513`, `proxy` controlavel pelo modelo sem SSRF check e 48 provedores inflando o pacote para 37,5k LOC):

- **Extracao limpa + PDF local (`extract.ts`, `data-uri-sanitize.ts`, `pdf-extract.ts`):** negociacao `text/markdown`, `@mozilla/readability` + conversao para Markdown + remocao de `data:` URIs pesados, extracao local de PDF (`unpdf`) e **`allowRemoteHostedProviders: false` por padrao** (`extract.ts:836-838`) para nunca enviar URLs do usuario a scrapers terceiros silenciosamente.
- **Cache em disco hardened com paginacao (`storage.ts:182-209,313-327`, `index.ts:2207`):** persiste o corpo extraido completo com `O_DIRECTORY | O_NOFOLLOW`, `O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW`, modo `0o700`/`0o600`, `fsyncSync`, `renameSync` e validacao de `dev`/`ino` contra TOCTOU, permitindo fatiamento sob demanda (`offset`, `limit`, `findText`) sem perder o fim de documentos longos.
- **Delimitacao contra prompt injection (`page-query.ts:143-155`):** envolve o texto extraido em `<untrusted_page_content>` (com escape de tags de fechamento) antes de entregar a um modelo auxiliar.
- **Busca multi-provedor com filtros:** provedores via API oficial (Brave, Tavily, Exa, SearXNG self-hosted) com failover configuravel e filtro de dominio/recencia.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room sobre `httpFetch` DNS-pinned):**
  1. Camada de extracao Readability/Markdown + strip de `data:` URIs + extracao local de PDF sobre o `httpFetch` DNS-pinned existente (sempre `allowRemoteHostedProviders: false` por padrao).
  2. Cache em disco hardened (`O_NOFOLLOW`, `0o600`, validacao `dev`/`ino`, TTL + cap de entradas/bytes) com paginacao (`offset`, `limit`, `find`) no proprio `web_fetch` (ou leitura por `cacheId`), evitando explodir o numero de tools.
  3. Delimitacao `<untrusted_page_content>` com escape de fechamento + roteamento para modelo rapido/barato em `answerFromPage` (com fallback para `ctx.model`).
  4. Busca web plugavel enxuta com **3 a 5 provedores** (Brave, Tavily, Exa, SearXNG self-hosted + fallback DuckDuckGo opt-in), desativada em `NYCODE_OFFLINE=1` e sujeita a `core/permissions/gate.ts`.
- **Rejeitado expressamente:** `chrome-cookies.ts` (extrator de cookies/Keychain/DPAPI), `!cmd` shell em config, parametro `proxy` controlado pelo modelo, aplicativo web Curator (`curator-server.ts`/`curator-page.ts`), `git clone` automatico de repositorios GitHub sem `core.symlinks=false`, upload automatico de videos locais e os 43 provedores excedentes.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | `web_fetch` ja ativo: ~+40 a +80 tokens pelos novos parametros opcionais (`offset`, `limit`, `find`); `web_search` (quando configurado provedor ou habilitado): ~150-220 tokens (ou **0 tokens** em modo `deferred` via `tool_search`). Reducao forte de tokens **por resposta** ao eliminar navbars/boilerplate e `data:` URIs |
| Latencia no caminho critico | Extracao Readability/DOM ~10-40 ms (com limites pre-parse de DOM); `answerFromPage` fica significativamente mais rapido e barato usando modelo rapido; hits de cache em disco em < 2 ms |
| Manutencao / LOC | ~900-1.300 LOC em 5-6 arquivos modulares sob `packages/coding-agent/src/extensions/web/` (cada arquivo < 800 linhas e <= 7 arquivos/dir) |
| Seguranca | Preserva 100% do DNS pinning anti-SSRF do nycode; adiciona `O_NOFOLLOW`/`0o600` no cache, escape em `<untrusted_page_content>`, respeito fail-closed a `NYCODE_OFFLINE` e integracao a `core/permissions/gate.ts` |
| Licenca / atribuicao | Implementacao clean-room inspirada em `pi-web-access@0.48.0` (`MIT`); dependencias novas opcionais (`@mozilla/readability` Apache-2.0, `linkedom` ISC, `turndown` MIT, `unpdf` MIT) exigem pin de versao exata, `--ignore-scripts` e revisao de lockfile conforme `AGENTS.md` |

Riscos operacionais: (1) HTML patologico causando consumo excessivo de CPU/RAM no parser DOM — mitigar com limites pre-parse (max 2M chars, max 50k nos, profundidade max 128, inspirado em `28-pi-antigravity.md`) caindo para o `htmlToMarkdown` linear existente; (2) mudanca de comportamento do modelo ao usar `web_fetch` paginado ou `web_search` — por isso este achado e **Classe B** e exige eval pareado antes de promover a padrao.

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/core/permissions/gate.ts` — incluir `web_fetch` e `web_search` em `GUARDED_TOOLS` (`gate.ts:12`) e checar `NYCODE_OFFLINE` fail-closed.
- `packages/coding-agent/src/extensions/web/extract.ts` — pipeline local sobre `httpFetch`: negociacao `text/markdown`, extracao de artigo principal (Readability + Markdown com strip de `data:` URIs e limite pre-parse de DOM, fallback para `htmlToMarkdown` linear), e extracao local de PDF (`application/pdf`).
- `packages/coding-agent/src/extensions/web/cache-store.ts` — cache em disco em `<agentDir>/cache/web/` com `O_DIRECTORY | O_NOFOLLOW`, `O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW` (`0o600`), `fsyncSync`, `renameSync`, checagem `dev`/`ino`, TTL (padrao 15m via `CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS`), teto de 128 entradas / 64 MiB e consulta fatiada (`offset`, `limit`, `find`).
- `packages/coding-agent/src/extensions/web/search-providers.ts` — adaptadores enxutos (3-5 provedores: `brave`, `tavily`, `exa`, `searxng`, `duckduckgo` opt-in) passando exclusivamente pelo `httpFetch` DNS-pinned (exceto SearXNG explicitamente configurado pelo usuario como host local confiavel), com filtros `allowed_domains`/`blocked_domains` e respeito a `NYCODE_OFFLINE`.
- `packages/coding-agent/src/extensions/web/index.ts` — integrar `extract.ts`, `cache-store.ts`, `search-providers.ts`, envolver conteudo entregue ao modelo em `<untrusted_page_content>` (escapando `</untrusted_page_content>`) e selecionar modelo rapido disponivel em `answerFromPage` (`web/index.ts:400-421,523-529`) com fallback para `ctx.model`.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type ExtractedDocument =
  | { readonly kind: "markdown"; readonly title?: string; readonly text: string; readonly source: "native-md" | "readability" | "linear-fallback" }
  | { readonly kind: "pdf-text"; readonly pages: number; readonly text: string }
  | { readonly kind: "plain-text"; readonly text: string };

export type SearchProviderId = "brave" | "tavily" | "exa" | "searxng" | "duckduckgo";

export interface WebSearchConfig {
  readonly provider: SearchProviderId;
  readonly endpoint?: string;
  readonly apiKeyEnv?: string;
}

export type CacheReadResult =
  | { readonly kind: "hit"; readonly slice: string; readonly totalChars: number; readonly nextOffset?: number }
  | { readonly kind: "miss" };
```

### Testes

- `packages/coding-agent/test/extensions/web-extract-and-pdf.test.ts` — extracao Readability removendo boilerplate, strip de `data:` URIs, fallback linear em HTML patologico, extracao de fixture PDF local, e escape seguro de `</untrusted_page_content>`.
- `packages/coding-agent/test/extensions/web-cache-hardening.test.ts` — criacao `0o700`/`0o600`, recusa fail-closed de symlink (`O_NOFOLLOW`), paginacao `offset`/`limit`/`find`, eviccao por TTL e teto de tamanho.
- `packages/coding-agent/test/extensions/web-search-providers.test.ts` — mocks HTTP dos 4 provedores principais + filtros `allowed_domains`/`blocked_domains`, bloqueio em `NYCODE_OFFLINE=1` e integracao com `core/permissions/gate.ts` (nenhuma chamada real de rede, usando `allowNetwork()` apenas para loopback mock se necessario).

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe B:** altera o formato do conteudo retornado por `web_fetch`, introduz parametros de paginacao e habilita `web_search` plugavel — impactando diretamente a selecao de ferramentas, o numero de turnos e a qualidade das respostas do modelo.
- **Eval pareado obrigatorio (baseline vs. candidato):**
  1. Criar/estender suite pareada deterministica em `packages/evals/` (fixtures locais servidas via loopback com paginas HTML densas, PDFs e docs > 30k chars) e rodar comparacao pareada **nycode baseline vs. nycode candidato** em `bench/` sob `--budget-usd` explicito.
  2. **Regra de custo:** nao rerodar bracos de referencia guardados (`cc-vanilla` / `pi-vanilla`); comparar sempre contra o baseline nycode pareado e as referencias ja armazenadas em `docs/bench/RUNBOOK.md`.
  3. **Criterios estatisticos de promocao (gate Classe B):**
     - Taxa de resolucao: limite inferior do **IC90 >= -10 pp** em relacao ao baseline (sem regressao significativa; ganho esperado nas tarefas com docs longos/PDF/busca).
     - Eficiencia: razao de **custo USD e turnos <= 1,10** vs. baseline (idealmente <= 1,00 gracas ao modelo rapido em `answerFromPage` e menos boilerplate).
- **Verificacao deterministica complementar:** `npm run check`, `./test.sh`, `python3 bench/contract/speed.py` e validacao de `bench-pr` (`python3 bench/run.py affects --base main --head HEAD`).
- **Criterios de aceite:**
  1. Todas as suites unitarias/integracao passam com >= 80% de cobertura no diff.
  2. `httpFetch` DNS-pinned continua sendo o unico transporte; `NYCODE_OFFLINE=1` bloqueia `web_fetch` e `web_search`; `core/permissions/gate.ts` audita ambos.
  3. Eval pareado aprova nos limites IC90 >= -10 pp e custo/turnos <= 1,10.
- **Rollback (two-way door):** manter `web_search` e Readability/PDF atras de flag de configuracao durante o rollout inicial (`web.extractMode`, `web.search.provider`); desabilitar a flag ou reverter o commit restaura instantaneamente o `web_fetch` linear anterior e o cache em memoria sem efeitos colaterais em disco (`<agentDir>/cache/web/` e descartavel).
