# Harness de desenvolvimento do Nycode: pesquisa e decisões (2026-12-10)

Pedido do dono (goal de 2026-12-10): "Garantir Harness para desenvolvimento do codigo fonte do Nycode, deixe um Harness
SOTA par ao nycode agentic executavel agir de forma SOTA e custo x beneficio no desenvolvimento de si proprio, deixe um
harness e pipeline e tudo SOTA, com Skills e Agents proprios para seu proprio desenvolvimento, estou falando no Harness
para desenvolver o fonte e nao o Harness ele em si como fonte. Pesquisar para tudo na web e ter certeza > 90% deixando
tudo SOTA".

Escopo: o harness do repositório (`docs/README.md`, "Harness do repositório"): `AGENTS.md`, `.nycode/` (skills,
agentes, rules), os gates em `scripts/`, o CI e `docs/`. Fora do escopo: o harness embutido no binário
(`packages/coding-agent/resources`) e o núcleo.

Base: este trabalho empilha sobre o PR #573 (`f4bbdde4f`, `harness/dev-harness-blueprint-2026-12-10.md`, ADR-0042),
que entregou o pipeline: ponto único de verificação (`verify-all.sh`), hooks somente leitura e timeouts de CI. Aqui
entra o que faltava depois dele: o que o agente lê em toda sessão, os agentes e as skills do próprio repositório e os
sensores mecânicos desse material. Decisão: ADR-0043.

## Resumo

- 6 achados medidos neste repositório (F1 a F6), 7 decisões (D1 a D7) e 8 alternativas rejeitadas.
- Peças novas: 3 agentes somente leitura (`bench-reviewer`, `upstream-scout`, `doc-gardener`), 1 skill
  (`upstream-sync`), 1 teste de ponteiros e o grupo `repo` no orçamento de instruções.
- Custo fixo: +457 tokens por chamada (grupo `repo` de 4.838 para 5.295), cerca de US$ 12 a cada 20 dias, 0,2% do
  gasto medido. Os agentes só custam quando chamados.
- Teste de resposta conhecida: 4 casos, US$ 0,70 no total. Os três agentes acharam o esperado; o `doc-gardener` achou
  mais 6 afirmações obsoletas (F6) e deixou passar uma. O erro de leitura do `upstream-scout` foi corrigido no texto.

## Método

- Medição local: transcrições de 102 sessões de desenvolvimento deste repositório (2026-11-20 a 2026-12-10), o
  histórico do `main` e o tamanho dos arquivos. Os scripts de mineração ficaram em `/tmp` (ver "Lacunas e riscos").
- Pesquisa web em três trilhas paralelas:
  - A: subagentes, skills e ponteiros;
  - B: arquivos de instrução, sincronização de fork, imposição determinística e CI;
  - C: avaliação, evals por repositório e economia de contexto.
- Provedores: Perplexity mais pelo menos um independente por pergunta (Keenable, Exa, Parallel ou Octen). Toda
  afirmação usada numa decisão foi lida na página de origem.
- "verified" quer dizer que a frase literal apareceu na página lida nesta pesquisa. O que só apareceu em trecho de busca
  fica em "Lacunas" e não sustenta decisão.
- Os três agentes passaram por um teste de resposta conhecida (seção própria), sem rodada paga de bench.

## Medição

| medida | valor |
|:-|:-|
| sessões | 102, cerca de US$ 5.176 |
| contexto por chamada da sessão principal | p50 180.161 tokens, p90 315.723 (51.637 chamadas) |
| custo por sessão | p50 US$ 17,61, p90 US$ 88,14 |
| saída de ferramentas no contexto | read 34,1%, rg/grep 22,5%, sed/cat 15,0%, vitest 1,2% |
| subagentes chamados | swarm-worker 891, git-delivery 626, gate-runner 75 (17 vermelhos, a maioria por ambiente), tui-design-reviewer 3 |
| arquivos do repositório mais lidos | `docs/ADR.md` 51 vezes, `docs/MEMORY.md` 39, `08-sincronizacao-upstream.md` 15 (49 KB), `docs/bench/RUNBOOK.md` 13 (84 KB) |
| commits no `main` desde 2026-11-10 | 82; 28 tocam `bench/` (34%), 5 deles são `fix`; 8 citam o upstream |
| custo do `AGENTS.md` | cerca de US$ 110 a cada 20 dias (cerca de 2% do gasto) |
| crescimento do `AGENTS.md` | +9,6% em 7 dias (16.196 para 17.749 B, `cff75d524` para `a80ad39da`); 15.155 B na base deste trabalho |
| orçamento de instruções (bytes/3,5) | produto 2.026 tokens com teto; harness do repositório 4.838 tokens sem teto |

