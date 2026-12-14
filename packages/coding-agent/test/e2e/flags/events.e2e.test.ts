// Event flags of the JSON stream (docs/cli.md): --include-hook-events and --forward-subagent-text. Each stream-json
// record is one JSON line; the same events flow with `--mode json` and with `--output-format stream-json`.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { HEADLESS_ALL_TOOLS, NO_RESPAWN } from "../agentic/helpers.ts";
import { jsonLines, runCli } from "../support/cli.ts";
import { type FakeLlm, reply, toolCall, toolResults, userTexts } from "../support/fake-llm.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
import { test } from "./helpers.ts";

type Rec = Record<string, unknown>;
const FORMATS = [
	{ name: "--mode json", args: ["--mode", "json"] },
	{ name: "--output-format stream-json", args: ["--output-format", "stream-json"] },
];
const ofType = (records: Rec[], type: string): Rec[] => records.filter((r) => r.type === type);
const HOOK_TYPES = ["hook_started", "hook_response"];
const hookEvents = (records: Rec[]): Rec[] => records.filter((r) => HOOK_TYPES.includes(String(r.type)));

const hook = (command: string) => [{ type: "command", command }];

test.for(
	FORMATS,
)("G3-7 $name --include-hook-events adds hook_started then hook_response for each hook that runs", async ({
	args: format,
}, { llm, box }) => {
	box.setSettings({
		...ALLOW_MUTATIONS,
		hooks: {
			UserPromptSubmit: [{ hooks: hook("echo ctx") }],
			PreToolUse: [{ matcher: "Bash", hooks: hook("exit 0") }],
		},
	});
	llm.script(toolCall("bash", { command: "echo ok" }), reply("HOOKED-DONE"));
	const run = await runCli(box, [...format, "--include-hook-events", "-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	const events = hookEvents(jsonLines(run.stdout));
	const started = ofType(events, "hook_started").map((e) => [e.hookEvent, e.matcher]);
	expect(started).toEqual([
		["UserPromptSubmit", undefined],
		["PreToolUse", "Bash"],
	]);
	// A response follows its start and reports how long the hook ran and how it ended.
	const responses = ofType(events, "hook_response");
	expect(responses.map((e) => e.hookEvent)).toEqual(["UserPromptSubmit", "PreToolUse"]);
	for (const response of responses) {
		expect(typeof response.durationMs).toBe("number");
		expect(typeof response.outcome).toBe("string");
	}
	expect(events.map((e) => e.type)).toEqual(["hook_started", "hook_response", "hook_started", "hook_response"]);
});

test.for(FORMATS)("G3-7 $name without --include-hook-events the same hooks run but no hook event is printed", async ({
	args: format,
}, { llm, box }) => {
	box.setSettings({ hooks: { UserPromptSubmit: [{ hooks: hook("echo ran >> hook.log") }] } });
	llm.script(reply("QUIET-DONE"));
	const run = await runCli(box, [...format, "-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	const records = jsonLines(run.stdout);
	expect(hookEvents(records)).toEqual([]);
	expect(ofType(records, "agent_settled")).toHaveLength(1);
	expect(existsSync(join(box.work, "hook.log"))).toBe(true); // the hook ran: only its event is not reported
});

test("G3-7 a hook that blocks the prompt still reports its response when --include-hook-events is on", async ({
	llm,
	box,
}) => {
	box.write("deny.sh", "#!/bin/sh\ncat >/dev/null\necho BLOCKED >&2\nexit 2\n");
	box.setSettings({ hooks: { UserPromptSubmit: [{ hooks: hook("sh deny.sh") }] } });
	llm.script(reply("MUST-NOT-BE-REQUESTED"));
	const run = await runCli(box, ["--mode", "json", "--include-hook-events", "-p", "go"]);
	const events = hookEvents(jsonLines(run.stdout));
	expect(events.map((e) => e.type)).toEqual(["hook_started", "hook_response"]);
	expect(llm.requests).toHaveLength(0);
});

const delegate = () => toolCall("subagent", { agent: "general-purpose", task: "CHILD-TASK-7 report back" });

/** The child is told apart by its task text; its first request has no tool result yet. */
function answerChild(llm: FakeLlm): void {
	llm.route((r) =>
		userTexts(r).some((t) => t.includes("CHILD-TASK-7")) && toolResults(r).length === 0
			? reply("CHILD-ANSWER-42")
			: undefined,
	);
}

test.for(FORMATS)("G3-8 $name --forward-subagent-text streams the child's text as subagent_message_delta", async ({
	args: format,
}, { llm, box }) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	answerChild(llm);
	llm.script(delegate(), reply("PARENT-FINAL"));
	const run = await runCli(box, [...format, "--forward-subagent-text", "-p", "delegate"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const records = jsonLines(run.stdout);
	const deltas = ofType(records, "subagent_message_delta");
	expect(deltas.length).toBeGreaterThan(0);
	expect(deltas.map((d) => d.textDelta).join("")).toBe("CHILD-ANSWER-42");
	const call = ofType(records, "tool_execution_start").find((r) => r.toolName === "subagent");
	for (const delta of deltas) {
		expect(delta).toMatchObject({ agent: "general-purpose", depth: 1, parentToolUseId: call?.toolCallId });
	}
});

test("G3-8 without --forward-subagent-text the child's text stays out of the stream", async ({ llm, box }) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	answerChild(llm);
	llm.script(delegate(), reply("PARENT-FINAL"));
	const run = await runCli(box, ["--mode", "json", "-p", "delegate"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const records = jsonLines(run.stdout);
	expect(ofType(records, "subagent_message_delta")).toEqual([]);
	expect(ofType(records, "tool_execution_end")).toHaveLength(1); // the delegation itself still ran
	expect(llm.turns()).toHaveLength(3);
});

test("G3-8 in plain -p text the flag adds nothing to stdout: only the final answer is printed", async ({
	llm,
	box,
}) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	answerChild(llm);
	llm.script(delegate(), reply("PARENT-FINAL"));
	const run = await runCli(box, ["--forward-subagent-text", "-p", "delegate"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout.trim()).toBe("PARENT-FINAL");
});
