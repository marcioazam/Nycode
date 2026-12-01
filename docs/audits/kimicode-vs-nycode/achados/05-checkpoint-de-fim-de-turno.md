# 05. Checkpoint de fim de turno no git-checkpoint

- Classe: **A** · Prioridade: P2 · Tamanho: P · Candidatos: KC15
- Área: [12. Checkpoints e time travel](../comparacoes/12-checkpoints-e-time-travel.md)

## O que o Kimi Code faz

`AgentFileHistoryService` grava snapshot antes da edição e um checkpoint no fim do turno, o que separa o que o agente mudou
do que o usuário editou à mão entre turnos (`packages/agent-core-v2/src/features/fileHistory/fileHistoryService.ts:50`,
nota de `inventario/agent-core-v2-21.md`).

## Como o nycode faz

`git-checkpoint` tira o snapshot no início do turno (`packages/coding-agent/src/extensions/git-checkpoint/index.ts`, captura de
base) e `/rewind` (`:572`) volta àquele ponto.

Exemplo: o agente termina o turno 5; o usuário corrige um typo à mão; no turno 6 o agente quebra algo e o usuário pede
`/rewind` para o início do turno 6. O snapshot do início do turno 6 já contém o typo corrigido, então funciona; mas
`/rewind` para o início do turno 5 desfaz também a correção manual, sem aviso de que ela existia.

## Benefício

`/rewind` pode avisar "há edições manuais entre o fim do turno N e o início do N+1" e oferecer preservá-las.

## Custo e riscos

Um commit a mais por turno no repositório bare da sessão (dedupe do git mantém o custo baixo). Zero tokens.

## Spec de execução

1. Capturar também em `turn_end` (mesma função de snapshot), marcando o checkpoint como `end`.
2. `/rewind`: se o snapshot `start` do turno N+1 difere do `end` do turno N, listar os arquivos e perguntar se mantém.
3. Teste: edição manual simulada entre turnos aparece na lista e é preservada quando o usuário escolhe manter.

## Aceite

Teste acima; `MAX_CHECKPOINTS_PER_SESSION` passa a contar pares (documentar).

## Rollback

Reverter; checkpoints `end` antigos são ignorados.
