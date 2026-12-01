# Inventário `dsh`: `packages-lsp`

Total: **28** arquivos (5963 linhas; `codigo`: 13, `teste`: 15, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/lsp/lsp-stdio/src/abort.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [51L] Auxiliares abortError (L14-22), throwIfAborted (L28-30) e abortable (L39-51) para cancelamento com classificação de timeout. |
| `packages/lsp/lsp-stdio/src/connection.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [375L] Classe LspConnection (L75-353) gerenciando transporte JSON-RPC stdio via ctx.subprocess, tail de stderr e falhas fatais. |
| `packages/lsp/lsp-stdio/src/framing.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [116L] Codec encodeMessage (L21-25) e MessageDecoder (L32-96) para framing Content-Length com limites de cabeçalho e corpo. |
| `packages/lsp/lsp-stdio/src/host.ts` | codigo | `packages/coding-agent/src/extensions/lsp/_shared/paths.ts` | [140L] Funções canonicalizeWorkspace (L36-66) e readHostSource (L82-131) para contenção de workspace e leitura UTF-8 limitada via ctx.fs. |
| `packages/lsp/lsp-stdio/src/index.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [394L] Plugin Cordis apply (L142-202) e LocalLspProvider (L233-394) com pool por workspace, fila serializada e retry de transporte. |
| `packages/lsp/lsp-stdio/src/instance.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [349L] Classe LspInstance (L46-320) com handshake initialize, ciclo transiente didOpen/query/didClose, $/cancelRequest e teardown escalonado. |
| `packages/lsp/lsp-stdio/src/protocol.ts` | codigo | `packages/coding-agent/src/extensions/lsp/` | [75L] Interfaces de fio LSP (WirePosition L10-14 a WireServerCapabilities L68-75) usadas pelo tradutor do host local. |
| `packages/lsp/lsp-stdio/src/translate.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [257L] Tradutores puros (negotiatePositionEncoding L97-103, normalizeLocations L167-188, normalizeHover L205-216) entre payloads LSP e o seam. |
| `packages/lsp/lsp-stdio/tests/built-lib.e2e.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [80L] Teste E2E em Node puro importando artefatos compilados. |
| `packages/lsp/lsp-stdio/tests/connection.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [335L] Testes unitários de LspConnection, framing, stdin e stderr. |
| `packages/lsp/lsp-stdio/tests/fixture-server.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [200L] Servidor LSP falso configurável por variáveis de ambiente. |
| `packages/lsp/lsp-stdio/tests/framing.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [82L] Testes unitários de codificação e decodificação Content-Length. |
| `packages/lsp/lsp-stdio/tests/host.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [237L] Testes de contenção de workspace, symlinks e leitura limitada. |
| `packages/lsp/lsp-stdio/tests/instance.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [463L] Testes de ciclo LspInstance, cancelamento e escalonamento SIGKILL. |
| `packages/lsp/lsp-stdio/tests/lifecycle.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [691L] Testes de integração de pool, fila, descarte e recuperação. |
| `packages/lsp/lsp-stdio/tests/provider.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [291L] Testes de resolução de executáveis, validação e rollback. |
| `packages/lsp/lsp-stdio/tests/translate.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [177L] Testes unitários de normalização de localizações, hover e capacidades. |
| `packages/lsp/lsp-stdio/tests/typescript-server.e2e.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [118L] Teste E2E real com typescript-language-server nas quatro operações. |
| `packages/lsp/lsp/src/brand.ts` | codigo | `packages/coding-agent/src/extensions/lsp/` | [21L] Define o tipo nominal LspProviderId L11 e sua fabrica L19-L21 para registro de provedores LSP. |
| `packages/lsp/lsp/src/index.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [169L] Servico Cordis Lsp L93-L161 com registerProvider atomico por extensao finalExtension L71-L78 e query read-only. |
| `packages/lsp/lsp/src/types.ts` | codigo | `packages/coding-agent/src/extensions/lsp/_shared/types.ts` | [130L] Contratos fechados LspOperation L17, LspQueryRequest L38-L47, LspQueryResult L85-L88 e LspService L113-L130. |
| `packages/lsp/lsp/tests/lsp.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/index.ts` | [188L] Testes unitarios de registro atomico, roteamento por extensao e HMR |
| `packages/lsp/tool-lsp/src/index.ts` | codigo | `packages/coding-agent/src/extensions/lsp/index.ts` | [246L] Plugin apply (L96-232) registrando a tool lsp e a seção tool:lsp com coordenadas 1-based, schema de saída e timeout. |
| `packages/lsp/tool-lsp/src/render.ts` | codigo | `packages/coding-agent/src/extensions/lsp/_shared/output.ts` | [193L] Formatadores parseLspArgs (L48-61), formatLocations (L87-111), formatHover (L119-122) e renderUri (L140-166) com limites e relativização. |
| `packages/lsp/tool-lsp/tests/integration.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [120L] Testes de integração da tool lsp com servidor stdio. |
| `packages/lsp/tool-lsp/tests/load-path.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [24L] Guarda de formato namespace do plugin no Cordis Loader. |
| `packages/lsp/tool-lsp/tests/render.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [172L] Testes de parseLspArgs, renderUri, truncamento e apresentação UI. |
| `packages/lsp/tool-lsp/tests/tool-lsp.spec.ts` | teste | `packages/coding-agent/src/extensions/lsp/` | [269L] Testes unitários da tool lsp sobre provider stub. |
