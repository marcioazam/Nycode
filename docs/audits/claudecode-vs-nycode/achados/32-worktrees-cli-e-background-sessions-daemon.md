# Achado 32 — Worktrees CLI (`-w`/`--tmux`/`.worktreeinclude`), Ferramentas de Worktree, Daemon de Sessões `--bg` e `--from-pr`

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `32` |
| **Classe** | `B` (adiciona ferramentas `enter_worktree`/`exit_worktree` sob demanda no interativo, altera ciclo de vida de sessões em background e retoma sessões vinculadas a PRs) |
| **Prioridade** | `P2` |
| **Tamanho** | `G` |
| **Onda / PR proposto** | Onda 4 — PR 4.3 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 33 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 0.4 (Achado 09 — CLI operacional), PR 3.4 (Achado 28 — hooks `WorktreeCreate`/`WorktreeRemove`) |
| **Exige ADR?** | Sim, para o contrato de ciclo de vida de daemon local (`--bg`, PTY/UDS, políticas de retenção, `respawn` e segurança do socket de attach) |

---

## 2. O que o Claude Code faz (com evidência)

### 2.1 Worktrees de CLI e sessão (`https://code.claude.com/docs/en/worktrees`, `cli-help/root.txt:252,261`, `settings-schema.json:3453-3488`)

- `claude --worktree [name]` (`-w`): cria e abre a sessão em um git worktree isolado (ou usa hooks `WorktreeCreate`/`WorktreeRemove` para VCS não-git).
- `claude --tmux`: combina com `--worktree` para abrir a sessão em janela/painel `tmux` ou iTerm2 nativo.
- **`.worktreeinclude`** (sintaxe `.gitignore`): copia arquivos ignorados pelo git (ex.: `.env.local`, credenciais de dev local, caches gerados) do checkout principal para o novo worktree.
- **Configuração `worktree`** (`settings-schema.json:3453-3488`): `{ sparsePaths, baseRef, bgIsolation, symlinkDirectories }`.
- **Ferramentas `EnterWorktree` e `ExitWorktree`** (`tools-reference.md`; `CHANGELOG` `v2.1.72`, `v2.1.105`, `v2.1.157`, `v2.1.206`): permitem criar, trocar ou sair de worktrees no meio da sessão, pedindo confirmação quando o destino está fora do diretório gerenciado de worktrees e aplicando 4 checagens de isolamento (incluindo detecção de redirecionamento git fora do worktree).

### 2.2 Ciclo de vida de sessões em background (`cli-help/{root.txt:32,agents.txt,attach.txt,logs.txt,stop.txt,rm.txt,respawn.txt}`, `sessions.md`, `CHANGELOG` `v2.1.139`, `v2.1.154`, `v2.1.251`, `v2.1.285`)

- `claude --bg` (alias `--background`, com suporte a `--bg --exec`): inicia a sessão como processo desanexado em background persistente (sobrevive ao fechamento do terminal).
- **6 subcomandos raiz de gerenciamento:**
  - `claude agents [--list|--running|--all|--json]` (`cli-help/agents.txt:1-43`): lista e gerencia sessões em background e seus estados.
  - `claude attach <id|name>` (`cli-help/attach.txt`): conecta o terminal atual ao PTY/stream da sessão em background.
  - `claude logs <id|name>` (`cli-help/logs.txt`): imprime saída recente de terminal da sessão em background.
  - `claude stop <id>` / `kill` (`cli-help/stop.txt`): encerra a sessão preservando o transcript para retomada futura.
  - `claude rm <id>` (`cli-help/rm.txt`): remove a sessão em background e exclui o worktree associado preservando o transcript.
  - `claude respawn [id] [--all]` (`cli-help/respawn.txt`): reinicia sessões em background na versão atual do binário após update.
- **Retomada inteligente (`CHANGELOG` `v2.1.285`; `sessions.md`):** `claude --resume <id>` em uma sessão que ainda está rodando em background redireciona automaticamente para `attach` em vez de abrir processo duplicado corrompendo o transcript.

### 2.3 Retomada a partir de PR (`https://code.claude.com/docs/en/sessions`, `cli-help/root.txt:110`)

