# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `631d4312b12ae811` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| nycode | 81/81 | 4.0 | 79.6% | [77.1%, 82.2%] | ±2.5 pp | [72.8%, 84.6%] | 99.1% | 64.2% | 0.0881 [0.072, 0.113] | 0.1106 [0.084, 0.142] | 0.0% | PRECISÃO OK |
| nycode-h11-h16-h23 | 81/81 | 2.0 | 80.9% | [77.4%, 84.4%] | ±3.5 pp | [72.8%, 85.8%] | 94.7% | 74.1% | 0.0886 [0.069, 0.119] | 0.1096 [0.081, 0.143] | 0.0% | PRECISÃO OK |
| nycode-h17 | 81/81 | 4.0 | 81.8% | [79.5%, 84.0%] | ±2.3 pp | [74.7%, 86.7%] | 99.7% | 69.1% | 0.0867 [0.070, 0.112] | 0.1060 [0.080, 0.137] | 0.0% | PRECISÃO OK |
| nycode-h17-placebo | 81/81 | 4.0 | 81.2% | [78.7%, 83.7%] | ±2.5 pp | [74.1%, 86.1%] | 99.5% | 67.9% | 0.0894 [0.072, 0.114] | 0.1101 [0.083, 0.141] | 0.0% | PRECISÃO OK |
| nycode-h20 | 81/81 | 4.0 | 82.4% | [80.0%, 84.8%] | ±2.4 pp | [75.6%, 87.0%] | 99.5% | 69.1% | 0.0996 [0.078, 0.131] | 0.1209 [0.089, 0.157] | 0.0% | PRECISÃO OK |
| nycode-h22 | 81/81 | 2.0 | 80.2% | [76.7%, 83.8%] | ±3.5 pp | [72.2%, 85.2%] | 93.5% | 72.8% | 0.1025 [0.080, 0.135] | 0.1277 [0.093, 0.168] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| nycode-h11-h16-h23 | 81 | -1.2 pp [-6.2, +2.5] | 0.310 | 1.000 | 1.01× [0.91, 1.13] | -0.9% | 0.426 | 1.1 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h17 | 81 | -2.2 pp [-5.2, +0.0] | 0.068 | 1.000 | 1.04× [0.97, 1.13] | -4.3% | 0.167 | 1.1 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h17-placebo | 81 | -1.5 pp [-4.6, +0.3] | 0.114 | 1.000 | 1.00× [0.90, 1.11] | -0.4% | 0.448 | 1.1 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h20 | 81 | -2.8 pp [-6.2, -0.3] | 0.050 | 0.950 | 0.91× [0.81, 1.03] | 8.5% | 0.879 | 1.4 | +0 / −0 | **INCONCLUSIVE** |
| nycode-h22 | 81 | -0.6 pp [-5.2, +3.1] | 0.377 | 0.623 | 0.87× [0.76, 0.99] | 13.4% | 0.972 | 1.4 | +0 / −0 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: nycode-h20 (82.4%, US$ 0.100), nycode-h17 (81.8%, US$ 0.087)
- Por `US$/acerto`: nycode-h20 (82.4%, US$ 0.121), nycode-h17 (81.8%, US$ 0.106)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| nycode | 39.5/307.5 | 0.2/20.5/3.8 | n/a | 7.1 | 13.8% | n/a | 0.0% | 2.9% | 1002/1068 (reg=0) | - | 0 |
| nycode-h11-h16-h23 | 36.4/322.0 | 0.2/18.5/2.6 | n/a | 7.6 | 12.4% | n/a | 0.6% | 2.5% | 504/537 (reg=0) | - | 0 |
| nycode-h17 | 42.5/369.5 | 0.2/20.7/7.8 | n/a | 7.3 | 13.4% | n/a | 0.0% | 2.9% | 1018/1068 (reg=0) | - | 0 |
| nycode-h17-placebo | 39.4/372.0 | 0.2/19.9/4.6 | n/a | 7.1 | 13.4% | n/a | 0.0% | 3.9% | 1018/1066 (reg=0) | - | 0 |
| nycode-h20 | 40.7/388.8 | 0.2/21.1/5.5 | n/a | 8.1 | 12.1% | n/a | 0.0% | 5.8% | 1032/1082 (reg=0) | - | 0 |
| nycode-h22 | 34.9/365.4 | 0.2/19.3/6.1 | n/a | 8.0 | 12.1% | n/a | 0.6% | 3.2% | 496/531 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
