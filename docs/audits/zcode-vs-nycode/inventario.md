# Inventario Completo ZCode v4.0.0 -> nycode

Este documento reconcilia **100% dos arquivos rastreados** por `git -C ~/source/zcode-ref ls-files` na tag `v4.0.0` (SHA `a4b4445141eb7d3b3e99eada9292775383bfc44e`) contra os arquivos de codigo listados individualmente nos subarquivos em [inventario/01-harness-core-cli-tui.md](inventario/01-harness-core-cli-tui.md) e com o relatorio integral de leitura em [cobertura-100.md](cobertura-100.md).

## Reconciliacao Deterministica com `git ls-files`

| Categoria / Particao | Quantidade | Observacao |
| :--- | ---: | :--- |
| **Total `git -C ~/source/zcode-ref ls-files`** | **19355** | Soma exata dos 5 baldes abaixo |
| 1. Codigo de primeira parte (listado 1:1) | 9212 | Somatorio exato das linhas em `inventario/01..06-*.md` = **9212** (2,170,868 linhas lidas). Ver tambem 242 arquivos adicionais auditados do balde 5 em [cobertura-100.md](cobertura-100.md) |
| 2. Codigo/declaracoes geradas excluidas | 33 | `.d.ts` (28), `.js.map`/`.d.ts.map` (4), `bash-command-registry.ts` (1, com cabecalho amostrado) |
| 3. Vendor excluido | 9 | `apps/zcode-cli/packages/visualize-plugin/.../assets/vendor/**` (D3, Floating UI, Lucide) |
| 4. Third-party standalone / espelhos / skills travadas / patches | 3898 | Catalogado em `third-party/copied-components.json` e `skills-lock.json` |
| 5. Demais arquivos rastreados nao-codigo | 6203 | Inclui `197` skills, comandos e agentes `.md` + `18` CSS/SCSS + `27` hooks/macros `.xba`/`Dockerfile`/`gradlew`/templates `.html` lidos 100% em [cobertura-100.md](cobertura-100.md), alem de JSON, YAML, fixtures `.txt`/`.mmd`, imagens/fontes e `.env*` intocados |

### Detalhamento do Balde 4 (Third-Party Excluido)

| Raiz / Padrao Excluido | Arquivos |
| :--- | ---: |
| `packages/{desktop,web}/.../material-icons/**` | 2292 |
| `docs/electron/**` (espelho docs Electron) | 494 |
| `apps/zcode-cli/packages/design-plugin/skills/design/design-resources/**` | 361 |
| `.agents/skills/{agent-browser,ai-elements,dogfood,react-best-practices}/**` | 219 |
| `third-party/**` (inventarios/licencas/upstream) | 219 |
| `docs/knip/**` (espelho docs Knip) | 173 |
| `apps/zcode-cli/.agents/skills/{opentui,vercel-react-*}/**` | 130 |
| `patches/*.patch` | 10 |

### Subarquivos do Inventario 1:1 (Total = 9212 arquivos de codigo)

| Subarquivo | Ordem / Escopo | Arquivos |
| :--- | :--- | ---: |
| [01-harness-core-cli-tui.md](inventario/01-harness-core-cli-tui.md) | Nucleo do Harness: core, contracts, shared-types, cli e tui (`apps/zcode-cli/packages/{core,contracts,shared-types,cli,tui}`) | 1422 |
| [02-harness-adapters-bootstrap.md](inventario/02-harness-adapters-bootstrap.md) | Adaptadores, Bootstrap, I18n, Debug, Telemetria e CLI Tooling (`apps/zcode-cli/packages/{adapters,bootstrap,i18n,debug,telemetry} + apps/zcode-cli/{scripts,tools,e2e,tests}`) | 1297 |
| [03-harness-workflows-repl-plugins.md](inventario/03-harness-workflows-repl-plugins.md) | Dynamic Workflow, Node REPL Host e Plugins/Skills Empacotadas (`apps/zcode-cli/packages/{dynamic-workflow*,node-repl-host,bundled-skills,*-plugin,office-runtime,swift-bridge}`) | 765 |
| [04-platform-packages.md](inventario/04-platform-packages.md) | Pacotes Compartilhados, Server/RPC, Policy/Formal-Proof e Scripts (`packages/{server,zcode-server-cli,rpc,session-control,provider*,model-option-map,plugin-api,zcode-cua,formal-proof,services,shared,...} + raiz/scripts/.vscode`) | 1443 |
| [05-ui-web-android.md](inventario/05-ui-web-android.md) | Superficies UI React, Web, Android e Dev-Docs (`packages/{ui,web,android} + apps/dev-docs`) | 2407 |
| [06-desktop.md](inventario/06-desktop.md) | Aplicacao Desktop Electron e Suite E2E (`packages/desktop`) | 1878 |