- `claude --from-pr [value]`: localiza e retoma a sessão vinculada a um Pull Request do GitHub (por número, URL ou branch atual) e permite buscar sessões no `/resume` colando URL de PR/MR (GitHub, GitLab, Bitbucket).

---

## 3. Como o `nycode` faz (`arquivo:linha`)

Inspeção direta no snapshot `34ac275fc`:

- **Worktree restrito a subagentes:** existe apenas `packages/coding-agent/src/extensions/subagent/core/worktree.ts:1-87`, que cria um worktree temporário em `os.tmpdir()/nycode-agent-worktree-<name>-<8hex>` (`:62`) exclusivamente quando um subagente declara `isolation: worktree` no frontmatter. O próprio cabeçalho (`:6-8`) documenta que o `nycode` não verifica comandos saindo do worktree; não há `.worktreeinclude`, `sparsePaths`, `symlinkDirectories`, flags CLI `-w`/`--worktree` ou `--tmux` em `packages/coding-agent/src/cli/args.ts`, nem ferramentas `enter_worktree`/`exit_worktree` para a sessão principal.
- **Zero daemon de sessões em background:** `packages/coding-agent/src/cli/args.ts` e `src/main.ts` não possuem `--bg` nem nenhum dos 6 subcomandos (`agents`, `attach`, `logs`, `stop`, `rm`, `respawn`). O supervisor em `packages/coding-agent/src/core/lifecycle/supervisor.ts` cuida apenas de `/restart` in-place do processo interativo.
- **Sem `--from-pr` nem vínculo de PR em `SessionManager`:** `packages/coding-agent/src/core/session-manager.ts` grava `SessionHeader` com `id`, `cwd`, `timestamp` e `name`, mas não associa URL/número de PR/MR nem há flag `--from-pr` em `cli/args.ts`. Além disso, `-r`/`--resume` (`cli/args.ts:119`) é booleano (abre picker interativo); retomar por ID exige `--session <id>`.

---

## 4. Diferença concreta

| Capacidade | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| CLI `-w`/`--worktree` e `--tmux` | Sim, com `.worktreeinclude` e `worktree.*` em settings | Ausente (worktree só interno de subagentes em `subagent/core/worktree.ts:51-70`) |
| Ferramentas mid-session de worktree | `EnterWorktree` / `ExitWorktree` com 4 checagens de isolamento | Ausentes |
| Sessões daemon `--bg` | `--bg` + `agents`, `attach`, `logs`, `stop`, `rm`, `respawn` | Ausente |
| `--resume` em sessão rodando | Faz `attach` automático sem duplicar processo | Não detecta processo vivo usando o mesmo arquivo JSONL de sessão |
| `--from-pr` | Retoma sessão por PR/MR (número, URL ou branch atual) | Ausente |

Fluxo concreto hoje no `nycode`:
- Para trabalhar em duas branches em paralelo sem corromper o working tree, o usuário precisa criar o `git worktree` na mão, copiar `.env.local` na mão, abrir `tmux` manualmente e iniciar `nycode` lá. Se fechar o terminal no meio de uma tarefa longa, o processo morre com `SIGHUP` sem maneira de fazer `attach` depois.

---

## 5. Benefício

