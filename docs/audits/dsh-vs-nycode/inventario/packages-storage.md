# Inventário `dsh`: `packages-storage`

Total: **24** arquivos (5032 linhas; `codigo`: 17, `teste`: 7, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/storage/storage-domain/src/domain.ts` | codigo | `packages/chord/src/documents/documents.ts` | [409L] Runtime DomainImpl (L158-L310) e KvTableImpl (L313-L409) com cadeia de escrita e quarentena. |
| `packages/storage/storage-domain/src/error.ts` | codigo | `packages/durable/src/errors.ts` | [53L] Vocabulário DomainErrorCode (L7-L12), InvalidRecordDetail e classe DomainError (L34-L53). |
| `packages/storage/storage-domain/src/events.ts` | codigo | `packages/chord/src/documents/address-source.ts` | [48L] União discriminada DomainChanged (L34) e evento Cordis domain/changed (L36-L48). |
| `packages/storage/storage-domain/src/index.ts` | codigo | `packages/chord/src/documents/documents.ts` | [237L] Facilidade DomainFacility (L70-L196), parseRecord (L199-L210) e apply (L218-L237) com roteamento e backup-and-skip. |
| `packages/storage/storage-domain/src/spec.ts` | codigo | `packages/chord/src/documents/definition.ts` | [163L] Declaração DomainSpec (L35-L72), domainTable (L91-L93), defineDomain (L107-L147) e descriptorOf (L154-L163). |
| `packages/storage/storage-domain/tests/domain.spec.ts` | teste | `packages/durable/src/` | [543L] Testes unitários de defineDomain, roteamento, chain, eventos e quarentena. |
| `packages/storage/storage-domain/tests/helpers/memory-backend.ts` | teste | `packages/durable/src/storage/memory.ts` | [171L] Test double MemoryStorageBackend e MemoryMediaPool em memória. |
| `packages/storage/storage-json/src/atomic.ts` | codigo | `packages/chord/src/node/app/secrets.ts` | [57L] Substituição atômica writeAtomic (L24-L40) com open wx 0600, sync, rename e fsyncDirectory (L48-L56). |
| `packages/storage/storage-json/src/format.ts` | codigo | `packages/durable/src/storage/jsonl/storage.ts` | [128L] Serialização/parse JSON de unidade inteira (L28-L91) e per-record (L100-L128). |
| `packages/storage/storage-json/src/index.ts` | codigo | `packages/durable/src/storage/jsonl/storage.ts` | [119L] Backend JsonStorageBackend (L39-L91) e plugin apply (L109-L119) registrando json no hub. |
| `packages/storage/storage-json/src/per-record-unit.ts` | codigo | `packages/durable/src/storage/jsonl/storage.ts` | [379L] Unidade PerRecordJsonUnit (L194-L367) sem estado em memória, com delete em dois passos, backupRecord e bootstrap legado. |
| `packages/storage/storage-json/src/single-unit.ts` | codigo | `packages/chord/src/sync/state.ts` | [161L] Unidade SingleJsonUnit (L55-L161) com estado em memória e rollback em falha de publish. |
| `packages/storage/storage-json/tests/json-backend.spec.ts` | teste | `packages/durable/src/` | [584L] Testes do backend JSON para layouts single e per-record. |
| `packages/storage/storage-json/tests/per-record-batch.spec.ts` | teste | `packages/durable/src/` | [255L] Testes de lote deleteRecords com mocks de rename e fsyncDirectory. |
| `packages/storage/storage-sqlite/src/index.ts` | codigo | `packages/chord/src/store/store.ts` | [182L] Plugin Cordis SqliteStorageBackend (L57-164) gerenciando abertura síncrona de unidades KV, checagem de versão e teardown com fail-stop (apply L172-182). |
| `packages/storage/storage-sqlite/src/schema.ts` | codigo | `packages/chord/src/sqlite/migrations.ts` | [119L] Criação 0700/0600 (createDatabaseFile L42-49), openDatabase (L60-74), pragmas, tabelas STRICT units/unit\_globals e stamp user\_version em configureDatabase (L76-107). |
| `packages/storage/storage-sqlite/src/unit.ts` | codigo | `packages/chord/src/sqlite/node.ts` | [215L] SqliteKvUnit (L28-215) com statements preparados, loadAll anti-\_\_proto\_\_ (L74-93), deleteRecords transacional e write (L147-176) com BEGIN IMMEDIATE e fail-stop em rollback. |
| `packages/storage/storage-sqlite/tests/sqlite-backend.spec.ts` | teste | `packages/durable/src/` | [499L] Testes de contrato KV, rollback, permissões e falhas SQLite. |
| `packages/storage/storage/src/backend.ts` | codigo | `packages/durable/src/types.ts` | [168L] Contratos StorageBackend, KvFacet, KvUnitDescriptor, KvUnit (L17-L168) e UNIT\_NAME\_RE (L10). |
| `packages/storage/storage/src/error.ts` | codigo | `packages/durable/src/errors.ts` | [36L] Vocabulário StorageErrorCode (L7-L15) e classe StorageError (L21-L36) para erros de storage. |
| `packages/storage/storage/src/index.ts` | codigo | `packages/durable/src/` | [98L] Serviço Cordis Storage (L47-L93), StorageForms (L41) e storageBackendServiceKey (L26-L28). |
| `packages/storage/storage/src/registry.ts` | codigo | `packages/durable/src/` | [62L] Registro mutável BackendRegistry (L14-L62) com guardião de disposer obsoleto. |
| `packages/storage/storage/tests/contract.ts` | teste | `packages/durable/src/testing/storage-conformance.ts` | [257L] Suíte de conformidade compartilhada runKvBackendContract para backends KV. |
| `packages/storage/storage/tests/registry.spec.ts` | teste | `packages/durable/src/` | [89L] Testes unitários de BackendRegistry e montagem no serviço Storage. |
