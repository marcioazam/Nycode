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
- [x] 9. Gate único no head commitado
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
| 2. Atrasos de timer (F-B) | o `armTimeout` do cliente e o `sleep()` do Streamable HTTP passavam o atraso cru ao `setTimeout`, e o Node dispara em 1 ms um atraso acima de 2147483647 ms | `MAX_TIMER_DELAY_MS` em `transport.ts`; os dois cortam o atraso nele, com comentário `shortcut:` (A4) | `streamable-http-retry.test.ts` (só 1 GET em 200 ms depois de `retry: 3000000000`) e "keeps waiting when the timeout exceeds the timer limit" (`client.test.ts`). Vermelhos no `src` do main (tarefa 9): os dois |
| 3. Teto total (F-A) | cada `notifications/progress` rearmava o `timeoutMs`, sem teto | `maxTotalTimeoutMs` em `McpRequestOptions`, com padrão igual ao maior entre 1 h e `timeoutMs` (A1). Os timers saíram para `src/client/timeouts.ts` (`armRequestTimers`), porque o `client.ts` passaria de 800 linhas | 4 testes com fake timers em `client.test.ts`: (a) teto de 200 ms com progresso a cada 40 ms, e o `notifications/cancelled`; (b) o padrão de 1 h com `timeoutMs` de 2 000 000, e o teto igual ao `timeoutMs` de 2 h; (c) `timeoutMs` Infinity, 0 e -1 sem timer; (d) `maxTotalTimeoutMs` Infinity e 0 sem teto. Vermelhos no main: (a) e (b). O (c) e o (d) fixam o que já valia; sem o `<= 0` do `armRequestTimers`, o (c) fica vermelho (tarefa 9, D8) |
| 4. Profundidade (F-E) | uma entrada de `tools/list` passava com qualquer profundidade | `nestsDeeperThan`, iterativa, e `MAX_TOOL_DEPTH = 128` no `isTool`; o `tools/list` falha com `-32600` que nomeia a ferramenta (A3) | "rejects tools/list entries nested deeper than 128 levels without recursing": 100 camadas (202 níveis) pelo `listTools`, 5000 camadas direto no `isTool`, e 63 camadas (128 níveis) aceitas e processadas pelo `normalizeMcpInputSchema` e pelo `createMcpResultSchema`. Vermelhas no main: as duas primeiras partes; a terceira passa |
| 5. `StdioMcpServer` (F-F e F-G) | respondia com resultado ou erro a um `tools/call` cancelado; cada chunk recontava os bytes e rebuscava o `\n` no buffer inteiro, e depois do estouro a cauda da linha virava `-32700` | resultado e erro só saem sem o abort; o `handleChunk` lê só o texto novo, soma `bufferBytes` e, acima de 16 MiB, chama o `onError` uma vez e descarta até o `\n` | "sends no result or error for a tools/call the client cancelled" (ferramentas `slow` e `abortable`) e "reports a line over 16 MiB once and drops it through its newline" (`server-stdio.test.ts`). Vermelhos no main: os dois. "still answers a tools/call that fails without cancellation" fixa o erro `-32603` de uma ferramenta que falha sem cancelamento: verde no main, vermelho se o `catch` novo engolir todo erro (tarefa 9, D8) |
| 6. `resource_metadata` (F-D) | `parseWwwAuthenticate` aceitava URL de qualquer esquema | só http(s), pelo `isHttpUrl` de `oauth/types.ts`; o resto conta como ausente | `test/oauth/discovery.test.ts`: `file:`, `data:` e `javascript:` ignorados, e a URL https mantida. Vermelho no main: o caso dos três esquemas |
| 7. PKCE (F-C) | as recusas de `flow.ts:206-211` e o caminho sem `code_challenge_methods_supported` não tinham teste | só testes; o código segue o A2 | `test/oauth/pkce.test.ts`: sem `code` em `response_types_supported`, só `plain` em `code_challenge_methods_supported`, e o campo ausente com `code_challenge` igual ao SHA-256 do `codeVerifier`. Verdes antes e depois; sem `flow.ts:206-211` (mutação da tarefa 9), os 2 de recusa ficam vermelhos |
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
- O `./test.sh` e o `local.sh` rodam de novo no head final da tarefa 10, antes do push.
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
- Suposições (o bypass recusou as perguntas, então valem as recomendações, marcadas com ⚠ para o veto do dono no PR):
  - A1 ⚠ (~70%): nova opção `maxTotalTimeoutMs` em `McpRequestOptions`, com padrão igual ao maior entre 1 h e `timeoutMs`. Um valor não finito ou menor ou igual a 0 desliga o teto. Alternativas rejeitadas: só a opção, sem padrão; só relatar.
  - A2 ⚠ (~75%): sem `code_challenge_methods_supported`, o fluxo segue com S256. É um desvio consciente do MUST da spec, porque o SDK v1.x faz o mesmo e o Entra ID não publica o campo. Só entram testes. Alternativas rejeitadas: recusar; recusar com exceção por config.
    - Evidência: `src/client/auth.ts` do SDK v1.x só recusa quando a lista existe sem S256, e a metadata de `login.microsoftonline.com/common/v2.0/.well-known/openid-configuration` não traz o campo (Pesquisa). O teste "proceeds with S256 when the server does not list code challenge methods" fixa o desvio, com o motivo no comentário.
  - A3 ⚠ (~80%): uma entrada de `tools/list` com mais de 128 níveis JSON falha o `tools/list` inteiro com `McpError` `-32600` que nomeia a ferramenta, como já faz o nome reservado. Alternativa rejeitada: descartar só a ferramenta.
  - A4 (~95%): `MAX_TIMER_DELAY_MS = 2_147_483_647`, exportado de `src/transports/transport.ts`. Um atraso maior é cortado para ele (~24,8 dias), com comentário `shortcut:`.
  - A5 (~90%): o F-A usa dois timers por pedido, o ocioso (rearmado pelo progresso) e o total (armado uma vez), sem relógio de parede.
  - A6 (~90%): o F-G é corrigido no `server-stdio.ts`. O `JsonRpcLineReader` não serve, porque entrega linha inválida ao `onError`, e o servidor precisa responder `-32700` (JSON-RPC 2.0).

