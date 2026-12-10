import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { montar } from "../../../../src/extensions/diagnostics/index.ts";
import { criarExportador } from "../../../../src/extensions/diagnostics/observability/otlp-export.ts";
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
const PONTO = { intervalMs: 0, name: "m", kind: "counter", attributes: {}, count: 1, sum: 1, min: 1, max: 1 } as const;

const dirs: string[] = [];
afterEach(() => {
	for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** An exporter whose fetch answers from `respostas` in order (the last one repeats) and whose clock only moves in `dormir`. */
function exportador(respostas: Array<Response | Error>, extra: { timeoutMs?: number; aleatorio?: number } = {}) {
	let relogio = 0;
	const tentativas: number[] = [];
	const esperas: number[] = [];
	const falhas: string[] = [];
	const exp = criarExportador({
		endpoint: "http://collector:4318",
		recurso: {},
		fetch: async () => {
			tentativas.push(relogio);
			const r = respostas[Math.min(tentativas.length - 1, respostas.length - 1)];
			if (r instanceof Error) throw r;
			return r?.clone() ?? new Response(null, { status: 200 });
		},
		agora: () => relogio,
		aleatorio: () => extra.aleatorio ?? 0.5,
		dormir: async (ms) => {
			esperas.push(ms);
			relogio += ms;
		},
		...(extra.timeoutMs !== undefined ? { timeoutsMs: { traces: extra.timeoutMs } } : {}),
		aoFalhar: (m) => falhas.push(m),
	});
	return {
		async enviar() {
			exp.enfileirar(SPAN);
			await exp.descarregar();
			return { tentativas: tentativas.length, esperas, falhas };
		},
	};
}

const status = (code: number, headers: Record<string, string> = {}) => new Response(null, { status: code, headers });

describe("OTLP export retries", () => {
	it.each([408, 429, 502, 503, 504])("retries HTTP %i and stops at the first success", async (code) => {
		const r = await exportador([status(code), status(200)]).enviar();
		expect(r.tentativas).toBe(2);
		expect(r.falhas).toEqual([]);
	});

	it.each([400, 401, 403, 404, 413, 500])("fails HTTP %i once, without retrying", async (code) => {
		const r = await exportador([status(code)]).enviar();
		expect(r.tentativas).toBe(1);
		expect(r.esperas).toEqual([]);
		expect(r.falhas).toEqual([`OTLP traces http://collector:4318: HTTP ${code}`]);
	});

	it("retries a network error with exponential backoff and jitter, at most 5 attempts", async () => {
		const r = await exportador([new Error("ECONNREFUSED")], { timeoutMs: 60_000, aleatorio: 0 }).enviar();
		expect(r.tentativas).toBe(5);
		// min(5000, 1000 × 1.5^(n−1)) × (0.5 + 0.5 × 0)
		expect(r.esperas).toEqual([500, 750, 1125, 1687.5]);
		expect(r.falhas).toEqual(["OTLP traces http://collector:4318: ECONNREFUSED (5 tentativas)"]);
	});

	it("uses the whole backoff when the jitter is at its top", async () => {
		const r = await exportador([status(503)], { timeoutMs: 600_000, aleatorio: 0.999_999 }).enviar();
		expect(r.esperas.map(Math.round)).toEqual([1000, 1500, 2250, 3375]);
	});

	it("waits what Retry-After says, in seconds or as an HTTP date", async () => {
		expect((await exportador([status(429, { "retry-after": "3" }), status(200)]).enviar()).esperas).toEqual([3000]);
		const data = new Date(4500).toUTCString(); // whole seconds: 4000 ms after the fake clock's 0
		expect((await exportador([status(503, { "retry-after": data }), status(200)]).enviar()).esperas).toEqual([4000]);
		const passada = new Date(0).toUTCString();
		expect((await exportador([status(503, { "retry-after": passada }), status(200)]).enviar()).esperas).toEqual([0]);
	});

	it("gives up when the next wait does not fit in the export timeout", async () => {
		const r = await exportador([status(503, { "retry-after": "20" })], { timeoutMs: 10_000 }).enviar();
		expect(r.tentativas).toBe(1);
		expect(r.esperas).toEqual([]);
		expect(r.falhas).toEqual(["OTLP traces http://collector:4318: HTTP 503 (1 tentativa)"]);
		const curto = await exportador([status(503)], { timeoutMs: 1_200 }).enviar();
		expect(curto.tentativas).toBe(2); // 750 ms fit, the next 1125 ms do not
	});

	it("stops retrying when the exporter is shut down", async () => {
		const falhas: string[] = [];
		let tentativas = 0;
		const exp = criarExportador({
			endpoint: "http://collector:4318",
			recurso: {},
			fetch: async () => {
				tentativas++;
				return status(503);
			},
			dormir: (_ms, sinal) =>
				new Promise((resolve) => {
					if (sinal.aborted) resolve();
					else sinal.addEventListener("abort", () => resolve());
				}),
			aoFalhar: (m) => falhas.push(m),
		});
		exp.enfileirar(SPAN);
		const envio = exp.descarregar();
		const fim = new AbortController();
		const encerrado = exp.encerrar(fim.signal);
		fim.abort();
		await Promise.all([envio, encerrado]);
		expect(tentativas).toBe(1);
		expect(falhas).toContain("OTLP traces http://collector:4318: envio interrompido (encerramento)");
	});
});

// Findings of the 2026-12-10 review (security and reliability lenses).
describe("OTLP export robustness", () => {
	it("names the signal and the origin in a failure, never the endpoint's path or query string", async () => {
		const falhas: string[] = [];
		const exp = criarExportador({
			endpoints: { traces: "https://collector.example/ingest/s3cr3t/v1/traces?key=abc123" },
			recurso: {},
			fetch: async () => status(401),
			aoFalhar: (m) => falhas.push(m),
		});
		exp.enfileirar(SPAN);
		await exp.descarregar();
		expect(falhas).toEqual(["OTLP traces https://collector.example: HTTP 401"]);
	});

	it("leaves an invalid header out of the request and never repeats its value", async () => {
		const enviados: Headers[] = [];
		const falhas: string[] = [];
		const exp = criarExportador({
			endpoint: "http://collector:4318",
			headers: { "x-ok": "1", "x-bad": "abc\r\ndef-secret", "Authorization: Bearer abc": "zzz" },
			recurso: {},
			fetch: async (_url, init) => {
				enviados.push(new Headers(init?.headers));
				return status(200);
			},
			aoFalhar: (m) => falhas.push(m),
		});
		exp.enfileirar(SPAN);
		await exp.descarregar();
		expect(enviados[0]?.get("x-ok")).toBe("1");
		expect(enviados[0]?.has("x-bad")).toBe(false);
		expect(falhas).toEqual([
			'OTLP traces http://collector:4318: header "x-bad" inválido, enviado sem ele',
			"OTLP traces http://collector:4318: header com nome inválido, enviado sem ele",
		]);
	});

	it("writes the local trail before any network wait", () => {
		const dir = mkdtempSync(join(tmpdir(), "nycode-otlp-trail-"));
		dirs.push(dir);
		const arquivo = join(dir, "traces.jsonl");
		const exp = criarExportador({
			arquivo,
			endpoint: "http://collector:4318",
			recurso: {},
			// A headers helper that never answers: the process may exit at the shutdown cap while it waits.
			headersProvider: () => new Promise(() => {}),
			fetch: async () => status(200),
		});
		exp.enfileirar(SPAN);
		void exp.descarregar();
		expect(readFileSync(arquivo, "utf8")).toContain(SPAN.spanId);
	});

	it("sends the signals in parallel: a stuck traces path does not hold back metrics and logs at shutdown", async () => {
		const urls: string[] = [];
		const exp = criarExportador({
			endpoints: {
				traces: "http://collector:4318/v1/traces",
				metrics: "http://collector:4318/v1/metrics",
				logs: "http://collector:4318/v1/logs",
			},
			recurso: {},
			fetch: (url, init) => {
				urls.push(String(url));
				if (!String(url).endsWith("/v1/traces")) return Promise.resolve(status(200));
				return new Promise((_resolve, reject) => {
					init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
				});
			},
			coletarMetricas: () => [{ ...PONTO }],
		});
		exp.enfileirar(SPAN);
		exp.enfileirarLog({ timeMs: 0, body: "b" });
		const fim = new AbortController();
		const encerrado = exp.encerrar(fim.signal);
		await Promise.resolve();
		fim.abort();
		await encerrado;
		expect(urls.sort()).toEqual([
			"http://collector:4318/v1/logs",
			"http://collector:4318/v1/metrics",
			"http://collector:4318/v1/traces",
		]);
	});

	it("never runs two periodic metric exports at once", async () => {
		vi.useFakeTimers();
		try {
			let emVoo = 0;
			let maximo = 0;
			const soltar: Array<() => void> = [];
			criarExportador({
				endpoints: { metrics: "http://collector:4318/v1/metrics" },
				recurso: {},
				intervaloMetricasMs: 10,
				coletarMetricas: () => [{ ...PONTO }],
				fetch: () => {
					emVoo++;
					maximo = Math.max(maximo, emVoo);
					return new Promise((resolve) => {
						soltar.push(() => {
							emVoo--;
							resolve(status(200));
						});
					});
				},
			});
			await vi.advanceTimersByTimeAsync(55);
			expect(maximo).toBe(1);
			for (const solta of soltar.splice(0)) solta();
			await vi.advanceTimersByTimeAsync(10);
			expect(soltar).toHaveLength(1);
		} finally {
			vi.useRealTimers();
		}
	});

	it("redacts the event name of an exported log record", async () => {
		const corpos: string[] = [];
		const exp = criarExportador({
			endpoints: { logs: "http://collector:4318/v1/logs" },
			protocolos: { logs: "http/json" },
			recurso: {},
			fetch: async (_url, init) => {
				corpos.push(new TextDecoder().decode(init?.body as Uint8Array));
				return status(200);
			},
		});
		exp.enfileirarLog({ timeMs: 0, body: "b", eventName: "evt Bearer abcdefghijklmnop" });
		await exp.descarregar();
		expect(corpos[0]).toContain("evt Bearer [redacted]");
		expect(corpos[0]).not.toContain("abcdefghijklmnop");
	});

	it("sends nothing after encerrar", async () => {
		let chamadas = 0;
		const exp = criarExportador({
			endpoint: "http://collector:4318",
			recurso: {},
			fetch: async () => {
				chamadas++;
				return status(200);
			},
		});
		await exp.encerrar(new AbortController().signal);
		exp.enfileirar(SPAN);
		await exp.descarregar();
		expect(chamadas).toBe(0);
	});
});

function hostFalso() {
	const handlers = new Map<string, Array<(...args: unknown[]) => unknown>>();
	return {
		nycode: {
			on(event: string, fn: (...args: unknown[]) => unknown) {
				handlers.set(event, [...(handlers.get(event) ?? []), fn]);
			},
			events: { on: () => {} },
			registerShortcut: () => {},
			registerCommand: () => {},
			sendMessage: () => {},
		},
		async emit(event: string, ...args: unknown[]) {
			for (const fn of handlers.get(event) ?? []) await fn(...args);
		},
	};
}

describe("OTLP export at shutdown", () => {
	it("shutdown waits for in-flight sends", async () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-otlp-shutdown-"));
		dirs.push(root);
		let chamadas = 0;
		let primeiroEntregue = false;
		const host = hostFalso();
		montar(host.nycode as never, {
			dir: join(root, "diag"),
			agentDir: root,
			env: { OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318", OTEL_EXPORTER_OTLP_PROTOCOL: "http/json" },
			// The send that agent_end starts is slow; anything after it answers at once.
			fetch: async () => {
				chamadas++;
				if (chamadas === 1) {
					await new Promise((resolve) => setTimeout(resolve, 300));
					primeiroEntregue = true;
				}
				return new Response(null, { status: 200 });
			},
			timer: { setInterval: () => 0, clearInterval: () => {} },
		});
		const ctx = { hasUI: false, mode: "print", sessionManager: { getSessionId: () => "sess-1" } };
		await host.emit("session_start", {}, ctx);
		await host.emit("agent_start", {}, ctx);
		await host.emit("agent_end", {}, ctx);
		// Red without `encerrar`: the shutdown flush found the queue empty and returned while agent_end's send was open.
		await host.emit("session_shutdown", {}, ctx);
		expect(chamadas).toBeGreaterThanOrEqual(1);
		expect(primeiroEntregue).toBe(true);
	});
});
