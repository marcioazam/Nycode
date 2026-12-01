# Achado 25 — Blindagem de Subprocessos Git Internos e `cwd`/`PATH` no Self-Update

- **Classificação**: **Classe A** (`0` tokens extras, hardening puro de subprocessos `git` e auto-atualização sem mudar comportamento do modelo, prompts ou esquemas).
- **Prioridade no backlog**: #8 (Classe A).

## 1. Como o Codex faz

Toda invocação interna de `git` em `codex-rs` sanitiza ambiente repo-local herdado (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_CONFIG_PARAMETERS`, `GIT_INDEX_FILE`, etc.) e injeta flags defensivas contra execução arbitrária via `.git/config` ou `.gitattributes` de repositórios não confiáveis (`codex-rs/core-plugins/src/git_policy.rs:8-50`, `codex-rs/git-utils/src/info.rs:393-410`, `codex-rs/worktree/src/git.rs:142-216`, `codex-rs/tui/src/get_git_diff.rs:18-207`):

```rust
// codex-rs/git-utils/src/info.rs:393-410
pub(crate) fn local_git_command(
    git: &Path,
    args: &[impl AsRef<OsStr>],
    cwd: &Path,
    fsmonitor: crate::FsmonitorOverride,
) -> Command {
    let mut command = Command::new(git);
    command
        .env("GIT_OPTIONAL_LOCKS", "0")
        .args(["-c", crate::SAFE_BARE_REPOSITORY_CONFIG])
        .args(["-c", &format!("core.hooksPath={DISABLED_HOOKS_PATH}")])
        .args(["-c", fsmonitor.git_config_arg()])
        .args(args)
        .current_dir(cwd);
    command
}
```

Em `worktree/src/git.rs:142-216` e `get_git_diff.rs:72-207`, o Codex ainda remove `16–17` variáveis `GIT_*` herdadas, fixa `GIT_TERMINAL_PROMPT=0`, `GIT_LFS_SKIP_SMUDGE=1`, `attr.tree=`, `core.attributesFile=`, `--no-textconv`, `--no-ext-diff` e zera `filter.<driver>.{clean,process}` descobertos antes de rodar checkout ou `diff`. No auto-update CLI (`codex-rs/cli/src/main.rs:825-887`), força `current_dir("/")` no Unix e filtra entradas relativas de `PATH` no Windows.

## 2. Como o `nycode` faz

1. **`package-manager.ts`**: `getNonInteractiveGitEnv` (`packages/coding-agent/src/core/package-manager.ts:72-79`) define `GIT_TERMINAL_PROMPT: "0"`, mas faz `...env` preservando qualquer `GIT_DIR`/`GIT_WORK_TREE`/`GIT_CONFIG_PARAMETERS` exportado e não passa `-c safe.bareRepository=explicit`.
2. **`footer-data-provider.ts`**: `resolveBranchWithGitSync/Async` (`packages/coding-agent/src/core/footer-data-provider.ts:51-81`) roda `git --no-optional-locks symbolic-ref --quiet --short HEAD` sem `-c safe.bareRepository=explicit`, `core.hooksPath=/dev/null`, `core.fsmonitor=false` nem `timeout` (a UI pode travar em mounts lentos).
3. **`subagent/core/worktree.ts` e `git-checkpoint/index.ts`**: `git()` (`packages/coding-agent/src/extensions/subagent/core/worktree.ts:18-21,64-69`) roda `execFile("git", args, { cwd })` herdando `GIT_*`, hooks, `fsmonitor` e filtros LFS/smudge; `gitShadow()` (`packages/coding-agent/src/extensions/git-checkpoint/index.ts:89-93`) fixa `-c core.autocrlf=false`, mas não remove `GIT_*` externos nem isola `core.hooksPath` em todas as chamadas auxiliares.
4. **`extensions/ui/diff.ts` (`/diff`)**: `collectChanges` e `loadDiff` (`packages/coding-agent/src/extensions/ui/diff.ts:70-96`) rodam `git -c core.quotepath=off diff` sem `--no-textconv`, `--no-ext-diff`, `core.hooksPath=/dev/null`, `core.fsmonitor=false` nem anulação de drivers `filter.*`, e leem arquivos untracked inteiros via `readFile` antes de checar tamanho/binário.
5. **`package-manager-cli.ts` (`self-update`)**: `runSelfUpdate` (`packages/coding-agent/src/package-manager-cli.ts:712-719`) chama `spawnProcess(step.command, step.args, { stdio: "inherit" })` herdando `process.cwd()` e `PATH` relativos.

## 3. Diferença Concreta

Subprocessos internos do harness (`git` para branch do rodapé, `/diff`, worktrees de subagentes, checkpoints e updates) hoje aceitam configurações executáveis de `.git/config`/`.gitattributes` (`core.fsmonitor`, `diff.external`, `filter.*.clean`, `core.hooksPath`) ou redirecionamento por `GIT_DIR`/`GIT_WORK_TREE` mesmo em repositórios não confiáveis ou antes do prompt de trust.

## 4. Benefício e Custo

- **Benefício**: fecha execução arbitrária via config/atributos Git ao abrir repositórios desconhecidos no `nycode`, impede destruição de repositório errado por `GIT_DIR` herdado e protege `self-update` contra `.npmrc`/shims relativos ao `cwd`.
- **Custo em tokens**: `0` tokens.
- **Custo em latência**: `0 ms` (apenas flags `-c` no argv e deleção de chaves em `env`).
- **Custo de manutenção**: muito baixo (~45 linhas em utilitário compartilhado `safeGitEnv` / `safeGitArgs`).

## 5. Riscos e Licença

- **Riscos**: desabilitar `ext-diff`/`textconv` em `/diff` impede custom diff drivers de `.git/config` na TUI (o comportamento padrão seguro esperado em UI interativa).
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); uso de flags documentadas do próprio CLI `git`.

## 6. Proposta Técnica e Critérios

- **Arquivos a tocar no `nycode`**:
  - Novo helper em `packages/coding-agent/src/utils/git.ts`: `scrubRepoLocalGitEnv(env)` (removendo as 17 chaves `GIT_*` repo-locais) e constantes `SAFE_INTERNAL_GIT_CONFIG_ARGS` (`safe.bareRepository=explicit`, `core.hooksPath=/dev/null` ou `NUL`, `core.fsmonitor=false`).
  - Aplicar o helper em `core/footer-data-provider.ts` (com timeout de `5000 ms`), `core/package-manager.ts`, `extensions/subagent/core/worktree.ts` (adicionando também rollback `worktree remove` se `rev-parse HEAD` falhar), `extensions/git-checkpoint/index.ts` e `extensions/ui/diff.ts` (somando `--no-textconv`, `--no-ext-diff` e limite de bytes antes de ler untracked).
  - `packages/coding-agent/src/package-manager-cli.ts`: definir `cwd: "/"` no Unix / diretório temporário no Windows e filtrar `PATH` não absoluto em `runSelfUpdate()`.
- **Testes unitários**:
  - Repositório temporário com `core.fsmonitor`, `diff.external` e `GIT_DIR` malicioso exportado não dispara comandos ao abrir `/diff`, rodapé ou worktree de subagente.
- **Plano de eval**: não aplicável (Classe A).
- **Critério de aceite**: `npm run check` + novos testes de isolamento Git passando.
- **Rollback**: remover o helper e restaurar chamadas diretas a `git`.
