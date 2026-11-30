# Arquitetura: Kimi Code x nycode, e o delta kimi-cli → kimi-code

Mapa de camadas lado a lado, com o ponto de entrada de cada camada em `arquivo:linha`. Versões: Kimi Code
`@moonshot-ai/kimi-code@2.8.1` (`62402f1`, em `~/source/kimi-code-ref`), kimi-cli `1.52.0` (`9ab1286`, em
`~/source/kimi-cli-ref`) e nycode na branch desta auditoria. Todas as linhas citadas foram conferidas com `rg -n` nos
clones. O papel de cada arquivo está no [inventário](inventario.md); a comparação de comportamento é a Fase 2.

## Forma geral

| | Kimi Code | nycode |
|---|---|---|
| Linguagem e build | TypeScript, pnpm 10, Node >= 24.15, `tsdown` | TypeScript, npm workspaces, Node strip-only, Biome |
| Organização do motor | Injeção de dependência com escopos (App → Workspace → Session → Agent). Serviços declarados por `createDecorator` e montados por um container (`packages/agent-core-v2/src/_base/di/cascadeEngine.ts:193`) | Objetos montados à mão: `createAgentSession` (`packages/coding-agent/src/core/sdk.ts:207`) monta `AgentSession` (`packages/coding-agent/src/core/agent-session.ts:477`) |
| Extensão de comportamento | `Feature` registradas no motor (`packages/agent-core-v2/src/features/plan/planFeature.ts:13`, `swarm/swarmFeature.ts:13`, `skill/skillFeature.ts:9`) e plugins `kimi.plugin.json` (`packages/agent-core-v2/src/app/plugin/manifest.ts:17`) | Extensões carregadas pelo `ExtensionRunner` (`packages/coding-agent/src/core/extensions/runner.ts:364`), uma pasta por extensão em `packages/coding-agent/src/extensions/` (ex.: `plan-mode/index.ts:64`, `subagent/index.ts:275`) |
| Núcleo como servidor | Sim: a TUI fala com o motor pelo SDK, e o mesmo motor serve REST/WS (KAP) para desktop, web e VS Code | Não: a TUI chama `AgentSession` no mesmo processo; o modo RPC (`packages/coding-agent/src/modes/rpc/rpc-mode.ts:60`) é JSONL por stdio |
| Comentários e fronteiras | Comentários proibidos por lint (`AGENTS.md`, `scripts/check-comments.mjs`); fronteiras de importação travadas em CI por `packages/agent-core-v2/scripts/check-import-boundaries.mjs` (isola `human`, `llm-adapter`, `environment`, `remote`, `askpass`) | Comentários permitidos, curtos (por quê, invariantes) |

## Camadas

