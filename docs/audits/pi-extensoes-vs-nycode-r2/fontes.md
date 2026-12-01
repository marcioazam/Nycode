# Fontes, Coleta MCP, Vetting (`presente-de-grego`), CodeGraph e Lacunas (Onda 2)

Registro reproduzível de versões, SHAs, reconciliação `100%` de tarballs, consultas nos 11 servidores MCP, `codegraph`, medição `o200k_base` e lacunas da Onda 2 (`2026-11-30`).

## 1. Isolamento e Bases Auditadas

| Artefato | Caminho local | Ref / Branch | SHA | Modo |
|---|---|---|---|---|
| `nycode` (worktree limpa Onda 2) | `~/source/nycode-audit-pi-ext-r2` | `docs/pi-extensoes-vs-nycode-r2` (base `origin/main`) | `a58854f914` | Somente docs + 1 linha `terceiros` em `residuo-allow.txt` |
| `nycode` (PR #464 — 20 achados Onda 1) | `~/source/nycode-epic-pi-ext` | `epic/pi-ext-audit-improvements` | `d16d45b011` | Somente leitura para comparação anti-duplicação |
| `nycode` (checkout principal, `codegraph`) | `~/source/nycode` | Local | N/A | Somente leitura (`codegraph sync` + `explore`) |
| `pi-ext-ref-r2` (50 tarballs inéditos) | `~/source/pi-ext-ref-r2/<NN-slug>/pkg/` | `npm pack --ignore-scripts` (49) + tarball GitHub pinado (1) | Tabela 2 | Somente leitura; zero instalação/compilação/execução |

## 2. Inventário de Versões, SHAs e Vetting (`presente-de-grego`) dos 50 Pacotes

Todos os 50 pacotes foram baixados sem executar scripts de ciclo de vida e submetidos a `~/.nycode/agent/skills/presente-de-grego/scripts/grego.py --json` **antes** da leitura de código. Relatórios integrais em `2026-11-30-vetting-grego-50.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) e `2026-11-30-inventario-50.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)).

