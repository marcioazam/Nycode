# Inventário `dsh`: `packages-acp`

Total: **19** arquivos (5387 linhas; `codigo`: 7, `teste`: 12, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/acp/acp/src/codec.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-types.ts` | [35L] Função turnEndToStopReason (L14-35) traduz TurnEndReason do harness para StopReason do protocolo ACP. |
| `packages/acp/acp/src/content.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [237L] Valida suporte a imagem em supportsAcpImagePrompts (L89-104), admite prompts em admitAcpPrompt (L123-204) e converte saídas em assistantBlockToAcp (L214-237). |
| `packages/acp/acp/src/index.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [529L] Plugin apply (L96-438) expõe o servidor JSON-RPC ACP sobre stdio/stream com cursor em listSessions (L294-332), aprovações e quiesce (L395-424). |
| `packages/acp/acp/src/mcp.ts` | codigo | `packages/mcp/src/config.ts` | [143L] Função mountAcpMcpServers (L26-33) valida e monta servidores MCP stdio/HTTP via resolveMcpConfigs (L36-74) no escopo do agente. |
| `packages/acp/acp/src/model-control.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [195L] Classe AcpModelControl (L37-191) serializa opções e mutações de modelo e reasoningEffort por sessão via options (L50-52) e set (L61-92). |
| `packages/acp/acp/src/session.ts` | codigo | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [536L] Classe AcpSession (L93-536) gerencia ciclo de vida do agente, fila de prompt única, eventos ordenados e close (L418-457) quiescente. |
| `packages/acp/acp/src/updates.ts` | codigo | `packages/coding-agent/src/modes/json-event.ts` | [111L] Projeta eventos duráveis para ACP via assistantUpdates (L16-45), toolCallUpdate (L52-61), toolResultUpdate (L69-85) e usageUpdate (L88-102). |
| `packages/acp/acp/tests/approval.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [94L] Testes da política de permissão one-shot no ACP. |
| `packages/acp/acp/tests/bridge.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [1056L] Testes de integração de sessões, cursor, modelos e MCP. |
| `packages/acp/acp/tests/codec.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [16L] Testes de mapeamento de TurnEndReason para StopReason. |
| `packages/acp/acp/tests/content.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [234L] Testes de validação de imagens e blocos ACP. |
| `packages/acp/acp/tests/dispose.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` | [278L] Testes de drenagem de subagentes e descarte ACP. |
| `packages/acp/acp/tests/edges.spec.ts` | teste | `packages/coding-agent/src/modes/json-event.ts` | [162L] Testes de ordenação de updates e fronteira de erros. |
| `packages/acp/acp/tests/harness.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [311L] Harness MockAdapter e ndJsonStream para bridge ACP (L34-311). |
| `packages/acp/acp/tests/mcp.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [116L] Testes de mountAcpMcpServers, hash, validação e \_\_proto\_\_ (L18-115). |
| `packages/acp/acp/tests/model-control.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [149L] Testes de AcpModelControl, catálogo, effort e restauração (L12-148). |
| `packages/acp/acp/tests/multi-session.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [96L] Testes de sessões ACP concorrentes, lock e cancelamento (L26-95). |
| `packages/acp/acp/tests/turns.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [995L] Testes de turnos ACP, imagens, cancelamento e waitForTreeWork (L40-994). |
| `packages/acp/acp/tests/updates.spec.ts` | teste | `packages/coding-agent/src/modes/rpc/` | [94L] Testes de assistantUpdates, usage e toolCallUpdate ACP (L9-93). |
