# Achado 11 — Gestão Ativa de Memória em Sessões Longas, Proteção `EMFILE` e Cgroup Linux

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; sem alteração em prompts, schemas de ferramentas, saídas ao modelo ou loop agêntico) |
| **Prioridade** | P2 |
| **Tamanho** | M |
| **Onda / PR proposto** | Onda 3 — `PR 3.5` |

---

## O que o Claude Code faz (com evidência)

A auditoria integral do `CHANGELOG.md` e dos changelogs dos Agent SDKs (`v2.1.30` até `v2.1.332`) evidencia uma linha contínua de engenharia para estabilizar RSS, descritores de arquivo (FDs) e disco em sessões longas e com múltiplos subagentes:

1. **Liberação ociosa em 30 segundos de payloads grandes de tool results:**
   - TS SDK `0.3.329` / CLI `2.1.329` (`CHANGELOG.md`): após **30 s ocioso**, payloads grandes de resultados de ferramentas que nenhuma futura requisição ao modelo voltará a ler são liberados da memória RAM (mantidos no transcript em disco; desativado apenas sob Remote Control).
2. **Teto rígido de 16 MB no cache de edição:**
   - `CHANGELOG.md` `2.1.208`: limitou o cache de edição em memória a **16 MB** (antes retinha até 1.000 arquivos inteiros em RAM, causando crescimento ilimitado de RSS em refatorações grandes).
3. **Listagem de sessões segura contra `EMFILE`:**
   - TS SDK `0.3.331` (`CHANGELOG.md`): `listSessions()` evita abrir todos os arquivos JSONL simultaneamente, prevenindo falhas `EMFILE` (esgotamento de descritores de arquivo) em máquinas com centenas/milhares de sessões.
   - `CHANGELOG.md` `2.1.30` e `2.1.116`: índice baseado em `stat` + enriquecimento progressivo em `/resume` (`-68%` RAM e até `67%` mais rápido em sessões de 40 MB+).
4. **Reaping sob pressão de memória e limpeza de temporários:**
   - `CHANGELOG.md` `2.1.133`, `2.1.193`, `2.1.274`, `2.1.314`: encerramento sob pressão crítica de memória de shells ociosas em background (após 30 min sem atividade, `CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP=1`), liberação imediata de transcripts de subagentes concluídos e alerta de uso crítico de memória.
5. **Limite de memória por cgroup Linux/WSL em ferramentas de shell:**
   - `CHANGELOG.md` `2.1.233` e `https://code.claude.com/docs/en/tools-reference` (`#bash-tool-behavior`): *"On Linux and WSL, set `CLAUDE_CODE_TOOL_MEMORY_LIMIT` to a size such as `4G` to cap the memory that Bash, PowerShell, and Monitor tool commands can use"*, acompanhado de `CLAUDE_CODE_TOOL_MEMORY_CGROUP_EXCLUDE` para isentar comandos específicos (e mantendo hooks de gate de permissão fora do limite de OOM).

---

## Como o `nycode` faz

Inspeção direta em `origin/main` (`34ac275fc`):

1. **Retenção integral de `fileEntries` em RAM (`packages/coding-agent/src/core/session-manager.ts:1082,1204`):**
   - `SessionManager` mantém 100% das entradas da sessão em `this.fileEntries` na RAM do início ao fim do processo — incluindo `toolResult` grandes (saídas de 50 KB, imagens base64 de vários MB) que já ficaram atrás de uma fronteira de `compaction` ou foram substituídos por `context_edit: null`, nunca mais sendo projetados para o modelo.
2. **Caches em memória sem teto em bytes:**
   - Caches como o de `extensions/web/index.ts` (50 entradas sem limite total de bytes) e estruturas auxiliares de leitura/diff não possuem teto em bytes (ex.: 16 MiB) com política LRU.
3. **Listagem de sessões (`packages/coding-agent/src/core/session-manager.ts:803-860,902-985,1926-2005`):**
   - Ponto positivo: `list()` e `listAll()` já usam `mapWithConcurrency` com `MAX_CONCURRENT_SESSION_INFO_LOADS = 10` (`:902`) e `MAX_CONCURRENT_SESSION_DISCOVERY_LOADS = 64` (`:903`).
   - Lacunas reais: `buildSessionInfo` (`:803-860`) faz streaming do arquivo JSONL **inteiro** de ponta a ponta e concatena todas as mensagens de usuário/assistente em `allMessages.push(textContent)` (`:854`) em RAM para todas as sessões listadas — em um diretório com dezenas de sessões de 20–50 MB, isso dispara picos altos de RSS e latência. Além disso, `listAll` dispara `readdir`/`stat` com concorrência 64 sem backoff em `EMFILE`/`ENFILE`.
