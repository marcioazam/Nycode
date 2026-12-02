# Achado 03 — Endurecimento do Guard: Git Destrutivos, Segredos em Bash e Auditoria

- **Classificacao:** Classe A (seguranca deterministica no core de permissoes; 0 tokens/turno)
- **Acao:** MELHORAR existente (`packages/coding-agent/src/core/permissions/guard/`)
- **Prioridade:** P1
- **Tamanho:** M
- **Extensoes de origem:** `cc-safety-net` (`2.9.0`, licenca `MIT`, [12-cc-safety-net.md](../fichas/12-cc-safety-net.md)) e `@opengsd/gsd-core` (`1.24.0`, licenca `MIT`, [22-opengsd-gsd-core.md](../fichas/22-opengsd-gsd-core.md))

## 1. Problema e Trace Concreto no Nycode

O motor de permissoes nativo do Nycode (`packages/coding-agent/src/core/permissions/gate.ts:59-81` e `guard/`) ja supera extensoes Pi em arquitetura por rodar antes das extensoes, em fail-closed, com veredito tri-estado (`allow`/`ask`/`deny`). Contudo, a auditoria revelou quatro brechas concretas em `packages/coding-agent/src/core/permissions/guard/`:

1. **Subcomandos Git destrutivos descobertos (`guard/rules/git.ts:155-190`):** `checkGit` cobre `push`, `commit`/`merge --no-verify`, `reset --hard`, `clean -f`, `rebase`, `branch -D` e `checkout --/.`, mas deixa passar sem `ask` nem `deny`: `git stash drop`, `git stash clear`, `git restore` (descartando working tree), `git switch -f` / `git switch --discard-changes`, `git worktree remove --force`, `git reflog delete` e mutacoes diretas em `.git/` (ex.: `rm -rf .git/refs/...` ou escrita em `.git/hooks/`).
2. **Bypass de leitura de segredos via `Bash` (`guard/rules/read.ts:43-120`, `guard/bash/rules.ts:134-165`, `guard/bash/commands.ts:84-166`):** `checkRead` e `checkGrep` bloqueiam `.env`, `~/.ssh`, `~/.aws/credentials`, `~/.kube/config` e `.nycode/agent/auth.json` com rigor (incluindo symlinks e `/proc/*/environ`). Porem `checkBash` e `commandFindings` nao chamam `readDenied` sobre operandos de comandos shell.
   - Trace concreto: `Read` em `.env` -> `guard/decide.ts:41` -> `checkRead` -> `deny`. Ja `Bash` com `cat .env`, `git show HEAD:.env`, `cp .env /tmp/x && cat /tmp/x` ou `cat ~/.gcloud/credentials.db` -> `guard/decide.ts:38` -> `checkBash` -> `[]` (`allow`). Alem disso, `~/.gcloud` nao esta em `READ_DENY_DIR_NAMES` (`guard/rules/read.ts:9`).
3. **One-liners de interpretadores (`guard/bash/rules.ts:124-127`):** `checkIndirection` so bloqueia `isInterpreter(name)` quando o primeiro posicional contem `FETCH_SUBST` (`curl`/`wget`/`base64 -d` via `$(...)`), deixando passar `python -c "import os; os.system('rm -rf .')"` ou `node -e "require('fs').rmSync(...)"` e leituras de `.env` embutidas em `python -c`/`node -e`/`ruby -e`/`perl -e`.
4. **Falta de `ruleId` estavel, `explain` e auditoria JSONL (`guard/lex/tokens.ts:5`, `guard/decide.ts:10,53-78`):** `Finding` e apenas uma tupla `readonly ["ask" | "deny", string]` sem identificador estavel de regra. Sem `ruleId`, nao ha diagnostico dry-run estruturado por segmento nem log de auditoria para investigar bloqueios ou falsos positivos.

## 2. Como as Extensoes Pi Resolvem