## Achados

- F1. Uma regra de `.nycode/rules/` só chega ao modelo por link no `AGENTS.md`.
  - O Nycode anexa regras por caminho apenas de `.claude/rules/`
    (`packages/coding-agent/src/extensions/claude-rules/index.ts:381`), e o repositório não tem `.claude/` (ADR-0021).
  - `bench-sota.md` não tinha link. Num worktree ou em outra máquina, a regra de bench nunca era lida, embora 34% dos
    commits toquem `bench/`.
  - No checkout principal do dono existe uma cópia ignorada em `.claude/rules/bench-sota.md`, que ainda cita a ADR
    errada (F2).
- F2. Referência de ADR errada. `.nycode/rules/bench-sota.md` e `.nycode/skills/benchmark-selection.md` citavam a
  ADR-0007 (classificador automático e sandbox do SO) como a decisão de bench. As decisões de bench são ADR-0011,
  ADR-0012 e ADR-0040.
- F3. O orçamento de instruções (`scripts/ci/instruction_budget.py`) media só o produto. O que toda sessão neste
  checkout carrega a mais (o `AGENTS.md` inteiro e o catálogo das skills e dos agentes de `.nycode/`) somava 4.838
  tokens, 2,4 vezes o produto, sem teto.
- F4. Não havia agente para as duas áreas de maior retrabalho.
  - Bench: 34% dos commits. As regras estão espalhadas por `bench-sota.md`, `benchmark-selection.md`,
    `CONTRIBUTING.md` e o RUNBOOK de 84 KB.
  - Upstream: o cliente MCP dual-era foi especificado do zero, embora o upstream `v1.8.0` já o tivesse (ADR-0032,
    substituída pela ADR-0033).
  - O único agente do repositório era o `tui-design-reviewer`.
- F5. Regras obsoletas no `08-sincronizacao-upstream.md`, o documento de sincronização lido 15 vezes.
  - A ordem do `CHANGELOG.md` não previa as seções lançadas do Nycode (`2.0.x`).
  - A "lista de base de estrutura" (seção 7, regra 5, citada na seção 6, regra 6) foi apagada pela ADR-0035.
  - A entrada de 2026-11-26 da `docs/MEMORY.md` diz que o orçamento não mede o harness do repositório. Com D2 isso
    deixa de valer.
