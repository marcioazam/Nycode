# A/B da H-N8 (frase de verificação sob a paridade): ADOTA

- Checkout `4d47e7723a46`; modelo claude-sonnet-5-5; parte A: 50 tarefas internas (R k = 20 por braço, as outras k = 3); parte B: 11 tarefas do D2, k = 8.
- Constante fora de R (rodada (i), 48 tarefas): S_RATE 46.333. S_RATE e S_COST vêm da rodada (i) sob os ajustes anteriores do harness (pacote e `bench/` até o `BASE_SHA`): os números absolutos abaixo são relativos a essa base.

- s5/multi-timekit: tratamento 19 de 20, controle 3 de 20; diferença de taxa IC90 [0.650; 0.950].
- s4/plan-people-store-v2: tratamento 13 de 20, controle 5 de 20; diferença de taxa IC90 [0.150; 0.650].

| Braço | acerto interno (só R varia) | acerto medido nas 50 | US$/run interno | US$/acerto interno | aprov. fora de R (de 144) | TB aprov. (de 88) | TB US$/run | TB US$/acerto |
|---|---|---|---|---|---|---|---|---|
| nycode | 0.9587 | 0.9653 | 0.0581 | 0.0607 | 140 | 53 | 0.0490 | 0.0814 |
| nycode-verify-off | 0.9347 | 0.9280 | 0.0508 | 0.0543 | 138 | 53 | 0.0502 | 0.0834 |

Δ acerto interno, só as 2 tarefas de R variam (tratamento - controle) 0.0240 IC90 [0.0180; 0.0290]; P(Δ > 0) 1.0000; razão US$/acerto 1.1166 IC90 [1.0859; 1.1473].
Δ acerto medido nas 50 tarefas (R k = 20, as 48 k = 3; taxas por tarefa, média de 50) 0.0373 IC90 [0.0260; 0.0470]: IC90 do Δ medido nas 50 tarefas acima de zero.
Δ de acerto fora de R 0.0139 IC90 [0.0069; 0.0208]; Δ de acerto no TB 0.0000 IC90 [-0.0909; 0.0909]; razão de custo por execução no TB 0.9760; razão de US$/acerto no TB 0.9760.

| Condição | valor | regra | ok |
|---|---|---|---|
| 1_p_delta_acc_r_only | 1.0000 | P(delta acc internal > 0), only the 2 R tasks vary, >= 0.8 | sim |
| 2_internal_cps_ratio | 1.1166 | <= 1.25 | sim |
| 3_tb_cost_ratio | 0.9760 | <= 1.25 | sim |
| 4_no_internal_veto | 2 | treatment - control passes outside R > -4 | sim |
| 5_no_tb_veto | 0 | treatment - control TB passes > -8 | sim |
| 6_tb_cps_ratio | 0.9760 | <= 1.25 | sim |

Secundários (descritivos):

| Braço | interno US$/run | interno turnos | TB US$/run | TB turnos | timeouts do agente (TB) | multi-timekit com `5/2` em chamada de ferramenta |
|---|---|---|---|---|---|---|
| nycode | 0.0549 | 4.29 | 0.0490 | - | 0 | 9 de 20 (aprox.) |
| nycode-verify-off | 0.0478 | 4.15 | 0.0502 | - | 0 | 0 de 20 (aprox.) |

Aprovações por tarefa do TB (tratamento / controle): chess-best-move 1/2; configure-git-webserver 4/6; custom-memory-heap-crash 5/5; dna-insert 2/1; large-scale-text-editing 6/7; largest-eigenval 8/8; overfull-hbox 8/6; polyglot-c-py 8/6; query-optimize 6/8; raman-fitting 2/1; video-processing 3/3

**Decisão: ADOTA**
ADOTA é decisão de gate sobre 2 tarefas de 50 mais guardas, não ganho geral; até 3 de 144 aprovações perdidas fora de R são toleradas (o veto dispara em 4).
Parte B: sem sinal de dano em 11 tarefas com folga (não é a guarda do TB: a guarda real é o `bench-pr` oficial).

Primeiro pedido, tratamento menos controle, em tokens (guarda do mecanismo):
- internas: 42 tarefas, de +65 a +69
- TB: 11 tarefas, de +67 a +67

Carga da máquina (1, 5 e 15 min) no começo e no fim de cada etapa paga:
- 20261223T024244/attempt-1: start=2026-12-23T04:21:30-03:00 load=68.21 69.18 57.49
- 20261223T024244/attempt-1: end=2026-12-23T05:48:14-03:00 load=50.78 64.71 61.43
- 20261223T024244/part-a: start=2026-12-23T03:08:38-03:00 load=58.52 62.80 65.98
- 20261223T024244/part-a: end=2026-12-23T04:15:59-03:00 load=65.47 58.02 49.85
