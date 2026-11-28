# Inventário `dsh`: `packages-subprocess`

Total: **64** arquivos (17529 linhas; `codigo`: 32, `teste`: 32, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/subprocess/subprocess-local/scripts/ensure-spawn-helper.mjs` | codigo | `packages/coding-agent/src/core/exec.ts` | [16L] Script postinstall restaurando permissão 0o755 no spawn-helper de node-pty (L9-L16) |
| `packages/subprocess/subprocess-local/src/bin.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [25L] Entrada binária do runner privado executando runSelectedSubprocessRunner (L10-L16) |
| `packages/subprocess/subprocess-local/src/control-spawn.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [35L] Configura descritor de controle em controlPipe (L12-L19) e controlEnvironment (L27-L35) |
| `packages/subprocess/subprocess-local/src/index.ts` | codigo | `packages/durable/src/env/node.ts` | [394L] Implementa LocalSubprocessRuntime (L77-L377) com contenção Linux/Windows, node-pty e teardown de processo |
| `packages/subprocess/subprocess-local/src/linux-execve.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [92L] Usa koffi em loadLinuxExecve (L53-L92) para limpar CLOEXEC/O\_NONBLOCK e chamar libc execve |
| `packages/subprocess/subprocess-local/src/linux-scope-selector.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [101L] Máquina de estados LinuxScopeSelector (L53-L101) evitando probes síncronos repetidos de systemd-run |
| `packages/subprocess/subprocess-local/src/linux-scope.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [730L] Gerencia SystemdScopeOwner (L285-L545), probes de systemd-run e launchLinuxScope (L677-L730) |
| `packages/subprocess/subprocess-local/src/managed-owner.ts` | codigo | `packages/coding-agent/src/utils/child-process.ts` | [56L] Define interface BoundProcessOwner (L8-L22) e auxiliar waitWithAbort (L40-L57) para término de faixa |
| `packages/subprocess/subprocess-local/src/output.ts` | codigo | `packages/coding-agent/src/core/tools/output-accumulator.ts` | [313L] Implementa OutputCollector (L129-L313) com tail em memória, spill lazy wx 0o600 e readFrom |
| `packages/subprocess/subprocess-local/src/process-inspector.ts` | codigo | `packages/coding-agent/src/extensions/run/shell.ts` | [560L] Inspeciona /proc e ps com cerca PID+start (createProcessInspector L551-560, isStdinWaiting L452-470, linuxProcessGroupLiveMember L211-235). |
| `packages/subprocess/subprocess-local/src/runner-launch.ts` | codigo | `packages/env/daemon/src/sys/windows.rs` | [315L] Prepara bootstrap sem NODE\_\*/TSX\_\*, stdio do runner e busca libuv Windows (runnerEnvironment L68-86, resolveWindowsExecutable L252-282, targetEnvironment L300-315). |
| `packages/subprocess/subprocess-local/src/runner-protocol.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [286L] Protocolo fechado 0700/0600 de launch-request/erro Linux e parsers IPC Windows (createLinuxLaunchFiles L105-119, parseWindowsRunnerResult L207-225). |
| `packages/subprocess/subprocess-local/src/shell-activity.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [131L] Injeta hooks em bash/zsh para detectar prompt ocioso ou ocupado (ShellActivity L10-51, prepareShellActivity L60-131). |
| `packages/subprocess/subprocess-local/src/spawn-runner.ts` | codigo | `packages/env/daemon/src/process.rs` | [507L] Entrypoint do runner privado Linux execve e Windows Job com polling (runSpawnRunner L463-477, WindowsJobRunner L222-454). |
| `packages/subprocess/subprocess-local/src/spawn.ts` | codigo | `packages/durable/src/env/node.ts` | [500L] Ciclo de vida gerenciado, spill, fallback PGID/taskkill e host-exit (bindManagedProcess L275-454, spawnSubprocess L462-500). |
| `packages/subprocess/subprocess-local/src/terminal.ts` | codigo | `packages/env/daemon/src/pty.rs` | [479L] Handle PTY local node-pty com backpressure, atividade e teardown de árvore (LocalTerminalHandle L59-479). |
| `packages/subprocess/subprocess-local/src/windows-inspector.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [346L] Inspeção Windows via koffi Toolhelp32, GetProcessTimes e taskkill (WindowsProcessInspector L92-134, windowsProcessState L311-337). |
| `packages/subprocess/subprocess-local/src/windows-job.ts` | codigo | `packages/env/daemon/src/sys/windows.rs` | [269L] Sonda e dispara o runner Windows dono exclusivo do Job Object (probeWindowsJob L68-79, launchWindowsJob L136-269). |
| `packages/subprocess/subprocess-local/tests/control.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [124L] Testes do canal de controle fd 7 em subprocessos. |
| `packages/subprocess/subprocess-local/tests/fixtures/control-child.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [21L] Fixture filho que ecoa bytes binários no canal controle. |
| `packages/subprocess/subprocess-local/tests/fixtures/hold-linux-bootstrap.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [3L] Fixture que segura bootstrap Linux antes de consumir pedido. |
| `packages/subprocess/subprocess-local/tests/fixtures/managed-tree.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [18L] Fixture que cria árvore com descendente resistente a SIGTERM. |
| `packages/subprocess/subprocess-local/tests/fixtures/process-exit-host.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [81L] Fixture hospedeiro para testar limpeza síncrona na saída Node. |
| `packages/subprocess/subprocess-local/tests/linux-execve.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [120L] Testes do binding libc execve e flags fcntl. |
| `packages/subprocess/subprocess-local/tests/linux-scope-selector.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [241L] Testes da máquina de estados de seleção systemd-run. |
| `packages/subprocess/subprocess-local/tests/linux-scope.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [1223L] Testes de contenção, polling e teardown em scopes Linux. |
| `packages/subprocess/subprocess-local/tests/local.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [1383L] Testes de integração do runtime local, shells e teardown. |
| `packages/subprocess/subprocess-local/tests/native-containment.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [299L] Testes E2E de contenção systemd-run e setsid no Linux. |
| `packages/subprocess/subprocess-local/tests/native-windows.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [250L] Testes E2E do Windows Job runner com processos suspensos. |
| `packages/subprocess/subprocess-local/tests/process-exit.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [175L] Testes de encerramento da árvore na saída do host. |
| `packages/subprocess/subprocess-local/tests/process-inspector.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [383L] Testes unitários do inspetor /proc Linux e ps macOS. |
| `packages/subprocess/subprocess-local/tests/shell-activity-files.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [81L] Testes dos arquivos de estado e ZDOTDIR do shell-activity. |
| `packages/subprocess/subprocess-local/tests/shell-activity.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [157L] Testes de prontidão em shells interativos Zsh e Bash. |
| `packages/subprocess/subprocess-local/tests/spawn-runner-built.e2e.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [116L] Testes E2E do runner fonte e compilado. |
| `packages/subprocess/subprocess-local/tests/spawn-runner.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [999L] Testes do protocolo runner, bootstrap Linux e WindowsJobRunner. |
| `packages/subprocess/subprocess-local/tests/spawn.spec.ts` | teste | `packages/coding-agent/src/core/tools/bash.ts` | [1557L] Testes de spawn, grupos, pipe-drain, env e spill. |
| `packages/subprocess/subprocess-local/tests/terminal.spec.ts` | teste | `packages/env/daemon/src/pty.rs` | [1006L] Testes de LocalTerminalHandle, backpressure, foreground e atividade PTY. |
| `packages/subprocess/subprocess-local/tests/windows-inspector.spec.ts` | teste | `packages/env/daemon/src/sys/windows.rs` | [199L] Testes de WindowsProcessInspector, árvore de processos e taskkill. |
| `packages/subprocess/subprocess-local/tests/windows-job.spec.ts` | teste | `packages/env/daemon/src/sys/windows.rs` | [487L] Testes do runner IPC Windows Job Object e teardown. |
| `packages/subprocess/subprocess-local/tsdown.config.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [16L] Config defineConfig (L3-16) empacotando ESM index, runner e output. |
| `packages/subprocess/subprocess/src/control.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [24L] Consome marcador DSH\_SUBPROCESS\_CONTROL e abre canal duplex em openInheritedControlChannel (L19-L24) |
| `packages/subprocess/subprocess/src/error.ts` | codigo | `packages/durable/src/env/index.ts` | [83L] Define SubprocessError (L29-L42), SubprocessExecutableNotFoundError (L45-L54) e classificador subprocessSpawnFailure (L70-L83) |
| `packages/subprocess/subprocess/src/index.ts` | codigo | `packages/durable/src/env/index.ts` | [172L] Define serviço abstrato SubprocessRuntime (L124-L170) e sanitizador scrubbedParentEnv (L73-L87) |
| `packages/subprocess/subprocess/src/types.ts` | codigo | `packages/durable/src/env/index.ts` | [297L] Contratos TypeScript de spawn, coleta offset-based, terminal e SubprocessHandle (L169-L196) |
| `packages/subprocess/subprocess/tests/control.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [29L] Testes Vitest de consumo único do canal de controle |
| `packages/subprocess/subprocess/tests/egress.spec.ts` | teste | `packages/coding-agent/src/core/http-dispatcher.ts` | [149L] Testes Vitest de propagação HTTP\_PROXY/ALL\_PROXY/NODE\_USE\_ENV\_PROXY em scrubbedParentEnv |
| `packages/subprocess/subprocess/tests/error.spec.ts` | teste | `packages/durable/src/env/index.ts` | [53L] Testes Vitest de SubprocessError e classificação subprocessSpawnFailure |
| `packages/subprocess/subprocess/tests/service.spec.ts` | teste | `packages/durable/src/env/index.ts` | [103L] Testes Vitest do contrato SubprocessRuntime e scrubbedParentEnv |
| `packages/subprocess/subprocess/tsdown.config.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [15L] Configuração tsdown ESM para index e control de subprocess |
| `packages/subprocess/win32-process/src/abi.ts` | codigo | `packages/env/daemon/src/sys/windows.rs` | [52L] Constantes Win32 x64 de STARTUPINFOW, pipes e Job Objects (STARTUPINFOW\_SIZE L50). |
| `packages/subprocess/win32-process/src/control-stdio.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [47L] Codifica descritores CRT em lpReserved2 via inheritedControlStdio (L29-47). |
| `packages/subprocess/win32-process/src/errors.ts` | codigo | `packages/env/daemon/src/errors.rs` | [24L] Define WIN32\_ERROR (L4) e Win32Error (L7-24) com api e win32Code. |
| `packages/subprocess/win32-process/src/ffi.ts` | codigo | `packages/env/daemon/src/sys/windows.rs` | [383L] Bindings Koffi Win32/libuv (loadWin32ProcessBindings L331-333) e codecs de structs. |
| `packages/subprocess/win32-process/src/index.ts` | codigo | `packages/env/daemon/src/sys/windows.rs` | [38L] Barril público reexportando primitivos FFI, erros e processo Win32 (L3-38). |
| `packages/subprocess/win32-process/src/koffi.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [10L] Loader preguiçoso requireKoffi (L10) do módulo nativo Koffi. |
| `packages/subprocess/win32-process/src/process.ts` | codigo | `packages/env/daemon/src/sys/windows.rs` | [641L] Operações Win32 spawnPipedProcess (L210-279), spawnJobProcess (L416-521), drainPipe (L288-318) e quoteArg (L27-46). |
| `packages/subprocess/win32-process/tests/ffi.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [50L] Testes de layout ABI x64, ponteiros e Win32Error. |
| `packages/subprocess/win32-process/tests/fixtures/console-state.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [7L] Fixture Koffi que reporta visibilidade da janela de console. |
| `packages/subprocess/win32-process/tests/ordinary-process.spec.ts` | teste | `packages/env/daemon/src/sys/windows.rs` | [287L] Testes de spawnCurrentTokenJobProcess, carrier fd 7 e Job polling. |
| `packages/subprocess/win32-process/tests/process-allocation-failure.spec.ts` | teste | `packages/coding-agent/src/core/exec.ts` | [151L] Testes de liberação Koffi em falhas de alocação. |
| `packages/subprocess/win32-process/tests/process-failure-paths.spec.ts` | teste | `packages/env/daemon/src/sys/windows.rs` | [437L] Testes de fechamento de handles em falhas de spawn. |
| `packages/subprocess/win32-process/tests/process.spec.ts` | teste | `packages/env/daemon/src/sys/windows.rs` | [255L] Testes de spawnInheritedJobProcess, spawnPipedProcess e drainPipe. |
| `packages/subprocess/win32-process/tests/quote.spec.ts` | teste | `packages/env/daemon/src/sys/windows.rs` | [65L] Testes de quoting CommandLineToArgvW em quoteArg e buildCommandLine. |
| `packages/subprocess/win32-process/verify/abi-probe.cpp` | codigo | `packages/coding-agent/src/core/exec.ts` | [63L] Probe C++ (wmain L7-63) validando tamanhos e offsets x64 via static\_assert. |
