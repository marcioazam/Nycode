# Inventario de Codigo ZCode v4.0.0: Pacotes Compartilhados, Server/RPC, Policy/Formal-Proof e Scripts

- Escopo: `packages/{server,zcode-server-cli,rpc,session-control,provider*,model-option-map,plugin-api,zcode-cua,formal-proof,services,shared,...} + raiz/scripts/.vscode`
- Arquivos de codigo de primeira parte listados: **1443**
- Nota: todos os caminhos existem em `~/source/zcode-ref` (SHA `a4b4445141eb7d3b3e99eada9292775383bfc44e`) e cada linha foi lida integralmente (100% com canario EOF SHA-12) e verificada contra os destinos existentes na worktree `~/source/nycode-audit-zcode`.

## Listagem Completa Arquivo por Arquivo

| Arquivo ZCode | Papel / Modulo | Equivalente no nycode | Status |
| :--- | :--- | :--- | :--- |
| `.agents/skills/architecture-governance/references/golden-module/contract.example.ts` | Exemplo mínimo de consumidor assíncrono usando a interface GoldenPort | sem equivalente | sem equivalente |
| `.agents/skills/architecture-governance/references/golden-module/contract.ts` | Define a interface de porta pública GoldenPort de referência | sem equivalente | sem equivalente |
| `.agents/skills/architecture-governance/references/golden-module/module.ts` | Manifesto declarativo de módulo de referência com provides e publicEntrypoints | sem equivalente | sem equivalente |
| `.agents/skills/architecture-governance/scripts/context-package.mjs` | CLI que invoca generateContext para gerar pacote de contexto de módulo | sem equivalente | sem equivalente |
| `.agents/skills/zcode-large-task-fixture/scripts/generate-large-task-fixture.mjs` | CLI que gera, valida e remove sessão sintética grande em SQLite | sem equivalente | sem equivalente |
| `.agents/skills/zcode-large-task-fixture/scripts/generate-large-task-fixture.test.mjs` | Teste Vitest do gerador de fixtures SQLite para sessões grandes | sem equivalente | sem equivalente |
| `.husky/pre-push` | Hook pre-push que lê stdin, limpa env local Git e roda verify:pre-push. | `.husky`, `scripts/ci/local.sh` | equivalente parcial |
| `.release-it.mjs` | Configuração do release-it para commit, tag v* e CHANGELOG.md via conventionalcommits. | `.nycode/skills/release.md`, `scripts`, `scripts/ci/release` | equivalente parcial |
| `.vscode/start-electron.mjs` | Launcher VS Code que inicia Electron desktop com inspector e URL do Vite. | fora do escopo de harness | fora do escopo de harness |
| `.vscode/tsup-watch.mjs` | Wrapper VS Code que executa tsup --watch com sourcemap para @zcode/desktop. | fora do escopo de harness | fora do escopo de harness |
| `.vscode/vite-dev.mjs` | Wrapper VS Code que sobe vite dev de @zcode/desktop e aguarda localhost:5174. | fora do escopo de harness | fora do escopo de harness |
| `Dockerfile.desktop-e2e` | Imagem Docker Debian Bookworm com Xvfb/D-Bus para testes E2E Electron do desktop. | fora do escopo de harness | fora do escopo de harness |
| `architecture-policy.yaml` | Política YAML de governança modular com camadas, entrypoints, limites de linhas e exceções. | `scripts/ci/lint`, `scripts/ci/seams` | equivalente parcial |
| `packages/client/src/index.ts` | Barril que reexporta acesso a serviços, conectores MessagePort/WebSocket e protocolos de relay. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/logger.ts` | Logger do renderer Electron que encaminha logs via IPC window.zcode fora de produção. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/messageport.ts` | Conecta ChannelClient via MessagePort no Electron com descarte explícito para sessões remotas. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/remoteServiceAccess.ts` | Instancia proxies ProxyChannel para dezenas de serviços remotos, filtrando canais locais por opções. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/rendererLoggingEnv.ts` | Detecta build de produção do renderer ou flag global para desativar logs. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/webRemoteControlAcknowledgedRelayBatchQueue.ts` | Fila de lotes de replay com compactação amortizada e liberação imediata após ACK. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/webRemoteControlAcknowledgedRelayDeadline.ts` | Monitora prazos de graça para ACK pendente ou replay expirado no relay web. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/webRemoteControlAcknowledgedRelayProtocol.ts` | Protocolo RPC sobre relay web com chunking, ACK cumulativo, marca d'água e replay. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/webRemoteControlAcknowledgedRelayProtocolTypes.ts` | Tipos, limites padrão e validadores de identidade/bytes para protocolo relay com ACK. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/webRemoteControlRelayPayloadSerializer.ts` | Serializador com cache WeakMap garantindo JSON e tamanho em bytes imutáveis para relay. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/webRemoteControlRelayProtocol.ts` | Adaptador legado de protocolo RPC sobre relay sem ACK com buffer e timeout. | fora do escopo de harness | fora do escopo de harness |
| `packages/client/src/websocket.ts` | Conecta ChannelClient via WebSocket binário ou protocolo com AbortSignal de ciclo de vida. | `packages/chord/src/link` | equivalente parcial |
| `packages/design-runtime/src/contract.example.ts` | Exemplo mínimo de instalação do runtime e envio de comando go-to-slide. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/contract.ts` | Tipos, limites de payload e comandos/eventos entre host e runtime de design. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/designMessages.ts` | Parser de cores CSS e geração/formatação de controles numéricos e de cor. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/elementInspector.ts` | Coleta serializável de snapshots DOM, seletores únicos, estilos computados e editabilidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/hostScripts.ts` | Gera scripts injetáveis e valida respostas e eventos com truncamento no host. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/index.ts` | Barrel de exportação pública dos contratos, scripts, inspetor, controles e edição. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/module.ts` | Metadados declarativos do módulo design-runtime e seus entrypoints públicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/pageRuntime.ts` | Runtime injetado na página com overlays shadow DOM, seleção, variáveis e captura. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/pageSignals.ts` | Detector injetável de sinais de design, variáveis CSS root, variantes e slides. | fora do escopo de harness | fora do escopo de harness |
| `packages/design-runtime/src/sourceEdit.ts` | Localização por caminho DOM via parse5 e reescrita cirúrgica de estilos/texto/variáveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/node/index.ts` | Lê summary.json de E2E e gera URL /@fs para viewer Vite. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/shared/types.ts` | Tipos do resumo de E2E desktop, amostras de processo/contêiner e cobertura UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/App.tsx` | Componente React principal exibindo KPIs, tendências, cobertura, testes e metadados E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/ChartPanels.tsx` | Gráficos de linha Chart.js para séries temporais de CPU e memória. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/CoveragePanel.tsx` | Painel React com métricas Istanbul por arquivo ou bytes V8 de scripts. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/format.ts` | Funções auxiliares de formatação para bytes em GB, datas zh-CN, durações e números. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/main.tsx` | Ponto de entrada React DOM montando App em StrictMode com estilos. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/reportData.ts` | Carrega summary.json via query param summary ou fallback relativo local. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/src/viewer/trendData.ts` | Busca e converte logs NDJSON de processos e contêiner em séries temporais. | fora do escopo de harness | fora do escopo de harness |
| `packages/e2e-report/vite.config.ts` | Configuração Vite do viewer permitindo acesso /@fs na raiz do repositório. | fora do escopo de harness | fora do escopo de harness |
| `packages/formal-proof/src/main.ts` | Visualizador web D3 do grafo de estados de conversa e revisão de casos | sem equivalente | sem equivalente |
| `packages/formal-proof/src/model.ts` | Modelo executável de transição de estados para queue, compact, goal e fork | sem equivalente | sem equivalente |
| `packages/formal-proof/vite.config.ts` | Configuração Vite de servidor local para o app de prova formal | fora do escopo de harness | fora do escopo de harness |
| `packages/model-option-map/src/compiler.ts` | Compila e armazena em cache expressões e mapas de opções CEL restritos | `packages/ai/src/api` | equivalente parcial |
| `packages/model-option-map/src/evaluator.ts` | Avalia AST CEL restrito com tipagem estrita, null-prototype e congelamento JSON | sem equivalente | sem equivalente |
| `packages/model-option-map/src/index.ts` | Reexporta API pública do pacote de mapeamento de opções de modelo | sem equivalente | sem equivalente |
| `packages/model-option-map/src/merge-patch.ts` | Aplica JSON Merge Patch ordenado detectando sobreposição de caminhos gravados | `packages/ai/src/api` | equivalente parcial |
| `packages/model-option-map/src/option-maps.ts` | Compila mapas de reasoningLevel e maxOutputTokens e aplica patches no body JSON | `packages/ai/src/providers` | equivalente parcial |
| `packages/model-option-map/src/parser.ts` | Analisa tokens em AST CEL restrito bloqueando chamadas e acesso a membros | sem equivalente | sem equivalente |
| `packages/model-option-map/src/tokenizer.ts` | Tokeniza expressões CEL restritas com escapes de string e literais numéricos | sem equivalente | sem equivalente |
| `packages/model-option-map/src/types.ts` | Define tipos JSON, nomes de opções suportadas e erros de compilação e mapa | `packages/ai/src/types.ts` | equivalente parcial |
| `packages/plugin-api/scripts/type-only-exports.mjs` | Reescreve exports gerados em d.ts para type-only garantindo zero código runtime | sem equivalente | sem equivalente |
| `packages/plugin-api/src/contract.example.ts` | Exemplo tipado de autor de plugin validando os quatro entrypoints em compilação | sem equivalente | sem equivalente |
| `packages/plugin-api/src/contract.ts` | Entrypoint raiz que reexporta apenas tipos de contexto, capacidades, erros e views | `packages/coding-agent/src/core/extensions/index.ts` | equivalente parcial |
| `packages/plugin-api/src/manifest.ts` | Entrypoint de tipos de manifesto de extensão, grants, protocolos e slots | `packages/coding-agent/src/core/nycode-manifest.ts` | equivalente parcial |
| `packages/plugin-api/src/module.ts` | Descritor de módulo gerenciado declarando dependências e entrypoints públicos de governança | sem equivalente | sem equivalente |
| `packages/plugin-api/src/protocol-v4.ts` | Entrypoint de tipos v4 para linhas de conversa, interações e composição de contexto | `packages/coding-agent/src/modes/json-event.ts` | equivalente parcial |
| `packages/plugin-api/src/sessions.ts` | Entrypoint de tipos para projeção de sessão, ações, eventos e controle de permissões | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/plugin-api/test/version.test.ts` | Testa se version em package.json iguala EXTENSION_API_VERSION do host de extensões | sem equivalente | sem equivalente |
| `packages/plugin-api/tsup.config.ts` | Configuração tsup que gera somente declarações d.ts inlineando aliases internos do monorepo | sem equivalente | sem equivalente |
| `packages/provider-node/src/endpoint-scoped-zcode-builtin-source.ts` | Gerencia fonte e sincronizador built-in isolados por endpoint de controle ZCode. | `packages/coding-agent/src/core/remote-catalog-provider.ts` | equivalente parcial |
| `packages/provider-node/src/index.ts` | Reexporta módulos públicos de configuração e runtime de provedores Node. | `packages/coding-agent/src/core/index.ts` | equivalente parcial |
| `packages/provider-node/src/legacy-reasoning-level-renames.ts` | Lista matchers e níveis legados off/nothink renomeados para disabled. | sem equivalente | sem equivalente |
| `packages/provider-node/src/legacy-reasoning-level.ts` | Mapeia níveis legados off/nothink em seleções antigas para disabled via regras built-in. | sem equivalente | sem equivalente |
| `packages/provider-node/src/model-selection-config-repository.ts` | Lê e salva defaultModelSelection dentro do repositório de configuração pessoal. | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/provider-node/src/model-selection-facade.ts` | Cria fachada de seleção de modelo classificando provedores em ordinary, plan e offpeak. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/provider-node/src/personal-provider-config-repository.ts` | Repositório bloqueado com escrita atômica, polling por hash SHA-256 e degradação segura. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider-node/src/provider-config-file-codec.ts` | Decodifica, migra por schemaVersion e serializa arquivo JSON de configuração pessoal. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider-node/src/provider-config-runtime.ts` | Orquestra ciclo de vida compartilhado das camadas built-in, pessoal e sincronização periódica. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/provider-node/src/provider-registry-runtime.ts` | Integra runtime de configuração e conta ao ProviderRegistryService em processo Node. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/provider-node/src/runtime-paths.ts` | Define variáveis de ambiente e resolve pares de caminhos built-in e pessoal. | `packages/coding-agent/src/config.ts` | equivalente parcial |
| `packages/provider-node/src/zcode-builtin-cache-paths.ts` | Calcula caminhos de cache isolados por plataforma, versão e hash do endpoint. | `packages/coding-agent/src/core/models-store.ts` | equivalente parcial |
| `packages/provider-node/src/zcode-builtin-download.ts` | Baixa manifesto client/configs e JSON built-in da CDN com limite de 20s/10MB. | `packages/coding-agent/src/core/remote-catalog-provider.ts` | equivalente parcial |
| `packages/provider-node/src/zcode-builtin-provider-config-materializer.ts` | Materializa JSON built-in embutido em runtime com trava de arquivo e escrita atômica. | sem equivalente | sem equivalente |
| `packages/provider-node/src/zcode-builtin-provider-config-source.ts` | Gerencia release built-in bundled/active com FSWatcher, cache LKG em memória e trava. | `packages/coding-agent/src/core/remote-catalog-provider.ts` | equivalente parcial |
| `packages/provider-node/src/zcode-builtin-release.ts` | Valida, decodifica e serializa releases built-in rejeitando provider legado builtin:zapi. | `packages/coding-agent/src/core/remote-catalog-provider.ts` | equivalente parcial |
| `packages/provider-node/src/zcode-builtin-remote-synchronizer.ts` | Sincroniza release remoto entre processos com lease, backoff exponencial e reuso de URL. | `packages/coding-agent/src/core/remote-catalog-provider.ts` | equivalente parcial |
| `packages/provider/src/account-provider-resolution.ts` | Converte conexões de conta Zhipu em overlays de permissão e estado com herança. | sem equivalente | sem equivalente |
| `packages/provider/src/account-provider-service.ts` | Orquestra refresh assíncrono de conta com snapshot fail-closed e last-known-good. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/provider/src/account-provider-state.ts` | Define tipos de disponibilidade, direito de uso e motivo de indisponibilidade de conta. | sem equivalente | sem equivalente |
| `packages/provider/src/config-overlay.ts` | Classe base abstrata para sobreposição recursiva de configurações esparsas e issues. | `packages/coding-agent/src/core/provider-composer.ts` | equivalente parcial |
| `packages/provider/src/config-service.ts` | Serviço com operações atômicas CRUD, ordenação e revisão de providers e modelos pessoais. | sem equivalente | sem equivalente |
| `packages/provider/src/config/ids.ts` | Aliases de tipo para identificadores de provider, template e modelo. | sem equivalente | sem equivalente |
| `packages/provider/src/config/index.ts` | Reexporta módulos de tipos, overlays e schemas de configuração de provider. | sem equivalente | sem equivalente |
| `packages/provider/src/config/manual-model-config.ts` | Projeção Zod que isola campos editáveis manualmente de campos de sistema de modelos. | sem equivalente | sem equivalente |
| `packages/provider/src/config/model-config.ts` | Classes ModelConfig e motor ModelConfigRules com regras exatas, de template e regex. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider/src/config/provider-config.ts` | Modelos de overlay para ProviderConfig, acesso, API, templates e mapa de regras. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider/src/config/provider-data-schema.ts` | Schemas Zod esparsos e completos para APIs, grupos, logos e acesso de providers. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider/src/config/rule-data-schema.ts` | Schemas Zod e validações de unicidade para regras builtin e pessoais. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider/src/config/schema-validation.ts` | Converte erros Zod em ConfigValidationIssue tipados por código de falha. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider/src/config/schema.ts` | Parsers Zod que constroem mapas de providers, templates e regras de modelo. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/provider/src/effective-model-selection.ts` | Resolve seleção de modelo considerando conexão de conta ativa e opções legadas. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/provider/src/facades.ts` | Facades de configurações e seleção de modelo para projeção de UI e mutações. | `packages/coding-agent/src/core/model-registry.ts` | equivalente parcial |
| `packages/provider/src/index.ts` | Ponto de entrada público reexportando serviços, configs, facades e registry do pacote. | sem equivalente | sem equivalente |
| `packages/provider/src/model-selection-config.ts` | Resolve seleção inicial de fallback e normaliza opções de nível de raciocínio. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/provider/src/owned-order.ts` | Mescla ordem de membros builtin novos antes e pessoais depois da ordem salva. | `packages/coding-agent/src/core/preferred-providers.ts` | equivalente parcial |
| `packages/provider/src/registry-service.ts` | Coordena fontes de configuração e conta publicando snapshots alinhados no registry. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/provider/src/registry.ts` | Registry imutável em memória com índice por ID e validação de opções. | `packages/ai/src/models.ts` | equivalente parcial |
| `packages/provider/src/resolver.ts` | Compõe camadas builtin, conta, template e pessoal em configurações validadas. | `packages/coding-agent/src/core/provider-composer.ts` | equivalente parcial |
| `packages/provider/src/sources.ts` | Contratos de fonte, fábrica fail-closed de conta e fonte mutável em memória. | `packages/coding-agent/src/core/models-store.ts` | equivalente parcial |
| `packages/provider/test/provider-config-fixtures.ts` | Fixtures de teste que instanciam ProviderConfig para chave API ou conta Zhipu. | sem equivalente | sem equivalente |
| `packages/rpc/examples/01-basic-ipc.ts` | Exemplo de RPC em memória com ChannelServer, ChannelClient e fila. | sem equivalente | sem equivalente |
| `packages/rpc/examples/02-proxy-channel.ts` | Exemplo de proxy automático de serviço via ProxyChannel. | sem equivalente | sem equivalente |
| `packages/rpc/examples/03-ipc-server-client.ts` | Exemplo multi-cliente com IPCServer, IPCClient e StaticRouter reverso. | sem equivalente | sem equivalente |
| `packages/rpc/examples/04-remote-connection.ts` | Exemplo simulado de resolvedor SSH, socket e transformação de URI. | sem equivalente | sem equivalente |
| `packages/rpc/src/buffer.ts` | Wrapper VSBuffer sobre Uint8Array com leitura/escrita big-endian e UTF-8. | `packages/chord/src/link` | equivalente parcial |
| `packages/rpc/src/channelClient.ts` | Cliente RPC com chamadas, eventos preguiçosos, cancelamento e dispose fail-closed. | `packages/chord/src/remote` | equivalente parcial |
| `packages/rpc/src/channelServer.ts` | Servidor RPC com fila de canais pendentes e frames de erro. | `packages/chord/src/remote` | equivalente parcial |
| `packages/rpc/src/channels.shared.ts` | Interfaces de canal e enums binários de requisição e resposta RPC. | `packages/chord/src/link` | equivalente parcial |
| `packages/rpc/src/channels.ts` | Barrel que reexporta interfaces e classes da camada de canais. | `packages/chord/src/link` | equivalente parcial |
| `packages/rpc/src/delayedChannel.ts` | Wrapper getDelayedChannel que adia chamadas e eventos até resolução de Promise. | sem equivalente | sem equivalente |
| `packages/rpc/src/foundation.ts` | Primitivas base: DisposableStore, Emitter com hooks, Relay e CancellationToken. | `packages/coding-agent/src/core/event-bus.ts` | equivalente parcial |
| `packages/rpc/src/index.ts` | Ponto de entrada público exportando camadas 0 a 6 do pacote RPC. | `packages/chord/src/index.ts` | equivalente parcial |
| `packages/rpc/src/ipc.ts` | Hub multi-cliente IPCServer, par bidirecional IPCClient, multicast e StaticRouter. | `packages/chord/src/remote` | equivalente parcial |
| `packages/rpc/src/logging-middleware.ts` | Decoradores de servidor e cliente RPC para registrar duração e falhas. | sem equivalente | sem equivalente |
| `packages/rpc/src/network-telemetry-middleware.ts` | Middleware de telemetria RPC para agregação ARMS no processo desktop. | `packages/telemetry/src` | equivalente parcial |
| `packages/rpc/src/persistent-protocol.ts` | Protocolo com ACK, heartbeat, buffer de replay limitado e watermarks de fluxo. | `packages/chord/src/link` | equivalente parcial |
| `packages/rpc/src/protocol.ts` | Interface de protocolo, ChunkStream, framing de 13 bytes e MessagePortProtocol. | `packages/chord/src/link` | equivalente parcial |
| `packages/rpc/src/proxy-channel.ts` | Proxy ES6 que mapeia métodos para call e propriedades on* para listen. | sem equivalente | sem equivalente |
| `packages/rpc/src/remote.ts` | Resolvedor de autoridade, fábrica de sockets, URITransformer e reconexão remota. | `packages/env/src` | equivalente parcial |
| `packages/rpc/src/serialization.ts` | Serializador binário com VQL, fallback JSON e base64 para Uint8Array aninhados. | `packages/chord/src/link/binary.ts` | equivalente parcial |
| `packages/server/build-remote.ts` | Empacota servidor stdio remoto em CJS único via esbuild com metadados embutidos. | sem equivalente | sem equivalente |
| `packages/server/buildRemoteValidation.ts` | Valida ausência de importações runtime não resolvidas de undici no bundle remoto. | sem equivalente | sem equivalente |
| `packages/server/src/bundledZCodeBuiltinProviderConfig.ts` | Lê e materializa configuração embutida de provedores nativos ZCode no servidor. | sem equivalente | sem equivalente |
| `packages/server/src/entry-http.ts` | Ponto de entrada HTTP que materializa configuração e inicia servidor Hono. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/server/src/entry-stdio.ts` | Ponto de entrada stdio com handshake hello/ack, redirecionamento de logs e RPC. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/server/src/hostCapability.ts` | Armazena tokens efêmeros de uso único para autenticar trusted-host WebSocket. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/server/src/http.ts` | Servidor HTTP/WebSocket Hono com auth por token, RPC, callbacks e estáticos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/server/src/index.ts` | Reexporta createHttpServer como ponto de entrada público do pacote server. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/server/src/remote/backend.ts` | Define interface IRemoteBackend para detecção, upload, execução e leitura remota. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/closeEvent.ts` | Controla evento onClose com replay tardio e mapeamento POSIX de sinal. | `packages/env/src/connection.ts` | equivalente parcial |
| `packages/server/src/remote/connect.ts` | Orquestra detecção, deploy, execução, handshake, proxy WSL e canais RPC remotos. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/create-backend.ts` | Fábrica assíncrona que instancia backend remoto SSH, WSL ou Docker. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/deploy.ts` | Orquestra deploy remoto versionado de Node, servidor, node-pty, GLM e ferramentas. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/deployShared.ts` | Utilitários compartilhados de deploy remoto para comandos POSIX, checagem e waitForClose. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/detectEnv.ts` | Normaliza plataforma/arquitetura remota e corrige uname falso via ostype do kernel. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/docker-backend.ts` | Implementa IRemoteBackend sobre docker exec com upload via stdin e diagnóstico. | sem equivalente | sem equivalente |
| `packages/server/src/remote/docker-detect.ts` | Localiza binário docker, testa disponibilidade do daemon e lista contêineres JSON. | sem equivalente | sem equivalente |
| `packages/server/src/remote/handshake.ts` | Executa handshake zcode-hello/ack no stdout ignorando banners SSH com diagnósticos. | `packages/env/src/connection.ts` | equivalente parcial |
| `packages/server/src/remote/index.ts` | Barrel de exportação da API pública de conexão e backends remotos. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/localTarGz.ts` | Empacota e extrai arquivos tar.gz em Node puro contra travessia de caminho. | sem equivalente | sem equivalente |
| `packages/server/src/remote/posixShell.ts` | Fornece quoting seguro POSIX, expansão de til e escrita literal de arquivos. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/remoteAssetCache.ts` | Gerencia cache local content-addressed e downloads CDN com locks, SHA-256 e staging. | sem equivalente | sem equivalente |
| `packages/server/src/remote/remoteAssetCdn.ts` | Resolve URLs candidatas de CDN por versão, valida pinagem e codifica caminhos. | sem equivalente | sem equivalente |
| `packages/server/src/remote/remoteAssetDeployDecision.ts` | Decide deploy remoto versionado de node-runtime e node-pty comparando metadados. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/remoteAssetInstaller.ts` | Instala componentes remotos por upload local tar.gz ou download curl/wget. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/remoteAssetLiveIdentity.ts` | Resolve manifesto de identidade content-addressed de ativos remotos via mock ou CDN. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/remoteAssetNetwork.ts` | Resolve função fetch com porta de rede configurada para ativos remotos. | `packages/coding-agent/src/core/http-dispatcher.ts` | equivalente parcial |
| `packages/server/src/remote/remoteAssetPreflight.ts` | Detecta ferramentas remotas de download, tar, SHA-256 e progresso para deploy. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/remoteConnectionProgressContext.ts` | Correlaciona logs de conexões remotas concorrentes por requestId via AsyncLocalStorage. | fora do escopo de harness | fora do escopo de harness |
| `packages/server/src/remote/remoteDeployLock.ts` | Implementa trava distribuída remota via mkdir POSIX com heartbeat e stale recovery. | sem equivalente | sem equivalente |
| `packages/server/src/remote/remotePlatformSupport.ts` | Valida suporte remoto POSIX rejeitando hosts Windows nativos com erro codificado. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/runtimeToolDeploy.ts` | Implanta ferramentas de runtime remotas verificando versão e presença do binário. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/serverBundleDeployCheck.ts` | Verifica marcadores de canais no bundle remoto para decidir redeploy. | sem equivalente | sem equivalente |
| `packages/server/src/remote/ssh-backend.ts` | Backend SSH via ssh2 com exec POSIX, túnel TCP e upload SFTP/exec. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/sshAuth.ts` | Configura autenticação ssh2, responder keyboard-interactive com detecção 2FA e erros. | `packages/env/src` | equivalente parcial |
| `packages/server/src/remote/sshUploadProgress.ts` | Formata erros SFTP e reporta progresso de upload SSH com throttling. | sem equivalente | sem equivalente |
| `packages/server/src/remote/stdio-socket.ts` | Adapta StdioStream de backend remoto para interface ISocket do RPC. | `packages/env/src/connection.ts` | equivalente parcial |
| `packages/server/src/remote/wsl-backend.ts` | Backend remoto WSL via wsl.exe com UNC, detecção de proxy e lifecycle. | `packages/coding-agent/src/utils/wsl.ts` | equivalente parcial |
| `packages/server/src/remote/wsl-detect.ts` | Detecta disponibilidade e lista distros WSL decodificando UTF-16LE com cache TTL. | sem equivalente | sem equivalente |
| `packages/server/src/remote/wslProxy.ts` | Resolve e testa conectividade de proxy loopback do host Windows no WSL. | sem equivalente | sem equivalente |
| `packages/server/src/remote/zcodeAgentBundleWrapper.ts` | Gera e valida wrapper POSIX para executar zcode.cjs via Node remoto. | sem equivalente | sem equivalente |
| `packages/server/src/remote/zcodeAgentDeploy.ts` | Orquestra deploy remoto do runtime ZCode Agent, plugins oficiais e wrapper. | sem equivalente | sem equivalente |
| `packages/server/src/remote/zcodeAgentDevDeploy.ts` | Implanta bundle zcode.cjs e plugins locais no remoto em modo desenvolvimento. | sem equivalente | sem equivalente |
| `packages/server/src/remote/zcodeAgentOfficialPluginAssets.ts` | Define catálogo e arquivos obrigatórios de plugins oficiais para deploy remoto. | sem equivalente | sem equivalente |
| `packages/server/src/remote/zcodeAgentOfficialPluginPermissionRepair.ts` | Repara permissões u+rwX em diretórios legados de plugins oficiais no remoto. | sem equivalente | sem equivalente |
| `packages/server/src/remote/zcodeAgentWrapperDeploy.ts` | Implanta wrapper executável do agent remoto via upload WSL ou shell POSIX. | sem equivalente | sem equivalente |
| `packages/server/src/source-server/index.ts` | Reexporta adaptador de transporte do Source Server. | `packages/env/src` | equivalente parcial |
| `packages/server/src/source-server/sourceServerProbe.ts` | Executa sonda única POSIX de plataforma, libc, instalação e status remoto. | `packages/env/src` | equivalente parcial |
| `packages/server/src/source-server/sourceServerReleaseDownload.ts` | Gera comando remoto de download do Source Server com validação SHA-256. | sem equivalente | sem equivalente |
| `packages/server/src/source-server/sourceServerTransportRuntime.ts` | Utilitários de shell quoting, parsing JSON/semver tolerante e Duplex sobre stdio. | `packages/env/src/connection.ts` | equivalente parcial |
| `packages/server/src/source-server/transportAdapter.ts` | Adaptador Source Server para probe, instalação, daemon, canal TCP/stdio e cancelamento. | `packages/env/src` | equivalente parcial |
| `packages/server/src/stdio-lifecycle.ts` | Gerencia encerramento gracioso por EOF/erro de stdin ou sinais com timeouts. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/server/src/stdio.ts` | Expõe serviços RPC e canal reverso sobre stdin/stdout do processo servidor. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/server/src/stdioDeviceMid.ts` | Inicializa deviceMid de telemetria no servidor remoto sem bloquear boot. | `packages/coding-agent/src/core/client-identity.ts` | equivalente parcial |
| `packages/server/src/stdioServices.ts` | Inicializa serviços locais, cifra de credenciais e proxy no servidor stdio. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/server/test/remoteOfficialPluginAssets.test.ts` | Testa sincronia entre manifesto remoto de assets do design-plugin e seeds locais | fora do escopo de harness | fora do escopo de harness |
| `packages/server/test/tsupConfig.test.ts` | Testa defines de provider e dependências externas no tsup do servidor HTTP | fora do escopo de harness | fora do escopo de harness |
| `packages/server/tsup.config.ts` | Configura empacotamento tsup ESM do servidor HTTP e externalizações CJS/nativas. | sem equivalente | sem equivalente |
| `packages/services/src/accessor.ts` | Interface agregadora dos serviços consumidos pela camada de interface | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/app-control/context.ts` | Chave simbólica e extrator de vínculo confiável para controle de sessões | sem equivalente | sem equivalente |
| `packages/services/src/app-control/contract.example.ts` | Exemplo mínimo de uso do serviço de controle de sessões | sem equivalente | sem equivalente |
| `packages/services/src/app-control/contract.ts` | Contratos de vínculo, descoberta multi-host, navegação e criação para controle de sessões | sem equivalente | sem equivalente |
| `packages/services/src/app-control/discovery-directory.ts` | Diretório de fontes locais e remotas com validação por membershipId e snapshot | sem equivalente | sem equivalente |
| `packages/services/src/app-control/discovery.ts` | Portas de listagem de projetos e sessões com paginação e validação pós-await | sem equivalente | sem equivalente |
| `packages/services/src/app-control/execution.ts` | Portas de execução idempotente para criar, enviar, interromper, renomear e bifurcar sessões | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/app-control/index.ts` | Fábrica do serviço de controle de sessões e vínculo de sessões ou clientes | sem equivalente | sem equivalente |
| `packages/services/src/app-control/module.ts` | Manifesto de dependências e pontos de entrada do módulo app-control | sem equivalente | sem equivalente |
| `packages/services/src/app-control/observation.ts` | Observação em tempo real de conversas e operações via frames e deltas | sem equivalente | sem equivalente |
| `packages/services/src/app-control/reverseRpc.ts` | Despachante JSON-RPC reverso com tabela fechada, cancelamento por callId e sanitização de erros | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/bigmodel/codingPlanEntitlement.ts` | Consulta de elegibilidade pessoal e de equipe ao Coding Plan na BigModel | sem equivalente | sem equivalente |
| `packages/services/src/bigmodel/teamPlanApiKey.ts` | Provisionamento e diagnóstico de chave de API por projeto para planos de equipe | sem equivalente | sem equivalente |
| `packages/services/src/bot-project-runtime/contract.example.ts` | Exemplo mínimo de verificação de conexão do runtime remoto para bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bot-project-runtime/contract.ts` | Contratos de roteamento e conexão remota de projetos para bots corporativos | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bot-project-runtime/index.ts` | Roteador com lease por geração para serviços remotos usados por bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bot-project-runtime/module.ts` | Manifesto de dependências e entradas públicas do módulo bot-project-runtime | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/botConfigHelpers.ts` | Funções auxiliares de busca, autorização e normalização de configuração de bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/bots.ts` | Contratos e descritor RPC de configuração, registro e eventos para bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/botsService.ts` | Orquestrador central dos bots IM para elicitation, streaming, tópicos, comandos e runtime | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/channelMentionResolver.ts` | Resolve menções por nome em canais usando diretório e candidatos confiáveis | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/channelReply.ts` | Valida autorização, idempotência e envio de respostas para canal de grupo | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/channelRuntime.ts` | Gerencia locks em disco por lease, fila latest-wins e backoff de polling | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/commandOrder.ts` | Define a ordem fixa dos comandos exibidos no menu dos bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/commandParser.ts` | Analisa comandos slash bilíngues e ações de aprovação ou seleção dos bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/config.ts` | Define arquivos v3, chaves de credencial e normalizadores de configuração dos bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/feishuChannelRuntime.ts` | Controla ciclo de vida WebSocket Feishu/Lark com lock distribuído e reconexão | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/groupAdminAttention.ts` | Deduplica menções ao administrador de grupo e define erros de atenção | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/groupDeliveryThrottle.ts` | Reserva intervalo mínimo de 250 ms entre envios por grupo | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/groupQueueCard.ts` | Sincroniza cartão de fila em grupo com transição monotônica de estado | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/groupReply.ts` | Calcula fallback limitado de alvo quando a resposta em grupo falha | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/groupResultDelivery.ts` | Entrega idempotente de resultados em grupo com estado unknown e retentativa | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/groupSessions.ts` | Calcula chaves de conversa em grupo ou tópico e permissões de dono | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/messages.ts` | Catálogo i18n (zh-CN/en-US) de mensagens e comandos para bots corporativos | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/modelSelectionHelpers.ts` | Helpers para prefixo nativo de provedor e resolução de modelo em bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/feishuAppRegistration.ts` | Fluxo OAuth device-code para criação e registro de app Feishu/Lark | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/feishuGroupMessages.ts` | Parser de menções, cartões e texto em mensagens de grupo Feishu | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/feishuProvider.ts` | Adaptador Feishu/Lark com WebSocket, Card JSON 2.0, reações, tópicos e anexos | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/groupInputReaction.ts` | Máquina de estados monotônica e serializada para reações de status em grupo | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/groupMemberDirectory.ts` | Cache paginado com TTL de nomes de membros em grupos Feishu | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/providerRequest.ts` | Wrapper fetch com timeout cobrindo leitura completa do corpo para APIs de bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/telegramProvider.ts` | Adaptador Telegram Bot API para comandos, inline keyboard, markdown e downloads | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/types.ts` | Contratos TypeScript do adaptador de provedor e cartões streaming de bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/webhookProvider.ts` | Adaptador HTTP webhook genérico com retentativa, segredo e elicitação estruturada | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/weixinProvider.ts` | Adaptador Weixin iLink com long-polling, envio, typing e descriptografia AES-128-ECB | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/providers/weixinRegistration.ts` | Fluxo QR code de login e registro de token Weixin iLink | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/replyFormatter.ts` | Formatador de blocos, tool calls, permissões e diffs para respostas de bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/repo.ts` | Repositório com file lock e gravação atômica para config e estado v3 de bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/statusFormatting.ts` | Formatação de duração, progresso e resumo de alterações de turno para /status | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/storageMigration.ts` | Migração legada de configuração e estado de bots para esquema v3 | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/taskStreamHub.ts` | Hub de assinatura única por tarefa distribuindo eventos entre canais de bots | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/telegramChannelRuntime.ts` | Runtime de ciclo de vida e long-polling Telegram com lock exclusivo por token | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topic-history-attachment/contract.example.ts` | Exemplo de conformidade do contrato de geração de anexo de histórico de tópico | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topic-history-attachment/contract.ts` | Assinatura pura do contrato CreateTopicHistoryAttachment para histórico de tópico | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topic-history-attachment/module.ts` | Manifesto de governança arquitetural do módulo bot-topic-history-attachment | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topicContinuation.ts` | Coordenador de continuação em tópicos que interrompe run ativo antes de enviar lote | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topicHistory.ts` | Leitor paginado de histórico de tópico com detecção de lacunas e filtragem de cartões | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topicHistoryAttachment.ts` | Serializador de histórico de tópico em text/plain com índice para ReadTopicResource | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topicPreparationState.ts` | Estado transitório de preparação, espera de parada e falha de entradas em tópico | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/topicResource.ts` | Autorizador e downloader de recursos de tópico com rechecagem contra TOCTOU | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/weixinChannelRuntime.ts` | Executa polling longo de bots Weixin com lock, backoff e cursor persistido. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/bots/workspaceHelpers.ts` | Normaliza e resolve workspaces permitidos e chaves canônicas para bots. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/broadcast/broadcast.ts` | Interface RPC de broadcast entre janelas e leases de claim no host. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/broadcast/broadcastService.ts` | Implementa broadcast e claims temporários ou permanentes via parentPort ou local. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/client-config/clientConfig.ts` | Interface RPC para leitura de snapshot de configuração pública do cliente. | sem equivalente | sem equivalente |
| `packages/services/src/client-config/clientConfigService.ts` | Busca /api/v1/client/configs por identidade com cache stale-while-revalidate e fallback. | sem equivalente | sem equivalente |
| `packages/services/src/client-scenes/clientScenes.ts` | Tipos e contrato RPC de cenas e prompts i18n da interface inicial. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/client-scenes/clientScenesService.ts` | Cliente HTTP GET que obtém lista de cenas da API ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cloud-content/cloudContent.ts` | Contrato RPC para mídia publicada e bundles zip de conteúdo em nuvem. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cloud-content/cloudContentService.ts` | Servidor HTTP local com CSP restritiva para servir bundles zip em lease. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cloud-content/contentBundleCache.ts` | Cache em disco com validação SHA-256, extração yauzl segura e despejo LRU. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/coding-plan-subscription/bigmodelCodingPlanSubscriptionProvider.ts` | Cliente BigModel e Z.ai para assinaturas, Stripe, PayPal, enterprise e configs remotas. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/coding-plan-subscription/codingPlanSubscription.ts` | Interface RPC de planos, pagamentos, claim manual e flags de workflow dinâmico. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/coding-plan-subscription/codingPlanSubscriptionService.ts` | Roteia chamadas entre providers BigModel e Z.ai e aplica modo de workflow. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/coding-plan-subscription/zaiCodingPlanSubscriptionProvider.ts` | Especializa provider de assinatura para domínio e headers enterprise do Z.ai. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/collection.ts` | Registro de serviços e exposição seletiva no ChannelServer com política de credenciais. | sem equivalente | sem equivalente |
| `packages/services/src/commands/commandFileParser.ts` | Lê e gera frontmatter Markdown de comandos preservando campos existentes. | `packages/coding-agent/src/extensions/_shared/commands/command-file.ts` | equivalente parcial |
| `packages/services/src/commands/commands.ts` | Interface RPC para listar, criar, editar, remover e habilitar comandos. | `packages/coding-agent/src/extensions/commands` | equivalente parcial |
| `packages/services/src/commands/commandsService.ts` | Descobre comandos de usuário, projeto e plugins com CRUD e overrides. | `packages/coding-agent/src/extensions/commands` | equivalente parcial |
| `packages/services/src/conversation-share/conversationShare.ts` | Contrato RPC de compartilhamento de conversas, preflight, progresso e sanitização de erros. | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/services/src/conversation-share/conversationShareArtifactDiscovery.ts` | Descobre e materializa anexos de entrada e previews dentro dos limites. | sem equivalente | sem equivalente |
| `packages/services/src/conversation-share/conversationShareArtifactSource.ts` | Lê e faz stat de artefatos locais ou remotos validando limites do workspace. | sem equivalente | sem equivalente |
| `packages/services/src/conversation-share/conversationShareConnectionScope.ts` | Restringe serviço de compartilhamento por modo desktop ou bloqueia cliente móvel remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-share/conversationShareHttpClient.ts` | Cliente HTTP de compartilhamento com Zod, checagem de integridade e Retry-After. | `packages/coding-agent/src/modes/interactive` | equivalente parcial |
| `packages/services/src/conversation-share/conversationShareInlineImages.ts` | Converte imagens inline de tool calls em artefatos validando base64 e MIME. | sem equivalente | sem equivalente |
| `packages/services/src/conversation-share/conversationShareIntegrity.ts` | Canonicaliza JSON e valida hashes SHA-256 de payloads e artefatos compartilhados | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-share/conversationSharePublicProjection.ts` | Projeta linhas da conversa para formato público com allow-list e IDs opacos | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-share/conversationShareService.ts` | Orquestra pré-checagem, upload, polling de segurança e importação de conversas compartilhadas | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-share/conversationShareWorkflowSnapshot.ts` | Coleta estado e artefatos de workflows para blocos de conteúdo compartilháveis | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-share/sharedContextFormatter.ts` | Formata linhas e artefatos importados de compartilhamento em Markdown para novo contexto | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-telemetry/contract.example.ts` | Define exemplo estático de fato de telemetria de turno remoto móvel | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-telemetry/contract.ts` | Reexporta contrato de telemetria remota de conversa | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-telemetry/conversationTelemetry.ts` | Expõe stream RPC de fatos de telemetria por workspace para clientes conectados | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-telemetry/module.ts` | Declara definição de módulo DI do serviço de telemetria de conversa | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/conversation-telemetry/remoteConversationTelemetry.ts` | Processa fatos remotos de turnos móveis e reporta eventos ao motor de telemetria | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/credential/credential.ts` | Define interface RPC de credenciais e restringe recuperação ao Desktop local | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/services/src/credential/credentialService.ts` | Gerencia cofre cifrado de credenciais com lock, CAS, geração e recuperação segura | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/services/src/credential/providers/credentialCipherProvider.ts` | Cria provedor legado de cifra para migração ou fixtures de credenciais | sem equivalente | sem equivalente |
| `packages/services/src/cua-permission-broker/cuaAgentAdmissionGate.ts` | Implementa barreira obsoleta de admissão de agentes durante recuperação do helper CUA | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/cuaHelperInstaller.ts` | Normaliza arquiteturas e instancia instalador do helper CUA no macOS | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/cuaPermissionService.ts` | Registra descritor RPC e reexporta tipos de permissão do helper CUA | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/cuaPipSession.ts` | Define interface e descritor RPC do serviço de sessão PiP do CUA | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/cuaPipSessionService.ts` | Publica eventos de foco e ciclo de vida para janela PiP CUA | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/cuaStandaloneStatusLaunch.ts` | Resolve caminhos candidatos para lançamento autônomo de status do helper CUA | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/index.ts` | Reexporta servidor, protocolo de broker e helpers CUA na camada de serviços | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/stableCuaTransport.ts` | Armazena pipe nomeado estável e receita de runtime Windows para CUA | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/windowsCuaDevHelperHost.ts` | Gerencia ciclo de vida em duas fases do processo helper CUA no Windows | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/windowsCuaDevRuntime.ts` | Valida manifesto, caminhos e SHA-256 do runtime CUA empacotado ou dev Windows | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/cua-permission-broker/windowsCuaHelperHostSupport.ts` | Fornece adaptadores de fork, encerramento seguro e parser IPC do helper Windows | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/commandDataSync.ts` | Sincroniza comandos de usuário entre dispositivos com escrita atômica e overrides de estado | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/contract.example.ts` | Exemplo de fluxo de exportação, verificação de acesso e importação de sincronização | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/contract.ts` | Define contratos RPC para sincronização por categoria, config de usuário e estado | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/deviceSyncStateService.ts` | Persiste em arquivo local último resultado e timestamp de sincronização por dispositivo | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/directoryContent.ts` | Escaneia diretórios e gera hash SHA-256 determinístico por caminho sem seguir symlinks | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/hookDataSync.ts` | Sincroniza hooks do usuário em config.json com dry-run e preservação de enabled | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/index.ts` | Ponto de entrada browser-safe exportando apenas os contratos de data-sync | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/inlinePluginDataSync.ts` | Sincroniza plugins inline em arquivo compactado preservando data local e opções portáveis | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/mcpDataSync.ts` | Sincroniza servidores MCP do usuário reescrevendo caminhos de home e workspace | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/module.ts` | Manifesto de módulo de governança arquitetural do serviço data-sync-service | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/node.ts` | Ponto de entrada Node exportando implementações das categorias de sincronização de dados | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/skillDataSync.ts` | Sincroniza diretórios de habilidades tratando aninhamento, symlinks, limite de bytes e rollback | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/subagentDataSync.ts` | Sincroniza subagentes Markdown de usuário e overrides de modelo de agentes embutidos | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/syncUtils.ts` | Utilitários de serialização JSON ordenada e formatação de mensagem de erro | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/data-sync/userConfigSyncService.ts` | Roteador RPC de sincronização para subagentes, comandos e hooks de usuário | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/descriptors.ts` | Cria descritores tipados de canais de serviço RPC com marcação phantom | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/auditLog.ts` | Registra auditoria diária em JSONL (0600) com rotação e retenção de 30 dias | sem equivalente | sem equivalente |
| `packages/services/src/extensions/capabilityGateway.ts` | Gateway único validando entrada, manifesto, protocolo, concessões e revogação ao vivo | `packages/coding-agent/src/core/extensions` | equivalente parcial |
| `packages/services/src/extensions/capabilityTypes.ts` | Define tipos compartilhados de contexto de chamada e assinatura com falha | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/contextPump.ts` | Bombeia revisões de composição de contexto por workspace e modelo de rascunho | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/contract.example.ts` | Exemplo de assinatura de contribuições e chamada de recarga de extensões | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/contract.ts` | Contrato RPC principal do serviço de extensões entre Renderer e Window Host | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/extensions/draftRelay.ts` | Repassa solicitações de abertura de rascunho pré-preenchido para a janela Renderer | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/envState.ts` | Armazena estado de ambiente reportado pelo Renderer e notifica alterações de locale | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/generationPump.ts` | Agrega eventos de streaming e métricas finais para calcular TPS do turno principal | `.nycode/extensions/tps.ts` | equivalente parcial |
| `packages/services/src/extensions/grantRequestRelay.ts` | Coalesce e repassa pedidos de diálogo de autorização de extensão ao Renderer | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/grants/contract.ts` | Contrato RPC para conceder, revogar, decidir ativação e consultar auditoria de extensões | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/grantsStore.ts` | Gerencia concessões em grants.json, consentRevision, retenção de ativação e reconciliação de manifesto | `packages/coding-agent/src/core/trust-manager.ts` | equivalente parcial |
| `packages/services/src/extensions/index.ts` | Ponto de entrada browser-safe exportando contratos de extensões, vistas e concessões | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/manifestReader.ts` | Localiza e faz parse de plugin.json seguindo ordem de prioridade dos candidatos | `packages/coding-agent/src/core/nycode-manifest.ts` | equivalente parcial |
| `packages/services/src/extensions/mentionItems.ts` | Roteia candidatos de menção do compositor entre comandos de extensão e ferramentas CLI | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/modelsBackend.ts` | Fornece lista de modelos visíveis do seletor para a capacidade models.list | `packages/coding-agent/src/core/model-registry.ts` | equivalente parcial |
| `packages/services/src/extensions/module.ts` | Manifesto de módulo de governança arquitetural do serviço extensions-service | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/node.ts` | Ponto de entrada Node exportando createWindowHostExtensions e construtores do gateway | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/notificationRelay.ts` | Aplica silenciamento, cota diária e intervalo mínimo ao repassar notificações de extensões | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/pluginProjects.ts` | Garante e consulta projeto isolado por plugin em seu diretório workspace próprio | sem equivalente | sem equivalente |
| `packages/services/src/extensions/sessionControls.ts` | Executa resolução de interações e troca de modo restritas ao projeto do plugin | sem equivalente | sem equivalente |
| `packages/services/src/extensions/sessionListPump.ts` | Projeta tarefas do controlador em stream snapshot e delta limitado por linhas | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/sessionReads.ts` | Mantém espelhos compartilhados de sessões V4 com limites, orçamento e filtro de interações | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/sessionsAudit.ts` | Monta entradas de auditoria de escrita em sessão omitindo textos e caminhos sensíveis | sem equivalente | sem equivalente |
| `packages/services/src/extensions/sessionsBackend.ts` | Adapta controle de sessões com vínculo de cliente, cercas de geração e auditoria | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/settingsBackend.ts` | Lê e atualiza configurações de usuário do plugin validando contra schema userConfig | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/services/src/extensions/viewRelay.ts` | Gerencia ciclo de vida de vistas sandboxed de extensões e pedidos views.open | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/extensions/views/contract.ts` | Contrato RPC para preparar, consultar, notificar e abrir vistas e rascunhos | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/extensions/windowHostExtensions.ts` | Conecta host de janela ao extension-host via MessagePort, gerenciando grants, views e inventário. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/extensions/workbenchState.ts` | Mantém estado de sessões visíveis no renderer e coordena assinaturas CLI por workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/feedback/compactLogArchive.ts` | Prepara e limpa arquivo ZIP compacto com logs diagnósticos e memória do CLI. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/services/src/feedback/feedback.ts` | Define contrato RPC e tipos do serviço de tickets de feedback e anexos. | `packages/coding-agent/src/core/bug-report-upload.ts` | equivalente parcial |
| `packages/services/src/feedback/feedbackHttpClient.ts` | Cliente HTTP de tickets de feedback, token anônimo, redação e upload multipart OSS. | `packages/coding-agent/src/core/bug-report-upload.ts` | equivalente parcial |
| `packages/services/src/feedback/feedbackLogArchive.ts` | Empacota logs diagnósticos com O_NOFOLLOW, projeção de config e redação em ZIP. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/services/src/feedback/feedbackService.ts` | Orquestra tickets de feedback, credenciais JWT ou anônima e eventos de upload. | `packages/coding-agent/src/core/bug-report-upload.ts` | equivalente parcial |
| `packages/services/src/file/file.ts` | Contrato RPC de leitura de arquivos, índice do workspace, .zcodeignore e design HTML. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/file/fileService.ts` | Implementa leitura fatiada, cache de existência, índice empacotado e lock de escrita HTML. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/file/workspaceFileIgnore.ts` | Gerencia regras .zcodeignore via pacote ignore e escrita atômica com seções marcadas. | sem equivalente | sem equivalente |
| `packages/services/src/file/workspaceFileMentionFilter.ts` | Filtro de menções que exclui .env, binários e ocultos preservando arquivos em .github. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/file/workspaceFileSearch.ts` | Desempacota índice colunar em lotes com setImmediate e executa busca top-K no Host. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/fileWatcher/fileWatcher.ts` | Contrato RPC para monitorar caminhos do sistema de arquivos com stream de eventos. | `packages/coding-agent/src/utils/fs-watch.ts` | equivalente parcial |
| `packages/services/src/fileWatcher/fileWatcherService.ts` | Serviço fs.watch com debounce, max-wait, validação de inode em rename e diagnóstico. | `packages/coding-agent/src/utils/fs-watch.ts` | equivalente parcial |
| `packages/services/src/fs/atomicFileUtils.ts` | Escrita atômica via temp+rename com retries Windows, file-lock e atualização segura de JSON. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/services/src/fs/fsFaultInjection.ts` | Injetor de falhas de filesystem via ambiente para testes E2E, bloqueado em produção. | sem equivalente | sem equivalente |
| `packages/services/src/gen-ui/adapters/files.ts` | Lê fragmentos HTML de GenUI validando confinamento, O_NOFOLLOW e limite de 5 MB. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/gen-ui/adapters/service.ts` | Serviço GenUI que injeta estado inicial, CSP e registra sandbox no desktop. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/gen-ui/adapters/stateStorage.ts` | Persiste estado de widgets GenUI com file-lock, limite de entradas e fs.watch. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/gen-ui/app/ports.ts` | Define interface de porta GenUiStateStorage para leitura, escrita e listagem de estado. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/gen-ui/contract.example.ts` | Exemplo de parâmetros GenUiPrepareParams para preparação de sandbox GenUI. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/gen-ui/contract.ts` | Contrato RPC IGenUiService para documentos, estado e sandbox de widgets GenUI. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/gen-ui/index.ts` | Reexporta descritor IGenUiService e tipo GenUiPrepareParams do módulo gen-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/gen-ui/module.ts` | Manifesto declarativo do módulo gen-ui-service com dependências e entrypoints públicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/gen-ui/node.ts` | Entrypoint Node que reexporta createGenUiService dos adapters de gen-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/git/commitMessageFileScope.ts` | Filtra alterações Git pelos arquivos modificados na sessão atual para gerar commit. | sem equivalente | sem equivalente |
| `packages/services/src/git/config.ts` | Constantes de timeout/buffer Git, binários no Windows e limpeza de variáveis locais. | `packages/coding-agent/src/extensions/git-checkpoint` | equivalente parcial |
| `packages/services/src/git/git.ts` | Contrato RPC IGitService para status, branches, diffs, stage, commit, push e mensagem. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/git/gitCheckpoint.ts` | Contrato RPC IGitCheckpointService para criar, comparar, restaurar e remover checkpoints Git. | `packages/coding-agent/src/extensions/git-checkpoint` | equivalente parcial |
| `packages/services/src/git/gitCheckpointService.ts` | Serviço de checkpoints Git que valida escopo do workspace e delega ao repo/store. | `packages/coding-agent/src/extensions/git-checkpoint` | equivalente parcial |
| `packages/services/src/git/gitCommitMessageGenerator.ts` | Gera e valida mensagens Conventional Commit via LLM com diffs e contexto limitados. | sem equivalente | sem equivalente |
| `packages/services/src/git/gitService.ts` | Implementa IGitService com recorte de monorepo, filtro de untracked vazios e refresh único. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/git/managed-worktree/contract.example.ts` | Exemplo de uso da porta GitWorktreeRepo para remoção com erro estruturado. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/git/managed-worktree/contract.ts` | Contrato GitWorktreeRepo para listar, criar, remover, podar e inspecionar worktrees gerenciados. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/git/managed-worktree/gitWorktreeRepo.ts` | Gerencia worktrees em buckets, aplica patches de alterações não comitadas e .worktreeinclude. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/git/managed-worktree/index.ts` | Reexporta contrato e implementação de repositório de worktrees gerenciados. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/git/managed-worktree/module.ts` | Manifesto declarativo do módulo managed-worktree-repo com dependências e provisões. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/git/providers/gitCommandProvider.ts` | Executa comandos Git com timeout, limite de bytes e degradação de erro spawn. | `packages/coding-agent/src/core/exec.ts` | equivalente parcial |
| `packages/services/src/git/providers/gitEnvironmentProvider.ts` | Descobre e cacheia binário Git executável e constrói ambiente de execução. | sem equivalente | sem equivalente |
| `packages/services/src/git/repo/gitCheckpointHelpers.ts` | Parsers de diff/ls-tree, normalização de caminhos e ambiente para checkpoints Git. | `packages/coding-agent/src/extensions/git-checkpoint/checkpoints.ts` | equivalente parcial |
| `packages/services/src/git/repo/gitCheckpointRepo.ts` | Cria, compara e restaura checkpoints em refs ocultas com checagem 3-way de conflitos. | `packages/coding-agent/src/extensions/git-checkpoint` | equivalente parcial |
| `packages/services/src/git/repo/gitCheckpointStore.ts` | Persiste manifestos JSON de checkpoints de forma atômica e serializada por workspace. | `packages/coding-agent/src/extensions/git-checkpoint/checkpoints.ts` | equivalente parcial |
| `packages/services/src/git/repo/gitCliHelpers.ts` | Parsers de status porcelain v2, numstat, erros de branch e contagem de linhas. | sem equivalente | sem equivalente |
| `packages/services/src/git/repo/gitCliRepo.ts` | Repositório Git completo via CLI para painel UI: status, grafo, diff, commit e push. | sem equivalente | sem equivalente |
| `packages/services/src/git/repo/gitCliTypes.ts` | Contratos e tipos de snapshot para o serviço Git CLI do desktop. | sem equivalente | sem equivalente |
| `packages/services/src/highspeed/highspeedCard.ts` | Descritor RPC do serviço de cartão de inferência acelerada Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/highspeed/highspeedCardService.ts` | Gerencia sorteio, orçamento de 1s, duplo JWT e fallback de cartão Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/highspeed/highspeedHttpTransport.ts` | Transporte HTTP com deadline de 20s e logs sanitizados para gateway Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/highspeed/highspeedMockTransport.ts` | Transporte simulado determinístico para cenários de teste do serviço Highspeed. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/hooks/hooks.ts` | Contrato RPC para carregar, salvar e conceder confiança a hooks de workspace. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/services/src/hooks/hooksService.ts` | Carrega hooks, valida trust store SHA-256 fail-closed e grava config.json atomicamente. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/services/src/hooks/index.ts` | Reexporta descritor e fábrica do serviço de hooks. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/services/src/hooks/workspaceHookConfigMutation.ts` | Reexporta utilitários atômicos de mutação de configuração de hooks do pacote shared. | sem equivalente | sem equivalente |
| `packages/services/src/hooks/workspaceHookSettingsModel.ts` | Converte definições canônicas e legadas de hooks para o modelo da UI. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/services/src/index.ts` | Barrel browser-safe que exporta descritores e contratos de serviços para o renderer. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/logger/serviceLogger.ts` | Logger por escopo com traceId, pid e supressão de debug fora de desenvolvimento. | sem equivalente | sem equivalente |
| `packages/services/src/managed-worktree-tasks/contract.example.ts` | Exemplo mínimo de limpeza de worktrees ociosos via IManagedWorktreeService. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/contract.ts` | Contrato RPC de criação, fork, fallback e remoção de worktrees gerenciados. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/index.ts` | Barrel de exportação do módulo managed-worktree-tasks. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/module.ts` | Metadados de dependências e provisão do módulo managed-worktree-tasks. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/ports.ts` | Define portas injetadas de git, repositório, runtime, agente e trava de remoção. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/removal-gate.ts` | Trava síncrona de remoção e barreira settle para operações de sessão concorrentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/removal.ts` | Orquestra checagens, descarga de sessões CLI e remoção segura de worktree. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/managed-worktree-tasks/service.ts` | Implementa ciclo completo de criação, retry, fallback local e descarte de worktrees. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/marketing-touch/marketingAssetRegistry.ts` | Autoriza, baixa e valida por SHA-256 e magic bytes mídias de campanhas. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/marketing-touch/marketingTouch.ts` | Descritor RPC para consulta de campanhas de marketing e reporte de ações. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/marketing-touch/marketingTouchService.ts` | Consulta entregas de marketing e reporta cliques isolando escopo por troca de token. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/mcp-sync/mcpSync.ts` | Contrato RPC de sincronização, leitura/gravação, status e confiança de MCPs. | `packages/coding-agent/src/extensions/mcp` | equivalente parcial |
| `packages/services/src/mcp-sync/mcpSyncService.ts` | Sincroniza servidores MCP, reescreve caminhos filesystem remotos e grava config 0600 atomicamente. | `packages/coding-agent/src/extensions/mcp` | equivalente parcial |
| `packages/services/src/media-preview/mediaPreview.ts` | Prepara prévias de mídia via URL local autorizada ou payload inline em base64. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/memory/index.ts` | Reexporta interface, códigos de erro e fábrica do serviço de memória. | `packages/coding-agent/src/extensions/memory` | equivalente parcial |
| `packages/services/src/memory/memory.ts` | Define o contrato RPC IMemoryService, códigos de erro e resumos de memória. | `packages/coding-agent/src/extensions/memory` | equivalente parcial |
| `packages/services/src/memory/memoryService.ts` | Lê e grava memória do usuário além de listar e ler memórias de projetos. | `packages/coding-agent/src/extensions/memory` | equivalente parcial |
| `packages/services/src/memory/projectMemoryStableRead.ts` | Lê arquivo de memória via handle O_NOFOLLOW verificando integridade contra troca concorrente. | sem equivalente | sem equivalente |
| `packages/services/src/memoryDiagnostics.ts` | Registro de contadores de diagnóstico de memória em processo fora dos canais RPC. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/accountProjectTokenClient.ts` | Adapta ProjectAccessTokenClient com timeout de 15s e classificação de erros transitórios. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/accountProviderApiClient.ts` | Cliente HTTP fino para envelopes JSON remotos aceitando código 0 ou 200. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/accountProviderApiKeyResolver.ts` | Seleciona organização pessoal padrão e troca token OAuth por chave de projeto. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/accountProviderApiTypes.ts` | Define tipos e constantes das APIs remotas de conta e chaves BigModel/Z.ai. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/accountProviderConnectionResolver.ts` | Resolve disponibilidade e estado de conexões de conta com checagem de escopo. | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/model-provider/accountProviderCredentialKey.ts` | Gera chaves físicas de armazenamento de credencial por provedor, plano e conta. | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/services/src/model-provider/accountProviderCredentialService.ts` | Deduplica buscas em voo de token de projeto e invalida troca de login. | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/model-provider/accountProviderCredentialStore.ts` | Normaliza e persiste credenciais de requisição de provedores via ICredentialService. | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/services/src/model-provider/accountProviderInvalidation.ts` | Dispara atualização de provedores de conta quando configurações de domínio ou conexão mudam. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/services/src/model-provider/accountProviderRequestAuthService.ts` | Resolve JWT ou token de projeto por requisição verificando estabilidade do escopo SHA-256. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/services/src/model-provider/accountProviderTeamPlanRequestKey.ts` | Obtém token temporário de execução para Team Plan validando consistência do OAuth. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/accountRequestAuthService.ts` | Expõe fachada IAccountRequestAuthService delegando autenticação por requisição ao resolvedor. | `packages/coding-agent/src/core/model-registry.ts` | equivalente parcial |
| `packages/services/src/model-provider/bigmodelStartPlanZcodeJwt.ts` | Carrega ZCode JWT em cache para BigModel Start Plan sem reemitir token. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/codingPlanProviderAvailability.ts` | Valida elegibilidade remota de planos Start, individual e equipe para Z.ai e BigModel. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/legacyModelProviderSerialized.ts` | Esquemas Zod, normalização de URL e migração v1 para v2 de provedores legados. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/services/src/model-provider/legacyPersonalProviderConfigImporter.ts` | Importa apenas provedores customizados e chaves API do store legado para camada pessoal. | `packages/coding-agent/src/migrations.ts` | equivalente parcial |
| `packages/services/src/model-provider/legacyTeamOrganizationResolver.ts` | Resolve organizationId único para conexões Team legadas via API getCustomerInfo. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/legacyZCodeConfigProviderReader.ts` | Lê e normaliza formatos legados de provedores em config.json sem vazar segredos. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/services/src/model-provider/offPeakModelSelectionView.ts` | Projeta provedores ocultos de horário ocioso para uma ModelSelectionView dedicada. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/providerConfigRuntime.ts` | Inicializa NodeProviderConfigRuntime com diretórios do app e importador legado pessoal. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/services/src/model-provider/providerFacadeServices.ts` | Define serviços RPC de configuração de provedores, seleção de modelos e conectividade. | `packages/coding-agent/src/core/model-registry.ts` | equivalente parcial |
| `packages/services/src/model-provider/providerProvisioning.ts` | Descritor RPC do alvo remoto para provisionamento de configuração de provedores. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/model-provider/providerProvisioningSource.ts` | Empacota configuração pessoal, preferências de conta e credenciais OAuth permitidas para sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/model-provider/providerProvisioningTarget.ts` | Aplica envelope de provisionamento no ambiente remoto com idempotência, CAS e rollback. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/model-provider/providerRuntime.ts` | Compõe runtime de configuração, registro de provedores, fonte de conta e fachadas. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/services/src/model-provider/providerSettingsConnectivity.ts` | Adapta executor de teste de conectividade de modelo para interface de configurações. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/model-provider/zaiStartPlanBilling.ts` | Consulta saldos Start Plan com deduplicação de 1s e expiração por HTTP Date. | sem equivalente | sem equivalente |
| `packages/services/src/model-provider/zcodeBuiltinRemoteConfig.ts` | Adapta ApiClient para baixar releases remotas da configuração builtin de provedores. | `packages/coding-agent/src/core/remote-catalog-provider.ts` | equivalente parcial |
| `packages/services/src/node.ts` | Montagem raiz de serviços locais e remotos do host Node e Desktop | `packages/coding-agent/src/core/agent-session-services.ts` | equivalente parcial |
| `packages/services/src/oauth/callbackAttribution.ts` | Extrai parâmetros de atribuição UTM/canal e detecta código na URL de callback OAuth | sem equivalente | sem equivalente |
| `packages/services/src/oauth/oauth.ts` | Interface RPC IOAuthService para fluxo OAuth, polling e sessão no host | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/oauthProfileSchema.ts` | Migra esquema v2 do perfil BigModel em cache sem sobrescrever identidade principal | sem equivalente | sem equivalente |
| `packages/services/src/oauth/oauthProviderLogout.ts` | Remove chave derivada de Coding Plan e revalida provedores no logout | `packages/coding-agent/src/cli/auth-logout.ts` | equivalente parcial |
| `packages/services/src/oauth/oauthService.ts` | Serviço OAuth com fila serializada, polling CLI, expiração de JWT e guarda | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/oauthUnauthorizedRequest.ts` | Classifica requisições 401/403 contra credenciais OAuth atuais e resolve revalidação | sem equivalente | sem equivalente |
| `packages/services/src/oauth/providers/bigmodelProviderAdapter.ts` | Adaptador OAuth BigModel para URL de autorização, troca de código e userinfo | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/providers/bigmodelProviderConfig.ts` | Configuração de runtime OAuth do BigModel a partir de variáveis de ambiente | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/providers/configUtils.ts` | Utilitários de leitura de env e construção de redirect URI desktop OAuth | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/providers/index.ts` | Fábrica de adaptadores OAuth registrados (BigModel, Z.ai e Z.ai CN) | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/providers/providerAdapter.ts` | Contrato OAuthProviderAdapter isolando protocolo de autorização, troca de token e perfil | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/providers/zaiProviderAdapter.ts` | Adaptador OAuth Z.ai e Z.ai CN com troca de token comercial e avatar | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/providers/zaiProviderConfig.ts` | Configuração OAuth Z.ai global e China (Z.ai CN) por variáveis de ambiente | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/oauth/repo/oauthCredentialRepo.ts` | Repositório OAuth com CAS, revision e isolamento de entradas corrompidas | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/services/src/oauth/runtimeConfig.ts` | Monta lista de configurações runtime OAuth para BigModel, Z.ai e Z.ai CN | `packages/ai/src/auth` | equivalente parcial |
| `packages/services/src/official-mcp/officialMcpCredentials.ts` | Resolve credenciais anti-corrida e deduplicação in-flight para headers de MCP oficial | `packages/coding-agent/src/core/radius-mcp.ts` | equivalente parcial |
| `packages/services/src/official-mcp/officialMcpIssuanceAudit.ts` | Cache FIFO limitado em memória para auditar primeira emissão de credencial MCP | sem equivalente | sem equivalente |
| `packages/services/src/onboarding/localUsageEvidence.ts` | Verifica evidência local de uso (índice, tabela session SQLite e legado) | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/onboarding/onboardingRecord.ts` | Interface RPC IOnboardingRecordService e tipos de registro e decisão de onboarding | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/onboarding/onboardingRecordService.ts` | Atualiza preferências, lê e limpa registros de onboarding por usuário em JSON. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/output-style/index.ts` | Reexporta interface e fábrica do serviço de estilos de saída. | `packages/coding-agent/src/extensions/output-styles/index.ts` | equivalente parcial |
| `packages/services/src/output-style/outputStyle.ts` | Define contrato RPC IOutputStyleService e descritor de canal. | `packages/coding-agent/src/extensions/output-styles/index.ts` | equivalente parcial |
| `packages/services/src/output-style/outputStyleService.ts` | Gerencia CRUD de estilos markdown em .claude/output-styles e seleção em settings.json. | `packages/coding-agent/src/extensions/output-styles/index.ts` | equivalente parcial |
| `packages/services/src/paths.ts` | Centraliza caminhos de dados, credenciais, sessões, validação Windows e cópia na migração. | `packages/coding-agent/src/utils/paths.ts` | equivalente parcial |
| `packages/services/src/plugin-sync/pluginSync.ts` | Define contrato RPC para sincronização de plugins e espelhamento de marketplaces SSH. | sem equivalente | sem equivalente |
| `packages/services/src/plugin-sync/pluginSyncArchive.ts` | Empacota e extrai arquivos tar.gz de plugins com limite de tamanho e permissões. | sem equivalente | sem equivalente |
| `packages/services/src/plugin-sync/pluginSyncPath.ts` | Normaliza caminhos relativos e valida confinamento dentro do diretório destino na sincronização. | `packages/coding-agent/src/utils/paths.ts` | equivalente parcial |
| `packages/services/src/plugin-sync/pluginSyncService.ts` | Exporta, inspeciona dependências e importa arquivos tar.gz de marketplaces locais via SSH. | sem equivalente | sem equivalente |
| `packages/services/src/plugin-ui-bridge/appToolsContract.ts` | Define contrato RPC para registro e execução de ferramentas expostas por UIs de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/contract.example.ts` | Exemplos de uso da ponte de sandbox, leitura de recursos e sampling de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/contract.ts` | Define contrato IPluginUiBridgeService para sandbox webview, ferramentas e recursos MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/index.ts` | Reexporta contratos, fábricas e utilitários da ponte de UI de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/instanceAccounts.ts` | Vincula instâncias MCP App ao hash da conta ativa e invalida na troca. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/module.ts` | Declara metadados e dependências do módulo gerenciado plugin-ui-bridge. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/pluginUiAppToolsService.ts` | Encaminha registro, reivindicação e resolução de chamadas de app tools ao agente. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/pluginUiBridgeService.ts` | Prepara sandbox HTML com CSP/metadados, valida limites de recursos e proxia chamadas MCP. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/pluginUiSamplingService.ts` | Encaminha pedidos de sampling e cancelamento de UIs de plugins ao agente. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugin-ui-bridge/samplingContract.ts` | Define contrato RPC IPluginUiSamplingService para sampling iniciado por UIs de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugins/installedPluginRoots.ts` | Lê registros de installed_plugins.json filtrando caminhos absolutos válidos de plugins. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/services/src/plugins/officialPluginCache.ts` | Varre diretórios em cache de plugins oficiais ordenando versões numericamente em ordem decrescente. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/services/src/plugins/pluginManagement.ts` | Define contrato RPC IPluginManagementService e proxy withPluginTelemetry para a interface. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugins/pluginManagementService.ts` | Encaminha mutações de plugins ao agente emitindo telemetria de ciclo de vida e descoberta. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugins/plugins.ts` | Define contrato legado IPluginsService de gerenciamento de marketplace e plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/plugins/pluginsService.ts` | Implementa stub legado que retorna visão vazia e rejeita mutações aposentadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/process/processResourceSampler.ts` | Amostra CPU% e RSS por plataforma com guarda anti-reuso e atribuição por árvore. | `packages/coding-agent/src/extensions/processos` | equivalente parcial |
| `packages/services/src/process/processTreeOwnership.ts` | Verifica posse e identidade viva de processo raiz e descendentes antes de encerrar. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/services/src/process/processTreeSnapshot.ts` | Captura snapshot síncrono da árvore de processos com startTime por plataforma e PGID. | `packages/coding-agent/src/extensions/processos` | equivalente parcial |
| `packages/services/src/process/processTreeSnapshotAsync.ts` | Captura e filtra snapshots assíncronos de árvore e janela pós-saída no Windows. | sem equivalente | sem equivalente |
| `packages/services/src/process/processTreeTerminator.ts` | Encerra árvores de processos em duas fases (graceful e force) evitando reuso de PID. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/services/src/process/processTreeTypes.ts` | Define tipos de identidade, snapshot, verificação e opções de terminação de processos. | sem equivalente | sem equivalente |
| `packages/services/src/process/processTreeWaiter.ts` | Aguarda término da árvore de processos com polling, timer de força e deadline. | `packages/coding-agent/src/utils/child-process.ts` | equivalente parcial |
| `packages/services/src/process/runtimeProcessLifecycle.ts` | Define eventos e reporters de ciclo de vida e contagem de tarefas de runtimes. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/process/windowsProcessListAsync.ts` | Consulta lista de processos Windows via PowerShell CIM compartilhada e limitada por deadline. | sem equivalente | sem equivalente |
| `packages/services/src/process/windowsTaskkillRunner.ts` | Executa taskkill /T assíncrono com suporte a modo forçado e timeout no Windows. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/services/src/project-catalog/contract.example.ts` | Exemplo mínimo de leitura do catálogo combinado de projetos locais e remotos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-catalog/contract.ts` | Define portas e snapshot do catálogo unificado de projetos locais e remotos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-catalog/index.ts` | Agrega projetos locais e de hosts remotos online preservando entradas legadas únicas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-catalog/module.ts` | Declara metadados e dependências do módulo gerenciado project-catalog. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-catalog/selection-id.ts` | Gera identificador serializado de seleção de projeto isolado por hostId e id. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/contract.example.ts` | Exemplos de uso de migração e reserva de fork no armazenamento de projetos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/contract.ts` | Define contrato ProjectStorageContract e contexto de migração SQLite do host. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/default-workspace/migration.ts` | Desvincula e exclui logicamente contêineres automáticos de workspace default migrados indevidamente. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/host-mismatch.ts` | Registra aviso diagnóstico estruturado e gera erro tipado para divergência de hostId. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/index.ts` | Orquestra migrações SQLite de projetos/tarefas e expõe repositórios por hostId. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/legacy-tasks.ts` | Reconcilia identidades legadas, herança de worktree em forks e reparo de posse remota. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/migrate-projects.ts` | Migra workspaces e perfis de conexão das configurações antigas para tabelas SQLite. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/migration-order/migration.ts` | Preserva ordem mista inicial entre projetos locais e remotos na primeira migração. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/module.ts` | Declara metadados e dependências do módulo gerenciado project-storage. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project-storage/project-repository.ts` | Trecho final do repositorio SQLite de projetos mapeando tarefas por worktree. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/purge/contract.ts` | Contrato de exclusao e marcacao de linhas SQLite ao purgar dados de projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/remote-policy.ts` | Valida restricao de root unico e imutavel para projetos e tarefas remotas. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/repository-contract.ts` | Define tipos e interface do repositorio SQLite de projetos e diretorios. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/schema.baseline.sql` | DDL baseline SQLite para projetos, tarefas, automacoes, off-peak e triggers de purga. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/schema.ts` | Helpers de migracao programatica de colunas e indices SQLite de projetos. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/startup-entry.ts` | Barrel de entrada para inicializacao de storage, paths, spawn e settings. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-storage/startup.ts` | Inicializacao assincrona do SQLite de tarefas com espera por lock e migracoes. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-workspace-navigation/contract.example.ts` | Exemplo minimo de preparo de navegacao para projeto remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-workspace-navigation/contract.ts` | Contrato de navegacao de workspace por janela entre renderer e Host remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-workspace-navigation/index.ts` | Prepara diretorios de sessao e valida vigencia da conexao em navegacao remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project-workspace-navigation/module.ts` | Manifesto de governanca arquitetural do modulo project-workspace-navigation. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/autoArchiveScheduler.ts` | Agendador Host que arquiva tarefas inativas em segundo plano sem mutar leituras. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/contract.example.ts` | Exemplos de salvamento, listagem e abertura de pasta no servico de projetos. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/contract.ts` | Contrato RPC do servico de projetos, diretorios, sessoes e purga de dados. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project/data/contract.ts` | Contratos de medicao e exclusao definitiva de sessoes, memoria e checkpoints. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/data/project-data-port.ts` | Implementa porta de purga delegando sessoes ao CLI e removendo checkpoints git. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/data/project-data.ts` | Calcula bytes e remove dados de projeto preservando diretorios compartilhados ou ativos. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/index.ts` | Servico de projetos com dedup de stat em 30s e vinculo de identidade remota. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/project/legacy-single-root.ts` | Adaptador somente leitura de projetos root unico para servidores remotos legados. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/project/module.ts` | Manifesto de governanca arquitetural do modulo project. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/prompt-attachment-transfer/promptAttachmentTransfer.ts` | Contrato RPC para stage, adocao e limpeza de anexos de prompt. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/prompt-attachment-transfer/promptAttachmentTransferService.ts` | Implementacao local zero-copy de transferencia de anexos retornando localPath. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/provider-provisioning-status/contract.example.ts` | Exemplo de leitura e retentativa de lane de provisionamento de provedores. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/provider-provisioning-status/contract.ts` | Contrato RPC para consultar e retentar status da lane de provisionamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/provider-provisioning-status/hostProviderProvisioningStatus.ts` | Ponte de mensagens Host-Main para consultar e retentar lane de provisionamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/provider-provisioning-status/index.ts` | Entrada publica browser-safe reexportando o contrato de provider-provisioning-status. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/provider-provisioning-status/module.ts` | Manifesto de governanca arquitetural do modulo provider-provisioning-status. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/provider-provisioning-status/node.ts` | Entrada Node reexportando createHostProviderProvisioningStatus. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/providers/api/apiEndpoints.ts` | Constantes de URLs dos endpoints de cenas ZCode e host Z.ai. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/providers/api/apiJson.ts` | Leitor JSON que encapsula erros HTTP e headers diagnosticos em ApiError. | `packages/ai/src/utils` | equivalente parcial |
| `packages/services/src/providers/api/apiKeyHeaders.ts` | Normaliza API key removendo Bearer duplicado e sufixos nao-ASCII para ByteString. | sem equivalente | sem equivalente |
| `packages/services/src/providers/api/index.ts` | Barrel reexportando cliente API Node, transporte de rede, endpoints e helpers. | sem equivalente | sem equivalente |
| `packages/services/src/providers/api/networkErrorClassifier.ts` | Percorre cadeias cause/AggregateError e distingue erros seguros de estabelecer conexao. | `packages/ai/src/utils` | equivalente parcial |
| `packages/services/src/providers/api/nodeApiClient.ts` | Cliente HTTP Node injetando headers ZCode e observando expiracao JWT em 200/401/403. | `packages/coding-agent/src/core/http-dispatcher.ts` | equivalente parcial |
| `packages/services/src/providers/api/nodeApiNetwork.ts` | Transporte Undici HTTP/WebSocket com ProxyAgent, NO_PROXY, merge de CA e dispose. | `packages/coding-agent/src/core/http-dispatcher.ts` | equivalente parcial |
| `packages/services/src/providers/api/requestIdHeaders.ts` | Helpers que adicionam header x-request-id com UUID quando ausente. | sem equivalente | sem equivalente |
| `packages/services/src/providers/codexConfigToml.ts` | Serializa config.toml do Codex limpando query_params.http_headers e usando tabela inline. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/providers/sourceHeaders.ts` | Monta headers de origem e telemetria do cliente desktop ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/providers/zaiBusinessTokenResolver.ts` | Troca e faz cache de token OAuth por token de negocio Z.ai. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/connection-membership.ts` | Gerencia identidade de host remoto, credenciais e ciclo de vinculo/liberacao. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/contract.example.ts` | Exemplo de atualizacao otimista CAS de entrada de projeto remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/contract.ts` | Contrato RPC para catalogo de hosts remotos e cache de entradas. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/index.ts` | Servico SQLite de hosts remotos com bindHost e refreshEntry via CAS. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/module.ts` | Manifesto de governanca arquitetural do modulo remote-projects. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/validation.ts` | Schemas Zod para alvos remotos SSH/WSL/Docker/Server e roots de projeto. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-projects/workspace-settings.ts` | Projecao unidirecional de projetos SQLite e entradas remotas para AppSettings legado. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/remote-sync/remoteSyncWriteAccess.ts` | Testa permissao de escrita em diretorio criando e removendo marcador exclusivo. | sem equivalente | sem equivalente |
| `packages/services/src/runtime-tools/agentProxyEnv.ts` | Gera patches de env de proxy, NO_PROXY, CA, endpoint e workspace. | `packages/coding-agent/src/core/http-dispatcher.ts` | equivalente parcial |
| `packages/services/src/runtime-tools/appCaCert.ts` | Gera e persiste CA raiz RSA 2048 autoassinado com node-forge para proxy. | sem equivalente | sem equivalente |
| `packages/services/src/runtime-tools/clientPlatform.ts` | Mapeia plataforma e arquitetura do Node para identificadores de release. | sem equivalente | sem equivalente |
| `packages/services/src/runtime-tools/nodeEnv.ts` | Deriva ambiente development/production de ZCODE_RUNTIME_ENV ignorando NODE_ENV do shell. | sem equivalente | sem equivalente |
| `packages/services/src/runtime-tools/providerRuntimeResolver.ts` | Monta ambiente limpo de subprocesso e localiza binarios/bundles do agente ZCode. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/services/src/runtime-tools/runtimeCommandEnv.ts` | Normaliza PATH no Windows, define PYTHONUTF8 e aplica variaveis de login shell. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/services/src/runtime-tools/runtimeLoginShellEnvCapture.ts` | Captura variaveis do login shell POSIX via env -0 com timeout isolado. | sem equivalente | sem equivalente |
| `packages/services/src/runtime-tools/runtimeToolResolver.ts` | Resolve binários de runtime empacotados ou no PATH e monta patches de ambiente. | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `packages/services/src/session/automationCron.ts` | Calcula próximo disparo para cron, atraso relativo único e regras scheduleRule. | sem equivalente | sem equivalente |
| `packages/services/src/session/automationCronValidation.ts` | Valida expressões cron de 5 campos e limites de ZCodeAutomationScheduleRule. | sem equivalente | sem equivalente |
| `packages/services/src/session/automationIntervalCarrier.ts` | Valida pares intervalUnit/interval e exclusão mútua com outros campos de agendamento. | sem equivalente | sem equivalente |
| `packages/services/src/session/automationRepo.ts` | Repositório SQLite para automations e automation_runs com claims atômicos e retries. | sem equivalente | sem equivalente |
| `packages/services/src/session/automationService.ts` | Serviço de domínio que normaliza agendamentos, recalcula nextRunAt e ciclo de automations. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/buildImportedClaudeTaskFile.ts` | Constrói snapshot legado de tarefa importada do Claude removendo campos de runtime. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/claudeNativeImportedSessionTypes.ts` | Define tipos de origem para sessões importadas do Claude Code. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/claudeNativeSessionHeadParser.ts` | Lê cabeçalho de JSONL nativo do Claude para extrair cwd, título e sidechain. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/claudeNativeSessionImportParser.ts` | Converte logs JSONL do Claude em turnos limpos e extrai avisos de comando. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/claudeNativeSessionImportRepo.ts` | Escaneia ~/.claude/projects, filtra worktrees/subagentes e copia transcrições atomicamente. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/claudeNativeSessionImportService.ts` | Orquestra importação de sessões do Claude para tarefas com rollback de artefatos. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/importedClaudeHistoryRepair.ts` | Repara snapshots importados corrompidos ou com colisão msg_import_* a partir de JSONL. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/importedClaudeTaskFileFilter.ts` | Clona arquivo de tarefa e remove mode, model e provider de origem. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/jsonLineRecord.ts` | Helpers básicos de guarda de objeto e leitura de string para JSONL. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/persistImportedClaudeTask.ts` | Gera texto pesquisável limitado e grava snapshot legado importado atomicamente. | sem equivalente | sem equivalente |
| `packages/services/src/session/claude-native/sessionHistoryJsonl.ts` | Lê arquivos JSONL completos ou primeiras N linhas para importação de histórico. | `packages/coding-agent/src/core/session-manager.ts` | equivalente parcial |
| `packages/services/src/session/continuousStreamCoalescer.ts` | Agrupa chunks contínuos e estados recentes por frame preservando ordem antes de eventos. | `packages/tui/src` | equivalente parcial |
| `packages/services/src/session/controllerRemoteIdentityMigration.ts` | Migra workspaceKey remoto nas tabelas SQLite de tarefas com registro em ledger. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/fileChangeTracker.ts` | Rastreia snapshots before/after em memória por turno para rewind de arquivos. | `packages/coding-agent/src/extensions/git-checkpoint` | equivalente parcial |
| `packages/services/src/session/legacyTaskSessionFile.ts` | Schema Zod que torna meta.mode opcional em snapshots legados importados do Claude. | sem equivalente | sem equivalente |
| `packages/services/src/session/mcpWorkspaceScope.ts` | Adiciona workspacePath local aos argumentos do servidor MCP filesystem em memória. | `packages/coding-agent/src/extensions/mcp` | equivalente parcial |
| `packages/services/src/session/offPeakMockGateway.ts` | Gateway HTTP local mock simulando fila, tickets, liquidação e proxy off-peak. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakResidentExecutions.ts` | Coordena execuções residentes off-peak, troca de ticket e tomada pelo usuário. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakRuntimeModel.ts` | Resolve credenciais duplas, headers Team e origem de gateway para modo off-peak. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakServerClient.ts` | Cliente HTTP dos endpoints off-peak com tratamento tipado de códigos de erro. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakTask.ts` | Define descritor RPC e interface do serviço de tarefas em horário ocioso. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakTaskRepo.ts` | Repositório SQLite off-peak com claim single-flight, recuperação de queda e outbox | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakTaskService.ts` | Serviço de orquestração off-peak com tickets de servidor, sync e pausa | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/offPeakWorkspaceIdentityMigration.ts` | Cancela vínculos off-peak conflitantes antes de migrar workspace_key no SQLite | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/sessionMailbox.ts` | Interfaces de solicitação e resultado de entrega de mensagens entre sessões | sem equivalente | sem equivalente |
| `packages/services/src/session/sessionModeOptions.ts` | Normaliza modos persistidos e resolve modeId nas configOptions do provedor | `packages/coding-agent/src/core/permissions` | equivalente parcial |
| `packages/services/src/session/sessionRealtimePort.ts` | Porta de eventos em tempo real, lease de execução e comandos owner | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/sessionTitle.ts` | Deriva título de sessão truncando prompt ou usando nome do primeiro anexo | `packages/coding-agent/src/extensions/session-title/index.ts` | equivalente parcial |
| `packages/services/src/session/sourceServerWorkspaceAliasRepo.ts` | Migração multifásica com ledger e backup de chaves de workspace em SQLite | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/taskChangeSummary.ts` | Agrega snapshots de arquivos por turno e tarefa calculando estatísticas de linhas | sem equivalente | sem equivalente |
| `packages/services/src/session/taskIndexRepo.ts` | Repositório SQLite do índice de tarefas, busca, fatos CLI e purga permanente | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/controller-remote-schema-v4.ts` | Schema SQL congelado de auditoria de migrações remotas do controller | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/migrations.ts` | Executor versionado de migrações SQLite com checksum congelado para tarefas | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/official-glm-selection-v3.ts` | Migração SQL para normalizar capitalização de modelId GLM oficial em automações | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/prepared.ts` | Cache em memória de caminhos de banco de tarefas já migrados no processo | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/provider-selection-v2.ts` | Migração congelada que converte seleções legadas em JSON de model_selection | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/schema-v1.ts` | Schemas SQL v1 congelados de tasks, automations e off_peak_tasks | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/tasksDatabase/source-server-schema-v5.ts` | Migração e adoção de schema SQLite para alias e ledger do source server | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/toolPlanAdapter.ts` | Reexporta adaptadores de planos e etapas todo do pacote compartilhado | `packages/coding-agent/src/extensions/plan-mode` | equivalente parcial |
| `packages/services/src/session/zcodeTaskListTypes.ts` | Tipos de consulta, ordenação, escopo e resultado da lista de tarefas | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/session/zcodeTaskService.ts` | Interface RPC de tarefas com desarquivamento, ramificação e eventos dinâmicos de streaming e prontidão. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/setting/legacyAccountConnectionSettings.ts` | Migra seleções legadas de conexão de conta zai e bigmodel no setting.json. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/setting/normalizeSettingsPatch.ts` | Normaliza patches de configurações convertendo sentinelas de string vazia vindas de RPC em undefined. | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/services/src/setting/observableSettingService.ts` | Decora ISettingService emitindo eventos onDidUpdate pós-commit com as chaves atualizadas. | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/services/src/setting/setting.ts` | Define contrato RPC ISettingService com CAS de conta e leitura/escrita de AGENTS.md. | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/services/src/setting/settingService.ts` | Implementa leitura/escrita transacional de setting.json e AGENTS.md com fila, lock, quarentena e CAS. | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/services/src/setting/settingsWriteQueue.ts` | Controla timeout pré-commit na fila de gravação descartando escritas vencidas antes do rename. | `packages/coding-agent/src/core/settings-manager.ts` | equivalente parcial |
| `packages/services/src/settings-sync/settingsSync.ts` | Contrato RPC ISettingsSyncService para detectar e importar configurações de agentes externos. | `packages/coding-agent/src/extensions/skills-compat` | equivalente parcial |
| `packages/services/src/settings-sync/settingsSyncService.ts` | Descobre e importa skills, comandos, plugins, MCPs e CLAUDE.md de 16 agentes externos. | `packages/coding-agent/src/extensions/skills-compat` | equivalente parcial |
| `packages/services/src/settings-sync/types.ts` | Define interfaces auxiliares de descoberta e resultado de tarefas do settings-sync. | sem equivalente | sem equivalente |
| `packages/services/src/skill-sync/skillSync.ts` | Define descritor RPC ISkillSyncService sobre IDataSyncCategoryService para sincronização de skills. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/skill-sync/skillSyncArchive.ts` | Cria e extrai arquivos tar.gz ustar de skills com validação de caminho e limite de bytes. | `packages/coding-agent/src/utils/zip.ts` | equivalente parcial |
| `packages/services/src/skill-sync/skillSyncErrors.ts` | Define erro tipado SkillSyncSizeLimitError para excedentes de tamanho na sincronização. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/skill-sync/skillSyncPath.ts` | Normaliza e valida caminhos relativos de archive de skill impedindo path traversal. | `packages/coding-agent/src/utils/paths.ts` | equivalente parcial |
| `packages/services/src/skill-sync/skillSyncService.ts` | Coleta e deduplica skills locais de usuário para o serviço de sincronização remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/skills/skillDiscoveryWalk.ts` | Caminhador DFS assíncrono limitado em profundidade para localizar SKILL.md deduplicando symlinks. | `packages/coding-agent/src/core/skills.ts` | equivalente parcial |
| `packages/services/src/skills/skills.ts` | Define contrato RPC ISkillsService para listar, alternar, copiar, excluir e ativar skills. | `packages/coding-agent/src/core/skills.ts` | equivalente parcial |
| `packages/services/src/skills/skillsService.ts` | Descobre skills de workspace, usuário e plugins, gerencia estado, exclusão e contexto $skill. | `packages/coding-agent/src/core/skills.ts` | equivalente parcial |
| `packages/services/src/source-server-management/sourceServerManagement.ts` | Contrato RPC para gerenciar conexões SSH, atualização, ciclo de vida e migração de source servers. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/source-server-workspace/sourceServerWorkspace.ts` | Contrato RPC para resolver chave canônica de workspace remoto e relatórios de migração. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/source-server-workspace/sourceServerWorkspaceIdentityChannelServer.ts` | Traduz identidades estáveis/canônicas em RPC e frames fragmentados do protocolo V4. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/source-server-workspace/sourceServerWorkspaceService.ts` | Implementa resolução de workspace canônico e retentativa/abandono de migrações via alias repo. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/startup-storage/contract.example.ts` | Exemplo mínimo de chamada ao contrato StartupStorageContract. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/startup-storage/contract.ts` | Contrato para executar migração de armazenamento SQLite do agente na inicialização. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/startup-storage/index.ts` | Executa subcomando de migração SQLite no binário do agente e valida relatório JSON. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/startup-storage/module.ts` | Manifesto de governança arquitetural do módulo startup-storage. | sem equivalente | sem equivalente |
| `packages/services/src/storage/adapters/fsCleaner.ts` | Lista alvos e remove arquivos em paralelo podando diretórios vazios com proteção de raiz. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/adapters/fsWalker.ts` | Percorre diretórios assincronamente sem symlinks com concorrência limitada e yield periódico. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/adapters/inProcessScanRunner.ts` | Executa varredura em processo combinando walker, acumulador e VolumeProbePort com throttle. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/adapters/rootsResolver.ts` | Resolve diretórios raiz de dados (.zcode na home e dataBaseDir customizado). | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/adapters/volumeProbe.ts` | Localiza ponto de montagem por stat().dev e lê capacidade livre/total via statfs. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/app/ports.ts` | Define interfaces de portas (roots, runner, volumeProbe, cleaner) do módulo storage. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/app/scanJob.ts` | Gerencia job cancelável de varredura de disco com emissão de progresso throttled. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/app/storageService.ts` | Implementa IStorageService coordenando varredura única ativa, último snapshot e limpeza. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/contract.example.ts` | Exemplo de hook UI consumindo IStorageService para iniciar, cancelar e limpar categorias. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/contract.ts` | Define IStorageService e reexporta tipos compartilhados para a aba de armazenamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/domain/cleanPlan.ts` | Planeja arquivos removíveis protegendo logs de hoje e subagentes ativos nas últimas 24h. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/domain/storageCatalog.ts` | Classifica caminhos relativos sob .zcode em categorias, chaves e limpabilidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/domain/usageAggregate.ts` | Agrega bytes por categoria limitando entradas ao top N com dobramento de excedentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/storage/module.ts` | Manifesto de governança arquitetural do módulo storage. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/subagents/subagentConfigScope.ts` | Observador chokidar e ciclo de recarga para diretório ou arquivo de subagente | sem equivalente | sem equivalente |
| `packages/services/src/subagents/subagentMarkdown.ts` | Parser tolerante e serializador YAML/Markdown para definições de subagentes | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/subagents/subagentModelSelection.ts` | Normaliza seleção de modelo e reasoningLevel de subagente via schema Zod | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/subagents/subagentRuntimeConfig.ts` | Cache em memória de perfis de subagentes no host com fallback embutido | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/subagents/subagentStorage.ts` | Resolve diretórios de subagentes e arquivo de estado a partir da config CLI | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/subagents/subagents.ts` | Contrato RPC ISubagentsService para listagem, toggles, overrides e CRUD de subagentes | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/subagents/subagentsService.ts` | Serviço de descoberta, precedência, plugins, estado e CRUD em disco de subagentes | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/services/src/symlinkPointsToTarget.ts` | Verifica se symlink ou junction no Windows aponta ao mesmo realpath alvo | sem equivalente | sem equivalente |
| `packages/services/src/system/integratedTerminalShells.ts` | Lista shells de terminal integrado no Windows (CMD e Git Bash) | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/services/src/system/sshConfigAlias.ts` | Parser de ~/.ssh/config com Include/glob e consultas ssh -G em lote | `packages/env/src` | equivalente parcial |
| `packages/services/src/system/system.ts` | Contrato RPC ISystemService para info do sistema, shells e sonda intranet | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/system/systemService.ts` | Implementa ISystemService com info, listagem de shells e sondas TCP/HTTP intranet | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-facts/contract.example.ts` | Exemplo mínimo de uso de TaskFactsContract para renomear tarefa | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-facts/contract.ts` | Interfaces de contrato para espelhar e reconciliar fatos de sessão do CLI | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-facts/index.ts` | Sincroniza índice de tarefas do host com fatos autoritativos do CLI | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-facts/module.ts` | Manifesto de governança arquitetural do módulo task-facts | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-facts/repairSubagentTaskIndex.ts` | Remove linhas de sessões auxiliares gravadas por legado no índice principal | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-groups/contract.example.ts` | Exemplo mínimo de criação de grupo via ITaskGroupService | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-groups/contract.ts` | Contrato RPC ITaskGroupService e tipos de grupos, membros e movimentação | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-groups/index.ts` | Serviço ITaskGroupService com validação Zod para grupos, ordenação e admissão | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-groups/migration-v6.ts` | DDL SQL congelado da tabela task_group_admissions na migração v6 | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-groups/module.ts` | Manifesto de governança arquitetural do módulo task-groups | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/task-groups/repository.ts` | Repositório SQLite síncrono para grupos de tarefas, ordem e tombstones | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/telemetry/telemetryCore.ts` | Núcleo de telemetria HTTP com deviceMid em arquivo travado por PID | `packages/telemetry/src` | equivalente parcial |
| `packages/services/src/terminal/terminal.ts` | Contrato RPC ITerminalService para criação, E/S, resize e eventos de PTY | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/terminal/terminalProfile.ts` | Detecta fonte de terminal do sistema (Windows Terminal, VS Code, Kitty, Alacritty) | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/terminal/terminalProfileMacOs.ts` | Detecta fonte, tamanho e paleta ANSI de plists iTerm2 e macOS Terminal | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/terminal/terminalProfileTypes.ts` | Tipos de perfil detectado, origem da fonte e paleta de tema terminal | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/terminal/terminalService.ts` | Gerencia PTYs node-pty via RPC com buffer de saída e fallbacks macOS/Windows | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/usage-stats/providers/bigmodelSubscriptionProvider.ts` | Busca resumo de assinatura Coding Plan pessoal ou de equipe na BigModel | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/usage-stats/providers/bigmodelUsageMonitorMapper.ts` | Mapeia respostas de uso, créditos, heatmap e saúde BigModel para UI | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/usage-stats/providers/bigmodelUsageMonitorRange.ts` | Calcula janelas temporais e eixos horários/diários para consultas BigModel monitor | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/usage-stats/providers/bigmodelUsageQuotaMapper.ts` | Normaliza limites de cota, renovação e expiração de assinaturas BigModel | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/usage-stats/providers/bigmodelUsageQuotaProvider.ts` | Provedor de cotas, assinatura Start Plan, TPS e reset para BigModel/Z.ai. | sem equivalente | sem equivalente |
| `packages/services/src/usage-stats/providers/zcodeMcpQuotaProvider.ts` | Leitor opcional de cota do servidor MCP oficial ZCode via HTTP. | sem equivalente | sem equivalente |
| `packages/services/src/usage-stats/usageStats.ts` | Contrato RPC de estatísticas de uso, cotas, TPS e reset. | sem equivalente | sem equivalente |
| `packages/services/src/usage-stats/usageStatsConfig.ts` | Constantes de janela temporal e chave desconhecida para estatísticas de uso. | sem equivalente | sem equivalente |
| `packages/services/src/usage-stats/usageStatsService.ts` | Serviço que combina uso local do banco do agente com cotas remotas. | `packages/coding-agent/src/core/usage-totals.ts` | equivalente parcial |
| `packages/services/src/voice-input/contract.example.ts` | Exemplo de chamada em streaming ao serviço de entrada de voz. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/voice-input/contract.ts` | Contrato RPC de entrada de voz e códigos de falha ASR. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/voice-input/index.ts` | Ponto de entrada browser-safe reexportando contrato e tipos de voz. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/voice-input/module.ts` | Manifesto de módulo de governança para voice-input-service. | sem equivalente | sem equivalente |
| `packages/services/src/voice-input/node.ts` | Entrada Node que reexporta o serviço de voz para o host. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/voice-input/voiceInputService.ts` | Cliente WebSocket ASR com ticket HTTP e detecção de queda por proxy. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/window-controller/windowController.ts` | Contrato do controlador de janela para lista de tarefas e exclusão. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/window-project-directory/contract.example.ts` | Exemplo de consulta à árvore de projetos por janela. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/window-project-directory/contract.ts` | Contratos de diretório de projetos e eventos de alteração da janela. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/window-project-directory/index.ts` | Serviço que filtra eventos de broadcast de alteração de projetos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/window-project-directory/module.ts` | Manifesto de módulo de governança para window-project-directory. | sem equivalente | sem equivalente |
| `packages/services/src/window-project-directory/webRemoteProjectTreeActivity.ts` | Sobrepõe interações pendentes e ordem de projetos para árvore remota móvel. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/windows-runtime-host/contract.example.ts` | Exemplo de início e encerramento do runtime host no Windows. | sem equivalente | sem equivalente |
| `packages/services/src/windows-runtime-host/contract.ts` | Contrato de hospedeiro Windows baseado em Job Object e pipe de controle. | sem equivalente | sem equivalente |
| `packages/services/src/windows-runtime-host/index.ts` | Gerencia helper nativo Windows via named pipe para limpar Job Objects. | `packages/coding-agent/src/utils/child-process.ts` | equivalente parcial |
| `packages/services/src/windows-runtime-host/module.ts` | Manifesto de módulo de governança para windows-runtime-host. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/agentStderrCollector.ts` | Drena stderr com redação de segredos e preservação de cabeçalho FATAL ERROR. | `packages/coding-agent/src/utils/child-process.ts` | equivalente parcial |
| `packages/services/src/zcode-agent/agentTelemetryEnv.ts` | Monta env OTEL para subprocesso com hash SHA-256 do ID de usuário. | `packages/telemetry/src/index.ts` | equivalente parcial |
| `packages/services/src/zcode-agent/automationToolPolicy.ts` | Listas de bloqueio de ferramentas de mutação para turnos cron e off-peak. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/botTopicAdmission.ts` | Barreira sequencial por tópico com invalidação por versão para bots. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/contextCompositionClient.ts` | Cliente de composição de contexto e métricas de requisição via protocolo v4. | `packages/coding-agent/src/extensions/context-usage/index.ts` | equivalente parcial |
| `packages/services/src/zcode-agent/cuaOperationTurnTracker.ts` | Rastreia turnos e chamadas Computer Use para indicadores visuais desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/groupAttachmentUpload.ts` | Faz upload em chunks base64 com SHA-256 para anexos de grupos. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/groupRuntimeSnapshot.ts` | Observa snapshot e término de execução via assinatura temporária v4. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/independentPlanSupport.ts` | Sonda e cacheia capacidades do runtime CLI para compatibilidade retroativa. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/inputPredictionSwitch.ts` | Chave de habilitação da previsão de entrada remota via variável de ambiente. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/localRuntimeNetworkCapture.ts` | Captura tráfego de rede de CLIs locais carimbando PID confiável. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/modelTrajectory.ts` | Lê e expande deltas de logs JSONL model-io por tarefa. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/modelTrajectoryFileTail.ts` | Lê cauda assíncrona de até 32 MiB de arquivos model-io JSONL. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/pluginHostQueriesClient.ts` | Cliente host para opções de usuário de plugin e itens de menção. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/pluginReferenceCatalogRequest.ts` | Consulta catálogo de referências de plugins com fallback para método antigo. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/resident-rows-range/contract.example.ts` | Exemplo de verificação antes de encaminhar leitura de linhas residente. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/resident-rows-range/contract.test.ts` | Testa consulta unica e fallback sem cache de residentRowsRange no CLI | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/resident-rows-range/contract.ts` | Sonda suporte do CLI para paginação somente em sessões em memória. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/resident-rows-range/module.ts` | Manifesto de módulo de governança para remote-resident-rows-range. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/topicResourceBridge.ts` | Ponte com timeout e cancelamento para ler e enviar recursos por conexão. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/topicResourcePeers.ts` | Roteia leitura de recursos para o canal autenticado dono da sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/topicResourceRelay.ts` | Gerencia transferência em memória com chunks e limite de concorrência. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/topicResourceRelayChannel.ts` | Canal RPC reverso para validar, ler em chunks e responder recursos. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/topicResourceRelayClient.ts` | Cliente que valida e remonta chunks base64 verificando SHA-256. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/topicResourceUpload.ts` | Envia anexo do relay para o cliente CLI v4 via upload em chunks. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeAgent.ts` | Interface principal de serviços do agente cobrindo sessões, v4, plugins e workflows. | `packages/coding-agent/src/modes/rpc/rpc-types.ts` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeAgentBrowserAmbientContext.ts` | Coleta estado somente leitura das abas do navegador integrado com sanitização. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeAgentConnectionScope.ts` | Facade Proxy por conexão V4 que isola assinaturas, staging e eventos por papel. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeAgentErrors.ts` | Define códigos e classes de erro de compatibilidade entre Host e CLI. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/zcodeAgentPluginParams.ts` | Interfaces TypeScript de parâmetros RPC para plugins, MCP Apps UI, confiança e automações. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeAgentPresentationSurface.ts` | Resolve superfície de apresentação desktop a partir de fatos confiáveis do Host. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeAgentProcessManager.ts` | Gerencia spawn, reuso, ociosidade, reciclagem e identidade de subprocessos do agente CLI. | `packages/coding-agent/src/modes/rpc`, `packages/coding-agent/src/utils/child-process.ts` (worker pool em `apps/p2`) | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeAgentService.ts` | Implementa serviço host RPC/v4 do agente ZCode para sessões, plugins, MCP e workflows. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeAgentSpawnCwd.ts` | Resolve diretório de spawn do agente, usando fallback quando o workspace não existe. | `packages/coding-agent/src/core/session-cwd.ts` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeAgentWorkflowParams.ts` | Define tipos de parâmetros RPC para gerenciamento e execução de workflows salvos. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/zcodeConfigOptions.ts` | Converte configurações de sessão em opções de seletor e resolve modelo do histórico. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeProtocolClient.ts` | Cliente JSON-RPC bidirecional com timeout, cancelamento via AbortSignal, gate de storage e draining. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeProtocolTransport.ts` | Define interface de transporte de mensagens para protocolo ZCode (stdio, websocket, memory). | `packages/chord/src/link` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeSessionEventCoalescer.ts` | Agrupa deltas de streaming e progresso em segundo plano com flush ao encerrar. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/zcodeStdioTapDevConfig.ts` | Gerencia arquivo de configuração dev para habilitar captura de tráfego stdio do agente. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/zcodeStdioTransport.ts` | Transporte NDJSON via stdio com framing linear LF, drenagem de stderr e encerramento seguro. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/services/src/zcode-agent/zcodeStorageStartupGate.ts` | Gate de inicialização do SQLite de sessão que retém requisições até fase ready/failed. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-agent/zcodeTaskIndexSyncer.ts` | Sincroniza índice SQLite de tarefas e eventos de workspace via assinaturas v4. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeTaskServiceAdapter.ts` | Adaptador de tarefas ZCode com fila host, bots, ETag e projeção v4. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-agent/zcodeV4HostCommand.ts` | Fábrica de envelopes v4 com UUIDv7, validação de ACK e retentativa CAS. | `packages/durable/src/harness` | equivalente parcial |
| `packages/services/src/zcode-session/importedClaudeSessionRepair.ts` | Repara snapshots vazios de sessões importadas do Claude Code na retomada. | sem equivalente | sem equivalente |
| `packages/services/src/zcode-session/zcodeSession.ts` | Contrato IPC e tipos do serviço de sessão ZCode para desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/services/src/zcode-session/zcodeSessionApiRetry.ts` | Rastreador em memória do estado de retentativa de API para snapshots. | `packages/coding-agent/src/core/agent-session.ts` | equivalente parcial |
| `packages/services/src/zcode-session/zcodeSessionDraftRegistry.ts` | Registro em memória de sessões rascunho diferidas antes da promoção. | `packages/coding-agent/src/core/session-manager.ts` | equivalente parcial |
| `packages/services/src/zcode-session/zcodeSessionService.ts` | Serviço desktop de ciclo de vida de sessões, rascunhos, MCP e retry. | `packages/coding-agent/src/core/agent-session-runtime.ts` | equivalente parcial |
| `packages/services/test/helpers/conversationShareMockApiClient.ts` | Mock HTTP stateful da API de compartilhamento de conversa para testes | fora do escopo de harness | fora do escopo de harness |
| `packages/services/test/inputPredictionSwitch.test.ts` | Testa flag de ambiente para predicao de entrada no controle remoto | fora do escopo de harness | fora do escopo de harness |
| `packages/services/test/webRemoteProjectTreeActivity.test.ts` | Testa overlay de interacoes pendentes e ponte reativa na arvore web | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/session-control/src/application/app/index.ts` | Casos de uso App de controle de sessões com autorização e revalidação de saída. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/session-control/src/application/cli/index.ts` | Casos de uso CLI de controle de sessões ligando workspace, acesso e execução. | `packages/coding-agent/src/modes/rpc`, `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/session-control/src/application/common/boundary.ts` | Validação Zod de entrada/saída, resolução de alvo, dica `WeakSet` e autorização. | sem equivalente | sem equivalente |
| `packages/session-control/src/application/common/wait.ts` | Fan-in `waitForOperations` com autorização prévia, ordem monotônica e limpeza de feeds. | sem equivalente | sem equivalente |
| `packages/session-control/src/contract.example.ts` | Exemplo mínimo de envio e espera sobre o contrato `CliSessionControl`. | sem equivalente | sem equivalente |
| `packages/session-control/src/contract.test.ts` | Testes de schemas Zod estritos, escopos de busca e recibos de session-control | sem equivalente | sem equivalente |
| `packages/session-control/src/contract.ts` | Barrel exportando contratos comuns, observação, resultados, CLI e App. | sem equivalente | sem equivalente |
| `packages/session-control/src/contract/app.ts` | Schemas Zod e portas de projeto, sessão, organização e UI na superfície App. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/session-control/src/contract/cli.ts` | Schemas Zod e interfaces de porta e fachada para sessões CLI. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/session-control/src/contract/common.ts` | Escopos, referências, projeção `port`/`.tool`, `TrustedContext`, `AccessPort` e erros. | sem equivalente | sem equivalente |
| `packages/session-control/src/contract/observation.ts` | Contratos de `OperationRef`, snapshots `(epoch, revision)`, `OperationFeed` e `waitSessions`. | sem equivalente | sem equivalente |
| `packages/session-control/src/contract/results.ts` | Schemas de resumo, listagem, leitura e recibos com invariantes `admission`/`delivery`. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/session-control/src/domain/operation-outcome.ts` | Predicados de estado terminal de operação e satisfação `any`/`all` de espera. | sem equivalente | sem equivalente |
| `packages/session-control/src/domain/reference-scope.ts` | Regras de hierarquia de escopo, equivalência de workspace e asserções de saída. | sem equivalente | sem equivalente |
| `packages/session-control/src/module.ts` | Manifesto de camadas e entrypoints públicos do pacote `session-control`. | sem equivalente | sem equivalente |
| `packages/session-control/src/testing/index.ts` | Dublês determinísticos (`createManualDeadlines`, `createOperationFeed`, `createTestPorts`) para testes. | sem equivalente | sem equivalente |
| `packages/session-control/test/client-caller.test.ts` | Testes de contexto caller client versus session e isenção de self_wait | sem equivalente | sem equivalente |
| `packages/session-control/test/control.test.ts` | Testes das fachadas CLI e App, isolamento de escopo e validação de saída | sem equivalente | sem equivalente |
| `packages/session-control/test/isolation.test.ts` | Teste de isolamento do projeto Vitest Node sem mocks de homedir ou document | sem equivalente | sem equivalente |
| `packages/session-control/test/review-regressions.test.ts` | Testes de regressão de autorização de saída, convergência de wait e tipos | sem equivalente | sem equivalente |
| `packages/session-control/test/session-id.test.ts` | Testes de resolução de sessionId, schemas de ferramenta e escopo readAnyLocalSession | sem equivalente | sem equivalente |
| `packages/session-control/test/wait.test.ts` | Testes de waitSessions limitado, monotonicidade de revisão, prazos, aborto e limpeza | sem equivalente | sem equivalente |
| `packages/session-control/vitest.config.ts` | Configuração Vitest do pacote `session-control`. | sem equivalente | sem equivalente |
| `packages/share-ui/src/index.ts` | Reexporta componente de linha do tempo somente leitura e tema para compartilhamento web | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/account-provider-state.ts` | Schema Zod de motivos de indisponibilidade da conta de provedor. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/agent-crash-diagnostic/agentCrashDiagnostic.ts` | Diagnóstico puro de saída e crash de agente com redação, classificação e fingerprint. | `packages/coding-agent/src/core/crash-log.ts` | equivalente parcial |
| `packages/shared/src/agent-crash-diagnostic/contract.example.ts` | Exemplo de contrato para diagnóstico de OOM nativo no Windows. | sem equivalente | sem equivalente |
| `packages/shared/src/agent-crash-diagnostic/contract.ts` | Reexportação do contrato público do módulo de diagnóstico de crash. | sem equivalente | sem equivalente |
| `packages/shared/src/agent-crash-diagnostic/index.ts` | Barrel de exportação do módulo de diagnóstico de crash. | sem equivalente | sem equivalente |
| `packages/shared/src/agent-crash-diagnostic/module.ts` | Metadados do módulo interno de diagnóstico de crash sem dependências. | sem equivalente | sem equivalente |
| `packages/shared/src/api-key-usage-scene.ts` | Constantes de finalidade de criação de chave API do Coding Plan. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/api.ts` | Tipos de cliente HTTP, classe ApiError e normalização Bearer JWT. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/app-control/contract.example.ts` | Exemplo de validação de parâmetros RPC para controle de sessões. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/app-control/contract.ts` | Contrato Zod fechado com doze métodos RPC de controle de sessões. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/app-control/index.ts` | Reexportação do contrato de controle de sessões do App. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/app-control/module.ts` | Descritor de módulo do protocolo de controle de sessões do App. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/app-runtime-preferences.ts` | Schemas Zod de preferências de runtime do App e canal de broadcast. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/assistant-message-parts.ts` | Utilitários para anexar partes da resposta do assistente mesclando chunks consecutivos. | `packages/coding-agent/src/core/messages.ts` | equivalente parcial |
| `packages/shared/src/assistant-presentation.ts` | Construtor de blocos visuais e histórico para mensagens do assistente na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/attachment-source.ts` | Enum Zod identificando origem de anexos de texto por referência. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/automation-types.ts` | Tipos de domínio e parser de runId para automações agendadas em SQLite. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/background-bash-jobs.ts` | Filtro e cálculo de tempo decorrido para tarefas bash em background. | `packages/coding-agent/src/extensions/run` | equivalente parcial |
| `packages/shared/src/background-bash-output.ts` | Schema Zod de snapshot pontual de saída bash em arquivo até 8KB. | `packages/coding-agent/src/extensions/run` | equivalente parcial |
| `packages/shared/src/background-task-control-merge.ts` | Mesclagem por jobId de listas de controles de tarefas em background. | sem equivalente | sem equivalente |
| `packages/shared/src/background-task-controls.ts` | Parser e normalização de controles de tarefas bash e agentes em background. | `packages/coding-agent/src/extensions/run` | equivalente parcial |
| `packages/shared/src/background-task-notifications.ts` | Parser por bloco de notificações task-notification e mapeamento de status. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/bash-output-display.ts` | Schema Zod de exibição limitada de saída bash com caminho completo. | `packages/coding-agent/src/core/bash-executor.ts` | equivalente parcial |
| `packages/shared/src/bots.ts` | Contratos, estados e schemas Zod para bots corporativos e grupos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/backend.ts` | Schemas Zod de descoberta e identidade geracional de backends browser-use. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/command-metadata.ts` | Limites de viewport, presets de dispositivo e códigos de erro browser-use. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/commands.ts` | União discriminada Zod dos comandos e ações Playwright/CUA do browser-use. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/index.ts` | Barrel de exportação dos contratos compartilhados de browser-use. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/nodeReplBroker.ts` | Protocolo IPC com token para chamadas browser-use do Node REPL. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/result.ts` | Schemas Zod de resultados, abas, diálogos e gravações do browser-use. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/browser-use/snapshot.ts` | Schemas Zod de snapshot DOM semântico e elementos interativos por ref. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/channel-mention.ts` | Schemas e resolução segura de menções Feishu/Lark via referências do Host. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/channels.ts` | Registro central de canais RPC, Electron IPC, WebView e mensagens main-host. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/clientConfig.ts` | Parser Zod da configuração pública remota do cliente e migração de modelo. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/cloudContent.ts` | Schemas Zod de conteúdo promocional em nuvem com mídia e bundles. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/coding-plan-reset.ts` | Tipos de requisição e snapshot para reset de cota do Coding Plan. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/coding-plan-subscription.ts` | Tipos de assinatura, checkout Stripe/PayPal e planos empresariais do Coding Plan. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/command-types.ts` | Tipos e parâmetros CRUD de slash commands de usuário e plugins. | `packages/coding-agent/src/core/slash-commands.ts` | equivalente parcial |
| `packages/shared/src/config-schema.ts` | Helper sparseShape que torna campos de schema Zod anuláveis e opcionais. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-message-projection-policy.ts` | Política única que classifica mensagens da conversa entre UI, modelo ou ocultas. | `packages/coding-agent/src/core/messages.ts` | equivalente parcial |
| `packages/shared/src/conversation-preview-artifacts.ts` | Extrator de referências de arquivos e candidatos a cartões de preview. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/conversation-share-content.ts` | Schemas Zod de blocos workflow e tool-presentation para compartilhamento e decodificação tolerante. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/conversation-share-tool-presentation.ts` | Projeta campos públicos seguros de exibição de ferramentas para payload de compartilhamento. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/conversation-share.ts` | Contratos Zod, classificação de erros e utilitários URL/TTL do protocolo de compartilhamento. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/conversation-telemetry/contract.example.ts` | Exemplo mínimo de evento remoto message_completion do módulo de telemetria. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/contract.ts` | Reexporta contratos e engine públicos do diretório conversation-telemetry. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/conversationRewindTelemetry.ts` | Resolve alvo e constrói evento de telemetria para edição/reenvio e reversão de arquivos. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/conversationTelemetryEngine.ts` | Máquina de estados de telemetria por workspace para funil, TTFT, subagentes e compactação. | `packages/telemetry/src` | equivalente parcial |
| `packages/shared/src/conversation-telemetry/index.ts` | Ponto de entrada que reexporta engine e construtores públicos de telemetria. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/messageTelemetry.ts` | Agregador de métricas de prompt e agent_step para TTFT, tokens, permissões e compactação. | `packages/ai/src/telemetry.ts` | equivalente parcial |
| `packages/shared/src/conversation-telemetry/module.ts` | Definição declarativa de id, dependências e provisões do módulo conversation-telemetry-engine. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/permissionPromptTelemetry.ts` | Relógio limitado e construtor de evento para respostas em modais de permissão. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/providerTelemetryIdentity.ts` | Mapeia novos IDs de provedor e modelo para identificadores legados de telemetria. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/remoteTelemetryEvent.ts` | Schema Zod e dispatcher deduplicado para eventos de telemetria do cliente mobile. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/conversation-telemetry/runtimeModelTelemetry.ts` | Normaliza par provedor/modelo de runtime para formato legado de telemetria. | sem equivalente | sem equivalente |
| `packages/shared/src/conversation-telemetry/workflowRunTelemetry.ts` | Constrói evento workflow_run_result com whitelist de status/motivo e sanitização de ID. | sem equivalente | sem equivalente |
| `packages/shared/src/conversationSelection.ts` | Schema Zod e formatador de trechos citados/anotados (userselect) anexados ao prompt. | sem equivalente | sem equivalente |
| `packages/shared/src/credential-security/boundStoreReset.ts` | Reseta automaticamente store de credenciais após perda de chave com backup e geração. | sem equivalente | sem equivalente |
| `packages/shared/src/credential-security/bridge.ts` | Ponte RPC cliente/host para cifrar e decifrar credenciais sem expor chave mestra. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/credential-security/contract.example.ts` | Exemplo mínimo de uso da interface CredentialCipher para cifrar e decifrar. | sem equivalente | sem equivalente |
| `packages/shared/src/credential-security/contract.ts` | Contratos de cifragem de sistema, keyring, diagnóstico de falha e fallback em arquivo. | sem equivalente | sem equivalente |
| `packages/shared/src/credential-security/credentialFile.ts` | Resolve e prepara arquivo de credenciais isolado entre Desktop e Server. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/credential-security/credentialFileState.ts` | Utilitários de leitura de estado em disco da store de credenciais e prefixos. | sem equivalente | sem equivalente |
| `packages/shared/src/credential-security/module.ts` | Ponto de exportação pública do módulo credential-security. | sem equivalente | sem equivalente |
| `packages/shared/src/credential-security/systemCredentialCipher.ts` | Cifra AES-256-GCM com keyring do SO, fallback privado 0o600, pin e migração. | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/shared/src/cuaAccessibilitySettings.ts` | Tipos IPC para onboarding de permissões macOS de acessibilidade e gravação do CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/custom-model-value.ts` | Codifica e decodifica identificador composto custom:<providerId>:<modelName> com suporte legado. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/shared/src/database-startup.ts` | Schemas Zod e classificador estruturado de erros e fases de migração SQLite. | `packages/chord/src/sqlite` | equivalente parcial |
| `packages/shared/src/desktopMenu.ts` | Catálogo i18n (zh-CN/en-US) e formatador de textos dos menus nativos Electron. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/dynamic-workflow-feature.ts` | Snapshot de rollout remoto, override por env e escolha do usuário para workflows. | sem equivalente | sem equivalente |
| `packages/shared/src/e2e-test-bridge.ts` | Gate exigindo flag de build e run ID para habilitar bridge E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/env.ts` | Constantes de build/ambiente (ZCODE_ENV, flavor, endpoints ARMS/telemetria, debug, idioma). | `packages/coding-agent/src/config.ts` | equivalente parcial |
| `packages/shared/src/errors.ts` | Normalização segura de erros desconhecidos e padrões não-retentáveis de startup de agentes. | `packages/durable/src/errors.ts` | equivalente parcial |
| `packages/shared/src/execution-output-preview.ts` | Schema Zod de preview limitado (4096 chars) para saída Bash com contagens. | `packages/coding-agent/src/core/tools` | equivalente parcial |
| `packages/shared/src/execution-state.ts` | Schema e resolução de estado de execução separando modo de permissão e planEnabled. | `packages/coding-agent/src/core/permissions` | equivalente parcial |
| `packages/shared/src/extension-host/capabilities.ts` | Tabela única de capacidades RPC Zod e derivação de tipos do ExtensionContext desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/channels.ts` | Interfaces RPC L1 entre Window Host e processo de extensão via MessageChannel. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/context.ts` | Define ExtensionLocalContext, ExtensionContext e ExtensionModule para extensões do host desktop. | `packages/coding-agent/src/core/extensions` | equivalente parcial |
| `packages/shared/src/extension-host/contract.example.ts` | Exemplos de validação de manifesto, tabela estática de slots e deltas de contribuição. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/contract.ts` | Barrel público de schemas, tipos e funções puras do protocolo extension-host. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/contributions.ts` | Schemas de estado de execução, snapshot e delta de valores dinâmicos com merge monotônico. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/control.ts` | Mensagens L0 de ciclo de vida e logs entre Main, Window Host e extensão. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/env.ts` | Schema de ambiente do app (locale BCP 47) reportado pelo Renderer ao host. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/errors.ts` | Códigos de erro estruturados do extension-host e type guard cross-RPC por campo code. | `packages/coding-agent/src/core/extensions` | equivalente parcial |
| `packages/shared/src/extension-host/generation.ts` | Schema de métricas de taxa de geração (streaming e final) agregado pelo Window Host. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/grants.ts` | Hierarquia de permissões de sessão, revisão de consentimento, versões de protocolo e auditoria JSONL. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/index.ts` | Reexporta o contrato público do módulo extension-host. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/interactions.ts` | Schemas para extensões lerem e responderem aprovações, perguntas e modo de permissão de sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/logs.ts` | Schemas de console de logs de extensões e truncamento seguro por bytes UTF-8. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/manifest.ts` | Validação em duas etapas da chave extension do plugin.json e compatibilidade engines.zcode. | `packages/coding-agent/src/core/nycode-manifest.ts` | equivalente parcial |
| `packages/shared/src/extension-host/manifestSlots.ts` | Parser tolerante para chave slots de plugin.json separando problemas e slots desconhecidos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/mention.ts` | Schemas e códigos de erro para consultas de autocompletar @ no composer desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/models.ts` | Schema de lista de modelos configurados exposta pela capacidade models.list às extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/module.ts` | Manifesto de governança arquitetural do módulo domain extension-host-protocol. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/notifications.ts` | Schemas e limites de taxa para notificações de sistema disparadas por extensões. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/sessionActions.ts` | Tipos derivados da tabela de capacidades para ações de chamada em ctx.sessions. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/sessions.ts` | Schemas de projeção de leitura de sessões, eventos delta/reset e limites de espelho. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/settings.ts` | Schemas e limites para leitura e atualização de opções user-level do próprio plugin. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/slots.ts` | Catálogo único de slots de UI desktop, escopos e merge por precedência. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/staticTable.ts` | Gera tabela estática de plugins para Renderer e declarações válidas para extensão. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/views.ts` | Contrato de views MCP App (ui://) e métodos permitidos entre página e servidor. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/extension-host/workbench.ts` | Schemas de sessões visíveis no workbench e abertura de rascunho pré-preenchido. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/feedback.ts` | Tipos e constantes de tickets de feedback de usuário, anexos e dispositivo desktop. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/shared/src/feedbackPrivacy.ts` | Redação de segredos, URLs, chaves PEM, caminhos e JSON em textos de feedback. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/shared/src/forceUpdate.ts` | Comparação semver tolerante a versões abreviadas e resolução de atualização obrigatória mínima. | `packages/coding-agent/src/utils/version-check.ts` | equivalente parcial |
| `packages/shared/src/gen-ui/contract.example.ts` | Exemplos de referência, estado e registro de controles do protocolo gen-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/gen-ui/contract.ts` | Schemas Zod, limites de payload e seletores de contexto do gen-ui HTML inline. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/gen-ui/index.ts` | Reexporta os contratos do protocolo gen-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/gen-ui/module.ts` | Manifesto de governança do módulo gen-ui-protocol. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/gen-ui/tweakProtocol.ts` | Schemas de controles interativos e anotações de ajuste visual para widgets gen-ui. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/git.ts` | Tipos compartilhados de repositório Git, diffs, grafo de commits, checkpoints e worktrees gerenciados. | `packages/coding-agent/src/extensions/git-checkpoint` | equivalente parcial |
| `packages/shared/src/handshake.ts` | Tipos de mensagem zcode-hello e zcode-hello-ack do handshake desktop-CLI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/helpAppConfig.ts` | Busca e cache em memória da configuração remota de links de comunidade e feedback. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/highspeed.ts` | Schemas e tipos do fluxo de cartões de aceleração e fallback do Coding Plan. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/hooks.ts` | Tipos de eventos de hooks, configuração, estado de confiança por digest e metadados. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/shared/src/index.ts` | Barrel raiz que reexporta contratos, tipos e utilitários do pacote compartilhado. | sem equivalente | sem equivalente |
| `packages/shared/src/intranetDefaults.ts` | Resolução de host e URLs de espelho corporativo de dependências internas via env. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/intranetProbe.ts` | Tipos de requisição e resultado para sondagem TCP e HTTP de rede intranet. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/launchMarks.ts` | Serialização e parsing de timestamps de inicialização Electron passados via URL query. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/legacy-model-provider-identity.ts` | Migração unidirecional de IDs legados de provedores built-in e modelos GLM oficiais. | `packages/coding-agent/src/migrations.ts` | equivalente parcial |
| `packages/shared/src/lineChangeStat.ts` | Calcula contagem de linhas adicionadas e removidas via LCS com fallback por limite. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/shared/src/local-ttft/contract.example.ts` | Exemplo de validação do payload localTtftContextSchema para telemetria local de TTFT. | sem equivalente | sem equivalente |
| `packages/shared/src/local-ttft/contract.ts` | Contrato Zod de TTFT local, calibração de relógio e fila assíncrona limitada de logs. | `packages/coding-agent/src/core/timings.ts` | equivalente parcial |
| `packages/shared/src/local-ttft/module.ts` | Manifesto de governança do módulo local-ttft-contract. | sem equivalente | sem equivalente |
| `packages/shared/src/locale.ts` | Mapeamento de idiomas suportados e persistência compatível com versões antigas em setting.json. | sem equivalente | sem equivalente |
| `packages/shared/src/log-format.ts` | Formatação pura de timestamp e prefixo de log com PID opcional para Node/browser. | sem equivalente | sem equivalente |
| `packages/shared/src/managed-worktree/contract.example.ts` | Exemplo de resolução de identidade de confiança de hooks em worktrees com node:fs. | sem equivalente | sem equivalente |
| `packages/shared/src/managed-worktree/contract.ts` | Reexporta tipos de layout e resolução de trust identity para worktrees gerenciados. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/managed-worktree/index.ts` | Barrel público do submódulo managed-worktree com layout e trust identity. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/managed-worktree/layout.ts` | Cálculos puros de layout em bucket hex, contorno de path e remapeamento de roots. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/managed-worktree/module.ts` | Manifesto de módulo de governança para layout e confiança de worktree gerenciada. | sem equivalente | sem equivalente |
| `packages/shared/src/managed-worktree/trust-identity.ts` | Resolve identidade de confiança de hooks mapeando worktree gerenciada à raiz git. | `packages/coding-agent/src/core/trust-manager.ts` | equivalente parcial |
| `packages/shared/src/markdown-artifact-images.ts` | Extrai e reescreve URIs de imagem de artefato fora de blocos fenced. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/marketingTouch.ts` | Schemas Zod para campanhas de marketing in-app (banners, popups e ações). | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/appTools.ts` | Schemas e normalização de ferramentas fornecidas por páginas MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/content.ts` | Concatena blocos de conteúdo textual retornados por MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/contract.example.ts` | Exemplos de descritores de UI, handle de sandbox e capacidades MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/contract.ts` | Contrato MCP Apps: constantes, CSP, permissões de iframe e sandbox. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/hostContract.ts` | Tipos de download, payloads tool-input/result, titleBar e variáveis de estilo. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/index.ts` | Barrel de exportação pública dos contratos e schemas MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/instance.ts` | Schema Zod de credencial em memória para instância de MCP App. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/module.ts` | Manifesto de módulo de governança para o protocolo MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/resourceMime.ts` | Allowlist de MIME types e limite de 8 MiB para leitura UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/sampling.ts` | Schemas Zod e limites de payload para sampling via MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/schemas.ts` | Schemas Zod de validação para exibição UI e notificações MCP Apps. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-apps/toolMeta.ts` | Normalização de metadados UI de ferramentas e validação de origens CSP. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/mcp-sync.ts` | Tipos de payload para sincronização e importação de configurações MCP. | sem equivalente | sem equivalente |
| `packages/shared/src/mcp.ts` | Tipos MCP, normalização de `cmd /c` no Windows e detecção `zcode-cua`. | `packages/coding-agent/src/core/mcp-servers.ts` | equivalente parcial |
| `packages/shared/src/media-preview.ts` | Formatos e extensões de áudio e vídeo para preview no renderer. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/memory.ts` | Interfaces de conteúdo e habilitação de memória do usuário. | `packages/coding-agent/src/extensions/memory` | equivalente parcial |
| `packages/shared/src/memoryDiagnostics.ts` | Gate de escrita, sanitização e registro de métricas locais de memória. | sem equivalente | sem equivalente |
| `packages/shared/src/model-config.ts` | Schemas Zod completos e esparsos de configuração e capacidades de modelo. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/shared/src/model-execution.ts` | Schema Zod de escopo de execução, autenticação avulsa e fallback intra-turno. | `packages/coding-agent/src/core/model-runtime.ts` | equivalente parcial |
| `packages/shared/src/model-provider-family.ts` | Mapeamento de famílias de provedores Z.ai/BigModel e visibilidade OAuth. | `packages/ai/src/providers` | equivalente parcial |
| `packages/shared/src/model-provider-types.ts` | IDs de provedores Coding/Start Plan e resultado de teste de conectividade. | `packages/ai/src/types.ts` | equivalente parcial |
| `packages/shared/src/model-selection-key.ts` | Geração de chaves de fornecedor nativo, customizado e ghost com FNV-1a. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/shared/src/model-selection-types.ts` | Tipos de resolução de seleção de modelo, motivos ghost e erros de UI. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente parcial |
| `packages/shared/src/model-selection.ts` | Schema `ModelSelection` e formatação/parsing de strings `provider/model$reasoning`. | `packages/coding-agent/src/core/model-resolver.ts` | equivalente direto |
| `packages/shared/src/networkCapture.ts` | Schemas Zod de captura diagnóstica de rede e sanitização de URLs. | sem equivalente | sem equivalente |
| `packages/shared/src/node.ts` | Subpath Node-only exportando utilitários de lock, captura, migração e UID numérico. | `packages/coding-agent/src/core/index.ts` | equivalente parcial |
| `packages/shared/src/node/atomicFileLock.ts` | Lock atômico por diretório `mkdir` com arquivo owner único e recuperação stale. | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/shared/src/node/genUiPaths.ts` | Resolve diretório de saída isolado por hash SHA-256 para Gen UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/node/lockInstanceObserver.ts` | Rastreia identidade de inode e timestamps de lock para grace period seguro. | sem equivalente | sem equivalente |
| `packages/shared/src/node/networkCapture.ts` | Assina `diagnostics_channel` de undici/http com AsyncLocalStorage de exclusão. | sem equivalente | sem equivalente |
| `packages/shared/src/node/nodeSelfResourceTelemetry.ts` | Amostrador diferencial de uso de CPU e memória em processos Node. | sem equivalente | sem equivalente |
| `packages/shared/src/node/officialPluginCache.ts` | Varre diretórios de cache de plugins oficiais ordenando versões numericamente. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/shared/src/node/privateFilePersistence.ts` | Persistência privada com fila FIFO, fence de geração de credencial e backup 0600. | `packages/coding-agent/src/core/auth-storage.ts` | equivalente parcial |
| `packages/shared/src/node/subagentMarkdownMigration.ts` | Migração atômica de subagentes verificando inode e conteúdo original antes do rename. | `packages/coding-agent/src/migrations.ts` | equivalente parcial |
| `packages/shared/src/node/windowsGitBashDiscovery/contract.example.ts` | Exemplo de invocação da descoberta de Git Bash no Windows. | sem equivalente | sem equivalente |
| `packages/shared/src/node/windowsGitBashDiscovery/contract.ts` | Ponto de entrada público do módulo de descoberta de Git Bash no Windows. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/shared/src/node/windowsGitBashDiscovery/discovery.ts` | Descobre Git Bash no Windows via PATH, registro, Scoop e Chocolatey. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/shared/src/node/windowsGitBashDiscovery/module.ts` | Manifesto de módulo de governança para descoberta de Git Bash no Windows. | sem equivalente | sem equivalente |
| `packages/shared/src/node/windowsGitBashDiscovery/types.ts` | Tipos de opções e resultado da descoberta de Git Bash no Windows. | `packages/coding-agent/src/utils/shell.ts` | equivalente parcial |
| `packages/shared/src/oauth.ts` | Tipos OAuth ZCode/BigModel, expiração local de JWT e erros de descriptografia. | `packages/ai/src/oauth.ts` | equivalente parcial |
| `packages/shared/src/off-peak-execution.ts` | Schemas Zod de ciclo de vida, controle de ticket e denylist off-peak. | sem equivalente | sem equivalente |
| `packages/shared/src/off-peak-types.ts` | Tipos de domínio e máquina de estados para fila de tarefas off-peak. | sem equivalente | sem equivalente |
| `packages/shared/src/official-glm-model-id.ts` | Lista canônica de IDs de modelos GLM oficiais e normalização case-insensitive. | `packages/ai/src/providers` | equivalente parcial |
| `packages/shared/src/official-mcp-auth.ts` | Constantes de headers reservados, origin trust e credenciais para MCPs oficiais. | `packages/mcp/src` | equivalente parcial |
| `packages/shared/src/official-mcp-tool-error.ts` | Parser estrito de JSON para erros estruturados de cota/plano em MCP oficial. | sem equivalente | sem equivalente |
| `packages/shared/src/onboardingRecord.ts` | Schemas Zod v1/v2 de persistência de conclusão e decisões do onboarding. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/openrouter-attribution.ts` | Injeta headers de atribuição OpenRouter (`X-OpenRouter-Title`/Categories) para openrouter.ai. | `packages/ai/src/providers` | equivalente parcial |
| `packages/shared/src/output-style.ts` | Interfaces de configuração e estado de geração de estilos de saída. | `packages/coding-agent/src/extensions/output-styles/index.ts` | equivalente parcial |
| `packages/shared/src/permission-request-preview.ts` | Extrai título, comando, caminhos de arquivo e diffs de payloads de permissão. | `packages/coding-agent/src/core/permissions` | equivalente parcial |
| `packages/shared/src/plan-identity.ts` | Resolve snapshot de plano ativo (Coding/Start/sem plano) com janela TTL. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/platform.ts` | Interface `IPlatformService` e contratos IPC cross-platform Electron, Web e Mobile. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/platformUpdate.ts` | Define payloads de estado e notas de atualização automática Electron desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-discovery/contract.example.ts` | Exemplo de validação do payload de card de instalação oficial. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-discovery/contract.ts` | Reexporta contrato e visibilidade de descoberta oficial de plugins na loja. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-discovery/module.ts` | Metadados de módulo da fronteira de interação de instalação de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-display-name.ts` | Resolve nome exibido de plugin com fallback i18n e acrônimos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-marketplaces.ts` | Lista marketplaces oficiais padrão e plugins oficiais habilitados por padrão. | sem equivalente | sem equivalente |
| `packages/shared/src/plugin-store-visibility.ts` | Regras de visibilidade e plugins ocultos ou aposentados na loja UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-sync.ts` | Tipos de sync de plugins inline e filtro de opções portáteis não sensíveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/plugin-types.ts` | Tipos de resumo, hooks, marketplaces e capacidade instalada de plugins. | `packages/coding-agent/src/extensions/skills-compat` | equivalente parcial |
| `packages/shared/src/pluginStoreOrder.ts` | Schema Zod tolerante para ordenação configurada da loja de plugins. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/pluginStoreOrdering.ts` | Ordenação de exibição por categoria, prioridade documental e locale na loja. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/preinstalled-tools/contract.example.ts` | Exemplo de resolução de release e catálogo de ferramentas pré-instaladas. | sem equivalente | sem equivalente |
| `packages/shared/src/preinstalled-tools/contract.ts` | Schemas Zod, URLs e mensagens IPC de ferramentas pré-instaladas. | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `packages/shared/src/preinstalled-tools/module.ts` | Identificador de módulo do contrato de ferramentas pré-instaladas. | sem equivalente | sem equivalente |
| `packages/shared/src/preinstalled-tools/node.ts` | Resolve diretórios bin, staging e versão de ferramentas pré-instaladas em Node. | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `packages/shared/src/preinstalled-tools/rewrite-bytes.ts` | Reescreve bytes de prefixo em texto e binários na relocação de pacotes. | sem equivalente | sem equivalente |
| `packages/shared/src/preinstalled-tools/validation.ts` | Valida unicidade de entradas, plataformas e requiredFiles no catálogo pré-instalado. | sem equivalente | sem equivalente |
| `packages/shared/src/process-diagnostic.ts` | Contrato e parser em stderr JSON para exceções precoces de processo. | `packages/coding-agent/src/core/crash-log.ts` | equivalente parcial |
| `packages/shared/src/process-names.ts` | Formata nomes normalizados de processos main, gpu, host, renderer e agent. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/processResourceTelemetry.ts` | Contrato ARMS de telemetria de CPU/memória por processo e filtro de privacidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/project-access-token-client.ts` | Cliente de resolução org/projeto/key e emissão com retry de PAT BigModel/Z.AI. | sem equivalente | sem equivalente |
| `packages/shared/src/project-access-token-response.ts` | Schema Zod dos códigos de envelope aceitos na emissão de PAT. | sem equivalente | sem equivalente |
| `packages/shared/src/project-access-token.ts` | Cache single-flight de PAT com renovação antecipada, jitter e invalidação por SHA-256. | sem equivalente | sem equivalente |
| `packages/shared/src/protocol.ts` | Tipos de domínio, snapshots remotos, monitor de recursos e AppSettings desktop/UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/provider-family-connection-selection.ts` | Schema Zod para seleção de plano individual ou equipe por família de provedor. | sem equivalente | sem equivalente |
| `packages/shared/src/provider-provisioning.ts` | Envelopes v1-v3 e status de lane para provisionamento de provedores em remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/providers.ts` | Fonte única do enum de provedores de agente ZCode (glm). | sem equivalente | sem equivalente |
| `packages/shared/src/remote-sync.ts` | Tipos e motivos de bloqueio de sincronização remota de subagentes, comandos e hooks. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remote-workspace-identity.ts` | Constrói, parseia e isola identidades de workspace remoto (ssh, wsl, docker, server). | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteAppConfig.ts` | Extrai URLs de feedback, comunidade por idioma e versão mínima de configuração remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteAssetInstallMode.ts` | Define e normaliza modos de instalação de assets em hosts remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteEnvironmentKey.ts` | Gera chave estável por ambiente remoto (ssh, wsl, docker, server) para provisionamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteResourcePackages.ts` | Catálogo e normalização de pacotes de recursos implantados em servidores remotos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteSshHostKey.ts` | Normaliza caminho de chave privada e constrói chave compartilhada de host SSH. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteTarget.ts` | Tipos de destino remoto (SSH, WSL, Docker, Server) e remoção de segredos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/remoteUsageTelemetry.ts` | Constrói eventos de telemetria de conexão remota e classifica erros sem vazamento. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/rendererActionTrace.ts` | Schemas Zod de spans OTel ui_action enviados em lote pelo renderer desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/request-security-edition/contract.example.ts` | Exemplo de uso da política de verificação de segurança por edição. | sem equivalente | sem equivalente |
| `packages/shared/src/request-security-edition/contract.test.ts` | Testa regra de verificação de requisição conforme modo de edição comercial e configuração. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/request-security-edition/contract.ts` | Reexporta contrato público de verificação de segurança de requisições. | sem equivalente | sem equivalente |
| `packages/shared/src/request-security-edition/index.ts` | Barril de exportação de política e verificação de segurança por edição. | sem equivalente | sem equivalente |
| `packages/shared/src/request-security-edition/module.ts` | Metadados de fronteira do módulo request-security-edition. | sem equivalente | sem equivalente |
| `packages/shared/src/request-security-edition/policy.ts` | Stub aberto sem headers sensíveis nem falhas de segurança de requisição. | sem equivalente | sem equivalente |
| `packages/shared/src/request-security-edition/verification-policy.ts` | Stub de edição que desabilita headers de prova e verificação interativa de requisições. | sem equivalente | sem equivalente |
| `packages/shared/src/rewardsBridge.ts` | Instala bridge preload e script de injeção de contexto na webview de recompensas. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/rewardsEmbedded.ts` | Valida origens confiáveis e constrói URLs da página embarcada de recompensas. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/runtime-tool-runtime.ts` | Descritores e versões por plataforma de ferramentas de busca bfs, ripgrep e ugrep. | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `packages/shared/src/runtimeEnv.ts` | Sanitiza env para subprocessos e isola credenciais OTEL/broker em memória privada. | `packages/coding-agent/src/core/tools` | equivalente parcial |
| `packages/shared/src/server-remote.ts` | Schemas Zod de handshake, info e capacidades do protocolo zcode-server remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/serviceAuthority.ts` | Interpreta ZCODE_SERVICE_AUTHORITY_MODE entre local, remoto acoplado e standalone. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/session-debug.ts` | Schemas de snapshot de debug da sessão e cálculo de TPS por tempo de geração. | `packages/coding-agent/src/core/cache-stats.ts` | equivalente parcial |
| `packages/shared/src/sessionCreateTelemetry.ts` | Schemas Zod de telemetria session_create separando origem móvel e automação desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/settings-errors.ts` | Detecta código de erro de pasta de dados proibida no diretório de instalação Windows. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/settings-source.ts` | Tipos de origem (zcode, agents, claude) e escopo de diretórios de configuração. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/shared/src/settings-sync.ts` | Tipos de descoberta e importação de configurações de 18 agentes externos. | `packages/coding-agent/src/extensions/claude-compat` | equivalente parcial |
| `packages/shared/src/shortcutCommands.ts` | Tabela canônica, parser e serializador de atalhos de teclado do app. | `packages/coding-agent/src/core/keybindings.ts` | equivalente parcial |
| `packages/shared/src/skill-scan-policy.ts` | Política pura de diretórios excluídos e profundidade máxima na varredura de habilidades. | `packages/coding-agent/src/core/skills.ts` | equivalente parcial |
| `packages/shared/src/skill-sync.ts` | Constantes de limite de tamanho e payload para sincronização de habilidades entre ambientes. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/skills-types.ts` | Tipos de resumo, escopo, diagnósticos e contexto de prompt para listagem de habilidades. | `packages/coding-agent/src/core/skills.ts` | equivalente parcial |
| `packages/shared/src/source-server/compatibility.ts` | Manifesto de compatibilidade SemVer e avaliação de atualização entre controlador e servidor remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/source-server/connectionErrors.ts` | Normalização recursiva de erros de conexão remota para códigos públicos e mensagens sanitizadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/source-server/connectionLog.ts` | Sanitização de logs de conexão remota, chaves de progresso e nível de registro. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/source-server/contracts.ts` | Schemas Zod para perfis SSH/WSL/Docker, alvo de atualização e snapshots de servidor remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/source-server/errorCodes.ts` | Lista e schema Zod de códigos de erro públicos do servidor remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/source-server/index.ts` | Barrel que reexporta contratos, compatibilidade, erros, logs e releases do servidor remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/source-server/release.ts` | Schemas Zod e plataformas suportadas para descritor de release do servidor remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/sqlite-migrations/backup-volumes.ts` | Descoberta de volumes montados como fallback de destino para backups de migração SQLite. | sem equivalente | sem equivalente |
| `packages/shared/src/sqlite-migrations/backup.ts` | Backup pré-migração por tabela SQLite com verificação de espaço em disco e retenção. | sem equivalente | sem equivalente |
| `packages/shared/src/sqlite-migrations/contract.example.ts` | Exemplo mínimo de uso do contrato de migrações SQLite com tabela exemplo. | sem equivalente | sem equivalente |
| `packages/shared/src/sqlite-migrations/contract.ts` | Interfaces de migração, backup, opções, erro de checksum e contrato SQLite. | `packages/chord/src/sqlite` | equivalente parcial |
| `packages/shared/src/sqlite-migrations/index.ts` | Exportação pública do executor, restauração, contratos e utilitários legados de migração SQLite. | `packages/chord/src/sqlite` | equivalente parcial |
| `packages/shared/src/sqlite-migrations/legacy.ts` | Primitiva legada de aplicação e checksum para migração de identidade de banco SQLite. | sem equivalente | sem equivalente |
| `packages/shared/src/sqlite-migrations/module.ts` | Manifesto de módulo para governança arquitetural da pasta de migrações SQLite. | sem equivalente | sem equivalente |
| `packages/shared/src/sqlite-migrations/restore.ts` | Restauração transacional de tabelas SQLite a partir de backup validado por hash. | sem equivalente | sem equivalente |
| `packages/shared/src/sqlite-migrations/runner.ts` | Executor serializado de migrações SQLite com checksum SHA-256, aliases e backup prévio. | `packages/chord/src/sqlite` | equivalente parcial |
| `packages/shared/src/sqlite-migrations/table-snapshot.ts` | Leitura em streaming, estimativa de bytes, cópia e hash determinístico de tabelas SQLite. | sem equivalente | sem equivalente |
| `packages/shared/src/storage.ts` | Tipos e agrupamento por volume físico para gerenciador de armazenamento do desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/streaming-tool-input-preview.ts` | Throttling e extração parcial de campos JSON durante streaming de parâmetros de ferramentas. | `packages/ai/src/utils` | equivalente parcial |
| `packages/shared/src/subagent-markdown-selection.ts` | Leitura, formatação e migração de seleção de modelo em frontmatter de subagente. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/subagent-profile-frontmatter.ts` | Divisão de frontmatter Markdown e parser permissivo com validação estrita para servidores MCP. | `packages/coding-agent/src/extensions/_shared` | equivalente parcial |
| `packages/shared/src/subagent-profile-parser.ts` | Conversor de Markdown de subagente para perfil com remoção de permissão em projeto. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/subagent-profile.ts` | Tipos e schema Zod estrito de perfil de subagente em fronteira entre processos. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/subagent-runtime-config.ts` | Schemas de estado e filtragem em memória de perfis ativos de subagentes. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/subagent-state-migration.ts` | Migração única de mapas legados de modelo e pensamento no estado de subagentes. | sem equivalente | sem equivalente |
| `packages/shared/src/subagents-types.ts` | Tipos de escopo, resumo, configuração CRUD e IDs estáveis para gerenciamento de subagentes. | `packages/coding-agent/src/extensions/subagent` | equivalente parcial |
| `packages/shared/src/task-realtime-core.ts` | Schemas Zod de eventos realtime, espelho de stream, lease e comandos de relay. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/task-realtime.ts` | Interfaces TypeScript de compatibilidade para eventos realtime, lease e comandos de tarefa. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/telemetry.ts` | Tipos de eventos ARMS e sanitização de dimensões de telemetria, erros e habilidades. | `packages/telemetry/src` | equivalente parcial |
| `packages/shared/src/telemetryRedaction.ts` | Redação pura de URLs, segredos, caminhos e identidades de modelo para telemetria. | `packages/coding-agent/src/core/bug-report.ts` | equivalente parcial |
| `packages/shared/src/test-ids-workflow.ts` | Constantes data-testid compartilhadas entre UI e testes E2E para fluxos dinâmicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/test-ids.ts` | Registro central de atributos data-testid compartilhado entre componentes desktop/web e E2E. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/tool-call-summary.ts` | Extração de texto resumido, estatística de linhas e status localizado de chamadas de ferramenta. | `packages/coding-agent/src/extensions/ui-visual` | equivalente parcial |
| `packages/shared/src/tool-identity.ts` | Catálogo normalizado de nomes conhecidos de ferramentas e mapeamento por família funcional. | `packages/coding-agent/src/core/tools` | equivalente parcial |
| `packages/shared/src/tool-plan-adapter.ts` | Adaptador que extrai etapas de plano a partir de entradas/saídas de ferramentas todo. | `packages/coding-agent/src/extensions/todo` | equivalente parcial |
| `packages/shared/src/update.ts` | Payloads discriminados de verificação manual e estado contínuo do auto-updater desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/usage-quota.ts` | Tipos de snapshot de cota de uso por plano e escopo MCP. | sem equivalente | sem equivalente |
| `packages/shared/src/usage-stats.ts` | Tipos e schemas Zod para estatísticas locais, heatmaps e monitoramento de plano. | `packages/coding-agent/src/core/usage-totals.ts` | equivalente parcial |
| `packages/shared/src/userInstructions.ts` | Limite de 100KB e código de erro para instruções personalizadas do usuário. | `packages/coding-agent/src/core/resource-loader.ts` | equivalente parcial |
| `packages/shared/src/uuid.ts` | Geradores UUID v7 e UUID v4 com fallback sem crypto.randomUUID. | `packages/ai/src/utils` | equivalente parcial |
| `packages/shared/src/validation.ts` | Schemas Zod de IPC host/remoto, payload web, anexos e persistência de sessão. | `packages/coding-agent/src/core/session-manager.ts`, `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/validationAppSettings.ts` | Schema Zod de configurações do app desktop com sanitizadores e migrações legadas. | `packages/coding-agent/src/core/settings-schema.ts` | equivalente parcial |
| `packages/shared/src/version.ts` | Constantes de versão, commit e data de build injetadas pelo bundler. | `packages/coding-agent/src/config.ts` | equivalente parcial |
| `packages/shared/src/web-remote-control-rpc-transport.ts` | Framing fragmentado com CRC32 e assembler sequencial para túnel RPC remoto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-control.ts` | Contratos e seletores de sessão/bridge para controle remoto via web e celular. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/adapters/heartbeat.ts` | Temporizador de heartbeat com jitter e watchdog de ACK para relay v2. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/contract.example.ts` | Exemplo mínimo de uso do parser de mensagens recebidas do relay v2. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/contract.ts` | Schemas Zod HTTP/WebSocket e push móvel do protocolo relay v2. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/domain/heartbeatTiming.ts` | Cálculo puro de intervalo de heartbeat com jitter limitado para relay v2. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/domain/notification.ts` | Coletor de notificações push móveis a partir de transições de sessão. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/domain/retry.ts` | Política de backoff exponencial e spread inicial de reconexão do relay v2. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/domain/webRemoteControlActions.ts` | Contratos de ações remotas móveis para fixação/arquivamento de tarefas e criação de workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/index.ts` | Barrel público consolidado dos módulos do relay remoto web v2. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/mobileLog.ts` | Schemas Zod e limites de envio e pull paginado/gzip de logs móveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/web-remote-relay/module.ts` | Manifesto de fronteira arquitetural do módulo gerenciado web-remote-relay. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/workspace-hook-config.ts` | Descoberta de configs de hooks e leitura segura/limitada de scripts de entrada. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/shared/src/workspace-hook-digest.ts` | Cálculo determinístico de digests SHA-256 por declaração e bundle de hooks. | `packages/coding-agent/src/core/trust-manager.ts` | equivalente parcial |
| `packages/shared/src/workspace-hook-discovery.ts` | Barrel de descoberta reexportando apenas configuração e digest de hooks do workspace. | `packages/coding-agent/src/extensions/hooks` | equivalente parcial |
| `packages/shared/src/workspace-hook-mutation.ts` | Escrita atômica e alternância de hooks após verificar digest pós-revisão. | sem equivalente | sem equivalente |
| `packages/shared/src/workspace-hook-review-monotonicity.ts` | Função pura de arbitragem monotônica para identidade de revisão de hooks. | sem equivalente | sem equivalente |
| `packages/shared/src/workspace-hook-trust-store-file.ts` | Schema Zod único e parser fail-closed do store de confiança de hooks. | `packages/coding-agent/src/core/trust-manager.ts` | equivalente parcial |
| `packages/shared/src/workspaceFileEntriesCodec.ts` | Codec TSV em blocos com escape de nomes para listas grandes de arquivos. | sem equivalente | sem equivalente |
| `packages/shared/src/workspaceFileSearch.ts` | Busca fuzzy com pré-normalização e inserção binária top-K para milhares de arquivos. | `packages/tui/src` | equivalente parcial |
| `packages/shared/src/workspacePurpose.ts` | Tipo união diferenciando workspace de projeto ou de conversa na UI. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/workspaceSessionRestore.ts` | Seleção de workspace local para pré-aquecimento na restauração de abas desktop. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/wslUserValidation.ts` | Validador Zod e predicado seguro para nomes de usuário WSL. | `packages/coding-agent/src/utils/wsl.ts` | equivalente parcial |
| `packages/shared/src/zcode-agent-model-state.ts` | Catálogo de modos do agente e projeção legada de opções de modelo/pensamento. | `packages/coding-agent/src/core/model-resolver.ts`, `packages/coding-agent/src/core/permissions` | equivalente parcial |
| `packages/shared/src/zcode-agent-policy.ts` | Normalização e política de provider único glm sobre valores legados. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/shared/src/zcode-agent-runtime.ts` | Descritor de binário nativo e bundle Node do runtime ZCode Agent. | `packages/coding-agent/src/config.ts` | equivalente parcial |
| `packages/shared/src/zcode-api-retry-status.ts` | Normalização do estado de retry de API e recuperação de stream. | `packages/coding-agent/src/core/agent-session.ts`, `packages/ai/src/utils` | equivalente parcial |
| `packages/shared/src/zcode-media-policy.ts` | Limite de 30 MiB para vídeo e códigos de erro de orçamento de mídia. | `packages/coding-agent/src/utils/image-resize.ts` | equivalente parcial |
| `packages/shared/src/zcode-network-debug-status.ts` | Conversor de payloads de ciclo de vida HTTP/stream para eventos de debug. | `packages/coding-agent/src/core/diagnostics.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-legacy-types.ts` | Schemas Zod legados de partes, timeline, uso de cache/contexto e estado de execução. | `packages/coding-agent/src/core/messages.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/apply.ts` | Redutor puro imutável e mutável de deltas v4 sobre snapshot de conversa. | `packages/chord/src/delta` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/attachment-faults.ts` | Códigos de erro estruturados e extrator para stat e leitura de anexos. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/attachment-ref.ts` | Schema Zod de referência e metadados de anexo sem conteúdo inline. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/coalesce.ts` | Coalescência pura de deltas em janela e conflation por chave. | `packages/chord/src/delta` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/command.ts` | Schemas Zod de envelope, comandos v4, validação CAS e resultados de ACK. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/context-composition/contract.example.ts` | Exemplo de leitura e agregação de composição de contexto em sete grupos. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/context-composition/contract.ts` | Contrato Zod v4 de decomposição do contexto por categoria e itens. | `packages/coding-agent/src/extensions/context-usage/index.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/context-composition/module.ts` | Manifesto de governança do módulo context-composition com entrypoints públicos. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/controller.ts` | Schemas e cursores de tópicos do host para workspaces e índice de tarefas. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/core.ts` | Versão de wire, perfis de entrega e limites operacionais do protocolo v4. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/create-session-config.ts` | Schema Zod de configuração solicitada na criação de sessão sem defaults. | `packages/coding-agent/src/core/session-manager.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/create-workflow-display.ts` | Schemas de exibição de CreateWorkflow com diagnósticos e grafo causal limitado. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/cuaPermission.ts` | Schemas de permissões macOS de acessibilidade e tela para automação CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/delta.ts` | União discriminada ConversationDelta e patch raso de estado do protocolo v4. | `packages/chord/src/delta` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/fork.ts` | Schema de alvo estável e códigos de recusa para fork de assistente. | `packages/coding-agent/src/core/session-manager.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/index.ts` | Barrel de reexportação dos schemas e funções puras do protocolo v4. | `packages/chord/src/index.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/input-intent.ts` | Schema canônico de intenção de entrada com fila, steer e origem. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/input-prediction/contract.example.ts` | Exemplo de validação de parâmetros e resposta para predição de entrada. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/input-prediction/contract.test.ts` | Testa manifesto e limites de contrato da predição de entrada remota v4. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/input-prediction/contract.ts` | Contrato Zod v4 somente-leitura de predição de texto para cliente móvel. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/input-prediction/module.ts` | Manifesto de governança do módulo remote-input-prediction com entrypoints públicos. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/pluginInstall.ts` | Payload de instalação de plugin oficial com truncagem UTF-8 i18n limitada. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/profiles.ts` | Filtros puros de linhas e deltas segundo streamPaths do perfil. | `packages/coding-agent/src/modes/json-event.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/rows.ts` | Schemas de nove tipos de linha e placeholder unreadable para tolerância. | `packages/durable/src/entries.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/session-config.ts` | Schemas de configuração efetiva da sessão e transição de fallback de modelo. | `packages/coding-agent/src/core/model-config.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/session-data/contract.example.ts` | Exemplo de medição e purga de dados de sessão e memória. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/session-data/contract.ts` | Contrato Zod v4 de medição, purga e exclusão definitiva de sessões. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/session-data/index.ts` | Reexportação simples do contrato session-data. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/session-data/module.ts` | Manifesto de governança do módulo protocol-session-data. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/sessions-index-workflow-activity.ts` | Derivação pura de resumo limitado de workflows para barra lateral. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/sessions-index.ts` | Schemas do tópico sessions-index, deltas conflated e reconciliação em lote. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/shared-context-import.ts` | Schema de proveniência de contexto compartilhado importado via URL. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/shared-context-ref.ts` | Schema de referência shared_context_import para importação de contexto. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/snapshot.ts` | Schema completo ConversationSnapshot com controle, disponibilidade, fila, interações e janela. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/submission.ts` | Enum Zod dos cinco modos explícitos de submissão do agente. | `packages/coding-agent/src/extensions/plan-mode` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/telemetry.ts` | Schemas estritos de fatos de telemetria v4 sem conteúdo sensível. | `packages/telemetry/src` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/toolDisplay.ts` | Schemas de exibição de ferramentas com fallback catch na borda do envelope. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/transport.ts` | Handshake, capabilities, subscrições, queries RPC v4 e upload chunked de anexos. | `packages/chord/src/link` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/wire-assembler.ts` | Máquina de estados de remontagem de frames fragmentados com CRC32 e cotas. | `packages/chord/src/link` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/wire-binary.ts` | Finaliza decodificador base64 para bytes de frames binários no protocolo v4. | `packages/chord/src/link/binary.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/wire-codec.ts` | Mede envelopes multi-transporte e fragmenta frames lógicos v4 em blocos base64 com CRC32. | `packages/chord/src/link` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/wire-fault.ts` | Classifica rejeição determinística de schema versus falhas transitórias na montagem de frames. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/wire-reassembly.ts` | Remonta fragmentos v4 validando limites de memória, CRC32, UTF-8, JSON e schema Zod. | `packages/chord/src/link` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/wire.ts` | Define schemas Zod de envelope físico v4 para frames completos e fragmentados. | `packages/chord/src/link` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-artifact.ts` | Serializa valor de retorno ou item de report de workflow para texto/JSON. | `packages/durable/src/codemode` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-artifacts.ts` | Define schemas e consultas v4 de artefatos de usuário, dados tabulares e leitura. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/workflow-command-rejections.ts` | Define enum e prefixos de falha para rejeição ao iniciar ou retomar workflows. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-observation-display.ts` | Define schemas estritos de exibição para cartões de ferramentas de observação de workflow. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/workflow-row-meta.ts` | Define metadados estruturados de linhas para notificações, resultados em segundo plano e lançamentos. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/workflow-run-settings-command.ts` | Define payload, resposta e motivos de rejeição para alterar modelo e concorrência. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-actor-session.ts` | Atualiza sessionId da transcrição de ator entre sessões importadas em cache e vivas. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-actor-status.ts` | Deriva estado triplo de atores a partir das fases dos nós e run. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-artifacts.ts` | Reduz eventos de artefatos publicados e incrementa contagem de reports marcados por ID. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-caps.ts` | Contabiliza instâncias não listadas, impõe orçamento global de entradas e soma passos totais. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-concurrency.ts` | Reduz eventos de concorrência adaptativa, teto padrão, limite por run e cooldown. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-delta.ts` | Calcula e aplica deltas granulares de workflowRuns com ordem canônica de chaves. | `packages/chord/src/delta` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-entries.ts` | Constrói entradas de ator e limita comprimentos de nomes, modelos, fases e sessões. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-eviction.ts` | Despeja grupos concluídos ou ociosos por prioridade e reativa instâncias em node-dispatched. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-holes.ts` | Reduz eventos hole-reached e hole-filled e desloca índices paralelos de fases inseridas. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-legacy.ts` | Trunca atores e nós para limite legado de 256 mantendo entradas ativas. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-lineage.ts` | Extrai IDs de linhagem e stopReason permitido de payloads de progresso de workflow. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-node-progress.ts` | Propaga instruções iniciais e reduz leituras parciais de turno, toolCalls e lastTool. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-phases.ts` | Reduz run-launched e phase-entered mantendo fases declaradas, contagens monotônicas e paralelismo. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-reducer.ts` | Redutor puro que converte eventos de progresso do motor dwf em workflowRuns. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-started.ts` | Reduz run-started limpando resquícios de execução anterior e preservando concorrência e modelo. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-tables.ts` | Realiza upsert limitado em tabelas de instâncias e perguntas pendentes preservando existentes. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs-unlisted.ts` | Contabiliza atores e nós fora da tabela por fase com limites invariantes. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol-v4/workflow-runs.ts` | Define schemas Zod e limites do estado em tempo real workflowRuns. | `packages/durable/src/harness` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workflow-workspace.ts` | Define schemas e queries v4 para listar e inspecionar nós world-read e world-run. | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/shared/src/zcode-protocol-v4/workspace-config.ts` | Define tópico v4 workspace-config para catálogo de opções de configuração e slash commands. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/zcode-protocol-v4/workspace-hook-review.ts` | Define schemas de revisão, confiança por digest SHA-256 e revogação de workspace hooks. | `packages/coding-agent/src/core/trust-manager.ts` | equivalente parcial |
| `packages/shared/src/zcode-protocol/index.ts` | Contratos Zod e tabela de métodos JSON-RPC entre host e agente ZCode. | `packages/coding-agent/src/modes/rpc` | equivalente parcial |
| `packages/shared/src/zcode-protocol/plugin-host-queries/contract.example.ts` | Exemplo de validação de opções de usuário e erro de plugin ausente. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol/plugin-host-queries/contract.ts` | Schemas Zod e códigos de erro para consultas somente leitura de plugins. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol/plugin-host-queries/module.ts` | Manifesto de governança com dependências e entrypoints do módulo plugin-host-queries. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-protocol/trace.ts` | Schema Zod estrito para contexto de trace distribuído no protocolo. | `packages/telemetry/src/index.ts` | equivalente parcial |
| `packages/shared/src/zcode-session-content-profile.ts` | Remove cargas pesadas de snapshots de sessão para o perfil index. | sem equivalente | sem equivalente |
| `packages/shared/src/zcode-session-task-status.ts` | Deriva status de tarefa da UI a partir de snapshot legado. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-session-visible-content.ts` | Filtra mensagens sintéticas, calcula iterações de /goal e resolve título visível. | `packages/coding-agent/src/extensions/goal` | equivalente parcial |
| `packages/shared/src/zcode-slash-command-help.ts` | Catálogo estático com resumo, uso, aliases e detalhes de comandos slash. | `packages/coding-agent/src/core/slash-commands.ts` | equivalente parcial |
| `packages/shared/src/zcode-source-headers.ts` | Normaliza contexto do cliente e monta headers HTTP de origem ZCode. | `packages/coding-agent/src/core/client-identity.ts` | equivalente parcial |
| `packages/shared/src/zcode-task-mode-schema.ts` | Schema Zod isolado com os modos de permissão de tarefa suportados. | `packages/coding-agent/src/extensions/claude-compat` | equivalente parcial |
| `packages/shared/src/zcode-task-types-core.ts` | Tipos centrais de projeção de tarefas, eventos de stream e snapshots. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-task-types.ts` | Tipos legados de workspace, comandos, eventos de pré-aquecimento e fábricas de ID. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcode-tool-projection-memory.ts` | Cache em memória para correlacionar streaming e input final de ferramentas. | `packages/coding-agent/src/modes/json-event.ts` | equivalente parcial |
| `packages/shared/src/zcodeEndpoint.ts` | Resolve origens e URLs de API, OAuth, relay e planos ZCode. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/src/zcodePersistedMessageMerge.ts` | Agrupa mensagens consecutivas de assistente por turno e recalcula turnIndex. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/test/fixtures/fake-relay-v2.ts` | Servidor HTTP e WebSocket em memória simulando o relay remoto v2 para testes. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/test/messageTelemetry.test.ts` | Testa telemetria de TTFT, rewind, permissões, workflow e sanitização de códigos de erro. | `packages/telemetry/src` | equivalente parcial |
| `packages/shared/test/webRemoteControlActions.test.ts` | Testa schemas de ações remotas mobile como fixar, arquivar e criar workspace. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/test/webRemoteControlMobileLog.test.ts` | Testa parsing e limites de payload de logs mobile e pull gzip. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/test/zcodeProtocolV4InputPrediction.test.ts` | Testa formato de fio Zod e capacidades hello de predição de entrada v4. | fora do escopo de harness | fora do escopo de harness |
| `packages/shared/vitest.config.ts` | Configuração Vitest restrita ao teste de regressão messageTelemetry em shared. | `vitest.base.ts` | equivalente parcial |
| `packages/stream-animate/src/App.tsx` | Componente raiz React que orquestra formulário, histórico, gráficos e logs NDJSON | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/client/Aggregates.tsx` | Painel React que agrega médias de caracteres/s e primeiro token por modelo | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/client/FrameChart.tsx` | Gráfico SVG que renderiza barras de caracteres por frame e linha prevista | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/client/RunForm.tsx` | Formulário React para configurar modelo, URL base, chave e parâmetros DeepSeek | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/client/RunHistory.tsx` | Lista lateral de execuções históricas com seleção e badge de status | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/client/RunSummaryPanel.tsx` | Painel de resumo exibindo métricas de velocidade, latência e arquivos gerados | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/client/api.ts` | Cliente HTTP frontend e estado padrão para endpoints /api/config e /api/runs | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/main.tsx` | Ponto de entrada cliente que monta o componente App com StrictMode | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/cli.ts` | CLI Node que interpreta argumentos e dispara uma medição DeepSeek única | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/dataStore.ts` | Persistência local em JSON, texto e NDJSON sob diretório .stream-animate-data | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/deepseekRunner.ts` | Executor de streaming SSE DeepSeek que mede tempos e grava eventos brutos | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/frameBuckets.ts` | Agrupa eventos de caracteres recebidos em buckets de quadros 60fps ou 120fps | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/frameForecast.ts` | Calcula suavização EMA, limite de pico e previsão linear amortecida por frame | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/http.ts` | Servidor HTTP local com API /api/runs, middleware Vite dev e estáticos | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/server/index.ts` | Ponto de entrada do servidor HTTP com porta configurável e sinais SIGINT/SIGTERM | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/src/shared/types.ts` | Tipos compartilhados de requisição, métricas de frames, previsão e respostas API | fora do escopo de harness | fora do escopo de harness |
| `packages/stream-animate/vite.config.ts` | Configuração Vite com plugin React, alias @ e porta local 5187 | fora do escopo de harness | fora do escopo de harness |
| `packages/web-share/src/ShareAuthPages.tsx` | Componente React da página de callback OAuth para compartilhamento web | fora do escopo de harness | fora do escopo de harness |
| `packages/web-share/src/main.tsx` | Ponto de entrada SPA que roteia compartilhamento, gestão e callback OAuth | fora do escopo de harness | fora do escopo de harness |
| `packages/web-share/vite.config.ts` | Configuração Vite do app web-share com aliases isolados para build | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker-helper-constants.js` | Constantes de nome, bundle ID e flag de overlay do helper desktop CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker-helper-health.js` | Reexporta callBrokerMethod e probeHelperHealth de broker.js. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker-in-process.js` | Stub startInProcessComputerUseBroker que lança CuaHelperError de indisponibilidade. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker-ports.js` | Stubs de checagem de permissão disponível e probe de captura de tela. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker-server.js` | Stubs do servidor broker, instalador, verificador, host e CuaHelperLifecycleManager indisponíveis. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker-socket-path.js` | Reexporta helpers de socket do broker e constante IN_PROCESS_BROKER_SOCKET. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/broker.js` | Define erros BrokerError/CuaHelperError, utilitários JSON-line, paths de socket e stubs IPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/frame-contract.js` | Constantes de integridade de frame CUA e stubs no-op de atestação. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/host-display-contract.js` | Define chave de metadados e limite de 16KB para associações de apps CUA. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/index.js` | Stub createComputerUseRuntime retornando erro de indisponibilidade e closeSession/dispose no-op. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/pip-session-node.js` | Stub createPipSessionClient com cliente desabilitado e métodos no-op. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/pip-session.js` | Módulo placeholder vazio exportando objeto vazio para sessão picture-in-picture. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/request-access-contract.js` | Chave de status de acesso CUA e schema stub com safeParse falhando. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/test/availability.test.ts` | Testes verificando indisponibilidade do placeholder Computer Use e constantes de socket do broker. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-cua/vitest.config.ts` | Configuração Vitest placeholder cua-placeholder com maxWorkers 1 para descoberta raiz. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/scripts/verify-proxy-stdio-docker.mjs` | Script Docker que instala servidor e valida proxy-stdio HTTP e round-trip binário. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/scripts/verify-proxy-stdio-wsl.mjs` | Smoke test WSL que instala servidor, valida status, ingress e proxy-stdio. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/scripts/verify-remote-ssh-runtime.mjs` | Utilitários spawn, findFreePort, retry e assert para scripts de verificação remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/scripts/verify-remote-ssh-target.mjs` | Resolve alvo Linux x64/arm64 e plataforma Docker para verificação SSH. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/scripts/verify-remote-ssh.mjs` | Orquestra container Ubuntu com sshd/systemd, túnel ssh -L, WebSocket, node-pty e lifecycle. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/cli.ts` | CLI do servidor remoto: serve, stop, restart, update, uninstall, proxy-stdio e migrate. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/contracts.ts` | Contratos Zod, timeouts e schemas IPC/controle/manifesto do servidor remoto. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/index.ts` | Ponto de exportação pública do CLI, contratos, CrashBudget, layout e manifestos. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/ipc/controlClient.ts` | Cliente JSONL via socket/pipe para comandos de controle do supervisor com timeout. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/ipc/controlError.ts` | Classe ControlRequestError com código de erro e flag retryable para IPC. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/ipc/controlServer.ts` | Servidor IPC JSONL em socket/pipe do supervisor com drenagem limitada de conexões. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/ipc/framing.ts` | Codificador e decodificador JSONL com limite de 64 KiB por frame. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/main.ts` | Entrada executável do server-cli resolvendo wiring do agente embutido antes do CLI. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/nodeDistMirror.ts` | Resolve URL base de download do Node via ZCODE_NODE_DIST_MIRROR ou mirror npmmirror. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/remoteAssetRelease.ts` | Coleta arquivos tar.gz multiplataforma e publica descriptor JSON com SHA-256 atômico. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/stage.ts` | Monta distribuição zcode-server por plataforma com Node, bundles, dependências, plugins e ferramentas. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/stageArchives.ts` | Empacota tar.gz com permissões POSIX, calcula SHA-256 determinístico e gera componentes. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/stageCli.ts` | CLI de staging: baixa Node, compila agente/ferramentas nativas e invoca stageRelease. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/stageDependencies.ts` | Resolve fechamento de dependências por análise de bundle e filtra nativos node-pty/koffi/keyring. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/stageRemoteAssetsCli.ts` | Orquestra build e staging multiplataforma gerando ativos remotos no diretório mock-cdn. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/packaging/tarCommand.ts` | Seleciona bsdtar do System32 no Windows ou tar padrão em POSIX. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/platform/serviceManager.ts` | Registra, consulta e remove serviços de sistema via launchd, systemd e schtasks. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/agentWiring.ts` | Injeta comando e argumentos do zcode.cjs empacotado para spawn do agente. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/componentCache.ts` | Cache de componentes SHA-256 com extração segura tar/zip e montagem de release. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/immutableRelease.ts` | Promove releases imutáveis verificados por hash e substitui cópias danificadas. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/installationOwnership.ts` | Cria e valida marcador install.json com canonicalServerRoot via hard-link atômico. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/lock.ts` | Lock de data-root em arquivo wx validando ownerToken e identidade anti-zumbi. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/manifest.ts` | Define alvos suportados e schema Zod do manifest.json do runtime. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/paths.ts` | Resolve layout canônico do servidor, endpoint de controle e validação de uninstall. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/releaseDownload.ts` | Baixa catálogos JSON e arquivos com timeout ocioso/global, retries e verificação SHA-256. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/releaseInstaller.ts` | Verifica arquivo, extrai release imutável, grava pending.json, launcher e limpa uninstalled.json. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/releaseManager.ts` | Gerencia ponteiros current/pending, transação de update, proteção de credenciais e poda. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/serviceInstallation.ts` | Remove serviços registrados, aliases de caminho canônico e descritores legados do servidor. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/shutdownWait.ts` | Para o supervisor via controle e aguarda snapshot stopped e liberação do lock. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/stableLauncher.ts` | Gera bin/zcode sh/cmd validando current.json dentro de releases/ antes do exec. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/startupRecovery.ts` | Bloqueia inicialização se uninstalled.json existir e recupera transação de update interrompida. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/statusSnapshot.ts` | Lê status.json detalhando ausência/corrupção e persiste snapshots serializados sob posse do lock. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/uninstallGuard.ts` | Adquire lock exclusivo de desinstalação e remove diretório run preservando server.lock. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/updateCommand.ts` | Executa comandos de update online ou por arquivo com guarda de tarefas. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/updateErrors.ts` | Formata mensagens de erro e falha composta de rollback de atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/updateHandoff.ts` | Reinicia daemon no novo release, valida runtime-identity e faz rollback se divergir. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/updatePreparation.ts` | Prepara atualização online via catálogo ou delta de componentes com função discard. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/runtime/updateReadiness.ts` | Aguarda estado ready ou falha de crash durante aplicação de atualização. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/core.ts` | Inicializa serviços do Core, HTTP/WS, rastreador de tarefas, heartbeat e shutdown gracioso. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/entry.ts` | Entrypoint do processo Core que envia erro fatal via IPC e encerra. | fora do escopo de harness (app separado em `apps/p3`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/hostCapability.ts` | Armazenamento em memória de tickets efêmeros de uso único para /ws/host. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/http.ts` | Servidor HTTP e WebSocket Hono do Core com autenticação e capability de host | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/ingressToken.ts` | Gera e grava atomicamente token aleatório de ingresso com permissão 0600 | fora do escopo de harness (app separado em `apps/p2`) | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/parentDisconnect.ts` | Registra hook de desconexão IPC para Core encerrar recursos se Supervisor morrer | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/proxyStdio.ts` | Ponte raw stdio-TCP entre cliente CLI e socket loopback do daemon | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/serverIdentity.ts` | Resolve identificador de instalação do Core validando propriedade do server root | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/server-core/taskActivityTracker.ts` | Rastreia sessões ativas por workspace via eventos de ciclo de vida e telemetria | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/supervisor/crashBudget.ts` | Controla janela de falhas e backoff exponencial para reinício do processo Core | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/src/supervisor/supervisor.ts` | Orquestra ciclo de vida do daemon Core, lock, heartbeat, crash budget e rollback | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/test/packaging.test.ts` | Testa empacotamento, modos executáveis, dependências nativas, plugins e checksums do zcode-server. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/test/stageRemoteAssetsCli.test.ts` | Testa CLI de preparação de assets remotos, alvos Linux e validação de ZCODE_ENV. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/test/tsupConfig.test.ts` | Testa defines do tsup, bundle ESM real do server-cli e dependência externa Feishu. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/test/verifyRemoteSshTarget.test.ts` | Testa resolução de arquitetura Linux e plataforma Docker para verificação SSH remota. | fora do escopo de harness | fora do escopo de harness |
| `packages/zcode-server-cli/tsup.config.ts` | Configuração tsup ESM Node 22 para empacotar server-cli e server-core com externals | fora do escopo de harness | fora do escopo de harness |
| `scripts/architecture/adopt.mjs` | Registra diretório como módulo managed no YAML, infere requires e gera quatro artefatos | sem equivalente | sem equivalente |
| `scripts/architecture/architecture-check.mjs` | Ponto de entrada CLI para check, report, context, adopt e baseline:update com --changed | `scripts/ci/run-static.sh` | equivalente parcial |
| `scripts/architecture/context.mjs` | Gera pacote Markdown inlineando CONTRACT.md, contract.ts do módulo e contract.ts das dependências | sem equivalente | sem equivalente |
| `scripts/architecture/default-branch.mjs` | Seleciona ref padrão priorizando origin/staging antes de originHead e origin/main | `scripts/ci/changed-files.sh` | equivalente parcial |
| `scripts/architecture/git-base.mjs` | Resolve base de diff git e lista arquivos alterados ou novos com admissão upstream | `scripts/ci/changed-files.sh` | equivalente parcial |
| `scripts/architecture/git-file-names.mjs` | Executa git via spawn com saída NUL em streaming e normaliza datas since | `scripts/ci/changed-files.sh` | equivalente parcial |
| `scripts/architecture/index.mjs` | Motor de checagem arquitetural: camadas, IO, deep-imports, ciclos, fecho reverso e baseline | `scripts`, `scripts/ci/lint` | equivalente parcial |
| `scripts/architecture/policy.mjs` | Carrega architecture-policy.yaml, descobre arquivos, resolve camadas, conta métodos públicos e extrai imports | `scripts`, `scripts/ci/lint` | equivalente parcial |
| `scripts/architecture/report.mjs` | Formata resumo de violações novas e de baseline em texto plano ou Markdown | `scripts/ci/run-static.sh` | equivalente parcial |
| `scripts/architecture/resolver.mjs` | Resolve imports relativos, #imports, tsconfig paths e exports de workspace com fallback dist/src | `scripts` | equivalente parcial |
| `scripts/architecture/session-control-boundary.mjs` | Valida via AST isolamento do núcleo session-control contra globais, Math.random e imports dinâmicos | sem equivalente | sem equivalente |
| `scripts/architecture/upstream-admission.mjs` | Exime arquivos intactos vindos de commits upstream aceitos de regras de novos arquivos | `scripts/ci/changed-files.sh`, `scripts/ci/merge-policy` | equivalente parcial |
| `scripts/architecture/upstream-snapshot.mjs` | Valida manifesto JSON de snapshot upstream contra blob SHA-1 e modo no git | `scripts/ci/lint` | equivalente parcial |
| `scripts/architecture/violations.mjs` | Normaliza violações com fingerprint SHA-256, detecta ciclos de dependência e valida novos arquivos | `scripts/ci/lint` | equivalente parcial |
| `scripts/assert-node-version.mjs` | Script de CI que valida Node.js >= 24 e falha se menor | sem equivalente | sem equivalente |
| `scripts/audit-conversation-session-case-coverage.mjs` | Audita catálogos, matrizes E2E, planilhas de decisão e specs de sessão | sem equivalente | sem equivalente |
| `scripts/audit-zcode-agent-remnants.mjs` | Audita resquicios ACP e de agentes externos no repositorio com catraca opcional | `scripts/ci/lint` | equivalente parcial |
| `scripts/bootstrap-patched-dependencies.mjs` | Limpa pacotes em node_modules listados em pnpm.patchedDependencies antes de reinstalação hoisted | sem equivalente | sem equivalente |
| `scripts/bootstrap.mjs` | Inicializa submodulo, limpa patches pnpm, instala dependencias e executa builds do workspace. | sem equivalente | sem equivalente |
| `scripts/build-desktop-agent-bytecode.mjs` | Compila bundle CLI para bytecode V8 via Electron com artefatos imutaveis por hash | fora do escopo de harness | fora do escopo de harness |
| `scripts/build-desktop-agent-cli.mjs` | Orquestra build e staging do agent CLI e plugins MCP do app desktop Electron | fora do escopo de harness | fora do escopo de harness |
| `scripts/build-native-search-tools.mjs` | Orquestra build multiplataforma de binários nativos de busca e gera metadados do pacote | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/build-time-config.mjs` | Resolve defines de build do desktop para ARMS RUM, telemetria e auto-update | fora do escopo de harness | fora do escopo de harness |
| `scripts/build-windows-runtime-host.mjs` | Script CMake que compila e valida binários PE do runtime-host Windows do desktop | fora do escopo de harness | fora do escopo de harness |
| `scripts/build-zcode.mjs` | Empacota web, server, agente e TUI em tarball com sha256, latest.json e install.sh | `scripts` | equivalente parcial |
| `scripts/builtin-provider-config.mjs` | Resolve ambiente, valida JSON com decoder runtime e copia config de provider embutido. | sem equivalente | sem equivalente |
| `scripts/cdn-preload.sh` | Script Bash de pre-aquecimento e refresh em lote no CDN Aliyun | fora do escopo de harness | fora do escopo de harness |
| `scripts/check-document-libreoffice.mjs` | Verifica igualdade byte a byte de launcher e perfil LibreOffice entre plugins office | sem equivalente | sem equivalente |
| `scripts/check-document-libreoffice.test.ts` | Testa o gate de distribuição dos perfis LibreOffice nos plugins de documentos | sem equivalente | sem equivalente |
| `scripts/check-document-python.mjs` | Valida uso de zcode-python em skills e scripts dos plugins de escritório. | sem equivalente | sem equivalente |
| `scripts/check-document-python.test.ts` | Testes Vitest do gate check-document-python.mjs para plugins de documentos | sem equivalente | sem equivalente |
| `scripts/check-e2e-remote-targets.mjs` | Valida inventário JSON de alvos remotos E2E do desktop contra harness/remote/run-all-remote.sh | fora do escopo de harness | fora do escopo de harness |
| `scripts/check-push-worktree.mjs` | Valida worktree limpo e ref empurrada igual a HEAD em hook pre-push | sem equivalente | sem equivalente |
| `scripts/check-sqlite-schema.ts` | Valida compatibilidade aditiva e baseline SQL de migrações SQLite em CI | sem equivalente | sem equivalente |
| `scripts/check-stale-doc-phrases.mjs` | Verifica frases obsoletas em markdowns de documentacao ativos via regex. | `scripts/ci/lint` | equivalente parcial |
| `scripts/check-workspace-freshness.mjs` | Script Node que bloqueia trabalho em branch desatualizada frente ao remoto ou origin/main | sem equivalente | sem equivalente |
| `scripts/clean.mjs` | Remove diretórios node_modules e dist da raiz e de packages/* com validação. | `scripts` | equivalente parcial |
| `scripts/cli-lint-admission.mjs` | Valida comandos oxlint de pacotes e classifica diagnósticos aceitando max-lines em arquivos intocados. | `scripts/ci/lint` e `scripts/ci/run-static.sh` | equivalente parcial |
| `scripts/compile-desktop-agent-bytecode.cjs` | Compila entrypoint do agente desktop em bytecode V8 sob runtime Electron sem executá-lo | fora do escopo de harness | fora do escopo de harness |
| `scripts/count-lines.sh` | Script bash que lista arquivos TypeScript acima de 400 linhas | `scripts/ci/lint` | equivalente parcial |
| `scripts/create-workspace-hook-trust-uat-fixture.mjs` | Gera e valida fixture UAT de confiança de hooks para ZCode Desktop. | sem equivalente | sem equivalente |
| `scripts/dep-refs.mjs` | CLI Node com ts-morph que lista exports e rastreia referências estáticas | sem equivalente | sem equivalente |
| `scripts/dependency-graph.mjs` | CLI que extrai grafos de dependências entre arquivos em Mermaid, DOT ou JSON | sem equivalente | sem equivalente |
| `scripts/desktop-agent-bytecode-runtime.cjs` | Carregador e validador de bytecode V8 para agente Electron desktop | fora do escopo de harness | fora do escopo de harness |
| `scripts/deterministic-tar-archive.mjs` | Empacotador tar.gz determinístico e hash SHA-256 em Node para diretórios estáticos | `scripts` | equivalente parcial |
| `scripts/dev-desktop-cua-env.mjs` | Resolve ZCODE_CUA_DEV_ROOT para packages/zcode-cua no dev desktop Windows | fora do escopo de harness | fora do escopo de harness |
| `scripts/dev-desktop-env.mjs` | Script de inicialização dev do Electron desktop (@zcode/desktop) e helper CUA | fora do escopo de harness | fora do escopo de harness |
| `scripts/dev-desktop-remote-prod.mjs` | Script dev para desktop Electron com CDN e cache remoto de produção | fora do escopo de harness | fora do escopo de harness |
| `scripts/dev-official-mcp-server.mjs` | Servidor HTTP MCP falso local para testar cabeçalhos oficiais e injeção de falhas | sem equivalente | sem equivalente |
| `scripts/dev-web-remote-control-desktop.mjs` | Script dev que inicia @zcode/desktop com URL de controle remoto web | fora do escopo de harness | fora do escopo de harness |
| `scripts/dev-web-share-env.mjs` | Launcher Vite de desenvolvimento para @zcode/web-share em modo test ou mock | fora do escopo de harness | fora do escopo de harness |
| `scripts/dev/zcode-stdio-tap.mjs` | Proxy dev que captura tráfego JSON-RPC stdio em NDJSON com redação de credenciais | sem equivalente | sem equivalente |
| `scripts/doctor-macos-release-app.sh` | Valida assinatura codesign, Gatekeeper spctl, Mach-O e staple do ZCode.app e CUA Helper. | fora do escopo de harness | fora do escopo de harness |
| `scripts/download-glm.mjs` | Baixa binários multiplataforma do agente GLM para bundled-agents e mock-cdn desktop | fora do escopo de harness | fora do escopo de harness |
| `scripts/download-glm.sh` | Script bash que baixa binário GLM por plataforma para packages/desktop | fora do escopo de harness | fora do escopo de harness |
| `scripts/download-native-search-tools.mjs` | Script CLI que baixa, verifica e cacheia binários pré-compilados de busca nativa | `packages/coding-agent/src/utils/tools-manager.ts` e `scripts/ci/install-tools.sh` | equivalente parcial |
| `scripts/download-ripgrep.mjs` | Script de build para baixar ripgrep pré-compilado para pacotes desktop ou mock-cdn | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/engineering-tests/process.mjs` | Helper de spawn de processos, Git e limpeza de ambiente para testes | sem equivalente | sem equivalente |
| `scripts/engineering-tests/scope.mjs` | Resolve bases Git de escopo worktree ou push para seleção Vitest | `scripts/ci/changed-files.sh` | equivalente parcial |
| `scripts/ensure-native-search-deps.mjs` | Valida SHA-256, gera e publica atomicamente arquivos pré-compilados de busca nativa | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/generate-third-party-notices.mjs` | Gera avisos consolidados de terceiros e inventário JSON com hashes SHA-256 | sem equivalente | sem equivalente |
| `scripts/intranetDefaults.mjs` | Resolve URLs padrão de servidor intranet e dependências internas via variáveis de ambiente | sem equivalente | sem equivalente |
| `scripts/lib/conversation-session-formal-admission-audit.mjs` | Formata erros, contagens e código de saída da auditoria E2E desktop. | fora do escopo de harness | fora do escopo de harness |
| `scripts/lib/conversation-session-formal-admission-contract.mjs` | Valida manifesto formal, política de provedor e identidade dos testes E2E desktop. | fora do escopo de harness | fora do escopo de harness |
| `scripts/lib/conversation-session-formal-admission-ledger.mjs` | Verifica correspondência, ordem e metadados do ledger de requisições contra fixtures E2E. | fora do escopo de harness | fora do escopo de harness |
| `scripts/lib/conversation-session-formal-admission-paths.mjs` | Valida contenção de caminhos, symlinks e descritores de arquivos para fixtures E2E desktop. | fora do escopo de harness | fora do escopo de harness |
| `scripts/lib/conversation-session-formal-admission-utils.mjs` | Utilitários de leitura JSON, acesso a arquivos e diagnósticos da admissão E2E. | fora do escopo de harness | fora do escopo de harness |
| `scripts/lib/conversation-session-formal-admission.mjs` | Inspeciona specs E2E desktop via AST TypeScript e valida manifestos de admissão formal. | fora do escopo de harness | fora do escopo de harness |
| `scripts/lib/retired-app-unit-evidence.mjs` | Audita matrizes de cobertura para exigir prefixo retired em testes App aposentados. | sem equivalente | sem equivalente |
| `scripts/license-identifiers.mjs` | Valida identificadores SPDX permitidos e excecoes legadas de licenca para pacotes npm. | sem equivalente | sem equivalente |
| `scripts/licenses.mjs` | Script de inventário, classificação, geração de avisos e gate de licenças npm | sem equivalente | sem equivalente |
| `scripts/load-endpoint-env.mjs` | Helper que carrega .env e .env.local via parseEnv preservando precedência de env | sem equivalente | sem equivalente |
| `scripts/marketing-executable-lines.mjs` | Mapeia linhas executáveis em código TS via transpilação, Istanbul e source map | sem equivalente | sem equivalente |
| `scripts/marketing-source-map-evidence.mjs` | Valida hash SHA-256 de source maps de marketing e extrai linhas originais mapeadas. | fora do escopo de harness | fora do escopo de harness |
| `scripts/marketing-touch-coverage-audit.mjs` | Audita cobertura de linhas alteradas por dominio usando istanbul e manifesto SHA-256 | `scripts/ci/run-static.sh` | equivalente parcial |
| `scripts/mcp-image-payload-test-server.mjs` | Servidor MCP stdio de teste que gera PNGs com tamanho base64 configurável. | sem equivalente | sem equivalente |
| `scripts/mise-run.mjs` | Wrapper Node para executar comandos com PATH do Node fixado via mise. | sem equivalente | sem equivalente |
| `scripts/mise-toolchain-env.mjs` | Fixa o diretório do runtime Node no início de PATH/Path em subprocessos mise. | sem equivalente | sem equivalente |
| `scripts/multimodal-marker-png.mjs` | Gera PNG bitmap 5x7 sem dependencias para marcadores de testes multimodais | sem equivalente | sem equivalente |
| `scripts/multimodal-marker-png.test.mjs` | Testes node:test de geração PNG grayscale offline e ordem de marcadores tool_result P0 | sem equivalente | sem equivalente |
| `scripts/multimodal-tool-result-p0.mjs` | Script de sonda HTTP ao vivo para blocos tool_result multimodais na API Anthropic | `packages/ai` | equivalente parcial |
| `scripts/native-binary-archs.mjs` | Parser de cabeçalhos Mach-O e PE para detectar arquiteturas x64 e arm64 em binários | sem equivalente | sem equivalente |
| `scripts/native-search-tools-bundle-meta.mjs` | Lê, valida SHA-256 e grava metadados .bundle-meta.json de binários nativos de busca | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/native-search-tools-config.mjs` | Configura versões, digests SHA-256 e planos de download/build para `bfs`, `ugrep` e `ripgrep`. | `packages/coding-agent/src/utils/tools-manager.ts`, `scripts/ci/install-tools.sh` | equivalente parcial |
| `scripts/native-search-tools-process.mjs` | Helpers de processo spawnSync e download com SHA-256 para ferramentas nativas | `scripts/ci/install-tools.sh`, `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/native-search-tools-unix.mjs` | Compila bfs, ugrep e seis bibliotecas estáticas para binários de busca Unix. | sem equivalente | sem equivalente |
| `scripts/native-search-tools-verify.mjs` | Verifica cabeçalhos, dependências dinâmicas, ABI e contratos CLI de binários nativos de busca. | sem equivalente | sem equivalente |
| `scripts/native-search-tools-windows-pe.mjs` | Analisa cabeçalhos PE e valida ausência de DLLs dinâmicas em binários Windows. | sem equivalente | sem equivalente |
| `scripts/native-search-tools-windows.mjs` | Script de build MSVC/CMake do binário ugrep.exe para Windows x64/arm64 | sem equivalente | sem equivalente |
| `scripts/package-native-search-tools.mjs` | Empacota binários nativos de busca em arquivos .zip ou .tar.gz determinísticos para distribuição. | sem equivalente | sem equivalente |
| `scripts/prebuilt-binary-download.mjs` | Script de download, verificação SHA-256 e extração de binários pré-compilados. | `packages/coding-agent/src/utils/tools-manager.ts`, `scripts/ci/install-tools.sh` | equivalente parcial |
| `scripts/prebuilt-binary-extract.mjs` | Extrai binários pré-compilados com checagem SHA-256, validação e limpeza segura. | `scripts/ci/install-tools.sh`, `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/preinstalled-tools/catalog.test.ts` | Testes do catálogo de ferramentas pré-instaladas do app desktop e resolução de URLs. | fora do escopo de harness | fora do escopo de harness |
| `scripts/prepare-native-search-tools.mjs` | Prepara binários nativos de busca via espelho ou arquivos locais com validação SHA-256 | `packages/coding-agent/src/utils/tools-manager.ts` | equivalente parcial |
| `scripts/release-it/changelog-writer.mjs` | Configura writer de changelog via Conventional Commits com bullets do corpo | `.nycode/prompts/cl.md`, `scripts` e `scripts/ci/release` | equivalente parcial |
| `scripts/release-it/release-it-dry-run-wrapper.mjs` | Silencia console.log e importa CLI do release-it para dry-run | sem equivalente | sem equivalente |
| `scripts/release-it/task-status-printer.mjs` | Imprime status de tarefas de release via spinner ora em stderr | sem equivalente | sem equivalente |
| `scripts/remote-native-search-tools-config.mjs` | Configura plano pré-compilado do ripgrep (rg13 macOS, rg14 Linux) para alvos remotos | sem equivalente | sem equivalente |
| `scripts/restore-sqlite-migration.ts` | Script CLI para restaurar e verificar backup SQLite via sqliteMigrations.restore. | sem equivalente | sem equivalente |
| `scripts/run-affected-engineering-tests.mjs` | Seleciona e executa testes Vitest afetados do projeto engineering via escopo Git | sem equivalente | sem equivalente |
| `scripts/run-cli-lint.mjs` | Executa oxlint nos pacotes CLI e aceita diagnósticos max-lines de upstream intacto | `scripts/ci/run-static.sh`, `scripts/ci/lint` | equivalente parcial |
| `scripts/spawn-command.mjs` | Helper de spawnSync para scripts com tratamento de shims e aspas no Windows | `scripts`, `packages/coding-agent/src/utils/child-process.ts` | equivalente parcial |
| `scripts/sqlite-schema-contract.mjs` | Script Node para dump DDL e verificação aditiva de contratos de schema SQLite | sem equivalente | sem equivalente |
| `scripts/stage-credential-keyring.mjs` | Copia @napi-rs/keyring e pacote nativo da plataforma alvo para empacotamento. | sem equivalente | sem equivalente |
| `scripts/stage-dev-cua-plugin-runtime.mjs` | Prepara assets Sharp do desktop no plugin CUA em modo dev | fora do escopo de harness | fora do escopo de harness |
| `scripts/test-desktop-e2e-container.sh` | Script Docker para rodar testes E2E Electron/WebdriverIO do desktop com replay ou captura. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test-native-search-tools-e2e.mjs` | Script E2E que valida binários nativos de busca e integração embutida no bash | sem equivalente | sem equivalente |
| `scripts/test-sea-runtime-tools-e2e.mjs` | Teste E2E de extração e cache por hash de ferramentas nativas no SEA | sem equivalente | sem equivalente |
| `scripts/test-web-app-gateway-reset.mjs` | Teste de fumaça do gateway web-app Docker para /healthz e reset TCP/WS. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/affected-engineering-test-cli.test.mjs` | Testa CLI de seleção de testes afetados via Vitest e hook pre-push. | sem equivalente | sem equivalente |
| `scripts/test/architecture-default-branch.test.mjs` | Testa preferência por origin/staging ao selecionar branch base de arquitetura. | `scripts/ci/changed-files.sh` | equivalente parcial |
| `scripts/test/architecture-governance-review.test.mjs` | Testa resolução de aliases, camadas, arquivos novos e baseline arquitetural. | `scripts/ci/lint` | equivalente parcial |
| `scripts/test/architecture-governance.test.mjs` | Testa regras arquiteturais de ciclos, deep-import, baseline e exceções expiradas. | `scripts/ci/lint` | equivalente parcial |
| `scripts/test/architecture-upstream-admission.test.mjs` | Testa admissão de commits upstream intactos no rastreio de novos arquivos. | `scripts/ci/changed-files.sh` | equivalente parcial |
| `scripts/test/arms-patch-install-contract.test.mjs` | Verifica contrato do patch de @arms/rum-electron 0.0.3 e blob instalado. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/audit-conversation-session-json-out.test.mjs` | Testa saída JSON do auditor de cobertura E2E de sessão de conversa. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/bootstrap-patched-dependencies.test.mjs` | Testa limpeza de dependências patcheadas hoisted antes da instalação pnpm. | sem equivalente | sem equivalente |
| `scripts/test/build-time-config.test.mjs` | Testa resolução e injeção em build de telemetria ARMS e auto-update. | sem equivalente | sem equivalente |
| `scripts/test/cli-lint-admission.test.mjs` | Testa admissão de max-lines em arquivos upstream intactos no lint CLI. | `scripts/ci/lint` | equivalente parcial |
| `scripts/test/cli-release.test.mjs` | Testa fluxo isolado de bump de versão do CLI via release-it. | `scripts` | equivalente parcial |
| `scripts/test/cli-test-environment.test.mjs` | Verifica variáveis de ambiente Turbo e pretest de mapeamento de modelos. | sem equivalente | sem equivalente |
| `scripts/test/conversation-session-formal-admission-audit.test.mjs` | Testa integração da admissão formal no auditor de cobertura E2E desktop. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/conversation-session-formal-admission-review-2.test.mjs` | Testa symlinks, política external-live e wrappers AST na admissão formal E2E. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/conversation-session-formal-admission-review.test.mjs` | Testa AST, path traversal, descritores runtime e ledger na admissão E2E. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/conversation-session-formal-admission.test.mjs` | Testa validação de manifests, fixtures e contratos na admissão formal E2E. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/e2e-remote-targets-check.test.mjs` | Testa consistência entre fila remota e inventário de specs E2E desktop. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/git-product-invocation.test.ts` | Testa bloqueio de diff.external, textconv e core.fsmonitor em chamadas git. | sem equivalente | sem equivalente |
| `scripts/test/installer-process-helper.test.mjs` | Testa helper nativo Windows C++ que encerra processos do instalador desktop. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/license-identifiers.test.mjs` | Testa lista de licenças SPDX permitidas e pacotes legados revisados. | sem equivalente | sem equivalente |
| `scripts/test/marketing-executable-lines.test.mjs` | Testa extração AST de linhas executáveis TS/TSX para auditoria de cobertura. | sem equivalente | sem equivalente |
| `scripts/test/marketing-source-map-evidence.test.mjs` | Testa verificação por hash de source-maps gerados para evidência de cobertura. | sem equivalente | sem equivalente |
| `scripts/test/marketing-touch-coverage-audit.test.mjs` | Testa auditoria de cobertura de linhas tocadas por domínio em relatórios. | sem equivalente | sem equivalente |
| `scripts/test/pre-push-worktree.test.mjs` | Testa bloqueio de worktree sujo, refs inválidos e tags no pre-push. | sem equivalente | sem equivalente |
| `scripts/test/react-hooks-lint.test.mjs` | Testa regras rules-of-hooks e exhaustive-deps do oxlint na UI React. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/retired-app-unit-evidence.test.mjs` | Testa bloqueio de evidência unitária aposentada do desktop em matrizes. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/session-control-boundary.test.mjs` | Testa isolamento puro do núcleo session-control contra IO, globais e imports. | sem equivalente | sem equivalente |
| `scripts/test/source-size-policy.test.mjs` | Testa limite de 800 linhas no oxlint com rebaixamento para legados. | `scripts/ci/lint` | equivalente direto |
| `scripts/test/sqlite-schema-contract.test.mjs` | Testa contrato aditivo de migração SQLite preservando chaves, índices e restrições. | sem equivalente | sem equivalente |
| `scripts/test/third-party-npm-platform.test.mjs` | Testa filtragem de pacotes de plataforma no lockfile pnpm e snapshot. | `scripts` | equivalente parcial |
| `scripts/test/verify-electron-builder-binaries-mirror.test.mjs` | Testa verificação HTTP e SHA-256 de espelho do electron-builder para macOS. | fora do escopo de harness | fora do escopo de harness |
| `scripts/test/windows-runtime-host-build.test.mjs` | Testa argumentos CMake e validação de cabeçalho PE do runtime Windows. | fora do escopo de harness | fora do escopo de harness |
| `scripts/third-party-notices.mjs` | Valida SHA-256 de licenças e empacota avisos de terceiros em builds e artefatos | sem equivalente | sem equivalente |
| `scripts/third-party-notices.test.mjs` | Testes unitários de empacotamento e verificação SHA-256 de avisos legais de terceiros | sem equivalente | sem equivalente |
| `scripts/third-party-npm.mjs` | Coleta avisos/licenças npm de produção no workspace pnpm e valida integridade contra overrides. | sem equivalente | sem equivalente |
| `scripts/verify-electron-builder-binaries-mirror.mjs` | Script de pré-verificação GET e SHA-256 de espelho de binários macOS do electron-builder. | fora do escopo de harness | fora do escopo de harness |
| `scripts/verify-project-upgrade.mts` | Script de verificação upgrade/downgrade/reupgrade entre SqliteSessionStore, TaskIndexRepo e createTaskFacts | sem equivalente | sem equivalente |
| `scripts/windows-runtime-host/acceptance.cpp` | Harness C++ Win32/Wine de aceitação para ciclo de vida de Job Objects. | sem equivalente | sem equivalente |
| `scripts/windows-runtime-host/host-acceptance.cjs` | Harness Node.js de aceitação do adapter e logs estruturados do runtime host. | sem equivalente | sem equivalente |
| `scripts/windows-runtime-host/installer-process-fixture.cpp` | Fixture C++ Win32 que simula ACLs restritas e logs travados no instalador. | fora do escopo de harness | fora do escopo de harness |
| `scripts/windows-runtime-host/installer-process-helper.cpp` | Utilitário C++ de instalador Windows para encerrar processos antes da atualização. | fora do escopo de harness | fora do escopo de harness |
| `scripts/windows-runtime-host/main.cpp` | Supervisor C++ Win32 que isola processo CLI em Job Object via pipe. | `packages/env` | equivalente parcial |
| `scripts/zcode-distribution-smoke.mjs` | Smoke test isolado de distribuição tar.gz validando CLI, TUI via PTY e servidor web. | `scripts` | equivalente parcial |
| `scripts/zcode-distribution.test.mjs` | Testes unitários do empacotamento, runner CLI/--web, instalador shell e prebuilds node-pty. | `scripts` | equivalente parcial |
| `scripts/zcode-distribution/assets.mjs` | Copia assets TUI SEA, dependências Node do servidor e prebuilds node-pty na distribuição. | `scripts` | equivalente parcial |
| `scripts/zcode-distribution/installer.mjs` | Gera script shell que baixa tarball latest.json, extrai runtime e cria shim CLI. | sem equivalente | sem equivalente |
| `scripts/zcode-distribution/runner.mjs` | Wrapper CLI que inicia servidor web Hono com token ou delega ao agente. | `packages/coding-agent/src/main.ts` e `apps/p2` | equivalente parcial |
| `vitest.config.ts` | Configuração raiz do Vitest com aliases, stubs ARMS, silent passed-only e projeto engineering. | `vitest.base.ts`, `packages/coding-agent` | equivalente parcial |
| `vitest.setup.ts` | Setup Vitest que ajusta tar no Windows, git CRLF/LF, ZCODE_DATA_BASE_DIR e os.homedir. | `test.sh`, `packages/coding-agent` | equivalente parcial |
