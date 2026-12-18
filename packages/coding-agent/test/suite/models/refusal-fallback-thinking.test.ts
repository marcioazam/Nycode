import { type AssistantMessage, fauxAssistantMessage } from "@nycode/ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createHarness, type Harness } from "../harness.ts";

/** Hypothesis H-N4 (goal 2026-12-18): `fallback.refusalThinking` sets the thinking level of a refusal fallback. */
describe("fallback.refusalThinking", () => {
	const harnesses: Harness[] = [];

	afterEach(() => {
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
	});

	const refusal = () => ({
		...fauxAssistantMessage("", { stopReason: "error", errorMessage: "Blocked by safety filter" }),
		rawStopReason: "refusal",
		stopDetails: { type: "refusal" as const, category: "cyber", explanation: "Blocked by safety filter" },
	});
	const overload = () => fauxAssistantMessage("", { stopReason: "error", errorMessage: "HTTP 529 overloaded_error" });

	/** Runs one turn that fails on the primary model at "high" and returns the model and level of each request. */
	async function run(
		fallback: Record<string, unknown>,
		failure: () => AssistantMessage,
		scope: "turn" | "session" = "turn",
	) {
		const harness = await createHarness({
			models: [
				{ id: "faux-primary", reasoning: true },
				{ id: "faux-fallback", reasoning: true },
			],
			fallbackModel: "faux-fallback",
			settings: { retry: { enabled: false }, fallback: { onRefusal: scope, onOverload: true, ...fallback } },
		});
		harnesses.push(harness);
		harness.session.setThinkingLevel("high");
		const seen: string[] = [];
		const step = (reply: () => AssistantMessage) => (_ctx: unknown, opts: { reasoning?: string } | undefined) => {
			seen.push(`${harness.session.model?.id}:${opts?.reasoning}`);
			return reply();
		};
		harness.setResponses([
			step(failure),
			step(() => fauxAssistantMessage("ok")),
			step(() => fauxAssistantMessage("next")),
		]);
		await harness.session.prompt("first");
		const afterFirst = `${harness.session.model?.id}:${harness.session.thinkingLevel}`;
		await harness.session.prompt("second");
		return { seen, afterFirst };
	}

	it("runs a refusal fallback at the configured level and restores the original level after a turn-scoped fallback", async () => {
		const { seen, afterFirst } = await run({ refusalThinking: "low" }, refusal);
		expect(seen).toEqual(["faux-primary:high", "faux-fallback:low", "faux-primary:high"]);
		expect(afterFirst).toBe("faux-primary:high");
	});

	it("keeps the session level on the fallback when the setting is unset", async () => {
		const { seen } = await run({}, refusal);
		expect(seen.slice(0, 2)).toEqual(["faux-primary:high", "faux-fallback:high"]);
	});

	it("records the configured level on a session-scoped fallback", async () => {
		const { seen, afterFirst } = await run({ refusalThinking: "low" }, refusal, "session");
		expect(seen).toEqual(["faux-primary:high", "faux-fallback:low", "faux-fallback:low"]);
		expect(afterFirst).toBe("faux-fallback:low");
	});

	it("lets NYCODE_REFUSAL_FALLBACK_THINKING win over the setting", async () => {
		vi.stubEnv("NYCODE_REFUSAL_FALLBACK_THINKING", "minimal");
		const { seen } = await run({ refusalThinking: "low" }, refusal);
		expect(seen.slice(0, 2)).toEqual(["faux-primary:high", "faux-fallback:minimal"]);
	});

	it("ignores an invalid variable and uses the setting", async () => {
		vi.stubEnv("NYCODE_REFUSAL_FALLBACK_THINKING", "turbo");
		const { seen } = await run({ refusalThinking: "low" }, refusal);
		expect(seen.slice(0, 2)).toEqual(["faux-primary:high", "faux-fallback:low"]);
	});

	it("does not apply to an overload fallback", async () => {
		const { seen } = await run({ refusalThinking: "low", model: "faux-fallback" }, overload);
		expect(seen.slice(0, 2)).toEqual(["faux-primary:high", "faux-fallback:high"]);
	});
});
