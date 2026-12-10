# Observability

Nycode records what happens in a session as OpenTelemetry-shaped data: spans for prompts, turns, tool calls, model calls and hooks, metrics for tokens, cost and durations, and log records for model calls. Everything stays on your machine unless you point it at an OpenTelemetry collector.

- **Local by default.** Spans go to `~/.nycode/agent/diag/traces.jsonl` (OTLP/JSON, one `TracesData` per line) and problems to `~/.nycode/agent/diag/diag.jsonl`. Nothing leaves the machine until an OTLP endpoint is set.
- **Content off.** Prompts, tool arguments, tool output and model text are never exported. Spans carry names, sizes, ids, token counts, costs and timings; error messages are redacted before they are stored or sent.
- **Off switch.** `NYCODE_DIAG=0` turns all of it off, including the footer counter and `/diagnostico`.

Use `/diagnostico` (or `ctrl+e`) to browse recorded problems, `/diagnostico trace` to print the current trace id and file paths, and `/doctor` to check the setup, OTLP settings included.

## Trace model

Each prompt is one trace. When the agent starts working on a prompt, Nycode opens an `invoke_agent nycode` root span; turns, tool calls (`execute_tool <tool>`), model calls (`chat <provider>/<model>`), hooks and events up to the end of that prompt are its descendants.

| Span | Parent | Notable attributes |
|------|--------|--------------------|
| `invoke_agent nycode` | the honored `TRACEPARENT`, else none | `gen_ai.operation.name`, `gen_ai.agent.name`, `gen_ai.conversation.id` (the session id) |
| `turn` | the invocation | `nycode.turn.index` |
| `execute_tool <tool>` | the turn | `gen_ai.tool.name`, `gen_ai.tool.call.id`, `nycode.tool.duration_ms`; `nycode.tool.interrupted` when the prompt ended before the tool did |
| `chat <provider>/<model>` | the turn | `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.usage.*`, `nycode.usage.cost_usd`, `nycode.llm.time_to_first_token_ms` |
| `nycode.hook <event>` | the invocation | `nycode.hook.command`, `nycode.hook.exit_code`, `nycode.hook.duration_ms` |

Spans that happen outside a prompt (`session_start`, `model_select`, a hook between prompts) go under the honored `TRACEPARENT` if there is one, and otherwise each opens a trace of its own.

A failed span has status `ERROR`, the attribute `nycode.error.category` (`model`, `tool`, `permission`, `hook`, `mcp`, `budget` or `loop`) and `error.type` with the same value (`_OTHER` when there is no category).

Retries of a failed model call by the agent appear as further `chat` spans with an error status, one per attempt.

### Context propagation

