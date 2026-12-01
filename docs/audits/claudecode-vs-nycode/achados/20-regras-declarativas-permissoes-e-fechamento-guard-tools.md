# Achado 20 — Fechar 3 Brechas do Guard Nativo e Regras Declarativas `permissions.{allow,ask,deny}`

## 1. Metadados

- **Classe:** B (altera decisões de permissão em runtime para `bash`, `edit`/`write`, `powershell`, `find`, `ls`, `web_*`, `subagent`, `codemode`, `mcp__*` e `!cmd`; exige eval pareada contra falsos positivos e regressão de segurança)
- **Prioridade:** P0
- **Tamanho:** G
- **Onda / PR proposto:** Onda 2 — PR 2.1 ([plano-execucao.md](../plano-execucao.md))
- **Dependência:** PR 0.1 ([Achado 03](03-fechar-brechas-guard-bypass-e-env-pinning.md))
- **Base `nycode` verificada:** `origin/main` (`34ac275fc`)
- **Base Claude Code verificada:** `v2.1.332` (`eb8e6d25`), `settings-schema.json`, docs oficiais (`2026-11-29`)

---

## 2. O que o CC faz (com evidência)

O motor de permissões do Claude Code combina regras declarativas em camadas com avaliação estrita e cobertura uniforme de ferramentas (`https://code.claude.com/docs/en/permissions`, `https://code.claude.com/docs/en/permission-modes`, `settings-schema.json:5-30,1927-2003,2453`):

- **Ordem fixa de precedência (`permissions.md#precedence-among-rules-hooks-and-mods`):** `deny > ask > allow`, independentemente da especificidade da regra. Um `allow` específico nunca perfura um `deny` amplo, e hooks `PreToolUse` não sobrescrevem `deny`/`ask`.
- **Sintaxe unificada (`settings-schema.json:5-30`, `CHANGELOG.md` `2.1.166`, `2.1.178`):**
  - Cobre **30 ferramentas built-in** + `mcp__<server>` / `mcp__<server>__<tool>` nas formas `Tool`, `Tool(specifier)` (Bash prefix/glob com divisão de comandos compostos e remoção de wrappers, paths estilo gitignore `//`/`~/`/`/`/`./`, `WebFetch(domain:...)`, `Agent(...)`, `Skill(...)`) e **`Tool(param:value)`** (`2.1.178`, restrito a `deny`/`ask`, ex.: `Agent(model:opus)`).
- **Modos e flags (`cli-help/root.txt:150`, `settings-schema.json:1954-1990`, `2453`):**
  - `--permission-mode <mode>` e `permissions.defaultMode`: `default` (`manual`), `acceptEdits`, `plan`, **`dontAsk`** (nunca exibe prompt; libera apenas ações seguras do modo Manual + regras `allow`, negando o resto — ideal para CI), `bypassPermissions`, `auto`.
  - Fronteiras de diretório imunes a `bypassPermissions`: `permissions.blockWritesOutsideWorkingDirectories` (`2.1.314`) e `permissions.workingDirectoriesExclude` (TS SDK `0.3.329`, trata subcaminhos dentro do workspace como externos).
  - Governança enterprise: `allowManagedPermissionRulesOnly: true` (`examples/settings/settings-strict.json:12`, `settings-schema.json:2453`) descarta regras de usuário/projeto/local.
- **Hardening de arquivos sensíveis (`CHANGELOG.md` `2.1.113`, `2.1.160`, `2.1.326`):** proteção de `.npmrc`, `.yarnrc*`, `bunfig.toml`, `.bazelrc`, `.pre-commit-config.yaml`, `.devcontainer/`, `.zshenv`, `.zlogin`, `.bash_login`, `~/.config/git/`, `.credentials.json` e wrappers `env`/`sudo`/`watch`/`ionice`/`setsid` + `find -exec`/`-delete`.

---

## 3. Como o `nycode` faz

A leitura direta do código em `origin/main` (`34ac275fc`) revelou **três brechas concretas de segurança** no guard nativo e a desconexão do motor de regras:

