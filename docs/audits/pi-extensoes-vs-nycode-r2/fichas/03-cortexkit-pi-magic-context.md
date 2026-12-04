# Ficha 03 — @cortexkit/pi-magic-context (0.49.93)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@cortexkit/pi-magic-context@0.49.93` (`cortexkit/magic-context`, `head_oid: 0b60f502f5`, diretório `packages/pi-plugin`)
- **Autor / Licença**: ualtinok / `MIT` (`package.json:7-8`; sem arquivo `LICENSE` separado no tarball)
- **Tarball / Integridade**: `sha256: 63b42189f19cfc976917346aa751cf46a5cb8a5b488b56fde3be4115be28abab` (`tar_regular_files: 112`, `extracted_files: 112`, reconciliado 100%, 11,18 MB descompactados)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/03-cortexkit-pi-magic-context/pkg/package/`
- **Categoria / Score R2**: `contexto-compactacao` / `62.29`
- **Manifesto Pi (`package.json:117-121`)**: `{"extensions": ["./dist/index.js"]}`; `dependencies` diretas: 7 (`@cortexkit/subc-client`, `@jitl/quickjs-singlefile-cjs-release-asyncify`, `ai-tokenizer`, `comment-json`, `onnxruntime-web`, `quickjs-emscripten`, `zod`), + 2 `optionalDependencies` (`onnxruntime-node`, `sharp`); scripts de lifecycle npm: nenhum (apenas `prepublishOnly`).
- **Reconciliação de arquivos (112 arquivos regulares; 110 JS compilados em `dist/`, 226.512 LOC; sem `src/` no tarball)**:

| Grupo | Arquivos | Bytes | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Metadados (`package.json`, `README.md`) | 2 | 12.164 | **100% lido** (`package.json:1-127`, `README.md:1-200`) |
| Entrypoint principal (`dist/index.js`, 59.823 LOC) | 1 | 2.565.046 | **Inspecionado manualmente** (ponto de registro `L59080-59630` lido na íntegra; auditados todos os 39 hooks `pi.on`, 6 comandos, ferramentas, spawns e hosts externos — `grego.py` havia pulado por tamanho) |
| Chunks de transformers/WASM/ONNX (`dist/transformers*.js`, `dist/emscripten-module-*.js`) | 5 | 3.226.431 | Reconciliado e varrido para hosts externos e chamadas de sistema |
| Workers e chunks compilados (`dist/subagent-entry.js`, `dist/*worker*.js`, `dist/index-*.js`) | 104 | 5.376.160 | Reconciliado 100%; varredura completa de URLs, ferramentas, comandos e hooks |

## 2. Função, Arquitetura e Superfície Pi

Motor monolítico de gerenciamento de contexto e memória entre sessões para Pi e Oh My Pi (OMP), compartilhando um banco SQLite global (`~/.local/share/cortexkit/magic-context/context.db`) com o plugin OpenCode da mesma suíte.

- **Ferramentas registradas (`dist/index.js:59113-59134`)**: `ctx_search`, `ctx_memory`, `ctx_note`, `ctx_expand`, `ctx_reduce` e opcionalmente `todowrite` (5–6 ferramentas ativas por turno, além de variações internas em `subagent-entry.js`).
- **Comandos registrados (6–7)**: `/ctx-dream` (`dist/index.js:23390`), `/ctx-embed` (`L23778`), `/ctx-flush` (`L54692`), `/ctx-recomp` (`L55043`), `/ctx-status` (`L57073`), `/ctx-wrapup` (`L57180`) e `/todos` quando habilitado.
- **Hooks Pi (39 registros em `dist/index.js`)**: `session_start`, `session_shutdown`, `session_before_compact`, `session_compact`, `session_tree`, `agent_start`, `agent_end`, `before_agent_start`, `before_provider_request`, `context`, `message_start`, `message_update`, `message_end`, `assistant_message`, `tool_call`, `tool_execution_start`, `tool_execution_end`, `tool_result`, `thinking_level_select`.
- **Arquitetura**:
  - Marca mensagens com prefixos `§N§` no hook `context` e remove/limpa tags em `message_end`.
  - Injeta blocos `<session-history>`, `<project-memory>` e `<project-docs>` em `before_agent_start` (`dist/index.js:59450-59496`).
  - Dispara subagentes em segundo plano (`historian` e `dreamer`) re-invocando o binário do host (`--print --mode json --no-session`) com modelos LLM adicionais para compactar compartimentos e consolidar memórias.
  - Embute embeddings locais via `@huggingface/transformers` + `onnxruntime-web` (build `-dev`) e sandbox QuickJS WASM (`quickjs-emscripten`) + cliente daemon `@cortexkit/subc-client`.

## 3. Trechos Técnicos Relevantes

### 3.1 Superfície de registro e injeção em `before_agent_start`

```js
// ~/source/pi-ext-ref-r2/03-cortexkit-pi-magic-context/pkg/package/dist/index.js:59450-59475
      const block = buildMagicContextBlock({
        db,
        cwd: currentProject.projectDir,
        sessionId,
        memoryEnabled: effectiveConfig.memory.enabled,
        includeGuidance: true,
        protectedTags: effectiveConfig.protected_tags,
        ctxReduceCallable: piCtxReduceCallable(pi, compactionOff, sessionId ? { db, sessionId } : undefined),
        dreamerEnabled: effectiveProjectDeps.dreamerEnabled,
        smartNotesEnabled: config.smart_notes.enabled,
        /* ... */
      });
      const composedPrompt = composeMagicContextSystemPrompt(event.systemPrompt, block);
      const hostSections = event.systemPromptOptions?.sections;
      if (block && hostSections) {
        hostSections.magic_context = block;
      }
