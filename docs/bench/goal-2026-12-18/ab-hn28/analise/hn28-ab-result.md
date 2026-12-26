# H-N28 A/B (a request that fixes a past date): H-N28 ADOTA

- PR head `c3c737398935` (pinned by the driver); k = 20 per arm in two tasks; model claude-sonnet-5-5, effort medium.
- Control: the same bundle without the sentence. The two tasks are the only ones of the 89 of Terminal-Bench 2.1 whose request changes.

| task | arm | passes | mean US$ | median wall s | mean turns | agent timeouts | first request |
|---|---|---|---|---|---|---|---|
| mteb-leaderboard (H-N28, target) | nycode | 20/20 | 0.0789 | 463 | 10.4 | 0 | +52 tokens |
| mteb-leaderboard (H-N28, target) | nycode-traits-off | 5/20 | 0.0510 | 256 | 9.5 | 0 |  |
| sparql-university (H-N28, guard) | nycode | 18/20 | 0.0498 | 25 | 4.8 | 0 | +52 tokens |
| sparql-university (H-N28, guard) | nycode-traits-off | 20/20 | 0.0538 | 30 | 5.0 | 0 |  |

## H-N28, a past date: ADOTA

- Rate difference in `mteb-leaderboard` (treatment - control), IC90 [0.600; 0.900].
- With the 80 other tasks as round (i) constants (the arithmetic of the decision, never a score): delta acc 0.0093 IC90 [0.0074; 0.0111]; US$/solved ratio 0.9932 IC90 [0.9902; 0.9964].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 1.0000 | >= 0.8 | yes |
| 2_point_cps_ratio | 0.9932 | <= 1.25 | yes |
| 3_no_guard_veto | -2 | treatment - control guard passes > -3 | yes |

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261223T210207/attempt-1: start=2026-12-23T21:03:19-03:00 load=33.18 53.57 54.16
- 20261223T210207/attempt-1: end=2026-12-23T23:34:57-03:00 load=34.55 34.87 40.57

ADOTA is a gate decision on 1 task of 81, chosen after seeing its data, not a general gain. Outside the benchmark (emulator): three requests with a past date passed 20 of 20 with the sentence and 9 of 20 without (cycle 46)
