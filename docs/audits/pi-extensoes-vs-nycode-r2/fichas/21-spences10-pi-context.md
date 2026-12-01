# Ficha 21 — @spences10/pi-context (0.3.2)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@spences10/pi-context` (`0.3.2`)
- **Slug de auditoria**: `21-spences10-pi-context`
- **Ranking / Score (R2)**: `#21` / `55.78` (categoria `contexto-compactacao`)
- **Repositório / Git HEAD**: `spences10/my-pi` / `de35d52c47`
- **Integridade do tarball**: `tarball_sha256: 885c79bde9bb1dc7a293d3fc4f6af629fd1127f78c94e713700ed78c636935ff` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `107` arquivos no tarball / `107` extraídos (`34` arquivos de código `dist/**/*.js` + `dist/schema.sql`, `3.481` LOC; `2` docs `README.md`/`CHANGELOG.md`; `71` artefatos auxiliares `.d.ts`/`.js.map`/`LICENSE`/`package.json`). Não distribui `src/`, apenas `dist/`.
- **Dependências npm**: `5` (`@spences10/pi-redact`, `@spences10/pi-settings`, `@spences10/pi-sqlite-core`, `@spences10/pi-tui-modal`, `valibot`)
- **Lifecycle scripts**: nenhum (`package.json:65-74` contém apenas scripts de build/test/check)
- **Base auditada**: `~/source/pi-ext-ref-r2/21-spences10-pi-context/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos integralmente `package.json`, `README.md`, `dist/index.js`, `dist/schema.sql`, `dist/lifecycle.js`, `dist/store.js`, `dist/store/retrieval.js`, `dist/store/maintenance.js`, `dist/store/registry.js`, `dist/tool-output.js`, `dist/text.js`, `dist/export-files.js`, `dist/config.js`, `dist/policy.js`, `dist/schema.js`, `dist/context-scope.js`, `dist/context-format.js`, `dist/commands/context-command.js`, `dist/ui/menu.js`, `dist/tools/{index,output-schemas,search,get,export,list,stats,purge}.js`; inventário completo de `dist/eval/*.js` reconciliado com `2026-11-30-inventario-50.json`. Equivalentes lidos no `nycode`: `packages/coding-agent/src/core/extensions/types.ts:408-409,1285-1315`, `packages/coding-agent/src/core/nested-tool-calls.ts:134-306`, `packages/coding-agent/src/extensions/context-usage/index.ts:1-60` e PR #464 (`packages/coding-agent/src/extensions/context-index/{index.ts:1-279,post-replace.ts:1-198,schema.ts:1-360}`).

## 2. Função, Arquitetura e Superfície Pi

`@spences10/pi-context` intercepta saídas grandes no evento `tool_result`, redige segredos via `@spences10/pi-redact`, fragmenta em chunks sem perdas de ~4 KiB em SQLite nativo (`node:sqlite` + FTS5) em `~/.pi/agent/context.db`, e devolve ao modelo um recibo compacto com `source_id` e `first_chunk_id`.

- **Entrypoint Pi**: `./dist/index.js` (`package.json:60-62`)
- **Hooks registrados (`dist/lifecycle.js:6-57`)**: `session_start` (limpeza por retenção), `session_shutdown` (limpeza opcional), `tool_result` (captura quando `> 24 KiB` ou `> 300` linhas).
- **Tools registradas (`dist/tools/index.js:7-14`, 6 tools no registro efetivo + 7 chamadas de `registerTool` contadas no inventário contando exports/evals)**:
  - Ativas por padrão: `context_search`, `context_get`, `context_export`, `context_list` (todas com `outputSchema` e `structuredContent`).
  - Diferidas (`exposure: "deferred"`): `context_stats`, `context_purge`.
- **Comandos registrados (`dist/commands/context-command.js:4-64`)**: `/context [list|stats|settings|purge]` e `/context-stats`.
- **Política crítica de cobertura (`dist/lifecycle.js:18-36`)**:
  - Ignora explicitamente chamadas aninhadas com `event.parentToolCallId` (chamadas internas de `codemode`) para que scripts filtrem dados brutos antes do retorno final.
  - Ignora `event.isError`, ferramentas `context_*` e textos que já contêm `[context-sidecar]`.
  - Deduplica conteúdo idêntico no mesmo escopo por `sha256` (`dist/store.js:85-161`).

## 3. Trechos Técnicos Relevantes

Guarda de passthrough para chamadas aninhadas (`codemode`) e anti-reindexação (`dist/lifecycle.js:18-36`):

```js
pi.on('tool_result', async (event, ctx) => {
    // Nested results belong to the calling tool, not the model transcript.
    if (event.isError || event.parentToolCallId)
        return;
    const tool_name = String(event.toolName ?? 'tool');
    if (should_skip_tool(tool_name))
        return;
    // ...
    if (visible_text.includes('[context-sidecar]'))
        return;
```

Em contraste, no `nycode` `origin/main` (`packages/coding-agent/src/core/extensions/types.ts:408-409,1289-1300`) e `packages/coding-agent/src/core/nested-tool-calls.ts:158-306`, toda chamada feita por `codemode` dispara `tool_result` com `parentToolCallId` preenchido (e nunca entra no transcript do modelo). Porém, em PR #464 (`packages/coding-agent/src/extensions/context-index/index.ts:200-237` e `packages/coding-agent/src/extensions/context-index/post-replace.ts:104-135`), o handler **não verifica `event.parentToolCallId`**: quando `NYCODE_CONTEXT_INDEX=1` está ativo, uma chamada aninhada `read`/`bash`/MCP com mais de 8 KiB dentro de um script `codemode` tem seu `content` trocado pelo recibo `[context-index]` e seu `structuredContent` descartado.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `2` MEDIUM (`pi-extension-code` em `package/dist/index.js`, `pi-package-manifest` em `package/package.json`), `0` LOW.
- **Inspeção manual**:
  - Sem spawns de subprocessos, sem rede outbound, sem `eval`/`vm`, sem leitura de credenciais/cookies/keychain.
  - Persiste saídas de ferramentas em disco num banco compartilhado entre sessões (`~/.pi/agent/context.db`, modo `0o700` no diretório, mas sem `chmod 0o600` explícito no arquivo `.db`/`-wal` nem checagem `lstatSync` anti-symlink).
  - Exporta arquivos em `context-exports/` com `mode: 0o600` (`dist/export-files.js:19-25`), porém `context_export` aceita `file_path` arbitrário sem validar fronteira de workspace nem symlinks (`dist/export-files.js:14-18`).
  - Redige texto antes de persistir via dependência externa `@spences10/pi-redact` (`dist/store.js:116-117`).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `1.060` tokens estimados/turno pelos schemas das 4 tools sempre ativas (`context_search`, `context_get`, `context_export`, `context_list`); `context_stats` e `context_purge` são diferidas.
- **Latência**: síncrono em `node:sqlite` no `tool_result` (sem spill assíncrono para payloads muito grandes, ao contrário do `indexTextAsync` > 256 KiB do PR #464).
- **Manutenção**: alta se adotado como pacote (5 dependências externas incluindo 4 pacotes próprios `@spences10/*` + `valibot`, exige Node `>=24.15.0`, colide com o comando `/context` já existente em `packages/coding-agent/src/extensions/context-usage/index.ts`). A ideia cirúrgica (guarda `parentToolCallId` + anti-reindexação de recibo) tem custo de manutenção próximo de zero (~10 LOC).

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:14`).
- **Viabilidade**: totalmente compatível para inspiração *clean-room*; não há necessidade de importar código ou dependências do pacote.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `@spences10/pi-context` 0.3.2 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Indexação FTS5 pós-`tool_result` | 1 índice FTS5 em `~/.pi/agent/context.db` persistente | PR #464 (`packages/coding-agent/src/extensions/context-index/schema.ts:242-302`): FTS5 dual (Porter + Trigram RRF), temp dir `0o700` efêmero por sessão, `0o600`, anti-symlink, async > 256 KiB | `nycode` (PR #464) muito superior |
| Superfície de tools / tokens | 6 tools (4 ativas = ~1.060 tok/turno) + `/context` (colide com observabilidade) | PR #464 (`packages/coding-agent/src/extensions/context-index/index.ts:139-188`): 1 tool diferida `context_search` (`0` tok até indexar); `/context` dedicado em `extensions/context-usage/index.ts` | `nycode` (PR #464) muito superior |
| Passthrough em chamadas aninhadas (`parentToolCallId`) | `dist/lifecycle.js:20` ignora `event.parentToolCallId`, preservando dados intermediários e `structuredContent` no `codemode` | **Lacuna real em PR #464** (`packages/coding-agent/src/extensions/context-index/index.ts:200-237`, `post-replace.ts:104-135`): não checa `event.parentToolCallId` apesar de `core/nested-tool-calls.ts:158-306` emitir `tool_result` aninhados | **Gap cirúrgico real (Classe A)** |
| Guarda anti-reindexação de recibo | `dist/lifecycle.js:33` pula texto com `[context-sidecar]` | Ausente em PR #464 (`post-replace.ts:104-135`) | Complemento trivial na mesma guarda |

## 8. Veredito, Ação e Classe

- **Veredito**: `ADOTAR ideia (clean-room)` (apenas a guarda de passthrough `parentToolCallId` + anti-reindexação; rejeitar o pacote, as 6 tools extras e o banco global).
- **Ação**: Adicionar em PR #464 (`packages/coding-agent/src/extensions/context-index/index.ts:200-204` e `post-replace.ts:104-126`) o retorno imediato quando `event.parentToolCallId` estiver definido (e quando o texto já contiver o marcador `[context-index]`), garantindo que chamadas intermediárias do `codemode` passem intactas com `structuredContent` preservado.
- **Classe**: `A` (`0` tok/turno, `0` dependências novas; chamadas com `parentToolCallId` não entram no transcript do modelo segundo `packages/coding-agent/src/core/extensions/types.ts:408-409`, logo não altera prompt, schema nem loop — é correção determinística de contorno testável por teste unitário).
