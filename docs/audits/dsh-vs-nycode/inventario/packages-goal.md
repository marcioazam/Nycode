# Inventário `dsh`: `packages-goal`

Total: **21** arquivos (6151 linhas; `codigo`: 14, `teste`: 7, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/goal/command-goal/src/index.ts` | codigo | `packages/coding-agent/src/extensions/goal/index.ts` | [200L] Plugin Cordis que registra /goal em apply (L192-200) e despacha subcomandos CAS via executeGoalCommand (L127-189). |
| `packages/goal/command-goal/tests/command-goal.spec.ts` | teste | `packages/coding-agent/src/extensions/goal/index.ts` | [355L] Testes do comando /goal cobrindo fases, anexos e carregamento. |
| `packages/goal/goal-round-driver/src/index.ts` | codigo | `packages/coding-agent/src/extensions/goal/index.ts` | [484L] Plugin Cordis que dirige rodadas autonomas via agent.followup ao ficar idle, com barreiras de flush, subagentes, inbox e reserva no pre-step. |
| `packages/goal/goal-round-driver/src/prompt.ts` | codigo | `packages/coding-agent/src/extensions/_shared/goal/goal-evaluator.ts` | [26L] Renderiza o prompt sintetico &lt;goal\_round&gt; instruindo o modelo a verificar estado e chamar update\_goal. |
| `packages/goal/goal-round-driver/tests/goal-round-driver.spec.ts` | teste | `packages/coding-agent/src/extensions/goal/` | [1300L] Suite de integracao do driver de rodadas com ScriptedAdapter e AgentLoop. |
| `packages/goal/goal-round-driver/tsdown.config.ts` | codigo | `packages/coding-agent/src/extensions/goal/` | [15L] Configuracao tsdown de build ESM do goal-round-driver. |
| `packages/goal/goal/src/client.ts` | codigo | `packages/coding-agent/src/extensions/goal/` | [10L] Reexporta tipos client-safe do domínio goal a partir de ./types.ts (L10). |
| `packages/goal/goal/src/domain.ts` | codigo | `packages/coding-agent/src/extensions/goal/session.ts` | [117L] Define tipos GoalChangeMeta (L44), GoalMessageSource (L47-53), GoalErrorCode (L93-103) e evento goal/changed (L115). |
| `packages/goal/goal/src/fold.ts` | codigo | `packages/coding-agent/src/extensions/goal/session.ts` | [351L] Implementa decodificador estrito decodeGoalChange (L136-174), transições applyGoalChange (L273-308) e foldGoal (L341-351). |
| `packages/goal/goal/src/index.ts` | codigo | `packages/coding-agent/src/extensions/goal/session.ts` | [653L] Implementa GoalService (TypertRemoteService) e goalProjectionDefinition event-sourced sobre eventos goal/change com CAS por revision e ativacao nao persistida. |
| `packages/goal/goal/src/runtime.ts` | codigo | `packages/coding-agent/src/extensions/goal/session.ts` | [29L] Define constante GOAL\_CHANGE\_VERSION, brander GoalId e classe GoalError para falhas do dominio de metas. |
| `packages/goal/goal/src/types.ts` | codigo | `packages/coding-agent/src/extensions/goal/session.ts` | [149L] Declara tipos de dominio, snapshots, estados de ativacao, projecao goal e module augmentations do registro Cordis. |
| `packages/goal/goal/tests/fixtures/domain/seed-goal.ts` | teste | `packages/coding-agent/src/extensions/goal/` | [23L] Plugin de fixture que cria e desarma meta no pre-step. |
| `packages/goal/goal/tests/goal.e2e.ts` | teste | `packages/coding-agent/src/extensions/goal/` | [76L] Teste e2e smoke de persistencia JSONL para eventos goal/change. |
| `packages/goal/goal/tests/goal.spec.ts` | teste | `packages/coding-agent/src/extensions/goal/` | [847L] Suite unitaria de ciclo de vida, CAS, replay e HMR de GoalService. |
| `packages/goal/goal/tests/projection.spec.ts` | teste | `packages/coding-agent/src/extensions/goal/` | [267L] Testes unitarios da projecao goalProjectionDefinition e erros de replay. |
| `packages/goal/goal/tsdown.config.ts` | codigo | `packages/coding-agent/src/extensions/goal/` | [15L] Configuracao tsdown de build ESM do pacote goal. |
| `packages/goal/tool-goal/src/authority.ts` | codigo | `packages/coding-agent/src/extensions/goal/index.ts` | [117L] Valida autoridade por turno aberto (hasDirectHumanInput vs isMatchingGoalRound) para operacoes em metas. |
| `packages/goal/tool-goal/src/index.ts` | codigo | `packages/coding-agent/src/extensions/goal/index.ts` | [325L] Registra orientacao no prompt de sistema e tools exclusivas get\_goal, create\_goal e update\_goal com limite minimo de rodadas para bloqueio. |
| `packages/goal/tool-goal/src/wrapup.ts` | codigo | `packages/coding-agent/src/extensions/_shared/goal/goal-evaluator.ts` | [41L] Gera blocos &lt;goal\_complete&gt; e &lt;goal\_blocked&gt; via deferContext para encerramento da resposta autonoma. |
| `packages/goal/tool-goal/tests/tool-goal.spec.ts` | teste | `packages/coding-agent/src/extensions/goal/` | [751L] Testes unitarios de autoridade, transicoes e thresholds de tool-goal. |
