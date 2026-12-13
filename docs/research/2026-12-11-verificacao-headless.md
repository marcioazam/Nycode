# Verificação no bloco headless: o parágrafo do guia do Sonnet 5.5 (2026-12-11)

Hipótese H7 do goal de 2026-12-11 ([goal-2026-12-11.md](../bench/goal-2026-12-11.md)). Continua
[2026-12-09-verificacao-antes-de-reportar.md](2026-12-09-verificacao-antes-de-reportar.md), que tratou o ponytail
(H6). Pesquisa sem gasto de bench: um `perplexity-scout` (4 perguntas, 18 páginas abertas) mais a leitura direta do
guia da Anthropic.

## Perguntas

1. Que instrução de "verifique antes de terminar" tem efeito medido em agentes de código, e quanto custa?
2. Brevidade, mudança mínima e esforço mínimo no prompt reduzem a verificação ou o acerto?
3. O que os harnesses do Terminal-Bench dizem fazer para verificar?
4. O Claude "admite que não conferiu" em vez de conferir? O que o fornecedor recomenda?

## Evidência nas transcrições (sem gasto)

- Mensagem final que admite não ter conferido (regex `ADMIT` de `/tmp/goal11/admit.py`, últimos 500 caracteres,
  sem erros de infraestrutura): Nycode integ 55/136 (40%), Nycode 2.1.0 76/161 (47%), Pi 1.8.0 24/161 (15%).
- Casos já lidos em 2026-12-09: custom-memory-heap-crash (o Nycode roda `./release | tail; echo $?`, o pipe esconde
  o código 139 e ele reporta que não houve crash; o Pi checa o código e abre o gdb), chess-best-move (o Nycode lê o
  tabuleiro a olho, "I did not run a chess engine"; o Pi instala python-chess), dna-insert (o Nycode reporta
  "oligotm isn't installed"; o Pi instala primer3).

## Evidência externa (páginas abertas pelo reader)

