# Relatório do épico de mutação, fase 1 (2026-12-07)

Medição por arquivo com `run-static.sh mutation-ts` (`STRYKER_MUTATE` no arquivo, `STRYKER_REPORT` guardando o JSON em
`~/.local/state/nycode-mutation/reports/`), config do repositório (`scripts/ci/stryker/`), sem `--ignoreStatic` (por isso
os totais diferem do relatório 21, que ignorava mutantes estáticos). Antes: head `c9674a26e`. Depois: árvore integrada
com os 8 arquivos de teste novos; o código de produção só muda na correção de `checkFind` (ver Achados), e `bash/rules.ts`
foi medido de novo depois dela.

## Antes e depois

| Arquivo (`src/core/permissions/guard/`) | Score antes | Score depois | Vivos antes | Vivos depois | Linhas justificadas |
|---|---:|---:|---:|---:|---:|
| `bash/rules.ts` | 49,27% | 89,58% | 588 | 124 | 76 |
| `rules/git.ts` | 65,84% | 91,87% | 248 | 59 | 54 |
| `bash/commands.ts` | 41,11% | 92,50% | 1123 | 143 | 108 |
| `ps/powershell.ts` | 50,10% | 88,10% | 478 | 114 | 75 |

"Vivos" soma Survived e NoCoverage de todos os operadores. Os vivos que sobram fora das linhas justificadas são de
operadores fora do escopo do GOAL (`Regex`, `ArrayDeclaration`, `ArithmeticOperator`, `UnaryOperator` e afins).

## Critério do GOAL

Todo mutante vivo dos operadores `ConditionalExpression`, `EqualityOperator`, `LogicalOperator`, `BooleanLiteral`,
`BlockStatement`, `MethodExpression` e `StringLiteral` tem uma linha na tabela de justificativas do seu arquivo, conferido
por `check-justified.py` (fora do repositório, em `~/.local/state/nycode-mutation/bin/`) sobre a medição final:
`missing 0` nos quatro arquivos, e `extra-rows.py` confirma que nenhuma linha sobra para mutante já morto. Os motivos aceitos são `Mensagem` (só o texto de motivo muda), `Equivalente` (mesmo
comportamento para toda entrada, com a razão), `Inalcançável` (o caminho não roda, com o porquê) e `Ambiente` (só
distinguível controlando o hospedeiro, como `/etc/passwd` ou uma `HOME` relativa). Nenhuma linha diz "não equivalente".

Tabelas: `justificativas-bash-rules.md`, `justificativas-git.md`, `justificativas-bash-commands.md`,
`justificativas-powershell.md`.

## Testes

1071 testes novos, só de decisão (`allow`/`ask`/`deny` ou valor devolvido), em
`packages/coding-agent/test/core/permissions/guard/mutation/`: `git-rules.test.ts`, `powershell.test.ts`,
`powershell-2.test.ts` e, em `bash/`, `bash-rules.test.ts`, `bash-rules-2.test.ts`, `bash-commands.test.ts`,
`bash-commands-2.test.ts`, `bash-commands-3.test.ts`. Nenhum teste existente mudou.

## Achados

- Um bug real, achado pelo test-reviewer num teste que o fixava como esperado: `find -H / -delete` (e `-L`, `-P`,
  `-D <opts>`, `-O<level>` antes das raízes) passava pelo guard, porque a coleta de raízes de `checkFind` parava na
  primeira palavra com `-`. GNU find lê essas opções antes das raízes, então o comando apaga `/`. Corrigido em
  `bash/rules.ts` com teste primeiro (5 casos vermelhos antes da correção, verdes depois); é a única mudança de código
  de produção do épico.
- Armadilha de medição: o Stryker escolhe os testes pelo nome. Um nome com valor que muda por processo (pid, caminho
  temporário) faz o teste que mataria o mutante nunca rodar para ele, e o mutante parece sobreviver. Os testes usam nomes
  estáveis (`$name` em linhas-objeto).
- Fora do escopo, para o dono: `cp`/`scp`/`rsync` com destino `.env` ou `/proc/self/environ` não são negados; as regras
  de escrita protegida cobrem só lugares fixos (`~/.ssh`, `.git`). Os comentários indicam que é intencional. Decisão do
  dono (2026-12-08): uma cópia para `.env` / `.env.*` (`cp`, `install`, `rsync`, `scp`) pede confirmação, como o Edit;
  o redirecionamento para `.env` segue livre (`bash/protected-writes.ts`).

## Riscos

- `Equivalente` e `Ambiente` são raciocínio sobre o código, verificado à mão nos casos duvidosos, não prova de máquina.
- As 24 linhas `Ambiente` (git 4, commands 20) dependem de condições do hospedeiro que os testes não controlam sem estado
  global.

## Fase 2

Fica para decisão do dono: os demais arquivos do guard e do completion-gate, e auth, sanitização de texto de terminal,
quoting de shell, persistência de durable e chord.
