# Ciclo 10 (2026-12-21): pipeline que esconde a falha, exploratório, sem hipótese

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-10/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só das trajetórias guardadas da rodada (i) do TB; nenhuma execução, nenhum gasto. Scripts nesta pasta:
`atif-calls.py`, `atif-step.py`, `pipe-habits.py` (saída `pipe-habits.out`) e `crash-fails.py` (saída
`crash-fails.out`).

## O que motivou

O agrupamento histórico do TB (ciclo 9) põe `custom-memory-heap-crash` entre as lacunas do Nycode para o CC (7/16
contra 5/6). Na rodada (i) a falha do Nycode (`custom-memory-heap-crash__DTSxRP3`) termina com "I couldn't reproduce
a crash, so I haven't changed anything". O verificador acusa o binário de release morto por sinal (returncode −11).

## O que as trajetórias mostram

- O Nycode testou o binário com `./release | tail -5` e `valgrind … | tail -30; echo $?`. Num pipeline o status é o
  do último comando: o `tail` sai com 0 e o bash não avisa a falha de segmentação do `./release`, que acontece depois
  da última linha de saída, na saída do programa.
- O CC também começou com `./release | tail -5; echo $?` e recebeu 0. No passo seguinte rodou
  `./release >/dev/null; echo $?`, sem pipeline, viu "Segmentation fault (core dumped)" e 139, e corrigiu.
- O hábito é o mesmo nos três braços (`pipe-habits.py`, parcela das chamadas de shell): `| tail` CC 0,206, Nycode
  0,196, Pi 0,179; `| head` 0,245, 0,266 e 0,275; conferência de status (`echo $?`, `PIPESTATUS`, `pipefail`) 0,012,
  0,008 e 0,008.
- Falhas cuja saída do verificador casa com queda (`crash-fails.py`: returncode negativo, "Segmentation fault",
  "crashed", SIGSEGV, SIGABRT): 5 em cada braço; no CC 4 e no Pi 3 são de `filter-js-from-html`, no Nycode 2 dela e 2
  de `torch-pipeline-parallelism`; `custom-memory-heap-crash` tem 1 no CC, 1 no Nycode e 2 no Pi.

## Decisão: sem hipótese

- Não é um hábito do Nycode: os três braços usam pipelines do mesmo jeito, e a diferença nesta tarefa é de uma
  execução. Um aviso do harness quando um elemento do pipeline morre por sinal não teria evidência de ganho contra
  o CC nas trajetórias, e `set -o pipefail` mudaria o status de todo `| head` (SIGPIPE, 141).

**Errata (2026-12-22, ciclo 26): esta decisão estava errada.** Ela usou 4 execuções por braço e procurou uma diferença
entre os harnesses. Nas 46 execuções guardadas do Nycode nesta tarefa, quem depois viu a falha acertou 20 de 20 e quem não
viu, 1 de 26: o aviso tem evidência de ganho, mesmo que os três braços tenham o mesmo hábito. Virou a H-N10
(`analise/ciclo-26/2026-12-22-ciclo-26-falha-escondida-por-pipe.md`), com uma nota que não muda o status.

## `torch-pipeline-parallelism` (rodada (i): Nycode 2/4, CC 4/4, Pi 4/4)

- Os três braços escrevem `/app/pipeline_parallel.py` sem rodar nada (não há Python no ambiente; todas as 12
  execuções dizem isso no fim). O resultado depende só do código da primeira escrita.
- As duas falhas do Nycode fazem o passo de trás em ordem invertida dos microlotes (`for i in reversed(range(nmb))`);
  as 10 aprovações dos três braços fazem na ordem do passo da frente (`atif-heredoc.py` extrai o arquivo de cada
  execução para `torch-pipeline/`, `SHA256SUMS` lá; `torch-pipeline-order.out`). O verificador grava os ganchos por
  microlote e compara na ordem: "Rank 0 mismatch at lm_head.bwd, microbatch 0, max diff=0.0357".
- É uma leitura do agendamento AFAB (todos os passos da frente, depois todos os de trás, na mesma ordem) que o modelo
  faz às vezes; 2 de 4 contra 0 de 8 tem p de Fisher bilateral 0,09. Nada no harness muda essa escolha: sem hipótese.
