# Achado 10 — Conectar `packages/telemetry`, OTLP Metrics/Logs e Captura Opt-in `RAW_API_BODIES`

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; sem alteração em prompts, schemas de ferramentas, saídas ao modelo ou loop agêntico) |
| **Prioridade** | P2 |
| **Tamanho** | M |
| **Onda / PR proposto** | Onda 3 — `PR 3.5` (depende de `PR 0.4` / [Achado 08](08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md)) |

---

## O que o Claude Code faz (com evidência)

Na documentação oficial de monitoramento (`https://code.claude.com/docs/en/monitoring-usage`, coletada em 2026-11-29) e no `settings-schema.json`, o Claude Code (`v2.1.332`) oferece uma pilha OpenTelemetry unificada habilitada por `CLAUDE_CODE_ENABLE_TELEMETRY=1`:

1. **Três sinais OTLP completos (Métricas, Logs e Traces):**
   - **8 métricas OTel** (`monitoring-usage.md`): `claude_code.session.count` (com `start_type`), `lines_of_code.count`, `pull_request.count`, `commit.count`, `cost.usage` (com atribuição por `query_source`, `speed`, `effort`, `agent.name`, `skill.name`, `plugin.name`, `mcp_server.name`, `mcp_tool.name`), `token.usage` (`input`, `output`, `cacheRead`, `cacheCreation`), `code_edit_tool.decision` e `active_time.total` (`user` vs `cli`).
   - **28 eventos de log OTLP** (`monitoring-usage.md`), incluindo `api_request` (com quebra de `cache_creation_5m_tokens` e `cache_creation_1h_tokens` desde `v2.1.300`), `api_error`, `api_refusal`, `tool_result`, `tool_decision`, `hook_execution_complete`, `compaction`, `subagent_completed` e `managed_settings_resolved`.
   - **Traces distribuídos** (`CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`) com propagação W3C `TRACEPARENT` inbound e outbound (API, HTTP MCP e subprocessos).
2. **Captura opt-in de corpos brutos de API sem proxy MITM:**
   - `OTEL_LOG_RAW_API_BODIES=1` (inline até 60 KB no evento de log) ou `OTEL_LOG_RAW_API_BODIES=file:<dir>` (`v2.1.274+`, `monitoring-usage.md` L129 e L1885–1892; `settings-schema.json:1736-1739`), que grava `.request.json`, `.response.json` e um índice `index.jsonl` com `body_ref` sem truncamento, já redigindo blocos de extended thinking por padrão.
3. **Configuração OTel padrão e autenticação dinâmica:**
   - Respeita `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`, endpoints/protocolos por sinal (`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT`, `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT`, `OTEL_{LOGS,METRICS,TRACES}_EXPORTER`) e `otelHeadersHelper` (`settings-schema.json:3062`), um comando executável para renovar cabeçalhos de autenticação OTLP (refresh a cada 29 min).
4. **Schema tipado sem texto livre arbitrário:**
   - No repositório público `anthropics/claude-code` (`mods/telemetry/types/index.d.ts:31,116-129`), propriedades de telemetria aceitam apenas tipos escalares controlados e enums fechados (`TelemetryChoice`), evitando vazamento acidental de código-fonte ou PII.

---

## Como o `nycode` faz

A telemetria do `nycode` (`origin/main` `34ac275fc`) está fragmentada em três camadas desconectadas:

1. **Flag de atribuição de instalação (`packages/coding-agent/src/core/telemetry.ts:1-13`):**
   - Apenas expõe `isInstallTelemetryEnabled()`, lendo `NYCODE_TELEMETRY` ou `settingsManager.getEnableInstallTelemetry()`. Não emite spans, métricas nem logs.
2. **Pacote `@nycode/telemetry` órfão (`packages/telemetry/src/index.ts:1-470`, `packages/telemetry/src/metrics.ts:1-145`):**
   - Biblioteca limpa e bem tipada com `TelemetryContext`, `TelemetryMetrics` (`counter`, `upDownCounter`, `histogram`), `defineTelemetrySchema`, `createTypedSpanStarter`, `createTypedMetrics` e `InMemoryTelemetryContext`.
   - **Não está conectada ao `packages/coding-agent`** e não contém nenhum exportador OTLP.
