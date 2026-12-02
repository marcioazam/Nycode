# 09e: packages/tui, lane T5 (teclado, terminal, addon nativo), fase 2

Lane T5 do épico de revisão. Prefixo de achados: U09E. Mapas de movimento: `layout-maps/T5-<lote>.tsv`.
Brief: `~/.local/state/nycode-epic/briefs/tui-phase2.md` (COMMON + LANE T5). Escopo: `packages/tui/src/keyboard/**`,
`test/keyboard/**`, `src/terminal/**`, `test/terminal/**`, `src/native-modifiers.ts`, `src/native-module-path.ts`,
`src/native-platform.ts`, `test/native-clipboard-linux.test.ts`, `test/native-module-path.test.ts`,
`test/native-platform.test.ts`, `test/fixtures/**`, `native/**`.

## Estado

Em andamento (início 2026-12-01). Nada alterado ainda.

## Inventário (antes)

| Arquivo | Linhas | Lido | Achados |
|---|---|---|---|
| native/clipboard.h | 208 | não | |
| native/napi.h | 91 | não | |
| native/darwin/README.md | 22 | não | |
| native/darwin/build.sh | 69 | não | |
| native/darwin/src/darwin-platform.m | 132 | não | |
| native/darwin/prebuilds/*/darwin-platform.node | 10 + 10 (ponteiros git LFS ou binário, ver nota) | não | |
| native/linux/README.md | 23 | não | |
| native/linux/build.sh | 65 | não | |
| native/linux/src/clipboard-worker.h | 70 | não | |
| native/linux/src/linux-platform-x11.c | 274 | não | |
| native/linux/prebuilds/*/linux-platform-x11.node | 30 + 12 | não | |
| native/win32/README.md | 31 | não | |
| native/win32/build.mjs | 232 | não | |
| native/win32/src/win32-platform.c | 241 | não | |
| native/win32/prebuilds/*/win32-platform.node | 12 + 25 | não | |
| src/keyboard/keybindings.ts | 339 | não | |
| src/keyboard/keys.ts | 1539 | não | |
| src/native-modifiers.ts | 13 | não | |
| src/native-module-path.ts | 31 | não | |
| src/native-platform.ts | 65 | não | |
| src/terminal/program-status.ts | 54 | não | |
| src/terminal/stdin-buffer.ts | 550 | não | |
| src/terminal/terminal.ts | 651 | não | |
| test/fixtures/clipboard-reader.cjs | 31 | não | |
| test/fixtures/clipboard-worker-test.c | 64 | não | |
| test/fixtures/clipboard-worker-test.cjs | 66 | não | |
| test/fixtures/clipboard-x11-test.c | 177 | não | |
| test/fixtures/exit-without-stop.ts | 7 | não | |
| test/keyboard/keybindings.test.ts | 81 | não | |
| test/keyboard/keys.test.ts | 716 | não | |
| test/native-clipboard-linux.test.ts | 247 | não | |
| test/native-module-path.test.ts | 45 | não | |
| test/native-platform.test.ts | 100 | não | |
| test/terminal/exit-restore.test.ts | 41 | não | |
| test/terminal/program-status.test.ts | 51 | não | |
| test/terminal/regression-sigwinch-kill-eacces.test.ts | 62 | não | |
| test/terminal/stdin-buffer.test.ts | 877 | não | |
| test/terminal/terminal-hygiene.test.ts | 66 | não | |
| test/terminal/terminal.test.ts | 465 | não | |

Acima de 800: `src/keyboard/keys.ts` (1539), `test/terminal/stdin-buffer.test.ts` (877).

## Achados

(nenhum ainda)

## Diário

- 2026-12-01 #1: contratos e brief lidos; inventário por `wc -l`. `fast-check` resolve do pacote (property test
  permitido). Próximo: baseline dos testes da área, leitura integral dos arquivos.
