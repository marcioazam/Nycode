# Achado 24 — Fechamento de Bypasses no Guard de Permissões e Hooks (`updatedInput`, `trap`, `powershell`, APFS e `continue: false`)

- **Classificação**: **Classe A** (`0` tokens extras, zero alteração de prompt, tool schema ou comportamento normal do modelo; corrige brechas de execução no portão determinístico de segurança e hooks locais).
- **Prioridade no backlog**: #7 (Classe A).

## 1. Como o Codex faz

- **Hook `PreToolUse` revalidado + seletores preservados** (`codex-rs/core/src/tools/registry.rs:216-311`): após `with_updated_function_input`, o Codex preserva campos seletores (`environment_id`, `server`, `session_id` em L290-311), reserializa/revalida JSON e só então passa ao `ToolOrchestrator` e políticas de segurança.
- **Indireção `trap` no shell** (`codex-rs/shell-command/src/command_safety/is_dangerous_command.rs:155,186-203`): desenrola `trap '...' EXIT` recursivamente via `dangerous_command_match_for_trap`:

```rust
// codex-rs/shell-command/src/command_safety/is_dangerous_command.rs:186-203
fn dangerous_command_match_for_trap(
    command: &[String],
    wrapper_depth: usize,
    platform: DangerousCommandPlatform,
) -> Option<DangerousCommandMatch> {
    let mut action_index = 1;
    if command.get(action_index).is_some_and(|argument| argument == "--") {
        action_index += 1;
    }
    let action = command.get(action_index).filter(|action| !action.starts_with('-'))?;
    let shell_command = vec!["sh".to_string(), "-c".to_string(), action.clone()];
    dangerous_command_match_with_depth(&shell_command, wrapper_depth + 1, platform)
}
```

- **Normalização case-insensitive macOS e diretórios protegidos** (`codex-rs/protocol/src/permissions.rs:51-62` e `codex-rs/protocol/src/permissions/local_aliases.rs:180-256`): protege `.git`, `.agents`, `.codex` e `.aws` sob qualquer root gravável e sonda `_PC_CASE_SENSITIVE` via `libc::pathconf` no macOS para bloquear `.GIT`, `.AWS` etc.
- **Controle `continue: false` e aliases de matcher em hooks** (`codex-rs/hooks/src/events/user_prompt_submit.rs:184-194` e `codex-rs/core/src/tools/hook_names.rs:13-67`): `UserPromptSubmit` trata `!parsed.universal.continue_processing` como `HookRunStatus::Stopped` (`should_stop = true`) e `HookToolName` separa nome canônico dos `matcher_aliases`.

## 2. Como o `nycode` faz

A leitura integral de `packages/coding-agent/` revelou **6 brechas concretas** na borda de permissões e hooks:

1. **`PreToolUse` muta input pós-`gateToolCall`**: em `packages/coding-agent/src/core/agent-session.ts:750-763`, `gateToolCall` avalia `args` ANTES de `runner.emitToolCall`, e `runPreToolUse` (`packages/coding-agent/src/extensions/hooks/decisions.ts:233-241,317-324`) executa `applyUpdatedInput` (`replaceRecord(toolInput, ...)`) alterando `command` ou `file_path` em `Promise.all` sem revalidar o schema TypeBox nem reexecutar `gateToolCall`.
2. **`trap` ignorado em `checkIndirection`**: em `packages/coding-agent/src/core/permissions/guard/bash/rules.ts:104-129`, `checkIndirection` desembrulha `SHELLS`, `eval`, `xargs` e `find`, mas não trata `trap` — comandos como `trap 'rm -rf /' EXIT` passam sem bloqueio mesmo em `--bypass`.
3. **Tool `powershell` fora do `GUARDED_TOOLS`**: `packages/coding-agent/src/core/tools/powershell.ts:59-87` exporta a ferramenta built-in `powershell`, enquanto `GUARDED_TOOLS` em `packages/coding-agent/src/core/permissions/gate.ts:12,32-33` restringe-se a `["Bash", "run", "Edit", "Write", "Read", "Grep"]`, retornando `{ kind: "pass" }` para toda chamada `powershell`.
4. **macOS APFS case-sensitive e `.agents`/`.codex`/`.aws` omitidos**: `PROTECTED_DIR_NAMES` em `packages/coding-agent/src/core/permissions/guard/modes/paths.ts:5-16` omite `.agents`, `.codex` e `.aws`, e `isProtected` (`paths.ts:86-96`) faz lookup case-sensitive — no macOS APFS padrão, `.GIT/hooks/...` ou `.NYCODE/settings.json` passam no guard.
5. **Fail-open de `continue: false` em `UserPromptSubmit`**: `decisions.ts:413-414` verifica apenas `if (decision.block)` em `runUserPromptSubmit`, ignorando `decision.stop` calculado por `interpretHookResult`.
6. **Aliases ausentes em matchers e filtros `if` de hooks**: `packages/coding-agent/src/extensions/_shared/rules/claude-tool-names.ts:29-55` define `aliases` (`Task`, `SlashCommand`, `TaskCreate`, `KillShell`), mas `claudeToolName` (`L78-80`) e `decisions.ts:309` usam apenas o nome canônico único, silenciando matchers escritos com aliases.

