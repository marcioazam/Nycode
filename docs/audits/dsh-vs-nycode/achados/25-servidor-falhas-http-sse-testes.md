# Achado 25: Servidor HTTP/SSE loopback determinístico para injeção de falhas em testes

## O que o `dsh` faz

Em `packages/test-support/llm-mock-server/src/index.ts:15-100,643-725`, o `dsh` mantém um servidor `node:http` programável (`startMockLlmServer`) sem dependências externas para testar transportes HTTP/SSE reais em loopback com 24 comportamentos determinísticos de falha: `connection_reset` (`socket.destroy()`), `stream_disconnect`, `partial_eof`, `partial_disconnect`, `stall`, `empty`, `empty_body`, `malformed_json`, `malformed_event`, `wrong_content_type`, `rate_limit` com `Retry-After`, `context_overflow`, `quota_exceeded`, `slow_success` e `random` por PRNG determinístico com semente.

## Como o `nycode` faz hoje

1. `packages/ai/src/providers/faux.ts:459-515` (`createFauxCore`) simula respostas do modelo inteiramente em memória via streams locais (`EventStream`), sem abrir sockets TCP, cabeçalhos HTTP ou parser SSE reais.
2. `packages/evals/evals/acme-server.ts:55-154` (`createAcmeServer`) sobe um servidor HTTP local apenas para caminho feliz (`/v1/chat/completions` SSE e `/generate` NDJSON) e códigos estáticos 401/404/415/422. Falta um fixture HTTP/SSE compartilhado na suíte `packages/ai/test/` para exercitar reset TCP mid-stream, `Retry-After`, `EMPTY_RESPONSE` e `stall` em cima da rede loopback.

## Diferença concreta

1. **Testes sobre fio HTTP/SSE real**: `dsh` testa `connection_reset`, `partial_eof`, chunks UTF-8 partidos, `stall` abortável e sequência determinística de retries sobre `node:http` real; `nycode` testa lógica em memória no `faux.ts`.
2. **Escopo mínimo**: rejeitamos o binário CLI standalone e wrapper `cli.ts`/`bin.ts` para processos externos/Python do `dsh`, adotando apenas um helper interno programável em `packages/ai/test/` (zero chaves reais, 100% offline).

## Classificação

**Classe A** — Infraestrutura interna exclusivamente de testes (`packages/ai/test/`), `0` tokens e `0` impacto no binário de produção ou no modelo.

## Benefício esperado

- Aumenta a confiança nas regressões de parser SSE, backoff (`Retry-After`, `retry-after-ms`), detecção de overflow e eventual retry de `EMPTY_RESPONSE` ([11](11-guarda-repeticao-tool-e-retry-resposta-vazia.md)) sem depender de rede externa nem gastar tokens pagos (`AGENTS.md`).

## Custo

- **Tokens/turno**: `0`.
- **Latência**: milissegundos em loopback nos testes de transporte.
- **Manutenção**: baixa (~200 linhas puras usando apenas `node:http`/`node:net` em helper de teste).

## Riscos e modos de falha

- Testes com timers `stall`/`slow_success` podem ficar lentos ou flakey em CI se usarem delays reais longos: parametrizar delays curtos (`10–50 ms`) e `AbortSignal` explícito do teste, sem portas fixas (sempre `port: 0`).

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Helper reescrito diretamente em `packages/ai/test/`.

## Proposta para o `nycode`

1. Criar helper reutilizável `packages/ai/test/http-sse-fault-server.ts` baseado em `node:http` (`server.listen(0, "127.0.0.1")`) suportando sequência programável de comportamentos (`success`, `connection_reset`, `stream_disconnect`, `partial_eof`, `stall`, `empty_body`, `malformed_event`, `wrong_content_type`, `rate_limit` + `Retry-After`, `context_overflow`, `quota_exceeded`) nos formatos wire OpenAI Completions, Anthropic Messages e `nycode-messages`.
2. Adicionar suíte em `packages/ai/test/` exercitando `anthropic-messages`, `openai-completions`, `nycode-messages` e utilitários de retry/overflow sobre sockets loopback reais.

## Testes necessários

- Suíte Vitest offline em `packages/ai/test/` cobrindo recuperação em `429 Retry-After`, corte mid-stream `partial_eof`, aborto durante `stall` e erro `wrong_content_type`.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**, 0 tokens pagos). Validar com `npm run check` e `./test.sh` em `packages/ai`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e suíte Vitest offline em `packages/ai` verdes sem `allowNetwork()`.
- **Rollback**: remover o arquivo auxiliar e teste em `packages/ai/test/`.

## Prioridade

**Baixa-Média (Classe A)** — Fortalece a suíte offline de rede de `@nycode/ai` sem alterar código de produção.
