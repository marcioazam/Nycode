# Inventário `dsh`: `packages-terminal`

Total: **14** arquivos (6090 linhas; `codigo`: 7, `teste`: 7, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/terminal/terminal-bash/src/config.ts` | codigo | `packages/coding-agent/src/utils/shell.ts` | [142L] Esquema Schemastery e validação resolveConfig/validateConfig para dialetos bash e pwsh (L7-142). |
| `packages/terminal/terminal-bash/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [241L] Backend BashTerminalBackend com sandbox.confine, SandboxModeFence, bootstrap pwsh e cleanup (L35-241). |
| `packages/terminal/terminal-bash/src/sanitize.ts` | codigo | `packages/coding-agent/src/core/bash-executor.ts` | [188L] Sanitizador streaming TerminalSanitizer removendo CSI/OSC com limite pendente e detecção 133;D; (L24-188). |
| `packages/terminal/terminal-bash/src/session.ts` | codigo | `packages/env/daemon/src/pty.rs` | [798L] Sessão LocalPtySession com BoundedTextBuffer, @xterm/headless para respostas de protocolo e prontidão em 3 níveis (L55-798). |
| `packages/terminal/terminal-bash/tests/config.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [86L] Testes Vitest de validação e resolução de dialetos em terminal-bash. |
| `packages/terminal/terminal-bash/tests/index.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [761L] Testes Vitest de BashTerminalBackend, sandbox, bootstrap pwsh e cerca de modo. |
| `packages/terminal/terminal-bash/tests/local.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [408L] Testes Vitest reais com bash e pwsh cobrindo /dev/tty, SIGINT e UTF-8. |
| `packages/terminal/terminal-bash/tests/sanitize.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [76L] Testes Vitest de TerminalSanitizer para sequências partidas, CR e descarte limitado. |
| `packages/terminal/terminal-bash/tests/session-buffer.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [297L] Testa ring buffer 4 MiB, decodificação UTF-8/surrogates em chunks e paginação de LocalPtySession (L9-297). |
| `packages/terminal/terminal-bash/tests/session.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [1765L] Testa inicialização, CSI 6n, OSC 133;D, pgid, cancelamento SIGINT e close de LocalPtySession (L17-1765). |
| `packages/terminal/terminal/src/error.ts` | codigo | `packages/coding-agent/src/extensions/processos/` | [74L] Erros tipados TerminalErrorCode, TerminalError e TerminalBackendCleanupError estendendo HarnessError (L16-74). |
| `packages/terminal/terminal/src/index.ts` | codigo | `packages/env/src/terminal.ts` | [458L] Serviço TerminalSessionService gerenciando backends, ownership por Agent, rollback e teardown PTY (L87-458). |
| `packages/terminal/terminal/src/types.ts` | codigo | `packages/env/src/terminal.ts` | [162L] Contratos TerminalBackend, TerminalBackendSession, TerminalSendOperation e snapshots de sessão PTY (L11-162). |
| `packages/terminal/terminal/tests/service.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [634L] Testes Vitest do registro PTY, cercamento por dono, rollback e teardown. |
