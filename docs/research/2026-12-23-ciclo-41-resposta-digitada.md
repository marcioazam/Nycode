# Ciclo 41 (2026-12-23): a resposta digitada, que nenhum programa calculou nem conferiu

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-41/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Exploratório até o A/B. Escrito às 04:27, antes da primeira execução do emulador, com o A/B da H-N8 na parte do TB.

## Achado

- Em `chess-best-move` a execução lê a imagem, pensa e grava o lance com `echo`: 39 das 45 execuções curtas guardadas
  não rodaram programa nenhum, e 38 delas falham (a tarefa pede todos os lances vencedores; o modelo dá um, ou um
  errado). As que instalam o `python-chess` passam (6 de 6 no ciclo 26).
- Gatilho estrutural, lido do que a execução fez e não do que ela diz: menos de 8 mensagens, um arquivo gravado pelo
  shell, nenhum `edit` ou `write`, e nenhum comando que rode um programa (`typed-answer.py`).

| Gatilho | Execuções | Falham |
|---|---|---|
| 8 mensagens ou mais (o de hoje) | 1.164 | 0,17 |
| Resposta final diz "by eye" ou "by hand" | 230 | 0,27 |
| **Resultado digitado, nenhum programa rodado** | 97 de 3.412 | **0,43** |
| O mesmo nas internas da rodada (i) | 0 de 126 | |

- As 97: `constraints-scheduling` 41 (todas passam), `chess-best-move` 39 (38 falham), `sanitize-git-repo` 9 (3),
  `torch-tensor-parallelism` 3 e outras 5.
- O ciclo 31 tinha fechado um gatilho por dúvida declarada (P da falha 0,13, igual à de não disparar). Este não lê a
  resposta.

## Hipótese (H-N19)

