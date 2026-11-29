# Achado 29 — `bash` Resiliente: Paralelismo sem Cancelar Irmãos, Exit-1 Benignos, `SIGTERM` Grace, `powershell` Background e `send-now` sem Abort

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `29` |
| **Classe** | `B` (altera descrição/schema da ferramenta `bash`, classificação de `isError` em exit code 1, política de timeout/paralelismo e comportamento de `send-now`) |
| **Prioridade** | `P2` |
| **Tamanho** | `M` |
| **Onda / PR proposto** | Onda 3 — PR 3.4 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 30 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 0.3 (Achado 14 — `getShellConfig()` em `run`/`monitor`), PR 1.1 (Achado 15) |
| **Exige ADR?** | Não (evolução direta de `core/tools/bash.ts`, `utils/shell.ts`, `packages/agent/src/agent-loop.ts` e `modes/interactive/send-now/index.ts`) |

---

## 2. O que o Claude Code faz (com evidência)

1. **Lista fixa de exit-1 benignos (`https://code.claude.com/docs/en/tools-reference#bash-tool-behavior`; `CHANGELOG` `v2.1.160`):** comandos de busca/comparação cuja convenção POSIX usa código `1` para "nenhuma correspondência / diferente" (`grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`) **não** são marcados como `is_error: true`, evitando falsos sinais de falha e retentativas desnecessárias do modelo.
2. **Isolamento de falha em parallel tool calls (`CHANGELOG` `v2.1.161`):** quando o modelo emite múltiplas chamadas `Bash` no mesmo turno, a falha de uma delas não cancela as chamadas irmãs em execução no mesmo lote.
3. **Encerramento escalonado de subprocessos (`subprocess_cli.py:72-82,917-1017`; comportamento de shell documentado):** ao cancelar ou atingir timeout, envia sinal gracioso (`SIGTERM`) antes de escalar para `SIGKILL`, permitindo que compiladores, git e testes removam arquivos de lock (`.git/index.lock`, sockets, containers temporários).
4. **Auto-background em timeout interativo (`https://code.claude.com/docs/en/tools-reference#bash-tool-behavior`; `CHANGELOG` `v2.0.19`, `v2.1.318`):** comandos foreground que excedem o timeout movem-se automaticamente para background (exceto comandos iniciados com `sleep` e desabilitável por `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` ou `--bare`).
   - **Lição crítica medida no benchmark do próprio `nycode` (`comportamento.md` §5.1 item 7; `baseline-2026-11/sonnet/cc-vanilla/artifacts/s5-multi-timekit-0.agent.out:5-57`):** em `s5/multi-timekit` rep 0, o auto-background do `cc-vanilla` em um comando `Bash` com heredoc travou o shell em modo headless `-p`, devolveu saída vazia por 5 turnos consecutivos (`"o ls não mostrou nada, o que é estranho"` em L27), forçou o modelo a reescrever os 4 arquivos via `Write` e, mesmo após concluir o turno 13 (`$0,1237`), o timeout tardio da tarefa em background disparou um **segundo evento `system/init` (L54)** e um turno extra (custo final `$0,1331`, elevando a média de tempo de parede para **381,2 s** vs 20,3 s do `nycode`). Essa evidência prova que **auto-background de timeout é perigoso em `-p` sem garantia rígida de encerramento limpo**.
5. **`priority: "now"` / `chat:sendNow` movendo tools longas para background (TS SDK `v0.3.286`; `https://code.claude.com/docs/en/interactive-mode`):** quando o usuário envia uma mensagem imediata durante um turno ativo (`Ctrl+Enter` / `Ctrl+X Ctrl+S`), comandos shell/agentes/MCP backgroundáveis em voo são movidos para background em vez de abortados, incorporando a mensagem do usuário no turno sem descartar trabalho em andamento.

---

## 3. Como o `nycode` faz (`arquivo:linha`)

Inspeção direta no snapshot `34ac275fc`:

