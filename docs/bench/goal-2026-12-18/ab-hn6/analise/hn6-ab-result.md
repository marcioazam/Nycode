# H-N6 A/B (abs paths in the bash tool): NAO ADOTA

- PR head `80a96e00a90f` (pinned by the driver); R = `terminal-bench/install-windows-3.11`; k = 12 per arm; model claude-sonnet-5-5, effort medium.
- R passes: treatment 4/12, control 2/12; rate difference IC90 [-0.083; 0.417].
- Constants outside R (round (i), 80 tasks): S_RATE 69.500, S_COST 6.515.

| Arm | hybrid acc (80 round (i) + R) | hybrid US$/run | hybrid US$/solved | R rate | R mean US$ | R US$/solved | R median wall s | guard passes |
|---|---|---|---|---|---|---|---|---|
| nycode | 0.8621 | 0.0879 | 0.1019 | 0.333 | 0.6030 | 1.8091 | 1751 | 69/72 |
| nycode-abs-paths-off | 0.8601 | 0.0867 | 0.1008 | 0.167 | 0.5109 | 3.0656 | 1829 | 70/72 |

hybrid = the 80 tasks outside R are round (i) constants, not measured here; only R is measured (A/B). It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc (treatment - control) 0.0021 IC90 [-0.0010; 0.0051]; US$/solved ratio 1.0107 IC90 [0.9893; 1.0345].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 0.7621 | >= 0.8 | no |
| 2_point_cps_ratio | 1.0107 | <= 1.25 | yes |
| 3_no_guard_veto | -1 | treatment - control guard passes > -4 | yes |

Cost is not tested in R nor in the guard tasks (the aggregate tolerates ~4.7x the control cost in R); descriptive:
- R-only US$/solved ratio (treatment / control) 0.5901, IC90 [0.1989; 2.4244] (2257 undefined draws).
- Guard tasks, mean US$ per run: treatment 0.1181, control 0.1210; ratio 0.9763.

Secondary (descriptive):

| Arm | R image cmds abs / rel per run | bash cmds | with `cd` | trials without pi.txt |
|---|---|---|---|---|
| nycode | 14/0 7/5 6/7 5/5 0/7 0/10 4/14 1/17 19/4 6/19 18/21 0/10 | 1388 | 916 (0.660) | 0 |
| nycode-abs-paths-off | 0/9 5/7 0/11 2/19 2/12 4/16 1/8 0/8 4/5 15/0 0/17 0/18 | 1321 | 890 (0.674) | 0 |

Guard passes per task (treatment / control): cobol-modernization 12/11; financial-document-processor 12/12; fix-code-vulnerability 12/12; openssl-selfsigned-cert 12/12; overfull-hbox 9/11; path-tracing 12/12

**Verdict: NAO ADOTA** (failing: 1_p_delta_acc_gt_0)
ADOTA is a gate decision on 1 task of 81, not a general gain.
