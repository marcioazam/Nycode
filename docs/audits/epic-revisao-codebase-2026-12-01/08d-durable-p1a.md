# 08d P1a: `packages/durable/src/harness/scheduling` e `test/harness/scheduling`

Lane P1a (prefixo U08-P1A). Regra do dono: nada foi executado (sem testes, tsc, build, estrutura); o orquestrador roda tudo no fim.

## Inventário

| Arquivo | Linhas (antes) | Lido | Achados |
| --- | ---: | --- | --- |
| `src/harness/scheduling/scheduler.ts` | 3401 | sim (inteiro) | U08-P1A-001 a 005 |
| `src/harness/scheduling/task-graph.ts` | 325 | sim | U08-P1A-002 |
| `test/harness/scheduling/cancellation-barrier.test.ts` | 243 | sim (imports, grep de caminhos e nomes privados; sem mudança) | nenhum |
| `test/harness/scheduling/group-commit.test.ts` | 796 | sim (imports, grep de caminhos e nomes privados; sem mudança) | nenhum |
| `test/harness/scheduling/idle-scopes.test.ts` | 641 | sim (imports, grep de caminhos e nomes privados; sem mudança) | nenhum |
| `test/harness/scheduling/scheduler-indexes.test.ts` | 262 | sim (imports, grep de caminhos e nomes privados; sem mudança) | nenhum |
| `test/harness/scheduling/scheduler-retention.test.ts` | 566 | sim (imports, grep de caminhos e nomes privados; sem mudança) | nenhum |
| `test/harness/scheduling/task-graph.test.ts` | 392 | sim (imports, grep de caminhos e nomes privados; sem mudança) | nenhum |

## Diário

- 2026-12-03: lane iniciada; `scheduler.ts` lido inteiro (3401 linhas). Os testes não importam `scheduler.ts` direto (usam a Harness e `SCHEDULER_INDEX_SIZES`/`SCHEDULER_IDLE_STATE` de `harness.ts`).
- 2026-12-03 (2): decomposição por script mecânico (`/tmp/p1a/split.py`, fora do repositório): reescreve `this.#x` para `s.<campo>` e `função(s, ...)`, gera 38 módulos; `model/state.ts` e a fachada `scheduler.ts` foram escritos à mão.
- 2026-12-03 (3): estado final: módulos gerados, `biome check --write` limpo, `noUndeclaredVariables`/`noUnusedVariables`/`noUnusedImports` limpos, sem ciclo de import de valor (script próprio), exports sem uso fora do próprio arquivo removidos, `s.<campo>` conferido contra `SchedulerState` (todos existem). Nada compilado nem executado (regra do dono). Depois desta entrada o script não é mais usado: edições seguintes foram à mão nos arquivos gerados.

## Plano de decomposição

Problema: uma classe de 3401 linhas com ~50 campos `#` e ~90 métodos privados; campos `#` não atravessam arquivos. Solução: um `SchedulerState` (`model/state.ts`) que é a única memória, agrupado por dono (`s.tree` índice de posse, `s.kept` contextos mantidos, `s.wakeup` timer e último wake) mais os espelhos planos (`live`, `runnable`, `invocations`, ...). Cada responsabilidade vira funções `f(s, ...)`. `TaskScheduler` (187 linhas) fica como fachada com a API pública idêntica e liga os `hooks` (`reconcile`, `drain`, `deliverWake`), que quebram o ciclo entre os gatilhos (`coordination/triggers.ts`) e as passagens que eles iniciam.

Camadas (cada uma só importa das anteriores, exceto `hooks`): `model/` (tipos, constantes, funções puras sobre registros, estado) → `coordination/` (região de decisão, gatilhos, chamadas ao host) → `ownership/` (índice de posse, carga de cadeias, caminhadas, cancelamento, ociosidade, chaves de membership) → `contexts/` + `tracking/` (espelho do commit) → `reconcile/` → `dispatch/` (resolução de definição, reserva, wake, drain) → `invocation/` (ciclo de vida, execução, passo de decisão, validação de espera) → `runtime/` (o `TaskRuntime` do handler) → `operations/` (open, join, abort, espera, inspeção).

| Diretório | Arquivos de código | Maior arquivo (linhas) |
| --- | ---: | ---: |
| `scheduling/` (raiz) | 2 (`scheduler.ts` 187, `task-graph.ts` 324) | 324 |
| `model/` | 6 | 220 |
| `coordination/` | 3 | 76 |
| `ownership/` | 6 | 149 |
| `contexts/` | 2 | 93 |
| `tracking/` | 2 | 127 |
| `reconcile/` | 3 | 85 |
| `dispatch/` | 4 | 179 |
| `invocation/` | 6 | 167 |
| `runtime/` | 2 | 336 |
| `operations/` | 4 | 118 |

