# Achado 20 — Modo Servidor ACP Nativo (`--mode acp`) e Padrao Opcional de Ponte CLI Externa

- **Classificacao:** `Classe B`
- **Acao:** `ADICIONAR capacidade`
- **Prioridade:** `P3`
- **Tamanho:** `G`
- **Extensoes de origem:**
  - `pi-acp` v0.0.35 (`MIT`, [Ficha 09](../fichas/09-pi-acp.md))
  - `pi-claude-bridge` v0.13.1 (`MIT`, [Ficha 14](../fichas/14-pi-claude-bridge.md))

## 1. Problema e Trace Concreto no nycode

O `nycode` (SHA `34ac275fc`) suporta hoje tres modos de execucao em `packages/coding-agent/src/cli/args.ts:11,98-112` (`Mode = "text" | "json" | "rpc"`), com protocolo headless completo in-process em `packages/coding-agent/src/modes/rpc/rpc-mode.ts:55-200` (incluindo ponte `extension_ui_request` em `rpc-mode.ts:134-166`). Porem, existem duas lacunas de interoperabilidade externa:

1. **Ausencia de modo servidor ACP (`nycode --mode acp`):** editores que adotam o *Agent Client Protocol* (Zed, JetBrains, Neovim via plugins ACP) nao conseguem plugar o `nycode` diretamente como agente externo. Como o `nycode` ja possui `AgentSessionRuntime`, `--mode rpc` e diffs pre-calculados em `packages/coding-agent/src/core/tools/edit.ts:194,211` (`edit-diff.ts:589-626`), um servidor ACP nativo in-process evita wrapper de subprocesso, elimina race conditions de snapshot em disco e expoe permissoes/trust do proprio `nycode`.
2. **Ausencia de contrato padronizado e defensivo para pontes CLI/subprocesso opcionais:** o `nycode` ja conta com provedores baseados em CLI/servicos externos (`packages/coding-agent/src/extensions/devin/provider.ts:62-172`, `packages/coding-agent/src/extensions/llama/index.ts:42-230`) alem do OAuth direto na API Anthropic (`packages/ai/src/auth/oauth/anthropic.ts:140-307`), mas nao centraliza um padrao reutilizavel com higienizacao de ambiente (`env` allowlist/strip), bloqueio de configuracao vinda de repositorio nao confiavel, achatamento de combinadores raiz JSON Schema (`anyOf`/`oneOf`/`allOf`), detector de extensoes que quebram prompt cache, e tetos de sessao/custo para subprocessos CLI.

Trace concreto no `nycode` hoje:

1. Um usuario do Zed ou JetBrains tenta configurar `nycode` como agente ACP: `nycode --mode acp` falha imediatamente em `packages/coding-agent/src/cli/args.ts:105-110` com `Invalid mode "acp". Valid values: text, json, rpc`.
2. Para integrar um novo provedor backed por CLI externo no futuro (ou plano de contingencia caso algum provedor restrinja API direta), cada extensao precisa reimplementar controle de processo filho, espera por `close`, higiene de ambiente e limites de sessao/custo.

## 2. Como as Extensoes Pi Resolvem

- **`pi-acp` v0.0.35 ([Ficha 09](../fichas/09-pi-acp.md)):**
  - `AgentSideConnection` sobre JSON-RPC 2.0 NDJSON em stdio (`package/dist/index.js:3118-3141`), implementando `initialize`, `newSession`, `loadSession`, `listSessions`, `deleteSession`, `prompt`, `cancel`, `setSessionMode`, `setSessionConfigOption` e `unstable_setSessionModel` (`dist/index.js:1958-2795`).
  - Maquina de estado monotonica para `tool_call` / `tool_call_update` (`pending -> in_progress -> completed`, `dist/index.js:831-834,1111-1143`) evitando regressoes visuais por deltas atrasados.
  - Encerramento do turno apenas em `agent_settled` apos publicar `usage_update` (`dist/index.js:835-838,975-990,1339-1342`) para nao encerrar prematuramente durante auto-retry ou compactacao.
  - Ponte de `extension_ui_request` (`select` e `confirm`) para `conn.requestPermission` com fallback fail-closed (`cancelled: true`) para metodos nao suportados (`dist/index.js:1347-1426`).
  - Fluxo `--terminal-login` (`dist/index.js:12-47,3101-3117`) para clientes ACP abrirem autenticacao interativa quando faltam credenciais (`RequestError.authRequired`).
