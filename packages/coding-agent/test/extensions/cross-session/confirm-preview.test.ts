/**
 * The "hold" confirmation dialog must say when the preview cuts the message (soteiros L14-03, CWE-451: the server
 * delivers up to 1 MiB, the dialog shows 400 characters).
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEventBus } from "../../../src/core/event-bus.ts";
import { createExtensionRuntime, loadExtensionFromFactory } from "../../../src/core/extensions/loader.ts";
import { ExtensionRunner } from "../../../src/core/extensions/runner.ts";
import type { ExtensionToolContext } from "../../../src/core/extensions/types.ts";
import type { ModelRegistry } from "../../../src/core/models/model-registry.ts";
import type { SessionManager } from "../../../src/core/session/session-manager.ts";
import { createCrossSessionExtension } from "../../../src/extensions/cross-session/index.ts";
import { sendCrossSessionMessage } from "../../../src/extensions/cross-session/server.ts";

describe("cross-session confirmation preview", () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
	});

	async function confirmBodyFor(text: string): Promise<string> {
		// /tmp, not tmpdir(): the socket path must fit sun_path (108 bytes on Linux, 104 on macOS); a nested TMPDIR overflowed it.
		const root = fs.mkdtempSync(path.join("/tmp", "nycode-cs-preview-"));
		fs.chmodSync(root, 0o700);
		tempDirs.push(root);
		const socketDir = path.join(root, "socks");
		const runtime = createExtensionRuntime();
		const ext = await loadExtensionFromFactory(
			createCrossSessionExtension({ enabled: true, socketDir, sessionId: "sess-preview", inboundPolicy: "hold" }),
			os.tmpdir(),
			createEventBus(),
			runtime,
			"builtin:cross-session",
		);
		const runner = new ExtensionRunner([ext], runtime, os.tmpdir(), {} as SessionManager, {} as ModelRegistry);
		const confirm = vi.fn(async () => false);
		// Only the members the extension reads; spreading the runner's context would trip its lazy getters.
		const ctx = { cwd: root, hasUI: true, isIdle: () => true, ui: { confirm } } as unknown as ExtensionToolContext;
		const listAgents = ext.tools.get("list_agents")?.definition;
		if (!listAgents) throw new Error("list_agents not registered");
		await listAgents.execute("tc", {}, undefined, undefined, ctx);

		const ack = await sendCrossSessionMessage({
			socketDir,
			targetSessionId: "sess-preview",
			fromSessionId: "sess-sender",
			cwd: "/repo/sender",
			text,
		});
		expect(ack.status).toBe("held");
		await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
		await runner.emit({ type: "session_shutdown", reason: "quit" });
		const call = confirm.mock.calls[0] as unknown as [string, string];
		return call[1];
	}

	it("tells the user how many characters of a long message are not shown", async () => {
		const body = await confirmBodyFor("a".repeat(1000));

		expect(body).toContain("a".repeat(400));
		expect(body).not.toContain("a".repeat(401));
		expect(body).toContain("… (600 more characters)");
	});

	it("adds no note when the message fits the preview", async () => {
		const body = await confirmBodyFor("b".repeat(400));

		expect(body).toContain("b".repeat(400));
		expect(body).not.toContain("more character");
	});

	it("uses the singular for one hidden character", async () => {
		const body = await confirmBodyFor("c".repeat(401));

		expect(body).toContain("… (1 more character)");
	});
});
