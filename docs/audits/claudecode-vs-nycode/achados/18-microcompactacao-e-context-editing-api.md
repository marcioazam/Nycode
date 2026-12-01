# Achado 18 — Microcompactação Client-Side (`ContextEditEntry`) e Context Editing API (`context_management`)

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | B (modifica contexto enviado ao modelo e parâmetros de requisição à API Anthropic — **exige eval pareada obrigatória** em sessões curtas e longas de 15–50 turnos) |
| **Prioridade** | P0 |
| **Tamanho** | G |
| **Onda / PR proposto** | Onda 3 — `PR 3.1` (depende de `PR 1.1` e `PR 1.4`; idealmente integrado junto com [Achado 21](21-idle-compaction-downshift-e-resiliencia-compactacao.md)) |

---

## O que o Claude Code faz (com evidência)

A documentação da Platform API (`https://platform.claude.com/docs/en/build-with-claude/context-editing`, `https://platform.claude.com/docs/en/build-with-claude/compaction`) e do Claude Code (`https://code.claude.com/docs/en/llm-gateway-protocol` L221, `https://code.claude.com/docs/en/costs` L51) confirma o uso em produção de limpeza incremental de contexto ("microcompactação") e Context Editing server-side:

1. **Envio de `context_management` no corpo das requisições à API (`llm-gateway-protocol.md` L221):**
   - *"Context management beta header pairs with the `context_management` body field... On v2.1.304 or later, Claude Code retries on its own without the pair"* — garantindo degradação limpa atrás de gateways/proxies corporativos que não aceitam o beta.
2. **Limpeza incremental de tool results antigos contabilizada como rebuild esperado (`costs.md` L51):**
   - *"when Claude Code has itself just rewritten the conversation, by compaction or by clearing old tool results from context, it counts the same kind of miss as an expected rebuild instead."*
3. **Estratégias oficiais da Platform API Anthropic:**
   - **Context Editing (`context-management-2025-06-27`):**
     - `clear_tool_uses_20250919`: remove `tool_result` antigos substituindo-os por marcador enxuto, controlado por `trigger` (limiar em `input_tokens`), `keep` (últimos N `tool_uses` preservados), `clear_at_least` (volume mínimo em tokens a liberar por disparo — **essencial para amortizar a invalidação de prompt cache**), `exclude_tools` e `clear_tool_inputs`.
     - `clear_thinking_20251015`: poda blocos de thinking antigos preservando os turnos recentes.
   - **Server-side Compaction:**
     - `compact-2026-01-12` (`compact_20260112`, limiar padrão `150.000` tokens de entrada).
     - `compact-2026-09-04` (compactação on-demand / assíncrona em background mantendo turnos recentes e assinaturas criptográficas de thinking blocks).
