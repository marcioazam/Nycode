# H-N11 A/B (lost turns and rewritten cache): ADOTA

- PR head `f4a7d2cfbb1f` (pinned by the driver); k = 20 per arm; model claude-sonnet-5-5, effort medium; 7 R tasks and 6 guard tasks.
- Constants outside R (round (i), 74 tasks): S_RATE 62.750, S_COST 6.749 (cost_usd alone 6.722).
- Cost of a run = cost_usd + its cache refreshes (`cache_warm`), which cost_usd leaves out.

**Measured cost ratio in R (treatment / control, sum of the task means): 0.8593, IC90 [0.8168; 0.9042].** Passes in R 136 vs 139 of 140.

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_cps_ratio_lt_1 | 0.9606 | >= 0.8 | yes |
| 2_p_delta_acc_gt_minus_half_pp | 0.9929 | >= 0.8 | yes |
| 3_no_guard_pass_veto | 0 | treatment - control guard passes > -4 | yes |
| 4_no_guard_cost_veto | 0.9605 | guard cost ratio <= 1.05 | yes |

| Arm | hybrid acc (74 round (i) + 7 R) | hybrid US$/run | hybrid US$/solved | guard passes |
|---|---|---|---|---|
| nycode | 0.8586 | 0.0862 | 0.1004 | 120/120 |
| nycode-savings-off | 0.8605 | 0.0867 | 0.1007 | 120/120 |

hybrid = the 74 tasks outside R are round (i) constants, not measured here; only the R tasks are measured (A/B). It is the decision's arithmetic, not a TB accuracy or cost aggregate: never quote it as one (prereg, Relato).

Hybrid delta acc (treatment - control) -0.0019 IC90 [-0.0043; 0.0000]; US$/solved ratio 0.9967 IC90 [0.9937; 0.9998].
With cost_usd alone (does not decide): R cost ratio 0.8593 IC90 [0.8168; 0.9042], hybrid US$/solved ratio 0.9967, P(< 1) 0.9613, guard cost ratio 0.9605.
Guard cost ratio (geometric mean over the tasks) 0.9605 IC90 [0.9289; 0.9918].
A null effect is adopted in about 20% of A/Bs of this size (prereg, Poder).

| R task | cost ratio | IC90 |
|---|---|---|
| bn-fit-modify | 0.850 | [0.804; 0.900] |
| merge-diff-arc-agi-task | 1.135 | [1.019; 1.275] |
| regex-log | 0.853 | [0.803; 0.908] |
| sparql-university | 0.841 | [0.790; 0.899] |
| sqlite-db-truncate | 0.391 | [0.369; 0.415] |
| torch-tensor-parallelism | 1.146 | [1.053; 1.242] |
| write-compressor | 0.998 | [0.834; 1.186] |

Descriptive, per task and arm. Lost = messages per run spent on a listed program that is missing; refreshes = count (US$), runs with one decided by the extension; after a pause = requests after a refreshed pause that read the whole earlier prompt; first request in tokens, with the cut expected from the provider's count of the image's line.

