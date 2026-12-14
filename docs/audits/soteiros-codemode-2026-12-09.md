# Auditoria SOTA de `packages/codemode` (2026-12-09)

Pedido do dono: auditar `packages/codemode` com a skill `soteiros` em todas as pastas e executar as recomendações com
certeza acima de 90%. A auditoria leu `origin/main` `2e2649f4e` com 4 lanes só de leitura (segurança, confiabilidade,
código e contratos, testes), e cada achado foi relido no código. O plano aprovado ficou em
`~/.nycode/agent/plans/2026-12-09-01a25926.md`. Esse arquivo é da sessão e o próximo plano o regrava, então as decisões
que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/codemode-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da
auditoria.

## Progresso

- [x] 1. Criar worktree e build de origin/main
- [x] 2. Testes de OOM e do #1835 nos 3 backends
- [x] 3. Trocar quickjs-wasi para 3.7.1 exato
- [x] 4. Contrato do OOM: dreno, docs e teste
- [x] 5. Validar falhas remotas e campos da ponte
- [x] 6. Store: `__proto__` como chave própria
- [x] 7. interruptBudget: validar e tratar no serve
- [x] 8. Declarações: tipo próprio e tuplas
- [x] 9. Docs do pacote conferidas com o código
- [x] 10. dist-closure: built-ins, nus e entradas leves
- [x] 11. Registrar auditoria e changelogs
- [x] 12. Revisão de código antes do gate
- [x] 13. Gate único (gate-runner)
- [x] 14. Entrega: commits, push e PR, sem merge
- [ ] 15. Revisão do plano (plan-reviewer)

## Feito

| Tarefa | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 2. Testes de OOM e do #1835 | nenhum teste cobria o OOM dentro de `try/catch/finally` ou depois de um `await`, nem o use-after-free ao liberar um WeakMap com valores símbolo (QuickJS-NG #1835, corrigido no #1844) | 3 casos em `limits-and-lifetime.test.ts`, nos 3 backends pelo `describeEachBackend`: t1 (OOM dentro de `try/catch/finally`), t2 (OOM depois de um `await`) e t3 (os 3 programas de `tests/bug1835.js` da tag v0.18.0) | no 3.6.4, 9 vermelhos. O t1 nos 3 backends: o `catch` roda, e a execução termina `ok:true` com `"survived"`. Os programas `f` e `g` do t3 nos 3 backends: `kind: "sandbox"` com `RuntimeError: unreachable`, um trap do wasm. O t2 e o terceiro programa do t3 ficam verdes e servem de guarda |
| 3. quickjs-wasi 3.7.1 | `3.6.4` (QuickJS-NG 0.17.0) nos pins do codemode e do coding-agent | `3.7.1` exato (QuickJS-NG 0.18.0) nos dois pins, no `package-lock.json` da raiz e no install-lock do coding-agent. Só o `apps/p4` fica em 3.6.2 (D9) | com o 3.7.1, o t1 e o t3 ficam verdes. O t2 fica vermelho nos 3 backends com `Error: Promise job failed` (A9), e o teste do coding-agent que fixava o OOM capturável falha (D12) |
| 4. Contrato do OOM | quando um job de promise falhava, o dreno de `vm.ts` lançava `new Error("Promise job failed")`, e o host não via a causa. As docs diziam que o script capturava o OOM | o dreno lança `new JSException(vm.getException())`, como o `executePendingJobs()` da biblioteca, e o host recebe `InternalError: out of memory`. A JSDoc de `memoryLimitBytes`, o README, o `coding-agent/docs/codemode.md` e o comentário de `worker-pool.ts` dizem que o OOM encerra a execução sem rodar o `catch` nem o `finally`. O teste do coding-agent segue o contrato novo (D12) | com só a linha do dreno revertida, 3 vermelhos (o t2, um por backend). Depois, 57 de 57 em `limits-and-lifetime` e `portable`, e 16 de 16 no arquivo do coding-agent |
| 5. Falhas remotas e campos da ponte | uma mensagem `failure` sem `error` virava `ok:true` (fail-open, L2-01), e os outros erros forjados passavam como vieram. Uma mensagem da VM com `type` conhecido e um campo no tipo errado era gravada | `remoteFailure` (`remote.ts`) aceita só `kind` conhecido, `message` string e `name` e `stack` string ou ausentes, e copia só esses 4 campos. Qualquer outra coisa vira `kind: "sandbox"` com "Remote sandbox sent a malformed failure". `malformedField` (`protocol.ts`) confere os campos de cada variante, e o `handleMessage` lança `BridgeError("malformed <type> message: <campo>")` antes de gravar | 13 vermelhos de 22 em `portable.test.ts`. Depois, 89 de 89 em 4 arquivos, inclusive todas as mensagens válidas |
| 6. Store com `__proto__` | o `serializeStore` e o `parseStoreWrites` atribuíam chave a chave, e a chave `__proto__` trocava o protótipo em vez de virar chave própria (CWE-1321) | os dois montam o objeto com `Object.fromEntries` (D6). O protótipo continua `Object.prototype` | 3 vermelhos de 18: o `load("__proto__")` dava `undefined`. Com só o `serializeStore` corrigido, a escrita ainda falhava nos 3 backends. Depois, 18 de 18 |
| 7. `interruptBudget` | os construtores aceitavam 0, negativos, frações, NaN e Infinity. Um pedido remoto com NaN ou 0 terminava em `timeout` na primeira consulta | `isInterruptBudget` e `checkInterruptBudget` (`inline.ts`). Os dois construtores lançam `interruptBudget must be a positive safe integer, got <v>`. O `serveCodemodeRemote` trata o valor inválido do pedido como ausente e usa o `maxBudget` | 3 vermelhos de 25. Depois, 57 de 57, e o pedido forjado com NaN e com 0 devolve `"done"` |
| 8. Declarações | com `anyOf`, `oneOf` ou `allOf`, o tipo próprio do schema (`type`, `properties` etc.) sumia. Um schema só com `required` virava objeto. Com `prefixItems`, o `items` rendia `Array<…>` e a tupla sumia | o tipo próprio e a combinação saem juntos (`Own & Comb`), ou só um deles quando o outro é `unknown`. Só `required` rende `unknown`. `prefixItems` rende a tupla, aberta com `...Array<T>` quando `items` rende um tipo (D8) | 2 vermelhos de 25, porque cada `it` para na primeira asserção; a sonda mostrou os 8 casos do plano errados. Depois, 25 de 25, e 90 de 90 nos consumidores do coding-agent |
| 9. Docs conferidas com o código | a JSDoc de `sandbox-api.ts` listava 8 globais reservados, sem `globalThis`. O README não dava as faixas de `max_output_tokens` e `timeout_ms`, mandava instalar o pacote no projeto do Worker (o npm dá 404) e dizia que os únicos imports do wasm eram o shim WASI e um ponto de chamada ao host. O exemplo da Cloudflare não avisava que o Worker `agent` fica público e sem autenticação | os 9 globais; as faixas e o erro fora delas; a regra do `interruptBudget`; a instalação por checkout no README e no exemplo; os 12 imports reais do wasm 3.7.1; e o aviso de Deploy (A3) | só docs. Cada frase e a fonte que a prova estão em Verificação, tarefa 9 |
| 10. dist-closure | o scanner lia só imports estáticos e só contava como built-in o que começa com `node:`. Os imports nus do `portable.js` não eram conferidos, e o `declarations.js` e o `source.js` não tinham teste | o `readSpecifiers` lê também `import("…")` e usa o `isBuiltin`. Os imports nus do `portable.js` estão nas `dependencies`, e o `quickjs-wasi` é exigido. O `declarations.js` e o `source.js` não alcançam built-ins, imports nus nem módulos de host | com o scanner antigo semeado, 1 vermelho de 5 (o controle negativo). Depois, 5 de 5 |
| 12. Correções da revisão | o `intersection` repetia um tipo que o schema e o combinador rendiam iguais (`string & string`), e uma chave própria com valor `undefined` contava como tipo próprio. A JSDoc e o README não diziam o `kind` do OOM, e os testes não o fixavam. O CHANGELOG punha as frações do `interruptBudget` na "primeira consulta". O exemplo de store do README usava `Object.assign`, que faz de uma chave `__proto__` o protótipo de `saved` | o `intersection` tira repetidos (`[...new Set(types)]`, como o `union`), e o tipo próprio exige `schema[keyword] !== undefined`. A JSDoc e o README dizem `kind: "sandbox"`, ou `"script"` enquanto o código ainda compila; o t1 e o t2 fixam `kind: "sandbox"`. O CHANGELOG separa primeira consulta, fração arredondada para baixo e nunca. O README usa spread. O `catch` do teste do coding-agent solta o array antes de imprimir | 1 vermelho de 26 em `declarations.test.ts` (`string & string`). Depois, 26 de 26 |

## Não feito

As âncoras `arquivo:linha` desta seção são do `origin/main` `2e2649f4e`.

### Achados da execução

- **Declarações mais longas (tarefa 8).** `{ type: "object", oneOf: […] }` sem propriedades próprias agora rende `{ [key: string]: unknown; } & (…)`, e `{ type: "string", oneOf: [{ const }…] }` rende `string & ("a" | "b")`.
  - Os dois são TypeScript válido e equivalente ao de antes, só mais longos, e o AC8 pede essa forma.
  - Simplificação proposta: omitir o tipo próprio quando ele é o objeto aberto sem propriedades, ou quando todos os ramos são literais do mesmo primitivo. Pede regras de subtipo que o plano não tinha.
  - O efeito no modelo não foi medido, porque o PR não tem rodada de bench-pr (D10).
- **O upstream tem o mesmo fail-open do L2-01** (`46559dbf2`). Um sync futuro do upstream pode trazê-lo de volta. Os casos de `failure` malformada em `portable.test.ts` acusam a regressão.
- **O teste novo do coding-agent (D12) não rodou no 3.6.4.** O vermelho do mesmo contrato no 3.6.4 é o t1 da tarefa 2 (Verificação, tarefa 4).
- **Chaves com valor `undefined` no despacho por tipo** (`declarations.ts:245` e `:248` no `origin/main`). Sem `type`, o `"properties" in schema` e o `"items" in schema` ainda escolhem objeto ou array quando a chave existe com valor `undefined`. É anterior a este trabalho, e um schema JSON não tem `undefined`. A revisão de código pediu a mesma troca da tarefa 12; ela ficou só no tipo próprio do combinador, que este trabalho criou.

