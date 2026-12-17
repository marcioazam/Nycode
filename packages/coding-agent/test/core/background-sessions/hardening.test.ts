import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import * as net from "node:net";
import { dirname, join } from "node:path";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	attachBgSession,
	readBgLogs,
	runBgCliCommand,
	stopBgSession,
} from "../../../src/core/background-sessions/client.ts";
import { BgDaemonServer, createBgStopHook } from "../../../src/core/background-sessions/daemon.ts";
import {
	type BgClientFrame,
	type BgServerFrame,
	decodeBgClientFrame,
	decodeBgServerFrame,
	encodeBgFrame,
} from "../../../src/core/background-sessions/protocol.ts";
import {
	acquireSessionLock,
	initBgSessionDir,
	readBgMeta,
	readSessionLock,
	releaseSessionLock,
	writeBgMeta,
} from "../../../src/core/background-sessions/store.ts";
import { SessionLockError } from "../../../src/core/session/file/write-lock.ts";

let root: string;
let agentDir: string;
let sessionFile: string;
let activeDaemons: BgDaemonServer[] = [];

beforeEach(() => {
	// /tmp, not tmpdir(): the control socket path must fit sun_path (108 bytes on Linux) under a nested TMPDIR.
	root = mkdtempSync(join("/tmp", "nyc-bgh-"));
	agentDir = join(root, "ag");
	mkdirSync(agentDir, { recursive: true });
	sessionFile = join(root, "s.jsonl");
	writeFileSync(sessionFile, '{"type":"session","id":"s1"}\n', "utf8");
	activeDaemons = [];
});

afterEach(async () => {
	for (const d of activeDaemons) {
		await d.stop("cleanup").catch(() => {});
	}
	activeDaemons = [];
	rmSync(root, { recursive: true, force: true });
});

