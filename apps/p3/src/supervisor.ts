// The background server's supervisor (`p3` and `p3 restart` start it, detached: it leads a process group, which its
// server joins; session workers lead groups of their own): it runs the server as its child, bounds `logs/server.log`
// at 1 MiB (rotating to `server.log.previous` with a 256 KiB tail), starts it again after a crash, and ends with it
// when it stops. One per data directory: it holds the data directory's `supervisor.sock` (`local-socket.ts`), which
// answers the command (its pid, its server's, a stop), so `p3 stop` finds it also while no server runs between two
// starts.
// Run: supervisor.ts <dataDir> <node's arguments of the server's command...>
//
// The child tells over its IPC channel when it listens. A child that never listened failed its start (a busy port,
// another server on the directory): the supervisor ends with its exit code instead of trying again for ever. A child
// that exits 0 was stopped. Anything else after the listen is a crash (a failed store's server exits 1), and the next
// start waits 1 s, doubled for each crash in a row.

import "./minimum-node.ts";
import { type ChildProcess, spawn } from "node:child_process";
import { closeSync, fchmodSync, fstatSync, openSync, readSync, renameSync, writeSync } from "node:fs";
import { join } from "node:path";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import { privateDirectory } from "./data/files.ts";
import { type SupervisorAnswer, supervisorSocket, takeSocket } from "./local-socket.ts";

/** A bounded log writer for `logs/server.log` that rotates to `server.log.previous`. */
export type ServerLog = {
	/** Appends `chunk`, rotating `server.log` to `server.log.previous` before passing the byte ceiling. */
	write(chunk: string | Uint8Array): void;
	/** Closes the underlying file descriptor. */
	close(): void;
};

/** Optional byte bounds for `openServerLog`. */
export type ServerLogLimits = {
	readonly maxBytes?: number;
	readonly retainBytes?: number;
};

/** Maximum size of `logs/server.log` (1 MiB) before rotating to `logs/server.log.previous`. */
export const MAX_SERVER_LOG_BYTES = 1024 * 1024;

const RETAINED_SERVER_LOG_BYTES = 256 * 1024;

/** Opens `path` (mode 0600) for bounded appending, rotating to `<path>.previous` at `MAX_SERVER_LOG_BYTES`. */
export function openServerLog(path: string, limits: ServerLogLimits = {}): ServerLog {
	const maxBytes = limits.maxBytes ?? MAX_SERVER_LOG_BYTES;
	const retainBytes = Math.min(limits.retainBytes ?? RETAINED_SERVER_LOG_BYTES, maxBytes);
	let fd = openPrivateLogFd(path, "a+");
	let size = fstatSync(fd).size;
	let closed = false;

	const rotate = (keepBytes: number): void => {
		const tail = keepBytes > 0 && size > 0 ? readLogTail(fd, size, keepBytes) : undefined;
		closeSync(fd);
		renameSync(path, `${path}.previous`);
		fd = openPrivateLogFd(path, "w+");
		size = tail !== undefined && tail.byteLength > 0 ? writeSync(fd, tail) : 0;
	};

	if (size > maxBytes) rotate(retainBytes);

	return {
		write(chunk: string | Uint8Array): void {
			if (closed) return;
			const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
			if (bytes.byteLength === 0) return;
			if (size + bytes.byteLength <= maxBytes) {
				size += writeSync(fd, bytes);
				return;
			}
			if (bytes.byteLength >= maxBytes) {
				if (size > 0) rotate(0);
				const kept = sliceTail(bytes, retainBytes > 0 ? retainBytes : maxBytes);
				size = kept.byteLength > 0 ? writeSync(fd, kept) : 0;
				return;
			}
			rotate(Math.min(retainBytes, maxBytes - bytes.byteLength));
			size += writeSync(fd, bytes);
		},
		close(): void {
			if (closed) return;
			closed = true;
			closeSync(fd);
		},
	};
}

/** The wait before a crashed server starts again: 1 s, doubled for each crash in a row, at most 30 s. */
const FIRST_DELAY_MS = 1000;
const LONGEST_DELAY_MS = 30_000;

/** A server that ran this long was no crash in a row: the next wait is the first one again. */
const SETTLED_MS = 60_000;

