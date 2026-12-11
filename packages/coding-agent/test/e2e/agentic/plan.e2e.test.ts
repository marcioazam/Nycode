// /plan (plan-mode) and the plan gate over RPC: the approval is an `extension_ui_request` select answered by the client.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { reply, toolCall, toolResults, userTexts } from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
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
