# 0013: suíte E2E do Nycode pelas interfaces públicas

Estado: em implementação (branch `test/e2e-suite`, worktree `~/source/nycode-e2e`, base origin/main `85dcb369b`).
Origem: objetivo do dono em 2026-12-11 (sessão /goal): suíte E2E completa e real, que exercite todas as
funcionalidades pelas interfaces públicas (CLI, TUI, JSON, RPC, ACP, SDK) e prove que pega regressões.

## Objetivo

Cada funcionalidade do Nycode tem um cenário feliz e um de falha que rodam contra o binário construído
(`packages/coding-agent/dist/bundle/cli.js`), offline e deterministas, e afirmam só o que se observa de fora:
eventos JSON/RPC, arquivos, git, tela do terminal, código de saída e as requisições que chegam ao provedor falso.

## Requisitos

- R1: matriz funcionalidade -> cenário feliz + de falha -> camada -> teste -> status (`coberto`, `bloqueado` ou
  `N/A` com motivo), sem linha pendente. Fontes: extensões builtin (`src/extensions/index.ts`), `nycode --help`,
  `docs/rpc-commands.md`, `docs/settings.md`, ferramentas e pacotes.
- R2: camadas reais: o bundle em `-p`, `--mode json`, `rpc` e `acp`; LLM falso em 127.0.0.1 com o protocolo real
  (SSE OpenAI e Anthropic: streaming, tool calls, 429, 500, timeout, stream cortado) via `baseUrl` do `models.json`;
  TUI em tmux privado com `set-clipboard on`, mouse SGR, `capture-pane`, 80 e 48 colunas, `NO_COLOR`; fs, git,
  processos e servidores MCP reais em diretório temporário.
- R3: isolamento: ambiente por allowlist (equivale a `env -i`), HOME descartável, `TMPDIR=/tmp`,
  `NYCODE_OFFLINE=1` (127.0.0.1 segue acessível: provado em `modes/print.e2e.test.ts`), `WAYLAND_DISPLAY` e
  `DISPLAY` vazios, sem chaves; nada toca `~/.nycode/agent` nem o clipboard real; esperas por condição com prazo,
  nunca sleep fixo nem retry.
- R4: cenários mínimos: ferramentas, guarda de permissões, sessões (resume, fork, export-html), compactação,
  /goal, /plan, subagentes, skills, extensões e /reload, MCP, codemode, fallback de conta em 429, settings,
  atalhos, copiar código, Ctrl+C no meio do stream, erro de provedor, instalação npm e binário standalone.
- R5: em 10 ou mais cenários, um fix mesclado revertido ou uma falha injetada deixa o teste vermelho (registrado
  abaixo).
- R6: lane live opt-in (`NYCODE_E2E_LIVE=1`) só via `bench/`, com `--budget-usd` de no máximo US$ 2, modelo fixado,
  cerca de 10 smokes, fora do CI; custo registrado.
- R7: `npm run test:e2e`, etapa no `verify-all.sh full`, `docs/ci-local.md` e README; suíte offline em até 10 min.
- R8: bug achado: teste vermelho primeiro, fix em commit separado, entrada no `docs/MEMORY.md`; no máximo 2 rodadas
  por cenário, depois `bloqueado` com evidência. Nenhuma asserção nem gate afrouxado.

## Decisões

- Ruling: a suíte mora em `packages/coding-agent/test/e2e/`, arquivos `*.e2e.test.ts`, um subdiretório por área
  (no máximo 7 arquivos de código cada). `vitest.config.ts` exclui `test/e2e/**`, então `./test.sh` e o CI de
  unidade não a rodam duas vezes; `vitest.e2e.config.ts` a inclui. Motivo: o bundle precisa de `npm run build`, que o
  `./test.sh` não pressupõe.
- Ruling: os E2E que já existem ficam onde estão (o CI remoto os roda) e a matriz os cita:
  `test/modes/interactive/send-now/native-cli-e2e.test.ts` (fila e envio imediato no TUI),
  `test/extensions/subagent/delegation-e2e.test.ts` (delegação), `npm run test:mcp-conformance` (servidor MCP de
  conformidade) e `scripts/harness/ui-gates/terminal-sota/e2e.sh` (gate manual com modelo real). O suporte novo
  generaliza o padrão do native-cli-e2e (provedor `fake` no `models.json`, tmux com socket próprio e
  `-f /dev/null`, `NODE_DISABLE_COMPILE_CACHE=1`, `NYCODE_E2E_CLI`); não há harness paralelo.
- Ruling: o LLM falso responde por sufixo de caminho: `/chat/completions` é OpenAI, `/messages` é Anthropic (o SDK
  da Anthropic posta em `<baseUrl>/v1/messages`). O raciocínio vai em `reasoning_content` (OpenAI) e em bloco
  `thinking` assinado (Anthropic).
- Ruling: o pedido de título de sessão (extensão `session-title`, só em sessão com UI, depois do primeiro run) é
  respondido por um responder padrão do LLM falso, reconhecido pelo prompt de sistema, e nunca consome um passo do
  roteiro. Motivo: em cenário de várias voltas no TUI ele disputava a resposta roteirizada da volta seguinte.
- Ruling: um cenário que quer ver o erro do provedor encerrar o run desliga as duas recuperações (`NO_RECOVERY`:
  `retry.enabled=false` e `harness.autoResume=false`). Motivo, observado: com só o retry desligado, o
  `auto-resume` retoma após cerca de 30 s (24 a 36 s com jitter) mesmo em `-p` e o run termina com código 0; o
  fail-fast sem UI do auto-resume vale só para o limite de conta. É o desenho documentado na extensão, não bug.
- Ruling: a injeção de falha não edita `src/` nem reconstrói. Um script da sessão principal copia o bundle
  construído para `packages/coding-agent/.artifacts/e2e-inject/bundle` (ignorado pelo git e fora do `files` do
  pacote; a cópia acha a mesma raiz de pacote e os mesmos assets), troca um trecho exato e roda o teste alvo duas
  vezes: contra o bundle real (verde) e, por `NYCODE_E2E_CLI`, contra a cópia (vermelho). Cada troca confere a
  contagem de ocorrências do trecho e passa no `node --check`, para que um patch quebrado não vire vermelho falso.
  Motivo: o bundle é o código que a suíte exercita (o esbuild só tira espaços e simplifica sintaxe; os nomes
  ficam), e o `dist/bundle` que as lanes usam nunca muda, então a injeção roda em paralelo com elas. Controle: a
  cópia sem troca passa 31 de 31 testes (`tui/palette-layout`, `tools/permissions`, `tui/copy-code`).
