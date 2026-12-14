# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `302b31b8b32ff79e` | Integridade das pontuações (`SCORE_INTEGRITY`): **FAIL**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 81/81 | 2.0 | 84.0% | [81.1%, 86.8%] | ±2.9 pp | [75.9%, 88.9%] | 97.8% | 79.0% | 0.1521 [0.123, 0.193] | 0.1811 [0.140, 0.227] | 0.0% | PRECISÃO OK |
| nycode | 81/81 | 2.0 | 79.0% | [74.6%, 83.4%] | ±4.4 pp | [71.0%, 84.0%] | 89.4% | 69.1% | 0.0960 [0.074, 0.131] | 0.1214 [0.086, 0.166] | 0.0% | PRECISÃO INSUFICIENTE (falta n=2, k=3) |
| nycode-ponytail-off | 81/81 | 2.0 | 80.9% | [77.7%, 84.0%] | ±3.2 pp | [72.8%, 86.4%] | 96.2% | 75.9% | 0.1072 [0.085, 0.141] | 0.1326 [0.097, 0.174] | 1.2% | PRECISÃO OK |
| pi-vanilla | 81/81 | 2.0 | 84.6% | [81.1%, 88.1%] | ±3.5 pp | [77.2%, 88.9%] | 94.4% | 77.8% | 0.0792 [0.062, 0.106] | 0.0937 [0.069, 0.122] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| cc-vanilla | 81 | -4.9 pp [-9.9, -0.6] | 0.033 | 0.968 | 0.67× [0.55, 0.81] | 33.0% | 0.999 | 67359.4 | +1 / −0 | **INCONCLUSIVE** |
| nycode-ponytail-off | 79 | -1.9 pp [-7.6, +2.5] | 0.221 | 0.779 | 0.92× [0.73, 1.15] | 8.0% | 0.735 | 1.4 | +0 / −0 | **INCONCLUSIVE** |
| pi-vanilla | 81 | -5.6 pp [-11.7, +0.0] | 0.063 | 1.000 | 1.30× [1.07, 1.58] | -29.6% | 0.010 | 1.0 | +3 / −1 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: pi-vanilla (84.6%, US$ 0.079)
- Por `US$/acerto`: pi-vanilla (84.6%, US$ 0.094)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 47.0/765.2 | n/a/n/a/n/a | n/a | 8.4 | 10.2% | n/a | 0.0% | 0.0% | 204/213 (reg=0) | - | 0 |
| nycode | 43.5/339.2 | 0.2/21.4/7.5 | n/a | 7.7 | 13.8% | n/a | 0.0% | 4.5% | 507/535 (reg=0) | - | 0 |
| nycode-ponytail-off | 39.5/314.6 | 0.2/22.5/3.3 | n/a | 8.1 | 15.5% | n/a | 0.0% | 2.7% | 488/509 (reg=0) | - | 0 |
| pi-vanilla | 34.8/373.0 | 0.1/17.2/3.5 | n/a | 6.9 | 14.0% | n/a | 0.0% | 0.0% | 515/546 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **FAIL**

- FALHA: cc-vanilla: 97/160 runs missing verifier output
- FALHA: cc-vanilla: 97/160 runs missing sota_provenance.json
