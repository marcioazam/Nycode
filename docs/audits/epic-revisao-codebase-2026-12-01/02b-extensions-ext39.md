# Relatorio da Lane `02b-extensions-ext39` — Revisao de `extensions/{web,memory,context-file-imports,command-palette,notify,ponytail}` (`packages/coding-agent`)

- **Unidade / Celula**: `EXT39` (prefixo de achados `U02-EXT39`)
- **Escopo**: `packages/coding-agent/{src,test}/extensions/{web,memory,context-file-imports,command-palette,notify,ponytail}/**`
- **Worktree**: `~/source/nycode-epic-codebase-review` (branch `epic/codebase-review-2026-12-01`, `HEAD` `fe5e1035f`, baseline `./test.sh` verde em `eecf17bb4`)
- **Estado**: `em andamento`

## Inventario

60 arquivos de codigo (30 `src` + 30 `test`) + 1 arquivo de licenca (`src/extensions/ponytail/LICENSE`), totalizando 11.977 linhas (11.956 linhas de codigo).

| Arquivo | Linhas | Lido integralmente | Achados |
| --- | ---: | --- | --- |
| `packages/coding-agent/src/extensions/command-palette/catalog.ts` | 348 | pendente | — |
| `packages/coding-agent/src/extensions/command-palette/index.ts` | 49 | pendente | — |
| `packages/coding-agent/src/extensions/command-palette/key-help-panel.ts` | 170 | pendente | — |
| `packages/coding-agent/src/extensions/command-palette/keybindings-editor.ts` | 320 | pendente | — |
| `packages/coding-agent/src/extensions/command-palette/keybindings.ts` | 186 | pendente | — |
| `packages/coding-agent/src/extensions/command-palette/palette-provider.ts` | 131 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/excludes.ts` | 58 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/imports.ts` | 361 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/index.ts` | 691 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/nested.ts` | 164 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/options.ts` | 148 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/prompt-blocks.ts` | 241 | pendente | — |
| `packages/coding-agent/src/extensions/context-file-imports/sources.ts` | 286 | pendente | — |
| `packages/coding-agent/src/extensions/memory/claude-store.ts` | 70 | pendente | — |
| `packages/coding-agent/src/extensions/memory/hygiene.ts` | 343 | pendente | — |
| `packages/coding-agent/src/extensions/memory/index.ts` | 789 | pendente | — |
| `packages/coding-agent/src/extensions/memory/notice.ts` | 65 | pendente | — |
| `packages/coding-agent/src/extensions/memory/search-tool.ts` | 39 | pendente | — |
| `packages/coding-agent/src/extensions/notify/config.ts` | 70 | pendente | — |
| `packages/coding-agent/src/extensions/notify/index.ts` | 202 | pendente | — |
| `packages/coding-agent/src/extensions/notify/notifications-panel.ts` | 182 | pendente | — |
| `packages/coding-agent/src/extensions/notify/sound.ts` | 46 | pendente | — |
| `packages/coding-agent/src/extensions/notify/tab-progress.ts` | 125 | pendente | — |
| `packages/coding-agent/src/extensions/notify/turn-notification.ts` | 121 | pendente | — |
| `packages/coding-agent/src/extensions/notify/turn-outcome.ts` | 144 | pendente | — |
| `packages/coding-agent/src/extensions/ponytail/LICENSE` | 21 | sim | — |
| `packages/coding-agent/src/extensions/ponytail/config.ts` | 117 | sim | U02-EXT39-001, tipagem estrita |
| `packages/coding-agent/src/extensions/ponytail/index.ts` | 288 | sim | U02-EXT39-002, U02-EXT39-003, U02-EXT39-004, tipagem estrita |
| `packages/coding-agent/src/extensions/ponytail/instructions.ts` | 93 | sim | U02-EXT39-005 |
| `packages/coding-agent/src/extensions/web/index.ts` | 725 | pendente | — |
| `packages/coding-agent/src/extensions/web/search-backends.ts` | 132 | pendente | — |
| `packages/coding-agent/src/extensions/web/search-providers.ts` | 386 | pendente | — |
| `packages/coding-agent/test/extensions/command-palette/catalog.test.ts` | 94 | pendente | — |
| `packages/coding-agent/test/extensions/command-palette/index.test.ts` | 138 | pendente | — |
| `packages/coding-agent/test/extensions/command-palette/key-help-panel.test.ts` | 169 | pendente | — |
| `packages/coding-agent/test/extensions/command-palette/keybinding-fixtures.ts` | 31 | pendente | — |
| `packages/coding-agent/test/extensions/command-palette/keybindings-editor.test.ts` | 325 | pendente | — |
| `packages/coding-agent/test/extensions/command-palette/palette-provider.test.ts` | 152 | pendente | — |
| `packages/coding-agent/test/extensions/context-file-imports/add-dir-memo.test.ts` | 106 | pendente | — |
| `packages/coding-agent/test/extensions/context-file-imports/nested-agents.test.ts` | 144 | pendente | — |
| `packages/coding-agent/test/extensions/memory/cap-index.test.ts` | 32 | pendente | — |
| `packages/coding-agent/test/extensions/memory/claude-storage.test.ts` | 84 | pendente | — |
| `packages/coding-agent/test/extensions/memory/hygiene.test.ts` | 218 | pendente | — |
| `packages/coding-agent/test/extensions/memory/memory-notice.test.ts` | 123 | pendente | — |
| `packages/coding-agent/test/extensions/memory/scanner-standing.test.ts` | 339 | pendente | — |
| `packages/coding-agent/test/extensions/memory/session-snapshot.test.ts` | 110 | pendente | — |
| `packages/coding-agent/test/extensions/notify/causa.test.ts` | 160 | pendente | — |
| `packages/coding-agent/test/extensions/notify/config.test.ts` | 81 | pendente | — |
| `packages/coding-agent/test/extensions/notify/index.test.ts` | 351 | pendente | — |
| `packages/coding-agent/test/extensions/notify/notifications-panel.test.ts` | 134 | pendente | — |
| `packages/coding-agent/test/extensions/notify/sound.test.ts` | 49 | pendente | — |
| `packages/coding-agent/test/extensions/notify/tab-progress.test.ts` | 162 | pendente | — |
| `packages/coding-agent/test/extensions/notify/turn-notification.test.ts` | 157 | pendente | — |
| `packages/coding-agent/test/extensions/ponytail/helpers.test.ts` | 232 | sim | renomear (`helpers`) + novos testes TDD |
| `packages/coding-agent/test/extensions/ponytail/index.test.ts` | 319 | sim | novos testes TDD |
| `packages/coding-agent/test/extensions/web/page-extraction.test.ts` | 22 | pendente | — |
| `packages/coding-agent/test/extensions/web/web-api-first.test.ts` | 142 | pendente | — |
| `packages/coding-agent/test/extensions/web/web-default-off.test.ts` | 88 | pendente | — |
| `packages/coding-agent/test/extensions/web/web-fast-and-search.test.ts` | 546 | pendente | — |
| `packages/coding-agent/test/extensions/web/web-fetch-guards.test.ts` | 41 | pendente | — |
| `packages/coding-agent/test/extensions/web/web-v2.test.ts` | 317 | pendente | — |

