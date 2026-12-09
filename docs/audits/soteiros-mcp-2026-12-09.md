# Auditoria SOTA de `packages/mcp` (2026-12-09)

Pedido do dono: rodar a skill `soteiros` em todas as pastas de `packages/mcp` (`/soteiros packages/mcp rodar em todas pasta`). A auditoria leu `origin/main` `2e2649f4e`. As 5 lanes só de leitura (Gemini) caíram na cota, então a sessão principal leu cada módulo e releu cada achado no código. O plano aprovado (T3) ficou em `~/.nycode/agent/plans/2026-12-09-01a25c9d.md`. Esse arquivo é da sessão e o próximo plano o regrava, então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/mcp-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da auditoria. O PR fica aberto, sem merge, sem rodada de bench-pr e sem waiver (D3).

## Progresso

- [x] 1. Worktree, dependências e registro da auditoria
- [x] 2. Limitar atrasos de timer a 2^31-1 ms (F-B)
- [x] 3. Teto total do pedido apesar do progresso (F-A)
- [x] 4. Limitar profundidade em tools/list (F-E)
- [x] 5. StdioMcpServer: cancelamento e linha longa
- [x] 6. Ignorar `resource_metadata` fora de http(s)
- [x] 7. Testes das recusas de PKCE (F-C)
- [x] 8. README, CHANGELOG e registro (F-H)
- [ ] 9. Gate único no head commitado
- [ ] 10. Revisões e PR aberto sem merge
- [ ] 11. Memória e captura no vault de conhecimento

## Escopo auditado

Todas as pastas de `packages/mcp` em `2e2649f4e`, com arquivos e linhas por pasta:

| Pasta | Arquivos | Linhas |
|:-|-:|-:|
| `src` | 7 | 1843 |
| `src/client` | 3 | 372 |
| `src/oauth` | 6 | 1452 |
| `src/oauth/sign-in` | 5 | 935 |
| `src/protocol` | 5 | 767 |
| `src/testing` | 1 | 1 |
| `src/tool-presentation` | 4 | 769 |
| `src/transports` | 5 | 627 |
| `src/transports/http` | 4 | 816 |
| `test` e subpastas | 38 | 6311 |

Também `README.md`, `CHANGELOG.md`, `package.json`, `tsconfig.build.json`, `vitest.config.ts` e os consumidores em `packages/coding-agent/src/extensions/mcp/` (`tools.ts`, `session/tool-registry.ts`, `runtime/runtime.ts`, `cli/serve.ts`, `oauth/oauth.ts`).

## Scorecard (antes)

| Dimensão | Estado | Evidência |
|:-|:-|:-|
| Runtime e dependências | lacuna (repositório, D2) | `engines` `>=22.19.0` e CI só no Node 22, com o 26 LTS desde 2026-10-28; `cross-spawn` 7.1.2 já tem a correção do GHSA-ghv9-86vm-4v8m, e o 8.0.0 é major |
| Arquitetura | SOTA | módulos de responsabilidade única; risco: `client.ts` com 787 de 800 linhas e `src` com 7 de 7 arquivos |
| Linguagem e idiomas | SOTA, menos F-B | TypeScript estrito, Biome, imports `.ts`, sem `any` |
| Erros e caminhos de falha | lacuna | F-A, F-B, F-F |
| Segurança | lacuna | F-C, F-D, F-E |
| Dados e contratos | lacuna | F-E; a correção só acrescenta a opção `maxTotalTimeoutMs` |
| Desempenho | lacuna menor | F-G |
| Observabilidade | não avaliada | o pacote não tem telemetria por design; os erros saem por `onError`, e quem registra é o consumidor |
| Testes e gates | lacuna | as recusas de PKCE não têm teste; fast-check em `json-rpc-line-reader.test.ts` e `input-schema.test.ts`; 18 esperas de tempo real, sem flake visto |
| Entrega e cadeia de suprimentos | não avaliada | é do repositório; o `package.json` fixa versões exatas |
| Web UI | não se aplica | o pacote não tem interface |
| Documentação | lacuna | F-H |

## Achados

Do mais grave ao menos grave. As âncoras são do `origin/main` `2e2649f4e`, e as fontes foram lidas em 2026-12-09.

