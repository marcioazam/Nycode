# Inventário `dsh`: `apps-web`

Total: **329** arquivos (89106 linhas; `codigo`: 10, `teste`: 319, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `apps/web/index.html` | codigo | `apps/p2/src/hosts/web.ts` | [18L] Documento HTML de entrada da página Web (L1-18) declarando manifest PWA, favicons por color-scheme e módulo /src/main.ts. |
| `apps/web/katex-fonts.ts` | codigo | `apps/p2/` | [33L] Plugin Vite katexWoff2Fonts (L11-33) que usa lightningcss para restringir fontes @font-face do KaTeX exclusivamente a WOFF2. |
| `apps/web/product-isolation.ts` | codigo | `apps/p2/scripts/cloud-bundle.ts` | [105L] Plugins Vite browserDependencyAnalysis (L12-18) e productWebBundleIsolation (L30-105) que interceptam chunks, CSS, assets e workers para barrar pacotes experimentais. |
| `apps/web/scripts/render-app-icons.ts` | codigo | `apps/p2-mac/scripts/make-icon.swift` | [208L] Rasteriza icon.svg via sharp em renderAppIcons (L190-198) gerando variantes rounded, maskable e tile PNG no diretório public/. |
| `apps/web/src/main.ts` | codigo | `apps/p2/src/hosts/web/main.tsx` | [40L] Entrypoint browser (L17-40) que instancia AppWebEntry, integra dshDesktopBoot/\_\_DSH\_BOOT\_READY\_\_/applyIndexInjections no desktop e dispara entry.run. |
| `apps/web/src/node-module-stub.ts` | codigo | `apps/p2/src/hosts/web/packages.ts` | [12L] Stub browser para node:module expondo createRequire (L7-9) que falha explicitamente se alcançado no cliente. |
| `apps/web/src/preview.ts` | codigo | `apps/p2/` | [14L] Bootstrap de preview em WebWorker (L7-14) que escolhe a origem via chooseWorkerHostSource e conecta o worker via connectWorkerHost. |
| `apps/web/src/vite-env.d.ts` | codigo | `apps/p2/` | [1L] Declaração tripla-barra de tipos do cliente Vite (L1). |
| `apps/web/stress-tests/reasoning-chunks.stress.ts` | codigo | `apps/p2/src/web/activity/ThoughtSlot.tsx` | [235L] Teste de estresse Playwright com ReasoningStressAdapter (L36-113) emitindo 100k chunks de reasoning para verificar latência da thread principal &lt;250ms. |
| `apps/web/tests/access-confirmation.e2e.ts` | teste | `apps/p2/` | [329L] E2E Playwright dos seletores de permissão e confirmação Auto. |
| `apps/web/tests/account-login.e2e.ts` | teste | `apps/p2/plugins/login/web.tsx` | [217L] E2E Playwright do login OAuth DeepSeek e recuperação de avatar. |
| `apps/web/tests/action-cards-setting.e2e.ts` | teste | `apps/p2/` | [122L] E2E Playwright da flag action-cards em configurações e catálogo skills. |
| `apps/web/tests/additional-locales.e2e.ts` | teste | `apps/p2/` | [95L] E2E Playwright de detecção de idioma, troca e persistência web. |
| `apps/web/tests/agent-preset-authoring.e2e.ts` | teste | `apps/p2/` | [119L] E2E Playwright da lista, guia e visualizador read-only de presets. |
| `apps/web/tests/agent-preset-selection.e2e.ts` | teste | `apps/p2/` | [532L] E2E Playwright da seleção pré-sessão de presets e catálogo slash. |
| `apps/web/tests/agent-team-panel.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [1078L] E2E Playwright do toggle e painel read-only de Agent Teamwork. |
| `apps/web/tests/anchored-panels.e2e.ts` | teste | `apps/p2/` | [77L] E2E Chromium/WebKit de ancoragem CSS para painéis flutuantes web. |
| `apps/web/tests/app-icons.spec.ts` | teste | `apps/p2/` | [83L] Testa dimensões PNG e transformações SVG de render-app-icons.ts. |
| `apps/web/tests/approval-composer.e2e.ts` | teste | `apps/p2/` | [193L] E2E Playwright do painel de aprovação web e clientes passivos. |
| `apps/web/tests/assembled-boot.ts` | teste | `apps/p2/` | [369L] Harness jsdom que inicializa AppWebEntry contra transporte RemoteMock. |
| `apps/web/tests/assembled-remote.spec.ts` | teste | `apps/p2/` | [44L] Testa fluxo de criação, fila e follow em createAssembledRemote. |
| `apps/web/tests/assembled-remote.ts` | teste | `apps/p2/` | [459L] Helper createAssembledRemote (L121-L399) simula RemoteMock RPCs e uploads sem Host. |
| `apps/web/tests/auto-review-approval.e2e.ts` | teste | `apps/p2/` | [89L] Teste E2E de rejeição pelo usuário e falha de auto-review. |
| `apps/web/tests/auto-review-denial.e2e.ts` | teste | `apps/p2/` | [146L] Teste E2E de negação estruturada por auto-review na Trajectory. |
| `apps/web/tests/auto-review-fixture.ts` | teste | `apps/p2/` | [20L] Fixture AUTO\_REVIEW\_FIXTURE (L9-L12) e captura captureAutoReviewState (L15-L20) para testes. |
| `apps/web/tests/autolink-cjk-punctuation.e2e.ts` | teste | `apps/p2/src/web/Markdown.tsx` | [50L] Teste E2E de autolink antes de pontuação CJK no Markdown. |
| `apps/web/tests/background-job-list.e2e.ts` | teste | `apps/p2/plugins/chat/shell.ts` | [306L] Teste E2E da lista e parada de jobs em background. |
| `apps/web/tests/bash-abort-row.e2e.ts` | teste | `apps/p2/plugins/coding-tools/activity.tsx` | [81L] Teste E2E de expansão de linha bash abortada com erro. |
| `apps/web/tests/blank-preset-reuse.e2e.ts` | teste | `apps/p2/plugins/sessions/server.ts` | [134L] Teste E2E de reuso de sessão em branco por preset. |
| `apps/web/tests/blank-writer-reuse.e2e.ts` | teste | `apps/p2/plugins/sessions/server.ts` | [98L] Teste E2E de contenção de lock ao reutilizar sessão vazia. |
| `apps/web/tests/bonus-notice.e2e.ts` | teste | `apps/p2/` | [911L] Teste E2E de cartões de aviso de bônus e saldo. |
| `apps/web/tests/built-boot.expected.e2e.ts` | teste | `apps/p2/src/hosts/web/main.tsx` | [189L] Teste jsdom de boot completo dos bundles web e estilos. |
| `apps/web/tests/bundle-platform.e2e.ts` | teste | `apps/p2/` | [63L] Teste E2E de bloqueio de bundle incompatível com o SO. |
| `apps/web/tests/caption-overlays.e2e.ts` | teste | `apps/p2/src/web/AppLayout.tsx` | [107L] Teste E2E de margem de diálogos sob titlebar Windows/macOS. |
| `apps/web/tests/changed-files-turn.e2e.ts` | teste | `apps/p2/plugins/views/panes.tsx` | [812L] Teste E2E do card de arquivos alterados e review diff. |
| `apps/web/tests/chat-continuous-conversation.e2e.ts` | teste | `apps/p2/plugins/chat/web.tsx` | [359L] Teste E2E de conversa contínua com doze turnos no composer. |
| `apps/web/tests/chat-flow-layout.e2e.ts` | teste | `apps/p2/src/web/Chat.tsx` | [81L] Teste E2E de espaçamento no histórico frio do fluxo Chat. |
| `apps/web/tests/chat-fold-opened-group.e2e.ts` | teste | `apps/p2/src/web/use-chat-scroll.ts` | [350L] Teste E2E de continuidade de scroll ao recolher grupo aberto. |
| `apps/web/tests/chat-long-interactions.e2e.ts` | teste | `apps/p2/src/web/Chat.tsx` | [352L] Teste E2E de identidade semântica, paginação e branch em chat. |
| `apps/web/tests/chat-scroll-contract.e2e.ts` | teste | `apps/p2/src/web/use-chat-scroll.ts` | [2002L] Teste E2E de geometria, ancoragem, fling e paginação no scroll. |
| `apps/web/tests/chat-scroll-fixture.ts` | teste | `apps/p2/` | [248L] Gerador createChatScrollFixture (L192-L248) cria sessões sintéticas JSONL multipágina. |
| `apps/web/tests/clickable-links-gallery.e2e.ts` | teste | `apps/p2/src/web/Markdown.tsx` | [566L] Teste E2E da galeria de links clicáveis, markdown e tools. |
| `apps/web/tests/client-config-sync.e2e.ts` | teste | `apps/p2/src/hosts/plugins.ts` | [106L] Teste E2E de sincronização live de config volátil sem segredos. |
| `apps/web/tests/client-plugin-live.e2e.ts` | teste | `apps/p2/src/hosts/web/main.tsx` | [453L] Teste E2E de ciclo de vida live e retry de plugins. |
| `apps/web/tests/client-ui-stats-panel.e2e.ts` | teste | `apps/p2/src/web/CostPanel.tsx` | [160L] Teste E2E da aba experimental Statistics com contexto e cache. |
| `apps/web/tests/clock.e2e.ts` | teste | `apps/p2/` | [51L] Teste E2E de avanço de relógio fixado entre navegações. |
| `apps/web/tests/code-card-layout.e2e.ts` | teste | `apps/p2/src/web/Code.tsx` | [161L] Teste E2E de layout de números de linha e diff. |
| `apps/web/tests/code-language.snapshot.ts` | teste | `apps/p2/src/web/Code.tsx` | [95L] Teste snapshot de highlight de pyi, ps1 e preview CSV. |
| `apps/web/tests/cold-blank-session.e2e.ts` | teste | `apps/p2/plugins/chat/outbox.ts` | [76L] Teste E2E de recuperação de fila pendente após persistência fria. |
| `apps/web/tests/collapse-timing.e2e.ts` | teste | `apps/p2/src/web/activity/model.ts` | [190L] Teste E2E de modos de colapso de detalhes de trabalho. |
| `apps/web/tests/command-image-envelope.expected.e2e.ts` | teste | `apps/p2/src/web/composer-state.tsx` | [99L] Teste jsdom de validação de anexos de imagem em comandos. |
| `apps/web/tests/complex-history.perf.ts` | teste | `apps/p2/` | [1455L] Benchmark Playwright de carga para sidebar, histórico e streaming. |
| `apps/web/tests/composer-draft-scroll.e2e.ts` | teste | `apps/p2/` | [406L] Teste E2E de rolagem e limite de linhas do composer. |
| `apps/web/tests/composer-focus.e2e.ts` | teste | `apps/p2/` | [289L] Teste E2E de foco, seleção e viewport no composer. |
| `apps/web/tests/composer-history.e2e.ts` | teste | `apps/p2/` | [116L] Teste E2E de histórico de prompts com setas no composer. |
| `apps/web/tests/composer-paste-routing.e2e.ts` | teste | `apps/p2/` | [168L] Teste E2E de roteamento de imagem colada entre composers. |
| `apps/web/tests/composer-placeholder.e2e.ts` | teste | `apps/p2/` | [72L] Teste E2E de visibilidade do placeholder com espaços no composer. |
| `apps/web/tests/composer-shortcuts.e2e.ts` | teste | `apps/p2/` | [48L] Teste E2E de atalhos com modificadores e Shift+Enter no composer. |
| `apps/web/tests/composer-tab-geometry.e2e.ts` | teste | `apps/p2/` | [487L] Teste E2E de geometria do composer entre abas e overlays. |
| `apps/web/tests/connection-recovery.e2e.ts` | teste | `apps/p2/` | [89L] Teste E2E de reconexão WebSocket mantendo DOM e rascunho. |
| `apps/web/tests/context-menus.e2e.ts` | teste | `apps/p2/` | [464L] Teste E2E de menus de contexto, downloads e atalhos. |
| `apps/web/tests/context-meter.e2e.ts` | teste | `apps/p2/` | [114L] Teste E2E de popovers do medidor de contexto e uso. |
| `apps/web/tests/conversation-view-tabs.e2e.ts` | teste | `apps/p2/` | [110L] Teste E2E de hit-testing nas abas Chat e Trajectory. |
| `apps/web/tests/cordis-inspect-subagent.e2e.ts` | teste | `apps/p2/` | [60L] Teste E2E de inspeção Cordis em subagentes e RBAC. |
| `apps/web/tests/cordis-tool-round.e2e.ts` | teste | `apps/p2/` | [67L] Teste E2E de renderização legada para cards cordis\_define/cordis\_stop. |
| `apps/web/tests/cot-translation-paid.e2e.ts` | teste | `apps/p2/` | [294L] Teste E2E de tradução paga do CoT via Flash. |
| `apps/web/tests/cot-translation.e2e.ts` | teste | `apps/p2/` | [391L] Teste E2E de tradução durável de CoT via Bing/Google. |
| `apps/web/tests/creation-recommendations.e2e.ts` | teste | `apps/p2/` | [139L] Teste E2E de cards create\_personalized\_page e persistência de dispensa. |
| `apps/web/tests/creator-persona.e2e.ts` | teste | `apps/p2/` | [62L] Teste E2E do preset Creator customizando prompt e skills. |
| `apps/web/tests/cua-optin.e2e.ts` | teste | `apps/p2/` | [291L] Teste E2E de ativação do bundle CUA e modos PTC. |
| `apps/web/tests/cua-permissions.e2e.ts` | teste | `apps/p2/` | [373L] Teste E2E de permissões macOS e consentimento de apps CUA. |
| `apps/web/tests/cua-run-code.e2e.ts` | teste | `apps/p2/` | [118L] Teste E2E de cards aninhados e imagens do cua\_run\_code. |
| `apps/web/tests/declared-reasoning.e2e.ts` | teste | `apps/p2/` | [264L] Teste E2E de níveis reasoningEfforts declarados no seletor. |
| `apps/web/tests/deepseek-chat-import.e2e.ts` | teste | `apps/p2/` | [174L] Teste E2E de importação ZIP DeepSeek e continuação de sessão. |
| `apps/web/tests/deepseek-messages-chat.e2e.ts` | teste | `apps/p2/` | [76L] Teste E2E de replay histórico do provedor deepseek-messages. |
| `apps/web/tests/deepseek-messages-settings.e2e.ts` | teste | `apps/p2/` | [339L] Teste E2E de chaves API, fallback ambiental e configurações. |
| `apps/web/tests/default-model.e2e.ts` | teste | `apps/p2/` | [668L] Teste E2E do seletor de modelo padrão e busca. |
| `apps/web/tests/default-product-isolation.e2e.ts` | teste | `apps/p2/` | [129L] Teste E2E garantindo ausência de pacotes experimentais no perfil padrão. |
| `apps/web/tests/default-workspace.e2e.ts` | teste | `apps/p2/` | [214L] Teste E2E de criação inicial e recuperação do workspace padrão. |
| `apps/web/tests/desktop-boot.spec.ts` | teste | `apps/p2/` | [64L] Teste jsdom de inicialização desktop e tratamento de falhas. |
| `apps/web/tests/desktop-channel.e2e.ts` | teste | `apps/p2/` | [78L] Teste E2E de seleção e persistência de canal de atualização. |
| `apps/web/tests/desktop-locale.e2e.ts` | teste | `apps/p2/` | [134L] Teste E2E de detecção nativa e persistência de idioma. |
| `apps/web/tests/desktop-onboarding.e2e.ts` | teste | `apps/p2/` | [516L] Teste E2E do fluxo desktop de onboarding, saldo e bônus. |
| `apps/web/tests/desktop-updates.e2e.ts` | teste | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [144L] Teste E2E do carrier `window.dshDesktop.updates` (L35-40) e estados de update na sidebar. |
| `apps/web/tests/details-session-lifecycle.e2e.ts` | teste | `apps/p2/src/web/session-panels.ts` | [458L] Teste E2E de geometria `AppFrame`(`sidebarSnapshot` L93-121), painéis por sessão e modo fullscreen. |
| `apps/web/tests/developer-tools-settings.e2e.ts` | teste | `apps/p2/plugins/settings/web.tsx` | [109L] Teste E2E do switch `ui-settings`(L24-32) e filtragem dos presets`ptc`/`minimal`. |
| `apps/web/tests/device-pairing.e2e.ts` | teste | `apps/p2/plugins/devices/server.ts` | [590L] Teste E2E de pareamento anônimo (`dsh-device-pairing` L140), QR one-time e validação de IP real. |
| `apps/web/tests/devtools-frontend.e2e.ts` | teste | `apps/p2/` | [110L] Teste E2E do frontend Chromium DevTools servido em `/inspector/devtools/` conectado via CDP ao Host. |
| `apps/web/tests/diff-context.e2e.ts` | teste | `apps/p2/src/web/Code.tsx` | [67L] Teste E2E de consistência entre contadores e conteúdo expandido de `[data-variant="edit"]` (L43-66). |
| `apps/web/tests/dingtalk-connection.e2e.ts` | teste | `apps/p2/` | [153L] Teste E2E do conector DingTalk com CLI `dws` mockado, popups OAuth e logout. |
| `apps/web/tests/document-preview.e2e.ts` | teste | `apps/p2/src/web/Viewer.tsx` | [1892L] Teste E2E de previews (Markdown, Shiki, HTML DOMPurify/sandbox, PDF worker, FortuneSheet, OfficeKit e abertura nativa). |
| `apps/web/tests/draft-attachment-session-switch.e2e.ts` | teste | `apps/p2/src/web/composer-state.tsx` | [99L] Teste E2E preservando imagem colada e rascunho no composer após troca de sessão (L76-98). |
| `apps/web/tests/draft-initialization.e2e.ts` | teste | `apps/p2/plugins/chat/draft-editor.tsx` | [756L] Teste E2E de rascunhos no `localStorage`, cápsulas`@`, undo/redo e corrida de`session/create` (L277-755). |
| `apps/web/tests/entry-customization.e2e.ts` | teste | `apps/p2/src/web/AppLayout.tsx` | [58L] Teste E2E da barra lateral global, menu `More` e itens de plugins após reload (L28-57). |
| `apps/web/tests/excel-opc.e2e.ts` | teste | `apps/p2/` | [94L] Teste E2E de planilhas `.xlsx` multi-escritor com fórmulas cacheadas, tabelas e avisos OPC (L39-93). |
| `apps/web/tests/feedback-command.e2e.ts` | teste | `apps/p2/` | [104L] Teste E2E do comando `/feedback`registrando eventos`feedback/record`e`command/done` (L73-97). |
| `apps/web/tests/feedback-release.e2e.ts` | teste | `apps/p2/` | [320L] Teste E2E de liberação OTLP `FEEDBACK_ONLY`por`/feedback` e avaliações de mensagem sem vazar caudas (L51-315). |
| `apps/web/tests/feishu-connection.e2e.ts` | teste | `apps/p2/` | [144L] Teste E2E do conector Feishu com `lark-cli` mockado, redação de segredos e fluxo de login. |
| `apps/web/tests/file-browser-composition.e2e.ts` | teste | `apps/p2/plugins/workspace/Workspace.tsx` | [63L] Teste E2E de composição independente entre `files`e`documentpreview` via overlays Cordis (L37-63). |
| `apps/web/tests/file-browser.e2e.ts` | teste | `apps/p2/plugins/workspace/Workspace.tsx` | [694L] Teste E2E de árvore de arquivos, painéis flutuantes `[data-dockkit-float]`, modos`push`/`overlay`/`fill`e busca`Ctrl+Alt+P`. |
| `apps/web/tests/file-upload-round.e2e.ts` | teste | `apps/p2/plugins/files/server.ts` | [437L] Teste E2E de upload no composer, trava de envio, leitura via tool `read` e inspetor Trajectory. |
| `apps/web/tests/fixtures/plugins/demo-composer-review-session/client.js` | teste | `apps/p2/src/runtime/web-core.ts` | [92L] Plugin fixture cliente registrando checklist de revisão no slot `conversation.input.placeholder` (L68-77). |
| `apps/web/tests/fixtures/plugins/demo-composer-review-session/index.js` | teste | `apps/p2/` | [10L] Schema `schemastery`declarando`sessionId`volátil para`@fixture/composer-review-session` (L5-10). |
| `apps/web/tests/fixtures/plugins/demo-composer-shortcuts/client.js` | teste | `apps/p2/src/runtime/web-core.ts` | [75L] Plugin fixture cliente exibindo atalhos `/`e`@` ou plano no composer (L54-73). |
| `apps/web/tests/fixtures/plugins/demo-composer-shortcuts/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/composer-shortcuts`. |
| `apps/web/tests/fixtures/plugins/fixture-bundle/index.js` | teste | `apps/p2/src/hosts/plugins.ts` | [5L] Entrypoint Cordis principal inerte da fixture `@fixture/bundle`. |
| `apps/web/tests/fixtures/plugins/fixture-bundle/review.js` | teste | `apps/p2/src/hosts/plugins.ts` | [2L] Sub-entrypoint Cordis inerte de revisão no `fixture-bundle`. |
| `apps/web/tests/fixtures/plugins/fixture-bundle/search.js` | teste | `apps/p2/src/hosts/plugins.ts` | [2L] Sub-entrypoint Cordis inerte de busca no `fixture-bundle`. |
| `apps/web/tests/fixtures/plugins/fixture-forge-extension/client.js` | teste | `apps/p2/plugins/views/annotate.tsx` | [117L] Plugin fixture cliente injetando lente `forgeChanges` e anotações de linha em diffs (L27-114). |
| `apps/web/tests/fixtures/plugins/fixture-forge-extension/index.js` | teste | `apps/p2/plugins/views/panes.tsx` | [27L] Plugin Host registrando lente `fixture/exports`no`forgePanel`para filtrar linhas`export` (L6-27). |
| `apps/web/tests/fixtures/plugins/fixture-icon-skin/client.js` | teste | `apps/p2/src/web/theme.ts` | [21L] Plugin fixture registrando tema com ícone SVG customizado via `ctx.theme.register` (L11-18). |
| `apps/web/tests/fixtures/plugins/fixture-icon-skin/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/icon-skin`. |
| `apps/web/tests/fixtures/plugins/fixture-input-extension/client.js` | teste | `apps/p2/src/runtime/web-core.ts` | [46L] Plugin fixture registrando slots `conversation.input.activity`e`plugins.bundle.*` (L16-43). |
| `apps/web/tests/fixtures/plugins/fixture-input-extension/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/input-extension`. |
| `apps/web/tests/fixtures/plugins/fixture-layout-bottom/client.js` | teste | `apps/p2/src/web/AppLayout.tsx` | [30L] Plugin fixture cliente montando seção redimensionável no slot `shell.bottom` (L8-27). |
| `apps/web/tests/fixtures/plugins/fixture-layout-bottom/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/layout-bottom`. |
| `apps/web/tests/fixtures/plugins/fixture-live-client/client.js` | teste | `apps/p2/src/runtime/web-core.ts` | [125L] Plugin fixture cliente exercitando CSS dinâmico, slots `plugins.*`,`sidebar.*`,`shell.overlay`e`dispose` (L3-124). |
| `apps/web/tests/fixtures/plugins/fixture-live-client/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/live-client`. |
| `apps/web/tests/fixtures/plugins/fixture-remote-connection-extension/client.js` | teste | `apps/p2/plugins/devices/web.tsx` | [123L] Plugin fixture cliente injetando card de detalhes em `settings.remoteConnection.extensions` (L71-120). |
| `apps/web/tests/fixtures/plugins/fixture-remote-connection-extension/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/remote-connection-extension`. |
| `apps/web/tests/fixtures/plugins/fixture-remote-connection/client.js` | teste | `apps/p2/plugins/devices/web.tsx` | [38L] Plugin fixture cliente substituindo o painel `settings.remoteConnection.content` (L19-34). |
| `apps/web/tests/fixtures/plugins/fixture-remote-connection/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/remote-connection`. |
| `apps/web/tests/fixtures/plugins/fixture-settings-section/client.js` | teste | `apps/p2/plugins/settings/web.tsx` | [16L] Plugin fixture cliente registrando página customizada no slot `settings.section` (L8-13). |
| `apps/web/tests/fixtures/plugins/fixture-settings-section/index.js` | teste | `apps/p2/` | [2L] Stub Host vazio do plugin `@fixture/settings-section`. |
| `apps/web/tests/fixtures/plugins/fixture-synced-config/client.js` | teste | `apps/p2/src/runtime/chord.ts` | [29L] Fixture cliente observando campos `.volatile()`sincronizados e`Object.keys` recebidos do Host (L6-26). |
| `apps/web/tests/fixtures/plugins/fixture-synced-config/index.js` | teste | `apps/p2/src/runtime/chord.ts` | [15L] Schema `schemastery`testando sincronia seletiva de`.volatile()`e ocultação de`.role('secret')` (L5-12). |
| `apps/web/tests/fixtures/registry-ping.mjs` | teste | `apps/p2/` | [30L] Plugin fixture Host interceptando `globalThis.fetch` para pings de registries npm/npmmirror (L6-29). |
| `apps/web/tests/fixtures/restart-startup.js` | teste | `apps/p2/src/hosts/dev.ts` | [30L] Plugin fixture Host segurando startup de `session-controller`via IPC`resume-startup` (L12-30). |
| `apps/web/tests/focus-rings.e2e.ts` | teste | `apps/p2/src/web/input-hints.ts` | [529L] Teste E2E verificando `data-input-modality`, contraste WCAG &gt;=3 e recorte de anéis`:focus-visible` (L95-528). |
| `apps/web/tests/fold-blank-matrix.e2e.ts` | teste | `apps/p2/` | [977L] Matriz E2E Playwright medindo lacunas e scroll após fold. |
| `apps/web/tests/forge-panel.e2e.ts` | teste | `apps/p2/` | [2740L] Testes E2E Playwright de worktrees, PR GitHub e diff/revisão. |
| `apps/web/tests/fork-mid-turn.e2e.ts` | teste | `apps/p2/` | [192L] Teste E2E de fork no meio do turno e retomada. |
| `apps/web/tests/github-ready-review.e2e.ts` | teste | `apps/p2/` | [216L] Teste E2E de webhook GitHub ready\_for\_review criando sessão. |
| `apps/web/tests/goal-bar.e2e.ts` | teste | `apps/p2/` | [154L] Teste E2E da barra /goal: pausar, editar, bloquear e limpar. |
| `apps/web/tests/goal-command-presentation.e2e.ts` | teste | `apps/p2/` | [138L] Teste E2E da apresentação do comando /goal sem turno. |
| `apps/web/tests/goal-multi-turn-actions.e2e.ts` | teste | `apps/p2/` | [210L] Teste E2E replay preservando ações em dois turnos /goal. |
| `apps/web/tests/hmr-live.e2e.ts` | teste | `apps/p2/` | [170L] Teste E2E de HMR ao vivo sem recarregar página. |
| `apps/web/tests/home-path-tilde.expected.e2e.ts` | teste | `apps/p2/` | [45L] Teste jsdom abreviando home POSIX com til no hover. |
| `apps/web/tests/home-whale.e2e.ts` | teste | `apps/p2/` | [201L] Teste E2E do canvas home-whale, reduced-motion e temas. |
| `apps/web/tests/hover-input.e2e.ts` | teste | `apps/p2/` | [259L] Matriz E2E mouse/touch/teclado para ações, foco e hit-test. |
| `apps/web/tests/icon-skin.e2e.ts` | teste | `apps/p2/` | [153L] Teste E2E + sharp validando espessura de traço e sprite. |
| `apps/web/tests/idle-submission-handoff.e2e.ts` | teste | `apps/p2/` | [192L] Teste E2E de eco otimista reordenando frames WebSocket sob throttle. |
| `apps/web/tests/image-display.expected.e2e.ts` | teste | `apps/p2/` | [214L] Teste jsdom de galeria de imagens, lightbox e limites. |
| `apps/web/tests/input-plugin-extensions.e2e.ts` | teste | `apps/p2/` | [174L] Teste E2E de plugins de placeholder, atividade e setup no input. |
| `apps/web/tests/inspector-late-enable.e2e.ts` | teste | `apps/p2/` | [61L] Teste E2E habilitando DevTools em runtime via HMR. |
| `apps/web/tests/inspector-panels.e2e.ts` | teste | `apps/p2/` | [83L] Teste E2E dos painéis Elements, Memory e Performance via CDP. |
| `apps/web/tests/inspector-source-build.e2e.ts` | teste | `apps/p2/` | [74L] Teste E2E garantindo assets DevTools offline sob prefixo. |
| `apps/web/tests/interrupted-turn.e2e.ts` | teste | `apps/p2/` | [77L] Teste E2E de turno interrompido após reinício do host. |
| `apps/web/tests/japanese-plugin-metadata.e2e.ts` | teste | `apps/p2/` | [32L] Teste E2E de metadados de plugin localizados em japonês. |
| `apps/web/tests/jobs-panel-layering.e2e.ts` | teste | `apps/p2/` | [197L] Teste E2E de geometria do painel de jobs junto ao browser. |
| `apps/web/tests/katex-fonts.spec.ts` | teste | `apps/p2/` | [75L] Spec Vite validando empacotamento WOFF2 das fontes KaTeX. |
| `apps/web/tests/layout-bottom.e2e.ts` | teste | `apps/p2/` | [97L] Teste E2E de geometria do slot inferior sem remontar input. |
| `apps/web/tests/lifecycle-chrome.e2e.ts` | teste | `apps/p2/` | [650L] Suíte E2E de comandos, chips, workspace, reload, tema e reconexão. |
| `apps/web/tests/linear-connection.e2e.ts` | teste | `apps/p2/` | [77L] Teste E2E de conexão OAuth e logout do plugin Linear. |
| `apps/web/tests/linear-oauth-fixture.ts` | teste | `apps/p2/` | [118L] Fixture servidor HTTP OAuth e MCP mock para Linear. |
| `apps/web/tests/live-interactions.e2e.ts` | teste | `apps/p2/` | [501L] Suíte E2E de cancelamento, fila, redação AUTH, quota e retries. |
| `apps/web/tests/live-job-stream.e2e.ts` | teste | `apps/p2/` | [157L] Teste E2E de streaming ao vivo e kill de job bash. |
| `apps/web/tests/markdown-cjk-strong-open.e2e.ts` | teste | `apps/p2/` | [57L] Teste E2E de ênfase Markdown \*\* abrindo após CJK com pontuação. |
| `apps/web/tests/markdown-cjk-strong.e2e.ts` | teste | `apps/p2/` | [166L] Teste E2E de ênfase \*\* antes de CJK e escala de fonte. |
| `apps/web/tests/markdown-file-links.e2e.ts` | teste | `apps/p2/src/web/Markdown.tsx` | [393L] Teste E2E de links Markdown para arquivos e preview |
| `apps/web/tests/markdown-image-refresh.e2e.ts` | teste | `apps/p2/` | [101L] Teste E2E de recarga de imagem local reescrita |
| `apps/web/tests/markdown-images.e2e.ts` | teste | `apps/p2/plugins/workspace/server.ts` | [350L] Teste E2E de imagens remotas/locais, lightbox e fallback |
| `apps/web/tests/markdown-inline-code-links.e2e.ts` | teste | `apps/p2/src/web/Markdown.tsx` | [149L] Teste E2E de URLs HTTP clicáveis em inline code |
| `apps/web/tests/markdown-wide-table.e2e.ts` | teste | `apps/p2/src/web/Markdown.tsx` | [583L] Teste E2E de layout, wrap e scroll de tabelas |
| `apps/web/tests/math-rendering.e2e.ts` | teste | `apps/p2/` | [167L] Teste E2E de renderização KaTeX e cópia TeX |
| `apps/web/tests/max-tokens-notice.expected.e2e.ts` | teste | `apps/p2/` | [56L] Teste jsdom de aviso de truncamento por max-tokens |
| `apps/web/tests/mention-path-presence.e2e.ts` | teste | `apps/p2/src/web/file-completion.tsx` | [79L] Teste E2E de menções @ existentes como chips |
| `apps/web/tests/menu-material.e2e.ts` | teste | `apps/p2/` | [204L] Teste E2E de material, blur e posição de menus |
| `apps/web/tests/menu-position.e2e.ts` | teste | `apps/p2/` | [64L] Teste E2E de margens CSS anchor de menus |
| `apps/web/tests/message-actions.e2e.ts` | teste | `apps/p2/plugins/sessions/server.ts` | [523L] Teste E2E de ações de mensagem, stats e fork |
| `apps/web/tests/message-feedback-protocol.snapshot.ts` | teste | `apps/p2/` | [117L] Snapshot de protocolo RPC messageFeedback list/put/delete |
| `apps/web/tests/message-feedback.e2e.ts` | teste | `apps/p2/` | [183L] Teste E2E de feedback por mensagem e sessão |
| `apps/web/tests/minimal-preset.snapshot.ts` | teste | `apps/p2/` | [598L] Snapshot E2E do preset minimal (bash e read\_image) |
| `apps/web/tests/model-badge.e2e.ts` | teste | `apps/p2/plugins/chat/commands.tsx` | [185L] Teste E2E de badges de catálogo de modelos |
| `apps/web/tests/model-input-layout.ts` | teste | `apps/p2/` | [88L] Helper assertModelInputLayout (L11-88) validando campos responsivos de modelo. |
| `apps/web/tests/model-menu-observer.e2e.ts` | teste | `apps/p2/plugins/chat/commands.tsx` | [471L] Teste E2E de grupos sticky sem rect reads |
| `apps/web/tests/model-row-drop.e2e.ts` | teste | `apps/p2/` | [47L] Teste E2E de reordenação drag-and-drop de modelos |
| `apps/web/tests/models-settings-recovery.e2e.ts` | teste | `apps/p2/plugins/models/resources.ts` | [97L] Teste E2E de recuperação de erro em modelos |
| `apps/web/tests/models-settings.e2e.ts` | teste | `apps/p2/plugins/login/web.tsx` | [905L] Teste E2E da página de configurações de modelos |
| `apps/web/tests/navigation-panes.e2e.ts` | teste | `apps/p2/src/web/activity/ActivitySheet.tsx` | [888L] Teste E2E de Trajectory, busca FTS, export e terminal |
| `apps/web/tests/new-session-refused.e2e.ts` | teste | `apps/p2/plugins/sessions/server.ts` | [62L] Teste E2E de aviso ao recusar criação de sessão |
| `apps/web/tests/notice-wake-tail.e2e.ts` | teste | `apps/p2/src/web/use-chat-scroll.ts` | [220L] Teste E2E de scroll após notice de subagente |
| `apps/web/tests/notion-connection.e2e.ts` | teste | `apps/p2/plugins/mcp/web.tsx` | [76L] Teste E2E de conexão OAuth do plugin Notion |
| `apps/web/tests/notion-oauth-fixture.ts` | teste | `apps/p2/` | [104L] Fixture startNotionOAuthFixture (L25-104) simulando servidor MCP OAuth. |
| `apps/web/tests/office-fixture.ts` | teste | `apps/p2/` | [54L] Fixture realOfficeBytes (L17-54) gerando documentos Office para preview. |
| `apps/web/tests/official-subagent-bundle.e2e.ts` | teste | `apps/p2/` | [215L] Teste E2E do bundle oficial subagent-claude-code com PTC |
| `apps/web/tests/onboarding-deepseek-config.e2e.ts` | teste | `apps/p2/` | [321L] Teste E2E de onboarding inicial e configuração DeepSeek |
| `apps/web/tests/onboarding-native.e2e.ts` | teste | `apps/p2/` | [105L] Teste E2E de onboarding nativo no modo desktop/web |
| `apps/web/tests/onboarding-usable-provider.e2e.ts` | teste | `apps/p2/` | [132L] Teste E2E encerrando onboarding após configurar outro provedor |
| `apps/web/tests/open-in-app-menus.e2e.ts` | teste | `apps/p2/` | [324L] Teste E2E de menus Open in App e export |
| `apps/web/tests/open-in-app-ssh.e2e.ts` | teste | `apps/p2/` | [78L] Teste E2E ocultando Open in App sob SSH |
| `apps/web/tests/open-in-app-toolbar.e2e.ts` | teste | `apps/p2/` | [136L] Teste E2E alinhando barra nativa de abrir-no-app em light/dark. |
| `apps/web/tests/pairing-completion.e2e.ts` | teste | `apps/p2/plugins/devices/server.ts` | [106L] Teste E2E de conclusão de pareamento sob corrida com HEAD. |
| `apps/web/tests/pairing-recovery.e2e.ts` | teste | `apps/p2/plugins/devices/server.ts` | [114L] Teste E2E de substituição e recuperação offline no pareamento. |
| `apps/web/tests/permission-policy-context.e2e.ts` | teste | `apps/p2/` | [222L] Teste E2E de /permission preservando cache via runtime-context. |
| `apps/web/tests/pinned-clock.e2e.ts` | teste | `apps/p2/` | [60L] Teste E2E de timers nativos sob relógio fixo pinBrowserClock. |
| `apps/web/tests/plan-control-row.e2e.ts` | teste | `apps/p2/` | [293L] Teste E2E do chip /plan e colapso responsivo de modelo. |
| `apps/web/tests/plan-review.e2e.ts` | teste | `apps/p2/` | [463L] Teste E2E de revisão de plano e cartão pós-aprovação. |
| `apps/web/tests/plugin-config.e2e.ts` | teste | `apps/p2/` | [569L] Teste E2E de formulários de configuração de plugins em cordis.patch.yml. |
| `apps/web/tests/plugin-hmr-lifecycle.e2e.ts` | teste | `apps/p2/` | [253L] Teste E2E de ciclo pnpm install/upgrade/uninstall com HMR Cordis. |
| `apps/web/tests/plugin-install-approve.e2e.ts` | teste | `apps/p2/` | [78L] Teste E2E de aprovação interativa de scripts build do pnpm. |
| `apps/web/tests/plugin-install-cancel.e2e.ts` | teste | `apps/p2/` | [288L] Teste E2E de cancelamento, validação e recuperação de instalação pnpm. |
| `apps/web/tests/plugin-install-github.e2e.ts` | teste | `apps/p2/` | [188L] Teste E2E de fallback para mirror em falha/timeout do GitHub. |
| `apps/web/tests/plugin-install-registry.e2e.ts` | teste | `apps/p2/` | [138L] Teste E2E de corrida de latência e fallback entre registros npm. |
| `apps/web/tests/plugin-install-silent-failure.e2e.ts` | teste | `apps/p2/` | [59L] Teste E2E de falha silenciosa do pnpm exibindo comando e log. |
| `apps/web/tests/plugin-manager.e2e.ts` | teste | `apps/p2/` | [1724L] Teste E2E amplo do gerenciador de plugins, IME, ícones e bundles. |
| `apps/web/tests/plugin-market-toolbar.e2e.ts` | teste | `apps/p2/` | [179L] Teste E2E da barra responsiva e fontes da aba Descobrir. |
| `apps/web/tests/plugin-recommendations.e2e.ts` | teste | `apps/p2/` | [97L] Teste E2E de recomendação de plugin oficial e persistência de dispensa. |
| `apps/web/tests/plugin-sticky-motion.e2e.ts` | teste | `apps/p2/` | [218L] Teste E2E de cabeçalho pegajoso sem alterar intervalo de rolagem. |
| `apps/web/tests/png-size.ts` | teste | `apps/p2/src/runtime/image-size.ts` | [13L] Helper de teste pngSize (L10-L13) lê largura e altura do chunk IHDR em buffers PNG. |
| `apps/web/tests/prefix-proxy.ts` | teste | `apps/p2/src/hosts/principals.ts` | [138L] Proxy reverso de teste startPrefixProxy (L38-L138) que remove prefixo, reescreve cookies e encaminha upgrades WebSocket. |
| `apps/web/tests/present-after-closing-reply.e2e.ts` | teste | `apps/p2/plugins/send-file/activity.tsx` | [57L] Teste E2E de cartão deliverables/presented após resposta final. |
| `apps/web/tests/present-svg.e2e.ts` | teste | `apps/p2/plugins/send-file/activity.tsx` | [227L] Teste E2E de entrega e preview de SVG com diagnósticos WS. |
| `apps/web/tests/present.e2e.ts` | teste | `apps/p2/plugins/send-file/tool.ts` | [361L] Teste E2E da tool present, abertura nativa, ZIP e erro 404. |
| `apps/web/tests/preset-migration.snapshot.ts` | teste | `apps/p2/scripts/migrate-data.ts` | [144L] Teste snapshot de migração fria zstd v2 convertendo code em ptc. |
| `apps/web/tests/preview-boot.e2e.ts` | teste | `apps/p2/` | [932L] Teste E2E de boot VFS em WebWorker com chunks preguiçosos. |
| `apps/web/tests/produced-file-mentions.e2e.ts` | teste | `apps/p2/src/web/Markdown.tsx` | [176L] Teste E2E de linkificação única de menções inline de arquivos. |
| `apps/web/tests/prompt-admission.e2e.ts` | teste | `apps/p2/plugins/chat/outbox.ts` | [75L] Teste E2E bloqueando composer até aceite HTTP de session/prompt. |
| `apps/web/tests/ptc-escalation.e2e.ts` | teste | `apps/p2/plugins/codemode/worker.ts` | [126L] Teste E2E de negação e escalonamento isolado de sandbox em run\_code. |
| `apps/web/tests/ptc-round.e2e.ts` | teste | `apps/p2/plugins/codemode/activity.tsx` | [312L] Teste E2E de sub-chamadas PTC, trajetória, JSON e locale ja. |
| `apps/web/tests/public-mount.e2e.ts` | teste | `apps/p2/src/hosts/web.ts` | [117L] Teste E2E da UI web e WebSocket sob subpath /tools/dsh/. |
| `apps/web/tests/pwa-manifest.e2e.ts` | teste | `apps/p2/src/hosts/web.ts` | [197L] Teste E2E de metadados PWA, ícones maskable e favicons light/dark. |
| `apps/web/tests/pwsh-terminal.e2e.ts` | teste | `apps/p2/` | [107L] Testa card de terminal bash para chamadas pwsh. |
| `apps/web/tests/question-composer-recommended.e2e.ts` | teste | `apps/p2/` | [92L] Testa pré-seleção de opções recomendadas em multi-select. |
| `apps/web/tests/question-composer.e2e.ts` | teste | `apps/p2/` | [1270L] Testa composer de perguntas, layout responsivo e respostas tardias. |
| `apps/web/tests/question-ptc.e2e.ts` | teste | `apps/p2/` | [117L] Testa retenção de respostas ask\_user\_question via PTC run\_code. |
| `apps/web/tests/queue-actions.e2e.ts` | teste | `apps/p2/` | [503L] Testa edição, remoção, erros e FIFO da fila web. |
| `apps/web/tests/queue-image.e2e.ts` | teste | `apps/p2/` | [205L] Testa enfileiramento e entrega durável de imagens sem base64. |
| `apps/web/tests/rail-search-expand.e2e.ts` | teste | `apps/p2/` | [68L] Testa expansão e foco da busca pela barra lateral. |
| `apps/web/tests/reasoning-preview.e2e.ts` | teste | `apps/p2/` | [167L] Testa preview de raciocínio em streaming e whale animada. |
| `apps/web/tests/reasoning-spacing.e2e.ts` | teste | `apps/p2/` | [119L] Testa espaçamento de 4px entre raciocínio e tool rows. |
| `apps/web/tests/reference-composer.e2e.ts` | teste | `apps/p2/` | [553L] Testa menu @ de arquivos/sessões, chips e breadcrumbs. |
| `apps/web/tests/remote-connection-fixture.ts` | teste | `apps/p2/` | [140L] Define launchRemoteConnectionFixture (L40-L140) subindo processo CLI dsh web isolado com TLS opcional e credenciais descartáveis. |
| `apps/web/tests/remote-connection.e2e.ts` | teste | `apps/p2/` | [1488L] Testa login QR descartável, link, cookies e extensões remotas. |
| `apps/web/tests/remote-settings.e2e.ts` | teste | `apps/p2/` | [129L] Testa persistência remota de boas-vindas, modelos e tema. |
| `apps/web/tests/replay-round-trip.e2e.ts` | teste | `apps/p2/` | [377L] Testa round-trip completo web, reconexão WS, bash e goldens. |
| `apps/web/tests/rich-text-quotes.e2e.ts` | teste | `apps/p2/` | [651L] Testa seleção, preview, hovercard e restauração de citações. |
| `apps/web/tests/scaffold-generation.spec.ts` | teste | `apps/p2/` | [135L] Testa versões de fixtures JSONL e normalização de cwd. |
| `apps/web/tests/scaffold-hermetic.e2e.ts` | teste | `apps/p2/` | [75L] Testa isolamento de skills ambientes na composição web. |
| `apps/web/tests/scaffold.ts` | teste | `apps/p2/` | [1842L] Implementa launchWebScaffold (L473-L1071), seedSession (L1509-L1566) e captureStableAria (L1673-L1698) para E2E keyless com Cordis e dsh-llm-replay. |
| `apps/web/tests/schedule-after.e2e.ts` | teste | `apps/p2/` | [1458L] Testa E2E de lembretes Schedule, catálogo e retenção web |
| `apps/web/tests/schedule-header.e2e.ts` | teste | `apps/p2/` | [95L] Testa E2E de geometria do cabeçalho Automation tasks |
| `apps/web/tests/schedule-manual.e2e.ts` | teste | `apps/p2/` | [430L] Testa E2E de criação manual, templates e cron Schedule |
| `apps/web/tests/schedule-phone.e2e.ts` | teste | `apps/p2/` | [290L] Testa E2E responsivo e fonte 16px no Schedule móvel |
| `apps/web/tests/schedule-pickers.e2e.ts` | teste | `apps/p2/` | [204L] Testa E2E de seletores Schedule sob zoom 500% e toque |
| `apps/web/tests/search-card.expected.e2e.ts` | teste | `apps/p2/` | [80L] Snapshot jsdom do card de busca grep montado |
| `apps/web/tests/search-empty-include.e2e.ts` | teste | `apps/p2/` | [63L] Testa E2E de cards de busca agrupados por arquivo |
| `apps/web/tests/seeded-history.e2e.ts` | teste | `apps/p2/` | [894L] Testa E2E de histórico frio, compactação, preview e comandos |
| `apps/web/tests/server-restart.e2e.ts` | teste | `apps/p2/` | [272L] Testa E2E de reinício de servidor, rascunho e sessão |
| `apps/web/tests/session-archive-active.e2e.ts` | teste | `apps/p2/` | [253L] Testa E2E de arquivamento de sessão ativa e restauração |
| `apps/web/tests/session-drag-scroll.e2e.ts` | teste | `apps/p2/` | [110L] Testa E2E WebKit de autoscroll ao arrastar sessões |
| `apps/web/tests/session-inspector.e2e.ts` | teste | `apps/p2/` | [168L] Testa E2E do inspetor de log bruto e grupos |
| `apps/web/tests/session-log-upload.e2e.ts` | teste | `apps/p2/` | [72L] Testa E2E do upload de session-log para API DeepSeek |
| `apps/web/tests/session-panel-layout.e2e.ts` | teste | `apps/p2/` | [662L] Testa E2E de dock, animação e reordenação do painel |
| `apps/web/tests/session-reading.e2e.ts` | teste | `apps/p2/` | [179L] Testa E2E multi-cliente de leitura e atalho não-lido |
| `apps/web/tests/session-replay-reload.e2e.ts` | teste | `apps/p2/` | [79L] Testa E2E de reload durante stream ativo e retomada |
| `apps/web/tests/session-send-message.snapshot.ts` | teste | `apps/p2/` | [144L] Testa snapshot de envio entre sessões via session\_send\_message |
| `apps/web/tests/session-unarchive.e2e.ts` | teste | `apps/p2/` | [133L] Testa E2E de arquivamento e desarquivamento na barra lateral |
| `apps/web/tests/sessionless-header.e2e.ts` | teste | `apps/p2/` | [75L] Testa E2E de cabeçalho sem sessão em múltiplas plataformas |
| `apps/web/tests/settings-appearance.e2e.ts` | teste | `apps/p2/` | [288L] Testa E2E de aparência, navegação e materiais de configurações |
| `apps/web/tests/settings-chrome.e2e.ts` | teste | `apps/p2/` | [1190L] Testa E2E completo de preferências e persistência em configurações |
| `apps/web/tests/settings-import.e2e.ts` | teste | `apps/p2/` | [43L] Testa E2E de migração única de settings.yaml para perfil |
| `apps/web/tests/shared-inspector.e2e.ts` | teste | `apps/p2/` | [342L] Testa E2E de painel DevTools compartilhado e contextos múltiplos |
| `apps/web/tests/shell-command-details.e2e.ts` | teste | `apps/p2/` | [235L] Testa E2E de cards bash/pwsh em primeiro e segundo plano |
| `apps/web/tests/shipped-composition.e2e.ts` | teste | `apps/p2/src/hosts/server.ts` | [1112L] Teste E2E de composição Auto review, subagentes e hot-unload. |
| `apps/web/tests/shortcuts-desktop.e2e.ts` | teste | `apps/p2/src/web/command-menu/keys.ts` | [447L] Teste E2E de atalhos Desktop, acordes e escala de fonte. |
| `apps/web/tests/shortcuts-fixed.e2e.ts` | teste | `apps/p2/` | [65L] Teste E2E de rejeição de aprovação via Enter e Escape. |
| `apps/web/tests/shortcuts-panels.e2e.ts` | teste | `apps/p2/plugins/web-shell/commands.tsx` | [315L] Teste E2E de atalhos e foco nos painéis direitos. |
| `apps/web/tests/shortcuts-workspace.e2e.ts` | teste | `apps/p2/plugins/sessions/commands.tsx` | [394L] Teste E2E de comandos de workspace e fork por atalhos. |
| `apps/web/tests/shortcuts.e2e.ts` | teste | `apps/p2/src/web/command-menu/CommandMenu.tsx` | [458L] Teste E2E do editor de atalhos, conflitos, i18n e abas. |
| `apps/web/tests/sidebar-alignment.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [659L] Teste E2E de geometria, busca, tooltips e drag na sidebar. |
| `apps/web/tests/sidebar-browser.e2e.ts` | teste | `apps/p2/` | [123L] Teste E2E do Browser sandboxed em iframe no painel direito. |
| `apps/web/tests/sidebar-drawer.e2e.ts` | teste | `apps/p2/src/web/AppLayout.tsx` | [755L] Teste E2E da sidebar drawer responsiva, teclado virtual e postura dobrável. |
| `apps/web/tests/sidebar-right.e2e.ts` | teste | `apps/p2/plugins/views/Workbench.tsx` | [1464L] Teste E2E do dockkit direito, splits, floats e persistência por sessão. |
| `apps/web/tests/sidebar-scrollbar.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [636L] Teste E2E de scrollbar-gutter, tema WebKit e scroll aninhado na sidebar. |
| `apps/web/tests/sidebar-subagent-activity.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [199L] Teste E2E de indicadores contínuos de subagentes e jobs em sessões ociosas. |
| `apps/web/tests/sidebar-terminal.e2e.ts` | teste | `apps/p2/plugins/terminals/Terminal.tsx` | [714L] Teste E2E de terminais xterm.js, temas, PTY, cotas e mux WS. |
| `apps/web/tests/sidebar-title-hover-scroll.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Row.tsx` | [128L] Teste E2E de marquee CSS em títulos truncados ao passar mouse. |
| `apps/web/tests/skill-invocation-policy.e2e.ts` | teste | `apps/p2/plugins/prompt/context-files.ts` | [206L] Teste E2E de políticas de skills no / e chips clicáveis. |
| `apps/web/tests/skill-menu-plugin-change.e2e.ts` | teste | `apps/p2/plugins/prompt/worker.ts` | [98L] Teste E2E de atualização reativa do catálogo / ao alternar plugin. |
| `apps/web/tests/skill-tool-row.e2e.ts` | teste | `apps/p2/src/web/activity/ActivityRow.tsx` | [125L] Teste E2E da linha recolhível da tool skill e escala tipográfica. |
| `apps/web/tests/skill-user-invoke.e2e.ts` | teste | `apps/p2/` | [198L] Teste e2e Playwright de invocação explícita de skill no composer. |
| `apps/web/tests/smoke-real.e2e.ts` | teste | `apps/p2/` | [904L] Smoke e2e Playwright do servidor dsh web e fluxo completo. |
| `apps/web/tests/source-static-modules.client.ts` | teste | `apps/p2/` | [41L] Fornece getStaticModules (L26-L41) com singletons para testes montados jsdom. |
| `apps/web/tests/standalone-string-editor.e2e.ts` | teste | `apps/p2/` | [90L] Teste snapshot Playwright do str\_replace\_editor via PTC run\_code. |
| `apps/web/tests/standard-dsh-doc.e2e.ts` | teste | `apps/p2/` | [50L] Teste e2e verificando catálogo dsh-doc sem ativação automática. |
| `apps/web/tests/startup-auto-selection.e2e.ts` | teste | `apps/p2/` | [174L] Teste e2e preservando árvore Hero e composer durante abertura inicial. |
| `apps/web/tests/startup-rpc-budget.e2e.ts` | teste | `apps/p2/` | [84L] Teste e2e limitando chamadas RPC iniciais de settings e credenciais. |
| `apps/web/tests/stats-paged-history.e2e.ts` | teste | `apps/p2/` | [156L] Teste e2e garantindo estabilidade de estatísticas ao paginar histórico. |
| `apps/web/tests/stats-truncated-tooltip.e2e.ts` | teste | `apps/p2/` | [108L] Teste e2e de tooltip e diálogo em estatísticas truncadas. |
| `apps/web/tests/steering.e2e.ts` | teste | `apps/p2/` | [698L] Suíte e2e Playwright de steering, fila e atalhos no composer. |
| `apps/web/tests/streaming-fence-highlight.e2e.ts` | teste | `apps/p2/` | [186L] Teste e2e de destaque Shiki incremental em blocos de código. |
| `apps/web/tests/subagent-conversation.e2e.ts` | teste | `apps/p2/` | [1198L] Suíte e2e de navegação, catálogo, fork e retomada de subagentes. |
| `apps/web/tests/subagent-fork-divider.e2e.ts` | teste | `apps/p2/` | [67L] Teste e2e do divisor de histórico herdado em subagentes. |
| `apps/web/tests/subagent-fork-schedule.snapshot.ts` | teste | `apps/p2/` | [184L] Teste snapshot de recusa schedule e atribuição humana em forks. |
| `apps/web/tests/subagent-interrupt-ui.e2e.ts` | teste | `apps/p2/` | [401L] Teste e2e de interrupção e retomada FIFO via UI. |
| `apps/web/tests/subagent-interrupt.e2e.ts` | teste | `apps/p2/` | [203L] Teste e2e HTTP de interrupção subagents/interruptByUser sem navegador. |
| `apps/web/tests/subagent-result-notice.e2e.ts` | teste | `apps/p2/` | [130L] Teste e2e de avisos localizados de término de subagentes. |
| `apps/web/tests/subagent-summary.e2e.ts` | teste | `apps/p2/` | [272L] Teste e2e de resumos de tarefas e recibos de subagentes. |
| `apps/web/tests/submission-echo.e2e.ts` | teste | `apps/p2/` | [63L] Teste jsdom de eco de submissão e reconciliação por requestId. |
| `apps/web/tests/support-timezone.e2e.ts` | teste | `apps/p2/` | [59L] Teste e2e validando isolamento de fuso horário e relógios fixados. |
| `apps/web/tests/support.ts` | teste | `apps/p2/` | [610L] Utilitários Playwright para páginas (newEnglishPage L222-L226), relógios (pinHostClock L171-L175) e workspace (connectFreshWorkspace L361-L376). |
| `apps/web/tests/support/listen-probe.mjs` | teste | `apps/p2/` | [9L] Hook ESM registrando chamadas Server.prototype.listen (L5-L9) via marcador. |
| `apps/web/tests/tencent-docs-connection.e2e.ts` | teste | `apps/p2/` | [79L] Teste e2e Playwright de conexão OAuth e logout Tencent Docs. |
| `apps/web/tests/tencent-docs-oauth-fixture.ts` | teste | `apps/p2/` | [113L] Servidor loopback startTencentDocsOAuthFixture (L33-L113) simulando OAuth e MCP. |
| `apps/web/tests/tencent-meeting-connection.e2e.ts` | teste | `apps/p2/` | [128L] Teste e2e de login e logout Tencent Meeting via CLI. |
| `apps/web/tests/terminal-command-browser.ts` | teste | `apps/p2/` | [313L] Helpers Playwright expectSelectableTerminalCommand (L13-L65) e expectWrappedTerminalCommand (L150-L171) para terminais. |
| `apps/web/tests/thinking-markdown.e2e.ts` | teste | `apps/p2/` | [305L] Teste e2e de Markdown secundário, fórmulas KaTeX e rolagem Thinking. |
| `apps/web/tests/todo-row.expected.e2e.ts` | teste | `apps/p2/` | [71L] Teste snapshot jsdom da linha todo\_write e faixa de plano. |
| `apps/web/tests/tool-details.e2e.ts` | teste | `apps/p2/` | [125L] Teste e2e de renderização compacta de 50 cartões de ferramentas. |
| `apps/web/tests/trajectory-image-display.expected.e2e.ts` | teste | `apps/p2/` | [114L] Teste snapshot jsdom de imagens cacheadas no painel Trajectory. |
| `apps/web/tests/trajectory-virtualization.e2e.ts` | teste | `apps/p2/` | [359L] Teste e2e da tabela virtualizada Trajectory com paginação sob demanda. |
| `apps/web/tests/turn-tail-actions.e2e.ts` | teste | `apps/p2/` | [396L] Suíte e2e de ações finais, métricas de uso e toque. |
| `apps/web/tests/user-text-secret-mask.e2e.ts` | teste | `apps/p2/` | [74L] Teste e2e mascarando e revelando credenciais em mensagens do usuário. |
| `apps/web/tests/vite-entry.e2e.ts` | teste | `apps/p2/` | [63L] Teste e2e garantindo falha ao iniciar Vite sem dsh web. |
| `apps/web/tests/voice-download.e2e.ts` | teste | `apps/p2/` | [126L] Teste e2e de falhas, retentativas e espelhos no download SenseVoice. |
| `apps/web/tests/voice-input.e2e.ts` | teste | `apps/p2/plugins/voice/web.tsx` | [290L] E2E Playwright para entrada de voz, registro STT, erros e microfone. |
| `apps/web/tests/voice-setup.e2e.ts` | teste | `apps/p2/plugins/voice/web.tsx` | [52L] E2E de onboarding de voz e seleção HuggingFace. |
| `apps/web/tests/web-fetch-failure-row.e2e.ts` | teste | `packages/coding-agent/src/extensions/web/index.ts` | [75L] E2E de falha UND\_ERR\_SOCKET na linha de web\_fetch. |
| `apps/web/tests/web-search-round.e2e.ts` | teste | `packages/coding-agent/src/extensions/web/index.ts` | [316L] E2E de busca web iterativa e scroll 320px. |
| `apps/web/tests/wecom-connection.e2e.ts` | teste | `apps/p2/` | [123L] E2E de conexão QR WeCom com duplo CLI. |
| `apps/web/tests/window-drag-coverage.e2e.ts` | teste | `apps/p2-mac/Sources/P2Mac/WindowChrome.swift` | [1018L] E2E de cobertura de áreas -webkit-app-region no desktop. |
| `apps/web/tests/window-drag-inheritance.e2e.ts` | teste | `apps/p2-mac/Sources/P2Mac/WindowChrome.swift` | [97L] E2E de reset de herança app-region no macOS. |
| `apps/web/tests/workflow-run.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [235L] E2E de execução de workflow, subagentes e recarga. |
| `apps/web/tests/workspace-management.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [1182L] E2E de criação, drag, arquivo e picker de workspaces. |
| `apps/web/tests/workspace-new-session-folding.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/Sidebar.tsx` | [149L] E2E de dobra após cota de 5 sessões novas. |
| `apps/web/tests/workspace-recency.e2e.ts` | teste | `apps/p2/plugins/sessions/sidebar/drag.ts` | [192L] E2E de ordenação por recência e persistência manual. |
| `apps/web/tests/worktree-opt-in.e2e.ts` | teste | `apps/p2/` | [131L] E2E de opt-in worktree e preservação após desativação. |
| `apps/web/vite.config.ts` | codigo | `apps/p2/scripts/cloud-bundle.ts` | [267L] Configura build Vite em defineConfig (L169-267) com clientDocumentTitle (L23-31), brandFontLicense (L34-45), rejectStandaloneServe (L48-55), emitPreviewPage (L64-96) e manualChunks (L217-224). |