1. **Paralelismo local seguro por branch:** `-w` + `.worktreeinclude` + `--tmux` permitem rodar múltiplas sessões simultâneas no mesmo repositório sem colisão de working tree, preservando arquivos locais necessários para builds/testes.
2. **Sessões longas resilientes a queda de SSH/terminal:** `--bg` + `agents`/`attach`/`logs`/`stop`/`rm`/`respawn` transformam tarefas de 15–60 min em sessões desanexadas inspecionáveis e reatacháveis, sem depender de `tmux` externo.
3. **Proteção contra corrupção concorrente de transcript:** `--session`/`--resume` detectando sessão em background ativa e redirecionando para `attach` evita dois processos escrevendo no mesmo JSONL.
4. **Rastreabilidade de PRs:** `--from-pr <numero|url>` e metadado de PR no `SessionManager` reconectam imediatamente uma revisão ou correção de CI à conversa que gerou o PR.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens de prefixo / turno** | **`0` tokens** no modo `-p` headless e fora de repositórios git. No modo interativo dentro de repositório git, `enter_worktree`/`exit_worktree` devem ser **deferred** (ativáveis via `tool_search` ou `--worktree`) ou opt-in (`worktree.tools: true`), mantendo **`0` tokens** no prefixo padrão |
| **Latência** | `0 ms` sem `-w`/`--bg`. Com `-w`, custo único de `git worktree add` + cópia de `.worktreeinclude` (~100–600 ms no startup). Com `--bg`, overhead de fork/socket UDS (<30 ms) |
| **Manutenção** | **Alta (`G`)**: gerenciamento de processos desanexados cross-platform (POSIX UDS + PTY opcional; suporte Windows via named pipe/ConPTY), limpeza de sockets/PIDs órfãos, sincronização com hooks `WorktreeCreate`/`WorktreeRemove` e testes E2E |

---

## 7. Riscos

1. **Vazamento de arquivos sensíveis via `.worktreeinclude`:** um repositório não confiável com `.worktreeinclude` contendo `../` ou symlinks apontando para `~/.ssh` poderia copiar segredos para dentro do worktree. **Mitigação:** exigir `isProjectApproved` para processar `.worktreeinclude` do repositório; rejeitar qualquer caminho que resolva fora da raiz do repo principal (`realpath`) ou atravesse symlinks; ignorar entradas `.git/**`.
2. **Acesso não autorizado ao socket de `attach` do daemon `--bg`:** outro usuário local poderia tentar anexar à sessão. **Mitigação:** armazenar sockets em `<agentDir>/bg-sessions/<id>/sock` (ou `$XDG_RUNTIME_DIR/nycode-bg-<uid>/`) com diretório `0700`, socket `0600`, checagem de `lstat` contra symlink pre-planted e verificação de credencial de peer (`SO_PEERCRED` / token `0600`).
3. **Processos zumbis e worktrees órfãos após crash:** sessões `--bg` encerradas abruptamente podem deixar entradas mortas em `agents` ou worktrees ocupando disco. **Mitigação:** `nycode agents` verifica vivacidade por PID + probe de socket e marca entradas mortas como `exited` (com limpeza em `rm` / `purge`); `exit_worktree` nunca apaga worktree com alterações não commitadas sem confirmação explícita (`force: true`).
4. **Conflito de escrita no transcript JSONL:** se um usuário abrir a mesma sessão duas vezes sem `--bg`. **Mitigação:** adquirir lock não-bloqueante (arquivo `.lock` com PID + metadado de socket) no início da sessão; se o dono for uma sessão `--bg` viva, `--session`/`--resume` faz `attach` automaticamente.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) é software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum código do CLI do Claude Code é portado. Os fluxos de `-w`/`--worktree`, `--tmux`, `.worktreeinclude`, `enter_worktree`/`exit_worktree`, o daemon local `--bg` (`agents`/`attach`/`logs`/`stop`/`rm`/`respawn`) e `--from-pr` são especificados em regime 100% clean-room a partir do comportamento público documentado em `worktrees.md`, `sessions.md` e nas capturas de `--help`, implementados sobre `git worktree`, `core/session-manager.ts` e `core/lifecycle/` do `nycode`.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `docs/ADR.md`: registrar ADR do daemon de sessões em background (`--bg`, protocolo UDS de attach/logs/stop/respawn, política de lock de sessão e ciclo de vida de worktrees).
- `packages/coding-agent/src/core/worktree/` (novo diretório, ≤ 5 arquivos):
  - `manager.ts`: extrai e generaliza `extensions/subagent/core/worktree.ts` para uso pela CLI e ferramentas (`createWorktree`, `removeWorktree`, `listWorktrees`, suporte a `worktree.{sparsePaths, baseRef, symlinkDirectories}`, `WorktreeCreate`/`WorktreeRemove` hooks do Achado 28).
  - `include.ts`: parser seguro de `.worktreeinclude` (regras `.gitignore`, confinado a `realpath` do repo principal, sem symlink escape).
  - `isolation.ts`: checagens de confinamento do worktree (rejeita `git -C` / `--git-dir` apontando para o checkout principal quando em modo isolado).
