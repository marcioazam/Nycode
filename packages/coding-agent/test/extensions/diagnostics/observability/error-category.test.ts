// Error taxonomy (`nycode.error.category`) on trail spans (port of #537 C10).
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ExtensionAPI } from "../../../../src/core/extensions/types.ts";
import { montar } from "../../../../src/extensions/diagnostics/index.ts";
import {
	classifyModelError,
	classifyToolError,
	ERROR_CATEGORY_ATTR,
	recordPermissionError,
} from "../../../../src/extensions/diagnostics/observability/error-category.ts";

const SINK = Symbol.for("nycode:diag");
afterEach(() => {
	delete (globalThis as Record<symbol, unknown>)[SINK];
});

type OtlpSpan = { name: string; attributes: { key: string; value: { stringValue?: string } }[] };
type Handler = (...a: unknown[]) => unknown;

function harness(env: Record<string, string> = {}) {
	const dir = mkdtempSync(join(tmpdir(), "diag-errcat-"));
	const handlers = new Map<string, Handler>();
	montar(
		{
			on: (n: string, h: Handler) => handlers.set(n, h),
			registerCommand() {},
			registerShortcut() {},
		} as unknown as ExtensionAPI,
		{
			env,
			dir: join(dir, "diag"),
			console: { warn() {}, error() {} },
			processo: { on() {}, off() {} },
			crashes: join(dir, "crashes.json"),
			colunas: () => 100,
			exec: async () => ({ code: 0, stdout: "", stderr: "" }),
		},
	);
	const h = (n: string, ...a: unknown[]) => handlers.get(n)?.(...a);
	const ctx = {
		hasUI: false,
		ui: { notify() {}, setStatus() {}, setWidget() {} },
		sessionManager: { getSessionId: () => "s" },
	};
	const traces = join(dir, "diag", "traces.jsonl");
	return {
		h,
		start: () => h("session_start", {}, ctx),
		spans: (): OtlpSpan[] => {
			h("session_shutdown", {});
			if (!existsSync(traces)) return [];
			return readFileSync(traces, "utf8")
				.trim()
				.split("\n")
				.flatMap((l) =>
					(JSON.parse(l) as { resourceSpans: { scopeSpans: { spans: OtlpSpan[] }[] }[] }).resourceSpans.flatMap(
						(r) => r.scopeSpans.flatMap((s) => s.spans),
					),
				);
		},
	};
}

const category = (span: OtlpSpan | undefined) =>
	span?.attributes.find((a) => a.key === ERROR_CATEGORY_ATTR)?.value.stringValue;

describe("error category classifiers", () => {
	it("splits model errors into budget and model", () => {
		expect(classifyModelError("429 Too Many Requests: rate limit")).toBe("budget");
		expect(classifyModelError("prompt is too long: 210000 tokens")).toBe("budget");
		expect(classifyModelError("insufficient_quota")).toBe("budget");
		expect(classifyModelError("500 internal server error")).toBe("model");
	});

	it("splits tool errors into mcp and tool", () => {
		expect(classifyToolError("mcp__github__get_issue")).toBe("mcp");
		expect(classifyToolError("read_mcp_resource")).toBe("mcp");
		expect(classifyToolError("bash")).toBe("tool");
	});

	it("records only permission denials and engine errors", () => {
		const events: unknown[][] = [];
		const trilha = {
			evento: (...a: unknown[]) => {
				events.push(a);
				return { spanId: `sp${events.length}` };
			},
		};
		const denied = { fonte: "permissions", tipo: "deny", sev: 13, msg: "bash (legacy)" } as { spanId?: string } & {
			fonte: string;
			tipo: string;
			sev: number;
			msg: string;
		};
		recordPermissionError(trilha as never, denied);
		recordPermissionError(trilha as never, { fonte: "permissions", tipo: "ask_approved", sev: 9, msg: "x" });
		recordPermissionError(trilha as never, { fonte: "tool", tipo: "bash", sev: 13, msg: "x" });
		expect(events).toEqual([
			[
				"nycode.permission_denied",
				{ [ERROR_CATEGORY_ATTR]: "permission", "nycode.permission.decision": "deny" },
				"bash (legacy)",
			],
		]);
		expect(denied.spanId).toBe("sp1");
	});
});

describe("error categories on the trail", () => {
	it("tags tool, mcp, compaction, permission and hook failures", () => {
		const t = harness();
		t.start();
		t.h("agent_start", {});
		t.h("tool_execution_start", { toolCallId: "t1", toolName: "bash" });
		t.h("tool_execution_end", { toolCallId: "t1", toolName: "bash", isError: true, result: { content: [] } });
		t.h("tool_execution_start", { toolCallId: "t2", toolName: "mcp__gh__x" });
		t.h("tool_execution_end", { toolCallId: "t2", toolName: "mcp__gh__x", isError: true, result: { content: [] } });
		t.h("tool_execution_start", { toolCallId: "t3", toolName: "read" });
		t.h("tool_execution_end", { toolCallId: "t3", toolName: "read", isError: false, result: { content: [] } });
		t.h("session_compact_failed", { reason: "overflow", errorMessage: "context too large" });
		const sink = (globalThis as Record<symbol, unknown>)[SINK] as (e: unknown) => void;
		sink({ sev: 13, fonte: "permissions", tipo: "deny", msg: "bash (legacy)" });
		sink({ sev: 13, fonte: "hooks", tipo: "hook", msg: "hook failed", dados: { evento: "PreToolUse", code: 2 } });
		const spans = t.spans();
		const tools = spans.filter((s) => s.name.startsWith("execute_tool"));
		expect(tools.map(category)).toEqual(["tool", "mcp", undefined]);
		expect(category(spans.find((s) => s.name === "session_compact_failed"))).toBe("budget");
		expect(category(spans.find((s) => s.name === "nycode.permission_denied"))).toBe("permission");
		expect(category(spans.find((s) => s.name === "nycode.hook PreToolUse"))).toBe("hook");
	});

	it("tags the loop guard's block with loop", () => {
		const t = harness({ NYCODE_DIAG_TOOL_LACO_BLOQUEIO: "2" });
		t.start();
		const input = { path: "a.ts" };
		for (const id of ["l1", "l2"]) {
			expect(t.h("tool_call", { toolCallId: id, toolName: "read", input })).toBeUndefined();
			t.h("tool_execution_end", { toolCallId: id, toolName: "read", isError: false, result: { content: [] } });
		}
		expect(t.h("tool_call", { toolCallId: "l3", toolName: "read", input })).toMatchObject({ block: true });
		expect(category(t.spans().find((s) => s.name === "nycode.loop_block"))).toBe("loop");
	});
});
