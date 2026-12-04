# Relatorio de revisao — Lane EXT27 (`packages/coding-agent/{src,test}/extensions/{accounts,apply-patch,claude-rules,code-blocks,cross-session,plan-gate,process-tree,sheet-dialogs,status-line,tool-search,workflows}`)

- **Unidade / celula**: U02-EXT27
- **Branch / base**: `epic/codebase-review-2026-12-01` (HEAD `10721e2f5`, merge de `origin/main` `ab160f5f3` ja commitado)
- **Regra do dono**: escrita de codigo e testes apenas; nenhuma execucao de `vitest`, `tsc`, `build`, cobertura ou `structure.py` durante a lane. Permitido `biome check --write` para formatacao/lint.

## Inventario

| Arquivo | Linhas | Lido | Achados |
| --- | ---: | --- | --- |
| `src/extensions/accounts/alias.ts` | 236 | nao | — |
| `src/extensions/accounts/commands.ts` | 327 | nao | — |
| `src/extensions/accounts/config.ts` | 142 | nao | — |
| `src/extensions/accounts/index.ts` | 9 | nao | — |
| `src/extensions/accounts/pool.ts` | 297 | nao | — |
| `src/extensions/accounts/state.ts` | 147 | nao | — |
| `src/extensions/apply-patch/apply.ts` | 135 | nao | — |
| `src/extensions/apply-patch/hunks.ts` | 118 | nao | — |
| `src/extensions/apply-patch/index.ts` | 57 | nao | — |
| `src/extensions/apply-patch/tool.ts` | 100 | nao | — |
| `src/extensions/claude-rules/index.ts` | 599 | nao | — |
| `src/extensions/claude-rules/omit-claude-md.ts` | 53 | nao | — |
| `src/extensions/code-blocks/blocks.ts` | 246 | nao | — |
| `src/extensions/code-blocks/index.ts` | 329 | nao | — |
| `src/extensions/code-blocks/languages.ts` | 9 | nao | — |
| `src/extensions/code-blocks/syntax.ts` | 294 | nao | — |
| `src/extensions/cross-session/index.ts` | 260 | nao | — |
| `src/extensions/cross-session/protocol.ts` | 129 | nao | — |
| `src/extensions/cross-session/server.ts` | 441 | nao | — |
| `src/extensions/cross-session/socket-dir.ts` | 123 | nao | — |
| `src/extensions/plan-gate/index.ts` | 375 | nao | — |
| `src/extensions/process-tree/index.ts` | 65 | nao | — |
| `src/extensions/process-tree/tree.ts` | 65 | nao | — |
| `src/extensions/sheet-dialogs/confirm.ts` | 269 | nao | — |
| `src/extensions/sheet-dialogs/index.ts` | 15 | nao | — |
| `src/extensions/sheet-dialogs/info.ts` | 180 | nao | — |
| `src/extensions/sheet-dialogs/overview-panel.ts` | 107 | nao | — |
| `src/extensions/sheet-dialogs/sheet.ts` | 183 | nao | — |
| `src/extensions/status-line/config.ts` | 57 | nao | — |
| `src/extensions/status-line/index.ts` | 688 | nao | — |
| `src/extensions/status-line/rate-limits.ts` | 82 | nao | — |
| `src/extensions/status-line/rows.ts` | 69 | nao | — |
| `src/extensions/tool-search/index.ts` | 18 | nao | — |
| `src/extensions/tool-search/tool.ts` | 479 | nao | — |
| `src/extensions/workflows/index.ts` | 225 | nao | — |
| `src/extensions/workflows/journal.ts` | 206 | nao | — |
| `src/extensions/workflows/runner.ts` | 531 | nao | — |
| `src/extensions/workflows/stagger.ts` | 131 | nao | — |
| `test/extensions/apply-patch/apply-patch.test.ts` | 234 | nao | — |
| `test/extensions/apply-patch/hooks.test.ts` | 113 | nao | — |
| `test/extensions/apply-patch/tool-swap.test.ts` | 129 | nao | — |
| `test/extensions/claude-rules/context-files.test.ts` | 149 | nao | — |
| `test/extensions/claude-rules/rearm-after-compaction.test.ts` | 115 | nao | — |
| `test/extensions/claude-rules/resources-env.test.ts` | 54 | nao | — |
| `test/extensions/claude-rules/rules-notice.test.ts` | 57 | nao | — |
| `test/extensions/code-blocks/blocks.test.ts` | 207 | nao | — |
| `test/extensions/code-blocks/index.test.ts` | 127 | nao | — |
| `test/extensions/code-blocks/mermaid.test.ts` | 114 | nao | — |
| `test/extensions/code-blocks/syntax.test.ts` | 251 | nao | — |
| `test/extensions/cross-session/security-and-uds.test.ts` | 229 | nao | — |
| `test/extensions/plan-gate/bash-mutation.test.ts` | 100 | nao | — |
| `test/extensions/plan-gate/index.test.ts` | 406 | nao | — |
| `test/extensions/process-tree/tree.test.ts` | 91 | nao | — |
| `test/extensions/sheet-dialogs/confirm.test.ts` | 119 | nao | — |
| `test/extensions/sheet-dialogs/info.test.ts` | 181 | nao | — |
| `test/extensions/sheet-dialogs/overview-panel.test.ts` | 96 | nao | — |
| `test/extensions/sheet-dialogs/sheet.test.ts` | 125 | nao | — |
| `test/extensions/status-line/default-config.test.ts` | 42 | nao | — |
| `test/extensions/status-line/fallback.test.ts` | 139 | nao | — |
| `test/extensions/status-line/provider.test.ts` | 319 | nao | — |
| `test/extensions/status-line/statusline-multiline.test.ts` | 129 | nao | — |
| `test/extensions/tool-search/tool-search.test.ts` | 413 | nao | — |
| `test/extensions/workflows/workflow-runner.test.ts` | 246 | nao | — |

