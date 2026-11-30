# Achado 34 — Dynamic Workflows Determinísticos em QuickJS-WASM e Mensageria Cross-Session via UDS

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `34` |
| **Classe** | `B` (adiciona ferramentas opt-in/deferred `workflow`, `list_agents` e `send_message`, motor de orquestração multi-agente com stagger de prompt cache e canal local de mensageria entre sessões) |
| **Prioridade** | `P3` |
| **Tamanho** | `G` |
| **Onda / PR proposto** | Onda 4 — PR 4.4 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 34 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 0.2 (Achado 04 — fix de timeout do `codemode`), PR 3.2 (Achado 24 — subagentes `fork` + `SubagentHandback` anti-injeção + orçamento em background) |
| **Exige ADR?** | **Sim (obrigatório)** — decisão em `docs/ADR.md` cobrindo limites de fan-out/custo em workflows determinísticos e modelo de confiança/segurança do socket UDS cross-session |

---

## 2. O que o Claude Code faz (com evidência)

### 2.1 Dynamic Workflows (`https://code.claude.com/docs/en/workflows`, `CHANGELOG` `v2.1.154`, `v2.1.160`, `v2.1.202`, `v2.1.269`, `settings-schema.json:4119,4199,4215`)

- Ferramenta `Workflow`, scripts em `.claude/workflows/*.js`, comando `/workflows` e ativação opcional por palavra-chave `ultracode` (`workflowKeywordTriggerEnabled`, desligável via `disableWorkflows`).
- **Primitivas determinísticas:** `agent()`, `parallel()`, `pipeline()`, `phase()`, `log()`, `args`.
- **Replay determinístico:** `Date.now()` e `Math.random()` lançam erro explícito dentro do script de workflow para que o mesmo script possa ser reexecutado após crash/pausa pulando chamadas `agent()` já concluídas em log.
- **Limites e escala:** até **1.000 agentes** por execução, **16 concorrentes padrão** (ajustável via `CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS`, 1–256), 4.096 itens por chamada, `workflowSizeGuideline` (`unrestricted`|`small`|`medium`|`large`) e `CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL`.
- **Prompt-cache fan-out stagger (`CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS`, padrão `5.000 ms`):** ao disparar um lote `parallel()` de agentes com prefixo semelhante, segura todos exceto o primeiro até a resposta do 1º começar (ou até 5 s), depois libera o lote junto para que `(N − 1)` agentes leiam o prefixo em cache em vez de pagar `N` cache writes frios.
- **Resiliência:** reinício automático de agentes travados (até 5 tentativas) e pausa/retomada automática quando a conta atinge limite de uso (429).

### 2.2 Mensageria Cross-Session (`https://code.claude.com/docs/en/cross-session-messaging`, `CHANGELOG` `v2.1.166`, `v2.1.205`, `v2.1.224`, `v2.1.232`, `v2.1.236`, `v2.1.239`, `v2.1.248`)

- Ferramentas **`ListAgents`** e **`SendMessage`** conectando sessões paralelas na mesma máquina via Unix Domain Socket em `/tmp/cc-socks-<uid>` (endurecido contra symlink pre-planted em `v2.1.232`; named pipe no Windows) e entre máquinas via Remote Control.
- **`notify_when_idle`:** inscrição one-shot (até 12 h) que acorda o remetente quando a sessão alvo fica ociosa, eliminando loops de polling.
- **Política de entrada e segurança:** `crossSessionInbound` (`accept` | `hold` | `refuse`), autocomplete `@<sessão>` no prompt, e enquadramento explícito deixando claro ao modelo que mensagens vindas de outra sessão **não carregam aprovação humana** (`CHANGELOG` `v2.1.166`, `v2.1.205`), prevenindo escalação indireta por prompt injection.

---

## 3. Como o `nycode` faz (`arquivo:linha`)

Inspeção direta no snapshot `34ac275fc`:

