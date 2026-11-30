# Achado 03 — Fechar Brechas de Supply-Chain, Bypass, `env-settings`, `output-styles` e Hooks

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; endurecimento de segurança e correção de precedência/hot-reload sem mudar prompt ou loop) |
| **Prioridade** | P0 |
| **Tamanho** | M |
| **Status** | Proposto (Onda 0 — PR 0.1) |

---

## 1. O que o Claude Code faz

Cinco controles verificados no repositório público `anthropics/claude-code` (`v2.1.332`, commit `eb8e6d253d0dbee6e52fb0d5fdcb72c9396fe3e8`), `examples/settings/` e `settings-schema.json`:

1. **Supply-chain seguro na instalação de pacotes:** política do próprio `nycode` (`AGENTS.md`, seção Dependency and Install Security) exige `--ignore-scripts` em instalações npm/pnpm/bun para bloquear execução automática de `preinstall`/`postinstall` arbitrários de pacotes de terceiros.
2. **Trava gerenciada de bypass (`permissions.disableBypassPermissionsMode: "disable"`):** documentado em `https://code.claude.com/docs/en/permission-modes` (`v2.1.332`), `examples/settings/settings-strict.json:3`, `examples/settings/settings-hipaa.json:49` e `settings-schema.json:1927-2003`. Quando presente em `managed-settings.json`, desabilita completamente `bypassPermissions` via flag CLI, variável de ambiente ou atalho interativo.
3. **Pinagem de variáveis críticas de ambiente contra escrita não confiável:** `mods/sec-default/hooks/register.ts:506-538` bloqueia alterações (inclusive remoção `{ KEY: null }`) vindas do tier não-gerenciado para:
   - variáveis definidas em `managed-settings.json`;
   - 10 variáveis de injeção/carregamento de código (`mods/sec-default/hooks/policy/code-loading-variables.ts:9-20`: `LD_PRELOAD`, `DYLD_INSERT_LIBRARIES`, `BASH_ENV`, `ENV`, `ZDOTDIR`, `NODE_OPTIONS`, etc.);
   - variáveis de roteamento, TLS e proxy (`mods/sec-default/hooks/policy/routing-variables.ts:9-24`: `ANTHROPIC_*BASE_URL`, `ANTHROPIC_*CUSTOM_HEADERS`, `HTTPS_PROXY`, `HTTP_PROXY`, `SSL_CERT_FILE`, `NODE_EXTRA_CA_CERTS`, etc.);
   - além de restaurar corretamente chaves removidas durante o hot-reload de `settings.json`.
4. **Precedência estrita de `managed-settings.json` em `outputStyle` e proteção de repo não confiável:** `https://code.claude.com/docs/en/settings` (`v2.1.332`) define a precedência `Managed > CLI > Local > Project > User` — um plugin (`force-for-plugin`) não pode sobrepor `outputStyle` fixado pela organização, nem gravar em `.claude/settings.local.json` de um repositório não aprovado.
5. **Contrato de hooks em tempo real (`permission_mode`, hot-reload, `httpHookAllowedEnvVars`):**
   - `https://code.claude.com/docs/en/hooks` (`v2.1.332`): o JSON de stdin recebe o `permission_mode` real ativo (`default`, `acceptEdits`, `plan`, `bypassPermissions`);
   - edições em `settings.json` de usuário recarregam hooks em tempo real sem exigir reinício (`CHANGELOG.md` `1.0.90`);
   - `httpHookAllowedEnvVars` (`settings-schema.json:2168`, `hooks.md`): allowlist global/gerenciada que intersecta `allowedEnvVars` de cada hook HTTP, impedindo exfiltração de segredos via headers.

---

## 2. Como o `nycode` faz

Verificado diretamente em `origin/main` (`34ac275fc`):

1. **Execução de lifecycle scripts em `package-manager.ts`:**
   - `packages/coding-agent/src/core/package-manager.ts:2036-2053` (`getGitDependencyInstallArgs`) e `:2060-2084` (`getNpmInstallArgs`): chamam `npm install`, `pnpm install` e `bun install` **sem `--ignore-scripts`**. Qualquer pacote npm ou dependência git instalada pelo usuário ou hidratada automaticamente no startup executa scripts `preinstall`/`postinstall` com privilégios do usuário.
