# Relatorio de revisao — Celula EXT31 (`extensions/plan-mode`, `extensions/run`, `extensions/dap`)

- **Unidade / Celula**: `EXT31` (`U02-EXT31`)
- **Escopo**:
  - `packages/coding-agent/src/extensions/plan-mode/**` + `packages/coding-agent/test/extensions/plan-mode/**`
  - `packages/coding-agent/src/extensions/run/**` + `packages/coding-agent/test/extensions/run/**`
  - `packages/coding-agent/src/extensions/dap/**` + `packages/coding-agent/test/extensions/dap/**`
- **Worktree**: `~/source/nycode-epic-codebase-review` (branch `epic/codebase-review-2026-12-01`, `HEAD` `5a86ddd7f`)
- **Regra do dono (2026-12-02)**: apenas leitura, edicao de codigo/testes, move tool compartilhada e `biome check --write`; nenhum teste, `tsc`, `build`, cobertura ou `structure.py` executado nesta lane.

## Inventario

| Arquivo | Linhas (antes -> depois) | Lido | Achados |
| --- | --- | --- | --- |
| `packages/coding-agent/src/extensions/dap/client.ts` | 145 -> pendente | sim | `U02-EXT31-001`, `U02-EXT31-002` |
| `packages/coding-agent/src/extensions/dap/index.ts` | 247 -> pendente | sim | `U02-EXT31-002`, `U02-EXT31-003` |
| `packages/coding-agent/src/extensions/plan-mode/README.md` | 67 -> pendente | sim | - |
| `packages/coding-agent/src/extensions/plan-mode/actions/clear-context.ts` | 125 -> pendente | sim | `U02-EXT31-011` |
| `packages/coding-agent/src/extensions/plan-mode/actions/enter-tool.ts` | 151 -> pendente | sim | - |
| `packages/coding-agent/src/extensions/plan-mode/actions/plan-lint.ts` | 125 -> pendente | sim | `U02-EXT31-012` |
| `packages/coding-agent/src/extensions/plan-mode/actions/skill-path.ts` | 21 -> pendente | sim | - |
| `packages/coding-agent/src/extensions/plan-mode/index.ts` | 786 -> pendente | sim | `S02B0-003`, `S02B0-004` (corrigidos); `U02-EXT31-009`, `U02-EXT31-011` |
| `packages/coding-agent/src/extensions/plan-mode/lint/dependencies.ts` | 36 -> pendente | sim | - |
| `packages/coding-agent/src/extensions/plan-mode/manage.ts` | 113 -> pendente | sim | `U02-EXT31-009`, `U02-EXT31-010` |
| `packages/coding-agent/src/extensions/plan-mode/messages.ts` | 181 -> pendente | sim | `U02-EXT31-011` |
| `packages/coding-agent/src/extensions/plan-mode/modal.ts` | 145 -> pendente | sim | `S02R5-2` (corrigido) |
| `packages/coding-agent/src/extensions/plan-mode/render/done-paint.ts` | 123 -> pendente | sim | comentarios pt-BR -> en |
| `packages/coding-agent/src/extensions/plan-mode/render/done-view.ts` | 297 -> pendente | sim | `S02R2-3`, `S02R2-4` (corrigidos); comentarios pt-BR -> en |
| `packages/coding-agent/src/extensions/plan-mode/section.ts` | 709 -> pendente | sim | `S02B0-008` (corrigido); `U02-EXT31-009`, `U02-EXT31-013` |
| `packages/coding-agent/src/extensions/plan-mode/sync/todo-sync.ts` | 37 -> pendente | sim | `U02-EXT31-014` (fragmento de caminho obsoleto + comentarios pt-BR) |
| `packages/coding-agent/src/extensions/plan-mode/table.ts` | 286 -> pendente | sim | `S02R2-5` (corrigido); `U02-EXT31-013` |
| `packages/coding-agent/src/extensions/plan-mode/utils.ts` | 714 -> removido (renomeado/dividido) | sim | `S02B0-007` (corrigido); `U02-EXT31-015` (catch-all `utils.ts`) |
| `packages/coding-agent/src/extensions/run/detect.ts` | 197 -> pendente | sim | `S02R4-4` (corrigido); `U02-EXT31-007` |
| `packages/coding-agent/src/extensions/run/index.ts` | 171 -> pendente | sim | tipagem `exactOptionalPropertyTypes` |
| `packages/coding-agent/src/extensions/run/registry.ts` | 429 -> pendente | sim | tipagem `exactOptionalPropertyTypes` |
| `packages/coding-agent/src/extensions/run/section.ts` | 403 -> pendente | sim | `S02R0-017` (corrigido); tipagem estrita |
| `packages/coding-agent/src/extensions/run/shell.ts` | 396 -> pendente | sim | `S02R3-3` (corrigido); `U02-EXT31-004`, `U02-EXT31-005`, `U02-EXT31-006` |
| `packages/coding-agent/src/extensions/run/tool.ts` | 194 -> pendente | sim | `U02-EXT31-008` |
| `packages/coding-agent/src/extensions/run/view.ts` | 213 -> pendente | sim | `S02R3-4` (corrigido); tipagem estrita |
| `packages/coding-agent/test/extensions/dap/dap.test.ts` | 121 -> pendente | sim | tipagem estrita (`noUncheckedIndexedAccess`, sem `as never`) |
| `packages/coding-agent/test/extensions/dap/fake-adapter.mjs` | 88 -> pendente | sim | - |
| `packages/coding-agent/test/extensions/plan-mode/actions/skill-path-and-clear.test.ts` | 338 -> pendente | sim | tipagem estrita |
| `packages/coding-agent/test/extensions/plan-mode/fake-nycode-api.ts` | 135 -> pendente | sim | documentar `Loose` para 6 consumidores externos |
| `packages/coding-agent/test/extensions/plan-mode/framing/plan-framing.test.ts` | 166 -> pendente | sim | - |
| `packages/coding-agent/test/extensions/plan-mode/rules/plan-cache-keep.test.ts` | 46 -> pendente | sim | - |
| `packages/coding-agent/test/extensions/plan-mode/rules/plan-done-rule.test.ts` | 26 -> pendente | sim | - |
| `packages/coding-agent/test/extensions/plan-mode/rules/plan-no-interrupt.test.ts` | 126 -> pendente | sim | - |
| `packages/coding-agent/test/extensions/plan-mode/rules/plan-sota.test.ts` | 619 -> pendente | sim | tipagem estrita |
| `packages/coding-agent/test/extensions/plan-mode/rules/plan-state.test.ts` | 459 -> pendente | sim | `S02B0-003` (corrigido); `U02-EXT31-011` |
| `packages/coding-agent/test/extensions/plan-mode/rules/tree-write-flags.test.ts` | 37 -> pendente | sim | `S02B0-007` (corrigido) |
| `packages/coding-agent/test/extensions/plan-mode/section/plan-section-collapse.test.ts` | 328 -> pendente | sim | remover `!` e `any` |
| `packages/coding-agent/test/extensions/plan-mode/section/plan-section-fixtures.ts` | 241 -> pendente | sim | remover `!` e `any` |
| `packages/coding-agent/test/extensions/plan-mode/section/plan-section.test.ts` | 385 -> pendente | sim | remover `!` e `any` |
| `packages/coding-agent/test/extensions/plan-mode/table.test.ts` | 451 -> pendente | sim | `S02R2-5` (corrigido); remover `!` e `any` |
| `packages/coding-agent/test/extensions/plan-mode/view/plan-done-view.test.ts` | 263 -> pendente | sim | `S02R2-3`, `S02R2-4` (corrigidos); remover `!` |
| `packages/coding-agent/test/extensions/plan-mode/view/plan-modal.test.ts` | 320 -> pendente | sim | `S02R5-2` (corrigido); remover `!` |
| `packages/coding-agent/test/extensions/plan-mode/view/plan-open-fallback.test.ts` | 96 -> pendente | sim | `S02B0-004` (corrigido); tipagem estrita |
| `packages/coding-agent/test/extensions/plan-mode/view/plan-source-reset.test.ts` | 116 -> pendente | sim | `S02B0-008` (corrigido); remover `!` |
| `packages/coding-agent/test/extensions/plan-mode/view/todo-active.test.ts` | 102 -> pendente | sim | remover `!` |
| `packages/coding-agent/test/extensions/plan-mode/view/todo-follow-active.test.ts` | 43 -> pendente | sim | - |
| `packages/coding-agent/test/extensions/plan-mode/view/todo-widget-mode.test.ts` | 56 -> pendente | sim | tipagem estrita |
| `packages/coding-agent/test/extensions/run/log-cap-and-wait.test.ts` | 99 -> pendente | sim | remover `!` |
| `packages/coding-agent/test/extensions/run/run-section.test.ts` | 738 -> pendente | sim | `S02R3-4`, `S02R4-4`, `S02R0-017` (corrigidos); remover `!` e `exactOptionalPropertyTypes` |
| `packages/coding-agent/test/extensions/run/start-shell-log-error.test.ts` | 46 -> pendente | sim | `S02R3-3` (corrigido) |
| `packages/coding-agent/test/extensions/run/wait-handoff.test.ts` | 259 -> pendente | sim | `exactOptionalPropertyTypes` |

