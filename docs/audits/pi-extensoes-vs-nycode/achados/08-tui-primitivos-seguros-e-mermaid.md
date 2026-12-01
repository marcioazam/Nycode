# Achado 08 — Primitivos TUI Seguros (`MaskedInput`, Clique Passivo, Mouse em Frames) e Mermaid Lazy

- **Classificacao:** Classe A (UI pura em `@nycode/tui` e `extensions/code-blocks/`; 0 tokens/turno)
- **Acao:** ADOTAR ideia (clean-room) em `packages/tui/src/` e `packages/coding-agent/src/extensions/code-blocks/`
- **Prioridade:** P2
- **Tamanho:** M
- **Extensoes de origem:** `@narumitw/pi-tui-kit` (`0.75.0`, licenca `MIT`, [11-narumitw-pi-tui-kit.md](../fichas/11-narumitw-pi-tui-kit.md))

## 1. Problema e Trace Concreto no nycode

O pacote `packages/tui` e as extensoes UI do nycode ja cobrem ~70% dos recursos do `@narumitw/pi-tui-kit` (busca no alt-screen em `packages/tui/src/alt-screen-search.ts:1-327`, realce + copia OSC 8 em `packages/coding-agent/src/extensions/code-blocks/index.ts:1-323`, diff intraline LCS em `extensions/ui-visual/diff.ts:65-120` e folhas em `extensions/folha/sheet.ts:1-183`). Porem quatro primitivos especificos ainda faltam:

1. **Ausencia de input mascarado seguro (`MaskedInput`):** quando uma extensao ou fluxo de login precisa ler uma chave API ou token interativamente, usa `ctx.ui.input` generico (que ecoa caracteres ou cai em plaintext em hosts RPC) sem zeragem explicita dos buffers internos (`value`, `undoStack`, `killRing`) ao encerrar.
2. **Clique em widgets colapsaveis sem roubar selecao nativa:** `packages/tui/src/index.ts:40-207` e `packages/tui/src/tui.ts:28-220` ja fornecem `MouseRegion` e `getOsc8LinkAtColumn`, mas nao existe um primitivo padrao para widgets colapsaveis acima do editor que observe `press` sem captura-lo — evitando quebrar arraste de selecao do terminal nem interceptar cliques em hyperlinks OSC 8.
3. **Roteamento de mouse em frames recortados:** quando uma lista ou painel de configuracoes e exibido dentro de um frame com limite vertical (recorte/scroll), nao ha um utilitario reutilizavel devolvendo o mapa `contentRows` (`contentIndex -> frameIndex`) para traduzir a coordenada `y` do clique no frame para o item real do conteudo.
4. **Blocos `mermaid` exibidos apenas como texto cru (`extensions/code-blocks/index.ts:1-100`):** `packages/tui/src/latex.ts` ja renderiza LaTeX no terminal, mas blocos cercados `mermaid` caem no renderizador generico de codigo sem opcao de diagramacao ASCII/Unicode adaptada a largura disponivel.

## 2. Como as Extensoes Pi Resolvem

`@narumitw/pi-tui-kit@0.75.0` (biblioteca TUI pura com 0 tokens de contexto, 0 chamadas de rede e 0 spawns) implementa os quatro padroes com disciplina exemplar de ciclo de vida e seguranca:

- **`MaskedInput` / `runSecretInput` (`package/dist/secret-input.js:7-488`):** mascara entrada com `•`, posiciona cursor via `CURSOR_MARKER` + `renderFakeCursor` (`secret-input.js:265-285`), suporta Kitty/bracketed paste/undo, sobrescreve e zera `this.value`, `undoStack` e `killRing` em `clear()` (`secret-input.js:277-291`), e **recusa fallback plaintext em RPC** retornando `{ kind: "unsupported" }`.
- **Clique passivo em widgets (`package/dist/editor-status-widget.js:101-122`):** ignora cliques sobre hyperlinks OSC 8 (`getOsc8LinkAtColumn`), registra `press` sem retornar `{ handled: true }` (deixando o terminal/TUI conduzir arraste de selecao nativo) e so alterna `collapsed` no evento `click` se as coordenadas de `press` e `click` coincidirem exatamente.
- **Mapeamento `contentRows` para mouse em frames recortados (`package/dist/bounded-frame.js:4-94`, `framed-settings-mouse.js:1-47`):** `renderBoundedFrameLayout` retorna `{ lines, contentRows: Array<{ contentIndex, frameIndex }> }`, permitindo que o roteador de mouse traduza `event.y` em O(1) mesmo com cabecalhos, rodapes e recorte vertical.
- **Renderizacao lazy de Mermaid com fallback por largura (`package/dist/components/mermaid.js:7-128`, esp. `:79-94`):** carrega o motor de diagrama apenas quando o lexer encontra um bloco `mermaid` fechado; se o diagrama gerado exceder `availableWidth` ou emitir avisos/erros, cai silenciosamente para o bloco fonte cercado original.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** `MaskedInput` com zeragem de buffers e recusa em RPC plaintext, helper de clique passivo em widgets colapsaveis, utilitario `BoundedFrameLayout` com `contentRows` para roteamento de mouse, e renderizacao lazy de blocos `mermaid` em `extensions/code-blocks/` com fallback seguro por largura (alinhado a `.nycode/skills/terminal-design.md`).
- **Descartado:** importar `@narumitw/pi-tui-kit` como dependencia externa (acopla a `@earendil-works/pi-tui` e duplica ~70% do que o nycode ja possui em `packages/tui`, `code-blocks`, `folha` e `question-nav`) e adicionar `FloatingFrame` arrastavel antes que haja demanda real de multiplos overlays simultaneos.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** (componentes puramente de apresentacao TUI) |
| Latencia no caminho critico | Nula no loop do agente; renderizador Mermaid e carregado sob demanda (0 ms de cold-start quando nao ha blocos `mermaid`) |
| Manutencao / LOC | ~500-700 LOC divididos entre `packages/tui/src/` (3 modulos pequenos) e `packages/coding-agent/src/extensions/code-blocks/mermaid.ts` |
| Seguranca | `MaskedInput` impede vazamento de segredos em historico de terminal, buffers residuais em RAM e RPC plaintext; sanitizacao VT/Bidi preservada |
| Licenca / atribuicao | Implementacao clean-room inspirada em `@narumitw/pi-tui-kit@0.75.0` (`MIT`); se optar por usar engine externa para Mermaid (ex.: `grok-mermaid`, `MIT`, versao pinada exata sem lifecycle scripts), passar por revisao de lockfile conforme `AGENTS.md` |

