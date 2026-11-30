import { fauxAssistantMessage, fauxText, fauxToolCall } from "@nycode/ai";
import { CodemodeSandbox } from "@nycode/codemode";
import { defineTool, type ToolRegistration } from "@nycode/durable";
import { obj, opt, str } from "@nycode/schema";
import { describe, expect, it } from "vitest";
import {
	CODEMODE_MODULE_VERSION,
	canonicalArgsSha256,
	createCodemodeTool,
	resolveDurableReplayMode,
} from "../src/codemode/codemode.ts";
import { chatSetup, openChat } from "./chat-support.ts";
import { addTool } from "./harness-support.ts";
import { ControlledStorage, context } from "./session-support.ts";

const BranchParams = obj({ name: str(), mode: opt(str()) });

function makeBranchTool(counts: Map<string, number>, failOn: Set<string>): ToolRegistration<typeof BranchParams> {
	return defineTool({
		name: "fetch_item",
		description: "fetch an item by name",
		parameters: BranchParams,
		replay: "safe",
		execute: async (args) => {
			const key = `${args.name}:${args.mode ?? "default"}`;
			counts.set(key, (counts.get(key) ?? 0) + 1);
			if (failOn.has(key)) {
				return {
					output: [{ type: "text", text: `failed ${key}` }],
					isError: true,
				};
			}
			return { output: [{ type: "text", text: `ok ${key}` }] };
		},
	});
}

describe("durable codemode resumeFromRunId and replay-completed (Achado 16)", () => {
	it("bumps CODEMODE_MODULE_VERSION to 3 and hashes canonical arguments independent of key order", async () => {
		expect(CODEMODE_MODULE_VERSION).toBe(3);
		expect(resolveDurableReplayMode()).toEqual({ kind: "fresh" });
		expect(resolveDurableReplayMode("run-1", "replay-completed")).toEqual({
			kind: "resume_completed",
			runId: "run-1",
		});
		expect(resolveDurableReplayMode("run-1", "strict")).toEqual({
			kind: "resume_strict",
			runId: "run-1",
		});

		const h1 = await canonicalArgsSha256({ a: 1, b: { y: 2, x: 3 } });
		const h2 = await canonicalArgsSha256({ b: { x: 3, y: 2 }, a: 1 });
		const h3 = await canonicalArgsSha256({ a: 2, b: { x: 3, y: 2 } });
		expect(h1).toBe(h2);
		expect(h1).not.toBe(h3);
	});

	it("reuses the 3 completed branches of a 4-way Promise.all when resuming with replay-completed after fixing the failing branch", async () => {
		const setup = chatSetup();
		const storage = new ControlledStorage();
		const sandbox = new CodemodeSandbox({ memoryLimitBytes: 64 * 1024 * 1024 });
		const counts = new Map<string, number>();
		const failOn = new Set<string>(["d:broken"]);

		addTool(setup.registry, createCodemodeTool({ sandbox }));
		addTool(setup.registry, makeBranchTool(counts, failOn));

		const { harness, root } = await openChat(storage, setup);
		try {
			const firstScript = `
				const results = await Promise.all([
					tools.fetch_item({ name: "a", mode: "v1" }),
					tools.fetch_item({ name: "b", mode: "v1" }),
					tools.fetch_item({ name: "c", mode: "v1" }),
					tools.fetch_item({ name: "d", mode: "broken" }),
				]);
				return results;
			`;
			const fixedScript = `
				const results = await Promise.all([
					tools.fetch_item({ mode: "v1", name: "a" }),
					tools.fetch_item({ mode: "v1", name: "b" }),
					tools.fetch_item({ mode: "v1", name: "c" }),
					tools.fetch_item({ name: "d", mode: "fixed" }),
				]);
				return results.join("|");
			`;

			setup.faux.setResponses([
				fauxAssistantMessage([fauxToolCall("codemode", { code: firstScript }, { id: "run-initial-1" })], {
					stopReason: "toolUse",
				}),
				fauxAssistantMessage(
					[
						fauxToolCall(
							"codemode",
							{
								code: fixedScript,
								resumeFromRunId: "run-initial-1",
								replayPolicy: "replay-completed",
							},
							{ id: "run-resumed-2" },
						),
					],
					{ stopReason: "toolUse" },
				),
				fauxAssistantMessage([fauxText("all done")]),
			]);

			const submission = await root.submit({ type: "input", content: "run fanout" }, context);
			expect((await submission.wait(context)).status).toBe("done");

			// Branches a, b, c each executed ONCE (reused on resume); broken ran once, fixed ran once
			expect(counts.get("a:v1")).toBe(1);
			expect(counts.get("b:v1")).toBe(1);
			expect(counts.get("c:v1")).toBe(1);
			expect(counts.get("d:broken")).toBe(1);
			expect(counts.get("d:fixed")).toBe(1);
		} finally {
			await harness.close(context);
			await sandbox.close();
		}
	});
});
