# Achado 09 — Flags CLI de Governança (`--max-budget-usd`, `--max-turns`, `--bare`, `--safe-mode`, `--restricted`, `--permission-prompts none`) e Subcomandos `doctor` / `purge`

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras quando nenhuma flag nova é passada; zero alteração nos defaults do `nycode`) |
| **Prioridade** | P1 |
| **Tamanho** | M |
| **Status** | Proposto (Onda 0 — PR 0.4) |

---

## 1. O que o Claude Code faz

Verificado nas capturas oficiais de `--help` (`claude 2.1.332`, `cli-help/root.txt`, `cli-help/doctor.txt`, `cli-help/purge.txt`), na documentação oficial (`https://code.claude.com/docs/en/headless`, `https://code.claude.com/docs/en/cli-reference`, coletados em `2026-11-29`), no Python Agent SDK (`claude-agent-sdk-py-ref/src/claude_agent_sdk/types.py:2441-2442`) e no `CHANGELOG.md` (`v2.0.28`, `v2.1.217`, `v2.1.248`, `v2.1.259`):

1. **`--max-budget-usd <amount>`** (`cli-help/root.txt:130`, `CHANGELOG.md` `2.0.28`, `2.1.217`): teto rígido de gasto em dólares americanos para execuções `-p` / headless, encerrando o loop quando o acumulado (incluindo o gasto dos subagentes gerados pela sessão, `2.1.217`) atinge ou ultrapassa o valor.
2. **`--max-turns <n>`** (flag SDK/CLI oculta, `types.py:2441`): limita o número máximo de turnos agênticos da sessão de topo.
3. **`--bare`** (`cli-help/root.txt:40-59`, `headless.md`): modo mínimo determinístico para scripts e CI — pula auto-discovery de hooks (de usuário/projeto/plugins), LSP, sync de plugins, auto-memory, prefetches em background, leituras de OAuth/keychain (exigindo API key explícita) e auto-discovery de `CLAUDE.md`/`AGENTS.md`; aceita apenas contexto passado explicitamente por flags (`--system-prompt`, `--append-system-prompt`, `--add-dir`, `--mcp-config`, `--settings`).
4. **`--safe-mode`** (`cli-help/root.txt:213-224`): inicia para troubleshooting com todas as customizações de usuário/projeto desabilitadas (`CLAUDE.md`, skills, extensões/plugins de usuário, hooks, MCPs, comandos/agentes customizados, output styles, temas e keybindings customizados), **preservando integralmente `managed-settings.json` e hooks gerenciados**, autenticação, seleção de modelo e ferramentas built-in.
5. **`--restricted`** (`cli-help/root.txt:194-209`, `CHANGELOG.md` `2.1.248`): perfil endurecido — remove ferramentas built-in que executam comandos ou código (`Bash`, `PowerShell`, `codemode`, `run`, `monitor`) e `WebFetch` (salvo se listadas explicitamente em `--tools`), ignora arquivos de settings de usuário/projeto/local (mantendo `managed-settings.json` e `--settings`), não inicia servidores LSP de projeto/plugin, confina ferramentas de arquivo aos diretórios de trabalho (`cwd` + `--add-dir`), e recusa `bypassPermissions`.
6. **`--permission-prompts <host|none>`** (`cli-help/root.txt:154-161`, `CHANGELOG.md` `2.1.259`): com `none` em modo `-p`, qualquer ação que exigiria prompt humano é negada automaticamente (e remove ferramentas puramente interativas como `AskUserQuestion`) sem travar aguardando aprovação.
7. **`claude doctor`** (`cli-help/doctor.txt:1-8`): subcomando CLI passivo e não-interativo que verifica saúde da instalação e valida arquivos de configuração do diretório atual **sem prompt de trust** e sem abrir sessão de modelo.
8. **`claude purge [path]`** (`cli-help/purge.txt:1-11`): subcomando CLI com `--all`, `--dry-run`, `-i`/`--interactive` e `-y`/`--yes` que apaga todos os dados locais de um projeto (transcripts/sessões, checkpoints, memória de projeto) com confirmação segura.

---

## 2. Como o `nycode` faz

Verificado diretamente em `origin/main` (`34ac275fc`):

