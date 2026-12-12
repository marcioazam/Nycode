# Auditoria SOTA de `packages/mcp` (2026-12-09)

Pedido do dono: rodar a skill `soteiros` em todas as pastas de `packages/mcp` (`/soteiros packages/mcp rodar em todas pasta`). A auditoria leu `origin/main` `2e2649f4e`. As 5 lanes só de leitura (Gemini) caíram na cota, então a sessão principal leu cada módulo e releu cada achado no código. O plano aprovado (T3) ficou em `~/.nycode/agent/plans/2026-12-09-01a25c9d.md`. Esse arquivo é da sessão e o próximo plano o regrava, então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/mcp-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da auditoria. O PR #568 fica aberto, sem merge, sem rodada de bench-pr e sem waiver (D3).

## Progresso

- [x] 1. Worktree, dependências e registro da auditoria
- [x] 2. Limitar atrasos de timer a 2^31-1 ms (F-B)
- [x] 3. Teto total do pedido apesar do progresso (F-A)
- [x] 4. Limitar profundidade em tools/list (F-E)
- [x] 5. StdioMcpServer: cancelamento e linha longa
- [x] 6. Ignorar `resource_metadata` fora de http(s)
- [x] 7. Testes das recusas de PKCE (F-C)
- [x] 8. README, CHANGELOG e registro (F-H)
- [x] 9. Gate único no head commitado
- [x] 10. Revisões e PR aberto sem merge
- [x] 11. Memória e captura no vault de conhecimento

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
| 2. Atrasos de timer (F-B) | o `armTimeout` do cliente e o `sleep()` do Streamable HTTP passavam o atraso cru ao `setTimeout`, e o Node dispara em 1 ms um atraso acima de 2147483647 ms | `MAX_TIMER_DELAY_MS` em `transport.ts`; os dois cortam o atraso nele, com comentário `shortcut:` (A4) | `streamable-http-retry.test.ts` (só 1 GET em 300 ms depois de `retry: 3000000000`; eram 200 ms até a revisão do plano) e "keeps waiting when the timeout exceeds the timer limit" (`client.test.ts`). Vermelhos no `src` do main (tarefa 9): os dois |
| 3. Teto total (F-A) | cada `notifications/progress` rearmava o `timeoutMs`, sem teto | `maxTotalTimeoutMs` em `McpRequestOptions`, com padrão igual ao maior entre 1 h e `timeoutMs` (A1). Os timers saíram para `src/client/timeouts.ts` (`armRequestTimers`), porque o `client.ts` passaria de 800 linhas | 4 testes com fake timers em `client.test.ts`: (a) teto de 200 ms com progresso a cada 40 ms, e o `notifications/cancelled`; (b) o padrão de 1 h com `timeoutMs` de 2 000 000, e o teto igual ao `timeoutMs` de 2 h; (c) `timeoutMs` Infinity, 0 e -1 sem timer; (d) `maxTotalTimeoutMs` Infinity e 0 sem teto. Vermelhos no main: (a) e (b). O (c) e o (d) fixam o que já valia; sem o `<= 0` do `armRequestTimers`, o (c) fica vermelho (tarefa 9, D8) |
| 4. Profundidade (F-E) | uma entrada de `tools/list` passava com qualquer profundidade | `nestsDeeperThan`, iterativa, e `MAX_TOOL_DEPTH = 128` no `isTool`; o `tools/list` falha com `-32600` que nomeia a ferramenta (A3) | "rejects tools/list entries nested deeper than 128 levels without recursing": 100 camadas (202 níveis) pelo `listTools`, 5000 camadas direto no `isTool`, e 63 camadas (128 níveis) aceitas e processadas pelo `normalizeMcpInputSchema` e pelo `createMcpResultSchema`. Vermelhas no main: as duas primeiras partes; a terceira passa |
| 5. `StdioMcpServer` (F-F e F-G) | respondia com resultado ou erro a um `tools/call` cancelado; cada chunk recontava os bytes e rebuscava o `\n` no buffer inteiro, e depois do estouro a cauda da linha virava `-32700` | resultado e erro só saem sem o abort; o `handleChunk` lê só o texto novo, soma `bufferBytes` e, acima de 16 MiB, chama o `onError` uma vez e descarta até o `\n` | "sends no result or error for a tools/call the client cancelled" (ferramentas `slow` e `abortable`) e "reports a line over 16 MiB once and drops it through its newline" (`server-stdio.test.ts`). Vermelhos no main: os dois. "still answers a tools/call that fails without cancellation" fixa o erro `-32603` de uma ferramenta que falha sem cancelamento: verde no main, vermelho se o `catch` novo engolir todo erro (tarefa 9, D8) |
| 6. `resource_metadata` (F-D) | `parseWwwAuthenticate` aceitava URL de qualquer esquema | só http(s), pelo `isHttpUrl` de `oauth/types.ts`; o resto conta como ausente | `test/oauth/discovery.test.ts`: `file:`, `data:` e `javascript:` ignorados, e a URL https mantida. Vermelho no main: o caso dos três esquemas |
| 7. PKCE (F-C) | as recusas de `flow.ts:206-211` e o caminho sem `code_challenge_methods_supported` não tinham teste | só testes; o código segue o A2 | `test/oauth/pkce.test.ts`: sem `code` em `response_types_supported`, só `plain` em `code_challenge_methods_supported`, e o campo ausente com `code_challenge` igual ao SHA-256 do `codeVerifier`. Verdes antes e depois; sem `flow.ts:206-211` (mutação da tarefa 9), os 2 de recusa ficam vermelhos |
| 8. Docs (F-H) | o README dizia que o pacote não dependia de outros pacotes Nycode, não citava o teto e punha servidores e tasks fora do núcleo | o README cita `@nycode/schema` e `cross-spawn`, explica `timeoutMs` e `maxTotalTimeoutMs`, lista recursos, prompts, tasks, elicitation, `listen` e o `createStdioMcpServer`, e deixa fora só batch, HTTP+SSE legado e sampling. O `[Unreleased]` do CHANGELOG tem Added, Changed e Fixed | só docs: o `rg` do AC16 não acha `other nycode packages` nem `servers, sampling, and tasks` |
| 10. Revisões (C1, C2, S2, S6 e o `stop()` do S8) | depois de o `onError` parar o servidor, o resto do chunk ainda rodava, e o `stop()` guardava a linha parada; o `listAll` trocava o timeout do teto pelo da lista; a checagem de profundidade empilhava uma tupla por filho e copiava os arrays; a espera para retomar um stream de resposta ouvia só o transporte | o laço do `handleChunk` para quando `this.running` fica falso, e o `stop()` zera o enquadramento; o `listAll` só troca o timeout ocioso da página; o `nestsDeeperThan` tem um frame por contêiner aberto; o `sleep(ms, request?)` ouve os dois sinais | "handles no later line of a chunk once onError stopped the server" e "drops the unfinished line at stop(), so a restarted server reads fresh input" (`server-stdio.test.ts`), "reports the cap of a list page, not the list timeout, when the cap fires first" (`client.test.ts`) e "stops waiting to resume a response stream once its request is aborted" (`streamable-http-retry.test.ts`). Vermelhos antes: os 4. O S2 tem a sonda de heap (Verificação) |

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
- Da revisão de segurança da tarefa 10, só relatório, porque o comportamento já existia no main (D9):
  - S1: `retry: 0` com evento `data:` vazio e o stream fechado faz o cliente reconectar a cada ~1 ms (143 GETs em 200 ms na sonda do revisor). O evento sem dado marca `received` e zera as tentativas, então o `maxRetries` nunca chega. A spec manda respeitar o `retry`, e o evento de priming com o stream fechado é legítimo (polling por SSE); um piso de atraso é decisão do dono.
  - S3 (1): `discoverProtectedResourceMetadata` e `discoverOAuthServerInfo`, exportadas, aceitam qualquer esquema em `options.resourceMetadataUrl`, e o `fetchSameOrigin` confere o protocolo só nos redirects. O caminho não confiável (`WWW-Authenticate`) já passa pelo filtro do F-D.
  - S3 (2): a descoberta aceita `http:` fora do loopback em `resource_metadata` e em `authorization_servers`. Em `resource_metadata` isso é legítimo (servidor MCP http na rede local). Em `authorization_servers`, o `secureEndpoint` (`flow.ts:146-150`) já recusa todo endpoint http fora do loopback, e a RFC 8414 exige issuer https: recusar esse AS antes do GET de metadata não quebraria fluxo que hoje complete. Fica como continuação barata.
  - S3 (3): até 3 GETs em `authorization_servers[0]` antes de o `selectResource` (`flow.ts:450`) conferir o `resource`.
  - S4: com o teto por pedido JSON-RPC (D10), as rodadas `input_required` de um pedido stateless (até 16) e o reenvio do `callTool` depois de `-32020` ganham cada um o seu teto.
  - S5: a guarda de profundidade cobre só o `isTool`. Um recurso com 20 000 níveis em `annotations` passa no `isResource`, e o `JSON.stringify` de `resources.ts:184` (coding-agent) lança `RangeError`. Esse `JSON.stringify` roda só dentro do `execute` das ferramentas de recurso, então vira erro da ferramenta, não queda do processo.
  - S8 (resto): o `StdioMcpServer` não tem disjuntor para rajadas de linhas longas ou inválidas (o `JsonRpcLineReader` tem) e decodifica o trecho descartado. Quem escreve nele é o processo que o iniciou.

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