Riscos operacionais: (1) em JavaScript, strings sao imutaveis, logo `clear()` nao garante zeragem fisica no coletor de lixo — mitigar armazenando caracteres do segredo em um array mutavel de code points (`number[]` ou `Uint32Array`) preenchido com `0` em `clear()` e construindo a string apenas no submit; (2) blocos `mermaid` em streaming (fence ainda aberta em `code-blocks/index.ts:80-84`) piscando a cada token — mitigar renderizando o diagrama apenas apos o fechamento da cerca (`!isOpenFence(token.raw)`).

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/tui/src/components/masked-input.ts` — componente `MaskedInput` armazenando code points em buffer mutavel zerado com `.fill(0)` no `clear()`/`dispose()`, renderizando `•` com `CURSOR_MARKER` + `renderFakeCursor`, e helper `runSecretPrompt` recusando `mode === "rpc"` com resultado `{ kind: "unsupported", reason: "plaintext-rpc-refused" }`.
- `packages/tui/src/components/passive-click.ts` — controlador reutilizavel `PassiveClickTracker` que consulta `getOsc8LinkAtColumn`, observa `press` sem reivindicar captura e dispara callback apenas em `click` estacionario.
- `packages/tui/src/components/bounded-frame.ts` — `renderBoundedFrame(lines, header, footer, maxHeight)` retornando `{ lines, contentRows }` e `mapFrameRowToContent(contentRows, y)`.
- `packages/tui/src/index.ts` — exportar `MaskedInput`, `PassiveClickTracker` e `renderBoundedFrame`.
- `packages/coding-agent/src/extensions/code-blocks/mermaid.ts` e `index.ts` — interceptar blocos `mermaid` fechados (`!isOpenFence`) com renderizacao lazy, verificacao `art.width <= availableWidth` e fallback limpo para o bloco fonte colorido (mantendo o botao `⧉ copiar` apontando para o fonte Mermaid original).

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type SecretInputResult =
  | { readonly kind: "submitted"; readonly value: string }
  | { readonly kind: "cancelled" }
  | { readonly kind: "unsupported"; readonly reason: "no-ui" | "plaintext-rpc-refused" };

export interface ContentRowMapping {
  readonly contentIndex: number;
  readonly frameIndex: number;
}

export interface BoundedFrameResult {
  readonly lines: readonly string[];
  readonly contentRows: readonly ContentRowMapping[];
}

export type MermaidRenderOutcome =
  | { readonly kind: "rendered"; readonly lines: readonly string[]; readonly width: number }
  | { readonly kind: "fallback"; readonly reason: "open-fence" | "too-wide" | "warnings" | "error" };
```

### Testes

- `packages/tui/test/masked-input.test.ts` (via `node --test`) — mascara com `•`, edicao/backspace/paste, zeragem de buffer interno em `clear()`, recusa explicita em modo RPC plaintext.
- `packages/tui/test/passive-click-and-frame.test.ts` (via `node --test`) — clique estacionario colapsa widget, arraste (`press` != `click`) nao colapsa, clique sobre link OSC 8 passa direto, e `mapFrameRowToContent` mapeia `y` sob recorte vertical.
- `packages/coding-agent/test/extensions/code-blocks-mermaid.test.ts` — bloco aberto em stream cai em fallback, bloco fechado largo demais cai em fallback, bloco valido dentro da largura renderiza preservando copia do codigo-fonte Mermaid.

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** primitivos puramente de TUI e renderizacao visual; 0 tokens no contexto do modelo e nenhum efeito sobre ferramentas ou prompts.
- **Verificacao deterministica:**
  1. `npm run check` limpo.
  2. `node --test test/masked-input.test.ts test/passive-click-and-frame.test.ts` em `packages/tui`, e `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/extensions/code-blocks-mermaid.test.ts` em `packages/coding-agent`.
  3. Revisao visual/a11y sob `.nycode/skills/terminal-design.md`, `./test.sh` e `python3 bench/contract/speed.py`.
- **Criterios de aceite:**
  1. `MaskedInput` nunca imprime o segredo na saida renderizada, zera o buffer interno em `clear()`/`dispose()` e recusa RPC plaintext.
  2. `PassiveClickTracker` preserva selecao por arraste e cliques em links OSC 8 enquanto permite clique simples de colapso.
  3. `renderBoundedFrame` traduz cliques em paineis recortados sem deslocamento de indice.
  4. Blocos `mermaid` renderizam sob demanda quando cabem na largura da tela e caem silenciosamente para o bloco de codigo padrao quando nao cabem ou durante streaming.
- **Rollback (two-way door):** novos modulos aditivos em `packages/tui/src/components/` e um ramo isolado em `extensions/code-blocks/`; reverter o commit nao altera contratos existentes.
