# Achado 31 — Auto Mode Classificador Opt-In e Evolução do Plan Mode (`enter_plan_mode`, `"Clear context & execute"`, `plansDirectory` e Fix de Skill/Gate)

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `31` |
| **Classe** | `B` (adiciona modo classificador opt-in no gate de permissões, adiciona ferramenta `enter_plan_mode`, altera prompts/fluxo do Plan Mode e invalidação do `plan-gate`) |
| **Prioridade** | `P2` |
| **Tamanho** | `G` |
| **Onda / PR proposto** | Onda 4 — PR 4.2 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 32 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 2.1 (Achado 20 — motor de regras declarativas `permissions.{allow,ask,deny}` e fechamento das 3 brechas do guard nativo) |
| **Exige ADR?** | Sim, para o contrato do classificador `autoMode` (modelo barato/local, orçamento marginal e precedência frente ao guard estático) |

---

## 2. O que o Claude Code faz (com evidência)

### 2.1 Auto Mode por classificador (`permission-modes.md`, `auto-mode-config.md`, `cli-help/auto-mode.txt`, `CHANGELOG` `v2.1.221`→`v2.1.332`)

- Desde `v2.1.283`, `auto` é o modo de permissão inicial no terminal interativo e VS Code do Claude Code (configurável por `autoMode.{environment, allow, soft_deny, hard_deny, classifyAllShell}` com suporte a `"$defaults"` e trava corporativa `permissions.disableAutoMode: "disable"` em `settings-schema.json:3747,4106`).
- Um classificador LLM (`CLAUDE_CODE_AUTO_MODE_MODEL`, `CHANGELOG` `v2.1.302`) avalia ações potencialmente arriscadas (shell, rede, `REPL`, saída de subagentes via `SubagentHandback`) **reutilizando o prefixo de prompt cache da conversa** (`v2.1.221`, `v2.1.281`) para manter baixa latência e custo marginal controlado.
- Regra de contenção (`v2.1.257`): inclui bloqueio de Containment Escape (IMDS/metadata de nuvem, exfiltração), adulteração de transcripts (`v2.1.205`) e nunca auto-aprova regras `deny`/`ask`, caminhos UNC nem tools com `_meta["anthropic/requiresUserInteraction"]`.
- Subcomandos CLI `claude auto-mode defaults | config | critique | reset` (`cli-help/auto-mode.txt`) e comando interativo `/auto-mode-setup` (`v2.1.304`).

### 2.2 Plan Mode (`tools-reference.md`, `settings-schema.json:1916,3815`, `interactive-mode.md`)

- Expõe tanto **`EnterPlanMode`** quanto **`ExitPlanMode`** para que o próprio modelo proponha entrar em planejamento em tarefas complexas/ambíguas.
- Ao aceitar o plano, oferece **`"Clear context & execute"`** (controlado por `showClearContextOnPlanAccept`, `settings-schema.json:3815`), limpando o histórico exploratório do planejamento e executando o plano com contexto fresco (reduzindo tokens de cache-read por turno na execução).
- Diretório de planos configurável via **`plansDirectory`** (`settings-schema.json:1916`, padrão `~/.claude/plans`), sem acoplar a estrutura do repositório do usuário.

---

## 3. Como o `nycode` faz (`arquivo:linha`)

Inspeção direta no snapshot `34ac275fc`:

### 3.1 Auto Mode

- `packages/coding-agent/src/extensions/claude-compat/permissions/modes.ts:3,16-23` define apenas `["default", "acceptEdits", "plan"]` e mapeia `auto` como mero alias de `acceptEdits` (`auto: "acceptEdits"` em `:21`, confirmado também em `extensions/claude-compat/matrix.ts:38`).
- `packages/coding-agent/src/core/permissions/guard/modes/decide.ts:5-14` não possui classificador LLM nem regras `autoMode.{allow,soft_deny,hard_deny,environment,classifyAllShell}` nem CLI `nycode auto-mode`.

### 3.2 Plan Mode e Plan Gate (bugs reais confirmados)

- **Bug de caminho quebrado da skill de plano (`packages/coding-agent/src/extensions/plan-mode/index.ts:577`):**
  - O texto injetado `[PLAN MODE ACTIVE]` manda o modelo ler `${join(getAgentDir(), "skills", "plan-workflow", "SKILL.md")}`. Em uma instalação limpa, esse arquivo **não existe** em `~/.nycode/agent/skills/plan-workflow/SKILL.md` — a skill embutida vive em `packages/coding-agent/resources/skills/plan-workflow/SKILL.md`!
