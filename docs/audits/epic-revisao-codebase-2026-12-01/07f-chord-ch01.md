# Relatório da lane CH01 (`packages/chord`: arquivos soltos de `src/` e `test/`, raiz do pacote, `state/**`, `sync/**`, `output`, `schema`, `test/waiting/`)

Célula: `CH01`
Prefixo de achados: `U07-CH01`
Escopo mapeado à árvore atual: `src/{index,json,lists,output,small-set,telemetry,watch}.ts`, `src/state/**`, `src/sync/**` (incl. `directory-backed/**`; não há `src/output/` nem `src/schema/` — `output` é arquivo solto e `schema` existe só em `test/schema/**`), `test/{json,lists,package-boundary,small-set,telemetry}.test.ts`, `test/state/**`, `test/sync/**`, `test/output/**`, `test/schema/**`, `test/waiting/**`, raiz do pacote e `docs/*.md` (sem os livros HTML).

Notas de mapeamento: `test/sync/sync.test.ts` (1020) e `test/watch.test.ts` (1118), citados na partição, já não existem — divididos na fase 1 (`test/sync/sync/`, `test/state/**`). Nenhum arquivo de código da célula passa de 800 linhas (máx. 767 em `test/state/derive.test.ts`).

## Diário

- `2026-12-05` (R16, design.md): design.md lido na íntegra (5 118 linhas) e verificado contra `packages/chord/src` — caminhos, ~70 nomes de API, protocolo de wire, união de erros, opções e constantes. 5 drifts corrigidos no doc (ver "R16 design.md" ao fim). Nenhum defeito de código confirmado; cobertura comportamental profunda parcial, declarada na seção.
- `2026-12-05` (R10, fechamento): lidos linha a linha os 3 arquivos de `test/sync/sync/` (1 470 linhas) e os 5 de `test/schema/` + fixtures (~540 linhas). Qualidade alta: comportamentais, determinísticos (relógio falso no FlushScheduler), casos de falha e reproduções de reviewers. Achado de higiene: `as never` sem justificativa em `owner.ts` — comentário adicionado. Em seguida: drift de docs.
- `2026-12-05` (R10, docs): scan mecânico de caminhos em todos os 29 docs + verificação de idents contra `src/`. Corrigidos: `test/host/object/object.test.ts`→`test/host/object/object/` e `test/host/reload-reads.test.ts`→`test/host/queries/named-query/reloads.test.ts` (slice-14), `test/host/queries/list.test.ts`→`test/host/queries/list/list.test.ts` (decisions), prefixo `packages/durable/` em 3 caminhos do Durable (benchmarks, slice-6b), `store/reads/read-plan.ts`→`store/reads/plan/read-plan.ts` (slices x3, benchmarks), `store/live-query.ts`→`store/queries/live-query.ts` (slices, slice-14), `remote/relay.ts`→`remote/provider/relay.ts` (slices), `surfaces/messages.ts`→`surfaces/languages/messages.ts` (slices). Lidos na íntegra: plugin-authoring.md (todos os ~50 nomes de API verificados contra src/, assinaturas de testPlugin/reloadDrainTimeout confirmadas) e slices.md (740 linhas). decisions.md é um log histórico auto-anotado; slice-N são specs de build históricos — caminhos movidos corrigidos, nomes de API de época deixados (renomeações registradas no log, ex. startApp→startServer em decisions:2411).
- `2026-12-04`: lane nova (sem estado anterior). Lidos na íntegra todos os 26 arquivos-fonte da célula (`src/` soltos, `state/**`, `sync/**`), `package.json`, `tsconfig.build.json`, `vitest.config.ts`, `src/state/README.md` e os testes centrais (`state/**`, `json`, `lists`, `small-set`, `package-boundary`, `lines`, `node-files`, suporte de sync); os demais testes lidos em grande parte (ver Inventário). Deveres extras aplicados: 7 linhas de CHANGELOG, correção de `test/host/follow.test.ts` em decisions/slices, ripple de doc da CH19, 111 fragmentos de caminho reescritos em `docs/`. Testes de propriedade `fast-check` escritos em 3 arquivos. Verificações: tsc simples limpo (rc=0, 0 erros no repo), estrito limpo nos caminhos, vitest focado verde (236 testes).

