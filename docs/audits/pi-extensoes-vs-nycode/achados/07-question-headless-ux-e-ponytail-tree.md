# Achado 07 — Ergonomia Headless/TUI em `question` e Paridade de Arvore em `ponytail`

- **Classificacao:** Classe A (higiene de schema/headless e ergonomia deterministica de UI; economiza 446 tokens em headless e adiciona 0 tokens extras)
- **Acao:** MELHORAR existente (`packages/coding-agent/src/extensions/question/` e `packages/coding-agent/src/extensions/ponytail/index.ts`)
- **Prioridade:** P2
- **Tamanho:** PP
- **Extensoes de origem:** `@juicesharp/rpiv-ask-user-question` (`2.16.0`, licenca `MIT`, [15-juicesharp-rpiv-ask-user-question.md](../fichas/15-juicesharp-rpiv-ask-user-question.md)) e `@dietrichgebert/ponytail` (`5.3.3`, licenca `MIT`, [07-dietrichgebert-ponytail.md](../fichas/07-dietrichgebert-ponytail.md))

## 1. Problema e Trace Concreto no nycode

Dois pequenos polimentos com alto retorno pratico apareceram na comparacao direta contra as extensoes Pi de referencia:

1. **Extensao `question` (`packages/coding-agent/src/extensions/question/`):**
   - **Desperdicio de contexto e erros em headless (`question/index.ts:20-29`, `question/ask.ts:72-82`):** a ferramenta `question` permanece em `activeTools` mesmo quando `!ctx.hasUI` (execucoes `-p`, subagentes, CI), custando **446 tokens** de schema/descricao em todo turno e induzindo modelos a chamar a ferramenta so para receber `"Error: UI not available (running in non-interactive mode)"` (`ask.ts:74`).
   - **Payloads defeituosos de LLMs (`question/index.ts:30-31`, `question/types.ts:91-103`):** `questionList()` nao decodifica JSON double-encoded (`questions` ou `options` serializados como string JSON por servidores vLLM/LiteLLM) nem remove `\r` isolado que sobrescreve linhas no terminal.
   - **Lacunas de ergonomia TUI (`question/types.ts:33-36`, `question/ask.ts:93-96`):** `OptionSchema` nao aceita `preview` markdown lado a lado para comparar opcoes (mockups/codigo/config); `Type something.` e bloqueado em `multiSelect` (`ask.ts:93-96`); e nao ha atalho (`ctrl+]`, via `KEYBINDINGS`) para recolher o dialogo inline para 1 linha enquanto o usuario rola o transcript.
2. **Extensao `ponytail` (`packages/coding-agent/src/extensions/ponytail/index.ts`):**
   - **Perda de sincronia de modo em `/tree` (`ponytail/index.ts:219-236`):** o port do nycode registra `session_start` (`index.ts:219`), mas nao registra `session_tree` (ja suportado em `core/extensions/types.ts:876,1670`). Ao navegar para um ramo anterior da sessao onde o modo era outro, `currentMode` fica obsoleto.
   - **Sem autocomplete em `/ponytail` (`ponytail/index.ts:178-203`):** `registerCommand("ponytail", ...)` omite `getArgumentCompletions` (ja suportado em `core/extensions/types.ts:1619`), obrigando o usuario a memorizar os modos e subcomandos (`off`, `terse`, `medium`, `verbose`, `ultra`, `status`, `default`).

## 2. Como as Extensoes Pi Resolvem

- **`@juicesharp/rpiv-ask-user-question@2.16.0`:**
  - `reconcile.ts:25-47`: no hook `before_agent_start`, remove a ferramenta de `activeTools` quando `!ctx.hasUI` e restaura quando `ctx.hasUI` volta a ser verdadeiro.
  - `tool/normalize-params.ts:20-22,67-78`: `prepareQuestionArguments()` desfaz double-encoding JSON de `questions`/`options` e `normalizeLineTerminators()` substitui `\r\n` -> `\n` e remove `\r` isolado.
  - `view/components/preview/preview-layout-decider.ts:36-38,160-176`: painel de `preview` markdown lado a lado em terminais >= 100 colunas (com largura de coluna estabilizada entre abas) ou empilhado abaixo em terminais estreitos, ecoando `selected preview:` na resposta (`tool/response-envelope.ts:59`).
  - `state/key-router.ts:132-139` e `ask-user-question.ts:183-211`: habilita `Type something.` tambem em `multiSelect` (combinando itens marcados + texto livre) e recolhimento inline via `Ctrl+]` preservando o estado do rascunho.
- **`@dietrichgebert/ponytail@5.3.3`:**
  - `pi-extension/index.js:26-30,129`: `getArgumentCompletions` sugerindo `off`, `terse`, `medium`, `verbose`, `ultra`, `status` (e no nycode tambem `default`).
  - `pi-extension/index.js:214-218`: listener `session_tree` restaurando `currentMode` a partir de `ctx.sessionManager.getBranch()` e atualizando o status da barra.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** omissoes em `!ctx.hasUI`, `prepareArguments` + sanitizacao de `\r`, `options[].preview` lado a lado/empilhado, `Type something.` em `multiSelect`, recolhimento inline configuravel (`ctrl+]` em `KEYBINDINGS`), e `session_tree` + `getArgumentCompletions` em `ponytail`.
