// H-N15 (headless-lean item 17) through the real session path: after a bash call that leaves a process running with a relative
// path to a file of the request, the next model request ends with the reminder, after the tool result and in a user message.
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall, type TranscriptContext } from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBashToolDefinition } from "../../../src/core/tools/shell/bash.ts";
import headlessLean from "../../../src/extensions/headless-lean/index.ts";
import { createHarness, getMessageText, type Harness } from "../harness.ts";

const ENV = [
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_LEFT_RUNNING",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_CODING_AGENT_DIR",
];
const MARK = "<system-reminder>Your last bash call left process ";
let saved: NodeJS.ProcessEnv;
let agentDir: string;
let pids: number[];
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	agentDir = mkdtempSync(join(tmpdir(), "hn15-suite-"));
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	pids = [];
});
afterEach(() => {
	for (const pid of pids) {
		try {
			process.kill(pid);
		} catch {} // already gone
	}
	for (const harness of harnesses.splice(0)) harness.cleanup();
	rmSync(agentDir, { recursive: true, force: true });
	for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
	Object.assign(process.env, saved);
});

/** The messages of the model request after `commands`, one bash call each. `@` in the texts is the session's directory. */
async function requestAfter(commands: string[], request = "Follow @/app.log"): Promise<TranscriptContext> {
	const harness = await createHarness({
		extensionFactories: [(nycode) => nycode.registerTool(createBashToolDefinition("/")), headlessLean],
	});
	harnesses.push(harness);
	const dir = realpathSync(harness.tempDir);
	await harness.session.bindExtensions({}); // no UI
	let last: TranscriptContext | undefined;
	const calls = commands.map((command) => fauxToolCall("bash", { command: command.replaceAll("@", dir) }));
	harness.setResponses([
		...calls.map((call) => () => fauxAssistantMessage([call], { stopReason: "toolUse" })),
		(context: TranscriptContext) => {
			last = context;
			return fauxAssistantMessage("done");
		},
	]);
	await harness.session.prompt(request.replaceAll("@", dir));
	if (!last) throw new Error("the model got no request after the commands");
	for (const message of last.messages) {
		if (message.role === "toolResult")
			for (const m of getMessageText(message).matchAll(/pid=(\d+)/g)) pids.push(Number(m[1]));
	}
	return last;
}

/** A process that lives on with `path` as its argument; the call returns after it had time to start. */
const follow = (path: string) =>
	`${process.execPath} -e 'setTimeout(() => {}, 30000)' ${path} >/dev/null 2>&1 & echo pid=$!; sleep 0.5`;
const reminders = (context: TranscriptContext) =>
	context.messages
		.filter((m) => m.role === "user")
		.map(getMessageText)
		.filter((text) => text.startsWith(MARK));

describe.skipIf(process.platform !== "linux")("headless left-running reminder (suite)", () => {
	it("ends the next request, after the tool result", async () => {
		const context = await requestAfter([follow("app.log")]);
		const roles = context.messages.map((m) => m.role).filter((role) => role !== "system");
		expect(roles).toEqual(["user", "assistant", "toolResult", "user"]);
		expect(reminders(context)).toEqual([
			expect.stringMatching(new RegExp(`${MARK}${pids[0]} running, .*/app\\.log\\. `)),
		]);
	});

	it("comes once for each file", async () => {
		expect(reminders(await requestAfter([follow("app.log"), follow("app.log")]))).toHaveLength(1);
	});

	it.each([
		["the full path", follow("@/app.log"), undefined, {}],
		["a file the request does not name", follow("app.log"), "Follow the log", {}],
		["a command that ends", "cat app.log & wait", undefined, {}],
		["the setting off", follow("app.log"), undefined, { NYCODE_HEADLESS_LEFT_RUNNING: "0" }],
		["a subagent", follow("app.log"), undefined, { NYCODE_SUBAGENT_DEPTH: "1" }],
	])("does not come for %s", async (_case, command, request, env) => {
		Object.assign(process.env, env);
		expect(reminders(await requestAfter([command], request))).toEqual([]);
	});
});