4. **Vazamento permanente de diretórios temporários de subagentes (`packages/coding-agent/src/extensions/subagent/nesting/index.ts:62,72-84,88-96`):**
   - `claimSpawns()` e `recordSpawnCost()` criam `os.tmpdir()/nycode-subagent-tree-<pid>-<8hex>` contendo marcadores `run-*` e `cost-*`, mas **não existe nenhuma rotina de limpeza** no `session_shutdown` nem varredura de diretórios órfãos deixados por sessões encerradas ou crashadas.
5. **Log de disco sem teto em `extensions/run/` e polling de 100 ms (`packages/coding-agent/src/extensions/run/shell.ts:180-183`, `registry.ts:268-271`):**
   - `startShell()` abre `rec.logPath` (`~/.local/state/nycode-runs/<id>.log`) e entrega o descritor diretamente ao filho (`stdio: ["ignore", fd, fd]`) **sem limite de tamanho em disco**. Diferente de `extensions/monitor/index.ts:35,84-88` (que impõe `MAX_OUTPUT_BYTES = 5 GiB`), um processo em background em loop de log em `run` pode esgotar o disco do host.
   - `RunRegistry.waitFor()` (`registry.ts:268-271`) faz polling a cada 100 ms em vez de assinar `this.onFinish`.
6. **Ausência de teto de memória via cgroup Linux/WSL (`packages/coding-agent/src/core/tools/bash.ts:190-215`, `utils/shell.ts:86-139`):**
   - Comandos `bash`, `run` e `monitor` herdam o cgroup irrestrito do processo `nycode`. Uma compilação ou script com vazamento de memória pode acionar o OOM killer do kernel contra o próprio `nycode` ou travar a máquina.

---

## Diferença concreta

| Mecanismo | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| Liberação ociosa (30 s) de tool results mortos | Sim (TS SDK `0.3.329`) | Não (`fileEntries` retém tudo indefinidamente) |
| Teto em bytes para caches de edição/conteúdo | 16 MB (`2.1.208`) | Sem teto global em bytes |
| Listagem de sessões (`EMFILE` e RSS) | Concorrência limitada sem leitura integral em RAM (`0.3.331`, `2.1.30`) | `MAX_CONCURRENT=10/64`, mas `buildSessionInfo` lê arquivo inteiro e guarda `allMessages[]` em RAM |
| Limpeza de diretórios temporários de subagentes | Sim (reaping ao concluir) | Não (`nycode-subagent-tree-*` acumula em `os.tmpdir()`) |
| Teto de log em disco para shells em background | 5 GB (`tools-reference.md`) | Sim em `monitor` (5 GB), **ausente** em `extensions/run/` |
| Teto de memória cgroup Linux/WSL (`*_TOOL_MEMORY_LIMIT`) | Sim (`2.1.233`, cgroup v2) | Ausente |

---

## Benefício

1. **Estabilidade de RSS em sessões de 50–200+ turnos:** descarregar de `fileEntries` os payloads grandes já atrás de compactação ou `context_edit: null` após 30 s ociosos reduz drasticamente o heap residente sem alterar um único byte enviado ao modelo.
2. **Proteção contra esgotamento de disco e FDs:** teto de log em `extensions/run/`, limpeza automática de `nycode-subagent-tree-*` e limite estrito de FDs + cap de `allMessages` em `SessionManager.list*()` evitam travamentos silenciosos em ambientes de longa duração ou com centenas de sessões.
3. **Isolamento de OOM no Linux/WSL:** `NYCODE_TOOL_MEMORY_LIMIT` (com alias `CLAUDE_CODE_TOOL_MEMORY_LIMIT`) garante que um comando `bash`/`run`/`monitor` descontrolado sofra OOM dentro do seu próprio escopo cgroup em vez de derrubar o processo `nycode` ou o desktop do usuário.

---

## Custo

