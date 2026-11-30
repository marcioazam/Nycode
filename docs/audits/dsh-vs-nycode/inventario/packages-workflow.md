# Inventário `dsh`: `packages-workflow`

Total: **29** arquivos (5692 linhas; `codigo`: 15, `teste`: 13, `gerado`: 1; `sem equivalente`: 3).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/workflow/tool-workflow/src/index.ts` | codigo | `packages/coding-agent/src/extensions/codemode/tool.ts` | [493L] Plugin `tool-workflow`registrando prompt e tool`workflow`via`apply`(L320-493),`createWorkflowRecorder`(L95-153) e`startBackgroundRun` (L265-318). |
| `packages/workflow/tool-workflow/src/record.ts` | codigo | `sem equivalente` | [64L] Espelho de progresso em tempo real `createWorkflowRecordMirror`(L37-64) roteando`workflow/*`ao canal`log`de`ctx.jobs`. |
| `packages/workflow/tool-workflow/src/types.ts` | codigo | `sem equivalente` | [64L] Tipos de eventos duráveis `tool-workflow/*`(`ToolWorkflowRunStartData`L14-17,`ToolWorkflowAgentStartData`L20-26,`ToolWorkflowRunEndData` L36-39) na sessão. |
| `packages/workflow/tool-workflow/tests/tool-workflow.spec.ts` | teste | `sem equivalente` | [745L] Testes de execução foreground, background, gravação durável, abort e integração PTC. |
| `packages/workflow/workflow-ptc/src/guest-source.ts` | gerado | `packages/codemode/src/` | [4L; gerado — excluído da análise] orquestracao programatica de subagentes via PTC |
| `packages/workflow/workflow-ptc/src/guest-types.ts` | codigo | `packages/codemode/src/runtime/execution.ts` | [59L] Contratos JSON host-guest `WorkflowGuestHost`(L28-59) e união`WorkflowProgress` (L21-26) para callbacks do subprocesso PTC. |
| `packages/workflow/workflow-ptc/src/guest.ts` | codigo | `packages/codemode/src/runtime/vm.ts` | [75L] Entrypoint guest `runWorkflowGuest`(L16-75) coalescendo lotes`progress`, drenando callbacks e executando`WorkflowExecution`. |
| `packages/workflow/workflow-ptc/src/host.ts` | codigo | `packages/codemode/src/runtime/execution.ts` | [338L] Orquestrador host `PtcWorkflowRun`(L128-338) gerenciando subprocesso PTC,`SubagentActivation`em`startChild` (L215-242), cancelamento e quiescência. |
| `packages/workflow/workflow-ptc/src/index.ts` | codigo | `packages/codemode/src/runtime/host.ts` | [195L] Provedor `PtcWorkflowEngine`(L106-193) validando sintaxe com`new vm.Script`em`assertBodyParses`(L58-68) e iniciando`PtcWorkflowRun`. |
| `packages/workflow/workflow-ptc/src/meta.ts` | codigo | `packages/codemode/src/` | [82L] Validador e normalizador sem alias `validateMetaShape`/`validateMeta`(L13-82) lançando`META_INVALID` com lista de violações. |
| `packages/workflow/workflow-ptc/src/realm.ts` | codigo | `packages/codemode/src/` | [147L] Materialização estrita JSON `materializeFromRealm`(L62-72) com`MaterializeError`(L9-14) e`renderThrown` (L24-36) total. |
| `packages/workflow/workflow-ptc/src/runtime.ts` | codigo | `packages/codemode/src/runtime/vm.ts` | [365L] `WorkflowExecution`(L49-365) executando o script em`vm.createContext`/`vm.Script`com hooks`agent`,`parallel`,`pipeline`,`phase`e`log`. |
| `packages/workflow/workflow-ptc/src/types.ts` | codigo | `packages/codemode/src/types.ts` | [90L] Tipos de inicialização e ponte com filhos (`WorkerLimits`L14-23,`WorkerInit`L26-35,`ChildStartRequest`L38-47,`ChildPort` L82-90). |
| `packages/workflow/workflow-ptc/tests/built-runtime.e2e.ts` | teste | `packages/codemode/src/` | [83L] Teste e2e com runtime compilado verificando bloqueio de escrita via sandbox de arquivo. |
| `packages/workflow/workflow-ptc/tests/egress.spec.ts` | teste | `packages/codemode/src/` | [44L] Teste provando que `process.env`no`node:vm` não herda segredos nem proxy. |
| `packages/workflow/workflow-ptc/tests/guest.spec.ts` | teste | `packages/codemode/src/` | [362L] Testes do runtime guest cobrindo combinadores, lotes de progresso, fila FIFO e limites. |
| `packages/workflow/workflow-ptc/tests/host.spec.ts` | teste | `packages/codemode/src/` | [341L] Testes do host `PtcWorkflowRun` cobrindo políticas de arquivo, cleanup de filhos e erros. |
| `packages/workflow/workflow-ptc/tests/integration.spec.ts` | teste | `packages/codemode/src/` | [116L] Testes de integração de workflows com filhos estruturados. |
| `packages/workflow/workflow-ptc/tests/meta.spec.ts` | teste | `packages/codemode/src/` | [89L] Testes unitários de validação de metadados validateMeta. |
| `packages/workflow/workflow-ptc/tests/realm.spec.ts` | teste | `packages/codemode/src/runtime/execution.ts` | [145L] Testes de materializeFromRealm e renderThrown sobre node:vm. |
| `packages/workflow/workflow-ptc/tests/setup.ts` | teste | `packages/codemode/src/` | [56L] Auxiliar de montagem de serviços NodePtcRuntime para testes. |
| `packages/workflow/workflow-ptc/tests/source-runtime.compat.spec.ts` | teste | `packages/codemode/src/runtime/vm.ts` | [64L] Testes de compatibilidade e confinamento de escrita em node:vm. |
| `packages/workflow/workflow-ptc/tests/workflow-ptc.e2e.ts` | teste | `packages/codemode/src/` | [91L] Teste E2E com API DeepSeek para filhos estruturados. |
| `packages/workflow/workflow-ptc/tests/workflow-ptc.spec.ts` | teste | `packages/coding-agent/src/extensions/codemode/execute.ts` | [1041L] Suíte principal de ciclo de vida e descarte PtcWorkflowEngine. |
| `packages/workflow/workflow-ptc/tsdown.config.ts` | codigo | `packages/codemode/src/` | [12L] Configura empacotamento ESM Node es2024 via defineConfig (L3-L12). |
| `packages/workflow/workflow/src/index.ts` | codigo | `packages/durable/src/` | [209L] Contrato de serviço Cordis `WorkflowEngine`(L163-193) com`WorkflowError`(`fatal`boolean, L134-145),`isFatalWorkflowError`(L152-154) e 6 eventos`workflow/*`. |
| `packages/workflow/workflow/src/runtime-types.ts` | codigo | `packages/durable/src/` | [49L] Tipos host-only `WorkflowStartRequest`(L19-34) e`WorkflowRun` (L40-49) para execução e descarte do workflow. |
| `packages/workflow/workflow/src/types.ts` | codigo | `packages/durable/src/` | [139L] Vocabulário serializável do seam (`WorkflowRunId`L14-23,`WorkflowMeta`L47-56,`WorkflowResult`L73-93,`WorkflowAgentInfo` L104-113). |
| `packages/workflow/workflow/tests/workflow.spec.ts` | teste | `packages/durable/src/` | [130L] Testes do serviço `WorkflowEngine`,`WorkflowError` e contenção de listeners. |
