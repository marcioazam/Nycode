# Leitura integral: packages-codemode

OpenCode `fc31a485`. 17/17 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (29)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/codemode/src/codemode/codemode.ts:166-210` | \[X,L\] Suspended/Program: program.suspend salva snapshot do estado e Runtime.resume continua; execução uma vez só, suspend falha durante host call. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/codemode.ts:309-374` | \[X,S\] extensionValue/extensionFunction: hooks extension.before/after antes/depois de cada global de extensão; denied call nunca alcança o host. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/codemode.ts:35-49` | \[L,T\] ExecutionLimits: timeoutMs, maxToolCalls e maxOutputBytes por execução; limites validados (safe integer) e sem default. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/extension.ts:22-41` | \[X\] Extension expõe globals como funções/objetos com cópias nos dois sentidos; snapshot encode/decode preserva funções retornadas através de suspend/resume. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/namespace.ts:4-23` | \[T\] Namespace carrega description model-visível para agrupar tools no catálogo CodeMode. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/index.ts:38-118` | \[T,X\] fromSpec gera uma tool por operação OpenAPI representável; operações não representáveis vão para skipped com razão em vez de falhar. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:117-198` | \[T,S\] resolveAuth/applyCredentials: auth resolvido host-side por chamada; credenciais duplicadas em mesmo carrier viram ToolError; cookie auth rejeitado. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:13-15` | \[S\] input validado antes de resolveAuth, para que uma chamada inválida não dispare refresh de credencial (linhas aprox.). | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:190-225` | \[S\] parâmetro de path rejeita vazio, . e .., porque a normalização de URL poderia redirecionar a requisição (linhas aprox.). | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:200-224` | \[S\] buildUrl rejeita path params vazios, ./.. e placeholders não resolvidos para impedir retargeting da URL. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:301-331` | \[T,S\] corpo de resposta limitado a 50 MiB: recusa pelo content-length declarado e aborta o stream ao passar do limite; buffer cresce por dobra (linhas aprox.). | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:34-40` | \[T\] corpo de erro HTTP cortado em 1.024 caracteres com ... antes de voltar ao modelo como falha da ferramenta (linhas aprox.). | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/runtime.ts:8-9` | \[T\] maxErrorBodyChars=1024 e maxResponseBodyBytes=50 MiB: corpo de erro truncado em 1024 chars e resposta lida com teto de 50 MiB. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/spec.ts:47-53` | \[P,T\] Projeção direcional readOnly/writeOnly: schemas de request omitem readOnly e de response omitem writeOnly, com required consistente — o modelo só vê o que pode enviar/receber. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/openapi/spec.ts:567-630` | \[T\] operationPath sanitiza operationId em segmentos de identificador JS e resolve colisões de namespace com fallback determinístico. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/scan.ts:10-138` | \[T,S\] scanProgram extrai estaticamente toda referência tools.\<path\>; rejeita bracket dinâmico, alias de tools e import/require de "tools". | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/scan.ts:216-257` | \[S\] readStaticToolCall exige chamada direta tools.\<name\>(...); mensagens de erro ensinam o formato correto ao modelo. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-runtime.ts:208-481` | \[C,T\] Busca search com BM25 ponderado por campo (name 3, namespace 2, description 1), prefix matching e brevity boost; assinaturas de tools renderizadas sob demanda. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-runtime.ts:59-87` | \[X,S\] Hooks tool.before/after e extension.before/after: before que falha nega a chamada; after observa success/failure/interrupted sem poder alterá-la. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-runtime.ts:624-634` | \[L\] admit() conta chamadas contra maxToolCalls persistido em run.metadata, sobrevivendo a suspend/resume sem double-count em idempotentes. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-runtime.ts:637-655` | \[T\] decode() normaliza args (string solta vira {query}), valida input com schema e devolve erro com sugestão "use search". | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-runtime.ts:802-817` | \[X\] search("notas") shorthand e alias tools.search(...) honrado quando nenhum tool ocupa esse path. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-runtime.ts:838-873` | \[T\] toJson converte args do programa em JSON com tratamento explícito de Error/Set/URL/Uint8Array e drop de \_\_proto\_\_. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-schema.ts:1-335` | \[T,P\] schema de entrada e saída vira tipo TypeScript de uma linha (pretty=false), com tags @minimum, @format, @default; sentinelas NaN/Infinity do Effect viram number; teto de profundidade 8 (linhas aprox.). | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-schema.ts:118-145` | \[P,S\] jsdoc() escapa \*/ em texto vindo do schema do modelo para não quebrar documentação gerada. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-schema.ts:275-290` | \[T\] stringParameter: tool freeform com um único campo string obrigatório é chamada como tools.patch(texto) direto. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-schema.ts:327-335` | \[T\] decodeInput/decodeOutput aplicam Schema.decodeUnknownSync quando tool.input/output é Effect Schema; JSON Schema cru passa direto. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool-schema.ts:41-116` | \[P,T\] Renderiza JSON Schema como TypeScript com JSDoc: MAX\_RENDER\_DEPTH=8, docTags (@minimum, @pattern etc.), linha única se couber em 120 colunas. | B (achado 15): Code Mode |
| `packages/codemode/src/codemode/tool.ts:44-115` | \[T,X\] Contrato de tool do CodeMode com wrappers idempotent (re-executa com mesma key após suspend, sem contar de novo em maxToolCalls) e durable (start/wait/cancel sobre dados JSON salvos em snapshot); também freeform para input em string única. | B (achado 15): Code Mode |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/codemode/script/build.ts` | 9 | `await $'bun tsc -p tsconfig.build.json'` | Script de build do codemode | U | N |
| `packages/codemode/script/pack.ts` | 23 | `}` | empacota e testa tarball do codemode em Node/Bun | U | N |
| `packages/codemode/src/codemode/codemode.ts` | 387 | `}` | Runtime CodeMode: programas confinados, limits, hooks, suspend/resume | X,L,T | S |
| `packages/codemode/src/codemode/extension.ts` | 94 | `}` | Declaração de extensões: globals do host, módulos, snapshot | X,S | S |
| `packages/codemode/src/codemode/namespace.ts` | 24 | `})` | Namespace de tools com descrição model-visível | T,X | S |
| `packages/codemode/src/codemode/openapi/TODO.md` | 23 | `- Complete malformed-security-scheme valid` | Lista de follow-ups do adaptador OpenAPI | U | N |
| `packages/codemode/src/codemode/openapi/index.ts` | 132 | `}` | Converte spec OpenAPI 3.x em tools CodeMode namespaced | T,X | S |
| `packages/codemode/src/codemode/openapi/runtime.ts` | 331 | `})` | Invoca operações OpenAPI: auth, corpo e limites | T,S | S |
| `packages/codemode/src/codemode/openapi/spec.ts` | 725 | `}` | Parsing e projeção direcional de schemas/parâmetros OpenAPI | T,P,S | S |
| `packages/codemode/src/codemode/openapi/types.ts` | 106 | `}` | Tipos do adaptador OpenAPI (documento, auth, plano, campos) | T | N |
| `packages/codemode/src/codemode/scan.ts` | 383 | `}` | Scanner estático de chamadas tools.\<path\> e uso de globals/módulos | T,S | S |
| `packages/codemode/src/codemode/tool-error.ts` | 11 | `new ToolError({ message, ...(cause === u` | Erro tipado ToolError do Code Mode | T | N |
| `packages/codemode/src/codemode/tool-runtime.ts` | 877 | `const compareText = (left: string, right` | Runtime de tools: hooks, orçamento, busca BM25, decode de args | T,C,L,X,S | S |
| `packages/codemode/src/codemode/tool-schema.ts` | 335 | `: value` | Renderiza schemas de entrada e saída em TypeScript | T,P | S |
| `packages/codemode/src/codemode/tool.ts` | 186 | `})` | Tipos e fábrica de tool do CodeMode (idempotente/durável) | T,X | S |
| `packages/codemode/src/codemode/tools.ts` | 6 | `}` | Tipo da árvore de tools do CodeMode | T,X | N |
| `packages/codemode/src/index.ts` | 23 | `export { ToolError, toolError } from "./codem` | Exportações públicas do pacote codemode | X | N |
