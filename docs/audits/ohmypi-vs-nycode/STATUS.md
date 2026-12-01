# Status de implementação (oh-my-pi v19.2.1 -> nycode)

Atualizado em 2026-11-30. Branch `docs/ohmypi-vs-nycode-audit`, PR #452 (OPEN, base `main`).

Referência de escopo: [backlog.md](backlog.md) (10 Classe A + 19 Classe B), fichas em `achados/01..29`.

**Resultado: os 29 achados acionáveis estão implementados por completo, incluindo os recortes de médio/longo prazo das fichas (servidor ACP do 21, DAP do 23 e o modo hashline no produto do 13).** Os 10 de Classe A estão ligados por padrão. Nos 19 de Classe B, o que muda o comportamento do modelo fica atrás de uma flag `NYCODE_*` desligada por padrão até o eval de adoção (regra em "Decisões de design").

## Trilhas 1 a 3 (commits já publicados na branch)

| Trilha | Commit | Achados |
|---|---|---|
| 1 | `7d0570d6b` | 01, 02, 05, 12, 29 (buffer) |
| 2 | `505861d9d` | 06, 19, 24 (TS puro), 25, 27 (parte), 29 (parte), 03 (parte) |
| 3 | `c068564e3` | 26, 04, 07, 28 |
| Ligação dos helpers | `83a7a38f4`, `874312465` | 03 (`fitOutputTokensToContextWindow` no caminho de requisição), 27 (`NYCODE_STREAM_IDLE_MS`, rejeição de mídia sem retry), 29 (`NYCODE_LEAK_HEAL`), 07 (`tools.timeouts.*` propagado a bash, web, MCP e extensões) |
| Merge de `main` | `cf95ff453` | #459 integrado; conflitos em `cli/args.ts` e `core/bug-report.ts` resolvidos (ver "Contratos alterados") |

Os quatro helpers que a versão anterior deste arquivo listava como "exportados e não ligados" (03, 27, 29, 07) estão ligados desde `83a7a38f4`/`874312465`.

## Trilha 4 (esta entrega): os 14 achados que estavam sem código