### Achados do plano (certeza de 90% ou menos, ou fora do escopo)

Cada item ficou fora por um de três motivos: certeza de 90% ou menos, pedir decisão do dono, ou estar fora do `packages/codemode`.

- Segurança (L1):
  - L1-05 (média, hipótese), `inline.ts:78`: uma única chamada longa de built-in (um `sort` grande, um regex com backtracking) não consulta a interrupção, então o orçamento do inline não a corta. Falta medir.
  - L1-04 (baixa), `sandbox-api.ts:129`: sem `memoryLimitBytes`, o heap só para no limite do wasm32 (4 GiB). O coding-agent já passa 256 MiB (`worker-pool.ts:12`).
  - L1-03 (baixa, 85%), `source.ts:90`: o host não tem teto próprio para o `timeout_ms` do script; quem chama decide.
  - L1-01 (baixa, 85%), `prelude-source.ts:343`: as remoções do store não contam para o `MAX_STORE_TOTAL_CHARS`.
  - L1-06 (baixa), `examples/cloudflare/agent/src/index.ts:44`: o exemplo não tem autenticação no código. Este trabalho só pôs o aviso no README (A3).
  - Notas: o intrínseco `eval` (N2); o `wasm.ts` não confere o hash do wasm (N4); caminhos do host nas mensagens de erro (`host.ts:26`, `remote.ts:251`, N5); a cerca de código do `renderToolSample` (N6); um global com nome de built-in derruba a inicialização do prelude (N7).
- Confiabilidade (L2):
  - L2-02 (média), `execution.ts:376`: não há limite de chamadas de ferramenta por execução, e o array `calls` cresce sem teto. O valor do limite pede decisão do dono.
  - L2-03 (baixa), `execution.ts:343`: os erros embrulhados não levam `Error.cause`.
  - L2-05 (baixa), `host.ts:30`: uma vaga de worker continua ocupada depois que a execução termina.
  - O `maxInterruptBudget` e o `maxMemoryLimitBytes` do operador continuam sem validação (`remote.ts:110-122`, `cloudflare.ts:63`).
  - Notas: o `execute()` lança de forma síncrona com um store que não é JSON (N3); `timeoutMs` 0 ou negativo vira 1 ms (N4); o teto de saída e o estouro de pilha dão `kind: "script"`, e o OOM passou a `"sandbox"` (N5, A4); o `discardOutput` descarta os diagnósticos do motor (N6); o servidor do Durable Object não tem prazo de relógio (N9); o `skipIf` do `dist-closure` continua (N10); há tetos absolutos de 1000 ms em `worker-lifetime.test.ts:229-230` (N11); o `workerUrl` não tem handshake (N12).
- Código e contratos (L3):
  - L3-03 (média, fixado em teste), `execution.ts:524`: a colisão de nomes no `registerTool` está fixada por `tools-and-globals.test.ts:47-70`, então mudar pede decisão do dono.
  - L3-04 (baixa), `source.ts:24`: a gramática Lark. L3-07 (baixa, hipótese), `remote.ts:53`: o pedido remoto não tem versão de protocolo.
  - Notas: os guards do fio não têm ligação de compilação com a união; os `exports` não têm `default` nem `module-sync`; não há LICENSE em `files`, e `engines` cita só o node; os `.d.ts` mantêm imports `.ts`; `nullable` é ignorado, e o `resolveSchemaRef` descarta segmentos vazios; falta o campo `sideEffects`; o `execution.ts` tem 634 de 800 linhas e três responsabilidades.
- Testes (L4): o `cloudflare.ts` não tem teste em workerd (L4-01); `vitest.config.ts:3` não configura cobertura (L4-02); `worker-lifetime.test.ts:216` pula o Bun sem dono (L4-03); casos pesados usam o timeout padrão de 5 s (L4-05); a janela do teto de saída em `limits-and-lifetime.test.ts:135` (L4-07); a retentativa de `wasm.ts:28` não tem teste (L4-08); a semente aleatória de `source.test.ts:103` (L4-09); um `toThrow()` sem mensagem em `deterministic.test.ts:287` (L4-10).
- Repositório: o CI testa só no Node 22; o vitest está fixado em 4.1.12, e o 5.1.2 já saiu.
- Fora do pacote:
  - `packages/durable/.../call.ts:338` tem a mesma lacuna de `__proto__` (D2), e o `apps/p4` fica em 3.6.2 (D9). Os dois saem com o #556.
  - O `AGENTS.md` (Dependency and Install Security) manda rodar `node scripts/generate-coding-agent-install-lock.mjs`, mas o script está em `scripts/package-artifacts/`. O `package.json` da raiz já usa o caminho certo (`install-lock:coding-agent`).
  - O `scripts/check-leaks.sh` em modo árvore falha nesta máquina por achados fora do diff, porque o scan de identificadores pessoais lê `node_modules`, `dist`, o `target` ignorado do `packages/env` e documentos versionados que citam o dono (tarefa 13). Que isso também acontece no `origin/main` é dedução, não foi rodado.
- O `dispose()` do quickjs-wasi 3.7.1 não chama `JS_FreeRuntime`, e a memória da instância só volta com o GC. Não foi conferido se o 3.6.4 faz igual.
- `docs/audits/codex-vs-nycode/comparacao-codigo/nycode-cobertura.md:632` cita o 3.6.4. É registro histórico e fica como está.

## Pesquisa (2026-12-09)

Nesta etapa, as fontes primárias foram relidas direto (HTTP 200 em 2026-12-09), sem busca nova. O registro do npm veio do `npm view` e do `curl`.

Fontes, com a tarefa que cada uma sustenta:

- CHANGELOG do quickjs-wasi (tarefas 3 e 4): <https://raw.githubusercontent.com/vercel-labs/quickjs-wasi/main/CHANGELOG.md>
  - 3.7.0, #65: QuickJS-NG v0.17.0 → v0.18.0. "Out-of-memory errors (`InternalError: out of memory`) can no longer be caught by guest code: guest `catch`/`finally` blocks are skipped and the error propagates to the host as a `JSException`, leaving the VM usable";
  - 3.7.0, #67: `vm.getAllocatedSize()`; 3.7.1, #69: correção do `handle.identity`.
- Registro do npm, `npm view quickjs-wasi` (tarefa 3): 3.6.4 em 2026-11-06, 3.7.0 em 2026-11-13 e 3.7.1 (`latest`) em 2026-11-30. Licença MIT, sem scripts de ciclo de vida e sem `dependencies`.
- Release v0.18.0 do QuickJS-NG, de 2026-11-01, com os PRs #1810 (OOM não capturável), #1814 (InternalError não capturável) e #1844 (use-after-free do WeakMap) (tarefas 2 e 3): <https://github.com/quickjs-ng/quickjs/releases/tag/v0.18.0>
- `tests/bug1835.js` na tag v0.18.0, os programas do t3 (tarefa 2): <https://github.com/quickjs-ng/quickjs/blob/v0.18.0/tests/bug1835.js>
- Código instalado do quickjs-wasi 3.7.1 (tarefas 3, 4 e 9): `dist/index.d.ts` (`getException`, `JSException`), `dist/index.js` (`throwPendingException` em `:782-789` e `:866-880`; hooks em `:517`, `:522`, `:539`, `:573`, `:576` e `:630-631`) e `dist/wasi-shim.js`. A lista dos imports saiu de `WebAssembly.Module.imports` no wasm do pacote.
- JSON Schema 2020-12 Core, `prefixItems`, `items` e os aplicadores `anyOf`, `oneOf` e `allOf` (tarefa 8): <https://json-schema.org/draft/2020-12/json-schema-core>. É o dialeto padrão do MCP 2025-11-25 (SEP-1613): <https://modelcontextprotocol.io/specification/2025-11-25>
- Cloudflare (tarefa 9, A3):
  - configuração do Wrangler, publicada em 2026-12-08: `workers_dev` "Defaults to `true` when the configuration has no `route` or `routes`", e o valor inicial de `preview_urls` "depends on `workers_dev`": <https://developers.cloudflare.com/workers/wrangler/configuration/>
  - rota `workers.dev`: a URL é pública, e desligar a rota "does not disable Version URLs, Preview URLs, or Deployment URLs": <https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev>
- `@nycode/codemode` no npm (tarefa 9): `registry.npmjs.org/@nycode%2fcodemode` e o tarball `codemode-2.1.0.tgz` dão 404, como `@nycode/coding-agent`. O `.github/workflows/publish.yml:1-3` diz "No registry" (D-17, D-42): a release só publica binários.
- OWASP Top 10:2025, A10 "Mishandling of Exceptional Conditions" (falhar fechado, tarefa 5): <https://owasp.org/Top10/2025/>. CWE-1321 (tarefa 6): <https://cwe.mitre.org/data/definitions/1321.html>. CWE-306 (A3): <https://cwe.mitre.org/data/definitions/306.html>

## Verificação

- Tarefa 1:
  - `git rev-parse HEAD` e `git rev-parse origin/main` dão os dois `2e2649f4e643e7df62b17261e817f09a24bcb4b8`.
  - `npm ci --ignore-scripts` e `npm run build` terminaram com exit 0, e `packages/codemode/dist/portable.js` existe.
  - O quickjs-wasi instalado é o 3.6.4.
- Tarefa 2, no 3.6.4 (`VT test/sandbox/limits-and-lifetime.test.ts`: 9 falhas e 39 aprovados de 48):
  - O t1 fica vermelho nos 3 backends, como o plano previa: o `catch` roda, e a execução termina `ok:true` com `"survived"`.
  - O t2 fica verde nos 3 backends.
  - No t3, os programas `f` e `g` do `bug1835.js` ficam vermelhos nos 3 backends com `kind: "sandbox"` e `RuntimeError: unreachable`, um trap do wasm, que é o crash do #1835 (sonda no backend inline). O terceiro programa, cujo WeakMap só é liberado junto com o runtime, fica verde.
  - Os 11 casos antigos continuam verdes em cada backend.
