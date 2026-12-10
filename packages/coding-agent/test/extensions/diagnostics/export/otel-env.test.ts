import { describe, expect, it } from "vitest";
import {
	criarExportadorSessao,
	resolveOtlpEnv,
} from "../../../../src/extensions/diagnostics/observability/otel-config.ts";
import type { Span } from "../../../../src/extensions/diagnostics/observability/span-trail.ts";

const SPAN: Span = {
	traceId: "0123456789abcdef0123456789abcdef",
	spanId: "0123456789abcdef",
	nome: "turn",
	tipo: "span",
	inicio: 1_000,
	fim: 2_000,
	durMs: 1_000,
	attrs: {},
};

describe("resolveOtlpEnv", () => {
	it("defaults to http/protobuf, 10 s, no compression, cumulative and a 60 s metric interval", () => {
		expect(resolveOtlpEnv({})).toEqual({
			protocols: { traces: "http/protobuf", metrics: "http/protobuf", logs: "http/protobuf" },
			timeoutsMs: { traces: 10_000, metrics: 10_000, logs: 10_000 },
			compression: { traces: "none", metrics: "none", logs: "none" },
			temporality: "cumulative",
			metricIntervalMs: 60_000,
			sdkDisabled: false,
			warnings: [],
		});
	});

	it("lets the per-signal variable win over the general one", () => {
		const cfg = resolveOtlpEnv({
			OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
			OTEL_EXPORTER_OTLP_LOGS_PROTOCOL: "HTTP/PROTOBUF",
			OTEL_EXPORTER_OTLP_TIMEOUT: "3000",
			OTEL_EXPORTER_OTLP_METRICS_TIMEOUT: "500",
			OTEL_EXPORTER_OTLP_COMPRESSION: "gzip",
			OTEL_EXPORTER_OTLP_TRACES_COMPRESSION: "none",
		});
		expect(cfg.protocols).toEqual({ traces: "http/json", metrics: "http/json", logs: "http/protobuf" });
		expect(cfg.timeoutsMs).toEqual({ traces: 3000, metrics: 500, logs: 3000 });
		expect(cfg.compression).toEqual({ traces: "none", metrics: "gzip", logs: "gzip" });
		expect(cfg.warnings).toEqual([]);
	});

	it.each([
		[{ OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE: "Cumulative" }, "cumulative", 0],
		[{ OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE: "delta" }, "delta", 0],
		[{ OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE: "LOWMEMORY" }, "delta", 0],
		[{ OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE: "sometimes" }, "cumulative", 1],
	])("reads the temporality preference %j", (env, temporality, warnings) => {
		const cfg = resolveOtlpEnv(env);
		expect(cfg.temporality).toBe(temporality);
		expect(cfg.warnings).toHaveLength(warnings);
	});

	it("turns gRPC off for its signal and replaces every other bad value by the default, with a warning each", () => {
		const cfg = resolveOtlpEnv({
			OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: "grpc",
			OTEL_EXPORTER_OTLP_METRICS_PROTOCOL: "thrift",
			OTEL_EXPORTER_OTLP_TIMEOUT: "-1",
			OTEL_EXPORTER_OTLP_LOGS_TIMEOUT: "2.5",
			OTEL_EXPORTER_OTLP_COMPRESSION: "zstd",
			OTEL_METRIC_EXPORT_INTERVAL: "0",
			OTEL_SDK_DISABLED: "yes",
		});
		expect(cfg.protocols).toEqual({ traces: undefined, metrics: "http/protobuf", logs: "http/protobuf" });
		expect(cfg.timeoutsMs).toEqual({ traces: 10_000, metrics: 10_000, logs: 10_000 });
		expect(cfg.compression).toEqual({ traces: "none", metrics: "none", logs: "none" });
		expect(cfg.metricIntervalMs).toBe(60_000);
		expect(cfg.sdkDisabled).toBe(false);
		const text = cfg.warnings.join("\n");
		for (const part of [
			"OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=grpc",
			"OTEL_EXPORTER_OTLP_METRICS_PROTOCOL=thrift",
			"OTEL_EXPORTER_OTLP_TIMEOUT=-1",
			"OTEL_EXPORTER_OTLP_LOGS_TIMEOUT=2.5",
			"OTEL_EXPORTER_OTLP_COMPRESSION=zstd",
			"OTEL_METRIC_EXPORT_INTERVAL=0",
			"OTEL_SDK_DISABLED=yes",
		])
			expect(text).toContain(part);
		// The general timeout feeds traces and metrics: one warning, not one per signal.
		expect(cfg.warnings.filter((w) => w.startsWith("OTEL_EXPORTER_OTLP_TIMEOUT="))).toHaveLength(1);
	});

	it("refuses a timeout or interval longer than a Node timer can hold, which would fire at once", () => {
		const cfg = resolveOtlpEnv({
			OTEL_METRIC_EXPORT_INTERVAL: "3000000000",
			OTEL_EXPORTER_OTLP_TIMEOUT: "2147483647",
		});
		expect(cfg.metricIntervalMs).toBe(60_000);
		expect(cfg.timeoutsMs.traces).toBe(2_147_483_647);
		expect(cfg.warnings).toEqual([expect.stringContaining("OTEL_METRIC_EXPORT_INTERVAL=3000000000")]);
	});

	it("reads OTEL_SDK_DISABLED as a case-insensitive boolean and reports the TLS file variables", () => {
		expect(resolveOtlpEnv({ OTEL_SDK_DISABLED: "TRUE" }).sdkDisabled).toBe(true);
		expect(resolveOtlpEnv({ OTEL_SDK_DISABLED: "false" })).toMatchObject({ sdkDisabled: false, warnings: [] });
		const tls = resolveOtlpEnv({
			OTEL_EXPORTER_OTLP_CERTIFICATE: "/ca.pem",
			OTEL_EXPORTER_OTLP_LOGS_CLIENT_KEY: "/key.pem",
		}).warnings;
		expect(tls).toHaveLength(2);
		expect(tls.join("\n")).toMatch(/OTEL_EXPORTER_OTLP_LOGS_CLIENT_KEY .*NODE_EXTRA_CA_CERTS/);
		expect(tls.join("\n")).not.toContain("/key.pem");
	});
});

