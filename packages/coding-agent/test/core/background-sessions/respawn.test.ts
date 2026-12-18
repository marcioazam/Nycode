import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { respawnBgSession } from "../../../src/core/background-sessions/client.ts";
import {
	type BgSessionMeta,
	bgSessionPaths,
	isPidAlive,
	readBgMeta,
	writeBgMeta,
} from "../../../src/core/background-sessions/store.ts";

let root: string;
let agentDir: string;
let sessionFile: string;
let children: ReturnType<typeof spawn>[] = [];

function makeMeta(overrides: Partial<BgSessionMeta> = {}): BgSessionMeta {
	const id = overrides.id ?? "bg-rsp1";
	const paths = bgSessionPaths(agentDir, id);
	return {
		id,
		sessionId: "sess-1",
		sessionFile,
		pid: 0,
		version: "1.0.0",
		cwd: root,
		socketPath: paths.socketPath,
		logPath: paths.logPath,
		startedAt: 1,
		status: "stopped",
		...overrides,
	};
}

/** Spawns a live child that traps SIGTERM with `onTerm`, resolving once its handler is installed. */
async function spawnTrapChild(onTerm: string): Promise<number> {
	const code = `process.on("SIGTERM",()=>{${onTerm}});setInterval(()=>{},1000);console.log("ready")`;
	const child = spawn(process.execPath, ["-e", code], { stdio: ["ignore", "pipe", "ignore"] });
	children.push(child);
	await new Promise<void>((resolve) => child.stdout?.once("data", () => resolve()));
	if (!child.pid) throw new Error("child has no pid");
	return child.pid;
}

beforeEach(() => {
	// /tmp, not tmpdir(): the control socket path must fit sun_path (108 bytes on Linux) under a nested TMPDIR.
	root = mkdtempSync(join("/tmp", "nyc-rsp-"));
	agentDir = join(root, "ag");
	mkdirSync(agentDir, { recursive: true });
	sessionFile = join(root, "s1.jsonl");
	writeFileSync(sessionFile, '{"type":"session","id":"sess-1"}\n', "utf8");
	children = [];
	vi.stubEnv("NYCODE_DISABLE_BG_DAEMON", "");
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllEnvs();
	for (const c of children) c.kill("SIGKILL");
	rmSync(root, { recursive: true, force: true });
});