Tudo rodou no worktree, sobre commits, na sessão principal: o plano previa o `gate-runner` em Gemini, e a cota estava esgotada (D4). O hash da árvore não mudou durante nenhuma rodada.

- Vermelho (tarefa 9). Com `git checkout origin/main -- packages/mcp/src`, os 5 arquivos de teste tocados deram 8 falhas e 25 aprovados de 33. Cada falha teve o motivo previsto:
  - retry (`streamable-http-retry.test.ts`): `expected 173 to be 1`, ou seja, 173 GETs em 200 ms depois de `retry: 3000000000`;
  - `timeoutMs` de 3e9: `McpTimeoutError: MCP request timed out after 3000000000ms`, disparado em 1 ms;
  - F-A (a) e (b): `expected undefined to be an instance of McpTimeoutError`, porque o progresso estendia o pedido sem teto;
  - F-E: `promise resolved [deep_100…] instead of rejecting`;
  - F-F: o `tools/call` cancelado (`slow`) ainda recebia `{ id: 1, result: { content: [] } }`;
  - F-G: 2 respostas em vez de 1, porque a cauda da linha de 17 MiB virava `-32700`;
  - F-D: `resourceMetadataUrl` ficava `file:///etc/passwd`.
  - Verdes no main, como previsto: F-A (c) e (d), discovery https, os 3 testes de PKCE e todos os testes antigos.
  - Cada `it` para na primeira asserção. Uma sonda temporária, apagada depois, rodou as partes seguintes com o `src` do main e deu 4 falhas e 1 aprovado de 5:
    - F-E (b), 5000 camadas direto no `isTool`: `expected function to throw an error, but it didn't`;
    - F-F com `abortable`: uma resposta extra `{ id: 1, error: { code: -32603, message: "aborted" } }`;
    - F-D com `data:` e com `javascript:`: a URL mantida;
    - F-E (c), 63 camadas, passou, como previsto.
  - Com o `src` do head, a sonda deu 5 de 5. Depois, `git checkout HEAD -- packages/mcp/src`, e o `git status --porcelain` ficou vazio.
- Mutações:
  - Sem `flow.ts:206-211`, os 2 testes de recusa de PKCE ficam vermelhos (`promise resolved {…(2)} instead of rejecting`), e o do campo ausente passa.
  - Com o `catch` novo de `server-stdio.ts` engolindo todo erro, o teste do `-32603` fica vermelho (`expected [] to have a length of 1 but got +0`).
  - Sem o `<= 0` do `armRequestTimers`, o teste do `timeoutMs` 0 e -1 fica vermelho (`expected true to be false`).
  - Cada arquivo foi restaurado com `git checkout HEAD`. Os dois testes da D8 passam também com o `src` do main (2 de 2), porque fixam comportamento que já existia.
- Gate único no head `b5de42f39`, das 22:18 às 22:29 UTC, com a árvore `bff4c59bd` limpa do começo ao fim:
  - `npm run build`: exit 0.
  - `npm run check`: exit 1, por `packages/mcp export "." reaches 26 files, budget 25` (`check:entry-graphs`). Corrigido em `3ef76080d` (D7).
  - testes focados (5 arquivos): exit 0, 33 de 33.
  - cobertura v8 do `packages/mcp`: exit 0, 35 arquivos e 261 testes, total de 94,67% das linhas. Linhas por arquivo alterado: `client.ts` 92,14%, `client/timeouts.ts` 100%, `client/types.ts` 100%, `oauth/discovery.ts` 92,75%, `oauth/flow.ts` 96,05%, `server-result-validation.ts` 91,58%, `server-stdio.ts` 92,63%, `transports/http/streamable-http.ts` 93,04% e `transports/transport.ts` 100%.
  - `TMPDIR=/tmp ./test.sh`: exit 0 em 305 s. O mcp deu 261 de 261, e o coding-agent 14444 aprovados e 56 pulados.
  - `npm --prefix apps/p2 run check`: exit 0.
  - `scripts/ci/local.sh`: exit 0 (ci-static em 114 s, ci-security em 151 s e instruction-budget).
  - `check-leaks.sh --staged` nos arquivos alterados: exit 1. O gitleaks e o trufflehog deram limpo, e o scan de identificadores achou o nome do vault de conhecimento na lista de Progresso deste registro. Corrigido em `3af747080`.
  - `bench/run.py affects --base origin/main --head HEAD`: exit 0, `functional` (9 arquivos de fonte).
