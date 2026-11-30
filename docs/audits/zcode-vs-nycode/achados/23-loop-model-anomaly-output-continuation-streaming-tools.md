# Achado 23: Guarda `model_anomaly` Intra-Turno, Continuacao `length` (3x) e Tools Read-Only em Streaming

- **Classe**: **B** (injeta lembretes e prompts ocultos no loop do agente e altera paralelismo/recuperacao intra-turno; exige eval)
- **Prioridade**: **P1 (Alto retorno contra loops travados e respostas cortadas no meio)**

## Problema

Em `packages/agent/src/agent-loop.ts`, tres situacoes comuns de falha ou ineficiencia degradam a taxa de conclusao e a latencia:

1. **Loop identico intra-turno sem freio**: `executeToolCalls` (`agent-loop.ts:518-533`) executa indefinidamente chamadas identicas consecutivas (ex.: repetir o mesmo `read` ou `bash` com erro identico) e grandes sequencias de calls no mesmo turno sem aviso ao modelo ate estourar janela ou iteracoes.
2. **Corte silencioso por `stopReason === "length"`**: quando o modelo atinge `maxTokens` sem emitir `toolCall` (`agent-loop.ts:251-287`), o turno termina truncado (e em `modes/print-mode.ts:160-163` encerra com erro `exitCode = 1`). Quando ha `toolCall` sob `length`, falha todas de vez (`failToolCallsFromTruncatedMessage`) mesmo em casos onde texto previo completo podia prosseguir via continuacao.
3. **Espera serial de stream + lote binario de tools**: `agent-loop.ts:251,526-532` espera o stream inteiro acabar antes de iniciar ferramentas read-only ja finalizadas no stream (desperdicando I/O paralelo durante geracao de texto seguinte) e derruba o **lote inteiro** para execucao sequencial sempre que qualquer unica ferramenta do lote tiver `executionMode === "sequential"` (ex.: 4 `read` + 1 `edit` acabam rodando 1 por vez).

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/core/src/runtime/helpers/model-anomaly.ts:23-113`, `apps/zcode-cli/packages/core/src/runtime/methods/turn-output-token-continuation.ts:24-75`, `apps/zcode-cli/packages/core/src/runtime/methods/streaming-tool-coordinator.ts:198-263` e `apps/zcode-cli/packages/core/src/runtime/methods/streaming-recovery.ts:14-110` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `detectRepeatedToolCallWarnings` (`model-anomaly.ts:23-62`): rastreia streak consecutivo por assinatura canonica `toolName:stableJson(input)` (limiar default **3**) e `detectToolCallBudgetWarning` (`64-91`) monitora contagem por turno, injetando `<system-reminder>` curto (**57 tokens** na repeticao, **44 tokens** no orcamento, teto de 3 avisos no turno).
  2. `classifyOutputTokenContinuation` (`turn-output-token-continuation.ts:24-69`): quando `toolCallCount === 0` e `finishReason === "length"` (ou raw `max_tokens`/`model_context_window_exceeded`), preserva a resposta parcial e injeta ate **3** continuacoes ocultas com `OUTPUT_TOKEN_CONTINUE_PROMPT` (**39 tokens** `o200k_base`) antes de falhar.
  3. `streaming-tool-coordinator.ts:198-263` + `streaming-recovery.ts:14-85`: inicia ferramentas read-only concorrentes enquanto blocos seguintes ainda chegam no SSE; se o stream cair no meio, consolida `latest_committed_tool_result` (ate 10 recuperacoes) sem re-executar o que ja foi efetivado. Alem disso, executa lotes mistos separando apenas chamadas com efeitos colaterais de blocos read-only paralelos (`batch-runner.ts`).

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/core/src/runtime/methods/turn-output-token-continuation.ts:24-26,39-50
export const OUTPUT_TOKEN_CONTINUE_PROMPT =
  "Output token limit hit. Resume directly — no apology, no recap of what you were doing. Pick up mid-thought if that is where the cut happened. Break remaining work into smaller pieces.";
```

## Como o nycode faz hoje (`~/source/nycode-audit-zcode`)

- `packages/agent/src/agent-loop.ts:251-287`: so retoma turno automaticamente se `toolCalls.length > 0` ou se `finishTurn` devolver `{ action: "continue" }`. Truncamento por `length` sem tool calls termina o turno imediatamente (`print-mode.ts:160-163` falha com exit 1).
- `agent-loop.ts:518-533`: ou roda *todas* em `executeToolCallsParallel`, ou *todas* em `executeToolCallsSequential` se `hasSequentialToolCall` for `true`.
- Nao ha detector de streak repetido de tool calls nem execucao antecipada durante streaming.

