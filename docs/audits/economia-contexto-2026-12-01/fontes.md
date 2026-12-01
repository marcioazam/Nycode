# Fontes e evidência bruta (auditoria de economia de contexto, 2026-12-01)

Coletado no thread principal em cinco rodadas. Provedores: API do GitHub (`gh api`, fonte primária dos repositórios), Keenable, Exa e Brave (busca e leitura, três provedores independentes), Hacker News (Algolia) e leitura direta do texto bruto da documentação e do changelog oficiais do Claude Code. O Perplexity estava indisponível nas quatro tentativas (sessão expirada). Estados: verified = a página lida afirma; quando a busca não achou nada, isso está escrito. O estado de cada alegação do relatório está em [alegacoes.md](alegacoes.md).

## Evidência primária via GitHub API

(2026-12-01 ~02:15 -03; `gh api repos/<r>`, `/releases/latest`, `/license`, `/readme`)

Metadados completos: /tmp/ctx-audit/meta.txt. READMEs: /tmp/ctx-audit/readme/.
- rtk-ai/rtk: Apache-2.0, v1.3.0 2026-11-30, 88k★. README L149 "Never blocks. If a filter fails, you get the raw output, and the command's exit code is passed through unchanged."; L158 hook reescreve comandos de shell; 100+ comandos; 18 agentes. "60-90%" na descrição do repo (autor).
- headroomlabs-ai/headroom (redirect de chopratejas/headroom): Apache-2.0, v0.45.0 2026-11-22 (relatório: v0.44.0 09/11 = desatualizado). README L38-39 "21–57% fewer input tokens on four agent scenarios, 90%+ on repeated JSON arrays"; L95 "Reversible (CCR)"; L121 "CacheAligner flags volatile content that would bust a provider KV-cache prefix. It never rewrites prompts."; L308 modo cache x token.
- mksglu/context-mode: Elastic License 2.0 (LICENSE), v2.2.4 2026-11-25; README L13/L29 "99.4% of output bytes saved (median of 36 rows with 10 KB or more of raw output)"; L56 Node 24.15.0+; zero telemetria.
- vincentkoc/tokenjuice: MIT, v0.11.2 2026-11-18; determinístico; `--raw/--full`, `--store`; integrações por "pre-tool wrapping" ou "result replacement".
- atlassian-labs/mcp-compressor: Apache-2.0, v0.40.2 2026-11-24, 146★; proxy CLI ou embutido Python/TS/Rust; `get_tool_schema`, `invoke_tool`, `list_tools` no nível max.
- knowsuchagency/mcp2cli: MIT, sem release GitHub, push 2026-11-09; README L9 "Save 96–99% of the tokens wasted on tool schemas" (relatório: 94-96% = divergente); skill.
- claudioemmanuel/squeez (NÃO citado no relatório; achado ao buscar "mcp-compressor"): Apache-2.0, v1.50.0; hooks em 7 CLIs incl. Pi; reversível (`squeez_retrieve`).
- SQZ: não resolvido pela busca do GitHub (rate limit) — pendente.
- mcproxy / tool-filter-mcp: não resolvidos — pendente. Achado vizinho: chris-schra/mcp-funnel (MIT, push 2025-11-24).
- microsoft/LLMLingua: MIT, última release v0.2.2 2024-04-09 (push 2026-11-30).
- Supercompress/Supercompress: MIT, v0.5.37 2026-10-01, 152★; README L20 "64.1% mean context cut on B5 (24 coding-agent cases)"; L119 "~5.8 s" p50 hospedado; L120-123 "Public cases (full suite) 390 ... Aggregate mean cut across all 390 cases is ~3.6%" => o relatório atribuiu 64,1% aos 390 casos: ERRADO (64,1% é em 24 casos; nos 390 é ~3,6%).
- oraios/serena: LICENSE "SolidLSP under the MIT License and the Serena application under GPL-3.0-or-later"; v2.1.0 2026-10-19.
- DeusData/codebase-memory-mcp: MIT, v0.12.1 2026-10-16, 49k★; badge "languages-164" (relatório: 158); README L479 preprint arXiv 2603.27277 "10× lower token use and 2.1× fewer tool calls"; "99,2%/120×" não aparece no README atual => não confirmado.
- jgravelle/jcodemunch-mcp: licença própria "Dual-Use License v1.3 (2026-11-23)", não comercial grátis; v1.108.515; README L3 "96.3% fewer tokens per lookup ... 15-lookup benchmark" (relatório 96,2%).
- zilliztech/claude-context: MIT, sem release GitHub, push 2026-11-24.
- upstash/context7: MIT, @upstash/context7-mcp@4.9.1 2026-11-27; README L137 "API backend, parsing engine, and crawling engine — are private".
- colbymchenry/codegraph: MIT, v1.6.7 2026-11-30. README L206 "44% lower cost and 62% fewer tokens on average" (re-medição 2026-08, autor); L208 "CodeGraph's responses leave about 80% more retrieval context resident ... 67k tokens against 18k" (autor admite custo de residência).
- vercel-labs/agent-browser: Apache-2.0, v0.45.0 2026-11-25.
- firecrawl/firecrawl: AGPL-3.0, v2.11.0 2026-06-19; firecrawl-mcp-server MIT.
- jina-ai/reader: Apache-2.0, sem release, último push 2026-05-22; README L16 "free, stable and scalable"; L27 refactor 2025-03 (Docker local).
- ArkNill/browsegrab: MIT, v0.1.2 2026-04-13, 8★, último push 2026-04-15; README L11 "~500-1,500 tokens/step (vs 4,000-10,000 for browser-use)".
- mem0ai/mem0: Apache-2.0, ts-v3.3.1 2026-09-25, push 2026-11-27; mem0ai/mem0-mcp archived=true (push 2026-03-24).
- langchain-ai/langgraph: MIT, cli==0.4.44 2026-11-25.
- BerriAI/litellm: MIT fora de `litellm/enterprise/`; v1.111.1 2026-11-29; descrição "Rust core with Python SDK".
- zilliztech/GPTCache: MIT, última release 0.1.44 2024-08-01, push 2026-09-22 (desacelerado: confirmado).
- ollama/ollama: MIT, v0.40.19 2026-11-26.
- ccusage/ccusage: MIT, v20.1.2 2026-11-25; fontes: Claude Code, Codex, OpenCode, Amp, pi-agent, Gemini CLI (README L54-71).
- openai/tiktoken: MIT, 0.14.0 2026-08-17.
- cocaxcode/token-optimizer-mcp: MIT, v0.1.0 2026-04-12, 3★, push 2026-05-21; README "14 tools · 9 CLI commands · 4 hooks" (relatório: 13).
- ooples/token-optimizer-mcp: MIT, v7.11.0 2026-11-14 (relatório: 7.4.4 out/2026 = desatualizado); README L31-32 "0.71× the cost (7 of 7 resolved ...)" SWE-bench Verified, autor.
- pi-infected/tokenade: Apache-2.0 (badge MIT OR Apache-2.0), v2.0.13 2026-11-29, 61★; "#1 on THOL" (benchmark do próprio projeto).
- JuliusBrussee/caveman: Apache-2.0, v5.1.0 2026-11-30, 124k★; hoje é harness/CLI além de skill. README L144 "'Be concise' is the real baseline ... /caveman cuts 3% more at the median ... The rules cost about 1,160 tokens of input"; L215 "cost drops 42.9% when total input tokens drop 16.3% ... fresh tool outputs pay 1.25× cache-write pricing. Shrinking tool outputs 85.7% on the wire".
- toon-format/toon: MIT, v4.4.0 2026-10-08; README L156 "Structures are deeply nested or non-uniform (tabular eligibility ≈ 0%) – compact JSON often wins outright."

