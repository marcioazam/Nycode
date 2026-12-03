# CH10: revisão de `host/object/**` e `host/status/**` (packages/chord)

Lane CH10 da fase 2 do épico. Base: `0ed4c70f8`. Prefixo dos achados: `U07-CH10`. Mapas: `layout-maps/CH10-<lote>.tsv`.

## Inventário

| Arquivo | Linhas | Lido | Achados |
|---------|-------:|------|---------|
| packages/chord/src/host/object/attempt.ts | 1853 | não | |
| packages/chord/src/host/object/deadline.ts | 43 | não | |
| packages/chord/src/host/object/dependencies.ts | 207 | não | |
| packages/chord/src/host/object/follow.ts | 248 | não | |
| packages/chord/src/host/object/native.ts | 189 | não | |
| packages/chord/src/host/object/object.ts | 1687 | não | |
| packages/chord/src/host/object/retry-on.ts | 55 | não | |
| packages/chord/src/host/status/activity.ts | 56 | não | |
| packages/chord/src/host/status/presence.ts | 132 | não | |
| packages/chord/test/host/object/attempt.test.ts | 1123 | não | |
| packages/chord/test/host/object/deadline.test.ts | 42 | não | |
| packages/chord/test/host/object/dependencies.test.ts | 437 | não | |
| packages/chord/test/host/object/follow.test.ts | 345 | não | |
| packages/chord/test/host/object/native.test.ts | 333 | não | |
| packages/chord/test/host/object/object.test.ts | 2421 | não | |
| packages/chord/test/host/object/retry-on.test.ts | 225 | não | |
| packages/chord/test/host/status/activity.test.ts | 174 | não | |
| packages/chord/test/host/status/presence.test.ts | 360 | não | |

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
|----|-----------|---------------|-----------|----------|--------|
| U07-CH10-001 | low | src/host/object/deadline.ts:39 | teste novo `an expired deadline stays expired...`: depois de expirar, `pause()` + `resume()` arma um segundo timer de 0 ms e `expired` roda 2 vezes, contra o doc "calling `expired` once". Em `Attempt` o caminho existe (deadline expira durante a carga, a tentativa estaciona: `#park` pausa e retoma); `abandon` é idempotente e `activate` limpa o timer, então hoje não há efeito visível | o disparo chama `clear()` antes de `expired` | corrigido |

## TDD

- U07-CH10-001 (`test/host/object/deadline.test.ts`): vermelho `AssertionError: expected "vi.fn()" to be called 1 times, but got 2 times` (Tests 1 failed | 3 passed); verde `Tests 4 passed (4)`.

## Estrutura

Antes (structure.py, filtrado para os caminhos da célula):

```text
over-800-lines:packages/chord/src/host/object/attempt.ts:1853
over-800-lines:packages/chord/src/host/object/object.ts:1687
over-800-lines:packages/chord/test/host/object/attempt.test.ts:1123
over-800-lines:packages/chord/test/host/object/object.test.ts:2421
```

Depois da divisão do teste de `object.ts` (orquestrador, 2026-12-02 à noite, com a lane parada pelo dono): sai a linha
de `test/host/object/object.test.ts` (2421 linhas, já movido pela lane para `object/lifetime.test.ts`). Ficam as três de
`src/host/object/{attempt,object}.ts` e de `test/host/object/attempt.test.ts`.

Depois da divisão de `test/host/object/attempt.test.ts` (1123 linhas, orquestrador, mesma noite): sai a linha dele.
Ficam só as duas de `src/host/object/{attempt,object}.ts` (a divisão delas é código de produção e volta para a lane).

## Mapa de renomeações

`test/host/object/object.test.ts` -> `test/host/object/object/lifetime.test.ts` (mapa `layout-maps/CH10-tests.tsv`,
aplicado pela lane) e depois dividido por mecanismo, pelo orquestrador, com o script `/tmp/epic-split-object-test.py`
(corta nas fronteiras de `describe`, leva para um módulo de apoio exportado o que mais de uma parte usa e dá a cada
parte só os imports que ela usa):

| Arquivo | Linhas | `it(` | Conteúdo |
| --- | ---: | ---: | --- |
| `object/object-test-support.ts` | 173 | 0 | fixtures e ajudantes usados por mais de uma parte |
| `object/lifetime.test.ts` | 190 | 10 | identidade, vida, chamadas por referência, retentativas |
| `object/parked-dependencies.test.ts` | 217 | 7 | estacionado nas dependências, checagem de ciclo |
| `object/gc.test.ts` | 143 | 5 | GC: referências soltas, objetos falhos, cadeia estacionada |
| `object/retry-and-linger.test.ts` | 198 | 10 | `ref.retry()` e `linger` |
| `object/cross-host-cycles.test.ts` | 160 | 8 | ciclos entre hosts |
| `object/failures.test.ts` | 213 | 6 | limpeza de ativação falha, objeto vivo falhando |
| `object/reload/reload-fates.test.ts` | 486 | 14 | reload: destino de cada objeto, prontidão, tentativa velha drenando |
| `object/reload/reload-old-work.test.ts` | 574 | 19 | reload: trabalho velho no código velho, limite do dreno, GC, troca |
| `object/reload/restart-edges.test.ts` | 198 | 4 | reloads seguidos, referência soltando, falha viva, estado de job preso |

