# Ficha 12 — cc-safety-net (2.9.0)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `cc-safety-net` (`2.9.0`), repositorio [kenryu42/cc-safety-net](https://github.com/kenryu42/cc-safety-net)
- **Autor / Licenca**: `J Liew` / `MIT` (`package.json:26`, `LICENSE:1-21`)
- **Tarball / Integridade**: `cc-safety-net-2.9.0.tgz` (`sha256: 24f1d3d470be97232814c96d530350cd5fc9c7981ff446b3abf283304f185ce6`, `dist.shasum: e0bf7ad4487d7139e7acfe6519e84501a4726e95`, `gitHead: cda6c3d204a495723bd836938cc5e2b6c57b2457`, tag `v2.9.0`)
- **Diretorio local auditado**: `~/source/pi-ext-ref/12-cc-safety-net/pkg/package/`
- **Categoria / Ranking na auditoria**: `permissoes-seguranca` — Rank `#12` (score `66.19`, `201.975` downloads/mes, `2.122` stars, `1` mencao independente, Pi Gallery `#12`)
- **Manifesto Pi (`package.json:141-145`)**: `{"extensions": ["./dist/pi/index.js"]}`; `dependencies` diretas: `0` (tudo empacotado em bundles JS/ESM); `lifecycle_scripts`: nenhum
- **Baseline Nycode comparado**: worktree limpa em `34ac275fc` (`packages/coding-agent/src/core/permissions/`, `packages/coding-agent/src/extensions/bash-main-guard/`)

## 2. Inventario e Cobertura de Leitura

O tarball extraido contem **26 arquivos regulares** (~2,2 MB descompactados, `tar_regular_files_count == extracted_files_count == 26`), sem `src/` (apenas bundles compilados em `dist/`):

| Grupo | Arquivos | LOC | Bytes | Cobertura nesta auditoria |
| --- | ---: | ---: | ---: | --- |
| Metadados (`package.json`, `LICENSE`, `README.md`) | 3 | 302 | 16.927 | **100% lido** |
| Adaptador Pi (`dist/pi/index.js`) + chunks de integracao Pi (`index-tr1f0znn.js`, `index-f2jdb2d4.js`, `index-vsbzj5mk.js`, `index-znx5ctps.js`) | 5 | 15 | 26.808 | **100% lido** |
| Motor core minificado (`dist/chunks/index-7378s4m6.js`) | 1 | 54 | 400.402 | Inspecionado por completo quanto a catalogo de 127 `ruleId`s, spawns (`getconf`, `git config`), URLs, regras de interpretadores e protecao de segredos |
| CLI + GUI (`dist/cli.js`, `dist/bin/cc-safety-net.js`, `dist/bin/hook.js`, `dist/bin/package.json`) | 4 | 7.845 | 956.574 | Reconciliado; auditadas todas as URLs e chamadas `fetch` em `dist/cli.js` |
| Outros adaptadores de host e API (`dist/index.js`, `dist/api.js`, `*.d.ts`, `dist/amp/`, `dist/openclaw/`, `dist/deepseek-harness/`, chunks auxiliares) | 13 | 150 | 886.993 | Reconciliado (`dist/api.d.ts` lido na integra; adaptadores paralelos para Amp, OpenClaw, OpenCode e DeepSeek Harness) |

## 3. Funcao e Arquitetura

`cc-safety-net` e um guardiao multi-host (suporta 16 CLIs de agentes via adaptadores compartilhando o mesmo motor) que intercepta chamadas de ferramenta antes da execucao para bloquear comandos destrutivos e acesso a segredos.

No Pi, a extensao (`dist/pi/index.js:1-5`) executa duas acoes no carregamento:

1. **Hook `tool_call` fail-closed (`dist/chunks/index-tr1f0znn.js:1`, `dist/chunks/index-f2jdb2d4.js:1`)**:
   - Mapeia `bash` -> `posix` e `powershell` -> `powershell`; qualquer outra ferramenta com input estruturado (como `read`, `write`, `edit`, `grep`) e encaminhada para classificacao de acesso a arquivos/segredos (`kind: x(toolName)`).
   - Valida `toolName`, `ctx.cwd` (recusando se inutilizavel ou fora do workspace quando configurado) e `input.command`; entradas malformadas retornam `{block: true}` e gravam auditoria (`tool-call.malformed`).
   - Qualquer excecao inesperada no analisador cai no `catch` de `Oe` (`index-f2jdb2d4.js:1`) e **bloqueia** a chamada (fail-closed).
