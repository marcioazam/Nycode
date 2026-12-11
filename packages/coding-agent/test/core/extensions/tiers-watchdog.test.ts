import * as os from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createEventBus } from "../../../src/core/event-bus.ts";
import { createExtensionRuntime, loadExtensionFromFactory } from "../../../src/core/extensions/loader.ts";
import { ExtensionRunner } from "../../../src/core/extensions/runner.ts";
import type { ExtensionError, ToolCallEvent } from "../../../src/core/extensions/types.ts";
import type { ModelRegistry } from "../../../src/core/models/model-registry.ts";
import type { SessionManager } from "../../../src/core/session/session-manager.ts";

const event: ToolCallEvent = { type: "tool_call", toolCallId: "tc", toolName: "bash", input: { command: "echo 1" } };

async function runnerWith(tier: "prepend" | "user", id: string, handler: (...args: never[]) => unknown) {
	const runtime = createExtensionRuntime();
	const ext = await loadExtensionFromFactory(
		(api) => {
			api.on("tool_call", handler as never);
		},
		os.tmpdir(),
		createEventBus(),
		runtime,
		id,
		{ tier, source: tier === "prepend" ? "managed" : "user" },
	);
	const runner = new ExtensionRunner([ext], runtime, os.tmpdir(), {} as SessionManager, {} as ModelRegistry);
	const errors: ExtensionError[] = [];
	runner.onError((error) => errors.push(error));
	runner.setToolCallTimeoutMs(60);
	return { runner, errors };
}

const never = () => new Promise<never>(() => {});

afterEach(() => {
	delete process.env.NYCODE_GUARD_FAIL_OPEN;
});

describe("tool_call watchdog in the tiered chain", () => {
	it("denies the call when a custom-tier handler never settles, and reports the error", async () => {
		const { runner, errors } = await runnerWith("user", "hangs", never);

		await expect(runner.emitToolCall(event)).resolves.toEqual({
			block: true,
			reason: 'Extension "hangs" tool_call handler timed out after 60ms; call denied',
		});
		expect(errors).toEqual([
			expect.objectContaining({
				extensionPath: "hangs",
				event: "tool_call",
				error: expect.stringContaining("timed out"),
			}),
		]);
	});

	it("denies the call when the handler hanging is inner to a handler that awaits next()", async () => {
		const runtime = createExtensionRuntime();
		const bus = createEventBus();
		const outer = await loadExtensionFromFactory(
			(api) => {
				api.on("tool_call", async (_e, _c, next) => next?.());
			},
			os.tmpdir(),
			bus,
			runtime,
			"outer",
			{ tier: "prepend", source: "managed" },
		);
		const inner = await loadExtensionFromFactory(
			(api) => {
				api.on("tool_call", never);
			},
			os.tmpdir(),
			bus,
			runtime,
			"inner",
			{ tier: "user", source: "user" },
		);
		const runner = new ExtensionRunner(
			[outer, inner],
			runtime,
			os.tmpdir(),
			{} as SessionManager,
			{} as ModelRegistry,
		);
		runner.setToolCallTimeoutMs(60);

		const result = await runner.emitToolCall(event);

		expect(result?.block).toBe(true);
		expect(result?.reason).toMatch(/timed out after 60ms; call denied/);
	});

	it("lets the call through when NYCODE_GUARD_FAIL_OPEN=1", async () => {
		process.env.NYCODE_GUARD_FAIL_OPEN = "1";
		const { runner } = await runnerWith("user", "hangs", never);

		await expect(runner.emitToolCall(event)).resolves.toBeUndefined();
	});

	it("keeps the verdict of a handler that answers within the deadline", async () => {
		const { runner, errors } = await runnerWith("prepend", "fast", async () => ({ block: true, reason: "no" }));

		await expect(runner.emitToolCall(event)).resolves.toEqual({ block: true, reason: "no" });
		expect(errors).toEqual([]);
	});
});