- **Descrição contraditória e guideline obsoleta em `bash`:**
  - `packages/coding-agent/src/core/tools/bash.ts:43` declara `timeout: Type.Optional(Type.Number({ description: "Timeout in seconds (optional, no default timeout)" }))`, contradizendo diretamente `packages/coding-agent/src/core/tools/bash-timeout.ts:13-14` (`DEFAULT_TIMEOUT_S = 600`, `MAX_TIMEOUT_S = 1800`) e `packages/coding-agent/src/extensions/bash-main-guard/index.ts` (reduz para `120 s` padrão / `600 s` teto no interativo).
  - `packages/coding-agent/src/core/tools/bash.ts:54` e `packages/coding-agent/src/core/tools/powershell.ts:29` mencionam prefixo legado de variáveis de ambiente na guideline, enquanto `resolveSpawnContext` (`bash.ts:230-245`) exporta `NYCODE_*`.
- **Kill abrupto sem `SIGTERM` grace:** `packages/coding-agent/src/utils/shell.ts:239-278` (`killProcessTree`) dispara `process.kill(-pid, "SIGKILL")` imediatamente no Linux (`:268`) e `SIGSTOP` + `SIGKILL` no macOS (`:261,268`), sem nenhuma janela `SIGTERM` prévia (diferente de `extensions/run/shell.ts` que já faz `SIGINT -> SIGTERM -> SIGKILL`).
- **Todo exit code não-zero vira `isError: true`:** `packages/coding-agent/src/core/tools/bash.ts:469-476` devolve `isError: true` e `"Command exited with code 1"` para qualquer `exitCode !== 0`, inclusive `rg`, `grep`, `diff`, `test` e `git diff`.
- **Execução paralela no loop agêntico (`packages/agent/src/agent-loop.ts:518-660`):**
  - `executeToolCallsParallel` (`:592-648`) usa `Promise.all` (portanto não aborta irmãs quando uma tool lança exceção isoladamente), porém: (a) se qualquer ferramenta do lote tiver `executionMode === "sequential"`, o lote inteiro cai em `executeToolCallsSequential` (`:526-531`); (b) todas as chamadas compartilham o mesmo `signal` do turno, sem escopo de cancelamento isolado por chamada; e (c) se uma extensão ou erro acionar `ctx.abort()` ou `terminate: true`, todo o lote é derrubado.
- **Bug de `powershell` com `run_in_background: true` e sem timeout:**
  - `packages/coding-agent/src/core/tools/bash.ts:311-325` aceita `run_in_background === true` sem verificar `config.name === "bash"`, roteando comandos PowerShell diretamente para `extensions/run/shell.ts:183` (`spawn("bash", ["-lc", ...])`), além de ignorar `spawnHook`, `NYCODE_*`, `timeout` e `BashOperations` customizadas.
  - `packages/coding-agent/src/core/tools/bash.ts:328` aplica `applyBashTimeout` apenas quando `config.name === "bash"`, deixando `powershell` sem timeout padrão ou teto (mesmo filtro restrito em `extensions/bash-main-guard/index.ts:45`).
- **`backgroundOnTimeout` existente mas desligado e fora do `RunRegistry`:**
  - `packages/coding-agent/src/core/tools/bash-timeout.ts:57-93` já implementa `wrapForBackground` via trap `USR1`, mas com default `false` (`core/settings-defaults.ts:94`), fora do `RunRegistry` (logo `task_stop` não consegue encerrar o processo, não aparece em `/ps` nem é rastreado para cleanup), e sem trava que o proíba em `-p` headless.
- **`send-now` sempre aborta tudo:**
  - `packages/coding-agent/src/modes/interactive/send-now/index.ts:61-85,113` (`cancelAndWait`) chama `session.abortBash()` e `session.abort()`, matando qualquer comando `bash` ou subagente em foreground em vez de desanexar para background.

---

## 4. Diferença concreta

