import { describe, expect, it } from "vitest";
import {
	type OtlpLogRecord,
	type OtlpMetricInput,
	type OtlpSpanInput,
	parseOtelHeaders,
	parseOtelResourceAttributes,
	toOtlpLogs,
	toOtlpMetrics,
	toOtlpTraces,
} from "../src/render.ts";

describe("OTLP JSON serializers and OTel env parsers", () => {
	it("parses OTEL_RESOURCE_ATTRIBUTES with percent decoding and ignores malformed pairs", () => {
		expect(
			parseOtelResourceAttributes("service.name=my%20svc, deployment.environment=prod%2Fus-east-1, badpair, =empty"),
		).toEqual({
			"service.name": "my svc",
			"deployment.environment": "prod/us-east-1",
		});
		expect(parseOtelResourceAttributes(undefined)).toEqual({});
		expect(parseOtelResourceAttributes("key=100%bad")).toEqual({ key: "100%bad" });
	});

	it("parses OTEL_EXPORTER_OTLP_HEADERS with values containing '=' and percent-escapes", () => {
		expect(parseOtelHeaders("x-token=abc%20def==, x-team=core, invalid, =skip")).toEqual({
			"x-token": "abc def==",
			"x-team": "core",
		});
	});

	it("serializes TracesData with ints, floats, bools, arrays, events, and non-finite numbers", () => {
		const spans: OtlpSpanInput[] = [
			{
				traceId: "0123456789abcdef0123456789abcdef",
				spanId: "0123456789abcdef",
				parentSpanId: "fedcba9876543210",
				name: "chat anthropic/claude",
				kind: 3,
				startTimeMs: 1_700_000_000_000,
				endTimeMs: 1_700_000_001_500,
				attributes: {
					"gen_ai.usage.input_tokens": 120,
					"nycode.usage.cost_usd": 0.0125,
					"nycode.ok": true,
					"nycode.nan": Number.NaN,
					"nycode.inf": Number.POSITIVE_INFINITY,
					"nycode.tags": ["a", "b"],
				},
				events: [{ name: "chunk", timeMs: 1_700_000_000_500, attributes: { bytes: 42 } }],
				status: { code: 2, message: "boom" },
			},
		];
		const out = toOtlpTraces(spans, { "service.name": "nycode" }, { name: "nycode.diagnostico" }) as {
			resourceSpans: Array<{
				resource: { attributes: Array<{ key: string; value: Record<string, unknown> }> };
				scopeSpans: Array<{
					scope: { name: string };
					spans: Array<{
						name: string;
						kind: number;
						parentSpanId?: string;
						startTimeUnixNano: string;
						endTimeUnixNano: string;
						attributes: Array<{ key: string; value: Record<string, unknown> }>;
						events?: Array<{ name: string }>;
						status: { code: number; message?: string };
					}>;
				}>;
			}>;
		};

		const json = JSON.stringify(out);
		expect(() => JSON.parse(json)).not.toThrow();
		const span = out.resourceSpans[0]!.scopeSpans[0]!.spans[0]!;
		expect(span.kind).toBe(3);
		expect(span.parentSpanId).toBe("fedcba9876543210");
		expect(span.startTimeUnixNano).toBe("1700000000000000000");
		expect(span.endTimeUnixNano).toBe("1700000001500000000");
		expect(span.status).toEqual({ code: 2, message: "boom" });
		expect(span.events).toHaveLength(1);

		const attrMap = Object.fromEntries(span.attributes.map((a) => [a.key, a.value]));
		expect(attrMap["gen_ai.usage.input_tokens"]).toEqual({ intValue: "120" });
		expect(attrMap["nycode.usage.cost_usd"]).toEqual({ doubleValue: 0.0125 });
		expect(attrMap["nycode.ok"]).toEqual({ boolValue: true });
		expect(attrMap["nycode.nan"]).toEqual({ stringValue: "NaN" });
		expect(attrMap["nycode.inf"]).toEqual({ stringValue: "Infinity" });
		expect(attrMap["nycode.tags"]).toEqual({
			arrayValue: { values: [{ stringValue: "a" }, { stringValue: "b" }] },
		});
	});

	it("serializes MetricsData for counter, upDownCounter, and histogram with explicit buckets", () => {
		const metrics: OtlpMetricInput[] = [
			{
				intervalMs: 1_700_000_000_000,
				startTimeMs: 1_700_000_000_000,
				endTimeMs: 1_700_000_005_000,
				name: "nycode.token.usage",
				kind: "counter",
				unit: "{token}",
				attributes: { "token.type": "input" },
				count: 2,
				sum: 350,
				min: 100,
				max: 250,
			},
			{
				intervalMs: 1_700_000_000_000,
				name: "nycode.cost.usage",
				kind: "counter",
				unit: "USD",
				attributes: { provider: "anthropic" },
				count: 1,
				sum: 0.0045,
				min: 0.0045,
				max: 0.0045,
			},
			{
				intervalMs: 1_700_000_000_000,
				name: "nycode.active.runs",
				kind: "upDownCounter",
				attributes: {},
				count: 1,
				sum: -1,
				min: -1,
				max: -1,
			},
			{
				intervalMs: 1_700_000_000_000,
				name: "nycode.tool.duration_ms",
				kind: "histogram",
				unit: "ms",
				attributes: { "tool.name": "bash" },
				count: 3,
				sum: 450,
				min: 20,
				max: 300,
				boundaries: [50, 200],
				bucketCounts: [1, 1, 1],
			},
		];

		const out = toOtlpMetrics(metrics, { "service.name": "nycode" }) as {
			resourceMetrics: Array<{
				scopeMetrics: Array<{
					metrics: Array<{
						name: string;
						sum?: { isMonotonic: boolean; dataPoints: Array<{ asInt?: string; asDouble?: number }> };
						histogram?: {
							dataPoints: Array<{
								count: string;
								sum: number;
								explicitBounds: number[];
								bucketCounts: string[];
							}>;
						};
					}>;
				}>;
			}>;
		};
		const list = out.resourceMetrics[0]!.scopeMetrics[0]!.metrics;
		expect(list.map((m) => m.name)).toEqual([
			"nycode.token.usage",
			"nycode.cost.usage",
			"nycode.active.runs",
			"nycode.tool.duration_ms",
		]);
		expect(list[0]!.sum?.isMonotonic).toBe(true);
		expect(list[0]!.sum?.dataPoints[0]?.asInt).toBe("350");
		expect(list[1]!.sum?.dataPoints[0]?.asDouble).toBe(0.0045);
		expect(list[2]!.sum?.isMonotonic).toBe(false);
		expect(list[2]!.sum?.dataPoints[0]?.asInt).toBe("-1");
		expect(list[3]!.histogram?.dataPoints[0]).toMatchObject({
			count: "3",
			sum: 450,
			explicitBounds: [50, 200],
			bucketCounts: ["1", "1", "1"],
		});
	});

	it("serializes LogsData with severity, attributes, and trace correlation", () => {
		const logs: OtlpLogRecord[] = [
			{
				timeMs: 1_700_000_000_000,
				severityNumber: 9,
				severityText: "INFO",
				body: "api_request",
				attributes: { provider: "anthropic", cost_usd: 0.01 },
				traceId: "0123456789abcdef0123456789abcdef",
				spanId: "0123456789abcdef",
			},
		];
		const out = toOtlpLogs(logs, { "service.name": "nycode" }) as {
			resourceLogs: Array<{
				scopeLogs: Array<{
					logRecords: Array<{
						body: { stringValue: string };
						severityNumber?: number;
						traceId?: string;
						spanId?: string;
					}>;
				}>;
			}>;
		};
		const rec = out.resourceLogs[0]!.scopeLogs[0]!.logRecords[0]!;
		expect(rec.body).toEqual({ stringValue: "api_request" });
		expect(rec.severityNumber).toBe(9);
		expect(rec.traceId).toBe("0123456789abcdef0123456789abcdef");
		expect(rec.spanId).toBe("0123456789abcdef");
	});
});