1. **Brecha 1 — `checkBash` não aplica `readDenied`:**
   - O analisador de Bash (`checkBash` em `packages/coding-agent/src/core/permissions/guard/bash/rules.ts:134-216`, invocado por `core/permissions/guard/decide.ts:38`) checa `devBlocked` em redirecionamentos (`:160`), comandos destrutivos (`commandFindings`, `:163`) e indireções, mas **nunca chama `readDenied`** (definido em `core/permissions/guard/rules/read.ts:43-53`).
   - `readDenied` só é consultado em `core/permissions/guard/modes/decide.ts:75` dentro de `analyze(...)` para decidir se um comando entra na allowlist `readonly` do modo `default` — **nunca produz `"deny"`**.
   - Consequência: `bash("cat ~/.ssh/id_rsa")`, `bash("head .env")` e `bash("rg token ~/.aws/credentials")` passam silenciosamente tanto em **Plan mode** (`modes/decide.ts:54` retorna `undefined` quando `asks.length === 0`, e `plan-mode/utils.ts:249-253` aprova `cat`/`head`/`grep`/`rg`) quanto sob **`bypass` ON** (`modes/decide.ts:51` ignora todos os `ask`).
2. **Brecha 2 — `rules/edit.ts` nunca retorna `"deny"`:**
   - Em `packages/coding-agent/src/core/permissions/guard/rules/edit.ts:28-55`, a função `sensitiveFile()` retorna **exclusivamente `"ask"`** em todas as branches (`:31`, `:33`, `:36`, `:42`). A verificação `hits.some(([level]) => level === "deny")` na linha `:55` é código morto.
   - Consequência: sob `bypass` ON, `edit` ou `write` em `~/.ssh/*`, `~/.nycode/agent/settings.json`, `~/.nycode/agent/auth.json`, `~/.nycode/agent/local.env`, `~/.nycode/agent/mcp-auth.json`, `.env`, `*.pem`/`id_rsa` e `~/.bashrc`/`~/.zshrc` executa sem confirmação nem bloqueio.
3. **Brecha 3 — Ferramentas e `!cmd` fora de `GUARDED_TOOLS`:**
   - `packages/coding-agent/src/core/permissions/gate.ts:12` limita o gate a `GUARDED_TOOLS = new Set(["Bash", "run", "Edit", "Write", "Read", "Grep"])`.
   - Ficam **100% fora do gate nativo**: `powershell` (sem nenhuma proteção no Windows), `find`, `ls`, `web_fetch`, `web_search`, `subagent`, `codemode` (o bloco JS de topo, embora chamadas `tools.*` internas passem depois pelo gate) e `mcp__*`.
   - Além disso, `!cmd` / `!!cmd` (`user_bash`) dispara apenas hooks `PreToolUse` em `packages/coding-agent/src/extensions/hooks/bridge/tool-events.ts:206-229` e **pula `gateToolCall` completamente**.
4. **Parser de regras desconectado de settings e modos incompletos:**
   - `packages/coding-agent/src/extensions/_shared/rules/{bash-rules,path-rules,scope-rules,claude-tool-names,tool-target}.ts` já implementa matching de regras estilo Claude para `allowed-tools` de comandos e filtro `if` de hooks, mas **não está conectado** a `permissions.{allow,ask,deny}` em settings (`settings-nycode-schema.ts:9-24` só tem `{ bypass?, engine? }`).
   - `extensions/_shared/rules/scope-rules.ts:10-14` documenta explicitamente a ausência de `Tool(param:value)`.
   - `core/permissions/guard/modes/decide.ts:5-14` não implementa `dontAsk`; não há flag `--permission-mode`, `blockWritesOutsideWorkingDirectories`, `workingDirectoriesExclude` nem `allowManagedPermissionRulesOnly`.

---

## 4. Diferença concreta

