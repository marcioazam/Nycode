// Background sessions (docs/cli.md): `--bg` starts a detached run; agents, logs, stop, kill, respawn, rm and attach
// manage it. The session holds a stalled provider stream, so it stays alive until the test stops it.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, stall, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { eventually, sessionFiles } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, git: true });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const output = (run: { stdout: string; stderr: string }): string => `${run.stdout}${run.stderr}`;

const alive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};

async function startBackground(name: string): Promise<string> {
	const before = llm.requests.length;
	llm.script(stall("BG-STALLED-TEXT"));
	const run = await runCli(box, ["--bg", "--name", name, "-p", "work in the background"]);
	expect(run.code, run.stderr).toBe(0);
	const id = /Started background session (bg-[0-9a-f]+)/.exec(run.stdout)?.[1];
	if (!id) throw new Error(`no session id in: ${run.stdout}`);
	await llm.waitForRequests(before + 1);
	return id;
}

describe("--bg and the session commands", () => {
	test("a background session runs, is listed, is stopped with its transcript kept, respawned and removed", async () => {
		const id = await startBackground("bgone");
		const listed = await eventually("the session in agents --running", async () => {
			const run = await runCli(box, ["agents", "--running"]);
			return run.stdout.includes(id) ? run : undefined;
		});
		expect(listed.stdout).toMatch(new RegExp(`${id}\\trunning\\tpid=\\d+\\tbgone\\t${box.work}`));
		const json = JSON.parse((await runCli(box, ["agents", "--json"])).stdout) as {
			id: string;
			name: string;
			pid: number;
		}[];
		expect(json).toContainEqual(expect.objectContaining({ id, name: "bgone" }));
		expect((await runCli(box, ["logs", "bgone", "-n", "5"])).code).toBe(0);

		const stop = await runCli(box, ["stop", "bgone"]);
		expect(stop.code, stop.stderr).toBe(0);
		expect(stop.stdout).toContain(`Stopped background session ${id}`);
		expect(stop.stdout).toContain("transcript preserved");
		expect((await runCli(box, ["agents", "--running"])).stdout).not.toContain(id);

		const respawn = await runCli(box, ["respawn", "bgone"]);
		expect(respawn.code, respawn.stderr).toBe(0);
		expect(respawn.stdout).toContain("Respawned 1 background session(s).");
		const kill = await runCli(box, ["kill", "bgone"]);
		expect(kill.code, kill.stderr).toBe(0);
		expect(kill.stdout).toContain(`Stopped background session ${id}`);

		const rm = await runCli(box, ["rm", "bgone"]);
		expect(rm.code, rm.stderr).toBe(0);
		expect(rm.stdout).toContain("Removed background session bgone");
		expect((await runCli(box, ["agents", "--json"])).stdout.trim()).toBe("[]");
	});

	test("every command on an unknown session exits 1 and respawn needs a target", async () => {
		for (const command of ["logs", "stop", "kill", "rm", "attach"]) {
			const run = await runCli(box, [command, "nope"]);
			expect(run.code, command).toBe(1);
			expect(output(run), command).toContain('Background session not found: "nope"');
		}
		const respawn = await runCli(box, ["respawn"]);
		expect(respawn.code).toBe(1);
		expect(output(respawn)).toContain("Specify a session id/name or pass --all");
		expect((await runCli(box, ["agents"])).stdout).toContain("No background sessions.");
	});

	// BUG-S: `stop` and `kill` closed the daemon's socket and marked the session stopped, but the process kept running
	// with its provider stream open: main.ts never wired BgDaemonServer's onStopRequested.
	test("I1-8 stop and kill end the background session's process, not only its socket", async () => {
		for (const [name, command] of [
			["bgstop", "stop"],
			["bgkill", "kill"],
		] as const) {
			const id = await startBackground(name);
			const sessions = JSON.parse((await runCli(box, ["agents", "--json"])).stdout) as {
				id: string;
				pid: number;
				sessionFile: string;
				socketPath: string;
			}[];
			const session = sessions.find((s) => s.id === id);
			if (!session) throw new Error(`${id} missing from agents --json`);
			const lock = `${session.sessionFile}.lock`;
			expect(alive(session.pid), name).toBe(true);
			// Both files exist while the session runs, so the checks after the stop cannot pass on a wrong path.
			expect(existsSync(lock), `${name} session lock while running`).toBe(true);
			expect(existsSync(session.socketPath), `${name} control socket while running`).toBe(true);
			expect((await runCli(box, [command, name])).code, name).toBe(0);
			await eventually(`the ${name} process gone`, async () => !alive(session.pid), 10_000);
			// F1-1: the daemon removes its control socket and the session lock before the signal ends it.
			expect(existsSync(lock), `${name} session lock`).toBe(false);
			expect(existsSync(session.socketPath), `${name} control socket`).toBe(false);
		}
	});
});