describe("criarExportadorSessao and the OTLP environment", () => {
	const exportar = async (env: Record<string, string>) => {
		const urls: string[] = [];
		const avisos: string[] = [];
		const exp = criarExportadorSessao({
			env: { OTEL_EXPORTER_OTLP_ENDPOINT: "http://collector:4318", ...env },
			agentDir: "/nonexistent-agent-dir",
			caminhoTrilha: "",
			filho: false,
			fetch: async (url) => {
				urls.push(String(url));
				return new Response(null, { status: 200 });
			},
			coletarMetricas: () => [
				{ intervalMs: 0, name: "m", kind: "counter", attributes: {}, count: 1, sum: 1, min: 1, max: 1 },
			],
			aoFalhar: (m) => avisos.push(m),
		});
		exp.enfileirar(SPAN);
		exp.enfileirarLog({ timeMs: 0, body: "b" });
		await exp.encerrar(AbortSignal.timeout(5_000));
		return { urls, avisos, exportaTraces: exp.exportaTraces };
	};

	it("sends every configured signal by default", async () => {
		const r = await exportar({});
		expect(r.urls.sort()).toEqual([
			"http://collector:4318/v1/logs",
			"http://collector:4318/v1/metrics",
			"http://collector:4318/v1/traces",
		]);
		expect(r.exportaTraces).toBe(true);
	});

	it("sends nothing over the network with OTEL_SDK_DISABLED=true", async () => {
		const r = await exportar({ OTEL_SDK_DISABLED: "true" });
		expect(r.urls).toEqual([]);
		expect(r.exportaTraces).toBe(false);
	});

	it("drops the signal that asked for gRPC and reports why", async () => {
		const r = await exportar({ OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: "grpc" });
		expect(r.urls.sort()).toEqual(["http://collector:4318/v1/logs", "http://collector:4318/v1/metrics"]);
		expect(r.exportaTraces).toBe(false);
		expect(r.avisos.join("\n")).toContain("OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=grpc");
	});
});