- **`pi-claude-bridge` v0.13.1 ([Ficha 14](../fichas/14-pi-claude-bridge.md)):**
  - `flattenRootCombinators` (`package/src/mcp-server.ts:108-137`): achata `anyOf`/`oneOf`/`allOf` na raiz de schemas JSON de tools preservando a restricao na descricao para provedores/CLIs que rejeitam combinadores raiz.
  - `noticeDroppedTurn` (`package/src/index.ts:234-264`): detecta extensoes que injetam mensagens efemeras nao persistidas entre turnos quebrando o prompt cache.
  - Higiene defensiva de ambiente e recusa de config por repositorio (`package/src/cc-child.ts:34-76`, `package/src/config.ts:1-6`, `src/index.ts:2046-2050`): bloqueia sobrescrita de variaveis de storage de sessao, ignora configuracoes de repositorio nao confiavel e aguarda evento `close` real do filho (`package/src/query-process.ts:6-36`).

**Separacao entre essencial e descartado:**

- **Essencial a adotar (clean-room):** modo servidor `nycode --mode acp` in-process diretamente sobre `AgentSessionRuntime` (complementar a `modes/rpc/rpc-mode.ts`), mapeamento explicito de permissoes/trust do `nycode` para ACP `requestPermission`, uso direto de `details.diff`/`details.patch` de `edit.ts`, mais um modulo compartilhado opt-in de ponte CLI/subprocesso com higiene de env, `flattenRootCombinators`, detector de cache-busting e caps de sessao/custo.
- **Descartado:** arquitetura de wrapper via subprocesso `pi --mode rpc` (`pi-acp`, `dist/index.js:131`), snapshot sincrono `readFileSync` em disco com race condition (`dist/index.js:1169-1269`), `spawnSync("npm", ["view", ...])` bloqueante em toda `newSession` (`dist/index.js:2142-2148,2949-2968`), dependencia de `@anthropic-ai/claude-agent-sdk` + `cc-session-io` e qualquer substituicao do OAuth nativo em `packages/ai/src/auth/oauth/anthropic.ts`.

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **0 tokens** adicionais no prompt do modelo em modo `--mode acp` (protocolo de transporte puro, identico ao `--mode rpc`). Na ponte CLI opcional, `flattenRootCombinators` adiciona ~15 a 30 tokens apenas nas tools afetadas e apenas quando o provedor alvo exige achatamento. |
| Latencia | Rodar `--mode acp` in-process elimina o salto extra de subprocesso e serializacao dupla do `pi-acp` (economia de ~150 a 400 ms no startup da sessao e ~0 ms de `npm view` bloqueante, respeitando `NYCODE_OFFLINE`). |
| Manutencao / LOC | ~1.100 a 1.500 LOC divididas entre `packages/coding-agent/src/modes/acp/` (5 arquivos < 400 LOC cada) e `packages/coding-agent/src/extensions/_shared/cli-bridge/` (3 arquivos < 250 LOC cada). Exige revisao de dependencia caso adote `@agentclientprotocol/sdk` (pinada com versao exata e lockfile auditado) ou implementacao minima tipada do JSON-RPC 2.0 ACP sem dependencia externa. |
| Seguranca | Mapeamento explicito e fail-closed de `core/permissions/gate.ts` e `projectTrust` para `requestPermission` ACP: projetos nao confiaveis nunca herdam `trusted` automaticamente (ao contrario de CLIs que forcavam trust); `input`/`editor` sem suporte cancelam fail-closed; zero trafego de rede automatico na abertura de sessao. Na ponte CLI opcional: recusa de config de repositorio, `shell: false`, sanitizacao de `env` e caps rigidos de duracao/custo por sessao (`maxSessionCostUsd`, `maxTurns`, `idleTimeoutMs`). |
| Licenca / clean-room | `pi-acp` e `pi-claude-bridge` sao `MIT`. Implementacao 100% clean-room sobre `AgentSessionRuntime`, `modes/rpc/` e `core/permissions/` do `nycode`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a criar e modificar no `nycode`

- `packages/coding-agent/src/cli/args.ts`: estender `Mode = "text" | "json" | "rpc" | "acp"` (`args.ts:11,98-112`) e registrar o despacho no entrypoint de modos (`packages/coding-agent/src/modes/index.ts`).
- `packages/coding-agent/src/modes/acp/protocol.ts`: tipos erasable TS do protocolo ACP (NDJSON JSON-RPC 2.0 sobre `stdin`/`stdout`, mantendo logs de diagnostico estritamente em `stderr`).
- `packages/coding-agent/src/modes/acp/session.ts`: adaptador in-process sobre `AgentSessionRuntime` traduzindo eventos do `nycode` para `session/update`:
  - `text_delta` / `thinking_delta` -> `agent_message_chunk` / `agent_thought_chunk`.
  - Maquina de estado monotonica de `tool_call` (`pending -> in_progress -> completed`).
  - Diff estruturado ACP extraido diretamente de `details.diff`/`details.patch` de `core/tools/edit.ts:194,211` (zero `readFileSync` sincrono extra).
  - Resolucao do turno somente em `agent_settled` apos emitir `usage_update`.
