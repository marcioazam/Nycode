# 06. Chave de cache por sessão e TTL de 1 h nos provedores Kimi

- Classe: **A** · Prioridade: P2 · Tamanho: P · Candidatos: KD1, KD2
- Área: [16. Adaptações aos modelos Kimi](../comparacoes/16-adaptacoes-modelos-kimi.md)

## O que o Kimi Code faz

Envia `prompt_cache_key` com o id da sessão em todos os protocolos OpenAI-compatíveis, inclusive o Kimi
(`packages/agent-core-v2/src/agent/profile/profileService.ts:501`, aplicado em `packages/core/src/llm/protocol/pipeline.ts:98-99`).
Não usa o TTL de 1 h que a API Kimi oferece.

Fatos da API (fontes em `fontes.md`): cache de contexto automático por prefixo, TTL padrão 5 min; `prompt_cache_options.ttl`
aceita `5m` ou `1h` em `kimi-k3` e `kimi-k3.1-pro`; acerto custa 1/10 da entrada (US$ 0,30 contra 3,00/MTok no K3);
escrita de 1 h custa US$ 6/MTok contra 3 na de 5 min.

## Como o Nycode faz

`prompt_cache_key` só vai para `api.openai.com` ou retenção longa com compat (`packages/ai/src/api/openai-completions.ts:840-854`);
endpoints Kimi não recebem. O `prefix-cache-1h` só marca `cache_control` estilo Anthropic
(`packages/coding-agent/src/extensions/prefix-cache-1h/index.ts:17-34`).

## Benefício

Sessões interativas com pausas de 5 a 60 min deixam de reescrever o prefixo inteiro no K3/K3.1: num prefixo de 48k tokens,
cada pausa paga 48k × US$ 0,30 em vez de 48k × US$ 3,00 (US$ 0,13 de economia por pausa), ao custo único de US$ 0,14 a
mais na escrita de 1 h. Compensa a partir de duas pausas por hora, a mesma conta do guia oficial.

## Custo e riscos

Baixo. O efeito de `prompt_cache_key` no roteamento do servidor Kimi não está documentado; por isso o aceite exige medição.

## Spec de execução

1. `packages/ai/catalog/families/kimi.ts`: compat Kimi com `promptCacheKeyMode: "enabled"` (ou equivalente) para enviar a
   chave da sessão; regenerar `models.generated.ts`.
2. `prefix-cache-1h`: em payload Chat Completions para modelos da família K3 (`isKimiK3FamilyId`), definir
   `prompt_cache_options: { ttl: "1h" }` sob as mesmas regras de hoje (só sessão interativa, nunca subagente).
3. Testes: payload de K3 interativo contém `prompt_cache_options.ttl = "1h"` e `prompt_cache_key`; subagente não contém.

## Aceite

Sessão real em `kimi-coding` com duas pausas de 6 min: `cacheRead` do turno após a pausa > 0 com a mudança e 0 sem ela
(registrar números no PR). Sem ganho medido, não ligar o TTL.

## Rollback

Desligar por `harness.prefixCache1h = false` ou reverter.