| Achado | O que foi implementado | Onde | Liga/desliga | Testes |
|---|---|---|---|---|
| **08** read-supersede | `read` grava `details.range` (arquivo, linhas, total). Antes de cada prompt, os resultados de `read` cobertos por uma leitura posterior do mesmo arquivo viram um aviso curto via `appendContextEdit`, só quando compensa: cache de 5 min expirado, ou economia ≥ reescrita do sufixo | `core/tools/read.ts`, `core/compaction/tool-result-pruning.ts`, `core/agent-session.ts` (`_supersedeRepeatedReads`) | `NYCODE_READ_SUPERSEDE=1` | `test/suite/agent-session-read-supersede.test.ts` |
| **09** minimizador de bash | Filtros para test runners, `cargo`, instalação de pacotes, builds e `git`: linhas de falha sempre mantidas, linhas repetidas colapsadas, comandos com pipe/redirecionamento intocados, saída bruta sempre salva e caminho no rodapé | `core/bash-minimizer.ts`, `core/tools/bash.ts` | `NYCODE_BASH_MINIMIZE=1` | `test/bash-minimizer.test.ts` |
| **10** shake (handoff = cache reuse de main) | (a) `shake`: na compactação por limite, resultados de texto antigos com 1500+ tokens, fora de `keepRecentTokens`, vão para arquivo e são substituídos por um ponteiro; se isso basta, a sumarização LLM não roda. (b) handoff: **já existe em main** como reuso do prefixo em cache na compactação (`compactWithCacheReuse`, `NYCODE_COMPACT_CACHE_REUSE=1`, vindo de #460); a cópia desta branch (`summarizeInWarmPrefix`, `NYCODE_COMPACTION_HANDOFF`) saiu no rebase | `core/compaction/tool-result-pruning.ts`, `core/agent-session.ts` | `NYCODE_SHAKE=1` | `test/suite/agent-session-shake.test.ts` |
| **11** LSP reativo | (a) A espera pós-edição acaba 100 ms após o `publishDiagnostics`; `diagnosticsWaitMs` passa a ser teto (padrão). (b) `DiagnosticsLedger`: só erros novos por arquivo. (c) Parâmetro opcional `symbol` em `lsp_hover`/`lsp_definition`/`lsp_references` | `extensions/lsp/diagnostics.ts`, `extensions/lsp/index.ts` | (a) padrão; (b) `NYCODE_LSP_LEDGER=1`; (c) `NYCODE_LSP_SYMBOL=1` | `test/harness/lsp/reactive/reactive-diagnostics.test.ts` |
| **13** hashline + eval | Passo 1: eval pareado `replace` vs `hashline-lite` sobre 3 correções de bug (acerto exato por arquivo, tokens/custo por execução). Passo 2: modo hashline no produto — `read` mostra `N#TAG\|linha`, tool `edit_lines` troca uma faixa conferindo as tags (preserva CRLF, fila de mutação, `exclusive`), prefixos copiados para `edit` são removidos. Formato único em `extensions/hashline-edit/hashline.ts`, reusado pelo eval via `@nycode/coding-agent` | `extensions/hashline-edit/`, `packages/evals/src/hashline-lite.ts`, `packages/evals/evals/edit-format.eval.ts`, projeto `edit` + script `eval:edit` | `NYCODE_EDIT_MODE=hashline`; eval executado (ver Verificação) | `test/harness/extensions/hashline-edit/hashline-edit.test.ts`, `packages/evals/test/hashline-lite.test.ts` |
| **14** guardas | `StreamingEditGuard` (aborta `edit` em stream quando um `oldText` completo não existe; até 2 por turno do usuário; reinicia o turno com o motivo); guarda de arquivo gerado (recusa a 1ª edição de arquivo com banner; repetir prossegue). A guarda de chamadas idênticas **já existe em main** (aviso de loop do agent loop, ligado por padrão, `NYCODE_DISABLE_LOOP_WARNING`); o `ToolCallLoopGuard` desta branch saiu no rebase | `extensions/tool-guards/` | `NYCODE_STREAM_EDIT_GUARD=1`, `NYCODE_GENERATED_GUARD=1` | `test/harness/extensions/tool-guards/tool-guards.test.ts` |
| **15** subagente tipado | `isolated` (worktree por chamada) e `outputSchema` (resposta final validada com o validador JSON Schema de `@nycode/ai`; inválida = falha), em single, `tasks[]` e background | `extensions/subagent/typed-output/`, `core/params.ts`, `core/run.ts`, `core/modes.ts` | `NYCODE_SUBAGENT_TYPED=1` (schema) | `test/harness/subagent/typed-output.test.ts` |
| **16** `/guided-goal` + orçamento | O orçamento **já existe em main** (`/goal --budget-tokens N --max-minutes M`, aviso em 80%, vindo de #460); a sintaxe `budget=200k` desta branch saiu no rebase. `/guided-goal` monta a condição por entrevista (só TUI) e passa o orçamento como `--budget-tokens` | `extensions/goal/guided.ts`, `extensions/goal/index.ts` (`handleGoal`) | comando opt-in; zero tokens sem `/goal` | `test/harness/goal/goal-lifecycle.test.ts` (2 casos de `/guided-goal`), `goal-budget.test.ts` de main |
| **17** turno/loop | Sugestão de até 3 nomes em `Tool X not found`; `concurrency: "shared" \| "exclusive"` no `AgentTool` com barreira no lote paralelo (`edit`/`write` exclusivos). O retry de turno `stop` vazio **já existe em main** (`_isAnomalousEmptyCompletion`, `NYCODE_EMPTY_COMPLETION_RETRY`); a cópia desta branch (`core/empty-stop.ts`, `NYCODE_EMPTY_STOP_RETRY`) saiu no rebase | `packages/agent/src/tool-not-found.ts`, `agent-loop.ts`, `types.ts` | padrão | `packages/agent/test/tool-concurrency.test.ts` |
| **18** web API-first | `web_search` sobre SearXNG/Brave/Tavily/Exa (GET/POST com chave), pelo mesmo `fetchText` com `resolveAndPin`; `web_fetch` lê o `<link rel="alternate" type="text/markdown">` e, para página SPA vazia, `/llms.txt` | `extensions/web/search-backends.ts`, `extensions/web/index.ts`, `_shared/web/web-transport.ts` | `NYCODE_WEB_SEARCH_BACKEND` + chave; `NYCODE_WEB_ALTERNATE=1` | `test/harness/web/web-api-first.test.ts` (inclui SSRF bloqueado) |
| **20** ofuscação de segredos | Placeholders HMAC (`«secret:…»`, chave por instalação 0600) no lugar de segredos de ambiente (nome sensível, ≥ 16 chars, entropia ≥ 3) e formatos de alta confiança em toda requisição ao modelo; restauração nos argumentos de tool. Blocos `thinking`, ids e assinaturas intocados; mapeamento determinístico preserva o cache | `extensions/secrets-obfuscator/` | `NYCODE_SECRETS_OBFUSCATE=1` | `test/suite/secrets-obfuscator.test.ts` |
| **21** RPC + ACP | Fase 1: `set_frame_limit` (opt-in, ≥ 16 KiB): eventos acima do teto chegam encolhidos com `truncatedFrame: true`; respostas nunca são cortadas; `RpcClient.setFrameLimit`. Deltas de `message_update`: já atendido (ver "Correções da auditoria"). Fase 2: `--mode acp`, agente Agent Client Protocol v1 (JSON-RPC por linha no stdio): `initialize`, `authenticate`, `session/new` (cwd absoluto; servidores MCP stdio e HTTP do cliente registrados via `registerMcpServer`), `session/prompt` (text/image/resource/resource_link; `session/update` com mensagem, raciocínio, `tool_call`/`tool_call_update`), `session/cancel` → `stopReason: "cancelled"` | `modes/rpc/frame-limit.ts`, `rpc-*.ts`, `modes/acp/`, `cli/args.ts`, `main.ts`, `docs/rpc-commands.md`, `docs/cli.md` | comando RPC; `--mode acp` | `test/rpc-frame-limit.test.ts`, `test/rpc-prompt-response-semantics.test.ts`, `test/suite/acp-mode.test.ts`, `test/args.test.ts` |
| **22** `/commit` + conflitos | `/commit <msg>`: só arquivos que a sessão editou com `edit`/`write`, via `git commit --only -- <paths>` (staging alheio intocado, nunca `git add -A`, hooks rodam); `/conflicts [path]`: blocos ours/base/theirs com linhas | `extensions/commit/` | comando (zero tokens até usar) | `test/harness/extensions/commit/commit.test.ts` (repo git real em tmp) |
| **23** leitores + DAP | `read` entende `db.sqlite[:tabela]` (`node:sqlite`, read-only, paginado), `x.json?q=.a[0]` (dot-path; contorno para JSON grande), `.zip`/`.tar(.gz)[:membro]` (`node:zlib`, limites contra bomba). DAP: tool `debug` (launch com breakpoints, set_breakpoints, continue/next/step_in/step_out, stack, variables, evaluate, stop) sobre cliente DAP em `node:child_process` com framing Content-Length; exposição `deferred` (zero tokens até `tool_search`); adaptadores debugpy, lldb-dap e `<agent dir>/dap.json` (nunca do projeto) | `core/structured-read/`, `core/tools/read.ts`, `extensions/dap/` | `NYCODE_STRUCTURED_READ=1`, `NYCODE_DAP=1` | `test/structured-read.test.ts`, `test/harness/extensions/dap/dap.test.ts` (adaptador DAP falso com o protocolo real) |

Todas as variáveis novas estão em `packages/coding-agent/docs/environment-variables.md`. As extensões novas (`tool-guards`, `secrets-obfuscator`, `commit`, `hashline-edit`, `dap`) estão registradas em `extensions/index.ts` e classificadas `optional` em `docs/specs/0005-core-scope.md`.

## Recortes de médio/longo prazo (antes condicionais, agora implementados)

| Recorte | Entrega | Limite assumido |
|---|---|---|
| **21 fase 2: servidor ACP** | `--mode acp` (ver tabela acima) | `session/load`, MCP via SSE (depreciado pelo MCP) e as pontes `fs`/`terminal` do cliente não são oferecidos; as capabilities enviadas no `initialize` dizem isso ao cliente |
| **23 DAP** | extensão `dap`, tool `debug` `deferred` | uma sessão de depuração por vez; reverse requests (`runInTerminal`) respondidos como não suportados |
| **13 passo 2: hashline no produto** | `NYCODE_EDIT_MODE=hashline` | desligado por padrão, decidido pelo eval: acerto igual (3/3 nos dois braços), sem ganho que justifique trocar o padrão |

## Correções da auditoria (fatos verificados no código atual)

- **21, deltas de RPC**: a ficha afirmava que o `nycode` "emite snapshot acumulado completo no evento `message_update`". O código atual já emite só o delta: `modes/json-event.ts` (`toJsonEvent`) remove `message` e `partial` dos eventos de streaming. O item `messageUpdates: "delta"` não precisava de código.
- **17, `retainCompletedToolCalls`**: não se aplica. O `nycode` só executa tools depois que a mensagem do assistente termina (`agent-loop.ts`, `executeToolCalls`), então uma mensagem com `stopReason` `error`/`aborted` não tem chamadas já executadas para preservar.

## Contratos alterados (registro de contrato antigo → novo)

- **`read` `details`**: antes `undefined` para leitura sem truncagem; agora `{ range: { absolutePath, startLine, endLine, totalLines } }` (achado 08). `details` não vai ao modelo. `test/tools.test.ts` foi atualizado para o novo contrato.
- **Nomes no bug report** (merge com #459): `collectNycodeEnvVariableNames` lista só `NYCODE_*`; `PI_*` deixou de entrar, como já exigia `bug-report.test.ts` do `main`. O teste de trilha 3 foi alinhado.
- **Flags CLI `--plan` e `--strict-mcp-config`** (merge com #459): são booleanas embutidas mesmo sem registro e não consomem o prompt posicional. O teste de reconciliação em dois passos passou a usar uma flag não embutida (`--dry-run`) para continuar testando o mesmo mecanismo.
- **Teste `model-complete`**: o fake de `ExtensionAPI` ganhou `getSettings`. `web_fetch` lê `tools.timeouts.web_fetch` desde `874312465`, e esse teste falhava na branch antes desta entrega.
- **Mensagens de `--mode`**: a lista de modos válidos passou a incluir `acp` (`--mode requires text, json, rpc, or acp`); `test/args.test.ts` foi atualizado e ganhou um caso para `--mode acp`.
- **Bug pré-existente corrigido**: `packages/evals/evals/documentation-audit.eval.ts` importava `Type` de `@nycode/ai`, que não o exporta; passou a importar de `typebox` (declarado em `devDependencies` do `packages/evals`).
- **Harness de `goal-lifecycle`**: o fake guarda os comandos por nome, porque a extensão agora registra `/goal` e `/guided-goal`.

## Verificação

Tudo local, na árvore de trabalho (sem commit, sem CI, sem rebase), em 2026-11-30:

- `npm run check` (Biome, deps pinadas, imports, install-lock, `tsc` raiz e exemplos, browser smoke): **exit 0**.
- `npm run build`: **exit 0**.
- `./test.sh` (todos os `packages/*`, ambiente isolado sem chaves): **exit 0** na 2ª execução.
  - Por pacote (arquivos de teste / testes, *skipped* = testes e2e/live sem chave):
    - `agent-core`: 8 arquivos / 108 testes.
    - `ai`: 179 arquivos (+24 skipped) / 2031 testes.
    - `chord`: 248 arquivos (+12 skipped) / 3813 testes.
    - `codemode`: 6 arquivos / 231 testes.
    - `coding-agent`: 764 arquivos (+6 skipped) / 7612 testes.
    - `durable`: 106 + 25 + 2 arquivos / 2039 + 555 + 38 testes.
    - `env`: 8 arquivos / 128 testes.
    - `evals`: 8 arquivos / 60 testes.
    - `mcp`: 17 arquivos / 142 testes.
    - `schema`: 8 arquivos / 8748 testes.
    - `telemetry`: 6 arquivos / 52 testes.
    - `tui`: verde.
  - Depois dela: `npm run check` de novo com exit 0, e os testes acrescentados em seguida (`dap`, `commit`) mais os três arquivos corrigidos passaram (9 arquivos / 84 testes).
  - A 1ª execução falhou em 3 arquivos, todos causados por esta entrega e corrigidos:
    - `config-schemas.test.ts`: `schemas/settings.schema.json` estava desatualizado desde as trilhas 2-3 (`modelThresholds`, `fallbackChains`, `pathScopedModels`, `tools.timeouts`); regenerado com `npm run generate:schemas`.
    - `comandos/catalog.test.ts`: `/commit`, `/conflicts` e `/guided-goal` ganharam entrada pt-BR no catálogo.
    - `read-streaming.test.ts`: o algoritmo de referência passou a produzir o `details.range` do novo contrato do `read`.
- Passos do `scripts/ci/run-static.sh` rodados à mão, porque ele só enxerga `BASE..HEAD` commitado:
  - `skill_lint`, `check-refs`, `core_scope` (91 peças), `criterio2`, `residuo`: todos exit 0.
  - `structure_changed` sobre os 101 arquivos alterados: 0 problemas.
  - markdownlint dos `.md` alterados, com a config do repo: 0 erros novos (`rpc-commands.md` mantém os 46 que já tinha).
  - `ruff`, `mypy`, `shellcheck`, `shfmt`, `pytest + coverage` e `diff-cover` não se aplicam: o `diff-cover` do repo mede só Python, e nenhum arquivo Python ou shell foi alterado. `bench oracles` também não se aplica (`bench/` intocado).
- Cobertura de linhas dos 30 arquivos TS novos (vitest + v8, testes focados): **todos ≥ 80%**.
  - Mínimo: `core/structured-read/index.ts` com 80,0%.
  - Os demais vão de 84% a 100%; `commit/index.ts` 94,0% e `dap/client.ts` 96,1% depois dos testes de caminhos de erro.
- **Validação com modelo real** (assinaturas OAuth do dono, sem cobrança por token; nada de CI nem `bench-pr`):
  - **Eval de edição** (`npm run eval:edit`, `anthropic/claude-haiku-5-5`, 3 casos × 2 braços):
    - 1ª rodada: `replace` 3/3, `hashline-lite` 2/3. A falha revelou um **bug** do formato hashline: o modelo copiou a tag como aparece na tela (`#8e3f`), e `applyLineEdit` só aceitava `8e3f`. Corrigido (tag com ou sem `#`, sem diferenciar maiúsculas), com teste de regressão.
    - 2ª rodada, depois da correção: **ambos 3/3**. Tokens totais: `replace` 30.406, `hashline-lite` 21.376 (−30%). Saída: 1.087 contra 1.071. Custo estimado: US$ 0,00122 contra 0,00124. Chamadas de tool: 6 e 6.
    - **Decisão** (critério da ficha 13, "adotar só com ganho de acerto e paridade de custo"): sem ganho de acerto em n=3, `NYCODE_EDIT_MODE=hashline` continua opt-in. A economia de tokens do braço hashline vem em parte das descrições curtas das tools do protótipo; ligar por padrão pede uma amostra maior em `bench/`.
    - Primeira tentativa via `antigravity-acp`: não chegou ao modelo, porque o harness isolado só carrega provedores embutidos (6× `Eval model not found`).
  - **Smoke de todas as flags opt-in juntas** (`nycode -p --mode json`, `claude-haiku-5-5`, repositório temporário, 16 flags `NYCODE_*` ligadas): exit 0. O `edit_lines` corrigiu `add()` (`a - b` → `a + b`), `read data.json?q=.items[0].name` devolveu `alpha`, o bash rodou e o valor do segredo de ambiente não apareceu em nenhum evento visível ao modelo.
  - **Smoke do `--mode acp`** (JSON-RPC pelo stdin, `claude-haiku-5-5`):
    - `initialize` → `protocolVersion: 1`, `session/new` → `sessionId`;
    - `session/prompt` → updates `tool_call` (`read calc.py`, `in_progress`), `tool_call_update` (`completed`) e `agent_message_chunk` com a resposta `add`, e resultado `stopReason: "end_turn"`;
    - nenhuma linha fora do protocolo no stdout.

## Rebase sobre `main` e sobreposição com #460

- A branch foi rebaseada (squash) sobre `origin/main` `b0636f660` na branch nova `feat/ohmypi-audit-epic`, sem force push; o PR #452 (branch antiga) foi substituído. 13 arquivos tiveram conflito.
- O #460 (audit do Codex) e trabalhos anteriores de `main` já tinham quatro comportamentos que esta branch duplicava. Ficou a versão de `main` e a cópia desta branch saiu:

| Achado | Cópia removida | Versão de `main` mantida |
|---|---|---|
| 10 (handoff) | `summarizeInWarmPrefix`, `NYCODE_COMPACTION_HANDOFF` | `compactWithCacheReuse`, `NYCODE_COMPACT_CACHE_REUSE` |
| 14 (laço de chamadas iguais) | `ToolCallLoopGuard`, `NYCODE_LOOP_GUARD` | aviso de loop do agent loop (`NYCODE_DISABLE_LOOP_WARNING`) |
| 16 (orçamento) | `/goal budget=200k`, `goal/budget.ts` | `/goal --budget-tokens N --max-minutes M` |
| 17 (turno vazio) | `core/empty-stop.ts`, `NYCODE_EMPTY_STOP_RETRY` | `_isAnomalousEmptyCompletion`, `NYCODE_EMPTY_COMPLETION_RETRY` |

- Conflitos resolvidos juntando as duas versões: `retry.ts` (o `Retry-After` desta branch vale também no retry estendido de conexão de `main`), `transform-messages.ts` (fica o descarte de resultados órfãos de `main`, que já cobre o caso), `bash.ts`, `read.ts`, `args.ts`, `main.ts`, `subagent/core/modes.ts`, `mcp/runtime/runtime.ts` e `agent-loop.ts`.

## Review (skill `pr-review`) e correções

Os dois revisores delegados (`security-reviewer`, `code-reviewer`) falharam por cota da Devin (único provedor permitido para subagentes); o review foi feito na sessão principal, com a skill `pr-review`, sobre todo o diff do PR rebaseado. As áreas de fronteira de confiança da trilha 4 foram lidas por completo; das trilhas 1 a 3, o pool de credenciais (`auth-storage.ts`) foi revisado por risco. Cada defeito confirmado ganhou um teste que falhou antes da correção:

| # | Severidade | Defeito | Correção | Teste |
|---|---|---|---|---|
| R1 | alta | `--mode acp`: `session/new` criava a sessão sem decidir project trust (as extensões de um projeto não confiável executavam; o marcador do teste foi criado) e sem as flags de recurso da CLI (`--no-extensions`, `--no-mcp`, `-e`) | `runAcpMode` recebe o resolvedor de trust e as opções de recurso da CLI de `main.ts`; a sessão nasce não confiável até o resolvedor decidir | `test/suite/acp-mode.test.ts` |
| R2 | média | `debug launch` (`NYCODE_DAP`) iniciava um programa sem passar pelo guard | o gate julga o launch como o comando Bash que ele inicia | `test/harness/permissions/gate.test.ts` |
| R3 | média | `edit_lines` (`NYCODE_EDIT_MODE=hashline`) escrevia arquivos sem o guard de Edit e resolvia `@arquivo` diferente do `edit` | julgado como Edit do arquivo; caminho resolvido por `resolveToCwd` | `gate.test.ts`, `hashline-edit.test.ts` |
| R4 | alta | leitura estruturada (`NYCODE_STRUCTURED_READ`): `auth.json?q=.x` passava pelo deny de segredos do Read, porque o guard via o caminho com o sufixo | o guard julga a parte do arquivo (`parseStructuredPath`) | `gate.test.ts` |
| R5 | média (ligado por padrão) | a espera reativa do LSP aceitava um `publishDiagnostics` atrasado da versão anterior do documento e devolvia erros velhos | só conta publicação da versão editada ou posterior (o cliente já anuncia `versionSupport`) | `reactive-diagnostics.test.ts` |
| R6 | baixa | `/commit` ignorava arquivos editados por `edit_lines` e `@caminho` | `edit_lines` entra no conjunto; caminho por `resolveToCwd` | `commit.test.ts` |
| R7 | baixa | `/commit` deixava entradas `git add -N` no índice quando o commit falhava (hook) | `git reset -q -- <novos>` na falha | `commit.test.ts` |

Riscos residuais registrados, sem correção nesta entrega:

- Pool de credenciais com OAuth: o pin da sessão usa o hash do refresh token; quando outro processo renova o token, a sessão pode trocar de conta uma vez (perde o cache de prompt naquela troca). Só afeta quem configurou um pool em `auth.json`.
- Backends REST do `web_search`: um redirect para o mesmo host com troca de `https` para `http` reenviaria a chave da API em texto claro. Os quatro backends são URLs `https` fixas de provedores; nenhum faz esse redirect hoje.

## Estado do git

- Branch `feat/ohmypi-audit-epic` (squash rebaseado sobre `main`), PR novo que fecha o épico [#469](https://github.com/marcioazam/nycode/issues/469); o PR #452 foi fechado apontando para ele.
- Hooks de commit: `check-lockfile-commit` (com `NYCODE_ALLOW_LOCKFILE_CHANGE=1`, linha do `typebox` em `packages/evals`), `check-leaks.sh --staged` e `npm run check`.
- Para o leak scan passar, três docs perderam identificadores pessoais que já estavam em `main`: `docs/rpc.md` (links relativos para `../src/modes/rpc/`), `docs/cli.md` ("the project's GitHub Releases") e `docs/rpc-commands.md` (exemplo `/path/to/project`).

## Decisões de design

- Achado de Classe B que muda comportamento do modelo só entra por padrão se for correção de bug sem custo de token; o resto fica atrás de flag `NYCODE_*` até eval (mesma regra da auditoria ZCode). Por isso ficaram ligados por padrão só a espera reativa do LSP (11a, só latência), a sugestão em `Tool not found` (17, só no erro) e a barreira `exclusive` de `edit`/`write` (17, correção de ordem sem tokens).
- Nada de Rust/Bazel/`bun:sqlite`: o que dependia disso foi portado em TS puro (`node:sqlite`, `node:zlib`) ou rejeitado (`rejeitados.md`).
- O `CacheWarmer` nunca faz `prewarm` quando o endpoint já recusou `maxTokens: 0` (memória por modelo na sessão).
- CHANGELOGs: não escritos, porque a branch não é `main` e o repositório só aceita entrada de changelog em mudança para `main`.
