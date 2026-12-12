// question: over RPC the tool becomes extension_ui_request dialogs (select, then input for "Type something"), and the
// answer goes back to the model as the tool result. Without a UI (-p) it answers with an error instead of asking.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli } from "../../support/cli.ts";
import {
	type FakeLlm,
	reply,
	startFakeLlm,
	systemText,
	toolCall,
	toolNames,
	toolResults,
} from "../../support/fake-llm.ts";
import { type Rpc, startRpc } from "../../support/rpc.ts";
import { createSandbox, type Sandbox } from "../../support/sandbox.ts";
import { HEADLESS_ALL, type Rec, toolEnds, turnAt } from "../helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const ASK = (question: string) => toolCall("question", { question, options: [{ label: "alpha" }, { label: "beta" }] });

/** Starts a prompt and returns the next dialog of `method` that is not one of `seen`. */
function dialogs(rpc: Rpc) {
	const from = rpc.proc.records.length;
	const seen = new Set<string>();
	rpc.proc.send({ type: "prompt", message: "ask", id: "ask" });
	return {
		next: async (method: "select" | "input"): Promise<Rec> => {
			const dialog = await rpc.proc.waitForRecord(
				`a ${method} dialog`,
				(r) => r.type === "extension_ui_request" && r.method === method && !seen.has(String(r.id)),
				20_000,
				from,
			);
			seen.add(String(dialog.id));
			return dialog;
		},
		settled: () => rpc.proc.waitForRecord("the turn to settle", (r) => r.type === "agent_settled", 20_000, from),
	};
}

describe("question over rpc", () => {
	test("E2-40 a picked option comes back as the tool result", async () => {
		const rpc = startRpc(box);
		try {
			llm.script(ASK("Which one?"), reply("PICKED"));
			const ask = dialogs(rpc);
			const dialog = await ask.next("select");
			expect(dialog).toMatchObject({ title: "Which one?", options: ["1. alpha", "2. beta", "3. Type something."] });
			rpc.proc.send({ type: "extension_ui_response", id: dialog.id, value: "2. beta" });
			await ask.settled();
			expect(toolResults(turnAt(llm, -1))).toEqual(["User selected: 2. beta"]);
		} finally {
			await rpc.close();
		}
	});

	test("E2-41 `Type something` opens an input; what is typed comes back", async () => {
		const rpc = startRpc(box);
		try {
			llm.script(ASK("Free text?"), reply("TYPED"));
			const ask = dialogs(rpc);
			const dialog = await ask.next("select");
			rpc.proc.send({ type: "extension_ui_response", id: dialog.id, value: "3. Type something." });
			const input = await ask.next("input");
			expect(input).toMatchObject({ title: "Free text?", placeholder: "Your answer" });
			rpc.proc.send({ type: "extension_ui_response", id: input.id, value: "my custom answer" });
			await ask.settled();
			expect(toolResults(turnAt(llm, -1))).toEqual(["User wrote: my custom answer"]);
		} finally {
			await rpc.close();
		}
	});

	test("E2-42 dismissing the dialog tells the model so, and the turn still ends", async () => {
		const rpc = startRpc(box);
		try {
			llm.script(ASK("Cancel?"), reply("DISMISSED"));
			const ask = dialogs(rpc);
			const dialog = await ask.next("select");
			rpc.proc.send({ type: "extension_ui_response", id: dialog.id, cancelled: true });
			await ask.settled();
			expect(toolResults(turnAt(llm, -1))[0]).toMatch(/^User dismissed the question without answering \(Esc\)\./);
		} finally {
			await rpc.close();
		}
	});

	test("E2-43 fewer than two options fail validation as an error result and ask nothing", async () => {
		const rpc = startRpc(box);
		try {
			llm.script(toolCall("question", { question: "One option?", options: [{ label: "only" }] }), reply("INVALID"));
			const [result] = toolEnds(await rpc.prompt("ask"));
			expect(result).toMatchObject({ isError: true });
			expect(result?.text).toContain("options: expected at least 2 items");
			expect(rpc.proc.records.some((r) => r.type === "extension_ui_request" && r.method === "select")).toBe(false);
		} finally {
			await rpc.close();
		}
	});
});

describe("question without a UI", () => {
	test("E2-44 -p never offers the tool (even with harness.headless.tools=all) and tells the model to ask in its reply", async () => {
		for (const settings of [{}, HEADLESS_ALL]) {
			box.setSettings(settings);
			llm.script(ASK("Which one?"), reply("NO-UI"));
			const run = await runCli(box, ["--mode", "json", "-p", "ask"]);
			expect(run.code, run.stderr).toBe(0);
			expect(toolEnds(jsonLines(run.stdout))[0]).toMatchObject({ isError: true, text: "Tool question not found" });
			expect(toolNames(turnAt(llm, -2))).not.toContain("question");
			expect(systemText(turnAt(llm, -2))).toContain("Nobody can reply in this run.");
		}
	});
});
