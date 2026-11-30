// An empty "stop" turn is retried at most twice under NYCODE_EMPTY_STOP_RETRY=1 (audit finding 17).
import { fauxAssistantMessage } from "@nycode/ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isEmptyStopTurn } from "../../src/core/empty-stop.ts";
import { createHarness } from "./harness.ts";

afterEach(() => vi.unstubAllEnvs());

describe("empty stop turn recovery", () => {
	it("retries an empty turn and drops it from the model context", async () => {
		vi.stubEnv("NYCODE_EMPTY_STOP_RETRY", "1");
		const harness = await createHarness();
		try {
			harness.setResponses([fauxAssistantMessage(""), fauxAssistantMessage("answer")]);
			await harness.session.prompt("hi");
			expect(harness.faux.state.callCount).toBe(2);
			const assistants = harness.session.agent.state.messages.filter((m) => m.role === "assistant");
			expect(assistants).toHaveLength(1);
		} finally {
			harness.cleanup();
		}
	});

	it("gives up after two consecutive empty turns", async () => {
		vi.stubEnv("NYCODE_EMPTY_STOP_RETRY", "1");
		const harness = await createHarness();
		try {
			harness.setResponses([
				fauxAssistantMessage(""),
				fauxAssistantMessage(""),
				fauxAssistantMessage(""),
				fauxAssistantMessage("never requested"),
			]);
			await harness.session.prompt("hi");
			expect(harness.faux.state.callCount).toBe(3);
		} finally {
			harness.cleanup();
		}
	});

	it("does nothing when the flag is off", async () => {
		const harness = await createHarness();
		try {
			harness.setResponses([fauxAssistantMessage(""), fauxAssistantMessage("never requested")]);
			await harness.session.prompt("hi");
			expect(harness.faux.state.callCount).toBe(1);
		} finally {
			harness.cleanup();
		}
	});

	it("treats thinking-only and whitespace turns as empty, but not tool calls or text", () => {
		expect(isEmptyStopTurn(fauxAssistantMessage("  "))).toBe(true);
		expect(isEmptyStopTurn(fauxAssistantMessage("ok"))).toBe(false);
		expect(isEmptyStopTurn(fauxAssistantMessage("", { stopReason: "error", errorMessage: "x" }))).toBe(false);
	});
});
