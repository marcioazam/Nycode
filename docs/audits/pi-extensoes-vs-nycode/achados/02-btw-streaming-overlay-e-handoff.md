# Achado 02 — `/btw` com Streaming, Overlay Nao-Capturante e Handoff

- **Classificacao:** Classe A (ergonomia de TUI e fluxo paralelo; 0 tokens no loop do agente principal)
- **Acao:** MELHORAR existente (`packages/coding-agent/src/extensions/ui/btw.ts`)
- **Prioridade:** P1
- **Tamanho:** P
- **Extensoes de origem:** `pi-btw` (`0.8.1`, licenca `MIT`, [29-pi-btw.md](../fichas/29-pi-btw.md))

## 1. Problema e Trace Concreto no nycode

O comando `/btw` em `packages/coding-agent/src/extensions/ui/btw.ts:1-136` funciona apenas como consulta bloqueante *one-shot*: faz uma unica chamada `ctx.modelRegistry.complete(...)` (`ui/btw.ts:79-93`) atras de um `BorderedLoader`, exibe a resposta num overlay capturante estatico que fecha em `Enter`/`Esc` (`ui/btw.ts:112-130`) e descarta imediatamente a conversa. Nao ha streaming, nao ha perguntas de seguimento, nao ha como consultar sem contexto da sessao principal, nao ha copia limpa sem bordas laterais e nao ha como devolver uma conclusao util ao agente principal.

Trace concreto no nycode (`34ac275fc`):

1. Enquanto o agente principal roda uma refatoracao longa, o usuario digita `/btw qual arquivo define OverlayOptions?`.
2. `ui/btw.ts:74-75` achata o historico com `transcript(sm.buildSessionContext().messages)` cortando cada `toolResult` em `500` caracteres (`ui/btw.ts:15,44`) e abre `BorderedLoader` (`ui/btw.ts:77`), bloqueando a interacao ate a resposta completa chegar.
3. Ao terminar, `ui/btw.ts:112-130` abre um overlay capturante; se o usuario quer fazer uma segunda pergunta sobre a resposta, precisa fechar (`Enter`/`Esc`) e repetir todo o contexto do zero.
4. Se o usuario tenta selecionar o texto da resposta com arraste do terminal, bordas laterais sao capturadas junto e o resultado nao pode ser injetado ou resumido para o agente principal.

Os primitivos TUI necessarios ja existem em `packages/tui/src/tui.ts`: `OverlayOptions.nonCapturing` (`tui.ts:302`), `OverlayAnchor` `"top-center"` (`tui.ts:233`), `OverlayHandle.focus()/unfocus()/isFocused()` (`tui.ts:322-337`) e eventos normalizados de mouse (`TuiMouseEvent`, `tui.ts:32-51`).

## 2. Como as Extensoes Pi Resolvem

`pi-btw@0.8.1` transforma `/btw` numa sub-sessao persistente em memoria (`SessionManager.inMemory`, `package/extensions/btw.ts:2099-2208`) com streaming, modos claros e handoff para a sessao pai:

- **Overlay nao-capturante com largura total para copia limpa:** `BtwOverlayComponent` (`package/extensions/btw.ts:1320-1731`) abre com `nonCapturing: true` em `top-center` (`btw.ts:1802-1816`), permite alternar foco sem fechar e alternar para modo `borderless` em largura total (`Alt+w`, `btw.ts:1485-1515,1818-1837`), omitindo `│` nas laterais para que `Shift+drag` copie apenas o texto.
- **`Esc` em dois estagios:** `dismissOrAbortOverlaySession()` (`package/extensions/btw.ts:1955-1966`) aborta o streaming no primeiro `Esc` mantendo a resposta parcial visivel, e fecha o overlay apenas no segundo `Esc`.
- **Modos e handoff:** `/btw:tangent` cria thread sem herdar mensagens do pai (`btw.ts:195,517-542`), `/btw:inject` entrega a transcricao extraida ao pai (`btw.ts:1203-1251,2503-2530`) e `/btw:summarize` condensa a thread com `tools: []` e `thinkingLevel: "off"` entregando via `pi.sendUserMessage` (ou `followUp` se o pai estiver ocupado, `btw.ts:2532-2560,2918-2973`).
- **Persistencia oculta por ramo:** grava entradas customizadas (`btw-thread-entry`, `btw-thread-reset`, `btw.ts:58-62`) restauradas em `session_start`/`session_tree` (`btw.ts:2623-2691`) e filtra notas visiveis no hook `context` (`btw.ts:3020-3024`).

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** streaming ao vivo, follow-up continuo na thread lateral, overlay nao-capturante sobre `@nycode/tui`, modo largura total sem bordas (`Alt+w` via `KEYBINDINGS`), `Esc` em dois estagios, `/btw:tangent`, `/btw:inject`, `/btw:summarize` e persistencia oculta por ramo.
- **Correcao de seguranca obrigatoria:** em `pi-btw`, `/btw` e `/btw:tangent` expoem `bash`/`edit`/`write` por padrao (`btw.ts:494-498`), criando risco de corrida de escrita com o agente principal. No nycode, o padrao DEVE permanecer **read-only** (sem ferramentas ou apenas ferramentas somente leitura `read`/`grep`/`find`/`ls` sob `core/permissions/gate.ts`).
- **Descartado:** escrita direta de escapes SGR de mouse `\x1b[?1000h\x1b[?1006h` em `terminal.write` (`btw.ts:1414-1416`, desnecessaria com `TuiMouseEvent`), adaptador SSH com `import()` dinamico (`btw-ssh-workspace.ts:98-105`), instalacao sob demanda de pacotes via `btw.json` (`btw-extension-tools.ts:97-115`) e atalhos configurados por `process.env.PI_BTW_FOCUS_KEYS` (substituir por `KEYBINDINGS` em `packages/coding-agent/src/core/keybindings.ts`).

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** no loop principal (nenhuma tool registrada, nenhuma mutacao do `systemPrompt` principal; historico lateral filtrado fora do contexto do pai) |
| Latencia percebida | Reducao drástica de TTFT: resposta passa a aparecer por streaming em vez de bloquear ate a conclusao completa |
| Manutencao / LOC | ~600-750 LOC em 3-4 arquivos sob `packages/coding-agent/src/extensions/ui/btw/` (cada arquivo < 800 linhas) |
| Seguranca | Padrao read-only elimina corridas de escrita no working tree; sem instalacao de pacotes externos e sem escape raw de terminal |
| Licenca / atribuicao | Implementacao clean-room inspirada em `pi-btw@0.8.1` (`MIT`, Dan Bachelder); zero dependencias adicionais |

