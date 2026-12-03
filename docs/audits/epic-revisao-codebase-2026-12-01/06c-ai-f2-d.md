# 06c: packages/ai, fase 2, grupo F2-D (`src/api/openai` e `test/api/openai`)

Lane F2-D do épico de revisão. Prefixo dos achados: `U06-F2D`. Base: HEAD `65618908a`, árvore limpa nos caminhos
próprios (`git status --porcelain` vazio no início).

Caminhos próprios: `packages/ai/src/api/openai/**` e `packages/ai/test/api/openai/**`.

## Inventário

| Arquivo | Linhas (antes) | Lido | Achados |
| --- | --- | --- | --- |
| src/api/openai/openai-completions.lazy.ts | 4 | não | |
| src/api/openai/openai-completions.ts | 1806 | não | |
| src/api/openai/openai-prompt-cache.ts | 8 | não | |
| src/api/openai/openai-responses-shared.ts | 977 | não | |
| src/api/openai/openai-responses.lazy.ts | 4 | não | |
| src/api/openai/openai-responses.ts | 505 | não | |
| src/api/openai/openai-verbosity.ts | 23 | não | |
| test/api/openai/openai-verbosity.test.ts | 143 | não | |
| test/api/openai/xhigh.test.ts | 70 | não | |
| test/api/openai/openai-completions/openai-completions-non-null-assistant-content.test.ts | 119 | não | |
| test/api/openai/openai-completions/openai-completions-provider-stream-event.test.ts | 155 | não | |
| test/api/openai/openai-completions/openai-completions-raw-stop-reason.test.ts | 80 | não | |
| test/api/openai/openai-completions/openai-completions-response-model.test.ts | 140 | não | |
| test/api/openai/openai-completions/openai-completions-retry.test.ts | 140 | não | |
| test/api/openai/openai-completions/openai-completions-vllm-priority.test.ts | 93 | não | |
| test/api/openai/openai-completions/prompt-cache/openai-completions-cache-control-format.test.ts | 231 | não | |
| test/api/openai/openai-completions/prompt-cache/openai-completions-prompt-cache.test.ts | 364 | não | |
| test/api/openai/openai-completions/reasoning/openai-completions-reasoning-details.test.ts | 279 | não | |
| test/api/openai/openai-completions/reasoning/openai-completions-thinking-as-text.test.ts | 238 | não | |
| test/api/openai/openai-completions/reasoning/openai-completions-thinking-token-budget.test.ts | 202 | não | |
| test/api/openai/openai-completions/tools/openai-completions-empty-tools.test.ts | 312 | não | |
| test/api/openai/openai-completions/tools/openai-completions-tool-choice.test.ts | 1922 | não | |
| test/api/openai/openai-completions/tools/openai-completions-tool-result-images.test.ts | 197 | não | |
| test/api/openai/openai-responses/openai-responses-chatgpt-sign-in.test.ts | 77 | não | |
| test/api/openai/openai-responses/openai-responses-compat.test.ts | 620 | não | |
| test/api/openai/openai-responses/message-conversion/openai-responses-empty-tool-result.test.ts | 63 | não | |
| test/api/openai/openai-responses/message-conversion/openai-responses-foreign-toolcall-id.test.ts | 66 | não | |
| test/api/openai/openai-responses/message-conversion/openai-responses-input-transformations.test.ts | 172 | não | |
| test/api/openai/openai-responses/message-conversion/openai-responses-message-id.test.ts | 48 | não | |
| test/api/openai/openai-responses/message-conversion/openai-responses-tool-result-images.test.ts | 276 | não | |
| test/api/openai/openai-responses/prompt-cache/openai-responses-cache-affinity-e2e.test.ts | 31 | não | |
| test/api/openai/openai-responses/prompt-cache/openai-responses-prompt-cache.test.ts | 72 | não | |
| test/api/openai/openai-responses/reasoning/openai-responses-mid-convo-effort.test.ts | 207 | não | |
| test/api/openai/openai-responses/reasoning/openai-responses-reasoning-replay-e2e.test.ts | 477 | não | |
| test/api/openai/openai-responses/streaming/openai-responses-namespace.test.ts | 246 | não | |
| test/api/openai/openai-responses/streaming/openai-responses-partial-json-cleanup.test.ts | 132 | não | |
| test/api/openai/openai-responses/streaming/openai-responses-terminal-event.test.ts | 449 | não | |
| test/api/openai/openai-responses/streaming/openai-responses-usage-limit.test.ts | 68 | não | |

Acima de 800 linhas (medido): `openai-completions.ts` (1806), `openai-responses-shared.ts` (977),
`tools/openai-completions-tool-choice.test.ts` (1922).

## Achados

(a preencher)

## TDD

(a preencher)

## Estrutura

(a preencher)

## Mapa de renomeações

(a preencher)

## Tipagem estrita

(a preencher)

## Testes

(a preencher)

## Achados herdados

(a preencher)

## Ripples fora do escopo

(a preencher)

## Linhas de CHANGELOG

(a preencher)

## Docs a corrigir

(a preencher)

## Candidatos a teste de propriedade

(a preencher)

## O que não foi feito e por quê

(a preencher)

## Diário

- 2026-12-02: lane iniciada. Lidos o contrato, o brief e as seções de 06a/06b; partição confirmada (F2-D =
  `src/api/openai` + `test/api/openai/**`). Inventário criado. Próximo: baseline (testes dos diretórios, tsc simples
  e estrito, estrutura), depois leitura de `src/api/openai`.
