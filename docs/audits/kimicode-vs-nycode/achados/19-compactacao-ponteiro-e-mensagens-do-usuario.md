# 19. Compactação: ponteiro de recuperação e orçamento das mensagens do usuário

- Classe: **B** · Prioridade: P2 · Tamanho: P-M · Candidatos: KA14, KA16
- Área: [13. Compactação](../comparacoes/13-compactacao.md)

## O que o Kimi Code faz

1. O resumo recebe o rodapé `## Context Recovery` com o caminho do `wire.jsonl` e as faixas de linhas de cada janela resumida,
   para o modelo reler detalhes sob demanda (`packages/agent-core-v2/src/agent/fullCompaction/contextRecovery.ts:13`, template
   `context-recovery-footer.md`).
2. Mensagens reais do usuário têm orçamento próprio de 20.000 tokens (2.000 de cabeça, o resto de cauda) fora do resumo
   (`packages/agent-core-v2/src/agent/contextMemory/compactionHandoff.ts:10-11`, `:64`).

## Como o Nycode faz

`compact` (`packages/coding-agent/src/core/compaction/compaction.ts:962`) mantém ~20.000 tokens recentes literais
(`keepRecentTokens`, `:135`) e anexa listas de arquivos lidos e modificados; pedidos antigos do usuário só sobrevivem no
texto do resumo.

## Tokens (o200k_base)

O rodapé do Kimi com duas janelas mede 485 tokens por resumo; uma versão curta (caminho + faixas, uma frase) fica perto de
60. O orçamento de mensagens do usuário não soma tokens: troca parte do resumo por texto literal.

## Benefício

Depois de várias compactações o modelo ainda vê o pedido original do usuário e sabe onde reler o detalhe perdido.

## Riscos

Mudam o contexto pós-compactação: exigem eval. O modelo pode gastar leituras demais no JSONL; limitar a dica a "quando
precisar de detalhe".

## Spec de execução

1. `compaction.ts`: ao gerar o resumo, anexar `Session log: <path>; summarized entries: <firstId>..<lastId>` (versão curta).
2. Reservar até 20.000 tokens para mensagens do usuário (cabeça 2.000 + cauda), fora do resumo, com nota de elisão.
3. Eval em `packages/evals`: tarefas longas com 2+ compactações; comparar acerto, tokens e leituras do JSONL.

## Aceite

Eval sem queda de acerto e com custo dentro de +3%.

## Rollback

Flag por item.
