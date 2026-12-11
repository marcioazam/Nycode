// Background sessions (docs/cli.md): `--bg` starts a detached run; agents, logs, stop, kill, respawn, rm and attach
// manage it. The session holds a stalled provider stream, so it stays alive until the test stops it.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, stall, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { eventually } from "./helpers.ts";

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

async function startBackground(name: string): Promise<string> {
	llm.script(stall("BG-STALLED-TEXT"));
	const run = await runCli(box, ["--bg", "--name", name, "-p", "work in the background"]);
	expect(run.code, run.stderr).toBe(0);
	const id = /Started background session (bg-[0-9a-f]+)/.exec(run.stdout)?.[1];
	if (!id) throw new Error(`no session id in: ${run.stdout}`);
	await llm.waitForRequests(1);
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
});
