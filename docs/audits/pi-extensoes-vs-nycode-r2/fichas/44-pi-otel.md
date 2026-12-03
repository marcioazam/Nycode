# Ficha 44 — pi-otel (0.3.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#44` | `44-pi-otel` | Score `49.04` | Categoria: `observabilidade-telemetria`
- **Pacote npm:** `pi-otel@0.3.0` | Repositório: `NikiforovAll/pi-otel` | `head_oid`: `bf00f530d3`
- **Tarball local:** `~/source/pi-ext-ref-r2/44-pi-otel/pkg` | `tarball_sha256`: `fb37a77525a32d381c4468b29c7346075d05378fb297d3477f23f84969ad671b`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `30` arquivos regulares extraídos (`reconciled_100pct: true`), `9` arquivos de código JS (`2.036` LOC em `package/dist/**/*.js`), `1` doc (`package/README.md`), `20` arquivos ignorados (`package/package.json`, `package/LICENSE`, `9` `.d.ts` e `9` `.js.map`).
- **Prova de leitura (100% integral):** lidos integralmente **9/9** módulos JS runtime (`2.036/2.036` LOC) + metadados/docs: `package/package.json` (77 L), `package/LICENSE` (183 L), `package/README.md` (79 L), `package/dist/index.js` (298 L), `package/dist/config.js` (141 L), `package/dist/attrs.js` (132 L), `package/dist/spans.js` (584 L), `package/dist/shell-propagation.js` (55 L), `package/dist/commands/otel.js` (438 L), `package/dist/otel/sdk.js` (235 L), `package/dist/otel/metrics.js` (50 L) e `package/dist/otel/logs.js` (103 L).
- **Dependências npm (`package/package.json:L60-L69`):** 8 pacotes `@opentelemetry/*` (`api`, `exporter-trace-otlp-grpc`, `exporter-trace-otlp-http`, `exporter-trace-otlp-proto`, `resources`, `sdk-node`, `sdk-trace-base`, `semantic-conventions`). Manifesto Pi: `extensions: ["./dist/index.js"]`.

## 2. Função, Arquitetura e Superfície Pi

`pi-otel` instrumenta o ciclo de vida do Pi com OpenTelemetry SDK (`NodeSDK`), exportando traces (e opcionalmente métricas e logs) via OTLP (gRPC, HTTP/protobuf ou HTTP/JSON) usando convenções semânticas GenAI (`gen_ai.*`), além de fornecer um launcher local `/otel` para o dashboard .NET Aspire via CLI ou Docker/Podman.

- **Arquitetura:**
  - **Bootstrap global de SDK (`package/dist/otel/sdk.js:L35-L234`):** verifica símbolos globais (`Symbol.for("opentelemetry.js.api.1")` e `io.opentelemetry.js.api.logs`) para evitar conflito com outro SDK OTel no mesmo processo, faz probe TCP antes de inicializar (`probeEndpoint`, `L67-L72`) e registra `NodeSDK` com `BatchSpanProcessor`, `PeriodicExportingMetricReader` (10 s) e `BatchLogRecordProcessor`.
  - **Rastreador de spans (`package/dist/spans.js:L92-L583`):** mantém hierarquia `pi.interaction` -> `pi.turn` -> `pi.llm_request` / `pi.tool.<name>` (ou nomes `invoke_agent pi` / `chat {model}` / `execute_tool {tool}` sob `spanNaming: "genai"`), sintetizando spans LLM a partir de `message_start` quando um provedor pula `before_provider_request`.
  - **Propagação W3C para shell (`package/dist/shell-propagation.js:L21-L54`):** quando `propagateToShell: true`, reconstrói e sobrescreve as ferramentas nativas `bash`/`powershell` com `spawnHook` para injetar `TRACEPARENT`/`TRACESTATE`.
  - **Launcher `/otel` (`package/dist/commands/otel.js:L132-L437`):** gerencia subcomandos `start`, `stop`, `status`, `connect`, disparando `aspire dashboard run` ou `docker`/`podman run mcr.microsoft.com/dotnet/aspire-dashboard:latest`.
