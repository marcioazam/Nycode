# Unidade 10D: `packages/schema` (lane L04)

Estado: EM ANDAMENTO. Este arquivo é o checkpoint: uma execução retomada começa pelo "Diário".

## Linha de base (antes de qualquer edição)

- `git status --porcelain packages/schema`: vazio.
- Testes (`vitest --run`, env limpo): 8 arquivos, 8764 passaram, 9 falhas esperadas, 2 pulados.
- Estrutura: 5 achados
  - `over-800-lines:packages/schema/test/coerce-typebox.test.ts:1329`
  - `over-7-code-files:packages/schema/src:12`
  - `over-7-code-files:packages/schema/src/formats/typebox:21`
  - `over-7-code-files:packages/schema/test:9`
  - `over-7-code-files:packages/schema/test/bench:10`
- `tsc` simples: 0 erros em `packages/schema`.
- `tsc` estrito: 83 erros (48 em `src`, 35 em `test`). Lista em `/tmp/l04-strict-before.txt` (não persistente).
- `fast-check`: não resolve a partir de `packages/schema`.

## Inventário

Preenchido conforme a leitura avança (coluna "lido").

| arquivo | linhas | lido | achados |
| --- | --- | --- | --- |
| (em preenchimento) | | | |

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
| --- | --- | --- | --- | --- | --- |
| U10D-001 | alta | `src/coerce.ts:401` | `key in value` lê o `__proto__` herdado quando o schema (JSON do modelo) nomeia `properties.__proto__`; o valor coagido é gravado em `out["__proto__"]` e troca o protótipo da cópia (poluição de protótipo). Teste vermelho em `test/coerce.test.ts` ("coerces only own properties"). | `Object.hasOwn(value, key)` | corrigido |
| U10D-002 | média | `src/resolver.ts:97` | `$ref: "#%zz"` faz `decodeURIComponent` lançar `URIError: URI malformed`, sem nomear a referência e fora do contrato "Unresolved $ref". Teste vermelho em `test/validator.test.ts`. | `decodeFragment` lança `Unresolved $ref <ref> (malformed percent-encoding)` | corrigido |
| U10D-003 | média | `src/checks.ts:513` | `uniqueItems` compara todos os pares: 300 000 primitivos distintos estouram 3 s (DoS por valor de entrada). Teste vermelho em `test/validator.test.ts`. | acima de 32 itens: Set para primitivos (NaN ignorado, pois `NaN !== NaN`), objetos par a par só entre objetos; teste de equivalência com arrays curtos | corrigido |

## TDD

Vermelho (testes escritos pela execução anterior, conferidos nesta: cada um falha pelo motivo pretendido):

```
FAIL test/coerce.test.ts > pass 3: primitive coercion by type > coerces only own properties: a property the schema names but the value only inherits is not read
AssertionError: expected {} to be {} // Object.is equality
FAIL test/validator.test.ts > options > names the reference whose fragment has malformed percent-encoding
AssertionError: expected [Function] to throw error including 'Unresolved $ref #%zz (malformed perce…' but got 'URI malformed'
FAIL test/validator.test.ts > uniqueItems > checks a long array of distinct primitives without comparing every pair
Error: Test timed out in 3000ms.
Test Files  2 failed (2)   Tests  3 failed | 110 passed (113)
```

Verde: `Test Files  2 passed (2)   Tests  113 passed (113)`.

## Estrutura

## Mapa de renomeações

## Tipagem estrita

## Testes

## Achados herdados

| id | marca no plano | veredito | evidência |
| --- | --- | --- | --- |

## Ripples fora do escopo

## Candidatos a teste de propriedade

## O que não foi feito e por quê

## Diário

- 2026-12-01 09:58 linha de base medida (acima). Nenhum arquivo editado. Próximo: ler `src/` inteiro.
- 2026-12-01 10:05 lidos por inteiro: `src/index.ts`, `types.ts`, `shared.ts`, `validator.ts`, `typebox-static.ts`, `annotations.ts`, `builders.ts`, `checks.ts`, `compiler.ts`, `resolver.ts`, `explain.ts`. Nenhuma edição ainda. Próximo: `src/coerce.ts`, `src/formats/**`, depois `test/**`.
- 2026-12-01 10:12 lidos por inteiro: `src/coerce.ts`, `src/formats/index.ts` e os 30 arquivos de `src/formats/typebox/**` (cabeçalho MIT de 27 linhas idêntico em todos, md5 `26a27fc8`). Suspeitas anotadas para confirmar por teste: (a) `coerce.ts:401` usa `key in value` (herdado) em vez de `Object.hasOwn`; (b) ReDoS nos regex de formato (sondagem de tempo); (c) exports mortos em `idna/pattern/pattern.ts`. Nenhuma edição ainda. Próximo: ler `test/**`.
- 2026-12-01 10:25 lidos por inteiro todos os arquivos de `test/**` (9 de teste + 10 de bench). Leitura completa: 63/63 arquivos de código. Nenhuma edição ainda. Próximo: rg de ripples dos caminhos a mover, depois TDD dos bugs, depois lote de `git mv`.
- 2026-12-01 (retomada) execução anterior morreu após escrever 3 testes vermelhos em `test/coerce.test.ts` e `test/validator.test.ts`. Conferidos e corrigidos U10D-001..003 (verde 113/113 nos 2 arquivos). Scripts em `~/.local/state/nycode-epic/l04/` (run-tests.sh, strict.sh, strict-before.txt com 83 erros). Próximo: suspeitas (b) ReDoS e (c) exports mortos, depois estrutura.
- 2026-12-01 (retomada) suspeita (b) ReDoS falsificada: sonda `~/.local/state/nycode-epic/l04/redos-probe.ts` (21 formatos x 11 prefixos x 25 corpos repetidos até 20 000 chars x 9 finais) pior caso 11 ms (`regex`); nenhum quadrático. Suspeita (c) confirmada: 6 regex sem uso em `idna/pattern/pattern.ts` (U10D-004), removidas.
- 2026-12-01 (retomada) lote de movimentos concluído (tsc simples 0, biome limpo, estrutura 0 achados, testes 10 arquivos 8768 ok + 9 falhas esperadas + 2 pulados): `src/formats/typebox/**` -> `src/formats/{date-time,hostname,uri,json-pointer}/` + raiz; wrappers `typebox/hostname.ts`, `typebox/idn_hostname.ts`, `idna/index.ts` apagados (U10D-005); `src/{compiler,checks,annotations,resolver,shared}.ts` -> `src/compile/`; `src/{builders,typebox-static}.ts` -> `src/builders/`; `test/coerce-typebox.test.ts` dividido em `test/coerce/typebox-{numeric,literal,structure}.test.ts` + `typebox-convert.ts`; bench em `test/bench/measurements/`. Próximo: tipagem estrita (83 erros), paridade de nomes de teste, achados herdados, inventário.