| Aspecto | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) | Proposta para o `nycode` |
|---|---|---|---|
| Schema de `timeout` | Documenta timeout padrão/máx real | Diz `"no default timeout"` (`bash.ts:43`) mas aplica 600s/1800s (120s/600s interativo) | Alinhar descrição ao comportamento real e atualizar guideline para `NYCODE_*` |
| Encerramento de processo | Escalonado com graça `SIGTERM` | `SIGKILL` imediato (`utils/shell.ts:268`) | `SIGTERM` com graça de `3 s` (configurável) antes de `SIGKILL` (mantendo `SIGSTOP`+`SIGKILL` pós-graça no macOS) |
| Exit code `1` em `rg`/`grep`/`diff`/`test` | Tratado como saída válida (não-erro) | Sempre `isError: true` (`bash.ts:469-476`) | Classificar exit-1 benignos via lexer do guard sem falsos positivos em pipelines |
| Falha paralela de `Bash` | Não cancela tools irmãs (`v2.1.161`) | `Promise.all` compartilha `signal`; `sequential` degrada lote inteiro | Garantir `AbortController` por chamada no lote + isolamento de erro/cancelamento de irmãs |
| `powershell` + `run_in_background` | Suportado nativamente no shell correto | Roteia PowerShell para `bash -lc` (`bash.ts:311-325`) e pula timeout (`:328`) | Respeitar `config.name`, aplicar `applyBashTimeout` e passar shell/env corretos ao `RunRegistry` |
| Auto-background em timeout | Ligado no interativo e no `-p` (causou hang de **381,2 s** em `s5/multi-timekit` rep 0!) | `wrapForBackground` via `USR1` fora do `RunRegistry`, default `false` | **Proibido em `-p` headless**; no interativo (`hasUI`), opt-in integrado ao `RunRegistry` (`task_stop`), nunca em heredocs curtos/`sleep` |
| `send-now` (`Ctrl+Enter`) | Move tools longas para background (TS SDK `0.3.286`) | `cancelAndWait` mata tudo via `session.abort()` (`send-now/index.ts:68-75`) | Desanexar `bash`/subagentes longos para `RunRegistry` antes de encerrar o turno e submeter a nova mensagem |

---

## 5. Benefício

1. **Menos ruído de erro para o modelo:** no benchmark (`comportamento.md` §4.1), `bash` responde por **96%–100%** das chamadas do `nycode` (180 tool errors no baseline k12). Eliminar falsos `isError: true` em `rg`/`grep`/`diff`/`test`/`git diff` reduz turnos desperdiçados interpretando exit 1 como falha de comando.
2. **Menos repositórios corrompidos por timeout/cancelamento:** a janela `SIGTERM` de 3 s permite que `git`, `cargo`, `pytest` e bancos locais removam locks e encerrem filhos graciosamente em vez de deixar `.git/index.lock` órfão.
3. **Fim do bug de `powershell` em Windows:** `run_in_background` e timeouts funcionam de forma consistente em ambos os shells.
4. **Zero trabalho perdido em `send-now`:** o usuário redireciona o agente no meio de um build/teste demorado sem perder 2 minutos de execução, recebendo o resultado quando terminar em background.
5. **Proteção explícita contra a regressão de 381 s do Claude Code:** ao proibir auto-background em `-p` e exigir registro no `RunRegistry` com cleanup garantido, o `nycode` colhe o benefício interativo sem herdar o modo de falha observado no `s5/multi-timekit`.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens de prefixo / turno** | **`~0` tokens** (`+4` a `+8` tokens na correção da descrição de `timeout` em `bash.ts:43`, compensado ou neutro). Nenhuma ferramenta nova adicionada |
| **Latência** | `+0 ms` no caminho feliz (comandos que terminam normalmente). Em timeout ou `Ctrl+C`/`Esc`, até `+3 s` de graça `SIGTERM` (interrompível imediatamente por segundo `Esc` ou se o processo sair em <50 ms) |
| **Manutenção** | **Média**: requer coordenar `bash.ts` ↔ `extensions/run/` (`RunRegistry`) para promover um processo foreground em andamento (transferência de handle `ChildProcess` + log file), além de testes de concorrência cross-platform (Linux/macOS/Windows) |

---

## 7. Riscos