- **Tokens / turno:** `0`.
- **Latência:**
  - Liberação ociosa de 30 s roda apenas quando a sessão está parada (`agent_settled` + timer `unref`), fora do caminho crítico de turno; recarga sob demanda (caso o usuário navegue para um ramo pré-compactação no `/tree` ou rode `/export`) lê apenas os offsets necessários do JSONL em disco (< 5 ms).
  - Cgroup wrapper no Linux (`systemd-run --user --scope` ou cgroup v2 direto) adiciona ~5–15 ms apenas quando `NYCODE_TOOL_MEMORY_LIMIT` está configurado explicitamente; `0 ms` quando não configurado.
- **Manutenção:** moderada — exige manter o índice de offsets de entradas evaporadas sincronizado com `SessionManager._rewriteFile()` / `SessionManager.open()` e tratar degradação limpa quando cgroup v2/systemd não estiver disponível (ex.: containers sem systemd).

---

## Riscos

1. **Quebra de `/tree`, `/fork` ou `/export` após evaporação de payloads em `fileEntries`:** se algum consumidor acessar `entry.message.content` diretamente sem passar pelo reidratador, verá um marcador vazio.
   - *Mitigação:* evaporar apenas quando `this.persist && this.sessionFile` é verdadeiro (nunca em sessões `inMemory`); armazenar `{ byteOffset, byteLength }` validado por `mtime`/`size` e fornecer reidratação transparente em `getEntries()` / `getBranch()` / `buildSessionProjection()` sempre que uma entrada evaporada entrar no caminho ativo.
2. **Incompatibilidade de cgroup em containers Docker ou WSL1:** `systemd-run --user` falha sem dbus/systemd ativo.
   - *Mitigação:* detectar disponibilidade uma única vez no startup (`probeCgroupSupport()`), degradar com aviso único em `diagnostico` (sem falhar a execução de `bash`, salvo se modo fail-closed for explicitamente pedido no futuro pelo Achado 19) e nunca aplicar cgroup a processos de hooks de permissão.
3. **Corrida na limpeza de `nycode-subagent-tree-*`:** remover um diretório ainda em uso por um subagente em background vivo.
   - *Mitigação:* no `session_shutdown`, remover apenas se o PID embutido no nome (`nycode-subagent-tree-<pid>-<hex>`) for o próprio processo atual **e** não houver background runs vivos vinculados à árvore; na varredura de órfãos, remover somente se `pid` não existe (`process.kill(pid, 0)` retorna `ESRCH`) e `mtime > 24h`.

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os comportamentos-alvo foram obtidos apenas das notas públicas de release (`CHANGELOG.md` e changelogs dos SDKs) e de `code.claude.com/docs/en/tools-reference`. Toda a implementação proposta constrói sobre as abstrações próprias do `nycode` (`SessionManager`, `RunRegistry`, `utils/shell.ts`, `extensions/subagent/nesting/`), sem copiar código proprietário da Anthropic.

---

## Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/core/session-manager.ts`:
  - Suporte a evaporação ociosa (`evictColdPayloads(minBytes = 65_536)`) para entradas atrás da última fronteira de `compaction` ou anuladas por `context_edit: null`, com reidratação transparente por offset em disco.
  - Em `buildSessionInfo` (`:803-860`): limitar o texto retido em `allMessages` (ex.: cap de 32 KiB por sessão na listagem padrão) e suportar leitura rápida cabeçalho + cauda quando busca full-text não é requisitada.
  - Em `mapWithConcurrency` (`:902-929`): adicionar retry curto com backoff exponencial em `EMFILE`/`ENFILE` e reduzir `MAX_CONCURRENT_SESSION_DISCOVERY_LOADS` de 64 para 32 (ou limite global compartilhado de FDs).
