# Inventário: minidb-03

Raiz `packages/minidb` (outro), 17 arquivos, 4419 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `packages/minidb/src/cluster/coordinator.ts` | 101 | define classe Coordinator | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/index.ts` | 697 | define classe ClusterDb | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/lock-pool.ts` | 436 | define interface LockPoolOptions, classe ShardLockPool | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/router.ts` | 31 | define classe Router | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/shard.ts` | 65 | define tipo ShardOpenOptions, classe ShardHandle | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/topology.ts` | 94 | define classe Topology | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/types.ts` | 124 | define tipo CrossShardMode, interface ClusterOpenOptions, interface ClusterMeta, interface ScanOptions (+3) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/utils.ts` | 70 | define CLUSTER_META_FILE, CLUSTER_INDEX_FILE, SHARD_DIR_PREFIX, shardDirName (+3) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/cluster/wipe.ts` | 18 | define wipeCluster | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/text-index/builder.ts` | 125 | define interface StagedBuildState, interface StagedBuildHooks, classe StagedBuild, feedBuild | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/text-index/image.ts` | 259 | define interface TextIndexImage, interface TextIndexImageState, exportImageState, exportImageStateAsync (+4) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/text-index/index.ts` | 974 | define classe TextIndexBuildingError, classe TextIndex | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/text-index/tokenize.ts` | 69 | define MAX_TERM_BYTES, yieldToLoop, tokenize, extractText | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/text-index/types.ts` | 136 | define interface TextIndexOptions, interface SearchHit, interface SearchOptions, interface BoundedSearchResult (+4) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/worker/text-build-core.ts` | 751 | define tipo WorkerTokenizerName, interface WorkerTextIndexSpec, interface TextBuildCoreSpec, interface TextBuildCoreIndexResult (+5) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/worker/text-build-worker.ts` | 49 | módulo sem exports nomeados (text-build-worker.ts) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
| `packages/minidb/src/worker/text-build.ts` | 420 | define tipo WorkerTextBuildFallbackReason, interface WorkerTextBuildHandle, interface TextBuildCheckpoint, interface WorkerTextBuildOptions (+4) | sem equivalente | parcial: banco de busca embutido sem equivalente e fora do caminho do agente; uso já lido em agent-core-v2-10 e -25 |