| # | Pacote | Versão | Modo | Tarball SHA-256 (16 hex) | Arq. tarball | Código (arqs / LOC) | `grego.py` (H/M/L) |
|---:|---|---|---|---|---:|---:|---|
| 01 | `@gotgenes/pi-permission-system` | `46.1.0` | `cached_tgz` | `6eaa2a5cc68cea34` | 207 | 177 / 33.145 | `0H / 2M / 0L` |
| 02 | `@sting8k/pi-vcc` | `0.12.1` | `cached_tgz` | `a928e5c29497c29e` | 44 | 40 / 5.579 | `0H / 2M / 0L` |
| 03 | `@cortexkit/pi-magic-context` | `0.49.93` | `cached_tgz` | `63b42189f19cfc97` | 112 | 110 / 226.512 | `0H / 1M / 1L` |
| 04 | `@xynogen/pix-runtime` | `0.24.0` | `cached_tgz` | `4430ca07675ef463` | 69 | 65 / 8.593 | `0H / 2M / 0L` |
| 05 | `pi-cursor-sdk` | `0.5.48` | `cached_tgz` | `52d1d132ca139b45` | 2682 | 1592 / 370.370 | `1H / 2M / 0L` |
| 06 | `pi-simplify` | `0.2.3` | `cached_tgz` | `9af0d258ed4a6955` | 27 | 5 / 246 | `1H / 2M / 0L` |
| 07 | `pi-memory` | `0.4.2` | `cached_tgz` | `ac4826a4b16bb75e` | 6 | 2 / 2.473 | `1H / 3M / 1L` |
| 08 | `pi-background-tasks` | `2.6.10` | `cached_tgz` | `2df76d8fcd050513` | 246 | 62 / 40.192 | `1H / 8M / 0L` |
| 09 | `pi-web-ui` | `0.122.0` | `cached_tgz` | `8f7f52225d853cab` | 796 | 36 / 11.737 | `1H / 3M / 0L` |
| 10 | `pi-markdown-preview` | `0.28.0` | `cached_tgz` | `d62d276011c01633` | 54 | 43 / 14.887 | `0H / 3M / 1L` |
| 11 | `@cotal-ai/pi` | `0.187.0` | `cached_tgz` | `2248227b4f028471` | 55 | 6 / 517 | `0H / 0M / 0L` |
| 12 | `pi-web-search` | `1.7.0` | `cached_tgz` | `f8abb81deb35ddc3` | 17 | 15 / 2.212 | `0H / 2M / 0L` |
| 13 | `confluence-cli` | `2.31.3` | `cached_tgz` | `7c21ecb065b8685b` | 46 | 38 / 14.779 | `0H / 3M / 0L` |
| 14 | `pi-cc-extensions` | `1.0.24` | `cached_tgz` | `beeb7ae0619ce806` | 85 | 74 / 25.040 | `0H / 76M / 1L` |
| 15 | `pi-extensible-workflows` | `6.4.0` | `cached_tgz` | `194a0045f05815a3` | 246 | 74 / 22.681 | `4H / 8M / 1L` |
| 16 | `@gotgenes/pi-anthropic-auth` | `3.7.0` | `cached_tgz` | `348131a40307394e` | 23 | 19 / 2.946 | `0H / 2M / 0L` |
| 17 | `pi-advisor-flow` | `0.18.0` | `cached_tgz` | `dae221bbf32e15a4` | 154 | 133 / 24.778 | `3H / 4M / 0L` |
| 18 | `dsh-chat-import` | `0.26.9` | `cached_tgz` | `118d6f2e2ee8727c` | 223 | 163 / 41.883 | `1H / 0M / 0L` |
| 19 | `pi-open-tui` | `0.4.7` | `cached_tgz` | `97afa2f3fa50feb4` | 29 | 19 / 6.054 | `0H / 22M / 0L` |
| 20 | `@remnic/plugin-pi` | `9.69.56` | `cached_tgz` | `3508f009db22c861` | 11 | 3 / 2.634 | `0H / 2M / 0L` |
| 21 | `@spences10/pi-context` | `0.3.2` | `cached_tgz` | `885c79bde9bb1dc7` | 107 | 34 / 3.481 | `0H / 2M / 0L` |
| 22 | `pi-provider-litellm` | `4.9.0` | `cached_tgz` | `0e7a0fdab6b7bd5d` | 20 | 17 / 8.655 | `0H / 3M / 1L` |
| 23 | `@agimon-ai/doompi-telemetry` | `0.0.1-alpha.106` | `cached_tgz` | `78248f2294378870` | 47 | 3 / 77 | `0H / 0M / 0L` |
| 24 | `pi-agent-ide` | `1.1.0` | `cached_tgz` | `5b9f31f9575da7a2` | 1440 | 1022 / 173.785 | `0H / 286M / 2L` |
| 25 | `@heyhuynhgiabuu/pi-pretty` | `0.10.3` | `cached_tgz` | `e671f30d92be7c85` | 119 | 23 / 5.962 | `0H / 2M / 0L` |
| 26 | `pi-prompt-template-model` | `0.12.3` | `cached_tgz` | `ec1b953cbd5feb92` | 24 | 17 / 8.092 | `0H / 2M / 0L` |
| 27 | `@postman/postman-plugin` | `0.10.0` | `cached_tgz` | `a366c7125ed00a99` | 88 | 22 / 2.168 | `6H / 2M / 0L` |
| 28 | `pi-better-harness` | `0.63.3` | `cached_tgz` | `356c48ddb613af1e` | 496 | 438 / 124.845 | `1H / 57M / 1L` |
| 29 | `pi-dynamic-workflows` | `1.0.1` | `cached_tgz` | `c249b501f2201e91` | 10 | 7 / 1.121 | `0H / 2M / 0L` |
| 30 | `@mrclrchtr/supi-code-intelligence` | `16.0.0` | `cached_tgz` | `00e08aaa6fb6009d` | 1351 | 763 / 477.988 | `0H / 2M / 0L` |
| 31 | `@cortexkit/pi-antigravity-auth` | `3.2.5` | `cached_tgz` | `b6b8b8fcb04eb0ed` | 33 | 1 / 2.634 | `0H / 2M / 1L` |
| 32 | `pi-gauntlet` | `9.2.0` | `cached_tgz` | `4c27f0fa135a1dbe` | 170 | 57 / 23.666 | `1H / 64M / 8L` |
| 33 | `pi-token-speed` | `0.13.1` | `cached_tgz` | `954fe84168a75300` | 60 | 57 / 6.482 | `0H / 2M / 0L` |
| 34 | `@nicknisi/pi-subagents` | `0.8.4` | `cached_tgz` | `1fd6abd615ed86e5` | 42 | 8 / 2.829 | `0H / 2M / 0L` |
| 35 | `pi-rtk-optimizer` | `0.9.0` | `cached_tgz` | `4f7c6d98ed90a999` | 49 | 43 / 7.670 | `1H / 2M / 0L` |
| 36 | `@akagilnc/pi-workflow-roles` | `0.1.6252` | `cached_tgz` | `ad94897d12e3c7ec` | 418 | 182 / 43.539 | `1H / 2M / 0L` |
| 37 | `agegr/pi-web` | `v0.20.0` | `cached_tgz` | `442d2408bba9acf4` | 1339 | 1121 / 252.568 | `1H / 0M / 0L` |
| 38 | `pi-webapp` | `0.1.58` | `cached_tgz` | `858b20554bb7fef8` | 333 | 25 / 1.828 | `2H / 3M / 1L` |
| 39 | `pi-hashline-edit-pro` | `7.2.1` | `cached_tgz` | `a3e0ff4e12804817` | 107 | 60 / 18.851 | `0H / 2M / 0L` |
| 40 | `@amaster.ai/pi-image-gen` | `0.1.44` | `cached_tgz` | `535430d262be0a65` | 70 | 16 / 2.600 | `0H / 2M / 0L` |
| 41 | `pi-browser-harness` | `0.19.2` | `cached_tgz` | `d8e4b98b202ad782` | 128 | 121 / 15.040 | `0H / 2M / 0L` |
| 42 | `pi-anthropic-oauth` | `0.3.11` | `cached_tgz` | `48a0ec4e83523c50` | 10 | 7 / 1.912 | `0H / 2M / 1L` |
| 43 | `@onkernel/browser-loop` | `0.12.1` | `cached_tgz` | `5fa0a2930dba7f2a` | 62 | 51 / 10.962 | `0H / 2M / 0L` |
| 44 | `pi-otel` | `0.3.0` | `cached_tgz` | `fb37a77525a32d38` | 30 | 9 / 2.036 | `1H / 2M / 0L` |
| 45 | `@bacnh85/pi-selfskills` | `0.4.0` | `cached_tgz` | `4008395a854a93f4` | 10 | 5 / 1.669 | `0H / 6M / 0L` |
| 46 | `pi-better-edit` | `2.21.2` | `cached_tgz` | `df95e0f9a24823ce` | 132 | 118 / 29.550 | `0H / 3M / 1L` |
| 47 | `pi-hashline-readmap` | `0.25.0` | `cached_tgz` | `e8752790d86da72a` | 156 | 108 / 24.759 | `1H / 3M / 1L` |
| 48 | `pi-intercom` | `0.19.0` | `cached_tgz` | `3a417aaef4202c4d` | 41 | 37 / 12.035 | `0H / 2M / 0L` |
| 49 | `@langchain/langsmith-pi-extension` | `0.2.1` | `cached_tgz` | `22d2d09b054735a1` | 15 | 6 / 825 | `0H / 2M / 0L` |
| 50 | `agent-ste` | `0.5.4` | `cached_tgz` | `02a8c07c636f1826` | 80 | 49 / 18.795 | `0H / 2M / 0L` |

