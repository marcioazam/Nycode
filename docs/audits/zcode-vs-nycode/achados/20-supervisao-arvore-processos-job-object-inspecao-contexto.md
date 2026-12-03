# Achado 20: Supervisao Atomica de Processos (Windows `CREATE_SUSPENDED` Job / POSIX `startTime`) e `/context` Granular

- **Classe**: **A** (0 tokens no modelo; atua apenas na supervisao SO de processos filhos e na exibicao local ao usuario em `/context`)
- **Prioridade**: **P2 (Media dentro da Classe A)**

## Problema

Dois componentes puramente locais do host sofrem lacunas operacionais herdadas:

1. **Supervisao de arvore de processos**:
   - No daemon Windows (`packages/env/daemon/src/sys/windows.rs:754-782`), o proprio comentario do `nycode` registra a lacuna: o processo filho e criado rodando e somente depois anexado via `AssignProcessToJobObject` (`// Starting it suspended would close that gap`). Filhos spawnados nesse intervalo escapam do Job. Alem disso, no Node (`extensions/_shared/shell/process-tree.ts:12-47`), `killProcessTree` envia sinais por PID numerico puro, sem conferir identidade/horario de inicio (`startTime`) no force-kill apos delay caso o SO recicle o PID.
2. **Inspecao de contexto (`/context`)**:
   - `formatContextUsage` (`extensions/context-usage/index.ts:19-48`) mostra apenas `Used`, `Window` e `Free` a partir do ultimo `usage` do provider (e exibe estado vazio ate a primeira resposta ou logo apos compactacao), sem detalhar quanto do prefixo pertence ao system prompt, schemas de tools, servidores MCP, skills e mensagens — informacao puramente calculada localmente para diagnostico de engenharia.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `scripts/windows-runtime-host/main.cpp:83-175`, `packages/services/src/process/processTreeTerminator.ts:280-375` e `apps/zcode-cli/packages/core/src/runtime/context-composition/classifier.ts:104-184` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `windows-runtime-host/main.cpp:89-142`: cria `JobObject` (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`), passa `PROC_THREAD_ATTRIBUTE_JOB_LIST` e `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` (apenas os 3 handles stdio) no `CreateProcessW` com `CREATE_SUSPENDED | EXTENDED_STARTUPINFO_PRESENT`, valida `IsProcessInJob` e so entao chama `ResumeThread`.
  2. `processTreeTerminator.ts:328-361`: captura `ProcessIdentity` (`pid`, `startTime`, `processGroupId`) no momento do spawn/triagem e no timer de forca impede redescoberta por `rootPid` cru (`allowRootDiscovery = false`) para nunca matar um processo novo que tenha reutilizado o mesmo PID.
  3. `classifyContextComposition` (`classifier.ts:104-184`): particiona localmente a requisicao montada em categorias (`system_prompt`, `system_tool_schemas`, `mcp_tool_schemas`, `skills`, `messages`, etc.), estimando tokens sem chamar nenhum modelo nem gastar cache.

```cpp
// ~/source/zcode-ref/scripts/windows-runtime-host/main.cpp:129-130,138-141
const BOOL created = CreateProcessW(nullptr, command.data(), nullptr, nullptr, TRUE,
    CREATE_SUSPENDED | EXTENDED_STARTUPINFO_PRESENT | CREATE_NO_WINDOW,
...
if (!IsProcessInJob(root.value, job.value, &assigned) || !assigned) {
  TerminateProcess(root.value, 1);
  return fail("verify_job");
}
```

## Como o Nycode faz hoje (`~/source/nycode-audit-zcode`)

- **Arquivos e linhas**: `packages/env/daemon/src/sys/windows.rs:754-798`, `packages/coding-agent/src/extensions/_shared/shell/process-tree.ts:12-47` e `packages/coding-agent/src/extensions/context-usage/index.ts:19-48`.
- `windows.rs:757-781` cria o Job e chama `AssignProcessToJobObject` *depois* de o `Child` ter sido criado por `Command::spawn`.
- `process-tree.ts:12-47` aplica `process.kill(-child.pid, signal)` / `taskkill /pid <pid> /T /F` sem registro de `startTime`.
- `context-usage/index.ts:19-48` resume apenas `Used / Window / Free` quando `usage.tokens !== null`.

## Diferenca concreta

- **Necessario**:
  1. Em `packages/env/daemon/src/sys/windows.rs` (opcionalmente via flags de criacao do `CommandExt` com `CREATE_SUSPENDED` antes de `AssignProcessToJobObject` + `ResumeThread`, fechando a propria lacuna documentada na linha 755);
  2. Em `process-tree.ts` (ou watchdog de timeout em `bash`/`subagent`), registrar `startTime` do PID (`/proc/<pid>/stat` no Linux) quando houver `SIGTERM -> wait -> SIGKILL` para abortar o `SIGKILL` se o `startTime` tiver mudado;
  3. Estender `formatContextUsage` / `/context` para calcular e exibir localmente o rateio por secao do system prompt, skills e schemas de ferramentas (inclusive antes do 1o turno e logo apos `/compact`).

## Beneficio esperado

- Garante Zero Processos Orfaos no Windows quando o daemon encerra e elimina o risco raro de matar processo errado por reuso de PID apos longos timeouts POSIX.
- Permite ao engenheiro diagnosticar bloat de extensoes, MCP tools e skills direto no `/context` offline com zero tokens gastos.

## Custo

- **Tokens/turno**: **0** (`o200k_base` — calculo 100% local e exibicao via `ctx.ui.notify`).
- **Latencia**: <1 ms apenas quando o comando `/context` e invocado pelo usuario ou no encerramento de arvore de processo.
- **Manutencao**: baixa-media (~80 linhas entre Rust Windows daemon, util POSIX e extensao `context-usage`).

## Riscos e armadilhas

- Em Windows Rust (`windows.rs`), certificar que `CloseHandle` da thread primaria rode em todas as saidas de erro para nao vazar handle.
- Em `/context`, deixar explicito no texto que o rateio de secao/tool e estimado em caracteres/tokens locais enquanto `Used` reflete a medicao real do provider quando disponivel.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao independente no `nycode`.

## Proposta de desenho no Nycode

- `packages/env/daemon/src/sys/windows.rs:754-782`: iniciar filho com `CREATE_SUSPENDED`, atribuir ao Job e resumir a thread principal (usando `creation_flags` + Win32 `ResumeThread`).
- `packages/coding-agent/src/extensions/_shared/shell/process-tree.ts`: helper opcional para capturar e conferir `startTime` antes de sinal tardio.
- `packages/coding-agent/src/extensions/context-usage/index.ts`: ler blocos atuais da sessao (system sections + active tools + messages) para compor breakdown local ao rodar `/context`.

## Testes previstos

- `packages/coding-agent/test/`: teste unitario de `formatContextUsage` exibindo breakdown mesmo antes da primeira resposta do modelo; teste simulando alteracao de `startTime` abortando envio de sinal.
- Teste Rust existente do `packages/env/daemon` no target Windows verificando atribuicao ao Job antes da execucao.

## Plano de eval

- **Classe A — verificacao deterministica offline**: zero envolvimento do modelo.

## Criterios de aceite e rollback

- **Aceite**: breakdown legivel em `/context` sem quebra de snapshots existentes; teste de PID reuse passando; `cargo check`/`npm run check` limpos.
- **Rollback**: reverter `context-usage` para formato simples ou restaurar attach pos-spawn no daemon.
