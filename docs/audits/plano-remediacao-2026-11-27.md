# Plano de remediação — auditoria pente-fino (2026-11-27)

Documento de trabalho derivado da auditoria pente-fino de 2026-11-26 (o relatório completo, com a evidência de cada finding por ID, fica fora do repositório público até a remediação ser concluída). Aqui está a organização acionável: o que já foi corrigido, o que falta, agrupado em batches temáticos prontos para lanes, com fix mínimo e teste de regressão por item.

**Estado da árvore**: batch 1 implementado e verificado na working tree, NÃO commitado (21 ficheiros modificados + 8 testes novos). Verificação na árvore exata: `npm run check` exit 0, `apps/p2` check exit 0, `test.sh` 3821 passados/1 flake ambiental confirmado (chord workers SIGTERM, 4/4 isolado), p3 4/4, todos os focused verdes. Cobertura de diff não mensurável sem commit — declarado unverified.

**Corpus**: 425 findings únicos (1 critical, 66 high, 150 medium, 208 low). Resolvidos no batch 1: 13 corrigidos + 1 falsificado = 14. **Restantes: 411** (63 high, 143 medium, 205 low — a contagem de alta inclui os itens de test-quality).

## Batch 1 — landed

| ID | O que era | Fix |
|----|-----------|-----|
| S05B0-001 (CRITICAL) | socket abstracto do terminal host p2 aceitava qualquer utilizador local → privesc | token partilhado criado só pelo host; primeiro frame auth ou socket destruído; nada enviado pré-auth |
| S03G3R0-F3 (high) | erro OAuth openai-codex embediava access/refresh tokens em plaintext | erro lista só os campos em falta |
| S07R0-001 (high) | bundle web quebrado desde o rebrand (`nycode.css` inexistente em design-tokens 0.1.0) | restaurado `pi.css` com comentário; alternativa é redesign (decisão de produto) |
| S06G2R0-002 (high) | uma rejeição de autocomplete envenenava o feature permanentemente | exceção contida por requisição; cadeia sobrevive |
| S02G2R1-S2-F | maxTurns só mandava SIGTERM; fumarento ficava como órfão | `terminateGroup()` partilhado: SIGKILL após 5 s |
| S02R0-S01-F | stdout/stderr de subagent sem teto → OOM | caps: 1 MiB/linha stdout, 256 KiB stderr (início preservado — `shouldRespawn`); sibling fleet/background com o mesmo cap |
| S02G3R2-S2-F | dedupe de forked-skill não-atómico (ordem de expansão decidia) | reserva invocation-ordered antes do await |
| S08F-001 | reload de worker p3 wedged resolvia nunca | timeout 60 s → falha + kill do grupo |
| S07R0-S001-F | ajustar velocidade de voz com engine indisponível perdia a escolha | `written()` preserva a escolha crua |
| s06-suspect-2-F | session switches sobrepostos corriam concorrentes | serialização por chaining promise (generation token provado redundante) |
| S06F-BRICK | recovery de MissingSessionCwdError brickava o TUI | exceções passam pelo fatal handler |
| S02F-MANAGED-SKILLS | `skillOverrides` ignorava managed-settings.json | precedência máxima do managed (contrato documentado Claude) |
| S02F-PALETA | paleta lia ui-state do path errado quando NYCODE_AGENT_DIR definido | `getAgentDir()` |
| S01F-001 | **FALSIFICADO** — compaction é append-only, entries nunca são perdidas fisicamente | sem fix; questão semântica multi-writer documentada |

## Adiados com razão documentada

| Item | Razão |
|------|-------|
| S01F-004 (rpc editor timeout) | requer mudança de contrato público de extensões |
| S05F-002 (reporters dead write) | campo parece feature intencional incompleta — decisão do dono |
| S05F-003 (captureProcessLogs nested close) | redesign moderado para low |
| terminal-host wire schema + timing-safe compare | desnecessário pós-auth (fronteira mesmo-utilizador confiável) |
| chord latents S04F-DIFFBASE, S04F-GIVENQUERY-BATCH | registados no Carry-over de `packages/chord/docs/slices.md` — processo de slices do chord é dono |
| ~~Follow-up: `handleImportCommand` (mode-actions/commands.ts ~L210)~~ [FIXED `542be5641`] | implementado no Batch H (mesmo padrão de S06F-BRICK) |
| `terminals/main.ts` 850 linhas | violação de 800 pré-existente no HEAD; split fora de escopo |
| viés de frescura no ledgers.md do p2 (snapshot) | o live já reverteu para lista completa — decisão do dono |

## Batch A — Sanitização de terminal — injeção de sequências de controle (32 findings)

Texto controlado pelo modelo/atacante (nomes, paths, output, todos, respostas) é interpolado em renders TUI sem sanitização: OSC 52 (clipboard injection), OSC 0/2 (título), CSI clear/cursor, DCS. Helper central pronto: `sanitizarExibicao` (packages/coding-agent/src/extensions/ui/a11y.ts) — preserva SGR próprio, tira OSC/DCS/C0/C1. Risco real: pastejacking + terminal takeover em repositório hostil.

### ~~S01R0-018~~ [FIXED `971531dd0`] — find renderCall interpolates model-controlled pattern and path text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/core/tools/renderers/find.ts:17`
- **Modo de falha**: formatFindCall inserts pattern and shortened path verbatim at lines 24-30; the only null handling is for non-strings, not control characters. The result path is different: getTextOutput in render-utils strips ANSI and sanitizeBinaryOutput removes control characters before display, showing that untrusted output is meant to be sanitized. Text.render lines 66-88 only replaces tabs and then calls w...
- **Fix mínimo**: Before composing display text, replace/remove ANSI and control characters in every model-controlled argument string (or centralize that invariant for all renderers/fallbacks in the tool rendering layer), while preserving legitimate Unicode text.
- **Teste de regressão**: Render a find call with pattern='\x1b[2J\x1b[Hx' and path containing '\x1b]0;pwn\x07' through findRenderers.renderCall and inspect the component text before the theme adds its own styling; assert those argument bytes no longer contain ESC (0x1b), C1 CSI/OSC introducers or other control characters, while printable text is still visible.

