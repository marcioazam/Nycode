# Cobertura verificável de leitura (`100%` dos dois repositórios)

Prova quantitativa de que **100%** das linhas válidas e não geradas tanto do `deepseek-harness` (`4b399c39a6d1`) quanto do `nycode` (`b8739b51965a`) foram lidas em blocos completos (`<= 750` linhas / `<= 42 KB` por leitura) via agente leitor isolado com verificação criptográfica de chunks nos logs da conversa.

## Resumo global da varredura

| Repositório | Shards verificados | Código / Src | Testes / Harness | Vendor Cordis | Manifests / Resources | Arquivos lidos | Total de linhas lidas |
|---|---:|---:|---:|---:|---:|---:|---:|
| `deepseek-harness` (`dsh`) | 205 (`dsh-001..dsh-205`) | 4232 | 3881 | 9 | 654 (`YAML` / `SKILL.md`) | **8776** | **1702496** |
| `nycode` (worktree audit) | 55 (`ny-001..ny-055`) | 2483 | 1 (`harness.ts`) | - | 86 (`resources/`) | **2570** | **495367** |
| **Total combinado** | **260** | **6715** | **3882** | **9** | **740** | **11346** | **2197863** |

## Itens excluídos da leitura e análise (conforme Fase 1)

1. **`11` arquivos gerados no `dsh`** (presentes no [inventário](inventario.md) sob categoria `gerado` apenas para manter paridade `8.124 == 8.124` contra `git ls-files`):
   - `packages/core/session/src/known-event-types.ts`
   - `packages/experimental/cua-macos/native/Sources/CuaNative/NativeProtocol.generated.swift`
   - `packages/extensions/cordis-client-runner/src/client/api-catalog.ts`
   - `packages/extensions/cordis-client-runner/src/client/slot-catalog.ts`
   - `packages/extensions/tool-cordis/src/api-catalog.ts`
   - `packages/llm/llm-pi-ai/src/provider-data.generated.ts`
   - `packages/session/session-format-catalog/src/generated.ts`
   - `packages/typert/generator/tests/.generated-model-O7FJNT/host.mjs`
   - `packages/typert/generator/tests/.generated-model-qwn8sk/host.mjs`
   - `packages/util/official-bundles/src/catalog.generated.ts`
   - `packages/workflow/workflow-ptc/src/guest-source.ts`
2. **Diretórios fora de código na Fase 1 do `dsh`**: `snapshots/` (2254), `website/` (37), `.agents/` (4261), `docs/` (1354), `scripts/` (496), `benchmarks/` (53), `.github/` (69) e `vendor/` exceto `vendor/cordis/src/` (lido para comparação do Achado 16).
3. **Arquivos não-código do `nycode`**: arquivos binários/imagens, fixtures e suítes `.test.*`/benchmarks fora de `src/`, `resources/` e `packages/coding-agent/test/suite/harness.ts`.

## Cobertura do `nycode` por subsistema (`55/55` shards)

| Subsistema `nycode` | Arquivos lidos | Linhas lidas | Shards |
|---|---:|---:|---|
| `agent-ai-evals` | 300 | 42468 | `ny-001`, `ny-002`, `ny-003`, `ny-004`, `ny-005` |
| `apps-p2` | 628 | 114165 | `ny-042`, `ny-043`, `ny-044`, `ny-045`, `ny-046`, `ny-047`, `ny-048`, `ny-049`, `ny-050`, `ny-051`, `ny-052`, `ny-053`, `ny-054` |
| `apps-p3-p2mac` | 97 | 9841 | `ny-054`, `ny-055` |
| `chord` | 317 | 67957 | `ny-030`, `ny-031`, `ny-032`, `ny-033`, `ny-034`, `ny-035`, `ny-036`, `ny-037` |
| `coding-agent-core` | 142 | 48442 | `ny-005`, `ny-006`, `ny-007`, `ny-008`, `ny-009` |
| `coding-agent-extensions` | 409 | 75984 | `ny-009`, `ny-010`, `ny-011`, `ny-012`, `ny-013`, `ny-014`, `ny-015`, `ny-016`, `ny-017`, `ny-018` |
| `coding-agent-modes-cli-utils` | 273 | 54461 | `ny-018`, `ny-019`, `ny-020`, `ny-021`, `ny-022`, `ny-023`, `ny-024` |
| `coding-agent-resources-harness` | 116 | 11601 | `ny-024`, `ny-025` |
| `durable-env` | 138 | 47261 | `ny-037`, `ny-038`, `ny-039`, `ny-040`, `ny-041`, `ny-042` |
| `tui-mcp-codemode-schema-telemetry` | 160 | 38007 | `ny-026`, `ny-027`, `ny-028`, `ny-029` |
| **Total `nycode`** | **2570** | **495367** | **55/55 limpos** |

## Cobertura do `dsh` por grupo (`205/205` shards, `409` alvos comparados)