## Inventário

| Arquivo | Linhas | Lido | Achados |
|---------|-------:|------|---------|
| `src/index.ts` | 52 | sim | nenhum |
| `src/json.ts` | 136+1 | sim | U07-CH01-001 |
| `src/lists.ts` | 23 | sim | nenhum |
| `src/output.ts` | 409 | sim | nenhum |
| `src/small-set.ts` | 126 | sim | nenhum |
| `src/telemetry.ts` | 687 | sim | nenhum |
| `src/watch.ts` | 492 | sim | nenhum |
| `src/state/*` (11 arquivos, incl. `sources/*`) | ~1260 | sim | nenhum |
| `src/sync/*` (8 arquivos, incl. `directory-backed/*`) | ~1760 | sim | nenhum |
| `test/state/**` (12 arquivos) | ~2900 | sim (derive em grande parte) | U07-CH01-001 (cabeçalhos) |
| `test/sync/sync/batches-history-and-sessions.test.ts` | 665 | sim (linha a linha, R10) | nenhum |
| `test/sync/sync/bodies-memory-hosts-and-flush.test.ts` | 535 | sim (linha a linha, R10) | nenhum |
| `test/sync/sync/sync-test-support.ts` | 270 | sim (linha a linha, R10) | nenhum |
| `test/sync/{lines.test.ts,node-files.ts}` | resto | sim | nenhum |
| `test/output/**` | 511+propriedades | sim | U07-CH01-001 |
| `test/schema/declarations.ts` | 179 | sim (linha a linha, R10) | nenhum |
| `test/schema/owner.ts` | 85+1 | sim (linha a linha, R10) | U07-CH01-006 |
| `test/schema/proofs.ts` | 110 | sim (linha a linha, R10) | nenhum |
| `test/schema/schema-switch.test.ts` | 25 | sim (linha a linha, R10) | nenhum |
| `test/schema/write-stored.ts` + `stored/` | 40+fixtures | sim (linha a linha, R10) | nenhum |
| `test/waiting/**` | 65 | sim | nenhum |
| `test/{json,lists,small-set,package-boundary,telemetry}.test.ts` | ~830 | sim | U07-CH01-001 |
| raiz (`package.json`, `tsconfig.build.json`, `vitest.config.ts`) | 235 | sim | nenhum |
| `README.md` | 228 | sim | nenhum |
| `CHANGELOG.md` | 449+7 | sim (Unreleased) | linhas aplicadas |
| `docs/plugin-authoring.md` | 599 | sim (linha a linha, R10; ~50 nomes de API e assinaturas verificados contra `src/`) | nenhum |
| `docs/slices.md` | 740 | sim (linha a linha, R10) | U07-CH01-005 |
| `docs/benchmarks.md` | 2 411 | scan de caminhos/comandos + leituras direcionadas (todos os `test/bench/**` citados existem) | U07-CH01-005 |
| `docs/decisions.md` | 4 846 | scan + verificação de contexto (log histórico auto-anotado; entradas de época não se reescrevem) | U07-CH01-005 |
| `docs/design.md` | 5 118 | scan de caminhos/idents + verificação de contexto de ~20 símbolos (todos referências negativas, históricas ou de outros pacotes, confirmadas) | nenhum |
| `docs/slice-14.md` | 865 | scan + correções de caminhos | U07-CH01-005 |
| `docs/slice-6b.md` | 332 | scan + correções de caminhos | U07-CH01-005 |
| `docs/slice-14-design.md` | 213 | cabeçalho/estrutura: auto-anotado como registro histórico ("kept as the record") | nenhum |
| `docs/layer-1.md`, `docs/layer-2.md` | 311+216 | scan: auto-anotados históricos (kernel congelado; L2 deletado) | nenhum |
| `docs/slice-{1,2,3a,3b,4,4a,4b,5,6a,7a,7b,7c,8,9,10,11,12,13,15}.md` | ~4 400 | scan de caminhos/idents: specs de build históricos; referências a p2 verificadas (existem, exceto `loopback-cookie.ts` e `manager.ts`, citados como leitura de época) | nenhum |

