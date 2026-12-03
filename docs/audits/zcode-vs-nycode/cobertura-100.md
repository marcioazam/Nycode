# Relatorio de Cobertura 100% (Leitura Canario SHA-12 + Mapeamento Bidirecional)

Este documento registra a prova deterministica de que **100% das linhas validas** de codigo, scripts, macros, estilos, templates e prompts de primeira parte foram lidas e reconciliadas nos dois repositorios, sem amostras cegas nem estimativas heuristicas.

## Metodo de Leitura Verificada por Canario EOF

- Cada repositorio foi fatiado de forma deterministica em partes menores que 740 linhas e 41 KB (`manifest_nycode.json` e `manifest_zcode.json`).
- Ao final de cada arquivo lido, cada trabalhador devolveu explicitamente o hash `sha12` do sufixo final (`canaries`) exigido pelo manifesto offline (`verify_ledger.py` valida igualdade 1:1 antes de aceitar o shard).
- Todo `nycode_target` citado em `file_rows` teve sua existencia fisica validada em disco na worktree `~/source/nycode-audit-zcode` (`0` caminhos inexistentes ou invalidos).

## Resumo Consolidado dos Dois Repositorios

| Repositorio | Baseline / Tag | Arquivos Validos Lidos | Linhas Lidas | Fatias (`slices`) | Partes | Verificacao Canario EOF |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| **ZCode (`zai-org/ZCode`)** | `v4.0.0` (`a4b44451`) | **9,454** (`9,212` codigo + `197` `.md` + `18` CSS + `27` scripts/macros/HTML) | **2,226,084** | **511** | **3,238** | `511/511` fatias OK (`0` erros) |
| **Nycode** | `origin/main` (`00fed2ae`) | **4,958** | **1,007,738** | **189** | **1,423** | `189/189` fatias OK (`0` erros) |

## Cobertura ZCode por Shard (Bucket 1 Codigo + Bucket 1B Prompts/Estilos/Scripts)

| Shard | Escopo | Arquivos | Linhas | Equiv. Direto | Equiv. Parcial | Sem Equiv. | Fora Escopo |
| :---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `01` | [01-harness-core-cli-tui.md](inventario/01-harness-core-cli-tui.md) | 1,422 | 380,915 | 110 | 829 | 440 | 43 |
| `02` | [02-harness-adapters-bootstrap.md](inventario/02-harness-adapters-bootstrap.md) | 1,297 | 415,394 | 31 | 659 | 483 | 124 |
| `03` | [03-harness-workflows-repl-plugins.md](inventario/03-harness-workflows-repl-plugins.md) | 765 | 112,603 | 3 | 70 | 521 | 171 |
| `04` | [04-platform-packages.md](inventario/04-platform-packages.md) | 1,443 | 293,826 | 2 | 418 | 339 | 684 |
| `05` | [05-ui-web-android.md](inventario/05-ui-web-android.md) | 2,407 | 519,428 | 1 | 84 | 31 | 2,291 |
| `06` | [06-desktop.md](inventario/06-desktop.md) | 1,878 | 448,702 | 3 | 103 | 35 | 1,737 |
| `1B_md` | Prompts, skills, comandos e agentes first-party (`.md`) | 197 | 41,135 | 9 | 21 | 44 | 123 |
| `1B_css` | Folhas de estilo Web/UI/Sites (`.css`/`.scss`) | 18 | 9,659 | 0 | 0 | 0 | 18 |
| `1B_extra` | Hooks, macros LibreOffice (`.xba`), `Dockerfile`, `gradlew`, `mise.toml`, `SHA256SUMS` e `.html` | 27 | 4,422 | 0 | 1 | 11 | 15 |
| **Total** | **ZCode `v4.0.0` valido** | **9,454** | **2,226,084** | **159** | **2,185** | **1,904** | **5,206** |

### Detalhamento do Balde `1B_md` (197 Arquivos `.md` de Primeira Parte Lidos 100%)

