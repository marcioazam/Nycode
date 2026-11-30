# 07. Provedores: 413 por bytes, modelo aposentado e proxy SOCKS

- Classe: **A** · Prioridade: P2 · Tamanho: P-M · Candidatos: KD5, KD6, KD7
- Área: [17. Multi-provedor, catálogo e retry](../comparacoes/17-multi-provedor.md)

## O que o Kimi Code faz

1. Separa HTTP 413 por tamanho de corpo (`APIRequestTooLargeError`, não repete, degrada mídia) de 413 com texto de estouro de
   tokens (compacta) (nota de `inventario/agent-core-v2-19.md`; `packages/core/src/llm/builtin/policy/media-degrade.ts:18`).
2. Modelo aposentado no catálogo remoto migra o padrão para o substituto; sessão cujo modelo sumiu abre com aviso e bloqueia o
   envio até escolher outro (CHANGELOG 2.8.0, 2.7.3).
3. Proxy HTTP, HTTPS e SOCKS4/5, loopback sempre em `NO_PROXY`, propagação para filhos
   (`packages/agent-core-v2/src/_base/utils/proxy.ts:20`, `:56`, `:182`, `:228`).

## Como o nycode faz

1. Todo 413 é overflow de contexto (`packages/ai/src/utils/overflow.ts:42`, `:66`): uma imagem de 20 MB que estoura o corpo
   dispara compactação, que não resolve, e a sessão segue falhando.
2. Catálogo gerado e catálogo remoto sem fluxo de aposentadoria.
3. SOCKS e PAC recusados (`packages/ai/src/utils/node-http-proxy.ts:139`).

A série K2 da Moonshot fecha para novos usuários desde 2026-10-31 e sai até o fim de dezembro de 2026 (fonte em `fontes.md`):
sessões fixadas em K2 vão encontrar o modelo ausente.

## Benefício

Erro certo para a causa certa; sessões antigas reabrem; redes corporativas com SOCKS passam a funcionar.

## Custo e riscos

SOCKS exige dependência nova (`socks` ou equivalente): revisão de dependência e licença obrigatória, lock exato, sem scripts
de instalação. Os outros dois itens não adicionam dependência. Zero tokens.

## Spec de execução

1. `overflow.ts`: 413 cujo corpo indica tamanho de requisição (`request_too_large` com `Request exceeds the maximum size`,
   corpo sem menção a tokens) vira `kind: "request_too_large"`; `agent-session.ts` trata esse tipo pelo achado 18 (mídia)
   quando houver mídia e falha com mensagem clara quando não houver.
2. Retomada de sessão: se `ModelRegistry` não acha o modelo salvo, avisar, manter a sessão aberta e exigir `/model` antes do
   próximo envio (modo interativo) ou falhar com código de saída próprio em `-p`.
3. SOCKS: `configureHttpDispatcher` aceita `socks5://`/`socks5h://`/`socks4://` via agente SOCKS do `undici` + pacote
   aprovado; acrescentar `localhost,127.0.0.1,::1` ao `NO_PROXY` efetivo.
4. Testes: tabela de corpos 413 → classificação; sessão com modelo inexistente abre e bloqueia envio; proxy SOCKS falso local.

## Aceite

Os três testes; revisão de dependência registrada no PR para o item 3 (pode sair num PR separado).

## Rollback

Reverter por item; nenhum estado persistido.
