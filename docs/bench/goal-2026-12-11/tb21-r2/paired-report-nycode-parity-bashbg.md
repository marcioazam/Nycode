# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `28f39cc7dcc8f35b` | Integridade das pontuações (`SCORE_INTEGRITY`): **FAIL**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 81/81 | 2.0 | 84.0% | [81.1%, 86.8%] | ±2.9 pp | [75.9%, 88.9%] | 97.8% | 79.0% | 0.1521 [0.123, 0.193] | 0.1811 [0.140, 0.227] | 0.0% | PRECISÃO OK |
| nycode | 81/81 | 2.0 | 80.2% | [78.2%, 82.3%] | ±2.0 pp | [71.6%, 85.8%] | 99.9% | 77.8% | 0.0948 [0.075, 0.124] | 0.1182 [0.087, 0.155] | 0.0% | PRECISÃO OK |
| nycode-bashbg | 81/81 | 2.0 | 77.2% | [74.1%, 80.2%] | ±3.0 pp | [68.5%, 82.7%] | 96.9% | 71.6% | 0.1065 [0.079, 0.151] | 0.1380 [0.094, 0.190] | 0.0% | PRECISÃO OK |
| nycode-parity-bashbg | 81/81 | 2.0 | 79.6% | [76.5%, 82.8%] | ±3.1 pp | [71.0%, 85.2%] | 96.4% | 73.8% | 0.1065 [0.080, 0.151] | 0.1337 [0.092, 0.183] | 0.6% | PRECISÃO OK |
| nycode-verify | 81/81 | 2.0 | 84.0% | [80.5%, 87.4%] | ±3.5 pp | [76.5%, 88.3%] | 95.9% | 77.8% | 0.1004 [0.076, 0.141] | 0.1196 [0.083, 0.164] | 0.0% | PRECISÃO OK |
| nycode-verify-bashbg | 81/81 | 2.0 | 77.8% | [74.3%, 81.3%] | ±3.5 pp | [69.8%, 83.3%] | 93.4% | 70.4% | 0.0998 [0.077, 0.139] | 0.1283 [0.090, 0.174] | 0.0% | PRECISÃO OK |
| pi-vanilla | 81/81 | 2.0 | 84.6% | [81.1%, 88.1%] | ±3.5 pp | [77.2%, 88.9%] | 94.4% | 77.8% | 0.0792 [0.062, 0.106] | 0.0937 [0.069, 0.122] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode-parity-bashbg vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| cc-vanilla | 80 | -4.4 pp [-10.0, +0.0] | 0.073 | 0.927 | 0.69× [0.57, 0.81] | 31.2% | 1.000 | 5173.0 | +2 / −2 | **INCONCLUSIVE** |
| nycode | 80 | -0.6 pp [-5.6, +2.5] | 0.351 | 1.000 | 1.01× [0.83, 1.21] | -1.2% | 0.448 | 1.1 | +1 / −1 | **INCONCLUSIVE** |
| nycode-bashbg | 80 | +2.5 pp [-3.1, +7.5] | 0.744 | 0.520 | 0.85× [0.65, 1.10] | 14.8% | 0.827 | 1.0 | +3 / −1 | **INCONCLUSIVE** |
| nycode-verify | 80 | -4.4 pp [-11.2, +0.6] | 0.095 | 1.000 | 1.09× [0.93, 1.27] | -8.8% | 0.180 | 1.0 | +1 / −3 | **INCONCLUSIVE** |
| nycode-verify-bashbg | 80 | +1.9 pp [-3.8, +6.9] | 0.689 | 0.933 | 1.00× [0.87, 1.15] | -0.2% | 0.464 | 1.0 | +1 / −1 | **INCONCLUSIVE** |
| pi-vanilla | 80 | -6.2 pp [-13.1, -0.6] | 0.037 | 1.000 | 1.25× [1.10, 1.43] | -24.5% | 0.001 | 1.0 | +2 / −3 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: pi-vanilla (84.6%, US$ 0.079)
- Por `US$/acerto`: pi-vanilla (84.6%, US$ 0.094)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 47.0/765.2 | n/a/n/a/n/a | n/a | 8.4 | 10.2% | n/a | 0.0% | 0.0% | 204/213 (reg=0) | - | 0 |
| nycode | 42.1/348.2 | 0.2/21.2/4.3 | n/a | 6.9 | 14.1% | n/a | 0.7% | 2.7% | 506/527 (reg=0) | - | 0 |
| nycode-bashbg | 42.7/308.6 | 0.2/20.6/4.4 | n/a | 7.7 | 15.3% | n/a | 1.3% | 4.6% | 498/529 (reg=0) | - | 0 |
| nycode-parity-bashbg | 38.1/332.4 | 0.2/22.2/2.1 | n/a | 7.4 | 13.5% | n/a | 0.7% | 3.9% | 502/531 (reg=0) | - | 0 |
| nycode-verify | 42.4/313.2 | 0.2/21.5/4.8 | n/a | 7.9 | 13.1% | n/a | 0.0% | 3.3% | 504/525 (reg=0) | - | 0 |
| nycode-verify-bashbg | 41.4/359.2 | 0.2/22.3/5.0 | n/a | 7.3 | 13.8% | n/a | 1.3% | 4.6% | 486/517 (reg=0) | - | 0 |
| pi-vanilla | 34.8/373.0 | 0.1/17.2/3.5 | n/a | 6.9 | 14.0% | n/a | 0.0% | 0.0% | 515/546 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **FAIL**

- FALHA: cc-vanilla: 97/160 runs missing verifier output
- FALHA: cc-vanilla: 97/160 runs missing sota_provenance.json
