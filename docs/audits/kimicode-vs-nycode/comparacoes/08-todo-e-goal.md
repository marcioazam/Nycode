# 08. Todo e goal: Kimi Code x nycode

Escopo: lista de tarefas do modelo (lembretes, dicas) e objetivos longos (quem decide que acabou, orçamentos, fila).

## Kimi Code

1. `TodoList` (`packages/agent-core-v2/src/features/todo/todoFeature.ts:7`, descrição de 462 tokens): lembrete após 10
   passos sem escrita e 10 entre lembretes (`packages/agent-core-v2/src/features/todo/todoListReminder.ts:7-8`, `:39-40`);
   o retorno da tool traz `nextStepHint` (zero ou mais de um `in_progress`, último item aberto) e a telemetria mede
   aderência ao lembrete (nota de `inventario/agent-core-v2-08.md`). O changelog mostra o limiar oscilando 10 → 5 → 10
   entre 2.3.0 e 2.5.0.
2. Goal operado pelo próprio modelo: `CreateGoal`, `GetGoal`, `SetGoalBudget`, `UpdateGoal`
   (`packages/agent-core-v2/src/features/goal/goalFeature.ts:18`; 428 tokens de descrição) e lembrete ativo de 619
   tokens. Orçamentos rígidos de turnos, tokens e relógio, com um passo de graça sem tools ao estourar; o modelo não pode
   pausar; objetivo escapado em `<untrusted_objective>`.
3. Headless: `kimi -p '/goal ...'` sai com 0 (concluído), 3 (bloqueado) ou 6 (pausado) e um resumo JSON
   (`apps/kimi-code/src/cli/goal-prompt.ts`).
4. Fila persistida de próximos goals (`upcoming-goals.json`, `apps/kimi-code/src/tui/goal-queue-store.ts:40`).

## nycode

1. `todo` (`packages/coding-agent/src/extensions/todo/index.ts:491`): lembrete a cada 10 chamadas (`EVERY`,
   `packages/coding-agent/src/extensions/todo/stale-reminder.ts:32`), modo estrito na UI; sem `nextStepHint` no
   retorno.
2. `/goal` é comando do usuário julgado por um avaliador LLM externo (`EVALUATOR_SYSTEM`,
   `packages/coding-agent/src/extensions/goal/index.ts:343`), o que impede o modelo de declarar a própria vitória.
3. Orçamentos já existem desde o #460: `--budget-tokens` e `--max-minutes`, persistidos, com aviso em 80%
   (`packages/coding-agent/src/extensions/goal/session.ts:20-50`).
4. Um goal por vez, sem fila e sem códigos de saída próprios em `-p`.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Quem julga o fim | o modelo, via tools | avaliador externo | nycode: juízo independente (codex C-10 já rejeitou auto-avaliação) |
| Orçamento | turnos, tokens, relógio, passo de graça | tokens, minutos, aviso 80% | empate; o Kimi soma turnos |
| Custo fixo | ~1.050 tokens (tools + lembrete) quando ativo | 0 no modelo principal | nycode |
| Dica no retorno do todo | `nextStepHint` | não | Kimi: corrige `in_progress` duplo sem lembrete extra |
| Fila de goals | persistida | não | Kimi em fluxo de trabalho; ganho de UX, não de custo |
| Saída headless | códigos 0/3/6 + JSON | código do processo | Kimi para automação |

## Candidatos a achado

1. **KB18. `nextStepHint` no retorno do `todo`** (B): uma linha no resultado quando há 0 ou mais de 1 `in_progress`.
   Custo: P (`packages/coding-agent/src/extensions/todo/index.ts`). Novo; muda o que o modelo vê, poucos tokens.
2. **KB19. Códigos de saída de goal em `-p`** (A): sair com código distinto para goal concluído, impossível ou
   esgotado. Custo: P (`extensions/goal/index.ts`, `modes/print-mode.ts`). Novo; relacionado ao codex achado 01
   (exit code em `--mode json`).
3. **KB20. Goal por tools do modelo** (C): auto-avaliação já rejeitada no codex C-10; custo fixo de ~1.050 tokens.
4. **KB21. Fila persistida de goals** (C): UX sem ganho de custo ou acerto.

## Veredito

O nycode já tem o essencial (juiz externo e orçamento); faltam só a dica barata no `todo` e o código de saída do goal
em modo headless.
