import { fauxAssistantMessage } from "@nycode/ai";
import { describe, expect, it } from "vitest";
import type { ExtensionFactory } from "../../src/index.ts";
import { createHarness } from "./harness.ts";

/** Sends a different system prompt on every run, like a prompt that embeds the current time. */
const timestampedPrompt: ExtensionFactory = (nycode) => {
	let run = 0;
	nycode.on("before_agent_start", () => ({ systemPrompt: `You are helpful. Time: ${++run}` }));
};

async function twoRuns(allowReason?: string) {
	const harness = await createHarness({ extensionFactories: [timestampedPrompt] });
	if (allowReason) harness.allowPrefixBreak(allowReason);
	harness.setResponses([fauxAssistantMessage("one"), fauxAssistantMessage("two")]);
	await harness.session.prompt("first");
	await harness.session.prompt("second");
	return harness;
}

describe("harness prefix-continuity guard (K09)", () => {
	it("fails teardown when the system prompt changes between requests", async () => {
		const harness = await twoRuns();
		expect(() => harness.cleanup()).toThrow(/prefix continuity violated[\s\S]*message\[0\]/);
	});

	it("passes when the break is allowed with a reason, and keeps the reason", async () => {
		const harness = await twoRuns("the prompt embeds a clock on purpose");
		expect(harness.prefixBreakReasons).toEqual(["the prompt embeds a clock on purpose"]);
		expect(() => harness.cleanup()).not.toThrow();
	});

	it("requires a reason", async () => {
		const harness = await createHarness();
		expect(() => harness.allowPrefixBreak(" ")).toThrow(/needs a reason/);
		harness.cleanup();
	});

	it("passes a plain multi-turn session", async () => {
		const harness = await createHarness();
		harness.setResponses([fauxAssistantMessage("one"), fauxAssistantMessage("two")]);
		await harness.session.prompt("first");
		await harness.session.prompt("second");
		expect(() => harness.cleanup()).not.toThrow();
	});
});