- Rerodada no head `3af747080`, das 22:32 às 22:37 UTC, com a árvore `cc55cbbf6` limpa:
  - `npm run check`: exit 0.
  - `check-leaks.sh --staged`: exit 0, com gitleaks, trufflehog e identificadores limpos.
  - `scripts/ci/local.sh`: exit 0 (ci-static em 109 s, ci-security em 148 s).
  - `doces.py --base origin/main`: exit 0, `DOCE`.
  - `bench/run.py affects`: exit 0, `functional`.
  - `structure.py --project-root .`: exit 1, com 367 achados fora dos diretórios tocados. Deles, 354 são saída de build ou dependência (`dist/`, `node_modules`, `packages/env/daemon/target`). Os outros 13 já existiam: `apps/p2-mac`, `apps/p2/voice-server`, `apps/p3-mac`, `apps/p3-windows`, o fixture `bench/suites/behavior/beh-long-checklist/repo/inventory`, o `highlight.min.js` vendorizado e o `stand-in.js` do p3.
  - Não rodaram de novo `./test.sh`, o build, a cobertura e o check do p2. Entre `b5de42f39` e `3af747080` só mudaram o número e o comentário do orçamento em `check-entry-graphs.mjs`, que nenhum teste importa, e uma linha deste registro.
- Cobertura do diff em TypeScript. O `diff-cover` do ci-static mede só Python, então um script em `/tmp` cruzou o `git diff -U0 origin/main..HEAD -- packages/mcp/src` com o `coverage-final.json` do v8:
  - no `3af747080`: 47 de 47 linhas executáveis novas cobertas, e 48 de 49 braços de ramo. Faltava o `throw` de `server-stdio.ts:234`, de uma ferramenta que falha sem cancelamento;
  - no `50f1a3eb9`, com o teste novo (D8): 47 de 47 linhas e 49 de 49 braços.
- No head `50f1a3eb9`:
  - `npm run check`: exit 0, e a árvore ficou limpa.
  - `check-leaks.sh --staged`: exit 0.
  - `structure_changed.py` nos 21 arquivos alterados: exit 0, `0 problems`.
  - cobertura do `packages/mcp`: exit 0, 35 arquivos e 262 testes.
  - `doces.py`: exit 0, `DOCE`.
- No head `446e55d42`: `client.test.ts` deu 21 de 21, o Biome não corrigiu nada, e `npx tsc --noEmit | rg packages/mcp` não imprimiu nada.
- Revisões (tarefa 10): `code-reviewer` e `security-reviewer` em `antigravity-acp2/gemini-4-neon` (high), sobre o head `9afa8fc84`. A primeira tentativa, às 22:51 UTC, falhou por cota; as duas rodaram depois da renovação, às 23:05 UTC.
  - code-reviewer: aprovado com ressalvas menores. Os 4 achados, todos de severidade baixa, foram corrigidos (D9):
    - C1: depois de o `onError` chamar `stop()`, o resto do chunk ainda rodava `handleLine` e a ferramenta. Agora o laço para quando `this.running` fica falso.
    - C2: o `listAll` trocava todo `McpTimeoutError` de página pelo `timeoutMs` da lista. Com `maxTotalTimeoutMs` 20 e `timeoutMs` 500, a falha aos 20 ms dizia 500. Agora só o timeout ocioso da página vira o da lista.
    - C3: o teste de cancelamento do stdio dependia de timers reais (50 ms contra 100 ms). Agora a ferramenta lenta termina por uma promise que o teste resolve, e um `setImmediate` mais um ping marcam o fim.
    - C4: o teste de profundidade ganhou as fronteiras 128 e 129 para arrays e 129 para objetos.
  - security-reviewer: REQUER ALTERAÇÕES, com 5 achados médios e 3 baixos. Corrigidos: S2, S6 e a parte de `stop()` do S8. Documentado: o escopo por pedido do teto (S4, D10). Só relatório: S1, S3, as rodadas e o reenvio do S4, S5, o resto do S8 (Não feito) e o S7, que é o A2.
    - S2: o `nestsDeeperThan` empilhava uma tupla por filho e copiava os arrays. A sonda `/tmp/mcp-depth-heap.ts` mede o `isTool` numa entrada de 16 000 056 bytes, com `enum` de 8 milhões de zeros, no Node 24.22.3. Antes: 710 a 713 MB de heap, RSS de 1026 MB e 562 a 621 ms; com `--max-old-space-size=200`, o processo morre por OOM (exit 134). Depois: 0 MB de heap, RSS de 243 a 245 MB e 23 a 24 ms, e passa com o mesmo limite. Agora há um frame por contêiner aberto, e os arrays são lidos no lugar. Um valor com contêineres compartilhados (que não é JSON parseado) é percorrido uma vez por caminho.
    - S6: a espera para retomar um stream de resposta ouvia só o sinal do transporte. Agora ouve também o do pedido, e um pedido com timeout ou cancelado solta o timer e o listener na hora.
    - S8, parte do `stop()`: o estado de enquadramento (`buffer`, `bufferBytes`, `discarding` e o `StringDecoder`) não era zerado, e um reinício herdava a linha parada.
  - Vermelho antes das correções, no head `9afa8fc84` com os testes novos: 4 falhas e 29 aprovados de 33 em `server-stdio.test.ts`, `client.test.ts` e `streamable-http-retry.test.ts`.
    - C1: `expected true to be false`, porque a ferramenta rodou depois do `stop()`.
    - Reinício: `-32700` para a linha parcial, e o ping depois da linha longa sem resposta.
    - C2: `expected 500 to be 20`.
    - S6: `expected 1 to be +0`, com o timer ainda pendente depois do abort.
    - O teste reescrito do C3 e as fronteiras do C4 passaram, como previsto.
  - Verde depois: 59 de 59 nos 4 arquivos (com `streamable-http.test.ts`), o Biome não corrigiu nada, e o `tsc` ficou limpo no mcp.
  - Mutações, cada uma restaurada por cópia e conferida por hash: sem a guarda do resultado cancelado, sem a do erro cancelado, com `>` no lugar de `>=` na profundidade, sem o `decoder.end()` do `stop()` e sem o sinal do pedido no `sleep`. Todas deixam o seu teste vermelho pelo motivo previsto.