## Achados

| Id | Sev. | Onde | Achado | Estado |
|---|---|---|---|---|
| U07-CH01-001 | baixa | `src/json.ts:1` e 13 arquivos de teste da célula | Sem o comentário de primeira linha exigido pela regra chord-v2 | corrigido: cabeçalhos adicionados |
| U07-CH01-002 | baixa | `docs/decisions.md:4041`, `docs/slices.md:137` | Caminho obsoleto `test/host/follow.test.ts` (movido na fase 1) | corrigido: `test/host/object/follow/follow.test.ts` (o arquivo atual tem o describe "GC" e os casos "over a changing source" citados) |
| U07-CH01-003 | baixa | `docs/*.md` (113 fragmentos) | Fragmentos de caminho obsoletos das movimentações da fase 1/2 (`host/admission.ts`, `store/read-plan.ts`, `test/bench/*` etc.) | corrigido: 111 reescritas para os caminhos atuais (verificados em disco); `test/storage.bench.ts` mantido — é o bench do Durable, caminho citado de outro pacote; testes divididos na fase 2 sem arquivo único apontam para o diretório (`test/host/admission/admission/`, `test/host/object/object/`, `test/host/members/adapted/`, `test/host/queries/named-query/`, `test/node/plugins/plugins/`, `test/node/plugins/sources/watcher/`, `test/remote/provider/provider/`, `test/remote/consumer/remote-object/`) |
| U07-CH01-004 | baixa | `docs/slice-4a.md:181` | Regra de relay desatualizada pelo U07-CH19-002 (ack de mensagem esvaziada furava a ordem FIFO dos acks) | corrigido: texto do ripple da CH19 aplicado onde a frase de fato vive — `slice-4a.md`; em `design.md` a frase não existe (o ripple citava design.md por engano de localização) |
| U07-CH01-005 | baixa | `docs/slices.md`, `docs/benchmarks.md`, `docs/decisions.md`, `docs/slice-14.md`, `docs/slice-6b.md` | 13 fragmentos de caminho obsoletos ou imprecisos (split de testes da fase 2, arquivos movidos para subdiretórios, caminhos do Durable sem prefixo) | corrigido: `test/host/object/object/` (dir), `test/host/queries/named-query/reloads.test.ts`, `test/host/queries/list/list.test.ts`, `store/reads/plan/read-plan.ts` (x4), `store/queries/live-query.ts` (x2), `remote/provider/relay.ts`, `surfaces/languages/messages.ts`, prefixo `packages/durable/` x3 — todos verificados em disco |
| U07-CH01-006 | baixa | `test/schema/owner.ts:56` | `as never` sem a justificativa exigida pela regra chord-v2 | corrigido: comentário com o porquê (a fixture escreve a forma v1; `TableDefinition` é agnóstica de versão) |

Revisado e não é defeito: `sanitizeOutput` contra sequências OSC/DCS não terminadas (o `ESC` solto ou de forma curta é removido por `INVALID_OUTPUT`/`ESCAPE_SEQUENCE` e o payload restante é texto inerte); recursão de `Batch.commit` com `#later` (cada nível termina quando nada mais adia); ciclo infinito de `remoteHistory`/`#chainEnd` com listagem malformada (`to <= after`) — o remoto é um adaptador e a regra chord-v2 proíbe código defensivo contra adaptadores; `pipe` de gzip com leitura interrompida (o cancel do lado de leitura erroa o escritor); `OutputBuffer`/`Progress`/`FlushScheduler` quanto a ciclo de vida e cancelamento; iteração reentrante de `SmallSet`/`Dependents` (coberta por 5 000 casos aleatórios contra `Set` em cada um).