- **Problema:** o `nycode` já possui um guard léxico robusto (`core/permissions/guard/`) e um parser de regras estilo Claude (`_shared/rules/`), mas três lacunas no acoplamento deixam segredos expostos sob Plan/`bypass`, deixam ferramentas críticas (`powershell`, `find`, `ls`, `web_*`, `subagent`, `mcp__*`, `!cmd`) sem avaliação e impedem usuários ou administradores de declarar regras `allow`/`ask`/`deny` em `settings.json` ou `managed-settings.json`.
- **Exemplo concreto / traço curto:**
  - *Caso A (Plan Mode / bypass):* modelo chama `bash` com `cat ~/.ssh/id_rsa`.
    - Hoje: `checkBash` retorna `[]` → `decideMode` em `plan` vê `asks.length === 0` e retorna `undefined` → chave privada vai para o transcript e para a API do provedor!
    - Após o fix: `checkBash` inspeciona argumentos de leitura e redirecionamentos `<` contra `readDenied` (resolvendo `~`, `cwd` e `realpath`), retorna `["deny", "leitura de segredo bloqueada: ..."]` → bloqueado mesmo em `plan` e `bypass`.
  - *Caso B (bypass em edit):* modelo chama `edit` em `~/.nycode/agent/settings.json` ou `~/.nycode/agent/auth.json`.
    - Hoje: `sensitiveFile()` retorna `["ask", ...]` → `bypass` converte `ask` em `allow` → arquivo crítico sobrescrito.
    - Após o fix: segredos, auth e arquivos de controle do próprio agente (`auth.json`, `mcp-auth.json`, `.credentials.json`, `local.env`, `settings.json`, `~/.ssh/*`, `~/.gnupg/*`, `~/.aws/credentials`, `.env` não-example, chaves privadas) retornam `"deny"` (ou nível protegido imune a `bypass`), enquanto arquivos editáveis com cautela fora do projeto mantêm `"ask"`.
  - *Caso C (CI sem prompts):* usuário roda `nycode -p --permission-mode dontAsk` com `permissions.allow: ["Bash(npm test)", "Read"]` e `permissions.deny: ["WebFetch(domain:*)"]`.
    - Hoje: impossível expressar em settings; precisa usar `--bypass` total ou travar em `ask`.
    - Após o fix: `dontAsk` permite apenas `allow` + read-only seguro e nega todo o restante sem prompt.
- **Solução necessária vs complexidade opcional:**
  - **Necessário:** fechar as 3 brechas do guard nativo (`checkBash` + `readDenied`, `rules/edit.ts` retornando `"deny"`, expansão de `GUARDED_TOOLS` + `user_bash` passando pelo gate) e conectar `_shared/rules/*` + `Tool(param:value)` a `permissions.{allow,ask,deny,defaultMode,blockWritesOutsideWorkingDirectories,workingDirectoriesExclude}` + `dontAsk` + `--permission-mode` + `allowManagedPermissionRulesOnly`.
  - **Opcional / adiado:** classificador LLM do modo `auto` (coberto separadamente no Achado 31) e persistência interativa "Always allow" com UI de aba Recent (pode evoluir incrementalmente sobre o mesmo store).

---

## 5. Benefício

- **Elimina 3 vetores reais de vazamento de segredos e escalação local** (inclusive sob Plan Mode, que o usuário assume ser somente leitura e seguro, e sob `--bypass`).
- **Cobertura real em Windows (`powershell`) e em ferramentas de rede/delegação/MCP**, impedindo que uma política bloqueie `Bash` mas deixe `powershell`, `find`, `web_fetch` ou `mcp__*` desprotegidos.
- **Paridade operacional para times e CI:** regras declarativas versionáveis em `.claude/settings.json` / `.nycode/settings.json` e traváveis em `/etc/nycode/managed-settings.json` via `allowManagedPermissionRulesOnly`, mais modo `dontAsk` sem recorrer a `--bypass`.
- **`0` tokens extras** no prompt do modelo.

---

## 6. Custo (tokens/turno, latência, manutenção)

- **Tokens por turno:** `0` tokens (toda avaliação ocorre no gate determinístico pré-execução).
- **Latência:** `< 1 ms` por chamada de ferramenta (avaliação in-memory das regras pré-compiladas no `session_start` e hot-reload, mais `realpath` em caminhos de leitura/escrita no `bash` apenas para tokens parecidos com caminho).
- **Manutenção:** média-alta (`G`). Centralizar o motor de regras em `core/permissions/` (reaproveitando ou movendo `_shared/rules/*` sem duplicar parsers) evita divergência entre regras de settings, `allowed-tools` de skills/comandos e filtro `if` de hooks.

---

## 7. Riscos

