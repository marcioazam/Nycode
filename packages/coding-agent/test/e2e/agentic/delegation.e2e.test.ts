// Subagents and workflows: the child is a real `nycode` process that inherits the sandbox env and models.json, so it
// talks to the same fake provider. test/extensions/subagent/delegation-e2e.test.ts covers forkContext and outputSchema.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	httpError,
	type RecordedRequest,
	reply,
	toolCall,
	toolNames,
	toolResults,
	userTexts,
} from "../support/fake-llm.ts";
import type { Sandbox } from "../support/sandbox.ts";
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

// subagent.respawn (default on): a child that ends in error is restarted over its saved session after
// NYCODE_SUBAGENT_RESPAWN_DELAY_MS (20 s, then 60 s, by default) and resumes; the parent gets one answer plus a note.
const RESPAWN_SOON = { NYCODE_SUBAGENT_RESPAWN_DELAY_MS: "50" };

/** The child's first request fails with a 500 and the next one answers; returns the child's requests as they arrive. */
function childFailsOnce(llm: FakeLlm): RecordedRequest[] {
	const child: RecordedRequest[] = [];
	llm.route((r) => {
		if (r.background || !fromChild(r, "CHILD-TASK-7")) return undefined;
		child.push(r);
		return child.length === 1 ? httpError(500, "CHILD-PROVIDER-BROKE") : reply("CHILD-RECOVERED");
	});
	llm.script(
		toolCall("subagent", { agent: "general-purpose", task: "CHILD-TASK-7 report back" }),
		reply("PARENT-FINAL"),
	);
	return child;
}

test("X3 a child whose turn fails is respawned over its saved session and its recovered answer reaches the parent", async ({
	llm,
	box,
}) => {
	box.setSettings(NO_RECOVERY_ALL_TOOLS);
	const child = childFailsOnce(llm);
	const run = await runCli(box, ["-p", "delegate"], { env: RESPAWN_SOON });
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("PARENT-FINAL");
	expect(child).toHaveLength(2);
	// The restart reloads the saved conversation: the original task is still there, then the continuation prompt.
	const resumed = child[1] ? userTexts(child[1]).join("\n") : "";
	expect(resumed).toContain("Task: CHILD-TASK-7 report back");
	expect(resumed).toContain("Your previous run of this task stopped unexpectedly");
	const last = llm.turns().at(-1);
	const handedBack = last ? toolResults(last).join("\n") : "";
	expect(handedBack).toMatch(/^CHILD-RECOVERED/);
	expect(handedBack).toMatch(/\[respawned 1 time\(s\): .*CHILD-PROVIDER-BROKE.*\]/s);
});

test("X3 subagent.respawn false in settings.json hands the child's error back without a restart (BUG-AG)", async ({
	llm,
	box,
}) => {
	box.setSettings({ ...NO_RECOVERY_ALL_TOOLS, subagent: { respawn: false } });
	const child = childFailsOnce(llm);
	const run = await runCli(box, ["-p", "delegate"], { env: RESPAWN_SOON });
	expect(run.code, run.stderr).toBe(0);
	expect(child).toHaveLength(1);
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

// The team tool (NYCODE_TEAMS=1): messages, a board and an exclusive task queue under the run tree's fleet dir.
// The fleet dir lives under TMPDIR: keep it in the sandbox.
const teamEnv = (box: Sandbox, extra: Record<string, string> = {}): Record<string, string> => {
	const tmp = join(box.root, "tmp");
	mkdirSync(tmp, { recursive: true });
	return { ...NO_RESPAWN, NYCODE_TEAMS: "1", TMPDIR: tmp, ...extra };
};

const lastResults = (llm: FakeLlm): string[] => {
	const last = llm.turns().at(-1);
	return last ? toolResults(last) : [];
};

test("I3-13 the lead adds, claims and finishes a task and uses the board; the results come back as text", async ({
	llm,
	box,
}) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	llm.script(
		toolCall("team", { action: "tasks", add: { title: "write the parser", files: ["src/parser.ts"] } }),
		toolCall("team", { action: "tasks", claim: { id: "t1" } }),
		toolCall("team", { action: "tasks", done: { id: "t1", note: "parsed" } }),
		toolCall("team", { action: "tasks", list: true }),
		toolCall("team", { action: "board", append: { kind: "fact", text: "BOARD-FACT-1" } }),
		toolCall("team", { action: "board" }),
		toolCall("team", { action: "roster" }),
		reply("TEAM-DONE"),
	);
	const run = await runCli(box, ["-p", "go"], { env: teamEnv(box) });
	expect(run.code, run.stderr).toBe(0);
	const [added, claimed, done, list, appended, board, roster] = lastResults(llm);
	expect(added).toBe("added t1");
	expect(claimed).toBe('claimed t1; files reserved: ["src/parser.ts"]');
	expect(done).toBe("t1 done");
	expect(JSON.parse(list ?? "null")).toMatchObject([
		{
			id: "t1",
			title: "write the parser",
			files: ["src/parser.ts"],
			by: "main",
			done: { by: "main", note: "parsed" },
		},
	]);
	expect(appended).toBe("board entry added");
	expect(JSON.parse(board ?? "null")).toMatchObject({
		entries: [{ by: "main", agent: "lead", kind: "fact", text: "BOARD-FACT-1" }],
		next: 1,
	});
	expect(roster).toBe("[]"); // nobody else is running
});

test("I3-13 the team tool refuses bad requests with the exact text", async ({ llm, box }) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	llm.script(
		toolCall("team", { action: "tasks", claim: { id: "t9" } }),
		toolCall("team", { action: "tasks", add: { title: "   " } }),
		toolCall("team", { action: "tasks", done: { id: "task-1" } }),
		toolCall("team", { action: "send", to: "all", kind: "info", text: "hello" }),
		toolCall("team", { action: "send", to: "nosuch", kind: "info", text: "hello" }),
		toolCall("team", { action: "send", to: "lead", kind: "info", text: "hello" }),
		toolCall("team", { action: "send", to: "lead", kind: "info", text: "" }),
		toolCall("team", { action: "board", append: { kind: "fact", text: " " } }),
		reply("TEAM-REFUSED"),
	);
	const run = await runCli(box, ["-p", "go"], { env: teamEnv(box) });
	expect(run.code, run.stderr).toBe(0);
	expect(lastResults(llm)).toEqual([
		"team: no task t9",
		"team: title is empty",
		"team: bad task id task-1",
		"team: nobody else is running",
		'team: no running agent named "nosuch"; use roster',
		"team: cannot send to yourself",
		"team: text is empty",
		"team: text is empty",
	]);
});