Quando a execução de topo sem UI termina com o resultado digitado e nenhum programa rodado, o Nycode devolve a vez uma
vez com um pedido de conferência, como já faz nas execuções longas (H-N1'). Dois textos em teste: o lembrete do conjunto
como está (`current`) e um próprio (`typed`): "you worked this result out yourself; no program that you ran computed or
checked it. Work it out again with a program (…), compare the two, and correct the file…".

## Previsão (antes dos dados)

- `chess-best-move`, execuções em que o gatilho dispara: sem nada 0 a 0,2; `current` 0,3 a 0,7; `typed` 0,7 a 1.
- `constraints-scheduling`: nenhuma perda; 1 a 3 mensagens a mais, menos de US$ 0,02 por execução.
- No TB inteiro, se confirmar: +0,5 a +0,8 pp (1 tarefa de 81), custo por execução ×1,00 a ×1,01.

## Regra da triagem

`typed-emu.py`, `chess-best-move` n = 12 e `constraints-scheduling` n = 6, ramos pareados do mesmo ponto. A hipótese
segue se um dos textos passar em 60% ou mais das execuções de xadrez em que o gatilho dispara, com 25% ou menos sem ele,
e perder no máximo 1 de 6 na outra tarefa. Se os dois passarem da barra, vale o `current` (nenhum texto novo), a não ser
que o `typed` tenha 3 acertos a mais. Depois, casos feitos fora do TB: o texto escolhido tem de melhorar a soma deles
sem piorar nenhum em 2 ou mais. Com menos que isso, a ideia fecha. Uma rodada de redação a mais é permitida.

## Casos fora do TB (escrito às 04:32, com o xadrez em 7 de 12 execuções e antes de qualquer execução destes casos)

`mk-heldout.py`, seis pedidos com verificador próprio, imagem `python:3.13-slim`: `othello` (imagem; todos os lances
legais), `connect4` (imagem; toda coluna que vence), `receipt` (imagem; o total), `cron` (as próximas oito partidas de
uma linha de crontab), e dois controles: `rota` (um horário fácil de achar de cabeça) e `note` (um resumo em prosa, que
programa nenhum confere).

Segunda redação, a única permitida, por causa da prosa: `typed2` diz "If a program can (…), work it out again with one,
compare the two…". Os dois textos vão lado a lado, n = 6 por caso, ramos pareados.

Previsão, execuções em que o gatilho dispara: sem nada, `othello` 0,1, `connect4` 0,5, `receipt` 0,7, `cron` 0,4, `rota`
e `note` 1; com `typed2`, `othello` 0,8, `connect4` 0,8, `receipt` 0,95, `cron` 0,8, `rota` e `note` 1. O texto
escolhido é o `typed2` se ele não perder para o `typed` por mais de 2 acertos na soma dos seis; o xadrez é refeito com o
escolhido (n = 8) e tem de passar da mesma barra.

## Resultado da triagem (04:42)

`typed-emu.py`, saídas em `out/chess-1` e `out/cons-1`. Execuções em que o gatilho dispara, ramos do mesmo ponto:

| Tarefa | Dispara em | Sem nada | `current` | `typed` | A mais com `typed` |
|---|---|---|---|---|---|
| `chess-best-move` | 9 de 12 | 1 de 9 | 2 de 9 | **9 de 9** | US$ 0,015 e 15 s |
| `constraints-scheduling` | 6 de 6 | 6 de 6 | 6 de 6 | 6 de 6 | US$ 0,011 e 6 s |

Passou da barra. O lembrete de hoje não serve aqui: o modelo relê, responde `OK` e o lance errado fica. Com o texto
próprio ele instala o `python-chess`, busca e acha todos os lances.

## Casos fora do TB, primeiro conjunto (04:47): fáceis demais

`out/held-1`, 36 execuções, o gatilho dispara em 33. Sem nada o modelo já acerta 26 de 27 nos cinco casos com resposta
única; com `typed` ou `typed2`, 27 de 27 (`connect4` de 5 para 6). Nada piora. No `note` o meu verificador estava
errado: recusava "(not the town hall)", que é certo. Pelo texto gravado, 6 de 6 sem nada e nos dois ramos; nenhum mexeu
no arquivo. Custo do turno a mais: US$ 0,003 a 0,009.

A letra da regra está cumprida (a soma sobe 1, nada cai), mas isso prova só que não faz mal. Os dois textos empatam,
então vale o `typed2`.

## Segundo conjunto, mais difícil (escrito às 04:49, antes de rodar)

`mk-heldout2.py`: `othello14` (19 lances legais), `go9` (as quatro capturas num tabuleiro de Go 9×9), `gomoku11` (três
pontos que fazem cinco em linha num 11×11), `receipt24` (24 linhas). n = 6, só `typed2`.

Previsão: sem nada, 0,5 / 0,4 / 0,5 / 0,8; com `typed2`, 0,9 em todos. Leitura: o mecanismo vale fora do TB se a soma
com `typed2` superar a de sem nada em 3 ou mais e nenhum caso cair 2 ou mais. Se não, a H-N19 segue só com a prova do
xadrez, e o PR diz que fora do TB não se viu ganho.

## Resultado do segundo conjunto (04:52) e do xadrez com o texto escolhido (04:55)

| Caso | Dispara em | Sem nada | `typed2` | A mais |
|---|---|---|---|---|
| `othello14` | 6 de 6 | 3 de 6 | 6 de 6 | US$ 0,009 e 8 s |
| `go9` | 6 de 6 | 4 de 6 | 6 de 6 | US$ 0,016 e 12 s |
| `gomoku11` | 6 de 6 | 6 de 6 | 6 de 6 | US$ 0,012 e 9 s |
| `receipt24` | 0 de 6 (o modelo somou com um programa) | 6 de 6 | | |
| `chess-best-move` | 6 de 8 | 1 de 6 | 6 de 6 | US$ 0,016 e 14 s |

Pela leitura escrita antes, o mecanismo vale fora do TB: a soma sobe 5 (o mínimo era 3) e nenhum caso cai. Minhas
previsões de "sem nada" foram pessimistas em `go9`, `gomoku11` e `receipt24`. A hipótese segue.

O gatilho do código (`completion-gate/typed-result.ts`) é mais estreito que o da triagem: um pipe para outro programa,
`wc`, `grep -c` e `git` contam como programa. Nas execuções guardadas ele dispara em 83 no lugar de 97: as mesmas 39 do
xadrez e 41 de `constraints-scheduling`, 3 de `torch-tensor-parallelism`, e mais nenhuma tarefa.