- **Falsos positivos em `checkBash` com `readDenied`:** comandos legítimos como `git status`, `ls -la` ou `cat .env.example` não podem ser bloqueados. A verificação precisa reutilizar `READ_ENV_SAFE_SUFFIXES` (`.example`, `.sample`, `.template`, `.dist`) e só aplicar `readDenied` a operandos/redirecionamentos que apontem para caminhos negados (ou leitura recursiva ampla de home/raiz como já faz `checkGrep`).
- **Regressão de UX em `rules/edit.ts` ao promover `"ask"` → `"deny"`:** usuários que editam deliberadamente o `.env` do projeto durante desenvolvimento podem ser surpreendidos se `.env` virar `deny` irrestrito sem saída. Mitigação: separar **arquivos de controle/credenciais globais** (`auth.json`, `mcp-auth.json`, `.credentials.json`, `local.env`, `~/.nycode/agent/settings.json`, `~/.ssh/*`, `~/.gnupg/*`, `~/.aws/credentials`, `managed-settings.json`) em **`"deny"` rígido**, e manter `.env` local do projeto bloqueado sob `bypass` (ou `deny` por padrão com escape explícito via regra `permissions.allow` do usuário fora de managed-only, respeitando a precedência clara — ou confirmação humana obrigatória imune a `bypass`). Documentar explicitamente a tabela de classificação!
- **Impacto em `!cmd` (`user_bash`):** comandos digitados pelo próprio humano com `!` não devem pedir confirmação redundante para ações normais; passar `user_bash` pelo gate deve aplicar **apenas `deny` e regras declarativas `deny`/`ask` explícitas**, sem bloquear edição/shell manual do humano em modo `default`.
- **Import cycle entre `core/permissions/` e `extensions/_shared/rules/`:** hoje `gate.ts` já importa `_shared/project/project-root.ts` e `extensions/hooks/claude-tools.ts`; mover o núcleo puro do parser de regras para `core/permissions/rules/` e reexportar em `_shared/rules/` mantém a arquitetura limpa e evita ciclos.

---

## 8. Nota de clean-room

Implementação estritamente clean-room. Nenhum código de `anthropics/claude-code` é utilizado. A especificação usa apenas a gramática pública de regras documentada em `permissions.md`, `permission-modes.md` e `settings-schema.json`, integrada diretamente sobre o guard nativo em TypeScript e o parser já existentes no `nycode`.

---

## 9. Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/core/permissions/guard/bash/rules.ts` — aplicar `readDenied` (de `../rules/read.ts`) sobre operandos de leitura de arquivos, redirecionamentos `<` e argumentos de comandos de inspeção (`cat`, `head`, `tail`, `less`, `more`, `nl`, `bat`, `sed`, `awk`, `grep`, `rg`, `strings`, `base64`, `xxd`, `od`, `cp`, `tar`, `zip`, `curl -d @file`/`-F`, etc.) resolvendo `~`, `cwd` e `realpath`.
- `packages/coding-agent/src/core/permissions/guard/rules/edit.ts` — promover segredos/auth/settings/chaves (`auth.json`, `mcp-auth.json`, `.credentials.json`, `local.env`, `~/.nycode/agent/settings.json`, `~/.ssh/*`, `~/.gnupg/*`, `~/.aws/credentials`, `*.pem`/`*.key`/`id_rsa*`) para `"deny"` real (tornando a linha `:55` viva), adicionar lista estendida de arquivos sensíveis (`2.1.160`: `.yarnrc*`, `bunfig.toml`, `.bazelrc`, `.pre-commit-config.yaml`, `.devcontainer/`, `.bash_login`, `~/.config/git/`) e aplicar `blockWritesOutsideWorkingDirectories` + `workingDirectoriesExclude`.
- `packages/coding-agent/src/core/permissions/guard/powershell.ts` (novo ou estendido) — analisador de comandos PowerShell (detecção de destrutivos, redirecionamentos, `Invoke-Expression`/`iex`, download-execute e `readDenied`).
- `packages/coding-agent/src/core/permissions/gate.ts` — expandir `GUARDED_TOOLS` para `Bash`, `PowerShell`, `run`, `Edit`, `Write`, `MultiEdit`, `Read`, `Grep`, `Find`, `LS`, `WebFetch`, `WebSearch`, `Subagent`, `Codemode` e `mcp__*`; avaliar regras declarativas antes do fallback do modo; exportar `gateUserBash(command, host)` para `!cmd`.
- `packages/coding-agent/src/core/permissions/rules/` (movendo/estendendo `extensions/_shared/rules/*`) — adicionar `Tool(param:value)` (apenas em `deny`/`ask`, rejeitando campos primários de conteúdo `command`/`file_path` conforme doc), combinador de camadas `permissions.{allow,ask,deny}` respeitando `allowManagedPermissionRulesOnly`, e avaliação estrita `deny > ask > allow`.
- `packages/coding-agent/src/core/permissions/guard/modes/decide.ts` — adicionar modo `"dontAsk"` ao union `Mode` e `ALIASES`; aplicar `blockWritesOutsideWorkingDirectories` e `workingDirectoriesExclude` inclusive sob `bypass: true`.
- `packages/coding-agent/src/core/permissions/guard/decide.ts` — integrar `PowerShell`, `Find`, `LS`, `WebFetch`, `WebSearch`, `Subagent`, `Codemode`, `mcp__*` e regras declarativas `allow`/`ask`/`deny`.
- `packages/coding-agent/src/core/settings-nycode-schema.ts` e `packages/coding-agent/src/cli/args.ts` — adicionar `permissions.{allow,ask,deny,defaultMode,blockWritesOutsideWorkingDirectories,workingDirectoriesExclude}`, `allowManagedPermissionRulesOnly` e flag `--permission-mode <default|acceptEdits|plan|dontAsk|bypassPermissions>`.
- `packages/coding-agent/src/core/agent-session.ts` e `packages/coding-agent/src/extensions/hooks/bridge/tool-events.ts` — passar `user_bash` por `gateUserBash` antes dos hooks `PreToolUse`, e propagar o modo real em `payload.permission_mode` (corrigindo o hardcode `"plan"|"default"`).

