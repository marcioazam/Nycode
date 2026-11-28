# Achado 27 — Higiene de Terminal e Segurança TUI (Pastes `!`, Cooldown/Drain, Segredos `*`, OSC 8/0, WSL e `tmux`)

- **Classificação**: **Classe A** (`0` tokens extras, zero impacto em prompts, esquemas, ferramentas ou loop do modelo; corrige bugs reais de execução acidental local, vazamento visual de segredos, injeção de escape ANSI e bugs de clipboard/notificação/paste).
- **Prioridade no backlog**: #10 (Classe A).

## 1. Como o Codex faz

1. **Bloqueio de `!`/slash revelados por expansão de paste**: `codex-rs/tui/src/bottom_pane/chat_composer.rs:3389-3452` checa `!visible_shell_command` antes de expandir `pending_pastes` e transforma submissões começando com `!` oculto em `QueuedInputAction::Literal`.
2. **Janela ociosa e dreno de typeahead antes de diálogos críticos**: `codex-rs/tui/src/bottom_pane/mod.rs:810-874` impõe `APPROVAL_PROMPT_TYPING_IDLE_DELAY = 1s` quando há atividade recente no composer, e `codex-rs/tui/src/tui/input_boundary.rs:28-64` executa `discard_pending_terminal_input()` na entrada de telas críticas.
3. **Máscara visual de segredos**: `codex-rs/tui/src/onboarding/provider_setup.rs:66-98` renderiza `FieldDisplay::FocusedSecret` / `UnfocusedSecret` com `•` em vez de texto claro.
4. **Sanitização estrita de hyperlinks OSC 8 e títulos OSC 0**: `codex-rs/tui/src/terminal_hyperlinks.rs:814-848` limita destino a `<= 8 KiB`, remove controles C0/C1 e restringe `web_destination` a `http`/`https`; `codex-rs/tui/src/terminal_title.rs:129-208` remove controles bidi ("Trojan Source") e zero-width, trunca em `240` chars e adapta para GNU Screen.
5. **Reconciliação de pastas, WSL e tmux DCS**: `attachment_state.rs:148-223` mantém `pending_pastes` sincronizado com edições/rascunhos; `clipboard_paste/text.rs` suporta WSL via stdin sem arquivo temporário; `codex-rs/tui/src/notifications/osc.rs:1-210` envolve sequências OSC em DCS `\x1bPtmux;...\x1b\\`.

## 2. Como o `nycode` faz

1. **Execução oculta de `!bash` / `/cmd` dentro de `[paste #N]`**: em `packages/coding-agent/src/modes/interactive/mode/input.ts:409-415,633-648`, `onChange` calcula `this.isBashMode` antes da expansão (mostrando borda normal para `[paste #1 ...]`), mas `setupEditorSubmitHandler` testa `if (text.startsWith("!"))` e `if (text.startsWith("/..."))` *depois* de `Editor.submitValue` expandir marcadores — colar um log multi-linha começando com `!rm ...` executa shell local ao pressionar Enter!
2. **Sem cooldown de digitação nem `drainInput()` em diálogos de permissão/confiança**: `ExtensionSelectorComponent` (`packages/coding-agent/src/modes/interactive/components/extension-selector.ts:21`) coloca `"Yes"` em `selectedIndex = 0` e `showStartupSelector` (`packages/coding-agent/src/cli/startup-ui.ts:145-175`) não drena typeahead via `ProcessTerminal.drainInput` (que já existe no `terminal.ts` mas só roda no shutdown!).
3. **`AuthPrompt.type === "secret"` exibido em texto claro**: `showAuthPrompt` (`packages/coding-agent/src/modes/interactive/mode-actions/auth.ts:536-549`) ignora `"secret"` e abre `dialog.showPrompt(...)` com `Input` aberto em texto claro, exibindo a API key inteira antes e após o Enter.
4. **Injeção de escape em OSC 8 e bidi em OSC 0**: `hyperlink()` (`packages/tui/src/terminal-image.ts:805-807`) interpola `url` bruto sem validar esquema nem remover `\x1b`/`\x07`/`\n`; `Markdown` (`markdown.ts:837-843`) repassa `token.href` direto do LLM para `hyperlink()`. `setTitle` (`packages/tui/src/terminal.ts:600-604`) usa só `replaceControlCharacters` sem filtrar controles bidi, zero-width ou teto de 240 chars.
5. **Bugs funcionais de paste/WSL/tmux**: `deleteToStartOfLine`, `deleteToEndOfLine`, `deleteWordBackwards`, `deleteWordForward` e `handleForwardDelete` (`packages/tui/src/components/editor.ts:1728-1909`) apagam `[paste #N]` sem limpar/renumerar `this.pastes` (ao contrário de `handleBackspace`), e `Ctrl+S` (`extensions/ui/editor.ts:412-417`) guarda marcadores não expandidos antes de `setText("")` destruir `this.pastes`; `readClipboardText()` (`utils/clipboard.ts:59-78`) não tem fallback `isWSL()`; `notificar.ts:64-109` envia OSC 777 direto sem DCS `\x1bPtmux;` quando `env.TMUX` está ativo.

