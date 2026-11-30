# Achado 24: Cerca `{pid, started}` anti-reciclagem, PGID em `execCommand` e `CREATE_SUSPENDED` no Job Win32

## O que o `dsh` faz

Em `packages/subprocess/subprocess-local`, três mecanismos de proteção evitam vazamento de netos e abate de processos inocentes por reciclagem de PID:
1. **Cerca por tempo de início (`started`)** (`process-inspector.ts:135-235`): `parseProcStat` extrai o campo `starttime` (`rest[19]`) de `/proc/<pid>/stat` (e `windows-inspector` usa `GetProcessTimes`) re-validando `{ pid, started }` imediatamente antes de enviar sinais, impedindo matar outro processo se o SO reciclar o PID; `linuxProcessGroupLiveMember` evita falso positivo em zumbis.
2. **Spawn Win32 suspenso antes do Job** (`spawn-runner.ts:307-320,365-370`): cria o processo via `CreateProcessW` em estado suspenso (`CREATE_SUSPENDED`), atribui ao Job Object antes de liberar a thread principal (`ResumeThread`) e aguarda `isJobEmpty`, fechando a janela de fuga de filhos imediatos.
3. **Teardown do escopo gerenciado**: aguarda saída de toda a árvore gerenciada (`index.ts:237-240`).

## Como o `nycode` faz hoje

1. Em `packages/coding-agent/src/utils/shell.ts:200`, `trackedDetachedChildPids` é um `Set<number>` de PIDs crus: se um shell desanexado morrer e o kernel reciclar seu PID antes do encerramento da CLI, `killTrackedDetachedChildren()` envia sinal ao PID errado.
2. Em `packages/coding-agent/src/core/exec.ts:60-88`, `execCommand` invoca `spawn(command, args, { cwd, shell: false, stdio: ... })` sem `detached: true` em POSIX e chama `proc.kill("SIGTERM")`/`"SIGKILL"` apenas no PID direto — netos iniciados durante um timeout/abort sobrevivem órfãos.
3. Em `packages/env/daemon/src/sys/windows.rs:754-782`, o próprio comentário do código admite literalmente a janela de corrida ao criar Job após `spawn()`: `"The program already runs: a child it starts before this assignment stays outside the job... Starting it suspended would close that gap"` (`windows.rs:754-756`).

## Diferença concreta

1. **Identidade anti-PID-reuse**: `dsh` vincula `{ pid, started }`; `nycode` guarda `number` puro em `trackedDetachedChildPids`.
2. **Subárvore no `execCommand`**: `execCommand` mata só `proc.pid` (`exec.ts:81,85`) enquanto `bash.ts` usa `killProcessTree` com grupo.
3. **Win32 Job race**: `dsh` fecha a janela via `CREATE_SUSPENDED` no `spawn-runner`; no `nycode`, o lugar certo é diretamente em Rust dentro de `packages/env/daemon/src/sys/windows.rs` (sem importar `koffi`, `node-pty`, `/proc/<pid>/mem` ou `systemd-run` bootstrap do `dsh`, preservando o núcleo leve de `docs/PRD.md`).

## Classificação

**Classe A** — Apenas blindagem interna de teardown de subprocessos e contenção de SO; `0` tokens e `0` alteração em saídas ou fluxos nominais de comandos.

## Benefício esperado

- Elimina risco real de sinalizar processo não relacionado após reciclagem de PID.
- Garante que timeouts/aborts em `execCommand` (ex.: `git`/compilações) não deixam filhos órfãos abertos.
- Fecha corrida conhecida de escape no arranque de processos no daemon Windows (`packages/env/daemon`).

## Custo

- **Tokens/turno**: `0`.
- **Latência**: desprezível (`1` leitura síncrona opcional de `/proc/<pid>/stat` por PID desanexado no Linux).
- **Manutenção**: baixa — alterações locais em `shell.ts`, `exec.ts` e `windows.rs`.

## Riscos e modos de falha

- Uso de `detached: true` em `execCommand` quando o processo pai morre abruptamente com `SIGKILL`: manter registro em `trackedDetachedChildPids` (`{ pid, started }`) ou matar o PGID `-proc.pid` no encerramento normal, e manter compatibilidade Windows em `exec.ts`.
- Acesso a `/proc` indisponível fora do Linux: usar `ps -o lstart=` em macOS como fallback e degradação segura para PID único caso o SO não suporte leitura de start-time.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Invariantes reescritos nativamente em TS e Rust sem FFI `koffi`.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/utils/shell.ts:200-278`: trocar `trackedDetachedChildPids = new Set<number>()` por `Map<number, string>` armazenando o identificador `starttime` de `/proc/<pid>/stat` (campo 22 em Linux) no momento do spawn e re-verificando antes de enviar sinais em `killTrackedDetachedChildren()`.
2. Em `packages/coding-agent/src/core/exec.ts:60-88`: habilitar `detached: process.platform !== "win32"` e usar `killProcessTree` em `killProcess()` no lugar de `proc.kill(...)` simples.
3. Em `packages/env/daemon/src/sys/windows.rs:754-782`: usar `CommandExt::creation_flags(CREATE_SUSPENDED)` no spawn da variante `process`, atribuir o handle ao Job (`AssignProcessToJobObject`) antes de chamar `ResumeThread`, fechando a corrida documentada nas linhas `754-756`.

## Testes necessários

- Teste Vitest em `packages/coding-agent/test/` simulando divergência de `starttime` antes de `killTrackedDetachedChildren` e confirmando que o PID reciclado **não** é morto.
- Regressão em `execCommand` abortando comando que gera sub-processo filho (`sh -c "sleep 30 & wait"`) e confirmando término da árvore.
- Teste Cargo no Windows em `packages/env/daemon/src/sys/windows.rs` confirmando que filho imediato morre junto ao `group.end()`.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check`, `./test.sh` e `cargo test` em `packages/env/daemon`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check`, testes Vitest e Cargo verdes; cobertura >= 80% no diff.
- **Rollback**: reverter `shell.ts`, `exec.ts` e `windows.rs` independentemente.

## Prioridade

**Média (Classe A)** — Fecha três invariantes sutis de contenção de processos com baixo acoplamento.
