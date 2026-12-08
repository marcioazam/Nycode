# Relatório SOTA: sota_tb21 (terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8)

- Comparabilidade: **NON_CONCURRENT** | Pré-registro: `e66a45aaa310656f` | Integridade das pontuações (`SCORE_INTEGRITY`): **FAIL**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 81/81 | 1.7 | 81.5% | [78.0%, 85.0%] | ±3.5 pp | [72.8%, 87.0%] | 94.1% | 76.7% | 0.1459 [0.118, 0.187] | 0.1791 [0.138, 0.226] | 0.0% | PRECISÃO OK |

## Fronteira de Pareto

- Por `US$/tarefa`: cc-vanilla (81.5%, US$ 0.146)
- Por `US$/acerto`: cc-vanilla (81.5%, US$ 0.179)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 47.0/622.6 | n/a/n/a/n/a | n/a | 8.6 | 12.8% | n/a | 0.0% | 2.1% | 306/336 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **FAIL**

- FALHA: cc-vanilla: 39/136 runs missing verifier output
- FALHA: cc-vanilla: 39/136 runs missing sota_provenance.json
