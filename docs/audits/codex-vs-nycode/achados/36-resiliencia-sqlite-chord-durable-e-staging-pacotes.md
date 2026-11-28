# Achado 36 — Resiliência SQLite (`chord`/`durable`), Staging Atômico de Pacotes e Rotação de Logs (`apps/p3`)

- **Classificação**: **Classe B** (altera configuração de pragmas SQLite WAL/DELETE, rotação/quarentena automática de DBs, lock/staging de `package-manager-cli.ts` e rotação de logs — muda comportamento operacional e de armazenamento em disco; requer suíte completa Chord/Durable/CI e eval de estabilidade).
- **Prioridade no backlog**: #19 (Classe B — **P2**).

## 1. Como o Codex faz

1. **Orçamento físico de logs SQLite e checkpoint PASSIVE**: `codex-rs/state/src/runtime/logs_maintenance.rs:11-96` monitora `(page_count - freelist_count) * page_size <= 64 MiB` (`LOG_DATABASE_BUDGET_BYTES`), reduz retenção iterativamente quando necessário e roda `PRAGMA wal_checkpoint(PASSIVE)`.
2. **Validação `PRAGMA quick_check(1)` limitada por orçamento e quarentena**: `codex-rs/state/src/sqlite/validation.rs:33-76` roda `quick_check(1)` limitado via `set_progress_handler(1_000, deadline)` (`100 ms`), fazendo backup `.sqlite`/`-wal`/`-shm` para quarentena se detectar corrupção.
3. **Detecção NFS (`DELETE` + `synchronous=EXTRA`) e `auto_vacuum = INCREMENTAL`**: `codex-rs/state/src/sqlite.rs` e `connection.rs` usam `DELETE` + `EXTRA` quando o diretório reside em NFS/remote mount e ligam `auto_vacuum = INCREMENTAL` na criação de novos bancos.
4. **Staging/rollback atômico de marketplace, retry Windows `EPERM`, URL Git segura e log rotativo**: `marketplace_upgrade/activation.rs:125-210` move o ativo para backup antes do rename e reverte em falha; `release_pruning.rs` move releases antigas para `.retired.*` antes de `rmSync`; `prepare_install_windows.rs` retenta `rename` `EPERM`/`EBUSY` (`100 x 50ms`); `marketplace_policy.rs` proíbe `\` em userinfo de URL Git e impõe allowlist corporativa; `stderr_log.rs` rotaciona em `1 MiB` + cauda `256 KiB`.

## 2. Como o `nycode` faz

1. **SQLite em `packages/chord` e `packages/durable`**:
   - `SqliteTelemetry` (`packages/chord/src/telemetry-sqlite/index.ts:113-139`) purga `telemetry_spans`/`metrics` apenas por idade (`cutoff = Date.now() - this.#retention`), sem teto em bytes ou checkpoint PASSIVE periódico — surtos em < 7 dias crescem ilimitadamente.
   - `openNodeSqliteDatabase` (`packages/chord/src/sqlite/node.ts:208-232`) fixa incondicionalmente `PRAGMA journal_mode = WAL` e `synchronous = NORMAL` mesmo quando o caminho está em NFS/FUSE/SMB (apesar de `packages/durable/src/env/node-watch.ts:63-76` já ter lista `UNRELIABLE_FILE_SYSTEMS` via `statfs`!), sem `quick_check(1)` no open e sem `auto_vacuum = INCREMENTAL`.
2. **Pacotes/Self-Update e logs `apps/p3`**:
   - `pruneManagedReleases` e `runManagedSelfUpdate` (`packages/coding-agent/src/package-manager-cli.ts:162-271`) removem releases in-place com `rmSync`, renomeiam `stageDir` sem retry Windows `EPERM`, e `DefaultPackageManager.updateGit` roda `reset --hard`/`npm install` sobre `targetDir` ativo; `git.ts` não bloqueia `\` em userinfo; `apps/p3/src/supervisor.ts:39-70` grava `logs/server.log` em append ilimitado.

## 3. Diferença Concreta

Enquanto os pacotes `chord`, `durable`, `package-manager` e `apps/p3` foram desenhados mais enxutos em schema que os 6 SQLites do Codex (`C-15`), faltam exatamente as salvaguardas operacionais de disco/NFS/rename atômico contra corrupção em edge-cases de produção.

## 4. Benefício e Custo

- **Benefício**: impede corrupção de WAL em mounts NFS/SMB/FUSE, protege contra estouro de disco em telemetria ou loops de restart do `p3`, recupera sessões após banco corrompido via backup automático, e elimina falhas de self-update por lock de antivírus no Windows ou interrupção de rede em `updateGit`.
- **Custo em tokens**: `0` tokens no harness.
- **Custo em latência**: `< 5 ms` típicos (`quick_check(1)` limitado por deadline curto no startup).
- **Custo de manutenção**: médio (~180 linhas distribuídas entre `packages/chord/`, `durable/`, `package-manager*` e `apps/p3/`).

## 5. Riscos e Licença

- **Riscos**: `PRAGMA auto_vacuum = INCREMENTAL` só tem efeito antes de criar tabelas em novos bancos (bancos existentes permanecem inalterados até recriação); em `apps/p3`, truncar `server.log` mantendo fd aberto ou rotacionando para `.previous` exige cuidado no `spawn`.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); API `node:sqlite` / `node:fs` nativa Node 24/26.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/chord/src/sqlite/node.ts` e `packages/chord/src/telemetry-sqlite/index.ts`: habilitar `auto_vacuum = INCREMENTAL` em bancos novos, detectar mounts remotos para usar `DELETE`+`EXTRA`, rodar `quick_check(1)` budgeted com backup de quarentena, e adicionar `maxBytes` / checkpoint PASSIVE no `#drain`.
  - `packages/coding-agent/src/package-manager-cli.ts` e `core/package-manager.ts`: `.retired.*` antes de `rmSync`, retry backoff `EPERM`/`EBUSY` no `renameSync`, staging/backup com rollback no `updateGit`, validação anti-`\` em userinfo Git.
  - `apps/p3/src/supervisor.ts`: rotação `server.log` -> `server.log.previous` em `1 MiB`.
- **Testes unitários e de integração**:
  - Suítes `packages/chord`, `packages/durable` (após `npm run build`), simulação de SQLite truncado acionando quarentena automática, teste de staging rollback e checagem `cd apps/p2 && npm run check`.
- **Plano de Eval (Classe B — infraestrutura)**:
  - **Nota sobre referências**: não envolve LLM; validar via `./test.sh` completo, suites `chord`/`durable` construídas e stress benchmark em loop simulado de spans (`100k` spans não excedem budget).
  - **Critério de aprovação**: `0` falhas nas suítes Chord/Durable/coding-agent, orçamento de disco respeitado sob carga contínua.
- **Critério de aceite**: `npm run check` + `npm run build` + `./test.sh` + novos testes de corrupção/rollback verdes.
- **Rollback**: configurar pragmas e staging via feature options preservando modo legado como fallback.
