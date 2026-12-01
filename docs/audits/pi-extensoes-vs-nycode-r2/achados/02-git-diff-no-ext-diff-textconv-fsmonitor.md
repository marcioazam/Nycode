# Achado 02 (`Classe A`): Blindar Sondagens `git diff` contra `diff.external`, `textconv` e `core.fsmonitor`

## 1. Origem e Motivação

- **Pacote de origem:** `#17 pi-advisor-flow@0.18.0` ([ficha 17](../fichas/17-pi-advisor-flow.md)), licença `MIT`.
- **Ação:** `ADOTAR ideia (clean-room)` (flags nativas do próprio `git`).
- **Classe:** `Classe A` (`0` tokens/turno, fora de prompt/schema/loop, `0` dependências npm novas).
- **Por que o pacote em si foi descartado:** `pi-advisor-flow` tem `24.778` LOC, `1.919` tokens de schema/prompt e `3H` no `grego.py`; o `nycode` já possui `/advisor` enxuto em `packages/coding-agent/src/extensions/claude-compat/commands/agents/advisor.ts:1-170`. Contudo, `package/src/git.ts:141-147` passa `--no-ext-diff --no-textconv`, expondo uma lacuna de segurança objetiva nas leituras Git do `nycode`.

## 2. Benefício e Problema Concreto

Ao abrir um repositório Git clonado de terceiros (não confiável):

- `packages/coding-agent/resources/statusline/calm-statusline.mjs:86` executa `git diff` automaticamente a cada turno/atualização da barra de status.
- `packages/coding-agent/src/extensions/ui/diff.ts:74,92` (`origin/main`) e `PR #464 (packages/coding-agent/src/extensions/ui/diff.ts:76,95)` + `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts:18-21)` já passam `--no-optional-locks`, mas **não** desabilitam `diff.external`, `textconv` nem `core.fsmonitor`.
- Um `.git/config` ou `.gitattributes` malicioso pode acionar comandos arbitrários via `diff.external`, `diff.<driver>.textconv` ou `core.fsmonitor` durante simples sondagens read-only do harness.

## 3. Custo (Tokens, Latência e Manutenção)

- **Tokens/turno:** `0` (`o200k_base`).
- **Latência:** `0 ms` extras (tende a reduzir latência por evitar filtros externos e spawn de fsmonitor).
- **Manutenção:** `~15` LOC em 3 arquivos existentes, `0` dependências novas.

## 4. Riscos e Mitigações

- **Risco:** usuário com filtro `textconv` customizado em `/diff` não verá saída transformada no viewer interno.
- **Mitigação:** desejável por contrato — `calm-statusline.mjs` faz parse estrito de `--shortstat`/`--numstat` (filtros externos quebram o parser) e sondagens automáticas nunca devem executar hooks arbitrários de `.git/config`.

## 5. Especificação Técnica (Arquivos e Mudanças)

- `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts:18-21)`:
  - Prefixar as invocações read-only com `-c core.fsmonitor=false` (além de `--no-optional-locks`) e, para subcomandos `diff`/`show`, incluir `--no-ext-diff --no-textconv`.
- `packages/coding-agent/src/extensions/ui/diff.ts:74-96`:
  - Passar `-c core.fsmonitor=false` e `--no-ext-diff --no-textconv` nas invocações de `git diff`.
- `packages/coding-agent/resources/statusline/calm-statusline.mjs:84-92`:
  - Passar `-c core.fsmonitor=false` e `--no-ext-diff --no-textconv` na sondagem de `git diff --shortstat`.

## 6. Plano de Testes e Eval

- **Classe A — sem eval pago obrigatório:** testes unitários determinísticos (`vitest` e `node:test`):
  - Criar repositório Git temporário com `git config diff.external "sh -c 'touch PWNED'"` e `.gitattributes` com `diff=evil` + `diff.evil.textconv`, executar a sondagem de `git-read.ts`, `ui/diff.ts` e `calm-statusline.mjs`, e assegurar que `PWNED` nunca é criado.
  - Verificar que `--no-optional-locks`, `-c core.fsmonitor=false`, `--no-ext-diff` e `--no-textconv` permanecem nos argumentos emitidos.

## 7. Critérios de Aceite, Rollback, Prioridade e Tamanho

- **Aceite:** testes de repositório malicioso verdes sem execução de `diff.external`/`textconv`/`fsmonitor`; `npm run check` e `./test.sh` limpos.
- **Rollback:** `git revert` atômico de 1 commit.
- **Prioridade:** `P1` (execução arbitrária em repositório não confiável).
- **Tamanho:** `PP` (`~15` LOC + testes).