- `packages/coding-agent/src/modes/acp/permissions.ts`: ponte fail-closed entre `extension_ui_request` (`select`/`confirm`), `core/permissions/gate.ts` e `projectTrust` para `requestPermission` ACP (respeitando `--bypass`/`--safe` e nunca elevando trust silenciosamente).
- `packages/coding-agent/src/modes/acp/acp-mode.ts`: servidor principal (`initialize`, `newSession`, `loadSession`, `listSessions`, `deleteSession`, `prompt`, `cancel`, `setSessionMode`, `setSessionConfigOption`, erro `authRequired` sem trafego de rede de checagem de versao).
- `packages/coding-agent/src/extensions/_shared/cli-bridge/`:
  - `env.ts`: `sanitizeCliChildEnv()` (strip de variaveis de sessao pai, bloqueio de override de storage, politica user-only sem config de repositorio).
  - `schema-flatten.ts`: `flattenRootCombinators()` preservando restricoes de `anyOf`/`oneOf`/`allOf` na descricao.
  - `limits.ts`: controlador de limites por sessao/custo (`maxSessionCostUsd`, `maxWallMinutes`, `idleTimeoutMs`) + detector `CacheBustTracker` para alertar extensoes que injetam mensagens efemeras entre turnos.

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export type AcpToolCallState = "pending" | "in_progress" | "completed";

export type AcpPermissionBridgeOutcome =
  | { kind: "allowed"; optionId: string }
  | { kind: "denied"; reason: "user_rejected" | "unsupported_prompt_method" | "transport_closed" };

export interface CliBridgeLimits {
  readonly maxSessionCostUsd: number;
  readonly maxWallMinutes: number;
  readonly idleTimeoutMs: number;
  readonly allowProjectConfig: false;
}

export type CliBridgeGuardVerdict =
  | { kind: "continue" }
  | { kind: "stop"; reason: "cost_limit" | "wall_timeout" | "idle_timeout" };
```

### Testes unitarios e de integracao

- `packages/coding-agent/test/modes/acp-mode.test.ts`: usando cliente ACP mock sobre streams de memoria + faux provider, testa `initialize` -> `newSession` -> `prompt` -> `cancel`, monotonicidade de `tool_call`, emissao de diff estruturado via `edit.ts`, `agent_settled` apos `usage_update`, zero trafego de rede sob `NYCODE_OFFLINE=1` e mapeamento fail-closed de `requestPermission` e `projectTrust`.
- `packages/coding-agent/test/extensions/cli-bridge.test.ts`: testa `sanitizeCliChildEnv`, `flattenRootCombinators` em schemas `anyOf`/`oneOf`/`allOf`, corte deterministico por `maxSessionCostUsd`/`maxWallMinutes` e deteccao de mensagens efemeras no `CacheBustTracker`.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental e de protocolo (`packages/evals/evals/acp-mode.eval.ts`):**
   - Cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando execucao equivalente via `--mode rpc` (baseline) vs `--mode acp` (candidato, `runsPerVariant >= 5`) em tarefas de leitura, edicao multi-arquivo (verificando integridade dos diffs estruturados ACP) e comando sujeito a aprovacao de permissao (verificando bloqueio fail-closed em recusa e sucesso em aprovacao).
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Executar o braco `nycode` candidato contra `docs/bench/baseline-main` para confirmar zero impacto nos modos existentes (`text`/`json`/`rpc`/interativo), sem rerodar `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Paridade de protocolo:** 100% de conformidade nos testes de ciclo de vida ACP (`initialize`, `newSession`, `loadSession`, `prompt`, `cancel`, `requestPermission`, `usage_update`, diffs de `edit`), zero chamadas de rede sob `NYCODE_OFFLINE=1`, e paridade funcional entre `--mode rpc` e `--mode acp` na suite `acp-mode.eval.ts`.
- **Qualidade estatica:** `npm run check`, `./test.sh` e cobertura `>= 80%` no diff.

### Rollback (two-way door)

- `--mode acp` e estritamente aditivo (acionado somente quando o usuario/IDE passa explicitamente `--mode acp`) e `_shared/cli-bridge/` e um modulo utilitario opt-in sem ativacao automatica em provedores existentes. Remover o modo ou a opcao CLI reverte integralmente a mudanca sem impacto em `--mode text`, `--mode json`, `--mode rpc` ou na TUI.
