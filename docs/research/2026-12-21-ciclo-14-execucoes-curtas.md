# Ciclo 14 (2026-12-21): falhas em execuções curtas, exploratório, sem hipótese

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-14/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só da rodada (i) do TB (`g18-round-i-tb21-7423f7fe2fa2`); nenhuma execução, nenhum gasto. Script
`short-fails.py` (sha256 `0e52920db04bf20d`), saída `short-fails.out` (`df9074cff8aefd1b`).

## Pergunta

A H-N1' só age onde o turno passa de 6 chamadas ao modelo. As falhas do Nycode em tarefas cujas execuções ficam
abaixo disso escapam dela. Que falhas são essas, e alguma tem mecanismo geral contra o CC?

## O que os dados mostram

- São 16 falhas em 7 tarefas, com 3 a 6 passos por execução:
  - `filter-js-from-html` e `mteb-retrieve`: 0/4 nos três braços.
  - `chess-best-move`: Nycode 2, CC 0, Pi 1.
  - `feal-linear-cryptanalysis`: 2/2/2, e uma das falhas é tempo esgotado do agente.
  - `model-extraction-relu-logits` (3/4/4) e `sam-cell-seg` (3/4/3): uma falha cada.
  - `torch-pipeline-parallelism` (2/4/4): sem Python no ambiente, nada roda; a falha é a ordem dos microlotes
    (ciclo 10).
- Contra o CC, essas tarefas somam 4 aprovações: 2 de `torch-pipeline-parallelism` e 1 de cada uma das outras duas.
  São falhas isoladas ou uma escolha de código feita sem poder rodar.
- O pedido do Nycode no `-p` segue o do Pi quase linha a linha (`probe/out/diff-pi180-vs-nycode-main.txt`).
  Diferenças de comportamento contra o CC que nascem do prompt do CC, como mudar o `vm.js` fornecido no
  `make-doom-for-mips` (ciclo 7), não têm contrapartida simples no Nycode sem risco de adulteração.

## Decisão: sem hipótese

Baixar o limite da H-N1' para alcançar essas execuções levaria o lembrete a quase toda tarefa interna e reprovaria o
formato do `bench-pr` (razão de turnos 1,50 sem limite, ciclo 12). O ganho possível contra o CC aqui é de 4
aprovações espalhadas, sem causa comum. O caminho para os +3 pp continua sendo a H-N6, a H-N8 e a H-N1'.
