# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `d4c5791943c7afaf` | Integridade das pontuações (`SCORE_INTEGRITY`): **FAIL**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 81/81 | 2.0 | 84.0% | [81.1%, 86.8%] | ±2.9 pp | [75.9%, 88.9%] | 97.8% | 79.0% | 0.1521 [0.123, 0.193] | 0.1811 [0.140, 0.227] | 0.0% | PRECISÃO OK |
| nycode | 81/81 | 2.0 | 79.6% | [76.1%, 83.1%] | ±3.5 pp | [71.6%, 85.2%] | 94.7% | 72.8% | 0.0899 [0.073, 0.115] | 0.1129 [0.086, 0.145] | 0.0% | PRECISÃO OK |
| nycode-h11-h16-h23 | 81/81 | 2.0 | 80.9% | [77.4%, 84.4%] | ±3.5 pp | [72.8%, 85.8%] | 94.7% | 74.1% | 0.0886 [0.069, 0.119] | 0.1096 [0.081, 0.143] | 0.0% | PRECISÃO OK |
| nycode-h17 | 81/81 | 2.0 | 83.3% | [79.8%, 86.8%] | ±3.5 pp | [75.3%, 88.3%] | 96.6% | 77.8% | 0.0901 [0.072, 0.117] | 0.1081 [0.081, 0.140] | 0.0% | PRECISÃO OK |
| nycode-h17-placebo | 81/81 | 2.0 | 79.6% | [76.1%, 83.1%] | ±3.5 pp | [71.6%, 85.2%] | 94.7% | 72.8% | 0.0867 [0.070, 0.112] | 0.1089 [0.082, 0.140] | 0.0% | PRECISÃO OK |
| nycode-h20 | 81/81 | 2.0 | 84.0% | [80.5%, 87.4%] | ±3.5 pp | [76.5%, 88.3%] | 95.8% | 77.8% | 0.0913 [0.072, 0.119] | 0.1087 [0.081, 0.141] | 0.0% | PRECISÃO OK |
| nycode-h22 | 81/81 | 2.0 | 80.2% | [76.7%, 83.8%] | ±3.5 pp | [72.2%, 85.2%] | 93.5% | 72.8% | 0.1025 [0.080, 0.135] | 0.1277 [0.093, 0.168] | 0.0% | PRECISÃO OK |
| pi-vanilla | 81/81 | 2.0 | 84.6% | [81.1%, 88.1%] | ±3.5 pp | [77.2%, 88.9%] | 94.4% | 77.8% | 0.0792 [0.062, 0.106] | 0.0937 [0.069, 0.122] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode-h22 vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| cc-vanilla | 81 | -3.7 pp [-9.9, +0.0] | 0.078 | 0.922 | 0.70× [0.60, 0.83] | 29.5% | 1.000 | 86033.2 | +0 / −2 | **INCONCLUSIVE** |
| nycode | 81 | +0.6 pp [-3.7, +4.3] | 0.541 | 1.000 | 1.13× [0.98, 1.30] | -13.1% | 0.076 | 1.0 | +1 / −0 | **INCONCLUSIVE** |
| nycode-h11-h16-h23 | 81 | -0.6 pp [-6.8, +3.1] | 0.385 | 1.000 | 1.17× [0.99, 1.39] | -16.5% | 0.057 | 1.0 | +0 / −2 | **INCONCLUSIVE** |
| nycode-h17 | 81 | -3.1 pp [-7.4, +0.0] | 0.075 | 1.000 | 1.18× [1.05, 1.33] | -18.1% | 0.013 | 1.0 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h17-placebo | 81 | +0.6 pp [-4.3, +4.3] | 0.548 | 1.000 | 1.17× [0.99, 1.40] | -17.2% | 0.065 | 1.0 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h20 | 81 | -3.7 pp [-9.3, +0.6] | 0.079 | 1.000 | 1.17× [1.06, 1.32] | -17.4% | 0.004 | 1.0 | +1 / −1 | **INCONCLUSIVE** |
| pi-vanilla | 81 | -4.3 pp [-11.7, +1.9] | 0.126 | 1.000 | 1.36× [1.15, 1.65] | -36.3% | 0.000 | 1.0 | +3 / −3 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: pi-vanilla (84.6%, US$ 0.079)
- Por `US$/acerto`: pi-vanilla (84.6%, US$ 0.094)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 47.0/765.2 | n/a/n/a/n/a | n/a | 8.4 | 10.2% | n/a | 0.0% | 0.0% | 204/213 (reg=0) | - | 0 |
| nycode | 36.9/294.5 | 0.2/20.4/3.1 | n/a | 7.1 | 13.9% | n/a | 0.0% | 3.3% | 496/529 (reg=0) | - | 0 |
| nycode-h11-h16-h23 | 36.4/322.0 | 0.2/18.5/2.6 | n/a | 7.6 | 12.4% | n/a | 0.6% | 2.5% | 504/537 (reg=0) | - | 0 |
| nycode-h17 | 42.9/312.4 | 0.2/20.8/8.2 | n/a | 7.8 | 13.2% | n/a | 0.0% | 1.9% | 512/535 (reg=0) | - | 0 |
| nycode-h17-placebo | 39.4/316.8 | 0.2/19.6/4.6 | n/a | 7.0 | 12.8% | n/a | 0.0% | 3.9% | 498/524 (reg=0) | - | 0 |
| nycode-h20 | 39.5/315.6 | 0.2/20.4/5.7 | n/a | 8.2 | 11.2% | n/a | 0.0% | 4.5% | 519/541 (reg=0) | - | 0 |
| nycode-h22 | 34.9/365.4 | 0.2/19.3/6.1 | n/a | 8.0 | 12.1% | n/a | 0.6% | 3.2% | 496/531 (reg=0) | - | 0 |
| pi-vanilla | 34.8/373.0 | 0.1/17.2/3.5 | n/a | 6.9 | 14.0% | n/a | 0.0% | 0.0% | 515/546 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **FAIL**

- FALHA: cc-vanilla: 97/160 runs missing verifier output
- FALHA: cc-vanilla: 97/160 runs missing sota_provenance.json
