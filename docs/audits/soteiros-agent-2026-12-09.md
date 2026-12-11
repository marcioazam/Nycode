# Auditoria SOTA de `packages/agent` (2026-12-09)

Pedido do dono: auditar `packages/agent` com a skill `soteiros` em todas as pastas e depois executar todas as recomendações com certeza acima de 90%, pesquisando na web. A auditoria leu o checkout principal, que estava parado no commit antigo `5845b49b6`. Cada recomendação foi conferida de novo em `origin/main` (`60db16d9c`, onde o pacote já está dividido em `src/proxy`, `src/provider-request` e `src/tool-calls`). As mudanças ficam no worktree `fix/agent-soteiros-2026-12-09`.

## Feito

| Item | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 1. Falha no `agentLoop` | `agentLoop()` e `agentLoopContinue()` chamavam `void runAgentLoop(...).then(...)` sem tratar rejeição. Se um hook lançava erro (`convertToLlm`, `transformContext`, `getSteeringMessages`, a `streamFn`), o stream não terminava e a rejeição ficava sem tratamento | o stream termina com uma mensagem do assistente `stopReason: "error"` (`"aborted"` se o sinal foi abortado), seguida de `turn_end` e `agent_end`, os mesmos eventos que o `Agent` emite numa falha. Os dois usam `src/run-failure.ts` | `termination-and-continuation.test.ts`: "agentLoop streams when a hook breaks its no-throw contract" |
| 2. `__proto__` no proxy | o `toolcall_end` copiava o tool call recebido com `Object.assign`, e uma chave própria `__proto__` (o `JSON.parse` a cria) trocava o protótipo do bloco | o parser recusa o evento como malformado | `stream-proxy-malformed-input.test.ts`: "a tool call carrying a __proto__ key" |
| 3. Linha sem fim no proxy | o buffer de linha crescia sem limite enquanto não chegava `\n` | a resposta falha quando a linha passa de 100 MiB (`100 * 1024 * 1024` caracteres) e o body é cancelado | `stream-proxy-malformed-input.test.ts`: "a stream line that grows past 100 MiB" |
| 4. Modelo dos exemplos | `README.md` e `examples/mcp-codemode/main.ts` usavam `claude-sonnet-4-6` | `claude-sonnet-5-5`, que já está no catálogo (`packages/ai/catalog/providers/labs/anthropic.ts`) | só documentação |

Contrato alterado (item 1): o comentário de `convertToLlm` em `src/types.ts` dizia que um erro lançado "interrompe o loop sem uma sequência normal de eventos". Agora diz que os streams de baixo nível terminam com a mensagem de erro e `agent_end`, e que `runAgentLoop()` rejeita. Os hooks continuam proibidos de lançar erro. A mudança só garante que o stream termine.

Ajuste de teste (item 3): na primeira versão, a fixture fechava o body logo após o último chunk. Cancelar um stream já fechado não chama o `cancel` da fonte, então a asserção `cancelled` testava a fixture e não o leitor. A fixture passou a manter um chunk a mais aberto, como um servidor que nunca termina a linha. O vermelho foi observado de novo com a correção revertida (`Received: "Connection closed by proxy server..."`).

## Não feito (certeza abaixo de 90%)