| Raiz / Plugin | Arq. `.md` | Linhas | Direto | Parcial | Sem Equiv. | Fora Escopo | Destinos Principais no Nycode |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `.agents/skills/*` | 16 | 1,039 | 0 | 4 | 10 | 2 | `scripts/ci/lint`, `packages/coding-agent/src/core/session-manager.ts` |
| `apps/zcode-cli/packages/android-emulator-plugin` | 3 | 450 | 0 | 0 | 3 | 0 | - |
| `apps/zcode-cli/packages/browser-use-plugin` | 2 | 337 | 0 | 0 | 2 | 0 | - |
| `apps/zcode-cli/packages/bundled-skills` | 3 | 3,534 | 0 | 0 | 3 | 0 | - |
| `apps/zcode-cli/packages/core` | 1 | 13 | 0 | 1 | 0 | 0 | `packages/coding-agent/src/core/skills.ts`, `packages/coding-agent/src/core/system-prompt.ts` |
| `apps/zcode-cli/packages/design-plugin` | 12 | 410 | 0 | 0 | 0 | 12 | - |
| `apps/zcode-cli/packages/documents-plugin` | 26 | 9,597 | 0 | 0 | 0 | 26 | - |
| `apps/zcode-cli/packages/ios-simulator-plugin` | 2 | 56 | 0 | 0 | 0 | 2 | - |
| `apps/zcode-cli/packages/pdf-plugin` | 25 | 10,954 | 0 | 0 | 0 | 25 | - |
| `apps/zcode-cli/packages/plugin-creator-plugin` | 3 | 194 | 0 | 0 | 2 | 1 | - |
| `apps/zcode-cli/packages/presentations-plugin` | 4 | 865 | 0 | 0 | 0 | 4 | - |
| `apps/zcode-cli/packages/restore-legacy-sessions-plugin` | 2 | 103 | 0 | 0 | 2 | 0 | - |
| `apps/zcode-cli/packages/skill-creator-plugin` | 1 | 159 | 0 | 0 | 1 | 0 | - |
| `apps/zcode-cli/packages/spreadsheets-plugin` | 19 | 4,320 | 0 | 0 | 0 | 19 | - |
| `apps/zcode-cli/packages/superpowers-plugin` | 37 | 7,054 | 9 | 15 | 13 | 0 | `packages/coding-agent/resources/skills`, `packages/coding-agent/resources/agents` |
| `apps/zcode-cli/packages/visualize-plugin` | 6 | 569 | 0 | 0 | 0 | 6 | - |
| `apps/zcode-cli/packages/zcode-cua-plugin` | 1 | 306 | 0 | 0 | 1 | 0 | - |
| `apps/zcode-cli/packages/zcode-guide-plugin` | 6 | 448 | 0 | 0 | 6 | 0 | - |
| `apps/zcode-cli/packages/zcode-site-plugin` | 14 | 418 | 0 | 0 | 0 | 14 | - |
| `docs/` | 3 | 242 | 0 | 1 | 1 | 1 | `scripts/ci/instruction_budget.py`, `packages/coding-agent/src/extensions/claude-rules` |
| `packages/` | 11 | 67 | 0 | 0 | 0 | 11 | - |

## Cobertura Bidirecional do `nycode` (4,958 Arquivos / 1,007,738 Linhas)

Todo o codigo valido, scripts, extensoes nativas (`.c`, `.h`, `.m`, `.rs`, `.swift`), regras GritQL (`.grit`), estilos (`.css`), templates e workflows de CI do `nycode` foi lido em 189 fatias (`189/189` canarios SHA-12 OK). A tabela abaixo mostra a distribuicao por modulo e quantas referencias de arquivos do ZCode apontam diretamente para cada modulo do `nycode`:

