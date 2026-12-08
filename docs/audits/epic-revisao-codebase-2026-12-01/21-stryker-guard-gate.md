# Mutação (StrykerJS) no guard de permissões e no completion-gate (2026-12-05)

Rodada no head `49b29435b` com a config do repositório (`scripts/ci/stryker/`), em cópia descartável, por
`/tmp/stryker-run.sh` (réplica de `run-static.sh mutation-ts` que guarda o relatório): `--concurrency 16
--ignoreStatic`, 13 min 19 s. JSON guardado fora do repo em `~/.local/state/nycode-epic/stryker/mutation-2026-12-05.json`.

## Totais

| Estado | Mutantes |
|---|---:|
| Killed | 5600 |
| Timeout | 185 |
| Survived | 3723 |
| NoCoverage | 2165 |
| Ignored (estáticos, `--ignoreStatic`) | 2231 |
| **Score** (killed+timeout / killed+timeout+survived+nocoverage) | **49,6%** |

## Por arquivo (sobreviventes em ordem decrescente)

| Arquivo (`src/`) | Killed+Timeout | Survived | NoCoverage | Ignored |
|---|---:|---:|---:|---:|
| `core/permissions/guard/bash/commands.ts` | 746 | 458 | 235 | 468 |
| `core/permissions/guard/bash/read-scan.ts` | 171 | 385 | 103 | 184 |
| `core/permissions/guard/bash/rules.ts` | 534 | 378 | 89 | 158 |
| `core/permissions/guard/modes/classify.ts` | 190 | 361 | 269 | 231 |
| `core/permissions/guard/ps/powershell.ts` | 444 | 311 | 126 | 77 |
| `core/permissions/guard/ps/syntax.ts` | 457 | 187 | 101 | 35 |
| `core/permissions/guard/rules/git.ts` | 464 | 176 | 40 | 46 |
| `core/permissions/guard/lex/heredoc.ts` | 205 | 157 | 149 | 50 |
| `core/permissions/guard/lex/tokens.ts` | 121 | 133 | 4 | 4 |
| `extensions/completion-gate/index.ts` | 301 | 117 | 9 | 196 |
| `core/permissions/guard/lex/segments.ts` | 200 | 111 | 48 | 34 |
| `core/permissions/guard/rules/edit.ts` | 163 | 105 | 89 | 74 |
| `core/permissions/guard/lex/wrappers.ts` | 63 | 104 | 127 | 183 |
| `core/permissions/guard/rules/read.ts` | 193 | 104 | 38 | 104 |
| `core/permissions/guard/modes/paths.ts` | 42 | 79 | 67 | 60 |
| `core/permissions/guard/py-path.ts` | 188 | 70 | 22 | 6 |
| `core/permissions/guard/decide.ts` | 189 | 67 | 430 | 64 |
| `core/permissions/guard/ps/paths.ts` | 101 | 64 | 9 | 45 |
| `core/permissions/guard/modes/decide.ts` | 44 | 59 | 59 | 44 |
| demais 12 arquivos | 1209 | 337 | 132 | 238 |

Sobreviventes por operador: ConditionalExpression 1358, StringLiteral 690, EqualityOperator 417,
LogicalOperator 321, MethodExpression 246, BlockStatement 156, BooleanLiteral 121, outros 414.

## Leitura

- `decide.ts` (430 NoCoverage) e `modes/*` têm pouca cobertura **no recorte do Stryker**, não no repositório: a config
  exclui os testes que mexem em estado global (bypass, cache de política, settings), porque o Stryker roda os arquivos
  num processo só e esses testes vazam estado entre si (`vitest.stryker.config.ts`). Esses caminhos são cobertos pela
  suíte normal; o NoCoverage aqui mede o limite da ferramenta, não falta de teste.
- StringLiteral (690) é em grande parte texto de motivo de negação/mensagem: os testes conferem a decisão
  (`allow`/`ask`/`deny`), não o texto. Matar esses mutantes exige afirmar mensagens, o que engessa a redação sem ganho
  de segurança.
- ConditionalExpression/EqualityOperator/LogicalOperator (2096) são o sinal real: condições do parser de shell e das
  regras cuja inversão nenhum teste nota. São o alvo de qualquer rodada de fortalecimento.

## Situação frente ao GOAL

O item "Stryker nos módulos críticos com cada sobrevivente morto ou justificado" **não está fechado**: 5888
sobreviventes+NoCoverage só neste recorte, e auth, sanitização e persistência de durable/chord nem estão na config.
Matar ou justificar um a um é trabalho de várias rodadas por arquivo. Proposta ao dono (decisão de escopo, registrada
como pendente):

1. Fechar o épico com este relatório como linha de base medida e abrir um épico de mutação próprio.
2. Nesse épico, por arquivo e nesta ordem: `bash/rules.ts`, `rules/git.ts`, `bash/commands.ts`, `ps/powershell.ts`
   (as regras que decidem negação), só operadores lógicos/condicionais; StringLiteral de mensagem justificado em bloco.
3. Adicionar à config, um por vez e medido: auth (`packages/ai/src/auth`), sanitização de texto de terminal, quoting
   de shell, persistência de durable e chord (exigem config própria por pacote).
