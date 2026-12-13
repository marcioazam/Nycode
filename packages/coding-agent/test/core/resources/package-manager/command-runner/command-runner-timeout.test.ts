// runCommandCapture: a child that ignores SIGTERM at the deadline is SIGKILLed after a grace period.

import { describe, expect, it } from "vitest";
import { runCommandCapture } from "../../../../../src/core/resources/package-manager/command-runner.ts";

// Ignores SIGTERM, says so, and exits by itself after 20 s so a failing run leaves no orphan behind.
const STUBBORN = "process.on('SIGTERM',()=>{});console.log('ready');setTimeout(()=>process.exit(0),20000)";

describe("runCommandCapture timeout", () => {
	it("kills a child that ignores SIGTERM, so the promise settles", async () => {
		const started = Date.now();

		await expect(runCommandCapture(process.execPath, ["-e", STUBBORN], { timeoutMs: 1000 })).rejects.toThrow(
			/timed out after 1000ms/,
		);

		// Red without the escalation: SIGTERM is ignored, the child lives to its own 20 s exit and the test times out.
		expect(Date.now() - started).toBeLessThan(8000);
	}, 12_000);

	it("leaves a command that finishes before the deadline alone", async () => {
		await expect(runCommandCapture(process.execPath, ["-e", "console.log('ok')"], { timeoutMs: 5000 })).resolves.toBe(
			"ok",
		);
	});
});
