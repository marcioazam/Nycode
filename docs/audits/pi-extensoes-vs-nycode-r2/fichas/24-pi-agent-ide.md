# Ficha 24 — pi-agent-ide (1.1.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-agent-ide` (`1.1.0`)
- **Slug de auditoria**: `24-pi-agent-ide`
- **Ranking / Score (R2)**: `#24` / `54.97` (categoria `lsp-ast`)
- **Repositório / Git HEAD**: `alexshpunt/pi-agent-ide` / `7b54628bcb`
- **Integridade do tarball**: `tarball_sha256: 5b9f31f9575da7a21327cb64df0999729e46936662daed04e06020bb031440e8` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `1.440` arquivos no tarball / `1.440` extraídos (`1.022` arquivos de código, `173.785` LOC; `57` docs; `361` artefatos auxiliares/binários). Distribuição por pasta raiz: `src/` (`644` arquivos — incluindo `src/extensions/pi-agent-text-editor`: `159`, `pi-agent-read`: `78`, `pi-agent-search`: `47`, e 11 plugins em `src/plugins/`), `node_modules/` (`501` arquivos de 35 pacotes internos bundlados), `dist/` (`218` chunks JS compilados), `docs/` (`53`), `assets/` (`18`), raiz (`4`), `package/skills/` (`2`: `capture-code-review-rule`, `configure-agent-ide`).
- **Dependências npm**: `84` (35 `bundledDependencies` `pi-agent-*` + 17 pacotes nativos `@ast-grep/*` + 7 gramáticas `tree-sitter-*` + `web-tree-sitter` + `playwright-core` + `pdfjs-dist` + `@napi-rs/canvas` + `node-pty` + `@xterm/headless` + `oxfmt` + `defuddle` + `linkedom` + `vscode-jsonrpc` + `cross-spawn`).
- **Lifecycle scripts**: nenhum no `package.json` raiz (porém dependências nativas como `node-pty`, `@ast-grep/*`, `@napi-rs/canvas` e `playwright-core` carregam binários nativos pré-compilados).
- **Base auditada**: `~/source/pi-ext-ref-r2/24-pi-agent-ide/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json` (1-330), `README.md` (1-250), `src/pi-agent-ide.ts` (1-281), `src/composite/builtin-extensions.ts` (1-120), `src/composite/responses-tools.ts` (1-43), `src/post-edit/gate.ts` (1-92), `src/code-review/reviewer.ts` (1-120), `src/extensions/pi-agent-read/extensions/pi-agent-filesystem/plugins/pi-agent-filesystem-jq/src/jq.ts` (1-80), `src/extensions/pi-agent-read/extensions/pi-agent-web/src/resolver.ts` (1-80), além de reconciliação completa das pastas `src/`, `src/plugins/`, `node_modules/` e `dist/`, e verificação dos 7 hits `spawns-process` e 2 hits `network-hosts` do `grego.py`. Equivalentes verificados no `nycode`: `packages/coding-agent/src/core/tools/{edit.ts,file-mutation-queue.ts,grep.ts,find.ts}`, `packages/coding-agent/src/extensions/{lsp/index.ts,syntax-check/index.ts,web/index.ts,run/index.ts}` e PR #464 (`lsp/{actions,budget,post-edit,cascade}.ts`, `web/{extract,pdf,cache-store}.ts`, `core/tools/search-format.ts`).

## 2. Função, Arquitetura e Superfície Pi

`pi-agent-ide` substitui toda a superfície padrão do Pi por um monólito estilo IDE composto por 35 sub-pacotes internos bundlados:

- **Entrypoint Pi**: `./dist/pi-agent-ide.js` + habilidades empacotadas em `package/skills/` (`package.json:281-288`).
- **Tools registradas (`45` chamadas `registerTool` no inventário)**: reescreve `read` (arquivos, diretórios, `jq:`, web HTML/Playwright, PDF, imagens, diagnósticos, git, terminal, debugger), `search`, `file_search`, `ast_search`, `lsp_search`, `semantic_search` (ColGREP/Vera), `write`, `replace`, `insert`, `delete`, `copy`, `move`, `undo`, `diff`, `stage`, `unstage`, `bash`/`powershell` (via `node-pty` + `@xterm/headless`), `debug` (DAP multi-linguagem) e transparência `ssh://` (exigindo Python 3 remoto).
- **Comandos registrados (`8`)**: `/agent-ide-settings`, `/agent-ide-help`, `/agent-ide-doctor`, `/semantic-index`, entre outros.
- **Hooks registrados (`25` eventos no inventário)**: `session_start`, `session_shutdown`, `before_agent_start` (sobrescreve `<rules>` e `toolSnippets.bash`, injeta seções `parallel_tool_calls` e `ide_discovery`), `before_provider_request` (mutação de `strict: false` em OpenAI Responses), `tool_call`, `tool_result`, `context`, `message_*`.

## 3. Trechos Técnicos Relevantes

Mutação de payload OpenAI Responses para evitar strictness implícita (`src/composite/responses-tools.ts:5-19`) e reescrita da seção `<rules>` do system prompt (`src/pi-agent-ide.ts:132-160`):

```ts
// src/pi-agent-ide.ts:141-154
const rules = /^<rules>\n([\s\S]*?)\n<\/rules>$/mu.exec(event.systemPrompt)?.[1];
const bashRule = /(?:^|\n)- Use bash for file operations like ls, rg, find(?=\n|$)/u;
// ...
options.sections.parallel_tool_calls = buildParallelToolGuidance(context.model?.api);
```

