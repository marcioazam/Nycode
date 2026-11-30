import type { AttributeValue, SpanAttributes, StoredMetric } from "./index.ts";

export interface OtlpScopeInfo {
	readonly name: string;
	readonly version?: string;
}

export interface OtlpSpanEventInput {
	readonly name: string;
	readonly timeMs: number;
	readonly attributes?: Readonly<SpanAttributes>;
}

export interface OtlpSpanInput {
	readonly traceId: string;
	readonly spanId: string;
	readonly parentSpanId?: string;
	readonly name: string;
	readonly kind?: number;
	readonly startTimeMs: number;
	readonly endTimeMs: number;
	readonly attributes?: Readonly<SpanAttributes>;
	readonly status?: { readonly code: 0 | 1 | 2; readonly message?: string };
	readonly events?: readonly OtlpSpanEventInput[];
}

export interface OtlpMetricInput extends StoredMetric {
	readonly description?: string;
	readonly startTimeMs?: number;
	readonly endTimeMs?: number;
	readonly boundaries?: readonly number[];
	readonly bucketCounts?: readonly number[];
}

export interface OtlpLogRecord {
	readonly timeMs: number;
	readonly observedTimeMs?: number;
	readonly severityNumber?: number;
	readonly severityText?: string;
	readonly body: string;
	readonly attributes?: Readonly<SpanAttributes>;
	readonly traceId?: string;
	readonly spanId?: string;
}

type OtlpAnyValue =
	| { readonly stringValue: string }
	| { readonly intValue: string }
	| { readonly doubleValue: number }
	| { readonly boolValue: boolean }
	| { readonly arrayValue: { readonly values: readonly OtlpAnyValue[] } };

interface OtlpKeyValue {
	readonly key: string;
	readonly value: OtlpAnyValue;
}

const DEFAULT_SCOPE: OtlpScopeInfo = { name: "nycode.telemetry" };

function msToUnixNano(ms: number): string {
	const safe = Number.isFinite(ms) ? Math.trunc(ms) : 0;
	return (BigInt(safe) * 1_000_000n).toString();
}

function toAnyValue(value: AttributeValue): OtlpAnyValue {
	if (typeof value === "boolean") return { boolValue: value };
	if (typeof value === "number") {
		if (!Number.isFinite(value)) return { stringValue: String(value) };
		return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
	}
	if (typeof value === "string") return { stringValue: value };
	return { arrayValue: { values: value.map((item) => toAnyValue(item)) } };
}

function toKeyValues(attributes: Readonly<SpanAttributes> | undefined): OtlpKeyValue[] {
	if (!attributes) return [];
	const out: OtlpKeyValue[] = [];
	for (const [key, value] of Object.entries(attributes)) {
		if (value === undefined) continue;
		out.push({ key, value: toAnyValue(value) });
	}
	return out;
}

function formatScope(scope: OtlpScopeInfo | undefined): OtlpScopeInfo {
	const target = scope ?? DEFAULT_SCOPE;
	return target.version !== undefined ? { name: target.name, version: target.version } : { name: target.name };
}

function decodePercent(raw: string): string {
	if (!raw.includes("%")) return raw;
	try {
		return decodeURIComponent(raw);
	} catch {
		return raw;
	}
}

/** Parse W3C/OTel `OTEL_RESOURCE_ATTRIBUTES` (`k1=v1,k2=v2`, percent-decoded). */
export function parseOtelResourceAttributes(raw: string | undefined): Record<string, string> {
	const out: Record<string, string> = {};
	if (!raw) return out;
	for (const pair of raw.split(",")) {
		const eq = pair.indexOf("=");
		if (eq <= 0) continue;
		const key = decodePercent(pair.slice(0, eq).trim());
		if (!key) continue;
		const value = decodePercent(pair.slice(eq + 1).trim());
		out[key] = value;
	}
	return out;
}

/** Parse OTel `OTEL_EXPORTER_OTLP_HEADERS` (`k1=v1,k2=v2`, percent-decoded values). */
export function parseOtelHeaders(raw: string | undefined): Record<string, string> {
	const out: Record<string, string> = {};
	if (!raw) return out;
	for (const pair of raw.split(",")) {
		const eq = pair.indexOf("=");
		if (eq <= 0) continue;
		const key = pair.slice(0, eq).trim();
		if (!key) continue;
		out[key] = decodePercent(pair.slice(eq + 1).trim());
	}
	return out;
}

/** Serialize spans into an OTLP/HTTP JSON `TracesData` payload. */
export function toOtlpTraces(
	spans: readonly OtlpSpanInput[],
	resource: Readonly<Record<string, AttributeValue>>,
	scope?: OtlpScopeInfo,
): object {
	return {
		resourceSpans: [
			{
				resource: { attributes: toKeyValues(resource) },
				scopeSpans: [
					{
						scope: formatScope(scope),
						spans: spans.map((span) => ({
							traceId: span.traceId,
							spanId: span.spanId,
							...(span.parentSpanId ? { parentSpanId: span.parentSpanId } : {}),
							name: span.name,
							kind: span.kind ?? 1,
							startTimeUnixNano: msToUnixNano(span.startTimeMs),
							endTimeUnixNano: msToUnixNano(span.endTimeMs),
							attributes: toKeyValues(span.attributes),
							...(span.events && span.events.length > 0
								? {
										events: span.events.map((event) => ({
											name: event.name,
											timeUnixNano: msToUnixNano(event.timeMs),
											attributes: toKeyValues(event.attributes),
										})),
									}
								: {}),
							status:
								span.status !== undefined
									? span.status.message !== undefined
										? { code: span.status.code, message: span.status.message }
										: { code: span.status.code }
									: { code: 1 },
						})),
					},
				],
			},
		],
	};
}

