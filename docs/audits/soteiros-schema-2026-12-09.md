# Auditoria SOTA de `packages/schema` (2026-12-09)

Pedido do dono: rodar a skill `soteiros` em `packages/schema`, em todas as pastas, e executar as correções com certeza
acima de 90%. A auditoria leu `origin/main` `2e2649f4e` só com leituras, na sessão principal: as 5 lanes de leitura no
Gemini (3 de segurança, 1 de confiabilidade, 1 de testes) falharam na largada com "Usage Limit Reached", e a regra do
dono veda subagente Claude. O plano aprovado ficou em `~/.nycode/agent/plans/2026-12-09-01a25c9e.md`. Esse arquivo é da
sessão e o próximo plano o regrava, então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/schema-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da
auditoria. A escrita também ficou com a sessão principal (D10).

## Progresso

- [x] 1. Criar worktree e instalar dependências
- [x] 2. Testes do identificador ambíguo (vermelhos)
- [x] 3. Resolver: erro em identificador ambíguo
- [x] 4. README: passo 0, Security e opções
- [x] 5. Re-vendorizar a JSON-Schema-Test-Suite
- [x] 6. Guarda de entradas órfãs em KNOWN_FAILURES
- [x] 7. CHANGELOG [Unreleased] do pacote
- [x] 8. Registro da auditoria em docs/audits
- [x] 9. Vermelho, verde e suíte nova
- [x] 10. Sondas P1–P5 com resultado no registro
- [x] 11. Revisão de código antes do gate
- [ ] 12. Gate único (gate-runner)
- [ ] 13. Entrega: push e PR, sem merge
- [ ] 14. Revisão do plano (plan-reviewer)
- [ ] 15. Memória e lição no IA-Brain

## Feito

As âncoras de "Antes" são do `origin/main` `2e2649f4e`; as de "Depois", do worktree.

| Tarefa | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 2 e 3. Identificador ambíguo (F2) | o `index()` gravava `$id`, `$anchor`, `$dynamicAnchor` e o `$id: "#nome"` do draft 7 com `Map.set` (`resolver.ts:120-134`). O último schema indexado vencia em silêncio, e o `$ref` validava contra ele, inclusive com dois `recursive()` de mesmo id | o `claim()` (`resolver.ts:175-183`) guarda o primeiro dono de cada identificador num mapa só de detecção (D11). Um segundo dono, que não é o mesmo objeto nem `deepEqual`, lança `Ambiguous identifier <uri>: two different schemas claim it` no modo padrão. No modo reject, a URI entra em `ambiguous`, o `find()` lança para ela (`:116` e `:120`), e o `resolve()` devolve `false` com `unresolved reference <ref>`. A `$dynamicAnchor` ambígua dá `{ not: {} }` pelo `dynamicAnchor()` (`:102-108`), que o `compiler.ts:243` passou a usar (D12 e D20) | vermelho, com só a correção revertida (`/tmp/schema-fix.patch`): 4 falharam, sem o throw em `builders.test.ts:158` e `validator.test.ts:438`, e com `check` verdadeiro em `validator.test.ts:463` e `:480`; o teste que aceita o mesmo schema duas vezes passou. Verde: 8 passaram. Na tarefa 11, esses testes de `validator.test.ts` foram para `test/compile/ambiguous-identifiers.test.ts` (D20). A sonda `/tmp/schema-ambiguity-probe.mts` cobre os 5 tipos de identificador (Verificação, tarefa 9) |
| 4. README (F3, F1, N5) | a seção Coercion dizia "Three passes run in order" e omitia o passo 0. Não havia seção de segurança, e o fallback sem a flag `u` só estava no JSDoc de `regex-cache.ts` | o passo 0 (`README.md:163-175`); o identificador ambíguo em Options (`:122-128`); a seção `## Security` (`:221-236`), com a citação do Ajv e as mitigações; e o fallback sem `u` em Supported keywords (`:244-246`) | só docs, conferidas frase a frase (Verificação, tarefa 4) |
| 5. Suíte oficial (F4, D13) | commit `3f05891` (2026-10-31): 2.223 testes core (1.298 do 2020-12 e 925 do draft 7), 280 opcionais e 1.710 de format | commit `245a45a` (2026-11-03), a cabeça da branch `legacy`: 2.227 core (1.300 e 927), 284 opcionais e 1.740 de format. Mudaram 10 arquivos, com +228 linhas e só testes novos: `multipleOf`, `optional/bignum` e `optional/format/` `iri`, `iri-reference` e `relative-json-pointer`, nos dois drafts. O `LICENSE` e os remotos não mudaram. O `README.md:7` passou a dizer 2.226 dos 2.227, e o `:252` diz que as tabelas foram medidas no `3f05891` (D5) | com a suíte nova, 10 testes falharam: 5 por draft, de `optional/bignum` e dos formats `iri` e `iri-reference`. Eram defeitos, corrigidos pelo D16 (linhas abaixo); depois, 0 falhas |
| 6. Guarda de `KNOWN_FAILURES` (F4) | uma entrada que não nomeia teste nenhum passava sem aviso (`conformance.test.ts:9-22` e `:37`) | o laço guarda o nome de cada teste num `Set` durante a coleta (`conformance.test.ts:27` e `:40-42`), e o teste "every known failure names a test of the suite" (`:57-59`) espera vazia a lista de entradas sem par (D14) | vermelho: com uma entrada falsa temporária, o teste da guarda falhou nomeando só ela; verde depois de remover a entrada |
| 7. CHANGELOG | `## [Unreleased]` vazio | `### Fixed` com o D2 (o texto do erro, o modo reject, o `$dynamicRef` e a exceção para o mesmo objeto e para cópias iguais, citando o §9.1.2) e com as duas correções do D16 | `git diff -U0` só acrescenta linhas depois de `## [Unreleased]` |
| 9. `multipleOf` com inteiros além de 2^53 (D16) | o `isMultiple()` aceitava quando o quociente em ponto flutuante dava inteiro (`checks.ts:311-312`). Acima de 2^53 todo double é inteiro, então `1e20` passava como múltiplo de 3 | dois inteiros vão só pelo `%` (`checks.ts:313`), que é exato em doubles. Os decimais seguem pelo caminho antigo | `optional/bignum` "1e20 is not multiple of 3", nos dois drafts: vermelho antes, verde depois |
| 9. Formatos `iri` e `iri-reference` (D16) | os dois delegavam ao `URL.canParse` (WHATWG), que aceita um segundo `@` na autoridade, `[` e `]` depois dela e, numa referência sem esquema, `:` no primeiro segmento | o `BreaksIriGrammar()` (`iri.ts:53-64`) aplica essas três regras da RFC 3987 antes do parser: o `IsIri` no passo 3 (`:74-75`) e o `IsIriReference` com a regra do caminho relativo (`iri-reference.ts:46`) | 4 testes por draft (dois `@` em `iri` e em `iri-reference`, colchetes no caminho e `â:b`): vermelho antes, verde depois |
| 11. Revisão (D20) | no `4d2c4b710`, o `dynamicAnchor()` dava `{ not: {} }` para toda URI ambígua (`resolver.ts:103-105`). Com dois `$anchor` de mesmo nome num recurso do escopo dinâmico, o `$dynamicRef` rejeitava tudo no modo reject (CR1, regressão deste PR). Os testes não cobriam o `$id` com fragmento, o modo reject de cada tipo de identificador, os documentos de `schemas` e as bordas de IRI e `multipleOf` que a suíte deixa passar (TR1 a TR5) | só a `$dynamicAnchor` ambígua rejeita (`resolver.ts:102-108`), porque só ela entra no escopo dinâmico (2020-12 §8.2.3.2). Os testes de ambiguidade foram para `test/compile/ambiguous-identifiers.test.ts`, com os casos novos. As bordas de IRI estão em `test/formats/iri.test.ts`, e a do `multipleOf` em `validator.test.ts:179-183`. O README diz quando a checagem roda e que uma chave de `schemas` não reivindica nada (`README.md:125-128`). Os blocos de código do README trocaram tabs por 2 espaços, e três frases deste registro foram reescritas para os lints (D21) | vermelho: só o teste novo do CR1 falhou. Verde depois da correção, e 10 de 10 mutantes mortos (Verificação, tarefa 11) |

## Não feito

As âncoras `arquivo:linha` desta seção são do `origin/main` `2e2649f4e`, salvo onde o texto diz "no worktree".

### Achados da execução

- F6 (baixa, testes), novo: `FINDING: packages/schema/test/suite.ts:31 - o runner lê o layout antigo da suíte (tests/draft2020-12, tests/draft7 e remotes/), congelado na branch legacy (245a45a, 2026-11-03); o main (e2a68a1, 2026-11-16) passou ao layout unificado (validation/tests/, com compatibility, tags e externalSchemas por caso de teste), e os testes novos só entram nele; target: runner do layout unificado, com o algoritmo de compatibility de validation/README.md e os schemas externos isolados por caso (JSON-Schema-Test-Suite, main e2a68a1, lido em 2026-12-09)`
  - Custo estimado: reescrever o `suiteFiles()` e o `suiteSchemas()` (`test/suite.ts`), passar a montar o `schemas` por caso de teste, re-chavear as 9 entradas de `KNOWN_FAILURES` por dialeto e triar as falhas novas, sem estimativa de quantas.
  - Ficou fora porque o plano aprovou uma troca de cópia sem editar nada (D13).
