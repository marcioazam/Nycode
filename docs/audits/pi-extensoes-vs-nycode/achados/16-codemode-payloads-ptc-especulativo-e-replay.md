# Achado 16 — Payloads Fora de Banda, Speculative PTC, Preflight e Replay Editavel no Codemode

- **Classificacao:** `Classe B`
- **Acao:** `ADOTAR ideia (clean-room)`
- **Prioridade:** `P2`
- **Tamanho:** `G`
- **Extensoes de origem:**
  - `pi-fabric` v0.140.2 (`MIT`, [Ficha 23](../fichas/23-pi-fabric.md))
  - `@quintinshaw/pi-dynamic-workflows` v3.15.3 (`MIT`, [Ficha 24](../fichas/24-quintinshaw-pi-dynamic-workflows.md))

## 1. Problema e Trace Concreto no Nycode

O `nycode` (SHA `34ac275fc`) ja dispoe de uma base arquitetural superior em seguranca para *Programmatic Tool Calling* (PTC): sandbox QuickJS WASM com heap limitado em 256 MB, sem FS/rede/Node e roteamento obrigatorio via `ctx.executeTool` (`packages/coding-agent/src/extensions/codemode/tool.ts:7-10`, `execute.ts:56,584-605`, `packages/codemode/src/`), alem de journal deterministico de replay em `packages/durable/src/codemode/codemode.ts:10-35,130-137` (`CodemodeRunDoc` + `nycode.codemode.journal`). Ainda assim, cinco pontos geram falhas evitaveis e latencia excessiva em scripts programaticos:

1. **Duplo escape JSON-em-JS ao escrever arquivos pelo codemode:** `codemodeSchema` (`packages/coding-agent/src/extensions/codemode/tool.ts:83-89`) aceita apenas `{ code: string }`. Para gravar ou editar um arquivo longo com crases, aspas e barras invertidas dentro de `code`, o modelo precisa escapar JS dentro de uma string JSON, causando erros frequentes de sintaxe e turnos desperdicados.
2. **Latencia serial entre streaming e execucao de leituras:** enquanto o modelo ainda transmite o bloco `code`, chamadas `tools.read`/`tools.grep`/`tools.find` literais ficam ociosas ate o fim da geracao do argumento completo.
3. **Erros triviais de forma so aparecem em runtime na VM:** sem preflight estatico leve antes de iniciar o QuickJS, erros de sintaxe ou de chamada evidente gastam inicializacao de VM e um turno completo.
4. **Imagens retornadas por tools aninhadas:** `tool.ts:12-16` converte resultados de tools sem `outputSchema` para string; imagens retornadas por ferramentas aninhadas exigem manejo explicito via `image()` dentro da VM, obrigando base64 a trafegar pelo heap limitado do QuickJS.
5. **Replay rigido em `packages/durable/src/codemode/codemode.ts:32-35`:** hoje o replay duravel recusa executar se o script divergir do journal (util para crash recovery identico), mas nao oferece retomada pos-edicao (`resumeFromRunId`) nem politica `replay-completed` para reutilizar sub-chamadas concluidas de um `Promise.all` quando apenas um ramo falhou.

Trace concreto no `nycode` hoje:

1. O agente chama `codemode` com um script que le 6 arquivos e grava 2 templates TypeScript extensos.
2. O streaming do bloco `code` leva 9 segundos; so apos os 9 segundos as 6 leituras comecam.
3. Uma barra invertida mal escapada em um literal de string dentro do JSON de `code` gera `SyntaxError` ao executar a VM, desperdicando o turno inteiro e todos os tokens gerados.

## 2. Como as Extensoes Pi Resolvem

- **`pi-fabric` v0.140.2 ([Ficha 23](../fichas/23-pi-fabric.md)):**
  - **Mapa `payloads` fora de banda (`dist/durable-extension.js:770`, `docs/kernels.md:119-129`):** adiciona `payloads?: Record<string, string>` ao input da tool e expoe o mapa imutavel dentro da VM (ex.: `payloads.<chave>` ou alias `π.<chave>`), eliminando duplo escape JSON-dentro-de-JS.
  - **Speculative PTC — sPTC (`dist/speculation/scanner.js`, `dist/chunks/chunk-AQIEMDAC.js:6842-6848`, `docs/speculation.md`):** durante `message_update`, um scanner lexico extrai apenas chamadas *read-only* com argumentos literais e pre-executa em paralelo. No consumo real pela VM, a entrada so e aproveitada se satisfizer 4 invariantes rigidos: (1) mesmo `mutationEpoch` (nenhuma mutacao ocorreu), (2) `{ mtimeMs, size }` inalterados no `stat(path)`, (3) *take-once* (consumida e removida no primeiro uso) e (4) rechecagem integral da policy de `tool_call`.
  - **Preflight estatico TS leve (`dist/chunks/chunk-AQIEMDAC.js:6601-6722,6917-6934`):** valida sintaxe/forma antes da execucao e devolve erro cirurgico com linha/coluna.
  - **Image payload hoisting e `settle: true` (`docs/architecture.md:96-119`):** imagens retornadas por tools aninhadas sao elevadas fora de banda para o resultado multimodal sem serializar base64 na VM; chamadas shell com retorno estruturado (`bashOutputSchema` ja existe em `bash.ts:63-71`) evitam excecoes em exit code != 0.