- **`cc-safety-net@2.9.0` (`dist/chunks/index-7378s4m6.js`, `index-vsbzj5mk.js:1-3`):**
  - Catalogo amplo de regras Git destrutivas (incluindo `stash drop/clear`, `restore`, `switch -f/--discard-changes`, `worktree remove --force`, `reflog delete`, `guard.git-metadata` bloqueando mutacao direta de `.git/`).
  - Protecao unificada de segredos tanto em file tools quanto em comandos shell, incluindo `~/.gcloud`.
  - Analise estatica de one-liners (`python -c`, `node -e`, `ruby -e`, `perl -e` procurando `os.system`, `subprocess`, `child_process`, `unlink`, acesso a segredos — `interpreter.dangerous-command`).
  - `ruleId` estavel + `explain` dry-run + log JSONL com permissao `0600` (diretorio `0700`) e poda automatica por retencao (`index-vsbzj5mk.js:1-3`).
- **`@opengsd/gsd-core@1.24.0` (`hooks/gsd-secret-read-guard.js`):**
  - Fecha bypasses especificos de shell para segredos: `git show <ref>:.env`, `cp`/`mv` laundering (copiar/mover arquivo sensivel para `/tmp` para ler depois) e expansao de brace globs em `Grep` (`{.env,a.ts}`).

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** regras Git faltantes + protecao `.git/`, verificacao `readDenied` em operandos `Bash` (incluindo `git show <ref>:<path>`, `cp`/`mv` laundering e `~/.gcloud`), inspecao estatica de one-liners (`python -c`/`node -e`/`ruby -e`/`perl -e`), `ruleId` estavel em `Finding` + modo `explain` + auditoria JSONL `0600` com retencao.
- **Descartado:** arquitetura de subprocesso `spawnSync` do `gsd-core`, bundle minificado e rulebooks remotos com `fetch` do CLI de `cc-safety-net`, e reducao do modelo tri-estado (`allow`/`ask`/`deny`) para binario.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** (execucao 100% in-process em `core/permissions/gate.ts`) |
| Latencia no caminho critico | < 0,3 ms por chamada `tool_call` (analise linear sobre tokens ja produzidos por `guard/lex/`) |
| Manutencao / LOC | ~500-700 LOC distribuidos em `guard/rules/git.ts`, `guard/rules/read.ts`, `guard/bash/` e novo modulo `guard/audit.ts` (todos < 800 linhas e <= 7 arquivos/dir) |
| Seguranca | Fecha bypass direto de exfiltracao de `.env`/chaves via `Bash`, protege historico/worktree/stash Git e metadados `.git/`, e gera trilha forense `0600` |
| Licenca / atribuicao | Implementacao clean-room inspirada em `cc-safety-net@2.9.0` (`MIT`) e `@opengsd/gsd-core@1.24.0` (`MIT`) |

