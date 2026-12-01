# Plano de Execução Futura — Ondas, Dependências, PRs e Gates

Este plano organiza os **35 achados** (`14` Classe A + `21` Classe B) em **5 ondas incrementais**, projetadas para:
1. Fechar vulnerabilidades reais e bugs silenciosos primeiro com **zero impacto em tokens ou comportamento do modelo** (Onda 0 — PRs rápidos);
2. **Passar à frente do Claude Code em acerto E ampliar a vantagem de custo** antes de investir em features pesadas (Onda 1);
3. Fechar a **maior lacuna estrutural de segurança** (OS Sandbox + regras declarativas + guard completo — Onda 2);
4. Consolidar **resiliência de sessões longas, subagentes com reuso de cache, automação e MCP `2026-07-28`** (Onda 3);
5. Deixar mudanças arquiteturais grandes e opt-in para decisões explícitas de ADR na Onda 4.

> **Regra de fila única (`docs/bench/RUNBOOK.md:61-62`):** todo PR funcional que toque `packages/*/src/**` ou prompts exige `bench-pr` verde no head integrado com `main` antes do merge; só abrir/integrar o próximo PR funcional após o merge do anterior. Nunca rerodar `cc-vanilla` em tarefas já guardadas (regra de 2026-11-25).

---

## Grafo de Dependências entre Ondas

```mermaid
flowchart LR
    O0["Onda 0: Classe A P0/P1<br/>(Segurança + Bugs + 0 tok)"] --> O1["Onda 1: Salto Custo x Acerto<br/>(Prefixo, Read, Fallback, Edit, Cache)"]
    O0 --> O2["Onda 2: Segurança Estrutural<br/>(Guard + Regras + OS Sandbox)"]
    O1 --> O3["Onda 3: Sessões Longas e Escala<br/>(Context Editing, Idle Compact, Subagents Fork, MCP, Hooks)"]
    O2 --> O3
    O3 --> O4["Onda 4: Plataforma e Arquitetura<br/>(RPC/SDK, SessionStore, Worktrees/--bg, Workflows, Tiers)"]
```

---

## Onda 0 — Higiene de Segurança, Bugs Concretos e Observabilidade (Classe A, `0` tokens)

**Objetivo:** eliminar vulnerabilidades locais reais, bugs de CI/checkpoint/codemode e pontos cegos de custo/cache sem tocar prompts nem comportamento do modelo.

| PR proposto | Achados | Escopo resumido | Classificação `bench-pr` | Gates obrigatórios |
|---|---|---|---|---|
| **PR 0.1** — Hardening `/diff`, `package-manager`, `env-settings` e managed precedence | [01](achados/01-hardening-diff-git-e-sanitizacao-bidi.md), [03](achados/03-fechar-brechas-guard-bypass-e-env-pinning.md) | `--no-ext-diff`/`--no-textconv`/`--git-dir` + strip bidi `U+202E` em diffs; `--ignore-scripts`; `disableBypassPermissionsMode`; pin de `LD_PRELOAD`/`NODE_OPTIONS`/`BASE_URL`/CA; fix hot-reload de hooks + `httpHookAllowedEnvVars` | Funcional (`packages/*/src`) — deve passar `bench-pr` olhar 1 (0 variação no modelo) | `npm run check`, `./test.sh`, testes unitários de RCE/bidi/env-pinning, `run-static.sh` (≥80% cov), `bench-pr` |
| **PR 0.2** — Conectar `--mcp-config`/`managed-mcp.json` + anti-DoS hooks/MCP + timeout `codemode`/FIFO | [02](achados/02-conectar-mcp-config-strict-e-managed-mcp.md), [04](achados/04-timeout-codemode-e-fifo-guard-io.md), [07](achados/07-limites-anti-dos-hooks-e-mcp-stdio.md) | Ligar `cliSettings().mcp`/`managedMcpPath()` em `extensions/mcp/config.ts`; corrigir `timeout: Infinity` em `codemode`; timeout FIFO 20s + `/dev`/`/proc` + symlinks `/rewind`; teto 50K chars + escape `<system-reminder>` + sanitização invisíveis em `MEMORY.md` | Funcional | `npm run check`, `./test.sh`, testes de FIFO/timeout/flood/MCP config, `bench-pr` |
| **PR 0.3** — Confiabilidade Headless JSON, `git-checkpoint` e lote de 6 bugs menores | [05](achados/05-exit-code-json-e-headless-noninteractive-guards.md), [06](achados/06-correcao-git-checkpoint-baselines-e-fork.md), [14](achados/14-corrigir-bugs-menores-output-style-lsp-e-shell.md) | Exit `1` em `--mode json` erro/abort/length; tirar `promptConfirm` em `-p`; sync `settings-nycode-schema.ts`; `restoreLaterBaselines()` em checkpoint vazio e `/fork`; LSP event-driven sem sleep 1,5s + `output-styles` Default + `getShellConfig()` + `CHILD_TOOL_NAMES` + Vim `ctrl+r` | Funcional | `npm run check`, `./test.sh`, testes faux `--mode json` + rewind baseline + LSP, `bench-pr` |
| **PR 0.4** — Contabilidade unificada, `last_miss_cause` e CLI operacional (`--max-budget-usd`, `--max-turns`, `--bare`, `--safe-mode`, `--restricted`, `doctor`, `purge`) | [08](achados/08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md), [09](achados/09-cli-governanca-orcamento-bare-e-safe-mode.md) | `appendUsage` para `/btw`/`/goal`/`session-title`, `total_output_tokens` e `prompt_cache.last_miss_cause` no status line; novas flags/subcomandos CLI sem mudar defaults | Funcional | `npm run check`, `./test.sh`, testes CLI/orçamento/accounting, `bench-pr` |