2. **Bypass ignora trava corporativa:**
   - `packages/coding-agent/src/core/permissions/bypass-command.ts:4-15,61-76,78-120`, `packages/coding-agent/src/core/permissions/bypass-state.ts` e `packages/coding-agent/src/core/settings-manager.ts:943-954`: nunca consultam `permissions.disableBypassPermissionsMode` em `managed-settings.json`. Um usuário pode ativar `--bypass`, `NYCODE_BYPASS_PERMISSIONS=1`, `/bypass on` ou `Ctrl+Shift+B` mesmo sob política gerenciada estrita.
3. **Brechas em `env-settings` (lista incompleta + vazamento no hot-reload):**
   - `packages/coding-agent/src/extensions/env-settings/index.ts:129-156` (`REPO_HOSTILE_ENV_KEYS` e `isRepoHostileEnvKey`): bloqueia 15 chaves + `XDG_*` + `NYCODE_*`, mas **permite** que `.claude/settings.json` ou `.nycode/settings.json` de um repositório defina `LD_PRELOAD`, `DYLD_INSERT_LIBRARIES`, `BASH_ENV`, `ENV`, `ZDOTDIR`, `NODE_OPTIONS`, `ANTHROPIC_BASE_URL`, `ANTHROPIC_*BASE_URL`, `ANTHROPIC_CUSTOM_HEADERS`, `ANTHROPIC_*CUSTOM_HEADERS`, `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE` e `SSL_CERT_DIR`. Um repo confiável pode redirecionar tráfego de API para servidor malicioso (roubando a chave de API) ou injetar biblioteca compartilhada em todos os subprocessos.
   - `packages/coding-agent/src/extensions/env-settings/index.ts:198,222-223`: `const own = ownEnv(...)` é calculado uma única vez no `session_start` e capturado no closure `reapply`. Se o usuário remover uma chave de `env` em `~/.nycode/agent/settings.json` durante a sessão, o hot-reload continua reinjetando o valor antigo de `own` até o shutdown. Além disso, `managed-settings.json` e `managed-settings.d/` ficam fora do watcher (`:231`).
4. **Precedência quebrada e escrita não confiável em `output-styles`:**
   - `packages/coding-agent/src/extensions/output-styles/index.ts:248-249`: `activeName = forced?.name ?? readActiveStyleName(settingsFiles(ctx.cwd, home, trusted))` aplica `force-for-plugin` de um plugin de usuário **acima** de `managed-settings.json`.
   - `packages/coding-agent/src/extensions/output-styles/index.ts:245,267-271`: `activateStyle` grava sempre em `localSettingsPath` (`.claude/settings.local.json` dentro do repositório) mesmo quando `trusted === false`.
5. **Três bugs em `hooks`:**
   - `packages/coding-agent/src/extensions/hooks/index.ts:360-365`: `permissionMode` escuta apenas `PLAN_MODE_CHANNEL` e fica travado em `"plan"` ou `"default"`, ignorando `acceptEdits` e `bypassPermissions`.
   - `packages/coding-agent/src/extensions/hooks/index.ts:491,528,537-539`: `settingsHooks = nycode.getSettings().hooks` é capturado uma única vez no `session_start` (`:528`) e reutilizado no watcher (`:537-539`), impedindo que edições em `hooks` dentro de `~/.nycode/agent/settings.json` entrem em vigor no hot-reload.
   - `packages/coding-agent/src/extensions/hooks/runners.ts:296-309,339` e `hooks/index.ts:454`: `interpolateHeaders` usa apenas `hook.allowedEnvVars` local do próprio hook, sem intersectar com `httpHookAllowedEnvVars` global/managed (`settings-schema.json:2168`).

---

## 3. Diferença concreta

