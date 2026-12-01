# 24. Plano com até três abordagens para o usuário escolher

- Classe: **B** · Prioridade: P3 · Tamanho: M · Candidatos: KC1
- Área: [10. Plan mode](../comparacoes/10-plan-mode.md)

## O que o Kimi Code faz

`ExitPlanMode` aceita de 1 a 3 `options` com rótulos únicos e não reservados
(`packages/agent-core-v2/src/features/plan/tools/exit-plan-mode/exit-plan-mode.ts:39-47`, `:62`, `:72`); o usuário escolhe na
aprovação e o modelo recebe `Selected approach: ...`.

## Como o nycode faz

`plan_mode_complete` recebe um plano e aplica lint por tier
(`packages/coding-agent/src/extensions/plan-mode/index.ts:432-433`, `:588`); o plano tem uma abordagem.

## Benefício

Quando há escolha real (por exemplo, migrar de biblioteca ou manter e corrigir), o usuário decide antes da execução sem
outro ciclo de plano.

## Tokens e riscos

Campo opcional: cerca de +30 tokens no schema de `plan_mode_complete` (só no modo plano). Risco: o modelo inventar opções
artificiais; o lint pode exigir que cada opção tenha critérios de aceite próprios.

## Spec de execução

1. Schema: `options?: { label, summary }[]` (máximo 3), referenciando seções do plano.
2. UI: seletor na aprovação; a escolha vira mensagem ao modelo e entra no arquivo do plano.
3. Lint: opções exigem rótulo único e seção correspondente no plano.
4. Eval: tarefas de plano com alternativas; medir retrabalho e número de ciclos de plano.

## Aceite

Eval sem aumento de ciclos; seletor testado na TUI.

## Rollback

Reverter.
