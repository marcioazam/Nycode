# Ciclo 40 (2026-12-23): a regra de partida da rodada (ii) nunca deixaria as internas passarem

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-40/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Exploratório e sem execução paga. Script `int-credit.py` (1.000 simulações, 1.000 reamostras), saída `int-credit.out`.
Escrito às 02:15, com o A/B da H-N10 (só TB) em curso e sem nenhum dado interno da H-N8, da H-N3r ou da H-N1'.

## Pergunta

A rodada (ii) só parte com P((a)) ≥ 0,50 na conta de poder. Nela, o ganho de uma tarefa interna medido num A/B entra
pela metade. Isso é justo com o tipo de ganho que a H-N8 e a H-N3r procuram?

## Resultado

Parte interna do (a), k 3, em quatro resultados possíveis dos A/Bs (tarefas `plan-people-store-v2` e `multi-timekit` com
k 20, `beh-short-contract` com k 10; H-N7 já medida, 30 de 30). Cada célula: sem a checagem por suíte (opção A3) / com ela.

| Resultado do A/B (tratamento) | metade | percentil 10 | peso pela evidência | valor de face |
|---|---|---|---|---|
| 20/20, 20/20, 10/10 | 0,13 / 0,02 | 0,70 / 0,28 | 0,69 / 0,21 | 0,89 / 0,59 |
| 15/20, 18/20, 9/10 | 0,08 / 0,01 | 0,38 / 0,09 | 0,43 / 0,09 | 0,65 / 0,28 |
| 10/20, 15/20, 6/10 | 0,03 / 0,00 | 0,12 / 0,02 | 0,13 / 0,02 | 0,32 / 0,08 |
| 6/20, 12/20, 3/10 | 0,01 / 0,00 | 0,03 / 0,01 | 0,01 / 0,00 | 0,11 / 0,02 |

- Pela metade, nem o melhor resultado possível dos três A/Bs deixaria a rodada (ii) partir: a regra não decidia nada.
- O percentil 10 dá quase o mesmo que o peso pela evidência (a diferença vezes P(as taxas diferem), fator de Bayes de
  duas binomiais com prior 1/2), é mais simples, e continua barrando ganho moderado ou fraco.
- Mesmo pelo valor de face, as internas são a parte apertada: com 15, 18 e 9 aprovações, 0,65 sem a checagem por suíte e
  0,28 com ela. A opção A3 (só o agregado decide) vale mais que qualquer ajuste desta conta.

## Decisão

Emenda da regra de partida (não do critério): uma taxa interna acima da rodada (i) entra pelo percentil 10 da posterior
Beta(1 + s, 1 + n − s), nunca abaixo da taxa da rodada (i); perda inteira; TB como estava, pela metade. Texto em
`round-ii-prereg-amend-cost.draft.md` ("Crédito das internas"), ferramenta `power-round-ii-amended.py` (`credit_rule` no
log). Efeito declarado: o GO fica mais provável. Falta a revisão do bench-reviewer, junto com o conjunto das emendas.
