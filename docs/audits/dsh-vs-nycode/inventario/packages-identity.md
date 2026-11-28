# Inventário `dsh`: `packages-identity`

Total: **2** arquivos (205 linhas; `codigo`: 1, `teste`: 1, `gerado`: 0; `sem equivalente`: 1).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/identity/anonymous-user-id/src/index.ts` | codigo | `apps/p2/plugins/login/logins.ts` | [100L] Implementa getOrCreateAnonymousUserId (L68-100) e readPersistedId (L45-55) persistindo UUID v4 em .anonymous-user-id via abertura exclusiva wx. |
| `packages/identity/anonymous-user-id/tests/anonymous-user-id.spec.ts` | teste | `sem equivalente` | [105L] Testes de persistência, concorrência e fallback em memória. |
