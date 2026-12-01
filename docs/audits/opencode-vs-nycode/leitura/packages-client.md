# Leitura integral: packages-client

OpenCode `fc31a485`. 30/30 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (9)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/client/src/effect/service.ts:49-127` | \[L\] ensure() reutiliza serviço saudável compatível, substitui um com versão divergente e dispara contenders com poll até promiseTimeout; 3 timeouts seguidos disparam recuperação matando o PID registrado. | C (R12): SDK cliente gerado |
| `packages/client/src/mcp.ts:64-151` | \[X,T\] connectClientMcp expõe tools arbitrárias ao modelo via MCP JSON-RPC sobre WebSocket (/api/experimental/client-mcp), com reconnect backoff 500ms→10s e tools prefixadas \<name\>\_\<tool\>. | C (R12): SDK cliente gerado |
| `packages/client/src/promise/media.ts:4-57` | \[P,T\] capability experimental-media-uri: leituras de mensagem/inbox retornam mídia como refs media:\<hash\> em vez de bytes inline, com opt-out mediaRefs: false para export. | C (R12): SDK cliente gerado |
| `packages/client/src/promise/service.ts:28-100` | \[L\] mesma máquina de estados do ensure Effect em Promise puro: reuse/replace/contenders, 3 timeouts disparam terminate com SIGTERM→SIGKILL escalonado. | C (R12): SDK cliente gerado |
| `packages/client/src/solid/data.ts:190-246` | \[P\] omitFileData/omitMessageFileData/hasDroppedFileData: esvaziam payloads data: inline de tool results antes de entrar no store (data:\<mime\>;base64,), com restoreMessageFiles/restoreFiles para re-buscar sob demanda — evita centenas de MB de base64 em sessões com screenshots. | C (R12): SDK cliente gerado |
| `packages/client/src/solid/data.ts:1948-1997` | \[L\] admissão otimista de prompt: renderiza sob ID mintado pelo cliente, outbox limita rollback a itens não reconhecidos, e a admissão no servidor é idempotente por ID — retry com payload idêntico não duplica. | C (R12): SDK cliente gerado |
| `packages/client/src/solid/data.ts:2051-2128` | \[L\] session.message.sync: reconcilia histórico após eventos perdidos — páginas-ponte \[20,40,140\], re-leitura de mensagens unsettled, preserva páginas ancoradas e inputs fora do transcript. | C (R12): SDK cliente gerado |
| `packages/client/src/solid/data.ts:511-549` | \[L\] sendAdmission: cadeia de envio por sessão garante que prompts, compactions e requests encadeados cheguem ao servidor na ordem de submissão; sequence (1930-1947) libera o elo após settle ou SEQUENCE\_HANDOFF\_MS = 250. | C (R12): SDK cliente gerado |
| `packages/client/src/solid/usage.ts:8-22` | \[C\] lastAssistantWithUsage: escolhe o último step assistant com tokens após a última compaction completada e antes do revert boundary — fonte única de uso de contexto para todos os clientes. | C (R12): SDK cliente gerado |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/client/script/build.ts` | 27 | `if (!result.success) throw new AggregateError(result.logs, "` | script de build do pacote client | U | N |
| `packages/client/script/generate.ts` | 168 | `}` | codegen do cliente HTTP API (promise/effect) | U | N |
| `packages/client/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir, ".."))` | empacota o pacote client | U | N |
| `packages/client/src/contract.ts` | 1 | `export { ClientApi, clientNamespace, effectOmitEndpoints,` | reexporta contrato do client | U | N |
| `packages/client/src/effect/api.ts` | 8 | `export type WebSearchApi<E = never> = WebsearchApi<E>` | tipos da API Effect do client | U | N |
| `packages/client/src/effect/client.ts` | 61 | `})` | fábrica do client Effect com eventos compartilhados | U | N |
| `packages/client/src/effect/index.ts` | 54 | `export type OpenCodeClient = Effect.Success<ReturnType<` | barrel de exports do client Effect | U | N |
| `packages/client/src/effect/rpc.ts` | 94 | `}` | runtime RPC tipado com decode de schema e abort | U | N |
| `packages/client/src/effect/service.ts` | 200 | `export const Service = { discover, incumbent, ensure, s` | ciclo de vida do serviço local background | L | S |
| `packages/client/src/mcp.ts` | 175 | `}` | expõe tools ao modelo via MCP sobre WebSocket | X,T | S |
| `packages/client/src/promise/api.ts` | 28 | `export type WorktreeApi = Client["worktree"]` | tipos da API Promise do client | U | N |
| `packages/client/src/promise/client.ts` | 18 | `}` | fábrica do client Promise com eventos compartilhados | U | N |
| `packages/client/src/promise/index.ts` | 29 | `export type OpenCodeClient = ReturnType<typeof OpenCode.make` | barrel de exports do client Promise | U | N |
| `packages/client/src/promise/media.ts` | 57 | `}` | refs media:\<hash\> para mídia armazenada em mensagens | P,T | S |
| `packages/client/src/promise/rpc.ts` | 147 | `return 'rpc.${definition.id}.${name}' as const` | runtime RPC tipado Promise com eventos | U | N |
| `packages/client/src/promise/service.ts` | 173 | `export const Service = { discover, ensure, stop, headers }` | ciclo de vida do serviço local em Promise | L | S |
| `packages/client/src/pty-handoff.ts` | 130 | `}` | handoff de PTYs persistentes entre substituições de serviço | L | N |
| `packages/client/src/rpc-runtime.ts` | 60 | `}` | decodifica outputs, erros e eventos RPC por schema | U | N |
| `packages/client/src/service-contender.ts` | 136 | `}` | pool de tentativas de spawn do serviço com backoff | U | N |
| `packages/client/src/service-probe.ts` | 105 | `}` | sonda /api/info do serviço e decide reuse/replace/fail | U | N |
| `packages/client/src/service-timing.ts` | 34 | `}` | constantes de timing do ensure do serviço | U | N |
| `packages/client/src/service-version.ts` | 8 | `}` | compara versão do serviço com requisito | U | N |
| `packages/client/src/service.ts` | 57 | `}` | tipos Endpoint/Discover/Ensure/Stop/Info do serviço | U | N |
| `packages/client/src/shared-events.ts` | 164 | `}` | multiplexa stream de eventos com fila por assinante | U | N |
| `packages/client/src/solid/connection.ts` | 277 | `}` | conexão Solid com reconnect, watchdog e resync | U | N |
| `packages/client/src/solid/data.ts` | 2479 | `export type Data = ReturnType<typeof cre` | camada de dados Solid: eventos, cache, inbox, mensagens | U,L,C | S |
| `packages/client/src/solid/index.ts` | 5 | `export * from "./usage"` | reexporta módulos solid do client | U | N |
| `packages/client/src/solid/pty.ts` | 84 | `}` | schema e cliente WebSocket de PTY persistente | U | N |
| `packages/client/src/solid/retention.ts` | 46 | `}` | evicta dados pesados de sessões fora da retenção | U | N |
| `packages/client/src/solid/usage.ts` | 22 | `}` | localiza step assistant que define uso de contexto | C | S |
