import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
	encodeOtlpLogs,
	encodeOtlpMetrics,
	encodeOtlpTraces,
	type OtlpLogsData,
	type OtlpMetricsData,
	type OtlpTracesData,
	toOtlpLogs,
	toOtlpTraces,
} from "../../src/render.ts";

// The fixtures are toOtlp* output (.json) and the same data encoded by protobufjs 8.8.1 from the opentelemetry-proto
// v1.12.0 .proto files (.bin), with proto3 default scalars dropped first. They hold int64 values above 2^53 (the
// nanosecond times), negative int64 and sfixed64 values, and oneof members at their default (0, false, "").
// Generator, versions and SHA-256 of each .bin: docs/audits/soteiros-observabilidade-2026-12-10.md.
function fixture(name: string): { json: string; bin: string } {
	const dir = new URL("./fixtures/", import.meta.url);
	return {
		json: readFileSync(new URL(`${name}.json`, dir), "utf8"),
		bin: readFileSync(new URL(`${name}.bin`, dir)).toString("hex"),
	};
}

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");

describe("OTLP protobuf encoding", () => {
	it("encodes TracesData byte for byte like protobufjs", () => {
		const { json, bin } = fixture("traces");
		expect(hex(encodeOtlpTraces(JSON.parse(json) as OtlpTracesData))).toBe(bin);
	});

	it("encodes MetricsData byte for byte like protobufjs", () => {
		const { json, bin } = fixture("metrics");
		expect(hex(encodeOtlpMetrics(JSON.parse(json) as OtlpMetricsData))).toBe(bin);
	});

	it("encodes LogsData byte for byte like protobufjs", () => {
		const { json, bin } = fixture("logs");
		expect(hex(encodeOtlpLogs(JSON.parse(json) as OtlpLogsData))).toBe(bin);
	});

	it("writes no sum field for a histogram point without a sum", () => {
		const point = {
			attributes: [],
			startTimeUnixNano: "0",
			timeUnixNano: "1",
			count: "2",
			explicitBounds: [],
			bucketCounts: ["2"],
		};
		const encode = (dataPoint: object): Uint8Array =>
			encodeOtlpMetrics({
				resourceMetrics: [
					{
						resource: { attributes: [] },
						scopeMetrics: [
							{
								scope: { name: "s" },
								metrics: [
									{
										name: "h",
										histogram: { dataPoints: [dataPoint as never], aggregationTemporality: 1 },
									},
								],
							},
						],
					},
				],
			});
		// Field 5 as a double is one tag byte plus 8 value bytes, and nothing else changes.
		expect(encode({ ...point, sum: 3 }).length - encode(point).length).toBe(9);
	});

	it("rejects a trace or span id that is not hex instead of sending garbage bytes", () => {
		const span = { traceId: "0123456789abcdef0123456789abcdef", spanId: "0123456789abcdef", name: "n" };
		const traces = (ids: { traceId: string; spanId: string }) =>
			encodeOtlpTraces(toOtlpTraces([{ ...span, ...ids, startTimeMs: 0, endTimeMs: 0 }], {}));
		expect(() => traces({ traceId: "t", spanId: span.spanId })).toThrow(/not hex/);
		expect(() => traces({ traceId: span.traceId, spanId: "abc" })).toThrow(/not hex/);
		expect(() => encodeOtlpLogs(toOtlpLogs([{ timeMs: 0, body: "b", spanId: "zz" }], {}))).toThrow(/not hex/);
	});
});
