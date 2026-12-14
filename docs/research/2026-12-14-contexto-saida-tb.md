# Contexto das saídas de ferramenta e tokens de saída no TB 2.1: alavancas de custo, tokens e parede (2026-12-14)

Pesquisa pedida durante o goal de 2026-12-13 (`docs/bench/goal-2026-12-13.md`, fase 2), feita pelo `perplexity-scout`
(bg-a82ce4b5) em 2026-12-14 por volta das 02:30, com Perplexity mais provedores independentes. As afirmações abaixo
são só as que o leitor confirmou numa página aberta na própria execução (o trecho entre aspas foi achado nela). O
relatório do pesquisador, em inglês, ficou no estado local (`/tmp/goal13/research-scout-handback.md`); o pesquisador
não tinha ferramenta de escrita, e este arquivo transcreve o relatório. As contas marcadas "conta do pesquisador" não
têm fonte: saem dos números do pedido.

## Perguntas

Contexto medido nas execuções guardadas, sem refazer: o Nycode é um fork do Pi 1.8.0. No TB 2.1 (81 tarefas, k=2,
Claude Sonnet 5.5 em esforço medium, mesma assinatura OAuth), nas 78 tarefas em que nenhum dos lados teve recusa
"cyber" do provedor, o Nycode gasta 1,05-1,10x o custo do Pi por tarefa (média geométrica), 1,30-1,41x os tokens (96%
da diferença são leituras de cache) e 1,24-1,35x a parede (83% da diferença de parede é tempo de ferramenta e
comando). Faz 1,16x as respostas e 1,27x os tokens de saída. A primeira requisição mediana tem 3.883 tokens contra
2.619; a última, 7.810 contra 6.599 (diferença quase constante de ~1.250 tokens: prompt de sistema e esquemas de
ferramenta maiores). A maioria das trajetórias é curta (10-20 respostas). A regra pré-registrada (não inferioridade de
uma razão: P(razão geométrica < 1,10) >= 0,80) exigiria, nas 78 tarefas, cerca de 0,86x o custo do Pi, 0,88x os tokens
e 0,90x a parede, sem queda de acerto.

Já pesquisado e arquivado (não repetido aqui): `docs/research/2026-12-11-harness-tb2.md`,
`docs/research/2026-12-11-perdas-tb-autonomia-tempo.md`, `docs/research/2026-12-13-alavancas-tb.md` e
`docs/research/2026-12-13-quatro-frentes-tb.md`. Chamadas de ferramenta em paralelo também já foram descartadas.

- Q1: gestão do contexto das saídas de ferramenta em agentes de código e de terminal (mascarar observações, limpar
  resultados antigos como o `clear_tool_uses` da Anthropic, condensadores do OpenHands, resumo por LLM contra
  mascaramento, o estudo de 2025 "The Complexity Trap"). O que as fontes primárias medem de custo, tokens e acerto? Há
  efeito medido em trajetórias CURTAS (10-20 turnos, contextos abaixo de ~10 mil tokens) e no Terminal-Bench?
- Q2: redução de tokens de saída e de turnos sem perda de acerto para agentes da classe Claude: A/B medidos (instrução
  de saída concisa, parâmetro de esforço e orçamentos de raciocínio, menos chamadas porém maiores) em benchmarks de
  código agêntico de 2025-2026, com o efeito no acerto, incluindo a documentação da Anthropic sobre o esforço, lida na
  fonte.
- Q3: para cada alavanca, ela poderia entregar -14% de custo, -32% de tokens ou -10% de parede em trajetórias curtas
  de terminal com >= 90% de certeza de nenhuma perda de acerto? Resposta por alavanca, com o motivo; "sem evidência" é
  resposta válida.

## Achados verificados

Todos `verified`: o trecho foi achado numa página aberta na execução. "Achado por" é o provedor que trouxe a URL e
"lido por" é o leitor que abriu a página. Trechos que juntam células de tabela usam " / " entre as células. O
Perplexity rodou com o modelo `gpt6_2_sol_thinking` (como a ferramenta informou).

