# Ciclo 47: o programa que vai rodar em outras entradas, com um exemplo só (2026-12-23)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-47/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## De onde vem

`video-processing` passa em 12 de 46 execuções guardadas do Nycode e em 17 de 32 dos A/Bs deste goal (2 de 4 no Claude
Code, 1 de 4 no Pi). O pedido dá um vídeo de exemplo e diz que haverá outros. Das 34 falhas guardadas, 27 acertam o
exemplo e erram só o vídeo que o agente não tem, quase sempre por muito. As respostas finais dizem por quê: "I only had
the one video, so I haven't tested it on any others", "the thresholds are tuned on this one video". O modelo sabe que a
regra pode não valer e entrega assim mesmo.

O mesmo traço está em `sam-cell-seg` (36 de 42; "hidden test set"), `reshard-c4-data`, `regex-chess` e
`merge-diff-arc-agi-task`, que já passam quase sempre. Fora do bench é um pedido comum: "segue um exemplo; vou rodar nos
outros".

## O que a literatura diz

- PGS (arXiv 2506.18315): conferir propriedades em entradas geradas dá 23,1% a 37,3% a mais de acerto, relativo, que
  testes escritos pelo próprio modelo.
- Luu, "How well do agents use test/verification techniques?" (danluu.com/agentic-testing, 26 condições, 80 execuções
  cada): citar o nome da técnica não basta; os agentes seguem o rótulo e geram entradas que caem todas no mesmo caminho.
  O texto que o autor escreveu pede entradas que explorem estados diferentes. Daí a frase dizer o que variar.
- arXiv 2612.33596: um teste escrito pelo modelo que falha costuma estar errado; então a frase pede cópias mudadas do
  exemplo, em que a resposta certa se conhece pela mudança, e não casos inventados do zero.
- Lunox (230 execuções): com pedido solto, testes do próprio agente não mudam nada (30 de 105 nos dois), porque teste e
  código vêm da mesma leitura. É o risco desta ideia.

## H-N29 (escrita às 15:28, antes de qualquer execução)

Quando o pedido manda escrever um programa e diz que ele vai rodar em outras entradas, a conferência da H-N8 ganha uma
frase: faça cópias do exemplo mudadas em cada jeito que o pedido permite, rode o programa em todas e corrija a regra que
só serve ao exemplo. Duas redações: `oth1` (com a lista do que mudar) e `oth2` (sem a lista).

**Casos de fora do bench** (`mk-other-heldout.py`): cinco programas (viagem de elevador num acelerômetro, eixos numa
fita de pressão, gastos num extrato em texto, colônias numa placa, pedido mais lento num log), cada um com um exemplo e
8 entradas escondidas. Nota de uma execução: parte das 8 com a resposta certa. Um programa feito só para o exemplo erra
de 3 a 5 das 8; um feito a partir do que o pedido diz acerta as 8.

- **Calibração:** `h8`, 3 execuções por caso. O caso em que a nota média passar de 0,97 sai ou fica mais difícil uma
  vez, antes de qualquer execução com as frases novas.
- **Triagem:** `h8`, `oth1`, `oth2`, 6 execuções por caso e braço. Previsão: `h8` 0,75 (0,60 a 0,90), `oth1` 0,87 (0,78
  a 0,95), `oth2` igual a `oth1` ±0,04; custo 1,3 a 1,8 vez.
- **Regra:** segue a frase com nota média maior em 0,08 ou mais, P(> 0) ≥ 0,90 pelo bootstrap das execuções em cada
  caso, custo ≤ 1,8 vez e nenhum caso pior em mais de 0,05. Empate entre as duas: a mais curta.
- **Depois, no TB:** `video-processing`, 12 por braço; segue com 4 ou mais acertos a mais em 12. Guardas: `sam-cell-seg`
  e `regex-chess`, 4 por braço, no máximo uma perda.

### Calibração (15:31)

`h8`, 3 execuções por caso: `lift` 0,54, `plate` 0,75, `strip` 0,96, `statement` 0,96, `slowest` 1,00. O `slowest` sai
pela regra. `strip` e `statement` ficam, mas só podem mostrar dano. Os dois com espaço leem um sensor e escolhem um
limiar; ler texto o modelo já faz bem. Três casos novos desse tipo (`mk-other-heldout2.py`, escritos antes de qualquer
execução deles): bipes numa gravação, passos num acelerômetro, folha de respostas digitalizada. Mesma calibração.

