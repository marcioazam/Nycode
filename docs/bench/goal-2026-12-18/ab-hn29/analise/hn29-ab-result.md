# H-N29 A/B (the clock of the run): ADOTA

- PR head `34f378143adc` (pinned by the driver); target `terminal-bench/schemelike-metacircular-eval`; k = 12 per arm; model claude-sonnet-5-5, effort medium.
- Constants of the other 80 tasks (round (i)): S_RATE 69.000, S_COST 6.659.

| arm | passes | mean US$ | median wall s | agent timeouts | runs with the request (passes) | a process was stopped after it (passes) |
|---|---|---|---|---|---|---|
| nycode | 10/12 | 0.3641 | 1325 | 1 | 5 (4) | 5 (4) |
| nycode-run-clock-off | 4/12 | 0.3822 | 2400 | 8 | 0 (0) | 0 (0) |

Rate difference (treatment - control), IC90 [0.250; 0.750].

| Guard task | arm | passes | mean US$ | runs with the request (passes) |
|---|---|---|---|---|
| train-fasttext | nycode | 11/12 | 0.1428 | 3 (2) |
| train-fasttext | nycode-run-clock-off | 8/12 | 0.1344 | 0 (0) |

Guard: treatment 11, control 8 of 12; mean US$ per run 0.1428 and 0.1344, ratio 1.0632.

| arm | hybrid acc (80 round (i) + 1 R) | hybrid US$/run | hybrid US$/solved |
|---|---|---|---|
| nycode | 0.8621 | 0.0867 | 0.1006 |
| nycode-run-clock-off | 0.8560 | 0.0869 | 0.1016 |

hybrid = the 80 other tasks are round (i) constants, not measured here. It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc 0.0062 IC90 [0.0031; 0.0093]; US$/solved ratio 0.9903 IC90 [0.9816; 0.9992].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 0.9944 | >= 0.8 | yes |
| 2_point_cps_ratio | 0.9903 | <= 1.25 | yes |
| 3_no_guard_veto | 3 | treatment - control guard passes > -3 | yes |

Mechanism (each arm needs 11 readable R runs, the treatment 4 with the request, the control none):
- nycode: 5 runs with the request, 12 readable, 0 without pi.txt
- nycode-run-clock-off: 0 runs with the request, 12 readable, 0 without pi.txt

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261224T172716/attempt-1: start=2026-12-24T17:28:43-03:00 load=17.04 20.46 21.50
- 20261224T172716/attempt-1: end=2026-12-24T22:04:17-03:00 load=0.99 1.97 3.39

**Verdict: ADOTA**
ADOTA is a gate decision on 1 task of 81, chosen after seeing its data, not a general gain: 6 of its 12 stored runs had the right file in place and hit the time limit.
