# 22. Wire, KAP, SDK e execução remota: Kimi Code x nycode

Escopo: como clientes externos dirigem o motor (servidor REST/WS, SDK, RPC), execução remota e acesso remoto.

## Kimi Code

1. Servidor KAP (`packages/kap-server/src/start.ts:159`, rotas em `routes/registerApiV1Routes.ts:81`): REST + WebSocket,
   vários clientes na mesma sessão, `:wait` (bloqueia até 60 s pelo fim do turno), `:continue`, `:btw`, `:takeover` do lock.
   Defesa de servidor local: recusa bind fora do loopback sem TLS, checa `Host` e `Origin`, Bearer também no upgrade WS,
   bane IP após 10 falhas por minuto (nota de `inventario/kap-server-01.md`).
2. Prompt idempotente: `prompt_id` repetido devolve o resultado da primeira submissão (`src/routes/prompts.ts`;
   CHANGELOG 2.6.0).
3. Contrato congelado: OpenAPI e AsyncAPI gerados das definições zod, com golden e digest amarrado a `HOST_API_LEVEL`
   (`test/apiSurface.test.ts`).
4. SDK `KimiHarness` (`packages/node-sdk/src/kimi-harness.ts:87`) e cliente `klient` por contrato.
5. Execução remota `exec-server` sobre JSON-RPC stdio com launchers `ssh`, `docker` e `command`
   (`packages/agent-core-v2/src/remote/declaration/remoteEnvironmentDeclaration.ts:9-20`), `SSH_ASKPASS` efêmero
   (`remote/client/sshAskpass.ts:21`), filas de controle e dados com marca d'água de 8 MiB.
6. `packages/remote-control`: túnel reverso por relay em nuvem para expor a UI local (`packages/remote-control/src/remote-control.ts:30-37`).

## nycode

1. Modo RPC JSONL por stdio (`packages/coding-agent/src/modes/rpc/rpc-mode.ts:60`) com comandos `prompt`, `steer`,
   `follow_up`, `abort`, `compact`, `fork`, `clone`, `switch_session`, `get_tree`, `bash` e outros
   (`rpc-types.ts:22` em diante); `id` opcional por comando para casar a resposta, sem idempotência.
2. `RpcClient` (`rpc-client.ts:63`) e SDK em processo (`packages/coding-agent/src/core/sdk.ts:207`).
3. Servidor HTTP/WS só no protótipo `apps/p2` (`apps/p2/src/hosts/server.ts:152`), fora do check da raiz.
4. Execução remota por SSH e daemon Rust em `packages/env` (`RemoteExecutionEnv`, `packages/env/src/remote-env.ts:354`),
   usada por `apps/p2` e `durable`, não pela CLI.
5. Testes de RPC por caso (por exemplo `packages/coding-agent/test/rpc.test.ts` e `rpc-jsonl.test.ts`), sem golden do contrato.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Servidor de rede | KAP no núcleo | só `apps/p2` | Kimi em alcance; nycode em superfície de ataque menor |
| Idempotência de prompt | `prompt_id` | não | Kimi: reenvio após queda de conexão não duplica turno |
| Contrato | golden + nível de API | tipos TS | Kimi: mudança acidental quebra teste |
| Remoto na CLI | ssh, docker, command | não na CLI | Kimi |
| Túnel em nuvem | sim | não | específico do serviço Kimi |

## Candidatos a achado

1. **KD15. Idempotência de `prompt` no RPC por `id`** (A): repetir `id` já aceito devolve a resposta registrada em vez de
   novo turno. Custo: P (`modes/rpc/rpc-mode.ts`). Novo; complementa o zcode achado 05 (CAS de geração).
2. **KD16. Golden do contrato RPC** (A): teste que serializa os tipos de comando e evento e falha em mudança não
   versionada. Custo: P (`packages/coding-agent/test/`). Novo.
3. **KD17. Comando `wait` no RPC** (A): bloquear até o fim do turno ou interação pendente, com teto. Custo: P. Novo; o
   `RpcClient` já tem `prompt-and-wait` do lado do cliente, então a prioridade é baixa.
4. **KD18. Servidor KAP no núcleo** (C): o `apps/p2` já é o lugar do servidor; trazer para o núcleo aumenta superfície.
5. **KD19. Execução remota na CLI** (C nesta auditoria): `packages/env` já existe; plugar na CLI é decisão de produto.
6. **KD20. Remote Control** (C): serviço da nuvem Kimi.

## Veredito

O nycode mantém o núcleo menor por escolha; vale trazer idempotência e golden de contrato para o RPC.