**Emenda das 15:33, antes de qualquer execução com uma frase nova:** entra uma terceira redação, `oth3`, que diz também
de que é feita a regra que só serve ao exemplo (um número ajustado nele) e pede para tirar cada limite da própria
entrada. A triagem fica com quatro braços (`h8`, `oth1`, `oth2`, `oth3`), 6 execuções por caso, nos cinco casos de
sensor mais `strip` e `statement` como guardas de dano. Previsão para `oth3`: 0,02 a 0,06 acima da `oth1`. A regra é a
mesma; a média é a dos cinco casos de sensor, e a dos dois guardas não pode cair mais de 0,05.

Casos novos, `h8`, 3 execuções cada: `beeps` 0,58, `steps` 0,58, `marks` 0,71. Os cinco casos de sensor têm espaço
(média 0,63).

### Lido e fechado no caminho: `raman-fitting` (15:43)

A tarefa vale 0,95 ponto do TB na versão atual (10 de 44). Reli as respostas finais de 28 das 32 execuções dos A/Bs da
H-N8 e da H-N3r. Há duas causas, e só uma é do agente:

- 17 não acham a escala do eixo (o arquivo guarda 10⁷ dividido pelo deslocamento) e entregam o ajuste nas unidades do
  arquivo, ou com outra conversão, com aviso;
- 11 acham a escala, e dessas só 4 passam. As outras erram a tolerância pela janela que escolheram para o ajuste (±150 e
  ±250 em vez de ±100 e ±150, por exemplo), que o pedido não diz.

Teto de uma regra geral ("um valor que contradiz o que se sabe quer dizer que a leitura da entrada está errada"): uns
0,36 de taxa (4 em 11), 0,2 ponto, com um efeito que nunca vi no emulador (H-N26). Não abro hipótese.

**Desempate entre `oth2` e `oth3` (escrito às 15:52, com 128 de 168 e as duas passando):** a `oth2` tem 61 tokens e a
`oth3` 111. Fica a `oth2`, a não ser que a `oth3` seja melhor por 0,05 ou mais na média dos casos de sensor, com P ≥
0,90 e sem perder nos guardas.

### Resultado da triagem de fora do bench (15:56, 168 execuções, US$ 6,4)

| nota média (8 entradas) | `h8` | `oth1` | `oth2` | `oth3` |
|---|---|---|---|---|
| viagem do elevador | 0,60 | 0,79 | 0,75 | 0,71 |
| colônias na placa | 0,79 | 0,96 | 0,92 | 1,00 |
| bipes na gravação | 0,60 | 0,69 | 0,71 | 0,88 |
| passos | 0,63 | 0,60 | 0,65 | 0,58 |
| folha de respostas | 0,75 | 0,83 | 0,88 | 0,79 |
| guardas (eixos, extrato) | 0,93 | 0,94 | 0,95 | 0,90 |
| diferença nos cinco casos (percentis 10 e 90) | | +0,100 (0,054; 0,142) | **+0,104 (0,058; 0,150)** | +0,117 (0,071; 0,163) |
| P(> 0) | | 0,999 | 0,998 | 0,999 |
| custo | 1 | 1,37 | 1,32 | 1,37 |

As três passam. Pelo desempate fica a **`oth2`**, a mais curta: a `oth3` está só 0,013 acima e perde nos guardas. O
ganho é menor que o previsto (0,12), e "tudo certo nas 8", que é o que um verificador do TB pede, vai de 2 para 8 de 30.

**A soma com a H-N25 (escrita às 15:56, antes de rodar):** num repositório sem testes o pedido levaria a frase da H-N25.
`ft4` contra `ft4o`, 4 por braço nos cinco casos de sensor. Previsão: `ft4` 0,60 a 0,75, `ft4o` 0,70 a 0,80. Regra:
`ft4o` não pode ficar mais de 0,05 abaixo da `oth2` (0,779); senão esses pedidos ficam com a frase da H-N8.

### A `oth2` no TB: não passa, e o motivo (16:01)

`video-processing`, 12 por braço: `h8` 4, `oth2` 7. A regra pedia 4 a mais; foram 3, a 1,40 vez o custo. **Não segue.**

