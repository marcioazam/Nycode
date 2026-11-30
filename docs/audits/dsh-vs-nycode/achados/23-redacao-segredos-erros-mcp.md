# Achado 23: Redação de segredos resolvidos em erros de transporte e resultado MCP

## O que o `dsh` faz

Em `packages/mcp/mcp-client/src/tools.ts:95-250`, toda falha capturada pela ponte MCP (erros de conexão/transporte ou respostas `McpToolError` vindas do servidor remoto) passa por `opts.redact(text)` (`tools.ts:174,203,211`) usando os segredos configurados/resolvidos daquele servidor antes de propagar a string de erro para UI, logs ou retorno de tool ao modelo.

## Como o `nycode` faz hoje

Embora `@nycode/mcp` e `extensions/mcp` superem o `dsh` na descoberta via `codemode`/`tool_search` BM25 e truncamento com spill em disco (ver [rejeitados.md#c05](../rejeitados.md#c05-mcp-eager-por-padrão-e-load_tools-por-servidor)), valores secretos resolvidos a partir de `${VAR}` ou `!cmd` (`headers` HTTP, `env` de processo stdio, `oauth.clientSecret` em `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:236-252` e tokens OAuth ativos) não passam por redação quando um servidor ou transporte os reflete em:

1. `describeHttpFailure(status, body)` (`packages/mcp/src/transports/streamable-http.ts:235-239`), que inclui o corpo bruto da resposta HTTP na mensagem de erro.
2. `this.stderrTail` em `connectFailed` e `handleClientClose` (`packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:421,438-457`).
3. `convertMcpResult` quando `result.isError === true` (`packages/coding-agent/src/extensions/mcp/tools.ts:85-107`), retornando o texto ao modelo e à sessão.

## Diferença concreta

1. **Redação automática por servidor**: `dsh` registra e aplica redatores dos valores resolvidos do próprio servidor sobre `McpToolError` e diagnósticos; `nycode` redige credenciais em relatórios `/bug` (`bug-report.ts`), mas não na fronteira de erros HTTP/`stderr`/tool `isError` do cliente MCP.
2. **Arquitetura preservada**: rejeitamos o wrapper sobre `@modelcontextprotocol/client` e o loader `load_tools` por servidor do `dsh`, portando apenas a função pura de redação sobre a pilha própria `@nycode/mcp`.

## Classificação

**Classe A** — Apenas sanitização defensiva de strings de erro/stderr/HTTP; `0` tokens e `0` alteração no fluxo nominal de chamadas MCP bem-sucedidas.

## Benefício esperado

- Impede vazamento de `Authorization`, `x-api-key`, `oauth.clientSecret` e variáveis `env` resolvidas para o histórico JSONL da sessão, UI `/mcp` e janela de contexto do modelo caso um servidor MCP mal configurado ou defeituoso faça echo do cabeçalho/env no erro.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: desprezível (`replaceAll` apenas em caminhos de erro ou resultado `isError`).
- **Manutenção**: baixíssima (~40 linhas em função pura compartilhada sem dependências).

## Riscos e modos de falha

- Falsos positivos se um segredo trivial muito curto (`"a"`, `"1"`, `"true"`) for adicionado à lista de redação e corromper JSONs de erro legítimos: exigir tamanho mínimo (`length >= 6`, ordenando do maior para o menor antes da substituição + incluindo variante `encodeURIComponent(secret)`).

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática local sem dependências.

## Proposta para o `nycode`

1. Criar helper `collectServerSecrets` / `redactMcpText(text, secrets)` em `packages/coding-agent/src/extensions/mcp/` coletando valores não triviais (`length >= 6`) resolvidos de `headers`, `env`, `oauth.clientSecret` e token Bearer atual (ordenados por tamanho decrescente + `encodeURIComponent`), substituindo ocorrências por `[redacted]`.
2. Aplicar na camada `McpServerConnection` (`packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:295-320,420-469`) sobre `error.message`, `stderrTail` e `this.error` (inclusive via hook de sanitização no `StreamableHttpTransport` para `describeHttpFailure` em `packages/mcp/src/transports/streamable-http.ts:235-239`).
3. Aplicar em `convertMcpResult` (`packages/coding-agent/src/extensions/mcp/tools.ts:85-107`) quando `result.isError` ou em erros capturados pelo wrapper de execução antes de retornar ao agente.

## Testes necessários

- Testes Vitest offline em `packages/coding-agent/test/`:
  - servidor HTTP fixture ecoando o valor de `Authorization` e `encodeURIComponent(clientSecret)` em resposta `403` e em `isError: true`: confirmar substituição integral por `[redacted]` em `connection.error` e no retorno da tool;
  - servidor stdio imprimindo o valor de `env` secreto em `stderr` antes de cair com exit 1: confirmar ausência do segredo em `connection.error` e `/mcp`;
  - confirmar invariância quando `secrets` está vazio ou valor < 6 chars.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e suítes MCP em `packages/mcp` e `packages/coding-agent`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e testes MCP verdes; cobertura >= 80% no diff.
- **Rollback**: remover o redator de `runtime.ts`, `tools.ts` e `streamable-http.ts`.

## Prioridade

**Alta (Classe A)** — Fecha vetor claro de exposição de credenciais no contexto/logs do agente.
