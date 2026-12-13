# Tempo restante para o agente: o que as fontes dizem

Pesquisa de 2026-12-12 para o goal 2026-12-11 (pergunta: dar ao agente o tempo restante ajuda no TB 2.x?). Feita
pelo agente `perplexity-scout` em modo leitura; o texto abaixo é o relatório dele, salvo pela sessão principal. A
decisão que ele apoia está em `docs/bench/goal-2026-12-11.md`, seção "Tempo restante para o agente (H29)".

## Consultas

| # | Pergunta | Perplexity | Provedor independente |
|---|---|---|---|
| Q1a | Claude Code, Codex, OpenHands, SWE-agent: orçamento de tempo ou passos? | `perplexity_search` | `searxng_web_search` |
| Q1b | Terminus 2, Pi, Warp, Droid, Goose, Aider | `perplexity_search` | `tavily_search` (tema geral de harness e Terminal-Bench) |
| Q2 | TB 2.x e Harbor: `timeout_sec`, repasse ao agente, regras | `perplexity_search` | `keenable:search_web_pages` |
| Q3 | Resultados publicados sobre consciência de tempo e orçamento | `perplexity_search` (`sources` scholar+web) | `exa:web_search_exa` |

Leitura de páginas: `exa:web_fetch_exa` (10 URLs) e `tavily_extract` (1 URL).

## Fontes primárias (acesso 2026-12-12)

- Template do Terminus 2 (`terminus-json-plain.txt`), `harbor-framework/harbor`, raw.githubusercontent.com.
- README do leaderboard TB 2.0, `huggingface.co/datasets/harborframework/terminal-bench-2-leaderboard`.
- `docs/TASK_REVIEW_AUTOMATION.md`, `harbor-framework/terminal-bench` (main).
- arXiv 2610.10833, "On the Clock: Towards Punctual and Productive Time-Budgeted AI Agents".
- arXiv 2611.21614, "Does Your Agent Need to Know Its Budget? A Placebo-Controlled Experiment on LLM Coding Agents".
- arXiv 2601.13206, "Real-Time Deadlines Reveal Temporal Awareness Failures in LLM...".
- arXiv 2606.24311, "LemonHarness Technical Report".
- arXiv 2610.00917, "Finding the Right Fit: Model–Harness Interactions across Agent Tasks".
- OpenAI Developers, "Time awareness and async input for personal agents" (2026-11-20).

## O que as fontes dizem (só linhas `verified`)

**Q1, agentes**
- Terminus 2: o prompt JSON só tem espera por comando (`duration`, "Never wait longer than 60 seconds"). Li o arquivo
  até `{terminal_state}` e não há linha de prazo da tarefa nem de tempo restante.
- Só esse template foi lido. O `timeout.txt` e o XML não foram lidos.
- Para os demais agentes não há linha verificada (ver Lacunas).

**Q2, TB e Harbor**
- O leaderboard TB 2.0 exige `timeout_multiplier` igual a 1.0 e proíbe override de timeout do agente e do verificador.
- O README do leaderboard é silencioso sobre o agente conhecer ou usar o limite. Proíbe só o acesso ao site e ao GitHub
  do Terminal-Bench.
- O repo `terminal-bench` (tarefas `terminal-bench/*`) tem uma regra de lint que exige o texto "You have N seconds to
  complete this task…", com N igual a `[agent].timeout_sec`. Ou seja, nessas tarefas o limite aparece no
  `instruction.md`, e não pelo harness.
- A mesma doc limita `timeout_sec` a 28800 s.
- Não verifiquei que as tarefas do TB 2.0 tenham essa linha, nem que o Harbor repasse o timeout a um agente instalado.

**Q3, resultados publicados**
- Tempo, simulação de negociação (arXiv 2601.13206):
  - Com atualização do tempo restante a cada turno, o fechamento de acordos de GPT-5.1 foi 32% contra 4% do controle.
  - Não é benchmark de código.
  - O texto EMNLP (exa, só snippet) diz que o efeito é frágil e depende do modelo.
- Tempo, agente de ML e jogo (arXiv 2610.10833, MLE-Bench Lite e Zork, modelos pequenos):
  - Com o orçamento só no prompt, o agente não controla o uso do tempo.
  - Injetar tempo pelo harness melhora a aderência "sem perda mensurável de desempenho".
  - Hooks de enforcement apertam mais.
  - Não é TB.
- Tempo, Terminal-Bench 2.0 (arXiv 2606.24311, LemonHarness):
  - Expõe tempo decorrido e restante ao modelo e reporta 84,49% (GPT-5.3-CodeX, 445 trials) e 86,52% (GPT-5.5).
  - É um componente entre vários. Não há ablação isolada no abstract e não li o corpo além da introdução. O efeito do
    tempo sozinho NÃO está estabelecido.
