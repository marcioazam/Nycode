# U06-F2A: revisão de packages/ai (src/api/anthropic e testes)

Lane F2-A da fase 2 de `packages/ai`. Base: HEAD `65618908a`, árvore limpa. Caminhos próprios:
`packages/ai/src/api/anthropic/**` e `packages/ai/test/api/anthropic/**` (linhas F2-A das tabelas de 06a e 06b,
conferidas). Prefixo dos achados: `U06-F2A`.

## Inventário

| Arquivo | Linhas | Lido | Achados |
| --- | --- | --- | --- |
| `packages/ai/src/api/anthropic/anthropic-messages.lazy.ts` | 4 | não | |
| `packages/ai/src/api/anthropic/anthropic-messages.ts` | 2301 | não | |
| `packages/ai/test/api/anthropic/anthropic-auth-token.test.ts` | 236 | não | |
| `packages/ai/test/api/anthropic/anthropic-context-management.test.ts` | 383 | não | |
| `packages/ai/test/api/anthropic/anthropic-message-threads.test.ts` | 577 | não | |
| `packages/ai/test/api/anthropic/anthropic-opus-4-8-smoke.test.ts` | 71 | não | |
| `packages/ai/test/api/anthropic/anthropic-sse-parsing.test.ts` | 741 | não | |
| `packages/ai/test/api/anthropic/anthropic-temperature-compat.test.ts` | 109 | não | |
| `packages/ai/test/api/anthropic/cache/anthropic-cache-prefix-and-checkpoints.test.ts` | 186 | não | |
| `packages/ai/test/api/anthropic/cache/anthropic-cache-write-1h-cost.test.ts` | 124 | não | |
| `packages/ai/test/api/anthropic/cache/anthropic-fallback-and-cache.test.ts` | 272 | não | |
| `packages/ai/test/api/anthropic/cache/anthropic-long-cache-retention-e2e.test.ts` | 145 | não | |
| `packages/ai/test/api/anthropic/federation/anthropic-federation-sdk.test.ts` | 119 | não | |
| `packages/ai/test/api/anthropic/federation/anthropic-federation.test.ts` | 192 | não | |
| `packages/ai/test/api/anthropic/thinking/anthropic-empty-thinking-signature-compat.test.ts` | 125 | não | |
| `packages/ai/test/api/anthropic/thinking/anthropic-force-adaptive-thinking.test.ts` | 109 | não | |
| `packages/ai/test/api/anthropic/thinking/anthropic-mid-conversation-effort.test.ts` | 266 | não | |
| `packages/ai/test/api/anthropic/thinking/anthropic-thinking-binding-e2e.test.ts` | 59 | não | |
| `packages/ai/test/api/anthropic/thinking/anthropic-thinking-disable.test.ts` | 172 | não | |
| `packages/ai/test/api/anthropic/tools/anthropic-eager-tool-input-compat.test.ts` | 127 | não | |
| `packages/ai/test/api/anthropic/tools/anthropic-eager-tool-input-e2e.test.ts` | 174 | não | |
| `packages/ai/test/api/anthropic/tools/anthropic-error-tool-result-images.test.ts` | 141 | não | |
| `packages/ai/test/api/anthropic/tools/anthropic-strict-tool-fallback.test.ts` | 335 | não | |
| `packages/ai/test/api/anthropic/tools/anthropic-strict-tool-schema.test.ts` | 150 | não | |
| `packages/ai/test/api/anthropic/tools/anthropic-tool-name-normalization.test.ts` | 320 | não | |

## Diário

- 2026-12-02: contrato, brief, 06a e 06b lidos; inventário criado (25 arquivos, 7.438 linhas). Próximo: baseline
  (testes dos diretórios, tsc simples e estrito, estrutura), depois leitura de `anthropic-messages.ts`.
