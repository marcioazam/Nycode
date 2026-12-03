# 18. MCP: Kimi Code x Nycode

Escopo: configuração, conexão, autenticação, nomes e conversão de resultados de servidores MCP.

## Kimi Code

1. `McpConnectionManager` (`packages/agent-core-v2/src/mcpCore/connection-manager.ts:176`) com estado `probing` (`:39`):
   separa evidência forte (processo stdio saiu, 401) de fraca (stream SSE caiu), sonda `ping` antes de declarar queda e
   reconecta em segundo plano com backoff e jitter; mantém SSE legado (`client-sse.ts`), stdio e streamable HTTP.
2. Servidor que exige login vira uma tool sintética `mcp__<srv>__authenticate` que o próprio modelo chama
   (`packages/agent-core-v2/src/agent/mcp/tools/auth.ts:24`, `:51`); após o login, as tools reais substituem a sintética
   (`:119-120`). Tools removidas viram tombstone mantendo o schema para não quebrar o cache.
3. Resultado: `structuredContent` e `_meta` de fornecedor vão em `<mcp-result-extras>` (`agent/mcp/output.ts:208`),
   omitindo `structuredContent` quando duplica o texto; teto de 10 MB por parte binária.
4. Configuração em três camadas (usuário, `<gitRoot>/.mcp.json`, `<cwd>/.kimi-code/mcp.json`), projeto só com trust;
   valores de `env` e `headers` redigidos em visões só leitura; colisão de nomes detectada e reportada
   (`agent/mcp/mcpService.ts:276`, `:441`). Desde a 2.8.0, criar ou retomar sessão espera as conexões iniciais
   (CHANGELOG 2.8.0).

## Nycode

1. Cliente `McpClient` (`packages/mcp/src/client.ts`) e runtime da extensão
   (`packages/coding-agent/src/extensions/mcp/runtime/runtime.ts`): fecha servidores ociosos após 30 s
   (`UNUSED_CLOSE_MS`, `:91`) e reconecta preguiçosamente na próxima chamada.
2. SSE legado recusado na configuração (`packages/mcp/src/config.ts:126-127`).
3. Login por `/mcp login` ou CLI; o modelo recebe a mensagem `signInRequiredMessage` (`runtime.ts:130`) mandando o usuário
   agir.
4. Resultado para o modelo descarta `_meta`; codemode recebe o `CallToolResult` com `structuredContent`
   (`packages/coding-agent/src/extensions/mcp/tools.ts:7-9`, `:101-105`).
5. Nome `mcp__<server>__<tool>` saneado e desambiguado só em colisão (`packages/mcp/src/naming.ts:18-24`). O #460 trouxe
   limite de schema, bloqueio de redirecionamento entre origens e higiene de catálogo (codex achados 19 e 32).

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Login pelo modelo | tool `authenticate` | usuário roda `/mcp login` | Kimi em sessões longas; Nycode evita que o modelo dispare OAuth sozinho |
| Queda de conexão | sonda + backoff em segundo plano | reconexão na próxima chamada | Kimi em servidores instáveis; Nycode economiza processos ociosos |
| SSE legado | suportado | recusado | Kimi em compatibilidade; o transporte está depreciado na especificação |
| `_meta` e `structuredContent` | em `<mcp-result-extras>` | descartados para o modelo | Kimi quando o servidor põe dado útil só no estruturado |
| Redação de segredos na config | sim | não verificado | Kimi |
| Espera das conexões iniciais | sim | preguiçoso | depende: o Nycode abre conexão sob demanda |

## Candidatos a achado

1. **KD10. `structuredContent` quando o texto não o contém** (B): incluir o JSON estruturado no resultado para o modelo
   quando ele não estiver duplicado no texto. Custo: P (`extensions/mcp/tools.ts`). Novo; muda o que o modelo vê.
2. **KD11. Tool sintética de autenticação MCP** (B): expor `mcp__<srv>__authenticate` que abre o fluxo OAuth com
   confirmação do usuário. Custo: M (`extensions/mcp/index.ts`, `runtime.ts`). Novo.
3. **KD12. Sonda `ping` antes de declarar queda** (A): numa falha de transporte, `ping` e uma nova tentativa antes de
   devolver erro. Custo: P (`runtime.ts`). Novo.
4. **KD13. SSE legado** (C): transporte depreciado; recusar é escolha deliberada do Nycode.

## Veredito

Equivalentes; o Kimi é mais resiliente e expõe mais do resultado, o Nycode é mais enxuto em processos e segurança de
OAuth.
