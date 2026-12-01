# 16. MCP: sonda antes de declarar queda, dado estruturado ao modelo e tool de autenticação

- Classe: **A** (item 1), **B** (itens 2 e 3) · Prioridade: P2 · Tamanho: P-M · Candidatos: KD12, KD10, KD11
- Área: [18. MCP](../comparacoes/18-mcp.md)

## O que o Kimi Code faz

1. Estado `probing`: em evidência fraca de queda, sonda `ping` antes de reconectar
   (`packages/agent-core-v2/src/mcpCore/connection-manager.ts:39`, `:176`).
2. `structuredContent` e `_meta` de fornecedor em `<mcp-result-extras>`, omitindo o estruturado quando duplica o texto
   (`packages/agent-core-v2/src/agent/mcp/output.ts:208`).
3. Servidor que exige login vira a tool `mcp__<srv>__authenticate` que o modelo chama
   (`packages/agent-core-v2/src/agent/mcp/tools/auth.ts:24`, `:51`).

## Como o nycode faz

Reconexão preguiçosa na próxima chamada, fechando ociosos após 30 s
(`packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:91`); resultado ao modelo descarta `_meta` e só usa o
estruturado quando `content` está vazio (`packages/coding-agent/src/extensions/mcp/tools.ts:101-105`,
`packages/mcp/src/model-content.ts`); login pelo usuário (`runtime.ts:130`).

## Benefício

1. Menos falhas transitórias devolvidas ao modelo (zero tokens).
2. Servidores que põem o dado útil só no estruturado passam a ser úteis; custo de tokens igual ao tamanho do dado.
3. Sessões longas não param esperando o usuário rodar `/mcp login`.

## Custo e riscos

Item 2 aumenta tokens quando o servidor manda estruturado e texto diferentes; item 3 dá ao modelo o gatilho de um fluxo
OAuth: exigir confirmação do usuário antes de abrir o navegador.

## Spec de execução

1. `runtime.ts`: em erro de transporte numa chamada, `ping` com timeout de 5 s; se responde, refazer a chamada uma vez.
2. `tools.ts`: anexar o JSON estruturado ao resultado quando não estiver contido no texto, com teto de 20 KiB (mesmo
   `MCP_OUTPUT_MAX_BYTES`).
3. `index.ts`: servidor em `needs-auth` expõe tool sintética de autenticação que pede confirmação na UI e não existe em `-p`.
4. Eval para itens 2 e 3: suíte de tarefas com MCP em `packages/evals`, baseline × candidato, tokens e acerto.

## Aceite

Item 1: teste com servidor que derruba a conexão uma vez. Itens 2 e 3: eval sem queda de acerto e custo dentro de +5%.

## Rollback

Reverter por item.
