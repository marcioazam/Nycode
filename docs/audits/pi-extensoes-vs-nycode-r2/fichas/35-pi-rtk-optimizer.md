# 35 — `pi-rtk-optimizer` (`35-pi-rtk-optimizer`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-rtk-optimizer@0.9.0` (`MasuRii/pi-rtk-optimizer`, commit `d155d253cb`)
- **SHA-256 (tarball)**: `4f7c6d98ed90a999deee7b5a4f8315bd0fd17f99d21022b0d0b64f77bc11d3c8`
- **Score de ranking**: `52.03`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `49` arquivos totais (`43` arquivos TypeScript totalizando `7.670` LOC incluindo testes, `2` docs `README.md`/`LICENSE`, `4` ignorados).
- **Superfície Pi declarada**: `0` ferramentas de modelo, `6` comandos (`/rtk` e subcomandos), `8` eventos de hook (`session_start`, `agent_end`, `before_agent_start`, `tool_call`, `tool_execution_start`, `tool_execution_update`, `tool_execution_end`, `tool_result`).
- **Dependências**: `0` dependências npm, mas exige o binário externo `rtk` instalado no `PATH` do host.
- **Prova de leitura**: leitura integral de `package/package.json`, `package/LICENSE` (`1-21`), `package/src/index.ts`, `package/src/rtk-rewrite-provider.ts`, `package/src/rtk-command-environment.ts`, `package/src/output-compactor.ts` e módulos auxiliares de `package/src/`.

## 2. Função, Arquitetura e Superfície Pi

Interceptador de saída e reescritor de comandos de shell voltado a reduzir tokens de `tool_result` com apoio da ferramenta externa `rtk` (Rust Token Killer):

1. **Reescrita de comandos `bash` em `tool_call`** (`package/src/index.ts:459-463,493-495`, `package/src/rtk-rewrite-provider.ts:55`): muta `event.input.command` in-place invocando `rtk rewrite <cmd>` antes da execução real do comando.
2. **Compactação com perdas (lossy) em `tool_result`** (`package/src/output-compactor.ts:557-609`): aplica filtros destrutivos sobre saídas de `bash`, `grep` e inclusive `read`, removendo/abreviando linhas de arquivos lidos.
3. **Injeção corretiva em `systemPrompt`** (`package/src/index.ts:32-33,426-447`): porque a compactação lossy de `read` quebra o casamento exato de `oldText` da ferramenta `edit`, o pacote injeta diretrizes adicionais em `before_agent_start` instruindo o modelo a contornar falhas de edição causadas pela própria extensão.
4. **Ambiente compartilhado em `/tmp`** (`package/src/rtk-command-environment.ts:47,76`): injeta variáveis apontando o banco SQLite de histórico para um caminho previsível `/tmp/pi-rtk-optimizer/history.db`.

## 3. Trechos Técnicos Relevantes

**1) `postinstall` que busca e executa script fora da árvore do pacote** (`package/package.json:24`):

```json
{
  "scripts": {
    "postinstall": "node -e \"... cp.spawnSync(process.execPath, ['../../scripts/patch-vulnerable-deps.mjs']) ...\""
  }
}
```

**2) Mutação silenciosa de comandos shell via binário externo** (`package/src/index.ts:459-463,493-495`, `package/src/rtk-rewrite-provider.ts:55`):

```ts
// package/src/index.ts:459-463, 493-495
// Em tool_call, substitui event.input.command pelo retorno de `rtk rewrite`,
// alterando o comando efetivamente executado sem transparência total para o gate
// de permissões ou para o modelo.
```

**3) Compactação destrutiva de `read` e remendo em `systemPrompt`** (`package/src/output-compactor.ts:557-609`, `package/src/index.ts:32-33,426-447`):

```ts
// package/src/output-compactor.ts:557-609
// Compacta saídas da ferramenta `read` com perdas; em seguida, `src/index.ts:426-447`
// precisa injetar instruções extras no systemPrompt em `before_agent_start` para
// remediar falhas de correspondência exata em chamadas subsequentes de `edit`.
```

