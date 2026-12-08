# Épico de mutação, fase 2 (2026-12-07)

Decisão do dono (2026-12-07): seguir para a fase 2 depois da fase 1 (PR #541). Ramo `epic/mutation-2-2026-12-07`, a
partir do head do #541 (`28f0ac778`). Mesmo método e mesmo critério de pronto da fase 1 (`GOAL.md`).

## Escopo

O resto do recorte do Stryker (`scripts/ci/stryker/stryker.config.json`), em quatro grupos, um por lane:

| Grupo | Arquivos (`packages/coding-agent/src/`) |
|---|---|
| a | `core/permissions/guard/bash/read-scan.ts`, `bash/self-kill.ts`, `bash/inline-code.ts`, `bash/protected-writes.ts` |
| b | `core/permissions/guard/modes/*.ts`, `decide.ts`, `audit.ts`, `fail-open.ts` |
| c | `core/permissions/guard/ps/syntax.ts`, `ps/paths.ts`, `ps/cmd-exe.ts`, `rules/edit.ts`, `rules/read.ts`, `py-path.ts`, `index-at.ts` |
| d | `core/permissions/guard/lex/*.ts`, `shlex.ts`, `ansi-c.ts`, `extensions/completion-gate/index.ts` |

Fora (decisão do dono depois desta fase): auth (`packages/ai/src/auth`), sanitização de texto de terminal, persistência
de durable e chord, que pedem config própria por pacote.

## Pronto quando

- Cada grupo tem medição antes e depois, por arquivo.
- Todo mutante vivo de `ConditionalExpression`, `EqualityOperator`, `LogicalOperator`, `BooleanLiteral`,
  `BlockStatement`, `MethodExpression` e `StringLiteral` de cada arquivo tem uma linha na tabela de justificativas do
  grupo (`check-justified.py` dá `missing 0`, `extra-rows.py` dá `extra 0`), com motivo `Mensagem`, `Equivalente`,
  `Inalcançável`, `Fora do recorte` (só NoCoverage, nomeando o teste que o recorte exclui) ou `Ambiente`; nenhum
  "não equivalente".
- Testes novos em `packages/coding-agent/test/core/permissions/guard/mutation/<grupo>/` (e
  `test/extensions/completion-gate/mutation/` para o completion-gate), determinísticos, nomes estáveis, no máximo 800
  linhas por arquivo e 7 arquivos por diretório. Nenhuma asserção existente enfraquecida.
- Bug real achado: teste vermelho primeiro, correção mínima, entrada no CHANGELOG.
- Gate do repositório verde no head final, PR aberta empilhada no #541, sem merge.