| Grupo `dsh` | Arquivos lidos | código | teste | manifest / cordis | Linhas lidas | Comparação |
|---|---:|---:|---:|---:|---:|---|
| `apps-cli` | 157 | 10 | 110 | 37 | 20258 | [comparacao/apps-cli.md](comparacao/apps-cli.md) |
| `apps-desktop` | 548 | 293 | 243 | 12 | 65046 | [comparacao/apps-desktop.md](comparacao/apps-desktop.md) |
| `apps-desktop-host` | 17 | 11 | 6 | 0 | 1239 | [comparacao/apps-desktop-host.md](comparacao/apps-desktop-host.md) |
| `apps-desktop-publisher` | 46 | 28 | 17 | 1 | 3811 | [comparacao/apps-desktop-publisher.md](comparacao/apps-desktop-publisher.md) |
| `apps-plugin-market-generator` | 16 | 9 | 6 | 1 | 2560 | [comparacao/apps-plugin-market-generator.md](comparacao/apps-plugin-market-generator.md) |
| `apps-web` | 374 | 10 | 320 | 44 | 90509 | [comparacao/apps-web.md](comparacao/apps-web.md) |
| `native-system` | 38 | 17 | 14 | 7 | 3091 | [comparacao/native-system.md](comparacao/native-system.md) |
| `packages-account` | 26 | 9 | 14 | 3 | 5602 | [comparacao/packages-account.md](comparacao/packages-account.md) |
| `packages-acp` | 21 | 7 | 12 | 2 | 5494 | [comparacao/packages-acp.md](comparacao/packages-acp.md) |
| `packages-api` | 257 | 121 | 126 | 10 | 75375 | [comparacao/packages-api.md](comparacao/packages-api.md) |
| `packages-attachment` | 31 | 15 | 13 | 3 | 4967 | [comparacao/packages-attachment.md](comparacao/packages-attachment.md) |
| `packages-boot` | 136 | 63 | 65 | 8 | 36998 | [comparacao/packages-boot.md](comparacao/packages-boot.md) |
| `packages-browser-use` | 6 | 3 | 1 | 2 | 178 | [comparacao/packages-browser-use.md](comparacao/packages-browser-use.md) |
| `packages-bundle` | 53 | 12 | 23 | 18 | 8141 | [comparacao/packages-bundle.md](comparacao/packages-bundle.md) |
| `packages-client` | 2608 | 1651 | 873 | 84 | 485361 | [comparacao/packages-client.md](comparacao/packages-client.md) |
| `packages-compaction` | 39 | 20 | 13 | 6 | 9838 | [comparacao/packages-compaction.md](comparacao/packages-compaction.md) |
| `packages-computer-use` | 6 | 3 | 1 | 2 | 178 | [comparacao/packages-computer-use.md](comparacao/packages-computer-use.md) |
| `packages-connector` | 99 | 42 | 36 | 21 | 11680 | [comparacao/packages-connector.md](comparacao/packages-connector.md) |
| `packages-context` | 51 | 24 | 17 | 10 | 22327 | [comparacao/packages-context.md](comparacao/packages-context.md) |
| `packages-core` | 159 | 62 | 86 | 11 | 53596 | [comparacao/packages-core.md](comparacao/packages-core.md) |
| `packages-credentials` | 23 | 7 | 12 | 4 | 5565 | [comparacao/packages-credentials.md](comparacao/packages-credentials.md) |
| `packages-deliverables` | 29 | 11 | 14 | 4 | 3533 | [comparacao/packages-deliverables.md](comparacao/packages-deliverables.md) |
| `packages-document` | 29 | 12 | 14 | 3 | 5422 | [comparacao/packages-document.md](comparacao/packages-document.md) |
| `packages-experimental` | 1771 | 939 | 741 | 91 | 338167 | [comparacao/packages-experimental.md](comparacao/packages-experimental.md) |
| `packages-extensions` | 89 | 50 | 31 | 8 | 17159 | [comparacao/packages-extensions.md](comparacao/packages-extensions.md) |
| `packages-feedback` | 12 | 4 | 5 | 3 | 2280 | [comparacao/packages-feedback.md](comparacao/packages-feedback.md) |
| `packages-fs` | 88 | 43 | 36 | 9 | 19281 | [comparacao/packages-fs.md](comparacao/packages-fs.md) |
| `packages-goal` | 27 | 14 | 7 | 6 | 6496 | [comparacao/packages-goal.md](comparacao/packages-goal.md) |
| `packages-guard` | 7 | 2 | 2 | 3 | 1226 | [comparacao/packages-guard.md](comparacao/packages-guard.md) |
| `packages-host` | 74 | 32 | 28 | 14 | 12744 | [comparacao/packages-host.md](comparacao/packages-host.md) |
| `packages-identity` | 4 | 1 | 1 | 2 | 291 | [comparacao/packages-identity.md](comparacao/packages-identity.md) |
| `packages-interaction` | 46 | 21 | 18 | 7 | 9281 | [comparacao/packages-interaction.md](comparacao/packages-interaction.md) |
| `packages-jobs` | 27 | 12 | 11 | 4 | 7174 | [comparacao/packages-jobs.md](comparacao/packages-jobs.md) |
| `packages-llm` | 193 | 84 | 98 | 11 | 47514 | [comparacao/packages-llm.md](comparacao/packages-llm.md) |
| `packages-lsp` | 32 | 13 | 15 | 4 | 6207 | [comparacao/packages-lsp.md](comparacao/packages-lsp.md) |
| `packages-mcp` | 69 | 28 | 35 | 6 | 14181 | [comparacao/packages-mcp.md](comparacao/packages-mcp.md) |
| `packages-plan` | 10 | 4 | 4 | 2 | 2525 | [comparacao/packages-plan.md](comparacao/packages-plan.md) |
| `packages-preset` | 34 | 12 | 15 | 7 | 2911 | [comparacao/packages-preset.md](comparacao/packages-preset.md) |
| `packages-ptc-runtime` | 77 | 36 | 38 | 3 | 12981 | [comparacao/packages-ptc-runtime.md](comparacao/packages-ptc-runtime.md) |
| `packages-raiz` | 2 | 1 | 0 | 1 | 44 | [comparacao/packages-raiz.md](comparacao/packages-raiz.md) |
| `packages-sandbox` | 63 | 24 | 32 | 7 | 12921 | [comparacao/packages-sandbox.md](comparacao/packages-sandbox.md) |
| `packages-schedule` | 44 | 10 | 31 | 3 | 12312 | [comparacao/packages-schedule.md](comparacao/packages-schedule.md) |
| `packages-sdk` | 52 | 16 | 32 | 4 | 11589 | [comparacao/packages-sdk.md](comparacao/packages-sdk.md) |
| `packages-session` | 306 | 125 | 155 | 26 | 63482 | [comparacao/packages-session.md](comparacao/packages-session.md) |
| `packages-session-query` | 57 | 29 | 23 | 5 | 15583 | [comparacao/packages-session-query.md](comparacao/packages-session-query.md) |
| `packages-settings` | 14 | 4 | 8 | 2 | 1584 | [comparacao/packages-settings.md](comparacao/packages-settings.md) |
| `packages-shell` | 68 | 20 | 36 | 12 | 19070 | [comparacao/packages-shell.md](comparacao/packages-shell.md) |
| `packages-skill` | 33 | 8 | 18 | 7 | 10080 | [comparacao/packages-skill.md](comparacao/packages-skill.md) |
| `packages-spill` | 21 | 9 | 8 | 4 | 3445 | [comparacao/packages-spill.md](comparacao/packages-spill.md) |
| `packages-ssh` | 50 | 12 | 32 | 6 | 6826 | [comparacao/packages-ssh.md](comparacao/packages-ssh.md) |
| `packages-storage` | 29 | 17 | 7 | 5 | 5322 | [comparacao/packages-storage.md](comparacao/packages-storage.md) |
| `packages-subagent` | 148 | 44 | 84 | 20 | 39125 | [comparacao/packages-subagent.md](comparacao/packages-subagent.md) |
| `packages-subprocess` | 68 | 32 | 32 | 4 | 17740 | [comparacao/packages-subprocess.md](comparacao/packages-subprocess.md) |
| `packages-team` | 24 | 12 | 9 | 3 | 4575 | [comparacao/packages-team.md](comparacao/packages-team.md) |
| `packages-telemetry` | 9 | 5 | 2 | 2 | 1003 | [comparacao/packages-telemetry.md](comparacao/packages-telemetry.md) |
| `packages-terminal` | 17 | 7 | 7 | 3 | 6285 | [comparacao/packages-terminal.md](comparacao/packages-terminal.md) |
| `packages-test-support` | 134 | 0 | 116 | 18 | 28562 | [comparacao/packages-test-support.md](comparacao/packages-test-support.md) |
| `packages-todo` | 9 | 3 | 4 | 2 | 1067 | [comparacao/packages-todo.md](comparacao/packages-todo.md) |
| `packages-typert` | 65 | 27 | 33 | 5 | 25640 | [comparacao/packages-typert.md](comparacao/packages-typert.md) |
| `packages-util` | 122 | 52 | 45 | 25 | 18453 | [comparacao/packages-util.md](comparacao/packages-util.md) |
| `packages-web` | 49 | 18 | 25 | 6 | 11283 | [comparacao/packages-web.md](comparacao/packages-web.md) |
| `packages-workflow` | 32 | 15 | 13 | 4 | 5956 | [comparacao/packages-workflow.md](comparacao/packages-workflow.md) |
| `packages-workspace` | 8 | 5 | 1 | 2 | 3189 | [comparacao/packages-workspace.md](comparacao/packages-workspace.md) |
| `python-README.i18n.yaml` | 1 | 0 | 0 | 1 | 16 | - |
| `python-development.i18n.yaml` | 1 | 0 | 0 | 1 | 22 | - |
| `python-sdk` | 45 | 12 | 31 | 2 | 9878 | - |
| `python-sdk-runtime` | 5 | 4 | 0 | 1 | 577 | - |
| `vendor-cordis` | 9 | 0 | 0 | 9 | 2865 | [comparacao/vendor-cordis.md](comparacao/vendor-cordis.md) |
| **Total `dsh`** | **8776** | **4232** | **3881** | **663** | **1702496** | [comparacao-pacotes.md](comparacao-pacotes.md) |
