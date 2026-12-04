# Achado 01 — Diagnostico Observacional de Contexto e Injecoes (`/context`)

- **Classificacao:** Classe A (melhoria invariante de modelo; diagnostico/observabilidade com 0 tokens no loop do LLM)
- **Acao:** MELHORAR existente (`packages/coding-agent/src/extensions/context-usage/index.ts`)
- **Prioridade:** P1
- **Tamanho:** P
- **Extensoes de origem:** `pi-context-view` (`0.9.0`, licenca `MIT`, [25-pi-context-view.md](../fichas/25-pi-context-view.md))

## 1. Problema e Trace Concreto no Nycode

Hoje, o comando `/context` em `packages/coding-agent/src/extensions/context-usage/index.ts:19-48` le apenas os tres campos agregados de `ctx.getContextUsage()` (`tokens`, `contextWindow`, `percent`) e exibe um toast de quatro linhas (`Used`, `Window`, `Free`). Quando uma sessao cresce rapidamente ou sofre compactacoes precoces, o operador nao consegue descobrir qual componente domina a janela (system prompt base, arquivos de instrucao, habilidades, schemas de ferramentas built-in/custom/MCP, historico de mensagens, blocos de `thinking` ou saidas de ferramentas) nem identificar extensoes que ampliam o prompt ou alteram o payload HTTP antes do envio ao provedor.

Trace concreto no Nycode (`34ac275fc`):

1. O usuario executa `/context` apos conectar dois servidores MCP e rodar testes com saidas extensas.
2. `contextUsageExtension` (`packages/coding-agent/src/extensions/context-usage/index.ts:38-47`) executa `ctx.ui.notify(formatContextUsage(ctx.getContextUsage(), ctx.model?.contextWindow), "info")`.
3. O retorno mostra apenas `Used: 94,200 tokens (47.1%) / Window: 200,000 tokens / Free: 105,800 tokens` (`index.ts:31-35`).
4. A unica alternativa existente, `/diagnostico` (`packages/coding-agent/src/extensions/diagnostico/index.ts:1-150`, `contexto.ts:1-158`), lista metadados de runtime e trilha de eventos, sem quebrar tokens por categoria nem comparar o payload real contra a projecao da sessao.

Os ganchos necessarios ja estao presentes no core do nycode: `context_with_system`, `before_provider_request`, `cache_warming_decision`, `agent_settled` e `session_compact_failed` em `packages/coding-agent/src/core/extensions/types.ts:831,917,923,1055,1663,1672,1674,1678,1694`, alem de `buildSessionProjection` em `packages/coding-agent/src/core/session-manager.ts:258,547,1514`.

## 2. Como as Extensoes Pi Resolvem

`pi-context-view@0.9.0` separa captura *observe-only*, modelo puro e visualizacao interativa com custo zero no contexto do modelo:

- **Captura fora do caminho critico:** no hook `context_with_system`, `captureRequest()` (`src/capture/request.ts:121-135`) compara o request contra `sessionManager.buildSessionProjection()`, clona apenas o delta (`trimMatchedEnds` + `structuredClone`) e delega o calculo pesado para `setImmediate` em `SnapshotBuilder` (`src/capture/builder.ts:43-46`). O handler retorna `undefined` e nunca altera o request.
- **Redacao obrigatoria em memoria:** `redactMessage()` (`src/capture/redact.ts:19-64`) substitui base64 de imagens por `<size omitted>`, descarta `textSignature` e mascara `thinkingSignature`/`thoughtSignature` preservando o comprimento para estimativa de tokens. `SnapshotStore` (`src/snapshot.ts:160-191`) retem apenas o ultimo snapshot em memoria e o limpa em `session_shutdown`.
- **Guarda de payload diferido (`PayloadGuard`):** em `before_provider_request`, `PayloadGuard.accept()` (`src/capture/guard.ts:99-110,160-179`) copia apenas containers JSON (compartilhando strings imutaveis) e agenda comparacao assincrona dos canais de ferramentas e mensagens para `openai-completions`, `openai-responses` e `anthropic-messages` (`src/capture/payload.ts:32`), revelando mutacoes tardias como `payload-change` e `payload-tool-change` em `/context injections`.
- **Mapa proporcional com escala `Window`/`Fit`:** `calculateFitMapScale()` (`src/ui/usage-map.ts:41-51,85-93`) usa escala total (`Window`) ou zoom em `115%` do uso atual com piso de `10.000` tokens (`Fit`), evitando que sessoes pequenas em janelas de 200k-1M tokens desaparecam em poucas celulas.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** decomposicao de uso por categoria, mapa proporcional `Window`/`Fit`, subcomando `/context injections` observe-only sobre `context_with_system` + `before_provider_request`, redacao antes da retencao em memoria e `PayloadGuard` diferido com `setImmediate`.
- **Descartado (complexidade desnecessaria no Nycode):** `SilentProbe` (`src/probe/silent-probe.ts`, `src/probe/trigger.ts`, ~611+ LOC), que injeta um turno sintetico vazio e aborta em `turn_start` correndo risco de acionar hooks de terceiros; no Nycode, antes do primeiro turno basta ler `ctx.getSystemPrompt()`, ferramentas ativas e `buildSessionProjection()`. Tambem descartar os ~3.900 LOC de TUI dedicada (`usage-view.ts` + `injections-view.ts`), mantendo a apresentacao enxuta com componentes de `@nycode/tui`.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** (0 tools registradas, 0 alteracoes no `systemPrompt`, apenas comando slash `/context [usage\|injections]`) |
| Latencia no caminho critico | Negligenciavel (< 0,5 ms): copia rasa em `before_provider_request` e diff/analise diferidos em `setImmediate` dentro de `try/catch` |
| Manutencao / LOC | ~450-650 LOC divididos em 4-5 arquivos sob `packages/coding-agent/src/extensions/context-usage/` (abaixo do teto de 800 linhas e 7 arquivos) |
| Seguranca e privacidade | Redacao obrigatoria de base64 de imagens e assinaturas opacas antes da retencao; armazenamento somente em RAM, limpo em `session_shutdown`; zero gravacao de prompts em disco e zero trafego de rede |
| Licenca / atribuicao | Implementacao clean-room inspirada em `pi-context-view@0.9.0` (`MIT`, Copyright 2026 Dmitry Makarov); zero dependencias externas |

