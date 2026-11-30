// Audit finding 23: the `debug` tool drives a DAP adapter (a fake one speaking the real framing).
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ExtensionAPI, ToolDefinition } from "../../../../src/core/extensions/types.ts";
import { DapClient } from "../../../../src/extensions/dap/client.ts";
import dapExtension, { loadAdapters } from "../../../../src/extensions/dap/index.ts";

const fakeAdapter = fileURLToPath(new URL("./fake-adapter.mjs", import.meta.url));

function load(env: Record<string, string>, agentDir: string) {
	const tools: Record<string, ToolDefinition> = {};
	const handlers: Record<string, () => unknown> = {};
	dapExtension(
		{
			registerTool: (tool: ToolDefinition) => {
				tools[tool.name] = tool;
			},
			on: (name: string, fn: () => unknown) => {
				handlers[name] = fn;
			},
		} as unknown as ExtensionAPI,
		env,
		() => agentDir,
	);
	const cwd = mkdtempSync(join(tmpdir(), "dap-ws-"));
	const call = async (params: Record<string, unknown>) => {
		const result = await tools.debug.execute("d", params as never, undefined, undefined, { cwd } as never);
		return result.content[0]?.type === "text" ? result.content[0].text : "";
	};
	return { tools, handlers, call };
}

function agentDirWithFake(): string {
	const dir = mkdtempSync(join(tmpdir(), "dap-"));
	writeFileSync(
		join(dir, "dap.json"),
		JSON.stringify({ adapters: { fake: { command: process.execPath, args: [fakeAdapter] }, broken: { args: [] } } }),
	);
	return dir;
}

describe("debug tool", () => {
	it("is not registered without NYCODE_DAP=1, and is deferred when it is", () => {
		expect(load({}, agentDirWithFake()).tools.debug).toBeUndefined();
		expect(load({ NYCODE_DAP: "1" }, agentDirWithFake()).tools.debug.exposure).toBe("deferred");
	});

	it("launches to a breakpoint, inspects, steps and runs to the end", async () => {
		const { call } = load({ NYCODE_DAP: "1" }, agentDirWithFake());
		const launched = await call({
			action: "launch",
			adapter: "fake",
			program: "app.py",
			breakpoints: [{ path: "app.py", lines: [12] }],
		});
		expect(launched).toContain("Stopped (breakpoint).");
		expect(launched).toContain("#100 main at /w/app.py:12");
		expect(await call({ action: "variables" })).toBe("Locals:\n  total = 120 (int)");
		expect(await call({ action: "evaluate", expression: "x+1" })).toBe("eval(x+1)@12 (str)");
		expect(await call({ action: "next" })).toContain("Stopped (step).\n#100 main at /w/app.py:13");
		expect(await call({ action: "set_breakpoints", path: "app.py", lines: [20, 30] })).toBe(
			"line 20: set\nline 30: set",
		);
		const finished = await call({ action: "continue" });
		expect(finished).toContain("Program terminated.");
		expect(finished).toContain("Program output:\ndone");
		expect(await call({ action: "stack" })).toBe("No debug session: use action launch first.");
	});

	it("names the known adapters for an unknown one and stops cleanly", async () => {
		const { call, handlers } = load({ NYCODE_DAP: "1" }, agentDirWithFake());
		expect(await call({ action: "launch", adapter: "nope" })).toBe(
			'Unknown adapter "nope". Known: python, lldb, fake.',
		);
		await call({
			action: "launch",
			adapter: "fake",
			program: "app.py",
			breakpoints: [{ path: "app.py", lines: [3] }],
		});
		expect(await call({ action: "stop" })).toBe("Debug session stopped.");
		handlers.session_shutdown();
	});

	it("reports a launch whose adapter cannot start", async () => {
		const dir = mkdtempSync(join(tmpdir(), "dap-missing-"));
		writeFileSync(
			join(dir, "dap.json"),
			JSON.stringify({ adapters: { gone: { command: "nycode-no-such-adapter" } } }),
		);
		const { call } = load({ NYCODE_DAP: "1" }, dir);
		expect(await call({ action: "launch", adapter: "gone", program: "x" })).toMatch(/^Launch failed:/);
	});

	it("reports a failed request and an adapter that exits mid-session", async () => {
		const { call } = load({ NYCODE_DAP: "1" }, agentDirWithFake());
		await call({
			action: "launch",
			adapter: "fake",
			program: "app.py",
			breakpoints: [{ path: "app.py", lines: [5] }],
		});
		await expect(call({ action: "evaluate", expression: "fail" })).rejects.toThrow("evaluate failed: name error");
		await expect(call({ action: "evaluate", expression: "crash" })).rejects.toThrow("debug adapter exited (code 3)");
		await expect(call({ action: "stack" })).rejects.toThrow("debug adapter exited");
	});

	it("times out a request the adapter never answers", async () => {
		const client = new DapClient(process.execPath, ["-e", "setInterval(() => {}, 1000)"], process.cwd());
		await expect(client.request("initialize", {}, 50)).rejects.toThrow("initialize: no response in 50 ms");
		expect(await client.waitForEvent(["stopped"], 20)).toBeUndefined();
		client.kill();
	});

	it("keeps only well-formed adapters from dap.json", () => {
		expect(Object.keys(loadAdapters(agentDirWithFake()))).toEqual(["python", "lldb", "fake"]);
	});
});
