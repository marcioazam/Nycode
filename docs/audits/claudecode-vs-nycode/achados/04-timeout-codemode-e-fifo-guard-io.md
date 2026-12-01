# Achado 04 — Timeout do `codemode` e Guarda Defensivo de I/O (FIFO 20s, `/dev`/`/proc` e Symlinks)

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; corrige deadlock de timeout e fortalece salvaguardas de I/O sem alterar outputs normais) |
| **Prioridade** | P0 |
| **Tamanho** | P |
| **Status** | Proposto (Onda 0 — PR 0.2) |

---

## 1. O que o Claude Code faz

Quatro salvaguardas documentadas no `CHANGELOG.md` e na documentação oficial (`v2.1.332`, commit `eb8e6d253d0dbee6e52fb0d5fdcb72c9396fe3e8`):

1. **Execução limitada no Code Mode / ferramentas de script:** o runtime de execução de código possui deadline padrão rígido e limites superiores explícitos para saída inline (spill para arquivo em `CHANGELOG.md` `2.1.331`; limite de linha 256 MiB em `2.1.329`), impedindo que um script travado consuma um worker indefinidamente ou despeje megabytes no contexto.
2. **Timeout defensivo de 20 segundos em named pipes (FIFO):** `CHANGELOG.md` `v2.1.332` — aplica timeout de 20 s ao ler named pipes (FIFOs) no `Read`, `@`-mentions e compactação, evitando congelamento indefinido quando um arquivo como `.env` é um FIFO exposto por um gerenciador de segredos travado ou sem escritor.
3. **Bloqueio de arquivos de dispositivo/processo (`/dev`, `/proc`) e `.credentials.json` nas file tools:** `CHANGELOG.md` `v2.1.326` — ferramentas de arquivo (`Read`, `Write`, `Edit`) recusam leitura/escrita em arquivos de dispositivo/processo (`/dev`, `/proc`), em `.credentials.json` e em symlinks suspeitos apontando para esses alvos.
4. **Recusa de symlinks e hard links no `/rewind` (file checkpointing):** `CHANGELOG.md` `v2.1.216` e `https://code.claude.com/docs/en/checkpointing` (`v2.1.332`) — `/rewind` recusa restaurar ou sobrescrever através de symlinks ou hard links (por exemplo, arquivos hard-linked de stores como `pnpm`), evitando corrupção de arquivos fora do workspace ou no cache compartilhado do pacote.

---

## 2. Como o `nycode` faz

Verificado diretamente em `origin/main` (`34ac275fc`):

1. **Bug crítico de timeout infinito no `codemode` e `max_output_tokens` sem teto:**
   - `packages/codemode/src/runtime/execution.ts:49` define `const DEFAULT_TIMEOUT_MS = 300_000;` (5 minutos).
   - Porém, `packages/coding-agent/src/extensions/codemode/execute.ts:555` calcula `const deadline = sourceOptions.timeoutMs ?? Number.POSITIVE_INFINITY;` e na linha `:592` passa `timeoutMs: Math.max(1, Math.round(deadline - waitedMs))` — ou seja, `Infinity` — para `new CodemodeSandbox(...)`. Como o valor passado não é `undefined`, o default de `300_000 ms` em `execution.ts:49` é **completamente anulado**. Um script `while (true) {}` sem diretiva `// @options` prende indefinidamente 1 dos 2 workers globais (`NYCODE_CODEMODE_MAX_WORKERS`).
   - `packages/codemode/src/source.ts:79-84`: valida apenas `isSafeInteger(max_output_tokens)` (`>= 0`), **sem teto superior** (diferente de `timeout_ms`, que aplica `MAX_TIMEOUT_MS` em `:86`). Um script pode passar `// @options: {"max_output_tokens": 99999999}` e despejar até 16 MiB no contexto.