## TDD

Nenhum bug de comportamento confirmado na célula, então nenhum par vermelho/verde. As correções foram de documentação, estilo (cabeçalhos) e cobertura de teste (propriedades). Os testes de propriedade novos passam de primeira na implementação atual — não há asserção que quebre sem correção porque não houve correção de código de produção.

## Estrutura

- Antes: 0 violações nos caminhos próprios (`structure.py` não imprime nada para eles); máx. 767 linhas; diretórios dentro do limite de 7 arquivos (`src/state/` tem 11 contando `index.ts`/`internal.ts`/`README`… — verificado: o scan não reporta, os subarquivos estão em `sources/`).
- Depois: 0 violações (inalterado; nenhuma divisão necessária).

## Mapa de renomeações

Nenhuma movimentação de arquivo pela lane.

## Tipagem estrita

- Antes: 1 erro nos caminhos próprios (`test/state/values/state-draft.test.ts:26` — `delete` de propriedade não opcional sob `exactOptionalPropertyTypes`).
- Depois: **0** (verificado com o comando do passo 9 filtrado aos caminhos). Escolha (ADR-0037): o teste queria uma propriedade opcional de fato; o literal ganhou o tipo explícito `{ optional?: string | undefined; values: number[] }` — sem cast, sem `!`. Nenhum tipo público alargado.
- tsc simples do repo inteiro: rc=0, 0 erros (verificado duas vezes, antes e depois da última edição).

## Testes

- Baseline "antes": sem run próprio; a célula não tinha números em progresso.md consultáveis no início. Nenhuma edição alterou comportamento de produção, então a baseline é a mesma árvore.
- Depois (vitest focado, `clean-env.sh`, a partir de `packages/chord`): **236 passed, 0 failed** nos arquivos da célula — segunda rodada: 19 arquivos, 220 passed (`test/state/**`, `test/sync/**`, `test/output/**`, `test/schema/schema-switch`, `test/package-boundary`, `test/telemetry`); primeira rodada: 6 arquivos, 52 passed, dos quais 16 testes adicionais em `json`/`lists`/`small-set` fora da segunda rodada.
- Testes de propriedade novos (`fast-check` 4.11.0 é devDependency do pacote, então escritos, não candidatos):
  - `test/sync/lines.test.ts`: round-trip `encodeLogLine`→`decodeLogLine` de envelopes arbitrários (writes opacos).
  - `test/output/output.test.ts`: `sanitizeOutput` sem ESC/controles residuais e idempotente; `boundOutput` conserva bytes e é fatia exata (prefixo/sufixo do input normalizado).
  - `test/json.test.ts`: round-trip `copyJson` de JSON arbitrário (igual, sem alias, strict) e concordância `isJsonValue`↔`copyJson` em valores arbitrários.
  - Ajuste da própria propriedade de log line: a primeira forma falhou num caso gerado (`-0` dos writes — `JSON.stringify(-0)` é `"0"`); a invariante correta é igualdade módulo a normalização do próprio JSON, e o teste compara contra `JSON.parse(JSON.stringify(commit))`. Não é defeito do codec: ele é JSON por construção; era defeito da propriedade. Verificado 3× verde depois do ajuste, mais as 8 linhas do arquivo.
- Cobertura por arquivo: não medida (sem `--coverage` nesta lane; medição final do orquestrador). Nenhum arquivo de produção alterado além de comentário — a cobertura existente é inalterada.
- Os testes que sobem processos/esbuild da célula: nenhum — todos rodam sem `dist/`.

## Achados herdados

