# Inventário `dsh`: `packages-feedback`

Total: **9** arquivos (2136 linhas; `codigo`: 4, `teste`: 5, `gerado`: 0; `sem equivalente`: 9).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/feedback/command-feedback/src/index.ts` | codigo | `sem equivalente` | [128L] Registra `/feedback`(`executeFeedbackCommand`L74-83),`recordFeedback`(L59-65),`FEEDBACK_CATEGORIES`(L31-39) e`SessionFeedbackService`(`@Remote('record')` L86-111). |
| `packages/feedback/command-feedback/src/types.ts` | codigo | `sem equivalente` | [69L] Define `FeedbackCategory`(L13-20),`FeedbackRecord`(L27-32), evento`'feedback/record'`(L35-41) e contratos RPC`sessionFeedback.record` (L45-69). |
| `packages/feedback/command-feedback/tests/command-feedback.spec.ts` | teste | `sem equivalente` | [264L] Testes Vitest do comando `/feedback`, RPC`sessionFeedback` e exclusão do histórico do modelo. |
| `packages/feedback/command-feedback/tests/loader-composition.spec.ts` | teste | `sem equivalente` | [124L] Teste de composição via Cordis Loader e `cordis.yml`para`/feedback`. |
| `packages/feedback/message-feedback/src/index.ts` | codigo | `sem equivalente` | [313L] Implementa `MessageFeedbackService`(L118-311) com RPCs`list`/`put`/`delete`, schemas Zod, CAS`ifVersion`, verificação de flush vivo e fila por sessão. |
| `packages/feedback/message-feedback/src/types.ts` | codigo | `sem equivalente` | [177L] Define `MessageFeedbackItem`(L20-35), eventos`'feedback/message-put'`/`'delete'` (L40-59) e tipos request/result tipados (L63-177). |
| `packages/feedback/message-feedback/tests/helpers.ts` | teste | `sem equivalente` | [232L] Harness `setupHarness`e backend em memória`TestPersistence` para testes de message-feedback. |
| `packages/feedback/message-feedback/tests/loader-composition.spec.ts` | teste | `sem equivalente` | [138L] Teste de persistência JSONL fria e viva de feedback por mensagem via Cordis Loader. |
| `packages/feedback/message-feedback/tests/message-feedback.spec.ts` | teste | `sem equivalente` | [691L] Testes Vitest cobrindo CAS/ABA, isolamento de forks, verificação de flush vivo, drenagem no dispose e validação Zod. |
