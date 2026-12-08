// K23: presence markers and the InteractiveMode handoff into the cwd transition.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "vitest";
import { SessionManager } from "../../../src/core/session/session-manager.ts";
import { InteractiveMode } from "../../../src/modes/interactive/interactive-mode.ts";

const roots: string[] = [];
afterEach(() => {
	while (roots.length > 0) {
		const root = roots.pop();
		if (root && existsSync(root)) rmSync(root, { recursive: true, force: true });
	}
});

function fixture() {
	const root = mkdtempSync(join(tmpdir(), "session-cwd-presence-"));
	roots.push(root);
	const cwd = join(root, "project");
	const target = join(root, "target");
	const sessionDir = join(root, "sessions");
	mkdirSync(cwd, { recursive: true });
	mkdirSync(target, { recursive: true });
	mkdirSync(sessionDir, { recursive: true });
	const manager = SessionManager.create(cwd, sessionDir);
	manager.appendMessage({ role: "user", content: "oi", timestamp: 1 });
	return { target, manager };
}

test("K23: handleResumeSession diverts to the cwd transition when options.piSessionCwd exists", async () => {
	const f = fixture();
	// structural fake of InteractiveMode: only the members handleResumeSession touches
	const self: any = {
		sessionManager: f.manager,
		clearStatusIndicator() {},
		runtimeHost: { switchSession: async () => assert.fail("a plain resume must not run") },
	};
	// private-member access: the test drives handleResumeSession directly
	const r = await (InteractiveMode.prototype as any).handleResumeSession.call(self, "/outra/sessao.jsonl", {
		piSessionCwd: { cwd: f.target },
	});
	assert.equal(r.cancelled, true);
	assert.match(r.piSessionCwd.reason, /só a sessão atual/);
});

test("K23: SessionManager has the cwd-aware finders installed at load", () => {
	// internal install marker behind a Symbol.for key
	assert.equal((SessionManager as any)[Symbol.for("nycode.session-cwd.finders")], true);
});