test("I3-13 without NYCODE_TEAMS the team tool is not offered", async ({ llm, box }) => {
	box.setSettings(HEADLESS_ALL_TOOLS);
	llm.script(toolCall("team", { action: "roster" }), reply("NO-TEAM"));
	const run = await runCli(box, ["-p", "go"], { env: NO_RESPAWN });
	expect(run.code, run.stderr).toBe(0);
	const [first] = llm.turns();
	expect(first && toolNames(first)).not.toContain("team");
	expect(lastResults(llm)[0]).toMatch(/^Tool team not found/);
});

/**
 * A child agent writes to the board and messages its parent; the lead reads the entry and the roster. `extra` adds
 * environment (the child's private TMPDIR is the variable under test).
 */
async function childTeamScenario(llm: FakeLlm, box: Sandbox, extra: Record<string, string>): Promise<void> {
	box.setSettings(HEADLESS_ALL_TOOLS);
	const childSteps = [
		toolCall("team", { action: "board", append: { kind: "done", text: "CHILD-BOARD-ENTRY" } }),
		toolCall("team", { action: "send", to: "parent", kind: "info", text: "CHILD-MESSAGE" }),
		toolCall("team", { action: "send", to: "nobody", kind: "info", text: "CHILD-MESSAGE" }),
		toolCall("team", { action: "roster" }),
		reply("CHILD-FINISHED"),
	];
	llm.route((r) => (fromChild(r, "TEAM-CHILD-TASK") ? childSteps[toolResults(r).length] : undefined));
	llm.script(
		toolCall("subagent", { agent: "general-purpose", task: "TEAM-CHILD-TASK go" }),
		toolCall("team", { action: "board" }),
		reply("LEAD-FINAL"),
	);
	const run = await runCli(box, ["-p", "delegate"], { env: teamEnv(box, extra) });
	expect(run.code, run.stderr).toBe(0);
	const childTurns = llm.turns().filter((r) => fromChild(r, "TEAM-CHILD-TASK"));
	expect(childTurns).toHaveLength(5);
	expect(childTurns[0] && toolNames(childTurns[0])).toContain("team");
	const childLast = childTurns.at(-1);
	const fromTeam = childLast ? toolResults(childLast) : [];
	expect(fromTeam.slice(0, 3)).toEqual([
		"board entry added",
		"sent to lead (main)",
		'team: no running agent named "nobody"; use roster',
	]);
	expect(JSON.parse(fromTeam[3] ?? "null")).toMatchObject([{ agent: "general-purpose", state: "running", depth: 1 }]);
	const [subagentResult, board] = lastResults(llm);
	expect(subagentResult).toBe("CHILD-FINISHED");
	expect(JSON.parse(board ?? "null")).toMatchObject({
		entries: [{ agent: "general-purpose", kind: "done", text: "CHILD-BOARD-ENTRY" }],
	});
}

// Regression test for BUG-Q (I3-13). A child's TMPDIR is its private scratch dir (core/subagent/scratch.ts) and
// fleetRoot() used os.tmpdir(), so the child's currentFleetDir() never matched the parent's and every team call
// answered "no fleet directory". The fix resolves the fleet root from scratchBase() (the main session's tmpdir).
test("I3-13 a child agent with the default private TMPDIR can use the team tool", async ({ llm, box }) => {
	await childTeamScenario(llm, box, {});
});

test("I3-13 with the scratch TMPDIR off a child agent writes to the board and messages its parent", async ({
	llm,
	box,
}) => {
	await childTeamScenario(llm, box, { NYCODE_SUBAGENT_SCRATCH: "0" });
});
