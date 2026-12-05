# Relatório de Revisão — Célula EXT37 (`extensions/transcript-rendering` — parte 2)

- **Célula**: `EXT37`
- **Worktree**: `~/source/nycode-epic-codebase-review` (branch `epic/codebase-review-2026-12-01`, `HEAD` `fe5e1035f`)
- **Prefixo de achados**: `U02-EXT37`
- **Escopo**: `packages/coding-agent/{src,test}/extensions/transcript-rendering/{*,tools/**,plan/**,subagents/**,header/**,icons/**,tool-headers/**}` (excluindo subdiretórios de `EXT36`: `motion/**`, `question/**`, `mcp/**`, `memory/**`, `frame/**`, `run/**`)

## Inventário

| Arquivo | Linhas | Lido | Achados |
| --- | ---: | --- | --- |
| `packages/coding-agent/src/extensions/transcript-rendering/compact.ts` | 115 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/diff.ts` | 346 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/header.ts` | 209 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/icons.ts` | 330 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/index.ts` | 217 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/plan/execute-message.ts` | 105 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/plan/index.ts` | 39 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/plan/plan-complete.ts` | 140 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/plan/plan-state.ts` | 70 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/plan/progress-block.ts` | 158 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/subagents/status.ts` | 89 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/subagents/subagent-card.ts` | 465 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/tool-headers/edit-header-background.ts` | 24 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/tool-headers/read-chips.ts` | 131 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/tools.ts` | 41 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/tools/base.ts` | 170 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/tools/builtin.ts` | 572 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/tools/other-tools.ts` | 552 | pendente | — |
| `packages/coding-agent/src/extensions/transcript-rendering/working.ts` | 254 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/compact.test.ts` | 237 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/diff.test.ts` | 384 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/header/header-visibility.test.ts` | 54 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/header/header.test.ts` | 450 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/icons/icon-preferences.test.ts` | 61 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/icons/icons.test.ts` | 328 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/icons/index-icon-settings.test.ts` | 29 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/index.test.ts` | 287 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/plan/index.test.ts` | 80 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/plan/plan-message-and-progress.test.ts` | 351 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/theme-contrast.test.ts` | 240 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cache.test.ts` | 130 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/calls/call-status-and-time.test.ts` | 500 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/calls/call-subagent-and-question.test.ts` | 735 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/calls/shell-card-background-and-dissolve.test.ts` | 480 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/calls/shell-card-layout.test.ts` | 453 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/answer-block.test.ts` | 126 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/mcp-line.test.ts` | 164 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/memory-line.test.ts` | 196 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/plan-complete.test.ts` | 228 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/result-frame.test.ts` | 273 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/run-strip.test.ts` | 120 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/cards/subagent-card.test.ts` | 432 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/read-chips.test.ts` | 270 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/resolver.test.ts` | 21 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/tool-render-fixtures.ts` | 147 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/tools/tools.test.ts` | 763 | pendente | — |
| `packages/coding-agent/test/extensions/transcript-rendering/working.test.ts` | 345 | pendente | — |

## Achados

_(em andamento)_

## TDD

_(em andamento)_

## Estrutura

- **Antes**: 0 arquivos acima de 800 linhas (máx. 763 em `test/extensions/transcript-rendering/tools/tools.test.ts`); máx. 7 arquivos diretos por diretório (`src/extensions/transcript-rendering` com 7 e `test/extensions/transcript-rendering/tools/cards` com 7).
- **Depois**: _(em andamento)_

## Mapa de renomeações

_(em andamento)_

## Tipagem estrita (ADR-0037)

_(em andamento)_

## Testes

_(em andamento)_

## Achados herdados

Nenhuma linha em `docs/audits/plano-remediacao-2026-11-27.md` cita `transcript-rendering` (confirmado por `grep -n 'transcript-rendering'`).

## Ripples fora do escopo

_(em andamento)_

## Candidatos a teste de propriedade

_(em andamento)_

## O que não foi feito e por quê

- Execução de testes (`vitest`), verificação de tipos (`tsc --noEmit`), build, cobertura e `structure.py` não foram rodados por determinação explícita da regra do dono (2026-12-02) no contrato de lane.

## Diário

- 2026-12-04: Leitura integral do brief, `contrato-de-lane.md`, `AGENTS.md`, ADRs 0034..0039, relatório modelo `01b-coding-agent-core-rest-a.md` e `progresso.md`. `codegraph sync` concluído. Inventário inicial de 47 arquivos (19 `src` + 28 `test`, 11.911 linhas) levantado e checkpoint criado. Próximo passo: ler os arquivos de `src/` e `test/` em grupos coesos.