/** Runs the server `command` on `dataDir` until it is stopped, starting it again after each crash. */
async function supervise(dataDir: string, command: readonly string[]): Promise<void> {
	let stopping = false;
	let child: ChildProcess | undefined;
	let wake: (() => void) | undefined;
	// Ready before the socket answers: a stop asked while the log opens is kept, and no server starts after it.
	const stop = (): void => {
		stopping = true;
		child?.kill("SIGTERM");
		// After the answer: woken during its wait, the supervisor releases its socket at once, which would cut off the
		// stop's answer still being written.
		setImmediate(() => wake?.());
	};
	const taken = await takeSocket(
		supervisorSocket(dataDir),
		BACKGROUND_CONTEXT,
		async (request): Promise<SupervisorAnswer> => {
			// A trust boundary: a request on the socket; only its kind matters.
			const kind =
				typeof request === "object" && request !== null ? (request as { kind?: unknown }).kind : undefined;
			if (kind === "status") return { kind: "supervising", pid: process.pid, server: child?.pid ?? null };
			if (kind !== "stop") return { kind: "invalid" };
			stop();
			return { kind: "stopping" };
		},
	).catch(async (error: unknown) => {
		// Its stderr goes nowhere (`p3` spawns it detached): the log, which `p3` names, says why it did not start.
		const opened = await logOf(dataDir);
		opened.say(`could not take ${supervisorSocket(dataDir)}: ${String(error)}`);
		opened.log.close();
		process.exit(1);
	});
	if (taken.kind === "held") process.exit(1);
	for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, stop);
	// Pipe child output through the bounded writer so a long-running server cannot grow `server.log` past 1 MiB either.
	const { log, say } = await logOf(dataDir);
	let delay = FIRST_DELAY_MS;
	let code = 0;
	try {
		while (!stopping) {
			const started = Date.now();
			child = spawn(process.execPath, command, { stdio: ["ignore", "pipe", "pipe", "ipc"], windowsHide: true });
			say(`the server starts (pid ${child.pid})`);
			const ended = await runOnce(child, log, say);
			child = undefined;
			// A stop's `SIGTERM` that came before the server could handle it (it closes and exits 0 on it) ended it: stopped.
			code = stopping && ended.signal === "SIGTERM" ? 0 : ended.code;
			if (stopping || ended.code === 0 || !ended.listened) break;
			if (Date.now() - started >= SETTLED_MS) delay = FIRST_DELAY_MS;
			say(`the server exited with ${ended.code}; starting it again in ${delay} ms`);
			await new Promise<void>((resolve) => {
				wake = resolve;
				setTimeout(resolve, delay);
			});
			// A stop during the wait: the server was stopped, not crashed.
			if (stopping) code = 0;
			delay = Math.min(delay * 2, LONGEST_DELAY_MS);
		}
	} finally {
		log.close();
		await taken.socket.release();
	}
	process.exit(code);
}

const PIPE_DRAIN_MS = 100;

/**
 * Opens the server's bounded log in `dataDir` (`logs/server.log`): `log`, where child output is piped, and `say`, what
 * the supervisor adds, with its time. Private also when it existed looser.
 */
async function logOf(dataDir: string): Promise<{ readonly log: ServerLog; say(text: string): void }> {
	await privateDirectory(join(dataDir, "logs"));
	const log = openServerLog(join(dataDir, "logs", "server.log"));
	return { log, say: (text) => log.write(`${new Date().toISOString()} supervisor: ${text}\n`) };
}

/**
 * Waits for `child` to exit: its exit code (1 for a signal or a failed spawn), the signal that ended it, and whether it
 * had listened.
 */
async function runOnce(
	child: ChildProcess,
	log: ServerLog,
	say: (text: string) => void,
): Promise<{ readonly code: number; readonly signal: NodeJS.Signals | null; readonly listened: boolean }> {
	let listened = false;
	child.once("message", () => {
		listened = true;
	});
	const stdoutDone = forwardStream(child.stdout, log);
	const stderrDone = forwardStream(child.stderr, log);
	const { code, signal } = await new Promise<{ code: number; signal: NodeJS.Signals | null }>((resolve) => {
		child.once("error", (error) => {
			say(`the server did not start: ${error.message}`);
			resolve({ code: 1, signal: null });
		});
		child.once("exit", (exit, signal) => resolve({ code: exit ?? 1, signal }));
	});
	// Drain buffered bytes from the exited child without hanging if a detached grandchild inherited stdio.
	await Promise.race([
		Promise.all([stdoutDone, stderrDone]),
		new Promise<void>((resolve) => setTimeout(resolve, PIPE_DRAIN_MS)),
	]);
	return { code, signal, listened };
}

function forwardStream(stream: NodeJS.ReadableStream | null, log: ServerLog): Promise<void> {
	if (stream === null) return Promise.resolve();
	return new Promise((resolve) => {
		stream.on("data", (chunk: Uint8Array) => log.write(chunk));
		stream.once("end", resolve);
		stream.once("close", resolve);
		stream.once("error", () => resolve());
	});
}

function openPrivateLogFd(path: string, flags: "a+" | "w+"): number {
	const fd = openSync(path, flags, 0o600);
	fchmodSync(fd, 0o600);
	return fd;
}

function readLogTail(fd: number, fileSize: number, maxTailBytes: number): Uint8Array {
	const length = Math.min(fileSize, maxTailBytes);
	const buffer = Buffer.allocUnsafe(length);
	const bytesRead = readSync(fd, buffer, 0, length, fileSize - length);
	const slice = buffer.subarray(0, bytesRead);
	return fileSize > length ? alignAfterNewline(slice) : slice;
}

function sliceTail(bytes: Uint8Array, maxTailBytes: number): Uint8Array {
	if (bytes.byteLength <= maxTailBytes) return bytes;
	return alignAfterNewline(bytes.subarray(bytes.byteLength - maxTailBytes));
}

function alignAfterNewline(bytes: Uint8Array): Uint8Array {
	const newline = bytes.indexOf(0x0a);
	return newline !== -1 && newline + 1 < bytes.byteLength ? bytes.subarray(newline + 1) : bytes;
}

if (import.meta.main) {
	const [dataDir, ...command] = process.argv.slice(2);
	if (dataDir !== undefined && command.length > 0) await supervise(dataDir, command);
}
