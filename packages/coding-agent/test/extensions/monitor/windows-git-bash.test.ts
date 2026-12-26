// On Windows, Git Bash gets the command in NYCODE_BASH_COMMAND and not as an argument (src/process/shell.ts). `run` and
// `monitor` appended it to the arguments all the same: every background command failed, or ran an inherited value of the
// variable. The real bash runs here, with only the platform set to win32.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import { setActiveSandboxRuntime } from "../../../src/core/sandbox/runtime.ts";
import monitorExtension from "../../../src/extensions/monitor/index.ts";
import { RunRegistry } from "../../../src/extensions/run/registry.ts";
import { startShell } from "../../../src/extensions/run/shell.ts";

const hostPlatform = process.platform;
const shellPath = "/bin/bash";
// `$0` is the shell only when nothing follows the runner in the arguments.
const command = "echo first\necho second $0 [$NYCODE_BASH_COMMAND]";

describe.skipIf(hostPlatform === "win32")("background commands through Git Bash on Windows", () => {
	let dir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "win-bg-"));
		vi.stubEnv("NYCODE_RUNS_DIR", dir);
		Object.defineProperty(process, "platform", { configurable: true, value: "win32" });
	});

	afterEach(() => {
		setActiveSandboxRuntime(undefined);
		Object.defineProperty(process, "platform", { configurable: true, value: hostPlatform });
		vi.unstubAllEnvs();
		rmSync(dir, { recursive: true });
	});

	// A sandbox that is on may leave a command as it is: the shell of the settings then runs it.
	const sandboxOnButNotWrapping = (): void =>
		setActiveSandboxRuntime({
			getStatus: () => ({ enabled: true }),
			prepareCommandSpawn: async (text: string, cwd: string, env: NodeJS.ProcessEnv) => ({
				file: "not used",
				args: [text],
				cwd,
				env,
				sandboxed: false,
			}),
		} as unknown as Parameters<typeof setActiveSandboxRuntime>[0]);
	const cases = [
		{ inherited: undefined, sandbox: false },
		{ inherited: "echo inherited", sandbox: false },
		{ inherited: "echo inherited", sandbox: true },
	];

	it.each(cases)("run executes its command: $inherited, sandbox $sandbox", async ({ inherited, sandbox }) => {
		if (sandbox) sandboxOnButNotWrapping();
		vi.stubEnv("NYCODE_BASH_COMMAND", inherited);
		const reg = new RunRegistry();
		const run = startShell(reg, { command, cwd: dir, shellPath });
		await vi.waitFor(() => expect(run.state).not.toBe("running"));
		expect(readFileSync(run.logPath as string, "utf8")).toBe(`first\nsecond ${shellPath} []\n`);
		expect(run.exitCode).toBe(0);
	});

	it.each(cases)("monitor executes its command: $inherited, sandbox $sandbox", async ({ inherited, sandbox }) => {
		if (sandbox) sandboxOnButNotWrapping();
		vi.stubEnv("NYCODE_BASH_COMMAND", inherited);
		const handlers = new Map<string, (event: unknown, ctx: unknown) => void>();
		const messages: string[] = [];
		let tool: { execute: (...args: unknown[]) => Promise<unknown> } | undefined;
		monitorExtension({
			on: (name: string, handler: (event: unknown, ctx: unknown) => void) => handlers.set(name, handler),
			registerTool: (definition: typeof tool) => {
				tool = definition;
			},
			getActiveTools: () => ["bash", "monitor"],
			setActiveTools: () => {},
			getSettings: () => ({ shellPath }),
			sendMessage: (message: { content: string }) => messages.push(message.content),
		} as unknown as ExtensionAPI);
		handlers.get("session_start")?.({}, { sessionManager: { getBranch: () => [] } });
		await tool?.execute("id", { description: "d", command }, undefined, undefined, { hasUI: true, cwd: dir });
		await vi.waitFor(() => expect(messages.join("\n")).toMatch(/ended: the command exited with code 0/));
		expect(messages.join("\n")).toContain(`first\nsecond ${shellPath} []`);
	});
});
