# Ciclo 25 (2026-12-22): o gatilho do lembrete com o custo das outras hipóteses, exploratório, sem hipótese nova

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-25/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só dos dados guardados; nenhuma execução paga, nenhum gasto. Escrito antes de qualquer dado do A/B da H-N1' e
antes de ler acerto ou custo do A/B da H-N6 (166 de 168 linhas às 00:14). Scripts em `analise/ciclo-25/` (cwd `/tmp`):

| Script | sha256 (16) | Saída | sha256 (16) |
|---|---|---|---|
| `reach.py` | `1f31c514baa8c524` | `reach.out` | `4662bc2e70be1074` |
| `gate-budget.py` | `4b964591ae4bdcfd` | `gate-budget.out` (`--scales 1.0,1.05,1.1`) | `0829f8cf1f98cfaa` |
| `d2-bins.py` | `153698099d4bdabd` | `d2-bins.out` | `6f2dab3639ebd6a3` |
| `extra-tail.py` | `a693e65d1f741ea2` | `extra-tail.out` | `44a15fd9463ba304` |
| `extra-model.py` | `936e544a82e0e20a` | `extra-model.out` | `481ce242eb886bcf` |
| `risk-features.py` | `a74c8992fc179fbc` | (3.412 linhas, refeitas em 20 s; não guardadas) | |
| `risk-scan.py` | `6c5c00e1a383fb46` | `risk-scan.out` | `71c2fd7f35e2b8c8` |
| `cache-rewrite.py` | `bc753acb35064341` | `cache-rewrite.out` | `5363a0ed4eb66176` |

## Pergunta

O ciclo 22 manteve o gatilho da H-N1' (6 ou mais chamadas de modelo) com só a H-N6 na conta. A H-N9, escrita depois,
gasta sozinha ~×1,06 do custo do TB. Com ela na base, o gatilho segue sendo o melhor, e o lembrete ainda cabe?

## 1. Erro do ciclo 22: o lembrete alcança 20 falhas, não 28

O lembrete dispara quando o modelo vai terminar com uma resposta. Das 44 falhas do Nycode no TB da rodada (i), 35
terminam com resposta; 9 são cortadas pelo prazo (`make-doom-for-mips` 4, `extract-moves-from-video` 3,
`feal-linear-cryptanalysis` 2), e o lembrete nunca chega lá. O `gate-choice.py` e o `evidence-gate-scan.py` do ciclo 22
contaram as 9 como alcançáveis. Com 6 ou mais chamadas:

| | Ciclo 22 | Corrigido |
|---|---|---|
| Execuções em que dispara | 162 | 153 |
| Falhas alcançadas | 28 | 20 |

- Os P da seção 3 do ciclo 22 estão altos em todos os gatilhos; a ordem entre eles muda pouco.
- O ganho previsto da H-N1' no TB cai de +1,1 a +2,3 pp para +0,9 (conserta 0,15) a +1,8 pp (conserta 0,30).
- O A/B da H-N1' não muda: o R dele já deixa de fora as tarefas de tempo esgotado. A conta de custo do
  `ab-tb-scale.py` já trazia esse limite escrito (ela erra para cima, do lado conservador).

## 2. Com a H-N9 na base, o lembrete só ajuda se mais nada gastar custo no TB

Base: rodada (i) com a H-N6 no melhor caso e a H-N9 na previsão (acerto 0,8708, custo ×1,061). P da parte do TB do (a),
k12, 300 simulações (erro até ±0,03). "Extra" é o custo que outra hipótese (H-N8, H-N3r) somar no TB. "OK" é a variante
em que o modelo só responde "OK" e o harness mantém a resposta final de antes.

| Gatilho | Custo no TB | Falhas alcançadas | Extra ×1: 0,15 / 0,30 | Extra ×1,05: 0,15 / 0,30 | Extra ×1,10: 0,15 / 0,30 |
|---|---|---|---|---|---|
| nenhum | 1,061 | 0 | 0,47 | 0,43 | 0,26 |
| **6 ou mais chamadas (hoje)** | 1,174 | 20 | 0,43 / 0,67 | 0,10 / 0,21 | 0,01 / 0,02 |
| 8 ou mais | 1,138 | 14 | 0,53 / 0,66 | 0,24 / 0,36 | 0,06 / 0,09 |
| 10 ou mais | 1,116 | 12 | 0,55 / 0,67 | 0,34 / 0,45 | 0,10 / 0,15 |
| última chamada até 10% da execução | 1,127 | 10 | 0,54 / 0,68 | 0,30 / 0,42 | 0,08 / 0,11 |
| até 15% | 1,154 | 18 | 0,52 / 0,74 | 0,19 / 0,32 | 0,02 / 0,06 |
| até 20% | 1,179 | 22 | 0,43 / 0,69 | 0,11 / 0,21 | 0,01 / 0,02 |
| 6 ou mais e até 15% | 1,144 | 17 | 0,53 / 0,71 | 0,24 / 0,37 | 0,04 / 0,10 |
| 6 ou mais, OK | 1,148 | 20 | 0,55 / 0,78 | 0,23 / 0,40 | 0,04 / 0,10 |
| até 15%, OK | 1,132 | 18 | 0,59 / 0,82 | 0,32 / 0,52 | 0,08 / 0,15 |
| 6 ou mais e até 15%, OK | 1,125 | 17 | 0,59 / 0,78 | 0,35 / 0,54 | 0,09 / 0,17 |

