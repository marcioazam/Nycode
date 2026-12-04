# Revisao de codigo — `EXT35` (`packages/coding-agent` subagent submodulos: section-nav, nesting, fork, render, fleet-fixtures, handback, stall, notices, settle, todo-sync, respawn, typed-output)

- **Lane**: `EXT35`
- **Prefixo de achados**: `U02-EXT35`
- **Escopo**:
  - `packages/coding-agent/src/extensions/subagent/{section-nav,nesting,fork,render,fleet-fixtures,handback,stall,notices,settle,todo-sync,respawn,typed-output}/**` (14 arquivos)
  - `packages/coding-agent/test/extensions/subagent/{section-nav,nesting,fork,render,fleet-fixtures,handback,stall,notices,settle,todo-sync,respawn,typed-output}/**` (22 arquivos iniciais)
- **Baseline de referencia**: `HEAD 5a86ddd7f`, `./test.sh` verde em `a0883ea11` (conforme brief e `progresso.md`).
- **Regra do dono (2026-12-02)**: nenhum comando de execucao de suite de testes, arquivo de teste isolado, `tsc`, build, cobertura ou `structure.py` foi rodado nesta lane; apenas leitura integral, `rg`, `codegraph`, `git status`/`git diff`, verificacao de fragmentos obsoletos (`check-path-fragments.py`) e formatacao via `biome check --write` nos arquivos modificados/criados.

## Inventario

| Arquivo (`packages/coding-agent/`) | Linhas iniciais | Linhas finais | Lido por inteiro | Achados |
| --- | ---: | ---: | :---: | --- |
| `src/extensions/subagent/section-nav/nav.ts` | 245 | — | sim | em analise |
| `src/extensions/subagent/nesting/index.ts` | 118 | — | sim | em analise |
| `src/extensions/subagent/nesting/limits.ts` | 58 | — | sim | em analise |
| `src/extensions/subagent/fork/coalescer.ts` | 127 | — | sim | em analise |
| `src/extensions/subagent/fork/fork-notice.ts` | 13 | — | sim | em analise |
| `src/extensions/subagent/fork/fork-snapshot.ts` | 193 | — | sim | em analise |
| `src/extensions/subagent/render/render-result.ts` | 389 | — | sim | em analise |
| `src/extensions/subagent/render/render.ts` | 227 | — | sim | em analise |
| `src/extensions/subagent/handback/index.ts` | 31 | — | sim | em analise |
| `src/extensions/subagent/handback/result-notes.ts` | 69 | — | sim | em analise |
| `src/extensions/subagent/stall/index.ts` | 97 | — | sim | em analise |
| `src/extensions/subagent/settle/index.ts` | 55 | — | sim | em analise |
| `src/extensions/subagent/respawn/index.ts` | 120 | — | sim | em analise |
| `src/extensions/subagent/typed-output/index.ts` | 82 | — | sim | em analise |
| `test/extensions/subagent/section-nav/native/native-entry.ts` | 86 | — | sim | em analise |
| `test/extensions/subagent/section-nav/native/native-frame.test.ts` | 137 | — | sim | em analise |
| `test/extensions/subagent/section-nav/native/native-harness.ts` | 197 | — | sim | em analise |
| `test/extensions/subagent/section-nav/native/native-panels.test.ts` | 349 | — | sim | em analise |
| `test/extensions/subagent/section-nav/tab-cyan.test.ts` | 31 | — | sim | em analise |
| `test/extensions/subagent/nesting/abort-recovery-scratch.test.ts` | 148 | — | sim | em analise |
| `test/extensions/subagent/nesting/respawn.test.ts` | 148 | — | sim | em analise |
| `test/extensions/subagent/nesting/subagent-nesting.test.ts` | 104 | — | sim | em analise |
| `test/extensions/subagent/nesting/tree-limits.test.ts` | 172 | — | sim | em analise |
| `test/extensions/subagent/fork/fork-and-coalescer.test.ts` | 356 | — | sim | em analise |
| `test/extensions/subagent/fleet-fixtures/fleet-env-restoring-tmpdir.ts` | 19 | — | sim | em analise |
| `test/extensions/subagent/fleet-fixtures/fleet-env.ts` | 14 | — | sim | em analise |
| `test/extensions/subagent/fleet-fixtures/fleet-records.ts` | 95 | — | sim | em analise |
| `test/extensions/subagent/fleet-fixtures/fleet-ui-fixtures.ts` | 141 | — | sim | em analise |
| `test/extensions/subagent/handback/handback.test.ts` | 50 | — | sim | em analise |
| `test/extensions/subagent/handback/typed-output.test.ts` | 90 | — | sim | em analise |
| `test/extensions/subagent/stall/stall.test.ts` | 138 | — | sim | em analise |
| `test/extensions/subagent/notices/runs-and-fork-notice.test.ts` | 51 | — | sim | em analise |
| `test/extensions/subagent/notices/session-notices.test.ts` | 146 | — | sim | em analise |
| `test/extensions/subagent/settle/settle.test.ts` | 98 | — | sim | em analise |
| `test/extensions/subagent/todo-sync/index.test.ts` | 51 | — | sim | em analise |
| `test/extensions/subagent/todo-sync/modes.test.ts` | 85 | — | sim | em analise |

## Diario

- 2026-12-04: Leitura integral do brief `~/.local/state/nycode-epic/briefs/extensions-review.md`, tabela `EXT35` de `~/.local/state/nycode-epic/briefs/extensions-partition-2026-12-04.md`, `contrato-de-lane.md`, `AGENTS.md`, `ADR-0034..0039`, `TF-EXT-B.md` e modelo `01b-coding-agent-core-rest-a.md`. Criado inventario inicial dos 36 arquivos da lane (14 `src` + 22 `test`, 4522 linhas).
- 2026-12-04: Concluida leitura integral linha a linha de todos os 36 arquivos da lane (Lotes 1 a 5: `render/`, `section-nav/`, `nesting/`, `respawn/`, `fork/`, `handback/`, `typed-output/`, `stall/`, `settle/`, `fleet-fixtures/`, `notices/`, `todo-sync/`), alem dos sanitizadores compartilhados (`src/core/tools/renderers/format.ts`, `src/extensions/_shared/ui/a11y.ts`), `shared-slot.ts` e `test/extensions/subagent/transcript/sanitize.test.ts` (revisao de H-043 / TF-EXT-B). Proximo passo: consolidar lista exaustiva de achados (seguranca, corretude, limites de recursos, tipagem estrita ADR-0037, comentarios PT-BR -> EN, fragmentos obsoletos), escrever testes TDD primeiro e aplicar correcoes.
