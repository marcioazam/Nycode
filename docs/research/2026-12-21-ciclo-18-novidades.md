# Ciclo 18 (2026-12-21): pesquisa de novidades depois de 13/12, sem hipótese nova

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-18/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Só pesquisa web; nenhuma execução, nenhum gasto. Feita durante o A/B da H-N6 (nenhuma carga na máquina).

## Pergunta

Saiu, depois da pesquisa de 2026-12-13 (`docs/research/2026-12-13-alavancas-tb.md` e
`2026-12-13-quatro-frentes-tb.md`), alguma medida nova de mudança de harness que suba o acerto no TB 2.x sem turno
extra, que o goal ainda não testou?

## Consultas (2026-12-21 ~18:25)

- Perplexity (`perplexity_search`, recência de um mês): "Terminal-Bench 2.0 or 2.1 agent harness ablation results
  published December 2026 ... with numbers?".
- Parallel (`web_search`, provedor independente): "Terminal-Bench 2 harness ablation December 2026", "terminal-bench
  agent scaffold pass rate improvement verification", "tbench 2.1 leaderboard harness Claude Sonnet 5.5".
- Citações conferidas com `quote_check.py` (todas `verified`, 2026-12-21T21:22Z UTC):
  `analise/ciclo-18/quotes.json` e `quotes.out`.

## Achados (só linhas conferidas)

- Oppi (Pi + ~400 linhas, Harness Leaderboard da Hugging Face, 17/12): o shell para aos 300 s por padrão.
  <https://antheia.win/en/posts/hf-harness-leaderboard-oppi-400-lines/>: "a shell command stops after 300 seconds by
  default without killing the background servers it started".
- O Oppi foi desenhado a partir das falhas do próprio placar, sem medida separada. A mesma página, no título:
  "designed from this board".
- HarnessTax (arXiv 2612.05657): com o modelo fixo, o harness quase não muda o acerto.
  <https://www.aiagentsinfo.com/research/harness-tax-claude-code-vs-codex-vs-pi>: "For a fixed model, the
  coding-agent harness barely changes whether a task gets solved".
- HarnessTax: compactar mais cedo baixa o acerto (TB 4, Opus 5.5, 15 tarefas).
  <https://datasciocean.com/en/paper-intro/harness-tax/>: "Using Claude Code with Opus 5.5 on 15 TB4 tasks".
- NeMo Gym: o prazo do agente domina a nota do TB 2.1 com Terminus 2. <https://github.com/NVIDIA-NeMo/Gym/pull/7658>:
  "430 of 708 graded rows hit that limit and the score was 35.81".

## Conclusão: sem hipótese nova

- O prazo padrão do shell (Oppi 300 s; Claude Code 120 s com teto de 600 s) é a família da H9 do goal 11, medida e
  rejeitada: −3,1 pp [−8,6; +1,2], P 0,118 (`docs/bench/goal-2026-12-11.md`, tabela da rodada 2). Na rodada (i), o
  tempo esgotado do Nycode contra o CC é todo de `make-doom-for-mips`, onde o próprio modelo escolhe `timeout 600`
  (ciclo 7); um prazo padrão não muda um prazo que o modelo escreve.
- O HarnessTax reforça a leitura de 2026-12-13: com o modelo fixo, o harness muda o custo e quase nunca o acerto.
- O prazo da tarefa (NeMo Gym) não é alavanca: o goal fixa os prazos do TB.
- As outras mudanças do Oppi (saída longa com começo e fim, edição mostrando as linhas, nomes de argumento de outros
  harnesses, prompt mais curto) vêm sem medida separada e de modelos abertos; o prompt curto é a linha da paridade,
  já no `main`.
- Lacuna: nenhuma fonte mede uma mudança isolada com Claude Sonnet 5.x no TB 2.1.