| Camada | Kimi Code (entrada) | nycode (entrada) | Situação |
|---|---|---|---|
| Entrada da CLI | `apps/kimi-code/src/main.ts` (entrada leve travada por guarda de imports), `apps/kimi-code/src/cli/main.ts` | `packages/coding-agent/src/cli.ts:4` → `packages/coding-agent/src/core/lifecycle/launch.ts:11` (entrada leve) e `packages/coding-agent/src/main.ts:617` (`main`) | equivalente |
| TUI do produto | `apps/kimi-code/src/tui/kimi-tui.ts:383` (`KimiTUI`) | `packages/coding-agent/src/modes/interactive/interactive-mode.ts:84` (`InteractiveMode`) | equivalente |
| Biblioteca de TUI | `packages/pi-tui/src/tui-main-screen.ts:127` (`TuiMainScreen`), fork do `packages/tui` upstream | `packages/tui/src/tui-main-screen.ts:127` (`TuiMainScreen`) | mesmo ancestral: 46 de 48 `.ts` em `src/` têm o mesmo nome, 11 são idênticos, `native/*` (8 arquivos) só difere no branding `PI_*` × `NYCODE_*`, e 6 de 18 em `src/components/` são idênticos; divergências bilaterais (`animation-frame.ts`, `paste-burst.ts`, `tui-alt-screen.ts`, `program-status.ts`, `autocomplete.ts`, `editor.ts`, `markdown.ts`) |
| Montagem do motor | `packages/agent-core-v2/src/program/program.ts:93` (`Program`) | `packages/coding-agent/src/core/sdk.ts:207` (`createAgentSession`) | diferente (DI × montagem manual) |
| Loop do agente | `packages/agent-core-v2/src/agent/loop/loopService.ts:166` (`AgentLoopService`), sobre `packages/core/src/loop/create-loop.ts:199` (`createLoop`) e `loop-actor.ts:1634` | `packages/agent/src/agent-loop.ts:80` (`agentLoop`), `packages/agent/src/agent.ts:194` (`Agent`) | equivalente; o Kimi separa um runtime sem DI (`packages/core`) do motor com DI |
| LLM e provedores | `packages/core/src/llm/generate.ts:180` (`generate`), protocolos em `packages/core/src/llm/protocol`; registro em `packages/agent-core-v2/src/llm-adapter/provider/provider-service.ts:18` | `packages/ai/src/compat.ts:252` (`stream`), provedores em `packages/ai/src/providers` | equivalente |
| Catálogo de modelos | `packages/agent-core-v2/src/app/kosongConfig` (nome herdado do kosong do kimi-cli), `apps/kimi-code/src/built-in-catalog.ts` | `packages/coding-agent/src/core/model-registry.ts:48` (`ModelRegistry`), `packages/ai/src/models.generated.ts` | equivalente |
| Sessão e persistência | `packages/agent-core-v2/src/wire/wireService.ts:73` (`WireService`: journal com árvore de ramos via `agent.switched`, migrações `1.0 → 1.5` e reparo `.bak`), `packages/agent-core-v2/src/app/sessionManager/sessionManagerService.ts:48` | `packages/coding-agent/src/core/session-manager.ts:1000` (`SessionManager`, JSONL em árvore) | equivalente |
| Compactação | `packages/agent-core-v2/src/agent/fullCompaction/fullCompactionService.ts:131` (`AgentFullCompactionService`), `strategy.ts:40` (`RuntimeCompactionStrategy`), `:105` (`DefaultCompactionStrategy`) | `packages/coding-agent/src/core/compaction/compaction.ts:962` (`compact`) | diferente no mecanismo: o Kimi estende o prefixo de prompt cache, aprende teto efetivo pós-overflow, degrada mídia em 413 e anexa `## Context Recovery` apontando linhas do `wire.jsonl`; o nycode chama `compact` isolado (`cacheRetention: "none"`) |
| Desfazer e histórico de arquivos | `packages/agent-core-v2/src/agent/undo/undoService.ts:48` (desfaz turnos com barreira em compactação), `packages/agent-core-v2/src/features/fileHistory/fileHistoryService.ts:53` (snapshot de arquivos por turno, teto de 4 MiB por arquivo em `:50`) | navegação e ramos de sessão no `SessionManager`; checkpoints git em `packages/coding-agent/src/extensions/git-checkpoint/index.ts:53` | diferente: o Kimi guarda conteúdo de arquivo por turno; o nycode usa git |
| Tools nativas e tarefas em background | `packages/agent-core-v2/src/agent/tools/os/{bash,glob,grep,read,write}`, `tools/edit/editTool.ts:24`, `tools/os/bash/bashTool.ts:73`, `tools/read-media-file`, `tools/task/*` (`TaskList`/`TaskOutput`/`TaskStop`/`WaitFor`) | `packages/coding-agent/src/core/tools/{bash,find,grep,read,write,edit,ls}.ts` (`bash.ts:527`, `edit.ts:251`), tarefas em `packages/coding-agent/src/extensions/run/tool.ts:123,144` (em memória; não `extensions/processos`, que é só `/ps`) | equivalente; no Kimi tarefas são duráveis no wire (estado `lost` no restore) e há `ReadMediaFile` com recorte/vídeo |
| Web | `packages/agent-core-v2/src/agent/tools/fetch-url`, `tools/web-search` | `packages/coding-agent/src/extensions/web` | equivalente (o nycode faz DNS pinning anti-SSRF; o `LocalFetchURLProvider` do Kimi permite loopback) |
| Permissões e aprovação | `packages/agent-core-v2/src/agent/permissionGate/permissionGateService.ts:20`, `permissionPolicy/permissionPolicyService.ts:27`, `permissionRules`, `toolApproval` | `packages/coding-agent/src/core/permissions/gate.ts:59` (`gateToolCall`), `guard/decide.ts:55` (`decide`) | equivalente; o Kimi soma regras `allow`/`ask`/`deny` persistidas por usuário/projeto e cache de aprovação na sessão |
| Parser de bash | `packages/tree-sitter-bash` (TS puro, zero-dep, `ParseBudget` 50 ms / 50k nós, suíte diferencial contra `tree-sitter-bash@0.25.0` WASM) | `packages/coding-agent/src/core/permissions/guard/lex`, `guard/shlex.ts` (lexer próprio) | diferente: árvore sintática completa × lexer |
| Subagentes e swarm | `packages/agent-core-v2/src/agent/tools/agent/agentTool.ts`, `packages/agent-core-v2/src/features/swarm/swarmFeature.ts:13` (timeout padrão de 2 h em `features/swarm/configSection.ts:19` e `session/subagent/configSection.ts:41`) | `packages/coding-agent/src/extensions/subagent/index.ts:275` (lanes, `team`, `fleet`) | equivalente |
| Plan mode | `packages/agent-core-v2/src/features/plan/planFeature.ts:13`, `exitPlanModeReview.ts:18` | `packages/coding-agent/src/extensions/plan-mode/index.ts:64` | equivalente |
| Todo e goal | `packages/agent-core-v2/src/features/todo/todoFeature.ts:7` (tool `TodoList`, `todoItem.ts:1`), `features/goal/goalFeature.ts:18` | `packages/coding-agent/src/extensions/todo/index.ts:269`, `extensions/goal/index.ts:150` | `todo` equivalente; `goal` diferente (Kimi: tools do modelo + orçamentos rígidos de turno/token/relógio + `WaitFor`; nycode: `/goal` julgado por avaliador LLM externo após `agent_end`) |
| Skills | `packages/agent-core-v2/src/features/skill/skillFeature.ts:9`, prompts em `skill/prompt.ts:29` e `:41` | `packages/coding-agent/src/core/skills.ts:470` (`loadSkills`), `packages/coding-agent/src/extensions/skills-compat/plugin-skills.ts:170` (`plugin_skill`) | equivalente |
| Hooks | `packages/agent-core-v2/src/features/externalHooks`, `packages/core/src/hook` | `packages/coding-agent/src/extensions/hooks/index.ts:173` | equivalente (timeout fail-open no Kimi × fail-closed no nycode) |
| MCP | `packages/agent-core-v2/src/mcpCore/connection-manager.ts:176`, `client-http.ts:31`, `client-sse.ts`, `agent/mcp/mcpService.ts:54` | `packages/mcp/src/client.ts:200` (`McpClient`), `packages/mcp/src/config.ts:127` (rejeita SSE legado), `packages/coding-agent/src/extensions/mcp` | equivalente; Kimi mantém SSE legado, probe `ping`/backoff em background, OAuth proativo e tool sintética `<srv>__authenticate` |
| Prompt de sistema | montado por perfil em `packages/agent-core-v2/src/agent/profile/profileService.ts:128`, `agent/profile/context.ts` e `app/agentProfileCatalog/profile-shared.ts` (`agent/prompt` é fila/steering de prompts do usuário) | `packages/coding-agent/src/core/system-prompt.ts:217` (`buildSystemPrompt`) | diferente: template do Kimi ≥1.563 tokens contra 415 no nycode (o200k_base); ver `comparacoes/15-prompts-de-sistema.md` |
| Servidor (KAP, REST/WS) | `packages/kap-server/src/start.ts:159` (`startServer`), `routes/registerApiV1Routes.ts:81` | `packages/coding-agent/src/modes/rpc/rpc-mode.ts:60` (stdio JSONL); para HTTP/WS, o protótipo `apps/p2/src/hosts/server.ts:152` (`startServer`, 127.0.0.1, token de login) | o núcleo do nycode não tem HTTP/WS; só o `apps/p2`, experimental e fora do check da raiz |
| ACP | `packages/acp-server/src/start.ts:132` (`runAcpServer`), `session.ts:132` (`AcpSession`) | sem equivalente | só no Kimi |
| SDK público | `packages/node-sdk/src/kimi-harness.ts:87` (`KimiHarness`), `packages/klient` (cliente por contrato, transporte ipc ou memória) | `packages/coding-agent/src/core/sdk.ts:207`, `packages/coding-agent/src/modes/rpc/rpc-client.ts:63` (`RpcClient`) | equivalente |
| Execução remota | `packages/agent-core-v2/src/os/backends/remote`, `packages/agent-core-v2/src/remote` (`exec-server` sobre JSON-RPC stdio com launchers `ssh`, `docker`, `command` em `remoteEnvironmentDeclaration.ts:9-20` e `askpass.ts:3`) | `packages/env/src/remote-env.ts:354` (`RemoteExecutionEnv`), `packages/env/src/ssh.ts` + daemon Rust implementando `ExecutionEnv` (`packages/durable/src/env/index.ts:377`), gerenciado em `apps/p2/plugins/envs/manager.ts:58` | parcial: o nycode já tem SSH + daemon em `packages/env` (usado no `apps/p2` e `durable`), mas ainda não integra na CLI `packages/coding-agent` nem tem launchers `docker`/`command` ou `SSH_ASKPASS` |
| OAuth e credenciais | `packages/oauth` (dispositivo, região, conta gerenciada Kimi) | `packages/ai/src/auth`, `packages/coding-agent/src/core/auth-storage.ts:330` (`AuthStorage`) | equivalente; a região e a conta gerenciada são só do Kimi |
| Telemetria | `packages/telemetry/src/index.ts:13` (`track`: SDK de analytics de produto com singleton global, exportação HTTP, spool JSONL, crash reporter e métricas de SO) | `packages/telemetry/src/index.ts:180` (`defineTelemetrySchema`: contrato vendor-neutral de tracing distribuído e métricas tipadas sem exporter nem estado global) | falso cognato (mesmo nome de pacote, propósitos distintos) |
| Migração de dados | `packages/migration-legacy` (`~/.kimi` → `~/.kimi-code`), `apps/kimi-code/src/migration` | `packages/coding-agent/src/migrations.ts:22` | equivalente em papel |
| Importação de sessão externa | `packages/session-import/src/index.ts:1` (`convertSession`), `discover.ts:101` (`findSessions`, Claude Code + Codex `.jsonl.zst`/`state*.sqlite`, arquivamento `effective-history` + imagens SHA-256) | sem equivalente (o nycode exporta: `core/session-export.ts` e `core/bug-report.ts`) | só no Kimi |
| Desktop, web, VS Code | `apps/desktop` (Electron + Vue), `packages/app-*`, `apps/vscode`, `apps/vis` | `apps/p2` (experimental) | fora de escopo (decisão 1 do STATUS) |

