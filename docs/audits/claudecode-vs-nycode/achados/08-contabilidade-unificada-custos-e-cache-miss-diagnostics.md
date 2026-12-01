# Achado 08 — Contabilidade Unificada de Custos e Diagnóstico `prompt_cache` (`last_miss_cause`)

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; observabilidade local, correção de divergência de custos e payload de status line) |
| **Prioridade** | P1 |
| **Tamanho** | M |
| **Status** | Proposto (Onda 0 — PR 0.4) |

---

## 1. O que o Claude Code faz

Verificado na documentação oficial (`https://code.claude.com/docs/en/statusline`, `https://code.claude.com/docs/en/costs`, coletados em `2026-11-29`, `v2.1.332`) e no `CHANGELOG.md` (`v2.1.251`, `v2.1.260`, `v2.1.280`):

1. **Contabilidade unificada e contrato completo de `statusline`:**
   - `statusline.md`: o JSON enviado via stdin ao script de status line expõe `cost.{total_cost_usd, total_duration_ms, total_api_duration_ms, total_lines_added, total_lines_removed}` e `context_window.{total_input_tokens, total_output_tokens, context_window_size, current_usage, used_percentage, remaining_percentage}`, onde `total_output_tokens` e `total_cost_usd` acumulam o gasto total da sessão (consistente com `/cost` / `/usage`), e `permission_mode` reflete o modo real ativo.
2. **Diagnóstico estruturado de Prompt Cache (`prompt_cache` e `last_miss_cause`):**
   - `CHANGELOG.md` `v2.1.260` / `v2.1.280`, `costs.md` (`#prompt-cache-statistics`) e `statusline.md`: tanto `/usage` (`/cost`) quanto o campo `prompt_cache` da status line reportam:
     - `requests`, `hit_ratio`, `misses`, `expected_rebuilds` (distinguindo misses reais de reconstruções esperadas pós-compactação ou clearing), `warm` (booleano indicando se o cache ainda está dentro do TTL), `ttl` (`"5m"` / `"1h"`) e **`last_miss_cause`** (classificação legível como `ttl_expired_5m`, `ttl_expired_1h`, `model_changed`, `system_prompt_changed`, `tools_changed`, `thinking_changed`, `likely_server_side`).
   - `costs.md:51`: *"when Claude Code has itself just rewritten the conversation, by compaction or by clearing old tool results from context, it counts the same kind of miss as an expected rebuild instead."*

---

## 2. Como o `nycode` faz

Verificado diretamente em `origin/main` (`34ac275fc`):

1. **Divergência de 4 vias na contabilidade de custos e tokens:**
   - **Via 1 — `/session` (`core/agent-session.ts:4410-4462` e `core/usage-totals.ts:22-28,63-99`):** fonte mais completa — soma `entry.type === "usage"` (ex. `cache_warm`), `compaction.usage`, `branch_summary.usage`, `toolResult.usage` e `assistant.usage` sobre **todos** os entries da sessão (`getEntries()`).
   - **Via 2 — `status-line` (`extensions/status-line/index.ts:97-103,321-326,448-452,500-508`):**
     - `sessionCost()` (`:97-103`) percorre apenas `getBranch()` e soma **somente** `entry.message?.usage?.cost?.total`, omitindo `usage` (warming), `compaction`, `branch_summary`, `toolResult.usage` e ramos anteriores;
     - `contextWindowField()` (`:326`) envia `total_output_tokens: lastUsage?.output ?? 0` — **apenas os tokens de saída da última mensagem**, em vez do total acumulado da sessão;
     - `permissionMode` (`:128,448-452`) escuta apenas `PLAN_MODE_CHANNEL`, ficando travado em `"plan"` ou `"default"` (ignora `acceptEdits` e `bypassPermissions`);
     - `message_end` (`:500-508`) incrementa `costTotal` apenas para mensagens de assistente, sem captar entradas `usage` ou compactações.
   - **Via 3 — `/insights` (`extensions/claude-compat/commands/session/insights.ts:24-51`):**
     - Soma apenas `m.usage.input`, `m.usage.output` e `m.usage.cost.total` de `entry.type === "message"` no ramo ativo, **omitindo** `cacheRead`, `cacheWrite`, `compaction`, `branch_summary`, `usage` (warming) e `toolResult.usage`.
   - **Via 4 — Chamadas LLM auxiliares invisíveis na sessão (nunca chamam `SessionManager.appendUsage`, `core/session-manager.ts:1265`):**
     - `/btw` (`extensions/ui/btw.ts:79-103`): chama `ctx.modelRegistry.complete(...)` com o modelo principal e descarta `r.usage`.
     - Juiz de `/goal` (`extensions/goal/index.ts:326-343`): soma apenas `active.evaluatorTokens` em memória (`:342`) para o indicador do `/goal`, sem persistir `usage` na sessão (`SessionManager.appendUsage`).
     - `session-title` (`extensions/session-title/index.ts:140-154`): chama `completeText(model, ...)` no modelo principal e descarta `usage`.
