# Itens Rejeitados — Classe C (`26` frentes)

Cada item abaixo foi avaliado com evidência verificada dos dois lados e classificado como **Classe C** por um de quatro motivos objetivos:
1. **Já coberto igual ou melhor no `nycode`** (copiar o CC seria redundante ou regressão);
2. **Pior em custo × benefício ou revertido pelo próprio Claude Code** (evidência medida no bench ou remoção no `CHANGELOG.md`);
3. **Proprietário / nuvem / conta Anthropic** (impossível sem violar licença ou depender de infraestrutura fechada da Anthropic);
4. **Fora do escopo do produto (`docs/PRD.md`)** ou relação custo de manutenção × ganho desproporcional.

---

## 1. Pior no CC ou Revertido pelo Próprio CC (NÃO Copiar)

| ID | Recurso do CC | Evidência no CC | Motivo da rejeição |
|---|---|---|---|
| **C-01** | **TTL 1h (`ephemeral_1h`) incondicional em sessões `-p` / curtas** | Bench `comportamento.md` §3 (`ephemeral_1h_input_tokens = 100%` dos writes em `cc-vanilla` Base 42 e Hard 12); `prompt-caching.md` | **Pior em custo.** Pagar `$4,00/MTok` (+60%) em tarefas de 10–60 s explicou **42,0% (`+$0,394`)** do custo extra no Base limpo e **52,8% (`+$0,488`)** no Hard 12. O `nycode` deve manter `ephemeral_5m` em `-p`/subagentes e reservar `prefix-cache-1h` (`extensions/prefix-cache-1h/`) apenas para sessões interativas longas. |
| **C-02** | **Declarar 27+ ferramentas upfront em `-p` headless** | Bench `comportamento.md` §4.1 (`Bash` = 88,9%–100% das chamadas do CC; `frt=17,6k` vs `5,5k` no `nycode` SOTA) | **Pior em custo.** Sonnet 5.5 e Opus 5.5 ignoram quase todo o catálogo em `-p`. A estratégia `headless-lean` do `nycode` é superior e deve ser ainda mais enxugada ([Achado 15](achados/15-enxugar-prefixo-ocioso-e-corrigir-force-system-prompt.md)). |
| **C-03** | **Stub `"file unchanged since your last Read"` no `Read`** | `CHANGELOG.md` `v2.1.86` (adicionado) → **`v2.1.317` (revertido/removido)** | **Revertido pelo próprio CC.** Economizava poucos tokens de leitura mas degradava assertividade quando o modelo precisava reler conteúdo fora da atenção recente. `core/tools/read.ts` do `nycode` já acerta devolvendo conteúdo fresco. |
| **C-04** | **`TaskOutput`, `TeamCreate`/`TeamDelete`, `ultraplan`, `/vim`, `#` memória, cap 200 subagentes e TS SDK V2 Preview (`unstable_v2_*`)** | `CHANGELOG.md` `v2.0.70`, `v2.1.92`, `v2.1.178`, `v2.1.222`, `v2.1.224`, `v2.1.277`; `claude-agent-sdk-ts-ref/CHANGELOG.md:1181` (`v0.3.142`) | **Removidos pelo próprio CC.** Copiar qualquer uma dessas superfícies seria carregar legado já abandonado pelo fornecedor. |
| **C-05** | **`REPL` Code Mode executando JS no processo host (sem sandbox WASM)** | `code.claude.com/docs/en/code-mode.md`, `CHANGELOG.md` `v2.1.323` | **Inferior ao que o `nycode` já possui.** `packages/codemode` + `extensions/codemode/` já executam JS em **QuickJS-WASM dentro de `node:worker_threads`** com protótipos congelados, heap 256 MiB e `ctx.executeTool()` (basta corrigir o bug `timeout: Infinity` no [Achado 04](achados/04-timeout-codemode-e-fifo-guard-io.md)). |

---

## 2. Já Coberto Igual ou Melhor no `nycode`

