# Inventário `dsh`: `packages-settings`

Total: **12** arquivos (1522 linhas; `codigo`: 4, `teste`: 8, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/settings/settings/src/index.ts` | codigo | `packages/coding-agent/src/core/settings-manager.ts` | [432L] SettingsForms (L223-430) projeta formularios volateis com CAS e importa settings.yaml. |
| `packages/settings/settings/src/redact.ts` | codigo | `packages/coding-agent/src/core/bug-report.ts` | [116L] redactSecrets (L106-116) e walk (L51-95) removem role('secret') gerando mapa de slots. |
| `packages/settings/settings/src/schema.ts` | codigo | `packages/coding-agent/src/core/settings-schema.ts` | [79L] Extrai volatileForm (L37-47), projeta projectForm (L59-67) e valida isVolatilePath (L74-79). |
| `packages/settings/settings/src/types.ts` | codigo | `packages/coding-agent/src/core/settings-schema.ts` | [77L] Define vistas SettingsNamespaceView (L22-45), SettingsPathOpView e evento settings/document-updated. |
| `packages/settings/settings/tests/configuration-fixture.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [63L] Fixture de perfil real com ConfigEditor, Settings e HMR. |
| `packages/settings/settings/tests/configuration-inheritance.spec.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [91L] Testes de heranca de configuracoes em grupos e inserts. |
| `packages/settings/settings/tests/configuration.spec.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [369L] Testes de update, mutate, revisao CAS e importacao YAML. |
| `packages/settings/settings/tests/editor-failures.spec.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [34L] Testes de falhas de leitura YAML antes do commit. |
| `packages/settings/settings/tests/live-config.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [60L] Auxiliar liveConfig e omitsGeneratedPage para testes ao vivo. |
| `packages/settings/settings/tests/profile-composition.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [39L] Auxiliar profileComposition para montar perfis em disco. |
| `packages/settings/settings/tests/redact.spec.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [120L] Testes unitarios de redacao estrutural redactSecrets em containers. |
| `packages/settings/settings/tests/schema.spec.ts` | teste | `packages/coding-agent/src/core/settings-manager.ts` | [42L] Testes de volatileForm, projectForm, plainConfig e \_\_jsExpr. |
