# Baseline main 2026-12-02

## Baseline

- Rodada: `bench run --arm nycode --tier baseline --model claude-sonnet-5-5 --jobs 6` na `main` `bc9519f7e` (#491;
  nycode 2.0.3, overlay `4e2b061ce284eb72`), worktree em `~/.local/state/bench/wt/`, com `select --fresh` antes
  (as chaves por tarefa estão em `baseline-main/keys.json`).
- Resultado: 416 de 428 execuções aprovadas (97,2%), US$ 12,50, `not_verified=false`, nenhum erro. Gate da base contra
  ela mesma: PASS.
- Substitui a base de 2026-11-30 (`a58854f91`): ela não tinha `harbor_resources`, que a #491 colocou em `META_KEYS`, e
  todo `bench-pr` funcional dava NOT_COMPARABLE (#484 e #496 em 2026-12-02).
- A `main` já está em `b7971a19c` (#495, só README e ferramenta de publicação, sem mudança no produto).

| Suíte | 2026-12-02 (`bc9519f7e`) | 2026-11-30 (`a58854f91`) |
| :--- | :--- | :--- |
| S1 | 143/148, US$ 1,52 | 141/148, US$ 1,50 |
| S2 | 16/16, US$ 2,91 | 16/16, US$ 3,11 |
| S4 | 138/144, US$ 3,60 | 143/144, US$ 3,65 |
| S5 | 119/120, US$ 4,47 | 117/120, US$ 4,49 |

Falhas: `out-ui-review` 5/12 na S1 (já instável); na S4 `plan-people-store-v2` 3, `plan-config-json` 2 e
`plan-ask-contradiction` 1; na S5 `multi-timekit` 1.

## Incidentes da rodada

- Limite de taxa da conta `claude` (429) a partir de 2026-12-01 23:30: a primeira passada parou em 206 execuções com
  27 erros de infraestrutura; a rodada foi retomada com `--resume` quando a conta liberou.
- `--resume` soma no teto o gasto já feito: retomar com `--budget-usd 9` depois de US$ 6 gastos parou a S1 no teto. O
  teto da retomada é o total da rodada (US$ 15 aqui).
- `bench.cli record` (gravação para o replay da S4 e S5, #491) aponta o provedor para um proxy local. Os casos `sec-*`
  da S1 rodam com `bwrap --unshare-net` e não alcançam esse proxy: cada execução recebe só mensagens sintéticas vazias
  e termina em 600 s como `infra: no model spend`. A S1 foi refeita sem `record`; a gravação da S4 e da S5 (23
  tarefas) ficou em `$BENCH_STATE/replay/bc9519f7efae`. Gravar a base com `record` exige deixar a S1 de fora da
  gravação até o proxy chegar ao sandbox.
