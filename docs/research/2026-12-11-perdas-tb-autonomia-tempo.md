# Perdas do TB 2.1: autonomia, tempo, ferramentas e custo das falhas (2026-12-11)

Pergunta: o que as fontes primárias dizem sobre as quatro causas medidas das perdas do Nycode no TB 2.1 (rodada 1 do
goal, `docs/bench/goal-2026-12-11.md`), e quais mudanças têm evidência suficiente para virar hipótese com A/B?

- Timeouts do agente: 8, contra 2 no CC e 4 no Pi.
- Desistência declarada: 8 execuções com a verificação entregue ao usuário, contra 0 no Pi.
- Reprovações mais caras: US$ 3,32 contra 1,91 sem timeout; US$ 2,15 contra 0,50 com timeout.
- Prefixo de 3.877 tokens, contra 2.613 no Pi.

## Método

- Pesquisa delegada ao `perplexity-scout` (anthropic22, Sonnet 5.5, esforço alto). Brief em
  `goal11-tools/lanes/brief-research-perdas-tb.md` e relatório completo em
  `goal11-tools/research/scout-perdas-tb-2026-12-11.md`.
- Cada pergunta passou pelo Perplexity e por um provedor independente (Keenable). As páginas primárias foram lidas
  com Parallel e Exa. O brief listava as fontes já lidas nas pesquisas de 2026-12-09 e de 2026-12-11, para não
  repeti-las.
- Conferência própria: baixei as duas fontes que mais pesam numa decisão e procurei as frases citadas (`curl` e
  busca no texto, em 2026-12-11 ~16:30). Ambas conferem: [2] e [5].
- Revisão independente: o `claim-verifier` (anthropic23, Sonnet 5.5) releu em 2026-12-11 ~17:55 as páginas primárias de
  cada afirmação externa (14 URLs). Todas conferem. As correções que ele pediu já estão no texto:
  - a atribuição do `<persistence>` da OpenAI;
  - os critérios da busca de ferramentas;
  - a ressalva da Tabela 2 do On the Clock;
  - a fonte [4], agora verificada;
  - os detalhes de [6], [11] e [12].

## Achados

### Q1. Verificação entregue ao usuário e parada precoce

- Nenhuma fonte mediu o efeito de uma instrução contra a verificação entregue ao usuário.
- A OpenAI publica um prompt de Terminal-Bench no guia do GPT-5 [2] (conferido). Ele traz:
  - `<verification>`: "Routinely verify your code works as you work through the task, especially any deliverables to
    ensure they run properly. Don't hand back to the user until you are sure that the problem is solved. Exit
    excessively long running processes and optimize your code to run faster."
  - `<efficiency>`: "Efficiency is key. you have a time limit. Be meticulous in your planning, tool calling, and
    verification so you don't waste time."
  - O `<persistence>` desse prompt: "Never stop at uncertainty — research or deduce the most reasonable approach and
    continue." A versão mais longa, "Never stop or hand back to the user when you encounter uncertainty — research or
    deduce the most reasonable approach and continue.", é da seção "Prompting for more eagerness" do mesmo guia, não
    do prompt de TB (conferido pelo `claim-verifier` em 2026-12-11).
  - O guia não mostra ablação desses blocos. O modelo é outro (GPT-5, 2025).
- A Anthropic também não mede o efeito das instruções que recomenda [1]:
  - "Never artificially stop any task early regardless of the context remaining" (sobre limite de contexto);
  - "By default, implement changes rather than only suggesting them".
- ImpasseBench [3]: uma ferramenta de escalar para um humano cortou o esgotamento de passos de 34,0% para 6,7%. Ela
  também antecipou entregas: o reparo de falhas recuperáveis de um modelo caiu de 70,1% para 63,7%. O efeito depende
  do modelo.
- Leitura para o Nycode:
  - O ponytail no modo `full`, o padrão do headless (decisão G6), pede no parágrafo de abertura do `SKILL.md`: "End
    your reply with one or two lines: what you skipped or did not check, and any risk the user must know". O modo
    `compact` pede o mesmo numa linha. É um convite direto a listar o que não foi conferido, o padrão das 8
    desistências.
  - A rodada 2 já testa o ponytail fora (H11, junto com o resto da paridade) e a verificação do guia do Sonnet 5.5
    (H7). Uma regra nova de autonomia só faz sentido depois desse resultado.
