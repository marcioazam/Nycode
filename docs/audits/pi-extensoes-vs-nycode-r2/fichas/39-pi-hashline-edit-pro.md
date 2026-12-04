# 39 — `pi-hashline-edit-pro` (`39-pi-hashline-edit-pro`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-hashline-edit-pro@7.2.1` (`YuGiMob/pi-hashline-edit-pro`, commit `aae35f5e7f`)
- **SHA-256 (tarball)**: `a3e0ff4e12804817fb3b66c7420480f7dc12debcb6fab1160b18829835b0f25f`
- **Score de ranking**: `51.11`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `107` arquivos totais (`60` arquivos TypeScript somando `18.851` LOC, `31` docs/tool-prompts, `16` ignorados — incluindo `package/src/hashline/anchor-table.json` de `6,76 MB` em linha única e `12` binários `tree-sitter-*.wasm` somando `~11,2 MB`).
- **Superfície Pi declarada**: `12` chamadas `registerTool` (`9`–`10` ferramentas ativas: `read`, `outline`, `replace`, `replace_match`, `insert`, `copy`, `move`, `grep`, `undo_last_change`, desativando o `edit` embutido), `2` comandos (`/hashline-config`, `/clear-anchors`), `11` eventos de hook.
- **Dependências runtime**: `4` dependências (`diff`, `file-type`, `web-tree-sitter`, `xxhash-wasm`), além de `node:sqlite`.
- **Prova de leitura**: leitura integral de `package/package.json`, `package/LICENSE` (`1-21`), `package/src/outline/vendor/wasm/LICENSES.md`, `package/src/index.ts`, `package/src/fs-write.ts` (`1-245`), `package/src/hash-store.ts` e dos módulos de `package/src/tools/`, `package/src/hashline/` e `package/src/outline/`.

## 2. Função, Arquitetura e Superfície Pi

O pacote substitui integralmente o fluxo `read`/`edit`/`grep` do Pi por um paradigma de edição baseado em hashes por linha ("hashlines") mais outline AST via `web-tree-sitter` e histórico local de undo em `node:sqlite`:

1. **Paradigma hashline (`package/src/hashline/`, `package/src/tools/`)**: anexa âncoras curtas geradas com `xxhash-wasm` + tabela pré-computada de `6,76 MB` (`anchor-table.json`) a cada linha retornada em `read` e `grep`, obrigando o modelo a usar `replace`/`replace_match`/`insert`/`copy`/`move` por âncora em vez de `oldText`/`newText`.
2. **Outline via WASM (`package/src/outline/`)**: carrega `12` gramáticas `tree-sitter-*.wasm` (`~11,2 MB`) para listar símbolos.
3. **Camada de escrita atômica e guarda TOCTOU entre processos (`package/src/fs-write.ts:18-37,146-242`)**: componente isolado e excelente que implementa escrita verdadeiramente atômica com validação de identidade do arquivo (`dev`, `ino`, `mtimeMs`, `size`) imediatamente antes de gravar, preservação de hardlinks (`nlink > 1`) com `O_NOFOLLOW`, resolução segura de symlinks com limite de loops, criação exclusiva `open(tmp, "wx", 0o600)` + `chmod(origMode)` + `sync()` + `rename()` e fallback controlado para `EPERM` no Windows.

## 3. Trechos Técnicos Relevantes

**1) Escrita atômica com verificação cross-process TOCTOU (`FileIdentity`) e proteção de hardlink/symlink** (`package/src/fs-write.ts:18-37,146-242`):

```ts
// package/src/fs-write.ts:18-37, 146-242 (síntese do mecanismo clean-room)
// 1. Captura FileIdentity { dev, ino, mtimeMs, size } ao ler o arquivo.
// 2. Resolve symlinks finais com teto de profundidade (anti-loop).
// 3. Antes de gravar, executa lstat() e valida sameIdentity(before, now):
//    se outro processo/sessão modificou o arquivo entre leitura e escrita,
//    aborta com erro determinístico em vez de sobrescrever silenciosamente.
// 4. Se nlink === 1: cria arquivo temporário no mesmo diretório com
//    open(tmp, O_WRONLY | O_CREAT | O_EXCL, 0o600), escreve bytes, preserva
//    modo original (chmod), chama handle.sync() e faz rename(tmp, target).
// 5. Se nlink > 1 (hardlink): preserva o inode existente abrindo com O_NOFOLLOW
//    para não quebrar os demais links duros.
```

**2) Contraste direto no Nycode (`origin/main` e `PR #464`)**:

```ts
// packages/coding-agent/src/core/tools/edit.ts:87-91, 180-202 (origin/main)
// PR #464 (packages/coding-agent/src/core/tools/edit.ts:137-151, 184-188)
// packages/coding-agent/src/core/tools/write.ts:33-36, 80-82 (origin/main e PR #464)
// Ambos usam fsWriteFile(path, content, "utf-8") diretamente:
// - Trunca in-place (risco de arquivo truncado/corrompido em crash ou kill).
// - withFileMutationQueue serializa apenas chamadas DENTRO do mesmo processo;
//   não detecta edições concorrentes de outro processo/sessão nycode (cenário
//   explicitamente documentado no AGENTS.md do repositório).
// - Não verifica symlink-swap nem preserva hardlinks em operações locais.
```

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` High, `2` Medium (`pi-extension-code`, `pi-package-manifest`), `0` Low.
- **Avaliação de segurança**: excelente higiene — zero rede externa, zero `child_process`, zero `eval`/`vm`, zero `postinstall`; usa `node:sqlite` (`package/src/hash-store.ts`) com WAL e `PRAGMA secure_delete = ON`, além de `O_EXCL`/`0o600`/`O_NOFOLLOW` em `package/src/fs-write.ts`.
- **Risco do pacote completo**: não de segurança maliciosa, mas de **peso e regressão de assertividade** — empacota `~18 MB` de payloads opacos (`anchor-table.json` + 12 `.wasm`) e substitui `edit` por 9 ferramentas incompatíveis com o treinamento padrão de `oldText`/`newText` dos modelos.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Pacote completo**: `3.259` tokens/turno (`o200k_base`) só em definições das `9` ferramentas, mais inflação contínua de tokens por âncora em cada linha de `read`/`grep`, `18.851` LOC, `4` deps e `~18 MB` em JSON/WASM — **inaceitável** para o Nycode.
- **Ideia isolada de `Classe A` (clean-room)**:
  - **Tokens**: `0` tok/turno (invisível ao prompt, schema, loop e formato de `tool_result`).
  - **Dependências**: `0` dependências novas (apenas `node:fs/promises`, `node:fs` `constants` e `node:crypto`).
  - **Latência**: `1` `lstat` + `open("wx")` + `rename` no mesmo filesystem (`< 1 ms` em SSD; `fsync` opcional ou configurável para não penalizar HDDs/CI sob alta taxa de escrita).
  - **Manutenção**: ~100–140 LOC isoladas em um helper puro `packages/coding-agent/src/core/tools/atomic-write.ts`, consumido exclusivamente por `defaultEditOperations` e `defaultWriteOperations` (preservando 100% as interfaces plugáveis `EditOperations`/`WriteOperations` para SSH/remoto).

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE:1-21`; todas as 12 gramáticas WASM em `package/src/outline/vendor/wasm/LICENSES.md` também são MIT).
- **Viabilidade**: total. Adotaremos **apenas a ideia em implementação clean-room** (~120 LOC em TypeScript puro do Nycode), sem copiar código, tabelas ou dependências do pacote.

## 7. Comparação Direta vs Nycode (main + PR #464)

- **O que o Nycode JÁ cobre melhor (rejeitar do pacote)**:
  - Edição principal: `packages/coding-agent/src/core/tools/edit.ts:1-221` (`origin/main`) e `PR #464 (packages/coding-agent/src/core/tools/edit.ts:1-318)` preservam o paradigma nativo `oldText`/`newText` sem inflar `read`/`grep` com hashes nem carregar `3.259` tok/turno.
  - Navegação de símbolos: `packages/coding-agent/src/extensions/lsp/index.ts:1-789` oferece símbolos semânticos reais via LSP (superior a outline puramente sintático com 12 WASMs).
  - Undo/checkpoints: `packages/coding-agent/src/extensions/git-checkpoint/index.ts:1-631` + `PR #464` Achados 09/13/19 cobrem reversão, superfície de edição e histórico sem duplicar snapshots em SQLite por ferramenta.
- **Lacuna genuína confirmada em AMBOS `origin/main` E `PR #464`**:
  - Em `packages/coding-agent/src/core/tools/edit.ts:87-91,180-202` (`origin/main`), `PR #464 (packages/coding-agent/src/core/tools/edit.ts:137-151,184-188)` e `packages/coding-agent/src/core/tools/write.ts:33-36,80-82`, a gravação local chama diretamente `fsWriteFile(path, content, "utf-8")`.
  - Consequência concreta: (1) em caso de `SIGKILL`/falha de processo durante gravação, o arquivo fica truncado em 0 bytes ou parcialmente escrito; (2) quando duas sessões Nycode ou um usuário/formatter externo editam o mesmo arquivo simultaneamente (`AGENTS.md` destaca sessões paralelas no mesmo `cwd`), `withFileMutationQueue` só serializa o processo atual, permitindo que `edit` sobrescreva silenciosamente mudanças externas ocorridas entre `readFile` e `writeFile`; (3) não há proteção `O_NOFOLLOW` nem preservação de hardlinks (`nlink > 1`).
  - Solução clean-room (`Classe A`): introduzir `packages/coding-agent/src/core/tools/atomic-write.ts` com escrita atômica temp (`open(tmp, "wx", 0o600)` + preservação de `mode` + `rename` no mesmo diretório, com preservação de hardlink `nlink > 1` e fallback Windows `EPERM`) e captura/verificação de identidade de arquivo (`dev`, `ino`, `mtimeMs`, `size`) entre leitura e gravação no `defaultEditOperations`, mantendo `0` impacto em tokens, prompt, schemas ou interfaces remotas.

## 8. Veredito, Ação e Classe

- **Veredito**: **ADOTAR ideia (clean-room)** — rejeitar integralmente o paradigma hashline, as `9` ferramentas (`3.259` tok/turno) e os `18 MB` de WASM/JSON; adotar **exclusivamente** o padrão clean-room de escrita atômica (`wx` + preservação de modo + `rename` + tratamento de hardlink/symlink) e verificação cross-process TOCTOU por `FileIdentity` (`dev`/`ino`/`mtimeMs`/`size`) no backend local de `packages/coding-agent/src/core/tools/{edit,write}.ts`.
- **Ação**: `ADOTAR ideia (clean-room)`
- **Classe**: `Classe A`
