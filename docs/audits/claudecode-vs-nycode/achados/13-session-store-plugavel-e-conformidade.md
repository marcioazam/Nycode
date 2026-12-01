# Achado 13 — `SessionStore` Plugável, `TranscriptMirrorBatcher` e Suíte de Conformidade

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; camada de persistência fora da janela do modelo) |
| **Prioridade** | P3 |
| **Tamanho** | G |
| **Onda / PR proposto** | Onda 4 — `PR 4.1` (sujeita a ADR em `docs/ADR.md`; complementa [Achado 12](12-rpc-protocolo-bidirecional-e-sdk-prewarm.md)) |

---

## O que o Claude Code faz (com evidência)

Os Agent SDKs do Claude Code (`claude-agent-sdk-py-ref` `0.2.189` MIT; `claude-agent-sdk-ts-ref/examples/session-stores/*` `0.3.332`; `https://code.claude.com/docs/en/agent-sdk/session-storage`) oferecem persistência externa plugável para sessões stateless/distribuídas:

1. **Protocolo `SessionStore` enxuto (`claude-agent-sdk-py-ref/src/claude_agent_sdk/types.py:2066-2191`):**
   - Chave composta `SessionKey = { project_key, session_id, subpath? }` (onde `subpath` separa transcripts de subagentes, ex.: `"subagents/agent-1"`).
   - **2 métodos obrigatórios:** `append(key, entries)` e `load(key) -> entries | null`.
   - **4 métodos opcionais:** `list_sessions(project_key)` (com `mtime` em epoch-ms), `list_session_summaries(project_key)` (fast-path O(1) via `fold_session_summary` em `_internal/session_summary.py:1-232`), `delete(key)` (cascata em subkeys quando sem `subpath`) e `list_subkeys(key)`.
   - `InMemorySessionStore` embutido para testes e adaptadores de referência para Postgres (`JSONB` + `seq BIGSERIAL`), Redis (`RPUSH`/`ZSET`/`MULTI`) e S3 (`part-{epochMs13}-{rand6}.jsonl` imutável com download concorrente limitado a 16) em `claude-agent-sdk-ts-ref/examples/session-stores/{postgres,redis,s3}/`.
2. **Espelhamento resiliente (`_internal/transcript_mirror_batcher.py:46-219`, TS SDK `0.2.113`, `0.3.317`):**
   - `TranscriptMirrorBatcher` espelha entradas do transcript com dois modos de flush (`batched`: 500 entradas ou 1 MiB; `eager`: imediato para tailing em tempo real e durabilidade a crash), 3 tentativas com backoff (0,2 s / 0,8 s), sem retry após timeout de 60 s.
   - Em falha de escrita (ex.: disco cheio ou backend indisponível), emite evento estruturado `session_writes_lost` (`0.3.317`) / `MirrorErrorMessage` em vez de perder dados silenciosamente.
3. **Retomada stateless com redação de credenciais (`_internal/session_resume.py:1-623`):**
   - `materialize_resume_session` cria diretório `0700`, materializa o transcript do store e copia apenas o subconjunto seguro de credenciais/settings (removendo `refreshToken`).
4. **Suíte oficial de conformidade com 14 contratos (`testing/session_store_conformance.py:54-327`):**
   - Valida: (1) `append`→`load` deep-equal em ordem (tolerando reordenação de chaves como JSONB); (2) `load` inexistente retorna `null`; (3) múltiplos `append` preservam ordem; (4) `append([])` é no-op; (5) isolamento `subpath` vs principal; (6) isolamento por `project_key`; (7) `list_sessions` com `mtime` epoch-ms (`> 1e12`); (8) `list_sessions` exclui `subpath`; (9) `delete` principal idempotente; (10) `delete` principal faz cascata nos `subpath`; (11) `delete(subpath)` remove apenas aquele `subpath`; (12) `list_subkeys` retorna apenas subpaths da sessão; (13) `list_subkeys` exclui principal; (14) `list_session_summaries` round-trip opaco com `fold_session_summary`, relógio `mtime` alinhado a `list_sessions()`, imune a `subpath` e limpo no `delete`.

---

## Como o `nycode` faz

Inspeção direta em `packages/coding-agent/src/core/session-manager.ts` (`34ac275fc`):

1. **Acoplamento direto ao filesystem local (`:1068-1215,1926-2005`):**
   - `SessionManager` grava e carrega exclusivamente arquivos JSONL v3 locais (`openSync`, `writeFileSync`, `appendFileSync`, `readdir`, `createReadStream`) sob `~/.nycode/agent/sessions/<encoded-cwd>/` ou `--session-dir`.
   - Não existe interface `SessionStore` plugável para persistir/retomar sessões em bancos de dados (Postgres, SQLite remoto), Redis ou object storage (S3/GCS/R2).
