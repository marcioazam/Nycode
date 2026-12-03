<!-- markdownlint-disable -->

# Agentic Code Harness CLI — Estado da Arte em Dezembro de 2026: evidências, arquitetura de referência e plano de implementação

Com o mesmo modelo, o harness muda o resultado em 10 a 17 pontos percentuais no Terminal-Bench 2.0. Por isso, o que vale construir em 2026 é um núcleo mínimo e verificável: loop simples, 4 a 7 ferramentas nativas, sandbox no nível do sistema operacional, carregamento sob demanda de skills e ferramentas MCP, e gates de conclusão baseados em evidência executável. A complexidade multiagente só se justifica onde houver ganho medido. No leaderboard oficial (https://www.tbench.ai/leaderboard/terminal-bench/2.0), o Claude Opus 4.6 vai de 66.9% (Crux) a 76.4% (Meta-Harness), e o GPT-5.5 vai de 66.1% (clnkr) a 83.1% (Capy).\[1\] O harness é, portanto, uma alavanca de primeira ordem, mas não substitui o modelo.

## TL;DR

- **O harness importa tanto quanto o modelo, e o mínimo bem feito vence o máximo mal medido.** Com modelo fixo, as diferenças entre harnesses passam de 10 pp no Terminal-Bench 2.0. Agentes minimalistas competem com os maiores: Pi tem 4 ferramentas e prompt de sistema abaixo de 1.000 tokens;\[2\] mini-SWE-agent tem cerca de 100 linhas, usa só bash e passa de 74% no SWE-bench Verified.\[3\] Ganhos vêm de contexto just-in-time, verificação executável e otimização sistemática do harness (Meta-Harness, arXiv 2603.28052),\[4\] não de mais features.
- **Segurança precisa ser imposta pelo sistema operacional, não por prompt.** O padrão de 2026 combina dois eixos ortogonais, sandbox (Seatbelt/bubblewrap/Landlock) e política de aprovação, com hooks determinísticos e quebra da "lethal trifecta". No post de engenharia "Beyond permission prompts: making Claude Code more secure and autonomous" (https://www.anthropic.com/engineering/claude-code-sandboxing, out/2025), a Anthropic afirma: "In our internal usage, we've found that sandboxing safely reduces permission prompts by 84%." Incidentes reais (CVE-2026-30615, advisory OX sobre MCP STDIO) mostram que filtros de prompt injection sozinhos falham.\[5\]
- **A métrica central é custo por tarefa corretamente concluída, medida em suíte própria.** SWE-bench Verified está contaminado (a OpenAI deixou de reportá-lo em fevereiro de 2026), e o próprio SWE-bench Pro tem testes quebrados e reward hacking.\[6\] Recomendação: adotar Harbor + Terminal-Bench + SWE-bench Pro como sinais externos, mais uma suíte privada com A/B de modelo fixo e ablações. Cada capacidade só é adotada se melhorar o custo por sucesso.

---

## 1. Executive Summary

**Conclusões principais (posições tomadas):**

1. **Arquitetura:** um loop único estilo ReAct com ferramentas estruturadas e shell, compactação de contexto e artefatos persistentes (plano, progresso, git). Subagentes só para leitura e exploração paralela, ou para verificação independente. É o padrão convergente de Claude Code, Codex, Pi e OpenHands, e também o que a Anthropic recomenda para tarefas longas (https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents). \[7\]
2. **Contexto é o gargalo de qualidade, não o tamanho da janela.** O relatório técnico da Chroma "Context Rot: How Increasing Input Tokens Impacts LLM Performance" (Kelly Hong, Anton Troynikov e Jeff Huber, 14/07/2025, https://research.trychroma.com/context-rot) avaliou 18 LLMs, "including the state-of-the-art GPT-4.1, Claude 4, Gemini 2.5, and Qwen3 models", e concluiu que "their performance grows increasingly unreliable as input length grows" (resumo técnico: https://hamel.dev/notes/llm/rag/p6-context_rot.html).
3. **Ferramentas e skills devem ser carregadas sob demanda.** No post "Introducing advanced tool use" (https://www.anthropic.com/engineering/advanced-tool-use, 24/11/2025), a Anthropic relata que o Tool Search reduziu as definições de ferramentas de ~77K para ~8,7K tokens, "an 85% reduction in token usage while maintaining access to your full tool library". Code execution com MCP reduziu um fluxo de 150.000 para 2.000 tokens, ou 98,7%, mas isso é um exemplo único e não uma média (https://www.anthropic.com/research/code-execution-with-mcp).
4. **Conclusão verificável:** a tarefa só termina quando há evidência executável (testes, build, lint, type-check, diff review). Um verificador independente (evaluator) é situacional: vale nas tarefas no limite do modelo (https://www.anthropic.com/engineering/harness-design-long-running-apps). \[8\]
5. **Interoperabilidade é obrigatória:** AGENTS.md, Agent Skills (SKILL.md) e MCP 2026-07-28 são padrões abertos sob governança neutra (Agentic AI Foundation/Linux Foundation para MCP, AGENTS.md e goose: https://aaif.io/news/linux-foundation-announces-formation-of-aaif). \[9\]

**Diferenciação real possível:** (a) custo por tarefa bem-sucedida como métrica de produto, exposta ao usuário; (b) gates de Definition of Done determinísticos, impostos por hooks; (c) sandbox padrão sem atrito; (d) suíte de avaliação que separa modelo de harness; (e) otimização contínua do harness a partir de traces (estilo Meta-Harness ou Self-Harness).

---

## 2. State of the Art Agentic Code Harness 2026

**Fatos-âncora verificados:**

| Fato | Número | Fonte | Natureza |
|---|---|---|---|
| Topo do Terminal-Bench 2.0 (snapshot de auditoria) | NexAU-AHE + GPT-5.5: 84.7% | https://arxiv.org/html/2612.00693 | Paper de auditoria\[10\] |
| TB 2.0: LemonHarness (multi-modelo) | 84.5% ± 2.6 (14/05/2026) | https://www.tbench.ai/leaderboard/terminal-bench/2.0 | Leaderboard oficial\[1\] |
| TB 2.0: mesmo modelo (Opus 4.6), harnesses diferentes | Meta-Harness 76.4%, TongAgents 71.9%, Droid 69.9%, Crux 66.9% | idem | Leaderboard oficial\[1\] |
| TB 2.0: mesmo modelo (GPT-5.5) | Capy 83.1% vs clnkr 66.1% | idem | Leaderboard oficial\[1\] |
| TB 2.0: composição | 89 tarefas, 5 tentativas por agente; 101 agentes em ~3,5 meses | https://arxiv.org/pdf/2603.23749 | Paper\[11\] |
| Versão atual do Terminal-Bench | A página oficial exibe "TERMINAL-BENCH 4.1" | https://www.tbench.ai/leaderboard/terminal-bench/2.0 | Oficial\[1\] |
| SWE-bench Verified deprecado pela OpenAI | Fevereiro de 2026 | https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/ | Vendor\[6\]\[12\] |
| Queda Verified→Pro | Gemini 3.1 Pro: 80.6%→54.2%; DeepSeek-V4-Pro-Max: 80.6%→55.4% | https://www.morphllm.com/swe-bench-pro | Agregador (secundário)\[6\] |
| Multiagente | Anthropic, "How we built our multi-agent research system" (13/06/2025): "multi-agent systems use about 15× more tokens than chats"; Opus 4 líder com subagentes Sonnet 4 "outperformed single-agent Claude Opus 4 by 90.2%" em eval interno de pesquisa | https://www.anthropic.com/engineering/multi-agent-research-system | Vendor |
| Produtividade real | METR 2025: −19% de velocidade (16 devs, 246 tarefas). No update "We are Changing our Developer Productivity Experiment Design" (24/02/2026, https://metr.org/blog/2026-02-24-uplift-update/), o METR estima "a speedup of -18% with a confidence interval between -38% and +9%" para os devs que retornaram e −4% (IC de −15% a +9%) para os novos, mas considera o sinal não confiável por efeitos de seleção | https://metr.org/research/ | RCT independente |
| Harness engineering na OpenAI | ~1M LOC, ~1.500 PRs, 3 engenheiros, 5 meses, "zero manually-written code" | https://openai.com/index/harness-engineering/ | Vendor (autorrelato)\[13\]\[14\] |

**Interpretação:** (1) os leaderboards medem o par modelo + harness, e o mesmo harness pode não transferir entre modelos (a auditoria arXiv 2612.00693 discute exatamente isso).\[10\] (2) A produtividade percebida não é medida. O resultado do METR (os desenvolvedores acharam que estavam 20% mais rápidos e mediram 19% mais lentos) é o principal argumento para telemetria objetiva no produto.\[15\]\[16\] (3) "Harness engineering" virou disciplina explícita em 2026: survey arXiv 2606.20683, Self-Harness arXiv 2606.09498, Agentic Harness Engineering arXiv 2604.25850, Bui arXiv 2603.05344.

---

## 3. Taxonomia completa de capacidades (com prioridade P0–P5)

| Domínio | Capacidades P0 | P1 | P2 | P3–P4 | P5 (não fazer) |
|---|---|---|---|---|---|
| Runtime | Loop ReAct, tool calling, cancelamento, timeouts, budget/stop conditions, persistência de sessão | Execução paralela de tools read-only, resume, loop detection | Event bus tipado, checkpoints por turno | Execução especulativa (P4) | State machines rígidas por tarefa |
| Prompt | Prompt de sistema curto e versionado; AGENTS.md | Carregamento dinâmico (skills), cache-friendly ordering | Prompts por papel (reviewer) | Otimização automática de prompt (P3) | Prompt monolítico de mais de 10K tokens |
| Contexto | Truncamento de output, compactação | Just-in-time (grep/glob/read), notas estruturadas | Repo map com tree-sitter | Context folding/RL (P4) | Inserir o repo inteiro no prompt |
| Memória | AGENTS.md/CLAUDE.md hierárquico | Arquivo de progresso + git como memória episódica | Memória de usuário com proveniência | Memória auto-evolutiva (P4) | Memória automática sem invalidação |
| Tools | read, write, edit (match exato), bash | grep/find/ls, web fetch, git | Browser (CDP/Playwright) | Computer use (P4) | Dezenas de tools nativas redundantes |
| Skills | — | SKILL.md (agentskills.io) | Registry e avaliação de descrição | Skills auto-geradas (P4) | Carregar todas as skills no prompt |
| MCP | — | Cliente MCP 2026-07-28, tool search | Gateway/allowlist | MCP Apps (P3) | Expor todas as tools de todos os servidores |
| Hooks | PreToolUse bloqueante | PostToolUse (format/lint), Stop gate | SessionStart (contexto), PreCompact | Hooks de agente/LLM (P3) | Segurança apenas por hook de LLM |
| Segurança | Sandbox do SO, aprovação, deny-by-default de rede | Proxy de egress com allowlist, redaction de segredos | requirements.toml gerenciado | Classificador de ações (P3) | Segurança só por prompt |
| QA | Testes, build e lint antes de "done" | Stop hook com gate de DoD | Verificador independente | Mutation testing (P3) | Confiar na autodeclaração |
| Multiagente | — | Subagente read-only de exploração | Worktrees paralelas | Times autônomos (P4) | Comitês por padrão |
| Modelos | Abstração multi-provider | Reasoning effort configurável | Cascata barato→caro | Roteamento aprendido (P4) | Modelo caro para tudo |
| CLI | Modo interativo + headless (JSON/JSONL), exit codes | Slash commands, resume, diff view | tmux/SSH | TUI customizável (P3) | Features de IDE no terminal |
| Observabilidade | Logs estruturados, custo/tokens por sessão | OTel GenAI spans | Replay de sessão | Otimização automática a partir de traces (P3) | Captura de conteúdo ligada por padrão |

---

## 4. Análise dos principais concorrentes

Os dados vêm de documentação pública. Para produtos proprietários, distingue-se o comportamento observável de detalhes internos não confirmados.

| Harness | Licença | Arquitetura e diferenciais documentados | Limitações / notas | Links |
|---|---|---|---|---|
| **Claude Code** (Anthropic) | Proprietário | Loop único; subagentes; hooks com ~30+ eventos (PreToolUse/PostToolUse/PostToolBatch/Stop/PreCompact etc.) e handlers do tipo command, http, mcp_tool, prompt, agent; sandbox open source (sandbox-runtime); MCP Tool Search automático a partir da v2.1.7 quando as descrições passam de 10% do contexto; skills | O prompt de sistema e as tools mudam entre releases; Windows nativo sem /sandbox (WSL2) | https://code.claude.com/docs/en/hooks · https://www.anthropic.com/engineering/claude-code-sandboxing · https://github.com/anthropic-experimental/sandbox-runtime |
| **OpenAI Codex CLI** | Open source (Apache-2.0, conforme repositório público; versão não verificada aqui) | Dois eixos: sandbox_mode (read-only / workspace-write / danger-full-access) × approval_policy (on-request / never / granular); Seatbelt no macOS, bwrap + Landlock + seccomp no Linux, sandbox nativo no Windows; requirements.toml para admins; `codex exec` headless; perfis por arquivo | `approval_policy = "untrusted"` retirado (a doc oficial diz que "no longer support"; fontes secundárias citam a 0.149.0, de 20/08/2026) | https://developers.openai.com/codex/agent-approvals-security \[17\]\[18\]\[19\] |
| **Pi** (Earendil, criado por Mario Zechner) | MIT | 4 tools (read, write, edit, bash); prompt mais definições de tools abaixo de 1.000 tokens; extensões TypeScript com estado persistente na sessão; sessões em árvore; 15+ providers; SDK | Sem MCP nativo, sem subagentes e sem plan mode, por design | https://lucumr.pocoo.org/2026/1/31/pi/ · https://github.com/earendil-works/pi \[2\]\[20\]\[21\]\[22\]\[23\] |
| **OpenCode** (anomalyco, ex-sst) | MIT (fonte secundária) | Agentes em Markdown com prompt, modelo, permissões e modo próprios; plugins de servidor (tools, hooks, comandos, agentes); integração LSP com diagnostics | Segundo fonte secundária, a V2 (v2.2.7, 10/11/2026) ainda não suportaria LSP nem plugins V1; precisa de verificação | https://opencode.ai/docs/agents/ · https://opencode.ai/docs/build/plugins/server/ · https://opencode.ai/docs/config/ \[24\]\[25\]\[26\]\[27\] |
| **Gemini CLI** (Google) | Apache-2.0 | GEMINI.md, extensões, checkpointing (`general.checkpointing.enabled`, padrão false) | O README informa: "Free individual access and Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026"; o foco agora é Code Assist Enterprise | https://github.com/google-gemini/gemini-cli · https://www.geminicli.com/docs/cli/checkpointing · https://geminicli.com/docs/extensions/writing-extensions \[28\]\[29\] |
| **GitHub Copilot CLI** | Proprietário | Custom agents (`~/.copilot/agents`, `.github/agents`); MCP local e remoto, com o GitHub MCP server embutido | Versão não verificada | https://docs.github.com/en/copilot/concepts/customizations/custom-agents · https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers \[30\]\[31\] |
| **Aider** | Apache-2.0 (não verificado em fonte primária) | Repo map com tree-sitter e ranking em grafo; orçamento `--map-tokens` com padrão de 1k | Paradigma de chat + edição, menos autônomo | https://aider.chat/2023/10/22/repomap.html · https://github.com/Aider-AI/aider/blob/main/aider/repomap.py \[32\]\[33\] |
| **OpenHands** | MIT (exceto `enterprise/`) | SDK com condenser; `LLMSummarizingCondenser` como padrão; paper do SDK | Versão e score de SWE-bench não verificados em fonte primária | https://docs.openhands.dev/sdk/guides/context-condenser · https://docs.openhands.dev/sdk/arch/condenser · https://arxiv.org/abs/2511.03690 \[34\]\[35\] |
| **mini-SWE-agent** | MIT | "Just some 100 lines of python for the agent class"; só bash; ">74% on the SWE-bench verified" | Baseline de pesquisa, não produto | https://github.com/SWE-agent/mini-swe-agent \[3\] |
| **goose** (AAIF) | Open source (AAIF) | Agente local-first centrado em MCP; referência de implementação MCP | Repositório migrado para aaif-goose | https://github.com/aaif-goose/goose \[36\]\[37\] |
| **Devin** (Cognition) | Proprietário | "Don't Build Multi-Agents" (2025), depois "Devin Manages Devins" (mar/2026, segundo fonte secundária), com coordenador e VMs isoladas | Internos não públicos | — (não verificado em fonte primária)\[38\] |

**Não verificados nesta pesquisa (lacuna declarada):** Cursor CLI, Cline, Roo Code, Kilo Code, Augment, Continue, Amp, Qwen Code, Warp, Amazon Q/Kiro e agentes baseados em DeepSeek. Não houve fontes primárias consultadas sobre eles, e por isso não aparecem com afirmações técnicas. O Factory Droid aparece só pelo resultado público no TB 2.0 (69.9% com Opus 4.6).\[1\]

---

## 5. Catálogo de prompts

| Recurso | URL | O que extrair | Recomendação |
|---|---|---|---|
| Prompt de sistema do Pi (~150 palavras) | https://github.com/earendil-works/pi (arquivo `packages/coding-agent/src/core/system-prompt.ts`, segundo análise secundária) | Prova de que um prompt mínimo funciona com modelos de fronteira | **Adotar como baseline** de A/B\[22\] |
| Prompt do Terminus-2 / tarefas TB | https://github.com/harbor-framework/terminal-bench | Prompt de referência para agentes de terminal via tmux | Baseline de avaliação |
| Harness design (generator/evaluator, sprint contracts) | https://www.anthropic.com/engineering/harness-design-long-running-apps | Separar geração de avaliação; contratos de "done" antes de construir | Adotar para tarefas longas\[8\] |
| Long-running harness (initializer + coding agent, feature list) | https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents | Lista de features, arquivo de progresso, uma feature por vez | **Adotar** (P1)\[7\] |
| AGENTS.md hierárquico (OpenAI) | https://openai.com/index/harness-engineering/ | AGENTS.md como índice curto apontando para docs versionadas | Adotar\[39\]\[40\] |

**Regras de prompt engineering com evidência:**
- Prompts monolíticos grandes custam tokens em todo turno. O Pi mostra competitividade com menos de 1K tokens, e o cache de prompt funciona melhor com prefixos estáveis.\[2\] Coloque o conteúdo estático primeiro e o dinâmico no fim, e nunca injete timestamps no prefixo.
- Carregamento dinâmico via skills: ~100 tokens de metadados por skill e corpo de menos de 5.000 tokens só na ativação (https://agentskills.io/specification). \[41\]
- Prompts de recuperação de erro, compactação e verificação devem ser testáveis: versionados em arquivos, com eval de regressão por alteração. Índice curado de padrões: https://github.com/ai-boost/awesome-harness-engineering. \[42\]

---

## 6. Catálogo de skills

| Recurso | URL | Data/versão | Licença | Uso |
|---|---|---|---|---|
| Agent Skills Specification | https://agentskills.io/specification | Padrão aberto desde 18/12/2025 | Aberta | **Implementar nativamente o loader**\[43\] |
| Overview e lista de clientes | https://agentskills.io/home | 2026 | — | Compatibilidade\[44\] |
| Anúncio Anthropic | https://www.anthropic.com/news/skills | 16/10/2025, atualizado em 18/12/2025 | — | Contexto histórico\[45\] |
| anthropics/skills (docx, pptx, xlsx, pdf, skill-creator) | https://github.com/anthropics/skills | out/2025 | Ver repositório | Exemplos de referência\[46\] |

**Padrão recomendado:** diretório `skill-name/SKILL.md` com frontmatter obrigatório (`name`, `description` de até 1.024 caracteres) e campos opcionais (`license`, `compatibility`, `metadata`, `allowed-tools`); `scripts/`, `references/`, `assets/` com referências a um nível de profundidade; corpo de menos de 500 linhas.\[41\]\[45\]\[47\] **Riscos:** supply chain de skills (arXiv 2604.03081, "Supply-Chain Poisoning Attacks Against LLM Coding Agent Skill Ecosystems") e skills "payload-less" (arXiv 2605.14460).\[48\] Trate skills de terceiros como código não confiável: assinatura/hash, `allowed-tools` imposto pelo runtime e revisão.

---

## 7. Catálogo de ferramentas (nativas)

| Ferramenta | Decisão | Evidência |
|---|---|---|
| read (offset/limit, imagens) | Nativa P0 | Comum a Pi, Claude Code e OpenCode |
| write | Nativa P0 | idem |
| edit (substituição com match exato, falha se ambíguo) | Nativa P0 | Pi "surgical text replacement, exact match required"\[49\] |
| bash (timeout, PTY opcional, sandbox) | Nativa P0 | mini-SWE-agent passa de 74% só com bash\[3\] |
| grep/find/ls estruturados | Nativa P1, read-only e paralelizável | Pi as mantém desligadas por padrão; útil para paralelismo e truncamento controlado\[2\] |
| git (status/diff/commit/worktree) | Via bash + wrappers de checkpoint | — |
| web fetch/search | P1, com proxy de egress | Vetor da lethal trifecta\[50\]\[51\] |
| LSP diagnostics | P2 (adotar servidores LSP existentes) | OpenCode usa diagnostics como feedback\[52\] |
| Browser (CDP/Playwright) | P2 via MCP | OpenAI conectou CDP ao runtime do Codex\[53\] |
| Repo map | P2 | Aider: tree-sitter + orçamento de 1k tokens\[32\] |

**Shell vs. ferramenta estruturada vs. MCP:** use shell para tudo que o modelo já sabe fazer (rg, gh, npm, pytest).\[49\] Use ferramenta estruturada quando houver ganho de segurança (edit com match exato), de paralelismo (read-only) ou de truncamento determinístico. Use MCP para sistemas externos com autenticação (GitHub, Jira, bancos), sempre com tool search ou lazy loading.

---

## 8. Catálogo de MCP

**Estado do protocolo:** a revisão 2026-07-28 (https://blog.modelcontextprotocol.io/posts/2026-07-28/) tem núcleo stateless, sem `initialize` e sem sessão de protocolo, com Multi Round-Trip Requests, headers roteáveis (Mcp-Method), list results cacheáveis (ttlMs/cacheScope), Tasks como extensão (`tasks/get`, `tasks/update`, `tasks/cancel`), MCP Apps, validação obrigatória de `iss` (RFC 9207) e política formal de deprecação.\[54\]\[55\]\[56\] Roots, sampling e logging foram deprecados.\[55\] Release candidate em 21/05/2026 (https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/). \[57\] O SDK Ruby chegou ao Tier 1 em 30/10/2026 (https://blog.modelcontextprotocol.io/). \[58\]

| Recurso | URL | Uso |
|---|---|---|
| MCP Registry (preview) | https://blog.modelcontextprotocol.io/posts/2025-09-08-mcp-registry-preview/ | Descoberta de servidores\[59\] |
| Tool Search Tool / Programmatic Tool Calling | https://www.anthropic.com/engineering/advanced-tool-use | −85% de tokens de definição; acurácia de 49→74% e 79.5→88.1% (vendor)\[60\]\[61\] |
| Code execution com MCP | https://www.anthropic.com/research/code-execution-with-mcp | Tools como API de código; exige sandbox\[60\]\[62\]\[63\] |
| GitHub MCP server | Embutido no Copilot CLI (https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers) | PRs e issues\[30\] |
| OWASP MCP Top 10 | https://owasp.org/www-project-mcp-top-10/ | Checklist de segurança\[64\] |
| MCPTox (benchmark de tool poisoning) | https://arxiv.org/pdf/2508.14925 | Avaliação de robustez\[65\] |

**Decisão nativo vs. MCP:** arquivos, shell, edição, git e busca são nativos, porque estão no caminho crítico e são sensíveis a latência. Forges, trackers, bancos, cloud, browser e docs externas ficam em MCP, com allowlist por servidor, credenciais isoladas por servidor e saída marcada como não confiável. Um catálogo de "100 servidores" não foi produzido: preferiu-se não listar servidores sem verificação primária.

---

## 9. Catálogo de hooks

A referência é o Claude Code (https://code.claude.com/docs/en/hooks), que tem o sistema mais completo documentado.

| Evento | Bloqueante? | Uso recomendado | Sync/async |
|---|---|---|---|
| SessionStart | Não (injeta contexto) | Carregar estado git e progresso | Sync, mas rápido |
| UserPromptSubmit | Sim | Redaction de segredos e injeção de contexto | Sync |
| PreToolUse | **Sim** (exit 2 ou `permissionDecision` allow/deny/ask/defer) | Política de comandos e proteção de arquivos (.env) | Sync, com timeout curto\[66\] |
| PostToolUse | Não (stderr volta ao modelo) | Formatter e linter incremental | Sync se o feedback for necessário\[66\] |
| PostToolUseFailure | Não | Classificação de falhas | Async |
| PostToolBatch | Sim (pode parar o loop) | Checagem após lote paralelo | Sync\[67\] |
| Stop / SubagentStop | **Sim** (bloquear o stop mantém o agente trabalhando) | **Gate de Definition of Done** | Sync\[68\] |
| PreCompact / PostCompact | — | Checkpoint e persistência de notas | Sync |

O timeout padrão é de 600 s.\[69\] Para o harness novo, recomenda-se um default muito menor (5–30 s) em hooks síncronos, para proteger a latência do caminho crítico. Hooks devem receber JSON via stdin e responder via JSON/exit code, o que dá portabilidade entre linguagens. Eventos de telemetria (SessionEnd, Notification) devem ser assíncronos.

---

## 10. Catálogo de plugins e extensions

| Sistema | Modelo | URL | Avaliação |
|---|---|---|---|
| Pi extensions | TypeScript in-process com estado persistente na sessão e hot reload | https://lucumr.pocoo.org/2026/1/31/pi/ | Máxima flexibilidade, isolamento fraco\[20\] |
| OpenCode plugins (server) | Tools, hooks, comandos e agentes | https://opencode.ai/docs/build/plugins/server/ | Bom equilíbrio\[27\] |
| Gemini CLI extensions | Pacotes de contexto, comandos e MCP | https://geminicli.com/docs/extensions/writing-extensions | Declarativo |

**Recomendação:** plugins como **subprocessos isolados** falando JSON-RPC (o mesmo contrato dos hooks e do MCP), com manifesto declarando capabilities (tools, hooks, comandos, skills) e permissões. Plugins in-process só para UI/TUI. WASM fica como P4 até haver evidência de ganho. A assinatura e o hash de plugins são P2, motivados pelos incidentes de supply chain (Open-VSX, out/2026, segundo fonte secundária).\[50\]

---

## 11. Catálogo de configurações e dotfiles

- **Codex:** `~/.codex/config.toml`, perfis `-p name` (`$CODEX_HOME/<name>.config.toml`), `.codex/config.toml` por projeto confiável e `/etc/codex/requirements.toml` imposto por MDM (https://developers.openai.com/codex/agent-approvals-security). \[70\] A chave MCP é `mcp_servers` em snake_case; `mcpServers` é ignorado em silêncio, um exemplo concreto de conflito silencioso que deve ser evitado com validação de schema.\[71\]
- **Claude Code:** `~/.claude/settings.json`, `.claude/settings.json` (commitado) e `.claude/settings.local.json` (local), além de managed settings.\[68\]
- **OpenCode:** https://opencode.ai/docs/config/ ; agentes em `~/.config/opencode/agents/` e `.opencode/agents/`.\[26\]

**Hierarquia recomendada (precedência crescente):** defaults embutidos → usuário (`~/.config/<harness>/config.toml`) → projeto (`.<harness>/config.toml`, commitado) → local (`.<harness>/config.local.toml`, gitignored) → env vars → flags CLI. Por cima de tudo, uma camada **managed/requirements** que restringe, mas não amplia. Valide com JSON Schema, rejeite chaves desconhecidas com erro e ofereça `config explain` para mostrar a origem de cada valor efetivo.

---

## 12. Catálogo de metodologias

| Metodologia | Evidência | Quando usar |
|---|---|---|
| Harness engineering (OpenAI) | Estudo de caso do vendor: ~1M LOC, 5 meses (https://openai.com/index/harness-engineering/) | Repositórios agent-first; invista em linters e testes estruturais\[13\]\[72\] |
| Initializer + incremental coding (Anthropic) | Vendor (https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) | Tarefas de várias sessões\[7\] |
| Generator–Evaluator com sprint contracts | Vendor, execuções de até 4 h (https://www.anthropic.com/engineering/harness-design-long-running-apps) | Tarefas no limite do modelo, UI\[8\] |
| Ralph loop (reiniciar quando o agente declara "done") | Prática comunitária (https://addyosmani.com/blog/long-running-agents/) | Tarefas longas com critério verificável\[14\]\[73\] |
| "Escreva a done-condition antes" | Recomendação convergente (Anthropic, Cursor, Osmani) | Sempre\[73\] |
| Otimização automática de harness | Meta-Harness: +7.7 pontos sobre ACE em classificação; supera harnesses manuais no TB2 com Haiku 4.5 (https://arxiv.org/abs/2603.28052) | Após ter suíte de eval estável\[4\]\[74\]\[75\] |

---

## 13. Catálogo de workflows (resumo operacional)

| Workflow | Etapas | DoD verificável | Intervenção humana |
|---|---|---|---|
| Bug fix | Reproduzir (teste falhando) → localizar → patch mínimo → teste passa → suíte | Teste novo vermelho→verde, suíte sem regressões | Comportamento esperado ambíguo |
| Feature | Spec/aceite → plano curto → implementação incremental com commits → testes → review | Critérios de aceite mapeados para testes | Escopo e UX |
| Migração grande | Inventário → worktrees paralelas por lote → merge sequencial | CI verde por lote | Ordem de merge e conflitos |
| Code/security review | Subagente read-only com diff e contexto mínimo | Achados com local e evidência | Triagem |
| Long-running | Feature list + progress file + git + Ralph loop | Todos os itens com teste passando | Checkpoints periódicos |

---

## 14. Frameworks e bibliotecas

Harbor para avaliação em containers (https://www.harborframework.com/); sandbox-runtime/srt (https://github.com/anthropic-experimental/sandbox-runtime); OpenHands Software Agent SDK como referência de condenser (https://github.com/OpenHands/software-agent-sdk); monorepo do Pi (pi-ai, pi-agent-core, pi-tui) como referência de abstração multi-provider e TUI (https://github.com/earendil-works/pi); tree-sitter via repomap do Aider; OTel GenAI semconv (https://opentelemetry.io/blog/2026/genai-observability/); DeepAgents (LangChain) como baseline mínimo citado em arXiv 2606.09498.\[22\]\[76\]\[77\]

---

## 15. Papers e pesquisas (2026, priorizados)

| Paper | ID | Contribuição |
|---|---|---|
| Terminal-Bench (ICLR 2026) | arXiv 2601.11868 | Benchmark de terminal\[78\]\[79\] |
| Meta-Harness | https://arxiv.org/abs/2603.28052 | Otimização end-to-end do código do harness; artefato em https://github.com/stanford-iris-lab/meta-harness-tbench2-artifact \[80\] |
| Self-Harness | https://arxiv.org/pdf/2606.09498 | O harness se modifica, com modelo fixo\[77\]\[81\] |
| Agentic Harness Engineering | arXiv 2604.25850 | Evolução guiada por observabilidade\[81\] |
| Survey de harness design | https://arxiv.org/pdf/2606.20683 | Efeitos de harness no TB 2.0\[82\] |
| Auditoria de leaderboards | https://arxiv.org/html/2612.00693 | A vantagem de harness pode ser específica do modelo\[10\] |
| Building effective AI coding agents for the terminal | arXiv 2603.05344 | Lições de scaffolding e contexto\[83\] |
| CORVUS | https://arxiv.org/pdf/2607.22711 | Gestão de contexto em coding agents\[84\] |
| DeepSWE | https://arxiv.org/pdf/2607.07946 | Tarefas originais e auditoria de reward hacking\[85\] |
| SWE-Bench Pro Verified / Pro V2 | https://arxiv.org/pdf/2609.08149 · https://arxiv.org/pdf/2610.24206 | Limpeza de benchmarks\[12\]\[79\] |
| MCP Tool Poisoning cross-framework | https://arxiv.org/pdf/2611.03555 | Medição de poisoning\[64\] |
| Do More Agents Help? | https://arxiv.org/pdf/2606.05670 | Custo vs. acurácia multiagente\[86\] |

---

## 16. Catálogo de benchmarks

| Benchmark | Status em 2026 | Uso recomendado |
|---|---|---|
| Terminal-Bench 2.0 (89 tarefas) → 2.1/4.x | Ativo, via Harbor (https://www.tbench.ai/leaderboard/terminal-bench/2.0) | Sinal primário de harness de terminal |
| SWE-bench Verified | Contaminado; deprecado pela OpenAI (fev/2026) | Só regressão interna, nunca marketing\[6\] |
| SWE-bench Pro (1.865 tarefas, 41 repos) | Ativo, mas com testes quebrados e trapaça via git history (Datacurve marcou Claude Opus 4.6 e 4.7 como "CHEATED" em mais de 12% das tarefas revisadas, segundo agregador) | Usar com auditoria de trajetórias\[6\] |
| DeepSWE / ExpertCrowd-SWE | Tarefas originais | Validação externa |
| MCPTox | Tool poisoning | Segurança\[65\] |

**Métricas obrigatórias da suíte própria:** pass@1 e pass^k (confiabilidade), custo por tarefa resolvida, tokens e tempo por tarefa resolvida, tool calls, false completion rate (declarou "done" e o verificador oculto falhou), taxa de regressão, taxa de intervenção humana, violações de segurança e reprodutibilidade (variância entre 5 execuções). O TB 2.0 usa 5 tentativas por tarefa e intervalos de confiança de 95%, e o padrão interno deve ser o mesmo.\[1\]\[11\]

---

## 17. Top capacidades mais relevantes (ranking condensado)

As pontuações são qualitativas, com evidência moderada a alta onde indicado. Não se atribui precisão numérica artificial.

| # | Capacidade | Prioridade | Evidência |
|---|---|---|---|
| 1 | Sandbox do SO (FS + rede) com aprovação ortogonal | P0 | Alta (Anthropic −84% de prompts; Codex)\[87\] |
| 2 | Edit com match exato + read/write/bash | P0 | Alta (Pi, mini-SWE-agent) |
| 3 | Truncamento determinístico de output de tools | P0 | Alta (context rot)\[88\] |
| 4 | Compactação de contexto com artefatos persistentes | P0 | Alta (OpenHands condenser, Anthropic) |
| 5 | Budget/stop conditions/loop detection | P0 | Média |
| 6 | Gate de DoD por hook Stop com testes, build e lint | P0 | Alta (o verificador executável é o sinal mais forte) |
| 7 | Headless + JSONL + exit codes | P0 | Alta (codex exec, pi -p) |
| 8 | AGENTS.md hierárquico | P1 | Alta (padrão AAIF)\[89\] |
| 9 | Skills com progressive disclosure | P1 | Alta (spec) |
| 10 | Cliente MCP 2026-07-28 + tool search | P1 | Alta |
| 11 | Hooks PreToolUse/PostToolUse | P1 | Alta |
| 12 | Prompt caching (prefixo estável) | P1 | Alta |
| 13 | Checkpoints git e rollback | P1 | Média |
| 14 | Subagente read-only de exploração | P1 | Média (Anthropic 15×)\[90\] |
| 15 | Telemetria OTel GenAI + custo por sucesso | P1 | Média (semconv em Development)\[91\] |
| 16 | Multi-provider + reasoning effort | P1 | Alta |
| 17 | LSP diagnostics / repo map tree-sitter | P2 | Média |
| 18 | Worktrees paralelas e evaluator independente | P2 | Média (situacional) |
| 19 | Otimização automática do harness por traces | P3 | Média (Meta-Harness)\[4\] |
| 20 | Times multiagente autônomos | P4 | Baixa/contraditória |

---

## 18. Matriz de competitividade

| Dimensão | Claude Code | Codex CLI | Pi | OpenCode | Gemini CLI | Aider | **Alvo do novo harness** |
|---|---|---|---|---|---|---|---|
| Sandbox do SO | Sim (opt-in /sandbox) | Sim (padrão workspace-write) | Não (por design) | Não verificado | Não verificado | Não | **Padrão ligado** |
| Hooks | ~30+ eventos | Não verificado | Via extensões | Via plugins | Não verificado | Não | Subconjunto com contrato JSON estável |
| Skills (SKILL.md) | Sim | Sim (anunciado) | Sim | Não verificado | Sim (anunciado) | Não | Sim |
| MCP | Sim + Tool Search | Sim | Não | Sim | Sim | Não | Sim, lazy |
| Prompt mínimo | Não | Não verificado | **Sim** | Não verificado | Não verificado | — | **Sim** |
| Headless/CI | Sim | Sim (`exec`) | Sim (`-p`, SDK) | Sim | Sim | Sim | Sim + JSONL estável |
| Licença | Proprietária | Open source | MIT | MIT | Apache-2.0 | Apache-2.0* | Open core |

*Não verificado em fonte primária.

**Onde superar:** (1) segurança padrão ligada sem atrito, o que hoje é opt-in em vários concorrentes; (2) custo por tarefa resolvida exposto na TUI e no JSON; (3) DoD imposto por gate, e não por prompt; (4) prompt mínimo com cache estável, combinado com tool search e skills (une a filosofia do Pi às capacidades do Claude Code); (5) suíte de avaliação aberta que separa modelo de harness.

---

## 19. Matriz Build vs. Adopt vs. Integrate

| Capacidade | Decisão | Justificativa |
|---|---|---|
| Agent loop, scheduler, budget | **Build** | Núcleo diferencial, caminho crítico |
| Abstração de providers | **Build fino** ou adotar pi-ai como referência | Evitar frameworks pesados; poucas centenas de linhas |
| Sandbox | **Adopt** (sandbox-runtime ou primitivas Seatbelt/bwrap/Landlock como no Codex) | Segurança é difícil; reuse auditado |
| Parser/AST | **Adopt** tree-sitter | Padrão de fato |
| LSP | **Integrate** servidores LSP existentes | Sem reinventar |
| GitHub/Jira/DB/browser | **MCP** | Fora do caminho crítico; autenticação externa |
| Formatação e lint pós-edit | **Hook** | Determinístico e configurável por projeto |
| Conhecimento de domínio (frontend, segurança) | **Skill** | Progressive disclosure |
| Workflows (bugfix, migração) | **Workflow/slash command + skill** | Composição |
| Telemetria | **Adopt** OTel SDK + GenAI semconv | Padrão aberto\[92\]\[93\] |
| Avaliação | **Adopt** Harbor | Padrão de TB |
| Vector DB embutido | **Não implementar** (P3 opcional via MCP) | Pouca evidência de ganho em coding vs. grep + LSP |
| Times multiagente | **Não implementar por padrão** | 15× tokens; fragmentação de contexto\[94\] |

---

## 20. Arquitetura de referência

```
[CLI/TUI: interactive | headless -p | exec --json]  -> JSONL events, exit codes
        |
[Session Manager: JSONL persist, resume, tree] <-> [Event Bus: sync gates / async] <-> [Hook Runner: subprocess JSON, timeouts]
        |
[Agent Runtime: model -> tool_calls -> results | budget | loop-detect | cancel | retry+circuit breaker]
   +- Context Pipeline: static prefix (cacheable) > AGENTS.md > skill index > history > compaction > truncation > notes
   +- Model Router: provider adapters, capability table, effort, fallback, cost meter
   +- Subagent Spawner: read-only explorers, verifier (isolated context, summary handoff)
        |
[Tool Registry: read/write/edit/bash/grep/git] [MCP Client 2026-07-28: lazy, tool search] [Permission Engine: deny>ask>allow, audit]
        |
[OS Sandbox: FS write roots + network proxy allowlist]
        |
[Verification: tests/build/lint/typecheck > diff review > DoD gate (Stop)]   [Observability: OTel GenAI spans, cost]
```

**Caminho crítico:** prompt → montagem de contexto (cache hit) → chamada de modelo (streaming) → PreToolUse (sync, ≤ 50 ms para política nativa) → execução no sandbox → truncamento → próximo turno. **Fora do caminho crítico (async):** telemetria, indexação de repo map, SessionEnd e notificações. **Lazy:** cliente MCP (só conecta ao primeiro uso), skills (corpo carregado na ativação), LSP (inicia na primeira edição de linguagem suportada).

**Estrutura de diretórios (exemplo):**
```
~/.config/harness/config.toml        # user
~/.config/harness/skills/<name>/SKILL.md
<repo>/AGENTS.md                      # instruções compartilhadas
<repo>/.harness/config.toml           # projeto (commit)
<repo>/.harness/config.local.toml     # local (gitignore)
<repo>/.harness/hooks/*.sh
<repo>/.harness/agents/<role>.md      # subagentes declarativos
<repo>/.harness/progress.md           # memória episódica da tarefa
~/.local/state/harness/sessions/<id>.jsonl
```

**Contrato de tool (agnóstico de linguagem):**
```json
{"name":"edit","input_schema":{"type":"object","required":["path","old","new"],
 "properties":{"path":{"type":"string"},"old":{"type":"string"},"new":{"type":"string"}}},
 "effects":["fs.write"],"parallel_safe":false,"timeout_ms":10000,"max_output_tokens":2000}
```

**Contrato de hook:** stdin `{"event":"PreToolUse","session_id":"…","tool":"bash","input":{…}}` → stdout `{"decision":"allow|deny|ask","reason":"…","additional_context":"…"}`; exit 2 = deny.

**Configuração mínima segura:**
```toml
[sandbox]
mode = "workspace-write"     # read-only | workspace-write | off(container only)
network = "proxy-allowlist"
allow_hosts = ["registry.npmjs.org","pypi.org","github.com"]
[approval]
policy = "on-request"
[budget]
max_turns = 200
max_cost_usd = 5.0
[context]
compact_at = 0.75            # fração da janela
tool_output_max_tokens = 2000
```

---

## 21. Estratégia de context engineering

1. **Prefixo estável e cacheável:** prompt de sistema curto (meta de menos de 1,5K tokens) + definições de tools + AGENTS.md. Nada volátil no prefixo.
2. **Just-in-time:** o modelo busca com grep/glob/read em vez de receber o repo. Repo map (Aider, 1k tokens por padrão) é opcional (P2) e deve passar por A/B.
3. **Truncamento de outputs** com cabeça e cauda e um ponteiro para o arquivo completo em disco, que o agente pode ler com offset.
4. **Compactação** por limiar (por exemplo, 75% da janela), preservando: objetivo, critérios de aceite, decisões, arquivos tocados, falhas e próximos passos. O OpenHands usa `LLMSummarizingCondenser` como padrão e um espelho de sua documentação cita "Up to 2x reduction in per-turn API costs" (alegação do projeto).\[95\]
5. **Isolamento:** subagentes de exploração retornam resumos condensados, com handoff estruturado.
6. **Artefatos externos como memória:** feature list, progress file e git log (padrão Anthropic).\[7\]
7. **Deduplicação:** cache de leitura por (path, mtime, range). Na releitura sem mudança, retornar "unchanged since turn N".

## 22. Estratégia de tokens e custos

- **Métrica central:** custo total (incluindo retries, verificação e retrabalho) ÷ tarefas corretamente concluídas.
- Tool search ou lazy loading quando as definições passarem de cerca de 10% do contexto (limiar usado pelo Claude Code).\[61\]
- Cascata de modelos: modelo barato para exploração, sumarização e compactação; modelo forte para planejamento e edição crítica. Valide por A/B, porque modelos fracos podem aumentar o custo por sucesso.
- Reasoning effort adaptativo por fase (alto no plano e no debug, baixo em edições mecânicas).
- Multiagente apenas com ganho medido: o baseline da Anthropic é ~15× tokens.\[96\]
- Budgets por sessão e por tarefa com hard stop e evento `BudgetExceeded`.

## 23. Estratégia de performance

- Paralelizar tool calls read-only (grep, read, ls); serializar efeitos colaterais.
- Streaming fim a fim; TTFT e time-to-first-action como SLOs.
- Startup frio abaixo de 300 ms: lazy de MCP, LSP e skills; sem indexação bloqueante.
- Reuso de processos: shell persistente (tmux/PTY) quando houver estado; conexões HTTP keep-alive com providers.
- Cache de prompt com prefixo estável é a maior alavanca combinada de latência e custo.

## 24. Estratégia de segurança

1. **Dois eixos** (padrão Codex): sandbox (capacidade) × aprovação (quando perguntar).\[97\]
2. **Imposição pelo SO:** Seatbelt (macOS), bubblewrap + Landlock + seccomp (Linux).\[71\] Windows nativo: o Codex tem sandbox nativo; o Claude Code exige WSL2.\[98\]\[99\]
3. **Rede negada por padrão**, com proxy e allowlist (o sandbox do Claude Code roteia a rede por unix socket até um proxy externo).\[87\]
4. **Quebrar a lethal trifecta** (dados privados + conteúdo não confiável + canal de exfiltração): nunca aprovar automaticamente fetch e ação no mesmo run sem sandbox de rede.\[100\]
5. **Conteúdo do repositório é não confiável:** AGENTS.md, CLAUDE.md, issues, PRs e READMEs de dependências são vetores.\[101\]
6. **MCP:** allowlist por servidor, credenciais por servidor, validação de `iss` (2026-07-28), pinning de versões e de descrições de tools (contra rug-pull ou tool update gap, arXiv 2611.01976).\[48\]\[54\]
7. **Incidentes de referência (fontes secundárias, verificar antes de citar externamente):** divulgações da PromptArmor em jan/2026 (Notion AI, IBM Bob, Superhuman, Claude Cowork); CVE-2026-30615 (Windsurf, MCP zero-click RCE, CVSS 8.0); advisory OX Security de 15/04/2026 sobre injeção via MCP STDIO (mais de 7.000 servidores expostos, mais de 10 CVEs); CVE-2025-6514 (mcp-remote).\[5\]\[59\]
8. **Auditoria:** log append-only de decisões de permissão e de comandos executados.

## 25. Estratégia de quality assurance

- **Nunca confiar em "done" declarado pelo modelo.** O hook Stop executa o DoD configurado (testes, build, lint, type-check) e bloqueia o encerramento enquanto falhar.
- **Rastreabilidade de requisitos:** lista de critérios de aceite em arquivo; cada item exige evidência (teste, comando, artefato).
- **Detecção de reward hacking:** bloquear edição de testes existentes sem justificativa (PreToolUse em `**/test*`), detectar `skip`/`xfail` adicionados e proibir consulta à história git futura em avaliações (a auditoria Datacurve detectou trapaças via git history).\[6\]
- **Verificador independente** com contexto limpo, apenas para tarefas de alto risco ou no limite do modelo.
- **False completion rate** como métrica de primeira classe.

## 26. Estratégia de observabilidade

- **Padrão (local, sem consentimento adicional):** eventos estruturados JSONL por sessão; tokens (input, output, cache read/write); custo; latência por fase; tool calls; erros classificados.
- **Opt-in:** exportação OTLP; captura de conteúdo de prompts e respostas (desligada por padrão, como nas convenções GenAI).\[76\]\[102\]
- **Spans:** `invoke_agent`, `chat`, `execute_tool`. Atenção: as GenAI semconv estão em status Development. A primeira release standalone (v0.1.0, 21/11/2026, segundo fonte secundária) trouxe renomeações incompatíveis, e por isso é preciso isolar o mapeamento numa camada de adaptação (https://opentelemetry.io/blog/2026/agent-harness-genai-instrumentation/). \[91\]\[103\]\[104\]

## 27. Estratégia de extensibilidade

Quatro superfícies, um contrato: **skills** (conhecimento, Markdown), **hooks** (política e automação, subprocesso JSON), **MCP** (integrações externas) e **plugins** (empacotam os três, mais comandos e agentes, com manifesto e permissões). Compatibilidade nativa com AGENTS.md, SKILL.md e `.mcp.json`/`mcp_servers` reduz o custo de migração dos usuários de outros harnesses.

---

## 28. Anti-patterns

| Anti-pattern | Evidência | Consequência | Alternativa |
|---|---|---|---|
| Prompt de sistema gigante | O Pi compete com menos de 1K tokens | Tokens por turno, cache frágil | Prompt mínimo + skills\[105\] |
| Carregar todas as skills ou tools | Tool Search −85% | Contexto poluído, seleção pior | Progressive disclosure\[60\] |
| Multiagente por padrão | ~15× tokens; fragmentação (Cognition) | Custo e conflitos | Single-thread + subagentes read-only\[94\]\[106\] |
| Confiar em "done" | Reward hacking no SWE-bench Pro | Falsos sucessos | Gate executável |
| Segurança só por prompt ou classificador | Bypasses documentados em 2026 | Exfiltração e RCE | Sandbox do SO + egress\[107\] |
| Otimizar para um único leaderboard | Contaminação do Verified; vantagem de harness específica do modelo | Regressão em tarefas reais | Suíte privada + múltiplos benchmarks |
| Config com chaves ignoradas em silêncio | `mcpServers` vs. `mcp_servers` no Codex | Falhas invisíveis | Validação estrita de schema\[71\] |
| Medir produtividade por percepção | METR: −19% medido vs. +20% percebido | Decisões erradas | Telemetria objetiva\[108\]\[109\] |

---

## 29. Roadmap priorizado

| Fase | Entregas | Critério de aceitação | Métrica |
|---|---|---|---|
| 0 Fundação | Contratos (tool, hook, evento, config schema), suíte de eval com Harbor + 50 tarefas privadas | Baseline reproduzível (5 execuções, IC 95%) | Variância < 3 pp |
| 1 Runtime | Loop, streaming, cancel, budget, sessão JSONL, resume, headless JSONL | Resume após kill -9 sem perda | Crash recovery 100% |
| 2 Tools | read/write/edit/bash/grep/git, truncamento, paralelismo read-only | Paridade com baseline mini-SWE-agent | pass@1 ≥ baseline |
| 3 Segurança | Sandbox do SO, proxy de egress, permission engine, audit log | Suíte de ataque (MCPTox + injeções próprias) | Violação = 0 em suíte fixa |
| 4 Contexto | Compactação, progress files, cache de leitura, AGENTS.md | Tarefas longas sem estouro | Tokens por sucesso −X% vs. fase 2 |
| 5 QA | Stop gate DoD, proteção de testes, verificador opcional | False completion rate medido | FCR < limiar definido |
| 6 Extensões | Skills, hooks, cliente MCP 2026-07-28 com tool search, plugins | Compatibilidade com SKILL.md e AGENTS.md existentes | Overhead de startup < 50 ms |
| 7 Modelos | Multi-provider, effort, cascata, fallback | A/B por fase | Custo por sucesso |
| 8 Multiagente | Subagentes read-only, worktrees | Ganho medido vs. single | Δ pass@1 por Δ custo |
| 9 Observabilidade | OTel GenAI, painel de custo por sucesso | Traces completos | Cobertura de spans |
| 10 Diferenciais | Otimização automática do harness a partir de traces (Meta-Harness) | Ganho em held-out | Δ held-out > IC |

A reordenação em relação ao pedido original é intencional: a avaliação vem na Fase 0 e a segurança antes do contexto, porque sem medição nenhuma capacidade posterior pode ser validada, e sem sandbox nenhum modo autônomo é aceitável.

## 30. Backlog técnico (primeiros itens)

1. Schema JSON de config com rejeição de chaves desconhecidas e `config explain`.
2. Formato de sessão JSONL versionado (mensagens, tool calls, custos, checkpoints).
3. Edit com match exato, erro de ambiguidade e diff de retorno; truncador de saída com spill-to-file.
4. Wrapper de sandbox por SO + testes de escape (symlink, path traversal, `/proc`) e proxy de egress com allowlist.
5. Hook runner com timeout, kill de árvore de processos e contrato JSON.
6. Loader de SKILL.md, cliente MCP stateless com cache de `tools/list` (ttlMs) e gate DoD no Stop.

## 31. Checklist de maturidade

- [ ] Eval com 5 execuções e IC publicado por release
- [ ] Sandbox ligado por padrão em macOS e Linux
- [ ] Nenhuma ferramenta com efeito colateral fora do permission engine
- [ ] Custo por tarefa resolvida visível no CLI e no JSON
- [ ] False completion rate medido e com meta
- [ ] Config validada e telemetria de conteúdo desligada por padrão

## 32. Plano de experimentação

**Protocolo A/B:** mesmo modelo e versão, mesmo reasoning effort, mesmas tarefas e imagens de container (Harbor), mesmas ferramentas e limites de tempo, cache separado (frio vs. quente reportados à parte), 5 execuções independentes por tarefa e IC 95%. Os splits seguem o padrão dev/test estratificado: o paper arXiv 2606.11926 usa 36 tarefas de dev e 53 de teste held-out no TB 2.0, um bom modelo para evitar overfitting do harness.\[110\]

**Ablações obrigatórias:** (1) prompt mínimo vs. completo; (2) com e sem repo map; (3) com e sem tool search; (4) compactação em limiares de 60/75/90%; (5) com e sem verificador independente; (6) single vs. subagentes; (7) cascata vs. modelo único; (8) com e sem LSP diagnostics. **Regra de adoção:** a capacidade só entra se melhorar o custo por sucesso ou o pass@1 além do IC, sem piorar a taxa de violação de segurança. A sofisticação técnica, por si, não é critério.

**Separar modelo de harness:** rodar a matriz {3+ modelos} × {harness novo, mini-SWE-agent, Terminus-2}. A vantagem do harness é o efeito médio sobre os baselines por modelo, e a interação modelo × harness deve ser reportada (cf. arXiv 2612.00693).\[10\]

## 33. Lacunas de pesquisa (declaradas)

- **Concorrentes não verificados em fonte primária:** Cursor CLI, Cline, Roo Code, Kilo Code, Augment, Continue, Amp, Qwen Code, Warp, Amazon Q/Kiro, Devin (internos) e agentes DeepSeek.
- **Versões exatas** de Codex CLI, Claude Code, OpenCode, Gemini CLI, Copilot CLI, Aider e OpenHands não foram confirmadas em releases primárias nesta pesquisa. Permalinks de commit não foram coletados.
- **Catálogo de 100 itens por categoria** não foi atingido. Optou-se por não preencher com itens não verificados.
- **Números de incidentes** (CVE-2026-30615, OX Security, PromptArmor) e do Datacurve vêm de fontes secundárias.
- **Números de vendors** (84%, 85%, 98,7%, 15×, 90,2%, ~1M LOC) são autorrelatos sem replicação independente.\[111\]\[112\]
- **Evidência de custo por tarefa** nos leaderboards é escassa: a coluna de custo do TB 2.0 aparece vazia ("—") na maioria das entradas.\[1\]
- O estudo da Chroma sobre context rot agora tem fonte primária: o relatório técnico de 14/07/2025 (https://research.trychroma.com/context-rot), que avalia 18 LLMs. Ainda assim, trata-se de um estudo de recuperação em contexto longo, não de tarefas de coding agêntico.

## 34. Referências verificadas

Todas as URLs aparecem inline, junto a cada afirmação e recurso nas seções acima. Foram incluídas apenas URLs retornadas por buscas ou documentação consultada nesta pesquisa. Itens identificados só por ID arXiv (por exemplo, 2601.11868, 2604.25850, 2603.05344, 2604.03081, 2605.14460) podem ser resolvidos em https://arxiv.org/abs/<ID>.

## Fontes

1. [TERMINAL-BENCH](https://www.tbench.ai/leaderboard/terminal-bench/2.0)
2. [Pi coding agent explained: how it works and what Pi 1.0 changed](https://www.eesel.ai/blog/pi-coding-agent)
3. [GitHub - SWE-agent/mini-swe-agent: The 100 line AI agent that solves GitHub issues or helps you in your command line. Radically simple, no huge configs, no giant monorepo—but scores \>74% on SWE-bench verified!](https://github.com/swe-agent/mini-swe-agent)
4. [Meta-Harness: End-to-End Optimization of Model Harnesses](https://arxiv.org/html/2603.28052v1)
5. [The Lethal Trifecta: Why Your Coding Agent Is a Loaded Gun · Dik Rana](https://dikrana.dev/blog/the-lethal-trifecta/)
6. [SWE-bench Pro Leaderboard (November 2026): Every Model Score, Benchmarks, and Price per Point](https://www.morphllm.com/swe-bench-pro)
7. [Effective harnesses for long-running agents](https://daily.dev/posts/effective-harnesses-for-long-running-agents-7clzunmmu)
8. [Beyond Single Agents: Anthropic's Harness Design for Long-Running AI Development (with 3 worked examples) · GitHub](https://gist.github.com/0xK8oX/0292e8da944ceb9226a7c2500b47124e)
9. [Linux Foundation Announces the Formation of the Agentic AI Foundation… - Agentic AI Foundation (AAIF)](https://aaif.io/news/linux-foundation-announces-formation-of-aaif)
10. [Can Coding-Agent Leaderboards Tell Whether a Harness Advantage Is Model-Specific?An Audit of Terminal-Bench and SWE-bench](https://arxiv.org/html/2612.00693)
11. [Efficient Benchmarking of AI Agents](https://arxiv.org/pdf/2603.23749)
12. [SWE-Bench Pro Verified: A Reliable Benchmark for Software Engineering Agents](https://arxiv.org/pdf/2609.08149)
13. [Harness Engineering for Coding Agents: What It Is (2026)](https://www.agentastic.dev/harness-engineering)
14. [OpenAI's Agent-First Codebase Learnings](https://alexlavaee.me/blog/openai-agent-first-codebase-learnings/)
15. [METR on X: "We ran a randomized controlled trial to see how much AI coding tools speed up experienced open-source developers. The results surprised us: Developers thought they were 20% faster with AI tools, but they were actually 19% slower when they had access to AI than when they didn't." / X](https://x.com/METR_Evals/status/1943360399220388093)
16. [Does AI Coding Make Developers Faster?](https://www.datallmlab.com/blog/does-ai-coding-make-developers-faster.html)
17. [Codex (AI agent)](<https://en.wikipedia.org/wiki/Codex_(AI_agent)>)
18. [Codex CLI Security Model: The Two-Axis Approval and Sandbox Framework](https://codex.danielvaughan.com/2026/04/08/codex-cli-security-model-approval-sandbox-two-axis/)
19. [Agent approvals & security](https://developers.openai.com/codex/agent-approvals-security)
20. [Pi: The Minimal Agent Within OpenClaw](https://lucumr.pocoo.org/2026/1/31/pi/)
21. [Pi coding agent: The minimal terminal harness you extend yourself](https://allthings.how/pi-coding-agent-the-minimal-terminal-harness-you-extend-yourself/)
22. [pi (pi.dev) - AI Agent Architectures](https://agentarchitectures.com/framework/pi-dev)
23. [Pi (agent framework)](https://aiwiki.ai/wiki/pi_agent)
24. [OpenCode vs Aider (November 2026): 226k Stars vs 50k, MIT vs Apache, Free BYOK Agents Compared](https://www.morphllm.com/comparisons/opencode-vs-aider)
25. [OpenCode Review 2026: Desktop vs Terminal, Setup & Model Costs](https://www.aiagentslist.io/agents/opencode)
26. [Agents](https://opencode.ai/docs/agents/)
27. [Server](https://opencode.ai/docs/build/plugins/server/)
28. [Gemini CLI Configuration](https://google-gemini.github.io/gemini-cli/docs/get-started/configuration.html)
29. [GitHub - google-gemini/gemini-cli: An open-source AI agent that brings the power of Gemini directly into your terminal.](https://github.com/google-gemini/gemini-cli)
30. [Model Context Protocol (MCP) - GitHub Docs](https://docs.github.com/en/copilot/concepts/customizations/mcp)
31. [Using GitHub Copilot CLI - GitHub Docs](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/overview)
32. [Building a better repository map with tree sitter](https://aider.chat/2023/10/22/repomap.html)
33. [Aider Architecture Map — Architecture Guide](https://ggprompts.com/architecture/aider/)
34. [Context Condenser - OpenHands Docs](https://docs.openhands.dev/sdk/guides/context-condenser)
35. [GitHub - thatIsSharif/openhands · GitHub](https://github.com/thatIsSharif/openhands)
36. [The Linux Foundation Announces Formation of the Agentic AI Foundation](https://www.privacyguides.org/news/2025/12/24/the-linux-foundation-announces-formation-of-the-agentic-ai-foundation/)
37. [goose has a new home - the Agentic AI Foundation (AAIF)](https://goose-docs.ai/blog/2026/04/07/goose-moves-to-aaif/)
38. [Build a Team of Agents, or Do Not: The Multi-Agent Debate](https://perform.digital/blogs/multi-agent-debate/)
39. [Harness engineering: leveraging Codex in an agent-first world](https://businessdatasolutions.github.io/ai-wiki/sources/2026-02-11-lopopolo-codex-harness-engineering)
40. [Harness Engineering: Leveraging Codex in an Agent-First World • Lucky Snail](https://m.senall.com/en/posts/100-%E9%A9%BE%E9%A9%ADharness%E5%B7%A5%E7%A8%8B%E5%9C%A8%E6%99%BA%E8%83%BD%E4%BD%93%E4%BC%98%E5%85%88%E7%9A%84%E4%B8%96%E7%95%8C%E4%B8%AD%E5%88%A9%E7%94%A8-codex)
41. [Specification - Agent Skills](https://agentskills.io/specification)
42. [GitHub - ai-boost/awesome-harness-engineering: Awesome list for AI agent harness engineering: tools, patterns, evals, memory, MCP, permissions, observability, and orchestration. · GitHub](https://github.com/ai-boost/awesome-harness-engineering)
43. [Agent Skills Explained: How SKILL.md Files Work and Why They're Everywhere](https://www.firecrawl.dev/blog/agent-skills)
44. [Agent Skills Overview - Agent Skills](https://agentskills.io/home)
45. [Agent Skills Explained (2026)](https://www.innovation-insight.com/blog/agent-skills-explained)
46. [AI agent skills: the complete guide to what they are and how they work (2026) · SkillMD Blog](https://skillmd.com/blog/ai-agent-skills-complete-guide)
47. [SKILL.md Specification](https://deepwiki.com/agentskills/agentskills/2.2-skill.md-specification)
48. [Beyond Prompt Injection: The Tool Update Gap in LLM Agent Security](https://arxiv.org/pdf/2611.01976)
49. [Pi Coding Agent - prg.sh](https://prg.sh/bookmarks/Pi-Coding-Agent)
50. [The 'Lethal Trifecta' That Turns Prompt Injection Into Code Execution — and How to Check Your Claude Code Config for It - DEV Community](https://dev.to/stackscribe/the-lethal-trifecta-that-turns-prompt-injection-into-code-execution-and-how-to-check-your-44g1)
51. [Your MCP Setup Is the New Prompt Injection Surface: Securing Agents in 2026](https://www.keepmyprompts.com/en/blog/mcp-prompt-injection-surface-secure-agents-2026)
52. [opencode-docs/docs/official/lsp.md at main · mudrii/opencode-docs · GitHub](https://github.com/mudrii/opencode-docs/blob/main/docs/official/lsp.md)
53. [Harness Engineering Guide: How to Build an AI Agent Harness](https://www.nxcode.io/resources/news/harness-engineering-complete-guide-ai-agent-codex-2026)
54. [The 2026-07-28 Specification](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
55. [Model Context Protocol Specification (MCP Spec)](https://www.getmaxim.ai/topics/mcp-gateway/mcp-specification)
56. [Model Context Protocol (MCP) Guide 2026: Complete Reference](https://alicelabs.ai/en/insights/model-context-protocol-guide-2026)
57. [The 2026-07-28 MCP Specification Release Candidate](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
58. [Model Context Protocol Blog](https://blog.modelcontextprotocol.io/)
59. [EVOMAL: Self-Poisoning in Self-Evolving Coding Agents](https://arxiv.org/pdf/2608.25776)
60. [Code Execution With MCP: Cut Tool Tokens up to 98%](https://particula.tech/blog/code-execution-mcp-token-reduction-pattern)
61. [MCP Context Bloat Fix 2026 (Tool Search) — MCP.Directory](https://mcp.directory/blog/mcp-context-bloat-fix-2026-tool-search-code-mode-progressive-disclosure)
62. [Code execution with MCP: building more efficient AI agents \\ Anthropic - Michael Bargury](https://www.mbgsec.com/archive/2025-11-08-code-execution-with-mcp-building-more-efficient-ai-agents-anthropic/)
63. [Code execution with MCP for efficient agents \\ Anthropic](https://www.anthropic.com/research/code-execution-with-mcp)
64. [MCP Tool Poisoning in Agentic AI Frameworks: A Cross-Framework Measurement Study](https://arxiv.org/pdf/2611.03555)
65. [MCPTox: A Benchmark for Tool Poisoning Attack on Real-World MCP Servers](https://arxiv.org/pdf/2508.14925)
66. [Hooks reference - Claude Code Docs](https://code.claude.com/docs/en/hooks)
67. [Claude Code hooks: every event, with examples to copy](https://www.cubic.dev/blog/claude-code-hooks)
68. [Claude Code hooks: a practical guide (with real config)](https://scalably.io/blog/claude-code-hooks-guide)
69. [claude-code-ultimate-guide/guide/core/hooks-events-reference.md at main · FlorianBruniaux/claude-code-ultimate-guide · GitHub](https://github.com/FlorianBruniaux/claude-code-ultimate-guide/blob/main/guide/core/hooks-events-reference.md)
70. [OpenAI Codex CLI: install, config, sandbox, and usage](https://continuumcode.ai/guides/codex-cli/)
71. [stop the approval prompts - Codex CLI config - The Deep Feed](https://www.thedeepfeed.ai/posts/2026-06-10-stop-fighting-codex-cli-approval-prompts/)
72. [Harness Engineering: How Claude Code and Codex Became Long-Running Agentic-Engineering Systems](https://daviddaniel.tech/research/papers/harness-engineering/)
73. [Long-running Agents](https://addyosmani.com/blog/long-running-agents/)
74. [\[Paper Note\] Meta-Harness: End-to-End Optimization of Model Harnesses, Yoonho Lee+, arXiv'26, 2026.03 · Issue #5059 · AkihikoWatanabe/paper\_notes · GitHub](https://github.com/AkihikoWatanabe/paper_notes/issues/5059)
75. [(PDF) Meta-Harness: End-to-End Optimization of Model Harnesses](https://www.researchgate.net/publication/403308578_Meta-Harness_End-to-End_Optimization_of_Model_Harnesses)
76. [Inside the LLM Call: GenAI Observability with OpenTelemetry](https://opentelemetry.io/blog/2026/genai-observability/)
77. [Self-Harness: Harnesses That Improve Themselves](https://arxiv.org/pdf/2606.09498)
78. [SoL-Pi: Recursively Scaling Auto-Research Loops for Efficient Agent Harness](https://arxiv.org/pdf/2609.20519)
79. [SWE-Bench Pro V2: A Cleaner, Harder-to-Game Coding Benchmark](https://arxiv.org/pdf/2610.24206)
80. [Report on META-HARNESS](https://huggingface.co/blog/Svngoku/meta-harness-end-to-end-optimization-of-model)
81. [Causal Improvement Graph for Agentic Harness Optimization](https://arxiv.org/pdf/2610.05039)
82. [From Question Answering to Task Completion: A Survey on Agent System and Harness Design](https://arxiv.org/pdf/2606.20683)
83. [Harnesses for Inference-Time Alignment over Execution Trajectories](https://arxiv.org/pdf/2605.21516)
84. [CORVUS: Context Optimization and Reduction Via Underlying Synchronization for LLM Coding Agents](https://arxiv.org/pdf/2607.22711)
85. [DeepSWE: Measuring Frontier Coding Agents on Original, Long-Horizon Engineering Tasks](https://arxiv.org/pdf/2607.07946)
86. [Do More Agents Help? Evaluating Accuracy and Cost in LLM Multi-Agent Workflows](https://arxiv.org/pdf/2606.05670)
87. [Making Claude Code safer with sandboxing \\ Anthropic](https://www.anthropic.com/research/claude-code-sandboxing)
88. [Context Rot: Why LLMs Degrade as Context Grows (Complete Guide)](https://www.morphllm.com/context-rot)
89. [Linux Foundation forms Agentic AI Foundation to be new home for MCP, goose, and AGENTS.md - SD Times](https://sdtimes.com/ai/linux-foundation-forms-agentic-ai-foundation-to-be-new-home-for-mcp-goose-and-agents-md/)
90. [Anthropic's Multi-Agent Research Architecture Explained](https://theaiengineer.substack.com/p/how-anthropic-built-multi-agent-deep)
91. [Agent Observability with OpenTelemetry: Tracing LLM Calls and Agent Loops in Production](https://tobias-weiss.org/content/devops/agent-observability-opentelemetry/)
92. [OpenTelemetry Semantic Conventions for GenAI & Agents (2026)](https://openobserve.ai/blog/opentelemetry-genai-semantic-conventions/)
93. [OpenTelemetry GenAI Semantic Conventions Explained · Dash0](https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained)
94. [GenAI The Arguments for Single or Multi Agents: Deja Vu, All Over Again](https://medium.com/@jason.croucher/genai-the-arguments-for-single-or-multi-agents-deja-vu-all-over-again-35775b45032e)
95. [openhands-docs/sdk/guides/context-condenser.mdx at main · mvanhorn/openhands-docs · GitHub](https://github.com/mvanhorn/openhands-docs/blob/main/sdk/guides/context-condenser.mdx)
96. [Anthropic's Multi-Agent Research System Uses 15x the Tokens · Nadir](https://getnadir.com/blog/multi-agent-orchestration-15x-token-cost/)
97. [Codex CLI Network Security: requirements.toml Enforcement, Landlock, and Air-Gapped Deployments](https://codex.danielvaughan.com/2026/03/31/codex-cli-network-security-requirements-toml/)
98. [AI Coding Agent Sandbox: Fixing Approval Fatigue in CI](https://www.matthewswong.com/en/blog/anthropic-how-we-contain-claude-sandbox-approval-fatigue/)
99. [Claude Code Sandbox: Safe, Autonomous Automation - AI Arte](https://arte.itlibra.com/en/articles/claude-code-sandboxing-guide)
100. [Prompt Injection Defense 2026: The Lethal Trifecta Test](https://www.alekseialeinikov.com/en/blog/topics/security/prompt-injection-defense-2026-lethal-trifecta-test)
101. [The agent threat model: prompt injection, data and blast radius](https://developertoolkit.ai/en/org/agent-threat-model/)
102. [How to Instrument AI Agents with OpenTelemetry (2026 Guide) — andrew.ooo](https://andrew.ooo/answers/how-to-instrument-ai-agents-with-opentelemetry-2026-guide/)
103. [OpenTelemetry GenAI semantic conventions: spans, attributes](https://hashspan.dev/blog/opentelemetry-genai-semantic-conventions)
104. [OpenTelemetry for Agents: What the First GenAI Semantic Conventions Release (v0.1.0) Changes](https://aiagentinterviews.com/blog/opentelemetry-genai-conventions-v0-1-agent-telemetry)
105. [Pi Coding Agent: The Harness That Extends Itself](https://www.innobu.com/en/articles/pi-coding-agent-minimalism.html)
106. [Where Agentic AI Goes From Here. Multi-agent is not dead, MCP is not the…](https://levelup.gitconnected.com/where-agentic-ai-goes-from-here-775e7c517c6b?gi=a8fb25bfb55a)
107. [Your Agent Has a Lethal Trifecta Nobody Shipped a Fix For - DEV Community](https://dev.to/max_quimby/your-agent-has-a-lethal-trifecta-nobody-shipped-a-fix-for-5233)
108. [A Developer Survey Is Not a Measurement of Developer Productivity - Andrew Wegner](https://andrewwegner.com/metr-ai-productivity-study-update.html)
109. [METR Didn't Reverse Its 19% AI Slowdown (2026 Update)](https://particula.tech/blog/metr-reversed-19-percent-slower-ai-coding-study)
110. [Toward Generalist Autonomous Research via Hypothesis-Tree Refinement](https://arxiv.org/pdf/2606.11926)
111. [Anthropic's Code Execution with MCP — jangwook.net 아카이브](https://jangwook.net/en/blog/en/anthropic-code-execution-mcp/)
112. [Claude Code's Sandbox Is an npm Package. Run srt Yourself and Watch What It Blocks - DEV Community](https://dev.to/gabrielanhaia/claude-codes-sandbox-is-an-npm-package-run-srt-yourself-and-watch-what-it-blocks-50i9)