## 3. CodeGraph no `nycode`

- `codegraph sync ~/source/nycode`: `Already up to date`.
- `10` consultas `codegraph explore` executadas antes de qualquer `rg`, cobrindo: `permissions guard sandbox bash policy`, `edit tool patch file mutation queue`, `telemetry otel trace cost diagnostico`, `hooks extension lifecycle runner matcher`, `git checkpoint worktree diff review`, `image open multimodal vision audio`, `session import export tree fork`, `compaction microcompact context pruning archive`, `subagent background fleet outbox advisor`, `oauth provider anthropic litellm cursor` (`5.778` linhas de mapeamento de símbolos e raio de impacto).

### 3.1 Coleta Bruta Mantida Fora do Repositório

Os despejos brutos abaixo (respostas integrais dos MCPs, APIs npm/galeria, inventário de arquivos e relatórios `presente-de-grego`) **não são publicados**: contêm metadados de terceiros do npm (inclusive e-mails de autores). Ficam fora do repositório e são identificados por SHA-256 calculado antes da remoção. Os conjuntos derivados citados pelo texto permanecem em [dados/](dados/).

| Arquivo (fora do repositório) | SHA-256 |
|---|---|
| `2026-11-30-inventario-50.json` | `76285a01a287af6ea6fbada299a9a17404de52cbed589db6fd8f38aa1b977089` |
| `2026-11-30-mcp-brave.json` | `25b36fa3488cf7c454bfc3c5b765a81bbb6e2a98d4a84c7d4732f2c2f43b18c4` |
| `2026-11-30-mcp-context7.json` | `23a76203a2f484a22dc8a694f79688d482b58c27e48e7f294759d49580eb59ad` |
| `2026-11-30-mcp-exa.json` | `593fbb3fc7623458c04247c939623b9cccbf882251c51020a866ed326d257037` |
| `2026-11-30-mcp-firecrawl.json` | `f2bead27a738a1a10b469a4d943cde8d6f76d569ec38b726441fa5b812226261` |
| `2026-11-30-mcp-keenable.json` | `4170b1fb6557006f3738dd84eb0ef9472daaacae6bb656bf9fbf16eff693b7d7` |
| `2026-11-30-mcp-nimble.json` | `b78b0e44f174d88c43bf869ece69c0b33854f735f39a17b19167de81d0db4248` |
| `2026-11-30-mcp-octen.json` | `cb12ddec72e781e81311690d16eb45afc67ef4b8de52629d8118b9c33806a489` |
| `2026-11-30-mcp-package-version-check.json` | `70b038988dd53b97f052f5e5ecbe0f6c1371711e46a7f7e6d393be7e9510d913` |
| `2026-11-30-mcp-parallel.json` | `0321c13be0a3e910c0fdfcb0c794263f6798f980a401caed01b2217819267b62` |
| `2026-11-30-mcp-perplexity.json` | `5c3d6a109f2b47fdf9609ce2fdf24be121e41034219e4f1a714dedee76f4b881` |
| `2026-11-30-mcp-youcom.json` | `276c98cdc5fc81755230870f84d263cb116888a0fb180ab367c7719c823fb2e4` |
| `2026-11-30-niche-apis-raw.json` | `b66edb8f8205a0527dc3f45186b9008a296a4b4daffc11623f4c7f19bbfc1523` |
| `2026-11-30-vetting-grego-50.json` | `5177b5a79d173265cf956d9720059814dd7837cb35589687389e5ff221c7c712` |

