# U06 F2-G: revisão de packages/ai/src/auth e packages/ai/test/auth

Lane F2-G, fase 2 de `packages/ai`. Base: `65618908a`, árvore limpa. Prefixo dos achados: `U06-F2G`.
Caminhos próprios: `packages/ai/src/auth/**` e `packages/ai/test/auth/**` (linhas F2-G das tabelas de 06a e 06b,
conferidas).

## Inventário

| Arquivo | Linhas | Lido | Achados |
| --- | --- | --- | --- |
| packages/ai/src/auth/context.ts | 45 | não | |
| packages/ai/src/auth/credential-store.ts | 67 | não | |
| packages/ai/src/auth/helpers.ts | 59 | não | |
| packages/ai/src/auth/resolve.ts | 374 | não | |
| packages/ai/src/auth/types.ts | 259 | não | |
| packages/ai/src/auth/oauth/load.ts | 87 | não | |
| packages/ai/src/auth/oauth/openai-codex.ts | 416 | não | |
| packages/ai/src/auth/oauth/radius.ts | 330 | não | |
| packages/ai/src/auth/oauth/token-validation.ts | 114 | não | |
| packages/ai/src/auth/oauth/trusted-url.ts | 10 | não | |
| packages/ai/src/auth/oauth/authorization-code/anthropic.ts | 318 | não | |
| packages/ai/src/auth/oauth/authorization-code/callback-server.ts | 185 | não | |
| packages/ai/src/auth/oauth/authorization-code/openai-chatgpt.ts | 312 | não | |
| packages/ai/src/auth/oauth/authorization-code/openrouter.ts | 172 | não | |
| packages/ai/src/auth/oauth/authorization-code/pkce.ts | 34 | não | |
| packages/ai/src/auth/oauth/device-code/device-code.ts | 98 | não | |
| packages/ai/src/auth/oauth/device-code/github-copilot.ts | 516 | não | |
| packages/ai/src/auth/oauth/device-code/kimi-coding.ts | 275 | não | |
| packages/ai/src/auth/oauth/device-code/meta.ts | 198 | não | |
| packages/ai/src/auth/oauth/device-code/xai.ts | 242 | não | |
| packages/ai/test/auth/auth-resolve.test.ts | 78 | não | |
| packages/ai/test/auth/oauth/jwt-and-oauth-validation.test.ts | 361 | não | |
| packages/ai/test/auth/oauth/oauth-auth.test.ts | 185 | não | |
| packages/ai/test/auth/oauth/openai-codex-oauth.test.ts | 679 | não | |
| packages/ai/test/auth/oauth/radius-oauth.test.ts | 215 | não | |
| packages/ai/test/auth/oauth/authorization-code/anthropic-oauth.test.ts | 299 | não | |
| packages/ai/test/auth/oauth/authorization-code/oauth-callback-server.test.ts | 261 | não | |
| packages/ai/test/auth/oauth/authorization-code/openai-chatgpt-oauth.test.ts | 196 | não | |
| packages/ai/test/auth/oauth/authorization-code/openrouter-oauth.test.ts | 321 | não | |
| packages/ai/test/auth/oauth/device-code/github-copilot-oauth.test.ts | 750 | não | |
| packages/ai/test/auth/oauth/device-code/kimi-coding-oauth.test.ts | 270 | não | |
| packages/ai/test/auth/oauth/device-code/meta-oauth.test.ts | 149 | não | |
| packages/ai/test/auth/oauth/device-code/oauth-device-code.test.ts | 145 | não | |
| packages/ai/test/auth/oauth/device-code/xai-oauth.test.ts | 336 | não | |

34 arquivos, 8.356 linhas. Nenhum acima de 800.

## Diário

- 2026-12-02: contrato, brief, 06a e 06b lidos; inventário feito. Próximo: baseline (testes de `test/auth`, tsc
  simples e estrito, estrutura), depois leitura de `src/auth` (raiz), `oauth/`, `authorization-code/`,
  `device-code/` e dos testes.