## Evidência web (thread principal)

Perplexity FALHOU em 2026-12-01 ("cookies may be expired"): provedores usados = Keenable + Exa (dois independentes), leitura das páginas.

### W1 plataforma

- Cloudflare Code Mode: blog 2026-02-20 <https://blog.cloudflare.com/code-mode-mcp> "With just two tools, search() and execute() ... consuming only around 1,000 tokens"; README cloudflare/mcp: "Native MCP (full schemas) | 2,594 | 1,170,523" tokens. verified (keenable). Medida do próprio fornecedor; caso extremo.
- Anthropic advanced tool use (2025-11-24) <https://www.anthropic.com/research/advanced-tool-use>: Tool Search "85% reduction in token usage"; "Opus 4 improved from 49% to 74%, and Opus 4.5 improved from 79.5% to 88.1%"; "Tool Search Tool doesn't break prompt caching because deferred tools are excluded from the initial prompt entirely"; usar quando "Tool definitions consuming >10K tokens ... 10+ tools"; PTC "43,588 to 27,297 tokens, a 37% reduction on complex research tasks". verified (exa).
- Anthropic docs PTC <https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling>: "75-tool project-management agent benchmark ... reduced billed input tokens by roughly 38 percent with no change in task accuracy"; "On τ²-bench ... left scores unchanged and cost roughly 8 percent more. Sequential single-call workflows do not benefit."; "10 to 49 tool definitions see typical token savings of 20 to 40 percent". verified (exa).
- Anthropic docs tool search <https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool>: "ability to pick the right tool degrades once you exceed 30–50 available tools". verified (exa).
- Anthropic context editing <https://platform.claude.com/docs/en/build-with-claude/context-editing>: beta header `context-management-2025-06-27`; estratégias `clear_tool_uses_20250919`, `clear_thinking_20251015`; gatilho padrão "100,000 input tokens"; `keep` padrão "3 tool uses"; "Tool result clearing: Invalidates cached prompt prefixes when content is cleared." verified (keenable fetch live).
- Anthropic context management post 2025-09-29 <https://anthropic.com/news/context-management>: "context editing alone delivered a 29% improvement"; com memory tool 39%; teste de 100 turnos: -84% tokens (avaliação interna de busca agêntica, não de código). verified (keenable).
- Anthropic prompt caching <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>: "5-minute or 1-hour TTLs"; escrita 5m = 1.25x, 1h = 2x; leitura = 0.1x; "up to 4 cache breakpoints"; "lookback window is 20 blocks"; mínimo 512 tokens (Fable 5.2/Haiku 5.5) a 4096; "Modifying tool definitions ... invalidates the entire cache"; mudar thinking invalida blocos de mensagem; 1h deve vir antes de 5m. verified (keenable fetch live).
- OpenAI tool search <https://developers.openai.com/api/docs/guides/tools-tool-search>: "we recommend using namespaces or MCP servers when possible"; <https://developers.openai.com/api/docs/guides/function-calling>: "Only gpt-5.4 and later models support tool_search"; `defer_loading: true`. verified (keenable).
- OpenAI Assistants <https://developers.openai.com/api/docs/assistants/migration>: "The Assistants API was officially sunset on August 26, 2026". verified (keenable).

### W6 harnesses pares

