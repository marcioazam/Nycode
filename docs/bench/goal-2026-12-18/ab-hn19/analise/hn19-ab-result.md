# H-N19 A/B (a check of a typed result): ADOTA

- PR head `d5861d03df6a` (pinned by the driver); target `terminal-bench/chess-best-move`; k = 20 per arm; model claude-sonnet-5-5, effort medium.
- Constants of the other 80 tasks (round (i)): S_RATE 69.250, S_COST 6.973.

| arm | passes | mean US$ | median wall s | agent timeouts | runs with the request (passes) | a program ran after it (passes) |
|---|---|---|---|---|---|---|
| nycode | 19/20 | 0.0314 | 28 | 0 | 17 (17) | 17 (17) |
| nycode-typed-result-off | 2/20 | 0.0195 | 18 | 0 | 0 (0) | 0 (0) |

Rate difference (treatment - control), IC90 [0.700; 0.950].

| Guard task | arm | passes | mean US$ | runs with the request (passes) |
|---|---|---|---|---|
| constraints-scheduling | nycode | 20/20 | 0.0292 | 20 (20) |
| constraints-scheduling | nycode-typed-result-off | 20/20 | 0.0186 | 0 (0) |
| torch-tensor-parallelism | nycode | 19/20 | 0.0412 | 9 (9) |
| torch-tensor-parallelism | nycode-typed-result-off | 18/20 | 0.0275 | 0 (0) |

Guard: treatment 39, control 38 of 40; mean US$ per run 0.0352 and 0.0230, ratio 1.5276.

| arm | hybrid acc (80 round (i) + 1 R) | hybrid US$/run | hybrid US$/solved |
|---|---|---|---|
| nycode | 0.8667 | 0.0865 | 0.0998 |
| nycode-typed-result-off | 0.8562 | 0.0863 | 0.1008 |

hybrid = the 80 other tasks are round (i) constants, not measured here. It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc 0.0105 IC90 [0.0086; 0.0117]; US$/solved ratio 0.9896 IC90 [0.9880; 0.9916].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 1.0000 | >= 0.8 | yes |
| 2_point_cps_ratio | 0.9896 | <= 1.25 | yes |
| 3_no_guard_veto | 1 | treatment - control guard passes > -3 | yes |

Mechanism (each arm needs 18 readable R runs, the treatment 8 with the request, the control none):
- nycode: 17 runs with the request, 20 readable, 0 without pi.txt
- nycode-typed-result-off: 0 runs with the request, 20 readable, 0 without pi.txt

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261223T102115/attempt-1: start=2026-12-23T10:22:16-03:00 load=26.15 39.55 45.64
- 20261223T102115/attempt-1: end=2026-12-23T11:12:49-03:00 load=47.81 46.52 46.58
- 20261223T102115/attempt-2: start=2026-12-23T11:13:18-03:00 load=31.97 42.81 45.34
- 20261223T102115/attempt-2: end=2026-12-23T11:29:25-03:00 load=48.63 40.18 40.46

**Verdict: ADOTA**
ADOTA is a gate decision on 1 task of 81, chosen after seeing its data, not a general gain. Outside the benchmark the runs that got the request were right in 45 of 45 with it and in 39 of 45 without it (emulator, cycle 41).
