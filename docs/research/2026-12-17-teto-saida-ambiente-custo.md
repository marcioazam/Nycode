# Teto da saída de ferramenta, retrato do ambiente, alavancas de custo e placar do TB 2.x (2026-12-17)

Pesquisa do passo 3 do goal de 2026-12-11, relançado em 2026-12-17 (`docs/bench/goal-2026-12-11.md`, seção
"Relançamento de 2026-12-17"). Complementa `2026-12-13-alavancas-tb.md` e `2026-12-14-contexto-saida-tb.md` sem
repetir o que eles cobrem.

## Perguntas

1. Que tetos de saída de comando e de leitura os harnesses usam, e há medida do efeito de um teto menor em custo,
   tokens ou acerto?
2. Quem dá ao modelo um retrato do ambiente antes do 1º turno, o que entra nele e qual o efeito medido?
3. Pedir chamadas de ferramenta em paralelo ou em lote tem efeito medido em turnos, custo ou acerto?
4. Que alavancas de custo próprias dos modelos da Anthropic com cache de prompt têm medida ou documentação oficial?
5. Saiu de 2026-11-15 a 2026-12-17 algum relatório de harness no TB 2.x com ablação por mecanismo?
6. Algum harness tira claramente mais do Claude Sonnet 5.5 (ou de outro Claude 5.x) no TB 2.x que o Claude Code e um
   agente mínimo, e por qual mecanismo?

## Achados verificados

Página aberta e trecho conferido em cada linha. R8, R9, R10 e R17 a R19 vieram de leitura com extração por modelo
(Keenable com instrução), com o trecho como o extrator devolveu; as demais, do texto da página.

