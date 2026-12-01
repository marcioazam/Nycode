# Achado 39 — Ergonomia do Fluxo Interativo (`Clear context` no Plan Mode, Notificação de Gate, Sleep Inhibitor e `status-line` Codex)

- **Classificação**: **Classe B** (adiciona fluxo "Clear context and implement" no `plan-mode`, integra notificações OSC em `ctx.ui.confirm`, adiciona inibidor OS durante turnos/`auto-resume`, parsing de headers `x-codex-*` de rate limit, fallback `PasteBurst` sem bracketed paste e refinamentos de UX interativa — altera comportamento visível no `plan-mode` e na barra de status, exigindo testes e eval de UX/plan-mode).
- **Prioridade no backlog**: #22 (Classe B — **P3**).

## 1. Como o Codex faz

1. **Reiniciar sessão limpa ao aprovar plano**: `codex-rs/tui/src/chatwidget/plan_implementation.rs:10-95` inclui `"Yes, clear context and implement"` exibindo o percentual/uso atual de contexto (`"Start a fresh thread (current context: 89% used)"`) e enviando `AppEvent::ImplementPlanInFreshSession`.
2. **Notificação de alta prioridade em aprovações e inibidor de idle-sleep**: `notifications.rs:1-131` dá prioridade máxima a `ExecApprovalRequested`/`EditApprovalRequested`; `turn_lifecycle.rs:1-117` mantém um `SleepInhibitor` ativo enquanto há turno rodando.
3. **Headers de cota OpenAI/Codex**: `codex-rs/codex-api/src/rate_limits.rs:23-51` extrai dinamicamente `x-<limit_id>-primary-used-percent`/`secondary`, créditos e eventos `codex.rate_limits` para exibição.
4. **Ergonomia complementar**: `transcript_export.rs:299-316` exporta conversa em Markdown com `NamedTempFile` + `persist_noclobber`; `paste_burst.rs:20-55` detecta rajadas byte-a-byte sem bracketed paste; `startup_recovery.rs` imprime `Unsent draft:` em erro fatal; `startup_submission.rs` arma Enter durante boot lento; `config_panel.rs` avisa quando gravação global está sombreada por projeto/env; `external_editor.rs` respeita aspas no comando de editor.

## 2. Como o `nycode` faz

1. **`plan-mode` sem opção de contexto limpo**: `promptPlanNextAction` (`packages/coding-agent/src/extensions/plan-mode/index.ts:369-387`) oferece apenas `"Execute the plan"`, `"Stay in plan mode"` e `"Refine the plan"`, carregando todo o histórico de exploração da fase de planejamento para a implementação.
2. **Notificador omite `ctx.ui.confirm` e não inibe sleep**: `extensions/notify/index.ts` notifica fim de turno e `question`, deixando `ctx.ui.confirm` do `gateToolCall` (`core/permissions/gate.ts:72`) aguardando em silêncio; `events.ts` e `auto-resume` não mantêm inibidor de suspensão de notebook/OS durante espera longa.
3. **Status line lê apenas headers Anthropic e `/export` só gera JSONL/HTML sem noclobber**: `extensions/status-line/rate-limits.ts` ignora headers `x-codex-*`; `handleExportCommand` não exporta `.md` direto e sobrescreve arquivo existente sem checar; `input.ts:480-483` descarta Enter durante boot lento exibindo `"Startup is still in progress"`; `settings-manager.ts` + `/settings` salvam `globalSettings` sem avisar se `.nycode/settings.json` ou env `NYCODE_*` mantém override ativo.

## 3. Diferença Concreta

São refinamentos ergonômicos independentes que o Codex poliu na camada interativa e de UX; individualmente têm baixo risco e custo zero de tokens de LLM quando bem isolados, mas em bloco tocam vários caminhos interativos (`plan-mode`, `notify`, `status-line`, `export`, `editor`).

## 4. Benefício e Custo

- **Benefício**: preserva janela de contexto limpa ao iniciar implementações pós-plano, evita turnos longos interrompidos por hibernação de notebook ou confirmação silenciosa no gate, traz visibilidade de cota OpenAI na status line e elimina atritos pequenos no boot/export/editor.
- **Custo em tokens**: `0` tokens adicionais; no `plan-mode` com *"clear context"*, **economiza milhares de tokens** da exploração prévia no restante da implementação.
- **Custo em latência**: `0 ms` no modelo.
- **Custo de manutenção**: médio (~200 linhas modulares; recomenda-se adotar por micro-PRs independentes priorizando `plan-mode` "clear context" + `x-codex-*` status line + `shellWords` em `$EDITOR` e noclobber `/export`).

## 5. Riscos e Licença

- **Riscos**: inibidores de idle-sleep (`systemd-inhibit` / `caffeinate` / `SetThreadExecutionState`) devem sempre liberar o handle no `dispose`/crash e falhar silenciosamente em containers sem D-Bus/macOS. `PasteBurst` heurístico não deve retardar digitação rápida normal ou IME não-ASCII (seguir modelo `on_plain_char_no_hold`).
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); reaproveita `shellWords` (`shell-split.ts`), `notificar.ts` e sessão de `nycode`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`** (adotáveis em incrementos independentes):
  - `packages/coding-agent/src/extensions/plan-mode/index.ts` e `core/extensions/types.ts`: adicionar opção `"Execute in fresh session (clear context)"` que inicia nova sessão passando `planFile` + primeira instrução de execução.
  - `packages/coding-agent/src/extensions/notify/index.ts`: inscrever `ui_prompt_start` / `confirm` para notificar aprovações bloqueadas.
  - `packages/coding-agent/src/extensions/status-line/rate-limits.ts`: parsear headers `x-codex-*` / eventos de limite equivalentes.
  - `packages/coding-agent/src/modes/interactive/external-editor.ts` e `mode-actions/commands.ts`: usar `shellWords` ao dividir `$VISUAL`/`$EDITOR` e adicionar exportação `.md` com proteção `O_EXCL`/confirmação.
  - `packages/coding-agent/src/modes/interactive/mode/input.ts` e `core/settings-manager.ts`: suportar Enter armado no startup (cancelado por edição/`Esc`), dump de rascunho em erro fatal e aviso quando setting global gravado estiver encoberto por projeto/env.
- **Testes unitários e de integração**:
  - Escolha `"clear context"` em `plan-mode` preserva `planFile` e zera contagem de mensagens da nova sessão; parsing unitário de `x-codex-primary-used-percent`; `$VISUAL="code --wait"` com espaços; `/export out.md` recusa sobrescrever sem confirmação.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar `plan-mode` "clear context" vs "execute inline" em tarefas multi-etapa do `bench` S2 (`docs/bench/RUNBOOK.md`) medindo acurácia e economia de cache/contexto após planejamento extenso.
  - **Critério de aprovação**: `MARGIN = -0.10`, redução mensurável de uso de contexto após fase de plano sem perda de aderência ao `planFile`.
- **Critério de aceite**: `npm run check` + suíte unitária + eval `plan-mode` aprovada.
- **Rollback**: cada sub-melhoria reside em módulo de extensão/UI isolado reversível individualmente.
