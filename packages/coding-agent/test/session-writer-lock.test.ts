import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SessionManager } from "../src/core/session-manager.ts";
import { releaseSessionWriterLock, SessionWriterLockedError } from "../src/core/session-writer-lock.ts";

// Audit 04: two nycode processes appending to one session file would interleave entries and corrupt its tree.
let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "nycode-writer-lock-"));
});

afterEach(() => {
	rmSync(dir, { recursive: true, force: true });
});

function sessionWithConversation(): { manager: SessionManager; file: string } {
	const manager = SessionManager.create(dir, dir);
	manager.appendMessage({ role: "user", content: "hi", timestamp: 1 });
	const file = manager.getSessionFile();
	if (!file) throw new Error("expected a session file");
	return { manager, file };
}

describe("session writer lock", () => {
	it("refuses to write a session another live process is writing", () => {
		const { manager, file } = sessionWithConversation();
		releaseSessionWriterLock(file);
		// The test runner's parent process is alive and is not this process.
		writeFileSync(`${file}.lock`, `${process.ppid}\n`);
		const reopened = SessionManager.open(file, dir);
		expect(() => reopened.appendMessage({ role: "user", content: "second writer", timestamp: 2 })).toThrow(
			SessionWriterLockedError,
		);
		expect(readFileSync(file, "utf-8")).not.toContain("second writer");
		expect(manager.getSessionFile()).toBe(file);
	});

	it("takes over the lock of a dead process", () => {
		const { file } = sessionWithConversation();
		releaseSessionWriterLock(file);
		const dead = spawnSync(process.execPath, ["-e", ""]).pid;
		writeFileSync(`${file}.lock`, `${dead}\n`);
		const reopened = SessionManager.open(file, dir);
		reopened.appendMessage({ role: "user", content: "after crash", timestamp: 2 });
		expect(readFileSync(file, "utf-8")).toContain("after crash");
		expect(readFileSync(`${file}.lock`, "utf-8").trim()).toBe(String(process.pid));
	});

	it("lets the same process reopen and write its own session, and releases the lock", () => {
		const { manager, file } = sessionWithConversation();
		expect(readFileSync(`${file}.lock`, "utf-8").trim()).toBe(String(process.pid));
		const again = SessionManager.open(file, dir);
		again.appendMessage({ role: "user", content: "same process", timestamp: 2 });
		manager.appendMessage({ role: "user", content: "first manager", timestamp: 3 });
		releaseSessionWriterLock(file);
		expect(existsSync(`${file}.lock`)).toBe(false);
	});
});
