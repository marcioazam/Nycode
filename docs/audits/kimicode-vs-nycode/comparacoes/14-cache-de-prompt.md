# 14. Cache de prompt: Kimi Code x Nycode

Escopo: manter o prefixo estável, detectar e explicar perda de cache, e o que fazer quando o cache expira.

## Kimi Code

1. Prefixo congelado: a lista de tools do início do loop vale para todos os turnos e para a compactação; tools novas
   entram como `<tools_added>` no histórico (nota de `inventario/agent-core-v2-14.md`), e schemas carregados por
   `select_tools` entram como mensagem de sistema sem mudar o baseline (`agent-core-v2-17`).
2. Diagnóstico de quebra: `trackCacheBreak` compara SHA-256 de tools, system prompt e prefixo do histórico entre chamadas
   e emite `cache_break_detected` com o componente que quebrou e os tokens perdidos
   (`packages/agent-core-v2/src/agent/loop/requestObservation.ts:488`, `:530`).
3. Sonda `prompt_cache_probe` no primeiro turno de um fork (`usage/cacheProbeService.ts:39`).
4. Antes de enviar depois de ociosidade, a TUI avisa que o cache expirou e oferece compactar, nova sessão ou seguir
   (`apps/kimi-code/src/tui/controllers/cache-hint-controller.ts:51`, `:143`).
5. Guarda nos testes: todo teste de agente falha se um turno quebrar o prefixo do anterior
   (`packages/agent-core-v2/test/harness/prompt-cache-guard.ts:60`).
6. Na API Kimi o cache é automático por prefixo, TTL padrão de 5 min, hit a 1/10 do preço; o guia oficial pede prefixo
   estável sem timestamps (fonte em `fontes.md`).

## Nycode

1. `declareToolChanges` muda o conjunto de tools entre turnos (`packages/agent/src/agent-loop.ts`), mitigado por
   `tool_search` e pelo prefixo de 1 h só em tools + system (`packages/coding-agent/src/extensions/prefix-cache-1h/index.ts:1-10`).
2. `CacheWarmer` aquece o cache antes de expirar (`packages/coding-agent/src/core/cache-warmer.ts`) e `detectCacheMiss`
   mede tokens e custo perdidos com ociosidade e troca de modelo (`packages/coding-agent/src/core/cache-stats.ts:168`);
   não aponta qual componente do prefixo mudou.
3. Teste de continuidade de prefixo (`packages/coding-agent/test/suite/prefix-continuity.ts`,
   `prefix-continuity.test.ts`, `skills-reload-prefix.test.ts`), do zcode achado 02; não roda automaticamente em todo teste.

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Expiração | avisa antes de enviar | aquece antes de expirar + 1 h no prefixo | nycode: age sem interromper; Kimi deixa o usuário escolher |
| Causa da quebra | hash por componente | custo da perda, sem causa | Kimi: aponta tools, system ou histórico |
| Tools dinâmicas | baseline congelado + deltas | troca do conjunto | Kimi preserva o prefixo; Nycode já mitiga com `tool_search` |
| Guarda em testes | em todo teste de agente | testes dedicados | Kimi mais amplo |

## Candidatos a achado

1. **KA19. Diagnóstico de quebra de cache por componente** (A): guardar hash de tools, system e prefixo por chamada e,
   no miss, registrar qual mudou. Custo: P (`packages/coding-agent/src/core/cache-stats.ts`). Novo; zero tokens.
2. **KA20. Guarda de prefixo em todo teste de sessão** (A): ligar a checagem de `prefix-continuity` no harness padrão
   da suíte. Custo: P (`packages/coding-agent/test/suite/harness.ts`). Reforça o zcode achado 02; registrado como
   extensão dele.
3. **KA21. Aviso de cache frio antes de enviar** (C): o aquecimento do Nycode resolve sem interromper o usuário.

## Veredito

Abordagens complementares; o Nycode ganha com o diagnóstico de causa (A) e com a guarda ampla nos testes.
