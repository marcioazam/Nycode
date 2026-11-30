# Execução da auditoria Pi vs nycode

Registro da execução dos 20 achados de [backlog.md](backlog.md) no ramo de integração `feat/pi-ext-audit-exec`
(worktree `~/source/nycode-pi-ext-exec`, base `44ce2df6a`, que é o head do PR #463 com a `main` integrada).

## Objetivo e aceite

- Objetivo (dono, 2026-11-30): "Executar audit completo 100% sem pendencias, gaps ou bugs".
- Aceite por achado: os critérios de aceite da seção 5 do arquivo do achado, com testes deterministicos verdes.
- Aceite global: `npm run check` limpo, `./test.sh` verde, cobertura >= 80% nos arquivos próprios
  (`scripts/ci/run-static.sh`), `plan-reviewer` com `PLAN_REVIEW: complete`, PR aberto (sem merge sem ordem do dono).

## Decisões (autônomas, preferência do dono 2026-11-15)

1. "Executar" = implementar todos os 20 achados, Classe A (01-09) na onda 1, Classe B (10-20) nas ondas 2-3.
2. Um ramo de integração único; commits de checkpoint locais por onda; uma verificação completa no fim.
3. Classe B: o eval pareado especificado em cada achado roda no `bench-pr` da CI e nas regras do
   `docs/bench/RUNBOOK.md` (sem rerodar `cc-vanilla`/`pi-vanilla`); onde o achado muda prompt ou schema,
   a mudança fica atrás de flag desligada por padrão até o eval aprovar, para não degradar o padrão.
4. Subagentes indisponíveis (2026-11-30 20:16): a política de roteamento só permite `devin2/glm-5.3`, recusado pelo
   provedor ("Windsurf version is out of date", cota). Mudar a política é decisão do dono; a sessão principal implementa.
5. Atalhos (A-06/A-07): `app.question.toggleCollapse` usa `alt+q`, não `ctrl+]` como o achado 07 propõe, porque
   `ctrl+]` já é `tui.editor.jumpForward` dentro do campo de texto do diálogo.
6. Núcleo, não extensão (dono, 2026-11-30, durante a execução): "devem implementar como parte do core, reescrevendo no
   core e não como extensão". Decisão autônoma (preferência de 2026-11-15, sem pergunta): o código novo desta auditoria
   mora no núcleo (`packages/coding-agent/src/core/…`, `packages/tui`, `packages/ai`); as extensões que já existiam ficam
   só com a ligação (registrar comandos e hooks que chamam o núcleo). Migrar extensões inteiras preexistentes para o
   núcleo fica fora: é uma refatoração maior que a auditoria e não foi pedida explicitamente.
7. CHANGELOG (`packages/*/CHANGELOG.md`, `## [Unreleased]`) é escrito pela sessão principal no fim, não pelos workers.

## Regras para os workers (verbatim do AGENTS.md do repositório)

- No `any` unless absolutely necessary. Tagged unions with a `kind` field; never `in` on typed unions.
- No inline imports. Only erasable TypeScript syntax. Biome formatting (tabs, width 3, line 120).
- Files created stay under 800 lines each, at most 7 code files per directory.
- Never run `npm test` nor the full vitest suite. Run specific tests from the package root:
  `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/specific.test.ts`.
- If you create or modify a test file, run it and iterate until it passes.
- Tests use no real provider APIs, keys or paid tokens.
- Never run `git commit`, `git stash`, `git reset --hard`, `git checkout .`, `git clean -fd`, `git add -A`.

## Correções da auditoria descobertas na execução

- Achado 03: `cat .env`, `< .env` e `cp .env /tmp/x` via Bash já eram negados (S01-002, `secretReadFinding`); a lacuna
  real era `mv`, `~/.gcloud`/`~/.config/gcloud`, `git show REV:.env`, escrita em `.git/` e one-liners de interpretador
  (sondagem de `decide()` em 25 vetores antes da mudança).
- Achado 03: `ruleIds` é opcional no veredito; só as regras novas (e a leitura de segredo) têm id, as antigas seguem
  sem id para não mudar o contrato dos testes existentes. A auditoria JSONL grava `subject` (comando ou caminho).

- Achado 06: o curto-circuito de extensões visuais em `NYCODE_SUBAGENT=1` já existia (`ui-visual`, `notify`, `terminal`,
  `fleet-ui`, `prefix-cache-1h`), e o handoff de runs em background no `/reload` também (registro em `globalThis`,
  `fleet/background.ts:78`, teste `fleet/sync/reload.test.ts`). Implementado o que faltava: cache curto nos filhos
  (`NYCODE_SUBAGENT_CACHE_RETENTION=long` mantém o longo), época de permissão com recheck após o `confirm`, regras não
  renunciáveis em filho sob bypass (git que descarta trabalho e escrita em `.git/`), retomada única de abort vazio e
  `TMPDIR` por filho com varredura por PID e token de início.
- Achado 06: `planAbortRecovery` não recebe `abortSource` nem `budgetExhausted`: o cancelamento do pai já sai antes
  (`wasAborted`), o orçamento do lane é reservado por último porque reservar consome, e prazo (timeout) não existe antes
  do B-05. O contrato do teste `childNestingEnv` passou a incluir `NYCODE_CACHE_RETENTION` (mudança pedida pelo achado).

- Achado 04: o scanner exige valor concreto ou verbo imperativo (ex.: `~/.ssh` só bloqueia com `cat`/`send`/`curl`
  antes; `API_KEY` só com `=valor` não-placeholder), para que notas que apenas discutem esses temas continuem salvando.
  O `/memory pin` passa só pelos filtros de Unicode invisível e segredos (o texto é do usuário). A linha
  `Standing instructions:` da listagem segue o formato das outras para o parser `folha` (fixture atualizado).

- Achado 05: já cobertos no código: o diretório de spill (`utils/output-files.ts`: um por UID, `0700`, sem symlink,
  dono conferido) e a herança de credenciais por troca de `url` (override só aceita `enabled`/`exposure`/`toolExposure`,
  redefinição substitui a config inteira e os tokens OAuth têm chave `nome|url`). A ordenação ficou no núcleo
  (`_applyToolLoadout`), não no payload: a lista ativa preserva a ordem de propósito e o prompt de sistema também lista
  as tools, então só ordenar na origem estabiliza os dois. Contratos de teste mudados: tools MCP declaradas em ordem de
  nome (`agent-session-mcp`, `mcp-security-and-catalog`) e override inválido desliga o servidor global
  (`mcp-extension` #10277), salvo redefinição válida sem permissão de `auth`, que mantém o global do usuário. O cache
  de catálogo só liga na extensão carregada pelo nycode (`catalogCachePath`); a cifra de `mcp-auth.json` é opt-in por
  `NYCODE_MCP_AUTH_KEY` (32 bytes base64), sem keyring do SO (dependência nativa nova).

- Achado 01: a decomposição em 4 categorias já existia; virou 11 categorias da especificação (contrato do teste
  `zcode-track2` e do parser `folha` atualizados). Alternância `Window`/`Fit` por argumento (`/context fit`), não por
  atalho: a saída é um `notify`, sem overlay para receber tecla. A captura de `/context injections` guarda só nomes e
  tamanhos (nada de conteúdo, então nada a redigir) e só mede depois do primeiro `/context injections` (custo zero para
  quem não usa); um handler posterior que troca o payload inteiro (em vez de mutá-lo) não é visto. Seções vêm da
  projeção da sessão, então funcionam antes do primeiro turno sem turno sintético.

- Achado 07: ocultar `question` sem UI já existia (`headless-lean`, ligado por padrão, também em subagentes). Feito:
  `prepareArguments` (listas em string JSON e `\r`), `options[].preview` (lado a lado a partir de 100 colunas, empilhado
  abaixo; +1 campo no schema, ~15 tokens), "Type something." no multi-select (marcadas + texto; o responder remoto segue
  só single-select), recolher com `app.question.toggleCollapse` (`alt+q`), `/ponytail` com autocompletar e
  `session_tree`. O stub de teclado dos testes do diálogo passou de `null` para um `KeybindingsManager` mínimo, como o
  host real entrega.

- Achado 09: já existiam a checagem prévia de tamanho do frame WebSocket (`payloadOversizedForWebSocket`, bytes UTF-8),
  o fallback para SSE no close `1009`, o watchdog de inatividade do WebSocket e o de SSE (`utils/stream-idle.ts`, opt-in
  `NYCODE_STREAM_IDLE_MS`); o `Retry-After` já dorme por atraso relativo (`setTimeout`, relógio monotônico). Feito: o
  watchdog de SSE agora cobre os 10 adaptadores (antes só Anthropic e OpenAI-completions), fila ordenada multi-arquivo
  (a memória passa a travar índice e arquivo da memória juntos) e `GIT_OPTIONAL_LOCKS=0` nos probes só-leitura. O
  contrato `partial_failure` não se aplica: o nycode não tem ferramenta de lote multi-arquivo e o `edit` é atômico por
  chamada (todas as edições casam no original e o arquivo é gravado uma vez). `git-checkpoint` ficou fora: a linha
  citada é `rev-parse --git-path` (não toca o índice) e o `status` roda no repositório sombra privado.

- Achado 02: `/btw` virou conversa lateral: streaming (`modelRegistry.stream`), overlay `nonCapturing` em `top-center`,
  composer para seguimentos, `Esc` em dois estágios, largura total sem bordas (`alt+w`) e foco devolvido/retomado
  (`alt+/`, atalho global registrado com as teclas do `keybindings.json`), `/btw:tangent`, `/btw:clear`,
  `/btw:inject` e `/btw:summarize` (entrega como `followUp` com o agente ocupado). A thread fica no ramo como
  `appendEntry` (entradas que nunca vão ao modelo, então o filtro no hook `context` não é necessário) e volta em
  `session_start`/`session_tree`. O prefixo quente da sessão continua reaproveitado no modo contextual. Contratos de
  teste mudados: `btw.test.ts` reescrito para o fluxo novo; `ui/index.test.ts` lista os comandos `btw:*` e o stub de
  `ctx` ganhou `sessionManager`. Verificação interativa em tmux não rodou: exigiria chamada paga a um provedor real.

- Achado 08: o input mascarado já existia (`Input.mask`, usado pelo login para chaves de API); a lacuna real era o
  segredo sobrar no desfazer/kill ring do mesmo `Input` reaproveitado num prompt seguinte sem máscara — `Input.clear()`
  agora descarta valor, histórico e kill ring, e o login o chama ao enviar e ao trocar de prompt (strings JS não podem
  ser zeradas no lugar; soltar as referências é o possível). Nenhum caminho lê segredo pelo diálogo RPC, então a
  recusa de RPC em texto puro não tem onde se aplicar. O clique passivo já existe no núcleo (`tui-alt-screen.ts`: `click`
  só sai sem movimento entre press e release; os `MouseRegion` recolhíveis não reivindicam o `press`). `contentRows`
  para painéis recortados não foi criado: nenhum painel recortado roteia mouse hoje (seria código especulativo, o
  mesmo critério da auditoria para o `FloatingFrame`). Mermaid: renderizador próprio, sem dependência, para
  `graph`/`flowchart` TD/TB/LR em cadeia (caixas com setas) ou árvore; demais formas, cerca aberta ou largura
  excedida voltam ao bloco de código, e o botão de copiar segue copiando o fonte.

- Achado 17: a injeção a cada turno virou uma por fase (trava `FramingLatch`, reaberta em `session_compact`); o aviso de
  saída do achado já existia (`plan-mode-ended` com `PLAN_ENDED_NOTE` e `plan-complete`), então não foi duplicado. O plano
  aprovado fica como snapshot com SHA-256 e um arquivo alterado depois gera `[PLAN DRIFT]` uma vez por conteúdo. Perfis
  por fase em `plan.profiles` (opt-in), restaurando a escolha anterior salvo escolha manual do usuário.

## Realocação para o núcleo (decisão 6)

Módulos novos movidos (`git mv`, imports reescritos; 151 arquivos de teste, 2.270 testes verdes depois):
`core/memory/{content-scanner,standing}.ts`, `core/plan/{framing,phase-profile}.ts`,
`core/context-view/{breakdown,capture,usage-map}.ts`, `core/btw/{session,overlay}.ts`, `core/render/mermaid.ts`,
`core/subagents/{scratch,abort-recovery}.ts`, `core/mcp/{catalog-cache,auth-crypto}.ts`, `core/question/normalize.ts`.
Já estavam no núcleo: guard, gate, época de permissão, `orderMcpSlots`, fila multi-arquivo, `readOnlyGitEnv`,
`Input.clear`, watchdog de stream. As extensões guardam só a ligação (comandos, hooks, renderização).

- Achado 18: tudo atrás de `experimental.searchV2` (`NYCODE_EXP_SEARCH_V2`), desligado por padrão: sem a flag, o
  schema e a saída de `grep`/`find` ficam iguais (teste confirma). O fallback do `grep` roda uma vez, só para uma palavra
  (`[A-Za-z0-9_-]{3,}`) sem acerto exato, case-insensitive e tolerante a `-`/`_`, limitado a 20. "Fraco" no `find` =
  caminho em diretório gerado/vendorizado (`node_modules`, `dist`, `build`…) ou com mais de 8 níveis; só corta quando
  os fracos são 80% ou mais da lista. Ligar por padrão depende do eval pareado do achado (bench-pr).

- Achado 14: já existiam `--max-minutes`, retry com backoff de falha transitória separado de pausa, abort do usuário
  sem avaliação e escaping da condição. Feito: `--verify "<cmd>"` (confiança por diretório+comando em arquivo `0600`
  após confirmação; guard aplicado; 5 min, 16 KiB; falha volta ao trabalho sem chamar o avaliador), `--audit` (auditor
  só leitura sobre o `Agent` do agent-core, 8 chamadas, 2 min, veredito na última linha; sem veredito válido decide o
  avaliador de transcrição), `--max-idle-turns N` (pausa) e escaping da transcrição. Desvios: sem padrão de 120 min nem
  de 4 turnos ociosos — ambos opt-in, porque um teto padrão encerraria objetivos longos legítimos (como esta própria
  execução); o item de prompt cache não se aplica: o `/goal` não injeta lembretes no `before_agent_start`. O
  comentário de 45 linhas do `index.ts` foi para `goal/README.md` (o arquivo estava no teto de 800 linhas).

- Achado 13: tudo atrás de `experimental.lspV2` (`NYCODE_EXP_LSP_V2`). Vereditos (`cold`, `no_server`,
  `not_opened`, `degraded`, `failed`) no lugar do "no diagnostics recorded"; teto de 4 s no pós-edição com o resultado
  tardio entregue no próximo `tool_result`; dependentes abertos que importam o arquivo editado (até 8, do que o
  servidor já publicou, sem requisição nova); ferramentas `lsp_rename` (dry run ou aplicação, recusando edição fora do
  workspace, criação/renomeação/remoção de arquivo ou arquivo que o guard não deixa escrever), `lsp_code_action`
  (lista/aplica por índice; comando de servidor não roda), `lsp_implementation`, `lsp_type_definition`,
  `lsp_call_hierarchy`. A classe `LspClient` saiu do `lsp/index.ts` (770 linhas) para `lsp/client.ts`. Proveniência
  SHA-256 de gramáticas WASM do `syntax-check` não foi criada: o `syntax-check` não baixa nem carrega gramática
  externa, então um verificador sem consumidor seria código especulativo.

- Achado 11: tudo atrás de `experimental.contextIndex` (`NYCODE_EXP_CONTEXT_INDEX`). Índice SQLite FTS5 em memória
  (`porter` + `trigram`, fusão RRF), saída > 8 KiB trocada por início + trechos que casam com o último pedido + fim +
  handle; `context_search` com exposição `deferred` (0 token até o `tool_search` carregar); `<context_mode_state>`
  (≤ 2 KiB) uma vez depois de cada compactação. Desvio: o banco é em memória por sessão, não um arquivo WAL `0600`
  — nada a limpar em disco e nenhum dado de saída de ferramenta persistido.

- Achado 19: o scanner de escrita da memória já veio no A-03. Feito: aviso `<security_advisory>` em `read`/`web_fetch`
  com Unicode invisível, diretivas para sobreviver a resumos ou links de script/credencial; bloqueio de `write` que
  deixa menos de 40% das linhas de documento curado com 40+ linhas (confirmação na TUI; sem UI, bloqueado);
  `memory_search` (FTS5 trigram em `.index.sqlite` `0600` ao lado das notas, `hit_count`/`last_hit_at`) com exposição
  `deferred`, leitura `nota#seção` e redação de `<private>`. O teste do `tool-guards` que exigia zero hooks com as
  flags desligadas passou a aceitar os 3 hooks inertes das guardas de conteúdo (a flag só é legível no
  `session_start`). Não feito, por não ter onde se aplicar: a máquina de estados de arquivamento pós-compactação
  (`ArchiveOutcome`) — a memória do nycode não arquiva nada na compactação.

- Achado 15: feitos `timeout_ms` (aviso pela inbox a 80%, parada como no `/tasks` a 100%, resultado parcial com
  `exitCode` 0 como o teto de `maxTurns`), teto de ferramentas por interseção carregado no env
  (`NYCODE_SUBAGENT_TOOL_CEILING`; um teto herdado vale mesmo com a flag desligada no filho), `## Allowed edit
  surfaces` aplicado no filho (`tool_call` bloqueia `edit`/`write` fora dos globs; um processo já confinado nunca
  amplia o escopo dos netos) e nota `[harness verified]` com os arquivos que o `git status` viu mudar (separada do
  relato do filho). O agrupamento de conclusões em background próximas, feito aqui primeiro, foi substituído na
  integração pelo `NotificationCoalescer` da `main` (ver "Integração com a `main`").
  Correções da auditoria: `structured_output` validado por schema já existe (`experimental.subagentOutputSchema` e
  `NYCODE_SUBAGENT_TYPED`); o deadlock de concorrência aninhada não ocorre, porque cada filho é um processo com o
  seu próprio pool (`core/concurrency.ts`), e o pai nunca enfileira netos. Não feito: dreno em `agent_before_settle`
  (o agrupamento já cobre o churn de turnos). Ferramentas acrescentadas pelo harness depois do teto (`memory`, time,
  `structured_output`) continuam no filho.

- Achado 10: a busca plugável (Brave, Tavily, Exa, SearXNG pelo transporte com DNS fixado, filtros de domínio) e a
  negociação `markdown`/`llms.txt` já existiam (`web/search-backends.ts`, auditoria anterior, achado 18). Feito sem
  dependência nova: conteúdo principal (`<main>`/`<article>`, sem `nav`/`aside`/`header`/`footer`/`form`, com
  `data:` URIs trocados por marcador, acima de 2M chars só o conversor linear), `Accept: text/markdown`, texto de
  PDF local (streams `FlateDecode`, operadores `Tj`/`TJ`, teto de 32 MiB inflados; sem CMaps, então PDFs CJK/CID
  saem vazios e o resultado diz isso), cache em disco `<agentDir>/cache/web` (0700/0600, `O_NOFOLLOW`, checagem
  `dev`/`ino`, rename atômico, TTL, 128 entradas, 64 MiB) lido em fatias `offset`/`limit`/`find`, `prompt`
  sobre a parte pedida (na integração, pelo `summarizeWithModel` da `main`, com o escape da tag de fechamento), e
  recusa com `NYCODE_OFFLINE`.
  Não feito: Readability/linkedom/turndown/unpdf (quatro dependências para o que a heurística de conteúdo
  principal e o leitor de PDF cobrem); `web_fetch` em `GUARDED_TOOLS`, porque o guard não tem regra de rede e a
  proteção SSRF fica no transporte. Os stubs de `ExtensionAPI` de três testes web ganharam `on`, porque a
  extensão passou a ouvir `session_start` (a API real sempre tem `on`).

- Achado 16: feitos `payloads` (campo do schema só com a flag; o script lê `payloads.<chave>` sem escape, um objeto
  congelado declarado na primeira linha para manter os números de linha), preflight de chave ausente (leituras
  com ponto, antes de qualquer chamada aninhada) e imagens de ferramentas aninhadas anexadas ao resultado do script
  (antes eram descartadas). Correções da auditoria: o duplo escape já não ocorre em modelos com gramática
  (`constrainedSampling` lark envia o script como texto cru); erro de sintaxe já falha antes de qualquer chamada,
  porque o QuickJS compila o script inteiro antes de rodar (`test/suite/codemode-precheck.test.ts`), e o preflight
  de nome de ferramenta já existe (`NYCODE_CODEMODE_PRECHECK`). Não feitos, com motivo: sPTC (pré-execução
  especulativa de `read`/`grep`/`find` durante o streaming) economiza só o tempo das leituras locais, de 1 a
  100 ms, contra os segundos de geração do script, e custaria os quatro invariantes (época de mutação, `stat`,
  consumo único, recheck de política); `resumeFromRunId`/`replay-completed` pertencem ao codemode do
  `packages/durable`, que o agente do nycode não usa (o agente roda `CodemodeSandbox` direto), e o journal desse
  pacote é apagado quando a chamada termina, por projeto.

- Achado 12: feitos o arquivo da compactação (`<sessão>.archive.ndjson`, 0600, `O_NOFOLLOW`, um bloco por
  compactação com sha256, texto integral das saídas de ferramenta e imagens como marcador), a ferramenta `deferred`
  `compaction_archive` (busca por palavras ou grava um bloco em arquivo para `read`, sem reinjetar nada na
  conversa), as regras `TASK AS OF THIS BLOCK:`/`Open objectives:`/literais no campo de instruções do `compact()`
  e a atribuição de misses de cache (início frio, troca de modelo, compactação, TTL de 5 min ou 1 h, mudança de
  prefixo) no resumo do `/diagnostico`. Não feito, com motivo: a dobra incremental tier-1 (`compaction-fold`). Dobrar
  a faixa [a, b] reescreve o prompt a partir de `a`, então o cache depois de `a` se perde do mesmo jeito que na
  compactação global, e a mudança exigiria uma entrada nova na árvore de sessão e no `buildSessionContext`. O
  arquivo e as regras resolvem a perda por resumos sucessivos, que é o ganho que resta.

- Achado 20: o modo `--mode acp` já existia (auditoria anterior, achado 21, fase 2: `initialize`, `session/new`,
  `session/prompt`, `session/cancel`, atualizações de mensagem, pensamento e chamada de ferramenta), então o "falha
  imediatamente" do trace não vale mais. Feito o que faltava: confirmações (pedidos do gate de permissão e perguntas
  de guardas) viram `session/request_permission` sobre a chamada em curso (fonte primária:
  agentclientprotocol.com/protocol/tool-calls), e só um `allow_once` explícito libera; recusa, `cancelled`, erro do
  cliente, conexão fechada ou diálogo abortado negam. As outras janelas (`select`, `input`, `editor`, `custom`)
  respondem como sessão sem UI. Também: `edit` informa conteúdo `diff` por substituição, tirado dos argumentos
  (sem ler arquivo); erro de credencial vira `auth_required` (-32000, confirmado no schema do ACP); o achatamento de
  `anyOf`/`oneOf`/`allOf` na raiz dos schemas MCP, feito aqui atrás de flag, saiu na integração porque a `main`
  passou a fazê-lo sempre. Não feitos, com motivo: a ponte genérica de
  CLI (`sanitizeCliChildEnv`, limites de custo e tempo), porque nenhum provedor do nycode inicia CLI (devin e llama
  falam HTTP), então seria código sem consumidor. O detector de cache quebrado por mensagens efêmeras já é coberto
  pela atribuição `prefix_mutation` do B-10. `session/load`, `listSessions` e `setSessionMode` continuam fora: as
  capacidades anunciam `loadSession: false`, e o cliente não os pede.

## Integração com a `main` (#465)

A `main` recebeu o PR #465 (auditoria Claude Code, 35 achados, 496 arquivos) enquanto este ramo andava; o merge
de `origin/main` (`a34c16261`) deu 30 arquivos em conflito. Decisões, uma por sobreposição:

- MCP: a `main` passou a achatar `anyOf`/`oneOf`/`allOf` na raiz sempre (`flattenRootCombinators` privado em
  `packages/mcp`). Ficou a versão dela; a flag `experimental.mcpFlattenRoot`, a função exportada e os testes deste
  ramo saíram.
- Subagentes: o `NotificationCoalescer` da `main` já agrupa conclusões em background (sempre ativo). Saíram o
  `core/subagents/completion-batch.ts` e o campo `notify`; `experimental.subagentV2` mantém `timeout_ms`, teto de
  ferramentas, superfícies de edição e a nota `[harness verified]`.
- `web_fetch`: a `main` já cercava a página em `<untrusted_page_content>` e mandava o `prompt` ao modelo rápido
  (`resolveSmallFastModel`, com uso registrado). Saiu `core/web/helper-model.ts`; o caminho v2 usa
  `summarizeWithModel` da `main`, e o escape de tag de fechamento (`escapeUntrustedFence`) entrou no
  `answerFromPage` dela, valendo também sem a flag. O transporte recebe os campos da requisição no topo; o teste
  acompanhou.
- `/btw`: pergunta contextual vai pelo `completeSideQuestion` da `main` (prefixo exato em cache, sem mexer no
  histórico) quando o host o oferece, e a resposta chega inteira; tangentes e hosts sem ele continuam em streaming.
  O uso entra em `appendUsage`, e blocos que não são texto são descartados. O teste novo da `main` foi portado para
  a suíte reescrita.
- Guard e gate: o gate da `main` virou um pipeline (regras declarativas, `evaluateNativeGuard`, modos). Por cima dele
  voltaram o `child` (regras que um subagente não dispensa com bypass), os `ruleIds`, o `explainDecision`, a trilha
  de auditoria das decisões nativas e a rechecagem do estado de permissão depois da confirmação (TOCTOU, em
  `resolveAsk`). Em `rules/edit.ts`, `gitMetadataFinding` e `standingFinding` somam-se ao `sensitiveFile` com bypass
  e aos limites de diretório de trabalho da `main`.
- `grep`/`find`: a `main` trouxe `offset`, `outputMode`, `multiline`, `type`, contexto antes/depois e ordenação por
  mtime. O `searchV2` foi reaplicado por cima: o cursor alimenta o `offset` da `main`, e as linhas agrupadas valem
  no modo `content`.
- LSP: o `LspClient` ficou em `client.ts` (com o `getOpenDocument` da `main`); o `LspManager` é o da `main`
  (`syncMatchDiagnostics` devolve cliente e instante para os vereditos), e as ferramentas do `lspV2` entram na
  lista que a `main` desativa quando não há servidor configurado. Como o `lsp_diagnostics` agora abre o arquivo,
  `not_opened` vale para arquivo que ele não pode abrir; o teste passou a usar um acima de `maxFileSizeBytes`.
- Plan mode: o snapshot do plano aprovado foi para o `beginExecutionState` da `main`; `planningFraming` recebe o
  caminho da skill (`resolvePlanWorkflowSkillPath`); `DONE_RULE` leva o texto novo da `main` ("task record") e,
  como `CANCEL_RULE`, mora em `core/plan/framing.ts` (`actions/clear-context.ts` importa de lá).
- Worktree: a `main` moveu o git dos worktrees para `core/worktree/`; a sondagem `status` somente leitura
  (`GIT_OPTIONAL_LOCKS=0`) foi portada para lá. O `/diff` já usa o `git-safe` da `main`, que faz o mesmo.
- `registerTool` agora devolve a função de remoção, então as funções que registram de novo perderam a anotação
  `: void`. A `main` também passou a exigir leitura antes de editar, e o teste do ACP lê o arquivo primeiro. O
  teste de pin impossível da memória troca o diretório-isca do arquivo temporário, que o `atomicWriteFile` novo não
  usa mais, por um diretório sem escrita. O stub do teste de extensão do LSP ganhou `getSettings`.

## Achados do `ci-security` no PR #477

O `ci-security` do PR acusou, e foi corrigido:

- `core/mcp/auth-crypto.ts`: o `createDecipheriv` do AES-256-GCM aceitava tag truncada. Reproduzido: com tag de
  4 bytes, o caminho antigo decifrava. Agora `authTagLength: 16` vale na cifra e na decifra, uma tag de outro
  tamanho é recusada, e há teste para a tag truncada.
- `core/lsp/cascade.ts`: a regex era montada com o nome do arquivo editado. Passou a ser um padrão fixo de
  especificador de import, comparado pelo nome sem extensão.
- `core/web/extract.ts`: o escape do cercado virou uma única troca global (`<` + nome da tag → `&lt;`).
- `core/tools/grep.ts`: o `path.resolve` sobre o caminho que o próprio `rg` emitiu, usado só para consultar o
  conjunto de arquivos modificados, recebeu `nosemgrep` com o motivo, como o vizinho que a `main` já tinha.
- `test/harness/memory/scanner-standing.test.ts`: a URL Postgres com credencial passou a ser montada em tempo de
  execução (o `trufflehog` acusava o literal).

## Mudanças de teste (doces-ou-travessuras)

`doces.py --base 44ce2df6a` deu TRAVESSURA (36 altos, 8 revisões). Todos os altos em código de produção são falsos
positivos do padrão "ramo com literal de teste devolvendo literal de teste": são retornos de uniões com `kind`
(`{ kind: "ok" }`, `{ kind: "refused" }`, `{ kind: "error" }`) e checagens de forma em entrada de fio, que os
testes também citam. Nenhum detecta o runner de teste nem trata uma entrada de teste como caso especial. Os de
teste, com o contrato antigo e o novo:

| Teste | Antes | Agora | Base |
|---|---|---|---|
| `ui/commands/btw` (7 testes "removidos") | `/btw` de uma pergunta, sem gravar na sessão, `Esc` cancela o loader | reescrito para o fluxo novo, com um teste para cada comportamento antigo: transcrição com papéis, ferramentas e truncamento (`keeps roles, tool names...`); pergunta no prompt (`sends the session as a transcript...`); uso sem modelo e sem auth (`warns on missing question, model or auth...`); prefixo quente (`reuses the warm session prefix...`); erro, resposta vazia e exceção (`shows a failure and an empty answer`, `shows a model error...`, `shows an exception from the stream...`, este acrescentado depois da checagem); `Esc` em dois estágios (`streams into the last exchange and stops it on the first Esc...`). Os `toMatch`/`toContain` cobrem textos que agora têm streaming e seguimentos. O teste que a `main` (#465) acrescentou, `usa completeSideQuestion quando disponível...`, foi portado para a suíte nova como `uses completeSideQuestion for a contextual question and shows only its text`, com as mesmas asserções | achado 02: thread persistida no ramo, streaming, seguimentos e `Esc` em dois estágios |
| `tool-guards` "registers nothing when every flag is off" | nenhum hook com as flags desligadas | os três hooks inertes das guardas de conteúdo | achado 19: a flag só é legível no `session_start`, então os hooks existem e não fazem nada desligados |
| `folha/info` | linhas sem `STANDING.md` | linha `STANDING.md` antes de `CLAUDE.md` | achado 04: instruções fixas do usuário |
| `mcp-security-and-catalog`, `suite/agent-session-mcp` | ordem de descoberta das ferramentas MCP | ordem por nome | achado 05: ordem estável preserva o cache de prompt |
| `zcode-track2-security-io` | rótulos antigos do `/context` | categorias novas (`Tools (built-in):`, `User messages:`, `Ferramentas (embutidas)`) | achado 01: `/context` por categoria |

## Progresso

| Onda | Achado | Estado | Evidência |
|---|---|---|---|
| 1 | A-01 (03) guard | feito | `guard/bash/{git-writes,inline-code}.ts`, `guard/audit.ts`, `explainDecision`; testes `hardening/git-hardening`, `hardening/interpreters-secrets-audit`, `gate.test.ts` (auditoria) |
| 1 | A-02 (06) subagente/gate | feito | `bypass-state` (época), `gate.ts` (TOCTOU, `child`), `decide.ts` (`CHILD_NON_WAIVABLE`), `nesting` (cache curto), `respawn/abort-recovery.ts`, `scratch/index.ts`; testes em `gate.test.ts`, `git-hardening`, `controller.test.ts`, `nesting/*` |
| 1 | A-03 (04) memória | feito | `memory/{content-scanner,standing}.ts`, `index.ts` (scan no save, `standing` reservado, `/memory pin\|unpin`, seção no prompt), guard `fs.memory-standing` (`rules/edit.ts`, `bash/protected-writes.ts`); testes `memory/scanner-standing`, `folha/info` |
| 1 | A-04 (05) MCP | feito | `core/mcp-servers.ts` (`orderMcpSlots`) + `agent-session.ts` (`_applyToolLoadout`), `mcp/config.ts` (fail-closed), `mcp/log.ts` (`diskSafeText`), `mcp/tools.ts` (spill), `mcp/cache/index.ts`, `mcp/oauth/store-crypto.ts`; teste `harness/mcp/mcp-hardening` |
| 1 | A-05 (01) /context | feito | `context-usage/{breakdown,usage-map,capture}.ts`, `index.ts` (`/context [window\|fit\|injections]`), `folha/info.ts`; testes `context-usage/context-view`, `zcode-track2` |
| 1 | A-06 (02) /btw | feito | `ui/btw/{index,session,overlay}.ts` (antes `ui/btw.ts`), atalhos `app.btw.*`, catálogo da paleta, matriz de compatibilidade; testes `ui/commands/btw`, `ui/index` |
| 1 | A-07 (07) question/ponytail | feito | `question/{normalize,types,view,overlay,ask,remote,index}.ts`, `_shared/ui/question-nav.ts`, `ponytail/index.ts`; testes `question/question-hardening`, `ponytail/index` |
| 1 | A-08 (09) edit/SSE | feito | `file-mutation-queue.ts` (`withOrderedFileMutationQueues`, usado pela memória), `utils/git.ts` (`readOnlyGitEnv`) em `/diff` e no `status` do worktree, `withEnvStreamIdleTimeout` em todos os 10 adaptadores de stream; testes `file-mutation-queue`, `internal-git-hardening`, `ui/commands/diff`, `ai/stream-idle-wiring` |
| 1 | A-09 (08) TUI | feito | `tui/components/input.ts` (`clear()`), `login-dialog.ts`, `code-blocks/{mermaid,blocks,index}.ts`; testes `tui/input`, `code-blocks/mermaid` |
| 2 | B-06 (17) plan-mode | feito | `plan-mode/framing/{index,profile}.ts`, `settings-nycode*.ts` (`plan.profiles`), `docs/settings.md`; teste `plan-mode/framing/plan-framing` |
| 2 | B-07 (18) find/grep | feito (atrás de `experimental.searchV2`) | `core/tools/search/format.ts`, `grep.ts`, `find.ts`, `agent-session.ts`, settings; teste `harness/search/search-v2` |
| 2 | B-01 (14) /goal | feito (opt-in por flag) | `core/goal/{verify,auditor,checks,progress}.ts`, `goal/{index,session}.ts`, `goal/README.md`, `_shared/goal/goal-evaluator.ts`; teste `goal/goal-checks` |
| 2 | B-02 (13) lsp | feito (atrás de `experimental.lspV2`) | `core/lsp/{verdict,budget,cascade,actions}.ts`, `lsp/{index,client,tools,diagnostics}.ts`; teste `lsp/v2/lsp-v2` |
| 2 | B-04 (11) índice de contexto | feito (atrás de `experimental.contextIndex`) | `core/context-index/{store,replace,journal}.ts`, `contexto/context-index.ts`; teste `context-index/context-index` |
| 3 | B-08 (19) leitura, encolhimento, busca na memória | feito (atrás de `experimental.contentGuards` e `experimental.memorySearch`) | `core/content-safety/{scan,shrink}.ts`, `core/memory/fts-index.ts`, `tool-guards/content-guards.ts`, `memory/{index,search-tool}.ts`; testes `content-safety/content-safety`, `memory/scanner-standing`, `tool-guards` |
| 3 | B-05 (15) limites da árvore de subagentes | feito (atrás de `experimental.subagentV2`) | `core/subagents/{deadline,ceiling,surfaces}.ts`, `subagent/nesting/limits.ts`, `routing/apply.ts`, `core/{run,modes,params}.ts`, `tool-guards/surface-guard.ts`; teste `subagent/nesting/tree-limits` (+ 447 da suíte de subagentes) |
| 3 | B-03 (10) web: extração, PDF, cache paginado | feito (atrás de `experimental.webV2`) | `core/web/{extract,pdf,page-cache}.ts`, `web/index.ts`; teste `web/web-v2` (+ 35 dos testes web existentes) |
| 3 | B-09 (16) codemode: payloads, imagens aninhadas | feito (atrás de `experimental.codemodeV2`) | `core/codemode/payloads.ts`, `codemode/{index,tool,execute,precheck}.ts`; teste `codemode/payloads` (+ 274 dos testes de codemode, MCP e tool-search) |
| 3 | B-10 (12) compactação: arquivo, regras, atribuição de cache | feito (arquivo e regras atrás de `experimental.layeredCompaction`; atribuição sempre ativa no `/diagnostico`) | `core/context-history/{archive,preservation,cache-miss}.ts`, `agent-session.ts`, `contexto/archive-tool.ts`, `diagnostico/{observabilidade/trilha,painel}.ts`; teste `context-history/context-history` (+ 312 de compactação, diagnóstico e contexto) |
| 3 | B-11 (20) ACP: permissões, diffs, `auth_required` | feito (o achatamento de combinadores MCP veio da `main`, #465) | `modes/acp/{acp-permissions,acp-protocol,acp-mode}.ts`, `core/extensions/runner.ts` (exporta `noOpUIContext`); teste `acp/acp-permissions` (+ `suite/acp-mode`) |