## Confirmações e correções do mapa rascunho do README

| Linha do README | Resultado |
|---|---|
| Motor do agente → `packages/agent` + `packages/coding-agent/src/core` | confirmada; no Kimi o motor é DI por escopos e no nycode é montagem manual |
| Runtime do loop, LLM, tools, Store → `packages/agent`, `packages/ai` | confirmada; o Store do Kimi (`packages/core/src/store`) corresponde ao `SessionManager` |
| Servidor KAP → `modes/rpc` + `apps/p3` | corrigida: controle do agente em `modes/rpc` (stdio JSONL); servidor HTTP/WS local só no protótipo `apps/p2` (`apps/p2/src/hosts/server.ts:152`), não no `apps/p3` |
| ACP → sem equivalente | confirmada |
| Parser bash → "`tree-sitter` via `packages/coding-agent`" | corrigida: o nycode não usa tree-sitter para bash; o guard tem um lexer próprio (`core/permissions/guard/lex`, `guard/shlex.ts`) |
| TUI → `packages/tui` | confirmada; 11 arquivos idênticos em `src/`, 6 em `src/components/`, `native/*` compartilhado (só branding) e divergências bilaterais nos restantes |
| CLI → `packages/coding-agent` | confirmada |
| Desktop → `apps/p2` | confirmada como equivalência só de papel |
| SDK → `core/sdk.ts` | confirmada; mais `modes/rpc/rpc-client.ts` para o `klient` |
| OAuth → `packages/ai/src/auth`, `core/auth-storage.ts` | confirmada |
| Telemetria → `packages/telemetry` | corrigida pela leitura da Fase 1: são falsos cognatos (analytics de produto com exporter HTTP/spool no Kimi × contrato vendor-neutral de tracing/métricas no nycode) |
| Migração → `packages/coding-agent/src/migrations` | corrigida: é o arquivo `packages/coding-agent/src/migrations.ts` |
| Import de sessão → `core/session-export.ts` | corrigida: export não equivale a import; `session-import` fica sem equivalente |