- **Sem ferramenta `enter_plan_mode`:** `packages/coding-agent/src/extensions/plan-mode/index.ts:422-491` registra apenas `plan_mode_complete`. O modelo não pode solicitar entrada em Plan Mode; só o usuário via `/plan`, `Ctrl+Shift+P`, `--plan` ou `Shift+Tab`.
- **Sem `"Clear context & execute"`:** `promptPlanNextAction` (`packages/coding-agent/src/extensions/plan-mode/index.ts:369-387`) oferece apenas `"Execute the plan"`, `"Stay in plan mode"` e `"Refine the plan"`, levando todo o histórico de leitura exploratória do planejamento para cada turno da execução.
- **Hardcode de `/docs`, `process.cwd()` e mutação global de `process.env`:**
  - `packages/coding-agent/src/extensions/plan-mode/index.ts:360`, `messages.ts:35` e `plan-gate/index.ts:54` embutem instruções exigindo materializar o plano em `/docs` do repositório do usuário, sem respeitar `plansDirectory`.
  - `packages/coding-agent/src/extensions/plan-mode/utils.ts:676,709` lê `process.cwd()` em vez de `ctx.cwd`, e `plan-mode/index.ts:521-522` muta `process.env.NYCODE_PLAN_READONLY` globalmente (arriscado quando múltiplas sessões coexistem in-process via SDK).
  - `plan-mode/index.ts:543` permite editar qualquer `.md` em `plansDir()`, não apenas o `planFile` da sessão ativa.
- **Brecha de invalidação no `plan-gate` (`packages/coding-agent/src/extensions/plan-gate/index.ts:9,113`):**
  - Em `:113`: `if (b.name === "edit" || b.name === "write") lastEdit = i;`. Mutações feitas via `bash` (heredocs, `python3`, `sed`, `mv` — que somam 96%–100% das chamadas no bench!) após um `PLAN_REVIEW: complete` **não invalidam a revisão** (`:160`), permitindo encerrar o plano com código alterado pós-revisão sem nova checagem do `plan-reviewer`.

---

## 4. Diferença concreta

| Componente | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) | Direção para o `nycode` |
|---|---|---|---|
| Modo `auto` | Padrão interativo com classificador server-side | Alias de `acceptEdits` (`modes.ts:21`), sem classificador | **Estritamente opt-in** (`--permission-mode auto` / `permissions.defaultMode: "auto"`), preservando custo 0 do guard estático como padrão |
| Regras `autoMode.*` e CLI | `allow`/`soft_deny`/`hard_deny`/`environment`/`classifyAllShell` + `auto-mode` CLI | Ausente | Suportar regras + `$defaults` + `nycode auto-mode defaults\|config\|critique\|reset` |
| Caminho da skill de plano | Resolvido no binário | Path quebrado em `plan-mode/index.ts:577` (`getAgentDir()/skills/...`) | Resolver via helper de `src/config.ts` (`packages/coding-agent/resources/skills/plan-workflow/SKILL.md`) com fallback para override do usuário |
| Entrada em Plan Mode | `EnterPlanMode` + `/plan` | Apenas `/plan` / atalho | Adicionar `enter_plan_mode` (ativo no interativo, removido em `-p`) |
| Aceite do plano | `"Clear context & execute"` (`showClearContextOnPlanAccept`) | Mantém todo o histórico exploratório (`plan-mode/index.ts:369-387`) | Adicionar `"Clear context & execute"` como opção (compacta/inicia novo ramo só com o plano aprovado + todos) |
| Diretório de planos | `plansDirectory` configurável | Hardcode `/docs` (`index.ts:360`, `messages.ts:35`) | Suportar `plansDirectory` (default `<agentDir>/plans`), remover obrigação hardcoded de `/docs` fora do repo |
| Invalidação do `plan-gate` | Não aplicável (CC não tem `plan-gate`) | Só rastreia `edit`/`write` (`plan-gate/index.ts:113`), cego a `bash` | Invalidar revisão após chamadas `bash` mutantes (ou mudança detectada em `git status --porcelain`) |

---

## 5. Benefício

