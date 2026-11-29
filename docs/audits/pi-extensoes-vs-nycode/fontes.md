# Fontes, Rastreabilidade, Coleta MCP, Vetting e Lacunas

Registro completo de versões, SHAs, consultas nos 11 servidores MCP, APIs primárias, estatísticas do `codegraph`, resumo do vetting `presente-de-grego`, metodologia `o200k_base` e lacunas declaradas da auditoria (`2026-11-29`).

## 1. Repositório `nycode` e Isolamento

| Artefato | Caminho local | Ref / Branch | SHA | Modo |
|---|---|---|---|---|
| `nycode` (worktree limpa auditada) | `~/source/nycode-audit-pi-ext` | `docs/pi-extensoes-vs-nycode` (base `origin/main`) | `34ac275fc223f573a27f8d7efafa2ffb53bbed1c` | Escrita restrita a `docs/audits/pi-extensoes-vs-nycode/` |
| `nycode` (checkout principal, índice `codegraph`) | `~/source/nycode` | Working tree local | N/A | Somente leitura + `codegraph sync` |
| `pi-ext-ref` (31 tarballs auditados) | `~/source/pi-ext-ref/<NN-slug>/pkg/` | Versões exatas npm (`npm pack --ignore-scripts`) | Ver Tabela 2 | Somente leitura; zero instalação/compilação/execução |

## 2. Inventário de Versões, SHAs e Vetting (`presente-de-grego`) das 31 Extensões Auditadas

Todas as 31 extensões foram baixadas via `npm pack --ignore-scripts` (sem scripts de ciclo de vida executados) e submetidas ao scanner `~/.nycode/agent/skills/presente-de-grego/scripts/grego.py --json` **antes** da leitura de código. Relatórios íntegros em [2026-11-29-vetting-grego.json](dados/2026-11-29-vetting-grego.json) e [2026-11-29-inventario-extensoes.json](dados/2026-11-29-inventario-extensoes.json).