## Diario

- 2026-12-04: Leitura integral do brief `extensions-review.md`, tabela `extensions-partition-2026-12-04.md` (linha `EXT39`), `contrato-de-lane.md`, `AGENTS.md`, ADRs 0034..0039 e relatorio modelo `01b-coding-agent-core-rest-a.md`. Inventario levantado (61 arquivos, 11.977 linhas) e checkpoint inicial criado.
- 2026-12-04: Leitura integral de `extensions/ponytail` (6 arquivos: `LICENSE`, `config.ts`, `instructions.ts`, `index.ts`, `helpers.test.ts`, `index.test.ts`). Identificados `U02-EXT39-001..005` (escrita nao-atomica/symlink em `writeDefaultMode`, `--exclude-tools`/`--` em `childMode`/`childTools`/`subagentName`, argumentos extras ignorados em `parsePonytailCommand`, loop de 60s e waiter vazado em `sendAlias` headless + `ctx` omitido no `input` de desativacao, delimitadores `---` sem fronteira de linha em `filterSkillBodyForMode`), tipagem estrita (`childMode` `exactOptionalPropertyTypes`, remocao de casts `as`) e renomeacao de `test/extensions/ponytail/helpers.test.ts`. Proximo passo: ler `extensions/notify` (14 arquivos).