- Claude Code MCP <https://code.claude.com/docs/en/mcp> (2026-11-28): "the default maximum is 25,000 tokens" (MAX_MCP_OUTPUT_TOKENS); aviso em 10,000 tokens; "Tool search is enabled by default"; "At 10% or more, tool search turns on"; `auto:5`. verified (keenable fetch).
- Claude Code costs <https://code.claude.com/docs/en/costs> (2026-11-30): "MCP tool servers are deferred by default, so only tool names and server instructions enter context"; subagentes: "verbose output stays in the subagent's context while only a summary returns". verified.
- Claude Code skills <https://code.claude.com/docs/en/skills> (2026-12-01): "The budget scales at 1% of the model's context window."; "each entry's combined text is capped at 1,536 characters regardless of budget." verified. (nycode main: `core/skills.ts:326-329` usa 1%, 1536 e teto 8000 chars.)
- Codex config <https://developers.openai.com/codex/config-file/config-sample.md>: `model_auto_compact_token_limit` ("unset uses model defaults"); "Compact after a final response at 80% of the usable context window" (`model_post_turn_compact_threshold_percent = 80`); `tool_output_token_limit = 12000 # tokens stored per tool output`; MCP `output_token_limit = 30000`; `project_doc_max_bytes = 32768`. verified (keenable).
- OpenCode config <https://docs.opencode.ai/docs/config>: `tool_output: { max_lines: 2000, max_bytes: 51200 }`; MCP em `mcp.servers.<nome>` com `type: "local"`, `command: [...]` (formato do relatório CONFIRMADO na doc atual); v1 <https://dev.opencode.ai/v1/docs/config>: `compaction: { auto: true, prune: false, reserved: 10000 }`, "prune - Remove old tool outputs to save tokens (default: false)"; v2 <https://v2.opencode.ai/compaction>: "prune ... currently has no runtime effect. V2 does not prune old tool outputs in place."; `keep.tokens` 8000, `buffer` 20000. verified (keenable).
- Claude Code env vars <https://code.claude.com/docs/en/env-vars> (2026-11-25): "BASH_MAX_OUTPUT_LENGTH ... (default: 30000; maximum: 150000)"; "CLAUDE_AUTOCOMPACT_PCT_OVERRIDE ... Use lower values like 50 to compact earlier; the variable can't raise the threshold"; `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, `/autocompact`. tools-reference: resultado acima do teto inline "arrives as a file path plus preview". verified (keenable). nycode: bash 2000 linhas/50 KB (`core/tools/truncate.ts:11-12`).
- Gemini CLI hooks <https://github.com/google-gemini/gemini-cli/blob/main/docs/hooks/reference.md>: `BeforeToolSelection` "Fires before the LLM decides which tools to call. Used to filter"; `PreCompress` "Advisory Only ... cannot block or modify the compression process"; enum com BeforeModel/AfterModel. verified (keenable). Relatório omitiu que PreCompress é só consultivo.
- Cursor hooks <https://cursor.com/docs/agent/hooks>: preToolUse, postToolUse, postToolUseFailure, subagentStart/Stop, beforeShellExecution, afterShellExecution, beforeMCPExecution, afterMCPExecution, preCompact, stop. verified (keenable). `failClosed`: a conferir.
- Codex MCP <https://developers.openai.com/learn/docs-mcp.md>: "codex mcp add openaiDeveloperDocs --url <https://developers.openai.com/mcp>"; "[mcp_servers.openaiDeveloperDocs] url ="; "The configuration is shared between both". verified (keenable).
- Claude Code model-config <https://code.claude.com/docs/en/model-config> (2026-12-01): "Models running with a native 1M window compact before the window fills, at about 967K tokens by default"; ajustar com `/autocompact 500k`, `autoCompactWindow`, `--autocompact`, `CLAUDE_CODE_AUTO_COMPACT_WINDOW`. verified (keenable fetch). => o padrão do CC em 1M é ~4x MAIS tardio que os 250k do nycode.
- Cursor hooks: cursor.com/docs/agent/hooks resolveu para <https://docs.grok.com/build/agents-window/hooks> (2026-11-23): `failClosed` booleano, padrão false; "Crashes, timeouts, and non-zero exit codes other than 2 fail open by default". verified (keenable fetch), com ressalva do redirecionamento.
- Codex plugins `enabled_tools`/`default_tools_approval_mode` e hooks de plugin do ChatGPT: NÃO verificados (página build-plugins não traz).

### W3 papers

- LongLLMLingua arXiv:2310.06839: "boosts performance by up to 21.4% with around 4x fewer tokens in GPT-3.5-Turbo ... 94.0% cost reduction in the LooGLE benchmark". verified. Condição: GPT-3.5-Turbo, QA multi-documento.
- LLMLingua-2 arXiv:2403.12968: "3x-6x faster than existing prompt compression methods ... end-to-end latency by 1.6x-2.9x with compression ratios of 2x-5x". verified.
- "Prompt Compression in the Wild" arXiv:2604.02985 (ECIR 2026): "LLMLingua achieves up to 18% end-to-end speed-ups, when prompt length, compression ratio, and hardware capacity are well matched ... Outside this operating window, however, the compression step"; "largest gains beyond ~5k-token prompts"; modelos open-source em GPU própria (não APIs de fronteira). verified.
- Diffusion: arXiv:2605.17932 "Prompt Compression in Diffusion Large Language Models: Evaluating LLMLingua-2 on LLaDA": "Summarization tasks remained comparatively robust under compression, while mathematical reasoning degraded substantially". verified.
- Cache semântico: arXiv:2611.01077 "Multi-Turn Semantic Caching for Low-Cost LLM Serving" (2026-10-31): "embedding similarity of requests and histories predicts poorly (AUC 0.62--0.74 on five workloads)". verified.
- The Complexity Trap arXiv:2508.21433 (JetBrains Research, NeurIPS 2025 DL4Code): "simple environment Observation Masking strategy halves cost relative to the Raw Agent while matching, and sometimes slightly exceeding, the solve rate of LLM-Summary"; híbrido -7%/-11%; SWE-agent em SWE-bench Verified, 5 configurações de modelo. verified. => base direta para microcompactação determinística antes do resumo por LLM.
- Context rot: Chroma (jul/2025) <https://research.trychroma.com/context-rot> "model performance degrades as input length increases"; arXiv:2607.17937 (Codex gpt-5.4-mini, auditoria de código): contexto limpo de 10.991 chars passa 8/10; contextos de 299.140 chars passam 3/10 (p=0,0698, amostra pequena). verified (keenable).

### W2/W5 restantes