| # | Pacote | Versão | Tarball SHA-256 (16 hex) | Git HEAD (10 hex) | Arq. tarball | Reconc. | `grego.py` (high/med/low) |
|---:|---|---|---|---|---:|---|---|
| 01 | `pi-subagents` | `0.90.0` | `99ffc533c211ed94` | `f8248a7d08` | 803 | 100% | `0H / 2M / 0L` |
| 02 | `pi-mcp-adapter` | `7.0.1` | `2a8cfcb44b9013df` | `0beff98460` | 269 | 100% | `1H / 2M / 0L` |
| 03 | `context-mode` | `2.2.4` | `462366b21d631ad5` | `311f2ee544` | 40 | 100% | `0H / 1M / 1L` |
| 04 | `pi-web-access` | `0.48.0` | `0ded14b90ec4e850` | `896d75bec5` | 114 | 100% | `0H / 1M / 2L` |
| 05 | `billion-context` | `0.1.218` | `7ad129fabb1f9194` | `459b5d23a5` | 47 | 100% | `1H / 2M / 0L` |
| 06 | `@plannotator/pi-extension` | `0.29.8` | `15a4e961a857a20b` | `1dc8e6ddd5` | 396 | 100% | `0H / 0M / 0L` |
| 07 | `@dietrichgebert/ponytail` | `5.3.3` | `c5246b2dbaf3b733` | `7801d06124` | 46 | 100% | `0H / 2M / 0L` |
| 08 | `pi-lens` | `4.5.3` | `54891b2b387bceea` | `823707f0fa` | 1250 | 100% | `3H / 1M / 1L` |
| 09 | `pi-acp` | `0.0.35` | `c80baacb62975ab9` | `41fb17a54f` | 5 | 100% | `1H / 0M / 0L` |
| 10 | `openwiki` | `0.9.0` | `8591d4ecd43310d0` | `c6cac5edfc` | 362 | 100% | `0H / 2M / 0L` |
| 11 | `@narumitw/pi-tui-kit` | `0.75.0` | `34c230a97d21ac93` | `1a970d7af3` | 127 | 100% | `1H / 0M / 0L` |
| 12 | `cc-safety-net` | `2.9.0` | `24f1d3d470be9723` | `cda6c3d204` | 26 | 100% | `0H / 2M / 0L` |
| 13 | `@tintinweb/pi-subagents` | `0.26.3` | `3a5cde2770c17e22` | `1d35501a1c` | 225 | 100% | `0H / 3M / 0L` |
| 14 | `pi-claude-bridge` | `0.13.1` | `0a21774b36243577` | `28c4125166` | 29 | 100% | `0H / 3M / 1L` |
| 15 | `@juicesharp/rpiv-ask-user-question` | `2.16.0` | `4105b14ae16008ab` | `a410e921cd` | 64 | 100% | `0H / 2M / 0L` |
| 16 | `gentle-pi` | `5.1.0` | `001cbe1eaf89d95e` | `f8424d1315` | 1642 | 100% | `2H / 56M / 1L` |
| 17 | `pi-agent-browser-native` | `0.9.47` | `7549afa914899641` | `3c5174dcd4` | 51 | 100% | `1H / 1M / 1L` |
| 18 | `gentle-engram` | `0.8.0` | `6acea0aa5faf963a` | `c6ba9e3c0e` | 59 | 100% | `1H / 3M / 0L` |
| 19 | `pi-mcp-extension` | `1.16.8` | `d121f2c11b2ae532` | `c5f5a9c8d8` | 54 | 100% | `0H / 2M / 0L` |
| 20 | `pi-hermes-memory` | `0.11.0` | `2babef74631b7192` | `ccdae89064` | 92 | 100% | `0H / 2M / 0L` |
| 21 | `betterwright` | `2.9.1` | `fce1a0cb3289c642` | `7aee003e7b` | 187 | 100% | `0H / 2M / 0L` |
| 22 | `@opengsd/gsd-core` | `1.24.0` | `ad303343c157b4ab` | `9302bb79b0` | 1487 | 100% | `18H / 6M / 0L` |
| 23 | `pi-fabric` | `0.140.2` | `32c4788e28b46151` | `cca98cf7a1` | 1758 | 100% | `1H / 2M / 0L` |
| 24 | `@quintinshaw/pi-dynamic-workflows` | `3.15.3` | `00a5617dd3328d54` | `4df9c3d25b` | 210 | 100% | `0H / 2M / 0L` |
| 25 | `pi-context-view` | `0.9.0` | `8153a0a331a01112` | `df0f9d97b3` | 61 | 100% | `0H / 2M / 0L` |
| 26 | `pi-powerline-footer` | `0.22.0` | `c3bf10d0730d22ca` | `eeacaa2ca5` | 40 | 100% | `0H / 2M / 0L` |
| 27 | `@ff-labs/pi-fff` | `0.11.0` | `d25cacb52974a8c9` | `95fd777c25` | 10 | 100% | `0H / 2M / 0L` |
| 28 | `pi-antigravity` | `0.16.0` | `93fc975bc9a199df` | `09c16ae49b` | 56 | 100% | `0H / 5M / 0L` |
| 29 | `pi-btw` | `0.8.1` | `30d3e7cdfed56ac7` | `374465f0a2` | 8 | 100% | `0H / 4M / 0L` |
| 30 | `pi-goal-x` | `0.35.4` | `c54f0ba6cedad7a9` | `21abba68c9` | 129 | 100% | `0H / 120M / 0L` |
| 31 | `@howaboua/pi-codex-conversion` | `5.1.3` | `43de3950c21cdb0a` | `2b3d95ca9d` | 1401 | 100% | `2H / 4M / 0L` |

## 3. CodeGraph e Inventário Estrutural do `nycode`

