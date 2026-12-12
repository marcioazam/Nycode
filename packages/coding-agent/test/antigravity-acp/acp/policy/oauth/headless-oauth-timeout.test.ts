import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	type CapturedOAuthAuthorization,
	HeadlessOAuthRelay,
} from "../../../../../src/extensions/antigravity-acp/acp/policy/headless-oauth.ts";

// L6-05: the relay of the OAuth callback to Antigravity's loopback listener has a 30 s deadline, joined with the login's signal.
describe.skipIf(process.platform === "win32")("headless OAuth callback relay deadline", () => {
	const captured: CapturedOAuthAuthorization = {
		url: "https://accounts.google.com/o/oauth2/v2/auth",
		redirectUrl: new URL("http://127.0.0.1:4321/callback"),
		state: "s1",
	};
	const callback = "http://127.0.0.1:4321/callback?state=s1&code=c1";
	let relay: HeadlessOAuthRelay;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		// A listener that accepts the connection and never answers: the fetch ends only when its signal aborts.
		vi.stubGlobal(
			"fetch",
			vi.fn(
				(_url: unknown, init?: RequestInit) =>
					new Promise<Response>((_resolve, reject) => {
						init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
					}),
			),
		);
		relay = new HeadlessOAuthRelay();
	});
	afterEach(() => {
		relay.dispose();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it("gives up after 30 seconds when the listener never answers, saying so", async () => {
		const pending = relay.forwardCallback(callback, captured);
		const outcome = expect(pending).rejects.toThrow(/did not answer the OAuth callback within 30 seconds/);
		await vi.advanceTimersByTimeAsync(29_000);
		await vi.advanceTimersByTimeAsync(1_001);
		await outcome;
	}, 2_000);

	it("still ends at once when the login's own signal aborts", async () => {
		const controller = new AbortController();
		const pending = relay.forwardCallback(callback, captured, controller.signal);
		const outcome = expect(pending).rejects.toThrow("Could not relay the Google OAuth callback");
		controller.abort(new Error("login cancelled"));
		await outcome;
	}, 2_000);
});