- F7 (baixa, correção), novo, da sonda P4 (era a H1): `FINDING: packages/schema/src/compile/resolver.ts:115 - o index() para no segundo encontro de um mesmo objeto (baseOf.has), e o cache de checks é por objeto (compiler.ts:83 e :106): um objeto JS reutilizado sob dois recursos de bases diferentes fica com a base do primeiro, e um $ref relativo dentro dele valida, no segundo recurso, contra o alvo do primeiro (P4: {b:{x:1}} rejeitado e {b:{x:"s"}} aceito; com dois objetos iguais e distintos, o resultado certo); target: base pela posição léxica, como manda JSON Schema 2020-12 Core §7.1 (a URI-reference é resolvida pela "lexical structure of the JSON document") e §8.2.1 ("The absolute-URI also serves as the base URI for relative URI-references in keywords within the schema resource") (draft-bhutton-json-schema-01, lido em 2026-12-09)`
  - Alcance: só schema montado em código. O `JSON.parse` nunca compartilha objetos, então os schemas MCP não chegam aqui.
  - Custo estimado: chavear o `baseOf` e os dois caches do compilador por objeto e base, ou clonar o nó reencontrado sob outra base. É anterior a este trabalho e ficou fora, porque o plano manda só registrar o que as sondas acharem.
- F8 (baixa, correção), novo, da revisão da tarefa 11 (CR2): `FINDING: packages/schema/src/compile/resolver.ts:151 - o load() grava em resources o documento de schemas sob a chave dele sem reivindicá-la; um $id de outro documento com a mesma URI o substitui sem erro, e os $ref compilados antes e depois da troca validam contra schemas diferentes (com a, sem $id, carregado antes de b, cujo $id é a: x por a aceitou string e z por a aceitou número); target: erro quando dois schemas diferentes se identificam pela mesma URI, como recomenda JSON Schema 2020-12 Core §9.1.2 ("When multiple schemas try to identify as the same URI, validators SHOULD raise an error condition") (draft-bhutton-json-schema-01, lido em 2026-12-09)`
  - Alcance: só quem passa `schemas` e repete, num `$id`, a chave de outro documento. Nenhum consumidor do repo passa `schemas` (A3).
  - Custo estimado: reivindicar a chave no `load()` (`:188` no worktree) fecha só a ordem em que a chave carrega primeiro. Na outra, o documento da chave nunca carrega, como no limite do D2 abaixo. A correção completa reivindica todas as chaves no `ensureIndexed()`. Isso muda o D2 (o `$id` do próprio schema deixa de vencer em silêncio) e pede triagem nos remotos da suíte. Ficou fora pela regra de mais de 90% de certeza (D20). O README diz que uma chave de `schemas` não reivindica nada (`README.md:127-128`).
- N15 (era a H2, confirmada pela sonda P6): um descendente com `$id: "<doc>#nome"` grava `resources[doc]` com ele mesmo (`resolver.ts:124`; `:144-145` no worktree), e um ponteiro `#/...` do documento passa a ser resolvido a partir dele. Nos dois drafts, com `p` apontando para `#/definitions/x` (string na raiz), `{p:"s"}` foi rejeitado e `{p:1}` aceito. Não é achado, porque a spec não define o caso:
  - no draft 7, o §8.2.3 exige que o identificador comece com `#`, e a CREF3 deixa em aberto o `$id` com fragmento e outros componentes iguais à base;
  - no 2020-12, o §8.2.1 diz que o `$id` "MUST NOT contain a non-empty fragment";
  - o teste da suíte com URI absoluta e fragmento usa outro documento, e passa.
- Limites que ficam no D2:
  - no modo reject, o `isResource()` compara por identidade com o último dono gravado, como antes;
  - uma ambiguidade que só aparece ao carregar um documento de `schemas` não alcança os `$ref` já resolvidos, e o cache do `dynamicLookup` guarda o resultado anterior;
  - dois objetos cíclicos e distintos com o mesmo id dão `RangeError` no `deepEqual` (N2). Continua sendo erro no compile;
  - no modo reject, o erro de uma `$dynamicAnchor` ambígua é genérico (`{"path":"","keyword":"schema","message":"invalid"}`), sem o `unresolved reference` (D12);
  - um documento de `schemas` cujo URI um `$id` do próprio schema também declara nunca é carregado: o `$id` vence, sem erro, nos dois modos, como antes (`/tmp/schema-registry-probe.txt`);
  - a raiz sem `$id` não entra no `claims`. Um subschema 2020-12 com `$id: "#"` toma o lugar dela para os ponteiros `#/...`, e o ponteiro falha como `Unresolved $ref`, como antes; sob uma raiz com `$id`, o mesmo schema dá `Ambiguous identifier`. No draft 7, dois subschemas diferentes com `$id: "#"` passam a dar `Ambiguous identifier <doc>#` no modo padrão, e um só segue válido; no modo reject nada muda, porque nenhum `$ref` lê essa chave (`/tmp/schema-hashid-probe.txt`). O draft 7 tem a mesma regra do §9.1.2 no §8.3.1 ("validators SHOULD raise an error condition").
  - a checagem só roda quando o compilador indexa os identificadores: na primeira referência ou no primeiro `$id` que ele encontra (`resolver.ts:19-22` no worktree) e, num documento de `schemas`, na primeira referência a ele. Um schema sem referência e sem `$id` nos subschemas que o compilador percorre, ou um documento que nenhuma referência carrega, compila sem o erro, e nenhuma referência alcança esses identificadores (CR3). No exemplo do `code-reviewer`, dois `$anchor: "A"` em `properties`, sem `$ref`, compilam. O README diz isso desde a tarefa 11 (`README.md:125-127`).
- Limites que ficam no D16:
  - um `multipleOf` fracionário com quociente acima de 2^53 segue dando falso positivo: `1e20` passa com `multipleOf: 0.3`. É anterior a este trabalho, e o caminho decimal que fecharia o caso erra inteiros exatos (D16);
  - o parser WHATWG ainda aceita `[` e `]` no userinfo (`http://us[er@host/`), que a RFC 3987 proíbe e o formato `uri` já rejeita. Nenhum teste da suíte cobre isso.
- O spawn da lane U3 criou, na raiz do worktree (o `cwd` do subagente), uma cópia de `~/.nycode/agent/skills/system/run-workflow/SKILL.md` no mesmo caminho relativo. O arquivo foi removido. É do harness, fora do pacote. O primeiro spawn do `gate-runner` (tarefa 12) criou o mesmo arquivo, e o preflight dele parou com `?? skills/`. O arquivo foi removido de novo, e o segundo spawn rodou num `cwd` descartável em `/tmp`.

### Achados do plano (fora do escopo, ou sem alvo SOTA com fonte)

- F1, alvo pleno: um motor de regex linear e injetável, como o `code.regExp` do Ajv. Ficou só documentado (D1).
- F5: os bumps de devDependencies seguem o Dependabot e a política de majors do repo (D4).
- As tabelas de Benchmarks ficam como registro datado (D5).
- As notas N1 a N14 (seção Auditoria) e a N15 (acima).

## Auditoria (lida em 2026-12-09)

### Scorecard antes das correções

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna baixa | zero dependência de runtime; devDependencies com pin exato, 3 patches e 2 majors atrás (F5); `engines` `>=22.19.0` e o CI em Node 22 são política do repo. A LTS ativa mais nova é a 26.14.0, e a 22 fica em manutenção até 2027-04-30 (endoflife.date) |
| Arquitetura | SOTA, com nota | o schema compila em closures, com um resolver por compilação e cache fraco de regex. Três pontos estão no teto de estrutura: `coerce.ts` com 799 linhas, e `test/` e `src/formats/` com 7 arquivos `.ts` cada |
| Linguagem e idiomas | SOTA | TS estrito, sintaxe apagável, Biome, `WeakRef` e `FinalizationRegistry`. O `for…in` igual ao do Ajv é a nota N1 |
| Erros e falhas | lacuna | o identificador ambíguo passava em silêncio (F2); `RangeError` em recursão profunda (N4); um padrão inválido lança no compile (N6) |
| Segurança | lacuna | ReDoS (F1). O coerce não tem caminho de setter de protótipo: as chaves vêm de `Object.keys` e `Object.hasOwn`, e o spread cria propriedades próprias (`coerce.ts:162-165`, `:328-342`, `:395-398` e `:775-791`), correção do 2.1.0. Os formatos são lineares pela análise estática (A4, sonda P1) |
| Dados e contratos | lacuna | o README omitia o passo 0, embora `validator.ts:75` prometa que o README lista toda regra (F3); identificador ambíguo (F2) |
| Performance | SOTA, medido | benchmarks com metodologia reproduzível; `uniqueItems` é linear para primitivos desde o 2.1.0. Os itens não escalares são a nota N3 |
| Observabilidade | não se aplica | biblioteca pura, sem I/O nem logs |
| Testes e gates | lacuna baixa | a suíte oficial roda completa, com `KNOWN_FAILURES` via `it.fails` e a checagem "errors agree with check"; há testes de propriedade com fast-check e o port dos testes do `Value.Convert` do TypeBox. A suíte vendorizada estava atrás do upstream, e uma entrada órfã de `KNOWN_FAILURES` passava sem ser vista (F4) |
| Entrega e supply chain | não avaliada neste pacote | CI, Dependabot e pins de actions são do repo e foram vistos nas auditorias de codemode e ai de 2026-12-09 |
| Web UI | não se aplica | o pacote não tem interface |
| Documentação | lacuna | sem seção de segurança (F1); passo 0 ausente (F3); fallback sem `u` fora do README (N5); a linha 7 do README fica presa à suíte antiga quando a suíte muda |

