# CH10: revisão de `host/object/**` e `host/status/**` (packages/chord)

Lane CH10 da fase 2 do épico. Base: `0ed4c70f8`. Prefixo dos achados: `U07-CH10`. Mapas: `layout-maps/CH10-<lote>.tsv`.

## Inventário

| Arquivo | Linhas | Lido | Achados |
|---------|-------:|------|---------|
| packages/chord/src/host/object/attempt.ts | 1853 (agora 622) | sim | |
| packages/chord/src/host/object/attempt/{declarations,members,parking,work}.ts | novos (532, 270, 299, 19) | gerados do original e relidos por inteiro | |
| packages/chord/src/host/object/attempt/self.ts | novo (221) | sim | |
| packages/chord/src/host/object/deadline.ts | 43 | sim | |
| packages/chord/src/host/object/dependencies.ts | 207 | sim | |
| packages/chord/src/host/object/follow.ts | 248 | sim | |
| packages/chord/src/host/object/native.ts | 189 | sim | |
| packages/chord/src/host/object/object.ts | 1687 (agora 230) | sim | |
| packages/chord/src/host/object/object/{view,serving,outcomes,restarts,state}.ts | novos (586, 283, 231, 325, 54) | gerados do original e relidos por inteiro | |
| packages/chord/src/host/object/object/{holder,served}.ts | novos (48, 58) | sim | |
| packages/chord/src/host/object/retry-on.ts | 55 | sim | |
| packages/chord/src/host/status/activity.ts | 56 | sim | |
| packages/chord/src/host/status/presence.ts | 132 | sim | |
| packages/chord/test/host/object/attempt.test.ts | 1123 | só títulos (dividido em `attempt/`) | |
| packages/chord/test/host/object/deadline.test.ts | 42 | sim | |
| packages/chord/test/host/object/dependencies.test.ts | 437 | só títulos | |
| packages/chord/test/host/object/follow.test.ts | 345 | sim | |
| packages/chord/test/host/object/native.test.ts | 333 | sim | |
| packages/chord/test/host/object/object.test.ts | 2421 | só títulos (dividido em `object/`); `reload/restart-edges` e `object-test-support` por inteiro | |
| packages/chord/test/host/object/retry-on.test.ts | 225 | sim | |
| packages/chord/test/host/status/activity.test.ts | 174 | só títulos | |
| packages/chord/test/host/status/presence.test.ts | 360 | sim | |

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
|----|-----------|---------------|-----------|----------|--------|
| U07-CH10-001 | low | src/host/object/deadline.ts:39 | teste novo `an expired deadline stays expired...`: depois de expirar, `pause()` + `resume()` arma um segundo timer de 0 ms e `expired` roda 2 vezes, contra o doc "calling `expired` once". Em `Attempt` o caminho existe (deadline expira durante a carga, a tentativa estaciona: `#park` pausa e retoma); `abandon` é idempotente e `activate` limpa o timer, então hoje não há efeito visível | o disparo chama `clear()` antes de `expired` | corrigido |
| U07-CH10-002 | low | src/host/host.ts:~1033 (`#startFate`) -> src/host/object/object.ts (`#restart`, `#retryReloaded`) | S2 confirmado por rastreio de código: `#commit` -> `#startFates` inicia os destinos em sequência, síncrono. Código de plugin rodado por um destino anterior (listeners de abort disparados por `stopRoutines`/`seal`, watchers de presença depois de `object.remove` -> `host.unreferenced`) pode soltar a última referência de um objeto de destino posterior. O objeto `ended` chega em `ChordObject.reload`: `#restart` trata o estado como `live` (cast) e `#retryReloaded` faz `this.attempt()!` com `undefined`: TypeError depois do commit, com os destinos restantes sem iniciar. Variante: objeto `live` que cai para `failed` antes do restart, também não tratado | ripple em `host.ts` (abaixo): `#startFate` devolve `{ object, kind: "ended" }` quando `object.state.kind === "ended"`. Sem teste: exige código de plugin reentrante e não pude validar sem rodar | aberto (ripple) |
| U07-CH10-003 | info | src/host/object/attempt.ts, object.ts, follow.ts (asserções `!`) | S4 falsificado como bug: cada `!` é um índice ou campo garantido (`#decision!` em `#admissionMoved`, `#activation!` em `activated`, `#abandoned!` depois de `#nextChange`, `handles[0]!` em `#prepareTables`, `#members!`, `claimTable`/`claimDocuments` com store); `follow.ts` não tem nenhum | comentários curtos com o porquê (ADR-0023); `dropVersion` reescrito sem `!` | corrigido (doc) |
| U07-CH10-004 | info | src/host/object/object.ts `#flushHeld` | S3 falsificado nos caminhos alcançáveis: `restart-edges.test.ts:141` ("leaves no timer behind when its object ends while a flush of held state is storing") já cobre o intercalamento e estava verde na linha de base; todo fim passa por `#seal` -> `attempt.seal` -> `Job.seal`. O mecanismo exato que esvazia ou bloqueia o estado preso não foi localizado | nenhuma mudança de código | falsificado (sem mudança) |

