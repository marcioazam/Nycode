# Leitura integral: packages-http-recorder

OpenCode `fc31a485`. 17/17 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (6)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/http-recorder/src/cassette/store.ts:50-57` | \[S\] cassettePath recusa nomes absolutos ou com .. e confirma que o alvo fica dentro do diretório (sem path traversal). | C (R36): gravação de HTTP para testes |
| `packages/http-recorder/src/cassette/store.ts:82-83` | \[S\] failIfUnsafe impede gravar cassete com segredo detectado (UnsafeCassetteError) antes de escrever em disco. | C (R36): gravação de HTTP para testes |
| `packages/http-recorder/src/http/recorder.ts:64-75` | \[S\] a requisição e a resposta passam pelo redactor antes de entrar no cassete (linhas estimadas por contagem manual). | C (R36): gravação de HTTP para testes |
| `packages/http-recorder/src/redaction/redactor.ts:7-29` | \[S\] listas padrão de cabeçalhos (authorization, cookie, x-api-key) e de query (access\_token, sig, token) viram \[REDACTED\]; campos JSON como token e password também, em redactJsonFields. | C (R36): gravação de HTTP para testes |
| `packages/http-recorder/src/redaction/secrets.ts:3-11` | \[S\] SECRET\_PATTERNS detecta Bearer, sk-, sk-ant-, AIza, AKIA/ASIA, ghp\_ e chave privada; valores de variáveis de ambiente com nome sensível e 12+ caracteres também são procurados em todo o conteúdo. | C (R36): gravação de HTTP para testes |
| `packages/http-recorder/src/replay/comparison.ts:19-25` | \[S\] safeText troca valor com segredo por "\[REDACTED\]" e corta texto acima de 300 caracteres nas mensagens de erro (linhas estimadas por contagem manual). | C (R36): gravação de HTTP para testes |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/http-recorder/script/build.ts` | 26 | `}` | Build do http-recorder com checagem de import dinâmico | U | N |
| `packages/http-recorder/script/pack.ts` | 41 | `if (import.meta.main) await pack()` | Empacota o http-recorder reescrevendo exports | U | N |
| `packages/http-recorder/script/verify-package.ts` | 110 | `if (import.meta.main) await withPackedAr` | Verifica o pacote num consumidor limpo | U | N |
| `packages/http-recorder/src/api.ts` | 46 | `export * as Api from "./api.js"` | Tipos públicos do gravador HTTP e opções de redação | U | N |
| `packages/http-recorder/src/cassette/model.ts` | 43 | `export * as CassetteModel from "./model.` | Esquemas e tipos de cassete e interações | U | N |
| `packages/http-recorder/src/cassette/store.ts` | 197 | `})` | Grava e lê cassetes em disco e recusa segredos | S | S |
| `packages/http-recorder/src/http/matching.ts` | 77 | `export * as HttpMatching from "./matchin` | Casa requisições gravadas e monta o diff de falha | U | N |
| `packages/http-recorder/src/http/model.ts` | 29 | `export * as HttpModel from "./model.js"` | Esquemas de requisição e resposta HTTP gravadas | U | N |
| `packages/http-recorder/src/http/recorder.ts` | 174 | `layer(name, options).pipe(Layer.provide(` | Camadas HTTP que gravam ou reproduzem cassetes | S | S |
| `packages/http-recorder/src/index.ts` | 43 | `}` | Fachada pública HttpRecorder com tipos | U | N |
| `packages/http-recorder/src/options.ts` | 1 | `export type { RecorderOptions, RedactOpt` | Reexporta os tipos de opções do gravador | U | N |
| `packages/http-recorder/src/redaction/redactor.ts` | 173 | `}` | Redução de cabeçalhos, query e campos JSON | S | S |
| `packages/http-recorder/src/redaction/secrets.ts` | 47 | `}` | Detecta segredos conhecidos e de ambiente em valores | S | S |
| `packages/http-recorder/src/replay/comparison.ts` | 29 | `export const isJsonRecord = isRecord` | Canonicaliza JSON e resume valores sem vazar segredos | S | S |
| `packages/http-recorder/src/replay/state.ts` | 96 | `)` | Estado de replay: CI força replay e uso das interações | L | N |
| `packages/http-recorder/src/websocket/model.ts` | 35 | `export interface WebSocketInteraction ex` | Esquemas de frames e interações WebSocket | U | N |
| `packages/http-recorder/src/websocket/recorder.ts` | 610 | `)` | Grava e reproduz WebSocket em cassete, com redação de segredos | S | S |