- `packages/coding-agent/src/extensions/worktree-tools/index.ts` (novo, `exposure: "deferred"` no interativo dentro de git, inativo em `-p`): ferramentas `enter_worktree` e `exit_worktree` (com confirmação ao sair de `.nycode/worktrees/` ou descartar dirty tree).
- `packages/coding-agent/src/core/bg-sessions/` (novo diretório, ≤ 6 arquivos):
  - `store.ts`: metadados sob `<agentDir>/bg-sessions/<id>/` (`meta.json`, `terminal.log` rotacionado, `control.sock` `0600`, lock de sessão).
  - `daemon.ts`: processo worker desanexado (`detached: true`, `stdio: "ignore"`), hospedando `InteractiveMode`/`AgentSession` sobre PTY ou stream estruturado, aceitando múltiplos leitores de `logs` e 1 cliente exclusivo de `attach` (desanexável com atalho configurável em `core/keybindings.ts`).
  - `client.ts`: implementação de `attach`, `logs` (com `--follow`), `stop`, `rm`, `respawn` (`--all`) e `listAgents` (`--running`, `--all`, `--json`).
- `packages/coding-agent/src/cli/args.ts` e `packages/coding-agent/src/main.ts`:
  - Flags raiz `-w`/`--worktree [name]`, `--tmux`, `--bg`/`--background`, `--from-pr [value]`.
  - Dispatch dos 6 subcomandos raiz: `agents`, `attach`, `logs`, `stop` (`kill`), `rm`, `respawn`.
  - Em `--session <id>` / `-r`: consultar `bg-sessions/store.ts`; se vivo, redirecionar para `attach`.
- `packages/coding-agent/src/core/session-manager.ts`: adicionar campo opcional `prRef?: { provider: "github" | "gitlab" | "bitbucket"; number?: number; url: string; branch?: string }` em `SessionHeader`/metadado de índice + helper `findSessionsByPr()`.
- `packages/coding-agent/src/extensions/subagent/core/worktree.ts`: delegar ao novo `core/worktree/manager.ts` evitando duplicação.

### 9.2 Contrato

```ts
// Settings: worktree (core/settings-nycode-schema.ts)
export interface WorktreeSettings {
   baseRef?: string; // ex.: "origin/main"
   sparsePaths?: string[]; // git sparse-checkout set
   symlinkDirectories?: string[]; // ex.: ["node_modules"] (validados dentro do repo)
   bgIsolation?: "worktree" | "shared";
}

// Registro de sessão em background (<agentDir>/bg-sessions/<id>/meta.json)
export interface BgSessionMeta {
   id: string;
   name?: string;
   sessionId: string;
   sessionFile: string;
   pid: number;
   version: string;
   cwd: string;
   worktree?: { dir: string; branch: string; repoRoot: string };
   socketPath: string;
   logPath: string;
   startedAt: number;
   status: "running" | "stopped" | "exited";
}

// Ferramentas deferred (extensions/worktree-tools/index.ts)
// enter_worktree({ name?: string, path?: string, baseRef?: string })
// exit_worktree({ action: "keep" | "remove", force?: boolean })
```

CLI adicionada:
- `nycode -w [name] [--tmux]` — cria/abre worktree (e janela/painel tmux com `--tmux`).
- `nycode --bg [-w [name]] [-n <name>] [prompt]` — inicia sessão em background e imprime `<id>`.
- `nycode agents [--list|--running|--all|--json]`
- `nycode attach <id|name>`
- `nycode logs <id|name> [-f|--follow] [-n <lines>]`
- `nycode stop <id|name>` (alias `kill`)
- `nycode rm <id|name> [--force]` (remove worktree associado, preserva transcript JSONL)
- `nycode respawn [id|name] [--all]` (reinicia com binário atual mantendo `sessionId` e worktree)
- `nycode --from-pr [<number>|<url>]` (resolve branch/PR via índice local ou `gh pr view --json headRefName,url,number` se disponível).

