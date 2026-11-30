# Inventário `dsh`: `packages-ssh`

Total: **44** arquivos (6607 linhas; `codigo`: 12, `teste`: 32, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/ssh/fs-ssh/src/index.ts` | codigo | `packages/env/src/remote-env.ts` | [126L] Implementa SshFileSystem (L15-124) delegando stat, leitura base64, streaming fs.stream/fs.next, edicao com policy e mapeamento RemoteOperationError para FsError (L116-123). |
| `packages/ssh/fs-ssh/tests/provider.spec.ts` | teste | `packages/env/src/` | [242L] Testa operacoes de arquivo, streaming e watch nao suportado. |
| `packages/ssh/sandbox-ssh/src/index.ts` | codigo | `apps/p2/plugins/envs/remote-env.ts` | [33L] Exporta factsSchema (L7) e SshSandboxProvider (L10-31) delegando confine(argv, policy) via RPC sandbox em ctx.ssh. |
| `packages/ssh/sandbox-ssh/tests/provider.spec.ts` | teste | `packages/env/src/` | [89L] Testa SshSandboxProvider via RPC sandbox e SandboxUnavailableError. |
| `packages/ssh/ssh-helper-runtime/src/index.ts` | codigo | `packages/env/daemon/src/main.rs` | [39L] Dispatcher SEA runSshHelperRuntime (L14-L39) com registerHooks (L21-L26) para addons nativos. |
| `packages/ssh/ssh-helper-runtime/tests/fixtures/direct-helper.ts` | teste | `packages/env/src/connection.ts` | [96L] Fixture DirectHelper para transporte direto com executável SEA. |
| `packages/ssh/ssh-helper-runtime/tests/fixtures/driver.ts` | teste | `packages/env/src/remote-env.ts` | [156L] Driver de aceitação para fs, subprocess, PTY, PTC e sandbox. |
| `packages/ssh/ssh-helper-runtime/tests/fixtures/sshd/start.sh` | teste | `packages/env/src/` | [7L] Script shell de inicialização do sshd em fixture. |
| `packages/ssh/ssh/src/helper-entry.ts` | codigo | `packages/env/src/ssh.ts` | [28L] Define main (L8-26) para executar o helper remoto como SEA validando argc e tratando sinais de encerramento. |
| `packages/ssh/ssh/src/helper-processes.ts` | codigo | `packages/env/src/process.ts` | [456L] Gerencia processos e PTYs remotos em RemoteProcesses (L90-456) com listeners TLS-PSK Unix em prepare (L112-144) e encaminhamento CollectedOutputForwarder (L53-87). |
| `packages/ssh/ssh/src/helper.ts` | codigo | `packages/env/src/connection.ts` | [289L] Executa runSshHelper (L57-288) no host POSIX remoto registrando servicos locais (L29-37) e despachando RPCs de fs, processo, terminal e sandbox. |
| `packages/ssh/ssh/src/index.ts` | codigo | `packages/env/src/ssh.ts` | [331L] Fornece SshConnection (L59-329) iniciando mestre SSH com ControlMaster/StrictHostKeyChecking, forward de sockets em connectStream (L152-201) e heartbeat de lease. |
| `packages/ssh/ssh/src/protocol.ts` | codigo | `packages/env/src/connection.ts` | [235L] Implementa enquadramento JSON 4B big-endian em SshRpcPeer (L58-235) com versao SSH\_PROTOCOL\_VERSION (L10), limites de handles e fila sem replay. |
| `packages/ssh/ssh/src/schemas.ts` | codigo | `packages/env/src/connection.ts` | [123L] Define schemas Zod estritos de wire RPC (L1-123) e limite outputSnapshotFrameLimit (L108-110) para troca com o helper. |
| `packages/ssh/ssh/src/stream-security.ts` | codigo | `packages/env/src/` | [47L] Configura TLS 1.2 PSK-AES256-GCM-SHA384 em SSH\_STREAM\_TLS\_OPTIONS (L6-8) e autentica streams Unix com renegociacao desabilitada em authenticateStream (L18-47). |
| `packages/ssh/ssh/tests/collection.spec.ts` | teste | `packages/env/src/` | [70L] Testa coleta e limite de saida no helper SSH. |
| `packages/ssh/ssh/tests/connection-disposal.spec.ts` | teste | `packages/env/src/` | [248L] Testa descarte, cancelamento e limpeza da conexao SshConnection. |
| `packages/ssh/ssh/tests/fixtures/helper.ts` | teste | `packages/env/src/` | [53L] Fixture de helper SSH para testes do pacote. |
| `packages/ssh/ssh/tests/helper-boundaries.spec.ts` | teste | `packages/env/src/` | [299L] Testa limites de frames, streams e restricoes do helper. |
| `packages/ssh/ssh/tests/helper-cleanup-join.spec.ts` | teste | `packages/env/src/` | [85L] Testa aguardo de limpeza e encerramento no helper. |
| `packages/ssh/ssh/tests/helper-failure-settlement.spec.ts` | teste | `packages/env/src/` | [50L] Testa encerramento de processos e streams apos falha. |
| `packages/ssh/ssh/tests/helper-finalization.spec.ts` | teste | `packages/env/src/` | [159L] Testa finalizacao e remocao de recursos temporarios do helper. |
| `packages/ssh/ssh/tests/helper-lifecycle.spec.ts` | teste | `packages/env/src/` | [69L] Testa ciclo de vida, hello e lease do helper. |
| `packages/ssh/ssh/tests/helper-processes.spec.ts` | teste | `packages/env/src/` | [412L] Testa execucao de processos, PTY e canais no helper. |
| `packages/ssh/ssh/tests/helper-runtime.spec.ts` | teste | `packages/env/src/` | [160L] Testa runtime de processos e executavel no helper remoto. |
| `packages/ssh/ssh/tests/identifiers.spec.ts` | teste | `packages/env/src/` | [19L] Testa validacao de identificadores nos schemas do helper SSH. |
| `packages/ssh/ssh/tests/inspector-signal.spec.ts` | teste | `packages/env/src/` | [60L] Testa bloqueio do sinal SIGUSR1 do inspector no helper. |
| `packages/ssh/ssh/tests/live.e2e.ts` | teste | `packages/env/src/ssh.ts` | [310L] Testes E2E SSH POSIX com fs, subprocess, PTY, PTC e LSP. |
| `packages/ssh/ssh/tests/management-capacity.spec.ts` | teste | `packages/env/src/connection.ts` | [176L] Testa cotas RPC independentes e retenção em cancelamento. |
| `packages/ssh/ssh/tests/protocol-boundaries.spec.ts` | teste | `packages/env/src/connection.ts` | [221L] Testa limites de frame, fila backpressure, EOF e validações RPC. |
| `packages/ssh/ssh/tests/protocol-disposal.spec.ts` | teste | `packages/env/src/connection.ts` | [39L] Testa descarte RPC sob backpressure sem evento drain. |
| `packages/ssh/ssh/tests/protocol.spec.ts` | teste | `packages/env/src/connection.ts` | [78L] Testa erros tipados, cancelamento sem replay e queda de conexão. |
| `packages/ssh/ssh/tests/startup-behavior.spec.ts` | teste | `packages/env/src/ssh.ts` | [350L] Testa inicialização SSH, hash helper, forwarding, heartbeat e SIGKILL. |
| `packages/ssh/ssh/tests/stream-capability.spec.ts` | teste | `packages/env/src/` | [109L] Testa autenticação TLS-PSK e isolamento de capacidades de stream. |
| `packages/ssh/ssh/tests/stream-lifetime.spec.ts` | teste | `packages/env/src/` | [65L] Testa cancelamento do handshake TLS e propriedade do socket. |
| `packages/ssh/ssh/tests/stream-rebind.spec.ts` | teste | `packages/env/src/` | [81L] Testa sigilo TLS-PSK contra relay em socket rebindado. |
| `packages/ssh/ssh/tests/stream-timeout.spec.ts` | teste | `packages/env/src/` | [34L] Testa timeout de autenticação TLS-PSK sem resposta do peer. |
| `packages/ssh/ssh/tsdown.config.ts` | codigo | `packages/env/src/` | [6L] Config tsdown defineConfig (L3-L6) empacotando index, protocol, schemas e helper. |
| `packages/ssh/subprocess-ssh/src/index.ts` | codigo | `packages/env/src/process.ts` | [345L] Provedor Cordis SshSubprocessRuntime (L229-L343) e RemoteProcess (L21-L226) sobre streams SSH TLS-PSK. |
| `packages/ssh/subprocess-ssh/tests/lifecycle.spec.ts` | teste | `packages/env/src/terminal.ts` | [57L] Testa junção de alocações PTY pendentes durante descarte. |
| `packages/ssh/subprocess-ssh/tests/process-behavior.spec.ts` | teste | `packages/env/src/process.ts` | [295L] Testa stdin/stdout/stderr/fd7, snapshots coletados, cancelamento e limpeza remota. |
| `packages/ssh/subprocess-ssh/tests/shell-discovery.spec.ts` | teste | `packages/env/src/terminal.ts` | [59L] Testa descoberta de shell, lookup de executável e resize PTY. |
| `packages/ssh/subprocess-ssh/tests/stream-wait-lifecycle.spec.ts` | teste | `packages/env/src/process.ts` | [190L] Testa fechamento independente de streams e cancelamento de waitForExit. |
| `packages/ssh/subprocess-ssh/tests/terminal-behavior.spec.ts` | teste | `packages/env/src/terminal.ts` | [211L] Testa operações PTY, foreground, retry de terminate e erros. |
