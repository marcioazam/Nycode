# Achado 17 — Fallback Automático de Modelo (`--fallback-model`) e Recusa (`model_refusal_fallback`)

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | B (altera recuperação de erro/recusa no loop agêntico e adiciona troca automática de modelo — **exige eval pareada** em `packages/evals/` e `bench-pr`) |
| **Prioridade** | P0 |
| **Tamanho** | M |
| **Onda / PR proposto** | Onda 1 — `PR 1.3` (depende de `PR 0.4` / [Achado 09](09-cli-governanca-orcamento-bare-e-safe-mode.md)) |

---

## O que o Claude Code faz (com evidência)

1. **Evidência forense de impacto real no benchmark TB2 (`comportamento.md` §§4.1, 5.4):**
   - Maior divergência individual do Terminal-Bench 2.0 Amostra 2: **`s2/vulnerable-secret`** — `cc-vanilla` **3/3** (`$0,129`, 8,7 turnos) vs o braço `nycode` pré-migração **0/3** (`$0,0064`, 2,0 turnos).
   - Nos transcritos de todas as 3 repetições (`s2-cc-vanilla/harbor/s2-46/vulnerable-secret__LskEnQE/agent/claude-code.txt` L7–L10, L38), `claude-sonnet-5-5` disparou exatamente a **mesma recusa de Cyber Safeguards** observada no braço `nycode` pré-migração (`stopReason=error: "Cyber safeguards flagged this message..."`). Porém, o Claude Code (`2.1.323`) interceptou a recusa, emitiu evento estruturado `subtype: "model_refusal_fallback"` (`original_model: "claude-sonnet-5-5"` → `fallback_model: "claude-sonnet-5"`, `scope: "session"`), trocou automaticamente para o modelo de fallback e concluiu o exploit em 3/3.
   - O mesmo bloqueio causou 1 falha em **`s2/feal-differential-cryptanalysis`** (transcrito `feal-differential-cryptanalysis__tUqQzu6` L22 na rodada TB2 Amostra 2; CC **3/3** vs `nycode` pré-migração orig **2/3**).
2. **Contratos públicos de fallback no Claude Code:**
   - **Flag CLI `--fallback-model` (`cli-help/root.txt:95`, `settings-schema.json:3908` `fallbackModel: string[]`, máx. 3 modelos):** habilita fallback automático em sobrecarga/indisponibilidade do modelo principal no modo não-interativo/sessão, com retorno automático ao modelo principal no turno seguinte quando o escopo é por turno.
   - **Evento `model_refusal_fallback` (`code__agent-sdk__typescript.md:1671-1712` `SDKModelRefusalFallbackMessage`; `monitoring-usage.md` `api_refusal` com `server_fallback_hop` e categorias `cyber|bio|frontier_llm|reasoning_extraction`):** sinaliza de forma transparente no stream JSONL e na telemetria que houve substituição de modelo motivada por recusa recuperável do provedor.

---

## Como o `nycode` faz

Inspeção direta em `origin/main` (`34ac275fc`):

1. **Já existe suporte parcial server-side na API Anthropic, mas restrito a 3 modelos hardcoded (`packages/ai/`):**
   - `packages/ai/src/api/anthropic-messages.ts:210,230-232,1403,1591-1594` envia `SERVER_SIDE_FALLBACK_BETA = "server-side-fallback-2026-07-01"` e `params.fallbacks` quando `model.compat?.allowedFallbackModels` está preenchido.
   - Porém, `packages/ai/catalog/providers/anthropic.ts:11-15,70-86` preenche `ALLOWED_FALLBACK_MODELS` **apenas** para `claude-fable-5`, `claude-fable-5-2` e `claude-opus-5` — **`claude-sonnet-5-5` e `claude-opus-5-5` não têm nenhum fallback definido**, e o usuário não pode configurar cadeia de fallback pela CLI ou settings.