- **`@quintinshaw/pi-dynamic-workflows` v3.15.3 ([Ficha 24](../fichas/24-quintinshaw-pi-dynamic-workflows.md)):**
  - **Replay posicional com edicao (`resumeFromRunId`) e `replay-completed` (`src/workflow.ts:76-111,279-308`, `src/workflow-tool.ts:129-143,277-306`):** permite corrigir o script apos falha no passo N e reaproveitar resultados gravados dos passos 1..N-1 cujas entradas/assinaturas nao mudaram, bem como reaproveitar ramos ja concluidos em `Promise.all` (`replay-completed`).

**Separacao entre essencial e descartado:**

- **Essencial a adotar (100% sobre QuickJS WASM, nunca `node:vm`):** mapa `payloads` fora de banda, sPTC read-only com os 4 invariantes, preflight estatico leve, image payload hoisting e `resumeFromRunId` + `replay-completed` em `packages/durable/src/codemode/`.
- **Descartado:** `node:vm` de `pi-dynamic-workflows` (`src/workflow.ts:2189`, nao e sandbox de seguranca), dialeto Python (`@pydantic/monty`), 17 dependencias externas do `pi-fabric` e os 75k tokens de `skillsets/` + 8,2k tokens de descricoes de tools.

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **+55 tokens** na descricao/schema da tool `codemode` (que ja tem `defaultActive: false` em `extensions/codemode/index.ts:44`), cobrindo `payloads` e `resumeFromRunId`. Zero tokens adicionais quando `codemode` esta desativado. Economia indireta por menos falhas de sintaxe e menos re-execucoes de fan-outs parciais. |
| Latencia | sPTC oculta parte substancial da latencia de I/O de `read`/`grep`/`find` atras do tempo de geracao de tokens do modelo (corte tipico de 200 ms a 2 s em scripts com multiplas leituras). Preflight estatico leve leva < 5 ms. |
| Manutencao / LOC | ~850 a 1.150 LOC distribuidas entre `packages/codemode/src/`, `packages/coding-agent/src/extensions/codemode/` e `packages/durable/src/codemode/` (respeitando < 800 linhas/arquivo). Complexidade concentrada na invalidacao correta do cache especulativo e no casamento de prefixo do journal editavel. |
| Seguranca | Fronteira QuickJS WASM preservada intacta (nunca `node:vm`). sPTC restringe-se estritamente a uma allowlist de tools puramente read-only (`read`, `grep`, `find`, `ls`), nunca dispara escrita/rede/bash, invalida em qualquer incremento de `mutationEpoch`, valida `{ mtimeMs, size }`, e executa `gateToolCall` completo antes de entregar o resultado ao script. |
| Licenca / clean-room | `pi-fabric` e `pi-dynamic-workflows` sao `MIT`. Implementacao 100% clean-room sobre `packages/codemode/` e `packages/durable/` do `nycode`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a criar e modificar no `nycode`

- `packages/coding-agent/src/extensions/codemode/tool.ts` e `execute.ts`:
  - Estender `codemodeSchema` (`tool.ts:83-87`) com `payloads: Type.Optional(Type.Record(Type.String(), Type.String()))` e injetar `Object.freeze(payloads)` na VM QuickJS como global `payloads` (com alias opcional `π` apenas se configurado, preferindo `payloads.<key>` por legibilidade ASCII).
  - Adicionar **image payload hoisting**: quando `ctx.executeTool` retorna `ImageContent` dentro de uma chamada aninhada, armazenar o bloco fora da VM num buffer de `hoistedImages` vinculado ao `toolCallId` e entregar a VM apenas um handle opaco `{ kind: "image_ref", refId, mimeType, bytes }`, anexando as imagens reais ao resultado final do `codemode` (ou sob invocacao explicita `image(ref)`), sem copiar base64 para o heap QuickJS.