2. **Diagnóstico parcial de prompt cache sem `last_miss_cause` nem bloco `prompt_cache`:**
   - `packages/coding-agent/src/core/cache-stats.ts:14-174` já possui base sólida (`detectMiss`, `computeCacheWaste`, `collectCacheMisses`), rastreando `missedTokens`, `missedCost`, `idleMs`, `modelChanged` e resetando em `compaction`/`branch_summary`.
   - Porém **não calcula** `requests`, `hit_ratio`, `expected_rebuilds`, `warm`, `ttl` (5m vs 1h) nem classifica `last_miss_cause` (`ttl_expired_5m`, `ttl_expired_1h`, `model_changed`, `system_prompt_changed`, `tools_changed`, `likely_server_side`), e **não é exposto** no payload JSON da `status-line` nem em seção estruturada de `/session`.

---

## 3. Diferença concreta

| Métrica / Superfície | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| Custo exibido entre `/session`, `status-line` e `/insights` | Fonte única consistente | 3 cálculos divergentes (`agent-session.ts:4418` vs `status-line/index.ts:97` vs `insights.ts:29-38`) |
| Custo de `/btw`, juiz `/goal` e `session-title` | Contabilizado na sessão | Descartado em `ui/btw.ts:94`, `goal/index.ts:342` e `session-title/index.ts:140` |
| `status-line`: `context_window.total_output_tokens` | Acumulado da sessão | `status-line/index.ts:326` envia só `lastUsage?.output` |
| `status-line`: `permission_mode` | Modo efetivo real | `status-line/index.ts:448-452` só emite `"plan"` ou `"default"` |
| Bloco `prompt_cache` (`hit_ratio`, `misses`, `warm`, `ttl`, `last_miss_cause`) | Exposto em `/usage` e `statusline` (`2.1.260`) | `core/cache-stats.ts` só devolve `{missedTokens, missedCost, missCount}`, ausente da `status-line` |

---

## 4. Benefício

1. **Verdade única de custo em todo o harness:** `/session`, `status-line`, `/insights` e a futura trava `--max-budget-usd` (Achado 09) passam a concordar até o último centavo, incluindo chamadas auxiliares (`/btw`, juiz `/goal`, `session-title`, compactação e `cache_warm`).
2. **Visibilidade imediata de regressões de cache:** expor `prompt_cache` (`hit_ratio`, `misses`, `expected_rebuilds`, `warm`, `ttl`, `last_miss_cause`) no `/session` e no JSON da `status-line` permite identificar na hora se um miss ocorreu por expiração de TTL, troca de modelo, mudança de system prompt/tools ou lado do servidor.
3. **Paridade real do contrato JSON da `status-line`:** corrige `total_output_tokens` e `permission_mode` para scripts customizados (inclusive `calm-statusline.mjs` e `claude-hud`).

---

## 5. Custo

- **Tokens por turno:** `0` (altera apenas contabilidade local em `SessionManager`, `/session`, `/insights` e payload stdin da `status-line`).
- **Latência:** `< 1 ms` (leitura linear de entradas da sessão já em memória; reuso de acumulador incremental na `status-line`).
- **Manutenção:** reduz duplicação — elimina 2 implementações paralelas de soma de custo/tokens em favor de um único agregador em `core/usage-totals.ts`.

---

## 6. Riscos

