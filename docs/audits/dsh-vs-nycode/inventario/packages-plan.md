# Inventário `dsh`: `packages-plan`

Total: **8** arquivos (2391 linhas; `codigo`: 4, `teste`: 4, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/plan/plan-mode/src/client.ts` | codigo | `packages/coding-agent/src/extensions/plan-mode/` | [10L] Reexporta tipos puros de ./types.ts (L10) para clientes. |
| `packages/plan/plan-mode/src/error.ts` | codigo | `packages/coding-agent/src/extensions/plan-mode/index.ts` | [32L] Define PlanModeErrorCode (L12-16) e classe tipada PlanModeError (L19-32). |
| `packages/plan/plan-mode/src/index.ts` | codigo | `packages/coding-agent/src/extensions/plan-mode/index.ts` | [503L] PlanModeController (L174-501) coordena planProjectionDefinition (L136-165), /plan e exit\_plan\_mode sem tool-gating. |
| `packages/plan/plan-mode/src/types.ts` | codigo | `packages/coding-agent/src/extensions/plan-mode/utils.ts` | [43L] Define PlanProjection (L21-24), PlanUnitState (L27-36) e extensao SessionProjectionMap (L38-43). |
| `packages/plan/plan-mode/tests/initialization.spec.ts` | teste | `packages/coding-agent/src/extensions/plan-mode/` | [65L] Testa bloqueio de requisicoes antes da ativacao de planProjectionDefinition. |
| `packages/plan/plan-mode/tests/integration.spec.ts` | teste | `packages/coding-agent/src/extensions/plan-mode/` | [315L] Testa ciclo completo de plan-mode no agent-loop sem bloqueio de tools. |
| `packages/plan/plan-mode/tests/plan-mode.spec.ts` | teste | `packages/coding-agent/src/extensions/plan-mode/` | [1266L] Testa /plan, exit\_plan\_mode, estabilidade KV, PTC, erros e HMR. |
| `packages/plan/plan-mode/tests/projection.spec.ts` | teste | `packages/coding-agent/src/extensions/plan-mode/` | [157L] Testa fold e replay da projecao de sessao plan. |