- **Vantagem arquitetural pronta em QuickJS-WASM (`packages/codemode/`):**
  - `packages/codemode/src/runtime/{vm,worker,host,execution,prelude-source}.ts` já fornece uma sandbox real **QuickJS-WASI WASM em `node:worker_threads`** com protótipos congelados, limite de heap de 256 MiB, stack de 512 KiB, interrupção cooperativa por `SharedArrayBuffer`, saída truncada em 10.000 tokens e estado `store()`/`load()` persistido na sessão.
  - Entretanto, hoje `extensions/codemode/` é voltado apenas a chamadas síncronas/curtas de ferramentas MCP/locais — não há engine de workflow determinístico com `agent()`/`parallel()`/`pipeline()`/`phase()`, journal de replay, stagger de prompt cache ou retomada pós-429.
- **Orquestração atual em `extensions/subagent/`:**
  - `packages/coding-agent/src/extensions/subagent/core/params.ts:32-74` suporta apenas `parallel` estático (máx. 8 tarefas) e `chain` linear, sem controle de fluxo programático (condicionais, agregação/filtragem, fases dinâmicas) nem stagger de cache.
  - `packages/coding-agent/src/extensions/auto-resume/index.ts` já gerencia espera de reset 429 no loop interativo, mas não pausa/retoma execuções parciais de fan-out multi-agente.
- **Comunicação limitada a pai ↔ filho dentro da mesma árvore:**
  - `packages/coding-agent/src/extensions/subagent/fleet/inbox.ts:12-89` usa polling de **1 s** em arquivos `<fleetDir>/<id>.inbox.jsonl` **exclusivamente** para subagentes (`subagentDepth() >= 1`, `:80`).
  - `packages/coding-agent/src/extensions/subagent/team/index.ts:161-174` opera apenas dentro de uma única sessão com `NYCODE_TEAMS=1`.
  - **Não existe** transporte UDS local entre sessões independentes do `nycode`, nem `list_agents`, `send_message`, `notify_when_idle` ou `crossSessionInbound`.

---

## 4. Diferença concreta

| Capacidade | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) | Proposta para o `nycode` |
|---|---|---|---|
| Runtime de Workflows | JS determinístico (`Workflow` tool, `.claude/workflows/*.js`) | `packages/codemode` (QuickJS-WASM) existe mas sem primitivas de workflow | **Reaproveitar `packages/codemode`** em modo determinístico (`extensions/workflows/`) com `agent`/`parallel`/`pipeline`/`phase`/`log`/`args` |
| Fan-out & Prompt Cache | Stagger 5 s (`CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS`) + até 1.000 agentes / 16–256 concorrentes | `subagent.parallel` máx. 8, sem stagger (paga `N` cold cache writes) | Stagger automático em `parallel()` (libera lote após 1º `message_start` ou 5 s) + orçamento rígido de agentes/USD |
| Replay & Auto-resume 429 | `Date.now`/`Math.random` proibidos + replay por log + pausa pós-usage-limit | Sem journal de workflow | Journal JSONL por `workflowId` + integração com `extensions/auto-resume` |
| Mensageria cross-session | UDS `/tmp/cc-socks-<uid>` + `ListAgents`/`SendMessage` + `notify_when_idle` + `crossSessionInbound` | Apenas inbox de arquivo com polling 1 s para subagentes (`fleet/inbox.ts:12-89`) | UDS `/tmp/nycode-socks-<uid>` (ou `$XDG_RUNTIME_DIR/nycode-socks`) protegido contra symlink + `list_agents`/`send_message` opt-in + `notify_when_idle` event-driven |

---

## 5. Benefício

1. **Reaproveitamento direto de ativo único do `nycode`:** diferente de construir um runtime JS do zero, `packages/codemode` já entrega isolamento QuickJS-WASM pronto, com congelamento de protótipos e controle fino de heap/stack/interrupção.
2. **Economia massiva em tarefas de escala (>10 arquivos/módulos):** o stagger de prompt cache evita `N` cache writes frios simultâneos no turno 1 de um fan-out paralelo, combinando diretamente com o subagente `fork` do Achado 24 e o orçamento USD em background.
3. **Coordenação limpa entre sessões paralelas sem polling:** desenvolvedores rodando múltiplas sessões em worktrees diferentes (Achado 32) podem consultar status (`list_agents`), enviar avisos (`send_message`) e esperar conclusão via `notify_when_idle` sem gastar CPU/turnos em polling.
4. **Custo zero no perfil padrão:** tanto `workflow` quanto `list_agents`/`send_message` ficam **deferred / opt-in**, preservando intacto o prefixo enxuto do `nycode`.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens de prefixo / turno** | **`0` tokens** no padrão (tanto `workflow` quanto `list_agents`/`send_message` são **opt-in / deferred** e ausentes em `-p` salvo ativação explícita). Quando ativados via `/workflow` ou `tool_search`, schemas somam `~260` tokens (`workflow`) e `~220` tokens (`list_agents` + `send_message`) |
| **Latência** | `0 ms` quando inativos. No fan-out `parallel()`, o stagger segura `(N − 1)` agentes por `1–5 s` na 1ª requisição, recuperando esse tempo e reduzindo 429s pelo aquecimento do cache. No UDS local, entrega de mensagem em `<2 ms` (vs polling de 1.000 ms do `fleet/inbox.ts`) |
| **Manutenção** | **Alta (`G`)**: journal de replay determinístico, orquestrador de concorrência/stagger/orçamento, gestão de ciclo de vida de sockets UDS (POSIX) e named pipes (Windows), e testes de segurança de symlink/permissões |