- Gate final no head `ad8a6fb9a`, das 23:36 às 23:50 UTC, na sessão principal, com o mesmo script das rodadas anteriores. A árvore `6f2256b07` ficou limpa do começo ao fim, e o `origin/main` seguia em `2e2649f4e`:
  - `npm run build`: exit 0 em 16 s.
  - `npm run check`: exit 0 em 54 s, e a árvore ficou limpa.
  - cobertura v8 do `packages/mcp`: exit 0, 35 arquivos e 266 testes, com 94,78% das linhas e 85,58% dos ramos.
  - cobertura do diff de `packages/mcp/src`: 63 de 63 linhas executáveis novas e 65 de 67 braços de ramo. Os 2 braços sem teste:
    - `server-result-validation.ts:89`, o `return true` da raiz no `nestsDeeperThan`: só acontece com `max <= 0`, e o único chamador, o `isTool`, passa 128. Fica para a função cumprir o que o nome diz.
    - `streamable-http.ts:611`, o `sleep()` que devolve `false` na hora para um sinal já abortado: o stream de resposta confere os dois sinais logo antes, sem `await` no meio, e o laço do GET só chega aí quando o transporte fecha e o stream termina sem erro. A mesma checagem já existia no main, fora do diff.
  - `TMPDIR=/tmp ./test.sh`: exit 0 em 536 s. O mcp deu 266 de 266, e o coding-agent 14444 aprovados e 56 pulados.
  - `npm --prefix apps/p2 run check`: exit 0 em 25 s.
  - `scripts/ci/local.sh`: exit 0 em 191 s (ci-static em 104 s, ci-security em 87 s e instruction-budget).
  - `check-leaks.sh --staged` nos 21 arquivos alterados: exit 0.
  - `structure_changed.py`: exit 0, `21 changed files, 0 problems`.
  - `doces.py --base origin/main`: exit 0, `DOCE`.
  - `bench/run.py affects`: exit 0, `functional` (9 arquivos de fonte).
  - `structure.py --project-root .`, depois do gate: exit 1, com os mesmos 367 achados (354 de build ou dependência e os 13 antigos fora dos diretórios tocados).
- O `git-delivery` (Gemini) publicou o head `ad8a6fb9a` e abriu o PR #568, sem merge. O gate do `git-deliver ship` foi um script que confere este resumo contra o head, a árvore e o `origin/main` do momento.
- Depois do PR entrou um commit que muda só este registro (PR, Progresso, este gate e a tarefa 10 em Feito). Para ele rodaram o markdownlint e o `check-leaks.sh --staged`, e o gate do `git-deliver` conferiu que, desde o `ad8a6fb9a`, só este arquivo mudou. O gate completo não rodou de novo.
- plan-reviewer (`antigravity-acp2/gemini-4-neon`, high) sobre o head `390569d26`: `PLAN_REVIEW: complete`, sem achado médio ou alto, com 2 observações baixas, as duas tratadas:
  - O teste do AC1 esperava 200 ms, e o AC1 e os Números fixos do plano dizem 300 ms. O teste passou a esperar 300 ms. Com isso, deu verde no head (2 de 2 no arquivo) e vermelho com o corte do F-B tirado do `sleep()` (`expected 252 to be 1`). O fonte foi restaurado e conferido por hash, e o Biome não corrigiu nada.
  - O corpo do PR não dizia que as lanes de auditoria e a revisão P7 do plano não rodaram no Gemini por cota (D4). A linha entrou em "Not in this PR".
- O commit seguinte muda só esse teste e este registro. O gate do `git-deliver` conferiu que nada mais mudou desde o `ad8a6fb9a` e rodou o arquivo de teste, o Biome nele, o markdownlint, o `check-leaks.sh --staged` e o `doces.py`.
- O plan-gate da sessão exige o gate completo depois da última edição, então o head do PR que traz esta linha passa de novo por todos os checks do gate final, agora pelo `gate-runner` (Gemini), antes da última revisão do plano. Os números dessa rodada ficam na seção Verification do PR #568.
- ripple-hunt sobre o diff: os achados no coding-agent foram corrigidos (D6), e não há marcador de conflito.
- markdownlint (`markdownlint-cli2` com `scripts/ci/markdownlint.jsonc`) neste registro, no README do mcp e em `packages/coding-agent/docs/mcp.md`: exit 0.

## Surpresas

- As 5 lanes de auditoria (Gemini) e a revisão P7 do plano não rodaram: a cota da Antigravity esgotou todas as variantes (neon high e medium, hydrogen high, carbon high) até 2026-12-09 23:03 UTC. A regra do dono proíbe subagente Claude, então a sessão principal fez a auditoria e a auto-revisão do plano.
- Sonda do F-E (tarefa 4, `node` 24 com os fontes `.ts`): um schema de 20 000 camadas `{ type: "object", properties: { a: … } }` tem 740 017 bytes, abaixo do teto de 16 MiB por mensagem, e o `JSON.parse` o aceita. O `normalizeMcpInputSchema`, o `createMcpResultSchema` e o próprio `JSON.stringify` lançam `RangeError: Maximum call stack size exceeded`. O achado fica em média.
- A spec 2026-07-28 (`basic/index`, Composition-Keyword Resource Use) pede "reasonable bounds, such as a maximum schema depth" sem número; o 128 é escolha deste trabalho (A3).
- O plano falava em 6 arquivos de teste tocados, mas são 5: o teste do F-E fica em `client.test.ts`.
- Mexer no README do upstream fez o `markdownlint (changed)` do ci-static checar o arquivo inteiro, que já tinha 59 erros MD010 (tabs nos blocos de código). Veja D5.
- O arquivo novo `client/timeouts.ts` passou o orçamento de arquivos da raiz do pacote no `check:entry-graphs` (26 de 25). Veja D7.
- O scan de identificadores do `check-leaks.sh` acusou o nome do vault de conhecimento na lista de Progresso deste registro.
- Depois do `npm run build`, o `structure.py` conta a saída de build (`dist/` e `target/`): 354 dos 367 achados.
- A cobertura de linhas do diff deu 100%, mas a de ramos mostrou um braço sem teste: o `throw` do `catch` novo do `StdioMcpServer`. Veja D8.
- A cota do Gemini continuou esgotada durante o gate, que rodou na sessão principal.
- A primeira tentativa das revisões (22:51 UTC) também falhou por cota; a cota voltou às 23:05 UTC.
- As revisões acharam dois defeitos do próprio trabalho que os testes e a cobertura de 100% do diff não pegavam: a checagem de profundidade nova ocupava ~710 MB de heap para checar uma entrada de 16 MB (S2), e o `stop()` chamado pelo `onError` no meio de um chunk não parava o laço (C1).

## Log de decisões