Riscos operacionais: (1) falsos positivos em `git restore` ou `python -c` benignos — mitigar usando `ask` (nao `deny`) para `git restore`/`switch --discard-changes`/`stash drop` e restringindo `deny` em one-liners a combinacoes explicitamente destrutivas ou de acesso a segredos; (2) crescimento indefinido do log JSONL — mitigar com truncamento de comando (max 1.024 chars), sanitizacao de segredos no log e poda diaria por `retentionDays` (padrao 14 dias).

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/core/permissions/guard/lex/tokens.ts` — evoluir `Finding` para carregar `ruleId` estavel.
- `packages/coding-agent/src/core/permissions/guard/rules/git.ts` — adicionar regras para `stash drop`/`clear`, `restore` (descarte de working tree, preservando `--staged` sem descarte de working tree como `allow`), `switch -f`/`--discard-changes`, `worktree remove --force`/`-f`, `reflog delete`/`expire`, `git show <ref>:<secretPath>` (`deny`), e checagem de mutacao direta sob `.git/`.
- `packages/coding-agent/src/core/permissions/guard/rules/read.ts` — adicionar `.gcloud` a `READ_DENY_DIR_NAMES`, exportar `checkBashSecretOperands(argv, cwd)` cobrindo leitura direta (`cat`/`head`/`tail`/`less`/`sed`/`awk`/`grep`/`base64`/`xxd`/`strings`/`curl -d @...`), redirecionamento `< <secret>` e `cp`/`mv` laundering cuja origem seja `readDenied`.
- `packages/coding-agent/src/core/permissions/guard/rules/edit.ts` — bloquear (`deny`) escrita direta em `.git/` (config/hooks/refs/HEAD) e promover `settings.json` conforme politica.
- `packages/coding-agent/src/core/permissions/guard/bash/rules.ts` e `commands.ts` — integrar `checkBashSecretOperands`, inspecao de one-liners (`python`/`python3 -c`, `node -e/-p`, `ruby -e`, `perl -e`) e mutacao `.git/` via redirecionamento ou `rm`/`mv`/`cp`/`tee`.
- `packages/coding-agent/src/core/permissions/guard/decide.ts` — preservar `ruleIds` em `GuardVerdict` e expor `explainDecision(call)` retornando trace por segmento.
- `packages/coding-agent/src/core/permissions/guard/audit.ts` — gravador append-only JSONL em `<agentDir>/audit/guard/YYYY-MM-DD.jsonl` com modo `0600` (dir `0700`), redacao basica de tokens literais e poda lazy por retencao.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type GuardRuleId =
  | `git.${string}`
  | `secret.${string}`
  | `interpreter.${string}`
  | `fs.${string}`
  | `process.${string}`;

export interface GuardFinding {
  readonly level: "ask" | "deny";
  readonly ruleId: GuardRuleId;
  readonly reason: string;
}

export type GuardVerdict =
  | { readonly kind: "allow" }
  | { readonly kind: "ask"; readonly reason: string; readonly ruleIds: readonly GuardRuleId[] }
  | { readonly kind: "deny"; readonly reason: string; readonly ruleIds: readonly GuardRuleId[] };

export interface GuardAuditRecord {
  readonly ts: string;
  readonly decision: "ask" | "deny";
  readonly tool: string;
  readonly ruleIds: readonly GuardRuleId[];
  readonly reason: string;
  readonly cwd: string;
}
```

### Testes

- `packages/coding-agent/test/core/permissions/guard-git-hardening.test.ts` — matriz completa de `git stash drop/clear`, `git restore` (working tree vs `--staged`), `git switch -f/--discard-changes`, `git worktree remove --force`, `git reflog delete`, `git show HEAD:.env` e mutacao `.git/`.
- `packages/coding-agent/test/core/permissions/guard-bash-secrets.test.ts` — `cat .env`, `< .env`, `cp .env /tmp/a`, `mv ~/.ssh/id_rsa /tmp/k`, `cat ~/.gcloud/credentials.db`, isencao de `.env.example`, e symlinks apontando para segredos.
- `packages/coding-agent/test/core/permissions/guard-interpreters-audit.test.ts` — one-liners `python -c`, `node -e`, `ruby -e`, `perl -e` (destrutivos/segredos bloqueados vs scripts inofensivos liberados), `explainDecision`, gravacao JSONL `0600` e poda por retencao.

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** reforco deterministico de politicas de seguranca no motor `core/permissions/guard/` (0 tokens/turno); nao depende de prompt nem varia com o modelo escolhido.
- **Verificacao deterministica:**
  1. `npm run check` limpo.
  2. Suites do guard via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/core/permissions/` garantindo regressao zero nas regras existentes (`--no-verify`, `gh pr merge --admin`, self-kill, fork bomb).
  3. `./test.sh` e `python3 bench/contract/speed.py` (overhead < 1 ms por `tool_call`).
- **Criterios de aceite:**
  1. 100% dos vetores listados (`stash drop/clear`, `restore`, `switch -f/--discard-changes`, `worktree remove --force`, `reflog delete`, `.git/`, `cat .env`, `git show HEAD:.env`, `cp/mv` laundering, `~/.gcloud`, one-liners perigosos) retornam o veredito e `ruleId` esperados.
  2. Comandos seguros equivalentes (`.env.example`, `git restore --staged foo.ts`, `python -c "print(1+1)"`, `git stash list`) permanecem `allow`.
  3. Arquivo JSONL de auditoria e criado com modo `0600` e respeita a poda de retencao.
- **Rollback (two-way door):** cada grupo de regras e aditivo em `guard/rules/*`, `guard/bash/*` e `guard/audit.ts`; reverter o commit restaura o comportamento anterior sem impacto em estado de sessao.