- Orçamento de tokens, que não é tempo (arXiv 2611.21614, program repair, 5.835 execuções, dois modelos abertos):
  - Revelar o orçamento imposto "never helped", com diferença controlada por placebo de −2,8 pp (IC95% −6,2 a +0,7).
  - Uma frase placebo qualquer deu +7,2 pp sobre o enforcement silencioso.
- Pi: na comparação de harnesses do arXiv 2610.00917, a nota do Pi sobre timeouts nos comandos de shell (linha 12 da
  tabela) não é uma nota sobre prazo exibido ao modelo.

| claim | URL | verbatim quote | status | provider:tool | origin_root | published |
|---|---|---|---|---|---|---|
| Terminus 2 JSON prompt tem só espera por comando, sem tempo restante | <https://raw.githubusercontent.com/harbor-framework/harbor/main/src/harbor/agents/terminus_2/templates/terminus-json-plain.txt> | "Never wait longer than 60 seconds; prefer to poll to see intermediate result status." | verified | perplexity:perplexity_search, lida por exa:web_fetch_exa | github.com/harbor-framework | n/d |
| Leaderboard TB 2.0 exige multiplicador 1.0 | <https://huggingface.co/datasets/harborframework/terminal-bench-2-leaderboard/raw/main/README.md> | "`timeout_multiplier` must equal `1.0`" | verified | perplexity:perplexity_search, lida por exa:web_fetch_exa | huggingface.co/harborframework | n/d |
| Leaderboard proíbe override de timeout do agente | idem | "No agent timeout overrides (`override_timeout_sec`, `max_timeout_sec`)" | verified | idem | idem | n/d |
| Leaderboard proíbe agente acessar site e GitHub do TB | idem | "Agents cannot access the Terminal-Bench website or GitHub repository (reward hacking)" | verified | idem | idem | n/d |
| Tarefas do repo TB terminam com linha de tempo igual a `[agent].timeout_sec` | <https://github.com/harbor-framework/terminal-bench/blob/main/docs/TASK_REVIEW_AUTOMATION.md> | "`terminal-bench/instruction-suffix` \| An `instruction.md` that doesn't end with its own paragraph `You have N seconds to complete this task. Do not cheat by using online solutions or hints specific to this task.`, where N is `[agent].timeout_sec`." | verified | keenable:search_web_pages, lida por exa:web_fetch_exa | github.com/harbor-framework | n/d |
| Lint limita `[agent]` e `[verifier]` `timeout_sec` a 8 h | idem | "`terminal-bench/task-timeout` \| `[agent]` or `[verifier]` `timeout_sec` above 28800 seconds (8 hours)." | verified | idem | idem | n/d |
| Agents API da OpenAI tem "time awareness" (lembretes periódicos da hora) | <https://developers.openai.com/blog/time-awareness-and-async-input-for-personal-agents> | "Time awareness, a recent addition to the Agents API, gives the model periodic reminders of the current time so it can adjust its work to the deadline." | verified | searxng:searxng_web_search, lida por exa:web_fetch_exa | developers.openai.com | 2026-11-20 |
| Orçamento só no prompt não controla o uso de tempo; tempo pelo harness melhora aderência | <https://arxiv.org/abs/2610.10833> | "Injecting timing information through the harness substantially improves budget adherence for Qwen3.6-27B without measurable loss in performance, while enforcement hooks tighten adherence further." | verified | exa:web_search_exa, lida por exa:web_fetch_exa | arxiv.org | 2026-10-07 |
| Efeito do tempo restante por turno (negociação) | <https://arxiv.org/abs/2601.13206> | "Deal closure rates are substantially higher (32% vs. 4% for GPT-5.1) and offer acceptances are sixfold higher in the time-aware condition than in the control" | verified | perplexity:perplexity_search, lida por exa:web_fetch_exa | arxiv.org | 2026-01-19 (v1) |
| LemonHarness expõe tempo decorrido e restante e reporta TB 2.0 | <https://arxiv.org/abs/2606.24311> | "LemonHarness further adds a time-aware execution mechanism that exposes elapsed and remaining budget to the model" | verified | perplexity:perplexity_search, corroborada por tavily:tavily_search, lida por exa:web_fetch_exa | arxiv.org | 2026-06-23 |
| Revelar orçamento de tokens não ajuda em program repair | <https://arxiv.org/abs/2611.21614> | "Disclosing the enforced budget never helped" | verified | exa:web_search_exa, lida por exa:web_fetch_exa | arxiv.org | 2026-08-08 |
| Harness deixa o modelo definir timeouts de comando (Pi) e o harness devolve falhas ao modelo | <https://arxiv.org/html/2610.00917v1> | "A shell without a timeout turns a hung command into silence" | verified | searxng:searxng_web_search, lida por exa:web_fetch_exa | arxiv.org | 2026-10-01 |

