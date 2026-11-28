# Achado 30 — Resiliência HTTP/WebSocket, Recuperação HTTP 401, CAs Customizadas e Identidade de Catálogo

- **Classificação**: **Classe B** (altera políticas de retry 401, fallback SSE/WS, resolução de credenciais `!cmd`, validação OAuth, TLS customizado e escopo de cache de catálogo em rede — zero tokens extras de prompt, porém muda comportamento de transporte e recuperação em falha, exigindo testes de transporte e eval pareada).
- **Prioridade no backlog**: #13 (Classe B — **P2**).

## 1. Como o Codex faz

1. **Recuperação reativa de HTTP 401 e falha negativa escopada**: `UnauthorizedRecovery` (`codex-rs/login/src/auth/manager.rs:2070-2225`) tenta primeiro `Reload` do armazenamento (caso outro processo já tenha renovado o token rotativo) e só então `RefreshToken` ou `ExternalRefresh`, cacheando falhas definitivas (`invalid_grant`) vinculadas ao snapshot atual.
2. **Helper externo assíncrono com grupo de processo, TTL e 64 KiB**: `codex-rs/http-headers-helper/src/lib.rs:21-120` roda o comando externamente em processo assíncrono isolado (`process_group(0)` / `JobObject`), com limite `MAX_HELPER_OUTPUT_BYTES = 64 KiB`, `HELPER_TIMEOUT = 10s` e `BearerTokenRefresher` com TTL (`refresh_interval_ms = 300_000`) + refresh em 401.
3. **Resiliência WebSocket e chave de roteamento completa**: `responses_websocket.rs` preserva `status`/`Retry-After` em erros encapsulados, fragmenta payloads antes do limite `1009` sem banir WS permanentemente na sessão, e `workspace_routing.rs:88-103` inclui `base_url`, headers de roteamento e `auth_revision` na chave da conexão.
4. **CAs corporativas, body limit, redirect seguro e Cloudflare 403**: `codex-rs/http-client/src/custom_ca.rs:1-65` normaliza blocos PEM `TRUSTED CERTIFICATE` em `SSL_CERT_FILE` para HTTP e WebSocket; `transport.rs` e `models.rs` aplicam `response_body_limit_bytes`; `route_aware_redirect.rs` remove headers sensíveis (`Authorization`, `Cookie`) em saltos cross-origin; `codex-rs/codex-api/src/api_bridge.rs:285-315` extrai `cf-ray`/`x-request-id` e substitui páginas 403 HTML do Cloudflare por mensagem legível.
5. **Identidade não-secreta do cache de modelos e RFC 6749**: `models_identity.rs` calcula SHA-256 não-secreto sobre `base_url`, catálogo e conta para invalidar `ModelsCache` em troca de conta; `oauth_session_token.rs` valida `expires_in > 0` e preserva `previous_token.refresh_token`.

## 2. Como o `nycode` faz

1. **Sem recuperação reativa em HTTP 401**: `packages/ai/src/api/openai-codex-responses.ts` e `provider-retry.ts` não recarregam `auth.json` nem renovam token após HTTP 401 fora da janela prévia de 5 min em `auth/resolve.ts`.
2. **Comando `!cmd` bloqueia event loop de forma síncrona por chamada**: `resolveConfigValueUncached` (`packages/coding-agent/src/core/resolve-config-value.ts:153-251`) usa `execSync`/`spawnSync` (timeout `10s`) em toda chamada de provedor quando configurado com `!cmd`, sem `TTL` configurável nem invalidação em 401 (ou com cache eterno em `executeCommand`).
3. **Blacklist permanente de WS e chave de pool incompleta**: em `packages/ai/src/api/openai-codex-responses.ts:1028-1036`, `recordWebSocketFailure` insere `sessionId` em `websocketSseFallbackSessions` banindo WebSocket até o fim da sessão no primeiro erro 1009/transiente; `acquireWebSocket` (`L1203-1285`) indexa o pool só por `(sessionId, accountId)`, omitindo `url` e revisão de auth, enquanto `getWebSocketConstructor` (`L1044-1075`) ignora `ProviderEnv` proxy no Node.
4. **Ausência de teto de stream JSON/erro, Cloudflare HTML bruto e `SSL_CERT_FILE` WS**: `remote-catalog-provider.ts` chama `response.json()` sem limite de bytes; `error-body.ts` chama `response.text()` antes de truncar `4000` chars de HTML Cloudflare sem extrair `cf-ray`; `http-dispatcher.ts` cria `EnvHttpProxyAgent` sem normalizar `TRUSTED CERTIFICATE` para `SSL_CERT_FILE` nem propagar para `WebSocket`.
5. **`ModelsStore` sem identidade de conta/endpoint e OAuth sem validação estrita**: `FileModelsStore` indexa apenas por `providerId`, restaurando catálogo antigo após troca de credencial/gateway; `oauth/openai-codex.ts:122-143` exige `refresh_token` novo mesmo no refresh RFC 6749 e imprime `JSON.stringify(json)` (com possível `access_token`) no erro, enquanto `radius.ts` e `anthropic.ts` aceitam `expires_in` ausente gravando `NaN`.

