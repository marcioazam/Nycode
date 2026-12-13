# Changelog

## [Unreleased]

### Breaking Changes

- Operational span attributes carry the `nycode.` namespace, as the OpenTelemetry naming guidance recommends for names that are not semantic conventions: `retry.*` is now `nycode.retry.*`, `skill.*` is `nycode.skill.*` and `sandbox.*` is `nycode.sandbox.*` in `createRetrySpanAttributes`, `createSkillInvocationAttributes`, `createSandboxOutcomeAttributes` and `OPERATIONAL_TELEMETRY_SCHEMA`; `http.response.status_code` keeps its convention name. Backends that filter or group on the old names must use the new ones (telemetry audit, C2)
- Removed 7 types from the public entry points that no code, example or doc in the repository imported through them; the list per entry point is in `docs/audits/zero-legado-2026-12-08/d6-exports.tsv`
- `toOtlpTraces` writes a span without `status` as Unset (`code: 0`), the OTLP default, instead of Ok (`code: 1`); pass `status: { code: 1 }` to keep Ok

### Fixed

- `renderTrace` escapes bidi controls (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069) and the line and paragraph separators (U+2028, U+2029) as `\uXXXX`, so text from another process cannot reorder or split a rendered line
- `toOtlpMetrics` and `encodeOtlpMetrics` leave the histogram point `sum` out when a negative value was recorded (a negative `min`, or a negative total), as metrics.proto requires; `OtlpHistogramDataPoint.sum` is now optional
- `parseOtelResourceAttributes` discards the whole `OTEL_RESOURCE_ATTRIBUTES` value and reports it once per process and value with `process.emitWarning` (skipped where `process` does not exist, such as browsers and workers, so the parser still never throws) when a key or value has an invalid percent-encoding, as the OpenTelemetry Resource SDK spec asks; before, the raw text was kept (`key=100%bad` gave `{ key: "100%bad" }`)
### Added

- `encodeOtlpTraces`, `encodeOtlpMetrics` and `encodeOtlpLogs`: OTLP/HTTP binary (`application/x-protobuf`) encoding of the `toOtlp*` payloads per opentelemetry-proto v1.12.0, without a protobuf dependency
- `toOtlpMetrics` takes `{ temporality: "delta" | "cumulative" }` (default delta); `OtlpLogRecord.eventName` is written as the LogRecord `eventName`

### Changed

- `toOtlpTraces`, `toOtlpMetrics` and `toOtlpLogs` return typed payloads (`OtlpTracesData`, `OtlpMetricsData`, `OtlpLogsData`) instead of `object`

## [2.1.0] - 2026-12-08

### Added

- Added OTLP/HTTP JSON serializers (`toOtlpTraces`, `toOtlpMetrics`, `toOtlpLogs`, `parseOtelResourceAttributes`, `parseOtelHeaders`) re-exported from `@nycode/telemetry/render`
- Operational span attributes for retry, skill invocation and sandbox outcome (`createRetrySpanAttributes`, `createSkillInvocationAttributes`, `createSandboxOutcomeAttributes`) plus `OPERATIONAL_TELEMETRY_SCHEMA`

### Changed

- `toOtlpMetrics` exports a histogram that has no per-bucket counts (or whose counts do not fit its boundaries) as one `(-inf, +inf)` bucket with no `explicitBounds`, instead of placing the whole count in the overflow bucket of the declared boundaries

### Fixed

- `recordStructuredSpan` no longer drops `http.response.status_code`, `sandbox.exit_code` and other `status`/`exit` code attributes as sensitive; a `code` key is still dropped
- Operational labels (`createRetrySpanAttributes`, `createSkillInvocationAttributes`, `createSandboxOutcomeAttributes`, `recordStructuredSpan`) strip C1 control characters and are never cut inside a surrogate pair; `recordStructuredSpan` generates an id when the given `id`, `traceId` or `parentId` is empty after sanitization
- `renderTrace` escapes DEL and C1 control characters in attribute values (JSON escapes only C0), omits attributes whose value is `undefined`, and renders the spans of a parent cycle instead of dropping them
- OTLP serializers keep the microsecond resolution of times instead of truncating to whole milliseconds, write integers outside the safe range as doubles instead of an exponent-form `intValue`/`asInt`, and write non-finite bucket counts as `0`
- `InMemoryTelemetryContext.findTraces({ limit: 0 })` returns an empty page instead of throwing
- `InMemoryTelemetryContext.findTraces` rejects a `cursor` it did not issue (`Invalid trace cursor`) instead of reading `null` as no cursor and other shapes as an empty page

