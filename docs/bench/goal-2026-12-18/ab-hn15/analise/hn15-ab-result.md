# H-N15 A/B (a reminder about a process left with a relative path): ADOTA

- PR head `7797ad7129f9` (pinned by the driver); one task, `terminal-bench/install-windows-3.11`; k = 12 per arm; model claude-sonnet-5-5, effort medium.
- Constants of the other 80 tasks (round (i)): S_RATE 69.500, S_COST 6.515.

| arm | passes | mean US$ | median wall s | agent timeouts | runs with the reminder (passes) | last QEMU start has the full path (passes) |
|---|---|---|---|---|---|---|
| nycode | 10/12 | 0.2858 | 1173 | 1 | 9 (7) | 12 (10) |
| nycode-left-running-off | 0/12 | 0.3216 | 1378 | 2 | 0 (0) | 0 (0) |

Rate difference (treatment - control), IC90 [0.667; 1.000].

| arm | hybrid acc (80 round (i) + 1 R) | hybrid US$/run | hybrid US$/solved |
|---|---|---|---|
| nycode | 0.8683 | 0.0840 | 0.0967 |
| nycode-left-running-off | 0.8580 | 0.0844 | 0.0984 |

hybrid = the 80 other tasks are round (i) constants, not measured here. It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc 0.0103 IC90 [0.0082; 0.0123]; US$/solved ratio 0.9830 IC90 [0.9670; 1.0010].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 1.0000 | >= 0.8 | yes |
| 2_point_cps_ratio | 0.9830 | <= 1.25 | yes |

Mechanism (each arm needs 10 readable runs, the treatment 6 with the reminder, the control none):
- nycode: 9 runs with the reminder, 12 readable, 0 without pi.txt
- nycode-left-running-off: 0 runs with the reminder, 12 readable, 0 without pi.txt

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261223T233520/attempt-1: start=2026-12-23T23:37:25-03:00 load=26.39 33.57 39.43
- 20261223T233520/attempt-1: end=2026-12-24T01:38:36-03:00 load=2.52 5.15 10.67

**Verdict: ADOTA**
ADOTA is a gate decision on 1 task of 81, chosen after seeing its data, not a general gain. One line in the system prompt changes the same decision in the probes (ADR-0068).
