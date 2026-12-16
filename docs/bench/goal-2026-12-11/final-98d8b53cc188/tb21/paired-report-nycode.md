# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `1a366b89b8a3a0cb` | Integridade das pontuações (`SCORE_INTEGRITY`): **FAIL**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 81/81 | 2.0 | 84.0% | [81.1%, 86.8%] | ±2.9 pp | [75.9%, 88.9%] | 97.8% | 79.0% | 0.1521 [0.123, 0.193] | 0.1811 [0.140, 0.227] | 0.0% | PRECISÃO OK |
| nycode | 81/81 | 2.0 | 82.7% | [79.8%, 85.6%] | ±2.9 pp | [74.7%, 87.7%] | 97.5% | 77.8% | 0.0886 [0.070, 0.115] | 0.1072 [0.081, 0.138] | 0.0% | PRECISÃO OK |
| pi-vanilla | 81/81 | 2.0 | 84.6% | [81.1%, 88.1%] | ±3.5 pp | [77.2%, 88.9%] | 94.4% | 77.8% | 0.0792 [0.062, 0.106] | 0.0937 [0.069, 0.122] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| cc-vanilla | 81 | -1.2 pp [-6.2, +3.1] | 0.279 | 0.721 | 0.59× [0.51, 0.68] | 40.8% | 1.000 | 85264.7 | +2 / −0 | **INCONCLUSIVE** |
| pi-vanilla | 81 | -1.9 pp [-8.0, +3.7] | 0.262 | 1.000 | 1.14× [0.97, 1.38] | -14.4% | 0.092 | 1.0 | +3 / −2 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: pi-vanilla (84.6%, US$ 0.079)
- Por `US$/acerto`: pi-vanilla (84.6%, US$ 0.094)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 47.0/765.2 | n/a/n/a/n/a | n/a | 8.4 | 10.2% | n/a | 0.0% | 0.0% | 204/213 (reg=0) | - | 0 |
| nycode | 40.2/306.6 | 0.2/21.9/3.9 | n/a | 7.2 | 14.0% | n/a | 0.0% | 3.9% | 517/539 (reg=0) | - | 0 |
| pi-vanilla | 34.8/373.0 | 0.1/17.2/3.5 | n/a | 6.9 | 14.0% | n/a | 0.0% | 0.0% | 515/546 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **FAIL**

- FALHA: cc-vanilla: 97/160 runs missing verifier output
- FALHA: cc-vanilla: 97/160 runs missing sota_provenance.json
