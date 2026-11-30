// Cooperative cross-process writer lock for session files: `<session>.jsonl.lock` holds the writing process's pid.
// Two nycode processes appending to one session would interleave entries whose parent ids point at each other's
// leaves and corrupt the tree, so the second writer fails with a hint to fork instead.

import { closeSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";

/** Another live process is writing the session file. */
export class SessionWriterLockedError extends Error {
	readonly pid: number;
	constructor(sessionFile: string, pid: number) {
		super(
			`Session ${sessionFile} is being written by another nycode process (pid ${pid}). ` +
				"Close it, or continue this conversation in a new session with --fork.",
		);
		this.name = "SessionWriterLockedError";
		this.pid = pid;
	}
}

const held = new Set<string>();
let exitHookInstalled = false;

/** Take the writer lock of `sessionFile` for this process; throws {@link SessionWriterLockedError} when a live process holds it. */
export function acquireSessionWriterLock(sessionFile: string): void {
	const lockPath = `${sessionFile}.lock`;
	if (held.has(lockPath)) return;
	try {
		const fd = openSync(lockPath, "wx", 0o600);
		try {
			writeFileSync(fd, `${process.pid}\n`);
		} finally {
			closeSync(fd);
		}
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		const owner = readOwner(lockPath);
		if (owner !== undefined && owner !== process.pid && isAlive(owner)) {
			throw new SessionWriterLockedError(sessionFile, owner);
		}
		// Stale lock of a process that died without cleanup (crash, SIGKILL): take it over.
		writeFileSync(lockPath, `${process.pid}\n`, { mode: 0o600 });
	}
	held.add(lockPath);
	installExitHook();
}

/** Release the writer lock of `sessionFile` if this process holds it. */
export function releaseSessionWriterLock(sessionFile: string): void {
	const lockPath = `${sessionFile}.lock`;
	if (!held.delete(lockPath)) return;
	removeIfOwned(lockPath);
}

function readOwner(lockPath: string): number | undefined {
	try {
		const pid = Number.parseInt(readFileSync(lockPath, "utf-8").trim(), 10);
		return Number.isInteger(pid) && pid > 0 ? pid : undefined;
	} catch {
		return undefined;
	}
}

function isAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		// EPERM: the process exists but belongs to another user.
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

function removeIfOwned(lockPath: string): void {
	if (readOwner(lockPath) !== process.pid) return;
	try {
		rmSync(lockPath, { force: true });
	} catch {
		// A lock left behind is taken over by the next writer once this process is gone.
	}
}

function installExitHook(): void {
	if (exitHookInstalled) return;
	exitHookInstalled = true;
	process.once("exit", () => {
		for (const lockPath of held) removeIfOwned(lockPath);
		held.clear();
	});
}
