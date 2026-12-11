import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithRetry } from "../../src/management-http/fetch-with-retry.ts";

afterEach(() => vi.restoreAllMocks());

describe("fetchWithRetry", () => {
	it("retries a transient transport failure once", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockRejectedValueOnce(new Error("fetch failed"))
			.mockRejectedValueOnce(new Error("fetch failed"))
			.mockResolvedValueOnce(Response.json({ ok: true }));

		const response = await fetchWithRetry("https://example.test");
		expect(response.ok).toBe(true);
		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	it("shares the timeout budget across attempts", async () => {
		const signals: AbortSignal[] = [];
		const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
			if (init?.signal) signals.push(init.signal);
			if (signals.length === 1) throw new Error("fetch failed");
			return Response.json({ ok: true });
		});

		const response = await fetchWithRetry("https://example.test", undefined, { timeoutMs: 1000 });
		expect(response.ok).toBe(true);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(signals[0]).toBe(signals[1]);
	});

	it("retries an attempt timeout", async () => {
		const controllers: AbortController[] = [];
		vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
			const controller = new AbortController();
			controllers.push(controller);
			return controller.signal;
		});
		const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
			if (fetchMock.mock.calls.length === 1) {
				controllers.at(0)?.abort();
				init?.signal?.throwIfAborted();
			}
			return Response.json({ ok: true });
		});

		await fetchWithRetry("https://example.test", undefined, { attemptTimeoutMs: 4000 });

		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(controllers).toHaveLength(2);
	});

	it("retries transient HTTP responses and returns the successful response", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(new Response("busy", { status: 503 }))
			.mockResolvedValueOnce(Response.json({ ok: true }));

		const response = await fetchWithRetry("https://example.test");
		expect(response.ok).toBe(true);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("does not retry caller cancellation", async () => {
		const controller = new AbortController();
		controller.abort();
		const fetchMock = vi.spyOn(globalThis, "fetch");

		await expect(fetchWithRetry("https://example.test", { signal: controller.signal })).rejects.toThrow();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	// RFC 9110 section 10.2.3: Retry-After says how long to wait before the follow-up request.
	describe("Retry-After", () => {
		afterEach(() => vi.useRealTimers());

		it("waits the delay a 429 or 503 asks for before the next attempt", async () => {
			vi.useFakeTimers();
			const fetchMock = vi
				.spyOn(globalThis, "fetch")
				.mockResolvedValueOnce(new Response("slow down", { status: 429, headers: { "Retry-After": "2" } }))
				.mockResolvedValueOnce(Response.json({ ok: true }));

			const pending = fetchWithRetry("https://example.test");
			await vi.advanceTimersByTimeAsync(1999);
			expect(fetchMock).toHaveBeenCalledTimes(1);
			await vi.advanceTimersByTimeAsync(1);
			expect((await pending).ok).toBe(true);
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});

		it("accepts an HTTP-date", async () => {
			vi.useFakeTimers({ now: Date.parse("2026-12-11T00:00:00Z") });
			const fetchMock = vi
				.spyOn(globalThis, "fetch")
				.mockResolvedValueOnce(
					new Response("busy", { status: 503, headers: { "Retry-After": "Fri, 11 Dec 2026 00:00:03 GMT" } }),
				)
				.mockResolvedValueOnce(Response.json({ ok: true }));

			const pending = fetchWithRetry("https://example.test");
			await vi.advanceTimersByTimeAsync(2999);
			expect(fetchMock).toHaveBeenCalledTimes(1);
			await vi.advanceTimersByTimeAsync(1);
			expect((await pending).ok).toBe(true);
		});

		it("returns the response without retrying when the server asks for longer than the wait cap", async () => {
			const fetchMock = vi
				.spyOn(globalThis, "fetch")
				.mockResolvedValue(new Response("later", { status: 429, headers: { "Retry-After": "3600" } }));

			const response = await fetchWithRetry("https://example.test");
			expect(response.status).toBe(429);
			expect(fetchMock).toHaveBeenCalledTimes(1);
		});

		it("stops waiting when the caller aborts", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue(
				new Response("busy", { status: 503, headers: { "Retry-After": "5" } }),
			);
			const controller = new AbortController();
			const pending = fetchWithRetry("https://example.test", { signal: controller.signal });
			const outcome = expect(pending).rejects.toThrow();
			setTimeout(() => controller.abort(), 10);
			await outcome;
		});

		it.each(["", "soon", "-3"])("retries at once when Retry-After is %j", async (value) => {
			const fetchMock = vi
				.spyOn(globalThis, "fetch")
				.mockResolvedValueOnce(new Response("busy", { status: 503, headers: { "Retry-After": value } }))
				.mockResolvedValueOnce(Response.json({ ok: true }));
			expect((await fetchWithRetry("https://example.test")).ok).toBe(true);
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});
	});
});
