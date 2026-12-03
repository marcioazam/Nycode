# 01. Loop e sessão: Kimi Code x Nycode

Escopo: o ciclo turno → passo → chamadas de ferramenta, filas de entrada (steer, follow-up, lembretes), interrupção e
proteção contra repetição. Caminhos do Kimi relativos a `~/source/kimi-code-ref`; do Nycode, à raiz do repo.

## Kimi Code

1. O motor monta o loop por serviço DI: `AgentLoopService` (`packages/agent-core-v2/src/agent/loop/loopService.ts:166`)
   delega ao runtime sem DI `createLoop` (`packages/core/src/loop/create-loop.ts:199`).
2. O loop tem três caixas de entrada: `normal` (prompts), `notify` (fecha o turno no próximo ponto de continuação e
   abre outro) e `remind` (lembretes que só entram no próximo turno que roda passos, sem acordar o loop)
   (`packages/core/src/loop/create-loop.ts`, `loop-actor.ts`; nota da Fase 1 em `inventario/core-02.md`).
3. Antes de cada requisição, as conclusões de ferramentas movidas para segundo plano são entregues
   (`settleCompletions`, `packages/core/src/loop/loop-actor.ts:1072`). Uma ferramenta em execução pode ser desanexada
   (`detachTool`, `loop-actor.ts:728`): o modelo recebe na hora um ack com `task_id` e, no fim, um aviso
   `[async tool completed]` pela caixa `notify`.
4. Argumentos inválidos não viram histórico: a tentativa inteira vira `invalid_tool_arguments`, a mensagem do
   assistente é descartada e a nova tentativa sai com uma mensagem de sistema temporária
   (`packages/core/src/llm/policy/settle.ts:228`, `packages/core/src/llm/tool-arguments.ts:105`).
5. Escalonamento por conflito de acesso: `ToolScheduler` (`packages/agent-core-v2/src/agent/toolExecutor/toolScheduler.ts:20`)
   roda leituras em paralelo e serializa escritas contra a mesma subárvore, devolvendo resultados na ordem do provedor.
6. Repeat breaker: `AgentToolDedupeService` (`packages/agent-core-v2/src/agent/toolDedupe/toolDedupeService.ts:145`)
   escalona lembretes nas sequências 3, 5, 8 e 12 de chamadas idênticas entre passos e encerra o turno com
   `stopReason: 'repeat_breaker'` (`toolDedupe.ts:18`) acima de 12; desligável por `KIMI_CODE_REPEAT_BREAKER`
   (`toolDedupeService.ts:34`).
7. Interrupção pelo usuário: o resultado abortado diz ao modelo que foi ação deliberada e que não deve repetir
   (`packages/core/src/utils/abort.ts:25`).
8. Observabilidade no contexto: cabeçalho `Wall time: X s` em resultados de ferramentas demoradas
   (`packages/agent-core-v2/src/agent/contextMemory/toolResultRender.ts:35`) e vigia de 10 min para turno silencioso
   (`armTurnWatch`, `packages/agent-core-v2/src/agent/loop/turnProjection.ts:778`).

## Nycode

1. `agentLoop` (`packages/agent/src/agent-loop.ts:80`) e a classe `Agent` (`packages/agent/src/agent.ts:194`) rodam o
   ciclo; `AgentSession` (`packages/coding-agent/src/core/agent-session.ts`) adiciona sessão, compactação e extensões.
2. Duas filas: `steeringQueue` e `followUpQueue` (`packages/agent/src/agent.ts:197-198`, `steer` em `:308`,
   `followUp` em `:313`). Não há fila de lembretes que espera o próximo turno sem acordá-lo.
3. Segundo plano é decidido antes da execução (`run_in_background`, `packages/coding-agent/src/core/tools/bash.ts:46`);
   não existe desanexar uma ferramenta já em curso.
4. Argumentos são validados na execução (`validateToolArguments`, `packages/agent/src/agent-loop.ts:913`); a falha
   volta como resultado de erro (`createErrorToolResult`), que fica no histórico e é reenviado a cada passo.
5. Paralelismo: lotes sequenciais ou paralelos por ferramenta (`executionMode`, `agent-loop.ts:612-685`) e
   serialização só de mutações no mesmo arquivo (`withFileMutationQueue`,
   `packages/coding-agent/src/core/tools/file-mutation-queue.ts:32`).