## Resultados

- Cada correção de código (tarefas 2 a 6) ficou vermelha com o `src` do main e verde no head, e o PKCE (tarefa 7) tem a prova por mutação. O gate passou depois das correções D7 e do registro, com a ressalva do `structure.py` em modo repositório (Verificação).
- Critérios de aceitação:

| AC | Estado | Evidência |
|:-|:-|:-|
| AC1, `retry` acima de 2^31-1 | atendido | `streamable-http-retry.test.ts`: 173 GETs no main, 1 no head |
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
| AC17, registro e CHANGELOG | atendido na branch | este registro e o `[Unreleased]` do mcp e do coding-agent; a entrega é a tarefa 10 |
| AC18, gate | atendido, com ressalvas | `npm run check`, `./test.sh` e `local.sh` com exit 0; cobertura do diff de 100% das linhas e dos ramos. O `structure.py` dá exit 1 só por saída de build e por 13 achados antigos fora dos diretórios tocados, e o `structure_changed.py` do repositório dá exit 0. O `./test.sh` e o `local.sh` rodam de novo no head do PR |

- Scorecard soteiros do `packages/mcp` depois das mudanças:

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna (repositório, D2) | sem mudança: `engines` e CI no Node 22; `cross-spawn` 7.1.2 |
| Arquitetura | SOTA | os timers saíram para `client/timeouts.ts`; o `client.ts` tem 789 de 800 linhas; a raiz do pacote alcança 26 arquivos (D7) |
| Linguagem e idiomas | SOTA | F-B corrigido |
| Erros e caminhos de falha | sem lacuna conhecida no escopo | F-A, F-B e F-F corrigidos com teste; 49 de 49 braços de ramo novos cobertos |
| Segurança | lacuna menor | F-D e F-E corrigidos; F-C coberto por teste, com o desvio A2 aberto ao veto; https-only e bloqueio de IP privado ficam em Não feito |
| Dados e contratos | lacuna menor | `maxTotalTimeoutMs` é aditivo; o teto padrão de 1 h muda o comportamento de pedidos longos com progresso (A1, no CHANGELOG em Changed); o A3 recusa a lista inteira |
| Desempenho | não avaliada | o F-G foi corrigido por construção, com leitura linear, mas nada foi medido |
| Observabilidade | não avaliada | o pacote não tem telemetria por design |
| Testes e gates | lacuna menor | vermelho e verde em cada correção, mais 3 mutações; as 18 esperas de tempo real continuam |
| Entrega e cadeia de suprimentos | não avaliada | é do repositório |
| Web UI | não se aplica | o pacote não tem interface |
| Documentação | sem lacuna conhecida | README e CHANGELOG do mcp; doc, schema e CHANGELOG do coding-agent (D6) |
