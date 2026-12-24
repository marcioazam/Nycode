# H-N9 A/B (CPU quota in the shell): ADOTA

- PR head `c8155b8819d0` (pinned by the driver); R = `terminal-bench/extract-moves-from-video`, `terminal-bench/feal-linear-cryptanalysis`; k = 10 per arm; model claude-sonnet-5-5, effort medium.
- Constants outside R (round (i), 79 tasks): S_RATE 69.000, S_COST 6.457.

| R task | arm | passes | rate | mean US$ | median wall s | agent timeouts | runs with `OMP_` in a command |
|---|---|---|---|---|---|---|---|
| extract-moves-from-video | nycode | 9/10 | 0.900 | 0.9153 | 1179 | 1 | 1 |
| extract-moves-from-video | nycode-cpu-limit-off | 4/10 | 0.400 | 0.4581 | 1800 | 6 | 9 |
| feal-linear-cryptanalysis | nycode | 9/10 | 0.900 | 0.1458 | 138 | 1 | 0 |
| feal-linear-cryptanalysis | nycode-cpu-limit-off | 5/10 | 0.500 | 0.1116 | 983 | 5 | 1 |

Rate difference (treatment - control), IC90: extract-moves-from-video [0.200; 0.800]; feal-linear-cryptanalysis [0.100; 0.700].

| Arm | hybrid acc (79 round (i) + 2 R) | hybrid US$/run | hybrid US$/solved | R US$/solved (both tasks) | guard passes |
|---|---|---|---|---|---|
| nycode | 0.8741 | 0.0928 | 0.1062 | 0.5895 | 58/60 |
| nycode-cpu-limit-off | 0.8630 | 0.0867 | 0.1005 | 0.6330 | 60/60 |

hybrid = the 79 tasks outside R are round (i) constants, not measured here; only the 2 R tasks are measured (A/B). It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc (treatment - control) 0.0111 IC90 [0.0062; 0.0160]; US$/solved ratio 1.0563 IC90 [1.0183; 1.1002].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 0.9989 | >= 0.8 | yes |
| 2_point_cps_ratio | 1.0563 | <= 1.25 | yes |
| 3_no_guard_veto | -2 | treatment - control guard passes > -4 | yes |

Cost is not tested in R nor in the guard tasks (the aggregate tolerates 4.3x the control cost in R). A null effect is adopted in about 18% of A/Bs of this size (prereg, Poder). Descriptive:
- R-only US$/solved ratio (treatment / control, both R tasks pooled) 0.9312, IC90 [0.5835; 1.4389] (0 undefined draws).
- Guard tasks, mean US$ per run: treatment 0.0490, control 0.0515; ratio 0.9521.

Values `nproc` printed to the model in the R runs (bare `nproc` commands without `OMP_`; each arm needs 3 runs with a right reading):
- nycode: `24` x 0, `1` x 12; 12 runs with a right reading (0 R runs without pi.txt)
- nycode-cpu-limit-off: `24` x 13, `1` x 0; 13 runs with a right reading (0 R runs without pi.txt)

R trials without pi.txt: treatment 0, control 0.

Guard passes per task (treatment / control): bn-fit-modify 10/10; fix-ocaml-gc 10/10; gcode-to-text 10/10; hf-model-inference 10/10; largest-eigenval 8/10; pytorch-model-cli 10/10

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261224T013851/attempt-1: start=2026-12-24T01:39:47-03:00 load=3.78 4.97 10.21
- 20261224T013851/attempt-1: end=2026-12-24T04:04:18-03:00 load=1.80 2.30 4.01

**Verdict: ADOTA**
ADOTA is a gate decision on 2 tasks of 81, not a general gain.
