/**
 * OTLP/HTTP binary (`application/x-protobuf`) encoding of the OTLP/JSON payloads `toOtlp*` build, without a protobuf
 * dependency. Field numbers and types are those of opentelemetry-proto v1.12.0 (common, resource, trace, metrics and
 * logs). Fields go out in ascending field number; implicit-presence (proto3) scalars at their default are left out,
 * while oneof members and `optional` fields are written whenever present, as canonical proto3 encoders do.
 */

import type {
	OtlpAnyValue,
	OtlpHistogramDataPoint,
	OtlpKeyValue,
	OtlpLogRecordData,
	OtlpLogsData,
	OtlpMetric,
	OtlpMetricsData,
	OtlpNumberDataPoint,
	OtlpResource,
	OtlpScopeInfo,
	OtlpSpan,
	OtlpTracesData,
} from "./otlp.ts";

/** Protobuf wire types (protobuf.dev/programming-guides/encoding). */
const WIRE_VARINT = 0;
const WIRE_I64 = 1;
const WIRE_LEN = 2;

const utf8 = new TextEncoder();
const HEX = /^(?:[0-9a-fA-F]{2})*$/;

/** Append-only byte buffer; nested messages are encoded into their own writer and copied in with their length. */
class ProtoWriter {
	#buf: Uint8Array<ArrayBuffer> = new Uint8Array(256);
	#len = 0;
	readonly #scratch = new DataView(new ArrayBuffer(8));

	finish(): Uint8Array<ArrayBuffer> {
		return this.#buf.subarray(0, this.#len);
	}

	#raw(bytes: Uint8Array): void {
		if (this.#len + bytes.length > this.#buf.length) {
			const next = new Uint8Array(Math.max(this.#buf.length * 2, this.#len + bytes.length));
			next.set(this.#buf.subarray(0, this.#len));
			this.#buf = next;
		}
		this.#buf.set(bytes, this.#len);
		this.#len += bytes.length;
	}

	/** Base-128 varint of a value below 2^32 (tags, lengths, enums, bools). */
	#uint32(value: number): void {
		const out: number[] = [];
		let rest = value >>> 0;
		while (rest > 0x7f) {
			out.push((rest & 0x7f) | 0x80);
			rest >>>= 7;
		}
		out.push(rest);
		this.#raw(Uint8Array.from(out));
	}

	#tag(field: number, wire: number): void {
		this.#uint32(field * 8 + wire);
	}

	#scratchBytes(): Uint8Array {
		return new Uint8Array(this.#scratch.buffer.slice(0));
	}

	/** An enum, bool or uint32 field. */
	uint32(field: number, value: number): void {
		this.#tag(field, WIRE_VARINT);
		this.#uint32(value);
	}

	/** An int64 field: varint of the two's complement, so a negative value takes 10 bytes. */
	int64(field: number, value: bigint): void {
		this.#tag(field, WIRE_VARINT);
		const out: number[] = [];
		let rest = BigInt.asUintN(64, value);
		while (rest > 0x7fn) {
			out.push(Number(rest & 0x7fn) | 0x80);
			rest >>= 7n;
		}
		out.push(Number(rest));
		this.#raw(Uint8Array.from(out));
	}

	/** A fixed64 or sfixed64 field: 8 little-endian bytes of the two's complement. */
	fixed64(field: number, value: bigint): void {
		this.#tag(field, WIRE_I64);
		this.#scratch.setBigUint64(0, BigInt.asUintN(64, value), true);
		this.#raw(this.#scratchBytes());
	}

	double(field: number, value: number): void {
		this.#tag(field, WIRE_I64);
		this.#scratch.setFloat64(0, value, true);
		this.#raw(this.#scratchBytes());
	}

	bytes(field: number, value: Uint8Array): void {
		this.#tag(field, WIRE_LEN);
		this.#uint32(value.length);
		this.#raw(value);
	}

	string(field: number, value: string): void {
		this.bytes(field, utf8.encode(value));
	}

	message(field: number, write: (child: ProtoWriter) => void): void {
		const child = new ProtoWriter();
		write(child);
		this.bytes(field, child.finish());
	}

	packedFixed64(field: number, values: readonly bigint[]): void {
		if (values.length === 0) return;
		this.message(field, (child) => {
			for (const value of values) {
				child.#scratch.setBigUint64(0, BigInt.asUintN(64, value), true);
				child.#raw(child.#scratchBytes());
			}
		});
	}