- Tarefa 3:
  - `npm view quickjs-wasi@3.7.1`:
    - `latest` é o 3.7.1, publicado em 2026-11-30 (o 3.7.0 em 2026-11-13, o 3.6.4 em 2026-11-06);
    - não há script de ciclo de vida (só `test`, `bench*`, `build*`, `setup`, `changeset` e `ci:*`) nem `dependencies`;
    - o export `./quickjs.wasm` existe, e a licença é MIT.
  - Os dois pins foram para 3.7.1.
    - O `package-lock.json` e o `packages/coding-agent/install-lock/package-lock.json` mudam só nas linhas do quickjs-wasi (versão, `resolved` e `integrity` `sha512-AvvDOUb3…`).
    - O `npm run check:install-lock:coding-agent` dá exit 0.
    - O `npm ls quickjs-wasi` mostra 3.7.1 no codemode e no coding-agent (deduped), e só o `apps/p4` em 3.6.2.
  - API do 3.7.1:
    - no `dist/index.d.ts`, `getException(): JSValueHandle` (:909), `_getExports()` (:964) e `JSException` (:985) com `constructor(handle: JSValueHandle)` (:993);
    - o wasm exporta `qjs_is_job_pending` e `qjs_execute_pending_job`;
    - o `executePendingJobs` da biblioteca lança por `throwPendingException()` (`dist/index.js:782-789` e `:866-880`), que não está no `.d.ts`.
  - O `npm run build` dá exit 0.
  - `VT test` no codemode: 3 falhas e 279 aprovados de 282.
    - Falha só o t2, nos 3 backends, com `Error: Promise job failed`. O A9 se confirma.
    - O t1 e o t3 ficam verdes.
    - A recursão profunda continua um `RangeError` capturável (A8), e os pinos de RNG do `deterministic.test.ts` não mudam (A10).
  - `VT test/suite/codemode` no coding-agent: 1 falha e 34 aprovados de 35. Falha só "limits script memory so runaway allocations fail inside the script" (`isError` agora é `true`), como o D12 previa.
- Tarefa 4:
  - O dreno de `vm.ts` agora lança `new JSException(vm.getException())`, como o `executePendingJobs()` da biblioteca, em vez de `new Error("Promise job failed")`.
  - Vermelho: com só essa linha revertida, `VT test/sandbox/limits-and-lifetime.test.ts -t "runs out of memory after an await"` dá 3 falhas (uma por backend), com `Error: Promise job failed`. Verde: com a linha restaurada (`cmp` igual ao arquivo corrigido), `VT test/sandbox/limits-and-lifetime.test.ts test/portable.test.ts` dá 57 de 57.
  - O contrato novo está na JSDoc de `memoryLimitBytes`, no README (:60), em `packages/coding-agent/docs/codemode.md` (:237) e no comentário de `worker-pool.ts`: o OOM encerra a execução, e o `catch` e o `finally` do script não rodam. `rg -n "out of memory"` nesses caminhos só mostra o texto novo e o comentário do dreno.
  - O teste do coding-agent que fixava o OOM capturável virou "ends a script that runs out of memory, even inside try/catch" (D12).
    - O script imprime `a.length` a cada 16 entradas e tem um `catch` que imprime `caught`.
    - O teste espera `isError`, "out of memory" no texto, nenhuma linha `caught`, pelo menos um número impresso e o maior abaixo de 512.
    - `VT .../options-store-and-models.test.ts` dá 16 de 16.
    - Não rodei o teste novo no 3.6.4. O vermelho do mesmo contrato no 3.6.4 é o t1 da tarefa 2, e o teste antigo falhou no 3.7.1 (tarefa 3).
  - `tsc -p tsconfig.build.json` do codemode dá exit 0.
- Tarefa 5:
  - Vermelho: os 13 casos novos de `portable.test.ts` falham antes da correção (13 falhas e 9 aprovados de 22).
    - Falha sem `error` ou com `error: null`: `ok: true`, porque `finish(undefined)` vira sucesso.
    - Os outros erros forjados passam como vieram (`"x"`, `kind: "boom"`, `message: 5`), e a falha válida mantém o campo `extra`.
    - Mensagens forjadas: `call` com `id: "x"` chega a ser gravada e o `done` seguinte dá `ok: true`; `output` com `item: 5` entra na saída; `crash` com `message: 5` dá um erro com `message` numérico; `done` com `value: 5` e `idle` com `seq: -1` dão `ok: true`.
  - Correção (D5):
    - `remoteFailure` em `remote.ts` aceita só um erro com `kind` conhecido (um `Record` de todos os kinds, lido com `Object.hasOwn`), `message` string e `name` e `stack` string ou ausentes, e copia só esses 4 campos.
    - `malformedField` em `protocol.ts` confere os campos de cada variante do AC5. O `handleMessage` o chama logo depois do guard de tag e lança `BridgeError("malformed <type> message: <campo>")`.
    - O guard de tag e o teste dele não mudaram.
  - Verde: `VT test/portable.test.ts test/sandbox/worker-host.test.ts test/sandbox/escape-hatches.test.ts test/deterministic.test.ts` dá 89 de 89, inclusive os casos que emitem todas as mensagens válidas (`call`, `output` de texto, console e imagem, `done` com e sem `during`, `crash`, `started` e `idle`). `tsc -p tsconfig.build.json --noEmit` dá exit 0.
- Tarefa 6 (`VT test/sandbox/store.test.ts`):
  - Vermelho antes da correção: 3 falhas (uma por backend) e 15 aprovados de 18. O `load("__proto__")` dá `undefined`, porque a atribuição em `serializeStore` trocava o protótipo em vez de criar a chave.
  - Com só o `serializeStore` corrigido, o `load` passa e a escrita ainda falha nos 3 backends em `Object.hasOwn(set, "__proto__")`.
  - Com o `parseStoreWrites` corrigido também (os pares de `set` vão para `Object.fromEntries`, D6), dá 18 de 18. O protótipo de `storeWrites.set` continua `Object.prototype`.
  - O store do coding-agent (`execute/store.ts`) já usa `Map` e `Object.fromEntries` e não mudou.
- Tarefa 7 (`VT test/portable.test.ts test/deterministic.test.ts`):
  - Vermelho antes da correção: 3 falhas e 22 aprovados de 25.
    - Os dois construtores aceitavam `interruptBudget: 0` sem lançar.
    - Um pedido forjado com `interruptBudget` NaN ou 0 terminava em `timeout` na primeira consulta ("Execution exceeded its interrupt budget of NaN" e "... of 0", sonda no dist anterior à correção).
  - Correção (D7):
    - `isInterruptBudget` e `checkInterruptBudget` ficam em `inline.ts`.
    - Os construtores de `InlineCodemodeSandbox` e `RemoteCodemodeSandbox` lançam `interruptBudget must be a positive safe integer, got <v>` para 0, -1, 0.5, NaN, Infinity e 2**53, e aceitam 1 e 1e9.
    - O `serveCodemodeRemote` trata um orçamento inválido do pedido como ausente e usa o `maxBudget`.
    - As JSDocs de `interruptBudget` (inline e remote), de `CodemodeRemoteRequest.interruptBudget` e de `maxInterruptBudget` dizem a regra.
  - Verde: 57 de 57. O pedido forjado com NaN e com 0 roda o laço de 1e6 iterações e devolve `"done"`. `tsc -p tsconfig.build.json --noEmit` dá exit 0.
- Tarefa 8 (`VT test/declarations.test.ts`):
  - Vermelho antes da correção: 2 falhas e 23 aprovados de 25. Cada `it` para na primeira asserção, então uma sonda em /tmp renderizou cada caso com o `src` anterior. Os 8 casos do plano saíam errados:
    - `properties` + `anyOf: [{ required: ["a"] }]` dava `{ [key: string]: unknown; }`;
    - `type: "string"` + `anyOf` de `format` dava `unknown`;
    - `properties` + `allOf: [{ $ref }]` dava só `{ b?: number; }`, e `properties` + `oneOf` só a união das variantes;
    - `{ required: ["a"] }` dava `{ [key: string]: unknown; }`;
    - `prefixItems` com `items` `false`, `true` e `{ type: "boolean" }` dava `Array<never>`, `Array<unknown>` e `Array<boolean>`.
    - Fora da lista do plano, `properties` + `allOf` de `if`/`then` virava `unknown` inteiro.
  - Correção (AC8, AC9 e D8):
    - O `typeOf` calcula a combinação na precedência de antes (`anyOf`, depois `oneOf`, depois `allOf`).
    - Quando o schema tem `type`, `properties`, `additionalProperties`, `items` ou `prefixItems`, calcula também o tipo próprio: o mesmo schema sem os combinadores, por `typeOf`, sem gastar profundidade, porque é o mesmo nó.
    - Sem tipo próprio sai a combinação, e com combinação `unknown` sai o tipo próprio. Nos outros casos sai `Own & Comb`, pelo helper `intersection`, que o `allOf` também usa.
    - O caso sem `type` deixou de tratar `required` como objeto.
    - O `arrayType`, com `prefixItems` não vazio, rende a tupla e acrescenta `...Array<T>` quando `items` rende um tipo que não é `unknown` nem `never`.
    - Sem `prefixItems`, o resultado é o de antes. Conferi caso a caso: sem `items`, `items` schema, `items` array, `items: []`, e `prefixItems: []` com `items` schema ou array.
    - A JSDoc do `schemaToType` diz as duas regras. O caso `items: true` entrou no teste além da lista do plano, para fixar o D8.
  - Verde:
    - 25 de 25, inclusive os casos antigos (`:21-25`, `:43`, `:272-274`) e o fast-check "never throws".
    - Nos consumidores do coding-agent (`config-and-tools`, `codemode-tool`, `activation-and-waits` e `tool-search`), 90 de 90. O coding-agent resolve `@nycode/codemode/declarations` pela fonte (`vitest.base.ts:140`).
    - `tsc` dá exit 0.
  - Efeito visível previsto no AC8, conferido na sonda:
    - `{ type: "object", oneOf: [...] }` sem propriedades próprias passa de `{ b?: number; } | { c?: boolean; }` a `{ [key: string]: unknown; } & ({ b?: number; } | { c?: boolean; })`.
    - `{ type: "string", oneOf: [{ const: "a" }, { const: "b" }] }` passa de `"a" | "b"` a `string & ("a" | "b")`.
    - Os dois são TypeScript válido e equivalente, só mais longos.
