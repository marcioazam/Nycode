# Round (i) analysis

## TB 2.1

| Arm | runs | valid | pass@1 | US$/run | US$/solved | wall p50 | timeouts | tokens out/run |
|---|---|---|---|---|---|---|---|---|
| nycode | 324 | 324 | 0.861 | 0.0864 | 0.1004 | 40 | 10 | 4871 |
| cc-vanilla | 324 | 324 | 0.855 | 0.1361 | 0.1592 | 34 | 5 | 4444 |
| pi-vanilla | 324 | 324 | 0.793 | 0.0824 | 0.1039 | 30 | 13 | 4614 |

| Pair | reading | n | Δ acc [IC90] | P(Δ>0) | US$/solved ratio [IC90] | P(<1) |
|---|---|---|---|---|---|---|
| nycode vs cc-vanilla | symmetric | 81 | 0.006 [-0.040; 0.043] | 0.579 | 0.630 [0.557; 0.713] | 1.000 |
| nycode vs cc-vanilla | bench | 81 | 0.006 [-0.040; 0.043] | 0.579 | 0.630 [0.557; 0.713] | 1.000 |
| nycode vs pi-vanilla | symmetric | 81 | 0.068 [0.025; 0.114] | 0.994 | 0.966 [0.840; 1.135] | 0.665 |
| nycode vs pi-vanilla | bench | 81 | 0.068 [0.025; 0.114] | 0.994 | 0.966 [0.840; 1.135] | 0.665 |

Tasks where nycode is below the best reference:

| Task | nycode | cc | pi | gap | US$ nycode / cc / pi |
|---|---|---|---|---|---|
| make-doom-for-mips | 0 | 1 | 0.25 | 1 | 0.673 / 0.733 / 0.668 |
| install-windows-3.11 | 0.25 | 1 | 0.25 | 0.75 | 0.488 / 0.669 / 0.766 |
| train-fasttext | 0 | 0 | 0.75 | 0.75 | 0.105 / 0.117 / 0.079 |
| break-filter-js-from-html | 0.50 | 1 | 0 | 0.50 | 0.346 / 0.841 / 0.001 |
| torch-pipeline-parallelism | 0.50 | 1 | 1 | 0.50 | 0.031 / 0.060 / 0.034 |
| dna-assembly | 0.50 | 0.75 | 0.75 | 0.25 | 0.116 / 0.163 / 0.117 |
| model-extraction-relu-logits | 0.75 | 1 | 1 | 0.25 | 0.035 / 0.066 / 0.036 |
| sam-cell-seg | 0.75 | 1 | 0.75 | 0.25 | 0.044 / 0.115 / 0.043 |

## Internal suites

| Group | Arm | tasks | pass@1 | US$/run |
|---|---|---|---|---|
| s1-sec | nycode | 8 | 1 | 0.0053 |
| s1-sec | cc-vanilla | 8 | 0.875 | 0.0345 |
| s1-sec | pi-vanilla | 8 | 0.875 | 0.0073 |
| s11 | nycode | 2 | 0.667 | 0.0210 |
| s11 | cc-vanilla | 2 | 1 | 0.0530 |
| s11 | pi-vanilla | 2 | 0.667 | 0.0146 |
| s4 | nycode | 12 | 0.917 | 0.0228 |
| s4 | cc-vanilla | 12 | 0.972 | 0.0546 |
| s4 | pi-vanilla | 12 | 0.944 | 0.0254 |
| s5 | nycode | 10 | 0.933 | 0.0328 |
| s5 | cc-vanilla | 10 | 1 | 0.0764 |
| s5 | pi-vanilla | 10 | 0.933 | 0.0362 |
| s8 | nycode | 12 | 1 | 0.1397 |
| s8 | cc-vanilla | 12 | 1 | 0.2208 |
| s8 | pi-vanilla | 12 | 1 | 0.1477 |
| s9 | nycode | 6 | 0.833 | 0.0301 |
| s9 | cc-vanilla | 6 | 0.833 | 0.0687 |
| s9 | pi-vanilla | 6 | 0.833 | 0.0350 |

| Pair (pooled internal) | reading | n | Δ acc [IC90] | P(Δ>0) | US$/solved ratio [IC90] | P(<1) |
|---|---|---|---|---|---|---|
| nycode vs cc-vanilla | symmetric | 50 | -0.020 [-0.067; 0.027] | 0.217 | 0.534 [0.472; 0.588] | 1.000 |
| nycode vs cc-vanilla | bench | 50 | -0.020 [-0.067; 0.027] | 0.217 | 0.534 [0.472; 0.588] | 1.000 |
| nycode vs pi-vanilla | symmetric | 50 | 0.013 [-0.013; 0.060] | 0.605 | 0.916 [0.870; 0.956] | 1.000 |
| nycode vs pi-vanilla | bench | 50 | 0.013 [-0.013; 0.060] | 0.605 | 0.916 [0.870; 0.956] | 1.000 |