Riscos operacionais: (1) vazamento de sessao lateral aberta apos troca de ramo ou `/reload` — mitigar descartando e abortando a sub-sessao em `session_tree` e `session_shutdown`; (2) sobreposicao de atalhos no terminal — mitigar declarando todos os defaults em `KEYBINDINGS` (`packages/coding-agent/src/core/keybindings.ts:25-120`) em vez de `matchesKey` hardcoded (ja violado em `ui/btw.ts:125`).

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/core/keybindings.ts` — adicionar defaults configuraveis: `app.btw.toggleFocus` (`alt+/`), `app.btw.toggleFullWidth` (`alt+w`).
- `packages/coding-agent/src/extensions/ui/btw.ts` — ponto de entrada da extensao registrando `/btw`, `/btw:tangent`, `/btw:clear`, `/btw:inject`, `/btw:summarize`, hooks `context`, `session_start`, `session_tree`, `session_shutdown`.
- `packages/coding-agent/src/extensions/ui/btw-session.ts` — gerenciamento da thread lateral em memoria, streaming sobre `ctx.modelRegistry.stream(...)` (ou sub-sessao read-only), abort em dois estagios, sumarizacao sem ferramentas e persistencia oculta por ramo via `appendEntry`.
- `packages/coding-agent/src/extensions/ui/btw-overlay.ts` — componente de overlay `nonCapturing: true` em `top-center`, alternancia de foco, modo `borderless` largura total, composer inline para follow-up e rolagem via eventos normalizados de `@nycode/tui`.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type BtwMode = "contextual-readonly" | "tangent-readonly";

export type BtwWidthMode = "framed" | "full-borderless";

export type BtwTurnState =
  | { readonly kind: "idle" }
  | { readonly kind: "streaming"; readonly controller: AbortController; readonly partialText: string }
  | { readonly kind: "aborted"; readonly partialText: string };

export type BtwHandoffAction =
  | { readonly kind: "inject"; readonly transcript: string }
  | { readonly kind: "summarize"; readonly summary: string };

export interface BtwThreadEntry {
  readonly mode: BtwMode;
  readonly question: string;
  readonly answer: string;
  readonly timestamp: number;
}
```

### Testes

- `packages/coding-agent/test/extensions/btw-session.test.ts` — modo `contextual-readonly` vs `tangent-readonly`, filtro do hook `context` (notas/entradas BTW nunca vazam ao prompt principal), persistencia e restauracao em `session_tree`, `inject` e `summarize` (incluindo entrega como `followUp` quando sessao principal esta ocupada).
- `packages/coding-agent/test/extensions/btw-overlay.test.ts` — `Esc` em dois estagios (1o aborta streaming mantendo texto parcial, 2o fecha), alternancia `framed`/`full-borderless` sem caracteres `│`, e verificacao de uso exclusivo de `KEYBINDINGS` (zero `matchesKey` hardcoded).

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** altera apenas o canal lateral sob demanda do usuario e a ergonomia TUI; nao modifica system prompt, ferramentas nem politicas do loop principal do agente (0 tokens/turno).
- **Verificacao deterministica:**
  1. `npm run check` sem erros ou avisos.
  2. Testes unitarios e de componente com `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/extensions/btw-*.test.ts`.
  3. Verificacao interativa em tmux (seguindo `.nycode/skills/interactive-testing.md`) cobrindo streaming, `Alt+w`, `Esc` 2 estagios e `/btw:summarize`, mais `python3 bench/contract/speed.py` e `./test.sh`.
- **Criterios de aceite:**
  1. `/btw <pergunta>` transmite resposta em streaming num overlay nao-capturante e aceita follow-ups continuos.
  2. `Alt+w` (configuravel via `KEYBINDINGS`) remove bordas laterais para copia limpa; `Esc` aborta antes de fechar.
  3. `/btw:tangent`, `/btw:inject` e `/btw:summarize` funcionam com sessao principal ociosa ou ocupada, sem jamais permitir escrita de arquivos no workspace por padrao.
  4. Overhead fixo no contexto do agente principal permanece 0 tokens.
- **Rollback (two-way door):** restaurar `packages/coding-agent/src/extensions/ui/btw.ts` e remover os dois keybindings em `core/keybindings.ts`; entradas customizadas antigas de sessao sao ignoradas com seguranca por sessoes sem a extensao.