Riscos operacionais: (1) provedores com formatos de payload nao cobertos pelos tres adaptadores iniciais — mitigar com fallback `unknown-payload-shape` sem lancar excecao; (2) alocacao de memoria em sessoes com imagens grandes — mitigado pela redacao imediata de `image` blocks na entrada de `captureRequest`.

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/extensions/context-usage/index.ts` — comando `/context [usage|injections]` com `getArgumentCompletions`, registro dos hooks observe-only (`context_with_system`, `before_provider_request`, `message_start`, `message_end`, `agent_settled`, `session_shutdown`) e fallback pre-primeiro-turno via `buildSessionProjection()`.
- `packages/coding-agent/src/extensions/context-usage/capture.ts` — `redactMessage()`, `SnapshotStore` (ultimo snapshot em memoria), captura do delta e comparador diferido `PayloadGuard` via `setImmediate`.
- `packages/coding-agent/src/extensions/context-usage/breakdown.ts` — calculo puro das categorias de uso (system prompt base, arquivos de instrucao, habilidades, tools built-in/custom/MCP, mensagens usuario/assistente/thinking, tool calls/results, reserva de compactacao) e proveniencia de secoes/injecoes.
- `packages/coding-agent/src/extensions/context-usage/usage-map.ts` — funcao pura do mapa proporcional em grade com modos `window` e `fit`.
- `packages/coding-agent/src/extensions/context-usage/view.ts` — renderizacao TUI compacta em overlay/texto com alternancia `Window`/`Fit` (usando `KEYBINDINGS`) e fallback textual quando `!ctx.hasUI`.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type ContextCategoryId =
  | "system-base"
  | "project-docs"
  | "capabilities"
  | "tools-builtin"
  | "tools-mcp"
  | "tools-extension"
  | "messages-user"
  | "messages-assistant"
  | "thinking"
  | "tool-io"
  | "compaction-reserve";

export interface CategoryUsage {
  readonly id: ContextCategoryId;
  readonly label: string;
  readonly tokens: number;
}

export type PayloadDiffItem =
  | { readonly kind: "payload-tool-change"; readonly toolName: string; readonly deltaTokens: number }
  | { readonly kind: "payload-message-change"; readonly index: number; readonly deltaTokens: number }
  | { readonly kind: "payload-unsupported-api"; readonly api: string };

export interface RequestSnapshot {
  readonly id: number;
  readonly capturedAt: number;
  readonly api: string;
  readonly modelId: string;
  readonly categories: readonly CategoryUsage[];
  readonly payloadDiffs: readonly PayloadDiffItem[];
}
```

### Testes

- `packages/coding-agent/test/extensions/context-usage-breakdown.test.ts` — categorias de uso, redacao de imagens base64 e assinaturas (`textSignature`, `thinkingSignature`, `thoughtSignature`), calculo de escala `window` vs `fit` (incluindo piso de 10k tokens e janela maior que uso).
- `packages/coding-agent/test/extensions/context-usage-guard.test.ts` — captura observe-only (retorna `undefined`), deteccao de `payload-tool-change` e `payload-message-change` em `before_provider_request` para `openai-completions`, `openai-responses` e `anthropic-messages`, limpeza em `session_shutdown`, e degradacao silenciosa em payload desconhecido.
- `packages/coding-agent/test/extensions/context-usage-command.test.ts` — `/context`, `/context usage`, `/context injections` antes do primeiro turno (fallback sem turno sintetico) e em modo headless (`!ctx.hasUI`).

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** nao injeta prompts, nao adiciona ferramentas e nao altera decisoes de raciocinio do LLM; toda a logica e deterministica e local (0 tokens/turno).
- **Verificacao deterministica:**
  1. `npm run check` sem erros ou avisos.
  2. Suites novas via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/extensions/context-usage-*.test.ts` (cobertura >= 80% no diff).
  3. `./test.sh` e `python3 bench/contract/speed.py` validando ausencia de regressao de latencia por turno.
- **Criterios de aceite:**
  1. `/context` exibe decomposicao por categoria e mapa proporcional com alternancia `Window`/`Fit`.
  2. `/context injections` lista secoes e reporta mutacoes introduzidas em `before_provider_request` sem modificar o request.
  3. Nenhum byte base64 de imagem ou assinatura opaca permanece no snapshot; `session_shutdown` libera toda referencia.
  4. Overhead no contexto do modelo verificado igual a 0 tokens.
- **Rollback (two-way door):** extensao isolada em `packages/coding-agent/src/extensions/context-usage/`; reverter o commit restaura o comportamento anterior de 48 linhas sem migracao de sessao nem alteracao de formato em disco.