- F6. Seis afirmações obsoletas novas, achadas pelo `doc-gardener` no teste de resposta conhecida e conferidas uma a
  uma, mais duas achadas na conferência:
  - `BENCH_PR_SCOPED=1`: `bench-sota.md` e `benchmark-selection.md` prometiam o gate só nas suítes afetadas (US$ 1,20
    a 2,88), mas `bench/tools/bench-pr.sh` não lê a variável. Todo PR funcional roda o gate inteiro (cerca de US$ 6,72).
  - O digest dos datasets fica em `DEFAULT_SOTA_SUITES` (`bench/harbor/sota_cli.py`), não em `bench/suites.toml`, e só
    o `sota_tb21` tem digest.
  - O `sota_swe_pro` usa o SWE-bench Pro v1 do registro do Harbor, retratado com cerca de 30% de tarefas quebradas
    (`bench/suites.toml`, s3), e a skill não avisava.
  - O `08` e o modelo de PR de sincronização falavam em 14 costuras; `check-seams.sh` imprime `seams 25/25`.
  - A métrica 9.3 e a regra 7.1 do `08` excluíam `resources/` e `import/` da raiz, que não existem. O pathspec não
    excluía nada.
  - O `08` citava números de linha do `generate:models` que mudaram.
  - Na conferência: o `git add -A` da seção 6 contraria o `AGENTS.md`, e a métrica 9.4 usava o espelho
    `origin/upstream/main`, que não existe no `origin` em 2026-12-10 (`git ls-remote` vazio).
  - Na revisão de código: contar o atraso a partir de `origin/main` (passo 2 da seção 6, métrica 9.4, o scout e a
    skill) lista o histórico inteiro do upstream, 12.026 commits contra 1.543 desde `e4fb954553cc`, porque a
    sincronização de 2026-12-03 entrou no `main` por squash (#531). A contagem passa a partir do U do registro mais
    novo.

## Pesquisa

### A. Subagentes, skills e ponteiros

| afirmação | fonte | trecho literal | status |
|:-|:-|:-|:-|
| Subagentes de projeto ficam versionados no repositório | <https://code.claude.com/docs/en/sub-agents> | "Project subagents (`.claude/agents/`) are ideal for subagents specific to a codebase. Check them into version control" | verified |
| Restringir ferramentas não impede escrita por Bash | idem | "To restrict a subagent's tools, use the `tools` or `disallowedTools` field." / "The subagent can still change files through Bash" | verified |
| Modelo barato para trabalho mecânico e de alto volume | idem; <https://developers.openai.com/codex/subagents> | "Control costs by routing tasks to faster, lower-cost models like Haiku" / "Use for fast, narrowly scoped agents handling clear, repeatable, or high-volume work." | verified |
| Agentes estreitos | <https://developers.openai.com/codex/subagents> | "The best custom agents are narrow and opinionated." | verified |
| Multiagente custa de 3 a 15 vezes mais tokens | <https://www.anthropic.com/engineering/multi-agent-research-system>; <https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them> | "multi-agent systems use about 15× more tokens than chats" / "typically use 3-10x more tokens than single-agent approaches" | verified |
| Dividir por papel gasta mais em coordenação | claude.com, 2026-01-23 | "the subagents spent more tokens on coordination than on actual work." | verified |
| Isolar compensa com saída grande e irrelevante | idem | "high context volume (more than 1000 tokens) but most of that information is irrelevant to the main task" | verified |
| Verificador funciona; a falha típica é aprovar sem testar | idem | "Verification subagents succeed because they sidestep the telephone game problem." / "marking outputs as passing without thorough testing" | verified |
| Um escritor; revisor sem contexto compartilhado acha bugs | <https://cognition.ai/blog/multi-agents-working> (2026-04-22) | "multi-agent systems work best today when writes stay single-threaded and the additional agents contribute intelligence rather than actions" / "Devin Review catches an average of 2 bugs per PR, of which roughly 58% are severe" | verified |
| Subagentes nativos de harness de código custam mais sem ganho (10 tarefas) | <https://arxiv.org/html/2606.10662v3> | "Native subagents hurt Claude Code most: accuracy falls from 71.67% to 50.00%, while latency and cost increase by 15.9% and 65.1%" | verified |
| Skills curadas ajudam; skills geradas pelo modelo pioram | <https://arxiv.org/abs/2602.12670> (v4) | "Curated Skills raise the average pass rate from 33.9% to 50.5% (+16.6 percentage points" / "Self-generated Skills land below the no-Skills baseline" | verified |
| Poucas skills por tarefa, e compactas | idem | "tasks paired with one Skill gain +18.0 pp, 2–3 Skills gain +19.0 pp, and ≥4 Skills give only +10.1 pp" / "compact and standard-length Skills (+19.0 and +21.5 pp) outperform detailed (+14.5 pp) and comprehensive documentation (+0.7 pp)" | verified |
| Skills parecidas interferem; a escolha é por nome e descrição | <https://arxiv.org/abs/2610.11647> | "a similar skill takes one in five runs from the installed skill" / "the model picks between them by name and description alone" | verified |
| A descrição diz o quê e quando; o corpo é curto | <https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices>; <https://agentskills.io/specification> | "Include both what the Skill does and specific triggers/contexts for when to use it." / "Keep your main `SKILL.md` under 500 lines." | verified |
| Regra por caminho só carrega quando um arquivo do caminho é tocado | <https://code.claude.com/docs/en/memory> | "A path-scoped rule loads when Claude uses the Read, Write, or Edit tool on a matching file." | verified |
| Índice no `AGENTS.md` vence skills | <https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals> (2026-01-27) | "A compressed 8KB docs index embedded directly in `AGENTS.md` achieved a 100% pass rate, while skills maxed out at 79%" / "In 56% of eval cases, the skill was never invoked." / "An index pointing to retrievable files works just as well." | verified |

Sustentado com força:

- Um escritor só, mais leitores e verificadores de contexto limpo. Isso aparece em Anthropic, Cognition e na
  documentação do Codex.
- Isolar em subagente o trabalho de saída volumosa e irrelevante, com modelo barato quando o trabalho é mecânico.
- Poucas skills curadas e compactas, com descrições que não se sobrepõem.
- Um índice no arquivo sempre carregado, porque a regra ou a skill que depende de o agente decidir buscá-la muitas
  vezes não é lida.

Contestado:

- A Anthropic diz que orquestradores mais capazes verificam cada vez mais sozinhos. A Cognition mede ganho com o
  revisor de contexto limpo.
- O 2606.10662 mede 10 tarefas por benchmark, com desvio alto. Serve como direção, não como magnitude.
- O eval da Vercel é de um fornecedor só, num framework (Next.js 16), sem repetições declaradas.
- Uma issue do Claude Code (#23478) diz que regras por caminho carregam só no Read. Não foi aberta.

Lacunas:

- Não há estudo controlado independente de "escritor mais revisor de contexto limpo".
- Não há medição de skills de projeto num monorepo TypeScript.
- O `AGENTS.md` aninhado do Codex só aparece em texto de terceiros.

### B. Arquivos de instrução, fork e imposição determinística

| afirmação | fonte | trecho literal | status |
|:-|:-|:-|:-|
| Arquivo de contexto não melhora o acerto e custa mais de 20%; visão geral não ajuda; serve para práticas fora do padrão | <https://arxiv.org/abs/2602.11988> (v3, 2026-09-29) | "does not generally improve task success rates, while increasing inference cost by over 20% on average" / "repository overviews, although popular and recommended by model providers, are not helpful" / "context files are useful for specifying non-standard coding practices" | verified |
| Com `AGENTS.md`, menos tempo e menos tokens de saída (10 repositórios, 124 PRs) | <https://arxiv.org/abs/2601.20404> (v2) | "lower median runtime (Δ28.64%) and reduced output token consumption (Δ16.58%), while maintaining a comparable task completion behavior" | verified |
| Um `AGENTS.md` grande falhou; lint e CI validam a base; agente de doc-gardening | <https://openai.com/index/harness-engineering/> (2026-02-11) | "We tried the “one big AGENTS.md” approach. It failed in predictable ways" / "Dedicated linters and CI jobs validate that the knowledge base is up to date, cross-linked, and structured correctly. A recurring “doc-gardening” agent scans for stale or obsolete documentation" | verified |
| A mensagem do lint traz a correção | idem; <https://martinfowler.com/articles/harness-engineering.html> | "we write the error messages to inject remediation instructions into agent context." / "custom linter messages that include instructions for the self-correction" | verified |
| Sensor computacional é confiável; `AGENTS.md` e skills são guias inferenciais | martinfowler.com (2026-04-02) | "Computational - deterministic and fast, run by the CPU. Tests, linters, type checkers, structural analysis." (a tabela do artigo põe `AGENTS.md` e skills como guia inferencial) | verified |
| Recuperação sob demanda com identificadores leves | <https://www.anthropic.com/research/effective-context-engineering-for-ai-agents> | "agents built with the “just in time” approach maintain lightweight identifiers (file paths, stored queries, web links, etc.)" | verified |
| O agente segue instrução obsoleta e não corrige o arquivo | <https://arxiv.org/abs/2611.09802> (2026-11-06) | "agents follow stale guidance when it is relevant to their tasks, sometimes even when correct information is available elsewhere." / "none repaired the underlying instruction file. Correcting the instructions eliminated operations on obsolete paths" | verified |
| Precedente de teto de tamanho do `AGENTS.md` no CI | <https://github.com/jonathanong/scripts/blob/main/agents-md-max-size/README.md> | "CI script that enforces line and character limits on `AGENTS.md` and `CLAUDE.md` files across a git repository." | verified (comunitário) |
| Manutenção de fork por skill de agente, com o diff do upstream como contexto | <https://cohere.com/blog/automating-fork-maintenance-with-ai-agents> (2026-06-25) | "An agent skill detects and applies new upstream releases." / "Resolves conflicts by comparing `upstream/v1..upstream/v2` diffs to understand what changed" / "from weeks to days" | verified |
| Agentes raramente resolvem os conflitos que geram | <https://sol.sbc.org.br/index.php/sbes/article/download/47182/46938> (SBES 2026) | "agents rarely resolve the conflicts they produce: humans author 14,386 (96.1%) of conflicting merge commits" | verified |
| Plataforma de qualidade amplifica o efeito da IA | <https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf> (DORA 2025) | "A high-quality platform amplifies the effects of AI adoption on organizational performance." | verified |
| Um registro por decisão | <https://adr.github.io/madr/> | "an Architectural Decision Record (ADR), which details a single AD and its underlying rationale." | verified |

Sustentado com força:

- Pouco texto sempre carregado, feito de práticas fora do padrão e ponteiros, mais sensores mecânicos com mensagem de
  correção (OpenAI, Fowler, Gloaguen, Anthropic).
- Doc obsoleto custa chamadas e não se corrige sozinho, então precisa de varredura (OpenAI e 2611.09802).
- Uma skill de manutenção do fork que lê o diff do upstream antes de resolver conflito (Cohere).

Contestado:

- Gloaguen mede mais de 20% de custo de inferência. Lulla mede menos tempo e menos tokens de saída. As métricas
  diferem.
- A Cohere relata fluxo quase sem supervisão; o SBES mostra humanos resolvendo 96,1% dos conflitos. Por isso a
  skill `upstream-sync` deixa o merge da sincronização com o dono.

Lacunas:

- Nenhuma fonte lida testa limiares de tamanho. As "cerca de 100 linhas" da OpenAI são relato de uma equipe.
- Não há fonte de fornecedor sobre fork com renomeação e costuras, nem sobre "checar o upstream antes de implementar".
  A evidência dessa regra é interna (ADR-0032 e ADR-0033).
- Log único de ADR contra índice mais um arquivo por decisão: só blogs, não lidos.

### C. Avaliação e economia de contexto

| afirmação | fonte | trecho literal | status |
|:-|:-|:-|:-|
| Avaliar um agente é avaliar harness e modelo juntos, com trials isolados e tarefas de falhas reais | <https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents> (2026-01-09) | "When we evaluate “an agent,” we’re evaluating the harness and the model working together." / "20-50 simple tasks drawn from real failures is a great start." / "Each trial should be “isolated” by starting from a clean environment." | verified |
| Benchmarks agênticos têm erro de setup e de pontuação | <https://arxiv.org/abs/2507.02825> | "Such issues can lead to under- or overestimation of agents’ performance by up to 100% in relative terms." | verified |
| O prefixo cacheado é tools, system, messages; o cache custa 0,05 da entrada no Opus e no Sonnet 5.5 | <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> | "Prompt caching covers the full prefix: `tools`, `system`, and `messages` (in that order)" / "Cache hits and refreshes on Claude Opus 5.5 and Claude Sonnet 5.5 are priced at 0.05x the base input price." | verified |
| Tirar a saída intermediária do contexto reduz tokens | <https://www.anthropic.com/research/advanced-tool-use> (2025-11-24) | "Average usage dropped from 43,588 to 27,297 tokens, a 37% reduction on complex research tasks." | verified |
| O desempenho degrada com o tamanho da entrada | <https://research.trychroma.com/context-rot> (2025-07-14) | "their performance grows increasingly unreliable as input length grows." | verified |

Sustentado com força:

- Medir harness com vários trials isolados sobre um banco de tarefas tiradas de falhas reais, lendo as transcrições.
- Texto sempre carregado sai barato do cache, mas entra em toda chamada. Saída intermediária fora do contexto principal
  reduz tokens.

Contestado:

- O Chroma usa tarefas sintéticas curtas. Aplicar o resultado a log de teste de agente de código é inferência.

Lacunas:

- Nenhuma fonte lida dá o tamanho mínimo útil de um eval por repositório.
- Não há medição direta de que tirar log de teste do contexto reduza erros de agente de código.

## Decisões

Certeza é a probabilidade estimada de que a decisão melhora o custo x benefício do desenvolvimento, contra não fazer
nada. O custo fixo é medido pelo grupo `repo` do orçamento (bytes/3,5).

| # | decisão | evidência | certeza | custo fixo |
|:-|:-|:-|:-|:-|
| D1 | Link no `AGENTS.md` para cada regra de `.nycode/rules/` (hoje `bench-sota.md`), mais o sensor `scripts/harness/repo/test_harness_pointers.py`: uma regra sem link ou um link quebrado reprova o `ci-static`, com a correção na mensagem | F1 é fato de código; Vercel, OpenAI e Fowler | acima de 95% | parte dos 153 tokens do `AGENTS.md` |
| D2 | Grupo `repo` no orçamento de instruções, com teto próprio; crescer exige o rótulo `budget-increase` no PR | F3; Gloaguen, OpenAI, jonathanong; o doc de memória do Claude Code: "Longer files consume more context and reduce adherence." | acima de 90% | zero |
| D3 | Agente `bench-reviewer`: somente leitura, modelo da sessão (`inherit`), 60 turnos; carrega as regras de bench e roda só checagens sem custo | F4; Cognition, Anthropic (verificador), Codex (agente estreito); teste: os 2 defeitos plantados por US$ 0,15 | acima de 90% de que paga o custo fixo quando chamado; frequência de uso não medida | 72 tokens |
| D4 | Agente `upstream-scout`: somente leitura, `haiku`, 30 turnos; e a linha do `AGENTS.md` que manda checar o upstream antes de desenhar | F4 (ADR-0032 e ADR-0033); Claude e Codex (modelo barato para busca mecânica); Anthropic (isolar saída volumosa); teste: 2 vereditos certos por US$ 0,03 | acima de 90% de que paga o custo fixo quando chamado; frequência de uso não medida | 72 tokens |
| D5 | Skill `upstream-sync`: compacta, aponta para as seções do `08` e corrige nele o que F5 achou | Cohere; SkillsBench (curada e compacta); `08` lido 15 vezes | acima de 90% | 75 tokens |
| D6 | Agente `doc-gardener`: somente leitura, `sonnet`, 60 turnos; o `AGENTS.md` o aciona depois de mover, renomear ou remover caminhos, comandos ou decisões | OpenAI (doc-gardening); 2611.09802; F2 e F5; teste: 9 afirmações obsoletas reais por US$ 0,52, 1 perdida | acima de 90% de que paga o custo fixo quando chamado; frequência de uso não medida | 85 tokens |
| D7 | Corrigir os textos de F2, F5 e F6 e a entrada da `docs/MEMORY.md` | 2611.09802: corrigir a instrução eliminou operações em caminho morto | cerca de 100% (fatos conferidos) | zero |

Como as peças se ligam:

- O `AGENTS.md` continua sendo o mapa. Ganhou três linhas: o link da regra de bench com o revisor, a checagem do
  upstream com a skill de sincronização e o `doc-gardener` depois de mudanças que movem caminhos.
- Os três agentes são leitores ou verificadores e devolvem um relatório com evidência; quem escreve é a sessão
  principal. Os modelos seguem o trabalho: `haiku` para busca em git, `sonnet` para conferência limitada, o modelo da
  sessão para revisão que exige julgamento (o mesmo do `tui-design-reviewer`).
- Os aliases (`haiku`, `sonnet`, `inherit`) são resolvidos por `CLAUDE_MODEL_ALIASES`
  (`packages/coding-agent/src/extensions/subagent/registry/agents.ts:75`); sem conta para o alias, o agente usa o
  modelo da sessão.
- Os sensores são determinísticos e rodam em todo `ci-static`: o teste de ponteiros (o `pytest_cov` cobre a raiz
  `scripts/` inteira) e o `instruction_budget.py check`.

## Teste de resposta conhecida

Cada agente rodou um caso cuja resposta já se sabia. O corpo do agente entrou como instrução de um `general-purpose`,
porque a sessão só carrega os agentes do projeto confiado (o checkout principal), não os deste worktree. O frontmatter
foi conferido à parte com o `discoverAgents` do Nycode: ferramentas, `disallowedTools`, `maxTurns` e aliases de modelo
saem como escritos.

| agente | caso | modelo | custo | turnos | esperado | resultado |
|:-|:-|:-|:-|:-|:-|:-|
| `upstream-scout` | cliente MCP 2026-07-28 (o caso da ADR-0032) | Haiku | US$ 0,02 | 8 | `upstream-has-it`, `v1.8.0` | certo: `981a5ee96` e `57310f8ce`, `v1.8.0`; notou que o cliente do upstream ainda manda `initialize` primeiro |
| `upstream-scout` | portão de plano (recurso só do Nycode) | Haiku | US$ 0,01 | 8 | `partial` ou `not-found` | `partial`: o gancho `agent_before_settle` (`466db0fec`, `v0.87.0`) e o exemplo plan-mode, sem portão. Leu U como `b31a891949ca` (nome do arquivo, fusão 2) em vez de `e4fb954553cc` (título), sem efeito no veredito |
| `bench-reviewer` | diff com 2 defeitos plantados: o padrão de `bench/classify/affects.py` passa a não funcional; `AHEAD_P` de 0,90 para 0,85 sem ADR | Sonnet | US$ 0,15 | 7 | os 2, graves | os 2, com testes vermelhos como prova (10 em `classify` e `select`; `test_ahead_label_applies_the_0_90_rule`); nenhum falso positivo, nenhuma rodada paga |
| `doc-gardener` | base `f4bbdde4f`: `bench-sota.md`, `benchmark-selection.md` e seções 6 e 7 do `08` | Sonnet | US$ 0,52 | 26 | as 3 afirmações obsoletas conhecidas (ADR-0007 nos dois arquivos, a lista de base de estrutura) | as 3 e mais 6 novas, todas conferidas (F6); deixou passar o `git add -A` da seção 6 |

- O `bench-reviewer` herda o modelo da sessão (`inherit`); o teste usou o Sonnet.
- O erro de U veio do texto do agente, que mandava ler "o campo U" de um registro com três fusões. O texto agora
  define U como o commit do título do registro mais novo e não cita mais o espelho. A versão corrigida não foi testada
  de novo.
- Limite: um trial por caso, sem repetição. O teste mostra que cada agente acha o que deve num caso real; não mede
  taxa de acerto nem frequência de uso.

## Rejeitadas

| alternativa | motivo |
|:-|:-|
| Estender o `scripts/check-refs.py` em vez de um teste novo | ele resolve skills e agentes só contra o produto e só varre diretórios. Varrer `.nycode/` gera falso positivo (`interactive-testing`, `upstream-scout`), e o problema de F1 (regra sem link) é o sentido inverso, que ele não cobre |
| Regras em `.claude/rules/` com `paths` | contraria a ADR-0021 e só carrega quando um arquivo do caminho é tocado (doc de memória do Claude Code) |
| Um Explore do repositório | visão geral do repositório não ajuda (Gloaguen); o Explore pessoal do dono já existe e roda sem o `AGENTS.md` |
| Agente para rodar testes | vitest é 1,2% da saída de ferramentas; isolar só compensa com saída grande e irrelevante (Anthropic 2026-01) |
| Hook ou extensão de guarda de git no repositório | o `git_guard.py` já roda pelas settings do usuário (ADR-0021); uma segunda guarda duplicaria a primeira |
| Dividir `docs/ADR.md` em um arquivo por decisão | o MADR recomenda, mas não há medição de ganho para agentes; só blogs não lidos |
| Agentes por papel (planner, implementer, tester) | "the subagents spent more tokens on coordination than on actual work" (Anthropic 2026-01); Cognition |
| Mais skills de repositório, ou um `gate-runner` do repositório | o ganho das skills cai a partir de 4 por tarefa (SkillsBench) e skills parecidas interferem (2610.11647); o `gate-runner` pessoal já roda o ponto único `verify-all.sh` (ADR-0042), e seus vermelhos foram em maioria de ambiente |

## Custo de contexto

| peça | tokens por chamada |
|:-|:-|
| `AGENTS.md`: 3 linhas novas | +153 |
| descrição do `bench-reviewer` | 72 |
| descrição do `upstream-scout` | 72 |
| descrição do `doc-gardener` | 85 |
| descrição da skill `upstream-sync` | 75 |
| total do grupo `repo` | +457 (de 4.838 para 5.295, +9,4%) |

- São 0,25% do contexto p50 de uma chamada (180.161 tokens).
- Na taxa efetiva medida para o `AGENTS.md` (US$ 110 por 4.330 tokens a cada 20 dias), dão cerca de US$ 12 a cada 20
  dias, 0,2% do gasto.
- O custo variável só existe quando um agente é chamado.
- Ponto de equilíbrio: uma sessão p50 custa US$ 17,61. Evitar uma correção de bench, ou uma especificação feita do zero
  para algo que o upstream já tem, paga o custo fixo de mais de um período.

## Lacunas e riscos

- Não houve A/B do harness de desenvolvimento. O ganho de cada peça vem de fontes externas e de um teste de resposta
  conhecida com poucos casos. Não houve banco de 20 a 50 tarefas com vários trials (seção C).
- `disallowedTools` não impede escrita por Bash. Os três agentes são somente leitura por instrução.
- O Haiku pode perder ocorrências. Por isso `not-found` só quer dizer que as buscas listadas não acharam nada.
- O eval da Vercel, base de D1, é de um fornecedor só. D1 se sustenta sozinho pelo fato de código de F1.
- Os scripts de mineração das sessões ficaram fora do repositório, então os números de "Medição" não são
  reproduzíveis por terceiros.
- A cópia ignorada `.claude/rules/bench-sota.md` no checkout principal do dono ainda cita a ADR-0007 e passa a
  duplicar a regra linkada. Apagar essa cópia fica fora do alcance deste trabalho.
- `bench/classify/scope.py` ainda recomenda `BENCH_PR_SCOPED=1 bench/tools/bench-pr.sh` para diff isolado. Implementar
  a variável no `bench-pr.sh` ou tirar a recomendação é mudança de código de bench, fora deste trabalho; as regras e a
  skill agora dizem que ela não é lida.
- O teto usa a estimativa bytes/3,5; o tokenizador novo conta cerca de 30% a mais
  (<https://platform.claude.com/docs/en/about-claude/pricing>). Como o teto compara o grupo com ele mesmo, a escala
  não muda a decisão.
- Este trabalho empilha sobre o PR #573, ainda aberto.

## Verificação

- Sensores novos, determinísticos, no `ci-static`: `scripts/harness/repo/test_harness_pointers.py` (3 testes) e
  `scripts/ci/instruction_budget.py check`, agora com os grupos `product` e `repo` (6 testes novos em
  `scripts/ci/test_instruction_budget.py`).
- Revisão de código (`code-reviewer`) antes do commit: 2 defeitos, corrigidos. Um é a contagem do atraso a partir de
  `origin/main` (F6). O outro: os testes não fixavam a checagem por grupo do teto. Dois testes novos fixam as duas
  checagens por grupo (sem e com o rótulo); trocar cada uma pela soma dos grupos reprova o seu teste. A checagem com
  rótulo também passou a ser por grupo: antes, com o rótulo, uma edição à mão do JSON podia mover teto do
  `product` para o `repo`.
- Antes do commit rodam os dois arquivos de teste, `ruff check`, `ruff format --check` e `mypy --strict` nos três
  arquivos Python, `markdownlint-cli2` nos `.md` alterados, `structure_changed.py` e `instruction_budget.py check`.
- O gate completo (`scripts/harness/repo/verify-all.sh full`, pelo `git-deliver`) roda uma vez na ponta do PR. O
  resultado fica registrado no PR.