- SQZ = ojuschugh1/sqz <https://github.com/ojuschugh1/sqz>: "dedups repeats to 13-token refs ... Rust, zero LLM calls"; releases: "SQZ_LOSSLESS=1 ... Only ANSI codes are stripped ... a repeat still comes back as a §ref:HASH§"; docs: "Every cached or deduplicated result can be expanded back to the original bytes with expand"; "Results that mention credentials, a stack trace or a migration are never cached". verified (keenable). Nota: o modo padrão tem formatadores com perda; "lossless" é opt-in => o relatório chamou de "lossless" algo que por padrão não é.
- LiteLLM <https://docs.litellm.ai/docs/proxy/caching_semantic.md>: ":::warning Semantic caching is designed for single-shot prompts. On multi-turn or agentic traffic it will replay stale responses."; "consecutive turns ... embeddings are ~0.99 similar. At any practical threshold, every turn matches the previous turn's cached entry". verified (keenable).
- tool-filter-mcp = respawn-app/tool-filter-mcp ("regex-based deny list"); mcproxy = team-attention/mcproxy (`.mcproxy.json`, filtra `tools/list`, bloqueia `tools/call`). verified (keenable). Há pelo menos 3 equivalentes (mcp-tool-filter, mcp-filter, mcp-filter-proxy).
- LLMLingua arXiv:2310.05736: "allows for up to 20x compression with little performance loss" em GSM8K, BBH, ShareGPT, Arxiv-March23. verified.
- MCP spec <https://modelcontextprotocol.io/specification/2025-11-25/server/tools.md>: "clients MUST consider tool annotations to be untrusted unless they come from trusted servers"; clientes SHOULD "Validate tool results before passing to LLM". verified. Revisões 2025-06-18 e 2025-11-25; draft de 2026-11-24.
- Gloaguen et al. arXiv:2602.11988 (ETH SRI): "context files result in no improvement in task success rates, while also increasing inference cost by over 20%"; "instructions in the context files are well followed". verified. (Já é a base do ADR-0003 do nycode.)
- OpenAI PTC <https://developers.openai.com/api/docs/guides/tools-programmatic-tool-calling>: "lets a model write and run JavaScript that coordinates its tools ... keep intermediate results in the hosted runtime"; `allowed_callers: ["programmatic"]`. verified (keenable). Sem número publicado.
- OpenAI prompt caching <https://developers.openai.com/api/docs/guides/prompt-caching>: `prompt_cache_retention`: `in_memory` "around 5 to 10 minutes of inactivity, up to one hour"; `24h`; cookbook: prompt de 900 tokens nunca acerta o cache (mínimo 1024); "For gpt-5.5 ... and all future models, the default is 24h". verified (keenable).
- JetBrains (2026-08-17) <https://blog.jetbrains.com/ai/2026/07/speak-to-ai-agents-like-cavemen-tosave-tokens>: "on real agentic work it trims about 8.5% of output tokens and about 10% of cost at absolute best, because the tokens that dominate agent sessions are code and tool calls"; 82 tarefas pareadas, sem dano (p = 0,82). verified. (O doc do repo cita "custo +11,6%": a página atual diz ~10% de economia "at absolute best" e InfoWorld relata custo acumulado maior por um outlier.)
- claude-context README: exige banco vetorial (Zilliz Cloud/Milvus) e chave de embedding. mem0 README: "Single-pass ADD-only extraction -- one LLM call"; entidades "embedded". agent-browser: `agent-browser mcp` (stdio), `snapshot`, skills; build em Rust. jina reader: self-host Docker sem estado.

### Pendências da primeira rodada (todas tratadas nas rodadas 2 a 5)

TOON: benchmark independente de acerto; Tokenjuice e Tokenade: replicação independente; Codex plugin `enabled_tools`; hooks de plugin do ChatGPT; preços do Context7; limite sem chave do Jina Reader; post "Writing effective tools for agents"; evidência de chamadas paralelas x turnos; BrowseGrab/cocaxcode: só o README do autor.

### Rodada 2 (2026-12-01, fechamento das lacunas; Keenable + Exa)

- Codex plugins <https://developers.openai.com/codex/plugins/build>: "[plugins.\"my-plugin\".mcp_servers.docs] enabled = true / default_tools_approval_mode = \"prompt\" / enabled_tools = [\"search\"]". verified (keenable). Config reference confirma `plugins.<plugin>.mcp_servers.<server>.default_tools_approval_mode`.
- ChatGPT/Codex plugin hooks <https://developers.openai.com/plugins/build/plugins>: "Hook scripts must exist in the execution environment; installing a plugin on the web doesn't deploy them."; <https://developers.openai.com/codex/hooks>: "Non-managed hooks must be reviewed and trusted before they run."; "Plugin hooks are not supported in cloud-orchestrated ChatGPT Work". verified (keenable).
- Claude Code MCP <https://code.claude.com/docs/en/mcp>: comando `claude mcp add --transport http ...` e `--scope user` presentes na página. verified (keenable fetch).
- Anthropic, Writing effective tools for agents (2025-09-11) <https://www.anthropic.com/research/writing-tools-for-agents>: "We suggest implementing some combination of pagination, range selection, filtering, and/or truncation with sensible default parameter values"; "For Claude Code, we restrict tool responses to 25,000 tokens by default."; `response_format` "concise" (72 tokens) x "detailed" (206 tokens). verified.
- Context7 preços <https://context7.com/plans>: Free "1,000 API calls per month"; "Pro plan costs $10 per seat per month ... 2,000 free API calls per seat per month, then $5 per 1,000 additional calls". verified (keenable).
- Jina Reader <https://jina.ai/reader/>: "20 RPM" sem chave, "500 RPM" com chave gratuita; "API pricing is based on the token usage". verified.
- TOON, avaliação independente: <https://improvingagents.com/blog/toon-benchmarks> (2025-10-28): "Accuracy with TOON wasn't as good as with either our slightly less token-efficient 'markdown table' format or ... JSON"; análise (Medium, 2025-11-07): em dados aninhados TOON 43,1% x JSON 50,3% x YAML 62,1%; arXiv:2603.03306 (geração): "plain JSON generation shows the best one-shot and final accuracy". verified (keenable). => TOON economiza tokens e perde acerto fora de tabelas uniformes.
- Chamadas paralelas: arXiv:2609.29251 (CAR-bench): "A conventional next-action agent can batch parallel tool calls, but a chain of dependent calls costs it one model call per round of results"; OpenReview JYM4xKpRgN: "parallel tool calling optimizes both the end-to-end latency ... and the cost of LLM API usage by reducing both the iteration count and total token consumption". verified (keenable). Evidência de mecanismo, não de agente de código com modelo de fronteira.
- Anthropic token counting <https://platform.claude.com/docs/en/api/messages/count_tokens>: "count the number of tokens in a Message, including tools, images, and documents, without creating it". verified.
- SkillsBench arXiv:2602.12670: skills curadas +16,2 pp; "Self-generated Skills provide negligible or negative benefit ... –1.3pp"; reanálise arXiv:2611.33943: queda líquida em 13 de 87 tarefas; arXiv:2605.20023: engenharia de software só +4,5 pp. verified (keenable).
- RTK, avaliações INDEPENDENTES:
  - JetBrains (2026-07-20) <https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings/>: SkillsBench, 86 tarefas, Claude Code + Sonnet 5, rtk v0.43.0. "Finding 2: No token savings; but a small, significant cost increase": "+7.6% more expensive per task (p=0.004) ... +13.8% more turns ... +14.3% more cache reads"; teto calculado antes: "≈3% of input tokens" porque "tool results are themselves only a slice of what a session bills as input, because the same context is re-read on every turn"; em esforço alto +0,1% (p=0,99); qualidade empatada. verified (exa).
  - Quesma (2026-09-11) <https://quesma.com/blog/does-rtk-make-ai-coding-cheaper/>: Terminal-Bench 2.1, 1.740 tentativas: Fable +1% por tarefa (sem diferença clara), DeepSeek +17%; "`rtk gain` is useless as a cost metric" (bytes/4, creditou 120,5 M tokens a um `head -1`); bug de laço: 339 erros seguidos com `rtk find`. verified (exa).