## Diferenca concreta

- **Necessario avaliar**:
  1. Detector leve de streak repetido (`>= 3` chamadas identicas seguidas no turno) e `OUTPUT_TOKEN_CONTINUE_PROMPT` (max 2-3 vezes em `stopReason === "length"` sem toolCall) dentro de `packages/agent/src/agent-loop.ts` (ou extensao de harness configuravel);
  2. Particionar `executeToolCalls` em grupos contiguos (`parallel` para consecutive read-only vs `sequential` so onde `executionMode === "sequential"`), muito simples de implementar sem risco;
  3. Avaliar separadamente execucao read-only durante streaming + recovery de stream parcial caso os ganhos de latencia justifiquem a complexidade no `agent-loop.ts`.

## Beneficio esperado

- Interrompe loops cegos que desperdicam 10–30 turnos repetindo a mesma leitura/comando com mesmo erro.
- Evita respostas quebradas/abortadas ao atingir limite de output tokens em patches ou explicacoes longas.
- Reduz latencia de lotes mistos (`[read, read, read, edit]`) paralelizando as leituras preservando a ordem do `edit`.

## Custo

- **Tokens/turno**: **0 tokens** em turnos saudaveis. **+57 tokens** apenas se houver 3 chamadas identicas seguidas; **+44 tokens** so no estouro do budget de turno; **+39 tokens** so em continuacao apos `length`.
- **Latencia**: reduz latencia em lotes mistos e streams multi-tool.
- **Manutencao**: baixa para streak detector + continuacao `length` + lotes contiguos (~80 linhas em `agent-loop.ts`); alta para `streaming-tool-coordinator` completa (~350 linhas + anchor recovery no `SessionManager`).

## Riscos e armadilhas

- Em `detectRepeatedToolCallWarnings`, comandos validos como polling (`sleep` / verificar status de build) podem repetir `bash` com mesmo argumento — o limiar precisa ignorar ou ser maior para polling/wait, ou usar texto nao-bloqueante que apenas avisa sem cancelar execucao.
- `streaming-tool-coordinator` muda ordem temporal de eventos (`tool_execution_start` antes de `message_end`), exigindo adaptacao cuidadosa em UI/RPC e testes de `SessionManager` / `agent-session.ts`. Priorizar os 3 mecanismos de menor atrito (`model_anomaly`, `length` continuation e particionamento em grupos) antes da execucao especulativa em streaming.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao nativa no `@nycode/agent`.

## Proposta de desenho no nycode

- `packages/agent/src/agent-loop.ts:272-308,518-533`:
  - Agrupar `toolCalls` em runs contiguos por `executionMode !== "sequential"` vs `"sequential"` preservando ordem exata de resultados.
  - Rastrear `lastCallSig` + `streak` por loop; no 3o hit consecutivo identico, anexar nota curta no ultimo `toolResult` ou mensagem user sintetica (`max 2-3x`).
  - Se `message.stopReason === "length" && toolCalls.length === 0`, optar (via opcoes do loop) por ate 3 continuacoes curtas (`39` tok) antes de encerrar como incompleto.

## Testes previstos

- `packages/agent/test/`: (a) 3 `toolCalls` identicos consecutivos emitem aviso sem quebrar turno seguinte distinto; (b) stream com `stopReason: "length"` e `toolCalls: []` dispara continuacao automatica ate concluido (`<= 3` tentativas); (c) lote `[read, read, edit]` executa os 2 `read` em paralelo e `edit` sequencial mantendo indices de `toolResults`.

## Plano de eval (`packages/evals` / `bench/`)

- **Baseline vs Candidato**: executar benchmark com provider `faux` (injecao de `stopReason: "length"` em `bench/faults`) e subconjunto real (`multi` / Terminal-Bench) comparando taxa de sucesso (`AHEAD_P`), total de turnos de loop infinito, latencia media e custo total USD (respeitando `docs/bench/RUNBOOK.md` sem re-rodar referencia vanilla).

## Criterios de aceite e rollback

- **Aceite**: resolucao de 100% dos cortes sinteticos `length`, queda de loops identicos e `<= 1.02x` no custo total medio das tarefas normais.
- **Rollback**: flags independentes em `AgentLoopConfig` (`enableLoopWarning`, `maxOutputContinuations`, `mixedBatchGrouping`).
