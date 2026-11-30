# Inventário `dsh`: `apps-desktop-host`

Total: **17** arquivos (1239 linhas; `codigo`: 11, `teste`: 6, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `apps/desktop-host/src/authentication.ts` | codigo | `apps/p2/src/runtime/local-owner.ts` | [70L] receiveDesktopSecret (L33-70) valida recebimento único de segredo base64url de 43 chars via canal IPC e trata encerramento em DesktopAuthenticationEnd (L12-17). |
| `apps/desktop-host/src/cli.ts` | codigo | `apps/p2-mac/` | [43L] runDesktopCli (L21-34) invoca runCli com ELECTRON\_RUN\_AS\_NODE=1 e pnpm empacotado, instalando sinais Windows no entrypoint (L36-42). |
| `apps/desktop-host/src/fatal-diagnostic.ts` | codigo | `apps/p2-mac/` | [59L] formatFatalDiagnostic (L21-59) percorre cadeias de erro sem ciclos e serializa StartupError e composição Cordis dentro de MAX\_FATAL\_DIAGNOSTIC\_CHARS (L7). |
| `apps/desktop-host/src/file-drag.ts` | codigo | `apps/p2/plugins/files/server.ts` | [60L] localDragResource (L24-60) autoriza leitura de arquivo local da sessão via fs.readByteRange, rejeita symlinks por round-trip e verifica SHA-256 contra TOCTOU. |
| `apps/desktop-host/src/index.ts` | codigo | `apps/p2/src/hosts/server.ts` | [183L] main (L21-169) inicializa perfil Cordis desktop em 127.0.0.1:0 após segredo IPC, instala controles de drag/quit/update e publica ready ou fatal. |
| `apps/desktop-host/src/operation-diagnostics.ts` | codigo | `apps/p2-mac/` | [34L] installOperationDiagnostics (L12-34) escuta plugin-manager/operation com limite maxPending de entregas IPC concorrentes e drena no teardown. |
| `apps/desktop-host/src/platform-session.ts` | codigo | `apps/p2-mac/Sources/P2Mac/RadiusAccount.swift` | [36L] installPlatformSessionPublisher (L10-36) observa deepseekAccount.watch e publica ou limpa PlatformSession via IPC privado suprimindo leituras abortadas. |
| `apps/desktop-host/src/quit-inspection.ts` | codigo | `apps/p2-mac/Sources/P2Mac/AppDelegate.swift` | [40L] installDesktopQuitInspection (L23-40) consulta agents, jobs e workspace/session-activity para relatar tarefas ativas e lembretes armados antes do quit. |
| `apps/desktop-host/src/update-tasks.ts` | codigo | `apps/p2-mac/Sources/P2Mac/ServerController.swift` | [62L] hasDesktopActiveTasks (L16-21) e installDesktopUpdateTaskControl (L28-62) rejeitam novas requisições com 503 no lock e drenam pendentes antes da atualização. |
| `apps/desktop-host/src/windows-cli-signals.ts` | codigo | `apps/p2-mac/` | [23L] installWindowsCliSignals (L9-23) registra SetConsoleCtrlHandler em kernel32.dll via koffi para traduzir eventos de console em SIGINT e SIGBREAK. |
| `apps/desktop-host/tests/authentication.spec.ts` | teste | `apps/p2-mac/` | [175L] Testes Vitest de autenticação IPC, rejeição de duplicatas e cookie HTTP |
| `apps/desktop-host/tests/fatal-diagnostic.spec.ts` | teste | `apps/p2-mac/` | [105L] Testes Vitest de formatação e truncamento Unicode do diagnóstico fatal |
| `apps/desktop-host/tests/file-drag.spec.ts` | teste | `apps/p2-mac/` | [87L] Testes Vitest de autorização, SHA-256 e bloqueio de symlink em drag |
| `apps/desktop-host/tests/operation-diagnostics.spec.ts` | teste | `apps/p2-mac/` | [41L] Testes Vitest de cota de entregas IPC e drain na disposição |
| `apps/desktop-host/tests/platform-session.spec.ts` | teste | `apps/p2-mac/` | [104L] Testes Vitest de publicação e limpeza de sessão da conta Platform |
| `apps/desktop-host/tests/quit-inspection.spec.ts` | teste | `apps/p2-mac/` | [104L] Testes Vitest de inspeção de agentes, inbox, jobs e agenda no quit |
| `apps/desktop-host/tsdown.config.ts` | codigo | `apps/p3/scripts/build-release.ts` | [13L] defineConfig (L3-13) empacota as entradas ESM index e cli do Desktop Host sem code splitting para Node ES2024. |
