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

### O lembrete piorou as tarefas que caíram? (exploratório, depois da decisão)

O primeiro pedido é igual nos dois braços e o lembrete só chega depois da resposta. Se ele piora uma tarefa, tem de
trocar uma resposta certa por uma errada.

- `mteb-leaderboard` (`mteb-before-after.py`, `after-reminder-b.out`): as 9 reprovadas do tratamento já tinham escrito a
  resposta errada antes de ele chegar, e nenhuma das 7 execuções que o receberam mudou a resposta.
- `raman-fitting` (`raman-before-after.out`): nenhuma das 10 tinha os dois picos certos e os perdeu depois. As duas que
  tinham os dois picos só leram o arquivo de novo.
- `gpt2-codegolf`, da guarda (2 contra 4 de 4; `replay-before-after.out`): rodei de novo, num contêiner da tarefa e sem
  nenhuma chamada paga, os comandos das quatro execuções do tratamento, com a pergunta do teste oficial antes do
  lembrete e no fim. As duas reprovadas já estavam erradas antes dele, e as duas certas continuaram certas.

A queda é da amostra, não do lembrete. Ele também não ajuda nessas três: quem erra a data ou o eixo dos dados confere a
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

## H-N25 (#672), 21:31: ADOTA

Só as 11 tarefas internas em que o pedido muda; o controle é a frase da H-N8, que já está adotada. Nenhum número daqui é
ganho sobre o `main`.

| Tarefas | Tratamento | Controle |
|---|---|---|
| `plan-people-store-v2`, o alvo (20 vezes) | 20 de 20 | 11 de 20 |
| Os três pedidos que devem virar pergunta (20 vezes) | 60 de 60 | 57 de 60 |
| As outras sete (5 vezes) | 35 de 35 | 35 de 35 |
| US$/acerto nas 11 | 1,034 | |

- É uma tarefa de 50, escolhida depois de ver os dados dela, com um texto lido nela no emulador: decisão de gate, não
  ganho geral.
- Pesa na parte interna do (a): com 13 de 20 nessa tarefa a conta de partida a contava perto de 0,5; com 20 de 20, perto
  de 0,9.
- Mediu ao lado da H-N28 (contêineres), pela emenda de antes dos dados; carga de 40 a 60, igual nos dois braços.

## H-N28 (#673), 23:35: ADOTA

As duas únicas tarefas do TB em que o pedido muda; o controle já tem as frases da H-N8 e da H-N25.

| Tarefa (20 vezes) | Tratamento | Controle | US$ por execução |
|---|---|---|---|
| `mteb-leaderboard`, o alvo | 20 de 20 | 5 de 20 | 0,079 e 0,051 |
| `sparql-university`, guarda | 18 de 20 | 20 de 20 | 0,050 e 0,054 |

- IC90 da diferença no alvo: 0,600 a 0,900. Agregado com as outras 80 tarefas constantes: +0,93 ponto; US$/acerto 0,993.
- A guarda ficou a uma aprovação do veto (−2; o veto é em −3). Com 20 execuções por braço, 18 contra 20 é compatível com
  acaso, e também com uma perda pequena: a rodada final mede.
- O pedido cresce 52 tokens só quando fixa uma data passada.
- É uma tarefa de 81, escolhida depois de ver os dados dela. Fora do bench, no emulador, três pedidos com data passada:
  20 de 20 com a frase e 9 de 20 sem (ciclo 46).
- A execução da H-N28 rodou ao lado da H-N25 pela emenda de antes dos dados, com 3 contêineres; carga de 33 no começo e
  35 no fim.

### Quanto o conjunto adotado vale, tarefa a tarefa (exploratório, não decide nada)

A soma registrada dos ganhos parte da rodada (i), que tem 4 execuções por tarefa, e guarda a sorte delas:
`mteb-leaderboard` tinha passado 3 de 4 lá, e sem a frase nova passou 15 de 44 em tudo o que foi medido. O `tb-truth.py`
refaz a conta com todas as execuções guardadas:

- **88,7%** de acerto por tarefa se cada alvo vale o braço tratado do A/B dele e cada outra tarefa junta a rodada (i)
  com os dois braços de todos os A/Bs;
- **~90,7%** se as outras tarefas ficam como na rodada (i) (os alvos somam +4,57 pontos).

