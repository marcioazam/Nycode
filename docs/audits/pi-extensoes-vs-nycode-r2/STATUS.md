# Status de implementacao (Auditoria Extensoes Pi -> nycode - Rodada 2)

Atualizado em 2026-11-30. Branch `epic/pi-ext-audit-r2-improvements`, empilhada sobre a Onda 1 (`epic/pi-ext-audit-improvements`, PR #464) + auditoria Rodada 2 (`docs/pi-extensoes-vs-nycode-r2`, PR #466).

Este documento registra a execucao completa dos 6 achados acionaveis da Rodada 2 descritos em [README.md](README.md) e [backlog.md](backlog.md): **6/6 implementados (5/5 Classe A + 1/1 Classe B, 0 pendentes, 0 parciais; 26/26 acumulado com a Onda 1)**, sem adicionar dependencias externas ao `package-lock.json`.

## Resumo por classe

- **Classe A (5 itens):** 5 implementados, 0 parciais, 0 pendentes (`0` tokens/turno, fora de prompt/schema/loop).
- **Classe B (1 item):** 1 implementado (compactacao LLM e corte `chars/4` mantidos como padrao; `compaction.calibrateCharsPerToken`, `compaction.algorithmicFallback` e `compaction.mode: "algorithmic"` entram opt-in conforme politica Classe B + suite eval pareada), 0 parciais, 0 pendentes.
- **Classe C (43 pacotes rejeitados):** mantidos rejeitados conforme [rejeitados.md](rejeitados.md).

## Classe A (5/5 implementados)

| Achado | Estado | Evidencia de codigo | Testes dedicados |
| --- | --- | --- | --- |
| [01 - Guard `fd -x/-X` e canonicalizacao case-insensitive](achados/01-guard-fd-exec-e-canonicalizacao-case.md) | Implementado | `packages/coding-agent/src/core/permissions/guard/bash/rules.ts`, `packages/coding-agent/src/core/permissions/guard/bash/commands.ts`, `packages/coding-agent/src/core/permissions/guard/py-path.ts`, `packages/coding-agent/src/core/permissions/guard/rules/read.ts` | `packages/coding-agent/test/core/permissions/fd-and-case.test.ts` |
| [02 - Blindagem `git diff` contra `diff.external`, `textconv` e `core.fsmonitor`](achados/02-git-diff-no-ext-diff-textconv-fsmonitor.md) | Implementado | `packages/coding-agent/src/extensions/_shared/project/git-read.ts`, `packages/coding-agent/src/extensions/ui/diff.ts`, `packages/coding-agent/resources/statusline/calm-statusline.mjs` | `packages/coding-agent/test/extensions/git-optional-locks.test.ts`, `packages/coding-agent/test/harness/statusline/calm-statusline.test.mjs` |
| [03 - Guarda `parentToolCallId` e anti-reindexacao no `context-index`](achados/03-context-index-parent-tool-call-guard.md) | Implementado | `packages/coding-agent/src/extensions/context-index/index.ts`, `packages/coding-agent/src/extensions/context-index/post-replace.ts` | `packages/coding-agent/test/extensions/context-index-replace.test.ts` |
| [04 - Escrita atomica, anti-TOCTOU `FileIdentity` e rollback no `lsp/actions.ts`](achados/04-escrita-atomica-toctou-edit-write-e-lsp.md) | Implementado | `packages/coding-agent/src/core/tools/atomic-write.ts`, `packages/coding-agent/src/core/tools/edit.ts`, `packages/coding-agent/src/core/tools/write.ts`, `packages/coding-agent/src/extensions/lsp/actions.ts` | `packages/coding-agent/test/core/tools/atomic-write-and-lsp.test.ts`, `packages/coding-agent/test/extensions/lsp-actions-cascade.test.ts` |
| [05 - Comando slash `/handoff [objetivo]` para sessao limpa](achados/05-comando-handoff-sessao-limpa.md) | Implementado | `packages/coding-agent/src/extensions/ui/handoff/index.ts`, `packages/coding-agent/src/extensions/ui/index.ts`, `packages/coding-agent/src/extensions/comandos/catalog.ts` | `packages/coding-agent/test/extensions/ui-handoff.test.ts`, `packages/coding-agent/test/harness/extensions/comandos/catalog.test.ts` |

## Classe B (1/1 implementado + suite de eval)

| Achado | Estado | Evidencia de codigo | Testes e suite de eval |
| --- | --- | --- | --- |
| [06 - Calibracao `charsPerToken` e fallback/modo algorítmico 0-LLM](achados/06-compactacao-calibracao-tokens-e-fallback-algoritmico.md) | Implementado | `packages/coding-agent/src/core/compaction/algorithmic-summary.ts`, `packages/coding-agent/src/core/compaction/compaction.ts`, `packages/coding-agent/src/core/compaction/index.ts` | `packages/coding-agent/test/core/compaction/algorithmic-summary.test.ts`, `packages/coding-agent/test/compaction-summary-reasoning.test.ts`, `packages/evals/evals/compaction-algorithmic-fallback.eval.ts`, `packages/evals/test/audit-class-b-evals.test.ts` |

## Notas de rollout e verificacao

- Nenhum achado da Rodada 2 adiciona ferramentas ao schema do modelo nem consome tokens do orcamento de instrucoes (`scripts/ci/instruction_budget.py`).
- No Achado 06 (Classe B), a sumarizacao LLM e o corte padrao `chars/4` permanecem como comportamento default ate promocao por eval pareado; `compaction.calibrateCharsPerToken: true`, `compaction.algorithmicFallback: true` (em erros recuperaveis `429`, `502`/`503`/`529`, timeout, offline, context overflow) e `compaction.mode: "algorithmic"` entram opt-in. Erros contratuais (`AbortError`, `toolCall` e `length`) continuam propagando excecao.
- A suite pareada `packages/evals/evals/compaction-algorithmic-fallback.eval.ts` e validada offline junto das 11 suites da Onda 1 em `packages/evals/test/audit-class-b-evals.test.ts` (12/12 suites Classe B).
- PR mantida **aberta sem merge** para revisao e decisao do dono.
