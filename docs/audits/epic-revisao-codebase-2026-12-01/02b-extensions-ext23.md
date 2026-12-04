# Revisao de codigo — `EXT23` (`packages/coding-agent` `extensions/_shared`, `extensions/llama`, `extensions/image-open`)

- **Lane**: `EXT23`
- **Prefixo de achados**: `U02-EXT23`
- **Escopo**:
  - `packages/coding-agent/src/extensions/_shared/**` (69 arquivos: 65 `.ts` + 4 `.md`)
  - `packages/coding-agent/src/extensions/image-open/**` (2 arquivos `.ts`)
  - `packages/coding-agent/src/extensions/llama/**` (5 arquivos `.ts`)
  - `packages/coding-agent/test/extensions/_shared/**` (18 arquivos `.ts`)
  - `packages/coding-agent/test/extensions/image-open/**` (3 arquivos `.ts`)
  - `packages/coding-agent/test/extensions/llama/**` (4 arquivos `.ts`)
  - Extra autorizado no prompt: `packages/coding-agent/src/extensions/question/overlay.ts` (apenas o sitio `"done" in effect` para o ripple de `Effect` em `_shared/ui/question-nav.ts`).
- **Regra do dono (2026-12-02)**: nenhum comando de execucao (testes, `tsc`, build, cobertura ou `structure.py`) foi rodado; apenas leitura, `rg`, `codegraph`, `git status`/`git diff` e formatacao via `biome check --write` nos arquivos modificados/criados.

## Inventario

