# Ficha 23 — @agimon-ai/doompi-telemetry (0.0.1-alpha.106)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@agimon-ai/doompi-telemetry` (`0.0.1-alpha.106`)
- **Slug de auditoria**: `23-agimon-ai-doompi-telemetry`
- **Ranking / Score (R2)**: `#23` / `55.26` (categoria `observabilidade-telemetria`)
- **Repositório / Git HEAD**: `AgiFlow/doompi` / `c3f057ab58`
- **Integridade do tarball**: `tarball_sha256: 78248f2294378870fbd65231404008ea20cce55acbce955ca698d69b0f4451d3` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `47` arquivos no tarball / `47` extraídos (`3` arquivos de código de entrada `dist/index.{mjs,cjs}` + `dist/telemetry.{mjs,cjs}` contabilizados como `77` LOC no inventário; `1` doc `README.md`; `43` chunks bundlados/sourcemaps/declarações em `dist/` incluindo `logSinkTelemetry-*.mjs`, `node-*.mjs`, `compat-*.mjs`, `execAsync-*.mjs`, `getMachineId-*.mjs` e `LICENSE`/`package.json`).
- **Dependências npm**: `2` (`@agimon-ai/log-sink-mcp`, `@opentelemetry/api`)
- **Lifecycle scripts**: nenhum (`package.json:67-73`)
- **Base auditada**: `~/source/pi-ext-ref-r2/23-agimon-ai-doompi-telemetry/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json`, `README.md`, `dist/index.mjs`, `dist/telemetry.mjs`, `dist/index-D-IyeArk.d.mts`, `dist/logSinkTelemetry-Cj_UhFWQ.mjs`, `dist/getMachineId-linux-CK0v50qE.mjs`, `dist/execAsync-DZStn3A6.mjs` e inspecionado `dist/node-DBmt0UTb.mjs` (início e fim, evidenciando o bundle interno de parser YAML, Zod v4 e registry SQLite `~/.port-registry/ports.turso.sqlite`). Equivalentes lidos no `nycode`: `packages/telemetry/src/index.ts:1-80` e listagem de `packages/telemetry/src/` e `packages/coding-agent/src/extensions/diagnostico/observabilidade/`.

## 2. Função, Arquitetura e Superfície Pi

**Não é uma extensão Pi.** O próprio `README.md:7-8` declara: *"This is a library, not a Pi extension. It has no Pi manifest or Pi peer dependency"*.

- **Entrypoint Pi**: nenhum (`package.json` não possui seção `pi`, `register_tool_calls: 0`, `register_command_calls: 0`, `hook_events: []`).
- **Função**: biblioteca utilitária em estágio alpha (`0.0.1-alpha.106`) da distribuição DoomPi que envolve `@agimon-ai/log-sink-mcp` e `@opentelemetry/api`, expondo `createDoomTelemetry`, `sanitizeTelemetryAttributes`, `createTelemetryHeaders` e `subscribeTelemetryRecords`.
- **Arquitetura bundlada**: apesar de ter uma fachada minúscula (`logSinkTelemetry-*.mjs`), o chunk `dist/node-DBmt0UTb.mjs` (~397 KiB minificado) carrega dependências internas da stack Agimon: parser YAML completo, runtime Zod v4, um alocador de portas SQLite em `~/.port-registry/ports.turso.sqlite`, e chunks de fingerprinting de máquina (`getMachineId-{linux,darwin,win,bsd}` + `execAsync`).

## 3. Trechos Técnicos Relevantes

Sanitização por allowlist/denylist e hash FNV-1a de identificadores (`dist/logSinkTelemetry-Cj_UhFWQ.mjs:1`, resumo estrutural):

```ts
// dist/logSinkTelemetry-Cj_UhFWQ.mjs:1
// Bloqueia chaves contendo prompt/message/content/payload/command/cwd/path/file/secret/authorization/env
// Hasheia chaves terminadas em id/session/trace/span com FNV-1a 32-bit (`id_xxxxxxxx`)
// Desliga via AGENT_TELEMETRY_DISABLED / OTEL_SDK_DISABLED e vira no-op sem endpoint
```

Leitura de machine-id e wrapper `child_process.exec` empacotados nos chunks de `dist/` (`dist/getMachineId-linux-CK0v50qE.mjs:1` e `dist/execAsync-DZStn3A6.mjs:1`):

```js
// dist/getMachineId-linux-CK0v50qE.mjs:1
for (let e of ['/etc/machine-id', '/var/lib/dbus/machine-id'])
  return (await fs.promises.readFile(e, { encoding: 'utf8' })).trim();
```

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `0` MEDIUM, `0` LOW (não disparou alertas de extensão Pi por não declarar manifesto `pi`).
- **Inspeção manual**:
  - Os bundles minificados em `dist/` contêm `execAsync` (`child_process.exec`), leitores de machine-id por SO (`/etc/machine-id`, `getMachineId-darwin`, `getMachineId-win`) e criação de banco SQLite em `~/.port-registry/ports.turso.sqlite` herdados de `@agimon-ai/log-sink-mcp` / OpenTelemetry resource detectors.
  - Pacote em pré-lançamento `0.0.1-alpha.106` sem código-fonte `src/` publicado (apenas `dist/` minificado), dificultando auditoria de cadeia de suprimentos.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `0` (não é extensão Pi, sem tools nem prompts).
- **Latência**: carga dinâmica de `dist/node-*.mjs` + probes HTTP de descoberta de endpoint Log Sink + inicialização SQLite se acionado.
- **Manutenção**: ruim — contrato explicitamente instável (*alpha*), acoplado ao ecossistema proprietário `@agimon-ai/log-sink-mcp`, sem `src/` no tarball e com dependências pesadas bundladas.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:22`).
- **Viabilidade**: compatível juridicamente, mas sem utilidade técnica para o `nycode`.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `@agimon-ai/doompi-telemetry` 0.0.1-alpha.106 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Camada de telemetria host-neutral | Wrapper alpha sobre `@agimon-ai/log-sink-mcp` + `@opentelemetry/api` | `packages/telemetry/src/{index.ts,memory.ts,metrics.ts,noop.ts,render.ts}` (`index.ts:1-80`, zero deps externas, spans/traces/métricas/propagação) | `nycode` muito superior |
| Observabilidade de sessão/cache | Não integra com Pi | `packages/coding-agent/src/extensions/diagnostico/observabilidade/{trilha.ts,fio.ts,exportar.ts}` + PR #464 Achado 12 (`cache-miss`) | `nycode` muito superior |
| Integração Pi | Inexistente (`pi: {}`) | Nativa em todo o monorepo | Não aplicável |

## 8. Veredito, Ação e Classe

- **Veredito**: `REJEITAR`.
- **Ação**: Nenhuma alteração no `nycode`. Não é sequer uma extensão Pi, está em versão `0.0.1-alpha.106`, publica apenas `dist/` minificado com `execAsync`/machine-id/port-registry bundlados, e o `nycode` já possui `packages/telemetry/` (zero dependências, tipado, completo) e `extensions/diagnostico/observabilidade/`.
- **Classe**: `C`.
