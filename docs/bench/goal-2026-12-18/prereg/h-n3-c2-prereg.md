# H-N3, correção 2 (a última que o goal permite): pré-registro, antes de qualquer dado dela

Triagem S9 da correção 1 (checkout `d01ba51daf`, 19:04 a 19:08, k=3): `beh-short-contract` 3/3 com a regra v2 contra
0/3 no controle; as outras 5 tarefas 3/3 nos dois. Custo 0,649 contra 0,534 do controle da mesma triagem (1,215x): a
regra da correção 1 (custo até 1,10x) reprova. O custo extra não é só ruído: nas duas triagens (v1 e v2) a regra
aumenta a saída do modelo em tarefas que não são correção de bug (`beh-long-checklist` ~2.000 para ~3.100 tokens e
4,0 para 5,7 a 6,0 turnos; `beh-effort-mix` e `beh-review-subtle` +20% a +45% de saída), pedidos de "aplicar as
regras do SPEC" e "implementar", em que o modelo passa a escrever testes também. O controle também varia entre
triagens (0,612 e 0,534 com o mesmo código).

- Texto v3 (gatilho estreito: só quando a tarefa pede para consertar um teste que falha ou um bug relatado): "- When
  the task asks you to fix a failing test or a reported bug in a project that has its own tests, also add a new test
  for that bug that fails without your fix and passes with it (the failing test you were given does not count);
  skip it only if the task forbids changing other files."
- Previsão: `beh-short-contract` 2/3 ou mais; as outras 5 tarefas da S9 seguem 3/3; a saída em `beh-long-checklist`,
  `beh-effort-mix` e `beh-review-subtle` volta para perto do controle; custo da S9 até 1,10x.
- Regra: segue para o A/B se `beh-short-contract` ficar em 2/3 ou mais, nenhuma outra tarefa cair e o custo da S9 do
  braço com a regra ficar até 1,10x a média do controle das três triagens (o controle roda o mesmo código nas três: a
  chave desligada não usa o texto). Senão, a H-N3 cai: o goal permite no máximo 2 correções por hipótese.
- Risco registrado: o texto foi ajustado duas vezes contra a tarefa que o motivou; o A/B pré-registrado exige as
  suítes internas e o TB não inferiores, e o US$/acerto interno contra o Pi (0,934 na final de 12-17) não pode virar.
