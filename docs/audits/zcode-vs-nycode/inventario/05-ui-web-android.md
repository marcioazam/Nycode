# Inventario de Codigo ZCode v4.0.0: Superficies UI React, Web, Android e Dev-Docs

- Escopo: `packages/{ui,web,android} + apps/dev-docs`
- Arquivos de codigo de primeira parte listados: **2407**
- Nota: todos os caminhos existem em `~/source/zcode-ref` (SHA `a4b4445141eb7d3b3e99eada9292775383bfc44e`) e cada linha foi lida integralmente (100% com canario EOF SHA-12) e verificada contra os destinos existentes na worktree `~/source/nycode-audit-zcode`.

## Listagem Completa Arquivo por Arquivo

| Arquivo ZCode | Papel / Modulo | Equivalente no Nycode | Status |
| :--- | :--- | :--- | :--- |
| `apps/dev-docs/src/App.tsx` | Shell principal React com abas stdio, protocolo, mapa de capacidades e limites. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/CapabilityMapDetail.tsx` | Painel lateral de detalhes para grupos, nós, estimativas LOC e relações selecionadas. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/CapabilityMapFlowElements.tsx` | Nós e arestas ortogonais customizados do ReactFlow para o mapa de capacidades. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/CapabilityMapGraph.tsx` | Componente canvas ReactFlow do mapa de capacidades com controles de zoom e clique. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/CapabilityMapToolbar.tsx` | Barra de busca, filtro de escopo e tipos de relação do mapa. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/CapabilityMapView.tsx` | Visão integrada do mapa de capacidades gerenciando filtros, seleção e layout ELK. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/capabilityMapGeometry.ts` | Constantes geométricas de largura, altura e margens dos nós do mapa. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/capabilityMapGroupOrder.ts` | Ordenação BFS gulosa de grupos por peso de relações dentro do sistema. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/capabilityMapLayout.ts` | Cálculo assíncrono de layout hierárquico via worker ELK para grupos e sistemas. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/capabilityMapSystemPlacement.ts` | Posicionamento das camadas runtime em linha e infraestrutura na base do mapa. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/capabilityMapTypes.ts` | Tipos ReactFlow, índices por ID, grau cruzado e formatadores de LOC. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/useCapabilityMapHighlight.ts` | Hook que calcula nós e arestas de primeira ordem destacados pela seleção. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/capability-map/useCapabilityMapLayout.ts` | Hook React que resolve a promise de layout ELK com tratamento de erro. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/data/featureBoundaryGraph.ts` | Tipos, rótulos e estatísticas ou vizinhança do grafo de fronteiras de features. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/data/featureBoundaryGraphSource.ts` | Normalizador de YAML para o grafo de fronteiras com endpoints não declarados. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/data/productCapabilityMap.ts` | Catálogo estático de sistemas, grupos, nós, estimativas LOC e arestas de capacidades. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/data/protocolDocs.ts` | Dicionário estático de conceitos, estruturas de migração, fluxos e frames stdio exemplo. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/feature-boundary-graph/FeatureBoundaryGraphView.tsx` | Visualizador interativo ReactFlow do grafo YAML de fronteiras com busca e painel. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/feature-boundary-graph/featureBoundaryGraphLayout.ts` | Cálculo de layout layered via worker ELK para o grafo de fronteiras. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/src/main.tsx` | Ponto de entrada React montando o componente App no elemento root. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/test/capabilityMapComplexity.test.ts` | Testa cálculo de grau de entrada e saída entre grupos no mapa de capacidades | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/test/capabilityMapNoPersonnelOwnership.test.ts` | Valida ausência de nomes pessoais e painéis de autoria no mapa de capacidades | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/test/capabilityMapSystemPlacement.test.ts` | Testa posicionamento espacial das camadas e infraestrutura no mapa de capacidades | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/test/featureBoundaryGraph.test.ts` | Testa estatísticas, vizinhança e parsing YAML do grafo de fronteiras de features | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/vite.config.ts` | Configuração Vite com módulo virtual YAML e endpoint local de tail stdio. | fora do escopo de harness | fora do escopo de harness |
| `apps/dev-docs/vitest.config.ts` | Configuração Vitest em ambiente Node com alias local e suíte de testes. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/build.gradle.kts` | Configuração Gradle do app Android com Compose, CameraX e ML Kit. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/androidTest/java/com/example/zcode_mobile/ExampleInstrumentedTest.kt` | Teste instrumentado padrão que valida o packageName da aplicação Android. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/MainActivity.kt` | Activity principal que resolve intents, mantém tela ativa e controla serviço. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/remote/RemoteControlKeepAliveService.kt` | Serviço em primeiro plano mantendo notificação ativa para sessões remotas. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/remote/RemoteControlRecentLinksStore.kt` | Armazenamento em SharedPreferences de até cinco links remotos recentes validados. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/remote/RemoteControlUrlPolicy.kt` | Política de validação, allowlist e resolução de URLs e deep links. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/ui/RemoteControlApp.kt` | Interface Compose com leitor QR CameraX/MLKit, launcher e WebView restrito. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/ui/theme/Color.kt` | Paleta de cores Material clara e escura do aplicativo Android. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/ui/theme/Theme.kt` | Tema Compose ZcodemobileTheme alternando entre esquemas claro e escuro. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/app/src/main/java/com/example/zcode_mobile/ui/theme/Type.kt` | Definição de tipografia Material padrão usada pela UI Compose. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/build.gradle.kts` | Script Gradle raiz declarando plugins Android Application e Kotlin Compose. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/gradlew.bat` | Script wrapper padrão do Gradle para execução em ambiente Windows. | fora do escopo de harness | fora do escopo de harness |
| `packages/android/settings.gradle.kts` | Configuração Gradle de repositórios e inclusão do módulo :app. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/lucide-colors.mjs` | Plugin Tailwind mapeando tokens de cor para traço e opacidade SVG Lucide. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/AlertDialogHost.tsx` | Host React de diálogo modal de alerta consumindo store Zustand global. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/App.tsx` | Shell React principal orquestrando estado do workspace, painéis, Git, atalhos e navegação. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/AssistantCodeCommentCards.tsx` | Lista expansível de cards de revisão de código com abertura no visualizador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/AssistantCodeCommentFeatureProvider.tsx` | Provedor de contexto React que controla habilitação dos cards de comentário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/AssistantPreviewCards.tsx` | Valida via stat e renderiza cards de prévia para arquivos, sites e PPTX. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/BackgroundTaskElapsedLabel.tsx` | Componente React que formata e exibe tempo decorrido monotônico de tarefas em fundo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog.tsx` | Diálogo de configuração de bots com QR code Feishu/Weixin e polling de bind. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog/BotSummaryCard.tsx` | Cabeçalho de bot com renomeação segura para IME, granularidade de resposta e exclusão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog/BoundGroupsCard.tsx` | Cartão listando grupos vinculados ao bot Feishu/Lark com switches de ativação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog/PrivateDeliveryRetry.tsx` | Bloco de alerta e botão de retentativa para entrega privada falha do bot. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog/ProviderSettingsCard.tsx` | Cartão de credenciais, registro QR, contagem de bind e erros de bot. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog/WorkspaceAccessCard.tsx` | Seletor e checklist restringindo quais workspaces o bot pode acessar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/BotsDialog/shared.tsx` | Tipos compartilhados, ícones de canal, status visual e comandos padrão de bots. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ChatErrorBanner.tsx` | Banner de erro no chat mapeando códigos de negócio, segurança, modelo e remoto. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ChatMediaAttachmentPreviewDialog.tsx` | Modal de pré-visualização para anexos de imagem, vídeo, texto e PDF sob demanda. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/CodingPlanBillingDiscount.tsx` | Busca configuração com cache e exibe selo, banner e diálogo de desconto comercial. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/CodingPlanUsageRemainingPanel.tsx` | Painel de cota restante do Coding Plan com limites por janela e provedor. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ConfirmDialog.tsx` | Host de diálogos de confirmação com variantes destrutiva, código, atualização e risco YOLO. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ControlHintTooltip.tsx` | Wrapper de tooltip com atalho e adaptador de atraso na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ControlShortcutBadge.tsx` | Elemento kbd estilizado ajustando tipografia para teclados Apple ou outras plataformas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ConversationShareLinkRow.tsx` | Linha com link compartilhável de conversa, indicador de geração e botão de cópia. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ConversationShareMenu.tsx` | Botão de cabeçalho que alterna o painel de compartilhamento bloqueado durante publicação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ConversationSharePermissionPicker.tsx` | Seletor de visibilidade para compartilhamento de conversa entre privado, leitura e edição. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DeleteAllArchivedTasksButton.tsx` | Menu para coletar e excluir em lote tarefas arquivadas após confirmação explícita. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DesktopOverlayWindowControls.tsx` | Contêiner posicionado para exibir controles de janela em sobreposições Windows e Linux. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DesktopTopOverlay.tsx` | Barra superior flutuante desktop com alternância de sidebar, histórico, nova tarefa e atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DesktopTopOverlayActionButton.tsx` | Botão de ícone com tooltip e no-drag que descarta eventos DOM no clique. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DesktopWindowControls.tsx` | Botões de minimizar, maximizar/restaurar e fechar janela no desktop Electron. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DesktopWindowFrame.tsx` | Contêiner raiz de janela desktop/web com fundo opaco e recorte Linux. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/DeveloperToolsPane.tsx` | Painel React de depuração com tabela de tokens/cache, TPS e headers HTTP. | `packages/coding-agent/src/extensions/diagnostico`, `packages/coding-agent/src/core/cache-stats.ts`, `.nycode/extensions/tps.ts` | equivalente parcial |
| `packages/ui/src/DirectoryBrowser.tsx` | Navegador de diretórios via serviço remoto/local para seleção de pasta na UI. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ElicitationDialog.tsx` | Diálogo multi-pergunta de elicitação/aprovação de plano com texto livre e contagem regressiva. | `packages/coding-agent/src/extensions/question`, `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/ui/src/EmbeddedBrowserPaneParts.tsx` | Subcomponentes de barra de endereço, menu, visitas recentes e erro do navegador embutido. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ErrorBoundary.tsx` | Error boundaries React global e por escopo com fallback, reset e telemetria ARMS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/GitActionMenu.tsx` | Menu e diálogos React de commit, geração de mensagem por IA e push. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/GitBranchSwitcher.tsx` | Seletor popover de branches Git com busca, criação assistida e abertura de grafo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/GitPane.tsx` | Painel virtualizado de alterações Git com troca de fonte, busca e diff sob demanda. | `packages/coding-agent/src/extensions/ui` | equivalente parcial |
| `packages/ui/src/GitPane/fileChangeFindSearch.ts` | Busca textual case-insensitive em múltiplos diffs do painel Git com índice global. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/GitPane/helpers.ts` | Helpers de chave de cache, busca em patch e fallback de visualização de diff. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/GitPaneChangeCard.tsx` | Cartão expansível de arquivo alterado com menu de contexto e seletor de renderizador diff. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/InteractionRequestOriginBadge.tsx` | Selo que identifica a origem de subagente em solicitações de interação na UI. | sem equivalente | sem equivalente |
| `packages/ui/src/LexicalChatInput.tsx` | Plugins de histórico, colagem, ponte E2E, alias `/` IME e componente `LexicalChatInput`. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/MessageChangeSummaryPanel.tsx` | Painel recolhível de resumo de alterações por turno com diff e reversão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelConfigSelect.tsx` | Seletor de modelo e nível de raciocínio com agrupamento por provedor e conexão. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryAssistantDetailCard.tsx` | Cartão recolhível auxiliar para detalhes de mensagens do assistente na trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryErrorBlock.tsx` | Bloco visual de erro com nome, mensagem e stack trace na trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryExpandableMessage.tsx` | Linha recolhível de mensagem da trajetória com prévia, cópia e estado de expansão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryExpandedContent.tsx` | Conteúdo expandido da trajetória com recorte por altura e botão mostrar tudo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryExpansion.ts` | Contextos React e tipos para comandos globais e sobrescritas de expansão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryExpansionMenu.tsx` | Menu suspenso com switches para expandir ou recolher papéis da trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryFormat.ts` | Formatadores de horário, data localizada e duração em ms/s para trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryPane.tsx` | Painel principal de trajetória de chamadas com busca, expansão, resumo e pasta. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryPaneDetails.tsx` | Componentes de partes de conteúdo, badges de uso e resumo da trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryPaneParts.tsx` | Cartões de chamada, cabeçalho de origem, blocos de mensagem e resposta. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryRoleStyles.ts` | Mapeamento de papéis visuais da trajetória para classes de cor Tailwind. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectorySearch.ts` | Indexador e normalizador de busca textual nas chamadas e metadados da trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectorySearchBar.tsx` | Barra de busca na trajetória com contador de acertos e navegação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectorySearchHighlight.ts` | Realce via CSS Custom Highlight API e rolagem até acerto na trajetória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectorySectionTitle.tsx` | Cabeçalho de seção Input ou Output dentro do cartão de chamada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryTimeline.tsx` | Linha do tempo virtualizada de chamadas e cálculo de delta de mensagens. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ModelTrajectoryToolPayload.ts` | Extração e formatação de payloads, nomes, IDs e erros de ferramentas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/NewTaskButtonGroup.tsx` | Botão lateral para criar nova tarefa com atalho e telemetria de ação. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/OpenSplitButton.tsx` | Botão dividido e menu de contexto para abrir arquivos em visualizador ou editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/PermissionDialog.tsx` | Diálogo de aprovação de permissões com prévia de ferramenta, modo e feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/PreviewPane.tsx` | Painel React de pré-visualização para código, mídia, PDF, Office e PPTX | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/RemoteConnectionDialogContent.tsx` | Etapas de formulário e navegador de diretórios do assistente remoto | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/RemoteConnectionFields.tsx` | Campos de formulário por protocolo (SSH, Server, WSL, Docker) para conexão remota | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/RemoteConnectionWizardChrome.tsx` | Cabeçalho e indicador de etapas do assistente de conexão remota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/Root.tsx` | Componente raiz React que orquestra provedores, abas, onboarding, autenticação e workspaces | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/SSHDialog.tsx` | Diálogo modal orquestrador do fluxo de conexão remota SSH/WSL/Docker/Server | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/SaveWorkflowPermissionBlock.tsx` | Bloco React de confirmação para salvar workflow dinâmico com tabela e script | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/SettingsPage.tsx` | Página principal de configurações da interface gráfica com navegação e seções | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/SidePaneTerminalPane.tsx` | Painel lateral para instancia unica de terminal sem abas aninhadas | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/SidebarShortcutHint.tsx` | Componente visual de dica de atalho de teclado na barra lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/SlashCommandPlugin.tsx` | Plugin Lexical do menu barra com comandos, habilidades e subagentes | `packages/coding-agent/src/core/slash-commands.ts` | equivalente parcial |
| `packages/ui/src/TaskActionMenuContent.tsx` | Itens compartilhados do menu de acoes de tarefa e caminhos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/TaskInteractionBadge.tsx` | Capsula de interacao pendente com contagem regressiva e pausa por clique | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/TaskList.tsx` | Lista memoizada de tarefas com menu unico, rascunho e renomeacao | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/TaskListItem.tsx` | Item de tarefa com modo timeline, arraste ao workbench e acoes inline | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/TaskListItemContextMenu.tsx` | Wrapper de ContextMenuContent aplicando TaskActionMenuContent ao item de tarefa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/TaskListLoadingHint.tsx` | Indicador de carregamento com spinner exibido na lista de tarefas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/TaskRenameDialog.tsx` | Dialogo modal de renomeacao de tarefa com guarda para composicao IME | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/TaskSearchDialog.tsx` | Dialogo de busca global de tarefas com trechos agrupados e atalhos | `packages/coding-agent/src/cli/session-picker.ts` | equivalente parcial |
| `packages/ui/src/Terminal.tsx` | Painel de terminal multi-aba por workspace mantendo sessoes PTY em segundo plano | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/TodoPanel.tsx` | Painel expansivel de passos do plano que oculta concluidos e pausa animacao | `packages/coding-agent/src/extensions/todo` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks.tsx` | Orquestrador memoizado de cartao de ferramenta, subferramentas e plugin UI | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/QueuedSummaryContent.tsx` | Fila animada de rolagem para resumos de ferramentas com descarte por atraso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/ToolCallBody.tsx` | Corpo expandido de ferramenta com preview de codigo, markdown, imagem e plano | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/ToolCallProgressIndicator.tsx` | Barra de progresso determinado ou indeterminado lida de metadados da ferramenta | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/ToolLayout.tsx` | Layout colapsavel de ferramenta com memoria de abertura e tooltip copiavel | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/ToolPresentation.tsx` | Montagem pura de renderer de ferramenta sem servicos para paginas compartilhadas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/ToolSnapshotFieldNotice.tsx` | Aviso de snapshot truncado com botao para carregar campos completos sob demanda | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/ToolSummaryRow.tsx` | Linha de resumo e grupo consecutivo colapsavel com rolagem automatica ao fundo | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/fileSummaries.ts` | Extrator de resumos e diffs de arquivos de payloads brutos de ferramentas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/fileSummaryHeuristics.ts` | Heuristicas por identidade e texto para inferir operacoes de escrita e fallback | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/fileSummaryTypes.ts` | Tipos de contexto de renderizacao, normalizacao de patch e leitores de campos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/presentationCapabilities.tsx` | Contexto React para capacidades opcionais de midia, icones e normalizacao do host | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers.tsx` | Helpers de chips de arquivo, contadores de diff e lista responsiva colapsada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/CuaScreenshotSection.tsx` | Secao de captura de tela de acoes CUA com metadados e dialogo ampliavel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/EditInlineDiffContent.tsx` | Preview leve de diff inline com realce Shiki assincrono e tema adaptado | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/ExecuteCommand.tsx` | Exibicao de comando shell com medicao de transbordo e botao expandir-recolher | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/ExecuteOutput.tsx` | Viewport de saida bash que segue o fundo e congela ao rolar acima | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/WorkflowCardMetaLine.tsx` | Linha de metadados e linhagem amends para cartoes de ferramentas de workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/WorkflowRetuneRow.tsx` | Linha inline de ajuste de concorrencia de workflow convertida para metadado padrao | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/agent.tsx` | Renderizador React de chamadas Agent com avatar, processo em background e resumo filho. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/agentHelpers.ts` | Helpers puros para extrair tipo, cor, apelido, prompt e estado de subagente. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/agentPromptSection.tsx` | Seção React para exibir o prompt Markdown do subagente com rolagem horizontal. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/ask-question.tsx` | Renderizador React de perguntas AskUserQuestion com respostas ou indicação de continuação automática. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/create-workflow.tsx` | Cartão React de CreateWorkflow e AmendWorkflow com timeline, diagnósticos e script dobrável. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/createWorkflowDisplay.ts` | Leitores de display de CreateWorkflow, texto fallback e tooltips de diagnóstico por linha. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/createWorkflowHoleInput.ts` | Leitores de alvo FillWorkflowHole e contagem de fases e subagentes por lacuna. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/createWorkflowInput.ts` | Leitores compartilhados de entrada para CreateWorkflow e AmendWorkflow (retune, concorrência, herança). | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cron-create.tsx` | Cartão React de CronCreate e CronUpdate exibindo regra de agendamento e botão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cua.tsx` | Renderizador React para ações Computer Use com ícone do app, resumo e detalhes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaAccessDetails.ts` | Parser de permissões macOS (acessibilidade e gravação de tela) e ambiente CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaActionDetail.ts` | Formatador de alvo de abertura e atalhos de teclado CUA com símbolos Mac. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaAppSummaryIcon.tsx` | Componente React assíncrono que resolve o ícone nativo da aplicação via plataforma. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaDetails.tsx` | Painel React de detalhes CUA com ação, resultado, erro, captura e permissões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaErrorDetails.ts` | Parser que extrai código JSON de erro, stateId e app em falhas CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaIcon.tsx` | Constante compartilhada do ícone fallback MousePointerClick para blocos de ferramenta CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaListDetails.tsx` | Lista React e parser para resultados de list_apps e list_windows do CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaResultState.ts` | Parsers que extraem identidade do app, nome do elemento e contagem CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaScreenshotDetails.ts` | Extrator de URLs base64, dimensões, MIME e região em capturas CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/cuaSummaryMessages.ts` | Tabela de mapeamento entre ações CUA e chaves i18n de resumo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/edit.tsx` | Renderizador React de Edit único ou multi-arquivo com preview inline de diff. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/escalate.tsx` | Renderizador React de escalate exibindo pergunta, contexto e resposta do agente principal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/eval-workflow-snippet.tsx` | Renderizador React de eval_workflow_snippet com cronômetro ao vivo, diagnósticos, logs e código. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/execute.tsx` | Renderizador React de execução shell com extração de comando e preview de saída. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/explore.tsx` | Helper que gera resumo em linha única da última subchamada de subagente. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/fallback.tsx` | Cartão React genérico de fallback exibindo tabela de parâmetros e saída bruta. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/get-workflow-run-roster.tsx` | Lista React de subagentes em GetWorkflowRun com fase, atividade, espera e tokens. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/get-workflow-run-situation.tsx` | Componentes React de trilha de fases e linha de saúde ancorados ao snapshot. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/get-workflow-run.tsx` | Renderizador React de GetWorkflowRun reunindo resumo, trilha de fases, elenco, saúde e logs. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/goal.tsx` | Renderizador React de chamadas Goal agregando status, resultado, pensamento e erro. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/list-models.tsx` | Renderizador React de ListModels agrupado por provedor com janela de contexto e tooltip. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/list-saved-workflows-presentation.tsx` | Componente React listando workflows salvos por escopo, argumentos e entradas inválidas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/list-saved-workflows.tsx` | Wrapper fino conectando ListSavedWorkflowsPresentation ao componente FallbackToolCallBlock desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/list-workflow-runs.tsx` | Renderizador React listando execuções de workflow com status, motivo de parada e tokens. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/mcp.tsx` | Renderizador React de chamadas MCP com detalhes colapsáveis, JSON e snapshot notice | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/node-repl.tsx` | Renderizador React de células Node REPL, BUA e CUA com resultado e código | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/nodeReplImageGrid.tsx` | Galeria React de miniaturas e lightbox de imagens do Node REPL | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/renderers/offpeak-create.tsx` | Cartão React de criação de tarefa em fila ociosa OffPeakCreate | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/plan-guidance.tsx` | Renderizador React de entrada em modo de planejamento com markdown de orientação | `packages/coding-agent/src/extensions/plan-mode` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/read-session-context.tsx` | Renderizador React de consulta ao contexto de outra sessão por query e ID | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/read.tsx` | Renderizador React de leitura de arquivo ou diretório com chip clicável | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/resolve-workflow-question.tsx` | Renderizador React de resposta do agente principal a pergunta escalada de workflow | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/respond-to-coordinator.tsx` | Renderizador React de resposta de subagente ao coordenador com status enfileirado | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/resume-workflow-run.tsx` | Renderizador React de retomada de execução de workflow com cartão compacto | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/save-workflow.tsx` | Renderizador React de salvamento de workflow com badges de escopo e sobrescrita | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/search.tsx` | Renderizadores React para busca de código e descoberta de ferramentas ToolSearch | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/send-message.tsx` | Renderizador React de envio de mensagem para agente local ou coordenador | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/skill.tsx` | Renderizador React de invocação de habilidade com nome, argumentos e saída | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/submit-result.tsx` | Renderizador React de submissão final de resultado de workflow ou ator | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/switch-mode.tsx` | Cartão React de plano gerado em switch_mode com prévia e cópia | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/task-output.tsx` | Renderizador React de saída de tarefa assíncrona com estados de execução | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/task-stop.tsx` | Renderizador React de interrupção de tarefa ou shell com detalhes e mensagem | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/todo.tsx` | Renderizador React de lista de tarefas Todo com progresso e passos | `packages/coding-agent/src/extensions/todo` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/web-fetch.tsx` | Renderizador React compacto para WebFetch exibindo a URL alvo | `packages/coding-agent/src/extensions/web/index.ts` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/renderers/workflow-diagnostics.tsx` | Seção React de diagnósticos TypeScript e regras do analisador de workflow | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/workflow-draft-row.tsx` | Hooks e subcomponentes React de rascunho de workflow com número e feedback | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/workflow-fill-row.tsx` | Hooks React para linhas de preenchimento de lacunas em workflow dinâmico | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/workflow-run-compact-card.tsx` | Cartão React compacto clicável de execução de workflow com status e passos | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/renderers/workflow-snippet-presentation.ts` | Normalizador de resposta e saída JSON para EvalWorkflowSnippet | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/resolveRenderer.ts` | Roteador que mapeia identidade e nome de ferramenta para renderizadores React | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/session/ToolDetailSection.tsx` | Seção React de detalhe de ferramenta com rolagem e botão copiar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/session/contract.example.ts` | Exemplo mínimo de uso do contrato de renderização de ferramentas de sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/session/contract.ts` | Reexportação pública dos componentes de ferramentas de sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/ToolCallBlocks/session/module.ts` | Manifesto de governança arquitetural do módulo session-tool-presentation | `scripts/ci/lint` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/session/session.tsx` | Renderizador React para ListSessions, ReadSession, SendToSession e WaitSessions | sem equivalente | sem equivalente |
| `packages/ui/src/ToolCallBlocks/shared.tsx` | Barrel de tipos e helpers compartilhados entre renderizadores de ferramentas | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/ToolCallBlocks/toolResultDisplay.ts` | Parser e validador discriminado de payloads display de resultados de ferramentas | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/TreemappingPane.tsx` | Painel React treemap de atividade de arquivos e diffs por turno | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/UpdateReleaseNotesTooltip.tsx` | Tooltip React com notas de lançamento em markdown de atualização desktop | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/UpdateStatusButton.tsx` | Botão React de status de atualização desktop com progresso e notas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/UpdateStatusDialog.tsx` | Diálogo React de download, progresso e instalação de atualização desktop | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/UpdateStatusDialogController.tsx` | Controlador React do fluxo de download, cancelamento e reinício de atualização | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/UpdateStatusWindowRoot.tsx` | Raiz React da janela Electron dedicada de status de atualização | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WebRemoteControlFeatureProvider.tsx` | Provider React de feature flag do controle remoto web | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WebRemoteControlMobileShell.tsx` | Shell React responsivo mobile do controle remoto web com gaveta lateral | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WebRemoteControlThemeMenu.tsx` | Menu React de seleção de tema no cabeçalho mobile web | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WelcomeScreen.tsx` | Tela React de boas-vindas e login OAuth ou API key com troca de região | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WhiteboardPane.tsx` | Painel de quadro branco em canvas com desenho, histórico e envio ao chat | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WindowsCaptionMenuButton.tsx` | Menu suspenso na barra de título Windows com comandos desktop e ajuda | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WindowsTopLeftLogo.tsx` | Logotipo fixo no canto superior esquerdo da barra de título Windows | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkflowPermissionBlock.tsx` | Bloco de confirmação de permissão para criar, ajustar ou preencher lacunas de workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkflowPermissionHoles.tsx` | Lista de lacunas abertas e aviso de pausa na confirmação de workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceEditorButtonGroup.tsx` | Botão dividido para abrir o workspace em editores externos instalados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceFileTree.tsx` | Painel redimensionável combinando árvore de arquivos do workspace e pré-visualização | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeader.tsx` | Cabeçalho superior do workspace com título, ações, controles de janela e drop | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeaderSections.tsx` | Seção de título do cabeçalho com contexto remoto, worktree e menu da tarefa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeaderSections/WorkspaceContextPath.tsx` | Exibe caminho do workspace abreviado conforme o diretório home do host ativo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeaderSections/WorkspaceHeaderActionSection.tsx` | Barra de ações do cabeçalho com editor, compartilhamento, ajuda, terminal e painel lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeaderSections/WorkspaceLastActivity.tsx` | Componente que formata e atualiza periodicamente o tempo da última atividade da tarefa | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeaderSections/shared.ts` | Tipos compartilhados de estado e props das seções do cabeçalho do workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceHeaderSections/workspaceContextPathFormat.ts` | Função pura para abreviar caminhos dentro do diretório home com til | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceHelpMenuButton.tsx` | Menu suspenso de ajuda com documentação, comunidade, feedback, logs e atualizações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidePaneToggleButton.tsx` | Botão de alternância do painel lateral direito com atalho e dica | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebar.tsx` | Reexporta ProjectSidebar como WorkspaceSidebar mantendo contrato de abertura de arquivos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebar/RemoteProjectConnectionDetails.tsx` | Cartão de detalhes da conexão remota com dispositivo, linha, caminho e reconexão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebar/RemoteProjectDetailsPopover.tsx` | Popover unificado por hover e clique ancorado à linha do projeto remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebar/WorkspacePurposeSection.tsx` | Seção colapsável e ordenável por arraste para agrupar projetos na barra lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebarFooter.tsx` | Rodapé da barra lateral com perfil, idioma, tema, modo, zoom e configurações | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebarFooterPlanBadgeHelpers.ts` | Helpers puros para resolver selo de plano individual ou de equipe no rodapé | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceSidebarFooterUsageSummary.tsx` | Estado e itens de menu para resumo de cota e upgrade do plano | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceTerminalToggleButton.tsx` | Botão de alternância do terminal integrado com telemetria e ocultação no modo escritório | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/WorkspaceWebRemoteControlTrigger.tsx` | Botão de disparo do controle remoto web com indicador de estado da conexão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/AnimatedSidePanePanel.tsx` | Contêiner principal do painel lateral com abas arrastáveis, navegador, arquivos, terminal e workflows | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/AnimatedTerminalPanel.tsx` | Painel inferior redimensionável do terminal montado sob demanda e preservado ao ocultar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/BackgroundBashOutputSidePane.tsx` | Painel lateral de saída de comando bash em segundo plano com auto-scroll | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/BrowserTabFavicon.tsx` | Ícone favicon de aba do navegador com fallback e política no-referrer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/BrowserUseTabIcon.tsx` | Ícone animado de aba indicando operação ativa do agente no navegador | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/PlanDetailSidePane.tsx` | Painel lateral React que renderiza markdown do plano via projeção da sessão pai. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/SelectionSideChatPane.tsx` | Painel lateral React com `SessionPane` filho para chat contextual de seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/SidePaneTabOverview.tsx` | Menu popover pesquisável listando abas abertas e recentemente fechadas do painel lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/SidePaneTabTitleTooltip.tsx` | Tooltip com atraso de 1500 ms para títulos de aba, ocultado durante arraste. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/SidePaneTabTrigger.tsx` | Gatilho ordenável de aba lateral com menu de contexto, ícone e extração de diff. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/SubagentDirectorySidePane.tsx` | Painel lateral listando subagentes em execução e encerrados paginados da sessão pai. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/SubagentSessionSidePane.tsx` | Painel lateral somente leitura que embute `SessionPane` para transcrição de subagente. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowActorSessionSidePane.tsx` | Painel somente leitura de ator de workflow com gate síncrono de não iniciado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowArtifactSidePane.tsx` | Visualizador completo de artefato de workflow com seletor de versão, cópia e arquivo. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunArtifactsSection.tsx` | Seção colapsável de artefatos do workflow com destaque primário ou galeria adaptativa. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunDirectorySidePane.tsx` | Painel listando execuções de workflow ativas e encerradas via resumos de journal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunFillFrames.tsx` | Overlay SVG medido por `ResizeObserver` desenhando molduras de preenchimento na espinha. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunHoleParts.tsx` | Peças de indicador, espera e cabeçalho para lacunas preenchíveis na espinha do workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunPhaseList.tsx` | Lista vertical em espinha das fases do workflow, trilhos paralelos, elenco e perguntas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunPhasePills.tsx` | Fábrica de propriedades, ações de abertura e sufixos das pílulas de fase. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunProvenance.tsx` | Bloco somente leitura exibindo origem, argumentos ou alterações de configuração do workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunQuestionRow.tsx` | Linha somente leitura exibindo pergunta escalonada do workflow, contexto, espera e `qid`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunSectionToggle.tsx` | Botão compartilhado de cabeçalho colapsável para seções do painel de execução de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunSidePane.tsx` | Painel principal de detalhes da execução de workflow com controles, fases e artefatos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunSidePaneSections.tsx` | Cabeçalho de status/controles e seções terminais de resultado ou erro do workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowRunSpineParts.tsx` | Primitivas visuais da espinha: trilhos, junções SVG curvas, indicadores, avatares e rodadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowWorkspaceCard.tsx` | Cartão expansível de chamada do script no workspace com duração, status e prévia. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowWorkspaceCardBody.tsx` | Corpo sob demanda do cartão exibindo stdout/stderr, listas de busca ou diff colorido. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowWorkspacePeek.tsx` | Prévia das últimas linhas de stdout via `IntersectionObserver` sob cartões recolhidos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkflowWorkspaceSidePane.tsx` | Painel de logbook agrupando operações de workspace do workflow em capítulos por fase. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/WorkspaceShellLayout.tsx` | Layout principal React do shell: barra lateral, cabeçalho, chat, terminal e side pane. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/animatedSidePanePanelModel.ts` | Modelo de layout, launcher de abas e visibilidade de conteúdo pesado do side pane. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/sidePaneLayout.ts` | Constantes de largura padrão e cálculo de overflow das abas do side pane. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/sidePaneTabPresentation.ts` | Rótulos localizados, tipos e termos de busca das abas do side pane. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/sidePaneTabSearch.ts` | Normalização de consulta e ranqueamento para busca de abas no side pane. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/taskNavigationWorkspace.ts` | Ativa aba existente ou abre workspace local antes de navegar para tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/types.ts` | Tipos TypeScript de props do app-shell, criação de tarefas e conexão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useAnimatedResizablePanel.ts` | Hook React que anima expandir e colapsar de painel redimensionável via transição CSS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useAppChromeState.ts` | Hook React para estado da janela nativa desktop, controles e notificações de atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useTaskSidePaneMemoryBridge.ts` | Hook que persiste fonte Git e URLs de navegador por workspace no side pane. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useWorkflowRunPaneSettings.ts` | Hook de configuração de execução de workflow e substituição automática da aba ativa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useWorkspaceMainViewSettingsExit.ts` | Hook que restaura a visualização principal de chat ao sair das configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useWorkspaceSessionReload.ts` | Hooks com debounce e single-flight para reiniciar processo do workspace ou runtime da sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useWorkspaceShellLifecycle.ts` | Hook que limpa estado transitório na troca de workspace e libera pré-aquecimento ao desmontar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useWorkspaceShellZCodeState.ts` | Seletor Zustand shallow para estado da shell sem re-renderizar durante streaming de mensagens. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/useWorkspaceTaskNavigation.ts` | Hook de navegação com histórico estilo navegador entre tarefas, automações e loja de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/webRemoteNavigationLayout.ts` | Cálculos de altura e estado colapsado da navegação superior no controle remoto web. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/ArtifactPresetBody.tsx` | Despacha spec e itens de artifact predefinido entre chart, table, metrics e board. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/WorkflowArtifactBody.tsx` | Despacha conteúdo da aba de artifact por contentType com viewers sob demanda. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/WorkflowArtifactCards.tsx` | Cartões de metadados, abertura HTML no navegador e avisos de loading ou erro. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/WorkflowArtifactTilePreview.tsx` | Miniatura de preview de artifacts em cartões para texto, imagem, CSV e presets. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/artifactPresentation.tsx` | Regras compartilhadas de ícones, badges, tamanho, ordenação primária e rótulos de artifacts. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/ArtifactBoard.tsx` | Renderizador somente leitura de quadro Kanban por status em modos compacto e completo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/ArtifactChart.tsx` | Wrapper lazy com ErrorBoundary e skeleton para isolar inicialização do recharts. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/ArtifactChartView.tsx` | Gráficos linha, barra e dispersão em recharts com escala log e memoização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/ArtifactMetrics.tsx` | Grade de cartões de métricas exibindo o último valor não nulo por campo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/ArtifactTable.tsx` | Tabela leve com cabeçalho fixo, upsert por chave e limite de 200 linhas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/apply.ts` | Dobra determinística de eventos report em modelos para chart, table, metrics e board. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/index.ts` | Barrel público dos renderizadores, parsers e tipos de presets sem importar recharts. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/palette.ts` | Paleta de 6 séries via tokens CSS com traço e símbolo secundários. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/parts.tsx` | Componentes auxiliares de estado vazio, cabeçalho, rótulo com unidade e animação de entrada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflow-artifacts/presets/spec.ts` | Parser tolerante de specs de presets e extração de caminhos de campos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowRunActionRejection.ts` | Mapeia códigos de rejeição ACK de cancel/resume de workflow para chaves i18n. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowRunLaunchProvenance.ts` | Extrai proveniência e timestamp de lançamento direto de workflow das linhas de conversa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowRunPanel.ts` | Formata eventos de workflow e controla assinatura tardia de sessões de atores. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowRunQuestions.ts` | Formata rótulo de espera para perguntas escaladas em execuções de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowRunSpine.ts` | Calcula trilhos verticais e junções de ramificação para timeline de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowRunThrottle.ts` | Calcula chip de concorrência adaptativa e linhas de eventos de throttling de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowWorkspaceLogbook.ts` | Agrupa cartões de workspace em capítulos por fase e extrai prévias de saída. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workflowWorkspaceTranscript.ts` | Constrói modelo de cartões de ferramentas e formata métricas para transcript de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workspaceRpcTarget.ts` | Normaliza identidade de workspace e alvo de sessão remota para chamadas RPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/app-shell/workspaceShellWindowChrome.ts` | Define classes de borda e raio de janela por sistema operacional no shell. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/assets/channel-icons/index.ts` | Reexporta ícones PNG de canais de bots como Discord, Feishu e Telegram. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/botsUi.ts` | Define catálogo de provedores de bots corporativos, granularidade de resposta e resolução inicial. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserDesignFields.tsx` | Componentes de campo numérico com scrub, seletor de cor e alinhamento de texto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserDesignInspector.tsx` | Painel inspetor flutuante de propriedades CSS, texto e variáveis no modo design. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserDesignToolbar.tsx` | Barra de ferramentas do modo design com painel, variantes, slides e viewport. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserPermissionIcon.tsx` | Mapeia capacidades de permissão do navegador embutido para ícones Lucide reutilizáveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserSitePermissionsPage.tsx` | Página de configurações de permissões persistidas por origem no navegador embutido. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserSiteSettingsEntry.tsx` | Botão e popover de informações do site na barra de endereços do navegador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserUseSidePaneContent.tsx` | Contêiner de aba do navegador que preserva camada compositora durante capturas de tela. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserViewportSurface.tsx` | Superfície de renderização do webview com estados de erro, vazio e escala responsiva. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/BrowserViewportToolbar.tsx` | Barra de presets de dispositivo, dimensões editáveis e zoom do viewport responsivo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/EmbeddedBrowserPermissionPrompts.tsx` | Camada de prompts de permissão e diálogos de tela ou dispositivos por aba. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/HumanBrowserView.tsx` | Envolve UnifiedBrowserView persistindo preferências de viewport humano com debounce de escrita. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/ResponsiveBrowserResizeHandles.tsx` | Alças de borda e canto acessíveis por ponteiro e teclado para redimensionar viewport. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/ResponsiveBrowserViewport.tsx` | Moldura de viewport responsivo com arraste, ajuste automático Fit e compensação de zoom. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/UnifiedBrowserView.tsx` | Componente principal do navegador embutido com ciclo de vida de webview e CDP. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/browserDesignProperties.ts` | Funções puras de mapeamento CSS, chave de página e conversão de cores RGBA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/browserElementScreenshot.ts` | Captura recorte de elemento no webview após dois frames para ocultar destaque visual. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/browserPageExport.ts` | Exporta página do webview para PDF ou PNG sanitizando nome do arquivo sugerido. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/browserPermissionCapabilities.ts` | Catálogo de chaves, rótulos i18n e ícones de permissões por site. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/browserViewportZoom.ts` | Calcula escala Fit, escala de renderizador e compensação de zoom do guest webview. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserDesignMode.ts` | Hook controlador do modo design gerenciando seleção, chips de contexto, variáveis e undo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserDesignRuntime.ts` | Hook de ponte IPC e injeção de scripts do runtime de design. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserDesignSourceWriter.ts` | Hook de escrita atômica em HTML local, pilha undo/redo e filtro de autoescrita. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserFileLiveReload.ts` | Hook React para live reload de HTML e recursos locais em webview Electron | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserPageExport.ts` | Hook React para exportar página do webview Electron como PNG ou PDF | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserResizeOperationWarning.ts` | Hook React que exibe aviso ao redimensionar webview durante operação do agente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserScreenshotSurfaceReady.ts` | Hook React que valida dois frames estáveis do webview antes de capturar screenshot | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserScreenshotSurfaceRequest.ts` | Hook React que coordena eventos IPC prepare e release de screenshot do webview | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useBrowserUseOperationActive.ts` | Hook React que rastreia janela ativa temporizada de operação browser-use | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useDesktopZoomFactor.ts` | Hook React que lê e converte nível de zoom da janela Electron | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useEmbeddedBrowserWheelChain.ts` | Hook React que encadeia rolagem wheel no limite do webview para o canvas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/browser-use/useResponsiveBrowserViewportControl.ts` | Hook React que controla modo responsivo, dimensões e zoom do navegador embutido | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ChatCodingPlanMcpUsageMeter.tsx` | Componente React que exibe medidor de cota MCP no painel de uso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ChatModeSwitchControl.tsx` | Controle React da barra do compositor para alternar modo de execução e permissão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/CodingPlanContextUsage.tsx` | Painel React de cotas do Coding Plan com medidores e ações de reset | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/CodingPlanUsageHeaderAction.tsx` | Cabeçalho React de status de atualização e atalho para página de uso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/CodingPlanUsageNotice.tsx` | Banner React de aviso de indisponibilidade de cota com botão de atualização | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ComposerEffortHeading.tsx` | Cabeçalho React com rótulo animado e atalho de nível de esforço | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ComposerModelMenu.tsx` | Menu React do compositor com busca de modelos, provedores e slider de esforço | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ComposerProviderMenu.tsx` | Submenu React de seleção de provedor com hover geométrico e modo responsivo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ComposerTriggerTransition.tsx` | Wrapper Motion React para transição vertical de rótulos no gatilho do compositor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/RollingToolbarLabel.tsx` | Componente React que anima troca vertical de rótulos respeitando reduced-motion | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/StartPlanContextBalance.tsx` | Painel React de saldo por modelo do Start Plan com botão de upgrade | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/ThoughtLevelCycleControl.tsx` | Controle React para selecionar ou ciclar níveis de pensamento com barra de progresso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/codingPlanQuotaResetAutoPlay.ts` | Coordena reserva, validação de vigência, commit e liberação de animação de reset | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/codingPlanResetOpportunityBadge.ts` | Consolida contagem e expiração de oportunidades de reset de 5h e semanal | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/contextPanelAction.ts` | Fecha o painel de contexto antes de executar ação de navegação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/contextQuotaMeterGrid.ts` | Calcula classe CSS de grid de 1 a 3 colunas para medidores | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/contextQuotaResetOpportunityReminder.tsx` | Store e conteúdo React de lembrete inicial e urgente para reset de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/contextUsage.tsx` | Componente React do popover de uso de contexto, cache hit e cotas | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/display-help.ts` | Mapeia IDs i18n de modos GLM e cores CSS para gatilho de modo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/display.tsx` | Componentes React ConfigSelect, ChatApiRetryStatus e helpers de exibição da barra | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/modelSelection.ts` | Resolve rótulo e placeholder de seleção de modelo para gatilho da barra | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/thoughtLevelLabels.ts` | Tabela pura de mapeamento de valores de pensamento para chaves i18n | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/chat-input-toolbar/thoughtLevelOptions.ts` | Helpers de detecção de nível desligado, ciclo e rótulo de pensamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/command-center/CommandCenterDialog.tsx` | Diálogo React de busca unificada para comandos, conversas, arquivos e alterações recentes | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/command-center/commandCenterSearchHistory.ts` | Persistência em localStorage do histórico de buscas por workspace no Command Center | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ClientSceneLucideIcon.tsx` | Componente React que carrega dinamicamente ícones Lucide canônicos com fallback | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/EmbeddedWebsiteHeader.tsx` | Cabeçalho React de navegação com voltar, avançar, recarregar e fechar para site embutido | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ModelInputCapabilityBadge.tsx` | Badge React estático indicando suporte a entrada visual no modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/PluginIcon.tsx` | Componente React para ícone de plugin com fallback em erro de carregamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/TaskTitleOverflowText.tsx` | Texto React com efeito marquee via Web Animations após hover em títulos longos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/agent.tsx` | Componentes React para exibir instruções, ferramentas e schema de saída de agente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/artifact.tsx` | Contêiner React de artefato com cabeçalho, título, descrição, ações e conteúdo | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/attachments.tsx` | Lista, grade e pré-visualização React de anexos de imagem, vídeo, áudio e documentos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/audio-player.tsx` | Player de áudio React sobre media-chrome com controles de reprodução, busca e volume | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/canvas.tsx` | Wrapper ReactFlow com fundo e seleção para diagramas e fluxos interativos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/chain-of-thought.tsx` | Acordeão React colapsável para etapas de raciocínio, resultados de busca e imagens | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/chat-loading.tsx` | Indicador de carregamento com orbe SVG animado em Z e cronômetro de trabalho | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/checkpoint.tsx` | Marcador visual React de checkpoint na conversa com ícone, separador e botão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/code-block.tsx` | Bloco de código React com CodeViewer, renderização Mermaid, quebra de linha e cópia | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/commit.tsx` | Cartão colapsável React para exibir hash, autor, data relativa e arquivos de commit | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/confirmation.tsx` | Alerta React de aprovação de ferramenta exibindo pedido, confirmação ou rejeição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/connection.tsx` | Linha SVG Bézier animada para conexões em grafos do ReactFlow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/context.tsx` | HoverCard React de uso de contexto com anel SVG, barras e custo via tokenlens | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/controls.tsx` | Controles de zoom e enquadramento estilizados sobre Controls do ReactFlow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/conversation.tsx` | Contêiner de conversa com autoscroll instantâneo, estado vazio e exportação Markdown | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/diagram-preview-dialog.tsx` | Diálogo modal React para zoom, pan, pinça e ajuste de diagramas SVG | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/edge.tsx` | Arestas ReactFlow temporária tracejada e animada com marcador móvel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/environment-variables.tsx` | Painel React de variáveis de ambiente com máscara, alternância de visibilidade e cópia | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/file-tree.tsx` | Árvore de diretórios e arquivos React colapsável com seleção e ações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/image-preview-dialog.tsx` | Diálogo modal React de galeria de imagens e vídeos com download e navegação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/image-thumbnail-gallery.tsx` | Galeria responsiva em grade ou linha de miniaturas clicáveis de imagem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/image.tsx` | Componente img React simples para renderizar imagem gerada em base64 | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/inline-citation.tsx` | Citação inline React com badge de domínio, HoverCard e carrossel de fontes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/jsx-preview.tsx` | Pré-visualizador React via react-jsx-parser com fechamento de tags em streaming | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/markdown-blockquote.tsx` | Componente blockquote estilizado para renderização de citações em Markdown | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/markdown-image.tsx` | Renderizador React de imagens Markdown locais, de artefato e remotas com galeria | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/markdown-list.tsx` | Componentes ul, ol e li estilizados para listas em Markdown | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/markdown-table.tsx` | Scrollbar virtual, sombras de borda e modal de preview para tabelas Markdown | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/mermaid-block.tsx` | Renderizador SVG de diagramas Mermaid com normalização de cores CSS via canvas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/message.tsx` | Componentes de mensagem, branches e Streamdown com reveal e links de arquivo | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/mic-selector.tsx` | Seletor React de microfone usando navigator.mediaDevices, Popover e Command | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/model-selector.tsx` | Diálogo React de seleção de modelos com Command e logos de provedores | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/node.tsx` | Primitivas de nó em grafo React usando @xyflow/react e Card | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/open-in-chat.tsx` | Dropdown React para abrir prompt em ChatGPT, Claude, Cursor, Scira, T3 ou v0 | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/package-info.tsx` | Card React para exibir metadados de pacote, diff de versão e dependências | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/panel.tsx` | Wrapper estilizado sobre Panel de @xyflow/react para painéis em canvas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/persona.tsx` | Avatar animado Rive WebGL2 com estados de voz e detecção de tema | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/plan.tsx` | Card colapsável React para cabeçalho, descrição e conteúdo de planos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/prompt-input-actions.tsx` | Ações de menu do composer para anexar arquivos e capturar tela via getDisplayMedia | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/prompt-input-buttons.tsx` | Botões de ação, tooltip e envio ou parada do formulário PromptInput | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/prompt-input-primitives.tsx` | Wrappers React de Select, HoverCard, Tabs e Command para o composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/prompt-input-textarea.tsx` | Textarea com guarda IME, envio por Enter e colagem de arquivos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/prompt-input.tsx` | Provider, contextos e formulário de prompt com anexos e drag-and-drop | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/queue.tsx` | Lista colapsável React para fila de mensagens, anexos e tarefas com status | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/reasoning.tsx` | Bloco colapsável de pensamento com resumo em streaming, duração e auto-collapse | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/sandbox.tsx` | Container colapsável com abas e badge de status para execuções em sandbox | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/schema-display.tsx` | Visualizador recursivo React para endpoints HTTP, parâmetros, request e response schemas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/shimmer.tsx` | Componente React de texto com animação shimmer via gradiente e motion | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/snippet.tsx` | Componente React de snippet de código somente leitura com botão copiar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/sources.tsx` | Componente React colapsável para listar fontes citadas com links externos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/speech-input.tsx` | Botão React de ditado por voz via Web Speech API ou MediaRecorder | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/stack-trace.tsx` | Componente React colapsável para parsear e exibir stack traces clicáveis | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/streamdown-controls.ts` | Configuração compartilhada que desativa tela cheia em tabelas do Streamdown | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/suggestion.tsx` | Lista horizontal rolável de botões de sugestão rápida para chat | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/task.tsx` | Componente React colapsável para exibir subtarefas e arquivos relacionados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/terminal.tsx` | Visualizador React de saída de terminal com ANSI, cópia e auto-scroll | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/test-results.tsx` | Componentes React para resumo, progresso, suítes e falhas de testes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/tool.tsx` | Componente React colapsável para status, parâmetros e saída de chamadas de ferramenta | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/toolbar.tsx` | Barra de ferramentas inferior para nós do React Flow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/transcription.tsx` | Renderizador interativo de segmentos de transcrição sincronizado com tempo de áudio | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/voice-selector.tsx` | Diálogo pesquisável React para seleção e prévia de vozes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ai-elements/web-preview.tsx` | Componente React de pré-visualização web com barra URL, iframe e console | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/CloudContentDialog.tsx` | Diálogo React para conteúdo promocional em nuvem com herói e ações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/CloudDialogDescription.tsx` | Renderizador sanitizado de HTML, Markdown e texto para diálogos em nuvem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/CloudDialogHero.tsx` | Roteador de mídia e iframe sandboxed via postMessage para herói em nuvem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/CloudDialogMediaHero.tsx` | Componentes de imagem, vídeo e Lottie canvas com fallback para herói | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/cloudContentDialogTypes.ts` | Tipos TypeScript de payload e mensagens postMessage do diálogo em nuvem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/cloudDescriptionStyle.ts` | Sanitizador CSSOM baseado em lista branca para estilos inline em nuvem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/cloudLottieRuntime.ts` | Carregador fetch limitado a 2MB e validador estrutural de JSON Lottie | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/cloud-content-dialog/useCloudHeroEnvironment.ts` | Hook React que observa tema escuro, reduced-motion e visibilidade da página | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/coding-plan-quota-reset/CodingPlanQuotaResetAction.tsx` | Botão React para reset manual de cota com spinner, confirmação e confete | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/coding-plan-quota-reset/CodingPlanQuotaResetDialog.tsx` | Diálogo React de uso e confirmação de reset de cotas do plano | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/coding-plan-quota-reset/CodingPlanQuotaResetOpportunity.tsx` | Badge e gatilho com contagem regressiva para oportunidades de reset de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/coding-plan-quota-reset/CodingPlanQuotaResetStatus.tsx` | Conteúdo acessível de status em tooltip para reset automático de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/coding-plan-quota-reset/buildCodingPlanQuotaResetDialogConfig.ts` | Construtor de configuração de itens de reset de 5h e semanal | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/icons/dynamicWorkflowModeIcons.ts` | Ícones Lucide customizados para modos ligado, sob comando e desligado de workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/icons/windowIcons.ts` | Constante padrão de traço e ícones Lucide de maximizar e restaurar janela | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/lib/utils.ts` | Helper cn combinando clsx e tailwind-merge com tokens text-ui | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/manual-claim-plan/manualClaimFailureMessage.ts` | Mapeia códigos numéricos de erro de resgate de plano para chaves i18n | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/manual-claim-plan/manualClaimPlanStartUsing.ts` | Valida provedor e modelo executáveis antes de ativar plano recém-resgatado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/MarketingBanner.tsx` | Componente React de banner de marketing com imagem, vídeo ou bundle | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/MarketingDialogs.tsx` | Conector Zustand que renderiza diálogos de campanha e erro de marketing | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/MarketingFailureDialog.tsx` | Diálogo de alerta simples exibindo falha de resgate em texto puro | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/MarketingTouchProvider.tsx` | Provider React que orquestra polling, preparo de mídia e ações de marketing | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/marketingPopupAdapter.ts` | Adaptador de popup de marketing e verificador de conflito com modais abertos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/marketingResources.ts` | Pré-carrega imagens, vídeos e bundles interativos de campanhas com fallback | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/marketingTouchController.ts` | Máquina de estados Zustand para banners, popups, ações e ciclo de marketing | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/marketingTouchPoller.ts` | Poller serializado com backoff exponencial e pausa quando página fica oculta | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/useMarketingBannerVisible.ts` | Hook somente leitura via useSyncExternalStore para visibilidade do banner de marketing | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/marketing-touch/useMarketingTaskCompletionRefresh.ts` | Hook que dispara refresh de marketing na transição de tarefa concluída | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/DevicePlatformIcon.tsx` | Ícone SVG e rótulo de plataforma darwin, win32 ou linux para controle remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/ZCodeAppLogo.tsx` | Componente de imagem decorativa com logotipo da aplicação móvel ZCode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/bottom-sheet.tsx` | Gaveta inferior Radix Dialog estilizada para seletores na interface móvel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/contract.example.ts` | Exemplo mínimo de uso dos tipos de contrato de mobile-ui | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/contract.ts` | Contratos TypeScript públicos dos componentes de interface móvel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/index.ts` | Barrel file que reexporta componentes e contratos públicos de mobile-ui | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/mobile-ui/module.ts` | Manifesto de módulo gerenciado mobile-ui com entrypoints e dependências | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/GlmMonochromeIcon.tsx` | Ícone monocromático do GLM adaptado por filtro CSS ao tema claro/escuro | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/ZCodeAboutLogo.tsx` | Componentes SVG decorativos da marca e logotipo ZCode para tela Sobre | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/accordion.tsx` | Primitivo UI Accordion baseado em Radix com ícones de expandir/recolher | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/alert-dialog.tsx` | Primitivo UI AlertDialog baseado em Radix com overlay e botões de ação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/alert.tsx` | Componentes React Alert, título, descrição e ação com variantes CVA | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/avatar.tsx` | Primitivas React Avatar, imagem, fallback, badge e grupo com Radix | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/badge.tsx` | Componente React Badge com variantes visuais CVA e suporte asChild | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/button-group.tsx` | Grupo de botões React horizontal ou vertical com texto e separador | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/button.tsx` | Botão React com variantes CVA, tamanhos e transição restrita a cores | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/card.tsx` | Contêiner React Card com cabeçalho, título, descrição, ação e rodapé | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/carousel.tsx` | Carrossel React baseado em embla-carousel com atalhos de seta e i18n | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/chart.tsx` | Wrapper React para Recharts com temas CSS dinâmicos, tooltip e legenda | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/checkbox.tsx` | Checkbox React Radix com ícones de marcação, indeterminado e espessura configurável | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/code-viewer.tsx` | Visualizador de código Shadow DOM com Shiki, comentários e seleção multintervalo | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/collapsible.tsx` | Painel retrátil React Radix com animação de keyframes e isolamento CSS | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/command.tsx` | Paleta de comandos React baseada em cmdk com diálogo e filtro | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/context-menu.tsx` | Menu de contexto React Radix com submenus, separadores e itens destrutivos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/dialog.tsx` | Diálogo modal React Radix com overlay e proteção contra arrasto Electron | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/diff-viewer.tsx` | Visualizador de diff unificado e multifile via @pierre/diffs em Shadow DOM | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/dropdown-menu.tsx` | Menu suspenso React Radix com grupos, checkbox, rádio e submenus | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/flip-metric-value.tsx` | Exibição numérica animada dígito a dígito em 3D respeitando reduced-motion | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/floating-particles.tsx` | Canvas de partículas flutuantes a 30fps com cache de sprites offscreen | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/highlighted-lightweight-diff-preview.tsx` | Prévia leve de diff com syntax highlight assíncrono via Shiki | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/hover-card.tsx` | Cartão flutuante React Radix HoverCard com suporte a escopo customizado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/input-group.tsx` | Grupo de entrada React combinando input, textarea, addons e botões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/input.tsx` | Campo input React com variantes CVA de tamanho e encaminhamento de ref | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/kbd.tsx` | Componentes Kbd e KbdGroup para exibir atalhos de teclado estilizados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/label.tsx` | Rótulo React label estilizado com suporte a estado desabilitado do par | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/lightweight-diff-preview.tsx` | Renderizador leve de linhas de diff com numeração fixa e truncamento | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/pdf-viewer.tsx` | Visualizador PDF baseado em PDF.js com range requests, zoom e paginação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/popover.tsx` | Popover React Radix com portal, âncora, cabeçalho, título e descrição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/pptx-preview-viewer.tsx` | Visualizador de slides PPTX com miniaturas lazy, seleção de elementos e exportação PDF | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/pptx-selection-action-bar.tsx` | Barra flutuante de ação e comentário IA para elementos PPTX selecionados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/progress.tsx` | Barra de progresso React Radix com modo indeterminado e segmentos múltiplos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/radio-group.tsx` | Grupo e item de botão rádio React baseados em Radix | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/resizable.tsx` | Painéis redimensionáveis com persistência localStorage filtrando layouts colapsados zerados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/scroll-area.tsx` | Área de rolagem React Radix com viewport e barras customizáveis | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/scroll-fade-viewport.tsx` | Viewport rolável que aplica máscaras de gradiente conforme posição de rolagem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/select.tsx` | Seletor React Radix com itens simples e itens ricos descritivos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/separator.tsx` | Separador horizontal ou vertical React baseado em Radix Separator | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/smooth-metric-value.tsx` | Interpolador de métricas por frame EMA alimentando FlipMetricValue durante streaming | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/spinner.tsx` | Indicador giratório acessível com LoaderCircle e rótulo internacionalizado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/switch.tsx` | Interruptor alternável React Radix com dois tamanhos configuráveis | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/tabs.tsx` | Abas React Radix com variantes padrão e linha indicadora | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/textarea.tsx` | Campo textarea React com auto-dimensionamento CSS field-sizing-content | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/toast.tsx` | Gerenciador próprio de toasts em portal com deduplicação, âncora e progresso | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/components/ui/tooltip.tsx` | Reexporta Tooltip, TooltipContent, TooltipProvider e TooltipTrigger da UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/ui/usePdfZoomOverlay.ts` | Hook e helpers de âncora e overlay em canvas para zoom de PDF. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/instance-phases.ts` | Mapeia carimbos de fase em runtime para fases exibidas via phaseBinder. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/lane-name.ts` | Resolve nomes de exibição localizados e índices anônimos das raias do grafo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/name-pattern.ts` | Formata padrões interpolados de nome com reticências entre prefixo e sufixo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/participant-model.ts` | Seletores puros de participantes, fases implícitas e desdobramento por instância em execução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/phase-model.ts` | Seletores puros que agrupam etapas por fase e agregam seus estados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/phase-name.ts` | Resolve nomes localizados de fases e correspondência truncada em 128 caracteres. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/run-status-presentation.ts` | Define estilos de pontos, textos e motivos de parada de execução do fluxo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/run-status.ts` | Seletores de sobreposição de estado em tempo real e atores por raia. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/types.ts` | Tipos e constantes de raias, fases e seleção do grafo causal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-graph/use-now-ticker.ts` | Hook de relógio por intervalo ativo para atualizar contagens em segundos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-run-line/TaskWorkflowRunLines.tsx` | Renderiza linhas resumidas de execuções ativas e recentes na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-run-line/WorkflowRunRail.tsx` | Renderiza minitrilho de pontos e segmentos de fases na linha da barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowAgentFace.tsx` | Ícone SVG animado com expressão por estado e emblema de resultado do subagente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowAgentPill.tsx` | Pílula clicável de subagente ou área de trabalho com avatar, nome e estado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowArtifactIndex.tsx` | Lista em linhas de artefatos secundários com versão, detalhe e gatilho de expansão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowArtifactPill.tsx` | Pílula ou link de artefato publicado com ícone, título, detalhe e versão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowArtifactRow.tsx` | Linha destacada de artefato principal com quadro de pré-visualização, descrição e metadados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowArtifactStrip.tsx` | Faixa horizontal de até três pílulas de artefato com indicador de excedente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowArtifactTile.tsx` | Bloco de artefato com pré-visualização 16:10, glifo padrão de folha e legenda clicável. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowAskSettingsLines.tsx` | Controles inline editáveis de modelo e concorrência na janela de permissão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowAskSettingsParts.tsx` | Componentes de linha de limite, restauração e texto simples para janela de permissão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowCardChrome.tsx` | Cabeçalho, rodapé, indicador de estado e rótulos de tipo para cartões de fluxo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowCompletionArtifacts.tsx` | Organiza artefato principal e índice secundário no cartão de conclusão do fluxo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowCompletionCard.tsx` | Cartão de conclusão com artefatos e quatro métricas animadas de execução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowHoleParts.tsx` | Marcadores visuais e chips de lacunas aguardando preenchimento na linha do tempo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowMarchLight.tsx` | Gradiente SVG direcional sobre arestas ativas apontando para estações em execução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowMoreRow.tsx` | Linha resumida de excedentes do elenco com avatares empilhados e contagem de falhas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowRoll.tsx` | Grade expandida em duas colunas de participantes agrupados por estado de execução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowRosterParts.tsx` | Contadores numéricos e barra proporcional de estados para o elenco da fase. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowRunDigest.tsx` | Cartão principal de execução no chat com linha do tempo, ações e artefatos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowRunSettingsFields.tsx` | Campos controlados de seleção de modelo de subagente e limite de concorrência. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowRunSettingsPopover.tsx` | Popover para ajustar configurações de execução em curso e enviar comando de emenda. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowSaveFields.tsx` | Campos de nome, escopo, descrição e prévia de consequência para salvar fluxo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowSavePopover.tsx` | Popover de salvamento de fluxo com extração assistida e validação de colisão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowSettingsChangeRow.tsx` | Linha de histórico registrando ajustes de configuração aplicados entre execuções no chat. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowStationMeta.tsx` | Metadados de estação exibindo contagem de rodadas em loop e fração concluída. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowStreamChevrons.tsx` | Chevrons SVG indicadores de fluxo contínuo em trilhos e arcos da linha temporal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTimeline.tsx` | Componente principal da linha do tempo horizontal com rolagem, bordas e pílulas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTimelineArcs.tsx` | Camada SVG de arcos não adjacentes, setas, chevrons de fluxo e luzes ativas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTimelineFills.tsx` | Cabeçalhos e molduras SVG com máscara para regiões preenchidas de lacunas temporais. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTimelineLedge.tsx` | Scrollbar horizontal customizada da timeline com arraste de thumb sem propagar clique | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTimelineStation.tsx` | Componentes React de cabeça, linha e plataforma de estação na timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTimelineTracks.tsx` | Camada SVG de trilhos paralelos, curvas fork/merge, lâmpadas e linhas-guia da timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/WorkflowTruncatedNotice.tsx` | Aviso React exibindo contagem de passos mostrados versus total quando run trunca | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/draft-scan.ts` | Scanner regex de rascunho em streaming para preview inicial de fases na timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/roster-model.ts` | Particionamento e contagem de pílulas de atores com limiar de roster e não-listados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/stage-lamps.ts` | Regras puras de status das estações e cor de fluxo entre estágios paralelos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/station-observation.ts` | Observação pura de nós, rodadas, entradas e itens não-listados por estação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/subagent-model-label.ts` | Formatação legível de strings canônicas de modelo e nível de raciocínio de subagente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-bands.ts` | Dobramento de bandas paralelas e atribuição gulosa de faixas para arcos não-adjacentes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-cache.ts` | Cache WeakMap de dois níveis para compartilhar modelo da timeline entre componentes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-frames.ts` | Geometria SVG pura de molduras ao redor de preenchimentos dinâmicos de lacunas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-geometry.ts` | Constantes geométricas, offsets de terminais de arcos e layout vertical da timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-holes.ts` | Derivação de lacunas abertas, aguardando ou preenchidas e hierarquia aninhada na timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-ledge.ts` | Geometria pura de bordas colapsadas, máscara CSS em duas faixas e câmera | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-model.ts` | Transformador puro de grafo causal e projeção de execução em modelo de timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-pill-activity.ts` | Resumo de atividade atual e contagens de asks e reads de uma pílula | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/timeline-summary.ts` | Formatação localizada de detalhes de cabeçalho e rodapé de cards e painel workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/use-fill-growth.ts` | Hook React que anima deslizamento lateral quando preenchimento de lacuna insere estações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/use-timeline-viewport.ts` | Hook React que mede viewport de scroll e ResizeObserver da timeline sem re-renders | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/use-typewriter.ts` | Hook React de animação máquina de escrever para nomes de estações em rascunho | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/useWorkflowSettingsModelChoices.ts` | Hook React compartilhando catálogo de modelos e níveis de pensamento para subagentes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/workflow-face-motion.ts` | Loop imperativo de animação facial SVG via atributos DOM sem re-renderizar React | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/workflowAskSettings.ts` | Regras puras de ajuste de modelo e concorrência na janela de confirmação workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/workflowRunSave.ts` | Validação de nome e geração de prompt para destilar e salvar workflow executado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/workflowRunSettings.ts` | Regras puras de elegibilidade, rascunho, diffs e rejeições do popover de configuração | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/components/workflow-timeline/workflowSettingsChange.ts` | Formatação de segmentos de alteração de configuração e linhas de proveniência no painel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/ComposerEditBar.tsx` | Barra React no topo do composer indicando edição ativa, rewind e cancelamento | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/contract.example.ts` | Exemplo de contrato exercitando escopo de edição isolado do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/contract.ts` | Tipos e helpers de chave e escopo para modo de edição no composer | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/editorIdentity.ts` | Identidade única de aba via Web Locks API para evitar colisão de editorId | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/index.ts` | Barrel de exportações públicas do módulo composer-edit-mode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/module.ts` | Manifesto de governança arquitetural do módulo composer-edit-mode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/queueConfigApply.ts` | Planejamento e confirmação para propagar modelo e modo editados a itens na fila | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/store.ts` | Store Zustand em memória para sessões ativas de edição por conversa | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/composer-edit-mode/useComposerEditMode.ts` | Hook React coordenando escopo de edição, travas na fila, previews e auto-liberação | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/composer-toolbar-layout/contract.example.ts` | Exemplo de contrato chamando ajuste de layout da barra do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/composer-toolbar-layout/contract.ts` | Tipos de contrato para ajuste de largura da toolbar do composer | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/composer-toolbar-layout/module.ts` | Manifesto de governança arquitetural do módulo composer-toolbar-layout | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/ConversationShareExpiryPicker.tsx` | Seletor React de TTL para compartilhamento validando opções oferecidas pelo servidor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/ConversationSharePopover.tsx` | Popover Radix virtualmente ancorado para fluxo e seleção de compartilhamento de conversa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/ConversationSharePreflightStatus.tsx` | Componente React memoizado exibindo bloqueios, avisos e ações de pré-checagem de share | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/SettingsShareManagement.tsx` | Painel React de configurações para listar, revogar, restaurar e excluir links compartilhados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/contract.example.ts` | Exemplo de contrato iniciando requisição cancelável de pré-checagem de share | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/contract.ts` | Contratos TypeScript para estado de pré-checagem e popover de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/conversationSharePopoverActions.ts` | Ações Zustand para seleção por productTurnId e edição transacional de escopo de share | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/conversationSharePreflightCache.ts` | Agrega orçamento de artefatos e deduplica problemas no cache de pré-checagem de compartilhamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/conversationSharePreflightRequest.ts` | Agenda requisição RPC de pré-checagem com debounce e cancelamento por geração ativa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/conversationSharePreflightResponse.ts` | Trata respostas e falhas de pré-checagem de compartilhamento atualizando cache por fingerprint. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/index.ts` | Reexporta tipos públicos do módulo de interação de compartilhamento de conversa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-share-interaction/module.ts` | Manifesto de governança arquitetural e pontos de entrada de conversation-share-interaction. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-user-input-presentation/contract.example.ts` | Exemplo tipado de entrada para o componente de balão de mensagem do usuário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-user-input-presentation/contract.ts` | Define contrato de props derivado de ConversationUserInputBubble para apresentação de entrada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-user-input-presentation/module.ts` | Manifesto de módulo de governança para apresentação de mensagens do usuário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/PluginAddMenu.tsx` | Menu dropdown React para criar plugin via assistente ou adicionar marketplace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/contract.example.ts` | Exemplo de uso do resolvedor de alvo de workspace fora de projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/contract.ts` | Contratos de tipos e portas para resolução de workspace de conversa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/index.ts` | Reexporta função e contratos do módulo conversation-workspace-target. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/module.ts` | Manifesto de governança arquitetural e entrypoints de conversation-workspace-target. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/purpose.ts` | Identifica se o alvo é um workspace remoto sem projeto vinculado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/resolve.ts` | Resolve workspace local sem projeto e bloqueia desvinculação em projetos remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/sourceIdentity.ts` | Resolve sourceServerId de aba a partir da identidade ou histórico legado inequívoco. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/usePluginCreator.ts` | Hook React que carrega prefill do criador de plugins para o workspace focado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/conversation-workspace-target/workbenchTarget.ts` | Resolve o workspace alvo de nova tarefa conforme grupo ou painel focado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/cua-permission/CuaPermissionObservationAttachment.tsx` | Componente reativo que solicita permissões CUA, abre onboarding do SO e reinicia helper. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/app/categories.ts` | Registra adaptadores de categorias de sincronização remota e hooks de invalidação pós-envio. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/app/marketplacePluginSync.ts` | Orquestra exportação, espelhamento, instalação, cancelamento por item e telemetria de plugins marketplace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/app/useDataSyncDialog.ts` | Hook controlador do diálogo de sincronização com cache de hash e lotes ordenados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/app/useDataSyncProviders.ts` | Hook que consulta provedores locais e estado da lane de provisionamento remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/contract.example.ts` | Exemplo de construção de props padrão para DataSyncDialog. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/contract.ts` | Define contratos de tipos, categorias e props do módulo data-sync. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/domain/compare.ts` | Funções puras de comparação, detecção de dependências e agrupamento hierárquico em lotes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/domain/entry.ts` | Valida alvos SSH/WSL/Docker e extrai sourceServerId para exibir entradas de sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/domain/marketplacePlugins.ts` | Projeta plugins de usuário e planos de origem marketplace para sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/domain/providers.ts` | Mascara chaves de API e projeta linhas e estados de provisionamento de provedores. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/index.ts` | Exporta componentes, hooks, auxiliares de entrada e contratos públicos de data-sync. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/module.ts` | Manifesto de governança arquitetural e camadas do módulo data-sync. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncDialog.tsx` | Diálogo modal principal de sincronização remota com visão geral, categorias e seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncDialogContainer.tsx` | Conecta DataSyncDialog ao attachment de configurações do servidor remoto e grava resultado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncDialogFooter.tsx` | Barra de rodapé do diálogo de sincronização com resumo de seleção e ações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncDialogProvider.tsx` | Provedor em nível de janela que preserva o diálogo de sincronização entre navegações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncEntry.tsx` | Hook e menus de entrada para abrir sincronização de skills, MCP e plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncMinimizedProgress.tsx` | Portal flutuante de progresso minimizado e botão de minimizar do diálogo de sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncProvidersPanel.tsx` | Painel somente leitura de provedores locais e status de auto-sincronização com retry. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/DataSyncSection.tsx` | Seção de configurações listando dispositivos remotos pareados, estado de conexão e última sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/data-sync/ui/settingsEntry.ts` | Helpers e hook para exibir botão e contexto remoto nas páginas de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/embeddedBrowserHelpers.ts` | Auxiliares do navegador embutido para proteção de webview, erros de certificado e URLs. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/ExtensionViewsProvider.tsx` | Provedor React que atende pedidos de abrir vista, rascunho e notificações de extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/extensionViewPage.ts` | Gerencia ciclo de vida de página webview de extensão via AppBridge MCP. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/extensionViewsContext.ts` | Contextos React para abrir vistas e logs de extensões na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useComposerMentionSlot.ts` | Hook de menções de extensões no compositor com descarte por número de sequência. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useExtensionGrants.ts` | Hooks de autorização, revogação, confirmação de ativação e auditoria recente de extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useExtensionLogs.ts` | Hook React que retém e projeta entradas de log de extensões do store. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useExtensionMentionGroups.ts` | Adapta grupos de menções de extensões para o formato do painel de menções. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useExtensionSlots.ts` | Hooks adaptadores para status do compositor, lançador e recarga do host de extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useExtensionWorkbench.ts` | Registra e cancela registro de painel ativo da bancada junto às extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useFileViewerRouter.ts` | Roteador de visualizador de arquivos por extensões com log deduplicado de conflitos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useNavPrimarySlot.ts` | Hook para itens de navegação primária de extensões abrindo vistas ou surfaces MCP. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/adapters/useOpenSlotSurface.ts` | Hook que abre superfície MCP App em sessão focada ou rascunho pendente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/app/extensionGrantsStore.ts` | Store Zustand com contagem de referências para snapshots monotônicos de concessões de extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/app/extensionLogsStore.ts` | Store Zustand de logs de extensões com preenchimento de lacunas por sequência. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/app/extensionSlotsStore.ts` | Store Zustand com contagem de referências para tabela estática, snapshots e status de extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/app/workbenchReporter.ts` | Agrega relatórios dos painéis em microtask e envia estado de sessões ao host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/ComposerStatusSlot.tsx` | Componente React que renderiza itens do slot composer.status na barra do editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/ExtensionLauncherSection.tsx` | Seção de extensões na tela inicial com ativações pendentes, permissões, logs e erros. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/ExtensionLogsPane.tsx` | Aba de logs de extensões com filtros por origem/nível, auto-rolagem, cópia e limpeza. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/ExtensionMentionOptionContent.tsx` | Item de opção React para menções de extensão no menu do compositor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/ExtensionPermissionsSection.tsx` | Seção de detalhes do plugin para conceder/revogar permissões, notificações e auditoria recente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/ExtensionViewPane.tsx` | Painel de aba de visualização de extensão com ciclo de vida por escopo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/NavPrimarySlot.tsx` | Slot da navegação principal lateral para abrir views ou surfaces de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/components/extensionIcons.ts` | Lista branca de ícones Lucide permitidos para itens declarados por extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/contract.example.ts` | Exemplo tipado de props para o slot ComposerStatusSlotProps. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/contract.ts` | Contratos TypeScript dos slots de extensão, modelos, abas laterais e relatórios. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/domain/logSelectors.ts` | Seletores puros para mesclar, filtrar por origem/nível e formatar logs de extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/domain/slotSelectors.ts` | Seletores puros que mesclam tabela estática, status e valores dinâmicos por escopo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/domain/workbenchReport.ts` | Função pura que consolida relatórios de painéis em lista ordenada de sessões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/index.ts` | Ponto de entrada público que reexporta contratos, hooks e componentes de extension-slots. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/extension-slots/module.ts` | Manifesto de módulo de governança arquitetural para extension-slots. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeatureRequestDialog.tsx` | Diálogo React para envio de solicitações de recursos com acompanhamento de progresso. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackBackgroundUploadIndicator.tsx` | Indicador flutuante de envios de feedback em segundo plano com pausa e abertura. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackCenter.tsx` | Diálogo principal da central de feedback com abas de envio e tickets. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackHost.tsx` | Reexporta FeedbackCenter como FeedbackHost. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackProcessView.tsx` | Visão detalhada do andamento do ticket com linha do tempo e respostas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackScreenshotPicker.tsx` | Seletor de capturas de tela com arrastar-e-soltar, miniaturas e diálogo de visualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackSubmitForm.tsx` | Formulário React de envio de feedback com anexos, logs e restauração de job. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackSubmitProgressView.tsx` | Barra de progresso reutilizável para estados indeterminados e porcentagens de envio de feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackSubmitSections.tsx` | Subcomponentes de formulário para descrição, contato, alternador de logs e rodapé. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/FeedbackSupplementComposer.tsx` | Compositor de comentários e anexos adicionais para tickets de feedback existentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/TicketDetail.tsx` | Visão de detalhes do ticket com cópia de ID, progresso, anexos e respostas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/TicketsView.tsx` | Lista de tickets enviados pelo usuário com carregamento, atualização e cópia de ID. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackBadges.tsx` | Marcador de campo obrigatório, indicador de status e alerta de erro de feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackContactPreference.ts` | Utilitários para ler, salvar e limpar contato de feedback no localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackFramework.ts` | Retorna o identificador padrão de framework para tickets de feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackIcons.tsx` | Ícones SVG inline para categorias de feedback: bug, dúvida, ideia e desempenho. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackMeta.ts` | Metadados visuais e chaves i18n para tipos, severidades, módulos e status de tickets. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackProgress.tsx` | Componente de barra de progresso em quatro etapas para o fluxo do ticket. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackScreenshotDraft.ts` | Captura imagem da janela via serviço de plataforma para rascunho de feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackStore.ts` | Store Zustand que controla abertura dos diálogos, abas, rascunhos e ticket selecionado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackSubmissionCopy.ts` | Hook React que memoriza textos localizados da máquina de estados de envio. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackSubmissionJob.ts` | Máquina de estados de envio em segundo plano com criação, anexos e upload de logs. | `packages/coding-agent/src/core/bug-report-upload.ts` | equivalente parcial |
| `packages/ui/src/feedback/feedbackSubmitDescription.ts` | Gera título e descrição estruturada com modelo redigido para tickets de feedback. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/ui/src/feedback/feedbackSubmitModelContext.ts` | Extrai modelo atual e prévia de opções de configuração do agente. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/ui/src/feedback/feedbackSubmitSubmission.ts` | Coleta snapshot de dispositivo e inicia job simplificado de envio de feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackTimeline.tsx` | Mescla eventos e comentários de ticket em linha do tempo cronológica com anexos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackTimelineSummary.ts` | Mapeia resumos de eventos de sistema persistidos para chaves de tradução do usuário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/feedback/feedbackUserView.ts` | Formata tempo relativo, dicas de status, comentários visíveis e descrição ao usuário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/ArtifactOpenAsFileButton.tsx` | Botão dividido para materializar artefato de workflow como arquivo local e abrir/salvar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/DefaultFileApplicationLabel.tsx` | Exibe ícone e nome do aplicativo padrão associado ou ação neutra. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/FileApplicationChoices.tsx` | Renderiza até três aplicativos diretos e submenu para os restantes do sistema. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/FileApplicationIcon.tsx` | Exibe ícone do aplicativo com fallback para AppWindow quando falha o carregamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/FileApplicationSubmenu.tsx` | Submenu rolável de aplicativos do sistema com altura fixa para seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/FileSaveAsMenuItem.tsx` | Item de menu para salvar cópia de arquivo via serviço de plataforma. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/contract.example.ts` | Exemplo tipado ilustrando que fileService satisfaz o contrato FileCopySource. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/contract.ts` | Define a interface FileCopySource com stat e leitura por intervalo de bytes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/fileCopy.ts` | Retorna chave i18n de salvamento ou download conforme suporte local de arquivos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/index.ts` | Reexporta componentes, hooks e helpers do menu de ações de arquivo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/module.ts` | Declara manifesto do módulo ui-file-menu para governança de dependências. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/file-menu/useFileApplications.ts` | Hook React que lista e abre arquivos locais com aplicativos associados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/adapters/page.ts` | Adaptador GenUI com AppBridge MCP, sincronização de estado, follow-ups e tweaks. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/adapters/retainedPage.ts` | Gerencia ciclo de vida, interseção de viewport e suspensão de páginas GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/adapters/theme.ts` | Extrai variáveis CSS do tema e projeta contexto de estilo GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/app/tweaks.ts` | Registro de controles tweak GenUI com validação de geração e callbacks únicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/components/GenUiCard.tsx` | Cartão React GenUI com barra de ações, preview expandido e confirmação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/components/GenUiMessageResponse.tsx` | Renderiza resposta do assistente intercalando texto markdown e cartões GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/components/TweakPanel.tsx` | Painel de controles visuais para ajustar parâmetros e submeter tweaks GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/contract.example.ts` | Exemplo de uso dos tipos e helpers de caminho do contrato GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/contract.ts` | Define tipos de contrato, snapshot inicial e interface de página GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/domain/references.ts` | Extrai e valida diretivas visualize e delimitadores Unicode durante streaming. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/domain/sourceFiles.ts` | Coleta e normaliza caminhos de arquivos HTML referenciados por GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/host.ts` | Exporta fábrica e gerenciador retido de páginas GenUI para o host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/index.ts` | Entrypoint público do módulo gen-ui na interface React. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/gen-ui/module.ts` | Manifesto do módulo gen-ui declarando dependências e entrypoints públicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-action-menu/commitConversationContext.ts` | Seleciona e trunca mensagens visíveis da conversa para gerar mensagens de commit. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-action-menu/currentSessionFileScope.ts` | Filtra arquivos do preview de commit pelo escopo modificado na sessão atual. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-action-menu/display.ts` | Resolve visibilidade e ação primária entre commit e push no menu Git. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-branch-switcher/GitBranchDialogs.tsx` | Diálogos React para criação de branch e commit assistido antes da troca. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-branch-switcher/display.ts` | Funções puras de contagem, busca, mensagens e preview do seletor de branch. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-branch-switcher/switchAssist.ts` | Agrega alterações Git e identidade do autor para troca assistida de branch. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-graph/GitGraphCommitDetail.tsx` | Exibe painel de detalhes do commit expandido no grafo Git. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-graph/GitGraphDialog.tsx` | Modal React com paginação, refresh e controle de geração para o grafo Git. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-graph/GitGraphDisplay.tsx` | Helpers de formatação para hash curto, ícones de refs e data de commit. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-graph/GitGraphPane.tsx` | Renderiza tabela e grafo SVG interativo de commits com rolagem infinita. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-graph/layout.ts` | Converte modelo do grafo Git em coordenadas, curvas SVG e dimensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/git-graph/layoutAlgorithm.ts` | Calcula raias, conexões de merge e reuso de cores do grafo Git. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/global-notice/GlobalNoticeSurface.tsx` | Renderiza notificação global ativa na lateral e agenda reavaliação ao expirar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/global-notice/globalNoticeStore.ts` | Store de notificações globais com cooldown e fallback em memória sem localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/HighspeedActivationVisual.tsx` | Camada visual de difusão em canvas e partículas na ativação Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/HighspeedModelIndicator.tsx` | Indicador animado do modelo Highspeed no composer com tooltip do original. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/HighspeedShareNoticeCard.tsx` | Cartão lateral e diálogo animado para compartilhar ganhos de velocidade Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedConversationRows.ts` | Memoiza índices de expiração e comandos Highspeed por partição de linhas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedFooterExpiryClock.ts` | Timer de expiração do rodapé Highspeed compensado por visibilidade e foco. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedOutputFooter.ts` | Marca último turno por cardId expirado e agrega métricas para o rodapé. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedSavedTime.ts` | Calcula tempo economizado pelo Highspeed separando duração de modelo e ferramentas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedSend.ts` | Monta override de execução Highspeed e lê regularTps dentro de orçamento curto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedShare.ts` | Valida elegibilidade de compartilhamento Highspeed, gera imagem PNG e copia texto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedShareDiagnostics.ts` | Diagnostica bloqueios e cartões expirados pendentes de auto-share Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedTime.ts` | Formata tempo restante de expiração do cartão Highspeed em HH:MM:SS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedToastClaims.ts` | Claims em memória para deduplicar toasts de fallback e invalidações Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedTurnHydration.ts` | Mescla metadados Highspeed do transcript sem sobrescrever métricas completas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/highspeedTurnStore.ts` | Store de turnos Highspeed, TPS por cartão e seleção de auto-share. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/highspeed/useHighspeedComposerEntrance.ts` | Trava modo de animação de entrada por cardId no composer Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/RemoteProjectPresentationContext.tsx` | Contexto React expondo estado de reconexão e erros de projetos remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/clientScenesVisibilityRecovery.ts` | Coordena revalidação única por authority ao retomar visibilidade da janela. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/index.ts` | Barrel export dos hooks React de serviços, plataforma, arquivos, terminal e Git. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useAlertDialog.ts` | Hook que expõe requestAlert da store de diálogos de alerta. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useAppKeyboard.ts` | Despacha atalhos configuráveis em window keydown capture protegendo campos editáveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useAppPanels.ts` | Controla abas do painel lateral, browser embutido, terminal e limpeza ao arquivar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useAutomationProjectOptions.ts` | Lista projetos locais virtuais para selecao de automacoes via projectService e broadcast | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBackgroundBashOutput.ts` | Faz polling da saida de bash em background com pausa e retomada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBotBoundGroups.ts` | Gerencia grupos vinculados a bots e valida autorizacao apos alternancia | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBotGroupMemberNames.ts` | Atualiza nomes de membros de grupo de bot por foco e polling | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBotGroupTask.ts` | Sincroniza contexto de tarefa em grupo de bot com reenvio e reconciliacao | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBotPrivateDeliveryRetry.ts` | Reenvia entregas privadas com falha de bot usando guarda de geracao | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBrowserSitePermissions.ts` | Le e altera permissoes por origem do navegador embutido com fila unica | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useBuiltinAgentCli.ts` | Simula progresso de instalacao e desinstalacao de CLI embutida antes de salvar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCancelPendingRemoteConnection.ts` | Cancela solicitacao pendente de conexao remota na plataforma desktop | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useClaudeSessionMigration.ts` | Escaneia e importa sessoes locais do Claude via RPC com filtros | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useClientScenesResource.ts` | Busca cenas de cliente via SWR com revalidacao ao reexibir janela | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCodingPlanEntryPlanList.ts` | Consulta planos pessoais e corporativos assinados para telemetria de compra | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCodingPlanQuotaResetUi.ts` | Coordena polling, uso idempotente e animacao de reset de cota do plano | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCommands.ts` | Encapsula store de comandos por host com checagem de workspace e authority | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useComposerConnectionSwitch.ts` | Alterna conexao de familia de provedor no composer e aguarda sincronizacao | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useConfirmDialog.ts` | Expoe dialogo de confirmacao e confirmacao abortavel para modo yolo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCredentials.ts` | Fornece recuperacao de store corrompido, CRUD de credenciais e token OAuth | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCuaComposerEntry.ts` | Orquestra visibilidade e bloqueio do botao CUA no composer sem iniciar helper | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useCuaPermissionStatus.ts` | Assina status de permissoes CUA no macOS atualizando no mount e foco | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useDesktopUpdateMenu.ts` | Sincroniza estado de atualizacao automatica e dispara verificacao no menu desktop | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useDeveloperToolsVisibility.ts` | Observa preferencia de ferramentas de desenvolvedor no localStorage por evento e polling | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useDynamicWorkflowAvailability.ts` | Le disponibilidade de workflow dinamico e serializa sincronizacao do modo do usuario | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useEnsureWorkspaceMcpLoaded.ts` | Carrega catalogo MCP do workspace na store apenas apos rpcReady | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useFileContextActions.ts` | Copia caminhos e revela arquivos no gerenciador local ou Explorer via WSL | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useFileService.ts` | Le conteudo de diretorio via fileService com estado de loading e erro | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useFileWatcherService.ts` | Estende leitura de diretorio com watch e unwatch automaticos de alteracoes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useGenUi.ts` | Adquire pagina GenUI em sandbox e libera ao excluir a tarefa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useGitActions.ts` | Fornece stubs com toast de placeholder para acoes do painel Git | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useGitAutoRefresh.ts` | Observa caminhos Git do workspace com debounce de 60s para atualizar status | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useGitBranchSwitcher.ts` | Gerencia troca, criacao e fluxo de commit assistido para branches Git | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useGitRepository.ts` | Consolida status, diferencas e comparacao de branch via gitService.refresh unico | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useGlobalTaskList.ts` | Consulta lista global de tarefas estabilizando referencias para evitar re-renderizacao | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useImageFilePreview.ts` | Resolve links de imagem e carrega preview base64 pelo host do workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useInterfaceMode.ts` | Retorna booleano indicando se interfaceMode na store esta em office | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useModelProviders.ts` | Gerencia provedores pessoais, ordenacao e teste de conectividade usando cwd local | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useModelSelectionView.ts` | Assina catalogo de modelos por owner com guarda de revisao e retentativas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useModelTrajectory.ts` | Carrega trajetoria model-io da tarefa pelo zcodeTaskService com controle de versao | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useModelTrajectoryOpenBridge.ts` | Consome pedidos da store para abrir aba de trajetoria no workspace correspondente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useOAuth.ts` | Hook React para fluxo de login OAuth, listagem de provedores e polling | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useOffPeakEligibility.ts` | Hook React que sincroniza elegibilidade de tarefas em horário reduzido via store | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useOffPeakTaskNotifications.ts` | Hook React que consulta tarefas fora de pico e notifica transições terminais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useOnboardingRecordService.ts` | Hook React opcional para acessar o serviço de registro de onboarding | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/usePlanIdentitySnapshot.ts` | Hook React que resolve snapshot de identidade de plano a partir de entitlements | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/usePlatform.tsx` | Contexto React e hooks utilitários para acesso ao serviço de plataforma nativo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/usePluginReferenceCatalog.ts` | Hook React que busca catálogo de plugins por sessão ou workspace com deduplicação | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/usePluginStoreOrder.ts` | Hook React que carrega a ordenação da loja de plugins via clientConfigService | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/usePlugins.ts` | Hook React para gerenciar marketplaces, instalação e ativação de plugins no workspace | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/usePptxFileWatch.ts` | Hook React que observa diretório do arquivo PPTX para recarregar sua pré-visualização | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/usePreviewViewerLabels.ts` | Hooks React que memorizam rótulos internacionalizados para visualizadores de PDF e PPTX | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useProviderSettingsView.ts` | Hooks React para ler configurações de provedores com controle monotônico de revisão | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useRemoteConnectionEntryVisibility.ts` | Hook React que retorna visibilidade irrestrita para entrada de conexão remota SSH | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useRemoteConnectionForm.ts` | Hook React de formulário para conexões remotas SSH, WSL, Docker e servidor local | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useRemoteConnectionLogs.ts` | Hook React que assina logs de conexão remota e deduplica progresso de transferência | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useRemoteConnectionProfileEditor.ts` | Hook React para abrir editor de perfil remoto consultando snapshot autoritativo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useResolvedRemoteWorkspaceSessionId.ts` | Hook React que resolve o ID de sessão remota associado a um workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useRunningBackgroundTaskElapsedClock.ts` | Hook React com relógio de 1 segundo ativo enquanto houver tarefas em execução | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useServices.tsx` | Contexto React que fornece accessor de serviços, namespace do composer e terminalOwnerId | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSessionDebug.ts` | Hook React que consulta periodicamente snapshot de depuração de sessão e rede | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSessionSubagents.ts` | Hook React com paginação por cursor para listar subagentes encerrados da sessão | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useSettingService.ts` | Hooks React para ler, atualizar com CAS e sincronizar preferências via settingService | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useSettingsSync.ts` | Hook React de descoberta, seleção e importação de configurações no assistente de onboarding | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSkills.ts` | Hook React que carrega catálogo de habilidades do composer por sessão ou workspace | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useSlashCommands.ts` | Hook React seletor que retorna comandos barra disponíveis para o workspace atual | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useSourceServerDisplayNames.ts` | Hook React via useSyncExternalStore para nomes de exibição dos servidores remotos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSourceServerManagementSnapshot.ts` | Hook React que assina snapshots de gerenciamento de servidores remotos por geração | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSourceServerOperationLogs.ts` | Hook React que busca e valida via Zod logs recentes de servidores remotos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSourceServerStatuses.ts` | Hooks React via useSyncExternalStore para status agregados e entradas de apresentação de dispositivos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useStableAccountAccess.ts` | Hook React que estabiliza referência de objeto accountAccess por comparação JSON | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useStartPlanEntitlement.ts` | Hook React auxiliar que consulta entitlement do plano inicial para um provedor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useStartPlanRecommendation.ts` | Hook React que exibe diálogo de recomendação do plano inicial antes da submissão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useSubagents.ts` | Hook React que gerencia lista e habilitação de subagentes por workspace e provedor | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useSystemService.ts` | Hooks React para obter informações do sistema e sondar conectividade de intranet | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTabPersistence.ts` | Hook React que restaura abas na montagem e persiste alterações com debounce | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTaskInteractionAutoResolutionSnooze.ts` | Hook React que envia comando v4 de pausa de autoresolução ao host correto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTaskNativeSessionLogFile.ts` | Hook React que resolve caminho do log nativo da sessão via zcodeTaskService | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTaskNotifications.ts` | Hooks React que disparam notificações de plataforma para tarefas terminais e interações pendentes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTaskSessionFilePath.ts` | Hook React que consulta caminho persistido do snapshot da tarefa via RPC | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTerminalService.ts` | Hook React que cria, escreve, redimensiona e descarta instância de terminal via RPC | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useTextSelection.ts` | Hook React que rastreia seleção de texto e reposicionamento em scroll ou resize | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useTokenRefresh.ts` | Hook React para atualização de token OAuth e limpeza de credenciais armazenadas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useToolPresentationHostCapabilities.ts` | Hook React que monta capacidades de host para renderização de blocos de ferramentas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useUsageEntitlement.ts` | Hook React de entitlement de assinatura com deduplicação, cache TTL e timeout | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useUsageStats.ts` | Hooks React para estatísticas locais, de monitoramento e de uso de plano | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useVulnerabilityReportUrl.ts` | Hook React que lê URL de relato de vulnerabilidade quando menu Ajuda abre | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWebElementPicker.ts` | Hook React que injeta seletor de elementos web e envia contexto ao chat | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWebRemoteControlStatus.ts` | Hook React que sincroniza status de controle remoto web via eventos e polling | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWebRemoteControlTaskOpen.ts` | Função auxiliar para abrir tarefa selecionada ou trocar workspace no controle remoto web | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowRunArtifactBytes.ts` | Hook React que lê bytes de artefato em blocos base64 e gera Blob/objectUrl | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowRunArtifactData.ts` | Hook React que drena incrementalmente itens de relatório por cursor afterSequence de artefatos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowRunArtifacts.ts` | Hook React que mescla resumo vivo de artefatos com metadados completos do journal | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowRunJournalSummaries.ts` | Hook React que lista resumos de workflow com cache por sessão e fallback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowRunNodeResult.ts` | Hook React que busca e cacheia resultado de nó de workflow finalizado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowRunWorkspace.ts` | Hook React que carrega nós do transcript de workflow com debounce de 250ms. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkflowSubagentModelProviderName.ts` | Hook React que resolve nome legível do provedor ignorando UUIDs. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkspaceActiveTaskState.ts` | Hook React que estabiliza metadados da tarefa ativa via índice do host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkspaceHomePath.ts` | Hook React com cache do diretório home por workspace e sessão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkspaceOpenInEditorTarget.ts` | Hook React que resolve alvo remoto SSH ou WSL para abrir no editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkspacePrepare.ts` | Reexporta helper de preparação de workspace para entrada isolada em testes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkspaceProviderConfigFile.ts` | Hook React que consulta caminho e existência do arquivo de configuração do provedor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useWorkspaceServices.tsx` | Resolve serviços locais ou remotos com proxy de desconexão e estado de conexão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useZCodeAgentService.ts` | Hook React que retorna zcodeAgentService resolvido para o workspace informado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useZCodeConfig.ts` | Hook React que lê opções de configuração da barra para tarefa ou workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useZCodeSessionService.ts` | Hook React que retorna zcodeSessionService resolvido para o workspace informado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/useZCodeTaskService.ts` | Proxy de serviço de tarefas com deduplicação inflight, ETag e cache localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/hooks/workspacePrepareRpc.ts` | Encapsula RPC readWorkspacePresentation convertendo modo em configOptions e medindo latência. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/IntlProvider.tsx` | Provider React de i18n com persistência, broadcast multi-janela e lang no HTML. | `packages/chord/src/surfaces` | equivalente parcial |
| `packages/ui/src/i18n/LocaleSwitcher.tsx` | Botão React que alterna ciclicamente o idioma ativo entre SUPPORTED_LOCALES. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/index.ts` | Reexporta ZCodeIntlProvider, useZCodeIntl, IntlInstance e LocaleSwitcher do módulo i18n. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/localeMessages.ts` | Mapeia mensagens traduzidas por idioma com fallback de ja, ru e ko para en-US. | `packages/chord/src/surfaces` | equivalente parcial |
| `packages/ui/src/i18n/locales/en-US.ts` | Dicionário de traduções em inglês (en-US) para interface React do ZCode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/locales/ja-JP.ts` | Dicionário de tradução japonesa (ja-JP) para interface web e desktop do ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/locales/ko-KR.ts` | Dicionário i18n em coreano com textos da interface React do ZCode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/locales/ru-RU.ts` | Dicionário de tradução russo (ru-RU) da interface React do ZCode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/i18n/locales/zh-CN.ts` | Catálogo de strings i18n em chinês simplificado da interface web e desktop | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/ImageEditorToolbar.tsx` | Barra de ferramentas React para anotação de imagens com formas, cor e histórico | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/ImagePreviewActions.tsx` | Menu contextual e barra de ações React para copiar, baixar e abrir imagens | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/ImagePreviewSurface.tsx` | Superfície React de edição de imagem com zoom, pan, anotações SVG e confirmação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/annotations.tsx` | Camada SVG de formas de anotação e exportação rasterizada em PNG via canvas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/composerTarget.ts` | Registro e captura síncrona por evento DOM do alvo de anexo no composer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/contract.example.ts` | Exemplo mínimo do contrato ImageComposerTarget aceitando arquivos PNG. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/contract.ts` | Interfaces TypeScript para alvo de composer e props de ImagePreviewSurface. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/geometry.ts` | Tipos de geometria e funções puras de clamp, zoom e histórico undo/redo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/index.ts` | Barrel de exportação pública do módulo image-preview-editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/image-preview-editor/module.ts` | Manifesto declarativo de dependências e entrypoints públicos de image-preview-editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/index.ts` | Entrypoint raiz de exportações da UI React desktop e web do ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/accountProviderAccess.ts` | Resolve acesso entitled e de inspeção de provedores zhipu-account na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/appTelemetry.ts` | Utilitários React de telemetria de provedor e troca de modo de interface. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/archivedTaskDeletion.ts` | Coleta e remoção em lote de tarefas arquivadas por workspace via RPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/armsCustomEventObservability.ts` | Buffer limitado em window para inspecionar eventos ARMS em testes E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/askUserQuestion.ts` | Normaliza entradas e respostas atuais ou legadas de AskUserQuestion na UI. | `packages/coding-agent/src/extensions/question` | equivalente parcial |
| `packages/ui/src/lib/assistantCodeComment.ts` | Extrai, projeta em streaming e monta cards de diretivas code-comment do assistente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/assistantDirectiveParser.ts` | Parser de diretivas com proteção de blocos de código e detecção em streaming. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/assistantFileReferences.ts` | Extrai referências de arquivos previewáveis em texto do assistente sem falsos positivos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/assistantPathQuotes.ts` | Valida e remove aspas balanceadas ou codificadas em caminhos de arquivo. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/assistantPreviewCardValidation.ts` | Gera assinatura de cards de preview e valida existência dos arquivos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/assistantPreviewCards.ts` | Constrói e deduplica cards de preview de site, HTML, markdown e mídia. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/automationTelemetry.ts` | Classifica erros sem vazar segredos e reporta eventos de automações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/browserEnvironment.ts` | Wrappers seguros de localStorage e leitura de navigator.language no navegador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/browserTabRestoreScopeRegistry.ts` | Deduplica restauração fria de abas no navegador por escopo com tokens. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/builtinAgentCli.ts` | Normaliza seleção e status de CLI embutidos com fallback para glm. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/builtinSkillI18n.ts` | Mapeia descrições localizadas zh-CN/en-US e rótulos de escopo para habilidades oficiais. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/chatAttachmentErrors.ts` | Classes de erro tipadas para anexos inline ausentes ou acima do limite. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/chatAttachmentMetadata.ts` | Infere MIME, detecta planilhas no clipboard, conta linhas e formata tamanhos. | `packages/coding-agent/src/utils/mime.ts` | equivalente parcial |
| `packages/ui/src/lib/chatAttachments.ts` | Coleta, valida limites, restaura e serializa anexos do composer. | `packages/coding-agent/src/cli/file-processor.ts` | equivalente parcial |
| `packages/ui/src/lib/chatComposerDraftStorage.ts` | Limpa rascunhos legados do composer no localStorage ao excluir tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/chatErrorAttribution.ts` | Atribui source e failureReason de baixa cardinalidade para erros de chat. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/chatErrorAttributionEvidence.ts` | Allowlists de códigos de provedor, transporte e mensagens para atribuição de erro. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/chatErrorBannerTelemetry.ts` | Monta payload ARMS sanitizado e com fingerprint para banners de erro. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/chatPlaceholder.ts` | Seleciona chave i18n de placeholder e adia exibição durante criação/restauração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/chatPrepareError.ts` | Normaliza erros de preparo do workspace e mapeia provider_not_ready. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/chatSessionScrollMemory.ts` | Cache LRU em memória para restaurar scroll por sessão/aba e migrar taskId. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/closeActiveContext.ts` | Evento de fechamento de contexto ativo e resolução de aba lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codeCommentContext.ts` | Eventos DOM, serialização markdown e parsing de comentários de código no prompt. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codePreviewPreferences.ts` | Lista temas Shiki suportados e resolve tema ativo nas preferências. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codePreviewSettings.ts` | Tipo e padrões de configuração do visualizador de código desacoplados do store. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codeViewer.ts` | Extrai fontes de preview (arquivo, texto, diff, mídia, PDF, PPTX) de tool calls. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codeViewerSource.ts` | Decodifica escapes URI em path e title de CodeViewerSource. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codeViewerWorkspaceScope.ts` | Tipo de escopo de workspace (local, identidade, remoto) para CodeViewer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanFunnelTelemetry.ts` | Constrói contexto de funil Coding Plan e reporta cliques de upgrade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanOwnedEntryPlans.ts` | Agrega e normaliza lista de planos Coding Plan e Start ativos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanProvider.ts` | Isola provedor Coding Plan e interpreta snapshot de assinatura. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanQuotaPresentation.ts` | Normaliza categorias de cota, calcula porcentagem restante e formata datas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanQuotaResetConfetti.ts` | Animação de confete via Web Animations API respeitando reduced-motion. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanQuotaResetCoordinator.ts` | Coordena polling visível e agendamento idempotente de reset de cota na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanQuotaResetUi.ts` | Máquina de estados da UI para reset de cota de cinco horas e semanal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/codingPlanUsageSources.ts` | Constrói e resolve fontes de uso individual e de equipe na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/composerPlanGroups.ts` | Projeta grupos de planos pessoais e de equipe no seletor de modelos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/composerRecent.ts` | Persiste e valida seleção recente de modelo e modo em localStorage do composer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/configOptionsEquality.ts` | Compara arrays de ZCodeConfigOption por igualdade JSON estrutural. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/contextCompactionRuntime.ts` | Detecta compactação ativa e encerramento de turn em metadados da timeline. | `packages/coding-agent/src/core/compaction` | equivalente parcial |
| `packages/ui/src/lib/conversationSelectionGuard.ts` | Valida elegibilidade e limite de tamanho de seleção textual na timeline. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/conversationSelectionReference.ts` | Gerencia referências anotadas de trechos da conversa e blocos userselect. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/conversationShareContext.ts` | Extrai contexto de compartilhamento anexável e remove blocos legados de mensagem. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/conversationShareError.ts` | Sanitiza detalhes e mapeia códigos de erro de publicação compartilhada para i18n. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/conversationTelemetryLegacyParityE2E.ts` | Driver E2E legado que traduz cenários de paridade para telemetria da UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/conversationTelemetryParityScenarioDefinitions.ts` | Define os 19 cenários de teste de paridade de telemetria da conversa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/conversationTelemetryParityStateE2E.ts` | Executa asserções de estado de banner de cota e verificação para testes E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/copyPreviewImage.ts` | Copia imagem de pré-visualização para área de transferência convertendo via canvas PNG. | `packages/coding-agent/src/utils/clipboard-image.ts` | fora do escopo de harness |
| `packages/ui/src/lib/cuaAppIconRequest.ts` | Converte appKey do agente CUA em locator de ícone da plataforma desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/cuaComposerEntryState.ts` | Deriva estado visual e visibilidade do botão CUA no composer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/cuaPermissionAction.ts` | Normaliza nomes de tools CUA e controla recuperação após retorno de permissões macOS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/cuaPermissionOnboardingOperation.ts` | Gera identificador local de operação para onboarding de permissões CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/cuaPermissionStatusCache.ts` | Cacheia status de permissões TCC CUA em localStorage com TTL para primeira pintura. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/cuaPermissionStatusStore.ts` | Store compartilhado de permissões CUA com deduplicação, probes sticky e backoff. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/cuaPlatform.ts` | Detecta suporte local a CUA no desktop macOS e Windows via UA e preload. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/desktopUpdateMenu.ts` | Resolve visibilidade e rótulos i18n do menu de atualização desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/developerToolsPreference.ts` | Lê preferência booleana de ferramentas de desenvolvedor no localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/diagramViewport.ts` | Calcula zoom, pan e enquadramento matemático de viewport de diagramas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/diffsHighlighterEngine.ts` | Configura workers de diff com shiki-wasm evitando OOM no code space V8. | `packages/coding-agent/src/utils/syntax-highlight.ts` | equivalente parcial |
| `packages/ui/src/lib/e2eStoreBridge.ts` | Verifica flag Vite para expor bridges de stores em testes E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/e2eStoreBridgeBootstrap.ts` | Registra stores Zustand globais em window quando ponte E2E está habilitada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/editorPreference.ts` | Lê e persiste último ID de editor externo selecionado no localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/editorUpdateTags.ts` | Define tags de atualização programática e navegação de histórico no editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/errorFeedbackDraft.ts` | Monta rascunho i18n sanitizado de feedback de erro com traceId e contexto. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/ui/src/lib/errorMessage.ts` | Extrai mensagem de erro removendo prefixos duplicados de Error. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/exploreToolCall.ts` | Extrai comandos shell de payloads variados para detectar chamadas aguardando comando. | `packages/coding-agent/src/core/tools` | equivalente parcial |
| `packages/ui/src/lib/exportLogsAction.ts` | Aciona exportação de logs na plataforma exibindo toasts de progresso e erro. | `packages/coding-agent/src/core/crash-log.ts` | fora do escopo de harness |
| `packages/ui/src/lib/fileDisplay.tsx` | Renderiza nome, caminho relativo e ícone de arquivo com fallbacks em DOM/React. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/fileDisplayHelpers.ts` | Mapeia extensões, nomes de arquivo e paletas para ícones Material no UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/gitAutoRefresh.ts` | Constrói caminhos de watch Git evitando observação recursiva em hosts Linux. | `packages/coding-agent/src/utils/fs-watch.ts` | equivalente parcial |
| `packages/ui/src/lib/helpMenuActions.ts` | Cria handlers do menu de ajuda para feedback, documentação e exportação de logs. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/imagePreviewDownload.ts` | Baixa e valida imagens de pré-visualização com limite de bytes e timeout. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/imeComposition.ts` | Detecta composição IME ativa em eventos de teclado do navegador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/interfaceMode.ts` | Normaliza modo de interface office/coding migrando chaves legadas do localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/keyboardShortcuts.ts` | Formata rótulos e compara atalhos de teclado por plataforma com fallback code. | `packages/coding-agent/src/core/keybindings.ts` | equivalente parcial |
| `packages/ui/src/lib/launchToInputReport.ts` | Lê marcas globais de inicialização da janela até o foco no input. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/localConversationCommands.ts` | Reconhece comandos locais /new e /clear digitados pelo usuário. | `packages/coding-agent/src/core/slash-commands.ts` | equivalente parcial |
| `packages/ui/src/lib/mapToolStatus.ts` | Mapeia status de tool call ZCode para estados do componente ai-elements. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/markdownCjkBareUrl.ts` | Envolve URLs nuas adjacentes a pontuação/ênfase CJK antes do parser Markdown. | `packages/tui/src` | equivalente direto |
| `packages/ui/src/lib/markdownFileLink.ts` | Analisa e resolve links de arquivos Markdown com linhas e contenção ao workspace. | `packages/coding-agent/src/utils/paths.ts` | equivalente parcial |
| `packages/ui/src/lib/marketingNavigation.ts` | Store Zustand e corrida com timeout/abort para confirmação de navegação de marketing. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/mcpStatusProbe.ts` | Sonda conectividade de servidores MCP URL via fetch e valida comando stdio. | `packages/coding-agent/src/extensions/mcp` | equivalente parcial |
| `packages/ui/src/lib/memoryDiagnostics.ts` | Amostra periodicamente heap do renderer e contadores de store para log e telemetria. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/mermaidLanguage.ts` | Identifica cercas mermaid/mmd e autodetecta diagramas por palavra-chave inicial em texto puro. | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/lib/mermaidRenderBudget.ts` | Gate de orçamento pré-render para Mermaid por visibilidade, caracteres, linhas e complexidade. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/messageTelemetry.ts` | Reexporta módulo de telemetria de mensagens de `@zcode/shared`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/mobileTextInput.ts` | Hooks e helpers para viewport móvel, comportamento de Enter e anti-zoom no iOS. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/modeConfigUpdateGuard.ts` | Guarda temporal de 3s por workspace contra reversão concorrente ao trocar modo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/modelConfigSync.ts` | Resolve escopo de provider/supplierKey (inclusive custom e ghost) e nome do modelo. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/ui/src/lib/modelProviderAvailability.ts` | Calcula estado de disponibilidade e hidratação de provedores a partir do registro. | `packages/coding-agent/src/core/model-registry.ts` | equivalente parcial |
| `packages/ui/src/lib/modelProviderConnectivityTarget.ts` | Seleciona workspace local para sondas de conectividade excluindo abas remotas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/modelProviderFamilyConnectionSelection.ts` | Resolve provedor e plano automático (Start, Individual ou Team) por família. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/modelProviderOrdering.ts` | Ordena provedores de modelo para exibição conforme lista de ordem configurada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/modelSelectionGroups.ts` | Monta grupos do seletor de modelos com badges de acesso e suporte visual. | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/lib/modelStateUpdateGuard.ts` | Filtra atualizações de estado de modelo divergentes ignorando sufixo de raciocínio. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/modelThoughtOption.ts` | Constrói opção select de nível de pensamento a partir da especificação do modelo. | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/lib/modelVisionBadge.ts` | Oculta badge de visão nativa para GLM-5.3 em planos com ponte no servidor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/nodeReplToolDisplay.ts` | Extrai código, saída persistida, imagens, erros e app CUA de chamadas node_repl. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/oauthProviderIcon.tsx` | Renderiza ícone SVG de provedor OAuth (BigModel/ZAI) ou ícone genérico de login. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/offPeakTelemetry.ts` | Congela snapshot de submissão e reporta resultado de criação de tarefa fora de pico. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/officeFilePreview.ts` | Detecta extensões Office, ajusta escala Docx e sanitiza links OOXML no DOM. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/openWithEditors.ts` | Identifica gerenciadores de arquivos e os fixa antes de editores no menu Abrir com. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/patchDiffOptions.ts` | Cria opções do visualizador `@pierre/diffs` e CSS injetado para Shadow DOM. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/patchDiffPreview.ts` | Conta arquivos em patches e aplica fallback textual seguro para diffs problemáticos. | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/ui/src/lib/path.ts` | Helpers puros de caminho multiplataforma, decodificação URI e conversão para `file://`. | `packages/coding-agent/src/utils/paths.ts` | equivalente parcial |
| `packages/ui/src/lib/pdfJsAssets.ts` | Constrói opções `cMapUrl` do PDF.js relativas à URL base do Vite. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/permissionRequest.ts` | Classifica e ordena opções de permissão entre permitir, acesso total e rejeitar. | `packages/coding-agent/src/core/permissions` | equivalente parcial |
| `packages/ui/src/lib/pickerFocus.ts` | Evita restaurar foco no input ao fechar popover em dispositivos táteis. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/planModeTool.ts` | Extrai passos e resumos de planos e normaliza modos nativos de provedores. | `packages/coding-agent/src/extensions/plan-mode` | equivalente parcial |
| `packages/ui/src/lib/planToolCall.ts` | Extrai markdown do plano, caminho do arquivo e título H1 de tool calls. | `packages/coding-agent/src/extensions/plan-mode` | equivalente parcial |
| `packages/ui/src/lib/planUsageArmsTelemetry.ts` | Deduplica e reporta eventos `plan_request` e `plan_ttft` ao ARMS mascarando nomes privados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/pluginIconSource.ts` | Resolve ícones empacotados de plugins oficiais e valida URLs de ícones confiáveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/pluginStoreNavigation.ts` | Dispara e consome eventos de janela para abrir a loja de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/pptxElementReference.ts` | Valida, deduplica, serializa e extrai blocos de comentários de elementos PPTX em prompts. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/pptxElementReferencePreview.ts` | Cria origem de visualização PPTX escopada para navegar até elemento referenciado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/pptxPreviewData.ts` | Lê arquivos PPTX em blocos de 256 KB validando integridade de tamanho e descarte. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/productDocs.ts` | Exporta a constante de URL canônica da documentação do produto ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/promptHistory.ts` | Adiciona entradas deduplicadas ao histórico de prompts (limite 30) e calcula navegação. | `packages/tui/src` | equivalente parcial |
| `packages/ui/src/lib/promptHistoryStorage.ts` | Persiste e lê histórico de prompts por workspace em `localStorage`. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/promptInputTriggers.ts` | Detecta gatilhos `/`, `@`, `$`/`¥`, `#`, ranqueia sugestões fuzzy e substitui tokens. | `packages/tui/src` | equivalente parcial |
| `packages/ui/src/lib/promptTemplateTelemetry.ts` | Monta e envia telemetria de clique em templates de prompt. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerApiKeyPersistence.ts` | Carrega e salva chave de API no overlay pessoal via `IProviderSettingsService`. | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/ui/src/lib/providerBusinessError.ts` | Mapeia códigos de erro de negócio GLM/ZCode para ações e mensagens de banner. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerCliIcon.tsx` | Renderiza ícone monocromático de CLI para o provedor GLM. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerDisplayOrderPersistence.ts` | Persiste ordem de exibição dos provedores pessoais via `IProviderSettingsService`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerFamilyConnectionTransition.ts` | Atualiza conexão da família com CAS e faz rollback com CAS se falhar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerFamilyDomainMigration.ts` | Migração única no startup inferindo `providerFamilyDomain` por OAuth ou seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerFamilyDomainSettings.ts` | Define, limpa via sentinela RPC e gera padrões OAuth de `providerFamilyDomain`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerPersonalPersistence.ts` | Exclui overlay pessoal de provedor via `IProviderSettingsService`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerPersonalSave.ts` | Salva overlay esparso `personalConfig` e metadados opcionais via `IProviderSettingsService`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerSettingsFormProjection.ts` | Projeta `ProviderSettingsView` em estado mutável de formulário e resolve ordenação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerSettingsFormTypes.ts` | Tipos do formulário de provedores/modelos e acessores de rótulo e API key. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerSettingsSnapshot.ts` | Snapshot reativo monotônico por revisão para `IProviderSettingsService` mantendo último válido. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/providerTelemetryIdentity.ts` | Reexporta utilitário de identidade de telemetria de provedor de `@zcode/shared`. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/quickPickConversationNavigation.ts` | Resolve tarefa anterior e próxima no quick pick via cache de consultas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/reactErrorArmsTelemetry.ts` | Redige stacks e reporta erros de ErrorBoundary React para telemetria ARMS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/registryProviderView.ts` | Resolve nome e URL base de provedor no registro de modelos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteAgentServiceGeneration.ts` | Atribui geração monotônica por instância de proxy remoto via WeakMap. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionDialogState.ts` | Determina visibilidade e etapa do diálogo de conexão remota após eventos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionDockerOptions.ts` | Carrega contêineres Docker ativos e valida seleção atual após atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionEntryBehavior.ts` | Define ação padrão de abertura de workspace remoto na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionPresentation.ts` | Calcula status visual, ícone, cores, descrição e ação de conexões remotas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionPresentationErrors.ts` | Classifica códigos de erro remotos em mensagens localizadas e ações sugeridas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionPresentationTypes.ts` | Declara o tipo união das ações de UI de conexão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteConnectionWizard.ts` | Valida formulário, monta alvos remotos e analisa comandos SSH colados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remotePluginSyncRefresh.ts` | Recarrega stores de skills, comandos e MCP após sincronização remota de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteWorkspaceHistory.ts` | Gerencia histórico persistido de sessões remotas, chaves de credenciais e aliases. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteWorkspaceServiceError.ts` | Cria e identifica erro de desconexão de workspace remoto por código. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/remoteWorkspaceSessionRuntime.ts` | Marca tarefas locais em execução como falhas quando a conexão remota cai. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/rendererNavigation.ts` | Detecta se o carregamento do renderer ocorreu por recarregamento de página. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/rendererZCodeEndpoint.ts` | Monta URLs de endpoint ZCode usando variáveis Vite injetadas no renderer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/rootStartupGate.ts` | Controla bloqueio de renderização inicial e gatilhos de tela de boas-vindas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/selectionSideChatRuntime.ts` | Coordena abertura deduplicada e openers focados de chat lateral por seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/selectionSideInheritedModel.ts` | Resolve modelo herdado da sessão pai ao criar chat lateral por seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sendFunnelArmsTelemetry.ts` | Reporta eventos de funil de envio do composer para telemetria ARMS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sessionCreateTelemetry.ts` | Deduplica por identidade e envia telemetria de criação de sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sessionOpenArmsTelemetry.ts` | Estrutura e reporta tempos detalhados de abertura de sessão para ARMS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/settingsNavigation.ts` | Coordena navegação entre seções de configurações via sessionStorage e CustomEvent. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/shikiHighlighter.ts` | Executa syntax highlighting assíncrono com Shiki, cache de tokens e fallback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sidebarCodingPlanUpgrade.ts` | Determina elegibilidade e provedor alvo para upgrade de Coding Plan na barra. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sidebarPurposeSectionPreferences.ts` | Lê, ordena e persiste estado de expansão das seções da barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sidebarUsageCodingPlanProviderPreference.ts` | Lê e salva preferência de provedor do Coding Plan no localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/skillSourceFilter.ts` | Filtra habilidades exibidas na interface por escopo de plugin e caminho. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/skillStoreRefresh.ts` | Atualiza store de habilidades quando workspace e provedor coincidem com ativo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/slashApplyMentionPayload.ts` | Converte sugestão do painel slash em payload de menção para o editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/slashCommands.ts` | Extrai query após barra, pontua correspondência difusa e substitui comando no texto. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/slashPanelUpdateFilter.ts` | Ignora atualizações do editor marcadas por navegação de histórico no painel slash. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sourceServerBoundaryOnboarding.ts` | Persiste versão de onboarding remoto somente após confirmação válida do usuário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sourceServerManagementError.ts` | Mapeia códigos de erro de gerenciamento remoto para chaves de tradução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sourceServerUpdateAction.ts` | Controla disponibilidade, confirmação de tarefas ativas e atualização de servidor remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/sourceServerUpdatePreferences.ts` | Controla notificações vistas e adiadas de atualização do servidor remoto na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/startPlanEntitlementOptions.ts` | Monta opções e chave de cache de cota para provedor Start Plan. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/startPlanRecommendation.ts` | Recomenda Start Plan quando snapshot recente possui saldo válido para o modelo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/streamClientId.ts` | Mantém identificador único do cliente renderer e fingerprint físico no navegador móvel. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/subagentColors.ts` | Define paleta Tailwind e atribuição determinística por hash para cores de subagentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskChangeSummary.ts` | Agrega estatísticas de linhas modificadas por turno e por chamadas de ferramenta. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskChatMessageTypes.ts` | Define tipos de mensagem, chamada de ferramenta e timeline da UI de chat. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskFeedbackDraft.ts` | Formata rascunho i18n redigido com contexto da tarefa para envio de feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskListE2EActions.ts` | Expõe sondas e travas E2E sobre cache e membership da lista de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskListItemPresentation.ts` | Deriva indicador visual, bloqueio de renomeação e tempo relativo de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskListMembershipSets.ts` | Consulta, junta e armazena conjuntos de tarefas ativas, fixadas, arquivadas e não lidas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskListMetaSync.ts` | Sincroniza metadados de tarefa entre store de sessão, otimista e query cache. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskListOrdering.ts` | Ordena lista de tarefas priorizando execuções ativas por criação sem troca instável. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/taskMainActivity.ts` | Detecta se agente principal está ativo via eventos de stream e mensagens. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskModelRecovery.ts` | Pré-carrega e mescla opções de modelo, modo e esforço ao restaurar tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/taskNavigationHistory.ts` | Mantém pilha imutável de histórico voltar/avançar para tarefas, automações e loja. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/taskNotificationOrchestrator.ts` | Orquestra payloads de notificação para interações pendentes de tarefas. | `packages/coding-agent/src/extensions/notify` | equivalente parcial |
| `packages/ui/src/lib/taskNotificationPreferences.ts` | Persiste preferências de notificação e som no localStorage subordinando som ao geral. | `packages/coding-agent/src/extensions/notify` | equivalente parcial |
| `packages/ui/src/lib/taskNotificationSound.ts` | Reproduz efeito sonoro MP3 de notificação de tarefa via HTMLAudioElement. | `packages/coding-agent/src/extensions/notify` | equivalente parcial |
| `packages/ui/src/lib/taskOrderPreference.ts` | Persiste e ordena lista personalizada de tarefas por workspace no localStorage. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/taskQueryCache.ts` | Constrói chaves e descritores normalizados para cache paginado de listas de tarefas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/taskRestoreRuntime.ts` | Resolve estado de execução e loading ao restaurar ou alternar tarefas. | `packages/coding-agent/src/core/agent-session-runtime.ts` | equivalente parcial |
| `packages/ui/src/lib/taskSidePaneMemory.ts` | Cache LRU em memória para abas, recolhimento e visão completa do painel lateral. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/taskSourceAttribution.ts` | Resolve e projeta nome legível do servidor remoto em metadados de tarefa. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/taskSwitchGuard.ts` | Bloqueia seleção de tarefa enquanto reinicialização de runtime por troca de modelo ocorre. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/taskWorkbenchDragPreview.ts` | Gera clone DOM estilizado como pré-visualização de arraste no workbench de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/teamPlanDisplayName.ts` | Formata nome de exibição de plano corporativo a partir de organizationName. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/technicalInputAttributes.ts` | Constante de atributos HTML desabilitando autocorreção e spellcheck em campos técnicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/tokenNumberFormat.ts` | Formata contagens de tokens localizadas e janelas de contexto em formato compacto en-US. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/lib/toolCallSummary.ts` | Reexporta helpers e tipos de resumo compacto de chamadas de ferramenta. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/lib/toolCallTree.ts` | Constrói e reconcilia árvore pai/filho de tool calls preservando referências imutáveis. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/ui/src/lib/toolDiffPreview.ts` | Gera unified diff com corte prefixo/sufixo, LCS limitado, âncoras únicas e trimPatchContext. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/lib/toolDisplay.ts` | Constrói modelo de exibição por estratégia de família de ferramenta e estado de erro. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/lib/toolError.ts` | Extrai e normaliza mensagens de erro de tool calls removendo cercas e tags XML. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/lib/toolIdentity.ts` | Resolve identidade e família de apresentação de tool calls atuais e legadas. | `packages/coding-agent/src/extensions/claude-compat` | equivalente parcial |
| `packages/ui/src/lib/treemappingActivity.ts` | Agrega chamadas de ferramenta em atividade por arquivo e diretório para treemapping. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/trustedImageUrl.ts` | Valida que URLs remotas de imagem na UI usam estritamente HTTPS. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/uiFontSize.ts` | Gerencia tamanho de fonte da UI entre 12 e 20px via CSS var e localStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/uiPerfArmsTelemetry.ts` | Emite telemetria ARMS de performance de UI incluindo startup, TTFT, stall e lag. | `packages/coding-agent/src/core/timings.ts` | equivalente parcial |
| `packages/ui/src/lib/usageEntitlementCache.ts` | Cacheia snapshot de assinatura e direitos de uso no localStorage com TTL de 10 minutos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/usageEntitlementRefreshPolicy.ts` | Coordena cache compartilhado, throttle, backoff de erro e assinaturas de entitlement por serviço. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/usageErrorCopy.ts` | Classifica erros de cota priorizando mensagens corporativas antes de erros de credencial. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/userActionTelemetry.ts` | Rastreador em lote de ações da UI com amostragem, timeout e fila limitada. | `packages/telemetry/src` | equivalente parcial |
| `packages/ui/src/lib/userActionTraceCatalog.ts` | Catálogo tipado de ações rastreáveis da UI de núcleo e configurações com operação. | `packages/telemetry/src` | equivalente parcial |
| `packages/ui/src/lib/webElementContext.ts` | Serializa e reidrata contexto de elementos DOM selecionados e capturas para o prompt. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/webElementPickerScript.ts` | Gera script injetável de seleção visual de elementos DOM com overlay e popover. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/whiteboard.ts` | Gerencia documentos de quadro branco, renderização 2D, exportação PNG e envio ao chat. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/windowsFileLinkEscapeRemarkPlugin.ts` | Plugin remark que restaura barras invertidas Windows desescapadas pelo parser CommonMark. | `packages/tui/src` | equivalente parcial |
| `packages/ui/src/lib/workDuration.ts` | Formata durações de trabalho concluídas e em andamento em até duas unidades localizadas. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/ui/src/lib/workflowArtifactOpen.ts` | Decide abertura de artefato HTML de workflow no navegador embutido ou aba de artefato. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workflowObservationFormat.ts` | Formata tokens, timestamps e idades relativos ao snapshot em cartões de inspeção de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workflowRunAckStore.ts` | Armazena conjunto limitado e persistente de runs de workflow reconhecidos na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workflowRunLine.ts` | Modela linha e mini trilha de fases de execução de workflow para a barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workflowToolNames.ts` | Identifica ferramentas de workflow dinâmico por nome normalizado antes do roteamento genérico. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/workspaceBusyTaskLock.ts` | Detecta tarefas ocupadas do mesmo provedor no workspace para bloquear troca de modelo. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/workspaceDraftProvider.ts` | Preserva provedor lembrado do workspace de destino ao alternar para novo rascunho. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/workspaceEditorSelection.ts` | Restringe editores externos elegíveis conforme alvo remoto SSH, WSL ou Docker. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workspaceExpansionPreference.ts` | Persiste estado expandido ou recolhido de workspaces da barra lateral no localStorage. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/workspaceFileComposer.ts` | Insere menção de arquivo do workspace no editor Lexical do compositor de chat. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workspaceFileDrag.ts` | Serializa payloads de arraste de arquivos do workspace e gera menções para o chat. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workspaceHeaderProvider.ts` | Prioriza provedor da tarefa ativa sobre seleção de rascunho no cabeçalho do workspace. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/workspaceKey.ts` | Calcula chave de isolamento de workspace usando identity ou path de fallback. | `packages/coding-agent/src/core/session-cwd.ts` | equivalente parcial |
| `packages/ui/src/lib/workspacePathNavigation.ts` | Gerencia eventos de abertura de caminhos no serviço de workspace ou local base. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workspacePrepareReason.ts` | Determina motivo de preparação e exibição de loading em transições de rascunho. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/workspacePrepareRetry.ts` | Decide elegibilidade de retentativa automática em erro de preparação do workspace. | sem equivalente | sem equivalente |
| `packages/ui/src/lib/workspaceRpcAvailability.ts` | Verifica disponibilidade de RPC para workspace local ou remoto com sessão conectada. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/ui/src/lib/workspaceServiceResolver.ts` | Resolve container de serviços por workspace bloqueando fallback local para alvos remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workspaceSessionReloadPlan.ts` | Planeja recarregamento de sessão do workspace com debounce de 1200ms e tratamento de erro. | `packages/coding-agent/src/core/agent-session-runtime.ts` | equivalente parcial |
| `packages/ui/src/lib/workspaceSidePane.ts` | Gerencia estado, visibilidade, propriedade e ciclo de vida das abas do painel lateral | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/workspaceSidebarResizeState.ts` | Controla atributo DOM e evento customizado de redimensionamento da barra lateral do workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/workspaceVisibleCommand.ts` | Retorna à visualização do workspace antes de executar comandos quando estiver oculta | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/wslUncWorkspace.ts` | Analisa caminhos UNC do WSL no Windows extraindo distro e caminho Linux | sem equivalente | sem equivalente |
| `packages/ui/src/lib/zcodeConfigOptionSelection.ts` | Lê modelo e nível de raciocínio ativos em opções de configuração da UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeCustomModelValue.ts` | Reexporta codificação e decodificação de identificador de modelo customizado para a UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeDraftSkillInvalidation.ts` | Invalida capacidades de runtime do rascunho na store UI ao alterar habilidades | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeFileCitation.ts` | Extrai diretivas de citação de arquivo, oculta parciais no streaming e infere preview | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeFileCitationRemarkPlugin.ts` | Plugin remark que transforma diretivas de citação de arquivo em links markdown | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeModePreference.ts` | Aplica preferência de modo selecionada sobre opções de configuração na UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeProviderPreference.ts` | Lê e persiste provedor preferido no localStorage normalizando para agente único | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeProviders.ts` | Define provedores de agente expostos na UI e habilita ação de fork | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeSessionEventOrder.ts` | Ordena e deduplica eventos de sessão por sequência com detecção de lacunas | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/zcodeSessionProjection.ts` | Projeta snapshots e eventos de sessão ZCode para estado e stream legado UI | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/lib/zcodeSessionRestore.ts` | Restaura snapshots de sessão desktop contínua e web replayable com fallback legado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeTaskMetaMerge.ts` | Mescla metadados persistidos e otimistas de tarefa preservando título, status e leitura | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeTaskUsageFallback.ts` | Protege medidor de contexto UI contra zeros transitórios e aplica fallback final | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeTimelineIdentity.ts` | Gera chaves de identidade e mescla metadados de divisores sintéticos na timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeTimelineRuntime.ts` | Detecta execução ativa de compactação, verificação ou continuação de meta na timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeToolCallDisplayIdentity.ts` | Normaliza e mescla identidade de exibição de chamadas de ferramenta na UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/lib/zcodeUiError.ts` | Normaliza erros estruturados, códigos de provedor e atribuição para exibição na UI | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/logger.ts` | Logger do renderer que silencia logs em produção salvo bridge Electron controlada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/login/LoginApiKeyForm.helpers.ts` | Helpers para preferência de modelo padrão e hidratação de API Key no login | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/login/LoginApiKeyForm.tsx` | Formulário React de login por API Key para provedores zai e bigmodel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/ForkDestinationMenu.tsx` | Menu dropdown para bifurcar resposta no diretório atual ou em novo worktree | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/ManagedWorktreeCreatingRows.tsx` | Linhas da barra lateral exibindo criações de worktree em andamento ou falhas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/ManagedWorktreeCreationView.tsx` | Tela principal de progresso, saída git e ações de erro ao criar worktree | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/WorktreeComposerControls.tsx` | Controles no composer para alternar modo worktree e escolher branch base | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/WorktreeCreatedMarker.tsx` | Marcador recolhível no histórico da conversa mostrando criação de worktree concluída | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/WorktreeOutputBlock.tsx` | Bloco expansível compartilhado para exibir título, estado e log de criação worktree | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/contract.example.ts` | Exemplo mínimo de consumo do contrato de criação de worktree gerenciado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/contract.ts` | Reexportação de tipos do serviço de worktrees gerenciados para a camada UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/index.ts` | Ponto de exportação público dos componentes, hooks e utilitários de worktrees gerenciados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/managedWorktreeContexts.ts` | Contexto React para propagar disponibilidade e ação de fork para worktree | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/managedWorktreeErrors.ts` | Mapeamento de códigos estruturados de erro de worktree para mensagens i18n | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/module.ts` | Metadados de fronteira do módulo de UI de worktrees gerenciados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/useManagedWorktreeCreations.ts` | Hooks React que assinam registros de criação e conclusão de worktrees no Host | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/useTaskWorktreePlacement.ts` | Hook que resolve cwd, raiz e disponibilidade de worktree da tarefa local | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/useWorktreeSupport.ts` | Hook que consulta suporte Git e capacidade worktreeCwd do workspace atual | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/managed-worktrees/worktreeLabel.ts` | Formata nome de exibição do worktree a partir do caminho da raiz gerenciada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/marketing-touch-contract/contract.example.ts` | Exemplo de uso do contrato de controlador de marketing touch | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/marketing-touch-contract/contract.ts` | Definição de contrato tipado para createMarketingTouchController existente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/marketing-touch-contract/module.ts` | Manifesto declarativo de fronteira do módulo marketing-touch-controller | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/MentionPlugin.tsx` | Plugin Lexical para gatilhos @, $ e #, navegação por teclado e inserção de menções | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/PromptClipboardPlugin.tsx` | Plugin Lexical que serializa menções selecionadas para Markdown ao copiar ou recortar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/activePromptInputToken.ts` | Snapshot e reconciliação de token ativo de menção no nó de texto Lexical | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/components/ContextMentionOptionContent.tsx` | Renderizador de linha de opção no painel de menções para arquivos e sessões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/components/MentionPanel.tsx` | Painel virtualizado de sugestões de menção com seções, estados e máscara de rolagem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/components/PluginMentionOptionContent.tsx` | Renderizador de linha de plugin no painel de menções com ícone e motivo de conflito | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/components/scrollMask.ts` | Cálculo de máscara gradiente vertical e hook de rolagem automática ao fundo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/mentionChip.ts` | Classes CSS base e variantes por categoria para chips de menção inline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/mentionHelpers.ts` | Utilitário Lexical que extrai seleção colapsada em nó de texto e offsets | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/mentionMarkdown.ts` | Construção e parsing de links Markdown canônicos e tokens inline de menções | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/mentionPanelRouting.ts` | Roteia ordem dos grupos do painel e escopo de sessões conforme gatilho @, # ou $ | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/mentionSearch.ts` | Filtro, limites de prévia e pontuação fuzzy de candidatos com restrição para Han | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/mentionTypes.ts` | Tipos compartilhados para categorias, metadados, itens e resultados de menção | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/nodes/PromptMentionNode.ts` | TextNode Lexical customizado em modo token para chips de menção no prompt | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/nodes/mentionIconDom.ts` | Definições SVG Lucide e construtor DOM de ícones para nós de menção Lexical | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/nodes/promptMentionDecoration.ts` | Aplica variáveis CSS de máscara SVG ou imagem aos elementos DOM de PromptMentionNode | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/promptMentionLabel.ts` | Normaliza rótulos de exibição de chips removendo prefixos ou wrappers Markdown antigos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/promptSerialization.ts` | Serializa árvore ou seleção atômica Lexical para Markdown preservando menções canônicas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/providers/fileMentionProvider.ts` | Provedor de menções de arquivos multi-raiz com revalidação e bypass de TTL sem acertos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/providers/pluginsMentionProvider.ts` | Provedor de menções de plugins ordenados com itens em conflito marcados como desabilitados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/providers/sessionsMentionProvider.ts` | Provedor de menções de sessões agrupadas por projeto ou filtradas pelo workspace atual | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/providers/skillsMentionProvider.ts` | Provedor de menções de capacidades filtradas por provedor e deduplicadas por prioridade de escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/providers/subagentsMentionProvider.ts` | Provedor de menções de subagentes habilitados deduplicados por prioridade de origem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/mentions/providers/whiteboardMentionProvider.ts` | Provedor de menções de quadros brancos do workspace lidos da store local | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/messageChangeSummaryPreview.ts` | Constrói fontes de visualização de diff ou arquivo a partir de resumos de alteração | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OccupationOnboarding.tsx` | Fluxo em 3 etapas de onboarding inicial para ocupação, modo de interface e preferências | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OccupationOnboardingVisual.tsx` | Painel visual lateral do onboarding com logo animada, texto temático e malha WebGL | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingAgentsFileStep.tsx` | Etapa do assistente que exibe e seleciona migração de CLAUDE.md para AGENTS.md | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingDialog.tsx` | Diálogo assistente em etapas para importar sessões, configurações e arquivo de instruções do Claude | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingDialogParts.tsx` | Barra lateral, cabeçalho e rodapé de navegação do assistente de migração de onboarding | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingFlowParts.tsx` | Componentes de cada etapa do assistente de migração: sessões, importações, progresso e resumo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingHeader.tsx` | Cabeçalho do onboarding inicial com botão voltar, barra de progresso em 3 passos e fechar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingMeshBackground.tsx` | Canvas WebGL de fundo em malha com pausa fora de tela, redução de movimento e perda de contexto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingModeSelector.tsx` | Seletor visual entre modo coding e office na segunda etapa do onboarding inicial | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/OnboardingOccupationGrid.tsx` | Grade React de botões para seleção de ocupação na primeira etapa do onboarding. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/occupationOptions.ts` | Lista de ocupações e mapeamento de ícones Lucide usados no fluxo de onboarding. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/onboardingMeshRenderer.ts` | Renderizador WebGL com shader em escala de cinza para fundo animado do onboarding. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/useOnboardingAgentsFileMigration.ts` | Hook React para verificar status e copiar arquivo de agentes no onboarding. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/useOnboardingMigration.ts` | Hook React que orquestra migração de sessões, arquivo de agentes e configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/useOnboardingTelemetry.ts` | Hook React de telemetria de exposição e encerramento do fluxo de onboarding. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/onboarding/useOnboardingTrigger.ts` | Hook React de disparo do onboarding com orçamento de 3s e fallback conservador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/openWorkspacePageThemeHero.tsx` | Componente React com paleta temática e brilhos decorativos na página de abertura. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/permissionWorkflowSettings.ts` | Hook React e utilitário de foco Shift+Tab para ajustes no diálogo de permissão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/PluginUiSidePane.tsx` | Componente React de painel lateral que conecta modelo de UI de plugin à visão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/PluginUiToolCallBlock.tsx` | Slot React de bloco de chamada de ferramenta com fallback para cartão MCP comum. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/PluginUiBackgroundHost.tsx` | Componente React sem DOM que anexa resultados dinâmicos de UI de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/PluginUiModelContextChip.tsx` | Chip React para exibir e remover contextos de plugin anexados no composer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/PluginUiProviders.tsx` | Providers React de escopo de workspace, sessão e ações para UI de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/messagePortTransport.ts` | Adaptador de transporte JSON-RPC MCP sobre MessagePort do sandbox de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiBackground.ts` | Assinatura global de resultados de UI de plugin para admissão em segundo plano. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiDownloads.ts` | Handler de ui/download-file validando texto, base64 ou recurso até 50 MiB. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiHostTypes.ts` | Interfaces de entrada, snapshot de resultado e contrato Page do host de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiInteractions.ts` | Callbacks de follow-up com confirmação por gesto e atualização de contexto do modelo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiManagedPage.ts` | Fábrica de página gerenciada de plugin com lease de sessão, recycle e telemetria. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiModelContextEvents.ts` | Store em memória e hook React para contextos de modelo pendentes por sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiPagePlane.ts` | Plano DOM de webview sandbox com moveBefore, popover e posicionamento floating-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiPageRegistry.ts` | Registro de páginas MCP com retenção em segundo plano e fila de criação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiPaneSession.ts` | Registro de sessão por painel dividido e hook React de alvo focado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiResourceDeltaFeed.ts` | Assinatura com contagem de referência de deltas pluginUi da projeção ao barramento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiSessionActions.ts` | Mapa em memória de ações de follow-up registradas por chave de sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiSessionBinding.ts` | Adaptador que envia follow-up com upload prévio de imagens e valida ACK. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/pluginUiStateKey.ts` | Derivação SHA-256 da chave de superfície para ocultar caminhos internos do guest. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/readPluginUiStyleVariables.ts` | Leitura de variáveis CSS computadas do documento raiz para tema da UI de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/sandboxPageOwners.ts` | Instância global de PluginUiPageManager compartilhada por páginas MCP e Gen-UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/useMarketPluginUi.ts` | Hook React para abrir superfícies de UI de plugin a partir da loja. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/usePluginUiContextImages.ts` | Hook React que materializa imagens de contexto em anexos temporários do composer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/usePluginUiHost.ts` | Hook React que assina o owner da página sandbox via useSyncExternalStore. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/usePluginUiSidePaneModel.tsx` | Modelo React do painel lateral conectando projeção de conversa ao host MCP App. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/usePluginUiSurfaces.ts` | Hook React que lista superfícies de UI de plugins e resolve títulos locais. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/usePluginUiToolCallModel.ts` | Modelo React de bloco de ferramenta com inline, painel lateral, pin e autoabertura. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/useRecommendedUiPlugins.ts` | Hook React que cruza recomendações de UI com catálogo e ações de instalação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/adapters/useUiPluginRecommendations.ts` | Hook React que consulta recomendações de plugins UI no snapshot de configuração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiAppTools.ts` | Orquestrador de ferramentas fornecidas pela página com descoberta paginada, throttle e claim. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiBackgroundRetention.ts` | Política de retenção em segundo plano com limite de 4 páginas e 30 min. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiDisclosureStore.ts` | Store em memória do estado manual de fixar ou recolher cartões por sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiFollowUpDialogStore.ts` | Fila em memória de confirmações editáveis para follow-ups disparados sem gesto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiHostAppHandlers.ts` | Handlers de AppBridge para display mode, tools/call, links http(s) e notificações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiHostBridge.ts` | Interface tipada do subconjunto de AppBridge utilizado pelo controlador de host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiHostController.ts` | Controlador do ciclo de vida, handshake e RPC do host MCP App. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiHostControllerContract.ts` | Contratos de fases, escopo, feed e dependências do controlador de host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiHostTeardown.ts` | Sequência de encerramento com timeout de ui/resource-teardown antes de liberar sandbox. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiInstanceStore.ts` | Store em memória de disposições de UI derivadas da linha do tempo por sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiInteractionPorts.ts` | Conexão de ui/message, update-model-context, download-file e set-widget-state no AppBridge. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiPageManager.ts` | Gerenciador de páginas com teto de 30 tarefas, 64 sandboxes e suspensão em 5 min. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiResourceNotificationBus.ts` | Roteador em memória de notificações de recursos e tool calls por geração de instância. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiResourceSubscriptions.ts` | Gerenciador de leitura, listagem e assinatura de recursos MCP por geração ativa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiSampling.ts` | Ponte de sampling MCP com validação Zod, abort e tradução de erros JSON-RPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiSurfaceFeedStore.ts` | Store em memória do último resultado válido por superfície de UI de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiSurfaceStore.ts` | Store em memória da reivindicação ativa (inline ou side-pane) por superfície. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/app/pluginUiWidgetStateStore.ts` | Store em memória do estado de widgets de plugins por chave de superfície. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/components/PluginUiCard.tsx` | Componente âncora de card para webview de plugin UI com estados de carregamento/erro. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/components/PluginUiFollowUpDialogHost.tsx` | Diálogo de confirmação editável para mensagens follow-up disparadas por plugin sem gesto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/components/PluginUiLauncherItems.tsx` | Itens e linhas de launcher para instalar, habilitar e abrir painéis de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/components/PluginUiSidePane.tsx` | Contêiner de visualização em painel lateral para superfícies e tool calls de plugins. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/plugin-ui/components/PluginUiToolCallBlock.tsx` | Bloco visual de tool call MCP Apps com suporte inline, pin e painel lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/contract.example.ts` | Exemplos de apresentação e abertura de aba lateral para o contrato plugin-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/contract.ts` | Tipos, constantes de layout e geradores de chave/escopo do módulo plugin-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/buildPluginUiHostCapabilities.ts` | Construtor das capacidades do host MCP Apps e extensões experimentais ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/buildPluginUiHostContext.ts` | Construtor de hostContext MCP Apps e regras de restrição de displayMode. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginDisplayName.ts` | Formata o nome exibível do plugin removendo o sufixo de marketplace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiDownloadFile.ts` | Normaliza planos de download de arquivos e sanitiza nomes para ui/download-file. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiFollowUp.ts` | Monta prompt de follow-up de plugin anexando structuredContent JSON com limite de bytes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiImageBlocks.ts` | Valida blocos de imagem base64 (MIME e tamanho) e gera nomes de anexo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiInstancePolicy.ts` | Deriva instâncias lógicas de UI, substituição entre chamadas e política de auto-expansão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiLogicalScope.ts` | Resolve escopo lógico de instância plugin-ui combinando widgetSessionId e permissões CSP. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiModelContext.ts` | Serializa e faz parse de blocos de contexto de plugin no prompt. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiRowPolicy.ts` | Define se uma linha de ferramenta plugin-ui permanece fixada fora da área recolhida. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiStyleVariables.ts` | Mapeia tokens CSS do tema ZCode para variáveis padrão de estilo MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/pluginUiToolFeed.ts` | Reduz linhas de toolCall em snapshot de feed para painéis MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/domain/readPluginUiPresentation.ts` | Valida e extrai display.ui de linhas ToolCallRow via schema mcpToolDisplayUiSchema. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/hostPrimitives.ts` | Reexporta primitivas compartilhadas de transporte, plano de página e contexto de host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/index.ts` | Ponto de entrada público do módulo plugin-ui com componentes, hooks e utilitários. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/module.ts` | Manifesto de governança arquitetural declarando dependências e entrypoints de plugin-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/officeViewerOpen.ts` | Roteamento seguro e fila de abertura de planilhas .xlsx no painel do visualizador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/plugin-ui/sidePane/pluginUiSidePaneTab.ts` | Cria e ativa abas de plugin-ui no painel lateral evitando duplicação por escopo. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/preinstalled-tools/PreinstalledToolsDialog.tsx` | Diálogo React para baixar, atualizar, cancelar, excluir e configurar ferramentas pré-instaladas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/preinstalled-tools/contract.example.ts` | Exemplo de props fechadas para o contrato de PreinstalledToolsDialog. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/preinstalled-tools/contract.ts` | Define interface PreinstalledToolsDialogProps do módulo de ferramentas pré-instaladas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/preinstalled-tools/index.ts` | Reexporta o componente PreinstalledToolsDialog como entrypoint do módulo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/preinstalled-tools/module.ts` | Manifesto de governança arquitetural do módulo ui-preinstalled-tools. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/presentation/pptxRendererPreviewEngine.ts` | Adaptador de preview PPTX com materialização preguiçosa via @aiden0z/pptx-renderer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/presentation/presentationElementModel.ts` | Extrai modelo de elementos, células de tabela mescladas e hit-test em slides PPTX. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/presentation/presentationPdfPrintExport.ts` | Exporta apresentações PPTX para host oculto de impressão PDF resolvendo fontes seguras. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/presentation/presentationPreviewControls.ts` | Limites e funções de clamp para página e zoom no visualizador PPTX. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/presentation/presentationTextSelection.ts` | Extrai texto selecionado do DOM restrito aos limites do elemento PPTX ativo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/presentation/types.ts` | Tipos de documento, elementos, renderização e capacidades futuras do módulo presentation. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPaneCodeContent.tsx` | Renderiza conteúdo de código com Shiki/CodeViewer ou blocos Mermaid no painel. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/previewPaneCodeReview.ts` | Projeta comentário de code-review para foco de linha ou banner fora do intervalo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPaneContent.tsx` | Roteador principal de preview para código, diff, markdown, imagem, mídia, PDF e Office. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/previewPaneImageContent.tsx` | Visualizador de imagens e SVG com suporte a Retina, cópia, download e chat. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/previewPaneMarkdownContent.tsx` | Renderiza preview de Markdown com tooltip de seleção de texto para referência. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/previewPaneMediaContent.tsx` | Player simples de vídeo e áudio para o painel de visualização. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/previewPaneOfficeContent.tsx` | Carregador lazy com ErrorBoundary para visualizadores de planilhas e documentos Office. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPaneOfficeDocxContent.tsx` | Renderiza DOCX via docx-preview com escala responsiva e sanitização de links. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPaneOfficeLegacyDocContent.tsx` | Renderiza documentos via @extend-ai/react-docx WASM somente leitura com escala responsiva. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPaneOfficeXlsxContent.tsx` | Renderiza planilhas XLSX via @extend-ai/react-xlsx WASM com abas acessíveis e links seguros. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPanePatchFallbackContent.tsx` | Renderiza patch via DiffViewer ou fallback leve com syntax highlight Shiki. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPanePdfContent.tsx` | Wrapper com Suspense e lazy-loading para o componente PdfViewer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/previewPanePptxContent.tsx` | Wrapper com Suspense e lazy-loading para o componente PptxPreviewViewer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ArchiveGroupCard.tsx` | Card expansível de grupo de tarefas arquivadas com paginação, desarquivamento e exclusão. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ArchiveManagement.tsx` | Tela de gerenciamento de arquivo morto com busca, ordenação e filtro por projeto. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ChatRemoteFolderSelection.tsx` | Fluxo modal de seleção de diretório/projeto remoto antes de criar tarefa no chat. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ComposerSubmissionPendingContext.ts` | Contexto React que sinaliza envio pendente do composer durante troca de projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/HomeOnlyWorkspaceRows.tsx` | Lista de workspaces na tela inicial para alternar ou reconectar alvos remotos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ManagedWorktreesDialog.tsx` | Diálogo React para listar, abrir tarefas, podar e remover worktrees git gerenciados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/OfflineRemoteProjectRows.tsx` | Linhas placeholder de projetos remotos offline na barra lateral com ação de reconexão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectComposerMenu.tsx` | Menu do compositor para buscar, anexar, desvincular, criar ou editar projetos locais/remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectCreation.tsx` | Fluxo de criação de projeto virtual e registro de host/entrada remota com handoff. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectDirectoryProvider.tsx` | Provider React de diretório de projetos e baseline de não lidas por host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectEditor.tsx` | Diálogo de criação, edição, exclusão e restauração de projetos virtuais locais ou remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectFolderIcon.tsx` | Componente de ícone de pasta única ou múltipla conforme raízes e estado aberto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectFolderTrustDialog.tsx` | Diálogo de confirmação de confiança de diretórios antes de criar ou restaurar projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectIdentityHoverCard.tsx` | HoverCard React com detalhes de dispositivo, endereço, caminhos e estado de conexão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectManagement.tsx` | Tela de configurações para buscar, filtrar, ordenar, selecionar e remover projetos em lote. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectManagementRow.tsx` | Linha da lista de gestão de projetos com dispositivo, motivo e ações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectNode.tsx` | Wrapper ordenável e colapsável de projeto com suporte a drop de sessões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectNodeContent.tsx` | Conteúdo memoizado de projeto na sidebar com menus, ações e lista de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectRemovalDialog.tsx` | Diálogo de remoção de projetos com exclusão opcional de dados locais. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectSections.tsx` | Composição das seções de projetos ordenáveis e tarefas locais fora de projetos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectSidebarListHeader.tsx` | Cabeçalho da lista da sidebar com busca rápida e seletor de visualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectSidebarNavigation.tsx` | Navegação superior da sidebar com nova tarefa, automações, plugins e slot de extensão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectSidebarNode.tsx` | Container memoizado que conecta projeto virtual às ações de serviço e worktrees. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectTaskListContext.ts` | Contexto React com opções de apresentação e callbacks da lista de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/ProjectTaskRows.tsx` | Lista paginada de linhas de tarefas para visões de projeto, fixadas e cronológicas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/PurposeSections.tsx` | Seções colapsáveis e reordenáveis de Projetos e Tarefas na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemoteConnectionProgressSection.tsx` | Painel de progresso em etapas e erro copiável de conexão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemoteConversationDisconnected.tsx` | Banner de desconexão e compositor somente leitura para conversas remotas offline. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemoteHostSection.tsx` | Helper que formata o rótulo legível de um host remoto SSH/Docker/WSL/Server. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemoteProjectList.tsx` | Lista projetos remotos existentes em um host para adicioná-los à barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemoteProjectMenu.tsx` | Menu suspenso para abrir pasta local ou conectar workspace em dispositivo remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemoteProjectPicker.tsx` | Wrapper que combina RemoteProjectList com ProjectEditor para criação em host remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/RemovedProjects.tsx` | Seção colapsável de projetos locais removidos por soft-delete com botão de restauração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/SortableProjects.tsx` | Contexto dnd-kit para reordenação vertical de projetos não fixados na sidebar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/TaskGroupTaskMenu.tsx` | Submenu de contexto para mover tarefa entre grupos ou removê-la do grupo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/TaskGroupedView.tsx` | Visão agrupada de tarefas na sidebar com drag-and-drop, cabeçalhos fixos e rascunho. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/WorkspaceDragOverlay.tsx` | Overlay visual exibido durante o arraste de workspaces locais ou remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/archive-view.ts` | Helpers puros para agrupar e ordenar tarefas arquivadas por host e projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/contract.example.ts` | Exemplo mínimo de uso de moveTask seguido de readTree no contrato. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/contract.ts` | Contratos TypeScript e reexports de serviços e props da barra lateral de projetos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped-expansion.ts` | Persistência em localStorage dos IDs de grupos de tarefas recolhidos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped-view.ts` | Projeção pura de tarefas e estrutura de grupos em linhas da sidebar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/colors.tsx` | Componentes de ponto e distintivo colorido para grupos de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/draft-task-row.tsx` | Linha tracejada de rascunho de nova tarefa exibida na visão agrupada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/drag.ts` | Helpers dnd-kit de colisão, prévia de arraste, sticky header e animação FLIP. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/group-drag-overlay.tsx` | Overlay de arraste de grupo com título localizado, cor e contagem de tarefas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/group-item.tsx` | Item de grupo expansível com renomeação inline, menu de cor e proteção IME. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/group-title.ts` | Formata título de grupos, localizando grupos de sistema cron e off-peak. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/ids.ts` | Gera chave composta de tarefa a partir do workspace e taskId. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/model.ts` | Constrói árvore agrupada e calcula comando MoveGroupNode com âncora após arraste. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/shared.tsx` | Reexporta utilitários, constantes de estilo e tipos do módulo de grupos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/sticky-group-header-slot.tsx` | Slot animado para exibir ou ocultar cabeçalho fixo de grupo com atraso. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/sticky-group-header.tsx` | Cabeçalho fixo de grupo com troca de cor, colapso, nova tarefa e menu. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/task-context-menu-content.tsx` | Menu contextual de tarefa com mover, renomear, arquivar, copiar caminhos e feedback. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/task-item.tsx` | Wrapper memorizado de linha de tarefa e zona droppable para grupo vazio. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/task-row.tsx` | Linha de tarefa agrupada com indicadores de status, workflow, hover card e arraste. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/types.ts` | Define tipos de nós agrupados, paleta de cores e classes CSS compartilhadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/useGroupedDrag.ts` | Hook de ciclo de arraste agrupado com prévia FLIP e envio atômico. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/view.ts` | Transformações puras de árvore agrupada para mover, filtrar e consultar tarefas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/virtualized-group-task-list.tsx` | Lista virtualizada com react-virtual para grupos acima de 80 tarefas com medição. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/virtualized-scroll.ts` | Helper de scroll evitando reset espúrio para offset zero na montagem. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/grouped/virtualized-top-level-list.tsx` | Lista virtualizada para nós de topo acima de 80 grupos ou tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/index.tsx` | Componente principal da barra lateral de projetos, visões, criação e diálogos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/module.ts` | Manifesto arquitetural do módulo project-sidebar com dependências e entrypoints públicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/project-file-navigation.ts` | Resolve alvo de árvore de arquivos local ou remoto respeitando navegação vigente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/project-management-view.ts` | Projeção pura de linhas, motivos de desuso, filtros e resumo de remoção. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/project-tree-reader.ts` | Lê árvore local e árvores remotas por host atualizando entradas do diretório. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/projectOrder.ts` | Reconcilia e move ordem de projetos preservando itens offline e chaves migradas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/remote-navigation.ts` | Conecta e vincula workspace remoto com single-flight por host e validação de membro. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/remote-project-connection.ts` | Resolve preferência de projeto remoto recente e aciona reconexão ou wizard. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/task-mutation.ts` | Adapta leitura, mutações, prévia em lote e exclusão permanente de tarefas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/timelineDates.ts` | Calcula cabeçalhos de timeline por calendário local e início de semana regional. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useAppControlNavigation.ts` | Registra listener desktop de navegação externa com cancelamento via AbortSignal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useArchiveManagement.ts` | Gerencia desarquivamento e exclusão permanente em lote com prévia paginada e confirmação. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useHomeOnlyWorkspaces.ts` | Lista workspaces remotos no modo home-only com descarte de respostas antigas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useManagedWorktrees.ts` | Hooks de acesso a worktrees locais gerenciados e lista com controle de geração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectConnectionDiagnostics.ts` | Deriva erros de conexão por host combinando falhas de leitura e estado remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectDirectoryServices.ts` | Adapta serviço de diretório do projeto por hostId em interfaces de arquivo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectDisplayOrderSync.ts` | Sincroniza ordem visual de projetos desktop com o Window Host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectFileTree.ts` | Hook para abrir painel de arquivos de projeto ou tarefa com cancelamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectManagement.ts` | Orquestra fila de remoção, medição/expurgo de dados locais, desfazimento e restauração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectPinIntent.ts` | Mantém estado otimista transitório de fixação de tarefas até confirmação do host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectRemoteSync.tsx` | Gera ações de sincronização de skills, MCP e plugins para projetos online. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectSidebarPreferences.ts` | Persiste ordem, visão e expansão em localStorage com sincronia entre abas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectTaskActions.ts` | Adapta ações de renomear, fixar, arquivar e marcar não lida de tarefas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectTaskNavigation.ts` | Navega para tarefa local ou remota com guarda de geração e commit atômico. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectTree.ts` | Carrega e estabiliza árvore de projetos em single-flight com atividades ao vivo. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useProjectUnreadSignals.ts` | Gerencia sinais de tarefas não lidas, postergando no foco e limpando com CAS. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useRemoteProjectConnectionPresentation.ts` | Hook React para estado visual, erro e reconexão de projeto remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useRemoteWorkspaceConnectionGate.ts` | Hook que transforma chaves em reconexão em gate aguardável via Promise. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useSavedWorkflowProjectOptions.ts` | Deriva opções de projetos online para execução de workflows salvos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useTaskGroups.ts` | Hook React para leitura, registro em lote e mutação de grupos de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/useWebRemoteControlRendererActions.ts` | Executa ações remotas mobile de criar workspace, fixar e arquivar tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-sidebar/view-preference.ts` | Lê e migra preferência de visualização da barra lateral via localStorage. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/project-sidebar/view.ts` | Seletores da árvore de projetos, baseline por host e contagem de não lidos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-workflow/WorkflowRunPaneSaveSlots.tsx` | Conecta slots de salvar e reexecutar no painel lateral de workflow run. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-workflow/WorkflowRunSaveControls.tsx` | Componentes React e hooks de chip salvo, popover de salvar e reexecução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-workflow/contract.example.ts` | Exemplo mínimo de chamada ao controlador para salvar workflow concluído. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-workflow/contract.ts` | Interfaces de alvo, envio e controlador de salvamento de workflow runs. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-workflow/module.ts` | Manifesto de dependências e entrypoints do módulo UI project-workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/project-workflow/useWorkflowRunSave.ts` | Hook controlador para consultar, salvar e relançar workflows salvos via RPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/prompt-editor/ChatPromptActionMenu.tsx` | Menu popover '+' do composer para anexos, comandos rápidos, plugins e menções. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/prompt-editor/ChatPromptEditor.tsx` | Shell React do editor Lexical com layouts empilhado e inline e drag-drop. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/prompt-editor/useComposerToolbarFit.ts` | Hook que mede overflow via clone DOM e colapsa controles da barra por prioridade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/prompt-editor/usePromptEditorDragState.ts` | Gerencia estado global de arrastar arquivos internos e externos no composer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/quickpick/HighlightedMatchText.tsx` | Calcula intervalos correspondentes e destaca termos de busca em componentes React. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/quickpick/QuickPickCommandDialog.tsx` | Diálogo de paleta de comandos agrupada por seções usando cmdk. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/quickpick/TaskFindDialog.tsx` | Barra flutuante de busca em conversa ou alterações de arquivos do task. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/quickpick/conversationFindSearch.ts` | Funções puras de direção de navegação e wrap-around na busca em conversa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/quickpick/quickPickCommandIcons.tsx` | Mapeia identificadores de ícones do QuickPick para componentes lucide-react. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/quickpick/quickPickCommands.ts` | Fábrica das seções e itens de comando da paleta QuickPick. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/quickpick/quickPickStyles.ts` | Constantes de classes Tailwind compartilhadas pelos diálogos QuickPick. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/quickpick/taskFindNavigationState.ts` | Gerencia estado de índice ativo e contador de requisições de navegação de busca. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/quickpick/taskFindSearch.ts` | Indexa e filtra metadados de tarefas por conversa ou arquivos alterados. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/remote-connection-flow/contract.example.ts` | Exemplo de configuração de opções do fluxo de conexão remota para projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection-flow/contract.ts` | Contratos, normalizador de opções e tipo de progresso do fluxo remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection-flow/index.ts` | Hook principal que orquestra etapas, credenciais, upgrade e minimização de conexão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection-flow/module.ts` | Manifesto de dependências e entrypoints do módulo UI remote-connection-flow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection-flow/requestRemoteProjectConnection.ts` | Despacha intenção de reconexão remota ou abre o wizard com falha inicial. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection-flow/ui/RemoteConnectionProgress.tsx` | Contexto e cartão compacto de progresso minimizado da conexão remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/EditConnectionProfileDialog.tsx` | Diálogo React para validar e editar perfis SSH, WSL e Docker salvos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteConnectionConnectingStep.tsx` | Etapa React de conexão remota com fases, logs, instalação, atualização e credenciais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteConnectionHistoryInput.tsx` | Input React com popover filtrável de histórico para conexões remotas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteConnectionSelection.tsx` | Seletor React de dispositivos salvos, aliases SSH, WSL, Docker e novas conexões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteConnectionStateIcon.tsx` | Ícone React de nuvem representando estado de conexão remota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteConnectionTags.tsx` | Tags e tokens visuais React para tipo e status de conexão remota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteLinkRail.tsx` | Formatadores de alvo e dispositivo para barra de link remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemotePasswordInput.tsx` | Campo React de senha ou frase-secreta com alternância de visibilidade | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/RemoteTaskDeviceLabel.tsx` | Rótulo React exibindo dispositivo remoto e status da tarefa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/remoteConnectionHistoryPopover.ts` | Predicado que ignora clique externo no popover dentro do container | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/remoteConnectionLogScroll.ts` | Helpers de rolagem automática para viewport de logs de conexão remota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote-connection/sshHistorySuggestions.ts` | Extrai e deduplica sugestões de host, porta, usuário e chave SSH | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote/SourceServerBoundaryDialogContent.tsx` | Conteúdo de diálogo React explicando execução remota no servidor de origem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote/remoteWorkspaceController.ts` | Dispatcher de intenções para conectar, abrir, reconectar e fechar workspaces remotos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote/remoteWorkspaceProjection.ts` | Projeta dispositivos, workspaces abertos, histórico e contextos de execução remotos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/remote/useRemoteWorkspaceController.tsx` | Contexto e hooks React para prover controlador de workspace remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/replay.ts` | Barrel de re-exports para páginas estáticas de replay de workflows no navegador | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/request-security-edition/claim.ts` | Stub de edição para pré-aquecimento e prova de verificação de requisição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/request-security-edition/errors.ts` | Stub de edição para classificação e recuperação de erros de verificação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/request-security-edition/index.ts` | Componentes e reporter nulos de segurança de requisição por edição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/request-security-edition/messages.ts` | Mensagens i18n para erro de gateway 3007 e resposta vazia suspeita | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/request-security-edition/parity.ts` | Stub de asserções de paridade para verificação de requisição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/request-security.ts` | Define interface RequestSecurityWorkspaceTab para abas de workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/NetworkSection.tsx` | Seção React com polling, filtro e paginação de captura de rede | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/ResourceManagerApp.tsx` | Janela React do gerenciador de recursos com abas CPU, memória, armazenamento e rede | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/contract.example.ts` | Exemplo de montagem de props para ResourceManagerApp | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/contract.ts` | Tipos de abas e contrato de props do gerenciador de recursos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/module.ts` | Manifesto do módulo de UI do gerenciador de recursos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/resourceUsageParts.tsx` | Componentes React de medidor duplo e grupos de processos CPU/memória | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/resourceUsageView.ts` | Agrupa processos por categoria e formata porcentagens e bytes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/StorageCategoryDetail.tsx` | Detalhe React de arquivos por categoria de armazenamento com limpeza e abertura | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/StorageCategoryList.tsx` | Lista React de categorias de armazenamento com tamanhos e ação de limpeza | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/StorageCleanConfirmDialog.tsx` | Diálogo AlertDialog React para confirmar limpeza de categoria de armazenamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/StorageDiskCard.tsx` | Cartão React de volume de disco com barra segmentada, legenda e raízes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/StorageSection.tsx` | Aba React de armazenamento coordenando varredura, volumes, detalhes e limpeza | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/storageCategoryPresentation.ts` | Ícones, cores, soma por categoria, legenda e concatenação de caminhos de armazenamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/resource-manager/storage/useStorageUsage.ts` | Hook React de varredura e limpeza de armazenamento com cancelamento por inatividade | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/rewards/RewardsProvider.tsx` | Provider React que abre página de recompensas após login concluído | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/rewards/RewardsWebview.tsx` | Webview Electron de recompensas com injeção e revogação de contexto OAuth/JWT | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/DiffsWorkerPoolProvider.tsx` | Provider React de pool de Web Workers para renderização de diffs | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/GlobalDatabaseStartupLoading.tsx` | Tela React de progresso, bloqueio e erro na migração inicial do banco | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/PostUpdateReleaseNotesDialog.tsx` | Diálogo React exibindo notas de lançamento em Markdown após atualização | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/RootShell.tsx` | Casca raiz React montando filhos, diálogos globais e anexos de plugin | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/RootStartupLoading.tsx` | Tela e logotipo SVG animado de carregamento inicial do app | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/RootWorkspaceContent.tsx` | Layout React mantendo App montado e sobrepondo camada de configurações inerte | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/WorkspaceSettingsLayer.tsx` | Camada absoluta React que envolve SettingsPage com serviços do workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/accountConnectionLossSuggestion.ts` | Prepara e aplica sugestão CAS de troca quando conexão de plano falha | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/accountConnectionRefreshObserver.ts` | Observa transições de disponibilidade da conexão ativa e emite evento de perda | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/botsTaskBroadcast.ts` | Valida payloads de broadcast de tarefas de bots e mapeia status runtime | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/botsTaskStreamBroadcast.ts` | Valida e filtra eventos de streaming de bots para workspaces abertos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/oauthCachedSessionRestore.ts` | Aplica resultado de restauração de sessão OAuth e dispara alerta de reautenticação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/oauthLoginAttemptGuard.ts` | Guarda que ignora falha tardia de polling após login bem-sucedido | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/oauthProviderFamilySelectionRefresh.ts` | Corrige e atualiza seleção automática de plano na família de provedor pós-login | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/oauthTeamPricing.ts` | Consulta pacotes empresariais de equipe por família de provedor via serviço | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/openWorkspaceFolderEntry.ts` | Seleciona pasta via diálogo nativo ou navegador de diretórios do servidor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/reconnectRemoteWorkspaceHistoryEntry.ts` | Orquestra reconexão de workspace remoto salvo com credenciais, bind e ativação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/reconnectingRemoteWorkspaceLogs.ts` | Roteia logs de reconexão remota para chaves de workspace por requestId ou prefixo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/remoteWorkspaceSessionPersistence.ts` | Persiste e restaura sessões locais e remotas de abas de workspace no navegador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/rootPlatformWorkspaceSync.ts` | Sincroniza snapshot completo de workspaces e estados de conexão para controle remoto web. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/rootWorkspaceShellTarget.ts` | Resolve o workspace ativo e seu remoteSessionId mesmo sob abas de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/shareImportIntent.ts` | Modela intenção de importação de conversa compartilhada e mapeamento de erros apresentáveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/sourceServerUpdateNotifications.ts` | Controlador de toasts para notificar e acionar atualizações obrigatórias de Source Server. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/types.ts` | Tipos TypeScript para propriedades do Root, camada de configurações e controle remoto web. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useAccountConnectionLossNotification.ts` | Hook React que exibe toast quando a conexão da conta falha, permitindo troca. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useBotBroadcastEffects.ts` | Hook React que espelha broadcasts de tarefas de bots no store da UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useConversationWorkspaceActions.ts` | Hook React com ações para preparar, selecionar e criar tarefas em conversation workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useDesktopNativeThemeSync.ts` | Hook React que sincroniza o tema da barra de título nativa no desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useProviderAvailabilityLoginEntryGuard.ts` | Hook React que controla exibição da tela de login conforme disponibilidade de provedores. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useReconnectingRemoteWorkspaceLogs.ts` | Hook React que agrega logs de reconexão remota por chave de workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRemoteWorkspaceHistory.ts` | Hook React para restauração, reconexão em grupo, histórico e ciclo de workspaces remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRemoteWorkspaceTabLifecycle.ts` | Hook React que libera sessões remotas e atualiza vínculos ao trocar abas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRootOAuthEffects.ts` | Hook React que coordena restauração de sessão OAuth, polling, deep-link e expiração JWT. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRootPlatformEffects.ts` | Hook React de eventos da plataforma, importação de compartilhamentos, atalhos web e idioma. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRootProviderSettingsSnapshot.ts` | Hook React que conecta e mantém o snapshot de configurações de provedores. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRootProviderStateRefresh.ts` | Helper e hook React para atualizar o estado de runtime dos provedores. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/useRootWorkspaceActions.ts` | Hook React que orquestra abertura de projetos, criação de tarefas, logout e navegação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/root/zcodeJwtInvalidRestartMarker.ts` | Marca e consome indicador em localStorage de reinício por JWT inválido. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/AnnotationNumber.tsx` | Componente React de selo numérico para anotações com variantes pendente, enviada e comentada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/ConversationAnnotationMarks.tsx` | Overlay React via portal que desenha sublinhados e selos sobre seleções na timeline. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/SelectionCommentEditor.tsx` | Popover React com formulário para criar, editar ou excluir comentários em trechos selecionados. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/annotationActions.ts` | Exclui anotações com desfazer via toast e lê escopo de seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/contract.example.ts` | Exemplo tipado de construção de props para o componente SelectionCommentEditor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/contract.ts` | Reexporta o tipo SelectionCommentEditorProps derivado dos parâmetros de SelectionCommentEditor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/index.ts` | Barrel file público que reexporta componentes, hooks e utilitários de selection-comment. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/module.ts` | Manifesto de governança arquitetural declarando requisitos e entrypoints do módulo selection-comment. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/textAnchor.ts` | Ancora seleções DOM, extrai código Shadow DOM e fórmulas TeX, calcula retângulos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/selection-comment/useSelectionCommentSupport.ts` | Hook que consulta suporte a comentários de citação fail-closed no agente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/app/useSettingsScope.ts` | Hook dono do estado de escopo multi-dispositivo nas páginas de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/app/useSettingsScopeForm.ts` | Hook de formulário vinculado ao dispositivo atual para evitar vazamento entre escopos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/contract.example.ts` | Exemplo de uso da API de agrupamento e resolução de escopos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/contract.ts` | Tipos de contrato para escopo de configurações por dispositivo e estado fail-closed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/domain/scope.ts` | Funções puras de agrupamento, seleção padrão e resolução de escopo por dispositivo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/index.ts` | Barrel público do módulo settings-scope reexportando contrato, domínio, hooks e UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/module.ts` | Manifesto de dependências de governança arquitetural do módulo settings-scope. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/ui/SettingsScopeBlockedNotice.tsx` | Aviso fail-closed quando dispositivo selecionado está offline ou conectando em configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-scope/ui/SettingsScopeDevice.tsx` | Contexto React que restringe menu de escopo do formulário ao dispositivo atual. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/SettingsSearch.tsx` | Diálogo de busca global nas configurações com filtro de disponibilidade e navegação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/SettingsSearchTarget.tsx` | Contexto e hook para rolar, focar e destacar temporariamente linha buscada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/contract.example.ts` | Exemplo de resultado de navegação da busca de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/contract.ts` | Contrato tipado de resultado e exportações públicas da busca de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/index.ts` | Barrel público do módulo settings-search exportando diálogo, alvo e tipos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/module.ts` | Manifesto de dependências de governança arquitetural do módulo settings-search. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/settingsNavigationSearch.ts` | Normalização NFKC, geração de chaves Pinyin e casamento por subsequência na busca. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-search/settingsSearchIndex.ts` | Índice estático de itens pesquisáveis de configurações e suas regras de visibilidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-sync/SettingsSyncSelectionStep.tsx` | Etapa de UI para selecionar provedores e habilidades de outros agentes na sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings-sync/types.ts` | Tipos de estado da interface de fluxo de sincronização de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AddMarketplaceSourceDialog.tsx` | Diálogo de adição de marketplace com confirmação de risco e drag-and-drop desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationDesignPrimitives.tsx` | Primitivos visuais compartilhados de abas, banners, vazios e menu criar em automações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationEditView.tsx` | Página de criação e edição de automações agendadas, cron e histórico paginado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationIcons.tsx` | Wrappers padronizados de ícones Lucide para a interface de automações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationInstructionsComposer.tsx` | Composer de instruções de automação com textarea autoajustável e barra de ferramentas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationScheduleBadge.tsx` | Badge de agendamento com tooltip condicional via ResizeObserver apenas quando truncado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationScheduledTemplateIcon.tsx` | Ícone de template de automação agendada com fallback Lucide. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationSwitchToggle.tsx` | Controle switch acessível compartilhado entre automações agendadas e tarefas ociosas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationTemplateSkeletonGrid.tsx` | Grade de esqueleto animado durante carregamento dos templates de automação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationsMainBreadcrumbFrame.tsx` | Frame com barra de arrasto desktop e breadcrumb para rota principal de automações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/AutomationsSection.tsx` | Seção React para gerenciar automações agendadas, tarefas em horário ocioso e fluxos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/BrowserSettingsSection.tsx` | Seção React de configurações do navegador embutido, importação do Chrome e limpeza | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CodingPlanEmbeddedWebviewDialog.tsx` | Diálogo Electron com webview para checkout de planos, injeção de credenciais e IPC | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CodingPlanEntryButton.tsx` | Botão e hook React que bloqueiam entrada de upgrade até carregar inventário | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CodingPlanUpgradeDialog.tsx` | Coordenador React do diálogo de upgrade que atualiza provedores após compra concluída | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CodingPlanUpgradeDialogProvider.tsx` | Provedor de contexto React para abrir e observar o diálogo de upgrade | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CommandCard.tsx` | Cartão React de comando personalizado ou de plugin com edição e alternância | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CommandForm.tsx` | Formulário React para criar, validar e editar comandos personalizados por escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/CommandsSection.tsx` | Seção React para listar, filtrar, criar, editar e importar comandos por escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ComputerUseSection.tsx` | Seção React de controle do computador com alternância e fluxo macOS TCC | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/DataBaseDirControl.tsx` | Controle React para selecionar e salvar o diretório base de dados locais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/DynamicWorkflowModeSetting.tsx` | Seletor React para modo de fluxo dinâmico com padrão oferecido pelo servidor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/EnabledStatusFilterSelect.tsx` | Filtro seletor React por estado de ativação para listas de recursos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ExternalAgentImportDialog.tsx` | Diálogo React para descobrir e importar recursos de outros agentes externos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/FileTreeHtmlOpenSetting.tsx` | Alternador React para abrir arquivos HTML da árvore no navegador embutido | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/HookForm.tsx` | Formulário React para criar e editar hooks de ciclo de vida | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/HooksList.tsx` | Lista React de hooks por grupo com revisão de confiança, edição e importação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/HooksSection.tsx` | Seção React de hooks com escopo remoto, revisão de confiança e busca | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/InstalledPluginManagement.tsx` | Detalhes de hooks e metadados na tela de gerenciamento de plugins instalados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/McpFailurePresentation.tsx` | Popover React exibindo orientação e detalhes técnicos de falha de servidor MCP | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/McpServerForm.tsx` | Formulário React em modo visual ou JSON para configurar servidor MCP | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/McpServerList.tsx` | Lista React de servidores MCP com status, OAuth, confiança e toggle | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/McpSettingsSection.tsx` | Seção de configurações MCP com polling OAuth, confiança e grupos de plugin | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/MemorySettingsSection.tsx` | Página de configuração de memória por dispositivo e listagem por workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/MemorySettingsViewer.tsx` | Visualizador React com busca e lista de arquivos de memória do projeto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/MigrationCandidatesCard.tsx` | Cartão React de seleção e resultado da migração de sessões do Claude | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/MigrationSection.tsx` | Seção de migração de sessões do Claude com filtros de período e limite | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ModelProviderSection.tsx` | Seção de provedores de modelos com planos OAuth, templates e ordenação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/OffPeakEditActionsMenu.tsx` | Menu dropdown de ações para pausar, continuar ou excluir tarefa ociosa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/OffPeakEditView.tsx` | Tela de criação e edição de tarefas em horário ocioso com composer e histórico | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/OffPeakHistoryTab.tsx` | Aba de histórico exibindo execução, status, duração e sessão de tarefa ociosa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/OffPeakTaskList.tsx` | Grade de cartões de tarefas ociosas com status, posição na fila e menu | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/OffPeakTemplateIcon.tsx` | Mapeamento de ícones Lucide para templates de tarefas em horário ocioso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PersonalizationSection.tsx` | Editor de instruções globais do usuário com store de rascunho e limite em bytes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginAutoRecommendationSetting.tsx` | Toggle de configuração para recomendação automática de plugins | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginComponentGroups.tsx` | Renderizador de grupos de componentes de plugin por tipo e contagem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginConfigControls.tsx` | Controles de formulário para configuração de usuário de plugin com segredos e escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginInstallEmptyState.tsx` | Estados visuais de carregamento, busca vazia e lista vazia de plugins | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginScopeMenu.tsx` | Menu suspenso React para selecionar escopo de usuário ou workspace nos plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginStoreAvatar.tsx` | Componente React de avatar de plugin com fallback de ícone padrão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginStoreCard.tsx` | Cartão React de plugin na loja com instalação, atualização, confiança e switch. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginStoreDetailView.tsx` | Página React de detalhes do plugin com hero, prompts, componentes e permissões. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginStoreListView.tsx` | Lista React da loja de plugins com segmentos, busca e grupos recolhíveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginStorePage.tsx` | Contêiner React da loja de plugins orquestrando busca, detalhes, fontes e região. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginStoreSourcesDialog.tsx` | Diálogo React para listar, atualizar e remover fontes de marketplace de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginUninstallConfirmDialog.tsx` | Diálogo React de confirmação destrutiva para desinstalação de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/PluginsSection.tsx` | Seção React de configurações agregando escopo e abas de plugins, MCPs e habilidades. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ProactiveSuggestionsSetting.tsx` | Interruptor React para sugestões proativas de tarefas no modo escritório. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsBackButton.tsx` | Botão React reutilizável de retorno nas subpáginas de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsFormActions.tsx` | Contêiner React flexível para barra de ações de formulários de configuração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsFormTextarea.tsx` | Campo React de área de texto estilizado para formulários de configuração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsHeaderBreadcrumb.tsx` | Contexto, relator e barra React de breadcrumb no cabeçalho de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsPageParts.tsx` | Primitivas React de layout de configurações com seletor e prévia Shiki de tema. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsResourceGroup.tsx` | Cabeçalho e lista React com divisores para grupos de recursos nas configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsResourceGroupHeader.tsx` | Cabeçalho React de grupo de recursos exibindo título, contagem pluralizada e dica. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsResourceHeaderActions.tsx` | Barra React de ações de cabeçalho com importar, exportar, atualizar e criar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsScopeBadge.tsx` | Distintivo React indicando escopo padrão, usuário ou workspace com ícone. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsSearchInput.tsx` | Campo React de busca nas configurações com botão limpar e ação extra. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SettingsSegmentedTabs.tsx` | Abas React compactas estilo pílula para subpáginas de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ShortcutBindingRow.tsx` | Linha React de comando de atalho com gravador inline, escopo e limpeza. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ShortcutSearchBar.tsx` | Barra React de busca de atalhos por texto ou captura física de teclas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/ShortcutSettingsSection.tsx` | Seção React de configuração de atalhos com detecção de conflitos e restauração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SkillsSection.tsx` | Painel React de gestão de habilidades com diagnóstico, ativação, remoção e importação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SourceServerDeviceRow.tsx` | Linha React expansível de dispositivo remoto com barra de progresso e status. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SourceServerManagementPanel.tsx` | Painel React de gestão de dispositivos remotos, perfis, atualizações e migrações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SourceServerMigrationReportPanel.tsx` | Painel React de relatório de migração de workspaces com retry e abandono | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SourceServerUpdateActivity.tsx` | Componente React de progresso e lista de logs de atualização remota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/StatusDot.tsx` | Indicador visual React de status com ponto colorido ou spinner | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/SubagentReasoningField.tsx` | Seletor React de nível de raciocínio para subagentes com estados de carga | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/ui/src/settings/SubagentsSection.tsx` | Página React de gestão de subagentes, ferramentas, prompts e overrides de modelo | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/ui/src/settings/UsageStatsSection.tsx` | Seção React que alterna painéis de uso do app e Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/WindowsChromeImportConsentDialog.tsx` | Diálogo React de consentimento administrativo para importar dados do Chrome no Windows | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/WorkspaceFileSearchSection.tsx` | Editor React do arquivo .zcodeignore com sincronia de .gitignore e padrões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/WorkspaceHookTrustNotice.tsx` | Aviso React de revisão de confiança para hooks de workspace e worktrees | `packages/coding-agent/src/core/trust-manager.ts` | equivalente parcial |
| `packages/ui/src/settings/automationAgentConfigOptions.ts` | Helpers de seleção de modelo, modo e raciocínio em formulários de automação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationCardSchedule.ts` | Formatação de resumo de agendamento para cartões de tarefas automatizadas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationConfirmDialogPresentation.ts` | Classes CSS compartilhadas para diálogos de confirmação de automações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationEditDirtyState.ts` | Detecção de campos modificados pelo usuário na edição de automações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationEditLocalizedTitle.ts` | Sincronização de título padrão localizado ao trocar idioma na criação de automação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationEditValidation.ts` | Validação de campos obrigatórios e limpeza de erros no editor de automações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationFormat.ts` | Conversão entre cron builder e expressões, status e formatação temporal de automações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationStatusFilter.ts` | Filtros de status e redução de abas para tarefas agendadas e ociosas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationTemplateCatalog.ts` | Mapeamento de cenas remotas para catálogo localizado de templates de automação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/automationWorkspaceOptions.ts` | Resolução e reconciliação de chaves de workspace em formulários de automação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/browserImportSummary.ts` | Formatação de resumo e códigos de erro da importação do navegador Chrome | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/codingPlanUpgradeLoginRecovery.ts` | Estado de retomada do diálogo de upgrade Coding Plan após fluxo OAuth | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/commandWorkspaceScope.ts` | Reconciliação de escopo usuário ou projeto para editor de comandos na UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/commandsSettingsShared.ts` | Metadados de fonte e caminho padrão para configuração de comandos na UI | `packages/coding-agent/src/extensions/commands` | equivalente parcial |
| `packages/ui/src/settings/computerUseAvailability.ts` | Matriz de disponibilidade de Computer Use por plataforma desktop, remota ou web | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/cuaPermissionPreparation.ts` | Extração de permissões TCC ausentes ou obsoletas para solicitação de Computer Use | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/cuaPermissionRestartVerify.ts` | Polling de propagação tccd após reinício do helper de acessibilidade macOS | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/mcpSettingsShared.ts` | Conversão bidirecional entre formulário React, rascunho JSON e configuração MCP | `packages/coding-agent/src/extensions/mcp` | equivalente parcial |
| `packages/ui/src/settings/memoryUpdatedAt.ts` | Formatação localizada de timestamps relativos e absolutos para visualizador de memória | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ApiKeyInput.tsx` | Campo de entrada React mascarado com alternância de visibilidade para chave API | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/BigModelRegistrationHint.tsx` | Aviso React de conta BigModel não registrada com atalho para cadastro | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/CodingPlanStatusActions.tsx` | Botões React de login, desconexão e upgrade com desconto do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/CodingPlanStatusMeta.tsx` | Metadados React de renovação, expiração e ativação agendada de Coding/Start Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/Detail.tsx` | Detalhe de provedor na UI com planos, cotas, banners e card editavel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/InlineEditableProviderCard.tsx` | Card React com auto-save, guarda IME, reordenacao otimista e edicao inline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ModelConfigHelp.tsx` | Popover React de ajuda por campo com formatacao basica de markdown | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ModelEditorAdvanced.tsx` | Secao expansivel de configuracao avancada com foco automatico em erros | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/Navigation.tsx` | Barra lateral de provedores com agrupamento e reordenacao via dnd-kit | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/PresetProviderApiKeyBanner.tsx` | Botao banner de atalho para obter API key de provedor predefinido | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderApiFormatSelect.tsx` | Seletor UI de formato de API entre Anthropic e formatos OpenAI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderCardSections.tsx` | Subsecoes do card de provedor: cabecalho, conexao, API key e modelos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderDetailFeedback.tsx` | Contexto e viewport sticky de feedback toast para acoes de provedor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderDraftSave.ts` | Diff de rascunho de provedor e normalizacao de baseUrl duplicada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderFamilyModeHeader.tsx` | Cabecalho de familia de provedor e seletor entre plano individual e equipe | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderFormControls.tsx` | Linha de modelo com teste de conectividade, switch e dialogo de metadados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderLogo.tsx` | Mapeamento de icones SVG/PNG por tema claro ou escuro para provedores | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelDraftState.ts` | Gerenciamento de rascunho e overrides explicitos no editor de modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelMetadata.ts` | Validacao de rascunho de modelo e extracao esparsa de personalConfig | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelMetadataDialog.tsx` | Dialogo modal de edicao e criacao de metadados de modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelMetadataDialogActions.tsx` | Botoes de acao, switch de configuracao recomendada e alertas do dialogo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelMetadataFields.tsx` | Controles booleanos e editor JSON de altura fixa para campos de modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelModalityOptions.tsx` | Seletor de modalidades de entrada text, image, video e pdf do modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelReasoningLevelEditor.tsx` | Editor de chips ordenaveis e editaveis para niveis de raciocinio | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderModelSettingsGroups.tsx` | Agrupadores visuais e secao de niveis e mapeamento de raciocinio | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderStatusIndicator.tsx` | Indicador circular de status visual disabled, ready ou unavailable | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/ProviderTemplatePicker.tsx` | Grade de escolha de templates oficiais ou provedor customizado com retry | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/SectionLayout.tsx` | Layout split-panel de navegacao lateral e painel de detalhes com feedback | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/SortableProviderModelList.tsx` | Lista vertical ordenavel via dnd-kit isolando cliques em controles interativos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/StartPlanBalanceCard.tsx` | Card de saldo e barras de cota por modelo do Start Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/StartPlanCard.tsx` | Banner promocional do Start Plan com cota agregada e detalhes por modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/StartPlanQuotaStatusCard.tsx` | Wrapper fino que delega renderizacao para StartPlanBalanceCard | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/StatusCards.tsx` | Cartões de status, ações de login e métricas de cota de planos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/codingPlanEmbeddedWebview.ts` | URL, validação de origem e scripts de injeção para webview do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/codingPlanEnterpriseTiers.ts` | Formatação i18n e agrupamento por nível (Lite/Pro/Max) de planos empresariais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/codingPlanPricingCards.ts` | Tipos de login e resolução de provedor para upgrade do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/codingPlanProductPresentation.ts` | Normalização, agrupamento por ciclo e formatação monetária de produtos do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/codingPlanPurchaseAuth.ts` | Verificação de autenticação OAuth e resolução de provedor por família na compra | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/codingPlanStatusPanelViewState.ts` | Deriva estados de exibição, ação, saldo e carregamento do painel de status | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/constants.ts` | Constantes, especificações de provedores predefinidos e tipos de navegação do painel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/enterpriseCodingPlanProducts.ts` | Modelo de catálogo, descontos, cálculo de pedidos e status de pagamento empresarial | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/modelEditorControlStyle.ts` | Helper de classes CSS para controles e overrides no editor de modelos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/modelProviderActions.ts` | Confirmação de exclusão e atualização coordenada de provedores e planos na UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/oauthActions.ts` | Início do fluxo OAuth de provedor predefinido e telemetria de sucesso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/providerFamilyConnectionVisibility.ts` | Regras de visibilidade e estado de entitlement para conexões Start, Coding e Team | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/quotaModelDisplayName.ts` | Formata nomes de exibição de modelos em cartões de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useCodingPlanEntitlements.ts` | Hook React que consulta e atualiza entitlements Start e Coding por família | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useCodingPlanProducts.ts` | Hook React para cache, mesclagem e fallback de produtos do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useEnterpriseCodingPlanProducts.ts` | Hook React isolado por sessão para catálogo e preços de planos empresariais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useIdleTrigger.ts` | Hook React de temporizador ocioso com cancelamento e flush para inputs | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useModelConfigResolution.ts` | Hook React com controle de geração para resolução de configuração recomendada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useModelProviderNavigation.ts` | Hook React de grupos de navegação lateral, seleção e fallback de provedores | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useOptimisticReorder.ts` | Hook React de reordenação otimista serializada com limpeza ao trocar escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useProviderModelDraft.ts` | Hook React para rascunho, override, restauração e commit de modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/useStartPlanPreview.ts` | Hook React com cache de 24h para preview remoto do Start Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/model-provider-section/utils.tsx` | Chaves de navegação, ícones de provedor, busca fuzzy e foco de popover | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/offPeakUiPresentation.ts` | Apresentação UI de bloqueios, espera restante e rodapés de tarefas ociosas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/officialMarketplaceAutoRefresh.ts` | Controle de throttle de 10 minutos para atualização automática do marketplace oficial | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginCapabilityProjection.ts` | Filtragem e agrupamento por escopo e fonte de plugins, skills e comandos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginConfigPatch.ts` | Monta patch incremental de opções de plugin preservando valores sensíveis e defaults | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginCreatorPrefill.ts` | Preenche prompt inicial com menção confiável ao plugin oficial plugin-creator | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginEnabledChange.ts` | Executa callback pós-alteração de plugin apenas após confirmação RPC vigente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginManagedResourceGroups.ts` | Agrupa recursos de plugins e projeta status runtime de servidores MCP | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginSearch.ts` | Busca textual e por pinyin com cache limitado para nomes de plugins | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginSlashCommandRefresh.ts` | Mescla comandos customizados atualizados aos slash commands sem sobrescrever nativos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginSourceLabel.ts` | Resolve rótulo de origem (marketplace ou embutido) de plugins instalados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginStoreListing.ts` | View model, ordenação, compatibilidade de engine e visibilidade regional da loja | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/pluginStoreTryPrompt.ts` | Constrói menção e prompt inicial para experimentar plugin da loja | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/recommendedPlugins.ts` | Exporta o identificador do marketplace padrão a partir de JSON estático | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/AutomationsPageTitleSwitch.tsx` | Título com abas acessíveis por teclado entre automação e workflows | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowArgsTable.tsx` | Tabela editável de parâmetros de workflow com campos e botão adicionar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowArtifactChips.tsx` | Faixa de chips para abrir artefatos produzidos em execuções de workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowCard.tsx` | Cartão de workflow salvo com badge de última execução e menu | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowDetailHeader.tsx` | Cabeçalho da página de detalhe de workflow com ações principais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowDetailView.tsx` | Visão de detalhe de workflow com abas definição, histórico e script | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowGlobalGroup.tsx` | Grupo de workflows globais com lista, detalhe e diálogos de ação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowLaunchDialog.tsx` | Diálogo modal para preencher parâmetros e iniciar execução de workflow | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowMetaForm.tsx` | Formulário de metadados do workflow: descrição, quando usar e parâmetros | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowMoveDialog.tsx` | Diálogo para mover workflow global para um projeto local selecionado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowProjectGroup.tsx` | Grupo de workflows por projeto com watch de diretório e ações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowRunHistoryPanel.tsx` | Painel de histórico de execuções de workflow com status, duração e tokens | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/SavedWorkflowsSection.tsx` | Seção principal do hub de workflows salvos agregando grupos e navegação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/automationsPageTabMemory.ts` | Persistência em sessionStorage da aba ativa na página de automações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/globalWorkflowGroupHelpers.ts` | Helpers puros para resolver alvos e projetos de execuções globais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/savedWorkflowArgsForm.ts` | Funções puras de conversão e validação para parâmetros e padrões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/savedWorkflowContract.ts` | Tipos compartilhados entre seção, grupos e aberturas de workflows salvos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/savedWorkflowLaunchPrompt.ts` | Construtores de prompts bilíngues para criar, revisar e promover workflows | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/savedWorkflowRunHistory.ts` | Helpers puros para agrupar, rotular e formatar histórico de execuções | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/useSavedWorkflowGlobalGroup.ts` | Hook de estado e ações CRUD para o grupo de workflows globais | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/useSavedWorkflowLauncher.ts` | Hook que cria sessão vazia, envia startSavedWorkflow e recolhe em erro | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/useSavedWorkflowProjectTargets.ts` | Hook que memoriza coordenadas RPC, diálogo e navegação do projeto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/useSavedWorkflowPromote.ts` | Hook que cria sessão com prompt inicial para promover workflow a global | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/useSavedWorkflowRunOpeners.ts` | Hook compartilhado com regras de abertura para execuções e artefatos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/saved-workflows/useSavedWorkflowsDirectoryWatch.ts` | Hook que observa diretório de workflows com debounce para recarregar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/settingsPageConfig.ts` | Configuração de grupos, seções e disponibilidade por plataforma nas configurações | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/settings/settingsResourceRowInteraction.ts` | Helper de atributos de acessibilidade para linhas clicáveis sem conflito | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/settingsSourceWorkspace.ts` | Helpers de filtragem e escopo de workspace por servidor de origem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/sourceServerDeviceList.ts` | Ordenação congelada e busca de dispositivos de servidor de origem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/sourceServerManagementPresentation.ts` | Mapeamento de status e fases de migração para chaves i18n | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/AppUsageDailyModelTrendChart.tsx` | Gráfico Recharts de tendência diária de tokens por modelo no app | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/AppUsageModelUsagePieChart.tsx` | Gráfico de rosca Recharts mostrando distribuição de tokens por modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/AppUsagePanel.tsx` | Painel de uso local do app com resumo vitalício, heatmap e gráficos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/CodingPlanUsageBarChart.tsx` | Gráfico de barras empilhadas para métricas de uso do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/CodingPlanUsageLineChart.tsx` | Gráfico de linhas para velocidade e séries temporais do Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/CodingPlanUsagePanel.tsx` | Painel completo do Coding Plan com cotas, atividade, tendências e saúde | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/UsageChartLoadBoundary.tsx` | Fronteira de erro e Suspense para carregamento preguiçoso de gráficos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/UsageHeatmap.tsx` | Componente React de mapa de calor diário, semanal e cumulativo de uso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/UsageHeatmapCells.tsx` | Colunas e células visuais com tooltip e nível de cor do heatmap | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/UsageStatsErrorNotice.tsx` | Aviso inline de erro em uso distinguindo erro de plano e credencial | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/appUsageChartPalette.ts` | Paleta cíclica de seis tokens CSS para gráficos de modelos de uso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/appUsageModelPieChartViewModel.ts` | ViewModel que agrupa modelos em até seis fatias para gráfico de pizza | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/codingPlanUsageChartSeries.ts` | Construtores de séries de linha para créditos, tokens e ferramentas Coding Plan | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usage-stats/usageStatsUiParts.tsx` | Formatadores Intl defensivos, cartões de métrica e estado vazio de estatísticas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/useAutomationTemplates.ts` | Hook que carrega cenas de automação e registra templates agendados rejeitados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/usePluginUninstall.ts` | Hook de confirmação e execução para desinstalação de plugins nas configurações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/useShortcutKeySearch.ts` | Máquina de estados para buscar comandos pressionando combinação de teclas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/useShortcutRecording.ts` | Hook de captura global de teclas com checagem de duplicidade e conflito | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/useWorkspaceHookInlineTrust.ts` | Hook de aprovação inline de hooks de workspace com guarda de prontidão RPC | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/workspaceHookReviewCommands.ts` | Comandos de revisão e concessão de confiança para hooks de workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settings/workspaceHookTrustState.ts` | Helpers puros para término de revisão, códigos i18n e silenciamento obsoleto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settingsCodePreview.tsx` | Seção de aparência com tema, tamanho de fonte e prévia de código | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/settingsPageHelpers.tsx` | Seções de configurações gerais, autoarquivamento, proxy, idioma e comportamento do agente | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/shortcuts/bindings.ts` | Núcleo puro de atalhos DOM: filtro IME, gravação e resolução efetiva | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/composerShortcuts.ts` | Resolução de atalhos de envio e nova linha no escopo do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/conflicts.ts` | Lista negra de teclas reservadas, equivalência física e substituição por roubo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/contract.example.ts` | Exemplo de consumo do contrato de atalhos por ID de comando | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/contract.ts` | Reexportação dos tipos públicos de contrato do módulo de atalhos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/label.ts` | Formatação de combinações de atalho em tokens e rótulos por plataforma | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/module.ts` | Manifesto de governança arquitetural e entrypoints públicos do módulo shortcuts | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/shortcuts/useShortcutBindings.ts` | Hooks React para ler tabela efetiva e rótulo de comando de atalho | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/ConversationHost.tsx` | Host de conversa flutuante, minimizado ou em tela cheia sem remontar DOM | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/ConversationTab.tsx` | Aba fixa da conversa no cabeçalho do modo de visualização completa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/ToggleButton.tsx` | Botão de alternância para entrar ou sair da visualização completa do painel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/anchorPreference.ts` | Leitura e gravação em localStorage da âncora preferida da janela flutuante | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/contract.example.ts` | Exemplo de uso do controlador e estado derivável de visualização completa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/contract.ts` | Tipos de contrato de superfície, âncoras flutuantes e bolhas de resposta | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/conversationPanePresentation.ts` | Contexto React de apresentação docked ou floating do painel de conversa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/index.ts` | Barrel de exportação pública do módulo de visualização completa do painel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/model.ts` | Cálculo puro de geometria, ancoragem, preview e estado de bolha de resposta | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/module.ts` | Manifesto de governança arquitetural do módulo side-pane-full-view | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/side-pane-full-view/useSidePaneFullView.ts` | Hook que gerencia estado por owner de visualização completa e abertura do painel | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/sidebar-activity/SidebarBottomActivity.tsx` | Árbitro somente leitura do slot inferior entre banner promocional e aviso global | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/slashCommandHelpers.ts` | Helpers Lexical de sugestões e substituição de token para comandos barra | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/slashCommandPanelSections.tsx` | Hook que monta seções de comandos, habilidades e subagentes no painel barra | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/store/StoreProvider.tsx` | Provider React do store Zustand principal e hooks com fallback padrão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/TabStoreProvider.tsx` | Provider React do store de abas por janela com ponte opcional E2E | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/alertDialogStore.ts` | Store Zustand de diálogo de alerta único baseado em Promise | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/automationManagementStore.ts` | Store Zustand de CRUD, execução imediata e histórico de automações por workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/browserRecentVisitsStore.ts` | Store de histórico recente do navegador embutido com sincronia via localStorage | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/codeCommentPreviewStore.ts` | Store Zustand de comentários em prévia de código agrupados por workspace e arquivo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/codingPlanQuotaResetState.ts` | Coordenação multi-janela de reset de cota Coding Plan com claim e broadcast | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/commandsStore.ts` | Store Zustand de comandos por workspace e authorityKey contra colisão remota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/composerAttachmentUploadStore.ts` | Store em memória de uploads de anexos do composer por escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/confirmDialogStore.ts` | Store Zustand para fila e preparação assíncrona de diálogos de confirmação na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/conversationShareSelectionStore.ts` | Store Zustand para seleção de turnos, acesso e progresso de compartilhamento web. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/dynamicWorkflowAvailabilityStore.ts` | Store Zustand que cacheia snapshot de disponibilidade de workflows dinâmicos no renderer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/embeddedBrowserPermissionStore.ts` | Store Zustand com fila de permissões para o navegador embutido no desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/hooksStore.ts` | Store Zustand de CRUD e alternância de hooks por workspace e autoridade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/index.ts` | Fábrica do store Zustand global com preferências, OAuth, cota e broadcast multi-janela. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/mcpStore.ts` | Store Zustand que gerencia configurações, escopos, alternância e status de servidores MCP. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/mcpStoreDesktop.ts` | Adaptadores RPC de leitura, escrita e migração MCP para desktop e remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/mcpStoreHelpers.ts` | Utilitários de armazenamento local, IDs determinísticos e diff de lista MCP. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/mcpStoreMigration.ts` | Migração de configurações MCP legadas do localStorage para o diretório zcodeagentmcp. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/mcpStoreStatusList.ts` | Mapeamento e mesclagem de snapshots de status runtime para servidores MCP na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/modelTrajectoryStore.ts` | Ponte Zustand para abrir o painel lateral de trajetória de modelo por workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/offPeakTaskStore.ts` | Store Zustand de tarefas fora de pico com fila serializada de elegibilidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/pluginManagementStore.ts` | Store Zustand para gerenciamento de marketplaces, plugins, confiança e descrição sob demanda. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/pluginManagementStoreEnabled.ts` | Helper de alternância otimista com rollback e controle de concorrência para plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/pluginManagementStoreLoading.ts` | Deduplicação de carregamento, operações por workspace e pub/sub de invalidação de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/pluginStore.ts` | Store Zustand legado de marketplaces e instalação ou remoção de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/remoteWorkspaceSessionStore.ts` | Store Zustand de sessões remotas mapeando workspacePath e workspaceIdentity a serviços RPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/savedWorkflowStore.ts` | Cache Zustand por workspace para workflows salvos e histórico recente de execuções. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/serviceAuthorityKey.ts` | Gerador monotônico via WeakMap de IDs de autoridade por instância de serviço. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/skillStore.ts` | Store Zustand que cacheia listagem e ativação de habilidades por autoridade e provedor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/sourceServerDisplayNameRegistry.ts` | Registro externo com WeakMap para nomes de exibição de servidores Source remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/sourceServerStatusRegistry.ts` | Registro externo com WeakMap agregando status de conexão de servidores Source remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/sourceSettingsServiceStore.ts` | Registro externo por sourceServerId para serviços de configuração remota com admissão única. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/subagentsContextStore.ts` | Store Zustand particionado por autoridade, workspace e provedor para listas de subagentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/subagentsStore.ts` | Store Zustand singleton de CRUD e atualização cruzada de subagentes na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/subagentsStoreLoading.ts` | Deduplicação de requisições em voo e controle de obsolescência para subagentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/tabStore.ts` | Fábrica de store Zustand por janela para abas, expansão e restauração de workspaces. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/tabWorkspaceIdentity.ts` | Função pura de correspondência de abas por caminho, workspaceIdentity e remoteSessionId. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/taskQueryCacheStore.ts` | Cache Zustand de listas paginadas de tarefas com overlay de não-lidas e invalidação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/whiteboardStore.ts` | Store Zustand de quadros brancos por workspace com traços e desfazer/refazer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/workflowRunSavedStore.ts` | Cache Zustand de workflows salvos por execução com deduplicação em voo e geração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/workspaceHookReviewStore.ts` | Store Zustand de bindings e monotonicidade para revisão de hooks em workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/store/zcodeSessionStore.ts` | Compõe store Zustand de sessão por workspace com slices, ponte E2E e diagnósticos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/store/zcodeSessionStoreNavigation.ts` | Slice de navegação com histórico voltar/avançar e emissores de intenção e confirmação. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/store/zcodeSessionStoreSelectors.ts` | Seletores e isolamento de estado por identidade remota ou caminho do workspace. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/store/zcodeSessionStoreTaskSlice.ts` | Slice Zustand de tarefas com fila de permissões, elicitação, uso, retry e exclusão. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/store/zcodeSessionStoreTypes.ts` | Tipos, interfaces, constantes e fábricas padrão para o store de sessão UI. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/store/zcodeSessionStoreWorkspaceSlice.ts` | Slice Zustand de workspace para rascunhos, worktrees, troca de modelo e opções. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/task-row-hover/TaskRowIdentityHoverCard.tsx` | Cartão hover de tarefa com caminho, atividade, branch Git e resumo de diff. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/task-row-hover/contract.example.ts` | Exemplo canônico de construção de props para o cartão hover de tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/task-row-hover/contract.ts` | Contrato TypeScript das props de entrada do cartão hover de tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/task-row-hover/index.ts` | Reexporta o componente e o contrato do cartão hover de tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/task-row-hover/module.ts` | Manifesto de governança arquitetural do módulo UI task-row-hover. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/terminal/TerminalSession.tsx` | Sessão xterm.js com PTY, resize com throttle, links, clipboard e persistência opcional. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/terminal/TerminalTabTrigger.tsx` | Botão de aba de sessão de terminal com máscara de título e fechar. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/terminal/sidePaneTerminalSessionRegistry.ts` | Registro singleton que preserva instâncias xterm e PTY entre trocas de workspace. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/terminal/terminalComposedInputFallback.ts` | Deduplicação de entrada IME e teclado móvel 229 para textarea do xterm. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/terminal/terminalDataTransform.ts` | Normaliza código ANSI 40m de redesenho do PSReadLine no PowerShell para 49m. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/terminal/terminalLinks.ts` | Extrai links HTTP em linhas quebradas do buffer xterm com pontuação balanceada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/terminal/terminalPanelState.ts` | Funções puras para criar, indexar e fechar sessões de terminal por workspace. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/terminal/terminalTheme.ts` | Converte tokens CSS do tema para rgba xterm e restringe cores herdadas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/test-actions.ts` | Registra ponte controlada de ações E2E em window.`__testActions` fora de produção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/updateReleaseNotes.ts` | Seleciona notas de versão por idioma com fallback inglês e formata data UTC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/updateStatusButtonLayout.ts` | Retorna classes Tailwind literais de container query por plataforma desktop para atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/updateStatusModel.ts` | Finaliza formatação de tamanho em megabytes do modelo de status de atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/useTaskListItemContextActions.ts` | Hook React com ações de contexto do item: copiar, gerenciador e config. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/useTheme.ts` | Hook React de tema (light, dark, system) com persistência localStorage e meta. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/AgentRuntimeExitBanner.tsx` | Banner React e hook que exibem saída inesperada do runtime em background. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/BotGroupDeliveryAction.tsx` | Provider e popover React para reenvio ou conciliação de entregas em grupo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/BotGroupMemberNamesContext.ts` | Contexto React com mapa de nomes de membros de grupo de bot. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/BotGroupSourceLabel.tsx` | Rótulo e popover React identificando remetente e provedor Feishu ou Lark. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/BotTopicPreparation.tsx` | Lista React de mensagens de tópico em preparação antes da aceitação. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ChannelMentionContent.tsx` | Renderizador React de menções confiáveis e lotes de mensagens Feishu ou Lark. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationAgentToolCallRow.tsx` | Linha React de chamada de subagente com ação para abrir painel lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationBackgroundWorks.tsx` | Painel React que lista trabalhos em segundo plano e botão de cancelar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationBottomDockTransition.tsx` | Wrapper de animação Motion entre modo chat e confirmação no rodapé. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationComposer.tsx` | Composer React v4 completo com rascunhos, anexos, menções, voz, modelos e envio. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/ConversationDraftEmptyState.tsx` | Estado vazio React com logo ZCode e saudação adaptativa por horário. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationDraftSuggestedPluginFlow.tsx` | Tipos e helpers de fluxo de resolução de plugins em prompts sugeridos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationDraftSuggestedPrompts.tsx` | Lista ou chips React de prompts sugeridos com popover de ação de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationDraftSuggestedPromptsContainer.tsx` | Contêiner React de prompts sugeridos com instalação, habilitação e cancelamento seguro. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationFileRewindDialog.tsx` | Diálogo React de pré-visualização e confirmação para reverter alterações em arquivos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationFileSummaryPanel.tsx` | Painel colapsável React de resumo de arquivos alterados, diff e rewind. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationGoalBanner.tsx` | Banner React compacto exibindo objetivo, estado e iteração do modo goal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationHeader.tsx` | Ações flutuantes React de cabeçalho de painel com badge de workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationHookDetailsAction.tsx` | Botão e popover React detalhando execuções de hooks, duração e bloqueios. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationImageFileMention.tsx` | Botão React para menção de imagem com diálogo de pré-visualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationPendingGuideList.tsx` | Lista React de mensagens de guia pendentes renderizadas como linhas de turno. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationQueuePanel.tsx` | Painel React de fila de mensagens com reordenação e bloqueio de edição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationQuotaBanner.tsx` | Banner React de cota, limite de modelo e desconto de plano pago | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationRowView.tsx` | Renderizador React por tipo de linha v4 com anexos, feedback e ferramentas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationSelectionTooltip.tsx` | Tooltip React de seleção de texto para citar, comentar e perguntar | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareConfirmationDock.tsx` | Dock React de confirmação, progresso e erros estruturados de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareContent.tsx` | Renderizador React de blocos de workflow e artefatos em compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareImportNotice.tsx` | Bloco somente leitura com divisor para histórico importado de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareReadonlyTimeline.tsx` | Timeline React somente leitura compartilhada entre página pública e importação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareSelectionPanel.tsx` | Painel flutuante React para selecionar turnos ao compartilhar parcialmente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareSuccessDock.tsx` | Dock React pós-publicação com URL, avisos e ações de abertura/cópia | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationShareWorkflow.tsx` | Renderizador somente leitura de tool calls de workflow em compartilhamentos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationStatusPanel.tsx` | Cápsulas de status de goal, plano, git e atividades com popovers e avatares | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/ConversationTimeline.tsx` | Timeline virtualizada com ancoragem de rolagem, memória por sessão e live tail | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/ConversationTurnGroup.tsx` | Agrupa turno com histórico colapsável, ferramentas, cartões de automação, ações e rodapé | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/ConversationTurnNavigator.tsx` | Trilho lateral virtualizado com barras e hover card para navegar entre queries | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationTurnRow.tsx` | Wrapper de linha de turno e extração de texto completo para cópia | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationUserInputBody.tsx` | Corpo expansível para mensagens longas do usuário com detecção de overflow via RAF | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationUserInputBubble.tsx` | Bolha de entrada do usuário delegando conteúdo, menções de canal e epílogo | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/ConversationUserInputContent.tsx` | Renderiza texto de usuário com chips tipados de menção, arquivos, plugins e comandos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationUserInputEpilogue.tsx` | Divide e colapsa o epílogo técnico anexado pelo motor em mensagens de subagente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ConversationWorkflowCompletion.tsx` | Cartão de conclusão de workflow com métricas, salvamento e prévia de artefatos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/ConversationWorkflowDigests.tsx` | Lista resumos de execução de workflows no fim do turno e ações associadas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/MarkdownSelectionTooltip.tsx` | Tooltip flutuante sobre seleção em Markdown para adicionar referência ou chat lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/OffPeakNewTaskEntry.tsx` | Banner e grade de modelos na tela inicial para tarefas ociosas gratuitas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/PendingCommandRecoveryBanner.tsx` | Banner oferecendo reenvio explícito ou descarte de comando perdido após reinício | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/PluginInstallCard.tsx` | Cartão interativo de confirmação para instalar ou habilitar plugin descoberto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/RemoteConversationAvailability.tsx` | Contexto e overlay inert que bloqueiam interação quando anexo remoto está indisponível | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/SelectionActionMenu.tsx` | Menu portal ancorado à seleção de texto para comentar, citar ou abrir chat lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/SessionPane.tsx` | Orquestrador React v4 da conversa com comandos CAS, rascunhos, share e highspeed | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/SessionPluginReferenceIconProvider.tsx` | Boundary React que carrega ícones de plugins apenas quando há referências | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/SessionSubscriptionErrorPanel.tsx` | Painel React de falha na assinatura com reconexão e rascunho de feedback | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/SubagentDrilldown.tsx` | Prévia React inline somente leitura das últimas saídas de subagente | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/V4ChatPane.tsx` | Wrapper React principal que compõe V4ConversationProvider e SessionPane | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/V4ConversationContext.tsx` | Contexto e providers React conectando serviços do workspace a leases v4 | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/V4InteractionDialogs.tsx` | Roteia interações pendentes para modais de permissão, plugin, elicitation ou userInput com telemetria. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/V4UserInputDialog.tsx` | Modal mínimo para respostas de opções ou texto livre em userInput v4. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/V4WorkspaceChatArea.tsx` | Hospedeiro de split workbench gerenciando árvore de panes, foco e bindings de sessão. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/WorkbenchPane.tsx` | Leaf pane do workbench com shell de foco, provider e guarda de restauração. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/WorkbenchSplitDivider.tsx` | Divisor arrastável de split pane via rAF e variáveis CSS sem rerender. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/WorkflowNotificationArtifactChips.tsx` | Barra compacta de chips de artefatos exibida no cabeçalho de notificação de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/WorkflowNotificationHoleRow.tsx` | Linha de notificação para lacuna de workflow com estados waiting, filled e left. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/WorkflowNotificationToolRow.tsx` | Linha unificada de notificação de workflow para terminal, escalation, stall, blocked e hole. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/WorkflowToolSummary.tsx` | Linha resumo de execução, ajuste ou preenchimento de lacuna em ferramenta de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/WorkspaceHookPendingBanner.tsx` | Indicadores popover de hooks e MCPs pendentes de revisão no composer do workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/ackActivationBarrier.ts` | Barreira de staging por tópico que retém frames até ativação do ACK RPC. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/activeTaskProvider.ts` | Resolve o provider ativo da tarefa priorizando metadados otimistas sobre cache do workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/agentConversationTransport.ts` | Transporte v4 de conversa sobre host RPC com handshake, barreira, anexos e TTFT. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/agentConversationTransportWorkflowRuns.ts` | Métodos de leitura do journal, artefatos e nós de workflow no transporte v4. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/agentSessionsIndexTransport.ts` | Transporte v4 de sessions-index por workspace com barreira de ACK e resync. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/agentV4ConnectionHandshake.ts` | Handshake único hello/clientHello em cache por proxy com negociação estrita de capabilities. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/assistantPreviewCards.ts` | Monta cartões de pré-visualização no último bloco completo ou interrompido de texto assistente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/assistantPreviewPptxAutoOpen.ts` | Máquina de estados para autoabrir prévia PPTX apenas após turno concluído em execução. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/attachmentUploadTransaction.ts` | Transação chunked begin/chunk/commit/abort com SHA-256, medição RPC e suporte a AbortSignal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/botGroupDeliveryContext.ts` | Contexto React que detecta interrupção de tópico de bot por nova mensagem. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/chatLoadingVisibility.ts` | Regras de supressão do spinner quando há permissão, AskUserQuestion, compact ou goalVerifier. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/commandAckObservability.ts` | Buffer circular em window para depuração de ACKs de comandos v4 em E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/commandFactory.ts` | Fábrica de envelopes v4 com UUIDv7, clientId/editorId persistidos e guardas CAS/epoch. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/CodeCommentAttachmentChip.tsx` | Pill e popover do composer listando comentários de código anexados com remoção individual. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/ContextAttachmentPill.tsx` | Pill reutilizável com hover card para exibir e remover anexos de contexto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/ConversationSelectionReferenceChip.tsx` | Chip de trechos e arquivos referenciados com numeração, hover sincronizado e edição inline. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/ElementMentionSyncPlugin.tsx` | Plugin Lexical que sincroniza tokens de elementos selecionados com a lista de contexto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/PptxElementReferenceChip.tsx` | Pill do composer para referências de slides e nós PPTX com abertura e remoção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/V4ComposerCuaEntry.tsx` | Botão condicional de Computer Use no composer montado apenas em plataformas suportadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/V4ComposerModeControls.tsx` | Seletor de modo do composer com Plan independente e confirmação para modo YOLO. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/V4ComposerToolbar.tsx` | Barra do composer v4 para modelo, pensamento, planos e janela de contexto. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/WebElementContextAttachmentChip.tsx` | Pill do composer exibindo elementos web capturados com seletor, role e URL. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/attachmentUpload.ts` | Converte anexos do composer para AttachmentRef via localPath direto ou upload em chunks. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/codeCommentPreviewSync.ts` | Sincroniza remoção de comentário de código entre store local e canal broadcast. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerAutoFocus.ts` | Função pura que decide auto-foco do composer entre focus-now, defer e skip. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerDraftRevision.ts` | Contador em memória por workspaceKey para invalidar sugestões atrasadas se o rascunho mudar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerDraftStore.ts` | Persiste e restaura rascunhos do composer por escopo em localStorage e memória | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerDraftWorkspaceTransfer.ts` | Transfere texto e anexos de rascunho ao trocar de workspace na UI | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerPromptContexts.ts` | Serializa e interpreta cinco blocos de contexto acoplados ao fim do prompt | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerSubmissionConfig.ts` | Congela configuração de submissão do composer e detecta modelo indisponível na sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/composerSubmissionSettlement.ts` | Mantém registro em memória de submissões pendentes entre desmontagens do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/configPickerState.ts` | Resolve estado aberto ou fechado dos seletores de modo modelo e raciocínio | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/conversationDropTarget.ts` | Encaminha eventos de arrastar e soltar da conversa para o composer ativo | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/draftModelMigration.ts` | Avalia migração automática de modelo no rascunho com marcadores locais e avisos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/draftWorkspaceDefaults.ts` | Projeta seleção estruturada de modelo para exibição na barra sem preencher lacunas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/escapeStop.ts` | Ignora Escape para interromper geração quando o evento fecha um diálogo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/followupModeSettings.ts` | Resolve modo de acompanhamento fila ou guia atalho oposto e dica visual | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/modelTriggerDisplay.ts` | Formata rótulos estruturados de provedor modelo e plano para o seletor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/newTaskDraft.ts` | Inicializa rascunho de nova tarefa com preferências recentes e importações compartilhadas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/onlineModelFallback.ts` | Confirma se transição de fallback de modelo refletiu na projeção autoritativa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/sessionConfigTaskCache.ts` | Sobrepõe configuração autoritativa da sessão sobre catálogo de opções do workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/toolbarShortcuts.ts` | Resolve e vincula atalhos globais de janela da barra do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useCodeCommentContexts.ts` | Hook React que gerencia comentários de código anexados por escopo do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useComposerAttachments.ts` | Hook React que coordena captura fila de upload invalidação e adoção de anexos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/composer/useConversationSelectionReferences.ts` | Hook React que sincroniza referências de seleção na conversa com linhas ativas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useDraftConfigControl.ts` | Hook central de controle de rascunho configuração transações promoção e migração | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useDraftModelReadinessGate.ts` | Portão de prontidão de modelos antes de pré-aquecer ou enviar no rascunho | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useDraftRuntimeRebuildGate.ts` | Bloqueia envio do rascunho com timeout durante reconstrução de runtime após descarte | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useDraftSessionPrewarm.ts` | Coordenador single-flight que pré-aquece promove retenta e limpa sessões de rascunho | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useOpenPptxElementReference.ts` | Hook React que abre visualização de elemento PPTX referenciado ou exibe aviso | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/usePptxElementReferences.ts` | Hook React que gerencia referências a elementos PPTX por escopo do composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/usePrimaryFollowupModifier.ts` | Store externo compartilhado que monitora tecla modificadora de envio na janela | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/composer/useWebElementContexts.ts` | Hook React de contextos de elementos web com ordinais estáveis e sincronização | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/configCommandBarrier.ts` | Barreira sequencial e escalonador coalescente entre comandos de configuração e envio | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationAssistantWorkItems.ts` | Pareia subagentes agrupa itens de resumo e calcula estatísticas de trabalho na UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationFindHighlightDom.ts` | Aplica destaques CSS Custom Highlight e rolagem para buscas no DOM da conversa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationFindIndex.ts` | Constrói índice de busca com cache por linha imutável e resolve ocorrências | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationGoalSummaryModel.ts` | Deriva resumo por iteração e tempo decorrido a partir do GoalState V4 | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationLayout.ts` | Seleciona classe CSS de largura máxima para layout vazio ou conversa ativa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationProjectionStore.ts` | Store reativo de projeção de conversa com reconexão, single-flight recovery e paginação | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationRowContext.ts` | Contexto React injetado com callbacks e configurações de renderização de linhas | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationRowSharing.ts` | Compartilhamento estrutural de objetos de linha via pool WeakRef entre snapshots | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareAttempt.ts` | Gestão de chave de idempotência e payload para tentativas de compartilhamento | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareItems.ts` | Constrói itens selecionáveis de turno completo para o diretório de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareMarkdown.ts` | Normaliza markdown compartilhado removendo citações locais e degradando imagens remotas em links | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareModeMotion.ts` | Define parâmetros de transição animada do painel de seleção de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareModePolicy.ts` | Política que desativa tooltip de seleção global durante painel de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareScrollbarMetrics.ts` | Calcula visibilidade, tamanho e deslocamento do indicador da barra de rolagem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationShareSelectionPanelLayout.ts` | Calcula e sincroniza altura máxima e âncora vertical do painel sobre o dock | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationStatusPanelModel.ts` | Monta modelo de painel de status com git, plano, subagentes e workflows ativos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationTimelineLiveTail.ts` | Separa último turno em fluxo normal da lista virtualizada e resume estado | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationTransportDelayE2E.ts` | Injeção de atraso de comando e ACK em builds E2E via window | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationTurnFlowItems.ts` | Agrupa linhas ordenadas do turno em itens intercalados de usuário, histórico e resposta | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationTurnNavigatorHelpers.ts` | Seletores memoizados, previews e cálculo de foco ativo para navegador de turnos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationTurnRenderUnitTypes.ts` | Tipos de unidade de renderização de turno e opções de construção | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationTurnRenderUnits.ts` | Constrói e memoiza unidades de renderização de turno em partições história e cauda | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/conversationTurnWorkSegments.ts` | Divide turnos guiados em segmentos visuais de trabalho com status e duração | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/conversationWorkDuration.ts` | Formata duração de trabalho por unidade de tempo respeitando separador por idioma | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/draftSuggestedPromptItems.ts` | Mapeia configurações de cena para itens localizados de prompt sugerido em rascunho | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/draftSuggestedPromptPrefill.ts` | Preenche prompt sugerido com menção de plugin verificando disponibilidade no catálogo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/featureSuggestedPromptRotation.ts` | Gerencia rotação de prompts sugeridos entre painéis evitando duplicatas e ícones repetidos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/featureSuggestedPrompts.ts` | Catálogo estático de prompts sugeridos para modos escritório e programação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/highspeed/HighSpeedDiffusionCanvas.tsx` | Canvas 2D de efeito mosaico difuso para transição visual de modo highspeed | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/highspeed/highSpeedDiffusion.ts` | Funções puras de distância superelíptica, progresso e parsing de cor CSS para canvas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/index.ts` | Barrel file que reexporta stores, transportes, contexto e componentes v4 da UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/interactionAutoResolutionCommand.ts` | Envia comando idempotente de pausa de autoresolução e rastreia interação do usuário | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/legacyChatViewTypes.ts` | Tipos mínimos legados de busca na conversa mantidos após remoção do ChatView | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/mapSessionSummaryToTaskMeta.ts` | Converte SessionSummary do índice de sessões em metadados de tarefa da barra lateral | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/mcpUnavailableBannerNotice.ts` | Detecta chamada MCP oficial mais recente indisponível em partições de linhas para banner | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/messageTimeLabel.ts` | Formata e faz cache de rótulos horários de mensagens com ciclo 12h/24h | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/officeSuggestedPrompts.ts` | Lista estática de prompts recomendados com categorias desenvolvimento, escritório, finanças e utilidades | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/paneLayoutPersistence.ts` | Sanitiza, migra v1 e persiste layout de painéis divididos em localStorage | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/paneLayoutStore.ts` | Store Zustand do layout de painéis com restauração apenas em reload e persistência | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/paneLayoutTree.ts` | Foco, validação de restauração e abertura de sessão em árvore de painéis | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pendingCommandRegistry.ts` | Registro persistente em localStorage e reconciliação de comandos v4 pendentes | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pendingCommandReplay.ts` | Extrai descritores de replay e digest FNV-1a para comandos sensíveis | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pendingCommandWorkspace.ts` | Resolve chave de workspace para filtrar comandos pendentes por projeto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pendingGuideProjection.ts` | Separa itens de guia pendentes da fila futura visível na UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pendingInteractionAdapter.ts` | Adapta interações v4 de permissão e entrada para diálogos legados | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pluginReferenceIconContext.tsx` | Contexto React que expõe ícones e nomes de plugins da sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/pluginReferenceIconProjection.ts` | Projeta mapa de ícones de plugins restrito à autoridade da sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/promptScrollFocusPolicy.ts` | Define quando envio no composer deve rolar a timeline ao fim | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/replaceableConversationTransport.ts` | Proxy substituível que preserva identidade de transporte v4 durante reconexões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/savedWorkflowHubContext.tsx` | Contexto React para abrir workflows salvos e navegar até execuções | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/sessionDataLayer.ts` | Camada de dados com contagem de referências e keep-warm por sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/sessionQuotaBannerDismissalStore.ts` | Store em memória com capacidade limitada para dispensas de banner de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/sessionQuotaBannerState.ts` | Calcula estado, prioridade e chave de dispensa de banners de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/sessionsIndexRegistry.ts` | Registro com contagem de referências para stores de índice de sessões | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/sessionsIndexStore.ts` | Store de índice de sessões com detecção de lacunas e recuperação | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/slashCommands.ts` | Parser de barra para comandos compact, goal, side e btw no composer | `packages/coding-agent/src/core/slash-commands.ts` | equivalente parcial |
| `packages/ui/src/v4/splitPaneEntryContext.tsx` | Contexto React que habilita ou desabilita arraste de sessões na barra lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/staleAuthorityRecovery.ts` | Detecta códigos de erro de autoridade obsoleta para acionar resync | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/startPlanQuotaBuckets.ts` | Funções puras de filtragem e cálculo de razão para buckets de cota | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/startPlanQuotaReminderStore.ts` | Store em memória e localStorage para deduplicar lembretes de cota baixa | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/taskListItemStabilization.ts` | Estabiliza referências de itens da lista por igualdade estrutural profunda | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/taskListMembershipVersion.ts` | Contador externo de versão para reavaliar pertencimento na lista de tarefas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/taskListRowActivity.ts` | Anexa e mescla metadados transitórios de atividade nas linhas de tarefas | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/ConversationTelemetryAttachment.tsx` | Anexo React com escopo de workspace que gerencia supervisores de telemetria | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/conversationPromptTelemetry.ts` | Normaliza modelo e provedor para detalhes extras de telemetria de prompt | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/conversationTelemetryParityE2E.ts` | Ponte E2E que executa cenários de paridade na telemetria v4 | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/conversationTelemetrySupervisor.ts` | Subclasse React do motor de telemetria conectando observadores e erros de chat | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/local-ttft/contract.example.ts` | Exemplo que cria observador de TTFT local sem envio à nuvem | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/local-ttft/contract.ts` | Ponto de entrada público do módulo local-ttft-renderer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/local-ttft/localTtftFacts.ts` | Mescla monotonicamente fatos parciais de TTFT recebidos do CLI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/local-ttft/localTtftObserver.ts` | Observador no renderer que mede TTFT ponta a ponta até o primeiro texto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/local-ttft/localTtftRecord.ts` | Constrói registros de TTFT local com calibração de relógio entre processos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/local-ttft/module.ts` | Manifesto de governança arquitetural do módulo local-ttft-renderer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/useSessionOpenArmsTelemetry.ts` | Hook React que mede latência de abertura de sessão até após pintura | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/telemetry/useSessionSubscriptionErrorTelemetry.ts` | Hook React que reporta erros visíveis de assinatura de sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/timelineRowHeightCache.ts` | Cache LRU limitado de alturas medidas para virtualização da timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/timelineScrollAnchor.ts` | Máquina de estados pura de ancoragem e prefetch na rolagem da timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/toolCallRowAdapter.ts` | Converte linhas v4 de chamada de ferramenta para nós da UI legada | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/topicInputMessages.ts` | Expande mensagens agrupadas de tópico em linhas individuais para exibição | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/topicPreparationRenderUnits.ts` | Injeta preparações pendentes de tópico nas unidades de renderização da timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/topicWireDecoder.ts` | Decodificador no renderer com portão fail-closed e remontagem de quadros de tópico | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/transport.ts` | Interface de transporte ConversationTransport que abstrai IPC desktop e WebSocket | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useAssistantPreviewCardsForRow.ts` | Hook React que carrega alterações de arquivo para cartões de prévia Markdown/HTML | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useComposerTextInsertApplied.ts` | Hook React que aguarda aplicação de inserção programática de texto no composer | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useConversationProjection.ts` | Hook useSyncExternalStore que assina o store de projeção da sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useConversationTimelineFind.ts` | Hook React de busca incremental, destaque DOM e auto-carregamento na timeline | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useDraftSuggestedPluginActionPopover.ts` | Hook React que gerencia estado e temporizadores de popover de ação de plugin | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useDraftSuggestedPromptItems.ts` | Fecha useMemo de sugestoes de prompt de rascunho baseadas nas cenas do cliente. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/usePaneSessionPersistence.ts` | Persiste e restaura em localStorage a sessao ativa por workspace no reload. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/usePendingCommandRecovery.ts` | Reconcilia comandos pendentes v4 no snapshot e ao reconectar stream live. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useSessionsIndex.ts` | Hook React que instancia e assina SessionsIndexStore por workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useTreemappingConversationMessage.ts` | Adapta toolCalls do ultimo turno assistente v4 para o painel Treemapping. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useV4SessionQuotaBanner.ts` | Combina erros v4 e entitlement para controlar banner e upgrade de cota. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/useWorkspaceSessionsIndexItems.ts` | Agrega resumos de sessoes de multiplos escopos com estabilizacao de referencias. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/windowControllerTaskListRegistry.ts` | Observador compartilhado de frames de controller com cache seletivo de listas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workbenchDragDrop.ts` | Serializa e valida payload MIME para arrastar sessoes no workbench. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workbenchGroupStore.ts` | Store Zustand com persistencia local para grupos de sessoes em paineis divididos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/workbenchLayout.ts` | Calcula retangulos CSS planos por variaveis de split a partir da arvore. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/v4/workbenchSessionPlacement.ts` | Coordena abertura de sessao da sidebar em grupos ou splits de rascunho. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowDraftJoin.ts` | Calcula numero de rascunho e substituicao para chamadas de criacao/edicao de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowLaunchTurn.ts` | Resolve metadados de turno workflowLaunch e oculta linha canonica do usuario. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowResumeGate.ts` | Suprime callback de retomada de workflow quando readOnly ou feature desligada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowRunCardJoin.ts` | Faz join de linhas de conversa com WorkflowRunState e grafos de causalidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowRunDirectoryModel.ts` | Modelo puro de diretorio de runs de workflow com buckets e chave de refresh. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowRunOpenContext.tsx` | Contexto React para abrir painel lateral de run a partir de listas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowTurnCompletion.ts` | Extrai cartao de conclusao para notificacoes terminais de workflow em segundo plano. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workflowTurnDigests.ts` | Resolve resumos de runs de workflow por turno a partir de launch e toolCalls. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workspaceConnectionRegistry.ts` | Registro com refCount e keep-warm de 30s para conexoes SessionDataLayer. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/v4/workspaceSessionsIndexSubscriptionSet.ts` | Reconcilia assinaturas de sessions-index preservando stores ativos em trocas de escopo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/voice-input/adapters/pcmCapture.ts` | Captura audio via AudioWorklet em chunks PCM16LE 16kHz de 100ms com pico. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/voice-input/contract.example.ts` | Exemplo de integracao do contrato ComposerVoiceInput no envio e digitacao. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/voice-input/contract.ts` | Define contrato publico de entrada por voz e guia de permissao no composer. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/voice-input/domain/voiceInputFailure.ts` | Classifica erros de microfone, audio silencioso e notificacoes por sistema operacional. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/voice-input/index.ts` | Exporta tipos, hook e componentes publicos do modulo voice-input. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/voice-input/module.ts` | Manifesto arquitetural do modulo voice-input alinhado a architecture-policy.yaml. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/voice-input/ui/VoiceInputControls.tsx` | Renderiza botao de microfone expansivel com forma de onda e popover de permissao. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/voice-input/ui/useComposerVoiceInput.ts` | Gerencia maquina de estados de gravacao, eventos RPC e texto de voz no Lexical. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/voice-input/ui/useMicrophonePermissionGuide.ts` | Controla fluxo do popover de permissao de microfone e rechecagem no foco. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/voice-input/ui/useVoiceInputShortcut.ts` | Atalho global de voz com isolamento por painel e protecao para Shift em texto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/WebRemoteControlDeviceHeader.tsx` | Botao de cabecalho na sidebar para trocar de dispositivo remoto conectado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/WebRemoteControlDialog.tsx` | Dialogo desktop de controle remoto web com QR code, polling e atalhos de bots. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/WebRemoteControlTaskViewReporter.tsx` | Reporta tarefa selecionada e visibilidade da aba para o controle remoto movel. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/app/useWebRemoteControlAuthSync.ts` | Sincroniza mudancas de sessao OAuth com o controle remoto web da plataforma. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/contract.example.ts` | Exemplo minimo de objeto WebRemoteControlDeviceNavigation. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/contract.ts` | Tipos de contrato entre UI de controle remoto web, OAuth e plataforma. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/domain/presentation.ts` | Funcoes puras de comparacao de alvo, rotulos e erros do controle remoto web. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/index.ts` | Barril de exportacoes publicas do modulo web-remote-control. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/web-remote-control/module.ts` | Manifesto arquitetural do modulo web-remote-control-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/webRemoteControlTerminalTransportState.ts` | Store externo leve via useSyncExternalStore para estado do transporte de terminal remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/windowCaptionControls.ts` | Define variaveis CSS e classe para controles de titulo no Windows. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workers/diffs.worker.ts` | Importa o Web Worker do pacote @pierre/diffs. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/catalog.ts` | Projeta projetos locais e remotos em alvos de configuracao de workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/contract.example.ts` | Exemplo de leitura e projecao do catalogo de configuracao de workspaces. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/contract.ts` | Tipos e helpers de identidade remota para workspace-config-catalog. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/index.ts` | Exportacoes publicas do modulo workspace-config-catalog. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/module.ts` | Manifesto arquitetural do modulo workspace-config-catalog. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/useConfigWorkspaceServices.ts` | Resolve e anexa servicos remotos sob demanda para configuracao sem aba aberta. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-config-catalog/useConfigWorkspaceTargets.ts` | Carrega catalogo de projetos e escuta broadcast para listar alvos de configuracao. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-file-search/fetchWorkspaceFileEntries.ts` | Busca indice empacotado de arquivos em blocos de 4MB cedendo ao event loop. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-file-search/useWorkspaceFileSearchFilter.ts` | Hook que delega filtragem de indice de arquivos para Web Worker com cancelamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-file-search/workspaceFileEntriesCodec.ts` | Reexporta codec de entradas de arquivos de @zcode/shared por compatibilidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-file-search/workspaceFileSearch.ts` | Reexporta utilitarios de busca de arquivos de @zcode/shared/workspaceFileSearch. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-file-search/workspaceFileSearchFilter.worker.ts` | Web Worker que desempacota entradas de arquivos e filtra candidatos por consulta | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-search/workspaceFileSearchFilterBackend.ts` | Backend de busca de arquivos com worker sequenciado e fallback síncrono | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/WorkspaceFileTree.tsx` | Componente principal da árvore virtualizada de arquivos com busca e filtro Git | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/WorkspaceFileTreeList.tsx` | Lista virtualizada de linhas da árvore com máscara para pastas fixas e avisos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/WorkspaceFileTreeNotice.tsx` | Bloco visual para estados vazio, carregando ou erro na árvore de arquivos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/WorkspaceFileTreeRowName.tsx` | Renderiza nome de linha separando barras em diretórios compactados | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/WorkspaceFileTreeRowView.tsx` | Linha da árvore com guias, arraste, status Git e menu de contexto | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/WorkspaceFileTreeStickyFolders.tsx` | Cabeçalho fixo exibindo diretórios ancestrais expandidos no topo da árvore | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/constants.ts` | Constantes de altura de linha, debounce de watcher, concorrência e timeouts | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/gitStatus.ts` | Carrega disponibilidade e mapa de status Git do workspace via serviço | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/helpers.ts` | Utilitários de erro, conjuntos, gerenciador de arquivos por SO e URL HTML | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/hierarchyGuides.ts` | Calcula estilo CSS de linhas verticais de indentação por profundidade | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/model.ts` | Modelo puro de árvore, status Git, compactação de diretórios e previews | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/refreshDirectories.ts` | Reúne caminhos únicos carregados ou expandidos para atualização da árvore | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/searchRows.ts` | Converte entradas de busca em linhas e calcula ancestrais para revelar diretórios | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/statusStyles.ts` | Mapeia status Git para letras indicadoras e classes CSS de cor e ponto | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/types.ts` | Interfaces de props, watchers, pastas fixas, menu de contexto e editor | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useInstalledFileTreeEditors.ts` | Hook que consulta e ordena editores instalados para abrir arquivos da árvore | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useWorkspaceFileSearchIndex.ts` | Hooks para carregar índice empacotado do workspace e filtrar buscas em worker | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useWorkspaceFileTreeData.ts` | Hook central de carregamento preguiçoso, atualização com timeout, watchers e Git | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useWorkspaceFileTreeRowDragState.ts` | Hook que monitora estado de arraste com listeners globais de cancelamento | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useWorkspaceFileTreeRows.ts` | Hook memoizado que injeta arquivos deletados e achata diretórios compactados | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useWorkspaceFileTreeStickyFolders.ts` | Hook que calcula pastas ancestrais fixas no topo conforme deslocamento da rolagem | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-file-tree/useWorkspaceFileTreeWatchers.ts` | Hook que gerencia inscrições de watcher por diretório com gerações e limpeza | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/src/workspace-grouped-tasks/task-row-action-button.tsx` | Botão de ação de linha de tarefa com tooltip em portal para estado desabilitado | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-plugin-preview/WorkspacePluginPreview.tsx` | Popover de catálogo de plugins do workspace para inserir menções ou abrir loja | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-plugin-preview/contract.example.ts` | Exemplo mínimo tipado de uso do contrato WorkspacePluginPreviewProps | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-plugin-preview/contract.ts` | Contrato público de props do módulo workspace-plugin-preview | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-plugin-preview/index.ts` | Ponto de entrada público reexportando WorkspacePluginPreview e helpers de menção | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/src/workspace-plugin-preview/module.ts` | Manifesto de governança arquitetural do módulo workspace-plugin-preview | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/account-provider-key-retry.fixture.tsx` | Fixture React do painel CodingPlanStatusPanel simulando retentativa de login OAuth. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/account-provider-key-retry.test.mjs` | Teste Playwright validando bloqueio do botão de retentativa OAuth e transição de estado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/activity-history-cases.mjs` | Casos Playwright compartilhados para cápsula de atividade, atores, histórico e consulta de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/agent-placeholder.fixture.tsx` | Fixture React de AgentToolCallBlock para casos de placeholder, subagente nomeado e cor configurada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/agent-placeholder.test.mjs` | Teste Playwright verificando cor de placeholder e resumo pendente em AgentToolCallBlock. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/channel-mention.fixture.tsx` | Fixture React renderizando menções Feishu em bolha de usuário, preparação e fila. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/channel-mention.test.mjs` | Teste Playwright validando chips de menção Feishu sem vazar identificador interno. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/coding-plan-no-fallback.test.mjs` | Teste CDP validando ocultação de banners de compra sem catálogo estático. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/coding-plan-static-team.test.mjs` | Teste CDP verificando exibição de banners pessoal e equipe via catálogo estático. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/collapsible-measurement.fixture.tsx` | Fixture React com 134 ToolLayout, Radix Collapsible e Accordion para medir layout. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/collapsible-measurement.test.mjs` | Teste Playwright/Electron medindo zero leituras ocultas de geometria e animações de colapso. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/composer-menu-dismiss.fixture.tsx` | Fixture React combinando ModelConfigSelect com webview ou iframe de plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/composer-menu-dismiss.test.mjs` | Teste Electron/Playwright verificando fechamento do seletor de modelo sem clicar no plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/composer-status-capsules.test.mjs` | Suíte Playwright validando geometria, bordas, foco, badges e painéis das cápsulas de status. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/composer-toolbar-fit.fixture.tsx` | Fixture React exercitando useComposerToolbarFit com botões colapsáveis e menu de modelo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/composer-toolbar-fit.test.mjs` | Teste Playwright verificando colapso responsivo da barra do compositor sem perda de foco. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-drop-owner.fixture.tsx` | Fixture React em StrictMode testando registro hierárquico de useConversationDropTarget. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-drop-owner.test.mjs` | Teste Playwright validando troca de dono de drag-and-drop e limpeza tardia. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-hook-footer.fixture.tsx` | Fixture React renderizando ConversationTurnGroup com linha hookInvocation e modo highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-hook-footer.test.mjs` | Teste Playwright verificando gatilho e detalhes do rodapé de hooks por turno. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-navigator-entrance.test.mjs` | Teste Playwright validando animação de entrada do navegador de turnos e reduced-motion. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-navigator-hit.cases.mjs` | Casos Playwright verificando que o navegador de turnos não bloqueia links nem seleção. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-navigator-performance.fixture.tsx` | Fixture React com 80 turnos em ConversationTimeline para medir desempenho do navegador. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-navigator-performance.test.mjs` | Teste Playwright medindo zero re-renders no scroll e zero medições quando oculto. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-timeline-resize.fixture.tsx` | Fixture React de ConversationTimeline para cenários de resize, hidratação, identidade e rascunho. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/conversation-timeline-resize.test.mjs` | Suíte Playwright validando posse de scroll no resize, hidratação e identidade de grupos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/crash-restart.fixture.tsx` | Fixture React lançando erro em AppErrorBoundary com reinício opcional por parâmetro. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/crash-restart.test.mjs` | Teste Playwright validando botão de reinício desktop e recarregamento web em AppErrorBoundary. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/data-sync-minimize.fixture.tsx` | Fixture React de DataSyncDialogProvider simulando envio remoto, desconexão e remontagem de entrada. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/data-sync-minimize.test.mjs` | Teste Playwright verificando persistência de sync minimizado, falha offline e progresso por aba. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/developer-tools.fixture.tsx` | Fixture React montando DeveloperToolsPane com consulta simulada de depuração de sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/developer-tools.test.mjs` | Teste Playwright validando painel DeveloperToolsPane com métricas de rede, TPS e cabeçalhos redigidos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/draft-greeting-layout.fixture.tsx` | Fixture React de ConversationDraftEmptyState com controle de idioma, largura e re-renderização. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/draft-greeting-layout.test.mjs` | Teste Playwright medindo ajuste contínuo de fonte da saudação sem quebra transitória. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/edit-query-presentation.fixture.tsx` | Fixture React integrando ConversationProjectionStore e ConversationTimeline para edição de consulta. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/edit-query-presentation.test.mjs` | Teste Playwright validando estabilidade de altura e scroll durante transição de edição. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/fallback-details.fixture.tsx` | Fixture React de FallbackToolCallBlock cobrindo entradas simples, complexas, erro e valores falsy. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/fallback-details.test.mjs` | Encerra navegador e servidor Vite após validar ausência de erros em fallback details. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/file-mention-host-search.fixture.tsx` | Fixture React/Lexical com MentionPlugin consultando endpoint de busca de arquivos no host. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/file-mention-host-search.test.mjs` | Teste Playwright validando busca em workspace com 1200 arquivos via menção @. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/font-smoothing.test.mjs` | Teste Playwright de font-smoothing no macOS, sincronização via BroadcastChannel e isolamento por plataforma. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/git-action-lifecycle.test.mjs` | Teste Playwright do ciclo Git: grafo, criação de branch e respostas obsoletas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/image-preview-edit.fixture.tsx` | Fixture React de ImagePreviewDialog registrando alvo de anexo para imagens editadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/image-preview-edit.test.mjs` | Teste Playwright de anotações, zoom, pinch, cópia CORS e exportação no ImagePreviewDialog. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/inline-image-mention.fixture.tsx` | Fixture React de menção inline de imagem em ConversationRowView para caminhos diversos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/inline-image-mention.test.mjs` | Teste Playwright de preview de menção de imagem, bloqueio de traversal e reveal. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/interaction-origin-badge.test.mjs` | Teste Playwright de quebra de linha, title completo e layout do InteractionRequestOriginBadge. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/lucide-opacity.test.mjs` | Teste Playwright com Sharp validando opacidade de ícones Lucide sem escurecer interseções. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/markdown-table-motion.cases.mjs` | Casos Playwright de animação CSS, interrupção por scroll e reducedMotion em tabelas Markdown. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/message-render-isolation.fixture.tsx` | Fixture React testando seletor de turnos, joins de workflow e store highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/message-render-isolation.test.mjs` | Teste Playwright com hook DevTools garantindo que streaming não rerrenderiza turnos históricos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/model-submenu-width.fixture.tsx` | Fixture React do ModelConfigSelect com nomes de modelo curtos, longos e extremos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/model-submenu-width.test.mjs` | Teste Playwright verificando largura mínima e ausência de overflow no submenu de modelos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/new-task-rendering.fixture.tsx` | Fixture React da ProjectSidebar, cabeçalho e atividade de sessões em 44 projetos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/new-task-rendering.test.mjs` | Teste Playwright/Electron de isolamento de render na sidebar, spinner GPU e tarefas agrupadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/new-task-shortcut.test.mjs` | Teste CDP em Electron Dev App medindo renders e Cmd/Ctrl+N nativo durante prewarm. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/offpeak-eligibility-cases.mjs` | Casos Playwright validando entrada Team off-peak, gates de acesso e atualização via RPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/offpeak-eligibility.fixture.tsx` | Fixture React integrando useProviderSettingsView, useOffPeakEligibility e store off-peak com RPC controlado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/offpeak-team-entry.fixture.tsx` | Fixture React do OffPeakNewTaskEntry testando planos team, templates e gate de rollout. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/permission-full-access.fixture.tsx` | Fixture React de PermissionDialog e V4InteractionDialogs para comandos longos e troca de modo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/permission-full-access.test.mjs` | Teste Playwright validando aprovação com troca de modo, i18n, queryOnly e comando longo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-concurrent-install.fixture.tsx` | Fixture React com createPluginManagementStore para testar instalações simultâneas independentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-concurrent-install.test.mjs` | Teste Playwright garantindo que concluir uma instalação mantém outro botão de plugin ocupado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-installed-strip.fixture.tsx` | Fixture React de PluginStoreListView e PluginStoreDetailView para cards e ações de UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-installed-strip.test.mjs` | Teste Playwright de badges de atualização, preview de UI e navegação principal/sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-load-isolation.fixture.tsx` | Fixture React simulando falhas parciais de listagem ou overview na loja de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-load-isolation.test.mjs` | Teste Playwright verificando isolamento de falhas parciais e recuperação na loja de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-marketplace-risk.fixture.tsx` | Fixture React do AddMarketplaceSourceDialog simulando envio, erro e carregamento de fonte externa. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-marketplace-risk.test.mjs` | Teste Playwright validando aceite de risco, proteção de IME e bloqueio de reenvio. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-picker-order.fixture.tsx` | Fixture React com MentionPlugin e ChatPromptActionMenu para ordenação de plugins por modo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-picker-order.test.mjs` | Teste Playwright de ordenação dinâmica de plugins por modo, conflitos e ícones. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-store-mode-order.fixture.tsx` | Fixture React de PluginStoreListView para ordenação por modo, plugins aposentados e fallback. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-store-mode-order.test.mjs` | Testes Playwright de ordenação, categorias, grupos UI e exclusão na loja de plugins | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-ui-launcher.fixture.tsx` | Fixture React para lançador fullscreen de ferramenta plugin-ui no painel lateral | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-ui-launcher.test.mjs` | Teste Playwright de lançador MCP na barra lateral, teclado, imagem e responsividade | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-update-all.fixture.tsx` | Fixture React de atualização em lote de plugins com troca de serviço e escopo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/plugin-update-all.test.mjs` | Teste Playwright de cancelamento e conclusão da atualização em lote de plugins | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/preview-card-actions.fixture.tsx` | Fixture React para cartões de pré-visualização e resumo de alterações em mensagens | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/preview-card-actions.test.mjs` | Testes Playwright de clique, menu, teclado e pixel de hover em cartões de prévia | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/preview-image-actions.fixture.tsx` | Fixture React de pré-visualização de SVG/PNG com evento de menção para o compositor | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/preview-image-actions.test.mjs` | Testes Playwright de ações de cópia, download e menção em pré-visualização de imagens | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-created-draft.test.mjs` | Teste CDP no Dev App verificando preservação de rascunho e sessão ao criar projeto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-device-baseline.fixture.tsx` | Fixture React de nó de projeto remoto e menu de workspace com fonte configurável | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-device-baseline.test.mjs` | Teste Playwright de alinhamento de baseline, tamanho de fonte e truncamento em projetos remotos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-device-visibility.fixture.tsx` | Fixture React com BroadcastChannel para visibilidade de dispositivos na barra lateral e configurações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-device-visibility.test.mjs` | Testes Playwright multi-janela e mobile da preferência de ocultar nomes de dispositivos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-hover-lifecycle.test.mjs` | Testes Playwright do ciclo de hover, foco, seleção e toque em detalhes de projeto | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-order.fixture.tsx` | Fixture React para ordenação, persistência e reordenação manual da lista de projetos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/project-order.test.mjs` | Testes Playwright de precedência de novos projetos e preservação de ordem manual salva | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-app-icon-cases.mjs` | Casos Playwright validando ícone, tooltip e seleção de templates Z.ai nas configurações | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-family-responsive.fixture.tsx` | Fixture React de cabeçalho responsivo e seletor de plano em família de provedor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-family-responsive.test.mjs` | Testes Playwright de geometria responsiva, truncamento e troca de plano no cabeçalho de provedor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-model-editor-cases.mjs` | Casos Playwright de raciocínio, reset atômico, ajudas e cancelamento no editor de modelos | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-model-editor-progressive-cases.mjs` | Casos Playwright de editor progressivo, seção avançada e validação de campos ocultos de modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-model-editor.fixture.tsx` | Fixture React do diálogo de metadados de modelo conectado ao hook useProviderModelDraft | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-settings-batch.fixture.tsx` | Fixture React unificada para templates, navegação, edição e badges de configurações de provedor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-settings-batch.test.mjs` | Suíte Playwright de edição, renomeação, feedback, checkboxes e alternância nas configurações de provedor | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/provider-settings-presentation-cases.mjs` | Casos Playwright de templates MiMo/OpenRouter, cópia de erro de subagente e badge Vision | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/queued-summary-streaming.fixture.tsx` | Fixture React de rajada síncrona em microtask para resumos enfileirados e raciocínio em streaming | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/queued-summary-streaming.test.mjs` | Testes Playwright em build de produção para fila animada, coalescência e streaming de raciocínio | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/reasoning-render-performance.fixture.tsx` | Fixture React de linha do tempo longa para benchmark de streaming e dobra de raciocínio | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/reasoning-render-performance.test.mjs` | Teste de desempenho CDP medindo frame p95, layout e estilo em streaming e dobra | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/render-boundaries.fixture.tsx` | Fixture React para fronteiras de renderização em rascunho, navegador de turnos e busca virtualizada | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/render-boundaries.test.mjs` | Testes Playwright de re-renders via DevTools hook, CSS Highlights, busca e transações de rascunho | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/renderer-retention.fixture.tsx` | Fixture React com WeakRef para retenção de snapshots, status remoto e escopo do compositor | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/renderer-retention.test.mjs` | Testes Playwright com HeapProfiler validando coleta de snapshots, isolamento de undo e filas de status | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/session-details.fixture.tsx` | Fixture React de apresentação de ferramentas de sessão e casos de saída truncada/persistida | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/session-details.test.mjs` | Teste Playwright de renderização de ferramentas de sessão usando serializeOutput real via Vite SSR | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/session-selection-cases.mjs` | Casos Playwright validando isolamento de re-renders na seleção de sessões e criação de rascunho | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-desktop-parity.fixture.tsx` | Fixture comparando timeline desktop e timeline somente-leitura compartilhada no navegador. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-desktop-parity.test.mjs` | Teste Playwright verificando paridade visual entre timeline desktop e compartilhada. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-disclosure-feedback.mjs` | Casos Playwright validando animacao de alerta e scroll ao compartilhar sem confirmar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-failure.fixture.tsx` | Fixture React simulando erros de preflight e publicacao no compartilhamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-failure.test.mjs` | Teste Playwright validando mensagens de erro e detalhes de diagnostico no compartilhamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-import-selection.fixture.tsx` | Fixture React testando selecao de modelo e modo ao importar compartilhamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-import-selection.test.mjs` | Teste Playwright validando rascunho e modo apos importacao ou troca de sessao. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-popover.fixture.tsx` | Fixture React do popover de compartilhamento, selecao de turnos e progresso. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-popover.test.mjs` | Suite Playwright do popover de compartilhamento, progresso por fase e sucesso. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-selection-all.mjs` | Helper Playwright testando selecionar tudo, tooltip e limite de linhas ao compartilhar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-selection-boundaries.mjs` | Casos Playwright testando redimensionamento, turnos agrupados e rascunhos no compartilhamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/share-selection-mask.mjs` | Helper Playwright verificando mascara de gradiente de rolagem na lista de turnos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/side-pane-plugin-menu.fixture.tsx` | Fixture React do painel lateral com lancador de superficies de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/side-pane-plugin-menu.test.mjs` | Suite Playwright testando recomendacoes, instalacao, habilitacao e concorrencia de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/side-pane-toggle.test.mjs` | Teste CDP medindo commits React ao alternar painel lateral sem rerrenderizar projetos. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/side-pane-width-motion.cases.mjs` | Casos Playwright verificando largura temporaria de animacao em modos do painel lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/sidebar-tooltip-details.fixture.tsx` | Fixture React testando tooltips nativos suprimidos e agrupados na barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/sidebar-tooltips.test.mjs` | Teste Playwright medindo atraso de 300ms e foco em tooltips da barra lateral. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/sidebar-user-id.fixture.tsx` | Fixture React do rodape da barra lateral exibindo perfil e ID do usuario. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/sidebar-user-id.test.mjs` | Teste Playwright validando exibicao, truncamento e copia do ID de usuario. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/start-plan-bucket-reminder.fixture.tsx` | Fixture React simulando cota de plano inicial e banner por sessao. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/start-plan-bucket-reminder.test.mjs` | Teste Playwright verificando limiares de cota, descarte persistente e desvio de relogio. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/start-plan-followup.fixture.tsx` | Fixture React exibindo estados do plano inicial e seletor de plano familiar. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/start-plan-followup.test.mjs` | Teste Playwright validando estados desconectado, pendente, esgotado e acoes do plano. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/terminal-mobile-input.fixture.tsx` | Fixture React do terminal web capturando escritas para testar entrada movel. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/terminal-mobile-input.test.mjs` | Suite Playwright testando entrada movel keyCode 229, composicao IME e Enter. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/thought-level-display.fixture.tsx` | Fixture React para seletor, ciclo por atalho e nivel de raciocinio. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/thought-level-display.test.mjs` | Teste Playwright validando rotulos localizados, atalho Control+t e navegacao por teclado. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/tool-presentation-failures.fixture.tsx` | Fixture React simulando falha de preview de imagem e abertura em editor. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/tool-presentation-failures.test.mjs` | Teste Playwright validando fallback de preview de imagem e erros ao abrir. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/tool-summary-groups.test.mjs` | Suite Playwright testando agrupamento de resumos de ferramentas, animacao e rolagem. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/tool-summary-spacing.fixture.tsx` | Fixture React renderizando grupos consecutivos de ferramentas, raciocinio e cartoes. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/topic-preparation.fixture.tsx` | Fixture React exibindo bolhas de preparacao de topico antes da aceitacao. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/topic-preparation.test.mjs` | Teste Playwright validando layout, tooltip e remocao de preparacao de topico. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/update-confirmation.fixture.tsx` | Fixture React acionando dialogo de confirmacao de atualizacao e dialogo padrao. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/update-confirmation.test.mjs` | Teste Playwright verificando dimensoes compactas, botoes e atalhos do dialogo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/workflow-file-actions.fixture.tsx` | Fixture React do painel lateral de artefato com acao de salvar arquivo. | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/workflow-file-actions.test.mjs` | Teste Playwright de download, revogação de blob URL e revelação de artefato | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/workspace-hook-pending.test.mjs` | Teste Playwright de popover pendente de hooks e MCP com isolamento por sessão | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/yolo-confirmation.fixture.tsx` | Fixture React de diálogo de confirmação de risco para modo YOLO em superfícies UI | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/browser/manual-review/pending/yolo-confirmation.test.mjs` | Teste Playwright do fluxo de confirmação de risco YOLO, acessibilidade, layout e responsividade | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-digest-fixed.fixture.tsx` | Fixture React para WorkflowRunDigest, SpineRail e AvatarCluster em grafos de fluxo | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-digest-gate.fixture.tsx` | Fixture React de ConversationTurnGroup testando associação de execução CreateWorkflow após término | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-face-motion.fixture.tsx` | Fixture React de pré-visualização de avatares WorkflowAgentFace e animação de olhar por status | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-notification-link.fixture.tsx` | Fixture React de WorkflowArtifactPill e WorkflowNotificationToolRow com notificação terminal e abertura de artefato | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-prelaunch.fixture.tsx` | Fixture React de CreateWorkflowToolCallBlock simulando transição de streaming para aprovação pendente | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-snippet.fixture.tsx` | Fixture React de EvalWorkflowSnippetToolCallBlock nos estados em execução, concluído e falha por timeout | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-status.fixture.tsx` | Fixture React de GetWorkflowRunToolCallBlock cobrindo estados legados e seções de situação interrompida | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/fixtures/workflow-summary-hover.fixture.tsx` | Fixture React mínima para testar hover e abertura no componente WorkflowToolSummary | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/providerModelSmartDraftFixture.ts` | Helper TypeScript que gera modelo rascunho de provedor para testes de formulário | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/test/webRemoteControlRendererActions.test.ts` | Testes Vitest de ações do renderer remoto para fixar, arquivar e criar workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/ui/vite/pdfJsCMapsPlugin.ts` | Plugin Vite que empacota e serve arquivos CMap .bcmap do pdfjs-dist | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/WebCallbackPage.tsx` | Página React de callback OAuth que conclui login web e exibe erros | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/WebLoginPage.tsx` | Página React de login web com seletor regional de provedor OAuth | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/WebRegionalLoginActions.tsx` | Botões de login OAuth regional com cancelamento e reset via pageshow | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/browserOAuthCredentialRepo.ts` | Repositório de sessões e tentativas OAuth em localStorage com Web Locks | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/contract.example.ts` | Exemplo de uso do contrato WebAuthContract para restaurar ou iniciar login | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/contract.ts` | Interface contratual WebAuthContract e tipos de provedores OAuth web | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/index.ts` | Barrel público do módulo web-auth exportando serviço, ações regionais e contratos | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/module.ts` | Manifesto de governança arquitetural do módulo web-auth e suas dependências | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/oauthStateCodec.ts` | Codec base64url de state OAuth e validação allowlist de redirecionamentos seguros | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/webAuthLocale.ts` | Textos localizados em chinês e inglês para páginas web de autenticação | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/webAuthService.ts` | Serviço de autenticação web com fluxo OAuth regional por polling e legado | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/webRegionalOAuth.ts` | Cliente HTTP de init, callback e polling OAuth regional com deadline | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/webZaiOAuthConfig.ts` | Configuração OAuth web para Z.ai e BigModel a partir de variáveis Vite | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/auth/zaiWebOAuthProvider.ts` | Provedor OAuth web para troca de código e normalização de UserInfo | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/communityUrl.ts` | Resolvedor remoto e fallback local de configuração de ajuda e comunidade web | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/main.tsx` | Ponto de entrada SPA web orquestrando auth, share, WebSocket e remote control | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/web/src/platform/contract.example.ts` | Exemplo de download via saveFile no adaptador web de plataforma | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/platform/contract.ts` | Interface WebRemoteControlPlatformProxy para delegar chamadas de plataforma e telemetria | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/platform/index.ts` | Adaptador web de IPlatformService com stubs locais e proxy remoto opcional | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/web/src/platform/module.ts` | Manifesto de governança arquitetural do módulo web-platform e suas dependências | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/platform/saveBrowserFile.ts` | Download de arquivo no navegador com limite de 50 MB e sanitização | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/ConversationShareManagePage.tsx` | Página React para listar, editar visibilidade, revogar, restaurar e excluir compartilhamentos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/web/src/share-manage/contract.example.ts` | Exemplo de uso do contrato ConversationShareManageApi para revogar compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/contract.ts` | Contrato ConversationShareManageApi para gerenciamento de compartilhamentos sem atualização otimista | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/conversationShareManageClient.ts` | Cliente HTTP com validação Zod para gerenciar compartilhamentos de conversas | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/index.ts` | Barrel público de web-share-manage excluindo o cliente mock de produção | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/manageFailure.ts` | Classificação e log seguro de falhas nas operações de gerenciamento de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/mockConversationShareManageClient.ts` | Implementação mock em memória de ConversationShareManageApi para desenvolvimento e testes | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share-manage/module.ts` | Manifesto de governança arquitetural do módulo web-share-manage e seus entrypoints | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share/ConversationShareLandingPage.tsx` | Página pública de visualização somente leitura de conversa compartilhada e status | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/web/src/share/conversationSharePreviewClient.ts` | Cliente HTTP para preview de compartilhamento com schema_version e degradação por linha | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share/conversationShareRoute.ts` | Parsers e helpers de rotas públicas de visualização e gerenciamento de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share/mockConversationSharePreviewClient.ts` | Cliente mock de preview de compartilhamento cobrindo erros e linhas não suportadas | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/share/shareHeaderLayout.ts` | Cálculo geométrico contínuo de posicionamento responsivo do cabeçalho de compartilhamento | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/payloadRequester.ts` | Correlacionador de requisição e resposta no relay com deduplicação de recuperação | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/relayMessage.ts` | Leitura limitada, parsing e resumo seguro de mensagens WebSocket do relay | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/webRemoteControlDeviceClient.ts` | Cliente HTTP sem cache para listar dispositivos online no relay v2 | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/webRemoteControlDeviceInfo.ts` | Coletor defensivo de metadados de viewport, idioma e plataforma do navegador móvel | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/webRemoteControlHttpSignal.ts` | Helper de AbortController com timeout de 15s compatível com navegadores antigos | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/webRemoteControlThemeSeed.ts` | Resolução e persistência inicial de tema mobile herdado via QR code | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/webRemoteControlTransport.ts` | Transporte WebSocket de controle remoto web com reconexão, heartbeat, suspensão e diagnóstico | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/adapters/webRemoteControlV2Token.ts` | Cliente HTTP para obter token descartável de terminal no relay v2 | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlBridgeRecovery.ts` | Orquestra invalidação, seleção de alvo e fila serial de recuperação de bridge | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlEntry.ts` | Controlador de entrada web do controle remoto: OAuth, lista de dispositivos e admissão | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlKnownDevices.ts` | Cache local em localStorage de nomes e plataformas de dispositivos conhecidos | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlLifecycle.ts` | Observa eventos de visibilidade, página e rede para suspender e recuperar conexão | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlRoute.ts` | Resolve caminho da rota do controle remoto web a partir de variáveis Vite | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlTaskRead.ts` | Marca tarefa aberta via bridge remoto como lida sem bloquear navegação | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlTaskView.ts` | Publica estado de visualização de tarefa móvel ao desktop com epoch e sequência | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlVersion.ts` | Guarda de versão que valida app_version contra bootstrap desktop e solicita recarga | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/app/webRemoteControlWorkspaceBridgeSession.ts` | Conecta, valida capacidades, reenvia quadros e registra sessão remota de workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/contract.example.ts` | Exemplo mínimo de visão vazia da lista de dispositivos do controle remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/contract.ts` | Contratos e tipos de entrada, dispositivos e conexão do controle remoto web | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/contracts/transport.ts` | Tipos de estados, eventos de diagnóstico e opções do transporte terminal web | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/domain/webRemoteControlDeviceGroups.ts` | Agrupa e ordena conexões de dispositivos do relay por MID com fallback local | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/domain/webRemoteControlScreenCopy.ts` | Textos localizados zh-CN e en-US para telas de falha do controle remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/index.ts` | Ponto de entrada barrel exportando contratos, adaptadores, app e domínio do módulo | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/module.ts` | Manifesto de limites arquiteturais e dependências do módulo web-remote-control | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlBrand.tsx` | Componente visual estático com logo e nome da marca para telas pré-conexão | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlConnectingScreen.tsx` | Tela de carregamento exibindo progresso de conexão em quatro etapas e status | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlConnectionSheet.tsx` | Bottom sheet React para escolher entre múltiplas instâncias online na mesma máquina | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlDeviceListPage.tsx` | Página React de escolha de computador online/offline com conta ativa e atualização | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlFailureScreen.tsx` | Tela React de falha do controle remoto com passos e ações de recuperação | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlScanPage.tsx` | Tela React instruindo o usuário a escanear o código QR do desktop | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlSwitchAccountDialog.tsx` | Diálogo React de confirmação para sair e trocar de conta no controle remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/ui/webRemoteControlVersionNotice.tsx` | Modal nativo bloqueante avisando mudança de versão desktop com botão de recarregar | fora do escopo de harness | fora do escopo de harness |
| `packages/web/src/web-remote-control/views.ts` | Barrel reexportando cópias localizadas e componentes React de visualização do controle remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/authentication/manual-review/pending/regional-login.mjs` | Teste E2E Playwright do fluxo regional de login OAuth em remote e share | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/authentication/manual-review/pending/remote-login-v2.helpers.mjs` | Helpers Playwright com rotas OAuth/WS2 simuladas e verificação de troca de conta | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/authentication/manual-review/pending/remote-login-v2.mjs` | Teste E2E de autenticação web remota, lista de dispositivos e reconexão SID | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-device-groups.mjs` | Teste E2E de agrupamento de dispositivos por MID e seleção de conexões | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-device-switch.helpers.mjs` | Stub de bridge RPC desktop sobre frames WS2 para testes de troca | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-device-switch.mjs` | Teste E2E de troca de dispositivo remoto entre modos home-only e bridge | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-home-only-workspaces.mjs` | Teste E2E da lista de workspaces home-only, reconexão e abertura de bridge | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-project-directory.fixture.mjs` | Fixture com serviços reais de projeto, SQLite e canais RPC janela/origem | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-project-directory.mjs` | Teste E2E de diretório remoto de projetos, replay de capacidades e isolamento | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-task-open.fixture.mjs` | Fixture que constrói frame de snapshot validado por schema para histórico de tarefa | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/projects/manual-review/pending/remote-task-open.mjs` | Teste E2E de abertura de tarefa remota, falha de bridge e navegação | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/transport/manual-review/pending/remote-abort-api-compat.mjs` | Teste E2E de compatibilidade do cliente remoto sem APIs modernas de AbortSignal | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/transport/manual-review/pending/remote-large-rpc.mjs` | Teste E2E e de transporte para mensagens RPC grandes, fragmentação e replay | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/transport/manual-review/pending/remote-submit-lifecycle.mjs` | Teste E2E de ciclo de envio, política de canais RPC e degradação de bridge | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/remote-control/transport/manual-review/pending/remote-version.mjs` | Teste E2E de versionamento remoto, preservação de hash e modal de recarregamento | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/authentication/manual-review/pending/share-oauth-callback.mjs` | Teste E2E do callback OAuth nas rotas de compartilhamento web /share e /cn/share | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/content/manual-review/pending/share-content.mjs` | Teste E2E de blocos de conteúdo compartilhado, diálogos de artefatos e fallback | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/content/manual-review/pending/share-input-images.mjs` | Teste E2E de miniaturas de imagens de entrada e fallback em páginas compartilhadas | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/content/manual-review/pending/share-manage.mjs` | Teste E2E de gerenciamento de compartilhamentos, paginação, permissões, TTL e revogação | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/content/manual-review/pending/share-not-found.mjs` | Teste E2E das páginas de compartilhamento não encontrado e expirado com retry | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/workflows/manual-review/pending/share-workflow-parity.mjs` | Teste E2E de paridade visual de workflows compartilhados, artefatos e ferramentas de imagem | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/e2e/sharing/workflows/manual-review/pending/share-workflow.mjs` | Teste E2E de renderização de cards de ferramentas de workflow em páginas compartilhadas | fora do escopo de harness | fora do escopo de harness |
| `packages/web/test/viteConfigLoad.test.ts` | Teste unitário da configuração Vite web validando versão, CMaps PDF.js e variáveis OAuth | fora do escopo de harness | fora do escopo de harness |
| `packages/web/vite.config.ts` | Configuração Vite do app web com aliases, proxies, OAuth e variáveis de versão | fora do escopo de harness | fora do escopo de harness |
| `packages/web/vite/remoteFrontendVersion.mjs` | Validador e comparador SemVer compartilhado entre build Vite e publicação do frontend remoto | fora do escopo de harness | fora do escopo de harness |