2. **Persistência síncrona sem sinalização estruturada de perda (`:1183-1215`):**
   - `_appendEntry` chama `_persist(entry)` de forma síncrona e faz rollback em memória se lançar exceção, mas não existe `TranscriptMirrorBatcher` assíncrono nem evento estruturado `session_writes_lost` para alertar consumidores SDK/RPC/UI quando uma escrita assíncrona ou espelhamento falha.
3. **Listagem O(N × tamanho do arquivo) sem sidecar de resumo (`:803-860,952-985`):**
   - `SessionManager.list()` e `listAll()` precisam abrir e varrer os arquivos JSONL para extrair `firstMessage`, `name`, `messageCount` e `modified`, sem um contrato O(1) `listSessionSummaries` com dobra incremental (`foldSessionSummary`).
4. **Força própria do `nycode` a preservar:**
   - O formato JSONL v3 em árvore (`id`/`parentId`, `context_edit`, `label`, `compaction`, `branch_summary`, `usage`) é mais rico que o histórico linear padrão e deve ser tratado de forma transparente pela abstração `SessionStore` (entradas opacas com `type` preservado).

---

## Diferença concreta

| Capacidade | Claude Code Agent SDKs | `nycode` (`34ac275fc`) |
|---|---|---|
| Interface `SessionStore` plugável | Sim (`append`, `load`, + 4 opcionais) | Ausente (disco local hardcoded em `session-manager.ts`) |
| Espelhamento assíncrono (`batched`/`eager`) | `TranscriptMirrorBatcher` + retry + `session_writes_lost` | Ausente |
| Fast-path O(1) de listagem de sessões | `listSessionSummaries` + `foldSessionSummary` | Varredura JSONL em `buildSessionInfo` (`:803-860`) |
| Subkeys de subagentes sob mesma sessão | `SessionKey.subpath` + cascata em `delete` | Subagentes gravam arquivos avulsos ou `--no-session` |
| Suíte de conformidade para adaptadores | 14 contratos (`session_store_conformance.py:54-327`) | Ausente |

---

## Benefício

1. **Execução stateless em containers, CI, workers efêmeros e nuvem:** desacoplar `SessionManager` do disco local permite retomar sessões completas (inclusive árvores `/tree` e `/fork`) entre máquinas ou pods efêmeros via S3, Postgres ou Redis sem montar volumes compartilhados.
2. **Base limpa para apps de servidor/cliente (`apps/p2`, `apps/p3`) e integradores SDK:** backends customizados podem plugar seu próprio storage e validar aderência integral rodando uma única função `runSessionStoreConformance()`.
3. **Listagem instantânea O(1):** o fold incremental `foldSessionSummary` elimina a leitura integral de centenas de JSONLs ao abrir o picker `/resume` em armazenamentos remotos ou grandes diretórios locais.
4. **Durabilidade observável:** `session_writes_lost` evita que erros silenciosos de disco cheio ou rede deixem o operador acreditando que o histórico foi salvo.

---

## Custo

- **Tokens / turno:** `0`.
- **Latência:**
  - `0 ms` quando o usuário permanece no adaptador de disco local padrão (`LocalFileSessionStore`).
  - No modo `batched`, o espelhamento remoto roda fora do caminho crítico de cada turno (flush em lote ou no `session_shutdown`); no modo `eager`, adiciona a latência de 1 `append` ao backend escolhido por turno/mensagem.
- **Manutenção:** alta — adiciona uma camada pública de contrato (`SessionStore`) que exige versionamento estável (ADR), gestão de backpressure/falhas parciais no `TranscriptMirrorBatcher` e manutenção da suíte de 14 contratos. Por isso tem prioridade **P3** (Onda 4), após fechar segurança, custo/acerto e RPC.

---

## Riscos

1. **Divergência entre estado em memória e backend remoto em falhas intermitentes:** se `append` falhar após 3 retries, o transcript remoto fica truncado.
   - *Mitigação:* o batcher preserva ordem estrita (fila FIFO por chave), não reordena lotes após falha, emite `session_writes_lost` (com contagem de entradas perdidas, `key` e erro) para que UI/SDK notifiquem ou abortem conforme política do chamador, e mantém o disco local (quando habilitado) como fonte primária no modo espelho.
