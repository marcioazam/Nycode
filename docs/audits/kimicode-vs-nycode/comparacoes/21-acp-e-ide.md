# 21. ACP e integração com IDE: Kimi Code x nycode

Escopo: Agent Client Protocol (ACP) e uso do agente a partir de editores como Zed e JetBrains.

## Kimi Code

1. Servidor ACP v1 (`packages/acp-server/src/version.ts:7`, entrada `runAcpServer` em `packages/acp-server/src/start.ts:132`,
   sessão `AcpSession` em `session.ts:132`): anuncia carregar, retomar, listar, fechar, apagar e bifurcar sessão
   (`src/server.ts:136-151`).
2. Modos ACP juntam plano e permissão: `default`, `plan`, `auto`, `yolo` (`src/modes.ts:4-25`).
3. Com a capacidade `fs` do cliente, leitura e escrita de texto passam pelos buffers do editor, inclusive não salvos
   (`src/acp-fs/acpFsService.ts:46`).
4. Pergunta ao usuário vira formulário (elicitation) quando o cliente suporta; senão degrada para `request_permission` com a
   primeira pergunta (`src/interaction-bridge.ts:156`); falha de RPC numa aprovação vira rejeição (`:91`).
5. Paridade KAP × ACP verificada por ledger de cenários (`test/kap-parity.test.ts`); desde a 2.3.2, swarm não roda em ACP.
6. Extensão VS Code própria (`apps/vscode`, fora de escopo pela decisão 1 do STATUS).

## nycode

1. Sem ACP. O controle externo é o modo RPC JSONL por stdio
   (`packages/coding-agent/src/modes/rpc/rpc-mode.ts:55`, tipos em `rpc-types.ts:22-26` e seguintes) e o cliente
   `RpcClient` (`rpc-client.ts:56`).
2. Integração com editor fica com o LSP do agente (`extensions/lsp`) e com o terminal.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Protocolo para IDE | ACP v1 padrão | RPC próprio | Kimi: Zed e JetBrains falam ACP sem adaptador |
| Buffers não salvos | lidos pelo editor | só disco | Kimi dentro do editor |
| Custo de manutenção | pacote inteiro (47 arquivos) e ledger de paridade | nenhum | nycode |

## Candidatos a achado

1. **KD14. Servidor ACP sobre o `AgentSession`** (C nesta auditoria): ganho de alcance de produto, não de custo ou de
   acerto do harness; exige pacote novo, mapeamento de modos e testes de paridade. Registrado para decisão de produto do
   dono, fora do backlog de harness.

## Veredito

O ACP é a maior diferença de alcance do Kimi, mas não melhora custo nem assertividade do agente; fica fora do backlog.