**Gate de saída da Onda 0:** `0` regressão em `bench-pr`, cobertura ≥80% nos arquivos tocados, todos os 9 achados Classe A P0/P1 em `main`.

---

## Onda 1 — Salto de Custo × Benefício e Acerto (Classe B P0/P1 — Como o `nycode` Passa à Frente)

**Objetivo:** atacar diretamente os dois gargalos provados pelo bench (`s1/out-ui-review` = 58% das falhas k12; `s2/vulnerable-secret` = maior gap TB2) e cortar 1.000–1.850 tokens de prefixo morto.

| PR proposto | Achados | Dependência | Meta quantitativa de eval (baseline vs candidato) | Gates obrigatórios |
|---|---|---|---|---|
| **PR 1.1** — Enxugar prefixo ocioso + corrigir `forceSystemPrompt` | [15](achados/15-enxugar-prefixo-ocioso-e-corrigir-force-system-prompt.md) | PR 0.3 | Reduzir prefixo `headless-lean` de `2.777` → `≤ 1.750` `o200k` tok e interativo de `5.790` → `≤ 4.800` tok; manter acerto em Base 42 e Hard 12 (IC90 > −10 pp, custo ≤ 0,95× baseline) | `npm run check`, `./test.sh`, `bench-pr` + rodada A/B S8 (`k3`) para validar `ponytail` enxuto |
| **PR 1.2** — `read` com números de linha + guarda binário/PDF/`allow_large` | [16](achados/16-read-com-numeros-de-linha-e-guarda-binario-pdf.md) | PR 0.2 | Elevar `s1/out-ui-review` de `5/12` (41,7%) para `≥ 10/12` (`≥ 83%`) sem elevar razão de custo da Base 42 acima de `1,05×` | `npm run check`, `./test.sh`, eval direcionada `s1/out-ui-review` (`k12`) + `bench-pr` |
| **PR 1.3** — `--fallback-model` e `model_refusal_fallback` | [17](achados/17-fallback-automatico-modelo-e-recusa.md) | PR 0.4 | Recuperar 100% em testes `faux` de recusa/529 mantendo `0` custo extra quando não há recusa; opcionalmente validar em `s2/vulnerable-secret` | `npm run check`, `./test.sh`, suíte `packages/evals` com faux provider, `bench-pr` |
| **PR 1.4** — Higiene de cache (`/btw` cacheado, snapshot, boundary, jitter `/loop`, stagger fan-out) + `web_fetch`/`session-title` barato + `edit` `replace_all`/atômico | [22](achados/22-higiene-prompt-cache-snapshot-boundary-e-btw.md), [23](achados/23-webfetch-modelo-barato-e-websearch-nativo.md), [25](achados/25-edit-replace-all-escrita-atomica-e-read-before-edit.md) | PR 0.4, PR 1.1 | `/btw` em cache read (>80% hit vs 0% atual), `web_fetch(prompt)` com custo ≤ 0,25× em Haiku, 0 regressões em `edit` Base 42/Hard 12 | `npm run check`, `./test.sh`, testes unitários fuzzy/atômico/cache, `bench-pr` |

