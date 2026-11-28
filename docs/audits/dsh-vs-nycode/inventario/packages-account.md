# Inventário `dsh`: `packages-account`

Total: **23** arquivos (5482 linhas; `codigo`: 9, `teste`: 14, `gerado`: 0; `sem equivalente`: 9).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/account/deepseek-account/src/client-metadata.ts` | codigo | `sem equivalente` | [56L] Monta headers em desktopClientHeaders (L26-29) e platformClientHeaders (L37-46), mescla cookies (mergePlatformCookies, L9-19) e converte locale (platformWireLocale, L54-56). |
| `packages/account/deepseek-account/src/details.ts` | codigo | `apps/p2/plugins/radius/brain.ts` | [79L] Consulta perfil e resumo de saldo CNY/USD em readAccountDetail (L71-79) projetando dados via projectProfile (L28-35). |
| `packages/account/deepseek-account/src/index.ts` | codigo | `apps/p2/plugins/login/logins.ts` | [876L] Serviço Cordis DeepSeekAccount (L106-870) gerenciando estado (getState, L208-220), credenciais (resolveRequestCredential, L456-498), fluxo PKCE em run (L735-828) e notificações (L259-331). |
| `packages/account/deepseek-account/src/logout.ts` | codigo | `apps/p2/plugins/login/logins.ts` | [38L] Revoga sessão no servidor usando política de retry LogoutRetryPolicy (L6-10) em revokeAccount (L21-38). |
| `packages/account/deepseek-account/src/notifications.ts` | codigo | `sem equivalente` | [98L] Lê lista/conteúdo e envia eventos de notificações da plataforma em readNotifications (L53-67), readNotificationContent (L78-83) e sendNotificationEvent (L95-98). |
| `packages/account/deepseek-account/src/protocol.ts` | codigo | `packages/ai/src/auth/resolve.ts` | [279L] Camada HTTP da plataforma com header x-dsh-auth-token (ACCOUNT\_TOKEN\_HEADER, L6), platformOrigin (L26-35) e platformRequest (L193-262) sem redirects e limite de 64KiB. |
| `packages/account/deepseek-account/src/types.ts` | codigo | `packages/ai/src/auth/resolve.ts` | [149L] Define contratos de sessão, perfil, saldo e credenciais (AccountClientMetadata L7-13, AccountView L38-42, AccountRequestCredential L118-137, PlatformSession L140-149). |
| `packages/account/deepseek-account/tests/account-stub.ts` | teste | `sem equivalente` | [38L] Stub accountStub (L21-38) de conta autenticado para testes. |
| `packages/account/deepseek-account/tests/account.spec.ts` | teste | `apps/p2/plugins/login/logins.ts` | [1895L] Testes de login PKCE, callbacks, credenciais, expiração e perfil. |
| `packages/account/deepseek-account/tests/authorization-response.spec.ts` | teste | `sem equivalente` | [18L] Testes de erro 40003 em autorização de conta. |
| `packages/account/deepseek-account/tests/client-headers.spec.ts` | teste | `sem equivalente` | [20L] Testes de cabeçalhos x-client-\* e locale Platform. |
| `packages/account/deepseek-account/tests/details.spec.ts` | teste | `sem equivalente` | [12L] Testes de projeção de perfil e contato. |
| `packages/account/deepseek-account/tests/diagnostics.spec.ts` | teste | `apps/p2/src/runtime/logs.ts` | [303L] Testes de redação de segredos em logs diagnósticos. |
| `packages/account/deepseek-account/tests/logout.spec.ts` | teste | `packages/coding-agent/src/cli/auth-logout.ts` | [75L] Testes de retentativa exponencial no logout remoto. |
| `packages/account/deepseek-account/tests/notifications.spec.ts` | teste | `sem equivalente` | [630L] Testes de polling, conteúdo e ack de notificações. |
| `packages/account/deepseek-account/tests/origins.spec.ts` | teste | `sem equivalente` | [92L] Testes de isolamento entre platformOrigin e harnessOrigin. |
| `packages/account/deepseek-account/tests/remote.spec.ts` | teste | `apps/p2/plugins/login/server.ts` | [84L] Testes dos métodos typertRemote sem expor credenciais. |
| `packages/account/deepseek-auth/src/index.ts` | codigo | `packages/ai/src/auth/resolve.ts` | [257L] Serviço DeepSeekAuth (L97-255) ordena billing api-key/account via candidates (L140-142) e authorize (L153-165), vinculando origens e DEEPSEEK\_BASE\_URL. |
| `packages/account/deepseek-auth/src/types.ts` | codigo | `packages/ai/src/auth/types.ts` | [115L] Contratos DeepSeekAuthRequest (L37-55), DeepSeekAuthorization (L58-80), DeepSeekAuthCandidate (L83-102) e DeepSeekAuthUnresolved (L105-115) exclusivos do Host. |
| `packages/account/deepseek-auth/tests/authorize.spec.ts` | teste | `packages/ai/src/auth/resolve.ts` | [137L] Testes de resolução de API key e conta. |
| `packages/account/deepseek-auth/tests/candidates.spec.ts` | teste | `packages/coding-agent/src/core/model-runtime.ts` | [115L] Testes de ordem de cobrança e conexões por rota. |
| `packages/account/deepseek-auth/tests/destinations.spec.ts` | teste | `packages/ai/src/utils/host.ts` | [57L] Testes de validação de destino e DEEPSEEK\_BASE\_URL. |
| `packages/account/deepseek-auth/tests/harness.ts` | teste | `sem equivalente` | [59L] Fixture Cordis com planos de credenciais para testes. |