| # | Afirmação | Fonte | Trecho |
|---|---|---|---|
| R1 | Um teto de 2.000 tokens por saída cortou o custo em 26% (Luna) e 14% (Sol) no Codex, sem mudança detectável de acerto (modelos GPT) | HarnessTax, <https://arxiv.org/html/2612.05657v1>, §8.3 | "reduces the cost by 26% with Luna (−36% to −12%) and by 14% with Sol (−21% to −6%). No variant changes either model's success rate by a statistically detectable amount." |
| R2 | O teto do Pi (2.000 linhas ou 50 KiB) quase nunca corta e muda o custo em até 6% | mesma, §8.3 | "Neither Lowfat nor the preview changes cost by more than 6% with Sol." |
| R3 | Com o mesmo modelo, o Claude Code custa 2,1× o Pi com 1,3× os turnos, sem diferença detectável de acerto | mesma | "Claude Code costs 2.1× as much as Pi with only 1.3× as many turns" |
| R4 | Definições de ferramentas nunca chamadas pesam no custo de tarefas curtas; um conjunto direto menor de ferramentas baixa o custo | mesma, §6.2 e §8.2 | "Claude Code never calls 18 of its 23 tools ... yet their definitions make up 31% of its cost"; "lowers cost in 10 of 12 comparisons" |
| R5 | Compactar mais cedo piora (1,47 a 1,70× o custo, −13 a −24% de acerto); subagentes triplicam o custo no TB 2.0 sem ganho | mesma, §8.4 e resumo | "increases the cost by 1.47–1.70× ... lowers the success rate by 13–24%"; "increases the cost by 3.0× on Terminal-Bench 2.0 without improving the success rate" |
| R6 | Em trajetórias de SWE-agent e OpenHands (modelos abertos), o número de turnos explica 84% da variância do custo, contra 4% do tamanho das observações | TurnCost, <https://arxiv.org/html/2610.15093v1> | "turn count explains 84% of the variance in log trajectory cost, compared with 4% for mean observation size" |
| R7 | Marcador de truncamento com orientação faz o modelo estreitar a busca seguinte mais vezes | mesma, §5.8 | "After guided truncation, 76.9% of next actions narrow the query ... compared with 44.0% narrowing after bare truncation" |
| R8 | Claude Code: `BASH_MAX_OUTPUT_LENGTH` padrão de 30.000 caracteres; leitura de arquivo com teto de 25.000 tokens | <https://code.claude.com/docs/en/env-vars> | "Maximum number of characters of bash output ... (default: 30000; maximum: 150000)" |
| R9 | Retrato do ambiente do Meta-Harness: diretório, listagem de `/app`, versões de linguagens e compiladores, gerenciadores de pacote e memória, no 1º prompt; sem medida isolada de acerto, e o harness foi buscado e avaliado nas mesmas 89 tarefas | <https://arxiv.org/pdf/2603.28052> e o `agent.py` do artefato | "we perform search and final evaluation on the same 89-task benchmark" |
| R10 | Instrução oficial de chamadas em paralelo da Anthropic; os modelos Claude 4 em diante já chamam em paralelo por padrão | <https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use> | "Claude 4 and later models make parallel tool calls by default when a request benefits from multiple tools." |
| R11 | Placar oficial do TB 2.1: nenhuma linha com Sonnet 5.5 ou Opus 5.5; o Fable 5 tem Claude Code 83,8% ±2,3 e Terminus 2 80,5% ±2,3 | <https://www.tbench.ai/leaderboard/terminal-bench/2.1> | "Fable 5 (xhigh) \| Claude Code \| 83.8% ± 2.3%" |
| R12 | Placar de terceiros, Terminus-2 rodado pela própria Fidian: Sonnet 5.5 (high) 85,8% e Opus 5.5 (high) 88,0% no TB 2.1 | <https://fidian.ai/leaderboard/> | "Claude Sonnet 5.5 (high): 85.8% on TB-2.1" |
| R13 | Sonnet 5.5 medium no TB 2.0 (89×3): Theseus 74,5%, Claude Code 2.1.290 71,5%, OpenCode 71,5%, Pi 1.0.4 71,2%; toda a vantagem do Theseus vem do fallback de recusa | <https://github.com/zeroaltitude/theseus/blob/main/docs/benchmarks/2026-10-13-terminal-bench-harness-arms.md> | "Without those four tasks Theseus, Pi and OpenCode are level (188, 188 and 189 of 255: 73.7% to 74.1%)" |
| R14 | Guia do Sonnet 5.5: em `low` e `medium` o modelo tende a parar e consultar o usuário em tarefas longas; o texto de persistência faz levar mais trabalho até o fim, com sessões mais longas e caras | <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5> | "With this prompt, the model carries more of the work through at `low` and `medium` effort, so sessions at those levels run longer and cost more." |
| R15 | Mesmo guia: o texto de verificação torna raras as checagens puladas, sem mudança medida de qualidade | mesma | "it makes skipped or superficial checks rare, with no measurable change in task quality and only a slightly higher cost per task" |
| R16 | TODO for AI (Opus 5.5, TB 2.1, rodado pelo próprio fornecedor, uma tentativa por tarefa): 80 de 89 contra 78 de 89 do Claude Code no mesmo dia; prompt de 1,1 mil tokens com `bash` e `read`, e fallback de recusa | <https://todofor.ai/blog/terminal-bench-2-1-methodology> | "TODO for AI 1.0.4 \| 80/89 (89.9%)" ... "Claude Code 2.1.289 \| 78/89 (87.6%)" |
| R17 | Página da Anthropic, lida na fonte: para o Sonnet 5.5, `medium` acerta cerca de 7 pontos a menos que o padrão da API (`high`) no SWE-bench Pro, por cerca de 59% do custo | <https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence> | "at `medium` it scored about 7 points lower than at its default, `high`, for about 59% of the cost per task" |
| R18 | Mesma página: `max_tokens` corta respostas de forma invisível ao modelo; recomenda 64 mil para trabalho de agente ou 128 mil quando uma tentativa cortada custa caro | mesma | "Set max_tokens to 64,000 for agentic work, or to 128,000, the maximum, when a single cut-off attempt is costly." |
| R19 | Mesma página: pedir respostas mais curtas reduziu 39% dos tokens de saída e 13% do custo num agente de triagem de bugs, com notas dentro do ruído | mesma | "The one-line answer used 39% fewer output tokens than the two-line original and cost 13% less per run" |
| R20 | Guia do Sonnet 5.5: o modelo em geral confere o próprio trabalho; em `low` às vezes pula checagens, e um parágrafo de verificação as torna raras, sem mudança medida de qualidade e com custo um pouco maior (sem números nem tamanho de amostra) | <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5> | "Claude Sonnet 5.5 generally checks its work before it reports a change as done." |
| R21 | Estudo de testes escritos pelo agente (SWE-bench Verified, mini-SWE-agent, 6 modelos, 5.000 execuções): prompts que aumentam ou reduzem a escrita de testes mudam custo e chamadas, mas pouco o resultado | <https://arxiv.org/html/2602.07900v1> | "varying the amount of agent-written tests strongly reshapes resource usage but has limited leverage on whether the final patch resolves the issue" |
| R22 | Dicas explícitas de casos de borda no pedido (HumanEval+, quatro modelos, Claude 3.5 Sonnet incluído) sobem a taxa de acerto em casos de borda em 15,9 pp e o pass@1 em 8,9 pp; são dicas no pedido, não uma checagem do agente; fonte de periódico de menor peso | <https://scipublication.com/index.php/AIMLR/article/view/354> | "increasing prompt specificity from minimal to edge-explicit yields a mean EPR improvement of 15.9 percentage points" |

## Conta com os dados do Nycode (custo zero)

- O texto acima de 8 KB nos resultados de ferramenta custa, como teto, 1,3% a 2,0% do custo das execuções do TB 2.1
  do Nycode e 1,8% das do Pi (`goal11-tools/output-cap-sim.py`; cada caractere excedente é escrito no cache uma vez e
  lido por todo pedido seguinte). O ganho de R1 não se transfere: no nosso regime quase nenhuma saída passa de 8 KB
  (45 de 1.220 resultados na rodada final).