	packedDouble(field: number, values: readonly number[]): void {
		if (values.length === 0) return;
		this.message(field, (child) => {
			for (const value of values) {
				child.#scratch.setFloat64(0, value, true);
				child.#raw(child.#scratchBytes());
			}
		});
	}
}

/** Trace and span ids are hex in OTLP/JSON and raw bytes in protobuf; anything else is a caller bug. */
function hexBytes(hex: string): Uint8Array {
	if (!HEX.test(hex)) throw new Error(`OTLP id is not hex: ${JSON.stringify(hex)}`);
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return out;
}

// Implicit-presence (proto3) fields are written only when they differ from their default.
function writeString(w: ProtoWriter, field: number, value: string | undefined): void {
	if (value) w.string(field, value);
}

function writeId(w: ProtoWriter, field: number, hex: string | undefined): void {
	if (hex) w.bytes(field, hexBytes(hex));
}

function writeEnum(w: ProtoWriter, field: number, value: number | undefined): void {
	if (value) w.uint32(field, value);
}

/** A fixed64 nanosecond time or count, a decimal string in OTLP/JSON. */
function writeFixed64(w: ProtoWriter, field: number, decimal: string): void {
	const value = BigInt(decimal);
	if (value !== 0n) w.fixed64(field, value);
}

function writeAnyValue(w: ProtoWriter, value: OtlpAnyValue): void {
	// OTLP/JSON `AnyValue` is a frozen wire format whose oneof members are told apart by key (common.proto v1.12.0).
	// A oneof member is written even at its default: the member set is the value.
	if ("stringValue" in value) w.string(1, value.stringValue);
	else if ("boolValue" in value) w.uint32(2, value.boolValue ? 1 : 0);
	else if ("intValue" in value) w.int64(3, BigInt(value.intValue));
	else if ("doubleValue" in value) w.double(4, value.doubleValue);
	else w.message(5, (array) => writeRepeated(array, 1, value.arrayValue.values, writeAnyValue));
}

function writeRepeated<T>(
	w: ProtoWriter,
	field: number,
	items: readonly T[] | undefined,
	write: (child: ProtoWriter, item: T) => void,
): void {
	for (const item of items ?? []) w.message(field, (child) => write(child, item));
}

function writeKeyValue(w: ProtoWriter, kv: OtlpKeyValue): void {
	writeString(w, 1, kv.key);
	w.message(2, (child) => writeAnyValue(child, kv.value));
}

function writeResource(w: ProtoWriter, resource: OtlpResource): void {
	writeRepeated(w, 1, resource.attributes, writeKeyValue);
}

function writeScope(w: ProtoWriter, scope: OtlpScopeInfo): void {
	writeString(w, 1, scope.name);
	writeString(w, 2, scope.version);
}

function writeSpan(w: ProtoWriter, span: OtlpSpan): void {
	writeId(w, 1, span.traceId);
	writeId(w, 2, span.spanId);
	writeId(w, 4, span.parentSpanId);
	writeString(w, 5, span.name);
	writeEnum(w, 6, span.kind);
	writeFixed64(w, 7, span.startTimeUnixNano);
	writeFixed64(w, 8, span.endTimeUnixNano);
	writeRepeated(w, 9, span.attributes, writeKeyValue);
	writeRepeated(w, 11, span.events, (event, item) => {
		writeFixed64(event, 1, item.timeUnixNano);
		writeString(event, 2, item.name);
		writeRepeated(event, 3, item.attributes, writeKeyValue);
	});
	w.message(15, (status) => {
		writeString(status, 2, span.status.message);
		writeEnum(status, 3, span.status.code);
	});
}

/** OTLP `TracesData` (trace.proto v1.12.0) as protobuf bytes; throws on a non-hex trace or span id. */
export function encodeOtlpTraces(data: OtlpTracesData): Uint8Array<ArrayBuffer> {
	const w = new ProtoWriter();
	writeRepeated(w, 1, data.resourceSpans, (rs, resourceSpans) => {
		rs.message(1, (child) => writeResource(child, resourceSpans.resource));
		writeRepeated(rs, 2, resourceSpans.scopeSpans, (ss, scopeSpans) => {
			ss.message(1, (child) => writeScope(child, scopeSpans.scope));
			writeRepeated(ss, 2, scopeSpans.spans, writeSpan);
		});
	});
	return w.finish();
}

