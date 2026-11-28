# Inventário `dsh`: `apps-cli`

Total: **120** arquivos (19284 linhas; `codigo`: 10, `teste`: 110, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `apps/cli/src/args.ts` | codigo | `packages/coding-agent/src/cli/args.ts` | [216L] Parser Commander (`parseDshArgs`L146-216,`resolveBoot` L111-136) que coleta flags do launcher e repassa o resto ao app. |
| `apps/cli/src/bin.ts` | codigo | `packages/coding-agent/src/main.ts` | [78L] Dispatcher CLI (`runCli`L26-74) que importa dinamicamente`profile`,`plugin`,`dump-config`e`dump-config-schema`tratando`StartupError`. |
| `apps/cli/src/dump-config-schema.ts` | codigo | `packages/coding-agent/scripts/generate-schemas.ts` | [48L] Emite JSON Schema dos plugins Cordis (`runDumpConfigSchema`L25-48) redirecionando`stdout`para`stderr` durante imports. |
| `apps/cli/src/dump-config.ts` | codigo | `packages/coding-agent/src/cli/` | [76L] Renderiza YAML das camadas Cordis sem boot (`runDumpConfig`L32-42,`collectConfigDumpLayers`L51-75) preservando`!!js`. |
| `apps/cli/src/installed-bin.ts` | codigo | `packages/coding-agent/src/cli.ts` | [28L] Wrapper instalado (`runCli`L15-18) que canonicaliza caminhos curtos 8.3 no Windows via`realpathSync.native` (L20-28). |
| `apps/cli/src/plugin.ts` | codigo | `packages/coding-agent/src/package-manager-cli.ts` | [108L] Encaminha subcomandos pnpm e isenções de versão sob lock de perfil (`runPlugin`L71-108,`versionCommand` L18-63). |
| `apps/cli/src/process-shutdown.ts` | codigo | `packages/coding-agent/src/modes/interactive/mode-actions/lifecycle.ts` | [77L] Controlador `createProcessShutdown`(L23-78) com timeout de 5s (`PROCESS_SHUTDOWN_TIMEOUT_MS` L4), coalescência e escalonamento duplo. |
| `apps/cli/src/profile-boot.ts` | codigo | `packages/coding-agent/src/core/agent-session-services.ts` | [363L] Orquestra recriação atômica de perfil (`initializeProfileFromDefault`L106-175), camadas YAML, proxy e boot Cordis (`runProfile` L279-363). |
| `apps/cli/src/startup-diagnostics.ts` | codigo | `packages/coding-agent/src/core/crash-log.ts` | [68L] Grava relatório `util.inspect`de`StartupError`(`reportStartupFailure`L34-68) com`wx`e modo`0600`em pasta`0700`. |
| `apps/cli/tests/agent-team-headless.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [138L] Teste E2E de Agent Teams headless com workflow. |
| `apps/cli/tests/args.spec.ts` | teste | `packages/coding-agent/src/cli/` | [257L] Testes unitários do parser Commander parseDshArgs. |
| `apps/cli/tests/built-bin.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [1343L] Aceitação E2E do binário compilado, perfis, HMR e dumps. |
| `apps/cli/tests/desktop-host.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [137L] Teste E2E do desktop-host com credenciais e disconnect. |
| `apps/cli/tests/dsh-badge.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [180L] Snapshot E2E da skill opcional dsh-badge. |
| `apps/cli/tests/dump-config-schema.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [419L] Aceitação E2E de dump-config-schema com Ajv2020 e fixtures. |
| `apps/cli/tests/fixtures/agent-shutdown.mjs` | teste | `packages/coding-agent/src/cli/` | [83L] Fixture Cordis de cancelamento do agente no shutdown. |
| `apps/cli/tests/fixtures/dsh-badge/snapshot.ts` | teste | `packages/coding-agent/src/cli/` | [66L] Driver de snapshot da skill dsh-badge via Loader. |
| `apps/cli/tests/fixtures/github-webhook/github-webhook-rule.mjs` | teste | `packages/coding-agent/src/cli/` | [40L] Regra Cordis fixture para eventos pull\_request do GitHub. |
| `apps/cli/tests/fixtures/initialize-profile-from-default.ts` | teste | `packages/coding-agent/src/cli/` | [18L] Fixture sincronizada por barreira para corrida de inicialização. |
| `apps/cli/tests/fixtures/never-dispose.mjs` | teste | `packages/coding-agent/src/cli/` | [19L] Plugin fixture cujo disposer nunca resolve no shutdown. |
| `apps/cli/tests/fixtures/source-tool-driver.ts` | teste | `packages/coding-agent/src/cli/` | [72L] Driver de execução de tool em modo fonte. |
| `apps/cli/tests/fixtures/web-browser-open/open.mjs` | teste | `packages/coding-agent/src/cli/` | [50L] Mock do módulo open para troca de cookie Web. |
| `apps/cli/tests/fixtures/web-browser-open/register.mjs` | teste | `packages/coding-agent/src/cli/` | [41L] Hook Node registerHooks para interceptar importação de open. |
| `apps/cli/tests/github-webhook-real.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [481L] Teste E2E real de webhook GitHub via CLI Web. |
| `apps/cli/tests/headless-shutdown.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [131L] Smoke PTY forçando saída no segundo Ctrl+C. |
| `apps/cli/tests/lazy-search-startup.compat.spec.ts` | teste | `packages/coding-agent/src/cli/` | [122L] Smoke Web garantindo session-query-sqlite desligado no startup. |
| `apps/cli/tests/memory-mcp-configs.spec.ts` | teste | `packages/coding-agent/src/cli/` | [134L] Spec validando exemplos MCP de memória com fixture. |
| `apps/cli/tests/optional-bundle-transitions.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [354L] E2E de ativação dinâmica dos cinco bundles opcionais. |
| `apps/cli/tests/plugin-compatibility.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [69L] Aceitação de compatibilidade de plugins e isenções explícitas. |
| `apps/cli/tests/plugin.spec.ts` | teste | `packages/coding-agent/src/cli/` | [178L] Testes unitários de runPlugin e aprovações de versão. |
| `apps/cli/tests/process-shutdown.spec.ts` | teste | `packages/coding-agent/src/cli/` | [179L] Testes unitários de createProcessShutdown com fake timers. |
| `apps/cli/tests/profile-hmr.spec.ts` | teste | `packages/coding-agent/src/cli/` | [45L] Spec de ownership do HMR nos bundles oficiais. |
| `apps/cli/tests/profile-initialization.spec.ts` | teste | `packages/coding-agent/src/cli/` | [263L] Testes unitários de initializeProfileFromDefault e rollback. |
| `apps/cli/tests/profile-mcp.spec.ts` | teste | `packages/coding-agent/src/cli/` | [57L] Spec de composição MCP resources e manager por perfil. |
| `apps/cli/tests/profiles/acp/tests/acp.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [128L] E2E ACP sobre stdio verificando pureza JSON-RPC e arquivo. |
| `apps/cli/tests/profiles/acp/tests/cleanup.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [38L] Testes unitários de cleanupAcpExampleTest e AggregateError. |
| `apps/cli/tests/profiles/acp/tests/cleanup.ts` | teste | `packages/coding-agent/src/cli/` | [23L] Helper de teardown para exemplos e testes ACP. |
| `apps/cli/tests/profiles/acp/tests/control-surface.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [119L] Teste E2E de superfície de controle ACP v1. |
| `apps/cli/tests/profiles/acp/tests/escalation.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [195L] E2E de escalonamento de sandbox e aprovação via ACP. |
| `apps/cli/tests/profiles/acp/tests/fixtures/control-surface/control-surface-llm.ts` | teste | `packages/coding-agent/src/cli/` | [107L] Adaptador LLM fixture determinístico para control-surface ACP. |
| `apps/cli/tests/profiles/acp/tests/goal.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [182L] Snapshot E2E do driver de goal rounds ACP. |
| `apps/cli/tests/profiles/acp/tests/hooks.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [81L] E2E com modelo real validando bloqueio PreToolUse em ACP. |
| `apps/cli/tests/profiles/acp/tests/image-offload.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [218L] Snapshot E2E de offload /v1/files e fallback inline. |
| `apps/cli/tests/profiles/acp/tests/stdout.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [159L] E2E garantindo stdout exclusivamente JSON-RPC em ACP. |
| `apps/cli/tests/profiles/cua-mcp/cua-mcp.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [125L] Teste e2e stdio MCP do perfil cua-mcp (C16). |
| `apps/cli/tests/profiles/cua-mcp/probe.ts` | teste | `packages/coding-agent/src/cli/` | [102L] Cliente JSON-RPC stdio startProbe (L34-L102) validando frames MCP e encerramento por EOF no cua-mcp. |
| `apps/cli/tests/profiles/fixtures/official-installer-observer.mjs` | teste | `packages/coding-agent/src/cli/` | [117L] Plugin Cordis apply (L20-L31) e exercise (L71-L117) observando pluginManager com bounded (L47-L69). |
| `apps/cli/tests/profiles/headless/tests/coding-task.e2e.ts` | teste | `packages/evals/src/harness.ts` | [87L] Teste e2e com modelo real corrigindo bug via bash. |
| `apps/cli/tests/profiles/headless/tests/compaction.e2e.ts` | teste | `packages/coding-agent/src/core/compaction/compaction.ts` | [107L] Teste e2e verificando compactação mid-session e retenção de contexto. |
| `apps/cli/tests/profiles/headless/tests/credentials.e2e.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [203L] Teste e2e de precedência de credenciais e MISSING\_CREDENTIAL. |
| `apps/cli/tests/profiles/headless/tests/fixtures/auto-shutdown-llm.mjs` | teste | `packages/ai/src/providers/faux.ts` | [25L] Adaptador AutoShutdownAdapter (L4-L12) emitindo resposta fixa sem tools. |
| `apps/cli/tests/profiles/headless/tests/fixtures/retry-snapshot-backend.mjs` | teste | `packages/ai/src/providers/faux.ts` | [53L] Fixture RetrySnapshotAdapter (L9-L40) validando mensagens idênticas após RATE\_LIMIT. |
| `apps/cli/tests/profiles/headless/tests/fixtures/semantic-checkpoint-agent.ts` | teste | `packages/coding-agent/src/cli/` | [25L] Fixture Cordis resumindo sessão semantic-checkpoint-unknown-outcome antes do dispatch. |
| `apps/cli/tests/profiles/headless/tests/fixtures/startup-activation-error/activation-error.mjs` | teste | `packages/coding-agent/src/cli/` | [6L] Fixture lançando erro determinístico de ativação na inicialização. |
| `apps/cli/tests/profiles/headless/tests/fixtures/subagent-diagnostic-agent.ts` | teste | `packages/coding-agent/src/cli/` | [26L] Fixture Cordis resumindo sessão pai subagent-diagnostic-parent. |
| `apps/cli/tests/profiles/headless/tests/fixtures/subagent-diagnostic-query.ts` | teste | `packages/coding-agent/src/cli/` | [14L] Subclasse SubagentDiagnosticQuery (L6-L14) bloqueando searchSessions e searchEvents. |
| `apps/cli/tests/profiles/headless/tests/fixtures/subagent-inheritance-agent.ts` | teste | `packages/coding-agent/src/cli/` | [25L] Fixture Cordis resumindo sessão pai read-only antes do CLI. |
| `apps/cli/tests/profiles/headless/tests/fixtures/subagent-settlement-fence.ts` | teste | `packages/coding-agent/src/cli/` | [43L] Fixture bloqueando agent/pre-step (L32-L37) até chegada de subagent-settled. |
| `apps/cli/tests/profiles/headless/tests/fixtures/team-llm.mjs` | teste | `packages/ai/src/providers/faux.ts` | [248L] Adaptador TeamFixtureAdapter (L191-L217) roteando workflow, researcher, implementer e lead. |
| `apps/cli/tests/profiles/headless/tests/fixtures/workspace-context-resume-agent.ts` | teste | `packages/coding-agent/src/cli/` | [25L] Fixture Cordis resumindo sessão workspace-context-resume antes do dispatch. |
| `apps/cli/tests/profiles/headless/tests/full-loop.e2e.ts` | teste | `packages/evals/evals/smoke.eval.ts` | [50L] Canário e2e mínimo com modelo real executando bash. |
| `apps/cli/tests/profiles/headless/tests/harness.ts` | teste | `packages/coding-agent/test/suite/harness.ts` | [123L] Harness codingHarness (L67-L103) montando DeepSeek, bash, compactação e persistência JSONL. |
| `apps/cli/tests/profiles/headless/tests/headless.expected.e2e.ts` | teste | `packages/coding-agent/src/modes/print-mode.ts` | [1443L] Suíte e2e snapshot do perfil headless, stream-json, teams e retry. |
| `apps/cli/tests/profiles/headless/tests/keyless-smoke.e2e.ts` | teste | `packages/coding-agent/test/suite/harness.ts` | [68L] Smoke sem chave validando frames zstd e tools padrão. |
| `apps/cli/tests/profiles/headless/tests/mcp-pagination.expected.e2e.ts` | teste | `packages/mcp/src/client.ts` | [38L] Teste e2e validando aviso de paginação MCP excedida. |
| `apps/cli/tests/profiles/headless/tests/profile-resolution.ts` | teste | `packages/coding-agent/src/experimental/source-resolver.ts` | [314L] Suíte testProfileResolution (L57-L314) validando resolução ESM/CJS sem duplicar singletons. |
| `apps/cli/tests/profiles/headless/tests/ptc.e2e.ts` | teste | `packages/coding-agent/src/extensions/codemode/execute.ts` | [473L] Teste e2e PTC run\_code com jobs background e AGENTS.md. |
| `apps/cli/tests/profiles/headless/tests/real-model.e2e.ts` | teste | `packages/evals/evals/smoke.eval.ts` | [33L] Teste e2e editando arquivo com modelo DeepSeek real. |
| `apps/cli/tests/profiles/headless/tests/resume.e2e.ts` | teste | `packages/coding-agent/src/core/session-manager.ts` | [69L] Teste e2e provando retomada durável de sessão entre processos. |
| `apps/cli/tests/profiles/headless/tests/semantic-checkpoint.expected.e2e.ts` | teste | `packages/coding-agent/src/core/session-manager.ts` | [144L] Teste e2e recuperando tool/call interrompida com TOOL\_OUTCOME\_UNKNOWN. |
| `apps/cli/tests/profiles/headless/tests/session-format-guard.expected.e2e.ts` | teste | `packages/coding-agent/src/core/session-manager.ts` | [222L] Teste e2e de migração v0 e recusa de formato futuro. |
| `apps/cli/tests/profiles/headless/tests/source-tool.built.e2e.ts` | teste | `packages/coding-agent/src/experimental/source-resolver.ts` | [105L] Teste e2e garantindo execução source sem misturar módulos lib. |
| `apps/cli/tests/profiles/headless/tests/subagent-diagnostic.expected.e2e.ts` | teste | `packages/coding-agent/src/extensions/subagent/index.ts` | [161L] Teste e2e validando list\_agents para filho frio sem descritor. |
| `apps/cli/tests/profiles/headless/tests/subagent-inheritance.expected.e2e.ts` | teste | `packages/coding-agent/src/extensions/subagent/core/child.ts` | [186L] Teste e2e verificando herança read-only de sandbox para subagente. |
| `apps/cli/tests/profiles/headless/tests/todo-write.e2e.ts` | teste | `packages/coding-agent/src/extensions/todo/index.ts` | [59L] Teste e2e com modelo real gravando tarefas via todo\_write. |
| `apps/cli/tests/profiles/headless/tests/workspace-context-resume.expected.e2e.ts` | teste | `packages/coding-agent/src/core/resource-loader.ts` | [261L] Teste e2e de retomada AGENTS.md com dedup e precedência. |
| `apps/cli/tests/profiles/official-installer-packed.e2e.ts` | teste | `packages/evals/docker/install-runtime.mjs` | [199L] Teste e2e instalando bundles empacotados via registry local. |
| `apps/cli/tests/profiles/packed-installation.ts` | teste | `packages/evals/docker/install-runtime.mjs` | [190L] Helper createPackedInstallation (L79-L190) e assertInstalledTree (L39-L57) empacotando closure pnpm isolado. |
| `apps/cli/tests/profiles/sdk/checkpoints.expected.e2e.ts` | teste | `packages/coding-agent/src/core/session-manager.ts` | [72L] Teste e2e bloqueando dispatch quando session/flush falha no sdk-minimal. |
| `apps/cli/tests/profiles/sdk/desktop-tools.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [161L] Teste e2e comparando inventário de tools SDK vs Web. |
| `apps/cli/tests/profiles/sdk/dynamic-tool-cache.e2e.ts` | teste | `packages/agent/src/agent-loop.ts` | [164L] Teste e2e medindo reuse de KV-cache após add/remove de tool. |
| `apps/cli/tests/profiles/sdk/fixtures/checkpoint-failure.mjs` | teste | `packages/coding-agent/src/cli/` | [13L] Fixture Cordis lançando erro no hook session/flush. |
| `apps/cli/tests/profiles/sdk/fixtures/dynamic-tool-cache.mjs` | teste | `packages/coding-agent/src/cli/` | [68L] Fixture Cordis observando payload DeepSeek e registrando tool dinâmica. |
| `apps/cli/tests/profiles/sdk/fixtures/messages-response.ts` | teste | `packages/ai/src/providers/faux.ts` | [10L] Helper messagesResponse (L2-L10) serializando blocos SSE Messages. |
| `apps/cli/tests/profiles/sdk/fixtures/parity-probe.mjs` | teste | `packages/coding-agent/src/cli/` | [12L] Fixture Cordis registrando tool parity\_probe para detectar drift. |
| `apps/cli/tests/profiles/sdk/fixtures/profile-environment.ts` | teste | `packages/coding-agent/vitest.config.ts` | [15L] Helper profileEnvironment (L5-L15) isolando variáveis DSH\_\*, proxy e chave. |
| `apps/cli/tests/profiles/sdk/fixtures/schedule-clock.mjs` | teste | `packages/coding-agent/src/cli/` | [10L] Fixture Cordis congelando Date.now antes da ativação de lembretes. |
| `apps/cli/tests/profiles/sdk/fixtures/tool-parity.mjs` | teste | `packages/coding-agent/src/cli/` | [54L] Observador Cordis capturando schemas de tools admitidos por step. |
| `apps/cli/tests/profiles/sdk/keyless-smoke.e2e.ts` | teste | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [799L] Suíte smoke SDK JSON-RPC cobrindo sdk-minimal, image/offload, timeZone e office. |
| `apps/cli/tests/profiles/sdk/office-cli.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [127L] Teste e2e exportando PDF via office\_convert sem Node no PATH. |
| `apps/cli/tests/profiles/sdk/plugin-manager.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [176L] Teste e2e verificando plugin\_manager SDK e persistência no restart. |
| `apps/cli/tests/profiles/sdk/recommendation-skills.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [42L] Teste e2e de skills de recomendação action-cards e opt-out. |
| `apps/cli/tests/profiles/sdk/schedule-resume.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [134L] Teste e2e de lembretes schedule\_create após reinício no SDK. |
| `apps/cli/tests/profiles/sdk/tool-parity.spec.ts` | teste | `packages/coding-agent/src/cli/` | [26L] Teste unitário validando assertToolParity contra exceções obsoletas. |
| `apps/cli/tests/profiles/sdk/tool-parity.ts` | teste | `packages/coding-agent/src/cli/` | [55L] Utilitário assertToolParity (L33-L55) comparando sets SDK vs Desktop com exceções. |
| `apps/cli/tests/profiles/sdk/user-questions.e2e.ts` | teste | `packages/coding-agent/src/extensions/question/index.ts` | [86L] Teste e2e de ask\_user\_question e cancelamento via SDK JSON-RPC. |
| `apps/cli/tests/profiles/web/tests/creator-plugin-manager.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [105L] Teste e2e do plugin\_manager HMR em sessões Creator Web. |
| `apps/cli/tests/profiles/web/tests/default-web-process.ts` | teste | `apps/p2/src/runtime/server.ts` | [209L] Helper withDefaultWeb (L32-L171) e webRequest (L193-L209) gerenciando processo Web isolado. |
| `apps/cli/tests/profiles/web/tests/fixtures/creator-plugin-manager.mjs` | teste | `packages/coding-agent/src/cli/` | [61L] Fixture IPC exercitando plugin\_manager e aprovação em presets Creator. |
| `apps/cli/tests/profiles/web/tests/fixtures/runtime-roster-observer.ts` | teste | `packages/coding-agent/src/cli/` | [38L] Observador IPC coletando runtimeRoster e montando módulo negativo experimental. |
| `apps/cli/tests/profiles/web/tests/office.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [13L] Teste e2e garantindo skill-office sem dependências empacotadas no Web. |
| `apps/cli/tests/profiles/web/tests/public-url.expected.e2e.ts` | teste | `apps/p2/src/runtime/server.ts` | [356L] Teste e2e de TLS, --public-url, Host-check e loopback IPv4/IPv6. |
| `apps/cli/tests/profiles/web/tests/runtime-roster-isolation.spec.ts` | teste | `packages/coding-agent/src/cli/` | [38L] Teste unitário detectando referências experimentais no roster Web. |
| `apps/cli/tests/profiles/web/tests/runtime-roster-isolation.ts` | teste | `packages/coding-agent/src/cli/` | [24L] Helper experimentalRuntimeReferences (L13-L24) filtrando pacotes experimentais no roster. |
| `apps/cli/tests/profiles/web/tests/runtime-roster.ts` | teste | `packages/coding-agent/src/cli/` | [77L] Coletor runtimeRoster (L45-L77) inspecionando entradas Loader, plugins e módulos carregados. |
| `apps/cli/tests/profiles/web/tests/schedule-timing.expected.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [153L] Teste e2e RPC de schedule/catalog, edit CAS e session/create Web. |
| `apps/cli/tests/profiles/web/tests/web-best-effort-startup.expected.e2e.ts` | teste | `apps/p2/src/runtime/server.ts` | [380L] Teste e2e de startup best-effort e falha obrigatória com diagnóstico Web. |
| `apps/cli/tests/profiles/web/tests/web-default-isolation.expected.e2e.ts` | teste | `apps/p2/src/hosts/web/main.tsx` | [59L] Teste e2e validando grafo \_\_DSH\_BOOT\_\_ e isolamento padrão Web. |
| `apps/cli/tests/profiles/web/tests/web-failure-matrix.expected.e2e.ts` | teste | `apps/p2/src/hosts/server.ts` | [492L] Testes E2E da matriz de falhas Web e HMR nativo. |
| `apps/cli/tests/profiles/webhook-packed.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [105L] Teste E2E do exemplo GitHub webhook empacotado em perfil Web. |
| `apps/cli/tests/resolved-profile-boot.spec.ts` | teste | `packages/coding-agent/src/main.ts` | [216L] Testes de runProfile, limpeza de recursos e userAgentProfile. |
| `apps/cli/tests/source-launch.compat.spec.ts` | teste | `packages/coding-agent/src/experimental/source-resolver.ts` | [42L] Testes de lançamento via tsx/esm sem build prévio. |
| `apps/cli/tests/startup-diagnostics.spec.ts` | teste | `packages/coding-agent/src/core/crash-log.ts` | [140L] Testes de reportStartupFailure gravando logs 0600 e fallback stderr. |
| `apps/cli/tests/telemetry-switch.spec.ts` | teste | `packages/coding-agent/src/core/telemetry.ts` | [22L] Testes de resolveTelemetryPatch desativando session-telemetry-otel via env. |
| `apps/cli/tests/web-agent-presets.e2e.ts` | teste | `packages/coding-agent/src/cli/` | [1464L] Testes E2E dos presets Web (standard, cordis, ptc, minimal). |
| `apps/cli/tests/web-agent-shutdown.e2e.ts` | teste | `apps/p2/src/hosts/server.ts` | [87L] Teste E2E de SIGTERM validando cancelamento do Agent no Web. |
| `apps/cli/tests/web-auth.e2e.ts` | teste | `apps/p2/plugins/devices/owner-access.ts` | [210L] Testes E2E de autenticação loopback, cookie e credencial 0600. |
| `apps/cli/tests/web-browser-open.expected.e2e.ts` | teste | `apps/p2/src/hosts/tui-clipboard.ts` | [240L] Snapshots E2E de abertura de navegador, SSH e rejeição BROWSER. |
| `apps/cli/tests/windows-shell.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [156L] Testes da composição de shell por plataforma (bash vs pwsh). |
| `apps/cli/tsdown.config.ts` | codigo | `packages/coding-agent/src/cli/` | [16L] Configuração tsdown gerando bin e profile-boot ESM em lib/ (L7-L16). |