## Mapa Pacote-a-Pacote (Reconciliado 1:1 com os Registros Lidos)

| Pacote ZCode | Grupo | Arq. Codigo | Equiv. Direto | Equiv. Parcial | Sem Equiv. | Fora Escopo | Principais Destinos Verificados no nycode |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| `apps/zcode-cli/packages/cli` | `01-harness-core-cli-tui` | 141 | 28 | 77 | 30 | 6 | `packages/coding-agent/src/modes/interactive`; `scripts`; `packages/coding-agent/src/cli/args.ts`; `packages/coding-agent/src/modes/print-mode.ts` (+38) |
| `apps/zcode-cli/packages/contracts` | `01-harness-core-cli-tui` | 168 | 10 | 105 | 51 | 2 | `packages/coding-agent/src/core/tools`; `packages/durable/src/harness`; `packages/coding-agent/src/extensions/subagent`; `packages/coding-agent/src/extensions/codemode` (+61) |
| `apps/zcode-cli/packages/core` | `01-harness-core-cli-tui` | 990 | 46 | 568 | 341 | 35 | `packages/coding-agent/src/extensions/subagent`; `packages/coding-agent/src/core/permissions`; `packages/coding-agent/src/core/agent-session.ts`; `packages/coding-agent/src/core/tools` (+74) |
| `apps/zcode-cli/packages/shared-types` | `01-harness-core-cli-tui` | 1 | 0 | 1 | 0 | 0 | `packages/coding-agent/src/cli/args.ts`; `packages/ai/src/types.ts` |
| `apps/zcode-cli/packages/tui` | `01-harness-core-cli-tui` | 122 | 26 | 78 | 18 | 0 | `packages/coding-agent/src/modes/interactive`; `packages/tui/src`; `packages/coding-agent/src/extensions/subagent`; `packages/coding-agent/src/extensions/ui-visual` (+13) |
| `apps/zcode-cli (raiz/scripts/e2e)` | `02-harness-adapters-bootstrap` | 40 | 1 | 23 | 16 | 0 | `packages/evals/src`; `packages/coding-agent/src/core/compaction`; `packages/coding-agent/src/core/agent-session.ts`; `packages/ai/src/providers` (+10) |
| `apps/zcode-cli/packages/adapters` | `02-harness-adapters-bootstrap` | 495 | 25 | 294 | 163 | 13 | `packages/ai/src/api`; `packages/ai/src/utils`; `packages/mcp/src`; `packages/coding-agent/src/extensions/mcp` (+68) |
| `apps/zcode-cli/packages/bootstrap` | `02-harness-adapters-bootstrap` | 668 | 3 | 316 | 249 | 100 | `packages/coding-agent/src/modes/rpc`; `packages/coding-agent/src/extensions/subagent`; `packages/coding-agent/src/core/session-manager.ts`; `packages/coding-agent/src/core/agent-session.ts` (+85) |
| `apps/zcode-cli/packages/debug` | `02-harness-adapters-bootstrap` | 16 | 0 | 2 | 3 | 11 | `packages/coding-agent/src/extensions/diagnostico` |
| `apps/zcode-cli/packages/i18n` | `02-harness-adapters-bootstrap` | 6 | 0 | 1 | 5 | 0 | `packages/chord/src/surfaces`; `packages/chord/src/node` |
| `apps/zcode-cli/packages/telemetry` | `02-harness-adapters-bootstrap` | 21 | 1 | 16 | 4 | 0 | `packages/coding-agent/src/extensions/diagnostico`; `packages/telemetry/src`; `packages/ai/src/telemetry.ts`; `packages/coding-agent/src/core/telemetry.ts` (+1) |
| `apps/zcode-cli/tools` | `02-harness-adapters-bootstrap` | 51 | 1 | 7 | 43 | 0 | `packages/evals/src`; `packages/ai`; `packages/ai/src/utils`; `packages/coding-agent/src/core/export-html` (+1) |
| `apps/zcode-cli/packages/android-emulator-plugin` | `03-harness-workflows-repl-plugins` | 19 | 0 | 0 | 2 | 17 | fora do escopo / sem equivalente |
| `apps/zcode-cli/packages/browser-use-plugin` | `03-harness-workflows-repl-plugins` | 5 | 0 | 1 | 4 | 0 | `scripts` |
| `apps/zcode-cli/packages/design-plugin` | `03-harness-workflows-repl-plugins` | 17 | 0 | 1 | 16 | 0 | `packages/coding-agent/src/utils/frontmatter.ts` |
| `apps/zcode-cli/packages/documents-plugin` | `03-harness-workflows-repl-plugins` | 11 | 0 | 0 | 0 | 11 | fora do escopo de harness |
| `apps/zcode-cli/packages/dynamic-workflow` | `03-harness-workflows-repl-plugins` | 488 | 2 | 47 | 439 | 0 | `packages/durable/src/codemode/codemode.ts`; `packages/durable/src/testing`; `packages/codemode/src`; `packages/durable/src/harness` (+6) |
| `apps/zcode-cli/packages/dynamic-workflow-runtime` | `03-harness-workflows-repl-plugins` | 25 | 1 | 15 | 8 | 1 | `packages/codemode/src`; `packages/durable/src/testing`; `packages/durable/src/codemode/codemode.ts`; `packages/coding-agent/src/extensions/codemode` (+3) |
| `apps/zcode-cli/packages/ios-simulator-plugin` | `03-harness-workflows-repl-plugins` | 13 | 0 | 0 | 0 | 13 | fora do escopo de harness |
| `apps/zcode-cli/packages/node-repl-host` | `03-harness-workflows-repl-plugins` | 24 | 0 | 3 | 21 | 0 | `packages/coding-agent/src/extensions/codemode` |
| `apps/zcode-cli/packages/office-runtime` | `03-harness-workflows-repl-plugins` | 78 | 0 | 1 | 10 | 67 | `packages/ai/src/utils` |
| `apps/zcode-cli/packages/pdf-plugin` | `03-harness-workflows-repl-plugins` | 14 | 0 | 0 | 0 | 14 | fora do escopo de harness |
| `apps/zcode-cli/packages/plugin-creator-plugin` | `03-harness-workflows-repl-plugins` | 8 | 0 | 0 | 8 | 0 | sem equivalente |
| `apps/zcode-cli/packages/presentations-plugin` | `03-harness-workflows-repl-plugins` | 1 | 0 | 0 | 0 | 1 | fora do escopo de harness |
| `apps/zcode-cli/packages/restore-legacy-sessions-plugin` | `03-harness-workflows-repl-plugins` | 2 | 0 | 0 | 2 | 0 | sem equivalente |
| `apps/zcode-cli/packages/spreadsheets-plugin` | `03-harness-workflows-repl-plugins` | 8 | 0 | 0 | 0 | 8 | fora do escopo de harness |
| `apps/zcode-cli/packages/superpowers-plugin` | `03-harness-workflows-repl-plugins` | 9 | 0 | 1 | 8 | 0 | `packages/coding-agent/src/extensions/hooks` |
| `apps/zcode-cli/packages/swift-bridge` | `03-harness-workflows-repl-plugins` | 1 | 0 | 0 | 1 | 0 | sem equivalente |
| `apps/zcode-cli/packages/visualize-plugin` | `03-harness-workflows-repl-plugins` | 5 | 0 | 1 | 1 | 3 | `apps/p2`; `packages/coding-agent/src/core/export-html` |
| `apps/zcode-cli/packages/zcode-cua-plugin` | `03-harness-workflows-repl-plugins` | 3 | 0 | 0 | 0 | 3 | fora do escopo de harness |
| `apps/zcode-cli/packages/zcode-site-plugin` | `03-harness-workflows-repl-plugins` | 34 | 0 | 0 | 1 | 33 | fora do escopo / sem equivalente |
| `.agents/` | `04-platform-packages` | 6 | 0 | 0 | 6 | 0 | sem equivalente |
| `.husky/` | `04-platform-packages` | 1 | 0 | 1 | 0 | 0 | `.husky`; `scripts/ci/local.sh` |
| `.vscode/` | `04-platform-packages` | 3 | 0 | 0 | 0 | 3 | fora do escopo de harness |
| `packages/client` | `04-platform-packages` | 12 | 0 | 1 | 0 | 11 | `packages/chord/src/link` |
| `packages/design-runtime` | `04-platform-packages` | 10 | 0 | 0 | 0 | 10 | fora do escopo de harness |
| `packages/e2e-report` | `04-platform-packages` | 10 | 0 | 0 | 0 | 10 | fora do escopo de harness |
| `packages/formal-proof` | `04-platform-packages` | 3 | 0 | 0 | 2 | 1 | fora do escopo / sem equivalente |
| `packages/model-option-map` | `04-platform-packages` | 8 | 0 | 4 | 4 | 0 | `packages/ai/src/api`; `packages/ai/src/providers`; `packages/ai/src/types.ts` |
| `packages/plugin-api` | `04-platform-packages` | 9 | 0 | 4 | 5 | 0 | `packages/coding-agent/src/core/extensions/index.ts`; `packages/coding-agent/src/core/nycode-manifest.ts`; `packages/coding-agent/src/modes/json-event.ts`; `packages/coding-agent/src/modes/rpc` |
| `packages/provider` | `04-platform-packages` | 24 | 0 | 16 | 8 | 0 | `packages/coding-agent/src/core/model-config.ts`; `packages/coding-agent/src/core/model-runtime.ts`; `packages/coding-agent/src/core/provider-composer.ts`; `packages/coding-agent/src/core/model-resolver.ts` (+4) |
| `packages/provider-node` | `04-platform-packages` | 17 | 0 | 14 | 3 | 0 | `packages/coding-agent/src/core/remote-catalog-provider.ts`; `packages/coding-agent/src/core/model-config.ts`; `packages/coding-agent/src/core/model-runtime.ts`; `packages/coding-agent/src/core/index.ts` (+4) |
| `packages/rpc` | `04-platform-packages` | 20 | 0 | 13 | 7 | 0 | `packages/chord/src/link`; `packages/chord/src/remote`; `packages/coding-agent/src/core/event-bus.ts`; `packages/chord/src/index.ts` (+3) |
| `packages/server` | `04-platform-packages` | 58 | 0 | 30 | 21 | 7 | `packages/env/src`; `apps/p2`; `packages/coding-agent/src/modes/rpc`; `packages/env/src/connection.ts` (+3) |
| `packages/services` | `04-platform-packages` | 573 | 0 | 138 | 105 | 330 | `apps/p2`; `packages/ai/src/auth`; `packages/coding-agent/src/extensions/subagent`; `packages/coding-agent/src/modes/rpc` (+54) |
| `packages/session-control` | `04-platform-packages` | 23 | 0 | 3 | 18 | 2 | `packages/coding-agent/src/modes/rpc`; `apps/p2`; `packages/coding-agent/src/extensions/subagent` |
| `packages/share-ui` | `04-platform-packages` | 1 | 0 | 0 | 0 | 1 | fora do escopo de harness |
| `packages/shared` | `04-platform-packages` | 410 | 1 | 144 | 93 | 172 | `apps/p2`; `packages/coding-agent/src/extensions/subagent`; `packages/durable/src/harness`; `packages/coding-agent/src/modes/rpc` (+66) |
| `packages/stream-animate` | `04-platform-packages` | 17 | 0 | 0 | 0 | 17 | fora do escopo de harness |
| `packages/web-share` | `04-platform-packages` | 3 | 0 | 0 | 0 | 3 | fora do escopo de harness |
| `packages/zcode-cua` | `04-platform-packages` | 15 | 0 | 0 | 0 | 15 | fora do escopo de harness |
| `packages/zcode-server-cli` | `04-platform-packages` | 59 | 0 | 0 | 0 | 59 | `apps/p3`; `apps/p2` |
| `raiz` | `04-platform-packages` | 5 | 0 | 4 | 0 | 1 | `packages/coding-agent`; `.nycode/skills/release.md`; `scripts`; `scripts/ci/release` (+4) |
| `scripts/` | `04-platform-packages` | 156 | 1 | 46 | 67 | 42 | `scripts`; `scripts/ci/lint`; `packages/coding-agent/src/utils/tools-manager.ts`; `scripts/ci/changed-files.sh` (+10) |
| `apps/dev-docs` | `05-ui-web-android` | 26 | 0 | 0 | 0 | 26 | fora do escopo de harness |
| `packages/android` | `05-ui-web-android` | 13 | 0 | 0 | 0 | 13 | fora do escopo de harness |
| `packages/ui` | `05-ui-web-android` | 2276 | 1 | 84 | 31 | 2160 | `apps/p2`; `packages/coding-agent/src/extensions/ui-visual`; `packages/coding-agent/src/modes/interactive`; `packages/coding-agent/src/extensions/subagent` (+40) |
| `packages/web` | `05-ui-web-android` | 92 | 0 | 0 | 0 | 92 | `apps/p2` |
| `packages/desktop` | `06-desktop` | 1878 | 3 | 103 | 35 | 1737 | `apps/p2`; `packages/coding-agent/src/extensions/subagent`; `packages/coding-agent/src/core/agent-session.ts`; `packages/coding-agent/src/extensions/tool-search` (+37) |
| **Total reconciliado (`01..06`)** | **6 grupos / 59 pacotes** | **9212** | **150** | **2163** | **1849** | **5050** | 100% verificado linha a linha |
