# Ficha 30 — pi-goal-x (0.35.4)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
| --- | --- |
| Slug / Posicao no ranking | `30-pi-goal-x` — Rank `#30` (score `55.55`) |
| Pacote npm / Versao | `pi-goal-x` `0.35.4` (binario CLI `pi-goal-x-recover`) |
| Repositorio / Tag / Commit | <https://github.com/tmonk/pi-goal-x> (`v0.35.4`, `gitHead: 21abba68c95beede6157e7f1ecff162e64092a8e`) |
| Autor / Licenca | `pi-goal-x contributors` (`tmonk` no GitHub; `LICENSE`: `MIT`, Copyright 2026 Lucas) |
| Metricas de ecossistema | `33.850` downloads/mes, `139` stars, `3` dependentes, `0` mencoes independentes, Pi Gallery `#68` |
| Integridade do tarball | `dist.shasum`: `d2a4ef298527e1c5e4fe3a16de37796dbadbf6e0`; `tarball_sha256`: `c54f0ba6cedad7a997b1be0774195b2104a766349bf1ab928f3f984d28528b35` |
| Dependencias npm / Scripts | `0` dependencias em `dependencies`, `0` lifecycle scripts (`package.json:1-54`) |
| Caminho local (somente leitura) | `~/source/pi-ext-ref/30-pi-goal-x/pkg/package/` |
| Baseline Nycode auditado | SHA `34ac275fc` (`packages/coding-agent/src/extensions/goal/`, `_shared/goal/`, `completion-gate/`, `todo/`, `resources/ralph-loop/`) |

## 2. Inventario e Cobertura de Leitura

O tarball descompactado contem `129` arquivos regulares (`1.024.258` bytes; `127` arquivos de codigo/documentacao somando `21.853` LOC e `2` SVGs em `assets/`). Nao ha diretorio `dist/` minificado nem dependencias empacotadas: toda a extensao e distribuida em TypeScript limpo apontado por `"pi": {"extensions": ["extensions/goal.ts"]}` (`package.json:19-21`).

| Grupo de arquivos | Arquivos | Tamanho (bytes) | Cobertura de leitura |
| --- | --- | --- | --- |
| Raiz (`package.json`, `LICENSE`, `README.md`) | 3 | 13.695 | 100% lidos |
| Entry point e nucleo de extensao (`extensions/*.ts`) | 80 | 654.413 | 100% lidos nos modulos centrais (entry, eventos, ferramentas, comandos, auditor, verify, scheduler, oracle, prompt-cache, live-retention, session-safety, terminal-input, controls) |
| Armazenamento atomico e locks (`extensions/storage/*.ts`) | 8 | 43.261 | `file-lock.ts` e `atomic-rename.ts` lidos em 100% |
| Configuracao e schema (`extensions/settings/*.ts`) | 4 | 45.418 | `schema.ts` lido (estrutura e opcoes de runtime) |
| Prompts, questionario, widgets e i18n (`extensions/{prompts,questionnaire,widgets,i18n}/`) | 25 | 182.485 | Conciliados via imports e chamadas em `goal-drafting-tools.ts`, `goal-auditor-prompt.ts` e `goal-controls.ts` |
| Documentacao e CLI offline (`docs/*.md`, `scripts/recover-session-checkpoints.mjs`, `assets/*.svg`) | 9 | 84.986 | `docs/prompt-caching.md` lido em 100%; cabecalho/logica de `scripts/recover-session-checkpoints.mjs` lidos |

