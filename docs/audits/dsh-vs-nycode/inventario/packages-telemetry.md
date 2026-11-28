# Inventário `dsh`: `packages-telemetry`

Total: **7** arquivos (941 linhas; `codigo`: 5, `teste`: 2, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/telemetry/otel/src/event-log.ts` | codigo | `packages/coding-agent/src/extensions/diagnostico/observabilidade/exportar.ts` | [94L] Canal EventLogReporter com LoggerProvider, BatchLogRecordProcessor e shutdown cancelável (L40-94). |
| `packages/telemetry/otel/src/event-transport.ts` | codigo | `packages/coding-agent/src/extensions/diagnostico/observabilidade/exportar.ts` | [57L] Exportador HTTP OTLP createEventLogExporter sobre got com limite de 4 MiB e sem redirects (L16-57). |
| `packages/telemetry/otel/src/index.ts` | codigo | `packages/telemetry/src/index.ts` | [35L] Serviço Cordis OTel criando canais isolados createEventReporter e createSessionLogReporter (L13-31). |
| `packages/telemetry/otel/src/session-log.ts` | codigo | `packages/coding-agent/src/extensions/diagnostico/observabilidade/exportar.ts` | [228L] Pipeline SessionLogReporter e SessionLogProcessor limitando lotes em 4 MB serializados (L72-228). |
| `packages/telemetry/otel/src/transport.ts` | codigo | `packages/coding-agent/src/extensions/diagnostico/observabilidade/exportar.ts` | [61L] Configuração createLogExporter e logTransportOptions isolando headers e agente HTTP por coletor (L26-61). |
| `packages/telemetry/otel/tests/event-log.spec.ts` | teste | `packages/telemetry/src/` | [150L] Testes Vitest de EventLogReporter para cancelamento, redirects e limite de 4 MiB. |
| `packages/telemetry/otel/tests/session-log.spec.ts` | teste | `packages/telemetry/src/` | [316L] Testes Vitest de SessionLogReporter para loteamento por bytes e limites OTLP. |