`test/host/object/attempt.test.ts` -> `test/host/object/attempt/`, com o script geral
`split-test-file.py` (configuração `/tmp/epic-split-attempt.json`, a mesma lógica do script acima, com os specifiers
relativos rebaseados para o diretório de cada saída):

| Arquivo | Linhas | `it(` | Conteúdo |
| --- | ---: | ---: | --- |
| `attempt/attempt-test-support.ts` | 15 | 0 | `objects`, `List`, `Page` |
| `attempt/failures-and-ending.test.ts` | 389 | 12 | tipos de falha, fim |
| `attempt/declarations-and-calls.test.ts` | 222 | 9 | declarações, chamadas, custo do caminho de chamada, variantes remotas |
| `attempt/tables-and-migrations.test.ts` | 281 | 5 | tabelas, migrações ansiosas na ativação |
| `attempt/parked-and-spans.test.ts` | 237 | 7 | tentativas estacionadas, spans de ativação |

Prova da divisão de `attempt.test.ts`: 33 testes antes e depois, mesmos nomes, mesmas linhas de código (só `List`
quebrada pelo Biome). `test/host/object/` passa a ter 5 arquivos de código e os diretórios `object/` e `attempt/`.

Prova da divisão sem rodar nada (regra do dono): 83 `it(` antes e depois, os mesmos nomes (`diff` vazio), e o
multiconjunto das linhas de código do original igual ao das partes (só uma linha quebrada pelo Biome depois do
`export`). `test/host/object/object/` tem 7 arquivos de código e `reload/` 3. A suite roda na verificação final.

## Tipagem estrita

Antes: tsc plano 0 erros; tsc estrito 2 erros:

```text
packages/chord/test/host/object/attempt.test.ts(254,24): error TS2345 ('{ aborted: boolean | undefined; error: unknown; }' não atribuível)
packages/chord/test/host/object/dependencies.test.ts(392,42): error TS2379 (readyTimeout: number | undefined com exactOptionalPropertyTypes)
```

## Testes

Antes (`test/host/object test/host/status`, ambiente limpo): 9 arquivos, 203 testes, 203 passaram.

## Testes que carregam dist/

Nenhum: `grep -rln "spawn\|fork(\|esbuild\|dist/"` nos testes da célula não acha nada; todos rodam da fonte.

## Achados herdados

| id | marca no plano | veredito | evidência |
|----|----------------|----------|-----------|

Nenhum: `plano-remediacao-2026-11-27.md` não cita nenhum arquivo da célula, nem pelos caminhos de antes da fase 1
(`src/host/{object,attempt,deadline,dependencies,retry-on,native,follow,activity,presence}.ts`).

## Ripples fora do escopo

## Linhas de CHANGELOG

## Docs a corrigir

## Candidatos a teste de propriedade

## O que não foi feito e por quê

## Diário

- 2026-12-02: relatório criado; contrato, brief, regras chord-v2 e linha CH10 da partição lidos. Próximo: baseline
  (testes, tsc plano e estrito, estrutura).
- 2026-12-02: baseline feito (203/203 verdes, tsc plano 0, estrito 2, 4 arquivos acima de 800). Sem testes de dist/,
  sem achados herdados. Próximo: leitura integral, começando pelos arquivos pequenos de src, depois object.ts e attempt.ts.
- 2026-12-02: lidos por inteiro todos os 9 arquivos de src (object.ts e attempt.ts inteiros) e presence.test.ts,
  deadline.test.ts. U07-CH10-001 corrigido (TDD). Suspeitos abertos: S2 `reload()` de um objeto que terminou
  sincronamente durante `#startFates` (cast em `#restart`, `attempt()!` em `#retryReloaded`); S3 `#flushHeld` rearma o
  timer de primeiro plano depois do fim do objeto (await no meio); S4 asserções não nulas (`!`) em object.ts
  (`store!`, `reads!`, `#wakes!`) e attempt.ts (`#members!`, `principal!`, `#decision!`, `#abandoned!`, `#activation!`,
  `handles[0]!`, `#adapted!`), follow.ts (`#value!`). Falsificados: rejeição de `host.ending` (todas as peças do
  teardown capturam: `writeAtClose`/`flushHeld` em jobs/runs/records.ts:556-597, `#closeWithin` em native.ts,
  `drained` usa `allSettled`, `host.report` captura `onError`). Próximo: ler os testes restantes.