function buildNumberDataPoint(metric: OtlpMetricInput): object {
	const startTimeMs = metric.startTimeMs ?? metric.intervalMs;
	const endTimeMs = metric.endTimeMs ?? startTimeMs;
	const safeSum = Number.isFinite(metric.sum) ? metric.sum : 0;
	const isInt = metric.kind !== "histogram" && Number.isInteger(safeSum);
	return {
		attributes: toKeyValues(metric.attributes),
		startTimeUnixNano: msToUnixNano(startTimeMs),
		timeUnixNano: msToUnixNano(endTimeMs),
		...(isInt ? { asInt: String(safeSum) } : { asDouble: safeSum }),
	};
}

function buildHistogramDataPoint(metric: OtlpMetricInput): object {
	const startTimeMs = metric.startTimeMs ?? metric.intervalMs;
	const endTimeMs = metric.endTimeMs ?? startTimeMs;
	const safeCount = Number.isFinite(metric.count) && metric.count >= 0 ? Math.trunc(metric.count) : 0;
	const safeSum = Number.isFinite(metric.sum) ? metric.sum : 0;
	const explicitBounds = (metric.boundaries ?? []).filter((b) => Number.isFinite(b));
	const bucketCounts =
		metric.bucketCounts && metric.bucketCounts.length === explicitBounds.length + 1
			? metric.bucketCounts.map((c) => String(Math.max(0, Math.trunc(c))))
			: Array.from({ length: explicitBounds.length + 1 }, (_v, idx) =>
					idx === explicitBounds.length ? String(safeCount) : "0",
				);
	return {
		attributes: toKeyValues(metric.attributes),
		startTimeUnixNano: msToUnixNano(startTimeMs),
		timeUnixNano: msToUnixNano(endTimeMs),
		count: String(safeCount),
		sum: safeSum,
		...(Number.isFinite(metric.min) ? { min: metric.min } : {}),
		...(Number.isFinite(metric.max) ? { max: metric.max } : {}),
		explicitBounds,
		bucketCounts,
	};
}

/** Serialize metrics into an OTLP/HTTP JSON `MetricsData` payload. */
export function toOtlpMetrics(
	metrics: readonly OtlpMetricInput[],
	resource: Readonly<Record<string, AttributeValue>>,
	scope?: OtlpScopeInfo,
): object {
	const groups = new Map<
		string,
		{
			name: string;
			kind: OtlpMetricInput["kind"];
			unit?: string;
			description?: string;
			items: OtlpMetricInput[];
		}
	>();
	for (const metric of metrics) {
		const groupKey = `${metric.kind}\0${metric.name}\0${metric.unit ?? ""}`;
		let group = groups.get(groupKey);
		if (!group) {
			group = {
				name: metric.name,
				kind: metric.kind,
				unit: metric.unit,
				description: metric.description,
				items: [],
			};
			groups.set(groupKey, group);
		}
		if (!group.description && metric.description) group.description = metric.description;
		group.items.push(metric);
	}

	const serializedMetrics: object[] = [];
	for (const group of groups.values()) {
		const base = {
			name: group.name,
			...(group.description ? { description: group.description } : {}),
			...(group.unit ? { unit: group.unit } : {}),
		};
		if (group.kind === "histogram") {
			serializedMetrics.push({
				...base,
				histogram: {
					dataPoints: group.items.map(buildHistogramDataPoint),
					aggregationTemporality: 1,
				},
			});
		} else {
			serializedMetrics.push({
				...base,
				sum: {
					dataPoints: group.items.map(buildNumberDataPoint),
					aggregationTemporality: 1,
					isMonotonic: group.kind === "counter",
				},
			});
		}
	}

	return {
		resourceMetrics: [
			{
				resource: { attributes: toKeyValues(resource) },
				scopeMetrics: [
					{
						scope: formatScope(scope),
						metrics: serializedMetrics,
					},
				],
			},
		],
	};
}

/** Serialize log records into an OTLP/HTTP JSON `LogsData` payload. */
export function toOtlpLogs(
	logs: readonly OtlpLogRecord[],
	resource: Readonly<Record<string, AttributeValue>>,
	scope?: OtlpScopeInfo,
): object {
	return {
		resourceLogs: [
			{
				resource: { attributes: toKeyValues(resource) },
				scopeLogs: [
					{
						scope: formatScope(scope),
						logRecords: logs.map((record) => ({
							timeUnixNano: msToUnixNano(record.timeMs),
							observedTimeUnixNano: msToUnixNano(record.observedTimeMs ?? record.timeMs),
							...(record.severityNumber !== undefined ? { severityNumber: record.severityNumber } : {}),
							...(record.severityText !== undefined ? { severityText: record.severityText } : {}),
							body: { stringValue: record.body },
							attributes: toKeyValues(record.attributes),
							...(record.traceId ? { traceId: record.traceId } : {}),
							...(record.spanId ? { spanId: record.spanId } : {}),
						})),
					},
				],
			},
		],
	};
}
