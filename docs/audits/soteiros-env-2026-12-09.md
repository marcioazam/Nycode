# Auditoria SOTA de `packages/env` (2026-12-09)

Pedido do dono: auditar `packages/env` com a skill `soteiros` em todas as pastas. A auditoria leu o `origin/main`
`2e2649f4e`: o daemon Rust (`daemon/` e cada pasta de `daemon/src`), o cliente TypeScript (cada pasta de `src`),
`test/`, `docs/`, os manifests e o CI que os tocam. Cada achado foi relido no código. O plano aprovado ficou em
`~/.nycode/agent/plans/2026-12-09-01a25c67.md`. Esse arquivo é da sessão e o próximo plano o regrava, então as decisões
que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/env-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da
auditoria.

O #556, aberto, apaga `packages/env`. No `packages/durable` o dono recusou o soteiros por isso. Aqui o plano pedia essa
decisão na aprovação (A1), e o dono o aprovou. Se o #556 entrar, este trabalho perde o valor e o PR é fechado.

## Progresso

- [x] 1. Revisar plano, criar worktree e registro (a revisão T3 rodou depois do gate, na tarefa 11; Log de decisões)
- [x] 2. Escrever os testes que falham (um commit): `ade8fcbaa`
- [x] 3. F1: cancelar requisições no fim da sessão: `580d6946b`
- [x] 4. F2: relógio monotônico no daemon e relay: `515cbfcf9`
- [x] 5. F2: relógio monotônico no Connection: `0a4a07900`
- [x] 6. F3: janela cabe num frame: `723b702e2`
- [x] 7. Toolchain 1.100.1, cargo em daemon/ e CI: `f1e5d46b7`
- [x] 8. Bumps de patch das crates: `a0ce36903`
- [x] 9. Docs: protocolo, CHANGELOG, MEMORY, registro: `5a65b9e4f`
- [x] 10. Gate único (gate-runner): `8e909cd21`; (a) e (j) de novo no head final `2ee352dd0`
- [x] 11. Revisão de código e de segurança: `d2c636f3e`, `0cc849079`
- [x] 12. Revisão do plano (plan-reviewer): `PLAN_REVIEW: complete` no head `c060c6c33` (`gemini-4-hydrogen`), sem
  achado aberto; a única lacuna é a tarefa 13, pendente pela ordem do plano
- [x] 13. Entrega (PR aberto, sem merge) e captura: PR #569 aberto pelo git-delivery no head `76809ecbe`, sem merge
  (gate do `ship`: `npm run check` e `scripts/ci/local.sh` com 0); os 15 jobs do CI verdes; lições na base de
  conhecimento pessoal do dono, fora do repositório (`Projects/nycode/Soteiros-Env-Lessons-2026-12-09.md`)

## Feito

Os caminhos são relativos a `packages/env`. O vermelho de cada teste é observado na tarefa 10, num worktree no commit
dos testes (`ade8fcbaa`), e fica em Verificação.

| Tarefa | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 2. Testes | nenhum teste cobria um watcher depois do fim de um canal do agente, um salto do relógio de parede ou uma janela maior que um quarto de frame | t1 em `test/agent/relay-host.test.ts`; t2 e t2b em `test/connection/connection.test.ts`; t5 em `test/execution-env/remote-execution-env.test.ts`; t3 em `daemon/src/main.rs`; t4 em `daemon/src/programs/window.rs` | t1: a thread `notify-rs` não termina. t2: o transporte fecha (`[true]`). t3: `now_ms()` lê o relógio de parede. t4: um pedaço de 2000 bytes sem `skipped`, e `Some` para `maxBytes` `u64::MAX`. t5: conexão perdida uns 35 s depois. t2b fica verde antes e depois (guarda do AC10) |
| 3. F1 | o fim de `run_session` matava os grupos e fechava a saída sem cancelar `server.controls`. O `watch` de um canal do agente seguia com sua thread, sua instância inotify e o `Arc<Server>` (handles abertos) até o agente sair | depois do `kill_all`, os controles vivos são copiados (o lock é solto antes) e cada um recebe `cancel(false)`. Isso marca `aborted`, e o laço do watch para na próxima consulta (100 ms) | t1 |
| 4. F2, daemon e relay | `now_ms()` de `main.rs` e o heartbeat do relay liam `SystemTime`. Um salto de 30 s ou mais encerrava a sessão com `kill_all`, e um de 60 s ou mais derrubava o relay e todos os canais | `now_ms()` conta milissegundos desde a primeira chamada num `OnceLock<Instant>`. O relay usa `crate::now_ms()`. `log::now_ms` segue no relógio de parede, porque timestamps, `updatedAt` e a expiração do token são datas | t3 |
| 5. F2, `Connection` | `lastSeen` e a checagem de silêncio usavam `Date.now()`. Um salto para a frente fazia teardown, e um para trás desligava a detecção | `performance.now()` nos três pontos; nenhum `Date.now()` sobra em `src/` | t2; t2b é a guarda de que um daemon calado ainda cai |
| 6. F3 | `take()` entregava tudo o que estava retido, até 4×(maxBytes+1) bytes, sem aparar. Com `maxBytes` de uns 4 MiB ou mais, o frame passava de 16 MiB, o `write_frame` falhava, o `Output` fechava e o cliente perdia a conexão. `maxBytes` até 2^60 era aceito | `take()` apara antes de entregar: no máximo a janela e um caractere (maxBytes+4 bytes). Uma janela com `maxBytes` acima de `MAX_PAYLOAD - 4` (16711676) é ignorada (`Ok(None)`), depois de validar o `minIntervalMs` | t4 (`takes_at_most_the_window_plus_a_character`, `ignores_a_window_larger_than_a_frame`) e t5 (30 000 000 bytes com janela de 8 MiB) |
| 7. Toolchain e CI | o pin 1.96.0 não valia: `build:daemon` e o globalSetup do vitest rodavam o cargo de `packages/env` com `--manifest-path`, e o globalSetup ainda perdia o `AWS_LC_SYS_USE_SYSTEM=0`. Nenhum job rodava fmt, clippy ou os testes do daemon | pin 1.100.1; `build:daemon` é `cd daemon && cargo build --locked`; o globalSetup roda o cargo com `cwd` em `daemon/`; o job `test (other)` ganhou o passo "Check the nycode-env daemon" (fmt `--check`, clippy `--locked --all-targets -D warnings`, test `--locked`) | AC6 e AC7 na tarefa 10: `release: 1.100.1` no `target/.rustc_info.json` e os três comandos do passo; o AC6 também no CI do PR |
| 8. Crates | rustls 0.23.46, libc 0.2.190, ignore 0.4.33 e encoding_rs 0.8.42; serde 1.0.229, retirado (yanked) do crates.io em 2026-12-08 | rustls 0.23.48, libc 0.2.191, ignore 0.4.35 (com globset 0.4.20 → 0.4.22) e encoding_rs 0.8.44. O lock só mudou versão e checksum dessas 5 crates. Na tarefa 10 (D7), serde, serde_core e serde_derive foram para 1.0.230, também só versão e checksum | `cargo build --locked`, `cargo audit` sem aviso e os testes do daemon na tarefa 10 |
| 9. Docs | `protocol.md` não dizia como o daemon lê os campos da janela, e a entrada 2.1.0 do CHANGELOG dizia que um `minIntervalMs` negativo dá `EINVAL` | `protocol.md` com as regras da janela; `[Unreleased]` com 2 Changed e 4 Fixed; a entrada `2026-12-09 env` no `docs/MEMORY.md`; este registro | só docs, conferidas com o código |
| 11. Revisão | o t1 deixava a conexão aberta se falhasse antes do `close()`; nenhum teste levava a maior janela ao teto de um frame, nem uma janela ignorada pelo `exec`; `docs/agent.md` dizia que o heartbeat usa o relógio de parede; `protocol.md` não dizia que o `EINVAL` do `minIntervalMs` vem antes da regra do `maxBytes` | `defer` no t1; `fills_a_frame_at_the_largest_window` em `window.rs`: um corte dentro de um caractere de 4 bytes entrega exatamente `MAX_PAYLOAD`, e o `write_frame` aceita o frame; um E2E em `remote-execution-env.test.ts`: com `maxBytes` 16711677 e `maxLines` 0, a saída chega inteira e sem `skipped`; as duas docs corrigidas. Commits `d2c636f3e` e `0cc849079` | testes de caracterização: o comportamento já estava corrigido pelo F3, então não há fase vermelha; verdes na reverificação |

