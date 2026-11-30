# Inventário `dsh`: `packages-credentials`

Total: **18** arquivos (4397 linhas; `codigo`: 6, `teste`: 12, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/credentials/authorization/src/index.ts` | codigo | `packages/ai/src/models.ts` | [450L] Define AuthorizationService (L189-448) com registerFlow, begin, cancel, race de sinal e confirmação de commit via credentials/record-updated. |
| `packages/credentials/authorization/src/types.ts` | codigo | `packages/ai/src/auth/types.ts` | [91L] Declara tipos wire-safe AuthorizationMethod (L11), AuthorizationNotice (L19), AuthorizationPrompt (L43-62), AuthorizationSettlement (L73) e AuthorizationEntry (L82-91). |
| `packages/credentials/authorization/tests/authorization.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [533L] Testes de AuthorizationService cobrindo fluxo, recusa, cancelamento e commit. |
| `packages/credentials/authorization/tests/memory.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [70L] Stub MemoryCredentials (L20-70) em memória para testes de authorization. |
| `packages/credentials/credentials-local/src/index.ts` | codigo | `packages/coding-agent/src/core/auth-storage.ts` | [930L] Implementa persistência final de LocalCredentialProvider com escrita atômica 0o600, lock e reconciliação em L759-930. |
| `packages/credentials/credentials-local/tests/drain.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [101L] Testa drenagem de escritas pendentes no dispose. |
| `packages/credentials/credentials-local/tests/local.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [532L] Testa leitura, escrita, permissões e locks locais. |
| `packages/credentials/credentials-local/tests/migration.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [140L] Testa migração automática de formato plano para registros. |
| `packages/credentials/credentials-local/tests/records.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [349L] Testa CRUD, filtragem e metadados de registros. |
| `packages/credentials/credentials-local/tests/review-fixes.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [163L] Testa regressões de concorrência, EOF e remoção atômica. |
| `packages/credentials/credentials-local/tests/watcher.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [292L] Testa eventos reactivos via chokidar e reconciliação externa. |
| `packages/credentials/credentials/src/api-key.ts` | codigo | `packages/coding-agent/src/core/auth-storage.ts` | [42L] Exporta normalizeApiKey (L37-42) validando ASCII imprimível sem espaço (L16) para headers HTTP. |
| `packages/credentials/credentials/src/index.ts` | codigo | `packages/ai/src/auth/resolve.ts` | [341L] Define serviço abstrato CredentialProvider (L205-339), branding credentialRef/credentialKey (L31-117) e fallback resolveCredentialRef (L168-186). |
| `packages/credentials/credentials/src/types.ts` | codigo | `packages/ai/src/auth/types.ts` | [102L] Declara CredentialRef/CredentialKey (L14-29), ApiKeyRecord/GrantRecord (L37-60), CredentialInfo (L66-75) e eventos Cordis em Events (L77-101). |
| `packages/credentials/credentials/tests/api-key.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [35L] Testes unitários de normalizeApiKey para ASCII e caracteres inválidos. |
| `packages/credentials/credentials/tests/credentials.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [84L] Testes de branding credentialRef/isCredentialKeySegment e CRUD de CredentialProvider. |
| `packages/credentials/credentials/tests/memory.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [92L] Implementação MemoryCredentials (L18-92) em memória para testes de credentials. |
| `packages/credentials/credentials/tests/reference-fallback.spec.ts` | teste | `packages/coding-agent/src/core/auth-storage.ts` | [50L] Testes de fallback de resolveCredentialRef para launchEnvironment sem serviço. |
