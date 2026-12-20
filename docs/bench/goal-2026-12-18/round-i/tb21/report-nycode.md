# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **CONCURRENT** | Pré-registro: `0c970d0f14fe6dff` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 81/81 | 4.0 | 85.5% | [83.4%, 87.6%] | ±2.1 pp | [79.0%, 89.8%] | 99.8% | 72.8% | 0.1361 [0.110, 0.174] | 0.1592 [0.123, 0.198] | 0.0% | PRECISÃO OK |
| nycode | 81/81 | 4.0 | 86.1% | [83.9%, 88.3%] | ±2.2 pp | [79.6%, 90.4%] | 99.8% | 75.3% | 0.0864 [0.069, 0.114] | 0.1004 [0.074, 0.132] | 0.0% | PRECISÃO OK |
| pi-vanilla | 81/81 | 4.0 | 79.3% | [76.8%, 81.8%] | ±2.5 pp | [71.9%, 84.3%] | 99.3% | 65.4% | 0.0824 [0.064, 0.114] | 0.1039 [0.074, 0.141] | 0.0% | PRECISÃO OK |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| cc-vanilla | 81 | +0.6 pp [-4.0, +4.3] | 0.579 | 0.421 | 0.63× [0.56, 0.71] | 37.0% | 1.000 | 858106.8 | +1 / −1 | **INCONCLUSIVE** |
| pi-vanilla | 81 | +6.8 pp [+2.5, +11.4] | 0.994 | 0.017 | 0.97× [0.84, 1.13] | 3.4% | 0.665 | 1.0 | +2 / −1 | **NON_INFERIOR** |

## Fronteira de Pareto

- Por `US$/tarefa`: nycode (86.1%, US$ 0.086), pi-vanilla (79.3%, US$ 0.082)
- Por `US$/acerto`: nycode (86.1%, US$ 0.100)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 33.2/383.2 | n/a/n/a/n/a | n/a | 7.9 | 10.3% | n/a | 0.6% | 2.2% | 1042/1096 (reg=0) | - | 0 |
| nycode | 39.6/289.7 | 0.2/21.7/2.9 | n/a | 7.1 | 13.5% | n/a | 0.6% | 2.9% | 1048/1087 (reg=0) | - | 0 |
| pi-vanilla | 27.2/291.2 | 0.0/18.6/2.2 | n/a | 6.5 | 14.4% | n/a | 0.3% | 4.2% | 1006/1078 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
