# Comparação integral por pacote (`408` pacotes `dsh` + `vendor/cordis` = `409` alvos)

Comparação técnico-arquitetural de **100%** dos **409** pacotes do `deepseek-harness` (`4b399c39a6d1`) mapeados contra a base integral do `nycode` (`b8739b51965a`), agrupada em **65** arquivos temáticos sob `comparacao/<grupo>.md`.

- **Resumo por classificação de pacote/alvo**: **30** pacotes/alvos com achado **Classe A** adotável a custo zero, **40** com propostas **Classe B** condicionadas a eval e **339** rejeitados/já cobertos/fora de escopo (**Classe C**).
- **Critério estrito**: todas as citações `arquivo:linha` exibidas em `comparacao/*.md` foram validadas mecanicamente contra `dsh-ref` e `nycode`.
- **Índice executivo por área e decisões**: ver [matriz.md](matriz.md), [backlog.md](backlog.md) e [rejeitados.md](rejeitados.md).

| Grupo | Pacotes | Arquivos lidos | LOC analisadas | Pacotes A | Pacotes B | Pacotes C | Detalhamento |
|---|---:|---:|---:|---:|---:|---:|---|
| `apps-cli` | 1 | 157 | 20258 | 1 | 0 | 0 | [comparacao/apps-cli.md](comparacao/apps-cli.md) |
| `apps-desktop` | 1 | 548 | 65046 | 0 | 0 | 1 | [comparacao/apps-desktop.md](comparacao/apps-desktop.md) |
| `apps-desktop-host` | 1 | 17 | 1239 | 0 | 0 | 1 | [comparacao/apps-desktop-host.md](comparacao/apps-desktop-host.md) |
| `apps-desktop-publisher` | 1 | 46 | 3811 | 0 | 0 | 1 | [comparacao/apps-desktop-publisher.md](comparacao/apps-desktop-publisher.md) |
| `apps-plugin-market-generator` | 1 | 16 | 2560 | 0 | 0 | 1 | [comparacao/apps-plugin-market-generator.md](comparacao/apps-plugin-market-generator.md) |
| `apps-web` | 1 | 374 | 90509 | 0 | 0 | 1 | [comparacao/apps-web.md](comparacao/apps-web.md) |
| `native-system` | 1 | 37 | 3081 | 1 | 0 | 0 | [comparacao/native-system.md](comparacao/native-system.md) |
| `packages-account` | 2 | 25 | 5577 | 0 | 0 | 2 | [comparacao/packages-account.md](comparacao/packages-account.md) |
| `packages-acp` | 1 | 20 | 5469 | 0 | 0 | 1 | [comparacao/packages-acp.md](comparacao/packages-acp.md) |
| `packages-api` | 9 | 256 | 75350 | 0 | 0 | 9 | [comparacao/packages-api.md](comparacao/packages-api.md) |
| `packages-attachment` | 2 | 30 | 4942 | 0 | 0 | 2 | [comparacao/packages-attachment.md](comparacao/packages-attachment.md) |
| `packages-boot` | 6 | 135 | 36973 | 0 | 1 | 5 | [comparacao/packages-boot.md](comparacao/packages-boot.md) |
| `packages-browser-use` | 1 | 5 | 153 | 0 | 0 | 1 | [comparacao/packages-browser-use.md](comparacao/packages-browser-use.md) |
| `packages-bundle` | 6 | 52 | 8116 | 0 | 2 | 4 | [comparacao/packages-bundle.md](comparacao/packages-bundle.md) |
| `packages-client` | 80 | 2607 | 485336 | 0 | 0 | 80 | [comparacao/packages-client.md](comparacao/packages-client.md) |
| `packages-compaction` | 5 | 38 | 9813 | 0 | 3 | 2 | [comparacao/packages-compaction.md](comparacao/packages-compaction.md) |
| `packages-computer-use` | 1 | 5 | 153 | 0 | 0 | 1 | [comparacao/packages-computer-use.md](comparacao/packages-computer-use.md) |
| `packages-connector` | 9 | 98 | 11655 | 0 | 0 | 9 | [comparacao/packages-connector.md](comparacao/packages-connector.md) |
| `packages-context` | 7 | 50 | 22302 | 0 | 2 | 5 | [comparacao/packages-context.md](comparacao/packages-context.md) |
| `packages-core` | 10 | 158 | 53571 | 4 | 2 | 4 | [comparacao/packages-core.md](comparacao/packages-core.md) |
| `packages-credentials` | 3 | 22 | 5540 | 1 | 0 | 2 | [comparacao/packages-credentials.md](comparacao/packages-credentials.md) |
| `packages-deliverables` | 3 | 28 | 3508 | 0 | 0 | 3 | [comparacao/packages-deliverables.md](comparacao/packages-deliverables.md) |
| `packages-document` | 2 | 28 | 5397 | 0 | 0 | 2 | [comparacao/packages-document.md](comparacao/packages-document.md) |
| `packages-experimental` | 59 | 1770 | 338139 | 1 | 4 | 54 | [comparacao/packages-experimental.md](comparacao/packages-experimental.md) |
| `packages-extensions` | 6 | 88 | 17134 | 0 | 0 | 6 | [comparacao/packages-extensions.md](comparacao/packages-extensions.md) |
| `packages-feedback` | 2 | 11 | 2255 | 0 | 0 | 2 | [comparacao/packages-feedback.md](comparacao/packages-feedback.md) |
| `packages-fs` | 8 | 87 | 19256 | 1 | 1 | 6 | [comparacao/packages-fs.md](comparacao/packages-fs.md) |
| `packages-goal` | 4 | 26 | 6471 | 0 | 0 | 4 | [comparacao/packages-goal.md](comparacao/packages-goal.md) |
| `packages-guard` | 2 | 6 | 1201 | 0 | 1 | 1 | [comparacao/packages-guard.md](comparacao/packages-guard.md) |
| `packages-host` | 11 | 73 | 12719 | 0 | 0 | 11 | [comparacao/packages-host.md](comparacao/packages-host.md) |
| `packages-identity` | 1 | 3 | 266 | 0 | 0 | 1 | [comparacao/packages-identity.md](comparacao/packages-identity.md) |
| `packages-interaction` | 6 | 45 | 9256 | 0 | 0 | 6 | [comparacao/packages-interaction.md](comparacao/packages-interaction.md) |
| `packages-jobs` | 3 | 26 | 7149 | 1 | 1 | 1 | [comparacao/packages-jobs.md](comparacao/packages-jobs.md) |
| `packages-llm` | 9 | 192 | 47489 | 0 | 5 | 4 | [comparacao/packages-llm.md](comparacao/packages-llm.md) |
| `packages-lsp` | 3 | 31 | 6182 | 0 | 0 | 3 | [comparacao/packages-lsp.md](comparacao/packages-lsp.md) |
| `packages-mcp` | 4 | 68 | 14156 | 1 | 0 | 3 | [comparacao/packages-mcp.md](comparacao/packages-mcp.md) |
| `packages-plan` | 1 | 9 | 2500 | 0 | 1 | 0 | [comparacao/packages-plan.md](comparacao/packages-plan.md) |
| `packages-preset` | 3 | 33 | 2886 | 0 | 0 | 3 | [comparacao/packages-preset.md](comparacao/packages-preset.md) |
| `packages-ptc-runtime` | 2 | 76 | 12956 | 0 | 0 | 2 | [comparacao/packages-ptc-runtime.md](comparacao/packages-ptc-runtime.md) |
| `packages-raiz` | 1 | 1 | 13 | 0 | 0 | 1 | [comparacao/packages-raiz.md](comparacao/packages-raiz.md) |
| `packages-sandbox` | 4 | 62 | 12896 | 4 | 0 | 0 | [comparacao/packages-sandbox.md](comparacao/packages-sandbox.md) |
| `packages-schedule` | 2 | 43 | 12287 | 0 | 0 | 2 | [comparacao/packages-schedule.md](comparacao/packages-schedule.md) |
| `packages-sdk` | 3 | 51 | 11564 | 0 | 0 | 3 | [comparacao/packages-sdk.md](comparacao/packages-sdk.md) |
| `packages-session` | 23 | 305 | 63442 | 5 | 0 | 18 | [comparacao/packages-session.md](comparacao/packages-session.md) |
| `packages-session-query` | 4 | 56 | 15558 | 0 | 2 | 2 | [comparacao/packages-session-query.md](comparacao/packages-session-query.md) |
| `packages-settings` | 1 | 13 | 1559 | 0 | 0 | 1 | [comparacao/packages-settings.md](comparacao/packages-settings.md) |
| `packages-shell` | 10 | 67 | 19045 | 2 | 6 | 2 | [comparacao/packages-shell.md](comparacao/packages-shell.md) |
| `packages-skill` | 5 | 32 | 10055 | 0 | 0 | 5 | [comparacao/packages-skill.md](comparacao/packages-skill.md) |
| `packages-spill` | 3 | 20 | 3420 | 1 | 1 | 1 | [comparacao/packages-spill.md](comparacao/packages-spill.md) |
| `packages-ssh` | 5 | 49 | 6801 | 0 | 0 | 5 | [comparacao/packages-ssh.md](comparacao/packages-ssh.md) |
| `packages-storage` | 4 | 28 | 5297 | 1 | 0 | 3 | [comparacao/packages-storage.md](comparacao/packages-storage.md) |
| `packages-subagent` | 9 | 147 | 39100 | 0 | 3 | 6 | [comparacao/packages-subagent.md](comparacao/packages-subagent.md) |
| `packages-subprocess` | 3 | 67 | 17715 | 1 | 0 | 2 | [comparacao/packages-subprocess.md](comparacao/packages-subprocess.md) |
| `packages-team` | 2 | 23 | 4550 | 0 | 2 | 0 | [comparacao/packages-team.md](comparacao/packages-team.md) |
| `packages-telemetry` | 1 | 8 | 978 | 1 | 0 | 0 | [comparacao/packages-telemetry.md](comparacao/packages-telemetry.md) |
| `packages-terminal` | 2 | 16 | 6260 | 0 | 2 | 0 | [comparacao/packages-terminal.md](comparacao/packages-terminal.md) |
| `packages-test-support` | 8 | 133 | 28537 | 1 | 0 | 7 | [comparacao/packages-test-support.md](comparacao/packages-test-support.md) |
| `packages-todo` | 1 | 8 | 1042 | 0 | 0 | 1 | [comparacao/packages-todo.md](comparacao/packages-todo.md) |
| `packages-typert` | 4 | 64 | 25615 | 0 | 0 | 4 | [comparacao/packages-typert.md](comparacao/packages-typert.md) |
| `packages-util` | 24 | 121 | 18428 | 3 | 0 | 21 | [comparacao/packages-util.md](comparacao/packages-util.md) |
| `packages-web` | 5 | 48 | 11258 | 0 | 0 | 5 | [comparacao/packages-web.md](comparacao/packages-web.md) |
| `packages-workflow` | 3 | 31 | 5931 | 0 | 0 | 3 | [comparacao/packages-workflow.md](comparacao/packages-workflow.md) |
| `packages-workspace` | 1 | 7 | 3164 | 0 | 0 | 1 | [comparacao/packages-workspace.md](comparacao/packages-workspace.md) |
| `python` | 2 | 50 | 10455 | 0 | 0 | 2 | [comparacao/python.md](comparacao/python.md) |
| `vendor-cordis` | 1 | 9 | 2865 | 0 | 1 | 0 | [comparacao/vendor-cordis.md](comparacao/vendor-cordis.md) |
| **Total** | **409** | **8755** | **1758209** | **30** | **40** | **339** | |
