# Auditoria SOTA de `packages/telemetry` (2026-12-09)

Pedido do dono: `/soteiros packages/telemetry rodar em todas pasta`, isto é, auditar todas as pastas do pacote (`src/`,
`src/testing/`, `test/`, `test/render/`, `test/propagation/`, os manifests e as docs) e transformar o que tem certeza de
pelo menos 90%. A auditoria leu `origin/main` `2e2649f4e`. As 4 lanes de revisão em Gemini (segurança, confiabilidade,
testes, código) falharam por cota da conta, então toda a análise saiu da sessão principal, com cada achado relido no
código. O plano aprovado ficou em `~/.nycode/agent/plans/2026-12-09-01a25c9f.md`. Esse arquivo é da sessão e o próximo
plano o regrava, então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/telemetry-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da
auditoria.

## Progresso

- [x] 1. Worktree, base e revisão T3
- [x] 2. Status Unset no toOtlpTraces
- [x] 3. Escape de bidi e LS/PS no renderTrace
- [x] 4. Timeout no teste de propagação
- [x] 5. README, CHANGELOG e registro
- [x] 6. Revisão de código e doces
- [x] 7. Gate único no worktree
- [x] 8. Commits C1 a C4 e affects
- [x] 9. Revisão do plano executado
- [ ] 10. C5, gate do head e PR sem merge
- [ ] 11. Captura, memória e relatório

As tarefas 10 e 11 terminam depois do commit deste registro (C5, corrigido pelo C6). O corpo do PR traz o `local.sh` do
head, e o relatório final traz o PR, o AC8 e a passada final do `plan-reviewer`.

## Achados

Mais graves primeiro. [T] foi transformado neste trabalho, [R] fica só no relatório. As âncoras são do `origin/main`
`2e2649f4e`. Resultado: 4 FINDING, todos baixos (3 [T] e 1 [R]), mais as 16 notas de Não feito. Nada crítico, alto ou
médio.

