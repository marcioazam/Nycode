# Integração do `main` no épico Claude Code (2026-11-30)

PR #465 (`epic/claudecode-audit-improvements`). O `main` avançou cinco commits depois do último merge do épico,
dois deles épicos de código: auditoria do Codex CLI (#460) e auditoria do OhMyPi (#471, `docs/audits/ohmypi-vs-nycode/`). O merge de
`origin/main` (`cc4d343c2`) gerou 66 arquivos em conflito (170 trechos, 3 deles add/add). Este registro guarda o
diagnóstico dos gates vermelhos, cada decisão de integração e o que ficou para depois.

## Diagnóstico dos gates vermelhos do head `21626dc40`

- `ci-security`: o `semgrep --error` (baseline = base do PR) achou 20 ocorrências bloqueantes em código novo do
  épico: `RegExp` não literal (`sandbox/credentials.ts`, `mcp/policy.ts`, `rpc/rpc-control.ts`,
  `utils/cgroup-memory.ts`), `path.join`/`path.resolve` com nome vindo do disco (`session-manager.ts`,
  `tools/find.ts`), `spawn` da tool bash (`tools/bash.ts`), escape HTML por `replaceAll` encadeado
  (`cross-session/index.ts`, `subagent/fork/sanitize-output.ts`) e a URL de WebSocket sem TLS num documento
  (`superficie.md`). `osv-scanner`, `gitleaks` e o restante passaram.
- `CodeQL`: 8 alertas novos em código do PR (7 altos, 1 médio): viés de módulo em aleatório criptográfico
  (`credentials.ts:89`), regex exponencial (`read-pdf.ts:137`), regex polinomial (`worktree/manager.ts:103`,
  `worktree/pr-ref.ts:33`, `modes/structured-output.ts:200/205`), timer com duração vinda do par
  (`cross-session/server.ts:185`) e comando de shell com caminho absoluto não controlado
  (`hooks/runners.ts:255`, cuja fonte era `process.execPath` num teste).
- `bench-pr`: `NOT_COMPARABLE` com 0 tarefas pareadas, porque a baseline do `main` estava vazia.

## Correções dos achados de segurança

- Código corrigido: `randomBase32` usa os 5 bits baixos (alfabeto de 32 símbolos, sem viés); a regex de arrays
  do PDF não deixa `[^[\]]` consumir parênteses; `sanitizeWorktreeName` apara hífens por varredura de índice;
  `parsePrRef` lê MR do GitLab com `URL` em vez de uma regex com host `[^/]*gitlab[^/]*` (novo teste com host de
  300 mil caracteres); a cerca de JSON do `structured-output` usa `[^\S\n]*\n`; a espera do `cross-session`
  limita a duração por comparação explícita; o teste de flood dos hooks roda `node` do `PATH`.
- Escape de atributo XML centralizado em `extensions/_shared/util/xml-escape.ts` (uma passada, sem
  `replaceAll` encadeado), usado por `cross-session` e pelo handback de subagentes.
- `nosemgrep` com justificativa, no padrão já usado no repositório, onde a entrada é confiável por contrato:
  regex de configuração do usuário (credenciais do sandbox, matcher de hook via RPC), glob já escapado (política
  MCP, exclusões de cgroup), nome de `readdir`, caminho emitido pela própria busca e o `spawn` da tool bash.
- `superficie.md`: "servidor MCP embutido via WebSocket local sem TLS" no lugar da URL de WebSocket sem TLS.

## Decisões de integração

Regra: quando os dois lados implementaram a mesma coisa, o desenho do `main` é a base e o extra do épico é portado
para ele; quando o recurso do épico é mais amplo e o do `main` é opt-in, o do épico fica e o do `main` entra nele.

- `permissions/gate.ts`: gate do épico (regras declarativas, auto mode, `gateUserBash`) com a nota de recusa
  digitada do `main` (`consumeLastPermissionSteerNote`) dentro de `resolveAsk`.
- `settings-nycode.ts`: união de `tools.edit` (épico) e `tools.timeouts` (`main`), mais `fallback`, `web` e
  `todo.mode` do épico.
- `skills.ts`: fica o orçamento sempre ativo do catálogo do épico (achado 26: 1% da janela, teto de 8.000
  caracteres, encurta e depois só o nome); o orçamento opt-in `NYCODE_CONTEXT_BUDGET` do `main` fica coberto.
  `test/context-budget.test.ts` passou a afirmar o orçamento (até 8.001 caracteres, os 20 nomes, nenhuma
  descrição acima de 1.024) em vez de exatamente 7 descrições, que era a saída do algoritmo descartado.
  `parseFlatFrontmatter` do `main` fica.
- `anthropic-messages.ts`: um só construtor de blocos de sistema. O do `main` (`<cwd>` fora do cache, contagem de
  breakpoints para as mensagens) agora também divide em `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` (achado 22) e deixa o
  bloco de identidade sem marca quando há divisão. O `buildSystemBlocks` separado do épico saiu.
- `system-prompt.ts`: seções estática e dinâmica do épico com o `dedupeContainedContextFiles` do `main`.
- `compaction.ts`: o `runSummarizationWithRecovery` do épico (recuperação em 3 tentativas) aplica o
  `extractSummaryCheckpoint` do `main` (cabeçalhos por chamada) e lança `SummarizationOverflowError` num
  estouro que não absorveu, para o `summary-recovery` do `main` ainda cortar e tentar de novo.
- `microcompact.ts` (add/add): os dois mecanismos no mesmo módulo, ambos desligados por padrão: o do épico por
  settings (`compaction.microcompact.mode` ou `NYCODE_MICROCOMPACT=off|auto|server|client`) e o do `main`
  (`NYCODE_MICROCOMPACT=1`).
- `agent-loop.ts`: agendador paralelo do `main` (execuções compartilhadas e exclusivas) com o
  `AbortController` filho por chamada do épico dentro de `createParallelToolRun`.
- `sdk.ts`: `buildRequestOptions(model, options)` do épico com o `outputSchema` só da sessão do `main`.
- `agent-session.ts`: união de imports e campos; os dois microcompactadores; a decisão de retry testa primeiro o
  retry de resposta vazia e o reset de raciocínio assinado do `main` e depois o fallback por recusa, retry e
  sobrecarga do épico; `prompt()` mantém o caminho `verbatim` e a limpeza de invisíveis do épico com as checagens
  de abort do `main`. Os dois disjuntores de auto-compactação ficam (o de 3 falhas do épico, sempre ativo, e o de
  ciclos do `main`, opt-in por `NYCODE_AUTOCOMPACT_BREAKER=1`).
- `utils/atomic-write.ts` (add/add): `writeFileAtomicSync` e `backupCorruptFileOnceSync` do `main` (configs) e
  `atomicWriteFile`/`atomicWriteFileSync` do épico (tools) no mesmo módulo, com os auxiliares de caminho do `main`.
- `tools/file-read-state.ts` (add/add): funções por sessão do `main` (dedup de leitura,
  `NYCODE_READ_BEFORE_EDIT`) e a classe `FileReadState` do épico (`tools.edit.requireReadBeforeEdit`, padrão
  `strict`) no mesmo módulo.
- `tools/read.ts`: leitura do épico (números de linha, guardas de binário/PDF/FIFO, `allow_large`, saída
  estruturada) com a leitura estruturada (`NYCODE_STRUCTURED_READ`), o stub de dedup, `details.range` e
  `recordRead` do `main`. Um só formato de número de linha (o do épico).
- `tools/edit.ts`, `tools/write.ts`: as duas checagens de ler-antes-de-editar; escrita atômica do épico (o
  `write` troca o arquivo por rename e mantém o modo, em vez da sobrescrita no lugar do `main`);
  `stripLineNumberPrefixes` e `recordWrite` do `main`.
- `tools/bash.ts`: as duas semânticas de código de saída (`NYCODE_BASH_SEMANTIC_EXIT` do `main` primeiro, depois
  `classifyBashExit` do épico), timeout por tipo de shell do épico com o timeout padrão configurável do `main`, e
  `forgetReads` do `main`.
- `ui/diff.ts`: resolução do repositório com `--git-dir`/`--work-tree` fixos, `SAFE_GIT_DIFF_ARGS` e checagem de
  caminho dentro da raiz do épico; o wrapper de git também aplica `SAFE_INTERNAL_GIT_CONFIG_ARGS` e
  `scrubRepoLocalGitEnv` do `main`, e o teto de 1 MiB para não rastreados do `main` fica.
- `ui/btw.ts`: `completeSideQuestion` do épico primeiro, depois o pedido efêmero com prefixo quente do `main`,
  depois o transcrito simples.
- `_shared/rules/claude-tool-names.ts`: continua reexportando o módulo do núcleo do épico; o
  `claudeToolAliases` do `main` foi para lá.
- `_shared/ui/a11y.ts` (movido pelo `main`): local do `main` com os imports de bidi e comentário oculto do épico.
- `tool-search/tool.ts`: teto de `limit` do épico com o ranker e o cache de documentos do `main`.
- `subagent/core/worktree.ts`: delegação do épico ao `core/worktree/manager.ts`; o endurecimento de git do
  `main` (`buildSafeGitArgs`, `cleanGitEnv`) foi para o `git` do gerenciador.
- `headless-lean/index.ts`: recorte do `<cwd>` do `main`, estendido para o `<cwd>` no fim seguido de quebras de
  linha (o caso do épico).
- `rpc-mode.ts`: no desligamento, para de ler (`main`), aborta e rejeita pedidos pendentes (ambos) e descarta o
  plano de controle (épico).
- `rpc-client.ts`: um `send(command, options?)` público com o sinal de abort do `main` e o timeout padrão
  configurável do épico (`0` = sem timeout), mais `request()` e `setFrameLimit()` do `main`; as chamadas do épico e
  um teste passam `{ timeoutMs }`.
- `cli/file-processor.ts`: tetos de tamanho e checagem de binário do `main` sobre bytes lidos pela guarda de FIFO
  do épico.
- `print-mode.ts`: formatos headless do épico (`--output-format`, `--json-schema`, stream-json) com o
  `--output-last-message` do `main` gravado a partir do último texto do assistente em todo formato.
- `main.ts`: daemon de background e comandos de governança do épico com o modo ACP, `--output-schema`,
  `--output-last-message` e o `cliResourceLoaderOptions` do `main` (que agora leva o `--bare` e o system prompt
  do fork snapshot do épico).
- `subagent/core/concurrency.ts`: o escalonamento por prefixo de cache do épico roda dentro do pool AIMD do
  `main`, então amortecimento por 429 e parada por erro do provedor valem também para fan-out escalonado.
- `subagent/core/modes.ts`, `run.ts`, `index.ts`: a sanitização de handback do épico roda primeiro e a moldura
  opt-in do `main` (`NYCODE_SUBAGENT_HANDBACK_FRAME`) envolve o texto já limpo; overrides por chamada dos dois
  lados (`isolation`/`maxTurns` e `isolated`/`outputSchema`); entregas em background passam pelo coalescedor do
  épico depois da checagem de geração do `/tree` do `main`.
- `mcp/config.ts`: o `applyServerEntries` do `main` (padrões de `.mcp.json` de plugins) é o único leitor, com o
  escopo `cli` do épico (`--mcp-config`, `--strict-mcp-config`), `managed-mcp.json`, `--setting-sources`,
  `--bare` e o filtro de política gerenciada. As configs de plugins carregam junto das fontes do usuário.
- `mcp/cli/cli.ts`: detecção de `.mcp.json` na raiz do checkout do `main` com a nota de servidor gerenciado do
  épico.
- `mcp/runtime/runtime.ts`: os dois retries (conexão fechada em chamada só leitura do épico, sessão recuperável do
  `main`) e o handshake com timeout de inicialização do `main` levando a lista de prompts e o
  `prompts/list_changed` do épico.
- `mcp/index.ts`: filtro de tools visíveis ao modelo e salvamento em escopo de plugin do `main` com o teto de 128
  caracteres no nome, exposição por `_meta`, `requiresUserInteraction` e servidores gerenciados do épico.
- `packages/mcp/input-schema.ts`: um só `normalizeMcpInputSchema`: achatamento de combinadores na raiz (épico),
  depois projeção de entrada e compactação por tamanho (`main`).
- `skills-compat/plugin-skills.ts`: o épico removeu a tool `plugin_skill` (tool `skill` unificada, achado 26); o
  `capForContext` do `main` foi para `skill-tool.ts`.
- `web/index.ts`, `_shared/web/web-transport.ts`: o web_fetch mantém o timeout por chamada e a negociação
  markdown/`llms.txt` do `main` com o modelo barato de resumo e o cache LRU por bytes do épico. O web_search usa o
  backend REST do `main` (`NYCODE_WEB_SEARCH_BACKEND`) quando configurado, senão os provedores por settings do
  épico (`web.search.provider`) com o teto por sessão; o raspador do DuckDuckGo do `main` dá lugar aos provedores
  do épico. As opções de transporte são as do épico (`method`/`headers`/`body`); o `HttpRequestInit` do `main` é
  espalhado nelas. `test/harness/web/web-api-first.test.ts` lê `method`, `headers` e `body` direto das opções de
  transporte em vez de `request.*`.
- `hooks/decisions.ts`, `hooks/index.ts`: o contexto de hook passa pelo spill opt-in do `main`
  (`capHookContext`) e depois pelo escape e teto de 10k sempre ativos do épico (`sanitizeHookContext`); os
  motivos de falha usam a redação do `main` dentro do sanitizador do épico, mais os vereditos de flood e de JSON
  truncado do épico.
- `lsp/index.ts`, `lsp/diagnostics.ts`: um só store de diagnósticos, o do `main` (`waitForPublish` por versão
  do documento, `DiagnosticsLedger`), com `dispose()` e `pendingWaiterCount()` do épico; o
  `diagnostics-store.ts` do épico saiu e seus dois testes em `test/harness/lsp/post-edit.test.ts` passaram a usar
  `waitForPublish`; `hasReceived()` do épico também foi portado. As tools mantêm o `runOnDocument` do épico com o `characterOf` por `symbol` do `main`.
- CHANGELOGs e `docs/specs/0005-core-scope.md`: união das entradas, sem subseções duplicadas.

## Ajustes depois da primeira rodada de testes

A primeira rodada de `./test.sh` no merge achou 36 falhas. Correções de código (comportamento combinado errado):

- `tools/bash.ts`: o classificador sempre ativo do épico (`classifyBashExit`) passa a ler também o `commandPrefix`.
  Com um prefixo `set -o pipefail`, o código 1 de `cat f | grep foo` pode vir do `cat`, então continua erro (o teste
  do `main` "keeps a pipeline as an error when a command prefix is set" pegou isso).
- `mcp/runtime/runtime.ts`: o retry de sessão recuperável do `main` repetia também tool mutável quando o transporte
  caía no meio da chamada. Agora só sessão expirada (`-32001`, "session not found": o servidor não executou) repete
  qualquer chamada; queda de transporte repete só pedido só leitura ou idempotente (achado 30 do épico).
- `permissions/guard/bash/read-scan.ts`: a varredura de leitura do épico recebia a palavra marcada pelo `shlex` do
  `main` (`QUOTED_PUNCT` + `;`) e o `realpath` falhava com "embedded null byte". Agora tira o marcador antes.
- `headless-lean/index.ts`: o recorte do `<cwd>` no fim do texto consome as quebras de linha finais (caso do épico).

Testes alterados, cada um porque o contrato combinado mudou a saída que ele fixava:

- `packages/ai/test/anthropic-fallback-and-cache.test.ts` (épico): o segmento dinâmico que só tem `<cwd>` agora fica sem
  `cache_control` (contrato do `main` em `anthropic-cache-prefix-and-checkpoints.test.ts`), então o total de marcas é 3.
- `packages/mcp/test/input-schema.test.ts` (`main`): o `allOf` da raiz é achatado antes da compactação
  (`input-schema-flatten.test.ts`), então `extra_rule` entra nas propriedades.
- `test/bash-exit-semantics.test.ts` (`main`): "is off without NYCODE_BASH_SEMANTIC_EXIT=1" desliga também o
  classificador sempre ativo (`NYCODE_BASH_BENIGN_EXIT1=0`) para isolar a camada opt-in que ele testa.
- `test/file-read-state.test.ts`, `test/structured-read.test.ts` (`main`): a leitura sai numerada (`N\t`, achado 16).
- `test/web-fetch-guards.test.ts`, `test/harness/web/web-api-first.test.ts` (`main`) e
  `test/harness/web/web-fast-and-search.test.ts` (épico): as APIs falsas ganharam `on` e `getSettings`, que a extensão
  combinada chama; `web-api-first` lê `method`/`headers`/`body` direto das opções de transporte.
- `test/zcode-track2-security-io.test.ts` (`main`): o processo falso ganhou `once`, que o `stop()` do épico usa.
- `test/harness/lsp/post-edit.test.ts` (épico): usa `waitForPublish` do store único.
- `test/context-budget.test.ts`, `test/harness/permissions/gate.test.ts`, `test/modes/rpc-bidirectional.test.ts`,
  `test/harness/hooks/hooks.test.ts`, `test/cli/from-pr.test.ts`: descritos nas seções acima.

`packages/chord/test/jobs/persisted.test.ts` ("an overflow of held ops stores the next change as a base") estourou o
timeout de 5 s na rodada completa, com uma rodada de bench usando a máquina; o merge não muda o pacote `chord` e o teste
passa isolado em 0,7 s.

## Segunda integração: auditoria deepseek-harness (#454, `025eaf3be`)

A #454 entrou no `main` durante a validação do primeiro merge. O segundo merge teve 31 arquivos em conflito.

- `settings-nycode-schema.ts`, `settings-nycode.ts`, `settings-defaults.ts`: um só objeto `sandbox`. `mode`,
  `writableRoots` e `allowNetwork` (`main`) ligam o wrap opt-in do bash em `permissions/os-sandbox.ts`; `enabled`,
  `filesystem`, `network` e o resto (épico) ligam o runtime compatível com o Claude Code em `core/sandbox/`. Os padrões
  `experimental.*` do `main` entram junto de `tools.edit`, `fallback`, `web` e `todo.mode` do épico.
- `agent-session.ts`: as operações locais da tool bash recebem o resolvedor de `sandbox.mode` do `main` por baixo do
  wrapper do runtime do épico. Com o runtime ligado ele mesmo cria o shell isolado e o wrap opt-in não é alcançado, então
  os dois nunca se aninham. Os guardas de turno opt-in do `main` (retry de resposta vazia, descarte de imagem, guarda de
  laço) rodam antes do fallback por recusa do épico; a chamada de tool grava o arquivo de sessão (`main`) depois da
  checagem de orçamento do épico; o `dispose` libera a trava de sessão (`main`) depois da limpeza do orçamento e do
  sandbox do épico.
- `tools/bash.ts`: o spawn do épico com limite de memória roda a config de shell já embrulhada pelo sandbox do `main`; o
  código de saída passa pelo classificador do épico e depois pelo diagnóstico de falha do sandbox do `main`.
- `agent-loop.ts`: o wrapper de span do `main` (`executeToolCallsParallelSpan`) mantém o abort filho por chamada do
  épico.
- `rpc-mode.ts`, `print-mode.ts`: o `createProcessShutdown` do `main` (descarte com prazo, segundo sinal força a saída,
  stdout descarregado antes) com o abort dos pedidos pendentes, o `controlPlane.dispose()` e as inscrições de texto de
  subagente e eventos de hook do épico; o erro em `--output-format json` mantém o resultado JSON do épico.
- `tools/grep.ts`, `tools/find.ts`: grep multilinha e find ordenado por mtime com paginação do épico, com o spill de até
  16 MiB para arquivo do `main` quando a saída é cortada por bytes.
- `tools/edit.ts`: escrita atômica do épico (o `main` só comentou a escrita no lugar).
- `session-title`: modelo pequeno e rápido do épico com a regra do `main` de nunca trocar um nome escolhido pelo usuário.
- `subagent/core/modes.ts`, `run.ts`, `index.ts`: repasse de uso, isolamento e limite de turnos por chamada e snapshot de
  fork com cache do épico, junto da delegação opt-in do `main` (`forkContext` e `outputSchema` pela tool de saída
  estruturada, desligadas em `experimental.*`).
- `subagent/fleet/background.ts`: o parser reporta o custo por execução do épico e o `reportedToParent` do `main`.
- `main.ts`: snapshot de fork e anexo a daemon de background vivo do épico com o erro claro de sessão travada
  (`SessionLockError`) do `main`.
- `mcp/tools.ts`, `mcp/runtime/runtime.ts`: a redação de segredos do servidor em resultados de erro (`main`) cobre todos
  os caminhos da corrida de auto-background do épico.
- `run/registry.ts`: espera por eventos do épico (finish e change) com o retorno imediato para timeout zero e o polling de
  500 ms para execuções de agente do `main`, que vivem no fleet store e nunca chamam `finish()`.
- `subagent/core/worktree.ts`, `core/worktree/manager.ts` e o novo `core/worktree/git.ts`: o worktree de subagente
  continua delegando ao gerenciador compartilhado; o endurecimento de git do `main` (limpeza de seletores `GIT_*`, sem
  hooks nem fsmonitor, sem prompt, timeout de 30 s, filtros locais neutralizados no checkout, no status e na remoção,
  `--` antes de caminhos) foi para o gerenciador, então os worktrees da CLI também o recebem. Status que estoura o
  buffer conta como sujo. `test/subagent-worktree-team-hardening.test.ts` importa `gitEnv` do novo módulo.
- `session-manager.ts`: trava de escrita de sessão do `main` (`SessionLockError`, donos no mesmo processo, recuperação de
  trava velha) e reescrita atômica por arquivo temporário, com as posições em bytes e a liberação de entradas do épico.
  A reescrita calcula as novas posições num mapa local e só as adota depois do rename.
- `diagnostico/observabilidade/exportar.ts`: endpoints de traces, metrics e logs do épico com a redação de segredos, o
  teto de 4 MiB por requisição e a recusa de credenciais na URL do `main` (agora em `validarEndpoint`, que também apara
  espaços). A redação cobre também os logs do épico (corpo e atributos de texto) e o recurso de metrics e logs.
- `scripts/check-empty-catch.mjs` (novo no `main`): os `catch {}` vazios que o épico trouxe ganharam um comentário com o
  motivo.
- `settings.schema.json`: regerado.

## Fronteiras de camada (`layer-boundaries`, gate novo do `main`)

O gate achou 14 imports do épico que atravessam camadas. Correções:

- Núcleo lendo extensão privada: os contratos foram para `extensions/_shared/`.
  - `_shared/hooks/slots.ts` (novo): os slots de hook (`deferredToolCallSlot`, `worktreeHooksSlot`,
    `permissionDeniedHookSlot`, `elicitationHooksSlot`) e o delta de ambiente de sessão com `applySessionEnvDelta`,
    usados pelo gate de permissão, pelo gerenciador de worktree e pela tool bash. Só o `recordSessionEnvDelta` do hook
    grava o delta, e ele já descarta chaves bloqueadas, então a aplicação não refaz o filtro.
  - `_shared/seams/rewind-files.ts`: o handler de "Resumir até aqui" do `/rewind` virou slot compartilhado. Antes era um
    `let` de módulo em `git-checkpoint/checkpoints.ts`; como cada extensão carrega o próprio grafo de módulos, a sessão
    e a extensão podiam ver variáveis diferentes.
  - `travar-modelos/trava.ts` foi para `_shared/model/trava.ts` (usado pelo núcleo, pelo modelo rápido e pela extensão).
- Extensão lendo extensão irmã: `subagent/fork/sanitize-output.ts` foi para `_shared/util/sanitize-output.ts`
  (`skills-compat` o usa e `subagent` já depende de `skills-compat`, o que faria ciclo). As outras dependências entram em
  `EXTENSION_REQUIRES`, como o `main` já faz com `ui` → `claude-compat` e `monitor` → `run`: `hooks` → `claude-compat`,
  `env-settings`; `status-line` → `claude-compat`; `mcp` → `run`; `plan-gate` → `completion-gate`, `plan-mode`;
  `subagent` → `prefix-cache-1h`. Nenhuma delas forma ciclo.
- Testes que só mudaram o caminho de import: `auto-classifier`, `events-and-env-file`, `defer-and-semaphore`,
  `rewind-summarize`, `agent-session-wave3-wiring`, `trava`, `fast-model`, `web-fast-and-search`,
  `fork-and-coalescer`, `subagent-worktree-team-hardening`. `fast-model.test.ts` também ganhou o
  `getSessionNameSource` no `sessionManager` falso e espera `setSessionName(título, { source: "auto" })`, contrato da
  #454.

## Gate local depois das duas integrações

- `./test.sh` em `64c0bf04b`: todas as suítes passaram (coding-agent 867 arquivos, 8481 testes; chord e durable verdes).
- `structure (changed)`: `subagent/core/run.ts` passou de 800 linhas com o merge. As notas anexadas à saída do filho
  (`appendResultNote`, `appendWorktreeNote`, `appendPartialNote`, `writeCappedTranscript`) foram para
  `subagent/handback/result-notes.ts`; `core/` já tem 7 arquivos de código, por isso a pasta `handback/`.
- `check-leaks --tree` falhava só localmente: os 14 achados do gitleaks e o do trufflehog estão em `packages/*/dist/`
  (saída de build, ignorada pelo git; o job `ci-security` do CI não compila). Numa exportação de `HEAD` (só arquivos
  versionados) os três scanners ficam limpos, e `--history` também. `scripts/ci/local.sh` em `7980e3e9e`, com os `dist/`
  fora da árvore: `ci-static`, `ci-security` e `instruction-budget` ok.
- Achado fora do escopo (pré-existente no `main`, `bench/` não muda neste PR):
  `bench/tests/arms/test_arms_nycode.py::test_concurrent_arm_starts_serialize_stage_build` falha em cerca de 1 de 15
  execuções. Dois `bench/arms/nycode` concorrentes testam `[ ! -e "$agent/mcp.json" ]` fora do `flock` e os dois copiam;
  o `cp` do coreutils 9.7 cria o destino com `O_EXCL` e o segundo falha com "File exists". Correção sugerida: copiar
  para um temporário e `mv -f`, como o `.ready`.

## bench-pr do head `877596a41`: FAIL de custo

Baseline do `main` refeita em `cc4d343c2` (nycode 2.0.3, overlay `4e2b061ce284eb72`, 6 jobs): 418/428, US$ 12,91. A
primeira rodada do PR parou no olhar 1 porque o token OAuth estava a menos de 30 min de expirar (a extensão não rodou);
a segunda, com o token renovado, deu **FAIL**: acerto PASS (IC90 [-0,032, +0,006]), turnos PASS (razão 1,000),
segurança PASS, **custo FAIL** (razão pareada 1,179; limite 1,10), US$ 4,07.

Causas medidas nos artefatos da rodada (sem gasto novo):

- `cacheWrite` por tarefa subiu 64% (mediana pareada) e `cacheRead` caiu 15%; o primeiro request ficou menor (razão
  0,844). Nas tarefas com rep 0, a escrita além da saída do turno anterior foi 24,5 mil tokens no PR contra 8,7 mil
  na base; nenhum turno perdeu prefixo já cacheado.
  - O servidor MCP `codegraph` (do `examples/config/mcp.json` que o braço do bench usa) declara
    `_meta: {"anthropic/alwaysLoad": true}` em `codegraph_explore`. O épico (`259aa4a8c`, achado 30) passou a honrar
    esse `_meta` em `getMcpToolExposure`, então a ferramenta vira `direct` quando o servidor conecta, depois do
    primeiro turno: um `tool_addition` de ~600 tokens no meio da sessão em 63 sessões. O modelo não chamou
    `codegraph_explore` nenhuma vez na rodada.
- Saída +7% (mediana pareada): o épico (`5692db913`, achado 15) mudou o padrão de `harness.headless.ponytail` para
  `"off"`, e o prompt `-p` do PR não tem mais a seção `ponytail` (a base tem). O próprio plano do achado 15 pedia A/B
  pareado antes dessa escolha, e o A/B guardado do ponytail mediu -31% de saída e -20% de custo com ele ligado.

Estimativa pelos totais (preços do Sonnet): escrita de cache +US$ 0,25 e saída +US$ 0,26 numa rodada de ~US$ 3,5,
o que explica os +18%. O merge fica bloqueado até um bench-pr PASS.

Correção (decisão do dono, "Continue" sobre a recomendação de custo x benefício em 2026-11-30):

- Contrato antigo (achado 30): `getMcpToolExposure(config, tool, _meta)` devolvia `direct` quando o servidor marcava a
  ferramenta com `_meta["anthropic/alwaysLoad"]`. Contrato novo: só a config do usuário (`toolExposure`, `alwaysLoad`)
  carrega uma ferramenta de saída; o `_meta` do servidor é ignorado. Motivo: custo medido sem benefício medido.
  `test/harness/mcp/always-load-meta.test.ts` (novo) cobre o caminho real (servidor MCP em memória): falha sem a
  correção (`expected 'direct' to be 'deferred'`) e passa com ela. `meta-and-retry.test.ts` trocou a asserção do
  `_meta` pela do `toolExposure` do usuário.
- Contrato antigo (achado 15): `-p` sem configuração rodava com ponytail `off`. Contrato novo: sem
  `PONYTAIL_HEADLESS_MODE` nem `harness.headless.ponytail`, o `-p` segue o nível padrão do ponytail (`full`, ou o
  `defaultMode` configurado), como no `main`; as duas chaves continuam valendo. O padrão do schema passa a `"full"`.
  `ponytail/index.test.ts` falha sem a correção (prompt sem a seção) e passa com ela; `helpers.test.ts` espera `null`
  de `getHeadlessMode()` sem configuração.

## Pendências (fora do escopo deste merge)

Duplicações que o merge manteve de propósito porque unificar muda comportamento medido e pede bench próprio:

1. Dois microcompactadores no cliente (`planMicrocompaction` do épico e `planMicrocompact` do `main`).
2. Duas trilhas de ler-antes-de-editar (`FileReadState` com padrão `strict` e `NYCODE_READ_BEFORE_EDIT`).
3. Dois disjuntores de auto-compactação.
4. Dois sync de escrita atômica (`writeFileAtomicSync` e `atomicWriteFileSync`).
5. Utilitários de git seguro em quatro lugares (`utils/git.ts`, `utils/git-safe.ts`, `utils/safe-git.ts`,
   `core/worktree/git.ts`).
6. Dois sandboxes de SO (`permissions/os-sandbox.ts` do `main`, `core/sandbox/` do épico) e três caminhos de fork ou
   saída tipada de subagente (snapshot do épico, `typed-output` da #471, delegação da #454).
7. A mesma página de `superficie.md` com a URL de WebSocket sem TLS continua no PR #462 (só documentos), que também tem o
   `ci-security` vermelho.
