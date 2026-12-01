# Leitura integral: packages-process-daemon

OpenCode `fc31a485`. 28/28 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (21)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/process-daemon/src/client.rs:20-30` | \[T\] RemoteReplay leva requested/available/end offset e truncated; leitura do replay tem limite e sinaliza corte. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon.rs:41-56` | \[S\] runtime\_dir aceita só um componente de caminho (letras, dígitos, '.', '\_', '-'); rejeita '', '.', '..' e separadores. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon/server.rs:~19-21` | \[L,T\] aceita no máximo 64 conexões por passada; em erro de exaustão de recursos pausa o accept por 100 ms, sem girar em laço. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon/server.rs:~200-260` | \[L\] parada com watchdog de 5 s: se a limpeza passar do prazo, o processo sai com código 1; handlers recebem cancelamento antes de juntar. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon/server.rs:~40-100` | \[S\] SIGTERM/SIGINT viram parada ordenada; um segundo sinal em até 1 s é o mesmo stop; depois disso \_exit após parada travada. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon/sweep.rs:~7-70` | \[S\] remove runtime órfão só com idade ≥ 10 min, lock não mantido, e registro com PID morto; symlink nunca é seguido; diretório sem evidência de daemon é mantido. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon/unix.rs:~17-60` | \[S\] runtime em 0700 e socket em 0600; nome do socket é SHA-256 do diretório canônico; OPENCODE\_PTY\_SOCKET\_DIR precisa ser absoluto e sem .., e o filho dedicado é criado com dono verificado. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/daemon/windows.rs:~170-205` | \[S\] registro publicado por rename POSIX a partir do handle do diretório já validado, sem reabrir o caminho do chamador; checagem de reparse point antes de usar. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/ownership.rs:~1-50` | \[L,S\] um único dono por daemon: claim exclusivo; ticket de handoff com prazo de 120 s e não renovável; dono antigo é cortado após o handoff; prazo de 5 s para o primeiro dono. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/protocol.rs:~96-101` | \[T,S\] frame com teto de 8 MiB; envelope com token; op desconhecido ou campo inválido vira erro de resposta sem derrubar a conexão. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service.rs:~1-60` | \[T\] limites fixos: replay de 2 MiB, lote de saída de 8 KiB ou 1 ms, entrada de no máximo 1 MiB por requisição, linhas de read\_rows de no máximo 1 MiB em JSON. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service.rs:~2101-2115` | \[S\] authorize\_controller: escrita e redimensionamento exigem o anexo controlador ativo; sem controlador, entrada é rejeitada quando já existe um. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service.rs:~2700-2790` | \[L\] ReplayBuffer guarda só a cauda (head/tail); leitura de offset antigo devolve truncated, sem erro. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service/pipe.rs:~36-80` | \[L\] saída de processo pipe vai antes ao arquivo e depois ao ator; leitura segue até 1 s após a saída (DRAIN\_AFTER\_EXIT), mesmo com descendente segurando o pipe. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service/pipe/unix.rs:~200-240` | \[L,S\] código de saída não zero envia SIGTERM ao grupo; se o grupo continuar vivo, SIGKILL após 3 s. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service/pipe/unix.rs:~86-125` | \[S\] arquivo de saída aberto com O\_NOFOLLOW (não segue symlink no último componente); filho com grupo próprio, env\_clear, stdin em /dev/null e sinais resetados antes do exec. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service/pipe/windows.rs:~1-16` | \[S,L\] processo filho de pipe no Windows sem console; filho criado suspenso e entra num job object kill-on-close antes de rodar; TerminateJobObject derruba toda a árvore; falha ao entrar no job roda mesmo assim, só matando o processo principal. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service/pipe/windows.rs:~560-620` | \[S\] ambiente do filho = exatamente o pedido: chaves validadas (sem = extra, sem NUL), deduplicadas sem diferença de caixa, ordenadas por CompareStringOrdinal; linha de comando com aspas e barras invertidas conforme MSVCRT. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/service/windows.rs:~1-45` | \[S\] ao encerrar o ator, mata o filho se ele ainda não saiu (child.kill()), e só relata saída depois de o processo sinalizar. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/transport/windows.rs:~430-460` | \[S\] Connection::connect\_to só conecta se GetNamedPipeServerProcessId for o daemon registrado, contra servidor falso de outro usuário local. | C (R36): daemon de PTY persistente |
| `packages/process-daemon/src/transport/windows/security.rs:~18-75` | \[S\] DACL protegida só com o SID do usuário atual e dono verificado; check\_private rejeita ACE de outro principal; arquivo existente de outro dono não é adotado. | C (R36): daemon de PTY persistente |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/process-daemon/build.rs` | 151 | `}` | Script de build que compila a libghostty fixada por revisão | U | N |
| `packages/process-daemon/npm/bin/opencode-pty.js` | 14 | `process.exit(result.status ?? 1)` | Wrapper que repassa o binário pty ao processo pai | U | N |
| `packages/process-daemon/npm/index.js` | 17 | `: undefined` | Resolve caminho do binário por plataforma | U | N |
| `packages/process-daemon/script/npm-packages.mjs` | 69 | `console.log(manifest.name)` | Gera pacotes npm por alvo a partir dos tarballs | U | N |
| `packages/process-daemon/src/client.rs` | 900 | `}` | Cliente do daemon PTY: pedidos, replay e subscrição | T,S | S |
| `packages/process-daemon/src/daemon.rs` | 132 | `}` | Registro, caminho de runtime e testes do daemon | S | S |
| `packages/process-daemon/src/daemon/control.rs` | 147 | `}` | Estado de parada e ownership com wake do loop | U | N |
| `packages/process-daemon/src/daemon/server.rs` | 1286 | `}` | servidor do daemon: accept, handlers, autenticação, parada | L,T,S | S |
| `packages/process-daemon/src/daemon/sweep.rs` | 221 | `}` | remoção de runtimes órfãos | S | S |
| `packages/process-daemon/src/daemon/unix.rs` | 381 | `}` | runtime Unix: lock, socket e registro | S | S |
| `packages/process-daemon/src/daemon/windows.rs` | 399 | `}` | runtime Windows: diretório privado e registro | S | S |
| `packages/process-daemon/src/ghostty/effects.rs` | 90 | `const _: ffi::GhosttyTerminalTitleChange` | callbacks do libghostty com userdata retido | U | N |
| `packages/process-daemon/src/ghostty/mod.rs` | 416 | `mod tests;` | adaptador seguro do libghostty (terminal) | U | N |
| `packages/process-daemon/src/lib.rs` | 11 | `mod transport;` | raiz de módulos do crate | U | N |
| `packages/process-daemon/src/main.rs` | 6 | `}` | ponto de entrada da CLI | U | N |
| `packages/process-daemon/src/musl.rs` | 59 | `}` | shim de statx para musl | U | N |
| `packages/process-daemon/src/ownership.rs` | 286 | `}` | posse única do daemon e handoff por ticket | L,S | S |
| `packages/process-daemon/src/protocol.rs` | 616 | `}` | protocolo JSON-RPC por frames, versão 9 | T,S | S |
| `packages/process-daemon/src/service.rs` | 3211 | `}` | coordenador de processos PTY e pipe: atores, replay, controlador | L,T,S | S |
| `packages/process-daemon/src/service/pipe.rs` | 330 | `}` | processo pipe sem terminal, saída em arquivo e drenagem | L,S | S |
| `packages/process-daemon/src/service/pipe/unix.rs` | 442 | `}` | pipe Unix: grupo de processos, sinais e escalonamento | S | S |
| `packages/process-daemon/src/service/pipe/windows.rs` | 1257 | `}` | pipe de processo filho no Windows com job object | S,L | S |
| `packages/process-daemon/src/service/windows.rs` | 79 | `}` | ator de serviço Windows e encerramento do filho | S | S |
| `packages/process-daemon/src/transport/mod.rs` | 26 | `pub(crate) use windows::{Cancellation, C` | fachada do transporte local por bytes | U | N |
| `packages/process-daemon/src/transport/retained.rs` | 26 | `}` | dono de alocação retida por I/O nativo | U | N |
| `packages/process-daemon/src/transport/unix.rs` | 419 | `}` | transporte Unix: socket, poll, cancelamento | L | N |
| `packages/process-daemon/src/transport/windows.rs` | 795 | `}` | transporte Windows por named pipe | S | S |
| `packages/process-daemon/src/transport/windows/security.rs` | 287 | `}` | DACL privada do usuário atual no Windows | S | S |
