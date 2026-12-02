# Lane L03: packages/env (10c)

Relatório da lane L03 do épico de revisão (contrato: `contrato-de-lane.md`). Prefixo dos achados: U10C.
Base: `6fe7959d5`. Duas execuções anteriores morreram (limite de uso da conta) sem relatório; o trabalho delas está
no disco, não commitado. Esta é a terceira execução (retomada).

## Inventário

Contagem de linhas medida no disco nesta retomada. "lido" = lido por inteiro nesta execução.

| arquivo | linhas | lido | achados |
| --- | --- | --- | --- |
| packages/env/src/index.ts | 18 | pendente | |
| packages/env/src/connection/connection.ts | 384 | pendente | |
| packages/env/src/connection/remote-error.ts | 34 | pendente | |
| packages/env/src/connection/remote-info.ts | 29 | pendente | |
| packages/env/src/connection/remote-text.ts | 23 | pendente | |
| packages/env/src/connection/wire-frame.ts | 63 | pendente | |
| packages/env/src/execution-env/file-errors.ts | 34 | pendente | |
| packages/env/src/execution-env/list-files.ts | 77 | pendente | |
| packages/env/src/execution-env/local-execution-env.ts | 35 | pendente | |
| packages/env/src/execution-env/remote-execution-env.ts | 695 | pendente | |
| packages/env/src/execution-env/remote-file-readers.ts | 338 | pendente | |
| packages/env/src/execution-env/remote-watcher.ts | 163 | pendente | |
| packages/env/src/programs/program-request.ts | 69 | pendente | |
| packages/env/src/programs/remote-process.ts | 88 | pendente | |
| packages/env/src/programs/remote-terminal.ts | 93 | pendente | |
| packages/env/src/ssh/daemon-deployment.ts | 119 | pendente | |
| packages/env/src/ssh/host-keys.ts | 125 | pendente | |
| packages/env/src/ssh/remote-platform.ts | 105 | pendente | |
| packages/env/src/ssh/remote-shell-quoting.ts | 14 | pendente | |
| packages/env/src/ssh/ssh-command.ts | 156 | pendente | |
| packages/env/src/ssh/ssh-connection.ts | 87 | pendente | |
| packages/env/test/connection/connection.test.ts | 189 | pendente | |
| packages/env/test/connection/unresponsive-daemon.test.ts | 102 | pendente | |
| packages/env/test/daemon/build-daemon.ts | 20 | pendente | |
| packages/env/test/daemon/daemon-binary.ts | 13 | pendente | |
| packages/env/test/daemon/scripted-daemon-command.ts | 14 | pendente | |
| packages/env/test/daemon/scripted-daemon.ts | 74 | pendente | |
| packages/env/test/execution-env/conformance-options.ts | 11 | pendente | |
| packages/env/test/execution-env/conformance.test.ts | 40 | pendente | |
| packages/env/test/execution-env/differential.test.ts | 374 | pendente | |
| packages/env/test/execution-env/remote-execution-env.test.ts | 201 | pendente | |
| packages/env/test/programs/output-collector.ts | 25 | pendente | |
| packages/env/test/programs/remote-process.test.ts | 358 | pendente | |
| packages/env/test/programs/remote-terminal.test.ts | 136 | pendente | |
| packages/env/test/ssh/ssh-bootstrap.test.ts | 307 | pendente | |
| packages/env/test/ssh/ssh-external.test.ts | 94 | pendente | |
| packages/env/test/ssh/ssh-fake-host.test.ts | 253 | pendente | |
| packages/env/vitest.config.ts | 12 | pendente | |
| packages/env/daemon/build.rs | 12 | pendente | |
| packages/env/daemon/src/main.rs | 589 | pendente | |
| packages/env/daemon/src/decode.rs | 83 | pendente | |
| packages/env/daemon/src/errors.rs | 126 | pendente | |
| packages/env/daemon/src/exec.rs | 618 | pendente | |
| packages/env/daemon/src/frame.rs | 120 | pendente | |
| packages/env/daemon/src/fs.rs | 258 | pendente | |
| packages/env/daemon/src/list.rs | 368 | pendente | |
| packages/env/daemon/src/output.rs | 139 | pendente | |
| packages/env/daemon/src/process.rs | 334 | pendente | |
| packages/env/daemon/src/pty.rs | 587 | pendente | |
| packages/env/daemon/src/scan.rs | 215 | pendente | |
| packages/env/daemon/src/watch.rs | 807 | pendente | |
| packages/env/daemon/src/window.rs | 269 | pendente | |
| packages/env/daemon/src/sys/mod.rs | 96 | pendente | |
| packages/env/daemon/src/sys/unix.rs | 649 | pendente | |
| packages/env/daemon/src/sys/windows.rs | 919 | pendente | |

Não-código (lidos para drift de docs): README.md, CHANGELOG.md, docs/protocol.md, docs/semantics.md, package.json,
tsconfig.build.json, daemon/Cargo.toml, daemon/rust-toolchain.toml. Cargo.lock é gerado.

## Trabalho das execuções anteriores (reconstruído do disco)

(preenchido a partir de `git diff -M HEAD -- packages/env`; ver Achados)

## Achados

| id | sev | arquivo:linha | evidência | correção | status |
| --- | --- | --- | --- | --- | --- |

## TDD

## Estrutura

Antes (medido pelo orquestrador nesta retomada): 3 achados, todos no daemon Rust: `daemon/src/watch.rs` (807),
`daemon/src/sys/windows.rs` (919), diretório `daemon/src` com 13 arquivos diretos (limite 7).