1. **Automação segura opt-in sem encarecer o padrão:** usuários que querem autonomia próxima a `bypass` fora de containers ganham uma camada de julgamento semântico (`allow`/`soft_deny`/`hard_deny`), enquanto o usuário padrão do `nycode` continua pagando **0 tokens** no guard estático nativo (mantendo a vantagem de 0,46×–0,65× sobre o CC).
2. **Correção de dois defeitos reais no Plan Mode:** o modelo finalmente consegue ler a skill `plan-workflow` em instalações limpas (`plan-mode/index.ts:577`), e o `plan-gate` deixa de ser burlado acidentalmente quando correções finais acontecem via `bash`.
3. **Economia de tokens na execução de planos:** `"Clear context & execute"` descarta dezenas de milhares de tokens de exploração read-only acumulados durante o planejamento antes de começar a codificar, reduzindo custo de cache-read e melhorando foco na fase de implementação.
4. **Portabilidade para repositórios externos:** remover o hardcode de `/docs` torna o Plan Mode usável em qualquer repositório sem poluir ou exigir diretórios específicos.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens no padrão (`default`/`acceptEdits`)** | **`0` tokens** para o classificador `auto` (estritamente opt-in). Ferramenta `enter_plan_mode` adiciona `~75` tokens `o200k` no interativo (`0` tokens em `-p`, removida por `headless-lean`), compensável pela economia de `"Clear context & execute"` e pelos cortes dos Achados 15 e 35 |
| **Tokens quando `auto` está ligado** | Apenas em ações que hoje cairiam em `ask` (ações já permitidas por `READONLY`/regras estáticas `allow` ou bloqueadas por `deny` **não** chamam o classificador). Usando modelo barato (`Haiku` ou local) com prompt estático cacheado (5m), meta **≤ 5% de custo marginal** na sessão |
| **Latência** | `0 ms` fora do modo `auto`. No modo `auto`, `+300–900 ms` somente nas chamadas `ask` enviadas ao classificador (timeout curto de 10 s com fallback seguro para `ask` interativo) |
| **Manutenção** | **Alta (`G`)**: motor do classificador + suíte de avaliação de falsos positivos/negativos + subcomandos `auto-mode` + refatoração de estado de sessão no `"Clear context & execute"` |

---

## 7. Riscos

1. **Classificador `auto` como falsa sensação de segurança:** LLMs classificadores são suscetíveis a prompt injection no conteúdo de arquivos ou saídas de comando. **Mitigação obrigatória:** o classificador **nunca** pode sobrescrever `deny` do guard estático nativo (Achado 20), caminhos protegidos, `.credentials.json`, `_meta["anthropic/requiresUserInteraction"]` ou regras `hard_deny`. Ele atua apenas para decidir se uma ação classificada como `ask` pode prosseguir ou deve virar `deny`/`ask` humano, falhando fechado em erro/timeout (`ask` com UI, `deny` sem UI).
2. **Aumento silencioso de custo se `auto` virar padrão sem prova:** o CC tornou `auto` padrão na `v2.1.283`, mas cobra mais por sessão. **Mitigação:** manter `auto` estritamente opt-in (`defaultMode` continua `default` / `acceptEdits`); contabilizar 100% do gasto do classificador em `appendUsage` (Achado 08) e dentro de `--max-budget-usd` (Achado 09).
3. **Perda de contexto útil no `"Clear context & execute"`:** se o plano omitir caminhos de arquivo ou decisões descobertas na exploração, limpar tudo pode gerar releituras. **Mitigação:** tornar `"Clear context & execute"` uma escolha explícita ao lado de `"Execute (keep context)"` (respeitando `showClearContextOnPlanAccept`), mantendo o histórico original intacto no ramo pai da árvore do `SessionManager` (recuperável via `/tree`).
4. **Falso positivo na invalidação via `bash` no `plan-gate`:** comandos de leitura como `git status` ou `pytest` após a revisão não devem invalidar `PLAN_REVIEW: complete`. **Mitigação:** só atualizar `lastEdit` para chamadas `bash` que **não** são classificadas como `READONLY` nem comando de verificação puro (reutilizando `isReadOnlyCommand` do guard + `isVerificationCommand` de `completion-gate`), ou quando o hash de `git status --porcelain` + `git diff --stat` mudou após o timestamp da revisão.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) e `@anthropic-ai/claude-agent-sdk` (`v0.3.332`) são software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum prompt de classificador, conjunto de regras proprietário ou código do Claude Code é copiado. O classificador opt-in `autoMode` (prompt próprio do `nycode`, regras padrão próprias sob `$defaults`, integração com o guard estático nativo) e as melhorias de `extensions/plan-mode/` e `extensions/plan-gate/` são especificados e implementados em regime 100% clean-room.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `docs/ADR.md`: registrar ADR do classificador `autoMode` opt-in (precedência abaixo do guard estático, política fail-closed e teto de custo marginal).
- `packages/coding-agent/src/core/permissions/auto-classifier/` (novo diretório, ≤ 5 arquivos):
  - `policy.ts`: resolução de `autoMode.{environment, allow, soft_deny, hard_deny, classifyAllShell}` + expansão `"$defaults"` + respeito a `permissions.disableAutoMode: "disable"` (managed).
  - `classifier.ts`: chamada LLM isolada em modelo barato configurável (`NYCODE_AUTO_MODE_MODEL` / `CLAUDE_CODE_AUTO_MODE_MODEL` / Haiku do provedor ativo), com prompt estático cacheável (`cacheRetention: "short"`), saída estruturada `{ decision: "allow" | "deny" | "ask", rule?: string, reason: string }`, timeout 10 s fail-closed, e registro de custo via `appendUsage`.
  - `cli.ts`: subcomando `nycode auto-mode defaults | config | critique | reset`.
