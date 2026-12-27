## Emenda do pré-registro da rodada (ii): 10 repetições, 12 contêineres e as duas partes juntas (RASCUNHO, 2026-12-23 18:50)

<!-- Rascunho em goal18-tools/round-ii-prereg-amend-speed.draft.md. Toma o lugar da emenda da grade até 16 (amend-k, 17:41), que não entra. Escrito antes de qualquer dado da rodada (ii).
Revisão 1: bg-9377848d (1 bloqueador, 5 maiores), corrigida às 19:20; re-checagem pendente. -->

- Motivo: o dono, em 2026-12-23 às 18:13: "Pq rodadafinal demora tanto? nao tem como isso e o resto ser mais rapido? utilize o maximo de subagents e paralelize ao maximo". A rodada
  desenhada às 17:41 levaria uns 9 dias, contando a espera pela cota da conta.
- O que muda, igual nos três braços:
  - **k do TB: 10, fixo.** O k é um dos da grade registrada, {4, 6, 8, 10, 12}, mas quem escolhe é o prazo, e não a regra do menor k perto do melhor. O resto da regra de partida fica: a
    ferramenta de poder roda só com k = 10, e a rodada só parte com P((a)) >= 0,50.
  - **12 contêineres ao mesmo tempo** no TB, em vez de 6.
  - **Uma fila só por onda** (`BENCH_ONE_BATCH`, `--no-early-stop`): as mesmas execuções, na mesma ordem sorteada, sem esperar o fim de cada lote de 15 tarefas. São duas ondas, até a 5ª e até
    a 10ª repetição.
  - **As internas rodam ao lado do TB** desde o primeiro minuto, 3 agentes por vez, em vez de entre as ondas. As duas partes são uma rodada só; nenhum outro bench roda com ela.
  - **Token de longa duração** do login por assinatura (é o de todas as medições desde 2026-12-19): nenhuma onda espera renovação, e sem ele a rodada recusa começar.
  - **Contas:** uma para a rodada inteira, ou uma para o TB e outra para as internas, como o dono indicar (`owner-answer.json`). Os três braços de cada parte
    rodam sempre na mesma, porque a comparação é dentro de cada parte. Uma conta nova precisa ter o limite da de hoje (Max 5x) ou maior.
- O que custa em chance (`research/cycle49/speed-cost.out`, exploratório, ganhos dos A/Bs pela metade, como a ferramenta conta):

  | desenho | TB, ganhos medidos até 23/12 | (a) inteiro | TB, se a fila confirmar | (a) inteiro |
  |---|---|---|---|---|
  | k 16 | 0,52 a 0,57 | 0,44 | 0,83 a 0,84 | 0,67 |
  | k 10 | 0,47 a 0,52 | 0,39 | 0,76 a 0,77 | 0,61 |

  Dar mais repetições só às tarefas em dúvida (8 nas 48 em que a rodada (i) concorda, 16 nas outras, com o Pi em 4) custa o mesmo e rende de 0,01 a 0,08 a mais no TB, conforme o ganho
  verdadeiro (`research/cycle49/alloc-power-2.out`, 1.000 rodadas simuladas por conta). Ficou de fora: as ferramentas do veredito pedem o mesmo k em todas as tarefas do TB, e trocá-las a
  horas da rodada é um risco maior que esse ganho.
  O pass^k do (b), que pede todas as repetições certas em cada tarefa, não piora com 10 em vez de 4: a chance simulada de passar contra os dois vai de 0,55 a 0,59 para 0,60, com os ganhos pela
  metade (`research/cycle49/passk-power.out`).
- O que rende em tempo (`research/cycle49/tails.out`, com as durações da rodada (i)): em duas ondas de 5 repetições, uma fila cada, o TB leva 20 h com 12 contêineres; com os lotes de 15, 36 h; com 6
  contêineres e lotes de 15, 48 h. Se cada execução ficar 15% mais lenta, 23 h. As internas (~12 h de execuções, 3 por vez) cabem dentro da primeira onda. Quando a janela da conta acaba no
  meio de uma célula de 20 repetições do S1, a passada seguinte roda a célula inteira de novo e guarda só as que faltavam: uns US$ 0,70 no pior caso.