## Mapa de renomeações

## Tipagem estrita

Baseline do orquestrador: 3 erros; no início desta retomada: 0.

## Testes

## Achados herdados

## Ripples fora do escopo

## Candidatos a teste de propriedade

## O que não foi feito e por quê

## Diário

- 2026-12-01 retomada 3: relatório criado; inventário de 55 arquivos de código. Próximo: ler diffs das execuções
  anteriores e registrar.
- 2026-12-02 retomada 4 (a 3 morreu no reboot da máquina; edições dela commitadas em bf03e74c3 e ab68d66dd):
  estado reconstruído de `git diff --stat 6fe7959d5 HEAD -- packages/env` (48 arquivos) e do Diário. Baseline TS
  refeito: 10 arquivos ok + 1 pulado, 132 testes ok + 1 pulado (exit 0). Estrutura em ab68d66dd: watch.rs 807,
  sys/windows.rs 918, daemon/src com 13 arquivos. Novos achados de segurança a confirmar: U10C-007 hello sem
  validação; U10C-008 acceptHostKey aceita linha com `\n` embutido (injeta chave de outro alias no known_hosts
  compartilhado do p2). Próximo: cargo fmt, split do daemon, depois testes hostis e U10C-007/008.
- 2026-12-01 retomada 3: diffs das execuções anteriores lidos (só reorganização: split de connection.ts, ssh.ts, remote-env.ts, list-files.ts em src/{connection,execution-env,programs,ssh}; testes em test/{connection,daemon,execution-env,programs,ssh}; daemons de teste inline unificados em test/daemon/scripted-daemon.ts; correções de strict flags em connection.ts peek/consume). Lido todo src/ TS. Candidatos: quotePowerShell ignora aspas tipográficas (U+2018..U+201B); hello sem validação (`as unknown as RemoteInfo`; comportamento `invalid-hello` do scripted daemon criado e não usado). Próximo: ler testes TS.
- 2026-12-01 retomada 3: baseline. TS (`env -i`, vitest de packages/env inteiro, 27 s): 9 arquivos ok + 1 pulado (ssh-external, sem NYCODE_ENV_SSH_HOST), 128 testes ok + 1 pulado. Daemon: `cargo check --locked` ok; `cargo test --locked` 20 ok; `cargo check --target x86_64-pc-windows-gnu` ok (alvo instalado); `cargo fmt --check` falha em sys/unix.rs:88 e :571 (código de HEAD). Toolchain efetiva 1.100.0 (wrapper build-slice), rust-toolchain.toml fixa 1.96.0 (não instalada; nada instalado). CI roda só `npm run build:daemon` (sem fmt/clippy). Script de testes: ~/.local/state/nycode-epic/l03/run-ts-tests.sh. Próximo: ler o daemon Rust.
- 2026-12-01 retomada 3: lidos main.rs, decode.rs, errors.rs, frame.rs, output.rs, exec.rs, window.rs, process.rs, fs.rs, scan.rs, list.rs, sys/mod.rs, pty.rs. Candidato: `Duration::from_secs_f64` em exec.rs:97-99 (timeoutMs) e window.rs:22-24 (minIntervalMs) entra em pânico com valor negativo ou enorme vindo do fio. Próximo: watch.rs, sys/unix.rs, sys/windows.rs.
- 2026-12-01 retomada 3: lidos watch.rs, sys/unix.rs, sys/windows.rs, docs/protocol.md, CHANGELOG. Todo código lido. Achados confirmados (a corrigir nesta ordem): U10C-001 quotePowerShell (TDD), U10C-002 pânico de Duration (TDD Rust), U10C-003 CHANGELOG afirma verificação de start time em /proc que não existe, U10C-004 docs/comentários dizem que no Windows o programa roda antes do job (CREATE_SUSPENDED já fecha), U10C-005 cargo fmt, U10C-006 comportamento `invalid-hello` morto no scripted daemon. Depois: split Rust (wire/, files/, commands/, watch/, sys/windows/ + server.rs). Script de testes TS em ~/.local/state/nycode-epic/l03/.
- 2026-12-01 retomada 3: U10C-001 corrigido (TDD: test/ssh/remote-shell-quoting.test.ts vermelho "expected 'C:\Users\O‘Brien' to be 'C:\Users\O‘‘Brien'", 1 failed/3 passed; verde 4 passed). U10C-002 corrigido (TDD: exec::tests::refuses_durations_out_of_range_instead_of_panicking vermelho "panicked at core/src/time.rs:1050 ... left: panicked right: EINVAL"; verde 21 passed; o scope systemd sai 137 depois do resultado por matar processos remanescentes do teste `sleep 5 &`, não é falha). U10C-003/004/006 corrigidos (CHANGELOG, docs/protocol.md, windows.rs group(), comentário de remote-process.test.ts, behavior invalid-hello removido). Próximo: cargo fmt e split do daemon.
- 2026-12-02 retomada 4: U10C-008 corrigido (TDD, test/ssh/host-keys.test.ts: vermelho "promise resolved
  \"undefined\" instead of rejecting", 1 failed/2 passed; verde 3 passed). U10C-007 corrigido (TDD,
  connection.test.ts "refuses a malformed hello": vermelho "Error: The start did not fail", 1 failed/15 passed;
  verde 16 passed; `parseRemoteInfo` em remote-info.ts; scripted daemon ganhou `--hello <json>`). tsc estrito: 0 em
  packages/env. Próximo: cargo fmt e split do daemon Rust.