- __Timeout próprio no `streamProxy`.__ A pesquisa contradisse a premissa do achado: o `fetch` do Node (undici) já tem `headersTimeout` e `bodyTimeout` de 300 s por padrão, e o `bodyTimeout` mede o intervalo entre pedaços do body. Um proxy travado já falha em 5 minutos. Um prazo menor seria uma opção nova de API, sem pedido.
- __Vitest 4.1.12 → 5.1.2.__ É versão major e está fixada em 11 `package.json` do monorepo. Migrar é tarefa do repositório inteiro, com o guia de migração do Vitest 5, e não deste pacote. O mesmo vale para `@types/node` 22.20.5 (o último patch da linha 22 é 22.20.7).
- __Fallbacks `options ?? {}` e `streamFn ?? getDefaultStreamFn()`.__ São compatibilidade intencional (#6915 do upstream, com teste próprio: "uses the configured default when a legacy caller omits streamFn"). O AGENTS.md exige perguntar antes de remover código intencional.
- __Já resolvido em `origin/main`:__ validação de `contentIndex` e de formato dos eventos (`src/proxy/proxy-event-parser.ts`), e testes de HTTP não-OK, JSON malformado e abort no meio do stream.

## Pesquisa (2026-12-09)

Perplexity como primeiro provedor e Keenable como provedor independente, nos mesmos temas. As citações foram conferidas nas páginas primárias:

- Node `--unhandled-rejections`, modo padrão `throw` (encerra o processo): <https://nodejs.org/api/cli.html>
- typescript-eslint `no-floating-promises` (`void` não trata a rejeição): <https://typescript-eslint.io/rules/no-floating-promises/>
- Valores padrão de `bodyTimeout` e `headersTimeout` do undici: <https://undici.nodejs.org/api/Dispatcher>
- OWASP, validação de entrada e poluição de protótipo: <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>, <https://cheatsheetseries.owasp.org/cheatsheets/JavaScript_and_TypeScript_Security_Cheat_Sheet.html>
- Buffer sem limite em parser SSE e opção `maxBufferSize`: <https://github.com/rexxars/eventsource-parser/blob/main/README.md>. Teto padrão do cliente `eventsource` 5.1.7: `DEFAULT_MAX_BUFFER_SIZE = 100 * 1024 * 1024` (`src/EventSource.ts:20`, tarball do registro npm)
- Claude Sonnet 4.6 saindo do seletor, com Sonnet 5.5 como substituto recomendado: <https://support.claude.com/en/articles/18537562-claude-sonnet-4-6-is-leaving-the-model-selector-and-model-list>
- Versões: <https://registry.npmjs.org/-/package/vitest/dist-tags> (latest 5.1.2), <https://registry.npmjs.org/-/package/@types/node/dist-tags>, <https://endoflife.date/api/v1/products/nodejs> (LTS ativa mais nova: 26)

Lacuna: a página de descontinuações da Anthropic não deu uma data de aposentadoria para `claude-sonnet-4-6` na API. A troca nos exemplos segue a recomendação de substituto, não um fim de vida confirmado.

## Verificação (worktree sobre `60db16d9c`, alterações ainda sem commit)

- Vermelho antes de cada correção: os 2 testes do `agentLoop` (stream que não terminava e rejeição sem tratamento), o de `__proto__` (`stopReason` `toolUse` em vez de `error`) e o da linha sem fim (de novo com a correção revertida, depois do ajuste da fixture). Verde depois.
- `npm run check`: exit 0. A primeira rodada falhou só porque o worktree novo não tinha `packages/ai/src/providers/data/` (gitignored); o `npm run build` gerou esses arquivos (`generate-models`).
- `npm run build`: exit 0.
- `./test.sh`: `packages/agent` com 23 arquivos e 175 testes passando, e os demais pacotes verdes, exceto o `coding-agent`. Ele teve 1 falha na primeira rodada e 6 na segunda, todas de tempo e com a máquina em load 40+ (um Terminal-Bench de outra sessão). Os 6 arquivos passaram sozinhos (108 de 108 testes) e o teste da primeira falha passou 5 de 5 vezes. Nenhum deles importa `@nycode/agent-core` direto, mas o `tool-renderer-examples` e o RPC sobem sessões completas. Por isso o `./test.sh` não ficou verde nesta máquina: a instabilidade desses testes é um defeito fora do escopo, registrado no `docs/MEMORY.md`.
- Cobertura v8 (linhas/ramos) nos arquivos alterados: `run-failure.ts` 100/100, `agent-loop.ts` 99,2/90,8, `agent.ts` 92,4/82,9, `proxy-event-parser.ts` 100/96,8, `stream-proxy.ts` 99,2/90,4.
- Não rodou: `scripts/ci/run-static.sh` (compara commits `BASE..HEAD` e não há commit) e `bench-pr`.

## Fechamento 2026-12-11

Todo item aberto do documento foi classificado em `85dcb369b` (`origin/main`, depois do merge do PR #582, que levou os quatro itens de "Feito" e a auditoria sem veto do dono). Classes: (a) já resolvido ou moot, (b) defeito aberto com alvo estável citado, (c) precisa de decisão do dono ou de A/B medido, (d) nota sem alvo estável, (e) não avaliado. Nenhum código mudou nesta passada: o único item que seguia aberto era uma atualização de dependência (Vitest 5), hoje (c) decidido não.

Conferência dos testes de "Feito" em `85dcb369b`: `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/agent-loop/termination-and-continuation.test.ts test/proxy/stream-proxy-malformed-input.test.ts test/agent/agent-state-and-events.test.ts`, a partir de `packages/agent`: 3 arquivos, 43 testes passando. A primeira rodada falhou só por faltar `packages/ai/src/providers/data/` (gitignored); `npm run hydrate:model-data` o gerou.

| Item (linha) | Classe | Evidência em `85dcb369b` | Teste que prova |
|:-|:-|:-|:-|
| 1. Falha no `agentLoop` (l.9) | a | `src/run-failure.ts` existe e `runFailureEvents` é importado em `src/agent-loop.ts:10` e `src/agent.ts:17` | `termination-and-continuation.test.ts`: "agentLoop streams when a hook breaks its no-throw contract" (l.442), verde |
| 2. `__proto__` no proxy (l.10) | a | `src/proxy/proxy-event-parser.ts:137`: `Object.hasOwn(toolCall, "__proto__")` lança "toolCall must not carry a __proto__ key" | `stream-proxy-malformed-input.test.ts:140`, verde |
| 3. Linha sem fim no proxy (l.11) | a | `src/proxy/stream-proxy.ts:40` `MAX_LINE_CHARS = 100 * 1024 * 1024`; teto aplicado em `:174` | `stream-proxy-malformed-input.test.ts:158`, verde |
| 4. Modelo dos exemplos (l.12) | a | `packages/agent/README.md:20` e `examples/mcp-codemode/main.ts:24` usam `claude-sonnet-5-5`; `rg "sonnet-4-6" packages/agent` não acha nada | só documentação |
| Contrato de `convertToLlm` (l.14) | a | `src/types.ts:215-216`: "`agentLoop()` and `agentLoopContinue()` end their stream with an error assistant message and `agent_end`, while `runAgentLoop()` rejects" | os testes do item 1 |
| Ajuste da fixture do item 3 (l.16) | a | fixture e asserção `cancelled` já estão no teste do item 3, verde acima | `stream-proxy-malformed-input.test.ts:158` |
| Timeout próprio no `streamProxy` (l.20) | d | Premissa confirmada: <https://undici.nodejs.org/api/Dispatcher> dá 300 s de padrão para `headersTimeout` e `bodyTimeout`; `undici` 8.14.1 do repositório: `lib/dispatcher/client.js:320-321` (`300e3`). `engines.node` é `>=22.19.0` (`package.json:66`, CI em Node 22, `.github/workflows/ci.yml`); o Node 22 não existe nesta máquina (só o 24.22.3 e o 24.14.0), então o padrão do `fetch` embutido no 22 vem da documentação e não de uma execução. `streamProxy` só é chamado dentro de `packages/agent`; nenhum código do Nycode o usa (`rg streamProxy packages --glob '!packages/agent/**'` sem resultado), então nenhum caminho do Nycode troca o dispatcher dele. Quem embute o pacote dentro do `coding-agent` herda `configureHttpDispatcher` (`packages/coding-agent/src/core/http/http-dispatcher.ts:186-211, 304`), com `httpIdleTimeoutMs` padrão de 300 000 ms; o valor "disabled" (0) é escolha explícita do usuário e tira o teto. Um prazo menor seria opção nova de API, sem pedido: nota, não FINDING | não se aplica |
| Vitest 4.1.12 → 5.1.2 (l.21) | (c) decidido | `dist-tags` do npm em 2026-12-11: `latest` 5.1.2; os 8 pacotes com Vitest (`telemetry`, `schema`, `mcp`, `evals`, `coding-agent`, `codemode`, `agent`, `ai`) seguem em `4.1.12`. Versão major em todo o monorepo, fora do limite desta passada (nenhum `package.json` nem lockfile muda). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não nesta meta. Versão major, com risco de quebra que esta meta não mede; fica para um PR de dependência próprio. Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. | não se aplica |
| `@types/node` 22.20.5 → 22.20.7 (l.21) | a | já em `22.20.7` em `package.json:56` e nos `package.json` dos pacotes (`rg '"@types/node"'`) | não se aplica |
| Fallbacks `options ?? {}` e `streamFn ?? getDefaultStreamFn()` (l.22) | d | `src/agent.ts:230,234`, `src/agent-loop.ts:118,138`. Compatibilidade intencional (#6915) com testes próprios: `agent-state-and-events.test.ts:25` ("uses the configured default when a legacy caller omits streamFn"), `:46` e `termination-and-continuation.test.ts:408`. Sem alvo estável que mande remover; o AGENTS.md manda perguntar antes de remover código intencional. Recomendação: manter | os três testes acima, verdes |
| Já resolvido em `origin/main` (l.23) | a | `src/proxy/proxy-event-parser.ts` valida `contentIndex` e o formato dos eventos; os testes de HTTP não-OK, JSON malformado e abort estão em `test/proxy/` | `stream-proxy-malformed-input.test.ts` (verde na conferência acima); `stream-proxy.test.ts` não foi rodado nesta passada |
| Lacuna da data de aposentadoria de `claude-sonnet-4-6` (l.37) | a | <https://platform.claude.com/docs/en/about-claude/model-deprecations> (lida em 2026-12-11): `claude-sonnet-4-6` está "Active", aposentadoria "Not sooner than February 17, 2027". Nada em `packages/agent` referencia o modelo (`rg "sonnet-4-6" packages/agent` vazio) | não se aplica |
| Carga do worktree novo sem `packages/ai/src/providers/data/` (l.42) | a | comportamento esperado: o AGENTS.md manda rodar `npm run hydrate:model-data` num checkout novo | não se aplica |
| Cobertura v8 dos arquivos alterados (l.45) | a | medição pontual da época, sem pendência | não se aplica |
| `./test.sh` com testes de tempo do `coding-agent` instáveis sob carga (l.44) | d | fora de `packages/agent`; já registrado em `docs/MEMORY.md` (entradas 2026-12-01 ci e 2026-12-09 testes, l.111-124). Nota, sem correção aqui | não se aplica |
| `run-static.sh` e `bench-pr` não rodados (l.46) | a | o PR #582 já foi mergeado (a `bench-pr` e o `ci-static` são checks obrigatórios da `main`); a pendência de rodar os dois no worktree sem commit perdeu o objeto | não se aplica |
| Tarefas de rastreio do PR antigo (gate, PR, captura de memória, `plan-reviewer`) | a | moot: o merge do #582 as encerrou | não se aplica |

Contagem: (a) 13, (b) 0, (c) 0 sem decisão, (c) decidido 1 (sim 0; não 1: Vitest 5, major), (d) 3, (e) 0. Itens (b) corrigidos nesta passada: 0. Sem alteração em `packages/agent/CHANGELOG.md`: nada de código mudou.