4. **Lacuna declarada ([protocolo-observacao.md](../protocolo-observacao.md) lacuna #3):**
   - Os valores exatos de `trigger`, `keep` e `clear_at_least` enviados no fio pelo CC `v2.1.332` não são publicados nas docs oficiais. Por isso, o `nycode` deve calibrar seus próprios limiares por eval empírica (e opcionalmente validá-los se o dono aprovar a sonda P4).

---

## Como o `nycode` faz

Inspeção direta em `origin/main` (`34ac275fc`):

1. **Zero integração com `context_management` no provedor Anthropic (`packages/ai/src/api/anthropic-messages.ts:208-215,1392-1410,1481-1597`):**
   - O `nycode` já implementa betas avançados de ponta (`fine-grained-tool-streaming-2025-05-14`, `interleaved-thinking-2025-05-14`, `mid-conversation-output-config-2026-07-01`, `thinking-binding-controls-2026-08-01`, `inline-tools-2026-09-15`, `message-threads-2026-08-12`), **mas não envia** `context-management-2025-06-27` (`clear_tool_uses_20250919`, `clear_thinking_20251015`) nem `compact-2026-01-12` / `compact-2026-09-04`.
2. **Zero microcompactação client-side (`packages/coding-agent/src/core/compaction/{compaction,threshold}.ts`, `core/agent-session.ts:1170-1193,3164-3298`):**
   - Todos os `tool_result` (até 50 KB por `read`/`bash`) acumulam integralmente no histórico turno após turno até bater o teto de compactação completa (`maxContextTokens = 250.000` em `threshold.ts:50-64` ou `contextWindow - 16.384` em `compaction.ts:267-270`).
   - Em sessões longas (15–60 turnos, como TB2 `winning-avg-corewars` 18–50 turnos ou TB41 `risk-scorer-replay` 57–68 turnos), resultados obsoletos de `bash`/`read` dos turnos 1–10 são reenviados em **todos** os 40 turnos seguintes, inflando custo de cache-read, degradando atenção em "lost in the middle" e antecipando compactações completas destrutivas.
3. **Primitiva de sessão já pronta e subaproveitada (`packages/coding-agent/src/core/session-manager.ts:176,523-577,1381-1419`):**
   - `SessionManager.appendContextEdit(targetId, replacement)` já grava entradas `type: "context_edit"` não destrutivas (mantendo o payload original no JSONL para `/tree`, `/fork` e `/export` enquanto `projectContextEntry()` projeta a substituição compacta para o modelo). Hoje ela só é usada para omitir tentativas falhas em `_omitRecoveryAttempt()`.

---

## Diferença concreta

| Mecanismo | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| API Anthropic `context-management-2025-06-27` (`clear_tool_uses_20250919`, `clear_thinking_20251015`) | Sim (com retry automático sem beta em proxy incompatível) | Ausente em `packages/ai/src/api/anthropic-messages.ts` |
| API Anthropic `compact-2026-01-12` / `compact-2026-09-04` | Sim | Ausente (apenas sumarização client-side em `compaction.ts`) |
| Microcompactação incremental de `tool_result` antigos | Sim (poda em degrau preservando cache) | Ausente (retém 100% até 250k tokens) |
| Primitiva não destrutiva no transcript local | Rewriting interno + `expected_rebuilds` | `ContextEditEntry` já existe (`session-manager.ts:1381`), mas sem microcompactador |

---

## Benefício

### Problema, exemplo concreto e solução

- **Problema:** em sessões de 20–60 turnos, ~60%–80% dos tokens no contexto são `tool_result` antigos de `bash` (logs de teste já corrigidos) e `read` de arquivos já editados. Porém, podar 1 `tool_result` a cada turno **invalida o prompt cache em todo turno**, pagando cache write (`$2,50/MTok` no Sonnet 5.5) em vez de cache read (`$0,10/MTok` — 25× mais barato) e destruindo o custo × benefício em sessões curtas.
- **Exemplo concreto:** numa sessão de 30 turnos que acumula `120k` tokens (dos quais `70k` são `tool_result` antigos dos turnos 1–18):
  - *Sem microcompactação:* paga `~120k`–`220k` de cache read por turno e dispara compactação completa destrutiva antes do turno 30.
  - *Poda ingênua a cada turno:* invalida o cache nos turnos 12–30 (18 cold cache writes × `~70k` = `1,26M` tokens gravados ≈ `+$3,15`!).
  - *Poda calibrada em degrau (`trigger = 100k`, `keep = 6` tool uses, `clear_at_least = 25k`):* **zero** disparos em sessões < 100k (Base 42 e Hard 12 ficam 100% intocadas); ao atingir `100k` e existir `≥ 25k` tokens de `tool_result` antigos elegíveis, executa **1 único** corte liberando `50k–70k` tokens de uma vez (`1` rebuild controlado ≈ `~$0,12`), economizando `50k+` tokens em todos os turnos seguintes e mantendo a conversa inteira (decisões, plano, código recente) sem perda por sumarização precoce.
- **Solução em duas camadas:**
  1. **Server-side Anthropic (`packages/ai/src/api/anthropic-messages.ts`):** enviar `context_management` (`clear_tool_uses_20250919`, `clear_thinking_20251015`, e suporte opt-in a `compact_20260112` / `compact-2026-09-04`) com fallback automático sem o beta caso um gateway retorne HTTP 400.
  2. **Client-side multi-provedor (`ContextEditEntry`):** para OpenAI, Gemini, Bedrock/Vertex sem beta e gateways (ou fallback quando server-side é rejeitado), aplicar microcompactação em degrau via `appendContextEdit()` mantendo o transcript bruto intacto no JSONL e contabilizando o corte como `expectedRebuild` em `core/cache-stats.ts`.

---

## Custo

- **Tokens / turno:**
  - Sessões curtas (< `trigger`, padrão `100k` tokens): **`0` tokens extras e `0` invalidações de cache**.
  - Sessões longas (≥ `trigger`): 1 rebuild de cache por degrau (`≥ 25k` tokens liberados), amplamente compensado pela redução de `25%–50%` nos tokens acumulados dos turnos seguintes e pelo adiamento da compactação completa.
- **Latência:**
  - Server-side `clear_tool_uses_20250919`: `0 ms` local (e menor TTFT no servidor após o corte).
  - Client-side `ContextEditEntry`: `< 2 ms` em memória/JSONL no fim do turno (`agent_before_settle`).
- **Manutenção:** alta — envolve interação delicada com `message-threads-2026-08-12` (um edit no passado precisa resetar o encadeamento de thread no servidor), com `cache-stats.ts` (não alarmar falsos misses em rebuilds planejados), com `compaction.ts` (que já lê `buildSessionProjection()` respeitando `context_edit`, `core/session-manager.ts:555-576`) e com gateways heterogêneos.

---

## Riscos

1. **Invalidação prematura de prompt cache em sessões curtas ou médias:** se `trigger` ou `clear_at_least` forem baixos demais, o custo de cache write supera a economia de cache read.
   - *Mitigação:* pisos conservadores por padrão (`trigger = 100_000` tokens, `clear_at_least = 25_000` tokens, `keep = 6` tool uses mais recentes, `cooldown >= 4` turnos entre cortes client-side) e validação estrita na eval pareada (Base 42 + Hard 12 devem ter `0` disparos!).
2. **Conflito com `message-threads-2026-08-12` (`anthropic-messages.ts:250-471`):** editar mensagens anteriores altera o hash de prefixo do thread.
   - *Mitigação:* `hashThreadPrefix` já detecta mudança de prefixo e faz fallback automático para envio completo da conversa; no caminho server-side `context_management`, validar explicitamente a compatibilidade com `message-threads` nos testes (e desabilitar continuação de thread na requisição que aplica edição, se exigido pela API).
3. **Perda de informação crítica que o modelo ainda precisava ler (ex.: arquivo lido 8 turnos atrás e referenciado agora):**
   - *Mitigação:* preservar os últimos `keep = 6` tool results intactos, permitir `excludeTools` configurável (ex.: nunca limpar `plan_mode_complete`, `question`, `memory`), e substituir o conteúdo podado por um stub informativo citando nome da ferramenta, caminho/comando e tamanho original (`[cleared <toolName> result (<chars> chars) for <path/cmd>; re-read if needed]`) — permitindo re-leitura pontual caso necessário.
4. **Rejeição do beta header por proxies/gateways ou Bedrock/Vertex:**
   - *Mitigação:* exatamente como o CC `v2.1.304+`, se a resposta HTTP 400 mencionar `context_management` / `context-management-2025-06-27` / beta inválido, memorizar na sessão o flag `disableContextManagementBeta = true`, repetir a requisição imediatamente sem o par e delegar a poda ao microcompactador client-side `ContextEditEntry`.

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os parâmetros de protocolo da API Anthropic (`context-management-2025-06-27`, `clear_tool_uses_20250919`, `clear_thinking_20251015`, `compact-2026-01-12`, `compact-2026-09-04`) vêm exclusivamente da documentação pública de plataforma (`platform.claude.com/docs/en/build-with-claude/{context-editing,compaction}`) e de `code.claude.com/docs/en/{llm-gateway-protocol,costs}`. O microcompactador client-side é desenhado do zero sobre a primitiva `ContextEditEntry` já existente em `SessionManager`. Nenhum código da Anthropic é copiado.

---

## Spec de execução

### Arquivos a tocar

- `packages/ai/src/types.ts`: adicionar tipos discriminados (`kind` / `type`) para `ContextManagementConfig` (`clearToolUses`, `clearThinking`, `serverCompaction`) em opções de stream.
- `packages/ai/src/api/anthropic-messages.ts`:
  - Adicionar constantes `CONTEXT_MANAGEMENT_BETA = "context-management-2025-06-27"`, `COMPACT_BETA_V1 = "compact-2026-01-12"` e `COMPACT_BETA_V2 = "compact-2026-09-04"`.
  - Em `getBetaFeatures()` (`:1392-1410`) e `buildParams()` (`:1481-1597`), anexar o header beta correspondente e `params.context_management = { edits: [...] }` quando habilitado em `options.contextManagement` e suportado pelo modelo.
  - Implementar fallback automático em HTTP 400 (retry único sem o beta e sem `params.context_management`, marcando `sessionContextManagementUnsupported` para não repetir o 400).
  - Processar blocos de compaction server-side na resposta SSE (`compaction` block) quando `serverCompaction` estiver ativo (opt-in inicial).
- `packages/coding-agent/src/core/compaction/microcompact.ts` *(novo — < 280 linhas)*:
  - Algoritmo puro `planMicrocompaction(projection, config)`:
    - Calcula `contextTokens` atuais; retorna `null` se `< config.triggerTokens`.
    - Coleta entradas `toolResult` projetadas (ainda não limpas por `context_edit`), preservando as últimas `config.keepToolUses` e qualquer ferramenta em `config.excludeTools`.
    - Soma tokens estimados das candidatas mais antigas até o limite elegível; só emite plano se `freedTokens >= config.clearAtLeastTokens`.
    - Gera pares `{ targetId, replacement: { content: "[cleared <toolName> result (<chars> chars, <hint>); re-read if needed]" } }`.
- `packages/coding-agent/src/core/agent-session.ts`:
  - Em `_prepareRun()` / `streamFn`: repassar `contextManagement` configurado quando o modelo suportar server-side (`anthropic-messages` em endpoint compatível).
  - Em `_runBeforeSettleBoundary()` (ou `agent_settled`, antes do `compactWhenOverLimit` K9): quando em modo client-side (provedor não-Anthropic ou após fallback de beta 400), executar `planMicrocompaction()`, aplicar os `sessionManager.appendContextEdit(...)` em lote e notificar `cache-stats.ts` como `expectedRebuild`.
- `packages/coding-agent/src/core/cache-stats.ts`: distinguir rebuilds intencionais (`expectedRebuilds`, ex.: microcompactação e compactação) de cache misses anômalos (alinhado ao [Achado 08](08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md)).
- `packages/coding-agent/src/core/settings-nycode-schema.ts` e `settings-defaults.ts`:
  - Adicionar `compaction.microcompact`: `{ mode: "off" | "auto" | "server" | "client", triggerTokens: 100000, keepToolUses: 6, clearAtLeastTokens: 25000, excludeTools: ["question", "plan_mode_complete", "memory"], clearThinking: true, serverCompaction: false }` (iniciar em `"off"` até aprovação na eval pareada, promovendo para `"auto"` somente após passar todos os gates).

### Contrato

1. **Modos de operação (`compaction.microcompact.mode`):**
   - `"off"`: desligado (0 alteração no payload ou projeção).
   - `"server"`: envia `context_management` (`clear_tool_uses_20250919` + opcional `clear_thinking_20251015`) na API Anthropic; faz retry sem o par se gateway retornar 400.
   - `"client"`: aplica `planMicrocompaction()` via `ContextEditEntry` em qualquer provedor.
   - `"auto"`: usa `"server"` em modelos Anthropic compatíveis (degradando para `"client"` se o gateway rejeitar o beta) e `"client"` nos demais provedores.
2. **Garantia de preservação de prompt cache em sessões curtas:**
   - Enquanto `contextTokens < triggerTokens` (`100.000` padrão), nenhuma edição é aplicada e nenhum rebuild de cache ocorre.
   - Mesmo acima de `triggerTokens`, nenhuma edição client-side ocorre se o volume recuperável for `< clearAtLeastTokens` (`25.000` padrão) ou dentro do cooldown de 4 turnos.
3. **Preservação integral do histórico em disco:**
   - Toda poda client-side usa exclusivamente `ContextEditEntry` (`session-manager.ts:1381`), mantendo o `toolResult` original acessível em `/tree`, `/export` e auditoria.
4. **Opt-in para `compact-2026-01-12` / `compact-2026-09-04`:**
   - Suporte de fio implementado em `packages/ai/src/api/anthropic-messages.ts`, mantido atrás de `serverCompaction: false` por padrão até avaliação dedicada frente à compactação client-side atual (que já integra `<read-files>`, `<modified-files>` e hooks `PreCompact`/`PostCompact`).

### Passos

1. Adicionar tipos `ContextManagementConfig` em `packages/ai/src/types.ts` e serialização de `context_management` + beta headers + retry automático em HTTP 400 em `packages/ai/src/api/anthropic-messages.ts`.
2. Implementar `packages/coding-agent/src/core/compaction/microcompact.ts` com política em degrau (`triggerTokens`, `keepToolUses`, `clearAtLeastTokens`, `excludeTools`, cooldown).
3. Integrar `microcompact` no `AgentSession` e registrar `expectedRebuild` em `core/cache-stats.ts`.
4. Expor configuração em `settings-nycode-schema.ts` e `settings-defaults.ts` (começando opt-in `NYCODE_MICROCOMPACT=auto` para a eval pareada).
5. Escrever suíte de testes unitários e de protocolo (inclusive simulação de gateway rejeitando beta 400 e interação com `message-threads` e `SessionManager` tree).
6. Executar a eval pareada (sessões curtas Base 42/Hard 12 + sessões longas 30 turnos em `packages/evals/` e subconjunto multi-turno TB2) para calibrar `triggerTokens`/`keepToolUses`/`clearAtLeastTokens` antes de promover `mode: "auto"` como padrão.

### Testes

- `packages/ai/test/anthropic-context-management.test.ts`:
  - Valida inclusão exata do header `context-management-2025-06-27` e `params.context_management.edits` (`clear_tool_uses_20250919`, `clear_thinking_20251015`).
  - Simula HTTP 400 de proxy rejeitando `context_management` → confirma retry imediato bem-sucedido sem o par beta+campo e memorização para chamadas subsequentes.
  - Valida compatibilidade com `message-threads-2026-08-12` e `inline-tools-2026-09-15`.
- `packages/coding-agent/test/core/microcompact.test.ts`:
  - Abaixo de `triggerTokens`: retorna `null` (`0` edições).
  - Acima de `triggerTokens`, mas `< clearAtLeastTokens`: retorna `null` (preserva cache).
  - Acima de ambos: poda apenas `toolResult` antigos fora dos últimos `keepToolUses`, respeita `excludeTools`, grava `ContextEditEntry` (preservando entradas originais no JSONL) e reduz `estimateProjectedContextTokens()`.
  - Cooldown impede poda em turnos consecutivos.
  - `cache-stats.ts` classifica o rebuild pós-poda como `expectedRebuild`, não como miss anômalo.
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

**Obrigatório — Classe B (`docs/bench/RUNBOOK.md`).** Nunca rerodar `cc-vanilla` (regra de 2026-11-25); toda comparação é pareada **baseline `nycode` (`mode: "off"`) vs candidato `nycode` (`mode: "auto"`, e ablação `"server"` vs `"client"`)**:

1. **Validação de zero regressão em sessões curtas (`bench-pr` Base 42 + Hard 12 `s8` k3):**
   - `bench-pr.sh --pr <N>` (Base 42, `claude-sonnet-5-5`, `--jobs 6`, teto `BENCH_PR_BUDGET=12`) contra `docs/bench/baseline-main`.
   - **Meta:** **`0` cold cache writes extras** em tarefas < 100k tokens, razão de custo `≤ 1,01×`, razão de turnos `≤ 1,02×`, `bench-pr` `PASS`.
2. **Eval pareada de sessões longas sintéticas em `packages/evals/` (novo arquivo `evals/microcompact-long-session.eval.ts`, 30 turnos, custo estimado `~$3–$5`):**
   - Criar 6 cenários multi-turno (25–35 turnos cada, rodando `runs-per-variant = 3`) onde o agente inspeciona vários módulos/logs grandes (gerando `130k–220k` tokens acumulados de `tool_result` antes de implementar e validar uma correção no turno 25–30), medindo:
     1. Taxa de acerto / retenção de requisitos informados nos turnos iniciais e finais (juiz determinístico de testes);
     2. Total de tokens de `cache_read`, `cache_write` e custo total em USD;
     3. Número de compactações completas disparadas e taxa de cache hit.
   - Comparar pareadamente `mode: "off"` (baseline) vs `mode: "server"` vs `mode: "client"` (e calibrar grade `trigger ∈ {80k, 100k, 120k}` × `clear_at_least ∈ {20k, 30k}`).
   - **Meta quantitativa:** **redução `≥ 25%` em tokens de `cache_read` (e redução líquida `≥ 15%` no custo total em USD)** em sessões ≥ 20 turnos, sem queda na taxa de acerto (Δ pareado ≥ 0 pp ou IC90 > −5 pp).
3. **Validação opcional em tarefas longas reais do TB2 (se aprovada pelo dono — somente braço `nycode`):**
   - Subconjunto multi-turno conhecido (`s2/winning-avg-corewars`, `s2/make-mips-interpreter`, `s2/install-windows-3.11`, `k=3`), comparando `mode: "off"` vs `mode: "auto"` do próprio `nycode` (e conferindo custo/acerto contra as referências já guardadas em `~/.local/state/bench/tb2-sample-2026-11/`).
4. **Decisão de default:** só trocar o default de `"off"` para `"auto"` após publicar o relatório pareado em `docs/bench/` provando ambos os critérios (0 regressão em sessões curtas + ganho ≥ 25% em cache-read / ≥ 15% em custo em sessões longas).

---

## Critério de aceite

1. `packages/ai/src/api/anthropic-messages.ts` suporta `context_management` (`clear_tool_uses_20250919`, `clear_thinking_20251015`, e opt-in `compact-2026-01-12` / `compact-2026-09-04`) com retry automático sem o beta em HTTP 400 de proxy incompatível.
2. Microcompactação client-side (`core/compaction/microcompact.ts`) poda `tool_result` antigos em degrau via `ContextEditEntry` preservando integralmente o JSONL original e marcando `expectedRebuild` em `cache-stats.ts`.
3. Eval pareada comprova: (a) `0` cold writes extras e `bench-pr` `PASS` em Base 42; (b) redução `≥ 25%` de cache-read e `≥ 15%` de custo líquido em sessões longas (25–35 turnos) sem queda de acerto.
4. `npm run check`, `./test.sh` e cobertura ≥ 80% no diff verdes.

---

## Rollback

- Em runtime sem deploy: `NYCODE_MICROCOMPACT=off` (ou `compaction.microcompact.mode: "off"` em settings) desliga imediatamente tanto o caminho server-side quanto o client-side.
- Em código: `git revert <sha>` sem impacto em sessões salvas (entradas `context_edit` já fazem parte do formato JSONL v3 estável do `nycode`).