1. **Hang em modo headless `-p` (lição `s5/multi-timekit` rep 0):** se auto-background ficar ativo sem interface ou sem reaper no exit do processo, tarefas pendentes podem travar CI ou disparar turnos tardios após o encerramento. **Mitigação rígida:** `backgroundOnTimeout` **recusa ativar quando `!ctx?.hasUI` ou `process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS === "1"`**, e `killTrackedDetachedChildren()` (`utils/shell.ts:211-229`) mata todos os grupos de processo no shutdown headless.
2. **Falso negativo em exit-1 benigno dentro de pipelines ou comandos compostos:** em `rg foo && make`, um exit 1 de `make` não é benigno; em `false | grep x`, depende do último estágio (`pipefail`). **Mitigação:** só classificar exit `1` como benigno quando o **último comando efetivo** (inspecionado pelo lexer de `core/permissions/guard/lex/` após remover wrappers como `timeout`/`time`/`nice` e variáveis de prefixo, sem `set -e` ou falha em comando posterior de `&&`/`;`) pertencer exatamente à allowlist (`grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`) e `stderr` estiver vazio (se houver mensagem em `stderr`, manter `isError: true` porque `grep`/`rg` usa exit 2 para erro de sintaxe, mas utilitários ou wrappers podem escrever erro em stderr com exit 1).
3. **Atraso perceptível no `Esc` por causa da graça `SIGTERM`:** se um processo ignorar `SIGTERM`, esperar 3 s a cada cancelamento pode parecer lento. **Mitigação:** aguardar encerramento do grupo em polling curto (50 ms) com teto de `2.000 ms` (ou `0 ms` se o usuário pressionar `Esc` duas vezes / no `killTrackedDetachedChildren` de exit do processo).
4. **Incompatibilidade de `send-now` com ferramentas que usam `BashOperations` customizadas (ex.: SSH):** só promover para background operações locais suportadas pelo `RunRegistry`; operações customizadas mantêm o comportamento atual de abort seguro.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) e `@anthropic-ai/claude-agent-sdk` (`v0.3.332`) são software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum trecho de código é copiado. A lista POSIX de comandos com exit code 1 benigno, o encerramento gracioso `SIGTERM -> SIGKILL`, o isolamento de falhas paralelas e a promoção de processos em andamento para background no `send-now` são especificados e implementados de forma 100% clean-room sobre `core/tools/bash.ts`, `utils/shell.ts`, `extensions/run/`, `packages/agent/src/agent-loop.ts` e `modes/interactive/send-now/index.ts`.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `packages/coding-agent/src/core/tools/bash.ts`: corrigir descrição de `timeout` (`:43`) e guideline (`:54`), integrar `isBenignExitOne()` (`:469-476`), corrigir `run_in_background` para respeitar `config.name`, `spawnHook`, `NYCODE_*` e `timeout` (`:311-331`), aplicar `applyBashTimeout` também a `powershell`, e suportar promoção de processo ativo para `RunRegistry` (`detachToBackground()`).
- `packages/coding-agent/src/core/tools/powershell.ts`: atualizar guideline (`:29`) e garantir compatibilidade de `run_in_background` via `pwsh.exe`/`powershell.exe`.
- `packages/coding-agent/src/core/tools/bash-timeout.ts`: proibir `backgroundOnTimeout` quando `hasUI === false`; substituir `wrapForBackground` (baseado em trap `USR1` órfão) por promoção nativa gerenciada pelo `RunRegistry` (mantendo fallback limpo para kill em `-p`).
- `packages/coding-agent/src/extensions/bash-main-guard/index.ts`: aplicar limite também em `powershell` (`:45`) e padronizar mensagens de erro da ferramenta em inglês para consistência com o modelo (`:17,23,50`).
- `packages/coding-agent/src/utils/shell.ts`: evoluir `killProcessTree` (`:239-278`) com `killProcessTreeGraceful(pid, graceMs = 2000)` (`SIGTERM` → espera saída → `SIGSTOP`+`SIGKILL` no macOS / `SIGKILL` no Linux; `taskkill /T` → `/F /T` no Windows).
- `packages/coding-agent/src/extensions/run/shell.ts` e `packages/coding-agent/src/extensions/run/registry.ts`: permitir `adoptRunningProcess(...)` para receber um `ChildProcess` + `OutputAccumulator` já iniciado por `bash` (usado tanto no timeout interativo quanto no `send-now`), além de respeitar `shellConfig` (Bash ou PowerShell).
- `packages/agent/src/agent-loop.ts`: criar `AbortController` filho por chamada dentro de `executeToolCallsParallel` (`:592-648`) para que falha/cancelamento de uma tool não aborte irmãs; separar batching para não serializar ferramentas paralelas desnecessariamente quando apenas uma tool sequencial (ex.: `question`) está presente (executar paralelas juntas e sequenciais em ordem).
- `packages/coding-agent/src/modes/interactive/send-now/index.ts`: antes de `session.abort()` (`:68-75`), consultar seam `detachLongRunningTools()` que promove `bash`/subagentes em execução há >2 s para o `RunRegistry` / `fleet` em background, devolvendo resultado sintético `"Moved to background (id: ...)"` ao histórico para o novo turno prosseguir imediatamente.