2. **Travamento indefinido em named pipes (FIFO):**
   - `packages/coding-agent/src/core/tools/read.ts:81-92` (`readLocalFileChunks`): executa `await fsOpen(path, "r")`. Em POSIX, `open(fifo, O_RDONLY)` sem `O_NONBLOCK` bloqueia na syscall da thread de libuv indefinidamente se não houver escritor; além disso, `:85` trata tamanho `0` como leitura até EOF sem timeout.
   - `packages/coding-agent/src/extensions/context-imports/imports.ts:148-151`: chama `fs.readFileSync(real, "utf-8")` diretamente sobre o caminho resolvido de `@path`, travando **toda a thread principal do Node** caso o alvo seja um FIFO.
   - `packages/coding-agent/src/cli/file-processor.ts:43-47`: faz `stat` e ignora silenciosamente qualquer entrada com `stats.size === 0` (incluindo FIFOs de gerenciadores de segredos sem aviso claro), e se houver conteúdo sem `O_NONBLOCK`, `readFile` bloqueia sem timeout.
   - Compactação (`packages/coding-agent/src/core/compaction/`): qualquer leitura auxiliar de arquivos do disco na compactação carece de guarda contra FIFO.
3. **Ausência de bloqueio nativo de `/dev`/`/proc` e `.credentials.json` nas próprias file tools:**
   - `packages/coding-agent/src/core/permissions/guard/rules/read.ts:18-19,33-53` só bloqueia `/proc/*/environ` e `/dev/*` no guard de permissões — que pode estar desligado em integrações SDK diretas, não bloqueia leitura de `/dev/zero`, `/dev/urandom` ou `/proc/self/mem` em `read.ts`, e `rules/edit.ts` nunca retorna `deny` (logo sob `--bypass`, `write.ts` e `edit.ts` podem sobrescrever `.credentials.json` ou dispositivos `/dev/*`).
   - `packages/coding-agent/src/core/tools/read.ts`, `write.ts:64-82` e `edit.ts:87-91` não fazem nenhuma verificação defensiva de tipo de arquivo (`isCharacterDevice`, `isBlockDevice`, `isSocket`) nem bloqueio duro de `/dev`/`/proc` ou `.credentials.json`.
4. **Symlinks e hard links no `git-checkpoint`:**
   - `packages/coding-agent/src/extensions/git-checkpoint/index.ts:245-256,512` (`throughSymlinks`) segue symlinks deliberadamente (`fs.realpathSync`) para dentro do work tree e nunca verifica `lstatSync(file).isSymbolicLink()` nem `stat.nlink > 1` (hard links) antes de capturar baseline ou restaurar via `git checkout -f`, podendo corromper destinos compartilhados por hard link (como `node_modules/.pnpm` ou stores compartilhados) durante `/rewind`.

---

## 3. Diferença concreta

| Superfície | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| Timeout padrão de execução de código | Deadline finito obrigatório + cap de saída | `codemode/execute.ts:555,592` passa `Infinity`, anulando `DEFAULT_TIMEOUT_MS = 300_000`; `source.ts:79-84` sem teto em `max_output_tokens` |
| Leitura de named pipe (FIFO) em `Read`, `@`-imports e compactação | Timeout defensivo de 20 s (`CHANGELOG` `2.1.332`) | Bloqueio indefinido em `read.ts:82` e travamento síncrono do event loop em `context-imports/imports.ts:150` |
| `/dev`, `/proc` e `.credentials.json` em `Read`/`Write`/`Edit` | Recusados diretamente nas file tools (`CHANGELOG` `2.1.326`) | `read.ts`/`write.ts`/`edit.ts` aceitam `/dev/zero`, `/proc/*` e escrita em `.credentials.json` sob `--bypass` ou SDK direto |
| Symlinks e hard links no `/rewind` | Recusa restaurar/apagar através de symlinks ou hard links (`CHANGELOG` `2.1.216`) | `git-checkpoint/index.ts` segue symlinks (`:245-256`) e não verifica `nlink > 1` antes de restaurar |

---

## 4. Benefício

