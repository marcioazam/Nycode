# Achado 31: `structured_output` escopado por filho, `omitClosingText` e contexto de delegação em subagentes

## O que o `dsh` faz

Em `packages/subagent/subagent`, três refinamentos melhoram confiabilidade e custo de delegação sem depender do modelo in-process/Cordis:
1. **`structured_output` em duas fases por filho** (`src/structured.ts:20-158`): quando o chamador informa `outputSchema`, o filho recebe uma ferramenta exclusiva `structured_output` com o JSON Schema desejado e `STRUCTURED_OUTPUT_INSTRUCTION` no escopo isolado do filho. Se os argumentos violarem o schema, lança `ToolArgsError` permitindo retry no mesmo turno (`structured.ts:96-99`); na captura válida, chama `exec.concludeTurn()`, grava apenas após o evento final `tools/result` sem erro (`structured.ts:129-152`) e bloqueia chamadas posteriores via `tools.guard` monotônico (`structured.ts:122-124`).
2. **Supressão `omitClosingText` após mensagem direta ao pai** (`src/manager.ts:578-581`, `src/continuation-messages.ts:141-167`): se a última ação do subagente local foi enviar uma mensagem direta ao seu pai imediato antes de encerrar, `createSettlementMessage` substitui a repetição do último texto por uma linha curta evitando duplicar toda a resposta no contexto do pai.
3. **Seleção canônica ignorando turnos vazios só de usage** (`src/assistant-output.ts:22-75`): `finalAssistantOutput` seleciona a última mensagem não vazia do assistente, ignorando registros vazios de uso após `max_tokens`.

## Como o `nycode` faz hoje

1. Em `packages/coding-agent/src/extensions/subagent/core/params.ts:30-115`, `SubagentParams` suporta `isolation`, `model`, `maxTurns`, orçamento USD/profundidade e modos `single/parallel/chain/background`, mas **não** aceita `outputSchema` para extração estruturada validada em subagentes.
2. Em `packages/coding-agent/src/extensions/subagent/registry/registry-text.ts:30-63`, `backgroundCompletionText` envia sempre `run.output` (`L43,62`) mesmo quando o subagente já reportou integralmente via `team send` ao lead/pai (`packages/coding-agent/src/extensions/subagent/team/route.ts:62-89`), duplicando payload em tokens na sessão coordenadora.

## Diferença concreta

1. **Saída estruturada garantida no subagente**: `dsh` valida schema dentro do próprio filho com retry in-turn e guarda monotônica; `nycode` possui apenas exemplo avulso fora do `subagent` core.
2. **Deduplicação na liquidação**: `dsh` omite o resumo duplicado via `omitClosingText`; `nycode` repete o texto final ao pai além da mensagem `team`.
3. **Arquitetura de processos preservada**: mantemos integralmente os subprocessos OS isolados (`spawnChild`), worktrees e orçamento de profundidade/USD do `nycode`, sem adotar o runtime Cordis/Typert in-process do `dsh` ([16](16-arquitetura-cordis-vs-extensoes.md) e [rejeitados.md#c15](../rejeitados.md#c15-superfícies-acp-sdk-json-rpc-python-sdk-desktop-electron-web-ui-e-typert)).

## Classificação

**Classe B** — Expõe novo campo opcional `outputSchema` em `SubagentParams` (~`20–30` tokens no schema pai), adiciona instrução `STRUCTURED_OUTPUT_INSTRUCTION` + tool no filho quando usado e omite texto na mensagem de conclusão de subagentes: exige eval antes de adotar.

## Benefício esperado

- Extração determinística de JSON tipado em subagentes de análise/triagem sem pós-processamento frágil de markdown pelo modelo pai.
- Redução de tokens duplicados na janela do agente líder quando membros usam `team send` antes de finalizar.

## Custo

- **Tokens/turno**: `+20–30` tokens no parâmetro opcional `outputSchema` do `subagent`; no filho com schema ativo, `+90` tokens da definição `structured_output`; economia direta na conclusão quando `omitClosingText` dispara.
- **Latência**: neutra ou menor (retry de validação in-turn evita re-spawn pelo pai).
- **Manutenção**: média (~120 linhas isoladas entre `subagent/core/params.ts`, `core/child.ts` e `registry-text.ts`).

## Riscos e modos de falha

- Subagentes com tarefas pequenas podem esquecer `structured_output` e finalizar em prosa se não houver instrução clara ou falha explícita sem capture: espelhar exatamente o contrato do `dsh` marcando erro caso o filho encerre sem chamar `structured_output`.
- `omitClosingText` só deve ativar se nenhuma nova chamada de ferramenta ou nova produção relevante ocorreu **após** a mensagem direta ao pai (como `manager.ts` zera `omitClosingText` em novo `tool/call`).

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Implementado como extensão sobre os subprocessos do `nycode`.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/extensions/subagent/core/params.ts:30-115`: adicionar campo opcional `outputSchema` e propagar para o filho via arquivo temporário `0o600` ou flag CLI interna no `run.ts`/`child.ts`, registrando a ferramenta escopada `structured_output` (validação contra schema + guarda pós-captura encerrando o turno).
2. Em `packages/coding-agent/src/extensions/subagent/team/route.ts` e `registry/registry-text.ts:30-63`: rastrear flag `sentDirectToParentAfterLastTool` na conclusão de runs em background e aplicar redação equivalente a `omitClosingText` na mensagem final (`"Report already sent to parent; closing prose omitted."`).
3. Preservar `finalAssistantOutput` ignorando blocos vazios só de usage ao coletar saída do filho.

## Testes necessários

- Suíte determinística com `createHarness` em `packages/coding-agent/test/suite/`:
  - subagente com `outputSchema` corrige `INVALID_ARGS` na segunda chamada, bloqueia tools subsequentes pós-captura e retorna JSON validado ao pai;
  - falha explícita se terminar em texto livre sem chamar `structured_output`;
  - background subagent que envia mensagem direta ao lead imediatamente antes de encerrar não duplica o texto inteiro em `backgroundCompletionText`.

## Plano de eval

- **Métrica**: taxa de parse válido no primeiro ciclo de delegação estruturada, tokens consumidos pelo agente coordenador em fluxos `team`, custo total USD e assertividade final.
- **Onde rodar**: `packages/evals` (tarefas de triagem multi-arquivo com `outputSchema` e fluxos `team` com `send` direto) + não regressão no `bench/`. Nunca re-executar `cc-vanilla` nem o braço de referência upstream armazenado.
- **Critério**: ganho mensurável de confiabilidade estruturada e redução de tokens no coordenador mantendo IC BCa 90% >= `-0.10` no geral.

## Critérios de aceite e rollback

- **Aceite**: `npm run check`, suíte `test/suite/` e eval aprovados.
- **Rollback**: remover `outputSchema` de `params.ts` e flag de omissão em `registry-text.ts`.

## Prioridade

**Média (Classe B)** — Alto valor prático para pipelines e `team`, mas depende de eval para medir overhead no schema raiz.
