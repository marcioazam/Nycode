# Épico de mutação (2026-12-07)

Decisão do dono (2026-12-06 e 2026-12-07): o épico de revisão (PR #539) fechou o Stryker na linha de base medida
(49,6%, `../epic-revisao-codebase-2026-12-01/21-stryker-guard-gate.md`) e este épico mata ou justifica os mutantes
sobreviventes. Ramo `epic/mutation-2026-12-07`, a partir de `c9674a26e` (head do #539, que não vai para `main` por
merge do agente).

## Escopo da fase 1

As regras que decidem negação no guard de permissões, nesta ordem (proposta do relatório 21):

1. `packages/coding-agent/src/core/permissions/guard/bash/rules.ts`
2. `packages/coding-agent/src/core/permissions/guard/rules/git.ts`
3. `packages/coding-agent/src/core/permissions/guard/bash/commands.ts`
4. `packages/coding-agent/src/core/permissions/guard/ps/powershell.ts`

Fora da fase 1 (fase 2, decisão do dono depois desta): os demais arquivos do guard e do completion-gate, e a entrada
na config de auth (`packages/ai/src/auth`), sanitização de texto de terminal, quoting de shell, persistência de durable e
chord.

## Pronto quando

- Cada arquivo da fase 1 tem medição antes e depois (`run-static.sh mutation-ts` com `STRYKER_MUTATE` no arquivo e
  `STRYKER_REPORT` guardando o JSON), com score, Survived e NoCoverage por operador.
- Todo mutante sobrevivente de `ConditionalExpression`, `EqualityOperator`, `LogicalOperator`, `BooleanLiteral`,
  `BlockStatement` e `MethodExpression` nesses arquivos está morto por um teste de comportamento (decisão
  `allow`/`ask`/`deny` ou valor devolvido, nunca detalhe de implementação) ou justificado como equivalente, com o
  motivo numa linha, em `relatorio.md`.
- `StringLiteral` de texto de motivo/mensagem justificado em bloco (os testes conferem a decisão, não a redação);
  `StringLiteral` que muda decisão (nome de comando, flag, caminho) entra na regra acima.
- NoCoverage desses arquivos: coberto por teste no recorte do Stryker ou justificado (caminho coberto só por teste que
  o recorte exclui por estado global, com o nome do teste).
- Nenhuma asserção existente enfraquecida, nenhum teste pulado; testes novos em
  `packages/coding-agent/test/core/permissions/guard/mutation/` (no máximo 7 arquivos), determinísticos.
- Gate do repositório verde no head final (`npm run check`, `./test.sh`, ci-static), PR aberta para o dono.

## Ferramenta

`~/.local/state/nycode-mutation/bin/stryker-file.sh <nome> <src relativo a packages/coding-agent>`: roda
`scripts/ci/run-static.sh mutation-ts` num só arquivo e guarda JSON e log em `~/.local/state/nycode-mutation/reports/`.
Precisa de `npm run build` antes (o recorte copia `dist/`).