2. **Pipeline do motor (`dist/chunks/index-7378s4m6.js`)**:
   - **Estagio 1 — Anti-tampering (`policy-protection`)**: bloqueia modificacao direta de `policy.json` (`guard.policy-config`), bloqueia o agente de rodar `cc-safety-net policy apply` (`guard.policy-apply`) e bloqueia mutacao direta de metadados `.git/` (`guard.git-metadata`).
   - **Estagio 2 — Protecao de segredos (`secret-protection`)**: verifica 30+ alvos sensiveis tanto em ferramentas de arquivo quanto em comandos shell (`~/.ssh`, `.env` e variantes, `~/.aws`, `~/.gcloud`, `~/.kube/config`, `~/.docker/config.json`, `~/.config/gh/hosts.yml`, `.npmrc`, `.pypirc`, `.netrc`, `.git-credentials`, `.key`/`.kdbx`/`.keystore` e credenciais/configs de 13 CLIs de agentes como `secret.cli.pi`, `secret.cli.claude-code`, `secret.cli.codex`, `secret.cli.cursor`).
   - **Estagio 3 — Comandos destrutivos (POSIX e PowerShell)**: cobre 25+ regras Git (`reset --hard`, `reset --merge`, `clean -f`, `push --force`, `push --mirror`, `push --delete`, `checkout --`, `checkout --pathspec-from-file`, `restore`, `switch -f/--discard-changes`, `stash drop`, `stash clear`, `worktree remove --force`, `reflog delete`, `branch -D`, `rm -f`, `tag -d`, `merge --abort`, `rebase --abort`, `-c alias.*`, `GIT_SSH_COMMAND`), `rm -rf` com analise de alvo (fora do cwd, proprio cwd, home, raiz, `.git`, dinamico), `find -delete`/`-exec rm -rf`, `xargs`, `dd`/`mkfs`/disco, PowerShell `Remove-Item -Recurse -Force`, alem de **analise estatica de one-liners de interpretadores** (`python -c`, `node -e`, `ruby -e`, `perl -e` procurando `os.system`, `subprocess`, `child_process`, `eval`, `unlink`, etc. — `interpreter.dangerous-command`).
   - **Estagio 4 — Niveis e rulebooks**: 3 presets (`standard`, `strict`, `paranoid` via `policy.json` ou `CC_SAFETY_NET_LEVEL`), rulebooks JSON compartilhaveis (`.cc-safety-net/rules/<nome>/rulebook.json`, apenas aditivos: nunca relaxam regras embutidas), mensagens customizaveis por `ruleId` com `intent` (`hard_stop`, `use_alternative`, `scope_down`, `manual_only`, `stop_and_explain`), e log de auditoria JSONL por projeto/mes/dia/sessao em `~/.cc-safety-net/logs/` com poda automatica por `retention_days` (`dist/chunks/index-vsbzj5mk.js:1-3`).
3. **Comando `/cc-safety-net` (`dist/pi/index.js:1-5`)**: injeta o manual operacional completo (`se` em `dist/chunks/index-znx5ctps.js:1`, 18,8 KB) junto com o pedido do usuario via `pi.sendUserMessage(...)`.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Comandos registrados (1)**: `/cc-safety-net` (`dist/pi/index.js:1`)
- **Ferramentas registradas**: `0`
- **Hooks / Eventos Pi (`pi.on`)**: `tool_call` (`dist/chunks/index-tr1f0znn.js:1`)
- **Variaveis de ambiente lidas**: `CC_SAFETY_NET_LEVEL`, `CC_SAFETY_NET_WORKTREE`, `CC_SAFETY_NET_AUDIT_HOME`, `CC_SAFETY_NET_DEBUG`
- **Custo de tokens (`o200k_base`)**:
  - Overhead permanente por turno: **0 tokens** (nenhuma tool registrada, nenhuma mutacao de `systemPrompt`, nenhuma mensagem injetada ate o usuario invocar `/cc-safety-net` ou ocorrer um bloqueio)
  - Manual embarcado do comando `/cc-safety-net` (`dist/chunks/index-znx5ctps.js:1`): ~**5.592 tokens** (pago somente quando o usuario chama `/cc-safety-net`)

## 5. Trechos-Chave Comentados

### 5.1 Adaptador Pi e failover fechado

```js
// ~/source/pi-ext-ref/12-cc-safety-net/pkg/package/dist/chunks/index-tr1f0znn.js:1
var ut=new Map([["bash","posix"],["powershell","powershell"]]),
d={/* alvo: "pi" */ debugLabel:"pi tool_call",extract:(o,e,t)=>C(o,e,t),
   getSessionId:(o,e)=>e.sessionManager.getSessionId(),
   allow:void 0,block:(o)=>p(o),includeEvidenceOnError:(o)=>o.route.kind==="command"};
function _t(o){o.on("tool_call",s)}
```