| Id | Marca no plano | Veredito | Evidência |
|---|---|---|---|
| `S04R2-3` | [FIXED `9a0f2de87`] | corrigido de fato | `src/sync/directory-backed/filesystem.ts`: writes serializados por sessão (`#queued`/`#writing`), temp file por alvo dentro do diretório da sessão — não há writes sobrepostos de um alvo dentro da instância; o caso multi-processo é documentado como não suportado no cabeçalho da classe |
| `T04R15-1` | [FIXED `9a0f2de87`] | obsoleto | `test/state-diff.test.ts` não existe mais (a duplicata citada era do delta; os testes atuais de draft/fuzz vivem em `test/state/values/` e `test/delta/`) |

## Linhas de CHANGELOG

Aplicadas a `packages/chord/CHANGELOG.md` sob `## [Unreleased]` / `### Fixed` (seção lida antes; nenhuma duplicava o existente; as duas da CH08, a da CH20 e a segunda da CH19 já estavam aplicadas pelo orquestrador e não foram repetidas):

1. Relay ack de `bound`/`state` esvaziada em ordem FIFO (CH19, U07-CH19-002).
2. Bytes de ping/pong do heartbeat contados em `chord.link.bytes` (CH05).
3. Member check com factory que retorna nada reporta cada membro por nome (CH09).
4. `outdated` do cliente chamado com o connection loop parado antes (CH12).
5. `sameCause` compara `details` por valor (CH17).
6. Causa raiz de falha `waiting` pela cadeia de causas (CH17).

Verificação das já presentes: "Host data operations refuse a closed host", "A reload no longer throws… `ended`" (CH08), "Decoding a JSONL archive line… linear" (CH20), "A late result of an aborted call…" (CH19, segunda linha). CH03/CH10/CH13/CH18/CH21: nenhuma linha proposta. CH16: relatório ainda em andamento — linhas dele ficam para o orquestrador.

## Docs a corrigir

- `test/host/follow.test.ts` em `decisions.md`/`slices.md`: corrigido (U07-CH01-002).
- `docs/shared-holds/design.md:188` (ripple da CH08): já estava corrigido na árvore (`host/hosting/placement.ts`) — nada a fazer.
- `docs/slices.md` `#toldOfInstance` (CH11): já não existe o texto obsoleto; a linha atual cita `host/reference/reference/instance-followers.ts` — nada a fazer.
- `docs/design.md` (ripple da CH19): a frase não existe em design.md; o texto equivalente vivia em `slice-4a.md` e foi corrigido lá (U07-CH01-004).
- `src/store/README.md` citando `applier.ts` (nota da CH20): fora dos meus caminhos (`src/store/` é CH20/CH21) — repassada aqui só como registro; veredito da CH20 diz que não é da célula dela. Fica para o orquestrador decidir o dono.

## Ripples fora do escopo

Nenhum — todas as edições ficaram dentro dos caminhos próprios (incl. `docs/` e o CHANGELOG, que são da célula).

## Candidatos a teste de propriedade

Nenhum pendente: `fast-check` é resolvível no pacote e os testes foram escritos (ver Testes).

## O que não foi feito e por quê

- **Parte dos docs não foi lida linha a linha** (R10: plugin-authoring.md e slices.md lidos na íntegra; os demais por scan mecânico de caminhos/idents + verificação de contexto): design.md (5 118), decisions.md (4 846), benchmarks.md (2 411), slice-14.md, slice-6a.md e os demais slice-N. Justificativa parcial: decisions.md é um log histórico auto-anotado e os slice-N são specs de build de época — reescrevê-los falsificaria o registro; o drift corrigível (caminhos movidos) foi corrigido onde encontrado. Drift conceitual linha a linha desses arquivos não foi verificado.
- `test/sync/sync/` e `test/schema/` agora lidos linha a linha (R10): comportamentais, determinísticos, com casos de falha e reproduções de reviewers; nenhum defeito de prova encontrado.
- Cobertura de linha não medida (sem `--coverage` na lane).
- A suíte completa do pacote (outras células) não foi rodada: fora do escopo e dependente de `npm run build` em parte.

