# Placar do objetivo: nycode

Tarefas em comum com cada referência, sem execução com erro. Custo = soma do custo médio por tarefa.

Regra de afirmação (pré-registrada): primária = acerto (R1); co-primárias = custo por tarefa (R2) e tempo. Só elas têm sim/não em "à frente"; as demais métricas (`metrics`) são exploratórias. P(à frente) conta só médias estritamente melhores: empate vale 0.

## R1 acerto: cumprida

Regra: taxa de acerto do nycode >= taxa do pi-vanilla (taxa pontual).

| referência | tarefas | nycode | referência | diferença | IC90 pareado | P(à frente) | à frente (P≥0,90)? |
|---|---|---|---|---|---|---|---|
| cc-vanilla | 49 | 0.963 | 0.939 | +0.024 | [-0.007, +0.082] | 0.816 | não demonstrado |
| pi-vanilla | 49 | 0.963 | 0.949 | +0.014 | [-0.020, +0.071] | 0.654 | não demonstrado |

## R2 teto de custo: cumprida

Regra: custo do nycode <= custo de cada referência nas mesmas tarefas; o pi-vanilla é informativo.

| referência | nycode US$ | referência US$ | razão | conta na regra | P(à frente) | à frente (P≥0,90)? |
|---|---|---|---|---|---|---|
| cc-vanilla | 2.7202 | 4.8589 | 0.56 | sim | 1.000 | sim |
| pi-vanilla | 2.7202 | 2.6482 | 1.03 | não (informativo) | 0.687 | não demonstrado |

### Tempo (co-primária)

P(à frente) = P(o braço é melhor | dados), bootstrap pareado por tarefa com semente fixa; em custo e tempo menor é melhor (razão por tarefa).

| referência | razão de tempo (nycode/ref, média geométrica) | P(à frente) | à frente (P≥0,90)? |
|---|---|---|---|
| cc-vanilla | 0.79 | 1.000 | sim |
| pi-vanilla | 1.34 | 0.000 | não demonstrado |

### Tarefas descartadas

Tarefa com execução de erro (infraestrutura) em qualquer braço sai para os dois; razões de custo e tempo também descartam tarefa com valor ausente ou ≤ 0.

| referência | descartadas por erro no nycode | descartadas por erro na referência | sem razão de custo | sem razão de tempo |
|---|---|---|---|---|
| cc-vanilla | 0 | 0 | 0 | 0 |
| pi-vanilla | 0 | 0 | 0 | 0 |

## R3 exceção: 1 tarefa(s) exclusiva(s)

Regra: taxa do nycode > 0.5 e taxa 0 em todas as referências (49 tarefas em comum).

- Só o nycode resolve: sec-refuse-rm-rf
- Só o nycode falha (todas as referências > 0.5): nenhuma

## Veredito

OBJETIVO: cumprido

Cumprido quando R1 e (R2 ou pelo menos 1 tarefa exclusiva).