1. **Orçamento e limite de turnos no topo (`cli/args.ts:13-61,74-278`, `core/agent-session.ts`):**
   - Não existe `--max-budget-usd` nem `--max-turns` na CLI ou em `CreateAgentSessionOptions`.
   - O orçamento de custo USD existe **apenas** para subagentes em profundidade `>= 1` (`extensions/subagent/nesting/index.ts:68-97`, `NYCODE_SUBAGENT_COST_BUDGET`, padrão `$20`, ignorando a sessão principal na linha `:69` `if (subagentDepth(env) === 0) return undefined;` e ignorando runs em background na linha `:67`).
2. **Atalhos operacionais ausentes (`cli/args.ts:191-265`):**
   - Para aproximar `--bare`, o usuário precisa encadear manualmente 6+ flags (`--no-extensions --no-mcp --no-skills --no-context-files --no-prompt-templates --no-themes`), e mesmo assim não existe trava que ignore OAuth/keychain nem desative hooks mantendo managed settings.
   - Não existem `--safe-mode`, `--restricted` nem `--permission-prompts none`.
3. **Subcomandos CLI `doctor` e `purge` ausentes (`main.ts`, `cli/args.ts:315-320`):**
   - `/doctor` existe **apenas como slash command in-session** (`extensions/claude-compat/commands/skills/doctor.ts:25-49,92-107` + `extensions/diagnostico/`), exigindo inicializar sessão e extensões completas — inviável para diagnosticar configurações corrompidas que impedem o startup.
   - Não existe subcomando `nycode purge` para limpar sessões (`~/.nycode/agent/sessions/<slug>`), checkpoints (`~/.nycode/agent/checkpoints/`) e memória (`~/.nycode/agent/memory/<slug>`) de um projeto.

---

## 3. Diferença concreta

| Flag / Subcomando | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| `--max-budget-usd <usd>` | Teto rígido em `-p` somando sessão principal + subagentes | Ausente no topo (`nesting/index.ts:69` isenta `depth === 0`) |
| `--max-turns <n>` | Teto de turnos na sessão de topo | Ausente no topo (só existe em frontmatter de subagentes) |
| `--bare` | Flag única mínima sem auto-discovery, hooks, auto-memory ou OAuth/keychain | Exige 6+ flags manuais e não isola OAuth/keychain |
| `--safe-mode` | Desliga customizações de usuário/projeto preservando managed | Ausente |
| `--restricted` | Sem tools de execução/web, sem settings locais/usuário, sem bypass, confinado a `cwd`/`--add-dir` | Ausente |
| `--permission-prompts none` | Auto-nega prompts em `-p` sem travar | Ausente |
| `nycode doctor` | Subcomando CLI passivo sem prompt de trust | Só existe `/doctor` in-session |
| `nycode purge [path]` | Subcomando CLI com `--dry-run`, `--all`, `-i`, `-y` | Ausente |

---

## 4. Benefício

1. **Segurança financeira e determinismo em CI/automação:** `--max-budget-usd` (somando sessão principal + subagentes) e `--max-turns` previnem loops caros descontrolados em pipelines headless sem depender de supervisão externa.
2. **Automação limpa e troubleshooting imediato:** `--bare` entrega execução rápida e previsível em scripts; `--safe-mode` permite isolar rapidamente configurações quebradas respeitando políticas corporativas; `--restricted` oferece modo somente-análise/edição confinada para repositórios sensíveis; `--permission-prompts none` garante zero bloqueio interativo em `-p`.
3. **Operação de ciclo de vida sem abrir sessão:** `nycode doctor` diagnostica instalação, Node, JSONs e auth diretamente do shell (sem risco de trust); `nycode purge` limpa dados locais de projetos com `--dry-run` e proteção contra exclusão acidental.

---

## 5. Custo

- **Tokens por turno:** `0` quando as flags não são usadas (nenhum default do `nycode` é alterado). Sob `--bare` / `--restricted`, o consumo de tokens tende a **cair** por remover descoberta automática e ferramentas extras.
- **Latência:** `0 ms` no caminho padrão; `nycode doctor` e `nycode purge` executam em `< 100 ms` sem carregar modelos ou TUI.
- **Manutenção:** moderado — envolve wiring em `cli/args.ts`, `main.ts`, `core/agent-session.ts`, `core/permissions/gate.ts` e dois módulos CLI enxutos (`cli/doctor-command.ts`, `cli/purge-command.ts`).

