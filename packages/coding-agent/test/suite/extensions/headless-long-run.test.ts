// H-N16 (headless-lean item 18) through the real session path: in a top-level run without a UI, a command that the model
// bounded over 120 s gives the turn back after 120 s and goes on in the background. Item 20 (H-N29): the 20th minute of the run.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall, type TranscriptContext } from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BashToolOptions, createBashToolDefinition } from "../../../src/core/tools/shell/bash.ts";
import { holdTurn } from "../../../src/extensions/_shared/seams/background-shell.ts";
import headlessLean from "../../../src/extensions/headless-lean/index.ts";
import { createHarness, getMessageText, type Harness } from "../harness.ts";

const ENV = [
	"BASH_DEFAULT_TIMEOUT_MS",
	"CLAUDE_CODE_DISABLE_BACKGROUND_TASKS",
	"NYCODE_CODING_AGENT_DIR",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_LONG_RUN",
	"NYCODE_HEADLESS_RUN_CLOCK",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
];
const BOUNDED = "timeout 590 node vm.js";
const runTook = (seconds: number) => vi.spyOn(process, "uptime").mockReturnValue(seconds);
let saved: NodeJS.ProcessEnv;
let agentDir: string;
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	agentDir = mkdtempSync(join(tmpdir(), "hn16-suite-"));
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	runTook(5); // not the real one: this worker may be older than the 20 minutes of item 20
});
afterEach(() => {
	vi.restoreAllMocks();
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
				calls.push({ timeout, goesOn: command.includes("Still running after ") });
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

describe("headless run clock (suite)", () => {
	it.each([
		["the rest of the first 20 minutes", 300, 900],
		["10 minutes once they are over", 1300, 600],
	])("a call that asked for 30 minutes holds the turn for %s", async (_case, elapsed, seconds) => {
		runTook(elapsed);
		expect(await shellCall({ command: "bash check.sh", timeout: 1800 })).toEqual({
			timeout: seconds + 60,
			goesOn: true,
		});
	});

	it("keeps the 120 s of a bound that the model wrote", async () => {
		runTook(1300);
		expect(await shellCall({ command: BOUNDED, timeout: 1800 })).toEqual({ timeout: 180, goesOn: true });
	});

	it.each<[string, Record<string, string | number>, NodeJS.ProcessEnv]>([
		["a call that asked for 10 minutes", { command: "make", timeout: 600 }, {}],
		["a call that asked for nothing", { command: "make" }, {}],
		["the setting off", { command: "make", timeout: 1800 }, { NYCODE_HEADLESS_RUN_CLOCK: "0" }],
		["a subagent", { command: "make", timeout: 1800 }, { NYCODE_SUBAGENT_DEPTH: "1" }],
	])("changes nothing with %s", async (_case, input, env) => {
		runTook(1300);
		Object.assign(process.env, env);
		expect(await shellCall(input)).toEqual({ timeout: input.timeout ?? 600, goesOn: false });
	});

	/** The messages of the request that follows a call which printed `output`. */
	async function requestAfter(output: string): Promise<TranscriptContext["messages"]> {
		const bash = createBashToolDefinition(process.cwd(), {
			backgroundOnTimeout: true,
			operations: {
				exec: async (_command, _cwd, { onData }) => {
					onData(Buffer.from(output));
					return { exitCode: 0 };
				},
			},
		});
		const harness = await createHarness({
			extensionFactories: [(nycode) => nycode.registerTool(bash), headlessLean],
		});
		harnesses.push(harness);
		await harness.session.bindExtensions({});
		let last: TranscriptContext["messages"] = [];
		harness.setResponses([
			fauxAssistantMessage([fauxToolCall("bash", { command: "bash check.sh", timeout: 1800 })], {
				stopReason: "toolUse",
			}),
			(context: TranscriptContext) => {
				last = context.messages.filter((m) => m.role !== "system");
				return fauxAssistantMessage("done");
			},
		]);
		await harness.session.prompt("go");
		return last;
	}

	it("tells the time that the run has taken, in a user message after the result", async () => {
		runTook(1300);
		const messages = await requestAfter("ok 1\n[bash-timeout] Still running after 600 s: left running\n");
		expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "toolResult", "user"]);
		expect(getMessageText(messages[3])).toContain("This run has taken 21 minutes so far");
	});

	it("says nothing after a call that ended", async () => {
		runTook(1300);
		expect(await requestAfter("ok 1\n")).toHaveLength(3);
	});
});