**4) Caminho previsível em `/tmp` compartilhado** (`package/src/rtk-command-environment.ts:47,76`): aponta `history.db` para `/tmp/pi-rtk-optimizer/history.db`, vulnerável a colisão multi-usuário/symlink em `/tmp` compartilhado.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `1` High, `2` Medium (`pi-extension-code`, `pi-package-manifest`), `0` Low.
  - **1 High (confirmado em fonte)**: `postinstall` (`package/package.json:24`) executa `node -e` chamando `cp.spawnSync` sobre `../../scripts/patch-vulnerable-deps.mjs` quando detecta instalação sob `/.pi/agent/extensions/` — padrão inseguro de escalonamento relativo fora do diretório do pacote.
- **Riscos de runtime identificados em auditoria**:
  - Mutação in-place de `event.input.command` via binário externo `rtk` em `tool_call` cria divergência entre o comando auditado/autorizado e o comando executado.
  - Banco em caminho previsível `/tmp/pi-rtk-optimizer/history.db` (`package/src/rtk-command-environment.ts:47,76`) sem diretório privado (`mkdtemp`/`0o700`).
  - Compactação destrutiva de `read` corrompe a fidelidade de contexto necessária para edições determinísticas (`edit`).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `299` tokens estimados no inventário para comandos e instruções injetadas em `before_agent_start`; embora vise economizar tokens de `tool_result`, a corrupção de `read` gera retentativas extras de `read`/`edit` que anulam o ganho e derrubam assertividade.
- **Latência**: spawn adicional do binário `rtk rewrite` antes de cada comando `bash`, mais pós-processamento de `tool_result`.
- **Manutenção**: dependência externa do binário `rtk` fora do empacotamento Node/binário único do nycode, mais fragilidade semântica ao reescrever comandos arbitrários de shell.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE:1-21`). Permissiva, mas descartada por segurança e arquitetura inferior.

## 7. Comparação Direta vs nycode (main + PR #464)

O nycode já resolve a redução de tokens de saídas grandes **sem perdas** e **sem reescrever comandos shell**:

- **Indexação FTS5 sem perdas pós-`tool_result` (`PR #464`, Achado 11)**:
  - `PR #464 (packages/coding-agent/src/extensions/context-index/index.ts:1-279)`, `PR #464 (packages/coding-agent/src/extensions/context-index/schema.ts:1-545)`, `PR #464 (packages/coding-agent/src/extensions/context-index/post-replace.ts:1-198)` e `PR #464 (packages/coding-agent/src/extensions/context-index/state-snapshot.ts:1-189)` indexam saídas volumosas em SQLite FTS5 mantendo recuperação fiel sob demanda.
- **Compactação em camadas com arquivo recuperável (`PR #464`, Achado 12)**:
  - `PR #464 (packages/coding-agent/src/core/compaction/archive-store.ts:1-295)`, `PR #464 (packages/coding-agent/src/core/compaction/layered-fold.ts:1-363)` e `PR #464 (packages/coding-agent/src/core/compaction/compaction.ts:1-1123)`.
- **Agrupamento compacto de buscas (`PR #464`, Achado 18)** e truncamento previsível (`origin/main`):
  - `PR #464 (packages/coding-agent/src/core/tools/search-format.ts:1-339)` (`groupByFile`) e `packages/coding-agent/src/core/tools/bash.ts:1-511` + `packages/coding-agent/src/core/tools/truncate.ts:1-311`.
- **Diferença líquida**: o nycode preserva integridade 100% em `read`/`edit`, não muta `bash` via binário externo, não injeta remendos em `systemPrompt` e não possui `postinstall` nem `/tmp` previsível.

## 8. Veredito, Ação e Classe

- **Veredito**: **REJEITAR** — `postinstall` com path traversal relativo (`../../scripts/...`), mutação de `bash` via binário externo `rtk`, caminho previsível em `/tmp`, e compactação lossy de `read` que quebra `edit`; integralmente superado pelo `context-index` FTS5, `layered-fold` e `search-format` do `PR #464`.
- **Ação**: `REJEITAR`
- **Classe**: `Classe C`
