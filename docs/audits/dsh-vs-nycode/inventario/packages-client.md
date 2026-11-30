# Inventário `dsh`: `packages-client`

Total: **2510** arquivos (462210 linhas; `codigo`: 1645, `teste`: 865, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/client/config/src/client/index.ts` | codigo | `apps/p2/` | [5L] Face browser no-op (apply L5) reexportando tipos de configuração sincronizada. |
| `packages/client/config/src/index.ts` | codigo | `apps/p2/` | [5L] Face Host no-op (apply L5) reexportando tipos de configuração sincronizada. |
| `packages/client/config/src/types.ts` | codigo | `apps/p2/src/runtime/tui-preferences.ts` | [49L] Define tipos SyncedConfigRef (L19), SyncedConfig (L27-30) e SyncedConfigService (L33-42) para campos Volatile sincronizados. |
| `packages/client/config/tests/apply.client.spec.ts` | teste | `apps/p2/` | [9L] Verifica que ambas as faces de apply executam sem efeitos. |
| `packages/client/config/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown gerando bundle cliente de client/config. |
| `packages/client/connection/src/api-path.ts` | codigo | `apps/p2/` | [7L] Constante compartilhada API\_PATH = '/api' (L7) para rotas. |
| `packages/client/connection/src/api-request-trust.ts` | codigo | `packages/chord/src/node/http/admission.ts` | [176L] Defesa contra DNS rebinding e cross-site via assertTrustedAuthority (L53-57) e isTrustedApiRequest (L121-151) checando Host, sec-fetch-site e Origin. |
| `packages/client/connection/src/authentication.ts` | codigo | `packages/chord/src/node/http/authenticate.ts` | [73L] Serviço Cordis ConnectionAuthentication (L7-57) mantendo registro ordenado de AuthenticationProvider e retornando PeerScope ou rejeição 401/503. |
| `packages/client/connection/src/client/api.ts` | codigo | `apps/p2/` | [25L] Reexporta tipos de protocolo Connection e unwrap resultOf (L23-25) seguros para browser. |
| `packages/client/connection/src/client/connection.ts` | codigo | `packages/chord/src/surfaces/connection.ts` | [323L] Controlador ConnectionController (L77-285) gerenciando ciclo de gerações, backoff exponencial com jitter, suspensão offline e timeout de handshake (waitForReady L288-323). |
| `packages/client/connection/src/client/index.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [354L] Instala serviço cliente ctx.connection (installConnection L230-339, apply L346-354) com ganchos \_\_DSH\_TRANSPORT\_\_, rede do navegador e snapshots reativos. |
| `packages/client/connection/src/client/random-uuid.ts` | codigo | `apps/p2/` | [14L] Gera UUID v4 (randomUuid L7-14) via crypto.getRandomValues para origens HTTP sem contexto seguro. |
| `packages/client/connection/src/client/rpc.ts` | codigo | `packages/chord/src/link/values.ts` | [180L] Chamador RPC browser createWebConnectionRpc (L31-78) com validação de rpcId, openStream e reidratação multipart binária (parseBinaryResponse L80-136). |
| `packages/client/connection/src/client/socket.ts` | codigo | `packages/chord/src/link/websocket.ts` | [66L] Resolve URL ws(s) relativa a streamBaseUrl ou document.baseURI via openConnectionWebSocket (L56-66). |
| `packages/client/connection/src/connect-protocol.ts` | codigo | `apps/p2/` | [7L] Define ConnectionInteractions e CONNECT\_PATH = '/connect' (L4-7) para troca de token. |
| `packages/client/connection/src/http-bridge.ts` | codigo | `packages/chord/src/node/http/node.ts` | [127L] Ponte node:http para WHATWG Request/Response (bridge L37-127) com limite de buffer 300 MiB (L15), modo streaming, abort em res.close e backpressure drain. |
| `packages/client/connection/src/index.ts` | codigo | `packages/chord/src/node/http/http.ts` | [140L] Plugin Host client-connection (apply L108-140) validando recovery/trustedHosts/limite de imagem e registrando rota /api com waterfall connection/request. |
| `packages/client/connection/src/loopback-hostname.ts` | codigo | `packages/chord/src/node/http/admission.ts` | [18L] Predicado isLoopbackHostname (L12-18) reconhecendo localhost, \[::1\] e 127.0.0.0/8. |
| `packages/client/connection/src/peer.ts` | codigo | `apps/p2/src/runtime/principals.ts` | [53L] Classe Peer (L26-53) encapsulando escopo Cordis, principal, interactions e AbortSignal por conexão admitida. |
| `packages/client/connection/src/recovery-config.ts` | codigo | `apps/p2/src/web/reconnect.ts` | [44L] Schema Schemastery ConnectionRecoveryConfigSchema (L25-31) e validador resolveConnectionConfig (L38-44) para backoff e timeouts. |
| `packages/client/connection/src/rpc-host.ts` | codigo | `packages/chord/src/node/http/http.ts` | [345L] Serviço HostConnectionService (L58-235) gerindo admissão, peers, interceptors /api, rotas Fetch de owner e envelope Zod com anexos FormData (fullResponse L309-326). |
| `packages/client/connection/src/rpc-schema.ts` | codigo | `packages/chord/src/link/message.ts` | [53L] Schemas Zod (L7-54) para validação em runtime de envelopes client-request e server-response. |
| `packages/client/connection/src/rpc.ts` | codigo | `packages/chord/src/node/http/http.ts` | [289L] Contratos TypeScript de RPC unário, PeerAdmission, Fetch routes e interfaces Host/Client Connection (L6-289). |
| `packages/client/connection/src/types.ts` | codigo | `apps/p2/` | [18L] Define interface ConnectionConfig compartilhada entre Host e cliente (L6-18). |
| `packages/client/connection/tests/api-helpers.client.spec.ts` | teste | `apps/p2/` | [22L] Testa helpers transportError e resultOf para envelopes RPC. |
| `packages/client/connection/tests/api-request-trust.host.spec.ts` | teste | `apps/p2/` | [161L] Testa cerca DNS-rebinding, Origin, sec-fetch-site e assertTrustedAuthority. |
| `packages/client/connection/tests/authentication.host.spec.ts` | teste | `apps/p2/` | [176L] Testa cadeia de provedores de autenticação, cancelamento e descarte. |
| `packages/client/connection/tests/binary-rpc.host.spec.ts` | teste | `apps/p2/` | [292L] Testa roundtrip binário FormData, gzip e proteção contra \_\_proto\_\_. |
| `packages/client/connection/tests/browser-credentials.ts` | teste | `apps/p2/` | [36L] Dublê em memória RecordCredentials para testes de autenticação. |
| `packages/client/connection/tests/client-apply.client.spec.ts` | teste | `apps/p2/` | [626L] Testa montagem de ctx.connection no cliente, rede e transporte. |
| `packages/client/connection/tests/connection.client.spec.ts` | teste | `apps/p2/` | [800L] Testes de retry/idempotência e sem sinks do ConnectionController (L750-800) |
| `packages/client/connection/tests/fake-generation.client.ts` | teste | `apps/p2/` | [80L] Stub programável FakeGenerationSource para testes de ciclo de geração |
| `packages/client/connection/tests/fetch-routes.host.spec.ts` | teste | `apps/p2/` | [165L] Testes de rotas Fetch exatas, recusa 403 e ciclo de PeerScope |
| `packages/client/connection/tests/generation.client.spec.ts` | teste | `apps/p2/` | [66L] Teste de snapshot de fatos do Host na conexão geracional |
| `packages/client/connection/tests/http-bridge.host.spec.ts` | teste | `apps/p2/` | [218L] Testes do bridge HTTP: 413 imediato, backpressure e streaming 2.19 GiB |
| `packages/client/connection/tests/loopback-hostname.client.spec.ts` | teste | `apps/p2/` | [18L] Testes de isLoopbackHostname para localhost, ::1 e bloco 127/8 |
| `packages/client/connection/tests/node-half.host.spec.ts` | teste | `apps/p2/` | [1072L] Testes do host HTTP/RPC, cookie auth, /connect e upgrade WS |
| `packages/client/connection/tests/recovery-config.client.spec.ts` | teste | `apps/p2/` | [32L] Testes de resolveConnectionConfig contra NaN, Infinity e overflow de timer |
| `packages/client/connection/tests/rpc-schema.host.spec.ts` | teste | `apps/p2/` | [58L] Testes dos schemas Zod clientRequest/serverResponse e transportError |
| `packages/client/connection/tests/socket.client.spec.ts` | teste | `apps/p2/` | [55L] Testes de openConnectionWebSocket com streamBaseUrl e document.baseURI |
| `packages/client/connection/tests/synced-config.client.ts` | teste | `apps/p2/` | [13L] Helper syncedConnectionConfig stubando config sincronizada de recuperação |
| `packages/client/connection/tests/web-authorization.host.spec.ts` | teste | `apps/p2/` | [76L] Testes de autorização WebServer: rotas anônimas, Peers e 503 pós-dispose |
| `packages/client/connection/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle dualClient para connection |
| `packages/client/file-upload/src/client/contract.ts` | codigo | `apps/p2/plugins/files/contract.ts` | [54L] Interface FileUploadService (L16-54) e tipos FileUploadBody/Progress para upload browser. |
| `packages/client/file-upload/src/client/index.ts` | codigo | `apps/p2/` | [26L] Plugin Cordis client (apply L24-26) que provê ctx.fileUpload usando FileUploadRuntime. |
| `packages/client/file-upload/src/client/runtime.ts` | codigo | `apps/p2/` | [406L] Transporte fileUploadWorker via Blob Worker/XHR/fetch (L80-153) e FileUploadRuntime (L164-256). |
| `packages/client/file-upload/src/http-route.ts` | codigo | `apps/p2/plugins/files/server.ts` | [86L] Handler Fetch handleFileUploadHttp (L23-72) que valida POST octet-stream e streama para FileUploads. |
| `packages/client/file-upload/src/index.ts` | codigo | `apps/p2/plugins/files/worker.ts` | [342L] Serviço FileUploads (L59-308) com rotas streaming/RPC, readAtMost, recibos em WeakMap e rollback PromptFileBindingGuard. |
| `packages/client/file-upload/src/protocol.ts` | codigo | `apps/p2/plugins/files/server.ts` | [8L] Define FILE\_UPLOAD\_PATH (/api/session/uploadFileBinary, L2) e rota relativa FILE\_UPLOAD\_ROUTE (L8). |
| `packages/client/file-upload/src/types.ts` | codigo | `apps/p2/plugins/files/contract.ts` | [53L] Tipos de recibo e transporte EncodedFileUploadRequest, FileUploadValue, ImageUploadValue e StagedAttachment (L7-53). |
| `packages/client/file-upload/tests/file-upload-http.host.spec.ts` | teste | `apps/p2/` | [149L] Testes da rota HTTP de upload binário e erros RemoteError |
| `packages/client/file-upload/tests/file-upload.client.spec.ts` | teste | `apps/p2/` | [544L] Testes de fileUploadWorker, Blob Worker, progresso XHR e uploadImage |
| `packages/client/file-upload/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para file-upload |
| `packages/client/hmr/src/client/index.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [114L] Cliente HMR (apply L88-114) que monta pluginEvents, reconecta em reloads e despacha frames para ctx.modules.entries. |
| `packages/client/hmr/src/index.ts` | codigo | `packages/chord/src/node/plugins/watcher.ts` | [150L] Host HMR (apply L59-150) que faz polling statSync dos bundles do grafo e monta PluginEvents. |
| `packages/client/hmr/src/plugin-events.ts` | codigo | `packages/chord/src/node/surfaces/current.ts` | [101L] Serviço PluginEvents (L44-99) com stream Remote follow() por Follower/Deque filtrado por principal. |
| `packages/client/hmr/src/types.ts` | codigo | `packages/chord/src/surfaces/scripts.ts` | [22L] Tipos de protocolo PluginsEventBaseline, PluginsEventIncrement e PluginsEventFrame (L8-22). |
| `packages/client/hmr/tests/generated-remote-stub.ts` | teste | `apps/p2/` | [26L] Stub de descriptor Remote gerado para pluginEvents/follow em testes |
| `packages/client/hmr/tests/node-half.host.spec.ts` | teste | `apps/p2/` | [234L] Testes do watcher statSync por mtime/ctime/size e corrida de rename ENOENT |
| `packages/client/hmr/tests/plugin-events.host.spec.ts` | teste | `apps/p2/` | [101L] Testes do stream PluginEvents para owner vs peer não-owner e dispose |
| `packages/client/hmr/tests/transport.client.spec.ts` | teste | `apps/p2/` | [140L] Testes do cliente HMR: reconnectWhileReloading e envio para entries.sync/reload |
| `packages/client/hmr/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle hostPhase para hmr |
| `packages/client/locale/src/client/LanguageRow.module.css` | codigo | `apps/p2/` | [61L] Estilos CSS Module para LanguageRow (layout Setting-Cell, seletor e chevron, L4-61). |
| `packages/client/locale/src/client/LanguageRow.tsx` | codigo | `apps/p2/` | [67L] Componente React LanguageRow (L30-67) que exibe menu de idiomas e aciona setLocale no slot settings.general.item. |
| `packages/client/locale/src/client/bootstrap.ts` | codigo | `apps/p2/` | [31L] Contratos LocaleBootstrap/LocaleBridge e validador parseLocaleBootstrap (L24-31) da ponte preload nativa. |
| `packages/client/locale/src/client/index.ts` | codigo | `packages/chord/src/surfaces/active-language.ts` | [630L] Serviço LocaleRuntime (L167-518) e plugin apply (L568-630) gerenciando dicionários, cadeias de fallback, &lt;html lang&gt; e settings UI. |
| `packages/client/locale/src/client/settings-store.ts` | codigo | `apps/p2/` | [47L] Store reativo createLanguageRowStore (L35-47) espelhando LocaleSnapshot com guarda de revisão. |
| `packages/client/locale/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações de módulo ambiente para imports \*.module.css e \*.css (L1-6). |
| `packages/client/locale/src/index.ts` | codigo | `packages/chord/src/surfaces/locale-choice.ts` | [32L] Plugin Host de locale (Config L23-25, apply L30-32) projetando preference volátil via settings sem página auto-gerada. |
| `packages/client/locale/src/locale-settings.ts` | codigo | `packages/chord/src/surfaces/locale-choice.ts` | [35L] Constantes BCP 47 (LOCALE\_ID\_PATTERN L12) e schema LocaleSettingsSchema compartilhados entre Host e browser (L30-35). |
| `packages/client/locale/src/locales/de.ts` | codigo | `apps/p2/` | [47L] Dicionário alemão do namespace common verificado contra chaves de en (L5-47). |
| `packages/client/locale/src/locales/en.ts` | codigo | `apps/p2/` | [46L] Dicionário inglês base do namespace common verificado contra chaves de zh (L4-46). |
| `packages/client/locale/src/locales/es.ts` | codigo | `apps/p2/` | [47L] Dicionário espanhol do namespace common verificado contra chaves de en (L5-47). |
| `packages/client/locale/src/locales/fr.ts` | codigo | `apps/p2/` | [47L] Dicionário francês do namespace common verificado contra chaves de en (L5-47). |
| `packages/client/locale/src/locales/index.ts` | codigo | `apps/p2/` | [13L] Barrel reexportando os 8 dicionários common e CommonKey (L5-13). |
| `packages/client/locale/src/locales/ja.ts` | codigo | `apps/p2/` | [47L] Dicionário japonês do namespace common verificado contra chaves de en (L5-47). |
| `packages/client/locale/src/locales/pt.ts` | codigo | `apps/p2/` | [47L] Dicionário português do namespace common verificado contra chaves de en (L5-47). |
| `packages/client/locale/src/locales/ru.ts` | codigo | `apps/p2/` | [47L] Dicionário russo do namespace common verificado contra chaves de en (L5-47). |
| `packages/client/locale/src/locales/settings.ts` | codigo | `apps/p2/` | [44L] Dicionários do namespace settings.locale em 8 idiomas definindo language.title (L4-44). |
| `packages/client/locale/src/locales/zh.ts` | codigo | `apps/p2/` | [47L] Dicionário chinês fonte-da-verdade do namespace common definindo CommonKey (L2-47). |
| `packages/client/locale/tests/apply.client.spec.ts` | teste | `apps/p2/` | [288L] Testes de integração do apply de locale, LanguageRow e recuperação HMR |
| `packages/client/locale/tests/bootstrap.client.spec.ts` | teste | `apps/p2/` | [75L] Testes da ponte preload \_\_DSH\_LOCALE\_\_ e prioridade de idiomas nativos |
| `packages/client/locale/tests/config.host.spec.ts` | teste | `apps/p2/` | [27L] Testes do plugin Host de locale e omissão de página Settings gerada |
| `packages/client/locale/tests/document-language.client.spec.ts` | teste | `apps/p2/` | [117L] Testes jsdom sincronizando &lt;html lang&gt; com LocaleRuntime e MutationObserver |
| `packages/client/locale/tests/language-row.client.spec.tsx` | teste | `apps/p2/` | [94L] Testes React Testing Library de LanguageRow, menu e pointerdown externo |
| `packages/client/locale/tests/locale.client.spec.ts` | teste | `apps/p2/` | [417L] Testes unitários de LocaleRuntime: fallback, interpolação, ciclos e detecção browser |
| `packages/client/locale/tests/localized-text.client.spec.ts` | teste | `apps/p2/` | [64L] Testes de resolveText sobre mapas LocalizedText e remoção de idiomas de fallback |
| `packages/client/locale/tests/settings-store.client.spec.ts` | teste | `apps/p2/` | [30L] Testes de createLanguageRowStore e guarda monotônica de revisão |
| `packages/client/locale/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para locale |
| `packages/client/modules/src/assets.ts` | codigo | `packages/chord/src/node/surfaces/served.ts` | [86L] Formato e helpers de assets de pacote (packageAssetMediaType L42-46, packageAssetRevision SHA-1 L55-57, packageAssetReference L81-86). |
| `packages/client/modules/src/client/entries.ts` | codigo | `packages/chord/src/surfaces/loaded.ts` | [323L] Controlador serial ClientEntries (L40-323) reconciliando entradas Cordis Loader, substituições HMR e config sincronizada. |
| `packages/client/modules/src/client/entry-lifecycle.ts` | codigo | `packages/chord/src/surfaces/loaded.ts` | [17L] Helper tearDownEntryFiber (L9-17) que remove runtime do registry Cordis, aguarda inertia e limpa entry.fiber. |
| `packages/client/modules/src/client/index.ts` | codigo | `packages/chord/src/web/page.ts` | [74L] Entrypoint ./client (createClientModuleSystem L41-54 e apply L63-74) publicando ctx.modules e ctx.config no browser. |
| `packages/client/modules/src/client/main-realm.ts` | codigo | `packages/chord/src/web/scripts.ts` | [46L] Ambiente MainScriptRealm (L21-46) e loadPageBundle (L5-18) carregando scripts via tag &lt;script&gt; ou hook customizado. |
| `packages/client/modules/src/client/manifest.ts` | codigo | `packages/chord/src/surfaces/scripts.ts` | [511L] Contrato e parser do grafo de boot (WebBootGraph L102-115, parseDshClient L183-203, parseBootManifest L239-336, readRelease L357-360). |
| `packages/client/modules/src/client/notify.ts` | codigo | `apps/p2/` | [17L] Helper notifySubscribers (L8-17) isolando exceções entre listeners do controlador de página. |
| `packages/client/modules/src/client/release-change.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [88L] Portão ReleaseChangeGate (L31-88) pausando atualizações do grafo quando a versão/commit do Host difere da página. |
| `packages/client/modules/src/client/synced-config.ts` | codigo | `apps/p2/` | [160L] Implementa SyncedConfigEntry (L117-L160), SyncedConfigActivation (L67-L114) e SyncedConfigReference (L18-L47) com Proxy congelado e difusão via sameJson (L49-L57) para configurações voláteis no browser. |
| `packages/client/modules/src/client/system.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [518L] Implementa ClientModuleSystem (L58-L518) com registro/materialização CJS preguiçosa (L162-L366), fallback de batch em arrive (L206-L248), chunks com geração em importChunk (L369-L391) e retenção HMR em drop/prune (L460-L517). |
| `packages/client/modules/src/config-projection.ts` | codigo | `apps/p2/` | [120L] Projeta campos volatile de topo via syncedValues (L105-L120) e hasSyncedFields (L93-L95), removendo campos role('secret') em stripSecrets (L43-L69) e validando JSON sem perdas. |
| `packages/client/modules/src/config-sync.ts` | codigo | `apps/p2/` | [172L] Implementa SyncedConfigPublisher (L16-L172) observando fibras e loader/volatile-update para anexar valores em apply (L73-L82) e servir defaults a não-owners em graphFor (L91-L103). |
| `packages/client/modules/src/index.ts` | codigo | `packages/chord/src/node/surfaces/web.ts` | [1321L] Implementa ClientModuleRegistry (L649-L1319) compondo o grafo \_\_DSH\_BOOT\_\_ via orderByModuleGraph (L554-L586), bootInjections (L605-L640), combos/source maps (L486-L530) e rotas /plugins em bundleResource (L1291-L1317). |
| `packages/client/modules/src/types.ts` | codigo | `packages/chord/src/surfaces/scripts.ts` | [5L] Reexporta os tipos do grafo WebBoot\* e Boot\* de ./client/manifest.ts (L2-L5). |
| `packages/client/modules/tests/assets.client.spec.ts` | teste | `apps/p2/` | [87L] Testes unitários de tipos de mídia, hash e referência de assets de pacote. |
| `packages/client/modules/tests/document-module.client.spec.ts` | teste | `apps/p2/` | [248L] Testes jsdom de registros materializados, prefetch estático, chunks e metadados opacos. |
| `packages/client/modules/tests/entries.client.spec.ts` | teste | `apps/p2/` | [937L] Testes jsdom de ciclo de vida de entradas, synced config e mudança de release. |
| `packages/client/modules/tests/loader.client.spec.ts` | teste | `apps/p2/` | [1058L] Testes jsdom do ClientModuleLoader cobrindo fallback de batch, chunks, HMR e erros. |
| `packages/client/modules/tests/main-realm.client.spec.ts` | teste | `apps/p2/` | [91L] Testes jsdom de MainScriptRealm cobrindo transporte de script, concorrência e descarte. |
| `packages/client/modules/tests/node-half.client.spec.ts` | teste | `apps/p2/` | [1462L] Testes da metade Node de ClientModuleRegistry cobrindo combos, source maps, chunks e refresh. |
| `packages/client/modules/tests/package-assets.client.spec.ts` | teste | `apps/p2/` | [317L] Testes HTTP e stream da rota /plugins/&lt;pkg&gt;/assets/\* com ETag, HEAD e 404. |
| `packages/client/modules/tests/synced-config.client.spec.ts` | teste | `apps/p2/` | [271L] Testes de projeção de synced config, remoção de segredos e publicação no Loader. |
| `packages/client/modules/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração tsdown do bundle client do pacote modules. |
| `packages/client/product-analytics/src/client/index.ts` | codigo | `apps/p2/` | [63L] Implementa DesktopAnalytics (L17-L57) e apply (L63) para enviar eventos de produto via RPC remoto somente no Desktop quando watchPolicy habilita coleta. |
| `packages/client/product-analytics/src/environment-query.ts` | codigo | `apps/p2/` | [48L] Implementa queryEnvironment (L27-L48) executando comandos de SO via execFile sem shell com limites de timeout, maxOutputBytes e AbortSignal aguardando close. |
| `packages/client/product-analytics/src/environment.ts` | codigo | `apps/p2/` | [174L] Implementa collectEnvironment (L56-L157) e EnvironmentAttributes (L8-L31) coletando SO, CPU e memória via Node, PowerShell/CIM ou sw\_vers/sysctl com validação Zod. |
| `packages/client/product-analytics/src/events.ts` | codigo | `apps/p2/` | [80L] Define ProductEventMap (L6-L57), enums de navegação/presets (L60-L72) e a união discriminada ProductEvent (L75-L77). |
| `packages/client/product-analytics/src/index.ts` | codigo | `apps/p2/` | [130L] Implementa ProductAnalytics (L33-L130) expondo enabled/watchPolicy/report via @Remote, escutando compaction/start e emitindo OTLP via productTelemetry com deviceId/userId. |
| `packages/client/product-analytics/tests/collection.client.spec.ts` | teste | `apps/p2/` | [121L] Testes da face client de DesktopAnalytics cobrindo gating Desktop e stream watchPolicy. |
| `packages/client/product-analytics/tests/collection.host.spec.ts` | teste | `apps/p2/` | [243L] Testes da face Host de ProductAnalytics com coletor HTTP OTLP e identidade. |
| `packages/client/product-analytics/tests/environment-composition.host.e2e.ts` | teste | `apps/p2/` | [42L] Teste E2E via Loader smoke verificando emissão real de atributos de ambiente. |
| `packages/client/product-analytics/tests/environment-query.host.spec.ts` | teste | `apps/p2/` | [70L] Testes de queryEnvironment cobrindo timeout, maxOutputBytes, abort e falhas de spawn. |
| `packages/client/product-analytics/tests/environment.host.spec.ts` | teste | `apps/p2/` | [194L] Testes unitários de collectEnvironment simulando saídas Windows, macOS e plataformas não suportadas. |
| `packages/client/product-analytics/tests/fixtures/environment.host.ts` | teste | `apps/p2/` | [70L] Fixture E2E executando perfil headless e coletando atributos reais para comparação. |
| `packages/client/product-analytics/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle client de product-analytics com hostPhase. |
| `packages/client/remote-connection/src/anonymous-assets.ts` | codigo | `packages/chord/src/node/app/pairing.ts` | [28L] Implementa registerAnonymousPairing (L12-L28) servindo o script público /pairing/client.js com auth anonymous, cache no-store e nosniff. |
| `packages/client/remote-connection/src/anonymous/element.ts` | codigo | `apps/p2/src/runtime/page.ts` | [55L] Implementa definePairingElement (L20-L55) registrando o custom element dsh-device-pairing ligado ao ciclo connectedCallback/disconnectedCallback do DOM. |
| `packages/client/remote-connection/src/anonymous/index.ts` | codigo | `apps/p2/src/runtime/page.ts` | [17L] Implementa renderPairingScript (L13-L17) serializando definePairingElement, mountPairing, locales, estilos e recovery via toString e JSON escaped. |
| `packages/client/remote-connection/src/anonymous/locales.ts` | codigo | `apps/p2/` | [57L] Define dicionários públicos pairingLocales en/zh (L3-L51) e rótulos pairingMethodLabels em 8 idiomas (L54-L57). |
| `packages/client/remote-connection/src/anonymous/pairing.ts` | codigo | `packages/chord/src/node/tui/credentials.ts` | [333L] Implementa mountPairing (L44-L333) gerando credencial UUIDv4/base64url no cliente, validando ticketOf (L56-L72) e gerindo polling, retry backoff, cancelamento e substituição. |
| `packages/client/remote-connection/src/anonymous/styles.ts` | codigo | `apps/p2/src/runtime/page.ts` | [138L] Define pairingStyles (L2-L138) com CSS escopado para dsh-device-pairing e tokens de tema light-dark. |
| `packages/client/remote-connection/src/base64.ts` | codigo | `apps/p2/` | [22L] Implementa encodeBase64Url (L8-L10) e decodeBase64Url (L17-L22) impondo codificação base64url canônica sem padding ou bits finais inválidos. |
| `packages/client/remote-connection/src/client/LoginLinkToast.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [16L] Implementa LoginLinkToast (L11-L16) exibindo toast de sucesso ou erro de cópia para área de transferência fora do painel de configurações. |
| `packages/client/remote-connection/src/client/PairingRequests.module.css` | codigo | `apps/p2/` | [83L] Estilos CSS module de pedidos de pareamento (L1-L83, .section, .request, .code e @container). |
| `packages/client/remote-connection/src/client/PairingRequests.tsx` | codigo | `apps/p2/` | [83L] Componentes PairingRequests (L31-L71) e PairingToast (L78-L83) para listar códigos/IPs e aprovar ou negar pareamento. |
| `packages/client/remote-connection/src/client/RemoteConnectionSection.module.css` | codigo | `apps/p2/` | [283L] Estilos CSS module da seção remota (L1-L283, cartões .card, .symbol, .linkRow, .caution e @container). |
| `packages/client/remote-connection/src/client/RemoteConnectionSection.tsx` | codigo | `apps/p2/plugins/devices/web.tsx` | [134L] Seção React RemoteConnectionSection (L17-L33) com ConnectionNotice (L35-L49), QrLoginCard (L51-L96) e AccessAddressCard (L98-L123). |
| `packages/client/remote-connection/src/client/RemoteConnectionSettings.tsx` | codigo | `apps/p2/plugins/devices/web.tsx` | [22L] Wrapper RemoteConnectionSettings (L16-L22) que executa onLeave no unmount e renderiza content e extensions slots. |
| `packages/client/remote-connection/src/client/index.ts` | codigo | `apps/p2/plugins/devices/web.tsx` | [100L] Plugin cliente Cordis (inject L32, apply L39-L100) que monta RPCs remoteConnection e registra configurações, overlays e recurso de pareamento. |
| `packages/client/remote-connection/src/client/locales.ts` | codigo | `apps/p2/` | [290L] Dicionários i18n em 8 idiomas (en L5-L38 até pt L258-L290) do painel de conexão remota. |
| `packages/client/remote-connection/src/client/login-link-controller.ts` | codigo | `apps/p2/plugins/devices/web.tsx` | [170L] Controlador LoginLinkController (L32-L170) que pré-carrega loginUrl em memória para cópia síncrona com fallback de URL limpa. |
| `packages/client/remote-connection/src/client/pairing-approval.ts` | codigo | `apps/p2/` | [72L] Controlador PairingApproval (L17-L72) que serializa decidePairing (L44-L61), sincroniza remoção e mantém toast fora de Settings. |
| `packages/client/remote-connection/src/client/pairing-locales.ts` | codigo | `apps/p2/` | [92L] Dicionários i18n em 8 idiomas (en L2-L18 até pt L85-L92) de aprovação de pareamento. |
| `packages/client/remote-connection/src/client/pairing-resource.ts` | codigo | `apps/p2/` | [119L] Provedor requestsResource (L29-L119) com async generator de polling, abort e sincronização confirmed(id) antes de atualizar a lista. |
| `packages/client/remote-connection/src/client/remote-connection-controller.ts` | codigo | `apps/p2/plugins/devices/web.tsx` | [208L] Controlador RemoteConnectionController (L39-L208) que coordena ciclo de convite QR, polling e deadline monotônico via performance.now. |
| `packages/client/remote-connection/src/client/slots.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [40L] Extensão de SlotMap (L8-L34) definindo settings.remoteConnection.content e extensions com faces de QR, link e pareamento. |
| `packages/client/remote-connection/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração de tipo TypeScript para módulos \*.module.css (L1-L4). |
| `packages/client/remote-connection/src/host-route.ts` | codigo | `apps/p2/plugins/devices/server.ts` | [106L] Tratador HTTP isQrLogin (L25-L28) e handleLogin (L38-L106) validando Host, text/plain &lt;=43B e trocando token QR por cookie. |
| `packages/client/remote-connection/src/index.ts` | codigo | `apps/p2/plugins/devices/server.ts` | [311L] Serviço TypertRemoteService RemoteConnection (L60-L311) expondo rotas HTTP anônimas, autenticador de cookie e RPCs @Remote. |
| `packages/client/remote-connection/src/login-locales.ts` | codigo | `apps/p2/` | [45L] Dicionários en/zh loginLocales (L2-L45) embutidos no HTML anônimo antes dos plugins cliente. |
| `packages/client/remote-connection/src/login-page.ts` | codigo | `apps/p2/src/runtime/page.ts` | [212L] Gerador HTML renderAuthenticationPage (L148-L157) com scripts inline enterAuthenticationPage (L59-L141) e enterBrowser (L163-L212). |
| `packages/client/remote-connection/src/login-tickets.ts` | codigo | `apps/p2/plugins/devices/owner-access.ts` | [93L] Gerenciador LoginTickets (L17-L89) de convite QR único em memória com digest SHA-256 (L91-L93), timingSafeEqual e teto de 2331B. |
| `packages/client/remote-connection/src/pairing-requests.ts` | codigo | `apps/p2/` | [145L] Pool limitado PairingRequests (L36-L140) com códigos de 8 chars, rate limits, bind de authority/sourceIp e entrega repetível de cookie. |
| `packages/client/remote-connection/src/pairing-routes.ts` | codigo | `apps/p2/` | [164L] Rotas POST anônimas registerPairingRoutes (L26-L48) e handleRequest (L50-L127) para /pairing/{request,status,cancel} com readBody &lt;=1KiB (L134-L164). |
| `packages/client/remote-connection/src/pairing-types.ts` | codigo | `apps/p2/` | [44L] Tipos e contratos de pareamento (PairingRequestId L6, PairingCredential L9-L13, PendingPairingRequest L16-L24, PairingTicket L27-L29). |
| `packages/client/remote-connection/src/remote-auth.ts` | codigo | `apps/p2/plugins/devices/owner-access.ts` | [199L] Autenticador RemoteBrowserAuth (L132-L199) com chave HMAC-SHA256 em credentials, cookie SameSite=Strict por authority e rejeição de cookies duplicados. |
| `packages/client/remote-connection/src/types.ts` | codigo | `apps/p2/plugins/devices/contract.ts` | [48L] Tipos de convite/status (RemoteLoginId L7, RemoteConnectionStatus L16-L27, RemoteLoginTicket L30-L37) e RemoteErrorDetailsMap (L39-L48). |
| `packages/client/remote-connection/tests/anonymous-element.client.spec.ts` | teste | `apps/p2/` | [144L] Testes jsdom do custom element dsh-device-pairing e BFCache. |
| `packages/client/remote-connection/tests/anonymous-script.client.spec.ts` | teste | `apps/p2/` | [66L] Testes do script anônimo clássico renderPairingScript e escape HTML. |
| `packages/client/remote-connection/tests/anonymous.host.spec.ts` | teste | `apps/p2/` | [641L] Testes de recuperação anônima, backoff, timeout e descarte de pareamento. |
| `packages/client/remote-connection/tests/apply.client.spec.ts` | teste | `apps/p2/` | [769L] Testes de integração do plugin cliente, slots, toasts e teardown. |
| `packages/client/remote-connection/tests/controller.client.spec.ts` | teste | `apps/p2/` | [302L] Testes de transições de estado e expiração do RemoteConnectionController. |
| `packages/client/remote-connection/tests/login-link.client.spec.ts` | teste | `apps/p2/` | [302L] Testes do controlador LoginLinkController, clipboard em memória e invalidação. |
| `packages/client/remote-connection/tests/login-page.client.spec.ts` | teste | `apps/p2/` | [440L] Testes DOM da página anônima de login por token/QR/pareamento. |
| `packages/client/remote-connection/tests/login.host.spec.ts` | teste | `apps/p2/` | [428L] Testes de emissão de convite QR, troca POST e segurança. |
| `packages/client/remote-connection/tests/pairing-approval.client.spec.ts` | teste | `apps/p2/` | [109L] Testes unitários de serialização e revogação do PairingApproval. |
| `packages/client/remote-connection/tests/pairing-requests.host.spec.ts` | teste | `apps/p2/` | [196L] Testes unitários do pool PairingRequests, limites e entrega idempotente. |
| `packages/client/remote-connection/tests/pairing-resource.client.spec.ts` | teste | `apps/p2/` | [290L] Testes de polling e cancelamento do recurso requestsResource. |
| `packages/client/remote-connection/tests/pairing-section.client.spec.tsx` | teste | `apps/p2/` | [167L] Testes React do cartão PairingRequests, locales e PairingToast. |
| `packages/client/remote-connection/tests/pairing-service.host.spec.ts` | teste | `apps/p2/` | [735L] Testes HTTP completos das rotas /pairing/\*, cookies e acesso owner. |
| `packages/client/remote-connection/tests/remote-auth.host.spec.ts` | teste | `apps/p2/` | [276L] Testes do RemoteBrowserAuth para assinatura HMAC, authority e corrupção. |
| `packages/client/remote-connection/tests/remote-fixture.ts` | teste | `apps/p2/` | [53L] Fixture Zod de codecs Typert para testes cliente. |
| `packages/client/remote-connection/tests/root-page.host.spec.ts` | teste | `apps/p2/` | [442L] Testes HTTP da rota raiz anônima e isolamento WebServer. |
| `packages/client/remote-connection/tests/section.client.spec.tsx` | teste | `apps/p2/` | [329L] Testes React da seção RemoteConnectionSection para QR, link e erros. |
| `packages/client/remote-connection/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown chamando clientBundle (L1-L3) para empacotar remote-connection. |
| `packages/client/resources/src/client/contract.ts` | codigo | `apps/p2/src/runtime/refs.ts` | [115L] Define `Resources`,`ResourceProvider`,`ResourceSnapshot`(L47-115) e`UseResource` (L60-62) via slots. |
| `packages/client/resources/src/client/index.ts` | codigo | `apps/p2/src/runtime/web.tsx` | [41L] Plugin cliente `apply`(L30-41) que provê`ctx.resources`e o hook raiz`resource`. |
| `packages/client/resources/src/client/resources.ts` | codigo | `apps/p2/src/runtime/refs.ts` | [211L] Implementa `protocolOf`(L56-68) e`ResourceRegistry`(L75-211) com contagem de`holders`,`pin` e streams abortáveis. |
| `packages/client/resources/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada Host inerte `apply()` (L4) sem efeito no servidor. |
| `packages/client/resources/tests/apply.client.spec.ts` | teste | `apps/p2/` | [173L] Testes de integração de plugin e hook `useResource` em slots. |
| `packages/client/resources/tests/resources.client.spec.ts` | teste | `apps/p2/` | [437L] Testes unitários de ciclo de vida, pins, falhas e gerações de `ResourceRegistry`. |
| `packages/client/resources/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build `clientBundle`para`@deepseek-ai/dsh-client-resources`. |
| `packages/client/script-realm-iframe/src/client/iframe.ts` | codigo | `apps/p2/plugins/artifacts/frame.ts` | [169L] Implementa `IFrameScriptRealm`(L15-131) e`createIFrameScriptRealmFactory`(L138-169) em`<iframe>` same-origin oculto. |
| `packages/client/script-realm-iframe/src/client/index.ts` | codigo | `packages/chord/src/surfaces/registered.ts` | [16L] Plugin `apply`(L14-16) que registra o provedor`'iframe'`em`ctx.scriptRealms`. |
| `packages/client/script-realm-iframe/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada Host inerte `apply()` (L4) do provedor iframe. |
| `packages/client/script-realm-iframe/tests/execution.client.spec.ts` | teste | `apps/p2/` | [204L] Testes de `expose`, execução de`<script>`, erros e descarte do iframe. |
| `packages/client/script-realm-iframe/tests/realm.client.spec.ts` | teste | `apps/p2/` | [33L] Testes de registro sob demanda e ciclo de vida do provedor iframe. |
| `packages/client/script-realm-iframe/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build `clientBundle`para`@deepseek-ai/dsh-client-script-realm-iframe`. |
| `packages/client/script-realm/src/client/index.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [80L] Define `ScriptRealmError`(L9-30) e serviço Cordis`ScriptRealmRegistry`(L40-78) com`register`/`create`. |
| `packages/client/script-realm/src/client/types.ts` | codigo | `packages/chord/src/surfaces/registered.ts` | [48L] Contratos `ScriptRealm`(L13-32),`ScriptRealmCreateOptions`(L35-38) e`ScriptRealmFactory` (L41-48). |
| `packages/client/script-realm/src/index.ts` | codigo | `apps/p2/` | [2L] Entrada Host inerte `apply()` (L2) para carregamento de módulos. |
| `packages/client/script-realm/tests/realm.client.spec.ts` | teste | `apps/p2/` | [80L] Testes de registro, cancelamento, duplicidade e erros de `ScriptRealmRegistry`. |
| `packages/client/script-realm/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build `clientBundle`para`@deepseek-ai/dsh-client-script-realm`. |
| `packages/client/shortcuts/src/binding.ts` | codigo | `apps/p2/src/web/command-menu/keys.ts` | [112L] Normaliza códigos físicos e acordes em `normalizeBinding`(L41-53),`presentBinding`(L71-88) e`isWebBindingAllowed` (L96-112). |
| `packages/client/shortcuts/src/client/dom.ts` | codigo | `apps/p2/src/web/command-menu/keys.ts` | [116L] Adaptador DOM `detectEnvironment`(L13-21) e`installKeyboard` (L31-116) com guardas IME/Dead-key e modal observer. |
| `packages/client/shortcuts/src/client/index.ts` | codigo | `apps/p2/src/runtime/tui-commands.ts` | [170L] Serviço Cordis `ShortcutsService` (L31-170) coordenando adapters DOM/nativo, catálogo, edição e sequência fixa. |
| `packages/client/shortcuts/src/client/native.ts` | codigo | `apps/p2/src/tui/keybindings.ts` | [45L] Ponte `installNativeKeyboard` (L15-45) que arbitra menu, teclado, iframe e webview por revisão e foco. |
| `packages/client/shortcuts/src/client/registry.ts` | codigo | `apps/p2/src/runtime/tui-commands.ts` | [180L] Implementa `ShortcutRegistry`(L14-180) com validação multi-plataforma, resolução de conflitos e`dispatch`/`invoke`. |
| `packages/client/shortcuts/src/client/storage.ts` | codigo | `apps/p2/src/hosts/tui-prefs-save.ts` | [40L] Adaptadores `webShortcutStorage`(`localStorage`, L15-31) e`desktopShortcutStorage`(`dshDesktop.shortcuts`, L38-40). |
| `packages/client/shortcuts/src/client/types.ts` | codigo | `packages/tui/src/keybindings.ts` | [142L] Contratos de comandos, contexto DOM, entrada fixa e interface `Shortcuts` (L5-142). |
| `packages/client/shortcuts/src/configuration.ts` | codigo | `packages/coding-agent/src/core/keybindings.ts` | [244L] Validação JSON/IPC (`parseShortcutDocument`L62-87,`parseShortcutDefinitions`L212-244),`bindingIssue`(L96-113) e`effectiveShortcuts` (L135-152). |
| `packages/client/shortcuts/src/index.ts` | codigo | `apps/p2/` | [20L] Schema Schemastery Host `Config`(L10-12) para`stopSequenceMs`e`apply` inerte (L20). |
| `packages/client/shortcuts/src/native.ts` | codigo | `apps/p2/src/tui/keybindings.ts` | [29L] Tipos IPC `DesktopShortcutInput`(L6-17) e`DesktopKeyboardApi` (L20-29) do preload Electron. |
| `packages/client/shortcuts/src/persistence.ts` | codigo | `apps/p2/src/hosts/tui-prefs-save.ts` | [144L] Coordenador serializado `ShortcutPersistence` (L50-144) com revisão CAS e leitura/escrita atômica lógica. |
| `packages/client/shortcuts/src/protocol.ts` | codigo | `packages/tui/src/keybindings.ts` | [5L] Barrel re-exportando binding, configuração, persistência e protocolo nativo (L2-5). |
| `packages/client/shortcuts/src/types.ts` | codigo | `apps/p2/` | [8L] Interface `ShortcutsConfig`com campo`Volatile` `stopSequenceMs` (L5-8). |
| `packages/client/shortcuts/tests/config.host.spec.ts` | teste | `apps/p2/` | [13L] Testes de validação de limites de `stopSequenceMs` no Host. |
| `packages/client/shortcuts/tests/configuration.client.spec.ts` | teste | `apps/p2/` | [186L] Testes de validação de documentos, reservas, conflitos e IPC. |
| `packages/client/shortcuts/tests/desktop-chords.client.spec.ts` | teste | `apps/p2/` | [119L] Testes de acordes de duas teclas, migração v2 e ações fixas. |
| `packages/client/shortcuts/tests/dom.client.spec.ts` | teste | `apps/p2/` | [232L] Testes DOM de composição IME, Dead-keys, modais, terminais e foco. |
| `packages/client/shortcuts/tests/fixed-input.client.spec.ts` | teste | `apps/p2/` | [158L] Testes de sequências fixas, resets de interação e isolamento de falhas. |
| `packages/client/shortcuts/tests/native.client.spec.ts` | teste | `apps/p2/` | [167L] Testes de despacho nativo com revisão, shadow DOM, iframe e webview. |
| `packages/client/shortcuts/tests/persistence.client.spec.ts` | teste | `apps/p2/` | [144L] Testes de transações serializadas, CAS e retenção em erro de I/O. |
| `packages/client/shortcuts/tests/registry.client.spec.ts` | teste | `apps/p2/` | [214L] Testes unitários de registro, apresentação ARIA, conflitos e prioridades. |
| `packages/client/shortcuts/tests/service.client.spec.ts` | teste | `apps/p2/` | [201L] Testes de integração de `ShortcutsService` entre modos Desktop e Web. |
| `packages/client/shortcuts/tests/storage.client.spec.ts` | teste | `apps/p2/` | [57L] Testes de `webShortcutStorage`sincronizando`StorageEvent` e erros de cota. |
| `packages/client/shortcuts/tsdown.config.ts` | codigo | `apps/p2/` | [7L] Configuração de build `clientBundle`em`hostPhase`para`@deepseek-ai/dsh-client-shortcuts`. |
| `packages/client/store/src/contract.ts` | codigo | `packages/chord/src/react/stores.ts` | [143L] Contratos `ObservableSnapshot`(L4-13),`StoreSpec`,`StoreHandle`e`PropsStore` (L56-143). |
| `packages/client/store/src/index.ts` | codigo | `apps/p2/plugins/views/layout-store.ts` | [250L] Engine Zustand+Immer em `createSnapshotStore`(L103-136),`rafBatch`(L72-88),`attachPersistence`(L146-166) e`defineStore` (L217-250). |
| `packages/client/store/tests/store.client.spec.ts` | teste | `apps/p2/` | [295L] Testes de `createSnapshotStore`, batch`raf`,`devFreeze` e persistência. |
| `packages/client/store/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração de build `staticLinked`para`@deepseek-ai/dsh-client-store`. |
| `packages/client/tsdown.client.ts` | codigo | `packages/chord/src/node/plugins/build.ts` | [1265L] Preset tsdown/Rolldown com `clientBundle`(L149-170),`staticLinked`(L181-188),`packageAssets`(L767-876),`clientConfig` (L951-1157) e pureza/isolamento. |
| `packages/client/ui-account-notifications/src/client/AccountNotifications.module.css` | codigo | `apps/p2/` | [16L] Estilos CSS Module da pilha de cartões e foco acessível. |
| `packages/client/ui-account-notifications/src/client/AccountNotifications.tsx` | codigo | `apps/p2/src/web/OwnerNotices.tsx` | [175L] Componentes `AccountNotifications`(L27-31),`AccountNoticeStack`(L78-96) e`NoticeCard`(L99-175) com`IntersectionObserver`e`afterPaint`. |
| `packages/client/ui-account-notifications/src/client/index.ts` | codigo | `apps/p2/src/web/OwnerNotices.tsx` | [73L] Plugin `apply`(L24-73) integrando`createNotificationController`a`accountUi`,`locale`,`remote.account` e slot. |
| `packages/client/ui-account-notifications/src/client/locales.ts` | codigo | `packages/chord/src/surfaces/messages.ts` | [18L] Catálogo de 8 idiomas para o rótulo do botão fechar (L2-18). |
| `packages/client/ui-account-notifications/src/client/notice-transition.ts` | codigo | `apps/p2/` | [34L] Animação FLIP WAAPI `dismissNotice`(L9-34) usando`flushSync` ao fechar cartão. |
| `packages/client/ui-account-notifications/src/client/notification-controller.ts` | codigo | `apps/p2/src/web/OwnerNotices.tsx` | [249L] Máquina de estados `createNotificationController` (L105-249) gerenciando polling, pilha, expiração, localização e eventos. |
| `packages/client/ui-account-notifications/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração TypeScript ambiente para imports `*.module.css`e`*.css`. |
| `packages/client/ui-account-notifications/src/index.ts` | codigo | `apps/p2/` | [20L] Schema Host `Config`(L10-12) para`notificationPollIntervalMs`e`apply` inerte (L20). |
| `packages/client/ui-account-notifications/src/types.ts` | codigo | `apps/p2/` | [8L] Interface `AccountNotificationsConfig`com intervalo de polling`Volatile` (L5-8). |
| `packages/client/ui-account-notifications/tests/apply.client.spec.ts` | teste | `apps/p2/` | [360L] Testes de integração de notificações no ciclo de autenticação da UI. |
| `packages/client/ui-account-notifications/tests/config.client.spec.ts` | teste | `apps/p2/` | [16L] Testes de schema Host de `notificationPollIntervalMs`. |
| `packages/client/ui-account-notifications/tests/notice-transition.client.spec.ts` | teste | `apps/p2/` | [49L] Testes da animação FLIP `dismissNotice` e fallback sem animação. |
| `packages/client/ui-account-notifications/tests/notice.client.spec.tsx` | teste | `apps/p2/` | [273L] Testes React de visibilidade, viewport, foco e ações do cartão. |
| `packages/client/ui-account-notifications/tests/notification-controller.client.spec.ts` | teste | `apps/p2/` | [848L] Testes Vitest do controlador de notificações de conta |
| `packages/client/ui-account-notifications/tests/notification-fixture.ts` | teste | `apps/p2/` | [15L] Fixture factory notification() para testes de notificações de conta |
| `packages/client/ui-account-notifications/tests/view.client.spec.tsx` | teste | `apps/p2/` | [36L] Teste jsdom de renderização, CTA e ocultação de AccountNotifications |
| `packages/client/ui-account-notifications/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Config tsdown chamando clientBundle para empacotamento browser |
| `packages/client/ui-action-cards/src/client/Card.module.css` | codigo | `apps/p2/` | [7L] Estilos CSS Module para moldura, texto, toggle e rodapé do card |
| `packages/client/ui-action-cards/src/client/Card.tsx` | codigo | `apps/p2/src/web/activity/Results.tsx` | [157L] Define ActionCardTail (L97-102), ActionCard (L109-127), HiddenCardBlock (L88-90), FoldedText (L48-66) e FallbackBody (L130-157) para cards pós-resposta. |
| `packages/client/ui-action-cards/src/client/SettingsRow.module.css` | codigo | `apps/p2/` | [31L] Estilos CSS Module para linha, descrição e botão info em Settings |
| `packages/client/ui-action-cards/src/client/SettingsRow.tsx` | codigo | `apps/p2/src/web/Switch.tsx` | [56L] Renderiza SettingsRow (L29-56) com Switch controlado por configForms e tooltip explicativo. |
| `packages/client/ui-action-cards/src/client/index.ts` | codigo | `apps/p2/` | [3L] Reexporta apply, inject e tipos públicos do cliente de action cards |
| `packages/client/ui-action-cards/src/client/locales.ts` | codigo | `apps/p2/` | [106L] Define dicionários i18n em 8 idiomas (en..pt, L2-106) e ActionCardKey (L15). |
| `packages/client/ui-action-cards/src/client/mount.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [63L] Plugin Cordis apply (L45-63) que provê actionCards e injeta turnTail, markdown.fence e settings.general.item. |
| `packages/client/ui-action-cards/src/client/registry.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [108L] Implementa ActionCardRegistry (L67-108) com HostObservable para registro de corpos por ação em ctx.effect. |
| `packages/client/ui-action-cards/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração de módulo ambiente para \*.module.css |
| `packages/client/ui-action-cards/src/index.ts` | codigo | `apps/p2/` | [4L] Entrypoint Host vazio apply() (L4) para plugin exclusivamente browser. |
| `packages/client/ui-action-cards/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [117L] Testes Vitest de ciclo de vida Cordis, slots e ActionCardRegistry |
| `packages/client/ui-action-cards/tests/card.client.spec.tsx` | teste | `apps/p2/` | [152L] Testes jsdom de ActionCardTail, FallbackBody e dobra FoldedText |
| `packages/client/ui-action-cards/tests/settings-row.client.spec.tsx` | teste | `apps/p2/` | [74L] Testes jsdom de SettingsRow cobrindo escrita aceita, recusada e busy |
| `packages/client/ui-action-cards/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Config tsdown chamando clientBundle para build de browser |
| `packages/client/ui-agent-preset/src/client/AgentPresetLabel.module.css` | codigo | `apps/p2/` | [31L] Estilos CSS Module e container query do rótulo no cabeçalho |
| `packages/client/ui-agent-preset/src/client/AgentPresetLabel.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [68L] Renderiza AgentPresetLabel (L43-68) somente leitura no cabeçalho da sessão com nome resolvido da lista. |
| `packages/client/ui-agent-preset/src/client/AgentPresetSeat.module.css` | codigo | `apps/p2/` | [144L] Estilos CSS Module e animações escalonadas do seletor de preset |
| `packages/client/ui-agent-preset/src/client/AgentPresetSeat.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [221L] Renderiza AgentPresetSeat (L81-221) na tela inicial com filtro developerTools, animação introduce e Toast de recusa. |
| `packages/client/ui-agent-preset/src/client/AgentPresetSection.module.css` | codigo | `apps/p2/` | [423L] Estilos CSS Module de grade, cartões, badge broken, tooltips e viewer YAML |
| `packages/client/ui-agent-preset/src/client/AgentPresetSection.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [178L] Renderiza AgentPresetSection (L64-178) com cartões Built-in/Custom, seletor padrão, modal YAML e guia. |
| `packages/client/ui-agent-preset/src/client/CreatePluginMenuItem.module.css` | codigo | `apps/p2/` | [19L] Estilos CSS Module de título e descrição truncada do item de menu |
| `packages/client/ui-agent-preset/src/client/CreatePluginMenuItem.tsx` | codigo | `apps/p2/plugins/agent-plugins/worker.ts` | [50L] Renderiza CreatePluginMenuItem (L27-50) verificando disponibilidade do preset cordis antes de iniciar rascunho Creator. |
| `packages/client/ui-agent-preset/src/client/PresetGuideDialog.module.css` | codigo | `apps/p2/` | [146L] Estilos CSS Module do diálogo modal de ajuda e abas de guia |
| `packages/client/ui-agent-preset/src/client/PresetGuideDialog.tsx` | codigo | `apps/p2/` | [160L] Renderiza PresetGuideDialog (L87-160), trapPresetReaderTab (L39-53) e presetGuide (L32-34) para ajuda dos modos. |
| `packages/client/ui-agent-preset/src/client/analytics.ts` | codigo | `apps/p2/` | [17L] Mapeia IDs built-in em analyticsMode (L8-17) ocultando nomes customizados como other. |
| `packages/client/ui-agent-preset/src/client/guide-locales.ts` | codigo | `apps/p2/` | [552L] Textos Markdown multilíngues (guideEn..guidePt) explicando modos standard, ptc, minimal e cordis. |
| `packages/client/ui-agent-preset/src/client/index.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [291L] Plugin Cordis apply (L73-291) coordenando seat, header label, settings section, menu Creator e reconciliação developerTools. |
| `packages/client/ui-agent-preset/src/client/locales.ts` | codigo | `apps/p2/` | [385L] Dicionários i18n em 8 idiomas (en..pt, L38-385) e reexportação de presetDisplayText (L126). |
| `packages/client/ui-agent-preset/src/client/seat-store.ts` | codigo | `apps/p2/src/web/new-session.tsx` | [270L] Controla AgentPresetSeatController (L66-264) com estágio one-shot, aplicação em sessão blank e syncBlankSession (L189-199). |
| `packages/client/ui-agent-preset/src/client/section-store.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [122L] Controla AgentPresetSectionController (L30-122) com load, viewer YAML, makeDefault e reconcileCodingTools (L85-99). |
| `packages/client/ui-agent-preset/src/client/settings-store.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [179L] Implementa writeDefaultPreset (L30-37), requiresCodingTools (L53-55), readRoster (L70-78) e AgentPresetSettingsController (L143-178). |
| `packages/client/ui-agent-preset/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração de módulo ambiente para \*.module.css |
| `packages/client/ui-agent-preset/src/index.ts` | codigo | `apps/p2/` | [9L] Entrypoint Host vazio apply() (L9) para descoberta pelo Loader. |
| `packages/client/ui-agent-preset/tests/analytics.client.spec.ts` | teste | `apps/p2/` | [28L] Testes Vitest de mapeamento e anonimização em analyticsMode |
| `packages/client/ui-agent-preset/tests/apply.client.spec.ts` | teste | `apps/p2/` | [1636L] Testes Vitest de integração do plugin, seats, reconciliação e analytics |
| `packages/client/ui-agent-preset/tests/components.client.spec.tsx` | teste | `apps/p2/` | [428L] Testes jsdom de AgentPresetSeat, animação introduce e AgentPresetLabel |
| `packages/client/ui-agent-preset/tests/create-plugin-menu-item.client.spec.tsx` | teste | `apps/p2/` | [121L] Testes jsdom do item de menu CreatePluginMenuItem e estados |
| `packages/client/ui-agent-preset/tests/locales.client.spec.ts` | teste | `apps/p2/` | [35L] Testes Vitest de localização de presets built-in e custom |
| `packages/client/ui-agent-preset/tests/section-store.client.spec.ts` | teste | `apps/p2/` | [209L] Testes Vitest de AgentPresetSectionController e reconciliação Coding Tools |
| `packages/client/ui-agent-preset/tests/section.client.spec.tsx` | teste | `apps/p2/` | [304L] Testes jsdom de AgentPresetSection, PresetGuideDialog e viewer YAML |
| `packages/client/ui-agent-preset/tests/settings-store.client.spec.ts` | teste | `apps/p2/` | [524L] Testes Vitest de AgentPresetSettingsController e AgentPresetSeatController |
| `packages/client/ui-agent-preset/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Config tsdown chamando clientBundle para build de browser |
| `packages/client/ui-agent-team/src/client/TeamBoard.module.css` | codigo | `apps/p2/` | [135L] Estilos CSS Modules para .board (L3), .progress (L8), .taskRow (L30), .details (L91) e .error (L126). |
| `packages/client/ui-agent-team/src/client/TeamBoard.tsx` | codigo | `packages/coding-agent/src/extensions/subagent/team/tasks.ts` | [189L] Renderiza o quadro somente leitura de tarefas compartilhadas em TeamBoard (L136-176), TeamProgress (L183-189), TaskRow (L74-125) e listOrder (L55-61) com dobra em FOLD\_LIMIT=5 (L25). |
| `packages/client/ui-agent-team/src/client/TeamCommandRow.module.css` | codigo | `apps/p2/` | [44L] Estilos CSS Modules para .root (L1), .separator (L8), .summary (L17) e .body (L32). |
| `packages/client/ui-agent-team/src/client/TeamCommandRow.tsx` | codigo | `packages/coding-agent/src/extensions/subagent/team/index.ts` | [65L] Renderiza linha de histórico do comando /team via TeamCommandRow (L35-65) e commandSummary (L15-28) com DisclosureRow expansível para erros e saída multilinha. |
| `packages/client/ui-agent-team/src/client/TeamDisableConfirmation.module.css` | codigo | `apps/p2/` | [31L] Estilos CSS Modules para .dialog (L1), .content (L6), .copy (L12) e .error (L28). |
| `packages/client/ui-agent-team/src/client/TeamDisableConfirmation.tsx` | codigo | `apps/p2/` | [76L] Modal de confirmação TeamDisableConfirmation (L31-35) e DisableConfirmationForm (L38-76) alertando sobre impacto em cache KV antes de chamar disableTeam(sessionId). |
| `packages/client/ui-agent-team/src/client/TeamModeToggle.module.css` | codigo | `apps/p2/` | [102L] Estilos CSS Modules para .summary (L1), .pane (L50), .row (L65) e .toggle (L85). |
| `packages/client/ui-agent-team/src/client/TeamModeToggle.tsx` | codigo | `packages/coding-agent/src/extensions/subagent/team/index.ts` | [101L] Controles de menu de modelo para sessões raiz em TeamModeToggle (L33-38) e TeamModePane (L64-69), roteando desativação após uso de modelo para confirmação. |
| `packages/client/ui-agent-team/src/client/index.ts` | codigo | `apps/p2/plugins/subagents/web.tsx` | [16L] Ponto de entrada browser Cordis que exporta inject (L6) e registra a UI em apply (L14-16). |
| `packages/client/ui-agent-team/src/client/locales.ts` | codigo | `apps/p2/` | [311L] Dicionários localizados do namespace NS = 'agent-team' (L4) em zh, en, ja, es, fr, de, ru e pt (L7-311). |
| `packages/client/ui-agent-team/src/client/mount.ts` | codigo | `apps/p2/plugins/subagents/web.tsx` | [89L] Registra dicionários e slots Cordis commandview, shell.overlay, model.options, model.pane e panel.section em registerAgentTeamUi (L35-89). |
| `packages/client/ui-agent-team/src/client/team-board-store.ts` | codigo | `apps/p2/` | [38L] Store exclusivo por sessão createTeamBoardStore (L24-38) com estado unfolded e ação unfoldedSet. |
| `packages/client/ui-agent-team/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript para módulos CSS e CSS Module. |
| `packages/client/ui-agent-team/src/index.ts` | codigo | `apps/p2/` | [4L] Stub host vazio que exporta apply sem implementação. |
| `packages/client/ui-agent-team/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [156L] Testes do ciclo de vida do plugin Cordis ui-agent-team. |
| `packages/client/ui-agent-team/tests/team-board.client.spec.tsx` | teste | `apps/p2/` | [491L] Testes de ordenação, dobra e cartões em TeamBoard. |
| `packages/client/ui-agent-team/tests/team-command.client.spec.tsx` | teste | `apps/p2/` | [99L] Testes i18n e expansão de saída em TeamCommandRow. |
| `packages/client/ui-agent-team/tests/team-disable-confirmation-callbacks.client.spec.tsx` | teste | `apps/p2/` | [44L] Teste de trava contra cliques concorrentes em TeamDisableConfirmation. |
| `packages/client/ui-agent-team/tests/team-disable-confirmation.client.spec.tsx` | teste | `apps/p2/` | [173L] Testes de retry, erro e troca de sessão modal. |
| `packages/client/ui-agent-team/tests/team-mode.client.spec.tsx` | teste | `apps/p2/` | [183L] Testes de TeamModeToggle e TeamModePane por sessão. |
| `packages/client/ui-agent-team/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build tsdown delegando para clientBundle. |
| `packages/client/ui-approval/src/client/ApprovalCard.tsx` | codigo | `packages/coding-agent/src/extensions/folha/confirm.ts` | [93L] Cartão compartilhado ApprovalCard (L14-16) e ApprovalFlow (L18-93) com ações onReject, onAllow e onAlways, trava contra duplo envio e guarda IME em Enter/Escape. |
| `packages/client/ui-approval/src/client/ApprovalPanel.module.css` | codigo | `apps/p2/` | [199L] Estilos CSS Modules para .root (L1), .card (L8), .warningPopover com @position-try (L76-136) e .actionRow (L163). |
| `packages/client/ui-approval/src/client/ApprovalPanel.tsx` | codigo | `packages/coding-agent/src/core/permissions/gate.ts` | [20L] Adaptador de composer ApprovalPanel (L9-20) que resolve displayReason e instancia conversation.approval.card com decisão allowed-once ou rejected. |
| `packages/client/ui-approval/src/client/ApprovalWarning.tsx` | codigo | `apps/p2/` | [97L] Popover não-modal ApprovalWarning (L16-97) via portal e MenuSurface com tolerância de ponteiro, foco visível e descarte em Escape, blur ou modal. |
| `packages/client/ui-approval/src/client/contract/slots.ts` | codigo | `packages/coding-agent/src/core/permissions/gate.ts` | [230L] Contrato de slots conversation.approval.card e .detail (L22-53) e classe PendingApproval (L84-186) gerenciando answer, delegate, abort e AbortSignal. |
| `packages/client/ui-approval/src/client/index.ts` | codigo | `apps/p2/` | [110L] Plugin browser que registra locales approval, atalhos fixos Enter/Esc, slot de composer e consumidor $on('approval/request') via answerApproval (L38-73) e apply (L80-110). |
| `packages/client/ui-approval/src/client/locales.ts` | codigo | `apps/p2/` | [92L] Dicionários zh a pt do namespace approval (L4-92). |
| `packages/client/ui-approval/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript para módulos CSS Module. |
| `packages/client/ui-approval/src/index.ts` | codigo | `apps/p2/` | [4L] Stub host vazio que exporta apply sem implementação. |
| `packages/client/ui-approval/tests/ui-approval.client.spec.tsx` | teste | `apps/p2/` | [725L] Testes de PendingApproval, waterfall, ApprovalPanel, ApprovalCard e ApprovalWarning. |
| `packages/client/ui-approval/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build tsdown delegando para clientBundle. |
| `packages/client/ui-attachment/src/AttachmentRail.module.css` | codigo | `apps/p2/` | [122L] Estilos CSS Modules de .rail (L6), .thumbnail (L30), .remove (L48) e .arrow (L90). |
| `packages/client/ui-attachment/src/AttachmentRail.tsx` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [171L] Trilho horizontal AttachmentRail (L56-171) sem scrollbar visível, com ResizeObserver, conversão de roda vertical para horizontal e paginação por setas em pageBehavior (L32-37). |
| `packages/client/ui-attachment/src/DropOverlay.module.css` | codigo | `apps/p2/` | [52L] Estilos CSS Modules de .mask com pointer-events none (L1-14), .wrap (L27) e .illustration (L37). |
| `packages/client/ui-attachment/src/DropOverlay.tsx` | codigo | `apps/p2/src/web/AppLayout.tsx` | [77L] Overlay portaled de tela cheia DropOverlay (L24-40) com ilustrações SVG UploadIllustration (L43-62) e UploadDisabledIllustration (L65-77). |
| `packages/client/ui-attachment/src/FileCard.module.css` | codigo | `apps/p2/` | [175L] Estilos CSS Modules para .card (L1), .spinner (L29), .removeFailed (L136) e .progressTrack/.progressBar (L142-169). |
| `packages/client/ui-attachment/src/FileCard.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [81L] Cartão de arquivo pendente FileCard (L22-81) exibindo ícone por tipo, extensão/tamanho, progresso de upload, remoção e retry em erro. |
| `packages/client/ui-attachment/src/MessageImage.module.css` | codigo | `apps/p2/` | [107L] Estilos CSS Modules para .gallery (L1), .frame (L18), .error (L53) e .spinner (L89). |
| `packages/client/ui-attachment/src/MessageImage.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [190L] Renderizador MessageImage (L71-159) e ImageGallery (L163-190) com singleFit \[0.25, 4\] (L36-48), cache load.peek, retry em falha, lightbox e drag/context menu. |
| `packages/client/ui-attachment/src/client/ComposerAttachments.module.css` | codigo | `apps/p2/` | [128L] Estilos CSS Modules de .rail (L1), .imageItem (L9), .thumbnailFailed (L33), .progressTrack (L54) e .remove (L84). |
| `packages/client/ui-attachment/src/client/ComposerAttachments.tsx` | codigo | `apps/p2/src/web/composer-state.tsx` | [169L] Orquestra AttachmentRail, DropOverlay, FileCard, miniaturas de imagem com progresso/recusa/retry e ImageLightbox em ComposerAttachments (L34-169). |
| `packages/client/ui-attachment/src/client/MessageImages.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [34L] Fábrica MessageImagesContent (L15-21) e adaptador de slot MessageImages (L28-34) ligando fileDrag e useContextMenu. |
| `packages/client/ui-attachment/src/client/drop-events.ts` | codigo | `apps/p2/src/web/AppLayout.tsx` | [94L] Listeners globais de drag-and-drop installDocumentDropEvents (L32-94) com detecção de pastas via droppedDirectories (L10-21) e tokens FILE\_DRAG\_TOKEN\_TYPE. |
| `packages/client/ui-attachment/src/client/index.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [47L] Plugin browser apply (L24-47) registrando a fábrica conversation.images.content, os quatro slots de imagem e conversation.input.attachments. |
| `packages/client/ui-attachment/src/client/labels.ts` | codigo | `apps/p2/` | [79L] Adaptadores de tradução lightboxLabels (L13), messageImageLabels (L22), dropOverlayLabels (L40), fileCardLabels (L58) e attachmentRailLabels (L73). |
| `packages/client/ui-attachment/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript para módulos CSS e CSS Module. |
| `packages/client/ui-attachment/src/index.ts` | codigo | `apps/p2/` | [4L] Stub host vazio que exporta apply sem implementação. |
| `packages/client/ui-attachment/tests/attachment-rail.client.spec.tsx` | teste | `apps/p2/` | [174L] Testes de roda, setas e ResizeObserver de AttachmentRail. |
| `packages/client/ui-attachment/tests/composer-attachments.client.spec.tsx` | teste | `apps/p2/` | [406L] Testes de drop, pastas, uploads, recusas e retry. |
| `packages/client/ui-attachment/tests/drop-overlay.client.spec.tsx` | teste | `apps/p2/` | [38L] Testes de portal e ilustrações SVG de DropOverlay. |
| `packages/client/ui-attachment/tests/image-slot-isolation.client.spec.tsx` | teste | `apps/p2/` | [84L] Testes de isolamento dos quatro slots de imagem. |
| `packages/client/ui-attachment/tests/message-image.client.spec.tsx` | teste | `apps/p2/` | [398L] Testes de MessageImage, ImageGallery, preview local e lightbox. |
| `packages/client/ui-attachment/tests/plugin.client.spec.ts` | teste | `apps/p2/` | [77L] Testes de registro e descarte do plugin ui-attachment. |
| `packages/client/ui-attachment/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração de build tsdown delegando para clientBundle. |
| `packages/client/ui-brand-official/src/client/Brand.tsx` | codigo | `apps/p2/src/web/NycodeLogo.tsx` | [19L] Componentes de marca oficial OfficialBrandMark (L9-11) e OfficialBrandName (L17-19) usando FishLogo e BrandWordmark. |
| `packages/client/ui-brand-official/src/client/home-whale/PixelWhale.module.css` | codigo | `apps/p2/` | [20L] Estilos CSS Modules de .layer com display contents (L2) e .canvas (L6-20). |
| `packages/client/ui-brand-official/src/client/home-whale/PixelWhale.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [53L] HOC PixelWhale (L38-53) que envolve o hero da home e aciona animação via isBlankClick (L22-31) ignorando controles e seleções. |
| `packages/client/ui-brand-official/src/client/home-whale/artwork.ts` | codigo | `apps/p2/` | [30L] Parâmetros visuais fixos WHALE\_ARTWORK (L18-30) com opacidade, fonte, taxa 24fps, duração 5700ms e frases de código. |
| `packages/client/ui-brand-official/src/client/home-whale/code-fill.ts` | codigo | `apps/p2/` | [89L] Cache de desenho offscreen createCodeFill (L17-89) com preenchimento LCG determinístico das frases e recorte alpha por quadro do atlas. |
| `packages/client/ui-brand-official/src/client/home-whale/renderer.ts` | codigo | `apps/p2/` | [225L] Motor canvas attachPixelWhale (L27-225) com atlas breach-atlas.webp de 137 quadros, alternância pixels/código, prefers-reduced-motion e observers de layout/visibilidade/tema. |
| `packages/client/ui-brand-official/src/client/index.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [27L] Plugin browser apply (L16-27) registrando conversation.hero.frame e marcas na sidebar apenas quando DSH\_CLIENT\_BUILD\_PROFILE === 'official'. |
| `packages/client/ui-brand-official/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript para módulos CSS Module. |
| `packages/client/ui-brand-official/src/index.ts` | codigo | `apps/p2/` | [7L] Stub host vazio que exporta apply sem implementação. |
| `packages/client/ui-brand-official/tests/browser-plugin.client.spec.tsx` | teste | `apps/p2/` | [114L] Testes de registro condicional por perfil de build. |
| `packages/client/ui-brand-official/tests/home-whale.client.spec.tsx` | teste | `apps/p2/` | [320L] Testes de canvas, alternância, throttling e atlas do PixelWhale. |
| `packages/client/ui-brand-official/tests/pixel-whale.client.spec.tsx` | teste | `apps/p2/` | [100L] Testes de cliques em branco e unmount do PixelWhale. |
| `packages/client/ui-brand-official/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build tsdown delegando para clientBundle. |
| `packages/client/ui-chat/src/chat-settings.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [98L] Esquema Schemastery ChatSettingsFields e ChatSettingsSchema (L88-98) para transcriptView, collapseTiming, foldedReplies, performanceUsage e linkOpening. |
| `packages/client/ui-chat/src/client/apply.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [372L] Registro principal apply (L90-372) conectando chatSource, quotaNotice, configurações, ChatView, ChatFlow, ActivityPill, UsagePill, ApprovalCommand, openFile e forkAt. |
| `packages/client/ui-chat/src/client/chat/ApprovalCommand.tsx` | codigo | `apps/p2/` | [42L] Componente ApprovalCommand (L33-42) e extrator commandOf (L17-26) exibindo linha de comando ou texto terminal\_send no slot conversation.approval.detail. |
| `packages/client/ui-chat/src/client/chat/AssistantMarkdown.module.css` | codigo | `apps/p2/` | [91L] Estilos CSS Modules de .root (L9), .body (L17), breakout .md-table-wide com 100cqw (L41-60) e .stopped (L76). |
| `packages/client/ui-chat/src/client/chat/AssistantMarkdown.tsx` | codigo | `apps/p2/src/web/Markdown.tsx` | [170L] Renderizador memoizado AssistantMarkdown (L59-159) e localPathMediaUrl (L24-29) agrupando imagens adjacentes e ocultando raciocínio via ProcessReasoning (L161-169). |
| `packages/client/ui-chat/src/client/chat/AssistantNodeView.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [67L] Adaptador AssistantNodeView (L18-67) que resolve fileMentions de fechamento de turno e calcula reasoningHidden para AssistantMarkdown. |
| `packages/client/ui-chat/src/client/chat/ChatAside.tsx` | codigo | `apps/p2/` | [15L] Camada ChatAside (L13-15) que hospeda o slot lateral conversation.chat.aside sem afetar altura do fluxo. |
| `packages/client/ui-chat/src/client/chat/ChatFlow.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [100L] Fluxo ChatFlow (L26-100) ordenando ChatNodeSeat, ChatGroupSeat, ecos locais em isLocalSubmission (L16-18), isTranscriptEcho (L21-23) e RunningStatus. |
| `packages/client/ui-chat/src/client/chat/ChatGroupSeat.module.css` | codigo | `apps/p2/` | [166L] Estilos CSS Modules para cabeçalho .title (L5), .body rolável (L102), máscaras .fadeTop/.fadeBottom (L117-133) e .expandedBody (L151). |
| `packages/client/ui-chat/src/client/chat/ChatGroupSeat.tsx` | codigo | `apps/p2/src/web/activity/ActivityRow.tsx` | [208L] Agrupamento colapsável de etapas ChatGroupSeat (L133-208) com ProcessGroupHeader (L93-130), debounce useStableLiveProcessTitle de 150ms (L60-83) e rolagem por processo. |
| `packages/client/ui-chat/src/client/chat/ChatNodeSeat.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [179L] Assina nó individual via useChatNode/useChatNodeProcess, calcula processHidden de Turno e roteia via slot em ChatNodeSeat (L50-L179). |
| `packages/client/ui-chat/src/client/chat/ChatView.module.css` | codigo | `apps/p2/` | [460L] Estilos CSS Module da área de chat, espaçamento de fluxo, animações de steering/running, asideSlot e botão toBottom (L1-L460). |
| `packages/client/ui-chat/src/client/chat/ChatView.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [356L] Componente ChatView (L65-L330) que integra fluxo de nós, dedup de ecos/steering via observedInputs (L38-L54), TurnNavigator e rolagem. |
| `packages/client/ui-chat/src/client/chat/CommandNodeView.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [43L] Renderizadores CommandNodeView (L14-L25) para slots de comandos e ManualCompactionNodeView (L28-L43) para /compact. |
| `packages/client/ui-chat/src/client/chat/CommandStatusRow.module.css` | codigo | `apps/p2/` | [49L] Estilos CSS Module do CommandStatusRow com truncamento de resumo, cor de erro e corpo expansível (L1-L49). |
| `packages/client/ui-chat/src/client/chat/CommandStatusRow.tsx` | codigo | `apps/p2/` | [60L] Linha expansível CommandStatusRow (L23-L60) exibindo estado running/ok/error com TextShimmer e corpo pre-formatado sob demanda. |
| `packages/client/ui-chat/src/client/chat/CompactionCommandCard.tsx` | codigo | `apps/p2/` | [28L] Cartão CompactionCommandCard (L14-L28) que alterna entre CompactionItem quando há checkpoint e GenericCommandCard. |
| `packages/client/ui-chat/src/client/chat/CompactionItem.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [106L] Marcador CompactionItem (L37-L106) com contagem de itens/tokens sombreados e abertura assíncrona via AbortController na barra lateral. |
| `packages/client/ui-chat/src/client/chat/ContextBody.module.css` | codigo | `apps/p2/` | [161L] Estilos CSS Module para formulários de contexto expandido (campos, arquivos de instrução, catálogo, snapshot, relay e recall, L1-L161). |
| `packages/client/ui-chat/src/client/chat/ContextBody.tsx` | codigo | `apps/p2/` | [592L] Renderizadores form-aware OpaqueBody (L168), InstructionsBody (L247), CatalogBody (L312), SnapshotBody (L388), RecallBody (L503) e contextBody (L551). |
| `packages/client/ui-chat/src/client/chat/ContextInjectionRow.module.css` | codigo | `apps/p2/` | [68L] Estilos CSS Module para linhas de injeção de contexto e prompt de sistema com scrollport de 141px (.body L50-L64). |
| `packages/client/ui-chat/src/client/chat/ContextInjectionRow.tsx` | codigo | `apps/p2/` | [94L] Linha recolhível ContextInjectionRow (L32-L94) exibindo produtor, resumo, blocos tool-addition/removal e corpo via contextBody. |
| `packages/client/ui-chat/src/client/chat/GenericCommandCard.tsx` | codigo | `apps/p2/` | [28L] Cartão padrão GenericCommandCard (L17-L28) mapeando desfecho de comando e saída multilinha para CommandStatusRow. |
| `packages/client/ui-chat/src/client/chat/MessageIconActions.module.css` | codigo | `apps/p2/` | [116L] Estilos CSS Module da barra de ações com revelação por hover/focus em mensagens anteriores e estado indisponível (L1-L116). |
| `packages/client/ui-chat/src/client/chat/MessageIconActions.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [90L] Barra de ações MessageIconActions (L45-L90) com cópia, branch (aria-disabled), slot de uso do turno e relógio reativo. |
| `packages/client/ui-chat/src/client/chat/MessageItem.module.css` | codigo | `apps/p2/` | [358L] Estilos CSS Module para bolha de usuário (.userRow L3), divisor de histórico herdado (.inheritedHistoryRow L34), retry, erros e anexos. |
| `packages/client/ui-chat/src/client/chat/MessageItem.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [436L] Renderizadores de fluxo em MessageItem: ModelRetryItem (L64), UserStyleBubble (L180), PendingSubmissionBubble (L278), UserMessageNodeView (L333) e CompactionNodeView (L379). |
| `packages/client/ui-chat/src/client/chat/QuotaNoticeHost.tsx` | codigo | `apps/p2/src/web/ErrorToast.tsx` | [27L] Host global QuotaNoticeHost (L14-L27) que exibe notificações de cota via chain shell.quota-notice com fallback em Toast. |
| `packages/client/ui-chat/src/client/chat/ReasoningContent.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [26L] Componentes ReasoningContent (L14-L17) e DefaultReasoningBody (L24-L26) renderizando raciocínio compacto em MarkdownText. |
| `packages/client/ui-chat/src/client/chat/ReasoningRow.module.css` | codigo | `apps/p2/` | [77L] Estilos CSS Module de ReasoningRow com header sticky ao expandir (.root\[data-expanded\] L17-L22) e máscara de streaming (L59-L66). |
| `packages/client/ui-chat/src/client/chat/ReasoningRow.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [112L] Linha recolhível ReasoningRow (L49-L112) com prévia em streaming via latestCompletedParagraphFirstLine (L17-L33) e corpo via slot. |
| `packages/client/ui-chat/src/client/chat/RunningStatus.tsx` | codigo | `apps/p2/src/web/activity/ActivityRow.tsx` | [48L] Indicador RunningStatus (L25-L48) com timer local de 1s, TextShimmer, anúncio ARIA polite e modo holding invisível. |
| `packages/client/ui-chat/src/client/chat/RunningWhaleTail.tsx` | codigo | `apps/p2/` | [19L] Ícone decorativo RunningWhaleTail (L11-L20) alternando máscara animada e SVG estático conforme suporte do navegador. |
| `packages/client/ui-chat/src/client/chat/StatsPills.module.css` | codigo | `apps/p2/` | [63L] Estilos CSS Module para pílulas compactas de estatísticas no dock do compositor (L1-L63). |
| `packages/client/ui-chat/src/client/chat/StatsPills.tsx` | codigo | `apps/p2/src/web/SessionStats.tsx` | [348L] Pílulas ActivityPill (L251) e UsagePill (L297) com velocidade, cache hit, contagens e fallback local deriveStats (L53-L84). |
| `packages/client/ui-chat/src/client/chat/SystemPromptRow.tsx` | codigo | `apps/p2/` | [50L] Divulgação recolhível SystemPromptRow (L25-L44) e SystemPromptNodeView (L46-L50) exibindo texto bruto do prompt de sistema. |
| `packages/client/ui-chat/src/client/chat/TurnNavigator.module.css` | codigo | `apps/p2/` | [224L] Estilos CSS Module do trilho lateral de turnos com máscara de fade (.fadeTop/.fadeBottom L63-L79) e tooltip de prévia (L155-L176). |
| `packages/client/ui-chat/src/client/chat/TurnNavigator.tsx` | codigo | `apps/p2/plugins/tree/TreePanel.tsx` | [295L] Trilho virtualizado TurnNavigator (L81-L295) via @tanstack/react-virtual com marcas de passo fixo, foco acessível e prévia por turno. |
| `packages/client/ui-chat/src/client/chat/TurnProcessNodeView.module.css` | codigo | `apps/p2/` | [62L] Estilos CSS Module do botão TurnProcessNodeView com borda inferior, chevron rotativo e números tabulares (L1-L62). |
| `packages/client/ui-chat/src/client/chat/TurnProcessNodeView.tsx` | codigo | `apps/p2/src/web/activity/ActivityRow.tsx` | [62L] Controle TurnProcessNodeView (L10-L62) que anuncia status do turno fechado, formata duração e alterna o dobramento de etapas. |
| `packages/client/ui-chat/src/client/chat/TurnTailNodeView.module.css` | codigo | `apps/p2/` | [12L] Estilos CSS Module de layout vertical e margem da barra de ações em TurnTailNodeView (L1-L12). |
| `packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [81L] Rodapé de turno TurnTailNodeView (L28-L81) com slot turnTail, ações de assistente, botão de fork em data.seq e TurnUsagePanel. |
| `packages/client/ui-chat/src/client/chat/TurnTriggerNodeView.module.css` | codigo | `apps/p2/` | [50L] Estilos CSS Module do cartão TurnTriggerNodeView com cabeçalho clicável, ícone, horário e conteúdo rolável (L1-L50). |
| `packages/client/ui-chat/src/client/chat/TurnTriggerNodeView.tsx` | codigo | `apps/p2/` | [57L] Cartão TurnTriggerNodeView (L30-L57) renderizando ícone por origem do gatilho ou faixa compacta de continuação com NoticeBody. |
| `packages/client/ui-chat/src/client/chat/TurnUsagePanel.module.css` | codigo | `apps/p2/` | [79L] Estilos CSS Module da pílula TurnUsagePanel colapsando rótulo abaixo de 480px (.trigger L17-L79). |
| `packages/client/ui-chat/src/client/chat/TurnUsagePanel.tsx` | codigo | `apps/p2/src/web/CostPanel.tsx` | [110L] Pílula TurnUsagePanel (L32-L110) abrindo diálogo ancorado via CSS com rotas de modelo, taxa de cache hit e detalhamento de tokens. |
| `packages/client/ui-chat/src/client/chat/UserContent.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [60L] Renderizador reutilizável UserContent (L15-L60) organizando anexos de imagem/arquivo, bolha via factory slot e referências. |
| `packages/client/ui-chat/src/client/chat/accessibility.module.css` | codigo | `apps/p2/` | [8L] Classe utilitária CSS .visuallyHidden para ocultação visual acessível (L1-L8). |
| `packages/client/ui-chat/src/client/chat/compaction-preview.ts` | codigo | `apps/p2/` | [76L] Fábrica compactionRows (L14-L56) e parser summaryText (L62-L76) para buscar resumos de compactação via RPC e abrir na barra lateral. |
| `packages/client/ui-chat/src/client/chat/flow-motion.ts` | codigo | `apps/p2/src/web/use-chat-scroll.ts` | [556L] Motor createFlowMotion (L150-L503) e hooks useFlowHidden/useMotionHidden coordenando lotes rAF de dobra/revelação com o viewport. |
| `packages/client/ui-chat/src/client/chat/message-chrome.ts` | codigo | `apps/p2/src/web/Time.tsx` | [100L] Helpers temporais e de taxa: startOfLocalDay (L24), msUntilNextLocalMidnight (L35), formatRunDuration (L54), formatTokensPerSecond (L71) e formatMessageClock (L86). |
| `packages/client/ui-chat/src/client/chat/register-node-renderers.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [104L] Função registerChatNodeRenderers (L29-L104) registrando todos os tipos de nó e slots filhos no registro conversation.chat.node. |
| `packages/client/ui-chat/src/client/chat/render-entry.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [16L] Função chatRenderKey (L10-L16) gerando chaves React únicas serializadas para entradas node (com groupPart) e group. |
| `packages/client/ui-chat/src/client/chat/searchable-hidden.ts` | codigo | `apps/p2/` | [45L] Hook useSearchableHidden (L18-L45) que aplica hidden="until-found", protege foco ativo e reage ao evento beforematch. |
| `packages/client/ui-chat/src/client/chat/stat-dialog.module.css` | codigo | `apps/p2/` | [149L] Estilos CSS Module com CSS Anchor Positioning e @position-try compartilhados pelos diálogos de estatísticas (L1-L149). |
| `packages/client/ui-chat/src/client/chat/stat-dialog.ts` | codigo | `apps/p2/` | [55L] Hook useStatDialog (L21-L55) fornecendo estado de abertura, nome de âncora único e fechamento por Escape ou clique/ponteiro externo. |
| `packages/client/ui-chat/src/client/chat/step-process.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [28L] Função processTitle (L11-L28) compondo título localizado para grupos fechados de etapas a partir das 3 categorias principais. |
| `packages/client/ui-chat/src/client/chat/text-interaction.ts` | codigo | `apps/p2/` | [298L] Hook useTextInteraction (L89-L298) que rastreia seleção/contextmenu em fontes marcadas e posiciona a superfície flutuante dentro dos limites visíveis. |
| `packages/client/ui-chat/src/client/chat/text-selection.ts` | codigo | `apps/p2/` | [180L] Utilitários readTextSelection (L156-L166) e selectedText (L172-L180) projetando texto DOM visível com separadores de bloco, tabela e KaTeX. |
| `packages/client/ui-chat/src/client/chat/token-format.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [98L] Formatadores formatTokens (L9), formatExactTokens (L23) e formatCacheHitPercent (L67-L98) preservando precisão sub-100% em hits parciais. |
| `packages/client/ui-chat/src/client/chat/turn-assistant.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [10L] Helper assistantText (L8-L10) concatenando blocos de tipo text em uma resposta do assistente. |
| `packages/client/ui-chat/src/client/chat/turn-rail-items.ts` | codigo | `apps/p2/plugins/tree/toc.ts` | [89L] Função mergeTurnRailItems (L63-L89) combinando turnOutline remoto com itens carregados e mantendo âncoras ordenadas por turno. |
| `packages/client/ui-chat/src/client/chat/turn-trigger.ts` | codigo | `apps/p2/` | [88L] Função turnTriggerDetails (L35-L88) mapeando source de turn-trigger para chave de título, ícone e modo compacto. |
| `packages/client/ui-chat/src/client/chat/use-calendar-day.ts` | codigo | `apps/p2/` | [25L] Hook useCalendarDay (L12-L25) com temporizador até a próxima meia-noite local para atualizar rótulos relativos de hora. |
| `packages/client/ui-chat/src/client/chat/use-chat-navigation.ts` | codigo | `apps/p2/src/web/use-chat-scroll.ts` | [309L] Classe ChatNavigation (L31-L292) e hook useChatNavigation (L300-L309) gerenciando saltos para turnos carregados/não-carregados e paginação de histórico. |
| `packages/client/ui-chat/src/client/chat/use-chat-reading.ts` | codigo | `apps/p2/src/web/use-chat-scroll.ts` | [283L] Classe ChatReading (L27-L260) e hook useChatReading (L269-L283) controlando follow-tail, restauração de posição, amostragem e turno ativo. |
| `packages/client/ui-chat/src/client/chat/use-chat-scroll.ts` | codigo | `apps/p2/src/web/use-chat-scroll.ts` | [209L] Hook compositor useChatScroll (L51-L209) conectando ChatViewport, ChatReading, ChatNavigation e movimento de dobra ao ciclo React. |
| `packages/client/ui-chat/src/client/chat/use-chat-viewport.ts` | codigo | `apps/p2/src/web/use-chat-scroll.ts` | [1130L] Controlador ChatViewport (L750-1110) e hook useChatViewport (L1116-1130) gerenciando ancoragem de turno, compensação de paginação interna/externa e bloqueio de prepend. |
| `packages/client/ui-chat/src/client/chat/use-disclosure.ts` | codigo | `apps/p2/` | [35L] Hooks useDisclosure (L11-21) e bindDisclosure (L28-35) mantendo estado colapsável local resetado por geração via ObservableSnapshot. |
| `packages/client/ui-chat/src/client/chat/use-process-scroll.ts` | codigo | `apps/p2/src/web/activity/ThoughtSlot.tsx` | [88L] Hook useProcessScroll (L19-88) gerenciando rolagem interna limitada, fades de borda e interrupção por entrada em grupos de processo. |
| `packages/client/ui-chat/src/client/chat/use-scroll-follow.ts` | codigo | `apps/p2/src/web/use-chat-scroll.ts` | [182L] Controlador ScrollFollow (L22-171) e hook useScrollFollow (L179-182) coordenando intenção de seguir o fim, animações nativas e reduced-motion. |
| `packages/client/ui-chat/src/client/chat/use-turn-data.ts` | codigo | `apps/p2/` | [23L] Hook useTurnDataValue (L17-23) assinando chave de dados do turno em ConversationLocationDataStore via useSyncExternalStore. |
| `packages/client/ui-chat/src/client/contract/assistant-content.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [15L] Helper hasAssistantReplyContent (L9-15) verificando conteúdo visível de resposta além de blocos de raciocínio e chamada de ferramenta. |
| `packages/client/ui-chat/src/client/contract/chat-nodes.ts` | codigo | `apps/p2/src/web/transcript.ts` | [135L] Contratos de nós finais do Chat (ChatNodeDataMap L25, ChatNode L31-36, TurnTokenUsage L78-92, isSettledTool L124-127). |
| `packages/client/ui-chat/src/client/contract/chat-visibility.ts` | codigo | `apps/p2/` | [20L] Predicado isVisibleChatNode (L10-20) ocultando prompts de sistema, comandos permission e toggles team sem erro. |
| `packages/client/ui-chat/src/client/contract/group-tree.ts` | codigo | `apps/p2/` | [37L] Hierarquia ChatGroupTree (L25) e predicado isAtOrOutside (L35-37) definindo fronteiras de troca, entrada, turno e processo. |
| `packages/client/ui-chat/src/client/contract/process-groups.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [30L] Contratos de categoria e resumo de grupos de processo (ProcessActivity L4-5, ProcessGroupData L20-24). |
| `packages/client/ui-chat/src/client/contract/slots.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [522L] Declarações de slots e factories Cordis do Chat (ChatViewInjected L324-362, SlotFactoryMap L413-427, SlotMap L429-521). |
| `packages/client/ui-chat/src/client/contract/snapshot.ts` | codigo | `apps/p2/src/web/transcript.ts` | [171L] Contratos do snapshot incremental do Chat (ChatNodeStore L33-56, ChatSnapshot L112-119, EMPTY\_CHAT\_SNAPSHOT L147-172). |
| `packages/client/ui-chat/src/client/contract/store.ts` | codigo | `apps/p2/` | [17L] Interfaces do estado de visualização do Chat por sessão (TurnProcessViewEntry L7-12, ChatStoreState L15-17). |
| `packages/client/ui-chat/src/client/contract/turn-metrics.ts` | codigo | `apps/p2/` | [43L] Cálculo de métricas por step de assistente (StepReading L8-15, assistantStepReading L34-43 para TTFT, decodeMs e outputTokens). |
| `packages/client/ui-chat/src/client/contract/turn-process.ts` | codigo | `apps/p2/` | [58L] Contrato TurnProcessSpec (L4-18) com comparador sameTurnProcessSpec (L26-36) e helpers isSubagentDelegationTool/turnProcessAlwaysOpen. |
| `packages/client/ui-chat/src/client/conversation-nodes/assistant.ts` | codigo | `apps/p2/src/web/transcript.ts` | [384L] Definição assistantDefinition (L304-367) gerenciando deltas de streaming, reset por retry, interrupção e nós finais por step. |
| `packages/client/ui-chat/src/client/conversation-nodes/chat-snapshot-builder.ts` | codigo | `apps/p2/src/web/transcript.ts` | [1246L] Construtor incremental ChatSnapshotBuilder (L1084-1216) mantendo store por chave, índices de localização/navegação, skills e slice legado. |
| `packages/client/ui-chat/src/client/conversation-nodes/command.ts` | codigo | `apps/p2/` | [219L] Definição commandDefinition (L166-208) correlacionando comandos slash com ciclos de compactação manual (manual-compaction). |
| `packages/client/ui-chat/src/client/conversation-nodes/common.ts` | codigo | `apps/p2/` | [83L] Offsets sintéticos CHAT\_SYNTHETIC\_SEQ\_OFFSETS (L16-22) e factory chatNode (L53-75) compartilhados entre definições de nós. |
| `packages/client/ui-chat/src/client/conversation-nodes/compaction.ts` | codigo | `apps/p2/src/web/transcript.ts` | [89L] Definição compactionDefinition (L43-81) projetando progresso, erro, interrupção e marcador de checkpoint de compactação automática. |
| `packages/client/ui-chat/src/client/conversation-nodes/event-projection.ts` | codigo | `apps/p2/src/web/transcript.ts` | [179L] Conversores de eventos para visão do Chat (contextProducer L60-76, toAssistantBlocks L105-107, displayFailure L149-160 mascarando AUTH). |
| `packages/client/ui-chat/src/client/conversation-nodes/fallback.ts` | codigo | `apps/p2/` | [41L] Fallback unknownFallbackDefinition (L16-33) renderizando eventos append de superfície não reivindicados. |
| `packages/client/ui-chat/src/client/conversation-nodes/group-tree-segments.ts` | codigo | `apps/p2/` | [91L] Classe GroupTreeSegments (L15-91) rastreando segmentos consecutivos de turnos por posição groupTree em tempo incremental. |
| `packages/client/ui-chat/src/client/conversation-nodes/inbox.ts` | codigo | `apps/p2/src/web/transcript.ts` | [148L] Definições nextStepInboxDefinition (L136) e nextTurnInboxDefinition (L139) reconstruindo claims da inbox via agent/inbox/spliced. |
| `packages/client/ui-chat/src/client/conversation-nodes/inherited-history.ts` | codigo | `apps/p2/` | [41L] Definição inheritedHistoryDefinition (L17-33) projetando divisor no último marcador session/end-seed herdado. |
| `packages/client/ui-chat/src/client/conversation-nodes/message.ts` | codigo | `apps/p2/src/web/transcript.ts` | [182L] Definições messageDefinition (L83-160) e developerMessageDefinition (L163-174) classificando user, steering, context e turn-trigger. |
| `packages/client/ui-chat/src/client/conversation-nodes/process-activity.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [170L] Agregador processActivity (L136-170) classificando ferramentas recursivas, contando categorias e truncando detalhe ao vivo. |
| `packages/client/ui-chat/src/client/conversation-nodes/process-groups.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [303L] Agrupador incremental ProcessState (L200-294) e processGroupDefinition (L297-303) segmentando passos do turno e preservando identidades de grupo. |
| `packages/client/ui-chat/src/client/conversation-nodes/register.ts` | codigo | `apps/p2/` | [40L] Função registerConversationNodes (L23-40) registrando todas as definições de nós, view chat e agrupamento no uiConversation. |
| `packages/client/ui-chat/src/client/conversation-nodes/request-prompt.ts` | codigo | `apps/p2/` | [169L] Definições systemMessageDefinition (L65-90) e requestPromptDefinition (L99-157) gerenciando cards ocultos de prompt do sistema. |
| `packages/client/ui-chat/src/client/conversation-nodes/retry.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [97L] Definição retryDefinition (L41-89) agrupando tentativas llm/retry por retryId com marcação de cancelamento ao fechar step/turno. |
| `packages/client/ui-chat/src/client/conversation-nodes/tool.ts` | codigo | `apps/p2/src/web/transcript.ts` | [371L] Definição toolDefinition (L292-353) integrando deltas parciais, despacho PTC aninhado (acceptsEdge L173-196) e interrupção. |
| `packages/client/ui-chat/src/client/conversation-nodes/turn-error.ts` | codigo | `apps/p2/src/web/transcript.ts` | [120L] Definição turnErrorDefinition (L80-113) projetando falhas terminais, sign-out e interrupções de processo a partir de turn/end. |
| `packages/client/ui-chat/src/client/conversation-nodes/turn-max-tokens.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [82L] Definição turnMaxTokensDefinition (L47-74) ancorando aviso de limite de tokens entre o assistente final e o turn-tail. |
| `packages/client/ui-chat/src/client/conversation-nodes/turn-navigation.ts` | codigo | `apps/p2/plugins/tree/toc.ts` | [97L] Projeção turnNavigationItem (L79-97) e preview (L19-41) extraindo resumos limitados (50/120 chars) para o trilho de turnos. |
| `packages/client/ui-chat/src/client/conversation-nodes/turn-process-presentation.ts` | codigo | `apps/p2/` | [149L] Projetor ChatTurnProcessProjector (L84-149) derivando fatos entre nós sobre processo externo e entrada intercalada no turno. |
| `packages/client/ui-chat/src/client/conversation-nodes/turn-process.ts` | codigo | `apps/p2/` | [374L] Definições turnProcessDefinition (L250-343) e processEvidenceDefinition (L117-130) determinando escopo do processo e resposta final. |
| `packages/client/ui-chat/src/client/conversation-nodes/turn-tail.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [164L] Definição turnTailDefinition (L104-140) calculando fechamento do turno, disponibilidade de branch e uso de tokens via deriveTurnTokenUsage. |
| `packages/client/ui-chat/src/client/fence/FenceLayers.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [33L] Camadas MathFenceLayer (L21-23) e DiffFenceLayer (L30-33) renderizando fences math após streaming e fences diff/patch unificados. |
| `packages/client/ui-chat/src/client/fence/register.ts` | codigo | `apps/p2/` | [22L] Função registerFenceLayers (L12-22) registrando renderizadores de fences math, diff e patch no slot correspondente. |
| `packages/client/ui-chat/src/client/file-path.ts` | codigo | `apps/p2/` | [15L] Helper sessionFilePath (L13-15) resolvendo referências de arquivo contra o diretório ativo da sessão. |
| `packages/client/ui-chat/src/client/index.ts` | codigo | `apps/p2/src/api/v1/web.ts` | [70L] Barrel do plugin client Chat exportando apply/inject, tipos públicos e extensão de ChatNodeDataMap. |
| `packages/client/ui-chat/src/client/locale.ts` | codigo | `apps/p2/` | [1719L] Dicionários i18n do Chat em 8 idiomas (zh, en, ja, es, fr, de, ru, pt) tipados contra ChatKey. |
| `packages/client/ui-chat/src/client/markdown-labels.ts` | codigo | `apps/p2/` | [16L] Adaptador markdownLabels (L11-16) mapeando chaves i18n do Chat para rótulos dos blocos Markdown. |
| `packages/client/ui-chat/src/client/model/conversation-context.ts` | codigo | `apps/p2/` | [24L] Tipos ConversationContext (L9-24) e ConversationContextOriginKind (L6) representando gerações imutáveis de contexto do modelo. |
| `packages/client/ui-chat/src/client/model/steering-history.ts` | codigo | `apps/p2/` | [64L] Classe SteeringHistory (L26-64) reconstruindo identidade de steering humano a partir de eventos agent/inbox/spliced. |
| `packages/client/ui-chat/src/client/model/tool-call-tree.ts` | codigo | `apps/p2/src/web/transcript.ts` | [204L] Classe ToolCallTree (L30-204) pareando subchamadas PTC com validação anti-ciclo e limite MAX\_TOOL\_CALL\_TREE\_DEPTH=256. |
| `packages/client/ui-chat/src/client/performance-usage.ts` | codigo | `apps/p2/` | [34L] Classe PerformanceUsagePolicy (L7-34) conciliando preferência local de detalhe de uso com ConfigForm do host. |
| `packages/client/ui-chat/src/client/presentation-policy.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [109L] Política presentationPolicyFor (L80-86) e derivePresentationPolicy (L95-109) combinando modo de detalhes, timing de colapso e respostas visíveis. |
| `packages/client/ui-chat/src/client/reasoning-text.ts` | codigo | `apps/p2/` | [25L] Helper reasoningText (L8-25) removendo bloco inicial &lt;signature&gt;...&lt;/signature&gt; de textos de raciocínio. |
| `packages/client/ui-chat/src/client/settings/LinkOpeningRow.tsx` | codigo | `apps/p2/` | [47L] Componente LinkOpeningRow (L30-47) permitindo escolher abertura de links na barra lateral ou navegador padrão. |
| `packages/client/ui-chat/src/client/settings/PerformanceUsageRow.tsx` | codigo | `apps/p2/` | [46L] Componente PerformanceUsageRow (L31-46) expondo seletor de modo compacto ou detalhado para métricas de desempenho e uso. |
| `packages/client/ui-chat/src/client/settings/PreferenceRow.module.css` | codigo | `apps/p2/` | [66L] Estilos CSS Modules para layout de duas colunas das linhas de preferência em Settings. |
| `packages/client/ui-chat/src/client/settings/PreferenceRow.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [59L] Componente PreferenceRow (L11-59) renderizando linha de configuração com Menu em portal e restauração de foco. |
| `packages/client/ui-chat/src/client/settings/TranscriptViewRow.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [93L] Componente TranscriptViewRow (L57-93) renderizando seletores de nível de detalhe, timing de colapso e respostas após colapso. |
| `packages/client/ui-chat/src/client/stores.ts` | codigo | `apps/p2/` | [62L] Store createChatStore (L51-62) e seletor turnProcessOpen (L37-45) persistindo abertura manual do processo por turno. |
| `packages/client/ui-chat/src/client/transcript-view.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [81L] Classe TranscriptViewPolicy (L13-81) sincronizando modo de transcrição, timing e respostas dobradas com migração de legados. |
| `packages/client/ui-chat/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambient de tipos para \*.module.css e \*.css. |
| `packages/client/ui-chat/src/index.ts` | codigo | `apps/p2/src/runtime/settings.ts` | [45L] Entrypoint host declarando Config Schemastery (L32-38) e registrando preferências de chat em apply (L43-45). |
| `packages/client/ui-chat/tests/apply-inject.client.spec.tsx` | teste | `apps/p2/plugins/chat/web.tsx` | [640L] Testa injeção Cordis, links, compactação, arquivos e grupo |
| `packages/client/ui-chat/tests/approval-command.client.spec.tsx` | teste | `apps/p2/` | [66L] Testa extração de comando e visualização ApprovalCommand |
| `packages/client/ui-chat/tests/aside-styles.client.spec.ts` | teste | `apps/p2/` | [43L] Verifica declarações CSS da camada lateral asideSlot |
| `packages/client/ui-chat/tests/assistant-markdown-path-images.client.spec.tsx` | teste | `apps/p2/src/web/Markdown.tsx` | [100L] Testa conversão e bloqueio de imagens locais em Markdown |
| `packages/client/ui-chat/tests/chat-apply.client.spec.tsx` | teste | `apps/p2/plugins/chat/web.tsx` | [521L] Testa registro de slots, preferências e ações do chat |
| `packages/client/ui-chat/tests/chat-branch-tails.client.spec.tsx` | teste | `apps/p2/src/web/Chat.tsx` | [1173L] Testa nós de contexto, retry, relógio e cópia |
| `packages/client/ui-chat/tests/chat-font-axis-styles.client.spec.ts` | teste | `apps/p2/` | [181L] Verifica declarações CSS de escala tipográfica e revelação |
| `packages/client/ui-chat/tests/chat-history-intent.client.spec.ts` | teste | `apps/p2/src/web/use-chat-scroll.ts` | [130L] Testa consumo automático e manual de páginas antigas |
| `packages/client/ui-chat/tests/chat-node-bottom.client.spec.ts` | teste | `apps/p2/src/web/transcript.ts` | [183L] Testa associações bottomSource do último turno em snapshots |
| `packages/client/ui-chat/tests/chat-node-source.client.spec.ts` | teste | `apps/p2/src/web/transcript.ts` | [90L] Testa fontes chaveadas O(1) e projeção de skills |
| `packages/client/ui-chat/tests/chat-scroll-overflow.client.spec.ts` | teste | `apps/p2/` | [24L] Verifica clipping horizontal CSS no scroller do chat |
| `packages/client/ui-chat/tests/chat-scroll.client.spec.tsx` | teste | `apps/p2/src/web/use-chat-scroll.ts` | [773L] Testa ancoragem de scroll e matriz de fold |
| `packages/client/ui-chat/tests/chat-snapshot-fixture.client.ts` | teste | `apps/p2/` | [574L] Fixture que adapta slices legados em ChatSnapshot canônico |
| `packages/client/ui-chat/tests/chat-stats.client.spec.tsx` | teste | `apps/p2/src/web/SessionStats.tsx` | [555L] Testa deriveStats, formatadores e diálogos de métricas |
| `packages/client/ui-chat/tests/chat-store.client.spec.ts` | teste | `apps/p2/src/web/activity/ActivitySheet.tsx` | [47L] Testa persistência manual de expansão em createChatStore |
| `packages/client/ui-chat/tests/chat-view.client.spec.tsx` | teste | `apps/p2/src/web/Chat.tsx` | [4980L] Suíte jsdom completa de ChatView, scroll, echo e fold |
| `packages/client/ui-chat/tests/chat-viewport.client.spec.ts` | teste | `apps/p2/` | [721L] Testa ChatViewport: ResizeObserver, âncora de paginação e busca binária |
| `packages/client/ui-chat/tests/chat-visibility.client.spec.ts` | teste | `apps/p2/` | [66L] Testa isVisibleChatNode ocultando team/permission e exibindo context |
| `packages/client/ui-chat/tests/compaction-item.client.spec.tsx` | teste | `apps/p2/` | [132L] Testa CompactionItem: requisição única, retry e cancelamento por AbortSignal |
| `packages/client/ui-chat/tests/config.host.spec.ts` | teste | `apps/p2/` | [78L] Testa registro e validação de configurações ui-chat no host Cordis |
| `packages/client/ui-chat/tests/context-menu.client.spec.tsx` | teste | `apps/p2/` | [29L] Testa contextMenuHook em links Markdown e alvos explícitos de plugin |
| `packages/client/ui-chat/tests/conversation-node-definitions.client.spec.ts` | teste | `apps/p2/` | [3253L] Testa definições de nós de conversa, paginação, retries e compactação |
| `packages/client/ui-chat/tests/conversation.client.spec.ts` | teste | `apps/p2/` | [60L] Testa projeção de blocos assistente, falhas e deltas não vazios |
| `packages/client/ui-chat/tests/coverage-tails.client.spec.tsx` | teste | `apps/p2/` | [90L] Testa AssistantMarkdown em bordas de citação, fallback e blocos vazios |
| `packages/client/ui-chat/tests/event-projection.client.spec.ts` | teste | `apps/p2/` | [110L] Testa contextProducer, contextForm e sessionRecallLabels para fontes duráveis |
| `packages/client/ui-chat/tests/fence-layers.client.spec.tsx` | teste | `apps/p2/` | [39L] Testa camadas de bloco Markdown para KaTeX e diff unificado |
| `packages/client/ui-chat/tests/fence-slot.client.spec.tsx` | teste | `apps/p2/` | [154L] Testa slot de fence Markdown integrado ao runtime de conversa |
| `packages/client/ui-chat/tests/flow-motion-scope.client.spec.tsx` | teste | `apps/p2/` | [58L] Testa isolamento de motion entre viewports e hidden="until-found" imediato |
| `packages/client/ui-chat/tests/flow-motion.client.spec.tsx` | teste | `apps/p2/` | [675L] Testa createFlowMotion: lotes de dobra, revelação, cancelamento e reduced-motion |
| `packages/client/ui-chat/tests/fold-follow.client.spec.ts` | teste | `apps/p2/` | [284L] Testa ChatReading e reclaimBelow durante dobras e rolagem do leitor |
| `packages/client/ui-chat/tests/gate-branch-tails.client.spec.tsx` | teste | `apps/p2/` | [81L] Testa estado de raciocínio e fallback de ActivityPill/UsagePill sem projeções |
| `packages/client/ui-chat/tests/group-tree-segments.client.spec.ts` | teste | `apps/p2/` | [116L] Testa GroupTreeSegments na delimitação de segmentos do último turno |
| `packages/client/ui-chat/tests/image-labels.client.spec.tsx` | teste | `apps/p2/` | [139L] Testa agrupamento e slot de imagens em AssistantMarkdown |
| `packages/client/ui-chat/tests/performance-usage.client.spec.ts` | teste | `apps/p2/` | [38L] Testa PerformanceUsagePolicy com atualizações otimistas e descarte de assinatura |
| `packages/client/ui-chat/tests/presentation-fixture.client.ts` | teste | `apps/p2/` | [10L] Fixture de política de apresentação detailed para testes de componentes |
| `packages/client/ui-chat/tests/presentation-policy.client.spec.tsx` | teste | `apps/p2/` | [105L] Testa derivePresentationPolicy e renderização seletiva das 16 combinações de modo |
| `packages/client/ui-chat/tests/process-groups.client.spec.ts` | teste | `apps/p2/` | [564L] Testa ProcessState, truncamento por grafemas e resegmentação incremental por turno |
| `packages/client/ui-chat/tests/quota-notice.client.spec.tsx` | teste | `apps/p2/` | [271L] Testa overlay global de cota apenas em eventos ao vivo |
| `packages/client/ui-chat/tests/reasoning-component-fixture.tsx` | teste | `apps/p2/` | [35L] Fixture stub de slots e factories para componentes de raciocínio |
| `packages/client/ui-chat/tests/reasoning-content.client.spec.tsx` | teste | `apps/p2/` | [93L] Testa factory conversation.chat.reasoning.content, labels e ciclo de plugin |
| `packages/client/ui-chat/tests/reasoning-render-fixture.tsx` | teste | `apps/p2/` | [70L] Fixture de runtime SlotTestRuntime para testes de renderização de raciocínio |
| `packages/client/ui-chat/tests/reasoning-row.client.spec.tsx` | teste | `apps/p2/` | [448L] Testa ReasoningRow: prévia em streaming, expansão, modos e âncoras sticky |
| `packages/client/ui-chat/tests/reasoning-text.client.spec.ts` | teste | `apps/p2/` | [14L] Testa preservação literal de texto em reasoningText |
| `packages/client/ui-chat/tests/running-status.client.spec.tsx` | teste | `apps/p2/` | [82L] Testa RunningStatus: temporizador por turno, pausa e duração não negativa |
| `packages/client/ui-chat/tests/running-whale-tail.client.spec.tsx` | teste | `apps/p2/` | [63L] Testa RunningWhaleTail e validação binária dos 60 frames do APNG |
| `packages/client/ui-chat/tests/scroll-follow.client.spec.ts` | teste | `apps/p2/` | [227L] Testa ScrollFollow: piso fracionário, retargeting suave, interrupção e reduced-motion |
| `packages/client/ui-chat/tests/skill-name-projector.client.spec.ts` | teste | `apps/p2/` | [103L] Testa SkillNameProjector decorando mensagens diretas sem varrer a store |
| `packages/client/ui-chat/tests/sticky-header-styles.client.spec.ts` | teste | `apps/p2/` | [41L] Testa regras CSS de cabeçalho sticky de ReasoningRow e compactionButton |
| `packages/client/ui-chat/tests/system-prompt-row.client.spec.tsx` | teste | `apps/p2/` | [62L] Testa SystemPromptNodeView montando corpo opaco apenas quando expandido |
| `packages/client/ui-chat/tests/text-interaction.client.spec.tsx` | teste | `apps/p2/` | [375L] Testa useTextInteraction: superfície de citação, menu de contexto e invalidação |
| `packages/client/ui-chat/tests/text-selection.client.spec.tsx` | teste | `apps/p2/` | [276L] Testa readTextSelection e selectedText filtrando KaTeX, ocultos e controles Markdown |
| `packages/client/ui-chat/tests/tool-call-tree.client.spec.ts` | teste | `apps/p2/` | [90L] Testa ToolCallTree rejeitando ciclos e profundidade acima de MAX\_TOOL\_CALL\_TREE\_DEPTH |
| `packages/client/ui-chat/tests/tool-preparation.client.spec.ts` | teste | `apps/p2/` | [382L] Testa preparação de chamadas em streaming via PartialArguments e replay durável |
| `packages/client/ui-chat/tests/tool-updates.client.spec.tsx` | teste | `apps/p2/` | [51L] Testa ContextInjectionRow exibindo adições e remoções de ferramentas por localidade |
| `packages/client/ui-chat/tests/transcript-view-policy.client.spec.ts` | teste | `apps/p2/` | [195L] Testa TranscriptViewPolicy sem storage do navegador e migração de modos |
| `packages/client/ui-chat/tests/transcript-view-row.client.spec.tsx` | teste | `apps/p2/` | [287L] Testes Vitest/jsdom para TranscriptViewRow, LinkOpeningRow e PerformanceUsageRow. |
| `packages/client/ui-chat/tests/turn-metrics.client.spec.ts` | teste | `apps/p2/src/runtime/conversation-stats.ts` | [76L] Testes unitários de assistantStepReading e formatação de cache/throughput. |
| `packages/client/ui-chat/tests/turn-navigator-fixture.ts` | teste | `apps/p2/` | [60L] Fixture jsdom de ResizeObserver e scrollTo para TurnNavigator. |
| `packages/client/ui-chat/tests/turn-navigator.client.spec.tsx` | teste | `apps/p2/plugins/tree/TreePanel.tsx` | [155L] Testes de virtualização, foco e tooltips em TurnNavigator. |
| `packages/client/ui-chat/tests/turn-process-tail.client.spec.ts` | teste | `apps/p2/src/web/transcript.ts` | [137L] Testes de ConversationNodeAssembler com janelas parciais e stream ao vivo. |
| `packages/client/ui-chat/tests/turn-rail-items.client.spec.ts` | teste | `apps/p2/` | [77L] Testes unitários de mergeTurnRailItems entre outline e itens carregados. |
| `packages/client/ui-chat/tests/turn-tail-spacing.client.spec.ts` | teste | `apps/p2/` | [78L] Testes de seletores CSS para espaçamento e animação de turnos. |
| `packages/client/ui-chat/tests/turn-trigger.client.spec.tsx` | teste | `apps/p2/` | [145L] Testes de TurnTriggerNodeView e turnTriggerDetails em eventos de turno. |
| `packages/client/ui-chat/tests/turn-usage-panel.client.spec.tsx` | teste | `apps/p2/src/web/CostPanel.tsx` | [107L] Testes de diálogo TurnUsagePanel com detalhamento de tokens e cache. |
| `packages/client/ui-chat/tests/use-disclosure.client.spec.tsx` | teste | `apps/p2/` | [99L] Testes de estado independente e reset em useDisclosure e bindDisclosure. |
| `packages/client/ui-chat/tests/user-content-component-fixture.tsx` | teste | `apps/p2/` | [27L] Fixture React ligando UserContent a createUserTextFixture para testes. |
| `packages/client/ui-chat/tests/user-content.client.spec.tsx` | teste | `apps/p2/src/web/Chat.tsx` | [284L] Testes da fábrica UserContent com anexos, referências interativas e sessão. |
| `packages/client/ui-chat/tests/user-origin-slot.client.spec.tsx` | teste | `apps/p2/src/web/Chat.tsx` | [139L] Testes de UserMessageNodeView para slot de origem acima da mensagem. |
| `packages/client/ui-chat/tests/views-type-chain.client.spec.tsx` | teste | `apps/p2/` | [30L] Testes negativos de tipo \[USER\_0\] para cadeia de slots Chat. |
| `packages/client/ui-chat/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração clientBundle tsdown para pacote ui-chat. |
| `packages/client/ui-commands/src/client/PopupSelectView.module.css` | codigo | `apps/p2/` | [143L] Estilos CSS Module do cartão flutuante, viewport, badges, busca e erro de PopupSelectView (L3-L143). |
| `packages/client/ui-commands/src/client/PopupSelectView.tsx` | codigo | `apps/p2/src/web/command-menu/CommandMenu.tsx` | [214L] Componente React PopupSelectView (L43-L214) que renderiza grupos, filtro local, confirmação RiskConfirmation e navegação de teclado no slot overlay. |
| `packages/client/ui-commands/src/client/contract.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [145L] Contrato de tipos congelado CommandUiContract (L130-L145) com SelectOption, PopupSelectSpec, ActionSpec, CommandContribution e CommandDecoration (L12-L145). |
| `packages/client/ui-commands/src/client/directory.ts` | codigo | `apps/p2/src/runtime/tui-commands.ts` | [185L] Cache de catálogo por sessão CommandDirectory (L35-L156) com guarda de epoch, invalidateAll, resetSession, resetConnected e ensureReady abortável. |
| `packages/client/ui-commands/src/client/index.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [76L] Ponto de entrada Cordis apply (L59-L76) que registra locales, monta CommandUiRuntime e injeta PopupSelectView em conversation.input.overlay. |
| `packages/client/ui-commands/src/client/locales.ts` | codigo | `apps/p2/` | [267L] Dicionários command em 8 idiomas (L11-L267) com rótulos, descrições, tokens de entrada e avisos de popup/anexos. |
| `packages/client/ui-commands/src/client/option-groups.ts` | codigo | `apps/p2/` | [24L] Helper groupOptions (L15-L24) que agrupa SelectOption preservando a ordem da primeira ocorrência de cada grupo. |
| `packages/client/ui-commands/src/client/popup.ts` | codigo | `apps/p2/src/web/command-menu/List.tsx` | [317L] Controlador headless PopupSelectController (L138-L317) e filterOptions (L99-L102) com SnapshotStore, confirmação em duas etapas e guarda de identidade contra corridas. |
| `packages/client/ui-commands/src/client/presentation.ts` | codigo | `apps/p2/src/web/command-menu/List.tsx` | [86L] Apresentação builtinRowFace (L58-L65) e sectionRows (L75-L86) organizando comandos em seções Add e Commands com ícones e copy localizados. |
| `packages/client/ui-commands/src/client/resolution.ts` | codigo | `apps/p2/` | [15L] Função claimToken (L12-L15) que resolve o token localizado de entrada para descritores built-in do Host. |
| `packages/client/ui-commands/src/client/service.ts` | codigo | `apps/p2/src/runtime/tui-commands.ts` | [510L] Serviço Cordis CommandUiRuntime (L182-L510) que integra CommandDirectory, fonte / em inputTriggers, contribuições, decorações, política de anexos e eventos command/executed. |
| `packages/client/ui-commands/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientes para imports CSS e CSS Modules. |
| `packages/client/ui-commands/src/index.ts` | codigo | `apps/p2/` | [10L] Stub apply no Host para carregamento do plugin cliente. |
| `packages/client/ui-commands/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [99L] Testes de montagem Cordis e descarte do plugin ui-commands. |
| `packages/client/ui-commands/tests/directory.client.spec.ts` | teste | `apps/p2/` | [341L] Testes unitários de CommandDirectory cobrindo epoch, invalidateAll e ensureReady. |
| `packages/client/ui-commands/tests/popup-view.client.spec.tsx` | teste | `apps/p2/` | [392L] Testes jsdom de teclado, foco, retry e confirmação em PopupSelectView. |
| `packages/client/ui-commands/tests/popup.client.spec.ts` | teste | `apps/p2/` | [451L] Testes unitários de PopupSelectController, filterOptions e proteção contra corridas. |
| `packages/client/ui-commands/tests/service.client.spec.ts` | teste | `apps/p2/` | [1201L] Testes abrangentes de CommandUiRuntime, matchSpace, matchEnter, decorações e anexos. |
| `packages/client/ui-commands/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração clientBundle tsdown para pacote ui-commands. |
| `packages/client/ui-connector-account/src/client/ConnectorAccount.module.css` | codigo | `apps/p2/` | [56L] Folha CSS Module para layout de status, ações, detalhe e erro das seções de conta (L1-L56). |
| `packages/client/ui-connector-account/src/client/components.tsx` | codigo | `apps/p2/plugins/mcp/web.tsx` | [223L] Componentes React ConnectorAccountSectionEntry (L110-L156), ConnectorAccountBadgeEntry (L168-L174), ConnectorAccountActivationEntry (L184-L210) e ConnectorAccountToastEntry (L217-L223) com useAccountCommand (L35-L80). |
| `packages/client/ui-connector-account/src/client/index.ts` | codigo | `apps/p2/plugins/login/web.tsx` | [91L] Plugin cliente apply (L46-L91) que registra locales, instancia BrowserAccounts e injeta/retira dinamicamente slots de conta por packageName. |
| `packages/client/ui-connector-account/src/client/locales.ts` | codigo | `apps/p2/` | [86L] Dicionários connectorAccount em 8 idiomas (L8-L80) e declaração LocaleNamespaceMap (L82-L86). |
| `packages/client/ui-connector-account/src/client/state.ts` | codigo | `apps/p2/plugins/mcp/web.tsx` | [142L] Controlador BrowserAccounts (L29-L142) e openAuthorizationPage (L20-L26) que consomem o stream remoto e abrem URLs OAuth apenas na aba iniciadora. |
| `packages/client/ui-connector-account/src/client/types.ts` | codigo | `apps/p2/` | [44L] Interfaces do cliente ConnectorAccountNotice, ConnectorAccountsState, ConnectorAccountFace e ConnectorBundleAccountFace (L8-L44). |
| `packages/client/ui-connector-account/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientes para imports CSS e CSS Modules. |
| `packages/client/ui-connector-account/src/index.ts` | codigo | `apps/p2/plugins/mcp/sign-in.ts` | [163L] Serviço Host ConnectorAccounts (TypertRemoteService, L60-L163) que registra contas sem credenciais e expõe \[USER\_1\] watch, start e cancel. |
| `packages/client/ui-connector-account/src/types.ts` | codigo | `apps/p2/plugins/login/contract.ts` | [164L] Contrato compartilhado de tipos ConnectorAccountView, ConnectorAccountDisplay, ConnectorAccountEntry e ConnectorAccountRegistration (L11-L164). |
| `packages/client/ui-connector-account/tests/apply.client.spec.ts` | teste | `apps/p2/` | [163L] Testes do plugin cliente para registro e retirada dinâmica de slots. |
| `packages/client/ui-connector-account/tests/components.client.spec.tsx` | teste | `apps/p2/` | [246L] Testes jsdom dos componentes de seção, badge, ativação e toast. |
| `packages/client/ui-connector-account/tests/registry.host.spec.ts` | teste | `apps/p2/` | [170L] Testes do registro Host ConnectorAccounts, stream watch e RPCs start/cancel. |
| `packages/client/ui-connector-account/tests/state.client.spec.ts` | teste | `apps/p2/` | [179L] Testes jsdom de BrowserAccounts, openAuthorizationPage e seguimento por aba. |
| `packages/client/ui-connector-account/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração clientBundle tsdown com hostPhase para ui-connector-account. |
| `packages/client/ui-context-menu/src/client/Button.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [53L] Botão compartilhado ContextMenuButton (L30-L53) na fábrica contextMenu.button que se oculta quando não há contribuições para o alvo. |
| `packages/client/ui-context-menu/src/client/View.tsx` | codigo | `apps/p2/src/web/menu-components.ts` | [62L] Overlay MenuOverlay (L46-L62) e menuEntries (L16-L33) que adaptam ações, submenus, atalhos, ícones em slot e toasts. |
| `packages/client/ui-context-menu/src/client/external-trigger.ts` | codigo | `apps/p2/` | [11L] Predicado isContextMenuTrigger (L8-L11) que identifica elementos marcados com \[data-context-menu-trigger\]. |
| `packages/client/ui-context-menu/src/client/index.ts` | codigo | `apps/p2/src/web/command-menu/CommandMenu.tsx` | [181L] Plugin cliente apply (L54-L181) que coordena MenuRegistry, listeners globais, transições de fechamento e os slots de botão/overlay. |
| `packages/client/ui-context-menu/src/client/locales.ts` | codigo | `apps/p2/` | [11L] Dicionários dictionaries em 8 idiomas para chaves back e failed (L2-L11). |
| `packages/client/ui-context-menu/src/client/registry.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [177L] Registro MenuRegistry (L16-L177) com ordenação, fontes reativas observe, timeout via AbortSignal.any e execução única em select. |
| `packages/client/ui-context-menu/src/client/store.ts` | codigo | `apps/p2/` | [41L] Store createMenuStore (L27-L41) mantendo estado único de abertura, transição closing/replacing, itens e notificações do popup. |
| `packages/client/ui-context-menu/src/client/target-key.ts` | codigo | `apps/p2/` | [14L] Serializador canônico menuTargetKey (L9-L14) independente da ordem das chaves JSON para detectar gestos repetidos. |
| `packages/client/ui-context-menu/src/client/trigger.ts` | codigo | `apps/p2/src/web/command-menu/targets.ts` | [43L] Fábrica createContextMenuBindings (L11-L43) que vincula eventos onContextMenu, ContextMenu e Shift+F10 com captura de alvo. |
| `packages/client/ui-context-menu/src/client/types.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [155L] Contratos ContextMenuTargetMap, MenuAction, MenuContribution, MenuResolution, ContextMenus e ContextMenuBindings (L9-L155). |
| `packages/client/ui-context-menu/src/index.ts` | codigo | `apps/p2/` | [20L] Esquema Schemastery Config (resolutionTimeoutMs, L10-L12) e apply vazio no Host (L20). |
| `packages/client/ui-context-menu/src/types.ts` | codigo | `apps/p2/` | [8L] Interface ContextMenuConfig com orçamento volátil resolutionTimeoutMs compartilhado entre Host e Client (L5-L8). |
| `packages/client/ui-context-menu/tests/button.client.spec.tsx` | teste | `apps/p2/` | [201L] Testes jsdom de ContextMenuButton, alternância e detecção de trigger. |
| `packages/client/ui-context-menu/tests/overlay.client.spec.tsx` | teste | `apps/p2/` | [171L] Testes jsdom de MenuOverlay, slots, ícones dinâmicos e atalhos. |
| `packages/client/ui-context-menu/tests/plugin.client.spec.ts` | teste | `apps/p2/` | [208L] Specs Vitest em jsdom para ciclo de vida do plugin Cordis. |
| `packages/client/ui-context-menu/tests/registry.client.spec.ts` | teste | `apps/p2/` | [262L] Testes de registro, ordenação, timeout e aborto em MenuRegistry. |
| `packages/client/ui-context-menu/tests/target-key.client.spec.ts` | teste | `apps/p2/` | [14L] Teste de normalização JSON canônica em menuTargetKey. |
| `packages/client/ui-context-menu/tests/trigger.client.spec.tsx` | teste | `apps/p2/` | [102L] Specs React de gatilhos de ponteiro, teclado e foco. |
| `packages/client/ui-context-menu/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura clientBundle (L3) via tsdown para bundle client-side. |
| `packages/client/ui-conversation/src/client/apply.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [594L] Plugin Cordis apply (L155-594) que instala UiConversation, slots da conversa/composer, atalhos, troca de views e admissão de arquivos/rascunhos. |
| `packages/client/ui-conversation/src/client/context-occupancy.ts` | codigo | `apps/p2/src/web/Chat.tsx` | [25L] Calcula percentual limitado a 100% e tokens usados sobre contextWindow via contextOccupancy (L15-25). |
| `packages/client/ui-conversation/src/client/contract/composer-blocks.ts` | codigo | `apps/p2/` | [29L] Define ComposerBlock (L5-8) e ComposerBlocks (L11-29) para bloqueio cross-plugin do composer por sessão. |
| `packages/client/ui-conversation/src/client/contract/composer-submission.ts` | codigo | `apps/p2/plugins/chat/contract.ts` | [31L] Tipa modos de entrega e metadados de submissão em InputSubmitMode (L8), MessageSubmissionState (L14-23) e MessageSubmission (L26-31). |
| `packages/client/ui-conversation/src/client/contract/context-producer.ts` | codigo | `apps/p2/` | [31L] Define ContextRole (L12), ContextProducerView (L14-25) e KnownContextForm (L32) para mensagens de contexto injetadas. |
| `packages/client/ui-conversation/src/client/contract/conversation.ts` | codigo | `apps/p2/` | [343L] Contrato da engine de nós e localizações (ConversationNodeDefinition L213-273, TurnLocation L105-113, conversationContextKey L341-343). |
| `packages/client/ui-conversation/src/client/contract/draft-editor.ts` | codigo | `apps/p2/src/web/composer-state.tsx` | [156L] Contrato do editor Lexical (DraftSnapshot L51-56, ComposerKeyboard L76-121, Occurrence L137-156) com citações e comandos. |
| `packages/client/ui-conversation/src/client/contract/groups.ts` | codigo | `apps/p2/` | [134L] Define agrupamento incremental de nós em ConversationGroupDefinition (L94-116), GroupUpdate (L40-50) e ConversationGroupedView (L126-134). |
| `packages/client/ui-conversation/src/client/contract/input.ts` | codigo | `apps/p2/src/web/composer-state.tsx` | [425L] Máquina de submissão e fachada por sessão (SessionInput L186-239, InputState L320-340, SubmitAttempt L350-365, eventos slash/input-\* L141-168). |
| `packages/client/ui-conversation/src/client/contract/records.ts` | codigo | `apps/p2/src/web/transcript.ts` | [319L] União discriminada ConversationNode (L256-267) e blocos de chamada/resultado de ferramentas (ToolResultNode L163-185, ToolCallBlock L312). |
| `packages/client/ui-conversation/src/client/contract/request-inspection.ts` | codigo | `apps/p2/` | [182L] Canoniza cabeçalhos de requisição e diffs de prompt/ferramentas em inspectRequestPrompt (L93-125) e RequestView (L176). |
| `packages/client/ui-conversation/src/client/contract/slots.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [803L] Declara SlotMap (L220-374), SlotFactoryMap (L200-218, L376-398) e props da UI de conversa e composer (ComposerBarProps L691-695). |
| `packages/client/ui-conversation/src/client/contract/snapshot.ts` | codigo | `apps/p2/src/web/transcript.ts` | [34L] Define ConversationSnapshot (L6-9), EMPTY\_CONVERSATION\_SNAPSHOT (L12-15) e conversationPhase (L26-34). |
| `packages/client/ui-conversation/src/client/contract/system-prompt.ts` | codigo | `apps/p2/` | [88L] Interpreta eventos system/message e substituições posicionais de superfície via inspectSystemPrompt (L39-88). |
| `packages/client/ui-conversation/src/client/contract/text-interaction.ts` | codigo | `apps/p2/` | [35L] Define gestos de seleção e menu de contexto sobre texto em TextInteractionDefinition (L24-27) e TextInteractionSurface (L30-35). |
| `packages/client/ui-conversation/src/client/contract/user-text.ts` | codigo | `apps/p2/` | [63L] Tipa regras forward de transformação sobre texto do usuário (UserTextRule L40-54, UserTextNode L20-27, UserTextEvaluator L63). |
| `packages/client/ui-conversation/src/client/contract/views.ts` | codigo | `apps/p2/` | [26L] Define ViewTab (L8), ConversationViewRequest (L11-16) e ConversationStoreState (L19-26) para abas e foco de visão. |
| `packages/client/ui-conversation/src/client/conversation/assembler.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [1171L] Motor incremental ConversationNodeAssembler (L199-1156) que dobra janela de eventos em nós, dependências, grupos e recuperação via ConversationUpdateError (L74-89). |
| `packages/client/ui-conversation/src/client/conversation/assembly.ts` | codigo | `apps/p2/src/web/history.ts` | [453L] Serviço Cordis UiConversation (L283-453) e BoundConversation (L71-274) com retenção de faceta, throttling em 3 rAFs e rebuild por registro. |
| `packages/client/ui-conversation/src/client/conversation/definition-registry.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [68L] Classe base ConversationDefinitionRegistry (L5-68) gerenciando entradas e disposers vinculados a efeitos Cordis. |
| `packages/client/ui-conversation/src/client/conversation/event-registry.ts` | codigo | `apps/p2/` | [117L] Registro ConversationEventRegistry (L13-109) com roteamento indexado por tipo de evento e fallback único via registerFallback (L39-55). |
| `packages/client/ui-conversation/src/client/conversation/group-registry.ts` | codigo | `apps/p2/` | [48L] Registro ConversationGroupRegistry (L11-48) validando um ConversationGroupDefinition por target de visão registrado. |
| `packages/client/ui-conversation/src/client/conversation/group-store.ts` | codigo | `apps/p2/` | [229L] Armazenamento ConversationGroupStore (L42-229) validando correspondência 1:1 de grupos e posições não sobrepostas antes de publicar. |
| `packages/client/ui-conversation/src/client/conversation/historical-images.ts` | codigo | `apps/p2/src/runtime/entry-images.ts` | [181L] Cache por sessão HistoricalImageCache (L16-177) que resolve URLs blob:/data: de anexos e adota previews em seed (L75-101). |
| `packages/client/ui-conversation/src/client/conversation/interaction-registry.ts` | codigo | `apps/p2/` | [55L] Registro ConversationInteractionRegistry (L7-55) roteando gestos de seleção/contextmenu até o primeiro plugin que chama open. |
| `packages/client/ui-conversation/src/client/conversation/location-index.ts` | codigo | `apps/p2/` | [655L] Índice ConversationLocationIndex (L184-646) que rastreia Turn/Step com estabilidade referencial e stores reativos MutableLocationDataStore (L50-112). |
| `packages/client/ui-conversation/src/client/conversation/user-text-document.ts` | codigo | `apps/p2/` | [244L] Reconciliador UserTextDocument (L37-119) com cache de queries por regra, rastreamento de leitura em UserTextFacts e reuso de nós JSON. |
| `packages/client/ui-conversation/src/client/conversation/user-text-registry.ts` | codigo | `apps/p2/` | [51L] Registro UserTextRegistry (L7-51) ordenando regras por (order, id) e criando avaliadores independentes em createEvaluator (L32-35). |
| `packages/client/ui-conversation/src/client/conversation/view-registry.ts` | codigo | `apps/p2/` | [20L] Registro ConversationViewRegistry (L5-20) para fábricas de builders por target único. |
| `packages/client/ui-conversation/src/client/draft.ts` | codigo | `apps/p2/src/web/composer-state.tsx` | [127L] Validação Zod (snapshotSchema L34-59) e serialização de rascunhos em resolveDraftInput (L66-74), parseStoredDraft (L81-95) e snapshotDraft (L105-114). |
| `packages/client/ui-conversation/src/client/image-labels.ts` | codigo | `apps/p2/` | [59L] Formata tamanhos (imageSizeText L12-15) e mensagens localizadas de recusa de anexos (attachmentErrorText L28-59). |
| `packages/client/ui-conversation/src/client/index.ts` | codigo | `apps/p2/` | [119L] Barrel público do cliente (UiConversation, apply, tipos e aumento de Context em L109-116). |
| `packages/client/ui-conversation/src/client/input/blocks.ts` | codigo | `apps/p2/` | [44L] Registro ComposerBlockRegistry (L20-44) mantendo stores de bloqueio por SessionId. |
| `packages/client/ui-conversation/src/client/input/decorations.ts` | codigo | `apps/p2/src/runtime/completion.ts` | [104L] Escaneia tokens /nome, @nome e @caminho em scanTextRefs (L79-104) usando léxico ativo e limites sintáticos de caminho. |
| `packages/client/ui-conversation/src/client/input/editor/CommandChip.tsx` | codigo | `apps/p2/` | [28L] Componente React CommandChip (L22-28) exibindo o token do comando reivindicado no composer. |
| `packages/client/ui-conversation/src/client/input/editor/ComposerContentEditable.tsx` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [50L] Superfície contentEditable em ComposerContentEditable (L26-50) vinculando rootElement e setEditable no LexicalEditor. |
| `packages/client/ui-conversation/src/client/input/editor/DecoratorPortals.tsx` | codigo | `apps/p2/` | [41L] Loop DecoratorPortals (L23-41) que projeta decoradores Lexical via createPortal mantendo identidade por NodeKey. |
| `packages/client/ui-conversation/src/client/input/editor/DraftEditor.tsx` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [72L] Componente DraftEditor (L38-72) compondo scrollport, ComposerContentEditable, placeholder e DecoratorPortals. |
| `packages/client/ui-conversation/src/client/input/editor/QuoteNode.tsx` | codigo | `apps/p2/` | [173L] Nó decorador atômico QuoteNode (L49-158) e comando REMOVE\_QUOTE\_COMMAND (L26) representando citações Markdown inline. |
| `packages/client/ui-conversation/src/client/input/editor/ReferenceChip.module.css` | codigo | `apps/p2/` | [32L] Estilos CSS module para chips de referência e estado inválido. |
| `packages/client/ui-conversation/src/client/input/editor/ReferenceChip.tsx` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [36L] Componente ReferenceChip (L27-36) exibindo rótulo truncado, ícone de domínio ou marcador @ e estilo de inválido. |
| `packages/client/ui-conversation/src/client/input/editor/chip-node.tsx` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [214L] Nó Lexical ReferenceChipNode (L29-197) preservando projeções em cache, serialização e remoção em um passo (isKeyboardSelectable L144-146). |
| `packages/client/ui-conversation/src/client/input/editor/command-chip-node.tsx` | codigo | `apps/p2/` | [157L] Nó Lexical CommandChipNode (L22-113) ancorando CommandClaim e transform registerCommandChipSeat (L147-157) restringindo à posição inicial. |
| `packages/client/ui-conversation/src/client/input/editor/command-chip-selection.ts` | codigo | `apps/p2/` | [110L] Deleção em dois passos de chips de comando via registerCommandChipSelection (L48-110) interceptando BEFORE\_INPUT\_COMMAND e DELETE\_CHARACTER\_COMMAND. |
| `packages/client/ui-conversation/src/client/input/editor/composer-editor.module.css` | codigo | `apps/p2/` | [31L] Estilos CSS module compartilhados para referências inline e seleção de chips. |
| `packages/client/ui-conversation/src/client/input/editor/keymap.ts` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [360L] Registra atalhos Lexical críticos (`registerComposerKeymap`L220), guarda IME com janela Safari de 10ms (`isComposingEvent` L56), recall por setas, navegação em quotes e roteamento de paste/Enter. |
| `packages/client/ui-conversation/src/client/input/editor/projection.ts` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [250L] Caminha a árvore Lexical (`$composerLayout`L57,`$projectComposer`L203) gerando projeções`detectText`(chips como`U+FFFC`) e`clipboardText` com offsets e seleção. |
| `packages/client/ui-conversation/src/client/input/editor/reference-activation.ts` | codigo | `apps/p2/` | [33L] Roteia cliques de ponteiro em `ReferenceChipNode`e`TextRefNode`para abertura de preview sem editar o rascunho (`registerReferenceActivation` L17). |
| `packages/client/ui-conversation/src/client/input/editor/runtime.ts` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [511L] Encapsula o editor Lexical privado (`DraftEditorRuntime`L71), sanitiza placeholders, gerencia histórico/quotes/decorações e preserva sufixo pós-envio (`clearCommittedDraft` L426). |
| `packages/client/ui-conversation/src/client/input/editor/span-map.ts` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [119L] Converte spans numéricos `[start, end)`de`detectText`em`RangeSelection`Lexical respeitando fronteiras atômicas (`resolvePoint`L37,`$replaceDetectSpanWithText`L99,`$replaceDetectSpanWithNodes` L114). |
| `packages/client/ui-conversation/src/client/input/editor/text-ref.ts` | codigo | `apps/p2/` | [132L] Define `TextRefNode`(L15) para referências editáveis em texto puro com transformação`$growTextRef`(L82) e`rescanTextRefs` (L128). |
| `packages/client/ui-conversation/src/client/input/editor/view-binding.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [180L] Instala bindings DOM do `InputBar`incluindo foco pós-envio mobile (`installDraftKeyboardDismissal`L19), scroll de caret (`revealDraftSelection`L49), wheel forwarding e`installDraftKeymap` (L127). |
| `packages/client/ui-conversation/src/client/input/facade.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [980L] Orquestra `DraftEditorRuntime`e`SubmitMachine`em`SessionInputShell`(L173), publicando`InputState`, CAS de`draftRev`, recall de prompts, adjudicação e execução de efeitos (`submit`L469,`sinkSerialized` L824). |
| `packages/client/ui-conversation/src/client/input/file-intake.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [99L] Extrai arquivos/diretórios do clipboard (`clipboardFiles`L21) e roteia eventos`paste`globais fora de campos editáveis para o composer focado ou`main`(`createComposerFileIntake` L41). |
| `packages/client/ui-conversation/src/client/input/hub.ts` | codigo | `apps/p2/src/web/composer-state.tsx` | [424L] Mantém registro `WeakMap`de`SessionInputShell`(`InputHub`L95), marcas de perda de anexos no`localStorage`, retenção por anexos (`holdDraft`L246) e`retry`/`steerQueue`. |
| `packages/client/ui-conversation/src/client/input/machine.ts` | codigo | `apps/p2/plugins/chat/outbox.ts` | [228L] Máquina de estados pura `SubmitMachine`(L41) que controla fases`plain`/`claimed`/`adjudicating`/`submitting`/`sending`e emite efeitos declarativos via`dispatch` (L78). |
| `packages/client/ui-conversation/src/client/input/prompt.ts` | codigo | `apps/p2/src/runtime/references.ts` | [88L] Serializa rascunhos expandindo referências via codecs e formatando citações em Markdown com separadores normalizados (`serializeDraftPrompt`L57,`normalizeQuoteBoundaries` L21). |
| `packages/client/ui-conversation/src/client/input/submission-analytics.ts` | codigo | `apps/p2/` | [38L] Mapeia presets internos para categorias seguras (`analyticsPreset`L12) e envia evento`send_button_click`ao`productAnalytics`(`reportMessageSubmission` L27). |
| `packages/client/ui-conversation/src/client/input/submission-policy.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [86L] Resolve modo de envio `queue`/`steer`conforme estado`running`e tecla aceleradora (`resolveSubmitMode`L30) e sincroniza preferência em`ComposerSubmissionPolicy` (L46). |
| `packages/client/ui-conversation/src/client/locales.ts` | codigo | `apps/p2/` | [3255L] Dicionário multi-idioma (`zh`L11,`en`L418,`ja`,`es`,`fr`,`de`,`ru`,`pt`) para o namespace`conversation`, cobrindo UI de composer, fila, tools e tipos`ConversationKey` (L415). |
| `packages/client/ui-conversation/src/client/queue/QueueDock.module.css` | codigo | `apps/p2/` | [248L] Estilos CSS Module do dock acoplado da fila (`.dock`L4,`.panel`L28,`.row`L121,`.action` L219). |
| `packages/client/ui-conversation/src/client/queue/QueueDock.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [416L] Renderiza a fila `next-turn`e envios pendentes acoplados acima do composer com edição inline, remoção e steer (`QueueDock`L106,`queueDockEntry` L394). |
| `packages/client/ui-conversation/src/client/service.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [653L] Serviço Cordis `ConversationController`(L156) que gerencia fila limitada de upload de anexos (`beginFileUpload`L382,`pumpFileUploads`L449),`sendSession`(L239) com eco e seed de preview,`updateQueue`,`cancel`e`loadOlder`. |
| `packages/client/ui-conversation/src/client/settings/EnterBehaviorRow.module.css` | codigo | `apps/p2/` | [66L] Estilos CSS Module da linha de configuração `EnterBehaviorRow`em`.row`(L3) e`.selector` (L42). |
| `packages/client/ui-conversation/src/client/settings/EnterBehaviorRow.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [76L] Componente de configuração `EnterBehaviorRow`(L40) usando`Menu`para alternar`busyEnter`entre`queue`e`steer`. |
| `packages/client/ui-conversation/src/client/skeleton/ContextMeter.module.css` | codigo | `apps/p2/` | [222L] Estilos CSS Module do anel e popover de contexto com CSS Anchor Positioning e `@position-try`(`.trigger`L9,`.panel`L53,`@position-try` L179-222). |
| `packages/client/ui-conversation/src/client/skeleton/ContextMeter.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [173L] Indicador circular `ContextMeter`(L56) alimentado por`contextPressure`/`contextBreakdown` com popover detalhando tokens de sistema, ferramentas e mensagens. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationContent.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [224L] Layout principal da conversa (`ConversationContent`L22) gerenciando hero/workspace picker, composer único (`inert`/`blocked`) e`ResizeObserver`de métricas CSS (`seatResizeRef` L56). |
| `packages/client/ui-conversation/src/client/skeleton/ConversationHeader.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [29L] Cabeçalho persistente `ConversationHeader` (L12) preservando altura no estado blank e renderizando slots de navegação e título da sessão. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationMainPanel.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [50L] ConversationMainPanel (L14-50) calcula fases settling/hero/active e monta header e content. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationPanel.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [12L] ConversationPanel (L10-12) delega o slot raiz main para main.conversation. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationRoot.module.css` | codigo | `apps/p2/` | [729L] Estiliza header, abas, alças de largura (@property --dsh-chat-\*) e composerSeat sticky. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationRoot.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [13L] ConversationRoot (L11-13) mantém o esqueleto residente envolvendo ConversationMainPanel. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationSession.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [273L] ConversationSessionHeader (L109-264), deriveAncestry (L76-94) e ViewsMoreMenu gerenciam breadcrumbs e abas. |
| `packages/client/ui-conversation/src/client/skeleton/ConversationWidthControls.tsx` | codigo | `apps/p2/src/web/drag-size.ts` | [209L] ConversationWidthControls (L160-209) e WidthHandle ajustam a largura da coluna via pointer capture e localStorage. |
| `packages/client/ui-conversation/src/client/skeleton/DefaultConversationViews.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [44L] DefaultConversationViews (L13-44) sincroniza rascunho e renderiza a conversation.view ativa fora do estado blank. |
| `packages/client/ui-conversation/src/client/skeleton/EmptyHero.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [168L] HeroShell (L134-168), HeroFish (L102-127) e WorkspaceChip (L38-62) exibem marca e seletor de workspace. |
| `packages/client/ui-conversation/src/client/skeleton/HeroShell.module.css` | codigo | `apps/p2/` | [237L] Estiliza título, selo preview, animação hero-fish-swim e linha de workspace do HeroShell. |
| `packages/client/ui-conversation/src/client/skeleton/InputBar.module.css` | codigo | `apps/p2/` | [463L] Estiliza cartão, gatilho de workspace, área de rolagem, @container e botão primário do InputBar. |
| `packages/client/ui-conversation/src/client/skeleton/InputBar.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [606L] InputBar (L46-606) integra DraftEditor, gates useAccess, pré-checagem de imagens, envio/stop e ContextMeter. |
| `packages/client/ui-conversation/src/client/skeleton/TodoPanel.module.css` | codigo | `apps/p2/` | [125L] Estiliza o painel recolhível de tarefas (.root, .header, .list, .item) acima do compositor. |
| `packages/client/ui-conversation/src/client/skeleton/TodoPanel.tsx` | codigo | `apps/p2/` | [119L] TodoPanel (L65-101) e TodoDock (L107-110) exibem a projeção todos como dock recolhível. |
| `packages/client/ui-conversation/src/client/skeleton/control-row-layout.ts` | codigo | `apps/p2/` | [39L] observeControlRow (L10-39) mede largura com ResizeObserver/MutationObserver/fonts para ativar data-model-compact. |
| `packages/client/ui-conversation/src/client/skeleton/safari.ts` | codigo | `apps/p2/` | [42L] isSafariBrowser (L16-20) e repairSafariTextareaLayout (L26-42) reparam layout preso de textarea no Safari. |
| `packages/client/ui-conversation/src/client/stop-sequence.ts` | codigo | `apps/p2/plugins/chat/tui.ts` | [53L] StopSequence (L15-53) exige dois Escape temporizados na mesma sessão, turno, geração e região. |
| `packages/client/ui-conversation/src/client/stop-shortcut.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [65L] installStopShortcut (L18-65) escuta Escape em observeFixedInput e aciona StopSequence na região focada. |
| `packages/client/ui-conversation/src/client/stores.ts` | codigo | `apps/p2/src/web/composer-state.tsx` | [74L] createConversationStore (L22-36) e leitores em localStorage (L43-74) persistem rascunho e view por sessão. |
| `packages/client/ui-conversation/src/client/user-text/UserText.module.css` | codigo | `apps/p2/` | [12L] Estiliza .root (display: contents) e .ellipsis para exibição de UserText. |
| `packages/client/ui-conversation/src/client/user-text/UserText.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [64L] UserText (L17-46), PlainUserText (L53-55) e SessionReference (L62-64) renderizam nós de texto e chips. |
| `packages/client/ui-conversation/src/client/user-text/session-reference-rule.ts` | codigo | `apps/p2/src/runtime/references.ts` | [41L] sessionReferenceRule (L14-41) casa menções explícitas dsh-session ou rótulo conhecido mais longo após @. |
| `packages/client/ui-conversation/src/client/user-text/whitespace-rules.ts` | codigo | `apps/p2/` | [40L] collapseWhitespaceRule (L9-23) e trimWhitespaceRule (L26-40) criam substituições visuais de espaços em UserText. |
| `packages/client/ui-conversation/src/client/view-pins.ts` | codigo | `apps/p2/plugins/views/layout-store.ts` | [36L] createViewPins (L26-36) mantém em memória abas desafixadas protegendo FIXED\_VIEW\_ID ('chat'). |
| `packages/client/ui-conversation/src/client/view-selection.ts` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [21L] resolveActiveView (L15-21) resolve a view preferida registrada com fallback para DEFAULT\_VIEW\_ID ('chat'). |
| `packages/client/ui-conversation/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações de módulo TypeScript para CSS Modules (L1-6). |
| `packages/client/ui-conversation/src/index.ts` | codigo | `apps/p2/plugins/chat/contract.ts` | [30L] Define schema Config (L20-23) e apply (L28-30) registrando preferências sem página automática. |
| `packages/client/ui-conversation/src/submission-settings.ts` | codigo | `apps/p2/plugins/chat/contract.ts` | [32L] Define BUSY\_ENTER\_BEHAVIORS (L12), default 'queue' (L18) e ConversationSettingsSchema (L32). |
| `packages/client/ui-conversation/src/types.ts` | codigo | `apps/p2/plugins/chat/contract.ts` | [11L] Declara a interface ConversationConfig (L6-11) compartilhada entre host e cliente. |
| `packages/client/ui-conversation/tests/apply-inject.client.spec.tsx` | teste | `apps/p2/` | [790L] Testes de integração de slots, anexos e views. |
| `packages/client/ui-conversation/tests/apply-wiring.client.spec.tsx` | teste | `apps/p2/` | [184L] Testes de wiring do plugin ui-conversation e slots. |
| `packages/client/ui-conversation/tests/assembly-surfaces.client.spec.tsx` | teste | `apps/p2/` | [268L] Testes do compositor residente, erros de envio e breadcrumbs. |
| `packages/client/ui-conversation/tests/async-insertion.client.spec.ts` | teste | `apps/p2/` | [38L] Testes de inserção assíncrona preservando referências e undo. |
| `packages/client/ui-conversation/tests/composer-bar-props.client.spec.ts` | teste | `apps/p2/` | [46L] Testes de tipagem das props de composer.bar. |
| `packages/client/ui-conversation/tests/composer-blocks.client.spec.ts` | teste | `apps/p2/` | [28L] Testes do registro ComposerBlockRegistry de bloqueio do compositor. |
| `packages/client/ui-conversation/tests/composer-history.client.spec.ts` | teste | `apps/p2/` | [428L] Testes de histórico de prompts e setas no editor. |
| `packages/client/ui-conversation/tests/composer-seat-styles.client.spec.ts` | teste | `apps/p2/` | [58L] Testes das regras CSS de empilhamento do composerSeat. |
| `packages/client/ui-conversation/tests/config.host.spec.ts` | teste | `apps/p2/` | [36L] Testes de validação e descarte da config busyEnter. |
| `packages/client/ui-conversation/tests/context-meter.client.spec.tsx` | teste | `apps/p2/` | [180L] Testes de ocupação e popover do componente ContextMeter. |
| `packages/client/ui-conversation/tests/continuation-fixture.ts` | teste | `apps/p2/` | [28L] Fixture de turno encerrado para testes de continuação. |
| `packages/client/ui-conversation/tests/control-row-dom.ts` | teste | `apps/p2/` | [12L] Stub jsdom de document.fonts para testes de layout. |
| `packages/client/ui-conversation/tests/control-row-layout.client.spec.ts` | teste | `apps/p2/` | [93L] Testes de medição responsiva da barra de controles. |
| `packages/client/ui-conversation/tests/conversation-assembler.client.spec.ts` | teste | `apps/p2/` | [2076L] Testes do montador incremental ConversationNodeAssembler e índice de turnos. |
| `packages/client/ui-conversation/tests/conversation-group-store.client.spec.ts` | teste | `apps/p2/` | [170L] Testes atômicos de snapshot do ConversationGroupStore. |
| `packages/client/ui-conversation/tests/conversation-groups.client.spec.ts` | teste | `apps/p2/` | [311L] Testes de despacho e registro de grupos de conversa. |
| `packages/client/ui-conversation/tests/conversation-registry.client.spec.ts` | teste | `apps/p2/` | [947L] Testes de registro de eventos, fallbacks e targets no assembler |
| `packages/client/ui-conversation/tests/conversation-routing.client.spec.ts` | teste | `apps/p2/` | [182L] Testes de roteamento pré-computado e fallback no assembler |
| `packages/client/ui-conversation/tests/conversation-store.client.spec.ts` | teste | `apps/p2/` | [164L] Testes de persistência de rascunho e preferência em localStorage |
| `packages/client/ui-conversation/tests/draft-attachment-retention.client.spec.ts` | teste | `apps/p2/` | [318L] Testes de retenção de sessão para anexos em rascunho |
| `packages/client/ui-conversation/tests/draft-document.client.spec.ts` | teste | `apps/p2/` | [910L] Testes de serialização, referências, chips e scanner de rascunho |
| `packages/client/ui-conversation/tests/draft-hub.client.spec.ts` | teste | `apps/p2/` | [311L] Testes do InputHub com ciclo de vida e léxico |
| `packages/client/ui-conversation/tests/editor-focus.client.spec.ts` | teste | `apps/p2/` | [199L] Testes de preservação de foco e seleção no editor |
| `packages/client/ui-conversation/tests/editor-viewport.client.spec.ts` | teste | `apps/p2/` | [73L] Testes de rolagem do caret com teclado virtual |
| `packages/client/ui-conversation/tests/end-reserve-styles.client.spec.ts` | teste | `apps/p2/` | [109L] Testes das fórmulas CSS de reserva lateral no ConversationRoot |
| `packages/client/ui-conversation/tests/enter-behavior-row.client.spec.tsx` | teste | `apps/p2/` | [83L] Testes do seletor de comportamento Enter/Send quando ocupado |
| `packages/client/ui-conversation/tests/file-intake.client.spec.ts` | teste | `apps/p2/` | [203L] Testes de roteamento global de cola de arquivos |
| `packages/client/ui-conversation/tests/header-styles.client.spec.ts` | teste | `apps/p2/` | [39L] Testes de geometria CSS e fades do cabeçalho |
| `packages/client/ui-conversation/tests/historical-images.client.spec.ts` | teste | `apps/p2/` | [110L] Testes de cache, seed e revogação do HistoricalImageCache |
| `packages/client/ui-conversation/tests/history-transport.perf.client.ts` | teste | `apps/p2/` | [617L] Benchmark sintético de compactação e replay de histórico v2 |
| `packages/client/ui-conversation/tests/image-labels.client.spec.ts` | teste | `apps/p2/` | [44L] Testes de mensagens i18n e limites de imagens |
| `packages/client/ui-conversation/tests/input-bar.client.spec.tsx` | teste | `apps/p2/` | [2308L] Testes do InputBar: Enter, anexos, foco, acessos e slots |
| `packages/client/ui-conversation/tests/input-matrix.client.spec.tsx` | teste | `apps/p2/` | [386L] Testes da matriz de fases e travas do InputBar |
| `packages/client/ui-conversation/tests/input-reference-submit.client.spec.ts` | teste | `apps/p2/` | [405L] Testes transacionais de submissão, referências e telemetria |
| `packages/client/ui-conversation/tests/input-scenarios.client.spec.tsx` | teste | `apps/p2/` | [646L] Testes ponta a ponta de triggers, comandos e chips |
| `packages/client/ui-conversation/tests/interaction-registry.client.spec.ts` | teste | `apps/p2/` | [62L] Testes de despacho síncrono e registro de interações |
| `packages/client/ui-conversation/tests/keymap-routing.client.spec.tsx` | teste | `apps/p2/` | [231L] Testes de atalhos, IME e Home/End no keymap |
| `packages/client/ui-conversation/tests/lexical-editor-core.client.spec.tsx` | teste | `apps/p2/` | [536L] Testes headless de ReferenceChip, CommandChip e projeções Lexical |
| `packages/client/ui-conversation/tests/queue-dock.client.spec.tsx` | teste | `apps/p2/plugins/chat/web.tsx` | [798L] Testa QueueDock, steer, remoção e registro em slot. |
| `packages/client/ui-conversation/tests/quote-composer.client.spec.tsx` | teste | `apps/p2/` | [256L] Testa ciclo de vida e persistência de QuoteNode. |
| `packages/client/ui-conversation/tests/quote-user-text.client.spec.tsx` | teste | `apps/p2/` | [41L] Testa parseStoredDraft e serializeDraftPrompt com citações. |
| `packages/client/ui-conversation/tests/reference-activation.client.spec.ts` | teste | `apps/p2/` | [64L] Testa ativação por clique em ReferenceChipNode e TextRefNode. |
| `packages/client/ui-conversation/tests/reference-chip.client.spec.tsx` | teste | `apps/p2/` | [34L] Testa renderização de ícone, fallback e estado inválido. |
| `packages/client/ui-conversation/tests/reference-insertion.client.spec.ts` | teste | `apps/p2/src/web/file-completion.tsx` | [83L] Testa inserção de referências segundo estado da sessão. |
| `packages/client/ui-conversation/tests/request-inspection.client.spec.ts` | teste | `apps/p2/` | [131L] Testa inspectRequestPrompt classificando mudanças de sistema e ferramentas. |
| `packages/client/ui-conversation/tests/safari.client.spec.ts` | teste | `apps/p2/` | [131L] Testa detecção Safari e recuperação de layout textarea. |
| `packages/client/ui-conversation/tests/selection-survival.client.spec.tsx` | teste | `apps/p2/src/web/composer-state.tsx` | [103L] Testa sobrevivência de estado em createConversationStore e localStorage. |
| `packages/client/ui-conversation/tests/service-orchestration.client.spec.ts` | teste | `apps/p2/plugins/chat/web.tsx` | [1218L] Testa ConversationController, uploads, echo de envio e steerQueue. |
| `packages/client/ui-conversation/tests/skeleton.client.spec.tsx` | teste | `apps/p2/plugins/chat/web.tsx` | [1153L] Testa ConversationMainPanel, fases hero/settling/active, abas e handles. |
| `packages/client/ui-conversation/tests/stop-sequence.client.spec.ts` | teste | `apps/p2/` | [83L] Testa StopSequence exigindo duplo Escape dentro do intervalo. |
| `packages/client/ui-conversation/tests/stop-shortcut.client.spec.ts` | teste | `apps/p2/plugins/chat/web.tsx` | [223L] Testa installStopShortcut por turno, modal e subagentes. |
| `packages/client/ui-conversation/tests/submission-policy.client.spec.ts` | teste | `apps/p2/plugins/chat/web.tsx` | [74L] Testa resolveSubmitMode e ComposerSubmissionPolicy entre queue e steer. |
| `packages/client/ui-conversation/tests/submit-machine.client.spec.ts` | teste | `apps/p2/plugins/chat/outbox.ts` | [439L] Testa máquina SubmitMachine e matcher scanTextRefs. |
| `packages/client/ui-conversation/tests/system-prompt.client.spec.ts` | teste | `apps/p2/` | [100L] Testa inspectSystemPrompt reconstruindo substituições surfaceOp carregadas. |
| `packages/client/ui-conversation/tests/todo-panel.client.spec.tsx` | teste | `apps/p2/` | [136L] Testa TodoPanel e TodoDock exibindo plano de tarefas. |
| `packages/client/ui-conversation/tests/user-text-component-fixture.client.tsx` | teste | `apps/p2/` | [79L] Fixture montando UserTextRegistry e nós para testes. |
| `packages/client/ui-conversation/tests/user-text-reference-composition.client.spec.ts` | teste | `apps/p2/src/runtime/references.ts` | [112L] Testa competição posicional entre regras de referência UserText. |
| `packages/client/ui-conversation/tests/user-text-registry.client.spec.ts` | teste | `apps/p2/` | [311L] Testa UserTextRegistry, validação de intervalos e sessionReferenceRule. |
| `packages/client/ui-conversation/tests/user-text-scheduling.client.spec.ts` | teste | `apps/p2/` | [435L] Testa agendamento incremental e cache por dependência em UserTextRegistry. |
| `packages/client/ui-conversation/tests/user-text-whitespace.client.spec.ts` | teste | `apps/p2/` | [190L] Testa collapseWhitespaceRule e trimWhitespaceRule preservando referências. |
| `packages/client/ui-conversation/tests/user-text.client.spec.tsx` | teste | `apps/p2/src/runtime/references.ts` | [206L] Testa projeção inline UserText e ativação de chips. |
| `packages/client/ui-conversation/tests/view-pins.client.spec.ts` | teste | `apps/p2/plugins/views/layout.ts` | [50L] Testa createViewPins mantendo abas desafixadas apenas em memória. |
| `packages/client/ui-conversation/tests/view-selection.client.spec.ts` | teste | `apps/p2/plugins/views/layout.ts` | [20L] Testa resolveActiveView com fallback para Chat. |
| `packages/client/ui-conversation/tests/views-type-chain.client.spec.tsx` | teste | `apps/p2/plugins/views/Workbench.tsx` | [74L] Testa tipagem e registro ordenado em conversation.view. |
| `packages/client/ui-conversation/tests/width-handle-styles.client.spec.ts` | teste | `apps/p2/` | [37L] Testa regras CSS de .widthHandle e z-index. |
| `packages/client/ui-conversation/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown invocando clientBundle para bundle cliente (L1-3). |
| `packages/client/ui-creation-recommendations/src/client/Card.module.css` | codigo | `apps/p2/` | [28L] Estilos CSS Modules de PageCardBody (.header, .controls, .customLocation L1-28). |
| `packages/client/ui-creation-recommendations/src/client/Card.tsx` | codigo | `apps/p2/` | [160L] Define LocationPicker (L43-61) e PageCardBody (L69-160) para criação, cancelamento, undo e restauração de páginas personalizadas. |
| `packages/client/ui-creation-recommendations/src/client/index.ts` | codigo | `apps/p2/` | [2L] Reexporta apply e inject de ./mount.ts (L2). |
| `packages/client/ui-creation-recommendations/src/client/info-store.ts` | codigo | `apps/p2/` | [8L] Exporta createCreationInfoStore (L6-8) persistindo dispensa do aviso de custo em localStorage. |
| `packages/client/ui-creation-recommendations/src/client/locales.ts` | codigo | `apps/p2/` | [397L] Define dicionários i18n en-pt (L2-397) e tipo RecommendationKey (L41) para cartões de criação. |
| `packages/client/ui-creation-recommendations/src/client/mount.ts` | codigo | `apps/p2/` | [28L] Registra locale e PageCardBody em actionCards via apply (L20-28) e inject (L15). |
| `packages/client/ui-creation-recommendations/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração ambiental TypeScript para imports \*.module.css (L1-4). |
| `packages/client/ui-creation-recommendations/src/index.ts` | codigo | `apps/p2/` | [4L] Entrypoint host vazio apply (L4) para contribuição somente cliente. |
| `packages/client/ui-creation-recommendations/tests/card.client.spec.tsx` | teste | `apps/p2/` | [267L] Testa estados, ações e validação Zod de PageCardBody. |
| `packages/client/ui-creation-recommendations/tests/info-store.client.spec.ts` | teste | `apps/p2/` | [12L] Testa persistência de createCreationInfoStore no localStorage. |
| `packages/client/ui-creation-recommendations/tests/mount.client.spec.tsx` | teste | `apps/p2/` | [38L] Testa ciclo de registro em actionCards e locale. |
| `packages/client/ui-creation-recommendations/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown invocando clientBundle para bundle cliente (L1-3). |
| `packages/client/ui-deliverables/src/changes.ts` | codigo | `apps/p2/` | [168L] Define rotas /api/changes.\* (L6-27), guardas JSON isChangedFile/isChangesSummary/isChangesDiff (L55-106) e builders de URL/endereço (L114-168). |
| `packages/client/ui-deliverables/src/client/ChangedFiles.module.css` | codigo | `apps/p2/` | [55L] Estilos CSS Modules de ChangedFiles (.card, .header, .row, .preview L2-55). |
| `packages/client/ui-deliverables/src/client/ChangedFiles.tsx` | codigo | `apps/p2/plugins/views/panes.tsx` | [122L] Renderiza ChangedFiles (L37-106) colapsável no fim do turno com preview lazy ChangedFilePreview (L109-122) em hover. |
| `packages/client/ui-deliverables/src/client/Deliverables.module.css` | codigo | `apps/p2/` | [33L] Estilos CSS Modules da grade de entregas (.root, .presented, .file L2-33). |
| `packages/client/ui-deliverables/src/client/Deliverables.tsx` | codigo | `apps/p2/plugins/send-file/activity.tsx` | [132L] Exporta selectDeliverables (L46-50), DeliverablesTail (L57-60) e Deliverables (L69-132) agregando ChangedFiles e cartões apresentados. |
| `packages/client/ui-deliverables/src/client/FileDiff.module.css` | codigo | `apps/p2/` | [30L] Estilos CSS Modules do visor de diffs (.root, .columns, .line, .splitLine L2-30). |
| `packages/client/ui-deliverables/src/client/FileDiff.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [258L] Implementa hunkRows (L66-78), splitRows (L86-110), FileDiff (L141-159) e SplitColumns (L176-219) com highlight Shiki e scroll sincronizado. |
| `packages/client/ui-deliverables/src/client/PresentRow.module.css` | codigo | `apps/p2/` | [6L] Estilos CSS Modules de PresentRow (.summary, .paths, .output, .inspect L2-6). |
| `packages/client/ui-deliverables/src/client/PresentRow.tsx` | codigo | `apps/p2/plugins/send-file/activity.tsx` | [59L] Renderiza PresentRow (L31-33) e StartedPresentRow (L42-59) para chamadas da ferramenta present no chat. |
| `packages/client/ui-deliverables/src/client/PresentedFileCard.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [58L] Renderiza PresentedFileCard (L23-58) separando botão de preview do container de ações nativas. |
| `packages/client/ui-deliverables/src/client/ReviewTab.module.css` | codigo | `apps/p2/` | [27L] Estilos CSS Modules de ReviewTab (.root, .selector, .tools L2-27). |
| `packages/client/ui-deliverables/src/client/ReviewTab.tsx` | codigo | `apps/p2/plugins/workspace/file.tsx` | [165L] Implementa ReviewTab (L69-165) na barra lateral direita com seletor de arquivo, toggles split/wrap e ações nativas. |
| `packages/client/ui-deliverables/src/client/changes-diff.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [38L] Subclasse ChangesDiffStore (L13-38) de HostReadStore com cache por URL e retentativa apenas em estado error. |
| `packages/client/ui-deliverables/src/client/changes-summary.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [33L] Subclasse ChangesSummaryStore (L10-33) de HostReadStore realizando leitura única sem retentativa. |
| `packages/client/ui-deliverables/src/client/file-actions.ts` | codigo | `apps/p2/` | [27L] Estende SlotMap com slots deliverables.file.actions e deliverables.review.file.actions (L5-27). |
| `packages/client/ui-deliverables/src/client/host-read-store.ts` | codigo | `apps/p2/src/web/query-cache.ts` | [81L] Cache fetch-once HostReadStore (L30-81) por URL com reset por geração e abort em dispose. |
| `packages/client/ui-deliverables/src/client/index.ts` | codigo | `apps/p2/plugins/send-file/web.tsx` | [118L] Plugin cliente apply (L52-118) registra DeliverablesTail, PresentRow, ReviewTab, deliverablesDefinition e provê chatFileMentions. |
| `packages/client/ui-deliverables/src/client/locales.ts` | codigo | `apps/p2/` | [495L] Dicionários i18n NS='deliverables' (L4-495) em 8 idiomas para cartões, alterações e aba de revisão. |
| `packages/client/ui-deliverables/src/client/present-open.ts` | codigo | `apps/p2/` | [153L] Controlador PresentedOpenController (L27-153) coalescendo aberturas/revelações nativas via POST e metadados loadHost. |
| `packages/client/ui-deliverables/src/client/review-definition.ts` | codigo | `apps/p2/plugins/workspace/tabs.ts` | [50L] Definição changesReviewDefinition (L38-50) da aba lateral changes-review para dsh-resource://changes-review/\*\*. |
| `packages/client/ui-deliverables/src/client/review-store.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [92L] Store createReviewStore (L47-92) mantendo por aba index, split, wrap e navigated com forget. |
| `packages/client/ui-deliverables/src/client/turn-deliverables.ts` | codigo | `apps/p2/plugins/send-file/activity.tsx` | [301L] Definição deliverablesDefinition (L173-244) e producedFileMentions (L281-301) agregando mutações, present e workspace/changes por turno. |
| `packages/client/ui-deliverables/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientes para imports \*.module.css e \*.css (L1-6). |
| `packages/client/ui-deliverables/src/index.ts` | codigo | `apps/p2/plugins/files/server.ts` | [20L] Entrypoint Node apply (L18-20) registrando rotas autenticadas de entregáveis via registerPresentOpen. |
| `packages/client/ui-deliverables/src/present-open.ts` | codigo | `apps/p2/plugins/files/server.ts` | [186L] Rotas HTTP registerPresentOpen (L20-55) servindo resumos/diffs de alterações e openVerified (L87-103) no Host. |
| `packages/client/ui-deliverables/src/presented.ts` | codigo | `apps/p2/src/web/Viewer.tsx` | [87L] Constantes de rota, presentedFileUrl (L63-65) e guards isPresentedHost/isPresentedFile/isPresentedData (L36-77). |
| `packages/client/ui-deliverables/tests/changed-files-hover.client.spec.tsx` | teste | `apps/p2/` | [108L] Testes jsdom de hover 500ms, leitura lazy e Escape em ChangedFiles. |
| `packages/client/ui-deliverables/tests/changes-diff.client.spec.ts` | teste | `apps/p2/` | [64L] Testes de ChangesDiffStore: cache, missing 404, retry, reset e dispose. |
| `packages/client/ui-deliverables/tests/changes-open.host.spec.ts` | teste | `apps/p2/` | [235L] Testes Host das rotas changes.summary, changes.diff e changes.open. |
| `packages/client/ui-deliverables/tests/deliverables.client.spec.tsx` | teste | `apps/p2/` | [1195L] Testes de deliverablesDefinition, producedFileMentions, ChangedFiles e ciclo Cordis. |
| `packages/client/ui-deliverables/tests/file-actions.tsx` | teste | `apps/p2/` | [10L] Helper renderFileActions para slot de ações nativas de arquivo. |
| `packages/client/ui-deliverables/tests/present-open.client.spec.ts` | teste | `apps/p2/` | [224L] Testes de PresentedOpenController: coalescência, 422/500, loadHost e dispose. |
| `packages/client/ui-deliverables/tests/present-open.host.spec.ts` | teste | `apps/p2/` | [277L] Testes Host de registerPresentOpen: forks, symlinks, handlers e cancelamento. |
| `packages/client/ui-deliverables/tests/present-row.client.spec.tsx` | teste | `apps/p2/` | [74L] Testes jsdom de PresentRow: preparação, entrega, falha e inspeção. |
| `packages/client/ui-deliverables/tests/presented-file-card.client.spec.tsx` | teste | `apps/p2/` | [78L] Testes jsdom de PresentedFileCard: erros localizados, sufixo e menu. |
| `packages/client/ui-deliverables/tests/review-tab.client.spec.tsx` | teste | `apps/p2/` | [429L] Testes de ReviewTab, splitRows, renderedHunks, highlight e review-store. |
| `packages/client/ui-deliverables/tests/turn-tail-spacing.client.spec.ts` | teste | `apps/p2/` | [24L] Verificação estática de layout CSS dos cartões de entregáveis. |
| `packages/client/ui-deliverables/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown de empacotamento client do pacote. |
| `packages/client/ui-directory-picker-browse/src/client/DirectoryBrowser.module.css` | codigo | `apps/p2/` | [455L] Estilos CSS Module do diálogo Miller (.dialog, .crumbBar, .column, .createDialog). |
| `packages/client/ui-directory-picker-browse/src/client/DirectoryBrowser.tsx` | codigo | `apps/p2/plugins/envs/DirectoryPicker.tsx` | [1052L] Componente DirectoryBrowser (L273-1052) com colunas Miller, path editor com walk debounced e criação de pasta. |
| `packages/client/ui-directory-picker-browse/src/client/flow.ts` | codigo | `apps/p2/plugins/envs/DirectoryPicker.tsx` | [43L] Adaptador BrowseDirectoryFlow (L33-43) conectando DirectoryFlowOwnerProps a DirectoryBrowser. |
| `packages/client/ui-directory-picker-browse/src/client/index.ts` | codigo | `apps/p2/plugins/envs/DirectoryPicker.tsx` | [189L] Plugin cliente apply (L31-189) registrando dicionários e injeção transacional nos 3 slots directoryFlow. |
| `packages/client/ui-directory-picker-browse/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientes para imports \*.module.css e \*.css (L1-6). |
| `packages/client/ui-directory-picker-browse/src/index.ts` | codigo | `apps/p2/` | [10L] Stub Node apply vazio (L10) para composição declarativa via cordis.yml. |
| `packages/client/ui-directory-picker-browse/tests/client-flow.client.spec.tsx` | teste | `apps/p2/` | [252L] Testes de injeção e rollback transacional de BrowseDirectoryFlow e dicionários. |
| `packages/client/ui-directory-picker-browse/tests/directory-browser.client.spec.tsx` | teste | `apps/p2/` | [1760L] Testes jsdom de DirectoryBrowser: colunas Miller, walk, abort, criação e foco. |
| `packages/client/ui-directory-picker-browse/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown de empacotamento client do pacote. |
| `packages/client/ui-directory-picker-native/src/client/flow.ts` | codigo | `apps/p2/` | [65L] Componente sem UI NativeDirectoryFlow (L25-65) disparando pick() por borda open com guards armed/alive. |
| `packages/client/ui-directory-picker-native/src/client/index.ts` | codigo | `apps/p2/` | [46L] Plugin cliente apply (L23-46) roteando \_\_DSH\_DIRECTORY\_PICKER\_\_ ou uiWorkspace.pickDirectory sob whenAccess. |
| `packages/client/ui-directory-picker-native/src/index.ts` | codigo | `apps/p2/` | [10L] Stub Node apply vazio (L10) para descoberta via Loader/cordis.yml. |
| `packages/client/ui-directory-picker-native/tests/client-flow.client.spec.tsx` | teste | `apps/p2/` | [331L] Testes de NativeDirectoryFlow, ponte preload Desktop mockada e rollback de slots. |
| `packages/client/ui-directory-picker-native/tests/desktop-picker.client.spec.tsx` | teste | `apps/p2/` | [33L] Teste de boot completo da composição Desktop sobre roster webApp. |
| `packages/client/ui-directory-picker-native/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown de empacotamento client do pacote. |
| `packages/client/ui-dockkit/src/components/DockSurface.tsx` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [335L] Orquestra Surface (L175-315), DockSurface (L318-321) e DockLayout (L332-335) com hitTest (L121-154), previews de divisores e ResizeObserver. |
| `packages/client/ui-dockkit/src/components/FloatLayer.tsx` | codigo | `apps/p2/` | [388L] Implementa useFloatGestures (L164-307) e FloatLayer (L351-388) com clamping CSS/viewport, resistência em bordas e retorno por mola via rAF. |
| `packages/client/ui-dockkit/src/components/PaneTree.tsx` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [60L] Renderiza recursivamente a árvore flex de splits e divisores em PaneTree (L31-59) com SizePreview durante arrastes. |
| `packages/client/ui-dockkit/src/components/TabBody.tsx` | codigo | `apps/p2/` | [18L] Envolve renderTab em TabBody (L13-18) com React.memo para evitar re-renderização durante quadros de arraste e mola. |
| `packages/client/ui-dockkit/src/components/TabLayout.tsx` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [161L] Mantém contêineres estáveis TabHost (L41-112) em grid de até duas colunas via TabLayout (L120-161) preservando webviews com inert. |
| `packages/client/ui-dockkit/src/components/TabMenu.tsx` | codigo | `apps/p2/` | [125L] Renderiza menu contextual em portal via TabMenu (L55-125) com placeMenu (L42-52), guarda IME/modal para Escape e supressão se vazio. |
| `packages/client/ui-dockkit/src/components/TabPanel.tsx` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [504L] Renderiza TabStrip (L264-464), PaneDropHints (L467-480) e TabPanel (L483-504) com teclado ARIA, scroll com fade e botões de split/fechar. |
| `packages/client/ui-dockkit/src/components/TabTitle.tsx` | codigo | `apps/p2/` | [8L] Renderiza span .tabTitle em TabTitle (L6-8) para desvanecimento CSS de títulos sem leitura de largura no DOM. |
| `packages/client/ui-dockkit/src/components/dockkit.module.css` | codigo | `apps/p2/` | [860L] Folha CSS Module única (L1-860) com tokens, divisores 0.5px, máscaras de scroll, app-region darwin (L313-318) e clamping .float (L756-780). |
| `packages/client/ui-dockkit/src/components/measure.ts` | codigo | `apps/p2/` | [129L] Mede caixas DOM e estilos computados via measurePaneFits (L90-103) e paneElements (L30-41) para alimentar halvesFit. |
| `packages/client/ui-dockkit/src/components/pointer.ts` | codigo | `apps/p2/src/web/drag-size.ts` | [110L] Gerencia captura de ponteiro e listeners globais via followPointer (L39-60) e useGesture (L85-110) garantindo um gesto ativo por vez. |
| `packages/client/ui-dockkit/src/components/render.ts` | codigo | `apps/p2/` | [52L] Define contratos internos PaneCallbacks (L14-52) e SplitBlock (L11) compartilhados entre superfície e painéis. |
| `packages/client/ui-dockkit/src/contract/adapter.ts` | codigo | `apps/p2/` | [109L] Define contratos externos de localização DockLabels (L17-44), renderizadores TabRenderer/TabMenuExtras (L54-69) e DockIntents (L78-109). |
| `packages/client/ui-dockkit/src/contract/types.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [201L] Define modelo normalizado LayoutState (L105-118), IDs marcados e união discriminada de 18 operações reversíveis LayoutOp (L137-192). |
| `packages/client/ui-dockkit/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript de módulos \*.module.css e \*.css (L1-6). |
| `packages/client/ui-dockkit/src/engine/constraints.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [104L] Define limites V1 (MAX\_DOCK\_PANES=4 L10, MIN\_PANE\_FRACTION=0.12 L13), zoneAt/zoneSplit (L52-76) e clampSizes iterativo (L84-104). |
| `packages/client/ui-dockkit/src/engine/controller.ts` | codigo | `apps/p2/plugins/views/layout-store.ts` | [315L] Encapsula Sequencer, IdMinter e planners em DockController (L54-315) expondo subscribe/getSnapshot estáveis e undo/redo. |
| `packages/client/ui-dockkit/src/engine/geometry.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [317L] Implementa geometria pura de drop, regra halvesFit (L127-138), legalFloatRect (L235-244) e resistência hiperbólica resistedRect/unresistedRect (L258-287). |
| `packages/client/ui-dockkit/src/engine/initial.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [73L] Fornece gerador determinístico de IDs createIdMinter (L23-32) e estado inicial colapsado createInitialState (L48-73). |
| `packages/client/ui-dockkit/src/engine/operations.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [464L] Executa mutações puras da árvore em applyOp (L423-454) e replay (L462-464), produzindo inversos exatos em ApplyResult. |
| `packages/client/ui-dockkit/src/engine/planner.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [398L] Planeja intenções puras (planOpenContent L192-208, planDropTab L270-307, planSettle L382-398) emitindo LayoutOp\[\] sem mutar estado. |
| `packages/client/ui-dockkit/src/engine/sequence.ts` | codigo | `apps/p2/` | [243L] Gerencia histórico linear undo/redo com record/stepBack/stepForward (L98-153) e Sequencer (L156-243), colapsando sequências de foco. |
| `packages/client/ui-dockkit/src/engine/spring.ts` | codigo | `apps/p2/` | [78L] Simula mola amortecida em subpassos Euler via stepSpring (L41-50), launchVelocity (L63-68) e springSettled (L76-78). |
| `packages/client/ui-dockkit/src/engine/tree.ts` | codigo | `apps/p2/plugins/views/layout.ts` | [323L] Fornece leitores (getNode/dockPaneIds L27-152, topRightPaneId L321-323) e escritores imutáveis preservando identidade (withNodes L193-205, normalizeSizes L161-166). |
| `packages/client/ui-dockkit/src/index.ts` | codigo | `apps/p2/` | [70L] Barrel público re-exportando motor, limites, planners, DockController, contratos e componentes React (L20-70). |
| `packages/client/ui-dockkit/tests/app-region-styles.client.spec.ts` | teste | `apps/p2/` | [63L] Testa regras CSS de app-region macOS e clamping Windows |
| `packages/client/ui-dockkit/tests/apply.client.spec.ts` | teste | `apps/p2/` | [629L] Testa round-trip inverso, replay e erros de applyOp |
| `packages/client/ui-dockkit/tests/components.client.spec.tsx` | teste | `apps/p2/` | [1681L] Testa DockSurface, FloatLayer, TabMenu, teclado e regra de espaço |
| `packages/client/ui-dockkit/tests/constraints.client.spec.ts` | teste | `apps/p2/` | [131L] Testa limite de painéis, zonas de dock e clampSizes |
| `packages/client/ui-dockkit/tests/controller.client.spec.ts` | teste | `apps/p2/` | [360L] Testa intents de DockController, assinaturas e undo/redo |
| `packages/client/ui-dockkit/tests/fixtures.client.ts` | teste | `apps/p2/` | [69L] Fixtures de teste com labels, abas e controladores semeados |
| `packages/client/ui-dockkit/tests/float-bounds.client.spec.ts` | teste | `apps/p2/` | [118L] Testa legalFloatRect, resistência hiperbólica, inversa e boundedResize |
| `packages/client/ui-dockkit/tests/float-recovery.client.spec.tsx` | teste | `apps/p2/` | [441L] Testa animação de mola, interrupções e reduced-motion em FloatLayer |
| `packages/client/ui-dockkit/tests/geometry.client.spec.ts` | teste | `apps/p2/` | [144L] Testa hit-test, zonas, slots de barra e halvesFit |
| `packages/client/ui-dockkit/tests/measure.client.spec.ts` | teste | `apps/p2/` | [122L] Testa measurePaneFits com estilos computados e fallback de divisores |
| `packages/client/ui-dockkit/tests/planner.client.spec.ts` | teste | `apps/p2/` | [406L] Testa determinismo dos planners, imutabilidade, settle e histórico |
| `packages/client/ui-dockkit/tests/sequence.client.spec.ts` | teste | `apps/p2/` | [203L] Testes de Sequencer, histórico linear, colapso de foco e undo/redo de layout |
| `packages/client/ui-dockkit/tests/split-room.client.spec.tsx` | teste | `apps/p2/plugins/views/Workbench.tsx` | [93L] Testes de ResizeObserver e disponibilidade de split em DockLayout |
| `packages/client/ui-dockkit/tests/spring.client.spec.ts` | teste | `apps/p2/` | [88L] Testes de física de mola stepSpring, launchVelocity e springSettled |
| `packages/client/ui-dockkit/tests/tab-layout.client.spec.tsx` | teste | `apps/p2/plugins/views/Workbench.tsx` | [379L] Testes de TabLayout, keepMounted, painéis flutuantes e scrollLeft por aba |
| `packages/client/ui-dockkit/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração tsdown staticLinked para pacote browser ui-dockkit |
| `packages/client/ui-entry-customization/src/client/EntryMenu.module.css` | codigo | `apps/p2/` | [32L] Estilos de EntryMenu para título, marca ativa e botão pin no hover/teclado L1-32 |
| `packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | codigo | `apps/p2/plugins/views/sheet.tsx` | [71L] EntryMenuContent L35-71 renderiza itens não fixados/dobrados e ações de descobrir/criar plugins |
| `packages/client/ui-entry-customization/src/client/index.ts` | codigo | `apps/p2/plugins/agent-plugins/worker.ts` | [66L] apply L29-66 registra locales e injeta EntryMenuContent nos três slots de menu More |
| `packages/client/ui-entry-customization/src/client/locales.ts` | codigo | `apps/p2/` | [87L] Dicionários em oito idiomas (en..pt) para fixação e criação de plugins L2-87 |
| `packages/client/ui-entry-customization/src/css-modules.d.ts` | codigo | `apps/p2/` | [5L] Declaração TypeScript para imports \*.module.css L2-5 |
| `packages/client/ui-entry-customization/src/index.ts` | codigo | `apps/p2/` | [2L] Companion host vazio apply L2 para registro do plugin no Cordis |
| `packages/client/ui-entry-customization/tests/host-entry.client.spec.ts` | teste | `apps/p2/` | [17L] Teste de montagem e descarte do companion host no Cordis |
| `packages/client/ui-entry-customization/tests/menu.client.spec.tsx` | teste | `apps/p2/plugins/views/sheet.tsx` | [262L] Testes de EntryMenuContent, fixação por teclado, telemetria e criação de plugin |
| `packages/client/ui-entry-customization/tests/reader-boot.client.spec.ts` | teste | `apps/p2/` | [12L] Teste de boot Web sem permissão pluginManager/listBundles mantendo outras entradas More |
| `packages/client/ui-entry-customization/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para ui-entry-customization |
| `packages/client/ui-file-actions/src/client/context-menus.tsx` | codigo | `apps/p2/plugins/workspace/file.tsx` | [108L] registerFileMenus L18-108 contribui ações de cópia, download, saveAs e reveal nos menus de contexto |
| `packages/client/ui-file-actions/src/client/files.ts` | codigo | `apps/p2/src/web/Viewer.tsx` | [96L] BrowserFileActions L16-96 e exportName L11-13 salvam bytes originais e copiam PNG via canvas |
| `packages/client/ui-file-actions/src/client/index.ts` | codigo | `apps/p2/plugins/workspace/server.ts` | [39L] apply L24-39 provê ctx.fileActions, ícones no renderer e registra menus contextuais de arquivo/imagem |
| `packages/client/ui-file-actions/src/client/locales.ts` | codigo | `apps/p2/` | [132L] Dicionários de rótulos, falhas e notificações de download/cópia em oito idiomas L4-132 |
| `packages/client/ui-file-actions/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada Host vazia apply L4 para descoberta do plugin pelo Loader |
| `packages/client/ui-file-actions/src/types.ts` | codigo | `apps/p2/` | [45L] Contratos FileActionSource, FileSaveResult, DesktopFileActions e FileActions L3-45 |
| `packages/client/ui-file-actions/tests/files.client.spec.ts` | teste | `apps/p2/src/web/Viewer.tsx` | [245L] Testes de BrowserFileActions, exportName, transcodificação PNG e cancelamento no unload |
| `packages/client/ui-file-actions/tests/plugin-menus.client.spec.ts` | teste | `apps/p2/plugins/workspace/file.tsx` | [73L] Testes de registro e remoção de menus contextuais file-actions.file e image |
| `packages/client/ui-file-actions/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para ui-file-actions |
| `packages/client/ui-file-drag/src/client/feedback.tsx` | codigo | `apps/p2/` | [26L] FileDragFeedback L23-26 exibe Toast de erro desacoplado no slot shell.overlay |
| `packages/client/ui-file-drag/src/client/index.ts` | codigo | `apps/p2/` | [50L] apply L31-50 provê ctx.fileDrag com bridge Desktop v1 e registra feedback overlay |
| `packages/client/ui-file-drag/src/client/locales.ts` | codigo | `apps/p2/` | [30L] Dicionários da mensagem de falha de arraste de arquivo em oito idiomas L2-23 |
| `packages/client/ui-file-drag/src/client/transfers.ts` | codigo | `apps/p2/` | [164L] FileTransfers L10-164 prepara arraste nativo por recurso/bytes e browser via DownloadURL e token local |
| `packages/client/ui-file-drag/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada Host vazia apply L4 para registro do pacote ui-file-drag |
| `packages/client/ui-file-drag/tests/plugin.client.spec.tsx` | teste | `apps/p2/` | [102L] Testes de ciclo de vida do plugin ui-file-drag e toast após unmount da origem |
| `packages/client/ui-file-drag/tests/transfers.client.spec.ts` | teste | `apps/p2/` | [202L] Testes de FileTransfers cobrindo recurso SHA-256, fallback bytes, DownloadURL e cancelamento |
| `packages/client/ui-file-drag/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para ui-file-drag |
| `packages/client/ui-goal/src/client/GoalBar.module.css` | codigo | `apps/p2/` | [132L] Estilos da faixa GoalBar e formulário inline acima do composer L5-132 |
| `packages/client/ui-goal/src/client/GoalBar.tsx` | codigo | `apps/p2/` | [205L] GoalBar L43-174 e GoalDock L183-205 renderizam fase, edição inline, limpeza e pause/resume CAS |
| `packages/client/ui-goal/src/client/GoalCommandInputView.module.css` | codigo | `apps/p2/` | [33L] Estilos da bolha do comando /goal alinhada à direita como mensagem de usuário L1-33 |
| `packages/client/ui-goal/src/client/GoalCommandInputView.tsx` | codigo | `apps/p2/` | [41L] GoalCommandInputView L19-41 renderiza eco do comando /goal via factory conversation.user.text |
| `packages/client/ui-goal/src/client/GoalCommandReference.tsx` | codigo | `apps/p2/` | [12L] GoalCommandReference L10-12 exibe chip não interativo para token /goal confirmado |
| `packages/client/ui-goal/src/client/activation-source.ts` | codigo | `apps/p2/` | [142L] createGoalActivationSource L41-142 ordena leituras goals.get, eventos activation-changed e resets por épocas |
| `packages/client/ui-goal/src/client/goal-command-input.ts` | codigo | `apps/p2/` | [73L] goalCommandInputDefinition L38-73 e goalCommandText L33-35 projetam command/run de /goal no chat |
| `packages/client/ui-goal/src/client/index.ts` | codigo | `apps/p2/` | [155L] apply L70-155 registra projeção, regra /goal, dock com sessions.using e RPCs CAS de meta |
| `packages/client/ui-goal/src/client/locales.ts` | codigo | `apps/p2/` | [132L] Dicionários goal em oito idiomas para fases, rótulos aria e ações L4-132 |
| `packages/client/ui-goal/src/client/slots.ts` | codigo | `apps/p2/` | [63L] Contratos GoalActionResult, GoalActivationSnapshot, GoalBarActions e GoalBarInjected L18-63 |
| `packages/client/ui-goal/src/client/user-text-rules.ts` | codigo | `apps/p2/` | [36L] goalCommandReferenceRule L17-36 decora somente ranges exatos confirmados em UserTextFacts.commands |
| `packages/client/ui-goal/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript para \*.module.css e \*.css em ui-goal L1-6 |
| `packages/client/ui-goal/src/index.ts` | codigo | `apps/p2/` | [9L] Entrada Host inerte apply L9 para carregamento do plugin ui-goal |
| `packages/client/ui-goal/tests/activation-source.client.spec.ts` | teste | `apps/p2/` | [200L] Testes de createGoalActivationSource para proteção contra leitura obsoleta e cleanup de listeners |
| `packages/client/ui-goal/tests/browser-plugin.client.spec.tsx` | teste | `apps/p2/` | [392L] Testes do plugin ui-goal browser cobrindo retenção de sessão, CAS e remoção HMR |
| `packages/client/ui-goal/tests/goal-command-input-styles.client.spec.ts` | teste | `apps/p2/` | [31L] Teste estático de tipografia CSS do GoalCommandInputView sem sobrescrever font-family |
| `packages/client/ui-goal/tests/goal-command-input.client.spec.tsx` | teste | `apps/p2/` | [200L] Testes de projeção e renderização do nó command-input de /goal no chat |
| `packages/client/ui-goal/tests/goalbar.client.spec.tsx` | teste | `apps/p2/` | [267L] Testes unitários de GoalBar cobrindo edição inline, single-flight, tooltips e estados bloqueado/pausado |
| `packages/client/ui-goal/tests/user-text-rules.client.spec.ts` | teste | `apps/p2/` | [99L] Testes de goalCommandReferenceRule com offsets UTF-16 e limites de palavra |
| `packages/client/ui-goal/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para ui-goal |
| `packages/client/ui-input-trigger/src/client/MenuView.module.css` | codigo | `apps/p2/` | [285L] Estilos de MenuView para overlay ancorado, gradiente de overflow, skeletons e breadcrumbs L1-285 |
| `packages/client/ui-input-trigger/src/client/MenuView.tsx` | codigo | `apps/p2/src/web/file-completion.tsx` | [222L] MenuView L47-222 renderiza listbox combobox via aria-activedescendant sem roubar foco do composer |
| `packages/client/ui-input-trigger/src/client/contract.ts` | codigo | `apps/p2/src/runtime/tui-commands.ts` | [25L] InputTriggerServiceContract L12-25 define registro de fontes e resolução por escopo de sessão |
| `packages/client/ui-input-trigger/src/client/controller.ts` | codigo | `apps/p2/src/web/file-completion.tsx` | [665L] InputTriggerController L61-665 gerencia hit, fetches canceláveis, menu, léxico, onSpace, arbitrate e adjudicate |
| `packages/client/ui-input-trigger/src/client/index.ts` | codigo | `apps/p2/src/web/file-completion.tsx` | [87L] apply L60-87 inicia InputTriggerService e registra MenuView no slot conversation.input.overlay |
| `packages/client/ui-input-trigger/src/client/locales.ts` | codigo | `apps/p2/` | [112L] Dicionários slash.menu em oito idiomas para títulos de grupos, loading e drill L8-112 |
| `packages/client/ui-input-trigger/src/client/service.ts` | codigo | `apps/p2/src/tui/completion.ts` | [120L] InputTriggerService L31-120 mantém lista de fontes por trigger e mapa fraco de controladores por sessão |
| `packages/client/ui-input-trigger/src/client/slots.ts` | codigo | `apps/p2/src/web/file-completion.tsx` | [35L] MenuViewInjected L8-35 expõe stores menu/headers e callbacks onPick/onHover/onCrumb/onDismiss |
| `packages/client/ui-input-trigger/src/core/contract.ts` | codigo | `apps/p2/src/runtime/completion.ts` | [64L] Contratos puros TriggerHit, MenuState, MenuEvent, MenuReduce e ExactMatch L11-64 |
| `packages/client/ui-input-trigger/src/core/detect.ts` | codigo | `apps/p2/src/runtime/completion.ts` | [76L] detectTrigger L48-76 e boundaryOk L20-30 detectam @ e / evitando URLs e respeitando tiers de guarda |
| `packages/client/ui-input-trigger/src/core/menu.ts` | codigo | `apps/p2/src/web/file-completion.tsx` | [169L] menuReduce L94-154, seedGroups L30-44 e exactMatch L165-169 reduzem estado do menu por geração |
| `packages/client/ui-input-trigger/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript para \*.module.css e \*.css em ui-input-trigger L1-6 |
| `packages/client/ui-input-trigger/src/index.ts` | codigo | `apps/p2/` | [9L] Entrada Host inerte apply L9 para descoberta do plugin ui-input-trigger pelo Loader |
| `packages/client/ui-input-trigger/src/types.ts` | codigo | `apps/p2/src/tui/completion.ts` | [248L] Contratos InputTriggerSource, InputTriggerCandidate, ReferenceCodec, SubmitEnvelope e TriggerGuard L30-248 |
| `packages/client/ui-input-trigger/tests/apply.client.spec.ts` | teste | `apps/p2/src/web/file-completion.tsx` | [115L] Testes de montagem do InputTriggerService e injeção de MenuView no contexto Cordis |
| `packages/client/ui-input-trigger/tests/core-detect.client.spec.ts` | teste | `apps/p2/src/runtime/completion.ts` | [126L] Testes de detectTrigger cobrindo fronteiras de palavra, URLs, tiers e aspas abertas em @ |
| `packages/client/ui-input-trigger/tests/core-menu.client.spec.ts` | teste | `apps/p2/src/web/file-completion.tsx` | [249L] Testes do redutor menuReduce para gerações obsoletas, falhas silenciosas e navegação circular |
| `packages/client/ui-input-trigger/tests/menu-view.client.spec.tsx` | teste | `apps/p2/src/web/file-completion.tsx` | [376L] Testes de MenuView cobrindo combobox ARIA, clamping de altura, breadcrumbs e dismiss externo |
| `packages/client/ui-input-trigger/tests/service.client.spec.ts` | teste | `apps/p2/src/web/file-completion.tsx` | [1338L] Testes de `registerSource`,`track`,`arbitrate`,`adjudicate`e`resolveClaim`. |
| `packages/client/ui-input-trigger/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuracao `tsdown` `clientBundle` para bundle cliente do pacote. |
| `packages/client/ui-jobs/src/client/JobsSection.module.css` | codigo | `apps/p2/` | [266L] Estilos CSS Module para `.runningIndicator`(L2),`.rowLine`(L88-97),`.stop`(L181-198),`.stopArmed`(L214-222) e`.panel` (L234-255). |
| `packages/client/ui-jobs/src/client/JobsSection.tsx` | codigo | `packages/coding-agent/src/extensions/run/section.ts` | [526L] Renderiza `JobsSection`(L336-507) e`JobsRunningIndicator`(L517-526) com`FOLD_LIMIT = 5`(L62),`KILL_ARM_MS = 3_000`(L65),`useAccess('job/kill')`(L340) e`TerminalBlock`em`JobItem` (L193-318). |
| `packages/client/ui-jobs/src/client/index.ts` | codigo | `apps/p2/plugins/chat/web.tsx` | [69L] Plugin cliente que injeta `['jobs', 'slots', 'locale']`(L29) e registra em`apply` (L35-69) a secao e o indicador no painel de sessao. |
| `packages/client/ui-jobs/src/client/jobs-store.ts` | codigo | `packages/coding-agent/src/extensions/run/registry.ts` | [68L] Factory `createJobsSectionStore`(L35-68) que mantem por sessao os estados`cleared`,`settledOpen`e`unfolded`. |
| `packages/client/ui-jobs/src/client/locales.ts` | codigo | `apps/p2/` | [359L] Dicionarios i18n do namespace `NS = 'job'`(L4) em 8 idiomas (`zh`,`en`,`ja`,`es`,`fr`,`de`,`ru`,`pt`). |
| `packages/client/ui-jobs/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaracoes TypeScript de modulo CSS para build cliente. |
| `packages/client/ui-jobs/src/index.ts` | codigo | `apps/p2/` | [9L] Entrypoint host com funcao `apply` vazia sem efeito colateral. |
| `packages/client/ui-jobs/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [146L] Testes de registro de slots e store do plugin `ui-jobs`. |
| `packages/client/ui-jobs/tests/jobs-section.client.spec.tsx` | teste | `packages/coding-agent/src/extensions/run/section.ts` | [759L] Testes React de `JobsSection` cobrindo folding, kill e observacao. |
| `packages/client/ui-jobs/tests/jobs-styles.client.spec.ts` | teste | `apps/p2/` | [39L] Testes verificando seletores CSS Module aplicados no painel jobs. |
| `packages/client/ui-jobs/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuracao `tsdown` `clientBundle`para bundle cliente`ui-jobs`. |
| `packages/client/ui-layout/src/client/AppFrame.module.css` | codigo | `apps/p2/` | [372L] Grid CSS Module `.frame`(L1-52), colunas`.sidebarCol`/`.centerCol`(L59-167) com folgas macOS/Windows,`.handle`(L220-255) e modo`[data-sidebar-drawer]` (L272-353). |
| `packages/client/ui-layout/src/client/AppFrame.tsx` | codigo | `apps/p2/src/web/AppLayout.tsx` | [343L] Componente `AppFrame`(L130-343) com`DragHandle`(L66-126) por pointer-capture e rAF,`ResizeObserver`,`DocumentTitle` e seis slots filhos. |
| `packages/client/ui-layout/src/client/DocumentTitle.tsx` | codigo | `apps/p2/` | [29L] Componente `DocumentTitle`(L17-29) que projeta o titulo da sessao retida em`mainView`para`document.title`. |
| `packages/client/ui-layout/src/client/columns.ts` | codigo | `apps/p2/src/web/AppLayout.tsx` | [64L] Define limites de largura (`CENTER_MIN=400`,`SIDEBAR_DRAWER_BREAKPOINT=768`,`RIGHTBAR_MAX_RATIO=0.7`, L11-31),`clampWidth`(L40-42) e`computeColumns` (L55-64). |
| `packages/client/ui-layout/src/client/index.ts` | codigo | `apps/p2/plugins/web-shell/web.tsx` | [245L] Aumenta `SlotMap`(L43-122) com 6 slots, injeta`['slots', 'theme', 'locale', 'shortcuts']`(L154) e em`apply`(L162-245) registra root slot, atalho e`ThemePresenter`. |
| `packages/client/ui-layout/src/client/service.ts` | codigo | `apps/p2/src/web/sidebar.ts` | [106L] Contrato `ILayout`(L29-55) e`LayoutController`(L58-106) gerenciando`selectPanel`,`beginNavigation`com`AbortController`,`toggleSidebar`e`openRightbar`/`closeRightbar`. |
| `packages/client/ui-layout/src/client/shortcut-locales.ts` | codigo | `apps/p2/` | [24L] Mapa i18n em 8 idiomas para atalho de sidebar. |
| `packages/client/ui-layout/src/client/stores.ts` | codigo | `apps/p2/src/web/session-panels.ts` | [148L] Factory `createLayoutStore`(L78-148) via`defineStore`para`panelInfo`e`layoutInfo` em memoria sem persistencia local. |
| `packages/client/ui-layout/src/client/theme-presenter.ts` | codigo | `apps/p2/src/web/theme.ts` | [128L] Classe `ThemePresenter`(L48-128) sincronizando tema, variaveis inline no`body`,`meta[name="theme-color"]`e`MutationObserver`em`document.head`com`dispose()`. |
| `packages/client/ui-layout/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaracoes TypeScript de modulo CSS para `ui-layout`. |
| `packages/client/ui-layout/src/index.ts` | codigo | `apps/p2/` | [4L] Entrypoint host com funcao `apply` vazia sem efeito colateral. |
| `packages/client/ui-layout/tests/app-frame.client.spec.tsx` | teste | `apps/p2/src/web/AppLayout.tsx` | [799L] Testes DOM de `AppFrame`,`DragHandle`, drawers e slots. |
| `packages/client/ui-layout/tests/apply.client.spec.ts` | teste | `apps/p2/plugins/web-shell/web.tsx` | [243L] Testes de registro de slots, atalho e `ThemePresenter`. |
| `packages/client/ui-layout/tests/columns.client.spec.ts` | teste | `apps/p2/src/web/AppLayout.tsx` | [58L] Testes unitarios de `computeColumns` e restricoes de colunas. |
| `packages/client/ui-layout/tests/document-title.client.spec.tsx` | teste | `apps/p2/` | [85L] Testes React de projecao de titulo em `DocumentTitle`. |
| `packages/client/ui-layout/tests/layout-store.client.spec.ts` | teste | `apps/p2/src/web/session-panels.ts` | [310L] Testes de estado `panelInfo`e`layoutInfo`em`createLayoutStore`. |
| `packages/client/ui-layout/tests/service.client.spec.ts` | teste | `apps/p2/src/web/sidebar.ts` | [105L] Testes unitarios de `LayoutController`, navegacao abortavel e rightbar. |
| `packages/client/ui-layout/tests/theme-presenter.client.spec.ts` | teste | `apps/p2/src/web/theme.ts` | [205L] Testes de aplicacao de tema, CSS vars e `MutationObserver`. |
| `packages/client/ui-layout/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuracao `tsdown` `clientBundle`para bundle cliente`ui-layout`. |
| `packages/client/ui-message-feedback/src/client/FeedbackDialog.module.css` | codigo | `apps/p2/` | [105L] Estilos CSS Module do modal `.dialog`(L3-7), chips`.chip`/`.chipActive`(L15-58) e campo`.detail` (L62-90). |
| `packages/client/ui-message-feedback/src/client/FeedbackDialog.tsx` | codigo | `apps/p2/` | [128L] Define registro exaustivo `CATEGORY_CHIPS`(L23-32) e renderiza`FeedbackDialog`(L45-128) com`Modal`de categorias/detalhe e`Toast`ancorado sobre`[data-composer-card]`. |
| `packages/client/ui-message-feedback/src/client/MessageFeedbackActions.module.css` | codigo | `apps/p2/` | [48L] Estilos CSS Module de `.action`(L1-41) escalado por`--dsh-content-font-delta`e estado`.failure` (L43-48). |
| `packages/client/ui-message-feedback/src/client/MessageFeedbackActions.tsx` | codigo | `apps/p2/` | [120L] Exporta `MessageFeedbackActions`(L26-28) com guarda`useAccess('messageFeedback/put')`e`FeedbackRatingButtons`(L30-120) com pre-aquecimento`seed()` em hover/foco. |
| `packages/client/ui-message-feedback/src/client/controller.ts` | codigo | `apps/p2/` | [311L] Implementa `describe`(L65-74) e`MessageFeedbackController`(L90-311) serializando mutacoes na fila`operationTail`com CAS`ifVersion`e reconciliacao de`version-conflict`. |
| `packages/client/ui-message-feedback/src/client/dialog.ts` | codigo | `apps/p2/` | [136L] Implementa `FeedbackDialogController`(L46-136) usando`SnapshotStore`com guarda monotonic`generation`e sequenciador`toastSeq` contra resolucoes assincronas obsoletas. |
| `packages/client/ui-message-feedback/src/client/index.ts` | codigo | `apps/p2/` | [142L] Plugin cliente que injeta servicos remotos (L60), fornece `feedbackUi`em`apply`(L68-142), resincroniza em`connection/reset`e registra acoes/overlay/comando`/feedback`. |
| `packages/client/ui-message-feedback/src/client/locales.ts` | codigo | `apps/p2/` | [203L] Define dicionários i18n em 8 idiomas (zh L4-25 a pt L182-203) e o tipo MessageFeedbackKey (L28) para o namespace feedback. |
| `packages/client/ui-message-feedback/src/client/slots.ts` | codigo | `apps/p2/` | [84L] Declara interfaces de injeção e props para ações de feedback (MessageFeedbackInjected L23-49) e diálogo (FeedbackDialogInjected L58-79). |
| `packages/client/ui-message-feedback/src/client/surface.ts` | codigo | `apps/p2/` | [46L] Agrupa por sessão MessageFeedbackController e FeedbackDialogController em FeedbackSurface (L16-46), roteando envios via recordSession (L34-39). |
| `packages/client/ui-message-feedback/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para módulos CSS e folhas de estilo (L1-6). |
| `packages/client/ui-message-feedback/src/index.ts` | codigo | `apps/p2/` | [9L] Ponto de entrada Node inerte exportando apply() vazio (L9) para registro no loader Cordis. |
| `packages/client/ui-message-feedback/tests/browser-plugin.client.spec.tsx` | teste | `apps/p2/` | [336L] Testes do plugin browser ui-message-feedback em jsdom com Cordis. |
| `packages/client/ui-message-feedback/tests/controller.client.spec.ts` | teste | `apps/p2/` | [512L] Testes unitários de CAS, serialização e conflitos do MessageFeedbackController. |
| `packages/client/ui-message-feedback/tests/dialog.client.spec.ts` | teste | `apps/p2/` | [196L] Testes unitários de rascunho, envio e toasts do FeedbackDialogController. |
| `packages/client/ui-message-feedback/tests/feedback-dialog.client.spec.tsx` | teste | `apps/p2/` | [153L] Testes de renderização e interações do componente FeedbackDialog. |
| `packages/client/ui-message-feedback/tests/message-feedback-actions.client.spec.tsx` | teste | `apps/p2/` | [336L] Testes de renderização e gestos do componente MessageFeedbackActions. |
| `packages/client/ui-message-feedback/tests/styles.client.spec.ts` | teste | `apps/p2/` | [110L] Testes estáticos de tokens CSS e geometria dos módulos de estilo. |
| `packages/client/ui-message-feedback/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de bundle tsdown para pacote client. |
| `packages/client/ui-model-selection/src/client/ModelSelect.module.css` | codigo | `apps/p2/` | [394L] Estilos CSS Module para .trigger (L60-83), menu ancorado .menu (L145-181) e linhas de seleção de modelo. |
| `packages/client/ui-model-selection/src/client/ModelSelect.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [725L] Componente React ModelSelect (L76-725) do assento de modelo no composer com menu em 2 níveis, busca fuzzy e navegação por teclado. |
| `packages/client/ui-model-selection/src/client/catalog.ts` | codigo | `apps/p2/plugins/models/contract.ts` | [107L] Gerencia o catálogo global ModelCatalogDirectory (L16-107) com deduplicação de load() (L48-83), cache reasoningFor (L31-33) e reset por geração. |
| `packages/client/ui-model-selection/src/client/directory.ts` | codigo | `apps/p2/plugins/chat/model-choice.ts` | [200L] Controlador por sessão ModelDirectory (L39-196) combinando catálogo e projeção durável via syncInputs (L158-195) e select() serializado (L92-129). |
| `packages/client/ui-model-selection/src/client/index.ts` | codigo | `apps/p2/plugins/chat/commands.tsx` | [196L] Entrada client apply() (L115-196) que monta ModelDirectoryResolver e registra o comando /model e o slot conversation.input.model. |
| `packages/client/ui-model-selection/src/client/locales.ts` | codigo | `apps/p2/` | [228L] Dicionários i18n em 8 idiomas para o namespace model (zh L12-36 a pt L204-228) e tipo ModelKey (L39). |
| `packages/client/ui-model-selection/src/client/provider-order.ts` | codigo | `apps/p2/plugins/chat/commands.tsx` | [12L] Ordena provedores via orderModelProviders (L8-12) priorizando deepseek-account e deepseek-official antes dos demais. |
| `packages/client/ui-model-selection/src/client/service.ts` | codigo | `apps/p2/plugins/chat/model-screens.ts` | [92L] Serviço Cordis ModelDirectoryResolver (L38-92) gerenciando ModelDirectory por sessão em WeakMapWithValues via directoryFor() (L68-92). |
| `packages/client/ui-model-selection/src/client/slots.ts` | codigo | `apps/p2/` | [113L] Declara sub-slots de modelo no SlotMap (L48-90) e contratos ModelSelectInjected (L94-113) e ModelMenuOptions (L39-45). |
| `packages/client/ui-model-selection/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para módulos CSS e folhas de estilo (L1-6). |
| `packages/client/ui-model-selection/src/index.ts` | codigo | `apps/p2/` | [9L] Ponto de entrada Node inerte exportando apply() vazio (L9) para descoberta pelo loader. |
| `packages/client/ui-model-selection/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [590L] Testes do plugin browser ui-model-selection e compartilhamento de estado. |
| `packages/client/ui-model-selection/tests/catalog.client.spec.ts` | teste | `apps/p2/` | [95L] Testes unitários de deduplicação e geração em ModelCatalogDirectory. |
| `packages/client/ui-model-selection/tests/model-menu-pane.client.spec.tsx` | teste | `apps/p2/` | [116L] Testes de painéis e opções de extensão no ModelSelect. |
| `packages/client/ui-model-selection/tests/model-select.client.spec.tsx` | teste | `apps/p2/` | [1156L] Suite React completa de navegação, busca e acessibilidade do ModelSelect. |
| `packages/client/ui-model-selection/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de bundle tsdown para pacote client. |
| `packages/client/ui-open-in-app/src/client/FileRouteAction.tsx` | codigo | `apps/p2/` | [37L] Adaptador FileRouteAction (L27-37) que consulta associações em rotas autenticadas de entrega via queryRoute (L10-19). |
| `packages/client/ui-open-in-app/src/client/OpenInAppAction.tsx` | codigo | `apps/p2/` | [58L] Componente OpenInAppAction (L34-58) que adapta o catálogo de IDEs/terminais instalados para OpenTargetButton. |
| `packages/client/ui-open-in-app/src/client/OpenPathAction.tsx` | codigo | `apps/p2/` | [67L] Adaptador de cabeçalho de documento OpenPathAction (L65-67) e FileOpenTarget (L40-58) sobre disponibilidade desktop. |
| `packages/client/ui-open-in-app/src/client/OpenPathEmptyAction.tsx` | codigo | `apps/p2/` | [21L] Ação proeminente OpenPathEmptyAction (L19-21) delegando para FileOpenTarget em documentos sem prévia. |
| `packages/client/ui-open-in-app/src/client/OpenTargetButton.module.css` | codigo | `apps/p2/` | [92L] Estilos CSS Module do botão dividido OpenTargetButton nos modos compacto e grande (L1-92). |
| `packages/client/ui-open-in-app/src/client/OpenTargetButton.tsx` | codigo | `apps/p2/` | [161L] Botão dividido compartilhado OpenTargetButton (L85-161) com menu de aplicativos, fallback de ícone e serialização via useOpenTargetGesture (L52-69). |
| `packages/client/ui-open-in-app/src/client/applications.ts` | codigo | `apps/p2/` | [40L] Tabela APP\_LABEL\_KEY (L5-40) mapeando IDs de editores, gerenciadores Git e terminais suportados para chaves i18n. |
| `packages/client/ui-open-in-app/src/client/context-menus.tsx` | codigo | `apps/p2/` | [224L] Registra menus de contexto workspace/directory/file/url/image em registerContextMenus (L53-216) com cache de verificação e re-resolução. |
| `packages/client/ui-open-in-app/src/client/controller.ts` | codigo | `apps/p2/` | [117L] Controlador OpenInAppController (L26-117) para carregar apps instalados, persistir escolha e serializar launch() via HTTP. |
| `packages/client/ui-open-in-app/src/client/file-applications.ts` | codigo | `apps/p2/` | [73L] Hook useFileApplications (L63-73) compartilhando consultas de associação com contagem de referências e cancelamento via AbortController. |
| `packages/client/ui-open-in-app/src/client/index.ts` | codigo | `apps/p2/` | [148L] Entrada client apply() (L56-148) registrando controladores, menus de contexto, atalho workspace.openLocal e 5 slots de abertura. |
| `packages/client/ui-open-in-app/src/client/locales.ts` | codigo | `apps/p2/` | [316L] Dicionários i18n em 8 idiomas para o namespace open-in-app e nomes de produtos (PRODUCT\_NAMES L7-38). |
| `packages/client/ui-open-in-app/src/client/open-path.ts` | codigo | `apps/p2/` | [185L] Controlador OpenInAppPathController (L58-185) para disponibilidade desktop, cache de associações por extensão e chamadas openWorkspacePath. |
| `packages/client/ui-open-in-app/src/client/open-toast.tsx` | codigo | `apps/p2/` | [65L] Fonte global de anúncios createOpenInAppToastSource (L31-44) e banner OpenInAppToast (L56-65) exibindo falhas e confirmações mobile. |
| `packages/client/ui-open-in-app/src/client/outcome.ts` | codigo | `apps/p2/` | [8L] Reexporta tipos OpenInAppPathFailure (L5) e OpenInAppOutcome (L8) de ui-deliverables. |
| `packages/client/ui-open-in-app/src/client/session-open-with.ts` | codigo | `apps/p2/` | [53L] Registra submenu openWith para sessões em registerSessionOpenWith (L18-53) compartilhando OpenInAppController. |
| `packages/client/ui-open-in-app/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para módulos CSS e folhas de estilo (L1-6). |
| `packages/client/ui-open-in-app/src/index.ts` | codigo | `apps/p2/` | [10L] Ponto de entrada Node inerte exportando apply() vazio (L10) para descoberta pelo loader. |
| `packages/client/ui-open-in-app/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [460L] Testes do plugin browser ui-open-in-app, atalhos e menus de contexto. |
| `packages/client/ui-open-in-app/tests/context-menu-actions.client.spec.ts` | teste | `apps/p2/` | [434L] Testes de menus de contexto, timeout de 300ms e leitura de imagem |
| `packages/client/ui-open-in-app/tests/context-menus.client.spec.ts` | teste | `apps/p2/` | [76L] Testes de cópia de caminho absoluto e toast de salvamento |
| `packages/client/ui-open-in-app/tests/controller.client.spec.ts` | teste | `apps/p2/` | [111L] Testes do OpenInAppController, deduplicação de apps e localStorage |
| `packages/client/ui-open-in-app/tests/file-applications.client.spec.tsx` | teste | `apps/p2/` | [53L] Testes do hook useFileApplications, refresh compartilhado e abort |
| `packages/client/ui-open-in-app/tests/file-route-action.client.spec.tsx` | teste | `apps/p2/` | [79L] Testes de FileRouteAction, fallback reveal e reporte de erro |
| `packages/client/ui-open-in-app/tests/open-in-app-action.client.spec.tsx` | teste | `apps/p2/` | [173L] Testes de OpenInAppAction, atalho local, dropdown e ícones |
| `packages/client/ui-open-in-app/tests/open-path-action.client.spec.tsx` | teste | `apps/p2/` | [296L] Testes de OpenPathAction, gesto, skeleton e fallback reveal |
| `packages/client/ui-open-in-app/tests/open-path.client.spec.ts` | teste | `apps/p2/` | [184L] Testes de OpenInAppPathController, cache por extensão e descarte |
| `packages/client/ui-open-in-app/tests/open-toast.client.spec.tsx` | teste | `apps/p2/` | [107L] Testes de toast mobile-only de sucesso e erros localizados |
| `packages/client/ui-open-in-app/tests/session-open-with.client.spec.ts` | teste | `apps/p2/` | [125L] Testes de registerSessionOpenWith em menus de sessão e descarte |
| `packages/client/ui-open-in-app/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build tsdown com clientBundle para ui-open-in-app |
| `packages/client/ui-permission-presets/src/client/PermissionRow.module.css` | codigo | `apps/p2/` | [70L] Estilos CSS Module responsivos para linhas de permissão |
| `packages/client/ui-permission-presets/src/client/PermissionRow.tsx` | codigo | `packages/coding-agent/src/extensions/folha/confirm.ts` | [135L] Componente PermissionRow (L41-128) renderiza seletor de permissão padrão em configurações com Menu e confirmação de risco. |
| `packages/client/ui-permission-presets/src/client/PermissionSelect.module.css` | codigo | `apps/p2/` | [101L] Estilos CSS Module de botão seletor com container query |
| `packages/client/ui-permission-presets/src/client/PermissionSelect.tsx` | codigo | `packages/coding-agent/src/extensions/folha/confirm.ts` | [213L] Componente PermissionSelect (L79-213) exibe seletor compacto com ícones em permissionGlyphs (L30-35) e confirmação explícita para risco elevado. |
| `packages/client/ui-permission-presets/src/client/catalog.ts` | codigo | `packages/coding-agent/src/extensions/claude-compat/permissions/controller.ts` | [158L] Classe PermissionCatalogDirectory (L15-158) sincroniza catálogo remoto de presets com fencing por epoch e generationId. |
| `packages/client/ui-permission-presets/src/client/index.ts` | codigo | `packages/coding-agent/src/extensions/claude-compat/commands/settings/permissions.ts` | [202L] Plugin cliente apply (L114-202) registra item de configuração, controle de permissão no compositor e popup /permission. |
| `packages/client/ui-permission-presets/src/client/locales.ts` | codigo | `apps/p2/` | [306L] Dicionários multilíngues (L7-306) para settings.permission e permission.access, incluindo avisos do preset Auto review (L278-288). |
| `packages/client/ui-permission-presets/src/client/presentation.ts` | codigo | `packages/coding-agent/src/extensions/claude-compat/permissions/controller.ts` | [54L] Helpers displayPresetName (L32-35) e displayPermissionPreset (L44-54) resolvem títulos e descrições localizadas de presets conhecidos. |
| `packages/client/ui-permission-presets/src/client/settings-store.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [194L] Controlador PermissionPresetSettingsController (L58-194) integra SettingsDescribeMirror com mutação otimista por revisão para defaultPreset. |
| `packages/client/ui-permission-presets/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração de tipos ambiente para CSS Modules |
| `packages/client/ui-permission-presets/src/index.ts` | codigo | `apps/p2/` | [9L] Entrada host mínima com apply no-op em Cordis |
| `packages/client/ui-permission-presets/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [340L] Testes Cordis de integração, popup /permission e descarte HMR |
| `packages/client/ui-permission-presets/tests/catalog.client.spec.ts` | teste | `apps/p2/` | [309L] Testes unitários de PermissionCatalogDirectory, epoch, retries e invalidações |
| `packages/client/ui-permission-presets/tests/permission-presets-row.client.spec.tsx` | teste | `apps/p2/` | [181L] Testes de PermissionRow integrados ao espelho SettingsDescribeMirror |
| `packages/client/ui-permission-presets/tests/permission-select.client.spec.tsx` | teste | `apps/p2/` | [241L] Testes de PermissionSelect, confirmação de risco e bloqueio |
| `packages/client/ui-permission-presets/tests/settings-store.client.spec.ts` | teste | `apps/p2/` | [247L] Testes de PermissionPresetSettingsController e validação de permissionDefaultOf |
| `packages/client/ui-permission-presets/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-permission-presets |
| `packages/client/ui-plan/src/client/PlanCard.tsx` | codigo | `packages/coding-agent/src/extensions/ui-visual/plano/pronto.ts` | [83L] Componentes PlanCards (L43-60) e PlanReviewOpen (L72-83) abrem planos submetidos e disparam revisão automática na sidebar. |
| `packages/client/ui-plan/src/client/PlanModeControl.module.css` | codigo | `apps/p2/` | [82L] Estilos CSS Module do chip PlanChip com ícones no hover |
| `packages/client/ui-plan/src/client/PlanModeControl.tsx` | codigo | `packages/coding-agent/src/extensions/plan-mode/index.ts` | [70L] Componente PlanChip (L19-70) exibe estado efetivo do modo plano com pendência e permite desligar via comando. |
| `packages/client/ui-plan/src/client/PlanPreview.module.css` | codigo | `apps/p2/` | [43L] Estilos CSS Module para cartão, barra e documento de plano |
| `packages/client/ui-plan/src/client/PlanPreview.tsx` | codigo | `apps/p2/plugins/artifacts/panes.tsx` | [54L] Componentes PlanPreview (L18-40) e PlanTitle (L47-54) renderizam documento Markdown de plano e cabeçalho na sidebar. |
| `packages/client/ui-plan/src/client/failure-line.ts` | codigo | `apps/p2/` | [18L] Helper planFailureLine (L11-18) extrai a primeira linha de falha para exibição no chip. |
| `packages/client/ui-plan/src/client/index.ts` | codigo | `packages/coding-agent/src/extensions/plan-mode/index.ts` | [129L] Plugin cliente apply (L58-129) registra nós, recurso plan://, painel plan-review, cards de turno e controle /plan off. |
| `packages/client/ui-plan/src/client/locales.ts` | codigo | `apps/p2/` | [164L] Dicionários i18n do modo plano em oito idiomas |
| `packages/client/ui-plan/src/client/plan-definition.ts` | codigo | `apps/p2/plugins/artifacts/activity.tsx` | [34L] Definição planDefinition (L15-34) converte eventos exit\_plan\_mode e dispatch PTC em nós ChatNode ocultos no turno. |
| `packages/client/ui-plan/src/client/plan-resource.ts` | codigo | `apps/p2/` | [77L] Provedor planResourceProvider (L35) resolve protocolo plan:// paginando eventos de sessão para trás por throughSeq fixo. |
| `packages/client/ui-plan/src/client/plan.ts` | codigo | `packages/coding-agent/src/extensions/plan-mode/manage.ts` | [87L] Helpers submittedPlan (L33-49), planAddress (L56-62) e parsePlanAddress (L69-87) extraem plano de exit\_plan\_mode e serializam URIs dsh-resource. |
| `packages/client/ui-plan/src/client/review-preview.ts` | codigo | `apps/p2/` | [29L] Helpers reviewPreviewAddress (L18-20) e isReviewPreviewAddress (L27-29) gerenciam endereços transitórios de revisão na sidebar. |
| `packages/client/ui-plan/src/client/review-store.ts` | codigo | `apps/p2/` | [23L] Store createPlanReviewStore (L16-23) armazena em memória textos transitórios de revisão pendente por sessão. |
| `packages/client/ui-plan/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração de tipos ambiente para CSS Modules de ui-plan |
| `packages/client/ui-plan/src/index.ts` | codigo | `apps/p2/` | [11L] Entrada host mínima com apply no-op em Cordis |
| `packages/client/ui-plan/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [253L] Testes Cordis de slots, roteamento subagente e /plan off |
| `packages/client/ui-plan/tests/plan-mode-control.client.spec.tsx` | teste | `apps/p2/` | [127L] Testes de PlanChip, estados pendentes, erro e unmount |
| `packages/client/ui-plan/tests/plan-preview.client.spec.tsx` | teste | `apps/p2/` | [344L] Testes de parsing dsh-resource, PlanCards, PlanPreview e PlanTitle |
| `packages/client/ui-plan/tests/plan-resource.client.spec.ts` | teste | `apps/p2/` | [126L] Testes de planResourceProvider, paginação por cursor e abort |
| `packages/client/ui-plan/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-plan |
| `packages/client/ui-plugin-manager/src/client/BundleDetailSection.tsx` | codigo | `apps/p2/` | [56L] Componente BundleDetailSection (L37-56) renderiza Markdown remoto ou de CDN npm com mapeamento FAILURE\_KEYS (L9-16) e retry. |
| `packages/client/ui-plugin-manager/src/client/ClientSyncNotice.tsx` | codigo | `apps/p2/src/hosts/web/DevNotice.tsx` | [30L] Componente ClientSyncNotice (L13-30) exibe status de sincronização de módulos cliente, lista de falhas e retry. |
| `packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css` | codigo | `apps/p2/` | [2325L] Estilos CSS Modules da página de plugins; trecho final (L2248-2325) define media queries responsivas da grade de versões e regras @position-try do popover de registry. |
| `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx` | codigo | `apps/p2/` | [1967L] Implementa PluginManagerPage (L1593-1967), InstallDialog (L1065-1564), PackageDetail (L746-873), RowDetail (L693-737) e RowsSection (L291-371) com busca TextSearchIndex e aprovação de scripts. |
| `packages/client/ui-plugin-manager/src/client/PluginRefreshToast.tsx` | codigo | `apps/p2/src/web/OwnerNotices.tsx` | [32L] Renderiza PluginRefreshToast (L21-32) no slot shell.overlay para exibir Toast de falha de refresh mesmo após navegação para fora do painel de plugins. |
| `packages/client/ui-plugin-manager/src/client/PluginsPanelIcon.tsx` | codigo | `apps/p2/` | [15L] Renderiza PluginsPanelIcon (L13-15) retornando IconPluginPinwheelOutlineRegular no tamanho pedido pela entrada da sidebar. |
| `packages/client/ui-plugin-manager/src/client/PluginsSettingsLink.tsx` | codigo | `apps/p2/src/web/SettingsNav.tsx` | [28L] Implementa PluginsSettingsLink (L21-28) que fecha a janela de Settings e abre a lista principal de Plugins ao montar. |
| `packages/client/ui-plugin-manager/src/client/config-ledger.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [98L] Exporta rowConfigKey (L48-50) e configLedgerSource (L59-98) projetando slots plugins.item, plugins.bundle.config, plugins.row.config e settings.section junto com revisão de locale. |
| `packages/client/ui-plugin-manager/src/client/detail-store.ts` | codigo | `apps/p2/` | [124L] Define BundleDetailController (L39-124) e bundleDetailKey (L27-29) gerenciando leitura assíncrona de documentos de bundles no Host/npmmirror com guarda de sequência e URLs de imagens. |
| `packages/client/ui-plugin-manager/src/client/header-scroll.ts` | codigo | `apps/p2/` | [163L] Exporta createPluginHeaderRef (L33-39) e attach (L41-163) clonando o cabeçalho para medir layouts resting/compact via ResizeObserver/MutationObserver e interpolar translate/clipPath no scroll. |
| `packages/client/ui-plugin-manager/src/client/index.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [192L] Entrypoint Cordis client (apply L97-192) que registra pluginChanges, pluginNavigation e slots shell.overlay, main, settings.section e sidebar.panellist sob remoteAccess.whenAccess. |
| `packages/client/ui-plugin-manager/src/client/locales.ts` | codigo | `apps/p2/` | [2417L] Exporta INSTALL\_GIT\_EXAMPLE/INSTALL\_PATH\_EXAMPLE (L4-7) e dicionários tipados da UI de plugins em 8 idiomas (zh L9-308, en L313-612, ja, es, fr, de, ru, pt L2119-2417). |
| `packages/client/ui-plugin-manager/src/client/manager-store.ts` | codigo | `packages/coding-agent/src/core/package-manager.ts` | [1581L] Define PluginManagerController (L674-1576) orquestrando leitura de bundles/plugins, toggles, máquina de estados de instalação/reconciliação/mirror, versões, updates e telemetria. |
| `packages/client/ui-plugin-manager/src/client/navigation-store.ts` | codigo | `apps/p2/src/web/navigation.ts` | [34L] Exporta createNavigationStore (L26-34) mantendo o estado reativo de visualização (view: list/more/package/item/row) e aba ativa (tab) do painel de plugins. |
| `packages/client/ui-plugin-manager/src/client/presentation.ts` | codigo | `apps/p2/` | [189L] Exporta registryText (L29-36), managementText (L83-102), shortName (L109-112), packageText (L120-128), rowText (L136-143), restartText (L161-164) e noticeText (L172-189) para formatação localizada. |
| `packages/client/ui-plugin-manager/src/client/sanitize-install-input.ts` | codigo | `apps/p2/` | [13L] Exporta sanitizeInstallInput (L8-13) preservando specs npm sem credenciais e mascarando entradas git, url ou path em \[git\]/\[url\]/\[path-or-other\] para analytics. |
| `packages/client/ui-plugin-manager/src/client/slot-contract.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [195L] Estende SlotMap em dsh-client-ui-slots (L132-187) e define tipos PluginConfigViewProps, PluginDetailProps, PluginTabProps e ConfigPageForm (L26-195). |
| `packages/client/ui-plugin-manager/src/client/tab-ledger.ts` | codigo | `apps/p2/src/web/SettingsNav.tsx` | [42L] Exporta tabLedgerSource (L18-42) observando entradas registradas no slot plugins.tab e mudanças de revisão do locale. |
| `packages/client/ui-plugin-manager/src/client/versions.tsx` | codigo | `apps/p2/` | [471L] Implementa VersionSection (L235-309) e UpdateDialog (L390-471) exibindo checagem de versões npm, bloqueios engines.dsh, etapas de update e rollback/logs. |
| `packages/client/ui-plugin-manager/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração TypeScript ambiente para importação de módulos \*.module.css e \*.css (L1-6). |
| `packages/client/ui-plugin-manager/src/index.ts` | codigo | `apps/p2/` | [86L] Exporta PluginRegistryProbe (TypertRemoteService, L25-86) que realiza race HTTPS entre npmjs.org e npmmirror.com com timeout, cancelamento e cache TTL. |
| `packages/client/ui-plugin-manager/tests/browser-plugin.client.spec.tsx` | teste | `apps/p2/` | [370L] Testes Vitest/jsdom de ativação, slots, navegação e controle de acesso. |
| `packages/client/ui-plugin-manager/tests/components.client.spec.tsx` | teste | `apps/p2/` | [3239L] Testes jsdom de PluginManagerPage, abas, instalacao, toasts e builds. |
| `packages/client/ui-plugin-manager/tests/config-ledger.client.spec.ts` | teste | `apps/p2/` | [133L] Testes unitarios de configLedgerSource e tabLedgerSource sob churn. |
| `packages/client/ui-plugin-manager/tests/detail-store.client.spec.ts` | teste | `apps/p2/` | [144L] Testes de BundleDetailController: cache, retentativas, probe e imagens. |
| `packages/client/ui-plugin-manager/tests/header-scroll.client.spec.ts` | teste | `apps/p2/` | [390L] Testes de createPluginHeaderRef: geometria, scrollbar, clip-path e resize. |
| `packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts` | teste | `apps/p2/` | [2428L] Testes de PluginManagerController, packageView, registries, mirrors e updates. |
| `packages/client/ui-plugin-manager/tests/registry-probe.host.spec.ts` | teste | `apps/p2/` | [136L] Testes host de PluginRegistryProbe: /-/ping, cache TTL e timeout. |
| `packages/client/ui-plugin-manager/tests/sanitize-install-input.client.spec.ts` | teste | `apps/p2/` | [17L] Testes unitarios de sanitizeInstallInput redigindo credenciais e caminhos locais. |
| `packages/client/ui-plugin-manager/tests/settings-link.client.spec.tsx` | teste | `apps/p2/` | [21L] Testes unitarios de navegacao de PluginsSettingsLink para configuracoes. |
| `packages/client/ui-plugin-manager/tests/touch-styles.client.spec.ts` | teste | `apps/p2/` | [109L] Testes estaticos CSS de hover, focus-visible e pointer coarse. |
| `packages/client/ui-plugin-manager/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Exporta configuracao tsdown clientBundle com hostPhase habilitado (clientBundle, L1-3). |
| `packages/client/ui-plugin-market/src/client/DiscoverSection.module.css` | codigo | `apps/p2/` | [466L] Define estilos CSS Module da aba Discover em .section (L4), .toolbar (L10), .cards (L103-162), .detail (L242-394) e .dialog (L402-466). |
| `packages/client/ui-plugin-market/src/client/DiscoverSection.tsx` | codigo | `apps/p2/` | [668L] Implementa o navegador do marketplace em DiscoverSection (L620-668), Browser (L452-617), EntryCard (L141-172), EntryDetail (L222-314), SourcesDialog (L316-380) e ConfirmDialog (L382-421). |
| `packages/client/ui-plugin-market/src/client/PluginDetailSection.tsx` | codigo | `apps/p2/` | [47L] Renderiza detalhe markdown de versao de plugin mapeando erros em FAILURE\_KEYS (L7-14) e PluginDetailSection (L25-47). |
| `packages/client/ui-plugin-market/src/client/index.ts` | codigo | `apps/p2/` | [58L] Registra o plugin cliente em apply (L39-58) usando inject (L33) para i18n e injecao de DiscoverSection no slot plugins.tab. |
| `packages/client/ui-plugin-market/src/client/locales.ts` | codigo | `apps/p2/` | [796L] Trecho final do dicionário português (pt) de strings do Discover e detalhes de plug-in (L741-796). |
| `packages/client/ui-plugin-market/src/client/market-store.ts` | codigo | `apps/p2/` | [449L] DiscoverController (L171-449) gerencia fontes HTTP/Git, paginação com checagem fetchedAt, probe npmmirror e cache SnapshotStore de detalhes. |
| `packages/client/ui-plugin-market/src/client/presentation.ts` | codigo | `apps/p2/` | [181L] Helpers puros withText, declaredQuery, displayDeclarations, presentedVersion, sourceFacts, indexLabel e indexMenuItems (L25-181) para Discover. |
| `packages/client/ui-plugin-market/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para CSS Modules e imports CSS (L1-6). |
| `packages/client/ui-plugin-market/src/index.ts` | codigo | `apps/p2/` | [4L] Corpo vazio apply() no Host; o plug-in roda inteiramente no entry browser ./client (L1-4). |
| `packages/client/ui-plugin-market/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [46L] Teste jsdom de ciclo de vida do slot plugins.tab e eventos do Host. |
| `packages/client/ui-plugin-market/tests/discover.client.spec.tsx` | teste | `apps/p2/` | [561L] Testes RTL da aba Discover cobrindo busca, filtros, paginação e diálogos. |
| `packages/client/ui-plugin-market/tests/market-store.client.spec.ts` | teste | `apps/p2/` | [576L] Testes unitários do DiscoverController sobre paginação, fetchedAt, probe e descarte. |
| `packages/client/ui-plugin-market/tests/node-plugin.client.spec.ts` | teste | `apps/p2/` | [6L] Teste smoke do entry apply vazio no Host. |
| `packages/client/ui-plugin-market/tests/plugin-detail.client.spec.tsx` | teste | `apps/p2/` | [75L] Testes RTL do PluginDetailSection para README em Markdown e erros. |
| `packages/client/ui-plugin-market/tests/presentation.client.spec.ts` | teste | `apps/p2/` | [142L] Testes unitários das funções puras de apresentação e rótulos GitHub. |
| `packages/client/ui-plugin-market/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para empacotamento do módulo cliente. |
| `packages/client/ui-plugin-recommendations/src/client/Card.module.css` | codigo | `apps/p2/` | [13L] Estilos CSS Modules de layout, foco e skeleton do card de recomendação (L1-13). |
| `packages/client/ui-plugin-recommendations/src/client/Card.tsx` | codigo | `apps/p2/` | [160L] PluginCardBody (L70-160) exibe ActionCard enable\_official\_plugin com lookup describe em cache, links de detalhe e botões enable/dismiss. |
| `packages/client/ui-plugin-recommendations/src/client/index.ts` | codigo | `apps/p2/` | [2L] Entry browser reexportando apply e inject de ./mount.ts (L1-2). |
| `packages/client/ui-plugin-recommendations/src/client/locales.ts` | codigo | `apps/p2/` | [226L] Oito dicionários tipados (zh, en, ja, es, fr, de, ru, pt; L2-226) para cópia de cards de recomendação. |
| `packages/client/ui-plugin-recommendations/src/client/mount.ts` | codigo | `apps/p2/` | [43L] apply() (L23-43) registra cópia localizable e corpo ActionCard enable\_official\_plugin condicionado a pluginNavigation. |
| `packages/client/ui-plugin-recommendations/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração ambiente TypeScript para módulos CSS (L1-4). |
| `packages/client/ui-plugin-recommendations/src/index.ts` | codigo | `apps/p2/` | [4L] Entry Host vazio apply() sem estado de servidor (L1-4). |
| `packages/client/ui-plugin-recommendations/tests/browser-plugin.client.spec.tsx` | teste | `apps/p2/` | [81L] Teste jsdom de registro condicional de card e compartilhamento de catálogo. |
| `packages/client/ui-plugin-recommendations/tests/card.client.spec.tsx` | teste | `apps/p2/` | [243L] Testes RTL do PluginCardBody para fases, erros, fallback e dicionários. |
| `packages/client/ui-plugin-recommendations/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle para empacotamento do módulo cliente. |
| `packages/client/ui-primitives/src/AnimatedRows.module.css` | codigo | `apps/p2/` | [7L] Camada absoluta com contain: strict para clones de saída do AnimatedRows (L1-7). |
| `packages/client/ui-primitives/src/AnimatedRows.tsx` | codigo | `apps/p2/` | [195L] AnimatedRows (L59-195) anima movimento, entrada e clones inertes de saída via WAAPI FLIP após interação. |
| `packages/client/ui-primitives/src/BrandWordmark.tsx` | codigo | `apps/p2/src/web/NycodeLogo.tsx` | [59L] BrandWordmark (L16-59) renderiza logotipo SVG da marca com opção includeMark da baleia. |
| `packages/client/ui-primitives/src/Button.module.css` | codigo | `apps/p2/src/` | [84L] Estilos CSS Modules e variantes visuais do átomo Button (L1-84); p2 usa Elanor. |
| `packages/client/ui-primitives/src/Button.tsx` | codigo | `apps/p2/src/` | [36L] Button (L27-36) encaminha ref e renderiza variantes primary/ghost/outline/toolbar; p2 usa Elanor Button. |
| `packages/client/ui-primitives/src/Checkbox.module.css` | codigo | `apps/p2/src/` | [69L] Estilos CSS Modules e suporte forced-colors de Checkbox (L1-69); p2 usa Elanor. |
| `packages/client/ui-primitives/src/Checkbox.tsx` | codigo | `apps/p2/src/` | [38L] Checkbox (L18-38) envolve input checkbox controlado com rótulo e modalAutofocus; p2 usa Elanor. |
| `packages/client/ui-primitives/src/CodeCard.module.css` | codigo | `apps/p2/src/web/Code.tsx` | [85L] Estilos CSS Modules compartilhados de card e cabeçalho para blocos de código e diff (L1-85). |
| `packages/client/ui-primitives/src/CodeFileIcon.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [28L] CodeFileIcon (L12-28) injeta SVG colorido via dangerouslySetInnerHTML com IDs únicos por instância. |
| `packages/client/ui-primitives/src/CodeToolbar.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [62L] CodeToolbar (L38-62) renderiza título da linguagem e botões de quebra de linha e cópia com tooltips. |
| `packages/client/ui-primitives/src/CommandText.module.css` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [12L] Estilo de rolagem horizontal e anel de foco para CommandText (L1-12). |
| `packages/client/ui-primitives/src/CommandText.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [46L] CommandText (L21-46) mede overflow com ResizeObserver para ativar tabIndex e role apenas quando rola. |
| `packages/client/ui-primitives/src/ConfigField.module.css` | codigo | `apps/p2/` | [12L] Estilos CSS Modules de campo de formulário de configuração e erro (L1-12). |
| `packages/client/ui-primitives/src/ConfigField.tsx` | codigo | `apps/p2/` | [53L] ConfigField (L33-53) renderiza select, input password ou textarea controlado com reset e validação. |
| `packages/client/ui-primitives/src/ConnectionIndicator.module.css` | codigo | `apps/p2/src/runtime/connection-state.ts` | [120L] Estilos de estado warning/success e keyframes de pontos animados do ConnectionIndicator (L1-120). |
| `packages/client/ui-primitives/src/ConnectionIndicator.tsx` | codigo | `apps/p2/src/runtime/connection-state.ts` | [103L] ConnectionIndicator (L29-103) renderiza controle de reconexão/status com fade de saída EXIT\_MS=150. |
| `packages/client/ui-primitives/src/DetailDocument.module.css` | codigo | `apps/p2/src/web/Viewer.tsx` | [67L] Estilos de documento rolável 60vh e skeleton animado do DetailDocument (L1-67). |
| `packages/client/ui-primitives/src/DetailDocument.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [120L] DetailDocument (L81-120) e detailDocumentState (L27-30) exibem Markdown longo com skeleton e retry. |
| `packages/client/ui-primitives/src/DiffBlock.module.css` | codigo | `apps/p2/src/web/Code.tsx` | [82L] Estilos grid, marcadores +/- e modo wrap de DiffBlock (L1-82). |
| `packages/client/ui-primitives/src/DiffBlock.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [221L] DiffBlock (L168-221) calcula patches via structuredPatch (limite 256 edições), soma +/- em diffTotals e dobra linhas via FoldToggle. |
| `packages/client/ui-primitives/src/DisclosureRow.module.css` | codigo | `apps/p2/src/web/activity/ActivityRow.tsx` | [115L] Estilos de cabeçalho 24px e troca ícone/chevron no hover de DisclosureRow (L1-115). |
| `packages/client/ui-primitives/src/DisclosureRow.tsx` | codigo | `apps/p2/src/web/activity/ActivityRow.tsx` | [124L] DisclosureRow (L43-124) renderiza linha expansível memoizada com TextShimmer e headerAccessory. |
| `packages/client/ui-primitives/src/DraggableImage.tsx` | codigo | `apps/p2/` | [26L] DraggableImage (L21-26) envolve &lt;img&gt; com hooks useImageDrag para arrastar o arquivo original. |
| `packages/client/ui-primitives/src/FileTypeIcon.module.css` | codigo | `apps/p2/src/web/icons.tsx` | [50L] Mapeamento de cores CSS por categoria de arquivo para FileTypeIcon (L1-50). |
| `packages/client/ui-primitives/src/FileTypeIcon.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [285L] classifyFileType (L139-149) e FileTypeIcon (L278-285) selecionam SVGs por extensão, nome ou linguagem. |
| `packages/client/ui-primitives/src/FishLogo.tsx` | codigo | `apps/p2/src/web/NycodeLogo.tsx` | [28L] FishLogo (L15-28) e FISH\_LOGO\_PATH (L7) desenham o SVG da silhueta do peixe com proporção fixa. |
| `packages/client/ui-primitives/src/FoldToggle.tsx` | codigo | `apps/p2/` | [33L] FoldToggle (L19-33) renderiza botão acessível de expandir/recolher linhas ocultas. |
| `packages/client/ui-primitives/src/HoverCard.module.css` | codigo | `apps/p2/` | [150L] Regras CSS Anchor Positioning (@position-try) e fade para HoverCard (L1-150). |
| `packages/client/ui-primitives/src/HoverCard.tsx` | codigo | `apps/p2/` | [360L] HoverCard (L57-360) coordena dwell, ponte de ponteiro, cópia por clique e posicionamento compact/preview/inline. |
| `packages/client/ui-primitives/src/HoverCardGroup.tsx` | codigo | `apps/p2/` | [77L] HoverCardGroup (L22-77) compartilha estado aquecido e substituição imediata entre cards vizinhos. |
| `packages/client/ui-primitives/src/ImageLightbox.module.css` | codigo | `apps/p2/src/web/Viewer.tsx` | [54L] Estilos de backdrop, máscara blur e botão fechar de ImageLightbox (L1-54). |
| `packages/client/ui-primitives/src/ImageLightbox.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [73L] ImageLightbox (L30-73) abre preview modal em portal body com foco preso em Escape/Tab. |
| `packages/client/ui-primitives/src/ImagePreview.module.css` | codigo | `apps/p2/src/web/Viewer.tsx` | [24L] Estilos de quadro 180px e estado de carregamento de ImagePreview (L1-24). |
| `packages/client/ui-primitives/src/ImagePreview.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [36L] ImagePreview (L11-36) renderiza &lt;img&gt; lazy com referrerPolicy='no-referrer' e status loading/failed. |
| `packages/client/ui-primitives/src/InlineEditor.module.css` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [23L] Estilos do textarea multi-linha auto-ajustável InlineEditor até 6 linhas (L1-23). |
| `packages/client/ui-primitives/src/InlineEditor.tsx` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [69L] InlineEditor (L20-69) redimensiona altura via ResizeObserver e trata Enter/Escape com guarda IME. |
| `packages/client/ui-primitives/src/Input.module.css` | codigo | `apps/p2/src/` | [44L] Estilos CSS Modules do wrapper de input de linha única (L1-44); p2 usa Elanor. |
| `packages/client/ui-primitives/src/Input.tsx` | codigo | `apps/p2/src/` | [24L] Input (L14-24) encaminha ref para &lt;input&gt; com ícone inicial opcional; p2 usa Elanor/nativo. |
| `packages/client/ui-primitives/src/JsonTree.module.css` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [371L] Estilos de sintaxe, highlight de hover/foco e float shape-outside de JsonTree (L1-371). |
| `packages/client/ui-primitives/src/JsonTree.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [850L] JsonTree (L687-850), JsonTreeNode e JsonString implementam árvore JSON role='tree' com menu de cópia. |
| `packages/client/ui-primitives/src/LinkIcon.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [118L] classifyLinkPath (L33-52) e LinkIconRegular/Medium (L107-118) escolhem glifos SVG para links de artefatos. |
| `packages/client/ui-primitives/src/Marquee.module.css` | codigo | `apps/p2/` | [47L] Máscara de gradiente e animação CSS de deslocamento para Marquee (L1-47). |
| `packages/client/ui-primitives/src/Marquee.tsx` | codigo | `apps/p2/` | [109L] useHoverMarquee (L69-93) e MarqueeText (L103-109) animam texto truncado apenas quando overflow &gt; 8px. |
| `packages/client/ui-primitives/src/Menu.module.css` | codigo | `apps/p2/src/web/menu-components.ts` | [473L] Estilos CSS Anchor Positioning e layouts lado/página de Menu e submenus (L1-473); p2 usa Elanor Menu. |
| `packages/client/ui-primitives/src/Menu.tsx` | codigo | `apps/p2/src/web/menu-components.ts` | [656L] Portal de menu contextual/ancorado (Menu 172-656) com busca, submenus, atalhos e navegação por teclado. |
| `packages/client/ui-primitives/src/MenuGroup.module.css` | codigo | `apps/p2/src/web/command-menu/command-menu.css` | [37L] Estilos CSS de grupo colado e cabeçalho pegajoso (.group 1-3, .heading 19-29, \[data-stuck\] 31-33). |
| `packages/client/ui-primitives/src/MenuGroup.tsx` | codigo | `apps/p2/src/web/command-menu/parts.tsx` | [103L] Agrupador MenuGroup (11-20) e observador sticky observeStickyMenuGroups (31-103) com IntersectionObserver e ResizeObserver. |
| `packages/client/ui-primitives/src/MenuRow.tsx` | codigo | `apps/p2/src/web/command-menu/parts.tsx` | [89L] Linha MenuRow (35-57) com ShortcutKeys, menuIconColumns (69-80) e tooltip de disabledReason. |
| `packages/client/ui-primitives/src/MenuSurface.module.css` | codigo | `apps/p2/` | [65L] Estilos CSS de superfície e backing opaco macOS (.surface 1-29, .backing 31-49, transições 53-65). |
| `packages/client/ui-primitives/src/MenuSurface.tsx` | codigo | `apps/p2/` | [54L] Contêiner MenuSurface (25-54) com porta para backing macOS via CSS anchor e MENU\_TRANSITION\_MS (8). |
| `packages/client/ui-primitives/src/Modal.module.css` | codigo | `apps/p2/src/web/style.css` | [151L] Estilos CSS de modal (.root 6-15, .mask 18-30, .dialog 33-48, .header/.footer 70-151). |
| `packages/client/ui-primitives/src/Modal.tsx` | codigo | `apps/p2/src/runtime/web.tsx` | [96L] Componente Modal (50-96) com portal no body, useModalLayer, modo headless e tom warning. |
| `packages/client/ui-primitives/src/PathLabel.module.css` | codigo | `apps/p2/src/web/style.css` | [28L] Estilos CSS de caminho truncado com máscara lateral (.path 3-11, \[data-path-clipped\] 13-15). |
| `packages/client/ui-primitives/src/PathLabel.tsx` | codigo | `apps/p2/src/web/path-label.ts` | [41L] Exibição de caminho PathLabel (14-41) que separa diretório/nome via pathPartsOf e detecta corte por ResizeObserver. |
| `packages/client/ui-primitives/src/PermissionIcon.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [117L] Oito ícones SVG de escudo de permissão (PermissionIconReadOnlyRegular 53-64 até AutoReviewMedium 107-117). |
| `packages/client/ui-primitives/src/Pill.module.css` | codigo | `apps/p2/` | [40L] Estilos CSS de pílula estática e interativa (.pill, .interactive, .active 1-40). |
| `packages/client/ui-primitives/src/Pill.tsx` | codigo | `apps/p2/` | [36L] Componente Pill (16-36) que renderiza button quando há onClick ou span estático caso contrário. |
| `packages/client/ui-primitives/src/QuotePreview.module.css` | codigo | `apps/p2/src/web/style.css` | [138L] Estilos CSS de citação inline (.quote, .popoverText, .summary, .remove 1-138). |
| `packages/client/ui-primitives/src/QuotePreview.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [133L] Prévia de citação QuotePreview (56-133) com HoverCard ativado por resumo ou overflow via ResizeObserver. |
| `packages/client/ui-primitives/src/ReadBlock.module.css` | codigo | `apps/p2/src/web/style.css` | [45L] Estilos CSS de bloco de leitura (.line, .gutter, .content, .expand 1-45). |
| `packages/client/ui-primitives/src/ReadBlock.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [151L] Bloco ReadBlock (69-151) com DEFAULT\_READ\_MAX\_LINES (21), realce lazy por viewport, fold e cópia. |
| `packages/client/ui-primitives/src/ReferenceIcon.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [49L] Seleciona ícone de referência (file, folder, web, mcp) em ReferenceIconRegular/Medium (38-49). |
| `packages/client/ui-primitives/src/RiskConfirmation.module.css` | codigo | `apps/p2/` | [52L] Estilos CSS de confirmação de risco (.confirmation, .acknowledgement, .confirmAction 1-52). |
| `packages/client/ui-primitives/src/RiskConfirmation.tsx` | codigo | `apps/p2/plugins/ports/PortsPanel.tsx` | [79L] Diálogo RiskConfirmation (29-79) sobre Modal tone="warning" condicionando o botão confirm ao Checkbox. |
| `packages/client/ui-primitives/src/RowDragPreview.module.css` | codigo | `apps/p2/src/web/style.css` | [12L] Estilos CSS fixos do fantasma de arrasto (.preview 1-12). |
| `packages/client/ui-primitives/src/SearchBlock.module.css` | codigo | `apps/p2/` | [114L] Estilos CSS do bloco de busca (.block, .header, .fileHeader, .expand 1-114). |
| `packages/client/ui-primitives/src/SearchBlock.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [281L] Bloco colapsável SearchBlock (177-281) com modos matches/paths, headTailCap com tailHeader e grupos por arquivo. |
| `packages/client/ui-primitives/src/SearchField.module.css` | codigo | `apps/p2/src/web/style.css` | [74L] Estilos CSS de campo de busca (.field, .leading, .clear, .input 1-74). |
| `packages/client/ui-primitives/src/SearchField.tsx` | codigo | `apps/p2/src/web/command-menu/Header.tsx` | [37L] Campo controlado SearchField (12-37) com ícone de lupa e botão opcional de limpeza. |
| `packages/client/ui-primitives/src/SegmentedControl.module.css` | codigo | `apps/p2/src/web/style.css` | [81L] Estilos CSS de controle segmentado com indicador calculado (.control, .indicator, .tab 1-81). |
| `packages/client/ui-primitives/src/SegmentedControl.tsx` | codigo | `apps/p2/plugins/workspace/file.tsx` | [140L] Controle WAI-ARIA tablist SegmentedControl (71-140) com walk (40-55), roving tabIndex e indicador CSS. |
| `packages/client/ui-primitives/src/SegmentedTabs.module.css` | codigo | `apps/p2/src/web/style.css` | [71L] Estilos CSS de abas segmentadas e tamanho pequeno (.tabs, .indicator, \[data-size='sm'\] 1-71). |
| `packages/client/ui-primitives/src/SegmentedTabs.tsx` | codigo | `apps/p2/plugins/workspace/file.tsx` | [84L] Abas segmentadas SegmentedTabs (25-84) compondo Pill com navegação por setas, Home e End. |
| `packages/client/ui-primitives/src/ShortcutKeys.module.css` | codigo | `apps/p2/` | [33L] Estilos CSS de teclas de atalho (.keys, .key, .tooltip, .joined 1-33). |
| `packages/client/ui-primitives/src/ShortcutKeys.tsx` | codigo | `apps/p2/src/web/menu-components.ts` | [12L] Renderiza sequência de tokens de atalho em &lt;kbd&gt; via ShortcutKeys (10-12). |
| `packages/client/ui-primitives/src/SiteGlyph.tsx` | codigo | `apps/p2/` | [149L] Mapeia domínios em SITE\_HOSTS (55-96) para ícones monocromáticos simple-icons em siteGlyph (139-149). |
| `packages/client/ui-primitives/src/StateDot.module.css` | codigo | `apps/p2/src/web/style.css` | [100L] Estilos CSS e keyframes de ponto/spinner (.dot, .spinner, .step 1-100). |
| `packages/client/ui-primitives/src/StateDot.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/marks.tsx` | [77L] Indicador de estado StateDot (44-77) com sincronização de animação via startTime = 0 em syncSpinner (19-34). |
| `packages/client/ui-primitives/src/SubmenuPanel.tsx` | codigo | `apps/p2/` | [51L] Painel SubmenuPanel (20-51) portado em MenuSurface com ancoragem lateral CSS ou modo página única. |
| `packages/client/ui-primitives/src/Switch.module.css` | codigo | `apps/p2/src/web/style.css` | [49L] Estilos CSS de switch booleano (.switch\[aria-checked='true'\], .thumb 1-49). |
| `packages/client/ui-primitives/src/Switch.tsx` | codigo | `apps/p2/src/web/Switch.tsx` | [48L] Botão Switch (20-48) com role="switch", label obrigatório e ícone de estado opcional. |
| `packages/client/ui-primitives/src/Tag.module.css` | codigo | `apps/p2/src/web/style.css` | [57L] Estilos CSS de tag com oito tons (.tag, \[data-tone\] 1-57). |
| `packages/client/ui-primitives/src/Tag.tsx` | codigo | `apps/p2/` | [42L] Rótulo estático somente leitura Tag (34-42) com TagTone (9-25) para oito estados visuais. |
| `packages/client/ui-primitives/src/TerminalBlock.module.css` | codigo | `apps/p2/` | [207L] Estilos CSS de bloco terminal (.block, .promptLine, .runState, .output, .line 1-207). |
| `packages/client/ui-primitives/src/TerminalBlock.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [294L] Bloco TerminalBlock (173-294) com statusText (118-127), runState (145-154), parseAnsiLines, headTailCap e cópia. |
| `packages/client/ui-primitives/src/TextShimmer.module.css` | codigo | `apps/p2/src/web/style.css` | [88L] Estilos CSS e keyframes opostos de brilho (.root, .decoration, .sweep, .highlight 1-88). |
| `packages/client/ui-primitives/src/TextShimmer.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [58L] Texto animado TextShimmer (37-58) preservando texto selecionável sob camada decorativa inert. |
| `packages/client/ui-primitives/src/Toast.module.css` | codigo | `apps/p2/src/web/style.css` | [102L] Estilos CSS de toast com temporizador CSS (.toast, .icon, .action 1-102). |
| `packages/client/ui-primitives/src/Toast.tsx` | codigo | `apps/p2/src/web/ErrorToast.tsx` | [101L] Notificação Toast (46-101) com portal, âncora opcional, HOLD\_MS (8) e FADE\_MS (10) em animações CSS. |
| `packages/client/ui-primitives/src/Tooltip.module.css` | codigo | `apps/p2/` | [68L] Estilos CSS de balão tooltip (.bubble, \[data-portal\], \[data-pinned\] 1-68). |
| `packages/client/ui-primitives/src/Tooltip.tsx` | codigo | `apps/p2/` | [273L] Tooltip portado (73-273) com TooltipSuppression (20), posicionamento por ResizeObserver, onlyWhenClipped e fixação por clique. |
| `packages/client/ui-primitives/src/UserMessageBubble.module.css` | codigo | `apps/p2/src/web/style.css` | [11L] Estilos CSS do balão de mensagem do usuário (.bubble 1-11). |
| `packages/client/ui-primitives/src/UserMessageBubble.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [16L] Contêiner simples UserMessageBubble (14-16) envolvendo texto do usuário no módulo CSS. |
| `packages/client/ui-primitives/src/WebBlock.module.css` | codigo | `apps/p2/` | [153L] Estilos CSS de cards web (.block, .answer, .sources, .fetch 1-153). |
| `packages/client/ui-primitives/src/WebBlock.tsx` | codigo | `apps/p2/` | [196L] Cards WebSearchBlock (150-170) e WebFetchBlock (177-187) com SafeLink (110-119) restringindo href http(s) via safeHref (74-81). |
| `packages/client/ui-primitives/src/ZoomControls.module.css` | codigo | `apps/p2/` | [54L] Estilos CSS de painel flutuante de zoom (.panel, .visible, .zoomButton, .zoomMenu 1-54). |
| `packages/client/ui-primitives/src/ZoomControls.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [92L] Controles ZoomControls (29-92) com menu steppedZoom (11-14), zoom +/- e ajuste à tela. |
| `packages/client/ui-primitives/src/ansi.ts` | codigo | `apps/p2/plugins/terminals/plain.ts` | [447L] Interpretador ANSI parseAnsiLines (433-447) com foldSgr (171-201), replayLine (242-355), tabstop, largura CJK e sanitização. |
| `packages/client/ui-primitives/src/clipboard.ts` | codigo | `apps/p2/src/web/Code.tsx` | [61L] Utilitário writeClipboard (29-61) com fallback execCommand e restauração de foco prévio. |
| `packages/client/ui-primitives/src/code-file-icon-artwork.ts` | codigo | `apps/p2/` | [60L] Mapa CODE\_FILE\_ARTWORK (12-60) com SVG paths inline e tokens de cor para 48 tipos de arquivo de código. |
| `packages/client/ui-primitives/src/code-file-types.ts` | codigo | `apps/p2/` | [340L] Classificador classifyCodeFileType (322-340) cobrindo FILE\_NAME\_TYPES (66-95), EXTENSION\_TYPES (114-222) e LINK\_CODE\_EXTENSIONS (224-291). |
| `packages/client/ui-primitives/src/code-highlighting.ts` | codigo | `apps/p2/src/web/Code.tsx` | [25L] Hook useCodeHighlighter (20-23) em store externo e re-export de linguagem para realce de código. |
| `packages/client/ui-primitives/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientais para importações \*.module.css e \*.css (1-6). |
| `packages/client/ui-primitives/src/darwin-desktop.ts` | codigo | `apps/p2/` | [11L] Detecta macOS Electron verificando dataset.platform === 'darwin' em isDarwinDesktop (9-11). |
| `packages/client/ui-primitives/src/document-zoom.ts` | codigo | `apps/p2/` | [12L] Constantes DOCUMENT\_ZOOM (3) e interface i18n DocumentZoomLabels (6-12). |
| `packages/client/ui-primitives/src/file-drag-actions.ts` | codigo | `apps/p2/` | [29L] Contratos FileDragSource, PreparedFileDrag e FileDragActions (5-29) para arrasto nativo/HTML5. |
| `packages/client/ui-primitives/src/file-size.ts` | codigo | `apps/p2/src/web/Viewer.tsx` | [16L] Formata tamanho em bytes binários (B, KB, MB, GB) via fileSizeText (8-16). |
| `packages/client/ui-primitives/src/focus.ts` | codigo | `apps/p2/src/web/composer-focus.ts` | [44L] Detecta mobile (isMobileDevice 12-18) e foca elemento suprimindo focus-visible via focusWithoutRing (27-44). |
| `packages/client/ui-primitives/src/guide-artwork.tsx` | codigo | `apps/p2/` | [32L] Dois SVGs ilustrativos temáticos para guias iniciais: GuideArtworkBrowser (9-18) e GuideArtworkFiles (25-32). |
| `packages/client/ui-primitives/src/head-tail-cap.ts` | codigo | `apps/p2/` | [27L] Recorta listas no meio preservando início e fim em headTailCap (23-27) com HeadTailCap (2-11). |
| `packages/client/ui-primitives/src/icons/artwork.ts` | codigo | `apps/p2/src/web/icons.tsx` | [161L] Registro de 100+ ícones SVG em ICON\_ARTWORK (22-134) e lista ICON\_SYMBOLS (158-161) para sprite. |
| `packages/client/ui-primitives/src/icons/index.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [664L] Componentes React de ícones renderizados por &lt;use href&gt; (28-664) e helper productIcon (17-25). |
| `packages/client/ui-primitives/src/icons/props.ts` | codigo | `apps/p2/src/web/icons.tsx` | [8L] Tipo base IconProps (2-8) estendendo SVGAttributes sem aria-hidden/children. |
| `packages/client/ui-primitives/src/icons/shared-artwork.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [71L] Cinco componentes SVG compartilhados inline (ChatLinesOutlineArtwork até FolderCloseArtwork 14-71). |
| `packages/client/ui-primitives/src/image-drag.ts` | codigo | `apps/p2/` | [84L] Hook useImageDrag (19-84) para iniciar arrasto de arquivo de imagem com ícone canvas semitransparente. |
| `packages/client/ui-primitives/src/index.ts` | codigo | `apps/p2/` | [143L] Barrel público de exportações dos componentes, ícones e utilitários do pacote ui-primitives (5-143). |
| `packages/client/ui-primitives/src/input-modality.ts` | codigo | `apps/p2/src/web/composer-focus.ts` | [67L] Rastreador global INPUT\_MODALITY (9) via listeners window expondo pointerModality (28-30) e touchModality (36-38). |
| `packages/client/ui-primitives/src/keyboard-composition.ts` | codigo | `apps/p2/plugins/chat/draft-editor.tsx` | [36L] Monitor de composição IME observeComposition (8-36) com janela pós-compositionend de 80ms para Safari/WebKit. |
| `packages/client/ui-primitives/src/markdown/CodeBlock.module.css` | codigo | `apps/p2/src/web/elanor-markdown.css` | [209L] Estilos CSS de blocos de código e diff em markdown (.block, .bannerWrap, .numbered, .diffAdd/.diffDel 1-209). |
| `packages/client/ui-primitives/src/markdown/CodeBlock.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [268L] Componente CodeBlock (L111-L268) com StreamingHighlightSession, renderDiffRow (L82-L99), numeração de linhas e toolbar/cópia. |
| `packages/client/ui-primitives/src/markdown/FenceBlocks.tsx` | codigo | `apps/p2/src/web/ElanorMarkdown.tsx` | [51L] Componentes FenceCodeBlock (L26-L41) e FenceMathBlock (L48-L51) adaptando cercas de código e math para CodeBlock e renderTexToReact. |
| `packages/client/ui-primitives/src/markdown/JsonBlock.module.css` | codigo | `apps/p2/` | [34L] Folha CSS Modules de JsonBlock definindo .toggle e .body rolável. |
| `packages/client/ui-primitives/src/markdown/JsonBlock.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [36L] Componente JsonBlock (L8-L36) que formata JSON sob demanda ao expandir com limite MAX\_CHARS (20\_000, L6). |
| `packages/client/ui-primitives/src/markdown/MarkdownDelegate.tsx` | codigo | `apps/p2/src/web/chat-context.ts` | [102L] Contexto MarkdownDelegateProvider (L79-L94) e useMarkdownDelegate (L100-L102) para links externos, arquivos locais, imagens e renderCode. |
| `packages/client/ui-primitives/src/markdown/MarkdownText.module.css` | codigo | `apps/p2/` | [522L] Folha CSS Modules de MarkdownText (.markdown, .tableScroll, .fileMention, .compact, .fenceSeat). |
| `packages/client/ui-primitives/src/markdown/MarkdownText.tsx` | codigo | `apps/p2/src/web/Markdown.tsx` | [218L] Renderer MarkdownText (L189-L218) com StreamingRenderer incremental (L69-L155), renderSettled com matemática (L31-L61) e copyKatexAsTex. |
| `packages/client/ui-primitives/src/markdown/cjkFriendlyStrong.ts` | codigo | `packages/tui/src/components/markdown.ts` | [90L] Extensão micromark cjkFriendlyStrong (L89-L90) via tokenizeCjkFriendlyAttention (L24-L72) para negrito por asteriscos em prosa CJK. |
| `packages/client/ui-primitives/src/markdown/copy-tex.ts` | codigo | `apps/p2/` | [53L] Helper copyKatexAsTex (L20-L53) que reescreve fórmulas KaTeX copiadas como fonte TeX $…$ ou $$…$$. |
| `packages/client/ui-primitives/src/markdown/diff-fence.ts` | codigo | `apps/p2/src/web/highlight-lines.ts` | [212L] Parser parseDiffFence (L102-L157) e tokenizador por lado old/new diffFenceTokens (L177-L212) para cercas unified diff e patch. |
| `packages/client/ui-primitives/src/markdown/file-link.ts` | codigo | `apps/p2/` | [45L] Parser parseFileLink (L23-L45) e isExplicitFilePath (L8-L10) extraindo caminhos locais e faixas #L/:linha em links Markdown. |
| `packages/client/ui-primitives/src/markdown/highlight.ts` | codigo | `apps/p2/src/web/Code.tsx` | [689L] Singleton Shiki JS-regex com LAZY\_GRAMMARS (L128-L185), patchGoGrammar/patchPerlGrammar (L59-L117), StreamingHighlightSession (L553-L645) e highlightLines (L673-L689). |
| `packages/client/ui-primitives/src/markdown/incremental.ts` | codigo | `apps/p2/src/web/Markdown.tsx` | [360L] Parser IncrementalMarkdownParser (L177-L360) congelando blocos além dos 2 últimos e mantendo fronteira incremental para cercas abertas. |
| `packages/client/ui-primitives/src/markdown/katex.tsx` | codigo | `apps/p2/` | [90L] Renderizador renderTexToReact (L66-L90) que executa KaTeX com fallback strict:'ignore' e mapeia DOMParser para elementos React. |
| `packages/client/ui-primitives/src/markdown/local-image-syntax.ts` | codigo | `apps/p2/` | [29L] Pós-processador mdast recoverLocalImages (L11-L29) recuperando parágrafos de imagem locais com espaços não escapados. |
| `packages/client/ui-primitives/src/markdown/mathCompatibility.ts` | codigo | `packages/tui/src/components/markdown.ts` | [349L] Extensão micromark mathCompatibility (L347-L349) adicionando delimitadores TeX \\(...\\), \\[...\\] e $$ na mesma linha sobre micromark-extension-math. |
| `packages/client/ui-primitives/src/markdown/parse.ts` | codigo | `apps/p2/src/web/Markdown.tsx` | [49L] Fábricas mdast parseGfm (L31-L36) para streaming e parseGfmWithMath (L44-L49) para renderização finalizada com matemática e caminhos Windows. |
| `packages/client/ui-primitives/src/markdown/plain-text.ts` | codigo | `apps/p2/` | [121L] Extrator extractMarkdownPlainText (L106-L121) projetando AST parseGfm em texto puro nos modos all, first-line e first-paragraph. |
| `packages/client/ui-primitives/src/markdown/quote-text.ts` | codigo | `apps/p2/plugins/workspace/file.tsx` | [10L] Helper formatQuoteText (L8-L10) que normaliza quebras de linha e prefixa cada linha com '&gt; '. |
| `packages/client/ui-primitives/src/markdown/render.tsx` | codigo | `apps/p2/src/web/Markdown.tsx` | [834L] Renderizador direto mdast-&gt;React via renderBlocks (L257-L264), renderNode (L316-L417) e renderFootnoteSection (L794-L834) com sanitização de URLs e menções. |
| `packages/client/ui-primitives/src/markdown/useViewportHighlighting.ts` | codigo | `apps/p2/` | [72L] Hook useViewportHighlighting (L55-L72) sobre HighlightViewport (L8-L43) ativando destaque de código apenas ao entrar na viewport. |
| `packages/client/ui-primitives/src/markdown/windows-path-destinations.ts` | codigo | `apps/p2/` | [34L] Extensão mdast windowsPathDestinations (L32-L34) preservando backslashes em caminhos Windows antes da decodificação de entidades. |
| `packages/client/ui-primitives/src/menu-submenu-position.ts` | codigo | `apps/p2/` | [20L] Função pura submenuNeedsPage (L16-L20) decidindo troca de submenu lateral para layout em página única por largura do viewport. |
| `packages/client/ui-primitives/src/overlay-top-margin.ts` | codigo | `apps/p2/` | [18L] Helper overlayTopMargin (L12-L18) que lê --dsh-frame-top-clearance e limita a margem superior de overlays. |
| `packages/client/ui-primitives/src/plugin-artwork.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [110L] Arte SVG colorida de plugins (PluginArtworkTerminal L16, Loop L24, Subagent L43, Search L69, Default L97) com ids únicos via useId. |
| `packages/client/ui-primitives/src/pointer-grace.ts` | codigo | `apps/p2/` | [47L] Hook usePointerGrace (L25-L47) com janela POINTER\_GRACE\_MS (200ms, L8) atrasando fechamento de popups ao sair do ponteiro. |
| `packages/client/ui-primitives/src/relative-time.ts` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [36L] Função pura relativeTime (L19-L36) agrupando intervalos de tempo em buckets estruturados (now, minutes, hours, days, months, years). |
| `packages/client/ui-primitives/src/settings-form/SettingsForm.module.css` | codigo | `apps/p2/` | [53L] Folha CSS Modules de SettingsForm com layout de formulário, avisos e botão salvar. |
| `packages/client/ui-primitives/src/settings-form/SettingsForm.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [74L] Componente SettingsForm (L50-L74) exibindo avisos de indisponibilidade/somente-leitura, descartando rascunhos no unmount e disparando onSave. |
| `packages/client/ui-primitives/src/settings-form/fields.module.css` | codigo | `apps/p2/` | [153L] Folha CSS Modules dos campos de configuração com ajuda expansível e erros. |
| `packages/client/ui-primitives/src/settings-form/fields.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [151L] Controles SettingsValueField (L50-L116) e SettingsSecretField (L126-L151) com badge de override, botão reset e ajuda expansível. |
| `packages/client/ui-primitives/src/settings-form/form-model.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [393L] Modelo SettingsFormModel (L195-L393) e specs settingsNumberField/settingsTextField preparando edições em lote com revisão cercada. |
| `packages/client/ui-primitives/src/tooltip-placement.ts` | codigo | `apps/p2/` | [60L] Algoritmo determinístico placeTooltip (L33-L60) selecionando lado preferencial, oposto ou perpendicular dentro das margens do viewport. |
| `packages/client/ui-primitives/src/use-clipboard-copy.ts` | codigo | `apps/p2/src/web/Code.tsx` | [44L] Hook useClipboardCopy (L18-L44) serializando writeClipboard, mantendo estado copied por 1s e cancelando timers no unmount. |
| `packages/client/ui-primitives/src/useAnchoredMaxHeight.ts` | codigo | `apps/p2/` | [45L] Hook useAnchoredMaxHeight (L28-L45) limitando altura máxima de overlays ancorados no rodapé em resize e scroll. |
| `packages/client/ui-primitives/src/useDismissOnOutsidePointer.ts` | codigo | `apps/p2/` | [34L] Hook useDismissOnOutsidePointer (L16-L34) fechando popovers quando pointerdown ocorre fora de root e do portal opcional. |
| `packages/client/ui-primitives/src/useMenuSubmenu.ts` | codigo | `apps/p2/` | [185L] Hook useMenuSubmenu (L41-L185) gerenciando layout lateral vs página, âncora CSS, POINTER\_GRACE\_MS e foco de submenus. |
| `packages/client/ui-primitives/src/useModalLayer.ts` | codigo | `apps/p2/src/runtime/web.tsx` | [111L] Pilha useModalLayer (L49-L111), closeTopModal (L20-L25) e isBehindModal (L31-L35) arbitrando Escape, Tab-trap, IME e restauração de foco. |
| `packages/client/ui-primitives/src/useRowDragPreview.ts` | codigo | `apps/p2/plugins/sessions/sidebar/drag.ts` | [76L] Hook useRowDragPreview (L21-L76) criando clone inerte fora da tela para setDragImage nativo livre de artefatos WebKit. |
| `packages/client/ui-primitives/src/user-text.module.css` | codigo | `apps/p2/` | [46L] Folha CSS Modules de texto do usuário com chips inline e ícones. |
| `packages/client/ui-primitives/src/user-text.tsx` | codigo | `apps/p2/` | [67L] Componentes UserTextRun (L19-L21) e ReferenceChip (L40-L67) renderizando texto enviado e chips interativos sem disparar em seleção. |
| `packages/client/ui-primitives/tests/SegmentedTabs.client.spec.tsx` | teste | `apps/p2/` | [62L] Testes jsdom de seleção e navegação por teclado em SegmentedTabs. |
| `packages/client/ui-primitives/tests/UserMessageBubble.client.spec.tsx` | teste | `apps/p2/` | [24L] Testes jsdom de renderização estática e atributos de UserMessageBubble. |
| `packages/client/ui-primitives/tests/animated-rows.client.spec.tsx` | teste | `apps/p2/` | [237L] Testes jsdom de animações FLIP e janelamento em AnimatedRows. |
| `packages/client/ui-primitives/tests/ansi.client.spec.ts` | teste | `apps/p2/` | [506L] Testes do parser ANSI SGR, CR, BS, erase e largura. |
| `packages/client/ui-primitives/tests/atoms.client.spec.tsx` | teste | `apps/p2/` | [981L] Testes jsdom de Button, Pill, Input, Menu, Modal e foco. |
| `packages/client/ui-primitives/tests/button-styles.client.spec.ts` | teste | `apps/p2/` | [34L] Testes de declarações CSS e alturas de Button. |
| `packages/client/ui-primitives/tests/checkbox.client.spec.tsx` | teste | `apps/p2/` | [44L] Testes jsdom de rótulo, estado controlado e foco em Checkbox. |
| `packages/client/ui-primitives/tests/code-block.client.spec.tsx` | teste | `apps/p2/` | [251L] Testes jsdom de highlightToHtml, lazy grammars, numeração e cópia. |
| `packages/client/ui-primitives/tests/code-card-controls.client.spec.tsx` | teste | `apps/p2/` | [99L] Testes jsdom da barra wrap/copy em CodeBlock, ReadBlock e DiffBlock. |
| `packages/client/ui-primitives/tests/code-file-icon.client.spec.tsx` | teste | `apps/p2/` | [172L] Testes de classificação de linguagens e SVGs seguros das 48 categorias. |
| `packages/client/ui-primitives/tests/code-highlighting.client.spec.tsx` | teste | `apps/p2/` | [127L] Testes de aliases de extensão, hooks lazy e limite de linha. |
| `packages/client/ui-primitives/tests/command-text.client.spec.tsx` | teste | `apps/p2/` | [80L] Testes jsdom de foco por overflow e observadores em CommandText. |
| `packages/client/ui-primitives/tests/config-field.client.spec.tsx` | teste | `apps/p2/` | [33L] Testes jsdom de campos controlados, escolhas, reset e segredos de ConfigField. |
| `packages/client/ui-primitives/tests/context-menu.client.spec.tsx` | teste | `apps/p2/` | [135L] Testes jsdom de menu contextual pontual, alinhamento e ativação de ReferenceChip. |
| `packages/client/ui-primitives/tests/detail-document.client.spec.tsx` | teste | `apps/p2/` | [62L] Testes jsdom de estados loading/ready/error e sanitização em DetailDocument. |
| `packages/client/ui-primitives/tests/diff-block.client.spec.tsx` | teste | `apps/p2/` | [231L] Testes jsdom de renderização, contagem, expansão e cópia de DiffBlock. |
| `packages/client/ui-primitives/tests/diff-fence.client.spec.tsx` | teste | `apps/p2/` | [230L] Testes jsdom de classificação de linhas e destaque de diff fences. |
| `packages/client/ui-primitives/tests/disclosure-row-styles.client.spec.ts` | teste | `apps/p2/` | [47L] Testes de tokens de fonte e escala em DisclosureRow.module.css. |
| `packages/client/ui-primitives/tests/file-size.client.spec.ts` | teste | `apps/p2/` | [14L] Testes unitários de formatação e arredondamento de fileSizeText. |
| `packages/client/ui-primitives/tests/file-type-icon-styles.client.spec.ts` | teste | `apps/p2/` | [38L] Testes de variáveis CSS de cor padrão em FileTypeIcon.module.css. |
| `packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx` | teste | `apps/p2/` | [179L] Testes de classificação de extensões, prototype-pollution e ícones FileTypeIcon. |
| `packages/client/ui-primitives/tests/go-highlighting.client.spec.ts` | teste | `apps/p2/` | [72L] Testes de patch Go e worker Shiki sem travamento. |
| `packages/client/ui-primitives/tests/go-highlighting.worker.ts` | teste | `apps/p2/` | [31L] Worker Node fixture para highlight síncrono e streaming Go. |
| `packages/client/ui-primitives/tests/go-source.ts` | teste | `apps/p2/` | [21L] Fixture com código Go sintético para regressões de highlight. |
| `packages/client/ui-primitives/tests/highlight-viewport.client.spec.tsx` | teste | `apps/p2/` | [160L] Testes jsdom de highlight sob demanda via IntersectionObserver. |
| `packages/client/ui-primitives/tests/hover-card-group.client.spec.tsx` | teste | `apps/p2/` | [355L] Testes jsdom de coordenação e ponte em HoverCardGroup. |
| `packages/client/ui-primitives/tests/hover-card-styles.client.spec.ts` | teste | `apps/p2/` | [50L] Testes de posicionamento CSS anchor em HoverCard.module.css. |
| `packages/client/ui-primitives/tests/hover-card.client.spec.tsx` | teste | `apps/p2/` | [722L] Testes jsdom de HoverCard compacto, preview e cópia. |
| `packages/client/ui-primitives/tests/icons.client.spec.tsx` | teste | `apps/p2/` | [307L] Testes jsdom de ícones SVG, símbolos e logos. |
| `packages/client/ui-primitives/tests/image-drag.client.spec.tsx` | teste | `apps/p2/` | [170L] Testes jsdom de preparação e arrasto em DraggableImage. |
| `packages/client/ui-primitives/tests/image-lightbox.client.spec.tsx` | teste | `apps/p2/` | [109L] Testes jsdom de foco, Escape e máscara em ImageLightbox. |
| `packages/client/ui-primitives/tests/image-preview.client.spec.tsx` | teste | `apps/p2/` | [19L] Testes jsdom de carregamento e erro em ImagePreview. |
| `packages/client/ui-primitives/tests/inline-editor.client.spec.tsx` | teste | `apps/p2/` | [86L] Testes jsdom de foco, atalhos e altura em InlineEditor. |
| `packages/client/ui-primitives/tests/input-modality.client.spec.ts` | teste | `apps/p2/` | [99L] Testes jsdom de alternância entre teclado e ponteiro. |
| `packages/client/ui-primitives/tests/json-tree.client.spec.tsx` | teste | `apps/p2/` | [475L] Testes jsdom de expansão, teclado e cópia em JsonTree. |
| `packages/client/ui-primitives/tests/labels.client.ts` | teste | `apps/p2/` | [67L] Fixtures de rótulos localizados para componentes em testes. |
| `packages/client/ui-primitives/tests/link-icon.client.spec.tsx` | teste | `apps/p2/` | [181L] Testes jsdom de classificação de paths e ícones. |
| `packages/client/ui-primitives/tests/markdown-autolink-literals.client.spec.ts` | teste | `apps/p2/` | [57L] Testes de limites Unicode em autolinks Markdown. |
| `packages/client/ui-primitives/tests/markdown-compact.client.spec.tsx` | teste | `apps/p2/` | [73L] Testes jsdom da variante compacta de MarkdownText. |
| `packages/client/ui-primitives/tests/markdown-copy-tex.client.spec.tsx` | teste | `apps/p2/` | [131L] Testes jsdom de cópia KaTeX como código TeX. |
| `packages/client/ui-primitives/tests/markdown-dom-parity.client.spec.tsx` | teste | `apps/p2/` | [269L] Testes de snapshot DOM settled e streaming Markdown. |
| `packages/client/ui-primitives/tests/markdown-fence-delegate.client.spec.tsx` | teste | `apps/p2/` | [171L] Testes jsdom de delegação renderCode em cercas Markdown. |
| `packages/client/ui-primitives/tests/markdown-file-links.client.spec.tsx` | teste | `apps/p2/` | [322L] Testes jsdom de links locais, segurança e menus. |
| `packages/client/ui-primitives/tests/markdown-image-entries.client.spec.tsx` | teste | `apps/p2/` | [174L] Testes jsdom de imagens locais, previews e lightbox. |
| `packages/client/ui-primitives/tests/markdown-incremental.client.spec.tsx` | teste | `apps/p2/` | [552L] Testes jsdom e unitários do parser IncrementalMarkdownParser. |
| `packages/client/ui-primitives/tests/markdown-path-images.client.spec.tsx` | teste | `apps/p2/` | [143L] Testes jsdom de resolução de imagens em MarkdownText. |
| `packages/client/ui-primitives/tests/markdown-plain-text.client.spec.ts` | teste | `apps/p2/` | [71L] Testes unitários de extração em extractMarkdownPlainText. |
| `packages/client/ui-primitives/tests/markdown-render-units.client.spec.tsx` | teste | `apps/p2/` | [237L] Testes jsdom de bordas mdast em renderBlocks e StrictMode. |
| `packages/client/ui-primitives/tests/markdown-test-components.tsx` | teste | `apps/p2/` | [37L] Wrappers MarkdownText e JsonBlock com labels padrão. |
| `packages/client/ui-primitives/tests/markdown.client.spec.tsx` | teste | `apps/p2/` | [649L] Testes jsdom de GFM, CJK, KaTeX e JsonBlock. |
| `packages/client/ui-primitives/tests/marquee-styles.client.spec.ts` | teste | `apps/p2/` | [57L] Testes de regras CSS e animações em Marquee.module.css. |
| `packages/client/ui-primitives/tests/marquee.client.spec.tsx` | teste | `apps/p2/` | [97L] Testes jsdom de medição e ativação em useHoverMarquee. |
| `packages/client/ui-primitives/tests/menu-anchor-visibility.client.spec.tsx` | teste | `apps/p2/` | [171L] Testes jsdom de ciclo de vida Menu e âncora. |
| `packages/client/ui-primitives/tests/menu-anchor-width.client.spec.tsx` | teste | `apps/p2/` | [61L] Testes jsdom de largura mínima e linhas em Menu. |
| `packages/client/ui-primitives/tests/menu-group.client.spec.tsx` | teste | `apps/p2/` | [388L] Testes jsdom de cabeçalhos sticky em MenuGroup. |
| `packages/client/ui-primitives/tests/menu-styles.client.spec.ts` | teste | `apps/p2/` | [38L] Testes de altura máxima dvh e vh em Menu.module.css. |
| `packages/client/ui-primitives/tests/menu-submenu-position.client.spec.tsx` | teste | `apps/p2/` | [14L] Testes unitários de layout lado/página em submenuNeedsPage. |
| `packages/client/ui-primitives/tests/menu-submenu.client.spec.tsx` | teste | `apps/p2/` | [670L] Testes jsdom de submenus, página estreita, teclado e hover. |
| `packages/client/ui-primitives/tests/menu-surface.client.spec.tsx` | teste | `apps/p2/` | [31L] Testes jsdom de backing e âncora em MenuSurface. |
| `packages/client/ui-primitives/tests/modal-layer.client.spec.tsx` | teste | `apps/p2/` | [335L] Testes jsdom de pilha modal e useModalLayer. |
| `packages/client/ui-primitives/tests/overlay-top-margin.client.spec.ts` | teste | `apps/p2/` | [60L] Testes jsdom de margem dinâmica em overlayTopMargin. |
| `packages/client/ui-primitives/tests/path-label.client.spec.tsx` | teste | `apps/p2/` | [94L] Testes jsdom de split e clipping em PathLabel. |
| `packages/client/ui-primitives/tests/perl-highlighting.client.spec.ts` | teste | `apps/p2/` | [76L] Testes de patchPerlGrammar e regex em Perl. |
| `packages/client/ui-primitives/tests/plugin-artwork.client.spec.tsx` | teste | `apps/p2/` | [68L] Testes jsdom de SVGs PluginArtwork e clipPaths únicos. |
| `packages/client/ui-primitives/tests/quote-preview.client.spec.tsx` | teste | `apps/p2/` | [158L] Testes jsdom de QuotePreview, truncamento e popover. |
| `packages/client/ui-primitives/tests/quote-text.spec.ts` | teste | `apps/p2/` | [9L] Teste unitário de formatação blockquote em formatQuoteText. |
| `packages/client/ui-primitives/tests/read-block.client.spec.tsx` | teste | `apps/p2/` | [236L] Testes jsdom de highlightLines, numeração e cópia em ReadBlock. |
| `packages/client/ui-primitives/tests/relative-time.client.spec.ts` | teste | `apps/p2/` | [30L] Testes unitários de faixas e limites em relativeTime. |
| `packages/client/ui-primitives/tests/row-drag-preview.client.spec.tsx` | teste | `apps/p2/` | [116L] Testes jsdom de clone inerte em useRowDragPreview. |
| `packages/client/ui-primitives/tests/search-block.client.spec.tsx` | teste | `apps/p2/` | [227L] Testes jsdom de modos, cap e cópia em SearchBlock. |
| `packages/client/ui-primitives/tests/segmented-control.client.spec.tsx` | teste | `apps/p2/` | [180L] Testes jsdom de tablist e teclado em SegmentedControl. |
| `packages/client/ui-primitives/tests/settings-fields.client.spec.tsx` | teste | `apps/p2/` | [152L] Testes jsdom de SettingsValueField e SettingsSecretField. |
| `packages/client/ui-primitives/tests/settings-form-model.client.spec.ts` | teste | `apps/p2/` | [319L] Testes unitários de rascunho e save em SettingsFormModel. |
| `packages/client/ui-primitives/tests/settings-form.client.spec.tsx` | teste | `apps/p2/` | [82L] Testes jsdom de estados e descarte em SettingsForm. |
| `packages/client/ui-primitives/tests/state-dot-styles.client.spec.ts` | teste | `apps/p2/` | [53L] Testes de regras CSS e spinner em StateDot.module.css. |
| `packages/client/ui-primitives/tests/state-dot.client.spec.tsx` | teste | `apps/p2/` | [98L] Testes jsdom de estados e sincronia em StateDot. |
| `packages/client/ui-primitives/tests/streaming-code-block.client.spec.tsx` | teste | `apps/p2/src/web/Code.tsx` | [299L] Testes de tokenização incremental e paridade DOM de CodeBlock. |
| `packages/client/ui-primitives/tests/switch.client.spec.tsx` | teste | `apps/p2/src/web/Switch.tsx` | [60L] Testes de acessibilidade, estado e bloqueio do componente Switch. |
| `packages/client/ui-primitives/tests/tag-styles.client.spec.ts` | teste | `apps/p2/` | [39L] Testes de CSS dos tons e geometria de Tag. |
| `packages/client/ui-primitives/tests/tag.client.spec.tsx` | teste | `apps/p2/` | [42L] Testes de renderização, data-tone e tipagem de Tag. |
| `packages/client/ui-primitives/tests/terminal-block-styles.client.spec.ts` | teste | `apps/p2/` | [17L] Teste CSS de centralização do indicador em TerminalBlock. |
| `packages/client/ui-primitives/tests/terminal-block.client.spec.tsx` | teste | `apps/p2/src/web/activity/Detail.tsx` | [539L] Testes de prompt, estados, ANSI, colapso e writeClipboard. |
| `packages/client/ui-primitives/tests/text-shimmer.client.spec.tsx` | teste | `apps/p2/` | [51L] Testes de decoração inert e retenção em TextShimmer. |
| `packages/client/ui-primitives/tests/toast.client.spec.tsx` | teste | `apps/p2/src/web/ErrorToast.tsx` | [124L] Testes de temporizador, âncora e ações inline em Toast. |
| `packages/client/ui-primitives/tests/tooltip-node.client.spec.ts` | teste | `apps/p2/` | [10L] Teste de importação de Tooltip em ambiente Node. |
| `packages/client/ui-primitives/tests/tooltip-placement.spec.ts` | teste | `apps/p2/` | [92L] Testes de posicionamento, inversão e limites em placeTooltip. |
| `packages/client/ui-primitives/tests/tooltip-styles.client.spec.ts` | teste | `apps/p2/` | [25L] Testes de CSS para quebra e overflow de Tooltip. |
| `packages/client/ui-primitives/tests/tooltip.client.spec.tsx` | teste | `apps/p2/` | [914L] Testes de interação, ResizeObserver, atalhos e portal em Tooltip. |
| `packages/client/ui-primitives/tests/use-anchored-max-height.client.spec.tsx` | teste | `apps/p2/` | [58L] Testes do hook useAnchoredMaxHeight com folga de viewport. |
| `packages/client/ui-primitives/tests/use-dismiss-on-outside-pointer.client.spec.tsx` | teste | `apps/p2/` | [41L] Testes do hook useDismissOnOutsidePointer com portais. |
| `packages/client/ui-primitives/tests/useClipboardCopy.client.spec.tsx` | teste | `apps/p2/src/web/Code.tsx` | [83L] Testes do hook useClipboardCopy e janela de sucesso. |
| `packages/client/ui-primitives/tests/user-text-styles.client.spec.ts` | teste | `apps/p2/` | [36L] Testes de CSS da escala de fonte em UserText. |
| `packages/client/ui-primitives/tests/web-block.client.spec.tsx` | teste | `apps/p2/` | [212L] Testes de cartões search e fetch em WebBlock. |
| `packages/client/ui-primitives/tests/zoom-controls.client.spec.tsx` | teste | `apps/p2/` | [82L] Testes de escala, presets e foco em ZoomControls. |
| `packages/client/ui-primitives/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração staticLinked do tsdown em ui-primitives (L1-6). |
| `packages/client/ui-reference/src/client/FileReference.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [88L] Renderiza chips inline FileReference (L39-77) e FolderReference (L84-88) condicionados à presença confirmada pelo Host, com modal local de erro ao abrir. |
| `packages/client/ui-reference/src/client/context-menu.ts` | codigo | `apps/p2/` | [51L] Registra a ação reference.file/addToChat em registerReferenceMenu (L16-51) para inserir menções @path no rascunho validando o vínculo ativo da sessão. |
| `packages/client/ui-reference/src/client/index.ts` | codigo | `apps/p2/src/web/file-completion.tsx` | [332L] Plugin browser apply (L65-199) que integra regras de texto, presença de paths e a fonte @ unificada (arquivos/sessões em paralelo, drill em crumbsFor L234-261 e absoluteMention L210-215). |
| `packages/client/ui-reference/src/client/locales.ts` | codigo | `packages/chord/src/surfaces/messages.ts` | [190L] Define o namespace NS (L6) e oito dicionários tipados (zh L15-33 até pt L172-190) com merge em LocaleNamespaceMap. |
| `packages/client/ui-reference/src/client/path-presence.ts` | codigo | `apps/p2/` | [140L] Implementa createPathPresence (L87-140) com cache reativo por sessão/path e classificação presenceOf (L70-79) sobre workspaceFiles.stat cancelável via AbortController. |
| `packages/client/ui-reference/src/client/user-text-rules.ts` | codigo | `apps/p2/src/runtime/references.ts` | [61L] Define mentionPath (L24-26), nextPath (L28-41), fileReferenceRule (L44-51) e folderReferenceRule (L54-61) para extrair menções @path/@"..." em texto enviado. |
| `packages/client/ui-reference/src/index.ts` | codigo | `apps/p2/` | [9L] Entrypoint host no-op apply (L9) para registrar ui-reference no loader Cordis. |
| `packages/client/ui-reference/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/src/web/file-completion.tsx` | [794L] Testes da fonte @, drill, presença e abertura. |
| `packages/client/ui-reference/tests/context-menu.client.spec.ts` | teste | `apps/p2/` | [220L] Testes do menu de contexto addToChat no rascunho. |
| `packages/client/ui-reference/tests/file-reference.client.spec.tsx` | teste | `apps/p2/src/web/Chat.tsx` | [109L] Testes de chips FileReference/FolderReference e modal de falha. |
| `packages/client/ui-reference/tests/path-presence.client.spec.ts` | teste | `apps/p2/` | [136L] Testes de cache, retry e descarte em createPathPresence. |
| `packages/client/ui-reference/tests/user-text-rules.client.spec.ts` | teste | `apps/p2/src/runtime/references.ts` | [76L] Testes das regras fileReferenceRule e folderReferenceRule sem Facts. |
| `packages/client/ui-reference/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração clientBundle do tsdown em ui-reference (L1-3). |
| `packages/client/ui-renderer/src/client/app.tsx` | codigo | `apps/p2/src/hosts/web/main.tsx` | [22L] Exporta buildRenderApp (L19-22) que delega a raiz React para ctx.slots.renderSlot('root', {}). |
| `packages/client/ui-renderer/src/client/bind.ts` | codigo | `packages/chord/src/react/stores.ts` | [26L] Implementa bindSnapshotSelector (L20-26) ligando HostObservable a useSyncExternalStoreWithSelector com closures estáveis. |
| `packages/client/ui-renderer/src/client/bindings.tsx` | codigo | `packages/chord/src/react/hooks.ts` | [201L] Provê contextos de host/escopo (useHost L21-25, RootStandardProvider L181-185, ScopeProvider L188-201) e caches WeakMap em observableHook (L69-76) e keyedObservableHook (L146-170). |
| `packages/client/ui-renderer/src/client/errors.ts` | codigo | `apps/p2/src/web/app-boundary.tsx` | [4L] Declara SlotAssemblyError (L4) para erros de montagem que devem escapar dos ErrorBoundaries. |
| `packages/client/ui-renderer/src/client/index.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [63L] Entrypoint browser apply (L55-63) que instancia SlotRegistry, instala createSlotRenderer e provê uiRenderer no contexto Cordis. |
| `packages/client/ui-renderer/src/client/registry.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [790L] Implementa SlotRegistry (L145-742) sobre SlotCore com register/registerFactory no prototype (L766-780), inject reativo (L234-296) e ciclo de vida de stores por escopo. |
| `packages/client/ui-renderer/src/client/renderer.ts` | codigo | `apps/p2/src/hosts/web/main.tsx` | [115L] Implementa UiRenderer (L58-115) e BootHandoff (L16-25) montando DocumentStyles e hidratando ou renderizando a raiz React com flushSync. |
| `packages/client/ui-renderer/src/client/scoped-slots.tsx` | codigo | `apps/p2/src/runtime/web.tsx` | [1591L] Motor React de slots createSlotRenderer (L1577-1591) cobrindo SlotOutlet/RootOutlet/HocOutlet/FactoryOutlet, isolamento SlotErrorBoundary (L445-470) e adoção SessionMaybeEntry (L754-811). |
| `packages/client/ui-renderer/src/client/styles/document-styles.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [189L] Gerencia DocumentStyles (L33-189) ordenando stylesheets de módulos por grafo de dependências e reconciliando &lt;style&gt; em head com isolamento de conflitos. |
| `packages/client/ui-renderer/src/client/use-sync-external-store.d.ts` | codigo | `apps/p2/` | [14L] Declara tipagem local para use-sync-external-store/shim/with-selector.js (L6-14). |
| `packages/client/ui-renderer/src/index.ts` | codigo | `apps/p2/` | [4L] Entrypoint host no-op apply (L4) para o renderer somente-browser. |
| `packages/client/ui-renderer/tests/app.client.spec.tsx` | teste | `apps/p2/src/hosts/web/main.tsx` | [34L] Testes da montagem raiz em buildRenderApp. |
| `packages/client/ui-renderer/tests/bind.client.spec.tsx` | teste | `packages/chord/src/react/stores.ts` | [130L] Testes de seletores, igualdade e limpeza em bindSnapshotSelector. |
| `packages/client/ui-renderer/tests/factory-slots.client.spec.tsx` | teste | `apps/p2/` | [693L] Testes jsdom de factories de slots e stores. |
| `packages/client/ui-renderer/tests/hoc-slots.client.spec.tsx` | teste | `apps/p2/` | [462L] Testes jsdom de slots HOC, ordem e erros. |
| `packages/client/ui-renderer/tests/inline-slots.client.spec.tsx` | teste | `apps/p2/` | [123L] Testes jsdom de âncoras inline span em slots. |
| `packages/client/ui-renderer/tests/keyed-hook-member.client.spec.tsx` | teste | `packages/chord/src/react/hooks.ts` | [61L] Testes de keyedObservableHook com resolvedor key-member e seletores. |
| `packages/client/ui-renderer/tests/module-styles.client.spec.ts` | teste | `packages/chord/src/web/styles.ts` | [447L] Testes de DocumentStyles para injeção topológica de CSS. |
| `packages/client/ui-renderer/tests/reconnect.client.spec.tsx` | teste | `apps/p2/src/web/reconnect.ts` | [27L] Teste E2E de montagem preservada após reconexão WebSocket. |
| `packages/client/ui-renderer/tests/registry.client.spec.ts` | teste | `packages/chord/src/registries/record.ts` | [966L] Testes do SlotRegistry: ledger, injeção, escopos e stores. |
| `packages/client/ui-renderer/tests/scoped-slots-real-core.client.spec.tsx` | teste | `apps/p2/src/runtime/web.tsx` | [145L] Testes de createSlotRenderer integrado ao SlotCore em microtasks. |
| `packages/client/ui-renderer/tests/scoped-slots.client.spec.tsx` | teste | `apps/p2/src/runtime/web.tsx` | [1170L] Testes de outlets, chains, overlay, kits e session-maybe. |
| `packages/client/ui-renderer/tests/session-provider.client.spec.tsx` | teste | `packages/chord/src/react/hooks.ts` | [274L] Testes de SessionProvider, ausência, adoção e reset. |
| `packages/client/ui-renderer/tests/stale-authorization.client.spec.tsx` | teste | `apps/p2/` | [159L] Testes de StaleAuthorizationError após descarte e reload HMR. |
| `packages/client/ui-renderer/tests/ui-renderer.client.spec.tsx` | teste | `apps/p2/src/hosts/web/main.tsx` | [312L] Testes do plugin uiRenderer, hidratação e limpeza. |
| `packages/client/ui-renderer/tests/use-projection.client.spec.tsx` | teste | `packages/chord/src/react/hooks.ts` | [164L] Testes de entrega do hook useProjection no kit. |
| `packages/client/ui-renderer/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura o bundle de cliente com `clientBundle(import.meta.dirname, ['lib/types/index.js'])` na L3. |
| `packages/client/ui-schedule/src/client/CalendarIcon.tsx` | codigo | `apps/p2/` | [35L] Exporta `IconCalendarOutlineRegular`(L18-L35) renderizando ícone SVG 14px de calendário com`currentColor`. |
| `packages/client/ui-schedule/src/client/CatalogFeedback.tsx` | codigo | `apps/p2/` | [47L] Exporta `CatalogFeedback` (L31-L47) exibindo spinner inicial, estado vazio de erro ou aviso compacto com retry. |
| `packages/client/ui-schedule/src/client/ClockPicker.module.css` | codigo | `apps/p2/` | [59L] Define estilos `.clock`(L2-L6),`.column`(L8-L17) e`.option`/`.selected` (L21-L59) do seletor de horário. |
| `packages/client/ui-schedule/src/client/ClockPicker.tsx` | codigo | `apps/p2/` | [218L] Exporta `ClockPicker`(L102-L218) com 3 colunas listbox (`clockBase`L42-L45) e navegação por setas/Home/End via`PickerPopover`. |
| `packages/client/ui-schedule/src/client/DatePicker.module.css` | codigo | `apps/p2/` | [111L] Define estilos `.calendar`(L2-L7), grade semanal`.grid`/`.week`(L50-L60) e`.cell`/`.selected` (L73-L107) do calendário. |
| `packages/client/ui-schedule/src/client/DatePicker.tsx` | codigo | `apps/p2/` | [229L] Exporta `DatePicker`(L120-L229) renderizando calendário mensal ISO (`viewOf`L52-L59,`shiftMonth` L81-L85) com foco por teclado em grade ARIA. |
| `packages/client/ui-schedule/src/client/DeleteToast.tsx` | codigo | `apps/p2/` | [118L] Exporta `createDeleteToastSource`(L49-L78) e`ScheduleDeleteToast`(L92-L118) publicando banners globais de exclusão no slot`shell.overlay`. |
| `packages/client/ui-schedule/src/client/DeliveryHistory.tsx` | codigo | `apps/p2/` | [193L] Exporta `DeliveryHistory`(L76-L193) e`SavedPrompt`(L46-L68) paginando entregas por cursor`before` com guarda de época e aviso de retenção. |
| `packages/client/ui-schedule/src/client/NewSessionLimit.tsx` | codigo | `apps/p2/` | [34L] Exporta `NewSessionLimit`(L12-L34) carregando e formatando via`Intl.NumberFormat` o intervalo mínimo de admissão de novas sessões. |
| `packages/client/ui-schedule/src/client/PickerPopover.module.css` | codigo | `apps/p2/` | [70L] Define posicionamento ancorado `.panel`(L3-L33) e regras`@position-try` (L36-L70) para os popovers de data e hora. |
| `packages/client/ui-schedule/src/client/PickerPopover.tsx` | codigo | `apps/p2/` | [57L] Exporta `PickerPopover`(L36-L57) portando diálogo em`document.body`ancorado por CSS anchor e fechado por`useDismissOnOutsidePointer`. |
| `packages/client/ui-schedule/src/client/RecommendationArtwork.tsx` | codigo | `apps/p2/` | [154L] Exporta oito glifos SVG 20px (`SunriseGlyph`L28-L39 a`DumbbellGlyph`L144-L154) sobre o wrapper`Glyph` (L14-L21). |
| `packages/client/ui-schedule/src/client/RuleSelectRow.tsx` | codigo | `apps/p2/` | [87L] Exporta `RuleSelectRow`(L15-L37) e`RuleZoneRow`(L40-L87) combinando`TaskMenu`com busca fuzzy de fusos via`TextSearchIndex` e recentes. |
| `packages/client/ui-schedule/src/client/ScheduleCatalogAction.module.css` | codigo | `apps/p2/` | [251L] Define estilos do popover `.menu`(L42-L73), linhas`.rowTask`/`.rowOverdue`(L90-L108) e`@position-try` (L218-L252) do cabeçalho. |
| `packages/client/ui-schedule/src/client/ScheduleCatalogAction.tsx` | codigo | `apps/p2/` | [205L] Exporta `ScheduleCatalogAction`(L40-L42) e`SessionScheduleCatalog` (L44-L205) exibindo popover cronometrado a 1s das tarefas da sessão. |
| `packages/client/ui-schedule/src/client/ScheduleCreateCard.module.css` | codigo | `apps/p2/` | [131L] Define estilo `.card`(L3-L19), overlay`.cardOpen`(L28-L38) e`.fallback` (L121-L131) do cartão de tarefa criada. |
| `packages/client/ui-schedule/src/client/ScheduleCreateCard.tsx` | codigo | `apps/p2/` | [86L] Exporta `ScheduleCreateCard`(L46-L86) exibindo título, frequência localizada ou estado excluído de chamadas`schedule_create`. |
| `packages/client/ui-schedule/src/client/ScheduleEmptyIllustration.tsx` | codigo | `apps/p2/` | [37L] Exporta `ScheduleEmptyIllustration`(L12-L37) com ilustração SVG 170px decorativa (`aria-hidden`) usando tokens do tema. |
| `packages/client/ui-schedule/src/client/ScheduleRecommendations.tsx` | codigo | `apps/p2/` | [75L] Exporta `ScheduleRecommendations`(L40-L75) listando 8 templates em`RECOMMENDATIONS` (L12-L20) para pré-preencher novas sessões. |
| `packages/client/ui-schedule/src/client/ScheduleTaskTab.tsx` | codigo | `apps/p2/` | [137L] Exporta `ScheduleTaskTab`(L62-L137) renderizando`TaskDetail`na barra lateral com guarda ordinal de leitura e limpeza de`taskBindings`. |
| `packages/client/ui-schedule/src/client/ScheduleTaskTabTitle.tsx` | codigo | `apps/p2/` | [39L] Exporta `ScheduleTaskTabTitle`(L28-L39) resolvendo o título dinâmico da aba lateral a partir do catálogo e de`taskBindings`. |
| `packages/client/ui-schedule/src/client/ScheduleTurnCard.module.css` | codigo | `apps/p2/` | [9L] Define `.list`(L4-L9) empilhando os cartões de tarefas criadas no rodapé do turno com`gap: 10px`. |
| `packages/client/ui-schedule/src/client/ScheduleTurnCard.tsx` | codigo | `apps/p2/` | [117L] Exporta `ScheduleTurnCard`(L103-L117) e`CurrentScheduleCards`(L62-L91) reconciliando blocos`schedule_create` do turno com o catálogo via ordinal. |
| `packages/client/ui-schedule/src/client/SessionScheduleHover.tsx` | codigo | `apps/p2/` | [79L] Exporta `SessionScheduleHover`(L45-L79) exibindo até`SESSION_HOVER_TASK_LIMIT` (L23) tarefas ordenadas por atraso com relógio fixo na montagem. |
| `packages/client/ui-schedule/src/client/SessionScheduleMark.module.css` | codigo | `apps/p2/` | [77L] Define `.mark`(L3-L11),`.tasks`/`.task`(L14-L60) e`.visuallyHidden` (L70-L77) do indicador e hover card na sidebar. |
| `packages/client/ui-schedule/src/client/SessionScheduleMark.tsx` | codigo | `apps/p2/` | [59L] Exporta `SessionScheduleMark` (L40-L59) exibindo relógio com contagem acessível na linha da sessão quando há tarefas ativas. |
| `packages/client/ui-schedule/src/client/TaskDetail.tsx` | codigo | `apps/p2/` | [441L] Exporta `useTaskDetail`(L151-L185) e`TaskDetail` (L192-L441) gerenciando abas Regra/Registros, conflito CAS, execução manual, pausa e modal de exclusão. |
| `packages/client/ui-schedule/src/client/TaskEditorFields.tsx` | codigo | `apps/p2/` | [247L] Exporta `TaskEditorFields`(L130-L247),`taskDraftIssue`(L69-L86),`taskDraftPatch`(L89-L99) e`reapplyTaskDraft`(L102-L112) validando regras`Cron`/`RRule`. |
| `packages/client/ui-schedule/src/client/TaskManagerIcon.tsx` | codigo | `apps/p2/` | [16L] Exporta `TaskManagerIcon`(L14-L16) renderizando`IconClockOutlineRegular`no slot`sidebar.panellist`. |
| `packages/client/ui-schedule/src/client/TaskManagerPage.module.css` | codigo | `apps/p2/` | [1596L] CSS Module para detalhes de tarefa, stepper .ruleIntervalStepper (L991), timeline .delivery (L1155) e grid .recommendationGrid (L1475). |
| `packages/client/ui-schedule/src/client/TaskManagerPage.tsx` | codigo | `apps/p2/` | [381L] Componente React TaskManagerPage (L168-381) que lista, filtra por status, busca via TextSearchIndex, cria manualmente e limpa tarefas encerradas. |
| `packages/client/ui-schedule/src/client/TaskMenu.module.css` | codigo | `apps/p2/` | [258L] Estilos CSS Module do TaskMenu com posicionamento por CSS anchor (.portal L39-53) e regras @position-try (L209-258). |
| `packages/client/ui-schedule/src/client/TaskMenu.tsx` | codigo | `apps/p2/` | [328L] Fork local TaskMenu (L114-328) do Menu de ui-primitives adicionando header pesquisável (data-menu-field) e navegação por teclado. |
| `packages/client/ui-schedule/src/client/TaskRuleControls.tsx` | codigo | `apps/p2/` | [120L] Controles compartilhados RuleWeekdayRow (L25-49) para seleção de dias ISO e RuleStepper (L78-120) com clamping inteiro. |
| `packages/client/ui-schedule/src/client/catalog-source.ts` | codigo | `apps/p2/` | [199L] Fábrica createCatalogSource (L86-199) expondo HostObservable do catálogo com coalescência em microtask, fencing por epoch e retainCreated. |
| `packages/client/ui-schedule/src/client/clear-ended.ts` | codigo | `apps/p2/` | [45L] Helper createClearEnded (L32-45) que invoca removeInactive com tratamento de falha e atualização autoritativa via refresh. |
| `packages/client/ui-schedule/src/client/definition.ts` | codigo | `apps/p2/` | [53L] Define SCHEDULE\_TASK\_ID (L14), scheduleTaskDefinition (L34-41) e scheduleTaskParams (L48-53) para abas scheduleTask na sidebar direita. |
| `packages/client/ui-schedule/src/client/editor-store.ts` | codigo | `apps/p2/` | [41L] Store createEditorStore (L34-39) preservando rascunhos não salvos de regras (EditorDraft) entre navegações. |
| `packages/client/ui-schedule/src/client/editor-timing.ts` | codigo | `apps/p2/` | [203L] Conversores rruleFromDraft (L71-106), timingFromRecord (L113-181) e timingFromDraft (L189-203) entre controles guiados e RRULE/Cron. |
| `packages/client/ui-schedule/src/client/frequency-locales.ts` | codigo | `apps/p2/` | [523L] Dicionários compartilhados de frequência, cron e tempo relativo em 8 idiomas (frequencyZh L15-75 a frequencyPt L462-523). |
| `packages/client/ui-schedule/src/client/index.ts` | codigo | `apps/p2/` | [300L] Plugin Cordis browser apply (L107-300) registrando slots de catálogo, abas, página TaskManagerPage, cartão schedule\_create e marcações. |
| `packages/client/ui-schedule/src/client/locales.ts` | codigo | `apps/p2/` | [179L] Dicionários do namespace schedule.catalog (NS L8) em 8 idiomas (zh L11-29 a pt L161-179) compondo frequency\*. |
| `packages/client/ui-schedule/src/client/recent-time-zones.ts` | codigo | `apps/p2/` | [46L] Persistência em localStorage de até 5 fusos IANA recentes via loadRecentTimeZones (L16-28) e rememberTimeZone (L36-46). |
| `packages/client/ui-schedule/src/client/recommendation-locales.ts` | codigo | `apps/p2/` | [297L] Textos e prompts de 8 tarefas recomendadas em 8 idiomas (recommendationEn L5-38 a recommendationPt L263-297). |
| `packages/client/ui-schedule/src/client/relative-clock.ts` | codigo | `apps/p2/` | [51L] Hook useRelativeClock (L38-51) com intervalo de 30s (RELATIVE\_CLOCK\_PERIOD\_MS L11) e timeout limitado para wakeAt. |
| `packages/client/ui-schedule/src/client/schedule-create-card.ts` | codigo | `apps/p2/` | [156L] Modelagem pura narrowScheduleRecord (L79-125) e scheduleCreateCardModel (L143-156) para cartões schedule\_create no transcript. |
| `packages/client/ui-schedule/src/client/schedule-format.ts` | codigo | `apps/p2/` | [513L] Formatadores formatScheduleFrequency (L257-335), zoneChoices (L207-222), formatScheduleRelative (L482-497) e orderScheduleRecords (L505-513). |
| `packages/client/ui-schedule/src/client/schedule-turn.ts` | codigo | `apps/p2/` | [173L] Definição scheduleTurnDefinition (L128-173) e seletor selectScheduleTasks (L89-95) acumulando criações schedule\_create por turno. |
| `packages/client/ui-schedule/src/client/session-link.ts` | codigo | `apps/p2/` | [27L] Função sessionLinkState (L21-27) determinando disponibilidade, carregamento ou arquivamento da sessão vinculada à tarefa. |
| `packages/client/ui-schedule/src/client/session-schedule-state.ts` | codigo | `apps/p2/` | [79L] Seletores selectSessionScheduleFacts (L42-51) e useSessionScheduleFacts (L72-79) projetando tarefas ativas da sessão com igualdade estrutural. |
| `packages/client/ui-schedule/src/client/task-cron.ts` | codigo | `apps/p2/` | [329L] Parser parseCronExpression (L98-115) e gerador de descrições localizadas cronPreview (L325-329) para expressões cron Vixie de 5 campos. |
| `packages/client/ui-schedule/src/client/task-manager-locales.ts` | codigo | `apps/p2/` | [1306L] Dicionários do namespace schedule.manager em 8 idiomas (en L10-170 a pt L1147-1306) compondo frequency\* e recommendation\*. |
| `packages/client/ui-schedule/src/client/task-record.ts` | codigo | `apps/p2/` | [58L] Utilitários taskNextRunAt (L10-14), taskSessionId (L20-22), ruleFields (L28-31) e hostFrequencyKind (L37-58) para registros Schedule. |
| `packages/client/ui-schedule/src/client/task-tab-bindings.ts` | codigo | `apps/p2/` | [223L] Classe TaskTabBindings (L170-223) persistindo vínculo aba-tarefa em localStorage por sessão com poda de abas fechadas. |
| `packages/client/ui-schedule/src/client/task-tab-target.ts` | codigo | `apps/p2/` | [60L] Hook useTaskTabTarget (L43-60) resolvendo o alvo da aba de tarefa via parâmetros de navegação ou recuperação TaskTabBindings. |
| `packages/client/ui-schedule/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações de módulo TypeScript para arquivos \*.module.css e \*.css (L1-6). |
| `packages/client/ui-schedule/src/index.ts` | codigo | `apps/p2/` | [7L] Stub node-side exportando apply (L7) vazio para endereçabilidade do plugin pelo loader. |
| `packages/client/ui-schedule/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [950L] Testes Vitest do plugin browser/node ui-schedule e ações RPC. |
| `packages/client/ui-schedule/tests/catalog-source.client.spec.ts` | teste | `apps/p2/` | [575L] Testes do source reativo de catálogo e exclusões concorrentes. |
| `packages/client/ui-schedule/tests/clear-ended.client.spec.ts` | teste | `apps/p2/` | [74L] Testes de limpeza em lote de tarefas encerradas. |
| `packages/client/ui-schedule/tests/definition.client.spec.ts` | teste | `apps/p2/` | [18L] Testes de definição e registro da aba de tarefa. |
| `packages/client/ui-schedule/tests/delete-toast.client.spec.tsx` | teste | `apps/p2/` | [103L] Testes do store e banner toast de exclusão. |
| `packages/client/ui-schedule/tests/delivery-history.client.spec.tsx` | teste | `apps/p2/` | [503L] Testes de paginação, fuso e expansão no histórico. |
| `packages/client/ui-schedule/tests/host-task-editor.client.spec.tsx` | teste | `apps/p2/` | [1697L] Testes de edição, conflitos, RRULE/Cron e fusos horários. |
| `packages/client/ui-schedule/tests/new-session-limit.client.spec.tsx` | teste | `apps/p2/` | [46L] Testes de leitura e retry do limite por sessão. |
| `packages/client/ui-schedule/tests/recent-time-zones.client.spec.ts` | teste | `apps/p2/` | [46L] Testes de persistência LRU de fusos recentes. |
| `packages/client/ui-schedule/tests/schedule-catalog-action.client.spec.tsx` | teste | `apps/p2/` | [701L] Testes do botão e popover ancorado de agendamentos. |
| `packages/client/ui-schedule/tests/schedule-create-card.client.spec.tsx` | teste | `apps/p2/` | [317L] Testes do card inline de criação schedule\_create. |
| `packages/client/ui-schedule/tests/schedule-format.client.spec.ts` | teste | `apps/p2/` | [382L] Testes de formatação de datas, frequências e fusos. |
| `packages/client/ui-schedule/tests/schedule-task-tab.client.spec.tsx` | teste | `apps/p2/` | [571L] Testes de ciclo, restauração e binding da aba lateral. |
| `packages/client/ui-schedule/tests/schedule-turn-card.client.spec.tsx` | teste | `apps/p2/` | [671L] Testes do reducer de turno e card ScheduleTurnCard. |
| `packages/client/ui-schedule/tests/session-link.client.spec.ts` | teste | `apps/p2/` | [40L] Testes de disponibilidade e arquivamento da sessão vinculada. |
| `packages/client/ui-schedule/tests/session-schedule-hover.client.spec.tsx` | teste | `apps/p2/` | [224L] Testes do card hover com resumo de agendamentos. |
| `packages/client/ui-schedule/tests/session-schedule-mark.client.spec.tsx` | teste | `apps/p2/` | [137L] Testes do indicador lateral de tarefas ativas por sessão. |
| `packages/client/ui-schedule/tests/session-schedule-shared.client.spec.tsx` | teste | `apps/p2/` | [108L] Testes de memoização do seletor compartilhado de catálogo. |
| `packages/client/ui-schedule/tests/session-schedule-state.client.spec.ts` | teste | `apps/p2/` | [113L] Testes da projeção pura de tarefas por sessão. |
| `packages/client/ui-schedule/tests/task-cron.client.spec.ts` | teste | `apps/p2/` | [192L] Testes do parser Vixie cron e descrições localizadas. |
| `packages/client/ui-schedule/tests/task-manager-page.client.spec.tsx` | teste | `apps/p2/` | [2574L] Testes da página gerenciadora, abas, filtros e pickers. |
| `packages/client/ui-schedule/tests/task-menu.client.spec.tsx` | teste | `apps/p2/` | [474L] Testes JSDOM de foco e teclado do TaskMenu. |
| `packages/client/ui-schedule/tests/task-tab-bindings.client.spec.ts` | teste | `apps/p2/` | [188L] Testes JSDOM de bindings persistidos em TaskTabBindings. |
| `packages/client/ui-schedule/tests/timing-pickers.client.spec.tsx` | teste | `apps/p2/` | [104L] Testes JSDOM dos seletores ClockPicker e DatePicker. |
| `packages/client/ui-schedule/tests/zone-fixture.ts` | teste | `apps/p2/` | [77L] Fixture de fuso horário com zoneDifferingFrom e pinSystemZone. |
| `packages/client/ui-schedule/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente ui-schedule (L1-3). |
| `packages/client/ui-secret-mask/src/client/SecretText.module.css` | codigo | `apps/p2/` | [64L] Estilos de .secret, .mask com SVG de asterisco e .toggle alinhados sem reflow (L5-64). |
| `packages/client/ui-secret-mask/src/client/SecretText.tsx` | codigo | `apps/p2/` | [68L] Componente SecretText que exibe valor mascarado e alterna revelação por estado revealedRaw (L48-68). |
| `packages/client/ui-secret-mask/src/client/credential-formats.ts` | codigo | `apps/p2/` | [100L] Catálogo CREDENTIAL\_FORMATS e bitmasks ASCII para chaves, JWTs, blocos PEM e URLs (L10-100). |
| `packages/client/ui-secret-mask/src/client/credential-masks.ts` | codigo | `apps/p2/` | [127L] Classe CredentialMasks que fatia asteriscos preservando prefixo de 8 chars, cabeçalhos PEM e code points (L14-127). |
| `packages/client/ui-secret-mask/src/client/credential-scanner.ts` | codigo | `apps/p2/` | [358L] Scanner linear sem backtracking CredentialScanner com memoização em Int32Array e fusão de sobreposições (L54-358). |
| `packages/client/ui-secret-mask/src/client/format-tables.ts` | codigo | `apps/p2/` | [113L] Fábrica formatTables que pré-computa tabelas tipadas, overlaps de sufixos e alternância prefixSource (L36-113). |
| `packages/client/ui-secret-mask/src/client/index.ts` | codigo | `apps/p2/` | [33L] Plugin cliente apply que registra dicionários, createSecretRule e SecretText no slot de texto do usuário (L27-33). |
| `packages/client/ui-secret-mask/src/client/locales.ts` | codigo | `apps/p2/` | [64L] Dicionários i18n do namespace secretMask em oito idiomas para secret.reveal e secret.hide (L6-64). |
| `packages/client/ui-secret-mask/src/client/secret-rule.ts` | codigo | `apps/p2/` | [36L] Fábrica createSecretRule que instancia UserTextRule&lt;'secret'&gt; com CredentialScanner sem depender de Facts (L28-36). |
| `packages/client/ui-secret-mask/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript de módulos CSS para ui-secret-mask (L1-6). |
| `packages/client/ui-secret-mask/src/index.ts` | codigo | `apps/p2/` | [9L] Entrada Node vazia apply() para registro do plugin no Loader sem ação no Host (L9). |
| `packages/client/ui-secret-mask/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [50L] Testes de registro e descarte Cordis do ui-secret-mask. |
| `packages/client/ui-secret-mask/tests/regex-oracle.client.ts` | teste | `apps/p2/` | [119L] Oráculo regexSecretRule usado para validar equivalência do scanner. |
| `packages/client/ui-secret-mask/tests/secret-rule-equivalence.client.spec.ts` | teste | `apps/p2/` | [102L] Testes de equivalência determinística contra o oráculo regexSecretRule. |
| `packages/client/ui-secret-mask/tests/secret-rule.client.spec.ts` | teste | `apps/p2/` | [245L] Testes de reconhecimento, mascaramento e memoização de createSecretRule. |
| `packages/client/ui-secret-mask/tests/secret-text.client.spec.tsx` | teste | `apps/p2/` | [59L] Testes JSDOM de exibição e alternância de SecretText. |
| `packages/client/ui-secret-mask/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente ui-secret-mask (L1-3). |
| `packages/client/ui-session-panel/src/client/EnvironmentSection.tsx` | codigo | `apps/p2/plugins/sessions/SessionSheet.tsx` | [14L] Componente EnvironmentSection que encaminha o slot conversation.session.panel.environment.row com presentation e dismissOverlay (L12-14). |
| `packages/client/ui-session-panel/src/client/PanelDetails.module.css` | codigo | `apps/p2/` | [66L] Estilos de PanelDetails em HoverCard escura com truncamento de 6 linhas e fatos tabulares (L5-66). |
| `packages/client/ui-session-panel/src/client/PanelDetails.tsx` | codigo | `apps/p2/` | [53L] Factory PanelDetails que renderiza título, linhas secundárias, StateDot de status e fatos tokens/duration (L25-53). |
| `packages/client/ui-session-panel/src/client/PanelFold.tsx` | codigo | `apps/p2/` | [30L] Factory PanelFold que renderiza botão expansível de recolhimento com chevron para listas do painel (L19-30). |
| `packages/client/ui-session-panel/src/client/ProjectRow.module.css` | codigo | `apps/p2/` | [41L] Estilos flex de .folder que ocultam o separador · quando .parent quebra linha (L7-41). |
| `packages/client/ui-session-panel/src/client/ProjectRow.tsx` | codigo | `apps/p2/plugins/sessions/SessionSheet.tsx` | [51L] Componente ProjectRow que resolve diretório de trabalho da sessão, abrevia home (~) e abre menu contextual (L21-51). |
| `packages/client/ui-session-panel/src/client/SessionPanel.module.css` | codigo | `apps/p2/src/web/SidePanel.tsx` | [536L] Folha CSS de SessionPanel com @property de dockProbe, animações de entrada/saída e regras \[data-session-panel-row\] (L12-536). |
| `packages/client/ui-session-panel/src/client/SessionPanel.tsx` | codigo | `apps/p2/src/web/SidePanel.tsx` | [309L] Componente SessionPanel com probe CSS de docking, descarte de overlay, retorno de foco e reordenação DnD (L230-309). |
| `packages/client/ui-session-panel/src/client/SessionPanelToggle.module.css` | codigo | `apps/p2/` | [60L] Estilos do botão SessionPanelToggle com estado expandido, desabilitado e pontos indicadores de 6px (L4-60). |
| `packages/client/ui-session-panel/src/client/SessionPanelToggle.tsx` | codigo | `apps/p2/plugins/sessions/web.tsx` | [49L] Botão SessionPanelToggle no cabeçalho da sessão que alterna docking/overlay e exibe indicadores inline (L17-49). |
| `packages/client/ui-session-panel/src/client/element-ids.ts` | codigo | `apps/p2/` | [20L] Helpers panelElementId e toggleElementId que geram IDs DOM ligando toggle e painel da sessão (L9-20). |
| `packages/client/ui-session-panel/src/client/index.ts` | codigo | `apps/p2/src/web/SidePanel.tsx` | [110L] Plugin cliente apply que registra factories, toggle, SessionPanel, EnvironmentSection, ProjectRow e SessionPanelState (L49-110). |
| `packages/client/ui-session-panel/src/client/locales.ts` | codigo | `apps/p2/` | [95L] Dicionários i18n do namespace sessionPanel em oito idiomas para painel, toggle e diretório (L4-95). |
| `packages/client/ui-session-panel/src/client/sections.ts` | codigo | `apps/p2/plugins/sessions/sidebar/model.ts` | [126L] Projeção sectionSource, projectSections e orderSections mantendo environment fixo e ordem em localStorage (L22-126). |
| `packages/client/ui-session-panel/src/client/slots.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [242L] Declarações de SlotMap, SlotFactoryMap e interfaces de props para painel, toggle, fold, detalhes e linhas (L15-242). |
| `packages/client/ui-session-panel/src/client/visibility.ts` | codigo | `apps/p2/src/web/session-panels.ts` | [188L] Gerenciador SessionPanelState e presentationOf com ResizeObserver em dockProbe, pinned e ciclo de overlay (L19-188). |
| `packages/client/ui-session-panel/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declarações TypeScript de CSS modules para ui-session-panel (L1-4). |
| `packages/client/ui-session-panel/src/index.ts` | codigo | `apps/p2/` | [9L] Entrada Node vazia apply() para expor ui-session-panel no Loader sem lógica no Host (L9). |
| `packages/client/ui-session-panel/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [161L] Testes do registro de slots e descarte de ui-session-panel. |
| `packages/client/ui-session-panel/tests/components.client.spec.tsx` | teste | `apps/p2/` | [821L] Testes JSDOM dos componentes, movimento e DnD de ui-session-panel. |
| `packages/client/ui-session-panel/tests/section-order.client.spec.ts` | teste | `apps/p2/` | [126L] Testes JSDOM de ordenação persistida em sectionSource. |
| `packages/client/ui-session-panel/tests/sections.client.spec.ts` | teste | `apps/p2/` | [77L] Testes unitários de projectSections e orderSections. |
| `packages/client/ui-session-panel/tests/session-panel-styles.client.spec.ts` | teste | `apps/p2/` | [256L] Testes de geometria CSS e linhas em SessionPanel. |
| `packages/client/ui-session-panel/tests/visibility.client.spec.ts` | teste | `apps/p2/` | [263L] Testes JSDOM de SessionPanelState, probes e presentationOf. |
| `packages/client/ui-session-panel/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente ui-session-panel (L1-3). |
| `packages/client/ui-session-status/src/client/acknowledge.ts` | codigo | `apps/p2/plugins/sessions/web.tsx` | [103L] Função installReadingAcknowledgements que confirma leitura via rAF e RPC após chegada do turn/end na mainView focada (L18-103). |
| `packages/client/ui-session-status/src/client/index.ts` | codigo | `apps/p2/plugins/sessions/web.tsx` | [24L] Plugin cliente apply que instancia UiSessionStatus, expõe o hook root useSessionStatus e instala leitura em installReading (L20-24). |
| `packages/client/ui-session-status/src/client/model.ts` | codigo | `apps/p2/plugins/search/contract.ts` | [73L] Modelo SessionReadModel com SnapshotStore síncrono que projeta baseline/deltas e envia RPCs mark/acknowledge (L15-73). |
| `packages/client/ui-session-status/src/client/read.ts` | codigo | `apps/p2/plugins/search/contract.ts` | [62L] Função installReading que abre stream RemoteSnapshotStream sob sessionStatus/follow descartando frames obsoletos (L24-62). |
| `packages/client/ui-session-status/src/client/status.ts` | codigo | `apps/p2/plugins/sessions/web.tsx` | [236L] Serviço UiSessionStatus que consolida running, pendingInteraction, completionUnread e completionFailed (L53-201). |
| `packages/client/ui-session-status/src/feed.ts` | codigo | `apps/p2/plugins/status/server.ts` | [58L] Fila assíncrona SessionReadFollower baseada em Deque e AbortController para transmitir updates ordenados por seguidor (L8-58). |
| `packages/client/ui-session-status/src/index.ts` | codigo | `apps/p2/plugins/search/server.ts` | [146L] Serviço Host SessionStatusService com mapa em memória de leitura por turn/end e RPCs @Remote mark e follow (L25-144). |
| `packages/client/ui-session-status/src/spec.ts` | codigo | `apps/p2/plugins/search/contract.ts` | [5L] Define SessionReadRecord sem sessionId para armazenamento por sessão (L5). |
| `packages/client/ui-session-status/src/types.ts` | codigo | `apps/p2/plugins/search/contract.ts` | [32L] Define SessionReadState, SessionReadAction, SessionReadFrame e RemoteErrorDetailsMap para leitura remota (L5-32). |
| `packages/client/ui-session-status/tests/access.client.spec.ts` | teste | `apps/p2/` | [157L] Testa abertura, revogação e dreno do stream sessionStatus/follow. |
| `packages/client/ui-session-status/tests/acknowledge.client.spec.ts` | teste | `apps/p2/` | [291L] Testa installReadingAcknowledgements com foco, visibilidade, rAF e manualUnread. |
| `packages/client/ui-session-status/tests/consumer-lifecycle.client.spec.tsx` | teste | `apps/p2/` | [42L] Testa ciclo de vida dos consumidores do hook useSessionStatus. |
| `packages/client/ui-session-status/tests/model.client.spec.ts` | teste | `apps/p2/` | [87L] Testa SessionReadModel em baselines, marcações concorrentes e falhas remotas. |
| `packages/client/ui-session-status/tests/status-controller.client.spec.ts` | teste | `apps/p2/` | [161L] Testa integração entre controlador, interações pendentes e sessionStatus/follow. |
| `packages/client/ui-session-status/tests/status-view.client.spec.ts` | teste | `apps/p2/` | [109L] Testa UiSessionStatus ocultando lembretes naturais na sessão focada aberta. |
| `packages/client/ui-session-status/tests/status.client.spec.ts` | teste | `apps/p2/` | [300L] Testa tabela reativa UiSessionStatus em eventos, interações e descarte. |
| `packages/client/ui-session-status/tests/status.host.spec.ts` | teste | `apps/p2/` | [345L] Testa SessionStatusService no Host: baseline, acesso, cold stat e reload. |
| `packages/client/ui-session-status/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura build tsdown via clientBundle com hostPhase (L1-3). |
| `packages/client/ui-session/src/client/index.ts` | codigo | `apps/p2/src/runtime/web.tsx` | [651L] Serviço Cordis UiSession que adapta bindings de sessão, provide, interações pendentes e whenAccess para slots (L271-640). |
| `packages/client/ui-session/src/client/session-provider.tsx` | codigo | `apps/p2/src/runtime/web.tsx` | [19L] Função renderSessionArea que renderiza o ramo empty ou os filhos conforme binding.key (L13-19). |
| `packages/client/ui-session/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada Node inerte apply() do plugin ui-session para descoberta no Loader (L4). |
| `packages/client/ui-session/tests/ui-session.client.spec.ts` | teste | `apps/p2/` | [700L] Testes unitários de bindings, fontes e interações em UiSession. |
| `packages/client/ui-session/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente ui-session (L1-3). |
| `packages/client/ui-settings-account/src/client/AccountAvatar.module.css` | codigo | `apps/p2/` | [1L] Estilo CSS do avatar circular de conta (L1). |
| `packages/client/ui-settings-account/src/client/AccountAvatar.tsx` | codigo | `apps/p2/` | [19L] Componente AccountAvatar exibindo imagem carregada ou ícone padrão em falha (L11-19). |
| `packages/client/ui-settings-account/src/client/AccountMenu.module.css` | codigo | `apps/p2/` | [30L] Estilos CSS do lançador de conta na barra lateral (L1-30). |
| `packages/client/ui-settings-account/src/client/AccountMenu.tsx` | codigo | `apps/p2/plugins/devices/web.tsx` | [89L] Menu AccountMenu na sidebar com login, feedback, configurações e confirmação de logout (L22-89). |
| `packages/client/ui-settings-account/src/client/AccountNotices.module.css` | codigo | `apps/p2/` | [2L] Alinhamento de margem para notificações acima do launcher (L1-2). |
| `packages/client/ui-settings-account/src/client/AccountNotices.tsx` | codigo | `apps/p2/` | [21L] Componente AccountNotices ativando slot settings.launcher.notifications quando logado fora do onboarding (L15-21). |
| `packages/client/ui-settings-account/src/client/AccountOnboarding.tsx` | codigo | `apps/p2/` | [18L] Componente AccountOnboarding adaptando SignInDialog para o slot settings.models.sign-in (L9-18). |
| `packages/client/ui-settings-account/src/client/AccountPlatformHost.tsx` | codigo | `apps/p2/` | [33L] Slot shell.overlay AccountPlatformHost renderizando PlatformOverlay para páginas nativas (L27-33). |
| `packages/client/ui-settings-account/src/client/AccountQuotaNotice.tsx` | codigo | `apps/p2/` | [81L] Componente AccountQuotaNotice exibindo modal de recarga ou toast fallback ao esgotar cota (L29-81). |
| `packages/client/ui-settings-account/src/client/AccountSection.module.css` | codigo | `apps/p2/` | [224L] Folha de estilos CSS da seção AccountSection (L1-224). |
| `packages/client/ui-settings-account/src/client/AccountSection.tsx` | codigo | `apps/p2/plugins/login/web.tsx` | [218L] Seção AccountSection exibindo identidade, carteiras de saldo/bônus e links Platform (L85-218). |
| `packages/client/ui-settings-account/src/client/DesktopOnboarding.module.css` | codigo | `apps/p2/` | [352L] Estilos CSS do fluxo de onboarding Desktop com gradientes e animações (L1-352). |
| `packages/client/ui-settings-account/src/client/DesktopOnboarding.tsx` | codigo | `apps/p2/` | [125L] Componente DesktopOnboarding coordenando 4 etapas, transições, recarga nativa e telemetria (L28-125). |
| `packages/client/ui-settings-account/src/client/DesktopOnboardingEntry.tsx` | codigo | `apps/p2/` | [64L] Wrapper DesktopOnboardingEntry conectando hooks do overlay à ponte nativa dshOnboarding (L25-64). |
| `packages/client/ui-settings-account/src/client/LogoutIcon.tsx` | codigo | `apps/p2/` | [9L] Ícone SVG inline LogoutIcon usado no menu da conta (L5-9). |
| `packages/client/ui-settings-account/src/client/OnboardingConfirmation.tsx` | codigo | `apps/p2/` | [35L] Diálogo modal OnboardingConfirmation para confirmar pulo de crédito ou configuração (L10-35). |
| `packages/client/ui-settings-account/src/client/OnboardingCreditStep.tsx` | codigo | `apps/p2/` | [34L] Etapa OnboardingCreditStep apresentando saldo inicial e ação de recarga ou avanço (L13-34). |
| `packages/client/ui-settings-account/src/client/OnboardingIllustration.tsx` | codigo | `apps/p2/` | [10L] Componente OnboardingIllustration alternando imagens webp conforme tema claro ou escuro (L5-10). |
| `packages/client/ui-settings-account/src/client/OnboardingProcessStep.tsx` | codigo | `apps/p2/` | [55L] Etapa radiogroup OnboardingProcessStep para seleção de detalhe compact/standard/detailed com setas (L18-55). |
| `packages/client/ui-settings-account/src/client/OnboardingPurposeStep.tsx` | codigo | `apps/p2/` | [65L] Etapa OnboardingPurposeStep para seleção múltipla office/development e animação de ícones (L12-65). |
| `packages/client/ui-settings-account/src/client/OnboardingSurface.module.css` | codigo | `apps/p2/` | [48L] Estilos CSS do portal OnboardingSurface e animação de saída (L1-48). |
| `packages/client/ui-settings-account/src/client/OnboardingSurface.tsx` | codigo | `apps/p2/` | [42L] Portal OnboardingSurface tornando #root inerte e oculto durante o onboarding Desktop (L16-42). |
| `packages/client/ui-settings-account/src/client/OnboardingWelcomeStep.tsx` | codigo | `apps/p2/` | [28L] Etapa inicial OnboardingWelcomeStep do wizard de boas-vindas Desktop (L13-28). |
| `packages/client/ui-settings-account/src/client/PlatformOverlay.module.css` | codigo | `apps/p2/` | [120L] Estilos CSS do overlay nativo PlatformOverlay e spinner (L1-120). |
| `packages/client/ui-settings-account/src/client/PlatformOverlay.tsx` | codigo | `apps/p2/` | [88L] Componente PlatformOverlay gerenciando WebContentsView nativo, ResizeObserver e foco inerte (L20-88). |
| `packages/client/ui-settings-account/src/client/SignInDialog.module.css` | codigo | `apps/p2/` | [20L] Estilos CSS para os diálogos SignInDialog e SignOutDialog (L1-20). |
| `packages/client/ui-settings-account/src/client/SignInDialog.tsx` | codigo | `apps/p2/plugins/login/web.tsx` | [89L] Diálogo modal SignInDialog conduzindo login OAuth via navegador, cópia de link e fallback API Key (L11-89). |
| `packages/client/ui-settings-account/src/client/SignOutDialog.tsx` | codigo | `apps/p2/plugins/devices/web.tsx` | [41L] Diálogo SignOutDialog alertando sobre tarefas ativas antes de confirmar saída da conta (L8-41). |
| `packages/client/ui-settings-account/src/client/account-avatar.ts` | codigo | `apps/p2/` | [92L] Classe AccountAvatarLoader gerenciando pré-carregamento compartilhado de HTMLImageElement sem referrer (L12-92). |
| `packages/client/ui-settings-account/src/client/account-refresh.ts` | codigo | `apps/p2/` | [15L] Helper refreshAfterReturn serializando nova leitura de conta após retorno de página externa (L9-15). |
| `packages/client/ui-settings-account/src/client/account-ui.ts` | codigo | `apps/p2/` | [49L] Declara serviço Cordis AccountUi, eventos account-ui/\* e slot settings.launcher.notifications (L11-49). |
| `packages/client/ui-settings-account/src/client/authorize-url.ts` | codigo | `apps/p2/` | [14L] Helper authorizeUrlWithTheme anexando parâmetro query theme à URL de login Platform (L10-14). |
| `packages/client/ui-settings-account/src/client/browser-login.ts` | codigo | `apps/p2/plugins/login/web.tsx` | [76L] Classe BrowserLogin pré-abrindo aba about:blank e sincronizando navegação ou fechamento pela stream (L5-76). |
| `packages/client/ui-settings-account/src/client/client-metadata.ts` | codigo | `apps/p2/` | [24L] Constrói metadados AccountClientMetadata com DSH\_CLIENT\_VERSION, locale e fuso horário (L16-24). |
| `packages/client/ui-settings-account/src/client/contact-url.ts` | codigo | `apps/p2/` | [40L] Construtor contactUrl montando URL de questionário Feishu com uid, versão e resolução sem segredos (L11-40). |
| `packages/client/ui-settings-account/src/client/formatBalance.ts` | codigo | `apps/p2/` | [21L] Formata saldos decimais via big.js com agrupamento e regra sub-centavo (L10-21). |
| `packages/client/ui-settings-account/src/client/index.ts` | codigo | `apps/p2/plugins/login/web.tsx` | [339L] Plugin cliente de conta integrando stream account/watch, RPCs OAuth, PlatformOverlay e onboarding Desktop (L48-339). |
| `packages/client/ui-settings-account/src/client/locales.ts` | codigo | `apps/p2/` | [300L] Dicionários i18n da conta em 8 idiomas (en, zh, ja, es, fr, de, ru, pt) (L5-300). |
| `packages/client/ui-settings-account/src/client/locales/onboarding.ts` | codigo | `apps/p2/` | [343L] Dicionários i18n do onboarding Desktop em 8 idiomas (L2-343). |
| `packages/client/ui-settings-account/src/client/onboarding-balance.ts` | codigo | `apps/p2/` | [12L] Verifica saldo positivo nas carteiras compradas e bônus em hasOnboardingCredit (L10-12). |
| `packages/client/ui-settings-account/src/client/onboarding-contract.ts` | codigo | `apps/p2/` | [37L] Define contratos e tipos DesktopOnboardingState, OnboardingChange e DesktopOnboardingProps (L9-37). |
| `packages/client/ui-settings-account/src/client/onboarding-credentials.ts` | codigo | `apps/p2/` | [13L] Lê presença de API key via ponte global dshOnboarding.hasApiKey (L7-13). |
| `packages/client/ui-settings-account/src/client/onboarding-state.ts` | codigo | `apps/p2/` | [246L] Controlador DesktopOnboardingController persistindo progresso resumível e aplicando preferências ui-chat/developerTools (L16-246). |
| `packages/client/ui-settings-account/src/client/overlay-inert.ts` | codigo | `apps/p2/` | [23L] Controle por contagem de referências acquireOverlayInert sobre element.inert (L9-23). |
| `packages/client/ui-settings-account/src/client/platform-pages.ts` | codigo | `apps/p2/` | [95L] Canal createPlatformPages gerenciando reivindicação única e ciclo de vida do WebContentsView nativo (L57-95). |
| `packages/client/ui-settings-account/src/contact-config.ts` | codigo | `apps/p2/` | [19L] Schema ContactConfig validando URL HTTPS do formulário Feishu e origem (L5-19). |
| `packages/client/ui-settings-account/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para módulos CSS (L1-6). |
| `packages/client/ui-settings-account/src/index.ts` | codigo | `apps/p2/` | [53L] Plugin Host ui-settings-account configurando schema volátil e injetando \_\_DSH\_CONTACT\_CONFIG\_\_ no HTML (L27-53). |
| `packages/client/ui-settings-account/src/onboarding-settings.ts` | codigo | `apps/p2/` | [43L] Schema Schemastery OnboardingSettingsFields e tipos de progresso do onboarding Desktop (L5-43). |
| `packages/client/ui-settings-account/tests/access-revocation.client.spec.ts` | teste | `apps/p2/` | [321L] Testa revogação e restauração de superfícies em account/watch. |
| `packages/client/ui-settings-account/tests/account-avatar.client.spec.ts` | teste | `apps/p2/` | [114L] Testa cache, retry e descarte de AccountAvatarLoader. |
| `packages/client/ui-settings-account/tests/account-menu-styles.client.spec.ts` | teste | `apps/p2/` | [18L] Valida regras CSS de altura do AccountMenu. |
| `packages/client/ui-settings-account/tests/account-refresh.client.spec.ts` | teste | `apps/p2/` | [24L] Testa refreshAfterReturn após retorno de consulta anterior. |
| `packages/client/ui-settings-account/tests/account.client.spec.tsx` | teste | `apps/p2/` | [761L] Testa AccountSection, AccountMenu, PlatformHost e toasts localizados. |
| `packages/client/ui-settings-account/tests/apply.client.spec.ts` | teste | `apps/p2/` | [680L] Testa integração do plugin ui-settings-account em web e desktop. |
| `packages/client/ui-settings-account/tests/browser-login.client.spec.ts` | teste | `apps/p2/` | [99L] Testa BrowserLogin com aba pré-aberta e limpeza em erro. |
| `packages/client/ui-settings-account/tests/client-metadata.client.spec.ts` | teste | `apps/p2/` | [28L] Testa accountClientMetadata com offset UTC e DSH\_CLIENT\_VERSION. |
| `packages/client/ui-settings-account/tests/config.client.spec.ts` | teste | `apps/p2/` | [38L] Testa injeção de ContactConfig no webserver e settings.configure. |
| `packages/client/ui-settings-account/tests/contact-url.client.spec.ts` | teste | `apps/p2/` | [91L] Testa montagem e sanitização da URL Feishu em contactUrl. |
| `packages/client/ui-settings-account/tests/desktop-onboarding-entry.client.spec.tsx` | teste | `apps/p2/` | [190L] Testa DesktopOnboardingEntry bloqueando root e ocultando notificações. |
| `packages/client/ui-settings-account/tests/desktop-onboarding.client.spec.tsx` | teste | `apps/p2/` | [371L] Testa fluxo multi-etapas e telemetria de DesktopOnboarding. |
| `packages/client/ui-settings-account/tests/formatBalance.client.spec.ts` | teste | `apps/p2/` | [12L] Testa formatação monetária e notação científica em formatBalance. |
| `packages/client/ui-settings-account/tests/initialization.client.spec.ts` | teste | `apps/p2/` | [97L] Testa resiliência do stream account/watch após initializeDefaultModel falhar. |
| `packages/client/ui-settings-account/tests/onboarding-credentials.client.spec.ts` | teste | `apps/p2/` | [21L] Testa readOnboardingApiKeyPresence contra bridge dshOnboarding. |
| `packages/client/ui-settings-account/tests/onboarding-state.client.spec.ts` | teste | `apps/p2/` | [552L] Testa máquina de estados, retries e fila de DesktopOnboardingController. |
| `packages/client/ui-settings-account/tests/onboarding-surface.client.spec.tsx` | teste | `apps/p2/` | [105L] Testa portal e inert do #root em OnboardingSurface. |
| `packages/client/ui-settings-account/tests/onboarding.client.spec.tsx` | teste | `apps/p2/` | [56L] Testa passo AccountOnboarding com fallback para API key. |
| `packages/client/ui-settings-account/tests/platform-overlay-caption.client.spec.ts` | teste | `apps/p2/` | [24L] Verifica padding-top da barra Windows no CSS de PlatformOverlay. |
| `packages/client/ui-settings-account/tests/platform-pages.client.spec.ts` | teste | `apps/p2/` | [87L] Testa canal createPlatformPages, posse, release e teardown. |
| `packages/client/ui-settings-account/tests/quota-notice-hold.client.spec.tsx` | teste | `apps/p2/` | [384L] Testa interação entre AccountQuotaNotice, PlatformOverlay e hold na UI. |
| `packages/client/ui-settings-account/tests/quota-notice.client.spec.tsx` | teste | `apps/p2/` | [221L] Testa captura de cota de conta e fallback Toast em AccountQuotaNotice. |
| `packages/client/ui-settings-account/tests/sign-in-dialog.client.spec.tsx` | teste | `apps/p2/` | [214L] Testa SignInDialog com timeout, cancelamento, cópia e erro no-response. |
| `packages/client/ui-settings-account/tests/sign-out-dialog.client.spec.tsx` | teste | `apps/p2/` | [45L] Testa diálogo SignOutDialog com confirmação de tarefas ativas. |
| `packages/client/ui-settings-account/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura build clientBundle tsdown do pacote ui-settings-account (L1-3). |
| `packages/client/ui-settings-agent-loop/src/client/AgentLoopCard.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [41L] Componente React AgentLoopCard (L20-41) renderizando resumo ou SettingsValueField numérico para maxParallelToolCalls. |
| `packages/client/ui-settings-agent-loop/src/client/agent-loop-card-controller.ts` | codigo | `apps/p2/src/runtime/settings.ts` | [63L] Controlador AgentLoopCardController (L39-63) ligando SettingsFormModel ao namespace agent-loop (AGENT\_LOOP\_NS L13). |
| `packages/client/ui-settings-agent-loop/src/client/index.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [50L] Plugin browser apply (L42-50) registrando 8 locales e injetando AgentLoopCard em plugins.item via whileServed. |
| `packages/client/ui-settings-agent-loop/src/client/locales.ts` | codigo | `apps/p2/` | [146L] Define 8 dicionários de localização (en..pt L12-146) e helper formLabels (L48-50). |
| `packages/client/ui-settings-agent-loop/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript ambiente para módulos \*.module.css (L1-4). |
| `packages/client/ui-settings-agent-loop/src/index.ts` | codigo | `apps/p2/plugins/settings/server.ts` | [10L] Ponto de entrada host vazio apply() (L10) para descoberta do bundle client via package.json. |
| `packages/client/ui-settings-agent-loop/tests/apply.client.spec.ts` | teste | `apps/p2/` | [95L] Testa registro dinâmico e teardown de ui-settings-agent-loop. |
| `packages/client/ui-settings-agent-loop/tests/card.client.spec.tsx` | teste | `apps/p2/` | [66L] Testa resumo, edição, reset e estados de AgentLoopCard. |
| `packages/client/ui-settings-agent-loop/tests/controller.client.spec.ts` | teste | `apps/p2/` | [69L] Testa persistência e modo leitura em AgentLoopCardController. |
| `packages/client/ui-settings-agent-loop/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura build clientBundle tsdown do pacote ui-settings-agent-loop (L1-3). |
| `packages/client/ui-settings-general/src/client/CurrentVersionRow.module.css` | codigo | `apps/p2/` | [7L] Define estilos CSS da linha de versão atual (CurrentVersionRow L1-7). |
| `packages/client/ui-settings-general/src/client/CurrentVersionRow.tsx` | codigo | `apps/p2/` | [14L] Componente CurrentVersionRow (L10-14) exibindo process.env.DSH\_CLIENT\_VERSION quando presente. |
| `packages/client/ui-settings-general/src/client/DesktopChannelRow.module.css` | codigo | `apps/p2/` | [75L] Estilos CSS do seletor e spinner de DesktopChannelRow (L1-75). |
| `packages/client/ui-settings-general/src/client/DesktopChannelRow.tsx` | codigo | `apps/p2/` | [69L] Renderiza seletor de canal stable/nightly DesktopChannelRow (L20-47) e DesktopChannelToast (L61-69). |
| `packages/client/ui-settings-general/src/client/DesktopUpdateIndicator.module.css` | codigo | `apps/p2/` | [54L] Estilos CSS do indicador e badge de atualização Desktop (L1-54). |
| `packages/client/ui-settings-general/src/client/DesktopUpdateIndicator.tsx` | codigo | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [107L] Componentes DesktopUpdateIndicator (L62-87) e DesktopUpdateBadge (L96-107) exibindo fases de atualização Electron. |
| `packages/client/ui-settings-general/src/client/DeveloperToolsRow.module.css` | codigo | `apps/p2/` | [20L] Estilos CSS da linha DeveloperToolsRow (L1-20). |
| `packages/client/ui-settings-general/src/client/DeveloperToolsRow.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [37L] Componente DeveloperToolsRow (L19-37) alternando visualização de código com estado local de erro/busy. |
| `packages/client/ui-settings-general/src/client/GeneralSection.module.css` | codigo | `apps/p2/` | [12L] Estilos CSS da coluna GeneralSection removendo borda final (L1-12). |
| `packages/client/ui-settings-general/src/client/GeneralSection.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [20L] Componente GeneralSection (L14-20) renderizando itens do slot settings.general.item. |
| `packages/client/ui-settings-general/src/client/HostReleasePrompt.module.css` | codigo | `apps/p2/` | [60L] Estilos CSS da matriz de transição de versões em HostReleasePrompt (L1-60). |
| `packages/client/ui-settings-general/src/client/HostReleasePrompt.tsx` | codigo | `apps/p2/src/hosts/web/DevNotice.tsx` | [89L] Modal HostReleasePrompt (L61-89) exibindo delta versão/commit entre Host e página com opção de reload. |
| `packages/client/ui-settings-general/src/client/SettingsDocumentAction.module.css` | codigo | `apps/p2/` | [16L] Estilos CSS do botão e alerta de SettingsDocumentAction (L1-16). |
| `packages/client/ui-settings-general/src/client/SettingsDocumentAction.tsx` | codigo | `apps/p2/` | [51L] Botão SettingsDocumentAction (L29-51) para abrir arquivo de configuração local quando disponível. |
| `packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | codigo | `apps/p2/` | [356L] Estilos CSS responsivos do gatilho e modal SettingsRoot (L1-356). |
| `packages/client/ui-settings-general/src/client/SettingsRoot.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [284L] Shell SettingsRoot (L123-284) e SettingsPanel (L59-116) gerenciando modal, indicador de conexão e onboarding. |
| `packages/client/ui-settings-general/src/client/SettingsSectionView.tsx` | codigo | `apps/p2/src/web/SettingsNav.tsx` | [14L] Factory SettingsSectionView (L12-14) delegando renderização para o slot settings.section pelo id. |
| `packages/client/ui-settings-general/src/client/chrome.module.css` | codigo | `apps/p2/` | [7L] Estilos CSS para overflow do rótulo do botão de configurações (L1-7). |
| `packages/client/ui-settings-general/src/client/chrome.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [50L] Exporta TriggerContent (L22-29), HeaderContent (L36-38) e CloseLabel (L48-50) para chrome de configurações. |
| `packages/client/ui-settings-general/src/client/desktop-channel-source.ts` | codigo | `apps/p2/` | [92L] Classe DesktopChannelSource (L16-92) sincronizando bridge Electron de canal com escolha otimista e revisão. |
| `packages/client/ui-settings-general/src/client/desktop-update-source.ts` | codigo | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [52L] Classe DesktopUpdateSource (L6-52) assinando preload dshDesktop.updates e serializando ação open(). |
| `packages/client/ui-settings-general/src/client/index.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [289L] Plugin browser apply (L85-289) registrando shell de Settings, seção General, atalho Cmd+, e overlays. |
| `packages/client/ui-settings-general/src/client/locales.ts` | codigo | `apps/p2/` | [556L] Define 8 dicionários completos do namespace settings (zh..pt L4-556). |
| `packages/client/ui-settings-general/src/client/settings-document-store.ts` | codigo | `apps/p2/` | [100L] Store SettingsDocumentStore (L20-100) derivando hasDocument e disparando remote.settings.openSettingsDocument. |
| `packages/client/ui-settings-general/src/client/shell-contract.ts` | codigo | `apps/p2/src/web/SettingsNav.tsx` | [81L] Define contratos SettingsRootInjected (L41-58) e SettingsRootComponentProps (L66-81) sobre sidebar.settings. |
| `packages/client/ui-settings-general/src/client/shell-store.ts` | codigo | `apps/p2/src/web/SettingsNav.tsx` | [26L] Fábrica createSettingsShellStore (L16-26) mantendo estado open e activeId da janela de configurações. |
| `packages/client/ui-settings-general/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração TypeScript ambiente para \*.module.css e \*.css (L1-6). |
| `packages/client/ui-settings-general/src/index.ts` | codigo | `apps/p2/plugins/settings/server.ts` | [24L] Plugin host define Config com welcomeNoticeVersion volátil (L15-17) e oculta form automático (L22-24). |
| `packages/client/ui-settings-general/src/types.ts` | codigo | `apps/p2/` | [74L] Contratos TypeScript compartilhados DesktopUpdateBridge e DesktopChannelBridge para Electron (L4-74). |
| `packages/client/ui-settings-general/tests/apply.client.spec.ts` | teste | `apps/p2/` | [408L] Testes de integração de seats, locale, loopback e release |
| `packages/client/ui-settings-general/tests/components.client.spec.tsx` | teste | `apps/p2/` | [435L] Testes de componentes de atualização, canal, versão e ações |
| `packages/client/ui-settings-general/tests/config.host.spec.ts` | teste | `apps/p2/` | [18L] Testes de configuração host ao vivo para onboarding |
| `packages/client/ui-settings-general/tests/desktop-channel.client.spec.ts` | teste | `apps/p2/` | [170L] Testes da máquina de estado DesktopChannelSource sobre IPC |
| `packages/client/ui-settings-general/tests/desktop-update.client.spec.tsx` | teste | `apps/p2/` | [242L] Testes de DesktopUpdateSource e indicador na barra lateral |
| `packages/client/ui-settings-general/tests/section-icon.client.spec.tsx` | teste | `apps/p2/` | [83L] Testes do slot inline settings.section.icon e fallback |
| `packages/client/ui-settings-general/tests/section-view.client.spec.tsx` | teste | `apps/p2/` | [19L] Testes do componente factory SettingsSectionView |
| `packages/client/ui-settings-general/tests/settings-document-store.client.spec.ts` | teste | `apps/p2/` | [100L] Testes do controller SettingsDocumentStore sobre SettingsDescribeMirror |
| `packages/client/ui-settings-general/tests/settings-root-styles.client.spec.ts` | teste | `apps/p2/` | [11L] Teste de regra CSS da triggerRow em SettingsRoot |
| `packages/client/ui-settings-general/tests/settings-root.client.spec.tsx` | teste | `apps/p2/` | [585L] Testes do shell SettingsRoot, conexão, foco e onboarding |
| `packages/client/ui-settings-general/tests/shell.client.spec.ts` | teste | `apps/p2/` | [185L] Testes de registro do shell e cascata Cordis |
| `packages/client/ui-settings-general/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown chamando clientBundle para empacotar plugin cliente (L1-3). |
| `packages/client/ui-settings-models/src/client/ApiKeyInput.tsx` | codigo | `apps/p2/plugins/login/web.tsx` | [68L] Input ApiKeyInput (L29-68) com toggle de revelação em rascunhos e limpeza por Backspace/Delete em chaves salvas. |
| `packages/client/ui-settings-models/src/client/CustomProviderCard.tsx` | codigo | `apps/p2/plugins/models/model-config.ts` | [340L] Formulário CustomProviderCard (L110-340) que valida rota/URL/modelos, cria perfil adaptador-legado-ai com revisão otimista e salva chave. |
| `packages/client/ui-settings-models/src/client/DeepSeekModelsEditor.tsx` | codigo | `apps/p2/plugins/models/model-config.ts` | [256L] Editor DeepSeekModelsEditor (L143-256), parser parseCapacity/formatCapacity (L35-61) e validador validateDeepSeekModels (L86-115). |
| `packages/client/ui-settings-models/src/client/DeepSeekOnboardingDialog.module.css` | codigo | `apps/p2/` | [16L] Estilos CSS Module do diálogo de onboarding DeepSeek (L1-16). |
| `packages/client/ui-settings-models/src/client/DeepSeekOnboardingDialog.tsx` | codigo | `apps/p2/` | [142L] Diálogo DeepSeekOnboardingDialog (L61-142) que checa prontidão de provedor e reusa ProviderEditor só para credencial. |
| `packages/client/ui-settings-models/src/client/EditorFooter.tsx` | codigo | `apps/p2/` | [67L] Barra EditorFooter (L45-67) com ações Cancelar e Aplicar/Criar controladas pelo card dono. |
| `packages/client/ui-settings-models/src/client/ModelInputTypes.tsx` | codigo | `apps/p2/plugins/models/model-config.ts` | [61L] Seletor ModelInputTypes (L32-61) de modalidades text/image que impede lista vazia e limpa limites de imagem no DeepSeek. |
| `packages/client/ui-settings-models/src/client/ModelListEditor.tsx` | codigo | `apps/p2/plugins/login/web.tsx` | [457L] Editor ModelListEditor (L156-457) para modelos adaptador-legado-ai com descoberta de endpoint ao vivo e modal com busca fuzzy. |
| `packages/client/ui-settings-models/src/client/ModelReasoningEfforts.tsx` | codigo | `apps/p2/plugins/models/model-config.ts` | [272L] Editor ModelReasoningEfforts (L130-272) e validador validateReasoningEfforts (L91-103) para mapear níveis de raciocínio por modelo. |
| `packages/client/ui-settings-models/src/client/ModelRow.tsx` | codigo | `apps/p2/` | [190L] Linha reordenável ModelRow (L58-190) com drag/teclado e painel avançado de capacidades, modalidades e raciocínio. |
| `packages/client/ui-settings-models/src/client/ModelsSection.module.css` | codigo | `apps/p2/` | [1030L] Folha CSS Module ModelsSection.module.css (L1-1030) para cards, inputs, picker modal e container queries. |
| `packages/client/ui-settings-models/src/client/ModelsSection.tsx` | codigo | `apps/p2/plugins/login/web.tsx` | [759L] Seção ModelsSection (L239-759) com lista de provedores, setup inicial, abas catálogo/customizado e removeProviderProfile (L154-171). |
| `packages/client/ui-settings-models/src/client/OnboardingModal.module.css` | codigo | `apps/p2/` | [33L] Estilos CSS Module do modal bloqueante de onboarding (L1-33). |
| `packages/client/ui-settings-models/src/client/OnboardingModal.tsx` | codigo | `apps/p2/` | [52L] Wrapper OnboardingModal (L17-52) que aplica inert no #root e bloqueia fechamento implícito. |
| `packages/client/ui-settings-models/src/client/ProviderEditor.tsx` | codigo | `apps/p2/plugins/login/web.tsx` | [689L] Card ProviderEditor (L188-689) e difusor pathOps (L143-160) que editam credencial, baseURL, retryPolicy e modelos via path ops mínimos. |
| `packages/client/ui-settings-models/src/client/RetryPolicyEditor.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [417L] Editor RetryPolicyEditor (L248-417) guiado pelo schema de retryPolicy com validação retryPolicyFailure (L159-204) e picker de códigos. |
| `packages/client/ui-settings-models/src/client/WelcomeNotice.module.css` | codigo | `apps/p2/` | [36L] Estilos CSS Module do aviso de boas-vindas (L1-36). |
| `packages/client/ui-settings-models/src/client/WelcomeNotice.tsx` | codigo | `apps/p2/` | [77L] Passo WelcomeNotice (L34-77) que exibe aviso versionado de preview até confirmação persistida no store. |
| `packages/client/ui-settings-models/src/client/apiKey.ts` | codigo | `apps/p2/` | [58L] Validador client-side apiKeyFailure (L51-58) que rejeita espaços em branco, linhas NAME=valor, aspas e não-ASCII imprimível. |
| `packages/client/ui-settings-models/src/client/index.ts` | codigo | `apps/p2/plugins/login/web.tsx` | [167L] Entrypoint Cordis apply (L85-167) que registra dicionários, stores, invalidações push e slots de seção Models e onboarding. |
| `packages/client/ui-settings-models/src/client/locales.ts` | codigo | `apps/p2/` | [1420L] Dicionários i18n em 8 idiomas (en/zh/ja/es/fr/de/ru/pt) e ModelsKey (L181) para Models, retry, onboarding e aviso de preview. |
| `packages/client/ui-settings-models/src/client/operations.ts` | codigo | `apps/p2/plugins/models/contract.ts` | [99L] Define ModelsOperations (L34-L68), SettingsWriteOutcome (L15-L24) e createModelsOperations (L76-L99) encapsulando chamadas Remote. |
| `packages/client/ui-settings-models/src/client/protocol-label.ts` | codigo | `apps/p2/` | [28L] Mapeia identificadores de protocolo em PROTOCOL\_LABEL\_KEYS (L10-L15) para rótulos localizados via protocolLabel (L25-L28). |
| `packages/client/ui-settings-models/src/client/protocol-rules.ts` | codigo | `apps/p2/` | [44L] Valida regras de protocolo antes do envio: protocolNeedsKey (L20-L22) e protocolReasoningLevels (L41-L44) restringem Gemini. |
| `packages/client/ui-settings-models/src/client/schema-operations.ts` | codigo | `apps/p2/` | [26L] Expõe SettingsSchemaOperations (L6-L9) via createSettingsSchemaOperations (L16-L26) sem vazar o contexto Cordis ao React. |
| `packages/client/ui-settings-models/src/client/slot-contract.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [58L] Amplia SlotMap com provider-card, sign-in e footer (L23-L50) e define ProviderCardExtrasOwnerProps (L45-L52). |
| `packages/client/ui-settings-models/src/client/store.ts` | codigo | `apps/p2/plugins/models/resources.ts` | [417L] Controlador ModelsSettingsStore (L186-L330), joinProviderDirectory (L46-L77), leitura via PROBE\_ROUTE (L139-L170) e onboardingReadiness (L375-L417). |
| `packages/client/ui-settings-models/src/client/useModelRows.ts` | codigo | `apps/p2/` | [110L] Hook useModelRows (L48-L110) preservando chaves de linha, buffers de capacidade, expansão e reordenação drag-and-drop/setas. |
| `packages/client/ui-settings-models/src/client/welcome-store.ts` | codigo | `apps/p2/` | [120L] Store WelcomeNoticeStore (L41-L120) e decodeWelcomeSection (L29-L33) persistindo o aceite do aviso de preview via ConfigForm. |
| `packages/client/ui-settings-models/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para \*.module.css e \*.css (L1-L6). |
| `packages/client/ui-settings-models/src/index.ts` | codigo | `apps/p2/` | [20L] Entrada Host Cordis declarando Config com credentialOnboarding volátil (L10-L12) e apply vazio (L20). |
| `packages/client/ui-settings-models/src/onboarding-copy.ts` | codigo | `apps/p2/` | [11L] Constantes WELCOME\_NOTICE\_SETTINGS\_NAMESPACE (L2), WELCOME\_NOTICE\_ACK\_FIELD (L5) e WELCOME\_NOTICE\_VERSION (L11). |
| `packages/client/ui-settings-models/src/types.ts` | codigo | `apps/p2/` | [8L] Interface ModelsConfig (L5-L8) tipando credentialOnboarding como Volatile&lt;boolean&gt;. |
| `packages/client/ui-settings-models/tests/apply.client.spec.ts` | teste | `apps/p2/` | [377L] Testes de registro de slots, locale e invalidações push. |
| `packages/client/ui-settings-models/tests/components.client.spec.tsx` | teste | `apps/p2/` | [2669L] Testes RTL da seção Models, editor, chaves e remoção. |
| `packages/client/ui-settings-models/tests/model-input-types.client.spec.tsx` | teste | `apps/p2/` | [84L] Testes de ModelInputTypes e limpeza de limites de imagem. |
| `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx` | teste | `apps/p2/` | [106L] Testes de corrida de catálogo e fallback no ModelListEditor. |
| `packages/client/ui-settings-models/tests/model-order.client.spec.tsx` | teste | `apps/p2/` | [282L] Testes de reordenação por drag-and-drop e setas em modelos. |
| `packages/client/ui-settings-models/tests/model-reasoning-efforts.client.spec.tsx` | teste | `apps/p2/` | [353L] Testes de níveis de raciocínio e regras Gemini. |
| `packages/client/ui-settings-models/tests/onboarding-dialog.client.spec.tsx` | teste | `apps/p2/` | [337L] Testes do diálogo modal de onboarding da chave DeepSeek. |
| `packages/client/ui-settings-models/tests/provider-form.client.spec.tsx` | teste | `apps/p2/` | [1905L] Testes de provedores customizados, discovery e validação de URL/chave. |
| `packages/client/ui-settings-models/tests/readiness.client.spec.ts` | teste | `apps/p2/` | [130L] Testes unitários de providerUsable e onboardingReadiness. |
| `packages/client/ui-settings-models/tests/retry-policy.client.spec.tsx` | teste | `apps/p2/` | [407L] Testes do editor dinâmico de política de retry. |
| `packages/client/ui-settings-models/tests/settings-schema.client.ts` | teste | `apps/p2/` | [6L] Fixture de SettingsSchemaOperations para testes de componentes. |
| `packages/client/ui-settings-models/tests/store.client.spec.ts` | teste | `apps/p2/plugins/login/web.tsx` | [573L] Testes de ModelsSettingsStore, joinProviderDirectory e lotes de credenciais. |
| `packages/client/ui-settings-models/tests/styles.client.spec.ts` | teste | `apps/p2/` | [89L] Contrato CSS de tokens --dsw-\* e selectInput em ModelsSection. |
| `packages/client/ui-settings-models/tests/welcome-notice.client.spec.tsx` | teste | `apps/p2/` | [171L] Testes jsdom do modal bloqueante WelcomeNotice e cópia local. |
| `packages/client/ui-settings-models/tests/welcome-store.client.spec.ts` | teste | `apps/p2/` | [197L] Testes de WelcomeNoticeStore e persistência por revisão. |
| `packages/client/ui-settings-models/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-settings-models. |
| `packages/client/ui-settings-session-log/src/client/UploadRow.module.css` | codigo | `apps/p2/` | [20L] Estilos CSS module (.row, .title, .description L1-L20) da linha de upload. |
| `packages/client/ui-settings-session-log/src/client/UploadRow.tsx` | codigo | `apps/p2/` | [50L] Exporta UploadRow (L26-L38) e UploadToast (L45-L50) sobre hooks ConfigForm e Switch/Toast. |
| `packages/client/ui-settings-session-log/src/client/index.ts` | codigo | `apps/p2/` | [41L] Registra locale 'settings.sessionLog', UploadPreference e slots condicionais em apply (L25-L41). |
| `packages/client/ui-settings-session-log/src/client/locales.ts` | codigo | `apps/p2/` | [63L] Dicionários i18n en..pt (L2-L63) da preferência de upload de session log. |
| `packages/client/ui-settings-session-log/src/client/upload-preference.ts` | codigo | `apps/p2/` | [50L] Define UploadPreference (L18-L50) com escrita serializada sem otimismo via form.set. |
| `packages/client/ui-settings-session-log/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript para importação de CSS modules. |
| `packages/client/ui-settings-session-log/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada host vazia apply (L4) para descoberta pelo Loader. |
| `packages/client/ui-settings-session-log/tests/apply.client.spec.ts` | teste | `apps/p2/` | [59L] Testes do ciclo de registro e descarte do plugin session-log. |
| `packages/client/ui-settings-session-log/tests/upload.client.spec.tsx` | teste | `apps/p2/` | [79L] Testes jsdom de UploadRow, UploadToast e bloqueio de gravação. |
| `packages/client/ui-settings-session-log/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-settings-session-log. |
| `packages/client/ui-settings-shell/src/client/ShellCard.tsx` | codigo | `apps/p2/plugins/settings/web.tsx` | [55L] Renderiza ShellCard (L20-L55) com campos numéricos timeoutMs e maxOutputBytes em SettingsForm. |
| `packages/client/ui-settings-shell/src/client/index.ts` | codigo | `apps/p2/plugins/powershell/worker.ts` | [53L] Registra apply (L43-L53) montando ShellCard em 'plugins.item' enquanto BASH\_NS ou PWSH\_NS estiver servido. |
| `packages/client/ui-settings-shell/src/client/locales.ts` | codigo | `apps/p2/` | [163L] Dicionários i18n en..pt e formLabels (L53-L55) da página Shell. |
| `packages/client/ui-settings-shell/src/client/shell-card-controller.ts` | codigo | `packages/coding-agent/src/core/settings-nycode-schema.ts` | [67L] Implementa ShellCardController (L39-L67) e constantes BASH\_NS/PWSH\_NS sobre SettingsFormModel. |
| `packages/client/ui-settings-shell/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript para importação de CSS modules. |
| `packages/client/ui-settings-shell/src/index.ts` | codigo | `apps/p2/` | [10L] Entrada host vazia apply (L10) para superfície browser-only. |
| `packages/client/ui-settings-shell/tests/apply.client.spec.ts` | teste | `apps/p2/` | [122L] Testes de registro condicional bash-sandbox/pwsh-sandbox e teardown. |
| `packages/client/ui-settings-shell/tests/card.client.spec.tsx` | teste | `apps/p2/` | [125L] Testes jsdom de edição, validação e reset de ShellCard. |
| `packages/client/ui-settings-shell/tests/controller.client.spec.ts` | teste | `apps/p2/` | [107L] Testes de ShellCardController sobre salvamento, reset e descarte. |
| `packages/client/ui-settings-shell/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-settings-shell. |
| `packages/client/ui-settings-subagent/src/client/SubagentCard.module.css` | codigo | `apps/p2/` | [12L] Estilos CSS module (.section, .heading L1-L12) do cartão Subagent. |
| `packages/client/ui-settings-subagent/src/client/SubagentCard.tsx` | codigo | `packages/coding-agent/src/extensions/subagent/routing/setup-ui.ts` | [52L] Renderiza SubagentCard (L22-L52) unindo SubagentLimitsFields e SubagentModelSelectionFields num SettingsForm. |
| `packages/client/ui-settings-subagent/src/client/SubagentLimitsFields.module.css` | codigo | `apps/p2/` | [41L] Estilos CSS module de grade e tabela de profundidade (.limits, .depthTable L1-L41). |
| `packages/client/ui-settings-subagent/src/client/SubagentLimitsFields.tsx` | codigo | `packages/coding-agent/src/extensions/subagent/nesting/index.ts` | [57L] Renderiza SubagentLimitsFields (L18-L57) para maxDepth e maxActiveSubagents com ajuda expansível. |
| `packages/client/ui-settings-subagent/src/client/SubagentModelSelectionFields.module.css` | codigo | `apps/p2/` | [138L] Estilos CSS module da lista de modelos de subagentes (L1-L138). |
| `packages/client/ui-settings-subagent/src/client/SubagentModelSelectionFields.tsx` | codigo | `packages/coding-agent/src/extensions/subagent/routing/setup-ui.ts` | [128L] Renderiza SubagentModelSelectionFields (L22-L128) agrupando rotas disponíveis e rotas salvas indisponíveis. |
| `packages/client/ui-settings-subagent/src/client/index.ts` | codigo | `packages/coding-agent/src/extensions/subagent/routing/command.ts` | [93L] Registra apply (L59-L93) montando SubagentCard e assinando eventos de catálogo e reconexão. |
| `packages/client/ui-settings-subagent/src/client/locales.ts` | codigo | `apps/p2/` | [343L] Dicionários i18n en..pt e formLabels (L108-L110) de Subagent. |
| `packages/client/ui-settings-subagent/src/client/subagent-card-controller.ts` | codigo | `packages/coding-agent/src/extensions/subagent/routing/setup-ui.ts` | [79L] Compõe subagentCardShell (L29-L43) e subagentCardFace (L51-L79) coordenando salvamento e descarte em dois namespaces. |
| `packages/client/ui-settings-subagent/src/client/subagent-limits-card-controller.ts` | codigo | `packages/coding-agent/src/extensions/subagent/nesting/index.ts` | [66L] Implementa SubagentLimitsCardController (L42-L66) e limitField (L28-L39) validando inteiros mínimos para maxDepth/maxActiveSubagents. |
| `packages/client/ui-settings-subagent/src/client/subagent-model-selection-card-controller.ts` | codigo | `packages/coding-agent/src/extensions/subagent/routing/policy.ts` | [356L] Implementa SubagentModelSelectionCardController (L128-L356) e subagentModelCandidates (L88-L119) com allowlist, conflito de revisão e catálogo remoto. |
| `packages/client/ui-settings-subagent/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript para importação de CSS modules. |
| `packages/client/ui-settings-subagent/src/index.ts` | codigo | `apps/p2/` | [11L] Entrada host vazia apply (L11) para superfície browser-only. |
| `packages/client/ui-settings-subagent/tests/apply.client.spec.ts` | teste | `apps/p2/` | [117L] Testes de registro do cartão Subagent e invalidações remotas. |
| `packages/client/ui-settings-subagent/tests/card.client.spec.tsx` | teste | `apps/p2/` | [292L] Testes jsdom de SubagentCard, limites e seleção de modelos. |
| `packages/client/ui-settings-subagent/tests/controllers.client.spec.ts` | teste | `apps/p2/` | [626L] Testes de controladores de limites, seleção e ações conjuntas. |
| `packages/client/ui-settings-subagent/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-settings-subagent. |
| `packages/client/ui-settings-web-search/src/client/WebSearchCard.module.css` | codigo | `apps/p2/` | [150L] Estilos CSS module de menus e painéis web-search (L1-L150). |
| `packages/client/ui-settings-web-search/src/client/WebSearchCard.tsx` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [296L] Renderiza WebSearchCard (L56-L133), Dropdown (L146-L188), BillingField (L210-L241) e ProviderSelect (L263-L296) por capacidade. |
| `packages/client/ui-settings-web-search/src/client/index.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [75L] Registra apply (L49-L75) montando WebSearchCard e assinando eventos de credenciais e provedores web. |
| `packages/client/ui-settings-web-search/src/client/locales.ts` | codigo | `apps/p2/` | [411L] Dicionários i18n en..pt e formLabels (L122-L124) de WebSearch. |
| `packages/client/ui-settings-web-search/src/client/web-search-card-controller.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [669L] Implementa WebSearchCardController (L257-L669) orquestrando 3 namespaces, lista web/listProviders e credencial legada. |
| `packages/client/ui-settings-web-search/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração TypeScript para importação de CSS modules. |
| `packages/client/ui-settings-web-search/src/index.ts` | codigo | `apps/p2/` | [11L] Entrada host vazia apply (L11) para superfície browser-only. |
| `packages/client/ui-settings-web-search/tests/apply.client.spec.ts` | teste | `apps/p2/` | [132L] Testes de registro WebSearch e re-leitura de credenciais/provedores. |
| `packages/client/ui-settings-web-search/tests/card.client.spec.tsx` | teste | `apps/p2/` | [486L] Testes jsdom de WebSearchCard, menus, billing e chave legada. |
| `packages/client/ui-settings-web-search/tests/controller.client.spec.ts` | teste | `apps/p2/` | [1064L] Testes de controller para provider, race guard e legacy Anthropic (L750-1064). |
| `packages/client/ui-settings-web-search/tests/styles.client.spec.ts` | teste | `apps/p2/` | [36L] Testes validando tokens --dsw-\* contra CSS de ui-theme. |
| `packages/client/ui-settings-web-search/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura tsdown via clientBundle com tipo externo lib/types/index.js (L1-3). |
| `packages/client/ui-settings/src/client/config-form-types.ts` | codigo | `apps/p2/plugins/settings/contract.ts` | [74L] Define ConfigFormSnapshot e interface ConfigForm com mutate fenced por revisão (L8-74). |
| `packages/client/ui-settings/src/client/config-form.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [328L] Implementa ConfigFormController com fila serializada e serviço Cordis ConfigForms com whileServed (L50-328). |
| `packages/client/ui-settings/src/client/contract/slots.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [194L] Declara SlotFactoryMap settings.section.view e SlotMap dos slots de configurações (L14-194). |
| `packages/client/ui-settings/src/client/developer-tools.ts` | codigo | `apps/p2/` | [37L] Encapsula preferência DeveloperToolsPreference fail-closed até leitura aceita do Host (L7-37). |
| `packages/client/ui-settings/src/client/index.ts` | codigo | `apps/p2/plugins/settings/web.tsx` | [54L] Inicializa SettingsSchemaService, SettingsDescribeMirror e ConfigForms ouvindo invalidações e reconnects (L32-54). |
| `packages/client/ui-settings/src/client/schema.ts` | codigo | `apps/p2/src/runtime/settings.ts` | [158L] Serviço Cordis SettingsSchemaService reidratando Schemastery JSON e editando caminhos imutáveis (L39-151). |
| `packages/client/ui-settings/src/client/settings-mirror.ts` | codigo | `apps/p2/plugins/settings/contract.ts` | [205L] Serializa leituras settings.describe em SettingsDescribeMirror com coalescência rerun e acceptView (L73-205). |
| `packages/client/ui-settings/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaração ambiente TypeScript para módulos CSS (L1-6). |
| `packages/client/ui-settings/src/developer-tools-settings.ts` | codigo | `apps/p2/` | [19L] Define namespace ui-settings e DeveloperToolsSettingsSchema compartilhado com default true (L5-19). |
| `packages/client/ui-settings/src/index.ts` | codigo | `apps/p2/plugins/settings/server.ts` | [25L] Registra Config volátil ui-settings no Host ocultando página automática via configure (L10-25). |
| `packages/client/ui-settings/tests/config-form.client.spec.ts` | teste | `apps/p2/` | [529L] Testa fila de escritas, revisões, recovery e whileServed no ConfigFormController. |
| `packages/client/ui-settings/tests/config.host.spec.ts` | teste | `apps/p2/` | [19L] Testa Config do Host e omissão da página gerada. |
| `packages/client/ui-settings/tests/developer-tools.client.spec.ts` | teste | `apps/p2/` | [113L] Testa DeveloperToolsPreference diante de falhas, atrasos e recusa do Host. |
| `packages/client/ui-settings/tests/plugin.client.spec.ts` | teste | `apps/p2/` | [75L] Testa montagem do plugin ui-settings, invalidações e descarte do fiber. |
| `packages/client/ui-settings/tests/schema.client.spec.ts` | teste | `apps/p2/` | [101L] Testa reidratação, validação e helpers imutáveis do SettingsSchemaService. |
| `packages/client/ui-settings/tests/settings-mirror.client.spec.ts` | teste | `apps/p2/` | [210L] Testa coalescência de leituras, reruns e acceptView no SettingsDescribeMirror. |
| `packages/client/ui-settings/tests/while-served.client.spec.ts` | teste | `apps/p2/` | [94L] Testa registro e remoção condicional por namespace em ConfigForms.whileServed. |
| `packages/client/ui-settings/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura build tsdown via clientBundle com tipos externos (L1-3). |
| `packages/client/ui-shortcuts/src/client/Editor.tsx` | codigo | `packages/coding-agent/src/extensions/comandos/atalhos.ts` | [181L] Define ShortcutEditor (L64-181) para captura fisica de teclas e desktopChords com fallback de tecla Dead em macOS, composicao e revisao de stale. |
| `packages/client/ui-shortcuts/src/client/Icons.tsx` | codigo | `apps/p2/src/web/icons.tsx` | [18L] Define mapa SVG artwork (L4-6) e o componente ShortcutIcon (L13-18) para icones de acao e feedback na UI de atalhos. |
| `packages/client/ui-shortcuts/src/client/Reference.module.css` | codigo | `apps/p2/` | [238L] Estilos CSS Module para .setting, .dialog, .searchField, .row, .keyBadge, .recorder e estados .toastSuccess/.toastError (L7-222). |
| `packages/client/ui-shortcuts/src/client/Reference.tsx` | codigo | `packages/coding-agent/src/extensions/comandos/atalhos.ts` | [224L] Define coreActionOrder (L27-48), ShortcutsRow (L55-67) e o modal pesquisavel ShortcutReference (L74-224) com secoes agrupadas, reset e Toast. |
| `packages/client/ui-shortcuts/src/client/feedback.ts` | codigo | `packages/coding-agent/src/extensions/comandos/teclas.ts` | [32L] Implementa shortcutReadFailure (L14-18) e shortcutFailure (L28-32) para formatar mensagens localizadas de falha de leitura, conflito e gravacao. |
| `packages/client/ui-shortcuts/src/client/fixed.ts` | codigo | `packages/coding-agent/src/extensions/comandos/catalog.ts` | [17L] Declara fixedCommands (L10-17) descrevendo os atalhos fixos fixed.move, fixed.select e fixed.dismiss do grupo menus. |
| `packages/client/ui-shortcuts/src/client/index.ts` | codigo | `packages/coding-agent/src/extensions/comandos/index.ts` | [72L] Exporta inject (L22) e apply (L28-72) registrando locales, fixedCommands, ShortcutsRow em settings.general.item, Mod+/ e ShortcutReference em shell.overlay. |
| `packages/client/ui-shortcuts/src/client/locales.ts` | codigo | `apps/p2/` | [310L] Define dicionarios de traducoes de ui-shortcuts em oito idiomas, incluindo zh (L2-35), en (L38-70) e pt (L278-310). |
| `packages/client/ui-shortcuts/src/client/store.ts` | codigo | `apps/p2/` | [20L] Exporta createShortcutsStore (L11-20) mantendo estado reativo { open, query, focusRequest } do modal de referencia. |
| `packages/client/ui-shortcuts/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaracao TypeScript ambiente para imports de CSS Modules. |
| `packages/client/ui-shortcuts/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada host no-op exportando apply vazia (L4). |
| `packages/client/ui-shortcuts/tests/commands.client.spec.ts` | teste | `apps/p2/` | [160L] Testes Cordis de comandos, IPC desktop e modais. |
| `packages/client/ui-shortcuts/tests/editor.client.spec.tsx` | teste | `apps/p2/` | [563L] Testes jsdom de captura e falhas do ShortcutEditor. |
| `packages/client/ui-shortcuts/tests/reference.client.spec.tsx` | teste | `apps/p2/` | [588L] Testes jsdom de busca e reset do ShortcutReference. |
| `packages/client/ui-shortcuts/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura tsdown via clientBundle com tipo externo lib/types/index.js (L1-3). |
| `packages/client/ui-sidebar-browser/src/client/browser/BrowserController.ts` | codigo | `apps/p2/` | [267L] Controlador BrowserController (L32-169) e createBrowserControllers (L214-267) gerenciando estado e ciclo de vida de abas browser. |
| `packages/client/ui-sidebar-browser/src/client/browser/BrowserFrame.ts` | codigo | `apps/p2/` | [51L] Contratos BrowserFrame, BrowserFrameState e emptyBrowserFrame (L30-51) neutros ao carrier. |
| `packages/client/ui-sidebar-browser/src/client/browser/BrowserNavigation.ts` | codigo | `apps/p2/` | [143L] Histórico limitado (MAX\_BROWSER\_HISTORY=100) e máquina de estados known/unknown em BrowserNavigation (L12-143). |
| `packages/client/ui-sidebar-browser/src/client/browser/BrowserPage.ts` | codigo | `apps/p2/` | [20L] Interfaces BrowserPageOptions, BrowserPage e BrowserPageFactory (L7-20) desacoplando navegação e apresentação. |
| `packages/client/ui-sidebar-browser/src/client/browser/BrowserPersistence.ts` | codigo | `apps/p2/` | [44L] Tipos serializáveis BrowserTabState e helpers currentBrowserTarget/browserAddressCheckpoint (L18-44). |
| `packages/client/ui-sidebar-browser/src/client/browser/IframeImpl.ts` | codigo | `apps/p2/` | [104L] Implementação BrowserFrame via iframe em IframeImpl (L10-104) com histórico próprio e toggle de sandbox. |
| `packages/client/ui-sidebar-browser/src/client/browser/store.ts` | codigo | `apps/p2/` | [38L] Store persistido de abas browser createBrowserStore (L20-35) com ações replace e forget. |
| `packages/client/ui-sidebar-browser/src/client/browser/url.ts` | codigo | `apps/p2/` | [45L] Validador parseBrowserAddress (L26-45) permitindo apenas HTTP(S) sem credenciais ou origin da própria aplicação. |
| `packages/client/ui-sidebar-browser/src/client/definition.tsx` | codigo | `apps/p2/` | [27L] Definição estática browserDefinition (L15-27) registrando kind 'browser' múltiplo e guia. |
| `packages/client/ui-sidebar-browser/src/client/electron/ElectronWebViewImpl.ts` | codigo | `apps/p2/` | [271L] Provedor ElectronWebViewImpl (L17-271) gerenciando &lt;webview&gt;, leases do processo main e eventos nativos. |
| `packages/client/ui-sidebar-browser/src/client/electron/ElectronWebviewPresentation.ts` | codigo | `apps/p2/` | [94L] Adaptador DOM ElectronWebviewPresentation (L27-94) criando e anexando &lt;webview&gt; com partition/lease. |
| `packages/client/ui-sidebar-browser/src/client/electron/pages.ts` | codigo | `apps/p2/` | [22L] Fábrica createElectronPage (L14-22) compondo ElectronWebViewImpl e ElectronWebviewPresentation. |
| `packages/client/ui-sidebar-browser/src/client/electron/workspace.ts` | codigo | `apps/p2/` | [33L] Resolução de partição por CWD ou sessão em browserWorkspace (L11-33) aguardando WorkspaceSource ready. |
| `packages/client/ui-sidebar-browser/src/client/index.ts` | codigo | `apps/p2/` | [105L] Plugin Cordis client apply (L43-105) registrando atalho, tipo de aba, corpo iframe/Electron e título. |
| `packages/client/ui-sidebar-browser/src/client/locales.ts` | codigo | `apps/p2/` | [249L] Dicionários i18n em 8 idiomas para o namespace sidebarBrowser (L2-249). |
| `packages/client/ui-sidebar-browser/src/client/pages.ts` | codigo | `apps/p2/` | [19L] Fábrica createIframePage (L11-19) conectando IframeImpl e IframePresentation. |
| `packages/client/ui-sidebar-browser/src/client/view/Browser.module.css` | codigo | `apps/p2/` | [249L] Estilos CSS Modules da barra de endereços, banners, restore, iframe e webview (L1-249). |
| `packages/client/ui-sidebar-browser/src/client/view/BrowserBody.tsx` | codigo | `apps/p2/` | [133L] Componente React BrowserBody (L47-133) com barra de URL, navegação, restauração manual e aviso de sandbox. |
| `packages/client/ui-sidebar-browser/src/client/view/BrowserPresentation.ts` | codigo | `apps/p2/` | [9L] Interface BrowserPresentation (L2-9) separando montagem física no viewport da navegação. |
| `packages/client/ui-sidebar-browser/src/client/view/BrowserTitle.tsx` | codigo | `apps/p2/` | [17L] Componente BrowserTitle (L13-17) exibindo ícone globo e título/host atual da aba. |
| `packages/client/ui-sidebar-browser/src/client/view/IframePresentation.ts` | codigo | `apps/p2/` | [88L] Adaptador IframePresentation (L23-88) gerenciando elemento iframe, atributo sandbox e eventos load/error por revisão. |
| `packages/client/ui-sidebar-browser/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração ambiente TypeScript para importação de \*.module.css. |
| `packages/client/ui-sidebar-browser/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada host vazia apply (L4) para plugin exclusivamente client. |
| `packages/client/ui-sidebar-browser/src/types.ts` | codigo | `apps/p2/` | [27L] Tipos da ponte Electron DesktopBrowserBridge, DesktopBrowserLeaseId e DesktopBrowserReservation (L5-27). |
| `packages/client/ui-sidebar-browser/tests/apply.client.spec.ts` | teste | `apps/p2/` | [177L] Testes de registro de plugin, atalhos, rebind e descarte do ui-sidebar-browser. |
| `packages/client/ui-sidebar-browser/tests/apply.host.spec.ts` | teste | `apps/p2/` | [6L] Teste garantindo que apply host permaneça inerte. |
| `packages/client/ui-sidebar-browser/tests/browser-body.client.spec.tsx` | teste | `apps/p2/` | [283L] Testes React do componente BrowserBody cobrindo sandbox, histórico, erros e restore. |
| `packages/client/ui-sidebar-browser/tests/browser-controller.client.spec.ts` | teste | `apps/p2/` | [267L] Testes de BrowserController cobrindo comandos, rebind, descarte e isolamento entre instâncias. |
| `packages/client/ui-sidebar-browser/tests/browser-frame.client.spec.ts` | teste | `apps/p2/` | [58L] Testes unitários de IframeImpl validando modo sandbox e erros por revisão. |
| `packages/client/ui-sidebar-browser/tests/browser-navigation.client.spec.ts` | teste | `apps/p2/` | [64L] Testes de máquina de estados e histórico limitado de BrowserNavigation. |
| `packages/client/ui-sidebar-browser/tests/browser-title.client.spec.tsx` | teste | `apps/p2/` | [32L] Testes de renderização de BrowserTitle e fallback para título padrão. |
| `packages/client/ui-sidebar-browser/tests/electron-frame.client.spec.ts` | teste | `apps/p2/` | [51L] Teste de recuperação de falha em ElectronWebViewImpl via did-start-navigation. |
| `packages/client/ui-sidebar-browser/tests/electron-harness.client.ts` | teste | `apps/p2/` | [66L] Fixture electronFixture simulando eventos de webview e bridge Electron para testes. |
| `packages/client/ui-sidebar-browser/tests/electron-lifecycle.client.spec.ts` | teste | `apps/p2/` | [180L] Testes de ciclo de vida, lease, abort de workspace e falhas de ElectronWebViewImpl. |
| `packages/client/ui-sidebar-browser/tests/store.client.spec.ts` | teste | `apps/p2/` | [21L] Testes das ações replace e forget de createBrowserStore. |
| `packages/client/ui-sidebar-browser/tests/url.client.spec.ts` | teste | `apps/p2/` | [52L] Testes da política de endereços parseBrowserAddress para HTTP(S) e bloqueios. |
| `packages/client/ui-sidebar-browser/tests/workspace.client.spec.ts` | teste | `apps/p2/` | [57L] Testes de browserWorkspace cobrindo resolução por CWD e cancelamento via AbortSignal. |
| `packages/client/ui-sidebar-browser/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente com entrada lib/types/index.js. |
| `packages/client/ui-sidebar-documentpreview/src/client/LoadingIndicator.module.css` | codigo | `apps/p2/` | [28L] Estilos CSS Modules de carregamento centralizado ou inline para Preview (L1-28). |
| `packages/client/ui-sidebar-documentpreview/src/client/LoadingIndicator.tsx` | codigo | `apps/p2/` | [19L] Componente LoadingIndicator (L11-19) envolvendo StateDot com role='status' e modo inline. |
| `packages/client/ui-sidebar-documentpreview/src/client/PreviewFrame.tsx` | codigo | `apps/p2/plugins/workspace/file.tsx` | [82L] Moldura PreviewFrame (L64-82) mantendo cabeçalho de caminho, handoffs e factories do navegador fixos. |
| `packages/client/ui-sidebar-documentpreview/src/client/SummaryPreview.tsx` | codigo | `apps/p2/src/web/transcript.ts` | [30L] Componentes SummaryPreview e SummaryTitle (L10-30) exibindo resumo transiente de compactação em Markdown. |
| `packages/client/ui-sidebar-documentpreview/src/client/TextPreview.module.css` | codigo | `apps/p2/` | [356L] Estilos CSS Modules do corpo, cabeçalho, banner de alteração, marcação de linha e estados vazios (L1-356). |
| `packages/client/ui-sidebar-documentpreview/src/client/TextPreview.tsx` | codigo | `apps/p2/plugins/workspace/file.tsx` | [450L] Componente TextPreview (L67-450) orquestrando renderizadores por extensão, paginação, scroll/linha, auto-refresh e fallback binário. |
| `packages/client/ui-sidebar-documentpreview/src/client/TextTitle.tsx` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [24L] Componente TextTitle (L16-24) exibindo ícone de tipo de arquivo e nome da aba. |
| `packages/client/ui-sidebar-documentpreview/src/client/code/CodeBody.module.css` | codigo | `apps/p2/` | [61L] Estilos CSS Modules do container e pré-formatação/wrap de CodeBody (L1-61). |
| `packages/client/ui-sidebar-documentpreview/src/client/code/CodeBody.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [35L] Renderizador CodeBody (L14-35) envolvendo CodeBlock com detecção de linguagem, streaming e números de linha. |
| `packages/client/ui-sidebar-documentpreview/src/client/code/index.ts` | codigo | `apps/p2/src/web/Code.tsx` | [27L] Registro Cordis apply (L12-27) de metadados, locales e slot sidebar.right.tab.document para código. |
| `packages/client/ui-sidebar-documentpreview/src/client/code/locales.ts` | codigo | `apps/p2/` | [65L] Dicionários i18n em 8 idiomas para o renderizador sidebarCodePreview (L12-65). |
| `packages/client/ui-sidebar-documentpreview/src/client/definition.ts` | codigo | `apps/p2/plugins/workspace/tabs.ts` | [55L] Definição textDefinition (L45-55) e basenameOf (L30-39) registrando tipo de aba fallback para arquivos de sessão. |
| `packages/client/ui-sidebar-documentpreview/src/client/document/contract.ts` | codigo | `apps/p2/src/web/view-kinds.ts` | [107L] Contratos de slots documentais e união discriminada DocumentContent (L18-109) para text, bytes e renderer. |
| `packages/client/ui-sidebar-documentpreview/src/client/document/registry.ts` | codigo | `apps/p2/src/runtime/files.ts` | [133L] Registro DocumentPreviewRegistry (L71-133) com ranqueamento extension/builtin e checagem binaryDocumentPath (L62-68). |
| `packages/client/ui-sidebar-documentpreview/src/client/document/resource-group.ts` | codigo | `apps/p2/plugins/views/panes.tsx` | [50L] Classe ResourceGroup (L6-50) agregando assinaturas de metadados de arquivos dependentes para invalidar previews. |
| `packages/client/ui-sidebar-documentpreview/src/client/document/suffix.ts` | codigo | `apps/p2/src/runtime/files.ts` | [36L] Helpers normalizeSuffix, documentFileName e matchedSuffixLength (L11-36) com suporte a sufixos compostos. |
| `packages/client/ui-sidebar-documentpreview/src/client/document/tab-lifetime.ts` | codigo | `apps/p2/` | [24L] Helper retainDocumentTabs (L10-24) vinculando limpeza de bucket do store ao AbortSignal da aba e descarte do plugin. |
| `packages/client/ui-sidebar-documentpreview/src/client/document/unviewable.ts` | codigo | `apps/p2/src/runtime/files.ts` | [37L] Lista UNVIEWABLE\_BINARY\_EXTENSIONS e helper unviewableBinaryPath (L10-37) bloqueando fallback em texto puro. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/ExcelBody.module.css` | codigo | `apps/p2/` | [129L] Estilos CSS Modules ocultando controles de edição do FortuneSheet e estilizando avisos de planilha (L1-129). |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/LazyExcelBody.tsx` | codigo | `apps/p2/` | [29L] Wrapper LazyExcelBody (L23-29) carregando o chunk de planilhas sob demanda via React.lazy e Suspense. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/asset-imports.d.ts` | codigo | `apps/p2/` | [11L] Declarações ambiente para worker .ts?raw e CSS inline do FortuneSheet. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/convert.ts` | codigo | `apps/p2/` | [21L] Despachante convertExcel (L16-21) aplicando limite de bytes e roteando xlsx, xls e csv/tsv. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/delimited.ts` | codigo | `apps/p2/` | [44L] Parser convertDelimited (L14-44) via PapaParse com checagem de UTF-8/UTF-16 e limite de células. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/error.ts` | codigo | `apps/p2/` | [8L] Classe ExcelPreviewError (L2-8) tipando falhas invalid, tooLarge, timeout e encoding. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/excel.tsx` | codigo | `apps/p2/` | [68L] Componente ExcelBody (L21-68) renderizando Workbook FortuneSheet somente leitura com CSS @scope e ResizeObserver. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/format.ts` | codigo | `apps/p2/` | [16L] Seletor excelFormat (L12-16) mapeando extensões xlsx/xls/csv/tsv fora do chunk pesado. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/index.ts` | codigo | `apps/p2/` | [24L] Registro Cordis apply (L14-24) da visualização de planilhas com limites configuráveis. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/locales.ts` | codigo | `apps/p2/` | [112L] Dicionários i18n em 8 idiomas para o namespace sidebarExcel (L2-112). |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/model.ts` | codigo | `apps/p2/` | [49L] Tipos ExcelLimits/ExcelPreview e formatadores initialSelection/formatCell para FortuneSheet (L5-49). |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/parse.ts` | codigo | `apps/p2/` | [70L] Executor parseExcel (L14-70) isolando conversão em Blob Worker descartável com timeout e validação estrutural. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/worker.ts` | codigo | `apps/p2/` | [12L] Entrypoint onmessage do Web Worker de planilhas chamando convertExcel (L7-12). |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/xls.ts` | codigo | `apps/p2/` | [99L] Conversor legado convertXls e mapXlsWorkbook (L19-99) via SheetJS com verificação de assinatura BIFF/OLE2. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/xlsx-archive.ts` | codigo | `apps/p2/` | [110L] Classe XlsxPreviewArchive (L7-83) removendo partes DrawingML e detectando gráficos/imagens/formas não suportados. |
| `packages/client/ui-sidebar-documentpreview/src/client/excel/xlsx.ts` | codigo | `apps/p2/` | [237L] Conversor convertXlsx (L23-126) traduzindo workbooks ExcelJS, estilos, temas e fórmulas cacheadas para FortuneSheet. |
| `packages/client/ui-sidebar-documentpreview/src/client/face.ts` | codigo | `apps/p2/plugins/workspace/file.tsx` | [223L] Fábrica textFace (L108-223) gerenciando leituras paginadas/completas por geração, versionamento e limpeza por aba. |
| `packages/client/ui-sidebar-documentpreview/src/client/failure-line.ts` | codigo | `apps/p2/plugins/workspace/file.tsx` | [57L] Mapeamento failureLine e emptyFailureRecourse (L24-57) convertendo códigos RemoteFailure em texto e ação. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/HtmlBody.module.css` | codigo | `apps/p2/` | [15L] Estilos CSS Modules do iframe full-size e linha de erro de HtmlBody (L1-15). |
| `packages/client/ui-sidebar-documentpreview/src/client/html/HtmlBody.tsx` | codigo | `apps/p2/plugins/artifacts/panes.tsx` | [103L] Componente HtmlBody (L76-89) alternando entre iframe estático sanitizado e empacotamento interativo em Blob sandboxed. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/basic-document.ts` | codigo | `apps/p2/plugins/artifacts/frame.ts` | [22L] Sanitizador createBasicHtmlDocument (L10-22) via DOMPurify com injeção de meta CSP bloqueando scripts e rede. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/bootstrap.ts` | codigo | `apps/p2/plugins/artifacts/bridge.ts` | [48L] Construtor createHtmlDocument (L24-48) gerando bootstrap que materializa scripts/CSS locais como Blob URLs no sandbox. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/bytes.ts` | codigo | `apps/p2/` | [26L] Helpers decodeText e encodeText (L10-26) para UTF-8 estrito e codificação base64 em chunks. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/index.ts` | codigo | `apps/p2/plugins/artifacts/web.tsx` | [43L] Registro Cordis apply (L28-44) do preview HTML ligando flag developerTools.enabled e leitura relativa via remote. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/locales.ts` | codigo | `apps/p2/` | [73L] Dicionários i18n em 8 idiomas para o namespace documentHtml (L2-73). |
| `packages/client/ui-sidebar-documentpreview/src/client/html/pack.ts` | codigo | `apps/p2/` | [72L] Empacotador packHtml (L32-72) coletando scripts .js e folhas .css relativos sob limites de quantidade e bytes. |
| `packages/client/ui-sidebar-documentpreview/src/client/html/read-relative.ts` | codigo | `apps/p2/plugins/workspace/server.ts` | [51L] Leitor createReadHtmlRelative (L25-51) validando caminhos relativos e registrando dependências no ResourceGroup. |
| `packages/client/ui-sidebar-documentpreview/src/client/image/ImageBody.module.css` | codigo | `apps/p2/` | [57L] Estilos CSS Modules do viewport de zoom, centralização e cursores de pan para imagens (L1-57). |
| `packages/client/ui-sidebar-documentpreview/src/client/image/ImageBody.tsx` | codigo | `apps/p2/src/web/Viewer.tsx` | [180L] Componente ImageBody (L65-122) e LoadedImage (L125-180) exibindo imagens/SVG via Blob URL com zoom, arraste e pan. |
| `packages/client/ui-sidebar-documentpreview/src/client/image/index.ts` | codigo | `apps/p2/src/runtime/files.ts` | [56L] Registro Cordis apply (L43-56) de metadados, extensões binárias/SVG e store de zoom para imagens. |
| `packages/client/ui-sidebar-documentpreview/src/client/image/locales.ts` | codigo | `apps/p2/` | [91L] Dicionários i18n em 8 idiomas para sidebarImage combinados com zoom locales (L4-91). |
| `packages/client/ui-sidebar-documentpreview/src/client/image/pan.ts` | codigo | `apps/p2/` | [82L] Controlador bindImagePan (L8-82) alternando entre pan por pointer capture no scrollport e arraste nativo. |
| `packages/client/ui-sidebar-documentpreview/src/client/index.ts` | codigo | `apps/p2/plugins/workspace/web.tsx` | [152L] Entrypoint Cordis apply (L99-152) provendo DocumentPreviewRegistry, textFace e registrando todos os visualizadores embutidos. |
| `packages/client/ui-sidebar-documentpreview/src/client/locales.ts` | codigo | `apps/p2/` | [218L] Dicionários i18n em 8 idiomas para o namespace sidebarDocumentPreview (L10-218). |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/MarkdownBody.module.css` | codigo | `apps/p2/` | [31L] Estilos CSS Modules da caixa de frontmatter YAML e espaçamento do documento Markdown (L1-31). |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/MarkdownBody.tsx` | codigo | `apps/p2/src/web/Markdown.tsx` | [71L] Componente MarkdownBody (L34-57) renderizando MarkdownText com resolução de imagens locais e frontmatter lazy. |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/frontmatter-fields.module.css` | codigo | `apps/p2/` | [25L] Estilos CSS Modules do grid chave/valor de frontmatter YAML (L1-25). |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/frontmatter-fields.tsx` | codigo | `apps/p2/` | [72L] Componente FrontmatterFields (L58-72) analisando YAML via pacote 'yaml' em dl/dt/dd com fallback literal. |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/frontmatter.ts` | codigo | `apps/p2/` | [22L] Separador splitFrontmatter (L18-22) extraindo bloco YAML inicial delimitado antes do parse Markdown. |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/index.ts` | codigo | `apps/p2/plugins/views/panes.tsx` | [31L] Registro Cordis apply (L24-31) do renderizador Markdown e seu dicionário. |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/locales.ts` | codigo | `apps/p2/` | [89L] Dicionários i18n em 8 idiomas para o namespace documentMarkdown (L2-89). |
| `packages/client/ui-sidebar-documentpreview/src/client/markdown/path-images.ts` | codigo | `apps/p2/` | [28L] Resolvedor markdownImageUrl (L11-28) mapeando imagens relativas/absolutas de Markdown para fileMediaUrl. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/FontNotice.module.css` | codigo | `apps/p2/` | [136L] Estilos CSS Modules com anchor positioning do diálogo flutuante de fontes ausentes (L1-136). |
| `packages/client/ui-sidebar-documentpreview/src/client/office/FontNotice.tsx` | codigo | `apps/p2/` | [65L] Componente FontNotice (L20-65) exibindo alerta na barra e popover acessível de fontes ausentes. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/OfficeBody.module.css` | codigo | `apps/p2/` | [6L] Estilos CSS Modules do container flexível de OfficeBody (L1-6). |
| `packages/client/ui-sidebar-documentpreview/src/client/office/OfficeBody.tsx` | codigo | `apps/p2/` | [78L] Componente OfficeBody (L44-78) disparando conversão remota para PDF e delegando exibição ao slot filho PDF. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/OfficeFontAction.tsx` | codigo | `apps/p2/` | [21L] Ação de toolbar OfficeFontAction (L16-21) expondo FontNotice apenas para a revisão Office ativa. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/cache.ts` | codigo | `apps/p2/` | [193L] Cache OfficePreviewCache (L34-193) deduplicando conversões Office por geração, versão, limites e prioridade. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/face.ts` | codigo | `apps/p2/` | [64L] Fábrica officeFace (L37-64) conectando OfficePreviewCache às ações do store com tratamento de cancelamento. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/index.ts` | codigo | `apps/p2/` | [131L] Registro Cordis apply (L31-119) do preview Office com officeKit, cache reautorizado e rotação em reset. |
| `packages/client/ui-sidebar-documentpreview/src/client/office/locales.ts` | codigo | `apps/p2/` | [154L] Define dicionários i18n OfficePreviewKey (zh..pt) para carregamento, fontes ausentes e falhas (L2-154). |
| `packages/client/ui-sidebar-documentpreview/src/client/office/store.ts` | codigo | `apps/p2/` | [53L] Cria store createOfficeStore() indexado por TabId retendo bytes PDF e falhas entre remontagens (L29-53). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/LazyPdfBody.tsx` | codigo | `apps/p2/` | [18L] Envolve PdfBody em React.lazy e Suspense com LoadingIndicator para carregamento sob demanda (L6-18). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/PdfBody.module.css` | codigo | `apps/p2/` | [147L] Estiliza páginas PDF, placeholders, canvas, seleção .textLayer e status de erro (L1-147). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/asset-imports.d.ts` | codigo | `apps/p2/` | [5L] Declara módulo ambiente TypeScript para importar pdf.worker.min.mjs?raw como string (L2-5). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/assets.ts` | codigo | `apps/p2/` | [39L] Exporta workerSource e createPdfBinaryDataFactory() decodificando \_\_DSH\_PDFJS\_ASSETS\_\_ base64 offline (L2-39). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/document.ts` | codigo | `apps/p2/` | [91L] Implementa renderPdfPage() com limite de 16M px, cancelamento por AbortSignal, texto e page.cleanup() (L42-91). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/errors.ts` | codigo | `apps/p2/` | [11L] Define erro PdfWorkerFailure com kind='worker' para falhas de inicialização ou transporte do Worker (L2-11). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/index.ts` | codigo | `apps/p2/` | [56L] Registra plugin PDF em apply() com locale sidebarPdf, pdfBodyDefinition e pdfBodyRegistration() (L22-56). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/locales.ts` | codigo | `apps/p2/` | [123L] Exporta dicionários i18n sidebarPdf (zh..pt) com chaves de zoom e extensão LocaleNamespaceMap (L4-123). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/pdf.tsx` | codigo | `apps/p2/` | [213L] Implementa PdfBody e PdfPage com renderização lazy por IntersectionObserver, duplo buffer e ZoomViewport (L45-213). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/runtime.ts` | codigo | `apps/p2/` | [112L] Implementa openPdf() com Worker Blob ESM, handshake WORKER\_READY, getDocument offline e dispose() idempotente (L19-112). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/store.ts` | codigo | `apps/p2/` | [52L] Declara createPdfStore() retendo página visível e ZoomPreference por TabId com page, zoom e forget (L27-52). |
| `packages/client/ui-sidebar-documentpreview/src/client/pdf/text.ts` | codigo | `apps/p2/` | [45L] Cria overlay de texto selecionável em pdfTextRenderer() via TextLayerBuilder e ResizeObserver (L13-45). |
| `packages/client/ui-sidebar-documentpreview/src/client/rpc.ts` | codigo | `apps/p2/plugins/workspace/contract.ts` | [93L] Define WorkspaceFilesReadRemote, hostFileOf(), createReadPage() e tipos de leitura de arquivo por sessão (L15-93). |
| `packages/client/ui-sidebar-documentpreview/src/client/store.ts` | codigo | `apps/p2/` | [268L] Declara createTextStore() e TextTabState por TabId para páginas, bytes completos, versão, scrollTop e wrap (L33-268). |
| `packages/client/ui-sidebar-documentpreview/src/client/text/TextBody.tsx` | codigo | `apps/p2/src/web/Code.tsx` | [34L] Renderiza páginas de texto puro linha a linha em TextBody() marcando alvo de navegação (L8-34). |
| `packages/client/ui-sidebar-documentpreview/src/client/text/index.ts` | codigo | `apps/p2/` | [26L] Registra fallback texto puro (PLAIN\_BODY\_ID, textBodyDefinition) em documentPreviews e slots via apply() (L8-26). |
| `packages/client/ui-sidebar-documentpreview/src/client/text/lines.ts` | codigo | `apps/p2/src/web/Code.tsx` | [94L] Provê linesOf(), loadedPages(), lastLineLoaded(), scrollToLine(), markLine() e clearLineMark() para linhas (L12-94). |
| `packages/client/ui-sidebar-documentpreview/src/client/zoom/ZoomViewport.module.css` | codigo | `apps/p2/` | [30L] Estiliza viewport de zoom (.frame, .scrollport, .surface e .revealZone) para modos fit-width e fixed (L1-30). |
| `packages/client/ui-sidebar-documentpreview/src/client/zoom/ZoomViewport.tsx` | codigo | `apps/p2/` | [215L] Implementa ZoomViewport e fitWidthZoom() com Ctrl+wheel ancorado no cursor, ResizeObserver e auto-hide (L31-215). |
| `packages/client/ui-sidebar-documentpreview/src/client/zoom/locales.ts` | codigo | `apps/p2/` | [82L] Define dicionários compartilhados zoomZh..zoomPt para rótulos de zoom em renderers (L2-82). |
| `packages/client/ui-sidebar-documentpreview/src/client/zoom/store.ts` | codigo | `apps/p2/` | [43L] Declara createZoomStore() isolando ZoomPreference por TabId com ações zoom e forget (L26-43). |
| `packages/client/ui-sidebar-documentpreview/src/client/zoom/types.ts` | codigo | `apps/p2/` | [14L] Define união ZoomPreference, padrão FIT\_WIDTH e interface ZoomLabels (L4-14). |
| `packages/client/ui-sidebar-documentpreview/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declara módulos TypeScript para folhas \*.module.css e \*.css (L1-6). |
| `packages/client/ui-sidebar-documentpreview/src/defaults.ts` | codigo | `apps/p2/` | [17L] Congela limites padrão OFFICE\_DEFAULTS (cache/leitores) e EXCEL\_DEFAULTS (bytes/células/timeout) (L5-17). |
| `packages/client/ui-sidebar-documentpreview/src/index.ts` | codigo | `apps/p2/` | [31L] Exporta schema Config (schemastery) de limites voláteis office/excel com apply() no-op no Host (L11-31). |
| `packages/client/ui-sidebar-documentpreview/src/types.ts` | codigo | `apps/p2/` | [32L] Define interfaces OfficeLimits, ExcelLimits e DocumentPreviewConfig compartilhadas Host/Client (L5-32). |
| `packages/client/ui-sidebar-documentpreview/tests/apply.client.spec.ts` | teste | `apps/p2/` | [189L] Testa registro e descarte de definições, slots, locales e RPCs. |
| `packages/client/ui-sidebar-documentpreview/tests/basic-html.client.spec.ts` | teste | `apps/p2/` | [53L] Testa sanitização de HTML estático contra navegação, scripts e templates. |
| `packages/client/ui-sidebar-documentpreview/tests/code-body.client.spec.tsx` | teste | `apps/p2/` | [185L] Testa renderização incremental Shiki, wrap e scrollport em CodeBody. |
| `packages/client/ui-sidebar-documentpreview/tests/code-registration.client.spec.tsx` | teste | `apps/p2/` | [98L] Testa ciclo de registro, sufixos, locale e remontagem de código. |
| `packages/client/ui-sidebar-documentpreview/tests/config.host.spec.ts` | teste | `apps/p2/` | [25L] Valida schema schemastery de limites Office/Excel e ativação Host. |
| `packages/client/ui-sidebar-documentpreview/tests/definition.client.spec.ts` | teste | `apps/p2/` | [171L] Testa basenameOf, textDefinition e precedência/veto no registro de abas. |
| `packages/client/ui-sidebar-documentpreview/tests/document-preview-license-bundle.client.spec.ts` | teste | `apps/p2/` | [117L] Verifica empacotamento lazy e inclusão de licenças PDF.js e Excel. |
| `packages/client/ui-sidebar-documentpreview/tests/document-registry.client.spec.ts` | teste | `apps/p2/` | [92L] Testa priorização, sufixos binários e unicidade em DocumentPreviewRegistry. |
| `packages/client/ui-sidebar-documentpreview/tests/document-seat.client.spec.tsx` | teste | `apps/p2/` | [184L] Testa seleção de implementações, sessão endereçada e paginação no slot. |
| `packages/client/ui-sidebar-documentpreview/tests/document-toolbar.client.spec.tsx` | teste | `apps/p2/` | [333L] Testa seletor de visualizadores, loading, reload, erro e binários. |
| `packages/client/ui-sidebar-documentpreview/tests/document-unviewable.client.spec.ts` | teste | `apps/p2/` | [25L] Testa classificação de sufixos binários não visualizáveis em unviewableBinaryPath. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-body.client.spec.tsx` | teste | `apps/p2/` | [148L] Testa ciclo de vida, avisos e erros em ExcelBody. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-convert.client.spec.ts` | teste | `apps/p2/` | [157L] Testa conversão XLSX com fórmulas, estilos, limites e épocas 1904. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-drawing-fixture.ts` | teste | `apps/p2/` | [27L] Fixture XLSX com gráfico DrawingML e formatação condicional. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-drawings.client.spec.ts` | teste | `apps/p2/` | [74L] Testa remoção de desenhos DrawingML preservando células e avisos. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-fixture.ts` | teste | `apps/p2/` | [111L] Fixtures XLSX multi-aba com fórmulas, XSS literal, datas e freeze. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-formats.client.spec.ts` | teste | `apps/p2/` | [139L] Testa conversão de planilhas XLS, BIFF, CSV, TSV e BOM. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-opc-fixture.ts` | teste | `apps/p2/` | [14L] Carregador de fixtures XLSX OPC produzidas por escritores independentes. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-opc.client.spec.ts` | teste | `apps/p2/` | [100L] Testa resolução OPC, aliases XML, comentários e tabelas XLSX. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-opening-fixture.ts` | teste | `apps/p2/` | [36L] Gera regressões XLSX para URIs Strict, caixa de nomes e desenhos. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-opening.client.spec.ts` | teste | `apps/p2/` | [85L] Testa abertura XLSX com aliases OPC/case e rejeição de ambiguidade. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-parse.client.spec.ts` | teste | `apps/p2/` | [102L] Testa isolamento em Web Worker, timeout, cancelamento e validação Excel. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-readonly-panning.client.spec.ts` | teste | `apps/p2/` | [78L] Testa clamping de scroll ao panear planilha FortuneSheet somente leitura. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-registration.client.spec.ts` | teste | `apps/p2/` | [42L] Testa registro e descarte de definições, limites e locale Excel. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-worker.client.spec.ts` | teste | `apps/p2/` | [37L] Testa protocolo de mensagens e erros do Worker Excel. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-xml-fixture.ts` | teste | `apps/p2/` | [14L] Carregador de fixtures XLSX com variações de codificação XML. |
| `packages/client/ui-sidebar-documentpreview/tests/excel-xml.client.spec.ts` | teste | `apps/p2/` | [112L] Testa decodificação UTF-16, CDATA, relacionamentos e erros XML XLSX. |
| `packages/client/ui-sidebar-documentpreview/tests/face.client.spec.ts` | teste | `apps/p2/` | [439L] Testa contrato textFace/store para paginação, reload, gerações e abortos. |
| `packages/client/ui-sidebar-documentpreview/tests/failure-line.client.spec.ts` | teste | `apps/p2/` | [52L] Testa formatação failureLine e ações de recuperação em emptyFailureRecourse. |
| `packages/client/ui-sidebar-documentpreview/tests/fixtures.client.ts` | teste | `apps/p2/` | [198L] Harness compartilhado simulando store, textFace, useResource e slots de teste. |
| `packages/client/ui-sidebar-documentpreview/tests/fuzz/excel-worker.client.ts` | teste | `apps/p2/` | [29L] Worker isolado Node worker\_threads para execução do fuzzer XLSX. |
| `packages/client/ui-sidebar-documentpreview/tests/fuzz/generate.py` | teste | `apps/p2/` | [351L] Gerador Python de corpus XLSX com openpyxl, xlsxwriter e mutações. |
| `packages/client/ui-sidebar-documentpreview/tests/fuzz/run.client.ts` | teste | `apps/p2/` | [177L] Executor de campanha fuzz XLSX com oráculo e timeouts por worker. |
| `packages/client/ui-sidebar-documentpreview/tests/html-apply.client.spec.ts` | teste | `apps/p2/` | [77L] Testa registro HTML, locale, descarte e resolução readRelated por sessão. |
| `packages/client/ui-sidebar-documentpreview/tests/html-body.client.spec.tsx` | teste | `apps/p2/` | [296L] Testa sandbox, Blob URL, reload de dependências e preferências em HtmlBody. |
| `packages/client/ui-sidebar-documentpreview/tests/html-bootstrap.client.spec.ts` | teste | `apps/p2/` | [66L] Testa serialização bootstrap HTML, Blob resources e validação UTF-8. |
| `packages/client/ui-sidebar-documentpreview/tests/html-pack.client.spec.ts` | teste | `apps/p2/` | [99L] Testa empacotamento packHtml, limites de bytes/contagem e cancelamento. |
| `packages/client/ui-sidebar-documentpreview/tests/html-read-relative.client.spec.ts` | teste | `apps/p2/` | [91L] Testa resolução relativa segura, observação de dependências e recusa de paths. |
| `packages/client/ui-sidebar-documentpreview/tests/image-body.client.spec.tsx` | teste | `apps/p2/` | [169L] Testa tipos MIME, Blob URL, zoom, menu de contexto e erros em ImageBody. |
| `packages/client/ui-sidebar-documentpreview/tests/image-pan.client.spec.ts` | teste | `apps/p2/` | [137L] Testa arrasto/panning com pointer capture e troca drag vs pan. |
| `packages/client/ui-sidebar-documentpreview/tests/image-registration.client.spec.ts` | teste | `apps/p2/` | [90L] Testa registro, sufixos binários, locale e retenção de aba de imagem. |
| `packages/client/ui-sidebar-documentpreview/tests/lines.client.spec.ts` | teste | `apps/p2/` | [43L] Testa aritmética de páginas em linesOf, loadedPages e lastLineLoaded. |
| `packages/client/ui-sidebar-documentpreview/tests/loading-indicator.client.spec.tsx` | teste | `apps/p2/` | [24L] Testa acessibilidade ARIA e modos inline/bloco de LoadingIndicator. |
| `packages/client/ui-sidebar-documentpreview/tests/markdown-body.client.spec.tsx` | teste | `apps/p2/` | [193L] Testa GFM, KaTeX, frontmatter YAML, imagens e streaming em MarkdownBody. |
| `packages/client/ui-sidebar-documentpreview/tests/markdown-frontmatter-fallback.client.spec.tsx` | teste | `apps/p2/` | [28L] Testa fallback verbatim quando o chunk de frontmatter YAML falha. |
| `packages/client/ui-sidebar-documentpreview/tests/markdown-path-images.client.spec.ts` | teste | `apps/p2/` | [58L] Testa resolução de URLs de imagem em markdownImageUrl e bloqueios. |
| `packages/client/ui-sidebar-documentpreview/tests/markdown-registration.client.spec.tsx` | teste | `apps/p2/` | [104L] Testa registro, locale reativo, slot e descarte de MarkdownBody. |
| `packages/client/ui-sidebar-documentpreview/tests/office-cache.client.spec.ts` | teste | `apps/p2/` | [395L] Testa dedup, limites, reautorização e gerações em OfficePreviewCache. |
| `packages/client/ui-sidebar-documentpreview/tests/office-font-notice.client.spec.tsx` | teste | `apps/p2/` | [83L] Testa diálogo acessível e foco do aviso de fontes ausentes Office. |
| `packages/client/ui-sidebar-documentpreview/tests/office-registration.client.spec.ts` | teste | `apps/p2/` | [281L] Testa registro Office, mapeamento de falhas Host e reset de conexão. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-assets.client.spec.ts` | teste | `apps/p2/` | [39L] Testa decodificação offline de assets PDF.js e isolamento de buffers. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-body.client.spec.tsx` | teste | `apps/p2/` | [458L] Testa paginação lazy, zoom, texto selecionável, duplo buffer e erros PDF. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-document.client.spec.ts` | teste | `apps/p2/` | [108L] Testa cancelamento síncrono, limite 16M px e cleanup em renderPdfPage. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-fixture.ts` | teste | `apps/p2/` | [56L] Gerador determinístico de bytes PDF 1.7 para testes. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-registration.client.spec.ts` | teste | `apps/p2/` | [92L] Testa lazy loading, registro e retenção por aba do plugin PDF. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-runtime.client.spec.ts` | teste | `apps/p2/` | [234L] Testes do ciclo de vida do worker PDF.js. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-smoke.client.spec.ts` | teste | `apps/p2/` | [64L] Smoke test de renderização PDF.js em worker\_threads. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-store.client.spec.ts` | teste | `apps/p2/` | [25L] Testes de isolamento por aba no createPdfStore. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-text.client.spec.ts` | teste | `apps/p2/` | [83L] Testes de camada de texto e ResizeObserver no PDF. |
| `packages/client/ui-sidebar-documentpreview/tests/pdf-worker.fixture.mjs` | teste | `apps/p2/` | [19L] Fixture WorkerMessageHandler para smoke test do PDF.js. |
| `packages/client/ui-sidebar-documentpreview/tests/renderer-loading.client.spec.tsx` | teste | `apps/p2/` | [324L] Testes de carregamento via renderer e OfficeBody. |
| `packages/client/ui-sidebar-documentpreview/tests/resource-group.client.spec.ts` | teste | `apps/p2/` | [90L] Testes de assinatura e invalidação em ResourceGroup. |
| `packages/client/ui-sidebar-documentpreview/tests/rpc.client.spec.ts` | teste | `apps/p2/` | [41L] Testes de hostFileOf e leitura paginada RPC. |
| `packages/client/ui-sidebar-documentpreview/tests/store.client.spec.ts` | teste | `apps/p2/` | [106L] Testes do store de páginas e baseline de leitura. |
| `packages/client/ui-sidebar-documentpreview/tests/summary-preview.client.spec.tsx` | teste | `apps/p2/` | [27L] Testes de SummaryPreview com Markdown ou estado expirado. |
| `packages/client/ui-sidebar-documentpreview/tests/text-preview.client.spec.tsx` | teste | `apps/p2/` | [987L] Testes de paginação, navegação e scroll em TextPreview. |
| `packages/client/ui-sidebar-documentpreview/tests/text-title.client.spec.tsx` | teste | `apps/p2/` | [28L] Testes de ícone e título em TextTitle. |
| `packages/client/ui-sidebar-documentpreview/tests/xls-fixture.ts` | teste | `apps/p2/` | [41L] Fixture BIFF8 para gerar planilhas XLS legadas. |
| `packages/client/ui-sidebar-documentpreview/tests/zoom-store.client.spec.ts` | teste | `apps/p2/` | [19L] Testes de preferências de zoom por aba no createZoomStore. |
| `packages/client/ui-sidebar-documentpreview/tests/zoom-viewport.client.spec.tsx` | teste | `apps/p2/` | [208L] Testes de ZoomViewport, fitWidthZoom e controles temporizados. |
| `packages/client/ui-sidebar-documentpreview/tsdown.config.ts` | codigo | `apps/p2/src/hosts/bundles.ts` | [110L] Configura build tsdown/Rolldown com plugins pdfWorker (L57-L68), excelWorker (L71-L98), banners de licença e pdfAssets em base64 (L46-L54). |
| `packages/client/ui-sidebar-files/src/client/FileNavigator.tsx` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [431L] Componente FileNavigator (L214-L431) renderiza barra de busca, divisor de redimensionamento, estado ARIA e slot sidebar.files.tree por painel. |
| `packages/client/ui-sidebar-files/src/client/FileTree.module.css` | codigo | `apps/p2/` | [119L] Estilos CSS Modules de FileTree para indentação, seleção atual, itens ocultos e destaque .match (L1-L119). |
| `packages/client/ui-sidebar-files/src/client/FileTree.tsx` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [318L] Fábrica FileTree/FileTreeView (L307-L318) agrupa entradas planas em levelsOf (L161-L182), ordena diretórios em orderOf (L189-L194) e renderiza slot accessory. |
| `packages/client/ui-sidebar-files/src/client/FilesBody.module.css` | codigo | `apps/p2/` | [573L] Estilos CSS Modules do FilesBody e FileNavigator com modos push/overlay/fill, :has() e painel de configurações (L1-L573). |
| `packages/client/ui-sidebar-files/src/client/FilesBody.tsx` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [122L] Componente FilesBody (L40-L122) renderiza cabeçalho da aba files (caminho, recarga, busca, ações) acima do slot sidebar.files.navigator. |
| `packages/client/ui-sidebar-files/src/client/FilesTitle.tsx` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [25L] Componente FilesTitle (L17-L25) exibe o ícone FileTypeIcon de pasta e o título da aba na barra lateral. |
| `packages/client/ui-sidebar-files/src/client/NavigatorToggle.tsx` | codigo | `apps/p2/plugins/workspace/web.tsx` | [67L] Fábrica NavigatorToggle (L43-L68) renderiza o botão de alternância do navegador de arquivos nos cabeçalhos de preview. |
| `packages/client/ui-sidebar-files/src/client/SearchSettings.tsx` | codigo | `apps/p2/` | [155L] Diálogo SearchSettings (L37-L155) edita rascunho de regras de exclusão e opção .gitignore preservando foco por teclado. |
| `packages/client/ui-sidebar-files/src/client/definition.tsx` | codigo | `apps/p2/plugins/workspace/commands.tsx` | [40L] Define FILES\_KIND/FILES\_ID e filesDefinition (L25-L40) registrando o tipo de aba built-in e sua entrada no guia. |
| `packages/client/ui-sidebar-files/src/client/directory-node.ts` | codigo | `apps/p2/plugins/workspace/environment.ts` | [156L] Classe DirectoryNode (L5-L156) gerencia watch e listagem coalescida por diretório expandido com pausa autoRefresh e restauração recursiva. |
| `packages/client/ui-sidebar-files/src/client/face.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [960L] Fábrica filesFace (L396-L960) controla ciclo de vida por painel, watches, buscas, auto-revelação de arquivo e foco/redimensionamento fora do React. |
| `packages/client/ui-sidebar-files/src/client/index.ts` | codigo | `apps/p2/plugins/workspace/web.tsx` | [185L] Plugin Cordis cliente apply (L72-L185) registra dicionários, atalho workspace.files, fábricas e slots da aba files. |
| `packages/client/ui-sidebar-files/src/client/locales.ts` | codigo | `apps/p2/` | [478L] Define dicionários i18n em oito idiomas (zh, en, ja, es, fr, de, ru, pt) para o namespace sidebarFiles (L15-L478). |
| `packages/client/ui-sidebar-files/src/client/navigator-layout.ts` | codigo | `apps/p2/src/web/SidePanel.tsx` | [7L] Exporta limiares responsivos FILL\_BELOW (L4) e FULLSCREEN\_QUERY (L7) compartilhados entre CSS e observer DOM. |
| `packages/client/ui-sidebar-files/src/client/search-preferences.ts` | codigo | `apps/p2/` | [116L] Fábrica createSearchPreferenceBook (L82-L116) persiste em localStorage preferências de busca por raiz via workspaceKey (L38-L43). |
| `packages/client/ui-sidebar-files/src/client/search-rules.ts` | codigo | `apps/p2/plugins/workspace/protocol.ts` | [233L] Normaliza e valida regras de exclusão em normalizeRulePath (L70-L82), define padrões defaultRules (L88-L90) e serializa deltas. |
| `packages/client/ui-sidebar-files/src/client/search-tree.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [74L] Constrói árvore expandida de resultados em buildSearchTree (L34-L59) e calcula faixas de destaque Unicode em matchRanges (L70-L74). |
| `packages/client/ui-sidebar-files/src/client/search-workspace.ts` | codigo | `apps/p2/plugins/workspace/protocol.ts` | [67L] Define tipos WorkspaceSearchRequest/Answer (L13-L45) e adaptador createSearch (L65-L67) sobre remote.workspaceFiles.search. |
| `packages/client/ui-sidebar-files/src/client/store.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [478L] Define createFilesStore (L312-L476) por painel, geometria navigatorGeometry (L46-L59) e resolução de caminho locateFile/relativeFileOf (L211-L248). |
| `packages/client/ui-sidebar-files/src/client/workspace-tree.ts` | codigo | `apps/p2/plugins/workspace/Workspace.tsx` | [131L] Adapta estado da árvore em workspaceEntries (L79-L87), workspaceDirectories (L98-L120), searchDirectories (L128-L131) e mensagens failureLine. |
| `packages/client/ui-sidebar-files/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declara módulos TypeScript para \*.module.css e \*.css (L1-L6). |
| `packages/client/ui-sidebar-files/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada host vazia apply (L4) mantendo toda a lógica do painel de arquivos no lado cliente. |
| `packages/client/ui-sidebar-files/tests/apply.client.spec.ts` | teste | `apps/p2/` | [291L] Testes de registro Cordis, atalho e descarte do plugin. |
| `packages/client/ui-sidebar-files/tests/definition.client.spec.ts` | teste | `apps/p2/` | [51L] Testes de definição e entrada de guia em filesDefinition. |
| `packages/client/ui-sidebar-files/tests/directory-node.client.spec.ts` | teste | `apps/p2/` | [304L] Testes de watches, coalescência e fechamento de DirectoryNode. |
| `packages/client/ui-sidebar-files/tests/face.client.spec.ts` | teste | `apps/p2/` | [615L] Testes de filesFace: retenção por aba, revelação e falhas. |
| `packages/client/ui-sidebar-files/tests/file-tree-factory.client.spec.tsx` | teste | `apps/p2/` | [59L] Testes de composição de slots acessórios em FileTree. |
| `packages/client/ui-sidebar-files/tests/file-tree-interactions.client.spec.tsx` | teste | `apps/p2/` | [65L] Testes de interação isolada de acessórios em FileTree. |
| `packages/client/ui-sidebar-files/tests/file-tree.client.spec.tsx` | teste | `apps/p2/` | [313L] Testes jsdom de FileTree, ordenação natural, destaque e estados. |
| `packages/client/ui-sidebar-files/tests/files-body.client.spec.tsx` | teste | `apps/p2/` | [458L] Testes de FilesBody, recarga, menu contextual e busca colapsável. |
| `packages/client/ui-sidebar-files/tests/files-navigator.client.spec.tsx` | teste | `apps/p2/` | [857L] Testes de FileNavigator, geometria responsiva, foco e localização. |
| `packages/client/ui-sidebar-files/tests/files-title.client.spec.tsx` | teste | `apps/p2/` | [22L] Teste de renderização do título e ícone de FilesTitle. |
| `packages/client/ui-sidebar-files/tests/mount.client.tsx` | teste | `apps/p2/` | [360L] Fixture mountBody e mountNavigator com ResizeObserver simulado. |
| `packages/client/ui-sidebar-files/tests/navigation.client.spec.tsx` | teste | `apps/p2/` | [356L] Testes de navegação entre abas e recolhimento em largura estreita. |
| `packages/client/ui-sidebar-files/tests/scripted-list.client.ts` | teste | `apps/p2/` | [86L] Fixture scriptedList para controlar listagens assíncronas pendentes. |
| `packages/client/ui-sidebar-files/tests/scripted-watch.client.ts` | teste | `apps/p2/` | [109L] Fixture DirectoryWatch e DirectoryWatches para streams assíncronos. |
| `packages/client/ui-sidebar-files/tests/search-face.client.spec.ts` | teste | `apps/p2/` | [249L] Testes de busca no face, cancelamento AbortSignal e preferências. |
| `packages/client/ui-sidebar-files/tests/search-fixture.client.ts` | teste | `apps/p2/` | [91L] Fixture scriptedSearch e memoryBook para testes de busca. |
| `packages/client/ui-sidebar-files/tests/search-preferences.client.spec.ts` | teste | `apps/p2/` | [119L] Testes de persistência em localStorage de createSearchPreferenceBook. |
| `packages/client/ui-sidebar-files/tests/search-rules.client.spec.ts` | teste | `apps/p2/` | [239L] Testes de normalizeRulePath, regras padrão e desserialização segura. |
| `packages/client/ui-sidebar-files/tests/search-tree.client.spec.ts` | teste | `apps/p2/` | [86L] Testes de buildSearchTree e intervalos literais de matchRanges. |
| `packages/client/ui-sidebar-files/tests/search.client.spec.tsx` | teste | `apps/p2/` | [666L] Testes de UI da barra, diálogo de exclusões e teclado. |
| `packages/client/ui-sidebar-files/tests/store.client.spec.ts` | teste | `apps/p2/` | [237L] Testes do createFilesStore para cache, expansão e busca por painel. |
| `packages/client/ui-sidebar-files/tests/tree-fixture.client.tsx` | teste | `apps/p2/` | [42L] Fixture TreeFixture que injeta slots locais em FileTree. |
| `packages/client/ui-sidebar-files/tests/watch.client.spec.ts` | teste | `apps/p2/` | [134L] Testes de createWatch sobre FakeRemote e descarte de stream. |
| `packages/client/ui-sidebar-files/tests/workspace-tree.client.spec.ts` | teste | `apps/p2/` | [99L] Testes de workspaceEntries, workspaceDirectories e filtragem de ocultos. |
| `packages/client/ui-sidebar-files/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown via clientBundle (L3). |
| `packages/client/ui-sidebar-right/src/client/contract/params.ts` | codigo | `apps/p2/` | [52L] Declara mapas extensíveis SidebarRightResourceParamsMap (L23) e SidebarRightTabParamsMap (L32) para parâmetros de navegação. |
| `packages/client/ui-sidebar-right/src/client/contract/seed.ts` | codigo | `apps/p2/` | [64L] Define defaultSeed (L27-L34), esquema pageAddress (L46-L48) e detecção de abas transientes isContentTab (L62-L64). |
| `packages/client/ui-sidebar-right/src/client/contract/slots.ts` | codigo | `apps/p2/src/web/view-kinds.ts` | [271L] Estende SlotMap (L41-L106) e LocaleNamespaceMap (L36-L39) com contratos SidebarRightTabInfo (L185-L209) e SidebarRightTabActions (L156-L182). |
| `packages/client/ui-sidebar-right/src/client/focus.ts` | codigo | `apps/p2/` | [137L] Implementa sidebarTargetFromElement (L24-L47), visibleSidebarPane (L56-L66) e observeSidebarFocus (L73-L137) via MutationObserver para reter foco no DOM. |
| `packages/client/ui-sidebar-right/src/client/index.ts` | codigo | `apps/p2/plugins/views/web.tsx` | [319L] Plugin Cordis apply (L108-L319) que provê sidebarRight/sidebarRightTabs e registra slots, menus, atalhos, foco e guia. |
| `packages/client/ui-sidebar-right/src/client/labels.ts` | codigo | `apps/p2/` | [44L] Projeta traduções e atalhos efetivos em DockLabels via dockLabels (L22-L44). |
| `packages/client/ui-sidebar-right/src/client/locales.ts` | codigo | `apps/p2/` | [346L] Define dicionários do namespace sidebarRight em oito idiomas com zh (L10-L49) e en (L55-L94). |
| `packages/client/ui-sidebar-right/src/client/persistence.ts` | codigo | `apps/p2/plugins/views/layout-store.ts` | [115L] Valida grafo via validateReferences (L28-L58) e persiste layouts em localStorage com readSidebarLayout (L77-L93) e writeSidebarLayout (L100-L105). |
| `packages/client/ui-sidebar-right/src/client/service.ts` | codigo | `apps/p2/src/web/SidePanel.tsx` | [890L] Implementa createSidebarRightController (L94-L132) e SidebarRightController (L318-L890) gerenciando abertura, split, float, dock, foco e alvos. |
| `packages/client/ui-sidebar-right/src/client/session-view.ts` | codigo | `apps/p2/` | [91L] Controla ciclo de retenção por sessão em SidebarSessionView (L13-L91) com retainTab (L60-L75) e dispose (L84-L90). |
| `packages/client/ui-sidebar-right/src/client/session-views.ts` | codigo | `apps/p2/` | [80L] Gerencia conjunto de views ativas e retidas em SidebarSessionViews (L17-L80) com poda via prune (L67-L73). |
| `packages/client/ui-sidebar-right/src/client/shell/ExpandButton.module.css` | codigo | `apps/p2/` | [21L] Estilos do botão expandido (.button L2, .expanded L14, .icon L19). |
| `packages/client/ui-sidebar-right/src/client/shell/ExpandButton.tsx` | codigo | `apps/p2/plugins/workspace/web.tsx` | [56L] Renderiza ExpandButton (L35-L56) no cabeçalho da conversa para reabrir a barra recolhida. |
| `packages/client/ui-sidebar-right/src/client/shell/RightbarRoot.tsx` | codigo | `apps/p2/src/web/AppLayout.tsx` | [38L] Renderiza RightbarRoot (L34-L38) e SessionView (L17-L27) mantendo subárvores retidas ocultas por hidden. |
| `packages/client/ui-sidebar-right/src/client/shell/SidebarRight.module.css` | codigo | `apps/p2/` | [305L] Estilos de .panel (L37), transição lateral com @starting-style (L93), insets macOS/Windows e keyframes flashOdd/flashEven (L290-L298). |
| `packages/client/ui-sidebar-right/src/client/shell/SidebarRight.tsx` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [468L] Renderiza RightbarSeat (L391-L468), SidebarPanel (L316-L382) e TabSlot (L207-L229) sobre DockLayout com syncPresentation e getAnimations. |
| `packages/client/ui-sidebar-right/src/client/shell/TabMenuContent.tsx` | codigo | `apps/p2/` | [19L] Encapsula itens de menu da aba no SessionProvider retido em TabMenuContent (L10-L19). |
| `packages/client/ui-sidebar-right/src/client/shell/close-focus.ts` | codigo | `apps/p2/` | [35L] Preserva foco após mutações síncronas via flushSync em openWithPaneFocus (L13-L17) e closeWithPaneFocus (L26-L35). |
| `packages/client/ui-sidebar-right/src/client/shell/flash.ts` | codigo | `apps/p2/` | [29L] Aplica e limpa atributo data-sidebar-right-flash em flashPane (L10-L29) via eventos animationstart/end/cancel. |
| `packages/client/ui-sidebar-right/src/client/shortcuts.ts` | codigo | `apps/p2/` | [100L] Registra atalhos sidebar.right.toggle, pane.split, pane.fullscreen.toggle, page.close e page.refresh em registerSidebarShortcuts (L17-L100). |
| `packages/client/ui-sidebar-right/src/client/stores.ts` | codigo | `apps/p2/plugins/views/layout-store.ts` | [523L] Shell de store por sessão sobre o dockkit com histórico atômico (advance L248-261), unicidade de páginas (arriving L232-238), roteamento por destino (planOpenIn L132-155) e persistência localStorage em createSidebarRightStore (L326-523). |
| `packages/client/ui-sidebar-right/src/client/tab-domain.ts` | codigo | `apps/p2/` | [212L] Domínio TabDomain (L77-212) que reconcilia ocorrências por (sessão, tabId) via sync (L97-112), fixa recursos com AbortSignal e fornece navegação e tabActions (hold L162-211). |
| `packages/client/ui-sidebar-right/src/client/tab-info.ts` | codigo | `apps/p2/plugins/views/Workbench.tsx` | [64L] Fábrica de hook de slot tabInfoFactory (L30-56) que deriva visibilidade, painel e navegação para useTabInfo, além de guideTabInfoFactory (L64-65). |
| `packages/client/ui-sidebar-right/src/client/tab-inventory.ts` | codigo | `apps/p2/src/web/session-panels.ts` | [61L] Inventário reativo SidebarTabInventory (L16-61) que lê layouts salvos no localStorage sem montar UI nem fixar recursos e publica abas abertas por sessão. |
| `packages/client/ui-sidebar-right/src/client/tab-registry.ts` | codigo | `apps/p2/src/web/view-kinds.ts` | [414L] Registro estático SidebarRightTabRegistry (L229-414) que resolve URIs via picomatch, canOpen e bandas de prioridade (extension/builtin/fallback) com shadowing em KindSlot. |
| `packages/client/ui-sidebar-right/src/client/tabs/guide/GuideBody.module.css` | codigo | `apps/p2/` | [131L] Folha CSS Modules do corpo da guia (.guide, .entry, .moreMenu) usando tokens de layout e tipografia. |
| `packages/client/ui-sidebar-right/src/client/tabs/guide/GuideBody.tsx` | codigo | `apps/p2/` | [178L] Componente GuideBody (L131-178) com slot encadeado sidebar.right.tab.guide, cápsulas EntryBox (L66-94), menu More (GuideMoreMenu L102-118) e corte de descrições acima de 4 entradas. |
| `packages/client/ui-sidebar-right/src/client/tabs/guide/GuideMoreIcon.tsx` | codigo | `apps/p2/` | [15L] Componente SVG estático GuideMoreIcon (L7-15) para o cartão More tools da guia da barra direita. |
| `packages/client/ui-sidebar-right/src/client/tabs/guide/GuideTitle.tsx` | codigo | `apps/p2/` | [57L] Exporta glifos SVG CompassGlyph (L18-25) e CubeGlyph (L35-42) e o título de aba GuideTitle (L49-57). |
| `packages/client/ui-sidebar-right/src/client/tabs/guide/definition.ts` | codigo | `apps/p2/` | [27L] Exporta GUIDE\_ID (L9) e guideDefinition (L20-27) registrando o tipo de página builtin 'guide' na barra lateral. |
| `packages/client/ui-sidebar-right/src/client/tabs/guide/guide-pins.ts` | codigo | `apps/p2/` | [45L] Estado em memória createGuidePins (L35-45) para fixar ou desafixar cartões da guia por kind:id, mantendo FIXED\_GUIDE\_KIND ('files') sempre visível. |
| `packages/client/ui-sidebar-right/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript de módulos \*.module.css e \*.css. |
| `packages/client/ui-sidebar-right/src/index.ts` | codigo | `apps/p2/` | [4L] Ponto de entrada host no-op apply() (L4) para o plugin puramente de cliente. |
| `packages/client/ui-sidebar-right/tests/apply.client.spec.ts` | teste | `apps/p2/` | [405L] Testes do ciclo apply/dispose, adoção de stores e menu de abas. |
| `packages/client/ui-sidebar-right/tests/close-focus.client.spec.ts` | teste | `apps/p2/` | [72L] Testes jsdom de preservação e restauração de foco ao fechar/abrir painéis. |
| `packages/client/ui-sidebar-right/tests/controller-harness.client.ts` | teste | `apps/p2/` | [61L] Harness de teste montando registro, controlador e store de sessão. |
| `packages/client/ui-sidebar-right/tests/expand-button.client.spec.tsx` | teste | `apps/p2/` | [111L] Testes de UI do ExpandButton em desktop e mobile com atalhos. |
| `packages/client/ui-sidebar-right/tests/flash.client.spec.tsx` | teste | `apps/p2/` | [65L] Testes jsdom de flashPane para brilho de revelação em painéis. |
| `packages/client/ui-sidebar-right/tests/focus.client.spec.ts` | teste | `apps/p2/` | [669L] Testes jsdom de foco, seleção de texto e atalhos de teclado. |
| `packages/client/ui-sidebar-right/tests/guide-body.client.spec.tsx` | teste | `apps/p2/` | [260L] Testes de renderização do GuideBody, pins, menu More e slots. |
| `packages/client/ui-sidebar-right/tests/guide-pins.client.spec.ts` | teste | `apps/p2/` | [54L] Testes unitários de createGuidePins e prefixo fixo files. |
| `packages/client/ui-sidebar-right/tests/open-destination.client.spec.ts` | teste | `apps/p2/` | [222L] Testes das transições de openResource com destination sidebar/float. |
| `packages/client/ui-sidebar-right/tests/persistence-validation.client.spec.ts` | teste | `apps/p2/` | [112L] Testes de rejeição de layouts inválidos ou corrompidos no localStorage. |
| `packages/client/ui-sidebar-right/tests/persistence.client.spec.ts` | teste | `apps/p2/` | [124L] Testes de restauração por sessão, limpeza de abas transientes e pins. |
| `packages/client/ui-sidebar-right/tests/seat.client.spec.tsx` | teste | `apps/p2/` | [1217L] Testes de integração do RightbarSeat com SlotTestRuntime, webview e animações. |
| `packages/client/ui-sidebar-right/tests/service.client.spec.ts` | teste | `apps/p2/` | [1006L] Testes unitários e de contrato do SidebarRightController e close handlers. |
| `packages/client/ui-sidebar-right/tests/session-views.client.spec.ts` | teste | `apps/p2/` | [114L] Testes de retenção de referências e ciclo de vida de SidebarSessionViews. |
| `packages/client/ui-sidebar-right/tests/sidebar-right-styles.client.spec.ts` | teste | `apps/p2/` | [43L] Testes de contrato regex sobre regras CSS de SidebarRight.module.css. |
| `packages/client/ui-sidebar-right/tests/stores.client.spec.ts` | teste | `apps/p2/` | [494L] Testes de histórico, splits, drops, floats e foco de createSidebarRightStore. |
| `packages/client/ui-sidebar-right/tests/tab-domain.client.spec.ts` | teste | `apps/p2/` | [230L] Testes unitários de ocorrências, pins, abort e ações do TabDomain. |
| `packages/client/ui-sidebar-right/tests/tab-info.client.spec.tsx` | teste | `apps/p2/` | [172L] Testes de vinculação e rejeição de registros não comitados em tabInfoFactory. |
| `packages/client/ui-sidebar-right/tests/tab-inventory.client.spec.ts` | teste | `apps/p2/` | [66L] Testes de inventário de abas salvas e resiliência a falhas de storage. |
| `packages/client/ui-sidebar-right/tests/tab-menu-content.client.spec.tsx` | teste | `apps/p2/` | [20L] Teste de isolamento do TabMenuContent para alvos fora da sessão. |
| `packages/client/ui-sidebar-right/tests/tab-registry.client.spec.ts` | teste | `apps/p2/` | [303L] Testes de glob picomatch, ranking por banda/especificidade e ciclo de vida. |
| `packages/client/ui-sidebar-right/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração de build tsdown via clientBundle. |
| `packages/client/ui-sidebar-terminal/src/client/AgentTerminalOpener.tsx` | codigo | `apps/p2/plugins/terminals/web.tsx` | [20L] Componente sem UI AgentTerminalOpener (L17-20) que vincula watchAgentTerminals() ao ciclo de vida do cabeçalho da sessão. |
| `packages/client/ui-sidebar-terminal/src/client/LazyTerminalBody.tsx` | codigo | `apps/p2/` | [14L] Wrapper React.lazy + Suspense LazyTerminalBody (L5-14) para carregar TerminalBody sob demanda junto ao xterm. |
| `packages/client/ui-sidebar-terminal/src/client/TerminalCleanup.module.css` | codigo | `apps/p2/` | [3L] Estilos da pilha fixa de notificações de falha de limpeza (.stack, .notice). |
| `packages/client/ui-sidebar-terminal/src/client/TerminalCleanup.tsx` | codigo | `apps/p2/` | [29L] Componente TerminalCleanup (L22-29, atualmente comentado em index.ts) exibindo alertas com botão de retry para falhas ao fechar terminais. |
| `packages/client/ui-sidebar-terminal/src/client/TerminalGuide.module.css` | codigo | `apps/p2/` | [12L] Estilos do cartão de lançamento de terminal na guia (.entry, .main, .menu, .trigger). |
| `packages/client/ui-sidebar-terminal/src/client/TerminalGuide.tsx` | codigo | `apps/p2/plugins/terminals/commands.tsx` | [83L] Cartão de guia TerminalGuide (L32-83) com atalho terminal.new e menu assíncrono de escolha de shell via loadShells/selectShell. |
| `packages/client/ui-sidebar-terminal/src/client/TerminalRecovery.tsx` | codigo | `apps/p2/` | [29L] Componente TerminalRecovery (L18-29, comentado em index.ts) que dispara restore() por sessão e oferece botão de retry se falhar. |
| `packages/client/ui-sidebar-terminal/src/client/TerminalTitle.module.css` | codigo | `apps/p2/` | [3L] Estilos do título editável e badges do terminal (.title, .name, .badge). |
| `packages/client/ui-sidebar-terminal/src/client/TerminalTitle.tsx` | codigo | `apps/p2/plugins/terminals/Terminal.tsx` | [70L] Componente TerminalTitle (L14-70) com badges Agent/Sandbox, título reativo e renomeação inline por duplo clique e teclado. |
| `packages/client/ui-sidebar-terminal/src/client/face.ts` | codigo | `apps/p2/` | [25L] Interfaces de injeção TerminalInjected/TerminalBodyInjected (L8-18) e augmentation de SidebarRightTabParamsMap para terminalId e shellPath. |
| `packages/client/ui-sidebar-terminal/src/client/index.ts` | codigo | `apps/p2/plugins/terminals/web.tsx` | [172L] Plugin Cordis apply(ctx) (L30-172) registrando atalho terminal.new, tipo de aba, retenção openTabs, slots de guia/corpo/título e watch de terminais do agente. |
| `packages/client/ui-sidebar-terminal/src/client/locales.ts` | codigo | `apps/p2/` | [199L] Dicionários de tradução do terminal em 8 idiomas (zh, en, ja, es, fr, de, ru, pt, L12-199) estendendo LocaleNamespaceMap. |
| `packages/client/ui-sidebar-terminal/src/client/terminal-cursor.ts` | codigo | `apps/p2/` | [61L] Helper observeTerminalCursor (L13-37) que mede cores computadas da célula no onRender do xterm e garante contraste WCAG &gt;= 3:1 no cursor DOM. |
| `packages/client/ui-sidebar-terminal/src/client/terminal-theme.ts` | codigo | `apps/p2/` | [104L] Classe TerminalTheme (L9-80) que observa sequências OSC 4/10/11/12/104/110-112 no xterm mantendo overrides do app separados dos defaults do tema. |
| `packages/client/ui-sidebar-terminal/src/client/terminal.module.css` | codigo | `apps/p2/` | [19L] Estilos da tela xterm, barra de status, erro, estado vazio e cursor CSS customizado. |
| `packages/client/ui-sidebar-terminal/src/client/terminal.tsx` | codigo | `apps/p2/plugins/terminals/Terminal.tsx` | [200L] Componentes TerminalBody (L24-70) e TerminalScreen (L83-181) gerenciando ciclo de vida xterm.js + FitAddon, janela de gesto para takeover, resize e ack de frames. |
| `packages/client/ui-sidebar-terminal/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript de módulos \*.module.css e \*.css. |
| `packages/client/ui-sidebar-terminal/src/index.ts` | codigo | `apps/p2/` | [4L] Ponto de entrada host no-op apply() (L4) do plugin de terminal. |
| `packages/client/ui-sidebar-terminal/tests/apply.client.spec.ts` | teste | `apps/p2/` | [268L] Testes do plugin Cordis client de terminal na barra lateral, atalhos e ciclo de vida de abas de agente. |
| `packages/client/ui-sidebar-terminal/tests/bundle-split.client.spec.ts` | teste | `apps/p2/` | [24L] Teste de code-split garantindo @xterm/xterm fora do bundle inicial client.js. |
| `packages/client/ui-sidebar-terminal/tests/cleanup.client.spec.tsx` | teste | `apps/p2/` | [57L] Testes de alertas e retry em TerminalCleanup após falha ao fechar terminal. |
| `packages/client/ui-sidebar-terminal/tests/recovery.client.spec.tsx` | teste | `apps/p2/` | [83L] Testes de TerminalRecovery cobrindo restauração inicial, retry e corrida entre sessões. |
| `packages/client/ui-sidebar-terminal/tests/terminal-body.client.spec.tsx` | teste | `apps/p2/` | [509L] Testes de TerminalBody e TerminalTitle cobrindo xterm, entrada humana, tema, resize e erros. |
| `packages/client/ui-sidebar-terminal/tests/terminal-cursor.client.spec.ts` | teste | `apps/p2/` | [51L] Testes de observeTerminalCursor para contraste de cursor via variáveis CSS. |
| `packages/client/ui-sidebar-terminal/tests/terminal-guide.client.spec.tsx` | teste | `apps/p2/` | [159L] Testes de TerminalGuide para descoberta de shells, atalhos e abort no unmount. |
| `packages/client/ui-sidebar-terminal/tests/terminal-theme.client.spec.ts` | teste | `apps/p2/` | [85L] Testes de TerminalTheme para parsing XParseColor e retenção de paleta OSC. |
| `packages/client/ui-sidebar-terminal/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-sidebar-terminal. |
| `packages/client/ui-sidebar/src/client/HeaderLeadingControls.module.css` | codigo | `apps/p2/` | [31L] Estilos CSS Module para .controls (L6-10) e .iconButton (L12-31) na barra shell.leading. |
| `packages/client/ui-sidebar/src/client/HeaderLeadingControls.tsx` | codigo | `apps/p2/plugins/web-shell/commands.tsx` | [64L] Define HeaderLeadingControls (L24-64) rendendo botoes de abrir sidebar e nova sessao em shell.leading conforme useRemoteAccess. |
| `packages/client/ui-sidebar/src/client/PanelIcon.tsx` | codigo | `apps/p2/` | [21L] Implementa PanelIcon (L10-12) e PanelTrailing (L19-21) adaptando slots registrados para icone e trailing de cada painel da sidebar. |
| `packages/client/ui-sidebar/src/client/SidebarRoot.module.css` | codigo | `apps/p2/` | [890L] Estilos CSS Module da sidebar com .quietBars (L141-147), .fading/.railIn (L150-195), topStrip (L202-214), Windows titlebar (L47-125) e scroll-state (L583-607). |
| `packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [447L] Implementa SidebarRoot (L147-447), PanelRow (L66-110) e PanelMoreMenu (L120-140) com crossfade de 150ms, useModalLayer, trackPointer e slots da sidebar. |
| `packages/client/ui-sidebar/src/client/contract/slots.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [282L] Declara contratos de slots e fabricas (SlotFactoryMap L21-35, SlotMap L36-102, SectionScroller L186-193, SidebarRootInjected L236-264) da sidebar. |
| `packages/client/ui-sidebar/src/client/index.ts` | codigo | `apps/p2/plugins/sessions/web.tsx` | [123L] Exporta apply (L53-123) sincronizando definicoes de paineis via syncPanels (L57-69), createPanelPins e registrando slots sidebar e shell.leading. |
| `packages/client/ui-sidebar/src/client/locales.ts` | codigo | `apps/p2/` | [116L] Define dicionarios de traducoes de ui-sidebar em oito idiomas (zh L4-15 ate pt L105-116) e o tipo SidebarKey (L18). |
| `packages/client/ui-sidebar/src/client/panel-pins.ts` | codigo | `apps/p2/plugins/sessions/sidebar-settings.ts` | [35L] Define FIXED\_PANEL\_ID (L5) e createPanelPins (L25-35) gerenciando estado em memoria dos paineis desafixados na sessao atual. |
| `packages/client/ui-sidebar/src/client/scroll-handoff.ts` | codigo | `apps/p2/` | [190L] Implementa createScrollHandoff (L109-190) dividindo eventos wheel via scrollSplit (L69-81) e autoscroll em drag via dragVelocity (L87-98) entre secoes e viewport. |
| `packages/client/ui-sidebar/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declaracao TypeScript ambiente para imports de CSS Modules. |
| `packages/client/ui-sidebar/src/index.ts` | codigo | `apps/p2/` | [4L] Entrada host no-op exportando apply vazia (L4). |
| `packages/client/ui-sidebar/tests/apply.client.spec.tsx` | teste | `apps/p2/` | [198L] Testes Cordis de registro de paineis e slots. |
| `packages/client/ui-sidebar/tests/panel-list.client.spec.tsx` | teste | `apps/p2/` | [578L] Testes jsdom de pinagem, ordenacao e acoes de paineis. |
| `packages/client/ui-sidebar/tests/panel-pins.client.spec.ts` | teste | `apps/p2/` | [57L] Testes unitarios de createPanelPins em memoria. |
| `packages/client/ui-sidebar/tests/pointer-scrollbars.client.spec.tsx` | teste | `apps/p2/` | [127L] Testes jsdom de visibilidade .quietBars por geometria. |
| `packages/client/ui-sidebar/tests/scroll-handoff.client.spec.ts` | teste | `apps/p2/` | [297L] Testes jsdom de wheel, momentum e drag em createScrollHandoff. |
| `packages/client/ui-sidebar/tests/scrollbar-quiet-styles.client.spec.ts` | teste | `apps/p2/` | [57L] Testes CSS de .quietBars e prefers-reduced-motion. |
| `packages/client/ui-sidebar/tests/sidebar-root.client.spec.tsx` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [764L] Testes unitários do shell SidebarRoot cobrindo foco ao colapsar/abrir drawer (L746-764). |
| `packages/client/ui-sidebar/tests/sidebar-snapshot.client.spec.tsx` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [128L] Testes de snapshot DOM da sidebar expandida, rail, locale e controles Windows (L1-128). |
| `packages/client/ui-sidebar/tests/sidebar-styles.client.spec.ts` | teste | `apps/p2/plugins/sessions/sidebar/NavRow.tsx` | [230L] Testes dos contratos CSS de SidebarRoot.module.css sobre rail, scroll e ações (L1-230). |
| `packages/client/ui-sidebar/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente com entrada lib/types/index.js (L1-3). |
| `packages/client/ui-skill/src/client/SkillReference.tsx` | codigo | `apps/p2/` | [28L] Componente SkillReference (L21-L28) renderiza ReferenceChip /name com preview interativo openSkill via SkillReferenceInjected (L6-L12). |
| `packages/client/ui-skill/src/client/SkillRow.module.css` | codigo | `apps/p2/` | [215L] CSS Module definindo layout compacto ToolRow, card de instruções e botão inspect de SkillRow. |
| `packages/client/ui-skill/src/client/SkillRow.tsx` | codigo | `apps/p2/src/tui/components/skill-invocation.ts` | [174L] Componente SkillRow (L103-L112) e StartedSkillRow (L114-L174) exibem resumo e disclosure de instruções da tool skill usando skillRowModel (L59-L74). |
| `packages/client/ui-skill/src/client/index.ts` | codigo | `apps/p2/plugins/prompt/web.tsx` | [263L] Plugin Cordis apply (L86-L263) registra SkillRow, SkillReference, skillReferenceRule e fonte '/' de skills com cache single-flight por sessão em fetchCatalog (L115-L149). |
| `packages/client/ui-skill/src/client/locales.ts` | codigo | `apps/p2/` | [103L] Define NS = 'skill' (L4) e dicionários i18n em 8 idiomas tipados por SkillKey (L19). |
| `packages/client/ui-skill/src/client/user-text-rules.ts` | codigo | `apps/p2/` | [36L] Exporta skillReferenceRule (L17-L36) para casar tokens /name confirmados em UserTextFacts.skillNames. |
| `packages/client/ui-skill/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientes para módulos \*.module.css e \*.css. |
| `packages/client/ui-skill/src/index.ts` | codigo | `apps/p2/` | [9L] Entrypoint Node no-op apply (L8-L9) para registro do pacote pure-UI no loader Cordis. |
| `packages/client/ui-skill/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [608L] Testes de registro, cache de catálogo, lexicon, onPick e preview em ui-skill. |
| `packages/client/ui-skill/tests/skill-row-styles.client.spec.ts` | teste | `apps/p2/` | [38L] Teste estático validando tokens de fonte compartilhados em SkillRow.module.css. |
| `packages/client/ui-skill/tests/skill-row.client.spec.tsx` | teste | `apps/p2/` | [170L] Testes de renderização de SkillRow nos estados preparing, running, ok, error e stopped. |
| `packages/client/ui-skill/tests/user-text-rules.client.spec.ts` | teste | `apps/p2/` | [72L] Testes de matching, limites de palavra e memoização de skillReferenceRule. |
| `packages/client/ui-skill/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown clientBundle do pacote ui-skill. |
| `packages/client/ui-slots/src/index.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [1752L] Núcleo puro de slots SlotCore (L1053-L1752) com interfaces augmentation SlotMap/SlotFactoryMap, PropsRenderSlots, shadowing e teardown em cascata releaseChildren. |
| `packages/client/ui-slots/src/renderer.ts` | codigo | `apps/p2/src/runtime/web.tsx` | [286L] Contratos sem React entre host de slots e renderizador (SlotRendererHost L135-L265, SlotRenderer L268-L276, LocaleFace, SlotScopeAdapter). |
| `packages/client/ui-slots/src/store.ts` | codigo | `apps/p2/` | [17L] Reexporta contratos agnósticos de store (StoreHandle, PropsStore, DefineStore) de dsh-client-store. |
| `packages/client/ui-slots/tests/core.client.spec.ts` | teste | `apps/p2/` | [434L] Testes de ciclo de vida, shadowing, escopo de store e assinaturas de SlotCore. |
| `packages/client/ui-slots/tests/dynamic-keys.client.spec.ts` | teste | `apps/p2/` | [53L] Testes de lookup dinâmico specDynamic, inject de slot e isLive em SlotCore. |
| `packages/client/ui-slots/tests/type-chain.client.spec.tsx` | teste | `apps/p2/` | [427L] Testes compile-time positivos e @ts-expect-error da cadeia de tipos de SlotCore e factories. |
| `packages/client/ui-slots/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração tsdown staticLinked do pacote ui-slots. |
| `packages/client/ui-subagent/src/client/SubagentCatalog.module.css` | codigo | `apps/p2/` | [525L] CSS Module estilizando switcher ancorado de subagentes, linhas densas do painel, conectores de árvore e métricas. |
| `packages/client/ui-subagent/src/client/SubagentCatalog.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [602L] Árvore compartilhada CatalogTree (L538-L602) com deriveCatalogs (L458-L479), progressOf (L487-L489), métricas de duração/tokens e navegação por teclado. |
| `packages/client/ui-subagent/src/client/SubagentHeaderLineage.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [245L] Renderiza breadcrumb e dropdown hover/teclado (`Switcher`L67-L208,`SubagentHeaderLineage` L216-L245) para trocar entre subagentes irmãos. |
| `packages/client/ui-subagent/src/client/SubagentReadOnlyComposer.module.css` | codigo | `apps/p2/src/web/style.css` | [20L] Estiliza container `.frame` (L1-L20) do banner read-only que substitui o composer em subagentes one-shot. |
| `packages/client/ui-subagent/src/client/SubagentReadOnlyComposer.tsx` | codigo | `apps/p2/plugins/chat/web.tsx` | [31L] Componente `SubagentReadOnlyComposer`(L19-L31) exibe aviso`role="status"`explicando modo`one-shot`ou`unknown` sem input. |
| `packages/client/ui-subagent/src/client/SubagentsSection.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [170L] Implementa seção dobrável (`SubagentsSection`L95-L140,`sectionOrder`L66-L81), progresso (`SubagentsProgress`L147-L153) e indicador (`SubagentsRunningIndicator` L161-L170). |
| `packages/client/ui-subagent/src/client/index.ts` | codigo | `apps/p2/plugins/subagents/web.tsx` | [133L] Plugin cliente Cordis (`apply`L59-L133) registra locales,`registerSidebarChat`e slots de lineage, painel e composer read-only (`selectReadOnlySubagent` L46-L52). |
| `packages/client/ui-subagent/src/client/locales.ts` | codigo | `apps/p2/` | [407L] Define dicionários i18n do namespace `subagent`(`NS`L4) em 8 idiomas a partir da fonte`zh` (L7-L54). |
| `packages/client/ui-subagent/src/client/sidebar-chat/SessionDropZone.module.css` | codigo | `apps/p2/` | [74L] Estiliza alvo fixo `.zone`(L9-L16) e cartão`.card`(L18-L48) com estados`[data-quiet]`/`[data-active]` para drop de sessões. |
| `packages/client/ui-subagent/src/client/sidebar-chat/SessionDropZone.tsx` | codigo | `apps/p2/` | [107L] Portal `SessionDropZone`(L50-L64) e`DropTarget` (L66-L107) renderizam zonas de drop na sidebar direita durante arraste de sessão. |
| `packages/client/ui-subagent/src/client/sidebar-chat/SidebarChat.module.css` | codigo | `apps/p2/` | [7L] Define layout flex `.root`(L1-L7) ocupando 100% do painel da aba`SidebarChatTab`. |
| `packages/client/ui-subagent/src/client/sidebar-chat/index.tsx` | codigo | `apps/p2/` | [337L] Registra protocolo `subagentchat`(`subagentChatResourceProvider`L113-L130), aba`SidebarChatTab`(L264-L279),`ConversationSlotPanel`(L241-L258) e`trackSessionDrags` (L179-L224). |
| `packages/client/ui-subagent/src/client/subagents-store.ts` | codigo | `apps/p2/` | [38L] Cria store reativa por sessão (`createSubagentsSectionStore`L24-L38) persistindo estado`unfolded` da lista de subagentes. |
| `packages/client/ui-subagent/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações de tipos TypeScript para imports `*.module.css`e`*.css` (L1-L6). |
| `packages/client/ui-subagent/src/index.ts` | codigo | `apps/p2/` | [9L] Stub host vazio (`apply` L9) apenas para descoberta do plugin cliente pelo loader Cordis. |
| `packages/client/ui-subagent/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [225L] Testes Vitest de registro de slots e seleção de composer read-only. |
| `packages/client/ui-subagent/tests/conversation-ui.client.spec.tsx` | teste | `apps/p2/` | [1705L] Testes jsdom de árvore, ordenação, dobra, progresso e switcher de subagentes. |
| `packages/client/ui-subagent/tests/session-drop.client.spec.tsx` | teste | `apps/p2/` | [219L] Testes jsdom de rastreamento de arraste e alvos `SessionDropZone`. |
| `packages/client/ui-subagent/tests/sidebar-chat.client.spec.tsx` | teste | `apps/p2/` | [290L] Testes de endereçamento, ciclo de vida de recurso e slots `SidebarChatTab`. |
| `packages/client/ui-subagent/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração `tsdown`delegando para`clientBundle`com externo`lib/types/index.js` (L1-L3). |
| `packages/client/ui-theme/src/boot-theme.ts` | codigo | `apps/p2/src/hosts/web.ts` | [64L] Gera CSS e script inline pre-paint (`bootThemeInjections`L55-L64,`bootThemeBodyScript` L28-L44) fixando esquema, tamanhos e fontes. |
| `packages/client/ui-theme/src/client/AppearanceRow.module.css` | codigo | `apps/p2/` | [68L] Estiliza grupo `.group`(L4-L10) e cartões`.themeCube`/`.selected` (L29-L68) do seletor de aparência. |
| `packages/client/ui-theme/src/client/AppearanceRow.tsx` | codigo | `apps/p2/src/web/ThemeButton.tsx` | [63L] Componente `AppearanceRow`(L42-L63) renderiza três botões (`CUBES` L31-L35: claro, escuro, sistema) sincronizados via store. |
| `packages/client/ui-theme/src/client/FontFamilyRow.module.css` | codigo | `apps/p2/` | [18L] Estiliza campo `.field` (L3-L18) para edição de lista de fontes em configurações. |
| `packages/client/ui-theme/src/client/FontFamilyRow.tsx` | codigo | `apps/p2/` | [66L] Componente `FontFamilyRow`(L35-L66) edita lista de fontes por papel com normalização em`onBlur`/Enter (guardado de IME). |
| `packages/client/ui-theme/src/client/FontSettingsGroup.module.css` | codigo | `apps/p2/` | [8L] Remove borda inferior da última linha visível dentro de `.group` (L5-L8). |
| `packages/client/ui-theme/src/client/FontSettingsGroup.tsx` | codigo | `apps/p2/` | [57L] Agrupa linha principal de tamanho `text`e região colapsável (`FontSettingsGroup`L34-L57) para fontes/tamanhos`code`e`terminal`. |
| `packages/client/ui-theme/src/client/FontSizeRow.module.css` | codigo | `apps/p2/` | [168L] Estiliza linha de tamanho `.row`(L5-L20), pill`.stepper`(L60-L84), setas`.arrows`(L90-L139) e botão`.expander` (L142-L168). |
| `packages/client/ui-theme/src/client/FontSizeRow.tsx` | codigo | `apps/p2/` | [99L] Componente `FontSizeRow`(L49-L99) exibe stepper numérico com limites`FONT_SIZE_SPECS` e botão expansor opcional. |
| `packages/client/ui-theme/src/client/icon-sprite.ts` | codigo | `apps/p2/src/web/icons.tsx` | [57L] Injeta `<svg data-dsh-icon-sprite>`no DOM (`installIconSprite`L31-L57) e atualiza`<symbol>`via`toSymbol`(L16-L23) em`theme/change`. |
| `packages/client/ui-theme/src/client/index.ts` | codigo | `apps/p2/src/web/theme.ts` | [654L] Plugin e serviço `ThemeRuntime`(L182-L441) gerenciando tema ativo, camadas`overrideTokens`, validação de ícones, fontes, atalhos desktop e slots em Settings. |
| `packages/client/ui-theme/src/client/locales.ts` | codigo | `apps/p2/` | [236L] Dicionários i18n de `settings.theme`em 8 idiomas baseados nas chaves`zh` (L4-L30). |
| `packages/client/ui-theme/src/client/settings-store.ts` | codigo | `apps/p2/` | [70L] Stores reativas (`createAppearanceRowStore`L26-L37,`createFontRowStore`L58-L70) espelhando snapshots de`ThemeRuntime` por revisão. |
| `packages/client/ui-theme/src/client/styles.ts` | codigo | `apps/p2/src/hosts/web/main.tsx` | [43L] Importa folhas CSS do tema (L3-L10) e publica `--dsh-hairline-width`reativo a`devicePixelRatio`(`installThemeStyles` L18-L43). |
| `packages/client/ui-theme/src/css-modules.d.ts` | codigo | `apps/p2/` | [11L] Declarações TypeScript para `*.module.css`,`*.css`e`*.css?inline` (L1-L11). |
| `packages/client/ui-theme/src/index.ts` | codigo | `apps/p2/src/hosts/web.ts` | [65L] Plugin host (`Config`L38-L46,`apply`L52-L65) que injeta`bootThemeInjections`no hook`webserver/index-inject`. |
| `packages/client/ui-theme/src/styles/base.css` | codigo | `apps/p2/src/web/style.css` | [39L] Define pilhas de fontes `--dsh-font-family-*`, curvas de transição, raios`--dsw-radius-*` e supressão de foco automático (L6-L39). |
| `packages/client/ui-theme/src/styles/brand-font.css` | codigo | `apps/p2/src/web/elanor.css` | [24L] Declara `@font-face` offline da fonte de marca Montserrat nos pesos 300, 400 e 500 (L2-L24). |
| `packages/client/ui-theme/src/styles/corner-shape.css` | codigo | `apps/p2/` | [26L] Aplica `corner-shape: superellipse(1.5)`globalmente dentro de`@supports (corner-shape: superellipse(1.5))` (L16-L26). |
| `packages/client/ui-theme/src/styles/design-platform.css` | codigo | `apps/p2/src/web/style.css` | [511L] Define paleta estática `--dsw-static-*`(L4-L175), tokens semânticos`--dsw-alias-*` light/dark (L177-L476) e overrides darwin vibrancy (L480-L512). |
| `packages/client/ui-theme/src/styles/focus.css` | codigo | `apps/p2/src/web/style.css` | [21L] Padroniza `:focus-visible` (L10-L13) com 2px e suprime anel de foco em navegação por ponteiro para não-editáveis (L18-L21). |
| `packages/client/ui-theme/src/styles/gradient-shadow-text.css` | codigo | `apps/p2/src/web/style.css` | [275L] Define elevação rebindável (`--dsw-elevation-*`L31-L41), blur de menus e escala tipográfica Markdown dinâmica via`--dsh-*-delta` (L57-L275). |
| `packages/client/ui-theme/src/styles/onboarding.css` | codigo | `apps/p2/` | [16L] Define tokens de acento, gradientes e fundos light/dark exclusivos da superfície de onboarding (L2-L16). |
| `packages/client/ui-theme/src/styles/scrollbar.css` | codigo | `apps/p2/src/web/style.css` | [112L] Skin de scrollbar com `@property`(L19-L29) separando`@supports not selector(::-webkit-scrollbar)` (L60-L76) dos pseudoelementos WebKit (L82-L112). |
| `packages/client/ui-theme/src/styles/shiki.css` | codigo | `apps/p2/src/web/style.css` | [31L] Define variáveis `--shiki-*` de syntax highlighting para blocos de código em tema claro (L7-L19) e escuro (L21-L31). |
| `packages/client/ui-theme/src/theme-settings.ts` | codigo | `apps/p2/src/runtime/settings.ts` | [178L] Esquema Schemastery `ThemeSettingsSchema`(L139-L147), limites`FONT_SIZE_SPECS`(L57-L61) e sanitizador CSS`normalizeFontFamily` (L163-L169). |
| `packages/client/ui-theme/tests/app-region-styles.client.spec.ts` | teste | `apps/p2/` | [287L] Teste estático auditando `data-window-drag`e regras`app-region: drag`. |
| `packages/client/ui-theme/tests/appearance-row.client.spec.tsx` | teste | `apps/p2/` | [87L] Testes jsdom de renderização e sincronia store em `AppearanceRow`. |
| `packages/client/ui-theme/tests/apply.client.spec.ts` | teste | `apps/p2/` | [477L] Testes de integração de `ThemeRuntime`, atalhos de fonte e`configForms`. |
| `packages/client/ui-theme/tests/boot-theme.client.spec.ts` | teste | `apps/p2/` | [101L] Testes jsdom/vm do CSS e script gerados por `bootThemeInjections`. |
| `packages/client/ui-theme/tests/brand-font.client.spec.ts` | teste | `apps/p2/` | [30L] Teste verificando WOFF2 offline, licença OFL e exports da fonte. |
| `packages/client/ui-theme/tests/client-styles.client.spec.ts` | teste | `apps/p2/` | [143L] Testes jsdom de cálculo e limpeza DPR em `installThemeStyles`. |
| `packages/client/ui-theme/tests/color-tokens.client.spec.ts` | teste | `apps/p2/` | [113L] Teste estático proibindo cores literais e `--dsw-static-*` em features. |
| `packages/client/ui-theme/tests/config.host.spec.ts` | teste | `apps/p2/` | [81L] Testes de validação de `Config`host e hook`webserver/index-inject`. |
| `packages/client/ui-theme/tests/corner-shape-styles.client.spec.ts` | teste | `apps/p2/` | [91L] Teste estático exigindo `corner-shape: round` junto a raios circulares/pill. |
| `packages/client/ui-theme/tests/elevation-styles.client.spec.ts` | teste | `apps/p2/` | [294L] Teste estático validando tokens de elevação, backdrop e bordas 0.5px. |
| `packages/client/ui-theme/tests/focus-ring-styles.client.spec.ts` | teste | `apps/p2/` | [70L] Teste estático auditando tokens de `:focus-visible` no corpus CSS cliente. |
| `packages/client/ui-theme/tests/focus-styles.client.spec.ts` | teste | `apps/p2/` | [70L] Testes jsdom de `focusWithoutRing` e restauração de foco por teclado. |
| `packages/client/ui-theme/tests/font-family-row.client.spec.tsx` | teste | `apps/p2/` | [119L] Testes jsdom de `normalizeFontFamily`e submissão em`FontFamilyRow`. |
| `packages/client/ui-theme/tests/font-settings-group.client.spec.tsx` | teste | `apps/p2/` | [98L] Testes jsdom de expansão e roteamento por papel em `FontSettingsGroup`. |
| `packages/client/ui-theme/tests/font-size-row.client.spec.tsx` | teste | `apps/p2/` | [121L] Testes jsdom de incremento, limites e store em `FontSizeRow`. |
| `packages/client/ui-theme/tests/hover-styles.client.spec.ts` | teste | `apps/p2/` | [47L] Teste estático exigindo `@media (hover: hover)`em seletores`:hover`. |
| `packages/client/ui-theme/tests/icon-sprite.client.spec.ts` | teste | `apps/p2/` | [107L] Testes jsdom do sprite SVG, substituição por tema e validação estrita. |
| `packages/client/ui-theme/tests/illustration-colors.client.spec.ts` | teste | `apps/p2/` | [140L] Testes de tokens CSS de ilustração e contraste dark. |
| `packages/client/ui-theme/tests/menu-surfaces.client.spec.ts` | teste | `apps/p2/` | [114L] Testes AST/CSS exigindo MenuSurface e tokens de menu. |
| `packages/client/ui-theme/tests/radius-styles.client.spec.ts` | teste | `apps/p2/` | [52L] Testes CSS impondo escala --dsw-radius-\* em componentes cliente. |
| `packages/client/ui-theme/tests/scrollbar-styles.client.spec.ts` | teste | `apps/p2/` | [532L] Testes CSS do contrato de scrollbar e superfícies elevadas. |
| `packages/client/ui-theme/tests/settings-store.client.spec.ts` | teste | `apps/p2/` | [47L] Testes unitários dos stores de aparência e fontes. |
| `packages/client/ui-theme/tests/stylesheet-scan.client.spec.ts` | teste | `apps/p2/` | [32L] Teste garantindo exclusão de diretórios ocultos em packageFiles. |
| `packages/client/ui-theme/tests/stylesheet-scan.ts` | teste | `apps/p2/` | [107L] Utilitário de testes para parsing CSS e varredura de pacotes. |
| `packages/client/ui-theme/tests/theme.client.spec.ts` | teste | `apps/p2/src/web/theme.ts` | [394L] Testes jsdom de ThemeRuntime, boot, overrides e matchMedia. |
| `packages/client/ui-theme/tsdown.config.ts` | codigo | `apps/p2/` | [14L] Configura clientBundle (L3-L14) copiando CSS e fontes Montserrat. |
| `packages/client/ui-tool/src/client/apply.ts` | codigo | `apps/p2/src/runtime/web-core.ts` | [57L] Registra ToolCallTree em conversation.chat.node e dez plugins toolview via apply (L30-L57). |
| `packages/client/ui-tool/src/client/contract/slots.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [152L] Declara slots tool.call.toolview e tool.call.images (L15-L40), UserQuestionPanels (L107-L126) e ToolTreeProps (L149-L152). |
| `packages/client/ui-tool/src/client/index.ts` | codigo | `apps/p2/src/web/activity/api.ts` | [6L] Reexporta apply, inject (L2) e tipos públicos de slots de ferramenta. |
| `packages/client/ui-tool/src/client/locale.ts` | codigo | `apps/p2/` | [2L] Define o namespace de localização CONVERSATION\_NS (L2) para renderizadores de ferramentas. |
| `packages/client/ui-tool/src/client/tool/ToolCallTree.module.css` | codigo | `apps/p2/` | [12L] Estilos de .callRow (L1-L3) e indentação recursiva .subCalls (L5-L12). |
| `packages/client/ui-tool/src/client/tool/ToolCallTree.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [135L] Renderiza chamada raiz e subCalls recursivas em ToolCallBranch/ToolCall (L20-L104) via slot keyed ou GenericToolCard. |
| `packages/client/ui-tool/src/client/tool/components/AskQuestionCard.module.css` | codigo | `apps/p2/` | [67L] Estilos do cartão de perguntas/respostas .card (L1-L12) e .question/.answer (L21-L40). |
| `packages/client/ui-tool/src/client/tool/components/AskQuestionCard.tsx` | codigo | `apps/p2/` | [40L] Renderiza cartão AskQuestionCard (L11-L40) para transcrições respondidas ou não respondidas de ask\_user\_question. |
| `packages/client/ui-tool/src/client/tool/components/ExitCodeBadge.module.css` | codigo | `apps/p2/` | [14L] Estilos da cápsula .badge (L1-L5) e ponto indicador de erro .dot (L7-L14). |
| `packages/client/ui-tool/src/client/tool/components/ExitCodeBadge.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [17L] Componente ExitCodeBadge (L10-L17) exibindo código de saída ou sinal de falha em Tag. |
| `packages/client/ui-tool/src/client/tool/components/QuestionToolRow.module.css` | codigo | `apps/p2/` | [31L] Estilos do botão flutuante .panelButton (L1-L31) para abrir painel de perguntas. |
| `packages/client/ui-tool/src/client/tool/components/QuestionToolRow.tsx` | codigo | `apps/p2/` | [64L] Renderiza QuestionToolRow (L20-L64) com ação openPanel no cabeçalho e AskQuestionCard ou fallback no corpo. |
| `packages/client/ui-tool/src/client/tool/components/ToolDetails.module.css` | codigo | `apps/p2/` | [266L] Estilos do cartão .root (L1-L10), lista, grades .field (L134-L152) e grupos colapsáveis. |
| `packages/client/ui-tool/src/client/tool/components/ToolDetails.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [146L] Renderiza ToolDetails (L119-L146) e DetailItem (L45-L109) com campos, badges, código, Markdown e grupos colapsáveis. |
| `packages/client/ui-tool/src/client/tool/components/ToolRow.module.css` | codigo | `apps/p2/` | [393L] Estilos da linha de ferramenta .summary (L36-L44), links .fileLinks (L117-L147), .inspectButton e .ioCard (L248-L315). |
| `packages/client/ui-tool/src/client/tool/components/ToolRow.tsx` | codigo | `apps/p2/src/web/activity/ActivitySheet.tsx` | [480L] Componente ToolRow (L166-L480) gerenciando estado, links clicáveis, ExitCodeBadge e corpo expandido exclusivo por card. |
| `packages/client/ui-tool/src/client/tool/file-menu.ts` | codigo | `apps/p2/src/web/chat-context.ts` | [22L] Injeta resolvedor resolveFilePath ligado ao diretório da sessão via toolFileInject (L18-L22). |
| `packages/client/ui-tool/src/client/tool/models/ask-question-card-model.ts` | codigo | `apps/p2/` | [25L] Define a união discriminada AskQuestionCardModel (L15-L25) para perguntas respondidas ou não. |
| `packages/client/ui-tool/src/client/tool/models/auto-review-denial.ts` | codigo | `apps/p2/` | [36L] Normaliza e localiza razões de recusa automática via normalizeAutoReviewReason (L15-L19) e localizeAutoReviewDenial (L27-L36). |
| `packages/client/ui-tool/src/client/tool/models/control-details-model.ts` | codigo | `apps/p2/plugins/subagents/activity.tsx` | [260L] Decodifica saídas de subagent (subagentDetails L126-L153) e controle de agentes, jobs, terminais e LSP (controlDetails L164-L259). |
| `packages/client/ui-tool/src/client/tool/models/detail-model-shared.ts` | codigo | `apps/p2/` | [162L] Utilitários de validação, badges (detailBadge L58-L65) e projeção recursiva de objetos (inspectionItems L112-L151). |
| `packages/client/ui-tool/src/client/tool/models/details-card-model.ts` | codigo | `apps/p2/` | [209L] Orquestra detailsCardModel (L173-L209) e validadores todosDetail (L33-L47), goalDetail (L49-L67) e scheduleItem (L101-L155). |
| `packages/client/ui-tool/src/client/tool/models/diff-card-model.ts` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [119L] Deriva DiffCardModel em diffCardModel (L102-L119) validando hunks de write, edit, str\_replace\_editor e meta.diffs. |
| `packages/client/ui-tool/src/client/tool/models/image-card-model.ts` | codigo | `apps/p2/src/runtime/entry-images.ts` | [224L] Valida envelope read\_image e referências de anexo em imageCardModel (L195-L224) para o slot tool.call.images. |
| `packages/client/ui-tool/src/client/tool/models/inspection-details-model.ts` | codigo | `apps/p2/plugins/history/activity.tsx` | [180L] Interpreta resultados textuais de Cordis, workflow/ralph e busca/rastreio de sessão em inspectionDetails (L162-L179). |
| `packages/client/ui-tool/src/client/tool/models/office-card-model.ts` | codigo | `apps/p2/` | [48L] Deriva título, caminho e formato de saída para chamadas Office em officeRowModel (L39-L48). |
| `packages/client/ui-tool/src/client/tool/models/primitive-labels.ts` | codigo | `apps/p2/` | [109L] Adapta traduções de conversa para CodeBlock, Markdown, DiffBlock, ReadBlock, SearchBlock e WebBlock (L20-L109). |
| `packages/client/ui-tool/src/client/tool/models/raw-tool-call.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [52L] Cacheia parsing de argumentos via WeakMap em parsedToolCall (L18-L41) e extrai bloco único em singleResultText (L48-L52). |
| `packages/client/ui-tool/src/client/tool/models/read-card-model.ts` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [119L] Extrai linha de offset (readCallLine L85-L90) e valida metadados/envelope de read em readCardModel (L100-L119). |
| `packages/client/ui-tool/src/client/tool/models/recorded-path.ts` | codigo | `apps/p2/` | [14L] Lê e valida caminhos absolutos em meta via recordedAbsolutePath (L10-L14). |
| `packages/client/ui-tool/src/client/tool/models/search-card-model.ts` | codigo | `apps/p2/` | [100L] Valida metadados de grep/glob e texto de recuperação de spill em searchCardModel (L82-L100). |
| `packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [360L] Deriva TerminalCardModel em terminalCardModel (L312-L360) com normalização de workdir, parseExitStatus (L293-L299) e exclusão de spill/persistente. |
| `packages/client/ui-tool/src/client/tool/models/todo-diff-model.ts` | codigo | `apps/p2/` | [79L] Computa itens adicionados, movidos, alterados e removidos de todo\_write em todoDiffModel (L17-L79). |
| `packages/client/ui-tool/src/client/tool/models/todo-history.ts` | codigo | `apps/p2/` | [89L] Indexa baselines precedentes de todo\_write via ConversationNodeDefinition e todoHistoryView (L27-L90). |
| `packages/client/ui-tool/src/client/tool/models/tool-call-model.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [433L] Classifica variantes/títulos e monta ToolRowModel em toolRowModel (L381-L433), incluindo links de apply\_patch em patchSummary (L318-L343). |
| `packages/client/ui-tool/src/client/tool/models/web-card-model.ts` | codigo | `apps/p2/` | [100L] Valida metadados de web\_search/web\_fetch em webCardModel (L58-L82) e URL segura http(s) em webFetchHref (L89-L100). |
| `packages/client/ui-tool/src/client/tool/toolviews/GenericToolCard.tsx` | codigo | `apps/p2/src/web/activity/Detail.tsx` | [88L] Fallback GenericToolCard (L36-L88) combinando toolRowModel, modelos de card e recusa AutoReviewDenied. |
| `packages/client/ui-tool/src/client/tool/toolviews/ask-question-row.tsx` | codigo | `apps/p2/` | [386L] Componente AskQuestionRow (L214-L368) e plugin askQuestionToolview tratando estado pendente, projeção userQuestions, steers na Inbox e painéis. |
| `packages/client/ui-tool/src/client/tool/toolviews/bash-sample.module.css` | codigo | `apps/p2/` | [263L] Estilos do toolview bash duplicando estrutura de DisclosureRow (L90-L167) e .ioCard/.terminal (L15-L85). |
| `packages/client/ui-tool/src/client/tool/toolviews/bash-sample.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [178L] Componente BashRow (L46-L169) e bashToolviewSample renderizando TerminalBlock ou fallback ioCard para erros e spill. |
| `packages/client/ui-tool/src/client/tool/toolviews/details-row.tsx` | codigo | `apps/p2/plugins/subagents/activity.tsx` | [141L] Componente DetailsRow (L54-L89) e detailsToolview registrando 42 ferramentas de controle, inspeção, agenda e metas. |
| `packages/client/ui-tool/src/client/tool/toolviews/file-mutation-row.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [82L] Componente FileMutationRow (L34-L69) e fileMutationToolview para apply\_patch/edit/write com contagem de KB em streaming. |
| `packages/client/ui-tool/src/client/tool/toolviews/office-row.tsx` | codigo | `apps/p2/` | [71L] Componente OfficeRow (L22-L54) e officeToolview exibindo links de entrada e apenas texto do resultado. |
| `packages/client/ui-tool/src/client/tool/toolviews/plan-summary.ts` | codigo | `apps/p2/` | [60L] Extrai contagem concluída e tarefa ativa paralela de todos em planSummary (L50-L60). |
| `packages/client/ui-tool/src/client/tool/toolviews/read-family-row.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [70L] Montagem compartilhada readFamilyRow (L40-L70) para linhas de arquivo único com menu de contexto. |
| `packages/client/ui-tool/src/client/tool/toolviews/read-image-row.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [64L] Componente ReadImageRow (L31-L39) e readImageToolview declarando o slot filho tool.call.images. |
| `packages/client/ui-tool/src/client/tool/toolviews/read-row.tsx` | codigo | `apps/p2/plugins/coding-tools/activity.tsx` | [33L] Componente ReadRow (L16-L23) e readToolview conectando readCardModel e readCallLine. |
| `packages/client/ui-tool/src/client/tool/toolviews/search-row.tsx` | codigo | `apps/p2/` | [53L] Componente SearchRow (L18-L42) e searchToolview para linhas de grep e glob. |
| `packages/client/ui-tool/src/client/tool/toolviews/todo-row.tsx` | codigo | `apps/p2/` | [94L] Componente TodoRow (L53-L78) e todoToolview integrando todoHistory e todoDiffModel. |
| `packages/client/ui-tool/src/client/tool/toolviews/web-row.tsx` | codigo | `apps/p2/` | [77L] Componente WebRow (L34-L65) e webToolview com href http(s) e mensagens localizadas de falha HTTP. |
| `packages/client/ui-tool/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declaração de tipos TypeScript para módulos \*.module.css (L1-L4). |
| `packages/client/ui-tool/src/index.ts` | codigo | `apps/p2/` | [4L] Ponto de entrada host sem efeito (apply vazio L4) para plugin apenas browser. |
| `packages/client/ui-tool/tests/ask-question-row.client.spec.tsx` | teste | `apps/p2/` | [686L] Testes jsdom de AskQuestionRow, projeções, steers e painéis. |
| `packages/client/ui-tool/tests/assembly-surfaces.client.spec.tsx` | teste | `apps/p2/src/web/activity/ActivityRow.tsx` | [189L] Testes de integração de linhas todo\_write e bash na conversa. |
| `packages/client/ui-tool/tests/chat-ptc-subcalls.client.spec.tsx` | teste | `apps/p2/plugins/codemode/activity.tsx` | [314L] Testes de renderização de subchamadas PTC no chat. |
| `packages/client/ui-tool/tests/coverage-tails.client.spec.tsx` | teste | `apps/p2/src/web/activity/Detail.tsx` | [128L] Testes de borda para estados stopped, others e BashRow. |
| `packages/client/ui-tool/tests/details-models.client.spec.ts` | teste | `apps/p2/src/web/activity/model.ts` | [347L] Testes dos adaptadores de detalhes para ferramentas de controle. |
| `packages/client/ui-tool/tests/details-row.client.spec.tsx` | teste | `apps/p2/src/web/activity/Detail.tsx` | [263L] Testes de interação do componente DetailsRow e seus slots. |
| `packages/client/ui-tool/tests/diff-card.client.spec.tsx` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [462L] Testes de diffCardModel e FileMutationRow para edit, write e patch. |
| `packages/client/ui-tool/tests/image-card.client.spec.tsx` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [410L] Testes de imageCardModel e ReadImageRow com slot de imagens. |
| `packages/client/ui-tool/tests/office-card.client.spec.tsx` | teste | `apps/p2/` | [160L] Testes de officeRowModel e OfficeRow para documentos Office. |
| `packages/client/ui-tool/tests/preparing-rows.client.spec.tsx` | teste | `apps/p2/src/web/activity/ActivityRow.tsx` | [244L] Testes de streaming de argumentos parciais na fase preparing. |
| `packages/client/ui-tool/tests/read-card.client.spec.tsx` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [299L] Testes de readCardModel e ReadRow para leitura de arquivos. |
| `packages/client/ui-tool/tests/search-card.client.spec.tsx` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [390L] Testes de searchCardModel e SearchRow para grep e glob. |
| `packages/client/ui-tool/tests/spill-policy-terminal.client.spec.ts` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [180L] Testes de fallback de terminalCardModel quando shell sofre spill. |
| `packages/client/ui-tool/tests/terminal-card.client.spec.tsx` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [738L] Testes de terminalCardModel e BashRow para bash, pwsh e terminal\_send. |
| `packages/client/ui-tool/tests/todo-history.client.spec.ts` | teste | `apps/p2/` | [86L] Testes de histórico incremental e diff de listas todo\_write. |
| `packages/client/ui-tool/tests/todo-row.client.spec.tsx` | teste | `apps/p2/` | [177L] Testes de TodoRow e planSummary para listas de tarefas. |
| `packages/client/ui-tool/tests/tool-call-tree.client.spec.tsx` | teste | `apps/p2/src/web/activity/Detail.tsx` | [225L] Testes de ToolCallTree, memoização de subchamadas e negação Auto. |
| `packages/client/ui-tool/tests/tool-fixtures.client.ts` | teste | `apps/p2/src/web/transcript.ts` | [126L] Fixtures de ChatSnapshot e eventos para testes de ferramentas. |
| `packages/client/ui-tool/tests/tool-row-styles.client.spec.ts` | teste | `apps/p2/src/web/activity/ActivityRow.tsx` | [82L] Testes de regras CSS de ToolRow e bash-sample. |
| `packages/client/ui-tool/tests/tool-row.client.spec.tsx` | teste | `apps/p2/src/web/activity/model.ts` | [758L] Testes de toolRowModel, ToolRow, GenericToolCard e negação Auto. |
| `packages/client/ui-tool/tests/toolview-slot.client.spec.tsx` | teste | `apps/p2/src/runtime/web-core.ts` | [414L] Testes de registro keyed de tool.call.toolview e injeção dinâmica. |
| `packages/client/ui-tool/tests/toolview-type-chain.client.spec.tsx` | teste | `apps/p2/src/runtime/web-core.ts` | [40L] Testes negativos de tipo para registro keyed de toolview. |
| `packages/client/ui-tool/tests/web-card.client.spec.tsx` | teste | `apps/p2/src/web/activity/Detail.tsx` | [314L] Testes de webCardModel e WebRow para busca e fetch. |
| `packages/client/ui-tool/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura empacotamento clientBundle via tsdown exportando lib/types/index.js (L1-3). |
| `packages/client/ui-trajectory/src/client/TrajectoryCell.module.css` | codigo | `apps/p2/` | [138L] Define estilos CSS do TrajectoryCell para tags por tipo, indentação subtool e colunas de métricas (L4-138). |
| `packages/client/ui-trajectory/src/client/TrajectoryCell.tsx` | codigo | `apps/p2/` | [97L] Componente TrajectoryCell renderizando linha legada de passo com índice, tag KIND\_LABEL\_KEY, texto e métricas (L19-97). |
| `packages/client/ui-trajectory/src/client/TrajectoryGroupHeader.module.css` | codigo | `apps/p2/` | [27L] Estiliza cabeçalho flexível de grupo com título e descrição truncada em TrajectoryGroupHeader (L3-27). |
| `packages/client/ui-trajectory/src/client/TrajectoryGroupHeader.tsx` | codigo | `apps/p2/` | [26L] Componente TrajectoryGroupHeader exibindo título de mensagem ou passo e descrição opcional (L5-26). |
| `packages/client/ui-trajectory/src/client/TrajectoryTable.module.css` | codigo | `apps/p2/` | [2086L] Folha CSS Module (trecho L1499-2086) estilizando preview markdown, .thinkingQuote (L1561), .schema/.toolCatalog (L1644, L1950), .sourceBlocks/.attachments (L1708-1944) e drawer responsivo .details (L2069-2081). |
| `packages/client/ui-trajectory/src/client/TrajectoryTable.tsx` | codigo | `apps/p2/src/web/activity/ActivitySheet.tsx` | [3607L] Componente TrajectoryTable (L2095-3607) virtualizado com @tanstack/react-virtual (L2227-2239), colapso de turnos/chamadas (L640-745) e inspetor lateral redimensionável com abas de prompt/diff (L1464-1493), payload/watchToolResult, código (L1929-2033), schema, uso e latência. |
| `packages/client/ui-trajectory/src/client/TrajectoryTimeline.module.css` | codigo | `apps/p2/` | [329L] Folha CSS Module (L1-329) para a timeline horizontal de 3 pistas (.plot L14-21, .lanes L120-128), spans com gradiente TTFT/decodificação (.span L156-254) e seleção por arrasto (.selection L256-330). |
| `packages/client/ui-trajectory/src/client/TrajectoryTimeline.tsx` | codigo | `apps/p2/plugins/telemetry/traces.tsx` | [739L] Componente TrajectoryTimeline (L242-739) estilo Chrome Network em 3 pistas com zoom por scroll (L356-387), pan com botão direito, edge auto-pan e seleção de faixa/evento por arrasto (L433-570). |
| `packages/client/ui-trajectory/src/client/TrajectoryToolbar.module.css` | codigo | `apps/p2/` | [230L] Folha CSS Module (L1-230) da barra sticky da trajetória, estilizando toggles (.toggle/.control L33-148), botões de colapso (.action L150-180) e busca (.search L182-230). |
| `packages/client/ui-trajectory/src/client/TrajectoryToolbar.tsx` | codigo | `apps/p2/` | [147L] Componente TrajectoryToolbar (L42-147) com alternância de duração real/igual, switch oculto actualTime (L80-92), ações globais de recolher/expandir turnos/chamadas/subchamadas e campo de busca. |
| `packages/client/ui-trajectory/src/client/TrajectoryTurn.module.css` | codigo | `apps/p2/` | [16L] Estilos CSS Module (.root/.body, L1-16) para bloco de turno. |
| `packages/client/ui-trajectory/src/client/TrajectoryTurn.tsx` | codigo | `apps/p2/` | [29L] Componente TrajectoryTurn (L22-29) agrupando TrajectoryTurnHeader sticky e filhos do turno. |
| `packages/client/ui-trajectory/src/client/TrajectoryTurnHeader.module.css` | codigo | `apps/p2/` | [48L] Estilos CSS Module (L1-48) para cabeçalho sticky de turno em 320px. |
| `packages/client/ui-trajectory/src/client/TrajectoryTurnHeader.tsx` | codigo | `apps/p2/` | [35L] Componente TrajectoryTurnHeader (L22-35) exibindo rótulo do turno e colunas Input/Output/Think/Time. |
| `packages/client/ui-trajectory/src/client/TrajectoryView.tsx` | codigo | `apps/p2/src/web/Chat.tsx` | [617L] Componente raiz TrajectoryView (L135-617) com janela paginada de 50 nós (L161-194), numeração/uso cumulativo de requests (L213-316), busca com throttle de 3s (L365-383) e coordenação de toolbar, timeline e ledger. |
| `packages/client/ui-trajectory/src/client/code-program.ts` | codigo | `apps/p2/plugins/codemode/activity.tsx` | [75L] Extrator codeProgram (L60-75) e isProgramTool (L9-11) para run\_code/cua\_run\_code, inferindo typescript/python por regex na descrição do schema (recordedLanguage L37-52). |
| `packages/client/ui-trajectory/src/client/copy-codes.ts` | codigo | `apps/p2/` | [4L] Constante COMPACTION\_INTERRUPTED\_ERROR (L4) para erro de compactação interrompida. |
| `packages/client/ui-trajectory/src/client/duration-store.ts` | codigo | `apps/p2/` | [13L] Fábrica createTrajectoryDurationStore (L9-13) para SnapshotStore booleano persistido em dsh.trajectory.duration. |
| `packages/client/ui-trajectory/src/client/index.ts` | codigo | `apps/p2/plugins/telemetry/web.tsx` | [115L] Plugin cliente Cordis (apply L50-115, inject L43) que registra dicionários i18n, definições de trajetória, hook trajectory em uiSession e injeta TrajectoryView em conversation.view. |
| `packages/client/ui-trajectory/src/client/layout.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [1149L] Projetor deriveTrajectoryLayout (L178-554) e appendTrajectoryPartialLayout (L565-616) agrupando eventos, prompts, compactações, parciais, runningCalls e subchamadas (expandSubCalls L1006-1058) em turnos/grupos com duração e histograma. |
| `packages/client/ui-trajectory/src/client/locales.ts` | codigo | `apps/p2/` | [1642L] Trecho final das traduções `pt` da UI de trajetória (L1499-1642). |
| `packages/client/ui-trajectory/src/client/string-wrapping-store.ts` | codigo | `apps/p2/` | [13L] Factory `createTrajectoryStringWrappingStore`persistindo quebra de JSON no`localStorage` (L9-13). |
| `packages/client/ui-trajectory/src/client/timeline.ts` | codigo | `apps/p2/` | [205L] Projeção de timeline em 3 trilhas (`deriveTrajectoryTimeline` L75-118) e filtro de foco (L194-205). |
| `packages/client/ui-trajectory/src/client/trajectory-assistant-definition.ts` | codigo | `apps/p2/src/web/transcript.ts` | [472L] Definitions `trajectoryAssistantDefinition`(L331-419) e`trajectoryTurnEndDefinition` (L430-462) para streaming e retries. |
| `packages/client/ui-trajectory/src/client/trajectory-compaction-definition.ts` | codigo | `apps/p2/src/web/transcript.ts` | [143L] Definitions `trajectoryCompactionDefinition`(L80-111) e`trajectorySessionEndDefinition` (L118-133) de compactação. |
| `packages/client/ui-trajectory/src/client/trajectory-contract.ts` | codigo | `apps/p2/src/web/transcript.ts` | [105L] Contratos `TrajectoryContribution`(L23-58),`TrajectorySnapshot` (L69-78) e aumentos de slots (L83-105). |
| `packages/client/ui-trajectory/src/client/trajectory-definition-common.ts` | codigo | `apps/p2/` | [28L] Helper `trajectoryNode`(L15-28) envelopando contribuições no nó de visão do target`trajectory`. |
| `packages/client/ui-trajectory/src/client/trajectory-event-projection.ts` | codigo | `apps/p2/src/web/transcript.ts` | [157L] Projeções puras `contextForm`,`contextProducer`,`toAssistantBlocks`e`displayFailure` com redação AUTH (L47-155). |
| `packages/client/ui-trajectory/src/client/trajectory-message-definitions.ts` | codigo | `apps/p2/src/web/transcript.ts` | [206L] Definitions `trajectoryInboxDefinition`(L115-134) e`trajectoryMessageDefinition` (L136-195) para steering vs user. |
| `packages/client/ui-trajectory/src/client/trajectory-preview.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [20L] Extrator limitado `trajectoryPreviewText` (L13-20) convertendo até 2048 chars Markdown em 512 chars plain-text. |
| `packages/client/ui-trajectory/src/client/trajectory-record.ts` | codigo | `apps/p2/src/web/activity/model.ts` | [149L] Tipos `TrajectoryCellProps`(L40-107),`trajectoryRecordId` (L114-119) e formatadores de duração em ms (L127-149). |
| `packages/client/ui-trajectory/src/client/trajectory-request-header-definition.ts` | codigo | `apps/p2/` | [151L] Definitions `trajectorySystemMessageDefinition`(L32-90) e`trajectoryRequestHeaderDefinition` (L99-137) de prompt/tools. |
| `packages/client/ui-trajectory/src/client/trajectory-search-index.ts` | codigo | `apps/p2/` | [133L] Índice incremental `TrajectorySearchIndex` (L77-133) com busca multi-termo sobre células carregadas. |
| `packages/client/ui-trajectory/src/client/trajectory-snapshot-builder.ts` | codigo | `apps/p2/src/web/transcript.ts` | [320L] Builder `TrajectorySnapshotBuilder` (L151-301) consolidando nós, headers, schemas, compactações e chamadas ativas. |
| `packages/client/ui-trajectory/src/client/trajectory-tool-definition.ts` | codigo | `apps/p2/src/web/transcript.ts` | [285L] Definition `trajectoryToolDefinition`(L231-275) montando árvore PTC (`acceptsEdge` L123-146) e interrupções. |
| `packages/client/ui-trajectory/src/client/trajectory-virtual-rows.ts` | codigo | `apps/p2/src/web/virtual-list.ts` | [83L] Projeção `groupTrajectoryVirtualRows` (L52-83) agrupando separadores zero-altura e chaves virtuais (L36-43). |
| `packages/client/ui-trajectory/src/client/views.module.css` | codigo | `apps/p2/` | [32L] Estilos CSS module `.root`e`.ledger` com isolamento e clearance do composer (L5-32). |
| `packages/client/ui-trajectory/src/client/watch-tool-result.ts` | codigo | `apps/p2/` | [49L] Assinatura reativa efêmera `createToolResultWatcher`(L17-49) via stream remoto`toolResults.watch`. |
| `packages/client/ui-trajectory/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambiente para módulos CSS (`*.module.css`e`*.css`, L1-6). |
| `packages/client/ui-trajectory/src/index.ts` | codigo | `apps/p2/` | [127L] Serviço Host `SessionToolResults`(L31-127) retendo valores JSON vivos (máx. 1000) com stream`@Remote`. |
| `packages/client/ui-trajectory/src/types.ts` | codigo | `apps/p2/` | [14L] Tipos `SessionToolResultRequest`e`SessionToolResultValue` compartilhados entre Host e Client (L6-14). |
| `packages/client/ui-trajectory/tests/cell.client.spec.tsx` | teste | `apps/p2/` | [112L] Testes de componente `TrajectoryCell` e formatação de duração. |
| `packages/client/ui-trajectory/tests/client-bundle.client.spec.ts` | teste | `apps/p2/` | [137L] Testes de integração do artefato tsdown client e CSS. |
| `packages/client/ui-trajectory/tests/code-inspector.client.spec.tsx` | teste | `apps/p2/` | [225L] Testes do inspetor de código PTC, cópia e wrap. |
| `packages/client/ui-trajectory/tests/code-program.client.spec.ts` | teste | `apps/p2/` | [128L] Testes unitários de `codeProgram` para argumentos e linguagem. |
| `packages/client/ui-trajectory/tests/conversation-definitions.client.spec.ts` | teste | `apps/p2/` | [1218L] Testes do montador Cordis para definições de trajetória e inbox. |
| `packages/client/ui-trajectory/tests/event-projection.client.spec.ts` | teste | `apps/p2/` | [70L] Testes unitários de projeção de eventos e redação AUTH. |
| `packages/client/ui-trajectory/tests/layout.client.spec.tsx` | teste | `apps/p2/` | [818L] Testes de layout, turnos, subchamadas PTC e anexos. |
| `packages/client/ui-trajectory/tests/locale.client.ts` | teste | `apps/p2/` | [21L] Helper de tradução `en`/`zh` para testes de cliente. |
| `packages/client/ui-trajectory/tests/snapshot-builder.client.spec.ts` | teste | `apps/p2/` | [302L] Testes unitários de `TrajectorySnapshotBuilder` e herança de headers. |
| `packages/client/ui-trajectory/tests/string-wrapping-store.client.spec.ts` | teste | `apps/p2/` | [26L] Teste de persistência em `localStorage` do wrapping de JSON. |
| `packages/client/ui-trajectory/tests/table.client.spec.tsx` | teste | `apps/p2/` | [1620L] Testes React do ledger virtualizado, seleção, paging e dobramento. |
| `packages/client/ui-trajectory/tests/tool-results.host.spec.ts` | teste | `apps/p2/` | [254L] Testes Host do ciclo de vida e despejo em `SessionToolResults`. |
| `packages/client/ui-trajectory/tests/views.client.spec.tsx` | teste | `apps/p2/src/web/Chat.tsx` | [1721L] Testes de paginação, uso acumulado, reveal e seleção pós-prepend. |
| `packages/client/ui-trajectory/tests/virtual-rows.client.spec.ts` | teste | `apps/p2/src/web/virtual-list.ts` | [95L] Testes de agrupamento e chaves estáveis em trajectory-virtual-rows. |
| `packages/client/ui-trajectory/tests/watch-tool-result.client.spec.ts` | teste | `apps/p2/src/web/history.ts` | [72L] Testes de cancelamento e limpeza na perda de conexão. |
| `packages/client/ui-trajectory/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura bundle client via clientBundle com hostPhase habilitado (L1-L3). |
| `packages/client/ui-user-questions/src/client/PlanReviewPanel.module.css` | codigo | `apps/p2/` | [109L] Estiliza o card de revisão de plano em .frame/.card/.strip/.footer (L1-L109). |
| `packages/client/ui-user-questions/src/client/PlanReviewPanel.tsx` | codigo | `packages/coding-agent/src/extensions/plan-mode/index.ts` | [91L] Renderiza o card PlanReviewPanel com aprovação via waterfall ou RPC e slot de ações (L29-L91). |
| `packages/client/ui-user-questions/src/client/QuestionComposer.module.css` | codigo | `apps/p2/` | [644L] Define layout de QuestionComposer com overflow via scroll-timeline (.questionTitle L117-L160) e mirror em .field (L511-L555). |
| `packages/client/ui-user-questions/src/client/QuestionComposer.tsx` | codigo | `packages/coding-agent/src/extensions/question/overlay.ts` | [729L] Roteia QuestionComposer (L153-L168) para PlanReviewPanel ou fluxo multi-etapas QuestionFlow com AnswerField auto-expansível (L120-L729). |
| `packages/client/ui-user-questions/src/client/QuestionReplyView.module.css` | codigo | `apps/p2/` | [81L] Estiliza a bolha QuestionReplyView alinhada à direita com ações de cópia em .row/.bubbleWidth/.actions (L1-L81). |
| `packages/client/ui-user-questions/src/client/QuestionReplyView.tsx` | codigo | `packages/coding-agent/src/extensions/question/view.ts` | [62L] Renderiza pares pergunta-resposta liquidados em QuestionReplyView e QuestionReplyBubble com botão de cópia (L17-L62). |
| `packages/client/ui-user-questions/src/client/contract/slots.ts` | codigo | `packages/coding-agent/src/extensions/question/remote.ts` | [574L] Define o portador reativo PendingQuestion (L226-L556), createWaterfallRequest (L172-L201), planReviewOf (L81-L101) e tipos de slot. |
| `packages/client/ui-user-questions/src/client/draft-store.ts` | codigo | `apps/p2/` | [64L] Cria a store persistida em localStorage por sessão via createQuestionDraftStore com replace, clear e prune (L43-L64). |
| `packages/client/ui-user-questions/src/client/index.ts` | codigo | `packages/coding-agent/src/extensions/question/index.ts` | [404L] Registra o plugin Cordis em apply (L368-L404) com QuestionCards (L82-L205), answerQuestion (L208-L280) e publishContinuedQuestions (L286-L359). |
| `packages/client/ui-user-questions/src/client/locales.ts` | codigo | `apps/p2/` | [284L] Exporta o dicionário question em oito idiomas tendo zh como fonte de chaves (L4-L284). |
| `packages/client/ui-user-questions/src/client/question-reply.ts` | codigo | `packages/coding-agent/src/extensions/question/view.ts` | [287L] Projeta respostas em tempo e tardias para o chat via answeredQuestionDefinition (L198-L241) e questionReplyDefinition (L247-L287). |
| `packages/client/ui-user-questions/src/css-modules.d.ts` | codigo | `apps/p2/` | [4L] Declara tipagem ambiente para imports de módulos \*.module.css (L1-L4). |
| `packages/client/ui-user-questions/src/index.ts` | codigo | `packages/coding-agent/src/extensions/question/index.ts` | [11L] Define plugin Node vazio apply() mantendo ask\_user\_question restrita aos presets (L10-L11). |
| `packages/client/ui-user-questions/tests/QuestionReplyView.client.spec.tsx` | teste | `apps/p2/` | [180L] Testes do componente QuestionReplyView e cópia para área de transferência. |
| `packages/client/ui-user-questions/tests/browser-plugin.client.spec.ts` | teste | `apps/p2/` | [769L] Testes de fiação Cordis, claim temporizado e reconciliação de projeções. |
| `packages/client/ui-user-questions/tests/node-plugin.client.spec.ts` | teste | `apps/p2/` | [31L] Verifica que o plugin Node não monta ferramenta global. |
| `packages/client/ui-user-questions/tests/pending-question.client.spec.ts` | teste | `apps/p2/` | [162L] Testes de transições de foco, timeout e erro em PendingQuestion. |
| `packages/client/ui-user-questions/tests/plan-review-panel.client.spec.tsx` | teste | `apps/p2/` | [397L] Testes de planReviewOf e ações do card PlanReviewPanel. |
| `packages/client/ui-user-questions/tests/question-composer-styles.client.spec.ts` | teste | `apps/p2/` | [111L] Valida regras CSS scroll-timeline e layout de QuestionComposer.module.css. |
| `packages/client/ui-user-questions/tests/question-draft-store.client.spec.ts` | teste | `apps/p2/` | [76L] Testes de persistência, isolamento e poda em createQuestionDraftStore. |
| `packages/client/ui-user-questions/tests/question-reply.client.spec.ts` | teste | `apps/p2/` | [413L] Testes de projeção nativa, PTC e tardia em question-reply. |
| `packages/client/ui-user-questions/tests/user-questions-composer.client.spec.tsx` | teste | `apps/p2/` | [1147L] Testes de fluxo multi-etapas, IME, rascunho e revisão em QuestionComposer. |
| `packages/client/ui-user-questions/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configura bundle client via clientBundle importando tipos de user-questions (L1-L3). |
| `packages/client/ui-workflow-run/src/client/WorkflowRunPanel.module.css` | codigo | `apps/p2/` | [275L] Estiliza o painel de workflow com .runHeader/.phaseHeader/.memberButton e deltas de fonte (L1-L275). |
| `packages/client/ui-workflow-run/src/client/WorkflowRunPanel.tsx` | codigo | `apps/p2/plugins/subagents/activity.tsx` | [489L] Renderiza WorkflowRunPanel (L351-L489) com auto-abertura/recolhimento adiado por foco (advanceDisclosureState L124-L142) e navegação para subagentes (L186-L205). |
| `packages/client/ui-workflow-run/src/client/index.ts` | codigo | `apps/p2/plugins/subagents/web.tsx` | [41L] Registra workflowRunDefinition, dicionários e WorkflowRunPanel no slot conversation.chat.node via apply (L30-L41). |
| `packages/client/ui-workflow-run/src/client/locales.ts` | codigo | `apps/p2/` | [183L] Exporta o dicionário workflowRun em oito idiomas com NS e zh como base (L4-L183). |
| `packages/client/ui-workflow-run/src/client/workflow-definition.ts` | codigo | `apps/p2/` | [198L] Define workflowRunDefinition (L155-198), workflowPhaseKey (L59-61) e projectWorkflow (L96-132) agregando eventos tool-workflow/\* em nó Chat keyed com detecção de interrupção via turnAbandoned (L89-93). |
| `packages/client/ui-workflow-run/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações ambiente de módulos CSS (\*.module.css e \*.css). |
| `packages/client/ui-workflow-run/src/index.ts` | codigo | `apps/p2/` | [4L] Plugin host Node inerte (apply vazio em L4). |
| `packages/client/ui-workflow-run/tests/panel-styles.client.spec.ts` | teste | `apps/p2/` | [50L] Testes de texto CSS verificando variáveis de fonte em WorkflowRunPanel.module.css. |
| `packages/client/ui-workflow-run/tests/workflow-run.client.spec.tsx` | teste | `apps/p2/` | [972L] Testes jsdom de workflowRunDefinition, disclosure/foco de WorkflowRunPanel e ciclo Cordis. |
| `packages/client/ui-workflow-run/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração tsdown do bundle cliente com lib/types/index.js. |
| `packages/client/ui-workspace/src/client/WorkspacePicker.module.css` | codigo | `apps/p2/` | [41L] Estilos CSS Module do modal de erro e sufixo de desambiguação de WorkspacePickFlow (L1-41). |
| `packages/client/ui-workspace/src/client/WorkspacePicker.tsx` | codigo | `apps/p2/plugins/envs/DirectoryPicker.tsx` | [313L] Define WorkspacePickFlow (L65-262), WorkspacePicker (L299-302) e WorkspacePickerFactory (L310-313) com menu buscável, buraco directoryFlow e modal de erro retentável. |
| `packages/client/ui-workspace/src/client/contract/slots.ts` | codigo | `apps/p2/plugins/sessions/contract.web.tsx` | [583L] Declara contratos Cordis SlotMap/SlotFactoryMap (L145-249), ContextMenuTargetMap (L60-65), RowToast (L357-374) e interfaces injetadas de browser/picker/ações. |
| `packages/client/ui-workspace/src/client/contract/toast.ts` | codigo | `apps/p2/src/web/ErrorToast.tsx` | [64L] Declara slot keyed workspace.toast e factory workspace.toast.content (L50-64) além dos tipos ToastOccurrence/ToastDisplay (L12-21). |
| `packages/client/ui-workspace/src/client/index.ts` | codigo | `apps/p2/plugins/sessions/web.tsx` | [453L] Entrypoint browser Cordis (inject L143-147, apply L155-443) registrando UiWorkspaceService, viewStore, menus, ações, overlays, slots e atalhos. |
| `packages/client/ui-workspace/src/client/locales.ts` | codigo | `apps/p2/` | [1080L] Dicionários estáticos em 8 idiomas tipados por WorkspaceKey (L8-142, L145-1080). |
| `packages/client/ui-workspace/src/client/navigation.ts` | codigo | `apps/p2/src/web/navigation.ts` | [610L] Implementa UiWorkspaceService (L168-567) gerindo seleção principal, restauração/reuso de blanks, RecentSessionViews, pinSession e operações de diretório. |
| `packages/client/ui-workspace/src/client/path-suffix.ts` | codigo | `apps/p2/plugins/sessions/sidebar/model.ts` | [27L] Implementa distinguishingPathSuffixes (L11-27) calculando o menor sufixo de caminho único para workspaces com mesmo título. |
| `packages/client/ui-workspace/src/client/pin-order.ts` | codigo | `apps/p2/plugins/sessions/sidebar/model.ts` | [51L] Exporta pinOrderSource (L26-41) e pinOrderAccounts (L49-51) para reconciliar ordem manual ao fixar sessão fora da árvore. |
| `packages/client/ui-workspace/src/client/recent-views.ts` | codigo | `apps/p2/src/web/history.ts` | [155L] Implementa RecentSessionViews (L24-143) retendo referências recentViews de histórico por atenção e ordem LRU com proteção a fixadas. |
| `packages/client/ui-workspace/src/client/rows/Rows.module.css` | codigo | `apps/p2/` | [482L] Estilos CSS Module de linhas de projeto/sessão/busca, hover marquee, touch actions e hover cards (L1-482). |
| `packages/client/ui-workspace/src/client/rows/Rows.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [699L] Renderiza ProjectRowItem (L171-176), SearchResultItem (L430-484) e SessionNodeItem (L513-699) com HoverCard, status, drag-and-drop e duplo clique armado. |
| `packages/client/ui-workspace/src/client/rows/WorkspaceBrowser.module.css` | codigo | `apps/p2/` | [649L] Estilos CSS Module do WorkspaceBrowser cobrindo header/busca expansível, rail, scroll-state e skeletons (L1-649). |
| `packages/client/ui-workspace/src/client/rows/WorkspaceBrowser.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [1448L] Implementa WorkspaceBrowser (L906-1448), SessionTree (L314-675), FlatList (L678-784) e SearchResults (L795-898) com watermarks, drag manual e busca híbrida. |
| `packages/client/ui-workspace/src/client/rows/WorkspaceDialogs.tsx` | codigo | `apps/p2/plugins/sessions/project-commands.tsx` | [141L] Renderiza WorkspaceDialogs (L14-141) com modais de renomeação (checagem de duplicata e IME) e remoção aguardando projeção. |
| `packages/client/ui-workspace/src/client/session-actions/ArchiveSession.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [142L] Exporta ArchiveSessionRowButton (L25-43) e SessionArchiveConfirmDialog (L53-142) listando atividades ativas antes de parar e arquivar. |
| `packages/client/ui-workspace/src/client/session-actions/PinSession.tsx` | codigo | `apps/p2/plugins/sessions/SessionSheet.tsx` | [45L] Exporta PinSessionRowButton (L29-45) para botão inline de fixar/desafixar sessão com checagem de acesso. |
| `packages/client/ui-workspace/src/client/session-actions/RenameSession.tsx` | codigo | `apps/p2/plugins/sessions/SessionSheet.tsx` | [95L] Exporta SessionRenameDialog (L18-30) e RenameForm (L33-95) com guarda de composição IME no overlay de renomeação. |
| `packages/client/ui-workspace/src/client/session-actions/RowActionToast.tsx` | codigo | `apps/p2/src/web/ErrorToast.tsx` | [14L] Exporta RowActionToast (L10-14) despachando RowToastState para o slot keyed workspace.toast. |
| `packages/client/ui-workspace/src/client/session-actions/SessionMenu.tsx` | codigo | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [13L] Exporta SessionMenu (L7-13) adaptando o slot legado sidebar.workspaces.session.menu.item para contextMenu.content. |
| `packages/client/ui-workspace/src/client/session-actions/context-menus.tsx` | codigo | `apps/p2/plugins/sessions/commands.tsx` | [86L] Implementa registerSessionMenus (L22-86) registrando ações estruturadas de sessão em ctx.contextMenus com reatividade de acesso. |
| `packages/client/ui-workspace/src/client/session-actions/derived.ts` | codigo | `apps/p2/` | [26L] Exporta derive (L12-26) memoizando projeções sobre HostObservable por identidade de snapshot. |
| `packages/client/ui-workspace/src/client/shortcuts.ts` | codigo | `apps/p2/plugins/sessions/commands.tsx` | [146L] Exporta createWorkspaceShortcutControls (L32-47) e installWorkspaceShortcuts (L59-146) registrando 7 atalhos de workspace/sessão. |
| `packages/client/ui-workspace/src/client/stores.ts` | codigo | `apps/p2/plugins/sessions/sidebar-settings.ts` | [133L] createWorkspaceViewStore (L83-L130) persiste modo de agrupamento, ordenação, expansão e filtro de arquivadas em localStorage. |
| `packages/client/ui-workspace/src/client/toast/Toast.tsx` | codigo | `apps/p2/src/web/ErrorToast.tsx` | [44L] ToastEntry (L11-L14), ArchiveToastEntry (L21-L31) e WorkspaceToast (L38-L44) renderizam avisos chaveados no slot Toast. |
| `packages/client/ui-workspace/src/client/toast/register.ts` | codigo | `apps/p2/plugins/sessions/web.tsx` | [103L] registerToasts (L13-L103) registra factory workspace.toast.content e 12 avisos chaveados de erro, fork e arquivo. |
| `packages/client/ui-workspace/src/client/tree.ts` | codigo | `apps/p2/plugins/sessions/sidebar/model.ts` | [670L] Deriva árvore e lista plana (deriveGroups L438-L471, deriveFlat L511-L528), ordenação manual (L177-L207) e busca híbrida (L552-L644). |
| `packages/client/ui-workspace/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações TypeScript ambientes para módulos CSS (L1-L6). |
| `packages/client/ui-workspace/src/index.ts` | codigo | `apps/p2/` | [19L] Define esquema Config volátil recentViewLimit (L14-L16) e apply vazio (L19) no host. |
| `packages/client/ui-workspace/src/types.ts` | codigo | `apps/p2/` | [8L] Interface WorkspaceNavigationConfig (L5-L8) compartilhando Volatile&lt;number&gt; recentViewLimit entre host e browser. |
| `packages/client/ui-workspace/tests/access-assembly.client.spec.tsx` | teste | `apps/p2/` | [153L] Testa permissões granulares de workspace na árvore montada. |
| `packages/client/ui-workspace/tests/apply.client.spec.ts` | teste | `apps/p2/` | [1079L] Testa ciclo de vida, slots, hooks, toasts e fork em apply. |
| `packages/client/ui-workspace/tests/browser-styles.client.spec.ts` | teste | `apps/p2/` | [198L] Asserta regras e métricas CSS em WorkspaceBrowser e Rows. |
| `packages/client/ui-workspace/tests/config.host.spec.ts` | teste | `apps/p2/` | [25L] Valida schema Config recentViewLimit e plugin host inerte. |
| `packages/client/ui-workspace/tests/host-home-staleness.client.spec.tsx` | teste | `apps/p2/` | [98L] Testa atualização reativa de $host.home após connection/reset. |
| `packages/client/ui-workspace/tests/menu-button.tsx` | teste | `apps/p2/` | [9L] Stub renderMenuButton para testes de posicionamento e rótulo. |
| `packages/client/ui-workspace/tests/path-suffix.client.spec.ts` | teste | `apps/p2/` | [49L] Testa sufixos mínimos únicos em distinguishingPathSuffixes para workspaces homônimos. |
| `packages/client/ui-workspace/tests/recent-views.client.spec.ts` | teste | `apps/p2/` | [234L] Testa retenção LRU e prioridade de atenção em RecentSessionViews. |
| `packages/client/ui-workspace/tests/rename-assembly.client.spec.tsx` | teste | `apps/p2/` | [236L] Testa cadeia integrada de menu, diálogo de renomeação e atualização. |
| `packages/client/ui-workspace/tests/rows.client.spec.tsx` | teste | `apps/p2/` | [1498L] Testa renderização, hover cards, drag, marquee e acesso em linhas. |
| `packages/client/ui-workspace/tests/section-scroller.client.ts` | teste | `apps/p2/` | [12L] Fixture SECTION\_INJECT e SECTION\_HOOK\_CONTEXT de scroller para testes. |
| `packages/client/ui-workspace/tests/session-actions.client.spec.tsx` | teste | `apps/p2/` | [712L] Testa botões de fixar/arquivar, diálogos e toasts de ações. |
| `packages/client/ui-workspace/tests/session-context-menu.client.spec.tsx` | teste | `apps/p2/` | [25L] Testa propagação de alvo e fechamento de SessionMenu. |
| `packages/client/ui-workspace/tests/session-menu-actions.client.spec.ts` | teste | `apps/p2/` | [136L] Testa ordem, ícones e permissões de registerSessionMenus. |
| `packages/client/ui-workspace/tests/session-status.client.ts` | teste | `apps/p2/` | [33L] Test double provideSessionStatus para tabela de leitura em testes. |
| `packages/client/ui-workspace/tests/shortcuts.client.spec.ts` | teste | `apps/p2/` | [289L] Testa registro, bloqueios modais e alvos dos atalhos de workspace. |
| `packages/client/ui-workspace/tests/tree.client.spec.ts` | teste | `apps/p2/` | [1015L] Testa ordenação, derivação de grupos/lista plana, busca e store. |
| `packages/client/ui-workspace/tests/workspace-browser.client.spec.tsx` | teste | `apps/p2/` | [2872L] Testes da UI de workspaces, busca, DnD e árvore. |
| `packages/client/ui-workspace/tests/workspace-picker-factory.client.spec.tsx` | teste | `apps/p2/` | [170L] Testes da factory do seletor de workspaces e diretórios. |
| `packages/client/ui-workspace/tests/workspace-picker.client.spec.tsx` | teste | `apps/p2/` | [499L] Testes do componente WorkspacePicker, busca acentuada e foco. |
| `packages/client/ui-workspace/tests/workspaces-service.client.spec.ts` | teste | `apps/p2/` | [1668L] Testes do UiWorkspaceService, sessões, LRU e rascunhos. |
| `packages/client/ui-workspace/tsdown.config.ts` | codigo | `apps/p2/` | [3L] Configuração mínima de empacotamento cliente via clientBundle. |
| `packages/client/web/src/apply-injections.ts` | codigo | `apps/p2/src/hosts/web.ts` | [52L] Executa sequencialmente entradas IndexInjection no DOM via applyIndexInjections (L18-52). |
| `packages/client/web/src/base.css` | codigo | `apps/p2/src/runtime/page.ts` | [135L] Estilos base e regras -webkit-app-region para Electron macOS. |
| `packages/client/web/src/boot-client.ts` | codigo | `apps/p2/src/hosts/web/main.tsx` | [151L] Orquestra bootClient (L59-80) com Cordis Loader, 8 entries obrigatórios em requiredClientEntryNames (L26-35) e assertEntriesActive (L98-136). |
| `packages/client/web/src/boot-page.module.css` | codigo | `apps/p2/src/runtime/page.ts` | [104L] Estilos CSS Modules do skeleton e arco de progresso. |
| `packages/client/web/src/boot-page.ts` | codigo | `apps/p2/src/runtime/page.ts` | [103L] Renderiza em BootPage (L18-103) o progresso --dsh-boot-arc de 72deg a 288deg e relatórios de falha sem framework. |
| `packages/client/web/src/boot.ts` | codigo | `packages/chord/src/surfaces/client.ts` | [135L] Entrada AppWebEntry (L23-135) que monta BootPage, aguarda \_\_DSH\_BOOT\_READY\_\_, pré-carrega módulos via prefetchImmediateTier (L128-134) e inicia bootClient, drag recall e mountClient. |
| `packages/client/web/src/css-modules.d.ts` | codigo | `apps/p2/` | [6L] Declarações de tipos TypeScript para arquivos CSS Modules. |
| `packages/client/web/src/index.ts` | codigo | `packages/chord/src/web/page.ts` | [12L] Barrel público reexportando entry web, boot e regiões. |
| `packages/client/web/src/loader-status.ts` | codigo | `apps/p2/` | [35L] Espelha FIBER\_STATE e STATE\_LABELS do Cordis Loader (L15-35). |
| `packages/client/web/src/mount.ts` | codigo | `packages/chord/src/web/page.ts` | [24L] Injeta uiRenderer em fibra reativa Cordis via mountClient (L19-24). |
| `packages/client/web/src/platform.ts` | codigo | `apps/p2/src/hosts/web/packages.ts` | [29L] Lista os 11 pacotes compartilhados em PLATFORM\_MODULES e STATIC\_MODULE\_MANIFEST\_EXPORT (L8-29). |
| `packages/client/web/src/seed.ts` | codigo | `packages/chord/src/web/scripts.ts` | [50L] Expõe compiledModule e getStaticModules para módulos pré-compilados no cliente (L17-50). |
| `packages/client/web/src/window-drag/recall.ts` | codigo | `apps/p2-mac/Sources/P2Mac/WindowChrome.swift` | [224L] Contorna electron#32341 em installWindowDragRecall (L61-210) pulsando data-window-drag-recall via MutationObserver, ResizeObserver e rAF. |
| `packages/client/web/src/window-drag/regions.ts` | codigo | `apps/p2-mac/Sources/P2Mac/WindowChrome.swift` | [92L] Define INTERACTIVE\_SELECTOR, containsPoint e isDraggableAt para hit-test de regiões arrastáveis (L58-92). |
| `packages/client/web/tests/base-styles.client.spec.ts` | teste | `apps/p2/` | [88L] Testes das regras base CSS e regiões drag. |
| `packages/client/web/tests/boot-client.client.spec.ts` | teste | `apps/p2/` | [263L] Testes de inicialização e assertividade do bootClient. |
| `packages/client/web/tests/boot-page.client.spec.ts` | teste | `apps/p2/` | [61L] Testes do skeleton DOM e arco BootPage. |
| `packages/client/web/tests/boot.client.spec.ts` | teste | `apps/p2/` | [343L] Testes do ciclo AppWebEntry, pré-fetch e prontidão. |
| `packages/client/web/tests/mount.client.spec.ts` | teste | `apps/p2/` | [47L] Testes da montagem Cordis via mountClient. |
| `packages/client/web/tests/source-static-modules.client.ts` | teste | `apps/p2/` | [41L] Fixture estática de módulos para testes do cliente. |
| `packages/client/web/tests/window-drag-recall.client.spec.ts` | teste | `apps/p2/` | [446L] Testes do contorno installWindowDragRecall para Electron macOS. |
| `packages/client/web/tests/window-drag-regions.client.spec.ts` | teste | `apps/p2/` | [60L] Testes de hit-testing em regiões arrastáveis isDraggableAt. |
| `packages/client/web/tsdown.config.ts` | codigo | `apps/p2/` | [6L] Configuração mínima de build cliente do pacote web. |
