# Ciclo 16 (2026-12-21): a massa de falhas inteira do TB, exploratório, sem hipótese

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-16/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só da rodada (i) do TB (`g18-round-i-tb21-7423f7fe2fa2`); nenhuma execução, nenhum gasto. Script
`fail-mass.py` e saída `fail-mass.out` (sha256 no `lanes/status.md`).

## Pergunta

Os ciclos 7, 10, 11, 13 e 14 leram as tarefas em que o CC ou o Pi passam mais que o Nycode. O (a) conta o Δ contra o
CC, então uma tarefa em que o CC também falha e o Nycode passa a acertar vale o mesmo. Há falha comum aos braços com
mecanismo geral?

## O que os dados mostram

- Aprovações brutas: Nycode 280, CC 278, Pi 261 (de 324). 34 das 81 tarefas têm alguma falha em algum braço. Para +3
  pp contra o CC faltam cerca de 10 aprovações.
- Falhas comuns fora dos alvos abertos (a H-N1' cobre `custom-memory-heap-crash`, `dna-insert`, `mteb-leaderboard`,
  `raman-fitting`, `tune-mjcf` e `video-processing`):
  - `filter-js-from-html`, 0/0/0: os três braços terminam em 18 a 29 s (o Nycode em 4 chamadas ao modelo) e reprovam
    nos dois testes (bloquear o corpus de XSS e não mudar o HTML limpo). A resposta final do Nycode diz que testou
    uma página só. Tarefa difícil para os três; a H-N1' não dispara com menos de 6 chamadas.
  - `mteb-retrieve`, 0/0/0: a consulta tem de ser codificada como o `mteb` 1.36.8 faz para o modelo pedido; os três
    braços calculam a similaridade sem isso e escrevem outra linha. Conhecimento de biblioteca, de uma tarefa só.
  - `feal-linear-cryptanalysis` (2/2/2) e `extract-moves-from-video` (1/1/0): falhas por tempo esgotado nos três
    braços; os acertos do Nycode no primeiro levam ~63 s, contra 242 s e 1.691 s do CC. Bimodal: acha o caminho logo ou
    não acha.
  - `chess-best-move` (2/0/1): o Nycode já está à frente.

## Decisão: sem hipótese

As falhas comuns são de uma tarefa cada (conhecimento de biblioteca, criptoanálise, tarefa de segurança difícil) ou
de tempo esgotado sem padrão. Nada aqui pede um mecanismo geral sem turno extra. Os alvos continuam H-N6, H-N8 e H-N1'.