- `packages/coding-agent/src/core/agent-session.ts`: agendar timer `unref` de 30 s após `agent_settled` para chamar `sessionManager.evictColdPayloads()` (cancelado imediatamente no próximo `agent_start`).
- `packages/coding-agent/src/core/byte-lru-cache.ts` *(novo — < 120 linhas)*: cache LRU limitado por bytes (teto padrão `16 * 1024 * 1024` = 16 MiB) reutilizável por caches de edição/diff e `extensions/web/index.ts`.
- `packages/coding-agent/src/extensions/subagent/nesting/index.ts`: adicionar `cleanupTreeDir()` (no shutdown sem filhos ativos) e `pruneOrphanTreeDirs(root, now, maxAgeMs = 24h)` (chamado no `session_start` do root).
- `packages/coding-agent/src/extensions/run/shell.ts` e `registry.ts`:
  - Adicionar `MAX_LOG_BYTES` (padrão `1 * 1024 ** 3` = 1 GiB, configurável por `NYCODE_RUN_MAX_LOG_BYTES`); ao detectar `size > MAX_LOG_BYTES` em `pollOnce()` (ou via pipe contabilizador), encerrar o processo com `stopRun()` e registrar motivo no `RunRecord`.
  - Substituir `setInterval(..., 100)` em `RunRegistry.waitFor()` (`registry.ts:268-271`) por assinatura em `this.onFinish` + timer único de `timeoutMs`.
- `packages/coding-agent/src/utils/cgroup-memory.ts` *(novo — < 180 linhas)*: parser de tamanho (`512M`, `4G`, bytes), checagem de `NYCODE_TOOL_MEMORY_LIMIT` / `CLAUDE_CODE_TOOL_MEMORY_LIMIT` e `*_CGROUP_EXCLUDE`, e empacotamento de spawn via `systemd-run --user --scope -p MemoryMax=<bytes>` (ou cgroup v2 delegável) em Linux/WSL.
- `packages/coding-agent/src/core/tools/bash.ts`, `extensions/run/shell.ts` e `extensions/monitor/index.ts`: passar comando pelo wrapper opcional de `cgroup-memory.ts` quando configurado.

### Contrato

1. **Evaporação ociosa (`SessionManager.evictColdPayloads`):**
   - Só atua em sessões persistidas (`this.persist && this.sessionFile && this.flushed`).
   - Elegibilidade: entrada `type === "message"` com `role === "toolResult"` (ou contendo blocos `image` / texto > `64 KiB`), posicionada **antes** da última `compaction` no ramo ativo **ou** alvo de `context_edit` com `replacement === null`.
   - Substitui o payload pesado em memória por `{ kind: "reaped", byteOffset, byteLength, origChars }` mantendo `id`, `parentId`, `timestamp` e metadados de uso intactos.
   - `rehydrateEntry(id)` lê exatamente `[byteOffset, byteOffset + byteLength)` via `fs.open` + `read` e restaura o objeto original se `/tree`, `/fork` ou `/export` precisarem dele.
2. **Cache LRU de 16 MiB (`ByteLruCache`):**
   - `maxBytes = 16 * 1024 * 1024` (16 MiB). Toda inserção calcula `sizeBytes` (UTF-8 / `Buffer.byteLength`), despeja os itens menos recentes até `totalBytes + sizeBytes <= maxBytes`; item individual maior que `maxBytes` não é cacheado.
3. **Listagem anti-`EMFILE`:**
   - Máximo de 16 aberturas simultâneas de arquivo somando `list()` e `listAll()`; em `EMFILE`/`ENFILE`, realiza até 3 tentativas com backoff (50 ms, 150 ms, 400 ms).
   - `buildSessionInfo` respeita cap de 32 KiB em `allMessages` durante listagem padrão (evitando reter dezenas de MB de histórico de sessões fechadas).
4. **Limpeza de `nycode-subagent-tree-*`:**
   - No `session_shutdown` da sessão raiz (`depth === 0`): remove `nycode-subagent-tree-<pid>-*` pertencente ao processo atual se não houver subagentes vivos naquele diretório.
   - No `session_start` do root: remove qualquer `nycode-subagent-tree-<otherPid>-*` cujo `<otherPid>` não esteja vivo e tenha `mtime` > 24 h.
5. **Limite de memória cgroup (`NYCODE_TOOL_MEMORY_LIMIT` / `CLAUDE_CODE_TOOL_MEMORY_LIMIT`):**
   - Aceita sufixos `K`/`M`/`G` (base 1024, ex.: `4G` = `4294967296`, mínimo `64M`).
   - `NYCODE_TOOL_MEMORY_CGROUP_EXCLUDE` (alias `CLAUDE_CODE_TOOL_MEMORY_CGROUP_EXCLUDE`): lista separada por vírgula de prefixos/padrões de comando isentos.
   - Aplicado a `bash`, `run` e `monitor` no Linux/WSL; nunca aplicado a hooks `PreToolUse`/permissão.