## Achados

Todos de severidade baixa. Não encontrei defeito de execução (cancelamento, reentrada, consistência após crash) com prova: o código original é cuidadoso (região de decisão relida após publicação, passes que "pegam" o conjunto de candidatos antes de planejar, `finally` que rearma `kick`). Não afirmo mais do que li; nada foi executado.

| Id | Severidade | Achado | Estado |
| --- | --- | --- | --- |
| U08-P1A-001 | média (estrutura) | `scheduler.ts` com 3401 linhas e uma classe com todas as responsabilidades (limite 800). | Corrigido: divisão acima. |
| U08-P1A-002 | baixa | `LIVE_STATUSES` e `SCAN_PAGE_SIZE` duplicados em `scheduler.ts` e `task-graph.ts` (dois donos). | Corrigido: `model/constants.ts` é o dono; `task-graph.ts` importa. |
| U08-P1A-003 | baixa | Comentários de documentação órfãos/deslocados (linhas originais ~1901-1904, ~3189-3194, ~3316): o bloco descrevia outra função. | Corrigido: cada comentário foi para a função que descreve. |
| U08-P1A-004 | baixa (tipagem, ADR-0023) | `exactOptionalPropertyTypes`: `Invocation.links/record/fault` recebem `undefined` na limpeza e todo leitor testa `=== undefined`; `TaskSchedulerOptions.telemetry/readOnly` recebem `undefined` de `harness.ts` e os leitores usam `??` e `=== true`. | Corrigido: alargados para `\| undefined`. |
| U08-P1A-005 | baixa (tipagem) | `sorted.at(-1)![1]` em `markIdle` (sem invariante dita). | Corrigido: o laço ascendente guarda o último valor, sem `!`. |
| U08-P1A-006 | hipótese, não corrigida | `runInvocation` chama `erased(task).phases[checkpoint.phase]!(...)`: uma fase desconhecida num checkpoint durável (definição que removeu a fase sem subir a versão) dá `TypeError: ... is not a function`, sem nome da tarefa nem da fase; cai em `previous.failure` e a tarefa falha com mensagem confusa. Não confirmei que o registro impeça o caso; sem executar nada não escrevi o teste (um teste às cegas pode ficar vermelho pelo motivo errado). | Aberta, para o orquestrador decidir. |
| U08-P1A-007 | hipótese | `reservePass` deixa um `registry.snapshot()` que lança derrubar a Session (`failSession` em `drainReservations`), enquanto `runsNow` e `blockedReasonOf` só reportam. Provavelmente intencional (a reserva escreve), não confirmado. | Aberta, sem ação. |

Casts `as` e `!` que já existiam foram movidos como estavam (os que têm invariante óbvia: `s.live.get(id)!` sobre conjuntos espelhados, `progress!` no passo `progress`); não os reescrevi para não mudar comportamento sem compilador.

## TDD

| Achado | Teste vermelho | Teste verde |
| --- | --- | --- |
| U08-P1A-001 a 005 | n/a: refatoração sem mudança de comportamento; os seis arquivos de teste existentes são a caracterização (cancelamento, group commit, ociosidade, índices, retenção, grafo). | Orquestrador roda no fim. |
| U08-P1A-006 | não escrito (ver achado). | n/a |

## Estrutura

Antes: `scheduler.ts` 3401 linhas (1 arquivo > 800); `scheduling/` com 2 arquivos de código. Depois: 40 arquivos de código na árvore (maior: `runtime/task-runtime.ts` com 336 linhas), nenhum diretório com mais de 6 arquivos diretos. Os testes (6 arquivos, o maior `group-commit.test.ts` com 796) ficam como estão; nenhum teste novo foi criado, então nenhum passa de 800. Não rodei o scan de estrutura.

## Mapa de renomeações

Nenhuma movimentação de arquivo existente: `scheduler.ts` continua no caminho como fachada. Métodos privados viraram funções (principais): `#region` → `decisionRegion`, `#reconcile` → `reconcilePass`, `#drain` → `drainReservations`, `#reserve` → `reservePass`, `#step` → `decideStep`, `#phase` → `runPhase`, `#run` → `runInvocation`, `#start` → `startInvocation`, `#end` → `endInvocation`, `#terminate` → `terminateTask`, `#runtime` → `buildRuntime`, `#observe` → `observeCommit`, `#track` → `trackRecord`, `#resolve` → `resolveDefinition`, `#fit` → `fitDefinition`, `#settleIdle` → `settleIdle`, `#sweep` → `sweepDropped`, `#seal` → `sealScheduler`.

## Tipagem estrita

Não medido (regra do dono: sem tsc). Correções aplicadas: U08-P1A-004 e U08-P1A-005. Pendente de confirmação pelo tsc: o tipo das propriedades `activeMetric`/`durationMetric` de `SchedulerState` é inferido do construtor (como era no original).