## TDD

| id | teste | vermelho | verde |
|----|-------|----------|-------|
| U07-CH10-001 | `test/host/object/deadline.test.ts` | `AssertionError: expected "vi.fn()" to be called 1 times, but got 2 times` (Tests 1 failed \| 3 passed) | `Tests 4 passed (4)` |
| U07-CH10-002 | nenhum | n/a: precisa de código de plugin reentrante num destino de reload; não validável sem rodar | n/a |
| U07-CH10-003, -004 | nenhum | n/a: comentários e achado falsificado (a cobertura existente é `restart-edges.test.ts:141`) | n/a |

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

Depois desta lane (2026-12-03, sem rodar o `structure.py`, contagem por `wc -l`): as duas divisões foram feitas,
nenhum arquivo passa de 800 linhas.

| Arquivo | Antes | Depois | Conteúdo |
|---------|------:|-------:|----------|
| `src/host/object/attempt.ts` | 1853 | 622 | camada 4 (`Attempt`): passos da ativação, admissão, dreno do reload, seal/close/detach; `AttemptTrace`, `Activated`, `notLive` |
| `src/host/object/attempt/declarations.ts` (novo) | - | 532 | camada 1 (`AttemptDeclarations`): o que a fábrica declara (`self`), com o estado que deixa; `NONE`, `RegistryDeclarations` |
| `src/host/object/attempt/members.ts` (novo) | - | 270 | camada 2: membros do contrato, variante, mapeamentos por versão (Q10), chamadas |
| `src/host/object/attempt/parking.ts` (novo) | - | 299 | camada 3: span de ativação, abandono, estacionamento; `READY`, `NotLive` |
| `src/host/object/attempt/work.ts` (novo) | - | 19 | `Work`, `RoutineRun`, `NO_WORK`, `cleanUp` |
| `src/host/object/attempt/self.ts` | - | 221 | `Self`, `StoreSelf`, `Factory`, `ListHandle`, `BuiltQuery`, `QueryBuilder(s)`, `PinnedKey` |
| `src/host/object/object.ts` | 1687 | 230 | `ChordObject` (topo): `attempt`, `retry`, `end`, `stop`, `remove`, `unbindSets`, `reloadFate`, `reload`, `waitEdges`, `#seal`, `#tearDown`; `ReloadFate` |
| `src/host/object/object/view.ts` (novo) | - | 586 | camada 1 (`ObjectView`): identidade, estado, holders, fluxo de saída, linger |
| `src/host/object/object/serving.ts` (novo) | - | 283 | camada 2: chamadas e portão, membros, listas, registros de job, claims, ciclos |
| `src/host/object/object/outcomes.ts` (novo) | - | 231 | camada 3: nova tentativa, vida, falha, `failLive`, estacionamento, sinais de despertar |
| `src/host/object/object/restarts.ts` (novo) | - | 325 | camada 4: mudança de admissão, restart e retry de reload |
| `src/host/object/object/state.ts` (novo) | - | 54 | `ObjectState`, `Teardown`, `Ending`, `END`/`CLOSE`/`RELOAD`, `sameState` |
| `src/host/object/object/{holder,served}.ts` | - | 48, 58 | `Holder`, `Removal`; `Served*` |

