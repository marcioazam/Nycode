# Auditoria Técnica: Claude Code (`v2.1.332`) vs `nycode` (`34ac275fc`)

Scan total da superfície pública do Claude Code (`© Anthropic PBC. All rights reserved.`) comparado linha a linha ao `nycode` (`origin/main` `34ac275fc`). Escopo **100% documental** em worktree dedicada — zero alterações em código, testes, prompts ou configurações do `nycode`, zero execução de sessões do Claude Code ou de benchmarks, e zero leitura de bundle minificado ou material vazado.

Premissa medida (veredito `docs/bench/sota-2026-11-25.md`): o `nycode` já **empata estatisticamente em acerto** com o Claude Code e custa **0,46× a 0,65×** do concorrente. O objetivo desta auditoria é apontar, com evidência citada, linha citada e token medido, **onde o Claude Code ainda ganha** e **como o `nycode` passa à frente sem piorar o custo × benefício**.

---

## 1. Versões, Tags, SHAs e Regra de Fonte

| Artefato | Tag / Versão | Commit SHA / Origem | Licença |
|---|---|---|---|
| `anthropics/claude-code` | `v2.1.332` | `eb8e6d253d0dbee6e52fb0d5fdcb72c9396fe3e8` (`~/source/claude-code-ref`, read-only) | Proprietária (`LICENSE.md:1`, Commercial ToS) |
| `anthropics/claude-agent-sdk-typescript` | `v0.3.332` | `e774912de028d8510dd353577571cc957efa028b` (`~/source/claude-agent-sdk-ts-ref`, read-only) | Proprietária (`LICENSE.md:1`, Commercial ToS) |
| `anthropics/claude-agent-sdk-python` | `v0.2.189` | `6c1b03f920981a5e93efae884a31fadbfabb9418` (`~/source/claude-agent-sdk-py-ref`, read-only) | MIT (`LICENSE:1-21`) |
| CLI instalada (`--help` / `--version` somente) | `2.1.332` | `~/.local/bin/claude` (20 capturas `--help`; 0 sessões) | Proprietária |
| Documentação oficial + Schema | Coleta `2026-11-29` | `code.claude.com/docs/sitemap.xml` (`2.629` URLs), `llms.txt`, `platform.claude.com/sitemap.xml` (`5.002` URLs), `json.schemastore.org/claude-code-settings.json` | Docs oficiais HTTP 200 |
| Dados de bench guardados | `cc-vanilla 2.1.323` vs `nycode 2.0.2/2.0.3` | `~/.local/state/bench/` + `docs/bench/` (155 tarefas, 100% transcritos auditados; **não pareado no tempo**) | Dados locais (sem segredos) |
| `nycode` auditado | `origin/main` (pós-PR #456) | `34ac275fc223f573a27f8d7efafa2ffb53bbed1c` (`~/source/nycode-audit-claudecode`) | Repositório local |

**Regra de fonte e clean-room:** apenas as 6 fontes públicas autorizadas foram consultadas; todos os clones foram triados com `presente-de-grego` e varredura Unicode antes da leitura ([fontes.md](fontes.md)). **Nenhum código do Claude Code (inclusive `mods/` e plugins públicos) é portável** — toda proposta abaixo é estritamente clean-room a partir do comportamento documentado.

---

## 2. Método e Reconciliação 100%

A auditoria executou **6 lanes paralelas** consolidadas e reconciliadas mecanicamente contra os índices primários:

| Superfície inventariada | Universo exato | Cobertura verificada | Documento |
|---|---:|---:|---|
| 3 clones públicos (`git ls-files`) | **3.603** arquivos (`3.405 + 37 + 161`) | **3.603 / 3.603 (100%)** | [superficie.md](superficie.md) + `superficie/mods-*.md` |
| Documentação oficial (`sitemap.xml` + `llms.txt` + API) | **2.667** URLs relevantes (`236` canônicas EN + `2.431` espelhos) | **2.667 / 2.667 (100%)** | [superficie.md](superficie.md) §5 |
| CLI `--help` + `settings-schema.json` | `84` flags (`66` raiz + `16` SDK), `18` subcomandos, `142` props, `340` env vars | **100%** | [superficie.md](superficie.md) §§6–7 |
| `CHANGELOG.md` integral (`0.2.21` → `2.1.332`) | **448** versões, **10.607** bullets (`11.952` linhas) + SDKs (`1.355` bullets) | **448 / 448 (100%)** | [changelog.md](changelog.md) + `changelog/*.md` |
| Bench guardado (`cc-vanilla` vs `nycode`/Nycode pré-migração) | **6** conjuntos, **155** tarefas (`Base 42`, `Hard 12`, `TB2-24`, `TB2-49`, `Opus-22`, `TB41-6`) | **155 / 155 (100%)** | [comportamento.md](comportamento.md) |
| Harness `nycode` (`origin/main` `34ac275fc`) | `codegraph` (`5.726` arquivos, `state: complete`) + leitura direta + `tiktoken` (`o200k`/`cl100k`) | Todas as 6 áreas verificadas | [matriz.md](matriz.md) + [achados/](achados/) |

---

## 3. Resumo Executivo e Contagem `A / B / C`

Foram avaliadas **61 frentes técnicas concretas**:

- **Classe A — `14` achados (`0` tokens extras, sem mudar comportamento do modelo/prompt/schema/loop):**
  - **P0 (`5`)**: hardening `/diff` Git RCE + bidi `U+202E` ([01](achados/01-hardening-diff-git-e-sanitizacao-bidi.md)), conectar `--mcp-config`/`managed-mcp.json` ([02](achados/02-conectar-mcp-config-strict-e-managed-mcp.md)), `--ignore-scripts` + `disableBypassPermissionsMode` + pin `env-settings` + precedência managed/hooks ([03](achados/03-fechar-brechas-guard-bypass-e-env-pinning.md)), fix `codemode` `timeout: Infinity` + guarda FIFO 20s/`/dev`/symlinks ([04](achados/04-timeout-codemode-e-fifo-guard-io.md)), exit code `1` em `--mode json` + fix stdin `-p` + schema sync ([05](achados/05-exit-code-json-e-headless-noninteractive-guards.md)).
  - **P1 (`5`)**: fix `git-checkpoint` baselines vazios/`/fork` ([06](achados/06-correcao-git-checkpoint-baselines-e-fork.md)), anti-DoS 50K em hooks/MCP + `<system-reminder>` + invisíveis `MEMORY.md` ([07](achados/07-limites-anti-dos-hooks-e-mcp-stdio.md)), contabilidade unificada + `last_miss_cause` ([08](achados/08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md)), CLI `--max-budget-usd`/`--max-turns`/`--bare`/`--safe-mode`/`--restricted`/`doctor`/`purge` ([09](achados/09-cli-governanca-orcamento-bare-e-safe-mode.md)), lote 6 bugs menores (`output-styles` Default, LSP sem sleep 1,5s, `getShellConfig`, `CHILD_TOOL_NAMES`, Vim `ctrl+r`) ([14](achados/14-corrigir-bugs-menores-output-style-lsp-e-shell.md)).
  - **P2/P3 (`4`)**: OTel metrics/logs/`RAW_API_BODIES` opt-in ([10](achados/10-otel-metricas-logs-e-body-capture-opt-in.md)), gestão de RAM 30s idle/EMFILE/cgroup Linux ([11](achados/11-gestao-memoria-sessoes-longas-e-reaping.md)), RPC bidirecional/`RpcClient`/`WarmQuery` ([12](achados/12-rpc-protocolo-bidirecional-e-sdk-prewarm.md)), `SessionStore` plugável ([13](achados/13-session-store-plugavel-e-conformidade.md)).
- **Classe B — `21` achados (mexem em tokens, prompt, schema, output, loop, permissões em runtime ou sandbox; todos exigem eval pareada):**
  - **P0 (`6`)**: enxugar prefixo ocioso `-1.000` a `-1.850 tok` + fix `forceSystemPrompt` ([15](achados/15-enxugar-prefixo-ocioso-e-corrigir-force-system-prompt.md)), `read` com números de linha/binário/PDF ([16](achados/16-read-com-numeros-de-linha-e-guarda-binario-pdf.md)), `--fallback-model` + `model_refusal_fallback` ([17](achados/17-fallback-automatico-modelo-e-recusa.md)), microcompactação + Context Editing API ([18](achados/18-microcompactacao-e-context-editing-api.md)), OS Sandbox `bwrap`/Seatbelt + credential masking ([19](achados/19-sandbox-os-bwrap-seatbelt-e-credential-masking.md)), fechar 3 brechas do guard + `permissions.{allow,ask,deny}`/`dontAsk` ([20](achados/20-regras-declarativas-permissoes-e-fechamento-guard-tools.md)).
  - **P1 (`7`)**: `idleCompaction` + downshift + 3-strike ([21](achados/21-idle-compaction-downshift-e-resiliencia-compactacao.md)), `/btw` cacheado + snapshot + boundary + jitter `/loop` + stagger fan-out ([22](achados/22-higiene-prompt-cache-snapshot-boundary-e-btw.md)), `web_fetch`/`session-title` em modelo barato + `web_search` deferred ([23](achados/23-webfetch-modelo-barato-e-websearch-nativo.md)), subagentes `fork` (reuso de cache) + `SubagentHandback` ([24](achados/24-subagentes-fork-cache-e-anti-injecao-handback.md)), `edit` `replace_all`/atômico/fix fuzzy/read-before-edit ([25](achados/25-edit-replace-all-escrita-atomica-e-read-before-edit.md)), `Skill` tool + frontmatter + `AGENTS.md` aninhado ([26](achados/26-skills-tool-frontmatter-e-nested-agents-md.md)), `--json-schema` + `verbatimPrompts` ([27](achados/27-headless-json-schema-structured-output-e-verbatim-prompts.md)).
  - **P2/P3 (`8`)**: 12 eventos críticos de hook + `CLAUDE_ENV_FILE` ([28](achados/28-hooks-paridade-eventos-criticos-e-claude-env-file.md)), `bash` resiliente/paralelismo ([29](achados/29-bash-auto-background-e-paralelismo-resiliente.md)), MCP `2026-07-28` Tasks/Elicitation/Prompts/`serve` ([30](achados/30-mcp-tasks-elicitation-prompts-e-meta-controls.md)), Auto Mode opt-in + Plan Mode ([31](achados/31-auto-mode-classificador-opt-in-e-plan-clear-context.md)), Worktrees CLI + `--bg` daemon ([32](achados/32-worktrees-cli-e-background-sessions-daemon.md)), isolamento opcional de extensões por tiers ([33](achados/33-extensoes-isoladas-tiers-e-plugins-marketplace.md)), Dynamic Workflows em QuickJS + cross-session UDS ([34](achados/34-dynamic-workflows-e-cross-session-messaging.md)), `grep`/`find`/`notebook_edit`/`todo` adaptativo `-250 tok` ([35](achados/35-ferramentas-busca-notebook-e-todo-adaptativo.md)).
- **Classe C — `26` rejeitados** ([rejeitados.md](rejeitados.md)): `5` piores ou revertidos pelo próprio CC (como TTL 1h em `-p`, 27 tools em `-p` e stub `"file unchanged"`), `9` já cobertos igual/melhor no `nycode`, `6` proprietários/nuvem Anthropic e `6` fora do PRD/baixo retorno.

---

## 4. Onde o Claude Code Ainda Ganha (Top 10 com Evidência)

1. **OS Sandboxing real + Credential Masking (`bubblewrap`/Seatbelt + `sandbox.credentials.mask` + SigV4/JWT + cgroup Linux)** — 96 itens no `CHANGELOG.md` (`2.0.24`→`2.1.332`), `sandboxing.md`, `settings-schema.json:3077-3351`. O `nycode` tem **zero** sandbox de SO (`extensions/claude-compat/matrix.ts:251`, `plan-mode/utils.ts:245-247`). → [Achado 19](achados/19-sandbox-os-bwrap-seatbelt-e-credential-masking.md).
2. **Microcompactação / Context Editing server-side (`context_management`: `clear_tool_uses_20250919`, `compact-*`) + `idleCompaction` pré-TTL 1h** — `llm-gateway-protocol.md:221`, `costs.md:51`, `settings-reference.md`, `CHANGELOG` `2.1.290`/`299`/`301`/`332`. O `nycode` não envia `context_management` (`packages/ai/src/api/anthropic-messages.ts`) e retém 100% dos `tool_result` antigos até 250k tokens. → [Achados 18](achados/18-microcompactacao-e-context-editing-api.md) e [21](achados/21-idle-compaction-downshift-e-resiliencia-compactacao.md).
3. **Recuperação automática de recusa e indisponibilidade (`model_refusal_fallback` + `--fallback-model`)** — **provado no bench TB2**: em `s2/vulnerable-secret`, o CC venceu **3/3** fazendo fallback automático `claude-sonnet-5-5 → claude-sonnet-5` (`vulnerable-secret__LskEnQE/agent/claude-code.txt:7-10`), enquanto Nycode pré-migração abortou **0/3** no turno 2 (e perdeu 1 rep em `feal-differential-cryptanalysis`); `cli-help/root.txt:95`. Ausente no `nycode`. → [Achado 17](achados/17-fallback-automatico-modelo-e-recusa.md).
4. **Números de linha no `Read` + guarda de binário/FIFO + PDF (`pages`) + `allow_large`** — **provado no bench Base 42**: **7 de 12 falhas (58%)** do `nycode` baseline k12 ocorreram em `s1/out-ui-review` (CC **2/2** vs `nycode` **5/12**) por deslocamento aritmético ao concatenar arquivos com `cat -n *` (`comportamento.md` §5.1). `core/tools/read.ts:130-227,327-343` omite números de linha, não barra binários nem FIFOs e não lê PDF. → [Achados 04](achados/04-timeout-codemode-e-fifo-guard-io.md) e [16](achados/16-read-com-numeros-de-linha-e-guarda-binario-pdf.md).
5. **Regras declarativas `permissions.{allow,ask,deny}` + fechamento de brechas do guard nativo** — `permissions.md`, `auto-mode-config.md`, `settings-schema.json:5-30,1927-2003`. No `nycode`, `checkBash` ignora `readDenied` (deixa `cat ~/.ssh/id_rsa`/`.env` passar em Plan Mode e `bypass`), `rules/edit.ts:28-55` nunca retorna `"deny"`, `GUARDED_TOOLS` (`gate.ts:12`) omite `powershell`/`find`/`ls`/`web_*`/`subagent`/`codemode`/`mcp__*`, e não há regras configuráveis em settings. → [Achados 20](achados/20-regras-declarativas-permissoes-e-fechamento-guard-tools.md) e [31](achados/31-auto-mode-classificador-opt-in-e-plan-clear-context.md).
6. **Hardening de `/diff` (Git RCE + Trojan Source `U+202E`), `env-settings` pinning e `--ignore-scripts`** — `mods/diff/hooks/git/argv/diff-leading-args.ts:11-23` + 5 testes `U+202E` vs `extensions/ui/diff.ts:70-74,91` (chama `git diff` sem flags defensivas nem strip bidi); `mods/sec-default/hooks/policy/*.ts` vs `extensions/env-settings/index.ts:129-156` (não pina `LD_PRELOAD`/`NODE_OPTIONS`/`BASH_ENV`/`ANTHROPIC_BASE_URL`/`NODE_EXTRA_CA_CERTS`); `core/package-manager.ts:2036-2084` sem `--ignore-scripts`. → [Achados 01](achados/01-hardening-diff-git-e-sanitizacao-bidi.md) e [03](achados/03-fechar-brechas-guard-bypass-e-env-pinning.md).
7. **Subagentes `fork` com reuso de prompt cache + stagger de fan-out + `SubagentHandback` anti-injeção** — `sub-agents.md`, `workflows.md` (`CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS=5000`), `CHANGELOG` `2.1.232`/`271`. No `nycode`, todo subagente paga contexto frio sem reuso de cache do pai e retorna texto sem varredura anti-injeção (`extensions/subagent/core/child.ts`). → [Achados 22](achados/22-higiene-prompt-cache-snapshot-boundary-e-btw.md) e [24](achados/24-subagentes-fork-cache-e-anti-injecao-handback.md).
8. **Automação Headless e SDK programático (`--json-schema`, `--max-budget-usd`, `--max-turns`, `--bare`, RPC bidirecional `can_use_tool`/`hook_callback`, `WarmQuery`/`SpareProcess`, `SessionStore`)** — `claude-agent-sdk-py/_internal/query.py:339-924`, `typescript.md`, `cli-help/root.txt`. No `nycode`, `--mode json` retorna `exit 0` em erro (`modes/print-mode.ts:145-168`), `--mcp-config`/`managed-mcp.json` estão desconectados de `extensions/mcp/config.ts:145-158` e `RpcClient` ignora `extension_ui_request` (`rpc-client.ts:523-543`). → [Achados 02](achados/02-conectar-mcp-config-strict-e-managed-mcp.md), [05](achados/05-exit-code-json-e-headless-noninteractive-guards.md), [09](achados/09-cli-governanca-orcamento-bare-e-safe-mode.md), [12](achados/12-rpc-protocolo-bidirecional-e-sdk-prewarm.md), [13](achados/13-session-store-plugavel-e-conformidade.md) e [27](achados/27-headless-json-schema-structured-output-e-verbatim-prompts.md).
9. **Extensibilidade avançada: 34 eventos de hook (vs 14), ferramenta `Skill` (20 campos), `MCP Tasks`/`Elicitation`/`Prompts` e `mods/` por tiers** — `hooks.md` (19 eventos ausentes no `nycode`), `skills.md` (`skills-compat/index.ts:428-470` ignora `allowed-tools`/`model`/`effort`/`paths`; `nested.ts:91` omite `AGENTS.md`), `mcp.md` (rev `2026-07-28`), `mods/types/claude-code.d.ts`. → [Achados 26](achados/26-skills-tool-frontmatter-e-nested-agents-md.md), [28](achados/28-hooks-paridade-eventos-criticos-e-claude-env-file.md), [30](achados/30-mcp-tasks-elicitation-prompts-e-meta-controls.md) e [33](achados/33-extensoes-isoladas-tiers-e-plugins-marketplace.md).
10. **Ferramentas Web econômicas (`WebFetch` em Haiku + `WebSearch`) e Telemetria OTel completa (`metrics`/`logs`/`OTEL_LOG_RAW_API_BODIES`/`last_miss_cause`)** — **provado no bench TB2**: `s2/mteb-leaderboard` CC **1/3** com `WebFetch` sumarizado em Haiku (`$0,0002–$0,0009`) vs Nycode pré-migração **0/3**. No `nycode`, `extensions/web/index.ts:524` roda no `ctx.model` caro, `web_search` vem desligado (`:431-469`), `packages/telemetry` está órfão e `/btw` usa `cacheRetention: "none"` (`ui/btw.ts:92`). → [Achados 08](achados/08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md), [10](achados/10-otel-metricas-logs-e-body-capture-opt-in.md), [22](achados/22-higiene-prompt-cache-snapshot-boundary-e-btw.md) e [23](achados/23-webfetch-modelo-barato-e-websearch-nativo.md).

---

## 5. Como o `nycode` Passa à Frente (Sem Piorar Custo × Benefício)

1. **Defender e ampliar a vantagem estrutural de custo (`0,46×–0,65×` → meta `0,35×–0,50×` CC):**
   - **Nunca** ligar TTL 1h (`ephemeral_1h`) em `-p` ou subagentes: a forense provou que **42%–53%** do sobrepreço do CC em suítes limpas vem exatamente do prêmio de +60% do TTL 1h em execuções curtas ([comportamento.md](comportamento.md) §3).
   - **Cortar `1.000–1.850` tokens de prefixo morto** ([Achado 15](achados/15-enxugar-prefixo-ocioso-e-corrigir-force-system-prompt.md) + [35](achados/35-ferramentas-busca-notebook-e-todo-adaptativo.md)): remover `forceSystemPrompt` em `headless-lean`/`adddir` (restaurando `inline-tools-2026-09-15` e evitando vazamento de `<docs>`), tirar `monitor` do `-p` (`-357 tok`), desligar `lsp_*` quando `lsp.json` não tem servidores (`-476 tok`), enxugar `ponytail` (`-649 tok` hoje = 48,2% do system prompt `-p`), e tornar `todo` adaptativo em modelos 5+ (`-250 tok`). O prefixo `-p` cai de `2.777` para `~1.400–1.750` tokens (**10×–12× menor** que o turno 1 do CC).
   - **Economizar em sessões longas e chamadas laterais:** `/btw` reutilizando prefix cache ([Achado 22](achados/22-higiene-prompt-cache-snapshot-boundary-e-btw.md)), `web_fetch(prompt)` e `session-title` em modelo barato ([Achado 23](achados/23-webfetch-modelo-barato-e-websearch-nativo.md)), microcompactação/Context Editing API ([Achado 18](achados/18-microcompactacao-e-context-editing-api.md)), `idleCompaction` em sessões interativas ≥200K ([Achado 21](achados/21-idle-compaction-downshift-e-resiliencia-compactacao.md)) e subagentes `fork` + stagger paralelo ([Achados 22 e 24](backlog.md)).
2. **Converter o empate estatístico de acerto em vantagem real:**
   - Números de linha no `read` ([Achado 16](achados/16-read-com-numeros-de-linha-e-guarda-binario-pdf.md)) atacam **58% (7/12)** das falhas do baseline k12 (`s1/out-ui-review`).
   - `model_refusal_fallback` + `--fallback-model` ([Achado 17](achados/17-fallback-automatico-modelo-e-recusa.md)) eliminam aborts de recusa que deram 3/3 ao CC no TB2 (`vulnerable-secret`).
   - `web_fetch` barato + `web_search` deferred ([Achado 23](achados/23-webfetch-modelo-barato-e-websearch-nativo.md)) e `edit` `replace_all`/atômico/sem colisão fuzzy ([Achado 25](achados/25-edit-replace-all-escrita-atomica-e-read-before-edit.md)) eliminam falhas em tarefas com pesquisa externa e refactors repetitivos.
3. **Vencer também em segurança e confiabilidade operacional:**
   - Entregar Onda 0 (14 Classe A, `0` tokens) imediatamente, seguida de Onda 2 (fechar as 3 brechas do guard + regras declarativas + OS Sandbox `bwrap`/Seatbelt + credential masking).
4. **Provar estatisticamente fora das suítes saturadas:**
   - Sem rerodar o `cc-vanilla`, medir `nycode 2.0.x` nas tarefas já congeladas de TB2 Amostras 1 e 2 (`24` e `49×3`, ver [protocolo-observacao.md](protocolo-observacao.md) M1/M2) e, se o dono aprovar, executar as sondas P1–P5 via `OTEL_LOG_RAW_API_BODIES=file:<dir>` (`~$1–$2`) para fechar as 6 lacunas de wire.

---

## 6. Índice Completo dos Documentos da Auditoria

| Documento | Conteúdo |
|---|---|
| [superficie.md](superficie.md) | Inventário 100% reconciliado dos `3.603` arquivos (`git ls-files` dos 3 clones, com partições em [superficie/mods-easel.md](superficie/mods-easel.md), [superficie/mods-diff.md](superficie/mods-diff.md), [superficie/mods-sec-telemetry-outros.md](superficie/mods-sec-telemetry-outros.md)), `2.667` URLs de docs oficiais (`236` canônicas + `2.431` espelhos), CLI `--help` (`84` flags + `18` subcomandos) e `settings-schema.json` (`142` props, `340` env vars) |
| [changelog.md](changelog.md) | Cobertura integral das **448 / 448** versões (`0.2.21` → `2.1.332`), `4.244` linhas não-bugfix/resumo + partições integrais dos `10.607` bullets em [changelog/0.2-a-2.0.md](changelog/0.2-a-2.0.md), [changelog/2.1.0-a-2.1.199.md](changelog/2.1.0-a-2.1.199.md), [changelog/2.1.200-a-2.1.299.md](changelog/2.1.200-a-2.1.299.md) e [changelog/2.1.300-a-2.1.332.md](changelog/2.1.300-a-2.1.332.md), mais internos dos SDKs |
| [matriz.md](matriz.md) | Matriz comparativa em 10 colunas cobrindo Tools, Contexto, Controle, Extensão, Sessão & Ops e Comportamento Medido |
| [comportamento.md](comportamento.md) | Forense completa dos benchmarks guardados (155 tarefas em 6 conjuntos, decomposição exata `$0,0000` de custo, mix de tools, 36 tarefas divergentes com transcritos citados e tabelas tarefa a tarefa) |
| [protocolo-observacao.md](protocolo-observacao.md) | Proposta **não executada** para medir as 6 lacunas inobserváveis no fio (`OTEL_LOG_RAW_API_BODIES=file:<dir>` + proxy loopback opcional), estimativa em US$, riscos de ToS e itens que exigem aprovação do dono |
| [backlog.md](backlog.md) | Lista priorizada dos `35` achados (`14` Classe A primeiro, depois `21` Classe B por benefício/custo) |
| [plano-execucao.md](plano-execucao.md) | 5 ondas de execução com grafo de dependências, PRs propostos, metas quantitativas e gates |
| [rejeitados.md](rejeitados.md) | Os `26` itens Classe C descartados com evidência e justificativa objetiva |
| [fontes.md](fontes.md) | SHAs, licenças, triagem `presente-de-grego`, stats do `codegraph`, URLs HTTP 200, buscas web, afirmações não verificadas de terceiros e lacunas declaradas |
| `achados/01..35-*.md` | 35 especificações individuais clean-room prontas para execução futura (ver índices em [backlog.md](backlog.md)) |
| [STATUS.md](STATUS.md) | Rastreabilidade completa da execução dos `35 / 35` achados (commits, arquivos e suítes de teste) |

---

## 7. Comandos de Verificação Mecânica

```bash
# 1. Conferir que nada fora de docs/audits/claudecode-vs-nycode/ foi alterado
git diff --stat origin/main -- . ':!docs/audits/claudecode-vs-nycode'

# 2. Conferir classificação não-funcional para bench-pr
python3 bench/run.py affects --base origin/main --head HEAD

# 3. Conferir referências, resíduos, critérios e vazamentos
python3 scripts/check-refs.py
python3 scripts/ci/lint/residuo/residuo.py --root .
python3 scripts/ci/lint/criterio2/criterio2.py --root .
bash scripts/check-leaks.sh --tree
```
