# 17. Loop: parada por repetição, retry efêmero de argumento inválido, aviso de interrupção e duração

- Classe: **B** · Prioridade: P1 · Tamanho: P-M · Candidatos: KA1, KA2, KA3, KA7
- Área: [01. Loop e sessão](../comparacoes/01-loop-e-sessao.md)

## O que o Kimi Code faz

1. Repeat breaker: lembretes nas sequências 3, 5, 8 e 12 de chamadas idênticas entre passos e parada do turno com
   `stopReason: 'repeat_breaker'` acima de 12 (`packages/agent-core-v2/src/agent/toolDedupe/toolDedupeService.ts:145`,
   `toolDedupe.ts:18`).
2. Argumento inválido: a tentativa inteira é descartada e a nova sai com uma mensagem de sistema temporária que não fica no
   histórico (`packages/core/src/llm/policy/settle.ts:228`, `packages/core/src/llm/tool-arguments.ts:105`).
3. Interrupção pelo usuário vira resultado que proíbe retry automático (`packages/core/src/utils/abort.ts:25`).
4. `Wall time: X s` em resultados de tools lentas (`packages/agent-core-v2/src/agent/contextMemory/toolResultRender.ts:35`).

## Como o nycode faz

1. Aviso de repetição a partir de 3 chamadas idênticas, no máximo 3 avisos, sem parada
   (`packages/agent/src/agent-loop.ts:311-336`).
2. Validação na execução; o erro vira resultado persistido e reenviado a cada passo (`agent-loop.ts:913`).
3. `Operation aborted` (`agent-loop.ts:803`, `:898`).
4. `durationMs` medido (`agent-loop.ts:1021`), não mostrado ao modelo.

## Benefício e tokens (o200k_base)

1. Laço que ignora 3 avisos hoje roda até o limite de turnos; a parada corta o gasto.
2. Cada argumento inválido persistido custa dezenas a centenas de tokens em todos os passos seguintes; o aviso efêmero custa
   28 tokens uma vez.
3. Aviso de interrupção: 52 tokens contra 2, só quando o usuário interrompe; evita que o modelo repita a ação cancelada.
4. 9 tokens por resultado lento (por exemplo acima de 5 s).

## Riscos

Mudam o que o modelo vê e quando o turno para: exigem eval. A parada não pode disparar em polling legítimo (já há
`isExemptFromLoopStreak` no nycode).

## Spec de execução

1. Parada: após `maxLoopWarnings` avisos ignorados e mais N repetições, encerrar o turno com `stopReason: "loop_stopped"` e
   mensagem ao usuário; configurável e desligável pela mesma variável de hoje.
2. Retry efêmero: em `validateToolArguments` falho para todas as chamadas da mensagem, não persistir a mensagem do assistente;
   refazer a chamada ao provedor com uma mensagem de sistema transitória; limite de 2 retries por passo.
3. Interrupção: quando o abort vem do usuário (sinal marcado), usar o texto do Kimi adaptado; abort programático continua
   `Operation aborted`.
4. Duração: anexar `Wall time` a resultados acima de 5 s de `bash`, `grep`, `find`, web e subagente.
5. Eval: `packages/evals` com tarefas que provocam laço, argumento inválido (schema estrito) e interrupção; baseline main ×
   candidato, mesmas sementes; registrar acerto, tokens e turnos.

## Aceite

Eval sem queda de acerto; tokens totais iguais ou menores; nenhum teste de loop existente quebrado.

## Rollback

Cada item atrás de flag; desligar ou reverter.
