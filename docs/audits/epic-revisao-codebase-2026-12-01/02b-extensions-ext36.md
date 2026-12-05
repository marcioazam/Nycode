# Revisao de codigo — `EXT36` (`extensions/transcript-rendering/{motion,question,mcp,memory,frame,run}`)

- **Lane**: `EXT36`
- **Prefixo de achados**: `U02-EXT36`
- **Escopo**:
  - `packages/coding-agent/src/extensions/transcript-rendering/{motion,question,mcp,memory,frame,run}/**` (13 arquivos)
  - `packages/coding-agent/test/extensions/transcript-rendering/{motion,question,mcp,memory,frame,run}/**` (5 arquivos iniciais)
- **Baseline de referencia (`progresso.md` / brief)**: HEAD `fe5e1035f` (com merge staged de `origin/main` `ab160f5f3`), `./test.sh` verde em `eecf17bb4`.
- **Regra do dono (2026-12-02)**: nenhum comando de execucao (testes, `tsc`, build, cobertura ou `structure.py`) rodado pela lane; apenas leitura, `rg`, `codegraph`, `git status`/`git diff` e formatacao via `biome check --write` nos arquivos proprios.

## Inventario

| Arquivo (`packages/coding-agent/`) | Linhas iniciais | Linhas finais | Lido por inteiro | Achados |
| --- | ---: | ---: | :---: | --- |
| `src/extensions/transcript-rendering/frame/result-frame.ts` | 116 | 116 | pendente | — |
| `src/extensions/transcript-rendering/frame/rise-in.ts` | 13 | 13 | pendente | — |
| `src/extensions/transcript-rendering/mcp/mcp-line.ts` | 139 | 139 | pendente | — |
| `src/extensions/transcript-rendering/memory/memory-line.ts` | 132 | 132 | pendente | — |
| `src/extensions/transcript-rendering/motion/chrome.ts` | 165 | 165 | pendente | — |
| `src/extensions/transcript-rendering/motion/motion.ts` | 368 | 368 | pendente | — |
| `src/extensions/transcript-rendering/motion/shell.ts` | 361 | 361 | pendente | — |
| `src/extensions/transcript-rendering/motion/streaming-text.ts` | 335 | 335 | pendente | — |
| `src/extensions/transcript-rendering/motion/text-marks.ts` | 162 | 162 | pendente | — |
| `src/extensions/transcript-rendering/motion/tool-live-state.ts` | 117 | 117 | pendente | — |
| `src/extensions/transcript-rendering/motion/wordmark.ts` | 153 | 153 | pendente | — |
| `src/extensions/transcript-rendering/question/answer-block.ts` | 154 | 154 | pendente | — |
| `src/extensions/transcript-rendering/run/run-strip.ts` | 107 | 107 | pendente | — |
| `test/extensions/transcript-rendering/motion/chrome.test.ts` | 100 | 100 | pendente | — |
| `test/extensions/transcript-rendering/motion/motion.test.ts` | 284 | 284 | pendente | — |
| `test/extensions/transcript-rendering/motion/shell.test.ts` | 174 | 174 | pendente | — |
| `test/extensions/transcript-rendering/motion/streaming-text.test.ts` | 375 | 375 | pendente | — |
| `test/extensions/transcript-rendering/motion/text-marks.test.ts` | 196 | 196 | pendente | — |

## Achados

Em revisao.

## TDD

Em revisao.

## Estrutura

- **Antes**: 0 violacoes nos caminhos proprios (13 arquivos `src` + 5 arquivos `test`; max 375 linhas/arquivo; max 7 arquivos diretos em `src/extensions/transcript-rendering/motion`).
- **Depois**: em revisao.

## Mapa de renomeacoes

Em revisao.

## Tipagem estrita (ADR-0037)

Em revisao.

## Testes

Em revisao.

## Achados herdados

Nenhum achado em `docs/audits/plano-remediacao-2026-11-27.md` referencia `transcript-rendering`.

## Ripples fora do escopo

Em revisao.

## Candidatos a teste de propriedade

Em revisao (`fast-check` disponivel em `packages/coding-agent`).

## O que nao foi feito e por que

- Execucao de testes (`vitest`), verificacao de tipos (`tsc --noEmit`), build, cobertura e `structure.py` nao foram rodados por determinacao explicita da regra do dono (2026-12-02) no contrato de lane.

## Diario

- 2026-12-04: Leitura integral do brief `extensions-review.md`, tabela de particao (`EXT36`), `contrato-de-lane.md`, `AGENTS.md`, ADRs `0034..0039` e relatorio modelo `01b-coding-agent-core-rest-a.md`. Inventario inicial levantado (18 arquivos, 3451 linhas) e relatorio checkpoint criado. Proximo passo: ler os arquivos de `frame/`, `mcp/`, `memory/`, `question/`, `run/` e contexto vizinho de `transcript-rendering`.
- 2026-12-04: Concluida a leitura integral de todos os 18 arquivos proprios (`13 src` + `5 test`), de `_shared/ui/a11y.ts` e dos chamadores em `EXT37` (`tools/builtin.ts`, `tools/other-tools.ts`, `tools/cards/*.test.ts`). Revalidados os 4 achados herdados sob o antigo prefixo `ui-visual/` (`S02R5-1`, `S02R5-4`, `S02R1-2`, `S02R4-5` — todos `corrigido de fato`) e identificados `U02-EXT36-001..011`. Proximo passo: Lote 1 (`run`, `mcp`, `memory`, `question`, `frame`) — escrever testes TDD/propriedade primeiro e aplicar correcoes.
