# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **CONCURRENT** | Pré-registro: `d4c5791943c7afaf` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| nycode | 81/81 | 2.0 | 79.6% | [76.1%, 83.1%] | ±3.5 pp | [71.6%, 85.2%] | 94.7% | 72.8% | 0.0899 [0.073, 0.115] | 0.1129 [0.086, 0.145] | 0.0% | PRECISÃO OK |
| nycode-h11-h16-h23 | 81/81 | 2.0 | 80.9% | [77.4%, 84.4%] | ±3.5 pp | [72.8%, 85.8%] | 94.7% | 74.1% | 0.0886 [0.069, 0.119] | 0.1096 [0.081, 0.143] | 0.0% | PRECISÃO OK |
| nycode-h17 | 81/81 | 2.0 | 83.3% | [79.8%, 86.8%] | ±3.5 pp | [75.3%, 88.3%] | 96.6% | 77.8% | 0.0901 [0.072, 0.117] | 0.1081 [0.081, 0.140] | 0.0% | PRECISÃO OK |
| nycode-h17-placebo | 81/81 | 2.0 | 79.6% | [76.1%, 83.1%] | ±3.5 pp | [71.6%, 85.2%] | 94.7% | 72.8% | 0.0867 [0.070, 0.112] | 0.1089 [0.082, 0.140] | 0.0% | PRECISÃO OK |
| nycode-h20 | 81/81 | 2.0 | 84.0% | [80.5%, 87.4%] | ±3.5 pp | [76.5%, 88.3%] | 95.8% | 77.8% | 0.0913 [0.072, 0.119] | 0.1087 [0.081, 0.141] | 0.0% | PRECISÃO OK |
| nycode-h22 | 81/81 | 2.0 | 80.2% | [76.7%, 83.8%] | ±3.5 pp | [72.2%, 85.2%] | 93.5% | 72.8% | 0.1025 [0.080, 0.135] | 0.1277 [0.093, 0.168] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| nycode-h11-h16-h23 | 81 | -1.2 pp [-7.4, +2.5] | 0.301 | 1.000 | 1.03× [0.90, 1.19] | -3.0% | 0.343 | 1.2 | +0 / −2 | **INCONCLUSIVE** |
| nycode-h17 | 81 | -3.7 pp [-8.0, -1.2] | 0.024 | 1.000 | 1.04× [0.94, 1.17] | -4.5% | 0.245 | 1.1 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h17-placebo | 81 | +0.0 pp [-4.3, +3.1] | 0.443 | 1.000 | 1.04× [0.88, 1.21] | -3.7% | 0.337 | 1.3 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h20 | 81 | -4.3 pp [-8.6, -1.2] | 0.014 | 1.000 | 1.04× [0.90, 1.20] | -3.9% | 0.318 | 1.1 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h22 | 81 | -0.6 pp [-5.6, +2.5] | 0.361 | 0.656 | 0.88× [0.77, 1.02] | 11.6% | 0.924 | 1.8 | +0 / −1 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: nycode-h20 (84.0%, US$ 0.091), nycode-h17 (83.3%, US$ 0.090), nycode-h11-h16-h23 (80.9%, US$ 0.089), nycode-h17-placebo (79.6%, US$ 0.087)
- Por `US$/acerto`: nycode-h20 (84.0%, US$ 0.109), nycode-h17 (83.3%, US$ 0.108)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| nycode | 36.9/294.5 | 0.2/20.4/3.1 | n/a | 7.1 | 13.9% | n/a | 0.0% | 3.3% | 496/529 (reg=0) | - | 0 |
| nycode-h11-h16-h23 | 36.4/322.0 | 0.2/18.5/2.6 | n/a | 7.6 | 12.4% | n/a | 0.6% | 2.5% | 504/537 (reg=0) | - | 0 |
| nycode-h17 | 42.9/312.4 | 0.2/20.8/8.2 | n/a | 7.8 | 13.2% | n/a | 0.0% | 1.9% | 512/535 (reg=0) | - | 0 |
| nycode-h17-placebo | 39.4/316.8 | 0.2/19.6/4.6 | n/a | 7.0 | 12.8% | n/a | 0.0% | 3.9% | 498/524 (reg=0) | - | 0 |
| nycode-h20 | 39.5/315.6 | 0.2/20.4/5.7 | n/a | 8.2 | 11.2% | n/a | 0.0% | 4.5% | 519/541 (reg=0) | - | 0 |
| nycode-h22 | 34.9/365.4 | 0.2/19.3/6.1 | n/a | 8.0 | 12.1% | n/a | 0.6% | 3.2% | 496/531 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