| ID | Recurso do CC | Evidência no CC | Equivalente no `nycode` (`arquivo:linha`) | Motivo |
|---|---|---|---|---|
| **C-06** | **Prompt caching base e troca de esforço/tools mid-session** | `prompt-caching.md`, `CHANGELOG` `v2.1.84`/`260` | `packages/ai/src/api/anthropic-messages.ts:211-471,1495-1937`, `core/cache-warmer.ts`, `core/cache-stats.ts`, `extensions/prefix-cache-1h/` | `nycode` já implementa `SystemMessage.sections` com diffs mid-convo, `inline-tools-2026-09-15`, `mid-conversation-output-config-2026-07-01`, `message-threads-2026-08-12` e `CacheWarmer` proativo (ajustes pontuais foram isolados nos [Achados 08, 15 e 22](backlog.md)). |
| **C-07** | **Multi-edit e fallback fuzzy de `Edit`** | `tools-reference.md` (`#edit-tool-behavior`) | `core/tools/edit.ts:18-38`, `edit-diff.ts:21-98` | `nycode` já suporta multi-edit atômico em uma única chamada (`edits[]`) com preservação de BOM/CRLF (melhorias específicas estão no [Achado 25](achados/25-edit-replace-all-escrita-atomica-e-read-before-edit.md)). |
| **C-08** | **Persistência linear de sessões e `/export` em texto** | `sessions.md`, `claude-compat/matrix.ts:58` | `core/session-manager.ts` (JSONL v3 em árvore `/tree`, `branch_summary`, `context_edit`), `core/export-html/` | A persistência em árvore navegável + export HTML autônomo do `nycode` é superior ao formato linear/texto do CC. |
| **C-09** | **OAuth MCP básico e descoberta `ToolSearch` por regex** | `mcp.md`, `platform_api__tool-search-tool.md` | `packages/mcp/src/oauth/*` (OAuth 2.1 RFC 9728/8414/9207/8707 + PKCE + DCR + SEP-2350), `extensions/tool-search/tool.ts` (Okapi BM25 Unicode + `$ref`), 4 exposições MCP | `nycode` já é superior no motor de ranking BM25 e na cobertura de RFCs OAuth 2.1 (lacunas de protocolo `2026-07-28` foram isoladas nos [Achados 02 e 30](backlog.md)). |
| **C-10** | **`AskUserQuestion` interativo e `/goal` com juiz em `Stop`** | `tools-reference.md`, `goal.md` | `extensions/question/*`, `extensions/goal/{index,session,evaluator-model}.ts` | Paridade funcional já atingida (com vantagem do `/goal` do `nycode` funcionar multi-provider; só contabilização de custo entra no [Achado 08](achados/08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md)). |
| **C-11** | **Auto Memory armazenamento (`MEMORY.md` 200L/25KB)** | `memory.md` (`#auto-memory`) | `extensions/memory/{index,claude-store}.ts:38-531` | Já coberto com `atomicWriteFile`, lock por caminho e compatibilidade opcional `autoMemoryStorage: "claude"` (só sanitização de invisíveis entra no [Achado 07](achados/07-limites-anti-dos-hooks-e-mcp-stdio.md)). |
| **C-12** | **Diagnóstico pós-edit de sintaxe e Program Status Protocol OSC 7501** | `CHANGELOG.md` `v2.1.295` (OSC 7501) | `extensions/syntax-check/index.ts` (`@vscode/tree-sitter-wasm` em 12 linguagens), `packages/tui/src/program-status.ts` | `nycode` já cobre ambos nativamente (com vantagem do `syntax-check` tree-sitter imediato sem exigir servidor LSP). |
| **C-13** | **Descoberta de `CLAUDE.md`/`AGENTS.md`/`@imports`/`.claude/rules`** | `memory.md`, `mods/agents-md/` | `core/resource-loader.ts:210-300`, `extensions/context-imports/`, `extensions/claude-rules/` | Base já em paridade (apenas o bug pontual de `AGENTS.md` aninhado em `nested.ts:91` entrou no [Achado 26](achados/26-skills-tool-frontmatter-e-nested-agents-md.md)). |
| **C-14** | **Controles de turno em RPC (`steer`, `follow_up`) e multi-provider/multi-transporte** | `cli-help/root.txt`, `agent-sdk/typescript.md` | `modes/rpc/rpc-types.ts:15-130`, `cli/args.ts:326-371`, `core/model-runtime.ts` | `nycode` é superior em fila de steering, `--offline`, `--provider`, transporte `websocket-cached` e `auth print-bearer-token`. |

---

## 3. Proprietário / Nuvem / Conta Anthropic (Impossível ou Inaplicável)