function writeNumberDataPoint(w: ProtoWriter, point: OtlpNumberDataPoint): void {
	writeFixed64(w, 2, point.startTimeUnixNano);
	writeFixed64(w, 3, point.timeUnixNano);
	// `as_double` (4) and `as_int` (6, sfixed64) are a oneof: the one present is written even when zero.
	if (point.asDouble !== undefined) w.double(4, point.asDouble);
	else w.fixed64(6, BigInt(point.asInt));
	writeRepeated(w, 7, point.attributes, writeKeyValue);
}

function writeHistogramDataPoint(w: ProtoWriter, point: OtlpHistogramDataPoint): void {
	writeFixed64(w, 2, point.startTimeUnixNano);
	writeFixed64(w, 3, point.timeUnixNano);
	writeFixed64(w, 4, point.count);
	// `sum`, `min` and `max` are proto3 `optional`: present means written, zero included.
	if (point.sum !== undefined) w.double(5, point.sum);
	w.packedFixed64(
		6,
		point.bucketCounts.map((count) => BigInt(count)),
	);
	w.packedDouble(7, point.explicitBounds);
	writeRepeated(w, 9, point.attributes, writeKeyValue);
	if (point.min !== undefined) w.double(11, point.min);
	if (point.max !== undefined) w.double(12, point.max);
}

function writeMetric(w: ProtoWriter, metric: OtlpMetric): void {
	writeString(w, 1, metric.name);
	writeString(w, 2, metric.description);
	writeString(w, 3, metric.unit);
	if (metric.sum !== undefined) {
		const sum = metric.sum;
		w.message(7, (child) => {
			writeRepeated(child, 1, sum.dataPoints, writeNumberDataPoint);
			writeEnum(child, 2, sum.aggregationTemporality);
			if (sum.isMonotonic) child.uint32(3, 1);
		});
	} else {
		const histogram = metric.histogram;
		w.message(9, (child) => {
			writeRepeated(child, 1, histogram.dataPoints, writeHistogramDataPoint);
			writeEnum(child, 2, histogram.aggregationTemporality);
		});
	}
}

/** OTLP `MetricsData` (metrics.proto v1.12.0) as protobuf bytes. */
export function encodeOtlpMetrics(data: OtlpMetricsData): Uint8Array<ArrayBuffer> {
	const w = new ProtoWriter();
	writeRepeated(w, 1, data.resourceMetrics, (rm, resourceMetrics) => {
		rm.message(1, (child) => writeResource(child, resourceMetrics.resource));
		writeRepeated(rm, 2, resourceMetrics.scopeMetrics, (sm, scopeMetrics) => {
			sm.message(1, (child) => writeScope(child, scopeMetrics.scope));
			writeRepeated(sm, 2, scopeMetrics.metrics, writeMetric);
		});
	});
	return w.finish();
}

function writeLogRecord(w: ProtoWriter, record: OtlpLogRecordData): void {
	writeFixed64(w, 1, record.timeUnixNano);
	writeEnum(w, 2, record.severityNumber);
	writeString(w, 3, record.severityText);
	w.message(5, (child) => writeAnyValue(child, record.body));
	writeRepeated(w, 6, record.attributes, writeKeyValue);
	writeId(w, 9, record.traceId);
	writeId(w, 10, record.spanId);
	writeFixed64(w, 11, record.observedTimeUnixNano);
	writeString(w, 12, record.eventName);
}

/** OTLP `LogsData` (logs.proto v1.12.0) as protobuf bytes; throws on a non-hex trace or span id. */
export function encodeOtlpLogs(data: OtlpLogsData): Uint8Array<ArrayBuffer> {
	const w = new ProtoWriter();
	writeRepeated(w, 1, data.resourceLogs, (rl, resourceLogs) => {
		rl.message(1, (child) => writeResource(child, resourceLogs.resource));
		writeRepeated(rl, 2, resourceLogs.scopeLogs, (sl, scopeLogs) => {
			sl.message(1, (child) => writeScope(child, scopeLogs.scope));
			writeRepeated(sl, 2, scopeLogs.logRecords, writeLogRecord);
		});
	});
	return w.finish();
}
