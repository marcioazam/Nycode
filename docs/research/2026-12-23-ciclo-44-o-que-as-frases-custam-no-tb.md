# Ciclo 44: as frases adotadas pioram alguma tarefa do TB?

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-44/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Escrito em 2026-12-23 às 10:32, antes da primeira execução. Exploratório: não decide adoção.

## O que motivou

- `configure-git-webserver` ficou abaixo no braço tratado dos dois A/Bs que mudam o primeiro pedido: H-N8, 4 contra 6 de
  8; H-N3r, 4 contra 6 de 8. Somados, 8 contra 12 de 16 (p unilateral ~0,14). É uma tarefa entre 11 e 17 olhadas, então
  pode ser só a que saiu pior.
- Há um mecanismo plausível: o ciclo 26 viu 0 de 7 aprovações quando a execução testa o próprio servidor e depois limpa
  o repositório que o verificador usa. As duas mudanças fazem o modelo testar mais.
- Taxa guardada do Nycode: 35 de 46. Um terço de tarefa perdida são ~0,4 ponto do TB.

## Medida

- Emulador (`../cycle43/ask-emu.py --tb`), imagem e verificador oficiais, só essa tarefa, 16 por braço, intercalados:
  `none` (o `main`), `h8` (a frase da H-N8) e `h8r` (ela e a regra da H-N3r, o que a rodada (ii) vai rodar). 48
  execuções, ~US$ 1,6.
- **Previsão:** `none` 11 a 13, `h8` 9 a 12, `h8r` 9 a 12.
- **Regra:** há dano se `h8r` passar em 4 ou mais a menos que `none`. Aí leio as falhas das três e procuro uma causa
  geral, com hipótese própria. Com menos de 4 a menos, é ruído e o assunto fecha.

### Resultado (11:17, US$ 1,6): sem dano; fecha

| 16 por braço | `none` | `h8` | `h8r` |
|---|---|---|---|
| aprovações | 6 | 9 | 5 |
| US$ por execução | 0,0312 | 0,0359 | 0,0355 |
| tempo mediano | 200 s | 200 s | 200 s |

- **Pela regra, é ruído:** `h8r` passou em 1 a menos que `none`, e a regra pedia 4. Os três ficaram abaixo da previsão;
  a taxa no emulador é menor que a do produto (0,42 contra 0,76 nas guardadas), igual para os braços.

## A parede do (b) com as quatro adotadas (10:36; `wall-four.out`, informação, não decide)

- Razão da parede, tratado sobre controle, média geométrica das tarefas da parte do TB, com reamostragem das execuções
  dentro de cada tarefa: H-N8 1,027 (IC90 0,953 a 1,097), H-N3r 1,058 (0,957 a 1,154). As duas incluem 1; duas tarefas
  longas puxam a da H-N3r (`largest-eigenval` 2,32, `llm-inference-batching-scheduler` 0,41).
- Levadas ao pé da letra para todas as tarefas da rodada (i), junto com a H-N10 e a H-N13:

  | leitura do (b) | sem as adotadas, CC / Pi | com elas, CC / Pi |
  |---|---|---|
  | registrada | 0,668 / 0,330 | 0,293 / 0,109 |
  | B1 e B3b | 0,848 / 0,857 | 0,463 / 0,462 |
  | B1, B3b e C1 | 0,986 / 0,986 | 0,842 / 0,850 |

- O que é seguro dizer: as adotadas podem ter deixado o Nycode até uns 8% mais lento, e o dado não separa isso de zero.
  Com B1 e B3b sozinhas a parede deixa de ser provável; a C1 passa de folga a necessidade.
- **Leitura melhor, pelo trabalho do modelo (10:49, `work-ratio.py`), que tem menos ruído que o relógio:** segundos de
  modelo estimados (chamadas e tokens de saída), tratado sobre controle: H-N8 0,976 (IC90 0,905 a 1,046); H-N3r 1,079
  (1,023 a 1,137). Na H-N3r o excesso é de uma tarefa com cauda longa (`largest-eigenval`, ×2,09) e das de conserto
  (`fix-ocaml-gc` ×1,15, `db-wal-recovery` ×1,21), onde escrever o teste é o que a regra pede; nas outras 11 a razão
  fica em torno de 1,0. Como o TB tem poucas tarefas de conserto, as duas frases somam ~1% de trabalho no conjunto, não
  os 8% da projeção ao pé da letra.