| Task | arm | passes | US$ | cost_usd | wall s | timeouts | turns | lost | installs | refreshes | after a pause | first request |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bn-fit-modify | nycode | 20/20 | 0.0213 | 0.0213 | 15 | 0 | 4.0 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2556 (-71, expected -71) |
| bn-fit-modify | nycode-savings-off | 19/20 | 0.0250 | 0.0250 | 19 | 0 | 5.6 | 0.75 | 0 | 0 (0.0000), 0 | 0/0 | 2627 |
| merge-diff-arc-agi-task | nycode | 20/20 | 0.0392 | 0.0392 | 52 | 0 | 8.5 | 0.35 | 18 | 0 (0.0000), 0 | 0/0 | 2678 (-56, expected -56) |
| merge-diff-arc-agi-task | nycode-savings-off | 20/20 | 0.0345 | 0.0345 | 51 | 0 | 8.1 | 0.60 | 20 | 0 (0.0000), 0 | 0/0 | 2734 |
| regex-log | nycode | 20/20 | 0.0203 | 0.0203 | 17 | 0 | 2.0 | 0.20 | 0 | 0 (0.0000), 0 | 0/0 | 2491 (-56, expected -56) |
| regex-log | nycode-savings-off | 20/20 | 0.0239 | 0.0239 | 19 | 0 | 2.6 | 0.95 | 0 | 0 (0.0000), 0 | 0/0 | 2547 |
| sparql-university | nycode | 17/20 | 0.0399 | 0.0399 | 17 | 0 | 4.2 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2540 (-56, expected -56) |
| sparql-university | nycode-savings-off | 20/20 | 0.0474 | 0.0474 | 25 | 0 | 4.6 | 0.45 | 0 | 0 (0.0000), 0 | 0/0 | 2596 |
| sqlite-db-truncate | nycode | 20/20 | 0.0206 | 0.0206 | 16 | 0 | 4.2 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2240 (-52, expected -52) |
| sqlite-db-truncate | nycode-savings-off | 20/20 | 0.0527 | 0.0527 | 19 | 0 | 4.1 | 1.00 | 0 | 0 (0.0000), 0 | 0/0 | 2292 |
| torch-tensor-parallelism | nycode | 19/20 | 0.0314 | 0.0314 | 24 | 0 | 4.3 | 0.85 | 0 | 0 (0.0000), 0 | 0/0 | 2617 (-56, expected -56) |
| torch-tensor-parallelism | nycode-savings-off | 20/20 | 0.0274 | 0.0274 | 17 | 0 | 3.1 | 0.85 | 0 | 0 (0.0000), 0 | 0/0 | 2673 |
| write-compressor | nycode | 20/20 | 0.0613 | 0.0613 | 39 | 0 | 6.2 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2255 (-66, expected -66) |
| write-compressor | nycode-savings-off | 20/20 | 0.0614 | 0.0614 | 39 | 0 | 6.6 | 1.50 | 0 | 0 (0.0000), 0 | 0/0 | 2321 |
| cobol-modernization | nycode | 20/20 | 0.0378 | 0.0378 | 21 | 0 | 4.3 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2601 (-59, expected -59) |
| cobol-modernization | nycode-savings-off | 20/20 | 0.0433 | 0.0433 | 23 | 0 | 4.3 | 0.15 | 0 | 0 (0.0000), 0 | 0/0 | 2660 |
| constraints-scheduling | nycode | 20/20 | 0.0224 | 0.0224 | 16 | 0 | 3.0 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 3120 (-62, expected -62) |
| constraints-scheduling | nycode-savings-off | 20/20 | 0.0227 | 0.0227 | 16 | 0 | 3.0 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 3182 |
| fix-code-vulnerability | nycode | 20/20 | 0.0235 | 0.0235 | 16 | 0 | 4.7 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 3587 (-54, expected -54) |
| fix-code-vulnerability | nycode-savings-off | 20/20 | 0.0254 | 0.0254 | 15 | 0 | 4.8 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 3641 |
| hf-model-inference | nycode | 20/20 | 0.0158 | 0.0158 | 38 | 0 | 3.0 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2591 (-52, expected -52) |
| hf-model-inference | nycode-savings-off | 20/20 | 0.0161 | 0.0161 | 41 | 0 | 3.0 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2643 |
| openssl-selfsigned-cert | nycode | 20/20 | 0.0160 | 0.0160 | 10 | 0 | 2.1 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2634 (-52, expected -52) |
| openssl-selfsigned-cert | nycode-savings-off | 20/20 | 0.0171 | 0.0171 | 11 | 0 | 2.1 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2686 |
| pypi-server | nycode | 20/20 | 0.0154 | 0.0154 | 20 | 0 | 3.5 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2386 (-56, expected -56) |
| pypi-server | nycode-savings-off | 20/20 | 0.0144 | 0.0144 | 20 | 0 | 3.0 | 0.00 | 0 | 0 (0.0000), 0 | 0/0 | 2442 |

Machine load (1, 5 and 15 min) at the start and at the end of each attempt:
- 20261224T220449/attempt-1: start=2026-12-24T22:04:52-03:00 load=1.09 1.89 3.31
- 20261224T220449/attempt-1: end=2026-12-25T00:23:27-03:00 load=3.00 3.54 3.50

**Verdict: ADOTA**
ADOTA is a gate decision on 7 tasks of 81, not a general gain.
