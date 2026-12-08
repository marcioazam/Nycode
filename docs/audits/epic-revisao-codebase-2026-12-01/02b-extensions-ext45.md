# Relatório de revisão: célula EXT45 (`modes/rpc/**`, `modes/acp/**`, `modes/*`)

- **Célula**: `EXT45` (prefixo `U02-EXT45`)
- **Estado**: concluída pelo orquestrador em 2026-12-05 por varredura dirigida (as lanes de Gemini estavam sem cota)
- **Escopo**: `packages/coding-agent/src/modes/{rpc,acp}/**` e os arquivos diretos de `src/modes` (43 arquivos, 9.263 linhas com os testes)

## Achados

| ID | Sev. | Arquivo | Achado | Estado |
| --- | --- | --- | --- | --- |
| U02-EXT45-001 | baixa | `rpc/server/extension-ui-bridge.ts:211` | `custom()` devolve `undefined as never`: o chamador de `ctx.ui.custom<T>()` recebe `undefined` tipado como `T` no modo RPC | corrigido: `ExtensionUIContext.custom` declarado `Promise<T \| undefined>` (`core/extensions/types/ui-context.ts:141-162`); RPC e `no-op-ui` devolvem `undefined` sem cast; chamadores ajustados para cancelamento/indisponibilidade; teste "resolves custom UI as unavailable without sending a request" |

## Superfícies verificadas

- Entrada do RPC (`rpc/rpc-mode.ts`): JSON inválido e valor que não é objeto viram `rpcError`; o erro de um handler é capturado e respondido; uma linha tem teto de 128 Mi caracteres (`frame-limit.ts`), e a saída tem teto opcional (`set_frame_limit`).
- O par do RPC e do ACP é o processo que controla o agente por stdio (já pode mandar qualquer prompt): o risco é queda por entrada malformada, não escalada.
- Permissão do ACP (`acp/acp-permissions.ts:42`): falha fechado, só `outcome: "selected"` com `optionId: "allow-once"` aprova; o aborto da chamada nega.

## Tipagem estrita (ADR-0037)

Nenhum `any` nem `!`; o `as never` de U02-EXT45-001 foi removido na lane de fechamento.

## O que não foi feito e por quê

- Leitura integral dos 43 arquivos (cliente RPC, `rpc-control.ts`, `print-mode.ts`, `structured-output.ts`): só a varredura dirigida acima.
- Nada rodado: sem mudança de código.