| Arquivo (`packages/coding-agent/`) | Linhas iniciais | Lido por inteiro | Achados |
| --- | ---: | :---: | --- |
| `src/extensions/_shared/builtin-styles/concise.md` | 13 | nao | — |
| `src/extensions/_shared/builtin-styles/explanatory.md` | 15 | nao | — |
| `src/extensions/_shared/builtin-styles/learning.md` | 15 | nao | — |
| `src/extensions/_shared/builtin-styles/proactive.md` | 9 | nao | — |
| `src/extensions/_shared/commands/command-file.ts` | 466 | nao | — |
| `src/extensions/_shared/commands/frontmatter.ts` | 61 | nao | — |
| `src/extensions/_shared/commands/prompt-options.ts` | 57 | nao | — |
| `src/extensions/_shared/commands/turn-override.ts` | 74 | nao | — |
| `src/extensions/_shared/events/instruction-events.ts` | 82 | nao | — |
| `src/extensions/_shared/events/mcp-alias.ts` | 27 | nao | — |
| `src/extensions/_shared/events/plan-mode-state.ts` | 107 | nao | — |
| `src/extensions/_shared/events/session-mailbox.ts` | 113 | nao | — |
| `src/extensions/_shared/events/skill-hooks.ts` | 24 | nao | — |
| `src/extensions/_shared/events/subagent-events.ts` | 34 | nao | — |
| `src/extensions/_shared/events/subagent-hooks.ts` | 29 | nao | — |
| `src/extensions/_shared/goal/active-goal.ts` | 17 | nao | — |
| `src/extensions/_shared/goal/goal-evaluator.ts` | 483 | nao | — |
| `src/extensions/_shared/goal/goal-state.ts` | 25 | nao | — |
| `src/extensions/_shared/goal/goal-ui.ts` | 114 | nao | — |
| `src/extensions/_shared/hooks/slots.ts` | 65 | nao | — |
| `src/extensions/_shared/model/effort.ts` | 13 | nao | — |
| `src/extensions/_shared/model/fast-model.ts` | 109 | nao | — |
| `src/extensions/_shared/model/model-complete.ts` | 261 | nao | — |
| `src/extensions/_shared/model/model-lock-policy.ts` | 91 | nao | — |
| `src/extensions/_shared/model/model-lookup.ts` | 33 | nao | — |
| `src/extensions/_shared/model/string-enum.ts` | 14 | nao | — |
| `src/extensions/_shared/patch/calls.ts` | 82 | nao | — |
| `src/extensions/_shared/patch/parser.ts` | 137 | nao | — |
| `src/extensions/_shared/project/context-files.ts` | 14 | nao | — |
| `src/extensions/_shared/project/external-imports.ts` | 77 | nao | — |
| `src/extensions/_shared/project/project-approval.ts` | 172 | nao | — |
| `src/extensions/_shared/project/project-root.ts` | 244 | nao | — |
| `src/extensions/_shared/rules/bash-rules.ts` | 1 | nao | — |
| `src/extensions/_shared/rules/claude-tool-names.ts` | 1 | nao | — |
| `src/extensions/_shared/rules/path-rules.ts` | 1 | nao | — |
| `src/extensions/_shared/rules/scope-rules.ts` | 1 | nao | — |
| `src/extensions/_shared/rules/tool-target.ts` | 1 | nao | — |
| `src/extensions/_shared/seams/add-dir-flag.ts` | 28 | nao | — |
| `src/extensions/_shared/seams/agent-run.ts` | 51 | nao | — |
| `src/extensions/_shared/seams/background-agents.ts` | 20 | nao | — |
| `src/extensions/_shared/seams/background-shell.ts` | 53 | nao | — |
| `src/extensions/_shared/seams/mcp-call.ts` | 31 | nao | — |
| `src/extensions/_shared/seams/rewind-files.ts` | 49 | nao | — |
| `src/extensions/_shared/seams/shared-slot.ts` | 23 | nao | — |
| `src/extensions/_shared/settings/cli-settings.ts` | 335 | nao | — |
| `src/extensions/_shared/settings/config-dir.ts` | 12 | nao | — |
| `src/extensions/_shared/settings/managed-settings.ts` | 118 | nao | — |
| `src/extensions/_shared/settings/plugins.ts` | 548 | nao | — |
| `src/extensions/_shared/settings/settings-chain.ts` | 157 | nao | — |
| `src/extensions/_shared/settings/settings-watch.ts` | 70 | nao | — |
| `src/extensions/_shared/shell/command-spans.ts` | 306 | nao | — |
| `src/extensions/_shared/shell/process-tree.ts` | 76 | nao | — |
| `src/extensions/_shared/shell/shell-resolve.ts` | 163 | nao | — |
| `src/extensions/_shared/shell/shell-split.ts` | 170 | nao | — |
| `src/extensions/_shared/shell/strip-comments.ts` | 104 | nao | — |
| `src/extensions/_shared/ui/a11y.ts` | 135 | nao | — |
| `src/extensions/_shared/ui/main-session.ts` | 7 | nao | — |
| `src/extensions/_shared/ui/permission-steer.ts` | 16 | nao | — |
| `src/extensions/_shared/ui/question-nav.ts` | 511 | nao | — |
| `src/extensions/_shared/ui/todo-widget.ts` | 22 | nao | — |
| `src/extensions/_shared/util/atomic-write.ts` | 10 | nao | — |
| `src/extensions/_shared/util/package-version.ts` | 8 | nao | — |
| `src/extensions/_shared/util/sanitize-output.ts` | 70 | nao | — |
| `src/extensions/_shared/util/stat-token.ts` | 14 | nao | — |
| `src/extensions/_shared/util/system-reminder.ts` | 13 | nao | — |
| `src/extensions/_shared/util/values.ts` | 70 | nao | — |
| `src/extensions/_shared/web/html-markdown.ts` | 212 | nao | — |
| `src/extensions/_shared/web/output-guard.ts` | 35 | nao | — |
| `src/extensions/_shared/web/web-transport.ts` | 103 | nao | — |
| `src/extensions/image-open/image-background.ts` | 302 | nao | — |
| `src/extensions/image-open/index.ts` | 201 | nao | — |
| `src/extensions/llama/client.ts` | 361 | nao | — |
| `src/extensions/llama/huggingface.ts` | 158 | nao | — |
| `src/extensions/llama/index.ts` | 230 | nao | — |
| `src/extensions/llama/provider.ts` | 302 | nao | — |
| `src/extensions/llama/ui.ts` | 575 | nao | — |
| `test/extensions/_shared/goal/goal.test.ts` | 211 | nao | — |
| `test/extensions/_shared/model/model-complete.test.ts` | 110 | nao | — |
| `test/extensions/_shared/model/model-lock-policy.test.ts` | 73 | nao | — |
| `test/extensions/_shared/patch/parser.test.ts` | 84 | nao | — |
| `test/extensions/_shared/project/project-approval.test.ts` | 34 | nao | — |
| `test/extensions/_shared/project/project-root.test.ts` | 81 | nao | — |
| `test/extensions/_shared/rules/path-rules.test.ts` | 62 | nao | — |
| `test/extensions/_shared/settings/cli-settings-mcp-proto.test.ts` | 46 | nao | — |
| `test/extensions/_shared/settings/config-dir.test.ts` | 18 | nao | — |
| `test/extensions/_shared/settings/local-marketplace.test.ts` | 73 | nao | — |
| `test/extensions/_shared/settings/plugins-managed-cache.test.ts` | 61 | nao | — |
| `test/extensions/_shared/settings/plugins-precedence-and-versions.test.ts` | 129 | nao | — |
| `test/extensions/_shared/settings/settings-watch.test.ts` | 35 | nao | — |
| `test/extensions/_shared/settings/user-config-scope.test.ts` | 117 | nao | — |
| `test/extensions/_shared/shell/command-spans.test.ts` | 39 | nao | — |
| `test/extensions/_shared/ui/a11y-sanitize.test.ts` | 34 | nao | — |
| `test/extensions/_shared/ui/a11y.test.ts` | 219 | nao | — |
| `test/extensions/_shared/util/system-reminder.test.ts` | 30 | nao | — |
| `test/extensions/image-open/image-background.test.ts` | 432 | nao | — |
| `test/extensions/image-open/image-open.test.ts` | 327 | nao | — |
| `test/extensions/image-open/native-click-fixture.ts` | 45 | nao | — |
| `test/extensions/llama/llama-decision-models-and-downloads.test.ts` | 488 | nao | — |
| `test/extensions/llama/llama-extension-test-support.ts` | 346 | nao | — |
| `test/extensions/llama/llama-provider-and-models.test.ts` | 346 | nao | — |
| `test/extensions/llama/ui.test.ts` | 144 | nao | — |

## Diario

- 2026-12-04: Lidos brief `extensions-review.md`, `contrato-de-lane.md`, `AGENTS.md`, ADRs 0034..0039, modelo `01b-coding-agent-core-rest-a.md`, `02b-extensions-ext24.md` (ripple `Effect`), e identificados 9 achados herdados em `plano-remediacao-2026-11-27.md`. Inventario inicial de 101 arquivos criado (76 `src/` incluindo 4 `.md` + 25 `test/`). Proximo passo: ler os arquivos em lotes por dominio e revisar bugs, seguranca, recursos, tipagem estrita e achados herdados.
