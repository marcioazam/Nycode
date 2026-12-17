// F4-3: with no command-context actions bound (ACP, SDK), a /cd cwd switch is refused instead of reported as done.
import { describe, expect, it } from "vitest";
import { AuthStorage } from "../../../../src/core/auth/auth-storage.ts";
import { createExtensionRuntime } from "../../../../src/core/extensions/loader.ts";
import { ExtensionRunner } from "../../../../src/core/extensions/runner.ts";
import { SessionManager } from "../../../../src/core/session/session-manager.ts";
import { createInMemoryModelRegistry } from "../../../session-builders/in-memory-model-registry.ts";

describe("default switchSession handler", () => {
	const setup = async () => {
		const runner = new ExtensionRunner(
			[],
			createExtensionRuntime(),
			"/tmp",
			SessionManager.inMemory(),
			await createInMemoryModelRegistry(AuthStorage.inMemory()),
		);
		return runner.createCommandContext();
	};

	it("refuses a session-cwd switch when no command-context actions are bound", async () => {
		const ctx = await setup();
		const options = { piSessionCwd: { cwd: "/elsewhere" } } as unknown as Parameters<typeof ctx.switchSession>[1];
		expect(await ctx.switchSession("/s.jsonl", options)).toEqual({
			cancelled: true,
			piSessionCwd: { ok: false, reason: expect.stringContaining("não está disponível neste modo") },
		});
	});

	it("still reports a plain session switch as not cancelled", async () => {
		const ctx = await setup();
		expect(await ctx.switchSession("/s.jsonl")).toEqual({ cancelled: false });
	});
});
