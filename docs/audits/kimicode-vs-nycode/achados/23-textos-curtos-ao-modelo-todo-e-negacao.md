# 23. Textos curtos ao modelo: dica no retorno do `todo` e instrução em negação

- Classe: **B** · Prioridade: P2 · Tamanho: P · Candidatos: KB18, KC14
- Áreas: [08. Todo e goal](../comparacoes/08-todo-e-goal.md), [11. Permissões](../comparacoes/11-permissoes-e-aprovacoes.md)

## O que o Kimi Code faz

1. O retorno do `TodoList` traz `nextStepHint`: nenhum item `in_progress`, vários `in_progress`, último item aberto, ou "ao
   terminar X, marque e passe ao próximo na mesma resposta" (`packages/agent-core-v2/src/features/todo/tools/todo-list/todoListTool.ts:82-96`).
2. Negação de aprovação a subagente acrescenta "tente outra abordagem, não repita a mesma chamada, não contorne a restrição"
   (`packages/agent-core-v2/src/agent/toolApproval/toolApprovalService.ts:257`).

## Como o nycode faz

O `todo` (`packages/coding-agent/src/extensions/todo/index.ts:491`) usa lembrete a cada 10 chamadas
(`extensions/todo/stale-reminder.ts:32`), sem dica no retorno. A negação do gate devolve o motivo, sem instrução de não
contornar.

## Tokens (o200k_base)

Dica: 33 tokens por chamada de `todo` que precise dela. Negação: 33 tokens por negação. Os dois podem economizar o lembrete
periódico e tentativas de contorno.

## Riscos

Mudam texto que o modelo vê: exigem eval (o projeto já mediu que lembretes de todo têm baixa adesão; ver comentário em
`stale-reminder.ts:12-16`).

## Spec de execução

1. `todo`: calcular a dica a partir do estado e anexar uma linha ao resultado.
2. `gate.ts`: quando a negação ocorre dentro de subagente (`NYCODE_SUBAGENT=1`), anexar a instrução.
3. Eval: tarefas multi-passo com `todo`; medir adesão (estado final correto), tokens e número de lembretes.

## Aceite

Eval: adesão maior e tokens iguais ou menores.

## Rollback

Reverter.