- **Sincronização**: executado `codegraph sync ~/source/nycode` antes de qualquer `rg` (`2` arquivos atualizados, `56` nós em `8,2 s`, estado final `Index is up to date`).
- **Estatísticas do grafo**: `5.726` arquivos (`4.514` TS, `898` Python, `129` TSX, `111` JS, `27` Swift, `21` YAML, `17` Rust, `8` C, `1` ObjC), `115.975` nós, `440.472` arestas (`496,33 MB`, `node:sqlite` WAL).
- **Consultas `codegraph explore` executadas (13 frentes)**: `subagent delegation team registry`, `mcp server runtime tools codemode`, `web_fetch web search dns pinning`, `memory extension persistent session`, `compaction microcompact context pruning`, `edit read write tool diff`, `lsp extension diagnostics client`, `permissions guard bash rules hooks`, `plan-mode plan-gate goal evaluator completion-gate`, `tui footer status-line ui-visual sticky-prompt`, `telemetry diagnostico context-usage crash-log`, `auth-storage oauth provider devin llama model-resolver`, `codemode durable chord git-checkpoint`.
- **Superfície inventariada no `nycode` (`34ac275fc`)**: `58` extensões embutidas em `packages/coding-agent/src/extensions/`, `9` grupos de recursos em `packages/coding-agent/resources/`, `12` pacotes workspace (`packages/*`), e inventário estrutural de `~/.nycode/agent` (`2` extensões pessoais `devin-accounts` e `subagent-accounts`, `1` pacote `antigravity-acp`, `1` plugin `claude-hud`, `15` servidores MCP configurados em `~/.nycode/agent/mcp.json` — apenas nomes, zero credenciais lidas).

## 4. Coleta Web em Todos os 11 Servidores MCP + APIs Primárias

Todos os 11 servidores MCP configurados em `~/.nycode/agent/mcp.json` foram acionados na Fase 0 em `2026-11-29` (`Perplexity` primeiro, seguido pelos demais em paralelo e `package-version-check` sobre os 92 candidatos npm do Top 100).

| Provedor MCP | Ferramentas acionadas | Chamadas OK / Erro | URLs únicas | Raízes únicas | Raízes exclusivas | Status / Falhas e limites | Arquivo bruto |
|---|---|---:|---:|---:|---:|---|---|
| `perplexity` | `perplexity_search` (3 queries com contrato de URLs) | `0 / 3` | 0 | 0 | **0** | Falha 3/3: sessão/cookie expirado (`No available search model for tier 'unknown'`). Mitigado pelos 8 provedores web independentes. | [2026-11-29-mcp-perplexity.json](dados/2026-11-29-mcp-perplexity.json) |
| `brave` | `brave_web_search` (2), `brave_llm_context` (1) | `3 / 0` | 69 | 67 | **50** | OK | [2026-11-29-mcp-brave.json](dados/2026-11-29-mcp-brave.json) |
| `exa` | `web_search_exa` (2) | `2 / 0` | 38 | 35 | **24** | OK | [2026-11-29-mcp-exa.json](dados/2026-11-29-mcp-exa.json) |
| `keenable` | `search_web_pages` (2) | `2 / 0` | 133 | 105 | **85** | OK | [2026-11-29-mcp-keenable.json](dados/2026-11-29-mcp-keenable.json) |
| `octen` | `broad_search` (1), `search` (1) | `2 / 0` | 87 | 77 | **62** | OK | [2026-11-29-mcp-octen.json](dados/2026-11-29-mcp-octen.json) |
| `parallel` | `web_search` (2 objetivos, 6 sub-queries) | `2 / 0` | 20 | 18 | **13** | OK | [2026-11-29-mcp-parallel.json](dados/2026-11-29-mcp-parallel.json) |
| `youcom` | `you-search` (2) | `2 / 0` | 58 | 43 | **24** | OK | [2026-11-29-mcp-youcom.json](dados/2026-11-29-mcp-youcom.json) |
| `nimble` | `nimble_search` (`focus: general`, 2 lookups) | `2 / 0` | 25 | 24 | **12** | OK | [2026-11-29-mcp-nimble.json](dados/2026-11-29-mcp-nimble.json) |
| `firecrawl` | `firecrawl_credit_usage` (1), `firecrawl_developer_search` (1), `firecrawl_search` (1) | `3 / 0` | 37 | 36 | **23** | OK (`1.025` créditos disponíveis verificados antes das buscas; 2 buscas cirúrgicas). | [2026-11-29-mcp-firecrawl.json](dados/2026-11-29-mcp-firecrawl.json) |
| `context7` | `resolve-library-id` (2), `query-docs` (1) | `3 / 0` | 2 | 1 | **0** | OK (resolveu docs do ecossistema Pi e retornou `8.337` bytes de referência). | [2026-11-29-mcp-context7.json](dados/2026-11-29-mcp-context7.json) |
| `package-version-check` | `get_latest_package_versions` (92 pacotes npm em 5 lotes) | `5 / 0` | — | — | — | OK (versões estáveis e datas confirmadas contra o registry npm) | [2026-11-29-mcp-package-version-check.json](dados/2026-11-29-mcp-package-version-check.json) |

