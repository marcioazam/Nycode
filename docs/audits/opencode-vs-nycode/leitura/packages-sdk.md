# Leitura integral: packages-sdk

OpenCode `fc31a485`. 18/18 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (3)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/sdk/src/internal/host.ts:33-41` | \[L\] Host embutido retoma sessões suspensas em background ao criar (resumeSuspendedSessions), sem atrasar a inicialização e parando com o host. | C (R12): SDK |
| `packages/sdk/src/internal/instances.ts:45-100` | \[X\] Instâncias de plugin por chave de sessão dentro da Location (LayerMap, idleTimeToLive infinito); configure roda só num cache miss e falha de setup de plugin vira defeito. | C (R12): SDK |
| `packages/sdk/src/workerd.ts:20-30` | \[L\] Perfil workerd do SDK: sessões suspensas retomam no boot porque um Durable Object pode ser despejado no meio do turno; a claim de execução marca o turno e a varredura do boot o reexecuta. | C (R12): SDK |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/sdk/script/build.ts` | 28 | `if (!result.success) throw new Aggregate` | build do SDK | U | N |
| `packages/sdk/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | empacota o SDK | U | N |
| `packages/sdk/script/verify-package.ts` | 252 | `}` | verifica o SDK empacotado em workerd | U | N |
| `packages/sdk/src/contracts.ts` | 26 | `export { Workspace } from "@opencode/sch` | reexporta schemas do SDK | U | N |
| `packages/sdk/src/effect/index.ts` | 11 | `export * from "../contracts"` | reexporta módulos do SDK Effect | U | N |
| `packages/sdk/src/effect/opencode.ts` | 78 | `): Layer.Layer<Service, Config.ConfigErr` | cliente OpenCode Effect com host embutido | U | N |
| `packages/sdk/src/effect/tool.ts` | 3 | `export type { Context, Info } from "@ope` | reexporta tipos de ferramenta | T | N |
| `packages/sdk/src/effect/workerd.ts` | 48 | `export type Requirements = Scope.Scope` | cliente SDK para workerd | U | N |
| `packages/sdk/src/index.ts` | 6 | `export * from "./contracts"` | ponto de entrada do SDK | U | N |
| `packages/sdk/src/internal/fetch.ts` | 117 | `}` | fetch do host com abort e fechamento | U | N |
| `packages/sdk/src/internal/host.ts` | 73 | `export type Interface = Effect.Success<R` | host embutido do servidor | L,U | S |
| `packages/sdk/src/internal/instances.ts` | 107 | `}` | instâncias de plugin por sessão | X | S |
| `packages/sdk/src/internal/workerd.ts` | 21 | `}` | perfil workerd que monta opções e substituições | U | N |
| `packages/sdk/src/logging.ts` | 76 | `}` | converte logs do Effect para o host | U | N |
| `packages/sdk/src/opencode.ts` | 10 | `export const create = (options: CreateOp` | reexporta o SDK Promise | U | N |
| `packages/sdk/src/promise.ts` | 85 | `}` | SDK Promise com host embutido e plugins | X | N |
| `packages/sdk/src/tool.ts` | 3 | `export type { ToolContext as Context, In` | reexporta tipos de ferramenta | T | N |
| `packages/sdk/src/workerd.ts` | 51 | `}` | SDK Promise no workerd | L,U | S |
