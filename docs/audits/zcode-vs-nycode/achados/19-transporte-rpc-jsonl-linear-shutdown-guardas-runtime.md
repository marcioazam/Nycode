# Achado 19: Transporte RPC (`O(n)` JSONL, Shutdown com Timeout, `AbortSignal`), Guarda `estimateTokens` e `data:` URL MCP

- **Classe**: **A** (0 tokens extras; corrige complexidade quadratica, race conditions de ciclo de vida/RPC, crash de serializacao e decodificacao de imagem base64)
- **Prioridade**: **P1 (Alta dentro da Classe A)**

## Problema

Cinco defeitos concretos de transporte e memoria afetam o processo headless/RPC e utilitarios de sessao sem tocar o modelo:

1. `attachJsonlLineReader` (`packages/coding-agent/src/modes/rpc/jsonl.ts:29-41`) acumula `buffer += chunk` e re-escaneia do indice 0 a cada chunk recebido (`O(n^2)` em linhas grandes). No ZCode, o bug identico levou 95 MB de stdout a alocar **9,4 GB** em 30s (`zcodeStdioTransport.ts:207-211`).
2. `rpc-mode.ts:386-393` executa shutdown/dispose no EOF de `stdin` ou sinal sem faseamento com timeout independente: um handler travado impede limpeza de filhos; alem disso, `AgentSession.abort()` (`core/agent-session.ts:2260-2319,2659-2669`) nao impede que uma chamada `prompt()` ainda em `_preparePrompt` (`_runInputHandlers` / `checkAuth`) siga adiante apos o retorno precoce de `abort()`.
3. `RpcClient.stop()` (`modes/rpc/rpc-client.ts:145-167`) espera 1000 ms, chama `SIGKILL` e executa `this.pendingRequests.clear()` *sem rejeitar* as promises em aberto (caller fica pendurado para sempre) e `send()` (`rpc-client.ts:556-605`) nao aceita `AbortSignal`.
4. `estimateTokens` (`core/compaction/compaction.ts:327`) chama `JSON.stringify(block.arguments).length` direto; se `block.arguments` vier `undefined` em registro parcial, `.length` lanca `TypeError` em runtime.
5. `packages/mcp/src/protocol/content.ts:84` + `utils/tool-result-images.ts:42-50` passam `block.data` direto a `Buffer.from(block.data, "base64")`: se um servidor MCP devolver URL `data:image/png;base64,...`, `processImage` falha no header magico e o fallback devolve o payload corrompido intacto ao historico. Adicionalmente, `cli/setup.ts:8` silencia globalmente todo `process.emitWarning` sem filtrar avisos uteis vs conhecidos.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `packages/services/src/zcode-agent/zcodeStdioTransport.ts:203-247`, `packages/server/src/stdio-lifecycle.ts:25-119`, `apps/zcode-cli/packages/bootstrap/src/zcode-protocol/transport.ts:259-302`, `packages/services/src/zcode-agent/zcodeProtocolClient.ts:216-306`, `apps/zcode-cli/packages/core/src/mcp/image-normalization.ts:129-142` e `apps/zcode-cli/packages/cli/src/runtime-warnings.ts:21-95` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `consumeStdoutText` (`zcodeStdioTransport.ts:230-247`) busca `"\n"` apenas dentro do novo chunk, empilhando fatias em `stdoutPendingChunks: string[]` e fazendo `.join("")` somente ao fechar a linha (**`O(n)`**).
  2. `registerStdioProcessLifecycle` (`stdio-lifecycle.ts:48-96`) encadeia fases independentes com timeout (`rpc-stop` e `service-dispose`) para que o travamento da primeira nao impeca a limpeza da segunda.
  3. `ZCodeProtocolNdjsonConnection` (`bootstrap/.../transport.ts:259-302`) encadeia `lastQueuedMessageStarted` para comandos de cancelamento esperarem o registro do `AbortController` do prompt imediatamente anterior antes de executar o abort.
  4. `ZCodeProtocolClient.request` (`zcodeProtocolClient.ts:216-306`) suporta `AbortSignal` (antes e depois do envio), protege contra `unhandledRejection` e rejeita pendencias no `dispose()`.
  5. `base64PayloadFromMcpImageData` (`image-normalization.ts:129`) retira prefixo `data:...;base64,` antes de decodificar, e `interceptKnownRuntimeWarnings` (`runtime-warnings.ts:21-95`) filtra apenas avisos conhecidos preservando os desconhecidos.

```typescript
// ~/source/zcode-ref/packages/services/src/zcode-agent/zcodeStdioTransport.ts:230-246
private consumeStdoutText(text: string): void {
  let start = 0;
  let newlineIndex = text.indexOf("\n", start);
  while (newlineIndex >= 0) {
    this.stdoutPendingChunks.push(text.slice(start, newlineIndex));
    const frame = this.stdoutPendingChunks.join("");
    this.stdoutPendingChunks = [];
    start = newlineIndex + 1;
    this.handleStdoutFrame(frame);
    if (this.closed) return;
    newlineIndex = text.indexOf("\n", start);
  }
  if (start < text.length) this.stdoutPendingChunks.push(text.slice(start));
}
```

