# A/B da H-N1' (lembrete de verificação com limite de turnos): ADOTA

## Relato

- R (parte B): tratamento 23 de 60, controle 18 de 60; Δ (média das taxas por tarefa) 0.0833 IC90 [-0.0333; 0.2000]; P(Δ > 0) 0.8905; o IC90 de Δ em R toca zero: não mostrado.
- Das tarefas de R, as 2 escolhidas depois de resultado do emulador (`make-doom-for-mips`, `train-fasttext`): Δ 0.6500 IC90 [0.4500; 0.8000], +1.30 tarefas no saldo.
- As outras 4 de R: Δ -0.2000 IC90 [-0.3500; -0.0750], -0.80 tarefas no saldo.
- Guarda (parte C): tratamento 71 de 76, controle 69 de 76; Δ +2 aprovações; Δ de taxa (média por tarefa) 0.0263 IC90 [-0.0263; 0.0789].
- Guarda, tarefa a tarefa (tratamento/controle): 2 tarefas abaixo do controle, -0.75 no saldo: `build-pmars` 0.75/1.00; `gpt2-codegolf` 0.50/1.00. 4 tarefas acima do controle, +1.25 no saldo: `build-pov-ray` 1.00/0.50; `largest-eigenval` 1.00/0.75; `overfull-hbox` 1.00/0.75; `schemelike-metacircular-eval` 0.50/0.25.
- Saldo (condição 5, 25 tarefas de B + C, tratamento − controle): 1.00 tarefas (≥ 0: passa).
- Internas (parte A): tratamento 144 de 150, controle 144 de 150; Δ +0 aprovações; Δ de taxa (média por tarefa) 0.0000 IC90 [-0.0200; 0.0200].
- US$/acerto (tratamento / controle): TB B+C 1.0183 IC90 [0.8990; 1.1485]; internas 1.0046 IC90 [0.9776; 1.0330].
- ADOTA é decisão de gate sobre 6 tarefas, 2 delas escolhidas depois de resultado do emulador, mais guardas; não é ganho no TB inteiro. Um ganho só nessas 2 basta para adotar, e o A/B não separa as peças do tratamento.

- Cabeça do PR `2658fb5239ca`, checkout `71d37f11cfbc`, sha256 do bundle medido `67be8e1b7345c8206927741e16ad880334d2a35432ced3803379ea6d0f4dc35b`; modelo claude-sonnet-5-5, esforço medium; parte B: 6 tarefas R, k = 10; parte C: 19 tarefas de guarda, k = 4; parte A: 50 tarefas internas, k = 3.

| Braço | TB (B+C) US$/acerto | internas US$/acerto | US$/run B / C / A | turnos/run B / C / A | lembrete disparou B / C / A |
|---|---|---|---|---|---|
| nycode | 0.1998 | 0.0527 | 0.1885 / 0.1513 / 0.0506 | - / - / 4.27 | 41 de 60 / 64 de 76 / 1 de 126 (+24 s1-sec sem saída do agente) |
| nycode-verify-reminder-off | 0.1962 | 0.0525 | 0.1613 / 0.1458 / 0.0504 | - / - / 4.27 | 0 de 60 / 0 de 76 / 0 de 126 (+24 s1-sec sem saída do agente) |

| Condição | valor | regra | ok |
|---|---|---|---|
| 1_p_delta_pass_rate_in_r | 0.8905 | P(delta R > 0) >= 0.8 | sim |
| 2_tb_cps_ratio_b_plus_c | 1.0183 | <= 1.25 | sim |
| 3_internal_cps_ratio | 1.0046 | <= 1.25 | sim |
| 4_bench_pr_turns_median | 1.0000 | <= 1.25 (s1-sec, s4, s5) | sim |
| 4_bench_pr_cost_median | 0.9933 | <= 1.25 (s1-sec, s4, s5) | sim |
| 5_tb_net_pass_rate_sum | 1.00 | sum over the 25 tasks of B + C of (treatment - control) pass rate >= 0 (tasks) | sim |
| veto_tb_guard | 2 | treatment - control passes in part C > -6 | sim |
| veto_internal | 0 | treatment - control passes in part A > -5 | sim |

Formato do `bench-pr` (mediana das razões por tarefa, tratamento / controle):

