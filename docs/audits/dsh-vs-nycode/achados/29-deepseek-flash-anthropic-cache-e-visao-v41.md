# Achado 29: Rota `/anthropic` no `deepseek-flash` para cache `in-history` / `addition-only` e fórmula visual V4.1

## O que o `dsh` faz

Em `packages/llm/llm-deepseek`, o adaptador DeepSeek aponta para o endpoint Anthropic Messages (`PUBLIC_BASE_URL = 'https://api.deepseek.com/anthropic'` em `model-info.ts` + `models.ts:1-23`) e explora duas otimizações ausentes no `nycode`:
1. **Estabilidade de KV cache para `deepseek-flash`**: declara `systemPromptUpdate: 'in-history'` e `toolUpdate: 'addition-only'` (`models.ts:5-23`, `serialize.ts:55-169`), serializando mudanças dinâmicas de ferramentas com `defer_loading: true` e blocos `{ type: 'tool_addition' | 'tool_removal', tool: { type: 'tool_reference', name } }`, preservando o prefixo cacheado no servidor entre turnos.
2. **Calculadora visual exata DeepSeek V4.1** (`image-tokens.ts:1-157`): `deepSeekRequestImageDimensions(w, h)` e `deepSeekImageTokens(w, h)` implementam a grade oficial de patch `14px`, piso total `544x544`, downsample `3:1` por eixo e teto de `1024` tokens por imagem, além de reforço HTTP `redirect: 'error'` e validação estrita de `baseURL` (`config.ts:335-339`).

## Como o `nycode` faz hoje

