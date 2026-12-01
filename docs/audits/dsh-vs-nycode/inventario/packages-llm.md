# Inventário `dsh`: `packages-llm`

Total: **182** arquivos (44508 linhas; `codigo`: 84, `teste`: 97, `gerado`: 1; `sem equivalente`: 13).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/llm/deepseek-llm-api-extensions/src/index.ts` | codigo | `packages/coding-agent/src/core/extensions/types.ts` | [144L] Implementa DeepSeekLlmApiExtensionRegistry (L66-142) com register por efeito e prepare clonado, congelado e transacional via accept. |
| `packages/llm/deepseek-llm-api-extensions/src/types.ts` | codigo | `packages/ai/src/types.ts` | [59L] Define tipos DeepSeekLlmApiExtensionMap (L16), DeepSeekLlmApiExtensionRequest (L19-28) e PreparedDeepSeekLlmApiExtensions (L51-59) para extensões. |
| `packages/llm/deepseek-llm-api-extensions/tests/registry.spec.ts` | teste | `sem equivalente` | [182L] Testes unitários de registro, congelamento, cancelamento e accept. |
| `packages/llm/llm-deepseek-account/src/account-tasks.ts` | codigo | `sem equivalente` | [49L] cancelAccountTasks (L17-23) e installAccountTaskCancellation (L35-49) encerram agentes no sign-out. |
| `packages/llm/llm-deepseek-account/src/config.ts` | codigo | `sem equivalente` | [97L] Config (L28-32), resolveOverride (L59-75) e resolveAccountOptions (L84-97) validam rota de conta. |
| `packages/llm/llm-deepseek-account/src/index.ts` | codigo | `sem equivalente` | [126L] apply (L27-126) registra rota deepseek-account com deepseekAuth, cache /models e recusa 401/quota. |
| `packages/llm/llm-deepseek-account/tests/account-quota.spec.ts` | teste | `sem equivalente` | [81L] Testes de classificação ACCOUNT\_QUOTA e invalidação de token 401. |
| `packages/llm/llm-deepseek-account/tests/account-signout.spec.ts` | teste | `sem equivalente` | [150L] Testes de aborto de requisição e cancelamento no sign-out. |
| `packages/llm/llm-deepseek-account/tests/account-tasks.spec.ts` | teste | `sem equivalente` | [51L] Testes de installAccountTaskCancellation e registro de tarefas ativas. |
| `packages/llm/llm-deepseek-account/tests/config.spec.ts` | teste | `sem equivalente` | [44L] Testes de resolveAccountOptions e limpeza de overrides herdados. |
| `packages/llm/llm-deepseek-account/tests/provider.spec.ts` | teste | `sem equivalente` | [237L] Testes de listagem /models, badges, CLIENT\_UPGRADE\_REQUIRED e modelOverrides. |
| `packages/llm/llm-deepseek-api-key/src/config.ts` | codigo | `packages/ai/catalog/providers/deepseek.ts` | [61L] Config (L22-26) e resolveAdapterOptions (L51-61) resolvem apiKeyEnv e listagem /models oficial. |
| `packages/llm/llm-deepseek-api-key/src/index.ts` | codigo | `packages/ai/src/providers/deepseek.ts` | [137L] apply (L34-137) registra deepseek-official via deepseekAuth, cache /models e volatile-update. |
| `packages/llm/llm-deepseek-api-key/tests/config.spec.ts` | teste | `packages/ai/catalog/providers/deepseek.ts` | [30L] Testes de ativação condicional da listagem /models oficial. |
| `packages/llm/llm-deepseek-api-key/tests/discovery.spec.ts` | teste | `packages/ai/src/providers/deepseek.ts` | [116L] Testes de listModels condicionado à chave e diagnósticos INVALID\_CREDENTIAL. |
| `packages/llm/llm-deepseek-api-key/tests/listing.spec.ts` | teste | `packages/coding-agent/src/core/remote-catalog-provider.ts` | [210L] Testes de listagem /models, fallback, badges e CLIENT\_UPGRADE\_REQUIRED. |
| `packages/llm/llm-deepseek/src/adapter.ts` | codigo | `packages/ai/src/providers/deepseek.ts` | [190L] Adaptador DeepSeekAdapter (L22-190) que envia requisições diretas /messages no formato Anthropic Messages com idleWatchdog, envio via Files API ou inline, prepareRequestExtensions e cabeçalhos x-deepseek-harness-\*. |
| `packages/llm/llm-deepseek/src/auth-headers.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [12L] Serializa cabeçalhos de autenticação em ordem determinística para chaves de cache (serializeAuthHeaders L10-12). |
| `packages/llm/llm-deepseek/src/config.ts` | codigo | `packages/ai/src/providers/model-schema.ts` | [368L] Schema Schemastery deepSeekConfigFields (L98-120) e resolvedores resolveModels (L144-222) e resolveAdapterOptions (L237-368) para endpoint Messages, limites de imagem/quanta, Files API e retryPolicy. |
| `packages/llm/llm-deepseek/src/defaults.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [32L] Constantes padrão de limites do provedor DeepSeek, timeouts, quanta de offload de imagem e expiração na Files API (L4-32). |
| `packages/llm/llm-deepseek/src/file-id.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [27L] Tipos branded DeepSeekFileId (L6-16) e DeepSeekFileScope (L19-27) para identificação de arquivos remotos. |
| `packages/llm/llm-deepseek/src/file-store.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [428L] Gerenciador DeepSeekFileStore (L175-428) com deduplicação in-flight, cache por variante/escopo, backoff exponencial de timeout e limpeza de cota via reclaimOldestOwned (L384-410). |
| `packages/llm/llm-deepseek/src/files-api.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [307L] Cliente HTTP DeepSeekFilesClient (L174-307) para /files com codificação multipartUpload manual (L141-171), redirect: 'error' e classificação isFilesQuotaError (L71-74). |
| `packages/llm/llm-deepseek/src/host.ts` | codigo | `packages/coding-agent/src/core/remote-catalog-provider.ts` | [93L] Integração Host Cordis via createModelListingCache (L22-38) e registerDeepSeekProvider (L46-93) conectando DeepSeekAdapter, user-id anônimo, anexos/extensões e hot-swap de retryPolicy. |
| `packages/llm/llm-deepseek/src/image-tokens.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [157L] Calculadora exata de tokens visuais DeepSeek v41 (deepSeekImageTokens L147-157) e dimensões de envio (deepSeekRequestImageDimensions L132-138) com patches 14px, downsample 3:1 e teto de 1024 tokens. |
| `packages/llm/llm-deepseek/src/images.ts` | codigo | `packages/ai/src/api/transform-messages.ts` | [98L] Prepara imagens de requisição (prepareImages L44-64) com projeção de offload e leitura normalizada, valida fallback inline (inlineImages L72-78) e resolve ids na Files API (prepareFileIds L86-98). |
| `packages/llm/llm-deepseek/src/index.ts` | codigo | `packages/ai/src/providers/deepseek.ts` | [49L] Barrel público do pacote reexportando DeepSeekAdapter, configuração, FileStore, FilesClient, precificação de imagem e catálogo dinâmico (L2-49). |
| `packages/llm/llm-deepseek/src/listed-catalog.ts` | codigo | `packages/coding-agent/src/core/remote-catalog-provider.ts` | [186L] Resolve catálogo dinâmico (resolveListedCatalog L104-165) combinando /models, modelos suportados, modelOverrides, badges e gate semver (gateOf L77-95, refuseListedModel L173-186). |
| `packages/llm/llm-deepseek/src/listing-cache.ts` | codigo | `packages/coding-agent/src/core/remote-catalog-provider.ts` | [205L] Cache ModelListingCache (L50-205) escopado por endpoint/credencial com single-flight, refresh periódico em segundo plano, retenção do último catálogo válido e descarte seguro. |
| `packages/llm/llm-deepseek/src/listing-config.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [64L] Schema e validação (resolveListingTiming L55-64) para modelsTimeoutMs e modelsMaxAgeMs da listagem de modelos. |
| `packages/llm/llm-deepseek/src/listing.ts` | codigo | `packages/ai/src/providers/radius-config.ts` | [269L] Cliente e decodificador de GET /models (requestModelListing L241-269, parseModelListing L207-229) extraindo client\_requirements, api\_capabilities.anthropic\_messages e badges localizados. |
| `packages/llm/llm-deepseek/src/messages-api.ts` | codigo | `packages/ai/src/api/anthropic-messages.ts` | [17L] Constantes beta do protocolo Messages (MESSAGES\_FILES\_BETA, MESSAGES\_TOOL\_CHANGES\_BETA) e normalização de raiz /v1 (messagesApiRoot L14-17). |
| `packages/llm/llm-deepseek/src/model-info.ts` | codigo | `packages/ai/catalog/families/deepseek.ts` | [103L] Resolve capacidades e esforços de raciocínio (off/low/high/max) em modelInfo (L65-L103) e catalogModelInfo (L47-L57). |
| `packages/llm/llm-deepseek/src/models.ts` | codigo | `packages/ai/catalog/providers/deepseek.ts` | [23L] Catálogo padrão DEFAULT\_MODELS (L8-L23) para deepseek-flash e deepseek-v4-pro com janela 1\_048\_576. |
| `packages/llm/llm-deepseek/src/replay.ts` | codigo | `packages/ai/src/api/transform-messages.ts` | [64L] Valida e degrada metadados de replay nativo (assinaturas de thinking) em readReplay (L39-L46) e validateReplay (L48-L64). |
| `packages/llm/llm-deepseek/src/request-extensions.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [59L] Mescla campos de extensão na requisição Messages e confirma entrega pós-2xx em prepareRequestExtensions (L21-L59). |
| `packages/llm/llm-deepseek/src/request-files.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [179L] Resolve uploads concorrentes no Files API, invalida IDs expirados (1x) e atribui erros de imagem em RequestFiles (L95-L179). |
| `packages/llm/llm-deepseek/src/request-pricing.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [111L] Calcula orçamento/dimensões de imagem em resolveRequestImageTarget (L53-L65) e tokens visuais em deepSeekImageRequestPricing (L90-L111). |
| `packages/llm/llm-deepseek/src/serialize.ts` | codigo | `packages/ai/src/api/anthropic-messages.ts` | [169L] Serializa histórico, updates de sistema/ferramentas e imagens para Messages em serialize (L58-L169). |
| `packages/llm/llm-deepseek/src/sse.ts` | codigo | `packages/ai/src/api/anthropic-messages.ts` | [28L] Decodifica stream SSE com pulso de atividade e erros in-band em parseSse (L13-L28). |
| `packages/llm/llm-deepseek/src/translate.ts` | codigo | `packages/ai/src/api/anthropic-messages.ts` | [180L] Traduz eventos SSE Messages para StreamChunk com uso cumulativo e validação em translate (L111-L180). |
| `packages/llm/llm-deepseek/src/transport.ts` | codigo | `packages/ai/src/utils/error-body.ts` | [55L] Normaliza falhas HTTP/SSE e cabeçalho Retry-After para LlmError em providerError (L34-L55) e retryAfterMs (L22-L26). |
| `packages/llm/llm-deepseek/src/types.ts` | codigo | `packages/ai/src/types.ts` | [157L] Define contratos de catálogo, conexão, credencial por requisição e hooks do adaptador (L12-L157). |
| `packages/llm/llm-deepseek/src/upload-index.ts` | codigo | `packages/ai/src/api/openai-completions.ts` | [225L] Mantém índice local atômico (files-v3.json) escopado por endpoint/credencial em DeepSeekUploadIndex (L111-L225). |
| `packages/llm/llm-deepseek/src/wire-types.ts` | codigo | `packages/ai/src/api/anthropic-messages.ts` | [41L] Define tipos wire do subconjunto Messages da DeepSeek (L4-L41). |
| `packages/llm/llm-deepseek/tests/account-routing.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [323L] Testes de roteamento e cancelamento na rota de conta. |
| `packages/llm/llm-deepseek/tests/account-signout-composition.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [192L] Testes de composição Loader para sign-out de conta. |
| `packages/llm/llm-deepseek/tests/adapter.e2e.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [340L] Testes E2E reais de ferramentas, Files API e extensões. |
| `packages/llm/llm-deepseek/tests/adapter.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [697L] Testes HTTP do adaptador e composição com serviços Cordis. |
| `packages/llm/llm-deepseek/tests/assemble.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [31L] Helper de montagem de mensagens com BlockAssembler. |
| `packages/llm/llm-deepseek/tests/built-in-catalog.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [18L] Testes de reconhecimento do catálogo embutido padrão. |
| `packages/llm/llm-deepseek/tests/dynamic-config.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [321L] Testes de atualização dinâmica de configuração e credenciais. |
| `packages/llm/llm-deepseek/tests/egress.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [72L] Teste de envio de requisições via proxy HTTP. |
| `packages/llm/llm-deepseek/tests/extensions.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [201L] Testes do ciclo prepare/accept e serialização de extensões. |
| `packages/llm/llm-deepseek/tests/file-store.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [861L] Testes de upload singleflight, backoff e recuperação de cota. |
| `packages/llm/llm-deepseek/tests/files-api.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [419L] Testes unitários do cliente HTTP DeepSeekFilesClient. |
| `packages/llm/llm-deepseek/tests/files-upload-cancel.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [105L] Testes de cancelamento sem unhandledRejection durante upload. |
| `packages/llm/llm-deepseek/tests/files.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [292L] Testes de admissão Files, retry stale-id e fallback inline. |
| `packages/llm/llm-deepseek/tests/fixtures/all-deferred-tools.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [37L] Fixture Cordis de ferramentas todas com defer\_loading. |
| `packages/llm/llm-deepseek/tests/fixtures/deferred-tools.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [94L] Fixture Cordis de adição e substituição de ferramentas. |
| `packages/llm/llm-deepseek/tests/fixtures/history.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [18L] Fixture Cordis verificando ausência de blocos texto vazios. |
| `packages/llm/llm-deepseek/tests/fixtures/input-history.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [44L] Fixture Cordis filtrando conteúdo assistant dentro de user. |
| `packages/llm/llm-deepseek/tests/helpers.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [127L] Helpers de SSE, servidor loopback e stores fake. |
| `packages/llm/llm-deepseek/tests/image-tokens.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [79L] Testes do cálculo de tokens e dimensões de imagem. |
| `packages/llm/llm-deepseek/tests/listed-catalog.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [184L] Testes de resolução, gating de versão e badges. |
| `packages/llm/llm-deepseek/tests/listing-cache.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [421L] Testes do cache de listagem /models por credencial. |
| `packages/llm/llm-deepseek/tests/listing.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [258L] Testes de parsing e ciclo HTTP de /models. |
| `packages/llm/llm-deepseek/tests/loader-composition.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [376L] Testes de composição via Loader, settings e extensões. |
| `packages/llm/llm-deepseek/tests/mock-server.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [159L] Servidor HTTP mock para Messages SSE e Files API. |
| `packages/llm/llm-deepseek/tests/model-info.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [16L] Testes unitários de catalogModelInfo com e sem badge. |
| `packages/llm/llm-deepseek/tests/official-route-turn.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [44L] Teste de falha INVALID\_CREDENTIAL na rota oficial. |
| `packages/llm/llm-deepseek/tests/prepared-call.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [60L] Testes de snapshot congelado por prepareCall. |
| `packages/llm/llm-deepseek/tests/provider-hooks.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [68L] Testes dos hooks connect e admit do adaptador. |
| `packages/llm/llm-deepseek/tests/request-pricing.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [148L] Testes de precificação de imagens retidas e offloaded. |
| `packages/llm/llm-deepseek/tests/route-credential.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [39L] Testes de falha MISSING\_CREDENTIAL sem I/O de rede. |
| `packages/llm/llm-deepseek/tests/runtime.e2e.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [472L] Testes E2E reais de thinking, ferramentas e cache prefix. |
| `packages/llm/llm-deepseek/tests/runtime.spec.ts` | teste | `packages/ai/src/providers/deepseek.ts` | [2452L] Testes de runtime, watchdog SSE (L1684-1752), catálogo e cotas de offload (L1755-2266). |
| `packages/llm/llm-deepseek/tests/serialize.spec.ts` | teste | `packages/ai/src/api/anthropic-messages.ts` | [558L] Testes de serialize (L20-460), modelInfo (L462-490) e prepareImages/inlineImages (L492-558). |
| `packages/llm/llm-deepseek/tests/stream.spec.ts` | teste | `packages/ai/src/api/anthropic-messages.ts` | [147L] Testes de translate (L8-104), parseSse e providerError (L105-147). |
| `packages/llm/llm-deepseek/tests/upload-index.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [219L] Testes de DeepSeekUploadIndex e escopo de cache de upload (L19-218). |
| `packages/llm/llm-pi-ai/scripts/gen-provider-data.ts` | codigo | `packages/ai/catalog/generate.ts` | [160L] resolverEnv (L42-85) e syncProviderData (L127-155) sondam env vars e geram provider-data.generated.ts. |
| `packages/llm/llm-pi-ai/src/adapter.ts` | codigo | `packages/coding-agent/src/core/model-runtime.ts` | [513L] PiAiAdapter (L284-513) adapta snapshots imutáveis, cabeçalhos seguros e watchdog para LlmAdapter. |
| `packages/llm/llm-pi-ai/src/auth.ts` | codigo | `packages/coding-agent/src/core/auth-storage.ts` | [231L] credentialStoreFrom (L141-186) e authContextFrom (L203-231) integram ctx.credentials e host fs ao adaptador-legado-ai. |
| `packages/llm/llm-pi-ai/src/catalog.ts` | codigo | `packages/coding-agent/src/core/provider-composer.ts` | [987L] Gates de drift (L48-499) e resolveRouteModels (L858-987) materializam modelos e compat do adaptador-legado-ai. |
| `packages/llm/llm-pi-ai/src/config.ts` | codigo | `packages/coding-agent/src/core/model-config.ts` | [575L] Config (L392-394), assertServiceable (L404-408) e resolveProfiles (L450-575) validam perfis de rota. |
| `packages/llm/llm-pi-ai/src/context.ts` | codigo | `packages/ai/src/api/transform-messages.ts` | [380L] toPiContext (L296-335) e toPiContextWithImages (L337-380) convertem histórico, imagens e cotas de offload. |
| `packages/llm/llm-pi-ai/src/discovery.ts` | codigo | `packages/ai/src/` | [419L] discoverModels (L324-420) e readBounded (L142-177) consultam endpoints /models com limite de 4 MiB. |
| `packages/llm/llm-pi-ai/src/image-policy.ts` | codigo | `packages/ai/src/providers/model-schema.ts` | [36L] resolveImageRequestBudget (L15-36) calcula limites de dimensão e bytes base64 por imagem da rota. |
| `packages/llm/llm-pi-ai/src/index.ts` | codigo | `packages/coding-agent/src/core/model-runtime.ts` | [361L] apply (L177-362) monta PiAiAdapter, validação internal/config, diretório, descoberta e hot-swap volatile-update. |
| `packages/llm/llm-pi-ai/src/login.ts` | codigo | `packages/coding-agent/src/cli/auth-login.ts` | [172L] registerPiAiFlows (L131-172) traduz eventos e prompts de login do adaptador-legado-ai para ctx.authorization. |
| `packages/llm/llm-pi-ai/src/models.ts` | codigo | `packages/ai/src/models.ts` | [92L] createModels (L32-36), createProvider (L43-53), getSupportedThinkingLevels (L60-68) e conversationUpdates (L75-92). |
| `packages/llm/llm-pi-ai/src/prefix-binding.ts` | codigo | `packages/ai/src/api/anthropic-messages.ts` | [110L] bindThinkingToPrefix (L82-110) valida cadeia SHA-256 do prefixo e omite thinking assinado obsoleto. |
| `packages/llm/llm-pi-ai/src/provider-data.generated.ts` | gerado | `packages/ai/src/` | [52L; gerado — excluído da análise] ponte multi-provider legada |
| `packages/llm/llm-pi-ai/src/provider-data.ts` | codigo | `packages/ai/src/env-api-keys.ts` | [19L] `providerDefaultsOf`(L12-19) extrai`defaultBaseURL`,`baseURLEnv`e`nativeAuth`de`PROVIDER_DATA`sem executar autenticação, usando`provider.baseUrl` fixo como fallback. |
| `packages/llm/llm-pi-ai/src/provider.ts` | codigo | `packages/coding-agent/src/core/provider-composer.ts` | [193L] `buildProvider`(L168-193) reutiliza provedor do catálogo via`reuseCatalogProvider`(L145-160) ou instancia uma das 4 APIs de`PROTOCOLS`(L48-53) com`routeAuth`(L132-136) e`harnessApiKeyAuth` (L78-86). |
| `packages/llm/llm-pi-ai/src/replay.ts` | codigo | `packages/ai/src/api/transform-messages.ts` | [278L] `toPiReplayState`(L82-116) e`toPiAssistant`(L262-278) serializam/validam envelope v2 (`PiAiReplayResponse`/`PiAiReplayBlock`, L17-38) e degradam estado inválido via`foreignAssistant`(`api: 'dsh-foreign'`, L159-191). |
| `packages/llm/llm-pi-ai/src/stream.ts` | codigo | `packages/agent/src/agent-loop.ts` | [254L] `toStreamChunks`(L153-254),`mapStopReason`(L88-136),`classifyPiAiError`(L49-76) e`mapUsage`(L24-32) traduzem eventos adaptador-legado-ai em`StreamChunk`, detectando overflow,`EMPTY_RESPONSE`, erros HTTP/transporte e`argumentsError`. |
| `packages/llm/llm-pi-ai/src/types.ts` | codigo | `packages/ai/src/models.ts` | [10L] Declara `PiAiRequestHeaderContext`(L6-10) expondo`provider`,`model`,`sessionId`,`purpose`e`baseURL` resolvido para contribuidores de cabeçalhos de transporte. |
| `packages/llm/llm-pi-ai/tests/adapter.e2e.ts` | teste | `packages/ai/src/` | [167L] Testes E2E DeepSeek validando texto, reasoning e tool-calls. |
| `packages/llm/llm-pi-ai/tests/adapter.spec.ts` | teste | `packages/ai/src/` | [1305L] Testa roteamento, headers, esforços de reasoning, erros e imagens. |
| `packages/llm/llm-pi-ai/tests/assemble.ts` | teste | `packages/ai/src/` | [31L] Helper de teste guiando ctx.llm.stream via BlockAssembler. |
| `packages/llm/llm-pi-ai/tests/auth-double.ts` | teste | `packages/ai/src/` | [39L] Dublê em memória memoryAuth de CredentialStore e AuthContext. |
| `packages/llm/llm-pi-ai/tests/auth.spec.ts` | teste | `packages/ai/src/` | [260L] Testa credentialStoreFrom e authContextFrom sobre LocalCredentialProvider e env. |
| `packages/llm/llm-pi-ai/tests/catalog-provider-ids.spec.ts` | teste | `packages/ai/src/` | [32L] Testa filtragem de catalogProviderIds excluindo provedores apenas classificadores. |
| `packages/llm/llm-pi-ai/tests/catalog.spec.ts` | teste | `packages/ai/src/` | [1320L] Testa provedores declarados, modelOverrides, compat, reasoningEfforts e diretório. |
| `packages/llm/llm-pi-ai/tests/compat-upgrade.spec.ts` | teste | `packages/ai/src/` | [71L] Testa flags compat thinkingTokenBudgetField, vllmPriority e chatTemplateArgs. |
| `packages/llm/llm-pi-ai/tests/completed-tool-arguments.spec.ts` | teste | `packages/ai/src/` | [200L] Testa rejeição MALFORMED\_RESPONSE de argumentos inválidos e truncamento. |
| `packages/llm/llm-pi-ai/tests/config.spec.ts` | teste | `packages/ai/src/` | [157L] Testa validação de schema para reasoning, modalidades e imagem. |
| `packages/llm/llm-pi-ai/tests/context.spec.ts` | teste | `packages/ai/src/` | [768L] Testa conversão toPiContext para sistema, developer, imagens e replay. |
| `packages/llm/llm-pi-ai/tests/conversation-updates.spec.ts` | teste | `packages/ai/src/` | [323L] Testa conversationUpdates e atualização mid-conversation de system e tools. |
| `packages/llm/llm-pi-ai/tests/convert.spec.ts` | teste | `packages/ai/src/` | [1038L] Testa toPiContext, toStreamChunks, mapStopReason, mapUsage e replay. |
| `packages/llm/llm-pi-ai/tests/discovery.spec.ts` | teste | `packages/ai/src/` | [597L] Testa discoverModels para catálogo e endpoints OpenAI, Anthropic, Gemini. |
| `packages/llm/llm-pi-ai/tests/dynamic-config.spec.ts` | teste | `packages/ai/src/` | [318L] Testa recarga dinâmica de perfis, rotação e isolamento. |
| `packages/llm/llm-pi-ai/tests/egress.spec.ts` | teste | `packages/ai/src/` | [68L] Testa roteamento de streaming e discovery via proxy HTTP. |
| `packages/llm/llm-pi-ai/tests/fixtures/image-limits.ts` | teste | `packages/ai/src/` | [41L] Fixture Cordis medindo redimensionamento de imagens no catálogo. |
| `packages/llm/llm-pi-ai/tests/gemini-protocol.spec.ts` | teste | `packages/ai/src/` | [83L] Testa streaming e replay thoughtSignature em rota google-generative-ai. |
| `packages/llm/llm-pi-ai/tests/image-policy.spec.ts` | teste | `packages/ai/src/` | [60L] Testa resolveImageRequestBudget para cotas de bytes base64 e dimensões. |
| `packages/llm/llm-pi-ai/tests/loader-composition.spec.ts` | teste | `packages/ai/src/` | [314L] Testa composição Loader, headers de requisição e replay legado. |
| `packages/llm/llm-pi-ai/tests/login.spec.ts` | teste | `packages/ai/src/` | [204L] Testa registerPiAiFlows adaptando eventos OAuth/API-key para AuthorizationService. |
| `packages/llm/llm-pi-ai/tests/mock-server.ts` | teste | `packages/ai/src/` | [135L] Servidor HTTP/SSE local roteando respostas scriptadas e zstd. |
| `packages/llm/llm-pi-ai/tests/native-auth.spec.ts` | teste | `packages/ai/src/env-api-keys.ts` | [117L] Testes de PROVIDER\_DATA, providerDefaultsOf e fallback de chaves env |
| `packages/llm/llm-pi-ai/tests/prefix-binding.spec.ts` | teste | `packages/ai/src/api/anthropic-messages.ts` | [225L] Testes de prefixDigest em thinking reenviado da Anthropic |
| `packages/llm/llm-pi-ai/tests/protocol-roundtrip.spec.ts` | teste | `packages/ai/src/api/transform-messages.ts` | [201L] Testes de roundtrip entre protocolos preservando replayState nativo |
| `packages/llm/llm-pi-ai/tests/provider-apis.e2e.ts` | teste | `packages/ai/src/` | [265L] Testes E2E reais de texto, tool call e imagem |
| `packages/llm/llm-pi-ai/tests/request-headers.spec.ts` | teste | `packages/ai/src/utils/headers.ts` | [130L] Testes de composicao, isolamento e erro seguro de headers |
| `packages/llm/llm-pi-ai/tests/sdk-options.spec.ts` | teste | `packages/ai/src/api/openai-completions.ts` | [75L] Testes de maxRetries: 0 e despacho de rota declarada |
| `packages/llm/llm-pi-ai/tests/tool-argument-streaming.spec.ts` | teste | `packages/ai/src/utils/streaming-json.ts` | [132L] Testes de parse unico no fim do tool call |
| `packages/llm/llm-retry/src/brand.ts` | codigo | `packages/ai/src/utils/retry.ts` | [13L] Define o tipo nominal RetryId e sua fabrica L11-L13 para cadeias de retry. |
| `packages/llm/llm-retry/src/index.ts` | codigo | `packages/ai/src/utils/retry.ts` | [258L] Plugin Cordis apply L121-L258 que roteia retries normais ou infinitos com projecao llmRetry e backoff cancelavel. |
| `packages/llm/llm-retry/src/types.ts` | codigo | `packages/ai/src/utils/retry.ts` | [48L] Estende SessionEventMap L6-L13 com os eventos duraveis llm/retry L16-L40 e llm/retry-started L43-L48. |
| `packages/llm/llm-retry/tests/initialization.spec.ts` | teste | `packages/ai/src/utils/retry.ts` | [83L] Testes de sobreposicao entre registro de projecao e recuperacao |
| `packages/llm/llm-retry/tests/loader-composition.spec.ts` | teste | `packages/ai/src/utils/retry.ts` | [126L] Teste de composicao real via Cordis Loader YAML |
| `packages/llm/llm-retry/tests/persistence.spec.ts` | teste | `packages/ai/src/utils/retry.ts` | [69L] Teste de persistencia JSONL sem perda do evento llm/retry |
| `packages/llm/llm-retry/tests/retry.spec.ts` | teste | `packages/ai/src/utils/retry.ts` | [1075L] Suite de politica normal/always, jitter, Retry-After, cancelamento e descarte |
| `packages/llm/llm-retry/tests/transport-recovery.spec.ts` | teste | `packages/ai/src/utils/provider-retry.ts` | [323L] Testes de recuperacao HTTP/SSE com ECONNREFUSED, EOF, stall e TIMEOUT |
| `packages/llm/llm-retry/tsdown.config.ts` | codigo | `packages/ai/src/utils/retry.ts` | [15L] Configuracao de build ESM Node via tsdown |
| `packages/llm/llm/src/adapter-failure.ts` | codigo | `packages/ai/src/utils/error-body.ts` | [109L] Normaliza erros de adaptadores via normalizeLlmFailure (L17-95) lendo descritores próprios sem acionar getters hostis de SDKs. |
| `packages/llm/llm/src/assembler.ts` | codigo | `packages/agent/src/proxy.ts` | [208L] Implementa BlockAssembler (L38-208) montando StreamChunk em ContentBlock, removendo tool-calls em max-tokens em sincronia com replayState. |
| `packages/llm/llm/src/assistant-stream.ts` | codigo | `packages/ai/src/utils/event-stream.ts` | [533L] Compacta deltas em runs (AssistantStreamAccumulator L99-194) e lê tokens/visibilidade sem materializar chunks (L333-413) com validação estrita. |
| `packages/llm/llm/src/attribution.ts` | codigo | `packages/ai/src/utils/identity.ts` | [90L] Centraliza APP\_IDENTITY (L60-65), userAgent (L74-77) e attributionHeaders (L86-89) validando DSH\_USER\_AGENT\_SUFFIX conforme RFC 9110. |
| `packages/llm/llm/src/brand.ts` | codigo | `packages/ai/src/types.ts` | [76L] Exporta tipos e construtores nominais Branded para MessageId (L16-25), ToolCallId (L31-40), ProviderRequestId, LlmAttemptId e ReasoningEffortId. |
| `packages/llm/llm/src/call-config.ts` | codigo | `packages/ai/src/types.ts` | [95L] Define LlmCallConfig (L31-34), igualdade para preservação de cache em callConfigEquals (L67-77) e marcação por WeakSet em markAgentLoopRequest (L84-95). |
| `packages/llm/llm/src/content.ts` | codigo | `packages/ai/src/utils/transcript.ts` | [437L] Projeta handles de imagens/arquivos (offloadedImageText L111-120, fileHandleText L154-161) e declarações incrementais em projectToolUpdates (L366-437). |
| `packages/llm/llm/src/error.ts` | codigo | `packages/ai/src/utils/overflow.ts` | [233L] Define LLM\_FAILURE\_CODES (L17-71) incluindo EMPTY\_RESPONSE e IMAGE\_OFFLOAD\_REQUIRED, classificadores de overflow/quota e errorChain (L175-215). |
| `packages/llm/llm/src/index.ts` | codigo | `packages/ai/src/models.ts` | [1204L] Runtime LLM LlmRuntime (L337-1167), classe base LlmAdapter (L191-286) e LlmError (L103-149) com rotas por fiber, prepareCall vinculado à geração, waterfall llm/stream, projeções e filtragem de replayState entre adapters. |
| `packages/llm/llm/src/message.ts` | codigo | `packages/ai/src/types.ts` | [350L] Tipos de mensagem imutáveis por role (MessageRoleMap L213-219), MessageSourceMap/ContextFormed (L81-141), construtores com deepFreeze(structuredClone) (L238-333) e extractTextContent (L345-349). |
| `packages/llm/llm/src/request-images.ts` | codigo | `packages/ai/src/` | [112L] Coleta referências únicas de imagem (uniqueRequestImageRefs L26-32), calcula remoção determinística por quanta de contagem/bytes (requiredImageOffload L77-88) e emite IMAGE\_OFFLOAD\_REQUIRED (requestImageBudgetFailure L98-112). |
| `packages/llm/llm/src/retry-policy.ts` | codigo | `packages/ai/src/utils/retry.ts` | [201L] Schema Schemastery RetryPolicySchema (L106-109) e resolvedor resolveRetryPolicy (L155-201) para modos normal/always, backoff exponencial e códigos padrão incluindo EMPTY\_RESPONSE. |
| `packages/llm/llm/src/types.ts` | codigo | `packages/ai/src/types.ts` | [608L] Vocabulário canônico neutro de provedor (StreamChunk L497-509, ContentBlockMap L145-158, TokenUsage L183-197, GenerateOptions L565-606), metadados LlmResolvedModelInfo (L455-466) e ReplayEnvelope (L475-487). |
| `packages/llm/llm/tests/adapter-failure.spec.ts` | teste | `packages/ai/src/` | [68L] Testes unitários de normalizeLlmFailure contra coerções hostis e getters. |
| `packages/llm/llm/tests/assembler.spec.ts` | teste | `packages/ai/src/` | [265L] Testes de BlockAssembler, poda de replayState e blocos interrompidos. |
| `packages/llm/llm/tests/assistant-stream.spec.ts` | teste | `packages/ai/src/` | [488L] Testes de AssistantStreamAccumulator, compactação/expansão e leitores de stream. |
| `packages/llm/llm/tests/attribution.spec.ts` | teste | `packages/ai/src/` | [78L] Testes de APP\_IDENTITY, userAgent, DSH\_USER\_AGENT\_SUFFIX e attributionHeaders. |
| `packages/llm/llm/tests/call-config.spec.ts` | teste | `packages/ai/src/` | [103L] Testes de callConfigEquals, deepFreeze e markAgentLoopRequest. |
| `packages/llm/llm/tests/content.spec.ts` | teste | `packages/ai/src/` | [657L] Testes de requiredImageOffload, projeções de imagem/arquivo e projectToolUpdates. |
| `packages/llm/llm/tests/message.spec.ts` | teste | `packages/ai/src/` | [184L] Testes de construtores imutáveis de mensagens, boundContextSummary e extractTextContent. |
| `packages/llm/llm/tests/properties.spec.ts` | teste | `packages/ai/src/` | [106L] Testes baseados em propriedades (fast-check) de BlockAssembler. |
| `packages/llm/llm/tests/retry-policy.spec.ts` | teste | `packages/ai/src/` | [139L] Testes de validação de resolveRetryPolicy e RetryPolicySchema. |
| `packages/llm/llm/tests/service.spec.ts` | teste | `packages/ai/src/` | [1732L] Suíte principal de LlmRuntime: roteamento, prepareCall, projeções e erros. |
| `packages/llm/llm/tests/topology.spec.ts` | teste | `packages/ai/src/` | [341L] Testes de eventos de topologia, diretório configurável e discoverModels. |
| `packages/llm/plugin-package-inventory-deepseek/src/index.ts` | codigo | `sem equivalente` | [214L] Plugin apply L199-L214 que usa PackageIdentityResolver L100-L134 para enviar dsh\_plugin\_packages em requests DeepSeek. |
| `packages/llm/plugin-package-inventory-deepseek/src/types.ts` | codigo | `sem equivalente` | [19L] Declara DeepSeekPluginPackageInventoryExtension L10-L13 no mapa de extensoes DeepSeek L15-L19. |
| `packages/llm/plugin-package-inventory-deepseek/tests/inventory.spec.ts` | teste | `sem equivalente` | [336L] Testes de resolucao, deduplicacao e fallback do inventario de plugins |
| `packages/llm/plugin-package-inventory-deepseek/tests/private-package-composition.spec.ts` | teste | `sem equivalente` | [90L] Teste de composicao Loader com plugins privados sem versao |
| `packages/llm/token-meter/src/breakdown-projection.ts` | codigo | `packages/coding-agent/src/core/compaction/compaction.ts` | [184L] Projecao contextBreakdownProjectionDefinition L144-L184 que separa tokens de system, tools e messages em O(systems). |
| `packages/llm/token-meter/src/client.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [9L] Reexporta tipos de projecao e deriveTurnTokenUsage L8 para uso seguro no cliente browser. |
| `packages/llm/token-meter/src/estimate.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [104L] Heuristica fixa 4 chars/token em estimateContent L42-L63, estimateSystemMessage L73-L82, estimateMessage L90-L93 e estimateToolsTokens L101-L104. |
| `packages/llm/token-meter/src/index.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [296L] Servico Cordis TokenMeter L87-L294 que registra quatro projecoes e calcula pressao e deltas em measure L151-L196. |
| `packages/llm/token-meter/src/measurement-projection.ts` | codigo | `packages/coding-agent/src/core/compaction/compaction.ts` | [100L] Projecao measurementProjectionDefinition L85-L100 e advanceMeasurement L45-L83 que validam steps e ancora de usage O(1). |
| `packages/llm/token-meter/src/projection.ts` | codigo | `packages/coding-agent/src/extensions/context-usage/index.ts` | [79L] Contratos client-safe TokenUsageProjection L15-L20, ContextPressureProjection L32-L50 e ContextBreakdownProjection L61-L68. |
| `packages/llm/token-meter/src/route-pricing.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [76L] Aplica precificacao visual de rota e texto de arquivos sobre nos de superficie em priceSurface L32-L76. |
| `packages/llm/token-meter/src/surface-fold.ts` | codigo | `packages/coding-agent/src/core/compaction/compaction.ts` | [142L] Par transacional planSurfaceTokens L107-L128 e commitSurfaceTokens L136-L142 para fold posicional de nos e anexos. |
| `packages/llm/token-meter/src/surface-projection.ts` | codigo | `packages/coding-agent/src/core/compaction/compaction.ts` | [96L] Fold O(1) foldSurfaceProjection L64-L96 via protocolo de ShadowPriceClaim para compactacao e poda. |
| `packages/llm/token-meter/src/turn-usage.ts` | codigo | `packages/coding-agent/src/core/usage-totals.ts` | [274L] Maquina de estados estrita deriveTurnTokenUsage L178-L274 e normalizeUsage L81-L124 para contabilizacao exata de Turn. |
| `packages/llm/token-meter/src/types.ts` | codigo | `packages/ai/src/utils/estimate.ts` | [54L] Tipos publicos TokenMeterConfig L13, TokenMeasurementBaseline L16-L19, TokenMeasurement L22-L35 e TokenSurfaceNode L38-L54. |
| `packages/llm/token-meter/src/usage-projection.ts` | codigo | `packages/coding-agent/src/core/usage-totals.ts` | [213L] Projecoes tokenUsageProjectionDefinition L111-L144 para faturamento acumulado e contextPressureProjectionDefinition L167-L213 para ocupacao. |
| `packages/llm/token-meter/tests/context-breakdown-projection.spec.ts` | teste | `packages/coding-agent/src/core/compaction/compaction.ts` | [577L] Testes de composicao contextBreakdown e ramos do estimador compartilhado |
| `packages/llm/token-meter/tests/measurement-projection.spec.ts` | teste | `packages/coding-agent/src/core/compaction/compaction.ts` | [216L] Testes de checkpoint, isolamento de erros e rebuild de measurementProjection |
| `packages/llm/token-meter/tests/route-pricing.spec.ts` | teste | `packages/ai/src/utils/estimate.ts` | [301L] Testes de precificacao por rota, arquivos e image/offload |
| `packages/llm/token-meter/tests/token-meter.spec.ts` | teste | `packages/ai/src/utils/estimate.ts` | [651L] Suite principal do TokenMeter, ancoras, replay e imutabilidade |
| `packages/llm/token-meter/tests/token-usage-projection.spec.ts` | teste | `packages/coding-agent/src/core/usage-totals.ts` | [552L] Testes de acumulacao tokenUsage e projecao contextPressure com shadow price |
| `packages/llm/token-meter/tests/turn-usage.spec.ts` | teste | `packages/coding-agent/src/core/usage-totals.ts` | [418L] Testes exaustivos da maquina de estados deriveTurnTokenUsage e overflow seguro |
