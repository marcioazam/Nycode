# 12. Teto de contexto observado e oferta de compactar na troca de modelo

- Classe: **A** · Prioridade: P1 · Tamanho: P-M · Candidatos: KA15, KA17
- Área: [13. Compactação](../comparacoes/13-compactacao.md)

## O que o Kimi Code faz

1. Após overflow, memoriza o teto efetivo por modelo (`observedMaxContextTokensByModel`,
   `packages/agent-core-v2/src/agent/fullCompaction/fullCompactionService.ts:115`, `:210`) e usa nos ciclos seguintes.
2. Trocar de modelo ou de esforço numa sessão com histórico oferece "compactar e continuar", "continuar com custo cheio" ou
   cancelar; a troca só acontece depois da compactação concluir (`compactForModelSwitch`, `apps/kimi-code/src/tui/commands/config.ts`;
   nota de `inventario/app-kimi-code-08.md`).

## Como o Nycode faz

Recuperação de overflow uma vez por ciclo (`_overflowRecoveryAttempted`, `packages/coding-agent/src/core/agent-session.ts:509`),
sem memória do teto real; se o provedor aceita menos do que o catálogo diz, o mesmo overflow volta a cada ciclo. A troca de
modelo aplica na hora (`packages/coding-agent/src/modes/interactive/mode-actions/selectors.ts`).

Exemplo: sessão de 150k tokens em Claude troca para outro modelo; a próxima requisição reenvia 150k sem cache. Compactar antes
envia o resumo (alguns milhares de tokens) e o turno seguinte já parte de um prefixo pequeno.

## Benefício

Uma troca de modelo em sessão longa deixa de custar um prefixo inteiro sem cache; overflow repetido some.

## Custo e riscos

Baixo. O diálogo só aparece com histórico acima de um limiar (por exemplo 20k tokens) e é dispensável. Zero tokens no
prompt; a compactação é a existente.

## Spec de execução

1. `agent-session.ts`: no overflow, registrar `observedLimit = tokens da requisição que falhou − margem` por `provider/model`
   em memória da sessão e na entrada de sessão; `compaction/threshold.ts` usa `min(janela do catálogo, observedLimit)`.
2. Seletor de modelo e de thinking: com contexto acima do limiar, perguntar "Compactar e trocar / Trocar direto / Cancelar";
   em `-p` e RPC, sem pergunta (setting `harness.compactOnModelSwitch: ask | always | never`, padrão `ask`).
3. Testes: overflow simulado com faux reduz o limiar do ciclo seguinte; troca com "compactar" chama `compact` antes de mudar
   o modelo.

## Aceite

Testes acima; custo medido numa sessão de exemplo (tokens de entrada do primeiro turno após a troca, com e sem compactar)
registrado no PR.

## Rollback

`harness.compactOnModelSwitch = never` ou reverter.