## Não feito

As âncoras `arquivo:linha` desta seção são do `origin/main` `2e2649f4e`, relativas a `packages/env`.

### Adiados, com alvo

- **V3 (baixa).** Depois que o filho é colhido (`daemon/src/programs/exec.rs:652-655`), o grupo segue em `groups` até
  o `registered.forget` (`:673`), durante a espera de `EXIT_STDIO_GRACE`. Um `kill_all` ou um `cancel` nessa janela
  sinaliza o grupo pelo pid, que no Unix pode já ter sido reutilizado. Alvo: tirar o grupo de `groups` antes de
  colher, ou observar a saída sem colher (`waitid` com `WNOWAIT`, POSIX).
- **Fsync do diretório pai** em `daemon/src/agent/state.rs:178-202`. Depois do `rename`, nada garante que a entrada do
  diretório chegou ao disco (fsync(2)). Alvo: `File::open(parent)?.sync_all()` no Unix.
- **SIGTERM sem conferir a identidade do pid** em `daemon/src/agent/service/mod.rs:131-160`. Alvo: confirmar que o
  pid ainda é o do agente antes de sinalizar.
- **notify 8.2.2** (A14), patch da linha fixada. Corrige um deadlock no shutdown do watcher no Windows (#958) e,
  no 8.2.1, a limpeza de caminhos apagados no `INotifyWatcher` (#720). Fica adiado porque o 8.2.1 troca o backend
  FSEvents do macOS (`fsevent-sys` por `objc2-core-foundation` e `objc2-core-services`), e nada aqui compila ou roda
  macOS. Alvo: notify 8.2.2 numa mudança própria, com build de macOS e Windows.
- **Manutenção do lockfile** (A15). `cargo update --dry-run --verbose` em `daemon/` acha 20 crates transitivas com
  versão compatível mais nova (cc 1.13.0, http 1.6.0 e syn 3.0.10, entre outras), sem advisory no `cargo audit`.
  Alvo: um `cargo update` revisado crate a crate, numa mudança própria.
- **notify 9.0.0 e windows-sys 0.101.0.** São majors com quebras de API, e pedem rodar macOS e Windows, que o CI não
  roda.
- **Node 22 no CI**, quando o LTS ativo é o 26. É política do repositório inteiro.
- **`apps/p3/scripts/build-daemon.ts:34-48`** compila de fora de `daemon/` e ignora o pin, pela mesma causa do F5.
  Fica fora porque `apps/` está fora do check da raiz e o dono decidiu deixar o #556 removê-lo.
- **Lint de Windows no CI** (`cargo clippy --target x86_64-pc-windows-msvc`, instrução manual em
  `apps/p2/docs/mcp-durable.md:32-33`). Pede o target msvc e que o build script do aws-lc-sys rode no Linux, o que
  não foi verificado.
- **Escrita sem timeout no heartbeat** (SR-1 da revisão, de antes desta mudança). Depois do handshake, o socket do
  relay fica bloqueante com `set_write_timeout(None)` (`daemon/src/agent/relay/ws.rs:102`), e `Socket::send` segura o
  lock do WebSocket (`:153-154`). Se o link cai com o buffer de envio cheio, o `ping` do heartbeat bloqueia e o corte
  de 60 s não chega: a conexão morta fica até o kernel desistir (`tcp_retries2`). Alvo: timeout de escrita no socket
  do relay, ou `TCP_USER_TIMEOUT` (tcp(7)) no Linux.
- **Regravação na guarda do heartbeat** (CR-1 da revisão, `daemon/src/agent/relay/mod.rs:322-326`). Com o relógio
  monotônico do F2, a guarda só dispara quando a thread de recepção grava um tempo entre as duas leituras. O corpo
  vem da época do relógio de parede: regrava `now` em `last_received`, o que regride o tempo guardado por esse
  intervalo e encurta o corte de 60 s na mesma medida. Alvo: só `continue` na guarda, com um teste, quando o heartbeat
  tiver um relógio que o teste controle (A16).
- **Cancelamento durante a varredura do watch** (SR-4 da revisão). `FileWatcher::scan_directory`
  (`daemon/src/watch/scan.rs:93`) não consulta o cancelamento: um `cancel`, também o do fim da sessão (F1), espera a
  varredura acabar. Alvo: consultar o cancelamento entre diretórios.
- **`cargo audit` fora do CI e o `RUSTUP_TOOLCHAIN` do ambiente** (SR-5 da revisão). O CI não roda `cargo audit`, e o
  serde retirado só apareceu no gate local (D7). Alvo: `cargo audit --deny warnings` no passo do daemon, numa
  mudança própria. Um `RUSTUP_TOOLCHAIN` no ambiente vence o `rust-toolchain.toml` (`docs/MEMORY.md`), e o
  `build:daemon` e o globalSetup não o limpam: essa é a precedência do rustup, e um override explícito é escolha de
  quem o define. O CI não o define.

### Notas (hipóteses ou reforço, não são achados)

- Daemon:
  - `daemon/src/output.rs` enfileira frames depois de fechar.
  - `daemon/src/agent/relay/mod.rs:666-668` só loga uma falha de `write_credentials`.
  - Overflow possível em `from_secs_f64` no oauth.
  - `read_line` sem limite em `daemon/src/agent/net/http.rs:128-134`.
  - Viés de módulo em `daemon/src/agent/forwards.rs:316-326`.
  - `+=` de crédito em `daemon/src/agent/relay/proxy.rs:162-165`.
  - `eprint!` em `daemon/src/agent/log.rs:33` entra em pânico com EPIPE.
  - `watch` com `pollIntervalMs: 0` gira a CPU.
  - Perfil release sem `overflow-checks` nem `panic=abort`.
  - `build.rs` lê a versão de forma ingênua.
  - Truncamento de `LARGEST as usize` em 32 bits; nenhum alvo de 32 bits é compilado hoje.
  - `Pending::trim` (`daemon/src/programs/window.rs:149-154`) guarda a posição de cada `\n` do primeiro segmento num
    `Vec<usize>`. Com a maior janela e saída só de `\n`, até 4 janelas (uns 64 MiB) viram uns 512 MiB transitórios,
    além das cópias `prefix` e `removed` (`:163`, `:130`); e o `mpsc::channel` do `exec` (`exec.rs:416`) não tem
    limite. Buscar de trás (`rmatch_indices`) e só contar o texto que sai limitariam a memória (SR-2 da revisão).
- TLS e dependências:
  - webpki-roots em vez do verificador da plataforma.
  - Feature `tls12` ligada.
  - `ring` está no lockfile, mas não é compilado.
  - O osv-scanner só falha em HIGH e CRITICAL.
  - O Dependabot não cobre cargo, por decisão do dono.
- Cliente TypeScript:
  - `#nextId` pode passar de u32.
  - O backpressure do stdin é ignorado.
  - `startProgram` não tem evento `started`.
  - O stdout do `runSsh` não tem limite.
  - Permissões da pasta de deploy.
  - Buffer de linha sem limite em `RemoteTextLineReader`.
  - `bin/` sem empacotamento (`src/ssh/daemon-deployment.ts:17-29`).
- Logs em texto, sem estrutura.

### Não avaliado

- Windows e macOS em execução.
- O TLS do gateway Radius real.
- Fuzzing e mutação.
- Medição de desempenho.
- E2E de salto de relógio no daemon: pede `CAP_SYS_TIME` ou libfaketime. O t3 confere a fonte do relógio, e o t2
  confere o salto no cliente.

## Pesquisa (2026-12-09)

As versões vieram da API do crates.io no planejamento e foram conferidas de novo na tarefa 8, sem mudança. As demais
fontes primárias são do planejamento e responderam HTTP 200 na tarefa 9. O gate da tarefa 10 achou o que essa
consulta não mostrava: o serde retirado e o notify 8.2.2 (Surpresas).

- Versões das crates, API do crates.io (`max_stable_version`, tarefa 8): rustls 0.23.48 (2026-12-03), libc 0.2.191,
  ignore 0.4.35 e encoding_rs 0.8.44. <https://crates.io/api/v1/crates/rustls>
  - O ignore 0.4.35 saiu por Trusted Publishing de BurntSushi/ripgrep (run 45080939891, sha 669cb4c7). A mudança
    corrige espaços finais em padrões gitignore (#3477), como o Git faz.
    <https://github.com/BurntSushi/ripgrep/blob/master/CHANGELOG.md>
  - rustls 0.23.48: P-384 antes de X25519 e P-256 na ordem padrão, sem efeito aqui (`daemon/src/agent/net/mod.rs:209-228`
    fixa `kx_groups`), e `ring` depreciado. O 0.23.47 corrige o GHSA-2mjx-qc3c-rqvc, que só afeta servidor com early
    data. <https://github.com/rustls/rustls/releases/tag/v%2F0.23.48>,
    <https://github.com/rustls/rustls/security/advisories/GHSA-2mjx-qc3c-rqvc>
  - encoding_rs 0.8.43 e 0.8.44 (README do crate): correções de decoder na borda do buffer de saída e no BOM. O UB só
    existe com `simd-accel`, que não está ligado. <https://github.com/hsivonen/encoding_rs>
  - libc 0.2.191: só adições. <https://github.com/rust-lang/libc/blob/libc-0.2/CHANGELOG.md>
  - notify 9.0.0: MSRV 1.91 e várias quebras de API. <https://github.com/notify-rs/notify/blob/main/CHANGELOG.md>.
    A linha 8.2.x tem patches no branch `v8_maintenance`, que o planejamento não viu: 8.2.1 (2026-10-25: MSRV 1.85,
    backend FSEvents do macOS sobre objc2, windows-sys 0.61, limpeza do inotify #720) e 8.2.2 (2026-11-08: MSRV
    1.88, deadlock no shutdown do watcher no Windows #958).
    <https://github.com/notify-rs/notify/releases/tag/notify-8.2.1>,
    <https://github.com/notify-rs/notify/releases/tag/notify-8.2.2>
  - serde, serde_core e serde_derive 1.0.229 foram retirados em 2026-12-08T22:55Z, para que o resolver de fallback
    de MSRV do Cargo não os escolha para Rust abaixo de 1.71; não há advisory. O 1.0.230 (2026-12-08, publicado por
    dtolnay, rust-version 1.71) só tira `#[automatically_derived]` de impls inerentes e alinha o rust-version.
    <https://github.com/serde-rs/serde/issues/3088>, <https://github.com/serde-rs/serde/releases/tag/v1.0.230>,
    <https://crates.io/api/v1/crates/serde>
- Rust 1.100.1 é o estável, de 2026-11-27. <https://github.com/rust-lang/rust/blob/main/RELEASES.md>. A imagem
  ubuntu-24.04 20261129.29.1 traz Rust 1.100.1 e rustup 1.29.3.
  <https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md>
- Node: o 26 é LTS ativo desde 2026-10-28, e o 22 fica em manutenção até 2027-04-30.
  <https://nodejs.org/en/about/previous-releases>
- RustSec: tudo o que está fixado já tem as correções (serde_json 0659; rustls 0285, 0346, 0349; webpki 0382, 0104;
  aws-lc-sys 0044 a 0048; rand 0097). <https://rustsec.org/advisories/>
- Causa do F5:
  - rustup, "Overrides": a precedência é a sobrescrita `+toolchain`, depois o `RUSTUP_TOOLCHAIN`, depois a sobrescrita
    de diretório, depois o arquivo `rust-toolchain.toml`, "preferred by their proximity to the current directory".
    <https://rust-lang.github.io/rustup/overrides.html>
  - Cargo, "Hierarchical structure": "It looks for configuration files in the current directory and all parent
    directories." <https://doc.rust-lang.org/cargo/reference/config.html>
- Relógios: `Instant` é monotônico, e a std não especifica se conta a suspensão.
  <https://doc.rust-lang.org/std/time/struct.Instant.html>. `performance.now()` é monotônico.
  <https://developer.mozilla.org/en-US/docs/Web/API/Performance/now>
  - Na std 1.100.1, o `Instant` lê `clock_gettime` com `CLOCK_MONOTONIC` no UNIX (tabela da mesma página), e no Linux
    esse relógio "does not count time that the system is suspended" (clock_gettime(2), lido na tarefa 11). Isso apoia
    o texto novo de `docs/agent.md` sobre o heartbeat. <https://man7.org/linux/man-pages/man2/clock_gettime.2.html>
- inotify(7): `max_user_instances` limita as instâncias por usuário (F1).
  <https://man7.org/linux/man-pages/man7/inotify.7.html>. fsync(2): o fsync de um arquivo não garante a entrada do
  diretório (adiado). <https://man7.org/linux/man-pages/man2/fsync.2.html>
- Fake timers do vitest 4.1.12 (`node_modules/vitest/dist/chunks/test.DNmyFkvJ.js:2120-2161,2734-2754`):
  `setSystemTime` move `Date` e mantém `performance.now` (A5).

## Verificação

Gate da tarefa 10 no head `8e909cd21`, com `TMPDIR=/tmp` e sem `RUSTUP_TOOLCHAIN`: vale o arquivo de toolchain de
`daemon/`, como no CI. O script `/tmp/env-gate-run.sh` grava um log e um exit por passo; os logs estão em
`~/.cache/env-gate-logs-2026-12-09/`.

A primeira rodada, no head `5a65b9e4f`, saiu com 0 de (a) a (e), mas o `cargo audit` avisou 3 crates retiradas
(serde, serde_core e serde_derive 1.0.229). Ela parou durante o (f), o D7 entrou, e o gate recomeçou no head novo.

| Passo | Comando | Exit | Resultado |
|:-|:-|:-|:-|
| (a) | `npm run check` | 0 | nada reformatado (`git status` limpo) |
| (b) | `npm run build` | 0 | |
| (c) | `npm run build:daemon --workspace packages/env` | 0 | `release: 1.100.1` no `.rustc_info.json`; o `.comment` do binário (`readelf -p`) diz `rustc version 1.100.1` |
| (d) | `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked`, `cargo audit` | 0, 0, 0, 0 | 56 testes passam; o audit não acha vulnerabilidade nem aviso |
| (e) | vitest dos 3 arquivos alterados | 0 | 46 de 46 |
| (f) | `./test.sh` | 0 | no env, 190 passam e 2 ficam pulados: `agent-launchd` (só macOS) e `ssh-external` (pede um host externo) |
| (g) | `npm --prefix apps/p2 run check` e `scripts/check-leaks.sh --staged` nos arquivos do diff | 0, 0 | desvio abaixo |
| (h) | vermelho no commit dos testes, `ade8fcbaa` | | abaixo |
| (i) | cobertura das linhas adicionadas | 0 | abaixo; desvio abaixo |
| (j) | `bash scripts/ci/local.sh` | 0 | `ci-static` (112 s), `ci-security` (97 s) e `instruction-budget` |
| (k) | `structure.py --project-root . --json` | 1 | os 399 achados ficam fora do diff (artefatos em `dist/` e `daemon/target/`, pastas do upstream); nenhum nos 18 arquivos tocados nem nas 15 pastas deles; o maior arquivo tocado, `relay/mod.rs`, tem 729 linhas |
| (l) | `bench/run.py affects --base origin/main --head HEAD` | 0 | `functional` (`connection.ts` e `package.json`); sem bench-pr e sem waiver (D5) |
| (m) | `max_stable_version` do crates.io | 0 | rustls 0.23.48, libc 0.2.191, ignore 0.4.35 e encoding_rs 0.8.44, iguais aos pins |

Vermelho (h), em `/var/tmp/env-red` com Rust 1.100.1; `npm ci`, `npm run build` e o worktree saíram com 0.

- `cargo test --locked`: 53 passam e 3 falham, cada um pela causa prevista:
  - t3 `measures_silence_on_a_clock_of_its_own`: `now_ms() read 1796855035527: a wall clock`;
  - t4 `takes_at_most_the_window_plus_a_character`: falha `events.iter().all(|event| event.text.len() <= 1004)`;
  - t4 `ignores_a_window_larger_than_a_frame`: falha `Window::from_json(&wire(u64::MAX)).unwrap().is_none()`.
- vitest dos 3 arquivos: 43 passam e 3 falham; o t2b passa, como deve:
  - t1: `timed out waiting for the watcher thread to end` (15 125 ms);
  - t2: `expected [ true ] to deeply equal [ false ]`;
  - t5: `nycode-env connection timed out` (35 012 ms).

Cobertura (i): linhas adicionadas fora dos módulos de teste, com registro `DA` no lcov (llvm-cov no Rust, v8 no
TypeScript).

| Arquivo | Cobertas | Sem `DA` (comentários, `use`, declarações) |
|:-|:-|:-|
| `daemon/src/main.rs` | 4 de 4 (100%) | 9 |
| `daemon/src/agent/relay/mod.rs` | 3 de 3 (100%) | 1 |
| `daemon/src/programs/window.rs` | 9 de 9 (100%) | 8 |
| `src/connection/connection.ts` | 3 de 3 (100%) | 1 |

O contador de `main.rs:601` (`control.cancel(false)`) veio como 18446744073709551573, ou seja 2^64 − 43: um contador
derivado que deu negativo, que não é uma contagem real. Essa linha fica como não medida, e a evidência de que ela roda
é o t1, vermelho sem o F1 e verde com ele. O A8 previa linhas sem medição no relay, mas as 3 linhas dele foram
medidas.

Desvios do gate:

- (g): o plano mandava `npm --prefix apps/p2 ci --ignore-scripts` antes do check. O `apps/p2` é workspace da raiz e
  não tem lockfile próprio, e o npm recusou com `EUSAGE`. O pre-commit roda só `npm --prefix apps/p2 run check`
  (`scripts/harness/repo/pre-commit.sh:57-63`), e o `npm ci` da raiz já instala as dependências do p2. A paridade
  ganhou a varredura de vazamentos que o pre-commit faz nos arquivos do commit (`:22-29`).
- (i): o `daemon/target` não tem `CACHEDIR.TAG`, provavelmente porque o rust-analyzer criou a pasta antes do cargo.
  O `cargo llvm-cov clean` a recusou, o cargo reaproveitou os binários sem instrumentação e não saiu nenhum
  `.profraw`. A medição rodou de novo com `CARGO_TARGET_DIR=/var/tmp/env-cov-target` (113 `.profraw`). O script de
  medição comparava os caminhos do lcov só pelo fim, e os do vitest são relativos ao pacote; corrigido, ele rodou
  de novo sobre os mesmos lcov.
- (k): o exit 1 vem de achados fora do que o plano mede, que são os arquivos tocados e as pastas deles.

Depois do commit `2ee352dd0`, que só mudou este registro, (a) e (j) rodaram de novo nele (`/tmp/env-gate-final.sh`,
logs em `/tmp/env-gate-logs/final/`): `npm run check` saiu com 0, sem nada reformatado, e `scripts/ci/local.sh` saiu
com 0 (196 s).

### Reverificação depois da revisão (tarefa 11)

Os commits `d2c636f3e` e `0cc849079` mudaram três arquivos de teste e duas docs. As checagens da tarefa 10 que eles
afetam rodaram de novo no head `0cc849079`, sem `RUSTUP_TOOLCHAIN`, por `/tmp/env-review-verify.sh` (logs em
`/tmp/env-gate-logs/review/`).

| Passo | Exit | Resultado |
|:-|:-|:-|
| (a) `npm run check` | 0 | nada reformatado; só este registro modificado |
| (d) fmt, clippy, test e audit do daemon | 0, 0, 0, 0 | 57 testes passam, `fills_a_frame_at_the_largest_window` entre eles; o audit leu 105 crates, sem aviso |
| (e) vitest dos 3 arquivos | 0 | 47 de 47, com o E2E novo e o t1 com `defer` |
| AC7 pelo globalSetup | 0 | `connection.test.ts` (23 de 23) com um `CARGO_TARGET_DIR` novo: o globalSetup compilou as 73 crates do daemon; `release: 1.100.1` no `.rustc_info.json` e `rustc version 1.100.1` no `.comment` do binário |
| (f) `./test.sh` | 0 | no env, 191 passam e os mesmos 2 ficam pulados |
| (k) `structure.py` | 1 | 399 achados, nenhum nos 19 arquivos tocados nem nas 15 pastas deles |
| (l) `affects` | 0 | `functional` |
| (i) entradas | | `git diff --stat 8e909cd21 HEAD` em `src/` e `daemon/src/`: só as 19 linhas do teste novo de `window.rs`, no módulo `#[cfg(test)]`; nenhuma linha medida mudou, e a cobertura do gate vale |
| AC9 | 0 | `[Unreleased]` com 2 Changed e 4 Fixed; as 12 linhas de achado em Resultados; `16711676` em `protocol.md`; as duas entradas `2026-12-09 env` em `docs/MEMORY.md` |

Não rodaram de novo, porque os commits não os afetam: (b), porque nenhum `src/` do TypeScript mudou; (c), coberto
pelo build do globalSetup; o check do p2 de (g), porque o p2 não importa testes nem docs; (h), porque os testes novos
são de caracterização; (m), porque nenhum manifest mudou. (a), (j) e a varredura de vazamentos de (g) rodam de novo
no commit deste registro (regras da tarefa 11, no Log).

## Revisões (tarefa 11)

As três rodaram em paralelo às 20:04, só leitura, com esforço high, sobre `git diff origin/main...HEAD` no head
`2ee352dd0`: a revisão T3 do plano (agente Plan, `gemini-4-hydrogen`), a de código (code-reviewer, `gemini-4-neon`) e a
de segurança (security-reviewer, `gemini-4-carbon`). Vereditos: `T3: FAIL` (3 HIGH, todos de processo e registro),
`REVIEW: PASS` e `SECURITY: PASS`.

| Achado | Severidade | Concordo | Destino |
|:-|:-|:-|:-|
| T3: (a) e (j) do head final fora do registro, a caixa 10 desmarcada e o AC9 sem checagem executada | HIGH | sim | corrigido: Verificação e AC9 |
| T3: o brief do git-delivery da tarefa 13 sem a autorização literal nem as flags, e o `ship --no-merge` não espera o CI | HIGH | sim | regra no Log (tarefa 13) |
| T3: a tarefa 12 espera `PLAN_REVIEW: PASS`, mas o plan-reviewer emite `complete` ou `incomplete` e pede raiz, base e tier | HIGH | sim | regra no Log (tarefa 12) |
| T3: o AC7 sem evidência do globalSetup do vitest | MEDIUM | sim | corrigido: Verificação |
| T3: nenhuma regra para reverificar depois de um commit novo nem para marcar as caixas 11 a 13 | MEDIUM | sim | regra no Log |
| T3: o registro dizia que a T3 rodava antes do gate e também que o gate veio antes dela | MEDIUM | sim | corrigido: Progresso, Surpresas e Log |
| T3: sem critério para corrigir ou adiar MEDIUM e LOW | LOW | sim | regra no Log |
| T3: o AC5 só com teste unitário | LOW | sim | corrigido: E2E em `remote-execution-env.test.ts` |
| CR-1: o corpo da guarda do heartbeat ainda regrava `last_received` | LOW | sim, no diagnóstico | Não feito (A16) |
| CR-2: `apps/p3/scripts/build-daemon.ts` ainda usa `--manifest-path` | LOW | sim | já estava em Não feito |
| CR-3: os testes da janela só usam ASCII e não escrevem o frame no teto | LOW | sim | corrigido: `fills_a_frame_at_the_largest_window` |
| CR-4: o t1 não fecha a conexão se falhar antes do `close()` | LOW | sim | corrigido: `defer` |
| SR-1: o `ping` do heartbeat pode bloquear num socket sem timeout de escrita | nota | sim | Não feito (de antes desta mudança) |
| SR-1b: `docs/agent.md` ainda dizia que o heartbeat usa o relógio de parede | nota | sim, falha do F2 na doc | corrigido |
| SR-2: memória transitória de `Pending::trim` | nota | sim | Notas |
| SR-3: o `EINVAL` do `minIntervalMs` vem antes da regra do `maxBytes`, e `protocol.md` não dizia | nota | sim | corrigido |
| SR-4: o `scan_directory` não consulta o cancelamento | nota | sim | Não feito |
| SR-5: o CI não roda `cargo audit`, e um `RUSTUP_TOOLCHAIN` no ambiente vence o arquivo | nota | sim | Não feito |

A revisão de código conferiu, sem achado:

- o lock de `controls` no fim da sessão: nada se registra depois que o `serve_frames` volta, e não há deadlock;
- o `0` inicial do relógio monotônico: nenhum código o trata como sentinela, e as subtrações são protegidas;
- o limite de frame da janela: payload de no máximo `MAX_PAYLOAD`, e cabeçalho de no máximo 143 bytes contra 64 KiB de
  folga;
- os grupos de troca de chave do TLS e o lock;
- a troca de teste, sem asserção vazia.

A de segurança não achou nada explorável nas quatro fronteiras: a janela vinda do cliente, as sessões e o heartbeat
do agente, as dependências, e o CI com o toolchain.

## Surpresas

- A revisão T3 de contexto novo não rodou durante o planejamento: todos os modelos da política de subagentes
  (`antigravity-acp2/gemini-4-neon`, `gemini-4-carbon` e `gemini-4-hydrogen`) deram `quota exceeded` até
  2026-12-09T23:03Z. O plano a moveu para o começo da tarefa 1, antes de qualquer mudança.
- No começo da execução (18:54) a cota ainda não tinha voltado. O dono mandou continuar. Pelo A7, a sessão principal
  escreveu as tarefas 2 a 9. A revisão T3 ficou para quando a cota voltasse, antes do gate, mas rodou depois dele, às
  20:04, com as revisões da tarefa 11 (Log de decisões, desvios da tarefa 10).
- O ambiente desta sessão tem `RUSTUP_TOOLCHAIN=stable`, que vence o `rust-toolchain.toml` em qualquer cwd (rustup
  1.29.3, `rustup show active-toolchain`: "overridden by environment variable RUSTUP_TOOLCHAIN"). O `cargo fmt` e o
  `cargo update` das tarefas 2 a 8 rodaram com o estável local (1.100.0). O gate roda o cargo com
  `env -u RUSTUP_TOOLCHAIN`, como no CI, e o `./test.sh` já não repassa a variável (`env -i`, `test.sh:78,87`).
- Pela mesma variável, o `target/.rustc_info.json` com `toolchains/stable-…` que o plano citou como evidência do F5
  não separa as duas causas. A evidência limpa veio de `env -u RUSTUP_TOOLCHAIN rustup show active-toolchain`:
  `stable-… (default)` em `packages/env` e `1.100.1-… (overridden by '…/daemon/rust-toolchain.toml')` em `daemon/`.
- O `cargo audit` do gate (tarefa 10) avisou que serde, serde_core e serde_derive 1.0.229 foram retirados do
  crates.io em 2026-12-08, véspera da auditoria. O lock do `origin/main` já os tinha, e o planejamento só conferiu
  as dependências diretas. O exit do `cargo audit` foi 0: aviso de crate retirada não falha sem `--deny warnings`.
  Os três foram para 1.0.230 (D7), e o gate recomeçou no head novo.
- A pesquisa do planejamento disse que a linha 8.2.x do notify não tinha patch. Tem: 8.2.1 e 8.2.2, no branch
  `v8_maintenance`. O `max_stable_version` do crates.io dá 9.0.0 e esconde a linha fixada; o
  `cargo update --dry-run --verbose` mostra `Unchanged notify v8.2.0 (available: v8.2.2)`. O notify ficou adiado
  (A14), e uma entrada nova do `docs/MEMORY.md` registra como achar esses patches.

## Log de decisões

O plano é um arquivo da sessão. Por isso as decisões que valem para o código ficam copiadas aqui (tarefa 9). D# é
decisão que um fato ou uma regra força; A# é uma escolha, com a certeza e a base.

- Desvio da tarefa 1: a revisão T3 de contexto novo não rodou antes das mudanças. Todos os modelos da política estavam
  sem cota, e o dono mandou continuar. Ela ficou para quando a cota voltasse, antes do gate (tarefa 10), mas rodou
  depois dele, com as revisões da tarefa 11 (desvios da tarefa 10). Um achado que mude escopo, contrato ou AC para o
  trabalho e vai ao dono; os demais entram na tarefa afetada.
- Desvio da tarefa 2, t2b: o plano avançava o relógio falso de forma síncrona logo depois de `request()`. Mas o
  `request()` só envia o pedido numa microtask posterior (`await` do `#connect()`, `connection.ts:205`). Um avanço
  síncrono derrubaria a sessão antes do envio, e o pedido falharia com "connection lost", não com "timed out". O teste
  usa `await vi.advanceTimersByTimeAsync(35_000)`, que cede ao event loop antes do primeiro timer. O handler de erro
  entra antes do avanço (`.then(() => undefined, (error) => error)`, como os testes vizinhos), porque uma rejeição
  sem handler durante o avanço seria um `unhandledRejection`.
- Contrato de teste trocado (tarefa 2): `takes_the_largest_window_the_wire_holds` aceitava `maxBytes` `u64::MAX` e o
  reduzia a 2^60. Virou `ignores_a_window_larger_than_a_frame`: `None` para `u64::MAX` e para `MAX_PAYLOAD - 3`, e
  `MAX_PAYLOAD - 4` aceito, sem estourar as contagens com `maxLines` `u64::MAX`. Motivo: nenhum frame carrega uma
  entrega maior que `MAX_PAYLOAD`, e o Durable permite ao ambiente omitir a janela (A10). A parte do teste antigo que
  continua valendo, as contagens sem overflow, segue no teste novo.
- Desvios da tarefa 10:
  - O vermelho (h) rodou em `/var/tmp/env-red`, não em `/tmp/env-red`: o `/tmp` desta máquina é um tmpfs de 10 GB com
    5 GB livres, e um worktree com `node_modules` e o `target` do daemon passa de 2 GB.
  - O gate rodou por um script na sessão principal (`/tmp/env-gate-run.sh`), com os comandos do plano, um log e um
    exit por passo. O gate-runner é um modelo da mesma política sem cota, e o script não decide nada.
  - O gate começou às 19:27, antes da revisão T3: a cota só voltava às 20:03, e o vermelho já tinha rodado. A revisão
    rodou às 20:04, com as da tarefa 11. Um achado que mude código volta às checagens afetadas e ao gate final no
    head novo, como manda a tarefa 10 para uma falha.
- Regras da tarefa 11 em diante, pedidas pela revisão T3:
  - MEDIUM e LOW: corrige quando é barato, está no escopo e um teste ou uma checagem executada o cobre; senão vai a
    Não feito, com o motivo.
  - As correções da revisão (um `defer`, dois testes e duas docs) foram feitas pela sessão principal, não pelo
    swarm-worker: são edições pequenas, e um brief custaria mais que elas.
  - Um commit novo nas tarefas 11 a 13 roda de novo as checagens da tarefa 10 que ele afeta, registradas na
    Verificação, e a tarefa 12 roda de novo no head novo. Um commit só do registro roda de novo (a) e (j), como manda
    a tarefa 10; o resultado desse último par fica no corpo do PR e na resposta final.
  - A caixa 11 é marcada no commit que registra a reverificação. A regra do plan-gate manda marcar no registro a
    caixa de cada passo concluído, o que vence a ideia anterior de deixar 12 e 13 desmarcadas para não mudar o head
    revisado. A 12 é marcada num commit só do registro depois do veredito, e o gate do `ship` (`npm run check` e
    `scripts/ci/local.sh`) roda no head desse commit antes do push. A 13 é marcada num último commit só do registro,
    depois do PR e da captura, publicado pelo git-delivery. O veredito do plan-reviewer vai também no corpo do PR; o
    número do PR e os jobs do CI, na caixa 13 e na resposta final.
  - Tarefa 12: o plan-reviewer termina com `PLAN_REVIEW: complete` ou `PLAN_REVIEW: incomplete`
    (`~/.nycode/agent/agents/plan-reviewer.md`), e vale `complete`, não o PASS que o plano cita. O brief leva a raiz
    do worktree, a base `2e2649f4e`, o tier T3, o plano, este registro e os logs do gate.
  - Tarefa 13: o brief do git-delivery leva a autorização literal (a aprovação do plano, cuja tarefa 13 pede o PR
    aberto, sem merge), o worktree, a branch, a base `main` e o comando `git-deliver --repo <worktree> ship --base main
    --check check="npm run check" --check local="bash scripts/ci/local.sh" --no-merge --title <título> --body-file
    <arquivo>`. Com `--no-merge`, o `ship` para depois do publish e pula ci, merge, sync e cleanup
    (`git_deliver.py:317-326`); a espera do CI é um passo à parte: `git-deliver --repo <worktree> ci --pr <N>`.
- D1 (F1): no fim de `run_session`, depois de `kill_all`, chamar `cancel(false)` em cada controle vivo, coletados antes
  para soltar o lock. Forçada: `cancel(true)` só marca `killed`, e o laço do watch só olha `aborted`
  (`watch/mod.rs:101`, a cada `CANCEL_POLL`). Rejeitado soltar o `Server`: o watcher segura um `Arc` dele.
- D2 (F2): `now_ms()` de `main.rs` passa a ser monotônico (`OnceLock<Instant>`). O relay usa `crate::now_ms()`, item
  privado da raiz e por isso visível em todo o crate. O `Connection` usa `performance.now()`.
  - `log::now_ms` continua no relógio de parede: timestamps, `updatedAt` e expiração de token (`relay/mod.rs:637`) são
    datas.
  - A guarda `now < received.max(last_ping)` de `relay/mod.rs:321-326` fica: a thread de recepção pode gravar um tempo
    posterior entre as duas leituras, e sem a guarda `now - received` estoura. Só o comentário muda.
  - Forçada: `Instant` é o relógio monotônico portátil da std, e o daemon roda em Linux, macOS e Windows. Rejeitado
    `CLOCK_BOOTTIME` via libc, que só existe no Linux.
- D3 (F7): só docs. A seção 2.1.0 do CHANGELOG é imutável (AGENTS.md, Changelog), então vai uma linha corretiva em
  `[Unreleased]`, e as regras da janela entram em `protocol.md`.
- D4: um commit só com os testes, depois um commit por unidade. O vermelho é observado no gate, num worktree no commit
  dos testes, com a causa certa. Nada de build ou teste antes do gate, além de checagens estáticas rápidas (contrato:
  TDD e verificação única).
- D5: sem bench-pr e sem waiver; PR aberto; merge só com a palavra do dono; Git remoto só pelo git-delivery.
- D6: o scorecard está em Resultados.
- D7 (tarefa 10): serde, serde_core e serde_derive de 1.0.229 para 1.0.230, só no lock
  (`cargo update -p serde -p serde_core -p serde_derive`), com checksums iguais aos da API do crates.io. Forçada pelo
  AC8, que pede `cargo audit` limpo, e o gate achou o 1.0.229 retirado. As três crates são travadas na mesma versão,
  por isso sobem juntas.
- A1 (~55%): o dono quer as correções no env mesmo com o #556 aberto, que apaga `packages/env`. A aprovação do plano
  respondeu essa pergunta. Revalidada nas tarefas 1 e 13 com `gh pr view 556`; se estiver MERGED, PLAN BLOCKED.
- A2 (~90%): o CI instala sozinho o 1.100.1 com rustfmt e clippy ao rodar o cargo em `daemon/` (rustup 1.29.3 na
  imagem). Validada no CI do PR #569: o log do job `test (other)` diz "the missing active toolchain
  `1.100.1-x86_64-unknown-linux-gnu` has been auto-installed".
- A3 (~70%): o clippy 1.100.1 acusa só lints mecânicos, com a regra de A11. Validada na tarefa 10.
- A4 (~85%): a thread do watcher chama-se "notify-rs inotify loop" (notify 8.2.0, `inotify.rs:124`), e o `comm` a
  corta em 15 bytes.
- A5 (~90%): `vi.setSystemTime` não move `performance.now` (fonte em Pesquisa).
- A6 (~85%): nenhum chamador conhecido usa janela maior que um frame; o Durable passa o `limits.maxBytes` da ferramenta
  (`durable/src/harness/tool-calls/attempt.ts:146`).
- A7 (~75%): os subagentes voltam com a cota, por volta das 20:03. Sem eles, a sessão principal implementa e registra
  aqui. Aconteceu: a sessão principal escreveu as tarefas 2 a 9.
- A8 (~60%): as linhas trocadas em `relay/mod.rs` e no fim de `run_session` podem ficar sem medição de cobertura,
  embora o t1 as execute: os agentes da suíte morrem por SIGKILL (`agent-shared.ts:68`). Medido na tarefa 10.
- A9 (~80%): escopo = registro, mais F1 a F7 corrigidos com teste primeiro, mais PR aberto sem merge, como as
  auditorias de `ai` (#561) e `codemode` (#566).
- A10 (~85%): `take()` apara antes de entregar, e uma janela com `maxBytes` acima de `MAX_PAYLOAD - 4` (16711676) é
  ignorada (`Ok(None)`). Base: `protocol.md` diz que o evento com `skipped` leva toda a saída depois dele; o Durable
  permite omitir a janela, e o `NodeExecutionEnv` já a ignora.
  - Rejeitado limitar `maxBytes` a um teto: o daemon pularia texto que ainda está na cauda que o chamador mantém.
  - Rejeitado partir o evento: quebraria "carries all output after it" (`protocol.md`).
  - Sem ADR: é correção dentro do contrato, e a regra foi para `protocol.md`.
- A11 (~90%): pin `1.100.1`; o cargo roda em `daemon/` (`build:daemon` e o globalSetup do vitest); um passo de CI
  roda fmt, clippy `-D warnings` e test, com o comando de `apps/p2/docs/mcp-durable.md:31-32`. Lint de clippy:
  correção mecânica, com o mesmo comportamento. Se a correção mudar comportamento: `#[expect(clippy::<lint>, reason =
  "…")]` no menor escopo, listado aqui; nunca `allow` no crate.
- A12 (~95%): só os 4 patches; os majors ficam adiados.
- A13 (~90%): a suspensão não conta no `Instant` (a std não especifica). Depois de acordar, o silêncio é detectado de
  30 a 60 s mais tarde, e um kill falso custaria os comandos do usuário, que é pior.
- A14 (~75%, base: as release notes do notify 8.2.1 e 8.2.2 em Pesquisa): o notify fica em 8.2.0, embora o 8.2.2
  seja patch. O 8.2.1 troca o backend FSEvents do macOS, e nada aqui compila ou roda macOS. O A12 tinha excluído o
  notify pela premissa errada de que só havia o major; com ela corrigida, a exclusão vale pelo risco de plataforma.
  O F1 soma um caminho de shutdown do watcher (fim da sessão) ao cancelamento que o cliente já fazia; o deadlock do
  #958 depende de reuso de handle no Windows e já era possível antes.
- A15 (~85%): as 20 crates transitivas com versão compatível mais nova ficam fora (Não feito): cada uma é código
  novo a revisar, o `cargo audit` não acusa nenhuma, e o cargo está fora do Dependabot por decisão do dono.
- A16 (~85%): a regravação de `last_received` no corpo da guarda do heartbeat (CR-1 da revisão) fica. Com o relógio
  monotônico, a guarda só dispara quando a thread de recepção grava entre as duas leituras, e regravar `now` regride
  o tempo guardado só por esse intervalo, contra o corte de 60 s. Um teste da corrida pede um `Host` com `Agent` e
  `Socket`, ou um relógio injetável, e o critério da tarefa 11 adia o que não se testa barato. O D2 fica.

## Resultados

### Achados

- FINDING: packages/env/daemon/src/main.rs:594 - o fim de `run_session` não cancela `server.controls`, e o `watch` de um canal do agente fica com sua thread `notify-rs` e sua instância inotify até o agente sair; target: cancelar toda requisição viva quando a sessão acaba (rubrica soteiros, "cancellation honored"; inotify(7) `max_user_instances`, <https://man7.org/linux/man-pages/man7/inotify.7.html>, 2026-12-09)
- FINDING: packages/env/daemon/src/main.rs:87 - o silêncio da sessão é medido no relógio de parede, e um salto de 30 s ou mais encerra a sessão com `kill_all`; target: relógio monotônico para durações (std `Instant`, <https://doc.rust-lang.org/std/time/struct.Instant.html>, 2026-12-09)
- FINDING: packages/env/daemon/src/agent/relay/mod.rs:273 - o heartbeat do relay usa o relógio de parede, e um salto de 60 s ou mais derruba o relay e todos os canais; target: relógio monotônico para durações (std `Instant`, <https://doc.rust-lang.org/std/time/struct.Instant.html>, 2026-12-09)
- FINDING: packages/env/src/connection/connection.ts:133 - o `Connection` mede o silêncio com `Date.now()`: um salto para a frente faz teardown, e um para trás desliga a detecção; target: `performance.now()` (MDN, <https://developer.mozilla.org/en-US/docs/Web/API/Performance/now>, 2026-12-09)
- FINDING: packages/env/daemon/src/programs/window.rs:180 - `take()` entrega até 4×(maxBytes+1) bytes sem aparar, e com `maxBytes` de uns 4 MiB ou mais o frame passa de 16 MiB e a conexão cai; target: todo frame dentro de `MAX_FRAME` (`packages/env/docs/protocol.md`, enquadramento, 2026-12-09)
- FINDING: .github/workflows/ci.yml:116 - nenhum job roda `cargo fmt`, `clippy` ou os testes do daemon, só o build; target: formatter, linter e testes em todo PR (rubrica soteiros, Linguagem e Testes; comando de `apps/p2/docs/mcp-durable.md:31-33`, 2026-12-09)
- FINDING: packages/env/package.json:27 - `build:daemon` roda o cargo fora de `daemon/`, e o pin do toolchain não vale; target: Rust 1.100.1 aplicado pelo `rust-toolchain.toml` (RELEASES.md, <https://github.com/rust-lang/rust/blob/main/RELEASES.md>; rustup Overrides, <https://rust-lang.github.io/rustup/overrides.html>, 2026-12-09)
- FINDING: packages/env/test/daemon/build-daemon.ts:9 - o globalSetup do vitest roda o cargo fora de `daemon/`: perde o pin e o `AWS_LC_SYS_USE_SYSTEM=0`; target: cargo com cwd em `daemon/` (Cargo, Hierarchical structure, <https://doc.rust-lang.org/cargo/reference/config.html>, 2026-12-09)
- FINDING: packages/env/daemon/Cargo.toml:9 - encoding_rs, ignore, rustls e libc atrás do último patch; target: encoding_rs 0.8.44, ignore 0.4.35, rustls 0.23.48, libc 0.2.191 (API do crates.io, <https://crates.io/api/v1/crates/rustls>, 2026-12-09)
- FINDING: packages/env/daemon/Cargo.toml:12 - notify fixado em 8.2.0, atrás do 8.2.2 da mesma linha, que corrige um deadlock no shutdown do watcher no Windows e a limpeza de caminhos apagados no inotify; target: notify 8.2.2 (release notify-8.2.2, <https://github.com/notify-rs/notify/releases/tag/notify-8.2.2>, 2026-12-09)
- FINDING: packages/env/daemon/Cargo.lock:574 - serde, serde_core e serde_derive 1.0.229 foram retirados do crates.io em 2026-12-08, e o `cargo audit` avisa; target: serde 1.0.230 (API do crates.io, <https://crates.io/api/v1/crates/serde>; serde-rs/serde#3088, 2026-12-09)
- FINDING: packages/env/CHANGELOG.md:16 - a entrada 2.1.0 diz que um `window.minIntervalMs` negativo dá `EINVAL`, mas o daemon usa 0 (`window.rs:37`); target: docs iguais ao código (rubrica soteiros, Documentação, 2026-12-09)

### Critérios de aceitação

| AC | Estado | Evidência |
|:-|:-|:-|
| AC1, watcher do canal termina em até 15 s | atendido | t1, vermelho em `ade8fcbaa` e verde em `8e909cd21`; com o `defer` da tarefa 11, verde de novo em `0cc849079` |
| AC2, salto de 120 s mantém o transporte | atendido | t2, vermelho e verde |
| AC3, relógio monotônico no daemon e no relay | atendido | t3, vermelho e verde; o relay usa `crate::now_ms()` (D2) |
| AC4, 30 000 000 bytes com janela de 8 MiB | atendido | t5, vermelho e verde |
| AC5, janela maior que um frame é ignorada | atendido | t4, vermelho e verde; `protocol.md`; o E2E da tarefa 11 (`maxBytes` 16711677 pelo `RemoteExecutionEnv`), verde na reverificação |
| AC6, fmt, clippy e test do daemon com Rust 1.100.1 | atendido | passo (d); no CI do PR #569 (head `76809ecbe`), o passo "Check the nycode-env daemon" do job `test (other)` passou, com 57 testes, no 1.100.1 que o rustup instalou sozinho |
| AC7, toolchain e config de `daemon/` | atendido | `release: 1.100.1` no `.rustc_info.json` e `rustc version 1.100.1` no `.comment` do binário (c); o mesmo no build do globalSetup do vitest, num target novo (reverificação) |
| AC8, versões no lock, build e audit limpos | atendido | as 4 versões no `Cargo.lock`; `cargo build --locked` (c); `cargo audit` sem aviso (d), depois do D7 |
| AC9, registro, protocolo, CHANGELOG e MEMORY | atendido | este registro, `protocol.md`, `[Unreleased]` e `docs/MEMORY.md`, conferidos na reverificação |
| AC10, daemon calado cai depois de 30 s | atendido | t2b, verde em `ade8fcbaa` e em `8e909cd21` |

### Scorecard (D6)

| Dimensão | Na auditoria | Depois deste trabalho | Base |
|:-|:-|:-|:-|
| Runtime e dependências | lacuna | lacuna menor | rustls, libc, ignore e encoding_rs no último patch (F6, tarefa 8) e o serde fora da versão retirada (D7); ficam o notify 8.2.2 (A14), notify 9 e windows-sys 0.101 (majors), 20 crates transitivas atrás (A15) e o Node 22 do CI |
| Arquitetura | sem lacuna conhecida | sem lacuna conhecida | leitura de todas as pastas do pacote |
| Linguagem | lacuna (F4, F5) | sem lacuna conhecida no Linux | toolchain 1.100.1 aplicado, fmt e clippy `-D warnings` no CI (tarefa 7); o lint de Windows ficou adiado |
| Erros e caminhos de falha | lacuna (F1, F2, F3; V3 adiado) | lacuna menor | F1, F2 e F3 corrigidos com teste (tarefas 3 a 6); ficam V3, o fsync do diretório pai e o SIGTERM sem conferir o pid, e, da revisão, o `ping` sem timeout de escrita (SR-1), a guarda do heartbeat (CR-1) e o cancelamento na varredura do watch (SR-4) |
| Segurança | sem achado explorável; notas | igual | TLS com X25519MLKEM768 primeiro, aws-lc-rs e webpki; argv endurecido; RustSec limpo nas versões fixadas; notas em Não feito; a revisão de segurança da tarefa 11 não achou nada explorável |
| Dados e contratos | lacuna (F3, F7) | sem lacuna conhecida | frames de saída dentro do limite e regras da janela em `protocol.md` (tarefas 6 e 9) |
| Desempenho | não avaliado | não avaliado | nada foi medido |
| Observabilidade | nota | nota | logs em texto; `eprint!` com EPIPE |
| Testes e gates | lacuna (F4) | lacuna menor | `cargo test` do daemon no CI (tarefa 7); ficam fuzzing, mutação, o E2E de salto de relógio no daemon e o `cargo audit` fora do CI (SR-5) |
| Entrega e cadeia de suprimentos | actions fixadas por SHA; cargo fora do Dependabot por decisão do dono | igual | `ci.yml`; nota do dono |
| Documentação | lacuna (F7) | sem lacuna conhecida | `protocol.md` e `[Unreleased]` (tarefa 9); o heartbeat monotônico em `agent.md` e a ordem do `EINVAL` em `protocol.md` (tarefa 11) |
| Web UI | não se aplica | não se aplica | o pacote não tem interface |
