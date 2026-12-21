# Relatório SOTA: sota_tb41_opus (terminal-bench/terminal-bench-cpu-only@sha256:ff571d9450cd190a7c4b3b5e0d53cb287943c3de493a3c443efceeaf2c7a7a73)

- Comparabilidade: **CONCURRENT** | Pré-registro: `c422edf83d26debb` | Integridade das pontuações (`SCORE_INTEGRITY`): **PASS**

## Pilar A — Acurácia Individual por Harness (> 90% de certeza)

| braço | n/N | k | pass@1 | IC90 bench (FPC) | ±hw90 bench | IC90 gen (sem FPC) | P(\|err\|≤ε) | pass^k | US$/tarefa [IC90] | US$/acerto [IC90] | infra% | selo |
|---|---:|---:|---:|---|---:|---|---:|---:|---|---|---:|---|
| cc-vanilla | 20/20 | 2.0 | 57.5% | [50.4%, 64.6%] | ±7.1 pp | [37.5%, 70.0%] | 64.4% | 50.0% | 2.6919 [1.873, 3.950] | 4.6816 [3.030, 6.949] | 0.0% | PRECISÃO INSUFICIENTE (falta n=9, k=2) |
| nycode | 20/20 | 2.0 | 45.0% | [37.9%, 52.1%] | ±7.1 pp | [25.0%, 60.0%] | 74.2% | 40.0% | 2.1312 [1.402, 3.457] | 4.7360 [2.670, 8.246] | 0.0% | PRECISÃO INSUFICIENTE (falta n=1, k=7) |
| pi-vanilla | 20/20 | 2.0 | 47.5% | [40.4%, 54.6%] | ±7.1 pp | [27.5%, 62.5%] | 64.4% | 40.0% | 1.9300 [1.285, 3.169] | 4.0632 [2.266, 6.970] | 0.0% | PRECISÃO INSUFICIENTE (falta n=3, k=3) |

## Pilar B — Comparação Pareada (nycode vs referências; certeza > 90% + Holm-Bonferroni)

| referência | n | Δ acerto [IC90] | P(acerto>) | p_holm | US$/acerto razão [IC90] | econ% | P(econ>) | e-val custo | exclusivas (+/−) | veredito |
|---|---:|---|---:|---:|---|---:|---:|---:|---|---|
| cc-vanilla | 20 | -12.5 pp [-32.5, -2.5] | 0.047 | 1.000 | 1.01× [0.75, 1.39] | -1.2% | 0.481 | 1.9 | +0 / −2 | **INCONCLUSIVE** |
| pi-vanilla | 20 | -2.5 pp [-22.5, +10.0] | 0.356 | 1.000 | 1.17× [0.85, 1.69] | -16.6% | 0.225 | 1.0 | +1 / −2 | **INCONCLUSIVE** |

## Fronteira de Pareto

- Por `US$/tarefa`: cc-vanilla (57.5%, US$ 2.692), pi-vanilla (47.5%, US$ 1.930)
- Por `US$/acerto`: cc-vanilla (57.5%, US$ 4.682), pi-vanilla (47.5%, US$ 4.063)

## Matriz Secundária (exploratório)

| braço | wall p50/p90 s | boot/mod/tool s | turnos | calls/run | err ferr. | cache hit | FS% | DH% | subtestes | diff arq/lin | egresso bloq. |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|---:|
| cc-vanilla | 598.9/2256.3 | n/a/n/a/n/a | n/a | 43.8 | 8.9% | n/a | 8.6% | 5.7% | 352/394 (reg=0) | - | 0 |
| nycode | 420.6/2044.5 | 0.1/325.4/94.1 | n/a | 39.6 | 6.1% | n/a | 11.8% | 2.9% | 215/286 (reg=0) | - | 0 |
| pi-vanilla | 359.9/1855.4 | 0.0/344.0/59.4 | n/a | 34.8 | 6.4% | n/a | 3.3% | 10.0% | 187/258 (reg=0) | - | 0 |

## Auditoria de Integridade das Pontuações: **PASS**

- Todos os checks de integridade passaram (artefatos, multi-rep sem sobrescrita, digests, política de rede e re-pontuação determinística).