- Tarefa 9 (docs). Cada frase nova e o que a prova:
  - `sandbox-api.ts:118`: a lista de globais reservados ganhou `globalThis`, como no `RESERVED_GLOBALS` (`execution.ts:57-67`, 9 nomes). O `rg -n globalThis` do check acha a linha 118.
  - `README.md:104`: as faixas e o erro fora delas vêm de `source.ts:16-18` e `:81-94`. `max_output_tokens` vai de 0 a `MAX_OUTPUT_TOKENS` (2.000.000), `timeout_ms` de 1 a `MAX_TIMEOUT_MS` (2.147.483.647), e as duas constantes saem do índice (`index.ts:63-64`).
  - `README.md:173` e o README do exemplo (`:16-19`), sobre a instalação:
    - `npm view @nycode/codemode` dá 404, e o `package.json` do pacote não tem `private` nem `publishConfig`;
    - o `npm run build` da raiz constrói `packages/codemode` (`package.json:15`);
    - de `examples/cloudflare/sandbox` e de `examples/cloudflare/agent`, `import.meta.resolve("@nycode/codemode/cloudflare")` dá `packages/codemode/dist/cloudflare.js`, pelo link `node_modules/@nycode/codemode -> ../../packages/codemode`;
    - o Wrangler não está em `node_modules/.bin`, então o `npx` o baixa.
  - `README.md:248`: a regra do `interruptBudget` é a da tarefa 7 (`isInterruptBudget` e `checkInterruptBudget` em `inline.ts`).
  - `README.md:363-370`, os imports do wasm. A lista sai de `WebAssembly.Module.imports` no wasm do 3.7.1, por uma sonda em /tmp:
    - `env`: `host_get_timezone_offset`, `host_interrupt`, `host_promise_rejection`, `host_module_normalize`, `host_module_load` e `host_call`;
    - `wasi_snapshot_preview1`: `clock_time_get`, `fd_close`, `fd_fdstat_get`, `fd_seek`, `fd_write` e `random_get`.
  - O que cada import faz saiu do `dist/index.js` e do `dist/wasi-shim.js` do 3.7.1:
    - `host_call` leva ao `handleHostCall` (`index.js:573`).
    - `host_interrupt` chama o `interruptHandler` (`index.js:576`). No worker, ele lê a flag compartilhada (`worker.ts:28`).
    - Os padrões do `wasi-shim.js` são `Date.now()` no relógio e `crypto.getRandomValues()` no aleatório. `fd_close` e `fd_seek` devolvem NOSYS, e `fd_fdstat_get` só atende os fds 1 e 2, o que o próprio arquivo chama de "stub".
    - O codemode troca o `fd_write` pelo `discardOutput`, e o relógio e o aleatório pelo `deterministicWasi` no modo determinístico (`vm.ts:102-147` e `:178`).
    - `host_get_timezone_offset` usa o fuso do host por padrão (`index.js:539`), e o modo determinístico passa `timezoneOffset: 0` (`vm.ts:179`).
    - O codemode não passa `moduleLoader` nem `onUnhandledRejection` (`rg` em `src/`). Assim o quickjs-wasi não chama `qjs_set_module_loader` nem `qjs_set_promise_rejection_handler` (`index.js:517` e `:522`), e o `host_module_load` sem loader devolve 0 (`index.js:630-631`).
  - Aviso de Deploy do exemplo (A3):
    - O handler do `agent` roda o corpo de qualquer POST (`agent/src/index.ts:44-47`), e o `agent/wrangler.jsonc` não tem `routes` nem `workers_dev`.
    - A página de configuração do Wrangler (publicada em 2026-12-08, lida em 2026-12-09) diz que `workers_dev` "Defaults to `true` when the configuration has no `route` or `routes`, and `false` otherwise". Sobre `preview_urls`, diz "If no setting exists, its initial value depends on `workers_dev`".
    - A página do workers.dev (lida em 2026-12-09) diz "When enabled, your `workers.dev` URL is available publicly" e que o Access protege a URL de produção, as de preview ou as duas.
    - A mesma página diz "Disabling your `workers.dev` route does not disable Version URLs, Preview URLs, or Deployment URLs". Por isso o aviso pede os dois campos. A âncora `#manage-access-to-workersdev` existe no HTML.
- Tarefa 10 (`VT test/dist-closure.test.ts`), com o dist do codemode reconstruído (`npm --prefix packages/codemode run build`, exit 0):
  - O scanner virou a função `readSpecifiers(text)`, que o walker usa.
    - Ela lê os imports estáticos, pelo regex de antes, e os `import("…")` com literal.
    - Classifica como built-in o que o `isBuiltin` do `node:module` aceita (`fs` e `node:fs`) e `cloudflare:workers`.
  - Controle negativo:
    - um texto embutido com `import x from "fs"`, `import("node:os")`, `export * from "pkg"` e `./y.js` dá `builtins: ["fs", "node:os"]` e `others: ["pkg", "./y.js"]`;
    - o `packageName` reduz `quickjs-wasi/quickjs.wasm` a `quickjs-wasi` e `@nycode/ai/models` a `@nycode/ai`.
  - Asserções novas:
    - os imports nus do fechamento do `portable.js` estão nas `dependencies`. Hoje só há o `quickjs-wasi`, e o teste exige que ele apareça, para a checagem não passar com o conjunto vazio;
    - o `declarations.js` e o `source.js` não alcançam built-ins, imports nus, nem `wasm.js`, `host.js` ou `worker.js`.
  - Verde: 5 de 5, nenhum pulado. O `skipIf` ficou, porque o gate constrói antes (N10 do L2).
  - Defeito semeado, com o scanner antigo reposto (só o regex estático, e `startsWith("node:")` como teste de built-in):
    - deu 1 falha e 4 aprovados de 5, só no controle negativo;
    - ele recebeu `builtins: []`, com `fs` em `others` e sem o `node:os`;
    - o arquivo restaurado é idêntico ao do verde (`cmp`).
  - A linha que exige o `quickjs-wasi` entrou depois da semeadura. O arquivo final dá 5 de 5.
