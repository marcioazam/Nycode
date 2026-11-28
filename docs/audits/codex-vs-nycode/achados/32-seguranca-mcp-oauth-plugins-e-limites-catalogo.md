# Achado 32 — Segurança HTTP/OAuth no `@nycode/mcp`, Carregamento de `.mcp.json` e Limites de Catálogo

- **Classificação**: **Classe B** (bloqueia redirects HTTP `3xx` cross-origin e campos inválidos em config/OAuth, adiciona retry `invalid_scope`, carrega `.mcp.json` de plugins/projetos e oculta tools UI-only `_meta.ui.visibility` — exige testes de conformidade MCP e eval pareada).
- **Prioridade no backlog**: #15 (Classe B — **P1**).

## 1. Como o Codex faz

1. **Bloqueio de redirects cross-origin e downgrade HTTPS->HTTP em MCP**: `SameOriginRedirectHttpClient` (`codex-rs/rmcp-client/src/http_client_redirect.rs:35-178`) define `HttpRedirectPolicy::Stop` e valida cada `Location`: se `next_url.origin() != original_origin` ou se tentar HTTP não-loopback, aborta com erro explícito (evitando vazar headers customizados de `mcp.json`, códigos OAuth ou corpos POST `307`/`308`).
2. **Binding estrito de `issuer` e `client_id` em tokens salvos + validação de endpoint**: `validate_refresh_token_issuer` (`codex-rs/rmcp-client/src/oauth/issuer_binding.rs:84-124`) impede enviar `refresh_token` antigo quando um servidor troca de authorization server no PRM; `ema_auth_policy.rs` rejeita userinfo (`user:pass@`), fragmento `#` e `clientSecret` vazio; `ensure_no_inline_bearer_tokens` (`codex-rs/core/src/config/mod.rs`) impede tokens Bearer literais no arquivo de config.
3. **Carregamento de `.mcp.json` de plugins/projeto e retry sem scope**: `PluginMcpProvider` carrega `.mcp.json` de plugins instalados; `external-agent-migration/src/mcp.rs` suporta `.mcp.json` de repositório; `mcp/auth.rs` repete OAuth sem scopes quando scopes descobertos falham.
4. **Serialização de `tools/list_changed`, paginação limitada e visibilidade `_meta.ui.visibility`**: `ClientToolCatalog::refresh_after_notifications` serializa com lock + revisão + cooldown 5s; `pagination.rs` limita itens/cursor/timeout global; `tool_catalog.rs` filtra tools cuja visibilidade `_meta.ui.visibility` exclui `"model"`.

## 2. Como o `nycode` faz

1. **`fetch` com `redirect: "follow"` e sem binding de `issuer` no refresh**: `authorizedFetch` em `packages/mcp/src/transports/streamable-http.ts:352-374` e chamadas de metadados/token em `packages/mcp/src/oauth/{discovery,flow}.ts` usam `fetch` com redirects seguidos automaticamente — headers customizados de `mcp.json` (ex.: `x-api-key`) e corpos POST `307`/`308` seguem para outra origem. Em `oauth/flow.ts:438-452`, `existing.refresh_token` é enviado ao `discovered.authorizationServerUrl` sem verificar se `issuer` e `clientId` batem com os salvos, e `authorizeMcp` (`L468-492`) não tenta novo fluxo sem scope em `invalid_scope`.
2. **`.mcp.json` de plugins e da raiz do projeto ignorados**: `loadMcpConfig` (`packages/coding-agent/src/extensions/mcp/config.ts:145-158`) carrega apenas `<agentDir>/mcp.json` e `.nycode/mcp.json`, omitindo `.mcp.json` de plugins instalados e `.mcp.json` da raiz do repositório (apesar do prompt de confiança citar servidores MCP).
3. **Race em `tools/list_changed`, `listAll` sem teto agregado e exposição de UI tools**: em `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:399-401,459-469`, `notifications/tools/list_changed` dispara `void this.refreshTools(client)` concorrentemente; `McpClient.listAll` limita páginas sem teto agregado de itens ou prazo global; `registerTools` (`packages/coding-agent/src/extensions/mcp/index.ts:417-444`) registra todas as tools de `connection.tools` sem verificar `_meta.ui.visibility`, embora `resources.ts` já filtre recursos `ui://`.

## 3. Diferença Concreta

Enquanto `@nycode/mcp` já possui `MCP_OUTPUT_MAX_BYTES` (`output-limit.ts`) e validação básica de endpoints, falta isolamento contra redirects cross-origin com headers privados, binding de `issuer` em OAuth refresh, integração completa de `.mcp.json` de plugins/projetos e serialização/filtragem no catálogo dinâmico de tools.

## 4. Benefício e Custo

- **Benefício**: fecha vetor de exfiltração de headers/secrets MCP via redirect `3xx` ou troca de metadata AS; completa compatibilidade com plugins/repositórios usando `.mcp.json`; elimina corridas em servidores com múltiplas notificações `tools/list_changed` e reduz ruído ocultando tools exclusivamente visuais.
- **Custo em tokens**: **economia líquida** ao filtrar tools UI-only (`_meta.ui.visibility`) e ao manter `.mcp.json` via exposição padrão `codemode`/deferred (`0` tok extras quando inativo).
- **Custo em latência**: `0 ms` no caminho feliz.
- **Custo de manutenção**: médio (~150 linhas distribuídas entre `packages/mcp/` e `extensions/mcp/`).

## 5. Riscos e Licença

- **Riscos**: servidores MCP legítimos que redirecionam entre subdomínios distintos passariam a exigir configuração direta do host canônico (ou configuração explícita `allowCrossOriginRedirects` opt-in).
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); fetch `redirect: "manual"` e checagens TypeScript padrão em `@nycode/mcp`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/mcp/src/transports/streamable-http.ts` e `packages/mcp/src/oauth/{discovery,flow,provider}.ts`: wrapper `redirect: "manual"` exigindo mesma origem e bloqueando downgrade HTTP (rejeitar `3xx` cross-origin); vincular `issuer` + `clientId` ao token OAuth salvo; adicionar retry omitindo scopes quando `scopes_supported` descoberto falha com `invalid_scope`; validar userinfo/fragmento/`clientSecret` vazio em `packages/mcp/src/config.ts`.
  - `packages/coding-agent/src/extensions/mcp/config.ts`: ler `.mcp.json` de plugins habilitados e da raiz do projeto confiável (`enabledMcpjsonServers`).
  - `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts`, `index.ts` e `packages/mcp/src/client.ts`: serializar `refreshTools` com fila/revision, aplicar teto global de itens/bytes/timeout em `listAll`, e ignorar tools cujo `_meta.ui.visibility` seja array sem `"model"`.
- **Testes unitários e de integração**:
  - `mcp-conformance` / testes com servidor mock retornando `302` para outra origem (bloqueado), troca de `issuer` invalida refresh antigo, `tools/list_changed` em rajada preserva último catálogo, tool com `_meta.ui.visibility: ["ui"]` não entra no registro.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` (`docs/bench/RUNBOOK.md`).
  - **Suites**: `npm run check` + `mcp-conformance` + `packages/evals` validando tool search / codemode com servidores `.mcp.json` e filtragem `_meta.ui.visibility`.
  - **Critério de aprovação**: `100%` `mcp-conformance` PASS, `MARGIN = -0.10` em `evals`, zero regressões de tokens.
- **Critério de aceite**: testes MCP + `mcp-conformance` + `npm run check` verdes.
- **Rollback**: reverter carregamento de `.mcp.json` e wrapper de redirect via configuração isolada em `packages/mcp/`.