Contagem de arquivos de código por diretório: `src/host/object/` 7 (`attempt`, `deadline`, `dependencies`, `follow`,
`native`, `object`, `retry-on`), `object/object/` 7, `object/attempt/` 5, `src/host/status/` 2.

Decisão (a registrar em ADR, ver "Docs a corrigir"): cada divisão é uma **cadeia de classes** (`extends`), uma classe
abstrata por arquivo, com o estado compartilhado como membro `protected`. Por que não colaboradores por closure: o `self`
da fábrica tem de ser o próprio `Attempt` (`test/support/hosts.ts` faz `self as unknown as Attempt`) e `ChordObject` é
comparado por identidade (referências, tentativas, tabelas do host; os testes patcham `ChordObject.prototype.attempt`);
colaboradores só chegariam a ~923 linhas em `object.ts`, porque os `docs` dos métodos públicos ficam como delegações.
Como o `this` das camadas de baixo não é do tipo final, `Attempt` e `ChordObject` implementam um getter abstrato
(`attempt` e `self`) e as camadas usam `this.attempt`/`this.self` onde o host, o store ou `new Attempt(...)` pedem o tipo
final; `end`, `retry`, `attempt()` e `failLive` são abstratos em `ObjectView`. Membros `#privados` que só uma camada usa
continuam `#privados`; os que cruzam camadas viraram `protected` sem `#` (colisões com membros públicos: `#state` ->
`phase`, `#holders` -> `holderSet`, `#instance` -> `instanceId`, `#lastFailure` -> `lastError`, `#startSuccessor` ->
`pendingSuccessor`, `#changed` -> `gateChanged`; os demais só perdem o `#`; `#firstOutcome` e `#runs` ficam `#`; em
`Attempt`: `#queries` -> `liveQueries`, `#variant` -> `chosenVariant`, `#stopRoutines` -> `cancelRoutines`, `#served` e o
getter `served` -> campo público `readonly served`).

## Mapa de renomeações

Nenhum arquivo foi renomeado ou movido com a ferramenta de mover: a divisão de `attempt.ts` e `object.ts` é por
extração de tipos e de camadas (scripts `/tmp/ch10/gen_attempt.py` e `gen_object.py`, sobre cópias do original). Os
membros `#privados` que cruzam camadas foram renomeados como descrito em "Estrutura"; nenhum símbolo exportado mudou
de nome nem de caminho de importação (`Attempt`, `notLive`, `ChordObject`, `ReloadFate` seguem nos mesmos arquivos). Os mapas de teste abaixo são os do orquestrador.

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

Escolha por tipo (ADR-0023, regra da flag estrita): nada de `any`, `@ts-ignore`, `!` novo nem cast novo; os `!` que
existiam foram levados junto com o comentário do porquê. Os tipos novos são só `abstract` e `protected`: `abstract get
attempt()` (em `AttemptDeclarations`, implementado por `Attempt`), `abstract get self()` (em `ObjectView`, implementado
por `ChordObject`), `abstract get draining()`, `followEnded` e `dependencyMoved` (nas camadas de baixo de `Attempt`), e
`abstract end/retry/attempt/failLive` em `ObjectView`. Implementar um membro abstrato não pede `override`. Acesso
`protected` entre instâncias (`object.phase`, `opener.gateWaits` sobre um `ChordObject`, dentro de `ObjectServing`) é
permitido porque `ChordObject` é subclasse da camada que acessa. Esperado: 0 erros estritos; quem confirma é o `tsc` do gate.

Depois (não rodado, regra do dono): o primeiro erro foi corrigido pelo orquestrador no teste dividido
(`aborted`); o segundo aqui: `viewOverParent(readyTimeout?: number)` espalha `...(readyTimeout === undefined ? {} :
{ readyTimeout })` e a chamada passa `50`. Esperado: 0 erros estritos. Quem confirma é o `tsc` do gate.
## Testes