- Tokenade/THOL <https://tokenade.net/en/thol>: "THOL is maintained by Tokenade's author ... so it is not independent"; 7 tarefas longas, Claude Code 2.1.206 + Sonnet 4.6. Leitura independente (F. Bruniaux, 2026-09-30) <https://www.florian.bruniaux.com/blog/articles/reading-token-compression-benchmarks/>: Tokenade 0,768 (IC 0,647-0,900) em 17 tarefas; RTK 1,052 (0,913-1,190); "An advantage for the complete Tokenade configuration does not identify which mechanism caused it"; sem reprodução independente. verified (exa).
- Tokenjuice: busca por avaliação independente (Exa) não retornou nenhuma; só o README do autor.
- Recuperação de código, evidência independente: dev.to (2026-06-24) <https://dev.to/neko1313_4/how-much-does-context-cost-an-ai-coding-agent-grep-vs-graph-vs-lsp-measured-across-936-runs-33m8>: 936 execuções, Claude Code, 3 modelos, 1 repositório; tarefas difíceis (n=6): filesystem 0,71 e US$ 0,424; serena 0,85 e US$ 0,065; codegraph 0,93 e US$ 0,036; autor é criador do graphlens (conflito declarado). arXiv:2608.13568 (preliminar): "the LSP costs tokens (+6% to +118%)" em localização por símbolo; modelos usam grep por padrão ("0-6% semantic use"). sovgrid (2026-06-10): Serena com modelos locais, +50% a +158% de tokens de entrada em rename, N de 3 a 5. codegraph issue #1393 (2026-07-21, aberta): reprodução por concorrente (LemonCrow), 7 repositórios, Opus 4.8: custo -16,3%, tempo +22,7%. verified (keenable fetch + gh api).
- arXiv:2610.11647 "One Skill Too Many: How Co-Installed Skills Conflict in Coding Agents": 312 pares, 6.368 execuções; "a similar skill takes one in five runs from the installed skill". verified. => muitas skills parecidas se confundem; reforça orçamento e curadoria do catálogo.
- Claude Code microcompact: issue anthropics/claude-code#42542 (2026-04-02) descreve, a partir do código, três mecanismos: "Time-based microcompact ... old tool results are content-cleared"; "Cached microcompact ... uses cache_edits API to delete old tool results from server cache"; e compactação de memória de sessão; limiares remotos. Fonte secundária (análise de usuário), não documentação. Limites da ferramenta Read e aviso de "arquivo inalterado": não constam das páginas de docs lidas (tools-reference, how-claude-code-works) => não verificado na doc oficial.
- OpenAI MCP <https://developers.openai.com/api/docs/guides/tools-connectors-mcp>: "Only use remote MCP servers you trust with the Responses API. A malicious server can exfiltrate sensitive data from anything that enters the model's context." verified.
- Codex skills <https://developers.openai.com/codex/build-skills>: "Skills use progressive disclosure ... start with each skill's name and description, then load the full SKILL.md instructions when they decide to use that skill"; "This budget applies only to the initial skills list." verified.
- Compactadores, avaliações INDEPENDENTES (exa):
  - Vibecoding.cz, P. Zandl (2026-10-20) <https://www.vibecoding.cz/en/add-ons-that-promise-cheaper-claude-code-measured-on-84-runs/>: 84 execuções, Sonnet 5.5, testes ocultos. "Only Ponytail saved clearly and repeatedly"; "Caveman +5%, RTK −4%, Context Mode −1%, Headroom −2%" (ruído); "The agent never used Context Mode once. Zero calls to its tools in twelve runs"; Context Mode "added 14,500 tokens to the start of every session"; "entry tax ... written to the cache at the write rate".
  - daseinlabs/code-compression-bench (2026-07-04) <https://github.com/daseinlabs/code-compression-bench>: 100 tarefas SWE-bench Verified, Sonnet 4.6, custo por tarefa resolvida: base US$ 2,58; RTK US$ 3,07 (+19%); Headroom US$ 3,66 (+42%); Caveman US$ 2,05 (-21%). O dono do bench tem produto próprio no topo (Parsec): conflito.
  - ritza-co/headroom-benchmark <https://github.com/ritza-co/headroom-benchmark>: Codex CLI, 12 execuções: +0,3% na tarefa pequena; -24,6% de tokens faturados na pesada, +15% de tempo.
  - Entelligentsia/tokbench <https://github.com/Entelligentsia/tokbench> (piloto, N=1): rtk +27%, headroom +43% de tokens de entrada faturados; "touched slice ≈ 2.5% of total spend".
  - MCP Compressor, SQZ, squeez, Tokenjuice: nenhuma avaliação independente encontrada (Exa + Keenable).