- Do lado da folga: a H-N11 (turnos perdidos) e a H-N9 (cota de CPU) devem cortar tempo; a H-N12 cortaria ~1,5% e espera
  o item 8.

## Lido e fechado no caminho (10:47)

- **Teste com o usuário errado em `configure-git-webserver`** (`given-commands.py`): nas 44 execuções guardadas com
  transcrição, as 12 que testaram o push como o usuário do pedido passaram; das 32 que testaram como outro, 16 falharam.
  O arquivo que o próprio teste deixa faz o verificador passar mesmo com o push quebrado, e a limpeza tira essa sorte.
  Ideia geral (rodar os comandos do pedido como escritos): só 13 tarefas do TB dão um comando, e a diferença dentro da
  tarefa é 0,0 ponto. Não vira hipótese.
- **Tarefas curtas mais lentas que o Pi** (`short-wall.py`): em 42 tarefas de até 45 s, +1,9 s (10%) com os mesmos
  tokens de saída (1,015), as mesmas chamadas (1,046) e o mesmo tempo de ferramenta: ~0,3 s por chamada. O ciclo 30 já
  tinha procurado: num teste controlado com os quatro clientes a diferença sumiu (+8 ms [−96; +74]), e só a marca
  `strict` custa (0,2 s na primeira mensagem, 0,08 s nas outras). Nada novo a fazer além da H-N12.
- **`polyglot-c-py` (35 de 46), relido:** não é o programa compilado que fica (o verificador aceita). A imagem não tem
  `python3`; a execução tenta uma vez, não acha e entrega um arquivo que o Python não lê. É o caso já fechado no ciclo
  42 ("o programa pedido nunca rodou", teto de 0,38 ponto). As duas frases adotadas já o empurram para cima (15 de 16
  contra 12 de 16 nos dois A/Bs), e a linha da H-N11 ("Not on PATH at start: python3") ataca a mesma causa. Nada novo a
  abrir.
- **Onde estão os pontos que faltam no TB** (execuções guardadas do braço `nycode`, 81 tarefas): 17,3 pontos perdidos ao
  todo; 11,4 já têm uma mudança adotada ou na fila; os 5,9 sem dono se espalham por umas 25 tarefas, fora as de
  segurança nenhuma com mais de 0,37 ponto (`large-scale-text-editing`, `configure-git-webserver`, `query-optimize`,
  `sam-cell-seg`, `dna-assembly`, `compile-compcert`, `torch-pipeline-parallelism`). Os ciclos 16 e 27 já procuraram
  causa comum entre elas e não acharam.

## O que falta para a regra de partida dizer GO (11:33; exploratório)

- Internas, com 20 repetições e sem a checagem por suíte, lidas pela regra de partida (percentil 10 das contagens da
  conferência, k 30 nos alvos; `int-check.out`): 0,48 com 17, 28 e 28 de 30; 0,61 com 20, 29 e 29; 0,69 com 20, 30 e 30.
- TB: +2,72 pontos medidos até aqui (H-N10, H-N13, H-N19), que a regra conta pela metade.
- O produto precisa de 0,50. Com as internas em ~0,65, o TB tem de chegar a ~0,77 pela metade do ganho, isto é, perto de
  +4,7 pontos medidos: faltam ~2 pontos, que a H-N1' (+0,8 a +1,7), a H-N9 (+0,85) e a H-N15 (+0,5) podem dar juntas.
  Nenhuma das três é dispensável.
- A metade no TB fica como está (decidido às 02:15, antes destes resultados). Se ela sozinha impedir a partida depois da
  fila, levo os dois números ao dono, o da regra e o valor de face, em vez de mudar a regra depois de ver os dados.
- **`large-scale-text-editing` (38 de 46), lido:** as 8 falhas são de forma, não de resultado: em 6 o script não chama
  as três macros do jeito literal que o pedido lista, em 2 falta o `:wq`. A frase da H-N8 já pede uma asserção por
  regra; nos dois A/Bs a tarefa ficou em 14 de 16 contra 14 de 16. Sem mecanismo de harness.
