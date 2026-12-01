# Backlog Priorizado da Onda 2 (`Classe A` Primeiro, Depois `Classe B`)

> **Estado:** 100% documental — **nenhum item desta Onda 2 foi implementado no `nycode`**. Todos os itens abaixo representam lacunas verificadas **além de `origin/main` (`a58854f91`) e além dos 20 achados da PR #464 (`d16d45b01`)**.

## 1. Classe A — Custo Zero de Tokens, Fora de Prompt/Schema/Loop, Sem Dep Nova (`5` Achados)

| Ordem | ID | Achado | Origem Pi | Ação | Prioridade | Tokens/turno | Tamanho | Arquivos-alvo no `nycode` |
|---:|---|---|---|---|---|---:|:---:|---|
| 1 | `R2-A01` | [02 — Blindar `git diff` contra `diff.external`, `textconv` e `core.fsmonitor`](achados/02-git-diff-no-ext-diff-textconv-fsmonitor.md) | `#17 pi-advisor-flow` | `ADOTAR ideia (clean-room)` | `P1` | `0` | `PP` | `extensions/_shared/project/git-read.ts`, `extensions/ui/diff.ts`, `resources/statusline/calm-statusline.mjs` |
| 2 | `R2-A02` | [01 — Fechar bypasses `fd -x/-X` e canonicalização case-insensitive no `guard/`](achados/01-guard-fd-exec-e-canonicalizacao-case.md) | `#01 @gotgenes/pi-permission-system` | `MELHORAR existente` | `P1` | `0` | `PP` | `core/permissions/guard/bash/rules.ts`, `guard/rules/read.ts`, `guard/py-path.ts` |
| 3 | `R2-A03` | [03 — Guarda `parentToolCallId` e anti-reindexação em `context-index`](achados/03-context-index-parent-tool-call-guard.md) | `#21 @spences10/pi-context` | `ADOTAR ideia (clean-room)` | `P1` | `0` | `PP` | `extensions/context-index/index.ts` (PR #464) |
| 4 | `R2-A04` | [04 — Escrita atômica cross-processo, `FileIdentity` anti-TOCTOU (`edit`/`write`) e transacionalidade em `lsp/actions.ts`](achados/04-escrita-atomica-toctou-edit-write-e-lsp.md) | `#39 pi-hashline-edit-pro` + `#30 @mrclrchtr/supi-code-intelligence` | `ADOTAR ideia (clean-room)` | `P1` | `0` | `M` | `core/tools/{atomic-write,edit,write}.ts`, `extensions/lsp/actions.ts` (PR #464) |
| 5 | `R2-A05` | [05 — Comando slash `/handoff [objetivo]` sob demanda para sessão nova limpa](achados/05-comando-handoff-sessao-limpa.md) | `#48 pi-intercom` | `ADOTAR ideia (clean-room)` | `P2` | `0` | `P` | `extensions/ui/{handoff,index}.ts` |

## 2. Classe B — Exige Eval Pareado (`1` Achado)

| Ordem | ID | Achado | Origem Pi | Ação | Prioridade | Delta Tokens/turno | Tamanho | Eval obrigatório |
|---:|---|---|---|---|---|---:|:---:|---|
| 6 | `R2-B01` | [06 — Calibração `charsPerToken` e fallback/modo opt-in de compactação algorítmica (0-LLM)](achados/06-compactacao-calibracao-tokens-e-fallback-algoritmico.md) | `#02 @sting8k/pi-vcc` | `MELHORAR existente` | `P2` | `0` (sem nova tool no schema) | `M` | `packages/evals/evals/compaction-algorithmic-fallback.eval.ts` + `bench/run.py --tier pr` |