- BrowseGrab: só páginas de catálogo que repetem o README (LobeHub: "3-7x fewer tokens per step"); nenhuma avaliação independente (keenable). cocaxcode: só o repositório, o npm (2026-05-21) e um catálogo; nenhuma avaliação independente (keenable).
- Roteamento para modelo barato: arXiv:2611.24324 (cascata com timeout: até 33% de GPU-hora e 16,4% no SWE-bench Verified "without sacrificing accuracy"); arXiv:2611.33402 (partial routing: delegar subtarefas a modelo barato); arXiv:2609.22951 (AgentRouter). verified (keenable). Evidência de pesquisa, não de harness de produção.
- Mem0: doc própria <https://docs.mem0.ai/core-concepts/memory-evaluation>: LoCoMo 92,5 com média de 6.956 tokens por consulta; independente arXiv:2610.29823 "MemoryTax": "Mem0 beats full context only with GPT-4o-mini, and its build alone costs more than a whole full-context rollout" (estudo curto, uma execução por célula). verified (keenable).
- LangGraph <https://docs.langchain.com/oss/python/langgraph/add-memory>: "Trim messages ... Delete messages ... Summarize messages"; "most LLMs still perform poorly over long contexts". verified.

### Rodada 3 (2026-12-01; Exa + API do GitHub)

- MCP Compressor: blog da Atlassian (2026-03-30) <https://www.atlassian.com/blog/development/mcp-compression-preventing-tool-bloat-in-ai-agents>: "reduces its tool-description overhead by 70–97%"; servidor GitHub MCP com 94 ferramentas: 17.600 tokens sem compressão; 3.900 / 3.300 / 2.200 / 500 nos quatro níveis; "tool compression had almost no impact on end-to-end quality in the evaluation setup we used" (sem número). Terceiros: StackOne (2026-03-31) <https://www.stackone.com/blog/mcp-token-optimization/>: "over-compression hurts tool selection accuracy" (argumento, sem medição); Pablo IB (2026-06-07) <https://pabloib.com/posts/2026-06-07-mcp-compressor-en-profundidad/>: "los números 70-97% NO están respaldados por benchmarks verificables". verified (exa).
- Tokenjuice: `docs/spec.md` <https://github.com/vincentkoc/tokenjuice/blob/main/docs/spec.md>: "prefer deterministic reducers over vague summaries"; "`--raw` is the explicit escape hatch"; "These are output-fixture measurements, not conversation replay, provider billing, cache savings". Relato de contribuidor (hxy91819): PR #32 "measured a real 69.5% savings on a live scripts/pr-review run"; issue #31 "~40% of Bash tool calls fall into this bucket" (comandos compostos sem compactação). Nenhuma medição de custo por terceiros. verified (exa).
- SQZ: páginas do autor <https://ojuschugh1.github.io/sqz/benchmark.html>: sessão de cinco cenários, 5.566 → 4.515 tokens (18,9%); "Identical file re-reads are rare"; "Small outputs can grow"; `BENCHMARKS.md`: chars/4 subestima a redução em 10,4 pontos nesses fixtures. squeez: benchmark do autor, 46 cenários, 91,2% por chars/4. Nenhum terceiro. verified (exa).
- Headroom: `pyproject.toml` (gh api): `requires-python = ">=3.11"`; classificadores 3.11 a 3.14. Claude Context: README L546 "Embedding Providers: OpenAI, VoyageAI, Ollama, Gemini". Caveman: README L383 "Apache-2.0, whole repo"; arquivos `LICENSE`, `LICENSE-MIT`, `LICENSING.md`. verified.
- Preço do Opus 5.5 no catálogo do nycode (`packages/ai/src/providers/data/anthropic.json`): input 4, output 20, cacheRead 0.2, cacheWrite 5 dólares por milhão; `contextWindow` 1000000; `supportsMidConvoSystemMessages: true`.
- Perplexity: terceira tentativa falhou ("cookies may be expired"). Subagentes: terceira tentativa falhou ("Devin rejected the client version").

### Rodada 4 (2026-12-01; changelog oficial do Claude Code lido direto, 1,48 MB)

- Claude Code changelog <https://code.claude.com/docs/en/changelog> (gerado do CHANGELOG.md oficial): "Removed the Read tool's \"file unchanged since your last Read\" stub: reading an unchanged file again returns its content" => o Claude Code TINHA um stub de releitura e o REMOVEU. Também: "Tool results larger than 50K characters are now persisted to disk (previously 100K)."; "Changed compaction so that uploaded files, downloads and saved tool results are no longer re-attached afterwards"; "Fixed some \"Autocompact is thrashing\" errors". verified (leitura direta do arquivo).
- Página oficial <https://code.claude.com/docs/en/context-window> (2026-11-17): após compactar, "Claude Code re-reads up to five of the files Claude has read or edited in the session"; preserva system prompt, CLAUDE.md, memória, descrições de skills, plano. verified (keenable fetch).
- A poda automática de resultados antigos ("microcompact") NÃO aparece no changelog nem na página de janela de contexto com esse nome; a única descrição é a issue anthropics/claude-code#42542 (análise de código por usuário).

### Rodada 5