- R1: mascaramento de observações e resumo por LLM cortam o custo em mais de 50% em execuções longas de agente de
  engenharia de software. Fonte: <https://arxiv.org/html/2508.21433> (arxiv.org, 2025-08-29). "both Observation Masking
  and llm -Summary significantly reduce the cost per instance, in most cases by more than 50%." Achado por
  perplexity:search e parallel:web_search; lido por parallel:web_fetch.
- R2: o efeito no acerto varia com a configuração. Qwen3-Coder 480B: mascaramento 54,8 contra 53,4 do bruto, custo
  -52,7%. Gemini 2.5 Flash com raciocínio: o mascaramento é significativamente pior. Fonte:
  <https://arxiv.org/html/2508.21433> (2025-08-29). "Gemini 2.5 Flash (thinking) / Raw Agent / 40.4 ±4.3 / 0.56 ±0.10"
  e "Observation Masking / 36.4 ±4.2 ( -9.9% ) † / 0.24 ±0.04 ( -57.1% ) †". Achado por parallel:web_search; lido por
  parallel:web_fetch.
- R3: trajetórias curtas (a única medição achada). Qwen3-32B com raciocínio, mediana de 15 turnos: o resumo não chega
  a começar e o efeito do mascaramento é "muted" (atenuado) e não significativo (-9,8% de custo). Fonte:
  <https://arxiv.org/html/2508.21433> (2025-08-29). "the trajectories with a median length of 15 turns are far too
  short to realize efficiency gains from this context management strategy." e "This means we expect to see an effect
  when using this strategy on shorter trajectories, however it may be muted." Apêndice C.1: "Observation Masking / 1.6
  [-2.0, 5.2] / 0.3980 / -0.0510 [-0.1255, 0.0187] / 0.1586". Achado por parallel:web_fetch (apêndice). O Perplexity
  disse "sem medição" (SEM FONTE); o texto primário o contradiz.
- R4: o resumo alonga as trajetórias e exige N+M=31 turnos de aquecimento; o mascaramento (janela M=10) começa no
  turno 10. Fonte: <https://arxiv.org/html/2508.21433> (2025-08-29). "For Gemini 2.5 Flash the mean trajectory length
  using llm -Summary is 52 turns, which is a $15%$ increase over the mean trajectory length of the Observation Masking
  (44 turns)" e "Observation Masking on the other hand, starts masking observations after $M=10$ turns." Achado por
  perplexity:search; lido por parallel:web_fetch.
- R5: números da própria Anthropic para a edição de contexto: 29% e 39% melhor, 84% menos tokens. Avaliação interna de
  busca agêntica na web com 100 turnos, não de código. Fonte: <https://www.anthropic.com/news/context-management>
  (anthropic.com, 2025-09-29). "combining the memory tool with context editing improved performance by 39% over
  baseline. Context editing alone delivered a 29% improvement." e "In a 100-turn web search evaluation, context editing
  enabled agents to complete workflows that would otherwise fail due to context exhaustion—while reducing token
  consumption by 84%." Achado por perplexity:search e parallel:web_search (espelho em claude.com); lido por
  exa:web_fetch_exa.
- R6: os padrões do `clear_tool_uses` são `trigger` de 100.000 tokens de entrada e `keep` 3. Limpar invalida o prefixo
  do cache de prompt. Fonte: <https://platform.claude.com/docs/en/build-with-claude/context-editing>
  (platform.claude.com, sem data; rastreada em 2026-12-09). "`trigger` / 100,000 input tokens" e "Tool result
  clearing: Invalidates cached prompt prefixes when content is cleared. To account for this, clear enough tokens to
  make the cache invalidation worthwhile." Achado por perplexity:search e parallel:web_search; lido por
  parallel:web_fetch.