## 3. Diferença Concreta

Todos esses pontos corrigem bugs determinísticos de segurança visual/shell e ergonomia local na camada TUI/terminal do `nycode` reutilizando infraestrutura já existente (`drainInput`, `isWSL`, `notificar`, `Editor`).

## 4. Benefício e Custo

- **Benefício**: evita execução acidental de bash/`/` em colagens, confirmações acidentais de `"Allow Bash?"` por Enter em voo, exposição de chaves de API no terminal, escape injection via links Markdown de respostas LLM, perda de pastas em edição/`Ctrl+S`, falha de `Ctrl+V` no WSL2 e silenciamento de notificações no `tmux`.
- **Custo em tokens**: `0` tokens.
- **Custo em latência**: `0 ms` (cooldown apenas quando um prompt modal de permissão abre durante digitação ativa).
- **Custo de manutenção**: baixo (mudanças localizadas em helpers TUI/interativos).

## 5. Riscos e Licença

- **Riscos**: `hyperlink()` deve continuar permitindo caminhos locais legítimos usados por `marcas.ts`/`imageFallback` além de `http`/`https`, bloqueando apenas caracteres de controle, tamanho > `8 KiB` e esquemas perigosos (`javascript:`, etc.).
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); implementação limpa sobre `@nycode/tui` e `packages/coding-agent`.

## 6. Proposta Técnica e Critérios

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/modes/interactive/mode/input.ts` e `packages/tui/src/components/editor.ts`: verificar `!`/`/` antes de expandir marcadores de paste (ou exigir `this.isBashMode`); reconciliar/limpar `this.pastes` em todas as deleções e expandir antes de `Ctrl+S` stash.
  - `packages/coding-agent/src/modes/interactive/mode/extension-dialogs.ts` e `cli/startup-ui.ts`: chamar `drainInput()` e pequeno cooldown antes de focar diálogos de confirmação/confiança.
  - `packages/tui/src/components/input.ts`, `mode-actions/auth.ts` e `components/login-dialog.ts`: suportar `mask?: string` em `Input` para `AuthPrompt.type === "secret"`.
  - `packages/tui/src/terminal-image.ts` e `packages/tui/src/terminal.ts`: sanitizar controles/esquema/`<=8 KiB` em `hyperlink()` e filtrar bidi/zero-width + truncamento 240 chars + wrapper Screen em `setTitle()`.
  - `packages/coding-agent/src/utils/clipboard.ts` e `extensions/notify/notificar.ts`: fallback `isWSL()` em `readClipboardText()` (via PowerShell/stdin) e encapsulamento DCS tmux em `notificar.ts`.
- **Testes unitários**:
  - Paste colapsado iniciando com `!echo pwned` submetido como mensagem literal ao modelo e não como shell local.
  - Escapes `\x1b`/`\x07` e `javascript:` rejeitados em `hyperlink()`, bidi removido em `setTitle()`, máscara `*` no `AuthPrompt.secret` e paste `deleteWordBackwards`/`Ctrl+S` preservando conteúdo.
- **Plano de eval**: não aplicável (Classe A).
- **Critério de aceite**: `npm run check` + `node --test` de `packages/tui` + novos testes em `packages/coding-agent` passando.
- **Rollback**: reverter ajustes pontuais por arquivo TUI/interativo.