---

## 6. Riscos

- **Interação de `--bare` com `managed-settings.json`:** assim como no Claude Code (`cli-help/root.txt:41-44`), `--safe-mode` e `--restricted` **sempre** preservam `managed-settings.json` (e hooks gerenciados), enquanto `--bare` não pode ser usado para driblar restrições mandatórias de `managed-settings.json` (ex. `disableBypassPermissionsMode`, `managed-mcp.json`).
- **Contagem de custo de subagentes em `--max-budget-usd`:** se o pai disparar subagentes em paralelo ou background, o custo deve ser contabilizado a partir da fonte unificada (Achado 08) mais os arquivos `cost-*` gravados no diretório da árvore do subagente (`nesting/index.ts:88-97`), corrigindo também a gravação de custo de subagentes em background quando concluírem; um overshoot de até 1 turno em voo (já enviado à API) é inevitável e deve ser documentado claramente.
- **Exclusão destrutiva em `nycode purge`:** exige confirmação explícita (`-y`/`--yes` obrigatório em modo non-TTY) e validação rigorosa de que todo caminho a apagar reside estritamente dentro de `<agentDir>/{sessions,checkpoints,memory}` (proteção contra path traversal/symlinks).
- **Confinamento de diretório em `--restricted`:** precisa validar tanto caminho léxico quanto `realpath` do arquivo (ou ancestral existente mais próximo) contra `[cwd, ...addDirs]` em `read`, `write`, `edit`, `grep`, `find`, `ls`.

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código é portável. Os nomes de flags e subcomandos (`--max-budget-usd`, `--max-turns`, `--bare`, `--safe-mode`, `--restricted`, `--permission-prompts`, `doctor`, `purge`) correspondem à interface CLI pública observável (`--help` e documentação oficial) e são especificados clean-room sobre a arquitetura nativa do `nycode`.

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/cli/args.ts` (adicionar parsing, validação e ajuda das 6 flags: `--max-budget-usd`, `--max-turns`, `--bare`, `--safe-mode`, `--restricted`, `--permission-prompts <host|none>`).
2. `packages/coding-agent/src/cli/doctor-command.ts` (novo subcomando `nycode doctor`, reutilizando `doctorChecks`/`jsonCheck` de `extensions/claude-compat/commands/skills/doctor.ts` + checks de `managed-settings.json`, auth e git, <= 200 linhas).
3. `packages/coding-agent/src/cli/purge-command.ts` (novo subcomando `nycode purge [path]` com `--all`, `--dry-run`, `-i`/`--interactive`, `-y`/`--yes`, <= 250 linhas).
4. `packages/coding-agent/src/main.ts` (roteamento dos subcomandos `doctor` e `purge`; aplicação das 6 flags na montagem de `CreateAgentSessionOptions`, variáveis de controle e desativação de descoberta/bypass).
5. `packages/coding-agent/src/core/agent-session.ts` e `core/sdk.ts` (opções `maxTurns?: number` e `maxBudgetUsd?: number` com encerramento limpo ao atingir o teto, propagando teto restante a subagentes via env dedicado `NYCODE_SESSION_BUDGET_REMAINING_USD`).
6. `packages/coding-agent/src/extensions/subagent/nesting/index.ts` e `core/run.ts` (respeitar orçamento da sessão pai inclusive em `depth === 0` quando `--max-budget-usd` estiver ativo e contabilizar custo de subagentes concluídos no total da árvore).
7. `packages/coding-agent/src/core/permissions/gate.ts` (suportar modo `--restricted` com confinamento de leitura/escrita a `cwd` + `--add-dir` e recusa de bypass; suportar `--permission-prompts none` auto-negando decisões `"ask"` sem prompt).
8. Testes em `packages/coding-agent/test/cli/` e `packages/coding-agent/test/`.

### Contrato técnico

1. **Parsing em `cli/args.ts`:**
   - `--max-budget-usd <amount>`: número finito `> 0`; erro de CLI (exit `1`) se inválido ou `<= 0`.
   - `--max-turns <n>`: inteiro `>= 1`; erro de CLI (exit `1`) se inválido.
   - `--bare`: booleano; define `NYCODE_BARE=1` (e `CLAUDE_CODE_SIMPLE=1` para compatibilidade de extensões), força `noExtensions` de usuário, `noMcp` salvo `--mcp-config`, `noSkills`, `noContextFiles`, `noPromptTemplates`, `noThemes`, desativa hooks não-gerenciados, auto-memory e leitura de OAuth/keychain (usa apenas `--api-key` ou env de API key do provedor).
   - `--safe-mode`: booleano; define `NYCODE_SAFE_MODE=1` (e `CLAUDE_CODE_SAFE_MODE=1`); desativa todas as customizações de usuário/projeto (`AGENTS.md`/`CLAUDE.md`, skills, extensões externas, hooks não-gerenciados, MCPs não-gerenciados, comandos/agentes/temas/keybindings customizados), **preservando `managed-settings.json`, hooks gerenciados, auth, modelos e ferramentas built-in**.
   - `--restricted`: booleano; define `NYCODE_RESTRICTED=1`; remove ferramentas de execução e rede (`bash`, `powershell`, `run`, `task_stop`, `monitor`, `codemode`, `web_fetch`, `web_search`) exceto se explicitamente pedidas em `--tools`; ignora settings `user`/`project`/`local` (preservando `managed-settings.json` e `--settings`); desliga LSP; proíbe `bypassPermissions` (mesmo se `--bypass` for passado — erro de CLI ou recusa fail-closed); ativa confinamento de ferramentas de arquivo a `[cwd, ...addDirs]` em `core/permissions/gate.ts`.
   - `--permission-prompts <host|none>`: valida valores `"host"` (padrão) ou `"none"`. Quando `"none"`, em modo não-interativo remove `question` e converte qualquer veredito `"ask"` do guard/hooks em bloqueio imediato (`deny`) sem abrir diálogo.
2. **Enforcement de `--max-turns` e `--max-budget-usd` (`core/agent-session.ts`):**
   - Contador `turnsExecuted` incrementado a cada `turn_end` com mensagem de assistente; antes de iniciar o próximo turno (ou ao retornar de tool calls), se `turnsExecuted >= maxTurns`, interrompe o loop com razão estruturada `max_turns_reached` (e em `-p` imprime aviso em `stderr` e sai com exit code `1`, mantendo `stdout` JSONL válido em `--mode json`).
   - Checagem de orçamento após cada resposta de modelo e antes de disparar novas chamadas de ferramenta/subagentes: calcula `totalSpent = aggregateSessionUsage(sessionManager.getEntries()).cost + subagentTreeCost()`. Se `totalSpent >= maxBudgetUsd`, aborta novas chamadas com razão `max_budget_exceeded`, escreve aviso em `stderr` (`"Budget limit reached: $X.XXXX / $Y.YY"`) e retorna exit code `1` em `-p`.
   - Propaga o saldo restante (`Math.max(0, maxBudgetUsd - totalSpent)`) para processos filhos de subagentes via variável de ambiente/flag interna para que subagentes respeitem o teto global.
3. **Subcomando `nycode doctor` (`cli/doctor-command.ts`):**
   - Executado antes de inicializar sessão, TUI ou trust prompt (igual `nycode auth` / `nycode mcp`).
   - Aceita `--json` (saída estruturada para CI) e `-h`/`--help`.
   - Executa checagens estritamente somente-leitura e sem rede: versão Node (`>= 20`), diretório do agente, validade JSON de `settings.json`, `keybindings.json`, `mcp.json`, `managed-settings.json` (se presente), `.nycode/settings.json` e `.claude/settings.json` do `cwd` (apenas sintaxe/contagem de chaves, **nunca** imprime valores nem executa hooks/comandos), disponibilidade de `git`/`rg`/`fd`, status resumido de credenciais configuradas (sem exibir segredos).
   - Exit code `0` se todos os checks críticos passam, `1` se houver erro (ex. JSON corrompido ou Node incompatível).
4. **Subcomando `nycode purge [path]` (`cli/purge-command.ts`):**
   - Alvo padrão: `process.cwd()` (ou `[path]` resolvido); `--all` limpa dados de todos os projetos (mutuamente exclusivo com `[path]`).
   - Mapeia os diretórios do projeto dentro de `<agentDir>`: sessões em `<agentDir>/sessions/<projectSlug>`, checkpoints em `<agentDir>/checkpoints/` vinculados ao work tree, e memória em `<agentDir>/memory/<repoSlug>` — verificando via `realpath` que todo alvo está estritamente dentro de `<agentDir>`.
   - `--dry-run`: lista todos os arquivos/diretórios e tamanho total sem apagar nada.
   - `-i`/`--interactive`: confirma item a item em TTY.
   - `-y`/`--yes`: pula confirmação (obrigatório quando `!process.stdin.isTTY` e sem `--dry-run`; caso contrário recusa com erro e exit `1`).

### Passos ordenados

1. Adicionar as 6 flags em `packages/coding-agent/src/cli/args.ts` com validação estrita e texto de ajuda.
2. Implementar `maxTurns` e `maxBudgetUsd` em `core/sdk.ts`, `core/agent-session.ts` e integração com `extensions/subagent/nesting/index.ts` (reutilizando `aggregateSessionUsage` do Achado 08).
3. Conectar `--bare`, `--safe-mode`, `--restricted` e `--permission-prompts none` em `main.ts`, `core/permissions/gate.ts` e nos carregadores de settings/auth.
4. Implementar `cli/doctor-command.ts` e `cli/purge-command.ts` e registrá-los no dispatch inicial de `main.ts`.
5. Escrever testes unitários e de integração (faux provider + diretórios temporários isolados) e rodar `npm run check` + Vitest.

### Testes unitários e de integração

1. **Parsing de flags (`cli/args.test.ts`):** validar todas as 6 flags, valores inválidos (`--max-budget-usd 0`, `--max-budget-usd -1`, `--max-turns 0`, `--permission-prompts invalid`), e conflito `--restricted --bypass`.
2. **`--max-turns` e `--max-budget-usd` (faux provider):**
   - `--max-turns 2` encerra exatamente após 2 turnos mesmo com tool calls pendentes.
   - `--max-budget-usd 0.01` encerra assim que o custo acumulado (sessão principal + uso simulado de subagente) atinge `$0.01`, retornando exit code `1` em `-p`.
3. **`--bare`, `--safe-mode`, `--restricted`, `--permission-prompts none`:**
   - `--bare`: não carrega `CLAUDE.md`/`AGENTS.md`, hooks de usuário, auto-memory nem OAuth de `auth.json`.
   - `--safe-mode`: ignora settings/hooks de usuário e projeto, mas **continua** aplicando `managed-settings.json`.
   - `--restricted`: remove `bash`/`web_fetch`, bloqueia `--bypass`, bloqueia `read`/`write`/`edit` fora de `cwd`/`--add-dir` (inclusive via symlink), preserva `managed-settings.json`.
   - `--permission-prompts none`: nega automaticamente ação `"ask"` sem chamar UI/prompt.
4. **`nycode doctor`:** executa em diretório com JSON válido e inválido sem disparar prompt de trust e sem chamadas de rede; testa saída normal e `--json` e exit codes `0`/`1`.
5. **`nycode purge`:** testa `--dry-run` (nada removido), recusa sem `-y` em non-TTY, remoção seletiva de um projeto com `-y` preservando dados de outros projetos, e `--all -y`.

### Plano de eval

**N/A — Achado Classe A.** Todas as flags e subcomandos são opt-in explícitos com `0` alteração nos defaults (`0` tokens/turno). Verificação integral via testes determinísticos com faux provider e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- As 6 flags (`--max-budget-usd`, `--max-turns`, `--bare`, `--safe-mode`, `--restricted`, `--permission-prompts none`) são parseadas, documentadas em `--help` e aplicadas ponta a ponta sem alterar o comportamento padrão quando omitidas.
- `--max-budget-usd` inclui o custo da sessão principal e dos subagentes gerados.
- `nycode doctor` funciona sem abrir sessão nem prompt de trust; `nycode purge` limpa dados locais de projeto de forma segura com `--dry-run`, `--all`, `-i` e `-y`.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) verdes.

---

## 10. Rollback

Reversão limpa por `git revert <commit>` no PR 0.4. Como todas as flags e subcomandos são puramente aditivos, a reversão não afeta nenhuma sessão ou configuração existente.