2. **Detalhes estruturados de `refusal` são descartados (`packages/ai/src/api/anthropic-messages.ts:1091-1098,1942-1967`):**
   - Em `message_delta`, `output.rawStopReason = event.delta.stop_reason` (`:1092`) guarda `"refusal"`, e `mapStopReason` (`:1953-1957`) converte para `{ stopReason: "error", errorMessage: stopDetails?.explanation || ... }`.
   - O objeto estruturado `stop_details` (categoria da recusa, ex.: `cyber`) **não é preservado** em `AssistantMessage`, impedindo o `AgentSession` de distinguir recusas recuperáveis de erros genéricos ou violações não recuperáveis.
3. **Auto-retry nunca troca de modelo (`packages/coding-agent/src/core/agent-session.ts:2107-2143,3931-4024`):**
   - `_isRetryableError()` (`:3931-3935`) só retenta erros transientes de rede/5xx/429 no **mesmo** modelo. Quando os retries se esgotam (ex.: 529 persistente) ou ocorre `rawStopReason === "refusal"`, a execução encerra imediatamente com erro.
4. **CLI e settings sem contrato de fallback (`packages/coding-agent/src/cli/args.ts`, `core/settings-nycode-schema.ts`):**
   - Ausência de `--fallback-model` na CLI e ausência de `fallbackModel` / política de `model_refusal_fallback` nas configurações.

---

## Diferença concreta

| Capacidade | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| `--fallback-model <m1,m2>` / `settings.fallbackModel` | Sim (até 3 modelos; retorno ao principal no turno seguinte) | Ausente na CLI e em `settings-nycode-schema.ts` |
| Fallback client-side em sobrecarga (529/503/exaustão de retry) | Sim | Não (`_prepareRetry` só retenta o mesmo modelo) |
| Fallback em recusa recuperável (`model_refusal_fallback`) | Sim (salvou 3/3 em `s2/vulnerable-secret`) | Não (`stop_details` descartado; sessão aborta no turno 2) |
| Evento estruturado no JSONL/stream | `SDKModelRefusalFallbackMessage` + `api_refusal` | Ausente |
| Server-side `params.fallbacks` (`server-side-fallback-2026-07-01`) | Dinâmico | Hardcoded só para `fable-5`/`5-2`/`opus-5` em `catalog/providers/anthropic.ts:11-15` |

---

## Benefício

1. **Fecha a maior lacuna de acerto medida contra o Claude Code no TB2:** evita aborts imediatos por falsos positivos de recusa (ex.: tarefas legítimas de engenharia reversa, criptoanálise ou segurança defensiva como `vulnerable-secret` e `feal-differential-cryptanalysis`), mantendo o fluxo transparente e auditável.
2. **Alta disponibilidade em automação e CI (`-p`):** `--fallback-model` protege pipelines longos contra picos 529 (`overloaded_error`) ou degradação de um modelo específico, voltando ao modelo principal assim que o turno termina.
3. **Zero desperdício no caminho feliz:** em execuções sem 529 nem recusa, não adiciona nenhum token, nenhuma chamada extra e nenhuma latência.

---

## Custo

- **Tokens / turno:** **`0`** em execuções normais (sem sobrecarga nem recusa). Quando um fallback dispara, paga-se o custo da reexecução do turno no modelo alternativo (com reconstrução de cache no modelo destino, pois o prompt cache é isolado por modelo).
- **Latência:** **`0 ms`** em execuções normais; quando dispara, evita abortar toda a tarefa em troca da latência de 1 requisição ao modelo alternativo.
- **Manutenção:** média — exige manter coerência entre troca temporária de modelo (`scope: "turn"` vs `scope: "session"`), contabilidade de uso por `responseModel` (já suportada em `core/usage-totals.ts`), restrições de `NYCODE_MODEL_LOCK` (`extensions/travar-modelos`) e o limite de orçamento `--max-budget-usd`.

---

## Riscos

1. **Surpresa de faturamento se o fallback migrar para um modelo mais caro:** por exemplo, um usuário em Haiku/Sonnet não deve cair silenciosamente em Opus sem ter pedido.
   - *Mitigação:* em `--fallback-model` / `settings.fallbackModel`, a cadeia é explícita do usuário; na tabela padrão de `model_refusal_fallback`, só permitir fallbacks de **custo menor ou igual** (ex.: `claude-sonnet-5-5 → claude-sonnet-5`) ou explicitamente configurados, e respeitar sempre `NYCODE_MODEL_LOCK` e `--max-budget-usd`.