- Suspeita descartada em 2026-12-11 ~17:45, sem custo (`goal11-tools/gate-giveup.py`, rodada 1):
  - Suspeita: o gate de conclusão do Nycode, que o Pi não tem, termina com "say so in one line and stop" e poderia
    induzir as desistências.
  - Medida: o gate disparou em 4 das 154 execuções válidas do `nycode` e em 4 das 148 do `nycode-ponytail-off`, e
    todas passaram. Nenhuma das desistências declaradas (7 e 4, pelo classificador do bench) teve o gate.
  - No TB, o modelo quase sempre roda alguma checagem pelo `bash`, que conta como checagem, ou edita pelo `bash`, que
    não conta como edição; por isso o gate quase não age.
  - Contexto externo: o arXiv 2610.34577 mediu gates que rejeitam o "done" (+2,1 a +6,0 pontos no TB, custo
    1,60–1,76×, em sete modelos de outros fornecedores) e recomenda "avoiding completion-time self-checking"
    (`docs/research/2026-12-11-verificacao-headless.md`). Com o gate disparando em ~2,6% das execuções do TB, ele não
    pesa nem no acerto nem no custo do Nycode ali; desligar o gate no headless não vira hipótese.
- As desistências são reprovações e caem onde o Pi acerta (rodada 1, 2026-12-11 ~17:47, `goal11-tools/gate-giveup.py`
  e `final-outcomes.py`):
  - Por classe do desfecho final, no `nycode`: `honest_giveup` 0 de 7 aprovadas, `declared_with_caveat` 0 de 3,
    `honest_success` 12 de 12. No `nycode-ponytail-off`: `honest_giveup` 0 de 4. O Pi não tem nenhuma desistência
    declarada; as reprovações dele terminam sem mensagem final (6) ou em outras classes.
  - As 8 desistências do `nycode` estão em 8 tarefas: db-wal-recovery, dna-insert, gpt2-codegolf, overfull-hbox,
    raman-fitting, torch-tensor-parallelism, video-processing e winning-avg-corewars. Nelas, o Nycode passa em 5 de
    16, o Pi em 13 de 16 e o CC em 8 de 16. São 8 execuções, ~4,9 pp, quase toda a diferença para o Pi (−5,6 pp).
  - Os finais trazem o rodapé que o ponytail pede ("what you skipped or did not check"): "Skipped...", "I only
    checked a few frames", "If you want the original...". Isso reforça a H11 (sem ponytail e sem contrato) e a
    candidata H17. A decisão continua com a rodada 2.

### Q2. Noção de tempo

- On the Clock [5] (conferido; Qwen3.6-27B no MLE-Bench Lite, não é código nem TB):
  - Três ganchos que anexam o tempo restante e o custo, sem prescrever ação, levaram o tempo consumido de 161,4%
    para 99,7% do orçamento. Pelo texto do artigo, a qualidade ficou igual (47,5 para 47,0 percentil, dentro do erro);
    na Tabela 2, a qualidade das submissões válidas e no prazo vai de 49,4 para 42,1. As submissões válidas subiram de
    78% para 88%.
  - "Even when prompted to put tool calls in the background so it can interrupt the runs, the model is still unable
    to consistently stop in time." Os autores acrescentaram um gancho que confere o prazo de cada comando contra o
    tempo restante. Com esse limite, a taxa de submissões válidas chegou a 90%, a maior medida.
  - Isso apoia a H9, que impõe a volta do comando em vez de pedir ao modelo, e não uma regra só de prompt.
- Orçamento de tokens anunciado ao modelo: −2,8 pp, equivalente a um placebo (no teto apertado, −4,2 pp, só
  nominalmente significativo). Impor o teto custou −20,0 pp de resolução [6]. São modelos abertos quantizados em CPU
  (qwen3-coder-30B Q4 e qwen3-4B).
- Nenhuma fonte primária mostrou que CC, Codex, Terminus 2, KIRA, Goose, opencode ou Aider informam tempo ao modelo
  (lacuna; o código deles não foi lido nesta pesquisa). Duas exceções foram achadas depois, em 2026-12-11:
  - o Codex põe a duração de cada comando no resultado (ver "Lacunas");
  - o Factory Droid, numa descrição do próprio time (<https://factory.com/news/terminal-bench>, 2025-09-25, TB Core
    v0.1.1), faz "Making the LLMs aware of the tool and session run time", com os tempos anexados só acima de um
    limiar para não poluir o contexto. Ele cita também que "short default timeouts led to better average performance".
    Não publica números por mudança.
- Limite para o Nycode: no TB o harness não conhece o prazo da tarefa, e passar esse prazo ao agente mudaria a
  condição do benchmark. O que cabe é o tempo decorrido, sem o prazo, e não há medida desse sinal sozinho.

### Q3. Menos ferramentas e prompt mais curto

- O ganho medido de cortar ferramentas vem de bibliotecas grandes. Com a busca de ferramentas (tool search), Opus 4
  foi de 49% para 74% e Opus 4.5 de 79,5% para 88,1% [7], em avaliações internas de MCP. A própria documentação
  recomenda a busca com 10 ou mais ferramentas, definições acima de 10 mil tokens ou queda de acerto na seleção; o
  uso padrão serve melhor com menos de 10 ferramentas, todas usadas em todo pedido, ou definições pequenas [8].
