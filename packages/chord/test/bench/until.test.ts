// Tests of the benches' bounded convergence waits: a never-true condition fails within the deadline, a converging one resolves.

import { describe, expect, it } from "vitest";
import { deadline, until, within } from "./until.ts";

describe("until", () => {
	it("throws when the condition never holds, within the deadline", async () => {
		const started = performance.now();
		await expect(until(() => false, "a never-true condition", 50)).rejects.toThrow(
			"a never-true condition did not happen within 50 ms",
		);
		expect(performance.now() - started).toBeLessThan(5_000);
	});

	it("resolves when the condition becomes true", async () => {
		let ready = false;
		setTimeout(() => {
			ready = true;
		}, 10);
		await until(() => ready, "the flag");
	});

	it("resolves at once when the condition already holds", async () => {
		await until(() => true, "nothing to wait for");
	});
});

describe("within", () => {
	it("rejects when the promise never settles, within the deadline", async () => {
		await expect(within(new Promise(() => {}), "a stuck promise", 50)).rejects.toThrow(
			"a stuck promise did not happen within 50 ms",
		);
	});

	it("resolves with the promise's value", async () => {
		await expect(within(Promise.resolve(42), "a settled promise", 50)).resolves.toBe(42);
	});
});

describe("deadline", () => {
	it("does not throw before the time is up and throws after it", async () => {
		const check = deadline("a slow convergence", 30);
		check();
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(() => check()).toThrow("a slow convergence did not happen within 30 ms");
	});
});