- Sem mais custo nenhum, o gatilho de hoje leva o P de 0,47 para 0,43 a 0,67. Os mais baratos chegam a 0,59 a 0,82.
- Com ×1,05 a mais, nenhum gatilho ganha de não ter lembrete, na média dos dois consertos. Com ×1,10, todos perdem.
- Os gatilhos sem o mínimo de 6 chamadas disparam na execução mediana de 9 a 15 das 22 tarefas internas do bench-pr
  (contra 1 com o mínimo): risco para a mediana de turnos dele.

## 3. Nenhum dado aponta um gatilho melhor

- **O D2 não vê ganho onde o gatilho pela parcela dispara.** Aprovações por parcela da última chamada no custo da
  execução: até 15%, controle 9 de 17 e lembrete 9 de 17; acima, 15 de 27 e 21 de 27. Por chamadas: menos de 6, 13/21 e
  14/19; de 6 a 9, 6/16 e 10/16; 10 ou mais, 5/7 e 6/9. Amostras pequenas: isso não prova onde o ganho está, mas os
  gatilhos mais baratos escolhem justamente as execuções em que ele não apareceu.
- **O custo do lembrete é incerto.** Extra no TB com 6 ou mais chamadas: 0,111 do custo pelo modelo do ciclo 22 (IC90
  0,077 a 0,155) e 0,123 (0,074 a 0,212) pelo modelo que erra menos nas tarefas deixadas de fora (contexto e saída da
  última chamada). Uma execução do D2 (`custom-memory-heap-crash`, US$ 0,125) é 18% do extra inteiro.
- **O harness não sabe qual resposta está errada.** Em 3.412 execuções guardadas com resposta (520 falhas), 22 medidas
  que o harness tem na hora (chamadas, custo, contexto, erros, escritas, tamanho da resposta, ressalvas no texto)
  separam falha de acerto com AUC 0,601 em tarefas deixadas de fora e ~0,5 dentro da mesma tarefa. Elas separam tarefa
  difícil de tarefa fácil, não resposta errada de resposta certa. Para a metade do extra, esse modelo alcança 0,73 das
  falhas; escolher as últimas chamadas mais baratas, 0,62; sortear, 0,55.

## 4. Cache reescrito por espera: sem hipótese

O cache do prompt expira em 5 minutos. No TB da rodada (i), 23 pedidos do Nycode vieram depois de mais de 290 s e
pagaram o contexto de novo: US$ 0,49, 1,7% do custo (Pi 1,4%). Um pedido de manutenção a cada 270 s economizaria ~1,6%:
abaixo do que um A/B mede.

## Decisão (2026-12-22 00:14)

1. **O gatilho fica em 6 chamadas.** Nenhum outro ganha com folga: a diferença entre eles cabe no erro do custo, e os
   mais baratos disparam onde o D2 não viu ganho. Código, pré-registro e ferramentas da H-N1' não mudam.
2. **O A/B da H-N1' só roda se o melhor caso dela couber.** Antes de gastar as ~3 h 40, `stack-choice.py --main-prs`
   (regra do ciclo 22, sem mudança) recebe os itens medidos das adotadas e um item previsto da H-N1': ganho +0,0181
   (conserta 0,30, o valor de face do D2), custo ×1,106 no TB (a tabela acima) e ×1,04 nas internas (o meio da previsão
   do pré-registro). Se der HOLD, o merge já nasceria suspenso: o A/B não roda, a H-N1' fica registrada como "não
   medida, sem folga de custo", e o caso vai ao item 6 do `owner-asks-round-ii.md`. É triagem de custo, como as da H-N1
   e da H-N3 originais; não conta como resultado.
3. **A H-N3r passa na frente da H-N1' na fila**, quando o prefixo deixar (regra do ciclo 21). O que ela pode dar pesa
   mais no (a): a parte interna iria de 0,35 para 0,61 (valor de face, k3, com a H-N8 no melhor caso), enquanto o
   lembrete leva a parte do TB de 0,47 para 0,55 na média dos dois consertos, e só sem mais custo.
4. Nenhuma hipótese nova.

## Limites

- A tabela escolhe entre desenhos com os mesmos dados que sugeriram o lembrete, e a base usa previsões da H-N6 e da
  H-N9, não medidas. Ela não prova nada; os itens medidos entram pela regra 2.
- O conserto é suposto igual em toda falha alcançada. O D2 sugere que não é, sem poder dizer onde.
- Depois da H-N8 (a mesma ideia dentro do prompt, sem turno extra), o conserto do lembrete tende a cair: o A/B dela
  mediria isso, porque o controle é o `main` do dia.
