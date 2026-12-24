# Ciclo 49: por que a rodada final demora, e quanto dá para cortar (2026-12-23)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-49/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

O dono perguntou às 18:13 por que a rodada final levaria 82 h e pediu o máximo de paralelismo. Nenhuma chamada paga neste ciclo: tudo sai das execuções guardadas da rodada (i).

## Para onde vai o tempo

- Uma repetição das 81 tarefas nos três braços tem 15 h de agente trabalhando. Em 6 vagas daria 2,5 h; na rodada (i) levou 4,7 h (`where-time-goes.out`, `phases.out`).
- **Instalação do agente em cada contêiner: 30% do tempo das vagas.** O Claude Code leva 258 s na mediana (135 a 415 do percentil 10 ao 90), o Pi 27 s e o Nycode 14 s (`cc-setup.out`).
  Esse tempo não entra na parede que o critério compara, só no calendário.
- **Vagas paradas: 35% do tempo com menos de 6 execuções** (média de 4,86). O agendador fecha lotes e espera o mais longo de cada um: um lote por repetição na primeira, lotes de 15
  tarefas da segunda em diante.
- A conta do bench tem uma cota por semana de uns US$ 450 a 510 de tabela. A rodada de 16 repetições custaria mais do que sobra: seriam 4 dias parados.
- **E uma janela de 5 horas de ~US$ 74** (`quota-log-2312.tsv`, 17:30 a 19:30: US$ 17,7 gastaram 0,24 dela). A rodada nova custa ~US$ 380: numa conta só leva pelo menos 5 janelas, ~26 h, por mais
  vagas que haja. Com uma conta para o TB e outra para as internas, volta a ser o das vagas: 20 a 23 h.

## O que foi medido

| desenho do TB (10 repetições) | horas (`tails.out`) |
|---|---|
| 6 vagas, lotes de 15 (como na rodada (i)) | 48 |
| 12 vagas, lotes de 15 | 36 |
| 12 vagas, um lote por repetição | 22 |
| 12 vagas, uma fila só | 20 |

Dobrar as vagas sem mexer nos lotes renderia pouco. Com cada execução 15% mais lenta, a última linha vira 23 h.

- **As 6 vagas usam pouco:** menos de 1 GB de memória e uns 4,5 núcleos somados, às 18:17 de 23/12, no meio de um A/B. A máquina tem 24 threads, e a fatia dos contêineres tem o mesmo peso
  que a do usuário.
- **Repetir mais só as tarefas em dúvida rende pouco.** Em 48 das 81 tarefas as 12 execuções da rodada (i) concordam, mas elas não são certas: em 12 delas, 11 de 352 execuções posteriores
  falharam (`sure-check.out`). Com o mesmo dinheiro, 8 e 16 repetições (com o Pi em 4) rendem de 0,01 a 0,08 a mais no TB que 10 iguais para todas, conforme o ganho verdadeiro (`alloc-power-2.out`). Ficou de fora: as ferramentas do veredito pedem o mesmo k em todas as tarefas.
- **Menos repetições custam chance:** com os ganhos medidos até aqui, contados pela metade, o critério (a) passa em 0,44 das rodadas simuladas com 16 repetições e em 0,39 com 10; se a fila de
  A/Bs confirmar os ganhos previstos, 0,67 e 0,61 (`speed-cost.out`). Com 4 repetições e as internas em 3, 0,27 e 0,39.
- **O pass^k do (b) não piora com 10.** Ele pede todas as repetições certas em cada tarefa. A chance simulada de passar contra os dois é de 0,55 a 0,59 com 4 repetições e 0,60 com 10, com os
  ganhos medidos contados pela metade; com eles inteiros, 0,75 a 0,77 e 0,80 a 0,83 (`passk-power.out`).
- **Internas:** uma repetição tem 1,1 h de execuções e custa US$ 10,14, dos quais US$ 6,10 são da s8 (`int-time.out`). Com 20 repetições (3 na s8) são ~12 h de execuções, ~4 h em 3 vagas:
  cabem ao lado do TB.
- **Os três A/Bs do TB na fila:** 6,5 h um depois do outro com 6 vagas (`pack-ab.out`); com 10 e 8 vagas na H-N9 e na H-N15, ~5 h.

## O que mudou

1. Rodada final: 10 repetições, 12 contêineres, uma fila por onda, duas ondas, internas ao lado (`round-ii-prereg-amend-speed.draft.md`). O calendário vai de ~82 h para 20 a 23 h com duas contas, ou ~26 h com uma.
2. `BENCH_ONE_BATCH` no agendador do bench, com teste: até aqui era um remendo local dos A/Bs.
3. H-N9 e H-N15 com mais vagas, antes de qualquer dado delas.
4. O portão da cota passou a olhar também a janela de 5 h e a esperar durante uma queda da API, em vez de seguir sem resposta.

5. A medida de partida e memória (critério (c)) ganhou a regra de máquina dividida: pedia carga abaixo de 4, e nenhuma das 364 leituras de 23/12 (00:26 a 12:38) chegou lá.

## Um defeito do gate, achado no caminho

O gate da H-N25 reprovou por cobertura (68% do diff) com os 15.176 testes verdes. O `docs/MEMORY.md` já descrevia o sintoma desde 17/12, sem a causa. A bissecção por pasta e depois por
arquivo (`cov-bisect.sh`, `cov-bisect-files.sh`, `cov-bisect.out`) achou um teste só: `tool-renderer-examples.test.ts` carrega duas extensões de exemplo sem registrar o módulo do pacote, e
o jiti avalia `src/` inteiro de novo no mesmo processo. O V8 dá às duas cópias a mesma URL. Com o registro que os pontos de entrada já fazem, as linhas voltam a 100% e o teste cai de ~10 s
para 34 ms.

## O que não foi medido

- Uma rodada inteira com 12 vagas. Os A/Bs desta noite, com 10 e 8, dão a primeira medida do ritmo.
- Se instalar o Claude Code a partir de uma cópia local seria mais rápido. Mudaria a rede da preparação do contêiner, e a regra do goal proíbe mexer na rede.
