# Achado 22: Compaction com Reuso de Cache (`skipCacheWrite`), PTL Progressivo e Reidratacao Pos-Resumo

- **Classe**: **B** (altera o formato de requisicao da sumarizacao, adiciona fallback PTL/non-stream, regra anti-spoofing e injeta arquivos reidratados apos o resumo; exige eval)
- **Prioridade**: **P1 (Alta economia potencial em tokens/custo de compaction e maior resiliencia contra falhas de overflow)**

## Problema

Hoje, toda sumarizacao do `nycode` paga custo cheio de `cache_write` ou sem cache:

1. `buildSummarizationContext` (`packages/coding-agent/src/core/compaction/compaction.ts:682-693,721-739`) serializa todo o historico em texto plano dentro de `<conversation>` e envia uma requisicao **isolada** com `SUMMARIZATION_SYSTEM_PROMPT` distinto, zero tools e `cacheRetention: "none"` (`compaction.ts:628-636`). Isso joga fora todo o prefixo quente `[systemPrompt + tools + historico]` que acabou de ser usado nos turnos anteriores.
2. Em `completeSummarization` (`compaction.ts:585-638`) e `agent-session.ts:3254-3260`, se a chamada de resumo exceder a janela (`overflow`), responder `stopReason === "length"` ou falhar o stream SSE com corpo vazio (`finish(other)`), o `nycode` retenta no maximo erros transientes de rede e falha na primeira ocorrencia de overflow/length do resumo.
3. Apos compactar, `nycode` preserva apenas a lista textual `<read-files>` / `<modified-files>`, deixando o modelo gastar turnos extras relendo os arquivos principais de trabalho.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/core/src/runtime/methods/compact-active.ts:305-395`, `apps/zcode-cli/packages/core/src/runtime/helpers/provider-request-messages.ts:580-602`, `apps/zcode-cli/packages/core/src/runtime/helpers/compact-selection.ts:31-65`, `apps/zcode-cli/packages/core/src/runtime/methods/compact-active-helpers.ts:26-99`, `apps/zcode-cli/packages/core/src/runtime/methods/compact-summary-model-request.ts:77-112`, `apps/zcode-cli/packages/core/src/compact/prompt.ts:40` e `apps/zcode-cli/packages/core/src/runtime/helpers/compact-post-reminders.ts:45-120` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. **Reuso de prefixo com `skipCacheWrite`**: `compact-active.ts:342-351` monta a requisicao de sumarizacao sobre o *mesmo* prefixo da sessao (`tools` e historico de mensagens) adicionando o prompt de compactacao ao final com `skipCacheWrite: true`. `finalizeLatestNonSystemMessageCacheControl` (`provider-request-messages.ts:590-601`) move o marcador `ephemeral` para a mensagem *anterior* ao prompt de resumo, colhendo ~90% de desconto `cacheRead` na entrada inteira sem gravar entrada descartavel de cache.
  2. **Recuperacao progressiva de `prompt_too_long` + fallback `stream -> generateText`**: `reselectEntriesAfterPromptTooLong` e `truncateEntriesAfterPromptTooLong` (`compact-active.ts:305-384`) reduzem rodadas preservadas, podam turnos antigos e removem midia (`stripMediaForSummary`) em ate 3 tentativas. Em paralelo, `runCompactSummaryModelRequest` (`compact-summary-model-request.ts:91-112`) barra SSE vazio sem bloco nem stop reason valido e cai para chamada nao-streaming.
  3. **Anti-spoofing de turnos user**: `compact/prompt.ts:40` (**81 tokens** `o200k_base`) instrui explicitamente a nunca atribuir texto formatado como `"user: ..."` dentro de respostas assistant a pedidos ou aprovacoes do usuario.
  4. **Reidratacao limitada pos-compactacao**: `buildPostCompactFileRestore` (`compact-post-reminders.ts:45-120`) rele ate 5 arquivos recentes dentro de um orcamento de tokens checando regras `deny` tanto no caminho canonico quanto no `requestedPath`.

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/core/src/runtime/helpers/provider-request-messages.ts:590-596
const cacheControlIndex =
  options.skipCacheWrite === true
    ? findPreviousNonSystemMessageIndex(messages, latestIndex - 1)
    : latestIndex;
if (cacheControlIndex === undefined) return undefined;
```

## Como o nycode faz hoje (`~/source/nycode-audit-zcode`)