### Passos

1. Implementar `ByteLruCache` (16 MiB) e aplicá-lo nos caches de conteúdo em memória (`extensions/web/index.ts` e caches de diff/edição aplicáveis).
2. Implementar rastreamento de offset de linha na escrita (`_persist`/`_rewriteFile`/`_loadEntries`) em `session-manager.ts`, adicionar `evictColdPayloads()` + reidratação sob demanda e conectar o timer ocioso de 30 s no `agent-session.ts`.
3. Endurecer `SessionManager.list()`/`listAll()`/`buildSessionInfo()` com cap de `allMessages`, teto de FDs simultâneos e retry `EMFILE`.
4. Implementar limpeza e poda de órfãos em `extensions/subagent/nesting/index.ts` ligadas aos eventos `session_start`/`session_shutdown` em `extensions/subagent/index.ts`.
5. Adicionar teto de log em disco em `extensions/run/shell.ts` e migrar `RunRegistry.waitFor()` para `onFinish`.
6. Implementar `utils/cgroup-memory.ts` e integrá-lo nos spawners de `bash.ts`, `run/shell.ts` e `monitor/index.ts`.

### Testes

- `packages/coding-agent/test/core/session-memory-reaping.test.ts`:
  - Cria sessão com `toolResult` de 500 KiB + `compaction`, dispara `evictColdPayloads()`, verifica queda efetiva do tamanho retido em memória e comprova que `buildSessionContext()` não muda e que `forkFrom()` / `export` reidrata integralmente a entrada original a partir do JSONL.
  - Testa `SessionManager.list()` sobre 200 arquivos JSONL garantindo concorrência de FD ≤ 16 e resiliência a erro `EMFILE` simulado.
- `packages/coding-agent/test/core/byte-lru-cache.test.ts`: evicção LRU estrita em 16 MiB e recusa de item individual > 16 MiB.
- `packages/coding-agent/test/extensions/subagent-nesting-cleanup.test.ts`: limpeza no shutdown do root e poda de diretórios órfãos com PID morto + mtime > 24 h (preservando diretórios de PIDs vivos).
- `packages/coding-agent/test/extensions/run-log-cap.test.ts`: processo escrevendo além de `MAX_LOG_BYTES` (configurado pequeno no teste, ex.: 64 KiB) é encerrado automaticamente e `waitFor()` resolve imediatamente via `onFinish` sem atraso de polling.
- `packages/coding-agent/test/utils/cgroup-memory.test.ts`: parsing de tamanhos (`512M`, `4G`, inválidos), exclusão via `CGROUP_EXCLUDE`, e fallback sem erro quando `systemd-run`/cgroup não existe.
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

N/A — Achado **Classe A**. Não altera prompts, schemas, outputs de ferramentas nem decisões do modelo (`0` tokens extras).

---

## Critério de aceite

1. Após 30 s ociosos, payloads > 64 KiB atrás de compactação ou `context_edit: null` são liberados da RAM e reidratados sob demanda sem perda de dados em `/tree`, `/fork` ou `/export`.
2. Caches de conteúdo em memória respeitam teto estrito de 16 MiB.
3. `SessionManager.list()` e `listAll()` limitam FDs simultâneos, toleram `EMFILE` e limitam retenção de `allMessages`.
4. Diretórios `nycode-subagent-tree-*` são removidos no shutdown e órfãos antigos são podados no startup.
5. `extensions/run/` impõe teto configurável de tamanho de log em disco e `waitFor()` não usa polling de 100 ms.
6. Em Linux/WSL, `NYCODE_TOOL_MEMORY_LIMIT` (e alias `CLAUDE_CODE_TOOL_MEMORY_LIMIT`) aplica teto cgroup aos comandos de `bash`/`run`/`monitor`, degradando de forma segura quando indisponível.
7. `npm run check`, `./test.sh` e `bench-pr` verdes.

---

## Rollback

- Em runtime: `NYCODE_IDLE_REAP_MS=0` desliga a evaporação ociosa; desdefinir `NYCODE_TOOL_MEMORY_LIMIT` desliga o wrapper cgroup; `NYCODE_RUN_MAX_LOG_BYTES=0` desliga o teto de log.
- Em código: `git revert <sha>` é limpo porque o formato JSONL em disco dos transcripts não muda.