### 9.2 Contrato

```ts
// Classificação de exit-1 benigno em core/tools/bash-exit.ts (novo módulo coeso)
export const BENIGN_EXIT_ONE_COMMANDS = new Set([
   "grep",
   "rg",
   "egrep",
   "fgrep",
   "find",
   "diff",
   "test",
   "[",
]);

export function isBenignExitOne(command: string, exitCode: number, stderrText: string): boolean;
// Regras:
// 1. exitCode === 1 e stderrText.trim() === ""
// 2. Comando parseado pelo lexer de core/permissions/guard/lex/ sem erro de sintaxe
// 3. Último comando simples (ou `git diff` / `git grep`) pertence a BENIGN_EXIT_ONE_COMMANDS
// 4. Nenhum comando posterior falho fora da lista; em pipelines, avalia o último estágio

// Encerramento gracioso em utils/shell.ts
export async function killProcessTreeGraceful(pid: number, graceMs?: number): Promise<void>;

// Seam de promoção para background em extensions/_shared/seams/background-shell.ts
export interface AdoptBackgroundProcessInput {
   child: ChildProcess;
   command: string;
   cwd: string;
   logPath: string;
   shellName: "bash" | "powershell";
}
```

### 9.3 Passos de implementação

1. Criar `core/tools/bash-exit.ts` reutilizando o lexer de `core/permissions/guard/lex/` e plugar em `bash.ts:469-476` (retornando `isError: false`, `exit_code: 1`, com texto `"(no matches; exit code 1)"` quando stdout também estiver vazio).
2. Corrigir descrição em `bash.ts:43`, guidelines em `bash.ts:54` e `powershell.ts:29`, e timeout/background de `powershell` em `bash.ts:311-331` e `bash-main-guard/index.ts:45`.
3. Implementar `killProcessTreeGraceful` em `utils/shell.ts` e usá-lo no timeout/abort de `createLocalShellOperations` (`bash.ts:118-202`), preservando `killProcessTree` síncrono apenas para `process.on("exit")` (`killTrackedDetachedChildren`).
4. Estender `extensions/run/` com `adoptRunningProcess` (suportando Bash e PowerShell) e substituir o trap `USR1` de `bash-timeout.ts` quando `hasUI === true && backgroundOnTimeout === true` — garantindo trava rígida `hasUI === false -> nunca auto-background`.
5. Isolar `AbortController` por tool call em `packages/agent/src/agent-loop.ts:592-648`.
6. Atualizar `modes/interactive/send-now/index.ts` para desanexar ferramentas backgroundáveis (shell >2 s e subagentes foreground) antes de submeter o rascunho; manter abort para chamadas curtas/não-backgroundáveis.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>`:
- `packages/coding-agent/test/tools/bash-exit.test.ts`: matriz completa de `isBenignExitOne` (`rg` sem match = não-erro; `grep` com regex inválida + stderr = erro; `git diff --quiet` = não-erro; `rg foo && false` = erro; `cat missing` = erro; `test -f nope` = não-erro).
- `packages/coding-agent/test/tools/shell-graceful-kill.test.ts`: processo filho que captura `SIGTERM`, limpa arquivo de lock e sai em 100 ms → lock limpo; processo que ignora `SIGTERM` → morto por `SIGKILL` após `graceMs` sem filhos órfãos.
- `packages/coding-agent/test/tools/bash-background-safety.test.ts`: garante que `backgroundOnTimeout: true` **nunca** ativa em `hasUI: false` (headless `-p`) e não deixa processos órfãos após exit; valida `powershell` com `run_in_background: true` (usando shell mock em Linux e real em Windows).
- `packages/agent/test/agent-loop-parallel-errors.test.ts`: 3 chamadas paralelas onde a 1ª falha com exit 2 após 20 ms e as irmãs levam 150 ms → as 2 irmãs completam com sucesso e todos os 3 `toolResult` retornam em ordem.
- `packages/coding-agent/test/modes/interactive/send-now-background.test.ts`: `sendNow` durante comando `bash` de 10 s move o comando para `RunRegistry`, entrega a nova mensagem imediatamente e o comando conclui em background sem ser morto.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Regressão em `s5/multi-timekit` e Base 42 (`bench-pr`):** executar `bench/tools/bench-pr.sh --pr <N>` (fila única, contra `docs/bench/baseline-main`, `claude-sonnet-5-5`, sem rerodar `cc-vanilla`).
   - Verificar explicitamente zero hangs em `-p`, `s5/multi-timekit` mantendo 100% de acerto e tempo de parede normal (~20 s, jamais o padrão de 381 s visto no CC).
   - Verificar queda ou estabilidade na contagem de `tool_errors` em S4/S5 (`isBenignExitOne` em `rg`/`grep`/`diff`).
2. **A/B na suíte difícil S8 (`bench/run.py run --arm nycode --tier hard`):** opcional se `bench-pr` passar no olhar 1, recomendado se `backgroundOnTimeout` for considerado para default interativo (com `flock "$BENCH_STATE/lock"`, comparando via `python3 bench/run.py scoreboard`).
   - Meta quantitativa: acerto não inferior (IC90 > −10 pp; alvo ≥ baseline), razão de custo ≤ 1,05×, razão de turnos ≤ 1,00× (esperado leve ganho por menos falsos erros), zero hangs/timeouts novos.

---

## 10. Critério de aceite

- Descrição de `bash.ts:43` reflete exatamente os limites ativos e guidelines citam `NYCODE_*`.
- `killProcessTreeGraceful` entrega `SIGTERM` antes de `SIGKILL` em cancelamentos/timeouts normais e limpa toda a árvore de processos.
- Exit-1 de `grep`/`rg`/`egrep`/`fgrep`/`find`/`diff`/`test`/`[`/`git diff`/`git grep` com `stderr` vazio retorna `isError: false` mantendo `exit_code: 1` em `structuredContent`.
- Falha em uma chamada `bash` paralela nunca cancela ferramentas irmãs no mesmo batch.
- `powershell` honra timeout padrão/cap e `run_in_background: true` no shell correto.
- Auto-background de timeout é estritamente bloqueado em `-p` (`hasUI === false`) e, quando ativo no interativo, registra o processo no `RunRegistry` (`task_stop`).
- `send-now` desanexa tools longas backgroundáveis em vez de matá-las.
- `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Chaves de rollback em runtime:** `tools.bash.backgroundOnTimeout: false` (continua default até validação interativa), `NYCODE_BASH_BENIGN_EXIT1=0` (volta a marcar todo `exitCode !== 0` como `isError: true`) e `NYCODE_SEND_NOW_DETACH=0` (volta a abortar diretamente em `sendNow`).
- **Reversão de código:** revert isolado do commit do Achado 29 em `bash.ts`, `utils/shell.ts`, `agent-loop.ts` e `send-now/index.ts`, sem impacto em formatos persistidos de sessão ou settings.