**Gate de saída da Onda 1 (marco de medição):** se aprovado pelo dono, rodar **apenas `nycode`** em TB2 Amostra 1 (24 tarefas, ~$1,40, ver [protocolo-observacao.md](protocolo-observacao.md) M1) contra o `cc-vanilla` já guardado para confirmar numericamente a superação em custo × acerto fora das suítes saturadas.

---

## Onda 2 — Segurança Estrutural e Controle Determinístico (Classe B P0)

**Objetivo:** eliminar a maior vantagem arquitetural do Claude Code — fronteiras reais de segurança e permissões declarativas.

| PR proposto | Achados | Dependência | Meta quantitativa de eval | Gates obrigatórios |
|---|---|---|---|---|
| **PR 2.1** — Fechar 3 brechas do guard (`checkBash` `readDenied`, `edit` `deny`, `GUARDED_TOOLS` + `!cmd`) e regras declarativas `permissions.{allow,ask,deny}` + modo `dontAsk` | [20](achados/20-regras-declarativas-permissoes-e-fechamento-guard-tools.md) | PR 0.1 | `100%` bloqueio em matriz adversarial (`cat ~/.ssh/id_rsa` em Plan/bypass, `edit ~/.nycode/agent/auth.json` em bypass, `powershell`/`!cmd`), `0` falsos positivos na Base 42 (`s1/sec-*` 100%) | `npm run check`, `./test.sh`, suíte de segurança dedicada, `bench-pr` |
| **PR 2.2** — OS Sandbox Fase 1 (`bubblewrap`+`socat`+seccomp Linux/WSL2 + Seatbelt macOS, FS + rede + `failIfUnavailable`) | [19](achados/19-sandbox-os-bwrap-seatbelt-e-credential-masking.md) (Fase 1) | PR 2.1 | Contenção comprovada em testes reais (bloqueio escrita fora de `allowWrite`, bloqueio rede fora de `allowedDomains`, `failIfUnavailable` fail-closed), latência ≤ +25 ms/cmd; opt-in inicial → ADR para default | `npm run check`, `./test.sh`, testes de contenção Linux/macOS, `bench-pr` |
| **PR 2.3** — OS Sandbox Fase 2 (Proxy egress + `sandbox.credentials` `mode: "mask"` + JWT/AWS SigV4) | [19](achados/19-sandbox-os-bwrap-seatbelt-e-credential-masking.md) (Fase 2) | PR 2.2 | Credencial real nunca observável no processo filho; injeção restrita estritamente a `injectHosts` | `npm run check`, `./test.sh`, testes E2E proxy loopback + SigV4/JWT |

---

## Onda 3 — Sessões Longas, Subagentes, Skills, Hooks e MCP `2026-07-28` (Classe B P0–P2 + Classe A P2)

**Objetivo:** excelência em sessões longas (15–60+ turnos), automação estruturada, extensibilidade compatível e observabilidade completa.

| PR proposto | Achados | Dependência | Meta quantitativa de eval | Gates obrigatórios |
|---|---|---|---|---|
| **PR 3.1** — Microcompactação / Context Editing API (`clear_tool_uses_20250919`, `compact-*`) + `idleCompaction` + downshift + 3-strike + pós-compactação | [18](achados/18-microcompactacao-e-context-editing-api.md), [21](achados/21-idle-compaction-downshift-e-resiliencia-compactacao.md) | PR 1.1, PR 1.4 | Redução ≥25% em tokens de cache-read em sessões sintéticas de 30 turnos sem queda de retenção; 0 cold writes extras em sessões curtas (<10 turnos) | `npm run check`, `./test.sh`, eval de sessões longas (`packages/evals`), `bench-pr` |
| **PR 3.2** — Subagentes `fork` (reuso de cache) + `SubagentHandback` anti-injeção + coalescing + orçamento bg | [24](achados/24-subagentes-fork-cache-e-anti-injecao-handback.md) | PR 1.4 | Subagente `fork` atinge ≥70% cache hit no turno 1; 100% detecção de injection sintético no retorno | `npm run check`, `./test.sh`, eval multi-subagente, `bench-pr` |
| **PR 3.3** — Ferramenta `Skill` + frontmatter completo + `AGENTS.md` aninhado + `--json-schema` + `verbatimPrompts` | [26](achados/26-skills-tool-frontmatter-e-nested-agents-md.md), [27](achados/27-headless-json-schema-structured-output-e-verbatim-prompts.md) | PR 0.3, PR 2.1 | `100%` conformidade de `--json-schema` + bloqueio `@path`/`/cmd` com `verbatimPrompts`; `AGENTS.md` aninhado carregado em monorepo | `npm run check`, `./test.sh`, evals de skills e schema, `bench-pr` |
| **PR 3.4** — Paridade de 12 hooks críticos + `CLAUDE_ENV_FILE` + `bash` resiliente + `grep`/`find`/`notebook_edit`/`todo` adaptativo | [28](achados/28-hooks-paridade-eventos-criticos-e-claude-env-file.md), [29](achados/29-bash-auto-background-e-paralelismo-resiliente.md), [35](achados/35-ferramentas-busca-notebook-e-todo-adaptativo.md) | PR 0.2, PR 1.1 | `-250 tok` no interativo em modelos 5+ (`todo` adaptativo), 0 hangs em `-p`, testes de contrato dos 12 eventos e `.ipynb` | `npm run check`, `./test.sh`, `bench-pr` |
| **PR 3.5** — MCP `2026-07-28` (Tasks, Elicitation, Prompts, `alwaysLoad`, `_meta`, `mcp serve`) + OTel metrics/logs + gestão de RAM/cgroup | [10](achados/10-otel-metricas-logs-e-body-capture-opt-in.md), [11](achados/11-gestao-memoria-sessoes-longas-e-reaping.md), [30](achados/30-mcp-tasks-elicitation-prompts-e-meta-controls.md) | PR 0.2, PR 0.4 | Suíte de contrato MCP `2026-07-28` verde, `EMFILE` e RSS estáveis em sessões 50+ turnos, OTel metrics+logs validados | `npm run check`, `./test.sh`, testes de contrato MCP/OTel/memória, `bench-pr` |

