# Achado 26: Política de proxy HTTP para `ALL_PROXY`, loopback e env vazios

## O que o `dsh` faz

Em `packages/util/http-proxy/src/policy.ts:30-200`, o `dsh` implementa uma política pura e determinística antes do transporte `undici`:
1. Defines `LOOPBACK_NO_PROXY = ['localhost', '127.0.0.1', '::1', '[::1]']` e isenta toda a faixa IPv4 `127.0.0.0/8` + IPv6 `::1` do proxy independentemente de `NO_PROXY`.
2. Trata variáveis de ambiente de proxy (`PROXY_ENV_NAMES` em `policy.ts`): strings vazias ou em branco em lowercase (`http_proxy=""`) **não** ocultam o equivalente uppercase (`HTTP_PROXY`).
3. Suporta fallback para `ALL_PROXY` / `all_proxy` quando `HTTP_PROXY`/`HTTPS_PROXY` estão ausentes.
4. Em `acceptProxyUrl`, sinaliza URLs `socks*` ou malformadas com diagnóstico seguro sem lançar exceção fatal nem vazar credenciais (`user:pass`) e mantém o tráfego direto em vez de derrubar todo o `fetch`.

## Como o `nycode` faz hoje

Em `packages/coding-agent/src/core/http-dispatcher.ts:1-113`, o `nycode` delega integralmente ao `EnvHttpProxyAgent({ allowH2: false, proxyTunnel: true })` do `undici` com `withUndiciErrorListener` e `undici.install()`. Embora o transporte Undici do `nycode` seja superior (`allowH2: false`, `autoSelectFamilyAttemptTimeout`, `undici.install()`), depender diretamente do parser `EnvHttpProxyAgent` herda quatro comportamentos problemáticos documentados no código do `dsh`: ignora `ALL_PROXY`, pode rotear loopback (`127.0.0.0/8`, `::1`) pelo proxy quando `NO_PROXY` é omitido, deixa `http_proxy=""` mascarar `HTTP_PROXY` e não isola falhas/esquemas `socks5://` sem credenciais no log.

## Diferença concreta

1. **Loopback e `ALL_PROXY`**: `dsh` garante bypass universal de `localhost`, `127.0.0.0/8` e `::1` e lê `ALL_PROXY`; `EnvHttpProxyAgent` no `nycode` não lê `ALL_PROXY` e exige `NO_PROXY` manual.
2. **Precedência env e tolerância a `socks*`**: `dsh` ignora strings lowercase vazias e evita falha abrupta ao encontrar `socks5://` sem vazar usuário/senha; `nycode` deixa o `EnvHttpProxyAgent` aceitar ou falhar sem diagnóstico sanitizado.
3. **Transporte mantido**: `nycode` mantém sua configuração Undici (`allowH2: false`, `proxyTunnel: true`, `withUndiciErrorListener`, `undici.install()`), combinando o melhor dos dois lados.

## Classificação

**Classe A** — Correção pura de camada de rede/proxy para aderência a padrões HTTP/ambiente; `0` tokens e `0` alteração no loop, ferramentas ou prompts do modelo.

## Benefício esperado

- Subprocessos, servidores MCP locais e mocks loopback (`127.0.0.1`, `::1`) nunca sofrem redirecionamento acidental para proxy corporativo.
- Ambientes que configuram `ALL_PROXY` passam a funcionar imediatamente na CLI do `nycode`.
- Falhas de URL inválida ou `SOCKS` geram diagnóstico legível sem expor segredos (`http://<credenciais>@proxy`) no terminal.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: zero (`< 0.1 ms` por origem resolvida em cache no `Agent` dispatcher).
- **Manutenção**: baixa (~180 linhas de política pura em módulo isolado).

## Riscos e modos de falha

- Divergência entre matcher de `NO_PROXY` por wildcard/CIDR e comportamento esperado pelos usuários de `EnvHttpProxyAgent`: cobrir os mesmos formatos padrão de `NO_PROXY` (`*`, `.domain`, IP/CIDR, porta opcional) em testes de paridade antes de trocar `EnvHttpProxyAgent` por `Agent` com `factory`.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática local integrada ao `undici` já existente no `nycode`.

## Proposta para o `nycode`

1. Criar `packages/coding-agent/src/core/http-proxy-policy.ts` (< 250 linhas, TypeScript erasable, zero dependências externas) com `resolveProxyPolicy`, `proxyForUrl`, `isLoopbackHost`, suporte a `ALL_PROXY`, skip de lowercase vazio/whitespace e validação segura de URL/`socks*` sem credenciais.
2. Em `packages/coding-agent/src/core/http-dispatcher.ts:45-113`, substituir `EnvHttpProxyAgent` por `undici.Agent` usando `factory` por origem selecionando `ProxyAgent` ou `Pool`/`Client` conforme `proxyForUrl(origin, policy)`, mantendo integralmente `allowH2: false`, `proxyTunnel: true`, `autoSelectFamilyAttemptTimeout: 2000`, `withUndiciErrorListener` e `undici.install()`.

## Testes necessários

- Testes Vitest offline com servidor `node:http` local verificando:
  - `127.0.0.1`, `127.0.0.53`, `[::1]`, `[::ffff:127.0.0.1]` e `localhost` sempre diretos mesmo sem `NO_PROXY`;
  - fallback para `ALL_PROXY`;
  - `http_proxy="   "` caindo para `HTTP_PROXY`;
  - `HTTPS_PROXY=socks5://<credenciais>@127.0.0.1:1080` emitindo aviso sem conter as credenciais enquanto `http:` segue usando `HTTP_PROXY`.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e suíte Vitest em `packages/coding-agent`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e testes HTTP/proxy verdes; cobertura >= 80% no diff.
- **Rollback**: restaurar `EnvHttpProxyAgent` em `packages/coding-agent/src/core/http-dispatcher.ts` e remover `http-proxy-policy.ts`.

## Prioridade

**Média (Classe A)** — Resolve bugs reais de ambientes com proxy corporativo/loopback sem alterar o comportamento do agente.
