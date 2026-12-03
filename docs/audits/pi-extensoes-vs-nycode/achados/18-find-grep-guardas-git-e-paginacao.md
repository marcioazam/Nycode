# Achado 18 — Guardas Anti-Wildcard, Agrupamento Git, `exclude` e Paginacao em `find` e `grep`

- **Classificacao:** `Classe B`
- **Acao:** `ADOTAR ideia (clean-room)`
- **Prioridade:** `P2`
- **Tamanho:** `P`
- **Extensoes de origem:** `@ff-labs/pi-fff` v0.11.0 (`MIT` declarado em `package.json:7`, [Ficha 27](../fichas/27-ff-labs-pi-fff.md))

## 1. Problema e Trace Concreto no Nycode

As ferramentas nativas `packages/coding-agent/src/core/tools/find.ts` (370 LOC) e `packages/coding-agent/src/core/tools/grep.ts` (340 LOC) no `nycode` (SHA `34ac275fc`) tem uma fundacao arquitetural superior em portabilidade e seguranca: rodam sobre `fd` (`find.ts:177,254`) e `rg` (`grep.ts:131,175`) atras de interfaces plugaveis `FindOperations` (`find.ts:53`) e `GrepOperations` (`grep.ts:57`) que suportam execucao remota/SSH sem banco nativo local. Porem, seis detalhes ergonomicos causam desperdicio de contexto e buscas redundantes:

1. **Nenhuma guarda contra padrao wildcard puro no `grep`:** `grep.ts:82-175` aceita `pattern: ".*"` ou `".+"` e passa direto ao `rg`, enchendo o limite de 100 matches (`DEFAULT_LIMIT` em `grep.ts:45`) com linhas aleatorias quando o modelo deveria ter usado `find` ou um termo concreto.
2. **Repeticao de caminhos por linha sem sinal git:** `grep.ts` emite linhas planas `caminho/longo/arquivo.ts:42:conteudo`, repetindo o mesmo caminho em dezenas de matches do mesmo arquivo e sem indicar quais arquivos estao modificados no `git`.
3. **Ausencia de parametro `exclude` explicito:** `grep.ts:26` e `find.ts` aceitam apenas `glob` positivo, dificultando excluir fixtures, snapshots ou `dist/` sem escrever sintaxe negada pouco intuitiva.
4. **Sem smart-case default nem fallback fuzzy controlado:** `grep.ts:29,164` exige `ignoreCase` booleano explicito; buscas com termo em minusculas frequentemente retornam 0 resultados por diferenca de caixa ou pequena variacao de grafia, obrigando uma 2a chamada manual.
5. **Truncamento sem cursor de paginacao opaco:** ao atingir `DEFAULT_LIMIT` (`find.ts:42` = 1000, `grep.ts:45` = 100), o modelo nao consegue pedir a proxima pagina sem refazer a busca com filtros manuais.
6. **Sem corte de ruido em correspondencias fracas no `find`:** buscas amplas em `find` despejam ate 1.000 caminhos mesmo quando quase todos sao matches de baixa relevancia.

Trace concreto no `nycode` hoje:

1. O agente procura `authhandler` com `grep({ pattern: "authhandler" })` sem `ignoreCase: true`; `rg` retorna 0 matches porque o simbolo se chama `AuthHandler`.
2. Em outra chamada, o agente roda `grep({ pattern: ".*" })` em um subdiretorio para "ver o que tem"; `grep.ts:131-175` despeja 100 linhas repetindo `packages/coding-agent/src/extensions/...` em cada linha.

## 2. Como as Extensoes Pi Resolvem

Em `@ff-labs/pi-fff` v0.11.0 ([Ficha 27](../fichas/27-ff-labs-pi-fff.md)), essas seis melhorias ergonomicas foram refinadas em 7 modulos enxutos:

- **Guarda anti-wildcard puro (`src/index.ts:1039-1056`):** rejeita padroes como `.*`, `.+`, `*` antes de invocar a busca, orientando o modelo a usar `find` ou um termo concreto.
- **Agrupamento por arquivo com sinal git (`src/index.ts:161-208`):** emite o caminho do arquivo uma unica vez no cabecalho (anotado com `[modified in git]` quando sujo no repositorio) seguido apenas de `<linha>: <conteudo>`, economizando tokens em arquivos com varios matches.
- **Parametro `exclude` (`src/query.ts:55-74`):** traduz exclusoes diretamente para filtros de busca (no `nycode`, flags `--glob !<padrao>` no `rg` e `--exclude <padrao>` no `fd`).
- **Smart-case default + fallback fuzzy controlado (`src/index.ts:1025-1111`):** aplica `--smart-case` quando `ignoreCase` nao for especificado e, em `0` matches exatos, executa um fallback limitado (busca case-insensitive / subsequencia aproximada de identificadores) claramente rotulado como fallback.
- **Cursor de paginacao opaco e teto de amostras fracas (`src/index.ts:92-135`, `215-258`):** devolve um cursor opaco para paginar resultados truncados e limita correspondencias fracas de `find` a `FIND_WEAK_SAMPLE_SIZE = 5` amostras + contagem omitida.
- **Licao empirica contra `multi_grep` (`src/index.ts:1298`):** o proprio autor mantem `multi_grep` desligado por padrao (`PI_FFF_MULTIGREP === "1"`) porque piorou o comportamento do modelo frente a chamadas `grep` focadas.

**Separacao entre essencial e descartado:**

- **Essencial a adotar (100% em TypeScript puro):** guarda anti-wildcard, agrupamento por arquivo com tag `[modified in git]` (usando `git status --porcelain` com `GIT_OPTIONAL_LOCKS=0`), parametro `exclude`, smart-case default + fallback controlado em 0 matches, cursor de paginacao opaco e `FIND_WEAK_SAMPLE_SIZE = 5`, mantendo `multi_grep` desligado.
- **Descartado:** dependencias nativas Rust + LMDB (`@ff-labs/fff-node@0.11.0` e `@ff-labs/fff-bun@0.11.0`, que quebram o modelo remoto `FindOperations`/`GrepOperations` e introduzem binarios pre-compilados na cadeia de suprimentos).

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **+40 a +65 tokens** somados nos schemas de `find` e `grep` (`exclude`, `cursor`). **Economia por chamada:** agrupar matches por arquivo corta ~20% a 40% dos tokens de saida do `grep` quando um arquivo tem 5+ matches; `FIND_WEAK_SAMPLE_SIZE = 5` e a guarda anti-wildcard evitam despejos de milhares de tokens inuteis. |
| Latencia | Guarda anti-wildcard e agrupamento sao O(N) em memoria (< 1 ms). Probe de arquivos modificados no git (`git status --porcelain` com `GIT_OPTIONAL_LOCKS=0` e cache curto de 2 s por `cwd`, timeout 150 ms, fail-open) adiciona < 15 ms em repositorios comuns e nunca trava nem bloqueia locks do git. |
| Manutencao / LOC | ~280 a 380 LOC em TypeScript puro dentro de `packages/coding-agent/src/core/tools/` (`find.ts`, `grep.ts` e helper compartilhado `search-format.ts`), preservando 100% das interfaces `FindOperations` e `GrepOperations`. |
| Seguranca | Zero dependencias nativas, zero `shell: true`, todos os argumentos `exclude` passados via array de `execFile`/`spawn` com `--` separando flags de padroes (evitando flag injection no `rg`/`fd`), cursor validado por assinatura/estrutura e vinculado ao `cwd` da sessao. |
| Licenca / clean-room | `@ff-labs/pi-fff` declara `MIT` em `package.json:7` (sem `LICENSE` fisico no tarball). Implementacao 100% clean-room em TypeScript sobre `rg`/`fd` nativos do `nycode`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a criar e modificar em `packages/coding-agent/src/core/tools/`

- `packages/coding-agent/src/core/tools/search-format.ts`:
  - `isWildcardOnlyPattern(pattern: string): boolean`: rejeita padroes compostos apenas por metacaracteres universais (`.*`, `.+`, `*`, `^.*$`, `\s*`, etc.).
  - `formatGroupedGrepMatches(matches, modifiedSet)`: agrupa por caminho relativo, anota `[modified in git]` no cabecalho do arquivo quando presente em `modifiedSet` e imprime `<line>: <content>` respeitando `GREP_MAX_LINE_LENGTH`.
  - `encodeSearchCursor(state)` / `decodeSearchCursor(cursor)`: cursor opaco base64url com `offset`, `queryHash` e `limit`, rejeitando cursor adulterado ou de outra consulta.
  - `getGitModifiedFiles(cwd, signal)`: executa `git status --porcelain` com `env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" }`, timeout de 150 ms e cache por `cwd` de 2 s (fail-open para `Set` vazio fora de repositorio git ou sob `Operations` remotas).
  - Constante `FIND_WEAK_SAMPLE_SIZE = 5` e classificador simples de correspondencia fraca em `find` (ex.: quando o padrao tem apenas correspondencias em caminhos profundos/gerados ou baixa pontuacao lexical relativa).