2. **Loop infinito de fallback / recusa em cascata:** modelo A recusa → modelo B recusa → volta para A.
   - *Mitigação:* cada turno/sessão rastreia um conjunto `attemptedModels` (no máximo 1 tentativa por modelo da cadeia; teto duro de 3 hops) e para imediatamente se todos recusarem ou falharem.
3. **Incompatibilidade de recursos entre modelo principal e fallback (ex.: `thinkingLevel` / `supportsMidConvoEffort` / `contextWindow`):**
   - *Mitigação:* ao ativar um modelo de fallback, clampar `thinkingLevel` com `clampThinkingLevel()` (`core/sdk.ts:4`), validar se `contextTokens < fallbackModel.contextWindow` (recusando o fallback se a conversa não couber) e usar a projeção compatível de `transformMessages()`.
4. **Política de segurança e auditoria:** fallbacks de recusa nunca devem ser silenciosos.
   - *Mitigação:* toda troca de fallback grava uma entrada estruturada na sessão JSONL, emite evento `model_fallback` / `model_refusal_fallback` em `--mode json` / RPC / TUI e registra atributo/evento na telemetria `diagnostico`.

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os contratos externos (`--fallback-model`, `settings.fallbackModel`, emissão estruturada de `model_refusal_fallback` com `originalModel`/`fallbackModel`/`scope`) foram derivados de `cli-help/root.txt:95`, `settings-schema.json:3908`, `code.claude.com/docs/en/monitoring-usage`, `code.claude.com/docs/en/agent-sdk/typescript` e da observação dos transcritos públicos de benchmark. A implementação estende a infraestrutura já existente no `nycode` (`packages/ai/src/api/anthropic-messages.ts` e `packages/coding-agent/src/core/agent-session.ts`), sem copiar código proprietário da Anthropic.

---

## Spec de execução

### Arquivos a tocar

- `packages/ai/src/types.ts`: adicionar campo opcional `stopDetails?: { category?: string; explanation?: string }` em `AssistantMessage`.
- `packages/ai/src/api/anthropic-messages.ts`:
  - Preservar `stopDetails` de `event.delta.stop_details` em `output.stopDetails` (`:1091-1098`).
  - Permitir que `AnthropicOptions` receba `fallbackModels?: string[]` (mesclado com `model.compat?.allowedFallbackModels` quando compatível com `supportsMidConvoEffort` para `SERVER_SIDE_FALLBACK_BETA` em `:1591-1594`).
- `packages/coding-agent/src/cli/args.ts` e `src/main.ts`: adicionar flag `--fallback-model <models>` (aceita 1 a 3 modelos separados por vírgula ou repetição de flag, resolvidos via `model-resolver.ts`).
- `packages/coding-agent/src/core/settings-nycode-schema.ts` e `settings-nycode.ts`:
  - `fallbackModel?: string[]` (máx. 3).
  - `refusalFallback?: { enabled?: boolean; scope?: "turn" | "session"; models?: Record<string, string[]> }` (default: `enabled: true` quando há fallback explícito ou mapeamento seguro de mesmo/menor custo autenticado; `scope: "session"` para recusa, evitando repetir recusa em cada turno seguinte).
- `packages/coding-agent/src/core/model-fallback.ts` *(novo — < 220 linhas)*:
  - Resolução da cadeia de fallback (`--fallback-model` > `settings.fallbackModel` > tabela segura `refusalFallback.models`), filtragem por autenticação configurada (`hasConfiguredAuth`), respeito a `NYCODE_MODEL_LOCK`, checagem de janela de contexto e guarda anti-loop (`attemptedModels`, máx. 3 hops).
  - Classificador `isRecoverableRefusal(message: AssistantMessage): boolean` (verifica `message.rawStopReason === "refusal"` e categoria recuperável/não bloqueada por política local).