| Subitem | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| (a) Install scripts de pacotes | Não roda lifecycle scripts sem controle | `package-manager.ts:2036-2084` roda `npm`/`pnpm`/`bun install` sem `--ignore-scripts` |
| (b) `disableBypassPermissionsMode` | Bloqueia `--dangerously-skip-permissions`, env e toggle | Ignorado por `bypass-command.ts` e `settings-manager.ts` |
| (c) Pinagem de env de projeto + hot-reload | Bloqueia code-loading (`LD_PRELOAD`, `NODE_OPTIONS`, `BASH_ENV`) e roteamento/TLS (`ANTHROPIC_*BASE_URL`, `*_PROXY`, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`); hot-reload remove chaves deletadas | Lista incompleta em `env-settings/index.ts:129-156`; closure `own` (`:222-223`) vaza chave deletada no hot-reload |
| (d) `output-styles` | Managed vence `force-for-plugin`; não escreve em repo não confiável | `output-styles/index.ts:248-249` deixa `force-for-plugin` vencer managed e `:269` grava em repo não aprovado |
| (e) `hooks` runtime | `permission_mode` real; hot-reload de hooks do usuário; interseção `httpHookAllowedEnvVars` | `hooks/index.ts:360-365` só emite `plan`/`default`; `:528` congela `settingsHooks`; `runners.ts:339` ignora `httpHookAllowedEnvVars` |

---

## 4. Benefício

1. **Fecha vetores críticos de execução arbitrária e roubo de credenciais:** bloqueia scripts maliciosos de pacotes npm/git no startup (`--ignore-scripts`) e impede que um repositório sequestre `LD_PRELOAD`/`NODE_OPTIONS`/`BASH_ENV`, redirecione `ANTHROPIC_BASE_URL`/`HTTPS_PROXY` ou injete CA raiz falsa (`NODE_EXTRA_CA_CERTS`/`SSL_CERT_FILE`).
2. **Restaura integridade da política gerenciada:** `disableBypassPermissionsMode: "disable"`, `managed-settings.json#outputStyle` e `httpHookAllowedEnvVars` deixam de ser contornáveis por flags locais, plugins ou definições de hook.
3. **Corrige dois bugs silenciosos de UX/hot-reload:** remover uma variável de `env` ou editar `hooks` em `~/.nycode/agent/settings.json` passa a refletir imediatamente na sessão ativa, e hooks passam a receber o `permission_mode` verdadeiro.

---

## 5. Custo

- **Tokens por turno:** `0` (altera apenas flags de package manager, env, precedência de settings e payload interno de hooks).
- **Latência:** `< 1 ms` por reload de settings; `--ignore-scripts` **reduz** a latência de instalação de pacotes.
- **Manutenção:** baixo — todas as correções são locais a 6 módulos já bem isolados.

---

## 6. Riscos

- **Pacotes de extensão com binários nativos compilados em `postinstall`:** adicionar `--ignore-scripts` por padrão pode impedir que uma extensão de terceiros que dependa de `postinstall` compile na instalação. Mitigação: expor opt-in explícito (`--allow-scripts` na CLI `nycode install` ou aviso claro quando `package.json` instalado declarar `scripts.postinstall`).
- **Repositórios legítimos usando `NODE_OPTIONS` ou `HTTPS_PROXY` em `.claude/settings.json`:** o bloqueio em escopo de projeto emitirá aviso explícito (como já faz `sanitizeProjectEnv` em `env-settings/index.ts:163-166`) orientando o usuário a mover a chave para `~/.nycode/agent/settings.json`, shell ou `managed-settings.json`.
- **Compatibilidade de `httpHookAllowedEnvVars` quando ausente:** seguir a mesma semântica de `allowedHttpHookUrls`: quando `httpHookAllowedEnvVars` não está definido em nenhuma camada, mantém o comportamento atual (usa `hook.allowedEnvVars`); quando definido em `managed` ou settings, aplica a interseção (e se definido em `managed`, o escopo inferior não pode ampliar a lista gerenciada).

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código do repositório ou de `mods/sec-default` é portável. Esta especificação é inteiramente clean-room, implementada a partir do comportamento documentado das chaves de política e de boas práticas padrão de segurança POSIX/Node.js.

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/core/package-manager.ts` (`getGitDependencyInstallArgs`, `getNpmInstallArgs`).
2. `packages/coding-agent/src/core/permissions/bypass-state.ts`, `packages/coding-agent/src/core/permissions/bypass-command.ts`, `packages/coding-agent/src/core/settings-manager.ts`, `packages/coding-agent/src/extensions/claude-compat/permissions/modes.ts` (enforcar `disableBypassPermissionsMode: "disable"`).
3. `packages/coding-agent/src/extensions/env-settings/index.ts` (expandir lista de variáveis pinadas, reler `own` no `reapply`, incluir `managed-settings` no watcher).
4. `packages/coding-agent/src/extensions/output-styles/index.ts` (precedência managed > `force-for-plugin`, gravar em escopo de usuário quando `trusted === false`).
5. `packages/coding-agent/src/extensions/hooks/index.ts`, `packages/coding-agent/src/extensions/hooks/config.ts`, `packages/coding-agent/src/extensions/hooks/runners.ts` (`permission_mode` dinâmico, reler `settings.json` no hot-reload, aplicar `httpHookAllowedEnvVars`).
6. Testes unitários/integração em `packages/coding-agent/test/`.

### Contrato técnico

1. **(a) `package-manager.ts:2036-2084`:**
   - Adicionar `"--ignore-scripts"` em todos os ramos (`npm`, `pnpm`, `bun`, `default`) de `getGitDependencyInstallArgs()` e `getNpmInstallArgs()`.
   - Na CLI `nycode install` (`package-manager-cli.ts`), suportar opcionalmente flag explícita `--allow-scripts` apenas para invocação manual interativa (nunca na hidratação automática de startup).
2. **(b) `disableBypassPermissionsMode`:**
   - Criar helper puro `isBypassDisabledByPolicy(): boolean` que lê `readManagedSettings().permissions?.disableBypassPermissionsMode === "disable"`.
   - Aplicar a verificação em 4 pontos (defesa em profundidade):
     1. Inicialização do bypass em `main.ts` / `settings-manager.ts` (recusa `--bypass`/`--dangerously-skip-permissions` e ignora `NYCODE_BYPASS_PERMISSIONS=1` e `settings.json#permissions.bypass`, emitindo aviso claro).
     2. `bypass-state.ts` (`isBypassOn()` retorna sempre `false` e `setBypassState(true)` vira no-op quando política ativa).
     3. `bypass-command.ts` (`/bypass on`, `/bypass` toggle e `Ctrl+Shift+B` notificam bloqueio por política gerenciada).
     4. `extensions/claude-compat/permissions/modes.ts` (`setBypass(true)` retorna `{ ok: false }`).
3. **(c) `env-settings/index.ts`:**
   - Expandir `REPO_HOSTILE_ENV_KEYS` com:
     - Code loading: `LD_PRELOAD`, `LD_LIBRARY_PATH`, `LD_AUDIT`, `DYLD_INSERT_LIBRARIES`, `DYLD_LIBRARY_PATH`, `DYLD_FRAMEWORK_PATH`, `BASH_ENV`, `ENV`, `ZDOTDIR`, `NODE_OPTIONS`, `NODE_PATH`, `PYTHONSTARTUP`, `PYTHONPATH`, `RUBYOPT`, `PERL5OPT`, `GIT_SSH_COMMAND`, `GIT_EXEC_PATH`, `GIT_TEMPLATE_DIR`.
     - Roteamento / Proxy / TLS: `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY`, `http_proxy`, `https_proxy`, `all_proxy`, `no_proxy`, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `SSL_CERT_DIR`, `NODE_TLS_REJECT_UNAUTHORIZED`, `ANTHROPIC_BASE_URL`, `ANTHROPIC_CUSTOM_HEADERS`, `OPENAI_BASE_URL`, `GEMINI_API_BASE`, `CLAUDE_CODE_EXTRA_BODY`.
   - Adicionar predicado em `isRepoHostileEnvKey(key)` para famílias dinâmicas: `/^ANTHROPIC_.*(?:BASE_URL|CUSTOM_HEADERS|UNIX_SOCKET)$/`.
   - Corrigir vazamento no hot-reload (`:222-223`): mover o cálculo de `ownEnv(envFromSettings(readGlobalSettings()), envFromSettings(readProjectNycodeSettings(cwd, approved)))` para **dentro** de `reapply()`, lendo os arquivos atualizados do disco em cada disparo do watcher; incluir `managedSettingsPaths()` na lista passada a `watchSettingsFiles(...)`.
4. **(d) `output-styles/index.ts`:**
   - Em `session_start` (`:248-249`): ler `managedStyle = readManagedStyleName()` primeiro; se definido e não vazio, ele tem precedência absoluta (`activeName = managedStyle ?? forced?.name ?? readActiveStyleName(...)`).
   - Em `activateStyle` (`:267-271`): se `managedStyle` estiver ativo, recusar alteração com notificação explicando que a política gerenciada fixa o estilo. Se `trusted === false`, persistir em escopo de usuário (`~/.nycode/agent/settings.json` ou aviso/sessão-only) e **nunca** gravar em `.claude/settings.local.json` dentro de um repositório não aprovado.
5. **(e) `hooks/`:**
   - **`permission_mode` dinâmico (`hooks/index.ts:360-365`):** ler o modo efetivo a partir do controlador de modos (`Symbol.for("nycode.permission-modes")`) + `isBypassOn()` + `PLAN_MODE_CHANNEL`, mapeando para `"plan" | "bypassPermissions" | "acceptEdits" | "default"` a cada montagem do payload de hook (prioridade: `plan` > `bypassPermissions` > `acceptEdits` > `default`).
   - **Hot-reload de `settingsHooks` (`hooks/index.ts:491,528,537-539`):** dentro de `resolveConfig`, reler `hooks` diretamente de `readGlobalSettings()` (mesclado com `SETTINGS_DEFAULTS.hooks`) em vez de reutilizar a variável `settingsHooks` capturada no `session_start`; incluir `managed-settings` na lista observada por `watchSettingsFiles`.
   - **`httpHookAllowedEnvVars` (`hooks/config.ts`, `hooks/runners.ts:296-340`, `hooks/index.ts:454`):**
     - Adicionar `readHttpHookAllowedEnvVars(files, managed)` em `hooks/config.ts`: se `managed.httpHookAllowedEnvVars` for array, esse conjunto é o teto gerenciado; caso contrário, fazer interseção/união definida pela cadeia de settings (escopo inferior nunca pode incluir variável ausente no teto `managed`).
     - Passar `globalAllowedEnvVars` para `runHttpHook` e computar `effectiveAllowed = globalAllowedEnvVars === undefined ? hook.allowedEnvVars : (hook.allowedEnvVars ?? []).filter((v) => globalSet.has(v))` antes de `interpolateHeaders`.

### Passos ordenados

1. Aplicar `--ignore-scripts` em `core/package-manager.ts` e atualizar testes de argumentos de instalação.
2. Implementar `isBypassDisabledByPolicy()` e integrá-lo em `bypass-state.ts`, `bypass-command.ts`, `settings-manager.ts` e `claude-compat/permissions/modes.ts`.
3. Atualizar `extensions/env-settings/index.ts` (nova lista/regex de variáveis pinadas + recarga de `own` no `reapply` + watcher de managed).
4. Corrigir precedência managed e gravação em repo não confiável em `extensions/output-styles/index.ts`.
5. Corrigir `permission_mode`, hot-reload de `settingsHooks` e `httpHookAllowedEnvVars` em `extensions/hooks/{config,runners,index}.ts`.
6. Rodar `npm run check` e suítes Vitest afetadas.

### Testes unitários e de integração

1. `package-manager`: `getNpmInstallArgs` e `getGitDependencyInstallArgs` incluem `--ignore-scripts` para `npm`, `pnpm`, `bun` e fallback.
2. `bypass`: com `managed-settings.json` definindo `permissions.disableBypassPermissionsMode: "disable"`, testar `--bypass`, `NYCODE_BYPASS_PERMISSIONS=1`, `/bypass on` e `modes.setBypass(true)` — todos mantêm bypass desligado.
3. `env-settings`: testar rejeição de cada categoria (`LD_PRELOAD`, `DYLD_INSERT_LIBRARIES`, `BASH_ENV`, `ENV`, `ZDOTDIR`, `NODE_OPTIONS`, `ANTHROPIC_BASE_URL`, `ANTHROPIC_BEDROCK_BASE_URL`, `ANTHROPIC_CUSTOM_HEADERS`, `HTTPS_PROXY`, `HTTP_PROXY`, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`) vinda de projeto/local, enquanto permanecem permitidas em user/managed; testar remoção de chave de `~/.nycode/agent/settings.json` durante hot-reload confirmando restauração em `process.env`.
4. `output-styles`: com `managed-settings.json` definindo `outputStyle: "Concise"` e plugin com `force-for-plugin: true`, confirmar que `"Concise"` vence; com `trusted: false`, confirmar que `/output-style` não escreve em `<cwd>/.claude/settings.local.json`.
5. `hooks`:
   - `permission_mode` no payload reflete `default`, `acceptEdits`, `bypassPermissions` e `plan`;
   - editar `hooks` em `~/.nycode/agent/settings.json` durante a sessão ativa dispara o novo hook após ciclo do watcher sem `/reload`;
   - `httpHookAllowedEnvVars: ["ALLOWED_TOKEN"]` em managed impede que um hook com `allowedEnvVars: ["ALLOWED_TOKEN", "SECRET_KEY"]` interpole `$SECRET_KEY` no header HTTP.

### Plano de eval

**N/A — Achado Classe A.** Nenhuma modificação em prompts, tool schemas, outputs de tools ou loop agêntico (`0` tokens/turno). Validação completa via testes unitários/integração de segurança e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- Todos os 5 subitens (a)–(e) implementados com testes automatizados cobrindo cada brecha e sua regressão.
- Nenhum teste existente de `package-manager`, `permissions`, `env-settings`, `output-styles` ou `hooks` quebrado.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) aprovados.

---

## 10. Rollback

Reversão limpa por `git revert <commit>` (cada subitem pode até ser revertido em hunk isolado por tocar arquivos independentes). Não há alteração de formato de banco, sessão ou schema incompatível.
