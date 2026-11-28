# Inventário `dsh`: `packages-mcp`

Total: **63** arquivos (13853 linhas; `codigo`: 28, `teste`: 35, `gerado`: 0; `sem equivalente`: 5).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/mcp/mcp-account/src/account.ts` | codigo | `apps/p2/plugins/mcp/web.tsx` | [226L] Adaptador ServerAccount (L39-160), present (L154-213) e sectionCopy (L221-226) conectando ctx.mcpManager à página de Plugins. |
| `packages/mcp/mcp-account/src/index.ts` | codigo | `apps/p2/plugins/mcp/web.tsx` | [51L] Serviço Cordis McpAccounts (L24-51) registrando contas mcp:&lt;server&gt; em ctx.connectorAccounts via register (L43-50). |
| `packages/mcp/mcp-account/src/locales.ts` | codigo | `sem equivalente` | [238L] Dicionário multilíngue de 8 idiomas e função text (L236-238) para UI compartilhada de contas MCP. |
| `packages/mcp/mcp-account/src/types.ts` | codigo | `sem equivalente` | [40L] Contratos McpAccountCopy (L8-31) e McpAccountRegistration (L34-40) para textos localizados de conectores MCP. |
| `packages/mcp/mcp-account/tests/account.spec.ts` | teste | `sem equivalente` | [153L] Testes de apresentação de estados e ações em ServerAccount. |
| `packages/mcp/mcp-account/tests/fixture.ts` | teste | `sem equivalente` | [33L] Textos e fakeManager compartilhados pelos testes de mcp-account. |
| `packages/mcp/mcp-account/tests/registry.spec.ts` | teste | `sem equivalente` | [75L] Testes de registro, unicidade e descarte em McpAccounts. |
| `packages/mcp/mcp-client/src/config.ts` | codigo | `packages/mcp/src/config.ts` | [98L] Esquemas StdioSchema (L53-69), StreamableHttpSchema (L72-87), ReconnectSchema (L41-46) e hasOAuthWithAuthorizationHeader (L95-98). |
| `packages/mcp/mcp-client/src/connection.ts` | codigo | `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts` | [467L] Supervisor startConnection (L134-467) gerenciando gerações, reconexão exponencial, refresh de credenciais, toolLoading e recursos. |
| `packages/mcp/mcp-client/src/credentials.ts` | codigo | `packages/coding-agent/src/core/resolve-config-value.ts` | [128L] Classe McpTemplateBinding (L30-128) e templatedFields (L14-27) para resolução de ${credential:…} e redação de segredos. |
| `packages/mcp/mcp-client/src/deadline.ts` | codigo | `packages/mcp/src/` | [31L] Helper withDeadline (L14-31) para limitar promises com timer unref e erro MCP\_TIMEOUT. |
| `packages/mcp/mcp-client/src/diagnostic.ts` | codigo | `packages/mcp/src/protocol/jsonrpc.ts` | [200L] Classificação de erros McpLocalError (L41-49), McpToolError (L80-88), mcpRequestError (L109-126) e redactSecrets (L164-168). |
| `packages/mcp/mcp-client/src/generation.ts` | codigo | `packages/mcp/src/client.ts` | [119L] Classe McpGeneration (L11-118) encapsulando Client/transporte, rastreando pending e confirmando fechamento limitado. |
| `packages/mcp/mcp-client/src/host.ts` | codigo | `packages/coding-agent/src/extensions/mcp/index.ts` | [128L] Serviço Cordis McpClientHost (L44-127) expondo validate, mount, probe e authorization para o gerenciador MCP. |
| `packages/mcp/mcp-client/src/index.ts` | codigo | `packages/coding-agent/src/extensions/mcp/index.ts` | [217L] Entrada do plugin apply (L151-217) reservando serverName por escopo, registrando McpStatusCell e aguardando connection.ready. |
| `packages/mcp/mcp-client/src/oauth-credentials.ts` | codigo | `packages/mcp/src/oauth/auth-provider.ts` | [250L] Classe McpOAuthCredentials (L87-249) gerenciando grants, registro de cliente e refresh via modifyRecord com oauthFetch (L76-84). |
| `packages/mcp/mcp-client/src/oauth-options.ts` | codigo | `packages/mcp/src/config.ts` | [29L] Interface McpOAuthConfig (L6-17) e schema OAuthSchema (L23-29) para chave de credencial e timeouts OAuth. |
| `packages/mcp/mcp-client/src/oauth.ts` | codigo | `packages/mcp/src/oauth/sign-in.ts` | [337L] Classe McpOAuthAuthorization (L47-337) conduzindo autorização OAuth em navegador via ctx.authorization, ctx.webServer e PKCE. |
| `packages/mcp/mcp-client/src/probe.ts` | codigo | `packages/mcp/src/` | [123L] Função probeServer (L64-123) para conexão one-shot e listagem paginada limitada sem registrar tools no agente. |
| `packages/mcp/mcp-client/src/server-context.ts` | codigo | `packages/coding-agent/src/extensions/mcp/index.ts` | [61L] Função registerServerContext (L36-61) registrando recursos em mcpResources e seções mcp:&lt;server&gt; e catálogo em ctx.systemPrompt. |
| `packages/mcp/mcp-client/src/status.ts` | codigo | `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts` | [133L] Célula McpStatusCell (L35-107) e registerStatusCell (L117-124) associando status e McpCloseResult ao Fiber com observadores contidos. |
| `packages/mcp/mcp-client/src/templates.ts` | codigo | `packages/coding-agent/src/core/resolve-config-value.ts` | [80L] Validador e resolvedor de templates ${credential:REF} via assertTemplateSyntax (L44-53) e resolveTemplateString (L63-80). |
| `packages/mcp/mcp-client/src/tool-loading.ts` | codigo | `packages/coding-agent/src/extensions/tool-search/tool.ts` | [168L] `McpToolLoader`(L33-168) mantém ferramentas on-demand fora do registro global, gera seção de catálogo por escopo em`catalog`(L106-118) e registra ferramentas sob demanda no escopo do agente em`load` (L128-157). |
| `packages/mcp/mcp-client/src/tools.ts` | codigo | `packages/coding-agent/src/extensions/mcp/tools.ts` | [636L] Ponte de ferramentas MCP: `publicToolName`(L106-112), troca atômica em duas fases`syncTools`(L144-240), validação Ajv de`outputSchema`(`compileOutputCheck`L257-278), e`createMcpToolDefinition`(L340-362) com admissão durável de imagens (`prepareImageProjection` L508-565). |
| `packages/mcp/mcp-client/src/transport.ts` | codigo | `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts` | [50L] `createTransport`(L33-50) cria`StdioClientTransport`com`buildChildEnv`(L21-23) sanitizado via`scrubbedParentEnv`ou`StreamableHTTPClientTransport` com fetch/authProvider OAuth. |
| `packages/mcp/mcp-client/src/types.ts` | codigo | `packages/mcp/src/` | [131L] Tipos client-safe sem código em runtime para `McpConnectionStatus`(L28-83),`McpProbeResult`(L112) e`McpOAuthAttemptView` (L118-131). |
| `packages/mcp/mcp-client/tests/apply.spec.ts` | teste | `packages/mcp/src/` | [517L] Testes de ciclo de vida do plugin `apply` com SDK mockado. |
| `packages/mcp/mcp-client/tests/credential-fixture.ts` | teste | `packages/mcp/src/` | [25L] Fixture `TestCredentials` em memória para testes de template. |
| `packages/mcp/mcp-client/tests/credentials.spec.ts` | teste | `packages/mcp/src/` | [103L] Testes de `McpTemplateBinding`, resolução e redação de segredos. |
| `packages/mcp/mcp-client/tests/diagnostic.spec.ts` | teste | `packages/mcp/src/` | [97L] Testes de `describeError`, códigos`McpLocalError`e`redactSecrets`. |
| `packages/mcp/mcp-client/tests/egress.spec.ts` | teste | `packages/mcp/src/` | [41L] Teste de egresso `StreamableHTTPClientTransport` via proxy HTTP. |
| `packages/mcp/mcp-client/tests/fixture-server.ts` | teste | `packages/mcp/src/` | [78L] Servidor MCP stdio mínimo de fixture para casos de borda. |
| `packages/mcp/mcp-client/tests/fixtures/negotiation-lifecycle.mjs` | teste | `packages/mcp/src/` | [38L] Servidor stdio legado com barreira de arquivo para negociação. |
| `packages/mcp/mcp-client/tests/fixtures/pagination-limit-server.ts` | teste | `packages/mcp/src/` | [15L] Fixture MCP com paginação `tools/list` infinita. |
| `packages/mcp/mcp-client/tests/fixtures/resources-server.ts` | teste | `packages/mcp/src/` | [27L] Servidor MCP stdio com recursos e instruções determinísticas. |
| `packages/mcp/mcp-client/tests/generation.spec.ts` | teste | `packages/mcp/src/` | [148L] Testes de cancelamento, orçamento de probe e `McpGeneration`. |
| `packages/mcp/mcp-client/tests/host.spec.ts` | teste | `packages/mcp/src/` | [95L] Testes de validação, montagem, probe e OAuth no `McpClientHost`. |
| `packages/mcp/mcp-client/tests/http-fixture.ts` | teste | `packages/mcp/src/` | [77L] Fixture HTTP stateless simulando eco de auth em erros. |
| `packages/mcp/mcp-client/tests/load-path.spec.ts` | teste | `packages/mcp/src/` | [29L] Guarda de carregamento verificando namespace sem `export default`. |
| `packages/mcp/mcp-client/tests/mcp-client.e2e.ts` | teste | `packages/mcp/src/` | [613L] Suíte e2e real contra servidores stdio, HTTP e imagens duráveis. |
| `packages/mcp/mcp-client/tests/mcp-client.spec.ts` | teste | `packages/mcp/src/` | [1283L] Testes unitários da ponte de ferramentas, imagens e transportes. |
| `packages/mcp/mcp-client/tests/negotiation-lifecycle.spec.ts` | teste | `packages/mcp/src/` | [160L] Testes de ciclo de vida de negociação SDK e limpeza stdio. |
| `packages/mcp/mcp-client/tests/oauth-adapter.spec.ts` | teste | `packages/mcp/src/` | [80L] Testes de falhas do adaptador OAuth na fronteira do SDK. |
| `packages/mcp/mcp-client/tests/oauth-credentials.spec.ts` | teste | `packages/mcp/src/` | [184L] Testes de validação durável, refresh rotation e HTTPS OAuth. |
| `packages/mcp/mcp-client/tests/oauth-fixture.ts` | teste | `packages/mcp/src/` | [184L] Mundo loopback OAuth/MCP com callback, WebServer e credenciais. |
| `packages/mcp/mcp-client/tests/oauth.spec.ts` | teste | `packages/mcp/src/` | [597L] Regressões de fluxo OAuth completo, PKCE, estado e callbacks. |
| `packages/mcp/mcp-client/tests/probe.spec.ts` | teste | `packages/mcp/src/` | [226L] Testes unitários de `probeServer`: paginação, limites e timeout. |
| `packages/mcp/mcp-client/tests/protocol.spec.ts` | teste | `packages/mcp/src/` | [184L] Testes de negociação, recursos e cancelamento com SDK real. |
| `packages/mcp/mcp-client/tests/reconnect.spec.ts` | teste | `packages/mcp/src/` | [869L] Suíte do supervisor de reconexão, backoff, orçamento e disposal. |
| `packages/mcp/mcp-client/tests/server-context.spec.ts` | teste | `packages/mcp/src/` | [63L] Testes de instruções e recursos isolados por escopo Cordis. |
| `packages/mcp/mcp-client/tests/status.spec.ts` | teste | `packages/mcp/src/` | [406L] Testes da célula `McpStatusCell`, transições e reloads. |
| `packages/mcp/mcp-client/tests/tool-definition.spec.ts` | teste | `packages/mcp/src/` | [103L] Testes unitários de `createMcpToolDefinition`, validação e erros. |
| `packages/mcp/mcp-client/tests/tool-loading.spec.ts` | teste | `packages/mcp/src/` | [272L] Testes de carregamento on-demand por agente em `McpToolLoader`. |
| `packages/mcp/mcp-manager/src/index.ts` | codigo | `packages/coding-agent/src/extensions/mcp/index.ts` | [700L] Serviço `McpServerManager`(`TypertRemoteService`L141-700) que valida/reconcilia servidores configurados e registrados (`reconcileOnce`L480-501), serializa ciclo de vida (`enqueue`L468-477), retém falhas de limpeza (`retainCleanupFailure`L577-580) e expõe`watch`/`restart`/`probe` `@Remote`. |
| `packages/mcp/mcp-manager/src/types.ts` | codigo | `packages/coding-agent/src/extensions/mcp/index.ts` | [51L] Define McpManagedServerStatus (L17-22), McpManagedServerView (L25-34) e evento mcp-manager/status (L49). |
| `packages/mcp/mcp-manager/tests/composition.spec.ts` | teste | `packages/mcp/src/` | [153L] Testa perfil real, hot-reload de patch e validacao pre-persistencia OAuth/MCP. |
| `packages/mcp/mcp-manager/tests/manager.spec.ts` | teste | `packages/mcp/src/` | [1205L] Testa reconciliacao de servidores, credenciais, probes, watch e teardown. |
| `packages/mcp/mcp-manager/tests/oauth.spec.ts` | teste | `packages/mcp/src/` | [370L] Testa fluxo OAuth, sign-out, cleanup e redacao de tokens. |
| `packages/mcp/mcp-manager/tests/profile-fixture.ts` | teste | `packages/mcp/src/` | [57L] Fixture de perfil montando Loader, ConfigEditor e Settings para testes. |
| `packages/mcp/mcp-resources/src/index.ts` | codigo | `packages/coding-agent/src/extensions/mcp/resources.ts` | [132L] Servico Cordis McpResourceRuntime (L49-130) gerencia camadas escopadas e tools compartilhadas. |
| `packages/mcp/mcp-resources/src/render.ts` | codigo | `packages/mcp/src/model-content.ts` | [24L] renderResourceResult (L16-24) mascara blobs base64 em texto atribuido ao servidor. |
| `packages/mcp/mcp-resources/src/tools.ts` | codigo | `packages/coding-agent/src/extensions/mcp/resources.ts` | [68L] registerResourceTools (L31-68) registra tres resource tools paralelas e escopadas. |
| `packages/mcp/mcp-resources/tests/resources.spec.ts` | teste | `packages/mcp/src/` | [377L] Testa escopos, rollback, PTC, prompt e mascaramento binario de recursos. |