## Testes

Nada rodado (regra do dono). Os testes existentes não importam `scheduler.ts` direto; passam por `harness.ts` e pela API pública, então devem continuar válidos sem mudança. `test/harness/scheduling/**` não foi editado.

## Achados herdados

`grep 'harness/scheduling' docs/audits/plano-remediacao-2026-11-27.md`: nenhuma linha. Nada a revalidar.

## Ripples fora do escopo

Aplicar na integração; depois cada reexportação em `scheduler.ts` (comentário `epic-integration`) sai. 5 ripples de import mais 1 de docs:

| Arquivo | Texto antigo | Texto novo | Por quê |
| --- | --- | --- | --- |
| `packages/durable/src/harness/harness.ts:55` | `import { type InvocationBinding, TaskScheduler } from "./scheduling/scheduler.ts";` | `import type { InvocationBinding } from "./scheduling/model/types.ts";` e `import { TaskScheduler } from "./scheduling/scheduler.ts";` | `InvocationBinding` mudou de dono |
| `packages/durable/src/harness/documents/live.ts:17` | `import type { SchedulerOutcome } from "../scheduling/scheduler.ts";` | `import type { SchedulerOutcome } from "../scheduling/model/types.ts";` | idem |
| `packages/durable/src/harness/tool-calls/tool.ts:55` | `import { closeSignal } from "../scheduling/scheduler.ts";` | `import { closeSignal } from "../scheduling/runtime/task-runtime.ts";` | idem |
| `packages/durable/src/harness/model-requests/generation.ts:52` | `import { endedByCrashes } from "../scheduling/scheduler.ts";` | `import { endedByCrashes } from "../scheduling/model/task-records.ts";` | idem |
| `packages/durable/src/index.ts:85` | `export type { BlockedReason } from "./harness/scheduling/scheduler.ts";` | `export type { BlockedReason } from "./harness/scheduling/model/types.ts";` | idem |

Verificado com `rg`: `knip.json`, `.dependency-cruiser.cjs`, `vitest.store.config.ts` (só cita arquivos de teste) e a configuração de cobertura não citam `scheduler.ts`. `TaskSchedulerOptions` não é reexportado (ninguém de fora importa).

## Docs a corrigir

`apps/p2/docs/research/chord-on-durable-objects.md:818`, `apps/p2/docs/plugin-loading.md:425` e `packages/chord/docs/durable-observers/book.md:426` citam `harness/scheduling/scheduler.ts` como lugar da lógica (agora é a fachada; a lógica está nos subdiretórios).

## Linhas de CHANGELOG

Nenhuma (refatoração interna, sem mudança visível ao usuário).

## Candidatos a teste de propriedade

`jsonEqual` (`model/task-records.ts`): simetria e igualdade com `JSON.stringify` em valores JSON gerados. Não escrito (nada pode ser executado para validar).

## O que não foi feito e por quê

- Nenhum teste novo: sem defeito confirmado, e a regra do dono proíbe rodar para ver o vermelho.
- Não reescrevi os casts e `!` herdados nem separei `runtime/task-runtime.ts` (336 linhas, já abaixo de 800).
- Não li os seis arquivos de teste linha a linha (só imports, caminhos e nomes privados), pois não foram alterados.
- Nada foi compilado: erros de tipo ou de ligação dos `hooks` só aparecerão no gate.

## Integração pelo orquestrador (2026-12-03)

- Ripples aplicados por `repoint-barrel-imports.py` (`harness.ts`, `documents/live.ts`, `tool-calls/tool.ts`,
  `model-requests/generation.ts`, `src/index.ts`); os três re-exports temporários de `scheduler.ts` saíram;
  superfície de `src/index.ts` igual à de HEAD (`export-surface.py`). Docs corrigidos: `apps/p2/docs/research/
  chord-on-durable-objects.md`, `apps/p2/docs/plugin-loading.md` (aponta `operations/abort.ts`),
  `packages/chord/docs/durable-observers/{book.md,index.html}`.
- Conferido: a fachada guarda o estado em `#state` (o `SchedulerState` não sai da classe); a divisão não acrescentou
  casts nem `!` (102 antes e depois, contados por script; as diferenças são prosa de comentários).
- Ficam abertos para a continuação da P1a: os casts que já existiam (`runtime/task-runtime.ts`, a montagem do
  runtime apagado `ErasedRuntime`, cerca de 20 `as`) contrariam "sem casts para calar tipos" e precisam de tipos que
  os dispensem; U08-P1A-006 e 007 (hipóteses sem teste) precisam ser confirmadas ou falsificadas; nenhum teste novo foi
  escrito, e os testes de `test/harness/scheduling/` ainda não foram lidos contra a árvore nova.
