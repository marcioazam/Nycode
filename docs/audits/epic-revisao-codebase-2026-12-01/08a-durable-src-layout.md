# L08A: layout de packages/durable/src (fase 1, só movimentos)

## Diário
- Plano e mapas escritos (layout-maps/L08A-*.tsv). Nada movido ainda. Próximo: baseline de testes, depois aplicar os 3 lotes na ordem root, harness, tools-sqlite-testing.

- Baseline de testes feito (ver Testes). Próximo: lote root.

## Árvore alvo (diretórios alterados; o resto de src não muda)
- `src/` (6 arquivos): index.ts (entrada pública), errors.ts, ids.ts, timers.ts, truncate.ts, types.ts.
- `src/definitions/`: defineDoc, defineEntry, defineSignal, defineTask (documents, entries, signals, tasks).
- `src/tool-search/`: index.ts e tool-search.ts (entrada pública), ranking.ts (era src/search.ts, ranking BM25 usado por codemode e tool-search).
- `src/harness/` (6): harness.ts, types.ts, context.ts, submissions.ts, telemetry.ts, util.ts.
- `src/harness/documents/`: documentos embutidos da conversa (agent, inbox, live, provider, usage).
- `src/harness/extensions/`: definição e registro de extensões (define, registry, registry-reader).
- `src/harness/scheduling/`: scheduler e grafo de tasks vivas (scheduler, task-graph).
- `src/harness/tool-calls/`: execução de chamadas de tool e parks (tool, parks).
- `src/harness/model-requests/`: tasks embutidas que chamam o modelo e seus apoios (generation, compaction, prompt, partial-changes, assign-json).
- `src/harness/conversation-view/`: visão estrutural e transcript (view, transcript).
- `src/tools/` (6): index.ts (entrada pública), bash, edit, read, write, env.
- `src/tools/file-operations/`: apoio de edit/write/read em arquivos (edit-diff, file-mutation-queue, path-utils).
- `src/tools/image-input/`: detecção de formato e processamento de imagem de `read` (image-format, image-processor).
- `src/storage/sqlite/` (5): index, cloudflare, node (entradas públicas), storage, database.
- `src/storage/sqlite/schema/`: esquema, migrações e mapeamento de linhas (schema, migrations, rows).
- `src/storage/sqlite/commit/`: escrita de um commit (commit, statements).
- `src/testing/` (5): index (entrada pública), assertions, env-conformance, runner, types.
- `src/testing/storage/`: suíte e benchmark de Storage (commit-writes, storage-benchmark, storage-conformance).

## Mapa de movimentos e renomeações
Ver os TSV em `layout-maps/L08A-root.tsv`, `L08A-harness.tsv`, `L08A-tools-sqlite-testing.tsv` (old<TAB>new, completo).
Renomeações: src/search.ts -> tool-search/ranking.ts; harness/json.ts -> model-requests/assign-json.ts; tools/image.ts -> tools/image-input/image-format.ts.
Não renomeados de propósito: harness/util.ts (mistura Waiters, scanAll, closedError, optionalExtension, conversationEntries: a divisão por dono é da fase 2).

## Testes
Baseline (de packages/durable, env limpo, `vitest --run` da suíte inteira, sem build): 24 arquivos carregaram e passaram, 598 testes passados, 2 pendentes, 0 falhos; 84 arquivos de test não carregaram porque `@nycode/ai` não está compilado (sem dist: `Cannot find package '@nycode/ai/...'`), logo não rodaram. A lista por arquivo está em /tmp/l08a-base-ok.json (arquivo: [passados, falhos]).
