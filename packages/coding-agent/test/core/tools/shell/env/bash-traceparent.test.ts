// AC7/AC8 of the 2026-12-10 observability plan: a shell command carries the TRACEPARENT of its own `execute_tool` span.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createBashToolDefinition } from "../../../../../src/core/tools/shell/bash.ts";
import type { ExtensionAPI, ExtensionToolContext } from "../../../../../src/core/extensions/types.ts";
import { backgroundShell } from "../../../../../src/extensions/_shared/seams/background-shell.ts";
import { toolTraceparent } from "../../../../../src/extensions/_shared/trace/trace-seams.ts";
import runExtension from "../../../../../src/extensions/run/index.ts";
import { sharedRegistry } from "../../../../../src/extensions/run/registry.ts";

const TP = "00-0123456789abcdef0123456789abcdef-0123456789abcdef-01";
const INHERITED = "00-ffffffffffffffffffffffffffffffff-ffffffffffffffff-01";

function bashCapturingEnv() {
	const envs: NodeJS.ProcessEnv[] = [];
	const tool = createBashToolDefinition(process.cwd(), {
		exposeSessionEnvironment: false,
		spawnHook: (context) => {
			envs.push(context.env);
			return context;
		},
		operations: { exec: async () => ({ exitCode: 0 }) },
	});
	return { tool, envs };
}

// Only what the shell tool reads: an interactive session (background runs need one) in the test cwd.
const ctx = { hasUI: true, cwd: process.cwd() } as unknown as ExtensionToolContext;

afterEach(() => {
	toolTraceparent.set(undefined);
	backgroundShell.set(undefined);
	delete process.env.TRACEPARENT;
});

describe("bash TRACEPARENT", () => {
	it("passes the tool span's traceparent to a foreground command", async () => {
		toolTraceparent.set((id) => (id === "tc-1" ? TP : undefined));
		process.env.TRACEPARENT = INHERITED;
		const { tool, envs } = bashCapturingEnv();
		await tool.execute("tc-1", { command: "true" }, undefined, undefined, ctx);
		expect(envs[0]?.TRACEPARENT).toBe(TP);
	});

	it("passes it to a run_in_background command too", async () => {
		toolTraceparent.set((id) => (id === "tc-bg" ? TP : undefined));
		const started: Array<NodeJS.ProcessEnv | undefined> = [];
		backgroundShell.set((_command, _cwd, options) => {
			started.push(options?.env);
			return { id: "run-1", logPath: "/tmp/run-1.log" };
		});
		const { tool } = bashCapturingEnv();
		await tool.execute("tc-bg", { command: "sleep 1", run_in_background: true }, undefined, undefined, ctx);
		expect(started[0]?.TRACEPARENT).toBe(TP);
	});

	it("leaves the inherited TRACEPARENT alone without diagnostics or without a span for the call", async () => {
		process.env.TRACEPARENT = INHERITED;
		const { tool, envs } = bashCapturingEnv();
		await tool.execute("tc-1", { command: "true" }, undefined, undefined, ctx);
		toolTraceparent.set(() => undefined);
		await tool.execute("tc-2", { command: "true" }, undefined, undefined, ctx);
		expect(envs.map((env) => env.TRACEPARENT)).toEqual([INHERITED, INHERITED]);
	});

	// Review finding of the 2026-12-10 change: the run extension started background commands with the process
	// environment and dropped the one the shell tool built, so the command saw the prompt root's TRACEPARENT.
	it.skipIf(process.platform === "win32")(
		"a run_in_background command started by the run extension sees its tool span's TRACEPARENT",
		async () => {
			const dir = mkdtempSync(join(tmpdir(), "nycode-bash-tp-"));
			const prevRunsDir = process.env.NYCODE_RUNS_DIR;
			process.env.NYCODE_RUNS_DIR = dir;
			try {
				const api: Pick<ExtensionAPI, "registerTool" | "on" | "sendMessage" | "getSettings" | "events"> = {
					registerTool: () => () => {},
					on: (() => {}) as unknown as ExtensionAPI["on"],
					sendMessage() {},
					getSettings: () => ({}),
					events: { emit() {}, on: () => () => {} },
				};
				runExtension(api as ExtensionAPI);
				toolTraceparent.set((id) => (id === "tc-run" ? TP : undefined));
				process.env.TRACEPARENT = INHERITED; // what the process env holds while the prompt runs: its root
				const tool = createBashToolDefinition(dir, { exposeSessionEnvironment: false });
				const result = await tool.execute(
					"tc-run",
					{ command: 'printf %s "$TRACEPARENT"', run_in_background: true },
					undefined,
					undefined,
					{ hasUI: true, cwd: dir } as unknown as ExtensionToolContext,
				);
				const text = result.content.map((c) => (c.type === "text" ? c.text : "")).join("");
				const id = /with ID: (\S+)\./.exec(text)?.[1];
				expect(id).toBeDefined();
				const done = await sharedRegistry().waitFor(id ?? "", 10_000);
				expect(done?.state).toBe("done");
				const output = readFileSync(done?.logPath ?? "", "utf8");
				expect(output).toContain(TP);
				expect(output).not.toContain(INHERITED);
			} finally {
				if (prevRunsDir === undefined) delete process.env.NYCODE_RUNS_DIR;
				else process.env.NYCODE_RUNS_DIR = prevRunsDir;
				rmSync(dir, { recursive: true, force: true });
			}
		},
	);
});