describe("respawn --all", () => {
	interface Listed {
		id: string;
		name: string;
		pid: number;
		status: string;
		sessionFile: string;
	}
	const listed = async (): Promise<Listed[]> =>
		JSON.parse((await runCli(box, ["agents", "--json"])).stdout) as Listed[];

	test("I1-7 with no background session it restarts none and exits 0; a bare respawn is refused", async () => {
		const run = await runCli(box, ["respawn", "--all"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("Respawned 0 background session(s).");
		expect(await listed()).toEqual([]);
		const bare = await runCli(box, ["respawn"]);
		expect(bare.code).toBe(1);
		expect(output(bare)).toContain("Specify a session id/name or pass --all");
	});

	test("I1-7 it re-launches every session, the live one and the stopped one, on a new pid with the same session", async () => {
		const first = await startBackground("bgfirst");
		const second = await startBackground("bgsecond");
		expect((await runCli(box, ["stop", "bgsecond"])).code).toBe(0);
		const before = new Map((await listed()).map((s) => [s.id, s]));
		expect([...before.keys()].sort()).toEqual([first, second].sort());

		const run = await runCli(box, ["respawn", "--all"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("Respawned 2 background session(s).");
		const after = await listed();
		expect(after.map((s) => s.name).sort()).toEqual(["bgfirst", "bgsecond"]);
		for (const session of after) {
			const old = before.get(session.id);
			expect(session.pid, session.name).not.toBe(old?.pid);
			expect(session.sessionFile, session.name).toBe(old?.sessionFile); // same conversation, same file
		}
		// BUG-T, partly blocked (spec 0013): respawn now starts the daemon of the same id, so no session under a new id
		// appears. A --bg session is a detached print run, and the respawned one gets no prompt: it ends at once, and the
		// session is not left running. What a respawned print run should run is the owner's call; this records today's
		// behavior, and a fix that keeps the session alive makes it fail on purpose.
		const settled = await eventually("both respawned daemons settled", async () => {
			const sessions = await listed();
			return sessions.every((s) => s.status === "exited" && !alive(s.pid)) ? sessions : undefined;
		});
		expect(settled.map((s) => s.id).sort()).toEqual([first, second].sort());
	});
});

describe("purge --all", () => {
	/** A session written by a real run, plus another project's session and two checkpoints (one belongs to a session). */
	async function seed(): Promise<{ real: string; other: string; kept: string; orphan: string }> {
		llm.script(reply("PURGE-SEED"));
		const run = await runCli(box, ["-p", "seed a session"]);
		expect(run.code, run.stderr).toBe(0);
		const [real] = sessionFiles(box);
		if (!real) throw new Error("the seed run wrote no session");
		const other = join(box.agentDir, "sessions", "--other-project--", "other.jsonl");
		mkdirSync(join(box.agentDir, "sessions", "--other-project--"), { recursive: true });
		writeFileSync(other, '{"type":"session","version":3,"id":"other"}\n');
		const kept = join(box.agentDir, "checkpoints", "other");
		const orphan = join(box.agentDir, "checkpoints", "orphan-1");
		for (const dir of [kept, orphan]) {
			mkdirSync(dir, { recursive: true });
			writeFileSync(join(dir, "blob"), "checkpoint data");
		}
		return { real, other, kept, orphan };
	}

	test("I1-6 --dry-run lists what --all would remove and deletes nothing", async () => {
		const files = await seed();
		const run = await runCli(box, ["purge", "--all", "--dry-run"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("Dry run: would remove 4 item(s)");
		for (const target of [files.real, files.other, files.orphan]) expect(run.stdout).toContain(target);
		for (const target of [files.real, files.other, files.kept, files.orphan]) expect(existsSync(target)).toBe(true);
	});

	test("I1-6 --yes removes every project's sessions and every checkpoint, and keeps the rest of the agent dir", async () => {
		const files = await seed();
		const run = await runCli(box, ["purge", "--all", "--yes"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("Purged 4 item(s)");
		for (const target of [files.real, files.other, files.kept, files.orphan]) expect(existsSync(target)).toBe(false);
		expect(existsSync(join(box.agentDir, "models.json"))).toBe(true);
		expect(existsSync(join(box.agentDir, "settings.json"))).toBe(true);
		const again = await runCli(box, ["purge", "--all", "--yes"]);
		expect(again.stdout).toContain("Nothing to purge.");
		expect((await runCli(box, ["purge", "--all", "--dry-run"])).stdout).toContain(
			"Dry run: no matching local files to purge.",
		);
	});

	test("I1-6 without --yes and without a terminal it refuses; a bad combination or option exits 1 and deletes nothing", async () => {
		const files = await seed();
		const refused = await runCli(box, ["purge", "--all"]);
		expect(refused.code).toBe(1);
		expect(output(refused)).toContain("Refusing to purge in non-interactive mode without --yes");
		const withPath = await runCli(box, ["purge", "--all", "somewhere", "--yes"]);
		expect(withPath.code).toBe(1);
		expect(output(withPath)).toContain("--all cannot be combined with a project path");
		const badAge = await runCli(box, ["purge", "--all", "--older-than", "soon", "--yes"]);
		expect(badAge.code).toBe(1);
		expect(output(badAge)).toContain('Invalid --older-than value "soon"');
		const unknown = await runCli(box, ["purge", "--all", "--bogus", "--yes"]);
		expect(unknown.code).toBe(1);
		expect(output(unknown)).toContain("Unknown option for purge: --bogus");
		for (const target of [files.real, files.other, files.kept, files.orphan]) expect(existsSync(target)).toBe(true);
		expect(readdirSync(join(box.agentDir, "checkpoints")).sort()).toEqual(["orphan-1", "other"]);
	});

	test("I1-6 without --all only this project's sessions and the orphan checkpoints go", async () => {
		const files = await seed();
		const run = await runCli(box, ["purge", "--yes"]);
		expect(run.code, run.stderr).toBe(0);
		expect(existsSync(files.real)).toBe(false);
		expect(existsSync(files.orphan)).toBe(false);
		expect(existsSync(files.other)).toBe(true); // another project's session
		expect(existsSync(files.kept)).toBe(true); // its checkpoint still has a session
	});
});