1. **Elimina deadlocks de processo e esgotamento do pool de workers:** um loop infinito em `codemode` encerra em 300 s em vez de travar metade do pool global indefinidamente; um FIFO órfão (ex. `.env` de 1Password/Vault) falha limpo em 20 s em vez de congelar a sessão ou o CI.
2. **Previne estouro de contexto e memória:** impor teto superior em `max_output_tokens` impede despejo acidental de megabytes em uma única resposta de `codemode`; recusar `/dev/zero`, `/dev/urandom`, sockets e dispositivos de bloco/caractere evita loops infinitos de leitura e corrupção de dispositivos.
3. **Protege credenciais e stores hard-linked:** impede sobrescrita acidental de `.credentials.json` pelas file tools mesmo em modo `bypass` e evita que `/rewind` corrompa arquivos compartilhados por hard link (`nlink > 1`) ou destinos de symlinks.

---

## 5. Custo

- **Tokens por turno:** `0` (altera apenas limites defensivos de runtime/I/O em casos de erro ou abuso; nenhuma resposta normal muda).
- **Latência:** `< 0,2 ms` por operação de arquivo (1 `lstat` antes de abrir/restaurar).
- **Manutenção:** baixo — um helper compartilhado de validação de arquivo/FIFO em `core/tools/io-guard.ts` reutilizado por `read`, `write`, `edit`, `@`-imports e compactação.

---

## 6. Riscos