- **Exposição de `appendUsage` na `ExtensionAPI`:** hoje `ctx.sessionManager` entregue a extensões é `ReadonlySessionManager` (sem `appendUsage`). Em vez de cast inseguro como `ui/btw.ts:74`, expor `nycode.recordUsage(kind, provider, model, usage, note?)` (ou `ctx.recordUsage`) na `ExtensionAPI` garante tipagem segura e dispara atualização da `status-line` (e do orçamento no Achado 09) de forma uniforme.
- **Compatibilidade de `SessionEntry` no JSONL:** `SessionManager.appendUsage` (`core/session-manager.ts:1265`) já existe e grava `{ type: "usage", kind, provider, model, usage, note }`. Usar `kind: "btw" | "goal_evaluator" | "session_title"` não altera o schema de `SessionEntry` e já é somado automaticamente por `getSessionStats()` (`agent-session.ts:4419`) e `getUsageCostBreakdown()` (`usage-totals.ts:72-74`)!
- **Detecção de `system_prompt_changed` e `tools_changed` em `cache-stats.ts`:** para classificar causas sem inflar o arquivo JSONL da sessão, registrar apenas hashes curtos (ou diffs leves em memória por `sessionId`, com fallback em `entries` para `model_changed`, `ttl_expired_5m`, `ttl_expired_1h` e `likely_server_side` após retomada).

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código é portável. O contrato observável de campos da status line (`prompt_cache`, `total_output_tokens`, `permission_mode`) vem exclusivamente da documentação pública (`statusline.md`, `costs.md`) e é implementado clean-room sobre os módulos existentes do `nycode` (`core/usage-totals.ts`, `core/cache-stats.ts`, `core/session-manager.ts`).

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/core/usage-totals.ts` (adicionar `aggregateSessionUsage(entries: SessionEntry[]): UsageTotals` como fonte única de verdade).
2. `packages/coding-agent/src/core/cache-stats.ts` (estender para `PromptCacheDiagnostics`: `requests`, `hit_ratio`, `misses`, `expected_rebuilds`, `warm`, `ttl`, `last_miss_cause`, `missed_tokens`, `missed_cost_usd`).
3. `packages/coding-agent/src/core/extensions/types.ts` e `core/extensions/runner.ts` (expor `recordUsage(kind, provider, model, usage, note?)` em `ExtensionAPI`, delegando para `sessionManager.appendUsage` e emitindo evento interno de atualização de uso).
4. `packages/coding-agent/src/extensions/ui/btw.ts`, `extensions/goal/index.ts`, `extensions/session-title/index.ts` (chamar `nycode.recordUsage(...)` após cada chamada LLM auxiliar).
5. `packages/coding-agent/src/extensions/status-line/index.ts` (usar `aggregateSessionUsage`, acumular `total_output_tokens`, ler `permission_mode` real do controlador de modos/`isBypassOn()`, incluir bloco `prompt_cache`).
6. `packages/coding-agent/src/extensions/claude-compat/commands/session/insights.ts` (usar `aggregateSessionUsage` e exibir `cacheRead`, `cacheWrite`, `output`, `input` e custo unificado).
7. `packages/coding-agent/src/core/agent-session.ts` e exibição de `/session` (incluir resumo `prompt_cache` com `hit_ratio`, `misses`, `warm`, `ttl` e `last_miss_cause`).
8. Testes em `packages/coding-agent/test/`.

### Contrato técnico

1. **Agregador único (`core/usage-totals.ts`):**
   - `aggregateSessionUsage(entries: readonly SessionEntry[]): UsageTotals`: soma `entry.type === "usage"`, `compaction.usage`, `branch_summary.usage`, `message(toolResult).usage` e `message(assistant).usage`.
   - `getSessionStats()` (`agent-session.ts:4410`), `status-line/index.ts` e `insights.ts` devem todos consumir `aggregateSessionUsage(ctx.sessionManager.getEntries())`.
2. **Registro de chamadas auxiliares (`ExtensionAPI.recordUsage`):**
   - Assinatura em `ExtensionAPI`: `recordUsage(kind: string, provider: string, model: string, usage: Usage, note?: string): void`.
   - Chamadores:
     - `extensions/ui/btw.ts:94-103`: `if (r.usage) nycode.recordUsage("btw", model.provider, model.id, r.usage)`.
     - `extensions/goal/index.ts:342`: `if (usage) nycode.recordUsage("goal_evaluator", model.provider, model.id, usage)`.
     - `extensions/session-title/index.ts:140-149`: estender `completeText` se necessário para sempre retornar `usage` (já retorna em `model-complete.ts`) e chamar `nycode.recordUsage("session_title", model.provider, model.id, usage)`.
3. **Diagnóstico `prompt_cache` (`core/cache-stats.ts`):**
   - Tipo exportado:

     ```ts
     export type CacheMissCause =
        | "ttl_expired_5m"
        | "ttl_expired_1h"
        | "model_changed"
        | "system_prompt_changed"
        | "tools_changed"
        | "likely_server_side";

     export interface PromptCacheStats {
        requests: number;
        hit_ratio: number;
        misses: number;
        expected_rebuilds: number;
        warm: boolean;
        ttl: "5m" | "1h";
        last_miss_cause: CacheMissCause | null;
        missed_tokens: number;
        missed_cost_usd: number;
     }
     ```

   - Regras determinísticas de classificação:
     - `ttl`: `"1h"` se o último `assistant` reportou `cacheWrite1h > 0` ou `prefix-cache-1h` estiver ativo para a sessão; caso contrário `"5m"`.
     - `ttlMs = ttl === "1h" ? 3_600_000 : 300_000`.
     - `warm`: `prev !== undefined && (now - prev.timestamp) < ttlMs`.
     - `expected_rebuilds`: incrementado quando há `compaction` ou `branch_summary` seguido por nova requisição (não contado como `misses`).
     - `hit_ratio`: `totalCacheRead / (totalInput + totalCacheRead + totalCacheWrite)` sobre requisições elegíveis (`0` se nenhuma requisição).
     - `last_miss_cause`: quando um miss acima de `NOISE_FLOOR_TOKENS` ocorre, prioriza:
       1. `modelChanged` -> `"model_changed"`;
       2. `idleMs >= ttlMs` -> `ttl === "1h" ? "ttl_expired_1h" : "ttl_expired_5m"`;
       3. mudança de hash de `system` registrada entre turnos -> `"system_prompt_changed"`;
       4. mudança de hash de `tools` registrada entre turnos -> `"tools_changed"`;
       5. caso contrário -> `"likely_server_side"`.
4. **Correções em `extensions/status-line/index.ts`:**
   - Substituir `sessionCost()` e o acumulador ad-hoc `costTotal` por `aggregateSessionUsage(ctx.sessionManager.getEntries())` (recalculado/atualizado em `message_end`, `session_start`, `session_compact`, `session_tree` e evento de `recordUsage`).
   - Em `contextWindowField()` (`:326`): `total_output_tokens: totals.output` (acumulado da sessão inteira; manter `current_usage.output_tokens` como o valor da última mensagem).
   - Corrigir `permission_mode`: ler estado real do controlador de modos (`Symbol.for("nycode.permission-modes")`) + `isBypassOn()` + `PLAN_MODE_CHANNEL`, emitindo `"plan" | "bypassPermissions" | "acceptEdits" | "default"`.
   - Incluir `payload.prompt_cache = computePromptCacheStats(...)` em `buildPayload(ctx)`.

### Passos ordenados

1. Extrair `aggregateSessionUsage` em `core/usage-totals.ts` e migrar `agent-session.ts` para usá-lo.
2. Implementar `computePromptCacheStats` e classificação de `last_miss_cause` em `core/cache-stats.ts`, integrando rastreamento leve de hash de `system`/`tools` no `AgentSession`.
3. Adicionar `recordUsage` em `ExtensionAPI` (`core/extensions/types.ts` + `runner.ts`) e conectar em `ui/btw.ts`, `goal/index.ts` e `session-title/index.ts`.
4. Atualizar `extensions/status-line/index.ts`, `extensions/claude-compat/commands/session/insights.ts` e a saída do comando `/session`.
5. Escrever testes unitários e de integração verificando paridade exata de números entre todas as superfícies.

### Testes unitários e de integração

1. **Paridade de contabilidade:** criar sessão com 2 turnos de assistente + 1 `compaction` + 1 `cache_warm` + 1 `/btw` + 1 `goal_evaluator` + 1 `session_title`. Asserção: `getSessionStats().cost`, `status-line` `cost.total_cost_usd` e `/insights` exibem exatamente o mesmo custo total e tokens (incluindo `cacheRead`/`cacheWrite`).
2. **`status-line` payload:** após 2 turnos de assistente (output 100 e 250 tokens), `context_window.total_output_tokens === 350` enquanto `current_usage.output_tokens === 250`; `permission_mode` reflete `default`, `acceptEdits`, `bypassPermissions` e `plan`.
3. **`cache-stats` (`computePromptCacheStats`):** testar cada causa de miss (`model_changed`, `ttl_expired_5m`, `ttl_expired_1h`, `system_prompt_changed`, `tools_changed`, `likely_server_side`), `expected_rebuilds` após compactação, cálculo de `hit_ratio` e transição `warm: true -> false` ao avançar o relógio.
4. **Integração `recordUsage`:** verificar com mocks de `modelRegistry` que `/btw`, avaliador do `/goal` e `session-title` gravam entries `type: "usage"` no `SessionManager` com o `kind` correto.

### Plano de eval

**N/A — Achado Classe A.** Nenhuma modificação em prompts, tool schemas, outputs de tools ou loop agêntico (`0` tokens/turno). Verificação determinística por testes unitários/integração e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- `/session`, `status-line` (`cost.total_cost_usd` e `context_window.total_output_tokens`) e `/insights` reportam valores idênticos usando `aggregateSessionUsage`.
- `/btw`, avaliador de `/goal` e `session-title` registram seu uso via `appendUsage` (`type: "usage"`).
- `status-line` emite `permission_mode` real e o objeto `prompt_cache` completo (`requests`, `hit_ratio`, `misses`, `expected_rebuilds`, `warm`, `ttl`, `last_miss_cause`); `/session` exibe o diagnóstico de cache.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) verdes.

---

## 10. Rollback

Reversão limpa por `git revert <commit>` no PR 0.4. Entries `type: "usage"` gravadas anteriormente permanecem válidas e legíveis por versões anteriores do `SessionManager`.
