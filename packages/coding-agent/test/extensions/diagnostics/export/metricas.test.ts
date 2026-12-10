import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { OtlpLogsData, OtlpMetricsData } from "@nycode/ai";
import { afterEach, describe, expect, it } from "vitest";
import { montar } from "../../../../src/extensions/diagnostics/index.ts";
import { createOtlpMetricsBuffer } from "../../../../src/extensions/diagnostics/observability/schema.ts";

const dirs: string[] = [];
afterEach(() => {
	for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("metrics buffer temporality", () => {
	it("delta: each flush returns the interval since the previous one", () => {
		let agora = 1_000;
		const buf = createOtlpMetricsBuffer(() => agora, "delta");
		buf.typed.counter("nycode.tool.calls").add(1, { "tool.name": "bash", is_error: false });
		agora = 2_000;
		expect(buf.flush().map((m) => m.sum)).toEqual([1]);
		expect(buf.flush()).toEqual([]);
	});

	it("cumulative: points persist across flushes, from a fixed start to the collection time", () => {
		let agora = 1_000;
		const buf = createOtlpMetricsBuffer(() => agora, "cumulative");
		const calls = buf.typed.counter("nycode.tool.calls");
		calls.add(1, { "tool.name": "bash", is_error: false });
		agora = 5_000;
		const [primeiro] = buf.flush();
		calls.add(2, { "tool.name": "bash", is_error: false });
		agora = 9_000;
		const [segundo] = buf.flush();
		expect(primeiro).toMatchObject({ sum: 1, startTimeMs: 1_000, endTimeMs: 5_000 });
		expect(segundo).toMatchObject({ sum: 3, startTimeMs: 1_000, endTimeMs: 9_000 });
	});

	it("cumulative: a flushed histogram does not change when the series keeps counting", () => {
		const buf = createOtlpMetricsBuffer(() => 0, "cumulative");
		const h = buf.typed.histogram("nycode.tool.duration");
		h.record(0.02, { "tool.name": "bash", is_error: false });
		const [antes] = buf.flush();
		h.record(10, { "tool.name": "bash", is_error: false });
		expect(antes?.bucketCounts).toEqual([0, 1, 0, 0, 0, 0, 0]);
		expect(buf.flush()[0]?.bucketCounts).toEqual([0, 1, 0, 0, 0, 1, 0]);
	});

	it("reset starts every series over", () => {
		const buf = createOtlpMetricsBuffer(() => 0, "cumulative");
		buf.typed.counter("nycode.session.count").add(1, { start_type: "startup", subagent: false });
		buf.reset();
		expect(buf.flush()).toEqual([]);
	});

	it("records durations in seconds against second boundaries, TTFT included", () => {
		const buf = createOtlpMetricsBuffer(() => 0);
		buf.typed.histogram("nycode.llm.duration").record(3, { provider: "p", model: "m" });
		buf.typed.histogram("nycode.llm.time_to_first_token").record(0.7, { provider: "p", model: "m" });
		const byName = Object.fromEntries(buf.flush().map((m) => [m.name, m]));
		expect(byName["nycode.llm.duration"]).toMatchObject({
			unit: "s",
			boundaries: [0.1, 0.5, 2, 5, 15, 60],
			bucketCounts: [0, 0, 0, 1, 0, 0, 0],
		});
		expect(byName["nycode.llm.time_to_first_token"]).toMatchObject({
			unit: "s",
			boundaries: [0.1, 0.5, 1, 2.5, 5, 10, 30],
			bucketCounts: [0, 0, 1, 0, 0, 0, 0, 0],
		});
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

describe("metrics export by the diagnostics extension", () => {
	function montarComColetor(env: Record<string, string> = {}, runtime?: object) {
		const root = mkdtempSync(join(tmpdir(), "nycode-metricas-"));
		dirs.push(root);
		const metricas: OtlpMetricsData[] = [];
		const logs: OtlpLogsData[] = [];
		const urls: string[] = [];
		const host = hostFalso();
		montar(host.nycode as never, {
			dir: join(root, "diag"),
			agentDir: root,
			env: {
				OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
				OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
				...env,
			},
			fetch: async (url, init) => {
				urls.push(String(url));
				if (String(url).endsWith("/v1/metrics")) metricas.push(JSON.parse(String(init?.body)) as OtlpMetricsData);
				if (String(url).endsWith("/v1/logs")) logs.push(JSON.parse(String(init?.body)) as OtlpLogsData);
				return new Response(null, { status: 200 });
			},
			timer: { setInterval: () => 0, clearInterval: () => {} },
		});
		let sessao = "sess-1";
		const ctx = {
			hasUI: false,
			mode: "print",
			sessionManager: { getSessionId: () => sessao },
			...(runtime ? { modelRegistry: { runtime } } : {}),
		};
		return {
			host,
			ctx,
			urls,
			metricas,
			logs,
			trocarSessao: (id: string) => {
				sessao = id;
			},
		};
	}

	const pontos = (data: OtlpMetricsData | undefined, nome: string) =>
		data?.resourceMetrics[0]?.scopeMetrics[0]?.metrics.find((m) => m.name === nome);
	const recurso = (data: OtlpMetricsData | undefined, chave: string) =>
		data?.resourceMetrics[0]?.resource.attributes.find((a) => a.key === chave)?.value;

	it("sends no metrics at turn_end or agent_end, and records tool durations in seconds", async () => {
		const t = montarComColetor();
		await t.host.emit("session_start", {}, t.ctx);
		await t.host.emit("agent_start", {}, t.ctx);
		await t.host.emit("tool_execution_start", { toolName: "read", toolCallId: "tc-1" }, t.ctx);
		await t.host.emit("tool_execution_end", { toolName: "read", toolCallId: "tc-1", durationMs: 1500 }, t.ctx);
		await t.host.emit("turn_end", {}, t.ctx);
		await t.host.emit("agent_end", {}, t.ctx);
		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(t.urls.filter((u) => u.endsWith("/v1/metrics"))).toEqual([]);
		await t.host.emit("session_shutdown", {}, t.ctx);
		const duracao = pontos(t.metricas[0], "nycode.tool.duration");
		expect(duracao?.unit).toBe("s");
		expect(duracao?.histogram?.dataPoints[0]?.sum).toBe(1.5);
		expect(duracao?.histogram?.aggregationTemporality).toBe(2);
		expect(pontos(t.metricas[0], "nycode.tool.duration_ms")).toBeUndefined();
	});

	it("on a session change, exports the last snapshot with the old session and starts the series over", async () => {
		const t = montarComColetor();
		await t.host.emit("session_start", {}, t.ctx);
		t.trocarSessao("sess-2");
		await t.host.emit("session_start", {}, t.ctx);
		await new Promise((resolve) => setTimeout(resolve, 10));
		await t.host.emit("session_shutdown", {}, t.ctx);
		expect(t.metricas).toHaveLength(2);
		expect(recurso(t.metricas[0], "nycode.session.id")).toEqual({ stringValue: "sess-1" });
		expect(recurso(t.metricas[1], "nycode.session.id")).toEqual({ stringValue: "sess-2" });
		// One session start each: the second exporter does not carry the first session's count.
		for (const data of t.metricas)
			expect(pontos(data, "nycode.session.count")?.sum?.dataPoints.map((p) => p.asInt)).toEqual(["1"]);
	});

	it("records TTFT only when the usage has it, and names an error log nycode.api_error", async () => {
		const respostas = [
			{ usage: { input: 10, output: 5, firstTokenMs: 250 }, stopReason: "stop" },
			{ usage: { input: 10, output: 0 }, stopReason: "error", errorMessage: "boom" },
		];
		const runtime = {
			streamSimple: (..._args: unknown[]) => {
				const resposta = respostas.shift();
				return { result: async () => resposta };
			},
		};
		const t = montarComColetor({}, runtime);
		await t.host.emit("session_start", {}, t.ctx);
		for (let i = 0; i < 2; i++) await runtime.streamSimple.call(runtime, { provider: "p", id: "m" }, {}, {}).result();
		await new Promise((resolve) => setTimeout(resolve, 10));
		await t.host.emit("session_shutdown", {}, t.ctx);
		const ttft = pontos(t.metricas[0], "nycode.llm.time_to_first_token")?.histogram?.dataPoints;
		expect(ttft?.map((p) => [p.count, p.sum])).toEqual([["1", 0.25]]);
		const registros = t.logs.flatMap((l) => l.resourceLogs[0]?.scopeLogs[0]?.logRecords ?? []);
		expect(registros.map((r) => [r.eventName, r.body])).toEqual([
			["nycode.api_request", { stringValue: "api_request" }],
			["nycode.api_error", { stringValue: "api_error" }],
		]);
	});

	it("uses delta temporality when the environment prefers it", async () => {
		const t = montarComColetor({ OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE: "delta" });
		await t.host.emit("session_start", {}, t.ctx);
		await t.host.emit("session_shutdown", {}, t.ctx);
		expect(pontos(t.metricas[0], "nycode.session.count")?.sum?.aggregationTemporality).toBe(1);
	});
});
