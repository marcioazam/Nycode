# 0010: cliente MCP dual-era, portando o suporte a 2026-07-28 do upstream

Estado: implementada pela sincronização completa (2026-12-03), branch `sync/upstream-2026-12-03`, base `origin/main`
`ca986040f`; registro em `fork/syncs/2026-12-03-b31a891949ca.md`. Pedido do dono: "o cliente do Nycode passaria a falar as duas versões: com servidor novo, conversa no modo
novo; com servidor antigo, continua no modo atual". Origem: item N1 de `harness/research/mcp-catalogo-2026-12-03.md`.

Revisão: a primeira versão desta spec desenhava a implementação do zero. A pergunta do dono ("isso não tem em uma nova
versão do Pi ou de uma extensão do Pi pronto?") levou à checagem do upstream. O upstream já tem o suporte, lançado no
`v1.8.0` em 2026-12-03 (seção 2). A spec passou a ser um port. O desenho próprio saiu, e os achados da revisão dele
viraram a lista de conferência da seção 6.

Revisão 2 (2026-12-03): o dono pediu a sincronização completa ("deixar 100% sincronizado com a versão atual no pi").
O port parcial das seções 5 e 9 deu lugar ao merge do upstream até a ponta de `main` (`b31a89194`: `v1.8.0` mais 61
commits não lançados), e o cliente dual-era chegou com ele (ADR-0033, opção d). Os números de atraso abaixo estavam
errados: o último upstream absorvido era `9c4652688` (sync #313), e faltavam 2220 commits até `v1.8.0`. A7 foi feito
no merge: `initialize` oferece `2025-11-25` e nunca aceita `2026-07-28`, e `NYCODE_MCP_PROTOCOL_VERSION=2026-07-28`
fala só a revisão sem estado. O plano da seção 5 fica como histórico.

## 1. Problema

O MCP 2026-07-28 trocou o modelo de conversa. Na era **legada** (2024-11-05 a 2025-11-25), o cliente abre com
`initialize`, o servidor guarda sessão e a versão é negociada uma vez. Na era **moderna**, que o upstream chama de
"stateless", não há handshake nem sessão: cada request leva versão, capacidades e identidade do cliente em `_meta`, e o
servidor responde a `server/discover`. A matriz oficial
(<https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning>) diz que um cliente só legado falha com
servidor só moderno: "legacy clients have no fall-forward mechanism".

O `@nycode/mcp` em `main` está num estado híbrido incorreto, criado pelo próprio Nycode:

- O PR #465 (commit `a34c16261`) trocou `LATEST_PROTOCOL_VERSION` para `"2026-07-28"`
  (`packages/mcp/src/protocol/types.ts:4`). O upstream manteve `"2025-11-25"`.
- `McpClient.connect` (`packages/mcp/src/client.ts:371-421`) continua mandando `initialize` com
  `protocolVersion: "2026-07-28"`. Pela spec, `initialize` não existe nessa revisão.
- `SUPPORTED_PROTOCOL_VERSIONS` aceita `"2026-07-28"` como resposta de `initialize`. Um servidor que responda assim
  fica marcado como 2026-07-28 e recebe semântica legada (sessão, GET, `ping`).
- O `StdioMcpServer` (`packages/mcp/src/server-stdio.ts:160-165`) negocia com as mesmas constantes. O
  `nycode mcp serve` aceita `2026-07-28` num `initialize`.
- A conformance roda só os modos legados (`packages/coding-agent/test/mcp-conformance/run.ts:27`).

Evidência local (2026-12-03): o Cisco mcp-scanner, um cliente moderno, foi recusado pelos servidores legados do gateway
local com `Unsupported protocol version: 2026-07-28` e `Server not initialized`.

## 2. O que já existe pronto (verificado em 2026-12-03)

| Origem | Suporte a 2026-07-28 | Uso para o Nycode |
|---|---|---|
| Upstream `earendil-works/pi`, `@earendil-works/pi-mcp` 1.8.0 e `pi-coding-agent` 1.8.0 (tag `v1.8.0`, 2026-12-03) | Completo no cliente: fallback, MRTR, headers HTTP, `subscriptions/listen`, `logLevel`, config `protocol` | **Escolhido.** É o pacote do qual o `@nycode/mcp` é fork (`docs/fork/2026-11-20-fork-do-pi.md`) |
| `@modelcontextprotocol/client` 2.4.0 (SDK oficial v2, Apache-2.0) | Tem `server/discover`, `subscriptions/listen` e MRTR | Trocaria o cliente próprio por outro, com zod, jose e eventsource. Custo alto |
| `pi-mcp-adapter` 7.0.1 (extensão do pi) | Parcial, via SDK oficial 2.3.1; sem `subscriptions/listen` | Não: extensão inteira com dependências pesadas |
| `@fitchmultz/pi-mcp-adapter` 8.0.72 | Parcial | Não: fork da anterior |
| `pi-mcp-extension` 1.16.8 | Não | Não |

Método: `npm pack` de cada pacote e grep por `server/discover`, `2026-07-28`, `subscriptions/listen` e
`inputResponses` no conteúdo publicado. O upstream também foi conferido pelo CHANGELOG e pelos commits via `gh api`.

### Commits do upstream envolvidos

Nenhum estava no Nycode antes desta sincronização: o último upstream absorvido era `9c4652688` (2026-11-22, sync #313).

| Commit | Data | Assunto | Tamanho |
|---|---|---|---|
| `981a5ee961` | 2026-11-28 | `feat(mcp): Mcp 2026 07 28 Support (#12652)`, Armin Ronacher, baseado no PR #12479 | +2399 −75, 23 arquivos |
| `57310f8ce8` | 2026-11-29 | `feat(mcp): hooks for MCP extensions on the stateless revision` | +189 −14, 7 arquivos |
| `9171697c0d` | 2026-12-01 | `feat(mcp,coding-agent): publish a JSON schema for mcp.json (#12706)` | opcional |
| `268d21d131` | 2026-12-01 | `fix(ai,mcp,p2): close browser connections left open when loopback servers close (#12744)` | fora do escopo |
| `c717e647d1` | 2026-11-23 | `fix(mcp): match responses that echo numeric request ids as strings (#12430)` | pré-requisito provável |
| `da7e26cc8b` | 2026-11-24 | `fix(mcp,ai,agent,coding-agent,tui): read large streamed lines and events in linear time (#12451)` | pré-requisito provável |

Os commits `356d346e48` e `d9ebb41259` (2026-11-28) são uma primeira versão e o revert dela. Ficam fora.

### Como o upstream resolve (CHANGELOGs do `v1.8.0`)

- `McpClient` **manda `initialize` primeiro**, e os servidores legados não veem mudança. Se o servidor recusa
  `initialize`, o cliente pergunta com `server/discover` na mesma conexão e passa a falar 2026-07-28. É o inverso do
  probe que a spec oficial recomenda para stdio (`server/discover` primeiro). Servidor legado não paga round trip a
  mais. O servidor só moderno paga um round trip, o do `initialize` recusado.
- `protocol: "2026-07-28"` no `mcp.json` fala só essa revisão, inclusive com servidor dual-era. O padrão é `"auto"`.
- Se `initialize` e `server/discover` falham, o erro é `McpInitializeRejectedError`. Um servidor stdio que sai, ou que
  recusa `server/discover` depois de recusar `initialize`, é iniciado mais uma vez.
- MRTR é atendido pelos handlers de request do cliente (`roots/list`, elicitação). Inclui os headers `Mcp-Method`,
  `Mcp-Name` e `Mcp-Param-*` (`protocol/http-headers.ts`), `McpClient.listen(filter)` e `logLevel` para os logs do
  servidor.
- Sem `ping` na revisão nova: `ping()` vira `server/discover`.
- `LATEST_PROTOCOL_VERSION` continua `"2025-11-25"`. A revisão nova é a constante `STATELESS_PROTOCOL_VERSION`, e
  `McpProtocolMode = "auto" | "2026-07-28"`.
- Pontos de extensão (`57310f8ce8`): `extensions` em `ClientCapabilities` e `ServerCapabilities`, e
  `onExtensionResult` para tipos de resultado de extensões.
- `coding-agent`: o runtime segue as mudanças de lista via `subscriptions/listen`, e a conformance ganha o modo
  2026-07-28 com baseline (`baseline.json` +516 linhas).

## 3. Objetivo e critérios de aceite

Trazer para o `@nycode/mcp` e o `coding-agent` o comportamento do upstream `v1.8.0`, o mais perto possível do texto
dele, e corrigir o híbrido que o Nycode criou.

| ID | Critério (observável) | Verificação |
|---|---|---|
| A1 | Servidor legado: a conexão é igual à de hoje. `initialize` oferece `2025-11-25` e não há request a mais. | testes do upstream portados para `packages/mcp/test/client.test.ts` |
| A2 | Servidor só moderno (recusa `initialize`), em stdio e HTTP: o cliente passa a `server/discover` e lista e chama tools com `_meta` 2026-07-28. | idem, e `streamable-http.test.ts` |
| A3 | `protocol: "2026-07-28"` no `mcp.json` fala só a revisão nova, inclusive com servidor dual-era. Valor inválido é recusado pela validação de config. | `config.test.ts` e `mcp-extension.test.ts` |
| A4 | Recusa de `initialize` seguida de falha em `server/discover` gera `McpInitializeRejectedError` com as duas causas. Um servidor stdio que saiu é iniciado uma vez mais. | `client.test.ts` |
| A5 | MRTR, headers HTTP (`Mcp-Method`, `Mcp-Name`, `Mcp-Param-*`) e `subscriptions/listen` se comportam como nos testes do upstream. | `client.test.ts`, `http-headers.test.ts`, `streamable-http.test.ts` portados |
| A6 | O runtime do `coding-agent` recebe `tools/list_changed` e `prompts/list_changed` de servidor moderno via `subscriptions/listen`. | `mcp-extension.test.ts` portado |
| A7 | Correção do híbrido: `LATEST_PROTOCOL_VERSION` volta a `"2025-11-25"`, `initialize` nunca oferece nem aceita `2026-07-28`, e o `StdioMcpServer` negocia só versões legadas. Teste de regressão escrito antes da correção, com o vermelho observado (TDD). | unit em `client.test.ts` e `server-stdio.test.ts` |
| A8 | `NYCODE_MCP_PROTOCOL_VERSION` continua valendo para a revisão legada. `2026-07-28` nessa env equivale a `protocol: "2026-07-28"`, e a precedência fica documentada no README do pacote. | unit |
| A9 | Conformance: modo `2026-07-28` em `run.ts` e `client.ts` da suíte, com a baseline do upstream ajustada ao Nycode. Cada falha aceita na baseline tem motivo no README. Os modos legados ficam sem regressão. | `npm run test:mcp-conformance` |
| A10 | Os consumidores (tasks, elicitação, `notifications/message`, catálogo em cache, `withClient` com retry) continuam funcionando nas duas eras. Os itens da seção 6 estão conferidos. | `./test.sh` e a lista da seção 6 preenchida |
| A11 | O que o Nycode mudou depois do fork no `client.ts` e no runtime (PRs #460, #465 e #483, entre outros) continua presente depois do port. | diff revisado por `code-reviewer` |

## 4. Fora do escopo

- ~~Sincronização completa com o upstream~~: entrou no escopo na revisão 2 (2220 commits até `v1.8.0`, mais 61).
- **`StdioMcpServer` dual-era** (`nycode mcp serve`): continua só legado. Aqui só sai a versão `2026-07-28` da
  negociação (A7).
- **Tasks na revisão nova**: seguem como o upstream deixar, sem trabalho extra.
- **OAuth de 2026-07-28** (`iss` RFC 9207 etc.): o upstream já trata em commits anteriores, que chegam com a
  sincronização.
- **Schema JSON do `mcp.json`** (`9171697c0d`): opcional. Só entra se o port da chave `protocol` depender dele.

## 5. Plano

Tipo de mudança: um **port fiel**, não uma sincronização. A política do fork (`migration/nycode-core/08`, seção 2.1)
proíbe cherry-pick e rebase na sincronização, porque o merge base não avança. Este port também não avança o merge base.
Por isso o código portado tem de ficar o mais perto possível do texto do upstream, já passado pelo pipeline de nomes
(`scripts/fork/`). Assim os hunks saem iguais e a próxima sincronização resolve sem conflito novo. Desvios do texto do
upstream ficam listados no PR, um por linha, com o motivo.

| Fatia | Conteúdo | Pronto quando |
|---|---|---|
| P0 | Gerar o diff dos commits `c717e647d1`, `da7e26cc8b`, `981a5ee961` e `57310f8ce8` com o pipeline de nomes (`@earendil-works/pi-*` para `@nycode/*`, `PI_` para `NYCODE_`). Medir os conflitos contra `ca986040f`. | lista de arquivos e hunks em conflito no registro da tarefa |
| P1 | Teste de regressão do híbrido (A7), vermelho em `main` | vermelho observado |
| P2 | Aplicar `packages/mcp` (`types.ts`, `client.ts`, `config.ts`, `index.ts`, `protocol/http-headers.ts`, `protocol/stateless.ts`, `transports/*`), com os testes do upstream | testes do pacote verdes; A1–A5 e A7 |
| P3 | Aplicar o `coding-agent`: o upstream mexe em `src/extensions/mcp/runtime.ts`, que no Nycode é `runtime/runtime.ts` (800 linhas, no limite), além de `core/mcp-servers.ts` e `docs/mcp.md` | A6 e A8, com o limite de 800 linhas respeitado |
| P4 | Conformance: `run.ts`, `client.ts` e `baseline.json` do upstream, regenerando a baseline | A9 |
| P5 | Conferência dos consumidores (seção 6) e docs: README e CHANGELOG `[Unreleased]` de `packages/mcp` e do `coding-agent`, e o estado desta spec | A10 e A11 |

Limites de estrutura: `packages/mcp/src` e `packages/mcp/src/client.ts` (983 linhas no upstream) são arquivos do
upstream. A regra de 800 linhas e 7 arquivos do repositório vale para os diretórios criados pelo Nycode, então o port
não divide esses arquivos. Dividir só aumentaria o conflito na sincronização. O `coding-agent/src/extensions/mcp/runtime/`
é estrutura do Nycode: o que não couber em `runtime.ts` vai para um arquivo novo nesse diretório.

Alternativa registrada: fazer agora a sincronização completa até a tag `v1.8.0` (merge `--no-ff`, seção 6 do `08`).
Ela traz isto e o resto: cross-spawn 7.1.2 com o GHSA-ghv9-86vm-4v8m, que pela regra de urgência pede sincronização
em até 2 dias úteis, e o fix de linhas grandes. O custo é muito maior: 1889 commits contra 23 arquivos. A escolha
autônoma é o port agora, com a sincronização registrada como pendência urgente para o dono (seção 9).

## 6. Lista de conferência no port

A revisão independente da primeira versão (`contract-migration-reviewer`, 2026-12-03) achou estes riscos. Cada item é
conferido contra o código do upstream. O item que o upstream já resolve fica marcado como tal. O que ele não resolve
vira teste e correção do Nycode, listados no PR.

1. Fallback e erros de auth: `401`, `403`, os erros de OAuth, `408`, `429`, `5xx`, rede e abort durante o
   `initialize` ou o `server/discover` não podem cair para a outra era nem esconder o `needs-auth` do runtime
   (`runtime.ts:154-159`).
2. Cancelamento no HTTP moderno: a spec manda fechar o stream SSE ("Closing the SSE response stream MUST be treated
   by the server as cancellation"), e não espera `notifications/cancelled`. O transporte passa um signal por request
   ao `fetch` (o upstream 1.2.0 já tem `send(signal)`; conferir).
3. Mocks de teste do Nycode que respondem `initialize` com `LATEST_PROTOCOL_VERSION` (18 arquivos em
   `packages/*/test` usam a constante) mudam de sentido quando ela volta a `2025-11-25`. Conferir cada um.
4. Catálogo em cache (`core/mcp/catalog-cache.ts`, `extensions/mcp/index.ts:652`): o upstream não guarda a era, e
   com `initialize` primeiro isso não faz falta. Não portar a "dica de era" da versão anterior desta spec.
5. Codificação de `Mcp-Name` e `Mcp-Param-*` (caracteres de controle, tab nas pontas, sentinela `=?base64?…?=`),
   validação de `x-mcp-header` (sem `number`, inteiro na faixa segura, nada através de `items`, `oneOf`, `$ref`) e
   novo `tools/list` em `-32020`. Conferir em `http-headers.ts` e nos testes.
6. MRTR: não mandar `requestState` nem `inputResponses` quando não vieram, recusar `InputRequiredResult` vazio,
   atender pedidos um de cada vez (a UI de elicitação é serial, `features/elicitation.ts:73-105`), definir o timeout
   enquanto espera o humano e o limite de rodadas.
7. `subscriptions/listen`: limite de reaberturas, parada em erro não recuperável, `acknowledged` correlacionado por
   `subscriptionId`, preservação das outras chaves de `_meta`, e listeners registrados antes da abertura
   (`runtime.ts:615-624` registra depois do `connect`).
8. Header `MCP-Protocol-Version` já no `server/discover`, e o reset de versão e era quando há fallback.
9. `-32020` e `-32021` sem fallback, e `-32022` com `data.supported` malformado.
10. `serverInfo` opcional no `server/discover`, contra o `InitializeResult.serverInfo` obrigatório (`types.ts:53-58`).
11. `McpTaskManager` (`features/tasks.ts:280-290`): um erro de `getTask` reagenda o polling para sempre. Um servidor que
    virou moderno não pode deixar task em polling infinito.
12. Retry do `withClient` (`runtime.ts:428-437` e `487-502`): reenvia `tools/call` com `readOnlyHint` ou
    `idempotentHint` quando a conexão cai. A política tem de bater com o que o upstream faz em stream quebrado.
13. Conformance: o `switch (scenario)` de `test/mcp-conformance/client.ts:40-60` precisa dos cenários novos. A
    versão da suíte que o upstream fixou é a referência (o Nycode fixa `0.2.0-alpha.11`; a `0.2.0-alpha.12` existe).
14. `notifications/message` recebida no SSE de um request moderno continua chegando ao `onNotification`
    (`runtime.ts:582`), agora com `logLevel`.
15. Desvio a decidir: na revisão nova, a spec manda refazer o request quando o stream de resposta cai ("MUST
    re-issue"). Refazer `tools/call` de uma tool que não é idempotente pode duplicar efeito. Registrar no PR o que o
    upstream faz, e se o Nycode mantém ou diverge.

## 7. Verificação (uma vez, no fim, regra do repositório)

- `npm run check` e `./test.sh`. Cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`, depois do commit).
- `npm run test:mcp-conformance`, com os modos legados e o 2026-07-28.
- E2E manual com o CLI: `nycode` contra (a) um servidor só moderno; (b) o gateway local legado (`127.0.0.1:6040`);
  (c) um remoto dual-era da configuração atual (context7). `/mcp` lista as tools nos três, e uma chamada funciona.
- `bench-pr`: a mudança é funcional (cliente das tools MCP do agente). Pela regra do dono de 2026-11-30, não vale
  waiver: roda a rodada.
- `code-reviewer` no diff, com foco em A11 e na seção 6.

## 8. Riscos

| Risco | Mitigação |
|---|---|
| O port diverge do texto do upstream e cria conflito na sincronização | Port fiel pelo pipeline de nomes; desvios listados no PR |
| Mudanças do Nycode no `client.ts` depois do fork somem | A11: diff revisado hunk a hunk |
| `runtime.ts` do `coding-agent` passa de 800 linhas | O que sobrar vai para arquivo novo em `runtime/` |
| Servidor só moderno paga um round trip a mais (`initialize` recusado) | Aceito: é o desenho do upstream; `protocol: "2026-07-28"` evita por servidor |
| Pré-requisitos não identificados entre a base do fork e `981a5ee961` | P0 mede os conflitos antes de aplicar; se a lista crescer, a sincronização completa passa na frente |

Rollback: reverter o PR. Para um servidor específico, `protocol` ausente mantém o `initialize` primeiro, que é o
comportamento de hoje com servidor legado.

## 9. Decisões e pendências

- D1: port fiel do upstream `v1.8.0`, em vez de implementação própria, do SDK oficial v2 ou de extensão de terceiros
  (seção 2).
- D2 (revisada): sincronização completa no mesmo PR, pedida pelo dono; o port parcial foi descartado.
- D3: `LATEST_PROTOCOL_VERSION` volta a `"2025-11-25"`, como no upstream. A revisão nova fica em
  `STATELESS_PROTOCOL_VERSION`.
- ~~Pendência para o dono~~: resolvida pela sincronização completa, que traz o cross-spawn 7.1.2 (GHSA-ghv9-86vm-4v8m).

## 10. Fontes (lidas em 2026-12-03)

- Upstream: `gh api repos/earendil-works/pi/commits/{981a5ee961,57310f8ce8}`; tag `v1.8.0` (`867444aa64`); CHANGELOG
  de `@earendil-works/pi-mcp` 1.8.0 e de `@earendil-works/pi-coding-agent` 1.8.0 (`npm pack`).
- PR #12479 (`gh api repos/earendil-works/pi/pulls/12479`): fechado sem merge; o código entrou pelo PR #12652.
- Spec MCP 2026-07-28: changelog, versioning, `server/discover`, stdio, Streamable HTTP, MRTR e subscriptions em
  <https://modelcontextprotocol.io/specification/2026-07-28/>.
- SDK oficial: `@modelcontextprotocol/client` 2.4.0 (`npm pack`).
- Política do fork: `docs/fork/2026-11-20-fork-do-pi.md`, `docs/migration/nycode-core/08-sincronizacao-upstream.md`.

Lacuna: o código dos commits do upstream ainda não foi lido linha a linha. Isso é a P0.