## 3. Diferença Concreta

As peças de rede/auth do `nycode` cobrem o caminho feliz de provedores públicos, mas acumulam pontos frágeis em redes corporativas (proxies TLS/`TRUSTED CERTIFICATE`, Cloudflare WAF, redirects cross-origin), troca de conta/endpoint e tokens rotacionados por processos paralelos.

## 4. Benefício e Custo

- **Benefício**: elimina abortos falsos por 401 após rotação concorrente, acaba com bloqueios de até 10s no event loop para credenciais `!cmd`, mantém ganho de latencia WebSocket após compactações, isola cache de catálogo por conta/endpoint e resolve TLS corporativo sem duplicar variáveis.
- **Custo em tokens**: `0` tokens extras; mensagens Cloudflare resumidas poupam tokens se erro aparecer em retry/log.
- **Custo em latência**: **ganho líquido** (elimina `execSync` síncrono e reconexão desnecessária para SSE após 1 erro isolado de WS).
- **Custo de manutenção**: médio (~250 linhas distribuídas em helpers de transporte `@nycode/ai` e `core`).

## 5. Riscos e Licença

- **Riscos**: tornar `resolveHeadersOrThrow` assíncrono exige propagar `async/await` em `ModelRuntime.prepareRequest` (já é `async`); invalidar 401 deve limitar-se a **1 retry** por requisição com lock para evitar loop infinito contra provedor que rejeite definitivamente a credencial.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); uso de `undici`, `node:crypto` e `node:child_process` (`spawn`) nativos.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/ai/src/api/openai-codex-responses.ts`: chavear `websocketSessionCache` por `(sessionId, accountId, url, authRevision)`, trocar blacklist permanente por cooldown/fallback por mensagem > limit, propagar `Retry-After`/`status` em erros WS e passar `ProviderEnv` proxy/CA no Node via dispatcher `undici`.
  - `packages/ai/src/auth/resolve.ts` e `packages/ai/src/utils/provider-retry.ts`: ciclo único `Reload -> RefreshToken` em 401 com cache de falha definitiva por snapshot.
  - `packages/coding-agent/src/core/resolve-config-value.ts`: substituir `execSync` síncrono por `spawn` assíncrono com `64 KiB` cap + TTL + invalidação em 401.
  - `packages/ai/src/utils/error-body.ts`, `packages/coding-agent/src/core/http-dispatcher.ts`, `packages/ai/src/models-store.ts` e `packages/ai/src/auth/oauth/*.ts`: detecção 403 Cloudflare + `cf-ray`, reader streaming limitado, normalização `SSL_CERT_FILE`, hash SHA-256 não-secreto de identidade no catálogo e validação estrita/sem vazamento em respostas OAuth.
- **Testes unitários e de integração**:
  - Servidor mock retornando 401 -> reload de `auth.json` atualizado recupera chamada sem falha ao usuário; erro 403 Cloudflare vira diagnóstico curto com `cf-ray`; erro WS 1009 aciona fallback SSE naquela chamada sem banir o resto da sessão; resposta HTTP gigante aborta antes de `response.json()`.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` com faux/mock servers em `packages/evals` e `bench` S2 (`docs/bench/RUNBOOK.md`).
  - **Suites**: suíte de transporte `@nycode/ai` + `bench` S2 (`terminal-bench@2.0`) sob carga multi-turno com compactação.
  - **Critério de aprovação**: `MARGIN = -0.10`, zero regressões de latência ou timeout em sessões WS/HTTP longas.
- **Critério de aceite**: `npm run check` + novos testes HTTP/WS/OAuth + eval pareada aprovada.
- **Rollback**: flags por componente (`websocketPermanentBlacklist`, `auth401Retry`) revertendo para comportamento atual em uma constante.
