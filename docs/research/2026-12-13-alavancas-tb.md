# Alavancas grandes de harness no Terminal-Bench 2.x (2026-12-13)

Pesquisa do passo 3 do goal de 2026-12-11 (`docs/bench/goal-2026-12-11.md`), feita depois da conta de viabilidade do
critério (a) no TB 2.1: para ficar à frente do Pi com P ≥ 0,80, o Nycode precisaria de acerto real de ~88% a 90%,
contra 79,3% do controle em k=4. Complementa `2026-12-11-harness-tb2.md` sem repetir o que ele já cobre.

## Pergunta

Existe mecanismo de harness com evidência de ablação (o mesmo modelo, um mecanismo por vez) de ganho de +5 pp ou mais
no TB 2.x, ou num benchmark de terminal comparável, sobre um harness mínimo forte, que sirva para uma execução
headless (`-p`) de um agente só, sem código por tarefa e sem informação de uma tarefa para outra?

## Resposta

Não. Todo ganho de +5 pp ou mais vem de pacote, de harness evoluído nas mesmas tarefas em que é medido ou de memória e
skills ajustadas ao benchmark. A exceção é o sinal de parada (tabela abaixo), que corrige laços sem fim explícito e não
se aplica ao Nycode. Os mecanismos genéricos e isolados medem ~+2 pp ou menos.

## Fontes

| # | Fonte | Situação | O que estabelece |
|---|---|---|---|
| 1 | AHE, <https://arxiv.org/html/2604.25850> | lida (Exa) | Semente só com bash ("exposes only the bash tool", 69,7% no TB2, 89 tarefas). Sozinhos: memória 75,3%, ferramentas 73,0%, middleware 71,9%, prompt 67,4%; tudo junto 77,0%. Os ganhos não somam ("sum to +11.1 pp against full AHE's +7.3 pp"). Uma campanha, k ≥ 2, sem intervalo no texto lido. |
| 2 | AHE, mesma página | lida | O harness é evoluído nas mesmas 89 tarefas do placar ("We drive evolution on the full 89 tasks of Terminal-Bench 2"); a memória são 12 lições escritas pelo agente de evolução; a ferramenta é um shell de 1.364 linhas com dicas de contrato; o middleware traz o gancho de fim e um injetor de dicas de 7 padrões de risco. No conjunto fora da evolução (SWE-bench Verified, N=500) o ganho é +0,4 pp. |
| 3 | Terminus-KIRA, <https://github.com/krafton-ai/KIRA> | lida | Chamada nativa de ferramenta, `image_read`, leitura por marcador, checklist de conclusão, teto de 30 KB e cache de prompt; nenhum número por mecanismo. O "+10 pp" do blog é só trecho de busca (página fora do ar). |
| 4 | Meta-Harness, <https://arxiv.org/html/2603.28052> | lida | 76,4% contra 74,7% do KIRA no Opus 4.6. A alavanca é informação antes do laço (retrato do ambiente), sem ablação de acerto; mexer no prompt e no fluxo de conclusão piorou ("modifications to prompts and completion flow are high risk"). |
| 5 | StateM, <https://arxiv.org/abs/2608.15089> | lida | 92,1% contra 83,1% no TB 2.1 com GPT-5.5 xhigh, mas com "an evolved, benchmark-adapted control profile"; no conjunto congelado fora da evolução, +0,55 (macro) e +1,34 pp (micro). |
| 6 | Blog de Bing He, <https://binghe2727.github.io/tb2-blog/> | lido (sem IC) | Opus 4.6 num laço ReAct: a ferramenta Submit leva de 58,12% a 65,91% (laço sem sinal de parada); verificação genérica −2,05 pp e skill de verificação tirada de trajetórias do TB2 +10,56 pp; memória neutra; prazo da tarefa 2× ~+2 pp; sementes de 69,65% a 74,77%. |
| 7 | <https://arxiv.org/abs/2609.20804> | só o resumo | Com modelo forte, planejamento corta custo, quase sem mudar acerto. |
| 8 | <https://arxiv.org/abs/2612.00693> | lida | A atribuição do placar não é certificável; topo do TB2.0 no recorte: NexAU-AHE com GPT-5.5, 84,7%. |

## Conclusões para as hipóteses

- Nenhuma candidata chega perto dos +8 pp que a conta de viabilidade pede. Nada aqui vira pré-registro agora.
- Memória e skills evoluídas no benchmark (fontes 1, 2, 5 e 6) usam informação das próprias tarefas do placar; isso é
  código por tarefa ou vazamento entre tarefas, que o goal proíbe.
- A ferramenta Submit (fonte 6) corrige laço sem sinal de parada. No Nycode, como no Pi, o laço termina quando a
  resposta do modelo não traz chamada de ferramenta (`packages/agent/src/agent-loop.ts`, `toolCalls.length > 0` e o
  gancho `finishTurn`). Não se aplica.
- O gancho de fim forçado (fontes 1, 3 e 6) é o único mecanismo genérico com algum número: +2,2 pp para o middleware
  inteiro do AHE, sem intervalo, e −2,05 pp para a verificação genérica no blog. A forma por prompt (H7) mediu +0,9 pp
  em k=4. Fica como candidata de baixa prioridade (até ~+2 pp), sem pré-registro, porque nenhuma medida isolada mostra
  ganho e o Meta-Harness registra perda ao mexer no fluxo de conclusão.
- Prazo maior da tarefa dá ~+2 pp (fonte 6), mas o goal proíbe mudar timeouts.

## Consultas

- Perplexity (`perplexity_search`, 4): componentes, memória, vazamento e amostra do AHE; mecanismos e ablações do
  Terminus-KIRA; ablações por mecanismo de +5 pp ou mais no TB2.x em 2026; textos de fabricantes com efeito de uma
  mudança só (Factory, Warp, OB-1, Ante, OpenHands, Codex, Claude Code, ForgeCode).
- Exa (busca, 2): "Agentic Harness Engineering AHE arXiv 2604.25850 ablation tools middleware long-term memory
  Terminal-Bench 2"; "Terminal-Bench 2.0 harness ablation study same model different harness mechanisms accuracy delta".
- Keenable (busca, 2): "Terminus-KIRA Krafton blog harness Terminal-Bench ablation improvements"; "Meta-Harness
  end-to-end optimization of model harnesses Terminal-Bench 2.0 ablation".
- Leitura das páginas pelo Exa (10 de 12; o blog da Krafton falhou). Relatório completo do `perplexity-scout` (Sonnet
  5.5, conta `anthropic8`) no estado local: `goal11-tools/research-tb-levers-2026-12-13.md`.

## Lacunas

- AHE: o apêndice depois do caractere 69.511 não foi lido; "sem intervalo" vale para o texto lido. Não está escrito se
  a memória leva informação de uma tarefa para outra durante a execução; ela é escrita entre iterações a partir de
  execuções do TB2.
- KIRA: o "+10 pp" do blog não tem modelo nem tabela, e a página não abriu.
- ForgeCode (25% → 78,4% → 81,8%) só aparece em trechos de busca; nenhuma página foi aberta.
- Nenhum fabricante (Factory, Warp, OB-1, Ante, OpenHands, Codex, Claude Code) publica efeito por mudança no TB2.x.
- As citações vêm da leitura das páginas pelo `perplexity-scout`, com trecho literal no relatório local; não houve
  passada independente do `claim-verifier`, porque nenhuma decisão de código ou de pré-registro sai daqui.