- FINDING: `src/client.ts:694-705` (média, F-A) - cada `notifications/progress` rearma o timeout do pedido, sem teto total, então um servidor que manda progresso para sempre segura o pedido para sempre; target: teto total mesmo com progresso (MCP 2025-11-25 `basic/lifecycle#timeouts`, SHOULD; o SDK TypeScript v1.x tem `maxTotalTimeout`)
- FINDING: `src/server-result-validation.ts:62-68` (média, F-E) - uma entrada de `tools/list` pode ter profundidade sem limite; `normalizeMcpInputSchema` (`input-schema.ts:504`), `createMcpResultSchema` (`result-schema.ts:26`) e o fingerprint do consumidor (`tool-registry.ts:119-132`) recursam e podem estourar a pilha; target: limite de profundidade (MCP 2026-07-28 `basic/index`, JSON Schema Usage, SHOULD)
- FINDING: `src/client.ts:719-725` e `src/transports/http/streamable-http.ts:593-624` (média, F-B) - um atraso acima de 2147483647 ms dispara em 1 ms; vem da config (`timeout` em segundos sem máximo, `config-schema.ts:26`, multiplicado em `runtime.ts:329-331`) e do campo `retry` do SSE (`streamable-http.ts:94`), que no stream GET vira um laço de reconexão sem espera; target: limitar a 2^31-1 (nodejs.org/api/timers.html; MCP 2025-11-25 transports, "MUST respect the retry field")
- FINDING: `src/oauth/flow.ts:209` (média, F-C) - segue com PKCE S256 quando a metadata não traz `code_challenge_methods_supported`, e as recusas de `flow.ts:206-211` não têm teste; target: recusar (MCP 2025-11-25 authorization, Authorization Code Protection, MUST); o desvio fica, por compatibilidade (A2)
- FINDING: `src/oauth/discovery.ts:42-45` (baixa, F-D) - `parseWwwAuthenticate` aceita `resource_metadata` de qualquer esquema (`file:`, `data:`, `javascript:`), e o `sign-in.ts:233` leva essa URL ao fetch da descoberta; target: só http(s) (RFC 9728 §5.1; MCP 2025-11-25 `security_best_practices`, SSRF)
- FINDING: `src/server-stdio.ts:203-221` e `:233-239` (baixa, F-F) - o `StdioMcpServer` responde com resultado ou erro a um `tools/call` já cancelado; target: não responder (MCP 2025-11-25 `utilities/cancellation`, SHOULD)
- FINDING: `src/server-stdio.ts:109-125` (baixa, F-G) - cada chunk reconta os bytes e rebusca o `\n` no buffer inteiro, até 16 MiB, e depois do estouro a cauda da mesma linha é lida como linha nova e recebe `-32700` com `id: null`; target: leitura linear com descarte até o `\n`, como o `json-rpc-line-reader.ts` do cliente
- FINDING: `README.md:3`, `:222` e `:232` (baixa, F-H) - diz que o pacote não depende de outros pacotes Nycode (`package.json:58-60` depende de `@nycode/schema`), não cita o teto e põe servidores e tasks fora do núcleo; target: docs fiéis ao código

Sem achados: `naming.ts`, `output-limit.ts`, `model-content.ts`, `server-config.ts`, `sign-in.ts`, `callback-server.ts`, `refreshing-auth-provider.ts`, `http-headers.ts`, `stateless.ts`, `json-rpc-line-reader.ts`.

## Feito