- **Arquivos e linhas**: `packages/coding-agent/src/core/compaction/compaction.ts:585-638,682-740` e `packages/coding-agent/src/core/agent-session.ts:3254-3298`.
- `compaction.ts` paga custo integral de entrada sem aproveitar o prefixo ja cacheado pela sessao (porque troca o array de mensagens por `<conversation>` serializado + `SUMMARIZATION_SYSTEM_PROMPT` + `tools: undefined`), tem uma unica tentativa de overflow (`_overflowRecoveryAttempted` em `agent-session.ts:3255`) e nao possui reidratacao automatica de arquivos nem fallback não-streaming no resumo. Note-se que o prompt do `nycode` em si permanece superior em concisao (**253 tokens** vs **2.391 tokens** no ZCode).

## Diferenca concreta

- **Necessario testar em eval**:
  1. Opcao de compaction "forked cache-hit": enviar o mesmo `[system + tools + messages]` + prompt enxuto do `nycode` (253 tok + 81 tok anti-spoofing) com marcador de cache mantido na penultima mensagem e **nao** criar cache write no prompt de resumo.
  2. Poda progressiva quando a propria chamada de compactacao receber `prompt_too_long` ou stream vazio (`generateText` / `completeSimple` sem streaming como fallback) + checagem de anti-spoofing no prompt de resumo.
  3. Reidratacao opt-in (ou limite baixo, ex.: top-2/3 arquivos recentes com cap de tokens estrito) — testar separadamente se economiza turnos de releitura vs aumento de tokens logo apos compact.

## Beneficio esperado

- Reduz em ate **80–90%** o custo em dolares das entradas da chamada de compactacao em provedores com prompt caching (Anthropic/prefix-cache).
- Evita aborto total de sessoes muito densas quando a propria requisicao de compactacao estoura o limite da janela.

## Custo

- **Tokens/turno**: **0** em turnos normais; **+81 tokens** no prompt apenas durante o evento de compactacao se incluir a clausula anti-spoofing (`compact/prompt.ts:40`). Reidratacao de arquivos adiciona ~2k–8k tokens imediatos apos compact se habilitada (risco de apressar o proximo threshold -> exige medicao em eval!).
- **Latencia**: reduz TTFT da compactacao quando o cache bate `cacheRead`; +1 retry so em falhas de overflow/stream vazio.
- **Manutencao**: media (~150 linhas entre `compaction.ts` e adaptador de cache `skipCacheWrite`).

## Riscos e armadilhas

- Enviar historico + `tools` reais para compactacao exige reforcar instrucao contra `tool_use` (ou `toolChoice: "none"` onde suportado; `compaction.ts:746-748` ja falha fechado se o modelo tentar chamar tool). Em provedores sem prompt cache, manter o fallback textual compactado (`serializeConversation`) que usa menos tokens brutos de tool calls!
- Reidratar arquivos automaticamente apos compactacao pode reduzir memoria util livre logo apos o resumo — validar separadamente em benchmark longo antes de ativar por padrao.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao nativa no `nycode`.

## Proposta de desenho no nycode

- `packages/coding-agent/src/core/compaction/compaction.ts:618-753`: suportar modo cache-reuse (ativado quando o modelo possui prompt caching ativo e cache quente recente < TTL) mantendo o prefixo da sessao + `cacheControl` no ultimo turno de chat, e poda progressiva em `prompt_too_long`.
- `packages/coding-agent/src/core/compaction/compaction.ts:585-638`: fallback não-streaming caso `streamFn` devolva stream vazio/abortado sem conteudo.

## Testes previstos

- Teste offline com provider `faux` verificando que `compact` emite o mesmo prefixo `system + tools` da sessao anterior e posiciona o cache marker antes da mensagem de compactacao.
- Teste simulando `prompt_too_long` na compactacao reduzindo lotes antigos ate caber e emitindo resumo valido.

## Plano de eval (`packages/evals` / `bench/`)

- **Baseline vs Candidato** em `bench/` (Terminal-Bench / sessoes longas multi-compactacao com Anthropic/GLM, nunca re-rodando referencias vanilla conforme `docs/bench/RUNBOOK.md`):
  1. Medir **custo USD total por tarefa**, `cache_read` durante `compact` e taxa de sucesso (`AHEAD_P`) em dois bracos: (A) `cache-reuse + PTL fallback + anti-spoofing` e (B) `+ post-compact file restore`;
  2. Garantir zero aumento em chamadas spurias de tool durante sumarizacao (`toolCallCount === 0`) e zero regressao em aderencia pos-compact.

## Criterios de aceite e rollback

- **Aceite**: reducao mensuravel de custo por compactacao em sessoes com cache ativo e zero perda de `AHEAD_P`.
- **Rollback**: flag/parametro voltando imediatamente ao `buildSummarizationContext` textual existente com `cacheRetention: "none"`.
