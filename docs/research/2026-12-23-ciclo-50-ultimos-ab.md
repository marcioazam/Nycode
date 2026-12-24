# Ciclo 50: os últimos A/Bs antes da rodada final (2026-12-23)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-50/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leituras registradas de cada um, na ordem em que acabam, e o que elas mudam na rodada final. As leituras exploratórias
estão marcadas; nenhuma muda uma decisão registrada.

## H-N1' (#668), 21:00: ADOTA

A emenda do pré-registro feita depois do primeiro lançamento pago (14:20 e 14:45: regra de começo e falha de disco) foi
lida antes da análise; a revisão de bancada não a recusou.

| Parte | Tratamento | Controle | |
|---|---|---|---|
| Seis tarefas medidas (10 vezes) | 23 de 60 | 18 de 60 | P(Δ > 0) 0,891; IC90 de −0,033 a 0,200 |
| Guarda, 19 tarefas (4 vezes) | 71 de 76 | 69 de 76 | veto só em −6 |
| Internas, 50 tarefas (3 vezes) | 144 de 150 | 144 de 150 | |
| US$/acerto, TB e internas | | | 1,018 e 1,005 |

- **O ganho vem das duas tarefas que entraram depois de resultado do emulador:** `make-doom-for-mips`, 9 contra 0 de 10,
  e `train-fasttext`, 8 contra 4. É o que o desenho previa: a vez que volta age em 9 das 10 execuções de
  `make-doom-for-mips`, e o controle estoura o prazo.
- **As outras quatro caíram:** 6 contra 14 de 40, quase tudo em `mteb-leaderboard` (1 contra 6) e `raman-fitting` (0
  contra 3). O IC90 do conjunto toca zero: o texto público diz "não mostrado".
- Prazos esgotados nas seis tarefas: 2 contra 8. Parede: razão geométrica 1,014 nas seis, 1,060 na guarda e 0,998 nas
  internas.

### O lembrete piorou aquelas duas tarefas? (exploratório, depois da decisão)

O primeiro pedido é igual nos dois braços e o lembrete só chega depois da resposta. Se ele piora uma tarefa, tem de
trocar uma resposta certa por uma errada.

- `mteb-leaderboard` (`mteb-before-after.py`, `after-reminder-b.out`): as 9 reprovadas do tratamento já tinham escrito a
  resposta errada antes de ele chegar, e nenhuma das 7 execuções que o receberam mudou a resposta.
- `raman-fitting` (`raman-before-after.out`): nenhuma das 10 tinha os dois picos certos e os perdeu depois. As duas que
  tinham os dois picos só leram o arquivo de novo.

A queda é da amostra, não do lembrete. Ele também não ajuda nas duas: quem erra a data ou o eixo dos dados confere a
resposta errada e a mantém. A H-N28 mira a primeira, no começo da execução.

### O que muda

- O #668 e o #671 (em cima dele) entram na integração como estão.
- Custo somado (regra do ciclo 22): a H-N1' soma 1,065 vezes por execução no TB e 1,005 nas internas; dentro dos
  limites.
- Conta de partida: ganho de +1,23 ponto no TB pela regra registrada, contado pela metade.
- **Chance do critério (a), exploratória** (`power-now.py`, simulação do ciclo 49, 10 repetições): com os ganhos medidos
  até aqui (+3,95 pontos no TB) contados pela metade, 0,55; inteiros, 0,78. Antes da H-N1' eram 0,39 e 0,69. A soma
  não conta os +0,46 da H-N3r, que a integração limita a projetos com testes; a conta registrada os inclui (+4,41). A
  regra de partida pede 0,50 pela ferramenta registrada.
