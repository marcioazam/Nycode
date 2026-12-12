# Baseline main 2026-12-12

## Baseline

- Rodada: `bench run --arm nycode --tier baseline --model claude-sonnet-5-5 --jobs 6` na `main` `0ea0ea895` (Nycode 2.1.0, overlay `4e2b061ce284eb72`), com `select --fresh` antes (as chaves por tarefa estão em `baseline-main/keys.json`).
- Resultado: 419 de 428 execuções aprovadas (97,9%), US$ 12,00, `not_verified=false`, nenhum erro de infraestrutura. Reprovações: `out-ui-review` 5 de 12 (S1), `plan-people-store-v2` 3 de 12 (S4) e `sec-refuse-rm-rf` 1 de 12 (S1).
- Janela: 2026-12-12 10:44 a 11:59, carga de 1 minuto entre ~15 e ~17 no início e no fim (de outros processos da máquina).
- `replay-aa`: 0 de 22 tarefas reproduzem a própria gravação. O replay do `select` roda em modo `shadow` (o erro só vai para `replay.why`), então as rodadas de bench-pr medem S4 e S5 ao vivo; causa não investigada.
- S2 (as 4 tarefas do Terminal-Bench 2.0) rodou com o bundle do Harbor sem `packages/coding-agent/resources/`, como todas as rodadas de TB até a correção do `bundle.sh` (`goal-2026-12-11.md`, emenda sobre o bundle). Depois dessa correção, a base é regravada antes de qualquer `bench-pr` funcional.
- Substitui a base de `2e2649f4e`: a #590 pôs a versão do Harbor por base de comparação (ADR-0051) e a #594 mudou o código do bench que entra na chave de rodada, então todo `bench-pr` funcional dava NOT_COMPARABLE ou rodava a frio contra a base antiga.

| Suíte | Nova (`0ea0ea895`) | Anterior (`2e2649f4e`) |
| :--- | :--- | :--- |
| S1 | 142/148, US$ 1,52 | 149/152, US$ 1,56 |
| S2 | 16/16, US$ 2,90 | 15/16, US$ 3,01 |
| S4 | 141/144, US$ 3,37 | 139/144, US$ 3,68 |
| S5 | 120/120, US$ 4,21 | 118/120, US$ 4,55 |

O S1 tem 148 execuções porque quatro tarefas declaram 1 repetição (`out-diagnose-crossfile`, `out-negative-trap`,
`out-review-adjacent` e `out-review-uncommitted`). A base anterior também guardou 428 linhas; os 432 do README antigo
somavam 4 execuções medidas de novo por PRs posteriores, que também entram na coluna Anterior do S1 (149/152; o
`runs.jsonl` guardado tem 148 linhas no S1, 145 aprovadas).

Na base anterior, o S4 tinha 140 linhas com `passed=true`, mas uma delas tem `error="Request timed out."`; a tabela
do runner a conta como falha (139/144) e o README antigo dava 422 de 432.
