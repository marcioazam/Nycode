import { describe, expect, it, vi } from "vitest";

describe("vi.waitFor in this package", () => {
	it("waits past the 1 s that Vitest gives by default", async () => {
		const start = Date.now();
		await vi.waitFor(() => expect(Date.now() - start).toBeGreaterThan(1_200));
	});

	it("keeps the limit that a test asks for", async () => {
		await expect(vi.waitFor(() => expect(1).toBe(2), { timeout: 60 })).rejects.toThrow();
		await expect(vi.waitFor(() => expect(1).toBe(2), 60)).rejects.toThrow();
	});
});