| Afirmação | Fonte | Trecho | Tipo |
|---|---|---|---|
| Instrução de verificação no papel de sistema: +3,3 pontos no TB 2.1 e +3,9 no SWE-bench Verified (média de 7 modelos de código de fronteira: Qwen3.7-Max, Qwen3.8-Max, GLM-5.2, DeepSeek V4-Pro e V4-Flash, Kimi-K2.7-Code e MiniMax-M2.5; nenhum Claude); no papel de usuário +1,2 e −1,1; custo 1,08× no TB | [arXiv 2610.34577](https://arxiv.org/html/2610.34577) | "Instructions with the system role improve accuracy by +3.3 points on TB and +3.9 points on SWE" | medido |
| O efeito da instrução no papel de sistema varia por modelo, de −2,4 a +8,0 pontos no TB (no papel de usuário, de −8,3 a +6,0) | idem | linha da tabela, system: +7.1 +8.0 +6.0 0.0 +4.8 −2.4 0.0 | medido |
| Gates que rejeitam o "done" (L2) rendem +2,1 a +6,0 pontos no TB e custam 1,60–1,76×; a revisão independente por um crítico (L3) rende +5,9 a +9,5 a 1,13–1,25×. O artigo recomenda evitar a autochecagem no fim da tarefa | idem | "Across the rejection designs, cost reaches 1.60–1.76× baseline on TB"; "we recommend avoiding completion-time self-checking" | medido |
| Sonnet 5.5 em esforço baixo às vezes reporta pronto sem rodar um check; o parágrafo recomendado torna isso raro, "sem mudança mensurável de qualidade e custo só um pouco maior" (afirmação do fornecedor, sem números) | [Prompting Claude Sonnet 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5) | "it sometimes reports a change as done without running a check that exercises it" / "Only if no real check can run here, say which one you did not run and why instead of reporting the change as done." | fornecedor |
| O prompt de escopo do guia ("Carrying work through") contém "done **and checked**" | idem | "When the work the user asked for is done and checked, stop and report." (no prompt de xhigh: "done and its checks pass") | fornecedor |
| "Looks done" sem nada para rodar; uma linha no CLAUDE.md "works most of the time, not every time"; dar um check para passar continua valendo, frases de pressão ("don't be lazy") são mais propensas a causar excesso de trabalho | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | "Giving Claude a check to pass is different, and still worth doing." | fornecedor |
| Template "bounded efficiency" (menor mudança, "run the relevant tests", parar quando passa): razão de tokens de saída de 0,93–1,02× no Sonnet 5 (apêndice K, 162 execuções em 6 tarefas); pressão por certeza custa 4,13× tokens de saída [IC 1,42–8,57] e 2,7× custo por sucesso no Claude Code nativo. Com especificação ambígua, o enquadramento de parada antecipada deu 3 de 5 falhas nos testes ocultos, contra 0 de 5 no baseline | [arXiv 2608.01347](https://arxiv.org/html/2608.01347v4) | "Certainty requirements should be replaced by explicit verification and stopping rules" (recomendação do artigo) | medido, pré-registrado |
| Prompt "mude o mínimo" no SWE-bench Verified (14 modelos): OES médio −40% (tamanho do patch relativo ao de referência), resolução +0,6 pp (IC [−0,2; +1,6], n.s.); Sonnet 4.5 +2,6 pp (n.s., IC [−0,5; +5,7]), GPT-5.4 −7,6 pp | [arXiv 2612.04613](https://arxiv.org/html/2612.04613v1) | "it is worth A/B-testing per model and deployment, not shipping everywhere by default" | medido |
| Opus 4.6 no TB 2.0, 21 tarefas instáveis escolhidas a posteriori: prompt de sistema reforçado 52,4% contra 33,3%; skill genérica de verificação −2,05 pp contra E2a (72,21%, 89 tarefas); verificação dirigida +10,56 pp contra o Opus 4.6 sem harness (65,91 → 76,47), dentro de um framework de autoevolução. Os dois efeitos têm bases diferentes; contra E2a, a dirigida dá +4,26 | [blog binghe2727](https://binghe2727.github.io/tb2-blog/) | "generic verification hurts (E2b, -2.05pp) while targeted verification helps (E3c, +10.56pp)" | medido, recorte pequeno |
| LangChain: 52,8 → 66,5 no TB 2.0 só com mudanças de harness e modelo fixo (gpt-5.2-codex), entre elas um middleware de checklist antes de sair; o ganho de cada peça não é isolado | [LangChain](https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering) | "a PreCompletionChecklistMiddleware that intercepts the agent before it exits" | medido, sem ablação |
| Treino por RL: verificar prediz sucesso (AUC 0,632), mas premiar a verificação não trouxe ganho | [arXiv 2608.22631](https://arxiv.org/html/2608.22631v1) | "verification is correlated with task performance but does not directly cause task success" | medido |
| Contra-evidência fraca: 16 sessões do Sonnet 5.5 no Claude Code com esforço padrão (o modo de falha do guia é em esforço baixo), 16 "done" confirmados pelo checker (n pequeno, tarefas pequenas) | [dev.to](https://dev.to/alrulop/i-measured-two-common-claude-code-complaints-on-three-repos-neither-showed-up-l8) | "every time Claude reported the task complete and the suite passing, my checker agreed" | anedótico |

Outras fontes lidas, sem efeito medido isolado: guia GPT-5 e guia do Codex da OpenAI (mandam verificar e persistir),
Terminus 2 ([arXiv 2601.11868](https://arxiv.org/html/2601.11868v1): "Premature termination" e "No or incorrect
Verification" na taxonomia de falhas), Factory e Warp (TB v0.1), SimplAI (guard de conclusão com bug de oscilação),
post do pi de 2025-11 (prompt com menos de 1.000 tokens, "Be concise in your responses").

## Consultas

| Pergunta | Perplexity | Provedor independente | Leitor |
|---|---|---|---|
| 1 | `perplexity_search` | keenable `search_web_pages` | parallel `web_fetch` |
| 2 | `perplexity_search` | parallel `web_search` | parallel `web_fetch` |
| 3 | `perplexity_search` | exa `web_search_exa` | parallel `web_fetch` |
| 4 | `perplexity_search` | octen `search` | parallel `web_fetch` |

A resposta do Perplexity em Q4 veio sem lista de fontes; cada marcador `[n]` foi resolvido pelo `sources[index]` e
a página aberta. O guia do Sonnet 5.5 também foi lido direto nesta sessão (seções "Verification on coding tasks" e
"Carrying work through").

## Lacunas

- Nenhuma ablação de "verify before finishing" com Claude no Terminal-Bench ou no SWE-bench. A única ablação de
  instrução de verificação (2610.34577) usa sete modelos de código de outros fornecedores; a evidência com Claude é
  do fornecedor.
- Nenhuma fonte mede "termine dizendo o que você não verificou" nem a persona "lazy senior developer".
- Frases vistas só em trecho de busca, não usadas: Self-Harness (2606.09498), ACL Findings 2025 sobre "Be Concise".
- Conferida depois pelo `claim-verifier` (2026-12-11), literal em 2610.34577: "only 6.2–13.6% of detected editing
  turns are followed by a recognized checking command".
- Revisão independente: o `claim-verifier` (anthropic22, Sonnet 5.5) releu as fontes em 2026-12-11, entre 17:59 e
  18:03. As correções dele já estão na tabela:
  - a atribuição dos ganhos dos gates (L2) e da revisão independente (L3);
  - os modelos do 2610.34577;
  - os detalhes do 2608.01347, do 2612.04613 e do blog binghe2727;
  - o modelo da LangChain;
  - o esforço da sessão do dev.to.
  As fontes sem URL (guias GPT-5 e Codex, Factory, Warp, SimplAI, o post de 2025-11) ficaram sem conferência.
- Não lidos por orçamento: guias do Opus 5, Fable 5.2 e Haiku 5.5, e o anúncio do TB 2.1.

## Certeza e decisão

- O modo de falha documentado pelo fornecedor para o Sonnet 5.5 (pronto sem check; pular testes por falta de
  dependência) é o padrão medido nas transcrições (47% contra 15% do Pi). O texto do fornecedor põe a admissão como
  último recurso; a regra 3 atual do bloco headless não diz nada sobre instalar dependências nem sobre quando
  admitir.
- Certeza de ganho sem regressão abaixo de 90%: o efeito em Claude não tem número público, o efeito por modelo varia
  de −2,4 a +8,0 pontos e 1 tarefa vale 1,2 pp no TB 2.1. Por isso a mudança fica numa branch de medida
  (`exp/headless-verify-2026-12-11`) e passa pelo A/B pré-registrado H7 antes de qualquer PR de produto.
- Custo esperado: o fornecedor fala em custo "só um pouco maior"; a ablação open-weight mediu 1,08×. A regra de
  decisão de H7 exige razão de US$/acerto abaixo de 1 com P ≥ 0,90.
