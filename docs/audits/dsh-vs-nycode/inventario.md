# Inventário completo `deepseek-harness` (`dsh-v0.2.3-alpha.2`) -> `nycode`

Mapeamento de **100%** dos arquivos de código em `packages/`, `apps/`, `native/` e `python/` do `deepseek-harness` (`4b399c39a6d1`) para equivalentes no `nycode` (`7d8a87af30e0`) ou `sem equivalente`, enriquecido após leitura integral de **100%** das linhas válidas de ambos os repositórios (ver [cobertura-leitura.md](cobertura-leitura.md), [inventario-complementar-dsh.md](inventario-complementar-dsh.md), [comparacao-pacotes.md](comparacao-pacotes.md) e [comparacao-reversa-nycode.md](comparacao-reversa-nycode.md)).

## Método e escopo

- **Universo total no `git ls-files` do `dsh`**: **22949** blobs, dos quais **14284** ficam sob `packages/`, `apps/`, `native/` e `python/`. Além dos `8.124` arquivos de código desta Fase 1, todos os **596** arquivos válidos de `benchmarks/`, `scripts/`, `.github/`, `patches/`, `<raiz>` e manifests nativos (mais `vendor/cordis/src/`) estão inventariados linha a linha em [inventario-complementar-dsh.md](inventario-complementar-dsh.md); os demais diretórios não-código/vetados (`snapshots/` 2254, `website/` 37, `.agents/` 4261, `docs/` 1354) têm partição exata demonstrada em [cobertura-leitura.md](cobertura-leitura.md).
- **Filtro de arquivos de código da Fase 1 (`packages/`, `apps/`, `native/`, `python/`)**:

```regex
^(packages|apps|native|python)/.*\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|py|swift|cs|cpp|h|c|sh|ps1|cmd|nsh|nsi|css|html)$|^apps/desktop/cli/dsh$
```

- **Arquivos não-código dentro das 4 árvores**: **6160** arquivos — dos quais **654** manifests YAML/`SKILL.md` e **18** manifests nativos/empacotamento (`.csproj`, `.plist`, `Dockerfile`, `pyproject.toml`) também foram lidos integralmente na varredura de 100% ([cobertura-leitura.md](cobertura-leitura.md) e [inventario-complementar-dsh.md](inventario-complementar-dsh.md)), enquanto `.json`, `.md`, fixtures Office/imagens binárias e metadados permanecem fora do inventário de código (com medição complementar em [censo.md](censo.md)).
- **Categorias**:
  - `codigo`: **4232** arquivos de implementação e declaração de tipos.
  - `teste`: **3881** arquivos sob `tests/`, `__tests__/`, `__snapshots__/`, `fixtures/`, `e2e/`, `*.spec.*`, `*.test.*` e `packages/test-support/`.
  - `gerado`: **11** arquivos com marcador de geração automática (`*.generated.*`, `session-format-catalog/src/generated.ts`, `.generated-model-*`), listados nas tabelas para auditoria completa contra `git ls-files` e excluídos da leitura/análise.
- **Cobertura**: **8124** arquivos listados nesta Fase 1 (**1689904** linhas totais; `8113` não gerados = `100%` lidos), com **6404** mapeados para donos verificados no `nycode` e **1720** classificados como `sem equivalente`.

## Verificação reproduzível contra `git ls-files`

Os dois comandos abaixo devem imprimir exatamente o mesmo número (**8124** com gerados listados; **8113** excluindo os 11 arquivos gerados):

