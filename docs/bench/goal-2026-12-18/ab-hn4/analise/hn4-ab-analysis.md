# H-N4 A/B analysis

TB tasks 81 = 76 outside R (round (i)) + 5 in R (A/B); non-R tasks without a valid round (i) run: none; round (i) cells without a row: 0

| Arm | TB acc | TB US$/run | TB US$/acerto | R acc | R US$/run |
|---|---|---|---|---|---|
| nycode | 0.8673 | 0.0894 | 0.1031 | 0.9000 | 0.1718 |
| nycode-fallback-low | 0.8599 | 0.0846 | 0.0984 | 0.7800 | 0.0940 |

US$/acerto ratio (treatment/control): 0.9544; delta acc TB -0.0074 IC90 [-0.0370; -0.0074]

| Condition | value | rule | ok |
|---|---|---|---|
| 1_p_ratio_lt_1 | 0.6738 | >= 0.8 | nao |
| 2_ic90_lower_delta_acc_tb | -0.0370 | > -0.03 | nao |
| 3_guard_delta_acc_r | -0.1200 | >= -0.1 | nao |

**Verdict: NAO ADOTA**
