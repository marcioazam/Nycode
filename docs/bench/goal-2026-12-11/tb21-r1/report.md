# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **CONCURRENT** | Pré-registro: `302b31b8b32ff79e` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| nycode | 81/81 | 2.0 | 79.0% | [74.6%, 83.4%] | ±4.4 pp | [71.0%, 84.0%] | 89.4% | 69.1% | 0.0960 [0.074, 0.131] | 0.1214 [0.086, 0.166] | 0.0% | PRECISÃO INSUFICIENTE (falta n=2, k=3) |
| nycode-ponytail-off | 81/81 | 2.0 | 80.9% | [77.7%, 84.0%] | ±3.2 pp | [72.8%, 86.4%] | 96.2% | 75.9% | 0.1072 [0.085, 0.141] | 0.1326 [0.097, 0.174] | 1.2% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| nycode-ponytail-off | 79 | -1.9 pp [-7.6, +2.5] | 0.221 | 0.779 | 0.92× [0.73, 1.15] | 8.0% | 0.735 | 1.4 | +0 / −0 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: nycode-ponytail-off (80.9%, US$ 0.107), nycode (79.0%, US$ 0.096)
- Por `US$/acerto`: nycode-ponytail-off (80.9%, US$ 0.133), nycode (79.0%, US$ 0.121)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| nycode | 43.5/339.2 | 0.2/21.4/7.5 | n/a | 7.7 | 13.8% | n/a | 0.0% | 4.5% | 507/535 (reg=0) | - | 0 |
| nycode-ponytail-off | 39.5/314.6 | 0.2/22.5/3.3 | n/a | 8.1 | 15.5% | n/a | 0.0% | 2.7% | 488/509 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