O adaptador Pi tem apenas ~25 linhas desminificadas: extrai `bash`/`powershell` ou delega qualquer outra tool para verificacao de caminhos de segredos, e devolve `{block: true, reason}` com `ruleId` e instrucao de fechamento baseada no `intent`.

### 5.2 Log de auditoria JSONL estruturado com retencao automatica

```js
// ~/source/pi-ext-ref/12-cc-safety-net/pkg/package/dist/chunks/index-vsbzj5mk.js:2
let R=A(F,`${p.slice(0,10)}-${u}.jsonl`),
    H={ts:p,id:(i.createId??We)(),v:ce,sessionId:u,decision:i.decision??"deny",
       agent:i.agent,shape:i.shape,level:i.level,configFallback:i.configFallback,
       toolName:N?.value,command:I.value,segment:_.value,reason:o,ruleId:i.ruleId,
       intent:i.intent,failureStage:i.failureStage,errorCode:i.errorCode,cwd:y?.value??null};
re(R,`${JSON.stringify(H)}\n`,{encoding:"utf-8",mode:384}),X(t,l,i.now)
```

Permissao restrita (`0600` para arquivos, `0700` para diretorios), sanitizacao de `sessionId` e `cwd`, truncamento limitado de campos, e poda diaria lazy controlada por `.last-prune` (`index-vsbzj5mk.js:1`).

### 5.3 Anti-tampering de politica e metadados Git

Em `dist/chunks/index-7378s4m6.js` (estagio `policy-protection`), antes mesmo de avaliar o nivel do usuario, o motor nega com `intent: "hard_stop"`:
- `guard.policy-config`: qualquer tentativa do agente editar/escrever `policy.json` (usuario ou projeto);
- `guard.policy-apply`: invocacao de `cc-safety-net policy apply` pelo agente (o usuario precisa aplicar no proprio terminal);
- `guard.git-metadata`: escrita ou remocao direta dentro de `.git/`.

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado do scanner automatico (`2026-11-29-vetting-grego.json`)**: `0` achados `high`, `2` achados `medium` (padrao para qualquer extensao Pi: `pi-package-manifest` e `pi-extension-code` em `package/dist/pi/index.js`).
- **Auditoria manual dos spawns no motor runtime (`dist/chunks/index-7378s4m6.js:L3`)**:
  - `TS("/usr/bin/getconf", ["DARWIN_USER_TEMP_DIR"], {timeout: 1000})` apenas em macOS para resolver o diretorio temporario seguro do usuario;
  - `rS(gitBin, ["config", "--get", "submodule.recurse"], ...)` somente para checar configuracao local de submodulos.
  - **Zero chamadas de rede no runtime do hook Pi**: todas as URLs (`api.github.com`, `raw.githubusercontent.com`, `registry.npmjs.org`) existem apenas em `dist/cli.js` para subcomandos explicitos de CLI (`rule add`, `rule update`, verificacao de versao do CLI).
- **Observacoes menores**:
  - O tarball npm publica apenas JS minificado em `dist/` sem `src/` (o que dificulta auditoria humana direta sem buscar o `gitHead` no GitHub).
  - `README.md:43,52,61` contem 3 pixels de rastreamento 1x1 de patrocinadores (`https://ccsafetynet.com/go/*/view?from=readme`), apenas na documentacao web, sem impacto no runtime.
  - Nenhum `eval`, nenhum script de lifecycle npm (`postinstall`/`prepare`), nenhuma leitura/exfiltracao de credenciais.

## 7. Comparacao Direta vs Nycode