describe("Background sessions hardening (U01-RA-005..007)", () => {
	it("U01-RA-005: daemon rejects oversized frames, survives onStopRequested rejection, preserves UTF-8 backlog, and releases lock on listen failure", async () => {
		const daemon = new BgDaemonServer({
			agentDir,
			id: "bg-h1",
			sessionId: "s1",
			sessionFile,
			cwd: root,
			version: "1.0.0",
			onStopRequested: async () => {
				throw new Error("stop hook boom");
			},
		});
		activeDaemons.push(daemon);
		const meta = await daemon.start();

		// Oversized line without newline must close socket with an error frame
		const closedWithError = await new Promise<boolean>((resolve) => {
			const sock = net.createConnection(meta.socketPath);
			let seenError = false;
			sock.setEncoding("utf8");
			sock.on("data", (chunk: string) => {
				if (chunk.includes('"kind":"error"')) seenError = true;
			});
			sock.once("close", () => resolve(seenError));
			sock.once("connect", () => {
				sock.write("A".repeat(1024 * 1024 + 128));
			});
		});
		expect(closedWithError).toBe(true);

		// Multi-byte UTF-8 backlog trimming must never produce replacement characters or exceed 64 KiB
		const emojiChunk = "\u{1F600}".repeat(20_000); // 80_000 bytes
		daemon.writeOutput(emojiChunk);
		const attachedOutput: string[] = [];
		const abort = new AbortController();
		const attachPromise = attachBgSession({
			agentDir,
			target: "bg-h1",
			output: {
				write: (chunk) => {
					attachedOutput.push(chunk);
					abort.abort();
				},
			},
			signal: abort.signal,
		});
		await attachPromise;
		const backlog = attachedOutput.join("");
		expect(Buffer.byteLength(backlog, "utf8")).toBeLessThanOrEqual(64 * 1024);
		expect(backlog.includes("\uFFFD")).toBe(false);

		// Rejection in onStopRequested must send an error frame rather than causing unhandledRejection
		const stopErr = await new Promise<string>((resolve) => {
			const sock = net.createConnection(meta.socketPath);
			const { token } = initBgSessionDir(agentDir, "bg-h1");
			let buf = "";
			sock.setEncoding("utf8");
			sock.once("connect", () => sock.write(encodeBgFrame({ kind: "auth", token })));
			sock.on("data", (chunk: string) => {
				buf += chunk;
				for (const line of buf.split("\n")) {
					const f = decodeBgServerFrame(line);
					if (f?.kind === "hello") sock.write(encodeBgFrame({ kind: "stop", force: false }));
					if (f?.kind === "error") {
						sock.destroy();
						resolve(f.message);
					}
				}
			});
		});
		expect(stopErr).toContain("stop hook boom");

		// Failed listen (path too long / invalid) must release the acquired session lock
		const badSessionFile = join(root, "s2.jsonl");
		writeFileSync(badSessionFile, "{}\n", "utf8");
		const failingDaemon = new BgDaemonServer({
			agentDir,
			id: "bg-h2",
			sessionId: "s2",
			sessionFile: badSessionFile,
			cwd: root,
			version: "1.0.0",
		});
		(failingDaemon.meta as { socketPath: string }).socketPath = join(
			dirname(failingDaemon.meta.socketPath),
			`${"x".repeat(150)}.sock`,
		);
		await expect(failingDaemon.start()).rejects.toThrow();
		expect(readSessionLock(badSessionFile)).toBeUndefined();
	});

	it("F1-1: stop and kill clean the socket and the session lock before the process signal is scheduled", async () => {
		for (const [force, signal] of [
			[false, "SIGTERM"],
			[true, "SIGKILL"],
		] as const) {
			const id = `bg-k${signal}`;
			const file = join(root, `${id}.jsonl`);
			writeFileSync(file, '{"type":"session","id":"s1"}\n', "utf8");
			let daemon: BgDaemonServer | undefined;
			const signalled = new Promise<{ signal: NodeJS.Signals; lockExists: boolean; socketExists: boolean }>(
				(resolve) => {
					daemon = new BgDaemonServer({
						agentDir,
						id,
						sessionId: "s1",
						sessionFile: file,
						cwd: root,
						version: "1.0.0",
						onStopRequested: createBgStopHook(
							() => daemon,
							(sig) =>
								resolve({
									signal: sig,
									lockExists: existsSync(`${file}.lock`),
									socketExists: existsSync(socketPath),
								}),
						),
					});
				},
			);
			if (!daemon) throw new Error("daemon not created");
			activeDaemons.push(daemon);
			const socketPath = (await daemon.start()).socketPath;
			expect(existsSync(`${file}.lock`)).toBe(true);
			expect((await stopBgSession({ agentDir, target: id, force })).ok).toBe(true);
			expect(await signalled).toEqual({ signal, lockExists: false, socketExists: false });
		}
	});

	it("F1-1: the process signal still comes when the daemon's cleanup never finishes (bounded wait)", async () => {
		vi.useFakeTimers();
		try {
			const stuck = { stop: () => new Promise<void>(() => {}) };
			const signals: string[] = [];
			const done = createBgStopHook(
				() => stuck,
				(sig) => signals.push(sig),
				30,
			)(true);
			await vi.advanceTimersByTimeAsync(29);
			expect(signals).toEqual([]);
			await vi.advanceTimersByTimeAsync(1);
			await done;
			await vi.runOnlyPendingTimersAsync();
			expect(signals).toEqual(["SIGKILL"]);
		} finally {
			vi.useRealTimers();
		}
	});

	it("U01-RA-006: store rejects symlink meta.json, loose/empty token files, and incomplete meta.json", () => {
		const { paths } = initBgSessionDir(agentDir, "bg-s1");

		// Symlink meta.json must be refused
		const outside = join(root, "outside.json");
		symlinkSync(outside, paths.metaPath);
		expect(() =>
			writeBgMeta(agentDir, {
				id: "bg-s1",
				sessionId: "s1",
				sessionFile,
				pid: process.pid,
				version: "1.0.0",
				cwd: root,
				socketPath: paths.socketPath,
				logPath: paths.logPath,
				startedAt: Date.now(),
				status: "running",
			}),
		).toThrow(/symlink/i);
		rmSync(paths.metaPath, { force: true });

		// Incomplete meta.json must return undefined instead of unsafe partial cast
		writeFileSync(paths.metaPath, JSON.stringify({ id: "bg-s1", sessionId: "s1", pid: 123 }), {
			encoding: "utf8",
			mode: 0o600,
		});
		expect(readBgMeta(agentDir, "bg-s1")).toBeUndefined();

		// Empty token file must be rejected
		writeFileSync(paths.tokenPath, "   \n", { encoding: "utf8", mode: 0o600 });
		expect(() => initBgSessionDir(agentDir, "bg-s1")).toThrow(/empty/i);

		// World-readable token file must be rejected on POSIX
		if (process.platform !== "win32") {
			writeFileSync(paths.tokenPath, "deadbeef\n", { encoding: "utf8", mode: 0o644 });
			chmodSync(paths.tokenPath, 0o644);
			expect(() => initBgSessionDir(agentDir, "bg-s1")).toThrow(/permissions/i);
		}
	});

	it("U01-RA-007: client enforces lines<=0, rejects symlink logs, honors pre-aborted signal, times out wedged stop, and parses logs -n before target", async () => {
		const { paths } = initBgSessionDir(agentDir, "bg-c1");
		writeFileSync(paths.logPath, "line1\nline2\nline3\n", { encoding: "utf8", mode: 0o600 });
		writeBgMeta(agentDir, {
			id: "bg-c1",
			sessionId: "s1",
			sessionFile,
			pid: 999_999,
			version: "1.0.0",
			cwd: root,
			socketPath: paths.socketPath,
			logPath: paths.logPath,
			startedAt: Date.now(),
			status: "stopped",
		});

		// lines <= 0 returns empty string instead of entire log
		const zeroRes = await readBgLogs({ agentDir, target: "bg-c1", lines: 0 });
		expect(zeroRes).toEqual({ ok: true, text: "" });

		// CLI `logs -n 2 bg-c1` must not treat "2" as target
		const out: string[] = [];
		const code = await runBgCliCommand("logs", ["-n", "2", "bg-c1"], {
			agentDir,
			stdout: (s) => out.push(s),
		});
		expect(code).toBe(0);
		expect(out.join("\n")).toContain("line3");

		// Pre-aborted signal on attachBgSession resolves immediately without connecting
		const preAborted = new AbortController();
		preAborted.abort();
		const attachRes = await attachBgSession({ agentDir, target: "bg-c1", signal: preAborted.signal });
		expect(attachRes).toEqual({ kind: "detached" });

		// Symlink logPath must be rejected
		const secret = join(root, "secret.txt");
		writeFileSync(secret, "top-secret", "utf8");
		rmSync(paths.logPath, { force: true });
		symlinkSync(secret, paths.logPath);
		const symRes = await readBgLogs({ agentDir, target: "bg-c1" });
		expect(symRes.ok).toBe(false);

		// Wedged daemon that never replies to "stop" must time out instead of hanging forever
		const { paths: wedgedPaths, token: wedgedToken } = initBgSessionDir(agentDir, "bg-wedged");
		const wedgedServer = net.createServer((socket) => {
			socket.setEncoding("utf8");
			socket.on("data", (data: string) => {
				if (data.includes(`"token":"${wedgedToken}"`)) {
					socket.write(
						encodeBgFrame({
							kind: "hello",
							id: "bg-wedged",
							pid: 999_999,
							status: "running",
							attached: false,
						}),
					);
				}
				// Intentionally ignore "stop" frames to simulate a wedged daemon.
			});
		});
		await new Promise<void>((resolve) => wedgedServer.listen(wedgedPaths.socketPath, () => resolve()));
		try {
			writeBgMeta(agentDir, {
				id: "bg-wedged",
				sessionId: "sw",
				sessionFile: join(root, "sw.jsonl"),
				pid: 999_999,
				version: "1.0.0",
				cwd: root,
				socketPath: wedgedPaths.socketPath,
				logPath: wedgedPaths.logPath,
				startedAt: Date.now(),
				status: "running",
			});
			const stopRes = await stopBgSession({ agentDir, target: "bg-wedged", timeoutMs: 120 });
			expect(stopRes.ok).toBe(true);
		} finally {
			await new Promise<void>((resolve) => wedgedServer.close(() => resolve()));
		}
	});

	it("property: protocol encodeBgFrame/decodeBgClientFrame/decodeBgServerFrame roundtrip and never throw on arbitrary strings", () => {
		const clientFrameArb: fc.Arbitrary<BgClientFrame> = fc.oneof(
			fc.record({ kind: fc.constant("auth" as const), token: fc.string() }),
			fc.constant({ kind: "attach" as const }),
			fc.constant({ kind: "detach" as const }),
			fc.record({ kind: fc.constant("input" as const), data: fc.string() }),
			fc.record({
				kind: fc.constant("resize" as const),
				cols: fc.integer({ min: 1, max: 500 }),
				rows: fc.integer({ min: 1, max: 200 }),
			}),
			fc.constant({ kind: "logs_subscribe" as const }),
			fc.record({ kind: fc.constant("stop" as const), force: fc.boolean() }),
			fc.constant({ kind: "status" as const }),
		);
		const statusArb = fc.constantFrom("running" as const, "stopped" as const, "exited" as const);
		const serverFrameArb: fc.Arbitrary<BgServerFrame> = fc.oneof(
			fc.record({
				kind: fc.constant("hello" as const),
				id: fc.string(),
				pid: fc.integer({ min: 1, max: 100000 }),
				status: statusArb,
				attached: fc.boolean(),
			}),
			fc.record({ kind: fc.constant("attached" as const), id: fc.string(), backlog: fc.string() }),
			fc.record({ kind: fc.constant("attach_rejected" as const), reason: fc.string() }),
			fc.record({ kind: fc.constant("output" as const), data: fc.string() }),
			fc.record({ kind: fc.constant("stopped" as const), reason: fc.string() }),
			fc.record({ kind: fc.constant("error" as const), message: fc.string() }),
		);

		fc.assert(
			fc.property(clientFrameArb, (frame) => {
				expect(decodeBgClientFrame(encodeBgFrame(frame))).toEqual(frame);
			}),
			{ numRuns: 50 },
		);
		fc.assert(
			fc.property(serverFrameArb, (frame) => {
				expect(decodeBgServerFrame(encodeBgFrame(frame))).toEqual(frame);
			}),
			{ numRuns: 50 },
		);
		fc.assert(
			fc.property(fc.string(), (raw) => {
				expect(() => decodeBgClientFrame(raw)).not.toThrow();
				expect(() => decodeBgServerFrame(raw)).not.toThrow();
			}),
			{ numRuns: 100 },
		);
	});

	// L3-01
	it("preserves foreign foreground locks on release and acquire while reclaiming dead bg locks", () => {
		const lockPath = `${sessionFile}.lock`;
		const foregroundPayload = JSON.stringify({
			pid: process.ppid,
			started: null,
			sessionId: "fg-session",
		});
		writeFileSync(lockPath, `${foregroundPayload}\n`, { encoding: "utf8", mode: 0o600 });

		// releaseSessionLock with our pid must not remove another process's foreground lock.
		releaseSessionLock(sessionFile, process.pid);
		expect(existsSync(lockPath)).toBe(true);
		expect(readFileSync(lockPath, "utf8")).toContain(String(process.ppid));

		// acquireSessionLock over a live foreground lock must throw SessionLockError and keep the file.
		expect(() =>
			acquireSessionLock(sessionFile, {
				pid: process.pid,
				bgId: "bg-new",
				socketPath: join(agentDir, "bg-new", "control.sock"),
				sessionFile,
				acquiredAt: Date.now(),
			}),
		).toThrow(SessionLockError);
		expect(existsSync(lockPath)).toBe(true);
		expect(readFileSync(lockPath, "utf8")).toContain(String(process.ppid));

		// A dead background lock is still reclaimed.
		writeFileSync(
			lockPath,
			`${JSON.stringify({
				pid: 2_000_000_000,
				bgId: "bg-dead",
				socketPath: join(agentDir, "bg-dead", "control.sock"),
				sessionFile,
				acquiredAt: Date.now(),
			})}\n`,
			{ encoding: "utf8", mode: 0o600 },
		);
		const acquired = acquireSessionLock(sessionFile, {
			pid: process.pid,
			bgId: "bg-reclaimed",
			socketPath: join(agentDir, "bg-reclaimed", "control.sock"),
			sessionFile,
			acquiredAt: Date.now(),
		});
		expect(acquired).toEqual({ kind: "acquired", lockPath });
		expect(readSessionLock(sessionFile)?.bgId).toBe("bg-reclaimed");
	});
});
