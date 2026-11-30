# Inventário `dsh`: `packages-host`

Total: **60** arquivos (12108 linhas; `codigo`: 32, `teste`: 28, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/host/authentication-desktop/src/index.ts` | codigo | `apps/p2/src/runtime/local-owner.ts` | [42L] Autentica o host desktop criando Peer owner via cookie estatico dsh-desktop-session comparado com timingSafeEqual contra readSecret. |
| `packages/host/authentication-desktop/tests/plugin.host.spec.ts` | teste | `apps/p2/` | [28L] Teste de plugin host para autenticacao de cookie desktop. |
| `packages/host/authentication-token/src/browser-auth.ts` | codigo | `apps/p2/plugins/devices/owner-access.ts` | [455L] Implementa BrowserAuth com launchToken por processo, segredo HMAC em disco, troca de ?token= por cookie v1/v2 e eviccao acima de 16 cookies. |
| `packages/host/authentication-token/src/index.ts` | codigo | `apps/p2/plugins/devices/server.ts` | [156L] Registra authenticator, rotas / e CONNECT\_PATH, entry-url com ?token= e upgrade WebSocket unico por apiPeer em /api/remote.mux. |
| `packages/host/authentication-token/src/types.ts` | codigo | `apps/p2/plugins/devices/server.ts` | [18L] Augmenta tipos de Services no Cordis com peers autenticados pelo host. |
| `packages/host/authentication-token/tests/browser-auth.host.spec.ts` | teste | `apps/p2/plugins/devices/owner-access.ts` | [442L] Testes unitários de BrowserAuth: cookies HMAC, portas e expiração |
| `packages/host/authentication-token/tests/browser-credentials.ts` | teste | `apps/p2/` | [44L] Fixture RecordCredentials simulando CredentialProvider em memória para testes |
| `packages/host/authentication-token/tests/loader.host.spec.ts` | teste | `apps/p2/plugins/devices/server.ts` | [147L] Testes Loader de Token: rotas HTTP, peers e descarte |
| `packages/host/authentication-token/tests/plugin.host.spec.ts` | teste | `apps/p2/plugins/devices/server.ts` | [229L] Testes do plugin Token: connect, upgrade, entrada e teardown |
| `packages/host/directory-picker-auto/src/index.ts` | codigo | `apps/p2/` | [112L] Plugin Cordis apply (L69-112) que escolhe o backend e monta o par backend/surface via ctx.loader.create. |
| `packages/host/directory-picker-auto/src/probe.ts` | codigo | `apps/p2/` | [44L] Sonda PATH com accessSync X\_OK em canExecute (L20-28) e hasLinuxChooserBinary (L36-44) para zenity/kdialog. |
| `packages/host/directory-picker-auto/src/resolve.ts` | codigo | `apps/p2/` | [61L] Função pura resolveDirectoryPickerBackend (L55-61) decidindo entre native e browse conforme host, SSH e display. |
| `packages/host/directory-picker-auto/tests/loader-composition.spec.ts` | teste | `apps/p2/` | [327L] Testes Loader montando pares native/browse e teardown HMR |
| `packages/host/directory-picker-auto/tests/resolve.spec.ts` | teste | `apps/p2/` | [98L] Testes unitários de resolveDirectoryPickerBackend, hasLinuxChooserBinary e canExecute |
| `packages/host/directory-picker-browse/src/index.ts` | codigo | `apps/p2/src/runtime/environments.ts` | [324L] Backend BrowseDirectoryPicker (L187-324) com boundedInsert (L76-96), raceAbort (L108-134), fullyQualified (L50-54) e createDirectory. |
| `packages/host/directory-picker-browse/tests/service.spec.ts` | teste | `apps/p2/` | [231L] Testes de BrowseDirectoryPicker: listagem, truncamento, abort, symlinks e mkdir |
| `packages/host/directory-picker-browse/tsdown.config.ts` | codigo | `apps/p2/` | [15L] Configuração tsdown ESM em defineConfig (L4-15) para empacotamento Node. |
| `packages/host/directory-picker-native/src/index.ts` | codigo | `apps/p2/` | [37L] Plugin Cordis NativeDirectoryPicker (L23-37) expondo capacidade native via pickNativeDirectory (L24-28). |
| `packages/host/directory-picker-native/src/native-picker.ts` | codigo | `apps/p2/` | [143L] Seletor multiplataforma pickNativeDirectory (L93-143) dirigindo osascript JXA macOS, koffi Win32 e zenity/kdialog Linux. |
| `packages/host/directory-picker-native/src/win32-dialog-bindings.ts` | codigo | `apps/p2/` | [206L] Bindings FFI koffi em loadWin32DialogBindings (L94-183) e closeThreadWindows (L191-206) para COM IFileOpenDialog. |
| `packages/host/directory-picker-native/src/win32-dialog-host.ts` | codigo | `apps/p2/` | [34L] Lançador spawnDialogWorker (L24-32) que inicia o processo filho do diálogo Win32 e reexporta closeThreadWindows. |
| `packages/host/directory-picker-native/src/win32-dialog-logic.ts` | codigo | `apps/p2/` | [147L] Sequenciador COM puro runFolderDialog (L119-147) com DPI, STA, Alt para foreground e release garantido. |
| `packages/host/directory-picker-native/src/win32-dialog-worker.ts` | codigo | `apps/p2/` | [55L] Entrypoint IPC filho (L44-55) executando runFolderDialog bloqueante e emitindo showing, done e error. |
| `packages/host/directory-picker-native/src/win32-dialog.ts` | codigo | `apps/p2/` | [159L] Driver principal pickWin32Directory (L66-159) gerenciando filho IPC, retentativas WM\_CLOSE no abort e kill. |
| `packages/host/directory-picker-native/tests/built-worker.e2e.ts` | teste | `apps/p2/` | [33L] Teste E2E do bundle CJS lib/worker.cjs sob Node puro |
| `packages/host/directory-picker-native/tests/native-picker.spec.ts` | teste | `apps/p2/` | [295L] Testes unitários de pickNativeDirectory para macOS, Win32 e Linux |
| `packages/host/directory-picker-native/tests/service.spec.ts` | teste | `apps/p2/` | [21L] Teste de registro Cordis de NativeDirectoryPicker e capacidade estável |
| `packages/host/directory-picker-native/tests/win32-dialog-bindings.spec.ts` | teste | `apps/p2/` | [431L] Testes dos bindings koffi e worker com COM simulado |
| `packages/host/directory-picker-native/tests/win32-dialog-logic.spec.ts` | teste | `apps/p2/` | [106L] Testes da sequência COM de runFolderDialog e limpeza de estado |
| `packages/host/directory-picker-native/tests/win32-dialog.spec.ts` | teste | `apps/p2/` | [189L] Testes do driver pickWin32Directory: protocolo IPC e WM\_CLOSE |
| `packages/host/directory-picker-native/tsdown.config.ts` | codigo | `apps/p2/` | [31L] Configuração tsdown ESM e worker CJS em defineConfig (L9-31) com koffi externo. |
| `packages/host/directory-picker/src/index.ts` | codigo | `apps/p2/plugins/envs/contract.ts` | [115L] Define o serviço Cordis DirectoryPicker (L103-113), capacidades native/browse (L20-72) e DirectoryPickerError (L78-88). |
| `packages/host/directory-picker/src/types.ts` | codigo | `apps/p2/src/runtime/schemas.ts` | [39L] Declara os tipos cliente-seguros DirectoryEntry (L11-18) e DirectoryListing (L21-39) com crumbs e truncated. |
| `packages/host/directory-picker/tests/seam.spec.ts` | teste | `apps/p2/` | [35L] Testes do contrato DirectoryPicker e atributos de DirectoryPickerError |
| `packages/host/frontend-static/src/index.ts` | codigo | `apps/p2/src/hosts/web.ts` | [153L] Plugin Cordis apply (L130-153) e serveStatic (L91-123) servindo dist SPA com auth no índice, ETag e base href. |
| `packages/host/frontend-static/tests/frontend-static.spec.ts` | teste | `apps/p2/` | [421L] Testes Loader de frontend-static: rotas HTTP, ETag, auth e travessia |
| `packages/host/open-in-app/src/catalog.ts` | codigo | `apps/p2/` | [393L] Catálogo declarativo OPEN\_IN\_APP\_CATALOG (L181-393) de gerenciadores, IDEs, clientes Git e terminais por plataforma. |
| `packages/host/open-in-app/src/icons.ts` | codigo | `apps/p2/` | [162L] Extração de ícones extractAppIcon (L144-162) via plutil/sips no macOS, PowerShell no Windows e XDG no Linux. |
| `packages/host/open-in-app/src/index.ts` | codigo | `apps/p2/` | [300L] Plugin Cordis apply (L124-300) servindo rotas owner-only /open-in-app/{apps,icon,open} com cache e refresh ENOENT. |
| `packages/host/open-in-app/src/internals.ts` | codigo | `apps/p2/` | [6L] Objeto mutável internals (L6) para injeção de fatos de plataforma em testes. |
| `packages/host/open-in-app/src/resolver.ts` | codigo | `apps/p2/` | [765L] Resolução resolveOpenInAppApps (L652-668) e launcher launchDetachedApp (L75-102) com scrub de env e registro Win32. |
| `packages/host/open-in-app/src/shared.ts` | codigo | `apps/p2/` | [37L] Constantes de rotas e contratos OpenInAppAppsPayload/OpenInAppOpenPayload (L11-37) compartilhados entre host e browser. |
| `packages/host/open-in-app/tests/host-routes.spec.ts` | teste | `apps/p2/` | [532L] Testes Loader das rotas /open-in-app/\*: auth, cache e refresh |
| `packages/host/open-in-app/tests/icons.spec.ts` | teste | `apps/p2/` | [284L] Testes de extractAppIcon para macOS, PowerShell Win32 e Linux |
| `packages/host/open-in-app/tests/launch-detached.spec.ts` | teste | `apps/p2/` | [56L] Testes da janela watchMs de launchDetachedApp após unref |
| `packages/host/open-in-app/tests/resolver.spec.ts` | teste | `apps/p2/` | [705L] Testes unitários de descoberta, sanitização e lançamento de apps. |
| `packages/host/open-in-app/tsdown.config.ts` | codigo | `apps/p2/` | [19L] Configuração tsdown ESM Node apontando para lib/types/index.js. |
| `packages/host/plugin-inventory/src/index.ts` | codigo | `apps/p2/src/hosts/plugins.ts` | [121L] Define PluginInventoryGateway (L51-74) e readPluginInventory (L82-120) projetando entradas do loader Cordis, metadados, diagnósticos de falha e presets via Typert. |
| `packages/host/plugin-inventory/src/types.ts` | codigo | `packages/chord/src/node/plugins/plugins.ts` | [77L] Declara os tipos públicos de inventário PluginFiberPhase (L8-14), PluginInventoryEntry (L17-28), AgentPresetPluginRow (L34-51) e PluginInventorySnapshot (L68-77). |
| `packages/host/plugin-inventory/tests/inventory.spec.ts` | teste | `apps/p2/` | [254L] Testes do inventário de plugins, presets e falhas. |
| `packages/host/product-telemetry-otel/src/index.ts` | codigo | `packages/coding-agent/src/extensions/diagnostico/observabilidade/exportar.ts` | [121L] Implementa ProductTelemetry (L61-121) configurando ctx.otel.createEventReporter para o coletor OTLP com header x-channel e cancelamento por AbortController no shutdown. |
| `packages/host/product-telemetry-otel/tests/fixtures/driver.ts` | teste | `apps/p2/` | [43L] Fixture driver Cordis para carregamento e composição OTel. |
| `packages/host/product-telemetry-otel/tests/fixtures/shutdown.ts` | teste | `apps/p2/` | [12L] Fixture mínimo Cordis exercitando evento no shutdown. |
| `packages/host/product-telemetry-otel/tests/loader-composition.e2e.ts` | teste | `apps/p2/` | [62L] Teste e2e de composição do loader Cordis OTel. |
| `packages/host/product-telemetry-otel/tests/telemetry.spec.ts` | teste | `apps/p2/` | [233L] Testes de validação de URL, exportação e shutdown. |
| `packages/host/webserver/src/index.ts` | codigo | `packages/chord/src/node/http/http.ts` | [872L] Implementa WebServer (L433-870) sobre Cordis com validação anti-wildcard em bind (L218-312, L434-452), gzip (L314-342), TLS, upgrades HTTP e recursos Fetch. |
| `packages/host/webserver/src/injections.ts` | codigo | `packages/chord/src/node/surfaces/web.ts` | [119L] Implementa renderRow (L47-71), escapeHtmlAttribute (L34-40) e renderIndexInjections (L96-119) para serializar scripts, dados JSON e READY\_MARKUP em HTML. |
| `packages/host/webserver/tests/event-isolation.host.spec.ts` | teste | `apps/p2/` | [88L] Testes de isolamento de eventos de contexto Cordis. |
| `packages/host/webserver/tests/tls-fixture.ts` | teste | `apps/p2/` | [70L] Fixture gerador de certificado TLS autoassinado para testes. |
| `packages/host/webserver/tests/webserver.spec.ts` | teste | `apps/p2/` | [1354L] Suíte completa de rotas, TLS, gzip, auth e injeções. |