describe("respawnBgSession", () => {
	it("starts the replacement as this id's daemon: NYCODE_BG_* env, --name, worktree cwd", async () => {
		const worktree = { dir: join(root, "wt"), branch: "feat/x", repoRoot: root };
		mkdirSync(worktree.dir);
		writeBgMeta(agentDir, makeMeta({ name: "demo", worktree }));
		const out = join(root, "out.txt");
		const script = join(root, "fake-daemon.sh");
		// Write to a temp name and rename so the test never reads a half-written dump.
		writeFileSync(
			script,
			`#!/bin/sh\n{ printf 'ARG:%s\\n' "$@"; echo "PWD:$(pwd -P)"; env; } > "${out}.tmp"\nmv "${out}.tmp" "${out}"\n`,
		);
		chmodSync(script, 0o755);

		const res = await respawnBgSession({ agentDir, target: "bg-rsp1", command: script, version: "9.9.9" });

		expect(res.ok).toBe(true);
		await vi.waitFor(() => expect(existsSync(out)).toBe(true), { timeout: 5000 });
		const lines = readFileSync(out, "utf8").split("\n");
		expect(lines).toContain("ARG:--bg");
		expect(lines).toContain(`ARG:${sessionFile}`);
		const args = lines.filter((l) => l.startsWith("ARG:")).map((l) => l.slice(4));
		expect(args.slice(args.indexOf("--name"))).toEqual(["--name", "demo"]);
		expect(lines).toContain("NYCODE_BG_DAEMON=1");
		expect(lines).toContain("NYCODE_BG_ID=bg-rsp1");
		expect(lines).toContain(`NYCODE_BG_WORKTREE=${JSON.stringify(worktree)}`);
		expect(lines).toContain(`PWD:${worktree.dir}`);
		if (res.ok) {
			expect(res.respawned[0]?.id).toBe("bg-rsp1");
			expect(res.respawned[0]?.version).toBe("9.9.9");
			expect(readBgMeta(agentDir, "bg-rsp1")?.status).toBe("running");
		}
	});

	it("omits --name and NYCODE_BG_WORKTREE when the session has neither", async () => {
		writeBgMeta(agentDir, makeMeta());
		const out = join(root, "out.txt");
		const script = join(root, "fake-daemon.sh");
		writeFileSync(script, `#!/bin/sh\n{ printf 'ARG:%s\\n' "$@"; env; } > "${out}.tmp"\nmv "${out}.tmp" "${out}"\n`);
		chmodSync(script, 0o755);
		// The caller's own worktree variable (a shell started by a worktree --bg daemon) must not reach this daemon.
		vi.stubEnv("NYCODE_BG_WORKTREE", JSON.stringify({ dir: "/caller/wt", branch: "caller", repoRoot: "/caller" }));

		const res = await respawnBgSession({ agentDir, target: "bg-rsp1", command: script });

		expect(res.ok).toBe(true);
		await vi.waitFor(() => expect(existsSync(out)).toBe(true), { timeout: 5000 });
		const lines = readFileSync(out, "utf8").split("\n");
		expect(lines).not.toContain("ARG:--name");
		expect(lines.some((l) => l.startsWith("NYCODE_BG_WORKTREE="))).toBe(false);
		expect(lines).toContain("NYCODE_BG_ID=bg-rsp1");
	});

	it("waits for the old daemon to exit before starting its replacement", async () => {
		// The old process exits 300 ms after SIGTERM, like a daemon draining before it releases its lock and socket.
		const oldPid = await spawnTrapChild("setTimeout(()=>process.exit(0),300)");
		writeBgMeta(agentDir, makeMeta({ status: "running", pid: oldPid }));
		let oldAliveAtSpawn: boolean | undefined;

		const res = await respawnBgSession({
			agentDir,
			target: "bg-rsp1",
			spawner: async () => {
				oldAliveAtSpawn = isPidAlive(oldPid);
				return { ok: true, pid: process.pid };
			},
		});

		expect(res.ok).toBe(true);
		expect(oldAliveAtSpawn).toBe(false);
	});

	it("fails without spawning when the old daemon ignores the stop for 10 s", async () => {
		const stubborn = await spawnTrapChild("");
		writeBgMeta(agentDir, makeMeta({ status: "running", pid: stubborn }));
		let spawned = false;
		vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });

		const attempt = async (): Promise<Awaited<ReturnType<typeof respawnBgSession>> | undefined> => {
			let result: Awaited<ReturnType<typeof respawnBgSession>> | undefined;
			const pending = respawnBgSession({
				agentDir,
				target: "bg-rsp1",
				spawner: async () => {
					spawned = true;
					return { ok: true, pid: process.pid };
				},
			}).then((r) => {
				result = r;
			});
			// stopBgSession does real socket I/O first; advance the virtual clock in steps until the wait gives up.
			for (let i = 0; i < 40 && !result; i++) {
				await vi.advanceTimersByTimeAsync(1000);
				await new Promise((resolve) => setImmediate(resolve));
			}
			await pending;
			return result;
		};
		const failure = { ok: false, error: `Background session bg-rsp1 did not stop (pid ${stubborn})` };

		expect(await attempt()).toEqual(failure);
		expect(spawned).toBe(false);
		// stopBgSession marked the session stopped; a retry that sees `stopped` would skip the stop and spawn a second writer.
		expect(readBgMeta(agentDir, "bg-rsp1")?.status).toBe("running");
		expect(await attempt()).toEqual(failure);
		expect(spawned).toBe(false);
	});
});
