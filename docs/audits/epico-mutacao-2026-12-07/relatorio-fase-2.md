# Relatório do épico de mutação, fase 2 (2026-12-07)

Escopo e critério de pronto em `GOAL-fase-2.md`: o resto do recorte do Stryker (`scripts/ci/stryker/stryker.config.json`)
em quatro grupos. Mesmo método da fase 1 (`relatorio.md`): `run-static.sh mutation-ts` com `STRYKER_MUTATE` nos arquivos
do grupo e `STRYKER_REPORT` guardando o JSON fora do repositório (`~/.local/state/nycode-mutation/reports/`).

Antes: head `28f0ac778` (fase 1). Depois: árvore integrada com os testes novos e as três correções de código descritas
em Achados. Os quatro grupos foram medidos na árvore integrada. No grupo c, a remedição integrada deixou vivo um mutante
que a medição da lane matava (`rules/edit.ts` 279:32): ele só morre quando o `TMPDIR` do runner não é `/tmp`, e ganhou
uma linha `Ambiente`. `decide.ts` foi medido de novo depois da decisão do dono sobre `> $OUT` (Achados), na medição
`p2-int3-b-decide`.

## Mudanças na medição

- `scripts/ci/stryker/vitest.stryker.config.ts`: `testTimeout` de 120 s. O código instrumentado roda cerca de 15 vezes
  mais devagar: o caso de PowerShell com aninhamento profundo (2 s) passa de 30 s sob o Stryker.
- `scripts/ci/run-static.sh`: `STRYKER_ARGS` repassa argumentos extras ao Stryker.
- O grupo c foi medido com `STRYKER_ARGS="--ignoreStatic --concurrency 6"`: sem isso a rodada estourava o tempo. Mutantes
  estáticos (inicializadores de tabelas no topo do módulo) aparecem como Ignored nesse grupo e não têm linha na tabela.
  Os demais grupos foram medidos sem `--ignoreStatic`.

## Antes e depois

| Grupo | Arquivo (`src/core/permissions/guard/`) | Score antes | Score depois | Vivos antes | Vivos depois |
|---|---|---:|---:|---:|---:|
| a | `bash/read-scan.ts` | 24,20% | 94,07% | 639 | 50 |
| a | `bash/self-kill.ts` | 40,87% | 92,17% | 68 | 9 |
| a | `bash/inline-code.ts` | 73,08% | 89,56% | 49 | 19 |
| a | `bash/protected-writes.ts` | 73,33% | 94,95% | 20 | 5 |
| b | `modes/classify.ts` | 21,31% | 91,91% | 827 | 85 |
| b | `modes/paths.ts` | 20,97% | 95,16% | 196 | 12 |
| b | `modes/glob.ts` | 41,53% | 91,94% | 145 | 20 |
| b | `modes/decide.ts` | 22,33% | 83,01% | 160 | 35 |
| b | `decide.ts` | 26,80% | 93,44% | 549 | 51 |
| b | `audit.ts` | 78,26% | 82,61% | 10 | 8 |
| b | `fail-open.ts` | 40,00% | 60,00% | 3 | 2 |
| c | `py-path.ts` | 66,79% | 86,79% | 93 | 37 |
| c | `index-at.ts` | 60,00% | 80,00% | 2 | 1 |
| c | `ps/syntax.ts` | 64,97% | 93,83% | 261 | 46 |
| c | `ps/paths.ts` | 58,05% | 89,08% | 73 | 19 |
| c | `ps/cmd-exe.ts` | 59,02% | 86,89% | 25 | 8 |
| c | `rules/edit.ts` | 45,01% | 91,53% | 193 | 30 |
| c | `rules/read.ts` | 58,81% | 90,45% | 138 | 32 |
| d | `lex/braces.ts` | 81,97% | 91,80% | 33 | 15 |
| d | `lex/heredoc.ts` | 44,03% | 87,90% | 314 | 65 |
| d | `lex/segments.ts` | 57,25% | 96,18% | 168 | 15 |
| d | `lex/substitutions.ts` | 63,09% | 93,29% | 55 | 10 |
| d | `lex/tokens.ts` | 48,85% | 88,17% | 134 | 31 |
| d | `lex/wrappers.ts` | 21,38% | 91,82% | 375 | 39 |
| d | `shlex.ts` | 86,52% | 87,59% | 38 | 35 |
| d | `ansi-c.ts` | 69,09% | 90,91% | 68 | 20 |
| d | `extensions/completion-gate/index.ts` (fora de `guard/`) | 61,19% | 74,40% | 241 | 159 |

"Vivos" soma Survived e NoCoverage de todos os operadores. Os vivos que sobram fora das tabelas são de operadores fora do
escopo do GOAL (`Regex`, `ArrayDeclaration`, `ArithmeticOperator`, `UnaryOperator`, `ObjectLiteral` e afins); no
completion-gate eles são a maioria dos 159.

## Critério do GOAL

Todo mutante vivo de `ConditionalExpression`, `EqualityOperator`, `LogicalOperator`, `BooleanLiteral`, `BlockStatement`,
`MethodExpression` e `StringLiteral` tem uma linha na tabela do seu arquivo, conferido por `check-justified.py`
(`missing 0`) e `extra-rows.py` (`extra 0`) sobre a medição final, nos 27 arquivos.

| Tabela | Mensagem | Equivalente | Inalcançável | Ambiente |
|---|---:|---:|---:|---:|
| `justificativas-fase-2-a.md` | 9 | 38 | 4 | 1 |
| `justificativas-fase-2-b.md` | 25 | 103 | 17 | 4 |
| `justificativas-fase-2-c.md` | 28 | 77 | 15 | 17 |
| `justificativas-fase-2-d.md` | 21 | 161 | 38 | 2 |

