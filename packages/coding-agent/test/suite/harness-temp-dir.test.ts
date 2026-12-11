import { existsSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createHarness } from "./harness.ts";

describe("harness temp directory (CWE-377)", () => {
	it("is created owner-only, whatever the umask", async () => {
		const harness = await createHarness();
		try {
			expect(statSync(harness.tempDir).mode & 0o777).toBe(0o700);
		} finally {
			harness.cleanup();
		}
	});

	it("is removed even when disposing the session throws", async () => {
		const harness = await createHarness();
		vi.spyOn(harness.session, "dispose").mockImplementation(() => {
			throw new Error("dispose failed");
		});
		expect(() => harness.cleanup()).toThrow("dispose failed");
		expect(existsSync(harness.tempDir)).toBe(false);
	});
});