### Achados

- F1 (média, segurança e disponibilidade): `FINDING: packages/schema/src/compile/regex-cache.ts:15 - pattern/patternProperties de schema de terceiros rodam no Irregexp (backtracking, pior caso exponencial) sobre a string do modelo, sem motor injetável nem aviso no README; target: risco documentado com as mitigações do Ajv (D1); alvo pleno = motor linear injetável como o code.regExp do Ajv 8.20.0 (ajv.js.org/security.html e docs de options, 2026-12-09)`
  - Uso: `compiler.ts:279` (pattern), `:352` e `:441` (patternProperties), `checks.ts:410`, `explain.ts:143` e `:198`, `coerce.ts:156`, `:391` e `:770`, `annotations.ts:107`.
  - Caminho de ataque: um schema MCP chega a `packages/ai/src/utils/validation.ts:16`, e o `parse` roda sobre os argumentos do modelo em `:63`.
  - O motor linear do V8 só existe atrás de uma flag experimental (v8.dev/blog/non-backtracking-regexp), então fica rejeitado pela política de currency.
- F2 (média, correção e contrato): `FINDING: packages/schema/src/compile/resolver.ts:124 - dois schemas diferentes com a mesma URI de $id (e $anchor/$dynamicAnchor/$id "#x" do draft 7 em :120, :125, :131, :133-134): o último vence em silêncio e o $ref valida contra o schema errado, inclusive com recursive() de id repetido (builders.ts:177-179); target: erro — JSON Schema 2020-12 Core §9.1.2 "validators SHOULD raise an error condition", §8.2.2 "MAY raise an error" para anchors; Ajv lib/compile/resolve.ts checkAmbiguosRef, que lança "resolves to more than one schema" salvo deep-equal (2026-12-09)`
- F3 (média, contrato e docs): `FINDING: packages/schema/README.md:155 - "Three passes run in order" omite o passo 0 do coerce (JSON em string vira objeto/array; chaves desconhecidas de objeto com additionalProperties: false caem), descrito em coerce.ts:5-7 e :627-799 e no CHANGELOG 2.1.0, enquanto validator.ts:75 diz "the README lists every rule"; target: README com toda regra de coerção`
- F4 (baixa, testes): `FINDING: packages/schema/test/fixtures/json-schema-test-suite/README.md:4 - suíte no commit 3f05891 (2026-10-31), 138 commits atrás do main (compare API), cujo HEAD é e2a68a15 (2026-11-16); 15 commits mexem em tests/draft2020-12 ou tests/draft7 (#1093-#1099, #1108-#1110, #1122, #1124-#1126, #1156); e uma entrada de KNOWN_FAILURES que deixa de existir passa sem aviso (conformance.test.ts:9-22, :37); target: HEAD do main fixado por SHA (sem release desde 23.1.0, 2023) e guarda contra entrada órfã`
  - Corrigido na execução: os 15 commits eram a migração para o layout unificado, e não correções do layout antigo (Surpresas, D13).
- F5 (baixa, dependências de dev): `FINDING: packages/schema/package.json:50-58 - typebox 1.4.7 (latest 1.4.8), ata-validator 1.66.0 (1.66.1), @cfworker/json-schema 4.1.6 (4.1.8), omptype 18.22.2 (19.4.10), vitest 4.1.12 (5.1.2); target: latest GA (npm dist-tags, 2026-12-09); patches via Dependabot e majors pela política do repo (D4)`

### Notas (paridade, ou sem alvo SOTA com fonte; não são achados)

- N1: o `for…in` em `checks.ts:355`, `:424`, `:433` e `compiler.ts:133` vê chaves herdadas enumeráveis, igual ao código que o Ajv gera; valor vindo de JSON não tem chave herdada.
- N2: `deepEqual` não detecta ciclo (`checks.ts:590`), igual ao fast-deep-equal do Ajv.
- N3: `uniqueItems` com itens não escalares compara par a par (`checks.ts:508-527`). O Ajv recomenda `maxItems`, e isso entrou na seção Security.
- N4: recursão profunda por `$ref` recursivo faz o `check` lançar `RangeError`: é uma exceção, não trava o processo. A sonda P3 mostrou que `errors`, `validate`, `coerce` e `parse` também lançam, e `errors` bem antes do `check`; o README foi corrigido (D17). No consumidor, o `parse` roda dentro do `try` de `packages/agent/src/tool-calls/tool-call-execution.ts:99-135`, então a chamada da ferramenta volta como erro, sem derrubar o processo.
- N5: o fallback sem a flag `u` (`regex-cache.ts:14-18`) só estava documentado no JSDoc; a tarefa 4 o levou para o README.
- N6: um padrão inválido mesmo sem `u` lança no compile (paridade com o Ajv). Numa ferramenta MCP, isso faz toda chamada falhar. Um modo leniente como o `unresolvedRefs` é decisão de produto, fora do escopo.
- N7: o símbolo `RESTART` é lançado como controle de fluxo (`compiler.ts:72` e `:232`, capturado em `validator.ts:95-104`). É interno e coberto por testes.
- N8: o `Optional` é reconhecido por `instanceof` (`builders.ts:227`), então duas cópias do pacote não se reconhecem (já documentado em `packages/mcp/src/config-schema.ts:11`). E `obj()` com chave própria `__proto__` troca o protótipo de `props` (`builders.ts:224-231`); a entrada vem de código confiável.
- N9: os builders geram 2020-12. `tuple()` compilado com `draft: "7"` rejeita todo array não vazio: `prefixItems` é ignorado, e `items: false` proíbe qualquer item (sonda P5). Confirmada: com `draft: "7"`, até `["a", 1]` é rejeitado, e `[]` cai no `minItems`.
- N10: o `delta >> 1` do `Adapt` (`punycode.ts:58`) trunca para int32, mas não tem efeito: um delta acima de 2^31 já leva `n` acima de 0x10FFFF, o `fromCodePoint` lança e o `label/punycode.ts:50` captura (conferido).
- N11: no CHANGELOG, a 1.8.0 vem depois da 2.0.0; seções liberadas são imutáveis.
- N12: as versões listadas para a tabela de Benchmarks (`README.md:213-220`) diferem dos pins atuais. É um registro datado (D5).
- N13: a lista de erros não tem limite; quem a formata é o consumidor em `packages/ai`, fora do escopo.
- N14: com `unevaluated*`, o `annotateAny` avalia todos os ramos (`annotations.ts:155-167`), então o custo se multiplica em `anyOf` aninhado. A spec exige isso para coletar anotações; entrou na seção Security como tamanho e profundidade de schema.
- H1 (hipótese): o cache de checks é por objeto (`compiler.ts:83` e `:106`), e o `baseOf` é por identidade (`resolver.ts:48-50` e `:115`). Um objeto JS reutilizado em dois recursos com bases diferentes ficaria com a base do primeiro, e um `$ref` relativo dentro dele resolveria contra a base errada. A sonda P4 testa isso. Confirmada pela P4: virou o F7 (Não feito).

## Pesquisa (2026-12-09)

Fontes primárias, com a tarefa que cada uma sustenta:

- JSON Schema 2020-12 Core (tarefas 2, 3 e 7): <https://www.ietf.org/archive/id/draft-bhutton-json-schema-01.txt>. O §9.1.2 diz que, quando vários schemas se identificam pela mesma URI, "validators SHOULD raise an error condition"; o §8.2.2 diz que um validador "MAY raise an error" para o mesmo nome de âncora repetido num recurso.
- Ajv (tarefas 3 e 4):
  - `lib/compile/resolve.ts` no master, `checkAmbiguosRef`: lança "resolves to more than one schema", salvo cópias deep-equal;
  - guia de segurança, <https://ajv.js.org/security.html>: "By default, Ajv uses the regex engine built into Node.js. This engine has exponential worst-case performance"; as mitigações `maxLength` para `pattern` e `format`, `propertyNames` para `patternProperties` e `maxItems` para `uniqueItems` de itens não escalares; e o limite de profundidade para schemas não confiáveis;
  - docs de options, `code.regExp` (alvo pleno do F1).