- R7: com a entrada em cache a um décimo do preço, remover observações antigas (mascarar) elevou o custo em 38-116% em
  execuções locais com modelos de pesos abertos. Nenhum método testado superou não fazer nada. Fonte:
  <https://arxiv.org/html/2611.22238> (arxiv.org, 2026-11 pelo identificador arXiv; a página não tem data). "removing
  old observations can either save money or increase cost: the same approach saves 19–36% without a cache discount but
  increases cost by 38–116% with a tenth-price cache." e "none of 33 combinations of method, model and scaffold is
  cheaper than doing nothing across the range of current API prices". Achado por parallel:web_search; lido por
  parallel:web_fetch.
- R8: o mascaramento contínuo derruba a taxa de acerto do cache; o mascaramento em lote a preserva; truncar a saída na
  entrada custou 4% a mais e alongou as execuções. Fonte: <https://arxiv.org/html/2611.22238> (2026-11 pelo
  identificador). "it rewrites the prompt prefix on every turn: the cache hit rate falls from 82% to 38%" e
  "truncating long outputs once, as they enter the context, keeps the cache intact yet cost 4% more at $c=0.1$ while
  runs grew from 52 to 60 commands". Achado por parallel:web_search; lido por parallel:web_fetch.
- R9: composição do custo do Claude Code: prompt de sistema e definições de ferramenta são 74,7% do custo; saídas de
  ferramenta, 3,3%; o teto da compressão de tokens visíveis é cerca de 5%. Fonte: <https://arxiv.org/html/2607.12161v5>
  (arxiv.org, v5 de 2026-08-12 segundo os metadados do Perplexity; a página não tem data). "Harness base (system
  prompt + tool defs) / 71.6 / 92.0 / 74.7 / No" e "Tool outputs (Bash, tests, Git, edits) / 3.5 / 4.4 / 3.3 / Yes (primary
  surface)" e "the estimated upper bound for visible-token compression is $\approx$ 5% of cost under the measured
  decomposition." Achado por perplexity:search; lido por parallel:web_fetch.
- R10: uma redução de 38,4% nas saídas de ferramenta elevou em 6,8% o custo faturado no Claude Code (execuções
  pareadas). A compressão muda a trajetória. Fonte: <https://arxiv.org/html/2607.12161v5> (mesma data de R9). "The most
  aggressive compression setup reduced delivered tool-output tokens by 38.4% but increased billed cost by 6.8%." e
  "compression can alter the agent trajectory by inducing additional retrieval, diagnosis, testing, or turns,
  offsetting local token savings." Achado por perplexity:search; lido por parallel:web_fetch.
- R11: Terminal-Bench 1.0, 40 tarefas, modelos de pesos abertos: as políticas de compressão cortam os tokens para
  0,25-0,4x; 11 das 12 perdem 5-13 pontos percentuais de acerto e ficam mais lentas (1,05-1,8x). Fonte:
  <https://arxiv.org/html/2609.32961> (arxiv.org, 2026-09-26). "most policies reduce token usage more aggressively, to
  roughly $0.25$ – $0.4\times$ full context, but 11 of the 12 reduce success by 5–13 percentage points. All policies
  also take longer than full context, with latency ranging from roughly $1.05\times$ to $1.8\times$ for most
  policies." Achado por exa:web_search_exa (e a listagem do Perplexity); lido por parallel:web_fetch.
- R12: nesse estudo a compressão disparava com 2-7 mil tokens no Terminal-Bench; as chamadas de resumo eram 28-46% da
  parede das execuções resolvidas. Fonte: <https://arxiv.org/html/2609.32961> (2026-09-26). "Terminal-Bench /
  Qwen3.5-35B-A3B / 2K / 3K / 4K" e "summarization calls account for $28$ – $46%$ of solved-run wall-clock time for
  the 4 summarization primitives." Achado por exa:web_search_exa; lido por parallel:web_fetch.
- R13: limpeza de resultados de ferramenta (TRC) no SWE-bench com Qwen: tokens 0,57x, latência 0,79x, custo faturado
  0,71x, acerto 53,7% (o melhor das políticas desse modelo). A mesma política tem efeito diferente por modelo. Fonte:
  <https://arxiv.org/html/2609.32961> (2026-09-26). "TRC mostly matches full-context success while reducing token
  usage, latency, and billed cost to $0.57\times$ , $0.79\times$ , and $0.71\times$ , respectively." e "the same
  compression policy can have very different effects on resolve rate, latency, and billed cost depending on the
  model." Achado por exa:web_search_exa; lido por parallel:web_fetch.
