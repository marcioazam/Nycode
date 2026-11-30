import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Diagnostic } from "vscode-languageserver-protocol";
import { CONFIG_DIR_NAME, ENV_AGENT_DIR } from "../../src/config.ts";
import type { ExtensionAPI, ExtensionContext } from "../../src/core/extensions/types.ts";
import {
	type DiagnosticVerdict,
	LateAdvisoryQueue,
	LSP_HOOK_WALL_BUDGET_MS,
	withWallBudget,
} from "../../src/extensions/lsp/budget.ts";
import lspExtension from "../../src/extensions/lsp/index.ts";
import {
	formatDiagnosticsVerdictSection,
	formatPostEdit,
	formatPostEditWithVerdict,
} from "../../src/extensions/lsp/post-edit.ts";

const savedAgentDir = process.env[ENV_AGENT_DIR];
let baseDir: string;

const sampleError: Diagnostic = {
	range: { start: { line: 0, character: 0 }, end: { line: 0, character: 4 } },
	severity: 1,
	message: "type mismatch",
	source: "ts",
	code: 2322,
};

beforeEach(() => {
	baseDir = realpathSync(mkdtempSync(path.join(tmpdir(), "lsp-honesty-")));
});

afterEach(() => {
	rmSync(baseDir, { recursive: true, force: true });
	if (savedAgentDir === undefined) delete process.env[ENV_AGENT_DIR];
	else process.env[ENV_AGENT_DIR] = savedAgentDir;
});

describe("DiagnosticVerdict formatting & post-edit honesty", () => {
	it("covers all 7 DiagnosticVerdict variants honestly and stays silent only on clean", () => {
		const verdicts: DiagnosticVerdict[] = [
			{ kind: "clean", serverId: "ts", documentVersion: 2 },
			{ kind: "issues", serverId: "ts", errorCount: 1, warningCount: 0, truncated: false },
			{ kind: "cold", serverId: "ts", reason: "warming_up" },
			{ kind: "partial", serverId: "ts", budgetMs: 4000, lateQueued: true },
			{ kind: "stale", serverId: "ts", diagnosticVersion: 1, documentVersion: 3 },
			{ kind: "degraded", serverId: "ts", errorMessage: "crashed" },
			{ kind: "unchecked", reason: "no_matching_server" },
		];

		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [], verdicts[0]!, "/r")).toBe("");
		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [sampleError], verdicts[1]!, "/r")).toContain("type mismatch");
		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [], verdicts[2]!, "/r")).toContain("verdict=cold");
		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [], verdicts[3]!, "/r")).toContain("verdict=partial");
		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [], verdicts[4]!, "/r")).toContain("verdict=stale");
		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [], verdicts[5]!, "/r")).toContain("verdict=degraded");
		expect(formatPostEditWithVerdict("ts", "/r/a.ts", [], verdicts[6]!, "/r")).toContain("verdict=unchecked");

		// 4-arg compatibility preserved.
		expect(formatPostEdit("ts", "/r/a.ts", [], "/r")).toBe("");
		// 5-arg verdict form emits honest notice.
		expect(formatPostEdit("ts", "/r/a.ts", [], "/r", verdicts[2])).toContain("verdict=cold");

		// Explicit lsp_diagnostics section never misrepresents cold/unchecked as clean.
		expect(formatDiagnosticsVerdictSection("/r/a.ts", { kind: "unchecked", reason: "untrusted_project" })).toContain(
			"untrusted",
		);
		expect(formatDiagnosticsVerdictSection("/r/a.ts", verdicts[0]!)).toContain("verdict=clean");
	});
});

describe("LSP_HOOK_WALL_BUDGET_MS, withWallBudget, and LateAdvisoryQueue", () => {
	it("defines expected wall budgets and enforces timeout cleanly", async () => {
		expect(LSP_HOOK_WALL_BUDGET_MS).toEqual({
			tool_result_edit: 4_000,
			turn_end: 2_000,
			session_shutdown: 500,
		});

		const fast = await withWallBudget(Promise.resolve("ok"), 100);
		expect(fast).toEqual({ kind: "completed", value: "ok" });

		const slow = await withWallBudget(new Promise<string>((r) => setTimeout(() => r("late"), 200)), 25);
		expect(slow).toEqual({ kind: "timed_out", budgetMs: 25 });
	});

	it("deduplicates late advisories by file+version and drains each version once", () => {
		const queue = new LateAdvisoryQueue();
		expect(queue.enqueue({ serverId: "ts", file: "/r/a.ts", documentVersion: 1, message: "err v1" })).toBe(true);
		expect(queue.enqueue({ serverId: "ts", file: "/r/a.ts", documentVersion: 1, message: "err v1 dup" })).toBe(false);
		expect(queue.size).toBe(1);

		// Newer version supersedes queued older version for same file.
		expect(queue.enqueue({ serverId: "ts", file: "/r/a.ts", documentVersion: 2, message: "err v2" })).toBe(true);
		expect(queue.size).toBe(1);

		const drained = queue.formatDrain();
		expect(drained).toContain("[LSP late_advisory]");
		expect(drained).toContain("err v2");
		expect(queue.formatDrain()).toBe("");

		// Already-delivered version is not re-enqueued.
		expect(queue.enqueue({ serverId: "ts", file: "/r/a.ts", documentVersion: 2, message: "err v2 again" })).toBe(
			false,
		);
	});
});

