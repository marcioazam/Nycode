# 17. Multi-provedor, catálogo e retry: Kimi Code x nycode

Escopo: provedores e protocolos suportados, catálogo de modelos, classificação de erros, retry e proxy.

## Kimi Code

1. Protocolos em `packages/core/src/llm/protocol` (Anthropic, OpenAI Chat, Responses, Gemini, Kimi) e registro em
   `packages/agent-core-v2/src/llm-adapter/provider/provider-service.ts:18`; Bedrock desde a 2.7.0 e Vertex com ADC
   (`apps/kimi-code/CHANGELOG.md`, 2.7.0).
2. Catálogo por `kosongConfig` com registro remoto (`api.json`) e importação do models.dev; aposentadoria de modelo
   migra o padrão para o substituto (`retired_default`, nota de `inventario/agent-core-v2-19.md`) e sessões cujo modelo
   sumiu abrem com aviso (CHANGELOG 2.8.0). `api_key_env` impede trocar o endpoint para não vazar a chave
   (`packages/oauth`, `custom-registry.ts`).
3. Erros em 11 categorias (`packages/agent-core-v2/src/llm-adapter/contract/errors.ts`), separando 413 por bytes de 413
   por tokens e 429 de cota de 429 de rate limit (`classifyKimiQuotaError`,
   `packages/core/src/llm/builtin/provider/kimi/errors.ts:29`).
4. Retry até 10 tentativas por passo (`DEFAULT_MAX_RETRY_ATTEMPTS`, `packages/core/src/llm/policy/retry.ts:3`), 500 ms
   dobrando até 32 s com jitter de 25% e `Retry-After`; retry também quando o provedor devolve tool call inválida
   (CHANGELOG 2.8.0).
5. Proxy HTTP, HTTPS e SOCKS4/5, loopback sempre em `NO_PROXY` e propagação para processos filhos
   (`packages/agent-core-v2/src/_base/utils/proxy.ts:20`, `:56`, `:182`, `:228`).
6. Fixtures de protocolo em três camadas (encode, decode, transporte HTTP falso) e checagem de que stream e replay dão os
   mesmos eventos (`packages/core/test/llm/harness.ts`).

## nycode

1. Muitos provedores em `packages/ai/src/providers` (Anthropic, OpenAI, Azure, Bedrock, Vertex, Google, Kimi Coding,
   Moonshot, DeepSeek, Fireworks, Groq, Cerebras, Cloudflare e outros), catálogo gerado em `packages/ai/catalog/` e
   catálogo remoto (`packages/coding-agent/src/core/remote-catalog-provider.ts:157`,
   `modes/interactive/model-catalog-refresh.ts:46`); sem fluxo de aposentadoria com migração do padrão.
2. Classificação por regex sobre o texto do erro: overflow (`packages/ai/src/utils/overflow.ts:42`, `:66`, trata todo 413
   como overflow) e retry (`packages/ai/src/utils/retry.ts`, cota não repete, `:18-22`); política com backoff
   exponencial e jitter configurável em `settings.retry` (`retry.ts:168-179`).
3. Proxy só HTTP/HTTPS: SOCKS e PAC são recusados (`packages/ai/src/utils/node-http-proxy.ts:139`).
4. Provedor falso `faux` para testes (`packages/ai/src/providers/faux.ts`), sem camada HTTP real.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Amplitude de provedores | ~7 protocolos | dezenas de provedores | nycode |
| Aposentadoria de modelo | migra o padrão | não | Kimi: K2 sai em dezembro de 2026, sessões presas a modelo morto |
| 413 | bytes vs tokens | sempre overflow | Kimi: 413 por bytes (imagem grande) não deve compactar, deve degradar mídia |
| Tool call inválida do provedor | retry | erro como resultado | Kimi (ligado ao KA2) |
| SOCKS | sim | recusado | Kimi para redes corporativas |
| Testes de protocolo | fixtures comuns + isomorfismo | casos por arquivo | Kimi em cobertura sistemática |

## Candidatos a achado

1. **KD5. Separar 413 por bytes de overflow de tokens** (A): 413 com `request_too_large` por tamanho de corpo aciona
   degradação de mídia (KA8) em vez de compactação. Custo: P (`packages/ai/src/utils/overflow.ts`). Novo.
2. **KD6. Aviso e migração quando o modelo da sessão some do catálogo** (A): ao retomar sessão com modelo inexistente,
   avisar e pedir outro em vez de falhar. Custo: P-M (`core/model-registry.ts`, retomada de sessão). Novo.
3. **KD7. Proxy SOCKS e loopback automático em `NO_PROXY`** (A): aceitar `socks5://` via `undici` + `socks`.
   Custo: M e dependência nova (revisão de dependência obrigatória). Novo; o codex achado 13 trata proxy de egresso do
   sandbox, não proxy do cliente.
4. **KD8. Fixtures de protocolo com checagem stream × replay** (A): só testes. Custo: M (`packages/ai/test/`). Novo.
5. **KD9. Taxonomia tipada de erros** (C, duplicado): codex achado 22 (retry policy estruturada) e zcode achado 03 já
   cobrem.

## Veredito

O nycode cobre mais provedores; os ganhos são a distinção de 413, a migração de modelo retirado e SOCKS, todos classe A.
