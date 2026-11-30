# Inventário `dsh`: `packages-ptc-runtime`

Total: **74** arquivos (12822 linhas; `codigo`: 36, `teste`: 38, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/ptc-runtime/ptc-runtime-node/src/bindings.ts` | codigo | `packages/codemode/src/runtime/execution.ts` | [73L] Valida namespaces/classes de erro em `validateBindings`(L14-51) e executa chamadas em`invokeBinding` (L60-73). |
| `packages/ptc-runtime/ptc-runtime-node/src/bootstrap.ts` | codigo | `packages/codemode/src/runtime/prelude-source.ts` | [388L] Implementa `LogBuffer`(L90-140),`makeInspect`(L151-209),`captureStreamWrites`(L223-239),`prepareCompletion`(L252-275) e`makeNamespaces` (L343-388). |
| `packages/ptc-runtime/ptc-runtime-node/src/config.ts` | codigo | `packages/codemode/src/` | [86L] Define schema Schemastery `NodeConfig`(L41-57),`resolveReplScoped`(L65-67) e`validateConfig` (L73-86). |
| `packages/ptc-runtime/ptc-runtime-node/src/configuration.ts` | codigo | `packages/codemode/src/` | [26L] Resolve presets persistentes por `PtcProgramFormat`em`resolvePersistentExecution`(L15-26) com`SCOPED_REPL_BY_DEFAULT` (L7). |
| `packages/ptc-runtime/ptc-runtime-node/src/environment.ts` | codigo | `packages/codemode/src/` | [58L] Filtra avisos experimentais (`filterRuntimeWarnings`L25-27,`quietRuntimeCall`L34-44) e limpa credenciais em`clearProgramEnvironment` (L52-58). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/async-function.ts` | codigo | `packages/codemode/src/runtime/vm.ts` | [42L] Avalia corpo `async`estrito via`AsyncFunction`/`compileFunction`em`createAsyncFunctionEvaluator` (L14-42). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/index.ts` | codigo | `packages/codemode/src/runtime/vm.ts` | [27L] Seleciona o avaliador filho por `PtcProgramFormat`em`createProgramEvaluator` (L24-27). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/repl.ts` | codigo | `packages/codemode/src/` | [46L] Cria sessão `node:repl`com contexto retido e escopo de import em`createReplEvaluator` (L13-46). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/scoped-repl-evaluator.ts` | codigo | `packages/codemode/src/` | [110L] Executa programas em `node:vm`com`node:domain`e`VmModuleImportLoader`em`createScopedReplEvaluator` (L29-77). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/scoped-repl.ts` | codigo | `packages/codemode/src/` | [339L] Escaneia declarações com `acorn`(`scanProgram`L55-125) e copia bindings entre turnos em`ScopedReplScopes` (L210-292). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/types.ts` | codigo | `packages/codemode/src/` | [64L] Define contratos `ProgramEvaluator`(L53-64) e interceptação de imports`ProgramImportHandler` (L4-39). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/vm-script-await.ts` | codigo | `packages/codemode/src/` | [290L] Adapta transformação AST do Node v26 para `top-level await`em`processTopLevelAwait` (L194-290). |
| `packages/ptc-runtime/ptc-runtime-node/src/evaluators/vm-script.ts` | codigo | `packages/codemode/src/` | [83L] Avalia scripts em `node:vm`com contexto isolado (`createScriptContext`L32-42) e lowering de`await`(`createVmScriptEvaluator` L13-26). |
| `packages/ptc-runtime/ptc-runtime-node/src/execution.ts` | codigo | `packages/codemode/src/runtime/execution.ts` | [191L] Gerencia modos, `stripTypeScriptTypes`(L131-133) e workers retidos por`stateOwner`em`NodeExecution` (L42-128). |
| `packages/ptc-runtime/ptc-runtime-node/src/imports/evaluation-ended.ts` | codigo | `packages/codemode/src/` | [11L] Define `ImportEvaluationEndedError` (L2-11) para imports após término da avaliação. |
| `packages/ptc-runtime/ptc-runtime-node/src/imports/module-hooks.ts` | codigo | `packages/codemode/src/` | [125L] Intercepta imports síncronos via `module.registerHooks`e ponte global em`ModuleHooksImportLoader` (L16-125). |
| `packages/ptc-runtime/ptc-runtime-node/src/imports/vm-modules.ts` | codigo | `packages/codemode/src/` | [233L] Carrega recursivamente `SourceTextModule`/`SyntheticModule`em VM via`VmModuleImportLoader`(L35-210) e`resolveImport` (L213-226). |
| `packages/ptc-runtime/ptc-runtime-node/src/index.ts` | codigo | `packages/codemode/src/runtime/host.ts` | [149L] Implementa o provedor Cordis `NodePtcRuntime` (L24-147) com inicializador (L61-87), invalidação por política e drenagem. |
| `packages/ptc-runtime/ptc-runtime-node/src/json-wire.ts` | codigo | `packages/codemode/src/` | [456L] Implementa snapshot e transporte plano iterativo com intrínsecos capturados (`snapshotPtcJsonValue`L152-239,`encodePtcJsonWire`L276-310,`decodePtcJsonWire` L383-455). |
| `packages/ptc-runtime/ptc-runtime-node/src/launch.ts` | codigo | `packages/codemode/src/` | [71L] Resolve launcher `node-script`/`embedded`(`resolveLaunch`L27-34) e flags`--experimental-vm-modules`em`bootstrapArgs` (L43-51). |
| `packages/ptc-runtime/ptc-runtime-node/src/output-json.ts` | codigo | `packages/codemode/src/` | [179L] Mede bytes UTF-8 JSON sem materializar string e trunca por code point (`jsonStringBytesUpTo`L81-91,`jsonValueBytesUpTo`L99-156,`truncateJsonStringBytes` L166-179). |
| `packages/ptc-runtime/ptc-runtime-node/src/output-ledger.ts` | codigo | `packages/codemode/src/` | [63L] Controla orçamento combinado de texto/imagens/retorno em `OutputLedger`(L13-63), priorizando resultado terminal em`retain` (L55-63). |
| `packages/ptc-runtime/ptc-runtime-node/src/output-stream.ts` | codigo | `packages/codemode/src/` | [50L] Aguarda drenagem limitada de pipes (`drainOutput`L11-30) e encerra subprocesso em`terminateProcess` (L38-50). |
| `packages/ptc-runtime/ptc-runtime-node/src/persistent-process-entry.ts` | codigo | `packages/codemode/src/runtime/worker.ts` | [5L] Entrypoint binário do processo persistente invocando `runPersistentMain` (L5). |
| `packages/ptc-runtime/ptc-runtime-node/src/persistent-process.ts` | codigo | `packages/codemode/src/runtime/worker.ts` | [22L] Delega `runPersistentMain`(L17-22) para`runNodeMain`com formato padrão`repl`. |
| `packages/ptc-runtime/ptc-runtime-node/src/policy-processes.ts` | codigo | `packages/codemode/src/` | [79L] Invalida e drena processos retidos quando `sandbox/mode`muda via`PolicyProcesses` (L16-79). |
| `packages/ptc-runtime/ptc-runtime-node/src/process-entry.ts` | codigo | `packages/codemode/src/runtime/worker.ts` | [5L] Entrypoint binário do worker Node invocando `runNodeMain` (L5). |
| `packages/ptc-runtime/ptc-runtime-node/src/process.ts` | codigo | `packages/codemode/src/runtime/vm.ts` | [238L] Loop RPC do processo filho (`runNodeMain`L50-238) gerenciando`AsyncLocalStorage`,`Image`,`inspect`,`console` e avaliadores. |
| `packages/ptc-runtime/ptc-runtime-node/src/protocol.ts` | codigo | `packages/codemode/src/runtime/protocol.ts` | [116L] Define protocolo RPC v5 (`HostMethods`L46-78,`ProgramMethods`L81-93) e validação host em`readProgramResult` (L102-116). |
| `packages/ptc-runtime/ptc-runtime-node/src/rpc.ts` | codigo | `packages/codemode/src/` | [88L] Encapsula `birpc`sobre NDJSON limitado por`maxMessageBytes`e filtro de métodos próprios em`createProcessRpc` (L19-88). |
| `packages/ptc-runtime/ptc-runtime-node/src/worker.ts` | codigo | `packages/codemode/src/runtime/execution.ts` | [416L] Gerencia subprocesso confinado, RPC, timeout, revogação e captura stdio em `ProgramWorker` (L42-416). |
| `packages/ptc-runtime/ptc-runtime-node/tests/bindings.spec.ts` | teste | `packages/codemode/src/` | [39L] Testes unitários de validação de identificadores e erros. |
| `packages/ptc-runtime/ptc-runtime-node/tests/bootstrap.spec.ts` | teste | `packages/codemode/src/` | [519L] Testes unitários de `LogBuffer`,`makeInspect`, stream e completions. |
| `packages/ptc-runtime/ptc-runtime-node/tests/built-lib.e2e.ts` | teste | `packages/codemode/src/` | [88L] Testes E2E do pacote compilado `lib/` em Node. |
| `packages/ptc-runtime/ptc-runtime-node/tests/embedded-carrier.e2e.ts` | teste | `packages/codemode/src/` | [43L] Testes E2E do carrier embutido empacotado. |
| `packages/ptc-runtime/ptc-runtime-node/tests/execution-mode.spec.ts` | teste | `packages/codemode/src/` | [90L] Testes de seleção de `executionMode`, retenção e instruções. |
| `packages/ptc-runtime/ptc-runtime-node/tests/fake-child.ts` | teste | `packages/codemode/src/` | [99L] Harness de processo filho simulado via `Duplex`e`rawPeer`. |
| `packages/ptc-runtime/ptc-runtime-node/tests/host-failures.spec.ts` | teste | `packages/codemode/src/` | [639L] Testes de falhas de protocolo, sandbox, abort e limpeza. |
| `packages/ptc-runtime/ptc-runtime-node/tests/imports-process.spec.ts` | teste | `packages/codemode/src/` | [80L] Testes de `importHandler` entre processos para todos formatos. |
| `packages/ptc-runtime/ptc-runtime-node/tests/imports.spec.ts` | teste | `packages/codemode/src/` | [658L] Testes de hooks ESM, `vm.SourceTextModule` e expiração. |
| `packages/ptc-runtime/ptc-runtime-node/tests/initialization.spec.ts` | teste | `packages/codemode/src/` | [236L] Testes de `registerEnvironmentInitializer`, limpeza e erros. |
| `packages/ptc-runtime/ptc-runtime-node/tests/inspectable-output.spec.ts` | teste | `packages/codemode/src/` | [184L] Testes de `PtcInspectableValue`, fallback em mutação e imagens. |
| `packages/ptc-runtime/ptc-runtime-node/tests/json-wire.spec.ts` | teste | `packages/codemode/src/` | [285L] Testes de snapshot iterativo e codec plano `json-wire`. |
| `packages/ptc-runtime/ptc-runtime-node/tests/launch.spec.ts` | teste | `packages/codemode/src/` | [42L] Testes de resolução de launcher embutido e script. |
| `packages/ptc-runtime/ptc-runtime-node/tests/output-json.spec.ts` | teste | `packages/codemode/src/` | [109L] Testes de medição JSON UTF-8 e truncamento seguro. |
| `packages/ptc-runtime/ptc-runtime-node/tests/output-ledger.spec.ts` | teste | `packages/codemode/src/` | [65L] Testes de prioridade e orçamento combinado em `OutputLedger`. |
| `packages/ptc-runtime/ptc-runtime-node/tests/output-stream.spec.ts` | teste | `packages/codemode/src/` | [35L] Testes de drenagem limitada de streams em `drainOutput`. |
| `packages/ptc-runtime/ptc-runtime-node/tests/output.spec.ts` | teste | `packages/codemode/src/` | [414L] Testes de `inspect`,`console`,`Image` e truncamento por modo. |
| `packages/ptc-runtime/ptc-runtime-node/tests/persistent-built.e2e.ts` | teste | `packages/codemode/src/` | [79L] Testes E2E de retenção e `scoped-repl`em`lib/`. |
| `packages/ptc-runtime/ptc-runtime-node/tests/persistent-host.spec.ts` | teste | `packages/codemode/src/` | [687L] Testes de admissão, inicializador e protocolo RPC do host PTC persistente |
| `packages/ptc-runtime/ptc-runtime-node/tests/persistent-process.spec.ts` | teste | `packages/codemode/src/` | [375L] Testes de ciclo REPL/script e revogação no processo persistente |
| `packages/ptc-runtime/ptc-runtime-node/tests/persistent-sandbox.spec.ts` | teste | `packages/codemode/src/` | [218L] Testes de confinamento OS e troca de política no processo persistente |
| `packages/ptc-runtime/ptc-runtime-node/tests/persistent.spec.ts` | teste | `packages/codemode/src/` | [455L] Testes e2e de retenção de variáveis, timeout e concorrência no REPL/vm-script |
| `packages/ptc-runtime/ptc-runtime-node/tests/policy-processes.spec.ts` | teste | `packages/codemode/src/` | [99L] Testes de limpeza e retentativa em PolicyProcesses por mudança de modo |
| `packages/ptc-runtime/ptc-runtime-node/tests/process-main.spec.ts` | teste | `packages/codemode/src/` | [258L] Testes de runNodeMain, ambiente limpo, Image imutável e limites de saída |
| `packages/ptc-runtime/ptc-runtime-node/tests/process.spec.ts` | teste | `packages/codemode/src/` | [69L] Teste e2e de boot de source não compilado via fd 7 |
| `packages/ptc-runtime/ptc-runtime-node/tests/raw-peer.ts` | teste | `packages/codemode/src/` | [22L] Helper rawPeer para injetar frames NDJSON hostis sem birpc |
| `packages/ptc-runtime/ptc-runtime-node/tests/rpc.spec.ts` | teste | `packages/codemode/src/` | [183L] Testes unitários de createProcessRpc cobrindo UTF-8, backpressure e transporte |
| `packages/ptc-runtime/ptc-runtime-node/tests/runtime-warnings.spec.ts` | teste | `packages/codemode/src/` | [45L] Testes de filtragem de warnings experimentais do Node no child/host |
| `packages/ptc-runtime/ptc-runtime-node/tests/runtime.spec.ts` | teste | `packages/codemode/src/` | [367L] Testes integrados do runtime Node per-call e scoped-repl com sandbox |
| `packages/ptc-runtime/ptc-runtime-node/tests/scoped-repl-evaluator.spec.ts` | teste | `packages/codemode/src/` | [292L] Testes do avaliador scoped-repl, cadeia de escopos e isolamento parcial |
| `packages/ptc-runtime/ptc-runtime-node/tests/scoped-repl-mode.spec.ts` | teste | `packages/codemode/src/` | [187L] Testes de modo scoped-repl, executionInstructions e bindings reservados |
| `packages/ptc-runtime/ptc-runtime-node/tests/scoped-repl.spec.ts` | teste | `packages/codemode/src/` | [638L] Testes AST de scanProgram, buildProgramSource e ScopedReplScopes |
| `packages/ptc-runtime/ptc-runtime-node/tests/script-process.spec.ts` | teste | `packages/codemode/src/` | [72L] Testes de execução vm-script isolada com errorClass e syntax caret |
| `packages/ptc-runtime/ptc-runtime-node/tests/setup.ts` | teste | `packages/codemode/src/` | [31L] Fixture mountRuntime montando Cordis, sessão, fs, subprocess e sandbox |
| `packages/ptc-runtime/ptc-runtime-node/tests/timeout.spec.ts` | teste | `packages/codemode/src/` | [317L] Testes com fake timers das fases de deadline, revoke e stopGraceMs |
| `packages/ptc-runtime/ptc-runtime-node/tests/vm-script.spec.ts` | teste | `packages/codemode/src/` | [157L] Testes unitários de processTopLevelAwait e tratamento de SyntaxError em vm-script |
| `packages/ptc-runtime/ptc-runtime-node/tsdown.config.ts` | codigo | `packages/codemode/src/` | [8L] Config tsdown (L4-8) gerando bundles ESM e bootstraps standalone process/persistent-process |
| `packages/ptc-runtime/ptc-runtime/src/image.ts` | codigo | `packages/codemode/src/` | [23L] Define `PtcImage` (L6-23), referência congelada de imagem em disco para bindings e inspeção. |
| `packages/ptc-runtime/ptc-runtime/src/index.ts` | codigo | `packages/codemode/src/runtime/execution.ts` | [167L] Define o serviço Cordis `PtcRuntime`(L86-165),`PtcRuntimeError` (L69-77) e reservas de identificadores (L30-42). |
| `packages/ptc-runtime/ptc-runtime/src/inspectable-value.ts` | codigo | `packages/codemode/src/` | [22L] Define `PtcInspectableValue`(L5-22) associando dado JSON imutável ao texto de`inspect()` direto. |
| `packages/ptc-runtime/ptc-runtime/src/types.ts` | codigo | `packages/codemode/src/types.ts` | [179L] Declara os contratos puros do seam PTC (`PtcRunRequest`L76-112,`PtcRunSpec`L115-120,`PtcRunResult`L158-179,`PtcRunFailure` L146-151). |
| `packages/ptc-runtime/ptc-runtime/tests/reserved.spec.ts` | teste | `packages/codemode/src/` | [21L] Testes unitários de exclusões e palavras reservadas. |
| `packages/ptc-runtime/ptc-runtime/tests/service.spec.ts` | teste | `packages/codemode/src/` | [97L] Testes do serviço `PtcRuntime` via stub e Cordis. |