(2026-12-01; terceiro provedor: Brave; HN Algolia; documentação oficial lida em texto bruto)

- Claude Code, documentação oficial <https://code.claude.com/docs/en/costs> (texto bruto, linhas 45 e 51): "1 expected rebuild (compaction or tool-result clearing)"; "Expected rebuilds: when Claude Code has itself just rewritten the conversation, by compaction or by clearing old tool results from context, it counts the same kind of miss as an expected rebuild instead." => a limpeza de resultados antigos de ferramenta é oficial, e a própria doc diz que ela causa uma reconstrução de cache. verified (curl + grep). As páginas how-claude-code-works, context-window e memory não detalham gatilho nem quantidade.
- Catálogo de estudos de terceiros (F. Bruniaux, 2026-09-30) <https://cc.bruniaux.com/token-savings/>, lido com Keenable:
  - RTK: Dasein +13% (independente); Stet.sh +13% e depois -9% (independente, Codex + GPT-5.6 Sol, 140 execuções); JetBrains +7,6% / +0,1%; Codepointer, reexecução contrafactual de 500 sessões reais: -0,5%; THOL +7,1% (não independente).
  - Headroom: Dasein +44%; Marmelab -4% (modo cache) e +32% (modo token); Codepointer -2,8%; THOL +52,8%.
  - Context Mode: Stet.sh +72% e +33%.
  - Caveman: Dasein -19%; Stet.sh +9% e -12%; JetBrains -8,5% de saída; Codepointer -0,4%; THOL -13,6%.
  - Ponytail: Stet.sh +20% e -2%; THOL -3,5%; Tura-AI -8,9%.
  - squeez: THOL -6,9% em 7 tarefas longas (THOL é do autor do Tokenade: terceiro em relação ao squeez, mas não neutro).
  - codegraph: THOL -7,6%. lean-ctx: THOL +10,3%.
  - sqz, tokenjuice, Tokenade, mcp2cli, token-optimizer (ooples), Serena, jCodeMunch, Context7: nenhum estudo de terceiros listado.
- ComputingForGeeks (2026-04, atualizado 2026-11-30) <https://computingforgeeks.com/reduce-claude-code-token-usage-tools/>: uma tarefa em `sindresorhus/ky`, Claude Code 2.1.116 + Sonnet 4.5: token-optimizer (ooples) -23% de tokens; Caveman -37% a -38%; RTK 0% nessa tarefa; Context Mode só instalação verificada. Independente, N=1.
- Tokenjuice medido por terceiro (concorrente): PR ooples/token-optimizer-mcp#370: "tokenjuice (installed) 0.861 [0.818, 0.905] −13.9%" contra o controle. verified (brave).
- token-optimizer (ooples) no THOL (README do projeto citando o THOL): modo assist 0,971 de nota em 14,4 turnos contra 0,969 em 16,2 do controle; modo enforce custa 1,471x o controle.
- mcp2cli: Show HN de 2026-03-09 (146 pontos, 96 comentários) <https://news.ycombinator.com/item?id=47305149>; comentários de terceiros apontam que falta mostrar que o acerto de chamada de ferramenta se mantém ("The token savings bit is interesting but seems incomplete without showing that tool call accuracy holds up"); nenhuma medição. verified (HN Algolia).
- cocaxcode: varredura de terceiros (mcptrustchecker, 2026-10-05): nota A 93/100, 2 achados; nenhum benchmark. BrowseGrab: nada além de catálogos. SQZ: nada além das páginas do autor. HN Algolia: 0 histórias para sqz, cocaxcode, ooples, mcp-compressor.
- "Squeez" citado por computalis.cc como tendo trabalho revisado por pares (0,86 de recall, ~92% de compressão em 11.000 exemplos): não confirmei que seja o mesmo projeto `claudioemmanuel/squeez`; não usado.

## Metadados dos repositórios

Saída de `gh api repos/<r>` e `/releases/latest` em 2026-12-01.

