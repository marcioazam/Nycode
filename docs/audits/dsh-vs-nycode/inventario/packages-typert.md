# Inventário `dsh`: `packages-typert`

Total: **60** arquivos (21322 linhas; `codigo`: 26, `teste`: 32, `gerado`: 2; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/typert/generator/src/analyzer.ts` | codigo | `packages/chord/src/` | [3471L] Extrai TypeNodeModel (convertType L2471-2606), referencias cross-face/external (targetForReference L2623-2704), auto-anotacoes em modo write (requiredType L2437-2451) e rejeita leituras de build (rejectBuildOutputLoads L3415-3456) na porcao L2248-3471. |
| `packages/typert/generator/src/artifact-files.ts` | codigo | `packages/chord/src/` | [59L] Grava artefatos typert.&lt;face&gt; e typert.remote-client em &lt;package&gt;/lib via writePackageArtifacts (L29-46) e writeWorkspaceArtifacts (L57-59), removendo remotos obsoletos. |
| `packages/typert/generator/src/build-output-guard.ts` | codigo | `packages/chord/src/` | [225L] Detecta carregamentos de outputs em lib/ (findBuildOutputLoads L45-68) e imports de workspace nao resolvidos (findUnresolvedWorkspaceImports L92-117) via BuildOutputClassifier (L151-225). |
| `packages/typert/generator/src/cordis-catalog.ts` | codigo | `packages/durable/src/codemode/describe.ts` | [1069L] Valida JSDoc/@mode/type-links de Context e Events em CordisCatalogProjector (L139-361), gera catalogo estatico runtime (renderRuntimeApi L672-917) e secoes Markdown (renderPageRegion L1015-1037). |
| `packages/typert/generator/src/emitter.ts` | codigo | `packages/chord/src/contracts/snapshot.ts` | [1234L] Emite JS/d.ts/d.ts.map de pacotes e remotos em FaceModelEmitter (L91-530), encoders binarios Uint8Array em ResultEncoderEmitter (L593-676) e schemas Zod lazy em SchemaEmitter (L705-1085). |
| `packages/typert/generator/src/index.ts` | codigo | `packages/chord/src/` | [17L] Barrel publico reexportando analyzer, emitter, catalog, renderer, workspace e model. |
| `packages/typert/generator/src/model.ts` | codigo | `packages/chord/src/` | [447L] Define o IR independente de compilador TypeGraph/FaceModel/PackageModel/InvocationModel/TypeNodeModel (L65-398) e o traversedor childTypeNodeIds (L405-438). |
| `packages/typert/generator/src/renderer.ts` | codigo | `packages/codemode/src/declarations.ts` | [365L] Renderiza expressoes TS, assinaturas, membros e declaracoes a partir de TypeGraph e calcula fechos transitivos em TypeGraphRenderer (L27-340). |
| `packages/typert/generator/src/tool-schema.ts` | codigo | `packages/chord/src/contracts/snapshot.ts` | [152L] Projeta nos TypeGraph no subconjunto JSON Schema de ferramentas em projectToolSchema (L34-131), falhando com ToolSchemaError (L7-9) se nao houver discriminador disjunto (disjoint L138-152). |
| `packages/typert/generator/src/tsdown-plugin.ts` | codigo | `packages/chord/src/node/plugins/build.ts` | [279L] Plugin tsdown/rolldown baixando decorators TS via ts.transpileModule (decoratorPlugin L65-91) e orquestrando geracao em Worker Thread (typertPlugin L98-156, generateInWorker L162-194). |
| `packages/typert/generator/src/worker.ts` | codigo | `packages/chord/src/` | [66L] Entrypoint de Worker Thread validando WorkspaceWorkerRequest (parseRequest L28-47) e executando generateContributors em respond (L49-63). |
| `packages/typert/generator/src/workspace.ts` | codigo | `packages/chord/src/` | [214L] Descobre e emite contribuintes Typert validando exports/files em WorkspaceTypertGenerator (L39-176), findWorkspaceRoot (L187-195) e hasTypertExport (L203-208). |
| `packages/typert/generator/tests/.generated-model-O7FJNT/host.mjs` | gerado | `packages/chord/src/` | [310L; gerado — excluído da análise] RPC tipado / runtime de objetos remoto |
| `packages/typert/generator/tests/.generated-model-qwn8sk/host.mjs` | gerado | `packages/chord/src/` | [310L; gerado — excluído da análise] RPC tipado / runtime de objetos remoto |
| `packages/typert/generator/tests/cordis-catalog-contract.spec.ts` | teste | `packages/chord/src/` | [343L] Testes unitarios (skipped) de validacao JSDoc/mode do catalogo Cordis. |
| `packages/typert/generator/tests/cordis-catalog.spec.ts` | teste | `packages/chord/src/` | [137L] Testes de snapshot byte-a-byte do catalogo Cordis e runtime API. |
| `packages/typert/generator/tests/fixtures/remote-model/packages/domain/src/index.ts` | teste | `packages/chord/src/` | [19L] Fixture de dominio declarando TypertLookupMap e TypertContextMap para Agent. |
| `packages/typert/generator/tests/fixtures/remote-model/packages/domain/src/types.ts` | teste | `packages/chord/src/` | [2L] Fixture definindo tipo AgentId usado em lookup/context remoto. |
| `packages/typert/generator/tests/fixtures/remote-model/packages/remote/src/index.ts` | teste | `packages/chord/src/` | [39L] Fixture de servico remoto com decorators Remote e RemoteScope. |
| `packages/typert/generator/tests/fixtures/remote-model/packages/remote/src/types.ts` | teste | `packages/chord/src/` | [20L] Fixture definindo interfaces de request e result para metodos remotos. |
| `packages/typert/generator/tests/fixtures/remote-model/typert-protocol.d.ts` | teste | `packages/chord/src/` | [156L] Fixture de declaracoes de tipos do protocolo Typert para testes. |
| `packages/typert/generator/tests/fixtures/type-model/cordis.d.ts` | teste | `packages/chord/src/` | [7L] Fixture de declaracoes minimas de modulo Cordis para testes. |
| `packages/typert/generator/tests/fixtures/type-model/packages/client/src/index.ts` | teste | `packages/chord/src/` | [39L] Fixture de pacote client referenciando tipos cross-face do host. |
| `packages/typert/generator/tests/fixtures/type-model/packages/host/src/index.ts` | teste | `packages/chord/src/` | [147L] Fixture de pacote host com servicos Cordis, eventos e objetos. |
| `packages/typert/generator/tests/fixtures/type-model/packages/host/src/models.ts` | teste | `packages/chord/src/` | [160L] Fixture com todas as variantes de sintaxe TypeNode e generics. |
| `packages/typert/generator/tests/fixtures/type-model/packages/write/src/index.ts` | teste | `packages/chord/src/` | [18L] Fixture para testar modo write de insercao automatica de anotacoes. |
| `packages/typert/generator/tests/remote-metadata.spec.ts` | teste | `packages/chord/src/` | [970L] Testes de metadados, codecs strict/normal, JSON Schema e binary Remote. |
| `packages/typert/generator/tests/remote-model.spec.ts` | teste | `packages/chord/src/` | [1189L] Testes de análise Remote, validação dual-face e source-map (L750-1189). |
| `packages/typert/generator/tests/remote-module.ts` | teste | `packages/chord/src/` | [22L] Helper transpila remote-info.ts e avalia módulo gerado. |
| `packages/typert/generator/tests/renderer.spec.ts` | teste | `packages/chord/src/` | [198L] Testes unitários de TypeGraphRenderer e childTypeNodeIds. |
| `packages/typert/generator/tests/schema-emitter.spec.ts` | teste | `packages/chord/src/` | [974L] Testes da matriz de projeção Zod em FaceModelEmitter. |
| `packages/typert/generator/tests/tools-catalog.spec.ts` | teste | `packages/chord/src/` | [82L] Teste de round-trip do catálogo tools via TypertRegistry. |
| `packages/typert/generator/tests/tsdown-plugin-worker.spec.ts` | teste | `packages/chord/src/` | [49L] Teste de worker thread real em typertPlugin. |
| `packages/typert/generator/tests/tsdown-plugin.spec.ts` | teste | `packages/chord/src/` | [407L] Testes do plugin tsdown, decoratorPlugin e worker mocks. |
| `packages/typert/generator/tests/type-model-workspace.ts` | teste | `packages/chord/src/` | [317L] Filesystem e ts.sys em memória para testes do analisador. |
| `packages/typert/generator/tests/type-model.spec.ts` | teste | `packages/chord/src/` | [1752L] Testes de WorkspaceAnalyzer, TypeGraphRenderer e FaceModelEmitter. |
| `packages/typert/loader/src/index.ts` | codigo | `packages/chord/src/node/plugins/plugins.ts` | [507L] Plugin Cordis typert-loader: validateTypertManifest (L90-209) e apply (L390-502) descobrem e registram ./typert. |
| `packages/typert/loader/tests/lazy-info.spec.ts` | teste | `packages/chord/src/data/args.ts` | [35L] Teste garante que validateTypertManifest não dispara getters preguiçosos. |
| `packages/typert/loader/tests/loader.spec.ts` | teste | `packages/chord/src/node/plugins/plugins.ts` | [814L] Testes de integração com Cordis Loader e validação de manifestos. |
| `packages/typert/protocol/src/index.ts` | codigo | `packages/chord/src/contracts/declare.ts` | [488L] Decorators @Remote/@RemoteScope, TypertRemoteService e bindTypertRemote (L236-476) gravam descritor no protótipo. |
| `packages/typert/protocol/src/json-value.ts` | codigo | `packages/chord/src/json.ts` | [53L] isRemoteJsonValue e isRemoteUplinkItem (L12-53) validam JSON lossless sem -0 ou ciclos. |
| `packages/typert/protocol/src/owned-value.ts` | codigo | `packages/chord/src/host/ctx.ts` | [39L] typertOwnedValue e isTypertOwnedValue (L18-39) encapsulam limpeza idempotente via Symbol.for e Disposable. |
| `packages/typert/protocol/src/principal.ts` | codigo | `packages/chord/src/data/principal.ts` | [17L] principalOf (L14-17) extrai principal não-owner de RemoteInvocation para log durável. |
| `packages/typert/protocol/src/remote-access.ts` | codigo | `packages/chord/src/host/admission.ts` | [38L] Define RemoteAccessResource e RemoteAccessResourceKind (L20-38) para ACL por recurso. |
| `packages/typert/protocol/src/remote-error.ts` | codigo | `packages/chord/src/data/errors.ts` | [51L] RemoteError e remoteErrorOf (L15-51) usam marcador estrutural isDSHRemoteError entre realms. |
| `packages/typert/protocol/src/remote-info.ts` | codigo | `packages/chord/src/data/args.ts` | [161L] createTypertRemoteInfo e isTypertRemoteMethod (L28-94) montam parsers Zod e JSON Schema sob demanda. |
| `packages/typert/protocol/src/types.ts` | codigo | `packages/chord/src/contracts/contract.ts` | [957L] Contratos TypeScript de RPC, lookup, contexto, streams, recursos e registros Typert (L18-957). |
| `packages/typert/protocol/tests/built-runtime.e2e.ts` | teste | `packages/chord/src/host/ctx.ts` | [61L] Teste e2e verifica entrada compilada sem Zod e acesso ctx.invocation. |
| `packages/typert/protocol/tests/fixtures/source-launch.ts` | teste | `packages/chord/src/contracts/declare.ts` | [32L] Fixture tsx executa decorators @Remote e @RemoteScope. |
| `packages/typert/protocol/tests/owned-value.spec.ts` | teste | `packages/chord/src/host/ctx.ts` | [27L] Testes unitários de TypertOwnedValue e marcador cross-bundle. |
| `packages/typert/protocol/tests/protocol.spec.ts` | teste | `packages/chord/src/contracts/declare.ts` | [500L] Testes de decorators Remote, protótipo e tipagem de eventos Cordis. |
| `packages/typert/protocol/tests/remote-access.spec.ts` | teste | `packages/chord/src/` | [267L] Testes de RemoteAccessResource, @Remote e @RemoteScope em protocol (L66-267). |
| `packages/typert/protocol/tests/remote-error.spec.ts` | teste | `packages/chord/src/` | [20L] Testes unitarios de RemoteError e remoteErrorOf (L5-19). |
| `packages/typert/protocol/tests/remote-info.spec.ts` | teste | `packages/chord/src/` | [230L] Testes de createTypertRemoteInfo, invoke, uplink e Zod (L21-229). |
| `packages/typert/registry/src/client/index.ts` | codigo | `packages/chord/src/host/facet.ts` | [15L] Plugin raiz client Cordis que injeta e registra TypertRegistry no startup (L7-15). |
| `packages/typert/registry/src/index.ts` | codigo | `packages/chord/src/registries/registry.ts` | [27L] Reexporta modulo principal do registro e aumenta TypertRegistryContract com servico typert e faces (L14-27). |
| `packages/typert/registry/src/service.ts` | codigo | `packages/chord/src/registries/record.ts` | [817L] Implementa Service typert (TypertRegistry, L508-701) com stores atomicos (L87-501), validacao Zod e materializeSchema (L710-814). |
| `packages/typert/registry/src/types.ts` | codigo | `packages/chord/src/contracts/contract.ts` | [118L] Define modelos TypertFace, TypertServiceModel, EventModel, ObjectModel, PackageModel, TypertContribution e Records (L11-106). |
| `packages/typert/registry/tests/typert.spec.ts` | teste | `packages/chord/src/` | [780L] Suite Vitest do TypertRegistry: rollback, lookups, scopes e validacao (L112-780). |
| `packages/typert/registry/tsdown.config.ts` | codigo | `packages/chord/src/` | [3L] Configuracao tsdown clientBundle com dualClient para registry (L1-3). |
