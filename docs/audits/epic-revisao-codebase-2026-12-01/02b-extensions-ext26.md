# Revisao de codigo — EXT26 (`extensions/claude-hooks`, `extensions/todo`, `extensions/goal`)

Escopo: `packages/coding-agent/{src,test}/extensions/{claude-hooks,todo,goal}/**` (56 arquivos de codigo, 11.964 linhas iniciais; 1 README + 8 fixtures JSON/MD).
Prefixo de achados: `U02-EXT26`.
Regra ativa: OWNER RULE (2026-12-02) — somente leitura, edicao de codigo/testes e `biome check --write` nos arquivos da lane; sem rodar `vitest`, `tsc`, `build`, cobertura ou `structure.py`.

## Inventario

| Arquivo | Linhas | Lido | Achados |
| --- | ---: | --- | --- |
| `src/extensions/claude-hooks/bridge/compaction-events.ts` | 122 | nao | — |
| `src/extensions/claude-hooks/bridge/env-file.ts` | 190 | nao | — |
| `src/extensions/claude-hooks/bridge/fs-worktree-events.ts` | 363 | nao | — |
| `src/extensions/claude-hooks/bridge/ralph-stop.ts` | 19 | nao | — |
| `src/extensions/claude-hooks/bridge/stop-events.ts` | 219 | nao | — |
| `src/extensions/claude-hooks/bridge/tool-events.ts` | 323 | nao | — |
| `src/extensions/claude-hooks/claude-tools.ts` | 273 | nao | — |
| `src/extensions/claude-hooks/config.ts` | 613 | nao | — |
| `src/extensions/claude-hooks/decisions.ts` | 585 | nao | — |
| `src/extensions/claude-hooks/index.ts` | 740 | nao | — |
| `src/extensions/claude-hooks/internal/core-notes.ts` | 134 | nao | — |
| `src/extensions/claude-hooks/internal/registry.ts` | 21 | nao | — |
| `src/extensions/claude-hooks/lifecycle.ts` | 216 | nao | — |
| `src/extensions/claude-hooks/matcher.ts` | 272 | nao | — |
| `src/extensions/claude-hooks/runners.ts` | 785 | nao | — |
| `src/extensions/goal/evaluator-model.ts` | 45 | nao | — |
| `src/extensions/goal/evaluator-retry.ts` | 40 | nao | — |
| `src/extensions/goal/guided.ts` | 36 | nao | — |
| `src/extensions/goal/index.ts` | 798 | nao | — |
| `src/extensions/goal/session-prefix.ts` | 56 | nao | — |
| `src/extensions/goal/session.ts` | 197 | nao | — |
| `src/extensions/goal/stall.ts` | 33 | nao | — |
| `src/extensions/todo/external.ts` | 43 | nao | — |
| `src/extensions/todo/index.ts` | 664 | nao | — |
| `src/extensions/todo/model-gate.ts` | 63 | nao | — |
| `src/extensions/todo/plan-link.ts` | 63 | nao | — |
| `src/extensions/todo/stale-reminder.ts` | 122 | nao | — |
| `src/extensions/todo/status.ts` | 74 | nao | — |
| `src/extensions/todo/turn-check.ts` | 107 | nao | — |
| `test/extensions/claude-hooks/bridge/events-and-env-file.test.ts` | 282 | nao | — |
| `test/extensions/claude-hooks/bridge/hook-rewrite-recheck.test.ts` | 170 | nao | — |
| `test/extensions/claude-hooks/bridge/ralph-stop.test.ts` | 145 | nao | — |
| `test/extensions/claude-hooks/defaults/default-hooks.test.ts` | 235 | nao | — |
| `test/extensions/claude-hooks/defer-and-semaphore.test.ts` | 182 | nao | — |
| `test/extensions/claude-hooks/hook-diag.test.ts` | 104 | nao | — |
| `test/extensions/claude-hooks/hook-on-failure.test.ts` | 102 | nao | — |
| `test/extensions/claude-hooks/hook-sources.test.ts` | 113 | nao | — |
| `test/extensions/claude-hooks/hooks.test.ts` | 358 | nao | — |
| `test/extensions/claude-hooks/http-hook-cap.test.ts` | 105 | nao | — |
| `test/extensions/claude-hooks/internal/core-notes.test.ts` | 186 | nao | — |
| `test/extensions/claude-hooks/internal/internal-hook.test.ts` | 72 | nao | — |
| `test/extensions/claude-hooks/output/hook-output-and-stop.test.ts` | 97 | nao | — |
| `test/extensions/claude-hooks/updated-tool-output.test.ts` | 25 | nao | — |
| `test/extensions/goal/goal-budget.test.ts` | 41 | nao | — |
| `test/extensions/goal/goal-checks.test.ts` | 202 | nao | — |
| `test/extensions/goal/goal-lifecycle.test.ts` | 652 | nao | — |
| `test/extensions/goal/goal-plan-exclusion.test.ts` | 102 | nao | — |
| `test/extensions/goal/output-limit.test.ts` | 56 | nao | — |
| `test/extensions/todo/external.test.ts` | 152 | nao | — |
| `test/extensions/todo/plan/plan-link.test.ts` | 39 | nao | — |
| `test/extensions/todo/plan/plan-sync.test.ts` | 138 | nao | — |
| `test/extensions/todo/plan/todo-progress.test.ts` | 90 | nao | — |
| `test/extensions/todo/stale-reminder.test.ts` | 244 | nao | — |
| `test/extensions/todo/todo-collapse.test.ts` | 332 | nao | — |
| `test/extensions/todo/todo-status.test.ts` | 286 | nao | — |
| `test/extensions/todo/turn-check.test.ts` | 180 | nao | — |

## Achados

(em andamento)

## TDD

(em andamento)

## Estrutura

- **Antes**: 0 violacoes estruturais (max 798 linhas em `src/extensions/goal/index.ts`; max 7 arquivos diretos em `src/extensions/claude-hooks`, `src/extensions/goal`, `src/extensions/todo` e `test/extensions/claude-hooks`).
- **Depois**: (em andamento)

## Mapa de renomeacoes

Nenhuma ate o momento.

## Tipagem estrita (ADR-0037)

(em andamento)

## Testes

(em andamento)

## Achados herdados

| ID | Origem | Arquivo | Reavaliacao | Evidencia |
| --- | --- | --- | --- | --- |
| `S02R0-003` | `docs/audits/plano-remediacao-2026-11-27.md` (linha 68) | `src/extensions/todo/index.ts:1` | (a verificar) | — |
| `L-009` | historico de erros do prompt | `test/extensions/todo/todo-collapse.test.ts` / `src/extensions/todo/index.ts` | (a verificar) | — |

## Ripples fora do escopo

Nenhum ate o momento.

## Candidatos a teste de propriedade

(em andamento — `fast-check` esta disponivel em `packages/coding-agent`)

## O que nao foi feito e por que

- Execucao de testes (`vitest`), verificacao de tipos (`tsc --noEmit`), build, cobertura e `structure.py` nao rodadas por OWNER RULE (2026-12-02).

## Diario

- 2026-12-04: Leitura integral do brief, `contrato-de-lane.md`, `AGENTS.md`, ADRs 0034..0037, modelo `01b-coding-agent-core-rest-a.md` e inventario dos 56 arquivos de codigo de EXT26. Proximo passo: ler em inteiro teor o grupo `extensions/todo` (`src` + `test`) e verificar `S02R0-003` e `L-009`.
