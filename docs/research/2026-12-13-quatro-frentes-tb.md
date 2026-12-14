# Pesquisa em quatro frentes sobre o TB 2.1: prompt, ruído, artigos e custo (2026-12-13)

Pesquisa do passo 3 do goal de 2026-12-11 (`docs/bench/goal-2026-12-11.md`), pedida pelo dono com uso intenso dos MCPs
de pesquisa. Foi feita durante a rodada 3, antes de qualquer desfecho dela. Quatro frentes rodaram em paralelo, cada
uma num subagente, com Perplexity mais provedores independentes ou bases de artigos; as afirmações abaixo são só as que
o leitor confirmou na página primária. Os relatórios completos ficam no estado local
(`goal11-tools/research-2026-12-13/r1-prompting.md`, `r2-tb-spread.md`, `r3-papers.md`, `r4-cost-latency.md`).

## Perguntas

- R1: o que a Anthropic orienta para agentes de código com os modelos Claude 5 (brevidade, persona, persistência,
  instalar o que falta, relatar o que não foi verificado), e por que o Pi tem prompt mínimo e bash sem prazo padrão.
- R2: quanto dois harnesses com o mesmo modelo costumam distar no TB 2.x, quanto o resultado varia entre repetições e
  quais das 20 tarefas em que o Pi ganha do Nycode têm defeito conhecido.
- R3: o que os artigos de 2023 a 2026 medem sobre persona, pedido de brevidade, "mudança mínima", parada precoce de
  agentes e relato de limitações.
- R4: preço e uso do cache de prompt, alavancas de tokens de saída, latência da API por horário e como fazer menos
  respostas por tarefa.

## Achados verificados

| # | Achado | Fonte | Trecho | Provedor |
|---|---|---|---|---|
| 1 | No esforço medium, o Sonnet 5.5 tende a parar antes de concluir; a Anthropic dá o texto de correção | <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5> | "At `low` and `medium`, on long agentic tasks, it's more likely to stop and check in with the user before it completes its work." / "Keep working until everything the user asked for is done, and only stop to ask when you can't go on without the user or before a risky step." | exa:web_fetch_exa |
| 2 | O Sonnet 5.5 pula a verificação quando faltam dependências; a correção documentada manda instalar e só relatar quando nenhuma verificação é possível | mesma | "For example, it might skip the project's tests because the project's dependencies aren't installed." / "Only if no real check can run here, say which one you did not run and why instead of reporting the change as done." | exa:web_fetch_exa |
| 3 | O Claude Code cortou mais de 80% do próprio prompt sem perda medida | <https://claude.dev/blog/unhobbling-agent-harnesses/> | "For models like Claude Opus 5 and Claude Fable 5, Claude Code removed over 80% of its system prompt, including many fixed rules, with no measurable loss on coding evaluations." | exa:web_fetch_exa |
| 4 | No Opus 5, instrução explícita de verificação gera verificação demais | <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5> | "instructions like these cause over-verification on Claude Opus 5, and removing them reduces wasted tokens with no loss in quality." | exa:web_fetch_exa |
| 5 | Uma regra de escopo como a do Nycode é neutra no acerto (estudo pré-registrado) | <https://arxiv.org/html/2608.01347v3> | "A bounded-efficiency instruction—begin with the failing test and likely implementation files, inspect more only when evidence requires it, make the smallest sufficient change, run the relevant tests, and stop when the acceptance criteria pass—is neutral or better on all six holdout models." | parallel:web_fetch |
| 6 | O prompt do Pi e as ferramentas somam menos de 1.000 tokens | <https://mariozechner.at/posts/2025-11-30-pi-coding-agent/> | "pi's system prompt and tool definitions together come in below 1000 tokens." | exa:web_fetch_exa |
| 7 | O Pi não tem prazo padrão no bash por escolha | <https://github.com/earendil-works/pi/issues/1335> | "The agent is supposed to set a timeout for long running tasks. We can not anticipate what a good default timeout is." | exa:web_fetch_exa |
| 8 | Com o mesmo modelo, harnesses diferentes têm acertos distintos no placar do 2.1 (exemplo: GPT-5.5, Codex 83,2% contra Terminus 2 78,0%, 5,2 pp); a distância de ~20 pp entre harnesses no GPT-5.4 é a que o prazo fecha (achado 10) | <https://www.tbench.ai/leaderboard/terminal-bench/2.1> | "GPT-5.5 (xhigh) \| Codex \| 83.2% ± 2.2% … GPT-5.5 (xhigh) \| Terminus 2 \| 78.0% ± 2.4%" | parallel:web_fetch |
| 9 | Os mantenedores rodam cada par modelo-agente pelo menos 5 vezes | <https://arxiv.org/html/2601.11868> | "For each supported model and agent combination, we run the benchmark at least five times" | parallel:web_fetch |
| 10 | No TB 2.1 mais da metade das falhas é timeout, e prazo maior fecha diferenças entre harnesses | <https://arxiv.org/html/2611.08417> | ">50% of failed trials are due to timeouts" / "extending the time limit closes a 20 pp harness gap on GPT 5.4" | exa:web_fetch_exa |
| 11 | O `nproc` no contêiner dá as CPUs do host; o TB 2.1 pôs um invólucro de `nproc` no compile-compcert e no caffe-cifar-10 | <https://github.com/harbor-framework/terminal-bench/issues/631> | "Inside a Docker container, `nproc` returns the host CPU count, not the container's cpu limit." | keenable:fetch_page_content |
| 12 | O verificador do raman-fitting reprova ajustes corretos com outra convenção (issue aberta) | <https://github.com/harbor-framework/terminal-bench-2/issues/85> | "A physically correct fit that reports the FWHM instead of the HWHM, uses a Voigt profile, fits a shared baseline, or converts units differently fails every assert" | parallel:web_fetch |
| 13 | Análise de terceiro no repositório do TB: o placar detecta ~8 pp com poder 0,80 | <https://github.com/harbor-framework/terminal-bench/issues/2246> | "the board detects true differences of about 8 points with 80% power" | parallel:web_fetch |
| 14 | Uma persona de "engenheiro minimalista" corta a saída sem ganho de correção (Claude Opus, pré-registrado) | arXiv 2607.17420 | "the minimalist engineer persona reduced visible output by 30% (33% in provider tokens) without improving correctness" | asta:get_paper_batch |
| 15 | Pedir mudança mínima não muda a resolução no SWE-bench no agregado | arXiv 2612.04613 | "Resolution does not change significantly in aggregate on any benchmark, and per-model effects go both ways." | asta:get_paper_batch |
| 16 | Recomeçar quando o agente desiste soma pontos só onde cada entrega parcial recebe nota | <https://arxiv.org/abs/2609.35236> | "Restarting when the agent quits adds 4.4 points on AutoLab and 3.5 on FrontierSWE (out of 100) at the same declared budget" / "Because both benchmarks score intermediate submissions, we can replay harness rules exactly" | exa:web_fetch_exa, firecrawl:research_inspect_paper |
| 17 | Mostrar o tempo decorrido acelera, mas tira nota | <https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence> | "the two changes cut the time of a single Claude Opus 5.5 agent at `medium` effort by 47% and its cost by 60% on the typical (median) DRACO21 research task, and its average score was 4.1 points lower." | keenable:fetch_page_content |
| 18 | Pedir para agrupar chamadas independentes corta turnos | <https://arxiv.org/html/2611.12122v1> | "yielding up to a 30% reduction in agent turns with 1.8 batched tool calls per turn on average." | keenable:fetch_page_content |