Antes (`test/host/object test/host/status`, ambiente limpo): 9 arquivos, 203 testes, 203 passaram.

Depois: não rodado (regra do dono: só escrever código e testes). A mudança de `dependencies.test.ts` é de tipo; as
extrações de tipos de `attempt.ts`/`object.ts` não mudam comportamento. `dropVersion` foi reescrito sem `!` (variável
local `mappings`); é a única mudança com lógica e precisa do gate. As divisões em camadas não mudam comportamento (os
mesmos corpos, `#x` -> `x` e `this` -> `this.attempt`/`this.self` onde a camada de baixo pede o tipo final), mas só o
`tsc` e a suite confirmam: os testes de `test/host/object` e `test/host/status` cobrem todos os caminhos movidos pelo
comportamento; não há teste novo por arquivo novo (a regra "um teste por arquivo" de chord-v2 fica para a integração).
## Testes que carregam dist/

Nenhum: `grep -rln "spawn\|fork(\|esbuild\|dist/"` nos testes da célula não acha nada; todos rodam da fonte.

## Achados herdados

| id | marca no plano | veredito | evidência |
|----|----------------|----------|-----------|

Nenhum: `plano-remediacao-2026-11-27.md` não cita nenhum arquivo da célula, nem pelos caminhos de antes da fase 1
(`src/host/{object,attempt,deadline,dependencies,retry-on,native,follow,activity,presence}.ts`).

## Ripples fora do escopo

Formato: `caminho | texto antigo | texto novo | por quê`.

1. `packages/chord/src/host/host.ts` (`#startFate`, ~linha 1033; agora no `host.ts` dividido pela CH08; os métodos de `object` citados em U07-CH10-002 são `restart` e `retryReloaded`, em `src/host/object/object/restarts.ts`) | `const attempt = object.reload(fate.served, fate.kind, fate.requests);` | antes dela, acrescentar
   `// An earlier fate ran plugin code (abort listeners, watchers) that may have released this object's last reference.` e
   `if (object.state.kind === "ended") return { object: object.label, kind: "ended" };` | corrige U07-CH10-002 (o tipo de retorno de `#startFate` deve aceitar o resultado `ended`; confirmar a forma no host).

Re-exports `epic-integration` deixados em `attempt.ts` (os importadores passam a importar de `./object/attempt/self.ts`
e o re-export sai):

2. `src/host/index.ts:34` | `} from "./object/attempt.ts";` (bloco de tipos `Self`, `StoreSelf`, `Factory`, `ListHandle`, `QueryBuilders`...) | mesmos nomes de `"./object/attempt/self.ts"` (`Attempt` continua de `attempt.ts`)
3. `src/host/facet.ts:11` | `import type { Factory } from "./object/attempt.ts";` | `from "./object/attempt/self.ts"`
4. `src/host/reference/reference-keys.ts:13` e `src/host/reference/reference.ts:30` | `import type { PinnedKey } from "../object/attempt.ts";` | `from "../object/attempt/self.ts"`
5. `src/host/admission/admission.ts:21` | `import type { Self } from "../object/attempt.ts";` | `from "../object/attempt/self.ts"`
6. `src/host/reload/staging.ts:28` | `import type { StoreSelf } from "../object/attempt.ts";` | `from "../object/attempt/self.ts"`
7. `src/host/internal.ts:8` | `export type { Attempt, PinnedKey } from "./object/attempt.ts";` | `Attempt` de `attempt.ts` e `PinnedKey` de `./object/attempt/self.ts`

Re-exports `epic-integration` deixados em `object.ts` (importadores passam para `object/object/holder.ts` e `object/object/served.ts`):

