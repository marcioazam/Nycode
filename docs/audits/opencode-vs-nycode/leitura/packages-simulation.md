# Leitura integral: packages-simulation

OpenCode `fc31a485`. 15/15 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (4)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/simulation/src/backend/network.ts:~30-85` | \[S\] rede da simulação deny-by-default: destino sem rota falha com TransportError ("Simulation denied unregistered network destination"), e o log de requisições fica limitado a LOG\_LIMIT = 1000 entradas. | C (R36): provider simulado |
| `packages/simulation/src/backend/simulated-provider.ts:~380-600` | \[T,X\] registro de ferramentas com geração e reconciliação: completedRetention = 256 guarda respostas para reenvio idempotente de tool.finish/tool.fail; tool.update exige sequência estrita (0, depois +1) e falha de aplicação reverte ao registro anterior. | C (R36): provider simulado |
| `packages/simulation/src/control-server.ts:~1-190` | \[L,S\] fila de entrada limitada a 256 mensagens (excedente recebe erro JSON-RPC "queue is full"); fila de saída limitada a maxOutboundBytes = 64 MiB por socket, com rejeição explícita ao estourar. | C (R36): provider simulado |
| `packages/simulation/src/manifest.ts:~1-115` | \[S\] manifesto de drive valida endpoints como WebSocket loopback ws://127.0.0.1:\<porta\> com porta explícita, nome de instância com regex ^\[a-zA-Z0-9\]\[a-zA-Z0-9.\_-\]{0,63}$ e caminho de gravação absoluto. | C (R36): provider simulado |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/simulation/script/build.ts` | 22 | `)` | Script de build do pacote de simulação | U | N |
| `packages/simulation/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | Script de empacotamento da simulação | U | N |
| `packages/simulation/src/backend/index.ts` | 61 | `export * as Simulation from "./index"` | Substituições de camadas para o modo simulação | U,X | N |
| `packages/simulation/src/backend/network.ts` | 85 | `export * as SimulationNetwork from "./ne` | Rede simulada com rotas e log | S | S |
| `packages/simulation/src/backend/openai.ts` | 133 | `export * as SimulationOpenAI from "./ope` | Endpoint OpenAI respondido pelo driver | M | N |
| `packages/simulation/src/backend/simulated-provider.ts` | 918 | `export * as SimulatedProvider from "./si` | Provedor simulado e registro de ferramentas do driver | T,X | S |
| `packages/simulation/src/control-server.ts` | 189 | `export * as SimulationControlServer from` | Servidor WebSocket de controle com filas limitadas | L,S | S |
| `packages/simulation/src/frontend/actions.ts` | 310 | `}` | Ações da interface simulada e captura de quadros | U | N |
| `packages/simulation/src/frontend/renderer.ts` | 92 | `export * as SimulationRenderer from "./r` | Criação do renderer headless de simulação | U | N |
| `packages/simulation/src/frontend/semantics.ts` | 18 | `export const SimulationSemantics = { bin` | Vinculação de semântica de UI aos renderizáveis | U | N |
| `packages/simulation/src/frontend/server.ts` | 75 | `export * as SimulationServer from "./ser` | Servidor de controle da interface simulada | U | N |
| `packages/simulation/src/frontend/simulation.ts` | 32 | `export * as Drive from "./simulation"` | Criação do renderer e servidor de drive | U | N |
| `packages/simulation/src/manifest.ts` | 115 | `export * as DriveManifest from "./manife` | Manifesto de instância do drive e validação | S | S |
| `packages/simulation/src/protocol/index.ts` | 10 | `export * as SimulationProtocol from "@op` | Reexporta o protocolo de simulação | U | N |
| `packages/simulation/src/recording.ts` | 166 | `export * as SimulationRecording from "./` | Gravação da linha do tempo da UI (saída e ponteiros) | U | N |