- `packages/codemode/src/preflight.ts`:
  - Preflight estatico leve em TS puro (reaproveitando `parseCodemodeSource` de `packages/codemode/src/source.ts` + verificacao sintatica rapida sem carregar o compilador `typescript` inteiro) que detecta chaves `payloads.<k>` inexistentes, `await` fora de contexto ou erros de sintaxe antes de instanciar o QuickJS.
- `packages/coding-agent/src/extensions/codemode/speculation.ts`:
  - Listener de `message_update` que escaneia chamadas literais read-only (`tools.read({ path: "..." })`, `tools.find(...)`, `tools.grep(...)`), mantem `mutationEpoch` incrementado em todo `tool_call` mutante (`write`, `edit`, `bash`, MCP nao-read-only), grava `{ mtimeMs, size }` para arquivos e expoe `takeSpeculativeResult(toolName, args, currentEpoch)` com semantica *take-once* + rechecagem obrigatoria de permissoes antes de entregar o resultado.
- `packages/durable/src/codemode/codemode.ts`:
  - Adicionar `resumeFromRunId?: string` e politica `replayPolicy?: "strict" | "replay-completed"` ao contrato duravel: em `"replay-completed"`, cada chamada aninhada e casada por chave deterministica `(toolName, canonicalArgsSha256)` contra entradas concluidas do journal da execucao anterior (`CodemodeRunDoc` / `nycode.codemode.journal`), reaproveitando resultados ja concluidos mesmo quando ramos irmos ou passos posteriores foram editados, e elevando `CODEMODE_MODULE_VERSION` (`codemode.ts:89`) de `2` para `3`.

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export type SpeculativeLookup =
  | { kind: "miss"; reason: "not_found" | "epoch_changed" | "stat_changed" | "policy_denied" }
  | { kind: "hit"; result: unknown };

export type PreflightResult =
  | { kind: "ok" }
  | { kind: "syntax_error"; line: number; column: number; message: string }
  | { kind: "missing_payload_key"; key: string };

export type DurableReplayMode =
  | { kind: "fresh" }
  | { kind: "resume_strict"; runId: string }
  | { kind: "resume_completed"; runId: string };
```

### Testes unitarios e de integracao

- `packages/codemode/test/preflight-payloads.test.ts`: testa injecao somente-leitura de `payloads` com strings contendo aspas/crases/barras, erro `missing_payload_key` no preflight e isolamento de heap do QuickJS.
- `packages/coding-agent/test/extensions/codemode-speculation.test.ts`: testa os 4 invariantes do sPTC — hit valido, invalidacao por incremento de `mutationEpoch`, invalidacao por alteracao de `{ mtimeMs, size }`, garantia *take-once* (segunda consulta retorna `miss`), e bloqueio imediato quando a policy de `tool_call` nega acesso.
- `packages/coding-agent/test/extensions/codemode-image-hoist.test.ts`: testa elevacao fora de banda de `ImageContent` retornado por `tools.read` sobre imagem sem consumir heap WASM.
- `packages/durable/test/codemode-resume-completed.test.ts`: testa `resumeFromRunId` + `replay-completed` sobre um `Promise.all` de 4 chamadas onde 3 concluiram e 1 falhou, comprovando que as 3 concluidas nao reexecutam.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental dedicada (`packages/evals/evals/codemode-ptc.eval.ts`):**
   - Cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (`codemode` atual) vs `candidate` (`payloads` + sPTC + preflight + hoisting, `runsPerVariant >= 5`): (a) geracao de 2 arquivos com template strings aninhadas e regexes via `codemode` (mede taxa de erro de escape no primeiro envio), (b) leitura paralela de 8 arquivos seguida de sintese (mede latencia wall-time pos-streaming), e (c) retomada de script duravel apos erro no 3o passo de um fan-out.
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Executar apenas o braco `nycode` candidato contra `docs/bench/baseline-main`, sem rerodar `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
python3 bench/run.py run --arm nycode --tier hard --budget-usd 45
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca (incluindo testes de permissao sob sPTC) e razao pareada de custo e turnos `<= 1,10`.
- **Metricas de merito:** reducao de erros de escape/sintaxe na primeira chamada `codemode` com `payloads`, 0 leituras obsoletas entregues pelo sPTC e 100% de reaproveitamento dos ramos concluidos em `replay-completed`.
- **Qualidade estatica:** `npm run check`, `npm run build` (necessario para `packages/durable` e suites construidas), `./test.sh` e cobertura `>= 80%` no diff.

### Rollback (two-way door)

- `codemode.speculativePtc` entra desligado por padrao (`false`) ate validacao no eval e pode ser desativado isoladamente; `payloads` e `resumeFromRunId` sao campos opcionais no schema, logo retrocompativeis e reversiveis sem quebrar scripts existentes.