- **Leitura legítima de `/proc` em diagnósticos Linux (ex.: `/proc/cpuinfo`, `/proc/version`) ou `/dev/null`:** o bloqueio em `read.ts` deve permitir explicitamente `/dev/null` (caso de teste comum) ou bloquear apenas gravação em `/dev/*` (exceto `/dev/null`) e leitura de dispositivos bloqueantes/infinitos (`isCharacterDevice`, `isBlockDevice`, `isSocket`, `/dev/zero`, `/dev/urandom`, `/dev/random`, `/dev/tty`, `/proc/*/mem`, `/proc/*/environ`, `/proc/kcore`). Em `write`/`edit`, bloquear integralmente `/dev/*` (exceto `/dev/null`), `/proc/*` e `**/.credentials.json` (incluindo `~/.nycode/agent/.credentials.json`, `~/.claude*/.credentials.json` e `auth.json` via resolução de symlink).
- **FIFOs em Windows:** POSIX `O_NONBLOCK` / `isFIFO()` só existe em Unix/macOS/Linux; o helper deve tratar `O_NONBLOCK` condicionalmente a `process.platform !== "win32"`.
- **Scripts `codemode` legítimos com `timeout_ms` alto:** manter `// @options: {"timeout_ms": ...}` até `MAX_TIMEOUT_MS` funcionando normalmente; a mudança restaura o padrão `300_000 ms` apenas quando `timeout_ms` é omitido.
- **Workspaces com symlink no próprio `cwd` (ex.: `/var` -> `/private/var` no macOS):** no `git-checkpoint`, a verificação de symlink deve testar apenas os componentes **relativos internos ao `workTree`** (depois de normalizar `realpathSync(workTree)`), não o prefixo ancestral do `cwd`.

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código do Claude Code é portável. Esta especificação é inteiramente clean-room, construída a partir dos comportamentos de resiliência e segurança documentados no changelog público (`2.1.216`, `2.1.326`, `2.1.332`) e em `checkpointing.md`.

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/codemode/src/runtime/execution.ts` (exportar `DEFAULT_TIMEOUT_MS = 300_000`).
2. `packages/codemode/src/source.ts` (adicionar `MAX_OUTPUT_TOKENS = 100_000` e validar teto superior em `parseOptions`, `:79-84`).
3. `packages/coding-agent/src/extensions/codemode/execute.ts` (substituir `Number.POSITIVE_INFINITY` em `:555` por `DEFAULT_TIMEOUT_MS`).
4. `packages/coding-agent/src/core/tools/io-guard.ts` (novo módulo puro ≤ 180 linhas: `FIFO_READ_TIMEOUT_MS = 20_000`, `assertSafeFileToolTarget`, `readFileWithFifoTimeout`, `isCredentialFilePath`, `isBlockedDeviceOrProcPath`).
5. `packages/coding-agent/src/core/tools/read.ts`, `write.ts`, `edit.ts` (aplicar `assertSafeFileToolTarget` e leitura segura de FIFO com timeout 20 s).
6. `packages/coding-agent/src/extensions/context-imports/imports.ts` e `packages/coding-agent/src/cli/file-processor.ts` (recusar/limitar FIFOs em `@`-imports e `@file` com timeout de 20 s sem travar o event loop).
7. `packages/coding-agent/src/extensions/git-checkpoint/index.ts` (recusar captura e restauração de arquivos que sejam symlink ou hard link `nlink > 1`).
8. Testes unitários/integração em `packages/codemode/test/` e `packages/coding-agent/test/`.

### Contrato técnico

1. **Codemode (`execute.ts:555,592` e `source.ts:79-84`):**
   - Exportar `DEFAULT_TIMEOUT_MS = 300_000` de `@nycode/codemode` (`packages/codemode/src/runtime/execution.ts:49` e `index.ts`).
   - Em `extensions/codemode/execute.ts:555`: trocar `Number.POSITIVE_INFINITY` por `DEFAULT_TIMEOUT_MS`.
   - Em `packages/codemode/src/source.ts:79-84`: definir `export const MAX_OUTPUT_TOKENS = 100_000;` e rejeitar `max_output_tokens > MAX_OUTPUT_TOKENS` com `CodemodeSourceError`.
2. **Guarda de FIFO (20 s) em `core/tools/io-guard.ts`:**
   - Antes de abrir o arquivo, fazer `lstat(target)` (e `stat(target)` para detectar alvo de symlink).
   - Se `stats.isFIFO()`:
     - Em Unix, abrir com `fs.constants.O_RDONLY | fs.constants.O_NONBLOCK` (ou em fluxo assíncrono com `AbortSignal.timeout(20_000)`), lendo até EOF ou estourando em `20_000 ms` com erro explícito: `"Timed out after 20s reading named pipe (FIFO): <path>"`.
     - Em `context-imports/imports.ts` (síncrono): se `statSync(real).isFIFO()`, pular o import com aviso em `refusals` (ou migrar a leitura para assíncrona com timeout de 20 s), garantindo que `readFileSync` **nunca** bloqueie o event loop em um FIFO.
     - Em compactação (`core/compaction/`): usar o mesmo helper seguro em qualquer leitura de arquivo do disco.
3. **Bloqueio de `/dev`, `/proc` e `.credentials.json` em `assertSafeFileToolTarget(absPath, mode: "read" | "write")`:**
   - Resolver `realPath` (ou o ancestral existente mais próximo para criação em `write`) para impedir bypass via symlink.
   - Bloquear para `"read"` e `"write"`:
     - Dispositivos de caractere/bloco (`isCharacterDevice()`, `isBlockDevice()`) e sockets (`isSocket()`), exceto leitura/escrita explícita em `/dev/null` se necessário apenas em `write`? Regra mais segura e simples: bloquear todos os `/dev/*` e `/proc/*` em `"write"`, e em `"read"` bloquear qualquer `isCharacterDevice`/`isBlockDevice`/`isSocket`, qualquer `/dev/*` e caminhos sensíveis/infinitos de `/proc/*` (`/proc/*/environ`, `/proc/*/mem`, `/proc/kcore`, `/proc/*/fd/*`, `/proc/*/pagemap`).
     - Arquivos de credenciais: basename `.credentials.json` em qualquer diretório `.claude*` ou `.nycode*`, além de `~/.nycode/agent/auth.json` e `~/.nycode/agent/mcp-auth.json` para `"write"` (em `"read"` já cobertos por `rules/read.ts`, reforçados aqui para defesa em profundidade).
4. **Symlinks e hard links em `extensions/git-checkpoint/index.ts`:**
   - Adicionar `isUnsafeCheckpointTarget(workTree: string, rel: string): string | undefined`:
     - Percorre cada segmento de `rel` dentro de `workTree` usando `fs.lstatSync`: se qualquer segmento for symlink (`isSymbolicLink()`), retorna motivo `"symlink"`.
     - No arquivo final, se `stat.nlink > 1`, retorna motivo `"hard link"`.
   - Em `captureBaseline` (`:258`), `addablePaths` (`:214`), `restoreCode` (`:380`) e `restoreLaterBaselines` (`:365`): antes de fazer `git add` ou `git checkout -f` sobre um caminho `rel`, chamar `isUnsafeCheckpointTarget(workTree, rel)`. Se inseguro, pular o arquivo e notificar o usuário (`"Arquivo ignorado no checkpoint/rewind por ser symlink ou hard link: <rel>"`) em vez de sobrescrever o destino.

### Passos ordenados

1. Exportar `DEFAULT_TIMEOUT_MS` e adicionar `MAX_OUTPUT_TOKENS` em `packages/codemode/`.
2. Corrigir `deadline` em `packages/coding-agent/src/extensions/codemode/execute.ts:555`.
3. Criar `packages/coding-agent/src/core/tools/io-guard.ts` e integrá-lo em `read.ts`, `write.ts`, `edit.ts`, `context-imports/imports.ts` e `cli/file-processor.ts`.
4. Adicionar verificação de symlink e hard link (`nlink > 1`) em `packages/coding-agent/src/extensions/git-checkpoint/index.ts`.
5. Escrever testes unitários/integração (incluindo `mkfifo` real em Linux/macOS e hard link `fs.linkSync` para `git-checkpoint`) e rodar `npm run check` + Vitest.

### Testes unitários e de integração

1. **`codemode`:** sem `// @options`, verificar que `CodemodeSandbox` recebe `timeoutMs <= 300_000` (nunca `Infinity`); script `while (true) {}` com timeout curto encerra e libera o worker; `// @options: {"max_output_tokens": 100001}` lança `CodemodeSourceError`.
2. **FIFO (Unix):** criar FIFO real via `mkfifo` sem escritor; confirmar que `read` retorna erro de timeout (usando timeout injetável de 200 ms no teste, validando default `20_000 ms`) sem travar; confirmar que `context-imports` não bloqueia o event loop ao encontrar `@fifo.env`.
3. **`/dev`, `/proc` e `.credentials.json`:** `read`, `write` e `edit` recusam `/dev/zero`, `/dev/urandom`, `/proc/self/environ`, `~/.claude/.credentials.json`, `~/.nycode/agent/.credentials.json` e symlinks apontando para esses alvos.
4. **`git-checkpoint`:** criar arquivo com `fs.linkSync` (hard link `nlink === 2`) e symlink interno; confirmar que `captureBaseline` e `restoreCode` recusam modificar o arquivo hard-linked e o destino do symlink, enquanto arquivos regulares continuam restaurando normalmente.

### Plano de eval

**N/A — Achado Classe A.** Nenhuma mudança no prompt, schemas ou saídas em caminhos bem-sucedidos (`0` tokens/turno). Verificação integral por testes determinísticos e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- `extensions/codemode/execute.ts` não usa mais `Number.POSITIVE_INFINITY` como deadline padrão; `max_output_tokens` tem teto validado em `packages/codemode/src/source.ts`.
- Leituras de FIFO em `read`, `@`-imports e `@file` falham de forma controlada com timeout padrão de `20_000 ms` sem travar o processo.
- `read`, `write` e `edit` recusam `/dev/*`, `/proc/*` perigosos e `.credentials.json` (inclusive via symlink).
- `git-checkpoint` recusa capturar/restaurar symlinks e hard links (`nlink > 1`).
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) verdes.

---

## 10. Rollback

Reversão direta via `git revert <commit>` no PR 0.2. Nenhuma alteração de dados persistidos ou formato de sessão.
