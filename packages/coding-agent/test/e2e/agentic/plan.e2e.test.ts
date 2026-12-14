// /plan (plan-mode) and the plan gate over RPC: the approval is an `extension_ui_request` select answered by the client.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { type RecordedRequest, reply, toolCall, toolNames, toolResults, userTexts } from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import { ALLOW_MUTATIONS, offeredTools, runTools } from "../tools/helpers.ts";
import { type Rec, agenticTest as test } from "./helpers.ts";

/** A plan that passes plan-lint (tier 0): one numbered task with a bullet. */
const PLAN = "Tier: T0 (docs only)\n\nPlan:\n1. Create the marker file\n   - write marker.txt. Done when it exists.\n";
const isMenu = (r: Rec): boolean => r.type === "extension_ui_request" && r.title === "Plan mode - what next?";

/** `/plan` with a task starts plan mode and sends the task as the first prompt; resolves with the menu dialog. */
async function planUntilMenu(rpc: Rpc, task: string): Promise<Rec> {
	const from = rpc.proc.records.length;
	const response = await rpc.request({ type: "prompt", message: `/plan ${task}` });
	expect(response).toMatchObject({ success: true, data: { disposition: "handled" } });
	return rpc.proc.waitForRecord("the plan menu", isMenu, 30_000, from);
}

/** Picks `choice` in the menu and waits for the run it starts to settle. */
async function approve(rpc: Rpc, menu: Rec, choice: string): Promise<void> {
	const from = rpc.proc.records.length;
	rpc.proc.send({ type: "extension_ui_response", id: menu.id, value: choice });
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
}

test("E1-3 plan mode denies write and non-allowlisted bash; plan_mode_complete raises the approval menu", async ({
	llm,
	box,
	startRpcWith,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	llm.script(
		toolCall("write", { path: "blocked.txt", content: "x" }),
		toolCall("bash", { command: "touch blocked-by-bash.txt" }),
		toolCall("plan_mode_complete", { plan: PLAN }),
	);
	const rpc = startRpcWith();
	const menu = await planUntilMenu(rpc, "make a marker");
	expect(menu).toMatchObject({
		method: "select",
		options: expect.arrayContaining(["Execute the plan (track progress)", "Stay in plan mode", "Refine the plan"]),
	});
	const [first, second, third] = llm.turns();
	expect(first && userTexts(first)).toContain("make a marker");
	expect(second && toolResults(second).join("\n")).toContain("Plan mode: write blocked");
	expect(third && toolResults(third).join("\n")).toContain("command blocked (not allowlisted)");
	expect(existsSync(join(box.work, "blocked.txt"))).toBe(false);
	expect(existsSync(join(box.work, "blocked-by-bash.txt"))).toBe(false);
});

test("E1-3 approving the plan frees the writes; the plan gate refuses to close the turn without the reviewer", async ({
	llm,
	box,
	startRpcWith,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	llm.script(toolCall("plan_mode_complete", { plan: PLAN }));
	const rpc = startRpcWith();
	const menu = await planUntilMenu(rpc, "make a marker");
	llm.script(
		toolCall("write", { path: "marker.txt", content: "done\n" }),
		reply("all finished, no review"),
		reply("PLAN BLOCKED: nothing else to do in this sandbox"),
	);
	await approve(rpc, menu, "Execute the plan (track progress)");
	expect(readFileSync(join(box.work, "marker.txt"), "utf8")).toBe("done\n");
	const turns = llm.turns();
	// Execution turn, the write result, then the gate's message as the user turn that follows "all finished".
	expect(turns.at(-1) && userTexts(turns.at(-1) as NonNullable<(typeof turns)[0]>).join("\n")).toContain(
		"Plan gate: no plan-reviewer verdict yet.",
	);
	expect(turns).toHaveLength(4);
	expect(userTexts(turns[1] as NonNullable<(typeof turns)[0]>).join("\n")).toContain("Execute the plan");
	// PLAN BLOCKED releases the gate: the run settled with no fifth request.
	expect(llm.unscripted).toHaveLength(0);
});

test("E1-3 NYCODE_PLAN_GATE=0 lets the same turn close without the reviewer", async ({ llm, box, startRpcWith }) => {
	box.setSettings(ALLOW_MUTATIONS);
	llm.script(toolCall("plan_mode_complete", { plan: PLAN }));
	const rpc = startRpcWith([], { NYCODE_PLAN_GATE: "0" });
	const menu = await planUntilMenu(rpc, "make a marker");
	llm.script(toolCall("write", { path: "marker.txt", content: "done\n" }), reply("all finished, no review"));
	await approve(rpc, menu, "Execute the plan (track progress)");
	expect(llm.turns()).toHaveLength(3);
	expect(llm.turns().some((t) => userTexts(t).join("\n").includes("Plan gate"))).toBe(false);
});

test("E1-3 a plan the lint rejects comes back as a tool result and raises no menu", async ({ llm, startRpcWith }) => {
	llm.script(toolCall("plan_mode_complete", { plan: "1. do it" }), reply("fixing the plan later"));
	const rpc = startRpcWith();
	await rpc.request({ type: "prompt", message: "/plan sketch" });
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000);
	const last = llm.turns().at(-1);
	expect(last && toolResults(last).join("\n")).toContain("Plan not accepted");
	expect(last && toolResults(last).join("\n")).toContain('missing "Tier: Tn (signals)" line');
	expect(rpc.proc.records.some(isMenu)).toBe(false);
});

test("E1-3 'Stay in plan mode' keeps the writes denied", async ({ llm, box, startRpcWith }) => {
	box.setSettings(ALLOW_MUTATIONS);
	llm.script(toolCall("plan_mode_complete", { plan: PLAN }));
	const rpc = startRpcWith();
	const menu = await planUntilMenu(rpc, "make a marker");
	const from = rpc.proc.records.length;
	rpc.proc.send({ type: "extension_ui_response", id: menu.id, value: "Stay in plan mode" });
	await rpc.proc.waitForRecord("the planning run settled", (r) => r.type === "agent_settled", 30_000, from);
	llm.script(toolCall("write", { path: "marker.txt", content: "no\n" }), reply("still planning"));
	const again = rpc.proc.records.length;
	await rpc.request({ type: "prompt", message: "go ahead and write it" });
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, again);
	expect(existsSync(join(box.work, "marker.txt"))).toBe(false);
	const last = llm.turns().at(-1);
	expect(last && toolResults(last).join("\n")).toContain("Plan mode: write blocked");
});