## 3. Diferença Concreta

Todas as 6 brechas decorrem de divergências entre camadas irmãs dentro do próprio `nycode` (guard vs `PreToolUse`, `bash` vs `powershell`, `POSIX` vs APFS, `interpretHookResult` vs `runUserPromptSubmit`, `CLAUDE_TOOL_MAP` vs `claudeToolName`). Nenhuma altera prompts ou esquemas enviados ao modelo.

## 4. Benefício e Custo

- **Benefício**: fecha bypasses triviais de segurança (`updatedInput` pós-gate, `trap`, `powershell`, `.GIT/` em macOS, `continue: false` em `UserPromptSubmit`) e corrige falha silenciosa de hooks por aliases.
- **Custo em tokens**: `0` tokens por turno.
- **Custo em latência**: desprezível (`< 0,1 ms` por chamada de ferramenta).
- **Custo de manutenção**: baixo (~50 linhas distribuídas nos pontos exatos).

## 5. Riscos e Licença

- **Riscos**: revalidar `gateToolCall` após `updatedInput` pode bloquear hooks que reescreviam comandos inseguros sem saber; comportamento desejado (fail-closed). Em macOS, detectar case-insensibilidade via comparação case-insensitive / `realpathSync.native` evita dependência FFI `libc`.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); lógica TS própria nos módulos do `nycode`.

## 6. Proposta Técnica e Critérios

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/core/agent-session.ts` e `packages/coding-agent/src/extensions/hooks/decisions.ts`: revalidar schema e reexecutar `gateToolCall` sempre que `updatedInput`/`tool_call` modificar `args`, propagar `decision.stop` em `runUserPromptSubmit` e incluir `aliases` de `TOOL_NAMES` em `names` / `passesIfFilter`.
  - `packages/coding-agent/src/core/permissions/guard/bash/rules.ts`: tratar `trap` em `checkIndirection` (pulando `-l`/`-p`/`--` e `-`).
  - `packages/coding-agent/src/core/permissions/gate.ts`: incluir `"powershell"` no mapeamento do guard e regras destrutivas equivalentes.
  - `packages/coding-agent/src/core/permissions/guard/modes/paths.ts` e `rules/{read,edit}.ts`: adicionar `.agents`, `.codex`, `.aws` a `PROTECTED_DIR_NAMES` e aplicar comparação ASCII case-insensitive em volumes case-insensitive (`darwin` / `win32`).
- **Testes unitários**:
  - `updatedInput` alterando comando bloqueado após `PreToolUse` continua bloqueado.
  - `trap 'rm -rf /' EXIT` negado mesmo em `--bypass`.
  - `powershell` julgado pelo guard de permissões.
  - `.GIT/hooks/pre-commit` e `.agents/skills/foo.md` protegidos em `darwin`.
  - `UserPromptSubmit` retornando `{"continue": false}` aborta envio; matcher `Task` dispara em `subagent`.
- **Plano de eval**: não aplicável (Classe A).
- **Critério de aceite**: `npm run check` limpo + novos testes de regressão passando.
- **Rollback**: reverter os checks pontuais nas 5 rotas de guard/hooks.
