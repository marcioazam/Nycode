import { gunzipSync } from "node:zlib";
import { encodeOtlpTraces, type OtlpMetricsData } from "@nycode/ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	criarExportador,
	lerRetryAfter,
	type OpcoesExportador,
	paraOtlp,
} from "../../../../src/extensions/diagnostics/observability/otlp-export.ts";
import type { Span } from "../../../../src/extensions/diagnostics/observability/span-trail.ts";

const span = (extra: Partial<Span> = {}): Span => ({
	traceId: "0123456789abcdef0123456789abcdef",
	spanId: "0123456789abcdef",
	nome: "turn",
	tipo: "span",
	inicio: 1_000,
	fim: 2_000,
	durMs: 1_000,
	attrs: {},
	...extra,
});

interface Chamada {
	url: string;
	headers: Headers;
	body: Buffer;
}

function exportador(extra: Partial<OpcoesExportador> = {}) {
	const chamadas: Chamada[] = [];
	const falhas: string[] = [];
	const exp = criarExportador({
		endpoints: {
			traces: "http://collector:4318/v1/traces",
			metrics: "http://collector:4318/v1/metrics",
			logs: "http://collector:4318/v1/logs",
		},
		recurso: { "service.name": "nycode" },
		fetch: async (url, init) => {
			chamadas.push({
				url: String(url),
				headers: new Headers(init?.headers),
				body: Buffer.from(init?.body as Uint8Array),
			});
			return new Response(null, { status: 200 });
		},
		aoFalhar: (m) => falhas.push(m),
		...extra,
	});
	return { exp, chamadas, falhas };
}

afterEach(() => {
	vi.useRealTimers();
});

describe("OTLP export protocol", () => {
	it("sends http/protobuf by default, the bytes of the same TracesData", async () => {
		const { exp, chamadas } = exportador();
		exp.enfileirar(span());
		await exp.descarregar();
		const [traces] = chamadas;
		expect(traces?.headers.get("content-type")).toBe("application/x-protobuf");
		expect(traces?.headers.get("content-encoding")).toBeNull();
		expect(traces?.body.toString("hex")).toBe(
			Buffer.from(encodeOtlpTraces(paraOtlp([span()], { "service.name": "nycode" }))).toString("hex"),
		);
	});

	it("sends http/json when the signal asks for it", async () => {
		const { exp, chamadas } = exportador({ protocolos: { traces: "http/json" } });
		exp.enfileirar(span());
		await exp.descarregar();
		expect(chamadas[0]?.headers.get("content-type")).toBe("application/json");
		expect(JSON.parse(chamadas[0]?.body.toString("utf8") ?? "")).toEqual(
			paraOtlp([span()], { "service.name": "nycode" }),
		);
	});

	it("gzips the body when asked, and applies the 4 MiB cap to the uncompressed bytes", async () => {
		const { exp, chamadas, falhas } = exportador({
			compressao: { traces: "gzip" },
			protocolos: { traces: "http/json" },
			maxPayloadBytes: 2048,
		});
		exp.enfileirar(span());
		await exp.descarregar();
		expect(chamadas[0]?.headers.get("content-encoding")).toBe("gzip");
		expect(JSON.parse(gunzipSync(chamadas[0]?.body ?? Buffer.alloc(0)).toString("utf8"))).toEqual(
			paraOtlp([span()], { "service.name": "nycode" }),
		);
		// Compresses to far below 2048 bytes, but the cap reads the bytes before compression.
		exp.enfileirar(span({ attrs: { big: "x".repeat(4096) } }));
		await exp.descarregar();
		expect(chamadas).toHaveLength(1);
		expect(falhas.join("\n")).toMatch(/payload excedeu teto de 2048 bytes/);
	});

	it("sends its User-Agent, lets a user header replace it, and keeps the protocol's content type", async () => {
		const padrao = exportador({ versao: "2.1.0" });
		padrao.exp.enfileirar(span());
		await padrao.exp.descarregar();
		expect(padrao.chamadas[0]?.headers.get("user-agent")).toBe("Nycode-OTLP-Exporter-JavaScript/2.1.0");

		const usuario = exportador({
			headers: { "User-Agent": "custom/1", "Content-Type": "text/plain", "x-team": "core" },
			signalHeaders: { traces: { "x-team": "traces" } },
			headersProvider: async () => ({ authorization: "Bearer dyn" }),
		});
		usuario.exp.enfileirar(span());
		await usuario.exp.descarregar();
		const h = usuario.chamadas[0]?.headers;
		expect(h?.get("user-agent")).toBe("custom/1");
		expect(h?.get("content-type")).toBe("application/x-protobuf");
		expect(h?.get("x-team")).toBe("traces");
		expect(h?.get("authorization")).toBe("Bearer dyn");
	});

	it("marks a failed span with error.type: its error category, else _OTHER", () => {
		const attrs = (s: Span) =>
			Object.fromEntries(
				(paraOtlp([s], {}).resourceSpans[0]?.scopeSpans[0]?.spans[0]?.attributes ?? []).map((a) => [
					a.key,
					a.value,
				]),
			);
		expect(attrs(span({ erro: "x", attrs: { "nycode.error.category": "tool" } }))["error.type"]).toEqual({
			stringValue: "tool",
		});
		expect(attrs(span({ erro: "x" }))["error.type"]).toEqual({ stringValue: "_OTHER" });
		expect(attrs(span())["error.type"]).toBeUndefined();
	});

	it("drops a batch whose ids are not hex instead of failing the whole flush", async () => {
		const { exp, chamadas, falhas } = exportador();
		exp.enfileirar(span({ traceId: "not-hex" }));
		exp.enfileirarLog({ timeMs: 0, body: "still sent" });
		await exp.descarregar();
		expect(chamadas.map((c) => c.url)).toEqual(["http://collector:4318/v1/logs"]);
		expect(falhas.join("\n")).toMatch(/lote não serializável/);
	});
});