3. **Observabilidade real na extensão `diagnostico` (`packages/coding-agent/src/extensions/diagnostico/`):**
   - `observabilidade/trilha.ts:30-132`: excelente base local com `TRACEPARENT` W3C (`lerTraceparent`, `traceparent()`), spans hierárquicos (`nycode` -> `invoke_agent` -> `turn` -> `chat` / `execute_tool` / `nycode.hook`), detector de anomalias e guarda de laço (`criarGuardaLaco`).
   - `observabilidade/exportar.ts:23-161`: serializa **apenas** `TracesData` (`paraOtlp`) para `traces.jsonl` (rotação 5 MiB) e POST OTLP/HTTP JSON em `${endpoint}/v1/traces` (`:94`). Não implementa `/v1/metrics` nem `/v1/logs`.
   - `index.ts:344-366`: `prepararExportador()` fixa `"service.name": "nycode"` (`:348`), ignorando `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` e `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, lendo apenas `env.OTEL_EXPORTER_OTLP_ENDPOINT` e `env.OTEL_EXPORTER_OTLP_HEADERS` (`:356-357`). Não existe `otelHeadersHelper`.
   - `observabilidade/fio.ts:10-16,54-68`: `UsoLike` captura `input`, `output`, `cacheRead`, `cacheWrite` e `cacheWrite1h`, mas **omite `cost.usd`** (custo financeiro da chamada) e não separa `cacheWrite5m` explicitamente.
   - Não existe captura opt-in de corpos brutos de requisições/respostas da API para depuração ou auditoria local (o que hoje obriga o uso de proxy externo, conforme discutido em [protocolo-observacao.md](../protocolo-observacao.md)).

---

## Diferença concreta

| Capacidade | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| OTLP Traces (`/v1/traces`) | Sim (HTTP/gRPC + `TRACEPARENT`) | Sim (HTTP JSON + `TRACEPARENT` + `traces.jsonl`) |
| OTLP Metrics (`/v1/metrics`) | Sim (8 métricas com custo e atribuição) | Ausente (`packages/telemetry` órfão) |
| OTLP Logs (`/v1/logs`) | Sim (28 eventos estruturados) | Ausente (apenas `diag.jsonl` local) |
| Custo USD em spans/métricas de LLM | Sim (`cost.usage`, `api_request`) | Ausente em `fio.ts:55-61` |
| `OTEL_SERVICE_NAME` / `OTEL_RESOURCE_ATTRIBUTES` / endpoints por sinal | Sim | Ignorados em `diagnostico/index.ts:348-358` |
| `otelHeadersHelper` (credencial OTLP renovável) | Sim (refresh 29 min) | Ausente |
| Captura opt-in `RAW_API_BODIES=file:<dir>` | Sim (`OTEL_LOG_RAW_API_BODIES`) | Ausente |

---

## Benefício

1. **Observabilidade de produção completa sem dependências pesadas:** permite monitorar custo por sessão/modelo/ferramenta/subagente, taxa de cache hit (`5m` vs `1h`), latência de tools/hooks e erros em qualquer coletor OTel padrão (Grafana Tempo/Mimir/Loki, Datadog, Honeycomb, OpenTelemetry Collector) via OTLP/HTTP JSON já usado pelo `nycode`.
2. **Fim do pacote órfão:** consolida `@nycode/telemetry` como contrato tipado único de métricas e spans dentro do `coding-agent`, impedindo deriva de nomes de atributos e evitando cardinalidade explosiva.
3. **Auditoria de fio sem proxy:** `NYCODE_OTEL_RAW_API_BODIES=file:<dir>` habilita inspeção local exata de `system[]`, `tools[]`, `cache_control` e `context_management` no próprio `nycode` sem configurar proxy HTTP nem tocar certificados TLS.
4. **Integração corporativa limpa:** suporte a `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`, endpoints por sinal e `otelHeadersHelper` atende ambientes com tokens OTLP de curta duração (OIDC/Bearer).

---

## Custo

- **Tokens / turno:** `0` (telemetria totalmente fora do contexto do modelo).
- **Latência:** desprezível (< 1 ms por span/métrica em fila de memória); flush HTTP assíncrono em `turn_end`, `agent_end` e `session_shutdown` (já limitado a 2 s em `diagnostico/index.ts:448-453`); `otelHeadersHelper` executado no máximo 1 vez a cada 29 min em cache.
- **Manutenção:** média — exige manter serializadores OTLP/HTTP JSON (`TracesData`, `MetricsData`, `LogsData`) alinhados à especificação OTLP 1.x e testes de redação para `RAW_API_BODIES`. Como o `nycode` usa serialização JSON pura sem `@opentelemetry/sdk-node`, evita bloat de dependências e impacto de startup.

---

## Riscos

1. **Vazamento de segredos ou código-fonte em `RAW_API_BODIES`:** gravar requisições/respostas em disco expõe prompts, arquivos lidos e possivelmente credenciais presentes no código.
   - *Mitigação:* estritamente **opt-in** via variável de ambiente explícita (`NYCODE_OTEL_RAW_API_BODIES=file:<dir>`), nunca habilitado por settings de projeto; diretório criado com `0o700` e arquivos `0o600`; cabeçalhos sensíveis (`authorization`, `x-api-key`, `cookie`) nunca entram no arquivo; blocos `thinking` redigidos por padrão; aviso visível no `diagnostico` quando ativo.
2. **Execução arbitrária via `otelHeadersHelper`:** se lido de `.claude/settings.json` ou `.nycode/settings.json` de um repositório clonado, equivale a RCE no startup.
   - *Mitigação:* aceitar `otelHeadersHelper` exclusivamente de `managed-settings.json` ou `~/.nycode/agent/settings.json` (escopo user/managed, jamais projeto/local), executando com timeout curto (5 s) e falha não-bloqueante.
3. **Cardinalidade alta em métricas:** incluir `session.id`, caminhos de arquivo ou texto de comando como atributos de métrica explode séries temporais no backend.
   - *Mitigação:* usar `cardinality: "low"` do `TelemetryMetricAttributeDefinition` (`packages/telemetry/src/metrics.ts:43`) e restringir métricas a atributos de baixa cardinalidade (`provider`, `model`, `effort`, `tool.name`, `token.type`, `subagent`, `error.kind`).

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Baseia-se unicamente na especificação aberta do protocolo OpenTelemetry OTLP/HTTP JSON (`TracesData`, `MetricsData`, `LogsData`), nos contratos públicos documentados em `code.claude.com/docs/en/monitoring-usage` e `settings-schema.json`, e na arquitetura já existente em `packages/telemetry/` e `packages/coding-agent/src/extensions/diagnostico/`. Nenhum código-fonte do repositório `anthropics/claude-code` (inclusive `mods/telemetry/`) deve ser copiado ou portado.

---

## Spec de execução

### Arquivos a tocar

- `packages/telemetry/src/otlp.ts` *(novo — < 400 linhas)*: serializadores OTLP/HTTP JSON puros para `TracesData`, `MetricsData` (counter/upDownCounter/histogram) e `LogsData`, mais parser de `OTEL_RESOURCE_ATTRIBUTES` e `OTEL_EXPORTER_OTLP_HEADERS`.
- `packages/telemetry/src/index.ts`: exportar utilitários de `otlp.ts`.
- `packages/coding-agent/package.json`: confirmar/adicionar dependência workspace `@nycode/telemetry` (versão exata pinada) se ainda ausente.
- `packages/coding-agent/src/extensions/diagnostico/observabilidade/schema.ts` *(novo)*: schema tipado (`defineTelemetrySchema`) para métricas do agente (`nycode.session.count`, `nycode.token.usage`, `nycode.cost.usage`, `nycode.tool.duration`, `nycode.llm.duration`, `nycode.api.errors`).
- `packages/coding-agent/src/extensions/diagnostico/observabilidade/exportar.ts`: estender `criarExportador` para despachar `/v1/traces`, `/v1/metrics` e `/v1/logs`, suportar endpoints por sinal, `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` e provedor assíncrono de headers (`headersProvider` com cache para `otelHeadersHelper`).
- `packages/coding-agent/src/extensions/diagnostico/observabilidade/fio.ts`: adicionar leitura de `usage.cost.total` (`nycode.usage.cost_usd`), `nycode.usage.cache_creation_5m.input_tokens`, registrar métricas no fechamento de cada chamada `chat` e emitir evento de log estruturado `api_request` / `api_error`.
- `packages/coding-agent/src/extensions/diagnostico/observabilidade/body-capture.ts` *(novo)*: gravador opt-in `NYCODE_OTEL_RAW_API_BODIES=file:<dir>` ligado ao hook `before_provider_request` e ao encerramento do stream em `fio.ts`.
- `packages/coding-agent/src/extensions/diagnostico/index.ts`: instanciar métricas tipadas (`createTypedMetrics`), resolver configuração OTel (`OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`, endpoints por sinal, `otelHeadersHelper` somente user/managed) e conectar `body-capture.ts` quando ativo.
- `packages/coding-agent/src/core/settings-nycode-schema.ts`: adicionar chave opcional `otelHeadersHelper?: string` no schema de settings.

### Contrato

1. **Resolução de endpoints e recurso OTel:**
   - `service.name`: `OTEL_SERVICE_NAME` > atributo `service.name` em `OTEL_RESOURCE_ATTRIBUTES` > `"nycode"`.
   - `resource.attributes`: mescla `OTEL_RESOURCE_ATTRIBUTES` (formato W3C `k1=v1,k2=v2`, decodificando `%XX`) com os atributos padrão (`service.version`, `nycode.session.id`, `nycode.subagent`, `nycode.run.id`).
   - Endpoints por sinal:
     - Traces: `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` (usado verbatim) ou `${OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces`.
     - Metrics: `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` (verbatim) ou `${OTEL_EXPORTER_OTLP_ENDPOINT}/v1/metrics` (desligável via `OTEL_METRICS_EXPORTER=none`).
     - Logs: `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` (verbatim) ou `${OTEL_EXPORTER_OTLP_ENDPOINT}/v1/logs` (desligável via `OTEL_LOGS_EXPORTER=none`).
   - Headers: `OTEL_EXPORTER_OTLP_HEADERS` < `OTEL_EXPORTER_OTLP_<SIGNAL>_HEADERS` < saída JSON `{ "Header": "Value" }` de `otelHeadersHelper` (escopo user/managed apenas; cache TTL 29 min; timeout 5 s).
2. **Atributos de custo e cache nos spans `chat` (`fio.ts:55-61`):**
   - `nycode.usage.cost_usd`: número finito (`msg.usage.cost.total`) quando presente.
   - `nycode.usage.cache_creation_5m.input_tokens`: `Math.max(0, cacheWrite - (cacheWrite1h ?? 0))` quando `cacheWrite` é número.
   - Métricas acumuladas via `createTypedMetrics`:
     - `nycode.token.usage` (counter, attrs: `provider`, `model`, `token.type: "input" | "output" | "cache_read" | "cache_creation_5m" | "cache_creation_1h"`).
     - `nycode.cost.usage` (counter USD, attrs: `provider`, `model`, `effort`, `subagent`).
     - `nycode.session.count` (counter, attrs: `start_type`, `subagent`).
     - `nycode.tool.calls` (counter, attrs: `tool.name`, `is_error`) e `nycode.tool.duration_ms` (histogram).
3. **Captura opt-in `NYCODE_OTEL_RAW_API_BODIES`:**
   - Aceita `file:<dir>` (outros valores emitem aviso único no `diagnostico` e não gravam nada).
   - Cria `<dir>` com `0o700`. Para cada requisição com `reqId = <timestampMs>-<seq>-<8hex>`:
     - Grava `<reqId>.request.json` (`0o600`) com o payload enviado ao provedor (sem cabeçalhos HTTP de autenticação).
     - Grava `<reqId>.response.json` (`0o600`) com a resposta final normalizada (blocos `thinking` substituídos por `{ type: "thinking", redacted: true, chars: N }` salvo `NYCODE_OTEL_RAW_API_BODIES_INCLUDE_THINKING=1`).
     - Anexa linha em `index.jsonl` com `{ ts, reqId, traceId, spanId, provider, model, requestFile, responseFile, usage, stopReason }`.
   - Teto padrão de 500 MiB por diretório (configurável via `NYCODE_OTEL_RAW_API_BODIES_MAX_MB`), parando de gravar com aviso único se excedido.

### Passos

1. Implementar `packages/telemetry/src/otlp.ts` com serializadores puros OTLP/HTTP JSON (`toOtlpTraces`, `toOtlpMetrics`, `toOtlpLogs`) e parsers de `OTEL_RESOURCE_ATTRIBUTES` / `OTEL_EXPORTER_OTLP_HEADERS`.
2. Conectar `@nycode/telemetry` em `packages/coding-agent`, criando `schema.ts` em `extensions/diagnostico/observabilidade/`.
3. Atualizar `fio.ts` para ler `usage.cost.total`, emitir `nycode.usage.cost_usd` e `cache_creation_5m`, registrar métricas tipadas e emitir log OTLP `api_request` / `api_error`.
4. Atualizar `exportar.ts` e `diagnostico/index.ts` para suportar `/v1/metrics`, `/v1/logs`, endpoints por sinal, `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` e `otelHeadersHelper` (com restrição estrita a user/managed).
5. Implementar `body-capture.ts` para `NYCODE_OTEL_RAW_API_BODIES=file:<dir>` com permissões `0o700`/`0o600`, redação padrão de thinking e índice `index.jsonl`.
6. Garantir no `session_shutdown` que traces, métricas e logs sejam descarregados dentro do teto existente de 2 s sem atrasar a saída do processo.

### Testes

- `packages/telemetry/test/otlp.test.ts`: serialização válida OTLP/JSON para `TracesData`, `MetricsData` (counter + histogram buckets) e `LogsData`, incluindo `NaN`/`Infinity` e `OTEL_RESOURCE_ATTRIBUTES` com caracteres escapados.
- `packages/coding-agent/test/extensions/diagnostico-otlp.test.ts`:
  - Servidor HTTP loopback (ou `fetch` injetado via `deps.fetch`) validando recebimento separado em `/v1/traces`, `/v1/metrics` e `/v1/logs`.
  - Precedência de `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` sobre `OTEL_EXPORTER_OTLP_ENDPOINT` e respeito a `OTEL_SERVICE_NAME` / `OTEL_RESOURCE_ATTRIBUTES`.
  - Presença de `nycode.usage.cost_usd` e `nycode.usage.cache_creation_5m.input_tokens` no span `chat`.
  - `otelHeadersHelper`: refresh após expiração do cache, falha não-bloqueante em timeout/JSON inválido, e rejeição absoluta quando declarado em settings de projeto.
  - `NYCODE_OTEL_RAW_API_BODIES=file:<tmp>`: criação `0o700`/`0o600`, gravação de `.request.json`, `.response.json` e `index.jsonl`, redação padrão de `thinking`, e parada limpa ao atingir `MAX_MB`.
- Verificação padrão: `npm run check` e `./test.sh` limpos; `scripts/ci/run-static.sh` com cobertura ≥ 80% nos arquivos próprios alterados.

### Plano de eval

N/A — Achado **Classe A**. Não altera prompts, schemas de ferramentas, saídas ao modelo nem fluxo de decisão agêntica (`0` tokens extras). O `bench-pr` obrigatório para arquivos em `packages/*/src/**` atua apenas como gate de sanidade/não regressão.

---

## Critério de aceite

1. `packages/telemetry` está efetivamente consumido por `packages/coding-agent` via `defineTelemetrySchema` e `createTypedMetrics`.
2. Exportador OTLP envia `TracesData` (`/v1/traces`), `MetricsData` (`/v1/metrics`) e `LogsData` (`/v1/logs`) em JSON válido com suporte a endpoints por sinal, `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` e `otelHeadersHelper` restrito a user/managed.
3. Spans `chat` em `fio.ts` incluem `nycode.usage.cost_usd` e `nycode.usage.cache_creation_5m.input_tokens`.
4. `NYCODE_OTEL_RAW_API_BODIES=file:<dir>` grava pares request/response + `index.jsonl` com modo `0o700`/`0o600` e thinking redigido por padrão, sem proxy externo.
5. `npm run check`, `./test.sh`, cobertura ≥ 80% no diff e `bench-pr` verdes.

---

## Rollback

- Desativação imediata em runtime sem deploy: `NYCODE_DIAG=0` desliga toda a extensão `diagnostico`; `OTEL_METRICS_EXPORTER=none` e `OTEL_LOGS_EXPORTER=none` desligam individualmente os novos sinais; omitir `NYCODE_OTEL_RAW_API_BODIES` desativa a captura de corpos.
- Reversão de código: `git revert <sha>` do commit é autossuficiente (nenhuma migração de formato de sessão ou schema persistido incompatível).
