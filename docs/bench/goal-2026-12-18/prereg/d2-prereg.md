# D2: leitura pré-registrada (escrita às 17:54 de 2026-12-18, antes de qualquer dado do D2)

D2 = checkout de diagnóstico `diag/g18-gap` `54e547d8fe` (código do `main` `7423f7fe2f` + H-N1 v3 + H-N3, as duas
desligadas por padrão), suíte `diag_gap` (as 11 tarefas do E4), k=4, `--jobs 4`, braços `nycode` (controle) e
`nycode-verify-reminder` (H-N1 v3). Ferramentas: `diag/d2-ab.py <out>` e `diag/d2-vs-emu.py <out>` (bootstrap por
tarefa, semente fixa 20261218, 20.000 reamostras). Timeout do agente conta como reprovação; linha com erro e sem gasto
é infraestrutura e sai da conta. Nada aqui entra em veredito do goal.

## P1: o laço real perde para o próprio formato do pedido?

- Comparação: controle do D2 menos o emulador no formato do Nycode, somando E4 (A, n=6) e E5 (controle, n=4) por
  tarefa ("emu pooled", média 0,595).
- Se a diferença for ≤ −8 pp com P(< 0) ≥ 0,80: o laço real perde para o formato. Próximo passo: D3, ablação do que só
  o laço real tem (completion gate, bash em segundo plano no prazo e o prazo padrão, leitura antes de editar), um braço
  "como o Pi" contra o controle, k=4, nas mesmas 11 tarefas; roda hoje só se couber entre o fim do S9 e 00:30 sem
  carga de gate, senão depois da rodada (i).
- Se não: não há evidência de que o laço perde; os 0,507 guardados contra 0,595 do emulador ficam como condição ou
  ruído, e a lacuna contra o Pi segue para a rodada (i) (Pi novo, mesmas condições).
- Contexto já medido (custo zero, `version-drift.py`): nas 78 tarefas sem recusa, o Nycode v2.1.0 de 12-08 fez 0,808,
  os braços de `main` do goal de 12-11 somados −1,4 pp (P 0,27: sem regressão desde a 2.1.0) e o Pi 1.8.0, no mesmo
  dia da v2.1.0, +7,1 pp [+1,9; +12,8] (P 0,99). A lacuna já existia na 2.1.0. No TB, edit e write quase não são
  usados (217 chamadas em 3.078 execuções; 33 rejeições de leitura antes de editar): o modelo trabalha pelo `bash`.

## P2: a H-N1 v3 segue para o A/B completo?

- Segue se o lembrete tiver Δ de acerto > 0 (ponto) e custo por execução < 1,30× o controle (a regra do E5).
- Mede também: execuções em que o lembrete disparou, as que continuaram depois dele e as perdas por "limpeza" do tipo
  do `configure-git-webserver` (o motivo do texto v3).
- Não decide adoção: a adoção é do A/B pré-registrado depois da rodada (i), pela regra de caminho A ou B.
