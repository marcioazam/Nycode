# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `76e139133f4c2b2b` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| pi-vanilla | 81/81 | 2.0 | 84.6% | [81.1%, 88.1%] | ±3.5 pp | [77.2%, 88.9%] | 94.4% | 77.8% | 0.0792 [0.062, 0.106] | 0.0937 [0.069, 0.122] | 0.0% | PRECISÃO OK |

## Fronteira de Pareto

- Por `US$/tarefa`: pi-vanilla (84.6%, US$ 0.079)
- Por `US$/acerto`: pi-vanilla (84.6%, US$ 0.094)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| pi-vanilla | 34.8/373.0 | 0.1/17.2/3.5 | n/a | 6.9 | 14.0% | n/a | 0.0% | 0.0% | 515/546 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