## 4. Coleta em Todos os 11 Servidores MCP

Todos os 11 servidores MCP configurados em `~/.nycode/agent/mcp.json` foram acionados na Onda 2 (`Perplexity` 1º, demais 9 em paralelo, e `package-version-check` sobre os 49 candidatos npm selecionados).

| Provedor MCP | Chamadas OK / Erro | URLs únicas | Raízes únicas | Raízes exclusivas | Observação | Arquivo bruto |
|---|---:|---:|---:|---:|---|---|
| `perplexity` | `0 / 2` | 0 | 0 | **0** | Sessão/cookie expirado (2/2 tool_error); mitigado pelos demais 8 buscadores. | `2026-11-30-mcp-perplexity.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `brave` | `3 / 0` | 50 | 50 | **33** | OK | `2026-11-30-mcp-brave.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `exa` | `2 / 0` | 35 | 32 | **20** | OK | `2026-11-30-mcp-exa.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `keenable` | `2 / 0` | 50 | 48 | **41** | OK | `2026-11-30-mcp-keenable.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `octen` | `2 / 0` | 80 | 73 | **64** | OK | `2026-11-30-mcp-octen.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `parallel` | `2 / 0` | 20 | 18 | **14** | OK | `2026-11-30-mcp-parallel.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `youcom` | `2 / 0` | 71 | 59 | **44** | OK | `2026-11-30-mcp-youcom.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `nimble` | `2 / 0` | 23 | 22 | **7** | OK | `2026-11-30-mcp-nimble.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `firecrawl` | `3 / 0` | 26 | 26 | **21** | OK | `2026-11-30-mcp-firecrawl.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `context7` | `2 / 0` | 2 | 2 | **0** | OK | `2026-11-30-mcp-context7.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| `package-version-check` | `3 / 0` | — | — | — | Verificou `49` pacotes npm em `3` lotes | `2026-11-30-mcp-package-version-check.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |

### 4.1 Amostra de Raízes Exclusivas por Provedor Web

- **`brave` (`33` exclusivas)**: `127.0.0.1:4317`, `agent-safehouse.dev/docs/agent-investigations/pi`, `alloy.it-expert.com.ua:14318/v1/metrics`, `alloy.it-expert.com.ua:14318/v1/traces`
- **`exa` (`20` exclusivas)**: `agenticcontrolplane.com/blog/pi-permissions-reference`, `gist.github.com/senrecep/87fa8452231b02f793adb364a8224006`, `github.com/BubblePtr/awesome-pi`, `github.com/BurntSushi/ripgrep`
- **`keenable` (`41` exclusivas)**: `127.0.0.1:4318`, `docs.docker.com/ai/sandboxes`, `github.com/AgiFlow/doompi/blob/main/docs/trust-and-data-boundaries.md`, `github.com/DataDog/datadog-agent/pull/55843`
- **`octen` (`64` exclusivas)**: `agenticengineer.com/favicon.ico`, `agenticengineer.com/the-only-claude-code-competitor`, `alexander.holbreich.org/favicon.svg`, `alexander.holbreich.org/posts/2026/pi-coding-agent`
- **`parallel` (`14` exclusivas)**: `braintrust.dev/docs/integrations/agent-frameworks/pi-coding-agent`, `braintrust.dev/docs/integrations/developer-tools/pi`, `docs.langchain.com/langsmith/trace-with-pi`, `github.com/coctostan/pi-hashline-readmap`
- **`youcom` (`44` exclusivas)**: `127.0.0.1:33000/d/pi-local-otel/pi-local-opentelemetry`, `127.0.0.1:4318`, `github.com/99percentpeople/pi-extensions`, `github.com/barisgit/pi-remote-ssh`
- **`nimble` (`7` exclusivas)**: `explainx.ai/blog/pi-minimal-agent-harness-mario-zechner-guide-2026`, `github.com/earendil-works/pi-coding-agent`, `github.com/github/spec-kit`, `github.com/jayshah5696/pi-agent-extensions.git`
- **`firecrawl` (`21` exclusivas)**: `agent-safehouse.dev/docs/agent-investigations/pi.html`, `agent-sandbox.sigs.k8s.io/docs/use-cases/examples/pi-code-agent`, `aibuilderclub.com/blog/pi-agent-extensions-guide`, `github.com/can1357/oh-my-pi`

## 5. Metodologia `o200k_base` e Lacunas Declaradas

- **Tokens**: todas as medições usam `tiktoken` (`o200k_base`) offline sobre descrições de `registerTool`, `promptSnippet`, `promptGuidelines`, habilidades e templates de prompt empacotados nos 50 tarballs, sem chamadas de API pagas.
- **Perplexity MCP offline**: ambas as chamadas retornaram `tool_error` por cookie/sessão expirado no servidor local; mitigado pelos 8 provedores web independentes + `context7` + `package-version-check` + APIs oficiais npm/GitHub/HN/`pi.dev`.
- **Escopo de leitura dentro dos 50 tarballs**: 100% do código-fonte runtime de extensão Pi foi lido e reconciliado com `tar -tzf`; arquivos excluídos da leitura linha a linha restringem-se a cópias compiladas redundantes em `dist/` quando `src/` TS está presente, `.d.ts`, binários/imagens/`.wasm`/`.map`, lockfiles, suites de teste unitários de terceiros e frontends/SDKs gerados volumosos (explicitados em cada ficha individual).
- **Zero execução**: nenhum pacote foi instalado, compilado ou executado; nenhuma rodada paga de eval/bench foi disparada.