- R14: Terminal-Bench 2.0 (Terminus-2): a compactação por regra a 32K/16K iguala ou supera o contexto completo com
  25-52% menos custo (Kimi); a 8K o acerto cai (Kimi 50,00 contra 59,16; GLM 44,93 contra 49,83). Fonte:
  <https://arxiv.org/html/2609.26779> (arxiv.org, 2026-09-22). "On Terminal-Bench 2.0, CliffCompaction matches or
  improves upon the full-context setting at moderate thresholds." e "the largest savings are observed on
  Terminal-Bench, where CliffCompaction reduces cost by 25.0%–52.1% for Kimi K2.6 and 35.8%–64.6% for GLM 5.1" e "GLM
  5.1 / CliffCompaction / 49.83 ±3.42 / $0.54 / 53.20 ±5.31 / $0.34 / 54.33 ±2.35 / $0.27 / 44.93 ±3.35 / $0.19".
  Achado por exa:web_search_exa; lido por parallel:web_fetch. Modelos de pesos abertos.
- R15: escala desses contextos do Terminal-Bench: uma trajetória de 1M de tokens é 15-70x a trajetória mediana do
  SWE-bench ou do Terminal-Bench; a taxa de acerto do cache cai quando o limiar aperta. Fonte:
  <https://arxiv.org/html/2609.26779> (2026-09-22). "a single trajectory can exceed one million tokens which is $15$ –
  $70\times$ the median SWE-bench or Terminal-Bench trajectory" e "cache hit rates decline steadily as the compaction
  threshold tightens (e.g., from 79% to 47% for GLM 5.1 on Terminal-Bench)". Achado por exa:web_search_exa; lido por
  parallel:web_fetch.
- R16: definição de esforço: afeta todos os tokens de saída; esforço menor dá chamadas de ferramenta menos numerosas e
  mais enxutas e operações combinadas; a profundidade de raciocínio se controla pelo esforço. Fonte:
  <https://platform.claude.com/docs/en/build-with-claude/effort> (platform.claude.com, sem data). "Lower effort also
  means fewer and terser tool calls." e "Lower effort levels tend to: Combine multiple operations into fewer tool
  calls" e "Effort is a behavioral signal, not a strict token budget." e "Where adaptive thinking is available, effort
  is the recommended way to control thinking depth." Achado por perplexity:search e parallel:web_search; lido por
  exa:web_fetch_exa.
- R17: orientação oficial para o Sonnet 5.5 (padrão `high`) em código agêntico; o documento do Haiku 5.5 avisa de
  buscas e verificações puladas em `low`. Fonte: <https://platform.claude.com/docs/en/build-with-claude/effort> (sem
  data). "For agentic coding and multistep tool use, start with `medium` for well-specified tasks and move to `high`
  for harder or longer ones." e "In long agent prompts, the model is more likely to skip a search, stop early, or skip
  a check at `low`." Achado por perplexity:search; lido por exa:web_fetch_exa.
- R18: o esforço muda quantos tokens e chamadas de ferramenta se usam, mas muda "pouco" o tamanho da resposta (texto
  do Fable 5.2). Fonte: <https://platform.claude.com/docs/en/build-with-claude/effort> (sem data). "Effort barely
  changes how long the model’s replies are, so use your prompt to change reply length and tone." Achado por
  perplexity:search; lido por exa:web_fetch_exa.