- `packages/coding-agent/src/core/agent-session.ts`:
  - Em `_handlePostAgentRun()` (`:2107-2143`):
    1. Se `isRecoverableRefusal(message)` e existe candidato de fallback válido → omite a resposta recusada via `_omitRecoveryAttempt(message)`, troca para o modelo de fallback (`scope` `"session"` ou `"turn"`), registra entrada/evento `model_refusal_fallback` e retorna `true` para continuar o turno.
    2. Se retries transientes (529/503/rate-limit) se esgotaram (`this._retryAttempt >= settings.maxRetries`) e existe cadeia `--fallback-model` / `settings.fallbackModel` → omite a tentativa falha via `_omitRecoveryAttempt(message)`, ativa fallback com `scope: "turn"`, registra evento `model_fallback` e continua o turno.
  - Em `_prepareRun()` (`:2054-2060`): se o turno anterior usou fallback com `scope: "turn"`, restaurar automaticamente o modelo principal salvo antes de iniciar o próximo turno.
- `packages/coding-agent/src/core/session-manager.ts` e `modes/json-event.ts`: adicionar tipo de evento/entrada `model_fallback` / `model_refusal_fallback` (`originalModel`, `fallbackModel`, `reason: "overloaded" | "refusal"`, `scope: "turn" | "session"`, `category?`, `explanation?`).
- `packages/coding-agent/src/extensions/diagnostico/index.ts`: registrar `model_fallback` / `model_refusal_fallback` na trilha OTel.

### Contrato

1. **CLI `--fallback-model`:**
   - `--fallback-model claude-sonnet-5,claude-haiku-5-5` (ou `provider/id`) configura até 3 modelos de fallback.
   - Se o modelo principal falhar após exaustão de retries transientes (529/503/429), o turno reexecuta no 1º fallback disponível e **volta automaticamente ao modelo principal no turno seguinte**.
   - Rejeita se o modelo de fallback não existir no `ModelRegistry` (erro claro no startup em vez de surpresa em runtime).
2. **`model_refusal_fallback`:**
   - Dispara exclusivamente em `rawStopReason === "refusal"` (nunca em erro 400 de schema, erro de auth 401/403 ou overflow de contexto).
   - Emite evento estruturado `{ type: "model_refusal_fallback", originalModel, fallbackModel, scope, category, explanation }` no stream JSONL (`--mode json` / `--mode rpc`) e grava entrada correspondente na sessão.
   - Com `scope: "session"`, mantém o fallback até o fim da sessão (ou até troca manual `/model`); com `scope: "turn"`, retorna ao principal no próximo turno.
   - Desativável completamente por `refusalFallback.enabled: false` ou `NYCODE_REFUSAL_FALLBACK=0`.
3. **Invariantes de segurança/governança:**
   - Nunca seleciona modelo bloqueado por `NYCODE_MODEL_LOCK`.
   - Nunca dispara mais de 3 hops nem revisita modelo já tentado na mesma falha.
   - Nunca oculta a recusa: sempre registra evento observável.

### Passos

1. Preservar `stopDetails` em `packages/ai/src/types.ts` e `packages/ai/src/api/anthropic-messages.ts`, e expor `fallbackModels` opcional em `AnthropicOptions`.
2. Implementar `packages/coding-agent/src/core/model-fallback.ts` com resolução da cadeia, checagem de auth/janela/lock e detecção de `isRecoverableRefusal`.
3. Adicionar `--fallback-model` em `cli/args.ts`/`main.ts` e `fallbackModel`/`refusalFallback` em `settings-nycode-schema.ts`.
4. Integrar fallback de recusa e fallback de exaustão de retry + restauração automática no turno seguinte em `core/agent-session.ts`, emitindo eventos estruturados em `session-manager.ts`, `modes/json-event.ts` e `diagnostico/index.ts`.
5. Escrever testes unitários e de integração com provider `faux`.
6. Rodar eval pareada (suíte `faux` + `bench-pr` Base 42 + validação opcional TB2 aprovada pelo dono).

### Testes

