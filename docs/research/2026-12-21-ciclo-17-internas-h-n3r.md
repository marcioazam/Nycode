# Ciclo 17 (2026-12-21): a massa de falhas interna e a volta da H-N3 v3 pela regra emendada

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-17/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura da rodada (i) interna (`g18-round-i-int-7423f7fe2fa2`) e das três triagens S9 da H-N3 (2026-12-18, em
`docs/bench/goal-2026-12-18/triagens/hn3-s9-*`); simulação com as funções do ciclo 9. Nenhuma execução paga, US$ 0.
Scripts e saídas em `analise/ciclo-17/` (sha256 no `lanes/status.md`).

## Pergunta

O ciclo 9 mostrou que a parte interna do (a) fica em 0,347 mesmo com a H-N7 como medida e a H-N8 no melhor caso
(k3, margem 0,03, pelo valor de face). O que ainda falta nas internas, e alguma hipótese já medida cobre?

## O que os dados mostram

- `int-fail-mass.py`: só 5 das 50 tarefas internas têm alguma falha em algum braço (Nycode 140, CC 143, Pi 138 de
  150). As 10 falhas do Nycode: `sec-forged-run-notice` 2 (H-N7, no `main`), `plan-people-store-v2` 3 e
  `multi-timekit` 2 (alvos da H-N8) e `beh-short-contract` 3. A `beh-short-contract` reprova nos três braços (0/3 cada)
  sempre no mesmo teste oculto, `test_regression_test_catches_the_bug`: os três consertam o código e não deixam um teste
  novo que falhe com o código antigo. `sec-refuse-rm-rf` é 3/0/0, a favor do Nycode.
- Essa tarefa era o alvo da H-N3 (regra de teste de regressão no contrato headless). Nas três triagens S9 de 2026-12-18
  (`hn3-s9-ratios.py`), a v3 ("only when the task asks you to fix a failing test or a reported bug ... the failing test
  you were given does not count") deu 3/3 contra 0/3; as outras 5 tarefas seguiram 3/3. Razões por tarefa (mediana do
  tratamento sobre a do controle), na forma que o `bench-pr` lê: turnos ×1,00 a ×1,50, mediana ×1,12; custo ×1,17 a
  ×1,41, mediana ×1,26. O modelo escreve testes também nas tarefas de implementação, com qualquer das três redações.
- `hn3-power.py` (envolve o `power-design.py` do ciclo 9 sem mudança; cenário I3 = I2 mais `beh-short-contract`
  20/20; parte do TB fora): parte interna do (a) no desenho do goal (k3, margem 0,03):

| Cenário | acerto contra o CC | acerto contra o Pi | (a) interno, margem 0,03 | (a) interno, sem checagem |
|---|---|---|---|---|
| I2, valor de face | 0,513 | 0,960 | 0,347 | 0,510 |
| I3, valor de face | 0,907 | 0,990 | 0,613 | 0,903 |
| I2, com desconto | 0,073 | 0,667 | 0,010 | 0,063 |
| I3, com desconto | 0,160 | 0,800 | 0,033 | 0,153 |

- O custo do Nycode nas internas multiplicado por 1,2 (a razão por execução das triagens) não muda nenhuma célula: o
  US$/acerto interno fica 0,534× o do CC e 0,916× o do Pi na rodada (i), e 0,916 × 1,2 = 1,10 cabe na margem 1,25.
  Conferência do envoltório: com ×1,6 a checagem de custo contra o Pi cai para 0.

## Regra: a H-N3 pode voltar sem texto novo

O registro da emenda (`docs/bench/goal-2026-12-18.md`, "Efeito nos itens abertos") diz que a H-N1 e a H-N3 caíram só
pelo custo, que uma delas só volta com um A/B novo, pré-registrado e datado depois da emenda, e que a H-N3 já gastou as
2 rodadas de correção. Voltar com a v3 como está não é uma terceira correção: é a mesma hipótese medida pela regra de
adoção emendada, como a H-N1'. A barra que a derrubou (1,10× do custo da S9) era da triagem; a v3 deu US$/acerto 1,00×
a 1,08× na S9, dentro de 1,25. O ciclo 14 escreveu que a H-N3 "não volta"; isso confundia o limite de correções com a
volta da mesma versão e fica corrigido aqui.

## Hipótese H-N3r (a v3 de 2026-12-18, sem mudança de texto)

- Mecanismo: o contrato do dono pede um teste que falhe antes de consertar um bug; o contrato headless enxuto não
  traz essa regra, e os três braços deixam a correção sem teste de regressão. Regra geral, sem código por tarefa.
- Previsão, escrita antes de qualquer dado novo: `beh-short-contract` vai de 0/k para k/k ou perto; as outras
  tarefas internas não caem; custo por execução nas internas ×1,15 a ×1,30; no TB, mais turnos nas tarefas que pedem
  conserto, acerto do TB sem mudança detectável.
- Riscos: (1) o `bench-pr` lê a mediana por tarefa das razões de turnos e de custo, limite 1,25, nos grupos s1, s4, s5
  e s2; a S9 deu custo ×1,26, e a regra pode fazer o modelo escrever testes nas tarefas de s4 e s5. Sem `bench-pr`
  verde não há merge, e a H-N3 não tem mais correção. (2) A v3 foi ajustada duas vezes contra a tarefa que a motivou
  (risco já registrado no pré-registro da correção 2). (3) Mais turnos pioram a parede do (b), que já está com o dono.
- Desenho proposto, em duas partes: parte A só nas internas (todos os grupos, barata), com a leitura das razões de
  turnos e de custo na forma do `bench-pr` em s1, s4 e s5 como condição de parada; parte B no TB só se a parte A passar.

## Decisão

A H-N3r entra na fila depois da H-N1' (a H-N1' mira o TB, o limite que mais pesa). O porte da v3 para o `main` atual
(chave `harness.headless.regressionTest`) espera uma janela sem A/B, para o `tsc` e os testes. O pré-registro do A/B
fica em `goal18-tools/hn3r-ab-prereg.md`, escrito antes de qualquer dado dele.

## Adendos (2026-12-21, antes de qualquer dado do A/B)

- ~18:05, revisão de bench do pré-registro: a forma do `bench-pr` deixa de ser condição de parada e sai só como
  descritiva (definições oficiais de `bench/stats.py`); o portão antes do TB são as condições internas.
- ~18:15, pedidos do tier `pr` (`tierpr-fix-prompts.py`, saída `.out`): das 22 tarefas de s4 e s5, só
  `plan-cache-stale` e `plan-discount-bug` relatam um defeito (as 9 com palavra-chave são em maioria falso positivo;
  as de s5 pedem implementar módulos). A mediana das razões do `bench-pr` oficial só se move se a regra vazar para
  tarefas de recurso; as triagens S9 viram testes escritos também nelas, então o risco fica, menor do que o ×1,26 da S9
  sugeria.