A primeira conta erra para baixo: quase todas as tarefas medidas de novo eram guardas que tinham passado 4 de 4, e só
elas podiam cair. A segunda erra para cima: os alvos foram escolhidos entre as que tinham falhado. Na rodada (i) o
Nycode tinha 86,1%, o Claude Code 85,5% e o Pi 79,3%. As referências não foram medidas de novo, então a vantagem
esperada, de ~3 a ~5 pontos sobre o Claude Code, vale só como ordem de grandeza. A conta de partida continua a ser a
registrada.

## O veredito final recusaria a rodada, achado no ensaio (23:45)

Um ensaio com uma rodada inventada (as linhas da rodada (i), repetidas até 10 e 20 execuções) foi recusado: o
`g18-verdict.py` e o `crit-c-prefix.py` fixam o sha256 dos módulos do `bench` que pontuam, e o #661 mudou dois deles na
main. Nenhum critério lê o que mudou, mas a recusa valeria para qualquer checkout da rodada, depois de ~US$ 380 gastos.

- Conserto, antes de qualquer dado da rodada: o `g18-verdict-owner.py`, ainda não publicado, importa o `bench` que
  pontua do checkout da rodada (i), que ele confere (main `7423f7fe2f`, limpo). A conta de poder e os A/Bs já liam esse
  checkout. O `--wt` continua a ser o código da rodada.
- Com isso o veredito decisivo foi até o fim: `run_index` 1, todas as células, prefixo com saída 0, log e pasta de saída
  como descritos. Os números da rodada inventada não dizem nada.
- `helpers/rehearse-verdict.sh` guarda o ensaio. Ele roda de novo sobre o commit com o pré-registro publicado, antes da
  partida.

## O custo somado deixa a H-N9 fora (24/12, 08:22)

Cada adotada cabe sozinha no limite de custo; juntas podem passar da margem de US$/acerto do critério (a) contra o Pi. A
regra do ciclo 22, escrita antes de qualquer resultado, compara a lista com e sem a última:

| Lista | Custo por execução no TB | Parte do TB do (a) | US$/acerto contra o Pi |
|---|---|---|---|
| nove, sem a H-N9 | ×1,114 | 9.319 de 10.000 | 0,994 |
| dez, com a H-N9 | ×1,192 (limite simples: ×1,15) | 8.224 de 10.000 | 0,838 |

A razão, 0,88, fica abaixo do 0,90 da regra: **HOLD**. A H-N9 passou no A/B dela e fica no PR #664, fora da integração,
até haver economia que pague o custo dela (a H-N11, por exemplo) ou uma decisão do dono. O acerto somado sem ela é
menor: +3,12 pontos com o crédito da regra, contra +3,68.

## H-N15 (#669), 24/12 01:38: ADOTA

`install-windows-3.11`, 12 vezes por braço, a única tarefa do A/B.

| Braço | Aprovações | US$ por execução | Mediana de parede | Limite de tempo |
|---|---|---|---|---|
| Tratamento | 10 de 12 | 0,286 | 1.173 s | 1 |
| Controle | 0 de 12 | 0,322 | 1.378 s | 2 |

- IC90 da diferença: 0,667 a 1,000. No agregado com as outras 80 constantes: +1,03 ponto e US$/acerto 0,983.
- O mecanismo apareceu como previsto: nas 12 execuções tratadas o último QEMU subiu com o caminho inteiro; no controle,
  em nenhuma. O lembrete saiu em 9 das 12 (7 aprovadas); nas outras 3 o modelo já tinha usado o caminho inteiro.
- Na rodada (i) o Nycode tinha passado 1 de 4 na tarefa.

## H-N9 (#664), 24/12 04:04: ADOTA

| Tarefa | Tratamento | Controle | US$ por execução | Limite de tempo |
|---|---|---|---|---|
| `extract-moves-from-video`, alvo | 9 de 10 | 4 de 10 | 0,915 e 0,458 | 1 e 6 |
| `feal-linear-cryptanalysis`, alvo | 9 de 10 | 5 de 10 | 0,146 e 0,112 | 1 e 5 |
| seis de guarda | 58 de 60 | 60 de 60 | 0,049 e 0,052 | |

- As duas perdas da guarda são da `largest-eigenval` (8 de 10); o veto era em −4.
- O mecanismo: `nproc` mostrou 1 nas 12 execuções tratadas que o leram, e 24 nas 13 do controle.
- O custo sobe porque uma execução cortada pelo limite de tempo é barata e errada: agora ela vai até o fim. US$/acerto
  do agregado 1,056; por execução, 1,070.
- As cargas foram diferentes entre os dois últimos A/Bs e os anteriores: a máquina ficou quase livre depois de 01:30
  (carga 2 a 4).
