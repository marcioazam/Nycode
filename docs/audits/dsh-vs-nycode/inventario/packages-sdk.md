# Inventário `dsh`: `packages-sdk`

Total: **48** arquivos (11318 linhas; `codigo`: 16, `teste`: 32, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/sdk/client/src/api.ts` | codigo | `packages/coding-agent/src/core/sdk.ts` | [387L] Define DeepSeekHarness (L22-150), RunActivity (L181-224), HarnessSession.run (L264-305) e validação de eventos/turnEnd (L310-387). |
| `packages/sdk/client/src/client.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [670L] Implementa HarnessClient (L193-579) com spawn stdio, subscribeSessionTree (L476-487), queryInput (L598-618) e user-question/ask (L278-307). |
| `packages/sdk/client/src/dispose.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [99L] Implementa escada EOF-&gt;SIGTERM-&gt;SIGKILL com forceTerminateWithin em disposeRuntimeProcess (L19-99). |
| `packages/sdk/client/src/index.ts` | codigo | `packages/coding-agent/src/modes/index.ts` | [34L] Barrel público exportando DeepSeekHarness, HarnessClient, erros e tipos (L12-34). |
| `packages/sdk/client/src/launch.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [157L] Resolve binário dsh com checagem de versão e fallback tsx em resolveDshLaunch (L55-157). |
| `packages/sdk/client/src/types.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [91L] Declara HarnessClientOptions, DeepSeekHarnessOptions, RunResult e reexporta blocos/perguntas (L13-91). |
| `packages/sdk/client/tests/cot-translation-projection.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [81L] Teste de projeção de eventos de auditoria do tradutor via SDK (L1-81). |
| `packages/sdk/client/tests/dispose.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [231L] Testes unitários das 3 fases da escada disposeRuntimeProcess (L1-231). |
| `packages/sdk/client/tests/fake-runtime.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [399L] Subprocesso fake JSON-RPC parametrizado por variáveis de ambiente (L1-399). |
| `packages/sdk/client/tests/fixtures/query.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [151L] Fixture JSON-RPC controlável para testes de session/query (L1-151). |
| `packages/sdk/client/tests/fixtures/user-questions.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [43L] Fixture JSON-RPC para user-question/ask e cancelamento (L1-43). |
| `packages/sdk/client/tests/launch.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [169L] Testes de resolução de launch, manifesto e fallback tsx (L1-169). |
| `packages/sdk/client/tests/run.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [323L] Testes de HarnessSession.run para prompts, comandos nativos e erros (L1-323). |
| `packages/sdk/client/tests/sdk-client.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [839L] Suíte e2e de DeepSeekHarness e HarnessClient contra fake-runtime (L1-839). |
| `packages/sdk/client/tests/user-questions.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [122L] Testes de user-question/ask, cancelamento, abort e concorrência (L1-122). |
| `packages/sdk/protocol/src/index.ts` | codigo | `packages/coding-agent/src/modes/index.ts` | [43L] Barrel público exportando JsonRpcLineTransport, JsonRpcResponseError e mapa de tipos (L11-43). |
| `packages/sdk/protocol/src/transport.ts` | codigo | `packages/coding-agent/src/modes/rpc/jsonl.ts` | [286L] Implementa JsonRpcLineTransport JSON-RPC 2.0 sobre streams com flush() e AbortSignal (L65-276). |
| `packages/sdk/protocol/src/types.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-types.ts` | [248L] Define contratos HarnessSdkRequestMap, NotificationMap, HostRequestMap e ClientRequestMap (L18-248). |
| `packages/sdk/protocol/tests/transport.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [310L] Testa transporte JSON-RPC por linha, UTF-8, abort e flush |
| `packages/sdk/server/src/index.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [110L] Plugin Cordis apply (L48-L110) que instancia transporte stdio, espera loader e gerencia shutdown e exit(0). |
| `packages/sdk/server/src/process-events.ts` | codigo | `packages/coding-agent/src/modes/rpc/` | [82L] Observador observeRuntime (L49-L82) que registra sinais, rejeições e EOF via prependListener antes do teardown. |
| `packages/sdk/server/src/query-activity.ts` | codigo | `packages/coding-agent/src/modes/rpc/` | [163L] Classe QueryActivity (L11-L163) que correlaciona comandos nativos, turns e metas até emitir session.query.completed. |
| `packages/sdk/server/src/query-content.ts` | codigo | `packages/coding-agent/src/modes/rpc/` | [74L] Validadores queryContent (L12-L53) e queryCommandImages (L62-L74) que validam contentBlocks de session/query na fronteira. |
| `packages/sdk/server/src/query-input.ts` | codigo | `packages/coding-agent/src/modes/rpc/` | [27L] Roteador queryCommand (L14-L27) que reconhece /compact, /permission, /plan e /goal com aliases en/zh. |
| `packages/sdk/server/src/server.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [740L] Servidor HarnessSdkJsonRpcServer (L140-L740) que despacha ciclo de sessão, queries, aprovações, diretórios, subagentes e shutdown. |
| `packages/sdk/server/src/user-questions.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [78L] Ponte SdkUserQuestionBridge (L10-L59) que encaminha user-question/ask com cancelamento e valida respostas em parseHostAnswer (L62-L78). |
| `packages/sdk/server/tests/approval.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [298L] Testa ponte bidirecional de aprovação, fail-closed e subagentes |
| `packages/sdk/server/tests/built-scope-carrier.e2e.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [114L] Testa E2E em subprocesso do bundle externo dsh-scope |
| `packages/sdk/server/tests/command-model-input.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [25L] Helper de normalização de entradas do modelo em testes |
| `packages/sdk/server/tests/commands.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [567L] Testa roteamento de comandos Desktop, imagens e aliases |
| `packages/sdk/server/tests/compact-parity.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [131L] Testa paridade entre /compact nativo e session/query SDK |
| `packages/sdk/server/tests/disposal-context.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [117L] Testa diagnóstico de descarte externo do agente e sinais |
| `packages/sdk/server/tests/fixtures/approval.mjs` | teste | `packages/coding-agent/src/modes/rpc/` | [14L] Plugin fixture que solicita aprovação em agent/pre-step |
| `packages/sdk/server/tests/goal-parity.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [90L] Testa paridade de /goal autônomo entre nativo e SDK |
| `packages/sdk/server/tests/messages-response.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [11L] Fixture SSE de resposta de mensagens para transporte |
| `packages/sdk/server/tests/permission-parity.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [190L] Testa paridade de troca /permission e estado entre sessões |
| `packages/sdk/server/tests/plan-parity.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [96L] Testa paridade de /plan e revisão via user-questions |
| `packages/sdk/server/tests/plugin-apply.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [452L] Testa plugin apply sobre stdio, Loader, sinais e shutdown |
| `packages/sdk/server/tests/plugin-shape.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [22L] Verifica formato de export nomeado para Loader unwrapExports |
| `packages/sdk/server/tests/process-events.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [98L] Testa registro de sinais, erros e EOF antes do teardown |
| `packages/sdk/server/tests/query-activity.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [464L] Testa QueryActivity em metas, cancelamento e perda de provedor |
| `packages/sdk/server/tests/query-input.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [81L] Testa queryCommand com aliases zh e separadores Unicode |
| `packages/sdk/server/tests/resume.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [422L] Testa session/resume, reparo, permissões, esforço e lembretes |
| `packages/sdk/server/tests/server.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [1516L] Testa núcleo do HarnessSdkJsonRpcServer, LLMs, subagentes e teardown |
| `packages/sdk/server/tests/shutdown.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [141L] Testa drenagem de descendentes em cascata durante shutdown |
| `packages/sdk/server/tests/time-zone.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [147L] Testa validação e amostragem de timeZone por prompt |
| `packages/sdk/server/tests/user-questions.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [147L] Testa ponte user-question/ask, validação estrita e cancelamentos |
| `packages/sdk/server/tests/wait.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [218L] Testa session/wait com descendentes estacionados e erros de turno |
