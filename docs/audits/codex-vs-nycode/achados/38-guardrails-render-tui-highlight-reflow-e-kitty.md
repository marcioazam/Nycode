# Achado 38 — Guardrails de Renderização TUI, Highlight com Teto, Resize sem `CSI 3J` e Kitty/Dead Keys

- **Classificação**: **Classe B** (muda comportamento do loop de renderização TUI em `TuiMainScreen`, `BashExecutionComponent`, `syntax-highlight`, clipboard `tmux` e negociação de flags Kitty CSI-u — exige bateria completa de testes TUI interativa e verificação manual multi-terminal).
- **Prioridade no backlog**: #21 (Classe B — **P2**).

## 1. Como o Codex faz

1. **Tetos antes do syntax highlighting**: `codex-rs/tui/src/render/highlight.rs:652-697` verifica `MAX_HIGHLIGHT_BYTES = 512 KiB`, `MAX_HIGHLIGHT_LINES = 10_000` e `MAX_HIGHLIGHT_LINE_BYTES = 4 KiB` **antes** de chamar o tokenizador (além de `highlight_streaming.rs` manter estado incremental por linha e `diff_render.rs` colorir diffs por sintaxe respeitando esses mesmos limites).
2. **Ring limitado em exec live output, pré-truncamento e busca por frame**: `live_output.rs` comuta para janela fixa `50 head + 50 tail` acima de `1 MiB`; `tool_output.rs` corta cada linha antes do wrap (`MAX_PREVIEW_LINE_BYTES = 16 KiB`); `transcript_view/search.rs` fatia varredura de busca por frame (`8` entradas / `16 KiB`).
3. **Reflow debounced sem apagar scrollback (`CSI 3J`)**: `transcript_reflow.rs` aplica `TRANSCRIPT_REFLOW_DEBOUNCE = 75 ms` e `history_tail.rs` reescreve apenas a cauda visível acima da área inline sem limpar todo o histórico do terminal.
4. **Compatibilidade de teclado Kitty (`WSL+VS Code` / `iTerm2` / `Ghostty` / `tmux`) e `tmux` clipboard/resize**: `codex-rs/tui/src/tui/keyboard_modes.rs:213-296` suprime `REPORT_EVENT_TYPES` em iTerm2, Ghostty e `tmux` sem `csi-u` (evitando quebra de `Shift+Enter` e vazamento de key-release), desativa enhancement onde dead keys `pt-BR` quebram no WSL+VS Code, usa `tmux load-buffer -w` e monitora resize no `tmux`/retorno de `SIGCONT`.

## 2. Como o `nycode` faz

1. **Highlight síncrono sem teto de bytes por linha**: `theme.ts:937-956` e `syntax-highlight.ts:213-221` passam blocos arbitrários a `hljs.highlight()`, e `code-blocks/index.ts` ignora o cache quando `!text.endsWith("\n")` sem limite de bytes por linha — uma linha JS/JSON minificada de `200 KB` trava o event loop da TUI durante streaming/markdown/`read`/`write`, enquanto `components/diff.ts` ignora `filePath` apesar de `syntax-highlight.ts` já ter tokens `syntax*` prontos.
2. **`BashExecutionComponent` O(n^2) e `TuiMainScreen` limpando scrollback (`\x1b[3J`)**: `bash-execution.ts:124-128` mantém `this.outputLines` ilimitado e executa `outputLines.join("\n")` a cada chunk; `packages/tui/src/tui-main-screen.ts:342-356,456-460` dispara `fullRender(true)` com `\x1b[2J\x1b[H\x1b[3J` a cada tick de 16ms no redimensionamento ou alteração acima do viewport, apagando todo o scrollback do terminal!
3. **Flags Kitty fixas e `tmux`/clipboard parciais**: `packages/tui/src/terminal.ts:19-21` envia incondicionalmente flags `7` (incluindo `REPORT_EVENT_TYPES`) mesmo em Ghostty/iTerm2/tmux xterm e WSL+VS Code (quebrando acentos dead-key em teclados `pt-BR`); `clipboard.ts` falha silenciosamente em `tmux` sem passthrough; `tui/src/keybindings.ts:247-267` detecta conflitos ignorando contextos disjuntos (`editor` vs `altScreen`) e sem checar conflitos contra bindings default.

## 3. Diferença Concreta

Enquanto `@nycode/tui` já possui arquitetura excelente de renderização diferencial e suporte Apple Terminal, sessões longas com arquivos minificados, resize contínuo de janela ou uso dentro de `tmux`/WSL+VS Code encontram gargalos reais de CPU, perda de scrollback ou quebra de acentos.

## 4. Benefício e Custo

- **Benefício**: elimina travamentos da TUI em payloads minificados e comandos `!` barulhentos, preserva o scrollback nativo do terminal em main-screen, melhora legibilidade de diffs de `edit` usando tokens de tema já existentes, e corrige dead keys `pt-BR` / `Shift+Enter` no WSL+VS Code/tmux/Ghostty.
- **Custo em tokens**: `0` tokens no LLM.
- **Custo em latência**: redução significativa de CPU de frame na TUI.
- **Custo de manutenção**: médio (~220 linhas distribuídas em `@nycode/tui` e `modes/interactive/`).

## 5. Riscos e Licença

- **Riscos**: mudanças em CSI-u flags e rendering de `TuiMainScreen` exigem verificação em emuladores reais (`tmux` + `.nycode/skills/interactive-testing.md`) para não regredir atalhos ou artefatos de tela em Termux/Windows.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); TS puro em `@nycode/tui` (testado com Node 24/26 via `node --test`).

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/modes/interactive/theme/theme.ts`, `utils/syntax-highlight.ts`, `extensions/code-blocks/index.ts` e `components/diff.ts`: impor pré-checagem `512 KiB` / `10_000` linhas / `4 KiB` por linha antes de `hljs.highlight`; habilitar syntax highlight em `renderDiff` dentro desses limites.
  - `packages/coding-agent/src/modes/interactive/components/bash-execution.ts` e `visual-truncate.ts`: manter buffer limitado + corte de preview por colunas antes de `wrapTextWithAnsi`.
  - `packages/tui/src/tui-main-screen.ts`, `alt-screen-search.ts`, `keybindings.ts` e `terminal.ts`: debounce de reflow (75ms) preservando scrollback em atualizações parciais; busca com teto de query/fatiamento; validação contextual de conflitos em `keybindings.ts`; ajuste condicional de `DESIRED_KITTY_KEYBOARD_PROTOCOL_FLAGS` para Ghostty/iTerm2/tmux/WSL+VS Code e re-checagem pós-`SIGCONT`.
- **Testes unitários e de integração**:
  - `node --test packages/tui/test/*.test.ts` com snapshots de terminal para resize sem `CSI 3J`, conflito contextual em keybindings, handshake Kitty por terminal e highlight com linha de 100 KB dando bypass instantâneo.
  - Verificação interativa em `tmux` seguindo o fluxo em `.nycode/skills/interactive-testing.md`.
- **Plano de Eval (Classe B — UX/performance TUI)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` em tempo de frame (`packages/tui` microbenchmark) e suíte `node --test` (sem custo de LLM).
  - **Critério de aprovação**: zero regressão nos testes existentes de `packages/tui` + passagem no teste tmux interativo + queda >90% no tempo de render com linha minificada de 100 KB.
- **Critério de aceite**: `npm run check` + `packages/tui` tests + validação `tmux` aprovados.
- **Rollback**: flags independentes em `terminal.ts` (Kitty flags) e `tui-main-screen.ts` (`reflowDebounceMs = 0`).