| Dimensao | `cc-safety-net` (2.9.0) | `nycode` (`34ac275fc`) |
| --- | --- | --- |
| Ponto de interceptacao | Extensao Pi no hook `tool_call` (`dist/chunks/index-tr1f0znn.js:1`). | **Mais profundo**: `gateToolCall` no core (`core/permissions/gate.ts:59-81`), executado **antes** de qualquer extensao, com fail-closed nativo (`gate.ts:77-80`). |
| Modelo de decisao | Binario (`allow` / `deny`), com niveis `standard`/`strict`/`paranoid` e rulebooks JSON aditivos. | **Mais expressivo**: tri-estado (`allow` / `ask` com confirmacao TUI / `deny`) + modos de permissao (`guard/modes/decide.ts`) + bypass que mantem `deny`. |
| Cobertura de subcomandos Git destrutivos | **Mais ampla (~25 regras)**: inclui `git stash drop/clear`, `git worktree remove --force`, `git restore`, `git switch -f/--discard-changes`, `git reflog delete`, `git rm -f`, `git tag -d`, `git reset --merge`, `git checkout --pathspec-from-file`, `guard.git-metadata`. | **Cobre o essencial + gates exclusivos**: `push` forçado/branch protegida, `reset --hard`, `clean -f`, `rebase`, `branch -D`, `checkout --/.`, `-c alias.*`, **mais** `--no-verify` em `commit`/`push`/`merge` (`guard/rules/git.ts:98-189`) e `gh pr merge --admin` (`guard/bash/commands.ts:158-164`). **Nao cobre** `stash drop/clear`, `restore`, `switch --discard-changes`, `worktree remove --force`, `reflog delete` nem `.git/` direto. |
| Segredos via `Bash` vs `Read`/`Grep` | **Cobre ambos**: bloqueia leitura de `.ssh`, `.env`, `~/.aws`, `~/.gcloud`, `~/.kube`, credenciais de 13 CLIs tanto em file tools quanto em comandos shell (`cat .env`, `cat ~/.ssh/id_rsa`). | **Gap real no `Bash`**: `guard/rules/read.ts:43-120` bloqueia segredos (incluindo symlinks e `/proc/*/environ`) com rigor em `Read` e `Grep`, e `edit.ts:28-45` pede confirmacao em `Edit`/`Write`, mas `guard/bash/rules.ts` e `commands.ts` **nao** verificam `readDenied` em argumentos de comandos `Bash`! |
| Analise de one-liners de interpretadores | **Sim**: detecta `python -c`, `node -e`, `ruby -e`, `perl -e` executando `os.system`/`subprocess`/`child_process`/`unlink` (`interpreter.dangerous-command`). | **Gap parcial**: `guard/bash/rules.ts:124-127` bloqueia apenas `curl/base64` via substituicao ou pipe para interpretador; nao analisa strings inline de `python -c` / `node -e`. |
| Auto-protecao / processos / bash | Nao cobre self-kill nem `gh pr merge --admin` nem `--no-verify`. Tem anti-tampering `deny` em `policy.json` (`guard.policy-config`) e `.git/`. | **Superior em processos/shell**: `guard/bash/self-kill.ts` (`pkill -f` self-match, `kill -1`/`1`), fork bomb (`guard/lex/heredoc.ts`), `$IFS`, expansao de palavra de comando, `bash-main-guard/index.ts` (limita `sleep >= 30s` e timeouts). `settings.json` ainda e apenas `ask` em `edit.ts:12,42`. |
| Diagnostico e auditoria | `explain` dry-run com trace por segmento + log JSONL com `ruleId`, `intent` e poda automatica (`index-vsbzj5mk.js`). | Nao possui CLI de `explain` de regras nem log JSONL estruturado de decisoes do guard com `ruleId`. |

## 8. Veredito

- **Acao**: **MELHORAR existente** (adotar ideias em clean-room diretamente no motor TypeScript nativo `packages/coding-agent/src/core/permissions/guard/`; nao instalar a extensao nem copiar bundle minificado)
- **Classe**: **A**
- **Justificativa objetiva**: O motor de permissoes nativo do Nycode (`core/permissions/gate.ts` + `guard/`) ja supera `cc-safety-net` em arquitetura (core pre-extension, veredito tri-estado `allow`/`ask`/`deny`, protecao de `--no-verify`, `gh pr merge --admin`, self-kill e fork bomb). Entretanto, a auditoria revelou **4 lacunas concretas de seguranca** que valem prioridade alta em clean-room no nycode: (1) expandir `guard/rules/git.ts` para `git stash drop/clear`, `git restore`, `git switch --discard-changes/-f`, `git worktree remove --force`, `git reflog delete` e mutacao direta de `.git/`; (2) estender `readDenied` (`guard/rules/read.ts`) para inspecionar operandos de comandos `Bash` (fechando o bypass `cat .env` / `cat ~/.ssh/id_rsa`) e adicionar `~/.gcloud` ao catalogo de segredos; (3) inspecionar one-liners de interpretadores (`python -c`, `node -e`, `ruby -e`, `perl -e`) em `guard/bash/rules.ts`; e (4) adotar `ruleId` estavel + trilha de auditoria JSONL/dry-run `explain` e promover a protecao de `settings.json` / arquivos de politica para `deny` quando aplicavel.