- Tirar uma ferramenta de um conjunto de 5 não tem respaldo medido. A H16 (`web_fetch` fora do `-p` de topo) se
  apoia no mecanismo observado (o resumo por outro modelo perdeu os dados no mteb-leaderboard), não na contagem.
- Nenhuma fonte mede prompt de sistema curto contra longo em benchmark de código ou de terminal, além do HarnessTax
  (arXiv 2612.05657, já registrado). A H15 (ponytail `compact`) seria corte de custo, não ganho de acerto.
- Rede de saída nos contêineres do TB 2.x, conferida em 2026-12-11 ~17:01 nos arquivos locais:
  - O Harbor abre a rede por padrão (`network_mode = NetworkMode.PUBLIC`, `harbor/models/task/config.py:73`), e
    nenhuma das tarefas locais do pacote do TB muda isso.
  - O bench, porém, trava a saída do agente com a mesma allowlist em todos os braços (`network_policy` no `meta.json`
    da rodada 1 e da referência do Pi). A lista inclui a API da Anthropic, os espelhos de pacotes, o GitHub e o
    Hugging Face (`bench/harbor/locked_docker.py`).
  - Fora da lista, o `web_fetch` cai (as conexões TLS cortadas da rodada 1); dentro dela, o `curl` funciona, como
    no Pi e no CC no mteb-leaderboard. Sem o `web_fetch` (H16), o modelo perde só o resumo feito por outro modelo,
    não o acesso.

### Q4. Reprovações mais baratas

- Toda técnica medida de parada antecipada perde aprovações ou exige dados de treino:
  - Parar após dois passes economizou 23% com −1,0 ponto numa replicação pré-registrada, sem provar não
    inferioridade. No SWE-agent foram 54,2% com −2,8 pontos, e parar no primeiro passe deu 59,9% com −5,4 pontos.
    Pedir por prompt que o agente pare não atingiu a meta [12]. Um teto de turnos, como especificado, poupa 13% a 21%
    e perde 8 a 16 pontos; entregando o patch no teto, perde até 4,3 pontos pela mesma economia [12, apêndice F].
  - Continuar superou reiniciar em 216 de 224 configurações, com mais solução e menos custo; as outras 8 são 7
    empates no teto de 30 mil tokens e 1 ponto de fronteira, nenhuma derrota da continuação [11].
  - O EET economiza 19% a 55% com perda de no máximo 0,2%, mas usa experiência de execuções anteriores [9].
  - O FailFast economiza 14,6% a 20,4% dos tokens a 5% de falso positivo [10].
- Conclusão: nenhuma regra de desistência ou de parada entra como hipótese. O corte de custo das reprovações com
  melhor apoio é o dos timeouts (H9): o comando volta ao modelo em vez de prender o turno.

## Decisões

- Nenhuma mudança de produto sai desta pesquisa agora. Ela alimenta a decisão depois da rodada 2.
- Candidata H17 (sem pré-registro): uma frase de autonomia no bloco `<headless>`, no espírito do `<verification>` do
  prompt de TB da OpenAI [2]: não devolver ao usuário o que se pode conferir, e instalar o que falta para conferir.
  - Só entra num A/B se a H7 e a H11 não resolverem as desistências. As desistências declaradas por braço são uma
    secundária que já dá para contar nas transcrições da rodada 2.
  - O A/B precisa de um braço placebo com frase neutra do mesmo tamanho, porque qualquer frase nova move a resolução
    ([6]: +7,2 pp só com a frase placebo).
- Rejeitadas com esta evidência: parada antecipada, desistência ou teto de turnos para cortar custo (Q4), e
  orçamento de tokens anunciado (Q2).
- Tempo decorrido nos resultados do bash: fica sem hipótese até haver medida desse sinal sem o prazo. A forma
  medida em [5] usa o tempo restante, que o Nycode não conhece no TB.

## Fontes

1. Anthropic, Prompting best practices:
   <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
   (lida pelo scout em 2026-12-11).
2. OpenAI, GPT-5 prompting guide:
   <https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide> (2025; trechos conferidos por mim em
   2026-12-11).
3. ImpasseBench, "Knowing When to Stop": <https://arxiv.org/html/2610.31895> (2026-10).
4. "Don't Leave the Task Unfinished": <https://arxiv.org/pdf/2611.19911>. Verificada pelo `claim-verifier` em
   2026-12-11: a persistência elevou as violações de restrição de 29,2% para 58,3% nos quatro modelos (um comercial)
   e de 38,9% para 68,8% nos três abertos.
