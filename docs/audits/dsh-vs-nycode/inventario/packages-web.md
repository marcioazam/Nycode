# Inventário `dsh`: `packages-web`

Total: **43** arquivos (10791 linhas; `codigo`: 18, `teste`: 25, `gerado`: 0; `sem equivalente`: 22).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/web/tool-web/src/fetch.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [518L] Registra web\_fetch em applyWebFetchTool (L449-518) com Turndown/GFM, guarda de profundidade exceedsConversionDepth (L156-223) e memo renderCache (L318). |
| `packages/web/tool-web/src/index.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [103L] Plugin Cordis tool-web (apply L89-103) que valida Config positivo-inteiro e registra web\_search e web\_fetch. |
| `packages/web/tool-web/src/search.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [421L] Registra web\_search em applyWebSearchTool (L347-421) com mergeSearchResults round-robin (L295-329) e metadados WebSearchMeta para UI. |
| `packages/web/tool-web/src/trust.ts` | codigo | `packages/coding-agent/src/extensions/hooks/internal/core-notes.ts` | [7L] Define constante EXTERNAL\_WEB\_CONTENT\_NOTICE (L7) marcando conteúdo web como dado não confiável. |
| `packages/web/tool-web/src/turndown-plugin-gfm.d.ts` | codigo | `packages/coding-agent/src/extensions/web/` | [12L] Declaração de tipo ambiente para plugin GFM do Turndown (L1-12). |
| `packages/web/tool-web/tests/integration.spec.ts` | teste | `packages/coding-agent/src/extensions/web/index.ts` | [211L] Testes de integração de web\_fetch HTTP, busca DeepSeek e TOOL\_TIMEOUT. |
| `packages/web/tool-web/tests/load-path.spec.ts` | teste | `packages/coding-agent/src/extensions/web/` | [45L] Guarda de carregamento Cordis sem export default via unwrapExports. |
| `packages/web/tool-web/tests/spill.spec.ts` | teste | `packages/coding-agent/src/core/tools/output-accumulator.ts` | [115L] Teste de integração de spill automático em web\_fetch via spill-policy. |
| `packages/web/tool-web/tests/tool-web.spec.ts` | teste | `packages/coding-agent/src/extensions/web/index.ts` | [1371L] Suite de formatação, limites, admissão por rota e apresentação de tool-web. |
| `packages/web/web-deepseek-api/src/fetch.ts` | codigo | `sem equivalente` | [60L] Implementa DeepSeekFetchApiProvider (L28-60) enviando URL ao endpoint DeepSeek /fetch e retornando texto. |
| `packages/web/web-deepseek-api/src/index.ts` | codigo | `sem equivalente` | [344L] Plugin Cordis web-deepseek-api (apply L158-191) que resolve billing/rotas em resolveTarget (L204-238) via deepseekAuth. |
| `packages/web/web-deepseek-api/src/search.ts` | codigo | `sem equivalente` | [167L] Implementa DeepSeekSearchApiProvider (L70-135) com rate limit waitForRequestSlot (L119-134), ori\_question e mapSearchResponse (L48-64). |
| `packages/web/web-deepseek-api/src/transport.ts` | codigo | `sem equivalente` | [372L] Transporte HTTP POST em dispatchDeepSeekWeb (L117-209) com redirect:'error', revogação de credencial e invalidação 401. |
| `packages/web/web-deepseek-api/tests/composition.spec.ts` | teste | `sem equivalente` | [202L] Testes de composição Loader com rotas DeepSeek e billing. |
| `packages/web/web-deepseek-api/tests/credential-resolution.spec.ts` | teste | `sem equivalente` | [767L] Testes de resolução de credencial, billing auto/account/api-key e diagnósticos. |
| `packages/web/web-deepseek-api/tests/credentials.spec.ts` | teste | `sem equivalente` | [107L] Testes de resolução dinâmica via Credentials e launch environment. |
| `packages/web/web-deepseek-api/tests/egress.spec.ts` | teste | `sem equivalente` | [42L] Teste de egresso do Search API através de proxy HTTP. |
| `packages/web/web-deepseek-api/tests/fetch.spec.ts` | teste | `sem equivalente` | [79L] Testes unitários de DeepSeekFetchApiProvider e tratamento de erros HTTP. |
| `packages/web/web-deepseek-api/tests/guidance.ts` | teste | `sem equivalente` | [14L] Helper de fixture DeepSeekWebGuidance para testes de transporte. |
| `packages/web/web-deepseek-api/tests/redirect.spec.ts` | teste | `sem equivalente` | [131L] Testes HTTP reais provando bloqueio de redirect 30x sem contatar destino. |
| `packages/web/web-deepseek-api/tests/routes.ts` | teste | `sem equivalente` | [47L] Helper de fixture conectando rotas de modelo DeepSeek em testes. |
| `packages/web/web-deepseek-api/tests/search.spec.ts` | teste | `sem equivalente` | [295L] Testes de mapeamento, pacing QPS, ori\_question e falhas do Search API. |
| `packages/web/web-deepseek-api/tests/sources.ts` | teste | `sem equivalente` | [20L] Helper de fixture keyCandidate para testes de autenticação web. |
| `packages/web/web-deepseek-api/tests/transport.spec.ts` | teste | `sem equivalente` | [602L] Testes de ordem de credenciais, cancelamento, 401 e revogação no transporte. |
| `packages/web/web-deepseek-api/tests/web-deepseek-api.e2e.ts` | teste | `sem equivalente` | [28L] Testes E2E opcionais contra APIs reais Search e Fetch da DeepSeek. |
| `packages/web/web-fetch-http/src/index.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [94L] Plugin Cordis `web-fetch-http`definindo`Config`(L45-51) e`apply`(L79-94) que valida limites e registra`HttpFetchProvider`. |
| `packages/web/web-fetch-http/src/policy.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [125L] Validação pré-rede (`parseFetchUrl`L26-40,`validateFetchUrl`L50-55),`isSameOrigin`(L65-67),`classifyContentType`(L78-84) e`decoderForCharset` (L107-115). |
| `packages/web/web-fetch-http/src/provider.ts` | codigo | `packages/coding-agent/src/extensions/_shared/web/web-transport.ts` | [261L] `HttpFetchProvider`(L34-228) executando GET via`undici.fetch`sem checagem SSRF em`requestOnce`(L113-125), redirects same-origin (`followAndRead`L66-110) e corte em`readCapped` (L174-227). |
| `packages/web/web-fetch-http/src/transport-failure.ts` | codigo | `packages/coding-agent/src/extensions/web/` | [121L] Classifica rejeições de rede/TLS/DNS e `AggregateError`dual-stack em códigos`WEB_FETCH_*`via`classifyTransportFailure` (L78-90). |
| `packages/web/web-fetch-http/tests/fetch-http.spec.ts` | teste | `packages/coding-agent/src/extensions/web/` | [564L] Testes unitários/HTTP de política, charset, redirects, localhost e registro Cordis. |
| `packages/web/web-fetch-http/tests/network-error.spec.ts` | teste | `packages/coding-agent/src/extensions/web/` | [165L] Testes de classificação de erros de transporte e `AggregateError`com mock`undici`. |
| `packages/web/web-fetch-http/tests/proxy.spec.ts` | teste | `packages/coding-agent/src/extensions/web/` | [124L] Testes de tunelamento proxy HTTP e bloqueio de redirects cross-origin. |
| `packages/web/web-search-deepseek/src/index.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [201L] Plugin Cordis `web-search-deepseek`definindo`Config`volátil (L51-79),`resolveOptions`(L107-157),`searchConfigured`(L171-182) e`apply`(L188-201) ligados a`deepseekAuth`. |
| `packages/web/web-search-deepseek/src/provider.ts` | codigo | `packages/coding-agent/src/extensions/web/index.ts` | [488L] `DeepSeekSearchProvider`(L201-360) chamando`/messages`com`web_search_20250305`,`thinking: disabled`,`redirect: 'error'`e extração`citationSnippets`/`mapAnthropicResponse` (L136-189). |
| `packages/web/web-search-deepseek/src/types.ts` | codigo | `sem equivalente` | [51L] Tipos wire privados do endpoint Anthropic Messages (`WebSearchResultItem`L9-17,`WebSearchToolResultBlock`L20-23,`AnthropicResponse` L43-45). |
| `packages/web/web-search-deepseek/tests/deepseek.e2e.ts` | teste | `sem equivalente` | [39L] Teste e2e desabilitado para chamada real à API DeepSeek. |
| `packages/web/web-search-deepseek/tests/deepseek.spec.ts` | teste | `sem equivalente` | [1233L] Testes unitários de mapeamento, auth de conta, rotação de chave e readiness. |
| `packages/web/web-search-deepseek/tests/egress.spec.ts` | teste | `sem equivalente` | [40L] Teste de egresso validando passagem do search provider pelo proxy HTTP. |
| `packages/web/web-search-deepseek/tests/redirect.spec.ts` | teste | `sem equivalente` | [129L] Testes HTTP reais provando recusa de redirect 301-308 sem vazar credenciais. |
| `packages/web/web-search-deepseek/tests/settings.spec.ts` | teste | `sem equivalente` | [80L] Testes de atualização dinâmica da seção `web-search-deepseek` sem re-registro. |
| `packages/web/web/src/index.ts` | codigo | `packages/coding-agent/src/extensions/web/` | [337L] Serviço Cordis/Typert WebRuntime (ctx.web, L104-335) que registra, lista (@Remote) e seleciona provedores de search/fetch. |
| `packages/web/web/src/types.ts` | codigo | `packages/coding-agent/src/extensions/web/` | [208L] Contratos do seam ctx.web: WebSearchProvider (L126-148), WebFetchProvider (L154-176), WebFetchBody (L118-120) e WebError (L208). |
| `packages/web/web/tests/web.spec.ts` | teste | `packages/coding-agent/src/extensions/web/` | [451L] Testes de registro, eventos, seleção por rota, readiness e live config do WebRuntime. |