| ID | Recurso do CC | Evidência no CC | Motivo da rejeição |
|---|---|---|---|
| **C-15** | **Claude.ai Web, Mobile (iOS/Android), Desktop App, Cowork VM e Remote Control (`claude.ai/code`)** | `code.claude.com/docs/en/{claude-code-on-the-web,mobile,desktop,remote-control,claude-projects}.md` | Infraestrutura fechada e conta proprietária `claude.ai`; fora do produto CLI local (`docs/PRD.md`). `nycode` explora apps próprios separados em `apps/p2`/`apps/p3`. |
| **C-16** | **Cloud Routines (`/schedule`), Claude Ship (`Code Review`, `PR Steward`, `Claude Approvals`, `ultrareview`)** | `code.claude.com/docs/en/{routines,claude-ship,code-review,pr-steward,approvals,ultrareview}.md`; `platform.claude.com/docs/en/api/claude-code/routines-fire` | Serviços gerenciados na nuvem Anthropic + GitHub App proprietário; incompatível com arquitetura local BYOK do `nycode`. |
| **C-17** | **Fast Mode (`/fast`), `Advisor` server-side, `Artifact` (`claude.ai`), `EndConversation`, `Channels` cloud, `/passes`, `/stickers`, `/upgrade`, `/powerup`, `claude-tag`** | `code.claude.com/docs/en/{fast-mode,advisor,artifacts,channels,claude-tag}.md`, `tools-reference.md` | Dependem de billing proprietário (usage credits), ferramentas server-side exclusivas da API/conta Anthropic ou hospedagem `claude.ai`. |
| **C-18** | **Telemetria first-party (`mods/telemetry` → `api.anthropic.com/api/event_logging/v2/batch`), `mods/privacy` (e-mail de conta Anthropic) e Analytics cloud** | `mods/telemetry/hooks/entries/ingest-url.ts:9`, `mods/privacy/hooks/register.ts:26-134`, `analytics.md` | Telemetria fechada de fabricante e proteção específica de conta Anthropic. No `nycode`, privacidade de segredos é melhor resolvida por redação local + credential masking ([Achado 19](achados/19-sandbox-os-bwrap-seatbelt-e-credential-masking.md)) e OTel padrão neutro ([Achado 10](achados/10-otel-metricas-logs-e-body-capture-opt-in.md)). |
| **C-19** | **Claude in Chrome, Voice Dictation e Computer Use macOS GUI** | `code.claude.com/docs/en/{chrome,voice-dictation,computer-use}.md` | Produtos/extensões proprietárias multi-modal/browser fora do núcleo CLI (`docs/PRD.md`). |
| **C-20** | **Código dos 7 `mods/` e plugins de `anthropics/claude-code` (`LICENSE.md:1`)** | `claude-code-ref/LICENSE.md:1` (`© Anthropic PBC. All rights reserved.`) | **Proibição legal explícita:** nenhum trecho de código, shader, fixture ou manifest é portável. Toda proposta nesta auditoria é estritamente clean-room. |

---

## 4. Fora do Escopo do PRD ou Baixo Retorno / Manutenção Desproporcional

| ID | Recurso do CC | Evidência no CC | Motivo da rejeição |
|---|---|---|---|
| **C-21** | **`mods/easel` (gráficos inline Braille/SVG e auto-charts de 8 formatos de métricas)** | `claude-code-ref/mods/easel/` (**1.812 arquivos**!) | Custo de manutenção massivo (53% de todo o repositório `claude-code-ref`) com zero impacto em acerto ou custo de engenharia de software; fora do `docs/PRD.md`. |
| **C-22** | **Pacote de compliance HIPAA (`mods/hipaa-default`, `settings-hipaa.json`), MDM nativo (macOS `.mobileconfig`/plist, Windows ADMX/Registry), `server-managed-settings`, `policyHelper` e `claude gateway`** | `mods/hipaa-default/`, `examples/mdm/*`, `examples/gateway/{aws,gcp}/*`, `server-managed-settings.md` | Infraestrutura de TI corporativa / compliance vertical fora do escopo do `nycode` beta (`docs/PRD.md`); `managed-settings.json` + `managed-settings.d/` em disco já atendem governança local. |
| **C-23** | **Extensões nativas de IDE (VS Code / JetBrains) e GitHub App hospedado (`claude-code-action`)** | `vs-code.md`, `jetbrains.md`, `github-actions.md` | Produtos completos separados com ciclo de release próprio fora do binário CLI único (`docs/PRD.md`). O [Achado 12](achados/12-rpc-protocolo-bidirecional-e-sdk-prewarm.md) já viabiliza integração externa via RPC/SDK limpo caso o dono decida criar cliente IDE no futuro. |
| **C-24** | **Customizações cosméticas de TUI (`spinnerVerbs`, `spinnerTipsOverride`, `emojiCompletionEnabled`, `companyAnnouncements`, `feedbackSurveyRate`, `footerLinksRegexes`)** | `settings-schema.json:2048,3352-3400,3439,4124,4251` | Ruído de superfície sem retorno em acerto, custo, segurança ou latência; adiciona dívida de schema. |
| **C-25** | **Nicho de plataforma/VCS (`CLAUDE_CODE_PERFORCE_MODE`, `wslInheritsWindowsSettings`, `allowAppleEvents`, `sshConfigs` Desktop, `claude import`)** | `CHANGELOG.md` `v2.1.98`, `settings-schema.json:3345,3863,3982`, `cli-help/import.txt` | Nicho muito estreito frente aos gargalos de alto retorno do backlog. |
| **C-26** | **Sistema completo de 27 contextos de keybindings + acordes arbitrários (`keybindings.json` formato `command:<nome>`)** | `keybindings.md` | Alta complexidade de TUI com retorno marginal sobre os 95 atalhos configuráveis do `nycode` (os bugs pontuais de Vim `ctrl+r` e `$schema` já foram cobertos no [Achado 14](achados/14-corrigir-bugs-menores-output-style-lsp-e-shell.md)). |