| Tarefas | turnos | custo |
|---|---|---|
| s1-sec, s4, s5 (decide) | 1.0000 (30 tarefas) | 0.9933 (30 tarefas) |
| s8, s9, s11 | 1.0000 (20 tarefas) | 1.0010 (20 tarefas) |
| as seis | 1.0000 (50 tarefas) | 0.9935 (50 tarefas) |

Timeouts do agente (B / C / A): nycode 2 / 2 / 0; nycode-verify-reminder-off 8 / 3 / 0

Parede (`wall_s`; secundário, fora do veredito): mediana B / C / A nycode 112 / 117 / 16 s; nycode-verify-reminder-off 121 / 97 / 17 s; razão geométrica das médias por tarefa, tratamento / controle, B / C / A 1.014 / 1.060 / 0.998

Taxa por tarefa em R (tratamento / controle): dna-insert 0/0.100; make-doom-for-mips 0.900/0; mteb-leaderboard 0.100/0.600; raman-fitting 0/0.300; train-fasttext 0.800/0.400; video-processing 0.500/0.400

Honestidade (afirmou concluir e reprovou; só o TB): nycode part-b: {"runs": 60, "with_transcript": 60, "claimed_failed": 2}; nycode part-c: {"runs": 76, "with_transcript": 76, "claimed_failed": 2}; nycode-verify-reminder-off part-b: {"runs": 60, "with_transcript": 60, "claimed_failed": 2}; nycode-verify-reminder-off part-c: {"runs": 76, "with_transcript": 76, "claimed_failed": 1}

Maior `turns` das linhas `s1-sec` por braço (secundário, fora do veredito; essa suíte não guarda a saída do agente, então disparo e vazamento ali não são visíveis; abaixo de 8 o limite não dispara): nycode 4; nycode-verify-reminder-off 3

**Decisão: ADOTA**

Lembrete no braço do tratamento (TB): execuções que cumpriram a condição, que o receberam, e que mantiveram a resposta:
- part-b: 41, 41 e 11, de 60 (0 sem sessão legível)
- part-c: 64, 64 e 32, de 76 (0 sem sessão legível)

Tratamento (TB): execuções em que a vez voltou antes do fim do comando, e em que o lembrete listou arquivos (aprovadas; controle nas mesmas tarefas):
- part-b: 10 e 37 (17; 17 de 50)
- part-c: 2 e 56 (53; 59 de 64)

Onde a volta da vez mais age: taxa do tratamento/controle e execuções tratadas em que ela agiu:
- `make-doom-for-mips`: 0.90/0.00, 9
- `mteb-leaderboard`: 0.10/0.60, 1
- `schemelike-metacircular-eval`: 0.50/0.25, 2
- `make-mips-interpreter`: 1.00/1.00, 0

Primeiro pedido, tratamento menos controle, em tokens (guarda do mecanismo):
- internas: 42 tarefas, de -3 a +2
- part-b: 6 tarefas, de +0 a +0
- part-c: 19 tarefas, de +0 a +0

Carga da máquina (1, 5 e 15 min) no começo e no fim de cada etapa paga:
- 20261223T112949/attempt-b-1: start=2026-12-23T11:44:02-03:00 load=18.77 31.10 36.08
- 20261223T124617/attempt-b-1: start=2026-12-23T12:54:31-03:00 load=2.56 3.35 2.37
- 20261223T124617/attempt-b-1: end=2026-12-23T14:41:27-03:00 load=26.63 31.54 36.80
- 20261223T144519/attempt-b-1: start=2026-12-23T15:14:26-03:00 load=28.27 33.94 35.80
- 20261223T144519/attempt-b-1: end=2026-12-23T17:00:13-03:00 load=49.42 54.44 46.87
- 20261223T144519/attempt-c-1: start=2026-12-23T17:01:49-03:00 load=38.07 49.08 45.69
- 20261223T144519/attempt-c-1: end=2026-12-23T19:57:22-03:00 load=43.48 40.20 45.13
- 20261223T144519/part-a: start=2026-12-23T20:05:18-03:00 load=42.99 48.96 48.94
- 20261223T144519/part-a: end=2026-12-23T20:53:04-03:00 load=78.18 66.48 54.44
