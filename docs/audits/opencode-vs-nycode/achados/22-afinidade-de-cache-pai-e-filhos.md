# 22. Afinidade de cache: subagentes usam a chave de cache do pai

Classe: **B**. Prioridade: **P3**. Achado da leitura de 2026-11-30 (`leitura.md`, camada 3).

## Estado no main `025eaf3be` (2026-11-30)

**Aberto.** A chave de cache do OpenAI é o `sessionId` da própria sessão
(`packages/ai/src/api/openai-codex-responses.ts:333-334`); o subagente roda em processo próprio, com sessão própria.

## O que o OpenCode faz

- `packages/core/src/session/affinity.ts:5-8`: a chave que agrupa requisições para o roteamento de cache do provedor é a
  do pai para subagentes e a da origem para forks (`session.parentID ?? session.fork?.sessionID ?? session.id`).
- `packages/core/src/plugin/provider/openai.ts:330-331`: no ChatGPT (assinatura), o header `session-id` recebe essa
  chave, "so children share the parent's" cache.
- `packages/core/src/session/model-request.ts:333`: TODO para persistir a linhagem e fazer forks aninhados reusarem a
  chave da raiz.

## Como o nycode faz

`prompt_cache_key` = `sessionId` da sessão que faz a requisição; o filho de `subagent` tem a sua.

## Diferença

No OC as requisições do filho caem no mesmo roteamento de cache do pai; no nycode, não. Só importa em provedores cujo
cache depende de chave de roteamento (OpenAI, ChatGPT); a Anthropic cacheia por prefixo sem chave.

## Benefício

Hipotético: hit de cache no prefixo comum entre pai e filho (definições de tools e a parte estável do sistema). Sem
medição; no nycode o prompt do filho difere do pai (corpo do agente), o que reduz o prefixo comum.

## Custo

Tokens: 0. Manutenção: baixa (passar a chave do pai ao filho). Risco: não medido se uma chave compartilhada
por muitos filhos em paralelo piora a taxa de hit.

## Licença

MIT; reimplementação.

## Proposta

Medir antes: em `bench/`, sessões com subagentes em GPT via ChatGPT/OpenAI, `cacheRead` dos filhos com a chave do pai vs
a própria. Só implementar (passar a chave do pai no spawn do filho) se o ganho aparecer.

## Testes

Unitário: o filho recebe a chave do pai quando o flag está ligado.

## Plano de eval

`cacheRead / input` das requisições dos filhos, mesmo roteiro, com e sem a chave do pai.

## Aceite

Ganho de `cacheRead` nos filhos sem queda no pai.

## Rollback

Desligar o flag.
