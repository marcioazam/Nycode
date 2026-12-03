# 09. Testes de invariantes: fixtures de protocolo e guarda de prefixo em toda a suíte

- Classe: **A** · Prioridade: P3 · Tamanho: M · Candidatos: KD8, KA20
- Áreas: [17. Multi-provedor](../comparacoes/17-multi-provedor.md), [14. Cache de prompt](../comparacoes/14-cache-de-prompt.md)

## O que o Kimi Code faz

1. Fixtures de protocolo em três camadas para cada wire (encode, decode, transporte HTTP contra servidor falso) e checagem
   de que stream e resposta não stream produzem a mesma sequência de eventos (`packages/core/test/llm/harness.ts`).
2. Todo teste de agente falha no `afterEach` se um turno quebrar o prefixo de cache do anterior
   (`packages/agent-core-v2/test/harness/prompt-cache-guard.ts:60`).

## Como o Nycode faz

Testes por caso em `packages/ai/test/` e provedor `faux` sem camada HTTP (`packages/ai/src/providers/faux.ts`). A checagem de
continuidade de prefixo existe em testes dedicados (`packages/coding-agent/test/suite/prefix-continuity.ts`, zcode achado
02), não em toda a suíte.

## Benefício

Regressões de protocolo e de cache aparecem no teste em vez de no custo da conta.

## Custo e riscos

Só testes. Risco: testes que mudam o prefixo de propósito precisam de opt-out explícito com motivo.

## Spec de execução

1. `packages/coding-agent/test/suite/harness.ts`: aplicar a checagem de `prefix-continuity` a toda sessão criada pelo harness,
   com `allowPrefixBreak(reason)` para os casos legítimos (compactação, troca de modelo).
2. `packages/ai/test/fixtures/<api>/`: pares `request.json`/`chunks.jsonl`/`events.json` por API; teste genérico que roda encode,
   decode e compara stream × não stream onde o provedor tem os dois modos.

## Aceite

Suíte verde com a guarda ligada; uma mudança proposital no prefixo (timestamp no system) faz um teste falhar.

## Rollback

Reverter os testes.
