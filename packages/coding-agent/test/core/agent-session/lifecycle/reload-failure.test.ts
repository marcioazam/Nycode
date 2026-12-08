import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestResourceLoader } from "../../../session-builders/session-builders.ts";
import { createHarness, type Harness } from "../../../suite/harness.ts";

const harnesses: Harness[] = [];

afterEach(() => {
	vi.restoreAllMocks();
	while (harnesses.length > 0) harnesses.pop()?.cleanup();
});

describe("agent session reload failure", () => {
	it("keeps the current extension runner valid when resource reload fails", async () => {
		const resourceLoader = createTestResourceLoader();
		const harness = await createHarness({ resourceLoader });
		harnesses.push(harness);
		const runner = harness.session.extensionRunner;
		vi.spyOn(resourceLoader, "reload").mockRejectedValue(new Error("resource reload failed"));

		await expect(harness.session.reload()).rejects.toThrow("resource reload failed");

		expect(harness.session.extensionRunner).toBe(runner);
		expect(() => runner.createContext().cwd).not.toThrow();
	});
});