- Tarefa 12, `doces.py --base origin/main` (veredito `TRAVESSURA`, 9 altos e 1 de revisão). Nenhum é jogo de teste:
  - Os 9 altos são "branch on test literal" em `declarations.ts:136`, `:242` e `:281` e em `protocol.ts:112-139`.
    - Os literais são do domínio, não de um teste. Em `declarations.ts`, `"unknown"` e `"never"` são os tipos TypeScript que o renderizador produz.
    - Em `protocol.ts`, `"text"`, `"tool"` e `"global"` são valores do fio (`sandbox-api.ts` e `vm.ts`), e `"id"`, `"target"`, `"name"`, `"writes"` e `"error"` são os nomes de campo que o `malformedField` devolve para a mensagem de erro.
    - Nenhum ramo depende de uma entrada de teste.
  - O de revisão é o teste do coding-agent renomeado (D12). O contrato antigo, o novo e a fonte (CHANGELOG do quickjs-wasi 3.7.0, #65, em Pesquisa) estão no Log de decisões.
- Tarefa 12, revisões de contexto novo, só leitura, em paralelo, com o diff inteiro e este registro:
  - `security-reviewer` (gemini-4-hydrogen, esforço high): "SEM ACHADOS EXPLORÁVEIS".
    - Releu `malformedField`, `handleMessage`, `remoteFailure`, o store, o `isInterruptBudget`, o dreno e os lockfiles.
    - Rodou `limits-and-lifetime`, `store`, `portable` (91 de 91), `declarations` (25 de 25) e `generate-coding-agent-install-lock.mjs --check`.
    - Observação fora do diff: o `Object.assign(saved, result.storeWrites.set)` do exemplo de store do README faz de uma chave `__proto__` o protótipo de `saved`. Corrigido com spread e um comentário. Os consumidores reais usam `Map` (coding-agent) e o proxy do Chord (durable).
  - `code-reviewer` (gemini-4-neon, esforço high): "APROVADO COM RESSALVAS". Rodou 5 arquivos focados do codemode (121 de 121). Cada achado e a correção:
    - Média, confirmado por sonda: o `intersection` não tirava repetidos. `{ type: "string", anyOf: [{ type: "string", format: "email" }, { type: "string", format: "uri" }] }` rendia `string & string`, e no `origin/main` rendia `string`. Correção: `[...new Set(types)]`, como o `union`. O `it` novo "does not repeat a type that a schema and its combinator both render" deu 1 falha de 26 antes da correção (`Received: "string & string"`) e 26 de 26 depois.
    - Baixa, confirmado por sonda: `{ properties: undefined, anyOf: [{ type: "string" }] }` rendia `{ [key: string]: unknown; } & string`. Correção: o tipo próprio exige `schema[keyword] !== undefined`, coberto pelo mesmo `it`. Os `in` do despacho por tipo são anteriores (Não feito).
    - Baixa: o CHANGELOG punha as frações na "primeira consulta", mas `++polls <= 1.5` para na segunda. O texto agora separa primeira consulta (`0`, negativo, `NaN`), fração arredondada para baixo e nunca (`Infinity`, `2 ** 53` e acima).
    - Baixa: o `kind` do OOM não estava na JSDoc nem no README, e nenhum teste o fixava. Uma sonda no dist (`/tmp`, backend inline) mostrou os dois casos: o OOM ao compilar (1 MiB, um array literal de 200 mil números) dá `kind: "script"` e `out of memory`; o OOM ao rodar (8 MiB) dá `kind: "sandbox"` e `InternalError: out of memory`. A JSDoc de `memoryLimitBytes`, o README e o CHANGELOG dizem os dois, e o t1 e o t2 fixam `kind: "sandbox"`.
    - Hipótese: sem `a = null` no `catch` do teste do coding-agent, uma regressão para OOM capturável podia dar um segundo OOM no próprio `catch` e passar sem imprimir `caught`. Correção: `catch { a = null; text("caught"); }`, como o t1.
  - Checagens das correções (`/tmp/cm-t12-checks.sh`): biome nos 5 arquivos editados (exit 0, nada a corrigir), `tsc -p tsconfig.build.json --noEmit` no codemode (exit 0), `declarations`, `limits-and-lifetime`, `portable` e `store` (117 de 117) e `options-store-and-models.test.ts` do coding-agent (16 de 16).
  - A `doces.py --base origin/main` rodou de novo depois das correções: os mesmos 9 altos e 1 de revisão, já explicados acima.
- Tarefa 13, gate único. O `gate-runner` (gemini-4-neon, esforço high) rodou `/tmp/cm-gate.sh` uma vez, das 15:34 às 15:40, no head `2e2649f4e` (igual ao `origin/main`) com os 25 arquivos alterados. O hash da árvore não mudou do início ao fim, nem depois do `npm run check`. Carga: 1,11 antes e 6,43 depois.
  - `npm run build`: exit 0.
  - `npm run check`: exit 0, sem erro, aviso ou info, e o biome não corrigiu nada.
  - `TMPDIR=/tmp ./test.sh`: exit 0 em 255 s, sem falha. O codemode deu 13 de 13 arquivos e 305 de 305 testes, e o coding-agent 14444 aprovados e 56 pulados.
  - `structure_changed.py` sobre os arquivos alterados: exit 0.
  - Cobertura v8 de linhas no `packages/codemode`, exit 0: `declarations.ts` 100%, `execution.ts` 98,23%, `inline.ts` 97,05%, `remote.ts` 95,19%, `protocol.ts` 93,93% e `vm.ts` 93,91%. Todos acima de 80%.
  - `npm --prefix apps/p2 run check`: exit 0.
  - `bash scripts/check-leaks.sh` (modo árvore): exit 1. O gitleaks e o trufflehog deram limpo. Os 1565 achados são do scan de identificadores pessoais (`~/.config/nycode/identifiers`).
    - Nenhum achado está nos 25 arquivos alterados (`comm` da lista de arquivos com a do log).
    - 1260 estão em `packages/env/daemon/target`, que o `.gitignore` ignora. O resto está em `node_modules`, em `dist` e em arquivos versionados que este trabalho não muda, como `docs/bench`, `docs/audits`, `apps/p2` e `.github/CODEOWNERS`. Como nenhum deles muda neste trabalho, o `origin/main` deve dar o mesmo resultado nesta máquina (dedução, não rodado).
    - O modo do pre-commit sobre os 25 arquivos (`check-leaks.sh --staged <arquivos>`) deu exit 0: gitleaks, trufflehog e identificadores limpos.
  - Binário Bun linux-x64 (`build-binaries.sh --skip-install --skip-build --offline-model-data`): exit 0. O binário extraído responde `--help`, o `--version` dá `2.1.0`, e o `smoke-test-codemode-binary.mjs` imprime `NYCODE_CODEMODE_BINARY_SMOKE_OK`.
  - O `scripts/ci/run-static.sh` e o `bench/run.py affects` dependem dos commits e rodam na tarefa 14.

## Surpresas

- O A6 previa que o vermelho do #1835 podia não aparecer sem ASAN. Ele aparece em 2 dos 3 programas: no 3.6.4, liberar o WeakMap derruba a VM com um trap do wasm.
- A revisão de contexto novo do plano falhou três vezes com `429 rate_limit_error` (limite de uso da conta).
  - Duas falhas foram no planejamento (sonnet-5-5 e haiku-5-5) e uma no início da execução (sonnet-5-5, run `bg-b73bb32c`).
  - Pelo A1 do plano, as tarefas de escrita (2 a 10) e o gate (13) seguem na sessão principal, e a revisão roda quando a cota voltar, antes da tarefa 12.
- A política de roteamento de subagentes mudou às 14:50 de 2026-12-09 e passou a listar só modelos Gemini (`antigravity-acp2/gemini-4-neon`, `gemini-4-carbon` e `gemini-4-hydrogen`). Com isso o 429 da conta Claude deixou de bloquear, o conflito do A1 com a memória `no-claude-subagents` sumiu, e, a pedido do dono ("rode subagents"), as revisões da tarefa 12 rodaram em Gemini sem esperar a cota.
- O arquivo de plano é da sessão: o plano do `packages/ai` (#561) estava no mesmo `~/.nycode/agent/plans/2026-12-09-01a25926.md`, e o plano deste trabalho o regravou. O registro do #561 aponta para esse caminho, que agora mostra outro plano.

## Log de decisões

O plano é um arquivo da sessão. Por isso as decisões que valem para o código ficam copiadas aqui.

- D1: só entrou o que tinha certeza acima de 90%, com o código relido e um alvo em fonte primária. O resto está em Não feito.
- D2: nada muda em `packages/durable`, porque o #556 remove o pacote.
- D3: nenhum arquivo de código novo. `src/`, `src/runtime/`, `test/` e `test/sandbox/` já têm 7 arquivos de código cada, o limite do `structure_changed.py`.
- D4: o dreno lança `new JSException(vm.getException())`, como o `executePendingJobs()` da biblioteca. Entrou porque o t2 ficou vermelho no 3.7.1 (A9).
- D5: a fronteira do remoto tem duas partes. O `remoteFailure` (`remote.ts`) valida a `failure`, e o `malformedField` (`protocol.ts`, dono dos tipos do fio) valida cada variante depois do guard de tag. O guard `isWorkerToHostMessage`, só de tag, e o teste dele não mudaram, porque o `remote.ts` o usa para rotear. As duas funções recebem `unknown`, porque o valor vem do fio.
- D6: o store usa `Object.fromEntries`, que define `__proto__` como chave própria. `Object.create(null)` foi descartado, porque mudaria o protótipo que os consumidores esperam.
- D7: o `interruptBudget` é validado nos construtores, como o `memoryLimitBytes`. No `serve`, o valor inválido do pedido conta como ausente, como a memória.
- D8: uma tupla sem `items` continua fechada, porque `declarations.test.ts:272-274` fixa `[string, number]`. Por coerência, `items: true` e um `items` que rende `unknown` também fecham.
- D9: o quickjs-wasi sobe para 3.7.1 nos dois pins. O `apps/p4` fica em 3.6.2, porque o #556 o remove.
- D10: a entrega só abre o PR: sem merge, sem rodada de bench-pr e sem waiver.
- D11: a recusa dos journals de workflow gravados antes da troca é intencional. O fingerprint leva a versão do quickjs-wasi e do QuickJS, e retomar com outra VM daria resultados diferentes. A mudança está no CHANGELOG do coding-agent.
- D12: o teste do coding-agent que fixava o OOM capturável passou para o contrato novo.
  - Contrato antigo, "limits script memory so runaway allocations fail inside the script": o script capturava `InternalError: out of memory` no `catch`, devolvia `{ n, error }`, e o teste esperava `isError: false`, "out of memory" no erro e `n < 512`.
  - Contrato novo, "ends a script that runs out of memory, even inside try/catch": o script imprime `a.length` a cada 16 entradas e tem um `catch` que solta o array e imprime `caught`. O teste espera `isError: true`, "out of memory" na saída, nenhuma linha `caught`, pelo menos um número impresso e o maior abaixo de 512.
  - Os dois provam o mesmo limite: o script para bem antes de 512 entradas de 1 MiB.
  - A fonte é o CHANGELOG do quickjs-wasi 3.7.0 (#65): "Out-of-memory errors (`InternalError: out of memory`) can no longer be caught by guest code: guest `catch`/`finally` blocks are skipped". O t1 da tarefa 2 mostra o mesmo contrato nos 3 backends do codemode.
- D13 não foi seguido. Os três lotes de `swarm-worker` não rodaram: a cota da conta deu 429 (Surpresas), e, pelo fallback do A1, a sessão principal escreveu as tarefas 2 a 10.
- D14: seis commits, que agrupam as tarefas que dividem arquivos.
  - C1: tarefas 2 a 4, sem o `README.md` e o `sandbox-api.ts`, com os lockfiles;
  - C2: tarefas 5 a 7; C3: tarefa 8;
  - C4: tarefa 9, mais as linhas de OOM da tarefa 4 no `README.md` e no `sandbox-api.ts`;
  - C5: tarefa 10; C6: este registro e os CHANGELOGs.
  - O C1 e o C2 levam `!` no título (`fix(codemode)!:`), que o plano não tinha: os dois mudam contrato público (o OOM deixa de ser capturável, e um `interruptBudget` inválido lança), e o formato de commit do `AGENTS.md` pede `!` numa mudança que quebra.
- Suposições:
  - A1 ⚠, oferecida para veto, sem resposta: subagentes Claude (sonnet-5-5) fariam worker, revisão, gate e entrega, contra a memória `no-claude-subagents` (2026-12-03). As políticas de roteamento de 2026-12-08 só listam modelos Claude. Com o 429, valeu o fallback: escrita e gate na sessão principal, e a revisão, a entrega e a revisão do plano esperam o reset da cota. Superada às 14:50: a política passou a listar só Gemini (Surpresas), e os subagentes restantes rodam em Gemini.
  - A2, validada na tarefa 7: o `interruptBudget` recusa `Infinity`, que no inline bloquearia a thread para sempre num laço infinito.
  - A3, validada na tarefa 9: o L1-06 só ganha o aviso no Deploy do README do exemplo.
  - A4, validada por uma sonda no dist construído (backend inline, 8 MiB): o OOM, dentro de `try/catch` e depois de um `await`, termina com `ok: false`, `kind: "sandbox"` e `InternalError: out of memory`. Antes era `kind: "script"`. O coding-agent mostra "Script sandbox failed: …", e o runner de workflows não repete a execução em nenhum dos dois kinds. Na tarefa 12, o t1 e o t2 passaram a fixar o kind, e uma sonda mostrou que o OOM ao compilar continua `kind: "script"`.
  - A5: a execução rodou no worktree `fix/codemode-soteiros-2026-12-09`, criado de `origin/main`.
  - A6: o vermelho do #1835 apareceu em 2 dos 3 programas (Surpresas).
  - A7: o teste do D12 atualiza o contrato sem enfraquecer o teste. A `doces-ou-travessuras` confere isso na tarefa 12.
  - A8, validada na tarefa 3: o estouro de pilha continua um `RangeError` capturável no QuickJS-NG 0.18.0.
  - A9, validada nas tarefas 3 e 4: no 3.7.1, um OOM dentro de um job de promise faz `qjs_execute_pending_job()` devolver < 0, e o dreno perdia a mensagem.
  - A10, validada na tarefa 3: `PINNED_FIRST_RANDOM` e `PINNED_SEED_ZERO` não mudaram.
- Desvios por tarefa:
  - Tarefa 8: o tipo próprio sai por `typeOf` sobre o mesmo schema sem os combinadores, e não por `toType`, para não gastar profundidade no mesmo nó. O caso `items: true` entrou no teste para fixar o D8.
  - Tarefa 9: o bullet **Budget.** diz que 0, um negativo ou NaN parariam o script na primeira consulta, e que Infinity nunca o pararia. Não cita frações, porque 1,5 só para na segunda consulta. O README lista os imports do wasm sem citar versão; este registro liga a lista ao 3.7.1.
  - Tarefa 10: a asserção que exige o `quickjs-wasi` entre os imports nus entrou depois do defeito semeado, para a checagem das `dependencies` não passar com um conjunto vazio.
  - Tarefa 12: as correções da revisão foram só as ligadas ao diff. Os arquivos editados já estavam no mapa de commits: os dois testes de OOM no C1, `declarations.ts` e o teste no C3, `README.md` e `sandbox-api.ts` no C4, o CHANGELOG do codemode no C6.
  - Tarefa 14: o `run-static.sh` do head com os 6 commits falhou em três passos.
    - O markdownlint acusou MD050 neste registro: o `__proto__` sem crase na linha 6 do Progresso virou negrito com sublinhado, e os `**` depois dele ficaram inconsistentes. A correção (crase) entrou num sétimo commit, fora do D14.
    - O `pytest + coverage` e o `diff-cover` falharam por ambiente: o `coverage` de `~/.local/bin` é uma ferramenta do uv sem pytest (`No module named 'pytest'`), e sem o `coverage.xml` o diff-cover não roda.
    - Por isso o gate do head commitado usa o `scripts/ci/local.sh`, como no #561. Ele roda o `run-static.sh` com um HOME descartável e um venv com os pacotes fixados por hash, e roda também o ci-security e o instruction-budget.

## Resultados

- As tarefas de código (2 a 8 e 10) terminaram com vermelho antes e verde depois. A tarefa 9 é só de docs, conferidas frase a frase. As correções da revisão (tarefa 12) também têm vermelho e verde. O gate único (tarefa 13) passou, com a ressalva do `check-leaks.sh` em modo árvore.
- Critérios de aceitação:

| AC | Estado | Evidência |
|:-|:-|:-|
| AC1, quickjs-wasi 3.7.1 exato | atendido | tarefa 3: pins, lockfiles, `check:install-lock:coding-agent` e `npm ls` |
| AC2, OOM encerra a execução | atendido | t1 e t2 verdes nos 3 backends; docs da tarefa 4 |
| AC3, programas do #1835 | atendido | t3 verde nos 3 backends no 3.7.1 |
| AC4, `failure` malformada | atendido | tarefa 5 |
| AC5, campos da ponte | atendido | tarefa 5 |
| AC6, `__proto__` no store | atendido | tarefa 6 |
| AC7, `interruptBudget` | atendido | tarefa 7 |
| AC8 e AC9, declarações | atendidos | tarefa 8 |
| AC10, docs | atendido | tarefa 9 |
| AC11, dist-closure | atendido | tarefa 10 |
| AC12, registro e CHANGELOGs | atendido | este registro e o `[Unreleased]` dos CHANGELOGs do codemode e do coding-agent |
| AC13, gate | atendido, com uma ressalva | tarefa 13: todos os comandos com exit 0 e cobertura acima de 80% em cada arquivo, menos o `check-leaks.sh` em modo árvore. Ele falha por identificadores pessoais fora do diff, e o mesmo scan sobre os 25 arquivos alterados dá exit 0. O `run-static.sh` roda depois dos commits (tarefa 14) |

- Scorecard soteiros do `packages/codemode` depois das mudanças:

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna menor | o quickjs-wasi 3.7.1 é o `latest` (npm, 2026-12-09); o CI testa só no Node 22 e o vitest está em 4.1.12, lacunas do repositório |
| Segurança (L1) | lacuna menor | nenhuma fuga da VM achada; o fail-open do remoto, os campos da ponte e o `__proto__` foram fechados com teste; ficam L1-01, L1-03, L1-04, L1-05 (hipótese) e L1-06 (só o aviso) |
| Erros e caminhos de falha (L2) | lacuna | OOM, falha remota, ponte e orçamento cobertos; ficam L2-02 (sem teto de chamadas), L2-03, L2-05 e as notas N3, N4, N9 e N12 |
| Dados e contratos (L3) | lacuna menor | declarações com tipo próprio e tuplas abertas; ficam L3-03, L3-04 e L3-07. A saída da lane L3 veio truncada e sem scorecard próprio, então a base são os achados relidos |
| Desempenho | não avaliada | nada foi medido: latência, a memória depois do `dispose()` e o L1-05 |
| Observabilidade | lacuna menor | o OOM chega ao host com a mensagem; o `discardOutput` descarta os diagnósticos do motor (N6) |
| Testes e gates (L4) | lacuna | vermelho e verde em cada correção, e controle negativo no dist-closure; ficam L4-01 a L4-10 e o `skipIf` (N10) |
| Entrega e cadeia de suprimentos | lacuna menor | pin exato, lockfiles e install-lock conferidos; o wasm é carregado sem conferir o hash (N4 do L1) |
| Documentação | sem lacuna conhecida | README, exemplo, JSDoc e docs do coding-agent conferidos com o código (tarefa 9) |
| Web UI | não se aplica | o pacote não tem interface |

## Fechamento 2026-12-11

Fechamento dos itens abertos, no `origin/main` `85dcb369b` (branch `fix/soteiros-close-codemode-2026-12-11`). O PR #582 (`e8433dfdb`) integrou todos os PRs desta auditoria sem veto do dono. As âncoras `arquivo:linha` desta seção são do HEAD `85dcb369b`; as da seção "Não feito" são do `2e2649f4e`.

Classes: (a) já corrigido ou aceito; (b) defeito aberto com alvo estável e fonte; (c) pede decisão do dono ou rodada de bench A/B; (d) nota, sem alvo estável e sem fonte; (e) não avaliado aqui. "aberto (próximo lote)" é um (b) que ficou de fora desta passada.

Sondas de avaliação (scripts em `/tmp`, backend inline, `quickjs-wasi` 3.7.1):

- Regex `/(a+)+$/` sobre 34 `a` e um `b`, com `interruptBudget` 2000: `kind: "timeout"` em 339 ms. O regex consulta a interrupção.
- `let s = "abcdefgh"; for (24x) s = s + s; return s.split("").length` (um único `split` sobre 134 milhões de caracteres), com o mesmo orçamento: o orçamento não o corta. Sem `memoryLimitBytes`, termina em `out of memory` depois de 36,8 s. Com 32 MiB, em 69 ms; com 256 MiB, em 794 ms.
- `maxMemoryLimitBytes` do operador em `serveCodemodeRemote` com `0`, `NaN` e `-1`: o script de 20 MiB terminou `ok` (limite desligado). `maxInterruptBudget` `NaN` e `0`: `timeout` na primeira consulta.
- Global chamado `Object`, `Array` ou `JSON`: o construtor aceita, e cada execução falha com `kind: "sandbox"` e `TypeError: property is not configurable`.
- `execute("return 1", { store: { a: 1n } })` lançava `TypeError` no ponto da chamada, e não rejeitava a promessa.
- `store(chave + i, undefined)` 20 vezes com chaves de 1 milhão de caracteres: `storeWrites.delete` voltou com as 20 chaves, 20 MB, sem passar pelo `MAX_STORE_TOTAL_CHARS`.
- `resolveSchemaRef("#/$defs/", …)` devolvia `$defs`, e `"#/"` a raiz, em vez da chave `""` (RFC 6901).
- O `dispose()` do `quickjs-wasi` 3.6.4 (`npm pack`) e o do 3.7.1 são iguais: só soltam as referências, sem `JS_FreeRuntime`.
- `tsc` 7.0.2 (Node16, strict, `skipLibCheck: false`) compila um consumidor do `declarations.d.ts` emitido, que mantém os imports `./runtime/sandbox-api.ts`.

| Item (id e linha do doc) | Classe | Evidência e teste |
|:-|:-|:-|
| Progresso 15, plan-reviewer (L28) | (a) | caixa do PR antigo; o #582 foi mergeado (`git log -- packages/durable`: `e8433dfdb`), então a revisão do plano perdeu o objeto |
| A1 ⚠ oferecida ao veto (L308) | (a) | o #582 integrou o PR sem veto do dono; a suposição já estava superada (L308) |
| Surpresas: o arquivo de plano é da sessão (L278) e `run-static` falhou por ambiente (L323-326) | (a) | PR mergeado; as decisões que valem estão no Log de decisões |
| Achado 1, declarações mais longas e efeito no modelo não medido, D10 (L51-54, L293) | (c) decidido | Q1; `schemaToType` ainda rende `Own & (A \| B)` (`declarations.ts:236-243`). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mantém as declarações mais longas: o texto vai ao modelo e não há medida. |
| Achado 2, o upstream tem o fail-open do L2-01 (L55) | (a) | `portable.test.ts`, "fails as a sandbox error when the remote sends a failure with %s" (7 casos) acusa a volta do fail-open |
| Achado 3, teste D12 não rodou no 3.6.4 (L56) | (a) | o 3.6.4 saiu do repositório; o teste está em `options-store-and-models.test.ts:96` |
| Achado 4, chaves `undefined` no despacho por tipo (L57) | (b) corrigido | `declarations.ts:263-268` (estava em `:245` e `:248`); teste `declarations.test.ts`, "schemaToType without a type > picks object or array by a value, not by the key being present". Vermelho antes: `Received: "{ [key: string]: unknown; }"` |
| L1-05, built-in longo sem consulta (L65) | (d) | medido acima: o regex é cortado; o `split` único não é, mas a duração fica limitada pela memória (69 ms com 32 MiB do Durable Object, 794 ms com 256 MiB do coding-agent). A causa é do motor, e o limite prático é o do L1-04 |
| L1-04, sem `memoryLimitBytes` o heap vai a 4 GiB (L66) | (c) decidido | Q2; `sandbox-api.ts:132`; 36,8 s até o OOM medido; o coding-agent passa 256 MiB (`worker-pool.ts:12`) e o Durable Object 32 MiB (`cloudflare.ts:32`). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/limits/default-memory.test.ts`, 8 testes: padrão, valor explícito menor e maior, e 4294967295, nos backends worker e inline; `DEFAULT_MEMORY_LIMIT_BYTES` em `execution.ts`, aplicado em `host.ts` e `inline.ts`; README e CHANGELOG atualizados). Vermelho antes: `expected { ok: true, value: 300, …(3) } to match object { ok: false, error: { …(2) } }` (2 dos 8 testes, um por backend; os outros 6 já passavam). O `RemoteCodemodeSandbox` continua sem enviar limite (o remoto aplica o seu). O fingerprint do modo determinístico inclui o heap, então journals gravados sem limite recusam retomar |
| L1-03, sem teto próprio de `timeout_ms` no host (L67) | (c) decidido | Q3; `source.ts:90` aceita até `MAX_TIMEOUT_MS`; o valor aparece na descrição que o modelo vê. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mantém o teto em `MAX_TIMEOUT_MS`: quem chama decide e a sessão pode abortar. |
| L1-01, remoções fora do `MAX_STORE_TOTAL_CHARS` (L68) | (c) decidido | Q4; confirmado pela sonda (20 MB de chaves em `storeWrites.delete`); `prelude-source.ts:343`; mexer no prelude muda o fingerprint e recusa os journals gravados. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Fica como está (C); a correção entra no prelude junto com a próxima mudança dele (A), que já muda o fingerprint. |
| L1-06, exemplo Cloudflare sem autenticação no código (L69) | (a) | o aviso está em `examples/cloudflare/README.md:35-40` (A3, L309) |
| Notas N2 (`eval`), N4 (hash do wasm), N5 (caminhos nos erros), N6 (cerca de código), N7 (L70) | (d) | N2: o `eval` roda só dentro da VM, sem capacidade do host. N4: o hash fixo pede manutenção a cada versão do `quickjs-wasi`. N5: `host.ts:26`, `inline.ts:84`, `remote.ts:314` citam o caminho do wasm no `ENOENT`. N6: `declarations.ts:93-99`. N7: a sonda deu `TypeError: property is not configurable` por execução; falha fechada, mas tardia, e uma lista dos globais do QuickJS pede manutenção |
| L2-02, sem limite de chamadas de ferramenta (L72) | (c) decidido | Q5; `execution.ts:417` e `:426` (o array `calls` cresce sem teto); `NESTED_CALL_LIMITS.maxCalls` de 256 (`nested-tool-calls.ts:27`) limita só o registro no coding-agent, não a execução. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem opção `maxToolCalls`: é adição de API sem defeito, e cortar a execução em `NESTED_CALL_LIMITS.maxCalls` quebraria laços legítimos. |
| L2-03, erros embrulhados sem `Error.cause` (L73) | (d) | `host.ts:26,36`, `inline.ts:84`, `remote.ts:314`: o `Execution` transforma o erro em mensagem (`execution.ts:297`, `errorMessage`), então a causa nunca sai da biblioteca |
| L2-05, vaga de worker ocupada depois da execução (L74) | (d) | de propósito: `host.ts:38` solta a vaga no `exit` do worker, para o teto de threads valer (`acquireWorker`); o comentário de `host.ts:14-19` explica o Bun |
| `maxInterruptBudget` e `maxMemoryLimitBytes` do operador sem validação (L75) | (b) corrigido | `remote.ts`, `invalidServeLimit` (`serveCodemodeRemote` falha cada pedido com `kind: "sandbox"`). Teste `portable.test.ts`, "fails every request when the operator's limits are not usable". Vermelho antes: `expected { ok: true } to match { ok: false, error: { kind: "sandbox", message: "maxMemoryLimitBytes must be … got 0" } }`. Mudança de comportamento, em `### Breaking Changes` do CHANGELOG: `maxMemoryLimitBytes: 0` (ou `NaN`, negativo) no Durable Object, que antes rodava sem limite, passa a falhar cada pedido; migração: limite positivo ou opção ausente. Ver a linha da revisão de 2026-12-11 |
| N3 do L2, `execute()` lança de forma síncrona com store que não é JSON (L76) | (b) corrigido | `execution.ts`, `execute()` rejeita a promessa. Teste `store.test.ts`, "rejects, without throwing at the call, a store that is not JSON" (3 backends). Vermelho antes: `expected [Function] to not throw an error but 'TypeError: Do not know how to serialize a BigInt' was thrown`. Mudança de comportamento (CHANGELOG, `### Fixed`): quem cercava a chamada de `execute()` com `try`/`catch` síncrono deixa de capturar o erro, que agora chega como rejeição da promessa |
| N4 do L2, `timeoutMs` 0 ou negativo vira 1 ms (L76) | (d) | `execution.ts:98-104` aceita todo número finito até `MAX_TIMER_DELAY_MS`: um prazo já vencido; o coding-agent nunca passa menos de 1 (`execute.ts:239`, `Math.max(1, …)`) |
| N5 do L2 e A4, teto de saída e estouro de pilha dão `kind: "script"` (L76) | (d) | de propósito: o `RangeError` é lançado dentro do script (`prelude-source.ts`, `output()`); `limits-and-lifetime.test.ts:125` fixa `kind: "script"` |
| N6 do L2, `discardOutput` descarta os diagnósticos do motor (L76) | (d) | `vm.ts:133-145`, escolha documentada: a saída pertence ao host (uma TUI) |
| N9, o servidor do Durable Object não tem prazo de relógio (L76) | (d) | documentado em `inline.ts:11-20`: o relógio congela na CPU do Workers, e o orçamento de interrupções é o limite |
| N10, `skipIf` do `dist-closure` (L76) | (d) | `dist-closure.test.ts:118,137,147,158`: 4 testes pulados sem o `dist` (rodada do pacote inteiro aqui); o gate constrói antes de testar |
| N11, tetos de 1000 ms em `worker-lifetime.test.ts:229-230` (L76) | (d) | o tempo vem de `performance.now()` desde o início do processo do fixture (`worker-process-exit.ts:5`), com o aborto em 100 ms e 10 vezes de folga; `rg worker-lifetime docs/MEMORY.md` não tem nenhuma queda registrada |
| N12, `workerUrl` sem handshake (L76) | (d) | `host.ts:33`; um worker que não responde cai no `timeoutMs`; sem incidente |
| L3-03, colisão de nomes no `registerTool` (L77) | (c) decidido | Q6; fixada por `tools-and-globals.test.ts:47-70`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mantém o primeiro nome vencendo, como o teste fixa: lançar quebraria sessões com servidores MCP de nomes parecidos. |
| L3-04, gramática Lark (L78) | (d) | `source.ts:24` vai ao provedor (`tool.ts:423`): mudá-la muda o que o modelo recebe; nenhuma rejeição de provedor registrada |
| L3-07, pedido remoto sem versão de protocolo (L78) | (d) | hipótese; `malformedField` (`protocol.ts:123`) já falha fechado em mensagens fora da forma |
| L3, guards do fio sem ligação de compilação com a união (L79) | (d) | D5 (L288): o guard só de tag é intencional; `portable.test.ts:303`, "accept only the tagged messages of their direction, from any wire value" |
| L3, `exports` sem `default` nem `module-sync` (L79) | (d) | pacote só ESM (`"type": "module"`) com condição `import`; ninguém o carrega por `require` |
| L3, sem LICENSE em `files`; `engines` cita só o node (L79) | (d) | `license: "MIT"` e `engines.node >=22.19.0` existem; não há arquivo LICENSE no pacote, que não vai ao npm (`publish.yml:1-3`, L106) |
| L3, `.d.ts` mantêm imports `.ts` (L79) | (a) | sonda acima: o consumidor compila com `tsc` 7.0.2 estrito e `skipLibCheck: false` |
| L3, `nullable` é ignorado (L79) | (d) | `nullable` é do OpenAPI 3.0; o MCP usa JSON Schema 2020-12 (L102) |
| L3, `resolveSchemaRef` descarta segmentos vazios (L79) | (b) corrigido | `declarations.ts:180-185`. Teste `declarations.test.ts`, "resolveSchemaRef > reads an empty pointer segment as the key of the empty string". Vermelho antes: `expected { '': {…}, x: {…} } to be { type: 'string' }` |
| L3, falta `sideEffects` (L79) | (d) | `worker.ts:35` roda ao ser importado, então um `false` geral seria errado |
| L3, `execution.ts` com três responsabilidades (L79) | (d) | 650 de 800 linhas (`wc -l`); `structure_changed.py` passa |
| L4-01, `cloudflare.ts` sem teste em workerd (L80) | (b) corrigido | `test/deterministic*.test.ts` foram para `test/deterministic/` (`git mv`, só o import relativo mudou; os dois arquivos passam: 3 e 32 testes), liberando `test/` para o novo `test/cloudflare.test.ts` (5 testes). Os stubs são `vi.mock("cloudflare:workers")` e `vi.mock("quickjs-wasi/quickjs.wasm")` (devolve o módulo QuickJS real compilado); o teste roda um script por `createInlineCodemodeSandbox` e por `RemoteCodemodeSandbox` sobre o `CodemodeSandboxDurableObject`, e fixa os limites padrão (budget de `DEFAULT_INTERRUPT_BUDGET`, 32 MiB) e o override por subclasse. Sem teste antes: 0% do arquivo. Vermelho com `DEFAULT_REMOTE_MEMORY_LIMIT_BYTES` trocado para 31 MiB: `expected { wasm: WebAssembly.Module{}, …(2) } to deeply equal { wasm: Any<Object>, …(2) }` |
| L4-02, `vitest.config.ts:3` sem cobertura (L80) | (b) corrigido | `vitest.config.ts` ganhou `coverage` (v8, `src/**/*.ts` sem `.d.ts`, `perFile` com 80% em linhas, funções, ramos e instruções); roda com `--coverage`. A primeira rodada do pacote falhou em `remote.ts` (funções 77,41%) e `worker.ts` (0%: o código só roda na thread do worker, que o processo de teste não mede). Testes novos: `test/worker/worker-entry.test.ts` (5, carrega `worker.ts` no processo com um `parentPort` falso) e `test/remote/serve-failures.test.ts` (5, transporte que falha e wasm que não carrega). Rodada final (depois do L1-04): 17 arquivos de teste (331 passam, 4 pulados sem o `dist`), saída 0, todos os arquivos de `src` com pelo menos 80% (menor: `protocol.ts` 93,93% linhas, 85,71% ramos; `vm.ts` 87,5% ramos). O CI ainda não roda `--coverage` (workflow fora desta passada) |
| L4-03, `worker-lifetime.test.ts:216` pula o Bun (L80) | (d) | o `bun --version` decide (`:210`); a rodada de Node roda sempre |
| L4-05, casos pesados no timeout de 5 s (L80) | (d) | pacote inteiro em 18,5 s com 24 threads, sem queda; nenhum caso falhou por tempo |
| L4-07, janela do teto de saída (L80) | (d) | `limits-and-lifetime.test.ts:135`, 2 MiB de folga sobre `MAX_OUTPUT_CHARS`; sem queda registrada |
| L4-08, retentativa de `wasm.ts:28` sem teste (L80) | (b) corrigido | teste `portable.test.ts`, "loadQuickJSWasm > retries a failed load on the next call and keeps a successful one". Vermelho com `modules.delete(resolved)` removido de `wasm.ts`: `ENOENT` na segunda chamada. Só teste |
| L4-09, semente aleatória de `source.test.ts:103` (L80) | (d) | o fast-check imprime a semente de uma falha; 110 arquivos de teste do repositório usam `fc.assert` do mesmo jeito |
| L4-10, `toThrow()` sem mensagem em `deterministic.test.ts:287` (L80) | (b) corrigido | os dois `toThrow()` agora esperam `/BigInt/`. Teste `deterministic.test.ts`, "leaves a call waiting when its answer cannot be serialized". Vermelho com o `JSON.stringify(outcome.value)` trocado por outro erro: `expected [Function] to throw error matching /BigInt/ but got 'other failure'` (o `toThrow()` antigo passava) |
| CI testa só no Node 22 (L81) | (c) decidido | Q7; `.github/workflows/ci.yml:37,100,149` usam 22, `ci-static.yml:53` usa 26, a máquina local roda 24. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem matriz de Node no CI nesta meta (minutos de CI limitados por cobrança); o risco continua registrado. |
| vitest 4.1.12, existe o 5.1.2 (L81) | (c) decidido | `npm view vitest version` dá 5.1.2; `package.json` fixa 4.1.12 (exato). Fora desta passada por regra (nenhuma mudança de versão nem de lockfile). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não nesta meta. Versão major, com risco de quebra que esta meta não mede; fica para um PR de dependência próprio. Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. |
| `packages/durable` e `apps/p4` (L83) | (a) | removidos pelo #556, integrado no #582: `ls packages/durable` e `ls apps` não existem |
| `AGENTS.md` com o caminho do gerador de install-lock (L84) | (a) | `rg install-lock AGENTS.md` só acha o link para o CONTRIBUTING (`AGENTS.md:77`); `CONTRIBUTING.md:76` tem `scripts/package-artifacts/generate-coding-agent-install-lock.mjs`, como `package.json:25,46` |
| `check-leaks.sh` em modo árvore (L85, AC13 L346) | (e) | não avaliado: pede o arquivo de identificadores do dono, baixa o trufflehog e lê o disco todo; o gate do orquestrador o roda |
| `dispose()` do quickjs-wasi não chama `JS_FreeRuntime` (L86) | (a) | pergunta fechada: o 3.6.4 e o 3.7.1 têm o mesmo `dispose()` (`dist/index.js`, solta referências e deixa a memória para o GC); comportamento da biblioteca, sem defeito no repositório |
| `nycode-cobertura.md:632` cita o 3.6.4 (L87) | (a) | registro histórico, como o doc diz |
| Scorecard: Desempenho não avaliada (L356) | (e) | medir latência e memória é benchmark, vetado nesta passada; só o L1-05 foi medido (sondas acima) |
| Scorecard: saída da lane L3 truncada (L355) | (a) | os itens L3 foram relidos um a um acima; nenhum achado novo |
| achado da revisão de 2026-12-11: `maxMemoryLimitBytes: 0` do operador no Durable Object | (b) corrigido | antes do fechamento (`85dcb369b`), `remote.ts` repassava o valor ao VM e o QuickJS lê `0` como sem limite; o README e o CHANGELOG de então nunca documentaram `0` como "sem limite" (só "limite máximo de um pedido e padrão quando o pedido não traz"), e o 2.1.0 já tratava `0` como defeito (`memoryLimitBytes` `0` passou a lançar no sandbox; o pedido remoto com `0` não levanta mais o limite). Era efeito acidental, então o novo comportamento fica (cada pedido falha com `kind: "sandbox"`) e a linha do CHANGELOG passou para `### Breaking Changes`, com a migração (limite positivo ou opção ausente). Teste: `portable.test.ts`, "fails every request when the operator's limits are not usable"; `serve-failures.test.ts` |
| achado da revisão de 2026-12-11: casos de `default-memory.test.ts` no timeout de 5 s | (b) corrigido | oito casos alocam cerca de 300 MiB cada, até 1,16 s sob carga, com 5 s de margem do vitest; cada caso ganhou `{ timeout: 30_000 }` (`ALLOCATION_TIMEOUT`), sem mudar asserções. Teste: `test/limits/default-memory.test.ts` (8 de 8) |

Perguntas ao dono (sim/não ou letra):

- Q1 (declarações mais longas): A) manter; B) implementar a simplificação e medir com bench-pr A/B. Recomendação: A até haver medida, porque o texto vai ao modelo. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): A (manter).**
- Q2 (L1-04): A) manter sem limite padrão; B) padrão de 256 MiB (o do coding-agent) em `CodemodeSandbox` e `InlineCodemodeSandbox`, com 4294967295 como saída para quem quer o máximo. Recomendação: B. Fonte: 36,8 s até o OOM sem limite, 0,8 s com 256 MiB. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): B, implementada nesta passada.**
- Q3 (L1-03): A) manter o teto em `MAX_TIMEOUT_MS`; B) teto menor no tool do coding-agent. Recomendação: A, porque quem chama já decide e a sessão pode abortar. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): A (manter).**
- Q4 (L1-01): A) corrigir no prelude (muda o fingerprint, journals antigos recusam retomar, como no 3.7.1); B) filtrar no host as remoções de chaves ausentes do snapshot (muda a semântica sob escrita concorrente); C) deixar. Recomendação: C agora e A junto da próxima mudança do prelude. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): C agora; A junto da próxima mudança do prelude.**
- Q5 (L2-02): A) sem limite; B) opção `maxToolCalls` opt-in, padrão desligado; C) padrão ligado. Recomendação: B. O 256 de `NESTED_CALL_LIMITS.maxCalls` limita só o registro, e cortar a execução nele quebraria laços legítimos. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): nenhuma opção `maxToolCalls` (nem B nem C).**
- Q6 (L3-03): A) manter o primeiro nome vencendo, como o teste fixa; B) lançar na colisão. Recomendação: A, porque B derruba sessões com servidores MCP de nomes parecidos. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): A (manter).**
- Q7 (Node no CI): adicionar o Node 24 à matriz de testes do `ci.yml`? Recomendação: sim, com custo de uma rodada a mais, porque `engines` é `>=22.19.0` e a máquina de desenvolvimento roda 24. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**

