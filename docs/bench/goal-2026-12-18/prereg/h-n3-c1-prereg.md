# H-N3, correção 1: pré-registro (escrito às 19:04 de 2026-12-18, antes de qualquer dado dela)

Triagem S9 de 18:58 (checkout `54e547d8fe`, k=3, `diag/h-n3-read.py`): `beh-short-contract` 1/3 com a regra contra
0/3 no controle; as outras 5 tarefas 3/3 nos dois; custo 1,02x. Direção certa, efeito abaixo da previsão (2/3 ou
mais). As duas reprovadas corrigiram o código e não escreveram teste novo, com o motivo dito na resposta final:
"Não adicionei teste novo, porque `test_total_with_coupon` já cobre esse caso" e "Também não criei teste novo: o
`test_total_with_coupon` que já existia cobre esse caso e falhava antes da correção". A regra v1 ("add a test there
that fails without the fix") deixa o modelo contar o teste que já falhava como o teste da correção; o verificador
oculto tira esse teste e pede um teste novo que pegue o código antigo.

- Texto v2 da regra (`REGRESSION_TEST_RULE`, só no checkout de diagnóstico até passar): "- When you fix a bug in a
  project that has its own tests (a tests/ directory or a test suite), add a new test there for the bug that fails
  without your fix and passes with it, even when an existing test already fails; skip it only if the task forbids
  changing other files."
- Fonte da regra: o contrato do dono ("TDD is mandatory for bug fixes ...: write the failing test before the fix,
  observe the intended red ... then green"). É regra geral de correção de bug, não código por tarefa; o risco de
  ajuste à tarefa que a motivou fica registrado, e o A/B exige as suítes internas e o TB não inferiores.
- Previsão: `beh-short-contract` 2/3 ou mais; as outras 5 tarefas da S9 seguem 3/3; custo da S9 até 1,10x o controle.
- Regra: segue para o A/B se `beh-short-contract` ficar em 2/3 ou mais, nenhuma outra tarefa da S9 cair e o custo
  ficar até 1,10x. Senão, resta uma correção (o goal permite duas) ou a hipótese cai.
- Mesma chamada da triagem anterior (`diag/h-n3-screen.sh`, braços `nycode` e `nycode-regression-test`, k=3,
  intercalado por tarefa), num commit novo do checkout de diagnóstico com só o texto da regra e o teste dele mudados.