- A saída do modelo (raciocínio, texto e argumentos de ferramenta) é 55% a 57% do custo pelos preços do Sonnet 5.5
  gravados nas sessões, e o braço enxuto já gera o mesmo que o Pi nas 78 tarefas sem recusa (4.629 contra 4.681
  tokens por execução; `goal11-tools/output-parts.py`).

## Conclusões para as hipóteses

- Teto menor da saída de ferramenta: não vira hipótese; o teto possível é ~2% do custo (conta acima).
- Retrato do ambiente: sem medida isolada (R9), e entra no 1º pedido, que o critério (c) compara com o do Pi; o braço
  enxuto tem 176 tokens de folga. Não vira hipótese agora.
- Chamadas em paralelo: o modelo já faz por padrão (R10) e nenhuma fonte mede efeito em agentes de código.
- R3 e R4 confirmam a direção do braço enxuto (prefixo e conjunto de ferramentas perto dos do Pi), que volta como #632
  reposto.
- Placar (R11 a R13, R16): com modelos Claude 5.x no TB 2.x, nenhuma fonte mostra harness claramente acima do Claude
  Code ou do Pi além do fallback de recusa, que o Nycode já tem (ADR-0048). O que as fontes atribuem aos harnesses do
  topo é prompt curto, poucas ferramentas e fallback de recusa; o enxuto cobre os dois primeiros.
- Esforço e tamanho de resposta (R17 a R19): o esforço fica fixado pelas referências (`medium`); Nycode e Pi já mandam
  `max_tokens` 128 mil; o texto final é cerca de 15% dos caracteres de saída, então respostas mais curtas cortariam
  poucos pontos percentuais do custo, sem efeito no acerto.
- Frase de verificação do `<headless>` (R20 a R22, para a H24): nenhuma fonte mede uma instrução de testar "uma
  entrada logo fora da lista de formas aceitas" num teste oculto. A Anthropic recomenda verificar em esforço baixo,
  com custo pequeno; o estudo de SWE-bench (R21) acha mais custo e pouco efeito no resultado para mais testes em
  geral. A evidência mais forte é a nossa: as rodadas do `bench-pr` do braço enxuto e as trajetórias do
  `multi-timekit` (seção "Relançamento de 2026-12-17" do registro do goal).
- Textos oficiais da Anthropic (R14, R15): persistência e verificação, ambos sem ganho de acerto medido; o de
  persistência sobe o custo. A H17 da rodada 3 (frase de autonomia: conferir e instalar o que falta) mirava o mesmo
  comportamento e ficou inconclusiva em k=4 (+2,2 pp, com o braço placebo também acima do controle).

## Consultas

Segunda rodada (placar e guia oficial, `perplexity-scout`, Sonnet 5.5): Perplexity (`perplexity_search`, 4: placar do
TB 2.x com Claude 5.x; guia da Anthropic; ablações de +3 pp; harnesses do topo); Keenable (`search_web_pages`,
placar), Parallel (`web_search`, 3 consultas de ablação), Tavily (`tavily_search`, Droid e harnesses), Exa (falhou com
402). Leitura: 11 páginas pelo Keenable e 1 pelo Parallel. Relatório completo no estado local:
`goal11-tools/research-1217-scout2-reply.md`.

Terceira rodada (frase de verificação, para a H24; `perplexity-scout`, Sonnet 5.5): Perplexity (`perplexity_search`,
3: medida da Anthropic; listas de checagem e testes de borda; danos da verificação), Keenable (`search_web_pages`, 2) e
Tavily (`tavily_search`, 2); 7 páginas lidas pelo Keenable. Relatório completo no estado local:
`goal11-tools/research-1217-scout3-reply.md`.

Leitura direta na sessão principal: a página "Optimizing for cost and intelligence" da Anthropic (Keenable
`fetch_page_content`, com instrução de extração), para R17 a R19.

Primeira rodada (`perplexity-scout`, Sonnet 5.5):

- Perplexity (`perplexity_search`, 4): tetos de saída e ablações; retrato do ambiente; instrução de paralelo e
  alavancas de custo da Anthropic; relatórios de harness no TB 2.x do último mês.
- Parallel (`web_search`, 3 consultas, P1); Exa (`web_search_exa`, falhou com 402, trocado pelo Keenable);
  Keenable (`search_web_pages`, P2 e P5, este com `published_after=2026-11-15`); Tavily (`tavily_search`, P3 e P4).
- Leitura: Keenable `fetch_page_content`, 12 páginas. Relatório completo no estado local:
  `goal11-tools/research-1217-scout1-reply.md`.

## Lacunas

- Os tetos do Codex, OpenHands, Gemini CLI, Goose e Terminus-2 só foram vistos em trechos de busca.
- TransHarness (arXiv 2611.33757), SelfSearch e o relatório Replit/Cline (TB 2.1) só como trecho; os dois primeiros
  evoluem o harness em trajetórias, o que o goal proíbe.
- R1 usa modelos GPT no Codex; não há medida com Claude.
- R12 usa esforço `high`; as rodadas deste goal usam `medium`, o esforço das referências.
- O placar oficial do TB 2.1 não mostra a marca de verificação de cada linha na leitura feita.