Arquivos lidos diretamente para embasar as citacoes desta ficha: `package.json`, `LICENSE`, `README.md`, `extensions/goal.ts` (L1-52), `extensions/goal-events.ts` (L1-688), `extensions/goal-core-tools.ts` (L1-291), `extensions/goal-task-tools.ts` (L1-319), `extensions/goal-drafting-tools.ts` (L1-434), `extensions/goal-commands.ts` (L1-601), `extensions/goal-auditor.ts` (L1-357), `extensions/goal-auditor-prompt.ts` (L1-111), `extensions/goal-verify-command.ts` (L1-92), `extensions/goal-completion.ts` (L1-223), `extensions/goal-scheduler.ts` (L1-479), `extensions/goal-prompt-cache.ts` (L1-80), `extensions/goal-live-retention.ts` (L1-120), `extensions/goal-oracle.ts` (L1-100), `extensions/goal-session-safety.ts` (L1-65), `extensions/goal-controls.ts` (L1-140), `extensions/goal-context.ts` (L1-12), `extensions/goal-terminal-input.ts` (L1-80), `extensions/settings/schema.ts` (L1-120), `extensions/storage/file-lock.ts` (L1-92), `extensions/storage/atomic-rename.ts` (L1-118), `docs/prompt-caching.md` (L1-69) e `scripts/recover-session-checkpoints.mjs` (L1-60).

## 3. Funcao e Arquitetura

`pi-goal-x` implementa um sistema completo de metas autonomas persistentes em disco (`.pi/goals/`), combinando quatro blocos arquiteturais que vao alem de um loop de continuacao simples:

1. **Ciclo de rascunho guiado (`goal-drafting-tools.ts`, `goal-commands.ts`)**: `/goal` e `/sisyphus` (metas ordenadas com criterios de conclusao por passo) iniciam uma fase de rascunho controlada por duas ferramentas (`ask_goal_questions` e `propose_goal_draft`). Durante o rascunho, as cinco ferramentas de execucao de meta continuam registradas para nao invalidar o prefixo de cache, mas sao bloqueadas no hook `tool_call` (`goal-events.ts:296-304`). O rascunho exige confirmacao explicita em dialogo TUI — ou `PI_GOAL_AUTO_CONFIRM=1` em modo headless (`goal-drafting-tools.ts:374-385`) — antes de criar ou revisar (`/goal-tweak`) a meta.
2. **Persistencia multi-meta transacional e isolamento de sessoes (`storage/file-lock.ts`, `storage/atomic-rename.ts`, `goal-session-safety.ts`)**: multiplas metas abertas coexistem no pool `.pi/goals/`, com foco por sessao (`/goal-focus`, `/goal-unfocus`), gravacao atomica com recusa de symlinks (`writeFileAtomicSync`, `atomic-rename.ts:78-101`), lock exclusivo entre processos com deteccao de PID morto (`acquireFileLock`, `file-lock.ts:33-92`), ledger append-only e deteccao de subagentes delegados (`isDelegatedGoalSession`, `goal-session-safety.ts:9-12`) para que filhos herdem o historico sem sequestrar a meta do pai (`goal.ts:33-37`).
3. **Verificacao em duas etapas + Oracle opcional para bloqueios (`goal-completion.ts`, `goal-verify-command.ts`, `goal-auditor.ts`, `goal-oracle.ts`)**: ao receber `update_goal({ status: "complete" })`, o fluxo executa primeiro um comando deterministico de verificacao (`Verify command: ...`), se existir e tiver sido explicitamente aprovado pelo usuario para aquele `cwd` (`goal-completion.ts:107-122`); se falhar, reprova sem gastar chamada de LLM. Se passar (ou nao houver comando), lanca um **auditor independente com ferramentas** (`read`, `grep`, `find`, `ls`, `bash`) em uma `createAgentSession` isolada em memoria (`goal-auditor.ts:278-357`), sujeito a limites configuraveis de tempo (`auditorTimeoutMinutes`) e numero de tool calls (`auditorMaxToolCalls`), com veredito obrigatorio na linha final (`<approved/>` ou `<disapproved/>`, `goal-auditor.ts:51-58`). Opcionalmente, um `Blocker Oracle` somente-leitura (`read/grep/find/ls`, sem `bash`) oferece uma unica consulta por assinatura de bloqueio antes de aceitar `status: "blocked"` (`goal-oracle.ts:1-74`).
4. **Agendador duravel e preservacao de prompt cache (`goal-scheduler.ts`, `goal-live-retention.ts`, `goal-prompt-cache.ts`)**: controla `maxAutonomousRuns`, `maxGoalMinutes`, `maxIdleTurns` (padrao `4`, ignorando `get_goal`), backoff de continuacao ociosa, espera com prazo ISO (`wait` + `pi-goal:wake`), coordenacao via `pi-goal:busy` e recuperacao limitada de erros de rede (`goal-events.ts:597-672`). Para evitar invalidacao do prompt cache a cada turno, a extensao normaliza checkpoints antigos em marcadores curtos (`<pi_goal_continuation .../>`), re-insere caudas estaveis nos seus ancoras de historico (`goal-live-retention.ts:1-34`) e realoca o breakpoint explicito de cache (`cache_control` na Anthropic / `cachePoint` no Bedrock) da cauda transitoria para o bloco estavel anterior via `before_provider_request` (`goal-prompt-cache.ts:15-80`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### Hooks registrados

| Evento Pi | Arquivo:Linha | Papel |
| --- | --- | --- |
| `context_with_system` | `extensions/goal-context.ts:8` (via `goal-events.ts:216` e `goal.ts:35`) | Filtra mensagens de auditoria, compacta checkpoints antigos e injeta caudas estaveis (`liveRetention`) |
| `before_provider_request` | `extensions/goal-events.ts:204` | Realoca `cache_control` / `cachePoint` para fora da cauda transitoria (`cacheGoalHistory`) |
| `agent_start` / `message_start` | `extensions/goal-events.ts:256-257` | Atualiza fase e contabilizacao do agendador |
| `turn_start` / `turn_end` | `extensions/goal-events.ts:258,341` | Inicia/descarrega transacao por turno, contabiliza tokens/tempo, monitora queda de cache hit e arquiva meta concluida |
| `tool_call` / `tool_execution_end` | `extensions/goal-events.ts:271,335` | Bloqueia chamadas apos parada/checkpoint obsoleto ou durante rascunho; mede trabalho efetivo e atividade |
| `message_end` | `extensions/goal-events.ts:382` | Pausa em abort do usuario e oculta entradas `pi-goal-event` |
| `session_start` / `session_tree` / `session_shutdown` | `extensions/goal-events.ts:484,519,674` | Isola posse por sessao (`SessionOwner`), restaura rascunho/agendador, solicita retomada em TUI |
| `session_before_compact` / `session_compact` / `session_compact_failed` | `extensions/goal-events.ts:486,490,502` | Contabiliza progresso antes da compactacao, descarrega buffer e arma lembrete pos-compactacao |
| `before_agent_start` / `agent_end` / `agent_settled` | `extensions/goal-events.ts:521,561,623` | Reconcilia meta do disco, rejeita checkpoints obsoletos, agenda continuacao ou retry de rede apos settlement |

### Ferramentas registradas (`7` ferramentas)

| Ferramenta | Arquivo:Linha | Funcao |
| --- | --- | --- |
| `get_goal` | `extensions/goal-core-tools.ts:145-191` | Le resumo compacto ou paginas de 4.000 chars (`objective`, `tasks`, `history`) |
| `create_goal` | `extensions/goal-core-tools.ts:193-249` | Cria e foca meta regular ou Sisyphus sob pedido explicito, com `token_budget` opcional |
| `update_goal` | `extensions/goal-core-tools.ts:254-290` | Declara `complete` (dispara verify + auditor), `blocked`, `paused` ou decisao `ready`/`wait` |
| `set_goal_tasks` | `extensions/goal-task-tools.ts:92-179` | Define/reestrutura arvore de ate 50 tarefas com confirmacao TUI e merge por ID |
| `update_goal_task` | `extensions/goal-task-tools.ts:182-317` | Atualiza status (`start`, `complete`, `skipped`, `pending`) em lote atomico ou unitario |
| `ask_goal_questions` | `extensions/goal-drafting-tools.ts:250-291` | Dialogo estruturado de perguntas durante rascunho guiado |
| `propose_goal_draft` | `extensions/goal-drafting-tools.ts:334-428` | Apresenta proposta completa de meta/tweak para confirmacao do usuario |

### Comandos, renderizadores e atalhos

- **16 comandos** configuraveis via tabela `GOAL_COMMANDS` (`extensions/goal-controls.ts:11-28`, registrados em `extensions/goal-commands.ts:473-599`): `/goal`, `/sisyphus`, `/goal-direct`, `/sisyphus-direct`, `/goal-tweak`, `/goal-pause`, `/goal-resume`, `/goal-clear`, `/goal-list`, `/goal-status` (`verbose` / `health`), `/goal-refresh`, `/goal-recovery` (`repair`), `/goal-focus`, `/goal-unfocus`, `/goal-settings` (`controls`) e `/goal-cancel`.
- **2 renderizadores de mensagem**: `pi-goal-event` e `pi-goal-audit` (`extensions/goal.ts:38-39`).
- **Atalhos de terminal** via `ctx.ui.onTerminalInput` (`extensions/goal-terminal-input.ts:41-80`, padroes em `extensions/goal-controls.ts:76-101`): `Escape` (pausa configuravel `together` / `goal-first` / `turn-first` ou interrompe auditoria), `Ctrl+Shift+A` (alterna auditor) e `Ctrl+Shift+T` (expande/recolhe dashboard de tarefas).

### Custo de tokens (`o200k_base`)

Dados do inventario (`docs/audits/pi-extensoes-vs-nycode/dados/2026-11-29-inventario-extensoes.json`):

| Componente | Tokens `o200k_base` | Observacao |
| --- | --- | --- |
| Documentacao/guias adicionais carregados na descoberta | `0` | Nao registra recursos de descoberta |
| Descricoes das 7 ferramentas (estimativa estatica) | `496` | Lista fixa por sessao para evitar quebra de prefixo de cache |
| Prompts de sistema/auditor/drafting no pacote | `4.302` | Somatorio estatico de `extensions/prompts/` e `goal-auditor-prompt.ts` (nao entram todos simultaneamente) |

O custo base permanente de schema (`496` tokens) e baixo para o conjunto de funcionalidades, e o design de `goal-live-retention.ts` + `goal-prompt-cache.ts` foi medido pelo proprio autor com reducao de 23% a 41% em tokens de entrada nao-cacheados em sessoes de 60 a 150 turnos (`docs/prompt-caching.md:39-48`).

## 5. Trechos-Chave Comentados

### 5.1 Auditor independente com ferramentas e limite rigido de execucao

Em `extensions/goal-auditor.ts:278-357`, o auditor cria uma sessao Pi isolada com conjunto explicito de ferramentas (`read`, `grep`, `find`, `ls`, `bash`) e impoe corte tanto por tempo quanto por contagem de chamadas de ferramenta, exigindo delimitador exato na ultima linha:

```ts
// extensions/goal-auditor.ts:51-58 e 278-323 (resumido para os pontos-chave)
export function parseAuditorDecision(text: string): "approved" | "disapproved" | "invalid" {
   const trimmed = text.trim();
   if (!trimmed) return "invalid";
   const lastLine = trimmed.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).at(-1);
   if (lastLine === "<approved/>") return "approved";
   if (lastLine === "<disapproved/>") return "disapproved";
   return "invalid";
}
// ...
const { session } = await createAgentSession({
   cwd: args.cwd,
   agentDir,
   model: modelOptions.model,
   thinkingLevel: modelOptions.thinkingLevel,
   authStorage,
   modelRegistry,
   resourceLoader,
   tools: createCodingTools(args.cwd, { tools: ["read", "grep", "find", "ls", "bash"] }),
   sessionManager: SessionManager.inMemory(args.cwd),
   settingsManager: SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: true, maxRetries: 2 } }),
});
```

O prompt do auditor tambem escapa `<`, `>` e `&` em todo campo controlado pelo usuario/executor (`escapePromptPayload`, `extensions/goal-auditor-prompt.ts:12-14,73,78,100,107`), bloqueando fechamento prematuro de tags delimitadoras como `</executor_claim>`.

### 5.2 Comando de verificacao pre-auditoria protegido por registro de confianca por `cwd`

Em `extensions/goal-verify-command.ts:1-92`, comandos de verificacao extraidos de metas so executam se seu par `(realpath(cwd), command)` foi gravado em `~/.pi/agent/pi-goal-x-trusted-verify.json` (`0600`) no momento de confirmacao explicita pelo usuario (`propose_goal_draft` confirmado ou `/goal-direct`):

```ts
// extensions/goal-verify-command.ts:19-41 e 70-89
function trustKey(cwd: string, command: string): string {
   let resolved = path.resolve(cwd);
   try { resolved = fs.realpathSync(resolved); } catch {}
   return createHash("sha256").update(`${resolved}\0${command.trim()}`).digest("hex");
}

export function trustVerifyCommand(cwd: string, verificationContract?: string): void {
   const command = extractVerifyCommand(verificationContract);
   if (!command) return;
   const store = readTrustStore();
   store[trustKey(cwd, command)] = { cwd: path.resolve(cwd), command, trustedAt: new Date().toISOString() };
   writeTrustStore(store);
}
```

Isso impede que um arquivo `.pi/goals/*.json` malicioso dentro de um repositorio clonado execute comandos arbitrios quando o agente conclui uma meta (`goal-completion.ts:107-122`).

### 5.3 Realocacao de breakpoint de prompt cache sem quebrar provedores

Em `extensions/goal-prompt-cache.ts:58-78`, quando o Pi marca a ultima mensagem do usuario com `cache_control` (Anthropic) ou `cachePoint` (Bedrock), mas essa mensagem e uma cauda viva transitoria da extensao, o hook `before_provider_request` move o marcador para o ultimo bloco real do historico sem alterar o TTL nem criar marcadores novos:

```ts
// extensions/goal-prompt-cache.ts:58-77
const tail = asRecord(last.content.at(-1));
if (tail?.type !== "text" || typeof tail.text !== "string" || !live.has(tail.text) || !asRecord(tail.cache_control)) return undefined;
for (let i = lastIndex; i >= 0; i--) {
   const message = asRecord(messages[i]);
   if (!message || !["user", "assistant", "tool"].includes(String(message.role))) continue;
   // ...
   for (let j = message.content.length - 1; j >= 0; j--) {
      const block = asRecord(message.content[j]);
      if (!block || isLiveText(block) || !["text", "image", "tool_use", "tool_result"].includes(String(block.type))) continue;
      block.cache_control ??= tail.cache_control;
      delete tail.cache_control;
      return payload;
   }
}
```

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner automatico (`docs/audits/pi-extensoes-vs-nycode/dados/2026-11-29-vetting-grego.json`): **`0` achados `high`**, `120` `medium` (`117` `pi-extension-code` pelo volume de arquivos `.ts`, `1` `pi-package-manifest`, `1` `spawns-process`, `1` `credential-path`), `0` `external_hosts` e `0` `eval_hits`.

Triagem manual dos achados nao-estruturais e da superficie de execucao:

| Achado / Vetor | Arquivo:Linha | Avaliacao |
| --- | --- | --- |
| `credential-path` (`~/.pi/agent/auth.json`) | `extensions/goal-auditor.ts:154` | **Falso positivo**: e apenas comentario JSDoc explicando que o auditor reutiliza o `authStorage` padrao do Pi em vez de ler credenciais por conta propria. |
| `spawns-process` (`spawn(command, { cwd, shell: true })`) | `extensions/goal-verify-command.ts:1,77` | **Controlado (risco baixo)**: so dispara para comandos presentes em `~/.pi/agent/pi-goal-x-trusted-verify.json` (`0600`), gravados exclusivamente apos confirmacao interativa do usuario (`goal-drafting-tools.ts:129,180`) ou comando explicito `/goal-direct` (`goal-commands.ts:242`). Possui timeout de 5 min e limite de 16 KiB de saida. |
| Auditor com `bash` habilitado | `extensions/goal-auditor.ts:323` | **Atencao de design**: o auditor recebe `tools: ["read", "grep", "find", "ls", "bash"]` com instrucao em prompt para nao mutar arquivos (`goal-auditor-prompt.ts:65`), mas sem sandbox tecnologico impedindo escrita via `bash` (ao contrario do Oracle em `goal-oracle.ts:9-10`, que omite `bash`). |
| Escrita em disco / symlinks / locks | `extensions/storage/atomic-rename.ts:78-80`, `file-lock.ts:54-92` | **Forte**: recusa substituir symlinks (`lstatSync`), usa `openSync(..., "wx")` + rename atomico + `fsync` opcional; nenhum acesso de rede direto nem telemetria. |
| Escaping de delimitadores de prompt | `extensions/goal-auditor-prompt.ts:12-14`, `goal-oracle.ts:28-30` | **Forte**: escapa `&`, `<`, `>` em campos nao confiaveis antes de interpolar em blocos `<objective>`, `<executor_claim>` e `<verification_contract>`. |

Conclusao de seguranca: pacote limpo, zero dependencias, zero scripts de instalacao, zero rede propria e boa engenharia defensiva. O unico ponto a endurecer em uma adocao clean-room e submeter o `bash` do auditor ao guardiao de permissoes/read-only do host.

## 7. Comparacao Direta vs Nycode

O `nycode` ja possui `/goal` nativo (`packages/coding-agent/src/extensions/goal/index.ts` L1-722, `session.ts` L1-114, `evaluator-model.ts` L1-45 e `_shared/goal/goal-evaluator.ts` L1-414), alem de `completion-gate` (`extensions/completion-gate/index.ts` L1-171), `todo` (`extensions/todo/index.ts`) e o gancho de parada `ralph-loop` (`resources/ralph-loop/hooks/stop-hook.sh` L1-180, ponte em `extensions/hooks/bridge/ralph-stop.ts` L1-19).

| Dimensao | `pi-goal-x` (`0.35.4`) | `nycode` (`34ac275fc`) | Diferenca pratica |
| --- | --- | --- | --- |
| Avaliacao de conclusao | Verificacao em 2 fases: comando `Verify command` deterministico (trust-gated por `cwd`) + auditor isolado **com ferramentas** (`read`, `grep`, `find`, `ls`, `bash`), limites de tempo/chamadas e prompt com escaping (`goal-auditor.ts:278-357`, `goal-verify-command.ts:70-92`) | Avaliador de chamada unica **sem ferramentas** (`completeSimple` com 1 tool sintetica `goal_verdict` ou texto `GOAL_VERDICT`) lendo apenas o recorte da transcricao (`goal/index.ts:16-17,307-347`, `_shared/goal/goal-evaluator.ts:122-298`) | **Lacuna real no Nycode**: se a evidencia estiver fora do trecho retido da transcricao ou se o executor resumir otimistamente o resultado, o avaliador sem ferramentas nao consegue inspecionar arquivos nem rodar testes. |
| Gatilho de avaliacao | Explicito via `update_goal({ status: "complete" })` (evita auditar todo turno) + continuacao automatica com limite `maxIdleTurns` / `maxAutonomousRuns` / `maxGoalMinutes` (`goal-scheduler.ts:26-479`) | Automatico a cada `agent_end` no `goal/index.ts:465-553` com `MAX_ITERATIONS = 30`, `MAX_CONSECUTIVE_ERRORS = 3` e cooldown de 10s (`goal/index.ts:39-41`), sem teto de tempo de relogio ou limite configuravel de execucoes | `nycode` tem zero friccao (sem 7 tools), mas carece de teto configuravel de minutos (`maxGoalMinutes`), limite de turnos ociosos sem tool call e pre-verificacao deterministica barata. |
| Rascunho e revisao de meta | Fluxo guiado `/goal` + `ask_goal_questions` + `propose_goal_draft` + `/goal-tweak` com confirmacao TUI antes de ativar (`goal-drafting-tools.ts:250-428`) | `/goal <condicao>` ativa imediatamente no ramo atual; `/goal status` e `/goal clear` gerenciam ciclo (`goal/index.ts:557-720`) | O modelo direto do `nycode` e mais rapido para metas curtas, mas nao oferece refinamento estruturado nem tweak sem perder progresso. |
| Politica e hooks | Sem integracao com `disableAllHooks`/`allowManagedHooksOnly` | Respeita `disableAllHooks` e `allowManagedHooksOnly` (`goal/session.ts:104-114`), rastreia gasto de tokens do avaliador (`session.ts:29-30`) e ja suporta `completion-gate` para criterios de conclusao | **Nycode superior** em governanca empresarial e leveza (~1.300 LOC vs `21.853` LOC / `127` arquivos). |
| Prompt caching | Preservacao explicita de prefixo (`liveRetention` + realocacao de `cache_control`/`cachePoint` em `before_provider_request`, `goal-prompt-cache.ts:15-80`) | Injeta lembrete de goal via `before_agent_start` (`goal/index.ts:435-451`) e reenvia follow-up de continuacao sem realocacao de breakpoint de cache | Em metas longas (>30 turnos), o padrao de cauda estavel + realocacao de breakpoint evita quebrar o cache a cada iteracao. |
| Arvore de tarefas e pool multi-meta | Pool `.pi/goals/` com locks cross-processo, ledger JSONL, ate 50 tarefas com contratos e 16 comandos | `extensions/todo/` separado para tarefas da sessao; `/goal` guarda 1 meta ativa na sessao (`GOAL_ENTRY` em `goal/session.ts:10,89-100`) | O pool multi-meta com 16 comandos e overkill para o nucleo do `nycode`, onde `todo` + `goal` desacoplados mantem simplicidade. |

## 8. Veredito

- **Acao**: `MELHORAR existente`
- **Classe**: `A`

### Justificativa e ideias para adocao clean-room no `nycode`

Nao se deve importar o pacote (sao `21.853` LOC em `127` arquivos, `7` ferramentas extras e `16` comandos que duplicam `goal`, `todo` e `question` do `nycode`). Porem, `pi-goal-x` traz quatro melhorias de alta alavancagem para elevar o `/goal` nativo (`packages/coding-agent/src/extensions/goal/` e `_shared/goal/goal-evaluator.ts`) mantendo o orcamento enxuto do `nycode`:

1. **Pre-verificacao deterministica trust-gated antes do avaliador LLM**: permitir associar um comando de verificacao ao `/goal` (confirmado explicitamente pelo usuario e vinculado a `(realpath(cwd), command)` em armazenamento local `0600`, nunca auto-confiado por arquivos do repositorio). Se o comando falhar, a iteracao continua com o erro sem gastar chamada de avaliador.
2. **Modo opcional de auditor com ferramentas somente-leitura**: evoluir `_shared/goal/goal-evaluator.ts` para suportar um modo de auditoria isolada com ferramentas de inspecao (`read`, `grep`, `find`, `ls`, e `bash` apenas sob politica read-only do `core/permissions/guard/`), limites rigidos de tempo e tool calls (`auditorTimeoutMinutes`, `auditorMaxToolCalls`) e escaping de delimitadores XML nos payloads nao confiaveis (`escapePromptPayload`).
3. **Controles de seguranca do loop autonomo**: acrescentar ao `/goal` tetos configuraveis de tempo ativo (`maxGoalMinutes`), parada apos `N` turnos consecutivos sem chamada de ferramenta de progresso (`maxIdleTurns`) e diferenciacao entre abort do usuario (pausa imediata) e falha transitoria de rede/provedor (backoff limitado).
4. **Preservacao de prompt cache para injecoes de estado em loops longos**: evitar reescritas no prefixo de historico e avaliar realocacao de `cache_control`/`cachePoint` para o bloco estavel anterior quando extensoes anexarem estado volatil no fim do turno.