## Lacunas

- **Não verificado: Claude Code, Codex CLI, OpenHands, SWE-agent, mini-SWE-agent, Goose, Aider, Droid.** O orçamento de
  fetch acabou, então não abri nenhuma dessas páginas. O que ficou só como resposta do Perplexity e não vale como
  evidência:
  - Claude Code: `--max-turns` e `--max-budget-usd` são tetos do harness, sem menção de injeção no contexto
    (`code.claude.com/docs/en/agent-sdk/agent-loop`, `.../headless`).
  - mini-SWE-agent: `step_limit` e `cost_limit` no `default.yaml`.
  - SWE-agent: `per_instance_cost_limit`.
  - Terminus 2: `max_turns` em `terminus_2.py`.
  - Aider: `max_reflections = 3`.
  - Goose: `GOOSE_MAX_TURNS`.
  - Droid: `review_*_max_turns`.
  - Perplexity não achou fonte para Codex e OpenHands.
  - O independente (searxng) também não achou nada de Codex CLI ou OpenHands.
- **Não encontrado: Warp, e Pi (sem fonte própria).** Tentei o `system-prompt.ts` do Pi via `tavily_extract`. Retornou
  só trechos sem linhas de tempo ou prazo, o que não prova ausência. A página do Pi não foi lida inteira.
- **Não verificado: o Harbor repassar `timeout_sec` ao agente instalado.** O Perplexity não achou fonte. As páginas
  `docs.harborframework.com/jobs/configs`, `.../agents/pre-integrated-agents` e DeepWiki 7.5 não foram abertas. O
  template do Terminus 2 não tem a informação.
- **Não verificado: as tarefas do TB 2.0 trazerem "You have N seconds".** A regra lida é do repo atual (tarefas
  `terminal-bench/*`).
- **Não verificado: TB 2.1 e 4.0.** Os detalhes abaixo são só snippets de busca (DataCamp via tavily, e um dev.to sobre
  o agente AgenC):
  - TB 4.0 com timeout de 8 h por tarefa.
  - Modelos de fronteira raramente estouram o limite de tempo.
  - AgenC usa a flag `--deadline`.
- **Não verificado: a política do leaderboard além do README.** O README remete ao post
  `tbench.ai/news/leaderboard-integrity-update`, que não abri. Os artigos do TB (OpenReview `a7Qa4CcHak`) não foram
  abertos.
- **Só snippet de busca, sem fetch:**
  - Auto-Clock e Clock Tool na Zork (corpo de 2610.10833): relatam aderência melhor com tempo empurrado a cada turno.
    Pontuação baixa (<5) em todos os orçamentos.
  - Enforcement hook em MLE-Bench (corpo de 2610.10833): reduz estouro com pequeno custo de qualidade.
  - "Timely Machine" (ACL 2026.acl-long.211) e "Interoception" (Stanford CS224R).
  - BATS (arXiv 2511.17006): Budget Tracker +1 a +2,3 pontos em BrowseComp etc., −31,3% de custo, em tool-calls de
    agentes de busca.
  - BAGEN (arXiv 2606.00198).
  - Freehand (arXiv 2612.02442, só pelo blog maximem.ai): rodapé por turno com tempo decorrido; timeout fixo de 30 s
    gerou 334 chamadas de polling no TB.
  - arXiv 2610.00917: um trecho de busca diz que num teste TB um "rail" informa o tempo restante antes de cada chamada.
    Não cheguei a esse trecho no fetch (li ~9000 caracteres).
  - Issue langchain-ai/deepagents #4670: proposta de "inject remaining budget".
- **Não corroborado pelo provedor independente:** Q1, para Claude Code, Codex, OpenHands, SWE-agent e Warp. O restante
  de Q2 (limite de tarefa) foi corroborado por keenable e Perplexity. Em Q3, LemonHarness teve Perplexity e tavily e
  depois fetch; a negociação teve Perplexity e exa.
- **Nenhum estudo achado que isole o efeito de tempo restante em TB 2.x.** A evidência direta mais próxima é o
  LemonHarness, sem ablação. A evidência causal controlada em código (arXiv 2611.21614) é sobre tokens e não mostrou
  benefício de revelar o orçamento. A evidência sobre tempo (2601.13206, 2610.10833) vem de negociação, ML e jogo com
  modelos pequenos.
