// Claude-format hooks from settings.json (`hooks`), run by the hooks extension as real child processes.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply, toolCall, toolResults, userTexts } from "../support/fake-llm.ts";
import type { Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
import { agenticTest as test } from "./helpers.ts";

const BASH_CALL = toolCall("bash", { command: "echo hi > made.txt" });
const hook = (command: string) => [{ type: "command", command }];

/** Settings with the write permissions and one hook list per event. */
const withHooks = (box: Sandbox, hooks: Record<string, unknown>): void => {
	box.setSettings({ ...ALLOW_MUTATIONS, hooks });
	box.write("deny.sh", "#!/bin/sh\ncat >/dev/null\necho 'HOOK-DENY-REASON' >&2\nexit 2\n");
	box.write("ctx.sh", "#!/bin/sh\ncat >/dev/null\necho 'HOOK-CTX-TEXT'\n");
	box.write(
		"post.sh",
		'#!/bin/sh\ncat > post-input.json\necho \'{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"POST-CTX"}}\'\n',
	);
	box.write(
		"stop.sh",
		'#!/bin/sh\ncat >/dev/null\nif [ -f stopped.flag ]; then exit 0; fi\ntouch stopped.flag\necho \'{"decision":"block","reason":"STOP-HOOK-REASON"}\'\n',
	);
};
const made = (box: Sandbox): boolean => existsSync(join(box.work, "made.txt"));

test("E1-7 a PreToolUse hook that exits 2 stops the bash call: the disk stays unchanged and the model sees the reason", async ({
	llm,
	box,
}) => {
	withHooks(box, { PreToolUse: [{ matcher: "Bash", hooks: hook("sh deny.sh") }] });
	llm.script(BASH_CALL, reply("fin"));
	const run = await runCli(box, ["-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	expect(made(box)).toBe(false);
	expect(toolResults(llm.turns()[1] as NonNullable<ReturnType<typeof llm.turns>[0]>)).toEqual(["HOOK-DENY-REASON"]);
});

test("E1-7 a PostToolUse hook receives the Claude-shaped payload and its additionalContext reaches the model", async ({
	llm,
	box,
}) => {
	withHooks(box, { PostToolUse: [{ matcher: "Bash", hooks: hook("sh post.sh") }] });
	llm.script(BASH_CALL, reply("fin"));
	const run = await runCli(box, ["-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	expect(made(box)).toBe(true);
	const payload: unknown = JSON.parse(readFileSync(join(box.work, "post-input.json"), "utf8"));
	expect(payload).toMatchObject({
		hook_event_name: "PostToolUse",
		tool_name: "Bash",
		tool_input: { command: "echo hi > made.txt" },
	});
	expect(toolResults(llm.turns()[1] as NonNullable<ReturnType<typeof llm.turns>[0]>).join("\n")).toContain("POST-CTX");
});

test("E1-7 a UserPromptSubmit hook's stdout is injected as context before the prompt runs", async ({ llm, box }) => {
	withHooks(box, { UserPromptSubmit: [{ hooks: hook("sh ctx.sh") }] });
	llm.script(reply("fin"));
	const run = await runCli(box, ["-p", "the prompt"]);
	expect(run.code, run.stderr).toBe(0);
	const texts = userTexts(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>);
	expect(texts.join("\n")).toContain("HOOK-CTX-TEXT");
	expect(texts.join("\n")).toContain("the prompt");
});

test("E1-7 a UserPromptSubmit hook that exits 2 blocks the prompt: no model request is made", async ({ llm, box }) => {
	withHooks(box, { UserPromptSubmit: [{ hooks: hook("sh deny.sh") }] });
	llm.script(reply("MUST-NOT-BE-REQUESTED"));
	const run = await runCli(box, ["-p", "blocked prompt"]);
	expect(run.stdout).not.toContain("MUST-NOT-BE-REQUESTED");
	expect(llm.requests).toHaveLength(0);
});

test("E1-7 a Stop hook that blocks once sends its reason back as one more turn", async ({ llm, box }) => {
	withHooks(box, { Stop: [{ hooks: hook("sh stop.sh") }] });
	llm.script(reply("first stop"), reply("second stop"));
	const run = await runCli(box, ["-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	const turns = llm.turns();
	expect(turns).toHaveLength(2);
	expect(userTexts(turns[1] as NonNullable<(typeof turns)[0]>).join("\n")).toContain("STOP-HOOK-REASON");
});

test("E1-7 a hook whose command does not exist is a non-blocking error: the tool still runs", async ({ llm, box }) => {
	withHooks(box, { PreToolUse: [{ matcher: "Bash", hooks: hook("/nonexistent/hook-bin") }] });
	llm.script(BASH_CALL, reply("fin"));
	const run = await runCli(box, ["-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	expect(made(box)).toBe(true);
});
