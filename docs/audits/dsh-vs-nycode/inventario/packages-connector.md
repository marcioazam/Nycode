# Inventário `dsh`: `packages-connector`

Total: **78** arquivos (10781 linhas; `codigo`: 42, `teste`: 36, `gerado`: 0; `sem equivalente`: 78).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/connector/cli-account/src/context.ts` | codigo | `sem equivalente` | [70L] Gera e registra instruções de caminho absoluto da CLI no runtime context em sintaxe POSIX ou PowerShell (`cliPathContextText`L30-44,`registerCliPathContext` L60-70). |
| `packages/connector/cli-account/src/executor.ts` | codigo | `sem equivalente` | [248L] Executor de subprocessos com limite de 1 MiB stdout head, 4 KiB stderr tail, timeout configurável e dreno de pipes pós-saída (`CliCommandExecutor` L152-248). |
| `packages/connector/cli-account/src/index.ts` | codigo | `sem equivalente` | [110L] Serviço Cordis `CliAccounts`integrando contexto de CLI, runtime de conta serializado e UI da página Plugins (`CliAccounts.register` L62-109). |
| `packages/connector/cli-account/src/runtime.ts` | codigo | `sem equivalente` | [229L] Máquina de estados de operações de conta serializadas com redação de credenciais em erros e validação de URLs HTTPS confiáveis (`CliAccountRuntime` L59-229). |
| `packages/connector/cli-account/src/text.ts` | codigo | `sem equivalente` | [18L] Construtor de textos multi-idioma parametrizados por dicionário para apresentadores da página Plugins (`accountText` L11-18). |
| `packages/connector/cli-account/src/types.ts` | codigo | `sem equivalente` | [164L] Contratos CliOperationControl (L49-L80), CliAccountRegistration (L87-L143) e CliAccountHandle (L146-L164) para contas CLI na página de Plugins. |
| `packages/connector/cli-account/tests/context.spec.ts` | teste | `sem equivalente` | [78L] Testes de cliPathContextText e registerCliPathContext no prompt de sistema. |
| `packages/connector/cli-account/tests/executor.spec.ts` | teste | `sem equivalente` | [267L] Testes de CliCommandExecutor cobrindo limites, drenagem e cancelamento. |
| `packages/connector/cli-account/tests/harness.ts` | teste | `sem equivalente` | [110L] Harness ScriptedProcess e ScriptedSubprocess para specs de cli-account. |
| `packages/connector/cli-account/tests/runtime.spec.ts` | teste | `sem equivalente` | [265L] Testes de CliAccountRuntime, filtro de URLs e redação de falhas. |
| `packages/connector/cli-account/tests/service.spec.ts` | teste | `sem equivalente` | [285L] Testes de ciclo de vida do serviço ctx.cliAccounts e Plugins page. |
| `packages/connector/cli-account/tests/text.spec.ts` | teste | `sem equivalente` | [17L] Testes de accountText para interpolação multilíngue de parâmetros. |
| `packages/connector/dingtalk/src/account.ts` | codigo | `sem equivalente` | [121L] Implementa performWith (L56-L120) executando check, signIn e signOut via dws CLI com perfil &lt;corp\_id&gt;:&lt;user\_id&gt;. |
| `packages/connector/dingtalk/src/index.ts` | codigo | `sem equivalente` | [100L] Registra DwsRelease, conta cliAccounts, SkillFilesystem assistido e prune inicial em apply (L69-L100). |
| `packages/connector/dingtalk/src/locales.ts` | codigo | `sem equivalente` | [319L] Dicionários de UI em 8 idiomas exportados em dictionaries (L319) para conta DingTalk. |
| `packages/connector/dingtalk/src/presentation.ts` | codigo | `sem equivalente` | [130L] Mapeia estado da conta e operações para UI via presentAccount (L87-L130) e operations (L22-L28). |
| `packages/connector/dingtalk/src/release.ts` | codigo | `sem equivalente` | [319L] DwsRelease (L93-L299) baixa, valida SHA-256/bytes, extrai e publica dws v1.0.64 e dws-skills.zip por perfil. |
| `packages/connector/dingtalk/src/types.ts` | codigo | `sem equivalente` | [29L] Tipos DingtalkAccountState (L9-L17), fases, comandos e DingtalkState (L29) sem credenciais. |
| `packages/connector/dingtalk/tests/account.spec.ts` | teste | `sem equivalente` | [267L] Testes de conta DingTalk com subprocesso dws e fetch simulados. |
| `packages/connector/dingtalk/tests/harness.ts` | teste | `sem equivalente` | [209L] Harness com DSH\_HOME temporário, binDir, skillsDir e ScriptedSubprocess. |
| `packages/connector/dingtalk/tests/plugin.spec.ts` | teste | `sem equivalente` | [137L] Testes de plugin DingTalk cobrindo skill root, cache por perfil e Config. |
| `packages/connector/dingtalk/tests/presentation.spec.ts` | teste | `sem equivalente` | [127L] Testes do apresentador DingTalk em múltiplos estados e idiomas. |
| `packages/connector/dingtalk/tests/release.spec.ts` | teste | `sem equivalente` | [564L] Testes de DwsRelease cobrindo verificação SHA-256, zip-slip, rename e prune. |
| `packages/connector/dingtalk/tests/skills.spec.ts` | teste | `sem equivalente` | [43L] Testes garantindo índice dos 16 guias e limite de 8192 chars. |
| `packages/connector/feishu/src/account.ts` | codigo | `sem equivalente` | [119L] Orquestra linkApp, signIn NDJSON, check e signOut sobre lark-cli em perform (L37-L54). |
| `packages/connector/feishu/src/cli.ts` | codigo | `sem equivalente` | [48L] Resolve binário lark-cli em @larksuite/cli via resolveCliExecutable (L25-L33) e parseia JSON em parseJson (L42-L48). |
| `packages/connector/feishu/src/index.ts` | codigo | `sem equivalente` | [62L] Plugin Feishu registra conta lark-cli em cliAccounts e FeishuSkillProvider em apply (L46-L62). |
| `packages/connector/feishu/src/locales.ts` | codigo | `sem equivalente` | [367L] Dicionários em 8 idiomas exportados em dictionaries (L367) para conta e fluxo de app Feishu. |
| `packages/connector/feishu/src/presentation.ts` | codigo | `sem equivalente` | [144L] Apresenta etapas link-app, sign-in e app vinculado na Plugins page via presentAccount (L105-L144). |
| `packages/connector/feishu/src/skills.ts` | codigo | `sem equivalente` | [51L] FeishuSkillProvider (L15-L51) lê frontmatter do SKILL.md e expõe resourceBase opaco para lark-cli skills read. |
| `packages/connector/feishu/src/types.ts` | codigo | `sem equivalente` | [25L] Tipos FeishuAppId (L8), FeishuAccountState (L10-L14), operações e comandos do conector Feishu. |
| `packages/connector/feishu/tests/account.spec.ts` | teste | `sem equivalente` | [224L] Testes das operações link-app, sign-in, check e sign-out via lark-cli simulado. |
| `packages/connector/feishu/tests/cli.spec.ts` | teste | `sem equivalente` | [37L] Testes unitários de executableFileName, resolveCliExecutable e parseJson. |
| `packages/connector/feishu/tests/harness.ts` | teste | `sem equivalente` | [154L] Harness de testes Feishu com ScriptedSubprocess e registro de conta simulado. |
| `packages/connector/feishu/tests/plugin.spec.ts` | teste | `sem equivalente` | [91L] Testes do plugin Feishu validando skill opaca, runtime context e descarte. |
| `packages/connector/feishu/tests/presentation.spec.ts` | teste | `sem equivalente` | [149L] Testes do apresentador Feishu para vinculação de app e login. |
| `packages/connector/feishu/tests/skills.spec.ts` | teste | `sem equivalente` | [70L] Testes verificando 28 guias lark-cli, limite de 8192 chars e frontmatter. |
| `packages/connector/linear/src/index.ts` | codigo | `sem equivalente` | [67L] Registra servidor MCP HTTP Streamable da Linear, seção GUIDANCE no prompt e conta mcpAccounts em apply (L50-L66). |
| `packages/connector/linear/src/locales.ts` | codigo | `sem equivalente` | [167L] Exporta COPY (L8-L167) com textos de conta OAuth da Linear em 8 idiomas. |
| `packages/connector/linear/tests/plugin.spec.ts` | teste | `sem equivalente` | [145L] Testes do plugin Linear cobrindo OAuth, toolLoading e conflitos de nome. |
| `packages/connector/notion/src/index.ts` | codigo | `sem equivalente` | [65L] Registra servidor MCP HTTP Streamable do Notion, seção GUIDANCE no prompt e conta mcpAccounts em apply (L49-L65). |
| `packages/connector/notion/src/locales.ts` | codigo | `sem equivalente` | [167L] Exporta COPY (L8-L167) com textos de conta OAuth do Notion em 8 idiomas. |
| `packages/connector/notion/tests/plugin.spec.ts` | teste | `sem equivalente` | [139L] Testes do plugin Notion cobrindo OAuth, toolLoading e Plugins page. |
| `packages/connector/tencent-docs/src/index.ts` | codigo | `sem equivalente` | [68L] Registra servidor MCP HTTP Streamable do Tencent Docs, seção GUIDANCE e conta mcpAccounts em apply (L51-L67). |
| `packages/connector/tencent-docs/src/locales.ts` | codigo | `sem equivalente` | [167L] Exporta COPY (L8-L167) com textos de conta OAuth do Tencent Docs em 8 idiomas. |
| `packages/connector/tencent-docs/tests/plugin.spec.ts` | teste | `sem equivalente` | [139L] Testes do plugin Tencent Docs cobrindo OAuth, toolLoading e Plugins page. |
| `packages/connector/tencent-meeting/src/account.ts` | codigo | `sem equivalente` | [88L] Implementa readStatus (L26-L32) em texto plano e performWith (L41-L53) para check, signIn e signOut via tmeet CLI. |
| `packages/connector/tencent-meeting/src/directory.ts` | codigo | `sem equivalente` | [61L] Mapeia binários em PLATFORM\_EXECUTABLES (L20-L26) e valida X\_OK em resolveCliExecutable (L51-L61) para @tencentcloud/tmeet. |
| `packages/connector/tencent-meeting/src/index.ts` | codigo | `sem equivalente` | [68L] Conecta resolveCliExecutable, upstreamSkills e cliAccounts com watch reativo em apply (L47-L67). |
| `packages/connector/tencent-meeting/src/locales.ts` | codigo | `sem equivalente` | [287L] Dicionários em 8 idiomas exportados em dictionaries (L287) para Tencent Meeting e status do guia. |
| `packages/connector/tencent-meeting/src/presentation.ts` | codigo | `sem equivalente` | [122L] Apresentador UI do Tencent Meeting (`operations`L24,`copy`L37,`skillsNotes`L52,`presentAccount` L88) exibindo status, links OAuth e falhas de guia. |
| `packages/connector/tencent-meeting/src/skills.ts` | codigo | `sem equivalente` | [21L] Define a skill de entrada `ENTRY`(L7) e o pin`TMEET_SKILLS`(L13-21) do repositório`TencentCloud/tencentmeeting-cli`. |
| `packages/connector/tencent-meeting/src/types.ts` | codigo | `sem equivalente` | [29L] Tipos do estado da conta e operações CLI (`TencentMeetingSignIn`L7-9,`TencentMeetingState` L27-29). |
| `packages/connector/tencent-meeting/tests/account.spec.ts` | teste | `sem equivalente` | [254L] Testes de integração de login, logout, cancelamento e download de guias. |
| `packages/connector/tencent-meeting/tests/directory.spec.ts` | teste | `sem equivalente` | [48L] Testes de resolução do executável `tmeet`por plataforma e`binDir`. |
| `packages/connector/tencent-meeting/tests/harness.ts` | teste | `sem equivalente` | [166L] Fixture de host Cordis com subprocesso simulado e registro de contas. |
| `packages/connector/tencent-meeting/tests/plugin.spec.ts` | teste | `sem equivalente` | [100L] Testes do ciclo de vida, catálogo de skills e contexto do plugin. |
| `packages/connector/tencent-meeting/tests/presentation.spec.ts` | teste | `sem equivalente` | [121L] Testes da apresentação multi-idioma da conta na página Plugins. |
| `packages/connector/tencent-meeting/tests/skills.spec.ts` | teste | `sem equivalente` | [38L] Testes do `SKILL.md` empacotado abaixo do limite do pruner. |
| `packages/connector/upstream-skills/src/archive.ts` | codigo | `sem equivalente` | [175L] Extrai e verifica tarballs GitHub com checagem de caminho/tamanho/SHA-256 (`readArchive`L30,`digestFiles`L93,`downloadSkillSet` L156). |
| `packages/connector/upstream-skills/src/index.ts` | codigo | `sem equivalente` | [252L] Serviço Cordis `UpstreamSkills`(L51-92) e provedor`UpstreamSkillProvider` (L98-238) baixando, publicando e podando pins de guias. |
| `packages/connector/upstream-skills/src/types.ts` | codigo | `sem equivalente` | [56L] Contratos de seleção, digest e handle de skills upstream (`UpstreamSkillSet`L18-23,`UpstreamSkillsHandle` L41-56). |
| `packages/connector/upstream-skills/tests/archive.spec.ts` | teste | `sem equivalente` | [82L] Testes de segurança de tarball, limite de bytes e digest SHA-256. |
| `packages/connector/upstream-skills/tests/harness.ts` | teste | `sem equivalente` | [125L] Gerador de tarballs gzip de teste e servidor HTTP loopback. |
| `packages/connector/upstream-skills/tests/service.spec.ts` | teste | `sem equivalente` | [483L] Testes do serviço `ctx.upstreamSkills`, retries, concorrência e poda por perfil. |
| `packages/connector/wecom/src/account.ts` | codigo | `sem equivalente` | [69L] Executa operações `check`e`connect`via`wecom-cli`com captura de link QR (`performWith`L28,`connect`L43,`check` L58). |
| `packages/connector/wecom/src/directory.ts` | codigo | `sem equivalente` | [43L] Resolve e valida permissão `X_OK`do binário`wecom-cli`por plataforma (`resolveCliExecutable` L35-43). |
| `packages/connector/wecom/src/index.ts` | codigo | `sem equivalente` | [66L] Plugin Cordis `wecom`registrando`upstreamSkills`,`cliAccounts`e observador reativo (`Config`L36,`apply` L47-65). |
| `packages/connector/wecom/src/locales.ts` | codigo | `sem equivalente` | [279L] Dicionários de UI do WeCom em 8 idiomas (`zh`L4-35,`dictionaries` L279). |
| `packages/connector/wecom/src/presentation.ts` | codigo | `sem equivalente` | [116L] Apresentador UI do WeCom (`operations`L23,`copy`L35,`presentAccount` L74-116) com estado do bot e guias. |
| `packages/connector/wecom/src/skills.ts` | codigo | `sem equivalente` | [18L] Exporta `ENTRY`(L7) e`WECOM_SKILLS`(L10-18) pinado no commit de`WecomTeam/wecom-cli`. |
| `packages/connector/wecom/src/types.ts` | codigo | `sem equivalente` | [25L] Tipos da visão de autorização e comandos WeCom (`WecomAccountState`L7-13,`WecomState` L25). |
| `packages/connector/wecom/tests/account.spec.ts` | teste | `sem equivalente` | [230L] Testes de autorização QR, status, cancelamento e download de guias. |
| `packages/connector/wecom/tests/directory.spec.ts` | teste | `sem equivalente` | [44L] Testes de localização do binário `@wecom/cli` e erro de permissão. |
| `packages/connector/wecom/tests/harness.ts` | teste | `sem equivalente` | [166L] Fixture de host Cordis com `wecom-cli` simulado e registro de páginas. |
| `packages/connector/wecom/tests/plugin.spec.ts` | teste | `sem equivalente` | [99L] Testes do plugin WeCom, skills, runtime context e descarte. |
| `packages/connector/wecom/tests/presentation.spec.ts` | teste | `sem equivalente` | [117L] Testes da apresentação multi-idioma da autorização WeCom na UI. |
| `packages/connector/wecom/tests/skills.spec.ts` | teste | `sem equivalente` | [42L] Testes do `SKILL.md` do WeCom e índice completo de sub-guias. |