```

### 3.2 Carga pesada de QuickJS WASM + ONNX runtime dev build

```js
// ~/source/pi-ext-ref-r2/03-cortexkit-pi-magic-context/pkg/package/dist/index.js:13614-13618
const [{ default: singlefileAsyncifyVariant }, { newQuickJSAsyncWASMModuleFromVariant }] = await importPluginModule(() => ...);
const module = await newQuickJSAsyncWASMModuleFromVariant(singlefileAsyncifyVariant);
```

E em `package.json:45-53`: `"onnxruntime-web": "1.26.0-dev.20260416-b7804b056c"` (pré-release dev não estável) ao lado de `quickjs-emscripten`, `@jitl/quickjs-singlefile-cjs-release-asyncify`, `@cortexkit/subc-client` e `ai-tokenizer`.

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `0` high, `1` medium (`pi-package-manifest`), `1` low (`file-too-large` em `package/dist/index.js` — pulado pelo scanner automático).
- **Auditoria manual do bundle de 2,56 MB (`dist/index.js` + demais 109 arquivos)**:
  - **Opacidade**: distribui 11,18 MB de JS compilado em `dist/` sem nenhum `src/` no tarball npm, inviabilizando revisão humana trivial em cada atualização.
  - **Rede externa em runtime**: referencia `huggingface.co` (download de modelos de embedding locais em tempo de execução), `cdn.jsdelivr.net`, `registry.npmjs.org`, `api.github.com`.
  - **Spawns de processo**: múltiplos `execFile`/`execFileSync` para `git` (`dist/index.js:12503,12699,13537,15118`) e spawn de processos filhos Pi/OMP (`PiSubagentRunner`) para `historian` e `dreamer`, além de IPC com daemon `subc`.
  - **Execução embarcada**: embute runtime QuickJS WASM (`quickjs-emscripten`).
  - **Credenciais / ToS**: não foram encontrados roubos de cookies/keychain nem bypass explícito de ToS, mas a dependência de `onnxruntime-web` dev build + downloads automáticos de modelos do HuggingFace + 11,2 MB de bundle opaco representam risco alto de cadeia de suprimentos.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead permanente por turno: **alto** — estimativa do inventário em `1.645` tokens para definições/prompts base + injeção dinâmica de `<session-history>`, `<project-memory>`, lembretes em `tool_result` (`dist/index.js:59566-59586`) e prefixos `§N§` em cada turno, somados ao gasto paralelo de tokens de LLM pelos subagentes `historian` e `dreamer`.
- **Latência**: preload de tokenizer em `before_agent_start` (`await preloadTokenizer()`, `L59383`), múltiplas queries SQLite síncronas/assíncronas em 39 hooks, workers de embedding ONNX e processos filhos periódicos.
- **Manutenção**: custo proibitivo — 226.512 LOC em bundle compilado sem fonte, 7 dependências diretas pesadas (incluindo ONNX dev build e QuickJS WASM), acoplamento ao ecossistema externo CortexKit/OpenCode/OMP.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` declarada em `package.json:7` (sem arquivo `LICENSE` incluído no tarball; além disso, reempacota código de terceiros como `@huggingface/transformers`, `emscripten` e `typebox` sem `THIRD_PARTY_NOTICES`).
- **Viabilidade**: juridicamente aproveitável apenas como referência conceitual; inadequada para adoção direta.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@cortexkit/pi-magic-context@0.49.93` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Compactação seletiva em camadas | Subagente `historian` (processo filho + banco SQLite compartilhado + tags `§N§`). | **Mais limpo e auditável**: `PR #464 (packages/coding-agent/src/core/compaction/{layered-fold.ts,archive-store.ts})` faz fold seletivo de turnos com arquivo NDJSON imutável `0o600` e verificação SHA-256, 0 dependências externas. |
| Indexação de `tool_result` volumosos | Redução manual via `ctx_reduce` + lembretes injetados em `tool_result`. | **Superior**: `PR #464 (packages/coding-agent/src/extensions/context-index/{schema.ts,post-replace.ts,state-snapshot.ts})` indexa em SQLite FTS5 local (`node:sqlite`) sem dependências externas. |
| Memória persistente e busca | `ctx_memory` + `ctx_search` + embeddings ONNX/HuggingFace + `dreamer` em segundo plano. | **Mais seguro e leve**: `PR #464 (packages/coding-agent/src/extensions/memory/{index.ts,fts-index.ts,content-scanner.ts,standing.ts})` usa FTS5 dual (`porter` + `trigram`) sem download de modelos, com scanner anti-segredos/anti-injeção na escrita e `STANDING.md`. |
| Diagnóstico de uso de contexto | `/ctx-status` acoplado ao banco próprio. | **Já coberto**: `PR #464 (packages/coding-agent/src/extensions/context-usage/{index.ts,breakdown.ts,payload-guard.ts})`. |

## 8. Veredito, Ação e Classe

- **Ação**: **REJEITAR**
- **Classe**: **C**
- **Justificativa objetiva**: Bloat extremo (11,18 MB de JS compilado sem `src/`, 226k LOC, 39 hooks, 6 ferramentas, 7 dependências pesadas incluindo build dev do `onnxruntime-web`, QuickJS WASM e downloads de modelos do HuggingFace, além de subagentes LLM ocultos que drenam tokens em segundo plano). Todas as capacidades úteis (fold seletivo com arquivo imutável, indexação FTS5 pós-`tool_result`, memória pesquisável com guarda de segurança e `/context`) já estão implementadas no Nycode (`main` + PR #464) com zero dependências externas.
