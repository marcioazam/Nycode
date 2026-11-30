# Inventário `dsh`: `packages-bundle`

Total: **35** arquivos (5668 linhas; `codigo`: 12, `teste`: 23, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/bundle/acp-app/src/index.ts` | codigo | `packages/coding-agent/src/modes/rpc/` | [48L] Plugin acp-app-startup usando Commander e exitOnStdinEnd para publicar acpAppStartup (L25-48). |
| `packages/bundle/acp-app/tests/acp-app.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [32L] Testes estruturais validando manifest e cordis.patch.yml do bundle acp-app. |
| `packages/bundle/acp-app/tests/startup.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [65L] Testes de publicacao de prontidao ACP, saida por EOF de stdin e --help. |
| `packages/bundle/base/src/index.ts` | codigo | `packages/coding-agent/src/extensions/index.ts` | [9L] Modulo vazio export {} do bundle dsh-base cuja substancia reside em cordis.patch.yml (L1-9). |
| `packages/bundle/base/tests/base.spec.ts` | teste | `packages/coding-agent/src/extensions/index.ts` | [84L] Testes de parse de cordis.patch.yml e expressoes !!js simetricas de plataforma bash/pwsh. |
| `packages/bundle/headless/src/index.ts` | codigo | `packages/coding-agent/src/modes/print-mode.ts` | [463L] Driver headless-runner com resolveAgent/assertAdoptable, streamReasoning, loop subagent e summarize por seq (L85-463). |
| `packages/bundle/headless/src/json-stream.ts` | codigo | `packages/coding-agent/src/modes/json-event.ts` | [334L] Projetor --json por commit-point via boundJsonLine e projectJsonRun com agregacao de uso por step (L132-334). |
| `packages/bundle/headless/src/runner-internals.ts` | codigo | `packages/coding-agent/src/modes/print-mode.ts` | [21L] Container mutavel internals expondo stdout, stderr e readStdin para substituicao em testes (L9-21). |
| `packages/bundle/headless/src/startup-internals.ts` | codigo | `packages/coding-agent/src/modes/print-mode.ts` | [14L] Container mutavel internals expondo stdinIsTty e stdout para testes de startup (L8-14). |
| `packages/bundle/headless/src/startup.ts` | codigo | `packages/coding-agent/src/cli/args.ts` | [158L] Provedor Commander headless-startup com pre-scan jsonRequested e validacao de flags --add-dir/--session-id (L53-158). |
| `packages/bundle/headless/tests/fixtures/provider-cwd.ts` | teste | `packages/coding-agent/src/modes/print-mode.ts` | [55L] Fixture ProviderCwdFileSystem somente leitura simulando workspace POSIX remoto. |
| `packages/bundle/headless/tests/headless.spec.ts` | teste | `packages/coding-agent/src/modes/print-mode.ts` | [1341L] Testes do driver headless cobrindo adocao de sessao, reasoning, stdin, subagentes e --json. |
| `packages/bundle/headless/tests/json-stream.spec.ts` | teste | `packages/coding-agent/src/modes/print-mode.ts` | [445L] Testes de projectJsonRun e boundJsonLine para limites UTF-8/profundidade e uso multi-tentativa. |
| `packages/bundle/headless/tests/startup.spec.ts` | teste | `packages/coding-agent/src/modes/print-mode.ts` | [279L] Testes de headless-startup sobre Loader real cobrindo erros JSON pre-parse e flags. |
| `packages/bundle/headless/tests/terminal-failures.spec.ts` | teste | `packages/coding-agent/src/modes/print-mode.ts` | [153L] Testes de codigo de saida do headless quando ganchos ou eventos terminais de resumo falham. |
| `packages/bundle/sdk-app/src/index.ts` | codigo | `packages/coding-agent/src/rpc-entry.ts` | [62L] Plugin sdk-app-startup com Commander parametrizado por profile e exitOnStdinEnd publicando sdkAppStartup (L38-62). |
| `packages/bundle/sdk-app/tests/sdk-app.spec.ts` | teste | `packages/coding-agent/src/core/sdk.ts` | [29L] Testes estruturais validando cordis.patch.yml e dependencias de dsh-sdk-app. |
| `packages/bundle/sdk-app/tests/startup.spec.ts` | teste | `packages/coding-agent/src/core/sdk.ts` | [71L] Testes de prontidao sdkAppStartup, EOF de stdin e renderizacao de --help por perfil. |
| `packages/bundle/sdk-minimal/src/index.ts` | codigo | `packages/coding-agent/src/core/sdk.ts` | [9L] Módulo barrel vazio (export {} L9); a composição reside no cordis.patch.yml. |
| `packages/bundle/sdk-minimal/tests/sdk-minimal.spec.ts` | teste | `packages/coding-agent/src/extensions/headless-lean/` | [92L] Valida manifesto, árvore Cordis allowlisted e dependências do sdk-minimal. |
| `packages/bundle/web-app/src/index.ts` | codigo | `apps/p2/src/hosts/web.ts` | [265L] Plugin web-app (apply L196-265) servindo FrontendStatic, registrando DSH\_WEB\_URL, auditando boot e abrindo navegador via openBrowser (L146-182) com env limpo. |
| `packages/bundle/web-app/src/public-url.ts` | codigo | `apps/p2/` | [39L] Função parsePublicUrl (L16-39) validando raiz HTTP(S) sem credenciais/query/fragment e normalizando barra final. |
| `packages/bundle/web-app/src/startup.ts` | codigo | `apps/p2/src/hosts/server.ts` | [124L] Provedor CLI web-startup (apply L91-124) parseando flags --host/--port/--public-url/--trusted-host/--tls-\* via commander e fornecendo webStartup. |
| `packages/bundle/web-app/tests/browser-defaults.spec.ts` | teste | `apps/p2/` | [41L] Testa habilitação condicional do browser sidebar por perfil e overrides. |
| `packages/bundle/web-app/tests/browser-launcher.host.spec.ts` | teste | `apps/p2/` | [102L] Testa isolamento de ambiente e cancelamento do helper openBrowser. |
| `packages/bundle/web-app/tests/browser-open.host.spec.ts` | teste | `apps/p2/` | [86L] Testa abertura do navegador autenticado após prontidão do Loader. |
| `packages/bundle/web-app/tests/desktop-office.spec.ts` | teste | `apps/p2/` | [213L] Testa carregamento de skills e ferramentas Office por preset/perfil. |
| `packages/bundle/web-app/tests/document-conversion.e2e.ts` | teste | `apps/p2/` | [82L] Testa conversão Office e retenção de buffer PDF após dispose. |
| `packages/bundle/web-app/tests/document-preview.spec.ts` | teste | `apps/p2/` | [136L] Testa preview de documentos com autorização de escopo por sessão. |
| `packages/bundle/web-app/tests/event-isolation.host.spec.ts` | teste | `apps/p2/` | [66L] Testa isolamento de URLs de entrada e política por WebServer. |
| `packages/bundle/web-app/tests/product-analytics.spec.ts` | teste | `apps/p2/` | [86L] Testa política e shutdown da telemetria apenas no perfil Desktop. |
| `packages/bundle/web-app/tests/public-url.spec.ts` | teste | `apps/p2/` | [32L] Testa aceitação e rejeições de parsePublicUrl contra URLs inválidas. |
| `packages/bundle/web-app/tests/startup.host.spec.ts` | teste | `apps/p2/` | [246L] Testa coleta de entry-urls, supressão SSH e auditoria no boot. |
| `packages/bundle/web-app/tests/startup.spec.ts` | teste | `apps/p2/` | [195L] Testa integração de web-startup com Loader e rejeição de flags. |
| `packages/bundle/web-app/tests/web-app.spec.ts` | teste | `apps/p2/` | [191L] Testa endereços anunciados, avisos HTTP texto-claro e contexto shell. |
