# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `9e89719e5174810b` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| nycode | 78/81 | 2.0 | 81.4% | [78.0%, 84.9%] | ±3.5 pp | [73.1%, 86.5%] | 94.4% | 75.3% | 0.0852 [0.067, 0.110] | 0.1046 [0.078, 0.137] | 4.3% | PRECISÃO OK |

## Fronteira de Pareto

- Por `US$/tarefa`: nycode (81.4%, US$ 0.085)
- Por `US$/acerto`: nycode (81.4%, US$ 0.105)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| nycode | 32.9/287.4 | 0.2/19.3/4.6 | n/a | 6.6 | 16.2% | n/a | 0.7% | 2.7% | 500/525 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