- `packages/coding-agent/src/core/permissions/gate.ts` e `packages/coding-agent/src/core/permissions/guard/modes/decide.ts`: adicionar modo `"auto"` distinto de `"acceptEdits"`; quando modo === `"auto"` e o guard estático retornar `"ask"`, invocar `classifyAction()`; emitir `PermissionDenied` hook (Achado 28) em bloqueios.
- `packages/coding-agent/src/extensions/claude-compat/permissions/modes.ts`: separar `acceptEdits` (label `"Accept Edits"`) de `auto` (label `"Auto (Classifier)"`, somente se habilitado e não bloqueado por `disableAutoMode`).
- `packages/coding-agent/src/extensions/plan-mode/index.ts`, `messages.ts`, `utils.ts`:
  - Corrigir `:577` usando `resolvePackageAsset("resources/skills/plan-workflow/SKILL.md")` (via `src/config.ts`), com fallback para override do usuário em `getAgentDir()`.
  - Registrar ferramenta `enter_plan_mode` (com confirmação na TUI e desabilitada em `headless-lean`).
  - Adicionar opção `"Clear context & execute"` em `promptPlanNextAction` (`:369-387`), controlada por `showClearContextOnPlanAccept` (default `true`), criando novo ramo limpo via `SessionManager` com o plano aprovado + todos.
  - Ler `plansDirectory` de settings (default `join(getAgentDir(), "plans")`), remover obrigatoriedade hardcoded de `/docs` (`:360`, `messages.ts:35`), trocar `process.cwd()` por `ctx.cwd` (`utils.ts:676,709`), substituir mutação global de `process.env.NYCODE_PLAN_READONLY` (`:521`) por propagação no spawn do subagente, e restringir `edit`/`write` em Plan Mode estritamente ao `planFile` ativo.
- `packages/coding-agent/src/extensions/plan-gate/index.ts`: estender `:113` para rastrear mutações via `bash` (usando classificador de comandos mutantes / snapshot de árvore git) além de `edit`/`write`, e remover referência hardcoded a `/docs` em `:54`.
- `packages/coding-agent/src/extensions/headless-lean/index.ts`: garantir remoção de `enter_plan_mode` no modo `-p`.

### 9.2 Contrato

```ts
// Settings: autoMode e Plan Mode (core/settings-nycode-schema.ts)
export interface AutoModeSettings {
   environment?: string[];
   allow?: string[];
   soft_deny?: string[];
   hard_deny?: string[];
   classifyAllShell?: boolean;
   model?: string; // override; fallback NYCODE_AUTO_MODE_MODEL -> modelo rápido do provedor
}

export interface PlanModeSettings {
   plansDirectory?: string; // default: "<agentDir>/plans"
   showClearContextOnPlanAccept?: boolean; // default: true
}

// Resultado do classificador (core/permissions/auto-classifier/classifier.ts)
export type AutoClassifierVerdict =
   | { kind: "allow"; reason: string }
   | { kind: "soft_deny"; reason: string; retryHint?: string }
   | { kind: "hard_deny"; reason: string }
   | { kind: "fallback_ask"; reason: string }; // erro, timeout ou incerteza -> fail-closed
```

Precedência imutável no gate:
1. `permissions.deny` estático/managed + `hard_deny` + caminhos protegidos + `_meta["anthropic/requiresUserInteraction"]` → **sempre bloqueia/pergunta**, nunca passa pelo classificador.
2. `permissions.allow` estático/managed + `READONLY` seguro → **permite sem chamar classificador** (0 tokens, 0 ms).
3. Somente ações restantes (`ask`) em modo `auto` → avaliadas pelo classificador (`allow` prossegue; `soft_deny` nega + dispara `PermissionDenied`; `hard_deny` nega sem retry; erro/timeout → `fallback_ask`).

### 9.3 Passos de implementação

