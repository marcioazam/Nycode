// H-N16 (headless-lean item 18) through the real session path: in a top-level run without a UI, a command that the model
// bounded over 120 s gives the turn back after 120 s and goes on in the background.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type BashToolOptions, createBashToolDefinition } from "../../../src/core/tools/shell/bash.ts";
import { holdTurn } from "../../../src/extensions/_shared/seams/background-shell.ts";
import headlessLean from "../../../src/extensions/headless-lean/index.ts";
import { createHarness, type Harness } from "../harness.ts";

const ENV = [
	"BASH_DEFAULT_TIMEOUT_MS",
	"CLAUDE_CODE_DISABLE_BACKGROUND_TASKS",
	"NYCODE_CODING_AGENT_DIR",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_LONG_RUN",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
];
const BOUNDED = "timeout 590 node vm.js";
let saved: NodeJS.ProcessEnv;
let agentDir: string;
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	agentDir = mkdtempSync(join(tmpdir(), "hn16-suite-"));
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
});
afterEach(() => {
	try {
		for (const harness of harnesses.splice(0)) harness.cleanup();
	} finally {
		holdTurn.set(undefined);
		rmSync(agentDir, { recursive: true, force: true });
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	}
});

/** What the shell gets for one `bash` call of the model: the seconds it may take, and whether it goes on after them. */
async function shellCall(input: Record<string, string | number>, options: BashToolOptions = {}): Promise<unknown> {
	const calls: { timeout: number | undefined; goesOn: boolean }[] = [];
	const bash = createBashToolDefinition(process.cwd(), {
		backgroundOnTimeout: true,
		operations: {
			exec: async (command, _cwd, { timeout }) => {
				calls.push({ timeout, goesOn: command.includes("Still running after 120 s") });
				return { exitCode: 0 };
			},
		},
		...options,
	});
	const harness = await createHarness({ extensionFactories: [(nycode) => nycode.registerTool(bash), headlessLean] });
	harnesses.push(harness);
	await harness.session.bindExtensions({}); // no UI
	harness.setResponses([
		fauxAssistantMessage([fauxToolCall("bash", input)], { stopReason: "toolUse" }),
		fauxAssistantMessage("done"),
	]);
	await harness.session.prompt("go");
	expect(calls).toHaveLength(1);
	return calls[0];
}

describe("headless long run (suite)", () => {
	it.each([
		["a bound over 120 s", { command: BOUNDED }],
		["a bound over 120 s with a longer tool timeout", { command: BOUNDED, timeout: 600 }],
		["a bound over 120 s with a tool timeout of 0, which means the default", { command: BOUNDED, timeout: 0 }],
	])("gives the turn back after 120 s with %s", async (_case, input) => {
		expect(await shellCall(input)).toEqual({ timeout: 180, goesOn: true }); // 60 s of slack to hand the output over
	});

	it.each([
		["a shorter tool timeout", { command: BOUNDED, timeout: 30 }, 30],
		["a bound of 120 s", { command: "timeout 120 node vm.js", timeout: 300 }, 300],
		["no bound", { command: "make -j4", timeout: 900 }, 900],
		["a command that is in the background already", { command: `${BOUNDED} &`, timeout: 900 }, 900],
	])("changes nothing with %s", async (_case, input, timeout) => {
		expect(await shellCall(input)).toEqual({ timeout, goesOn: false });
	});

	it.each([
		["the setting off", { NYCODE_HEADLESS_LONG_RUN: "0" }],
		["the whole extension off", { NYCODE_HEADLESS_LEAN: "0" }],
		["background tasks off", { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" }],
		["a subagent", { NYCODE_SUBAGENT_DEPTH: "1" }],
		["a subagent without a depth", { NYCODE_SUBAGENT: "1" }],
	])("changes nothing with %s", async (_case, env) => {
		Object.assign(process.env, env);
		expect(await shellCall({ command: BOUNDED, timeout: 600 })).toEqual({ timeout: 600, goesOn: false });
	});

	it("stops the command at a configured default below 120 s, as before", async () => {
		process.env.BASH_DEFAULT_TIMEOUT_MS = "60000";
		expect(await shellCall({ command: BOUNDED })).toEqual({ timeout: 60, goesOn: false });
	});

	it.each<[string, BashToolOptions]>([
		["tools.bash.backgroundOnTimeout off", { backgroundOnTimeout: false }],
		[
			"a sandbox around the shell, which would end the command",
			{ sandbox: { mode: "workspace-write", writableRoots: [], allowNetwork: true } },
		],
	])("changes nothing with %s", async (_case, options) => {
		expect(await shellCall({ command: BOUNDED, timeout: 600 }, options)).toEqual({ timeout: 600, goesOn: false });
	});
});
