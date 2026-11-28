# Inventário `dsh`: `packages-team`

Total: **21** arquivos (4368 linhas; `codigo`: 12, `teste`: 9, `gerado`: 0; `sem equivalente`: 9).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/team/agent-team/src/client.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/types.ts` | [9L] Barril client-safe reexportando tipos TeamProjection e TeamTaskView (L3-9). |
| `packages/team/agent-team/src/error.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/types.ts` | [11L] Define erro tipado TeamError (L6-11) estendendo HarnessError. |
| `packages/team/agent-team/src/index.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/index.ts` | [165L] Serviço Cordis/Typert TeamService (L46-163) gerenciando modo e API de tarefas. |
| `packages/team/agent-team/src/journal.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/store.ts` | [76L] Fila transacional por Lead TeamJournal (transact L45-55, appendAndFlush L63-75). |
| `packages/team/agent-team/src/projection.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/ui.ts` | [214L] Projeção incremental teamProjectionDefinition (L207-214) com migração de eventos e teamProjectionView (L191-199). |
| `packages/team/agent-team/src/task-board.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/tasks.ts` | [286L] Quadro DAG TeamTaskBoard (create L57-84, update L119-234) com CAS por revisão. |
| `packages/team/agent-team/src/task-graph.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/tasks.ts` | [69L] Validador acíclico assertTaskGraphCandidate (L26-69) detectando ciclos e dependências ausentes. |
| `packages/team/agent-team/src/task-view.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/tasks.ts` | [59L] Derivação pura taskReady (L22-24) e projectTaskView (L36-59) com avisos de escopo. |
| `packages/team/agent-team/src/types.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/types.ts` | [192L] Contratos públicos, IDs marcados (TeamId L8, TeamTaskId L20) e SessionEventMap (L174-191). |
| `packages/team/agent-team/src/validation.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/tasks.ts` | [34L] Normalização de texto (requiredText L12-19) e caminhos (writeScope L26-34). |
| `packages/team/agent-team/tests/built-lib.e2e.ts` | teste | `sem equivalente` | [73L] Smoke E2E Node do serviço compilado e cliente Remote. |
| `packages/team/agent-team/tests/enable-team-fixture.ts` | teste | `sem equivalente` | [17L] Fixture que habilita modo Team em sessões raiz novas. |
| `packages/team/agent-team/tests/historical-records-fixture.ts` | teste | `sem equivalente` | [34L] Fixture que grava eventos aposentados antes de criar tarefa. |
| `packages/team/agent-team/tests/persistence.spec.ts` | teste | `sem equivalente` | [235L] Testes de recuperação JSONL de modo, tarefas e subagentes. |
| `packages/team/agent-team/tests/projection-events.spec.ts` | teste | `packages/coding-agent/src/extensions/subagent/team/ui.ts` | [553L] Testes da projeção agentTeam, DAG, revisões e checkpoints legados. |
| `packages/team/agent-team/tests/session-mode-fixture.ts` | teste | `sem equivalente` | [31L] Fixture de alternância de setEnabled durante execução de tools. |
| `packages/team/agent-team/tests/team.spec.ts` | teste | `sem equivalente` | [925L] Testes Vitest de TeamService para DAG, CAS e persistência em sessão. |
| `packages/team/agent-team/tests/test-session-query.ts` | teste | `sem equivalente` | [14L] Stub TestSessionQuery rejeitando searchSessions e searchEvents nos testes. |
| `packages/team/agent-team/tsdown.config.ts` | codigo | `sem equivalente` | [15L] Configuração tsdown ESM Node es2024 do pacote agent-team. |
| `packages/team/tool-agent-team/src/index.ts` | codigo | `packages/coding-agent/src/extensions/subagent/team/index.ts` | [236L] Plugin Cordis registrando team:policy e ferramentas CAS team\_task\_\* em apply (L94-236). |
| `packages/team/tool-agent-team/tests/tool-team.spec.ts` | teste | `sem equivalente` | [1120L] Testes Vitest das ferramentas team\_task\_\*, prefixo KV e policy sob alternância. |