- D1: worktree nova de `origin/main`; o checkout principal está desatualizado e tem trabalho de outras sessões.
- D2: só relatório para os itens de Não feito.
- D3: PR aberto, sem merge, sem rodada de bench-pr e sem waiver (regras do dono; precedente PR #566).
- D4: subagentes só Gemini da política de roteamento; com a cota esgotada, a sessão principal faz o trabalho e o registro diz o que não rodou.
- D5: nos blocos de código do README do mcp, cada tab no começo da linha virou 2 espaços, e o `git diff -w` desse commit é vazio.
  - É um desvio da regra 2 de `docs/migration/nycode-core/08-sincronizacao-upstream.md` (§7, "nunca reformatar arquivo do upstream").
  - Motivo: o F-H muda o README, e o ci-static checa o arquivo mudado inteiro. Sem a troca, o PR não passa no markdownlint.
  - Precedente: o H-005 (#539) trocou tabs por espaços nos docs do p2 pelo mesmo motivo.
  - Custo: a próxima sincronização com o upstream pode ter conflito só de espaço nesses blocos.
- D6: a doc do coding-agent (`docs/mcp.md`), a descrição do campo `timeout` (`mcp-config-schema.ts`), o `schemas/mcp.schema.json` gerado por `npm run generate:schemas` e o CHANGELOG do coding-agent passaram a citar o teto de 1 h.
  - Os três primeiros diziam só que o progresso reinicia o timeout.
  - O não-objetivo "mudar o consumidor coding-agent" do plano trata de comportamento: aqui mudam só docs e uma descrição.
- D7: o orçamento da raiz do `@nycode/mcp` em `scripts/dependencies/check-entry-graphs.mjs` subiu de 25 para 26 arquivos, com comentário.
  - Segue o mesmo procedimento das recontagens do ADR-0035 no mesmo arquivo e de `docs/fork/syncs/2026-12-03-b31a891949ca.md:116`.
  - Bytes alcançados: 183.181 no main e 186.902 aqui. A lista `forbid` não mudou.
  - Alternativas rejeitadas: pôr os timers em `client/types.ts`, que misturaria responsabilidades; mantê-los no `client.ts`, que passaria de 800 linhas.
- D8: dois testes entraram depois do gate, sem mudar código.
  - "still answers a tools/call that fails without cancellation" (`server-stdio.test.ts`) cobre o braço que a cobertura de ramos achou sem teste.
  - O teste do `timeoutMs` que não arma timer passou a cobrir também 0 e -1, como diz o AC7. Antes cobria só Infinity.
  - Os dois passam com o `src` do main, porque o comportamento já existia. A mutação de cada um os deixa vermelhos (Verificação).
- D9: triagem das revisões da tarefa 10.
  - Corrigir o que é defeito das mudanças desta branch ou consequência delas: C1 a C4, S2, S6 e a parte de `stop()` do S8.
  - Documentar o escopo do teto (D10).
  - Só relatar o que já existia no main (S1, S3, as rodadas e o reenvio do S4, S5 e o resto do S8) e o S7, que é o A2.
- D10: o `maxTotalTimeoutMs` vale por pedido JSON-RPC, como o `maxTotalTimeout` do SDK v1.x. Cada página de um método de lista e cada rodada stateless ganham o seu, e o `timeoutMs` de um método de lista continua valendo para todas as páginas, como já era. O JSDoc, o README e o CHANGELOG dizem isso.
  - Alternativa rejeitada: um teto para a lista inteira. Mudaria a semântica da opção e poria mais lógica de prazo no `client.ts` (790 de 800 linhas).
  - Numa lista, o progresso só estende uma página se quem chama passar `onProgress`.
- Suposições (o bypass recusou as perguntas, então valem as recomendações, marcadas com ⚠ para o veto do dono no PR):
  - A1 ⚠ (~70%): nova opção `maxTotalTimeoutMs` em `McpRequestOptions`, com padrão igual ao maior entre 1 h e `timeoutMs`. Um valor não finito ou menor ou igual a 0 desliga o teto. Alternativas rejeitadas: só a opção, sem padrão; só relatar.
  - A2 ⚠ (~75%): sem `code_challenge_methods_supported`, o fluxo segue com S256. É um desvio consciente do MUST da spec, porque o SDK v1.x faz o mesmo e o Entra ID não publica o campo. Só entram testes. Alternativas rejeitadas: recusar; recusar com exceção por config.
    - Evidência: `src/client/auth.ts` do SDK v1.x só recusa quando a lista existe sem S256, e a metadata de `login.microsoftonline.com/common/v2.0/.well-known/openid-configuration` não traz o campo (Pesquisa). O teste "proceeds with S256 when the server does not list code challenge methods" fixa o desvio, com o motivo no comentário.
  - A3 ⚠ (~80%): uma entrada de `tools/list` com mais de 128 níveis JSON falha o `tools/list` inteiro com `McpError` `-32600` que nomeia a ferramenta, como já faz o nome reservado. Alternativa rejeitada: descartar só a ferramenta.
  - A4 (~95%): `MAX_TIMER_DELAY_MS = 2_147_483_647`, exportado de `src/transports/transport.ts`. Um atraso maior é cortado para ele (~24,8 dias), com comentário `shortcut:`.
  - A5 (~90%): o F-A usa dois timers por pedido, o ocioso (rearmado pelo progresso) e o total (armado uma vez), sem relógio de parede.
  - A6 (~90%): o F-G é corrigido no `server-stdio.ts`. O `JsonRpcLineReader` não serve, porque entrega linha inválida ao `onError`, e o servidor precisa responder `-32700` (JSON-RPC 2.0).

## Resultados

- Cada correção de código (tarefas 2 a 6) ficou vermelha com o `src` do main e verde no head, e o PKCE (tarefa 7) tem a prova por mutação. O gate final passou no head `ad8a6fb9a`, depois das correções das revisões, com a ressalva do `structure.py` em modo repositório (Verificação).
- As revisões da tarefa 10 trouxeram 12 achados: 7 corrigidos com teste vermelho antes e verde depois (C1 a C4, S2, S6 e o `stop()` do S8), 1 documentado (o escopo do teto, D10) e o resto só relatado (Não feito).
- Critérios de aceitação:

| AC | Estado | Evidência |
|:-|:-|:-|
| AC1, `retry` acima de 2^31-1 | atendido | `streamable-http-retry.test.ts`, janela de 300 ms: 1 GET no head. No main, 173 GETs em 200 ms (tarefa 9); com o corte tirado do `sleep()`, 252 GETs em 300 ms (revisão do plano) |
| AC2, `timeoutMs` de 3e9 | atendido | "keeps waiting when the timeout exceeds the timer limit" |
| AC3 e AC4, teto total e `notifications/cancelled` | atendidos | F-A (a) |
| AC5, padrão igual ao maior entre 1 h e `timeoutMs` | atendido | F-A (b) |
| AC6, progresso reinicia o `timeoutMs` | atendido | F-A (a) e os testes antigos de progresso |
| AC7, `timeoutMs` sem timer | atendido | F-A (c), com Infinity, 0 e -1 (D8) |
| AC8, `maxTotalTimeoutMs` Infinity | atendido | F-A (d), com Infinity e 0 |
| AC9 e AC10, profundidade 128 | atendidos | F-E (a), (b) e (c) |
| AC11, `tools/call` cancelado | atendido | F-F com `slow` e `abortable` |
| AC12, linha acima de 16 MiB | atendido | F-G |
| AC13, `resource_metadata` | atendido | `discovery.test.ts` |
| AC14 e AC15, PKCE | atendidos | `pkce.test.ts` e a mutação de `flow.ts:206-211` |
| AC16, README | atendido | o `rg` do AC16 não acha nada; o README cita `@nycode/schema`, a superfície real e `maxTotalTimeoutMs` |
| AC17, registro e CHANGELOG | atendido | este registro e o `[Unreleased]` do mcp e do coding-agent, no PR #568 |
| AC18, gate | atendido, com ressalvas | gate final no `ad8a6fb9a`: `npm run check`, `./test.sh` e `local.sh` com exit 0; cobertura do diff de 100% das linhas (63 de 63) e de 97% dos braços de ramo (65 de 67). O `structure.py` dá exit 1 só por saída de build e por 13 achados antigos fora dos diretórios tocados, e o `structure_changed.py` do repositório dá exit 0. Depois dele, os commits mudam só este registro e a espera do teste do AC1, e o gate completo roda de novo no head do PR (Verificação) |

- Scorecard soteiros do `packages/mcp` depois das mudanças:

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna (repositório, D2) | sem mudança: `engines` e CI no Node 22; `cross-spawn` 7.1.2 |
| Arquitetura | SOTA | os timers saíram para `client/timeouts.ts`; o `client.ts` tem 790 de 800 linhas; a raiz do pacote alcança 26 arquivos (D7) |
| Linguagem e idiomas | SOTA | F-B corrigido |
| Erros e caminhos de falha | sem lacuna conhecida no escopo | F-A, F-B e F-F corrigidos com teste, e C1, C2 e S6 da revisão também; 65 de 67 braços de ramo novos cobertos, e os 2 sem teste estão em Verificação |
| Segurança | lacuna menor | F-D e F-E corrigidos; F-C coberto por teste, com o desvio A2 aberto ao veto; S2 e S6 da revisão corrigidos; https-only, bloqueio de IP privado, S1, S3, S5 e o resto do S8 ficam em Não feito |
| Dados e contratos | lacuna menor | `maxTotalTimeoutMs` é aditivo; o teto padrão de 1 h muda o comportamento de pedidos longos com progresso (A1, no CHANGELOG em Changed); o A3 recusa a lista inteira |
| Desempenho | avaliada em parte | a checagem de profundidade foi medida (S2: de 710 MB e ~590 ms para 0 MB e 23 ms numa entrada de 16 MB); o F-G foi corrigido por construção, com leitura linear, sem medição |
| Observabilidade | não avaliada | o pacote não tem telemetria por design |
| Testes e gates | lacuna menor | vermelho e verde em cada correção, mais 9 mutações; o teste de cancelamento do stdio deixou de esperar em tempo real (C3), e as outras esperas de tempo real continuam |
| Entrega e cadeia de suprimentos | não avaliada | é do repositório |
| Web UI | não se aplica | o pacote não tem interface |
| Documentação | sem lacuna conhecida | README e CHANGELOG do mcp; doc, schema e CHANGELOG do coding-agent (D6) |

## Fechamento 2026-12-11

Fechamento dos itens abertos desta auditoria, em `fix/soteiros-close-mcp-2026-12-11` (base `85dcb369b`, depois do merge do PR #582). Classes: (a) já corrigido ou aceito no HEAD; (b) defeito aberto com alvo estável; (c) decisão do dono ou A/B de bench; (d) nota, sem alvo estável; (e) não avaliado no registro. Nesta passada: 2 itens (b) corrigidos com teste vermelho antes e verde depois (S3 (2) e S3 (3)) e 1 item (c) decidido sim e corrigido (S1); os dois itens de dependência (N1, N2a) ficam fora por regra da lane e estão decididos (não, majors). Limites da lane: nada que o modelo vê, nenhuma dependência e nenhuma mudança visual no terminal.

| Item (id e linha) | Classe | Evidência e prova |
|:-|:-:|:-|
| Progresso, caixas 1 a 11 (l.9-19), inclusive gate, PR e captura de memória | (a) | todas marcadas `[x]`; o PR #568 foi mergeado dentro do #582 sem veto, então gate, PR, revisão do plano e captura ficaram sem objeto |
| Verificação, gate completo no head do PR e plan-reviewer (l.203-208) | (a) | mesmo motivo: o #582 foi mergeado e o gate rodou no head dele |
| A1, `maxTotalTimeoutMs` com padrão de 1 h (l.257) | (a) | mergeado sem veto; `src/client.ts:583` (`options.maxTotalTimeoutMs ?? Math.max(DEFAULT_MAX_TOTAL_TIMEOUT_MS, timeoutMs)`) |
| A2, PKCE sem `code_challenge_methods_supported` (l.258) | (a) | mergeado sem veto; `src/oauth/flow.ts:204-206` (`startAuthorization`, a recusa só vale quando a lista existe sem S256) e `test/oauth/pkce.test.ts` |
| A3, profundidade 128 em `tools/list` (l.260) | (a) | mergeado sem veto; `src/server-result-validation.ts:23` (`MAX_TOOL_DEPTH = 128`) e `:70-72` |
| N1, `cross-spawn` 8.0.0 (l.89) | (c) decidido | `npm view cross-spawn version` dá 8.0.0 em 2026-12-11; `packages/mcp/package.json:60` fixa 7.1.2. Alvo: o pacote compartilhado com o coding-agent (`child-process.ts:14`). Fora desta lane (regra: nada de `package.json`, lockfile ou install-lock). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não nesta meta. Versão major, com risco de quebra que esta meta não mede; fica para um PR de dependência próprio. Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. |
| N2a, vitest 5.1.2 (l.90) | (c) decidido | `npm view vitest version` dá 5.1.2; `packages/mcp/package.json:65` e o `@vitest/coverage-v8` da raiz fixam 4.1.12. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não nesta meta. Versão major, com risco de quebra que esta meta não mede; fica para um PR de dependência próprio. Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. |
| N2b, CI só no Node 22 (l.90) | (c) decidido | `.github/workflows/ci.yml:37`, `:100`, `:149` (`node-version: 22`); `engines` `>=22.19.0`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. O CI tem restrição de cobrança; uma perna extra de matriz custa minutos pagos sem defeito observado. Pergunta Q5 |
| N3, ADR-0033 manda `initialize` primeiro (l.91) | (c) decidido | `src/client/handshake.ts:49-67` (`initialize`, e `server/discover` só depois da recusa); `docs/ADR.md` ADR-0033. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Nenhuma sonda `server/discover` antes do `initialize` por ora; a ADR-0033 vale. Pergunta Q2 |
| N4, o stdio herda o ambiente inteiro (l.92) | (c) decidido | `src/transports/stdio.ts:117` (`inheritEnv === false ? … : { ...process.env, ...env }`); o filtro do consumidor é opt-in, `coding-agent/src/core/exec/child-env.ts:24`. Mudar o padrão mexe em valor padrão de configuração, que esta lane não toca. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem filtro padrão do ambiente do filho stdio; `NYCODE_MCP_ENV_FILTER=1` segue opt-in porque muitos servidores leem tokens do ambiente. Pergunta Q3 |
| N5a, https-only nas URLs OAuth (l.93) | (a) | os endpoints já passam por `secureEndpoint` (`flow.ts`, `startAuthorization`, token, registro); o issuer e o servidor de autorização descoberto passam a passar por ele no S3 (2) abaixo. `resource_metadata` em http na rede local segue aceito de propósito |
| N5b, bloqueio de IP privado nas URLs OAuth (l.93) | (c) decidido | quebraria servidor MCP http na rede local (SHOULD da spec, `security_best_practices`). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem bloqueio de IP privado na descoberta OAuth, porque quebra servidores MCP http na rede local. Pergunta Q4 |
| N6, backoff de reconexão sem jitter (l.94) | (d) | `streamable-http.ts:595-597`; nenhuma fonte estável manda jitter ao cliente MCP (a spec manda só respeitar `retry`, e o SDK também não usa) |
| N7, upstream `3775f0fa2` (l.95) | (c) decidido | `git show 3775f0fa2` (2026-12-05, `feat(mcp)`; `git merge-base --is-ancestor` dá não, fora do HEAD). Não é correção de defeito: acrescenta `isMcpInputSchemaDeclarable`, título `McpContent` no schema de resultado e outro resumo de servidor para o prompt, o que muda o que o modelo vê. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Fora deste objetivo: portar o `3775f0fa2` na próxima sincronização com o upstream, com rodada de bench, porque muda o que o modelo vê. Pergunta Q6 |
| N8a, `pipe.write` ignora backpressure (l.96) | (d) | `McpPipe.write` devolve `void` (`src/transports/pipe.ts`); só o processo configurado pelo usuário recebe, e a fila é limitada pelo tamanho das mensagens do próprio cliente |
| N8b, página de texto do callback OAuth sem `cache-control` (l.96) | (d) | `oauth/sign-in/callback-server.ts:127` (a de HTML manda `no-store`, `:124`); a resposta é um erro curto em loopback, sem token, e nenhuma fonte estável exige o cabeçalho |
| N8c, `provider.state()` reaproveita o `oauthState` (l.96) | (a) | cada login novo apaga o estado (`sign-in.ts:163-166`, `delete next.oauthState`) e a conclusão confere `state` e a loja (`sign-in.ts:208-213`); o PKCE cobre o CSRF (RFC 9700 §2.1) |
| S1, `retry: 0` com stream fechado reconecta a cada ~1 ms (l.98) | (c) decidido, corrigido | piso de atraso é decisão do dono (o doc já dizia); a spec manda respeitar `retry`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/transports/http/streamable-http-retry.test.ts`, "waits at least 100 ms before reopening the GET stream after `retry: 0`" e `retry: 1`). Opção B da Q1: `runGetStream` (`streamable-http.ts`) aplica `max(retry do servidor, 100 ms)` entre reconexões do stream GET; `maxRetries` e `reconnect.initialDelayMs` ficam como estão. Valor de 100 ms decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). Vermelho antes: 100 reconexões em 99 ms de relógio simulado |
| S3 (1), `options.resourceMetadataUrl` das funções exportadas aceita qualquer esquema (l.99) | (d) | quem chama é o código do consumidor, tipado como `URL` (`oauth/flow.ts:89`); a URL que vem da rede passa por `parseWwwAuthenticate`, que só deixa http(s) (`discovery.ts`, teste "ignores a resource_metadata URL of another scheme"). Defesa em profundidade sem alvo próprio |
| S3 (2), `http:` fora do loopback em `authorization_servers` (l.100) | (b), corrigido | alvo: RFC 8414 §2 (issuer https) e MCP authorization (endpoints https). `discoverOAuthServerInfo` agora chama `secureEndpoint` no servidor de autorização antes de qualquer GET; a função foi movida de `flow.ts` para `discovery.ts`. Teste: "refuses an http authorization server away from loopback without a request to it" e "still discovers an https authorization server and a loopback http one" (`test/oauth/discovery.test.ts`) |
| S3 (3), até 3 GETs em `authorization_servers[0]` antes do `selectResource` (l.101) | (b), corrigido | alvo: RFC 9728 §3.3 (metadata de outro `resource` não se usa). `discoverOAuthServerInfo` chama `selectResource` logo depois de achar a metadata do recurso. Teste: "sends no request to the authorization server of a resource document for another resource" |
| S4, um teto por rodada e por reenvio (l.102) | (d) | decisão D10 deste registro (o `maxTotalTimeout` do SDK v1.x também vale por pedido), dita no JSDoc, no README e no CHANGELOG; um teto de vários pedidos mudaria a semântica da opção. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem teto único para um pedido stateless com várias rodadas (D10). Pergunta Q7 |
| S5, profundidade só no `isTool` (l.103) | (d) | `server-result-validation.ts:97-101` (`isResource`, `isResourceTemplate`, `isPrompt` sem a guarda); o `JSON.stringify` do consumidor (`coding-agent/.../resources.ts:184`) roda só dentro do `execute` e vira erro da ferramenta, não queda do processo; a spec não pede limite para `annotations`, só para schemas (o alvo do F-E) |
| S8 (resto), sem disjuntor no `StdioMcpServer` (l.104) | (d) | quem escreve é o processo que iniciou o servidor; sem alvo estável. A decodificação do trecho descartado é linear |
| Verificação, 2 braços de ramo sem teste (l.191-193) | (d) | `server-result-validation.ts:89` (raiz com `max <= 0`, o único chamador passa 128) e `streamable-http.ts:611` (sinal já abortado, conferido logo antes) |
| Scorecard, 18 esperas de tempo real nos testes (l.52, l.301) | (d) | sem flake visto no registro; sem alvo estável |
| Verificação, `structure.py` em modo repositório com 13 achados antigos (l.157, l.287) | (d) | fora de `packages/mcp` (`apps/*`, fixture de bench, `highlight.min.js`); o `structure_changed.py` dá 0 problemas no diff desta lane |
| E1, Observabilidade, "não avaliada" (l.51, l.300) | (d) | avaliada: o pacote não tem telemetria por design; os erros saem por `onError` (`server-stdio.ts`, transportes) e o consumidor registra (`coding-agent/src/extensions/mcp/log.ts`). Sem alvo estável para exigir telemetria numa biblioteca |
| E2, Entrega e cadeia de suprimentos, "não avaliada" (l.53, l.302) | (a) | avaliada: `package.json:58-60` fixa versões exatas (`@nycode/schema`, `cross-spawn`) e as devDependencies; `files` é lista permitida (`dist`, README, CHANGELOG, `THIRD_PARTY_NOTICES`); sem script de instalação (só `prepublishOnly`); `.github/workflows/publish.yml:239` atesta a procedência. Sobra só o N1 |
| E3, Desempenho do F-G "sem medição" (l.299) | (a) | medido em 2026-12-11 com `/tmp/goal11/mcp/stdio-perf.ts` (Node 24.22.3): uma linha de 15 MiB em 240 chunks de 64 KiB leva 67 ms e RSS de 94 MiB, ou seja, linear |
| RV1 · revisão 2026-12-11, `consumeResponseStream` (`streamable-http.ts`) sem piso no `retry` | (b) achado da revisão de 2026-12-11, corrigido | mesma causa do S1: a retomada do stream de resposta de um POST esperava `reconnectDelay(attempt++, cursor.retryMs)`, e com `retry: 0` e um evento por reabertura `attempt` voltava a 0, então reabria a cada ~1 ms. Agora `serverRetryMs(cursor)` aplica o `Math.max(retry, 100)` nos dois laços (`runGetStream` e `consumeResponseStream`); `reconnect.initialDelayMs` segue como configurado. Antes: 2 vermelhos (99 reaberturas em 99 ms). Teste: `streamable-http-retry.test.ts` (`retry: 0` e `1`: nenhuma retomada em 99 ms, uma em 100 ms) |

### Fechamento: contagem por classe

A linha RV1 (achado da revisão de 2026-12-11) fica fora desta contagem.

30 itens: (a) 9, (b) 2 (os 2 corrigidos nesta passada, nenhum aberto), (c) 0 sem decisão, (c) decidido 8 (sim 1, corrigido: S1; não 7: N2b, N3, N4, N5b, N7 e os dois de dependência, N1 `cross-spawn` 8 e N2a vitest 5, ambos majors), (d) 11 (9 + 2 + 8 + 11 = 30). Os 3 itens (e) do registro (E1 a E3) foram avaliados e entram em (d), (a) e (a). Aberto (próximo lote): nenhum.

### Perguntas ao dono (classe c)

- Q1 (S1): reconectar o stream GET depois de `retry` pequeno? A) manter, só o `maxRetries`; B) piso de 100 ms no atraso entre reconexões; C) recuo exponencial quando reconexões seguidas não trazem evento com dado. Recomendação: B. **Decidido em 2026-12-11 (delegação do dono): B, corrigido (S1).**
- Q2 (N3): sondar `server/discover` antes do `initialize`, como a spec 2026-07-28 pede (SHOULD)? Sim ou não. Recomendação: não por ora (ADR-0033 fica; revisar quando servidores só modernos forem maioria). **Decidido em 2026-12-11 (delegação do dono): não.**
- Q3 (N4): filtrar o ambiente do filho stdio por padrão (lista curta, como o SDK)? Sim ou não. Recomendação: não; manter `NYCODE_MCP_ENV_FILTER=1` opt-in, porque muitos servidores leem tokens do ambiente. **Decidido em 2026-12-11 (delegação do dono): não.**
- Q4 (N5b): bloquear IP privado e loopback nas URLs de descoberta OAuth? Sim ou não. Recomendação: não, quebra servidor MCP http na rede local; se quiser, só como opção opt-in. **Decidido em 2026-12-11 (delegação do dono): não.**
- Q5 (N2b): acrescentar o Node 26 LTS à matriz do CI (o 22 segue)? Sim ou não. Recomendação: sim, como perna extra do `ci.yml`. **Decidido em 2026-12-11 (delegação do dono): não** (CI com restrição de cobrança; a recomendação anterior fica superada).
- Q6 (N7): portar `3775f0fa2` (checagem de schema declarável, título `McpContent`, resumo de servidor)? Sim ou não. Recomendação: sim, na próxima sincronização com o upstream, com rodada de bench, porque muda o que o modelo vê. **Decidido em 2026-12-11 (delegação do dono): não neste objetivo; portar na próxima sincronização, com rodada de bench.**
- Q7 (S4): um teto único para um pedido stateless com várias rodadas? Sim ou não. Recomendação: não (D10). **Decidido em 2026-12-11 (delegação do dono): não.**

## Fechamento 2026-12-12 (soteiros 2)

Branch `fix/soteiros2-mcp-2026-12-12`. As decisões "não" de 2026-12-11 para N4 e N5b (Q3, Q4) foram revistas: o triage de 2026-12-12 as reclassificou como FINDING, com o alvo abaixo. O padrão do produto não muda (ADR-0041).

| Item (linha do doc) | O que mudou | Teste (vermelho, depois verde) | Fonte do alvo |
|---|---|---|---|
| N5b, sem bloqueio de IP privado nas URLs OAuth (l.323) | `assertAnnouncedServerInfo` (`oauth/discovery.ts`) recusa `resource_metadata`, servidor de autorização, `issuer` e endpoints de autorização, token e registro em `localhost`, `*.localhost` (com ponto final) ou IP literal loopback, link-local, privado, CGNAT 100.64/10, 192.0.0.0/24, 198.18/15, multicast, 240/4, não especificado, `fec0::/10` e `ff00::/8`; IPv4 mapeado, NAT64, IPv4-compatível e 6to4 valem pelo IPv4 embutido, salvo quando o próprio servidor MCP está nessas faixas. Com `authorizationServerMetadataUrl`, os endpoints do documento seguem a classe dessa URL. `flow.ts` checa o estado de descoberta em cache antes de qualquer requisição. As funções de baixo nível (`refreshAuthorization` etc.) não checam: o README avisa. Sem DNS (rebinding não coberto). | `test/oauth/discovery.test.ts` (13 recusas novas, URL configurada pública recusada) e `test/oauth/flow.test.ts` (estado em cache local, sem requisição): 15 falhas antes, 0 depois | MCP security best practices 2025-11-25, seção SSRF; RFC 9728 seção 7.7 |
| N4, stdio herda o ambiente inteiro (l.321) | `StdioTransport` sem `inheritEnv` passa só `HOME, LOGNAME, PATH, SHELL, TERM, USER` (lista do Windows própria), sem valores que começam com `()`; `inheritEnv: true` passa tudo; `false` segue só com `env`. `coding-agent/.../runtime.ts` passa `inheritEnv: !filtered`, então o Nycode continua herdando tudo por padrão; `cli-bridge.test.ts` espera `true`. CHANGELOG: movido para Breaking Changes com a migração (`inheritEnv: true`); README e o exemplo `mcp-codemode` explicam o ambiente do filho. | `test/transports/stdio-env.test.ts`: vermelho (variável fora da lista chegava ao filho), verde com a mudança | SDK oficial do MCP em TypeScript, `getDefaultEnvironment()` no cliente stdio |

Notas da revisão de segurança (2026-12-12, aprovada): ficam classificados como públicos o prefixo IPv4-traduzido do
SIIT (`::ffff:0:0/96`) e o prefixo NAT64 de uso local (`64:ff9b:1::/48`, RFC 8215); só importam se o cliente estiver
numa rede SIIT ou NAT64. Nomes DNS que resolvem para endereço local (por exemplo `127.0.0.1.nip.io`) passam pela
checagem, que não resolve nomes; a defesa contra DNS rebinding exigiria checar o endereço conectado na camada de
fetch. Nenhum dos dois é contorno demonstrado.
