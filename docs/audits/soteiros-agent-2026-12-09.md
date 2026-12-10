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

- **Timeout próprio no `streamProxy`.** A pesquisa contradisse a premissa do achado: o `fetch` do Node (undici) já tem `headersTimeout` e `bodyTimeout` de 300 s por padrão, e o `bodyTimeout` mede o intervalo entre pedaços do body. Um proxy travado já falha em 5 minutos. Um prazo menor seria uma opção nova de API, sem pedido.
- **Vitest 4.1.12 → 5.1.2.** É versão major e está fixada em 11 `package.json` do monorepo. Migrar é tarefa do repositório inteiro, com o guia de migração do Vitest 5, e não deste pacote. O mesmo vale para `@types/node` 22.20.5 (o último patch da linha 22 é 22.20.7).
- **Fallbacks `options ?? {}` e `streamFn ?? getDefaultStreamFn()`.** São compatibilidade intencional (#6915 do upstream, com teste próprio: "uses the configured default when a legacy caller omits streamFn"). O AGENTS.md exige perguntar antes de remover código intencional.
- **Já resolvido em `origin/main`:** validação de `contentIndex` e de formato dos eventos (`src/proxy/proxy-event-parser.ts`), e testes de HTTP não-OK, JSON malformado e abort no meio do stream.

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