| Tarefa | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 2. Atrasos de timer (F-B) | o `armTimeout` do cliente e o `sleep()` do Streamable HTTP passavam o atraso cru ao `setTimeout`, e o Node dispara em 1 ms um atraso acima de 2147483647 ms | `MAX_TIMER_DELAY_MS` em `transport.ts`; os dois cortam o atraso nele, com comentário `shortcut:` (A4) | `streamable-http-retry.test.ts` (só 1 GET em 200 ms depois de `retry: 3000000000`) e "keeps waiting when the timeout exceeds the timer limit" (`client.test.ts`). Vermelho previsto: os dois |
| 3. Teto total (F-A) | cada `notifications/progress` rearmava o `timeoutMs`, sem teto | `maxTotalTimeoutMs` em `McpRequestOptions`, com padrão igual ao maior entre 1 h e `timeoutMs` (A1). Os timers saíram para `src/client/timeouts.ts` (`armRequestTimers`), porque o `client.ts` passaria de 800 linhas | 4 testes com fake timers em `client.test.ts`: (a) teto de 200 ms com progresso a cada 40 ms, e o `notifications/cancelled`; (b) o padrão de 1 h com `timeoutMs` de 2 000 000, e o teto igual ao `timeoutMs` de 2 h; (c) `timeoutMs` Infinity sem timer; (d) `maxTotalTimeoutMs` Infinity e 0 sem teto. Vermelho previsto: (a) e (b) |
| 4. Profundidade (F-E) | uma entrada de `tools/list` passava com qualquer profundidade | `nestsDeeperThan`, iterativa, e `MAX_TOOL_DEPTH = 128` no `isTool`; o `tools/list` falha com `-32600` que nomeia a ferramenta (A3) | "rejects tools/list entries nested deeper than 128 levels without recursing": 100 camadas (202 níveis) pelo `listTools`, 5000 camadas direto no `isTool`, e 63 camadas (128 níveis) aceitas e processadas pelo `normalizeMcpInputSchema` e pelo `createMcpResultSchema`. Vermelho previsto: as duas primeiras partes |
| 5. `StdioMcpServer` (F-F e F-G) | respondia com resultado ou erro a um `tools/call` cancelado; cada chunk recontava os bytes e rebuscava o `\n` no buffer inteiro, e depois do estouro a cauda da linha virava `-32700` | resultado e erro só saem sem o abort; o `handleChunk` lê só o texto novo, soma `bufferBytes` e, acima de 16 MiB, chama o `onError` uma vez e descarta até o `\n` | "sends no result or error for a tools/call the client cancelled" (ferramentas `slow` e `abortable`) e "reports a line over 16 MiB once and drops it through its newline" (`server-stdio.test.ts`). Vermelho previsto: os dois |
| 6. `resource_metadata` (F-D) | `parseWwwAuthenticate` aceitava URL de qualquer esquema | só http(s), pelo `isHttpUrl` de `oauth/types.ts`; o resto conta como ausente | `test/oauth/discovery.test.ts`: `file:`, `data:` e `javascript:` ignorados, e a URL https mantida. Vermelho previsto: o caso dos três esquemas |
| 7. PKCE (F-C) | as recusas de `flow.ts:206-211` e o caminho sem `code_challenge_methods_supported` não tinham teste | só testes; o código segue o A2 | `test/oauth/pkce.test.ts`: sem `code` em `response_types_supported`, só `plain` em `code_challenge_methods_supported`, e o campo ausente com `code_challenge` igual ao SHA-256 do `codeVerifier`. Verdes antes e depois; a prova de que pegam regressão é a mutação da tarefa 9 |
| 8. Docs (F-H) | o README dizia que o pacote não dependia de outros pacotes Nycode, não citava o teto e punha servidores e tasks fora do núcleo | o README cita `@nycode/schema` e `cross-spawn`, explica `timeoutMs` e `maxTotalTimeoutMs`, lista recursos, prompts, tasks, elicitation, `listen` e o `createStdioMcpServer`, e deixa fora só batch, HTTP+SSE legado e sampling. O `[Unreleased]` do CHANGELOG tem Added, Changed e Fixed | só docs: o `rg` do AC16 não acha `other nycode packages` nem `servers, sampling, and tasks` |

## Não feito

Itens que só entram no relatório (D2), por serem do repositório, regidos por ADR ou de certeza menor:

- `cross-spawn` 8.0.0 (2026-11-29): major com Node `>=22.13`, exports ESM nomeados e `TypeError` no Windows para `"`, `^`, `%` e ponto ou espaço no fim. É compartilhado com o coding-agent (`child-process.ts:14`), e o upstream segue no 7.1.2.
- vitest 5.1.2 (o repositório fixa 4.1.12) e CI só no Node 22 (`ci.yml:35`, `:98`, `:151`).
- ADR-0033 manda `initialize` primeiro e `server/discover` depois da recusa. A spec 2026-07-28 (stdio, compatibilidade) diz que o cliente das duas eras SHOULD sondar `server/discover` primeiro. Mudar pede decisão do dono.
- O stdio herda o ambiente inteiro do pai por padrão (`stdio.ts:117`); o SDK usa uma lista curta. O consumidor tem `NYCODE_MCP_ENV_FILTER`.
- https-only e bloqueio de IP privado nas URLs OAuth (MCP 2025-11-25 `security_best_practices`, SHOULD): quebraria servidores MCP http na rede local.
- O backoff de reconexão não tem jitter (`streamable-http.ts:595-596`); o SDK também não tem.
- O upstream tem `3775f0fa2` (2026-12-07, checagem de schema declarável, blocos de conteúdo com título), uma feature fora deste escopo.
- Notas: `pipe.write` ignora backpressure (o `McpPipe.write` devolve `void`); a página de texto do callback OAuth não manda `cache-control: no-store` (a de HTML manda); o `provider.state()` reaproveita o `oauthState` guardado, e o PKCE protege contra CSRF (RFC 9700 §2.1).

## Pesquisa (2026-12-09)