### 4.1 Achados Exclusivos por Provedor Web (Amostra de Raízes Únicas)

Cada provedor trouxe URLs exclusivas que nenhum dos outros 7 retornou (`total_unique_roots` consolidado: **329** raízes distintas):

- **`keenable` (85 exclusivas)**: `cdn.jsdelivr.net/npm/@bachi/pi-coder@2.5.8/extensions/bash-command-collapse.ts`, `cdn.jsdelivr.net/npm/@ferologics/pi-extensions@0.11.1/deep-review`, `cdn.jsdelivr.net/npm/@ferologics/pi-extensions@0.11.1/pi-env-guard`, `cdn.jsdelivr.net/npm/@herbertgao/pi-agency/README.md`, `cdn.jsdelivr.net/npm/@saifymatteo/pi-extensions@0.1.31/NOTICE.md`
- **`octen` (62 exclusivas)**: `ai-chain.tw/apple-touch-icon.png`, `ai-chain.tw/en/blog/pi-agent-harness-composable-coding-agent`, `aiengineerguide.com/til/pi-coding-agent-packages`, `aisoftwaresystems.com/blog/what-is-pi-agent`, `aisoftwaresystems.com/wp-content/uploads/2024/08/ai-software-systems.png`
- **`brave` (50 exclusivas)**: `codeberg.org/dannyfritz/dotfiles/src/commit/f664a928974114b6c817c857f3e67d1a8c82b556/bin/pis`, `deb.nodesource.com/setup_4.x`, `deepakness.com/blog/pi-agent-setup`, `github.com/audstanley/nodejs-raspberry-pi`, `github.com/bootstrapdash/material-admin`
- **`exa` (24 exclusivas)**: `brucehopkins.dev/blog/how-to-set-up-pi-coding-agent-like-claude-code`, `buthonestly.io/pi-coding-agent-setup`, `degoog.org`, `docs.pi.dev/latest/extensions`, `docs.pi.dev/latest/packages`
- **`youcom` (24 exclusivas)**: `framerusercontent.com/images/EvZBPww7zbu7uJqWbfkY5OX1tOM.webp`, `github.com/fitchmultz/pi-fitch-kit`, `github.com/xtsoftwarelabs/neatcontext-plugins`, `opengraph.githubassets.com/0a1a2f9127435557dd02b8f582c5731b19a1e7a3310b6052b533713e9d65598d/narumiruna/pi-`, `opengraph.githubassets.com/1631b00bbb661749e58394db17346542e0490bd4d85563d054bc0ca8763a96e2/luongnv89/pi-e`
- **`firecrawl` (23 exclusivas)**: `agentic-ai.readthedocs.io/en/latest/AgentHarness/pi-dev`, `camo.githubusercontent.com/46ea4341e1c85ecc0ff34f2c013f52a1596dc6a8c6b50731e20b609691190397/68747470733a2f`, `camo.githubusercontent.com/e65110f1fe2b0c3d974b62d630e4d89165a27e69d4d5c55d72b88d5ae26aa47f/68747470733a2f`, `camo.githubusercontent.com/f965cced3d954e4ff5ff2b14212628cedc2cb12703ad25b98b3c038e8bccd4ca/68747470733a2f`, `composio.dev/content/top-pi-extensions`
- **`parallel` (13 exclusivas)**: `github.com/coctostan/pi-hashline-readmap`, `github.com/dcrcoder/pi-perm`, `linux.do/t/topic/2293134`, `linux.do/t/topic/2299002`, `pi.dev/packages/pi-better-edit`
- **`nimble` (12 exclusivas)**: `dev.to/composiodev/pi-agent-vs-opencode-after-100-hours-of-real-use-1mh7`, `github.com/accodev/awesome-pi`, `github.com/jmcombs/pi-extensions`, `github.com/unjs/jiti`, `iii.dev/blog/pi-vs-opencode-vs-iii`

### 4.2 APIs Primárias e Fóruns