- Medida local, sem custo (`goal11-tools/nproc-oom.py`): o `nproc` aparece em 24 das 324 execuções do controle da
  rodada 2 (k=4) e em 10 das 160 do Pi; nas tarefas em que aparece, o acerto dos dois é parecido (compile-compcert 2/4
  contra 1/2, train-fasttext 0/4 contra 0/2).

## Conclusões para as hipóteses

- A rodada 3 já testa o que as fontes apoiam, e nenhuma hipótese nova entra agora.
  - H17: a frase ("install it and run the check yourself") segue a correção que a Anthropic documenta para o Sonnet
    5.5 (achado 2). O bloco `<headless>` já tem o equivalente do "Keep working" do achado 1 ("Act by default ... stop
    at completion or a concrete blocker") e o relato do que não rodou. Contrapeso: no Opus 5, instrução explícita de
    verificação gera verificação demais, e tirá-la economiza tokens sem perda (achado 4); é outro modelo, mas é o
    risco de custo da H17.
  - H20: o fim do ponytail pede o relato do que ficou sem verificar sem a pré-condição do achado 2 (instalar e tentar
    antes). É apoio indireto para a retirada; nenhuma fonte mede a frase.
  - Braço enxuto (H11 + H16 + H23): apoiado pelos achados 3, 5, 6 e 14; nenhum mede prompt curto contra longo no TB 2.1
    com o Sonnet 5.5.
- Descartadas:
  - mostrar o tempo decorrido (achado 17), porque tira nota;
  - recomeçar quando o agente desiste (achado 16), porque no TB a nota só sai no fim e recomeçar pode apagar uma
    solução certa;
  - informar as CPUs do contêiner (achado 11), porque o TB 2.1 já corrigiu as tarefas afetadas e o uso de `nproc` do
    Nycode é o mesmo do Pi.
- Ruído e prazo: a distância medida entre o Nycode e o Pi (−5,2 pp em k=4 contra k=2) está na faixa que o placar do
  TB não separa com poucas repetições (achados 8, 9 e 13). Várias das 20 tarefas perdidas têm defeito conhecido no
  verificador ou no enunciado (achado 12; também db-wal-recovery, custom-memory-heap-crash, make-doom-for-mips e
  install-windows-3.11 no relatório R2). Como timeout é a maior classe de falha (achado 10), a velocidade pesa no
  acerto, e a rodada final roda com a carga controlada.
- Custo: as alavancas com número são pedir respostas curtas (já é o papel do ponytail) e agrupar chamadas (achado 18).
  Nas execuções guardadas do TB, 6,4% das respostas do Nycode já trazem duas ou mais chamadas, contra 7,6% do Pi e 8,3%
  do CC, que tem essa orientação ("Chamadas de ferramenta em paralelo" no registro do goal).

## Placar externo com o Sonnet 5.5 (consulta de 2026-12-13, sessão principal)

| Achado | Fonte | Trecho | Provedor |
|---|---|---|---|
| Vals AI, 89 tarefas, harness Terminus 2 | <https://www.vals.ai/benchmarks/terminal-bench-2-1> | "\| 7 \| Claude Sonnet 5.5 \| Terminus 2 \| 83.15% \| $0.63 \| 570.89k \| 7m46s \|" | perplexity:search, keenable:fetch_page_content |
| Mercor, 89 tarefas, esforço max, harness não informado | <https://www.mercor.com/apex/oss-benchmarks/oss-terminal-bench-2-1-leaderboard/> | "Sonnet 5.5 Max 87.3%" | perplexity:search, exa:web_fetch_exa |
| O placar oficial do TB 2.1 não tem linha do Sonnet 5.5 | <https://www.tbench.ai/leaderboard/terminal-bench/2.1> | (17 entradas lidas; a do Claude Code com o Sonnet 5 é "74.6% ± 3.2%") | keenable:fetch_page_content |

- Esses números não se comparam com as rodadas do goal. Elas usam 81 tarefas: as 8 restantes ficam fora porque o
  próprio oráculo falha neste host (`bench/tasks/tb21.excluded.json`: defeito upstream em 7, dado que mudou em 1).
  Se essas 8 forem falha para todo agente, os 83,15% da Vals equivalem a ~91% nas 81; se algumas passarem, a menos.
  Host, prazos, recursos e esforço também diferem. A conta de viabilidade do goal usa só as rodadas pareadas deste
  host, e estes números não entram nela.

## Modo de pensamento `between_tools` (consulta de 2026-12-13, sessão principal): descartado

- Pergunta: o modo `thinking: {"type": "between_tools"}` do Sonnet 5.5, citado no relatório R4 sem medida, corta custo
  e tempo sem perder acerto?
- O que a Anthropic documenta:
  - é o nível mais baixo de pensamento do modelo e desliga o pensamento antes de responder; as notas de progresso
    entre ferramentas continuam (<https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5>: "It's
    the lowest thinking setting on this model."); aceito nos esforços low, medium e high;
  - para cortar custo ou latência, baixe o esforço primeiro
    (<https://platform.claude.com/docs/en/build-with-claude/thinking>: "Lower cost or latency on a thinking-enabled
    workload: lower `effort` first.");
  - pensar menos pode tirar qualidade (<https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking>, pelo
    Perplexity: "Steering Claude to think less often might reduce quality on tasks that benefit from reasoning.").
- Nenhuma página da Anthropic mede o modo em agentes de código. Um guia de terceiros diz que o Claude Code não
  desliga o pensamento do Sonnet 5.5, ou seja, roda no modo adaptativo, como o Pi e o Nycode (pedido conferido no
  servidor falso).
- Leitura: no TB o acerto é a restrição que decide, e o modo troca profundidade por velocidade. Não vira hipótese; o
  esforço fica o das referências, pela regra do goal.
- Consultas: Perplexity (`perplexity_search`, domínios da Anthropic) e Exa (`web_search_exa`, com os trechos das
  páginas da Anthropic).

## Consultas

- R1 (`perplexity-scout`, conta `anthropic9`): 5 buscas no Perplexity, 3 no Parallel e 3 no Exa; 18 leituras de página
  (Exa e Parallel).
- R2 (`perplexity-scout`, `anthropic10`): 4 no Perplexity, 3 no Parallel (9 consultas) e 1 no Exa; 12 leituras.
- R3 (`scholar-scout`, `anthropic11`): paper_search (`search_papers`, `search_arxiv`), Asta, Firecrawl e Perplexity
  com `sources: ["scholar"]`; 34 chamadas, 4 delas com timeout do Asta.
- R4 (`web-scout`, `anthropic12`): Keenable, Exa e Parallel, sem Perplexity (fora das ferramentas desse agente).
- Na sessão principal: Keenable (página de custo da Anthropic e issue #631), Exa e Firecrawl (arXiv 2609.35236).

## Lacunas

- Nenhuma fonte mede persona, pedido de brevidade ou "relate o que pulou" em agentes de código com o Sonnet 5.x, nem
  prompt curto contra longo no TB 2.1.
- Os números da Anthropic (achados 1, 2 e 17) vêm sem tamanho de amostra nem intervalo.
- O achado 13 é análise de terceiro, não dos mantenedores.
- Várias afirmações dos relatórios ficaram só em trecho de busca e não entram aqui: o "+10 pp" do KIRA, números do
  ForgeCode e as correções da Z.ai em dna-insert e raman-fitting.
- Os relatórios R3 e R4 foram salvos com o teto de 20.000 caracteres da transcrição; o fim da lista de consultas do R3
  e da lista de alavancas do R4 ficou de fora.
- Não houve passada do `claim-verifier`, porque nenhuma decisão de código ou de pré-registro sai desta pesquisa.