Execução isolada de `jq` sem shell e bloqueando módulos (`src/extensions/pi-agent-read/extensions/pi-agent-filesystem/plugins/pi-agent-filesystem-jq/src/jq.ts:37-45`):

```ts
if (hasModuleOperation(filter)) return Promise.reject(new Error("jq module loading is disabled"));
const child = spawn(options.command ?? "jq", ["-L", JQ_MODULE_DIRECTORY, "--", filter], {
  cwd: options.cwd, env: safeEnvironment(options.cwd), shell: false, stdio: ["pipe", "pipe", "pipe"],
});
```

Revisão de código em background via classificador externo Jev (`src/code-review/reviewer.ts:84-117`, opt-in): envia diffs salvos para um modelo classificador `typesafe/jev` via runtime do Pi.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `286` MEDIUM (`253 pi-extension-code` + `26 pi-package-manifest` das 35 sub-extensões bundladas + `7 spawns-process`), `2` LOW (`network-hosts`: `github.com`).
- **Inspeção manual**:
  - Os 7 `spawns-process` (`jq.ts`, `path-recovery.ts`, `file-search.ts`, `fuzzy-search.ts`, `ripgrep.ts`, `search-backend.ts`, `native-files.ts`) executam utilitários locais (`jq`, `rg`, `git`) sem shell.
  - Os 2 `network-hosts` (`github.com`) são a string de User-Agent `Pi-LPT/1.0; +https://github.com/alexshpunt/sasha-pi` em `resolver.ts:119`.
  - **Superfície de risco elevada por arquitetura**: depende de `84` pacotes incluindo binários nativos (`node-pty`, `@napi-rs/canvas`, `@ast-grep/napi`, `playwright-core` controlando Chrome/Chromium local), expõe flags `pi-agent-ide-yolo` / `pi-agent-ide-filesystem-yolo` (`src/pi-agent-ide.ts:227-241`), executa comandos remotos via SSH/Python e baixa modelos/binários externos sob `/semantic-index`.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: **~`10.100` tokens estimados** em schemas de 45 tools, seções injetadas no `before_agent_start` e habilidades empacotadas.
- **Latência**: altíssima na carga inicial (218 chunks JS + 35 sub-pacotes + warmup de toolchain/LSP/tree-sitter/formatadores + fallback de browser Chromium para web reads).
- **Manutenção**: proibitiva (`173.785` LOC, `84` dependências incluindo nativas sensíveis à glibc/ABI do Node).

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:70`).
- **Viabilidade**: compatível juridicamente, mas inviável tecnicamente pelo peso e sobreposição com o núcleo do `nycode`.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Capacidade | `pi-agent-ide` 1.1.0 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Edição de arquivos e fila | 6 tools (`write`/`replace`/`insert`/`delete`/`copy`/`move`) + âncoras line-hash + formatação pós-edit | `core/tools/{edit.ts,write.ts,file-mutation-queue.ts}` + PR #464 Achados 09 (`withOrderedFileMutationQueues`) e 19 (guarda anti-encolhimento) | `nycode` mais enxuto, sem drift de auto-formatador |
| Busca (`grep`/`find`) | `search` + `file_search` + `ast_search` (17 pacotes `@ast-grep`) + `semantic_search` | `core/tools/{grep.ts,find.ts}` + PR #464 Achado 18 (`search-format.ts`: guarda wildcard, git-grouping, smart-case, cursor) | `nycode` sem dependências nativas |
| LSP e diagnósticos | `pi-agent-ide-lsp` + `pi-agent-ide-lint` + `pi-agent-ide-diagnostics` | `extensions/lsp/` + `extensions/syntax-check/` + PR #464 Achado 13 (`budget.ts`, `post-edit.ts`, `actions.ts`, `cascade.ts`, `provenance.ts`) | Já coberto melhor no `nycode` (PR #464) |
| Leitura Web/PDF | `defuddle` + `linkedom` + `playwright-core` + `pdfjs-dist` + `@napi-rs/canvas` | `extensions/web/` + PR #464 Achado 10 (`extract.ts`, `pdf.ts`, `cache-store.ts`, `search-providers.ts`) com 0 deps novas | `nycode` (PR #464) muito superior em leveza e segurança |
| Terminal / processos / remoto | `node-pty` + `@xterm/headless` + `ssh://` | `extensions/run/` + `packages/env/` + `apps/p2/src/runtime/worker.ts` | Já coberto no `nycode` |
| Debugger DAP | `pi-agent-ide-debugger` (receitas DAP para ~20 linguagens) | Sem DAP nativo (usa `bash` + testes) | Complexidade e superfície de manutenção desproporcionais ao ganho |

## 8. Veredito, Ação e Classe

- **Veredito**: `REJEITAR`.
- **Ação**: Nenhuma alteração no `nycode`. Trata-se de uma suíte monolítica de `173.785` LOC, `84` dependências (muitas nativas/WASM/Chromium), `45` tools e `~10.100` tokens que substitui todo o conjunto minimalista de ferramentas do agente; as capacidades de alto retorno (edição segura, busca, LSP com orçamento e honestidade, extração Web/PDF, processos background e execução remota) já existem de forma nativa e sem bloat no `nycode` `main` + PR #464.
- **Classe**: `C`.