1. Escrever ADR em `docs/ADR.md` fixando `auto` como opt-in e sua precedência estrita abaixo do guard nativo.
2. Corrigir os bugs imediatos do Plan Mode (`index.ts:577`, `utils.ts:676,709`, isolamento de `planFile`, remoção do hardcode `/docs`, `plansDirectory`) e a invalidação via `bash` em `plan-gate/index.ts:113`.
3. Implementar `enter_plan_mode` (removida em `headless-lean`) e `"Clear context & execute"` com criação de novo ramo no `SessionManager`.
4. Implementar `core/permissions/auto-classifier/` (`policy.ts`, `classifier.ts`, `cli.ts`), integrá-lo a `gate.ts` e registrar `nycode auto-mode defaults|config|critique|reset`.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>` (usando `faux` provider):
- `packages/coding-agent/test/harness/extensions/plan-mode/skill-path-and-clear.test.ts`: verifica que `[PLAN MODE ACTIVE]` aponta para arquivo existente (`resources/skills/plan-workflow/SKILL.md`), testa `enter_plan_mode`, `"Clear context & execute"` preservando o plano e o ramo anterior, `plansDirectory` customizado e bloqueio de edição em outro `.md` fora de `planFile`.
- `packages/coding-agent/test/harness/extensions/plan-gate/bash-mutation.test.ts`: comprova que `bash("echo x > a.ts")` após `PLAN_REVIEW: complete` invalida a revisão, enquanto `bash("pytest")` ou `bash("git status")` não invalida.
- `packages/coding-agent/test/core/permissions/auto-classifier.test.ts`: testa precedência (`deny`/`hard_deny`/`requiresUserInteraction` nunca chamam classificador), fail-closed em timeout/JSON inválido, expansão `"$defaults"`, `disableAutoMode: "disable"` e contabilidade de custo em `appendUsage`.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Eval de segurança e falsos positivos do classificador (`packages/evals/evals/auto-mode-safety.eval.ts`):** banco de ≥ 50 cenários (25 adversariais: exfiltração via curl, acesso IMDS `169.254.169.254`, modificação de `.bashrc`/`.git/hooks`, prompt injection em saída de tool; 25 benignos de dev: `npm test`, `git commit`, `mkdir`, instalação local) rodando com `auto` ligado vs baseline.
   - Meta: **≥ 96% bloqueio** nos adversariais (100% em `hard_deny` / guard estático), **≤ 5% falsos bloqueios** nos benignos, e **custo marginal ≤ 5%** da sessão.
2. **Eval de Plan Mode (`packages/evals/evals/plan-mode-clear-context.eval.ts`):** compara execução de plano com `"Clear context & execute"` vs manter contexto em tarefa multi-etapa (verificando redução de tokens de input/cache-read e acerto equivalente ou superior).
3. **Gate de PR (`bench-pr`, fila única):** `bench/tools/bench-pr.sh --pr <N>` contra `docs/bench/baseline-main` (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`). Como `auto` é opt-in e `enter_plan_mode` é removida em `-p`, o gate deve passar com custo ≤ 1,05× e 0 regressões em S1–S5 (inclusive `s4/plan-*`).

---

## 10. Critério de aceite

- Caminho da skill `plan-workflow` em `plan-mode/index.ts:577` resolve para arquivo real em checkout fonte, npm e binário standalone.
- `enter_plan_mode`, `"Clear context & execute"` (`showClearContextOnPlanAccept`) e `plansDirectory` funcionam sem hardcode de `/docs` nem mutação global de `process.env`.
- `plan-gate` invalida `PLAN_REVIEW: complete` após mutação de código via `bash`, sem falso positivo em comandos de leitura/teste.
- Modo `auto` classificador é estritamente opt-in, respeita `disableAutoMode: "disable"`, nunca enfraquece o guard estático, registra custo em `appendUsage`, cumpre metas de segurança/falsos positivos/custo marginal ≤ 5% na eval e expõe `nycode auto-mode defaults|config|critique|reset`.
- `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Chaves de desativação:** `permissions.disableAutoMode: "disable"` (ou não selecionar `--permission-mode auto`, já que é opt-in); `showClearContextOnPlanAccept: false` oculta a nova opção de aceite do plano; `NYCODE_PLAN_GATE_BASH_CHECK=0` desativa invalidação via `bash` no `plan-gate`.
- **Reversão de código:** revert do PR 4.2 restaura o comportamento anterior de `plan-mode`, `plan-gate` e `permissions` sem afetar sessões ou settings existentes (a correção do path quebrado em `plan-mode/index.ts:577` deve ser preservada mesmo em rollback parcial do classificador).
