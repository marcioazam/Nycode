# Baseline main 2026-12-15

## Baseline

- Rodada: `bench run --arm nycode --tier baseline --model claude-sonnet-5-5 --jobs 6` na `main` `a0eb32b39` (Nycode
  2.1.0, overlay `4e2b061ce284eb72`), com `select --fresh` antes (as chaves por tarefa estão em
  `baseline-main/keys.json`).
- Resultado: 418 de 428 execuções aprovadas (97,7%), US$ 12,13, `not_verified=false`, nenhum erro de
  infraestrutura, numa só passada. Reprovações: `out-ui-review` 3 de 12 (S1), `gcode-to-text` 2 de 4 (S2),
  `plan-people-store-v2` 3 de 12 (S4), `multi-schedkit` 1 de 12 e `multi-timekit` 1 de 12 (S5); nenhuma linha tem
  erro.
- Janela: 2026-12-15, de 19:43:42 (`select`) a 21:20:44 (fim do `record`); o `replay-aa` terminou às 21:22:59.
  Carga de 1 minuto de 17,6 no início, antes das execuções, e de 23,1 no fim.
- `replay-aa`: 0 de 22 tarefas reproduzem a própria gravação, como na base de 2026-12-12; causa não investigada.
- S2 (as 4 tarefas do Terminal-Bench 2.0) rodou com o bundle corrigido do Harbor: o `nycode-bundle.tgz` da rodada
  (sha256 `f0cbc42fa4f8d866…`) leva `resources/` (142 entradas em `.local/lib/nycode/resources/`), então a base do
  S2 passa a medir o produto como instalado. É a regravação que o registro de 2026-12-12 previa depois da correção
  do `bundle.sh`.
- Substitui a base de `0ea0ea895` (2026-12-12), em que 6 tarefas guardavam linhas de rodadas funcionais posteriores
  (`tasks_updated` do `meta.json`: 4 do S1 pela #598 e 2 do S5 pela #595). O goal de 2026-12-13 (fase 2, passo 1)
  pede a base refeita antes das rodadas funcionais dos próximos PRs (a #619 e o braço enxuto da rodada 3): agora
  toda linha vem de um só commit e de um só bundle.

| Suíte | Nova (`a0eb32b39`) | Anterior (`0ea0ea895`) |
| :--- | :--- | :--- |
| S1 | 145/148, US$ 1,48 | 146/152, US$ 1,51 |
| S2 | 14/16, US$ 2,92 | 16/16, US$ 2,90 |
| S4 | 141/144, US$ 3,43 | 141/144, US$ 3,37 |
| S5 | 118/120, US$ 4,30 | 130/132, US$ 4,59 |

A coluna Anterior soma 444 linhas, 433 aprovadas (os números do README antigo): as 4 tarefas do S1 que declaram 1
repetição tinham 2 linhas cada, da rodada da #598, e `multi-schedkit` e `multi-timekit` tinham 18 cada, contra 12,
da rodada da #595. As outras 36 tarefas têm as mesmas contagens nas duas bases. A rodada nova tem as 428 execuções
planejadas pelo `select`.
