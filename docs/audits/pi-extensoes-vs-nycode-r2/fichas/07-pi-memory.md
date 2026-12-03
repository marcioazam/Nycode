# Ficha 07 — pi-memory (0.4.2)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-memory@0.4.2` (`jayzeng/pi-memory`, `head_oid: 8427274661`)
- **Autor / Licença**: Jay Zeng (`jayzeng`) / `MIT` (`package.json:22-23`, `LICENSE:1-21`)
- **Tarball / Integridade**: `sha256: ac4826a4b16bb75e81871aa4ccaccb7701fd09cbd7ed6bf785ad99bd3ca60e3f` (`tar_regular_files: 6`, `extracted_files: 6`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/07-pi-memory/pkg/package/`
- **Categoria / Score R2**: `memoria` / `60.78`
- **Manifesto Pi (`package.json:17-21`)**: `{"extensions": ["./index.ts"]}`; `dependencies` diretas: `0` (mas depende em runtime do binário externo `qmd` para busca); **lifecycle script**: `"postinstall": "node scripts/postinstall.cjs"` (sinalizado `high` pelo `grego.py`).
- **Reconciliação de arquivos (6 arquivos regulares; 2 arquivos de código, 2.473 LOC; 2 docs; 2 auxiliares)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Código completo da extensão (`index.ts`) | 1 | 2.431 | **100% lido linha a linha** (`L1-2431`) |
| Script de lifecycle (`scripts/postinstall.cjs`) | 1 | 42 | **100% lido linha a linha** (`L1-42`) |
| Metadados e licença (`package.json`, `LICENSE`, `README.md`, `CHANGELOG.md`) | 4 | — | `package.json:1-68` e `LICENSE:1-21` lidos na íntegra; docs reconciliados |

## 2. Função, Arquitetura e Superfície Pi

Extensão de memória em Markdown plano armazenada globalmente em `~/.pi/agent/memory/` (`MEMORY.md`, `SCRATCHPAD.md`, `daily/YYYY-MM-DD.md` e `recovery/*.json`), com busca delegada ao executável externo `qmd` (`@tobilu/qmd`).

- **Ferramentas registradas (7)** em `index.ts:1635-2430`: `memory_write`, `scratchpad`, `memory_read`, `memory_forget`, `memory_restore`, `memory_search`, `memory_status`.
- **Comandos registrados**: `0`
- **Hooks Pi (5)** em `index.ts:1428-1632`: `session_start`, `session_shutdown`, `input`, `before_agent_start`, `session_before_compact`.
- **Comportamento relevante**:
  - **Injeção de contexto (`index.ts:780-869,1540-1584`)**: injeta até `16.000` caracteres por turno no `systemPrompt` combinando `SCRATCHPAD.md`, log diário de hoje e ontem, `MEMORY.md` e (no modo `per-turn`) resultados de busca `qmd`. O modo padrão `stable` tira snapshot em checkpoints (`session_start`, `session_before_compact`, escrita `long_term`, virada de dia) para preservar prefix cache KV (`index.ts:1385-1420`).
  - **Resumo oculto de saída (`index.ts:419-487,1465-1529`)**: em `session_shutdown`, executa uma chamada LLM adicional (`complete()` com até `80.000` chars de transcrição e timeout de 10s) para resumir a sessão no log diário — custo extra de tokens e latência no encerramento.
  - **Exclusão recuperável (`index.ts:675-774,2046-2213`)**: `memory_forget` grava um registro JSON em `recovery/<uuid>.json` antes de remover blocos, permitindo desfazer via `memory_restore`.
  - **Dependência operacional em `qmd` (`index.ts:877-1351`)**: dispara `execFile("qmd", ...)` em background para `collection add`, `update` (timeout 30s) e `embed` (timeout 10 min, podendo baixar modelos de embedding externos).

## 3. Trechos Técnicos Relevantes

### 3.1 Snapshot KV-cache estável e injeção de até 16 KB no `systemPrompt`

```ts
// ~/source/pi-ext-ref-r2/07-pi-memory/pkg/package/index.ts:1551-1563
const today = todayStr();
const needsRefresh = memorySnapshot === null || snapshotDirty || snapshotTakenOnDate !== today;
if (needsRefresh) {
  const reason =
    memorySnapshot === null ? "before_agent_start" : snapshotDirty ? "long_term_write" : "day_rollover";
  refreshMemorySnapshot(reason);
}
memoryContext = memorySnapshot ?? "";
```

### 3.2 Script `postinstall` que altera `git config core.hooksPath`

```js
// ~/source/pi-ext-ref-r2/07-pi-memory/pkg/package/scripts/postinstall.cjs:28-32
spawnSync("git", ["config", "core.hooksPath", ".githooks"], {
  cwd: packageRoot,
  stdio: "ignore",
  shell: process.platform === "win32",
});
```

### 3.3 Escrita direta sem sanitização de segredos ou prompt injection

```ts
// ~/source/pi-ext-ref-r2/07-pi-memory/pkg/package/index.ts:1735-1737
const separator = existing.trim() ? "\n\n" : "";
const stamped = `<!-- ${ts} [${sid}] -->\n${content}`;
fs.writeFileSync(MEMORY_FILE, existing + separator + stamped, "utf-8");
```

Qualquer texto produzido pelo modelo (inclusive segredos ou payloads de prompt injection) é gravado diretamente em `MEMORY.md` sem bloqueio, redação, permissão `0o600` ou fila de mutação, sendo reinjetado no `systemPrompt` nas sessões seguintes.

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `1` high (`npm-lifecycle-script`: `postinstall` executa `node scripts/postinstall.cjs`), `3` medium (`pi-package-manifest`, `pi-extension-code` e `spawns-process` em `package/index.ts:26`), `1` low (`network-hosts`: `github.com` apenas em string de instrução `QMD_REPO_URL` na linha `1012`).
- **Auditoria do `postinstall`**: `scripts/postinstall.cjs:12-37` limita `git config core.hooksPath .githooks` a checkouts fora de `node_modules` que possuam `.githooks`, mas ainda assim é um script `postinstall` ativo em pacote publicado.
- **Lacunas reais de segurança na memória**:
  - **Zero proteção contra persistência de segredos ou prompt injection**: escreve direto no `MEMORY.md` e nos logs diários e reinjeta no `systemPrompt`.
  - **Escopo global sem isolamento de projeto**: todos os projetos compartilham o mesmo `~/.pi/agent/memory/`, permitindo vazamento de contexto entre repositórios.
  - **Chamada LLM oculta no `session_shutdown`**: envia até 80 KB da conversa ao provedor ao sair sem confirmação explícita por sessão.
  - **Spawns de `qmd`**: executa binário externo resolvido via `PATH` (`index.ts:894-946`), com `qmd embed` disparando downloads de modelos externos em background.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead fixo de declarações das **7 ferramentas**: ~**900–1.100 tokens/turno** só em descrições e parâmetros TypeBox (`index.ts:1635-2430`; o inventário de `136` mede apenas strings curtas selecionadas).
  - Injeção no `systemPrompt`: até `16.000` chars (~**4.000 tokens/turno**) de `SCRATCHPAD.md` + logs diários + `MEMORY.md`.
  - Custo oculto adicional em `session_shutdown` pela chamada `complete()` sobre até `80.000` chars (~20k tokens de entrada).
- **Latência**: detecção de `qmd` no `session_start` (até 15s), buscas `qmd` (30ms keyword, 2s semantic, 10s deep, timeout 60s), e atraso de até 10s no encerramento da sessão pelo exit summary.
- **Manutenção**: 2.431 LOC em um único arquivo monolítico acoplado a CLI externa de terceiros (`@tobilu/qmd`) que precisa de workarounds específicos para shims do Windows (`resolveQmdJsPath`, `index.ts:887-928`).

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` (`package.json:23`, `LICENSE:1-21`).
- **Viabilidade**: permissiva, mas sem lacunas relevantes que justifiquem adoção.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-memory@0.4.2` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Superfície de ferramentas | **7 ferramentas** separadas (`memory_write`, `scratchpad`, `memory_read`, `memory_forget`, `memory_restore`, `memory_search`, `memory_status`). | **Muito mais enxuto**: **1 única ferramenta** consolidada `memory` (`save`/`read`/`search`/`delete`/`list`) em `packages/coding-agent/src/extensions/memory/index.ts:670-706` (`PR #464`). |
| Busca e indexação | Exige binário externo `qmd` + downloads de modelos (timeout 10 min). | **Zero binários externos**: espelho SQLite FTS5 local (`node:sqlite`, WAL, `0o600`, dual `porter` + `trigram`, boost por `paths`, busca por seção `slug#section`) em `PR #464 (packages/coding-agent/src/extensions/memory/fts-index.ts:1-627)`. |
| Isolamento e segurança na escrita | Diretório global único `~/.pi/agent/memory/`; `fs.writeFileSync` sem scanner nem permissões restritas. | **Muito superior**: isolamento por projeto via `projectSlug(repoRoot)` (`memory/index.ts:69-92`), fila `withFileMutationQueue`, escrita atômica `0o600`, scanner anti-segredos/anti-injeção/Unicode invisível + redação `<private>` em `PR #464 (memory/content-scanner.ts, core/permissions/content-safety.ts)` e `STANDING.md` só-usuário em `PR #464 (memory/standing.ts:1-173)`. |
| Estabilidade de prefix cache | Snapshot em memória (`index.ts:1385-1420`), mas injeta até 16 KB de arquivos brutos. | **Mais eficiente**: cache via `statToken` (`memory/index.ts:521-538`) injetando apenas o índice `MEMORY.md` via `addPromptSection` (`L595-607`), mantendo o prefixo enxuto e byte-estável. |

## 8. Veredito, Ação e Classe

- **Ação**: **JÁ COBERTO MELHOR**
- **Classe**: **C**
- **Justificativa objetiva**: A extensão nativa de memória do Nycode (`main` + PR #464) supera `pi-memory` em todas as dimensões críticas: 1 ferramenta consolidada em vez de 7, busca SQLite FTS5 nativa sem binário externo `qmd`, isolamento por repositório, scanner obrigatório contra segredos e prompt injection na escrita, `STANDING.md` protegido contra o modelo e zero chamadas LLM ocultas no encerramento da sessão.
