# Placar do objetivo: nycode

Tarefas em comum com cada referência, sem execução com erro. Custo = soma do custo médio por tarefa.

Regra de afirmação (pré-registrada): primária = acerto (R1); co-primárias = custo por tarefa (R2) e tempo. Só elas têm sim/não em "à frente"; as demais métricas (`metrics`) são exploratórias. P(à frente) conta só médias estritamente melhores: empate vale 0.

## R1 acerto: cumprida

Regra: taxa de acerto do nycode >= taxa do pi-vanilla (taxa pontual).

| referência | tarefas | nycode | referência | diferença | IC90 pareado | P(à frente) | à frente (P≥0,90)? |
|---|---|---|---|---|---|---|---|
| cc-vanilla | 49 | 0.969 | 0.939 | +0.031 | [+0.000, +0.082] | 0.870 | não demonstrado |
| pi-vanilla | 49 | 0.969 | 0.949 | +0.020 | [+0.000, +0.041] | 0.636 | não demonstrado |

## R2 teto de custo: cumprida

Regra: custo do nycode <= custo de cada referência nas mesmas tarefas; o pi-vanilla é informativo.

| referência | nycode US$ | referência US$ | razão | conta na regra | P(à frente) | à frente (P≥0,90)? |
|---|---|---|---|---|---|---|
| cc-vanilla | 2.5272 | 4.8589 | 0.52 | sim | 1.000 | sim |
| pi-vanilla | 2.5272 | 2.6482 | 0.95 | não (informativo) | 1.000 | sim |

### Tempo (co-primária)

P(à frente) = P(o braço é melhor | dados), bootstrap pareado por tarefa com semente fixa; em custo e tempo menor é melhor (razão por tarefa).

| referência | razão de tempo (nycode/ref, média geométrica) | P(à frente) | à frente (P≥0,90)? |
|---|---|---|---|
| cc-vanilla | 0.70 | 1.000 | sim |
| pi-vanilla | 1.19 | 0.000 | não demonstrado |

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