describe("OTLP metrics export", () => {
	const metrica = {
		intervalMs: 0,
		name: "m",
		kind: "counter" as const,
		attributes: {},
		count: 1,
		sum: 1,
		min: 1,
		max: 1,
	};

	it("sends metrics only when asked (periodic export, shutdown), not with every flush", async () => {
		let coletas = 0;
		const { exp, chamadas } = exportador({
			coletarMetricas: () => {
				coletas++;
				return [metrica];
			},
		});
		exp.enfileirar(span());
		await exp.descarregar();
		expect(coletas).toBe(0);
		await exp.descarregar({ metricas: true });
		expect(coletas).toBe(1);
		expect(chamadas.map((c) => c.url)).toEqual([
			"http://collector:4318/v1/traces",
			"http://collector:4318/v1/metrics",
		]);
	});

	it("writes the temporality it is given", async () => {
		for (const [temporalidade, codigo] of [
			["delta", 1],
			["cumulative", 2],
		] as const) {
			const { exp, chamadas } = exportador({
				protocolos: { metrics: "http/json" },
				temporalidade,
				coletarMetricas: () => [metrica],
			});
			await exp.descarregar({ metricas: true });
			const corpo = JSON.parse(chamadas[0]?.body.toString("utf8") ?? "") as OtlpMetricsData;
			expect(corpo.resourceMetrics[0]?.scopeMetrics[0]?.metrics[0]?.sum?.aggregationTemporality).toBe(codigo);
		}
	});

	it("exports metrics every interval until it is shut down, then once more", async () => {
		vi.useFakeTimers();
		let coletas = 0;
		const { exp } = exportador({
			intervaloMetricasMs: 1_000,
			coletarMetricas: () => {
				coletas++;
				return [metrica];
			},
		});
		await vi.advanceTimersByTimeAsync(3_000);
		expect(coletas).toBe(3);
		await exp.encerrar(AbortSignal.timeout(1_000));
		expect(coletas).toBe(4);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(coletas).toBe(4);
	});

	it("has no periodic export without a metrics endpoint", async () => {
		vi.useFakeTimers();
		let coletas = 0;
		const { exp } = exportador({
			endpoints: { traces: "http://collector:4318/v1/traces" },
			intervaloMetricasMs: 1_000,
			coletarMetricas: () => {
				coletas++;
				return [metrica];
			},
		});
		await vi.advanceTimersByTimeAsync(3_000);
		await exp.encerrar(AbortSignal.timeout(1_000));
		expect(coletas).toBe(0);
	});
});

describe("lerRetryAfter", () => {
	it.each([
		["5", 0, 5_000],
		[" 0 ", 0, 0],
		["Thu, 01 Jan 1970 00:00:10 GMT", 4_000, 6_000],
		["Thu, 01 Jan 1970 00:00:01 GMT", 4_000, 0],
		["soon", 0, undefined],
		["-3", 0, undefined],
		["12", 0, 12_000],
		["", 0, undefined],
	])("reads %j at %i ms as %j", (valor, agora, esperado) => {
		expect(lerRetryAfter(valor, agora)).toBe(esperado);
	});

	it("reads a missing header as no hint", () => {
		expect(lerRetryAfter(null, 0)).toBeUndefined();
	});
});
