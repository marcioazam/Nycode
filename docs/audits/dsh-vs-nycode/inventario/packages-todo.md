# Inventário `dsh`: `packages-todo`

Total: **7** arquivos (954 linhas; `codigo`: 3, `teste`: 4, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/todo/tool-todo/src/client.ts` | codigo | `packages/coding-agent/src/extensions/_shared/events/plan-mode-state.ts` | [10L] Reexporta apenas os tipos de ./types.ts (L10) no entrypoint ./client sem dependências de host. |
| `packages/todo/tool-todo/src/index.ts` | codigo | `packages/coding-agent/src/extensions/todo/index.ts` | [213L] Plugin Cordis apply (L118-L213) que registra a projeção todos e a tool destrutiva todo\_write validada por toTodoList (L80-L100). |
| `packages/todo/tool-todo/src/types.ts` | codigo | `packages/coding-agent/src/extensions/_shared/events/plan-mode-state.ts` | [48L] Define TodoItem (L23-L28) e amplia SessionEventMap ('todo/write', L30-L35) e SessionProjectionMap ('todos', L37-L48). |
| `packages/todo/tool-todo/tests/integration.spec.ts` | teste | `packages/coding-agent/src/extensions/todo/` | [102L] Testes de integração do loop do agente executando todo\_write e eventos todo/write |
| `packages/todo/tool-todo/tests/loader-composition.spec.ts` | teste | `packages/coding-agent/src/extensions/todo/` | [151L] Testes de composição via Cordis Loader e cordis.yml para allowParallelInProgress |
| `packages/todo/tool-todo/tests/projection.spec.ts` | teste | `packages/coding-agent/src/extensions/todo/` | [118L] Testes da projeção sessionProjections.todos cobrindo last-write-wins, reset em turn/start e HMR |
| `packages/todo/tool-todo/tests/tool-todo.spec.ts` | teste | `packages/coding-agent/src/extensions/todo/` | [312L] Testes unitários da tool todo\_write e replay isolado de eventos todo/write |
