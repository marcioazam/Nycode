# Unidade 10B: packages/telemetry e packages/codemode

Lane L02 (retomada pela terceira vez: duas execucoes anteriores morreram por limite de uso da conta e nao
escreveram relatorio). Prefixos de achado: `U10B-TEL`, `U10B-CM`. HEAD base: `6fe7959d`.

## Diario

- 2026-12-01 (run 3, inicio): estado reconstruido do disco. `git status --porcelain`: telemetry 12 caminhos
  (CHANGELOG, src/index, memory, otlp, render, 6 testes movidos/alterados), codemode 25 caminhos (src 12, testes 13,
  6 novos nao rastreados). Relatorio criado. Proximo: ler diffs de cada arquivo alterado, ler todos os arquivos,
  tabela de inventario e achados.

## Inventario

(a preencher)

## Achados (checkpoint do run 3; versao final no fim do arquivo)

Vindos dos runs 1 e 2 (reconstruidos do diff e dos testes novos). Prova de red: copia em /tmp com o `src` do HEAD e os
testes atuais (`/tmp/u10b-red.sh`): os 10 testes novos de telemetry e os 4 de codemode (6 casos, 3 backends) falham
no HEAD e passam no disco.

| id | sev | arquivo | evidencia | fix | status |
|----|-----|---------|-----------|-----|--------|
| U10B-TEL-001 | medium | src/index.ts (SENSITIVE_OPERATIONAL_KEY_PATTERN) | `recordStructuredSpan` descartava `http.response.status_code`, `sandbox.exit_code` (atributos dos proprios builders) por conterem `code`; teste "keeps the numeric status and exit codes..." vermelho no HEAD | lookbehind `(?<!(?:status\|exit)[._-])code`; `code`, `tool.code`, `auth.code` seguem descartados | corrigido |
| U10B-TEL-002 | medium | src/index.ts `sanitizeOperationalLabel` | C1 (U+0080-009F, ex. CSI U+009B) passava; o corte em 256 podia partir um par substituto; teste vermelho no HEAD | itera por code point, remove DEL e C1 | corrigido |
| U10B-TEL-003 | low | src/index.ts `recordStructuredSpan` | `id`/`traceId`/`parentId` vazios apos sanitizacao viravam id vazio; teste vermelho | `sanitize(x ?? "") \|\| randomUUID()`; parentId vazio omitido | corrigido |
| U10B-TEL-004 | medium | src/render.ts `formatAttributes` | JSON escapa so C0: DEL e C1 em valores de atributo chegavam crus ao terminal (injecao de sequencia de controle); teste vermelho | `escaped(JSON.stringify(value))` | corrigido |
| U10B-TEL-005 | low | src/render.ts | atributo `undefined` renderizava `key=undefined`; teste vermelho | filtra `undefined` | corrigido |
| U10B-TEL-006 | medium | src/render.ts `renderTrace` | spans de um ciclo de pai (self-parent, a->b->a) sumiam da saida; teste vermelho | renderiza do span mais antigo do ciclo, com `Set` de renderizados | corrigido |
| U10B-TEL-007 | medium | src/otlp.ts `msToUnixNano` | truncava a ms inteiros; `StoredSpan` tem resolucao de microssegundo; teste vermelho | `Math.round(ms*1000)*1000n` | corrigido |
| U10B-TEL-008 | medium | src/otlp.ts `toAnyValue`, `buildNumberDataPoint` | inteiro fora da faixa segura virava `intValue: "1e+21"` (int64 invalido) e `asInt` idem; teste vermelho | `Number.isSafeInteger` decide int x double | corrigido |
| U10B-TEL-009 | medium | src/otlp.ts `buildHistogramDataPoint` | histograma sem `bucketCounts` exportava fronteiras com a contagem toda no bucket de overflow (distribuicao inventada); contagens nao finitas; teste vermelho | sem contagens por bucket que caibam em fronteiras finitas: um bucket `(-inf,+inf)`; contagem nao finita ou negativa vira "0" (`countString`) | corrigido |
| U10B-TEL-010 | low | src/memory.ts `findTraces` | `limit: 0` lancava TypeError (`last` indefinido); teste vermelho | `last` opcional, sem cursor | corrigido |
| U10B-TEL-011 | low | src/memory.ts, test/store-conformance.ts | tipagem estrita (baseline 7 erros): 6 `!` e `cursor` explicito `undefined`; sem cast novo: `InMemoryCarrier` exato, filtro por `endedMs`, controle de fluxo explicito, `...(cursor === undefined ? {} : { cursor })` | corrigido |
| U10B-TEL-012 | low | test/ | estrutura (baseline 1: 9 arquivos no diretorio): `propagation/` e `render/` (git mv) | corrigido |
| U10B-CM-001 | medium | src/declarations.ts `resolveSchemaRef` | `key in current` alcancava o prototipo: `#/__proto__`, `#/$defs/constructor/prototype` resolviam para membros de `Object.prototype`; teste vermelho | `Object.hasOwn` + `isJsonObject` (remove 7 casts) | corrigido |
| U10B-CM-002 | low | src/declarations.ts `objectType` | assinatura de indice multilinha nao era indentada; teste vermelho | membros como `{comment,text}`, indice indentado como propriedade | corrigido |
| U10B-CM-003 | medium | src/runtime/execution.ts | `timeoutMs` NaN ou -Infinity nao armava timer (execucao nunca terminava); > 2^31-1 disparava apos 1 ms; teste vermelho nos 3 backends | `timeoutError`: rejeita no construtor, `execute` e `start` | corrigido |
| U10B-CM-004 | high | src/runtime/remote.ts `serveCodemodeRemote` | `memoryLimitBytes` 0, NaN ou negativo no pedido (QuickJS le 0 como sem limite) anulava o limite do remoto; teste vermelho | so numero positivo conta como pedido | corrigido (ver U10B-CM-016 para Infinity) |
| U10B-CM-005 | low | execution.ts, host.ts, source.ts | tipagem estrita (baseline 12 erros): `Promise.withResolvers` no lugar de `resolveResult!`, spreads condicionais para `exactOptionalPropertyTypes`, `head` indefinido em `checkGlobals`, `lines[0]` | corrigido (ver U10B-CM-010 para `control: options`) |
| U10B-CM-006 | low | worker.ts, quickjs/vm.ts | mensagem de crash duplicada: `crashMessage` exportada de vm.ts | corrigido |
| U10B-CM-007 | low | src/ | estrutura (baseline 4): `runtime/quickjs/` (prelude-source, protocol, vm), `identifier.ts -> runtime/tool-identifier.ts`, `types.ts -> runtime/types.ts` | corrigido |
| U10B-CM-008 | low | test/sandbox.test.ts (887 linhas) | > 800: dividido em `test/sandbox/` (6 arquivos + `backends.ts`); verificado como movimento puro (multiconjunto de linhas: so 24 linhas de andaime diferem) e por paridade de nomes | corrigido |
| U10B-CM-009 | low | test/dist-closure, worker-lifetime | `!` e indice sem checagem trocados por checagem explicita | corrigido |

