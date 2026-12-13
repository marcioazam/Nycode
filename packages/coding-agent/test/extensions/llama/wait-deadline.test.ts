import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LlamaClient } from "../../../src/extensions/llama/client.ts";

// L6-04: a server that answers `loading` (or `unloading`) forever must not hold the wait for ever.
// 600 s because a cold load of a large GGUF model from disk takes minutes; value decided by the orchestrator, 2026-12-11.
describe("LlamaClient model waits have a deadline", () => {
	let status = "loading";

	beforeEach(() => {
		vi.useFakeTimers();
		status = "loading";
		vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
			const url = String(input);
			if (url.endsWith("/models/sse")) return new Response(null, { status: 500 });
			if (url.includes("/models/load") || url.includes("/models/unload")) return Response.json({ success: true });
			return Response.json({ data: [{ id: "big-model", status: { value: status } }] });
		});
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it("loadAndWait ends with an error naming the model and the elapsed time after 600 s", async () => {
		const client = new LlamaClient("http://127.0.0.1:8080");
		const outcome = expect(client.loadAndWait("big-model", () => {})).rejects.toThrow(
			/Model "big-model" was still loading after 600 s/,
		);
		await vi.advanceTimersByTimeAsync(601_000);
		await outcome;
	}, 20_000);

	it("loadAndWait still returns a model that finishes loading before the deadline", async () => {
		const client = new LlamaClient("http://127.0.0.1:8080");
		const pending = client.loadAndWait("big-model", () => {});
		await vi.advanceTimersByTimeAsync(599_000);
		status = "loaded";
		await vi.advanceTimersByTimeAsync(1_000);
		await expect(pending).resolves.toMatchObject({ id: "big-model", status: { value: "loaded" } });
	}, 20_000);

	it("loadAndWait still ends at once when the user's signal aborts", async () => {
		const client = new LlamaClient("http://127.0.0.1:8080");
		const controller = new AbortController();
		const outcome = expect(client.loadAndWait("big-model", () => {}, controller.signal)).rejects.toThrow("stop it");
		await vi.advanceTimersByTimeAsync(1_000);
		controller.abort(new Error("stop it"));
		await outcome;
	}, 20_000);

	it("unloadAndWait ends with an error naming the model and the elapsed time after 600 s", async () => {
		const client = new LlamaClient("http://127.0.0.1:8080");
		const outcome = expect(client.unloadAndWait("big-model")).rejects.toThrow(
			/Model "big-model" was still unloading after 600 s/,
		);
		await vi.advanceTimersByTimeAsync(601_000);
		await outcome;
	}, 20_000);
});
