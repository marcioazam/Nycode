# Revisão fase 2 do Chord: célula CH08 (host)

Lane CH08 do épico de revisão. Caminhos próprios: `packages/chord/src/host/*`, `packages/chord/src/host/queries/**`,
`packages/chord/test/host/*`, `packages/chord/test/host/queries/**`. HEAD de partida: `0ed4c70f8`. Prefixo dos achados:
`U07-CH08`. Mapas de movimentação: `layout-maps/CH08-<lote>.tsv`.

## Inventário

| Arquivo | Linhas | Lido | Achados |
| --- | ---: | --- | --- |
| packages/chord/src/host/README.md | 707 | sim | |
| packages/chord/src/host/facet.ts | 159 | sim | |
| packages/chord/src/host/host-data.ts | 295 | sim | |
| packages/chord/src/host/host.ts | 2042 | sim | |
| packages/chord/src/host/index.ts | 46 | sim | |
| packages/chord/src/host/internal.ts | 23 | sim | |
| packages/chord/src/host/uuid.ts | 38 | sim | |
| packages/chord/src/host/queries/list.ts | 164 | sim | |
| packages/chord/src/host/queries/named-query.ts | 235 | sim | |
| packages/chord/src/host/queries/query-reader.ts | 223 | sim | |
| packages/chord/src/host/queries/read-declarations.ts | 206 | sim | |
| packages/chord/src/host/queries/tiling.ts | 318 | sim | |
| packages/chord/test/host/facet.test.ts | 99 | não | |
| packages/chord/test/host/host-data.test.ts | 555 | não | |
| packages/chord/test/host/host.test.ts | 2067 | não | |
| packages/chord/test/host/queries/list.test.ts | 573 | não | |
| packages/chord/test/host/queries/named-query.test.ts | 861 | não | |
| packages/chord/test/host/queries/query-reader.test.ts | 646 | não | |
| packages/chord/test/host/queries/read-declarations.test.ts | 73 | não | |
| packages/chord/test/host/queries/tiling.test.ts | 772 | não | |

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
| --- | --- | --- | --- | --- | --- |
| U07-CH08-001 | média | src/host/host.ts:1258 (`#dataSite`) | Sem `#assertOpen()`: depois de `host.close` (que faz `store.detach()`), `deleteHostData`/`importHostData`/`exportHostData` ainda rodavam contra o store, que pode já servir outro host; a escrita passava sem o `HostDataGate` e sem a adoção pelos objetos vivos do outro host (dados vivos dele ficariam velhos). Teste vermelho: `deleteHostData` resolveu ("expected a rejection"). | `this.#assertOpen()` em `#dataSite` (as três operações recusam `released/closed`, como get/hold/root/reload); docs da interface `Host` atualizadas. Teste: host-data.test.ts "a closed host refuses every host data call…". | corrigido |
| U07-CH08-002 | baixa | src/host/host-data.ts:244 | `{ kind: "unchanged" } as ChangedDocument`: cast onde a anotação de retorno basta (regra chord-v2: cast só para invariante que o TS não expressa). | `.map((slot): SlotRead => …)`, sem cast. | corrigido |

## Suspeitos em análise (temporário; cada um termina confirmado ou falsificado em Achados)

