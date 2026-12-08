import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { CwdSessionManager } from "../../../src/core/cwd-switch/transaction.ts";
import { sessionCwdTransition, type TransitionHost } from "../../../src/core/cwd-switch/transition.ts";
import { SessionManager } from "../../../src/core/session/session-manager.ts";

const cleanups: Array<() => void> = [];

afterEach(() => {
	while (cleanups.length > 0) cleanups.pop()?.();
});

function createTempRoot(): string {
	const root = mkdtempSync(join(tmpdir(), "cwd-transition-trust-"));
	cleanups.push(() => {
		if (existsSync(root)) rmSync(root, { recursive: true, force: true });
	});
	return root;
}

describe("/cd project trust observation", () => {
	it("reads isProjectTrusted() after the switch and rolls back an untrusted project with resources", async () => {
		const root = createTempRoot();
		const source = join(root, "source");
		const target = join(root, "target");
		const sessionDir = join(root, "sessions");
		mkdirSync(source, { recursive: true });
		mkdirSync(join(target, ".nycode"), { recursive: true });
		mkdirSync(sessionDir, { recursive: true });
		writeFileSync(join(target, ".nycode", "settings.json"), "{}\n");

		const manager = SessionManager.create(source, sessionDir);
		manager.appendMessage({ role: "user", content: "hello", timestamp: 1 });
		const sessionFile = manager.getSessionFile();
		if (!sessionFile) throw new Error("session file missing");
		const originalBytes = readFileSync(sessionFile);
		let trusted = true;
		const switchedCwds: string[] = [];
		// SessionManager keeps cwd/fileEntries private precisely so this core transition can adapt them structurally.
		const transitionManager = manager as unknown as CwdSessionManager & { setCwd?: never };
		const host: TransitionHost = {
			sessionManager: transitionManager,
			runtimeHost: {
				cwd: target,
				services: {
					agentDir: root,
					settingsManager: {
						isProjectTrusted: () => trusted,
					},
				},
				switchSession: async () => {
					const cwd = manager.getCwd();
					switchedCwds.push(cwd);
					trusted = cwd !== target;
					return { cancelled: false };
				},
			},
			createProjectTrustContext: (cwd) => ({ cwd }),
			handleFatalRuntimeError: async (prefix, error) => {
				throw new Error(prefix, { cause: error });
			},
		};

		const result = await sessionCwdTransition(host, sessionFile, { piSessionCwd: { cwd: target } });

		expect(result.cancelled).toBe(true);
		expect(result.piSessionCwd?.reason).toMatch(/confiança recusada/);
		expect(switchedCwds).toEqual([target, source]);
		expect(readFileSync(sessionFile)).toEqual(originalBytes);
		expect(manager.getCwd()).toBe(source);
	});
});
