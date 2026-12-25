// H-N16 (headless-lean item 18) through the real session path: in a top-level run without a UI, a command that the model
// bounded over 120 s gives the turn back after 120 s and goes on in the background. Item 20 (H-N31): the 20th minute of the run.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall, type TranscriptContext } from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BashToolOptions, createBashToolDefinition } from "../../../src/core/tools/shell/bash.ts";
import { holdTurn } from "../../../src/extensions/_shared/seams/background-shell.ts";
import headlessLean from "../../../src/extensions/headless-lean/index.ts";
import { killProcessTree } from "../../../src/process/shell.ts";
import { createHarness, getMessageText, type Harness } from "../harness.ts";

const ENV = [
	"BASH_DEFAULT_TIMEOUT_MS",
	"BASH_MAX_TIMEOUT_MS",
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
/** The clock that the run sees goes `seconds` ahead. */
const runTook = (seconds: number) => {
	const at = performance.now() + seconds * 1000;
	vi.spyOn(performance, "now").mockReturnValue(at);
};
let saved: NodeJS.ProcessEnv;
let agentDir: string;
const harnesses: Harness[] = [];
const left: number[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	agentDir = mkdtempSync(join(tmpdir(), "hn16-suite-"));
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
});
afterEach(() => {
	vi.restoreAllMocks();
	for (const pid of left.splice(0)) killProcessTree(pid);
	try {
		for (const harness of harnesses.splice(0)) harness.cleanup();
	} finally {
		holdTurn.set(undefined);
		rmSync(agentDir, { recursive: true, force: true });
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	}
});

/**
 * What the shell gets for one `bash` call of the model, made `took` seconds after the prompt: the seconds it may take, and whether
 * it goes on after them, by the script around the command (item 18) or because the process is handed over (item 20).
 */