Lendo as chamadas, nenhuma das 12 execuções com a `oth2` fez uma cópia do vídeo: a frase estava no pedido, e o modelo
escreveu o programa, rodou no exemplo e terminou. Os 3 a mais são ruído, ou no máximo uma escolha mais cuidadosa. Nos
casos de fora, a mesma contagem dá cópias em cerca de metade das execuções com a frase (17 de 42, contra 8 de 42 sem
ela). É o que os ciclos 34, 37 e 38 já tinham visto: uma regra no prompt é seguida às vezes; uma mensagem do usuário no
fim, quase sempre. A H-N19, adotada, age por esse canal.

**H-N29 pelo outro canal (escrita às 16:02, antes de rodar):** com o traço no pedido, o Nycode manda uma vez, quando a
execução ia terminar, a mensagem `last`: o programa vai rodar em outras entradas; faça pelo menos cinco cópias do
exemplo, cada uma mudada num jeito que o pedido permite, rode em cada uma, confira o resultado contra o que a mudança
devia fazer e corrija a regra que só serve ao exemplo. O fim da mensagem é o da H-N19 (responder só `OK` se nada mudou).
Medida pareada (`last-emu.py`): a mesma execução com a frase da H-N8, lida antes e depois da mensagem.

- Casos de fora: os cinco de sensor, 4 pares cada. Previsão: antes 0,65 a 0,70, depois 0,82 a 0,90. Regra: +0,08 ou
  mais, P(> 0) ≥ 0,90, nenhum caso pior em mais de 0,05.
- TB: `video-processing`, 12 pares. Previsão: antes 3 a 6, depois 7 a 10. Regra: 3 ou mais a mais, no máximo 1 perdida,
  e cópias rodadas em 9 ou mais das 12.
- Se passar, a H-N29 sai do prompt (a `oth2` não entra no código) e vai para o `completion-gate`, em cima da #671.

### Resultado (16:11): fora do bench funciona, no TB não. A H-N29 fecha

| nota média, pares | antes | depois da mensagem |
|---|---|---|
| viagem do elevador (4) | 0,66 | 0,81 |
| colônias na placa (4) | 0,75 | 1,00 |
| bipes na gravação (4) | 0,59 | 0,63 |
| passos (4) | 0,59 | 0,66 |
| folha de respostas (4) | 0,72 | 0,78 |
| média | 0,66 | 0,78: **+0,113** (percentis 10 e 90: 0,069 e 0,156; P(> 0) 0,999) |
| `video-processing`, aprovações (9) | 6 | **5** |

- Fora do bench passa na regra: 12 notas subiram, 1 caiu.
- No TB parei com 9 dos 12 pares, porque a regra (3 a mais) já não podia ser cumprida: nenhuma reprovação virou, e uma
  aprovação se perdeu. **As 9 execuções fizeram as cópias**, de 6 a 8 vídeos cada: deslocado, cortado, escuro, claro,
  com ruído, espelhado, em câmera lenta. Em 8 o programa acertou todas e nada mudou; na outra o modelo mexeu no programa
  e perdeu a aprovação. O que o vídeo escondido tem de diferente não é uma mudança do exemplo que o modelo imagine.
- **A H-N29 fecha sem A/B:** a regra do goal só adota com acerto medido no TB ou nas internas, e o alvo não mexe. O
  ganho de fora do bench fica registrado; se um dia houver onde medir, o canal é a mensagem no fim, não a frase no
  pedido (que nenhuma das 12 execuções do TB seguiu).
- Custo: a mensagem custa mais que a execução (US$ 0,045 contra 0,032).

Lição para as próximas: antes de escrever uma frase, ver no TB se o modelo faz o que ela pede. Aqui a contagem das
cópias (0 de 12) mostrou em um minuto que o 7 contra 4 não era da frase.

### Uma ideia que não abri: a conta que o pedido nomeia (15:33)

`configure-git-webserver` passa em 28 de 44 na versão atual (0,45 ponto). O pedido usa `user@server` e diz "I'll setup
login". Nas 32 execuções dos A/Bs da H-N8 e da H-N3r, as 7 que criaram a conta `user` passaram; das 25 que não criaram,
13. Uma frase "rode os comandos do pedido como a conta que ele nomeia; crie a que falta" agiria só nessa tarefa entre as
81: é regra de uma tarefa, e o goal não aceita. Com um traço mais largo (o pedido dá comandos que o usuário vai rodar)
seriam 13 tarefas de guarda, 5 a 6 h de A/B, para 0,3 ponto.