- **API npm Search & Registry**: <https://registry.npmjs.org/-/v1/search> e <https://registry.npmjs.org/> (`2.711` pacotes únicos observados; `216` enriquecidos com downloads 1m/3m e manifesto `latest`).
- **API npm Downloads**: <https://api.npmjs.org/downloads/point/2026-10-30:2026-11-28/> e <https://api.npmjs.org/downloads/point/2026-08-01:2026-10-29/> (`87/87` pacotes scoped coletados com retry educado após rate-limit inicial `429`, `0` fallbacks).
- **Galeria Oficial Pi**: <https://pi.dev/packages> (`12` páginas principais + `17` buscas por categoria = `600` pacotes únicos).
- **Listas `awesome-pi`**: <https://github.com/shaftoe/awesome-pi-coding-agent> e <https://github.com/bubbleptr/awesome-pi>.
- **GitHub GraphQL / Search**: `427` repositórios enriquecidos com `stargazerCount`, `forkCount`, `issues(OPEN)`, `licenseInfo`, `pushedAt`, `commits_90d` e `HEAD:package.json`.
- **HN Algolia & Reddit**: HN Algolia retornou `238` ocorrências relevantes; Reddit `search.json` não autenticado retornou `0` itens (bloqueio anti-bot do endpoint público sem OAuth, mitigado pelas buscas `site:reddit.com` via `Brave`, `Keenable`, `Octen` e `You.com`).
- **Cross-check adicional**: ferramenta nativa `search_web` usada em `2` consultas de referência cruzada.

## 5. Metodologia de Medição de Tokens (`o200k_base`)

Todas as contagens de tokens desta auditoria foram medidas localmente sem chamadas de API pagas usando `tiktoken` com a codificação neutra `o200k_base` (mesma régua das auditorias `codex-vs-nycode` e `ohmypi-vs-nycode`), aplicada sobre:

- Descrições de `pi.registerTool`, `promptSnippet`, `promptGuidelines`, arquivos `.md` de habilidades e templates de prompt empacotados nos 31 tarballs em `~/source/pi-ext-ref/`.
- Superfícies equivalentes do `nycode` em `~/source/nycode-audit-pi-ext/packages/coding-agent/` (`prompt4` base `539` tok, quarteto padrão `622` tok, extensões embutidas e recursos).

## 6. Lacunas Declaradas e O Que Não Foi Lido

1. **Perplexity MCP offline**: todas as 3 chamadas falharam por cookie/sessão expirada no servidor local (`127.0.0.1:6042`). Mitigado pelos 8 demais MCPs web + `context7` + `package-version-check` + `search_web` + APIs oficiais.
2. **Reddit API pública**: `www.reddit.com/search.json` bloqueou requisições sem OAuth (`0` resultados diretos); menções Reddit foram capturadas indiretamente via índices dos MCPs web.
3. **Pacotes `#31..#100` fora da vaga `edit` (`69` pacotes)**: avaliados por metadados, manifesto npm, métricas GitHub, downloads e menções no ranking; **não** tiveram tarball baixado nem código lido (fora do corte `Top 30 + vagas de categoria`).
4. **Arquivos excluídos da leitura linha a linha dentro dos 31 tarballs auditados** (reconciliados em [2026-11-29-inventario-extensoes.json](dados/2026-11-29-inventario-extensoes.json) e detalhados em cada ficha):
   - Cópias compiladas redundantes em `dist/` e declarações `.d.ts` quando o código-fonte TypeScript equivalente (`src/` ou raiz) acompanha o mesmo tarball.
   - Binários, imagens, fontes, `.wasm`, `.map`, lockfiles gerados (`package-lock.json`), suites de testes unitários de terceiros (`tests/`, `*.test.*`), bases massivas de regras YAML/gramáticas (`pi-lens/rules/`: `991` arquivos YAML; `@plannotator/pi-extension/generated/`: `261` arquivos gerados), templates Markdown massivos não-runtime (`@opengsd/gsd-core/gsd-core/`: `694` templates) e bundles JS minificados monolíticos de servidores/frontends auxiliares (inspecionados estruturalmente e apontados em cada ficha).
5. **Execução em runtime e evals pagos**: conforme proibição expressa do escopo, nenhuma extensão foi instalada, compilada ou executada, e nenhuma rodada paga de `bench/` ou `packages/evals/` foi disparada; todos os achados Classe B trazem especificação completa de eval pareado para a fase de implementação.