- Segurança
  - FINDING: packages/telemetry/src/render.ts:5 - `renderTrace` escapa C0, DEL e C1, mas deixa crus os 12 Bidi_Control
    e U+2028/U+2029, então um nome, id ou atributo vindo de outro processo (um carrier) pode reordenar ou quebrar a
    linha exibida; target: escapar todo Bidi_Control (PropList-18.0.0; CVE-2021-42574) e as quebras obrigatórias LS e
    PS (UAX #14 revisão 57), 2026-12-09.
    - Baixo. O próprio comentário de `render.ts:3-4` prometia que nada chegava cru a um terminal ou a um visualizador.
      [T], tarefa 3 (⚠ D3).
- Dados e contratos
  - FINDING: packages/telemetry/src/otlp.ts:170 - um span sem `status` sai como Ok (`code: 1`); target: Unset
    (`code: 0`): "when Status isn't set, it means span's status code is unset" (trace.proto v1.12.0) e
    "Instrumentation Libraries SHOULD leave the status code as Unset unless there is an error" (Trace API v1.63.0),
    2026-12-09.
    - Baixo. Sem efeito no repo (A2, A3), mas breaking para consumidor externo. [T], tarefa 2 (⚠ D2).
  - FINDING: packages/telemetry/src/otlp.ts:96 - um percent-encoding inválido em `OTEL_RESOURCE_ATTRIBUTES` mantém o
    valor cru e não reporta erro; target: "the entire environment variable value SHOULD be discarded and an error
    SHOULD be reported" (Resource SDK spec v1.63.0), 2026-12-09.
    - Baixo. [R] (D4, ver Não feito).
- Erros e testes
  - FINDING: packages/telemetry/test/propagation/propagation.test.ts:21 - `execFileSync` roda sem `timeout`, então um
    filho travado bloqueia a execução do vitest até sair, porque código síncrono não é interrompido; target: espera
    limitada pela opção `timeout` (nodejs.org/api/child_process.html, docs v26: a opção tem "Default: `undefined`" e o
    método "will not return until the child process has fully closed"), 2026-12-09.
    - Baixo, só teste. [T], tarefa 4 (D13).

## Feito

| Tarefa | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 2. Status Unset | `toOtlpTraces` escrevia um span sem `status` como Ok (`{ code: 1 }`, `otlp.ts:170`) | escreve `{ code: 0 }` (Unset), o padrão do OTLP; um `status` recebido sai igual | `it("writes a span without a status as Unset, the OTLP default")` em `otlp.test.ts`: na base, 1 vermelho de 9 por asserção (`expected [ { code: 1 }, { code: 1 } ] to deeply equal [ { code: +0 }, { code: 1 } ]`, `/tmp/sot-tel/f-status-red.log`). Depois, 9 de 9 (`f-status-green.log`) |
| 3. Escape de bidi e LS/PS | `renderTrace` escapava C0, DEL e C1, e deixava crus os 12 Bidi_Control (U+061C, U+200E, U+200F, U+202A a U+202E, U+2066 a U+2069) e U+2028/U+2029 (`render.ts:5`) | o regex `CONTROL` inclui os 14; cada um sai como `\u` mais 4 dígitos hex minúsculos. Letras RTL continuam cruas. Os comentários de `render.ts` e o `RAW_CONTROL` da propriedade citam os novos caracteres | `it("escapes bidi controls and line separators but not right-to-left letters")` em `render.test.ts`: na base, 1 vermelho de 18 por asserção (`expected 'name\u061c\u200e…' not to match /[\u061c…/`, `/tmp/sot-tel/f-bidi-red.log`); a propriedade com o `RAW_CONTROL` novo passou na base nessa rodada, porque a entrada é aleatória. Depois, 18 de 18 (`f-bidi-green.log`). Nenhum caractere bidi cru no fonte (`rg` pelos 14 em `src` e `test`, saída 1) |
| 4. Timeout na propagação | o `execFileSync` do primeiro teste de `propagation.test.ts` rodava sem `timeout`, então um filho travado bloqueava a execução do vitest até o filho sair | `{ encoding: "utf8", timeout: 10_000 }`, com o comentário do plano acima (D13). Um filho travado morre em 10 s e o teste reprova com `ETIMEDOUT` | só teste, sem vermelho por asserção: o mecanismo foi provado por sonda fora do repo. A sonda com `timeout: 1000` imprime `ETIMEDOUT` em 1004 ms (`/tmp/sot-tel/hang-probe.log`), e o controle sem `timeout` trava até o `timeout 5` matar (`EXIT=124`, `hang-control.log`). Depois, 6 de 6 em `propagation.test.ts` (`f-timeout-green.log`) |
| 6. Correções da revisão | os JSDoc de `formatAttributes` e `renderTrace` e o comentário do `RAW_CONTROL` falavam só em "line separators"; o `it` de bidi deixava o `spanId` do link como `"s"` | os três textos dizem "line and paragraph separators", como o comentário do `CONTROL`, o README e o CHANGELOG; o `it` de bidi põe os 14 caracteres também no `spanId` e afirma `` → link trace trace${shown} span span${shown} `` | sem vermelho novo: o escape do `spanId` já valia no código (`render.ts:74`), e a mudança só deixa o teste mais forte. 18 de 18 em `render.test.ts` e `render-properties.test.ts` (`f-review-fix-green.log`) |

## Não feito

As âncoras `arquivo:linha` desta seção são do `origin/main` `2e2649f4e`.

### Achado só de relatório

- F-decode (`otlp.ts:96`, ver Achados) fica como está (D4). A spec de Resource pede descartar o valor inteiro e
  reportar o erro. O SDK Go (`sdk/resource/env.go`) guarda o valor cru e reporta por `otel.Handle`; o SDK JS
  (`EnvDetector`, depreciado) descarta tudo e loga em debug. O nosso guarda o cru, como o Go, mas não reporta: mudar
  exige um canal de erro que o pacote não tem, e `otlp.test.ts:22` fixa o comportamento leniente.

### Notas (sem alvo com fonte, ou com custo maior que o ganho)

- N1 `otlp.ts:262,270`: a temporalidade é delta também no upDownCounter. A preferência delta do exporter manda
  UpDownCounter para cumulativo, mas isso é configuração de SDK, não regra do formato.
- N2 `otlp.ts:73`: NaN e Infinity viram `stringValue`. O JSON do proto3 aceitaria `doubleValue: "NaN"`, mas a troca
  muda o tipo, e `otlp.test.ts:87-88` fixa o atual.
- N3 `otlp.ts:148-150,312-313`: os ids passam sem validação de hex. O coding-agent gera hex, e `recordStructuredSpan`
  gera UUID (`index.ts:765-766`).
- N4 `otlp.ts:66-68`: `countString` de uma contagem de 1e21 ou mais sai em notação exponencial. Esse valor já passa do
  limite de 64 bits.
- N5 `otlp.ts:209`: o `sum` do histograma é escrito mesmo com medidas negativas. Antes de agir, conferir o comentário de
  `HistogramDataPoint.sum` no metrics.proto v1.12.0, que não foi relido nesta auditoria.
- N6 `index.ts:478-479`: a redação usa denylist de nomes de chave.
- N7 `index.ts:511-608`: os atributos `retry.*`, `skill.*` e `sandbox.*` não têm prefixo da aplicação. A convenção de
  nomes do semconv pede prefixo próprio, mas renomear quebra os consumidores.
- N8 `index.ts:689`: `shift()` num buffer que aceita `maxSpans: Infinity`, sem medição.
- N9 `memory.ts:143-151`: o store em memória não tem limite. É um adaptador de referência e de teste.
- N10 `index.ts`: contratos, DSL de schema e helpers operacionais (linhas 475 a 778) no mesmo arquivo de 778 linhas. A
  divisão fica para depois do PR #556, que edita as linhas 510 a 700 (D5).
- N11 `package.json`: sem `sideEffects` e sem condição `default`. O mcp e o schema têm `sideEffects: false`.
- N12: sem `vitest.config.ts` e sem configuração de cobertura, ao contrário dos 9 pacotes irmãos. A asserção de
  `__proto__` em `render-properties.test.ts:57` quase não afirma nada.
- N13 `testing/conformance.ts:34-41`: `rejectsWithSameValue` faz à mão o que `assert.rejects` já faz.
- N14 `memory.ts:110-111,126`: comentários sobre o Chord, que o PR #556 corrige.
- N15 `memory.ts:159,167`: `parseCursor` lança `Error` genérico, e o chamador não consegue distinguir o erro.
- N16: currency do repo inteiro (D6): vitest 4.1.12 → 5.1.2 (major), Biome 2.3.15 → 2.6.10 e `engines >=22.19.0`.

## Scorecard (depois das mudanças)

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | SOTA no pacote | nenhuma dependência de runtime, e as devDependencies estão em dia na linha usada; o drift do repo está em N16 (D6) |
| Arquitetura | lacuna menor | N10, para depois do #556 (D5) |
| Linguagem | SOTA | strict, sintaxe apagável, ES2024, sem `any` (só o literal `kind: "any"`) |
| Erros e confiabilidade | lacuna menor | o filho sem limite de tempo foi fechado (tarefa 4); ficam F-decode [R] e N15 |
| Segurança | lacuna menor | bidi, LS e PS agora saem escapados (tarefa 3); fica N6 |
| Dados e contratos | lacuna menor | status ausente agora é Unset (tarefa 2); ficam F-decode [R] e N1 a N5 |
| Desempenho | não avaliado | nada foi medido; candidatos N8 e N9 |
| Observabilidade | lacuna menor | N7; F-decode não reporta o erro |
| Testes | lacuna menor | vermelho por asserção nas tarefas 2 e 3 e sonda do mecanismo na 4; N12; a cobertura por arquivo está na tarefa 7 |
| Entrega e supply chain | não avaliado no pacote | CI, SLSA e proveniência são do repo, fora do escopo de um pacote |
| Docs | sem lacuna conhecida, com ressalva | README e CHANGELOG descrevem o Unset e os escapes (tarefa 5); N14 fica para o #556 |
| Web UI e container | não se aplica | o pacote não tem |

## Matriz de caminhos

| Caminho | `.` (contratos, no-op, memória, métricas, spans operacionais) | `./render` (`renderTrace`, OTLP, parsers de env) | `./testing` (conformidade) |
|:-|:-|:-|:-|
| sucesso | `telemetry.test.ts`, `store.test.ts`, `metrics.test.ts` | `render.test.ts`, `otlp.test.ts` | `conformance.test.ts`, `store-conformance.ts` |
| vazio ou limite | `findTraces({ limit: 0 })` devolve página vazia | entrada vazia vira string vazia; tempos em µs; inteiros fora do intervalo seguro | não se aplica |
| entrada inválida | cursor que ele não emitiu é rejeitado; entradas tipadas são confiáveis por contrato (CHANGELOG 1.4.0) | env malformado nunca lança (propriedade); decode leniente (F-decode) | não se aplica |
| entrada hostil | rótulos operacionais sem C1 e sem surrogate cortado (propriedade) | C0, DEL, C1, bidi, LS e PS escapados (tarefa 3) | não se aplica |
| padrão ausente | id vazio depois da sanitização ganha id gerado | status ausente vira Unset (tarefa 2) | não se aplica |
| processo externo e tempo | carrier entre processos (`propagation.test.ts:15`), com o filho limitado a 10 s (tarefa 4) | não se aplica | não se aplica |
| concorrência | pais remotos cruzados ficam isolados (`propagation.test.ts:33`) | funções puras | não se aplica |
| recursos | buffer e store sem limite (N8, N9) | árvore profunda sem recursão (`render.test.ts:135`) | não se aplica |

## Inventário e currency (acesso em 2026-12-09)

- Pacote `@nycode/telemetry` 2.1.0:
  - `src/`: `index.ts` 778 linhas, `memory.ts` 528, `otlp.ts` 320, `metrics.ts` 146, `render.ts` 91 e `noop.ts` 37;
  - `src/testing/`: `conformance.ts` 386, `types.ts` 21 e `index.ts` 6;
  - testes: em `test/`, 5 `.test.ts` e `store-conformance.ts`; 3 em `test/render/` e 2 em `test/propagation/`;
  - property tests: 5 `fc.assert`, 4 em `render-properties.test.ts` e 1 em `operational-spans.test.ts`;
  - entrypoints `.`, `./render` e `./testing`, com as condições `source`, `types` e `import`;
  - nenhuma dependência de runtime. devDependencies: `@types/node` 22.20.7, `fast-check` 4.11.0 e `vitest` 4.1.12.
- Em dia: TypeScript 7.0.2 (o último no registry), fast-check 4.11.0 e `@types/node` 22.20.7 (o último 22.x).
- Do repo, fora do escopo: vitest 5.1.2 é major; Biome está em 2.6.10; Node 26 é o LTS ativo desde 2026-10-28, e o 22
  fica em manutenção até 2027-04-30 (`github.com/nodejs/Release`, `schedule.json`), então `engines >=22.19.0` ainda é
  suportado.
- Consumidores no `origin/main`:
  - `toOtlpTraces`: `packages/coding-agent/src/extensions/diagnostics/observability/otlp-export.ts:102`, mais o
    re-export em `packages/ai/src/index.ts:40`. O `toSpanInput` (`otlp-export.ts:96`) sempre passa `status`;
  - `renderTrace`: `apps/p2` (`plugins/telemetry/tool.ts`, `scripts/traces.ts`, `src/api/v1/worker.ts`) e testes e
    exemplos de `packages/chord`. O PR #556 remove os dois;
  - `InMemoryTelemetryContext`: só testes e bench de `apps/p3` e `apps/p4`.

## Pesquisa (2026-12-09)

| Fonte | O que sustenta |
|:-|:-|
| `raw.githubusercontent.com/open-telemetry/opentelemetry-proto/v1.12.0/opentelemetry/proto/trace/v1/trace.proto` | "Semantically when Status isn't set, it means span's status code is unset, i.e. assume STATUS_CODE_UNSET (code = 0)"; `STATUS_CODE_UNSET = 0; // The default status.` |
| `raw.githubusercontent.com/open-telemetry/opentelemetry-specification/v1.63.0/specification/trace/api.md` | "Unset - The default status"; "Instrumentation Libraries SHOULD leave the status code as Unset unless there is an error"; o Ok é de quem desenvolve a aplicação ou opera |
| `unicode.org/Public/18.0.0/ucd/PropList.txt` (2026-08-07) | Bidi_Control = U+061C, U+200E..U+200F, U+202A..U+202E, U+2066..U+2069, 12 no total |
| `cveawg.mitre.org/api/cve/CVE-2021-42574` (publicado em 2021-11-01) | "It permits the visual reordering of characters via control sequences" (Trojan Source) |
| `unicode.org/reports/tr14/` (UAX #14, revisão 57, Unicode 18.0) | classe BK (quebra obrigatória): U+2028 ("The text after the LINE SEPARATOR starts at the beginning of the line") e U+2029 |
| `nodejs.org/api/child_process.html` (docs v26) | `execFileSync`: `timeout` "Default: `undefined`"; "the method will not return until the child process has fully closed" |
| `node_modules/@vitest/runner/dist/chunk-artifact.js:2288-2293` (vitest 4.1.12) | um teste que passou do timeout reprova mesmo depois de um bloqueio síncrono (issue vitest #2920) |
| Resource SDK spec v1.63.0; SDK Go `sdk/resource/env.go`; SDK JS `EnvDetector` | a política de decode da D4 |

## Verificação

### Tarefa 1

- MAIN antes: `/tmp/sot-tel/main-before.txt` (HEAD `5845b49b6` e 218 linhas de `status --porcelain`), gravado às 18:52.
- `git fetch origin`: `origin/main` continua `2e2649f4e`, então o diff da base contra o plano não foi preciso.
- Worktree criado em `~/source/nycode-soteiros-telemetry`; `TMPDIR=/tmp npm ci --ignore-scripts` saiu 0.
- Revisão T3: bloqueada. A tentativa das 18:50 falhou com "Antigravity quota exceeded for gemini-4-carbon-high. Resets
  at 2026-12-09T23:03:34.166Z" (20:03 em Brasília). Pelo plano (A1), as tarefas 2 a 5 seguem na sessão principal, e a
  tarefa 8 (commits) só começa depois da revisão, tentada de novo depois das 20:03.

As tarefas 2 a 4 rodaram o vitest só nos arquivos da tarefa, a partir de `packages/telemetry`, com
`TMPDIR=/tmp node ../../node_modules/vitest/dist/cli.js --run <arquivos>`, e o Biome da raiz do WT com
`npx biome check --write <arquivos>`. Os logs ficam em `/tmp/sot-tel/`.

### Tarefa 2

- Vermelho, com o teste novo e sem a correção: `--run test/render/otlp.test.ts` sai 1, com 1 falha e 8 aprovados de 9.
  Só o `it` novo falha, por asserção: `expected [ { code: 1 }, { code: 1 } ] to deeply equal [ { code: +0 }, { code:
  1 } ]` (`f-status-red.log`).
- Verde, com `otlp.ts:170` em `{ code: 0 }`: sai 0, com 9 de 9 (`f-status-green.log`). O teste de `otlp.test.ts:80`, que
  passa `{ code: 2 }`, continua verde (AC1).
- Biome nos 2 arquivos: "No fixes applied".

### Tarefa 3

- Vermelho, com os testes novos e sem a correção:
  `--run test/render/render.test.ts test/render/render-properties.test.ts`
  sai 1, com 1 falha e 17 aprovados de 18. Só o `it` novo falha, por asserção (`not to match`). A propriedade com o
  `RAW_CONTROL` novo passou nessa rodada, porque a entrada é aleatória (`f-bidi-red.log`).
- Verde, com o `CONTROL` novo: sai 0, com 18 de 18 (`f-bidi-green.log`).
- Biome nos 3 arquivos: quebrou a const `shown` do teste em 2 linhas ("Fixed 1 file").
- `rg` pelos 14 caracteres crus em `packages/telemetry/src` e `packages/telemetry/test`: saída 1, nenhum. O vitest
  imprime o U+061C cru na mensagem do vermelho; o registro o escreve como `\u061c`.
- A única linha acima de 120 colunas nos arquivos tocados é o template do `lines.push` do span em `render.ts` (131
  colunas), que vem da base e não mudou.

### Tarefa 4

- Sonda `/tmp/sot-tel/hang-probe.mjs`, fora do repo: o `execFileSync` com `timeout: 1000` num filho que dorme 20 s
  imprime `ETIMEDOUT` em 1004 ms (`hang-probe.log`). É o verde do mecanismo.
- Controle sem `timeout`: `timeout 5 node -e '…execFileSync(process.execPath, ["-e", "setTimeout(() => {}, 20000)"])'`
  dá `EXIT=124` (`hang-control.log`): o pai fica bloqueado até o `timeout` matá-lo. É o vermelho do mecanismo.
- Verde, com `{ encoding: "utf8", timeout: 10_000 }`: `--run test/propagation/propagation.test.ts` sai 0, com 6 de 6
  (`f-timeout-green.log`). Biome: "No fixes applied".

### Tarefa 5

- README `:308` e `:312` e o `## [Unreleased]` do CHANGELOG (`### Breaking Changes` e `### Fixed`, antes vazio) com os
  textos do plano.
- `git diff --stat origin/main` lista os 8 arquivos das tarefas 2 a 5 (73 inserções e 13 remoções), e
  `git status --porcelain` mostra eles e o registro.
- `rg` pelos 14 caracteres crus no README, no CHANGELOG e neste registro: achou um U+061C cru, que veio colado da
  mensagem do vitest para a linha da tarefa 3 em Feito; trocado por `\u061c`.
- markdownlint-cli2 0.24.1, do pacote fixado em `scripts/ci/markdownlint/`, com `scripts/ci/markdownlint.jsonc`, neste
  registro e no README: exit 0. Controle negativo: um arquivo com `#bad heading` dá MD018 e exit 1. O CHANGELOG fica
  fora pelo `ignores` da config.

### Tarefa 6

- `doces.py --base origin/main --repo <WT>`: `verdict: DOCE (no findings) vs origin/main`, exit 0
  (`/tmp/sot-tel/doces.log`). O analisador é heurístico: DOCE quer dizer que nenhum padrão conhecido casou.
- Revisão de código (`code-reviewer`, gemini-4-carbon, esforço high, contexto limpo, 20:04): `VERDICT: approve`, sem
  achado alto ou médio. Ele rodou os 9 arquivos de teste do pacote (79 testes), o Biome só leitura nos 6 arquivos TS e
  `tsc -p packages/telemetry/tsconfig.build.json --noEmit`, todos limpos, e conferiu os consumidores (`otlp-export.ts`,
  `packages/ai/src/index.ts`, `apps/p2` e `packages/chord`).
  - L1 (baixo, aplicado): os JSDoc de `formatAttributes` e `renderTrace` e o comentário do `RAW_CONTROL` falavam só em
    "line separators". Agora seguem o texto da tarefa 3 ("line and paragraph separators").
  - L2 (baixo, aplicado): o `it` de bidi passa a pôr os 14 caracteres também no `spanId` do link (ver Feito, linha 6).
  - Depois das duas: 18 de 18 (`f-review-fix-green.log`), Biome sem correção e nenhum dos 14 caracteres cru (`rg`
    saída 1).
- Revisão T3 do plano (`security-reviewer`, gemini-4-carbon, high), feita aqui porque a cota só voltou às 20:03 (A1):
  - a 1ª tentativa, com o cwd padrão no checkout principal, foi negada (ver Surpresas). A 2ª, com cwd no WT e o plano
    copiado para `node_modules/.sot-tel/plan.md`, rodou;
  - veredito `blocking`, só sobre as tarefas 7 a 11. Sobre o diff, nenhum defeito nem caminho explorável, com
    `render.ts` e `otlp.ts` em 100% de linhas;
  - a sessão principal conferiu cada achado e os aplicou como edição do plano (D15 a D22):
    - H1 (alto): `check-leaks.sh --staged` neste registro saía 1, com 2 identificadores pessoais no caminho do WT
      (linhas da Tarefa 1 e da D11). Trocados por `~/source/...` (D15);
    - H2 (alto): os subagentes Antigravity criam `skills/` na raiz do cwd, o que sujaria o status da tarefa 8, a
      estrutura da 7 e o gate da 10 (D16);
    - M3 (médio): a tarefa 9 cobrava AC4 a AC6 antes de a tarefa 10 produzir o registro, o `local.sh` e o PR (D17);
    - M4 (médio): o `AI_AGENT=nycode` esconde da cobertura em texto o arquivo com 100% (D18);
    - M5 (médio): o `npm run build` da raiz busca catálogos de modelos na rede e pode reescrever arquivos versionados do
      `packages/ai` (D19);
    - M6 (médio): a memória da tarefa 11 é a do harness, não o `docs/MEMORY.md`, e faltava a chamada do `capture.py`
      (D20);
    - L7 (baixo): os caminhos dos commits não tinham o prefixo `packages/telemetry/`, e o `check-leaks.sh` lê a
      partir da raiz do repo (D21).
- Depois das correções: `doces.py` de novo dá `DOCE (no findings)`, exit 0 (`doces-2.log`);
  `check-leaks.sh --staged` neste registro dá exit 0, com gitleaks, trufflehog e identificadores limpos; e o
  markdownlint-cli2 0.24.1 com a config do repo dá exit 0. Controle negativo: uma cópia do registro com `#bad heading`
  no fim dá MD018 só nessa linha, exit 1.

### Tarefa 7

- O `gate-runner` (gemini-4-neon, esforço high, cwd no WT) rodou `node_modules/.sot-tel/gate.sh` uma vez, a partir das
  20:37:59, no HEAD `2e2649f4e`, com os 8 arquivos alterados e este registro. A ferramenta de bash dele tem teto de
  600 s, apesar do pedido de 1800 s, e cortou o script uns 10 s depois de começar o `npm --prefix apps/p2 run check`,
  durante o `tsc --noEmit`. A sessão principal rodou só esse check e o último retrato da árvore (`gate-rest.sh`), sem
  repetir nenhum outro. Logs em `/tmp/sot-tel/gate/`.

| Check | Saída | Tempo | Resultado |
|:-|:-|:-|:-|
| `npm run build` | 0 | 19 s | nenhum arquivo versionado reescrito: o status não ganhou caminho e o hash do diff não mudou (a D19 não precisou agir) |
| `npm run check` | 0 | 68 s | Biome: "Checked 5616 files in 14s. No fixes applied."; nenhum erro, aviso ou info |
| `TMPDIR=/tmp ./test.sh` | 0 | 501 s | nenhuma falha. telemetry: 9 de 9 arquivos e 79 de 79 testes; coding-agent: 14444 aprovados e 56 pulados; ai: 2565 e 892; schema: 8772, 9 falhas esperadas e 2 pulados; chord: 5590 e 86; durable, env, mcp, codemode, agent, evals, tui e `test:scripts` verdes |
| cobertura v8 do telemetry, com `AI_AGENT=` (D18) | 0 | menos de 1 s | `render.ts`: 100% de linhas, comandos, ramos e funções. `otlp.ts`: 100% de linhas e de funções, 97,72% de comandos e 87,25% de ramos. As linhas alteradas estão cobertas (D14) |
| `structure_changed.py` sobre os alterados, sem `skills/` (D16) | 0 | 1 s | "9 changed files, 0 problems" |
| `npm --prefix apps/p2 run check` | 0 | 33 s | Biome do p2 sem correção e `tsc --noEmit` limpo; rodado pela sessão principal |

- Os pulados vêm da base e do `./test.sh`, que roda sem variáveis de ambiente; nenhum é do telemetry:
  - ai: testes ao vivo com `skipIf(!<token ou chave de API>)` em 35 arquivos (Copilot, Anthropic, Codex, OpenAI, Qwen,
    Bedrock e outros);
  - schema: os 2 `it.skip` de `test/coerce/typebox-literal.test.ts` (linhas 47 e 339);
  - coding-agent: 56, o mesmo número dos gates do mcp e do codemode na mesma base;
  - chord, durable e env: Chromium ausente, Node 26, macOS, Windows, host SSH externo e o `node:sqlite` sem
    `setAuthorizer` no Node 24.22.3, como o gate-runner apontou arquivo por arquivo.
- Retratos da árvore (`status-*.log`): antes, depois do build, depois do check e no fim, o status só tem os 8 arquivos e
  este registro; no fim, também o `skills/` do subagente (D16), removido em seguida. O hash do diff rastreado foi
  `8de039bffe1dc66f` nos quatro.
- O `src/testing/index.ts` e o `types.ts` aparecem com 0% na cobertura porque só têm re-exports e tipos, sem comando
  executável; nenhum dos dois mudou.

### Tarefa 8

- O `git-delivery` (gemini-4-neon, esforço high, cwd no WT) fez os 4 commits locais da D10. Antes de cada um,
  `check-leaks.sh --staged` nos caminhos deu identificadores limpos; o `git-deliver commit` pôs no índice só esses
  caminhos, o gitleaks deu "no leaks found" nos 4 e os hooks rodaram:
  - C1 `9b7c675ee` `fix(telemetry)!: write a span without status as Unset`;
  - C2 `c219c5922` `fix(telemetry): escape bidi controls and line separators in renderTrace`;
  - C3 `01d994753` `fix(telemetry): time out the propagation test's child process`;
  - C4 `1e7fedab7` `docs(telemetry): document the Unset default and the bidi escapes`.
- `git diff --stat origin/main..HEAD`: 8 arquivos, 74 inserções e 13 remoções (uma a mais que na tarefa 5, pela linha
  do JSDoc da L1). O hash do diff commitado, `8de039bffe1dc66f`, é o mesmo do gate da tarefa 7: o gate rodou sobre o
  conteúdo exato dos commits.
- `python3 bench/run.py affects --base origin/main --head HEAD`: `functional`, exit 0 (`/tmp/sot-tel/gate/affects.log`).
  `src/otlp.ts` e `src/render.ts` contam como fonte de pacote; README e CHANGELOG, como docs; os 4 testes, como teste.
  Pela D9, sem rodada de bench-pr e sem waiver: o veredito vai para o corpo do PR, e o merge fica com o dono.
- Depois: o status só tem este registro; o `skills/` do subagente foi removido (D16).

### Tarefa 9

- Vermelho independente na base, na sessão principal (D22): um worktree destacado de `origin/main` `2e2649f4e` em
  `/tmp/sot-tel/verify-wt`, com o `node_modules` do WT por link simbólico e os 3 arquivos de `test/render` copiados do
  WT. `--run test/render` sai 1: 2 falhas e 25 aprovados de 27, em 2 de 3 arquivos (`/tmp/sot-tel/verify-red.log`).
  - Só os 2 `it` novos falham, os dois por `AssertionError`: o do Unset (`expected [ { code: 1 }, { code: 1 } ] to
    deeply equal [ { code: +0 }, { code: 1 } ]`) e o de bidi (`not to match`).
  - A propriedade com o `RAW_CONTROL` novo passou na base nesta rodada também, porque a entrada é aleatória.
- Limpeza: o link removido com `rm`, depois `git worktree remove --force`. O `git worktree list` do checkout principal
  não tem `verify-wt`, e a pasta não existe mais.
- AC8 até aqui (`node_modules/.sot-tel/logs/ac8-check.log`): o HEAD de MAIN continua `5845b49b6`. O status continua
  com 218 linhas, e o `comm` com `LC_ALL=C` não acha linha nova nem sumida; nenhuma sob `packages/telemetry/` ou
  `docs/audits/`.
- `plan-reviewer` (gemini-4-carbon, esforço high, cwd no WT), no escopo da D17:
  - rodou verdes `otlp.test.ts`, `render.test.ts`, `render-properties.test.ts` e `propagation.test.ts`: 4 de 4
    arquivos e 33 de 33 testes;
  - conferiu o mapa de commits da D10, os logs vermelhos (só os `it` novos, por asserção), o diff dos testes (nenhuma
    asserção afrouxada) e o hash `8de039bffe1dc66f`;
  - deu AC1, AC2, AC3 e AC5 atendidos. Deu atendidas a metade do AC4 sobre README e CHANGELOG, a metade do AC6 sobre o
    `affects` e o AC8 até aqui. O resto ficou adiado: tarefas 10 e 11, C5, `local.sh`, AC7 e AC9;
  - nenhum achado (0 alto, 0 médio, 0 baixo), `PLAN_REVIEW: complete`.
- Depois: o `skills/` do subagente foi removido (D16), e o status do WT só tem este registro.

### Tarefa 10

- O registro passou por `check-leaks.sh --staged` (saída 0, com gitleaks, trufflehog e identificadores limpos), pelo
  markdownlint-cli2 0.24.1 com a config do repo (saída 0) e por um `rg` sem caractere bidi cru, caminho com a home ou
  nome do usuário.
- O `git-delivery` (gemini-4-neon, esforço high, cwd no WT) fez o C5 `ff998b91c`, com gitleaks limpo, e rodou o
  `git-deliver gate` com o `local.sh` nesse head. O `local.sh` saiu 1 em 216 s:
  - `ci-security` ok em 87 s, e `instruction-budget` ok;
  - `ci-static` falhou só no `check-refs`, que leu o caminho da pasta dos subagentes, escrito em Surpresas, como
    referência a uma skill inexistente chamada system. O mesmo erro sai rodando `python3 scripts/check-refs.py` no WT;
  - os outros passos do `ci-static` passaram, entre eles markdownlint, estrutura, pytest com cobertura e o diff-cover.
- Correção, pelo caminho de falha da tarefa 10: a frase de Surpresas diz o mesmo sem o caminho, num commit novo (C6),
  e o gate roda de novo só no head novo.

## Surpresas

- A cota do Gemini é da conta, não do modelo: `gemini-4-neon`, `-carbon` e `-hydrogen` caíram juntos. Os workers das
  tarefas 2 a 4 rodaram na sessão principal (A1).
- O comentário da tarefa 4 ficou em 2 linhas: numa linha só, com os 3 tabs de indentação, ele chegaria a 129 colunas,
  acima das 120 do Biome. O texto é o do plano.
- Um subagente só acessa o próprio cwd. A 1ª tentativa da revisão T3, com o cwd padrão no checkout principal, teve o
  WT e a pasta dos planos negados. Desde então, todo subagente roda com cwd no WT, e o que ele lê vai para
  `node_modules/.sot-tel/`, ignorado pelo git (D22).
- Os subagentes Antigravity criam na raiz do cwd uma pasta `skills`, com o `SKILL.md` do run-workflow em
  `system/run-workflow/`: apareceu `?? skills/` no WT às 20:11:29, igual byte a byte à cópia do harness. O checkout
  principal tem a mesma pasta desde 2026-11-27, de antes desta execução. Removida com `rm -r skills` (D16).
- O harness exporta `AI_AGENT=nycode`, e o vitest 4.1.12 usa isso para ligar `skipFull` no reporter `text` da
  cobertura, o que esconde arquivo com 100% (D18).
- A ferramenta de bash do `gate-runner` em Antigravity para em 600 s, mesmo com timeout pedido de 1800 s. O `./test.sh`
  levou 501 s, perto do dobro dos 255 s do gate do codemode, com o gate de outra sessão (`nycode-soteiros-schema`)
  rodando ao mesmo tempo nesta máquina.

## Log de decisões

- D1: só vira transformação o que tem certeza de pelo menos 90%, com o código relido e o alvo numa fonte primária.
  Preferência de design sem alvo com fonte vira nota, nunca FINDING.
- D2 (veto do dono, ~80%, decidida sob bypass): `toOtlpTraces` escreve um span sem `status` como `{ code: 0 }` (Unset).
  A forma da saída fica igual. É breaking para quem dependia do Ok implícito (`### Breaking Changes`, commit
  `fix(telemetry)!:`). No repo o efeito é nulo. Rejeitado: omitir o campo `status`, equivalente no wire mas com outra
  forma de saída.
- D3 (veto do dono, ~85%, decidida sob bypass): o regex `CONTROL` de `render.ts:5` passa a incluir os 12 Bidi_Control e
  U+2028/U+2029. Letras RTL continuam cruas. `sanitizeOperationalLabel` (`index.ts:482`) não muda: o rótulo vai para o
  backend, não para o terminal, e fica perto do trecho que o #556 edita. Rejeitado: escapar todo
  `Default_Ignorable_Code_Point`, sem fonte que ligue esses caracteres a reordenação ou quebra de linha.
- D4: a política de decode de `parseOtelResourceAttributes` e `parseOtelHeaders` não muda (ver Não feito).
- D5: a divisão do `index.ts` fica para depois do PR #556.
- D6: a currency do repo inteiro fica fora.
- D7: nada muda em chord, durable, env e apps; o gate roda `npm --prefix apps/p2 run check`, porque o p2 consome
  `renderTrace` fora do check da raiz.
- D8: nenhum arquivo de código novo; os testes novos entram como `it` em arquivos existentes.
- D9: a entrega só abre o PR. Sem merge, sem rodada de bench-pr e sem waiver.
- D10: 5 commits: C1 status Unset, C2 escape de bidi, C3 timeout, C4 README e CHANGELOG, C5 este registro.
- D11: worktree em `~/source/nycode-soteiros-telemetry`, no branch `fix/telemetry-soteiros-2026-12-09`,
  criado de `origin/main`. Rejeitado: editar no checkout principal, que tem trabalho de outras sessões.
- D12: sem entrada no `docs/ADR.md`: nenhuma decisão dele trata do status OTLP ou do escape do `renderTrace`.
- D13: o filho do teste de propagação ganha timeout de 10 s, acima dos 5 s padrão do vitest (o pacote não tem
  `vitest.config.ts`, e o `vitest.base.ts` da raiz não define `testTimeout`). Não cria falha nova, porque o vitest já
  reprova um teste que passou do timeout. Rejeitado: 4 s, que abriria uma janela de falha nova entre 4 e 5 s.
- D14: a cobertura segue a regra do repo (80% medido no diff, sem exigência retroativa para código upstream).
- D15 (revisão T3, H1): este registro e o corpo do PR não levam caminho com a home nem o nome do usuário; o
  `check-leaks.sh --staged` sai 0 nos dois antes do C5 e do PR.
- D16 (revisão T3, H2): a sessão principal remove o `skills/` que os subagentes criam no WT depois de cada um; a
  checagem de estrutura exclui `':!skills/'`, e o gate do `git-deliver` recebe `--keep-local skills`.
- D17 (revisão T3, M3): a revisão da tarefa 9 julga só o que existe depois dos commits C1 a C4. O registro completo, o
  `local.sh`, o PR e o relatório ficam para a passada final do plan-reviewer, na tarefa 11.
- D18 (revisão T3, M4): a cobertura roda com `AI_AGENT=` na frente, para o reporter `text` mostrar todos os arquivos.
- D19 (revisão T3, M5): o gate mantém `npm run build`, que é o build da CI (`.github/workflows/ci.yml:43` e `:114`).
  Se ele reescrever `packages/ai/src/models.generated.ts` ou `packages/ai/src/providers/models/`, o gate segue nessa
  árvore, como na CI, e depois esses caminhos voltam ao `HEAD` com `git checkout --`, fora de qualquer commit.
  Rejeitado: `hydrate:model-data` com `build:offline`, que também vai à rede e não é o que a CI roda.
- D20 (revisão T3, M6): a memória da tarefa 11 é uma entrada da ferramenta `memory` do harness, fora do repo, e a nota
  de lições vai pelo `capture.py` da skill obsidian-cli, com hash conferido.
- D21 (revisão T3, L7): os commits usam caminhos da raiz do repo. Cada um passa por `check-leaks.sh --staged` antes do
  stage e sai por `git-deliver commit` (stage explícito, gitleaks no índice e hooks), porque o agente de entrega só
  grava no git por ele. O gate do head e o PR saem por `git-deliver gate` e `git-deliver publish`.
- D22: todo subagente roda com cwd no WT, e o que ele lê ou grava fica em `node_modules/.sot-tel/`. O vermelho
  independente na base, que precisa de um worktree fora do WT, roda na sessão principal.
- ⚠ A1 (~70%, base: as 4 lanes Gemini da auditoria caíram por cota da conta às 18:24, e a revisão T3 do plano às 18:50,
  com reset às 20:03): a cota volta até a execução. Se não voltar, as tarefas 2 a 5 rodam na sessão principal, e a
  revisão T3, a revisão de código, o gate-runner, o plan-reviewer e o git-delivery esperam a cota. Nenhum commit sai
  antes da revisão T3, e nenhum subagente usa modelo Claude.
- A2 (~95%, base: `rg` em `packages/` e `apps/` no `origin/main`): os consumidores são só os do Inventário.
- A3 (~95%, base: o único teste de status, `otlp.test.ts:80`, passa `{ code: 2 }`, e o coding-agent sempre passa
  status): nenhum teste depende do Ok implícito.
- A4 (~95%, base: `rg` pelos 14 caracteres em `packages/chord/test`, `apps/p2/test` e `packages/telemetry`, sem
  resultado): nenhuma saída esperada de teste muda com o escape.
- A5 (~90%, base: o diff do #556 no head `278910c06`): os hunks não se sobrepõem aos do #556 (`otlp.ts:170` contra
  `:8`, `render.ts:3-29` contra `:78-84`, README `:308` e `:312` contra `:288-292`). Só o `CHANGELOG.md` conflita, e o
  conflito se resolve juntando as entradas de `[Unreleased]`.

## Resultados

- As 3 correções têm vermelho antes e verde depois. Nas tarefas 2 e 3, o vermelho é por asserção, e a tarefa 9 o
  repetiu na base, num worktree à parte. Na tarefa 4, é do mecanismo, com sonda e controle. O gate único (tarefa 7)
  saiu 0 em todos os checks. A revisão de código aprovou sem achado alto ou médio, e o `plan-reviewer` deu
  `PLAN_REVIEW: complete` no escopo da D17.
- Critérios de aceitação:

| AC | Estado | Evidência |
|:-|:-|:-|
| AC1, status ausente vira Unset | atendido | tarefa 2 e vermelho na base (tarefa 9); `otlp.test.ts:80` segue verde |
| AC2, escape de bidi, LS e PS | atendido | tarefa 3, L2 da tarefa 6 e vermelho na base (tarefa 9) |
| AC3, filho limitado a 10 s | atendido | tarefa 4: a sonda dá `ETIMEDOUT` em 1004 ms, e o controle sem `timeout` dá `EXIT=124` |
| AC4, README, CHANGELOG e registro | atendido | tarefas 5 e 6; este registro, commitado como C5 e corrigido no C6 |
| AC5, gate | atendido | tarefa 7: todo check com saída 0, os pulados explicados, `render.ts` e `otlp.ts` com 100% de linhas |
| AC6, `local.sh` e `affects` | parcial neste commit | o `affects` deu `functional` (tarefa 8). O `local.sh` falhou no head do C5 (tarefa 10), roda de novo no head do C6, depois deste registro, e o resultado vai para o corpo do PR |
| AC7, PR aberto sem merge | depois deste commit | o número e o head ficam no relatório final |
| AC8, nada escrito em MAIN | atendido até a tarefa 9 | `ac8-check.log`; conferido de novo na tarefa 11 |
| AC9, relatório | depois deste commit | tarefa 11 |

- Não rodado:
  - a rodada de bench-pr e o waiver: o `affects` deu `functional`, e pela D9 quem decide é o dono;
  - a suíte do `apps/p2` (`npm test`): o gate rodou só o check dele (D7), e a A4 não achou nenhum dos 14 caracteres
    nos testes do p2;
  - medição de desempenho: o scorecard dá "não avaliado";
  - a mutação (`local.sh --mutation`) e os testes ao vivo, que pedem credenciais;
  - a CI remota: o PR leva o `local.sh` do head.
- Riscos que ficam:
  - o `CHANGELOG.md` conflita com o #556 (A5): o PR que entrar depois junta as entradas de `[Unreleased]`;
  - um consumidor externo no npm que dependia do Ok implícito passa a receber Unset (D2). O CHANGELOG tem a entrada em
    Breaking Changes, e o commit leva `!`;
  - LRM, RLM e ALM legítimos num texto RTL passam a sair escapados no `renderTrace`, que é uma saída de depuração (D3).
- Para veto do dono:
  - ⚠ D2 (~80%): o status ausente sai como Unset, uma mudança breaking;
  - ⚠ D3 (~85%): o escape dos 12 Bidi_Control e de LS e PS;
  - ⚠ A1 (~70%): a cota voltou às 20:03. As tarefas 2 a 5 rodaram na sessão principal, sem worker em contexto
    limpo. A revisão T3 e a revisão de código, em contexto limpo, rodaram antes de qualquer commit.

## Fechamento 2026-12-11

Fecha os itens abertos deste registro no `origin/main` `85dcb369b` (o #582 integrou as 25 PRs de 2026-12-09/10 sem
veto do dono). Classes: (a) já resolvido ou aceito; (b) defeito aberto com alvo estável e fonte; (c) pede decisão do
dono ou A/B medido; (d) nota, sem alvo com fonte; (e) não avaliado no registro. As linhas citadas são as deste arquivo;
as âncoras de código são do HEAD acima.

| Item (linha) | Classe | Evidência e desfecho |
|:-|:-|:-|
| Tarefa 10, C5, gate do head e PR (l.24) | (a) | o #582 integrou o PR e o gate; commit `e8433dfdb` em `origin/main` |
| Tarefa 11, captura, memória e relatório (l.25) | (a) | tarefa de acompanhamento do PR antigo; o merge do #582 a tornou sem objeto |
| ⚠ D2 status Unset (l.457) | (a) | `otlp.ts:304` escreve `{ code: 0 }`; o #582 integrou sem veto |
| ⚠ D3 escape de bidi, LS e PS (l.458) | (a) | `render.ts:6` (`CONTROL` com U+061C, U+200E/F, U+2028/9, U+202A-E, U+2066-9); integrado sem veto |
| ⚠ A1 cota do Gemini (l.459-460) | (a) | risco de processo da execução de 2026-12-09, sem efeito no código; o #582 integrou |
| Riscos que ficam, conflito de CHANGELOG com o #556 (l.452) | (a) | o #556 e o #582 já estão em `origin/main`; `## [Unreleased]` do CHANGELOG tem as entradas juntas |
| Não rodado: bench-pr, `local.sh --mutation`, CI remota (l.444-450) | (a) | itens do PR antigo, sem objeto depois do merge do #582; mutação e testes ao vivo são do gate do repo, fora do pacote |
| F-decode, `OTEL_RESOURCE_ATTRIBUTES` inválido sem erro (l.75) | (c) decidido, corrigido | antes: `decodePercent` guardava o valor cru e o pacote não tinha canal de diagnóstico; `otlp.test.ts:22` fixava o cru. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/render/otlp.test.ts`, bloco "OTEL_RESOURCE_ATTRIBUTES with an invalid percent-encoding"). Opção C da C1: `parseOtelResourceAttributes` (`otlp.ts`) descarta o valor inteiro e chama `process.emitWarning` (uma vez por valor inválido, ver RV1); sem API pública nova, e `parseOtelHeaders` segue com o valor cru (a spec do Resource só trata `OTEL_RESOURCE_ATTRIBUTES`). Alvo, OpenTelemetry specification, `specification/resource/sdk.md` (Stable), lido em 2026-12-11: "In case of any error, e.g. failure during the decoding process, the entire environment variable value SHOULD be discarded and an error SHOULD be reported following the Error Handling principles." Contrato antigo: `parseOtelResourceAttributes("key=100%bad")` devolvia `{ key: "100%bad" }` (asserção de `otlp.test.ts:22`); contrato novo: devolve `{}` e emite um aviso, testado no mesmo arquivo (a asserção antiga foi trocada). Vermelho antes: 2 falhas de 16 (`expected { 'service.name': 'ok', …(2) } to deeply equal {}`), verde depois: 16 de 16; `render-properties.test.ts` segue verde (20 de 20 junto com `otlp.test.ts`) |
| N1 temporalidade delta no upDownCounter (l.82) | (d) | `otlp.ts:358`: uma temporalidade para o payload inteiro, delta ou cumulativa (`options.temporality`). Delta em Sum não monotônico é válido no data model; a preferência por instrumento é configuração do SDK |
| N2 NaN e Infinity viram `stringValue` (l.84) | (d) | `otlp.ts:207`; o `JSON.stringify` de `doubleValue: NaN` daria `null`, e trocar o tipo muda o contrato fixado em `otlp.test.ts` |
| N3 ids sem validação de hex no JSON (l.86) | (d) | `recordStructuredSpan` não tem chamador fora de testes (`rg`); o codificador protobuf já lança em id não hex (`otlp-protobuf.ts:141`, teste `rejects a trace or span id that is not hex`); o JSON segue leniente por contrato |
| N4 `countString` de 1e21 ou mais (l.88) | (d) | `otlp.ts:200`; o valor já passa de 2^64 (1,8e19), entrada fora do domínio de um uint64; sem caminho real que chegue lá |
| N5 `sum` do histograma com valor negativo (l.90) | (b) corrigido | metrics.proto v1.12.0, `HistogramDataPoint.sum` (`optional double sum = 5`): "Negative events *can* be recorded, but sum should not be filled out when doing so"; README `:205` mantém valores negativos em histogramas. Correção em `otlp.ts` (`buildHistogramDataPoint`: sem `sum` quando `min < 0` ou o total é negativo) e `otlp-protobuf.ts` (`writeHistogramDataPoint`). Testes: `leaves the histogram sum out when a negative value was recorded, as metrics.proto requires` (`otlp.test.ts`) e `writes no sum field for a histogram point without a sum` (`otlp-protobuf.test.ts`); vermelho na base: 2 falhas de 17 (`expected { attributes: [], …(8) } to not have property "sum"`; `expected 0 to be 9`), verde depois: 17 de 17 |
| N5, parte do counter com soma negativa (l.90) | (d) | o data model pede que o leitor "SHOULD expect non-negative" em soma monotônica delta, mas `metrics.ts` e o README `:205` já fixam incrementos não negativos como obrigação do chamador ("malformed input behavior is unspecified"); sem alvo para mudar |
| N6 redação por denylist de chaves (l.92) | (d) | `index.ts:477-479` (`SENSITIVE_OPERATIONAL_KEY_PATTERN`); preferência de design, sem alvo com fonte |
| N7 atributos `retry.*`, `skill.*`, `sandbox.*` sem prefixo (l.93) | (c) decidido | `index.ts:511-608`: renomear quebra consumidores. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Renomear muda nomes emitidos sem ganho medido. Pergunta C2 abaixo |
| N8 `shift()` no buffer de spans (l.95) | (e) para (d) | medido aqui, sonda descartável: 0,165 µs por `recordSpan` com `maxSpans` 1000 (padrão) e 6,35 µs com 100000; sem custo mensurável no padrão, e com `Infinity` não há `shift()` |
| N9 store em memória sem limite (l.96) | (d) | `memory.ts:148` (`measurements`); adaptador de referência e de teste, documentado como tal |
| N10 divisão do `index.ts` (l.97) | (d) | `index.ts` tem 778 linhas (< 800) e nenhuma correção deste lote precisou dele; o #556 já está integrado, então só falta a preferência |
| N11 `sideEffects` e condição `default` (l.99) | (d) | só mcp e schema têm `sideEffects: false` (`ai` usa lista); nenhum pacote irmão tem condição `default`; sem alvo com fonte |
| N12 sem `vitest.config.ts` e cobertura; `__proto__` fraco (l.100-101) | (d) | 6 de 9 pacotes têm `vitest.config.ts` (agent, ai, codemode, coding-agent, mcp, schema); o repo mede cobertura no diff (`run-static.sh`); a asserção de `__proto__` (`render-properties.test.ts:57`) segue fraca, o teste determinístico fica como preferência |
| N13 `rejectsWithSameValue` à mão (l.102) | (d) | `testing/conformance.ts:34`; `assert.rejects` não compara identidade sem uma função de validação, então a troca não é equivalente óbvia |
| N14 comentários sobre o Chord (l.103) | (a) | `rg -i chord packages/telemetry/src`: vazio; o #556 os corrigiu |
| N15 `parseCursor` lança `Error` genérico (l.104) | (d) | `memory.ts:154-167`; `findTraces` não documenta um tipo de erro, preferência de design |
| N16 currency: vitest 4.1.12 e Biome 2.3.15 (l.105) | (c) decidido | `npm view`: vitest 5.1.2 (major) e Biome 2.6.10; fora deste lote. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não nesta meta. Versão major, com risco de quebra que esta meta não mede; fica para um PR de dependência próprio. Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. |
| Scorecard, Desempenho "não avaliado" (l.117) | (e) para (d) | N8 medido acima; N9 sem medição, sem alvo |
| Scorecard, Entrega e supply chain "não avaliado" (l.120) | (e) | CI, SLSA e proveniência são do repo e o registro os deixou fora do escopo de um pacote; não avaliável aqui por falta de dado do pacote (sem workflow próprio) |
| RV1 · revisão 2026-12-11, `otlp.ts:256` chamava `process.emitWarning` sem guarda | (b) achado da revisão de 2026-12-11, corrigido | o README diz que o pacote roda em Node.js, Bun, navegadores e workers, onde `process` pode não existir (`ReferenceError`), e o parser nunca pode lançar. Agora a chamada é `globalThis.process?.emitWarning?.(…)` e um `Set` de módulo guarda os valores já avisados: o mesmo valor inválido avisa uma vez por processo, um valor diferente avisa de novo. Antes: 3 vermelhos (2 `TypeError` sem `process` ou sem `emitWarning`, 1 aviso repetido). Teste: `test/render/otlp.test.ts` (mesmo valor duas vezes: 1 aviso; outro valor: 2; sem `process`; sem `emitWarning`) |

- Fora do escopo do pacote, achado de passagem: `toSpanInput`
  (`packages/coding-agent/src/extensions/diagnostics/observability/otlp-export.ts:130`) escreve `{ code: 1 }` (Ok) em
  todo span sem erro, enquanto a spec do Trace API pede Unset ("SHOULD leave the status code as Unset unless there is an
  error"). Fica para quem for dono do pacote coding-agent.
- Aberto (próximo lote): nenhum; N16 está decidido (não, majors) e as perguntas C1 e C2 também.

### Fechamento: contagem por classe

27 linhas (sem a RV1, achado da revisão): (a) 8, (b) 1 (N5, corrigido; nenhum aberto), (c) 0 sem decisão, (c) decidido 3 (sim 1, corrigido: F-decode; não 2: N7 e N16, vitest 5 e Biome, majors), (d) 12, (e) para (d) 2 (N8 e Desempenho), (e) 1 (Entrega e supply chain, fora do escopo do pacote); 8 + 1 + 3 + 12 + 2 + 1 = 27. Aberto (próximo lote): nenhum.

### Perguntas ao dono (classe c)

- C1 (F-decode): `parseOtelResourceAttributes` com percent-encoding inválido. Opções: (A) manter o valor cru, como o SDK
  Go, e documentar; (B) descartar o valor inteiro, como pede a spec de Resource, e devolver o erro por um canal novo
  (um `onError` opcional ou um campo no retorno, mudança de API pública); (C) descartar o valor inteiro e emitir
  `process.emitWarning`. Recomendação: B com `onError` opcional, que mantém a assinatura atual compatível. **Decidido em 2026-12-11 (delegação do dono): C, corrigido (F-decode).**
- C2 (N7): prefixar `retry.*`, `skill.*` e `sandbox.*` com `nycode.`? Sim ou não. Recomendação: não, até existir um
  consumidor externo que reclame; é uma quebra de nomes sem ganho medido. **Decidido em 2026-12-11 (delegação do dono): não.**

## Fechamento 2026-12-12 (soteiros 2)

| Item (linha do registro) | O que mudou | Teste (vermelho, depois verde) | Fonte do alvo |
|---|---|---|---|
| C2 / N7, atributos sem prefixo (l.486) | Decisão do dono (delegada) revista: prefixar. `retry.*`, `skill.*` e `sandbox.*` viram `nycode.retry.*`, `nycode.skill.*` e `nycode.sandbox.*` em `index.ts`, no schema operacional e no `wire-observer.ts` do coding-agent; `http.response.status_code` fica (nome de convenção). | `test/operational-spans.test.ts`: 5 falhas na base, 8 verdes depois; `trace-correlation.test.ts` (coding-agent) 14 verdes | OpenTelemetry, convenções semânticas, regra de nomes ("it is recommended to prefix the new name by your company's reverse domain name") |
