# Ficha 08 — pi-lens (v4.5.3)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Slug / Posicao no lote | `08-pi-lens` (audit `#8`, Lote 4, categoria `lsp`) |
| Pacote npm / Versao | `pi-lens` `4.5.3` |
| Ranking / Motivo de selecao | Rank `#8`, score `69.52`, motivo `top30` |
| Autor / Repositorio | Apostolos Mantzaris (`apmantza`), [apmantza/pi-lens](https://github.com/apmantza/pi-lens) |
| Licenca | MIT (`LICENSE:1-21`, `package.json:94`) + Apache-2.0 nas 184 regras CodeRabbit (`rules/ast-grep-rules/coderabbit/LICENSE:1-201`) + MIT/Apache-2.0 nas gramaticas vendorizadas (`scripts/grammars.lock.json:50-63`) |
| Popularidade (snapshot 2026-11-29) | 117.562 downloads/mes, 545 stars, 151 forks, 11.454 commits/90d, ultimo push `2026-11-29T15:18:59Z` |
| Tarball npm / SHA-1 | <https://registry.npmjs.org/pi-lens/-/pi-lens-4.5.3.tgz> (`65fd4a0a51578925ab3366ecd638ced581cc2c17`) |
| Git HEAD / Tag | `823707f0fa28cb108b05cbe315e782023d6a4e57` (`v4.5.3`) |
| Manifesto Pi (`package.json:161-169`) | `changelogPath: "CHANGELOG-USER.md"`, `extensions: ["./dist/index.js"]`, `skills: ["./skills"]` |
| Binarios CLI (`package.json:11-15`) | `pi-lens` (`dist/mcp/cli.js`), `pi-lens-mcp` (`dist/mcp/server.js`), `pi-lens-analyze` (`dist/mcp/analyze-cli.js`) |
| Dependencias runtime (`package.json:133-140`) | `@ast-grep/cli` `0.51.3`, `@ast-grep/napi` `^0.51.0`, `js-yaml` `^5.2.2`, `minimatch` `^11.0.4`, `pidusage` `^4.0.1`, `vscode-jsonrpc` `^10.0.0` |
| Optional / Peer deps (`package.json:141-160`) | Optional: `jiti` `^2.7.0`, `web-tree-sitter` `0.25.10`; Peer (opcionais): `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`, `typebox` `^1.0.0` |
| Lifecycle scripts (`package.json:20-22`) | `prepare` (`build:dist && download-grammars && setup-git-hooks && stamp-package-lock && warm-loader-cache`), `prepack`, `postpack` |
| Origem local inspecionada (read-only) | `~/source/pi-ext-ref/08-pi-lens/pkg/package/` |
| Baseline nycode comparado | `nycode` SHA `34ac275fc` (`packages/coding-agent/src/extensions/lsp/` e `packages/coding-agent/src/extensions/syntax-check/`) |

## 2. Inventario e Cobertura de Leitura

O tarball publicado contem **1.250 arquivos** (sem `src/`; todo o codigo-fonte e distribuido em bundles ESM legiveis gerados por esbuild sob `dist/`).

| Diretorio / Artefato | Arquivos | Volume | Cobertura de inspecao |
|---|---:|---:|---|
| Raiz (`package.json`, `LICENSE`, `README.md`, `CHANGELOG*`, banners) | 6 | 2,59 MB | 100% de `package.json`, `LICENSE`, `README.md` (secoes tecnicas L1-L135) |
| `dist/index.js` | 1 | 166.332 L / 6,38 MB | Mapeados 618 headers de modulo (36 `node_modules/` + 582 `dist/`); lido 100% do entrypoint `dist/index.js:163979-166332` + `read-guard` (`25227-25400`) + `git-guard` (`130826-131020`) |
| `dist/chunk-*.js` | 122 | 112.347 L / 4,03 MB | Mapeados todos os chunks; lidos na integra os modulos criticos de registro de tools/flags (`chunk-YTQRWSZF.js:445-930`), orcamento/trust (`chunk-ERFG4EMH.js:1-250`), instalador (`chunk-4DQA2IHL.js:385-430, 2990-3350, 3780-3950, 4665-4750`), e hits de telemetria (`chunk-6JUR6LMP.js:45-100`) |
| `dist/mcp/*`, `dist/probes/*`, `dist/workers/*` | 7 | 28.618 L / 1,14 MB | 100% de `cli.js` (165L), `analyze-cli.js` (231L), `worker.js` (132L), `probes/installer.js` (134L), `workers/*` (56L) + tabela/despacho de tools de `mcp/server.js:27370-27520` |
| Diretorio `./skills` (guias de uso) | 5 | 38,9 KB | 100% dos 4 `SKILL.md` (`pi-lens-ast-grep`, `pi-lens-lsp-navigation`, `pi-lens-write-ast-grep-rule`, `pi-lens-write-tree-sitter-rule`) + contagem de tokens |
| `config/*` e `scripts/*` | 18 | 219,6 KB | Lidos `download-grammars.js` (332L), `grammars.lock.json` (65L), `warm-loader-cache.mjs` (232L), `lib/host-provided-deps.mjs` (84L), `config/markdownlint/run-no-fix.mjs` (36L) |
| `docs/*` | 73 | 1,24 MB | Lido `docs/agent-guide.md:1-100` (contrato de honestidade e canais) |
| `grammars/*` e `vendor/grammars/*` | 26 | 10,23 MB | 12 `.wasm` core + 12 sidecars `.wasm.json` (amostra `tree-sitter-typescript.wasm.json`) + 2 `.wasm` vendorizados (`cue`, `groovy`) |
| `rules/*` | 991 | 1,92 MB | Contagem exata declarada: 983 `.yml` (301 `ast-grep-rules/rules`, 19 `rules-disabled`, 304 `rule-tests`, 3 `rule-tests-disabled`, 184 `coderabbit/rules/*/security`, 172 `tree-sitter-queries` em 18 linguagens incl. 4 `-disabled`), 1 `rule-catalog.json` (158 entradas), 2 `.sgconfig.yml`, 1 `coderabbit/LICENSE`, 1 `typos/_typos.toml`; amostras lidas via `read_file` (`array-callback-return.yml`, `avoid-mktemp-python.yml`, `console-statement.yml`, `rule-catalog.json:1-250`) |

## 3. Funcao e Arquitetura

`pi-lens` e uma plataforma monolitica de analise estatica em tempo real para agentes de codigo, que combina em um unico pacote:

1. **Orquestrador de diagnosticos multi-engine (`dist/index.js:164851-165967`)**: intercepta `tool_call`, `tool_result`, `turn_start`, `turn_end`, `agent_end` e `agent_settled` para disparar servidores LSP, linters externos (Biome, Ruff, ESLint, golangci-lint, mypy, phpstan, ktlint, detekt, shellcheck, hadolint, zizmor, typos, opengrep, trivy, gitleaks, knip, jscpd, madge, SpotBugs), regras estruturais `@ast-grep/napi` e queries `web-tree-sitter`, alem de **cascata de impacto** nos arquivos dependentes (`registerCascadeTierReconcileTask`, `dist/index.js:165835-165859`) e execucao assincrona de testes afetados (`onTestRunnerComplete`, `dist/index.js:165789-165797`).
2. **Auto-formatacao e autofix diferenciados por mutacao (`docs/agent-guide.md:26-29, 43-44`)**: em `write`, aplica autofix imediatamente dentro do resultado da ferramenta; em `edit`, adia autofix e formatacao para `agent_end`/`agent_settled` para nao invalidar `oldText` no meio do turno, injetando aviso de releitura no proximo turno.
3. **Guardas de seguranca do agente (`dist/index.js:25227-25400, 130826-131020`)**:
   - `read-guard`: rastreia faixas lidas (com hash FNV-1a por linha e binding de conteudo) e bloqueia ou alerta edicoes sem leitura previa, com override pontual via `/lens-allow-edit`.
   - `git-guard` (opt-in `--lens-guard` e `--lens-checkout-guard`, `dist/chunk-YTQRWSZF.js:513-527`): faz parsing canonico de comandos shell (incluindo `$IFS`, wrappers `sh`/`bash`/`powershell` e substituicoes) para bloquear `git commit`/`git push` quando existem blockers pendentes.
4. **Contrato de honestidade e orcamentos de hook (`docs/agent-guide.md:96-100`, `dist/chunk-ERFG4EMH.js:77-163`)**: toda superficie de diagnostico carrega um `verdict` que explicita quando uma checagem foi `partial`, `stale`, `cold`, `degraded` ou `unchecked` — nunca apresentando zero achados de um runner degradado como codigo limpo. Cada hook tem teto rigido em `HOOK_WALL_BUDGET_MS` (`session_start: 5000ms`, `tool_result_edit: 10000ms`, `tool_result_read_only: 500ms`, `turn_end: 3000ms`, `agent_end: 1000ms`, `context: 0ms`), e avisos que estouram o prazo viram `late_advisory` no proximo turno (`dist/index.js:165481-165496`).
5. **Instalador gerenciado de ferramentas e servidor MCP (`dist/chunk-4DQA2IHL.js`, `dist/mcp/server.js`)**: gerencia auto-instalacao de ferramentas por cinco estrategias (`npm`, `pip`, `gem`, `github`, `maven`, `archive`) e expoe 20 ferramentas `pilens_*` via servidor MCP experimental com IPC warm compartilhado com `pi-lens-analyze` (`dist/mcp/analyze-cli.js:199-207`, `dist/mcp/server.js:27375-27520`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

| Superficie | Quantidade | Detalhes verificados (`arquivo:linha`) |
|---|---:|---|
| Hooks (`pi.on`) | 15 | `resources_discover` (`dist/index.js:164991`), `session_start` (`165039`), `model_select` (`165354`), `session_tree` (`165357`), `tool_call` (`165383`), `tool_result` (`165502`), `tool_execution_end` (`165512`), `turn_start` (`165586`), `agent_end` (`165703`), `turn_end` (`165827`), `agent_settled` (`165964`), `session_shutdown` (`165979`), `message_end` (`166105`), `context` (`166312`), `context_with_system` (`166318`) |
| Tools Pi (`pi.registerTool`) | 13 | **7 sempre ativas** (`dist/index.js:164851-164883`, `dist/chunk-YTQRWSZF.js:855-903`): `lens_diagnostics`, `symbol_search`, `effective_config`, `project_report`, `module_report`, `read_symbol`, `read_enclosing`. **1 ativador**: `pi_lens_activate_tools` (`164918`). **5 situacionais/lazy** (`164884-164899`): `ast_grep_search`, `ast_grep_replace`, `ast_grep_outline`, `lsp_navigation`, `lens_diagnostic_mark` |
| Tools MCP (`dist/mcp/server.js`) | 20 | `pilens_analyze`, `pilens_ast_grep_dump`, `pilens_ast_grep_replace`, `pilens_ast_grep_search`, `pilens_diagnostics`, `pilens_effective_config`, `pilens_health`, `pilens_latency`, `pilens_lsp_diagnostics`, `pilens_lsp_navigation`, `pilens_module_report`, `pilens_project_report`, `pilens_project_scan`, `pilens_read_enclosing`, `pilens_read_symbol`, `pilens_rebuild`, `pilens_session_end`, `pilens_session_start`, `pilens_symbol_search`, `pilens_turn_end` |
| Comandos (`pi.registerCommand`) | 9 | `/lens-toggle` (`dist/index.js:164532`), `/lens-context-toggle` (`164539`), `/lens-widget-toggle` (`164546`), `/lens-tdi` (`164564`), `/lens-map` (`164596`), `/lens-health` (`164619`), `/lens-perf` (`164753`), `/lens-tools` (`164771`), `/lens-allow-edit` (`164837`) |
| Flags CLI (`pi.registerFlag`) | 39 | 38 flags booleanas em `LENS_FLAGS` (`dist/chunk-YTQRWSZF.js:446-685`: `--no-lens`, `--no-lsp`, `--no-autoformat`, `--immediate-format`, `--no-autofix`, `--no-tests`, `--no-delta`, `--lens-guard`, `--lens-checkout-guard`, `--no-opengrep`, `--no-ast-grep`, `--no-zizmor`, `--no-typos`, `--lens-spotbugs`, `--no-read-guard`, `--no-read-expansion`, `--no-lens-context`, `--lens-retain-injections`, `--lens-turn-summary`, `--lens-actionable-warning*`, `--lens-compact-*`, `--lens-hide-lsp-status`, `--lens-issues-status`, `--no-lazy-tools`, `--lens-turn-end-madge`, `--lens-fallow`, 7 `--no-<analyzer>`) + `--no-tool` string (`dist/index.js:164369`) |
| UI / Widgets / Renderers | 3 | Widget de diagnosticos `pi-lens` (`dist/index.js:164488`), status de rodape `pi-lens-lsp` e `pi-lens-issues` (`164287, 164343`), `registerMessageRenderer` para resumo de turno (`164527`) |

**Custo de tokens (`o200k_base`, extraido do inventario):**

- `o200k_skill_tokens`: `9.906` (4 `SKILL.md` + `reference.md` sob `./skills`)
- `o200k_prompt_tokens`: `23.401` (guias e templates de injecao de contexto)
- `o200k_tool_desc_tokens_est`: `1.016` (reduzido em runtime pelo mecanismo `tools.lazy` que desativa 5 tools situacionais ate `pi_lens_activate_tools` ser chamado, `dist/index.js:164994-165038`)

## 5. Trechos-Chave Comentados

### 5.1 Orcamentos rigidos por hook e entrega tardia (`dist/chunk-ERFG4EMH.js:140-163`, `dist/index.js:165475-165496`)

```js
var HOOK_WALL_BUDGET_MS = Object.freeze({
  session_start: 5e3,
  turn_start: 0,
  turn_end: 3e3,
  agent_end: 1e3,
  agent_settled: 1e4,
  tool_result_read_only: 500,
  tool_result_edit: 1e4,
  session_shutdown: 0,
  session_shutdown_quit: 500,
  context: 0,
  session_before_fork: 0
});
```

O design isola o loop interativo do harness contra travamentos de LSP/linters: se `handleToolResult` exceder `tool_result_edit` (10s), o hook retorna ao host sem travar a TUI e enfileira os blockers retidos como `late_advisory` para o proximo turno (`dist/index.js:165481-165496`).

### 5.2 Contraste de integridade no instalador: `archive` com SHA-256 vs `github` sem pin (`dist/chunk-4DQA2IHL.js:3026-3065, 3802-3815`)

Em `installArchiveTool` (`dist/chunk-4DQA2IHL.js:3802-3815`), toda URL de arquivo comprimido (SpotBugs, Kotlin LS, PowerShell ES, clangd, LuaLS, fallow) exige `sha256` pinado e recusa instalacao se estiver ausente ou divergir (`sha256-unpinned` / `sha256-mismatch`). Porem, em `installGitHubTool` (`dist/chunk-4DQA2IHL.js:3026-3065, 4668-4697`), **28 ferramentas** (`shellcheck`, `shfmt`, `rust-analyzer`, `golangci-lint`, `ktlint`, `actionlint`, `zizmor`, `typos-lsp`, `tflint`, `terragrunt`, `terraform-ls`, `zls`, `hadolint`, `helm`, `gitleaks`, `taplo`, `vale`, `opengrep`, `deno`, `clojure-lsp`, `cue`, `gleam`, `typstyle`, `tinymist`, `marksman`, `expert`, `cljfmt`, `php-cs-fixer`) consultam `/releases/latest` dinamicamente, baixam o binario ou tarball/zip, aplicam `chmod 0o750` (`488`) e executam **sem verificacao de SHA-256 ou assinatura** (inclusive filtrando arquivos `.sha256`/`.sig`/`.asc` como sidecars a ignorar em `ASSET_SIDECAR_SUFFIXES`, `chunk-4DQA2IHL.js:4719-4736`).

### 5.3 Proveniencia SHA-256 de gramaticas WASM (`scripts/download-grammars.js:155-251`)

Cada gramatica baixada do `unpkg` e verificada contra `scripts/grammars.lock.json` antes de ser gravada em disco e recebe um sidecar `<grammar>.wasm.json` com `npmPackage`, `version` e `sha256`. O `fetchGrammar` usa `AbortController` com `timer.refresh()` por chunk (`GRAMMAR_STALL_MS = 15_000`, `scripts/download-grammars.js:193-224`), evitando falsos timeouts em conexoes lentas mas ativas.

### 5.4 Retencao estavel de prefixo de prompt cache (`dist/index.js:166192-166294`)

A flag `--lens-retain-injections` (ligada por padrao em `anthropic-messages`, `dist/chunk-YTQRWSZF.js:587-593`) mantem um ledger das injecoes de diagnosticos nas posicoes exatas do historico em turnos subsequentes, preservando hits de prompt cache de prefixo exato enquanto entrega achados novos uma unica vez.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner (`dados/2026-11-29-vetting-grego.json`): `exit_code=1`, `3 high` (`prepare`, `prepack`, `postpack` em `package.json`), `1 medium` (`pi-package-manifest`), `1 low` (`file-too-large` em `dist/index.js`), `0 eval`, `10+ spawn`, `4 cred_hits`, `10+ telem_hits`.

Verificacao manual detalhada:

| Vetor | Evidencia (`arquivo:linha`) | Classificacao e impacto |
|---|---|---|
| Lifecycle script `prepare` extenso | `package.json:20`, `scripts/download-grammars.js`, `scripts/warm-loader-cache.mjs` | **Alto (incompativel com `--ignore-scripts`)**: baixa gramaticas via rede (`unpkg.com`), instala git hooks (`setup-git-hooks.mjs`), aquece cache `jiti` em `<tmpdir>/jiti` e grava `~/.pi-lens/install.log`. |
| Auto-download de 28 binarios GitHub sem SHA-256 | `dist/chunk-4DQA2IHL.js:3008-3203, 4668-4697` | **Alto (supply-chain)**: baixa `/releases/latest` e aplica `chmod` executavel sem checar digest ou assinatura; tambem permite `postinstall` para 5 pacotes npm (`NEEDS_POSTINSTALL`, `3219-3227`). |
| Trust de projeto | `dist/chunk-ERFG4EMH.js:167-250`, `dist/index.js:165107-165113`, `dist/mcp/cli.js:147`, `dist/mcp/worker.js:92` | **Misto**: no modo extensao Pi, bloqueia auto-install e spawn de LSP quando o projeto nao e confiavel (`trustState === "untrusted"`). Ja os CLIs MCP (`cli.js`, `analyze-cli.js`, `worker.js`) fixam `setProjectTrustState("trusted")` incondicionalmente (assumindo que o cliente MCP validou o workspace). |
| Leitura de tokens GitHub (`cred_hits`) | `dist/chunk-4DQA2IHL.js:402-430, 3026, 3439` | **Benigno / esperado**: le `ZIZMOR_GITHUB_TOKEN`, `GH_TOKEN`, `GITHUB_TOKEN` (ou `gh auth token`) exclusivamente para `api.github.com` (evitar rate limit em downloads de releases e auditoria `zizmor`). |
| Telemetria local (`telem_hits`) | `dist/chunk-6JUR6LMP.js:45-100`, `dist/index.js:165515-165540, 166115` | **Falso positivo de exfiltracao**: logs de latencia, memoria e cache usage ficam estritamente locais (NDJSON sob `~/.pi-lens/`). Nenhuma transmissao de telemetria externa encontrada. |
| Licencas mistas nas regras | `rules/ast-grep-rules/coderabbit/LICENSE:1-201` | **Atencao juridica**: pacote e MIT, mas 184 regras de seguranca em `coderabbit/` sao Apache-2.0. |

## 7. Comparacao Direta vs nycode

| Dimensao | `pi-lens` v4.5.3 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Arquitetura e pegada | Monolito de ~344k LOC (`dist/` 11,5 MB + 10,2 MB WASM + 991 regras), 15 hooks, 13 tools, 39 flags, ~34k tokens potenciais de guias/prompts | `extensions/lsp/index.ts` (764L, 5 tools, 2 hooks) + `extensions/syntax-check/index.ts` (153L, 12 linguagens com `@vscode/tree-sitter-wasm` MIT) | `nycode` vence em simplicidade, auditabilidade e custo de contexto |
| Navegacao LSP | 19 operacoes em `lsp_navigation` (`definition`, `typeDefinition`, `declaration`, `references`, `hover`, `signatureHelp`, `documentSymbol`, `findSymbol`, `workspaceSymbol`, `codeAction`, `rename`, `rename_file`, `implementation`, `prepareCallHierarchy`, `incomingCalls`, `outgoingCalls`, `executeCommand`, `workspaceDiagnostics`, `capabilities`) + formato texto compacto estilo Neovim (`pi-lens-lsp-navigation/SKILL.md:39-63`) | 5 tools individuais em `packages/coding-agent/src/extensions/lsp/index.ts:320-690` (`lsp_diagnostics`, `lsp_hover`, `lsp_definition`, `lsp_references`, `lsp_symbols`) | **Lacuna clara no `nycode`**: faltam `rename`, `codeAction`, `implementation`, `typeDefinition` e `callHierarchy` |
| Feedback pos-edicao e cascata | Post-edit com blockers + cascata de impacto em arquivos dependentes + contrato de honestidade (`verdict` explicita `partial`/`stale`/`cold`/`degraded`) + orcamento de 10s com fallback `late_advisory` | `packages/coding-agent/src/extensions/lsp/post-edit.ts:1-29` (apenas erros no arquivo editado, cap 10, `oncePerSession`) + `syntax-check/index.ts:1-153` (diff-only de erros de sintaxe) | **Oportunidade de melhoria**: contrato de honestidade (nao confundir servidor frio/timeout com "limpo"), cascata de dependentes e budget de hook |
| Seguranca de config e binarios | Auto-baixa 28 binarios do GitHub sem SHA-256 e permite `postinstall` de 5 pacotes npm; bloqueia em projeto untrusted | `packages/coding-agent/src/extensions/lsp/_shared/config/trust.ts:1-106` (hash SHA-256 da config do projeto com prompt interativo, fail-closed em headless); nunca auto-baixa binarios da internet | `nycode` e muito mais seguro e aderente a politica `--ignore-scripts` |
| Regras estruturais / Linters / Guards | 983 regras YAML (`ast-grep` + `tree-sitter`), auto-format/autofix, `read-guard`, `git-guard`, servidor MCP | `syntax-check` cobre apenas erros de sintaxe (`ERROR`/`MISSING` no AST); sem `ast-grep` nem auto-formatacao embutida | Boas ideias seletivas; evitar acoplamento pesado (auto-formatacao automatica e `read-guard` agressivo devem ser opt-in ou evitados por interferirem no loop) |

## 8. Veredito

- **Acao:** `MELHORAR existente`
- **Classe:** `A`

**Justificativa objetiva:** Nao se deve importar nem depender de `pi-lens` (pegada de ~344k LOC, ~34k tokens de guias/prompts, lifecycle `prepare` pesado e auto-download sem SHA-256 de 28 binarios GitHub). Porem, como referencia de engenharia de harness, e a extensao LSP mais madura do ecossistema Pi e expoe melhorias clean-room diretas e de alto valor para `packages/coding-agent/src/extensions/lsp/` e `packages/coding-agent/src/extensions/syntax-check/`:

1. **Contrato de honestidade em `lsp_diagnostics` e `post-edit.ts`**: distinguir explicitamente "0 erros confirmados" de "LSP ainda aquecendo / timeout / servidor ausente / truncado".
2. **Orcamento rigido por hook (`HOOK_WALL_BUDGET_MS`)**: limitar o tempo de espera em `tool_result` com degradacao explicita para nunca travar o loop interativo.
3. **Expansao de navegacao LSP**: adicionar `lsp_rename` (dry-run/apply), `lsp_implementation`, `lsp_type_definition` e `call_hierarchy` com saida compacta `path:line:col`.
4. **Cascata de impacto limitada**: opcionalmente consultar diagnosticos LSP de arquivos que importam o arquivo editado (com teto de arquivos e tempo) antes do fim do turno.
5. **Provenienca SHA-256 com sidecar** (padrao de `scripts/download-grammars.js`) caso o `nycode` venha a baixar gramaticas ou ferramentas sob demanda no futuro.