## Diario (continuacao)

- 2026-12-01 run3 passo 2: lidos src de telemetry (index, memory, otlp, render, metrics, noop, testing/*) e os diffs de
  telemetry. package.json de ambos os pacotes sem alteracao (exports intactos; tsconfig paths e vitest.base intactos).
  Paridade de nomes de teste (script /tmp/u10b-names.mjs, HEAD x disco): telemetry 0 perdidos, 10 adicionados;
  codemode 0 perdidos, 4 adicionados. Unicos modificadores: 3 `it.skipIf` de dist-closure.test.ts, presentes no HEAD
  (pulam sem `dist/`), nenhum skip introduzido pelas execucoes anteriores. fast-check resolve da raiz (4.11.0, fixado so
  em coding-agent): property tests permitidos. Proximo: diffs do codemode, leitura completa, medicoes, fixes.

- 2026-12-01 run3 passo 3: medicoes no disco (estado dos runs 1 e 2): tsc plano 0, tsc estrito 0, biome limpo (52 arquivos),
  structure 0, relative-imports ok; testes telemetry 8 arquivos/70 passed (cobertura: index 90% linhas, memory 99, otlp 100,
  render 100); codemode 12 arquivos+1 skipped/242 passed+3 skipped (skips = `it.skipIf` do dist-closure, sem `dist/`, ja
  no HEAD). Prova de red dos fixes dos runs 1-2 feita (ver Achados). Achados herdados: o plano 2026-11-27 nao cita
  nenhum arquivo de packages/telemetry nem packages/codemode (rg: 0). Proximo: confirmar suspeitas (cursor invalido,
  Infinity de memoria, profundidade de schema, parse de args no handleCall, `control: options`), corrigir, testes de
  propriedade (fast-check resolve da raiz), CHANGELOG do codemode, inventario final.
- 2026-12-01 run3 passo 4: telemetry: findTraces rejeita cursor invalido (TDD vermelho->verde, memory.ts parseCursor), testes de array de atributos e de propriedade (fast-check: renderTrace, parsers OTel, tempo OTLP, rotulo) -> 9 arquivos/77 passed, tsc/strict/biome limpos. Falta (telemetry): red-check final dos testes novos, CHANGELOG do cursor, inventario. Proximo: codemode (profundidade de schema, memoria 0<x<1, control snapshot, IDENTIFIER, protocol casts, doc do prelude, rename types.ts, CHANGELOG, propriedades).
- 2026-12-01 run3 passo 5: codemode editado: depth guard em declarations (MAX_SCHEMA_DEPTH 64), remote memoria >= 1, control snapshot (regressao do run anterior), IDENTIFIER unico, protocol sem casts, doc do prelude, git mv runtime/types.ts -> runtime/sandbox-api.ts, testes novos (vermelhos confirmados: profundidade, 0.5, snapshot) + propriedades. Falta: rodar suite codemode, CHANGELOG codemode/telemetry(cursor), red-check final, inventario final e relatorio completo.