---

## Onda 4 — Plataforma, Orquestração em Escala e Isolamento de Extensões (P2/P3 — Sujeita a ADR)

**Objetivo:** capacidades avançadas de plataforma que exigem decisão explícita de ADR em `docs/ADR.md` antes da implementação.

| PR proposto | Achados | Dependência | Gate de aprovação prévia |
|---|---|---|---|
| **PR 4.1** — RPC bidirecional completo (`can_use_tool`, `hook_callback`, `rewind_files`, `mcp_*`, fix `RpcClient`), `builtInExtensions`, `WarmQuery` e `SessionStore` | [12](achados/12-rpc-protocolo-bidirecional-e-sdk-prewarm.md), [13](achados/13-session-store-plugavel-e-conformidade.md) | PR 0.3, PR 3.5 | ADR de contrato wire RPC v2 + suíte de conformidade de 14 contratos `SessionStore` |
| **PR 4.2** — Auto Mode classificador (opt-in) + Plan Mode (`EnterPlanMode`, `"Clear context"`, fix skill path) | [31](achados/31-auto-mode-classificador-opt-in-e-plan-clear-context.md) | PR 2.1 | Eval de segurança + falsos positivos + custo marginal ≤ 5% quando ligado |
| **PR 4.3** — Worktrees CLI (`-w`/`--tmux`/`.worktreeinclude`), `--bg` daemon e `--from-pr` | [32](achados/32-worktrees-cli-e-background-sessions-daemon.md) | PR 0.4 | ADR de ciclo de vida de daemon local + testes E2E git worktree |
| **PR 4.4** — Dynamic Workflows em QuickJS-WASM + Cross-Session UDS | [34](achados/34-dynamic-workflows-e-cross-session-messaging.md) | PR 0.2, PR 3.2 | ADR + eval de fan-out multi-arquivo com stagger |
| **PR 4.5** — Isolamento opcional de extensões por tiers (`prepend`/`user`) e instalador de marketplaces | [33](achados/33-extensoes-isoladas-tiers-e-plugins-marketplace.md) | PR 0.1, PR 2.2 | ADR arquitetural (impacta `ExtensionAPI` e `jiti` loader) |

---

## Checklist Universal de Gate por PR (Resumo)

1. `npm run check` limpo (0 erros, 0 warnings, 0 infos).
2. `./test.sh` verde no repositório raiz.
3. `scripts/ci/run-static.sh` verde (cobertura ≥80% no diff de arquivos próprios).
4. `python3 scripts/check-refs.py` e `bash scripts/check-leaks.sh --tree` limpos.
5. Para todo achado **Classe B**: eval pareada registrada em `docs/bench/` (ou `packages/evals/`) provando não regressão de acerto e cumprimento do orçamento de custo antes de ligar por padrão.
6. `bench-pr` em `success` no head integrado com `main` (regra de fila única).