- `packages/coding-agent/src/core/tools/grep.ts`:
  - Adicionar parametros opcionais `exclude?: string[]` e `cursor?: string`.
  - Rejeitar padroes wildcard puros antes de acionar `rg`.
  - Quando `ignoreCase === undefined`, passar `--smart-case` ao `rg`; quando a busca exata retornar `0` matches e `literal !== true`, executar um unico fallback controlado (`-i` + busca flexivel de separadores camelCase/snake_case limitada a 20 matches) marcado com cabecalho `[fallback: case-insensitive/fuzzy matches — 0 exact hits]`.
  - Formatar saida agrupada por arquivo + tag `[modified in git]` + `next_cursor` quando truncado por `limit`.
  - **Nao** adicionar ferramenta `multi_grep`.
- `packages/coding-agent/src/core/tools/find.ts`:
  - Adicionar parametros opcionais `exclude?: string[]` e `cursor?: string`.
  - Aplicar `FIND_WEAK_SAMPLE_SIZE = 5` para listas dominadas por correspondencias fracas (retornando 5 amostras + contagem total omitida + instrucao de refinamento) e suportar paginacao via `cursor`.

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export type GrepPatternCheck =
  | { kind: "valid" }
  | { kind: "rejected_wildcard"; message: string };

export interface SearchCursorPayload {
  readonly v: 1;
  readonly queryHash: string;
  readonly offset: number;
  readonly limit: number;
}

export type DecodedCursor =
  | { kind: "valid"; payload: SearchCursorPayload }
  | { kind: "invalid"; reason: "malformed" | "query_mismatch" };
```

### Testes unitarios e de integracao

- `packages/coding-agent/test/core/tools/grep-guards-format.test.ts`: testa rejeicao de `.*`/`.+`/`*`/`^.*$`, agrupamento por arquivo com `[modified in git]`, `exclude` (incluindo padroes comecando com `-` sem flag injection), `--smart-case`, fallback controlado em 0 matches e paginacao completa via `cursor` (e rejeicao de cursor de outra consulta).
- `packages/coding-agent/test/core/tools/find-pagination-weak.test.ts`: testa `exclude`, paginacao por `cursor`, teto `FIND_WEAK_SAMPLE_SIZE = 5` em correspondencias fracas e preservacao de `FindOperations`/`GrepOperations` customizadas (simulando ambiente remoto sem git local).

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental dedicada (`packages/evals/evals/find-grep-ergonomics.eval.ts`):**
   - Cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (`find`/`grep` atuais) vs `candidate` (guardas + agrupamento + `exclude` + smart-case/fallback + cursor, `runsPerVariant >= 5`): (a) localizar um simbolo com diferenca de capitalizacao em monorepo excluindo `test/` e `fixtures/`, (b) inspecionar arquivo modificado no git com 15 ocorrencias de um termo (mede tokens de `tool_result`), e (c) paginar resultados amplos com `cursor` sem perder entradas.
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Executar apenas o braco `nycode` candidato contra `docs/bench/baseline-main`, sem rerodar `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Metricas de merito:** reducao mediana `>= 15%` nos tokens de saida de `grep` em arquivos com multiplos matches, zero chamadas `rg` executadas para padroes wildcard puros e zero quebra em testes existentes de `FindOperations`/`GrepOperations`.
- **Qualidade estatica:** `npm run check`, `./test.sh` e cobertura `>= 80%` no diff.

### Rollback (two-way door)

- `exclude` e `cursor` sao parametros opcionais; o agrupamento e a guarda anti-wildcard podem ser desativados por opcao de runtime sem mudar contratos de `FindOperations`/`GrepOperations` nem dependencias do pacote.
