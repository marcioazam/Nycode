# Inventário `dsh`: `packages-schedule`

Total: **41** arquivos (12090 linhas; `codigo`: 10, `teste`: 31, `gerado`: 0; `sem equivalente`: 41).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/schedule/schedule/src/client.ts` | codigo | `sem equivalente` | [2L] Barrel browser-safe que reexporta apenas tipos de ./types.ts (L2). |
| `packages/schedule/schedule/src/delivery-history.ts` | codigo | `sem equivalente` | [65L] Implementa retenção por janela/contagem em appendDelivery (L19-38) e paginação reversa por cursor em deliveryHistoryPage (L47-65). |
| `packages/schedule/schedule/src/domain.ts` | codigo | `sem equivalente` | [1320L] Decodifica registros em decodeScheduleRecord (L604-616), resolve ocorrências latest-only (L627-829, L1269-1274) e gera framing JSON anti-forja (L1160-1193). |
| `packages/schedule/schedule/src/index.ts` | codigo | `sem equivalente` | [804L] Implementa o serviço Cordis/Typert ScheduleService (L225-802) com fila FIFO serialize (L796-801), hooks workspace/session-activity/stop (L325-343) e avisos. |
| `packages/schedule/schedule/src/runtime.ts` | codigo | `sem equivalente` | [504L] Orquestra timer único em ScheduleRuntime (L68-504) com drive (L197-226), lotes deliverDue (L234-286) e recuperação recoverOutstandingExecution (L310-347). |
| `packages/schedule/schedule/src/storage.ts` | codigo | `sem equivalente` | [138L] Define scheduleTaskSchema (L68-129) com leitura compatível v1/v2 e registra o domínio scheduleDomain (L135-138). |
| `packages/schedule/schedule/src/types.ts` | codigo | `sem equivalente` | [636L] Declara contratos tipados de tarefas, alvos, erros e histórico (L14-595) além de module augmentations Typert/Cordis/Workspace/Session (L597-636). |
| `packages/schedule/schedule/src/update.ts` | codigo | `sem equivalente` | [100L] Implementa despacho tipado em createScheduleRecord (L30-41) e detecção de equivalência/reativação em updateScheduleRecord (L78-100). |
| `packages/schedule/schedule/tests/change-notice.spec.ts` | teste | `sem equivalente` | [114L] Testa entrega de avisos schedule/changed sem abrir turnos novos. |
| `packages/schedule/schedule/tests/cron.spec.ts` | teste | `sem equivalente` | [231L] Testa validação, decodificação, seleção e edição de regras cron. |
| `packages/schedule/schedule/tests/daily.spec.ts` | teste | `sem equivalente` | [266L] Testa criação, DST/gaps, limites 4-dígitos e coalescência daily. |
| `packages/schedule/schedule/tests/delete-inactive.perf.ts` | teste | `sem equivalente` | [183L] Benchmark de remoção em lote deleteInactive no backend JSON. |
| `packages/schedule/schedule/tests/delete-inactive.spec.ts` | teste | `sem equivalente` | [286L] Testa remoção em lote de encerradas e quarentena unknown-state. |
| `packages/schedule/schedule/tests/delivery-history.spec.ts` | teste | `sem equivalente` | [313L] Testa retenção limitada, poda e paginação por cursor. |
| `packages/schedule/schedule/tests/delivery.spec.ts` | teste | `sem equivalente` | [81L] Testa entrega em inbox via flush sem acoplar execução. |
| `packages/schedule/schedule/tests/domain-restart.spec.ts` | teste | `sem equivalente` | [316L] Testa persistência JSON, schema v1/v2 e reabertura após restart. |
| `packages/schedule/schedule/tests/domain.spec.ts` | teste | `sem equivalente` | [443L] Testa decodificação estrita, títulos, framing anti-forja e regras at/every/after. |
| `packages/schedule/schedule/tests/execution.spec.ts` | teste | `sem equivalente` | [235L] Testa recuperação na inbox e consolidação com execução ativa. |
| `packages/schedule/schedule/tests/harness.ts` | teste | `sem equivalente` | [255L] Harness de testes em memória com backend interceptável e stubs. |
| `packages/schedule/schedule/tests/malformed-unit.spec.ts` | teste | `sem equivalente` | [65L] Testa recusa de unidade JSON corrompida na abertura. |
| `packages/schedule/schedule/tests/management.spec.ts` | teste | `sem equivalente` | [587L] Testa CRUD global, concorrência otimista, alvos arquivados e avisos. |
| `packages/schedule/schedule/tests/plugin.spec.ts` | teste | `sem equivalente` | [617L] Testa ciclo do plugin, activity/stop, ausência de tools e falhas. |
| `packages/schedule/schedule/tests/recovery.spec.ts` | teste | `sem equivalente` | [342L] Testa abertura segura, validação de histórico e descarte no teardown. |
| `packages/schedule/schedule/tests/recurrence.spec.ts` | teste | `sem equivalente` | [40L] Testa invariantes de recorrência fixa every com fast-check. |
| `packages/schedule/schedule/tests/rrule.spec.ts` | teste | `sem equivalente` | [186L] Testa validação, BYSETPOS, resolução e decodificação de rrule. |
| `packages/schedule/schedule/tests/rule-edits.ts` | teste | `sem equivalente` | [16L] Helper de asserções para testes tabulares de edição. |
| `packages/schedule/schedule/tests/runtime.spec.ts` | teste | `sem equivalente` | [742L] Testes de ScheduleRuntime cobrindo batching, timers segmentados e rollback (L1-742). |
| `packages/schedule/schedule/tests/serial-delivery.spec.ts` | teste | `sem equivalente` | [106L] Teste de entrega serial em criação de agente sem iniciar turno (L1-106). |
| `packages/schedule/schedule/tests/storage-evolution.spec.ts` | teste | `sem equivalente` | [219L] Testes de evolução v1-&gt;v2 de registros JSON sem migração prévia (L1-219). |
| `packages/schedule/schedule/tests/subagent-ownership.spec.ts` | teste | `sem equivalente` | [176L] Testes de recusa de agendamento para sessões subagent\_session (L1-176). |
| `packages/schedule/schedule/tests/target-recovery.spec.ts` | teste | `sem equivalente` | [54L] Teste de retentativa de criação de sessão reservada new\_once (L1-54). |
| `packages/schedule/schedule/tests/target-restart.spec.ts` | teste | `sem equivalente` | [66L] Teste de reabertura byte-idêntica de alvos session/new\_once/new (L1-66). |
| `packages/schedule/schedule/tests/targets.spec.ts` | teste | `sem equivalente` | [641L] Testes de destinos, arquivamento, espaçamento e nomeação de sessões (L1-641). |
| `packages/schedule/schedule/tests/update-restart.spec.ts` | teste | `sem equivalente` | [115L] Testes de persistência de edições daily e histórico entre restarts (L1-115). |
| `packages/schedule/schedule/tests/update-service.spec.ts` | teste | `sem equivalente` | [135L] Testes de atomicidade, concorrência expectedUpdatedAt e abort em edição (L1-135). |
| `packages/schedule/schedule/tests/update.spec.ts` | teste | `sem equivalente` | [103L] Testes de createScheduleRecord e updateScheduleRecord entre tipos (L1-103). |
| `packages/schedule/schedule/tests/weekly.spec.ts` | teste | `sem equivalente` | [413L] Testes de normalização semanal, DST gap/overlap e limites UTC (L1-413). |
| `packages/schedule/schedule/tsdown.config.ts` | codigo | `sem equivalente` | [15L] Configuração tsdown ESM es2024 para bundle de schedule (L1-15). |
| `packages/schedule/tool-schedule/src/index.ts` | codigo | `sem equivalente` | [496L] Registra 4 tools schedule\_\* em registerScheduleTools (L365-496) e seção tool:schedule com guard runForCaller (L306-325). |
| `packages/schedule/tool-schedule/tests/harness.ts` | teste | `sem equivalente` | [32L] Fixture mountToolSchedule e stub PromptRuntime para testes (L1-32). |
| `packages/schedule/tool-schedule/tests/tool-schedule.spec.ts` | teste | `sem equivalente` | [632L] Testes das 4 tools schedule\_\*, escopo, PTC, subagent\_session e conflito (L1-632). |