- O que pode dar errado, e como se vê:
  - Mais contêineres disputam o processador: 12 no lugar de 6, mais 3 agentes das internas na fatia de prioridade. Os três braços disputam igual, porque cada tarefa roda os três seguidos.
    O que pode mudar é o tamanho da perda: uma tarefa que hoje acaba perto do prazo pode estourá-lo. Isso pesa no acerto, no US$/acerto e, mais ainda, no pass^k do (b), em que uma
    repetição perdida reprova a tarefa inteira. A conta por produto está na emenda do começo de cada etapa (até 1,9 ponto num processador 2,14 vezes mais lento, parecida nos três). Por isso a
    sonda de partida das ondas passa de 6 para 12 contêineres ao mesmo tempo (`wait-round-ii.sh`).
  - As 6 vagas de antes usavam menos de 1 GB e ~4,5 núcleos somados (`docker stats`, 2026-12-23 18:17). A carga da máquina fica gravada a cada minuto (`host-load.tsv`), e o relatório a mostra.
  - **A janela de 5 horas da conta limita o ritmo.** Medido na conta de hoje, das 17:30 às 19:30 de 23/12: US$ 17,7 de tabela gastaram 0,24 da janela, ou ~US$ 74 por janela. A rodada custa
    ~US$ 380: numa conta só, são pelo menos 5 janelas e ~26 h, mesmo com vagas sobrando; com uma conta por parte, o limite volta a ser o das vagas. Quando a janela acaba, as execuções em
    curso saem e rodam de novo depois, pela regra de sempre (até 12 tentativas por onda, em vez de 6); o relatório conta quantas.
  - **Falta de memória e de redes (texto de 2026-12-23 22:45, depois de lidos os A/Bs da H-N1' e da H-N25).** Em 23/12 às 14:01 a máquina ficou sem memória e o kernel matou um processo de
    outra sessão. Um contêiner pode usar até o limite da tarefa dele: 8 GB em 6 das 81 tarefas, 4 GB em 9 e 2 GB em 66. Por isso o serviço da rodada sai do alcance do `systemd-oomd` e
    fica atrás dos outros processos do usuário na escolha do kernel (`launch-unit-ii.sh`); o `host-load.tsv` ganha memória livre, swap em uso e a pressão de memória de cada minuto; e o
    `oom-kills.txt` guarda o que o kernel matou desde o começo. São dados do relatório: nenhuma execução sai da conta por eles. O Docker padrão tem 31 redes para a máquina toda, e cada
    execução usa uma: o preparo recusa começar com menos de 14 livres (`docker-nets.py`), porque sem rede a execução falha antes de o agente começar.
  - A instalação do agente no contêiner (o Claude Code leva 258 s na mediana) não entra na parede: o `wall_s` conta só a execução do agente.
  - A parede do (b) é medida com a máquina mais cheia que na rodada (i): não se compara com ela, só entre os braços desta rodada.
  - Uma onda interrompida pela cota pode deixar um par com braços em dias diferentes. O relatório conta os pares cujos braços começaram com mais de 24 h entre si.
- O que não muda: tarefas, verificadores, prazos, imagens, rede, preços, medidas, critério, margens, sementes, a intercalação dos braços e a leitura única no fim.
- Declaração: a escolha é de depois da rodada (i) e dos A/Bs da H-N8, H-N10, H-N13, H-N3r e H-N19; os da H-N1', H-N25, H-N28, H-N9 e H-N15 ainda não tinham sido lidos. Ela diminui a chance
  de passar; nenhum número da rodada (ii) existia.
- Arquivos: `round-ii-run.sh`, `round-ii-tb-wave.sh`, `round-ii-internal.sh`, `round-ii-prep.sh`, `round-ii-start.sh`, `round-ii-pins.py`, `power-round-ii-amended.py` (o k) e os novos
  `round-ii-left.py`, `wait-round-ii.sh` e `docker-nets.py`; o `launch-unit-ii.sh` (memória); o `g18-startup.sh`, pela emenda do começo de cada etapa; no código medido, a chave `BENCH_ONE_BATCH` de `bench/sota/interleave.py`. Testes: `tests/test-run.sh` (novo, o driver inteiro com peças de mentira; os 6 mutantes
  falham), `test_wait_round_ii.py`, `tests/test-start.sh`, `tests/test-armenv.sh`, `tests/test-budget.sh`. Ensaio sem gasto: `helpers/rehearse-round-ii.sh`.
- Texto substituído em `round-ii-prereg-draft.md`: a linha do `K_MAX` e "Escolha de k e regra de partida" (a escolha de k); em "Ordem e carga", o `--jobs` 6, as ondas de uma repetição, a
  regra do token e o lugar das internas.
