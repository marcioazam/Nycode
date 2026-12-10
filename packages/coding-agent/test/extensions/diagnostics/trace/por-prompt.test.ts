// One trace per prompt (A1 of the 2026-12-10 observability plan, AC1-AC6): each invocation is a root of its own,
// the inherited W3C TRACEPARENT is honored outside the TUI, and the process TRACEPARENT names the root only while it runs.
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ExtensionAPI } from "../../../../src/core/extensions/types.ts";
import { montar } from "../../../../src/extensions/diagnostics/index.ts";

type OtlpSpan = {
	traceId: string;
	spanId: string;
	parentSpanId?: string;
	name: string;
	attributes: Array<{ key: string; value: Record<string, unknown> }>;
};
type OtlpBatch = { resourceSpans: Array<{ scopeSpans: Array<{ spans: OtlpSpan[] }> }> };
type Handler = (...a: unknown[]) => unknown;

const ENTRADA_TRACE = "4bf92f3577b34da6a3ce929d0e0e4736";
const ENTRADA_SPAN = "00f067aa0ba902b7";
const ENTRADA = `00-${ENTRADA_TRACE}-${ENTRADA_SPAN}-01`;

const dirs: string[] = [];
afterEach(() => {
	for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function cria(env: Record<string, string>, mode: string) {
	const d = mkdtempSync(join(tmpdir(), "diag-prompt-"));
	dirs.push(d);
	const handlers = new Map<string, Handler>();
	const nycode = { on: (n: string, h: Handler) => handlers.set(n, h), registerCommand() {}, registerShortcut() {} };
	montar(nycode as unknown as ExtensionAPI, {
		env,
		dir: join(d, "diag"),
		console: { warn() {}, error() {} },
		processo: { on() {}, off() {} },
		crashes: join(d, "crashes.json"),
		colunas: () => 100,
		exec: async () => ({ code: 0, stdout: "", stderr: "" }),
		timer: { setInterval: () => 0, clearInterval: () => {} },
	});
	const ctx = { hasUI: false, mode, sessionManager: { getSessionId: () => "sess-42" } };
	const h = (n: string, ...a: unknown[]) => handlers.get(n)?.(...a);
	const arquivo = join(d, "diag", "traces.jsonl");
	return {
		env,
		h,
		start: () => h("session_start", {}, ctx),
		fim: () => h("session_shutdown", {}),
		/** Um prompt com turno e tool; devolve o TRACEPARENT do processo durante a invocação. */
		prompt(n: number): string | undefined {
			h("agent_start", {});
			const tp = env.TRACEPARENT;
			h("turn_start", { turnIndex: 0 });
			h("tool_execution_start", { toolCallId: `t${n}`, toolName: "read" });
			h("tool_execution_end", { toolCallId: `t${n}`, toolName: "read", durationMs: 1 });
			h("model_select", { model: { provider: "p", id: `m${n}` }, source: "set" });
			h("turn_end", {});
			h("agent_end", {});
			return tp;
		},
		spans: (): OtlpSpan[] =>
			existsSync(arquivo)
				? readFileSync(arquivo, "utf8")
						.trim()
						.split("\n")
						.flatMap((l) =>
							(JSON.parse(l) as OtlpBatch).resourceSpans.flatMap((r) => r.scopeSpans.flatMap((s) => s.spans)),
						)
				: [],
	};
}

const valor = (s: OtlpSpan | undefined, k: string) => s?.attributes.find((a) => a.key === k)?.value;
const raizes = (sp: OtlpSpan[]) => sp.filter((s) => s.name === "invoke_agent nycode");

describe("one trace per prompt", () => {
	it("AC1: the invocation root carries the conversation id and every span until agent_end uses its trace", async () => {
		const t = cria({}, "print");
		t.start();
		t.prompt(1);
		await t.fim();
		const sp = t.spans();
		const [raiz] = raizes(sp);
		expect(valor(raiz, "gen_ai.conversation.id")).toEqual({ stringValue: "sess-42" });
		expect(valor(raiz, "gen_ai.operation.name")).toEqual({ stringValue: "invoke_agent" });
		for (const nome of ["turn", "execute_tool read", "model_select"])
			expect(sp.find((s) => s.name === nome)?.traceId, nome).toBe(raiz?.traceId);
	});

	it("AC2: two prompts are two traces, with no process root", async () => {
		const t = cria({}, "print");
		t.start();
		t.prompt(1);
		t.prompt(2);
		await t.fim();
		const sp = t.spans();
		const [r1, r2] = raizes(sp);
		expect(r1?.traceId).toBeDefined();
		expect(r1?.traceId).not.toBe(r2?.traceId);
		expect(
			sp.find((s) => s.name === "model_select" && valor(s, "nycode.model")?.stringValue === "p/m2")?.traceId,
		).toBe(r2?.traceId);
		expect(sp.some((s) => s.name === "nycode")).toBe(false);
	});

	it("AC3: outside the TUI each root is a child of the inherited span, in its trace", async () => {
		const t = cria({ TRACEPARENT: ENTRADA }, "print");
		t.start();
		t.prompt(1);
		t.prompt(2);
		await t.fim();
		const rs = raizes(t.spans());
		expect(rs).toHaveLength(2);
		for (const r of rs) expect([r.traceId, r.parentSpanId]).toEqual([ENTRADA_TRACE, ENTRADA_SPAN]);
	});

	it("AC4: in the TUI the inherited TRACEPARENT is ignored", async () => {
		const t = cria({ TRACEPARENT: ENTRADA }, "tui");
		t.start();
		t.prompt(1);
		await t.fim();
		const [raiz] = raizes(t.spans());
		expect(raiz?.parentSpanId).toBeUndefined();
		expect(raiz?.traceId).not.toBe(ENTRADA_TRACE);
	});

	it("AC5: outside an invocation a span goes under the honored input, else into a trace of its own", async () => {
		const honrada = cria({ TRACEPARENT: ENTRADA }, "print");
		honrada.start();
		await honrada.fim();
		const inicio = honrada.spans().find((s) => s.name === "session_start");
		expect([inicio?.traceId, inicio?.parentSpanId]).toEqual([ENTRADA_TRACE, ENTRADA_SPAN]);

		const tui = cria({ TRACEPARENT: ENTRADA }, "tui");
		tui.start();
		await tui.fim();
		const [a, b] = ["session_start", "session_shutdown"].map((n) => tui.spans().find((s) => s.name === n));
		expect(a?.parentSpanId).toBeUndefined();
		expect(a?.traceId).not.toBe(ENTRADA_TRACE);
		expect(a?.traceId).not.toBe(b?.traceId);
	});

	it("AC6: TRACEPARENT names the root during the invocation and goes back to what it was after", () => {
		const limpo = cria({}, "tui");
		limpo.start();
		const tp = limpo.prompt(1);
		expect(tp).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
		expect(Object.hasOwn(limpo.env, "TRACEPARENT")).toBe(false);

		const herdado = cria({ TRACEPARENT: ENTRADA }, "tui");
		herdado.start();
		expect(herdado.prompt(1)).not.toBe(ENTRADA);
		expect(herdado.env.TRACEPARENT).toBe(ENTRADA);
	});

	it("closes an invocation still open at shutdown and restores the environment", async () => {
		const t = cria({}, "print");
		t.start();
		t.h("agent_start", {});
		expect(t.env.TRACEPARENT).toBeDefined();
		await t.fim();
		expect(raizes(t.spans())).toHaveLength(1);
		expect(Object.hasOwn(t.env, "TRACEPARENT")).toBe(false);
	});
});
