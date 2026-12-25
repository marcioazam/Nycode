// Item 18 of the headless-lean extension (docs/specs/0002-headless-lean.md): the bound a model writes on its own command. The
// session path is in test/suite/extensions/headless-long-run.test.ts.
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionToolContext } from "../../../src/core/extensions/types.ts";
import { createBashToolDefinition } from "../../../src/core/tools/shell/bash.ts";
import { type Hold, holdTurn } from "../../../src/extensions/_shared/seams/background-shell.ts";
import { boundSeconds } from "../../../src/extensions/headless-lean/processes/long-run.ts";
import { clockReminder, clockSeconds, keepRunning } from "../../../src/extensions/headless-lean/processes/run-clock.ts";
import { killProcessTree } from "../../../src/process/shell.ts";

describe("boundSeconds", () => {
	it.each([
		["cd /app; timeout 590 node vm.js > /tmp/out.txt 2>&1; tail -5 /tmp/out.txt", 590],
		["(timeout -k 5 10m make -j4 2>&1 | tail)", 600],
		["timeout --signal=KILL 1h ./server", 3600],
		["timeout 30 a; timeout 300 b", 300],
		["time (timeout 200s python3 interp.py)", 200],
	])("%s", (command, seconds) => {
		expect(boundSeconds(command)).toBe(seconds);
	});

	it.each([
		"make -j4",
		"npm run test -- --timeout 5000 x",
		"echo 'no timeout here'",
		"curl --max-time 600 x",
		"my-timeout 900 x",
	])("%s has none", (command) => {
		expect(boundSeconds(command)).toBe(0);
	});
});

// Item 20: the clock of the run.
describe("clockSeconds", () => {
	it.each([
		["the time left until the 20th minute", 1800, 300, 900],
		["a fraction of a second, up", 1800, 299.2, 901],
		["at least 10 minutes just before it", 1800, 1100, 600],
		["10 minutes after it", 1800, 4000, 600],
	])("holds the turn for %s", (_case, timeout, elapsed, seconds) => {
		expect(clockSeconds("bash check.sh", timeout, elapsed)).toBe(seconds);
	});

	it.each([
		["a call that ends before the 20th minute", "make", 900, 300],
		["a call of 10 minutes after it", "make", 600, 4000],
		["a call without a timeout", "make", undefined, 4000],
		["a command that is in the background already", "make &", 1800, 4000],
		["a fixed sleep", "sleep 1500", 1800, 4000],
	])("leaves %s alone", (_case, command, timeout, elapsed) => {
		expect(clockSeconds(command, timeout, elapsed)).toBeUndefined();
	});
});

it("clockReminder says how long the run has taken", () => {
	const text = clockReminder(1261);
	expect(text).toContain("This run has taken 21 minutes so far");
	expect(text).toMatch(/^<system-reminder>/);
});

describe.skipIf(process.platform === "win32")("keepRunning", () => {
	const started: ChildProcess[] = [];
	afterEach(() => {
		vi.unstubAllEnvs();
		holdTurn.set(undefined);
		for (const child of started.splice(0)) if (child.pid) killProcessTree(child.pid);
	});
	const start = (script: string) => {
		const child = spawn("bash", ["-c", script], { detached: true, stdio: ["ignore", "pipe", "pipe"] });
		started.push(child);
		return child;
	};
	const adopt = (child: ChildProcess, left: number) =>
		keepRunning({ child, command: "", cwd: "/", initialOutput: "before\n" }, 600, left);
	const closed = (child: ChildProcess) => new Promise((resolve) => child.once("close", resolve));

	it("writes both streams and the exit code to the log that the notice names", async () => {
		const child = start("sleep 0.2; echo out; echo err >&2; exit 3");
		const { logPath, notice } = adopt(child, 60);
		await closed(child);
		expect(readFileSync(logPath, "utf8")).toMatch(/^before\n(?:out\nerr|err\nout)\n$/);
		expect(readFileSync(`${logPath}.rc`, "utf8")).toBe("3\n");
		expect(statSync(dirname(logPath)).mode & 0o077).toBe(0);
		expect(notice).toContain(
			`Still running after 600 s: left running in the background (pid ${child.pid}, log ${logPath})`,
		);
		expect(notice).toContain("for 1 more minutes at most");
	});

	it("stops the command, with what it started, at the timeout that the call asked for", async () => {
		const child = start("sleep 30 & sleep 30");
		const { logPath } = adopt(child, 0.2);
		await closed(child); // both `sleep` hold the pipes: they close only when the whole group is gone
		expect(readFileSync(`${logPath}.rc`, "utf8")).toBe("SIGTERM\n");
	});

	it("goes on without a log when none can be made, and says so", async () => {
		vi.stubEnv("TMPDIR", "/nonexistent");
		const child = start("sleep 0.1; echo out; exit 3");
		const { notice } = adopt(child, 60);
		expect(await closed(child)).toBe(3);
		expect(notice).toMatch(/\(pid \d+, its output is not saved: .*ENOENT/);
		expect(notice).not.toContain("tail -n 50");
	});

	it("through the bash tool: the output so far in the result, the rest in the log, nothing twice", async () => {
		const hold: Hold = { seconds: 0.5, adopt: (input) => keepRunning(input, 0.5, 60) };
		holdTurn.set(() => hold);
		const tool = createBashToolDefinition(process.cwd(), {
			backgroundOnTimeout: true,
			exposeSessionEnvironment: false,
		});
		const ctx = { hasUI: false, cwd: process.cwd() } as unknown as ExtensionToolContext;
		const command = "for i in 1 2 3 4 5 6 7 8; do echo line $i; sleep 0.15; done; exit 4";
		const result = await tool.execute("t1", { command, timeout: 1800 }, undefined, undefined, ctx);
		const text = result.content.map((c) => (c.type === "text" ? c.text : "")).join("");
		expect(text).toMatch(/^line 1\n[\s\S]*Still running after 0\.5 s/);
		expect(text).not.toContain("line 8");
		const logPath = /log (\S+)\)/.exec(text)?.[1] ?? "";
		await vi.waitFor(() => expect(readFileSync(`${logPath}.rc`, "utf8")).toBe("4\n"));
		expect(readFileSync(logPath, "utf8")).toBe("line 1\nline 2\nline 3\nline 4\nline 5\nline 6\nline 7\nline 8\n");
	});

	it("ends with the process of the run, and does not hold its end", () => {
		const script = `
			import { spawn } from "node:child_process";
			import { keepRunning } from ${JSON.stringify(new URL("../../../src/extensions/headless-lean/processes/run-clock.ts", import.meta.url).href)};
			const child = spawn("bash", ["-c", "echo $$; sleep 30"], { detached: true, stdio: ["ignore", "pipe", "pipe"] });
			child.stdout.once("data", (pid) => { keepRunning({ child, command: "", cwd: "/" }, 600, 60); console.log(String(pid)); });`;
		const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
			encoding: "utf8",
			timeout: 20_000,
		});
		expect(run.status, run.stderr).toBe(0);
		const pid = Number(run.stdout);
		expect(pid).toBeGreaterThan(1);
		expect(() => process.kill(-pid, 0)).toThrow(); // the group is gone
	});
});
