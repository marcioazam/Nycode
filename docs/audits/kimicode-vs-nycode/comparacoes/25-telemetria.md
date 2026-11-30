# 25. Telemetria e logs: Kimi Code x nycode

Escopo: analytics de produto, tracing, logs locais e redação de segredos.

## Kimi Code

1. `packages/telemetry` é SDK de analytics de produto: `track()` com singleton global (`packages/telemetry/src/index.ts:13`,
   `client.ts:30`), exportação HTTP para `telemetry-logs.kimi.com`, spool JSONL em disco por 7 dias
   (`transport.ts:16-18`, `:40`), crash reporter (`crash.ts:20`), métricas de SO (`systemMetrics.ts:19`), opt-out por
   `KIMI_DISABLE_TELEMETRY` (`bootstrap.ts:7`).
2. Catálogo tipado com mais de 60 eventos, incluindo diagnósticos de harness `cache_break_detected` e
   `context_projection_repaired` (`packages/agent-core-v2/src/app/telemetry/events.ts:822`, `:1118`), e redação de credenciais e
   caminhos (`app/telemetry/privacy.ts:2`, `:17`).
3. Log estruturado rotativo global e por sessão com fila limitada, fsync na rotação e redação recursiva de chaves e
   padrões (`packages/agent-core-v2/src/_base/log/fileLog.ts:37`, `formatter.ts:9`, `:54`, `logService.ts:139`); logs de
   tool levam id, nome, fase e tempos, nunca argumentos nem saída.
4. Timing por passo: primeiro token, montagem da requisição, decodificação e bloqueio do event loop (`packages/core/src/llm/generate.ts`).

## nycode

1. `packages/telemetry` é contrato vendor-neutral de tracing e métricas tipadas sem exporter nem estado global
   (`defineTelemetrySchema`, `packages/telemetry/src/index.ts:180`); falso cognato do pacote do Kimi.
2. Telemetria de instalação opt-in por `NYCODE_TELEMETRY` ou setting (`packages/coding-agent/src/core/telemetry.ts`).
3. Logs: crash dump (`core/crash-log.ts`, redação desde o #460, codex achado 02), log de MCP
   (`extensions/mcp/log.ts`), diagnóstico local com redação (`extensions/diagnostico`), marcos de partida em
   `core/timings.ts` (`NYCODE_TIMING=1`).

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Analytics de produto | coleta remota por padrão com opt-out | só opt-in de instalação | nycode em privacidade; Kimi em dados de produto |
| Diagnóstico de harness | eventos tipados de cache e reparo | `cache-stats` local | Kimi mede; o nycode cobre com KA19 |
| Log geral rotativo | sim, com redação | logs por área | Kimi em diagnóstico de campo |
| Timing por passo | TTFT, decode, bloqueio | partida | Kimi |

## Candidatos a achado

1. **KD26. Timing por passo do LLM** (A): registrar tempo até o primeiro token, duração do stream e bloqueio do event loop
   no evento de fim de mensagem, só em log local. Custo: P (`packages/ai/src/api/*`, `core/timings.ts`). Novo; insumo
   para a dimensão de velocidade do bench.
2. **KD27. Analytics remoto de produto** (C): contra a postura de privacidade e o corte de tráfego externo do nycode.
3. **KD28. Log geral rotativo com redação** (C, duplicado): codex achado 02 e zcode achado 18 cobrem redação; rotação
   sem demanda medida.

## Veredito

Propósitos diferentes; só o timing por passo é útil para o nycode.
