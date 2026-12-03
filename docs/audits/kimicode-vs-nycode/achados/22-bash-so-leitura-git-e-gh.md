# 22. Liberar bash só leitura de `git`/`gh` provado por análise estática

- Classe: **B** · Prioridade: P2 · Tamanho: M · Candidatos: KB12, KC13
- Áreas: [06. Shell](../comparacoes/06-shell.md), [11. Permissões](../comparacoes/11-permissoes-e-aprovacoes.md)

## O que o Kimi Code faz

`isReadonlyBash` (`apps/kimi-code/src/utils/readonly-bash.ts:183`) sobre o parser `packages/tree-sitter-bash` (orçamento de
500 ms e 20.000 nós) aceita atribuições seguras (`LC_*`, `PAGER=cat`), redirecionamentos para `/dev/null` e `2>&1`, e
subcomandos de leitura de `git` (bloqueando `-c`, `--output`, `--ext-diff`, `--textconv`) e `gh` (inclusive `gh api` GET).
Desde a 2.8.0, em "Always Ask", esses comandos rodam sem pergunta; uma regra `ask` volta a pedir (CHANGELOG 2.8.0).

## Como o Nycode faz

O classificador do guard (`packages/coding-agent/src/core/permissions/guard/modes/classify.ts`) usa o lexer próprio, recusa
qualquer redirecionamento ou atribuição e não trata `git`/`gh` de leitura; em modo default, `git log --oneline | head` é
perguntado.

## Benefício

Menos aprovações falsas no fluxo mais comum de inspeção de repositório. Zero tokens no prompt.

## Riscos

Classe B porque muda o que roda sem pergunta (assertividade de segurança). Um falso "só leitura" executa algo com efeito:
exige suíte de casos adversariais (`GIT_EXTERNAL_DIFF`, `-c core.pager=`, `--output`, `gh api -X POST`).

## Licença

Kimi Code é MIT; a tabela de subcomandos e os casos de teste podem ser portados com atribuição.

## Spec de execução

1. Depende do parser AST (codex achado 11 ou zcode achado 12); o pacote `packages/tree-sitter-bash` do Kimi é candidato de
   implementação (TS puro, zero dependências, suíte diferencial contra o WASM oficial).
2. `classify.ts`: modo `readonly` para `git` e `gh` com allowlist de subcomandos e flags proibidas; redirecionamentos só para
   `/dev/null` e entre descritores.
3. Respeitar regras `ask` do achado 03.
4. Testes: os casos de `apps/kimi-code/test/utils/readonly-bash.test.ts` adaptados, mais a suíte `guard-pathological`.

## Aceite

Zero falso positivo na suíte adversarial; contagem de perguntas numa sessão de inspeção de repositório cai (medir).

## Rollback

Desligar o modo `readonly` estendido.