---

## 7. Riscos

1. **Explosão de custo em fan-out mal escrito (ex.: 500 agentes em loop):** um script de workflow pode queimar dezenas de dólares rapidamente. **Mitigação obrigatória:** teto rígido por execução `workflow.maxAgents` (padrão **64**, máx. configurável **1.000**), concorrência padrão **8** (máx. configurável **64**, ou até 256 via env explícita `NYCODE_WORKFLOW_MAX_CONCURRENT_AGENTS`), e **teto de orçamento USD obrigatório** (herda `--max-budget-usd` ou padrão seguro `workflow.maxBudgetUsd = 10` USD), abortando novas chamadas `agent()` ao atingir o limite.
2. **Ataque de symlink pre-planted em `/tmp/nycode-socks-<uid>` (CVE clássico em `/tmp` compartilhado, corrigido no CC `v2.1.232`):** um atacante local poderia criar previamente `/tmp/nycode-socks-<uid>` como symlink para outro diretório. **Mitigação obrigatória:** preferir `$XDG_RUNTIME_DIR/nycode-socks` (já exclusivo do UID com `0700` no Linux/systemd); ao usar `/tmp/nycode-socks-<uid>`, criar com `mkdir(..., 0o700)`, validar imediatamente via `lstat` (nunca `stat`) que `isDirectory() && !isSymbolicLink() && uid === process.getuid() && (mode & 0o077) === 0` — qualquer falha **aborta fail-closed** sem abrir ou apagar o diretório; autenticar conexões no socket com `SO_PEERCRED` / token aleatório de 32 bytes gravado em arquivo `0600`.
3. **Escalação de privilégio / prompt injection cross-session:** uma sessão trabalhando em repositório não confiável envia mensagem para outra sessão com acesso a produção tentando induzir execução de comando. **Mitigação obrigatória:**
   - Default de `crossSessionInbound`: **`"hold"`** no interativo (exige aprovação do usuário antes de entregar ao modelo) e **`"refuse"`** em `-p` headless.
   - Toda mensagem entregue é encapsulada com metadado explícito `<cross-session-message from="<session>" cwd="<cwd>" human_approved="false">...` instruindo o modelo de que não existe aprovação humana implícita.
   - `send_message` passa pelo gate de permissões (`core/permissions/gate.ts`) e jamais eleva modo de permissão da sessão destino.