- S1 `host.ts` `ending`: `Promise.all([previous, teardown])` rejeitado deixaria rejeição sem tratamento. Falsificado: o teardown é `#reported(...)` de `object.ts`, cujos passos (`attempt.close` devolve falhas como valor, `documents.settled` via `line.acquire`, `Store.settled` "never rejects") não rejeitam; defesa contra o próprio módulo é vedada pelas regras chord-v2.
- S2 `host.ts` `#storageFailed` dentro de um batch: falsificado; `Store.#fail` só roda depois de `await` na fila do store (store.ts 468-756, 948), nunca de forma síncrona dentro de `batch.commit`.
- S3 `host.ts` `routeLink` depois do `close` criaria intervalo de heartbeat órfão: falsificado; `Route` checa `host.closing` antes de `routeLink` (route.ts 210, 237, 270, 277).
- S4 `named-query.ts` `ownQueries({})` aceitaria um objeto vazio: falsificado; só `checkQueries` (members.ts 100) chama, e só para um membro que o contrato declara `queries`.
- S6 `host.ts` reload em corrida com `close` ficaria pendurado (`#report` esperando `attempt.checked`): falsificado; a sonda pendurava em `host.load` porque `Dep` com params vazios é objeto de vida do host e `load` espera a primeira abertura dele (barreira de início, por desenho). Com `Dep` parametrizado, o reload resolve e o close fecha. Outras sondas que passaram: intervalo de heartbeat limpo no close; `revoke` depois do close não lança; `#report` só vê abortos (`attempt.checked` nunca rejeita); em `untilUsable` e `registry()` o close aborta pelo listener de `#routing`. Sonda apagada.
- S5 `named-query.ts` `partnerReads` desconhecido só falharia no SQLite: falsificado; `joinedUse` (read-plan.ts 284-296) checa cada coluna de `partnerReads` contra o conjunto antes de montar o SQL, e o conjunto só existe depois do builder.

## Estrutura

`test/host/host.test.ts` (2067 linhas) dividido pelo orquestrador (2026-12-02 à noite, lane parada pela cota) com
`split-test-file.py` (configuração `/tmp/epic-split-host.json`) em `test/host/host/`, por mecanismo; faixas não
contíguas do original vão para o mesmo arquivo na ordem de origem:

| Arquivo | Linhas | `it(` | Conteúdo |
| --- | ---: | ---: | --- |
| `host/host-test-support.ts` | 27 | 0 | contratos `Info`, `Counter`, `Page`, `Svc`, `Core`, `noErrors`, `serveGated` |
| `host/load-and-startup.test.ts` | 483 | 16 | load, barreira de início, início entre hosts, load cujo setup lança |
| `host/get-and-close.test.ts` | 342 | 15 | get e seus prazos, close e sua ordem, getters, `host.registry` no close |
| `host/references.test.ts` | 510 | 25 | principais e destino de referências, checagens do provedor, aquisição, reconexão |
| `host/store-and-reload.test.ts` | 377 | 13 | store do host; reload: API, commit, leitores antigos, ordem entre hosts, aborto |
| `host/spans-and-bind.test.ts` | 412 | 15 | spans e seu principal; referências remotas dividindo um hold |

Prova sem rodar nada (regra do dono): 84 testes antes e depois, mesmos nomes; multiconjunto das linhas de código igual
(0 faltando, 0 a mais). Ficam `src/host/host.ts` (2042) e `test/host/queries/named-query.test.ts` (861) para a lane.

## Diário

- 2026-12-02: relatório criado; contrato, brief, regras chord-v2 e linha CH08 da partição lidos. Próximo: baseline.
- 2026-12-02: baseline: 8 arquivos de teste, 208 testes, todos passam (15,5 s). tsc simples: 0 erros nos caminhos; tsc estrito: 0 erros nos caminhos. Estrutura: 3 linhas (`host.ts` 2042, `host.test.ts` 2067, `named-query.test.ts` 861). Nenhum teste dos caminhos inicia processo Node nem usa esbuild (rg `esbuild|child_process|spawn|fork(|execFile|dist/|Worker(`: vazio). Nenhuma chave de `exports` do package.json aponta para arquivo da célula (`src/index.ts` reexporta `./host/index.ts`).
- 2026-12-02: lidos em inteiro todos os fontes (host.ts, host-data.ts, facet.ts, index.ts, internal.ts, uuid.ts, queries/*, README.md). Suspeitos anotados em "Suspeitos em análise". Próximo: ler os testes.
- 2026-12-02: S6 (reload x close) falsificado por sonda; sonda `test/host/probe-ch08.test.ts` apagada.
- 2026-12-02: U07-CH08-001 corrigido test-first: vermelho `Error: expected a rejection` (deleteHostData depois do close resolveu); verde host-data.test.ts 19/19. U07-CH08-002 (cast) removido.