async function shellCall(
	input: Record<string, string | number>,
	options: BashToolOptions = {},
	took = 0,
): Promise<unknown> {
	const calls: { timeout: number | undefined; goesOn: string | false }[] = [];
	const bash = createBashToolDefinition(process.cwd(), {
		backgroundOnTimeout: true,
		operations: {
			exec: async (command, _cwd, { timeout, onTimeoutAdopt }) => {
				const script = /Still running after \d+ s/.exec(command)?.[0];
				calls.push({ timeout, goesOn: script ?? (onTimeoutAdopt ? "handed over" : false) });
				return { exitCode: 0 };
			},
		},
		...options,
	});
	const harness = await createHarness({ extensionFactories: [(nycode) => nycode.registerTool(bash), headlessLean] });
	harnesses.push(harness);
	await harness.session.bindExtensions({}); // no UI
	harness.setResponses([
		() => {
			if (took) runTook(took);
			return fauxAssistantMessage([fauxToolCall("bash", input)], { stopReason: "toolUse" });
		},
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
		expect(await shellCall(input)).toEqual({ timeout: 180, goesOn: "Still running after 120 s" }); // 60 s of slack to hand the output over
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
	const LONG = { command: "bash check.sh", timeout: 1800 };

	it.each([
		["the rest of the first 20 minutes", 300, 900],
		["10 minutes when less than that is left of them", 900, 600],
		["10 minutes once they are over", 1300, 600],
	])("a call that asked for 30 minutes holds the turn for %s", async (_case, took, timeout) => {
		expect(await shellCall(LONG, {}, took)).toEqual({ timeout, goesOn: "handed over" });
	});

	it("keeps the 120 s of a bound that the model wrote", async () => {
		const held = await shellCall({ command: BOUNDED, timeout: 1800 }, {}, 1300);
		expect(held).toEqual({ timeout: 180, goesOn: "Still running after 120 s" });
	});

	it.each<[string, Record<string, string | number>, NodeJS.ProcessEnv, number]>([
		["a call that asked for 10 minutes", { command: "make", timeout: 600 }, {}, 600],
		["a call that asked for nothing", { command: "make" }, {}, 600],
		["a cap of 10 minutes", LONG, { BASH_MAX_TIMEOUT_MS: "600000" }, 600],
		["the setting off", LONG, { NYCODE_HEADLESS_RUN_CLOCK: "0" }, 1800],
		["a subagent", LONG, { NYCODE_SUBAGENT_DEPTH: "1" }, 1800],
	])("changes nothing with %s", async (_case, input, env, timeout) => {
		Object.assign(process.env, env);
		expect(await shellCall(input, {}, 1300)).toEqual({ timeout, goesOn: false });
	});

	/** The messages of the request after a message with `calls` long calls, each still running with `ok 1` printed (or ended with `ended`). */
	async function requestAfter(calls: number, ended?: string): Promise<TranscriptContext["messages"]> {
		const bash = createBashToolDefinition(process.cwd(), {
			backgroundOnTimeout: true,
			operations: {
				exec: async (_command, _cwd, { onData, onTimeoutAdopt }) => {
					onData(Buffer.from(ended ?? "ok 1\n"));
					if (ended !== undefined) return { exitCode: 0 };
					const child = spawn("sleep", ["20"], { detached: true, stdio: ["ignore", "pipe", "pipe"] });
					if (child.pid) left.push(child.pid);
					const adopted = onTimeoutAdopt?.(child);
					return adopted ? { exitCode: 0, adopted } : { exitCode: 0 };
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
			() => {
				runTook(1300);
				return fauxAssistantMessage(
					Array.from({ length: calls }, () => fauxToolCall("bash", LONG)),
					{ stopReason: "toolUse" },
				);
			},
			(context: TranscriptContext) => {
				last = context.messages.filter((m) => m.role !== "system");
				return fauxAssistantMessage("done");
			},
		]);
		await harness.session.prompt("go");
		expect(harness.eventsOfType("turn_end")).toHaveLength(2); // no turn after the answer
		return last;
	}

	it.runIf(process.platform !== "win32").each([1, 2])(
		"%i calls that give the turn back bring one message with the time of the run, after the results",
		async (calls) => {
			const messages = await requestAfter(calls);
			const results = Array.from({ length: calls }, () => "toolResult");
			expect(messages.map((m) => m.role)).toEqual(["user", "assistant", ...results, "user"]);
			const result = getMessageText(messages[2]);
			expect(result).toMatch(
				/^ok 1\n+\[bash-timeout\] Still running after 600 s: left running in the background \(pid \d+, log /,
			);
			expect(result).not.toContain("task_stop");
			expect(getMessageText(messages.at(-1))).toContain("This run has taken 21 minutes so far");
		},
	);

	it.runIf(process.platform !== "win32")("says nothing in the next prompt when the message was aborted", async () => {
		const bash = createBashToolDefinition(process.cwd(), {
			backgroundOnTimeout: true,
			operations: {
				exec: async (_command, _cwd, { onTimeoutAdopt }) => {
					const child = spawn("sleep", ["20"], { detached: true, stdio: ["ignore", "pipe", "pipe"] });
					if (child.pid) left.push(child.pid);
					const adopted = onTimeoutAdopt?.(child);
					void harness.session.abort();
					return adopted ? { exitCode: 0, adopted } : { exitCode: 0 };
				},
			},
		});
		const harness = await createHarness({
			extensionFactories: [(nycode) => nycode.registerTool(bash), headlessLean],
		});
		harnesses.push(harness);
		await harness.session.bindExtensions({});
		harness.setResponses([
			() => {
				runTook(1300);
				return fauxAssistantMessage([fauxToolCall("bash", LONG)], { stopReason: "toolUse" });
			},
			fauxAssistantMessage("done"),
			fauxAssistantMessage("done again"),
		]);
		await harness.session.prompt("go");
		await harness.session.prompt("and now");
		expect(JSON.stringify(harness.session.messages)).not.toContain("This run has taken");
	});

	it("says nothing after a call that ended, whatever it printed", async () => {
		const printed = "[bash-timeout] Still running after 600 s: left running in the background\n";
		expect(await requestAfter(1, printed)).toHaveLength(3);
	});
});