Nycode uses the [W3C Trace Context](https://www.w3.org/TR/trace-context/) `traceparent` format everywhere:

- **Incoming.** A `TRACEPARENT` in Nycode's environment makes each prompt's root a child of that span, in print, JSON and RPC modes and in subagents. The interactive TUI ignores it, so a terminal that happens to carry one does not tie hours of work to someone else's trace.
- **Process environment.** While a prompt runs, `TRACEPARENT` in Nycode's own environment names its root span, so hooks and other children inherit it; afterwards it goes back to what it was.
- **Shell commands.** Commands run by the `bash` and `powershell` tools, foreground or `run_in_background`, get the `TRACEPARENT` of their own `execute_tool` span. A nested `nycode -p` or any OpenTelemetry-instrumented program they start joins the trace under that tool call.
- **Subagents.** A subagent child gets the `TRACEPARENT` of the `subagent` tool span and nests its prompts under it.
- **MCP servers.** When OTLP trace export is configured, MCP `tools/call` requests carry `params._meta.traceparent` (the key the MCP 2026-07-28 specification reserves) with the `execute_tool` span of that call. Without trace export nothing is sent, since the ids would reach a third-party server without any spans to match.

## Export to an OpenTelemetry collector

Set an endpoint to send spans, metrics and logs over OTLP/HTTP:

```bash
export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
nycode
```

Nycode appends `/v1/traces`, `/v1/metrics` and `/v1/logs` to the base endpoint; a per-signal endpoint is used as given. `traces.jsonl` keeps being written either way.

| Variable | Default | Meaning |
|----------|---------|---------|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | Base URL (`http` or `https`, no credentials in the URL) |
| `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT` | unset | Full URL for one signal |
| `OTEL_{TRACES,METRICS,LOGS}_EXPORTER` | `otlp` | `none` turns that signal's export off |
| `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_<SIGNAL>_PROTOCOL` | `http/protobuf` | `http/protobuf` or `http/json`; `grpc` is not supported and turns that signal's network export off with a warning |
| `OTEL_EXPORTER_OTLP_TIMEOUT`, `OTEL_EXPORTER_OTLP_<SIGNAL>_TIMEOUT` | `10000` | Milliseconds one export may take, retries included |
| `OTEL_EXPORTER_OTLP_COMPRESSION`, `OTEL_EXPORTER_OTLP_<SIGNAL>_COMPRESSION` | `none` | `gzip` or `none` |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_<SIGNAL>_HEADERS` | unset | `key=value,key2=value2`, percent-decoded |
| `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` | `cumulative` | `cumulative`, `delta` or `lowmemory` (delta for every Nycode instrument) |
| `OTEL_METRIC_EXPORT_INTERVAL` | `60000` | Milliseconds between metric exports |
| `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` | `nycode` | Resource attributes |
| `OTEL_SDK_DISABLED` | `false` | `true` stops all network export; `traces.jsonl` is still written |

The per-signal variable wins over the general one. An invalid value is replaced by its default and reported by `/doctor` and in `/diagnostico`. The TLS file variables (`OTEL_EXPORTER_OTLP_CERTIFICATE`, `..._CLIENT_KEY`, `..._CLIENT_CERTIFICATE`) are not supported; for a private certificate authority use Node.js's `NODE_EXTRA_CA_CERTS`.

For headers that expire, such as short-lived tokens, set `otelHeadersHelper` in `~/.nycode/agent/settings.json` (or managed settings) to a command that prints a JSON object of headers. Nycode runs it at most every 29 minutes, with a 5-second timeout; project settings cannot set it.

### Delivery

- Each request carries `User-Agent: Nycode-OTLP-Exporter-JavaScript/<version>`; a header you configure can replace it.
- A request that fails on the network or with HTTP 408, 429, 502, 503 or 504 is retried, up to 5 attempts, waiting what `Retry-After` says or else an exponential backoff (1 s, then ×1.5 per attempt, capped at 5 s, with random jitter that can halve each wait), and never past the export timeout. Other errors fail at once. Failures show up in `/diagnostico`, once per message; a message names the signal and the endpoint's origin, never its path or query string.
- A header that is not a valid HTTP header (a line break in the value, say) is left out of the request and reported by name only.
- A request body over 4 MiB before compression is dropped and reported.
- Spans and logs are sent at the end of each turn and prompt; metrics every `OTEL_METRIC_EXPORT_INTERVAL` (a period whose previous export is still running is skipped), when the session changes and at shutdown. The three signals are sent in parallel. Shutdown waits up to 2 seconds for sends still in flight; the local `traces.jsonl` is written before any of them.

## Metrics

| Metric | Type | Unit | Attributes |
|--------|------|------|------------|
| `nycode.session.count` | counter | `{session}` | `start_type`, `subagent` |
| `nycode.token.usage` | counter | `{token}` | `provider`, `model`, `token.type` (`input`, `output`, `cache_read`, `cache_creation_5m`, `cache_creation_1h`) |
| `nycode.cost.usage` | counter | `USD` | `provider`, `model`, `effort`, `subagent` |
| `nycode.api.errors` | counter | `{error}` | `provider`, `model`, `error.kind` |
| `nycode.tool.calls` | counter | `{call}` | `tool.name`, `is_error` |
| `nycode.tool.duration` | histogram | `s` | `tool.name`, `is_error`; buckets 0.01, 0.05, 0.2, 1, 5, 30 |
| `nycode.llm.duration` | histogram | `s` | `provider`, `model`; buckets 0.1, 0.5, 2, 5, 15, 60 |
| `nycode.llm.time_to_first_token` | histogram | `s` | `provider`, `model`; buckets 0.1, 0.5, 1, 2.5, 5, 10, 30 |

Metric series are cumulative by default and start over when the session changes, since the session id is part of the resource.

**Changed in this release:** `nycode.tool.duration_ms` and `nycode.llm.duration_ms` (milliseconds) became `nycode.tool.duration` and `nycode.llm.duration` (seconds, following the OpenTelemetry convention for durations); queries and dashboards need the new names and a factor of 1000. The default temporality changed from delta to cumulative; set `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=delta` to keep delta.

## Logs

Each model call produces one log record with the event name (`EventName`) `nycode.api_request`, or `nycode.api_error` when it failed. The body repeats the short name (`api_request`, `api_error`); attributes carry the provider, model, duration, token counts and cost, plus the redacted error. The record points at the call's `chat` span (`trace_id`, `span_id`).

## Local files

| File | Content | Limits |
|------|---------|--------|
| `~/.nycode/agent/diag/traces.jsonl` | Every closed span, as OTLP/JSON `TracesData` lines | `NYCODE_DIAG_TRACES_MAX_MB` total (default 72 MiB) over the file and two rotations |
| `~/.nycode/agent/diag/diag.jsonl` | Warnings and errors, with `trace_id` and `span_id` of the span that was active | Rotated |

Both files are created with owner-only permissions. Records written outside any span (a warning between prompts) carry no trace ids.

## Raw API bodies

`NYCODE_OTEL_RAW_API_BODIES=file:<dir>` saves each model request and response as JSON in `<dir>` (owner-only, never a symlink), with an `index.jsonl` that links each pair to its `chat` span. Thinking blocks are replaced by their size unless `NYCODE_OTEL_RAW_API_BODIES_INCLUDE_THINKING=1`, and `NYCODE_OTEL_RAW_API_BODIES_MAX_MB` caps the total. These files hold full prompts and answers: keep them out of shared storage.

## Diagnostics settings

| Variable | Default | Meaning |
|----------|---------|---------|
| `NYCODE_DIAG` | on | `0` turns diagnostics, tracing and export off |
| `NYCODE_DIAG_TRACES_MAX_MB` | `72` | Total size of `traces.jsonl` and its rotations |
| `NYCODE_DIAG_HOOK_LENTO_MS` | `2000` | A hook at least this slow is reported; `0` turns the rule off |
| `NYCODE_DIAG_MODELO_LENTO_MS` | `120000` | A model call at least this slow is reported |
| `NYCODE_DIAG_TOOL_TRAVADA_MS` | `600000` | A tool still running after this long is reported |
| `NYCODE_DIAG_TOOL_LACO_BLOQUEIO` | `6` | Identical tool calls with the same result after which the next one is blocked; `0` turns it off |

`/debug` writes the rendered screen and the session messages to the debug log, owner-only, with credentials redacted: inline tokens, `key=value` and JSON `"key": "value"` secrets, and every value whose JSON key names a secret (`password`, `api_key`, `token`, …). A screen line whose highlighting splits a secret from its key is written as plain text. The redaction is best effort: a token the screen wraps across two lines can escape it.
