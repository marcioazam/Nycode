# Fontes, Rastreabilidade, Triagem, Medições e Lacunas

Registro completo de versões, tags, SHAs, triagem de segurança (`presente-de-grego`), consultas estruturais (`codegraph`), buscas web, URLs oficiais verificadas (HTTP 200), metodologia determinística de tokens, afirmações não verificadas de terceiros e lacunas declaradas da auditoria Claude Code vs `nycode`.

---

## 1. Repositórios, Versões, Tags, SHAs e Licenças

| Artefato | Localização / Origem | Tag / Ref | Commit SHA | Licença verificada | Modo de acesso |
|---|---|---|---|---|---|
| `anthropics/claude-code` | Clone raso `--depth 1` em `~/source/claude-code-ref` | `v2.1.332` | `eb8e6d253d0dbee6e52fb0d5fdcb72c9396fe3e8` | Proprietária: `© Anthropic PBC. All rights reserved.` (`LICENSE.md:1`, Anthropic Commercial ToS) | Somente leitura; nenhuma instalação, script, hook ou sessão executada |
| `anthropics/claude-agent-sdk-typescript` | Clone raso `--depth 1` em `~/source/claude-agent-sdk-ts-ref` | `v0.3.332` | `e774912de028d8510dd353577571cc957efa028b` | Proprietária: `© Anthropic PBC. All rights reserved.` (`LICENSE.md:1`, Anthropic Commercial ToS) | Somente leitura; nenhuma instalação ou script executado |
| `anthropics/claude-agent-sdk-python` | Clone raso `--depth 1` em `~/source/claude-agent-sdk-py-ref` | `v0.2.189` (tag obj `004e739d`) | `6c1b03f920981a5e93efae884a31fadbfabb9418` | MIT (`LICENSE:1-21`) | Somente leitura; nenhuma instalação ou script executado |
| CLI `claude` instalada localmente | `~/.local/bin/claude` | `2.1.332 (Claude Code)` | N/A (binário distribuído) | Proprietária (Anthropic Commercial ToS) | Apenas `--version`, `--help` e `<subcomando> --help` (20 capturas); **nenhuma sessão, `-p`, SDK ou leitura de bundle minificado** |
| `nycode` (base auditada) | Worktree dedicada `~/source/nycode-audit-claudecode` (branch `docs/claudecode-vs-nycode-audit`) | `origin/main` (pós-PR #456) | `34ac275fc223f573a27f8d7efafa2ffb53bbed1c` | Conforme raiz do repositório | Escrita restrita exclusivamente a `docs/audits/claudecode-vs-nycode/` |
| `nycode` (checkout principal) | `~/source/nycode` | Working tree local | N/A | Conforme raiz do repositório | Somente leitura para índice `codegraph` e docs locais (`docs/{README,PRD,ADR,MEMORY}.md`) |
| Dados de benchmark guardados | `~/.local/state/bench/` + `docs/bench/` | `cc-vanilla` `2.1.323` (2026-11-14..17); `nycode` `2.0.2`/`2.0.3` (2026-11-24..27); `origem-vanilla` `1.5.2` | Ver [comportamento.md](comportamento.md) | Dados locais do dono | Somente leitura; nenhuma rodada executada; nenhuma chave/token/header copiado |

---

## 2. Triagem de Segurança nos Clones (`presente-de-grego` e Unicode)

Antes de abrir `.claude/`, `CLAUDE.md`, `.claude-plugin/` ou `.devcontainer/` em qualquer um dos três clones, executamos `python3 ~/.nycode/agent/skills/presente-de-grego/scripts/grego.py` e uma varredura de caracteres invisíveis/bidi/tags Unicode (`U+200B..200F`, `U+202A..202E`, `U+2060..206F`, `U+FEFF`, `U+E0000..E007F`) em 100% dos arquivos de texto dos três repositórios:

| Clone | Saída `grego.py` | Arquivos com bidi/zero-width | Revisão manual de `.claude/`, `CLAUDE.md`, `.claude-plugin/`, `.devcontainer/` |
|---|---|---|---|
| `claude-code-ref` (`v2.1.332`) | `0 finding(s)` | **3 arquivos** — todos testes unitários intencionais de sanitização Trojan Source (`U+202E`) em `mods/diff/tests/{register.test.ts,backend/vcs-backend-of.test.ts,views/pane-view.test.ts}` | Lidos manualmente (`CLAUDE.md`, `.claude/commands/*`, `.claude-plugin/marketplace.json`, `.devcontainer/*`): benignos (regras de hardening de CI, comandos de triagem, firewall de egress de container). Nenhum executado. |
| `claude-agent-sdk-ts-ref` (`v0.3.332`) | `0 finding(s)` | `0` | Lidos manualmente (`CLAUDE.md`, `.claude/commands/label-issue.md`, `LICENSE.md`): benignos. Nenhum executado. |
| `claude-agent-sdk-py-ref` (`v0.2.189`) | **4 findings**: `HIGH hook-command` (`.claude/settings.json:1` roda `ruff`), `HIGH remote-exec` (`.claude/skills/verify/SKILL.md:14` e `scripts/download_cli.py:104` citam `curl https://claude.ai/install.sh \| bash`), `MEDIUM credential-path` (`scripts/trust_workspace.py:16` cita `~/.claude.json`) | `0` | Lidos manualmente: ferramental de desenvolvimento/release do próprio SDK (`SKILL.md` inclusive alerta para nunca rodar o instalador real). Clone mantido estritamente read-only e nunca aberto em sessão interativa nem executado. |

---

## 3. Exploração Estrutural do `nycode` (`codegraph`)

Antes de recorrer a `rg`, consultamos o índice `codegraph` (`v1.6.4`, backend `node-sqlite` WAL) em `~/source/nycode`:

- **`codegraph status --json`:** `state: "complete"`, `pendingChanges: { added: 0, modified: 0, removed: 0 }`, `reindexRecommended: false`, `5.726` arquivos indexados (`4.514` TypeScript, `898` Python, `129` TSX, `111` JS, `27` Swift, `21` YAML, `17` Rust, `8` C, `1` Objective-C), `115.973` nós e `440.449` arestas (`520,4 MB`).
- **Consultas executadas:** `codegraph explore` para núcleo/loop (`buildSystemPrompt createCodingTools AgentSession compact`, 570 linhas), permissões/hooks (`permissions native guard hooks settings manager`, 602 linhas) e subagentes/MCP (`subagent fleet worktree background tool_search mcp`, 493 linhas), seguidas de leitura direta linha a linha dos arquivos na worktree limpa `~/source/nycode-audit-claudecode` (`origin/main` `34ac275fc`).
- **Classificação de confiança:** `pass` no checkout principal, com **100% das citações `arquivo:linha` desta auditoria validadas diretamente contra os arquivos reais do commit `34ac275fc`** na worktree `~/source/nycode-audit-claudecode`.

---

## 4. Documentação Oficial, Sitemaps, Schema e Buscas Web (Coleta em 2026-11-29)

### 4.1 Provedores de Busca e Download Direto

- **Perplexity MCP:** não estava exposto como ferramenta MCP nesta sessão de execução (serviço `mcp-perplexity` local não foi sondado diretamente fora das ferramentas sancionadas). **Lacuna registrada e mitigada** por:
  1. Download HTTP direto (HTTP 200) de **100%** dos sitemaps XML oficiais, índices `llms.txt`, JSON Schema oficial e todas as **236 páginas canônicas** em Markdown diretamente dos hosts oficiais `code.claude.com`, `platform.claude.com` e `json.schemastore.org`;
  2. **2 consultas independentes via `search_web`** (Google Vertex AI Search / grounding) cobrindo `platform.claude.com/docs` e `code.claude.com/docs` para confirmar ausência de seções órfãs fora dos sitemaps;
  3. Verificação via `git ls-remote` nos três repositórios oficiais da Anthropic no GitHub.

### 4.2 URLs de Metadados e Sitemaps Verificadas (HTTP 200 em 2026-11-29)

| Artefato | URL oficial | Status HTTP | Tamanho | Notas de reconciliação |
|---|---|---:|---:|---|
| Sitemap `code.claude.com/docs` | `https://code.claude.com/docs/sitemap.xml` | 200 | 346.321 B | **2.629 URLs** = **220** canônicas `en/` + **2.409** espelhos traduzidos (`11 idiomas × 219 páginas`; `changelog` só existe em `en/`) |
| Índice `llms.txt` `code.claude.com` | `https://code.claude.com/docs/llms.txt` | 200 | 53.605 B | **221 URLs** = as mesmas 220 `en/` do sitemap + **1** extra (`https://code.claude.com/docs/en/claude-tag.md` → redirect 307 para `https://claude.com/docs/claude-tag/overview`, HTTP 200) |
| Sitemap `platform.claude.com` | `https://platform.claude.com/sitemap.xml` | 200 | 497.545 B | **5.002 URLs** totais; filtro `claude-code`/`agent-sdk` = **26 URLs** (**4** canônicas EN + **22** espelhos traduzidos). Confirmado que `https://platform.claude.com/docs/en/agent-sdk/overview` retorna **HTTP 307** redirecionando para `https://code.claude.com/docs/en/agent-sdk/overview` (as 32 páginas do Agent SDK vivem agora dentro de `code.claude.com/docs/en/agent-sdk/*`) |
| Índice `llms.txt` `platform.claude.com` | `https://platform.claude.com/docs/llms.txt` | 200 | 109.264 B | Identificou as **11 páginas de API de suporte** baixadas em Markdown (`compaction*` ×6, `context-editing`, `prompt-caching`, `tool-search-tool`, `memory-tool`, `tool-use-with-prompt-caching`) |
| Settings JSON Schema | `https://json.schemastore.org/claude-code-settings.json` | 200 | 234.064 B | 4.305 linhas, Draft-07, 142 propriedades top-level, 3 `$defs`, 31 eventos de hook, 340 vars em `env.properties`, 27 chaves managed-only |

### 4.3 Páginas Oficiais de Referência Primária (Subconjunto Principal Citado na Matriz — Todas HTTP 200; Catálogo 100% em [superficie.md](superficie.md))

- Ferramentas e loop: `https://code.claude.com/docs/en/tools-reference.md`, `how-claude-code-works.md`, `sub-agents.md`, `agent-teams.md`, `workflows.md`, `code-mode.md`, `cross-session-messaging.md`, `scheduled-tasks.md`, `goal.md`, `worktrees.md`, `channels.md`, `channels-reference.md`, `advisor.md`, `artifacts.md`.
- Contexto, memória e cache: `https://code.claude.com/docs/en/memory.md`, `context-window.md`, `prompt-caching.md`, `model-config.md`, `fast-mode.md`, `best-practices.md`, `llm-gateway-protocol.md`, `costs.md`, e na Platform API: `https://platform.claude.com/docs/en/build-with-claude/{context-editing,compaction,compaction-threshold,compaction-background,compaction-on-demand,compaction-keep-recent-turns,compaction-thinking-blocks,prompt-caching}.md` + `agents-and-tools/tool-use/{tool-search-tool,tool-use-with-prompt-caching,memory-tool}.md`.
- Controle, segurança e hooks: `https://code.claude.com/docs/en/permissions.md`, `permission-modes.md`, `auto-mode-config.md`, `auto-mode-classifier-billing.md`, `sandboxing.md`, `sandbox-environments.md`, `hooks.md`, `hooks-guide.md`, `settings.md`, `settings-reference.md`, `managed-settings.md`, `server-managed-settings.md`, `security.md`, `security-guidance.md`.
- Extensão, plugins, mods e MCP: `https://code.claude.com/docs/en/skills.md`, `claude-directory.md`, `mcp.md`, `managed-mcp.md`, `output-styles.md`, `statusline.md`, `keybindings.md`, `interactive-mode.md`, `plugins/{overview,manifest-reference,marketplace-reference,code-intelligence,security}.md`, `plugins/mods/{overview,api,events,interface,reference,admin}.md`.
- Sessão, headless, SDK, IDE e telemetria: `https://code.claude.com/docs/en/sessions.md`, `checkpointing.md`, `headless.md`, `cli-reference.md`, `monitoring-usage.md`, `analytics.md`, `github-actions.md`, `gitlab-ci-cd.md`, `vs-code.md`, `jetbrains.md`, `remote-control.md`, `routines.md`, `agent-sdk/{overview,agent-loop,typescript,typescript-v2-preview,python,permissions,hooks,mcp,session-storage,modifying-system-prompts,tool-search,structured-outputs}.md`.

### 4.4 Consultas Executadas via `search_web` (Provedor Independente)

1. `"Claude Agent SDK" OR "claude-code" site:platform.claude.com/docs` — confirmou estrutura oficial e redirecionamento do Agent SDK.
2. `"tools-reference" OR "hooks" OR "prompt-caching" OR "plugins/mods" site:code.claude.com/docs` — confirmou indexação das seções de ferramentas, hooks, prompt caching e mods.

---

## 5. Metodologia de Medição de Tokens

1. **Prefixo e schemas do `nycode` (determinístico, 0 chamadas pagas):** medidos com `tiktoken` (`o200k_base` e `cl100k_base`) sobre os textos exatos gerados por `core/system-prompt.ts`, `resources/instructions/{contract,headless,lite}.md`, `resources/rules/ref/agent-contract.md`, `extensions/ponytail/`, `extensions/headless-lean/`, `extensions/docs-pointer/` e sobre os objetos JSON wire `{name, description, input_schema}` de todas as 24 ferramentas do `nycode` em `34ac275fc`.
2. **Tokens reais e custos do `cc-vanilla` vs `nycode` em execução:** extraídos diretamente dos campos `usage` (`input_tokens`, `output_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`, `ephemeral_5m_input_tokens`, `ephemeral_1h_input_tokens`) e `modelUsage` de 100% dos transcritos guardados em `~/.local/state/bench/` (reconciliação de custo com erro `$0,0000` em todas as suítes; ver [comportamento.md](comportamento.md)).
3. **Referências externas já citadas na literatura do repositório:** Gloaguen et al. (`arXiv:2602.11988 v3`, citado em `docs/README.md:5` e `docs/ADR.md:57`), Arena "coding agents harness tax", `arXiv:2610.04433`, goose "same brain, different bill" e LangChain "improving deep agents with harness engineering" (citados em `docs/bench/sota-2026-11-25.md:58-65`).

---

## 6. Afirmações Não Verificadas de Terceiros

Conforme a regra legal de fonte, nenhuma afirmação de terceiro, post de comunidade, "prompt extraído" ou engenharia reversa de bundle minificado foi usada como evidência nos achados ou na matriz. Registramos explicitamente abaixo apenas termos frequentemente citados na comunidade que **foram checados contra as fontes oficiais e NÃO confirmados**:

| Afirmação / termo de terceiros | Status na verificação oficial (236 páginas + `CHANGELOG.md` + 3 repos) | Observação |
|---|---|---|
| **"Auto-Dream" / "Dream" (consolidação em background da auto-memory)** | **Não verificada / Ausente nas fontes oficiais** | Busca integral nas 236 páginas oficiais baixadas, `settings-schema.json` e `CHANGELOG.md` (`0.2.21`→`2.1.332`) retornou **0 ocorrências** de documentação pública de "Dream"/"auto-dream" |
| **"Microcompact" como nome oficial de engine client-side do CC** | **Não verificada (termo ausente); mecanismo server-side parcialmente confirmado** | O termo literal `"microcompact"` não aparece nas 236 páginas oficiais nem no `CHANGELOG.md`. O que está **oficialmente confirmado** é o envio do campo `context_management` (`llm-gateway-protocol.md:221`), a limpeza de tool results antigos contada como `expected rebuild` (`costs.md:51`) e as APIs `clear_tool_uses_20250919` / `clear_thinking_20251015` / `compact-2026-01-12` (`platform.claude.com`) |
| **Tamanho exato de cada seção interna do system prompt do CC** | **Não verificada (inobservável sem violar regra de fonte)** | Sabemos pelos transcritos guardados do bench que o total no turno 1 é `17.515–17.882` tokens (`11.696` em cache read + `5.817` frios em S4/S5/S8), mas a divisão exata entre texto de sistema e schemas das 27 tools exige o [protocolo-observacao.md](protocolo-observacao.md) |

---

## 7. Lacunas Declaradas

1. **Perplexity MCP indisponível nesta sessão:** mitigado com download direto HTTP 200 de 100% dos sitemaps e páginas oficiais + `search_web` independente.
2. **Proibição de leitura de bundle minificado / execução do CC:** mantém inobserváveis os detalhes de wire descritos em [protocolo-observacao.md](protocolo-observacao.md) (quebra interna dos `17,6k` tokens do turno 1, parâmetros numéricos exatos de `context_management`, headers `anthropic-beta`).
3. **Benchmarks não pareados no tempo e ausência de `nycode 2.0.x` em TB2/Opus/TB41:** todas as comparações com `cc-vanilla` (2026-11-14..17, CC `2.1.323`) contra `nycode` (2026-11-24..27, `2.0.2`/`2.0.3`) têm 10–13 dias de defasagem; em TB2 (24 e 49×3), Opus (22) e TB41 (6) existem apenas rodadas de Nycode pré-migração (`origem 1.5.2`).
4. **Saturação estatística da Base 42 e Hard 12:** com ambos os braços em 95%–100%, não há poder estatístico para provar superioridade de acerto de +1 a +3 pp nessas duas suítes (`docs/bench/169-poder-cc-2026-11-24.md`).
5. **Defasagem de versão entre `cc-vanilla` no bench (`2.1.323`) e clones/docs auditados (`2.1.332`):** 9 releases de diferença (`2.1.324`–`2.1.332`, ~800 bullets no `CHANGELOG.md`, incluindo Code Mode `REPL`, `PreSkillShellCommand`, FIFO timeout 20s, proteção anti-flood de hooks/MCP e `idleCompaction` refinado).
6. **Zero execução de código, testes ou benchmarks nesta auditoria:** escopo 100% documental; toda proposta Classe B exige execução de eval pareada antes de adoção como padrão.
