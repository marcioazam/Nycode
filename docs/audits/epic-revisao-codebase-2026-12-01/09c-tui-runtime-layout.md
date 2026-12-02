# 09c: revisão de `packages/tui` runtime do TUI e layout (lane T3, fase 2)

Prefixo dos achados: U09C. Caminhos próprios: `packages/tui/src/tui/**`, `packages/tui/test/tui/**` (inclui
`overlay/`), `packages/tui/src/layout/**`, `packages/tui/test/layout/**`.
Base: HEAD `ab68d66dd`, `git status` limpo nos caminhos próprios.

## Inventário (antes)

| Arquivo | Linhas | Lido | Achados |
|---|---|---|---|
| `src/layout/h-stack.ts` | 44 | não | |
| `src/layout/layout-node.ts` | 51 | não | |
| `src/layout/layout.ts` | 486 | não | |
| `src/layout/scroll-view.ts` | 224 | não | |
| `src/layout/scrollbar-image.ts` | 40 | não | |
| `src/layout/stack.ts` | 154 | não | |
| `src/layout/v-stack.ts` | 33 | não | |
| `src/tui/tui-main-screen.ts` | 676 | não | |
| `src/tui/tui.ts` | 1720 | não | |
| `test/layout/layout.test.ts` | 389 | não | |
| `test/layout/scrollbar-image.test.ts` | 42 | não | |
| `test/tui/child-lines.test.ts` | 51 | não | |
| `test/tui/container.test.ts` | 91 | não | |
| `test/tui/overlay/overlay-non-capturing.test.ts` | 1289 | não | |
| `test/tui/overlay/overlay-options.test.ts` | 584 | não | |
| `test/tui/overlay/overlay-short-content.test.ts` | 62 | não | |
| `test/tui/overlay/overlay-terminal-image.test.ts` | 250 | não | |
| `test/tui/overlay/regression-overlay-cjk-boundary.test.ts` | 46 | não | |
| `test/tui/overlay/tui-overlay-style-leak.test.ts` | 81 | não | |
| `test/tui/suspend-signal.test.ts` | 108 | não | |
| `test/tui/tui-cell-size-input.test.ts` | 82 | não | |
| `test/tui/tui-render.test.ts` | 1196 | não | |
| `test/tui/tui-shrink.test.ts` | 45 | não | |

## Diário

- 2026-12-01: relatório criado; inventário feito. Próximo: baseline dos testes de `test/tui/**` e `test/layout/**`.
