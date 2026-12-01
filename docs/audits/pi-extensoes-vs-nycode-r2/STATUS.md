# Status de implementacao (Auditoria Extensoes Pi -> nycode - Rodada 2)

Atualizado em 2026-11-30. Branch `feat/pi-ext-audit-r2-port`, portada sobre a implementacao da Rodada 1 da PR #477 (`feat/pi-ext-audit-exec`); somente os deltas da Rodada 2 (auditoria em PR #466) foram aplicados, reaproveitando as estruturas ja existentes.

Este documento registra a execucao completa dos 6 achados acionaveis da Rodada 2 descritos em README.md e backlog.md: **6/6 implementados (5/5 Classe A + 1/1 Classe B, 0 pendentes, 0 parciais; 26/26 acumulado com a Onda 1)**, sem adicionar dependencias externas ao `package-lock.json`.

## Resumo por classe

- **Classe A (5 itens):** 5 implementados, 0 parciais, 0 pendentes (`0` tokens/turno, fora de prompt/schema/loop).
- **Classe B (1 item):** 1 implementado (compactacao LLM e corte `chars/4` mantidos como padrao; `compaction.calibrateCharsPerToken`, `compaction.algorithmicFallback` e `compaction.mode: "algorithmic"` entram opt-in conforme politica Classe B + suite eval pareada), 0 parciais, 0 pendentes.
- **Classe C (43 pacotes rejeitados):** mantidos rejeitados conforme rejeitados.md.

## Classe A (5/5 implementados)

| Achado | Estado | Evidencia de codigo | Testes dedicados |
| --- | --- | --- | --- |
| 01 - Guard `fd -x/-X` e canonicalizacao case-insensitive | Implementado | `packages/coding-agent/src/core/permissions/guard/bash/rules.ts`, `packages/coding-agent/src/core/permissions/guard/bash/commands.ts`, `packages/coding-agent/src/core/permissions/guard/py-path.ts`, `packages/coding-agent/src/core/permissions/guard/rules/read.ts` | `packages/coding-agent/test/core/permissions/fd-and-case.test.ts` |
| 02 - Blindagem `git diff` contra `diff.external`, `textconv` e `core.fsmonitor` | Implementado | `packages/coding-agent/src/utils/git-safe.ts` (ja existente na #477: `/diff` e `/handoff` o usam), `packages/coding-agent/resources/statusline/calm-statusline.mjs` (delta da Rodada 2) | `packages/coding-agent/test/internal-git-hardening.test.ts` (existente), `packages/coding-agent/test/harness/statusline/calm-statusline.test.mjs` |
| 03 - Guarda `parentToolCallId` e anti-reindexacao no `context-index` | Implementado | `packages/coding-agent/src/core/context-index/replace.ts` | `packages/coding-agent/test/harness/context-index/context-index.test.ts` |
| 04 - Escrita atomica, anti-TOCTOU `FileIdentity` e rollback no `lsp/actions.ts` | Implementado | `packages/coding-agent/src/utils/atomic-write.ts`, `packages/coding-agent/src/core/tools/edit.ts`, `packages/coding-agent/src/core/lsp/actions.ts` | `packages/coding-agent/test/core/tools/atomic-write-and-lsp.test.ts`, `packages/coding-agent/test/harness/lsp/v2/lsp-v2.test.ts` |
| [05 - Comando slash `/handoff [objetivo]` para sessao limpa](achados/05-comando-handoff-sessao-limpa.md) | Implementado | `packages/coding-agent/src/extensions/ui/handoff/index.ts`, `packages/coding-agent/src/extensions/ui/index.ts`, `packages/coding-agent/src/extensions/comandos/catalog.ts` | `packages/coding-agent/test/extensions/ui-handoff.test.ts`, `packages/coding-agent/test/harness/extensions/comandos/catalog.test.ts` |

## Classe B (1/1 implementado + suite de eval)

| Achado | Estado | Evidencia de codigo | Testes e suite de eval |
| --- | --- | --- | --- |
| 06 - Calibracao `charsPerToken` e fallback/modo algorítmico 0-LLM | Implementado | `packages/coding-agent/src/core/compaction/algorithmic-summary.ts`, `packages/coding-agent/src/core/compaction/compaction.ts`, `packages/coding-agent/src/core/compaction/index.ts` | `packages/coding-agent/test/core/compaction/algorithmic-summary.test.ts`, `packages/coding-agent/test/compaction-summary-reasoning.test.ts`, `packages/evals/evals/compaction-algorithmic-fallback.eval.ts`, `packages/evals/test/audit-class-b-evals.test.ts` |

## Notas de rollout e verificacao

- Nenhum achado da Rodada 2 adiciona ferramentas ao schema do modelo nem consome tokens do orcamento de instrucoes (`scripts/ci/instruction_budget.py`).
- No Achado 06 (Classe B), a sumarizacao LLM e o corte padrao `chars/4` permanecem como comportamento default ate promocao por eval pareado; `compaction.calibrateCharsPerToken: true`, `compaction.algorithmicFallback: true` (em erros recuperaveis `429`, `502`/`503`/`529`, timeout, offline, context overflow) e `compaction.mode: "algorithmic"` entram opt-in. Erros contratuais (`AbortError`, `toolCall` e `length`) continuam propagando excecao.
- A suite pareada `packages/evals/evals/compaction-algorithmic-fallback.eval.ts` e validada offline em `packages/evals/test/audit-class-b-evals.test.ts` (apenas a suite da Rodada 2 nesta branch).
- PR mantida **aberta sem merge** para revisao e decisao do dono.
