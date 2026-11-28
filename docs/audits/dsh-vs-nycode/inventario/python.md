# Inventário `dsh`: `python`

Total: **46** arquivos (9128 linhas; `codigo`: 16, `teste`: 30, `gerado`: 0; `sem equivalente`: 37).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `python/sdk-runtime/hatch_build.py` | codigo | `sem equivalente` | [108L] Hook Hatchling RuntimeBuildHook (L58-L108) que valida binários nativos, sidecars ripgrep/spawn-helper e atribui a tag de plataforma do wheel Python. |
| `python/sdk-runtime/runtime-bootstrap.mjs` | codigo | `sem equivalente` | [112L] Entrypoint Node SEA (downloadResource L24-L58; despacho L78-L112) que baixa CPython/Office em cache por SHA-256, aplica hook de resolução Office e roteia para PTC Node, subprocess runner ou runCli. |
| `python/sdk-runtime/src/deepseek_harness_runtime/__init__.py` | codigo | `sem equivalente` | [222L] Módulo deepseek\_harness\_runtime expondo bundled\_runtime\_path (L58-L95), resolve\_bundled\_launch\_args (L98-L118), download\_office/download\_primary\_runtime (L167-L187) e o entrypoint main (L196-L209) exigindo DSH\_HOME explícito. |
| `python/sdk-runtime/src/deepseek_harness_runtime/_resources.py` | codigo | `sem equivalente` | [116L] Validador de recursos e executor Office exportando validate\_resources (L16-L45), validate\_downloads (L48-L58), office\_launch\_args (L61-L81) e run\_office\_process (L84-L116) com kill de árvore em duplo SIGINT. |
| `python/sdk/examples/compact.py` | codigo | `sem equivalente` | [54L] Exemplo CLI main (L20-L50) executando /compact em sessão via DeepSeekHarness. |
| `python/sdk/examples/goal.py` | codigo | `sem equivalente` | [65L] Exemplo CLI main (L32-L61) observando rodadas de /goal via ThreadPoolExecutor. |
| `python/sdk/examples/manage_plugins.py` | codigo | `sem equivalente` | [55L] Exemplo CLI main (L14-L51) respondendo solicitações approval/request concorrentemente via client.next\_request. |
| `python/sdk/examples/minimal.py` | codigo | `sem equivalente` | [50L] Exemplo mínimo main (L13-L46) executando turno único no perfil sdk-minimal. |
| `python/sdk/examples/permission.py` | codigo | `sem equivalente` | [45L] Exemplo CLI main (L20-L41) alternando preset via comando /permission na sessão. |
| `python/sdk/examples/plan.py` | codigo | `sem equivalente` | [173L] Exemplo \_PlanReviews (L17-L133) e main (L151-L169) respondendo revisões de /plan com leitor stdin cancelável. |
| `python/sdk/src/deepseek_harness/__init__.py` | codigo | `sem equivalente` | [29L] Barrel público reexportando API, cliente JSON-RPC, erros e modelos em \_\_all\_\_ (L9-L29). |
| `python/sdk/src/deepseek_harness/api.py` | codigo | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [342L] Fornece fachada síncrona DeepSeekHarness (L103-L200), Session (L203-L280) e \_RunActivity (L57-L99) sobre notificações de turno e comando. |
| `python/sdk/src/deepseek_harness/client.py` | codigo | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [757L] Implementa HarnessClient (L46-L690) gerenciando subprocesso stdio JSON-RPC 2.0, assinaturas de subárvore e threads user-question/ask. |
| `python/sdk/src/deepseek_harness/errors.py` | codigo | `sem equivalente` | [23L] Define hierarquia HarnessError (L4), TransportClosedError (L8), SdkProtocolError (L12) e JsonRpcError (L16-L23). |
| `python/sdk/src/deepseek_harness/models.py` | codigo | `packages/coding-agent/src/modes/rpc/rpc-types.ts` | [113L] Define modelos Pydantic de protocolo CommandExecution (L73-L77), ApprovalRequestParams (L80-L86) e UserQuestionRequest (L94-L99). |
| `python/sdk/src/deepseek_harness/office.py` | codigo | `sem equivalente` | [219L] Envolve CLI dsoffice via \_run (L135-L152) expondo render\_images (L155-L184), convert (L187-L203) e recalculate (L206-L219). |
| `python/sdk/tests/fixtures/office_cli.py` | teste | `sem equivalente` | [48L] Fixture falsa simulando respostas JSON e erros do dsoffice. |
| `python/sdk/tests/manual_sdk_agent_smoke.py` | teste | `sem equivalente` | [130L] Smoke manual do SDK contra servidor HTTP SSE mock. |
| `python/sdk/tests/manual_sdk_shutdown_smoke.py` | teste | `sem equivalente` | [36L] Smoke manual de shutdown rápido e retomada de sessão. |
| `python/sdk/tests/run_installed_commands.py` | teste | `sem equivalente` | [69L] Executor pytest contra wheels instalados exigindo zero testes pulados. |
| `python/sdk/tests/test_account_provider_snapshot.py` | teste | `sem equivalente` | [35L] Teste de snapshot para cancelamento do provedor de conta. |
| `python/sdk/tests/test_approval.py` | teste | `sem equivalente` | [55L] Testes unitários de negociação e validação de approval/request. |
| `python/sdk/tests/test_approval_runtime.py` | teste | `sem equivalente` | [52L] Teste de integração de approval/request sobre CLI sdk compilado. |
| `python/sdk/tests/test_bundled_runtime.py` | teste | `sem equivalente` | [106L] Testes sem chave de boot dos runtimes empacotados exe/node. |
| `python/sdk/tests/test_client.py` | teste | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [1252L] Testes de transporte JSON-RPC, timeouts e launch em HarnessClient. |
| `python/sdk/tests/test_command_attachments_runtime.py` | teste | `sem equivalente` | [285L] Testes de imagens base64 em /plan, /goal e fila. |
| `python/sdk/tests/test_commands_runtime.py` | teste | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [734L] Testes runtime de /compact, /permission e retomada via SDK. |
| `python/sdk/tests/test_cot_translation_projection.py` | teste | `sem equivalente` | [83L] Testes de projeção bruta de eventos plugin:translator e team/mode. |
| `python/sdk/tests/test_goal_example.py` | teste | `sem equivalente` | [138L] Testes de timeout global e cleanup do exemplo goal.py. |
| `python/sdk/tests/test_goal_result_text_runtime.py` | teste | `sem equivalente` | [29L] Testes preservando texto vazio em metas concluídas ou bloqueadas. |
| `python/sdk/tests/test_goal_runtime.py` | teste | `sem equivalente` | [173L] Testes de ciclos de vida, pausa e limite de /goal. |
| `python/sdk/tests/test_macos_deployment_target.py` | teste | `sem equivalente` | [66L] Testes do validador de deployment target Mach-O para macOS. |
| `python/sdk/tests/test_office.py` | teste | `sem equivalente` | [101L] Testes de CLI Office convert, recalculate e render\_images. |
| `python/sdk/tests/test_office_interrupts.py` | teste | `sem equivalente` | [106L] Testes de término da árvore Office via SIGINT/taskkill. |
| `python/sdk/tests/test_office_render.py` | teste | `sem equivalente` | [126L] Testes de validação de renderização e manifestos Office sem Pillow. |
| `python/sdk/tests/test_plan_example.py` | teste | `sem equivalente` | [82L] Testes de truncamento max-tokens e descarte em examples/plan.py. |
| `python/sdk/tests/test_plan_input.py` | teste | `sem equivalente` | [323L] Testes de leitura em pipe/encoding e limpeza em plan.py. |
| `python/sdk/tests/test_plan_input_posix.py` | teste | `sem equivalente` | [53L] Testes POSIX de PTY e SIGINT para examples/plan.py. |
| `python/sdk/tests/test_plan_runtime.py` | teste | `sem equivalente` | [275L] Testes runtime de /plan, exit\_plan\_mode e revisão via SDK. |
| `python/sdk/tests/test_release_version.py` | teste | `sem equivalente` | [199L] Testes de versão, PEP 440 e staging de wheels Python. |
| `python/sdk/tests/test_resume.py` | teste | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [79L] Testes de session/resume e validação de ResumeSessionOptions. |
| `python/sdk/tests/test_run.py` | teste | `packages/coding-agent/src/modes/rpc/rpc-client.ts` | [481L] Testes de roteamento session/query, comando/prompt e fuso horário. |
| `python/sdk/tests/test_runtime_resolution.py` | teste | `sem equivalente` | [419L] Testes de resolução de exe/node, sidecars e downloads runtime. |
| `python/sdk/tests/test_smoke_model.py` | teste | `sem equivalente` | [814L] Testes de smoke-python-runtime e normalização de snapshots session.v\*.jsonl. |
| `python/sdk/tests/test_user_questions.py` | teste | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [242L] Testes de callbacks user-question/ask, cancelamento e gerações de processo. |
| `python/sdk/tests/test_working_directory.py` | teste | `packages/coding-agent/src/core/cwd-switch/transition.ts` | [54L] Testes de get/set de cwd por sessão mantendo caminhos relativos. |
