# 16. Adaptações aos modelos Kimi: Kimi Code x nycode

Escopo: o que cada harness faz especificamente para os modelos Kimi (K2.x, K3, K3.1) e se o nycode atende as exigências
publicadas pela Moonshot. Fatos externos verificados em `fontes.md`.

## Exigências da API Kimi (fontes oficiais)

1. K3 e K3.1: janela de 1.048.576 tokens; sempre pensam; `reasoning_effort` `low`/`high`/`max`; `reasoning_content`
   deve voltar nas mensagens do assistente em multi-turn e em laço de tools.
2. `kimi-k2.7-code` mantém pensamento histórico sempre (`thinking.keep = "all"` obrigatório); `kimi-k2.6` não mantém por
   padrão; não enviar `temperature` nos modelos de pensamento; `max_tokens >= 16000`.
3. Cache de contexto automático por prefixo, TTL padrão 5 min, opção `1h` por `prompt_cache_options` em K3/K3.1;
   acerto custa 1/10 da entrada. Prefixo estável, sem timestamps ou IDs no começo.
4. A série K2 fecha para novos usuários desde 2026-10-31 e será retirada até o fim de dezembro de 2026.

## Kimi Code

1. Protocolo Kimi sobre o OpenAI Chat (`packages/core/src/llm/builtin/provider/kimi/protocol.ts`), com
   `max_completion_tokens` (`:150`), normalização de schema de tool (`schema.ts`), upload de imagem e vídeo para
   `ms://` (`files.ts`) e classificação de cota (`errors.ts`).
2. Envia `prompt_cache_key` com o id da sessão (`packages/agent-core-v2/src/agent/profile/profileService.ts:501`,
   aplicado em `packages/core/src/llm/protocol/pipeline.ts:98-99`).
3. Thinking por capacidade do modelo: booleano ou lista de esforços, `always_thinking`, `thinking.keep = 'all'` por padrão
   no Kimi, overrides por `KIMI_MODEL_THINKING_*` (nota de `inventario/agent-core-v2-15.md`).
4. Cabeçalhos completos do host só para o provedor `kimi` (`hostHeaders: 'full'`); carga dinâmica de tools por mensagem
   de sistema (`select_tools`/`unload_tools`) quando o modelo declara suporte.

## nycode

1. Família Kimi em `packages/ai/catalog/families/kimi.ts`: `isKimiK3FamilyId` (`:10`), custo K3 (`:15-20`),
   `KIMI_OPENAI_COMPAT` com `thinkingFormat: "deepseek"` (`:23-29`) e `KIMI_K3_OPENAI_COMPAT` com
   `requiresReasoningContentOnAssistantMessages` e `reasoning_effort` (`:32-37`).
2. Provedores `kimi-coding` (`packages/ai/catalog/providers/kimi-coding.ts:18-55`, Chat Completions em
   `api.kimi.com/coding/v1`, custos implícitos de K3/K3.1/K2.7, níveis de esforço do models.dev, tools no meio da conversa
   para modelos estilo K3), `moonshotai` e `moonshotai-cn`, e Kimi K3 via Fireworks e GitHub Copilot.
3. `reasoning_content` volta ao provedor pelo campo registrado na assinatura do bloco de pensamento
   (`packages/ai/src/api/openai-completions.ts:1376-1385`), com `reasoning_content: ""` quando o compat exige
   (`:1423-1429`).
4. `prompt_cache_key` só para `api.openai.com` ou retenção longa com compat
   (`packages/ai/src/api/openai-completions.ts:840-854`); não vai para endpoints Kimi. O TTL de 1 h do harness
   (`extensions/prefix-cache-1h`) só marca `cache_control` estilo Anthropic, não `prompt_cache_options` do Kimi.
5. OAuth do Kimi Coding em `packages/ai/src/auth/oauth/kimi-coding.ts`.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| `reasoning_content` de volta | sim | sim, pela assinatura do bloco | empate |
| Esforço K3 | `low`/`high`/`max` | níveis do models.dev | empate |
| Chave de cache | `prompt_cache_key` = sessão | não enviada ao Kimi | Kimi; ganho real depende do roteamento do servidor (medir) |
| TTL 1 h | não usa `prompt_cache_options` | não usa | empate; oportunidade para ambos em sessões interativas |
| Mídia | upload `ms://` | base64 inline | Kimi em tamanho de requisição; exclusivo da plataforma |
| Retirada da K2 | catálogo remoto com aposentadoria | catálogo do models.dev | Kimi migra o padrão sozinho (área 17) |

## Impacto

- Tokens: `prompt_cache_options.ttl = "1h"` no prefixo de sessões interativas evita reescrever o prefixo após pausas de
  5 a 60 min (mesma lógica do `prefix-cache-1h` para Anthropic, que o próprio arquivo estima em ~48k tokens de prefixo).
- Assertividade: neutra.

## Candidatos a achado

1. **KD1. `prompt_cache_key` por sessão nos provedores Kimi** (A): habilitar no compat Kimi. Custo: P
   (`packages/ai/catalog/families/kimi.ts`). Novo; aceite exige medir `cacheRead` antes e depois numa sessão real.
2. **KD2. TTL de 1 h no prefixo para Kimi K3/K3.1** (A): estender `prefix-cache-1h` para `prompt_cache_options` em
   endpoints Kimi, só em sessão interativa. Custo: P (`extensions/prefix-cache-1h/index.ts`). Novo.
3. **KD3. Upload de mídia `ms://`** (C): exclusivo da plataforma Moonshot.
4. **KD4. Thinking booleano vs lista de esforços por modelo** (C): o nycode já mapeia esforços pelo models.dev.

## Veredito

O nycode já atende as exigências de protocolo dos modelos Kimi; faltam só ajustes de cache (chave e TTL) com ganho a
medir.
