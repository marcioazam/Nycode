// Subagents and workflows: the child is a real `nycode` process that inherits the sandbox env and models.json, so it
// talks to the same fake provider. test/extensions/subagent/delegation-e2e.test.ts covers forkContext and outputSchema.
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { httpError, reply, toolCall, toolNames, toolResults, userTexts } from "../support/fake-llm.ts";
import {
	HEADLESS_ALL_TOOLS,
	NO_RECOVERY_ALL_TOOLS,
	NO_RESPAWN,
	notifications,
	agenticTest as test,
} from "./helpers.ts";

const fromChild = (request: Parameters<typeof userTexts>[0], marker: string): boolean =>
	userTexts(request).some((text) => text.includes(marker));

test("E1-4 the subagent tool runs a child against the fake provider and its answer returns to the parent", async ({
	llm,
	box,
}) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	// The child is told apart by its task text; its first request has no tool result yet.
	llm.route((r) =>
		fromChild(r, "CHILD-TASK-7") && toolResults(r).length === 0 ? reply("CHILD-ANSWER-42") : undefined,
	);
	llm.script(
		toolCall("subagent", { agent: "general-purpose", task: "CHILD-TASK-7 report back" }),
		reply("PARENT-FINAL"),
	);
	const run = await runCli(box, ["-p", "delegate"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("PARENT-FINAL");
	const turns = llm.turns();
	expect(turns).toHaveLength(3); // parent, child, parent again
	expect(toolNames(turns[0] as NonNullable<(typeof turns)[0]>)).toContain("subagent");
	expect(userTexts(turns[1] as NonNullable<(typeof turns)[0]>).join("\n")).toContain("Task: CHILD-TASK-7 report back");
	expect(toolResults(turns[2] as NonNullable<(typeof turns)[0]>)).toEqual(["CHILD-ANSWER-42"]);
	expect(llm.unscripted).toHaveLength(0);
});

test("E1-4 a child that hits a provider error hands the error back to the parent as the tool result", async ({
	llm,
	box,
}) => {
	box.setSettings(NO_RECOVERY_ALL_TOOLS);
	llm.route((r) =>
		fromChild(r, "CHILD-TASK-7") && toolResults(r).length === 0 ? httpError(500, "CHILD-PROVIDER-BROKE") : undefined,
	);
	llm.script(
		toolCall("subagent", { agent: "general-purpose", task: "CHILD-TASK-7 report back" }),
		reply("PARENT-GOES-ON"),
	);
	const run = await runCli(box, ["-p", "delegate"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0); // the parent run itself did not fail
	expect(run.stdout).toContain("PARENT-GOES-ON");
	const last = llm.turns().at(-1);
	expect(last && toolResults(last).join("\n")).toMatch(/Agent error: 500.*CHILD-PROVIDER-BROKE/s);
});

test("E1-4 headless runs hide the subagent tool by default (harness.headless.tools=lean)", async ({ llm, box }) => {
	llm.script(toolCall("subagent", { agent: "general-purpose", task: "never runs" }), reply("fin"));
	const run = await runCli(box, ["-p", "delegate"]);
	expect(run.code, run.stderr).toBe(0);
	const [first, second] = llm.turns();
	expect(first && toolNames(first)).not.toContain("subagent");
	expect(second && toolResults(second)).toEqual(["Tool subagent not found"]);
});

// The workflow tool is deferred: `--tools +workflow` offers it. Its sandbox needs the codemode worker file.
const WORKFLOW_SCRIPT = 'const out = await agent("WF-AGENT-TASK"); return { got: out };';

test("E1-8 the workflow tool runs an inline script whose agent() call reaches the fake provider", async ({
	llm,
	box,
}) => {
	box.setSettings(NO_RECOVERY_ALL_TOOLS);
	llm.route((r) =>
		fromChild(r, "WF-AGENT-TASK") && toolResults(r).length === 0 ? reply("WF-CHILD-ANSWER") : undefined,
	);
	llm.script(toolCall("workflow", { script: WORKFLOW_SCRIPT }), reply("workflow reported"));
	const run = await runCli(box, ["--tools", "+workflow", "-p", "go"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const last = llm.turns().at(-1);
	const result = last ? toolResults(last).join("\n") : "";
	expect(result).toContain('"ok":true');
	expect(result).toContain("WF-CHILD-ANSWER");
	expect(result).toContain('"agentsExecuted":1');
});

test("E1-8 a script with a syntax error fails the workflow with the script's own error", async ({ llm, box }) => {
	box.setSettings(NO_RECOVERY_ALL_TOOLS);
	llm.script(toolCall("workflow", { script: "const = ;" }), reply("workflow failed as expected"));
	const run = await runCli(box, ["--tools", "+workflow", "-p", "go"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const last = llm.turns().at(-1);
	const result = last ? toolResults(last).join("\n") : "";
	expect(result).toMatch(/^Workflow wf-[\w-]+ failed: /);
	expect(result).toMatch(/SyntaxError|Unexpected|ParseError/);
	expect(llm.turns()).toHaveLength(2); // no agent call was made
});

test("E1-8 without a script or file the tool asks for one; a file that is not in .nycode/workflows is refused", async ({
	llm,
	box,
}) => {
	box.setSettings(NO_RECOVERY_ALL_TOOLS);
	box.write(".nycode/workflows/hello.js", "return 1;");
	llm.script(toolCall("workflow", {}), toolCall("workflow", { file: "nope" }), reply("both refused"));
	const run = await runCli(box, ["--tools", "+workflow", "-p", "go"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const last = llm.turns().at(-1);
	expect(last && toolResults(last)).toEqual([
		"Provide either `script` or `file` to run a workflow.",
		'Workflow file not found in trusted project: "nope"',
	]);
});

test("E1-8 disableWorkflows in settings turns the tool into a refusal", async ({ llm, box }) => {
	box.setSettings({ ...NO_RECOVERY_ALL_TOOLS, disableWorkflows: true });
	llm.script(toolCall("workflow", { script: "return 1;" }), reply("refused"));
	const run = await runCli(box, ["--tools", "+workflow", "-p", "go"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const last = llm.turns().at(-1);
	expect(last && toolResults(last)).toEqual(["Workflows are disabled by settings (disableWorkflows: true)."]);
});

test("E1-8 /workflow status over RPC reports no runs; /workflow list names the project scripts", async ({
	startRpcWith,
	box,
}) => {
	box.write(".nycode/workflows/hello.js", "return 1;");
	const rpc = startRpcWith();
	await rpc.prompt("/workflow status");
	await rpc.prompt("/workflow list");
	const notes = notifications(rpc.proc.records);
	expect(notes).toContain("No workflow runs recorded.");
	expect(notes.some((n) => n.startsWith("Discovered workflows (1):") && n.includes("hello"))).toBe(true);
});