- **Descartado:** substituir o schema plano amigavel do nycode (`question/types.ts:53-81`) pelo formato aninhado obrigatorio de `rpiv`, remover o timeout com countdown (`askUserQuestionTimeout`) ou os atalhos semanticos exclusivos do nycode (`Chat about this`, pular, delegar, recomendada, menu de saida no `Esc`), adicionar dependencia `@juicesharp/rpiv-config` ou portar os 9 locales externos.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **-446 tokens/turno em modo headless/subagente** (`!ctx.hasUI`); **~0 tokens extras** em modo interativo (campo opcional `preview` adiciona ~15 tokens no schema, opcionalmente omitido se nao desejado, mantendo economia liquida positiva) |
| Latencia no caminho critico | Nula (normalizacao linear de strings e verificacao O(1) de `ctx.hasUI` em `before_agent_start`) |
| Manutencao / LOC | ~220-300 LOC em `extensions/question/` + ~20 LOC em `extensions/ponytail/index.ts` |
| Seguranca | Sanitizacao de `\r` impede spoofing visual no terminal; nenhuma superficie de rede ou spawn adicional |
| Licenca / atribuicao | Implementacao clean-room inspirada em `@juicesharp/rpiv-ask-user-question@2.16.0` (`MIT`) e `@dietrichgebert/ponytail@5.3.3` (`MIT`, cujo `LICENSE` ja esta presente em `extensions/ponytail/LICENSE`) |

Riscos operacionais: (1) recolhimento via `ctrl+]` conflitar com teclados nao-US ou tmux — mitigar registrando em `KEYBINDINGS` (`packages/coding-agent/src/core/keybindings.ts`) para reconfiguracao pelo usuario; (2) restauracao de `question` em `activeTools` sobrescrever exclusao explicita via `--exclude-tools question` — mitigar guardando flag `removedByHeadlessGuard` e so restaurando se foi esta extensao quem a removeu.

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/core/keybindings.ts` — adicionar `app.question.toggleCollapse` com default `"ctrl+]"`.
- `packages/coding-agent/src/extensions/question/normalize.ts` — `normalizeLineTerminators(text)` e `prepareQuestionArguments(raw)` decodificando JSON double-encoded em `questions`/`options` e removendo `\r` isolado.
- `packages/coding-agent/src/extensions/question/types.ts` — adicionar `preview?: string` opcional em `OptionWithDesc` e `OptionSchema`.
- `packages/coding-agent/src/extensions/question/index.ts` — adicionar hook `before_agent_start` removendo `question` de `activeTools` quando `!ctx.hasUI` (com flag `removedByHeadlessGuard` para nao desfazer `--exclude-tools`), e ligar `prepareQuestionArguments` antes de `questionList`.
- `packages/coding-agent/src/extensions/question/ask.ts` e `overlay.ts` — habilitar `Type something.` tambem em `multiSelect` (retornando opcoes marcadas + texto livre combinado), renderizar painel markdown `preview` lado a lado (>= 100 cols) ou empilhado (< 100 cols) e suportar alternancia de estado recolhido em 1 linha via `app.question.toggleCollapse`.
- `packages/coding-agent/src/extensions/ponytail/index.ts` — adicionar `getArgumentCompletions` em `registerCommand("ponytail", ...)` (`index.ts:178-203`) e hook `session_tree` espelhando a restauracao de `session_start` (`index.ts:219-236`).

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type PreviewLayoutMode = "side-by-side" | "stacked";

export type QuestionViewState =
  | { readonly kind: "expanded"; readonly layout: PreviewLayoutMode }
  | { readonly kind: "collapsed"; readonly summaryLine: string };

export interface MultiSelectResult {
  readonly selectedLabels: readonly string[];
  readonly customText?: string;
}
```

### Testes

- `packages/coding-agent/test/extensions/question-hardening.test.ts` — remocao de `question` de `activeTools` quando `!ctx.hasUI` (e respeito a `--exclude-tools`), `prepareQuestionArguments` com `questions`/`options` double-encoded + remocao de `\r`, layout `side-by-side` (>= 100 cols) vs `stacked` (< 100 cols), combinacao checkbox + `Type something.` em `multiSelect`, e toggle recolhido/expandido preservando rascunho.
- `packages/coding-agent/test/extensions/ponytail-tree-completions.test.ts` — `getArgumentCompletions` filtrando prefixos (`""`, `"t"`, `"def"`) e restauracao correta de `currentMode` e status ao disparar `session_tree`.

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** melhorias puramente deterministicas de higiene de entrada, supressao em modo sem UI e ergonomia TUI; nao altera prompts de raciocinio e reduz tokens em execucoes headless.
- **Verificacao deterministica:**
  1. `npm run check` limpo.
  2. `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/extensions/question*.test.ts test/extensions/ponytail*.test.ts`.
  3. `./test.sh` e `python3 bench/contract/speed.py`.
- **Criterios de aceite:**
  1. Em sessoes `!ctx.hasUI`, `question` nao aparece em `activeTools` (economia verificada de ~446 tokens).
  2. Chamadas com `options`/`questions` JSON-stringified e `\r` isolado sao normalizadas sem erro de schema nem corrupcao visual.
  3. `options[].preview`, `Type something.` em `multiSelect` e recolhimento via `app.question.toggleCollapse` funcionam em TUI sem quebrar timeout ou atalhos existentes.
  4. `/ponytail` oferece autocomplete e restaura o modo da branch em `session_tree`.
- **Rollback (two-way door):** mudancas localizadas em duas extensoes folha (`question/` e `ponytail/index.ts`) mais um keybinding; reversao imediata sem impacto em dados persistidos.