- Ruling: o título do PR e os commits da suíte usam `test(coding-agent):`. O AGENTS.md lista `feat`, `fix` e `docs`,
  mas a `main` já aceitou `test(...)` para mudanças só de teste (#523, #525); o fix de bug achado vai em commit
  `fix(...)` separado.
- Ruling: a lane live (R6) é um subpacote do bench (`bench/e2e_live/`) que roda cada smoke pelo braço
  `bench/arms/nycode` (stage com HOME descartável e token OAuth lido na hora), soma o custo dos arquivos de sessão e
  corta no orçamento. Motivo: o braço já resolve credencial e isolamento; a suíte offline nunca lê credencial.

- Ruling: a folha (`src/extensions/sheet-dialogs`) só instala os cartões quando `ctx.hasUI && ctx.mode === "tui"`,
  como `docs/rpc-extension-ui.md` pede para `custom()`; em RPC e ACP o confirm volta ao diálogo do protocolo (T67).
  O caso ACP vem do código (`acp-mode.ts` roda em modo "print" e o contexto de UI espalha o `noOpUIContext`).
- Ruling: no caminho de reuso de cache, erro transitório que esgotou os retries não tenta o resumo textual (falharia
  igual, decisão de 2026-12-01) e vai ao algorítmico só com `algorithmicFallback` ligado e erro recuperável
  (ADR-0026); `CacheReuseSummaryError` segue no textual (S21).
- Ruling: o `cleanup()` do sandbox acha os processos pelo HOME em `/proc/*/environ`, o que cobre os netos
  (ferramentas, MCP, subagentes, tmux) sem mudar como os processos nascem; fora do Linux ele pula, com comentário.
  Custo medido: 50 a 100 ms por varredura, com cerca de 1300 processos.

## Suporte (`test/e2e/support/`)

| Arquivo | O que oferece |
|---|---|
| `fake-llm.ts` | `startFakeLlm()`: `script(...passos)`, `route(responder)`, `requests`, `turns()` (sem os pedidos de fundo), `unscripted`, `waitForRequests(n)`. Passos: `reply(texto, raciocínio?)`, `toolCall(nome, args, texto?)`, `toolCalls([...])`, `httpError(status, msg, retryAfter?)`, `hang()`, `cut(texto)`, `stall(texto)`, `refuse(explicação)` (só Anthropic: `stop_reason: "refusal"`). Leitores: `lastUserText`, `userTexts`, `toolResults`, `systemText`, `toolNames`. `aborted` marca a conexão que o cliente derrubou |
| `sse.ts` | codificadores SSE de chat completions e de Anthropic messages e o corpo de erro de cada API |
| `sandbox.ts` | `createSandbox({llm, settings, git, providers})`: raiz `/tmp/nye2e-*` com HOME, agent dir (`models.json` com `fake/m1`, `fake/m2`, `fake/mcost`, `fake/tiny`, `fakeant/a1`), work e sessions; `env()`, `write`, `writeAgent`, `git`, `setSettings`, `cleanup` (mata por SIGKILL todo processo com o HOME do sandbox, achado em `/proc/*/environ`, e espera antes do `rm`; teste em `support/sandbox.e2e.test.ts`); `NO_RECOVERY` |
| `cli.ts` | `runCli` (stdin sempre fechado, prazo com o fim das saídas), `spawnCli` (JSONL só por LF), `waitFor`, `jsonLines`, `streamedText` |
| `rpc.ts` | `startRpc(sandbox, args)`: `request` correlacionado por id, `prompt` até `agent_settled` |
| `tmux.ts` | `startTui(sandbox, {cols, rows, args, env})`: `pane({escapes, history})`, `keys`, `type`, `click(col, row)` (SGR), `waitFor`, `buffer()` (o que o OSC 52 copiou), `resize`, `exitStatus`, `close` |

## Matriz

Status: `coberto` (teste verde na suíte), `bloqueado` (com evidência) ou `N/A` (com motivo). Camadas: `-p`,
`json`, `rpc`, `acp`, `tui`, `sdk`, `cli` (subcomando).

### Modos e protocolos

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| M1 | modo print (texto) | resposta em streaming pelo SSE OpenAI e pelo SSE Anthropic (raciocínio assinado), com `NYCODE_OFFLINE=1` | 500 sem recuperação: código 1 e a mensagem do provedor | -p | `modes/print.e2e.test.ts` | coberto |
| M2 | `--mode json` | cabeçalho `session` v3 primeiro, eventos até `agent_settled` | 500 sem recuperação: código 1, o último `message_end` do assistente com `stopReason: "error"` e a mensagem do provedor | json | `modes/print.e2e.test.ts` | coberto |
| M3 | `--mode rpc` | `get_state`, `prompt` até `agent_settled`, `get_last_assistant_text`, `abort` no meio do stream (`agent_settled.aborted` e conexão derrubada) | JSON malformado (resposta `parse` sem id), comando desconhecido, `set_model` inválido | rpc | `modes/rpc.e2e.test.ts` | coberto |
| M3b | stdout do RPC só com registros (`docs/rpc.md`) | com `tuiMode: "regular"` (a extensão de título liga o DEC 1004 por escape cru nesse modo), o stdout segue só JSONL, sem `ESC` | um byte fora do JSONL no stdout reprova | rpc | `modes/rpc.e2e.test.ts` | coberto |
| M4 | TUI interativo | prompt em 80 e 48 colunas, sem SGR de cor com `NO_COLOR`, nenhuma linha além da largura | erro do provedor (500) na tela: o TUI segue vivo e roda o prompt seguinte (U5) | tui | `tui/smoke.e2e.test.ts`, `tui/errors.e2e.test.ts` | coberto |

### Ferramentas e guarda de permissões

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| T1 | ferramenta read | linhas numeradas (T1), offset/limit (T2) | arquivo inexistente ENOENT (T3), diretório EISDIR (T4), argumento ausente (T5), --mode json isError + agent_settled (T6) | -p, json | `tools/files.e2e.test.ts` | coberto |
| T7 | ferramenta write | cria arquivo e diretórios pais (T7), sobrescreve após read (T8) | sobrescrever sem ler é recusado e o arquivo fica (T8b), content ausente e nada criado (T9) | -p | `tools/files.e2e.test.ts` | coberto · vermelho provocado I04 |
| T10 | ferramenta edit | troca bloco único (T10), replaceAll (T11) | oldText ausente (T12), ambíguo com linhas (T13), sem read prévio (T14), arquivo inexistente (T15), edits ausente (T16); o disco fica intacto | -p | `tools/files.e2e.test.ts` | coberto · vermelho provocado I03, I04 |
| T17 | ferramenta bash | efeito real no disco, saída e pwd no resultado (T17) | exit 3 com stdout+stderr mesclados (T18), timeout de 1 s (T19), command ausente (T20) | -p | `tools/shell.e2e.test.ts` | coberto |
| T21 | ferramenta grep | file:linha: texto na árvore (T21), glob (T22) | sem match, regex inválida, path inexistente (T23) | -p | `tools/shell.e2e.test.ts` | coberto |
| T24 | ferramenta find | glob `**/*.ts` via fd/fdfind do PATH (T24) | sem match (T25); sem fd/rg no PATH offline: erro explícito, sem download (T26) | -p | `tools/shell.e2e.test.ts` | coberto |
| T27 | ferramenta ls | lista com `/` nos diretórios (T27) | diretório inexistente (T28) | -p | `tools/shell.e2e.test.ts` | coberto |
| T29 | flags --tools/--exclude-tools/--no-tools/--no-builtin-tools | toolNames do pedido muda: padrão (T29), lista (T30), padrão `re*` (T31), +grep,-bash (T32), exclude (T33), no-tools (T34), no-builtin (T35) | chamada a ferramenta não oferecida volta como "Tool x not found" sem executar (T36, T37); valor inválido (mistura de nomes com +name, +padrão, --permission-mode, --mode, --max-turns): erro, código 1, nenhum pedido (T38); --thinking inválido só avisa (T39) | -p | `tools/flags.e2e.test.ts` | coberto |
| T40 | guarda: regras deny | deny vence allow, o modelo recebe a negação, disco igual (T40); Bash(rm *) bloqueia só o que casa (T41); Read(path) (T42) | --bypass não levanta deny (T43) nem o deny nativo de rm -rf (T44) | -p | `tools/permissions.e2e.test.ts` | coberto · vermelho provocado I01 |
| T45 | guarda: allow/ask sem UI | allow libera a chamada e só ela (T45); leituras e `ls` não pedem (T48) | ask nativo (T46), ask declarativo que vence allow (T47) e --no-permission-prompts (T49) viram bloqueio com a razão | -p | `tools/permissions.e2e.test.ts` | coberto · vermelho provocado I02 |
| T50 | --bypass e --safe | --bypass aprova ask e regra ask (T50); NYCODE_BYPASS_PERMISSIONS=1 e permissions.bypass aprovam (T51, T52) | --safe anula env e settings (T51, T52) | -p | `tools/permissions.e2e.test.ts` | coberto |
| T53 | modos de permissão | acceptEdits escreve no projeto (T54) | dontAsk nega ask e mantém leituras (T53); acceptEdits ainda recusa shell não provado (T54); plan bloqueia código (T55) | -p | `tools/permissions.e2e.test.ts` | coberto |
| T56 | confiança de projeto | --approve (T57) e defaultProjectTrust=always (T58) carregam a regra allow do projeto | projeto não confiável ignora a regra (T56); --no-approve vence "always" (T58) | -p | `tools/permissions.e2e.test.ts` | coberto |
| T59 | RPC: ask nativo (extension_ui_request select) | 4 opções + "Rule: Write(//...)"; Permitir roda a chamada (T59); "nesta sessão" aprova a 2ª igual sem diálogo e nada no disco (T61); "sempre" grava .nycode/settings.local.json (T62) | Negar, cancelled e resposta de forma errada: chamada recusada, nada escrito, run termina sem novo pedido ao modelo (T60) | rpc | `tools/permissions-rpc.e2e.test.ts` | coberto |
| T63 | RPC: confirm (regra ask declarativa, HOME, projeto não confiável) | confirmed:true executa (T63); HOME: confirm sem "Rule:" (T65); projeto não confiável: confirm, com --approve: select (T66) | confirmed:false recusa e termina o run (T64) | rpc | `tools/permissions-rpc.e2e.test.ts` (rodam com NYCODE_FOLHA=0) | coberto |
| T67 | RPC: confirm com as extensões padrão (folha ligada) | regra ask declarativa emite `extension_ui_request` confirm (doc `rpc-extension-ui.md`) | `confirmed:false` recusa a chamada, nada é escrito, o run termina sem novo pedido | rpc | `tools/permissions-rpc.e2e.test.ts` | coberto (fix `d32649d97`) · vermelho provocado R1 |
| T68 | extensão syntax-check | write com erro: aviso "Syntax check (tree-sitter): parse error at L:C ... in the new file." (.ts, .py) (T68); edit que quebra arquivo limpo (T69) | código válido, linguagem sem gramática (.txt) e arquivo que já estava quebrado ficam em silêncio (T70) | -p | `tools/extensions-gates.e2e.test.ts` | coberto · vermelho provocado I05 |
| T71 | extensão completion-gate | edição de código sem check: bloqueia uma vez, 3º pedido traz "Completion gate: ..." (T71); check passando (node --check) não bloqueia (T72) | check que falhou é citado na mensagem (T73); harness.completionGate=false e NYCODE_COMPLETION_GATE=0 desligam (T74) | -p | `tools/extensions-gates.e2e.test.ts` | coberto · vermelho provocado I06 |

Notas (lane A): `grep`, `find` e `ls` vêm desligados por padrão (os testes passam `--tools`); `find` e `grep` usam
`fd`/`fdfind` e `rg` do PATH e, offline e sem eles, falham com erro explícito, sem download (T26); em `-p` e `json`
não há UI, então um ask vira bloqueio com a razão no resultado.

### Sessões e compactação

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| S1 | persistência de sessão em `-p` | grava um arquivo em `--session-dir` e outro no padrão `HOME/.nycode/agent/sessions/<cwd>`, com cabeçalho v3 e os dois lados da conversa | `--no-session` não grava nada e um `--continue` seguinte não carrega histórico | -p | `sessions/persistence.e2e.test.ts` (persistence) | coberto |
| S2 | `-c`/`--continue` | o pedido seguinte ao LLM carrega o histórico (userTexts) e anexa ao mesmo arquivo | outro diretório de trabalho não herda a sessão (nova sessão) | -p | `sessions/persistence.e2e.test.ts` (continue) | coberto |
| S3 | `--session <caminho\|id parcial>` | abre por caminho e por prefixo de id; histórico cumulativo, um só arquivo | id inexistente: exit 1 `No session found matching`; arquivo corrompido: exit 1 `not a valid nycode session`, arquivo intacto, zero pedidos | -p | `sessions/persistence.e2e.test.ts` | coberto |
| S4 | `--resume` | N/A: o seletor é TUI e exige TTY (o fluxo equivalente é S3) | sem TTY: exit 1 `--resume requires an interactive terminal`, aponta `--session <id>` e `--continue` | -p | `sessions/persistence.e2e.test.ts` | coberto (feliz N/A) · vermelho provocado I11 |
| S5 | `--session-id` | cria com o id dado (aviso) e reabre na execução seguinte com histórico | id inválido e combinação com `--continue`: exit 1 antes de qualquer chamada | -p | `sessions/persistence.e2e.test.ts` | coberto |
| S6 | `--fork <id>` (CLI) | copia o histórico para sessão nova com `parentSession`; original intacto | id inexistente e combinação com `--continue`: exit 1 | -p | `sessions/persistence.e2e.test.ts` | coberto |
| S7 | `--name` e sessão escrita à mão | `session_info` gravado; cabeçalho v3 mínimo escrito à mão abre e recebe o prompt | N/A (`--name` não tem validação documentada) | -p | `sessions/persistence.e2e.test.ts` | coberto (falha N/A) |
| S8 | RPC `get_fork_messages` e `fork` | lista os prompts, fork no 2º devolve o texto e ramifica antes dele (histórico = só o 1º) | entryId inválido/ausente: `Invalid entry ID for forking`, sessão mantida; lista vazia em sessão nova | rpc | `sessions/rpc-session.e2e.test.ts` (fork and clone) | coberto |
| S9 | RPC `clone` | copia o ramo ativo para novo arquivo, próximo prompt leva o histórico | antes de salvar: `has not been saved yet`, sessão mantida | rpc | `sessions/rpc-session.e2e.test.ts` | coberto |
| S10 | RPC `new_session` e `switch_session` | sessão vazia com `parentSession` no cabeçalho; switch volta à primeira e o histórico volta | switch para arquivo corrompido/diretório: `success:false`, sessão mantida | rpc | `sessions/rpc-session.e2e.test.ts` | coberto |
| S11 | RPC `set_session_name` e `--name` | aparece em `get_state` e no arquivo; `--name` no start | nome vazio: `Session name cannot be empty`, nome anterior mantido | rpc | `sessions/rpc-session.e2e.test.ts` | coberto |
| S12 | RPC `get_session_stats` | contagens após 2 prompts, `contextUsage.contextWindow`, tokens>0 | sessão vazia: tudo zero | rpc | `sessions/rpc-session.e2e.test.ts` | coberto |
| S13 | RPC `get_entries` (cursor `since`), `get_tree`, `get_messages` | ordem das entradas, cursor devolve só as seguintes, árvore com `leafId`, mensagens | `since` desconhecido: `Entry not found: …` | rpc | `sessions/rpc-session.e2e.test.ts` | coberto |
| S14 | RPC `get_last_assistant_text` | devolve o texto da última resposta | sem texto: `data: {text: null}`, como a doc manda (antes do fix, `data: {}`) | rpc | `sessions/rpc-session.e2e.test.ts` | coberto (fix `aae6f9d34`) · vermelho provocado R2 |
| S15 | `--export <sessão> [saída]` | HTML autocontido com o texto da conversa e o cwd; sem saída, nome derivado no cwd | arquivo inexistente: `File not found`; corrompido: `not a valid nycode session`; nada escrito | cli | `sessions/export.e2e.test.ts` | coberto · vermelho provocado I09 |
| S16 | RPC `export_html` | `outputPath` e caminho derivado; página embute a conversa | sessão vazia (`Nothing to export yet`), caminho não gravável (`ENOENT`); sessão segue utilizável | rpc | `sessions/export.e2e.test.ts` | coberto · vermelho provocado I09 |
| S17 | RPC `compact` manual | pedido de resumo reconhecido pelo prompt; eventos `compaction_start/end manual`; próximo pedido leva o resumo e só o turno recente; `customInstructions` chega ao pedido; entradas originais ficam no arquivo | sessão vazia/pequena: `Nothing to compact (session too small)` e evento de falha, sem pedido ao modelo; 500 no resumo: erro do provedor, histórico completo no pedido seguinte | rpc | `sessions/compaction.e2e.test.ts` | coberto · vermelho provocado I10 |
| S18 | compactação automática por limiar (`reserveTokens`, fake/tiny 4000) | cruza `janela - reserve`: eventos `threshold` entre os prompts; pedido seguinte leva o resumo; entrada `compaction` no arquivo | abaixo do limiar (reserve 100) não compacta; `compaction.enabled=false` e `set_auto_compaction` desligam; `/compact` segue valendo | json | `sessions/compaction-auto.e2e.test.ts` | coberto |
| S19 | limite absoluto `compaction.maxContextTokens`, `compaction.modelThresholds` e `NYCODE_COMPACT_AT` | em janela de 64000, env, setting e limite por modelo compactam; o env vence o setting e o limite por modelo | sem limite não compacta; env inválido: aviso em stderr, ignorado, exit 0 | json | `sessions/compaction-auto.e2e.test.ts` | coberto · vermelho provocado I07 |
| S20 | `compaction.mode: "algorithmic"` | resumo determinístico, nenhum pedido ao LLM, `details.mode=algorithmic`, no caminho padrão (reuso de cache) e no textual (`NYCODE_COMPACT_CACHE_REUSE=0`) | modo inválido recusado com os valores aceitos | json | `sessions/compaction-auto.e2e.test.ts` | coberto (fix `c765c8918`) · vermelho provocado R3 |
| S21 | `compaction.algorithmicFallback` | 500 no pedido de resumo cai no algorítmico (`algorithmic-fallback`, `fallbackReason`), no caminho padrão e no textual | `algorithmicFallback=false`: erro em `compaction_end.errorMessage`, nada compactado, run segue; 400 não recuperável não é escondido | json | `sessions/compaction-auto.e2e.test.ts` | coberto (fix `c765c8918`) · vermelho provocado I08 |
| S22 | recuperação de overflow do provedor | 400 `context_length_exceeded` compacta (`overflow`, `willRetry`) e repete o prompt uma vez | N/A: a falha da própria compactação é S17/S21 | json | `sessions/compaction-auto.e2e.test.ts` | coberto |

`/tree` com resumo de ramo, `/resume`, `/export` e `/share` interativos ficam com a lane H (TUI, parte 2).

### Provedores e modelos

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| P1 | erros do provedor, OpenAI (fake/m1) | 500, 429 com retry-after 1 (atraso respeitado, run >= 1 s), timeout (retry.provider.timeoutMs 600) e stream cortado: retry reenvia, 2 pedidos e o texto final, exit 0 | os mesmos 4 com NO_RECOVERY: exit 1 e a mensagem (E2E-..., "Request timed out", "Connection error"), 1 pedido | -p | `providers/errors.e2e.test.ts` | coberto |
| P2 | erros do provedor, Anthropic (fakeant/a1) | idem P1 pelo SSE Anthropic | idem P1 | -p | `providers/errors.e2e.test.ts` | coberto |
| P3 | auto-resume | só retry.enabled=false: 500, retoma após 24 a 36 s mesmo em -p, 2 pedidos, texto final, exit 0 (teste de ~30 s) | 429 "exceed your account's rate limit" em -p falha rápido (exit 1, 1 pedido) em vez de esperar o reset | -p | `providers/auto-resume.e2e.test.ts` | coberto |
| P4 | auto-resume desligado | n/a (o desligamento é o cenário) | NYCODE_AUTO_RESUME=0 e harness.autoResume=false: exit 1, mensagem, 1 pedido, nada retomado | -p | `providers/auto-resume.e2e.test.ts` | coberto |
| P5 | fallback de conta em 429 (<base>-pool, spec 0012) | 429 da conta A: o mesmo pedido sai com x-api-key da B, run termina, sem o erro no stdout/stderr; o próximo run já começa na B (cooldown em multi-accounts-state.json) | todas as contas em 429: exit 1, "todas as contas do pool falharam" + erro da última; chave só do ambiente nunca entra (0 pedidos, exit 1) | -p | `providers/accounts.e2e.test.ts` | coberto · vermelho provocado I12 |
| P6 | fallback-chains (retry.fallbackChains) | 529 em m1: retry roteia para m2 (m1,m2), auto_retry_end success, texto final | todos em 529: m1,m2,m1 e auto_retry_end success=false; NYCODE_NO_FALLBACK=1 não registra a cadeia (set_model falha, 0 pedidos) | rpc | `providers/fallback.e2e.test.ts` | coberto · vermelho provocado I13 |
| P7 | --fallback-model | 529 com retry off: troca para o fallback no mesmo turno (m1,m2), exit 0 | 529 também no fallback: 1 troca por turno, exit 1, mensagem; NYCODE_MODEL_LOCK sem o fallback: sem troca, exit 1 | -p | `providers/fallback.e2e.test.ts` | coberto |
| P8 | --model / --provider | provider/id, id solto, trecho fuzzy, Anthropic, --provider + --model: o pedido chega ao modelo e protocolo certos | modelo inexistente: exit 1 e 0 pedidos; provedor desconhecido: exit 1; --provider sem --model: exit 1 | -p | `providers/models.e2e.test.ts` | coberto |
| P9 | --list-models e --models (ciclo) | lista com cabeçalho, filtro por busca; cycle_model percorre o escopo em ordem e dá a volta (isScoped true); sem --models percorre todos (isScoped false) | busca sem resultado: "No models matching" e exit 0; escopo de 1 modelo: cycle_model devolve data null | -p, rpc | `providers/models.e2e.test.ts` | coberto |
| P10 | RPC set_model, cycle_model, get_available_models | set_model troca o modelo e o protocolo do próximo pedido, get_state confere | set_model sem modelId ou desconhecido: success false "Model not found" e o modelo atual fica | rpc | `providers/models.e2e.test.ts` | coberto |
| P11 | --thinking e sufixo :nível | off/low/high/xhigh (clampa para high) no reasoning_effort OpenAI; Anthropic: off vira {type:disabled}, nível maior = budget_tokens maior; padrão medium; sufixo :high e --thinking vence | nível inválido: aviso no stderr e segue no padrão (exit 0, ver Bugs/observações); modelo sem reasoning não envia reasoning_effort | -p | `providers/thinking.e2e.test.ts` | coberto |
| P12 | RPC set_thinking_level, cycle_thinking_level, get_available_thinking_levels | set muda get_state e o pedido; ciclo high, off, minimal, low, medium, high; níveis de m1 e de m2 | xhigh clampa para high; m2 sem reasoning: cycle devolve data null | rpc | `providers/thinking.e2e.test.ts` | coberto |
| P13 | model-lock (NYCODE_MODEL_LOCK, /travar-modelos) | a trava fixa modelo e esforço contra --model/--thinking e contra set_model/set_thinking_level via RPC; /travar-modelos fake/m2:off trava e /travar-modelos off solta | trava inválida: exit 1 fail-closed e 0 pedidos; modelo desconhecido no comando: "Nada foi aplicado." | -p, rpc | `providers/model-extensions.e2e.test.ts` | coberto |
| P14 | effort-sandwich | NYCODE_EFFORT_SANDWICH=1: high no 1º turno e o nível da sessão depois; _TURNS=2 alarga | desligado por padrão; sessão já em high não muda | -p | `providers/model-extensions.e2e.test.ts` | coberto · vermelho provocado I16 |
| P15 | headless-lean | -p de topo: sem memory/question/plan_mode_complete/subagent/todo e sem <available_skills>, com <headless>; Anthropic: <cwd> no último bloco de system sem cache_control | NYCODE_HEADLESS_LEAN=0 devolve as ferramentas e tira <headless>; NYCODE_HEADLESS_LEAN_DEBUG=1 diz o motivo no stderr | -p | `providers/model-extensions.e2e.test.ts` | coberto |
| P16 | custo (--stats, --max-budget-usd) com fake/mcost | cost=$0.0200 (10 in a 1000 + 5 out a 2000 por milhão), soma por turno ($0.0400), modelo sem preço $0.0000; orçamento acima do gasto deixa terminar | --max-budget-usd 0.015: exit 1 "Budget limit reached: $0.0200 / $0.0150", 1 pedido | -p | `providers/model-extensions.e2e.test.ts` | coberto · vermelho provocado I15 |
| P17 | replay da assinatura de thinking (Anthropic) | pedido 2 reenvia o bloco thinking com a assinatura do pedido 1, antes do tool_use; turno seguinte da sessão também | trocar para o OpenAI no meio da sessão: o corpo não leva nenhuma assinatura | -p, rpc | `providers/model-extensions.e2e.test.ts` | coberto |
| P18 | fallback por recusa (`fallback.onRefusal`, `fallback.refusalTarget`) | recusa do Anthropic (`stop_reason: "refusal"`) com o padrão `"turn"`: troca para o `refusalTarget` no mesmo turno (a1,m1), exit 0 | `NYCODE_REFUSAL_FALLBACK=0` e `onRefusal: "off"`: sem troca, exit 1 com a explicação da recusa; depois da troca por recusa, um 529 do alvo não troca de novo para o `--fallback-model` (uma troca por turno entre tipos), exit 1 | -p | `providers/fallback.e2e.test.ts` | coberto · vermelho provocado I14 |

### TUI

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| U1 | Interromper no meio do stream | Esc e Ctrl+C no stream parado: a tela mostra "interrompido por você", o texto parcial fica, `turns()[0].aborted` vira true, o editor roda um 2º prompt (2º reply, user texts na ordem) | Esc sem run ativo: o rascunho do editor fica, nenhum pedido ao LLM, o app segue vivo | tui | `tui/interrupt-exit.e2e.test.ts` | coberto · vermelho provocado I17 |
| U2 | Saída | `/quit`, Ctrl+D com editor vazio e Ctrl+C duplo encerram com `exitStatus() === 0` | Ctrl+D com texto não sai (app.exit só com editor vazio); Ctrl+C único só limpa o editor ("apagado") e o app segue | tui | `tui/interrupt-exit.e2e.test.ts` | coberto · vermelho provocado I19 |
| U3 | Atalhos e keybindings.json | `app.thinking.toggle` remapeado para alt+j: a tecla nova recolhe o raciocínio, a antiga (alt+t) não faz nada; padrões na tela: alt+t (blocos de raciocínio), alt+shift+t (nível medium→high, rodapé), ctrl+shift+. (ciclo de modelo; rodapé e modelo no pedido), shift+tab (modo de permissão ask→acceptEdits), "/" abre a paleta e Esc fecha | keybindings.json inválido (JSON quebrado ou não-objeto): aviso "Invalid keybindings file …" na partida e os padrões seguem valendo | tui | `tui/keybindings.e2e.test.ts` | coberto |
| U4a | Botão copiar do bloco de código | clicar no rótulo "⧉ copiar" (`NYCODE_HYPERLINKS=1`, fullscreen) põe exatamente o código em `buffer()` e mostra "Código copiado (2 linhas)" | terminal sem hyperlinks (`NYCODE_HYPERLINKS=0`): o cabeçalho mostra `/copy-code`, sem botão, e nada é copiado | tui | `tui/copy-code.e2e.test.ts` | coberto (fix `37a598aaf`, cherry-pick de `50d63fb19`, PR #593) · vermelho provocado R4 |
| U4b | /copy-code | copia o bloco da última resposta ("Bloco 1 copiado (2 linhas)"); `/copy-code 2` escolhe o 2º de dois blocos | `/copy-code 9`: "Bloco inválido"; resposta sem bloco: "A última resposta não tem blocos de código."; sem resposta: "Nenhuma resposta do assistente nesta conversa."; em todos `buffer()` fica vazio | tui | `tui/copy-code.e2e.test.ts` | coberto · vermelho provocado I21 |
| U5 | Erro do provedor na tela | HTTP 500 (NO_RECOVERY): a tela mostra "O provedor está fora do ar · 500 api_error" e a mensagem do provedor | o TUI segue vivo e o prompt seguinte roda (2º reply, 2 turnos) | tui | `tui/errors.e2e.test.ts` | coberto |
| U6a | Paleta "/", "?" e NYCODE_COMANDOS | "/" lista comandos em grupos pt-BR ("Conversa · …", "(1/N)"); "?" abre o painel de atalhos | NYCODE_COMANDOS=0: "/" lista os comandos nativos em inglês ("Open settings menu") sem os grupos, e "?" mostra a tabela do /hotkeys em vez do painel | tui | `tui/palette-layout.e2e.test.ts` | coberto · vermelho provocado I18 |
| U6b | /painel | abre "Visão geral" com "Modelo Fake m1 · raciocínio medium" e "pergunta antes de agir"; Esc fecha; nenhum pedido ao LLM | N/A (o comando não tem entrada que falhe; sem UI ele retorna cedo, e o TUI sempre tem UI) | tui | `tui/palette-layout.e2e.test.ts` | coberto |
| U6c | Rodapé do modelo | o rodapé mostra "Fake m1 (medium)" e o provedor recebe `model: "m1"` | N/A (sem falha própria; o ciclo de modelo está em U3) | tui | `tui/palette-layout.e2e.test.ts` | coberto |
| U6d | Redimensionar 80→48 | o quadro do editor passa a ter 48 colunas (borda terminada em "╮"), nenhuma linha passa de 48, o texto é quebrado e não cortado, e volta a 80 | N/A (sem falha própria; o limite de largura é a asserção) | tui | `tui/palette-layout.e2e.test.ts` | coberto |
| U7 | Título de sessão | já coberto por `tui/smoke.e2e.test.ts` (título "E2E Session Title" na borda; não duplicado) | o pedido de título recebe 500 (llm.route por `background === "session-title"`): sem título falso (borda só com traços, sem SESSION_TITLE), 2º prompt roda, 2 turnos | tui | `tui/errors.e2e.test.ts` (falha); `tui/smoke.e2e.test.ts` (feliz) | coberto · vermelho provocado I20 |

### Suporte da suíte

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| R3a | limpeza do sandbox (`support/sandbox.ts`) | `cleanup()` apaga a raiz `/tmp/nye2e-*` | um processo que segue gravando sob o HOME depois do teste (TUI que grava `terminal_lost`) é morto antes do `rm` e não recria a raiz | suporte | `support/sandbox.e2e.test.ts` | coberto (`7bf76c61c`) |

### Agentes, integrações, CLI, instalação, processos, contexto e TUI (onda 2)

(preenchido pelas lanes E1, F1, G1, G2, E2, F2 e H; ver "Andamento")

## Vermelhos provocados

25 falhas provocadas no bundle construído (método nas Decisões): 21 injetadas e 4 fixes desta branch revertidos. Em todas, o teste alvo passa contra o bundle real e falha contra a cópia com a falha.

Primeira rodada: 22 de 25 vermelhos. Os 3 verdes foram diagnosticados e refeitos. I02 trocava um ramo inalcançável: o `main.ts` sempre grava `0` ou `1` no estado do bypass na partida, então o valor vazio nunca chega a `isBypassOn`. I07 achou uma lacuna: o `NYCODE_COMPACT_AT` já entra em `compaction.maxContextTokens` no `settings-nycode.ts`, e o ramo do env em `threshold.ts` só pesa contra `compaction.modelThresholds`, que nenhum teste usava (teste novo em S19). I14 removia uma guarda redundante (`Recovery.decideModelFallback` já devolve `none` com `fallbackUsedThisRun`) e achou outra lacuna: o fallback por recusa e o limite de uma troca por turno entre tipos diferentes (P18). Refeitos, os três ficam vermelhos.

| Cenário | Mudança injetada ou fix revertido | Teste | Vermelho observado |
|---|---|---|---|
| T40 (I01) | `core/permissions/gate.ts:325`: regra `deny` declarativa deixa de bloquear a chamada de ferramenta (no bundle: `ruleMatch.kind==="deny"` → `ruleMatch.kind==="deny-injected"`) | `tools/permissions.e2e.test.ts` com `-t T40 ` | com a injeção: 1 failed \| 18 skipped (19), exit 1; `AssertionError: expected 'Confirmação necessária (modo default)…' to contain 'Bloqueado por regra declarativa (Writ…'`. Sem a injeção: 1 passed \| 18 skipped (19) |
| T45 (I02) | `core/permissions/bypass-state.ts:29`: `isBypassOn()` passa a dizer sempre que o bypass está ligado (no bundle: `function isBypassOn(){return isBypassDisabledByPolicy()?!1:` → `function isBypassOn(){return isBypassDisabledByPolicy()?!1:!0\|\|`) | `tools/permissions.e2e.test.ts` com `-t T46 ` | com a injeção: 1 failed \| 18 skipped (19), exit 1; `AssertionError: expected 'Successfully wrote to n.txt' to contain 'Confirmação necessária (modo default)…'`. Sem a injeção: 1 passed \| 18 skipped (19) |
| T10 (I03) | `core/tools/file-mutation/edit-diff.ts:420`: `edit` aceita `oldText` ambíguo (some a checagem de unicidade) (no bundle: `if(!edit.replaceAll&&exactHits.length>1)` → `if(!1)`) | `tools/files.e2e.test.ts` com `-t T13 ` | com a injeção: 1 failed \| 16 skipped (17), exit 1; `AssertionError: expected 'Successfully replaced 1 block(s) in a…' to contain 'Found 2 occurrences of the text in a.…'`. Sem a injeção: 1 passed \| 16 skipped (17) |
| T7, T10 (I04) | `core/tools/read/file-read-state.ts:208`: `edit`/`write` sem `read` prévio deixam de ser recusados (no bundle: `mode==="strict"?{ok:!1,reason:"unread"` → `!1?{ok:!1,reason:"unread"`) | `tools/files.e2e.test.ts` com `-t T8b \|T14 ` | com a injeção: 2 failed \| 15 skipped (17), exit 1; `AssertionError: expected 'Successfully wrote to o.txt' to contain 'File has not been read yet'`. Sem a injeção: 2 passed \| 15 skipped (17) |
| T68 (I05) | `extensions/syntax-check/index.ts:162`: syntax-check avisa também quando o arquivo já estava quebrado (no bundle: `old!==null&&await firstError(old,lang)` → `!1`) | `tools/extensions-gates.e2e.test.ts` com `-t T70 ` | com a injeção: 1 failed \| 7 skipped (8), exit 1; `AssertionError: expected 'Successfully replaced 1 block(s) in b…' not to contain 'Syntax check'`. Sem a injeção: 1 passed \| 7 skipped (8) |
| T71 (I06) | `extensions/completion-gate/index.ts:285`: completion-gate ignora o check que passou depois da edição (no bundle: `lastPass>lastEdit` → `!1`) | `tools/extensions-gates.e2e.test.ts` com `-t T72 ` | com a injeção: 1 failed \| 7 skipped (8), exit 1; `AssertionError: expected [ { protocol: 'openai', …(4) }, …(3) ] to have a length of 3 but got 4`. Sem a injeção: 1 passed \| 7 skipped (8) |
| S19 (I07) | `core/compaction/triggers/threshold.ts:20`: `NYCODE_COMPACT_AT` é ignorado (no bundle: `NYCODE_COMPACT_AT?.trim();if(rawEnv)` → `NYCODE_COMPACT_AT?.trim();if(!1)`) | `sessions/compaction-auto.e2e.test.ts` com `-t modelThresholds` | com a injeção: 1 failed \| 15 skipped (16), exit 1; `AssertionError: expected [] to have a length of 1 but got +0`. Sem a injeção: 1 passed \| 15 skipped (16) |
| S21 (I08) | `core/compaction/compaction.ts:373`: `compaction.algorithmicFallback` nunca age (o erro sempre sobe) (no bundle: `algorithmicFallback!==!0\|\|` → `algorithmicFallback!==!0\|\|!0\|\|`) | `sessions/compaction-auto.e2e.test.ts` com `-t algorithmicFallback` | com a injeção: 2 failed \| 2 passed \| 11 skipped (15), exit 1; `AssertionError: expected { type: 'compaction_end', …(4) } to match object { type: 'compaction_end', …(2) }`. Sem a injeção: 4 passed \| 11 skipped (15) |
| S15, S16 (I09) | `core/export-html/index.ts:148`: o HTML exportado embute a sessão sem as entradas (no bundle: `JSON.stringify(sessionData)` → `JSON.stringify({...sessionData,entries:[]})`) | `sessions/export.e2e.test.ts` | com a injeção: 2 failed \| 4 passed (6), exit 1; `AssertionError: expected '{"header":{"type":"session","version"…' to contain 'EXPORT-QUESTION'`. Sem a injeção: 6 passed (6) |
| S17 (I10) | `core/agent-session/compaction/manual-compaction.ts:56`: `compact` de sessão pequena não falha com a mensagem (no bundle: `if(!preparation)throw targetFirstKeptEntryId` → `if(!1)throw targetFirstKeptEntryId`) | `sessions/compaction.e2e.test.ts` com `-t too small to compact` | com a injeção: 1 failed \| 3 skipped (4), exit 1; `AssertionError: expected { id: 'e2e-1', type: 'response', …(3) } to match object { command: 'compact', …(2) }`. Sem a injeção: 1 passed \| 3 skipped (4) |
| S4 (I11) | `cli/startup/session-selection.ts:308`: `--resume` sem terminal deixa de recusar (no bundle: `appMode!=="interactive"` → `!1`) | `sessions/persistence.e2e.test.ts` com `-t resume without a terminal` | com a injeção: 1 failed \| 14 skipped (15), exit 1; `AssertionError: expected +0 to be 1 // Object.is equality`. Sem a injeção: 1 passed \| 14 skipped (15) |
| P5 (I12) | `extensions/accounts/pool.ts:231`: 429 da conta A não passa para a conta B (no bundle: `let next=order[i+1]` → `let next=void 0`) | `providers/accounts.e2e.test.ts` com `-t a 429 on account A` | com a injeção: 1 failed \| 3 skipped (4), exit 1; `AssertionError: multi-accounts: anthropic-pool: todas as contas do pool falharam. 429 rate_limit_error: E2E-A-LIMITED`. Sem a injeção: 1 passed \| 3 skipped (4) |
| P6 (I13) | `extensions/fallback-chains/index.ts:119`: cadeia de fallback não põe o modelo que falhou em espera (no bundle: `cooldownUntil[failedKey]=now+cooldownMs` → `void 0`) | `providers/fallback.e2e.test.ts` com `-t 529 on the first model retries` | com a injeção: 1 failed \| 5 skipped (6), exit 1; `AssertionError: expected [ 'm1', 'm1' ] to deeply equal [ 'm1', 'm2' ]`. Sem a injeção: 1 passed \| 5 skipped (6) |
| P18 (I14) | `core/agent-session/run/recovery.ts:67`: a troca de modelo deixa de marcar o turno (mais de um fallback por turno) (no bundle: `this.#s.fallbackUsedThisRun=!0,` → `(nada)`) | `providers/fallback.e2e.test.ts` com `-t one switch per turn across kinds` | com a injeção: 1 failed \| 9 skipped (10), exit 1; `AssertionError: expected +0 to be 1 // Object.is equality`. Sem a injeção: 1 passed \| 9 skipped (10) |
| P16 (I15) | `core/agent-session/run/run-lifecycle.ts:281`: `--max-budget-usd` corta só com 10 vezes o orçamento (no bundle: `spent>=this.#s.maxBudgetUsd` → `spent>=this.#s.maxBudgetUsd*10`) | `providers/model-extensions.e2e.test.ts` com `-t max-budget-usd stops further turns` | com a injeção: 1 failed \| 17 skipped (18), exit 1; `AssertionError: expected +0 to be 1 // Object.is equality`. Sem a injeção: 1 passed \| 17 skipped (18) |
| P14 (I16) | `extensions/effort-sandwich/index.ts:18`: effort-sandwich mantém o nível alto um turno a mais (no bundle: `turn<turns?"high":initial` → `turn<=turns?"high":initial`) | `providers/model-extensions.e2e.test.ts` com `-t high reasoning on the first turn only` | com a injeção: 1 failed \| 17 skipped (18), exit 1; `AssertionError: expected [ 'high', 'high', 'low' ] to deeply equal [ 'high', 'low', 'low' ]`. Sem a injeção: 1 passed \| 17 skipped (18) |
| U1 (I17) | `modes/interactive/mode-ui/input.ts:377`: Esc no meio do stream deixa de abortar o run (no bundle: `restoreQueuedMessagesToEditor({abort:!0})` → `restoreQueuedMessagesToEditor({abort:!1})`) | `tui/interrupt-exit.e2e.test.ts` com `-t aborts the stalled reply` | com a injeção: 1 failed \| 1 passed \| 6 skipped (8), exit 1; `Error: timeout after 20000 ms waiting for the abort notice with the run over`. Sem a injeção: 2 passed \| 6 skipped (8) |
| U6a (I18) | `extensions/command-palette/index.ts:18`: `NYCODE_COMANDOS=0` deixa de desligar a paleta (no bundle: `NYCODE_COMANDOS==="0"` → `NYCODE_COMANDOS==="never"`) | `tui/palette-layout.e2e.test.ts` com `-t NYCODE_COMANDOS=0` | com a injeção: 1 failed \| 4 skipped (5), exit 1; `Error: timeout after 20000 ms waiting for the native list`. Sem a injeção: 1 passed \| 4 skipped (5) |
| U2 (I19) | `modes/interactive/mode-actions/lifecycle.ts:72`: o segundo Ctrl+C nunca encerra (no bundle: `now-this.lastSigintTime<500` → `now-this.lastSigintTime<0`) | `tui/interrupt-exit.e2e.test.ts` com `-t Ctrl.C twice` | com a injeção: 1 failed \| 7 skipped (8), exit 1; `Error: timeout after 20000 ms waiting for the app to exit`. Sem a injeção: 1 passed \| 7 skipped (8) |
| U7 (I20) | `extensions/session-title/index.ts:158`: pedido de título que falha inventa um título (no bundle: `}catch{return}title&&applyTitle(` → `}catch{title="Untitled session"}title&&applyTitle(`) | `tui/errors.e2e.test.ts` com `-t failing title request` | com a injeção: 1 failed \| 1 skipped (2), exit 1; `AssertionError: expected '╭────────────────────────────────────…' to match /^╭─+╮$/`. Sem a injeção: 1 passed \| 1 skipped (2) |
| U4b (I21) | `extensions/dev-commands/copy-code.ts:88`: `/copy-code N` copia o bloco seguinte (off-by-one) (no bundle: `let block2=blocks3[n-1];` → `let block2=blocks3[n];`) | `tui/copy-code.e2e.test.ts` com `-t copies the code of the last answer\|picks the Nth block` | com a injeção: 2 failed \| 5 skipped (7), exit 1; `Error: timeout after 20000 ms waiting for the copy notice`. Sem a injeção: 2 passed \| 5 skipped (7) |
| T67 (R1) | `extensions/sheet-dialogs/index.ts:14 (fix d32649d97)`: fix T67 revertido: a folha instala os cartões fora do TUI (no bundle: `!ctx.hasUI\|\|ctx.mode!=="tui"\|\|(installConfirm(` → `!ctx.hasUI\|\|(installConfirm(`) | `tools/permissions-rpc.e2e.test.ts` com `-t T67 ` | com a injeção: 1 failed \| 10 skipped (11), exit 1; `AssertionError: expected { type: 'agent_settled', …(1) } to match object { type: 'extension_ui_request', …(1) }`. Sem a injeção: 1 passed \| 10 skipped (11) |
| S14 (R2) | `modes/rpc/server/command-handler.ts:422 (fix aae6f9d34)`: fix B3 revertido: `get_last_assistant_text` sem texto volta `{}` (no bundle: `"get_last_assistant_text",{text:text5??null}` → `"get_last_assistant_text",{text:text5}`) | `sessions/rpc-session.e2e.test.ts` com `-t get_last_assistant_text is null` | com a injeção: 1 failed \| 11 skipped (12), exit 1; `AssertionError: expected {} to have property "text" with value null`. Sem a injeção: 1 passed \| 11 skipped (12) |
| S20 (R3) | `core/agent-session/compaction/summarization.ts:195 (fix c765c8918)`: fix B1 revertido: o caminho de reuso de cache ignora `compaction.mode: algorithmic` (no bundle: `if(preparation.settings.mode==="algorithmic")return algorithmicCompaction(preparation,customInstructions);let request=` → `let request=`) | `sessions/compaction-auto.e2e.test.ts` com `-t builds the summary deterministically` | com a injeção: 1 failed \| 14 skipped (15), exit 1; `AssertionError: expected { type: 'compaction_end', …(4) } to match object { type: 'compaction_end', …(2) }`. Sem a injeção: 1 passed \| 14 skipped (15) |
| U4a (R4) | `extensions/code-blocks/index.ts:335 (fix 37a598aaf)`: fix U4a revertido: o code-blocks não registra o esquema `nycode-copy:` e cai em `/copy-code` (no bundle: `fullscreen=handleLinkScheme(` → `fullscreen=!1&&handleLinkScheme(`) | `tui/copy-code.e2e.test.ts` com `-t clicking the button` | com a injeção: 1 failed \| 6 skipped (7), exit 1; `AssertionError: no copy button on screen:`. Sem a injeção: 1 passed \| 6 skipped (7) |

## Bugs encontrados

| Bug | Teste vermelho | Fix | MEMORY.md |
|---|---|---|---|
| U4a: o botão "⧉ copiar" sumiu do fullscreen (o split do `TuiAltScreen`, #539, tirou o gancho `openUrl`; o cabeçalho caiu em `/copy-code`) | `tui/copy-code.e2e.test.ts` ("clicking the button…"): `no copy button on screen … expected -1 to be greater than or equal to 0` | `37a598aaf` (cherry-pick -x de `50d63fb19`, PR #593) | 2026-12-11 tui |
| T67: em RPC e ACP o confirm de qualquer extensão voltava `false` sem pedido ao cliente (o cartão `custom()` da folha devolve `undefined` fora do TUI) | `tools/permissions-rpc.e2e.test.ts` (T67); `test/extensions/sheet-dialogs/index.test.ts` (3 de 4 vermelhos sem o fix) | `d32649d97` | 2026-12-11 extensões |
| B3 (S14): `get_last_assistant_text` sem texto devolvia `data: {}` em vez de `{text: null}` | `sessions/rpc-session.e2e.test.ts` ("get_last_assistant_text is null…"); `test/modes/rpc/server/command-handler.test.ts` | `aae6f9d34` | 2026-12-11 rpc |
| B1 (S20): `compaction.mode: "algorithmic"` ignorado no caminho padrão (reuso de cache): o resumo ia ao LLM | `sessions/compaction-auto.e2e.test.ts` ("builds the summary deterministically…"); casos finais de `summary-recovery.test.ts` | `c765c8918` | 2026-12-11 compactação |
| B2 (S21): `compaction.algorithmicFallback` não agia no caminho padrão: um 500 no resumo fazia a compactação falhar a cada prompt | `sessions/compaction-auto.e2e.test.ts` ("a recoverable provider error (500)…"); casos finais de `summary-recovery.test.ts` | `c765c8918` | 2026-12-11 compactação |
| Suporte (não é produto): 145 sandboxes `/tmp/nye2e-*` vazados (o TUI morto via tmux grava `terminal_lost` depois do `rm`) | `support/sandbox.e2e.test.ts` (`expected true to be false`) | `7bf76c61c` | 2026-12-11 testes |

## Observações (sem contrato documentado: relatadas, não corrigidas)

- RPC `switch_session` para um caminho inexistente responde `success:true` e abre sessão nova nesse caminho (lane B).
- RPC `set_session_name` e `switch_session` sem argumento devolvem a mensagem crua do `TypeError` (`Cannot read
  properties of undefined`): falta validação na borda (lane B).
- `--session` com arquivo vazio abre como sessão nova, código 0 (lane B).
- RPC `fork` abre o diálogo `select` do git-checkpoint também fora de repositório git (lane B).
- Uma cadeia de `retry.fallbackChains` não é selecionável na partida (`--model virtual/chain`: "not found";
  `defaultModel` da cadeia cai em `fake/m1` em silêncio); por RPC `set_model` funciona (lane C).
- RPC `set_thinking_level` com nível inválido ou ausente responde `success:true` e o nível vira `off` (lane C).
- `--model fake/nope` (provedor válido, id desconhecido) segue com o aviso "Using custom model id", código 0 (lane C).
- Com o retry ligado, o retry repete o mesmo modelo antes de o `--fallback-model` agir (lane C; coerente com
  `recovery.ts`).
- `docs/keybindings.md` lista os padrões do core; o claude-compat os realoca em memória (ciclo de modelo
  ctrl+shift+., nível de raciocínio alt+shift+t, alt+t recolhe, shift+tab muda o modo de permissão). Os testes afirmam
  o comportamento real, documentado em `docs/claude-code-compat.md` (lane D).
- `nycode --help` cria `auth.json` e `models-store.json` no HOME.
- O `test/modes/interactive/send-now/native-cli-e2e.test.ts` existente pode vazar diretórios como o sandbox vazava
  (não verificado; fora do escopo).

## Andamento

- 2026-12-11: suporte escrito e provado contra o bundle (10 testes verdes em 4,1 s: print, json, rpc, tui).
- 2026-12-11: onda 1 (lanes A a D: ferramentas e permissões, sessões e compactação, provedores e modelos, TUI)
  verde e na matriz (T, S, P e U). Achados: 5 bugs de produto, cada um com teste vermelho e fix em commit próprio
  (`37a598aaf`, `d32649d97`, `aae6f9d34`, `c765c8918`), e 1 do suporte (`7bf76c61c`).
- 2026-12-11: onda 2 em curso: lanes E1 (agentes), F1 (integrações), G1 (CLI e fila RPC) e G2 (instalação, ACP, SDK);
  depois E2 (processos e git), F2 (contexto e settings), H (TUI, parte 2) e L (live).