- R19: Sonnet 5.5, `medium` contra `high`: cerca de 7 pontos a menos num subconjunto do SWE-bench Pro por cerca de 59%
  do custo por tarefa. Fonte: <https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence>
  (sem data; rastreada em 2026-12-08). "At `medium`, Claude Sonnet 5.5 scored about 7 points lower than at its default,
  `high`, on the SWE-bench Pro<sup>\[3\]\(#refs\)</sup> subset for about 59% of the cost per task (2 runs each)" Achado
  por parallel:web_search; lido por parallel:web_fetch em modo de trecho (excerpt mode), não a página inteira.
- R20: Opus 5.5 num subconjunto do SWE-bench Pro: `low` 87,4% a US$ 0,11, `medium` 92,8% a US$ 0,21, `high` 95,3% a
  US$ 0,29. Fonte: mesma página de R19 (sem data). "Claude Opus 5.5 / `low` / 87.4% of tasks solved / $0.11 USD" e
  "Claude Opus 5.5 / `medium` (default) / 92.8% of tasks solved / $0.21 USD". Achado por parallel:web_search; lido por
  parallel:web_fetch. O trecho citado cobre `low` e `medium`; os números de `high` vêm do relatório do pesquisador.
- R21: tabela de alavancas da Anthropic: esforço menor corta o custo de código longo (`medium` 30-52%, `low` cerca de
  dois terços), com nota até 34 pontos menor e latência menor. Fonte: mesma página de R19 (sem data). "On long coding
  tasks, `medium` cost about 30% to 52% less than `high`, and `low` about two thirds less / Up to 34 points lower,
  depending on the task and the model; 3.3 on one research agent / Faster". Achado por parallel:web_search; lido por
  parallel:web_fetch.
- R22: instrução de saída concisa: 39% menos tokens de saída deram 13% menos custo por execução. A saída custa 5x a
  entrada. Em outra busca de prompts, a redação não definiu o custo por tarefa. Fonte: mesma página de R19 (sem data).
  "The one-line answer used 39% fewer output tokens than the two-line original and cost 13% less per run" e "On this
  workload, the number of turns and the cached prefix each turn re-reads set the cost per task, not the wording." e
  "Output tokens cost five times input tokens on Claude Haiku 5.5, Claude Sonnet 5.5" Achado por parallel:web_search;
  lido por parallel:web_fetch.
- R23: relógio de tempo decorrido: -47% de tempo e -60% de custo, mas -4,1 pontos, em tarefas de pesquisa (Opus 5.5,
  medium). Fonte: mesma página de R19 (sem data). "the two changes cut the time of a single Claude Opus 5.5 agent at
  `medium` effort by 47% and its cost by 60% on the typical (median) DRACO<sup>\[21\]\(#refs\)</sup> research task, and its
  average score was 4.1 points lower." Achado por parallel:web_search; lido por parallel:web_fetch.
- R24: refazer falhas com esforço maior exige um sinal de falha e custa parede nas falhas. Fonte: mesma página de R19
  (sem data). "First, you need a failure signal (here, the benchmark’s own tests); a checker that passes bad work lets
  those failures through. Second, every first-pass failure takes two runs’ worth of wall-clock time" Achado por
  parallel:web_search; lido por parallel:web_fetch.
- R25: a leitura de cache custa 0,05x a entrada no Sonnet 5.5 e no Opus 5.5. Fonte: mesma página de R19 (sem data).
  "Claude Opus 5.5 and Claude Sonnet 5.5, whose cache reads cost 0.05x the input price." Achado por
  parallel:web_search; lido por parallel:web_fetch.
- R26: afirmação de fornecedor no Terminal-Bench 4.0 (Opus 5.5 e GPT 6.1 Sol em esforço max). O resultado do Sol é -11%
  de custo e 35% menos tokens contra o Codex. O "33% menos chamadas / 55% menos tokens" vale para uma tarefa. Os
  resultados de ferramenta têm teto de 16 KiB. Fonte: <https://www.omnara.com/blog/terminal-bench-cheaper-faster>
  (omnara.com, 2026-11-02, `datePublished` do JSON-LD). "The cost per task of the Omnara harness ends up 11% less than
  in Codex, with 35% fewer tokens (5.03M → 3.26M tokens)." e "Tool results carry at most 16KiB, which is about half of
  Claude Code." e "It cost around 5% less and takes 12% less time to complete its tasks." Achado por
  perplexity:search; lido por parallel:web_fetch. Afirmação do fornecedor, com confusores (outro harness).

## Conclusões para as hipóteses

Toda alavanca abaixo falhou em pelo menos um dos dois requisitos: alcançar a meta (-14% de custo, -32% de tokens,
-10% de parede) e >= 90% de certeza de nenhuma perda de acerto.

Conta do pesquisador (a partir dos números do pedido, sem fonte): uma execução de 15 requisições tem entrada total de
cerca de 15 x 5,85 mil ≈ 88 mil tokens. A diferença constante de 1,25 mil tokens x 15 ≈ 19 mil, que é quase toda a
diferença de tokens contra o Pi (≈ 69 mil). Logo o excesso de tokens em execuções curtas é, na maior parte, o prefixo
fixo. R9 concorda: prompt de sistema e definições de ferramenta são 74,7% do custo.

1. Mascaramento de observações e limpeza de resultados de ferramenta (no cliente).
   - Custo -14%: não. R7 e R8 mostram que mascarar quebra o cache e eleva o custo em 38-116% com cache a um décimo do
     preço, sem método melhor que não fazer nada. A 0,05x (R25) é pior; o ponto de 0,05x é inferência do pesquisador
     (conta do pesquisador), pois os custos de R7 são lineares no preço do cache. R9 põe as saídas de ferramenta em
     3,3% do custo.
   - Tokens -32%: não. Com M=10 (R4) e 10-20 respostas, a parcela mascarada é de no máximo cerca de 5-10% dos tokens
     totais (conta do pesquisador).
   - Parede -10%: sem evidência. A única medição em tarefas de terminal (R11) mostra latência de 1,05-1,8x.
   - Acerto: a única medição em tarefas de terminal (R11) mostra -5 a -13 pp (modelos pequenos de pesos abertos, 40
     tarefas); os >= 90% de certeza falham.
   - Dado de trajetória curta (R3): mediana de 15 turnos, -9,8% de custo, não significativo.
2. `clear_tool_uses` da Anthropic (edição de contexto).
   - Sem evidência para execuções curtas de terminal.
   - O gatilho padrão é 100 mil tokens e `keep` é 3 (R6). Os números publicados vêm de uma avaliação interna de busca
     na web com 100 turnos, não de código (R5).
   - Invalida o cache (R6).
   - Não foi verificado se o cabeçalho beta funciona sob a assinatura OAuth.
3. Resumo por LLM e compactação.
   - Não. Exige 31 turnos de aquecimento (R4) e alonga as execuções. As chamadas de resumo foram 28-46% da parede no
     Terminal-Bench (R12).
   - No Terminus-2 a 16K marcou 55,45% contra 61,42% da compactação por regra (R14).
4. Limiares de compactação em 8-16 mil tokens (estilo CliffCompaction, resultados de ferramenta acima de 500
   caracteres descartados).
   - O custo -25 a -52% no Terminal-Bench 2.0 (R14) vem de sessões longas do Terminus-2. A trajetória mediana do
     Terminal-Bench tem 14-67 mil tokens (divisão do pesquisador de 1M de R15 por 15-70; conta do pesquisador) e a
     nossa fica abaixo de 10 mil.
   - O acerto caiu a 8K (R14). O efeito no nosso regime não foi medido e provavelmente é pequeno.
5. Limitar ou truncar a saída da ferramenta na entrada (16 KiB do Omnara).
   - R8: custo 4% maior e execuções de 52 para 60 comandos (Qwen, local).
   - R26 é afirmação de fornecedor com confusores (o teto vem junto com notificações de espera e outro harness).
   - R9: no máximo 3,3% do custo é endereçável.
   - Não.
6. Esforço menor (medium para low), a alavanca de profundidade de raciocínio.
   - Custo e parede: sim, plausível. O Opus 5.5 em low custa cerca de metade do medium (R20) e a Anthropic lista o
     esforço menor como mais rápido (R21).
   - Acerto: falha. A perda medida foi de 5,4 pp no subconjunto do SWE-bench Pro do Opus 5.5 (R20) e de até 34 pontos
     em outros casos (R21). A documentação avisa de verificações puladas em `low` (R17).
   - O Sonnet 5.5 em `low` não tem dado no que foi lido. O Nycode já roda em `medium`.
7. Instrução de saída concisa.
   - Medição da Anthropic: -39% de tokens de saída deram -13% de custo, elasticidade de cerca de 0,33 (R22).
   - Igualar a saída do Pi (1,27x para 1,0x, -21%) daria cerca de -7% de custo (conta do pesquisador, de uma carga
     de trabalho diferente).
   - A Anthropic também diz que o custo por tarefa é definido por turnos e prefixo em cache, não pela redação (R22).
   - Não se achou A/B em código ou no Terminal-Bench com acerto medido.
   - Não chega a -14% nem a -32%.
8. Menos chamadas, porém maiores.
   - R16 diz que esforço menor combina operações, mas não se achou A/B controlado com taxa de acerto.
   - O número de menos chamadas do Omnara é de uma tarefa e de um fornecedor (R26).
   - Chamadas de ferramenta em paralelo já foram descartadas.
   - Sem evidência.
9. Relógio de tempo decorrido. Tarefas de pesquisa, -4,1 pontos (R23). Não é código e não tem >= 90% de ausência de
   perda. Já coberto nos arquivos anteriores.
10. Refazer falhas com esforço maior. Exige sinal de falha (R24). Não foi verificado se o Terminal-Bench expõe um ao
    agente. Soma parede nas falhas.

Decisão: nenhuma hipótese nova. Em execuções curtas a diferença de tokens é quase toda o prefixo fixo, que a rodada 3
testa no braço de paridade enxuta `nycode-h11-h16-h23`. O esforço não pode mudar, porque a rodada final fixa o modelo,
o esforço e o OAuth das referências guardadas (medium).

## Consultas

O relatório do pesquisador chegou truncado nesta seção: a tabela de consultas termina na linha do `exa:web_search_exa`
e a lista de leitores e de consultas seguintes não foi entregue. Abaixo, só o que veio.

| Pergunta | Provedor e ferramenta | Assunto da consulta |
|---|---|---|
| Q1 | perplexity_search | mascaramento contra resumo (Complexity Trap), trajetórias curtas, Terminal-Bench |
| Q1 | perplexity_search com `domains` anthropic.com, claude.com | edição de contexto, `clear_tool_uses`, ferramenta de memória, troca com o cache |
| Q1 | parallel:web_search | Complexity Trap, condensador do OpenHands, limpeza de resultados de ferramenta no Terminal-Bench |
| Q1 | paper_search:search_arxiv | Complexity Trap (conferência da identidade) |
| Q1/Q2 | exa:web_search_exa | artigos de tokens e custo para agentes de código (trouxe R11, R14 e (truncado no relatório) |

Leitores que abriram páginas (pelas colunas "lido por" de R1-R26): parallel:web_fetch (a maioria, R19 em modo de
trecho) e exa:web_fetch_exa (R5, R16, R17, R18).

## Lacunas

A seção de lacunas do relatório não chegou (truncamento acima). As lacunas abaixo estão ditas no corpo do relatório:

- Não foi verificado se o cabeçalho beta da edição de contexto (`clear_tool_uses`) funciona sob a assinatura OAuth.
- O Sonnet 5.5 em `low` não tem dado nas páginas lidas.
- Não foi verificado se o Terminal-Bench expõe ao agente um sinal de falha (refazer com esforço maior).
- Não se achou A/B de instrução de saída concisa nem de menos chamadas maiores em código ou no Terminal-Bench com taxa
  de acerto.
- Só uma medição em trajetória curta (R3, Qwen3-32B, mediana de 15 turnos); os dados do Terminal-Bench (R11, R14) são
  de modelos de pesos abertos e de sessões longas.
- R7 e R9 não têm data na página; R19 foi lida em modo de trecho; R5 e R26 são avaliação interna e afirmação de
  fornecedor.
- O Perplexity afirmou "sem medição" em trajetória curta (R3), contradito pelo texto primário.