- V8, <https://v8.dev/blog/non-backtracking-regexp> (2021-01-11): o motor linear só roda com flag experimental (D1).
- JSON-Schema-Test-Suite, pela API do GitHub e pelos tarballs de `codeload.github.com` (tarefa 5):
  - `commits/main`: `e2a68a15cd490750fd6b95e604e4054d7d978d1f`, 2026-11-16;
  - `branches/legacy`: `245a45abc90190c0bff04d97e6d2b541b4bb9f12`, 2026-11-03T20:51:23Z, com `tests/` e `remotes/`;
  - `compare/3f05891...legacy`: 4 commits à frente, 0 atrás, 27 arquivos (#1245 de docs, #1253, #1254 e #1249 de testes);
  - commits do `main` desde 2026-11-03: a migração do `unify` ("Remove the latest symlink because there aren't anymore tests", "Validation README (#1150)", "Drop output-tests for the unified suite (#1221)");
  - `validation/README.md` no `e2a68a1`: o algoritmo de `compatibility`, as `tags` de format e os `externalSchemas`, que "replaces the `remotes` directory used in previous versions of the test suite" e valem por caso de teste.
- dist-tags do registro npm (F5) e <https://endoflife.date/api/nodejs.json> (scorecard).

## Verificação

- Tarefa 1: `HEAD` e `origin/main` são os dois `2e2649f4e643e7df62b17261e817f09a24bcb4b8`, e o `origin/main` não andou depois do fetch. `npm ci --ignore-scripts` terminou com exit 0, e o `git status` ficou limpo.
- Tarefas 2 a 8: só leitura, edição, busca, `diff` e `biome format --write` nos arquivos `.ts` editados, que só quebrou duas linhas de `toThrow`. Nenhum teste rodou (D7). O LSP de TypeScript não sobe, porque o TypeScript 7.0.2 do repo não traz `tsserver.js`; a checagem de tipos fica com o `npm run check` do gate.
- Tarefa 4: o `rg` do plano acha as 4 mudanças. As 4 linhas do README com mais de 120 colunas já existiam no `HEAD` (58, 62, 69 e 286, que virou 325). A frase do Ajv foi conferida no texto da página, salvo em 2026-12-09.
- Tarefa 5, no `245a45a`:
  - `diff -r` vazio para `tests/draft2020-12`, `tests/draft7` e `remotes/` `baseUriChange`, `baseUriChangeFolder`, `baseUriChangeFolderInSubschema`, `draft2020-12`, `draft7` e `nested`;
  - `cmp` igual para `LICENSE`, `remotes/integer.json` e os 2 arquivos de `remotes/draft2019-09/`;
  - os testes citam 49 URLs distintas de `http://localhost:1234/`: 18 nomeiam um arquivo de `remotes/`, e todos estão na cópia; as outras 31 não têm arquivo no upstream, porque são identificadores que nunca são buscados;
  - contagens por `/tmp/jsts-count.mjs`, antes e depois (Feito, tarefa 5).
- Tarefa 7: `git diff -U0 -- packages/schema/CHANGELOG.md` só acrescenta linhas depois de `## [Unreleased]`.
- Tarefa 9, em `packages/schema`, com `VT` = `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run`:
  - vermelho do F2: `git diff HEAD -- src/compile/resolver.ts src/compile/compiler.ts > /tmp/schema-fix.patch` (154 linhas), `git apply -R` e `VT test/validator.test.ts test/builders.test.ts -t "ambiguous|recursive"`: exit 1, com 4 falhas, 4 passando e 54 pulados (`/tmp/schema-red.txt`). Na sonda `/tmp/schema-ambiguity-probe.mts`, os 5 casos (`$id`, `$anchor`, `$anchor` com `$dynamicAnchor`, `$id: "#foo"` do draft 7 e `$dynamicAnchor`) compilam sem erro, e o modo reject aceita o valor (`/tmp/schema-ambiguity-red.txt`);
  - verde do F2, depois do `git apply` de volta: exit 0, com 8 passando (`/tmp/schema-green.txt`). Na sonda, os 5 casos lançam `Ambiguous identifier <uri>: two different schemas claim it`; no modo reject, 4 dão `unresolved reference <ref>`, e a `$dynamicAnchor` dá o erro genérico do D12 (`/tmp/schema-ambiguity-green.txt`);
  - suíte nova, `VT test/validator.test.ts test/builders.test.ts test/conformance.test.ts`: antes do D16, exit 1, com 10 falhas, 8.546 passando e 9 falhas esperadas (`/tmp/schema-conf.txt`). Nenhuma saída cita `Ambiguous`, então a A1 vale. Depois do D16: exit 0, com 8.556 passando e 9 falhas esperadas (`/tmp/schema-conf-green.txt`);
  - guarda: com a entrada falsa `draft7/optional/content > a group the suite dropped > a test that no longer exists`, `VT test/conformance.test.ts -t "every known failure"` deu exit 1, e a diferença lista só essa entrada (`/tmp/schema-guard-red.txt`). Sem ela, exit 0 (`/tmp/schema-guard-green.txt`), e o `rg` confirma que a entrada saiu do arquivo;
  - bordas do D16, pela sonda `/tmp/schema-d16-probe.mts` (saída em `/tmp/schema-d16-probe.txt`):
    - seguem válidos os casos de `iri` com IPv6, IPvFuture, userinfo, `@` no caminho, `mailto:a@b@c` e `http:foo`, e os de `iri-reference` vazio, `a/b:c`, `/a:b`, `?a:b`, `#a:b`, `./â:b`, `a:b` e `//host:80/p`;
    - colchetes na query e no fragmento passam a ser rejeitados, como o formato `uri` já fazia, e `1http://example.com` como `iri-reference` também;
    - `isMultiple` dá `false` para `1e20` com 3 e para `2**60` com 1000, e `true` para `3e20` com 3, `2**60` com 16, `-6` com 3, `12391239123` com `1e-8` e `0.0075` com `0.0001`;
  - `biome format --write` e `biome lint` nos 3 arquivos de `src/` do D16: nada a corrigir.
- Tarefa 10, sondas em `/tmp/schema-probes.mts` (Node v24.22.3, importando `src/` direto), com a saída em `/tmp/schema-probes.txt`:
  - P1 (A4): os 21 formatos contra 32 entradas adversariais de 100.000 caracteres (repetições de `a`, `1.`, `0:`, `a@`, `%41`, `~0/`, `{`, `(a`, `\`, `[`, `xn--`, `http://`, data e hora, duração e aspas, entre outras). O pior caso foi 3,51 ms (`regex` com `a.` repetido), e todos os outros ficaram abaixo de 2 ms, contra o limite de 50 ms. A A4 vale para essas entradas; não é prova de linearidade;
  - P2 (F1): o `pattern` `^(a+)+$` com `"a".repeat(k) + "!"` levou 4,8 ms com k = 20, 727 ms com k = 28, 2,9 s com k = 30 e 11,7 s com k = 32, cerca de 4 vezes a cada 2 caracteres;
  - P3 (N4), por bisseção num nó `{ child }` recursivo: o `RangeError` vem a partir de cerca de 3.100 níveis no `check` de um valor válido, 1.200 no `errors`, 1.500 no `validate`, 1.400 no `parse` (com `coerce: true`) e 74.000 no `coerce`. Os números variam com o JIT: na primeira passada, com 1.000 níveis e a função ainda fria, o `errors` já lançou. Com 100.000 níveis, `check` e `errors` lançam `RangeError`;
  - P4 (H1): com um objeto `{ $ref: "item" }` compartilhado entre dois recursos cujos `item` são string e número, o resultado foi `true, false, false, true`, contra `true, false, true, false` esperado. Com dois objetos iguais e distintos, deu o esperado (F7);
  - P5 (N9): `tuple([str(), num()])` aceita `["a", 1]` no 2020-12 e rejeita os 4 arrays testados no draft 7;
  - P6 (H2): nos dois drafts, `{p:"s"}` deu `false` e `{p:1}` deu `true`, o inverso do que a raiz pede; `q`, pelo `#foo`, deu o esperado (N15).
  - Os trechos da spec citados no F7 e na N15 foram lidos nos textos do IETF baixados em 2026-12-09 (`draft-bhutton-json-schema-01` e `draft-handrews-json-schema-01`).
- Tarefa 11, em `packages/schema`, com o mesmo `VT`:
  - revisores: o `code-reviewer` (gemini-4-hydrogen xhigh) deu `changes-requested`, e o `test-reviewer` (gemini-4-carbon high) deu `gaps`, os dois sobre o head `4d2c4b710`. A triagem está no D20;
  - o CR1 foi reproduzido pela sonda `/tmp/schema-review-probe.mts` (saída em `/tmp/schema-review-probe-before.txt`): com dois `$anchor: "item"` na raiz, o modo reject deu `false` para `["s"]` e para `[1]`. A mesma sonda deu os valores que os testes novos fixam;
  - vermelho do CR1, com os testes novos e sem a correção: `VT test/compile/ambiguous-identifiers.test.ts test/validator.test.ts` deu exit 1, com 1 falha ("pass over an ambiguous $anchor in the dynamic scope with unresolvedRefs: reject", `expected false to be true`) e 54 passando (`/tmp/schema-cr1-red.txt`);
  - verde: com a correção, esses dois arquivos e o `builders.test.ts` deram exit 0, com 65 passando (`/tmp/schema-cr1-green.txt`). Com os testes do TR4, `test/formats/iri.test.ts` e `validator.test.ts` deram exit 0, com 53 passando (`/tmp/schema-tr4-green.txt`);
  - mutação: o `/tmp/schema-mutate.py` aplica uma mutação por vez, roda os testes focados e restaura o arquivo. Os 10 mutantes morreram (`/tmp/schema-mutations.txt`), e o `git diff --stat` ficou igual antes e depois:
    - no resolver: M1 (o `$id` com fragmento deixa de reivindicar a âncora), M2 (passa a reivindicar o documento, contra o D11), M3 (a âncora ambígua resolve para o primeiro dono), M4 (o `dynamicAnchor()` ignora a ambiguidade) e M5 (o CR1 revertido);
    - no `BreaksIriGrammar`: M6 (só `[` depois da autoridade), M7 (`@` repetido no valor inteiro) e M8 (`:` antes de qualquer `/`);
    - no `isMultiple`: M9 (o atalho do quociente até 2^53 seguido do caminho decimal, a opção que o D16 rejeitou) e M10 (a correção do D16 revertida);
  - o `biome format --write` reformatou o teste novo de ambiguidade antes do vermelho e não mudou os outros arquivos. O `biome check` do `resolver.ts` não achou nada. O `tsc --noEmit` da raiz deu os mesmos 1.146 erros, todos em `ai`, `agent` e `coding-agent` (sem os dados de modelos), e nenhum em `packages/schema`;
  - o `doces.py --base origin/main` da skill doces-ou-travessuras deu DOCE, sem achados (`/tmp/schema-doces.txt`);
  - commits `e4335ef98` (CR1 e os testes de ambiguidade) e `1cb40d906` (TR4). O `validator.test.ts` ficou com o conteúdo do `origin/main` mais o teste do `multipleOf` (684 linhas), e a pasta `test/` segue com 7 arquivos de código;
  - lints do `run-static.sh`, no worktree, antes do commit do README e deste registro (D21):
    - o markdownlint-cli2 0.24.1, a versão fixada em `scripts/ci/markdownlint/package.json`, com o `scripts/ci/markdownlint.jsonc`, deu exit 1 com 8 erros MD010 no README, os mesmos 8 do `origin/main`. Depois da troca dos tabs, deu exit 0 no README e neste registro;
    - o `check-refs.py` deu exit 1 (`missing skill system` e `missing skill swarm-orchestration`, na nota do spawn da U3 e no D10), e o `residuo.py --root .`, exit 1 (uma linha sem exceção, a do F5). Os dois deram exit 0 depois das três frases reescritas;
    - o `criterio2.py` e o `core_scope.py` deram exit 0.
- Tarefa 12, o gate único no head commitado, numa chamada do `git-deliver gate --base main`, que grava a prova desse head. Os checks, em ordem (D19):
  - `build`: `npm run build`;
  - `check`: `npm run check`;
  - `test`: `TMPDIR=/tmp ./test.sh`;
  - `coverage`: `bash /tmp/schema-coverage.sh`, a cobertura v8 de linhas de cada fonte TS que o diff muda em `packages/schema/src`, com mínimo de 80% por arquivo;
  - `local-ci`: `bash scripts/ci/local.sh` (ci-static com o `run-static.sh`, ci-security e instruction-budget);
  - `structure`: `python3 /tmp/schema-structure-new.py`, o `structure.py` no repo inteiro, falhando só com violação num arquivo ou pasta do diff. Antes do gate, ele achou 13 violações, todas antigas e fora do diff (`apps/`, `bench/` e o `highlight.min.js` vendorizado), e o `structure.py` sozinho sai com código 1 por elas;
  - `affects`: `python3 bench/run.py affects --base origin/main --head HEAD`, que deu `functional` antes do gate.
  - Os resultados ficam no corpo do PR, e não num commit novo: um commit depois do gate mudaria o head da prova.
  - Primeira rodada, no `efdc1e0f6`, pelo `gate-runner` (gemini-4-carbon high), das 23:50Z às 23:59Z:
    - `build` 0 (6,5 s), `check` 0 (29,8 s), `test` 0 (329,0 s), `coverage` 0 (1,4 s), `structure` 0 (0,7 s) e `affects` 0 (0,1 s, `functional`);
    - `local-ci` 1 (182,8 s): o `ci-static` falhou só no passo `markdownlint (changed)`, com MD034 no README da suíte vendorizada (D21). O `ci-security` (81 s) e o `instruction-budget` (1 s) passaram;
    - na cobertura, o `checks.ts` deu 99,61% das linhas, o `compiler.ts` 97,91%, o `resolver.ts` 97,32% e o `iri.ts` 100%. O `iri-reference.ts` não apareceu na tabela: quando detecta um agente, o vitest 4.1.12 liga o `skipFull` do reporter `text` e esconde o arquivo com 100% em tudo. O agregado de `formats/uri` (21 de 23 ramos, contra 17 de 19 do `iri.ts`) mostra que ele foi medido. Depois disso, o `/tmp/schema-coverage.sh` passou a listar cada arquivo pelo `json-summary`. Rodado assim antes do commit da correção, com os mesmos fontes, deu exit 0 e 100% das linhas no `iri-reference.ts`;
    - o `structure` deu 366 violações e nenhuma no diff: as 13 antigas, versionadas, e 353 na saída de build que o git ignora (`packages/*/dist` e `packages/env/daemon/target`), criada pelo build e pelos testes do próprio gate;
    - a correção do MD034 entrou num commit novo, e o gate final roda no head novo.

## Surpresas

- A lane U3 (`bg-c4577e9e`, `swarm-worker` em gemini-4-neon high) terminou em 7 s, sem nenhuma chamada de ferramenta: "Antigravity quota exceeded for gemini-4-neon-high. Resets at 2026-12-09T23:02:48.666Z". Pelo D9, a sessão principal fez as tarefas 5 e 6.
- O `main` da JSON-Schema-Test-Suite foi reescrito em 2026-11-03 pela entrada da branch `unify`. As pastas `tests/` e `remotes/` deram lugar a `validation/tests/`: um arquivo por keyword para todos os dialetos, com `compatibility`, `tags` e `externalSchemas` por caso de teste. O layout antigo segue na branch `legacy` (`245a45a`).
  - A premissa do F4 ("15 commits mexem em tests/draft2020-12 ou tests/draft7") contou os commits da migração no histórico reescrito, e não correções do layout antigo. Do `3f05891` até a `legacy` são 4 commits: 1 de docs e 3 com testes.
- A cópia antiga de `remotes/draft2019-09/` tinha só os 2 arquivos que os testes citam. O `rsync --delete` da pasta inteira, como o plano mandava, trouxe 17 arquivos que nenhum teste cita, e eles foram removidos (D15).
- A suíte nova trouxe 5 defeitos (10 testes, nos dois drafts), todos em testes opcionais, como a A2 previa: 1 de `multipleOf` com inteiros acima de 2^53 e 4 dos formatos `iri` e `iri-reference`. Todos cabiam no D3, e o D16 os corrigiu neste PR.

## Log de decisões

O plano é um arquivo da sessão. Por isso as decisões que valem para o código ficam copiadas aqui.

- D1: o ReDoS (F1) fica documentado numa seção Security do README, sem código nem dependência. Motivo: o Ajv e o README deste pacote ("needs no dependencies"); o motor linear do V8 é experimental. Rejeitadas: a opção `regExp` injetável (abstração sem consumidor, e exige dividir o `coerce.ts` de 799 linhas) e um motor linear no `packages/ai` (dependência nova, vetting, binário Bun). Decidido pela recomendação com bypass ligado; pode ser vetado.
- D2: o identificador ambíguo vira erro, respeitando `unresolvedRefs`:
  - no modo padrão, o compile lança `Ambiguous identifier <uri>: two different schemas claim it`;
  - com `"reject"`, só os `$ref` para essa URI rejeitam valores, com `unresolved reference <ref>`;
  - duplicata deep-equal e o mesmo objeto reutilizado continuam válidos.
  - Rejeitadas: "sempre lançar", porque derruba toda chamada de uma ferramenta MCP, contra o motivo de `packages/ai/src/utils/validation.ts:14-16`; e "manter", porque deixa a validação errada em silêncio. Decidido pela recomendação com bypass ligado; pode ser vetado.
- D3: re-vendorizar a suíte no SHA do HEAD do `main` resolvido na execução. Teste novo que falhar: defeito com correção de até 40 linhas é corrigido test-first neste PR; diferença de draft num format opcional, ou recurso já listado em "Not supported", entra em `KNOWN_FAILURES` com motivo; qualquer outro caso para e vai ao dono. O alvo de SHA foi adaptado pelo D13.
- D4: os patches de dev (typebox, ata-validator, @cfworker/json-schema) ficam para o PR semanal agrupado do Dependabot (`.github/dependabot.yml:19-36`, cooldown de 7 dias). Os majors (vitest 5, omptype 19) seguem a regra do repo de ignorar major (`dependabot.yml:33-36`). O conflito com o alvo "latest GA" é reportado, não sobrescrito.
- D5: as tabelas de Benchmarks ficam como registro datado. Só a linha 7 do README segue a suíte nova, e uma frase passa a dizer em que commit da suíte a tabela foi medida. A contagem no `3f05891` foi conferida: 1.298 core do 2020-12, 925 core do draft 7 e 895 de format do 2020-12.
- D6: sem entrada em `docs/ADR.md`. O D2 é correção de comportamento do pacote alinhada à spec, e as auditorias soteiros de codemode e ai também não abriram ADR. O registro fica no CHANGELOG e neste arquivo.
- D7: checks só no fim (regra do dono de 2026-12-02 e o contrato). O vermelho é observado na tarefa 9, revertendo só o patch da correção.
- D8: a entrega usa o subagente git-delivery: PR aberto, sem merge, sem bench-pr e sem waiver.
- D9: as unidades independentes rodariam em lanes `swarm-worker` no Gemini: U1 (tarefas 2 e 3), U2 (4) e U3 (5 e 6). Sem cota, a sessão principal implementa, porque o diff é pequeno e a regra do dono veda Claude.
- D10: a U1 e a U2 ficaram com a sessão principal, sem lane. A skill swarm-orchestration, do harness pessoal, põe no nível da sessão a unidade de alto risco que muda contrato público, e as edições eram menores que os briefs. A U3 foi ao Gemini e caiu por cota (Surpresas).
- D11: a detecção usa um mapa próprio, `claims`. Um `$id` com fragmento grava o documento em `resources` sem ser dono dele (`resolver.ts:144-145` no worktree), então detectar no próprio mapa de busca acusaria conflito falso com o `$id` simples do ancestral. Os mapas de busca mantêm a semântica antiga: o último vence.
- D12: o `$dynamicRef` falha fechado no modo reject. O `dynamicLookup` (`compiler.ts:237-249`) lia o mapa `dynamicAnchors` direto, sem passar pelo `find()`. O mapa ficou privado, e o `dynamicAnchor()` dá `{ not: {} }` para a URI ambígua. O teste fixa só que há erro, porque o texto dele vem do explain do `$dynamicRef`, não do `unresolved reference`.
- D13: o AC6 foi adaptado. A cópia segue a cabeça da branch `legacy` (`245a45a`), o último commit do layout que o `test/suite.ts` lê, e não o `main` (`e2a68a1`). O layout unificado do `main` pede um runner novo: filtro de `compatibility`, `tags`, `externalSchemas` por caso e chaves de `KNOWN_FAILURES` por dialeto. Esse port é outro trabalho, ficou como F6, e o plano aprovou só a troca da cópia ("trocar a cópia local da JSON-Schema-Test-Suite por outro commit do upstream, sem editar nada"). Decidido com bypass ligado; pode ser vetado.
- D14: a guarda usa o nome que o laço já monta. O `Set` se enche durante a coleta, e o vitest coleta todos os `describe` antes de rodar o primeiro teste. Assim, o formato do nome fica num lugar só.
- D15: o subconjunto de remotos segue o README das fixtures ("the documents those tests reference"): pastas inteiras onde a cópia antiga já era inteira, e só os 2 arquivos citados em `remotes/draft2019-09/`.
- D16: as 5 falhas da suíte nova são defeitos com correção de até 40 linhas. Pelo D3, entram neste PR, com os testes vendorizados como vermelho.
  - `multipleOf`: dois inteiros vão só pelo `%`, exato no valor do double, como pede o comentário do teste da suíte ("the check must not rely on the quotient"). Mudança de comportamento: `2**60` deixa de ser múltiplo de 1000 (resto 976), embora o `JSON.stringify` imprima esse valor como `1152921504606847000`; o validador julga o número que recebe. Rejeitada: limitar o atalho do quociente a 2^53 e cair no caminho decimal, que fecharia também o caso fracionário. Esse caminho usa a menor representação do double e daria `false` para `2**60` com `multipleOf: 16`, que é múltiplo.
  - IRI: as três regras da RFC 3987 que o `URL.canParse` não aplica ficam numa função só, usada pelos dois formatos antes do parser. Os colchetes são rejeitados em tudo depois da autoridade (caminho, query e fragmento), porque `ipchar`, `iquery` e `ifragment` não têm `[` nem `]`, e o formato `uri` do pacote já fazia assim.
- D17: a sonda P3 mostrou que o bullet de recursão da seção Security, escrito na tarefa 4, falava só do `check`, enquanto `errors`, `validate`, `coerce` e `parse` também lançam, e `errors` já com 1.000 níveis na primeira passada. O bullet foi corrigido neste PR (`README.md:234-236`), porque o texto é deste PR e o `packages/ai` usa o `parse`. O número do README é o de 1.000 níveis, o menor observado.
- D18: os 3 commits locais foram feitos no começo da tarefa 11, para os revisores lerem `origin/main..HEAD`: `b0576d582` (D2, com só a entrada do D2 no CHANGELOG), `505a883db` (suíte, guarda, D16 e o resto do CHANGELOG) e `0449794d3` (README e este registro, emendado até o `4d2c4b710`). Pela cota do gemini-4-neon-high, o `code-reviewer` rodou em gemini-4-hydrogen xhigh e o `test-reviewer` em gemini-4-carbon high. A primeira tentativa, por volta de 22:30Z, caiu por cota. Os dois rodaram de novo às 23:03:44Z, depois do reset, sobre o `4d2c4b710`.
- D19: o gate do AC11 ganhou dois checks e uma prova.
  - A cobertura v8 dos fontes TS alterados, porque o diff-cover do `local.sh` só lê Python (lição do #566).
  - O `structure.py` filtrado pelo diff, porque o repo inteiro já tem 13 violações e o AC11 pede "sem violação nova".
  - O `npm run build` vem antes, porque o `tsc` do `npm run check` precisa dos dados de modelos que ele gera (sem eles, 1.146 erros, todos fora de `packages/schema`), e os testes do Chord e do Durable leem o `dist/`.
  - Todos rodam numa chamada do `git-deliver gate`, e o `ship --no-merge` do git-delivery reaproveita a prova no mesmo head, sem rodar tudo de novo.
- D20: triagem da revisão da tarefa 11, num relatório só, depois dos dois revisores.
  - CR1 (média, confirmado pela sonda, regressão deste PR): corrigido test-first. Só a `$dynamicAnchor` ambígua rejeita, porque o JSON Schema 2020-12 Core §8.2.3.2 troca o alvo do `$dynamicRef` pelo recurso mais externo do escopo dinâmico "that defines an identically named fragment with "$dynamicAnchor"". Um `$anchor` nunca entra nessa busca.
  - CR2 (baixa, confirmado): virou o F8, sem correção. Antes deste PR, toda duplicata sobrescrevia em silêncio, então não é regressão. A correção parcial depende da ordem de carga, e a completa muda o D2. As duas ficaram abaixo da regra de mais de 90% de certeza do dono. O README passou a dizer que uma chave de `schemas` não reivindica nada.
  - CR3 (hipótese, confirmada como limite): a indexação preguiçosa é de propósito (`resolver.ts:19-22`). O README e os limites do D2 dizem quando a checagem roda.
  - TR1 a TR5 aceitos, como testes novos:
    - os testes de ambiguidade saíram do `validator.test.ts`, que passaria de 800 linhas (764 mais uns 70), para `test/compile/ambiguous-identifiers.test.ts`;
    - as bordas de IRI foram para `test/formats/iri.test.ts`, e a pasta `test/` segue com 7 arquivos de código;
    - pelo D12, o TR5 fixa o `path` e a `keyword` do `$dynamicRef` no recurso da âncora ambígua, sem o texto.
  - Os commits novos vêm depois do `4d2c4b710`, porque o rebase é proibido: um `fix(schema)` para o CR1 e os testes de ambiguidade, outro `fix(schema)` para as bordas do TR4 e um `docs(schema)` para o README e este registro.
  - Decidido com bypass ligado; pode ser vetado.
- D21: o `run-static.sh` passa o markdownlint nos arquivos `.md` inteiros do diff, e o `check-refs.py` e o `residuo.py` em todo o `docs/`. Por isso, este PR corrige o que esses lints acham nos documentos que ele muda.
  - O README do pacote tinha 8 tabs nos blocos de código (MD010, linhas 26-28 e 105-109), os mesmos do `origin/main`. Viraram 2 espaços, a indentação mais comum nos outros READMEs do repo.
  - O README da suíte vendorizada (`test/fixtures/json-schema-test-suite/README.md`) tinha uma URL nua na linha 3 (MD034), também do `origin/main`. A checagem da tarefa 11 passou o markdownlint só no README do pacote e neste registro, e a primeira rodada do gate achou o erro. A URL ganhou `<>`.
  - Este registro citava o caminho de uma skill do harness pessoal, uma skill entre crases e o escopo npm de um pacote de terceiros. As três frases foram reescritas sem mudar o sentido, em vez de ganhar exceção no `scripts/refs-allow.txt` ou no `scripts/ci/lint/residuo/residuo-allow.txt`.
  - Decidido com bypass ligado; pode ser vetado.
- Suposições:
  - A1 (~90%): nenhum teste da suíte oficial tem dois schemas diferentes com a mesma URI numa compilação. Confirmada na tarefa 9: nenhuma saída da suíte cita `Ambiguous`.
  - A2 (~85%): a suíte nova traz poucas falhas, concentradas nos formats opcionais. Confirmada na tarefa 9: 10 falhas, todas em testes opcionais (D16).
  - A3 (~95%): nenhum consumidor interno compila schema com `$id` repetido. O único `$id` fora do pacote é a raiz gerada em `packages/coding-agent/scripts/generate-schemas.ts:140`.
  - A4 (~80%): os formatos são lineares. Confirmada pela sonda P1 para 32 entradas adversariais de 100.000 caracteres, com pior caso de 3,51 ms.
  - A5 ⚠ (~60%): as lanes, os revisores, o gate-runner e o git-delivery dependem da cota do Gemini. Sem cota, escrita e gate ficam com a sessão principal; revisão e entrega esperam e são reportadas como bloqueadas, sem fallback Claude. Na tarefa 11, os revisores caíram por cota por volta de 22:30Z e rodaram depois do reset, às 23:03:44Z.
  - A6 (~90%): o conflito com o #556 se limita ao `## [Unreleased]` do CHANGELOG.
  - A7 (~75%): o D2 entra em `### Fixed`, não em `### Breaking Changes`, como o CHANGELOG 2.1.0 fez com uma mudança de erro lançado.

## Resultados

- Tarefas 9 e 10: vermelho e verde de cada correção, a suíte nova e as sondas P1 a P6 (Feito e Verificação).
- Tarefa 11: os dois revisores rodaram. O CR1 foi corrigido, o CR2 virou o F8, o CR3 virou um limite documentado, e o TR1 a TR5 viraram testes (D20).
- Tarefas 12 a 14: o resultado do gate, o número do PR e o veredito do `plan-reviewer` ficam no corpo do PR e no relatório final da sessão, e não aqui, porque um commit depois do gate mudaria o head da prova (D19).

## Fechamento 2026-12-11

Fechamento dos itens abertos deste registro, no worktree `fix/soteiros-close-schema-2026-12-11`, sobre `origin/main` `85dcb369b` (o #582 já integrou o PR desta auditoria, sem veto do dono). Classes: (a) já resolvido no HEAD ou aceito; (b) defeito aberto com alvo estável e fonte; (c) pede decisão do dono ou A/B medido; (d) nota, preferência de projeto sem alvo estável com fonte; (e) não avaliado no registro. Os itens (b) corrigidos têm teste vermelho antes da correção e verde depois. Os comandos de teste rodam em `packages/schema`, com `VT` = `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run`.

A âncora `resolver.ts:244` do pedido já não existe: no HEAD a linha 244 é o fim de `ambiguity()`, e a lógica do F7 e do F8 está em `baseFor()` (`:57`) e em `ensureIndexed()` (`:81`).

| Item (linha do registro) | Classe | Evidência |
|:-|:-|:-|
| Tarefas 12 a 15: gate, PR, plan-reviewer, memória (l.25-28) e Resultados das tarefas 12 a 14 (l.281) | (a) | o #582 (`e8433dfdb`) integrou o PR depois do gate; essas caixas eram a trilha do PR antigo, e o resultado do gate ficou no corpo dele |
| F6, runner no layout antigo da suíte (l.51) | (b), corrigido | o `test/fixtures/json-schema-test-suite/` vem de um commit fixado no seu `README.md` (cópia do GitHub, sem submódulo nem tarball); o pin foi trocado do `245a45abc` (branch `legacy`, layout antigo) para o `c03f61e29` (2026-12-09, `main`, layout unificado `validation/tests/`, sem `proposals/`). `test/suite.ts` lê o layout novo: `compatibility` (algoritmo do README da suíte, "Compatibility matching") filtra os casos por draft (7 e 2020), `tags: ["format-assertion"]` liga `formats` no caso (os demais tratam `format` como anotação), `externalSchemas` entra por caso em `schemas` junto dos meta-schemas oficiais (o escopo por caso que a suíte exige); `test/conformance.test.ts` e `test/bench/measurements/conformance.ts` (seções core, optional e format por grupo) seguem o mesmo contrato. Antes: 8.494 passando, 9 falhas esperadas, 0 ignorados (8.503). Depois: 8.446 passando, 33 falhas esperadas, 0 ignorados (8.479; a suíte nova reorganizou os casos, 4.239 em vez de 4.251). Triagem das 28 falhas do primeiro run: 3 são renomeações da suíte (`with with` virou `with`; `cross-draft` ganhou sufixo `(7)`, `(2019)`, `(2020)` por caso), 4 são o limite já conhecido do `cross-draft` (um `$ref` para documento de outro draft é avaliado com o draft do compile; a suíte nova tem 2 casos por draft, antes 1), e 22 são `optional/bignum` (11 por draft, casos novos): números são doubles e o `JSON.parse` do runner arredonda o limite e o valor acima de 2^53 antes do validador vê-los, então o caso não é representável; é recurso não suportado de propósito (precisão arbitrária), entrou na lista de falhas esperadas com o motivo. Nenhum defeito real do validador apareceu |
| F7, objeto reutilizado sob duas bases (l.54) | (b), corrigido | `resolver.ts:57-63` (`baseFor` devolve a base de quem chama quando o nó não tem `$id`) e a classe `BaseCache` em `compile/compiler.ts` (cache de checks por objeto e base, `compiler.ts:118-119` e `:172-178`; em arquivo próprio ela passava do orçamento de 10 arquivos do grafo do export `.`, `scripts/dependencies/check-entry-graphs.mjs`). Teste: `test/compile/shared-schema-objects.test.ts`. Vermelho, sem a correção: 6 falharam e 1 passou (`resolves a relative $ref against each resource` nos dois drafts, `gives the answer of two equal copies` nos dois, `explains an error...`, `coerces...`); verde: 7 passaram. Limite que fica: um descendente com `$id` relativo dentro do objeto compartilhado segue com a base da primeira indexação |
| F8, `load()` não reivindica a chave de `schemas` (l.57) e limite do D2 sobre o documento de `schemas` cujo URI um `$id` do schema também declara (l.69) | (b), corrigido | `resolver.ts:76-82` e `:116-121`: a chave reivindica o documento no `ensureIndexed()`, salvo se o documento tem `$id` próprio (JSON Schema 2020-12 Core §9.1.2, e §8.2.1 para a URI-base). Testes em `test/compile/ambiguous-identifiers.test.ts`, bloco "ambiguous identifiers with options.schemas". Vermelho: 3 falharam e 8 passaram (`throw when a document with an $id takes the URI of another document's key`, `throw when the schema's own $id takes...`, `reject only the values...`); verde: 11 passaram. A suíte oficial, no pin antigo, seguia em 8.494 passando e 9 falhas esperadas (contagem atual na linha do F6) |
| N15, `$id` com fragmento num descendente (l.60) | (d) | a spec não define o caso (draft 7 §8.2.3 em aberto; 2020-12 §8.2.1 proíbe fragmento não vazio no `$id`, então o schema é inválido) |
| Limite D2, `isResource()` por identidade no modo reject (l.65) | (d) | só afeta o escopo dinâmico no modo reject, que já é o caminho degradado; nenhuma fonte diz o que o escopo dinâmico faz com um recurso ambíguo |
| Limite D2, ambiguidade que só aparece ao carregar um documento (l.66) | (d) | é a carga preguiçosa de propósito (`resolver.ts:19-22`); no modo padrão o compile lança, e só o modo reject, opcional e não prescrito pela spec, mantém o resultado anterior |
| Limite D2, dois objetos cíclicos distintos no `deepEqual` (l.67) e N2 (l.118) | (d) | paridade com o fast-deep-equal do Ajv; continua sendo erro no compile |
| Limite D2, erro genérico da `$dynamicAnchor` ambígua no modo reject (l.68) | (d) | só o texto da mensagem; `ambiguous-identifiers.test.ts` fixa que há erro, e nenhuma fonte fixa o texto |
| Limite D2, raiz sem `$id` fora do `claims` e `$id: "#"` (l.70) | (d) | a spec não diz qual schema ganha o `$id: "#"` (a fragmento vazio é a própria URI-base), e o caso já falhava assim |
| Limite D2, indexação preguiçosa (l.71, CR3) | (a) | o README diz quando a checagem roda (`README.md:122-129`); é decisão de desempenho do D2 |
| Limite D16, `multipleOf` fracionário acima de 2^53 (l.73) | (d) | a spec só pede "divisão inteira" e não define a aritmética de doubles; o teste da suíte fixa a semântica decimal, e o D16 mostrou que o caminho decimal erra inteiros exatos. Sem alvo estável |
| Limite D16, `[` e `]` no userinfo do `iri` (l.74) | (b), corrigido | RFC 3987 §2.2 (`iuserinfo` não tem `[` nem `]`). `src/formats/uri/iri.ts:62-64`. Testes em `test/formats/iri.test.ts` (`rejects a bracket in the userinfo` para `iri` e `iri-reference`, mais o caso que segue válido, o host `[::1]` depois do userinfo). Vermelho: 2 falharam e 5 passaram; verde: 7 passaram |
| Cópia de `skills/` do harness na raiz do worktree (l.75) | (a) | o `git status` do worktree novo estava limpo; o arquivo foi removido na época e não é do pacote |
| F1, motor de regex linear injetável (l.79 e l.105) | (c) decidido | Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem consumidor, o motor linear do V8 é experimental e um motor de terceiros é dependência nova. O risco segue documentado em `README.md:221-230`. Sem código |
| F5, bumps de devDependencies (l.80 e l.113) | (c) decidido | em 2026-12-11, `npm view`: `typebox` 1.4.7 para 1.4.9 e `@cfworker/json-schema` 4.1.7 para 4.1.8 (o `ata-validator` 1.66.1 já está no pin). Patches (`typebox` 1.4.9, `@cfworker/json-schema` 4.1.8): Decidido pelo orquestrador em 2026-12-11 (delegação do dono): vem pelo Dependabot, com o cooldown de 7 dias do repositório (política de cadeia de suprimentos). Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. Majors: decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem bump de major neste objetivo (o Dependabot ignora majors por política; o vitest toca a infraestrutura de teste do repo inteiro). Sem código |
| Tabelas de Benchmarks, N12 (l.81 e l.128) | (d) | registro datado (D5); a frase do README diz em que commit da suíte foram medidas |
| N1, `for…in` (l.117) | (d) | paridade com o código que o Ajv gera; valor de JSON não tem chave herdada |
| N3, `uniqueItems` com itens não escalares (l.119) | (a) | o README diz para limitar com `maxItems` (`README.md:231`) |
| N4, recursão profunda (l.120) | (a) | o README documenta o `RangeError` de `check`, `errors`, `validate`, `coerce` e `parse` (`README.md:234-236`); é exceção capturada em `tool-call-execution.ts`, e o limite é o do motor |
| N5, fallback sem a flag `u` (l.121) | (a) | `README.md:245` |
| N6, padrão inválido lança no compile (l.122) | (c) decidido | Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/compile/invalid-patterns.test.ts`). Com `unresolvedRefs: "reject"`, um `pattern` ou uma chave de `patternProperties` que não é regex deixa de lançar no compile e falha só no lugar dele: o `pattern` rejeita toda string e o `patternProperties` rejeita todo objeto que tem uma propriedade (o objeto vazio e os outros tipos passam, como na spec); as demais palavras do mesmo schema continuam valendo. O modo padrão segue lançando. Implementação: `Compiler.regex()` e `Compiler.patternEntries()` (`compile/compiler.ts`), usados pelo compile, pelo `errors()` (`explain.ts`) e pelo `coerce()` (`coerce.ts`), para o `errors()` e o `parse()` não lançarem depois do compile. Vermelho, sem a correção: 5 falharam e 1 passou (`SyntaxError: Invalid regular expression: /(/: Unterminated group`; o que passou é o modo padrão lançando); verde: 6 passaram. Escolha de borda registrada: a spec não define regex inválida, então o "falha fechado" por tipo (string, objeto com propriedade) é decisão desta correção. Consumidor atualizado na integração (gate de 2026-12-11): o teste de sondagem do `packages/ai` (`test/utils/validation-probes.test.ts`, caso `mcp-invalid-regex`), que fixava o contrato antigo (THROW `Invalid regular expression` em toda chamada da ferramenta), passou ao novo: `{"s":"y"}` rejeita em `s` e `{}` passa; o `CHANGELOG.md` do `ai` registra a mudança para quem valida argumentos de ferramenta MCP |
| N7, `RESTART` como controle de fluxo (l.123) | (d) | interno e coberto por testes; nenhuma fonte o proíbe |
| N8, `obj()` com chave `__proto__` (l.124) | (b), corrigido | `builders.ts:224-231` trocava o protótipo de `props` e deixava a chave em `required` (a sonda mostrou `properties` sem a chave). ECMAScript: `JSON.parse` cria a chave como própria, e o `props[name] = ...` aciona o setter de `__proto__`. Teste: `test/builders.test.ts`, `keep a property named __proto__ as an own property of the schema`. Vermelho: `expected [ 'a' ] to deeply equal [ '__proto__', 'a' ]`; verde: 11 passaram. A metade do `Optional` por `instanceof` entre duas cópias do pacote é (d): já documentada em `packages/mcp/src/config-schema.ts:11` |
| N9, `tuple()` com `draft: "7"` (l.125) | (d) | os builders emitem 2020-12 (`README.md:64`); nenhuma fonte manda o builder emitir draft 7 |
| N10, `delta >> 1` do `Adapt` (l.126) | (d) | sem efeito observável, conferido na auditoria (o `fromCodePoint` lança antes) |
| N11, ordem das versões no CHANGELOG (l.127) | (d) | `CHANGELOG.md:32-34` (2.0.0 antes da 1.8.0): seção liberada é imutável (`check:released-changelogs`) |
| N13, lista de erros sem limite (l.129) | (d) | quem a formata é `packages/ai`; limitar muda o texto que o modelo vê, e nenhuma fonte fixa o limite |
| N14, `unevaluated*` avalia todos os ramos (l.130) | (a) | `README.md:232-233` |
| H1 e H2 (l.131 e l.178) | (a) | viraram F7 (corrigido acima) e N15 |
| Scorecard: Node LTS mais nova (l.90) | (d) | `engines` e CI em Node 22 são política do repo (maintenance até 2027-04-30) |
| Scorecard: `coerce.ts` com 799 linhas, `test/` e `src/formats/` com 7 arquivos (l.91) | (d) | `wc -l`: 799; `test/` tem 7 arquivos de código e `src/formats/` tem 7 (`structure_changed.py` sem violação neste lote). No teto, mas dentro do limite; este lote não acrescentou arquivo a esses dois |
| Scorecard: entrega e supply chain, "não avaliada neste pacote" (l.99) | (e), avaliada: (a) | `.github/dependabot.yml:19-36` cobre o `npm` do monorepo (cooldown de 7 dias, majors ignorados); `.github/workflows` tem `ci`, `ci-security`, `dependency-review`, `npm-audit`, `scorecard`, `codeql` e `publish`; `package.json` do pacote fixa versões exatas (`npm run check:pinned-deps`) |
| Observabilidade e Web UI "não se aplica" (l.97 e l.100) | (a) | biblioteca pura, sem I/O nem interface; nada em aberto |
| D1, D2, D13, D20 e D21 "pode ser vetado" (l.224, 229, 240, 262, 267) | (a) | o #582 foi integrado sem veto do dono; o D2 está em `resolver.ts:177-196` e nos testes de ambiguidade, o D1 em `README.md:221-236` |
| A5 ⚠, cota do Gemini (l.273) e A6 (l.274) | (a) | moot: a execução terminou e o conflito com o #556 se limitava ao `## [Unreleased]`, já integrado |
| A7, o D2 em `### Fixed` (l.275) | (a) | `CHANGELOG.md`, `## [Unreleased]`, `### Fixed` |

Perguntas ao dono (classe c), todas decididas pelo orquestrador em 2026-12-11 por delegação do dono ("Nada bloqueado por minha decisão, você decide o que é melhor"); nenhuma segue aberta:

- Q1 (F1): opção `regExp` injetável em `compile()`? Decidido: não (A). Sem consumidor, o motor linear do V8 é experimental e um motor de terceiros é dependência nova.
- Q2 (N6): `pattern` ou `patternProperties` inválido compila como `false` só no lugar dele, com `unresolvedRefs: "reject"`? Decidido: sim (B), corrigido nesta passada; `packages/ai/src/utils/validation.ts:14-16` já usa o modo reject pelo mesmo motivo para `$ref`.
- Q3 (F5): bump dos majors de devDependencies (`vitest` 5.1.2 e `omptype` 19.4.11 (pacote de terceiros comparado no benchmark do schema))? Decidido: não (A). O Dependabot ignora majors por política, e o vitest toca a infraestrutura de teste do repo inteiro.

Contagem, por linha da tabela (37): (a) 12, mais 1 da linha (e) avaliada como (a); (b) 5 corrigidos (F7, F8, `[`/`]` no userinfo, N8, F6), nenhum aberto; (c) decidido 3: 1 sim, corrigido (N6), e 2 não (F1 e F5, em que os patches `typebox` 1.4.9 e `@cfworker/json-schema` 4.1.8 vêm pelo Dependabot e os majors ficam fora); (d) 16. Soma: 13 + 5 + 3 + 16 = 37.

Verificação deste lote, em `packages/schema`, só com arquivos focados e um processo do vitest por vez: `VT test/compile test/formats/iri.test.ts test/builders.test.ts`, `VT test/conformance.test.ts`, e a segunda passada, que rodou o pacote inteiro num só processo (15 arquivos: 8.835 passando, 33 falhas esperadas, 2 ignorados que já existiam em `test/coerce/typebox-literal.test.ts`); `tsc --noEmit -p tsconfig.build.json` (exit 0) e o mesmo `tsc` sobre `src` e os testes tocados (sem erro); `biome format` e `biome lint` nos `.ts` mudados; `structure_changed.py` sem problema. Não rodados: o gate (`verify-all.sh`), `./test.sh`, `npm run check` do repo, a cobertura e o benchmark, que ficam com o orquestrador.
