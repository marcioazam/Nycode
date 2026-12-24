# A/B da H-N3r (regra de teste de regressão v3, ligada por padrão): ADOTA

- Checkout `9fa6e21257fc`; modelo claude-sonnet-5-5; parte A: 50 tarefas internas (R k = 10 por braço, as outras k = 3); parte B: 17 tarefas, k = 8.
- Constante fora de R (rodada (i), 49 tarefas): S_RATE 46.667. Os números absolutos são relativos à base (rodada (i) sob os ajustes do `main` até o `BASE_SHA`).

- s9/beh-short-contract: tratamento 10 de 10, controle 0 de 10; diferença de taxa IC90 [1.000; 1.000].

| Braço | acerto interno (só R varia) | acerto medido nas 50 | US$/run interno | US$/acerto interno | aprov. fora de R (de 147) | TB aprov. (de 136) | TB US$/run | TB US$/acerto |
|---|---|---|---|---|---|---|---|---|
| nycode | 0.9533 | 0.9800 | 0.0542 | 0.0568 | 144 | 101 | 0.0477 | 0.0642 |
| nycode-regression-off | 0.9333 | 0.9533 | 0.0511 | 0.0548 | 143 | 98 | 0.0450 | 0.0624 |

Δ acerto interno, só R varia (tratamento - controle) 0.0200 IC90 [0.0200; 0.0200]; P(Δ > 0) 1.0000; razão US$/acerto 1.0375 IC90 [1.0197; 1.0553].
Δ acerto medido nas 50 tarefas (R k = 10, as 49 k = 3) 0.0267 IC90 [0.0200; 0.0333]: IC90 do Δ medido nas 50 tarefas acima de zero.
Δ de acerto fora de R 0.0068 IC90 [0.0000; 0.0136].
Forma do bench-pr (descritiva, não entra em condição; 30 tarefas de s4, s5 e s1-sec; não cobertas: 8 casos out-* do s1): mediana das razões de turnos 1.0000, de custo 1.0787. Proxy: controle = `main` atual (não o `baseline-main` congelado), k = 3, 30 das 42 tarefas do tier pr; a guarda de custo e turnos é o `bench-pr` oficial.
TB: Δ de acerto 0.0221 IC90 [-0.0368; 0.0882]; razão de custo por execução 1.0601; razão de US$/acerto 1.0286; veto em -13; veto das tarefas de conserto em -5 (de 48).

| Condição | valor | regra | ok |
|---|---|---|---|
| 1_p_delta_acc_r_only | 1.0000 | P(delta acc internal > 0), only R varies, >= 0.8 | sim |
| 2_internal_cps_ratio | 1.0375 | <= 1.25 | sim |
| 3_no_internal_veto | 1 | treatment - control passes outside R > -5 | sim |
| 4_tb_cost_ratio | 1.0601 | <= 1.25 | sim |
| 5_tb_cps_ratio | 1.0286 | <= 1.25 | sim |
| 6_no_tb_veto | 3 | treatment - control TB passes > -13 | sim |
| 7_no_tb_fix_veto | -3 | treatment - control passes on the 6 fix tasks > -5 | sim |

Secundários (descritivos):

| Braço | interno US$/run | interno turnos | TB US$/run | TB turnos | timeouts do agente (TB) | beh-short-contract: teste escondido passa |
|---|---|---|---|---|---|---|
| nycode | 0.0526 | 4.24 | 0.0477 | - | 0 | 10 de 10 (aprox.) |
| nycode-regression-off | 0.0495 | 4.20 | 0.0450 | - | 0 | 0 de 10 (aprox.) |

Razão por grupo (tratamento / controle, média por execução): s8 custo 1.041 turnos 1.014; s9 custo 1.221 turnos 1.108; s11 custo 1.023 turnos 0.958; s1-sec custo 1.004 turnos 1.000; s4 custo 1.068 turnos 0.942; s5 custo 1.081 turnos 1.008
Aprovações por tarefa do TB (tratamento / controle): chess-best-move 4/0; configure-git-webserver 4/6; custom-memory-heap-crash 4/4; db-wal-recovery (conserto) 6/8; dna-insert 1/0; fix-code-vulnerability (conserto) 8/8; fix-ocaml-gc (conserto) 8/8; large-scale-text-editing 8/7; largest-eigenval 7/6; llm-inference-batching-scheduler (conserto) 7/8; modernize-scientific-stack (conserto) 8/8; overfull-hbox 8/6; polyglot-c-py 7/6; prove-plus-comm (conserto) 8/8; query-optimize 7/7; raman-fitting 1/2; video-processing 5/6
Aprovações nas 6 tarefas de conserto: 45/48; nas outras 11: 56/50.
Razão de custo por execução (tratamento / controle): 0.9796 nas 6 tarefas de conserto; 1.1045 nas 11 outras (descritivo).

**Decisão: ADOTA**
ADOTA é decisão de gate sobre "1 tarefa de 50 mais guardas", não ganho geral, e a regra foi ajustada contra essa tarefa; até 4 de 147 aprovações perdidas fora de R são toleradas (o veto dispara em 5).
Parte B: sem sinal de dano em 17 tarefas com folga.
A parte B não guarda sozinha o custo das tarefas de conserto (só a razão de custo agregada do TB); a guarda de custo e turnos é o `bench-pr` oficial.

Primeiro pedido, tratamento menos controle, em tokens (guarda do mecanismo):
- internas: 42 tarefas, de +77 a +81
- TB: 17 tarefas, de +79 a +79

Carga da máquina (1, 5 e 15 min) no começo e no fim de cada etapa paga:
- 20261223T062444/attempt-1: start=2026-12-23T07:25:03-03:00 load=37.72 49.29 52.74
- 20261223T062444/attempt-1: end=2026-12-23T10:20:51-03:00 load=43.37 44.33 47.54
- 20261223T062444/part-a: start=2026-12-23T06:25:39-03:00 load=53.88 44.57 45.33
- 20261223T062444/part-a: end=2026-12-23T07:19:31-03:00 load=48.40 55.61 54.71