## Achados

Em edicao por lotes (DAP -> Run -> Plan Mode).

## TDD

Em andamento.

## Estrutura

Em andamento.

## Mapa de renomeacoes

Em andamento.

## Tipagem estrita (ADR-0037)

Em andamento.

## Testes

Em andamento.

## Achados herdados

Todos os 12 achados herdados no escopo (`S02R2-3`, `S02R2-5`, `S02R3-4`, `S02R5-2`, `S02B0-003`, `S02B0-004`, `S02B0-007`, `S02R3-3`, `S02R4-4`, `S02B0-008`, `S02R0-017`, `S02R2-4`) foram revalidados contra o codigo e os testes de regressao correspondentes: todos `corrigido de fato`.

## Ripples fora do escopo

Em andamento.

## Candidatos a teste de propriedade

Em andamento.

## O que nao foi feito e por que

- Execucao de testes (`vitest`), compilacao/checagem de tipos (`tsc`, `npm run check`, `npm run build`), cobertura e `structure.py`: proibidos nesta lane pela OWNER RULE.

## Diario

- 2026-12-04T20:05: Leitura integral do brief, `contrato-de-lane.md`, `AGENTS.md`, ADRs 0034..0039, modelos `01b-coding-agent-core-rest-a.md` e `02b-extensions-ext30.md`, `progresso.md` e inventario inicial dos 52 arquivos (51 de codigo + 1 `README.md`, 11.989 linhas de codigo).
- 2026-12-04T20:08: Leitura integral concluida de `extensions/dap/**` (4 arquivos) e `extensions/run/**` (11 arquivos); achados herdados `S02R3-3`, `S02R3-4`, `S02R4-4` e `S02R0-017` revalidados como `corrigido de fato`.
- 2026-12-04T20:19: Leitura integral concluida de todos os 37 arquivos de `extensions/plan-mode/**` (`src/` e `test/`; total 52/52 arquivos lidos sem linhas puladas). Revalidados `S02R2-3`, `S02R2-4`, `S02R2-5`, `S02R5-2`, `S02B0-003`, `S02B0-004`, `S02B0-007` e `S02B0-008` como `corrigido de fato`. Identificado achado adicional `U02-EXT31-011` (`PLAN_RESET_CHOICE` omitido do menu `choices` em `promptNextAction` de `plan-mode/index.ts`, deixando o handoff deterministico WP-15 inacessivel na UI real). Iniciando Lote 1 (`extensions/dap/**`).