### 9.3 Passos de implementação

1. Aprovar e registrar ADR em `docs/ADR.md` cobrindo o protocolo UDS/PTY do daemon `--bg` e o lock de sessão.
2. Unificar gestão de worktree em `core/worktree/` (`manager.ts`, `include.ts`, `isolation.ts`), conectar hooks `WorktreeCreate`/`WorktreeRemove` e migrar `subagent/core/worktree.ts` para reutilizá-lo.
3. Implementar `-w`/`--worktree`, `--tmux` e a extensão deferred `worktree-tools` (`enter_worktree`/`exit_worktree`).
4. Implementar `core/bg-sessions/` (`store.ts`, `daemon.ts`, `client.ts`), o redirecionamento `--session`/`--resume` -> `attach` e os 6 subcomandos CLI.
5. Implementar `prRef` no `SessionManager`, `--from-pr` na CLI e filtro por URL de PR/MR no seletor `/resume`.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>`:
- `packages/coding-agent/test/core/worktree/worktree.test.ts`: criação/remoção de worktree em repo git temporário, `.worktreeinclude` copiando arquivos ignorados, rejeição de path traversal (`../`) e symlink escape em `.worktreeinclude`, `sparsePaths`, `symlinkDirectories`, preservação de dirty tree em `exit_worktree`.
- `packages/coding-agent/test/core/bg-sessions/lifecycle.test.ts`: spawn `--bg` com `faux` provider, `agents --json`, `logs`, `attach`/detach via UDS, `stop` preservando transcript, `respawn`, `rm` removendo worktree e preservando transcript, `--session <id>` redirecionando para `attach` quando rodando, rejeição de socket dir com symlink pre-planted.
- `packages/coding-agent/test/cli/from-pr.test.ts`: associação de `prRef`, busca por número/URL e filtro no `/resume`.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Eval de isolamento e ciclo de vida (`packages/evals/evals/worktree-and-bg.eval.ts`, faux provider):** testa sessão interativa invocando `enter_worktree` -> edições -> `exit_worktree` sem poluir o checkout principal, e sessão `--bg` completando prompt e reatachando sem perda de mensagens.
2. **Verificação de prefixo (`0` tokens extras):** confirmar via teste determinístico de tokens que `enter_worktree`/`exit_worktree` permanecem fora do prefixo padrão em `-p` e em repositórios não-git (e `deferred` no interativo).
3. **Gate de PR (`bench-pr`, fila única):** executar `bench/tools/bench-pr.sh --pr <N>` contra `docs/bench/baseline-main` (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`).
   - Meta quantitativa: `PASS` no gate sequencial (IC90 > −10 pp, custo ≤ 1,05×, turnos ≤ 1,05×, `first_request_tokens` ±0).

---

## 10. Critério de aceite

- `nycode -w [name]` cria worktree funcional respeitando `.worktreeinclude` (em projetos confiáveis) e `worktree.*` em settings; `--tmux` abre em janela/painel tmux.
- `enter_worktree` e `exit_worktree` funcionam mid-session com `0` tokens de overhead no perfil padrão (`deferred`) e nunca apagam trabalho sujo sem confirmação.
- Ciclo completo `--bg` → `agents` → `logs` → `attach` → `stop` → `respawn` → `rm` testado ponta a ponta, com sockets `0600` em diretório `0700` e `--session`/`--resume` fazendo `attach` quando a sessão está viva.
- `--from-pr` localiza e retoma sessões vinculadas a PRs/MRs.
- ADR gravado em `docs/ADR.md`, `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Desativação por feature flag:** `NYCODE_DISABLE_BG_DAEMON=1` desativa `--bg` e o redirecionamento `attach`; `NYCODE_DISABLE_WORKTREE_TOOLS=1` desativa `enter_worktree`/`exit_worktree`.
- **Reversão de código:** revert do PR 4.3 restaura `subagent/core/worktree.ts` autônomo e remove os subcomandos `agents`/`attach`/`logs`/`stop`/`rm`/`respawn`; sessões existentes e `SessionHeader` continuam 100% compatíveis (campo `prRef` é opcional).