## Delta kimi-cli → kimi-code

O kimi-cli (Python, Apache-2.0, arquivado) foi reescrito em Node. O guia de migração do próprio Kimi Code dá o motivo
oficial: sair de Python/uv, binário nativo e partida mais rápida, TUI nova (`docs/en/guides/migration.md:11-14` no
clone do Kimi Code). O que mudou, com evidência nos dois clones:

| kimi-cli | Evidência (kimi-cli) | No Kimi Code | Evidência (kimi-code) |
|---|---|---|---|
| Motor `KimiSoul` em Python | `src/kimi_cli/soul/kimisoul.py:228` | reescrito como motor com DI por escopos | `packages/agent-core-v2/src/program/program.ts:93` |
| Biblioteca de LLM `kosong` (pacote separado, arquivado) | `packages/kosong/README.md:3-5` | absorvida em `packages/core/src/llm`; só o nome ficou em `kosongConfig` | `packages/agent-core-v2/src/app/kosongConfig/kosongConfig.ts:10` |
| Abstração de SO `kaos` (local e SSH, arquivada) | `packages/kaos/README.md:3-5` | substituída por backends de SO e pela pilha `remote` | `packages/agent-core-v2/src/os/backends/{node-local,remote}`, `packages/agent-core-v2/src/remote/askpass.ts:3` |
| D-Mail: o modelo manda uma mensagem de volta a um checkpoint da conversa (tool `SendDMail`) | `src/kimi_cli/soul/denwarenji.py:6-9`, `src/kimi_cli/tools/dmail/__init__.py:12`, agente `okabe` em `src/kimi_cli/agents/okabe/agent.yaml:6` | **abandonado**: nenhuma ocorrência de `dmail`, `denwa` ou `okabe` fora de Markdown e fixtures | `rg -il 'dmail\|denwa\|okabe' -g '!*.md' -g '!*.jsonl' -g '!*.snap'` = 0 arquivos |
| Checkpoints de contexto numerados | `src/kimi_cli/soul/context.py:26` | trocados por desfazer turnos e histórico de arquivos | `packages/agent-core-v2/src/agent/undo/undoService.ts:48`, `features/fileHistory/fileHistoryService.ts:53` |
| Agentes em YAML (`agentspec`) | `src/kimi_cli/agentspec.py:76` | catálogo de perfis de agente | `packages/agent-core-v2/src/app/agentProfileCatalog` |
| Shell em `prompt_toolkit` | `src/kimi_cli/ui/shell/task_browser.py:5` | TUI sobre o fork `pi-tui` | `packages/pi-tui`, `apps/kimi-code/src/tui/kimi-tui.ts:383` |
| Servidor ACP | `src/kimi_cli/acp/server.py:30` | mantido como pacote próprio | `packages/acp-server/src/start.ts:132` |
| Servidor wire (JSON-RPC) | `src/kimi_cli/wire/server.py:82` | virou o protocolo KAP (REST/WS) mais o journal `wire` | `packages/kap-server/src/start.ts:159`, `packages/agent-core-v2/src/wire/wireService.ts:73` |
| Subagentes (`LaborMarket`) | `src/kimi_cli/subagents/registry.py:8` | tool `agent` mais o modo swarm | `packages/agent-core-v2/src/agent/tools/agent/agentTool.ts`, `features/swarm/swarmFeature.ts:13` |
| Plugins com `plugin.json` | `src/kimi_cli/plugin/__init__.py:14` | novo formato `kimi.plugin.json` com marketplace; os plugins antigos não migram | `packages/agent-core-v2/src/app/plugin/manifest.ts:17`, `docs/en/guides/migration.md:34` |
| Hooks | `src/kimi_cli/hooks/engine.py:28` | `externalHooks` | `packages/agent-core-v2/src/features/externalHooks` |
| Compactação | `src/kimi_cli/soul/compaction.py:21` | estratégia configurável | `packages/agent-core-v2/src/agent/fullCompaction/strategy.ts:18` |
| Dados em `~/.kimi` | `docs/en/guides/migration.md:20` (clone do Kimi Code) | migrados para `~/.kimi-code`, sem copiar OAuth nem flags `[experimental]` | `packages/migration-legacy`, `docs/en/guides/migration.md:32-34` |