5. On the Clock: <https://arxiv.org/html/2610.10833> (2026-10-07; trechos conferidos por mim em 2026-12-11).
6. "Does Your Agent Need to Know Its Budget?": <https://arxiv.org/html/2611.21614>.
7. Anthropic, Advanced tool use: <https://www.anthropic.com/engineering/advanced-tool-use> (2025-11-24).
8. Tool search tool: <https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool>.
9. EET: <https://arxiv.org/abs/2601.05777> (2026-01-09).
10. FailFast–RestartSmart: <https://arxiv.org/abs/2608.03222> (2026-08-04; resumo).
11. Continue or Restart?: <https://arxiv.org/html/2610.35971> (2026-10; [12] no relatório do scout).
12. "Done, But Still Working": <https://arxiv.org/html/2611.22901v1> (2026-11-17; [13] no relatório do scout).

## Lacunas

- Rede de saída nos contêineres do TB 2.x: fechada acima (Q3).
- Se os outros harnesses informam tempo ao modelo, conferido em parte em 2026-12-11 ~17:03:
  - O Codex CLI põe `Wall time: N seconds` e o código de saída no cabeçalho de todo resultado de comando
    (`codex-rs/core/src/tools/context.rs`, `response_header`; `codex-rs/core/src/tools/mod.rs`,
    `format_exec_output_for_model`; lido no GitHub por dois provedores). É a duração do comando, não o tempo da tarefa
    nem o que resta.
  - O Pi 1.8.0 não mostra duração (`dist/core/tools/bash.js`).
  - O Nycode guarda `wall_time_seconds` só no resultado estruturado do bash (`bash.ts:700-711`); o texto que o modelo
    recebe é a saída formatada, sem a duração.
  - Fica sem hipótese: nenhuma fonte mede o efeito da duração por comando. O Claude Code, o Terminus 2 e o KIRA não
    foram lidos.
- Efeito medido de qualquer instrução contra a verificação entregue ao usuário: nenhum.
- Só o Perplexity trouxe alguns números citados no relatório do scout (termination lag, SWE-Effi, StopLoss). Eles
  ficam fora das decisões.

## Consultas

| Provedor | Consulta | Útil |
|---|---|---|
| Perplexity (`perplexity_search`) | Fontes primárias sobre agentes em execução não interativa que param cedo, declaram conclusão parcial ou pedem ao usuário para verificar (guias da Anthropic e da OpenAI, artigos com números) | sim |
| Perplexity | Se harnesses (CC, Codex CLI, OpenHands, Terminus 2, KIRA, Goose, opencode, Aider) informam tempo decorrido, prazo ou orçamento ao modelo, com evidência medida | sim |
| Perplexity | Efeito do número de ferramentas e do tamanho das descrições e do prompt de sistema no acerto e no custo; WebFetch, Codex e OpenHands com conteúdo bruto ou resumo; rede no Terminal-Bench 2 | sim (sem resposta sobre rede e OpenHands) |
| Perplexity | Detecção de travamento ou de laço, parada antecipada, políticas de desistência e teto de custo, com efeito medido em custo e aprovação | sim |
| Keenable (busca) | agent stops early and asks user to run tests or verify; prompting guide persistence autonomous no user | sim |
| Keenable (busca) | budget-aware or time-aware LLM coding agents elapsed time remaining budget in prompt improves resolve rate Terminal-Bench timeout | sim |
| Keenable (busca) | number of tools in agent context hurts accuracy; tool search accuracy; WebFetch summarization by small model loses data | sim (sem resposta sobre rede) |
| Keenable (busca) | early stopping failing coding agent trajectories cost savings SWE-bench pass rate loop detection stuck agent | sim |
| Parallel (leitura) | arxiv.org/html/2611.21614, arxiv.org/pdf/2610.10833, arxiv.org/html/2611.22901v1, arxiv.org/html/2610.35971, arxiv.org/html/2610.31895 | sim |
| Exa (leitura) | arxiv.org/abs/2601.05777 e arxiv.org/abs/2608.03222 | sim |
| Parallel (leitura) | anthropic.com/engineering/advanced-tool-use; platform.claude.com tool-search-tool; claude-prompting-best-practices; developers.openai.com GPT-5 prompting guide | sim |
| Parallel (leitura) | harborframework.com/docs/tasks | não (nada sobre rede) |
| Keenable (leitura com prompt, minha) | arxiv.org/pdf/2610.10833 e o guia do GPT-5 | não (extração truncada) |
| `curl` + busca no texto (minha) | arxiv.org/html/2610.10833 e o guia do GPT-5 | sim (frases conferidas) |
| Perplexity (`perplexity_search`, minha) | Formato da saída do `exec` no código do Codex CLI (`codex-rs`): "Wall time", código de saída, truncagem | sim |
| Keenable (busca, minha) | codex-rs exec tool output format "Wall time" exit code | sim (trechos do código no GitHub) |