## [2.0.3] - 2026-11-26

## [2.0.2] - 2026-11-23

## [2.0.1] - 2026-11-23

## [2.0.0] - 2026-11-21

## [1.8.0] - 2026-12-03

## [1.7.0] - 2026-11-27

## [1.6.1] - 2026-11-25

## [1.6.0] - 2026-11-20

## [1.5.2] - 2026-11-10

## [1.5.1] - 2026-11-09

### Added

- `telemetryNow()`, the span clock: wall-clock milliseconds at microsecond resolution from `performance.now()` anchored to `Date.now()`, anchored anew when the two part by more than 10 ms. The in-memory adapter stamps span starts with it (span times rounded to the microsecond), and `renderTrace` prints lengths of time to the microsecond.

### Fixed

- `renderTrace` escapes control characters (C0, C1, DEL) as `\uXXXX` in span and event names, trace and span ids of links, attribute keys and error names and messages, so ids taken from another process's carrier never reach a terminal or viewer raw.

## [1.5.0] - 2026-11-02

### Fixed

- The package root and `./testing` exports have a `source` condition, like `./render`, so workspace tests that resolve with `source` (Durable's and pi-env's, as the Environments workflow runs them) work without a build.

## [1.4.0] - 2026-10-21

### Breaking Changes

- Adapters trust typed instrumentation inputs; behavior for malformed values is unspecified. Carrier extraction checks required string identities, without validating their format.
- Adapters must implement `TelemetrySpan.addLink()`. Normalized span snapshots include carrier-shaped context and parent identities and ordered links.
- Adapters with optional metric or propagation capabilities must carry them through `TelemetryContext.metrics` and `TelemetryContext.propagation` on roots, spans, and extracted parents.

### Added

- Opaque string-map carriers and optional `TelemetryPropagation` injection/extraction, with passive root fallback for absent or invalid carriers and shared `NOOP_TELEMETRY_PROPAGATION`.
- Initial `SpanOptions.links` and late `span.addLink()` with context targets and optional attributes, including settled target spans and extracted remote parents.
- Optional `TelemetryMetrics` counters, up-down counters, and histograms with boundary hints and exemplar contexts, plus shared `NOOP_TELEMETRY_METRICS` instruments.
- Optional context capability members, populated by the no-op and in-memory adapters and checked by adapter conformance.
- `NOOP_TELEMETRY_CONTEXT` is typed as `TelemetrySpan`, matching the shared inert span it provides.
- Metric schema definitions and `createTypedMetrics()` with exact instrument names, kinds, and required/optional low-cardinality attributes.
- In-memory propagation across processes, link and measurement snapshots, and adapter conformance cases for propagation, links, and optional metrics.
- `StoredSpan`, `StoredTrace`, and `TelemetryStore` define backend-independent trace discovery, trace retrieval, and metric queries. `@earendil-works/pi-telemetry/render` exports `renderTrace()` for plain-text span trees with attributes, durations, errors, events, and cross-trace links; merged spans are deduplicated by ID and links are never followed.

## [1.3.0] - 2026-10-15

## [1.2.0] - 2026-10-12

## [1.1.0] - 2026-10-07

## [1.0.4] - 2026-10-05

## [1.0.3] - 2026-10-05

## [1.0.2] - 2026-10-04

## [1.0.1] - 2026-10-03

## [1.0.0] - 2026-10-01

## [0.99.2] - 2026-09-30

## [0.99.1] - 2026-09-29

## [0.99.0] - 2026-09-29

## [0.87.1] - 2026-09-22

## [0.87.0] - 2026-09-21

## [0.86.1] - 2026-09-20

## [0.86.0] - 2026-09-19

## [0.85.1] - 2026-09-05

## [0.85.0] - 2026-09-04

## [0.84.4] - 2026-08-28

## [0.84.3] - 2026-08-24

## [0.84.2] - 2026-08-14

## [0.84.1] - 2026-08-07

## [0.84.0] - 2026-08-06

### Added

- Added the callback-based telemetry context contract, shared no-op context, deterministic in-memory reference adapter, reusable adapter conformance suite, typed serializable schema utilities, and multi-schema typed span starters with explicit child propagation.