describe("cold server and untrusted project honesty end-to-end", () => {
	it("never reports cold or untrusted server as clean", async () => {
		const agentDir = path.join(baseDir, "agent");
		const workspace = path.join(baseDir, "ws");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(path.join(workspace, CONFIG_DIR_NAME), { recursive: true });
		process.env[ENV_AGENT_DIR] = agentDir;

		// Write a slow/silent fake LSP server that initializes but never publishes diagnostics.
		const silentServer = path.join(baseDir, "silent-lsp.mjs");
		writeFileSync(
			silentServer,
			[
				"let buf = Buffer.alloc(0);",
				"function send(msg) {",
				"  const json = JSON.stringify({ jsonrpc: '2.0', ...msg });",
				"  process.stdout.write('Content-Length: ' + Buffer.byteLength(json) + '\\r\\n\\r\\n' + json);",
				"}",
				"process.stdin.on('data', (chunk) => {",
				"  buf = Buffer.concat([buf, chunk]);",
				"  for (;;) {",
				"    const end = buf.indexOf('\\r\\n\\r\\n');",
				"    if (end < 0) return;",
				"    const len = Number(/Content-Length: (\\d+)/i.exec(buf.subarray(0, end).toString())?.[1]);",
				"    if (buf.length < end + 4 + len) return;",
				"    const msg = JSON.parse(buf.subarray(end + 4, end + 4 + len).toString());",
				"    buf = buf.subarray(end + 4 + len);",
				"    if (msg.method === 'initialize') send({ id: msg.id, result: { capabilities: { textDocumentSync: 1 } } });",
				"    else if (msg.method === 'shutdown') send({ id: msg.id, result: null });",
				"    else if (msg.method === 'exit') process.exit(0);",
				"  }",
				"});",
			].join("\n"),
		);

		writeFileSync(path.join(workspace, "marker.root"), "");
		writeFileSync(path.join(workspace, "a.txt"), "hello\n");
		writeFileSync(
			path.join(agentDir, "lsp.json"),
			JSON.stringify({
				servers: [
					{
						id: "silent",
						include: ["**/*.txt"],
						rootMarkers: ["marker.root"],
						bin: process.execPath,
						args: [silentServer],
						cwd: "{root}",
						diagnosticsWaitMs: 50,
					},
				],
			}),
		);

		const handlers = new Map<string, (e: unknown, c: ExtensionContext) => Promise<unknown>>();
		const tools = new Map<
			string,
			{
				execute: (
					id: string,
					p: unknown,
					s: undefined,
					u: undefined,
					c: ExtensionContext,
				) => Promise<{ content: { text: string }[] }>;
			}
		>();
		lspExtension({
			on: (name: string, fn: (e: unknown, c: ExtensionContext) => Promise<unknown>) => handlers.set(name, fn),
			registerTool: (tool: {
				name: string;
				execute: (
					id: string,
					p: unknown,
					s: undefined,
					u: undefined,
					c: ExtensionContext,
				) => Promise<{ content: { text: string }[] }>;
			}) => tools.set(tool.name, tool),
			registerMessageRenderer: () => {},
		} as unknown as ExtensionAPI);

		const ctx = { cwd: workspace, hasUI: false } as unknown as ExtensionContext;
		try {
			const postEdit = (await handlers.get("tool_result")?.(
				{ toolName: "edit", isError: false, input: { path: "a.txt" }, content: [{ type: "text", text: "ok" }] },
				ctx,
			)) as { content: { text: string }[] };
			expect(postEdit).toBeDefined();
			expect(postEdit.content[1]?.text).toContain("verdict=cold");

			const diagRes = await tools
				.get("lsp_diagnostics")!
				.execute("id", { path: "a.txt" }, undefined, undefined, ctx);
			expect(diagRes.content[0]?.text).toContain("verdict=cold");
			expect(diagRes.content[0]?.text).not.toContain("no diagnostics recorded");

			// Unmatched file -> verdict=unchecked (no_matching_server).
			writeFileSync(path.join(workspace, "readme.md"), "# hi");
			const unmatched = await tools
				.get("lsp_diagnostics")!
				.execute("id2", { path: "readme.md" }, undefined, undefined, ctx);
			expect(unmatched.content[0]?.text).toContain("verdict=unchecked");

			// Untrusted project config (no global match for .py) -> verdict=unchecked (untrusted).
			writeFileSync(path.join(workspace, "app.py"), "x = 1\n");
			writeFileSync(
				path.join(workspace, CONFIG_DIR_NAME, "lsp.json"),
				JSON.stringify({ servers: [{ id: "py", bin: "pyright", include: ["**/*.py"] }] }),
			);
			const untrusted = await tools
				.get("lsp_diagnostics")!
				.execute("id3", { path: "app.py" }, undefined, undefined, ctx);
			expect(untrusted.content[0]?.text).toContain("untrusted");
		} finally {
			await handlers.get("session_shutdown")?.({}, ctx);
		}
	});
});