## R16 design.md

Lane R16 (fechamento, 2026-12-05): `docs/design.md` lido **linha a linha, na íntegra** (as 5 118 linhas — ao contrário das passagens anteriores, que foram scan mecânico) e cada nome de API, opção, caminho de arquivo e comportamento falsificável verificado contra `packages/chord/src` atual. decisions.md e slice-N ficaram como estão (registros históricos, fora do mandato da lane).

### O que foi verificado, sem drift

- **Todos os caminhos de arquivo citados** (~40): `host/admission/*.ts`, `contracts/**`, `store/**`, `host/ordered/*`, `host/lists/*`, `host/queries/query-facade.ts`, `context/abort-origin.ts`, `surfaces/connection.ts`, `src/node/app/README.md`, `docs/host-keyed/spec.md`, `docs/store/book.md`, `docs/events/spec.md`, `test/bench/**`, os de `apps/p2/docs/` e `packages/durable/src/session/*` — todos existem.
- **~70 nomes de API exportados**: host API (`createHost`, `load`, `reload`, `connect`, `accept`, `route` + `RouteHandle.retry/suspend/recover`, `get`, `hold`, `close`, `revoke`, `root`, `registry`, `activity`, `references`, `principalKey`, `exportHostData`/`importHostData`/`deleteHostData`), transports (`memoryLinkPair`, `ipcLink`, `webSocketLink`), contratos (`remote`/`local`/`hostKind`, `method`, `keyed`, `queries`, `ordered`, `cached`, `cachedFacts`, `byEq`, `byPrefix`, `listOf`, `whileFollowed`, `defineDocument`/`Job`/`Registry`/`Table`/`Columns`, `evolveTable`, `defineFacet`, `bindProvider`, `checkAccepts`, `checkArgs`, `tickMapping`, `ticksOf`, `schemaFingerprint`, `constant`, `allow`, `deny`, `mapShared`, `sortedSplices`, `sameJson`, `applyImmutable`, `diffRevisions`, `keyedEntries`, `orderedEntries`, `sleep`, `untilAborted`, `withoutAbortSignal`), react/tui/surfaces (`HostProvider`, `useHold`, `useWatch`, `useRegistry`, `useRefState`, `useEvents`, `useLive`, `usePageState`, `defineMessages`, `formatTime`, `formatNumber`, `renderMessage`, `followActiveLanguage`, `preferenceContract`, `preferenceFacet`), node/app (`createHttp`, `createWorkers`, `workerMain`, `processLock`, `createPluginRuntime`, `testPlugin`, `installDependencies`, `pluginFile`, `startServer`, `startWorker`, `startPage`, `webSurface`, `nodeRequest`, `fileResponse`, `openStore`, `importStore`, `sqliteBackend`, `openTelemetryStore`, `telemetryIngestFacet`, `chordMetrics`, `CHORD_TELEMETRY_SCHEMA`, `BOUND_LIMIT`).
- **Todos os edits de `evolve`** (state/args/result/method/event/keyed/tick/admission) presentes em `contracts/versions/evolve.ts`; helpers de schema (`str num int bool nul lit oneOf union obj arr map opt bytes unknown`); `RESERVED_MEMBERS` = then/release/state/retry/granted exatamente como o §5 declara.
- **Protocolo de wire** contra `src/link/protocol/message.ts`: todos os kinds e campos das tabelas do §22 (incl. `follow`, `rebind`, `fresh`, `retired`, `granted` como índices, `trace` com 8 chaves/256 chars, `CHAIN` = 32, `RETRY_HOPS` = 16), `PROTOCOL_VERSION = 5` com o mesmo histórico, flags do codec binário (`0x80` origem, `0x40` trace, `0x20` old/event-ack) idênticas às do doc, `COMPRESS_ABOVE` = 16 KiB, limites default 16 MiB wire/64 MiB decoded em links não confiáveis e nenhum em confiáveis, `MAX_PENDING_OPS` = 10 000 e 100 valores nativos.
- **Constantes e defaults**: `closeTimeout` 30 s, `readyTimeout` 60 s, `reloadDrainTimeout` 5 s (máx. close), heartbeat 15/30 s, `callWindow` 10 000, `eventWindow` 32, backoff 1 s→60 s compartilhado (identidades, rotinas, finishes), retenção de eviction 10 min, `FINISH_ATTEMPTS` 5, restart limit 5, `unbound_long` após 5 s, workers `START_TIMEOUT` 60 s/`IDLE_MS` 5 min/`RECOVERY_WINDOW` 60 s, `MIGRATION_CHUNK` 100, HTTP `maxPayload` 1 MiB, corte de 4 MiB, silêncio de socket 15 s, leituras de 256 KiB, `json()` 1 MiB, connection loop 250 ms→5 s/10 s/20 s/25 s, ingest de telemetria (100 spans/batch, 1 200/min/página, página 3 s). `HostOptions` e a união `HostError` conferem com o §3 (incl. `event_mapping_failed`, presente no código e citado no §27).
- **Testes pinados pelo §3 (janela)**: os ~20 nomes de teste citados nas invariantes Order/Bound/Fairness/Linear existem literalmente em `test/`.
- Amostras comportamentais traçadas no código: backoff compartilhado, fila de pending ops com leaf index e overflow, transports (memory pair microtask, IPC skip de não-Uint8Array, WebSocket arraybuffer/frame de texto fecha), batch/reentrância, `abort` de job `"marked" \| "terminal"`, emissão de eventos com contador e flush.