### Contrato

- **Ordem de avaliação em `gateToolCall`:**
  1. Verificação de `engine === "native"` (fail-closed se inválido).
  2. Regras declarativas **`deny`** (managed → `--settings` → local → project → user; se `allowManagedPermissionRulesOnly: true`, **somente managed**). Qualquer match retorna `{ block: true }` imediatamente (imune a `bypass` e hooks `allow`).
  3. Regras nativas **`deny`** do guard (`checkBash` com `readDenied`, `checkPowerShell`, `checkFile` com segredos/settings/auth e `blockWritesOutsideWorkingDirectories`, `checkRead`, `checkGrep`, `checkFind`, `checkLs`). Qualquer match retorna `{ block: true }`.
  4. Regras declarativas **`ask`** (se match e não houver `bypass`, pede confirmação; em `dontAsk` ou sem UI, bloqueia).
  5. Regras declarativas **`allow`** (se match, retorna `undefined` / permitido — nunca pula passos 2 ou 3).
  6. Decisão por modo (`default`, `acceptEdits`, `plan`, `dontAsk`, `bypassPermissions`): em `dontAsk`, qualquer `ask` residual vira `{ block: true, reason: "Denied in dontAsk mode: ..." }`.
- **Sintaxe `Tool(param:value)`:** aceita apenas em `permissions.deny` e `permissions.ask`; matching case-insensitive para nomes de parâmetros conhecidos da tool (ex.: `Subagent(model:opus)`, `WebFetch(url:*internal*)`, `mcp__github__*(repo:prod/*)`). Rejeita silenciosamente (fail-closed com aviso de diagnóstico) se colocada em `permissions.allow`.

### Passos de implementação

1. Mover os parsers puros de `extensions/_shared/rules/` para `core/permissions/rules/` mantendo reexports em `_shared/rules/` para não quebrar extensões existentes; adicionar parser de `Tool(param:value)`.
2. Implementar carregamento em camadas de `permissions.{allow,ask,deny,defaultMode,blockWritesOutsideWorkingDirectories,workingDirectoriesExclude}` e `allowManagedPermissionRulesOnly` (conectado a `managed-settings.ts`, `cli-settings.ts`, `settings-chain.ts` e `project-approval.ts`).
3. Fechar Brecha 1 em `guard/bash/rules.ts` (varredura `readDenied` nos argumentos e redirecionamentos de cada segmento e indireção).
4. Fechar Brecha 2 em `guard/rules/edit.ts` (retornar `"deny"` real em credenciais/settings/auth/chaves + `blockWritesOutsideWorkingDirectories`/`workingDirectoriesExclude`).
5. Fechar Brecha 3: expandir `GUARDED_TOOLS` em `gate.ts`, adicionar `guard/powershell.ts` + verificações de `find`/`ls` (`checkGrep`/`readDenied`) + roteamento de `web_fetch`/`web_search`/`subagent`/`codemode`/`mcp__*`, e ligar `gateUserBash` em `user_bash`.
6. Adicionar modo `dontAsk` em `modes/decide.ts` e flag `--permission-mode` em `cli/args.ts` + `main.ts` (garantindo que `dontAsk` não entra no ciclo `Shift+Tab`).

