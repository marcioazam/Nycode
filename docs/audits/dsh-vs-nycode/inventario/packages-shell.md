# Inventário `dsh`: `packages-shell`

Total: **54** arquivos (16593 linhas; `codigo`: 20, `teste`: 34, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/shell/bash-local/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [404L] LocalBashExecutor (L97-402) roda bash -c com ENV\_OVERRIDES (L27-32), prazos e spill. |
| `packages/shell/bash-local/tests/executor.spec.ts` | teste | `packages/coding-agent/src/core/bash-executor.ts` | [563L] Testes de execucao local, prazos, leitura delta e spill. |
| `packages/shell/bash-local/tests/settings.spec.ts` | teste | `packages/coding-agent/src/core/bash-executor.ts` | [26L] Testes de atualizacao ao vivo de orcamentos do executor. |
| `packages/shell/bash-sandbox/src/helpers.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [14L] Reexporta auxiliares de runner e define classifyDenial (L12-14) por assinatura stderr. |
| `packages/shell/bash-sandbox/src/index.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [192L] SandboxBashExecutor (L45-190) estende LocalBashExecutor confinando bash -c via ctx.sandbox. |
| `packages/shell/bash-sandbox/tests/bwrap.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [113L] Testes e2e reais de confinamento com bubblewrap (bwrap). |
| `packages/shell/bash-sandbox/tests/fixtures/async-confinement-failure.ts` | teste | `packages/coding-agent/src/core/permissions/` | [44L] Fixture de recusa assincrona de confinamento com tripwire spawn. |
| `packages/shell/bash-sandbox/tests/fixtures/pending-confinement.ts` | teste | `packages/coding-agent/src/core/permissions/` | [41L] Fixture de confinamento pendente sensivel a AbortSignal. |
| `packages/shell/bash-sandbox/tests/foreground-timeout.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [160L] Testes de prazo unico entre preparacao e execucao. |
| `packages/shell/bash-sandbox/tests/landlock.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [118L] Testes e2e reais de confinamento Linux com Landlock. |
| `packages/shell/bash-sandbox/tests/partial-landlock.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [284L] Testes de classificacao de falhas do runner Landlock parcial. |
| `packages/shell/bash-sandbox/tests/sandbox.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [664L] Testes de contrato fail-closed, politicas por chamada e concorrencia. |
| `packages/shell/bash-sandbox/tests/seatbelt.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [141L] Testes e2e reais no macOS com Seatbelt e BASH\_ENV. |
| `packages/shell/pwsh-local/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/powershell.ts` | [449L] PwshLocalExecutor (L123-446) espelha bash-local com pwshPath dinamico e ENCODING\_PREAMBLE UTF-8. |
| `packages/shell/pwsh-local/src/resolve.ts` | codigo | `packages/coding-agent/src/utils/shell.ts` | [79L] candidatePwshPaths (L21-37) e resolvePwshPath (L67-79) sondam PS7, PATH e PS5.1 via lstatSync. |
| `packages/shell/pwsh-local/tests/executor.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [799L] Testes de descarte do executor e processos PowerShell. |
| `packages/shell/pwsh-local/tests/settings.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [41L] Testes de atualização dinâmica de configuração do PwshLocalExecutor. |
| `packages/shell/pwsh-sandbox/src/helpers.ts` | codigo | `packages/coding-agent/src/core/tools/powershell.ts` | [120L] Classifica falhas de spawn e negação ACL em isRunnerSpawnFailure (L42-L56), classifyDenial (L70-L72) e classifyRunnerFailure (L84-L106). |
| `packages/shell/pwsh-sandbox/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/powershell.ts` | [200L] Implementa SandboxPwshExecutor (L52-L197) estendendo PwshLocalExecutor para confinar argv via ctx.sandbox e estampar fatos de negação. |
| `packages/shell/pwsh-sandbox/tests/acl.e2e.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [124L] Testes E2E no Windows com runner ACL real. |
| `packages/shell/pwsh-sandbox/tests/foreground-timeout.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [160L] Testes de prazo único entre preparação sandbox e execução. |
| `packages/shell/pwsh-sandbox/tests/sandbox.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [433L] Testes do SandboxPwshExecutor com provedor sandbox simulado. |
| `packages/shell/shell-env/src/error.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [28L] Define SHELL\_ENV\_ERROR\_CODES (L10) e ShellEnvError (L16-L28) para contribuições inválidas de variáveis DSH\_\*. |
| `packages/shell/shell-env/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [227L] Implementa ShellEnvRegistry (L101-L218) com coleta de built-ins DSH\_\* e registro isolado de contribuidores. |
| `packages/shell/shell-env/tests/shell-env.spec.ts` | teste | `packages/coding-agent/src/core/tools/bash.ts` | [249L] Testes do registro ShellEnvRegistry, coleta e descarte. |
| `packages/shell/shell/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [96L] Define o serviço abstrato ShellExecutor (L64-L94) e reexporta tipos e parseExitStatus para executores bash e pwsh. |
| `packages/shell/shell/src/render.ts` | codigo | `packages/coding-agent/src/core/tools/renderers/bash.ts` | [43L] Implementa parseExitStatus (L37-L43) extraindo código de saída ou sinal dos marcadores renderizados de ferramentas shell. |
| `packages/shell/shell/src/types.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [238L] Define os contratos ShellExecRequest (L61-L104), ShellExecSpec (L111-L137), ShellRunResult (L140-L165), ShellProcess (L188-L220) e ShellExecution (L226-L238). |
| `packages/shell/shell/tests/render.spec.ts` | teste | `packages/coding-agent/src/core/tools/renderers/bash.ts` | [36L] Testes do contrato de parsing parseExitStatus com marcadores. |
| `packages/shell/shell/tests/service.spec.ts` | teste | `packages/coding-agent/src/core/tools/bash.ts` | [89L] Testes do serviço abstrato ShellExecutor e unicidade no Cordis. |
| `packages/shell/tool-bash-persistent/src/index.ts` | codigo | `packages/coding-agent/src/core/bash-executor.ts` | [488L] Implementa ferramenta bash persistente com PTY por agente em persistentShells (L225-L299), executeCommand (L301-L394) e registerPersistentBash (L401-L442). |
| `packages/shell/tool-bash-persistent/tests/loader-composition.spec.ts` | teste | `packages/coding-agent/src/core/bash-executor.ts` | [204L] Testes de composição via Loader do bash persistente. |
| `packages/shell/tool-bash-persistent/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/bash-executor.ts` | [785L] Testes do bash persistente: descarte, abort e validação de config. |
| `packages/shell/tool-bash/src/background.ts` | codigo | `packages/coding-agent/src/extensions/run/index.ts` | [144L] Adapta handles de processo para ctx.jobs via processOutcome (L54-L65), processSources (L77-L86), ringDelta (L96-L101) e processJob (L110-L144). |
| `packages/shell/tool-bash/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [602L] Registra a ferramenta bash em apply (L247-L602) com validação, escalonamento sandbox, modo background e promoção por timeout. |
| `packages/shell/tool-bash/src/render.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [126L] Formata saídas para o modelo em renderResult (L28-L66), renderPromoted (L77-L82) e renderJobRead (L97-L118). |
| `packages/shell/tool-bash/tests/background-start.spec.ts` | teste | `packages/coding-agent/src/extensions/run/index.ts` | [123L] Testes de posse e cancelamento em processJob e processSources. |
| `packages/shell/tool-bash/tests/background.spec.ts` | teste | `packages/coding-agent/src/extensions/run/index.ts` | [553L] Testes de streaming em background e promoção por timeout. |
| `packages/shell/tool-bash/tests/integration.spec.ts` | teste | `packages/coding-agent/src/core/tools/bash.ts` | [284L] Testes de integração do bash tool no agent loop. |
| `packages/shell/tool-bash/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/tools/bash.ts` | [1615L] Testes completos da ferramenta bash, sandbox, apresentação e workdir. |
| `packages/shell/tool-pwsh-persistent/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/powershell.ts` | [500L] Tool pwsh persistente sobre PTY (persistentShells L328, executeCommand L391, registerPersistentPwsh L411) serializando comandos via Invoke-Expression. |
| `packages/shell/tool-pwsh-persistent/tests/loader-composition.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [275L] Teste de composição Cordis com pwsh persistente e timeline. |
| `packages/shell/tool-pwsh-persistent/tests/readiness-timeline.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [136L] Testes unitários de replayPromptEvidence e ReadinessTimeline. |
| `packages/shell/tool-pwsh-persistent/tests/readiness-timeline.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [354L] Helper ReadinessTimeline de tráfego PTY para depurar falhas de prompt. |
| `packages/shell/tool-pwsh-persistent/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [859L] Testes do pwsh persistente com stub PTY e scrollback. |
| `packages/shell/tool-pwsh/src/background.ts` | codigo | `packages/coding-agent/src/extensions/run/shell.ts` | [147L] Adapta ShellProcess ao registro ctx.jobs via processOutcome (L56), processSources (L79), ringDelta (L98) e processJob (L112). |
| `packages/shell/tool-pwsh/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/powershell.ts` | [660L] Plugin Cordis tool-pwsh (apply L256) registrando ferramenta pwsh com waitOnJob (L355), escalonamento sandbox e renderização UI. |
| `packages/shell/tool-pwsh/src/render.ts` | codigo | `packages/coding-agent/src/core/tools/bash.ts` | [139L] Renderiza stdout/stderr, truncamento e marcadores sandbox/exit via renderPwshResult (L49), renderPwshPromoted (L98) e renderPwshJobRead (L118). |
| `packages/shell/tool-pwsh/tests/background-start.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [123L] Testes unitários de processJob e cancelamento durante spawn. |
| `packages/shell/tool-pwsh/tests/background.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [629L] Testes de streaming em background e promoção por timeout. |
| `packages/shell/tool-pwsh/tests/fixtures/loader/driver.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [73L] Driver CLI de smoke test para tool-pwsh via boot. |
| `packages/shell/tool-pwsh/tests/integration.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [165L] Testes de integração com executor pwsh-local e job\_output. |
| `packages/shell/tool-pwsh/tests/loader.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [80L] Teste smoke de composição real Cordis para tool-pwsh. |
| `packages/shell/tool-pwsh/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/tools/powershell.ts` | [1354L] Testes de contrato, sandbox, jobs e apresentação UI do pwsh. |
