# Ficha 11 — @narumitw/pi-tui-kit (v0.75.0)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
| --- | --- |
| Pacote npm | `@narumitw/pi-tui-kit` (`0.75.0`) |
| Repositório | `narumiruna/pi-extensions` (`packages/pi-tui-kit`, [GitHub](https://github.com/narumiruna/pi-extensions)) |
| Autor | `narumiruna` |
| Categoria | `ui-tui` |
| Ranking / Score | `#11` (`66.30`; `150.348` downloads/mês; `815` stars) |
| Licença | `MIT` (`package/package.json:6`, `package/LICENSE:1-21`) |
| Tarball / SHA-256 | `narumitw-pi-tui-kit-0.75.0.tgz` / `34c230a97d21ac93ea16b6ddc996b75915c9772f9c013a75c5db43a258d9e0a1` |
| Commit upstream (`git_head`) | `1a970d7af39f8c719d57d2f9b530a6a9884c2e9e` |
| Diretório auditado | `~/source/pi-ext-ref/11-narumitw-pi-tui-kit/pkg/package/` |
| Baseline Nycode | Worktree limpa no SHA `34ac275fc` |
| Dependências runtime | `diff` (`^9.0.0`), `grok-mermaid` (`0.2.3`), `highlight.js` (`11.12.0`) (`package/package.json:131-135`) |
| Scripts de lifecycle npm | `prepack: "npm run build"` (`package/package.json:112`); sem `preinstall`/`install`/`postinstall`/`prepare` |

## 2. Inventario e Cobertura de Leitura

O tarball contém 127 arquivos regulares reconciliados (`15.611` LOC totais): 3 arquivos na raiz, 8 documentos em `docs/`, 58 módulos `.js` compilados e 58 declarações `.d.ts` pareadas. Foram lidos integralmente via `read_file` **100% dos 58 arquivos `.js`**, **100% dos 8 documentos em `docs/`** e **100% dos arquivos de metadados/raiz** (`package.json`, `LICENSE`, `README.md`), além de inspeção direta de `dist/index.d.ts`, `dist/types.d.ts` e `dist/components/contracts.d.ts`.

| Grupo | Arquivos | Cobertura | Observação |
| --- | ---: | --- | --- |
| Raiz (`package.json`, `LICENSE`, `README.md`) | 3 | 100% | Lidos integralmente (`354` LOC) |
| `package/dist/*.js` | 33 | 100% | Lidos integralmente (`bounded-frame`, `floating-frame`, `custom-interaction`, `secret-input`, `fullscreen-handoff`, `editor-status-*`, `runtime`, `live-choice`, etc.) |
| `package/dist/components/*.js` | 20 | 100% | Lidos integralmente (`document-search`, `document-formatting`, `document-copy`, `mermaid`, `syntax-highlighting`, `questionnaire`, `pi-selectors`, `review`, `browse`, etc.) |
| `package/dist/testing/*.js` | 5 | 100% | Lidos integralmente (`tui-harness`, `rpc-harness`, `fullscreen-harness`, `index`, `types`) |
| `package/docs/*.md` | 8 | 100% | Lidos integralmente (`api.md`, `fullscreen-handoff.md`, `editor-status-presentation.md`, `responsive-lists-uiux.md`, etc.) |
| `package/dist/**/*.d.ts` | 58 | Amostragem + varredura de imports | Tipos espelhando os 58 `.js` |

## 3. Funcao e Arquitetura

`@narumitw/pi-tui-kit` **não é uma extensão Pi registrável** — `package/package.json` não possui manifesto `"pi"` (`pi_manifest: null`). Trata-se de uma biblioteca TUI compartilhada (`sideEffects: false`, `PI_EXTENSION_MENU_API_VERSION = 23` em `package/dist/index.js:27`) com **21 entrypoints de subpaths** (`package/package.json:24-109`) para que extensões consumam apenas o necessário sem custo de cold-start.

### Camadas principais

1. **Motor declarativo de menus com pilha e fallback RPC**:
   - `package/dist/model.js:2-111` valida 8 tipos de tela (`actions`, `detail`, `browse`, `choice`, `settings`, `input`, `review`, `multiSelect`); `package/dist/navigator.js:1-58` controla pilha, memória de cursor e razão de fechamento (`back` vs `close`).
   - `package/dist/runtime.js:5-491` despacha entre `runTuiMenu` (`ctx.ui.custom`) e `runDialogMenu` (`ctx.ui.select`/`ctx.ui.input` paginados em RPC), devolvendo resultado tipado `unsupported` em `print`/`json`.
2. **Runners standalone com ciclo de vida rigoroso**:
   - `package/dist/custom-interaction.js:7-225` (`runCustomInteraction`) encapsula `ctx.ui.custom(...)` com união discriminada (`completed`, `stale`, `unsupported`, `error`), `Promise.race([interaction, disposal])`, `waitForPending()` e recusa em chamar `done()` durante dispose externo do host.
   - `package/dist/secret-input.js:7-488` (`runSecretInput` + `MaskedInput`) mascara entrada com `•`, `CURSOR_MARKER` + `renderFakeCursor`, suporta undo/kill-ring/bracketed paste/Kitty, recusa fallback plaintext em RPC (`unsupported`) e zera buffers internos em `clear()` (`secret-input.js:277-291`).
   - `package/dist/live-choice.js:8-425` (fila coalescida de previews), `package/dist/multi-select.js:6-190` (toggles otimistas com rollback), `package/dist/questionnaire.js:14-222` + `package/dist/components/questionnaire-editor.js:4-169` (`RawPreservingEditor`, que codifica caracteres de controle/bidi em Private Use Area `0xe000+` durante edição e decodifica no submit), `package/dist/pi-selectors.js:14-166` (seletores de modelo/thinking), `package/dist/task.js:8-145` e `package/dist/confirmation.js:5-118`.
3. **Framing, janelas flutuantes, mouse e widgets acima do editor**:
   - `package/dist/bounded-frame.js:4-94` (`renderBoundedFrameLayout`) compacta por orçamento vertical e devolve `contentRows: { contentIndex, frameIndex }[]`, consumido por `package/dist/framed-settings-mouse.js:1-47` para mapear coordenadas `y` em `SettingsList` recortado.
   - `package/dist/floating-frame.js:2-303` implementa overlay movel/redimensionável com modos `normal`/`minimized`/`maximized`, botões de título (`−`/`□`/`❐`/`×`) e grip inferior direito `◢`.
   - `package/dist/editor-status-widget.js:5-131`, `editor-status-publisher.js:8-193`, `editor-status-view.js:2-111` e `editor-status-collection.js:7-113` implementam widgets acima do editor com montagem única (sem reordenar irmãos), máquina de estados explícita e collapse por clique passivo sem roubar foco nem seleção de texto.
4. **Handoff físico de terminal fullscreen**:
   - `package/dist/fullscreen-handoff.js:10-125` transfere o terminal físico entre um `TUI` pai e um `TUI` filho via `drainInput()` + `parent.stop({ preserveScreen: true })` e restauração idempotente com `AggregateError`.
5. **Documentos, busca, sanitização, sintaxe e Mermaid**:
   - `package/dist/terminal-text.js:15-144` e `package/dist/terminal-document.js:18-195` sanitizam sequências VT (inclusive truncadas) e controles Bidi.
   - `package/dist/components/document-search.js:27-777` indexa texto renderizado em `Uint32Array` (`CorpusCellBuilder`/`MatchOffsetBuilder`) com suporte a soft-wrap, células de tabela e teto de 1.000 destaques mantendo contagem exata.
   - `package/dist/components/document-formatting.js:12-588` (diff intraline via `diffWordsWithSpace` limitado a pares 1:1), `document-copy.js:12-129` (single-flight com snapshot imutável), `syntax-highlighting.js:88-227` (`highlight.js` lazy) e `mermaid.js:7-128` (`grok-mermaid` lazy com fallback por largura/avisos).
6. **Keybindings conscientes do host e harnesses de teste**:
   - `package/dist/components/host-input.js:19-57` e `package/dist/components/key-matching.js:4-100` filtram hints de atalhos capturados pelo alt-screen ou que colidem no protocolo de teclado.
   - `package/dist/testing/` entrega `createTuiHarness`, `createRpcHarness` e `createFullscreenHarness`.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

Por ser uma biblioteca pura sem manifesto `"pi"`, o pacote registra **0 hooks**, **0 tools**, **0 comandos**, **0 atalhos** e **0 widgets globais** por conta própria.

### APIs Pi consumidas quando usada por extensões

- `@earendil-works/pi-coding-agent`: **100% type-only** (zero imports em `.js`; apenas em `.d.ts`).
- `@earendil-works/pi-tui`: importado em runtime em 26 arquivos `.js` (`truncateToWidth`, `visibleWidth`, `wrapTextWithAnsi`, `sliceByColumn`, `stripTerminalSequences`, `Key`, `matchesKey`, `parseKey`, `isKeyRelease`, `isKittyProtocolActive`, `decodeKittyPrintable`, `Input`, `Editor`, `SelectList`, `Container`, `Loader`, `Markdown`, `Marked`, `renderLatex`, `fuzzyFilter`, `CURSOR_MARKER`, `renderFakeCursor`, `getOsc8LinkAtColumn`, `TuiAltScreen`, `TuiMainScreen`).
- Métodos do host esperados via `ctx.ui` / `tui`: `ctx.ui.custom`, `ctx.ui.select`, `ctx.ui.input`, `ctx.ui.editor`, `ctx.ui.getEditorComponent?.()`, `ctx.ui.notify`, `ctx.ui.setWidget(..., { placement: "aboveEditor" })`, `tui.terminal.drainInput?.()`, `tui.stop({ preserveScreen: true })`, `tui.start()`, `tui.renderNow(false)`.

### Custo de tokens (`o200k_base`)

- `o200k_skill_tokens`: **0 tokens**
- `o200k_prompt_tokens`: **0 tokens**
- `o200k_tool_desc_tokens_est`: **0 tokens**

## 5. Trechos-Chave Comentados

### 5.1 Clique passivo em widget preservando seleção nativa e links OSC 8 (`package/dist/editor-status-widget.js:101-122`)

```js
    getOsc8LinkAtColumn(layout.lines[event.y] ?? "", event.x) !== undefined)
    return undefined;
// Observe, but do not claim, the press. Pi must own drag selection and copy.
// Its selection path synthesizes a click against the current layout.
if (event.type === "press") {
    this.press = { ...event };
    return undefined;
}
if (!press ||
    press.x !== event.x ||
    press.y !== event.y ||
    press.screenX !== event.screenX ||
    press.screenY !== event.screenY ||
    press.width !== event.width ||
    press.height !== event.height)
    return undefined;
if (event.type === "release")
    this.press = press;
if (event.type !== "click")
    return undefined;
return this.setCollapsed(!this.collapsed) ? { handled: true, render: true } : undefined;
```

Permite colapsar/expandir widgets com clique simples sem interferir em arraste de seleção de texto do terminal nem em cliques sobre hyperlinks OSC 8.

### 5.2 Renderização Mermaid sob demanda com fallback seguro (`package/dist/components/mermaid.js:79-94`)

```js
function renderToken(token, availableWidth, theme) {
    if (!isMermaid(token) || !renderMermaid)
        return token.raw;
    let art;
    try {
        art = renderMermaid(token.text);
    }
    catch {
        return token.raw;
    }
    if (!art || art.width > Math.max(1, availableWidth))
        return token.raw;
    if (art.warnings.length > 0)
        return warningFallback(token.raw, art.warnings, theme);
    return `${themedLines(art, theme).map(codeSpan).join("  \n")}\n`;
}
```

Carrega `grok-mermaid` apenas quando o lexer encontra um bloco `mermaid` top-level e cai silenciosamente para a fonte cercada se o diagrama exceder a largura do terminal.

### 5.3 Input de segredo com `CURSOR_MARKER`, `renderFakeCursor` e limpeza de memória (`package/dist/secret-input.js:265-285`)

```js
const end = Math.min(this.value.length, start + contentWidth);
const visibleCursor = Math.max(0, Math.min(this.cursor - start, end - start));
const masks = Array.from({ length: end - start }, () => "•");
const before = masks.slice(0, visibleCursor).join("");
const atCursor = visibleCursor < masks.length ? "•" : " ";
const after = masks.slice(visibleCursor + (visibleCursor < masks.length ? 1 : 0)).join("");
const marker = this.focused ? CURSOR_MARKER : "";
this.renderedStart = start;
this.renderedCount = end - start;
return [truncateToWidth(`${prompt}${before}${marker}${renderFakeCursor(atCursor)}${after}`, width, "")];
```

`clear()` (`secret-input.js:277-285`) sobrescreve `this.value`, snapshots do `undoStack` e `killRing` antes de zerar as referências, e `runSecretInput` recusa fallback plaintext em RPC.

### 5.4 Janela flutuante movel e redimensionável (`package/dist/floating-frame.js:134-145`)

```js
if (event.type === "press" && event.button === "left" && framed && x >= 0 && x < width && y >= 0 && y < height) {
    const bottom = y === height - 1;
    const horizontal = x === 0 ? -1 : x === width - 1 || (bottom && x === width - 2) ? 1 : 0;
    const onTitle = title !== undefined && x >= 2 && x < 2 + title.labelWidth;
    const vertical = onTitle ? 0 : y === 0 ? -1 : bottom ? 1 : 0;
    if (horizontal || vertical || onTitle) {
        if (this.mode === "maximized")
            return { handled: true };
        this.drag = { start: this.bounds, x: event.screenX, y: event.screenY, horizontal, vertical };
        return this.options.focusOnDrag ? { capture: true, focus: true } : { capture: true };
    }
}
```

Implementa arraste de janela e redimensionamento pelas 4 bordas e grip `◢` usando apenas eventos normalizados de mouse do TUI.

### 5.5 Handoff de terminal com unwind e `drainInput` (`package/dist/fullscreen-handoff.js:79-97`)

```js
entry = Promise.resolve().then(async () => {
    if (!current())
        return undefined;
    drainedEntry = parent.terminal.drainInput !== undefined;
    await parent.terminal.drainInput?.();
    if (!current())
        return undefined;
    parentStopped = true;
    parent.stop({ preserveScreen: true });
    if (!current())
        return undefined;
    child = createChild();
    if (!current())
        return undefined;
    child.start();
    if (!current())
        return undefined;
    return child;
});
```

Padroniza a pausa limpa de um TUI pai para abrir uma tela filha dedicada sem perder bytes em voo nem corromper o estado do terminal.

## 6. Vetting de Seguranca (presente-de-grego)

- **Triagem automatizada (`2026-11-29-vetting-grego.json`)**: `0` `critical`, `1` `high` (`npm-lifecycle-script`: `prepack: "npm run build"` em `package/package.json:112`), `0` `medium`.
- **Avaliação do `prepack`**: o hook `prepack` executa em `npm pack`/`npm publish` e em instalações diretas via URL `git:` (quando o npm empacota o repositório fonte); **não executa** ao instalar o tarball publicado do registry npm (onde `./scripts/build.mjs` nem está incluído por `package/package.json:16-21`). Risco baixo sob `--ignore-scripts`.
- **Verificação dos `telem_hits`**: as 10 ocorrências em `package/dist/components/document-formatting.js:94-314` são **100% falsos positivos** sobre nomes de variáveis/métodos de segmentação de grafemas (`documentSegments`, `segments.map`, `diffGraphemeSegmenter.segment`, `segmentWidth`).
- **Auditoria de superfície sensível nos 58 `.js`**: zero chamadas de rede (`fetch`/`http`/`https`/`net`), zero `child_process`/`spawn`/`exec`, zero acesso a filesystem (`fs`), zero `eval`/`new Function`, zero emissão de OSC 52 (clipboard é delegado ao callback `onCopy` do consumidor em `document-copy.js:88-108`). Únicos módulos Node importados: `node:util` (`stripVTControlCharacters`) e `node:module` (`createRequire` apenas para `highlight.js`). Únicos acessos a `process`: `WT_SESSION`/`SSH_*` (`components/key-matching.js:53`) e `process.platform === "darwin"` (`components/questionnaire.js:678`, `components/task-loader.js:73`).
- **Dependências**: `grok-mermaid` (`0.2.3`) e `highlight.js` (`11.12.0`) estão pinadas com versão exata; `diff` usa caret `^9.0.0` (`package/package.json:132`).

Classificação de segurança: **limpo / baixo risco** (excelente postura defensiva contra injeção de terminal e controles Bidi).

## 7. Comparacao Direta vs Nycode

Grande parte da fundação que `@narumitw/pi-tui-kit` constrói sobre `@earendil-works/pi-tui` já tem equivalente maduro no `packages/tui` e nas extensões UI embutidas do nycode:

| Capacidade | `@narumitw/pi-tui-kit` (`v0.75.0`) | Nycode (`34ac275fc`) |
| --- | --- | --- |
| Primitivas TUI (`ScrollView`, `MouseRegion`, `SelectList`, `SettingsList`, `renderFakeCursor`, `getOsc8LinkAtColumn`, `TuiAltScreen`) | Consome de `@earendil-works/pi-tui` | Já nativos em `packages/tui/src/index.ts:40-207` e `packages/tui/src/tui.ts:28-220` |
| Busca no texto renderizado | `DocumentSearchController` em `dist/components/document-search.js:27-777` | `packages/tui/src/alt-screen-search.ts:1-327` (corpus indexado por runs ASCII/grafema) |
| Realce de sintaxe e cópia de blocos | `syntax-highlighting.js` (`highlight.js` lazy) + `document-copy.js` (sem backend de clipboard) | `packages/coding-agent/src/extensions/code-blocks/index.ts:1-323` e `syntax.ts:1-294` (`highlight.js` + One Dark/One Light WCAG >= 4.5:1 + cópia clicável OSC 8 com backend real) |
| Diff intraline e revisão `/diff` | `document-formatting.js:143-163` (limitado a pares 1:1) | `packages/coding-agent/src/extensions/ui-visual/diff.ts:65-120` (LCS por palavra N-para-N) + `packages/coding-agent/src/extensions/ui/diff.ts:1-387` (`/diff` com comentários por linha) |
| Questionário multi-aba / revisão | `questionnaire.js` (`dist/components/questionnaire.js:7-747`) | `packages/coding-agent/src/extensions/_shared/ui/question-nav.ts:1-497` (abas, revisão, menu de saída, delegar, pular, nota, conversar) |
| Overlay "folha" reutilizável | `defineMenu` / `runMenu` (`dist/runtime.js:5-491`) | `packages/coding-agent/src/extensions/folha/sheet.ts:1-183` (`Sheet`, `rule`, `teclas`, `bar`) |
| Sanitização de terminal / a11y | `terminal-text.js` / `terminal-document.js` (VT truncado + Bidi) | `packages/coding-agent/src/extensions/ui/a11y.ts:20-27` (`sanitizarExibicao` + `NO_COLOR` + `movimento()`) |
| **Input de segredo mascarado** | `MaskedInput` / `runSecretInput` (`dist/secret-input.js:7-488`, recusa RPC plaintext, zera buffers) | **Ausente** como primitiva dedicada |
| **Diagramas Mermaid no terminal** | `createMermaidMarkdownTransformer` (`dist/components/mermaid.js:7-128`, lazy `grok-mermaid`) | **Ausente** (Nycode tem `renderLatex` em `packages/tui/src/latex.ts`, mas não Mermaid) |
| **Janela flutuante movel/redimensionável** | `FloatingFrame` (`dist/floating-frame.js:2-303`) | **Ausente** (overlays em `packages/tui/src/tui.ts:267-337` são estáticos) |
| **Clique passivo em widgets sem roubar seleção** | `EditorStatusWidget` (`dist/editor-status-widget.js:101-122`) | Parcial (`sticky-prompt/index.ts:48` esconde durante seleção; não há padrão reutilizável de clique passivo em widgets colapsáveis) |
| **Roteamento de mouse em frames recortados** | `renderBoundedFrameLayout` + `createFramedSettingsMouseRouter` (`dist/bounded-frame.js`, `dist/framed-settings-mouse.js`) | **Ausente** como utilitário reutilizável |

## 8. Veredito

- **Ação**: `ADOTAR ideia (clean-room)`
- **Classe**: `B`

**Justificativa**: `@narumitw/pi-tui-kit` tem engenharia TUI de referência, zero sinais de risco de segurança e excelente disciplina de ciclo de vida, mas não faz sentido importá-lo como dependência externa no Nycode porque acopla a `@earendil-works/pi-tui` e sobrepõe ~70% de componentes que o Nycode já cobre bem ou melhor (`code-blocks`, `ui-visual/diff`, `ui/diff`, `_shared/ui/question-nav`, `folha/sheet`, `alt-screen-search`). As ideias específicas que merecem adoção clean-room em `packages/tui` / `_shared/ui` são: (1) `MaskedInput` com `CURSOR_MARKER`/`renderFakeCursor`, zero fallback plaintext em RPC e limpeza de memória; (2) padrão de clique passivo em widgets colapsáveis preservando seleção nativa e links OSC 8; (3) renderização lazy de blocos `mermaid` com fallback por largura/avisos; e (4) mapeamento explícito `contentRows` para mouse em frames recortados (`renderBoundedFrameLayout`) e `FloatingFrame` quando overlays móveis forem necessários.
