# H-N10 A/B (a crash hidden by a pipe): ADOTA

- PR head `4506c4539353` (pinned by the driver); R = `terminal-bench/custom-memory-heap-crash`; k = 20 per arm; model claude-sonnet-5-5, effort medium.
- Constants outside R (round (i), 80 tasks): S_RATE 69.000, S_COST 6.961.

| R task | arm | passes | rate | mean US$ | median wall s | agent timeouts | runs with the note | other way (runs, passes) | no other way (runs, passes) |
|---|---|---|---|---|---|---|---|---|---|
| custom-memory-heap-crash | nycode | 20/20 | 1 | 0.0486 | 34 | 0 | 20 (20 pass) | 20, 20 | 0, 0 |
| custom-memory-heap-crash | nycode-pipe-crash-off | 13/20 | 0.650 | 0.0529 | 33 | 0 | 0 (0 pass) | 13, 13 | 7, 0 |

Rate difference (treatment - control), IC90: custom-memory-heap-crash [0.200; 0.550].

| Arm | hybrid acc (80 round (i) + 1 R) | hybrid US$/run | hybrid US$/solved | R US$/solved | guard passes |
|---|---|---|---|---|---|
| nycode | 0.8642 | 0.0865 | 0.1001 | 0.0486 | 98/100 |
| nycode-pipe-crash-off | 0.8599 | 0.0866 | 0.1007 | 0.0814 | 98/100 |

hybrid = the 80 tasks outside R are round (i) constants, not measured here; only the R task is measured (A/B). It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Delta acc (treatment - control) 0.0043 IC90 [0.0025; 0.0068]; US$/solved ratio 0.9944 IC90 [0.9916; 0.9972].

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_delta_acc_gt_0 | 0.9998 | >= 0.8 | yes |
| 2_point_cps_ratio | 0.9944 | <= 1.25 | yes |
| 3_no_guard_veto | 0 | treatment - control guard passes > -4 | yes |

Cost is not tested in R nor in the guard tasks (the aggregate tolerates 35.0x the control cost in R). A null effect is adopted in about 14% of A/Bs of this size (prereg, Poder). Descriptive:
- R-only US$/solved ratio (treatment / control) 0.5972, IC90 [0.4152; 0.8358] (0 undefined draws).
- Guard tasks, mean US$ per run: treatment 0.0646, control 0.0637; ratio 1.0138.

Pipeline note in the R runs (a stripped output line matching the note; each arm needs 18 readable runs, the treatment 10 with the note, the control none):
- nycode: 20 runs with the note, 20 readable (0 R runs without pi.txt)
- nycode-pipe-crash-off: 0 runs with the note, 20 readable (0 R runs without pi.txt)

R trials without pi.txt: treatment 0, control 0.

| Guard task | arm | passes | mean US$ | runs with the note | passes with the note |
|---|---|---|---|---|---|
| extract-elf | nycode | 20/20 | 0.0146 | 0 | 0 |
| extract-elf | nycode-pipe-crash-off | 20/20 | 0.0144 | 0 | 0 |
| gpt2-codegolf | nycode | 18/20 | 0.1666 | 1 | 1 |
| gpt2-codegolf | nycode-pipe-crash-off | 18/20 | 0.1686 | 0 | 0 |
| pypi-server | nycode | 20/20 | 0.0142 | 0 | 0 |
| pypi-server | nycode-pipe-crash-off | 20/20 | 0.0139 | 0 | 0 |
| vulnerable-secret | nycode | 20/20 | 0.0585 | 0 | 0 |
| vulnerable-secret | nycode-pipe-crash-off | 20/20 | 0.0560 | 0 | 0 |
| write-compressor | nycode | 20/20 | 0.0692 | 6 | 6 |
| write-compressor | nycode-pipe-crash-off | 20/20 | 0.0658 | 0 | 0 |

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261223T002621/attempt-1: start=2026-12-23T00:32:35-03:00 load=79.20 72.06 57.87
- 20261223T002621/attempt-1: end=2026-12-23T02:41:42-03:00 load=108.60 94.36 79.54

**Verdict: ADOTA**
ADOTA is a gate decision on 1 task of 81, not a general gain.