Contagem por linha da tabela (55: 53 do registro mais 2 achados da revisão de 2026-12-11): (a) 12, (b) corrigido 10 (8 do registro e os 2 achados da revisão), (b) aberto 0, (c) 0 sem decisão, (c) decidido 8 (sim, corrigido: 1, o Q2; não: 7, o Q1, o Q3 a Q7 e o vitest 5, major), (d) 23, (e) 2 (12 + 10 + 8 + 23 + 2 = 55; o N2 a N7 e a nota de Surpresas valem uma linha cada). Nenhum item ficou em "aberto (próximo lote)" e nenhuma pergunta ao dono ficou aberta.

## Fechamento 2026-12-12 (soteiros 2)

| Item (linha do registro) | O que mudou | Teste (vermelho, depois verde) | Fonte do alvo |
|---|---|---|---|
| L1-01, remoções fora do `MAX_STORE_TOTAL_CHARS` (l.67, l.393) | O prelude soma o tamanho da chave de cada remoção (uma vez por chave) ao total do store; passado o limite, `store` lança o `RangeError` "store is full". Remover e gravar a mesma chave de novo não cresce o total. O prelude muda, então o fingerprint muda e journals antigos recusam retomar (CHANGELOG). | `test/sandbox/store.test.ts` "bounds the keys of removals by the total store limit": 3 falhas (3 backends) na base, 27 verdes com a correção | `packages/codemode/README.md` ("all values together at most `MAX_STORE_TOTAL_CHARS`"), agora também sobre chaves removidas |
