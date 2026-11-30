# Achado 32: Estimador único de tokens e projeção por delta assinado sobre âncora `usage`

## O que o `dsh` faz

Em `packages/llm/token-meter/src/estimate.ts:13-104` e `packages/llm/token-meter/src/surface-fold.ts:100-142`, o `dsh` unifica a contabilidade pré-chamada e pós-edição do contexto:
1. **Estimador único (`CHARS_PER_TOKEN = 4`)** (`estimate.ts:13-104`): todo módulo (`estimateContent`, `estimateSystemMessage`, `estimateMessage`, `estimateToolsTokens`) usa a mesma heurística, evitando divergências entre camadas de compactação e pré-cálculo.
2. **Projeção por delta assinado sobre âncora real (`surface-fold.ts:107-142`)**: quando ocorre compactação, poda de histórico ou alteração parcial na janela, `planSurfaceTokens`/`commitSurfaceTokens` calculam o delta assinado dos trechos removidos e inseridos sobre a última medição `usage` autoritativa do provedor, em vez de jogar fora a calibração inteira.

## Como o `nycode` faz hoje

1. **Divergência entre estimadores**: `packages/ai/src/utils/estimate.ts:13-44` define `CHARS_PER_TOKEN = 3.5` (e `ESTIMATED_IMAGE_CHARS = 4800`), enquanto `packages/coding-agent/src/core/compaction/compaction.ts:227-262` e helpers calculam com heurística `/ 4`.
2. **Descarte total da âncora após `context_edit`/`compaction`**: em `packages/coding-agent/src/core/compaction/compaction.ts:227-262`, `estimateProjectedContextTokens` descarta completamente o `lastAssistantUsage` assim que há qualquer `context_edit` ou `compaction` posterior, re-estimando todo o histórico do zero por heurística bruta de caracteres (incluindo ou perdendo `tools`/prompt caching real). Como consequência direta, `/context` (`packages/coding-agent/src/extensions/context-usage/index.ts:19-27`) fica preso exibindo `"Context usage: recalculating the token count (e.g. right after a compaction)."` até o turno seguinte do modelo.

## Diferença concreta

1. **Consistência da heurística**: `dsh` centraliza um estimador único (`4` chars/token) + framing estrutural; `nycode` mistura `3.5` e `4`.
2. **Preservação de âncora após podas**: `dsh` soma apenas `(tokens removidos vs inseridos)` sobre o último `usage` válido (`surfaceDeltaTokens`); `nycode` descarta a âncora inteira no primeiro `context_edit`/`compaction` e mostra `recalculating` em `/context`.
3. **Sem Cordis**: rejeitamos o acoplamento do `TokenMeter` a `SessionProjections` e `ShadowPriceClaim` ([16](16-arquitetura-cordis-vs-extensoes.md)), mantendo `usage-totals.ts` (`$`) nativo do `nycode`.

## Classificação

**Classe B** — Alterar a densidade de estimativa (`3.5` vs `4`) e o cálculo de `estimateProjectedContextTokens` desloca exatamente o limiar em que `shouldCompact()` dispara durante sessões longas: exige eval antes de adotar.

## Benefício esperado

- Elimina discrepâncias entre estimativa pré-request, disparo de compactação e `/context`.
- Mantém projeção calibrada imediatamente após podas de contexto ou compactações sem aguardar a próxima resposta da API (removendo o estado cego `"recalculating"`).

## Custo

- **Tokens/turno**: `0` extras; melhora a precisão do momento de compactação (menos compactações precoces desperdiçando contexto útil ou tardias causando overflow).
- **Latência**: cálculo `O(mensagens afetadas)` local desprezível em memória.
- **Manutenção**: baixa — consolidar helper único no `@nycode/ai` e ajustar `estimateProjectedContextTokens` em `compaction.ts`.

## Riscos e modos de falha

- Mudar `3.5 -> 4` altera a margem de segurança conservadora usada por alguns modelos densos em pontuação/código (como código C++/TypeScript minificado que chega próximo de `3.2–3.5` chars/token): se a margem ficar otimista demais, aumentam acertos de `context_overflow` antes do threshold de `shouldCompact`. O eval precisa medir especificamente a taxa de `overflow` vs eficiência de preenchimento de janela.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática local sem infraestrutura Cordis.

## Proposta para o `nycode`

1. Unificar a função de estimativa de tokens entre `packages/ai/src/utils/estimate.ts` e `packages/coding-agent/src/core/compaction/compaction.ts` usando uma única função configurável por modelo/densidade (avaliando `3.5` vs `4.0` conservador em benchmark).
2. Atualizar `estimateProjectedContextTokens` (`compaction.ts:227-262`) para computar o delta assinado sobre o último `getLastAssistantUsageInfo` válido quando houver `context_edit` / `compaction` (subtraindo estimativa dos blocos removidos e somando estimativa do resumo/novas entradas, com piso seguro >= `0`).
3. Expor o valor projetado em `getContextUsage()` para eliminar `"recalculating"` em `packages/coding-agent/src/extensions/context-usage/index.ts:24-27`.

## Testes necessários

- Testes unitários comparando erro absoluto entre projeção pós-poda e próximo `usage.input` simulado, além de regressão garantida de não-negatividade após remoção total de blocos grandes.

## Plano de eval

- **Métrica**: taxa de `isContextOverflow`, momento médio (turno) de disparo da 1ª compactação, taxa de conclusão em sessões longas e custo total USD.
- **Onde rodar**: suíte de sessões longas em `packages/evals` (> 40 turnos com muitas leituras de código denso e compactações) + `bench/` (Terminal-Bench 2.0). Nunca re-executar `cc-vanilla` nem o braço de referência upstream armazenado.
- **Critério**: redução de compactações prematuras e overflow zero mantendo IC BCa 90% >= `-0.05`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check`, testes unitários e eval de sessões longas aprovados.
- **Rollback**: restaurar `estimateProjectedContextTokens` em `compaction.ts` e `CHARS_PER_TOKEN` em `estimate.ts`.

## Prioridade

**Média (Classe B)** — Otimização sutil que depende diretamente de calibração empírica de overflow/densidade.