const PLAN_BRIEF = "[PLAN MODE ACTIVE]";
const briefOf = (turn: RecordedRequest): string => userTexts(turn).join("\n");

test("I1-2 --plan in -p: the first request carries the plan brief, write and non-allowlisted bash are refused", async ({
	llm,
	box,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	const steps = [
		toolCall("write", { path: "blocked.txt", content: "x" }),
		toolCall("bash", { command: "touch blocked-by-bash.txt" }),
	];
	const planned = await runTools(box, llm, steps, ["--plan"]);
	const first = planned.turns[0];
	expect(first && briefOf(first)).toContain(PLAN_BRIEF);
	expect(planned.results.join("\n")).toContain("Plan mode: write blocked");
	expect(planned.results.join("\n")).toContain("command blocked (not allowlisted)");
	expect(existsSync(join(box.work, "blocked.txt"))).toBe(false);
	expect(existsSync(join(box.work, "blocked-by-bash.txt"))).toBe(false);

	// Contrast: the same two calls without the flag run and write.
	const plain = await runTools(box, llm, steps);
	const plainFirst = plain.turns[0];
	expect(plainFirst && briefOf(plainFirst)).not.toContain(PLAN_BRIEF);
	expect(existsSync(join(box.work, "blocked.txt"))).toBe(true);
	expect(existsSync(join(box.work, "blocked-by-bash.txt"))).toBe(true);
});

test("I1-2 --plan in -p: the plan file named in the brief is the one write target that works, read-only bash runs", async ({
	llm,
	box,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	box.write("notes.txt", "NOTES-CONTENT\n");
	// The plan file name carries the session id, a time-ordered UUIDv7, so another run has another plan file: read the
	// name from this run's own brief.
	let answered = false;
	const noPlanFile = "no-plan-file-in-the-brief";
	let planFile = noPlanFile;
	llm.route((request) => {
		if (request.background || answered) return undefined;
		answered = true;
		planFile = /plan file (\S+), and only/.exec(briefOf(request))?.[1] ?? planFile;
		return toolCall("write", { path: planFile, content: "draft notes\n" });
	});
	llm.script(
		toolCall("bash", { command: "cat notes.txt" }),
		toolCall("write", { path: "elsewhere.txt", content: "x" }),
		reply("PLAN-RUN-FINAL"),
	);
	const run = await runCli(box, ["--plan", "-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("PLAN-RUN-FINAL");
	const turns = llm.turns();
	expect(turns).toHaveLength(4);
	expect(llm.unscripted).toHaveLength(0);
	expect(briefOf(turns[0] as RecordedRequest)).toContain(PLAN_BRIEF);
	expect(planFile, "the plan brief names no plan file").not.toBe(noPlanFile);
	const [written, listed, refused] = toolResults(turns[3] as RecordedRequest);
	expect(written).toContain("Successfully wrote");
	expect(readFileSync(planFile, "utf8")).toBe("draft notes\n");
	expect(listed).toContain("NOTES-CONTENT");
	expect(refused).toContain("Plan mode: write blocked");
	expect(existsSync(join(box.work, "elsewhere.txt"))).toBe(false);
});

test("I1-3 enter_plan_mode over RPC: confirming turns plan mode on (brief, read-only tools, write refused)", async ({
	llm,
	box,
	startRpcWith,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	llm.script(
		toolCall("enter_plan_mode", { reason: "the change is risky" }),
		toolCall("write", { path: "after-enter.txt", content: "x" }),
		reply("planning only"),
	);
	const rpc = startRpcWith();
	const from = rpc.proc.records.length;
	await rpc.request({ type: "prompt", message: "refactor everything" });
	const ask = await rpc.proc.waitForRecord(
		"the enter-plan-mode confirm",
		(r) => r.type === "extension_ui_request" && r.title === "Enter plan mode?",
		30_000,
		from,
	);
	expect(ask).toMatchObject({ method: "confirm", message: expect.stringContaining("Reason: the change is risky") });
	rpc.proc.send({ type: "extension_ui_response", id: ask.id, confirmed: true });
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);

	const [first, second, third] = llm.turns();
	expect(first && toolNames(first)).toContain("enter_plan_mode");
	expect(second && toolResults(second).join("\n")).toContain("Plan mode enabled (read-only exploration)");
	expect(second && toolNames(second)).not.toContain("enter_plan_mode");
	expect(third && toolResults(third).join("\n")).toContain("Plan mode: write blocked");
	expect(existsSync(join(box.work, "after-enter.txt"))).toBe(false);

	// The brief rides the next prompt: the run that entered plan mode was already under way.
	llm.script(reply("next plan answer"));
	await rpc.prompt("and now?");
	expect(briefOf(llm.turns()[3] as RecordedRequest)).toContain(PLAN_BRIEF);
});

test("I1-3 enter_plan_mode over RPC: declining keeps plan mode off and the next write runs", async ({
	llm,
	box,
	startRpcWith,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	llm.script(
		toolCall("enter_plan_mode", {}),
		toolCall("write", { path: "declined.txt", content: "ok\n" }),
		reply("went ahead"),
	);
	const rpc = startRpcWith();
	const from = rpc.proc.records.length;
	await rpc.request({ type: "prompt", message: "refactor everything" });
	const ask = await rpc.proc.waitForRecord(
		"the enter-plan-mode confirm",
		(r) => r.type === "extension_ui_request" && r.title === "Enter plan mode?",
		30_000,
		from,
	);
	expect(ask.message).toBe("Switch to read-only plan mode?"); // no reason given, so no "Reason:" line
	rpc.proc.send({ type: "extension_ui_response", id: ask.id, confirmed: false });
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);

	const [, second, third] = llm.turns();
	expect(second && toolResults(second).join("\n")).toContain("User declined entering plan mode");
	expect(third && toolResults(third).join("\n")).toContain("Successfully wrote");
	expect(readFileSync(join(box.work, "declined.txt"), "utf8")).toBe("ok\n");
	expect(llm.turns().some((t) => briefOf(t).includes(PLAN_BRIEF))).toBe(false);
});

test("I1-3 enter_plan_mode with --bypass skips plan mode without asking; with plan mode already on it is not offered", async ({
	llm,
	startRpcWith,
}) => {
	llm.script(toolCall("enter_plan_mode", {}), reply("proceeding"));
	const bypassed = startRpcWith(["--bypass"]);
	const records = await bypassed.prompt("refactor everything");
	expect(records.filter((r) => r.type === "extension_ui_request" && r.method === "confirm")).toEqual([]);
	const afterBypass = llm.turns()[1];
	expect(afterBypass && toolResults(afterBypass).join("\n")).toContain("Bypass is on: plan mode is skipped");
	expect(llm.turns().some((t) => briefOf(t).includes(PLAN_BRIEF))).toBe(false);

	// Already planning (--plan): the model is not offered the tool, and a call to it is refused.
	llm.script(toolCall("enter_plan_mode", {}), reply("still planning"));
	const planning = startRpcWith(["--plan"]);
	await planning.prompt("refactor everything");
	const [offered, refused] = llm.turns().slice(2);
	expect(offered && toolNames(offered)).not.toContain("enter_plan_mode");
	expect(refused && toolResults(refused).join("\n")).toContain("Tool enter_plan_mode not found");
});

test("I1-3 enter_plan_mode in -p: no UI, so it answers that and plan mode stays off; the lean tool set omits it", async ({
	llm,
	box,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	// harness.headless.lean strips enter_plan_mode from every headless run; switching it off exposes the tool itself.
	const steps = [toolCall("enter_plan_mode", {}), toolCall("write", { path: "headless.txt", content: "ok\n" })];
	const run = await runTools(box, llm, steps, [], { NYCODE_HEADLESS_LEAN: "0" });
	expect(offeredTools(run)).toContain("enter_plan_mode");
	expect(run.results.join("\n")).toContain("UI not available; cannot enter plan mode interactively.");
	expect(readFileSync(join(box.work, "headless.txt"), "utf8")).toBe("ok\n");
	expect(run.turns.some((t) => briefOf(t).includes(PLAN_BRIEF))).toBe(false);

	const lean = await runTools(box, llm, steps);
	expect(offeredTools(lean)).not.toContain("enter_plan_mode");
	expect(lean.results.join("\n")).toContain("Tool enter_plan_mode not found");
});
