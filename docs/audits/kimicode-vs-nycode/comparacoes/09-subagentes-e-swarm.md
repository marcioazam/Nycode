# 09. Subagentes, swarm e Tower: Kimi Code x nycode

Escopo: delegação a subagentes, fan-out paralelo, controle de rate limit, worktrees e o modo experimental Tower.

## Kimi Code

1. Tool `Agent` (`packages/agent-core-v2/src/agent/tools/agent/agentTool.ts`, 360 tokens de descrição) roda o subagente
   no mesmo processo (`runAgentTurn`, `packages/agent-core-v2/src/session/subagent/runAgentTurn.ts:41`), guarda a cauda de
   32 KiB da saída e devolve `[partial output]` em cancelamento. Retorno estruturado com `stop_reason`, `resume_hint` e
   `partialOutput`; `Agent(resume=...)` reconstrói subagente despejado a partir dos metadados.
2. Pool de modelos `[secondary_model]` entregue ao modelo por lembrete (`packages/agent-core-v2/src/agent/subagentModelsReminder/subagentModelsReminderService.ts:16`), sem mudar a
   definição da tool, e validado no início da sessão (`packages/agent-core-v2/src/session/subagent/subagentModelsValidationService.ts:9`).
3. `AgentSwarm` (381 tokens): até 128 itens por template, `resume_agent_ids`, resultado XML tipado; desde a 2.3.2 só o
   usuário liga o modo swarm (`apps/kimi-code/CHANGELOG.md`, 2.3.2) e `/swarm` mostra aviso de alto consumo.
   `AgentRunBatch` faz rampa de 5 + 1 a cada 700 ms, suspende e reenfileira em 429, recupera +1 após 3 min
   (`packages/agent-core-v2/src/features/swarm/session/agentRunBatch.ts:41-46`).
4. Tower (experimental, `packages/agent-core-v2/src/features/tower/flag.ts:8-12`): 13 tools (64 a 572 tokens cada,
   lembrete de 1.273), missões `build`/`survey`/`artifact` em worktrees git, revisor independente no SHA exato,
   snapshot do WIP da base por `GIT_INDEX_FILE` (`protocol/baseWip.ts:29-40`), veto de escrita fora da própria
   worktree e veto AST de `git reset --hard`/`git clean` no checkout principal (`towerService.ts:361`, `bashGuard.ts:55-60`).
5. Exclusão mútua central entre `tower` e `plan`/`swarm`/`goal` (`modeMutex/modeMutexService.ts:19`).
6. Desde a 2.3.2 o agente não delega por iniciativa própria; só quando o usuário, o `AGENTS.md`, uma skill ou um modo
   pede (CHANGELOG 2.3.2). A 2.8.0 removeu o parâmetro experimental `fork` (herdar a conversa do pai).

## nycode

1. Extensão `subagent` (`packages/coding-agent/src/extensions/subagent/index.ts:273`): modos `single`/`parallel`/`chain`,
   `background`, `send`, `resume`; cada filho é um processo separado (`core/run.ts`) com cauda parcial e transcript.
2. Roteamento determinístico por tier, custo e risco com teto do pai, tolerante a falha
   (`packages/coding-agent/src/extensions/subagent/routing/route.ts:96`, `policy.ts:65`).
3. Concorrência até `MAX_PARALLEL_TASKS = 8` com controlador AIMD que reduz em rajadas de 429 e recupera aditivamente,
   mais parada imediata em erro de credencial ou modelo (`ProviderStopError`)
   (`packages/coding-agent/src/extensions/subagent/core/concurrency.ts:1-8`, `:59`). Correção da Fase 1: as notas de
   `inventario/agent-core-v2-08.md` e `-22.md` diziam pool fixo sem backoff.
4. Worktree por subagente a partir da branch padrão, sem WIP do pai e sem policiar saída da worktree
   (`packages/coding-agent/src/extensions/subagent/core/worktree.ts:1-9`).
5. Modo `team` (fila com reserva de arquivos, `team/tasks.ts`) e `fleet` (inbox por polling), ligados por
   `NYCODE_TEAMS=1` ou `/team on`; sem mutex com `plan`/`goal`.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Execução do filho | no processo | processo separado | Kimi em latência de partida; nycode em isolamento e falha contida |
| Escolha de modelo | pool exposto ao modelo | roteador determinístico | nycode: não gasta tokens nem depende do modelo escolher bem |
| 429 | rampa, suspensão, requeue | AIMD + ProviderStop | empate funcional |
| Fan-out por template | `AgentSwarm` 128 itens, XML | `parallel` até 8 | Kimi em escala; nycode em custo |
| Worktree com WIP | snapshot da base | branch padrão | Kimi: o filho vê o trabalho não commitado do pai |
| Fuga da worktree | vetada | só documentada | Kimi |
| Merge gate | revisor no SHA exato | não há | Kimi; no nycode o gate fica no orquestrador e no `git-delivery` |
| Mutex de modos | central | não há | Kimi; risco real só com `team` + `goal` |

## Impacto

- Tokens: Tower custa milhares de tokens fixos quando ligado; swarm do Kimi é declaradamente caro.
- Assertividade: snapshot de WIP evita subagente trabalhando sobre base velha.
- Manutenção: Tower é enorme (store, gate, rate limit); fora de proporção para o nycode.

## Candidatos a achado

1. **KC3. Worktree do subagente com snapshot do WIP do pai** (A): commit temporário via `GIT_INDEX_FILE` para o filho
   herdar mudanças não commitadas sem tocar o checkout. Custo: P-M (`extensions/subagent/core/worktree.ts`). Novo;
   respeita a licença MIT com atribuição se portar o algoritmo.
2. **KC4. Veto de escrita fora da worktree do subagente** (A): o gate recusa `edit`/`write` cujo caminho resolvido saia
   da worktree do filho. Custo: P (`core/permissions/gate.ts` + contexto do subagente). Novo.
3. **KC5. Mutex entre `team`, `plan-mode` e `goal`** (A): recusar ou pausar combinações conflitantes. Custo: P. Novo.
4. **KC6. Tower** (C): custo fixo alto, experimental no próprio Kimi; o fluxo de lanes + `git-delivery` do harness já
   cobre a orquestração.
5. **KC7. Pool de modelos exposto ao modelo** (C): o roteador determinístico do nycode é mais barato e previsível.
6. **KC8. Subagente no mesmo processo** (C, duplicado): já avaliado no codex achado 15.
7. **KC9. `AgentSwarm` por template com 128 itens** (C): codex C-11 já rejeitou fan-out por CSV; mesmo motivo.

## Veredito

O nycode cobre rate limit e roteamento melhor; os ganhos baratos são snapshot do WIP, veto de fuga da worktree e mutex
de modos, todos classe A.
