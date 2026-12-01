# 10. Plan mode: Kimi Code x nycode

Escopo: entrada no modo plano, entrega do plano, aprovação e lembretes.

## Kimi Code

1. `planFeature` (`packages/agent-core-v2/src/features/plan/planFeature.ts:13`); desde a 2.4.0 só o usuário liga o modo
   plano e todo plano espera revisão, inclusive em "Never Ask" (`apps/kimi-code/CHANGELOG.md`, 2.4.0).
2. `ExitPlanMode` (`packages/agent-core-v2/src/features/plan/tools/exit-plan-mode/exit-plan-mode.ts:39-47`, 287 tokens)
   exige arquivo de plano e aceita de 1 a 3 `options` de abordagem; o usuário escolhe e o modelo recebe
   `Selected approach: ...`. Cada submissão grava `plan.revision` com versão e SHA-256 no journal (nota de
   `inventario/agent-core-v2-22.md`).
3. Lembretes: completo 617 tokens, inline 499, reentrada 303, esparso 66 (`features/plan/injection/*.md`, `medicoes`).

## nycode

1. Extensão `plan-mode` (`packages/coding-agent/src/extensions/plan-mode/index.ts:64`) com `plan_mode_complete`
   (`:432-433`): aceita plano inline ou `@file` e aplica lint estrutural (tier, critérios de aceite, `check:` por tarefa,
   riscos e rollback por tier; `:588`). Rejeição devolve a lista de problemas e manda corrigir no arquivo (`:478`).
2. `plan-gate` e `plan-reviewer` cobrem a execução do plano aprovado (contrato do harness).

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Qualidade do plano | sem lint | lint por tier | nycode: rejeita plano sem aceite ou sem checagem |
| Alternativas | até 3 opções escolhidas pelo usuário | um plano | Kimi quando há escolha real de abordagem |
| Histórico | revisões com SHA-256 | arquivo do plano | Kimi em auditoria; baixo valor prático |
| Lembretes | até 617 tokens | instrução no prompt da extensão | nycode mais barato |

## Candidatos a achado

1. **KC1. Opções de abordagem na aprovação do plano** (B): campo `options` (até 3) em `plan_mode_complete`, com escolha
   na UI. Custo: M (`extensions/plan-mode/index.ts`, componente de seleção). Novo; muda schema.
2. **KC2. Revisões versionadas do plano** (C): o arquivo e o git já guardam histórico.

## Veredito

O nycode é mais rigoroso (lint) e mais barato; só a escolha entre abordagens é ideia nova, classe B.