### Drift encontrado e corrigido no doc (nada no código)

| Id | Sev. | Onde | Achado | Estado |
|---|---|---|---|---|
| U07-CH01-007 | baixa | `docs/design.md` §5 (união de erros) | Razões de `unavailable` incompletas: faltavam `version` e `reload_cycle`, presentes em `src/data/errors/chord-error.ts` e usadas pelo próprio §21 | corrigido: razões adicionadas com as mesmas descrições do comentário do código |
| U07-CH01-008 | baixa | `docs/design.md` §22 (3×) | "`PROTOCOL_VERSION` stays 1" contradiz o próprio §22 (versão atual é 5): restos de quando a versão era 1 | corrigido: as três passagens agora dizem que a feature não altera a versão |
| U07-CH01-009 | baixa | `docs/design.md` §16 | `bindFacet<P>()` não existe em `src/`; o mecanismo real é `defineFacet<P>` genérico re-exportado tipado para o `P` do app | corrigido: texto descreve o mecanismo real |
| U07-CH01-010 | baixa | `docs/design.md` §3 (exemplos) | Dois exemplos chamavam `server.route(Session, {...})` sem o `context` que a assinatura exige (e que os exemplos reais de `test/examples/08-14` passam) | corrigido: `ctx` adicionado nos dois exemplos |
| U07-CH01-011 | baixa | `docs/design.md` §15 | O drop de um run bloqueado dizia só "reported"; o kind `job_dropped` (existente em `src/jobs/runs/records.ts`) não era nomeado em lugar nenhum do doc | corrigido: kind nomeado |

### Cobertura e limites desta passada

- Verificação linha a linha de **comportamento** profundo (internals de listas/janelas, caches com overlay, FIFO de relays, semântica de admission/watch) foi por corroboração indireta: constantes, nomes de teste pinados e traços de amostra — não prova linha a linha de cada parágrafo. Nenhuma contradição comportamental encontrada nas amostras; nenhum suspeito ficou sem veredito porque nenhum surgiu — onde o doc e o código divergiram, era o doc que estava errado (drift de texto), não o código.
- Nenhuma inconsistência que parecesse bug de código foi encontrada, então nenhuma proposta test-first foi necessária.