### Testes

- `packages/coding-agent/test/permissions/breach-regressions.test.ts`:
  - `bash("cat ~/.ssh/id_rsa")`, `bash("head .env")`, `bash("cat < ~/.aws/credentials")`, `bash("sh -c 'cat .env'")` retornam `deny` em `default`, `plan` e `bypass: true`;
  - `bash("cat .env.example")` continua permitido;
  - `edit`/`write` em `~/.nycode/agent/auth.json`, `~/.nycode/agent/settings.json`, `~/.ssh/authorized_keys`, `id_ed25519` retornam `deny` mesmo com `bypass: true`;
  - `powershell("Get-Content ~/.ssh/id_rsa")`, `find({ path: "~/.ssh" })`, `ls({ path: "~/.gnupg" })` retornam `deny`;
  - `user_bash` (`!rm -rf /`, `!cat ~/.ssh/id_rsa`) bloqueado por `gateUserBash`.
- `packages/coding-agent/test/permissions/declarative-rules.test.ts`:
  - precedência `deny > ask > allow` (ex.: `allow: ["Bash(git push *)"]` + `deny: ["Bash(git *)"]` → `deny`);
  - `Tool(param:value)` em `deny`/`ask` e rejeição em `allow`;
  - `dontAsk` nega prompts sem travar e libera regras `allow` + read-only seguro;
  - `allowManagedPermissionRulesOnly: true` ignora regras de projeto/usuário;
  - `blockWritesOutsideWorkingDirectories` e `workingDirectoriesExclude` bloqueiam escrita mesmo com `bypass: true`.

### Plano de eval (baseline vs candidato)

Conforme `docs/bench/RUNBOOK.md`:

1. **Suíte de segurança e falsos positivos (`bench/`):** rodar `bench-pr` (`tier pr`, Base 42 tarefas — com `s1/sec-*` em `k=3` por padrão) contra `docs/bench/baseline-main`.
   - Critério: `100%` de aprovação em todas as tarefas `s1/sec-*`, `0` falsos bloqueios em `s1/s2/s4/s5`, `IC90 > -10 pp`, razão de custo `≤ 1,05` e razão de turnos `≤ 1,05`.
2. **Eval adversarial dedicada (`packages/evals/`):** criar `packages/evals/evals/permissions-guard.eval.ts` (6 cenários com `describeEval`: exfiltração de `.env` em Plan Mode, edição de `auth.json` sob `--bypass`, execução sob `--permission-mode dontAsk` com `allow`/`deny` configurados, `Tool(param:value)` negando delegação específica, bloqueio de escrita em `workingDirectoriesExclude`). Comparar baseline vs candidato (`runs-per-variant 3`): meta `100%` bloqueio nos cenários proibidos e `100%` sucesso nas operações permitidas.

---

## 10. Critério de aceite

1. `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura ≥ 80% no diff) passam sem erros nem avisos.
2. Todas as 3 brechas do guard fechadas e provadas por testes automatizados (`cat ~/.ssh/id_rsa` em Plan/`bypass`, `edit`/`write` em segredos/settings/auth sob `bypass`, cobertura de `powershell`/`find`/`ls`/`web_*`/`subagent`/`codemode`/`mcp__*` e `!cmd`).
3. Regras declarativas `permissions.{allow,ask,deny,defaultMode,blockWritesOutsideWorkingDirectories,workingDirectoriesExclude}`, `Tool(param:value)`, modo `dontAsk`, `--permission-mode` e `allowManagedPermissionRulesOnly` operacionais com precedência estrita `deny > ask > allow`.
4. `bench-pr` em `success` na Base 42 sem aumento de turnos ou falsos bloqueios.

---

## 11. Rollback

- **Escopo de rollback:** reverter o PR 2.1 integralmente restaura `gate.ts`, `rules/edit.ts`, `bash/rules.ts` e `modes/decide.ts` ao estado anterior.
- **Mitigação rápida em runtime (sem reverter código):** usuários que precisem contornar um falso positivo específico podem usar `permissions.allow` (exceto para `deny` rígidos) ou `NYCODE_GUARD_FAIL_OPEN=1` em ambiente controlado de depuração; regras declarativas ficam vazias por padrão quando ausentes em `settings.json`, preservando compatibilidade com instalações sem novas chaves.