6. Aviso de repetição já existe: sequência de chamadas idênticas gera `<system-reminder>` a partir de 3, até 3 avisos,
   desligável por `NYCODE_DISABLE_LOOP_WARNING` (`agent-loop.ts:311-336`). Não há parada forçada do turno.
   Correção da Fase 1: a nota de `inventario/agent-core-v2-04.md` dizia "sem equivalente".
7. Interrupção devolve só `Operation aborted` (`agent-loop.ts:803`, `:898`).
8. `durationMs` é medido (`agent-loop.ts:1021`) mas não é mostrado ao modelo; não há vigia de turno silencioso.

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Repetição | lembretes escalonados e parada em >12 | lembretes a partir de 3, máx. 3, sem parada | Kimi: a parada corta laço infinito caro; o Nycode só avisa |
| Argumentos inválidos | tentativa descartada, retry com aviso efêmero | erro vira resultado persistido | Kimi em tokens (o erro não fica no prefixo); o Nycode é mais simples e auditável |
| Escalonamento | álgebra de acessos por caminho | modo por ferramenta + fila por arquivo | Kimi em paralelismo seguro de leituras e escritas disjuntas |
| Segundo plano | desanexar em execução | só antes de iniciar | Kimi: o usuário salva um comando longo sem matá-lo |
| Caixas de entrada | `normal`, `notify`, `remind` | `steer`, `followUp` | Kimi: lembretes não acordam o loop nem viram turno |
| Interrupção | texto que proíbe retry automático | `Operation aborted` | Kimi: evita que o modelo repita a ação cancelada |
| Duração no contexto | `Wall time` em tools lentas | não mostrado | Kimi ajuda o modelo a calibrar timeouts; custo de tokens pequeno |

## Impacto

- Tokens: repeat breaker e aviso de interrupção custam algumas dezenas de tokens só quando disparam; descartar
  argumentos inválidos economiza o erro persistido (dezenas a centenas por ocorrência); `Wall time` custa cerca de
  8 tokens por resultado lento.
- Assertividade: parada por repetição e texto de interrupção mudam o comportamento do modelo (exigem eval).
- Latência: escalonador por acesso reduz tempo de parede em lotes de leitura.
- Manutenção: escalonador e desanexação são médios a grandes (tocam `agent-loop.ts` e `bash.ts`).

## Candidatos a achado

1. **KA1. Parada forçada no aviso de repetição** (B): após N avisos sem mudança, encerrar o turno com motivo próprio.
   Benefício: corta laço caro. Custo: P (`packages/agent/src/agent-loop.ts`). Novo (o zcode achado 07 trata
   `rapid_refill` do auto-compact, não repetição de tools).
2. **KA2. Retry efêmero para argumentos inválidos** (B): não persistir a tentativa inválida; reenviar com aviso de
   sistema temporário. Custo: M (`agent-loop.ts`, `packages/agent/src/agent.ts`). Relacionado, sem duplicar:
   zcode achado 23 (continuação `length`).
3. **KA3. Texto de interrupção deliberada** (B): trocar `Operation aborted` pelo aviso que proíbe retry automático
   quando o abort vem do usuário. Custo: P (`agent-loop.ts`). Novo.
4. **KA4. Escalonador por acesso a caminho** (B): paralelizar leituras e escritas disjuntas. Custo: G. Duplica em
   parte o codex achado 09 (execução híbrida com RwLock); fica como reforço desse achado, não novo.
5. **KA5. Desanexar ferramenta em execução** (B): mover um `bash` em curso para segundo plano. Custo: M-G
   (`bash.ts`, `extensions/run`). Novo.
6. **KA6. Caixa `remind`** (C): o Nycode injeta lembretes por extensão (`<system-reminder>` via `context`), já cobre o
   caso sem um terceiro canal no loop.
7. **KA7. `Wall time` e vigia de turno silencioso** (B): mostrar duração de tools lentas ao modelo; vigia de 10 min.
   Custo: P. Novo.

## Veredito

O loop do Nycode é equivalente e mais simples; os ganhos reais do Kimi são a parada por repetição, o retry efêmero
de argumentos inválidos e o texto de interrupção, todos classe B.
