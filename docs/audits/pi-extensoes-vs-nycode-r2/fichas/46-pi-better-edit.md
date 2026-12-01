# Ficha 46 — pi-better-edit (2.21.2)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#46` | `46-pi-better-edit` | Score `48.22` | Categoria: `edit-ast`
- **Pacote npm:** `pi-better-edit@2.21.2` | Repositório: `Rianico/pi-better-edit` | `head_oid`: `793250fba3`
- **Tarball local:** `~/source/pi-ext-ref-r2/46-pi-better-edit/pkg` | `tarball_sha256`: `df95e0f9a24823ced35553c3e037b92938c9f32d893e882c1a9a1619b9da5495`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `132` arquivos regulares extraídos (`reconciled_100pct: true`), `118` arquivos de código TS (`29.550` LOC: `package/index.ts` + `package/src/**/*.ts`), `11` docs/prompts (`9` templates sob `package/prompts/*.md` totalizando 8.648 B + `package/README.md` + `package/CHANGELOG.md`), `3` arquivos ignorados (`package/package.json`, `package/LICENSE`, `package/dist/index.js` com 17.467 L).
- **Prova de leitura (100% do código runtime):** lidos integralmente **118/118** arquivos `.ts` (`29.550/29.550` LOC), todos os `9` arquivos em `package/prompts/*.md`, `package/package.json`, `package/LICENSE` e `package/README.md`, além da verificação da origem exata em `package/src/` dos achados do bundle `package/dist/index.js`.
- **Dependências npm (`package/package.json`):** `diff`, `file-type`, `unbash`, `xxhash-wasm` (e `web-tree-sitter` como `optionalDependencies`). Manifesto Pi: `extensions: ["./dist/index.js"]`.

## 2. Função, Arquitetura e Superfície Pi

`pi-better-edit` substitui as ferramentas embutidas `read` e `edit` do Pi por um motor de edição ancorado por hashes de 4 caracteres por linha (`HASH│conteúdo`), com banco SQLite local (`node:sqlite` do Node 24) para leases MVCC, rebase automático em arquivos modificados externamente, `undo_last_edit` persistido em disco e reescrita automática de saídas de `bash`/`write` em formato ancorado.

- **Arquitetura:**
  - **Identidade de âncoras (`package/src/hashline/hash-identity.ts:L77-L360`):** gera tags base62 de 4 caracteres sobre bytes brutos da linha via `xxhash-wasm`, reservando grafias puramente numéricas para evitar colisão com números de linha.
  - **Armazenamento MVCC (`package/src/hash-store.ts:L377-L587`, `package/src/store-kernel/`):** esquema v12 em SQLite (`node:sqlite`) guardando leases de leitura, versões de arquivo e tabela `file_undo` com snapshots completos (`content`/`raw_pre`) para rollback.
  - **Rebase e mutações (`package/src/hashline/patience-pairing.ts:L80-L590`, `lease-resolve.ts:L75-L214`, `mutation-engine/pipeline.ts:L1223-L1364`, `cut-repair.ts:L1-L162`):** pareamento Patience LIS + LCS para rebasing quando o arquivo mudou fora da sessão; suporte a `text_ref` (copy/cut entre faixas/arquivos) com WAL `cut_intent` para recuperação de crash.
  - **Expansão AST e visibilidade Unicode (`package/src/read-expansion/`, `package/src/edit-diff.ts:L80-L92`, `package/src/file-content/invisible.ts`):** quando `web-tree-sitter` está disponível, expande leituras até limites de nó AST; no diff de `edit`, exibe sub-linhas com marcadores `^` apontando codepoints invisíveis.
  - **Intercepção de `write` e `bash` (`package/src/lifecycle-hooks/index.ts:L488-L1629`, `write-hook.ts:L79-L123`, `search-hook.ts:L16-L29`):** bloqueia `write` se o texto contiver hashes ecoados; injeta `-n`/`--line-number` em comandos `grep`/`rg` no `bash`; faz parsing AST de comandos `bash` via `unbash` para reescrever `stdout` de comandos somente-leitura no formato `HASH│conteúdo` validando contra o disco.