- MCP 2025-11-25: `basic/lifecycle` (Timeouts), `basic/transports` (`retry`), `basic/authorization` (Authorization Code Protection), `basic/security_best_practices` (SSRF) e `basic/utilities/cancellation`, em <https://modelcontextprotocol.io/specification/2025-11-25>.
- MCP 2026-07-28: `basic/index` (JSON Schema Usage) e `basic/transports/stdio` (compatibilidade), em <https://modelcontextprotocol.io/specification/2026-07-28>.
- SDK TypeScript v1.x: `src/shared/protocol.ts` (`resetTimeoutOnProgress` falso por padrão, `maxTotalTimeout` opcional, padrão de 60 s) e `src/client/auth.ts` (segue sem `code_challenge_methods_supported`), em <https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x>. `npm view @modelcontextprotocol/sdk`: 1.32.2.
- Metadata do Microsoft Entra ID sem `code_challenge_methods_supported`: <https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration>.
- Timers do Node: "When delay is larger than 2147483647 or less than 1 or NaN, the delay will be set to 1", em <https://nodejs.org/api/timers.html>.
- Ciclo de vida do Node: <https://endoflife.date/api/v1/products/nodejs> (26 LTS desde 2026-10-28; 22 em manutenção até 2027-04-30).
- `cross-spawn`: CHANGELOG em <https://raw.githubusercontent.com/moxystudio/node-cross-spawn/master/CHANGELOG.md> e GHSA-ghv9-86vm-4v8m (corrigido no 7.1.0). `npm view` para `cross-spawn`, `@types/cross-spawn`, `fast-check`, `vitest` e `typescript`.
- RFC 9728 (OAuth 2.0 Protected Resource Metadata) e RFC 9700 (OAuth 2.0 Security BCP).

## Verificação

## Surpresas

- As 5 lanes de auditoria (Gemini) e a revisão P7 do plano não rodaram: a cota da Antigravity esgotou todas as variantes (neon high e medium, hydrogen high, carbon high) até 2026-12-09 23:03 UTC. A regra do dono proíbe subagente Claude, então a sessão principal fez a auditoria e a auto-revisão do plano.
- Sonda do F-E (tarefa 4, `node` 24 com os fontes `.ts`): um schema de 20 000 camadas `{ type: "object", properties: { a: … } }` tem 740 017 bytes, abaixo do teto de 16 MiB por mensagem, e o `JSON.parse` o aceita. O `normalizeMcpInputSchema`, o `createMcpResultSchema` e o próprio `JSON.stringify` lançam `RangeError: Maximum call stack size exceeded`. O achado fica em média.
- A spec 2026-07-28 (`basic/index`, Composition-Keyword Resource Use) pede "reasonable bounds, such as a maximum schema depth" sem número; o 128 é escolha deste trabalho (A3).

## Log de decisões

- D1: worktree nova de `origin/main`; o checkout principal está desatualizado e tem trabalho de outras sessões.
- D2: só relatório para os itens de Não feito.
- D3: PR aberto, sem merge, sem rodada de bench-pr e sem waiver (regras do dono; precedente PR #566).
- D4: subagentes só Gemini da política de roteamento; com a cota esgotada, a sessão principal faz o trabalho e o registro diz o que não rodou.
- Suposições (o bypass recusou as perguntas, então valem as recomendações, marcadas com ⚠ para o veto do dono no PR):
  - A1 ⚠ (~70%): nova opção `maxTotalTimeoutMs` em `McpRequestOptions`, com padrão igual ao maior entre 1 h e `timeoutMs`. Um valor não finito ou menor ou igual a 0 desliga o teto. Alternativas rejeitadas: só a opção, sem padrão; só relatar.
  - A2 ⚠ (~75%): sem `code_challenge_methods_supported`, o fluxo segue com S256. É um desvio consciente do MUST da spec, porque o SDK v1.x faz o mesmo e o Entra ID não publica o campo. Só entram testes. Alternativas rejeitadas: recusar; recusar com exceção por config.
    - Evidência: `src/client/auth.ts` do SDK v1.x só recusa quando a lista existe sem S256, e a metadata de `login.microsoftonline.com/common/v2.0/.well-known/openid-configuration` não traz o campo (Pesquisa). O teste "proceeds with S256 when the server does not list code challenge methods" fixa o desvio, com o motivo no comentário.
  - A3 ⚠ (~80%): uma entrada de `tools/list` com mais de 128 níveis JSON falha o `tools/list` inteiro com `McpError` `-32600` que nomeia a ferramenta, como já faz o nome reservado. Alternativa rejeitada: descartar só a ferramenta.
  - A4 (~95%): `MAX_TIMER_DELAY_MS = 2_147_483_647`, exportado de `src/transports/transport.ts`. Um atraso maior é cortado para ele (~24,8 dias), com comentário `shortcut:`.
  - A5 (~90%): o F-A usa dois timers por pedido, o ocioso (rearmado pelo progresso) e o total (armado uma vez), sem relógio de parede.
  - A6 (~90%): o F-G é corrigido no `server-stdio.ts`. O `JsonRpcLineReader` não serve, porque entrega linha inválida ao `onError`, e o servidor precisa responder `-32700` (JSON-RPC 2.0).

## Resultados
