# H-N13 A/B (a note on a call refused for a missing argument): ADOTA

- PR head `300fc2298d87` (pinned by the driver); one task, `terminal-bench/mteb-retrieve`; k = 20 per arm; model claude-sonnet-5-5, effort medium.
- Constants of the other 80 tasks (round (i)): S_RATE 69.750, S_COST 6.989.

| arm | passes | mean US$ | median wall s | agent timeouts | runs with the note (passes) | saw the signature or help (passes) |
|---|---|---|---|---|---|---|
| nycode | 19/20 | 0.0188 | 49 | 0 | 20 (19) | 20 (19) |
| nycode-arg-note-off | 0/20 | 0.0123 | 38 | 0 | 0 (0) | 0 (0) |

Rate difference (treatment - control), IC90 [0.850; 1.000].

| arm | hybrid acc (80 round (i) + 1 R) | hybrid US$/run | hybrid US$/solved |
|---|---|---|---|
| nycode | 0.8728 | 0.0865 | 0.0991 |
| nycode-arg-note-off | 0.8611 | 0.0864 | 0.1004 |

hybrid = the 80 other tasks are round (i) constants, not measured here. It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc 0.0117 IC90 [0.0105; 0.0123]; US$/solved ratio 0.9875 IC90 [0.9867; 0.9888].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 1.0000 | >= 0.8 | yes |
| 2_point_cps_ratio | 0.9875 | <= 1.25 | yes |

Mechanism (each arm needs 18 readable runs, the treatment 10 with the note, the control none):
- nycode: 20 runs with the note, 20 readable, 0 without pi.txt
- nycode-arg-note-off: 0 runs with the note, 20 readable, 0 without pi.txt

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261223T054840/attempt-1: start=2026-12-23T05:49:40-03:00 load=66.42 66.08 62.18
- 20261223T054840/attempt-1: end=2026-12-23T06:24:21-03:00 load=53.90 42.41 44.78

**Verdict: ADOTA**
ADOTA is a gate decision on 1 task of 81, not a general gain.