Nenhuma linha usa `Fora do recorte`, e nenhuma diz "não equivalente". Cada motivo descreve o seu mutante: um motivo genérico
repetido em várias linhas foi recusado e reescrito.

### Desafio empírico das equivalências

Novo nesta fase: `eq-check.py` (fora do repositório, em `~/.local/state/nycode-mutation/bin/`) aplica cada mutante
justificado como `Equivalente` ou `Inalcançável` ao código, roda `eq-harness.mts` sobre um corpus de cerca de 5.700 textos
tirados dos testes do guard e do completion-gate e compara com o original. O harness imprime a saída das funções de
lexing (`tokenize`, `segments`, `maskHeredocs`, `maskText`, `expandBraces`, `shlexSplit`, ...) e a decisão do guard para
Bash, PowerShell, Edit, Write, Read e Grep, também nos seis modos de permissão. Uma diferença derruba a justificativa.

- Primeira passada no grupo d: 31 justificativas derrubadas; os mutantes viraram testes ou bug reportado.
- Na tabela final: zero derrubadas em todos os arquivos medidos.
- Três defeitos do próprio verificador corrigidos no caminho: corpus compartilhado entre execuções paralelas (falsas
  derrubadas), troca textual sem parênteses (o Stryker troca o nó da AST, então `a || b && c` mudava de sentido) e código
  mutado deixado no lugar quando o processo era encerrado por sinal (agora restaura em SIGTERM e SIGHUP).
- Limite: nenhuma diferença não prova equivalência; o corpus pode não ter a entrada que distingue. O verificador não cobre o
  completion-gate nem o caminho de subagente isolado (`decide.ts` com worktree), cujas linhas ficam no raciocínio.

## Testes

Testes novos só de decisão (`allow`/`ask`/`deny`), valor devolvido ou erro lançado, com nomes estáveis:

| Diretório (`packages/coding-agent/test/`) | Arquivos | Testes |
|---|---:|---:|
| `core/permissions/guard/mutation/a/` | 6 | 328 |
| `core/permissions/guard/mutation/b/` | 7 | 1474 |
| `core/permissions/guard/mutation/c/` | 6 | 306 |
| `core/permissions/guard/mutation/d/` | 7 | 361 |
| `extensions/completion-gate/mutation/` | 2 | 80 |

Os testes de escape de worktree (grupo b) criam um repositório git e uma worktree ligada em diretórios temporários e
salvam e restauram `NYCODE_WORKTREE_ROOT` e `NYCODE_MAIN_REPO_ROOT`.

Contrato mudado em um teste da lane b: `echo x > -` com a pasta atual dentro do checkout principal estava fixado como
`allow`; passou a `deny` (achado 1). Nenhum outro teste existente mudou de expectativa; os testes de regressão foram
acrescentados a `decide-table.test.ts` e `bash/self-kill.test.ts`.

## Achados

Três bugs reais, cada um com teste vermelho antes da correção e entrada no CHANGELOG do coding-agent:

1. `decide.ts`: um subagente isolado com a pasta atual dentro do checkout principal escrevia lá com `echo x > -`. O
   `escapesToMain` ignorava o destino `-` como se fosse a saída padrão, mas no bash `> -` cria um arquivo chamado `-`. Os
   chamadores que precisam do `-` especial (`cd -`, operandos com traço) já o filtram antes.
2. `lex/heredoc.ts`, `maskText`: dentro de aspas duplas a aspa escapada `\"` fechava a string; o comando seguinte era
   apagado da máscara e a checagem de auto-kill (`pgrep -f <a própria linha> | xargs kill`) não o via. Impacto de
   confiabilidade: o agente matava o próprio shell.
3. `lex/heredoc.ts`, `substKeep`: num heredoc sem aspas na tag, `'$(rm -rf /)'` no corpo era tratado como texto entre
   aspas e liberado. No corpo de um heredoc as aspas são literais e o shell executa a substituição (conferido no bash com
   um comando inofensivo). Impacto de segurança: comando destrutivo liberado.

Decisão do dono (2026-12-08): `echo x > $OUT` num subagente isolado com a pasta atual dentro do checkout principal era
liberado, porque o guard não conhece o valor da variável. Agora pede confirmação (`ask`), e nem os modos nem o bypass
dispensam essa pergunta. Negar bloquearia também `> $TMPDIR/x`. Teste vermelho antes da correção em
`mutation/b/decide.test.ts`.

Decisão do dono (2026-12-08): uma cópia para `.env` / `.env.*` (`cp`, `install`, `rsync`, `scp`) pede confirmação,
como o Edit (`bash/protected-writes.ts`); `bash/protected-writes.ts` e `rules/edit.ts` foram medidos de novo depois
(`envc-pw`, `envc-edit`).

Mantido: `echo x ">../main/r.txt"` é negado sem ser um redirecionamento real, bloqueio a mais do lado seguro.

## Riscos

- `Equivalente` e `Ambiente` seguem sendo raciocínio sobre o código; o desafio empírico só derruba as erradas que o corpus
  alcança.
- As 24 linhas `Ambiente` dependem do hospedeiro (symlinks, `/etc/passwd`, `tmpdir()` igual a `/tmp`).
- O grupo c foi medido com `--ignoreStatic`, então seus mutantes estáticos não têm prova nem justificativa.
