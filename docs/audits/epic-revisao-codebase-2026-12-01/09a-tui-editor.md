# 09a: revisão de `packages/tui` editor (lane T1, fase 2)

Prefixo dos achados: U09A. Caminhos próprios: `packages/tui/src/editor/**`, `packages/tui/test/editor/**`.
Base: HEAD `ab68d66dd`, `git status` limpo nos caminhos próprios.

## Inventário (antes)

| Arquivo | Linhas | Lido | Achados |
|---|---|---|---|
| `src/editor/editor-component.ts` | 74 | não | |
| `src/editor/editor.ts` | 2638 | não | |
| `test/editor/editor-actions.test.ts` | 286 | não | |
| `test/editor/editor-history-keybindings.test.ts` | 43 | não | |
| `test/editor/editor-paste-wrap-regressions.test.ts` | 221 | não | |
| `test/editor/editor.test.ts` | 4516 | não | |

## Diário

- 2026-12-01: relatório criado; inventário feito. Próximo: baseline dos testes de `test/editor/`.
- 2026-12-01: baseline `test/editor/**`: 224 testes, 224 passam, 0 falham. Strict tsc antes: 8 erros (todos em `src/editor/editor.ts`). Estrutura antes: 2 achados (`editor.ts` 2638, `editor.test.ts` 4516). Lidos por inteiro: `editor.ts`, `editor-component.ts`, `editor-actions.test.ts`, `editor-history-keybindings.test.ts`, `editor-paste-wrap-regressions.test.ts`. Próximo: ler `editor.test.ts` 421-4516.
- 2026-12-01: achados herdados verificados (S06G2R0-001/003/004, s06-002 corrigidos de fato). `editor.test.ts` dividido em 10 arquivos por domínio + `support/editor-test-support.ts`: 198/198 nomes de `it(` idênticos, 562/562 `assert.`; área `test/editor/**`: 224 testes, 224 passam. Biome limpo. Próximo: mover `editor-paste-wrap-regressions.test.ts` para `text/` (mapa T1-1) e escrever testes vermelhos.
- 2026-12-01: `editor-paste-wrap-regressions.test.ts` movido para `test/editor/text/` (mapa `layout-maps/T1-1.tsv`, aplicado; imports reescritos pela ferramenta). Testes vermelhos escritos para U09A-001, U09A-002, U09A-003 (salto e clique) e U09A-008; os 7 falham pelo motivo esperado. Próximo: correções.
- 2026-12-01: correções mínimas em `editor.ts` (filtro de controle em `handleInput`, `jumpToChar` por início de segmento, clique segmentando a linha lógica, `undo` zera `snappedFromCursorCol`): os 3 arquivos ficam verdes (17/17, 20/20, 26/26). Próximo: dividir `editor.ts` em camadas.
