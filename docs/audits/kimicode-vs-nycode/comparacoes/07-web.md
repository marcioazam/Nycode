# 07. Web (fetch e busca): Kimi Code x Nycode

Escopo: buscar páginas e pesquisar na web a partir do agente, com foco em SSRF e custo.

## Kimi Code

1. `FetchURL` (`packages/agent-core-v2/src/agent/tools/fetch-url`, 185 tokens de descrição) usa
   `MoonshotFetchURLProvider` (serviço gerenciado com OAuth) com recuo para o provedor local
   (`packages/agent-core-v2/src/app/web/providers/moonshot-fetch-url.ts:16`, `:27`).
2. O provedor local valida só o esquema `http:`/`https:` (`validateFetchUrl`,
   `packages/agent-core-v2/src/app/web/providers/local-fetch-url.ts:164`), segue até 10 redirecionamentos (`:25`) e lê até
   10 MiB (`:23`). Não bloqueia loopback nem endereços privados; os testes aceitam `127.0.0.1` e redirecionamento para
   `169.254.169.254` (nota de `inventario/agent-core-v2-20.md`).
3. `WebSearch` (`packages/agent-core-v2/src/agent/tools/web-search`, 119 tokens) depende do serviço da Moonshot ou de
   `search_url` em registro customizado (`apps/kimi-code/CHANGELOG.md`, 2.6.2).

## Nycode

1. Extensão `web` (`packages/coding-agent/src/extensions/web/index.ts`): bloqueia IP privado (`isPrivateAddress`, `:168`)
   e fixa o DNS resolvido no socket (`resolveAndPin`, `:196`), reavaliado a cada salto, até 5 redirecionamentos
   (`MAX_REDIRECTS`, `:210`, laço em `:336`).
2. Força HTTPS (`upgradeToHttps`, `:280`), relata redirecionamento para outro host em vez de seguir, cache de 15 min
   (`FETCH_CACHE_TTL_DEFAULT_MS`, `:373`) e resumo opcional por `prompt`.
3. Busca web fica com MCPs configurados pelo usuário (Perplexity, Exa e outros), não no núcleo.

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| SSRF | sem bloqueio de privado, sem DNS pinning | bloqueio + pinning por salto | nycode: o Kimi lê metadados de nuvem se o modelo for induzido |
| Redirecionamentos | 10, segue qualquer host | 5, relata troca de host | Nycode |
| HTTPS | não força | força | Nycode |
| Cache | não | 15 min | Nycode em custo |
| Busca | serviço do fornecedor | MCP do usuário | empate; o Kimi depende da conta Moonshot |

## Impacto

Sem ganho a importar. O Nycode é mais seguro e mais barato nesta área.

## Candidatos a achado

1. **KB16. Provedor gerenciado de fetch com recuo local** (C): específico da conta Moonshot; o Nycode já tem fetch
   próprio mais seguro.
2. **KB17. Fetch local sem guarda SSRF** (C): pior que o Nycode; registrado como contraexemplo.

## Veredito

O Nycode faz melhor; nada a portar.