## Achados

| ID | Severidade | Arquivo:linha | Evidencia | Correcao | Status |
| --- | --- | --- | --- | --- | --- |

## TDD

(A preencher por achado corrigido.)

## Estrutura

- **Antes**: 0 arquivos > 800 linhas; 0 diretorios > 7 arquivos diretos; 0 nomes catch-all (`utils`/`helpers`/`misc`).
- **Depois**: (a confirmar ao final.)

## Mapa de renomeacoes

Nenhuma renomeacao ou movimentacao de arquivos ate o momento.

## Tipagem estrita (ADR-0037)

- **Contagem de erros `tsc`**: nao medida (OWNER RULE — proibido rodar `tsc`).
- **Decisoes por arquivo**: (a preencher durante a revisao.)

## Testes

- **Execucao**: nao executada (OWNER RULE — proibido rodar `vitest`).
- **Novos arquivos / testes**: (a preencher.)

## Achados herdados

(A revalidar contra `docs/audits/plano-remediacao-2026-11-27.md`.)

## Ripples fora do escopo

Nenhum ate o momento.

## Candidatos a teste de propriedade

`fast-check` 4.11.0 disponivel em `packages/coding-agent/package.json`. Candidatos a avaliar durante a leitura.

## O que nao foi feito e por que

- Execucao de `vitest`, `tsc --noEmit`, build, cobertura e `structure.py` omitida por determinacao da regra do dono (2026-12-02).

## Diario

- 2026-12-04: Lidos brief, contrato de lane, ADRs 0034..0039, relatorio modelo `01b-coding-agent-core-rest-a.md`, `plano-remediacao-2026-11-27.md`. Inventario gerado (63 arquivos, 11.981 linhas). Proximo: leitura integral por grupo de extensoes.
- 2026-12-04: Leitura integral concluida dos grupos 1-5 (`accounts`, `apply-patch`, `claude-rules`, `code-blocks`, `cross-session`: 27 arquivos). Proximo: leitura integral dos grupos 6-11 (`plan-gate`, `process-tree`, `sheet-dialogs`, `status-line`, `tool-search`, `workflows`).