### ~~S02G2R3-001~~ [FIXED `971531dd0`] — Viewer da frota emite texto de transcript sem sanitização, permitindo injeção de sequências de terminal

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/subagent/fleet-ui/viewer.ts:56`
- **Modo de falha**: Probe read-only em Node na worktree: importar viewer.ts e chamar formatItem({kind:'tool_result',text:'safe\x1b[2J'}) imprimiu ["  ⎿ safe\u001b[2J"]. tracker.ts:260/292/307 copiam textOf(...) direto; types.ts:96 declara 'Plain text, no ANSI', mas nada enforce; tui.ts:1542-1600 renderiza componentes e utils.ts:528-550 só normaliza Thai/tabs, preservando ansi.code
- **Fix mínimo**: Sanitizar o texto do transcript na gravação (ou centralmente em formatItem) removendo/substituindo ESC, BEL, C0 exceto LF necessário ao layout, DEL e C1, preservando quebras de linha; aplicar o mesmo tratamento a mensagens de team antes de exibi-las
- **Teste de regressão**: Criar eventos tool_execution_end/message_end com 'safe\x1b[2J' e OSC 52, gravar via tracker e renderizar ViewerComponent; assertar que nenhuma linha renderizada contém ESC/BEL/C1 e que o texto legível permanece

### ~~S02R0-002~~ [FIXED `971531dd0`] — painel de diagnóstico renderiza atributos de span com ESC/control chars sem sanitização na visão de detalhe

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/diagnostico/painel.ts:1`
- **Modo de falha**: Verificado: redigir (registro.ts) só mascara segredos, não controles; normalizeTerminalOutput no tui trata apenas tabs/Thai-Lao e applyLineResets passa a linha adiante
- **Fix mínimo**: Aplicar a mesma remoção de controles (replaceControlCharacters/limpo) em todos os valores renderizados no detalhe
- **Teste de regressão**: Span com atributo contendo \x1b[2J ou OSC 52: abrir detalhe e assertar saída sem ESC crus

### ~~S02R0-003~~ [FIXED `971531dd0`] — todo extension renderiza texto do modelo sem sanitização no modal /todos e em renderCall/renderResult

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/todo/index.ts:1`
- **Modo de falha**: Comparação direta com o padrão do próprio repo para a mesma classe de dado; nenhuma sanitização no caminho do modal/renderers
- **Fix mínimo**: Aplicar replaceControlCharacters em text/reason na entrada (write) ou em todos os pontos de render
- **Teste de regressão**: Todo com \x1b]52;… ou ESC[2J: modal e renderers não devem emitir bytes de controle

### ~~S02R0-009~~ [FIXED `971531dd0`] — question-nav batch tabs e review screen renderizam header/labels do modelo sem sanitização

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/_shared/ui/question-nav.ts:226`
- **Modo de falha**: theme.fg é passagem crua (theme.ts:298-302). Nenhuma sanitização em question-nav.ts (rg sanitize/strip = 0 hits). QuestionParams não valida contra control chars (types.ts). Nenhuma camada inferior do TUI estabelece invariante plain-text (falsificação documentada em S01R0-018, S02R2-6, S02R5-1).
- **Fix mínimo**: Aplicar sanitizarExibicao (ou equivalente strip de control chars) a t.label em tabsLine, a r.header/r.text/r.note em reviewLines e ao label() de runBatch.
- **Teste de regressão**: Renderizar reviewLines/tabsLine com header e label contendo '\x1b[2J' e OSC 52; assert que a saída não contém byte 0x1b além dos códigos de tema conhecidos.

### ~~S02R0-011~~ [FIXED `971531dd0`] — questionnaire example renderiza prompt/labels/respostas do modelo sem sanitização (overlay, renderCall, renderResult)

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/questionnaire.ts:296`
- **Modo de falha**: theme.fg passthrough; renderResult concatena a.label fora de theme.fg; nenhum sanitize no arquivo.
- **Fix mínimo**: Sanitizar todo texto vindo de args/details antes de renderizar (strip de control chars), no overlay e nos dois renderers.
- **Teste de regressão**: renderCall/renderResult com label contendo '\x1b]52;c;QQ==\x07' não deve emitir byte 0x1b além dos códigos do tema.

### ~~S02R0-016~~ [FIXED `971531dd0`] — /diff renders working-tree diff content with terminal control sequences intact

- **Severidade/confiança**: high/medium · **Ficheiro**: `packages/coding-agent/src/extensions/ui/diff.ts:186`
- **Modo de falha**: diff.ts lines 88-96 (raw stdout), 44-57 (raw file content embedded), 186-191 (only tabs replaced); absence of any sanitize/stripControl in the file (grep empty); tui-filter.ts exists only under apps/p2/src/hosts/, not in the interactive pipeline.
- **Fix mínimo**: Strip or escape control characters (keep printable + whitespace) from each diff line before coloring/rendering, as sibling sanitized components do.
- **Teste de regressão**: Render a diff containing ESC[2J and OSC 52 payloads through DiffView; assert the emitted rows contain no C0/C1 control bytes other than the component's own styling.

### ~~S02R0-019~~ [FIXED `971531dd0`] — Subagent transcript rendering interpolates model-controlled task, error and output text with terminal control sequences intact

- **Severidade/confiança**: high/medium · **Ficheiro**: `packages/coding-agent/src/extensions/subagent/render/render-result.ts:146`
- **Modo de falha**: render-result.ts lines 143, 146, 179, 101 interpolate r.task/r.errorMessage/item.text with no control stripping; CONTROL_RE sanitization exists in fleet/tracker.ts (status activity) proving the pattern is known but was not applied here; no sanitize/stripControl in this file (grep empty).
- **Fix mínimo**: Strip control characters (the fleet tracker CONTROL_RE pattern) from task, errorMessage and display-item text before interpolation.
- **Teste de regressão**: Render a SingleResult whose task/error/output contain OSC 52 and CSI payloads; assert emitted text has no control bytes besides the theme's own SGR.

### ~~S02R1-1~~ [FIXED `971531dd0`] — minimal-mode example renders model-controlled commands, paths and output with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/minimal-mode.ts:65`
- **Modo de falha**: packages/coding-agent/src/modes/interactive/theme/theme.ts:298-303 shows theme.fg only concatenates color ANSI around the supplied text; packages/tui/src/components/text.ts preserves ANSI while wrapping and has no plain-text sanitization. The sibling ui-visual code uses sanitizarExibicao before rendering this kind of text, confirming that these inputs are treated as untrusted elsewhere.
- **Fix mínimo**: Pass every model/path/output string through a plain-text sanitizer equivalent to sanitizarExibicao before concatenation (including error text and count-source independent display text), or make the example reuse renderers that already enforce that boundary.
- **Teste de regressão**: Render a bash call/result whose command and output contain OSC title and CSI control sequences with the example registered; assert the rendered lines contain no ESC/C0/C1 control bytes from those fields.

### ~~S02R1-10~~ [FIXED `971531dd0`] — hook message renderer emits subagent reports and completion-gate file paths without terminal sanitization

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/hook-msgs/index.ts:53`
- **Modo de falha**: backgroundCompletionText concatenates run.output and run.stderr without display sanitization, and those values are final assistant/process-controlled text. completion-gate builds its message from raw tool path arguments. hook-msgs imports sanitizarExibicao and uses it for claude hook content, proving the intended boundary, but subagente() and the completion-gate detalhe construction do not use ...
- **Fix mínimo**: Sanitize every untrusted field before it enters Resumo for terminal display: subagent agent/report/stderr/detail text and completion-gate file paths (or sanitize r.alvo/r.previa/each r.detalhe centrally in montarCaixa), while preserving only ANSI generated by the renderer itself.
- **Teste de regressão**: Render collapsed and expanded subagent-background messages whose report contains OSC title and CSI/C0 bytes, and a completion-gate message whose file path contains them; assert those attacker bytes are absent while hook-generated SGR/background styling remains.

### ~~S02R1-15~~ [FIXED `971531dd0`] — Plan gate renders reviewer-controlled gap text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/plan-gate/index.ts:75`
- **Modo de falha**: gapsOf only does `text.replace(/\s+/g, " ")`, which does not match ESC or most control bytes; no later call applies sanitizarExibicao or an equivalent. Theme.fg is concatenation, and CustomMessageComponent returns the custom component directly. The tests assert exact text round-tripping in the expanded gate, with no control-character case.
- **Fix mínimo**: Sanitize review.gaps (or the final display copy in gateComponent) with the shared plain-text display sanitizer before interpolation/rendering, while keeping the machine verdict parsing unchanged.
- **Teste de regressão**: A reviewer result containing an OSC title sequence and CSI/control bytes before PLAN_REVIEW: incomplete yields a gate decision and expanded render whose output contains no ESC/C0/C1 bytes except the theme's own SGR wrappers, while printable gap text remains.

### ~~S02R1-16~~ [FIXED `971531dd0`] — Example todo tool renders model-controlled todo text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/todo.ts:82`
- **Modo de falha**: Lines 223, 250, 265 and 85 interpolate todo.text/args.text directly. There is no call to sanitizarExibicao or an equivalent anywhere in the example. The same batch's established TUI facts apply: theme.fg is concatenation and truncation preserves escape sequences as markup rather than stripping them.
- **Fix mínimo**: Sanitize todo text once at the trust boundary (when accepting params.text) or at each display boundary with the shared plain-text sanitizer; keep raw text only for machine serialization if needed.
- **Teste de regressão**: Add a todo whose text contains an OSC title sequence, CSI sequence, CR and a C1 control; assert renderCall, renderResult and TodoListComponent output contain no attacker-controlled control bytes while printable text remains.

### ~~S02R1-4~~ [FIXED `971531dd0`] — ui-visual edit diff renders file/edit content with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/diff.ts:38`
- **Modo de falha**: generateDiffString in core/tools/edit-diff.ts copies raw lines into the display diff. In ui-visual/diff.ts detab is the only transformation; changedContent returns raw e.text whenever mono or no highlighter applies, and even the highlighter path has no control-byte removal. packages/tui/src/utils.ts extractAnsiCode/ansiCodeLength explicitly recognizes and preserves OSC sequences as zero-width, ...
- **Fix mínimo**: Apply sanitizarExibicao (or an equivalent control-byte stripper) to e.text at parse/prepare time before syntax highlighting, preserving only ANSI generated afterwards by the renderer itself.
- **Teste de regressão**: Build a diff whose added and context lines contain OSC title, CSI and C0 bytes; render with and without syntax highlighting and assert none of those attacker bytes survives, while renderer-generated SGR still does.

### ~~S02R1-8~~ [FIXED `971531dd0`] — calm statusline renders model names, cwd and session names with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/resources/statusline/calm-statusline.mjs:230`
- **Modo de falha**: gitText() lines 220-223 explicitly strips/sanitizes control-bearing branch text, showing this file recognizes the boundary, but no equivalent transformation exists for model display text, cwd basename or session_name. packages/coding-agent/src/extensions/status-line/rows.ts statusRows only trim/split rows and renderStatusRows truncates ANSI-aware text; neither can sanitize because legitimate ge...
- **Fix mínimo**: Apply one control-byte/plain-text sanitizer to every external field before painting it in calm-statusline (model id/display name, cwd/project basename, session_name and any future text field), while continuing to add renderer-generated SGR only afterwards.
- **Teste de regressão**: Render calm-statusline with OSC/CSI/C0 bytes in model.display_name, workspace.current_dir basename and session_name; assert those exact control bytes are absent from stdout while expected generated SGR colors remain.

### ~~S02R2-10~~ [FIXED `971531dd0`] — /mcp manager view renders MCP wire content (tool names, descriptions, connection errors, server names) without terminal sanitization

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/mcp/ui.ts:124`
- **Modo de falha**: grep of mcp/index.ts shows no sanitization helper anywhere; firstLine (line 128) is `text.split('\n',1)[0]`. tui select-list.ts normalizeToSingleLine only removes [\r\n]; text.ts render preserves ANSI by design. Contrast with ui-visual/mcp/linha.ts in the same codebase, which runs sanitizarExibicao() over server and tool names before display, establishing the intended invariant for MCP-origin text.
- **Fix mínimo**: Apply the existing sanitizarExibicao() (or a shared control-strip helper) to tool.name, tool.description, connection/server error lines and server names at the point where mcp/index.ts builds labels/descriptions/details/error (or inside McpManagerView for every menu string).
- **Teste de regressão**: Build the tools menu for a server whose tool description contains \x1b]52;c;AA==\x07 and assert no control character survives in the SelectItem label/description rendered by McpManagerView.

### ~~S02R2-12~~ [FIXED `971531dd0`] — Fleet panel and /tasks browser render run task, agent, activity and error text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/subagent/fleet-ui/view-model.ts:176`
- **Modo de falha**: grep for sanitiz across fleet-ui/ returns nothing; panel.ts rowRenderer interpolates row fields directly; the widget channel cannot sanitize downstream because hud theme colors are intentionally embedded ANSI. Sibling subagent surfaces already filed for the same class: S02G2R3-001 (viewer transcript), S02R6-3 (ui-visual status), S02R3-9/S02R3-11 (transcript/registry listings) — none of their fi...
- **Fix mínimo**: Strip control characters (the codebase's sanitizarExibicao or a shared helper) in view-model.ts when building task/activity/error/agent row fields, or at the panel.ts interpolation points.
- **Teste de regressão**: buildRows with a record whose task contains \x1b]52;c;AA==\x07 yields rows whose task/activity/error contain no control byte; renderPanel output for such a row is likewise clean.

### ~~S02R2-2~~ [FIXED `971531dd0`] — Read-image thumbnail card renders a model-controlled filename with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/image-open/fundo.ts:193`
- **Modo de falha**: fichaDe lines 193-203 uses the raw path basename; instalarFundo lines 260-265 passes it to the terminal card. ui/a11y.ts defines sanitizarExibicao exactly for external terminal text and sibling renderers use it. Fundo tests cover card rendering but contain no sanitization path. Empirical node reproduction showed the OSC payload surviving into pintarImagem output.
- **Fix mínimo**: Apply sanitizarExibicao to the basename and any other path/tool-derived metadata before building ficha lines (not to the kitty/iTerm image sequences themselves), preserving legitimate Unicode printable text.
- **Teste de regressão**: Build a read-tool component whose path basename contains `\x1b]52;c;QQ==\x07`; render the image card and assert the output contains neither ESC nor the OSC payload while the printable filename remains.

### ~~S02R2-3~~ [FIXED `971531dd0`] — Plan done/hold chat renderer emits todo text and hold reasons with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/plan-mode/render/done-view.ts:93`
- **Modo de falha**: Lines 94 and 102 insert step titles; lines 203-210 insert current step text; lines 216-240 extract and render the hold reason. No sanitization appears in the file or before the call in plan-mode/index.ts. Node reproduction showed the OSC payload surviving with hasESC=true. ui/a11y.ts provides the intended sanitizarExibicao boundary and sibling findings confirm the lower TUI does not sanitize gl...
- **Fix mínimo**: Apply sanitizarExibicao to step titles, next-step text, current-step text, extracted ids/reasons and any other externally controlled strings before composing rows; keep only SGR generated by the renderer/theme.
- **Teste de regressão**: Render `[DONE:1]` and `PLAN BLOCKED:` with step/reason strings containing OSC 52 and CSI clear-screen sequences; assert no ESC or control payload survives in renderDoneTags output.

### ~~S02R2-5~~ [FIXED `971531dd0`] — Plan table rows and detail notes render model-authored text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/plan-mode/table.ts:164`
- **Modo de falha**: tableDetail lines 167-174 inserts item.note; tableRow lines 276-283 inserts item.text. No sanitization exists in table.ts or in the PlanSection call path at section.ts:523-561. ui/a11y.ts defines the intended sanitizarExibicao boundary, and confirmed sibling findings establish the lower TUI preserves control sequences.
- **Fix mínimo**: Apply sanitizarExibicao to item.text, item.note, agent/lane names and any other externally controlled fields before composing table rows/details, while preserving only renderer/theme-generated SGR.
- **Teste de regressão**: Render tableRow and tableDetail with text/note containing OSC 52 and CSI clear-screen sequences; assert neither ESC nor the payloads survive, while printable Unicode text remains.

### ~~S02R2-6~~ [FIXED `971531dd0`] — question example renders model-controlled question, options and answers with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/question.ts:139`
- **Modo de falha**: Overlay lines 163-179 insert params.question, labels and descriptions; renderCall lines 244-250 inserts args.question/options; renderResult lines 266-275 inserts details.answer. No sanitization appears in the file. sanitizarExibicao exists in the production tree, and Text/wrapTextWithAnsi are ANSI-preserving.
- **Fix mínimo**: Sanitize every externally controlled string before composing overlay/call/result text (or import and apply the shared sanitizarExibicao equivalent), while retaining theme-generated SGR only.
- **Teste de regressão**: Instantiate the example renderer/overlay with question and answer strings containing OSC 52 and CSI clear-screen sequences; assert no ESC/control payload survives in rendered output.

### ~~S02R2-9~~ [FIXED `971531dd0`] — Working status line renders model-controlled tool target (command/path/pattern) with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/working.ts:28`
- **Modo de falha**: node repro: `truncate('echo x\x1b]52;c;aGVsbG9ld29ybGQ=\x07'.split('\n')[0])` still contains \x1b and \x07. Loader.updateText() (packages/tui/src/components/loader.ts) does setText(`${indicator}${this.messageColorFn(this.message)}`) with no stripping; Text.render preserves ANSI by design (the shimmer colors of this same feature depend on it), so downstream sanitization is impossible by constructi...
- **Fix mínimo**: Run sanitizarExibicao() (ui/a11y.ts) on the raw value inside toolTarget before truncating (or inside truncate), matching the sibling renderers.
- **Teste de regressão**: toolTarget({command:'echo x\x1b]52;c;QQ==\x07'}) returns a string with no code point < 0x20 except none, and no \x1b/\x07; phaseText output for a one-tool state is likewise clean.

### ~~S02R3-1~~ [FIXED `971531dd0`] — built-in-tool-renderer example interpolates model-controlled paths, commands and output with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/built-in-tool-renderer.ts:45`
- **Modo de falha**: The example never calls a sanitizer before constructing Text. packages/tui/src/components/text.ts contains no control-character filtering in render(); Theme.fg(color,text) is plain concatenation. The same renderer pattern is already treated as unsafe in sibling findings, and inspection here confirms this instance independently.
- **Fix mínimo**: Sanitize every untrusted args/result fragment with the repository's terminal-display sanitizer before concatenation (or construct through a plain-text API that strips/replaces control characters), including expanded output and diff lines.
- **Teste de regressão**: Render read/bash calls and expanded results containing CSI, OSC hyperlink and DCS payloads; assert the emitted lines contain no ESC (0x1b) except the theme's own wrapping sequences and never emit the payload bytes.

### ~~S02R3-11~~ [FIXED `971531dd0`] — /tasks and /agents registry listings emit untrusted run/agent text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/subagent/registry/registry-text.ts:157`
- **Modo de falha**: clipCodepoints is explicitly only a codepoint truncation helper. runOutputTail keeps the last line byte-for-byte. agents.ts validates only emptiness and ':' in names. Neither command path calls sanitizarExibicao or another control-stripper before ctx.ui.notify; showStatus/showWarning preserve the message text.
- **Fix mínimo**: Sanitize run ids/agents/tasks/output tails and agent names/paths at the ctx.ui.notify boundary or inside these formatters with the repository display sanitizer, while keeping the unsanitized forms only for model/protocol contexts that require exact text.
- **Teste de regressão**: Seed a background run and a project agent with OSC 0/52, CSI and DCS payloads in task/output/name; invoke the /tasks fallback and /agents rendering and assert no attacker-controlled ESC/BEL/control bytes appear while printable text remains.

### ~~S02R3-15~~ [FIXED `971531dd0`] — truncated-tool renderers emit search parameters, repository match lines and temp paths without terminal sanitization

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/truncated-tool.ts:137`
- **Modo de falha**: There is no sanitizarExibicao/stripTerminalSequences call in either renderer. Text.render writes the string as supplied; this audit already established that concatenating theme output does not sanitize the payload.
- **Fix mínimo**: Sanitize all dynamic parameters, match lines and paths at the Text boundary with the repository terminal-display sanitizer, preserving printable content and truncating after sanitization.
- **Teste de regressão**: Render a call and expanded result whose pattern and match line contain OSC 0/52, CSI and DCS payloads; assert the emitted lines contain no attacker control bytes while printable text remains.

### ~~S02R3-4~~ [FIXED `971531dd0`] — Run detail view emits an attacker-controlled log path without sanitization

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/run/view.ts:187`
- **Modo de falha**: Minimal execution printed `instrumented true logHasEsc true` and `renderHasEsc true`. Theme.fg is concatenation and truncateToWidth preserves ANSI; renderRun() sanitizes r.name and tail lines but not logHint.
- **Fix mínimo**: Apply sanitize() to r.logPath before composing logHint (and audit flash/detail strings interpolated into this view for the same invariant).
- **Teste de regressão**: Instrument a background command whose quoted redirect path contains ESC M/OSC bytes, render its selected row, and assert no attacker-controlled ESC byte appears while the printable path text remains visible.

### ~~S02R3-9~~ [FIXED `971531dd0`] — Subagent transcript rendering emits model-controlled tasks, tool arguments and final output without sanitization

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/subagent/transcript/result.ts:49`
- **Modo de falha**: No sanitization appears in taskTitle, previewLine, toolParts, errorText, detail, body or row. The sibling ui-visual subagent path explicitly uses sanitizarExibicao for the same kinds of agent/task/error/final-output text, and ui/a11y.ts documents that helper as the boundary for text coming from outside the screen. Known findings S02G2R3-001 and S02R6-3 cover other subagent surfaces, not this tr...
- **Fix mínimo**: Apply the repository display sanitizer to task/title, agent names, tool arguments, error/output previews and markdown input at this renderer boundary (or introduce a plain-text component that strips terminal control sequences), while preserving only renderer-generated SGR styling.
- **Teste de regressão**: Render single/chain results whose task, bash command, errorMessage and final output contain OSC 0/52, CSI cursor movement and DCS payloads; assert the emitted lines contain no attacker-controlled ESC/BEL/control bytes and still show the printable text.

### ~~S02R5-1~~ [FIXED `971531dd0`] — Bloco de resultado da tool question renderiza texto controlado pelo modelo sem sanitização (pergunta, header, opções, nota)

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/pergunta/bloco.ts:56`
- **Modo de falha**: bloco.ts:74-75 (q sem sanitização), :56-61 (resposta/note), :96-101 (options); question/view.ts questionBlock interpola v.question/v.header/labels direto; ui-visual/tools/outras.ts:538-545 liga perguntaCorpo ao renderResult de question; ui/a11y.ts define sanitizarExibicao como a defesa para 'texto de fora da tela', ausente nos dois caminhos.
- **Fix mínimo**: Aplicar sanitizarExibicao a question, header, labels/options, answer e note nos pontos de render (perguntaBloco e questionBlock/buildQuestionLines), preservando SGR próprio do tema.
- **Teste de regressão**: Renderizar perguntaBloco/questionBlock com question contendo '\x1b]52;c;QQ==\x07' e assertar que a saída não contém ESC nem o payload OSC.

### ~~S02R5-2~~ [FIXED `971531dd0`] — Modal do plano (plan-mode) renderiza texto de todo items escrito pelo modelo sem sanitização

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/plan-mode/modal.ts:47`
- **Modo de falha**: modal.ts:51-59 sem sanitizarExibicao; plan-mode/index.ts:101 passa items direto; ausencia de sanitizacao em plan-mode (grep).
- **Fix mínimo**: Aplicar sanitizarExibicao a item.text, item.description e item.note em parts() do modal.ts.
- **Teste de regressão**: Renderizar planModalLines com item.text contendo '\x1b]52;c;QQ==\x07' e assertar ausencia de ESC/payload na saida.

### ~~S02R5-3~~ [FIXED `971531dd0`] — ui-visual plano/pronto renderiza tier e etapas de args.plan (texto do modelo) sem sanitização

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/plano/pronto.ts:105`
- **Modo de falha**: pronto.ts:106-121 interpolam tier/etapas/problemas sem sanitizar; comparar com mcp/linha.ts:54,72,90-91 que sanitizam.
- **Fix mínimo**: Aplicar sanitizarExibicao a tier, etapas e problemas antes do t.fg.
- **Teste de regressão**: linhasPronto com args.plan contendo etapa '1. x\x1b]52;c;QQ==\x07' nao emite ESC na saida.

### ~~S02R5-4~~ [FIXED `971531dd0`] — ui-visual memoria/linha renderiza nome e trecho da memória (conteúdo escrito pelo modelo) sem sanitização

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/memoria/linha.ts:112`
- **Modo de falha**: linha.ts:112-120 interpolam nome/erro/trecho sem sanitizar; comparar com mcp/linha.ts que sanitiza; nenhuma sanitizacao upstream (memory names aceitam texto livre).
- **Fix mínimo**: Aplicar sanitizarExibicao a nome, motivo de erro e linhas de trecho em resumoMemoria ou linhaMemoria.
- **Teste de regressão**: linhaMemoria com args.name contendo '\x1b]52;c;QQ==\x07' nao emite ESC na saida.

### ~~S02R6-3~~ [FIXED `971531dd0`] — Subagent status rendering interpolates attacker-controlled task text with terminal control sequences intact

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/sub/status.ts:74`
- **Modo de falha**: tracker.ts collapse() only does text.replace(/\s+/g,' '); background.ts formatStatus embeds run.task.slice(0,60); status.ts lines 74-82 place r.tarefa in the row. Theme.fg concatenates text verbatim (theme.ts), and fitLine only measures/truncates ANSI-aware text; it does not remove control sequences. By contrast ui/a11y.ts documents `sanitizarExibicao` as the boundary for outside text, and sibl...
- **Fix mínimo**: Sanitize untrusted fields at the status.ts boundary before constructing rows (at minimum strip OSC/DCS/non-SGR control sequences from task, agent, id and fallback `resto` lines; preferably strip all terminal sequences from plain task/status text), or make the producer emit structured status data rather than reparsing formatted text.
- **Teste de regressão**: Build a status string with a task containing `\x1b]0;pwned\x07`, a CSI cursor sequence and a DCS payload; assert linhasStatus output contains none of those control sequences while preserving the printable task text and the renderer's own SGR sequences.

### ~~S06R1-4~~ [FIXED `971531dd0`] — Input paste keeps terminal control sequences and renders them back raw

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/tui/src/components/input.ts:83`
- **Modo de falha**: Dynamic check of the actual Input class with input `\x1b[200~x\x1b]52;c;QUJD\x07\x1b[201~` produced value `x\u001b]52;c;QUJD\u0007` and a render string containing the same raw OSC bytes. Input is instantiated by model-selector.ts:120 and several other selectors/dialogs; Text/rendering layers preserve ANSI rather than sanitizing it.
- **Fix mínimo**: At the paste boundary remove or replace every C0/C1/DEL control character (after the newline/tab policy), using the same sanitization helper as other untrusted terminal text. Do not rely on renderers to distinguish attacker sequences from component styling.
- **Teste de regressão**: Input test that pastes a string containing OSC 52, a CSI sequence, DEL and C1 controls. Assert getValue() and render() contain no control characters other than the component's own fake-cursor APC markers, while printable Unicode and spaces survive.

## Batch B — Permission gate — bypasses do guard nativo (7 findings)

Sete caminhos contornam o always-deny/ask do guard: shell tool powershell, leitura de .env via shell, grep recursivo aninhado, download-and-execute por /dev/stdin, tilde em paths, symlink para fora do projeto, git -C escondendo branch. São os buracos de segurança mais graves restantes (o critical do batch 1 era desta família).

### ~~S01-001~~ [FIXED `d87580e76`] — The optional powershell shell tool bypasses the native permission gate entirely

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/gate.ts:11`
- **Modo de falha**: Executed `gateToolCall` directly at HEAD: `powershell` with `rm -rf /` returned `undefined` (pass), while `bash` with the same command returned `{block:true, reason:'Bloqueado pelo guard: rm recursivo forçado...'}`. `docs/settings.md` documents `powershell` as a built-in tool and `docs/windows.md` recommends replacing bash with it.
- **Fix mínimo**: Map `powershell` to a guarded shell call in `claudePreCall`/`claudeToolName` and add a PowerShell-aware guard decision, or fail closed for first-party shell tools that have no parser. At minimum do not allow `powershell` to pass as an unknown tool.
- **Teste de regressão**: Add a gate test that enables/calls `powershell` with `rm -rf /`, `Get-Content .env`, and a download-and-execute pipeline and asserts they are blocked or denied; also assert a harmless PowerShell command follows the same ask/allow semantics as bash.

### ~~S01-002~~ [FIXED `d87580e76`] — Shell commands can read .env and credential files even though credential reads are documented as always denied

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/guard/decide.ts:35`
- **Modo de falha**: `node probe-guard.mjs 'cat ~/.ssh/id_rsa' 'cat .env' 'cat ~/.nycode/agent/auth.json' 'grep . ~/.aws/credentials'` produced four `{"kind":"allow"}` verdicts. The README says reads of `.env*` and credential files are always denied, bypass or not.
- **Fix mínimo**: Teach the Bash guard to resolve direct file-reading operands for known read commands using the same tilde/glob/realpath logic as `readBlocked` and return deny for `readDenied` targets. Keep conservative asks for dynamic forms, but make proven secret targets deny in every mode.
- **Teste de regressão**: Add decide/gate cases for `cat .env`, `cat ~/.ssh/id_rsa`, `cat ~/.nycode/agent/auth.json`, `grep . ~/.aws/credentials`, including bypass=true and mode=default/acceptEdits; all must be deny.

### ~~S01-003~~ [FIXED `d87580e76`] — Recursive Grep leaks nested .env files because the guard only inspects the root directory entries

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/guard/rules/read.ts:88`
- **Modo de falha**: Fixture `/tmp/nycode-pente-fino-20261126/agents/s01-coding-core/fixture-grep/nested/.env` was created. `decide` for Grep on `/tmp/.../fixture-grep` returned `{kind:'allow'}`; `rg --no-config --json --line-number --color=never --hidden -- SECRET_TOKEN .` emitted a match for `./nested/.env` with the secret line.
- **Fix mínimo**: Add mandatory ripgrep exclude globs for denied secret filenames (`**/.env`, `**/.env.*` except safe suffixes, known credential filenames) independent of user-supplied `--glob`, or make recursive directory Grep fail closed when hidden/denied filenames may exist below the root.
- **Teste de regressão**: Create `root/nested/.env` and `root/normal.txt`; assert `decide(Grep root)` is deny or the executed tool cannot emit `.env` content, including when the caller supplies another glob.

### ~~S01-004~~ [FIXED `d87580e76`] — Download-and-execute pipelines evade the guard through interpreter script path /dev/stdin

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/guard/bash/rules.ts:153`
- **Modo de falha**: `printf 'print("ok")\n' | python3 /dev/stdin` printed `ok`, proving the execution semantics. `probe-guard.mjs` returned `{kind:'allow'}` for the curl/wget pipeline forms above.
- **Fix mínimo**: Treat standard-input device aliases as stdin in `readsStdin` after lexical normalization, including `/dev/stdin`, `/dev/fd/0` and `/proc/self/fd/0`; add the same rule for shell script operands where applicable.
- **Teste de regressão**: Add deny cases for curl/wget piped to `python3 /dev/stdin`, `python3 /dev/fd/0`, `perl /dev/stdin` and the `/proc/self/fd/0` spellings, with bypass enabled.

### ~~S01-005~~ [FIXED `d87580e76`] — Tilde-expanded home and system paths escape the catastrophic recursive-rm denial

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/guard/bash/commands.ts:45`
- **Modo de falha**: `bash -c 'printf "%s\n" ~/../ ~root'` prints `<home>/../` and `/root`, proving shell expansion. `probe-guard.mjs` returned `allow` under bypass for the four forms above.
- **Fix mínimo**: Expand leading `~` and `~user` with the same passwd/home logic used elsewhere before normalization, treat parent traversal after that expansion as shell would, and fail closed/deny for recursive rm targets whose expansion is dynamically home-like but not proven safe.
- **Teste de regressão**: Add bypass=true deny cases for `rm -r ~root`, `rm -r ~/../`, `rm -r ~<current-user>`, and parameterized home spellings the implementation chooses to recognize; keep `rm -r ~/x` as an ask/allow neighbor.

### ~~S01-006~~ [FIXED `d87580e76`] — A symlink inside the project lets Write/Edit modify files outside the project without the outside-project prompt

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/guard/rules/edit.ts:47`
- **Modo de falha**: Fixture `/tmp/nycode-pente-fino-20261126/agents/s01-coding-core/fixture-link/project/link.txt` resolves to `/tmp/.../fixture-link/outside/target.txt`; direct `decide` returned `{kind:'allow'}` for bypass false and true. The existing table test expects a normal outside-project write (`HOME/notes.txt`) to ask.
- **Fix mínimo**: Require both lexical and real paths to be inside the accepted roots before allowing silently; if either is outside, emit the same outside-project ask. Preserve sensitive-file deny/ask checks on both forms.
- **Teste de regressão**: Create a temp project symlink to a temp outside file and assert Write/Edit is `ask` without bypass and still subject to the same policy with bypass; include a missing final component below a symlinked directory.

### ~~S01-008~~ [FIXED `d87580e76`] — git -C hides the repository branch, so an implicit force push on main is only an ask and bypass allows it

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/core/permissions/guard/rules/git.ts:128`
- **Modo de falha**: Created `/tmp/nycode-pente-fino-20261126/agents/s01-coding-core/fixture-git/repo` with branch `main`. Probe output: `git push --force` -> `deny` (`git push forçado da branch main/master`); `git -C <repo> push --force` -> `allow` with bypass=true.
- **Fix mínimo**: Track the effective repository directory while parsing global Git options: resolve `-C` paths in order and use that directory for `currentBranch`; when `--git-dir`/`--work-tree` make the branch unknowable, fail closed for implicit force pushes rather than erasing context.
- **Teste de regressão**: Create a temp repo on `main`; assert `git -C <repo> push --force` and a chained relative `-C` form are deny under bypass, matching plain `git push --force` inside the repo.

## Batch C — Quoting/command injection em shells (4 findings)

Construção de comandos por concatenação com input do modelo: ssh com JSON-as-shell-quoting, truncated-tool rg, sed com path crú, shell card. Injeta comandos no host local/remoto.

### ~~S02R1-2~~ [FIXED `f38e37d18`] — Shell card sanitizes output lines but emits a spoofable clamp log path and the running description raw

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/ui-visual/motion/shell.ts:54`
- **Modo de falha**: The regex capture is not constrained to a safe path alphabet. Lines 83-91 apply sanitizarExibicao only to `linhas`; line 308 concatenates `s.log` unchanged, and lines 290-298 concatenate `description` unchanged. The bash schema has no additionalProperties:false in the snapshot, so undeclared model-controlled fields are not stripped by schema validation; regardless, the spoofed output path requi...
- **Fix mínimo**: Apply sanitizarExibicao to `log` and `description` before rendering, and preferably validate the clamp capture as a path without control bytes before treating the line as metadata.
- **Teste de regressão**: Feed saidaShell a forged clamp line containing an OSC sequence in the path, render cartaoShell in the final state, and assert no attacker-controlled ESC/BEL/C1 byte appears; do the same for args.description in the running state.

### ~~S02R3-14~~ [FIXED `f38e37d18`] — truncated-tool example builds the ripgrep shell command by concatenating model-controlled arguments

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/truncated-tool.ts:56`
- **Modo de falha**: execSync(string) uses a shell, and args.join(' ') discards every argument boundary. This is the same unsafe pattern class confirmed in the SSH example, but here the injected input is direct tool parameters rather than path strings embedded in a remote command.
- **Fix mínimo**: Use execFileSync/spawnSync('rg', args, ...) without shell, or rigorously quote every argument; validate/normalize searchPath as a path if needed. Preserve exit status 1 handling.
- **Teste de regressão**: Call the tool with pattern/path values containing spaces, quotes, semicolons and command substitution; assert the process receives them as literal argv and no marker file or substituted command is created, while a normal regex search still works.

### ~~S02R3-2~~ [FIXED `f38e37d18`] — ssh example uses JSON quoting as shell quoting, so file paths execute remote command substitutions

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/ssh.ts:47`
- **Modo de falha**: A local shell probe with the exact JSON.stringify output confirmed that command substitution inside double quotes executes. resolveReadPathAsync only resolves/validates existence variants and does not reject `$`, parentheses or other shell metacharacters, which are legal POSIX filename bytes.
- **Fix mínimo**: Add a shell-quote helper that single-quotes and escapes single quotes (`'\\''`) for every remote path, or avoid a remote shell for file operations (sftp/ssh stdin protocol). Keep the intentionally shell-evaluated bash command separate from quoted operands.
- **Teste de regressão**: Invoke remote read/write/mkdir/bash cwd mapping with a path containing `$(touch marker)`, backticks and spaces; use a fake ssh executable that evaluates the remote command and assert no marker is created and the exact single-quoted path survives.

### ~~S04R1-1~~ [FIXED `f38e37d18`] — read tool's long-line diagnostic embeds the raw file path in a ready-to-run sed command

- **Severidade/confiança**: high/medium · **Ficheiro**: `packages/durable/src/tools/read.ts:294`
- **Modo de falha**: Line 297 interpolates `${path}` outside any quoting. `sed -n 'Xp'` quotes only the line number. Shell semantics: `$()` inside an unquoted word undergoes command substitution (empirically verifiable with `bash -c 'echo x$(touch /tmp/z)'`). The same unquoted hint exists in packages/coding-agent/src/core/tools/read.ts line 321 (sibling instance, outside this batch).
- **Fix mínimo**: Shell-quote the path in the diagnostic (single-quote with '\'' escaping), or drop the command suggestion and name only the byte offset.
- **Teste de regressão**: Read a file named `f$(touch /tmp/pwned)` whose first line exceeds the byte limit; assert the diagnostic either quotes the path (`'f$(touch /tmp/pwned)'` or equivalent) so no substitution can execute, or contains no shell command.

## Batch D — Ciclo de vida de processos — kills, locks e races (4 findings)

Timeout de bash não mata o convidado, fork falhado sinaliza PID 1, dois workers p3 para a mesma sessão, idle prompts concorrentes matam streams um do outro.

### ~~S01B0-001~~ [FIXED `6ac2b7b09`] — Concurrent idle prompts race into two runs and the losing run clears the first run's streaming state

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/core/agent-session.ts:2001`
- **Modo de falha**: AgentSession.prompt increments only `_promptPreflightCount` before awaiting preflight (agent-session.ts:2244-2253). `_promptPreflightCount` blocks tree navigation but is not part of `isStreaming`, and the streaming decision is inside the asynchronous preflight (2284-2298). `_startRun()` sets `_isAgentRunActive` only at 2002 after all preflight work. Its unconditional finally reaches `_emitAgent...
- **Fix mínimo**: Serialize run starts or establish a synchronous starting-run reservation before the first await and release it only if no run starts. At minimum, recheck `isStreaming` immediately before `_startRun()` and route through the documented streamingBehavior/error path; make settlement cleanup conditional on the same run owner that actually started Agent.prompt().
- **Teste de regressão**: Create a harness whose first stream stays pending. Call `const a = session.prompt('a'); const b = session.prompt('b')` in the same tick while idle, then let the first stream finish. Assert exactly one user prompt entered the provider transcript, the other promise either rejected with the documented streaming error or was queued according to explicit behavior, no premature `agent_settled` fired, and `session.isStreaming` remained true until the first run completed. Add an RPC variant sending two prompt commands without awaiting responses.

### ~~S02G2R2-001~~ [FIXED `6ac2b7b09`] — Bash timeout/abort only detaches the host exec promise; the guest command keeps running

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/gondolin/index.ts:321`
- **Modo de falha**: Static inspection of @earendil-works/gondolin 0.14.0 (the dependency pinned by this example): VM exec's abort listener in dist/src/vm/core.js:780-785 only calls rejectExecSession(...) and deletes the host-side session; it sends no control message to the guest. The control protocol contains no exec-cancel/kill message. By contrast Nycode's local bash implementation kills the process tree on abor...
- **Fix mínimo**: Implement real cancellation for guest execs (preferably in Gondolin and use it here), or wrap commands with a guest-side watchdog that kills the process group on timeout/abort. Until cancellation exists, do not advertise the operation as cancelled merely because the host wait ended.
- **Teste de regressão**: Run a command such as `sleep 1; echo done > /workspace/timeout-marker` with a timeout shorter than 1s. After the tool reports timeout and enough time passes, `timeout-marker` must not exist in the mounted workspace.

### ~~S04R3-3~~ [FIXED `6ac2b7b09`] — A failed worker fork makes the cleanup path signal PID 1 instead of a process group

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/chord/src/node/workers/process.ts:61`
- **Modo de falha**: Node's child_process type documentation states that pid is undefined and error is emitted when the child fails to spawn (node_modules/@types/node/child_process.d.ts lines 199-213). This file explicitly handles that case but still runs the unconditional group kill. process.kill receives positive PID 1 because -(-1) === 1; negative PIDs are the process-group form. The process tests cover successf...
- **Fix mínimo**: Keep pid undefined (or use a separate valid flag) and make #killGroup return false unless the child pid is a positive number; only then call process.kill(-pid, "SIGKILL"). Never invoke process.kill when pid is undefined, and add a failed-spawn regression test with a mocked or induced spawn error asserting no positive PID is signaled.
- **Teste de regressão**: In packages/chord/test/node/workers/process.test.ts, induce or mock a fork error with child.pid undefined (or factor/inject process.kill), observe child.exited, and assert the kill function was never called with 1 or any positive fallback target; valid forks still use -pid.

### ~~s08-p3-worker-no-process-lock~~ [FIXED `6ac2b7b09`] — Nothing excludes two worker processes for the same session across a server crash/restart

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `apps/p3/plugins/runner/worker-process.ts:54`
- **Modo de falha**: Direct mechanism reproduction with Node 26.13.1 from /tmp/nycode-pente-fino-20261126/agents/s08-p3/repro-duplicate-worker.mjs (log: repro-duplicate-worker.log): first: running <pid1> second: running <pid2>; REPRODUCED: two live worker processes share one session directory; no process lock excludes the second. Chord already has processLock for worker exclusion, but p3's ToWorker start message ha...
- **Fix mínimo**: Give each session worker a deterministic lock name derived from the canonical data directory and session id, pass it in the start message, and acquire processLock in the worker before opening the session store (or hold/acquire it in the parent with a race-free handoff). A second start should wait for or fail because of the first worker until the first process exits; cover stale-lock behavior on non-Linux platforms through the existing processLock semantics.
- **Teste de regressão**: Start a worker, prevent or delay its exit after IPC disconnect (a close-drain test double or a controlled busy plugin), start the same session again, and assert the second worker does not open the store/run until the first pid is gone. Also add a crash/restart end-to-end test where the replacement server wakes a 'working' session while the old worker is still closing.

## Batch E — Pastejacking no input do TUI (1 findings)

Marcador de fim de bracketed-paste embutido no conteúdo colado escapa do paste e injeta como keystrokes — execução de comandos colados sem consentimento. Relacionado a S06R1-4 (classe A) mas o fix é no stdin-buffer, camada diferente.

### ~~S06R0-8~~ [FIXED `4d2f565d9`] — Pasted content containing an embedded \x1b[201~ end marker breaks out of bracketed paste and injects executable keystrokes (pastejacking)

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/tui/src/stdin-buffer.ts:348`
- **Modo de falha**: stdin-buffer.ts paste scan + this.process(remaining) verified in both the chunk-entry and paste-continuation paths; terminal.ts paste listener re-wraps only the pre-marker content; keybindings default tui.input.submit = enter; input.ts submit flow executes leading-'!' text via handleBashCommand without confirmation. Distinct from s06-002, which covers the paste-content filter, not end-marker sp...
- **Fix mínimo**: When emitting paste content, strip or neutralize any escape bytes/control sequences in pasted content at the stdin-buffer layer (or scan the raw buffer for the FIRST occurrence and treat only a marker at content end as valid); at minimum never reprocess post-marker bytes that originated inside a paste as key input without stripping control bytes.
- **Teste de regressão**: Feed '\x1b[200~abc\x1b[201~!x\r\x1b[201~' through the stdin buffer: no submit event may fire and no '!'/'x' keystrokes may reach input handlers as regular keys.

## Batch F — Durable/chord — bootstrap e fetcher (2 findings)

Fetcher autenticado segue redirects e aceita paths absolutos do servidor; bootstrap avalia código posterior via Object.create mutável.

### ~~S04G3R2-001~~ [FIXED `e53e66b49`] — The launcher's authenticated fetcher follows redirects and accepts server-supplied absolute bundle URLs outside the terminal surface

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/chord/src/node/tui/launcher.ts:52`
- **Modo de falha**: terminalFile's origin test covers only new URL(path, server) before the network request. #get has no redirect option and no final-URL validation. node_modules/undici/lib/web/fetch/request.js initializes redirect as init.redirect ?? 'follow'. Nothing in #startSandbox constrains start.script or start.combined to TERMINAL_FILE.
- **Fix mínimo**: Use redirect: "error" (or manual plus rejection of 3xx) in #get, and validate start.script and start.combined with terminalFile before fetching. If redirects ever have to be supported, validate every hop/final response URL against the same origin and terminal-file rule before reading the body.
- **Teste de regressão**: Run a test server whose valid terminal-plugin path redirects to a second local HTTP server with a sentinel body; the sandbox fetch must be refused and the sentinel must not reach it. Add a TuiStart with an absolute cross-origin script URL and assert startup rejects before any request reaches that origin.

### ~~S04G3R2-005~~ [FIXED `e53e66b49`] — The bootstrap evaluates later code through mutable Object.create, so downloaded code can enable vm's default dynamic-import loader and import node:process

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/chord/src/node/tui/sandbox.ts:245`
- **Modo de falha**: The file header promises that the bootstrap keeps its own references before downloaded code runs and that vm.Script has no dynamic-import callback. Yet line 386 looks up Object.create after downloaded code has run; the first base evaluation at lines 445-446 gives that code both execution time and access to bridge.evaluate. node_modules/@types/node/vm.d.ts declares importModuleDynamically can be...
- **Fix mínimo**: Capture the original Object.create (and preferably String and every other intrinsic used after downloaded code runs) in bootstrap constants before evaluation, for example const objectCreate = Object.create, and use objectCreate(null) in evaluate. Audit the rest of the bootstrap for mutable global/prototype lookups with the same rule; do not rely on replacing Object itself because the global binding/property can also be mutated.
- **Teste de regressão**: Add a sandbox escape test in which base code replaces Object.create with a function returning an object whose importModuleDynamically is vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER (obtained in the host test for comparison), then calls bridge.evaluate with import('node:process'). The test must assert the import still fails with ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING and no real process object is observed.

## Batch G — Bench — integridade das medições (2 findings)

Falha de comando de extensão ignorada pode dar PASS sem evidência; ficheiros do agente sob hidden/ sobrevivem ao hidden-test e podem forçar resultado.

### ~~S09-S1~~ [FIXED `2c32a6fa0`] — Falha do comando de extensão do bench gate é ignorada: look 2 pode dar PASS sem nenhuma repetição extra

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `bench/gate.py:79`
- **Modo de falha**: probe offline probe_gate_extension_failure.py confirmou PASS exit 0 sem runs.ext.jsonl; verificado pelo orquestrador: check=False sem inspeção de returncode
- **Fix mínimo**: usar check=True ou inspecionar returncode e marcar o veredito como erro/INCONCLUSIVE quando a extensão falha
- **Teste de regressão**: teste com comando de extensão que sai não-zero assertando que o gate não emite PASS

### ~~s09-001~~ [FIXED `2c32a6fa0`] — Agent-controlled files under hidden/ survive into the hidden-test run and can force a pass

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `bench/runners.py:723`
- **Modo de falha**: Ran `python3 /tmp/nycode-pente-fino-20261126/agents/s09-bench-scripts/probe_hidden_integrity.py`; output in probe-hidden-integrity.out: passed=true, error=null. All inspected case.json files use `pytest ... hidden` (example bench/suites/plan/plan-discount-bug/case.json).
- **Fix mínimo**: Before copying, remove any existing wd/hidden (or better, copy the final workspace to a verifier area and keep hidden tests outside the agent-visible tree); fail closed if unexpected files remain in the verifier test directory.
- **Teste de regressão**: A zero-cost test with a fake arm that writes hidden/conftest.py overriding pytest exit status must produce passed=false or an error, never passed=true.

## Batch H — Avulsos de high (11 findings)

Findings high sem classe maior: rpc dialog concorrente, OAuth state não validado, allowed-tools nunca levantada, MCP restrictions não expandem, race de claims de tarefas, plugin-skills ignoram cancelamento, plan-mode allowlist ineficaz, devin assembler executa JSON reparado, migration lock symlink, conflito de atalhos em fresh install, revogação de sign-in.

### ~~S02G3R1-001~~ [FIXED `542be5641`] — MCP server-scoped restrictions in subagents never expand because the MCP alias roster is never published

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/mcp/index.ts:386`
- **Modo de falha**: child.ts:147 initializes knownMcpAliases to []; child.ts:177-185 uses it to decide whether a tools list resolves, and child.ts:207-210 uses it for both --tools and --exclude-tools. subagent/index.ts:292-294 only listens for MCP_TOOLS_CHANNEL. mcp/index.ts:417-443 assigns and registers every MCP tool but contains no event publication. `rg -n "nycode:mcp-tools|MCP_TOOLS_CHANNEL" .` in the frozen ...
- **Fix mínimo**: Publish MCP_TOOLS_CHANNEL whenever the MCP roster changes, with one entry per registered tool containing the registered Nycode name and Claude's original `mcp__<server>__<tool>` spelling, including removals/renames; alternatively expose a shared registry API with the same data and have the subagent extension read it at invocation time. Cover initial connection, reconnects, disabled servers and collision/hash-suffixed names.
- **Teste de regressão**: Start a harness MCP server `docs` offering `search`, register an agent with `disallowedTools: mcp__docs`, invoke it, and inspect the child argv or resulting tool roster: `mcp__docs__search` must be excluded. Repeat with `tools: mcp__docs` and assert the launch is accepted and the tool is active. Include a dashed server/tool (`my-server`, `delete-item`) and a server that connects after session start.

### ~~S02R0-001~~ [FIXED `542be5641`] — RPC extension UI: slot único activeDialog descarta requisição concorrente e promise do extension nunca resolve

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/rpc-extension-ui.ts:1`
- **Modo de falha**: Leitura integral do arquivo: um único campo activeDialog sem fila nem rejeição da requisição anterior; contraste com painéis que serializam (ex.: subagent NestedToolCallRunner)
- **Fix mínimo**: Enfileirar requisições ou rejeitar/resolver a anterior com erro 'superseded' antes de abrir a nova
- **Teste de regressão**: Teste com dois requests concorrentes: ambos devem resolver (um respondido, outro rejeitado/enfileirado)

### ~~S02R0-004~~ [FIXED `542be5641`] — custom-provider-anthropic (exemplo) não valida state do OAuth na volta do login

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/custom-provider-anthropic/index.ts:1`
- **Modo de falha**: Referência packages/ai/src/auth/oauth/anthropic.ts L225 valida o state; o exemplo omite
- **Fix mínimo**: Validar o state retornado contra o gerado antes de trocar o código por tokens
- **Teste de regressão**: Login com state adulterado deve falhar

### ~~S02R0-008~~ [FIXED `542be5641`] — slash commands: restrição allowed-tools nunca é levantada quando modelo rejeita antes de sendUserMessage

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/commands/index.ts:1`
- **Modo de falha**: Leitura do fluxo createTurnOverride/liftToolScope em _shared/commands/turn-override.ts: settle condicional; caminho de rejeição não settle
- **Fix mínimo**: Garantir restore em todos os caminhos de saída (try/finally ou settle em rejeição de model)
- **Teste de regressão**: Comando com allowed-tools onde o modelo rejeita: toolset deve voltar ao original

### ~~S02R2-8~~ [FIXED `542be5641`] — Devin assembler executes repaired partial tool JSON instead of marking malformed final arguments

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/devin/wire/assistant.ts:95`
- **Modo de falha**: assistant.ts lines 95-105 and 162-167 use parsePartialToolArguments for both incremental and final parsing; tool-args.ts lines 22-52 documents and implements repair. The ToolCall contract in packages/ai/src/types.ts:454-467 defines argumentsError for invalid complete arguments, and validation.ts consumes it. Node reproduction produced arguments `{command:"echo ok"}` and no argumentsError.
- **Fix mínimo**: Keep tolerant parsing only for streaming previews. On close, parse the accumulated JSON strictly with the shared parseToolCallArguments/streaming-json finish semantics and propagate arguments plus argumentsError unchanged; never repair final bytes.
- **Teste de regressão**: Stream tool args missing a closing quote/brace and assert final ToolCall.arguments is `{}` with argumentsError containing the received text, and that no repaired command is emitted. Also assert valid complete JSON still succeeds.

### ~~S02R3-16~~ [FIXED `542be5641`] — Plan-mode bash allowlist passes destructive find/curl forms while claiming read-only enforcement

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/examples/extensions/plan-mode/utils.ts:5`
- **Modo de falha**: DESTRUCTIVE_PATTERNS has no coverage for find -delete/-exec, curl -o/--output, awk system(), sed e-eval or interpreter wrappers; the safe regexes accept the entire command solely from its first token. This is not merely theoretical shell obfuscation: the two concrete inputs above require no quoting tricks.
- **Fix mínimo**: Treat isSafeCommand as non-authoritative or replace it with a shell-aware parser plus per-command argv validation; at minimum reject find -delete/-exec/-ok, curl output-writing options and every command form that can spawn or evaluate another command.
- **Teste de regressão**: Assert `find . -delete`, `find . -exec true {} +`, `curl -o x URL`, `curl --output x URL` and interpreter/eval forms are blocked, while `find . -maxdepth 1 -type f` and read-only curl stdout fetches remain allowed.

### ~~S02R3-5~~ [FIXED `542be5641`] — Model-invoked forked plugin skills ignore tool cancellation and keep a full-tool subagent running

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/skills-compat/plugin-skills.ts:168`
- **Modo de falha**: Static chain confirmed end to end: plugin-skills.ts drops `_signal`; skills-compat/index.ts has no signal parameter or propagation in runForkedSkill and reaches it synchronously when inlineFork is true; agent-run.ts exposes `signal` precisely for aborting these runs; subagent/index.ts forwards that field into runSingleAgent. The background path intentionally detaches, but the inline tool path i...
- **Fix mínimo**: Thread the tool AbortSignal through plugin_skill execute -> ExpandSkill options -> expandSkillInvocation -> runForkedSkill and include it in the runAgent request. Keep the explicitly backgrounded startForkedSkill detached if that is intended, but not the synchronous inline tool invocation.
- **Teste de regressão**: Register a plugin skill with `context: fork`, invoke it through plugin_skill with a controllable agent runner, abort the execute signal mid-run, and assert runAgent/runSingleAgent observes the same aborted signal and no child work continues.

### ~~S02R4-1~~ [FIXED `542be5641`] — Corrida de claims de tarefas permite dois agentes editarem arquivos sobrepostos

- **Severidade/confiança**: high/high · **Ficheiro**: `packages/coding-agent/src/extensions/subagent/team/tasks.ts:105`
- **Modo de falha**: Reprodução determinística no snapshot com hook em fs.writeFileSync: ao interceptar a gravação de claim-1.json e executar claimTask(t2) antes dela, a chamada aninhada t2 retornou ok:true e a chamada externa t1 também retornou ok:true; listTasks final mostrou [t1,fg-00000001] e [t2,fg-00000002].
- **Fix mínimo**: Depois de gravar o claim, detectar qualquer conflito aberto independentemente do número da tarefa e desempatar por uma ordem total estável: se o claim atual perder para qualquer claim conflitante já gravado, removê-lo; idealmente serializar a seção crítica com um lock de diretório/arquivo ou usar um único arquivo de estado atualizado atomicamente.
- **Teste de regressão**: Teste determinístico que intercepta writeFileSync de claim-1.json, executa integralmente claimTask de t2 antes de gravar claim-1, então permite a gravação; deve falhar hoje e, após o fix, exatamente um dos dois claims deve permanecer/retornar sucesso.

### ~~S05R0-001~~ [FIXED `542be5641`] — The offline migration lock does not cover symlinked spellings of the data directory

- **Severidade/confiança**: high/high · **Ficheiro**: `apps/p2/scripts/migrate-data.ts:67`
- **Modo de falha**: server.ts:186 uses `p2:server:${dataDir}` unchanged; migrate-data.ts:67-76 uses only dataDir and resolve(dataDir); lock.ts:41-48 hashes the supplied name verbatim, so distinct spellings are distinct locks.
- **Fix mínimo**: Canonicalize the data directory with realpathSync/realpath before taking migration locks and include that realpath in the lock names; ideally make the server take the same canonical-data-dir lock at startup so all aliases converge.
- **Teste de regressão**: Create a temporary data directory and a symlink to it, hold `p2:server:<symlink spelling>` with processLock, and assert migrateData({ dataDir: real spelling }) rejects with 'A p2 server runs'. Also cover the reverse spelling order.

### ~~s06-001~~ [FIXED `542be5641`] — Fresh installs get ctrl+o/ctrl+e conflict warnings on every startup and the claude-compat transcript shortcut never registers: the keybindings.json merge that would free those keys is dead code with zero production call sites

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `packages/coding-agent/src/extensions/claude-compat/shortcuts.ts:85`
- **Modo de falha**: /tmp/nycode-pente-fino-20261126/evidence/tui-startup.txt lines 10-16 (captured with the throwaway HOME in evidence/tui-home, which contains no keybindings.json -- verified: find evidence/tui-home shows only settings.json/auth.json/etc). Commands: grep -rn 'mergeKeybindings' --include='*.ts' --include='*.mjs' . (only definition + tests); sed of runner.ts:695-725, shortcuts.ts:81-92, keybindings....
- **Fix mínimo**: Apply the merge once at first run (or when claude-compat first activates): if keybindings.json lacks the claude-compat remaps, write mergeKeybindings(existing) next to the other startup migrations in migrations.ts; alternatively change the built-in defaults so ctrl+o/ctrl+e are not bound when the builtin claude-compat/diagnostico extensions ship in the same product.
- **Teste de regressão**: Boot interactive mode with a throwaway HOME without keybindings.json: assert no '[Extension issues]' shortcut warnings and that pressing ctrl+o opens the transcript viewer; then assert keybindings.json (or the effective config) maps app.tools.expand away from ctrl+o and cursorLineEnd to ['end'].

### ~~s08-p3-signin-reload-revocation~~ [FIXED `542be5641`] — Revoking a sign-in misses every /chord link opened before a sign-in plugin reload

- **Severidade/confiança**: high/confirmed · **Ficheiro**: `apps/p3/plugins/sign-in/sign-ins.ts:75`
- **Modo de falha**: Reproduction run with Node 26.13.1 from /tmp/nycode-pente-fino-20261126/agents/s08-p3/repro-signin-reload-revoke.mjs (log: repro-signin-reload-revoke.log): baseline link closed after revoke: true; apply steps reloaded the server plugin and report.plugins.changed was ['@nycode/p3-sign-in']; pre-reload link closed after post-reload revoke: false; REPRODUCED. The server reported 0 background errors.
- **Fix mínimo**: Make link credential tracking generation-independent (for example in the base HTTP/link-opened infrastructure, keyed by sign-in id) or fail closed by having the outgoing sign-in generation terminate every link it tracked before it is unloaded; clients can then reconnect and reauthenticate. The conservative fail-closed variant is the smallest safe fix, though a generation-independent registry preserves links.
- **Teste de regressão**: End-to-end test modeled on the reproduction: open two owner WebSocket links, prove revoking the first closes it without a reload; edit/apply the sign-in plugin, revoke the second, and assert its socket closes and subsequent calls fail.

## Mediums restantes — tabela compacta por shard

Detalhe completo (evidência/fix/teste) no relatório principal por ID.

| ID | Sev | Ficheiro | Título |
|----|-----|----------|--------|
| ~~`S01-007`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/permissions/guard/rules/read.ts:8` | Credential files in a custom NYCODE_CODING_AGENT_DIR are not protected from Read |
| ~~`S01B0-002`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/package-manager.ts:390` | Package resource discovery recursively follows cyclic directory symlinks without a visited set |
| ~~`S01B0-003`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/session-manager.ts:391` | Cyclic parentId chains in session JSONL hang session traversal and the exported viewer |
| ~~`S01B1-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/core/settings-manager.ts:232` | First concurrent settings writes lock only after the read-modify-write callback, so one writer silently overwr |
| ~~`S01B1-002`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/resource-loader.ts:80` | Malformed package.json in a local extension package crashes resource loading from the dependency-warning colle |
| ~~`S01B1-003`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/model-runtime.ts:250` | NYCODE_OFFLINE=0 or false still disables model catalog networking inside ModelRuntime |
| ~~`S01B1-004`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/core/extensions/loader.ts:474` | MCP namespace validation misses registrations pending in the same extension factory, committing colliding serv |
| ~~`S01G2REC-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/core/tools/renderers/edit.ts:186` | Malformed file: edit-preview paths reject outside the renderer catch path and become fatal unhandled rejection |
| ~~`S01G2REC-002`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/core/cwd-switch/transaction.ts:213` | Rolling back a newly materialized session file after any append leaves the on-disk cwd changed while memory mo |
| ~~`S01G3R0-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/utils/git.ts:188` | parseGitUrl keeps URL fragments and browser path suffixes in the clone URL, so accepted inputs can never be cl |
| ~~`S01R0-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/cli/args.ts:256` | Boolean extension flags swallow the following positional prompt |
| ~~`S01R0-002`~~ [FIXED working tree / Batch 1 overlay] | medium | `packages/coding-agent/src/core/agent-session-runtime.ts:186` | Concurrent session replacements race and double-dispose the live session |
| ~~`S01R0-007`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/bug-report.ts:20` | Bug-report URL redaction leaves Azure SAS signatures intact |
| ~~`S01R0-011`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/core/lifecycle/supervisor.ts:22` | Supervisor treats unsupported --flag=value forms as headless while the CLI ignores them |
| ~~`S01R0-012`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/core/nested-tool-calls.ts:146` | Sequential nested tools run concurrently below an exclusive parent |
| ~~`S01R0-014`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/core/tools/output-accumulator.ts:64` | A full or failing output file crashes the process as an uncaught WriteStream error |
| ~~`S01R0-015`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/utils/exif-orientation.ts:64` | Malformed trailing WebP chunk makes EXIF parsing loop forever |
| ~~`S01R0-016`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/cli/auth-command.ts:96` | Uppercase --min-expiry units are accepted but interpreted as hours |
| ~~`S02B0-001`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/examples/extensions/subagent/index.ts:521` | Subagent example never settles when a descendant inherits stdout/stderr |
| ~~`S02B0-003`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/extensions/plan-mode/index.ts:204` | Plan mode reapplies a stale savedTools snapshot after the user changed the tool loadout |
| ~~`S02B0-004`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/extensions/plan-mode/index.ts:79` | Plan fallback is written to a predictable shared-tmp path with unsafe create semantics |
| ~~`S02B0-005`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/lsp/index.ts:279` | A failed LSP initialize leaves a half-open client that backoff never retries |
| ~~`S02B0-007`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/extensions/plan-mode/utils.ts:125` | Plan-mode bash allowlist misses tree -R, which writes 00Tree.html files |
| ~~`S02G2R1-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/subagent/core/modes.ts:436` | One rejected parallel lane orphans all sibling subagent runs, and surviving workers keep spawning queued tasks |
| ~~`S02G2R2-002`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/examples/extensions/gondolin/index.ts:137` | The replacement find and grep do not respect .gitignore even though the reused tool contracts promise it |
| ~~`S02G2R2-003`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/examples/extensions/gondolin/index.ts:254` | Grep reads every candidate file fully into memory before scanning it |
| ~~`S02G2R2-007`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/examples/extensions/gondolin/index.ts:473` | run_in_background is always unavailable because the extension drops the tool execution context |
| ~~`S02G2R2-010`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/examples/extensions/gondolin/index.ts:137` | The recursive walker follows symlinked directories, so symlink cycles cause exponential scan amplification |
| ~~`S02G2R2-F3`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/examples/extensions/gondolin/index.ts:342` | Gondolin example forwards the entire host shell environment, secrets included, into the sandboxed VM guest |
| ~~`S02G3R0-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/_shared/settings/plugins.ts:279` | O fingerprint da cache de installedPlugins nao cobre o managed-settings.json, entao force-enable/disable de pl |
| ~~`S02G3R1-002`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/subagent/registry/agents.ts:325` | Exact Claude MCP tool names are treated as server prefixes and fail to translate to Nycode's sanitized names |
| ~~`S02G3R1-003`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/subagent/registry/agents.ts:390` | Agent discovery follows symlinked markdown files and can block forever on unbounded special files |
| ~~`S02G3R2-001`~~ [FIXED `12ec167c2`] | medium | `packages/coding-agent/src/extensions/skills-compat/index.ts:232` | Direct .md file skills are registered and invocable but never dynamically expanded because findClaudeSkill onl |
| ~~`S02G3R3-002`~~ [FIXED working tree / Batch 1 overlay] | medium | `packages/coding-agent/src/extensions/subagent/fleet/background.ts:429` | A background child killed by an external signal (OOM, kill -9) is recorded as a successful run: exitCode colla |
| ~~`S02R0-005`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/examples/extensions/custom-provider-anthropic/index.ts:1` | custom-provider-anthropic: handler message_delta zera usage de input/cache tokens |
| ~~`S02R0-006`~~ [FIXED `12ec167c2`] | medium | `packages/coding-agent/src/extensions/git-checkpoint/index.ts:1` | git-checkpoint: prompts follow-up/steering não geram snapshot; session_before_fork faz checkout -f sem preserv |
| ~~`S02R0-007`~~ [FIXED `12ec167c2`] | medium | `packages/coding-agent/src/extensions/context-imports/index.ts:1` | context-imports: memo de expansão não invalida com CLAUDE.md/rules novos dentro de subdir .claude de --add-dir |
| ~~`S02R1-11`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/extensions/code-blocks/blocks.ts:178` | Code-block copy ids are collision-prone FNV-1a hashes, so a click can copy a different block |
| ~~`S02R1-13`~~ [FIXED `12ec167c2`] | medium | `packages/coding-agent/src/extensions/travar-modelos/index.ts:225` | Model-lock shell filter is bypassed by environment clearing or variable-name construction |
| ~~`S02R1-17`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/examples/extensions/todo.ts:114` | Example todo snapshots are shallow, so toggles rewrite earlier branch history |
| ~~`S02R1-5`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/extensions/subagent/fleet/source.ts:41` | Subagent stop can never kill the process tree on Windows |
| ~~`S02R2-1`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/extensions/_shared/rules/path-rules.ts:184` | Read/Edit path rules reinterpret glob metacharacters in cwd, home, or projectRoot, denying the real directory and m |
| ~~`S02R3-13`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/extensions/_shared/project/project-root.ts:83` | Worktree detection reads attacker-controlled .git/gitdir files without a size bound |
| ~~`S02R3-17`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/resources/ralph-loop/hooks/stop-hook.sh:140` | Ralph stop hook accepts a bare completion phrase even when the required promise tags are absent |
| ~~`S02R3-3`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/run/shell.ts:173` | startShell leaves a phantom running registry entry when opening the log file fails |
| ~~`S02R3-6`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/extensions/_shared/model/model-complete.ts:181` | completeText returns truncated length-limited answers despite promising never to return partial text |
| ~~`S02R3-7`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/resources/ralph-loop/scripts/setup-ralph-loop.sh:135` | Ralph completion promises with repeated or edge whitespace can never match the hook's normalized comparison |
| ~~`S02R3-8`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/resources/ralph-loop/scripts/setup-ralph-loop.sh:131` | Starting a second Ralph loop silently overwrites the shared project state and ends the first session's loop |
| ~~`S02R4-4`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/extensions/run/detect.ts:142` | Saída do processo em background pode falsificar o marcador de pid do run |
| ~~`S02R4-6`~~ [FIXED `9b3008773`] | medium | `packages/coding-agent/examples/extensions/subagent/agents.ts:116` | Descoberta de agents do exemplo sobe fora do repositório e aceita .nycode/agents de ancestrais arbitrários |
| ~~`S03B0-001`~~ [FIXED `4836b205a`] | medium | `packages/ai/src/api/openai-codex-responses.ts:867` | Codex SSE parsing does not recognize CRLF event boundaries |
| ~~`S03B0-002`~~ [FIXED `d54842e06` + working tree / Batch 1 overlay] | medium | `packages/ai/src/api/openai-codex-responses.ts:1674` | Codex JWT decoding copies treat base64url payloads as base64 in both API account extraction and OAuth login/re |
| ~~`S03B0-003`~~ [FIXED `f3e3432f9`] | medium | `packages/schema/src/coerce.ts:168` | Coercion ignores draft-2020-12 keywords sibling to $ref |
| ~~`S03G3R1-001`~~ [FIXED `4836b205a`] | medium | `packages/schema/src/explain.ts:80` | errors() throws instead of reporting a const/enum mismatch when the literal contains a bigint |
| ~~`S03G3R1-002`~~ [FIXED `f3e3432f9`] | medium | `packages/schema/src/explain.ts:341` | Every unevaluated-schema error explanation leaks a freshly compiled schema copy in the validator's annotating  |
| ~~`S03R0-001`~~ [FIXED `f3e3432f9`] | medium | `packages/ai/src/api/google-vertex.ts:129` | Google streaming coalesces signed thought/text parts that must remain separate |
| ~~`S03R0-003`~~ [FIXED `f3e3432f9`] | medium | `packages/env/src/ssh.ts:311` | An empty or relative remote HOME makes daemon deployment escape the user's home |
| ~~`S03R0-004`~~ [FIXED `f3e3432f9`] | medium | `packages/env/src/ssh.ts:477` | cmd.exe daemon launch leaves metacharacters in the home path unquoted |
| ~~`S04B2-002`~~ [FALSIFIED `f3e3432f9`] | medium | `packages/chord/src/store/expression.ts:241` | replacePrefix drops UTF-16 units in the JavaScript evaluator but code points in SQLite |
| ~~`S04G3R2-002`~~ [FIXED `bd84331d0`] | medium | `packages/chord/src/node/tui/launcher.ts:302` | Duplicate or stale socket ids overwrite live WebSockets while their events still feed the sandbox, bypassing t |
| ~~`S04G3R2-003`~~ [FIXED `bd84331d0`] | medium | `packages/chord/src/node/tui/launcher.ts:223` | Outdated-driven restarts are neither serialized nor cancelled, so sandboxes can be started after finish and co |
| ~~`S04G3R2-004`~~ [FIXED `12ec167c2`] | medium | `packages/chord/src/node/tui/launcher.ts:286` | Terminal output writes ignore backpressure, letting sandbox frames accumulate without bound in the launcher's  |
| ~~`S04R0-001`~~ [FIXED `f3e3432f9`] | medium | `packages/chord/src/store/host-data.ts:223` | Host-archive document values are never validated as JSON, so an import can persist a document with no base rev |
| ~~`S04R2-1`~~ [FIXED `f3e3432f9`] | medium | `packages/chord/src/host/route-admission.ts:121` | Route-admission decisions can be shared across distinct principal/address pairs because the composite key is a |
| `S04R2-2` [ADIADO: quebra fingerprint/schema-switch.test.ts] | medium | `packages/chord/src/contracts/schema.ts:141` | map() schemas do not validate values under keys containing line terminators |
| ~~`S04R2-4`~~ [FIXED `f3e3432f9`] | medium | `packages/chord/src/documents/persistence.ts:105` | Host-keyed document records are accepted even when host differs from the document key, violating the ownership |
| ~~`S04R3-2`~~ [FALSIFIED `4836b205a`] | medium | `packages/durable/src/harness/partial-changes.ts:167` | Streamed tool-call arguments named `__proto__` corrupt the committed arguments object instead of becoming JSON m |
| ~~`S04R4-2`~~ [FIXED `f3e3432f9`] | medium | `packages/durable/src/images/fit.ts:39` | Animated PNGs are passed through unchanged despite being classified as unsupported |
| ~~`S04R4-4`~~ [FIXED `f3e3432f9`] | medium | `packages/chord/src/node/app/layout.ts:94` | workerDirectory uses the host kind as a raw path component, so valid dot-segment kinds escape workers/ |
| ~~`S05B0-002`~~ [FIXED `bd84331d0`] | medium | `apps/p2/plugins/discord/relay.ts:466` | Discord pending replies are discarded even when posting the answer fails |
| ~~`S05B1-001`~~ [FIXED `12ec167c2`] | medium | `apps/p2/plugins/mcp/server.ts:274` | Local subagent locations are omitted from MCP work environments |
| ~~`S05B1-003`~~ [FIXED `f3e3432f9`] | medium | `apps/p2/plugins/discord/worker.ts:300` | Discord attachment downloads bypass the size cap in the final partial chunk |
| ~~`S05B1-005`~~ [FIXED `bd84331d0`] | medium | `apps/p2/plugins/prompt/worker.ts:338` | Prompt expansion can run before the first prompt-resource load |
| ~~`S05B1-006`~~ [FIXED `f3e3432f9`] | medium | `apps/p2/plugins/prompt/worker.ts:348` | Locked sessions can still list and expand global skills and prompt templates |
| ~~`S05B1-011`~~ [FIXED `bd84331d0`] | medium | `apps/p2/plugins/mcp/sign-in.ts:225` | MCP sign-out can be undone by an in-flight OAuth completion |
| ~~`S05G3R0-001`~~ [FIXED `12ec167c2`] | medium | `apps/p2/plugins/search/server.ts:51` | Unread-answer markers regress across a server restart for sessions whose latest answers are in /tree branches |
| ~~`S05R0-002`~~ [FIXED `f3e3432f9`] | medium | `apps/p2/plugins/mcp/worker.ts:248` | The project mcp.json size cap is enforced only after the whole file is buffered |
| ~~`S05R0-005`~~ [FIXED `bd84331d0`] | medium | `apps/p2/plugins/discord/fleet.ts:166` | Fleet discord.json saves are not serialized: concurrent mutations share one temp path and the last rename can  |
| ~~`S05R0-006`~~ [FIXED `f3e3432f9`] | medium | `apps/p2/plugins/artifacts/server.ts:208` | Artifact copy failures in session clone are swallowed, defeating the designed failCopy propagation |
| ~~`S05R2-3`~~ [FIXED `12ec167c2`] | medium | `apps/p2/src/runtime/shell.ts:81` | shellTail re-encodes a long Unicode tail once per trimmed UTF-16 unit |
| ~~`S05R2-4`~~ [FALSIFIED `12ec167c2`] | medium | `apps/p2/plugins/backup/worker.ts:22-39` | Session backup workers that start before the target signs in never begin backing up |
| ~~`S06G2R0-001`~~ [FIXED working tree / Batch 1 overlay] | medium | `packages/tui/src/components/editor.ts:173` | wordWrapLine recurses infinitely on a width-2 grapheme when maxWidth is 1, crashing render with RangeError |
| ~~`S06G2R0-003`~~ [FIXED working tree / Batch 1 overlay] | medium | `packages/tui/src/components/editor.ts:1498` | Duplicated paste marker plus one backspace silently drops the pasted content from the submission |
| ~~`S06G2R1-001`~~ [FIXED `12ec167c2`] | medium | `packages/tui/src/tui-alt-screen.ts:1743` | Overlay taller than the terminal in fullscreen shifts all base content up and misaligns every layout-space mou |
| ~~`S06G2R2-001`~~ [FIXED `f5cdf8387`] | medium | `packages/tui/src/tui.ts:1173` | A render requested while the TUI is stopped latches renderRequested and suppresses the restart render |
| ~~`S06G2R2-002`~~ [FIXED `f5cdf8387`] | medium | `packages/tui/src/tui.ts:329` | hideOverlay() removes the last created overlay rather than the visual topmost overlay |
| ~~`S06G2R2-003`~~ [FIXED `f5cdf8387`] | medium | `packages/tui/src/tui.ts:322` | setHidden(false) can focus an overlay after its handle was permanently hidden |
| ~~`S06G3R1-001`~~ [FIXED `f5cdf8387`] | medium | `packages/tui/src/latex.ts:21` | The fork rename rewrote the SYMBOLS keys pi/Pi to nycode/Nycode, so \pi and \Pi make every formula fail to ren |
| ~~`S06G3R1-002`~~ [FIXED `f5cdf8387`] | medium | `packages/tui/src/latex.ts:818` | Layout markers inside operator limits are never expanded: display-mode \sum_{i=1}^{2^{N}} emits raw PUA bytes, |
| ~~`S06R1-1`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/modes/interactive/mode-actions/selectors.ts:35` | Compaction queue replay is not atomic: a slow follow-up survives the rollback and is duplicated |
| ~~`S06R1-2`~~ [FIXED `bd84331d0`] | medium | `packages/coding-agent/src/modes/rpc/rpc-client.ts:195` | RpcClient.promptAndWait always times out for prompts whose disposition is handled |
| ~~`S06R1-3`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/modes/interactive/mode-actions/events.ts:74` | A second auto-retry attempt captures the retry Escape handler itself and never restores the main handler |
| ~~`S06R1-6`~~ [FIXED `d54842e06`] | medium | `packages/coding-agent/src/modes/interactive/mode-actions/session-selectors.ts:403` | Session rename turns ordinary write failures into fatal unhandled rejections |
| ~~`S06R1-8`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/modes/interactive/components/scoped-models-selector.ts:242` | Reordering a filtered scoped model drives selectedIndex negative and crashes the selector render |
| ~~`S06R2-2`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/modes/interactive/mode/helpers.ts:192` | An unvalidated session id is printed raw and unquoted in the copyable resume shell command |
| ~~`S06R2-3`~~ [FIXED `4836b205a`] | medium | `packages/coding-agent/src/modes/interactive/components/login-dialog.ts:149` | Device-flow user_code is rendered unsanitized, letting the authorization server inject terminal control sequen |
| ~~`S07G2R0-001`~~ [FIXED `9b3008773`] | medium | `apps/p2/src/web/style.css:486` | The closed phone drawer remains in keyboard and assistive-technology navigation |
| ~~`S07G3R1-001`~~ [FIXED `9b3008773`] | medium | `apps/p2/plugins/workspace/Workspace.tsx:325` | Sending review comments filters a stale snapshot: comments added, edited or deleted while the send is in fligh |
| ~~`S07G3R1-002`~~ [FIXED `9b3008773`] | medium | `apps/p2/plugins/workspace/Workspace.tsx:392` | The Refresh button cannot refetch: load() serves fresh cache entries without a request, so when the watch miss |
| ~~`S07R0-003`~~ [FIXED `12ec167c2`] | medium | `apps/p2/src/tui/theme/system-theme.ts:505` | System theme panels can remain in the impossible mid-luminance range, so body text falls well below the promis |
| ~~`S07R0-004`~~ [FIXED working tree / Batch 1 overlay] | medium | `apps/p2/plugins/voice/web.tsx:301` | A failed microphone start still enables VoiceMode, and the error state offers no way to switch it back off |
| ~~`S07R0-005`~~ [FIXED working tree / Batch 1 overlay] | medium | `apps/p2/plugins/voice/web.tsx:272` | Voice choices made outside a conversation drive synthesis but are never persisted, so the language prompt and  |
| ~~`S07R1-1`~~ [FIXED `9b3008773`] | medium | `apps/p2/src/web/transcript.ts:317` | Repeated tool-call ids make the web transcript attach a later round's result to an earlier tool card |
| ~~`S07R1-2`~~ [FIXED `9b3008773`] | medium | `apps/p2/plugins/discord/LinkSheet.tsx:307` | The linked Discord access form can save unloaded defaults over the real wake/lock state and drops edits made w |
| ~~`S07R1-5`~~ [FIXED `12ec167c2`] | medium | `apps/p2/src/tui/components/transcript.ts:480` | The TUI transcript retriggers a no-op load-earlier render loop whenever the viewport is at the top |
| ~~`S07R3-6`~~ [FIXED `9b3008773`] | medium | `apps/p2/plugins/envs/SecretsSection.tsx:20` | SecretsSection keeps one sandbox's secret list and edit draft when the panel switches to another sandbox |
| `S07R3-8` [BLOQUEADO LINUX: macOS Swift (`swiftc` indisponível)] | medium | `apps/p2-mac/Sources/P2Mac/NycodeWindowController.swift:135` | The selected brain's page stays alive after that brain is signed out or unshared |
| ~~`S09-S2`~~ [FIXED `bd84331d0`] | medium | `bench/runners.py:606` | Budget por caso/rodada é calculado mas não passado aos braços pi/nycode |
| ~~`S09-S3`~~ [FIXED `4836b205a`] | medium | `scripts/tool-stats.ts:151` | scripts/tool-stats.ts embute JSON de sessões em <script> sem escapar </script> (XSS no relatório HTML) |
| ~~`S09R0-1`~~ [FIXED `9b3008773`] | medium | `scripts/profile-coding-agent-node.mjs:396` | TUI startup_time_ms inclui espera fixa de 150 ms e teardown depois do primeiro estado utilizável |
| ~~`S09R0-2`~~ [FIXED `12ec167c2`] | medium | `bench/tools/gate_sim.py:294` | gate_sim neutraliza segurança removendo a flag que o próprio gate usa no controle do look 2 |
| ~~`S09R0-3`~~ [FIXED `12ec167c2`] | medium | `scripts/session-transcripts.ts:196` | session-transcripts agrega summaries velhos porque reutiliza nomes fixos e nunca limpa/valida o diretório |
| ~~`S09R0-4`~~ [FIXED `4836b205a`] | medium | `scripts/session-transcripts.ts:89` | session-transcripts imprime texto, paths e stderr controlados pelo subagente sem sanitização de terminal |
| ~~`S09R0-5`~~ [FIXED `12ec167c2`] | medium | `scripts/session-context-stats.mjs:108` | session-context-stats nunca extrai contextWindow porque procura um formato inline que models.generated.ts não  |
| ~~`S09R0-6`~~ [FIXED `12ec167c2`] | medium | `scripts/session-context-stats.mjs:235` | session-context-stats atribui todo o pico de tokens ao último modelo da sessão e usa o contextWindow errado ap |
| ~~`S09R1-001`~~ [FIXED `12ec167c2`] | medium | `scripts/cost.ts:72` | cost.ts usa a data de criação do arquivo como único filtro temporal e mede o período errado |
| ~~`S09R1-003`~~ [FIXED `12ec167c2`] | medium | `scripts/cost.ts:89` | cost.ts omite todo o custo persistido em entries `type: "usage"` (cache warming) |
| ~~`S09R1-004`~~ [FIXED `bd84331d0`] | medium | `scripts/check-runtime-deps.mjs:78` | check-runtime-deps não vê dependências carregadas via alias de createRequire |
| ~~`S09R1-005`~~ [FIXED `f3e3432f9`] | medium | `scripts/check-lockfile-commit.mjs:50` | Gate do lockfile aceita nova dependência externa quando só a entrada do workspace muda |
| ~~`S09R1-006`~~ [FIXED `9b3008773`] | medium | `bench/metrics/classify.py:22` | classify.py inverte negações em claims de teste e também cancela conclusões válidas |
| ~~`S09R1-011`~~ [FIXED `9b3008773`] | medium | `scripts/harness/ui-gates/nycode-ui-final-gate.sh:20` | Gate final de UI usa git status como proxy de conteúdo e não vê alterações em arquivos já sujos |
| ~~`T01R17-2`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/test/session-manager/migration.test.ts:4` | O teste de migração de sessões não exercita a conversão de compaction.firstKeptEntryIndex para firstKeptEntryI |
| ~~`T01R17-6`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/test/export-html-xss.test.ts:4` | A suíte de XSS do export HTML só faz regex no template e nunca renderiza um payload malicioso |
| ~~`T01R17-8`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/test/harness/subagent/project-agent-gate.test.ts:20` | O gate de project agents nunca testa a recusa do usuário no prompt de confirmação |
| ~~`T01R6-1`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/test/suite/regressions/5943-session-start-notify.test.ts:53` | Os testes de reload da regressão #5943 usam um contexto incompleto e passam pelo catch de erro sem exercitar o |
| ~~`T01R6-2`~~ [FIXED `9b93bc2d6`] | medium | `packages/coding-agent/test/test-harness.ts:289` | O faux stream do harness legado ignora AbortSignal e completa respostas atrasadas mesmo quando o caller cancel |
| ~~`T03R4-1`~~ [FIXED `9b93bc2d6`] | medium | `packages/ai/test/abort.test.ts:30` | testAbortSignal retorna no primeiro evento pós-abort: as assertions do resultado abortado e todo o follow-up s |
| ~~`T03R6-1`~~ [FIXED `9b93bc2d6`] | medium | `packages/ai/test/anthropic-tool-name-normalization.test.ts:7` | Contratos de adapters de tool calling/imagens são testados através de APIs e modelos vivos |
| ~~`T05R6-5`~~ [FIXED `9b93bc2d6`] | medium | `apps/p2/test/p2/worker-base.test.ts:28` | worker-base usa regex que não reconhece imports minificados, tornando parciais as provas sobre o grafo estátic |
| ~~`T09R0-2`~~ [FIXED `9b93bc2d6`] | medium | `bench/tests/test_cli.py:493` | O fluxo paralelo de execute é testado só no caminho feliz, sem budget compartilhado nem erro concorrente |
| ~~`T09R0-3`~~ [FIXED `9b93bc2d6`] | medium | `bench/tests/harbor/test_nycode_agent.py:27` | O stub de Harbor Pi reimplementa o comando que a integração real deveria fornecer |
| ~~`T09R0-4`~~ [FIXED `9b93bc2d6`] | medium | `scripts/preview-packages.test.mjs:81` | publish nunca é testado com um artifact malicioso/inválido apesar da fronteira não confiável |
| ~~`s02-001`~~ [FIXED `f5cdf8387`] | medium | `packages/coding-agent/src/extensions/hooks/runners.ts:337` | HTTP hook response cap is applied only after the whole body is buffered |
| ~~`s03-001`~~ [FIXED `4836b205a`] | medium | `packages/ai/src/auth/resolve.ts:95` | Provider-scoped empty environment overrides are ignored, so ambient process.env values win |
| ~~`s03-002`~~ [FIXED `4836b205a`] | medium | `packages/mcp/src/oauth/flow.ts:199` | OAuth authorization and registration endpoints may be cleartext non-loopback HTTP |
| ~~`s04-001`~~ [FIXED `f3e3432f9`] | medium | `packages/chord/src/node/http/file.ts:33` | fileResponse root confinement is a check-then-open symlink race |
| ~~`s05-p2-backend-001`~~ [FIXED `f3e3432f9`] | medium | `apps/p2/plugins/sharing/store.ts:24` | ShareStore reads only the first 1,000 grants, so archive revocation and large-grant principals are truncated |
| ~~`s07-p2-visual-chat-draft-claim-loss`~~ [FIXED `9b3008773`] | medium | `apps/p2/plugins/chat/web.tsx:835` | A failed restored-draft claim is swallowed once, so withdrawn composer text can be lost or never restored |
| ~~`s07-p2-visual-term-attach-race`~~ [FIXED `9b3008773`] | medium | `apps/p2/plugins/terminals/Terminal.tsx:126` | Terminal attach events are reordered by the asynchronous WASM load, resurrect closed terminals and leak termin |
| ~~`s08-p3-runner-close-start-race`~~ [FIXED `f3e3432f9`] | medium | `apps/p3/plugins/runner/local-runner.ts:23` | LocalRunner.close can return before a queued start forks a new worker |
| ~~`s09-002`~~ [FIXED `f3e3432f9`] | medium | `bench/runners.py:668` | Agent timeout kills only the direct process; descendant commands keep running after the workspace is deleted |
| ~~`s09-003`~~ [FIXED `9b3008773`] | medium | `bench/arms/nycode:18` | The Nycode stage build has no lock, so concurrent rounds run npm ci/build in the same checkout simultaneously |
| ~~`s09-004`~~ [FIXED `9b3008773`] | medium | `scripts/ci/changed-files.sh:16` | Changed-file enumeration is text-line based, so filenames git C-quotes (for example containing newline) are in |

## Lows restantes — tabela compacta

| ID | Sev | Ficheiro | Título |
|----|-----|----------|--------|
| ~~`S01F-002`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/remote-catalog-provider.ts:168` | remote-catalog 404/501 persiste limpeza mas não atualiza dynamicModels no processo corrente — catálogo removid |
| ~~`S01F-003`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/remote-catalog-provider.ts:37` | parseCatalog aceita qualquer objeto com id e faz cast para AnyModel sem validar shape obrigatório; entry malfo |
| `S01F-004` [ADIADO: contrato público de extensões (Adiados)] | low | `packages/coding-agent/src/modes/rpc/rpc-mode.ts:259` | editor() sem timeout nem abort: cliente conectado que nunca responde acumula promises pendentes indefinidament |
| ~~`S01R0-003`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/coding-agent/src/core/agent-session-runtime.ts:389` | A failed import leaves the copied malformed session file behind |
| ~~`S01R0-004`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/compaction/branch-summarization.ts:163` | Branch summaries drop file operations made through nested tool calls |
| ~~`S01R0-005`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/utils/tools-manager.ts:266` | Concurrent installs of the same managed tool corrupt each other |
| ~~`S01R0-006`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/footer-data-provider.ts:169` | An in-flight branch refresh can overwrite the branch after cwd changes |
| ~~`S01R0-008`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/bug-report.ts:66` | Bug reports collect `PI_*` variable names instead of `NYCODE_*` variable names |
| ~~`S01R0-009`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/tools/find.ts:279` | Find strips trailing spaces from valid filenames |
| ~~`S01R0-010`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/export-html/index.ts:143` | Export HTML corrupts embedded JavaScript containing replacement metacharacters |
| ~~`S01R0-013`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/nested-tool-calls.ts:55` | Non-JSON nested arguments throw before validation instead of returning isError |
| ~~`S01R0-017`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/scripts/migrate-sessions.sh:10` | migrate-sessions.sh exits after the first migrated or skipped file under set -e |
| ~~`S01R1-1`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/cli/initial-message.ts:27` | buildInitialMessage concatenates stdin, file text and the CLI message with no separator, mangling the prompt w |
| ~~`S02B0-002`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/tic-tac-toe.ts:627` | Tic-tac-toe reconstruction ignores the saved entries containing human moves |
| ~~`S02B0-006`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/memory/index.ts:328` | Memory index prompt cap is bypassed by one line larger than 25 KB |
| ~~`S02B0-008`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/plan-mode/section.ts:136` | PlanSection refresh forgets a todo-list origin and relabels it as a plan |
| ~~`S02F-GONDOLIN-LEAK`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/gondolin/index.ts:376` | gondolin: session_shutdown durante boot de VM.create perde a VM — reassinalização incondicional sem token de g |
| ~~`S02F-PRESET-INJ`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/preset.ts:138` | preset example renderiza names/provider/model de presets.json project-local sem sanitização em notify/select — |
| ~~`S02G2R1-002`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/ui-visual/tools/builtin.ts:285` | ls entries whose names are bracketed (e.g. [foo]) are excluded from the result count, which can read 'nenhum r |
| ~~`S02G2R1-003`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/ui-visual/tools/builtin.ts:300` | The read header counts the trailing blank line and the bracketed truncation notice as file lines (N+2 for a tr |
| ~~`S02G2R1-004`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/ui-visual/tools/base.ts:160` | Read offset/limit meta in the header shows end = offset+limit, one past the real inclusive end line (off-by-on |
| ~~`S02G2R1-S1-F`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/coding-agent/src/extensions/subagent/fleet/background.ts:295` | Background subagent startup leaks its prompt file and worktree when session temp-dir creation throws |
| ~~`S02G2R2-004`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/gondolin/index.ts:260` | A trailing newline is treated as an extra empty line and can produce a false grep match |
| ~~`S02G2R2-005`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/gondolin/index.ts:212` | Fractional grep context values generate fractional line numbers and empty phantom context rows |
| ~~`S02G2R2-006`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/gondolin/index.ts:268` | Exactly reaching the grep match limit is reported as truncation and drops trailing context |
| ~~`S02G2R2-008`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/gondolin/index.ts:180` | Find results for an absolute host search path are relativized against the wrong filesystem namespace |
| ~~`S02G2R2-009`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/gondolin/index.ts:74` | toGuestPath trims valid trailing whitespace from file names |
| ~~`S02G3R0-002`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/_shared/settings/plugins.ts:364` | pluginStates diverge de pluginEnabled quando as chaves qualified e bare ficam em fontes diferentes — /claude-p |
| ~~`S02G3R0-003`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/_shared/settings/plugins.ts:80` | O fallback de selecao de versao ordena diretorios nomeados por sha de forma arbitraria — sha com digitos inici |
| ~~`S02G3R2-002`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/skills-compat/index.ts:83` | Flat .md skill naming mismatch: the extension dedupes and shadows by file basename while Nycode's loader names |
| ~~`S02G3R3-001`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/coding-agent/src/extensions/subagent/fleet/background.ts:429` | Async spawn failure (ENOENT) is overwritten by the later 'close' event: exit code becomes -2 and the only diag |
| ~~`S02G3R3-003`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/coding-agent/src/extensions/subagent/fleet/background.ts:226` | resumeBackgroundRun enforces only the registry cap, ignoring auto-detached batch slots, so the documented shar |
| ~~`S02G3R3-004`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/ui-visual/sub/chips.ts:246` | Agent names are rendered to the terminal unsanitized in two of chips.ts' three name paths, letting OSC/DCS/con |
| ~~`S02R0-010`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/questionnaire.ts:104` | questionnaire example: ids de pergunta duplicados sobrescrevem respostas silenciosamente |
| ~~`S02R0-012`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/preset.ts:282` | preset example: limpar preset restaurado de sessão sobrescreve tools ativas com default hardcoded de 4 |
| ~~`S02R0-013`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/preset.ts:168` | preset example: preset.tools como string no JSON explode com TypeError ao aplicar |
| ~~`S02R0-014`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/plan-mode/index.ts:348` | plan-mode example: flag --plan é derrotada pelo estado persistido ao resumir sessão |
| ~~`S02R0-015`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/plan-mode/index.ts:172` | plan-mode example: filtro de contexto descarta mensagens genuínas do usuário que contenham '[PLAN MODE ACTIVE] |
| ~~`S02R0-017`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/run/section.ts:363` | Run-section filter silently rejects pasted text and astral characters |
| ~~`S02R0-018`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/claude-compat/matrix.ts:110` | Compat matrix falsely claims Nycode has no /doctor and points at a nonexistent resources/bin/doctor |
| ~~`S02R0-S02-F`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/space-invaders.ts:537` | space-invaders restores session state through an unchecked cast and can crash the process in its timer |
| ~~`S02R1-12`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/ui-visual/icons.ts:280` | User-message wrapping toggles code-fence state on any fence marker, so differently fenced code is wrapped |
| ~~`S02R1-14`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/_shared/settings/cli-settings.ts:188` | Merged CLI MCP configs lose a valid server named `__proto__` |
| ~~`S02R1-3`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/mcp/resources.ts:169` | MCP resource tools trim opaque cursors and exact server names, making valid values unreachable |
| ~~`S02R1-6`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/snake.ts:214` | Snake crashes in narrow terminals because negative repeat counts are not clamped |
| ~~`S02R1-7`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/snake.ts:43` | Snake hangs forever when the snake fills the board because spawnFood has no win/overflow exit |
| ~~`S02R1-9`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/comandos/catalog.ts:63` | todos-widget arguments are catalogued as comma-bearing slash-command aliases |
| ~~`S02R2-11`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/git-checkpoint/checkpoints.ts:62` | Checkpoint baseline parser breaks on filenames starting with \x01, misattributing sibling files to fabricated  |
| ~~`S02R2-4`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/plan-mode/render/done-view.ts:37` | Done-tag renderer toggles fence state on any fence marker, so tags inside a differently fenced code block are  |
| ~~`S02R2-7`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/question/view.ts:263` | Question multi-select rendering cannot distinguish comma-containing labels and marks options the user did not  |
| ~~`S02R3-10`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/claude-compat/lifecycle/targets.ts:141` | terminal-setup misreads a later Shift+Enter collision as already configured |
| ~~`S02R3-12`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/summarize.ts:181` | summarize example treats provider errors and truncated completions as successful summaries |
| ~~`S02R3-18`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/handoff.ts:127` | handoff treats provider errors and truncated generations as a usable handoff prompt |
| ~~`S02R4-2`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/up-dequeue/index.ts:15` | Fila reescrita suprime qualquer linha de saída que comece com ' ↳ ' |
| ~~`S02R4-3`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/claude-compat/vim/host.ts:78` | Backspace repetido pelo Vim no início do texto apaga o primeiro caractere |
| ~~`S02R4-5`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/ui-visual/motion/marcas.ts:60` | urlArquivo não escapa '?' e gera file URI apontando para outro caminho |
| ~~`S02R4-7`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/subagent/agents.ts:80` | Um frontmatter YAML inválido aborta toda a descoberta de agents do exemplo |
| ~~`S02R4-8`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/subagent/render/render.ts:44` | shortenPath do transcript confunde prefixo textual com diretório home |
| ~~`S02R4-9`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/syntax-check/index.ts:120` | syntax-check retém o arquivo inteiro quando a tool é bloqueada depois do handler tool_call |
| ~~`S02R6-1`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/inline-bash.ts:71` | Inline bash expansion corrupts command output containing dollar replacement metacharacters |
| ~~`S02R6-2`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/devin/auth/jwt.ts:66` | Aborting the first shared Devin JWT mint fails every concurrent independent caller |
| ~~`S02R7-1`~~ [FIXED `a1f0edad2`] | low | `packages/coding-agent/examples/extensions/file-trigger.ts:18` | file-trigger example crashes its session_start handler when the trigger file does not exist yet |
| ~~`S03F-001`~~ [FIXED `49b11cf02`] | low | `packages/mcp/src/client.ts:148` | validateCallToolResult aceita content blocks malformados de tools/call; consumidores lançam TypeError obscuros |
| ~~`S03G3R0-F4`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/ai/src/auth/oauth/openai-codex.ts:135` | Refresh token hard-required in refresh responses though RFC 6749 allows omission |
| ~~`S03G3R1-003`~~ [FIXED `49b11cf02`] | low | `packages/schema/src/explain.ts:216` | A legacy dependencies entry hides dependentRequired for the same property, losing the actual validation error |
| ~~`S03R0-002`~~ [FIXED `49b11cf02`] | low | `packages/env/daemon/src/sys/unix.rs:88` | Unix daemon reports an empty home when HOME is unset instead of using the passwd fallback |
| ~~`S03R0-005`~~ [FIXED `49b11cf02`] | low | `packages/env/src/ssh.ts:417` | Concurrent daemon deployments can delete each other's verified binary |
| ~~`S03R0-006`~~ [FIXED `49b11cf02`] | low | `packages/ai/src/api/nycode-messages.ts:294` | nycode-messages rejects conforming SSE events with multi-line data or CR-only line endings |
| ~~`S03R0-007`~~ [FIXED `49b11cf02`] | low | `packages/ai/src/api/llama-cpp-classify.ts:246` | llama.cpp classifier never retries network-level fetch failures |
| ~~`S03R1-1`~~ [FIXED `49b11cf02`] | low | `packages/evals/docker/entrypoint.ts:10` | Eval entrypoint crashes when the host user is root (UID 0) |
| ~~`S04B2-001`~~ [FIXED `9a0f2de87`] | low | `packages/durable/src/storage/sqlite/storage.ts:80` | Descending SQLite scans omit a record whose id is Number.MAX_SAFE_INTEGER |
| `S04F-DIFFBASE` [ADIADO: Carry-over slices.md do Chord (Adiados)] | low | `packages/chord/src/host/reference-source.ts:177` | ReferenceSource.bind() computa o diff do move contra o valor CORRENTE do membro, não contra o último entregue  |
| `S04F-GIVENQUERY-BATCH` [ADIADO: Carry-over slices.md do Chord (Adiados)] | low | `packages/chord/src/host/reference.ts:413` | GivenQuery documenta move callbacks "after the batch" mas #toldOfInstance executa moved() sincronamente dentro |
| ~~`S04F-TOCTOU`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/node/http/file.ts:1` | fileResponse stat-before-open: Content-Length pode descrever arquivo substituído — download truncado/corrompid |
| ~~`S04G3R0T-001`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/contracts/evolve.ts:250` | JavaScript evolution of a remote contract can add invisible keyed members because Draft never checks the contr |
| ~~`S04R0-002`~~ [FIXED `9a0f2de87`] | low | `packages/durable/src/tools/edit-diff.ts:197` | A unique exact edit can be rejected as duplicate because occurrence counting always uses fuzzy normalization |
| ~~`S04R0-S1-F`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/node/plugins/discover.ts:160` | Discovery fails entirely when a plugin directory vanishes mid-scan (uncaught realpath/readdir ENOENT) |
| ~~`S04R2-3`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/sync/filesystem.ts:192` | FileSystemSyncRemote uses one fixed temporary path per target, so overlapping writes corrupt or lose the write |
| ~~`S04R2-S1-F`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/node/plugins/install.ts:94` | removeStaleStaging deletes the staging directory of an install still running for more than one hour |
| ~~`S04R2-S3-F`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/store/read-plan.ts:257` | QueriesOptions.reads is never validated against the table's columns; a typo fails late in SQLite instead of at |
| ~~`S04R3-1`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/node/app/pairing.ts:165` | Concurrent pairing approvals issue multiple device sign-ins and overwrite the single deliverable token |
| ~~`S04R3-5`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/documents/definition.ts:73` | defineState accepts NaN, zero, negative and fractional versions — sibling declarations validate their invarian |
| ~~`S04R4-1`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/web/page.ts:116` | startPage never stops its telemetry timer or sender when the client is stopped |
| ~~`S04R4-3`~~ [FIXED `9a0f2de87`] | low | `packages/chord/src/surfaces/language.ts:112` | RTL script list omits valid right-to-left scripts, so their locales render ltr |
| ~~`S05B0-003`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/sessions/tui.ts:246` | A failed markRead is never retried for the answer currently being viewed |
| ~~`S05B1-002`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/models/tui.ts:276` | The thinking selector outside a session offers only off |
| ~~`S05B1-004`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/terminals/service.ts:296` | TerminalService.close can create an unhandled rejection and does not await host-call cleanup |
| ~~`S05B1-007`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/workspace/tui.ts:159` | The /files browser can show a stale directory under a newer path |
| ~~`S05B1-008`~~ [FIXED `936ed01cf`] | low | `apps/p2/voice-server/supertonic_helper.py:100` | Supertonic speech synthesis fails on non-BMP non-emoji characters |
| ~~`S05B1-009`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/models/provider-config.ts:197` | authHeader can duplicate a configured authorization header under another casing |
| ~~`S05B1-010`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/artifacts/tool.ts:247` | artifact_delete is replay-safe but is not idempotent after a crash |
| ~~`S05F-001`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/radius/brain.ts:632` | Radius brain: frames de controle cast sem schema — credit com bytes ausente corrompe flow-control silenciosame |
| `S05F-002` [ADIADO: decisão do dono (Adiados)] | low | `apps/p2/plugins/subagents/tools.ts:612` | subagents: state.reporters é dead write — acumula entradas para sempre no documento persistido da root convers |
| `S05F-003` [ADIADO: redesign moderado para low (Adiados)] | low | `apps/p2/src/runtime/logs.ts:344` | captureProcessLogs nested fora de ordem deixa write function morta permanentemente instalada |
| ~~`S05R0-003`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/views/tool.ts:171` | view_close is marked replay-safe but is not idempotent after a partial commit |
| ~~`S05R0-004`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/discord/fleet.ts:65` | Concurrent addBot calls with the same token both pass the duplicate-application check and the bot is adopted t |
| ~~`S05R1-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/scripts/verify-sessions.ts:1` | verify-sessions restarts workers instead of stopping them, leaving one idle child per checked session |
| ~~`S05R2-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/runtime/image-size.ts:73` | A later non-EXIF APP1 segment erases the JPEG rotation read from EXIF |
| ~~`S05R2-2`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/runtime/local-owner.ts:48` | Local sign-in buffers unbounded responses from the server endpoint it explicitly distrusts |
| ~~`S05R2-5`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/runtime/location.ts:30-61` | Relative paths under a UNC working directory lose one leading slash and become a different path |
| ~~`S06F-OSC133`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/assistant-message.ts:107` | OSC133 zones invertidas em mensagens de linha única: END+FINAL emitidos antes de START |
| ~~`S06G2R0-004`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/tui/src/components/editor.ts:1107` | expandPasteMarkers re-substitutes lookalike marker text embedded in earlier paste contents, corrupting the sub |
| ~~`S06G2R1-002`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/tui-alt-screen.ts:982` | Scrollbar drag never ends when the release lands on an overlay that opened mid-drag; the next click is eaten a |
| ~~`S06G3R0-001`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/utils.ts:1196` | breakLongWord emits a spurious empty first line when the first grapheme is wider than the wrap width |
| ~~`S06G3R0-002`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/utils.ts:1083` | wrapSingleLine emits a phantom empty row when leading whitespace precedes an over-width word |
| ~~`S06G3R0-S2-F`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/utils.ts:587` | Unsanitized ESC bytes in assistant text reach the renderer; unrecognized CSI sequences desync width accounting |
| ~~`S06G3R1-003`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/latex.ts:903` | Unbounded recursive descent in the LaTeX parser lets a few thousand nested groups throw RangeError through the |
| ~~`S06G3R1-F1`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/latex.ts:1386` | Nested same-name LaTeX environments misparse: indexOf finds the inner end marker, truncating the outer body |
| ~~`S06R0-1`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/keys.ts:1400` | parseKey does not recognize the \x1b[1~ / \x1b[4~ Home/End sequences that matchesKey accepts |
| ~~`S06R0-2`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/tree-selector.ts:1246` | Tree search backspace splits astral characters leaving a lone surrogate in the query |
| ~~`S06R0-3`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/settings-selector.ts:492` | Placeholder 'No models available' is selectable in the per-model thinking submenu and advances to a dead-end s |
| ~~`S06R0-4`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/config-selector.ts:435` | Space key always toggles the selected resource and never reaches the search input, so queries cannot contain s |
| ~~`S06R0-5`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/config-selector.ts:277` | inheritedEnabledByKey is frozen at dialog construction, so project-mode inherited state is stale after any glo |
| ~~`S06R0-6`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/rpc/rpc-mode.ts:762` | A throwing RPC command skips checkShutdownRequested, so an extension-requested shutdown can be lost and the pr |
| ~~`S06R0-7`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/mode-actions/commands.ts:614` | this.bashComponent is shared mutable state across handleBashCommand invocations, so overlapping bash runs cros |
| ~~`S06R0-9`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/tui-main-screen.ts:187` | Kitty image change-range expansion re-emits every image below any change, re-transmitting full image payloads  |
| ~~`S06R1-5`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/components/input.ts:235` | Input mouse clicks use a hardcoded two-cell prompt offset even for custom prompts |
| ~~`S06R1-7`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/mode/extension-dialogs.ts:402` | Async custom dialogs can appear after extension UI reset or session switch |
| ~~`S06R2-1`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/armin.ts:74` | Armin rain animation never terminates because blank edge columns have no target row |
| ~~`S06R2-4`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/login-dialog.ts:24` | Rejected non-web sign-in URLs are still emitted as clickable OSC 8 hyperlinks |
| ~~`S06R2-5`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/footer.ts:162` | Footer reports a precise 0.0% context usage when context usage is unavailable |
| ~~`S06R2-6`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/bug-report.ts:134` | A malformed Radius gateway URL crashes the /bug consent flow while building its confirmation text |
| ~~`S06R2-7`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/avisos/base.ts:44` | avisos width math counts code points, so CJK/wide text in error and notice lines overflows the render width |
| ~~`S06R3-001`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/thinking-selector.ts:84` | Selectors forward a hardcoded "\r" as the confirm key, breaking Enter-to-select when tui.select.confirm is reb |
| ~~`S06R3-002`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/modes/interactive/components/earendil-announcement.ts:7` | Easter egg /dementedelves exibe afirmação factualmente falsa ('nycode has joined Earendil') e linka o blog do  |
| ~~`S07F-RADIUS-RACE`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/radius/brain.ts:281` | radius.json escrito por dois writers através do MESMO temp path fixo — interleaving corrompe o arquivo de cred |
| ~~`S07G2R2-001`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/envs/EnvsPanel.tsx:721` | A failed first save of a new environment flips the form to 'existing' mode irreversibly: the Name field disapp |
| ~~`S07G3R1-S1-F`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/workspace/file.tsx:215` | Previous-comment navigation from the initial state skips the last comment (off-by-one wrap) |
| ~~`S07G3R2-001`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/Chat.tsx:434` | Clamped incoming messages do not remeasure after layout width changes, hiding text without a Show more control |
| ~~`S07G3R2-002`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/Chat.tsx:133` | Concurrent entry reveals are not ordered, so an older request can hijack the transcript after a newer one |
| ~~`S07G3R2-003`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/Chat.tsx:457` | Attachment look-alikes are rendered as real file references because the chat display never checks attachment I |
| ~~`S07R0-002`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/activity/model.ts:722` | Unparseable truncated nested-call arguments all compare equal and different calls are merged as repeats |
| ~~`S07R1-3`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/discord/LinkSheet.tsx:98` | Discord server load errors are not keyed or cleared, so a stale failure is shown for a different server |
| ~~`S07R1-4`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/elanor-extra/drawer.tsx:460` | DrawerPage treats its own smooth auto-scroll as the reader leaving the end |
| ~~`S07R1-6`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/views/annotate.tsx:136` | Multi-touch drawing collapses separate pointers into one corrupted annotation stroke |
| ~~`S07R1-7`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/tui/settings.ts:228` | Reconfirming an automatic light/dark theme pair loses the existing dark theme selection |
| ~~`S07R1-8`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/tui/settings.ts:405` | The keybindings overlay omits live contextual save bindings, so they cannot be rebound in the UI |
| `S07R1-9` [BLOQUEADO LINUX: macOS Swift (`swiftc` indisponível)] | low | `apps/p2-mac/Sources/P2Mac/BrainPage.swift:202` | Reloading a failed remote brain page can become a no-op |
| `S07R2-1` [BLOQUEADO LINUX: macOS Swift (`swiftc` indisponível)] | low | `apps/p2-mac/Sources/P2Mac/AppDelegate.swift:77` | Rapid server switches race: the last menu choice can lose and its windows are closed by the older task |
| ~~`S07R3-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/tui/components/bash-execution.ts:128` | A single long shell-output line is silently clipped in the collapsed TUI preview, with no truncation hint |
| ~~`S07R3-10`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/conversation-cache.ts:92` | Deleted sessions can be written back into the offline conversation cache |
| `S07R3-11` [BLOQUEADO LINUX: macOS Swift (`swiftc` indisponível)] | low | `apps/p2-mac/Sources/P2Mac/BrainDirectory.swift:61` | Overlapping Radius polls can resurrect a stale brain list after sign-out or account switch |
| ~~`S07R3-12`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/chat-mode/web.tsx:100` | A dropped connection clears an unsent chat-mode reply target |
| ~~`S07R3-13`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/tui/components/user-message-selector.ts:22` | The fork message selector is taller than a standard 24-row terminal and clips its oldest choices |
| ~~`S07R3-2`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/elanor-extra/drum.ts:135` | Ticker wheel scrolling is about 16x too slow in line-delta browsers such as Firefox |
| ~~`S07R3-3`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/tui/components/tool-execution.ts:135` | Generic collapsed tool results ignore the visual-line preview limit for one long line |
| ~~`S07R3-4`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/activity/ThoughtSlot.tsx:110` | A downward wheel or touch at the end of a thought slot permanently stops its auto-follow |
| ~~`S07R3-5`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/views/panes.tsx:73` | A changes view narrowed to a path also shows sibling paths that merely share the text prefix |
| ~~`S07R3-7`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/coding-tools/activity.tsx:90` | Read-tool activity labels an open-ended offset read as a single-line range |
| ~~`S07R3-9`~~ [FIXED `936ed01cf`] | low | `apps/p2/src/web/composer-state.tsx:124` | Image attachment preview object URLs are never revoked |
| ~~`S07R3-S1-F`~~ [FIXED `936ed01cf`] | low | `apps/p2/plugins/tree/TreePanel.tsx:141` | TreePanel branch selection is an uncancelled async navigation that can pull the user back after they navigated |
| ~~`S08F-002`~~ [FIXED `936ed01cf`] | low | `apps/p3/plugins/sign-in/owner.ts:28` | owner-token file validado/reparado só no go-live: deleção/corrupção/revogação em runtime trava acesso owner do |
| ~~`S09-S4`~~ [FIXED `a1f0edad2`] | low | `scripts/build-binaries.sh:53` | scripts/build-binaries.sh --out apaga recursivamente qualquer diretório existente informado |
| ~~`S09F-001`~~ [FIXED `a1f0edad2`] | low | `bench/harbor/nycode_agent.py:156` | nycode_agent.py insere `--` por string-replace da primeira ocorrência, corrompível por instrução de um token q |
| ~~`S09R0-7`~~ [FIXED `a1f0edad2`] | low | `scripts/release-notes.mjs:157` | release-notes codifica duas vezes links relativos já percent-encoded e quebra paths com espaço |
| ~~`S09R0-8`~~ [FIXED `a1f0edad2`] | low | `scripts/ci/lint/residuo/residuo.py:179` | residuo e criterio2 descartam silenciosamente hits em arquivos com dois-pontos no nome |
| ~~`S09R0-9`~~ [FIXED `49b11cf02`] | low | `packages/coding-agent/src/core/session-manager.ts:596` | Session directory encoding is not injective: distinct cwds share one session directory |
| ~~`S09R1-002`~~ [FIXED `a1f0edad2`] | low | `scripts/cost.ts:31` | cost.ts procura o diretório de sessões com encoding de cwd diferente do SessionManager |
| ~~`S09R1-007`~~ [FIXED `a1f0edad2`] | low | `bench/metrics/classify.py:59` | classify.py marca negações como trabalho pendente |
| ~~`S09R1-008`~~ [FIXED `a1f0edad2`] | low | `scripts/fork/image.sh:42` | Hash Rename-Pipeline omite update-lock.mjs, um input executado do pipeline |
| ~~`S09R1-009`~~ [FIXED `a1f0edad2`] | low | `scripts/harness/cache-misses.sh:4` | cache-misses.sh falha com rc 1 quando não há matches em vez de reportar zero |
| ~~`S09R1-010`~~ [FIXED `a1f0edad2`] | low | `bench/tools/micro.sh:5` | micro.sh interpola caminho do binário e modelo sem quoting no comando do hyperfine |
| ~~`T01R11-1`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/harness/extensions/ui-visual/tools/leitura.test.ts:156` | Testes de animação dos chips amostram fases do pulso/transição em tempos fixos de wall-clock |
| ~~`T01R13-1`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/harness/status-line/provider.test.ts:160` | O teste do status-line verifica o footer bridge com grep do fonte (FOOTER_BRIDGE_CHANNEL) em vez de observar a |
| ~~`T01R17-1`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/export-html-system-messages.test.ts:78` | O teste de renderização de system messages no HTML valida o fonte por regex sem executar o caminho de renderiz |
| ~~`T01R17-3`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/harness/memory/memory-notice.test.ts:69` | O teste da notificação de memória marcada com U+2063 inspeciona o fonte em vez de executar o fluxo de session_ |
| ~~`T01R17-4`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/harness/hooks/hooks.test.ts:57` | Os testes de wiring de hooks verificam o fonte concatenado em vez de executar os eventos que emitem warning/me |
| ~~`T01R17-5`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/interactive-mode-clone-command.test.ts:22` | O teste de /clone cobre sucesso e sessão vazia, mas não os ramos explícitos de cancelamento e erro do fork |
| ~~`T01R17-7`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/harness/statusline/claude-hud-statusline.test.mjs:12` | Os testes de claude-hud-statusline dependem do conteúdo do cache real em ~/.claude e pulam toda a integração q |
| ~~`T01R18-1`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/export-html-skill-block.test.ts:7` | export-html-skill-block.test.ts: quatro testes com nomes comportamentais verificam apenas a presença de identi |
| ~~`T01R6-3`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/harness/subagent/fleet/fleet.test.ts:405` | Os testes de frota que usam /proc, sleep e kill de grupo não têm guarda de plataforma |
| ~~`T01R7-1`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/skills.test.ts:375` | O teste de expansão de ~ em skillPaths compara duas leituras do mesmo diretório inexistente no HOME descartáve |
| ~~`T01R7-2`~~ [FIXED `9a0f2de87`] | low | `packages/coding-agent/test/skills.test.ts:393` | O teste de colisão de skills reimplementa a lógica de produção inline em vez de chamar loadSkills |
| ~~`T03R3-1`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/ai/test/openai-codex-oauth.test.ts:21` | Fixture JWT do Codex OAuth usa base64 com padding, não base64url, e não exercita o alfabeto real de JWT |
| ~~`T03R5-1`~~ [FIXED `49b11cf02`] | low | `packages/ai/test/nycode-messages.test.ts:321` | O teste de registro de nycode-messages termina com uma assertion trivialmente verdadeira |
| ~~`T03R5-2`~~ [FIXED `49b11cf02`] | low | `packages/ai/test/openai-responses-reasoning-replay-e2e.test.ts:19` | A suíte e2e de reasoning replay usa retry: 2 e pode esconder uma regressão intermitente do payload |
| ~~`T03R7-1`~~ [FIXED `49b11cf02`] | low | `packages/ai/test/anthropic-eager-tool-input-e2e.test.ts:39` | Os testes de cobertura dos modelos Anthropic comparam a enumeração com ela mesma |
| ~~`T03R8-1`~~ [FIXED `49b11cf02`] | low | `packages/ai/test/zen.test.ts:15` | OpenCode smoke test usa truthiness de array como prova de conteúdo |
| ~~`T04R13-1`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/surfaces/client.test.ts:377` | client.test.ts prova ausência de comportamento (sem fetch, sem outdated, sem reconexão extra) com sleeps fixos |
| ~~`T04R14-1`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/tui/scope.test.ts:86` | provas de ausência por sleeps fixos de 5-20 ms como proxy de drenagem de microtasks (scope.test.ts, find-abort |
| ~~`T04R15-1`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/state-diff.test.ts:1` | state-diff.test.ts é duplicata quase verbatim de delta-diff.test.ts (leftover da migração state→delta), com dr |
| ~~`T04R17-1`~~ [FIXED `9a0f2de87`] | low | `packages/durable/test/harness-registry-reader.test.ts:115` | Os testes de integração do registryReader sincronizam cascatas assíncronas com sleeps fixos |
| ~~`T04R17-2`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/bench/events.ts:4` | O benchmark de eventos reporta crescimento líquido de heap como se fosse memória alocada por emit |
| ~~`T04R17-3`~~ [FIXED `9a0f2de87`] | low | `packages/durable/test/session-cached-storage.test.ts:49` | O teste de leitura sobreposta do CachedStorage não executa nem detecta a sobreposição que nomeia |
| ~~`T04R17-4`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/node/react/hooks.test.ts:146` | O teste de useEvents prova ausência de evento com um sleep fixo de 200 ms |
| ~~`T04R17-5`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/node/reload/failed.test.ts:92` | O teste de reload com build quebrado usa 500 ms fixos como prova de que a página não reagiu |
| ~~`T04R6-1`~~ [FIXED `9a0f2de87`] | low | `packages/chord/test/node/app/app.test.ts:305` | provas de ausência por sleeps fixos em app.test.ts (100/200ms) e http.test.ts (20ms) — classe sleeps-como-prov |
| ~~`T05R3-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/chat-mode.test.ts:371` | chat-mode.test.ts anuncia verificação dos blocos do tutorial mas termina com uma suíte vazia |
| ~~`T05R5-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/completion.test.ts:201` | completion.test.ts: assert de timing do cache é quase vacuoso — cache quebrado passaria no teste |
| ~~`T05R6-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/tui-shell.test.ts:30` | tui-shell verifica sanitização de saída observando o viewport após o terminal consumir a sequência OSC |
| ~~`T05R6-2`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/v1-data.test.ts:141` | v1-data mascara todas as mudanças pós-abertura de Beta ao substituir o relatório inteiro da sessão |
| ~~`T05R6-3`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/ui-rollups.test.ts:94` | ui-rollups não verifica que a última saída boa permanece após uma falha do script |
| ~~`T05R6-4`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/ui-file-completion.test.ts:53` | ui-file-completion não consegue detectar @nycode completado como arquivo porque a fixture não tem nenhum arqui |
| ~~`T05R7-1`~~ [FIXED `936ed01cf`] | low | `apps/p2/test/p2/ui-service-worker.test.ts:62` | ui-service-worker espera 1.5s fixos pela cache de conversa antes de matar o servidor, com alternativa determin |
| ~~`T06R2-1`~~ [FIXED `49b11cf02`] | low | `packages/tui/test/overlay-options.test.ts:50` | Teste 'should truncate overlay lines that exceed declared width' não verifica truncamento — assertions trivial |
| ~~`T06R2-2`~~ [FIXED `49b11cf02`] | low | `packages/tui/test/bug-regression-isimageline-startswith-bug.test.ts:26` | Teste do cenario antigo de isImageLine testa uma reimplementacao local, nao o codigo de producao |
| ~~`T09R0-1`~~ [FIXED `a1f0edad2`] | low | `bench/tests/test_runners.py:267` | test_run_harbor_sliding_window_order_and_sink depende de sleeps reais e do agendador para exigir a ordem de co |
| ~~`T09R0-5`~~ [FIXED `a1f0edad2`] | low | `bench/tools/test_tools.sh:242` | O teste de merge paralelo de models.json depende de uma corrida não sincronizada e pode passar mesmo sem atomi |
| ~~`T09R0-6`~~ [FIXED `a1f0edad2`] | low | `scripts/model-catalog-protocol.test.ts:87` | O teste de parsing hostil de User-Agent depende de um limiar de wall-clock de 200 ms |
| ~~`s02-002`~~ [FIXED `1a5feb4f5`] | low | `packages/coding-agent/src/extensions/comandos/painel.ts:106` | Commands panel ignores the configurable selection-cancel keybinding |
| ~~`s06-002`~~ [FIXED working tree / Batch 1 overlay] | low | `packages/tui/src/components/editor.ts:1363` | Editor paste filter strips all control bytes except \n but keeps DEL (0x7f) and C1 controls, and the CSI-u dec |
| ~~`s06-suspect-3-F`~~ [FIXED `49b11cf02`] | low | `packages/tui/src/stdin-buffer.ts:348` | Never-terminated bracketed paste swallows all subsequent keyboard input indefinitely (no timeout, no size cap, |
| ~~`s07-p2-visual-sw-new-route`~~ [FIXED `936ed01cf`] | low | `apps/p2/public/sw.js:23` | The service worker does not treat `/new` as an app page even though the server and router do |
| ~~`s09-005`~~ [FIXED `a1f0edad2`] | low | `bench/tools/bench-nightly.sh:13` | Nightly and vanilla retest reject the documented API-key-only mode before run.py can use it |
| ~~`s09-006`~~ [FIXED `a1f0edad2`] | low | `scripts/ci/run-static.sh:151` | Mutation mode leaves a full temporary repository copy for every inspected Python file |

## Notas de execução para quando implementar

- Teto de 3 subagents em paralelo; TDD obrigatório por fix (red observado antes do green); lanes só tocam os ficheiros listados.
- Batch A é o maior e mais uniforme: a maioria aplica `sanitizarExibicao` em pontos de render — ficheiros `examples/` devem usar o helper local ou `replaceControlCharacters` conforme o contexto (não importar de coding-agent para examples standalone).
- Classe B (gate) exige desenho cuidadoso — mexer no permission gate tem blast radius em tudo; uma lane por finding, não em lote.
- S02R2-8 (devin assembler) e S04G3R2-* (durable bootstrap) são crisscross de pacotes com contratos próprios — verificar com as specs desses packages antes de mexer.
- Ordem sugerida por custo x benefício: A (32 highs, direção uniforme) → H quick wins → B (segurança, desenho pesado) → C/D/E → F/G → tabela de mediums.