4. **Não-determinismo sutil no replay de workflows:** objetos `Map`/`Set` ou `Promise.race` com timing variável podem quebrar a correspondência de replay. **Mitigação:** indexar o journal de replay por chave determinística `(phasePath, callIndex, inputHash)` e proibir `Date.now`, `new Date()`, `performance.now` e `Math.random` no prelude determinístico do QuickJS, além de validar que toda chamada `parallel()` ordena resultados pelo índice do array de entrada.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) é software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum trecho de código do motor de workflows ou de mensageria cross-session do Claude Code é copiado. A engine de workflows determinísticos é construída em clean-room diretamente sobre o sandbox QuickJS-WASM já existente em `packages/codemode/` e o subsistema de subagentes de `extensions/subagent/`; o barramento UDS cross-session é projetado em clean-room com protocolo JSONL próprio sobre sockets POSIX endurecidos.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `docs/ADR.md`: registrar ADR cobrindo limites/orçamento de Dynamic Workflows em QuickJS-WASM e modelo de segurança do UDS cross-session.
- `packages/codemode/src/runtime/prelude-source.ts` e `execution.ts`: adicionar modo `deterministic: true` que substitui `Date.now`, `Date` (sem argumentos), `Math.random` e `performance.now` por funções que lançam `DeterministicWorkflowError`, mantendo `timeoutMs` finito (Achado 04).
- `packages/coding-agent/src/extensions/workflows/` (novo diretório, ≤ 6 arquivos):
  - `journal.ts`: persistência JSONL append-only por `workflowId` em `<agentDir>/workflows/<workflowId>.jsonl` com chave `(phasePath, callIndex, inputHash)` para replay determinístico e retomada pós-429/crash.
  - `stagger.ts`: coordenador de **prompt-cache fan-out stagger** (agrupa chamadas `agent()` paralelas por chave `(model, systemHash, forkParent)`, libera o 1º agente e segura os demais até `firstResponseStarted` ou `prefixStaggerMs = 5_000`).
  - `runner.ts`: implementa as primitivas `agent()`, `parallel()`, `pipeline()`, `phase()`, `log()` e `args` sobre `CodemodeSandbox` + `runAgent`, com semáforo de concorrência, teto `maxAgents` / `maxBudgetUsd`, reinício de agentes travados (máx. 3–5x) e pausa/retomada via `auto-resume` em 429.
  - `index.ts`: registra ferramenta `workflow` (`exposure: "deferred"`, desligável via `disableWorkflows`), comando `/workflow [arquivo|status|resume|cancel]` e descoberta de `.nycode/workflows/*.js` / `.claude/workflows/*.js` (apenas em projetos confiáveis).
- `packages/coding-agent/src/extensions/cross-session/` (novo diretório, ≤ 5 arquivos):
  - `socket-dir.ts`: criação/validação fail-closed de `$XDG_RUNTIME_DIR/nycode-socks` ou `/tmp/nycode-socks-<uid>` (`lstat`, `0700`, `uid` match, zero symlink; Windows named pipe com ACL do usuário).
  - `protocol.ts` e `server.ts`: servidor UDS JSONL por sessão ativa (registro de metadados `sessionId`, `name`, `cwd`, `state: "busy" | "idle"`, `crossSessionInbound`), autenticação por token `0600`, suporte a `notify_when_idle` one-shot (máx. 12 h, disparado por `agent_settled`).
  - `index.ts`: registra ferramentas `list_agents` e `send_message` (opt-in via `crossSessionMessaging.enabled: true` ou `exposure: "deferred"`), autocomplete `@<sessão>` no editor, enquadramento `human_approved="false"` e fila de aprovação quando `crossSessionInbound === "hold"`.

### 9.2 Contrato

```ts
// Primitivas expostas ao script QuickJS determinístico (extensions/workflows/runner.ts)
export interface WorkflowGlobals {
   readonly args: Record<string, unknown>;
   log(message: string): void;
   phase<T>(name: string, fn: () => Promise<T>): Promise<T>;
   agent(spec: {
      prompt: string;
      agent?: string;
      model?: string;
      fork?: boolean;
      maxTurns?: number;
      timeoutMs?: number;
   }): Promise<{ output: string; costUsd: number; aborted: boolean }>;
   parallel<T>(items: readonly (() => Promise<T>)[], options?: { maxConcurrency?: number }): Promise<T[]>;
   pipeline<T>(initial: T, steps: readonly ((input: any) => Promise<any>)[]): Promise<any>;
}

// Política cross-session (core/settings-nycode-schema.ts)
export type CrossSessionInboundPolicy = "accept" | "hold" | "refuse";
export interface CrossSessionSettings {
   enabled?: boolean; // default: false (opt-in)
   crossSessionInbound?: CrossSessionInboundPolicy; // default: "hold" interativo, "refuse" em -p
}

// Mensagem wire UDS (extensions/cross-session/protocol.ts)
export type CrossSessionFrame =
   | { kind: "hello"; token: string; fromSessionId: string; fromName?: string; cwd: string }
   | { kind: "send"; id: string; text: string; notifyWhenIdle?: boolean }
   | { kind: "subscribe_idle"; id: string; maxWaitMs: number }
   | { kind: "ack"; id: string; status: "accepted" | "held" | "refused" | "idle" };
```