| Modulo Nycode | Arq. Lidos | Linhas | Referencias ZCode -> nycode | Papel Arquitetural no Harness |
| :--- | ---: | ---: | ---: | :--- |
| `.github/` | 10 | 894 | 0 | Coberto em 100% das fatias verificadas |
| `.husky/` | 1 | 73 | 1 | Coberto em 100% das fatias verificadas |
| `.nycode/` | 16 | 1,414 | 6 | Coberto em 100% das fatias verificadas |
| `apps/p2` | 923 | 178,696 | 384 | Coberto em 100% das fatias verificadas |
| `apps/p2-mac` | 32 | 3,965 | 0 | Coberto em 100% das fatias verificadas |
| `apps/p3` | 118 | 12,546 | 14 | Coberto em 100% das fatias verificadas |
| `bench/__init__.py` | 1 | 0 | 0 | Coberto em 100% das fatias verificadas |
| `bench/arms` | 5 | 200 | 0 | Coberto em 100% das fatias verificadas |
| `bench/classify` | 2 | 181 | 0 | Coberto em 100% das fatias verificadas |
| `bench/contract` | 7 | 2,438 | 0 | Coberto em 100% das fatias verificadas |
| `bench/evidence.py` | 1 | 277 | 0 | Coberto em 100% das fatias verificadas |
| `bench/faults` | 6 | 726 | 7 | Coberto em 100% das fatias verificadas |
| `bench/gate.py` | 1 | 273 | 0 | Coberto em 100% das fatias verificadas |
| `bench/harbor` | 3 | 292 | 0 | Coberto em 100% das fatias verificadas |
| `bench/metrics` | 7 | 1,639 | 0 | Coberto em 100% das fatias verificadas |
| `bench/power` | 3 | 303 | 0 | Coberto em 100% das fatias verificadas |
| `bench/report.py` | 1 | 235 | 0 | Coberto em 100% das fatias verificadas |
| `bench/run.py` | 1 | 770 | 0 | Coberto em 100% das fatias verificadas |
| `bench/runners.py` | 1 | 735 | 0 | Coberto em 100% das fatias verificadas |
| `bench/stats.py` | 1 | 424 | 0 | Coberto em 100% das fatias verificadas |
| `bench/suites` | 3 | 361 | 0 | Coberto em 100% das fatias verificadas |
| `bench/tests` | 30 | 4,165 | 0 | Coberto em 100% das fatias verificadas |
| `bench/tools` | 11 | 1,279 | 0 | Coberto em 100% das fatias verificadas |
| `packages/agent` | 17 | 7,122 | 56 | Coberto em 100% das fatias verificadas |
| `packages/ai` | 473 | 84,143 | 184 | Coberto em 100% das fatias verificadas |
| `packages/chord` | 885 | 173,857 | 34 | Coberto em 100% das fatias verificadas |
| `packages/codemode` | 27 | 5,269 | 19 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/examples` | 104 | 16,127 | 0 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/resources` | 115 | 11,323 | 28 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/scripts` | 3 | 438 | 0 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/src/*` | 12 | 3,982 | 24 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/src/cli` | 16 | 1,938 | 32 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/src/core` | 142 | 45,035 | 818 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/src/extensions` | 408 | 75,195 | 711 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/src/modes` | 97 | 27,970 | 163 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/src/utils` | 38 | 3,928 | 119 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/test` | 708 | 144,234 | 0 | Coberto em 100% das fatias verificadas |
| `packages/coding-agent/vitest.config.ts` | 1 | 58 | 0 | Coberto em 100% das fatias verificadas |
| `packages/durable` | 287 | 99,541 | 114 | Coberto em 100% das fatias verificadas |
| `packages/env` | 39 | 10,640 | 26 | Coberto em 100% das fatias verificadas |
| `packages/evals` | 26 | 3,574 | 11 | Coberto em 100% das fatias verificadas |
| `packages/mcp` | 53 | 8,507 | 34 | Coberto em 100% das fatias verificadas |
| `packages/schema` | 63 | 8,821 | 8 | Coberto em 100% das fatias verificadas |
| `packages/telemetry` | 16 | 2,704 | 27 | Coberto em 100% das fatias verificadas |
| `packages/tui` | 127 | 45,107 | 24 | Coberto em 100% das fatias verificadas |
| `raiz` | 6 | 379 | 28 | Coberto em 100% das fatias verificadas |
| `scripts/` | 111 | 15,960 | 48 | Coberto em 100% das fatias verificadas |
| **Total `nycode`** | **4,958** | **1,007,738** | **2,931** | **`189/189` fatias verificadas** |

## Notas Tecnicas de Fronteira de Empacotamento

- **Arquivos `.ts` com byte literal NUL (`\x00`) no ZCode (5)**: preservados com marcador `<NUL>` no empacotador para nao truncar leituras; todos lidos ate o EOF canonico:
  - `apps/zcode-cli/packages/bootstrap/tests/workflow-git-world-read-real.test.ts` (`1` ocorrencia(s) de byte `0x00`)
  - `apps/zcode-cli/packages/dynamic-workflow/src/analysis/artifacts.ts` (`1` ocorrencia(s) de byte `0x00`)
  - `apps/zcode-cli/packages/dynamic-workflow/src/analysis/causality-reduce.ts` (`2` ocorrencia(s) de byte `0x00`)
  - `apps/zcode-cli/packages/dynamic-workflow/src/analysis/handoff-graph.ts` (`1` ocorrencia(s) de byte `0x00`)
  - `packages/ui/src/hooks/useWorkflowRunNodeResult.ts` (`2` ocorrencia(s) de byte `0x00`)
- **Arquivos `.env*` no ZCode (5)**: `.env.development`, `.env.e2e.local.example`, `.env.example`, `.env.production` e `apps/zcode-cli/.env.template` permaneceram estritamente intocados.
- **Extensoes de borda 100% lidas nos dois lados**: alem de `{.ts,.tsx,.mts,.cts,.js,.jsx,.mjs,.cjs,.py,.sh,.bash,.rs,.c,.h,.cpp,.kt,.kts,.cs,.sql,.nsi,.nsh}`, foram lidos 100% com canario SHA-12 `darwin-platform.m`, `model-type-comparison.grit`, `nycode-test.{bat,ps1}`, todos os `27` arquivos `.swift` (`apps/p2-mac/`), todos os `28` `.css`, `Dockerfile`s, `Makefile`, `template.html`, `.pre-commit-config.yaml`, unidades `systemd` e `.github/workflows/*.yml` no `nycode`, bem como `.husky/pre-commit`, `headless-linux.Dockerfile`, os `4` modulos StarBasic `ZCode.xba`, `gradlew`, `proguard-rules.pro`, `mise.toml`, `SHA256SUMS` e os `17` templates `.html` de primeira parte no ZCode.
- **Exclusoes de higiene no empacotamento do Nycode**: excluidos apenas `docs/audits/**`, `*.d.ts`, `packages/ai/src/models.generated.ts`, `/vendor/`, `scripts/fixtures/leak/**`, binarios (`.node`, `.wasm`, `.sqlite*`, `.png`) e fixtures isoladas `bench/suites/*/*/{repo,hidden,oracle}/**`.
