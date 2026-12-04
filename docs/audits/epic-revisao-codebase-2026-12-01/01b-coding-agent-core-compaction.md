# 01b core compaction, prompt-cache, context-usage, context-index (lane U01-CMP)

Owned: `packages/coding-agent/src/core/{compaction,prompt-cache,context-usage,context-index}/**` and the mirrored test dirs.
OWNER RULE: nothing is run; the orchestrator runs every check at the end.

## Inventário

| file | lines | read | findings |
|---|---:|---|---|
| src/core/compaction/branch-summarization.ts | 406 | não | - |
| src/core/compaction/compaction.ts | 1420 | sim | split >800, strict |
| src/core/compaction/cut-point/cut-point.ts (untracked split) | 166 | sim | revisar |
| src/core/compaction/cut-point/projected-cut-point.ts (untracked split) | 96 | sim | revisar |
| src/core/compaction/estimation/context-tokens.ts (untracked split) | 168 | sim | revisar |
| src/core/compaction/estimation/message-tokens.ts (untracked split) | 81 | sim | revisar |
| src/core/compaction/index.ts | 11 | sim | - |
| src/core/compaction/layered/archive.ts | 177 | não | - |
| src/core/compaction/layered/fold.ts | 91 | não | - |
| src/core/compaction/layered/preservation.ts | 15 | não | - |
| src/core/compaction/observed-ceiling.ts | 48 | sim | strict, floor(tokens)<=0 |
| src/core/compaction/post-compact.ts | 258 | sim | strict, escapeXmlAttr(name) |
| src/core/compaction/pruning/head-tail-prune.ts | 62 | não | - |
| src/core/compaction/pruning/microcompact.ts | 450 | não | - |
| src/core/compaction/pruning/read-supersede-and-shake.ts | 116 | não | - |
| src/core/compaction/summary/algorithmic-summary.ts | 332 | não | - |
| src/core/compaction/summary/llm-summary.ts (untracked split) | 484 | sim | revisar |
| src/core/compaction/summary/summarization-input.ts | 164 | não | - |
| src/core/compaction/summary/summary-checkpoint.ts | 49 | não | - |
| src/core/compaction/summary/summary-recovery.ts | 180 | não | - |
| src/core/compaction/triggers/auto-compact-breaker.ts | 95 | não | - |
| src/core/compaction/triggers/idle.ts | 181 | não | - |
| src/core/compaction/triggers/precompute-host.ts | 67 | não | - |
| src/core/compaction/triggers/precompute.ts | 165 | não | - |
| src/core/compaction/triggers/session-limit.ts | 22 | não | - |
| src/core/compaction/triggers/threshold.ts | 95 | não | - |
| src/core/context-index/journal.ts | 74 | não | - |
| src/core/context-index/replace.ts | 66 | não | - |
| src/core/context-index/store.ts | 121 | não | - |
| src/core/context-usage/breakdown.ts | 107 | não | - |
| src/core/context-usage/capture.ts | 184 | não | - |
| src/core/context-usage/usage-map.ts | 62 | não | - |
| src/core/prompt-cache/cache-miss.ts | 54 | não | - |
| src/core/prompt-cache/cache-stats.ts | 254 | não | - |
| src/core/prompt-cache/cache-warmer.ts | 417 | não | - |
| src/core/prompt-cache/prefix-cache-guard.ts | 37 | não | - |
| test/core/compaction/branch-summarization.test.ts | 247 | não | - |
| test/core/compaction/branch-summary-extensions.test.ts | 58 | não | - |
| test/core/compaction/compaction.test.ts | 655 | não | - |
| test/core/compaction/layered/context-history.test.ts | 291 | não | - |
| test/core/compaction/layered/fold.test.ts | 141 | não | - |
| test/core/compaction/microcompact-and-idle.test.ts | 716 | não | - |
| test/core/compaction/observed-ceiling.test.ts | 151 | não | - |
| test/core/compaction/pruning/microcompact.test.ts | 213 | não | - |
| test/core/compaction/summary/algorithmic-summary.test.ts | 296 | não | - |
| test/core/compaction/summary/nested-call-file-operations.test.ts | 31 | não | - |
| test/core/compaction/summary/summarization-input.test.ts | 109 | não | - |
| test/core/compaction/summary/summary-checkpoint.test.ts | 53 | não | - |
| test/core/compaction/summary/summary-reasoning.test.ts | 320 | não | - |
| test/core/compaction/summary/summary-recovery.test.ts | 311 | não | - |
| test/core/compaction/triggers/auto-compact-breaker.test.ts | 207 | não | - |
| test/core/compaction/triggers/precompute.test.ts | 300 | não | - |
| test/core/compaction/triggers/session-limit.test.ts | 41 | não | - |
| test/core/compaction/triggers/threshold.test.ts | 126 | não | - |
| test/core/context-index/context-index.test.ts | 178 | não | - |
| test/core/prompt-cache/cache-stats.test.ts | 205 | não | - |
| test/core/prompt-cache/cache-warmer.test.ts | 468 | não | - |

## Diário

- 2026-12-03: report created; reading starts with compaction.ts.
- 2026-12-03: read all of src/core/compaction/** (nothing edited yet). Baseline strict errors (old layout) in /tmp/cmp-strict.txt from ~/.local/state/nycode-epic/tsc-strict-3.txt. Candidate findings: branch summary empty response persisted; branch token budget <=0 means unlimited; algorithmic summary + prune + archive snippet split surrogate pairs; idle timer delay overflow (>2^31-1); archive foldId path traversal; archive partial write reported as confirmed; skill name attribute not escaped (post-compact). Next: prompt-cache, context-usage, context-index, tests, then edits + split of compaction.ts.
- 2026-12-03 (retomada): estado em disco reconstruído. Existem 5 arquivos não rastreados da divisão parcial anterior de `compaction.ts`: `cut-point/{cut-point,projected-cut-point}.ts`, `estimation/{context-tokens,message-tokens}.ts`, `summary/llm-summary.ts` (nenhum arquivo rastreado foi alterado ainda). Lidos esses 5 arquivos + `compaction.ts`, `index.ts`, `observed-ceiling.ts`, `post-compact.ts`. Próximo: ler o restante de `src/core/compaction/**` em completo para validar achados candidatos e levantar novos.

## Achados

(em levantamento)

## TDD

(em levantamento)

## Estrutura

(em levantamento)

## Mapa de renomeações

(nenhuma ainda)

## Tipagem estrita

Baseline (`~/.local/state/nycode-epic/tsc-strict-3.txt`, layout pré-fase 1): ~132 erros distribuídos em `compaction.ts`, `branch-summarization.ts`, `idle.ts`, `microcompact.ts`, `post-compact.ts`, `precompute.ts`, `summary-recovery.ts`, `head-tail-prune.ts` (ex-`tool-result-pruner.ts`), `read-supersede-and-shake.ts` (ex-`tool-result-pruning.ts`), `cache-stats.ts`, `cache-warmer.ts`, e testes. Meta: 0 erros sem casts/`!`.

## Testes

(OWNER RULE: nada executado; baseline no progresso.md; novos testes serão adicionados para cada achado confirmado.)

## Achados herdados

(em validação contra `docs/audits/plano-remediacao-2026-11-27.md`: `S01R0-004` em `branch-summarization.ts:163`, `S01F-001` falsificado.)

## Ripples fora do escopo

(em levantamento)

## Linhas de CHANGELOG

(em levantamento)

## Candidatos a teste de propriedade

(em levantamento)

## O que não foi feito e por quê

(em andamento)