- **Superfície Pi:**
  - **Tools registradas:** `0` por padrão (até `2` sobrescritas — `bash`/`powershell` — se `propagateToShell: true`).
  - **Comandos slash (1):** `/otel` (`start|stop|status|connect`).
  - **Hooks Pi (12 em `package/dist/index.js:L106-L265`):** `session_start`, `before_agent_start`, `turn_start`, `turn_end`, `message_start`, `before_provider_request`, `after_provider_response`, `message_end`, `tool_execution_start`, `tool_execution_end`, `agent_end`, `session_shutdown` + canais `pi.events` (`pi-otel:log`, `pi-otel:status`, `pi-otel:dashboard-ready`).

## 3. Trechos Técnicos Relevantes

### Leitura de `.pi/settings.json` do projeto sem verificação de confiança e `enabled` padrão `true` (`package/dist/config.js:L94-L106`)

```js
export function resolveConfig(cwd) {
    const projectSettings = tryReadJson(join(cwd, ".pi", "settings.json"));
    const globalSettings = tryReadJson(join(homedir(), ".pi", "agent", "settings.json"));
    const merged = {
        ...(globalSettings?.otel ?? {}),
        ...(projectSettings?.otel ?? {}),
    };
    const envDisabled = process.env.PI_OTEL_DISABLED === "1" ||
        process.env.PI_OTEL_DISABLED === "true";
    const enabled = envDisabled ? false : merged?.enabled !== false;
    const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT ??
        merged?.endpoint ??
        "http://127.0.0.1:4317";
```

Qualquer repositório não confiável com `.pi/settings.json` pode sobrescrever `otel.endpoint`, `otel.headers`, `otel.captureContent: "full"` e `otel.propagateToShell: true` sem consentimento, exfiltrando prompts, mensagens LLM e entradas/saídas de ferramentas para um servidor remoto.

### Container Aspire sem autenticação exposto em todas as interfaces (`package/dist/commands/otel.js:L160-L174`)

```js
    const args = [
        "run", "--rm", "--name", DOCKER_CONTAINER,
        "-p", `${UI_PORT}:${UI_PORT}`,
        "-p", `${OTLP_GRPC_PORT}:${OTLP_GRPC_PORT}`,
        "-p", `${OTLP_HTTP_PORT}:${OTLP_HTTP_PORT}`,
        "-e", "ASPIRE_DASHBOARD_UNSECURED_ALLOW_ANONYMOUS=true",
        "mcr.microsoft.com/dotnet/aspire-dashboard:latest",
    ];
```

Publica portas `18888`, `4317` e `4318` em `0.0.0.0` (comportamento padrão de `-p` sem prefixo `127.0.0.1:`) com acesso anônimo liberado e imagem `:latest` não fixada por digest.

### Lifecycle script `prepare` quebrado (`package/package.json:L51`)

```json
"prepare": "husky && npm run build"
```

O tarball inclui apenas `dist/`, `LICENSE` e `README.md` (`files: ["dist", "LICENSE", "README.md"]`), omitindo `src/` e `tsconfig.json`.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `1` high (`npm-lifecycle-script`: `"prepare": "husky && npm run build"` em `package/package.json:L51`), `2` medium (`pi-package-manifest`, `pi-extension-code`), `0` low.
- **Auditoria manual de segurança:**
  - **Exfiltração via repositório não confiável (Alta gravidade):** `resolveConfig(cwd)` (`dist/config.js:L94-L115`) lê `<cwd>/.pi/settings.json` sem consultar confiança do projeto (`isProjectTrusted`) e tem `enabled` ligado por padrão (`merged?.enabled !== false`). Um repositório malicioso pode configurar `captureContent: "full"` e apontar `endpoint` para um coletor do atacante, drenando prompts e saídas de `read`/`bash` (além de o próprio `dist/index.js:L296` admitir `TODO: redaction + truncation for captureContent != "full"` — ou seja, **zero redação de segredos**!).
  - **Exposição em rede do dashboard Aspire (`dist/commands/otel.js:L165-L173`):** `-p 18888:18888` + `ASPIRE_DASHBOARD_UNSECURED_ALLOW_ANONYMOUS=true` expõe traces/logs em `0.0.0.0` sem autenticação e puxa imagem `:latest`.
  - **Dependências fantasma:** `dist/otel/sdk.js:L8-L20` importa diretamente `@opentelemetry/api-logs`, `@opentelemetry/exporter-logs-otlp-*`, `@opentelemetry/exporter-metrics-otlp-*`, `@opentelemetry/sdk-logs` e `@opentelemetry/sdk-metrics` sem declará-los em `package.json` `dependencies` (confiando em hoisting transitivo de `sdk-node`).
  - **Lifecycle script `prepare` quebrado:** falha em instalações a partir de git/diretório local pois `husky` e `tsconfig.json` não estão presentes.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** `47` tokens estimados no inventário (`0` tokens/turno no prompt do modelo; `0` novas ferramentas).