O clone do kimi-cli passou pelo `presente-de-grego` em 2026-11-29 e teve 2 achados `HIGH` `remote-exec`, os dois em
`scripts/install.sh:6` e `:11` (instalador do uv para usuário final). Nada foi executado.

## O que é só do Kimi Code (insumo da Fase 2)

Pela leitura integral do núcleo na Fase 1, sem equivalente no nycode (ou apenas parcial, indicado entre parênteses):

- **Protocolos e acesso remoto**: servidor KAP (REST/WS) com vários clientes na mesma sessão e lock multi-processo (`persistence/backends/node-fs/sessionLockService.ts:62` + `SESSION_STALE`), ACP, túnel reverso em nuvem `packages/remote-control` (`src/index.ts:1-4`) e launchers remotos `docker`/`command` + `SSH_ASKPASS` (`remote/declaration/remoteEnvironmentDeclaration.ts:9-20`; no nycode, SSH já existe em `packages/env/src/remote-env.ts:354`, mas fora da CLI `packages/coding-agent`).
- **Motor, estado e ferramentas**: motor de event-sourcing por agente com Immer e replay em duas passadas (`state/eventDispatcherService.ts:170`), repeat breaker entre passos (`agent/toolDedupe/toolDedupeService.ts:145`), escalonador por álgebra de conflito de acessos (`agent/toolExecutor/toolScheduler.ts:20`), ferramentas delegadas ao cliente via canal de interações (`agent/userTool/userToolService.ts:42`), offload de mídia `blobref:` com LRU por bytes (`agent/blob/agentBlobServiceImpl.ts:16`), `changeNotifier` + descoberta de `AGENTS.md` via AST de `Bash`, parser de bash completo em TS puro (`packages/tree-sitter-bash`), histórico de conteúdo de arquivo por turno e divulgação detalhada de recursos gated no trust (`workspaceTrust/trustDisclosureService.ts`).
- **Features de agente**: modo experimental `tower` (`features/tower/flag.ts:8-12`: 13 tools `Tower*`, workers em worktrees git também retomáveis por `Agent(resume=..., run_in_background=true)`, merge-gate determinístico, snapshot WIP da base, guarda AST de Bash e governador 429; equivalente parcial em `extensions/subagent/team` + `core/worktree.ts`), `features/notify` (`notifyFeature.ts:9`: tool `NotifyUser` de progresso no meio do turno + nudge a cada 8 rodadas, distinto do `extensions/notify` de fim de turno do nycode), previsão de prompt (`features/promptPrediction`), `cron`, `dateChange`, `reminder`, `debugEvents` e o banco de busca embutido `minidb`. Nota sobre `btw`: o nycode já tem `/btw` em `packages/coding-agent/src/extensions/ui/btw.ts:62`, mas em overlay de turno único sem tools; o diferencial do Kimi (`features/btw/btwService.ts:40,60`, `btw.ts:3`) é forkar o agente principal preservando exatamente o `systemPrompt`, a lista de tools e o histórico para prompt-cache hit e vetar em runtime tudo fora de `Read`, `Grep` e `Glob`.
- **Produto, CLI e TUI**: importação de sessões de Claude Code e Codex (`packages/session-import`), gerenciador de capabilities do host (`app/capability/capabilityService.ts:32`: `kimi-cu`, `kimi-webbridge`), importação runtime de `models.dev`/`api.json`, políticas remotas (`clientConfigs`), auto-update em segundo plano com rollout gradual e canais `stable`/`canary`, projeção dobrável de transcrição com janela de turnos, fila persistida de próximos objetivos (`upcoming-goals.json`), exportação para Markdown, sonda de latência `input → render` e pesquisa de satisfação inline.

Na Fase 2 cada item virou linha da [matriz](matriz.md) e candidato com classe A/B/C; o destino de cada um está em
[backlog.md](backlog.md) e [rejeitados.md](rejeitados.md).
