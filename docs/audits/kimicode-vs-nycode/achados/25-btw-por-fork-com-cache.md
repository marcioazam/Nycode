# 25. `/btw` como fork com o mesmo prefixo e tools só leitura

- Classe: **B** · Prioridade: P1 · Tamanho: M · Candidatos: KC22
- Área: [20. Hooks, plugins e features](../comparacoes/20-hooks-e-extensoes.md)

## O que o Kimi Code faz

`btw` faz fork do agente principal enviando exatamente o mesmo system prompt, a mesma lista de tools e o mesmo histórico,
para acertar o cache, e veta em runtime tudo fora de `Read`, `Grep` e `Glob`
(`packages/agent-core-v2/src/features/btw/btw.ts:3`, `packages/agent-core-v2/src/features/btw/btwService.ts:39-40`); aceita
perguntas de seguimento.

## Como o nycode faz

`/btw` (`packages/coding-agent/src/extensions/ui/btw.ts:62`) achata o histórico em texto até 200.000 caracteres (`:14`), sem
tools, em turno único e com `cacheRetention: "none"` (`:92`).

## Benefício e tokens

Numa sessão de 100k tokens, a pergunta lateral de hoje envia até ~50k tokens sem cache (200.000 caracteres); o fork lê o
prefixo do cache (0,1x do preço na Anthropic e no Kimi), algo como 90% a menos de custo de entrada por pergunta, e pode
ler o código atual em vez de responder só do histórico.

## Riscos

O fork precisa manter o prefixo idêntico (mesmas tools declaradas) e impedir escrita por veto, não removendo tools; sessões
sem cache (provedor sem cache) não ganham custo, só a capacidade de ler código.

## Spec de execução

1. `btw.ts`: montar a requisição com o system, as tools e as mensagens do ramo atual, acrescentando a pergunta como mensagem
   do usuário com um lembrete de "pergunta lateral, só leitura".
2. Executar num loop próprio com veto que só libera `read`, `grep`, `find`, `ls`; resultados ficam fora da sessão principal.
3. Manter o modo atual como fallback quando o provedor não tem cache.
4. Eval: perguntas laterais em sessões longas; medir custo de entrada (cacheRead/cacheWrite) e qualidade da resposta.

## Aceite

Custo de entrada por `/btw` medido cai pelo menos 70% em Anthropic; respostas iguais ou melhores no eval.

## Rollback

Flag que volta ao modo atual.
