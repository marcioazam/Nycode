# Inventário: session-import

Raiz `packages/session-import` (outro), 17 arquivos, 4780 linhas.

| Arquivo | Linhas | Papel | Dono no nycode | Status |
|---|---:|---|---|---|
| `packages/session-import/tsdown.config.ts` | 9 | config de build/teste (tsdown.config.ts) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/vitest.config.ts` | 5 | config de build/teste (vitest.config.ts) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/archive.ts` | 76 | define saveEffectiveHistory, saveSourceCopy | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/claude-code.ts` | 621 | define isRequestLogLine, readClaudeSession | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/convert.ts` | 107 | define sourceIssues, convertSession | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/discover.ts` | 135 | define findSessions | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/images.ts` | 337 | define interface ImageContext, interface ImageCounters, writeAttachmentFile, createImageStore | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/index.ts` | 17 | barrel: reexporta #/convert, #/discover, #/render | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/jsonl.ts` | 33 | define readJsonLines | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/render.ts` | 279 | define DEFAULT_IMPORT_RATIO, estimateTokens, estimateMessages, renderHistory | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/rollout.ts` | 660 | define readRolloutSession | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/src/types.ts` | 128 | define tipo SessionSource, interface SessionCandidate, interface FindSessionsOptions, tipo StepKind (+11) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/test/claude-code.test.ts` | 743 | teste: copies user, reminder, visible thinking, tool input/output verbatim (56 casos) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/test/conversion.test.ts` | 487 | teste: session conversion (30 casos) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/test/discover.test.ts` | 98 | teste: finds recent interactive Claude Code sessions with a prompt and skips (4 casos) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/test/images.test.ts` | 352 | teste: extracts exact image bytes in place and leaves the source object untou (21 casos) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
| `packages/session-import/test/rollout.test.ts` | 693 | teste: preserves source text, XML, emoji, U+2028/U+2029 and CRLF in JSON stri (52 casos) | sem equivalente | parcial: papel derivado mecanicamente de exports e describe; leitura integral pendente (workers sem cota) |