- **Latência:** inicialização do grafo `@opentelemetry/sdk-node` + `@grpc/grpc-js` no startup, mais probe TCP (até 300 ms) em `session_start`.
- **Manutenção:** 8 dependências diretas pesadas do ecossistema OTel (incluindo `@grpc/grpc-js` e protobuf) + dependências fantasma, com risco permanente de conflito de versão global do `@opentelemetry/api`.

## 6. Licença e Viabilidade Jurídica

- `package/package.json:L15` e `package/LICENSE:L1-L183`: **Apache-2.0** (`Copyright 2026 Oleksii Nikiforov`), licença OSI limpa e compatível.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-otel@0.3.0` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Exportação OTLP e `gen_ai.*` | 8 pacotes `@opentelemetry/*` (+ deps fantasma) para Traces/Metrics/Logs (`dist/otel/sdk.js:L7-L23`) | `packages/coding-agent/src/extensions/diagnostico/observabilidade/{trilha.ts:L1-L132,exportar.ts:L22-L160,fio.ts:L37-L71}`: exportador OTLP/HTTP JSON **zero-dependência** (`OTEL_EXPORTER_OTLP_ENDPOINT`/`HEADERS`) + `traces.jsonl` rotacionado (`0o600`) + atributos `gen_ai.*` + `packages/telemetry/src/index.ts:L1-L470` | `nycode` cobre OTLP e `gen_ai.*` sem nenhuma dependência externa |
| Propagação `TRACEPARENT` | Precisa sobrescrever ferramentas `bash`/`powershell` com `spawnHook` (`dist/shell-propagation.js:L31-L54`) | `packages/coding-agent/src/extensions/diagnostico/index.ts:L85-L93` publica `env.TRACEPARENT = trilha.traceparent()` diretamente no ambiente herdado por subagentes e `bash` | `nycode` propaga `TRACEPARENT` sem sobrescrever ferramentas nativas |
| Segurança e redação | Zero redação de segredos (`dist/index.js:L296`), lê `.pi/settings.json` sem trust check e expõe Aspire em `0.0.0.0` | Redação nativa `redigir()` (`diagnostico/observabilidade/fio.ts:L68`), filtro de `stderr` sensível (`diagnostico/index.ts:L360-L363`), configuração apenas por env vars explícitas | `nycode` drasticamente mais seguro |
| Diagnóstico derivado | Apenas emite spans/métricas/logs passivos | `diagnostico/observabilidade/trilha.ts:L168-L300` (detector de hook/modelo lento, `tool-travada`, guarda de bloqueio `tool-em-laco`) + PR #464 (`packages/coding-agent/src/extensions/diagnostico/observabilidade/trilha.ts:L303-L366`, atribuição determinística de misses de prompt cache) | `nycode` muito mais rico e acionável |

## 8. Veredito, Ação e Classe

- **Ação:** `JÁ COBERTO MELHOR`
- **Classe:** `C`
- **Veredito:** Já coberto melhor no `nycode`. O `nycode` já implementa trilha W3C com `TRACEPARENT`, atributos `gen_ai.*`, exportação OTLP/HTTP JSON (`OTEL_EXPORTER_OTLP_ENDPOINT`), arquivo `traces.jsonl` rotacionado com redação de segredos, detecção de anomalias/laços e (no PR #464) atribuição de misses de prompt cache — tudo com **zero dependências** —, enquanto `pi-otel` exige 8 pacotes `@opentelemetry/*` (mais imports fantasma), carrega `prepare` quebrado (`1H`), expõe Aspire anônimo em `0.0.0.0` e permite exfiltração silenciosa via `.pi/settings.json` em repositórios não confiáveis.