1. Em `packages/ai/catalog/providers/deepseek.ts:1-56`, tanto `deepseek-flash` quanto `deepseek-v4-pro` usam `api: "openai-completions"` em `https://api.deepseek.com` com `supportsMidConvoSystemMessages: true` ativado somente no `deepseek-v4-pro` (ausente no `deepseek-flash`). Qualquer alteração mid-convo no system prompt ou lista de ferramentas do `deepseek-flash` pela rota completions tende a invalidar o prefixo cacheado.
2. Em `packages/ai/src/utils/estimate.ts:15-44`, toda imagem usa constante fixa `ESTIMATED_IMAGE_CHARS = 4800` (~`1372` tokens com `3.5` chars/token), superestimando sistematicamente em pelo menos `+348` tokens cada imagem sob DeepSeek V4.1 (cujo teto real é `1024` tokens).
3. As extensões proprietárias em `packages/llm/llm-deepseek` (upload de `dsh_session_log`, `dsh_plugin_packages`, `x-deepseek-harness-user-id`, `request-extensions.ts`) ficam estritamente **rejeitadas** ([rejeitados.md#c14](../rejeitados.md#c14-extensões-proprietárias-da-api-deepseek-deepseek-account-dsh_session_log-headers)).

## Diferença concreta

1. **Rotawire e KV cache em `deepseek-flash`**: `dsh` usa `/anthropic/v1/messages` + `in-history` + `addition-only`/`tool_reference`; `nycode` usa `openai-completions` sem `supportsMidConvoSystemMessages` no `flash` (embora `anthropic-messages.ts` no `@nycode/ai` já exista para Anthropic).
2. **Contabilidade visual**: `dsh` calcula exatamente `<= 1024` tokens via grade `14px`; `nycode` superestima toda imagem em `4800 chars` fixos, podendo antecipar compactações desnecessariamente em sessões visuais.
3. **Transporte seguro**: `dsh` exige `redirect: 'error'` em fetch autenticado; `nycode` deve garantir a mesma recusa no transporte de API (`nycode-messages.ts`). *(Rejeitamos a camada de Files API `/v1/files` stateful em `files-v3.json` por custo de manutenção desproporcional no CLI.)*

## Classificação

**Classe B** — Altera formato wire da API (`openai-completions` vs `anthropic-messages`), suporte a `strict` tools/delta mid-convo e disparo de compactação por contabilidade visual: requer eval comparativo controlado antes de trocar catálogo padrão.

## Benefício esperado

- Economia expressiva de `cacheRead` (até dezenas de vezes mais barato que `input` não cacheado) em sessões `deepseek-flash` quando ferramentas deferidas ou contexto dinâmico entram ao longo da conversa.
- Redução de compactações prematuras e pixels excedentes ao alinhar o resize e a contagem de tokens de imagem à grade `14px` / teto `1024` da DeepSeek V4.1.

## Custo

- **Tokens/turno**: `0` fixos no Turno 1 se não carregar ferramentas extras; potencial redução líquida de `input` + aumento de `cacheRead`.
- **Latência**: neutra ou menor (maior hit de KV cache reduz prefill no provedor).
- **Manutenção**: média em `packages/ai/catalog/providers/deepseek.ts`, `packages/ai/src/api/anthropic-messages.ts` e `packages/ai/src/utils/estimate.ts`.

## Riscos e modos de falha

- A rota `/anthropic` da DeepSeek pode divergir do endpoint `openai-completions` quanto a `strict` JSON Schema ou formato de erros/thinking em certos proxies de terceiros: manter opção separada no catálogo e só comutar após validação A/B em eval.
- Imagens enviadas com redimensionamento incompatível caso provedores intermediários (ex.: OpenRouter) usem outro modelo: aplicar a calculadora V4.1 estritamente nos modelos `deepseek` nativos compatíveis.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Matemática pura (`image-tokens.ts`) e ajuste de catálogo sem código proprietário de nuvem (`C14` fora).

## Proposta para o `nycode`

1. Extrair a matemática pura de `deepSeekImageTokens(w, h)` e `deepSeekRequestImageDimensions(w, h)` (`image-tokens.ts:1-157`) para `packages/ai/src/utils/estimate.ts` (aplicada quando o modelo usar perfil visual DeepSeek V4.1) e calibrar `inputLimits.images.resize` em `packages/ai/catalog/providers/deepseek.ts`.
2. Garantir `redirect: "error"` em `fetch` autenticado dos clientes da família Messages em `packages/ai/src/api/` e rejeitar credenciais em query/fragment no `baseUrl`.
3. Em ramo experimental de eval, testar `deepseek-flash` sobre `api: "anthropic-messages"` (`baseUrl: "https://api.deepseek.com/anthropic"`) com `supportsMidConvoSystemMessages: true` e `toolUpdate` `addition-only` (`defer_loading: true` / `tool_reference`) no `anthropic-messages.ts`, **sem** portar `request-extensions.ts`, `dsh_session_log` ou `files-v3.json`.

## Testes necessários

- Testes unitários em `packages/ai/test/` verificando convergência da fórmula `deepSeekImageTokens` (< `544x544`, proporções extremas, teto `1024`), serialização `tool_reference`/`defer_loading` e recusa de HTTP 302 em `fetch` autenticado.

## Plano de eval

- **Métrica**: taxa de acerto em tarefas com carga dinâmica de ferramentas (`tool_search` / `plan-mode`) e sessões multi-imagem, `cacheRead` / `cacheWrite` / `input` tokens e custo total USD.
- **Onde rodar**: suíte comparativa A/B em `packages/evals` e `bench/` usando modelos DeepSeek configurados pelo usuário (`deepseek-flash` atual `openai-completions` vs candidato `anthropic-messages` + fórmula visual V4.1), nunca re-executando referências guardadas (`cc-vanilla` nem o braço de referência upstream armazenado).
- **Critério**: `cacheRead` hit-rate significativamente maior sem regressão na taxa de chamada de tools (IC BCa 90% >= `-0.10`, mediana custo <= `0.95`).

## Critérios de aceite e rollback

- **Aceite**: `npm run check`, testes em `packages/ai` e eval comparativo aprovados.
- **Rollback**: manter `api: "openai-completions"` para `deepseek-flash` em `packages/ai/catalog/providers/deepseek.ts`.

## Prioridade

**Alta (Classe B)** — Otimização direta para modelos DeepSeek que pode reduzir drasticamente cache miss no `deepseek-flash`.
