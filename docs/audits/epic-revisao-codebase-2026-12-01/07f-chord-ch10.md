# CH10: revisão de `host/object/**` e `host/status/**` (packages/chord)

Lane CH10 da fase 2 do épico. Base: `0ed4c70f8`. Prefixo dos achados: `U07-CH10`. Mapas: `layout-maps/CH10-<lote>.tsv`.

## Inventário

| Arquivo | Linhas | Lido | Achados |
|---------|-------:|------|---------|
| packages/chord/src/host/object/attempt.ts | 1853 | sim | |
| packages/chord/src/host/object/deadline.ts | 43 | sim | |
| packages/chord/src/host/object/dependencies.ts | 207 | sim | |
| packages/chord/src/host/object/follow.ts | 248 | sim | |
| packages/chord/src/host/object/native.ts | 189 | sim | |
| packages/chord/src/host/object/object.ts | 1687 | sim | |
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

Depois desta lane (2026-12-03, sem rodar o `structure.py`, contagem por `wc -l`):

| Arquivo | Antes | Depois | Estado |
|---------|------:|-------:|--------|
| `src/host/object/attempt.ts` | 1853 | 1672 | ainda acima de 800 |
| `src/host/object/attempt/self.ts` (novo) | - | 221 | `Self`, `StoreSelf`, `Factory`, `ListHandle`, `BuiltQuery`, `QueryBuilder(s)`, `PinnedKey` |
| `src/host/object/object.ts` | 1687 | 1606 | ainda acima de 800 |
| `src/host/object/object/served.ts` (novo) | - | 58 | `LocalContract`, `RemoteContract`, `Served`, `ServedAdmission`, `ServedType` |
| `src/host/object/object/holder.ts` (novo) | - | 48 | `Holder`, `Removal` |

`src/host/object/` continua com 7 arquivos de código (`attempt`, `deadline`, `dependencies`, `follow`, `native`,
`object`, `retry-on`) mais os subdiretórios `attempt/` e `object/`. A meta de 800 linhas não foi atingida (ver "O que não
foi feito").
## Mapa de renomeações

Nenhuma renomeação nesta retomada: a divisão de `attempt.ts` e `object.ts` é por extração de tipos (sem a ferramenta
de mover). Os mapas de teste abaixo são os do orquestrador.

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

Depois (não rodado, regra do dono): o primeiro erro foi corrigido pelo orquestrador no teste dividido
(`aborted`); o segundo aqui: `viewOverParent(readyTimeout?: number)` espalha `...(readyTimeout === undefined ? {} :
{ readyTimeout })` e a chamada passa `50`. Esperado: 0 erros estritos. Quem confirma é o `tsc` do gate.
## Testes

Antes (`test/host/object test/host/status`, ambiente limpo): 9 arquivos, 203 testes, 203 passaram.

Depois: não rodado (regra do dono: só escrever código e testes). A mudança de `dependencies.test.ts` é de tipo; as
extrações de tipos de `attempt.ts`/`object.ts` não mudam comportamento. `dropVersion` foi reescrito sem `!` (variável
local `mappings`); é a única mudança com lógica e precisa do gate.
## Testes que carregam dist/

Nenhum: `grep -rln "spawn\|fork(\|esbuild\|dist/"` nos testes da célula não acha nada; todos rodam da fonte.

## Achados herdados

| id | marca no plano | veredito | evidência |
|----|----------------|----------|-----------|

Nenhum: `plano-remediacao-2026-11-27.md` não cita nenhum arquivo da célula, nem pelos caminhos de antes da fase 1
(`src/host/{object,attempt,deadline,dependencies,retry-on,native,follow,activity,presence}.ts`).

## Ripples fora do escopo

Formato: `caminho | texto antigo | texto novo | por quê`.

1. `packages/chord/src/host/host.ts` (`#startFate`, ~linha 1033) | `const attempt = object.reload(fate.served, fate.kind, fate.requests);` | antes dela, acrescentar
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

## Docs a corrigir

## Candidatos a teste de propriedade

## O que não foi feito e por quê

- **Divisão de `attempt.ts` (1672) e `object.ts` (1606) até 800 linhas: não feita (dificuldade).** Só os tipos saíram.
  Chegar a 800 exige uns 6 colaboradores por arquivo, escritos sem poder rodar nada, e dois obstáculos de projeto:
  1. `Attempt` precisa continuar sendo o `self` da fábrica: `test/support/hosts.ts` (`failLive`, dono CH17) faz
     `self as unknown as Attempt`; os testes também espiam `Attempt.prototype.retryDependencies` e
     `instancesOf(Attempt, "activate")`. Os métodos de declaração (`state`, `table`, `query`, `job`...) ficam na
     classe: uma classe-base de declarações (campos `protected`) preserva `self === attempt`; a alternativa é ripple
     em `hosts.ts` com delegação.
  2. O `#state` de `ChordObject` se mistura com quase todas as responsabilidades.
  Plano para o próximo nível, `attempt.ts`: camada/base de declarações (~400 linhas, identidade de `self` mantida),
  superfície de membros e versões (`#members`, `#variant`, `#adapted`, ~120), spans de ativação (~63), admissão (~76),
  estacionamento (~145: `#park`, `#nextChange`, `dependencyMoved`, `#moved`, `#changed`, `#parked`,
  `#checkDependencies`, `retryDependencies`). `object.ts`: colaboradores com ganchos por closure sobre os membros
  `#private` (sem mudar visibilidade nem a API pública): espera de portão e de ciclo (`#gateWaits`, `#waitingFor`,
  `openerGate`, `gate`, `waitEdges`, `pathTo`, `assertNoCycle`), descarga do estado preso (`#flushHeld`), reload e
  restart (`#old`, `#kept`, `#readiness`, `#startSuccessor`), livro de admissões, registros e execuções de jobs.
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