### 9.3 Passos de implementação

1. Aprovar e registrar ADR em `docs/ADR.md`.
2. Adicionar `deterministic: true` em `packages/codemode/src/runtime/` bloqueando fontes de não-determinismo (`Date.now`, `Math.random`).
3. Implementar `extensions/workflows/` (`journal.ts`, `stagger.ts`, `runner.ts`, `index.ts`) com limites duros de agentes/concorrência/USD, stagger de prompt cache e retomada pós-429.
4. Implementar `extensions/cross-session/` (`socket-dir.ts`, `protocol.ts`, `server.ts`, `index.ts`) com proteção anti-symlink, `notify_when_idle` event-driven e política `crossSessionInbound` (`accept`/`hold`/`refuse`).

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>` (usando `faux` provider):
- `packages/codemode/test/deterministic-mode.test.ts`: garante que `Date.now()` e `Math.random()` lançam `DeterministicWorkflowError` quando `deterministic: true`.
- `packages/coding-agent/test/harness/extensions/workflows/workflow-runner.test.ts`: testa `phase` + `parallel` + `pipeline`, comprova replay determinístico (reexecutar após falha na etapa 3 não reexecuta agentes 1 e 2), comprova stagger (2º..Nth agentes só disparam após 1º iniciar stream ou timeout), e comprova parada limpa no teto `maxBudgetUsd`/`maxAgents`.
- `packages/coding-agent/test/harness/extensions/cross-session/security-and-uds.test.ts`: testa rejeição fail-closed quando o diretório de sockets é um symlink pre-planted ou tem permissão `0777`, valida `list_agents` e `send_message` entre 2 instâncias locais, valida `notify_when_idle` disparando em `agent_settled` sem polling, valida `crossSessionInbound` (`accept`/`hold`/`refuse`) e presença do marcador `human_approved="false"`.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Eval de fan-out em escala (`packages/evals/evals/workflow-stagger.eval.ts`):** comparar fan-out de 12 subagentes **com stagger (5 s)** vs **sem stagger** (baseline), medindo taxa de cache hit no turno 1 dos agentes 2..12 e custo total de cache-write.
   - Meta quantitativa: agentes 2..12 atingem **≥ 70% de cache hit** no prefixo compartilhado no turno 1, reduzindo cache-write total do lote em **≥ 50%** vs fan-out sem stagger, e replay pós-interrupção simulada conclui com **0 chamadas duplicadas**.
2. **Verificação de custo zero no padrão (`bench-pr`, fila única):** executar `bench/tools/bench-pr.sh --pr <N>` contra `docs/bench/baseline-main` (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`), confirmando `first_request_tokens` ±0, custo ≤ 1,05×, turnos ≤ 1,05× e segurança 100%.

---

## 10. Critério de aceite

- ADR aprovado e gravado em `docs/ADR.md`.
- `packages/codemode` suporta `deterministic: true` rejeitando `Date.now()`/`Math.random()`.
- `extensions/workflows/` executa `agent`/`parallel`/`pipeline`/`phase`/`log`/`args` com replay determinístico por journal, stagger de prompt cache comprovado na eval, pausa/retomada em 429 e tetos rígidos `maxAgents`/`maxBudgetUsd`.
- `extensions/cross-session/` protege o diretório de sockets contra symlink pre-planted (`lstat` + `0700` + UID), implementa `list_agents`, `send_message`, `notify_when_idle` (sem polling) e `crossSessionInbound` (default `"hold"` interativo / `"refuse"` em `-p`) com marcador explícito `human_approved="false"`.
- Ambas as extensões custam **`0` tokens** no perfil padrão (deferred/opt-in).
- `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Chaves de desativação:** `disableWorkflows: true` desliga completamente `extensions/workflows/`; `crossSessionMessaging.enabled: false` (já é o padrão) e `crossSessionInbound: "refuse"` desligam toda mensageria cross-session sem criar sockets.
- **Reversão de código:** revert do PR 4.4 remove os diretórios `extensions/workflows/` e `extensions/cross-session/` e o flag `deterministic` de `packages/codemode`, sem qualquer impacto nas sessões, ferramentas padrão ou em `extensions/subagent/`.
