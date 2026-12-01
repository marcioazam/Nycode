# Leitura integral: packages-desktop

OpenCode `fc31a485`. 178/178 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (12)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/desktop/src/main/files/attachment-picker-machine.ts:102-156` | \[P,T\] Seleção de anexos com orçamento de bytes por seleção (budget), leitura única por arquivo com claim por attempt: leitura que excede o restante é rejeitada (size-limit), falha devolve o arquivo como unread para retry, e sender.cleared/disposed revogam autorizações — modelo de autorização escopada que limita quanto anexo entra no contexto. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/files/attachment-picker.ts:12-16,108-123` | \[P,T\] MAX\_ATTACHMENT\_BYTES = 20\*1024\*1024 aplicado tanto por arquivo quanto como soma da seleção (assertAttachmentBudget), com leitura limitada a maxBytes restantes. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/ipc-handlers/files.ts:31-31` | \[S\] FilesOpenBrowser só abre URL que casa /^https?:/i; qualquer outro esquema retorna false sem abrir. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/ipc-handlers/plugins.ts:14-21` | \[S\] caller() exige janela não destruída, webContents igual ao sender e URL de renderer; senão lança plugin.caller.invalid. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/ipc-machine.ts:1-2` | \[L\] Buffer de eventos por janela limitado a MAX\_BUFFERED\_EVENTS = 1024 enquanto o renderer não liga a porta; excedente descartado. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/plugin/host.ts:1028-1056` | \[T,X\] call valida input por Schema.decodeUnknownPromise e output por Schema.encodeUnknownPromise, combina caller.signal com provider.signal via AbortSignal.any e re-confere o provider após o decode para não chamar instância retirada — fronteira validada para IPC de plugins. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/plugin/host.ts:742-750` | \[X\] provide impõe namespace: plugin só provê Ipcs sob o próprio id (ipc === id \|\| ipc.startsWith(id + ".")) e rejeita provedor duplicado — isolamento de namespace entre extensões. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/plugin/module.ts:31-56` | \[X,S\] evaluateMain avalia bundle de plugin com require restrito: módulos compartilhados por nome, electron/builtins nativos, módulos window-only como placeholders inertes e erro para qualquer outro — allowlist de módulos para código de extensão não confiável. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/service/shell-env.ts:113-129` | \[T\] Env do shell do usuário carregado com timeout de TIMEOUT = 5000 ms (linha 5); tenta -il, depois -l, depois env do app; nushell pulado. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/service/sidecar-credentials.ts:30-42` | \[S\] Credencial do sidecar fica só no processo main: o renderer recebe apenas a origem (ready devolve só url), e authorization injeta o header Basic apenas quando a URL tem a origem exata do sidecar. Padrão de fronteira de confiança: segredo nunca entra no contexto do cliente/agente. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/main/storage/drafts.ts:16-26,93-103` | \[P\] Blobs content-addressed (SHA-256) para partes de imagem e listas de chunks de texto de pastes grandes, referenciados por id dentro do documento; set strict recusa escrita com referências pendentes e o GC coleta só blobs sem referência fora da graça de 15 min. Mecanismo de dedup/chunking de conteúdo colado grande reutilizável por um harness. | C (R22, R25, camada 2): app Electron |
| `packages/desktop/src/shared/ipc-rpc/plugins.ts:99-118` | \[T,X\] RPCs de plugins com schemas estritos (ids ≤256/16384 chars, layout com limites numéricos, PluginPayload passthrough) e códigos de erro categorizados — contrato validado na fronteira renderer↔main. | C (R22, R25, camada 2): app Electron |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/desktop/drizzle.config.ts` | 7 | `})` | config Drizzle para migrações SQLite do desktop | U | N |
| `packages/desktop/electron-builder.config.ts` | 301 | `export default getConfig()` | config de empacotamento Electron por canal | U | N |
| `packages/desktop/electron.vite.config.ts` | 134 | `})` | config electron-vite com chunking do grafo inicial | U | N |
| `packages/desktop/script/build.ts` | 34 | `await verifyBundles(path.join(dir, "out"` | script que prepara recursos e builda o app | U | N |
| `packages/desktop/script/copy-icons.ts` | 16 | `console.log('Copied ${channel} icons from ${src} to ${d` | script que copia ícones do canal para resources | U | N |
| `packages/desktop/script/copy-metainfo.ts` | 51 | `console.log('Generated metainfo for ${channel} at resourc` | gera metainfo AppStream XML por canal | U | N |
| `packages/desktop/script/dev-electron.ts` | 42 | `}` | prepara bundle .app de dev do Electron assinado ad hoc | U | N |
| `packages/desktop/script/dev.ts` | 240 | `await main()` | orquestra dev do desktop: perfil, server, electron | U | N |
| `packages/desktop/script/migration.ts` | 65 | `}` | renderiza migrações Drizzle em migration.gen.ts | U | N |
| `packages/desktop/script/pack.ts` | 79 | `}` | empacota app para mac/win/linux e escreve app-update.yml | U | N |
| `packages/desktop/script/picker.ts` | 78 | `}` | plugin Vite que injeta atributos source:linha no JSX | U | N |
| `packages/desktop/script/preview-binding.ts` | 49 | `)` | verifica binding nativo ffi-rs no pacote | U | N |
| `packages/desktop/script/utils.ts` | 139 | `}` | utilitários de canal, CLI nativo e download | U | N |
| `packages/desktop/script/verify-bundles.ts` | 51 | `}` | parseia bundles main/preload sem executar | U | N |
| `packages/desktop/src/main/constants.ts` | 16 | `export const APP_USER_MODEL_ID = identity.appUserMo` | constantes de canal, versão e identidade do app | U | N |
| `packages/desktop/src/main/deep-links/index.ts` | 52 | `})` | roteia deep links às janelas via máquina de entrega | U | N |
| `packages/desktop/src/main/deep-links/machine.ts` | 198 | `}` | máquina de estados de entrega/retry de deep links | U | N |
| `packages/desktop/src/main/desktop.ts` | 52 | `)` | bootstrap do processo main com layers Effect | U | N |
| `packages/desktop/src/main/diagnostics/options.ts` | 21 | `}` | switches de debug e porta de remote debugging | S | N |
| `packages/desktop/src/main/files/apps.ts` | 202 | `}` | resolve caminhos de apps externos por plataforma | U | N |
| `packages/desktop/src/main/files/attachment-picker-machine.ts` | 272 | `}` | máquina de estado do seletor de anexos com budget | P,T | S |
| `packages/desktop/src/main/files/attachment-picker.ts` | 138 | `}` | autorizações de leitura de anexos e budget de bytes | P,T | S |
| `packages/desktop/src/main/files/external-url.ts` | 8 | `}` | whitelist de protocolos para abrir URL externa | S | N |
| `packages/desktop/src/main/files/hex.ts` | 79 | `}` | detecta instalação do app Hex por plataforma | U | N |
| `packages/desktop/src/main/files/index.ts` | 278 | `}` | serviço de arquivos: pickers, clipboard, openPath | U | N |
| `packages/desktop/src/main/files/picker-start.ts` | 16 | `}` | calcula diretório inicial dos diálogos nativos | U | N |
| `packages/desktop/src/main/identity.ts` | 43 | `}` | resolve nome/appID/AUMID por canal | U | N |
| `packages/desktop/src/main/index.ts` | 40 | `}` | entry do main: config, lock, janela cedo | U | N |
| `packages/desktop/src/main/ipc-events.ts` | 20 | `}` | sink de eventos IPC para renderers | U | N |
| `packages/desktop/src/main/ipc-handlers/app.ts` | 74 | `}` | handlers IPC do app: deep links, onboarding, logs | U | N |
| `packages/desktop/src/main/ipc-handlers/context.ts` | 11 | `}` | resolve WebContents do sender RPC | U | N |
| `packages/desktop/src/main/ipc-handlers/events.ts` | 17 | `)` | Handler IPC de eventos do desktop | U | N |
| `packages/desktop/src/main/ipc-handlers/files.ts` | 41 | `)` | Handlers IPC de arquivos, pickers e clipboard | U | N |
| `packages/desktop/src/main/ipc-handlers/menu.ts` | 24 | `)` | Handler IPC de ações de menu | U | N |
| `packages/desktop/src/main/ipc-handlers/plugins.ts` | 54 | `)` | Handlers IPC de plugins de GUI por janela | U | N |
| `packages/desktop/src/main/ipc-handlers/storage.ts` | 37 | `)` | Handlers IPC de storage e rascunhos entre janelas | U | N |
| `packages/desktop/src/main/ipc-handlers/window.ts` | 94 | `)` | Handlers RPC de janela: foco, zoom, toast, barra de tarefas | U | N |
| `packages/desktop/src/main/ipc-machine.ts` | 314 | `}` | Máquina de estado das portas IPC por janela; buffer e drenagem de eventos | L | S |
| `packages/desktop/src/main/ipc-transport.ts` | 193 | `)` | protocolo RPC Effect sobre MessagePort com filas por janela | U | N |
| `packages/desktop/src/main/ipc.ts` | 127 | `})` | compõe handlers RPC e wiring de janelas/portas IPC | U | N |
| `packages/desktop/src/main/lifecycle/configure.ts` | 101 | `}` | configuração Electron pré-ready: userData, switches, test root | U | N |
| `packages/desktop/src/main/lifecycle/deep-link.ts` | 14 | `}` | valida e extrai window id de deep link opencode://console | U | N |
| `packages/desktop/src/main/lifecycle/desktop-initialization.ts` | 38 | `)` | layer de init: env, certificados, proxy, app.whenReady | U | N |
| `packages/desktop/src/main/lifecycle/environment.ts` | 147 | `}` | ambiente: certificados TLS, proxy no\_proxy, protocolo, spellcheck | U | N |
| `packages/desktop/src/main/lifecycle/index.ts` | 268 | `)` | lifecycle do app: driver quit/restart, deep links, janelas | U | N |
| `packages/desktop/src/main/lifecycle/launch-links.ts` | 28 | `}` | captura links opencode:// de argv e open-url até o router | U | N |
| `packages/desktop/src/main/lifecycle/machine.ts` | 271 | `}` | máquina de estados quit/restart/handoff de plugins | U | N |
| `packages/desktop/src/main/lifecycle/marks.ts` | 7 | `> = { entry: Date.now() }` | Marcas de tempo de inicialização para benchmark | U | N |
| `packages/desktop/src/main/lifecycle/onboarding-machine.ts` | 76 | `}` | máquina de estados do onboarding de primeiro launch | U | N |
| `packages/desktop/src/main/lifecycle/onboarding.ts` | 103 | `})` | Onboarding do primeiro uso; cria pasta padrão | U | N |
| `packages/desktop/src/main/lifecycle/shutdown.ts` | 38 | `)` | registro de participantes stop/resume no shutdown | U | N |
| `packages/desktop/src/main/native/corners.ts` | 42 | `}` | gera bitmaps nativos para cantos arredondados de janelas | U | N |
| `packages/desktop/src/main/native/debug.ts` | 161 | `}` | force-focus via CDP com máquina de estados e timeout | U | N |
| `packages/desktop/src/main/native/force-focus-machine.ts` | 241 | `}` | máquina de estados do force-focus CDP com fila de requests | U | N |
| `packages/desktop/src/main/native/install-cli-machine.ts` | 67 | `}` | máquina de estados da instalação do CLI via menu | U | N |
| `packages/desktop/src/main/native/install-cli.ts` | 80 | `})` | Instalador do CLI com diálogos de resultado | U | N |
| `packages/desktop/src/main/native/jump-list.ts` | 31 | `}` | jump list da taskbar Windows com tasks new-session/new-window | U | N |
| `packages/desktop/src/main/native/logging-machine.ts` | 194 | `}` | máquina de estados netlog e export de debug logs | U | N |
| `packages/desktop/src/main/native/logging.ts` | 433 | `}` | logging Electron: netlog, crashpad, export zip de logs | U | N |
| `packages/desktop/src/main/native/menu-actions.ts` | 100 | `}` | executa ações do menu nativo (zoom, janela, edição) | U | N |
| `packages/desktop/src/main/native/menu-machine.ts` | 73 | `}` | máquina de estados do menu macOS e seleção de janela | U | N |
| `packages/desktop/src/main/native/menu.ts` | 178 | `}` | constrói menu nativo com contribuições de plugins GUI | U | N |
| `packages/desktop/src/main/native/spellcheck-languages.ts` | 16 | `}` | escolhe dicionários de spellcheck por idioma do sistema | U | N |
| `packages/desktop/src/main/native/spellcheck.ts` | 74 | `}` | aplica spellcheck e itens de menu de dicionário | U | N |
| `packages/desktop/src/main/native/translations.ts` | 74 | `}` | bundle de traduções nativas e formatação i18n | U | N |
| `packages/desktop/src/main/notifications/index.ts` | 45 | `}` | toasts nativos com tag, clique foca janela | U | N |
| `packages/desktop/src/main/paths.ts` | 20 | `}).pipe(Effect.orDie)` | resolve paths de preload e renderer do desktop | U | N |
| `packages/desktop/src/main/plugin/embeds.ts` | 352 | `}` | gerencia WebContentsView de plugins GUI com layout e captura | U | N |
| `packages/desktop/src/main/plugin/enable-state.ts` | 15 | `}` | lê estado enabled dos plugins GUI do sqlite | U | N |
| `packages/desktop/src/main/plugin/error.ts` | 19 | `}` | mapeia erros de plugin para códigos do renderer | U | N |
| `packages/desktop/src/main/plugin/host-machine.ts` | 522 | `return { state: queued.state, commands: [..` | Máquina de estados do host: watch, listagem e catálogos i18n | U | N |
| `packages/desktop/src/main/plugin/host.ts` | 1132 | `}` | Host de plugins GUI: IPC validado, credenciais, listing | U,X | S |
| `packages/desktop/src/main/plugin/index.ts` | 107 | `)` | Serviço Effect do host de plugins, carregamento sob demanda | U | N |
| `packages/desktop/src/main/plugin/lifecycle-machine.ts` | 564 | `}` | Máquina pura do ciclo de vida activate/deactivate/reload | U | N |
| `packages/desktop/src/main/plugin/lifecycle.ts` | 314 | `}` | Driver do ciclo de vida: instâncias, escopos, timeouts de cleanup | U | N |
| `packages/desktop/src/main/plugin/machine.ts` | 374 | `}` | Driver da máquina de carregamento do host com timeout 30s | U | N |
| `packages/desktop/src/main/plugin/manager.ts` | 20 | `}` | Estado enabled/disabled de plugins no banco SQLite | U | N |
| `packages/desktop/src/main/plugin/module.ts` | 56 | `}` | Avaliação sandboxed do bundle ./gui-experimental em main | X,S | S |
| `packages/desktop/src/main/plugin/storage.ts` | 167 | `}` | Storage KV por plugin com migração de chaves legadas | U | N |
| `packages/desktop/src/main/service/background-service-machine.ts` | 351 | `})` | Máquina do serviço background: connect/reconnect/probe/verify | U | N |
| `packages/desktop/src/main/service/background-service.ts` | 165 | `}` | Garante e adota o serviço CLI background com credencial | U | N |
| `packages/desktop/src/main/service/cli-stages.ts` | 30 | `})` | Limpa cópias staged de CLIs antigos por versão/arquitetura | U | N |
| `packages/desktop/src/main/service/cli-version.ts` | 43 | `}` | Parse de versão do CLI e regras de retry/stage | U | N |
| `packages/desktop/src/main/service/desktop-cli-state.ts` | 47 | `})` | Resolve uma vez o lookup do CLI compartilhado entre callers | U | N |
| `packages/desktop/src/main/service/desktop-cli.ts` | 235 | `}` | Resolve e instala o CLI bundled do desktop. | U | N |
| `packages/desktop/src/main/service/shell-env.ts` | 129 | `})` | Carrega env do shell do usuário com timeout e fallback | T | S |
| `packages/desktop/src/main/service/sidecar-credentials.ts` | 42 | `}` | Guarda e injeta credencial Basic do sidecar. | U,S | S |
| `packages/desktop/src/main/service/sidecar-probe.ts` | 36 | `}` | Sonda antecipada do serviço sidecar na inicialização. | U | N |
| `packages/desktop/src/main/storage/database.ts` | 34 | `}` | Abre SQLite com WAL e detecta banco do CLI. | U | N |
| `packages/desktop/src/main/storage/draft-gc-machine.ts` | 125 | `}` | Máquina de estados do GC de blobs órfãos de drafts. | U | N |
| `packages/desktop/src/main/storage/drafts.ts` | 195 | `}` | Store de drafts e blobs com GC referencial. | P,U | S |
| `packages/desktop/src/main/storage/index.ts` | 84 | `}` | Camada do serviço de storage do desktop. | U | N |
| `packages/desktop/src/main/storage/install-state.ts` | 13 | `}` | Detecta se já existe estado de app em userData. | U | N |
| `packages/desktop/src/main/storage/keys.ts` | 17 | `export const BUNDLED_CLI_VERSION_KEY = "` | Chaves de estado persistido do desktop. | U | N |
| `packages/desktop/src/main/storage/legacy.ts` | 97 | `}` | Importa electron-store .dat legados para SQLite. | U | N |
| `packages/desktop/src/main/storage/migration.ts` | 44 | `}` | Aplica migrações SQLite e detecta banco do CLI. | U | N |
| `packages/desktop/src/main/storage/migration/20260906234153_drafts/migration.sql` | 9 | `);` | Cria tabelas blob e document de drafts. | U | N |
| `packages/desktop/src/main/storage/migration/20260906234220_state/migration.sql` | 7 | `);` | Cria tabela state nome/chave/valor. | U | N |
| `packages/desktop/src/main/storage/migration/20260907031611_blob-touched/migration.sql` | 1 | `ALTER TABLE 'blob' ADD 'touched_at' inte` | Adiciona touched\_at à tabela blob. | U | N |
| `packages/desktop/src/main/storage/migration/20260930041551_extension/migration.sql` | 13 | `);` | Cria tabelas extension e extension\_file. | U | N |
| `packages/desktop/src/main/storage/migration/20261013231314_drop-extension-files/migration.sql` | 1 | `DROP TABLE 'extension_file';` | Remove tabela extension\_file. | U | N |
| `packages/desktop/src/main/storage/migration/20261014210000_rename-extension-to-plugin/migration.sql` | 3 | `CREATE VIEW 'extension' AS SELECT 'id', 'en` | Renomeia extension para plugin com view compatível. | U | N |
| `packages/desktop/src/main/storage/schema.ts` | 40 | `})` | Esquema SQLite de documentos, blobs, estado e plugins | U | N |
| `packages/desktop/src/main/storage/snapshot.ts` | 43 | `}` | Handler IPC de snapshot de storage para preload. | U | N |
| `packages/desktop/src/main/storage/state.ts` | 103 | `}` | Store de estado nome/chave com write-behind. | U | N |
| `packages/desktop/src/main/storage/store.ts` | 70 | `}` | Store JSON síncrono para settings do processo main. | U | N |
| `packages/desktop/src/main/storage/window-snapshot.ts` | 47 | `}` | Lê snapshot de storage direto do SQLite antes do layer. | U | N |
| `packages/desktop/src/main/storage/write-behind-machine.ts` | 214 | `}` | Máquina de estados de escrita adiada com retry. | U | N |
| `packages/desktop/src/main/storage/write-behind.ts` | 67 | `}` | Driver do write-behind com timers e flush. | U | N |
| `packages/desktop/src/main/windows/appearance.ts` | 172 | `}` | Aparência de janelas: tema, zoom, titlebar. | U | N |
| `packages/desktop/src/main/windows/attention.ts` | 79 | `}` | Flash da taskbar Windows via FFI para atenção. | U | N |
| `packages/desktop/src/main/windows/bootstrap.ts` | 22 | `}` | Passa bootstrap do onboarding aos argumentos da janela. | U | N |
| `packages/desktop/src/main/windows/defaults.ts` | 82 | `}` | Defaults de frame, cor de fundo e zoom de janelas. | U | N |
| `packages/desktop/src/main/windows/early-machine.ts` | 130 | `export const isEarlyWindowClosed = <T>(s` | Máquina de estados da primeira janela do Electron | U | N |
| `packages/desktop/src/main/windows/early.ts` | 153 | `}` | Cria e mostra a primeira janela antes das layers. | U | N |
| `packages/desktop/src/main/windows/focus.ts` | 22 | `}` | Helpers de mostrar/focar janelas. | U | N |
| `packages/desktop/src/main/windows/headers.ts` | 33 | `}` | Headers CORS permissivos para respostas do renderer. | U | N |
| `packages/desktop/src/main/windows/index.ts` | 246 | `})` | Cria e restaura janelas principais; registro e limpeza de estado | U | N |
| `packages/desktop/src/main/windows/protocol-machine.ts` | 167 | `export const isProtocolBurstSettled = (s` | Máquina que espera a rajada inicial de assets antes do bundle | U | N |
| `packages/desktop/src/main/windows/protocol.ts` | 147 | `}` | Protocolo oc:// com anti-path-traversal e CORS. | U | N |
| `packages/desktop/src/main/windows/recovery-machine.ts` | 569 | `}` | Máquina de recuperação do renderer com sampler de stack. | U | N |
| `packages/desktop/src/main/windows/recovery.ts` | 191 | `}` | Driver do diálogo de recuperação e export de logs. | U | N |
| `packages/desktop/src/main/windows/registry.ts` | 59 | `}` | Registro de janelas abertas e lista persistida. | U | N |
| `packages/desktop/src/main/windows/reveal-machine.ts` | 99 | `}` | Máquina de revelação de janela após tema carregado. | U | N |
| `packages/desktop/src/main/windows/scheme.ts` | 53 | `}` | Protocolo oc:// privilegiado e carregamento de janelas. | U | N |
| `packages/desktop/src/main/windows/security.ts` | 127 | `}` | Permissões, navegação e headers do renderer. | U | N |
| `packages/desktop/src/main/windows/state.ts` | 43 | `}` | URLs seguras para logs sem vazar path/query. | U | N |
| `packages/desktop/src/main/windows/taskbar-badge-icon.ts` | 86 | `return { width: dimension, height: dim` | renderiza bitmap BGRA do badge de contagem da taskbar | U | N |
| `packages/desktop/src/main/windows/taskbar-badge.ts` | 50 | `return icon` | aplica overlay icon de badge com cache por glifo/tamanho | U | N |
| `packages/desktop/src/main/windows/taskbar-progress.ts` | 18 | `win.setProgressBar(progress[mode], { mode })` | espelha modo de progresso na taskbar do Windows | U | N |
| `packages/desktop/src/main/windows/window-state.ts` | 200 | `return a.x === b.x && a.y === b.y && a.wi` | persiste e restaura bounds/maximized de janelas | U | N |
| `packages/desktop/src/preload/index.ts` | 32 | `})` | ponte IPC: expõe bootstrap, snapshot de storage e getPathForFile | U | N |
| `packages/desktop/src/preload/types.ts` | 10 | `}` | tipo do objeto exposto pelo preload ao renderer | U | N |
| `packages/desktop/src/renderer/api-types.ts` | 91 | `}` | tipo ElectronAPI: superfície IPC renderer→main | U | N |
| `packages/desktop/src/renderer/api.ts` | 98 | `}` | implementa ElectronAPI chamando invoke/listen IPC | U | N |
| `packages/desktop/src/renderer/desktop-app.tsx` | 311 | `}` | shell Solid: startup machine, sidecar, badges, menu | U | N |
| `packages/desktop/src/renderer/diagnostics.ts` | 42 | `return new Error(label).stack ?? label` | dedup de console.warn/error com stack em dev | U | N |
| `packages/desktop/src/renderer/index.tsx` | 23 | `void initializeSentry(version)` | entrypoint do renderer: menu, deep links, render | U | N |
| `packages/desktop/src/renderer/ipc-client-machine.ts` | 204 | `return new Error(reason === "timeout" ? "De` | máquina de estados do cliente IPC (fila, timeout, abort) | U | N |
| `packages/desktop/src/renderer/ipc-client.ts` | 230 | `/* oxlint-enable anti-slop-effect/no-manu` | cliente RPC manual sobre MessagePort, sem runtime Effect | U | N |
| `packages/desktop/src/renderer/migration-status-machine.ts` | 123 | `return { state, effects: [] }` | polling com backoff da migração v1 para toast | U | N |
| `packages/desktop/src/renderer/migration-status.tsx` | 163 | `return null` | driver do toast de progresso da migração | U | N |
| `packages/desktop/src/renderer/onboarding/index.tsx` | 147 | `return null` | driver do onboarding de primeiro uso (finish, seed, draft) | U | N |
| `packages/desktop/src/renderer/onboarding/machine.ts` | 123 | `return { state, effects: [] }` | máquina de estados do onboarding de primeiro uso | U | N |
| `packages/desktop/src/renderer/platform/files.ts` | 108 | `}` | plataforma desktop: pickers, clipboard, abrir arquivos | U | N |
| `packages/desktop/src/renderer/platform/index.ts` | 73 | `}` | monta objeto Platform desktop para o app | U | N |
| `packages/desktop/src/renderer/platform/menu-machine.ts` | 57 | `return { state: { status: "unbound" }, comman` | roteador de comandos do menu nativo (fila/bound/unbound) | U | N |
| `packages/desktop/src/renderer/platform/menu.ts` | 65 | `}` | Roteia comandos do menu nativo ao handler vinculado | U | N |
| `packages/desktop/src/renderer/platform/notifications.ts` | 105 | `return '${text.slice(0, DETAIL_LIMIT - 1)}…'` | notificações nativas/toast Windows com limite de 160 chars | U | N |
| `packages/desktop/src/renderer/platform/storage-machine.ts` | 157 | `return { state, effects: [] }` | máquina de storage por namespace com snapshot do preload | U | N |
| `packages/desktop/src/renderer/platform/storage.ts` | 101 | `}` | storage/draftStore desktop com flush em pagehide/hidden | U | N |
| `packages/desktop/src/renderer/plugins-machine.ts` | 129 | `return { state, effects: [] }` | máquina da ponte de plugins GUI (attach/seed/notify) | U,X | N |
| `packages/desktop/src/renderer/plugins.ts` | 123 | `return Predicate.hasProperty(error, "code") &&` | bridge renderer de plugins GUI via IPC | U,X | N |
| `packages/desktop/src/renderer/startup/deep-links.ts` | 43 | `listeners.forEach((listener) => listener(urls` | entrega deep links pendentes aos listeners | U | N |
| `packages/desktop/src/renderer/startup/initialization.ts` | 39 | `return current?.url === next.url` | resolver do sidecar e marcação de erro de startup | U | N |
| `packages/desktop/src/renderer/startup/locale-value.ts` | 3 | `}` | extrai "locale" de JSON cru por regex | U | N |
| `packages/desktop/src/renderer/startup/locale.ts` | 36 | `return normalizeLocale(locale)` | pré-carrega locale do store com cache em localStorage | U | N |
| `packages/desktop/src/renderer/startup/machine.ts` | 450 | `return (state.status === "booting" \|\| st` | máquina de startup: splash, sidecar, timeouts, reveal | U | N |
| `packages/desktop/src/renderer/startup/root.ts` | 12 | `return root!` | obtém elemento #root do documento | U | N |
| `packages/desktop/src/renderer/startup/sentry.ts` | 31 | `}` | inicializa Sentry com DSN/ambiente opcionais | U | N |
| `packages/desktop/src/renderer/startup/splash.tsx` | 94 | `}` | splash de loading/primeiro uso com animação do wordmark | U | N |
| `packages/desktop/src/renderer/window/fullscreen-machine.ts` | 34 | `}` | máquina de estado fullscreen da janela | U | N |
| `packages/desktop/src/renderer/window/fullscreen.ts` | 29 | `export { windowFullscreen }` | sinal Solid do estado fullscreen via IPC | U | N |
| `packages/desktop/src/renderer/window/route-storage.ts` | 34 | `return 'opencode.desktop.window.${windowI` | persiste/restaura última URL ativa por janela | U | N |
| `packages/desktop/src/renderer/window/router.tsx` | 13 | `}` | MemoryRouter que restaura rota salva por janela | U | N |
| `packages/desktop/src/renderer/window/zoom-machine.ts` | 325 | `return { state, effects: NO_EFFECTS }` | máquina de zoom (nível, fator, pinch wheel) com IPC | U | N |
| `packages/desktop/src/renderer/window/zoom.ts` | 189 | `export { webviewZoom, zoomLevel, resetZoom` | Zoom da janela via máquina de estados e IPC | U | N |
| `packages/desktop/src/shared/ipc-contract.ts` | 62 | `}` | Tipos IPC desktop e progresso da taskbar | U | N |
| `packages/desktop/src/shared/ipc-rpc.ts` | 26 | `export type DesktopRpcClient = RpcClient.F` | Agrega grupos RPC do desktop | U | N |
| `packages/desktop/src/shared/ipc-rpc/app.ts` | 89 | `)` | RPCs de app: init, deep links, onboarding | U | N |
| `packages/desktop/src/shared/ipc-rpc/events.ts` | 110 | `export const EventRpcs = RpcGroup.make(Des` | Eventos stream desktop→renderer | U | N |
| `packages/desktop/src/shared/ipc-rpc/files.ts` | 100 | `)` | RPCs de arquivos: pickers, clipboard, drag | U | N |
| `packages/desktop/src/shared/ipc-rpc/menu.ts` | 30 | `export const MenuRpcs = RpcGroup.make(Men` | Ação única do menu nativo | U | N |
| `packages/desktop/src/shared/ipc-rpc/plugins.ts` | 119 | `)` | RPCs/schemas de plugins GUI com limites | X,T | S |
| `packages/desktop/src/shared/ipc-rpc/storage.ts` | 52 | `)` | RPCs de storage namespaces e drafts | U | N |
| `packages/desktop/src/shared/ipc-rpc/window.ts` | 89 | `)` | RPCs de janela: zoom, foco, toasts | U | N |
| `packages/desktop/src/shared/ipc-transport.ts` | 42 | `}` | Constantes de canal IPC e normalização de payload | U | N |
| `packages/desktop/src/shared/window-bootstrap.ts` | 22 | `}` | Bootstrap da janela via argv | U | N |