```text
rtk-ai/rtk | 88362★ | lic=Apache-2.0 | pushed=2026-12-01 | archived=false | CLI proxy that reduces LLM token consumption by 60-90% on common dev commands. S | release=v1.3.0 2026-11-30
oraios/serena | 31862★ | lic=NOASSERTION | pushed=2026-11-27 | archived=false | A powerful MCP toolkit for coding, providing semantic retrieval and editing capa | release=v2.1.0 2026-10-19
zilliztech/claude-context | 12748★ | lic=MIT | pushed=2026-11-24 | archived=false | Code search MCP for Claude Code. Make entire codebase the context for any coding | release={"message":"Not Found","documentation_url":"https://doc
upstash/context7 | 65714★ | lic=MIT | pushed=2026-12-01 | archived=false | Context7 Platform -- Up-to-date docs for AI agents | release=@upstash/context7-mcp@4.9.1 2026-11-27
vercel-labs/agent-browser | 54847★ | lic=Apache-2.0 | pushed=2026-11-30 | archived=false | Browser automation CLI for AI agents | release=v0.45.0 2026-11-25
jina-ai/reader | 12296★ | lic=Apache-2.0 | pushed=2026-05-22 | archived=false | Convert any URL to an LLM-friendly input with a simple prefix <https://r.jina.ai/> | release={"message":"Not Found","documentation_url":"https://docs.gi
toon-format/toon | 25676★ | lic=MIT | pushed=2026-11-26 | archived=false | 🎒 Token-Oriented Object Notation (TOON) – compact, human-readable serialization  | release=v4.4.0 2026-10-08
mksglu/context-mode | 34642★ | lic=NOASSERTION | pushed=2026-12-01 | archived=false | Free, local plugin that keeps tool output out of your coding agent's context win | release=v2.2.4 2026-11-25
headroomlabs-ai/headroom | 81219★ | lic=Apache-2.0 | pushed=2026-12-01 | archived=false | Compress tool outputs, logs, files, and RAG chunks before they reach the LLM. 20 | release=v0.45.0 2026-11-22
JuliusBrussee/caveman | 124043★ | lic=Apache-2.0 | pushed=2026-11-30 | archived=false | why use many token when few token do trick. Skill + local proxy for coding agent | release=v5.1.0 2026-11-30
colbymchenry/codegraph | 79288★ | lic=MIT | pushed=2026-12-01 | archived=false | Pre-indexed code knowledge graph, auto syncs on code changes, for Claude Code, C | release=v1.6.7 2026-11-30
cocaxcode/token-optimizer-mcp | 3★ | lic=MIT | pushed=2026-05-21 | archived=false | Orchestration + observability + coach layer for Claude Code token optimization.  | release=v0.1.0 2026-04-12
atlassian-labs/mcp-compressor | 146★ | lic=Apache-2.0 | pushed=2026-11-24 | archived=false | An MCP server wrapper for reducing tokens consumed by MCP tools, available in ty | release=v0.40.2 2026-11-24
vincentkoc/tokenjuice | 556★ | lic=MIT | pushed=2026-11-30 | archived=false | 🧃 Token weight loss. Lean output compaction for terminal-heavy agent workflows.  | release=v0.11.2 2026-11-18
knowsuchagency/mcp2cli | 2445★ | lic=MIT | pushed=2026-11-09 | archived=false | Turn any MCP, OpenAPI, or GraphQL server into a CLI — at runtime, with zero code | release={"message":"Not Found","documentation_url":"https://docs.gi
microsoft/LLMLingua | 6903★ | lic=MIT | pushed=2026-11-30 | archived=false | [EMNLP'23, ACL'24] To speed up LLMs' inference and enhance LLM's perceive of key | release=v0.2.2 2024-04-09
Supercompress/Supercompress | 152★ | lic=MIT | pushed=2026-11-29 | archived=false | Query-aware context compression for LLMs and coding agents. Cut ~65% of input to | release=v0.5.37 2026-10-01
DeusData/codebase-memory-mcp | 49399★ | lic=MIT | pushed=2026-11-29 | archived=false | Local code intelligence for developers and AI agents. Connect code, docs and inf | release=v0.12.1 2026-10-16
jgravelle/jcodemunch-mcp | 2875★ | lic=NOASSERTION | pushed=2026-12-01 | archived=false | Symbol-level code retrieval for AI agents: fetch the function you need, not the  | release=v1.108.515 2026-11-30
firecrawl/firecrawl | 213898★ | lic=AGPL-3.0 | pushed=2026-12-01 | archived=false | Firecrawl is the knowledge infrastructure to make your agents smarter. It connec | release=v2.11.0 2026-06-19
ArkNill/browsegrab | 8★ | lic=MIT | pushed=2026-04-15 | archived=false | Token-efficient browser agent for local LLMs — Playwright + accessibility tree + | release=v0.1.2 2026-04-13
mem0ai/mem0 | 69804★ | lic=Apache-2.0 | pushed=2026-11-27 | archived=false | The Memory Layer for AI Agents - Drop-in memory infrastructure for AI agents and | release=ts-v3.3.1 2026-09-25
mem0ai/mem0-mcp | 661★ | lic=Apache-2.0 | pushed=2026-03-24 | archived=true |  | release={"message":"Not Found","documentation_url":"https://docs.github.com/rest/releases/releases#get-the-latest-release","status":"404"}
langchain-ai/langgraph | 45632★ | lic=MIT | pushed=2026-11-30 | archived=false | Build resilient agents. | release=cli==0.4.44 2026-11-25
BerriAI/litellm | 64215★ | lic=NOASSERTION | pushed=2026-12-01 | archived=false | The fastest, litest AI Gateway. Rust core with Python SDK. Call 100+ LLM APIs in | release=v1.111.1 2026-11-29
zilliztech/GPTCache | 8234★ | lic=MIT | pushed=2026-09-22 | archived=false | Semantic cache for LLMs. Fully integrated with LangChain and llama_index.  | release=0.1.44 2024-08-01
ollama/ollama | 188666★ | lic=MIT | pushed=2026-12-01 | archived=false | Get up and running with Inkling, Kimi, GLM, MiniMax, DeepSeek, gpt-oss, Qwen, Ge | release=v0.40.19 2026-11-26
ccusage/ccusage | 19681★ | lic=MIT | pushed=2026-12-01 | archived=false | npx ccusage | release=v20.1.2 2026-11-25
openai/tiktoken | 19751★ | lic=MIT | pushed=2026-11-08 | archived=false | tiktoken is a fast BPE tokeniser for use with OpenAI's models. | release=0.14.0 2026-08-17
ooples/token-optimizer-mcp | 597★ | lic=MIT | pushed=2026-11-30 | archived=false | 91.5% fewer tokens on tool output on Headroom's own benchmark, where Headroom re | release=v7.11.0 2026-11-14
pi-infected/tokenade | 61★ | lic=Apache-2.0 | pushed=2026-11-30 | archived=false | Cut your AI coding agent's token bill, locally: Claude Code, Codex, Cursor, Copi | release=v2.0.13 2026-11-29
claudioemmanuel/squeez | 253★ | lic=Apache-2.0 | pushed=2026-11-24 | archived=false | Hook-based token compressor for 7 AI CLI hosts (Claude Code, Copilot CLI, OpenCo | release=v1.50.0 2026-11-24
ojuschugh1/sqz | 680★ | lic=Apache-2.0 | pushed=2026-11-12 | archived=false | Context compression for AI coding agents: compresses tool output before it enter | release=v2.2.0 2026-11-12
team-attention/mcproxy | 19★ | lic=MIT | pushed=2026-01-08 | archived=false | MCP Proxy with tool filtering for Claude Code | release=v0.1.0 2026-01-08
respawn-llc/tool-filter-mcp | 37★ | lic=MIT | pushed=2026-11-01 | archived=false | MCP proxy server that filters tools from upstream MCP servers via regex-based de | release=v0.5.0 2026-11-01
```
