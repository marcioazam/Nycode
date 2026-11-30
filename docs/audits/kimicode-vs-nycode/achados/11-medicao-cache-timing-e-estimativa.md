# 11. Medição: causa da quebra de cache, timing por passo e estimativa de tokens CJK

- Classe: **A** · Prioridade: P2 · Tamanho: P · Candidatos: KA19, KD26, KA9
- Áreas: [14. Cache de prompt](../comparacoes/14-cache-de-prompt.md), [25. Telemetria](../comparacoes/25-telemetria.md),
  [02. Modelo de mensagens](../comparacoes/02-modelo-de-mensagens.md)

## O que o Kimi Code faz

1. `trackCacheBreak` compara SHA-256 de tools, system e prefixo do histórico entre chamadas e registra qual mudou, o primeiro
   índice divergente e os tokens perdidos (`packages/agent-core-v2/src/agent/loop/requestObservation.ts:488`, `:530`).
2. Tempo até o primeiro token, montagem, decodificação e bloqueio do event loop por tentativa (`packages/core/src/llm/generate.ts`).
3. Estimativa conta ASCII a 4 caracteres por token e cada code point não-ASCII como 1 token
   (`packages/agent-core-v2/src/llm-adapter/contract/tokens.ts:10`), com cache por mensagem.

## Como o nycode faz

`detectCacheMiss` mede tokens e custo perdidos e atribui a ociosidade ou troca de modelo
(`packages/coding-agent/src/core/cache-stats.ts:168`), sem apontar o componente. `core/timings.ts` mede só a partida.
`estimate.ts` usa 3,5 caracteres por token para tudo (`packages/ai/src/utils/estimate.ts:15`): 10.000 caracteres chineses
viram ~2.857 tokens estimados contra ~10.000 reais, e a compactação dispara tarde.

## Benefício

Diagnóstico de cache em minutos em vez de bisseção; dados de velocidade para o bench (dimensão velocidade); compactação no
ponto certo para usuários CJK.

## Custo e riscos

Baixo; tudo local, nada enviado. A estimativa CJK muda quando a compactação dispara, não o que o modelo vê.

## Spec de execução

1. `cache-stats.ts`: guardar `{toolsHash, systemHash, prefixHashes[]}` da última requisição; no miss, registrar o componente e
   o índice divergente no evento de diagnóstico existente.
2. `packages/ai`: medir `firstTokenMs` e `streamMs` por chamada e anexar ao `usage`/evento de fim; exibir em
   `NYCODE_TIMING=1`.
3. `estimate.ts`: contar code points não-ASCII como 1 token; cache em `WeakMap<Message, number>`.
4. Testes: troca de tool entre turnos aponta `tools`; texto CJK estimado dentro de ±20% de o200k_base em amostra fixa.

## Aceite

Os testes; nenhuma mudança de payload enviada ao provedor (teste de snapshot do payload igual).

## Rollback

Reverter.