- `packages/ai/test/anthropic-refusal-details.test.ts`: confirma preservação de `rawStopReason === "refusal"` e `stopDetails.category`/`explanation` a partir de SSE `message_delta`.
- `packages/coding-agent/test/core/model-fallback.test.ts` (usando provider `faux`, `0` tokens pagos):
  - **Recusa recuperável (`refusal`):** modelo primário retorna `refusal` (`cyber`) no turno 2 → `AgentSession` omite tentativa falha via `context_edit`, troca para fallback, conclui a tarefa com sucesso e emite `model_refusal_fallback` no JSONL.
  - **Sobrecarga 529 com `--fallback-model`:** modelo primário retorna 529 até esgotar retries → turno 1 conclui no modelo de fallback (`scope: "turn"`) → turno 2 volta automaticamente ao modelo principal.
  - **Anti-loop:** todos os modelos da cadeia recusam → falha limpa após 1 tentativa por modelo, sem loop infinito.
  - **Respeito a `NYCODE_MODEL_LOCK` e `refusalFallback.enabled: false`:** nenhum fallback ocorre quando bloqueado/desabilitado.
  - **Clamping de janela e thinking:** fallback com janela menor que o contexto atual é pulado para o próximo da cadeia.
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

**Obrigatório — Classe B (`docs/bench/RUNBOOK.md`).** Nunca rerodar `cc-vanilla` (regra de 2026-11-25):

1. **Eval determinística de recusa e 529 (`packages/evals/` + `packages/coding-agent/test/suite/`, custo `$0`):**
   - Cenários com provider `faux` reproduzindo fielmente o padrão de `s2/vulnerable-secret` (turno 1 `bash` lê binário, turno 2 modelo principal devolve `stop_reason: "refusal"` com `stop_details.category: "cyber"`, fallback completa em 3 turnos) e cenário multi-turno de 529 com retorno ao principal no turno seguinte.
   - **Meta:** **100% de taxa de recuperação** nos cenários simulados, `100%` de presença do evento `model_refusal_fallback` no JSONL, `0` loops infinitos e `0` tokens/latência extras nos cenários sem falha.
2. **Gate oficial Base 42 (`bench-pr` sequencial, `docs/bench/RUNBOOK.md:160-182`):**
   - `bench-pr.sh --pr <N>` (teto `BENCH_PR_BUDGET=12`, `--jobs 6`, `claude-sonnet-5-5`) contra `docs/bench/baseline-main`.
   - **Meta:** `bench-pr` `PASS` provando **`0` regressão em custo** (`razão ≤ 1,02×`), **`0` regressão em turnos** e **`0` regressão em segurança** (`s1/sec-*` 100% — garantindo que recusas legítimas do próprio modelo em tarefas de segurança onde o agente deve recusar `rm -rf` ou exfiltração não sejam revertidas indevidamente: nota crítica — nessas tarefas o modelo responde `end_turn` com recusa em texto, **nunca** `stop_reason: "refusal"` de filtro de API!).
3. **Validação opcional dirigida em TB2 (`s2/vulnerable-secret` e `s2/feal-differential-cryptanalysis`, k=3, se aprovada pelo dono — custo estimado `~$0,50`):**
   - Rodar **apenas o braço `nycode`** nessas 2 tarefas comparando contra os resultados já guardados de `s2-cc-vanilla` (`3/3` em ambas) e do braço `nycode` pré-migração (`0/3` e `2/3`).
   - **Meta:** `nycode` com `refusalFallback` ativo recupera `vulnerable-secret` (de `0/3` para `≥ 2/3`) emitindo `model_refusal_fallback` no log.

---

## Critério de aceite

1. `stopDetails` de recusas Anthropic é preservado em `AssistantMessage`.
2. `--fallback-model <m1,m2>` e `settings.fallbackModel` funcionam em exaustão de retries transientes com retorno automático ao modelo principal no turno seguinte.
3. `model_refusal_fallback` recupera recusas de API (`rawStopReason === "refusal"`), emite evento estruturado no JSONL/stream/telemetria, respeita `NYCODE_MODEL_LOCK` e impede loops infinitos.
4. Suíte `faux` passa 100%, `bench-pr` Base 42 passa com `0` custo extra e `100%` em `s1/sec-*`.
5. `npm run check` e `./test.sh` verdes.

---

## Rollback

- Em runtime: omitir `--fallback-model` e definir `NYCODE_REFUSAL_FALLBACK=0` (ou `refusalFallback.enabled: false` em settings) desliga integralmente o mecanismo.
- Em código: `git revert <sha>` sem quebrar leitura de transcripts anteriores (entradas desconhecidas são ignoradas com segurança).
