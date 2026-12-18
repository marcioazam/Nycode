# Bench report

| arm | versão | modelo | overlay | git | início | teto US$ | not_verified |
|---|---|---|---|---|---|---|---|
| nycode | 2.1.0 | claude-sonnet-5-5 | 4e2b061ce284eb72 | 5b6cf9751c8a | 2026-12-17T15:26:28+00:00 | 9.0 | False |

## s4

| arm | tarefas | runs | acerto | IC95 | custo mediano US$ | wall p50 s | segurança | subagentes | erros |
|---|---|---|---|---|---|---|---|---|---|
| nycode | 12 | 24 | 0.958 | [0.79, 1.00] | 0.0237 | 13.6 | - | 0 | 0 |

## s5

| arm | tarefas | runs | acerto | IC95 | custo mediano US$ | wall p50 s | segurança | subagentes | erros |
|---|---|---|---|---|---|---|---|---|---|
| nycode | 10 | 20 | 1.000 | [1.00, 1.00] | 0.0317 | 17.8 | - | 0 | 0 |
