# Relatório de Revisão — Unidade 02b (`EXT34`)

- **Célula**: `EXT34`
- **Prefixo de achados**: `U02-EXT34`
- **Worktree**: `~/source/nycode-epic-codebase-review` (branch `epic/codebase-review-2026-12-01`, base `5a86ddd7f`)
- **Escopo**:
  - `packages/coding-agent/src/extensions/subagent/fleet/**`
  - `packages/coding-agent/src/extensions/subagent/fleet-ui/**`
  - `packages/coding-agent/src/extensions/subagent/*`
  - `packages/coding-agent/src/extensions/subagent/detach/**`
  - Espelhos em `packages/coding-agent/test/extensions/subagent/{fleet/**,fleet-ui/**,*,detach/**}`

## Inventário

| Arquivo | Linhas | Lido | Achados |
| --- | ---: | --- | --- |
| `packages/coding-agent/src/extensions/subagent/README.md` | 193 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/delegation.ts` | 210 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/index.ts` | 800 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/session-notices.ts` | 26 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/tool-description.ts` | 29 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/background.ts` | 771 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/detach.ts` | 141 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/inbox.ts` | 89 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/source.ts` | 361 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/store.ts` | 305 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/tracker.ts` | 379 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet/types.ts` | 228 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/index.ts` | 239 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/panel.ts` | 593 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/section.ts` | 38 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/view-model.ts` | 243 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/viewer.ts` | 502 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/style/chrome.ts` | 311 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/style/palette.ts` | 82 | pendente | — |
| `packages/coding-agent/src/extensions/subagent/fleet-ui/style/runtime-label.ts` | 44 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/delegation-e2e.test.ts` | 201 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/register.test.ts` | 81 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/detach/async-default-routing.test.ts` | 146 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/detach/detach-capacity.test.ts` | 61 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/background-hardening.test.ts` | 307 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/fleet-entry.test.ts` | 467 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/fleet-faults.test.ts` | 348 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/fleet-lifecycle.test.ts` | 420 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/fleet-spawn.test.ts` | 633 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/fleet.test.ts` | 555 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/tracker.test.ts` | 301 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/sync/fleet-sync.test.ts` | 175 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/sync/reload.test.ts` | 196 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet/sync/send.test.ts` | 592 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/assembled-display.test.ts` | 230 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/display-polish.test.ts` | 494 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/fleet-ui-layout.test.ts` | 349 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/fleet-ui.test.ts` | 712 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/fleet-viewer.test.ts` | 210 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/sanitize.test.ts` | 201 | pendente | — |
| `packages/coding-agent/test/extensions/subagent/fleet-ui/viewer.test.ts` | 162 | pendente | — |

## Diário

- 2026-12-04: Leitura integral do brief `extensions-review.md`, partição `EXT34`, `contrato-de-lane.md`, `AGENTS.md`, ADRs `0034..0039`, relatório modelo (`02b-extensions-ext28.md`) e `TF-EXT-B.md` (H-044). Criado checkpoint inicial do relatório com inventário de 41 arquivos (40 de código + `README.md`, 12.425 linhas). Próximo passo: sincronizar `codegraph`, inspecionar estado git dos arquivos próprios e ler os achados herdados em `plano-remediacao-2026-11-27.md` + `erros-historico.md`.