8. `src/host/members/adapted.ts:18`, `src/host/hosting/publication.ts:12` | `import type { Served } from "../object/object.ts";` | `from "../object/object/served.ts"`
9. `src/host/reference/reference.ts:31` | `import type { ChordObject, Holder, Removal } from "../object/object.ts";` | `ChordObject` de `object.ts`, `Holder`/`Removal` de `../object/object/holder.ts`
10. `src/host/admission/admission.ts:32` | `import type { ChordObject, Served } from "../object/object.ts";` | `Served` de `../object/object/served.ts`
11. `src/host/internal.ts:9` | `export type { ChordObject, Holder, Removal } from "./object/object.ts";` | `Holder`/`Removal` de `./object/object/holder.ts`
12. `src/host/hosting/reload.ts:16` | `import type { ChordObject, ReloadFate, Served } from "../object/object.ts";` | `Served` de `../object/object/served.ts`
13. `src/host/reload/staging.ts:29` | `import type { ChordObject, LocalContract, RemoteContract, Served, ServedAdmission } from "../object/object.ts";` | `ChordObject` de `object.ts`; os quatro tipos de `../object/object/served.ts`
14. `src/host/host.ts:75` | `import { ChordObject, type Holder, type ReloadFate, type Served } from "./object/object.ts";` | `Holder` de `./object/object/holder.ts`, `Served` de `./object/object/served.ts`

Os importadores dos testes (`test/**`) importam `Self`/`StoreSelf` de `src/host/index.ts`, que não muda.
## Linhas de CHANGELOG

Nenhuma: sem mudança visível ao usuário (U07-CH10-001 só afeta um caminho sem efeito observável hoje; as divisões são internas).

## Docs a corrigir

- `docs/ADR.md`: nova entrada registrando a cadeia de classes de `Attempt` e `ChordObject` (estado compartilhado como
  `protected`, getters `attempt`/`self`), com a consequência: membros `protected` são propriedades comuns em tempo de
  execução, visíveis no `self` que o plugin recebe e em `ChordObject`, ao contrário dos `#privados`. Fora do escopo da
  lane (`docs/ADR.md` não é da célula).

## Candidatos a teste de propriedade

## O que não foi feito e por quê

- **Nada foi rodado**: nem `tsc`, nem Biome além de `check --write` nos arquivos editados, nem `vitest`, nem o
  `structure.py`, nem a checagem de fragmentos de caminho (regra do dono). As duas divisões e os getters abstratos podem
  ter erros de tipo que só o gate acha; os pontos a olhar primeiro: `this.attempt`/`this.self` nos lugares de `this`
  passado ao host, ao store e a `new Attempt(...)`; acesso `protected` entre instâncias; membros abstratos; ordem de
  `import` do Biome.
- Sem teste novo por arquivo novo (ver "Testes").
- Testes lidos só pelos títulos: `dependencies.test.ts`, `activity.test.ts`, `object/{lifetime,parked-dependencies,gc,
  retry-and-linger,cross-host-cycles,failures}.test.ts`, `object/reload/{reload-fates,reload-old-work}.test.ts` e
  `attempt/*.test.ts`. Por inteiro: `follow`, `native`, `retry-on`, `deadline`, `presence`, `restart-edges`,
  `object-test-support`.
- Teste de U07-CH10-002 (S2): exige código de plugin reentrante; sem rodar, não dá para provar o vermelho.
- Nada foi rodado (testes, tsc, biome além do `check --write` nos arquivos editados, structure.py).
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
- 2026-12-03 (retomada): estado reconstruído do disco (`git status` limpo nos caminhos da célula; split dos testes e
  U07-CH10-001 já commitados). Feito, sem rodar nada (regra do dono): tipos de `attempt.ts` (`Self`, `StoreSelf`,
  `Factory`, `ListHandle`, `BuiltQuery`, `QueryBuilder(s)`, `PinnedKey`) movidos para `src/host/object/attempt/self.ts`
  (attempt.ts 1853 -> 1663, com re-export `epic-integration`); tipos de `object.ts` (`Served*`, `Holder`, `Removal`,
  `LocalContract`, `RemoteContract`) para `src/host/object/object/{served,holder}.ts` (object.ts 1688 -> 1604, re-export
  `epic-integration`); `presence.ts` reescrito para o novo caminho. O diretório `src/host/object/` já tem 7 arquivos de
  código: toda peça nova vai para os subdiretórios `attempt/` e `object/`.