```bash
git -c core.quotePath=false -C ~/source/dsh-ref ls-files -- packages apps native python | grep -cE '\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|py|swift|cs|cpp|h|c|sh|ps1|cmd|nsh|nsi|css|html)$|^apps/desktop/cli/dsh$'
cat docs/audits/dsh-vs-nycode/inventario/*.md | grep -c '^| `'
```

Excluindo os 11 arquivos gerados explicitamente:

```bash
git -c core.quotePath=false -C ~/source/dsh-ref ls-files -- packages apps native python | grep -E '\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|py|swift|cs|cpp|h|c|sh|ps1|cmd|nsh|nsi|css|html)$|^apps/desktop/cli/dsh$' | grep -cvE '(\.generated\.|/\.generated-model-|^packages/core/session/src/known-event-types\.ts$|^packages/extensions/cordis-client-runner/src/client/(api|slot)-catalog\.ts$|^packages/extensions/tool-cordis/src/api-catalog\.ts$|^packages/session/session-format-catalog/src/generated\.ts$|^packages/workflow/workflow-ptc/src/guest-source\.ts$)'
grep -hE '^\| `.*\| (codigo|teste) \|' docs/audits/dsh-vs-nycode/inventario/*.md | wc -l
```

## Resumo por grupo (`inventario/<grupo>.md`)

| Grupo | Total | LOC | código | teste | gerado | Com eq. | Sem eq. | Inventário | Comparação |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| `apps-cli` | 120 | 19284 | 10 | 110 | 0 | 120 | 0 | [inventario/apps-cli.md](inventario/apps-cli.md) | [comparacao/apps-cli.md](comparacao/apps-cli.md) |
| `apps-desktop` | 535 | 63678 | 293 | 242 | 0 | 535 | 0 | [inventario/apps-desktop.md](inventario/apps-desktop.md) | [comparacao/apps-desktop.md](comparacao/apps-desktop.md) |
| `apps-desktop-host` | 17 | 1239 | 11 | 6 | 0 | 17 | 0 | [inventario/apps-desktop-host.md](inventario/apps-desktop-host.md) | [comparacao/apps-desktop-host.md](comparacao/apps-desktop-host.md) |
| `apps-desktop-publisher` | 45 | 3783 | 28 | 17 | 0 | 8 | 37 | [inventario/apps-desktop-publisher.md](inventario/apps-desktop-publisher.md) | [comparacao/apps-desktop-publisher.md](comparacao/apps-desktop-publisher.md) |
| `apps-plugin-market-generator` | 15 | 2538 | 9 | 6 | 0 | 0 | 15 | [inventario/apps-plugin-market-generator.md](inventario/apps-plugin-market-generator.md) | [comparacao/apps-plugin-market-generator.md](comparacao/apps-plugin-market-generator.md) |
| `apps-web` | 329 | 89106 | 10 | 319 | 0 | 329 | 0 | [inventario/apps-web.md](inventario/apps-web.md) | [comparacao/apps-web.md](comparacao/apps-web.md) |
| `native-system` | 31 | 3003 | 17 | 14 | 0 | 31 | 0 | [inventario/native-system.md](inventario/native-system.md) | [comparacao/native-system.md](comparacao/native-system.md) |
| `packages-account` | 23 | 5482 | 9 | 14 | 0 | 14 | 9 | [inventario/packages-account.md](inventario/packages-account.md) | [comparacao/packages-account.md](comparacao/packages-account.md) |
| `packages-acp` | 19 | 5387 | 7 | 12 | 0 | 19 | 0 | [inventario/packages-acp.md](inventario/packages-acp.md) | [comparacao/packages-acp.md](comparacao/packages-acp.md) |
| `packages-api` | 245 | 72936 | 121 | 124 | 0 | 245 | 0 | [inventario/packages-api.md](inventario/packages-api.md) | [comparacao/packages-api.md](comparacao/packages-api.md) |
| `packages-attachment` | 28 | 4811 | 15 | 13 | 0 | 13 | 15 | [inventario/packages-attachment.md](inventario/packages-attachment.md) | [comparacao/packages-attachment.md](comparacao/packages-attachment.md) |
| `packages-boot` | 128 | 36643 | 63 | 65 | 0 | 128 | 0 | [inventario/packages-boot.md](inventario/packages-boot.md) | [comparacao/packages-boot.md](comparacao/packages-boot.md) |
| `packages-browser-use` | 4 | 116 | 3 | 1 | 0 | 0 | 4 | [inventario/packages-browser-use.md](inventario/packages-browser-use.md) | [comparacao/packages-browser-use.md](comparacao/packages-browser-use.md) |
| `packages-bundle` | 35 | 5668 | 12 | 23 | 0 | 35 | 0 | [inventario/packages-bundle.md](inventario/packages-bundle.md) | [comparacao/packages-bundle.md](comparacao/packages-bundle.md) |
| `packages-client` | 2510 | 462210 | 1645 | 865 | 0 | 2510 | 0 | [inventario/packages-client.md](inventario/packages-client.md) | [comparacao/packages-client.md](comparacao/packages-client.md) |
| `packages-compaction` | 33 | 9436 | 20 | 13 | 0 | 30 | 3 | [inventario/packages-compaction.md](inventario/packages-compaction.md) | [comparacao/packages-compaction.md](comparacao/packages-compaction.md) |
| `packages-computer-use` | 4 | 116 | 3 | 1 | 0 | 0 | 4 | [inventario/packages-computer-use.md](inventario/packages-computer-use.md) | [comparacao/packages-computer-use.md](comparacao/packages-computer-use.md) |
| `packages-connector` | 78 | 10781 | 42 | 36 | 0 | 0 | 78 | [inventario/packages-connector.md](inventario/packages-connector.md) | [comparacao/packages-connector.md](comparacao/packages-connector.md) |
| `packages-context` | 40 | 15160 | 24 | 16 | 0 | 23 | 17 | [inventario/packages-context.md](inventario/packages-context.md) | [comparacao/packages-context.md](comparacao/packages-context.md) |
| `packages-core` | 148 | 52072 | 61 | 86 | 1 | 148 | 0 | [inventario/packages-core.md](inventario/packages-core.md) | [comparacao/packages-core.md](comparacao/packages-core.md) |
| `packages-credentials` | 18 | 4397 | 6 | 12 | 0 | 18 | 0 | [inventario/packages-credentials.md](inventario/packages-credentials.md) | [comparacao/packages-credentials.md](comparacao/packages-credentials.md) |
| `packages-deliverables` | 25 | 3376 | 11 | 14 | 0 | 11 | 14 | [inventario/packages-deliverables.md](inventario/packages-deliverables.md) | [comparacao/packages-deliverables.md](comparacao/packages-deliverables.md) |
| `packages-document` | 26 | 5314 | 12 | 14 | 0 | 0 | 26 | [inventario/packages-document.md](inventario/packages-document.md) | [comparacao/packages-document.md](comparacao/packages-document.md) |
| `packages-experimental` | 1676 | 325439 | 935 | 740 | 1 | 395 | 1281 | [inventario/packages-experimental.md](inventario/packages-experimental.md) | [comparacao/packages-experimental.md](comparacao/packages-experimental.md) |
| `packages-extensions` | 84 | 36729 | 50 | 31 | 3 | 84 | 0 | [inventario/packages-extensions.md](inventario/packages-extensions.md) | [comparacao/packages-extensions.md](comparacao/packages-extensions.md) |
| `packages-feedback` | 9 | 2136 | 4 | 5 | 0 | 0 | 9 | [inventario/packages-feedback.md](inventario/packages-feedback.md) | [comparacao/packages-feedback.md](comparacao/packages-feedback.md) |
| `packages-fs` | 79 | 18603 | 43 | 36 | 0 | 76 | 3 | [inventario/packages-fs.md](inventario/packages-fs.md) | [comparacao/packages-fs.md](comparacao/packages-fs.md) |
| `packages-goal` | 21 | 6151 | 14 | 7 | 0 | 21 | 0 | [inventario/packages-goal.md](inventario/packages-goal.md) | [comparacao/packages-goal.md](comparacao/packages-goal.md) |
| `packages-guard` | 4 | 1049 | 2 | 2 | 0 | 3 | 1 | [inventario/packages-guard.md](inventario/packages-guard.md) | [comparacao/packages-guard.md](comparacao/packages-guard.md) |
| `packages-host` | 60 | 12108 | 32 | 28 | 0 | 60 | 0 | [inventario/packages-host.md](inventario/packages-host.md) | [comparacao/packages-host.md](comparacao/packages-host.md) |
| `packages-identity` | 2 | 205 | 1 | 1 | 0 | 1 | 1 | [inventario/packages-identity.md](inventario/packages-identity.md) | [comparacao/packages-identity.md](comparacao/packages-identity.md) |
| `packages-interaction` | 39 | 8848 | 21 | 18 | 0 | 28 | 11 | [inventario/packages-interaction.md](inventario/packages-interaction.md) | [comparacao/packages-interaction.md](comparacao/packages-interaction.md) |
| `packages-jobs` | 23 | 6921 | 12 | 11 | 0 | 23 | 0 | [inventario/packages-jobs.md](inventario/packages-jobs.md) | [comparacao/packages-jobs.md](comparacao/packages-jobs.md) |
| `packages-llm` | 182 | 44508 | 84 | 97 | 1 | 169 | 13 | [inventario/packages-llm.md](inventario/packages-llm.md) | [comparacao/packages-llm.md](comparacao/packages-llm.md) |
| `packages-lsp` | 28 | 5963 | 13 | 15 | 0 | 28 | 0 | [inventario/packages-lsp.md](inventario/packages-lsp.md) | [comparacao/packages-lsp.md](comparacao/packages-lsp.md) |
| `packages-mcp` | 63 | 13853 | 28 | 35 | 0 | 58 | 5 | [inventario/packages-mcp.md](inventario/packages-mcp.md) | [comparacao/packages-mcp.md](comparacao/packages-mcp.md) |
| `packages-plan` | 8 | 2391 | 4 | 4 | 0 | 8 | 0 | [inventario/packages-plan.md](inventario/packages-plan.md) | [comparacao/packages-plan.md](comparacao/packages-plan.md) |
| `packages-preset` | 27 | 2683 | 12 | 15 | 0 | 27 | 0 | [inventario/packages-preset.md](inventario/packages-preset.md) | [comparacao/packages-preset.md](comparacao/packages-preset.md) |
| `packages-ptc-runtime` | 74 | 12822 | 36 | 38 | 0 | 74 | 0 | [inventario/packages-ptc-runtime.md](inventario/packages-ptc-runtime.md) | [comparacao/packages-ptc-runtime.md](comparacao/packages-ptc-runtime.md) |
| `packages-raiz` | 1 | 13 | 1 | 0 | 0 | 0 | 1 | [inventario/packages-raiz.md](inventario/packages-raiz.md) | [comparacao/packages-raiz.md](comparacao/packages-raiz.md) |
| `packages-sandbox` | 56 | 12522 | 24 | 32 | 0 | 56 | 0 | [inventario/packages-sandbox.md](inventario/packages-sandbox.md) | [comparacao/packages-sandbox.md](comparacao/packages-sandbox.md) |
| `packages-schedule` | 41 | 12090 | 10 | 31 | 0 | 0 | 41 | [inventario/packages-schedule.md](inventario/packages-schedule.md) | [comparacao/packages-schedule.md](comparacao/packages-schedule.md) |
| `packages-sdk` | 48 | 11318 | 16 | 32 | 0 | 48 | 0 | [inventario/packages-sdk.md](inventario/packages-sdk.md) | [comparacao/packages-sdk.md](comparacao/packages-sdk.md) |
| `packages-session` | 279 | 60379 | 125 | 153 | 1 | 274 | 5 | [inventario/packages-session.md](inventario/packages-session.md) | [comparacao/packages-session.md](comparacao/packages-session.md) |
| `packages-session-query` | 52 | 15284 | 29 | 23 | 0 | 52 | 0 | [inventario/packages-session-query.md](inventario/packages-session-query.md) | [comparacao/packages-session-query.md](comparacao/packages-session-query.md) |
| `packages-settings` | 12 | 1522 | 4 | 8 | 0 | 12 | 0 | [inventario/packages-settings.md](inventario/packages-settings.md) | [comparacao/packages-settings.md](comparacao/packages-settings.md) |
| `packages-shell` | 54 | 16593 | 20 | 34 | 0 | 54 | 0 | [inventario/packages-shell.md](inventario/packages-shell.md) | [comparacao/packages-shell.md](comparacao/packages-shell.md) |
| `packages-skill` | 25 | 8786 | 7 | 18 | 0 | 8 | 17 | [inventario/packages-skill.md](inventario/packages-skill.md) | [comparacao/packages-skill.md](comparacao/packages-skill.md) |
| `packages-spill` | 17 | 3204 | 9 | 8 | 0 | 17 | 0 | [inventario/packages-spill.md](inventario/packages-spill.md) | [comparacao/packages-spill.md](comparacao/packages-spill.md) |
| `packages-ssh` | 44 | 6607 | 12 | 32 | 0 | 44 | 0 | [inventario/packages-ssh.md](inventario/packages-ssh.md) | [comparacao/packages-ssh.md](comparacao/packages-ssh.md) |
| `packages-storage` | 24 | 5032 | 17 | 7 | 0 | 24 | 0 | [inventario/packages-storage.md](inventario/packages-storage.md) | [comparacao/packages-storage.md](comparacao/packages-storage.md) |
| `packages-subagent` | 128 | 37923 | 44 | 84 | 0 | 89 | 39 | [inventario/packages-subagent.md](inventario/packages-subagent.md) | [comparacao/packages-subagent.md](comparacao/packages-subagent.md) |
| `packages-subprocess` | 64 | 17529 | 32 | 32 | 0 | 64 | 0 | [inventario/packages-subprocess.md](inventario/packages-subprocess.md) | [comparacao/packages-subprocess.md](comparacao/packages-subprocess.md) |
| `packages-team` | 21 | 4368 | 12 | 9 | 0 | 12 | 9 | [inventario/packages-team.md](inventario/packages-team.md) | [comparacao/packages-team.md](comparacao/packages-team.md) |
| `packages-telemetry` | 7 | 941 | 5 | 2 | 0 | 7 | 0 | [inventario/packages-telemetry.md](inventario/packages-telemetry.md) | [comparacao/packages-telemetry.md](comparacao/packages-telemetry.md) |
| `packages-terminal` | 14 | 6090 | 7 | 7 | 0 | 14 | 0 | [inventario/packages-terminal.md](inventario/packages-terminal.md) | [comparacao/packages-terminal.md](comparacao/packages-terminal.md) |
| `packages-test-support` | 114 | 25636 | 0 | 114 | 0 | 114 | 0 | [inventario/packages-test-support.md](inventario/packages-test-support.md) | [comparacao/packages-test-support.md](comparacao/packages-test-support.md) |
| `packages-todo` | 7 | 954 | 3 | 4 | 0 | 7 | 0 | [inventario/packages-todo.md](inventario/packages-todo.md) | [comparacao/packages-todo.md](comparacao/packages-todo.md) |
| `packages-typert` | 60 | 21322 | 26 | 32 | 2 | 60 | 0 | [inventario/packages-typert.md](inventario/packages-typert.md) | [comparacao/packages-typert.md](comparacao/packages-typert.md) |
| `packages-util` | 97 | 16156 | 52 | 44 | 1 | 97 | 0 | [inventario/packages-util.md](inventario/packages-util.md) | [comparacao/packages-util.md](comparacao/packages-util.md) |
| `packages-web` | 43 | 10791 | 18 | 25 | 0 | 21 | 22 | [inventario/packages-web.md](inventario/packages-web.md) | [comparacao/packages-web.md](comparacao/packages-web.md) |
| `packages-workflow` | 29 | 5692 | 15 | 13 | 1 | 26 | 3 | [inventario/packages-workflow.md](inventario/packages-workflow.md) | [comparacao/packages-workflow.md](comparacao/packages-workflow.md) |
| `packages-workspace` | 6 | 3079 | 5 | 1 | 0 | 6 | 0 | [inventario/packages-workspace.md](inventario/packages-workspace.md) | [comparacao/packages-workspace.md](comparacao/packages-workspace.md) |
| `python` | 46 | 9128 | 16 | 30 | 0 | 9 | 37 | [inventario/python.md](inventario/python.md) | [comparacao/python.md](comparacao/python.md) |
| **Total** | **8124** | **1689904** | **4232** | **3881** | **11** | **6404** | **1720** | | |

## Mapeamento por pacote (`packages/*/*`, `apps/*`, `native/*`, `python/*`)

Cobertura de todos os **408** pacotes/módulos com código no `dsh` (e ver [inventario-complementar-dsh.md](inventario-complementar-dsh.md) para `benchmarks`, `scripts`, `.github`, `patches`, `<raiz>` e `vendor/cordis`):

| Pacote / Módulo `dsh` | Arquivos | LOC | código | teste | gerado | Equivalente no `nycode` | Papel / Nota |
|---|---:|---:|---:|---:|---:|---|---|
| `apps/cli` | 120 | 19284 | 10 | 110 | 0 | `packages/coding-agent/src/cli/` | CLI e launcher de perfis |
| `apps/desktop` | 535 | 63678 | 293 | 242 | 0 | `apps/p2-mac/` | app desktop Electron |
| `apps/desktop-host` | 17 | 1239 | 11 | 6 | 0 | `apps/p2-mac/` | host Node do desktop Electron |
| `apps/desktop-publisher` | 45 | 3783 | 28 | 17 | 0 | `sem equivalente` | publicador/notarizador desktop |
| `apps/plugin-market-generator` | 15 | 2538 | 9 | 6 | 0 | `sem equivalente` | gerador de indice de marketplace |
| `apps/web` | 329 | 89106 | 10 | 319 | 0 | `apps/p2/` | aplicacao frontend Web |
| `native/system` | 31 | 3003 | 17 | 14 | 0 | `packages/tui/src/` | addon C nativo flock/pty/processo (nycode tem addons C no TUI e proper-lockfile) |
| `packages/account/deepseek-account` | 17 | 4742 | 7 | 10 | 0 | `sem equivalente` | conta e login DeepSeek |
| `packages/account/deepseek-auth` | 6 | 740 | 2 | 4 | 0 | `sem equivalente` | conta e login DeepSeek |
| `packages/acp/acp` | 19 | 5387 | 7 | 12 | 0 | `packages/coding-agent/src/modes/rpc/` | servidor ACP stdio (nycode usa RPC v1) |
| `packages/api/gateway` | 30 | 18047 | 13 | 17 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/job-controller` | 16 | 2465 | 9 | 7 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/remote-access` | 10 | 2215 | 8 | 2 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/remotes` | 7 | 1089 | 5 | 2 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/session-controller` | 104 | 32335 | 45 | 59 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/settings-controller` | 5 | 706 | 3 | 2 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/terminal-controller` | 29 | 6669 | 17 | 12 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/workspace-controller` | 17 | 3943 | 11 | 6 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/api/workspace-files` | 27 | 5467 | 10 | 17 | 0 | `apps/p2/` | BFF remoto sobre Typert |
| `packages/attachment/attachment` | 9 | 1211 | 6 | 3 | 0 | `sem equivalente` | armazenamento content-addressed de imagens |
| `packages/attachment/attachment-local` | 19 | 3600 | 9 | 10 | 0 | `sem equivalente` | armazenamento content-addressed de imagens |
| `packages/boot/app-boot` | 47 | 15570 | 24 | 23 | 0 | `packages/coding-agent/src/core/package-manager.ts` | boot por perfis/HMR/gerenciador de plugins |
| `packages/boot/cmdline` | 2 | 610 | 1 | 1 | 0 | `packages/coding-agent/src/core/package-manager.ts` | boot por perfis/HMR/gerenciador de plugins |
| `packages/boot/config-editor` | 1 | 155 | 1 | 0 | 0 | `packages/coding-agent/src/core/package-manager.ts` | boot por perfis/HMR/gerenciador de plugins |
| `packages/boot/hmr` | 16 | 5837 | 5 | 11 | 0 | `packages/coding-agent/src/core/package-manager.ts` | boot por perfis/HMR/gerenciador de plugins |
| `packages/boot/plugin-manager` | 37 | 10160 | 19 | 18 | 0 | `packages/coding-agent/src/core/package-manager.ts` | boot por perfis/HMR/gerenciador de plugins |
| `packages/boot/plugin-market` | 25 | 4311 | 13 | 12 | 0 | `packages/coding-agent/src/core/package-manager.ts` | boot por perfis/HMR/gerenciador de plugins |
| `packages/browser-use/browser-use` | 4 | 116 | 3 | 1 | 0 | `sem equivalente` | automacao de browser embutida |
| `packages/bundle/acp-app` | 3 | 145 | 1 | 2 | 0 | `packages/coding-agent/src/modes/rpc/` | perfil ACP |
| `packages/bundle/base` | 2 | 93 | 1 | 1 | 0 | `packages/coding-agent/src/extensions/index.ts` | camada base padrao |
| `packages/bundle/headless` | 10 | 3263 | 5 | 5 | 0 | `packages/coding-agent/src/modes/print-mode.ts` | perfil headless |
| `packages/bundle/sdk-app` | 3 | 162 | 1 | 2 | 0 | `packages/coding-agent/src/core/sdk.ts` | perfil SDK |
| `packages/bundle/sdk-minimal` | 2 | 101 | 1 | 1 | 0 | `packages/coding-agent/src/extensions/headless-lean/` | perfil minimal 2-tools |
| `packages/bundle/web-app` | 15 | 1904 | 3 | 12 | 0 | `apps/p2/` | bundle do Web UI |
| `packages/client/config` | 5 | 71 | 4 | 1 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/connection` | 38 | 6281 | 20 | 18 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/file-upload` | 10 | 1671 | 8 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/hmr` | 9 | 891 | 5 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/locale` | 27 | 2456 | 19 | 8 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/modules` | 23 | 7935 | 15 | 8 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/product-analytics` | 12 | 1238 | 6 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/remote-connection` | 50 | 9425 | 33 | 17 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/resources` | 7 | 984 | 5 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/script-realm` | 5 | 213 | 4 | 1 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/script-realm-iframe` | 6 | 429 | 4 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/shortcuts` | 24 | 2753 | 14 | 10 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/store` | 4 | 694 | 3 | 1 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/tsdown.client.ts` | 1 | 1265 | 1 | 0 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-account-notifications` | 17 | 2199 | 10 | 7 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-action-cards` | 14 | 885 | 11 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-agent-preset` | 28 | 6557 | 20 | 8 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-agent-team` | 21 | 2356 | 15 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-approval` | 11 | 1577 | 10 | 1 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-attachment` | 23 | 2719 | 17 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-brand-official` | 13 | 1011 | 10 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-chat` | 196 | 40790 | 127 | 69 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-commands` | 19 | 4485 | 14 | 5 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-connector-account` | 14 | 1736 | 10 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-context-menu` | 19 | 1737 | 13 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-conversation` | 163 | 40724 | 98 | 65 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-creation-recommendations` | 12 | 951 | 9 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-deliverables` | 38 | 5521 | 27 | 11 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-directory-picker-browse` | 9 | 3770 | 7 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-directory-picker-native` | 6 | 488 | 4 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-dockkit` | 41 | 10384 | 26 | 15 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-entry-customization` | 10 | 557 | 7 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-file-actions` | 9 | 745 | 7 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-file-drag` | 8 | 581 | 6 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-goal` | 20 | 2231 | 14 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-input-trigger` | 20 | 4330 | 15 | 5 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-jobs` | 11 | 2248 | 8 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-layout` | 19 | 3277 | 12 | 7 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-message-feedback` | 19 | 2984 | 13 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-model-selection` | 16 | 4042 | 12 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-open-in-app` | 30 | 3782 | 19 | 11 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-permission-presets` | 17 | 2767 | 12 | 5 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-plan` | 20 | 1761 | 16 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-plugin-manager` | 32 | 17054 | 22 | 10 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-plugin-market` | 16 | 4084 | 10 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-plugin-recommendations` | 10 | 779 | 8 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-primitives` | 255 | 34937 | 161 | 94 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-reference` | 13 | 2209 | 8 | 5 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-renderer` | 27 | 8189 | 12 | 15 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-schedule` | 83 | 21863 | 58 | 25 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-secret-mask` | 17 | 1556 | 12 | 5 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-session` | 5 | 1377 | 4 | 1 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-session-panel` | 25 | 3710 | 19 | 6 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-session-status` | 18 | 2234 | 10 | 8 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings` | 18 | 2244 | 11 | 7 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-account` | 74 | 8377 | 50 | 24 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-agent-loop` | 10 | 547 | 7 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-general` | 41 | 4901 | 30 | 11 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-models` | 49 | 15243 | 34 | 15 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-session-log` | 10 | 373 | 8 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-shell` | 10 | 709 | 7 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-subagent` | 17 | 2418 | 14 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-settings-web-search` | 12 | 3337 | 8 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-shortcuts` | 15 | 2436 | 12 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-sidebar` | 22 | 4648 | 13 | 9 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-sidebar-browser` | 38 | 3380 | 25 | 13 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-sidebar-documentpreview` | 167 | 16781 | 97 | 70 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-sidebar-files` | 47 | 10656 | 23 | 24 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-sidebar-right` | 55 | 11040 | 34 | 21 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-sidebar-terminal` | 27 | 2292 | 19 | 8 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-skill` | 13 | 1725 | 9 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-slots` | 7 | 2975 | 4 | 3 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-subagent` | 20 | 5153 | 16 | 4 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-theme` | 52 | 6748 | 27 | 25 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-tool` | 76 | 13325 | 53 | 23 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-trajectory` | 57 | 20689 | 42 | 15 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-user-questions` | 23 | 6633 | 14 | 9 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-workflow-run` | 10 | 2221 | 8 | 2 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/ui-workspace` | 52 | 19359 | 31 | 21 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/client/web` | 23 | 2507 | 15 | 8 | 0 | `apps/p2/` | plugins browser/React da UI Web |
| `packages/compaction/command-compact` | 3 | 578 | 1 | 2 | 0 | `packages/coding-agent/src/extensions/comandos/` | comando /compact |
| `packages/compaction/compaction` | 8 | 1116 | 6 | 2 | 0 | `packages/coding-agent/src/core/compaction/` | contrato de compactacao |
| `packages/compaction/compaction-basic` | 11 | 6272 | 6 | 5 | 0 | `packages/coding-agent/src/core/compaction/` | compactacao automatica por pressao |
| `packages/compaction/compaction-image-offload` | 6 | 811 | 4 | 2 | 0 | `sem equivalente` | offload incremental de imagens em overflow |
| `packages/compaction/compaction-tool-result-pruner` | 5 | 659 | 3 | 2 | 0 | `packages/coding-agent/src/core/compaction/` | poda de tool results antigos >8192 chars |
| `packages/computer-use/computer-use` | 4 | 116 | 3 | 1 | 0 | `sem equivalente` | controle de desktop embutido |
| `packages/connector/cli-account` | 12 | 1861 | 6 | 6 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/dingtalk` | 12 | 2365 | 6 | 6 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/feishu` | 13 | 1541 | 7 | 6 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/linear` | 3 | 379 | 2 | 1 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/notion` | 3 | 371 | 2 | 1 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/tencent-docs` | 3 | 374 | 2 | 1 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/tencent-meeting` | 13 | 1403 | 7 | 6 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/upstream-skills` | 6 | 1173 | 3 | 3 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/connector/wecom` | 13 | 1314 | 7 | 6 | 0 | `sem equivalente` | conectores Feishu/DingTalk/WeCom/Linear/Notion |
| `packages/context/agent-instructions` | 8 | 8836 | 6 | 2 | 0 | `packages/coding-agent/src/core/resource-loader.ts` | descoberta AGENTS.md / instrucoes |
| `packages/context/file-reference` | 4 | 133 | 3 | 1 | 0 | `packages/coding-agent/src/extensions/context-imports/` | referencias @file no prompt |
| `packages/context/file-reference-local` | 4 | 1065 | 2 | 2 | 0 | `packages/coding-agent/src/extensions/context-imports/` | leitor local de @file |
| `packages/context/harness-dev-context` | 2 | 459 | 1 | 1 | 0 | `packages/coding-agent/src/core/system-prompt.ts` | ponteiros de docs/checkout do harness |
| `packages/context/session-reference` | 10 | 2542 | 7 | 3 | 0 | `sem equivalente` | referencia estruturada a outra sessao |
| `packages/context/time-context` | 10 | 1369 | 4 | 6 | 0 | `sem equivalente` | secao dinamica de data/hora/timezone |
| `packages/context/tmux-context` | 2 | 756 | 1 | 1 | 0 | `sem equivalente` | deteccao de sessao tmux no contexto |
| `packages/core/agent` | 15 | 3494 | 9 | 6 | 0 | `packages/agent/src/agent.ts` | contrato Agent / registro / eventos |
| `packages/core/agent-default-model` | 3 | 183 | 2 | 1 | 0 | `packages/coding-agent/src/core/model-config.ts` | modelo padrao de sessao |
| `packages/core/agent-loop` | 39 | 17696 | 7 | 32 | 0 | `packages/agent/src/agent-loop.ts` | loop principal de turnos e steps |
| `packages/core/agent-tool-presentation` | 2 | 195 | 1 | 1 | 0 | `packages/coding-agent/src/extensions/codemode/` | alternancia native vs PTC |
| `packages/core/scope` | 5 | 997 | 3 | 2 | 0 | `packages/coding-agent/src/core/extensions/` | escopo isolado por agente (sem equivalente direto de Context/Scope) |
| `packages/core/session` | 37 | 10902 | 12 | 24 | 1 | `packages/coding-agent/src/core/session-manager.ts` | log append-only e derivacao de mensagens |
| `packages/core/system-prompt` | 7 | 3536 | 3 | 4 | 0 | `packages/coding-agent/src/core/system-prompt.ts` | montagem de system prompt por secoes |
| `packages/core/tool-executor-native` | 1 | 35 | 1 | 0 | 0 | `packages/agent/src/agent-loop.ts` | execucao direta de tools |
| `packages/core/tool-executor-ptc` | 17 | 5796 | 12 | 5 | 0 | `packages/coding-agent/src/extensions/codemode/` | executor PTC run_code |
| `packages/core/tools` | 22 | 9238 | 11 | 11 | 0 | `packages/coding-agent/src/core/tools/` | registro e pipeline de tools |
| `packages/credentials/authorization` | 4 | 1144 | 2 | 2 | 0 | `packages/coding-agent/src/core/auth-storage.ts` | armazenamento e resolucao de credenciais |
| `packages/credentials/credentials` | 7 | 746 | 3 | 4 | 0 | `packages/coding-agent/src/core/auth-storage.ts` | armazenamento e resolucao de credenciais |
| `packages/credentials/credentials-local` | 7 | 2507 | 1 | 6 | 0 | `packages/coding-agent/src/core/auth-storage.ts` | armazenamento e resolucao de credenciais |
| `packages/deliverables/deliverable-file-references` | 2 | 75 | 1 | 1 | 0 | `sem equivalente` | present e resumo git por turno |
| `packages/deliverables/tool-present` | 4 | 409 | 2 | 2 | 0 | `sem equivalente` | present e resumo git por turno |
| `packages/deliverables/workspace-changes` | 19 | 2892 | 8 | 11 | 0 | `sem equivalente` | present e resumo git por turno |
| `packages/document/office-kit` | 19 | 3470 | 8 | 11 | 0 | `sem equivalente` | conversao/render Office via LibreOffice Kit |
| `packages/document/tool-office` | 7 | 1844 | 4 | 3 | 0 | `sem equivalente` | conversao/render Office via LibreOffice Kit |
| `packages/experimental/api-speech-to-text` | 5 | 243 | 3 | 2 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/auto-review` | 5 | 3417 | 2 | 3 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/badge-skill-bundle` | 1 | 2 | 1 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/browser-use-chrome-devtools-mcp` | 3 | 88 | 1 | 2 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/browser-use-playwright-mcp` | 3 | 98 | 1 | 2 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/browser-use-runtime` | 10 | 1889 | 3 | 7 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/browser-use-stagehand-native` | 23 | 2460 | 8 | 15 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/claude-code-mods` | 50 | 7556 | 24 | 26 | 0 | `packages/coding-agent/src/extensions/claude-compat/` | mods compat Claude Code |
| `packages/experimental/client-ui-claude-code-mods` | 10 | 769 | 8 | 2 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/client-ui-cot-translation` | 19 | 1968 | 13 | 6 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/client-ui-forge` | 182 | 54653 | 117 | 65 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/client-ui-stats` | 23 | 12818 | 18 | 5 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/client-ui-voice-input` | 26 | 3499 | 17 | 9 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/computer-use-cua-driver-mcp` | 5 | 526 | 1 | 4 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/computer-use-cua-driver-native` | 7 | 819 | 2 | 5 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/cot-translation-bundle` | 2 | 5 | 2 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/cua` | 54 | 11549 | 32 | 22 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/cua-bundle` | 2 | 38 | 1 | 1 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/cua-macos` | 126 | 19809 | 47 | 78 | 1 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/cua-mcp` | 10 | 2021 | 4 | 6 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/cua-windows` | 48 | 6889 | 35 | 13 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/deepseek-chat-import` | 27 | 6146 | 16 | 11 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/forge` | 13 | 4479 | 4 | 9 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/forge-bundle` | 2 | 5 | 2 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/forge-github` | 33 | 7029 | 17 | 16 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/forge-gitlab` | 29 | 5388 | 14 | 15 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/forge-session` | 13 | 3819 | 6 | 7 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/hook-protocol` | 15 | 1513 | 9 | 6 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/hooks-claude-code` | 9 | 1882 | 2 | 7 | 0 | `packages/coding-agent/src/extensions/hooks/` | ponte de hooks Claude Code |
| `packages/experimental/hooks-codex` | 8 | 1472 | 2 | 6 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/inspector` | 200 | 25018 | 163 | 37 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/inspector-profile` | 2 | 33 | 1 | 1 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/liveshare` | 247 | 58328 | 92 | 155 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/liveshare-protocol` | 17 | 2642 | 9 | 8 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/plugin-market-bundle` | 2 | 5 | 2 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/ralph-bundle` | 1 | 2 | 1 | 0 | 0 | `packages/coding-agent/resources/ralph-loop/` | bundle ralph |
| `packages/experimental/session-inspector` | 59 | 6920 | 31 | 28 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/session-search` | 1 | 2 | 1 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/session-title-all-prompts-llm` | 2 | 512 | 1 | 1 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/session-titles-bundle` | 1 | 2 | 1 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/skill-badge` | 2 | 113 | 1 | 1 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/speech-to-text` | 6 | 644 | 4 | 2 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/speech-to-text-sensevoice` | 25 | 2284 | 11 | 14 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/subagent-oar` | 17 | 1620 | 4 | 13 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/terminal-bundle` | 1 | 2 | 1 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/terminal-panel` | 11 | 1676 | 5 | 6 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/timeline` | 83 | 21160 | 49 | 34 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/tool-ralph` | 4 | 1254 | 2 | 2 | 0 | `packages/coding-agent/resources/ralph-loop/` | loop ralph sobre workflow |
| `packages/experimental/tool-session-query` | 8 | 3781 | 6 | 2 | 0 | `sem equivalente` | alias experimental session_query |
| `packages/experimental/tool-subagent-oar` | 2 | 256 | 1 | 1 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/tool-terminal` | 6 | 1386 | 3 | 3 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/tool-worktree` | 2 | 262 | 1 | 1 | 0 | `packages/coding-agent/src/extensions/git-checkpoint/` | tools enter/exit_worktree |
| `packages/experimental/translator` | 17 | 2787 | 6 | 11 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/voice-input-bundle` | 2 | 5 | 2 | 0 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/webhook` | 7 | 1115 | 4 | 3 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/webhook-github` | 9 | 811 | 5 | 4 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/webworker-packer` | 16 | 2320 | 9 | 7 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/webworker-runtime` | 146 | 23918 | 98 | 48 | 0 | `sem equivalente` | capacidades experimentais (CUA, forge, liveshare, inspector, voice, etc.) |
| `packages/experimental/worktree` | 17 | 3732 | 9 | 8 | 0 | `packages/coding-agent/src/extensions/git-checkpoint/` | gerenciamento de git worktree |
| `packages/extensions/cordis-client-runner` | 18 | 12195 | 9 | 7 | 2 | `packages/coding-agent/src/extensions/` | auto-extensao/inspecao Cordis em runtime |
| `packages/extensions/cordis-host-runner` | 14 | 5583 | 7 | 7 | 0 | `packages/coding-agent/src/extensions/` | auto-extensao/inspecao Cordis em runtime |
| `packages/extensions/creation-recommendations` | 10 | 1823 | 5 | 5 | 0 | `packages/coding-agent/src/extensions/` | auto-extensao/inspecao Cordis em runtime |
| `packages/extensions/plugin-recommendations` | 8 | 773 | 4 | 4 | 0 | `packages/coding-agent/src/extensions/` | auto-extensao/inspecao Cordis em runtime |
| `packages/extensions/tool-cordis` | 10 | 12975 | 5 | 4 | 1 | `packages/coding-agent/src/extensions/` | auto-extensao/inspecao Cordis em runtime |
| `packages/extensions/ui-cordis` | 24 | 3380 | 20 | 4 | 0 | `packages/coding-agent/src/extensions/` | auto-extensao/inspecao Cordis em runtime |
| `packages/feedback/command-feedback` | 4 | 585 | 2 | 2 | 0 | `sem equivalente` | feedback humano com upload opcional |
| `packages/feedback/message-feedback` | 5 | 1551 | 2 | 3 | 0 | `sem equivalente` | feedback humano com upload opcional |
| `packages/fs/fs` | 5 | 888 | 3 | 2 | 0 | `packages/coding-agent/src/core/tools/` | seam de filesystem |
| `packages/fs/fs-local` | 8 | 3953 | 3 | 5 | 0 | `packages/coding-agent/src/core/tools/` | seam de filesystem |
| `packages/fs/fs-observation-policy` | 3 | 427 | 2 | 1 | 0 | `sem equivalente` | gate read-before-write/edit |
| `packages/fs/fs-patch` | 6 | 684 | 4 | 2 | 0 | `packages/coding-agent/src/core/tools/edit.ts` | aplicacao de patch estilo apply_patch |
| `packages/fs/fs-sandbox` | 4 | 661 | 2 | 2 | 0 | `packages/coding-agent/src/core/permissions/` | policy de FS por sandbox |
| `packages/fs/tool-fs` | 37 | 7145 | 21 | 16 | 0 | `packages/coding-agent/src/core/tools/` | read/write/edit/apply_patch/read_image |
| `packages/fs/tool-fs-search` | 14 | 3618 | 7 | 7 | 0 | `packages/coding-agent/src/core/tools/grep.ts` | glob/grep via ripgrep |
| `packages/fs/tool-str-replace-editor` | 2 | 1227 | 1 | 1 | 0 | `packages/coding-agent/src/core/tools/edit.ts` | editor unificado minimal view/create/str_replace |
| `packages/goal/command-goal` | 2 | 555 | 1 | 1 | 0 | `packages/coding-agent/src/extensions/goal/` | /goal e driver de rodadas |
| `packages/goal/goal` | 11 | 2537 | 7 | 4 | 0 | `packages/coding-agent/src/extensions/goal/` | /goal e driver de rodadas |
| `packages/goal/goal-round-driver` | 4 | 1825 | 3 | 1 | 0 | `packages/coding-agent/src/extensions/goal/` | /goal e driver de rodadas |
| `packages/goal/tool-goal` | 4 | 1234 | 3 | 1 | 0 | `packages/coding-agent/src/extensions/goal/` | /goal e driver de rodadas |
| `packages/guard/repeat-tool-reminder` | 2 | 712 | 1 | 1 | 0 | `sem equivalente` | lembrete de chamadas repetidas consecutivas |
| `packages/guard/timeout-policy` | 2 | 337 | 1 | 1 | 0 | `packages/coding-agent/src/core/bash-executor.ts` | timeout global em tools/execute |
| `packages/host/authentication-desktop` | 2 | 70 | 1 | 1 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/authentication-token` | 7 | 1491 | 3 | 4 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/directory-picker` | 3 | 189 | 2 | 1 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/directory-picker-auto` | 5 | 642 | 3 | 2 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/directory-picker-browse` | 3 | 570 | 2 | 1 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/directory-picker-native` | 14 | 1887 | 8 | 6 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/frontend-static` | 2 | 574 | 1 | 1 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/open-in-app` | 11 | 3259 | 7 | 4 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/plugin-inventory` | 3 | 452 | 2 | 1 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/product-telemetry-otel` | 5 | 471 | 1 | 4 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/host/webserver` | 5 | 2503 | 2 | 3 | 0 | `apps/p2/` | servicos host HTTP/web/auth |
| `packages/identity/anonymous-user-id` | 2 | 205 | 1 | 1 | 0 | `sem equivalente` | UUID anonimo de telemetria |
| `packages/interaction/action-cards` | 11 | 1195 | 5 | 6 | 0 | `sem equivalente` | cartoes de acao/recomendacao |
| `packages/interaction/commands` | 6 | 1450 | 4 | 2 | 0 | `packages/coding-agent/src/core/slash-commands.ts` | comandos slash humanos |
| `packages/interaction/permission-presets` | 7 | 1568 | 3 | 4 | 0 | `packages/coding-agent/src/core/permissions/` | presets read-only/workspace-write/danger-full-access |
| `packages/interaction/tool-ask-user` | 3 | 1033 | 2 | 1 | 0 | `packages/coding-agent/src/extensions/question/` | tool ask_user_question |
| `packages/interaction/user-approval` | 5 | 1206 | 3 | 2 | 0 | `packages/coding-agent/src/core/permissions/` | aprovacao de ferramentas |
| `packages/interaction/user-questions` | 7 | 2396 | 4 | 3 | 0 | `packages/coding-agent/src/extensions/question/` | seam ask_user_question |
| `packages/jobs/jobs` | 9 | 1034 | 6 | 3 | 0 | `packages/coding-agent/src/extensions/processos/` | registro e controle de jobs em background |
| `packages/jobs/jobs-local` | 9 | 3182 | 4 | 5 | 0 | `packages/coding-agent/src/extensions/processos/` | registro e controle de jobs em background |
| `packages/jobs/tool-jobs` | 5 | 2705 | 2 | 3 | 0 | `packages/coding-agent/src/extensions/processos/` | registro e controle de jobs em background |
| `packages/llm/deepseek-llm-api-extensions` | 3 | 385 | 2 | 1 | 0 | `sem equivalente` | extensoes proprietarias da API DeepSeek |
| `packages/llm/llm` | 24 | 8417 | 13 | 11 | 0 | `packages/ai/src/` | vocabulario LLM e seam de adapters |
| `packages/llm/llm-deepseek` | 64 | 13788 | 29 | 35 | 0 | `packages/ai/src/api/openai-completions.ts` | adapter nativo DeepSeek API |
| `packages/llm/llm-deepseek-account` | 8 | 835 | 3 | 5 | 0 | `sem equivalente` | rota autenticada por conta DeepSeek |
| `packages/llm/llm-deepseek-api-key` | 5 | 554 | 2 | 3 | 0 | `packages/ai/src/env-api-keys.ts` | resolucao de chave DeepSeek |
| `packages/llm/llm-pi-ai` | 47 | 13518 | 17 | 29 | 1 | `packages/ai/src/` | ponte multi-provider legada |
| `packages/llm/llm-retry` | 9 | 2010 | 4 | 5 | 0 | `packages/ai/src/utils/retry.ts` | politica de retry LLM |
| `packages/llm/plugin-package-inventory-deepseek` | 4 | 659 | 2 | 2 | 0 | `sem equivalente` | inventario de pacotes para telemetria DeepSeek |
| `packages/llm/token-meter` | 18 | 4342 | 12 | 6 | 0 | `packages/coding-agent/src/core/usage-totals.ts` | medicao de tokens/replay |
| `packages/lsp/lsp` | 4 | 508 | 3 | 1 | 0 | `packages/coding-agent/src/extensions/lsp/` | LSP stdio e tool lsp |
| `packages/lsp/lsp-stdio` | 18 | 4431 | 8 | 10 | 0 | `packages/coding-agent/src/extensions/lsp/` | LSP stdio e tool lsp |
| `packages/lsp/tool-lsp` | 6 | 1024 | 2 | 4 | 0 | `packages/coding-agent/src/extensions/lsp/` | LSP stdio e tool lsp |
| `packages/mcp/mcp-account` | 7 | 816 | 4 | 3 | 0 | `sem equivalente` | OAuth manager UI de conectores MCP |
| `packages/mcp/mcp-client` | 46 | 9900 | 19 | 27 | 0 | `packages/mcp/src/` | cliente e manager MCP |
| `packages/mcp/mcp-manager` | 6 | 2536 | 2 | 4 | 0 | `packages/mcp/src/` | cliente e manager MCP |
| `packages/mcp/mcp-resources` | 4 | 601 | 3 | 1 | 0 | `packages/mcp/src/` | cliente e manager MCP |
| `packages/plan/plan-mode` | 8 | 2391 | 4 | 4 | 0 | `packages/coding-agent/src/extensions/plan-mode/` | modo plano e exit_plan_mode |
| `packages/preset/agent-preset` | 4 | 325 | 3 | 1 | 0 | `packages/coding-agent/src/core/extensions/` | presets por composicao Cordis |
| `packages/preset/agent-preset-registry` | 21 | 2010 | 8 | 13 | 0 | `packages/coding-agent/src/core/extensions/` | presets por composicao Cordis |
| `packages/preset/persona` | 2 | 348 | 1 | 1 | 0 | `packages/coding-agent/src/core/extensions/` | presets por composicao Cordis |
| `packages/ptc-runtime/ptc-runtime` | 6 | 509 | 4 | 2 | 0 | `packages/codemode/src/` | runtime PTC em subprocesso Node vs QuickJS-WASM |
| `packages/ptc-runtime/ptc-runtime-node` | 68 | 12313 | 32 | 36 | 0 | `packages/codemode/src/` | runtime PTC em subprocesso Node vs QuickJS-WASM |
| `packages/sandbox/sandbox` | 9 | 1253 | 5 | 4 | 0 | `packages/coding-agent/src/core/permissions/` | confinamento bwrap/Landlock/Seatbelt/ACL vs guard lexical |
| `packages/sandbox/sandbox-local` | 11 | 2498 | 2 | 9 | 0 | `packages/coding-agent/src/core/permissions/` | confinamento bwrap/Landlock/Seatbelt/ACL vs guard lexical |
| `packages/sandbox/sandbox-policy` | 6 | 931 | 3 | 3 | 0 | `packages/coding-agent/src/core/permissions/` | confinamento bwrap/Landlock/Seatbelt/ACL vs guard lexical |
| `packages/sandbox/sandbox-windows-acl` | 30 | 7840 | 14 | 16 | 0 | `packages/coding-agent/src/core/permissions/` | confinamento bwrap/Landlock/Seatbelt/ACL vs guard lexical |
| `packages/schedule/schedule` | 38 | 10930 | 9 | 29 | 0 | `sem equivalente` | agendador cron/RFC 5545 embutido no harness |
| `packages/schedule/tool-schedule` | 3 | 1160 | 1 | 2 | 0 | `sem equivalente` | agendador cron/RFC 5545 embutido no harness |
| `packages/sdk/client` | 15 | 3796 | 6 | 9 | 0 | `packages/coding-agent/src/modes/rpc/` | SDK JSON-RPC TS |
| `packages/sdk/protocol` | 4 | 887 | 3 | 1 | 0 | `packages/coding-agent/src/modes/rpc/` | SDK JSON-RPC TS |
| `packages/sdk/server` | 29 | 6635 | 7 | 22 | 0 | `packages/coding-agent/src/modes/rpc/` | SDK JSON-RPC TS |
| `packages/session-query/session-log-export` | 23 | 5303 | 11 | 12 | 0 | `packages/coding-agent/src/core/session-export.ts` | exportacao HTML/JSONL |
| `packages/session-query/session-query` | 19 | 5360 | 13 | 6 | 0 | `packages/coding-agent/src/cli/session-picker.ts` | busca FTS5 e rastreio cross-session |
| `packages/session-query/session-query-sqlite` | 6 | 3997 | 3 | 3 | 0 | `packages/coding-agent/src/cli/session-picker.ts` | busca FTS5 e rastreio cross-session |
| `packages/session-query/tool-session-list` | 4 | 624 | 2 | 2 | 0 | `packages/coding-agent/src/cli/session-picker.ts` | busca FTS5 e rastreio cross-session |
| `packages/session/message-quotes` | 15 | 558 | 10 | 5 | 0 | `packages/coding-agent/src/core/session-manager.ts` | infraestrutura de sessao |
| `packages/session/session-checkpoint-policy` | 4 | 539 | 1 | 3 | 0 | `packages/coding-agent/src/core/session-manager.ts` | flush antes de request/tool |
| `packages/session/session-format` | 13 | 1716 | 9 | 4 | 0 | `packages/coding-agent/src/core/session-manager.ts` | versionamento e migracao v0->v4 |
| `packages/session/session-format-catalog` | 12 | 726 | 6 | 5 | 1 | `packages/coding-agent/src/core/session-manager.ts` | versionamento e migracao v0->v4 |
| `packages/session/session-format-v0-to-v1` | 16 | 5401 | 11 | 5 | 0 | `packages/coding-agent/src/core/session-manager.ts` | versionamento e migracao v0->v4 |
| `packages/session/session-format-v1-to-v2` | 10 | 3258 | 7 | 3 | 0 | `packages/coding-agent/src/core/session-manager.ts` | versionamento e migracao v0->v4 |
| `packages/session/session-format-v2-to-v3` | 16 | 2885 | 7 | 9 | 0 | `packages/coding-agent/src/core/session-manager.ts` | versionamento e migracao v0->v4 |
| `packages/session/session-format-v3-to-v4` | 38 | 4833 | 18 | 20 | 0 | `packages/coding-agent/src/core/session-manager.ts` | versionamento e migracao v0->v4 |
| `packages/session/session-log-deepseek` | 5 | 1481 | 2 | 3 | 0 | `sem equivalente` | envio incremental de log de sessao para DeepSeek |
| `packages/session/session-persistence` | 8 | 1902 | 5 | 3 | 0 | `packages/coding-agent/src/core/session-manager.ts` | persistencia JSONL / SQLite |
| `packages/session/session-persistence-jsonl` | 42 | 15195 | 14 | 28 | 0 | `packages/coding-agent/src/core/session-manager.ts` | persistencia JSONL / SQLite |
| `packages/session/session-persistence-sqlite` | 40 | 7088 | 10 | 30 | 0 | `packages/coding-agent/src/core/session-manager.ts` | persistencia JSONL / SQLite |
| `packages/session/session-projection` | 10 | 3039 | 2 | 8 | 0 | `packages/coding-agent/src/core/session-manager.ts` | projecoes puras sobre log |
| `packages/session/session-projection-cache` | 4 | 1883 | 2 | 2 | 0 | `packages/coding-agent/src/core/session-manager.ts` | projecoes puras sobre log |
| `packages/session/session-stats` | 6 | 749 | 4 | 2 | 0 | `packages/coding-agent/src/core/usage-totals.ts` | estatisticas de sessao |
| `packages/session/session-telemetry` | 4 | 1389 | 2 | 2 | 0 | `packages/telemetry/src/` | telemetria outbound de sessao |
| `packages/session/session-telemetry-otel` | 6 | 1555 | 1 | 5 | 0 | `packages/telemetry/src/` | telemetria outbound de sessao |
| `packages/session/session-title` | 11 | 2876 | 4 | 7 | 0 | `packages/coding-agent/src/extensions/session-title/` | titulo automatico de sessao |
| `packages/session/session-title-first-prompt-llm` | 4 | 719 | 1 | 3 | 0 | `packages/coding-agent/src/extensions/session-title/` | titulo automatico de sessao |
| `packages/session/session-title-llm` | 2 | 860 | 1 | 1 | 0 | `packages/coding-agent/src/extensions/session-title/` | titulo automatico de sessao |
| `packages/session/session-turn-outline` | 6 | 606 | 4 | 2 | 0 | `packages/coding-agent/src/core/session-manager.ts` | infraestrutura de sessao |
| `packages/session/tool-session-control` | 2 | 340 | 1 | 1 | 0 | `packages/coding-agent/src/core/session-manager.ts` | infraestrutura de sessao |
| `packages/session/working-directory` | 5 | 781 | 3 | 2 | 0 | `packages/coding-agent/src/core/session-cwd.ts` | diretorio de trabalho da sessao |
| `packages/settings/settings` | 12 | 1522 | 4 | 8 | 0 | `packages/coding-agent/src/core/settings-manager.ts` | configuracoes em camadas |
| `packages/shell/bash-local` | 3 | 993 | 1 | 2 | 0 | `packages/coding-agent/src/core/bash-executor.ts` | executor e tools shell |
| `packages/shell/bash-sandbox` | 10 | 1771 | 2 | 8 | 0 | `packages/coding-agent/src/core/permissions/` | execucao bash sob sandbox |
| `packages/shell/pwsh-local` | 4 | 1368 | 2 | 2 | 0 | `packages/coding-agent/src/core/tools/powershell.ts` | execucao PowerShell |
| `packages/shell/pwsh-sandbox` | 5 | 1037 | 2 | 3 | 0 | `packages/coding-agent/src/core/tools/powershell.ts` | execucao PowerShell |
| `packages/shell/shell` | 5 | 502 | 3 | 2 | 0 | `packages/coding-agent/src/core/bash-executor.ts` | executor e tools shell |
| `packages/shell/shell-env` | 3 | 504 | 2 | 1 | 0 | `packages/coding-agent/src/core/bash-executor.ts` | executor e tools shell |
| `packages/shell/tool-bash` | 7 | 3447 | 3 | 4 | 0 | `packages/coding-agent/src/core/bash-executor.ts` | executor e tools shell |
| `packages/shell/tool-bash-persistent` | 3 | 1477 | 1 | 2 | 0 | `packages/coding-agent/src/core/bash-executor.ts` | executor e tools shell |
| `packages/shell/tool-pwsh` | 9 | 3370 | 3 | 6 | 0 | `packages/coding-agent/src/core/tools/powershell.ts` | tool pwsh |
| `packages/shell/tool-pwsh-persistent` | 5 | 2124 | 1 | 4 | 0 | `packages/coding-agent/src/core/tools/powershell.ts` | tool pwsh |
| `packages/skill/skill` | 3 | 2177 | 2 | 1 | 0 | `packages/coding-agent/src/core/skills.ts` | catalogo e carregamento de skills |
| `packages/skill/skill-filesystem` | 3 | 2594 | 1 | 2 | 0 | `packages/coding-agent/src/core/skills.ts` | catalogo e carregamento de skills |
| `packages/skill/skill-office` | 13 | 1279 | 1 | 12 | 0 | `sem equivalente` | skills embutidas de Office |
| `packages/skill/tool-skill` | 2 | 1717 | 1 | 1 | 0 | `packages/coding-agent/src/core/skills.ts` | catalogo e carregamento de skills |
| `packages/skill/tool-workspace-dependencies` | 4 | 1019 | 2 | 2 | 0 | `sem equivalente` | deps Python para skills |
| `packages/spill/spill` | 3 | 199 | 2 | 1 | 0 | `packages/coding-agent/src/core/tools/truncate.ts` | spill em arquivo vs truncamento de saída |
| `packages/spill/spill-local` | 5 | 1390 | 3 | 2 | 0 | `packages/coding-agent/src/core/tools/truncate.ts` | spill em arquivo vs truncamento de saída |
| `packages/spill/spill-policy` | 9 | 1615 | 4 | 5 | 0 | `packages/coding-agent/src/core/tools/truncate.ts` | spill em arquivo vs truncamento de saída |
| `packages/ssh/fs-ssh` | 2 | 368 | 1 | 1 | 0 | `packages/env/src/` | execucao/FS/sandbox via SSH |
| `packages/ssh/sandbox-ssh` | 2 | 122 | 1 | 1 | 0 | `packages/env/src/` | execucao/FS/sandbox via SSH |
| `packages/ssh/ssh` | 30 | 4662 | 8 | 22 | 0 | `packages/env/src/` | execucao/FS/sandbox via SSH |
| `packages/ssh/ssh-helper-runtime` | 4 | 298 | 1 | 3 | 0 | `packages/env/src/` | execucao/FS/sandbox via SSH |
| `packages/ssh/subprocess-ssh` | 6 | 1157 | 1 | 5 | 0 | `packages/env/src/` | execucao/FS/sandbox via SSH |
| `packages/storage/storage` | 6 | 710 | 4 | 2 | 0 | `packages/durable/src/` | storage KV/domain/SQLite |
| `packages/storage/storage-domain` | 7 | 1624 | 5 | 2 | 0 | `packages/durable/src/` | storage KV/domain/SQLite |
| `packages/storage/storage-json` | 7 | 1683 | 5 | 2 | 0 | `packages/durable/src/` | storage KV/domain/SQLite |
| `packages/storage/storage-sqlite` | 4 | 1015 | 3 | 1 | 0 | `packages/durable/src/` | storage KV/domain/SQLite |
| `packages/subagent/subagent` | 55 | 16533 | 22 | 33 | 0 | `packages/coding-agent/src/extensions/subagent/` | registro e contrato de subagentes |
| `packages/subagent/subagent-acp` | 8 | 2936 | 2 | 6 | 0 | `sem equivalente` | subagente sobre ACP |
| `packages/subagent/subagent-claude-code` | 10 | 3805 | 3 | 7 | 0 | `sem equivalente` | backend externo Claude Code |
| `packages/subagent/subagent-codex` | 13 | 5187 | 3 | 10 | 0 | `sem equivalente` | backend externo Codex |
| `packages/subagent/subagent-dsh-sdk` | 10 | 2135 | 2 | 8 | 0 | `sem equivalente` | subagente via SDK |
| `packages/subagent/subagent-fork-in-process` | 4 | 568 | 1 | 3 | 0 | `packages/coding-agent/src/extensions/subagent/` | fork de sessao em subagente |
| `packages/subagent/subagent-spawn-in-process` | 4 | 586 | 1 | 3 | 0 | `packages/coding-agent/src/extensions/subagent/` | spawn em processo vs filho OS no nycode |
| `packages/subagent/tool-subagent` | 16 | 4259 | 7 | 9 | 0 | `packages/coding-agent/src/extensions/subagent/` | tool subagent / subagent_fork |
| `packages/subagent/tool-subagent-control` | 8 | 1914 | 3 | 5 | 0 | `packages/coding-agent/src/extensions/subagent/` | send_message / wait_agent / list_agents / interrupt_agent |
| `packages/subprocess/subprocess` | 9 | 925 | 5 | 4 | 0 | `packages/coding-agent/src/core/exec.ts` | processos filhos / arvore de processos |
| `packages/subprocess/subprocess-local` | 40 | 14094 | 19 | 21 | 0 | `packages/coding-agent/src/core/exec.ts` | processos filhos / arvore de processos |
| `packages/subprocess/win32-process` | 15 | 2510 | 8 | 7 | 0 | `packages/coding-agent/src/core/exec.ts` | processos filhos / arvore de processos |
| `packages/team/agent-team` | 19 | 3012 | 11 | 8 | 0 | `sem equivalente` | task board DAG compartilhado entre subagentes |
| `packages/team/tool-agent-team` | 2 | 1356 | 1 | 1 | 0 | `sem equivalente` | task board DAG compartilhado entre subagentes |
| `packages/telemetry/otel` | 7 | 941 | 5 | 2 | 0 | `packages/telemetry/src/` | contratos/canais OTel |
| `packages/terminal/terminal` | 4 | 1328 | 3 | 1 | 0 | `packages/coding-agent/src/extensions/processos/` | terminais PTY persistentes |
| `packages/terminal/terminal-bash` | 10 | 4762 | 4 | 6 | 0 | `packages/coding-agent/src/extensions/processos/` | terminais PTY persistentes |
| `packages/test-support/agent-loop-testkit` | 5 | 385 | 0 | 5 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/client-runtime` | 35 | 5766 | 0 | 35 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/llm-mock-server` | 6 | 1516 | 0 | 6 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/llm-replay` | 4 | 3740 | 0 | 4 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/loader-smoke` | 11 | 1117 | 0 | 11 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/remote-mock` | 11 | 1845 | 0 | 11 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/session-snapshot` | 40 | 11131 | 0 | 40 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/test-support/tool-testkit` | 2 | 136 | 0 | 2 | 0 | `packages/coding-agent/test/suite/harness.ts` | testkits e replay sem API real |
| `packages/todo/tool-todo` | 7 | 954 | 3 | 4 | 0 | `packages/coding-agent/src/extensions/todo/` | tool todo_write |
| `packages/tsdown.worker.ts` | 1 | 13 | 1 | 0 | 0 | `sem equivalente` | worker de empacotamento tsdown |
| `packages/typert/generator` | 36 | 15265 | 12 | 22 | 2 | `packages/chord/src/` | RPC tipado / runtime de objetos remoto |
| `packages/typert/loader` | 3 | 1356 | 1 | 2 | 0 | `packages/chord/src/` | RPC tipado / runtime de objetos remoto |
| `packages/typert/protocol` | 15 | 2941 | 8 | 7 | 0 | `packages/chord/src/` | RPC tipado / runtime de objetos remoto |
| `packages/typert/registry` | 6 | 1760 | 5 | 1 | 0 | `packages/chord/src/` | RPC tipado / runtime de objetos remoto |
| `packages/util/atomic-write` | 2 | 806 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/brand` | 2 | 52 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/chunked-list` | 2 | 117 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/code-language` | 2 | 407 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/crypto` | 2 | 78 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/deque` | 3 | 225 | 2 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/error` | 2 | 41 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/file-drag` | 2 | 107 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/home-paths` | 2 | 393 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/http-proxy` | 7 | 1658 | 3 | 4 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/launch-environment` | 2 | 224 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/lazy-require` | 3 | 53 | 1 | 2 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/native-command` | 16 | 2030 | 9 | 7 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/official-bundles` | 5 | 245 | 3 | 1 | 1 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/output-retention` | 2 | 869 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/package-manifest` | 3 | 167 | 3 | 0 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/plugin-detail` | 7 | 737 | 5 | 2 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/plugin-market-index` | 5 | 900 | 3 | 2 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/ripgrep` | 3 | 298 | 1 | 2 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/text-search` | 2 | 504 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/time` | 12 | 2958 | 6 | 6 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/timeout` | 2 | 518 | 1 | 1 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/values` | 4 | 2276 | 2 | 2 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/util/workspace-path` | 5 | 493 | 2 | 3 | 0 | `packages/coding-agent/src/utils/` | utilitarios compartilhados |
| `packages/web/tool-web` | 9 | 2803 | 5 | 4 | 0 | `packages/coding-agent/src/extensions/web/` | web_search e web_fetch SSRF-safe |
| `packages/web/web` | 3 | 996 | 2 | 1 | 0 | `packages/coding-agent/src/extensions/web/` | web_search e web_fetch SSRF-safe |
| `packages/web/web-deepseek-api` | 16 | 3277 | 4 | 12 | 0 | `sem equivalente` | search/fetch via API DeepSeek |
| `packages/web/web-fetch-http` | 7 | 1454 | 4 | 3 | 0 | `packages/coding-agent/src/extensions/web/` | web_search e web_fetch SSRF-safe |
| `packages/web/web-search-deepseek` | 8 | 2261 | 3 | 5 | 0 | `sem equivalente` | provider DeepSeek Search |
| `packages/workflow/tool-workflow` | 4 | 1366 | 3 | 1 | 0 | `sem equivalente` | tool workflow programatica |
| `packages/workflow/workflow` | 4 | 527 | 3 | 1 | 0 | `packages/durable/src/` | seam de workflow |
| `packages/workflow/workflow-ptc` | 21 | 3799 | 9 | 11 | 1 | `packages/codemode/src/` | orquestracao programatica de subagentes via PTC |
| `packages/workspace/workspace` | 6 | 3079 | 5 | 1 | 0 | `apps/p2/plugins/` | entidade workspace |
| `python/sdk` | 42 | 8570 | 12 | 30 | 0 | `sem equivalente` | SDK Python cliente |
| `python/sdk-runtime` | 4 | 558 | 4 | 0 | 0 | `sem equivalente` | wheel runtime empacotando CLI dsh |
