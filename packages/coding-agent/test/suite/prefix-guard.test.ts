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

/** Three runs with a clock in the prompt: two breaks (run 1 to 2, run 2 to 3). */
async function threeRuns(allow: (harness: Awaited<ReturnType<typeof createHarness>>) => void) {
	const harness = await createHarness({ extensionFactories: [timestampedPrompt] });
	allow(harness);
	harness.setResponses([fauxAssistantMessage("one"), fauxAssistantMessage("two"), fauxAssistantMessage("three")]);
	await harness.session.prompt("first");
	await harness.session.prompt("second");
	await harness.session.prompt("third");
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

	it("allows exactly one break per call: a second unintended break still fails", async () => {
		const harness = await threeRuns((h) => h.allowPrefixBreak("the first clock tick is on purpose"));
		expect(() => harness.cleanup()).toThrow(/2 prefix breaks.*1 allowed/s);
	});

	it("allows N breaks with a count, or N calls", async () => {
		const counted = await threeRuns((h) => h.allowPrefixBreak("two clock ticks on purpose", 2));
		expect(() => counted.cleanup()).not.toThrow();
		const repeated = await threeRuns((h) => {
			h.allowPrefixBreak("first tick");
			h.allowPrefixBreak("second tick");
		});
		expect(() => repeated.cleanup()).not.toThrow();
	});

	it("rejects a count that is not a positive integer", async () => {
		const harness = await createHarness();
		expect(() => harness.allowPrefixBreak("why", 0)).toThrow(/positive integer/);
		expect(() => harness.allowPrefixBreak("why", 1.5)).toThrow(/positive integer/);
		harness.cleanup();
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
