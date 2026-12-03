# 08. Contrato do modo RPC: idempotência de prompt, `wait` e golden

- Classe: **A** · Prioridade: P2 · Tamanho: P · Candidatos: KD15, KD16, KD17
- Área: [22. Wire, KAP, SDK e remoto](../comparacoes/22-wire-kap-sdk.md)

## O que o Kimi Code faz

1. `prompt_id` do cliente: repetir o mesmo id devolve o resultado da primeira submissão, também após retomada a frio
   (`packages/kap-server/src/routes/prompts.ts`; CHANGELOG 2.6.0).
2. `POST /sessions/{id}:wait` bloqueia até o fim do turno ou até uma interação pendente, com teto de 60 s (CHANGELOG 2.7.0).
3. OpenAPI e AsyncAPI com golden e digest amarrado a `HOST_API_LEVEL` (`packages/kap-server/test/apiSurface.test.ts`).

## Como o Nycode faz

Comandos JSONL com `id?` opcional só para casar resposta (`packages/coding-agent/src/modes/rpc/rpc-types.ts:22-26`); reenvio
do mesmo `prompt` após queda do pipe cria outro turno. Esperar o fim do turno é feito no cliente (`RpcClient`,
`packages/coding-agent/src/modes/rpc/rpc-client.ts:63`). Os tipos não têm golden.

## Benefício

Automação externa (CI, `apps/p2`, `durable`) reenviando após falha não duplica turno nem gasto; mudança acidental de contrato
quebra teste.

## Custo e riscos

Baixo. A memória de ids precisa de teto (por exemplo, últimos 256).

## Spec de execução

1. `rpc-mode.ts`: mapa LRU `id → resposta` para `prompt`, `steer` e `follow_up`; repetição devolve a resposta guardada com
   `replayed: true`.
2. Comando `wait { timeoutMs }`: resolve no `agent_end` ou numa interação pendente; teto de 60 s.
3. Teste golden: serializa a união de comandos e eventos (nomes e campos) num snapshot versionado; mudar exige atualizar
   snapshot e `CHANGELOG.md`.
4. Complementa o zcode achado 05 (CAS de geração), sem sobrepor.

## Aceite

Reenvio do mesmo `id` não chama o provedor (faux conta 1 chamada); golden falha ao renomear um campo.

## Rollback

Reverter; clientes sem `id` não percebem diferença.