- **Superfície Pi:**
  - **Tools registradas (3):** `read` (`package/src/read.ts:L399-L820`), `edit` (`package/src/edit.ts:L63-L123` + `edit-tool.ts:L1-L105`), `undo_last_edit` (`package/src/edit-undo.ts:L544-L798`).
  - **Comandos slash (1):** `/pi-better-edit` (`package/src/integrations/pi-lens/command.ts:L561-L596`).
  - **Hooks Pi (4):** `session_start` (inicia prefetch de gramáticas WASM), `session_shutdown`, `tool_call` (guards de `write` e injeção em `bash`), `tool_result` (auto-read de `write` e reescrita de `bash`).

## 3. Trechos Técnicos Relevantes

### Download silencioso de gramáticas `.wasm` no GitHub em runtime (`package/src/read-expansion/grammar-cache.ts:L113-L129`)

```ts
async function fetchVerified(
  entry: GrammarManifestEntry,
  options: GrammarCacheOptions,
): Promise<Uint8Array | undefined> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") return undefined;
  try {
    const response = await fetchImpl(entry.url, {
      signal: AbortSignal.timeout(FETCH_HARD_TIMEOUT_MS),
    });
    if (!response.ok) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return sha256Hex(bytes) === entry.sha256 ? bytes : undefined;
  } catch {
    return undefined;
  }
}
```

Disparado em `session_start` (`package/src/read.ts:L391-L394` -> `ast-provider.ts:L343-L354`) quando `web-tree-sitter` está presente, baixando artefatos binários de releases do GitHub (`grammar-manifest.ts:L25-L56`). Embora verifique SHA-256 fail-closed, viola o princípio de operação offline/determinística sem downloads silenciosos de rede na inicialização.

### Contenção SQLite bloqueando a thread principal via `Atomics.wait` (`package/src/store-kernel/busy.ts:L29-L32`)

Sob contenção de escrita em `hash-store.sqlite`, o núcleo faz espera síncrona na event loop usando `Atomics.wait` por até ~4,3 s, congelando a TUI e streaming concorrente durante o backoff.

### Persistência em texto claro do conteúdo de arquivos editados (`package/src/hash-store.ts:L377-L587`)

A tabela `file_undo` grava cópias integrais (`content`/`raw_pre`) de qualquer arquivo editado (incluindo `.env` ou segredos locais) em banco SQLite com umask padrão (sem `0o600`), criando uma cópia persistente fora do controle do `.gitignore`.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `3` medium (`pi-package-manifest`, `pi-extension-code` em `package/dist/index.js:L1`, `spawns-process` em `package/dist/index.js:L14987`), `1` low (`network-hosts: github.com` em `package/dist/index.js:L1`).
- **Auditoria em fonte dos achados e riscos manuais:**
  - `spawns-process` (`package/dist/index.js:L14987` = `package/src/bash-display-transform.ts:L1,L18-L50`): executa `execFile` sobre allowlist fixa (`cat -A`/`-vet`, `od -c`, `xxd`, `hexdump -C`) com timeout de 5 s em `mkdtemp`, mas resolvendo binários via `PATH`.
  - `network-hosts: github.com` (`package/src/read-expansion/grammar-manifest.ts:L25-L56`, `grammar-cache.ts:L113-L129`): tráfego de saída silencioso no `session_start` para baixar gramáticas `.wasm` do GitHub (SHA-256 verificado).
  - **Vazamento de segredos em disco:** `file_undo` persiste conteúdo bruto de arquivos editados em SQLite sem permissão restrita `0o600` e sem filtro de arquivos sensíveis.
  - **Superfície de parsing de shell:** interceptar `bash` via `unbash` e injetar flags `-n`/`--line-number` em `grep`/`rg` cria risco de quebra sutil em pipelines complexos.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** `2.511` tokens estáticos em schemas/descrições (`2026-11-30-inventario-50.json`), mais imposto variável pesado em **todo `tool_result`** de `read` e `bash` reescrito: cada linha ganha prefixo de 5 bytes (`XXXX│`, +1 a +2 tokens por linha). O próprio piloto A/B independente da extensão irmã `#47 pi-hashline-readmap` (`docs/tool-ab-pilot/verdict.md`, 208 rodadas) mediu aumento de **+105% a +249% em tokens de entrada** e **+44% a +100% em custo** sem ganho de precisão em modelos modernos.
