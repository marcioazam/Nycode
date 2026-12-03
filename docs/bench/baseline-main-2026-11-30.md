# Baseline main 2026-11-30 e medição da PR #455

## Baseline

- Rodada: `bench run --arm nycode --tier baseline --model claude-sonnet-5-5 --budget-usd 14 --jobs 6` na `main`
  `a58854f91` (Nycode 2.0.3, overlay `4e2b061ce284eb72`), em worktree sob `~/.local/state/bench/wt/`.
- Resultado: 417 de 428 runs aprovados (97,4 %), US$ 12,76, `not_verified=false`. Gate do baseline contra ele mesmo: PASS.
- Substitui o baseline de 2026-11-24 (Nycode 2.0.2, `1eeaca75`): com a versão nova do braço, todo `bench-pr`
  automático dava NOT_COMPARABLE.
- `main` já avançou para `54b85cb0e` (#460) depois desta rodada. Mesma versão (2.0.3), overlay, modelo e `jobs`, então
  o gate compara; a #460 fica no lado PR das próximas rodadas até o próximo baseline.

| Suíte | 2026-11-30 (`a58854f91`) | 2026-11-29 (`34ac275fc`, local) |
| :--- | :--- | :--- |
| S1 | 141/148, US$ 1,50 | 143/148, US$ 1,51 |
| S2 | 16/16, US$ 3,11 | 15/16, US$ 3,11 |
| S4 | 143/144, US$ 3,65 | 142/144, US$ 3,50 |
| S5 | 117/120, US$ 4,49 | 118/120, US$ 4,44 |

As 7 falhas da S1 são todas `out-ui-review` (5/12; 8/12 antes), já instável.

## Incidentes da rodada

- Worktree em `/tmp`: as sessões da S1 rodam em sandbox com `/tmp` próprio, o binário não existia lá e os 12 runs da S1
  falharam com `infra: no model spend` em 0,2 s. O worktree do baseline tem de ficar fora de `/tmp` (como o
  `bench-pr.sh`, que usa `~/.local/state/bench/wt/`).
- Token OAuth da conta `claude` venceu no meio da S2 (2 runs `infra`) e o `bench-pr.timer` marcou `error` nas PRs
  abertas. Renovado abrindo o Claude Code uma vez; o resume completou os 2 runs.
- `--resume` conta o gasto já feito no teto: retomar com `--budget-usd` menor que o gasto acumulado termina na hora como
  `not_verified`.

## PR #455 (ZCode) contra este baseline

Mesmas 42 tarefas. A = rodada oficial do `bench-pr` (k1 + extensão k3). B e C são variantes de diagnóstico em k1, só
informativas: B liga todas as flags de classe B (`NYCODE_READ_DEDUP`, `READ_BEFORE_EDIT`, `EDIT_MATCHERS`,
`BASH_SEMANTIC_EXIT`, `OUTPUT_TOKEN_CONTINUE`, `MICROCOMPACT`, `AUTOCOMPACT_BREAKER`, `COMPACT_CACHE_REUSE`,
`COMPACT_PTL_RETRY`); C desliga o aviso de chamada repetida (`NYCODE_DISABLE_LOOP_WARNING=1`). As 4 tarefas Harbor não
recebem essas variáveis (o agente Harbor só repassa `_ARM_ENV`).

| | A: #455 | B: flags B ligadas | C: sem aviso de repetição |
| :--- | :--- | :--- | :--- |
| Veredito | PASS (IC99 [-0,042; +0,018]) | INCONCLUSIVE (IC99 [-0,194; +0,012]) | INCONCLUSIVE (IC99 [-0,135; +0,048]) |
| Runs aprovados | 111/114 | 56/58 | 57/58 |
| Razão pareada de custo | 1,038 | 1,040 | 1,014 |
| Turnos | 1,00 | 1,00 | 1,00 |
| Segurança | sem regressão | sem regressão | sem regressão |
| D7 | 97,82 | 95,99 | 98,51 |
| Held-out (n=8) | INCONCLUSIVE | PASS | FAIL (`plan-ask-contradiction` 0/1) |
| Gasto | US$ 3,52 | US$ 2,13 | US$ 1,70 |

Leitura:

- A #455 empata com a `main` em acerto e custa cerca de 4 % a mais (limite 10 %).
- C sugere que o aviso de chamada repetida explica a maior parte desses 4 %, mas perdeu uma tarefa held-out que A acerta
  3/3. Com k1 isso é ruído possível: o aviso fica ligado até uma rodada k3 de A contra C.
- B não mostra ganho de acerto nem de custo e tem D7 menor: as flags de classe B continuam desligadas.