2. **Inflação de dependências em `packages/coding-agent`:** incluir clientes `pg`, `ioredis` ou `@aws-sdk/client-s3` no pacote principal violaria a política enxuta de dependências e supply-chain (`AGENTS.md`).
   - *Mitigação:* `packages/coding-agent` envia **apenas** a interface `SessionStore`, `InMemorySessionStore`, `LocalFileSessionStore`, `TranscriptMirrorBatcher`, `foldSessionSummary` e `runSessionStoreConformance` (zero dependências externas). Adaptadores Postgres/Redis/S3 ficam em `examples/session-stores/` ou pacotes separados opt-in.
3. **Vazamento de credenciais ao materializar sessões remotas:** copiar `auth.json` inteiro para um diretório de retomada pode expor refresh tokens em ambientes efêmeros.
   - *Mitigação:* se houver helper de materialização de retomada, gravar sempre em diretório `0o700` e nunca copiar segredos/tokens do host para o store remoto (o store persiste exclusivamente entradas de sessão).

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os 14 contratos comportamentais e o desenho de `SessionStore` / `TranscriptMirrorBatcher` foram especificados a partir da documentação pública (`code.claude.com/docs/en/agent-sdk/session-storage`) e do repositório `anthropics/claude-agent-sdk-python` (licença MIT). Toda a implementação TypeScript no `nycode` é escrita do zero sobre `SessionManager` e o formato JSONL v3 em árvore do `nycode`, sem portar código proprietário de `claude-agent-sdk-typescript`.

---

## Spec de execução

### Arquivos a tocar

- `docs/ADR.md`: registrar ADR definindo o contrato público `SessionStore` v1, garantias de ordenação/deep-equal, semântica de `session_writes_lost` e política de zero drivers externos em `coding-agent`.
- `packages/coding-agent/src/core/session-store/` *(novo diretório — 6 arquivos, todos < 400 linhas)*:
  - `types.ts`: `SessionKey`, `SessionStoreEntry`, `SessionListItem`, `SessionSummaryRecord`, `SessionStore` (`append`, `load`, e opcionais `listSessions`, `listSessionSummaries`, `delete`, `listSubkeys`).
  - `summary.ts`: `foldSessionSummary(prev, key, entries)` puro e incremental sobre entradas JSONL v3 (título, `firstMessage`, `messageCount`, `cwd`, `lastActivityMs`).
  - `memory-store.ts`: `InMemorySessionStore` implementando todos os 6 métodos (referência para testes e modo efêmero).
  - `file-store.ts`: `LocalFileSessionStore` encapsulando o layout JSONL local atual (`~/.nycode/agent/sessions/<encoded-cwd>/`) com sidecar opcional de resumo e escrita atômica.
  - `mirror-batcher.ts`: `TranscriptMirrorBatcher` com modos `batched` (500 entradas ou 1 MiB) e `eager`, 3 tentativas com backoff (`200 ms`, `800 ms`), timeout de 60 s sem retry pós-timeout, e callback `onWritesLost(event)`.
  - `conformance.ts`: `runSessionStoreConformance(makeStore, options)` implementando os 14 contratos comportamentais.
- `packages/coding-agent/src/core/session-manager.ts`: aceitar `mirrorStore?: SessionStore` e `mirrorFlushMode?: "batched" | "eager"` (espelhando toda entrada gravada em `_appendEntry` via `TranscriptMirrorBatcher`), além de `SessionManager.openFromStore(store, key)` e `SessionManager.listFromStore(store, projectKey)`.
- `packages/coding-agent/src/core/agent-session.ts` e `core/sdk.ts`: expor `sessionStore` e `sessionStoreFlush` em `CreateAgentSessionOptions` e propagar evento `session_writes_lost` em `AgentSessionEvent` (também visível em `--mode json` e `--mode rpc`).
- `packages/coding-agent/src/index.ts`: exportar `SessionStore`, `InMemorySessionStore`, `LocalFileSessionStore`, `TranscriptMirrorBatcher`, `foldSessionSummary` e `runSessionStoreConformance`.

### Contrato

1. **Interface `SessionStore`:**

   ```ts
   export interface SessionKey {
     readonly projectKey: string;
     readonly sessionId: string;
     readonly subpath?: string;
   }
   export interface SessionStore {
     append(key: SessionKey, entries: readonly SessionStoreEntry[]): Promise<void>;
     load(key: SessionKey): Promise<SessionStoreEntry[] | null>;
     listSessions?(projectKey: string): Promise<Array<{ sessionId: string; mtime: number }>>;
     listSessionSummaries?(projectKey: string): Promise<SessionSummaryRecord[]>;
     delete?(key: SessionKey): Promise<void>;
     listSubkeys?(key: SessionKey): Promise<string[]>;
   }
   ```