- **Latência:** overhead por linha (`xxhash-wasm`), escrita/leitura SQLite em cada `read`/`edit`/`write`, parsing `unbash` em todo `bash` e bloqueio síncrono via `Atomics.wait` sob contenção.
- **Manutenção:** **29.550 LOC** em 118 arquivos TS + esquema SQLite v12 + 4 deps de runtime (`diff`, `file-type`, `unbash`, `xxhash-wasm`) + dependência do módulo experimental `node:sqlite`. Complexidade desproporcional para um protocolo de edição proprietário.

## 6. Licença e Viabilidade Jurídica

- Licença **MIT** verificada em `package/package.json:L24` (`rianico`) e `package/LICENSE:L1-L21` (`Copyright (c) 2026 RimuruW and Yugimob`).

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-better-edit@2.21.2` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Edição de arquivos e concorrência | 29.550 LOC, hashes 4-char, SQLite v12 MVCC + `Atomics.wait` | `packages/coding-agent/src/core/tools/edit.ts:L1-L220` + `edit-diff.ts:L11-L260` (CRLF/LF, normalização fuzzy, multi-edit) + PR #464 (`packages/coding-agent/src/core/tools/file-mutation-queue.ts:L41-L82` `withOrderedFileMutationQueues`) | `nycode` + PR #464 resolve edição e concorrência com 0 tokens extras por linha e sem banco SQLite |
| Rollback / Undo | `undo_last_edit` gravando arquivos completos em SQLite sem `0o600` | `packages/coding-agent/src/extensions/git-checkpoint/index.ts:L1-L631` (shadow git fiel em bytes, `/rewind`, respeita `.gitignore`/`.git/info/exclude`) | Shadow git nativo do `nycode` é mais seguro, mais completo e não vaza `.env` |
| Gramáticas Tree-sitter | Download runtime de `.wasm` via GitHub no `session_start` | `packages/coding-agent/src/extensions/syntax-check/index.ts:L1-L170` + PR #464 (`packages/coding-agent/src/extensions/syntax-check/provenance.ts:L1-L60`) sobre `@vscode/tree-sitter-wasm` empacotado localmente | `nycode` é 100% offline sem egress silencioso |
| Detecção de Unicode invisível | Sub-linhas `^` apenas no diff após `edit` (`src/edit-diff.ts:L80-L92`) | PR #464 (`packages/coding-agent/src/extensions/content-guards/index.ts:L106-L142` + `core/permissions/content-safety.ts:L69-L92`) detectando Unicode invisível em `read` e `web_fetch` | PR #464 já cobre a fronteira de entrada onde a injeção realmente entra |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. Embora tecnicamente sofisticado, `pi-better-edit` introduz 29.550 LOC, banco SQLite v12 com spin-wait síncrono (`Atomics.wait`), persistência de arquivos inteiros em texto claro sem `0o600`, download silencioso de `.wasm` do GitHub no `session_start` e imposto pesado de tokens em todo `read`/`bash` (`+105%` a `+249%` segundo benchmarks A/B de hashline). Edição, fila de mutação, rollback seguro, Tree-sitter offline e detecção de Unicode invisível já estão cobertos com menor custo e risco no `nycode` (`main` + PR #464).