- 2026-12-03 (retomada, fim): S4 documentado (comentários e `dropVersion` sem `!`); S3 falsificado (cobertura em
  `restart-edges.test.ts:141`); S2 confirmado, correção só por ripple em `host.ts`. `dependencies.test.ts`: erro
  estrito corrigido. Relatório fechado: `incomplete`, `difficulty`, porque `attempt.ts` e `object.ts` seguem acima de
  800 linhas.

## Integração pelo orquestrador (2026-12-03)

Ripples 2 a 14 aplicados por `repoint-barrel-imports.py`; os re-exports temporários de `attempt.ts` e `object.ts` saíram.
Ficam para a continuação da célula: o ripple 1 (U07-CH10-002, em `#startFate`, agora no `host.ts` dividido pela CH08) com
o teste vermelho antes, e a divisão de `attempt.ts` (1672) e `object.ts` (1606) pelo plano de decomposição deste relatório.
- 2026-12-03 (continuação 2, lane CH10): decisão de projeto para as divisões, sem rodar nada: classes em cadeia
  (`extends`), um arquivo por camada, estado compartilhado como `protected` (o `self` da fábrica tem de ser o próprio
  `Attempt`, e `ChordObject` é comparado por identidade; colaboradores por closure não chegam a 800 linhas porque os
  `docs` dos métodos públicos ficam). Gerador em `/tmp/ch10/gen_attempt.py` (extrai membros por faixa de linhas do
  original, `#x` -> `x` só nos membros que cruzam camadas). `attempt.ts` gerado: `attempt/{declarations,members,parking,work}.ts`
  + `attempt.ts` (622). Próximo: ler os arquivos gerados, depois `object.ts` (camadas `object/{view,serving,outcomes,restarts,state}.ts`).
- 2026-12-03 (continuação 2, lane CH10, fim): camadas de `attempt.ts` relidas e corrigidas (import de `Activated` em
  `parking.ts`, docs, ordem dos imports pelo Biome; nenhum `this.#x` sobrando de membro que virou `protected`).
  `object.ts` gerado por `/tmp/ch10/gen_object.py` (`object/{state,view,serving,outcomes,restarts}.ts` + topo com 230
  linhas), tudo relido por inteiro; `this` passado ao host/store/`new Attempt` virou `this.self`. Maior arquivo: `view.ts`
  (586). Diretórios dentro do limite (7, 7, 5, 2). Relatório fechado: `complete` para a divisão; ficam o ripple 1
  (U07-CH10-002, da CH08, com teste vermelho antes) e a verificação do orquestrador.

## Rejeição da divisão por herança (orquestrador, 2026-12-03)

A divisão desta execução (`Attempt` e `ChordObject` como cadeias de classes abstratas, estado `protected`) foi
revertida e guardada em `~/.local/state/nycode-epic/rejected/ch10-inheritance/`. Motivo: a fábrica do plugin recebe o
próprio `Attempt` como `self` (`attempt.ts`, `served.factory(params, ..., this)`). Antes, todo o estado ficava em
campos `#` privados, invisíveis em tempo de execução. Com `protected`, 85 membros viram propriedades comuns do `self`:
`self.abort.abort()`, `self.token`, `self.object` (o `ChordObject`, também aberto) ficam ao alcance do código de
plugin, que o brief do Chord trata como fronteira de confiança, e `Object.keys(self)` os lista. Regra para a próxima
execução: composição. O `Attempt` e o `ChordObject` continuam as únicas classes que saem para fora e guardam seus
colaboradores em campos `#`; cada colaborador é uma classe ou um módulo de funções sobre um estado explícito (o padrão
de `durable/src/harness/scheduling/`: fachada com `#state`), sem que um membro interno vire propriedade pública do
`self`. A U07-CH10-001 (corrigida com TDD na execução anterior) está no commit `79690cf42`; a U07-CH10-002 foi
corrigida pela CH08 (`7510293cd`).