## Como o Nycode faz hoje (`~/source/nycode-audit-zcode`)

- `packages/coding-agent/src/modes/rpc/jsonl.ts:29-41`: concatena `buffer += chunk` e busca `"\n"` no buffer completo.
- `packages/coding-agent/src/modes/rpc/rpc-mode.ts:376-465` e `core/agent-session.ts:2260-2319,2659-2669`: `abort()` nao cancela `_preparePrompt` em andamento (o retorno apos `await _runInputHandlers` ou `checkAuth` nao verifica aborto), e `shutdown` nao tem prazo maximo de `dispose`.
- `packages/coding-agent/src/modes/rpc/rpc-client.ts:145-167,556-605`: `stop()` limpa `pendingRequests` sem rejeitar e `send()` ignora `AbortSignal`.
- `core/compaction/compaction.ts:327`: `JSON.stringify(block.arguments).length` sem fallback `?? "{}"`.
- `packages/mcp/src/protocol/content.ts:84` e `utils/tool-result-images.ts:42-52`: nao retiram prefixo `data:*;base64,`. `cli/setup.ts:8` descarta qualquer `process.emitWarning`.

## Diferenca concreta

- **Necessario**:
  1. Reescrever `attachJsonlLineReader` (`jsonl.ts:21-49`) com lista de chunks pendentes e scan exclusivo do chunk novo (`O(n)`).
  2. Adicionar `AbortController` / epoch de preflight em `_preparePrompt` (`agent-session.ts:2260-2319`) abortavel por `abort()`, e timeout maximo de cleanup no `shutdown` de `rpc-mode.ts`.
  3. Rejeitar `pendingRequests` em `RpcClient.stop()` com erro explícito e aceitar `AbortSignal` opcional.
  4. Proteger `JSON.stringify(block.arguments ?? {})` em `compaction.ts:327` e remover prefixo `data:image/*;base64,` em `content.ts` / `tool-result-images.ts`.

## Beneficio esperado

- Evita travamento de CPU/RAM em mensagens RPC multi-megabyte, deadlocks de callers apos `RpcClient.stop()` e falhas em cascata por `abort` durante preflight ou `data:` URLs de servidores MCP.

## Custo

- **Tokens/turno**: **0** (`o200k_base`).
- **Latencia**: reduz significativamente CPU/GC em JSONL grande; zero overhead nos demais casos.
- **Manutencao**: muito baixa (<80 linhas no total entre `jsonl.ts`, `rpc-client.ts`, `agent-session.ts`, `compaction.ts` e `tool-result-images.ts`).

## Riscos e armadilhas

- Em `_preparePrompt`, se uma extensao estiver rodando handler asincrono sem `signal`, checar `this._prepareAbortController?.signal.aborted` imediatamente apos cada `await` antes de prosseguir ao `_startRun`.
- Ao aceitar `data:...;base64,`, validar tipo MIME antes de sobrescrever `block.mimeType` se necessario.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Correcoes independentes no `nycode`.

## Proposta de desenho no Nycode

- `packages/coding-agent/src/modes/rpc/jsonl.ts:21-49`: buffer em `string[]` com scan linear por chunk.
- `packages/coding-agent/src/core/agent-session.ts:2260-2320,2659-2669`: rastrear `_preflightAbortController` na sessao e aborta-lo em `abort()`.
- `packages/coding-agent/src/modes/rpc/rpc-client.ts:145-167,556-605`: chamar `rejectPendingRequests(new Error("RPC client stopped"))` antes de `clear()` e aceitar `signal?: AbortSignal`.
- `packages/coding-agent/src/core/compaction/compaction.ts:327` e `utils/tool-result-images.ts:42`: guard `?? {}` e strip `data:[^;]+;base64,`.

## Testes previstos

- Benchmark/teste unitario em `jsonl` com linha de 10 MB dividida em chunks de 64 KB garantindo tempo linear (<50 ms) e igualdade byte-a-byte.
- Teste `RpcClient.stop()` com requisicao em voo -> Promise rejeita em vez de ficar pendente.
- Teste `AgentSession.abort()` disparado enquanto input hook aguarda Promise -> `prompt()` nao inicia chamada ao modelo.
- Teste em `tool-result-images.ts` recebendo `data:image/png;base64,...` garantindo decodificacao e redimensionamento validos.

## Plano de eval

- **Classe A — verificacao deterministica offline**: 100% testado via Vitest e `node:test`, zero chamada a LLM.

## Criterios de aceite e rollback

- **Aceite**: todos os 4 testes de regressao verdes e `npm run check` sem erros.
- **Rollback**: reverter os arquivos pontuais sem impacto de protocolo no fio.
