# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `b013551ee2d9f217` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| nycode | 81/81 | 4.0 | 79.3% | [77.2%, 81.5%] | ±2.1 pp | [71.6%, 84.9%] | 99.8% | 67.9% | 0.1015 [0.079, 0.139] | 0.1280 [0.091, 0.171] | 0.0% | PRECISÃO OK |
| nycode-bashbg | 81/81 | 2.0 | 77.2% | [74.1%, 80.2%] | ±3.0 pp | [68.5%, 82.7%] | 96.9% | 71.6% | 0.1065 [0.079, 0.151] | 0.1380 [0.094, 0.190] | 0.0% | PRECISÃO OK |
| nycode-parity-bashbg | 81/81 | 2.0 | 79.6% | [76.5%, 82.8%] | ±3.1 pp | [71.0%, 85.2%] | 96.4% | 73.8% | 0.1065 [0.080, 0.151] | 0.1337 [0.092, 0.183] | 0.6% | PRECISÃO OK |
| nycode-verify | 81/81 | 4.0 | 80.2% | [77.7%, 82.8%] | ±2.5 pp | [73.1%, 85.2%] | 99.1% | 66.7% | 0.0909 [0.072, 0.119] | 0.1133 [0.083, 0.148] | 0.0% | PRECISÃO OK |
| nycode-verify-bashbg | 81/81 | 2.0 | 77.8% | [74.3%, 81.3%] | ±3.5 pp | [69.8%, 83.3%] | 93.4% | 70.4% | 0.0998 [0.077, 0.139] | 0.1283 [0.090, 0.174] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| nycode-bashbg | 81 | +2.2 pp [-2.2, +6.8] | 0.771 | 0.687 | 0.93× [0.73, 1.24] | 7.3% | 0.696 | 1.0 | +3 / −0 | **NON_INFERIOR** |
| nycode-parity-bashbg | 80 | -0.3 pp [-4.4, +3.4] | 0.414 | 1.000 | 1.08× [0.87, 1.36] | -7.6% | 0.320 | 1.0 | +1 / −0 | **INCONCLUSIVE** |
| nycode-verify | 81 | -0.9 pp [-4.6, +2.2] | 0.294 | 1.000 | 1.13× [0.91, 1.45] | -12.9% | 0.205 | 1.1 | +0 / −0 | **INCONCLUSIVE** |
| nycode-verify-bashbg | 81 | +1.5 pp [-2.5, +5.2] | 0.722 | 0.833 | 1.00× [0.77, 1.32] | 0.2% | 0.506 | 1.0 | +1 / −0 | **NON_INFERIOR** |

## Fronteira de Pareto

- Por `US$/tarefa`: nycode-verify (80.2%, US$ 0.091)
- Por `US$/acerto`: nycode-verify (80.2%, US$ 0.113)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| nycode | 42.9/351.4 | 0.2/20.6/5.9 | n/a | 7.4 | 13.3% | n/a | 0.3% | 3.0% | 1010/1066 (reg=0) | - | 0 |
| nycode-bashbg | 42.7/308.6 | 0.2/20.6/4.4 | n/a | 7.7 | 15.3% | n/a | 1.3% | 4.6% | 498/529 (reg=0) | - | 0 |
| nycode-parity-bashbg | 38.1/332.4 | 0.2/22.2/2.1 | n/a | 7.4 | 13.5% | n/a | 0.7% | 3.9% | 502/531 (reg=0) | - | 0 |
| nycode-verify | 38.9/340.7 | 0.2/20.6/4.4 | n/a | 7.5 | 14.5% | n/a | 0.3% | 4.9% | 1011/1065 (reg=0) | - | 0 |
| nycode-verify-bashbg | 41.4/359.2 | 0.2/22.3/5.0 | n/a | 7.3 | 13.8% | n/a | 1.3% | 4.6% | 486/517 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