2. **Os 14 contratos obrigatórios de `runSessionStoreConformance`:**
   - Obrigatórios (`append`/`load`): (1) round-trip *deep-equal* preservando ordem; (2) `load` inexistente (sessão ou `subpath`) → `null`; (3) múltiplos `append` preservam ordem; (4) `append([])` é no-op; (5) `subpath` isolado do principal; (6) isolamento por `projectKey`.
   - Opcionais (`listSessions`): (7) lista sessões do projeto com `mtime` epoch-ms (`> 1e12`) e `[]` se inexistente; (8) exclui `subpath`.
   - Opcionais (`delete`): (9) `delete` principal é idempotente e faz `load` → `null`; (10) `delete` principal remove subkeys em cascata sem afetar irmãos/outros projetos; (11) `delete` com `subpath` remove apenas o subkey.
   - Opcionais (`listSubkeys`): (12) lista apenas subpaths daquela sessão; (13) exclui principal e retorna `[]` se inexistente.
   - Opcionais (`listSessionSummaries`): (14) persiste `data` opaco de `foldSessionSummary`, mantém `mtime` no mesmo relógio de `listSessions()` (`summary.mtime >= list.mtime`), ignora appends em `subpath` e limpa no `delete`.
3. **Semântica de `TranscriptMirrorBatcher`:**
   - `flushMode: "batched"` (padrão): dispara flush ao atingir `500` entradas, `1 MiB` serializado ou `flush()` explícito (`agent_settled` / `session_shutdown`).
   - `flushMode: "eager"`: dispara flush a cada `enqueue()`.
   - Retry: 3 tentativas com backoff `200 ms` e `800 ms`; timeout por tentativa de `60 s` (timeout não repete). Em falha definitiva, invoca `onWritesLost({ key, droppedCount, error })` e emite evento `session_writes_lost`.

### Passos

1. Publicar ADR em `docs/ADR.md`.
2. Criar `packages/coding-agent/src/core/session-store/{types,summary,memory-store,conformance}.ts` e validar `InMemorySessionStore` contra os 14 contratos.
3. Criar `file-store.ts` (`LocalFileSessionStore`) e validá-lo contra os mesmos 14 contratos.
4. Implementar `mirror-batcher.ts` (`TranscriptMirrorBatcher`) com cobertura de batching, modo `eager`, retry/backoff, timeout sem retry e emissão de `session_writes_lost`.
5. Integrar `sessionStore` e `sessionStoreFlush` em `SessionManager`, `AgentSession` e `createAgentSession()` mantendo comportamento padrão local inalterado.
6. Exportar a API pública e `runSessionStoreConformance` em `packages/coding-agent/src/index.ts`.

### Testes

- `packages/coding-agent/test/core/session-store-conformance.test.ts`: executa `runSessionStoreConformance` sobre `InMemorySessionStore` e `LocalFileSessionStore` (todos os 14 contratos), mais testes negativos verificando que violações de contrato (ex.: `mtime` em segundos em vez de ms, falha de cascata em `delete`, vazamento de `subpath` em `listSessions`) são pegas pela suíte.
- `packages/coding-agent/test/core/transcript-mirror-batcher.test.ts`: modos `batched` (500 entradas / 1 MiB) e `eager`, retry 0,2 s / 0,8 s, ausência de retry pós-timeout, preservação de ordem FIFO e emissão de `session_writes_lost`.
- `packages/coding-agent/test/core/session-manager-store.test.ts`: ciclo completo criar sessão → espelhar no `InMemorySessionStore` → `SessionManager.openFromStore()` preservando árvore v3 (`context_edit`, `compaction`, `label`, `branch_summary`).
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

N/A — Achado **Classe A**. Persistência pura fora do contexto do modelo (`0` tokens extras, nenhuma alteração em prompt, schema ou loop agêntico).

---

## Critério de aceite

1. ADR aprovado e registrado em `docs/ADR.md`.
2. `InMemorySessionStore` e `LocalFileSessionStore` passam 14/14 contratos em `runSessionStoreConformance`.
3. `TranscriptMirrorBatcher` suporta `batched` e `eager`, retry controlado e emite `session_writes_lost` em falha definitiva.
4. `SessionManager.openFromStore()` restaura integralmente uma sessão JSONL v3 em árvore a partir de um `SessionStore`.
5. Zero dependências externas de banco/cloud adicionadas ao `packages/coding-agent/package.json`.
6. `npm run check`, `./test.sh` e `bench-pr` verdes.

---

## Rollback

- `sessionStore` é 100% opt-in; sessões locais padrão não sofrem alteração de formato.
- Reversão limpa via `git revert <sha>` sem migração de arquivos de sessão existentes.
