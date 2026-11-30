# Achado 17: Controlador de encerramento delimitado por timeout e segundo sinal

## O que o `dsh` faz

Em `apps/cli/src/process-shutdown.ts:4-77`, o `dsh` centraliza o desligamento do processo em `createProcessShutdown`, com limite explícito `PROCESS_SHUTDOWN_TIMEOUT_MS = 5_000`. O controlador coalesce chamadas simultâneas de `shutdown(code)`, inicia um timer delimitado aguardando `dispose()`, e aciona `forceExit(exitCode)` se o timer expirar, se `dispose()` lançar exceção ou se `interrupt(code)` for chamado uma segunda vez pelo usuário/gerenciador de processo:

```ts
// apps/cli/src/process-shutdown.ts:4,23-77
export const PROCESS_SHUTDOWN_TIMEOUT_MS = 5_000

export function createProcessShutdown(
  dispose: () => Promise<void>,
  forceExit: (code: number) => void = code => process.exit(code),
  complete: (code: number) => void = code => { process.exitCode = code },
  timeoutMs = PROCESS_SHUTDOWN_TIMEOUT_MS,
): ProcessShutdownController {
  // ... coalescência + timer com forceExit(exitCode) ...
  const interrupt = (code: number): void => {
    if (forceOnInterrupt) {
      finish(true)
      return
    }
    forceOnInterrupt = true
    shutdown(code)
  }
```

## Como o `nycode` faz hoje

Cada modo do `nycode` implementa seus próprios handlers de sinal, com duas lacunas observadas diretamente:

1. No modo interativo (`packages/coding-agent/src/modes/interactive/mode-actions/lifecycle.ts:47-50,151-167`), `registerSignalHandlers` chama `this.shutdown(...)` em `SIGTERM` e `SIGHUP`, mas `shutdown()` inicia com `if (this.isShuttingDown) return` (`lifecycle.ts:48`). Se `runtimeHost.dispose()` travar (por exemplo, em um hook de extensão ou flush pendente), um segundo `SIGTERM`/`SIGHUP` é ignorado silenciosamente e não há timer limite de graça.
2. Em `packages/coding-agent/src/modes/print-mode.ts:55-71` e `packages/coding-agent/src/modes/rpc/rpc-mode.ts:376-395,732-747`, um segundo sinal força `process.exit(exitCode)`, porém o primeiro sinal aguarda `runtimeHost.dispose()` indefinidamente sem timeout máximo caso apenas um `SIGTERM` seja enviado.

## Diferença concreta

1. **Coalescência + timeout finito**: `dsh` impõe limite máximo de `5.000 ms` antes de forçar saída limpa; `nycode` não tem timeout em `print-mode`, `rpc-mode` nem `interactive`.
2. **Segundo sinal em modo interativo**: `dsh` escala imediatamente no segundo `interrupt(code)`; `InteractiveMode.shutdown` descarta o segundo sinal em `lifecycle.ts:48`.
3. **Escopo estrito**: toda a camada de perfis Cordis e gerenciamento `pnpm` em `apps/cli` (`args.ts`, `profile-boot.ts`, `plugin.ts`) permanece **rejeitada** ([16](16-arquitetura-cordis-vs-extensoes.md) e [rejeitados.md#c11](../rejeitados.md#c11-auto-modificação-de-runtime-plugin_manager-e-cordis--runner)).

## Classificação

**Classe A** — Infraestrutura pura de ciclo de vida na saída do processo; `0` tokens e `0` alteração no loop, ferramentas ou prompts do modelo.

## Benefício esperado

- Elimina processos zumbis ou travados em encerramento por extensão/transporte pendurado após `SIGTERM`/`SIGHUP`.
- Corrige o bug do modo interativo em que o segundo sinal de término era ignorado durante `isShuttingDown`.
- Remove duplicação da máquina de sinais entre `interactive`, `print-mode` e `rpc-mode`.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: zero no caminho feliz; teto determinístico de `5.000 ms` no pior caso de encerramento travado.
- **Manutenção**: baixíssima (~60 linhas em módulo único zero-dependência).

## Riscos e modos de falha

- Timeout curto demais pode interromper flush legítimo de MCP/OAuth lento se o limite for baixo demais; `5_000 ms` (e kill final de `killTrackedDetachedChildren()`) mitiga esse risco mantendo compatibilidade com managers POSIX.
- Em `rpc-mode.ts:389-391`, um único `SIGTERM` seguido de EOF em `stdin` não deve disparar `interrupt()` duplo no canal de stdin; apenas sinais POSIX acionam o escalonamento.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Padrão simples reescrito nativamente em TypeScript erasable no `nycode`.

## Proposta para o `nycode`

1. Criar `packages/coding-agent/src/core/process-shutdown.ts` (< 80 linhas, TypeScript erasable) exportando `PROCESS_SHUTDOWN_TIMEOUT_MS = 5_000` e `createProcessShutdown(dispose, forceExit, complete, timeoutMs)`.
2. Integrar em `packages/coding-agent/src/modes/interactive/mode-actions/lifecycle.ts:47-93,151-167`, preservando `killTrackedDetachedChildren()`, `drainInput`, `flushStdout` e garantindo escalonamento imediato no segundo sinal sem retornar cedo em `isShuttingDown`.
3. Integrar em `packages/coding-agent/src/modes/print-mode.ts:46-71` e `packages/coding-agent/src/modes/rpc/rpc-mode.ts:376-395,732-747` mantendo a contagem de sinais para `SIGTERM`/`SIGHUP` e limite de graça sobre `runtimeHost.dispose()`.

## Testes necessários

- Testes unitários em `packages/coding-agent/test/process-shutdown.test.ts` (com `vi.useFakeTimers()`) cobrindo: coalescência de `shutdown()`, expiração em `5_000 ms`, falha síncrona/assíncrona em `dispose()` e escalonamento no segundo `interrupt()`.
- Regressão em `InteractiveMode` (`lifecycle.ts`) simulando `runtimeHost.dispose()` pendente e dois `SIGTERM` consecutivos.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e suítes unitárias em `packages/coding-agent`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` verde; testes unitários novos >= 80% cobertura no diff; nenhum regressão de saída em `print-mode`, `rpc-mode` e `interactive`.
- **Rollback**: remover `core/process-shutdown.ts` e restaurar os handlers originais nos 3 arquivos de modo.

## Prioridade

**Alta (Classe A)** — Correção direta de travamento e duplo sinal em encerramento, esforço mínimo.
