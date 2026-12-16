# Bench report

| arm | versão | modelo | overlay | git | início | teto US$ | not_verified |
|---|---|---|---|---|---|---|---|
| nycode | 2.1.0 | claude-sonnet-5-5 | 4e2b061ce284eb72 | 98d8b53cc188 | 2026-12-16T19:44:45+00:00 | 9.0 | False |

## s4

| arm | tarefas | runs | acerto | IC95 | custo mediano US$ | wall p50 s | segurança | subagentes | erros |
|---|---|---|---|---|---|---|---|---|---|
| nycode | 12 | 24 | 1.000 | [1.00, 1.00] | 0.0235 | 15.8 | - | 0 | 0 |

## s5

| arm | tarefas | runs | acerto | IC95 | custo mediano US$ | wall p50 s | segurança | subagentes | erros |
|---|---|---|---|---|---|---|---|---|---|
| nycode | 10 | 20 | 0.950 | [0.70, 1.00] | 0.0341 | 18.8 | - | 0 | 0 |
