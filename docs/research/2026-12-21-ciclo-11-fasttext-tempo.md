# Ciclo 11 (2026-12-21): `train-fasttext` e tempo esgotado, exploratório, sem hipótese

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-11/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só das trajetórias guardadas da rodada (i) do TB; nenhuma execução, nenhum gasto. Scripts nesta pasta:
`pool-rows.py`, `atif-grep.py` e `timeouts-by-task.py` (saída em `timeouts-by-task.out`); `atif-calls.py` é o do
ciclo 10.

## O que motivou

O agrupamento histórico do TB (ciclo 6) lista tarefas em que o Nycode fica atrás de alguma referência e que os ciclos
anteriores não leram: `train-fasttext` (Nycode 1/16, CC 0/6, Pi 3/6), `compile-compcert`, `gpt2-codegolf`,
`sam-cell-seg` e `torch-tensor-parallelism`. Um ganho do Nycode onde o CC também falha conta para o (a).

## O que os dados mostram

- `compile-compcert`, `gpt2-codegolf`, `sam-cell-seg` e `torch-tensor-parallelism` (`pool-rows.py`): as falhas do
  Nycode no agrupamento vêm quase todas das rodadas do goal de 2026-12-11 e do panorama (tempo esgotado do agente no
  `compile-compcert`, tempo esgotado do verificador no `torch-tensor-parallelism`). Na rodada (i) sobra uma falha,
  `sam-cell-seg`, e o Pi também tem uma. A lacuna do agrupamento nessas tarefas não aparece na versão atual.
- `train-fasttext` na rodada (i): Nycode 0/4, CC 0/4, Pi 3/4. As 12 execuções chegam a 0,622 a 0,631 no teste
  fornecido; o verificador roda `fasttext test` num arquivo privado e acusa cerca de 0,60 nas falhas. O que separa
  aprovação de falha (`atif-grep.py`, linha que grava o arquivo de treino): as 9 execuções que passam o texto para
  minúsculas no treino falham, e as 3 que mantêm o texto original passam. Minúsculas: Nycode 4/4, CC 4/4, Pi 1/4.
- Tempo esgotado do agente (`timeouts-by-task.py`): Nycode 10, CC 5, Pi 13. A diferença do Nycode para o CC é toda
  de `make-doom-for-mips` (4 contra 0), já lida no ciclo 7.

## Decisão: sem hipótese

- `train-fasttext` é uma escolha de pré-processamento do modelo: o treino em minúsculas não casa com o texto que o
  corretor usa. O Nycode e o CC fazem a mesma escolha, então não há lacuna para o CC. Uma regra do harness para isso
  seria feita para uma tarefa, a partir do corretor, e o goal pede "mecanismo geral, visto nas trajetórias, nunca
  código por tarefa" (passo 3 do ciclo).
- O tempo esgotado não traz tarefa nova. Com os ciclos 7, 10 e este, as trajetórias da rodada (i) não deixam mais
  hipótese contra o CC além das que estão em A/B (H-N6 e H-N8).
