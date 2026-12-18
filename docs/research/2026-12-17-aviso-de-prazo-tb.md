# Aviso de prazo ao agente no TB 2.x e uma diferença de ambiente do CC (2026-12-17)

Tema: aviso de prazo ao agente e timeouts no TB 2.x (hipótese candidata: dizer ao modelo o tempo que resta).

## Consultas

- 11:15, sessão principal: Perplexity `perplexity_search` (gpt6_2_sol_thinking): "Terminal-Bench 2.0 agent harness
  tells the model the remaining time limit (deadline awareness) — effect on timeouts and accuracy; Terminus 2, Claude
  Code, Codex CLI"; Keenable `search_web_pages` (independente): "terminal agent benchmark time limit awareness
  ablation: telling the LLM agent how much wall-clock time remains reduces timeouts".
- 14:20 a 14:30, leitura das fontes primárias (Keenable `fetch_page_content` e `web_fetch`) e busca da fonte do
  número do agregador: Perplexity "paper: telling an LLM agent its remaining tool-call budget after each step raised
  SWE-bench Verified resolve rate from 36.8% to 55.4%" (não achou o número no artigo) e Keenable (independente),
  que achou a Tabela 7 da v2 do artigo.

## Achados (cada um conferido na fonte primária em 2026-12-17)

- O prompt de sistema do TB não menciona o limite de tempo: "Terminal-Bench's system prompt never mentions a timeout
  constraint" (Transluce, "Diagnosing a performance regression on Terminal-Bench with Docent", 2026-02-11, conclusão;
  <https://transluce.org/docent/blog/terminal-bench>). O mesmo texto mede GPT-5.1 Codex com timeout em 49% das
  execuções, contra 29% do GPT-5 Codex. A OpenReview "Continuous Validation and a Patch for Terminal-Bench 2.0", que
  o Perplexity citou junto, não traz essa afirmação no texto lido e saiu da lista.
- No TB 2.1, "over 50% of failed trials ended due to timeout, ranging from 68% under claude-code to 18% under
  gemini-cli" (arXiv 2611.08417, Buchanan, Zhou, Linderman e Ré, "Benchmarks as Software: Terminal-Bench and the
  Case for Continuous Benchmarks", 2026-11-05, seção 6.2 e Figura 3b). Os valores por harness do rascunho de 11:15
  (67% no Terminus 2, 25% no Codex) e os 11,8% de execuções com timeout que passam não aparecem no texto lido (o
  apêndice C.2 veio cortado) e saíram.
- Relato negativo de um autor do guia de tarefas do TB: "We tried letting the agent know about its timeout: 'you
  have 10 minutes left, you have five minutes left.' I thought that would work, but actually it makes the agents
  freak out towards the end, and they start doing irrational stuff. So that didn't work." (arXiv 2604.28093, "What
  Makes a Good Terminal-Agent Benchmark Task", abril de 2026, seção 4, fala de Ivan Bercovich;
  <https://arxiv.org/html/2604.28093v1>).
- Agentes controlam mal o próprio tempo: "Fable 5.1 in Claude Code deviates from requested runtimes by a typical
  factor of 2.9×, compared with only 1.2× for GPT-6 Astra in Codex" (arXiv 2610.09944, Ofengenden e Andriushchenko,
  "AgentTime", 2026-10-07, resumo).
- Outro regime, orçamento de chamadas e não tempo de parede: um bloco com o orçamento usado e o restante depois de
  cada resultado de ferramenta subiu o SWE-bench Verified (500 tarefas, Gemini-3-Flash-Preview no mini-swe-agent, 50
  chamadas) de 36,8% para 55,4%, "while using a similar number of tool calls (45.7 vs. 46.0) and incurring a similar
  token cost (18.88¢ vs. 18.50¢)" (arXiv 2511.17006 v2, "Budget-Aware Tool Use Enables Effective Agent Scaling",
  COLM 2026, Tabela 7; <https://arxiv.org/html/2511.17006v2>). O TB não limita chamadas, só tempo de parede.

## Nossos números

- Timeouts do agente no TB 2.1: Nycode 7 de 28 reprovações na rodada final de 2026-12-16 (25%); Pi 3 de 25; CC 2.
- `rstan-to-pystan`: as execuções do Nycode na rodada 3 levaram 1.570 a 1.800 s (limite 1.800 s); a do Pi, 462 s.

## Conclusão

Não vira hipótese: nenhuma fonte mede o ganho de avisar o tempo restante com modelos Claude no TB; o único relato
direto, de um autor do guia de tarefas do próprio TB, é negativo; o ganho medido do bloco de orçamento é de chamadas,
não de tempo de parede, com outro modelo e outro benchmark; e a referência (Pi) também não recebe aviso. Certeza
bem abaixo de 90%.

## Diferença de ambiente a favor do CC (custo zero, 2026-12-17 ~11:40)

- O instalador do Claude Code no Harbor 0.27.0 (`harbor/agents/installed/claude_code.py:624`) pede
  `ensure_system_dependencies(curl, bash, nodejs, npm, procps)`, e o `base.py:840` instala com `apt-get install -y`,
  sem `--no-install-recommends`. No Ubuntu, `npm` depende de `node-gyp`, que recomenda `build-essential`
  (`apt-cache depends npm node-gyp` no host, Ubuntu 26.04). O contêiner do CC ganha `gcc`, `g++` e `make`; o do Pi
  (`pi.py:210`: só `curl` e o node do nvm) e o do Nycode (`bench/harbor/nycode_agent.py`: `curl` e `tar`) não.
- Efeito visto: no `rstan-to-pystan`, o `httpstan` compila o modelo em C++ na primeira execução. As execuções do CC
  rodaram o script sem instalar compilador e passaram em 360 e 314 s; as do Nycode (rodada final de 2026-12-16) e,
  pela mesma imagem, as do Pi precisam instalar `g++` antes. A imagem `alexgshaw/rstan-to-pystan` (digest
  `…99022ff1f58c97baba91`) não tem `x86_64-linux-gnu-gcc` (erro gravado na trajetória do braço enxuto da rodada 3).
- Leitura: diferença de condição da referência do CC, não do Pi; não muda nenhum veredito e entra como ressalva.
