// `/ps` (extension `processos`): the session's process tree read from /proc, and `/ps kill <pid>` for its descendants.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { waitFor } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall } from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, liveCommands, notices } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;
let rpc: Rpc;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
	rpc = startRpc(box);
});

afterEach(async () => {
	await rpc.close();
	box.cleanup();
	await llm.close();
});

const startSleeper = async (marker: string): Promise<void> => {
	llm.script(toolCall("run", { action: "start", command: `exec sleep ${marker}`, name: "sleeper" }), reply("STARTED"));
	await rpc.prompt("go");
};

describe("/ps", () => {
	test("E2-11 lists the Nycode process and its running job with memory; /ps kill ends the job and only it", async () => {
		await startSleeper("62.1");
		const [listing] = notices(await rpc.prompt("/ps"));
		// A row is `pid  RSS MB[ swap N MB]  command` (process-tree/tree.ts): the swap part shows once the kernel swaps.
		expect(listing).toMatch(/^\s*\d+\s+\d+ MB(?: swap \d+ MB)?\s+nycode$/m);
		expect(listing).toMatch(/total: \d+ processos · \d+ MB residente · \d+ MB em swap$/);
		const jobPid = Number(/^\s*(\d+)\s+\d+ MB(?: swap \d+ MB)?\s+sleep 62\.1$/m.exec(listing ?? "")?.[1]);
		expect(jobPid).toBeGreaterThan(0);

		expect(notices(await rpc.prompt(`/ps kill ${jobPid}`))).toEqual([
			`SIGTERM enviado a 1 processo(s) a partir de ${jobPid}.`,
		]);
		await waitFor("the job's process to be gone", () => liveCommands("sleep\x0062.1").length === 0);
		expect(await rpc.request({ type: "get_state" })).toMatchObject({ success: true }); // Nycode itself kept serving
	});

	test("E2-12 /ps kill refuses a pid outside the session, Nycode itself, a bad pid and an unknown subcommand", async () => {
		await startSleeper("62.2");
		const self = rpc.proc.child.pid;
		expect(notices(await rpc.prompt("/ps kill 1"))).toEqual(["pid 1 não é um processo desta sessão."]);
		expect(notices(await rpc.prompt(`/ps kill ${self}`))).toEqual(["/ps kill não encerra o próprio Nycode."]);
		expect(notices(await rpc.prompt("/ps kill abc"))).toEqual(["uso: /ps kill <pid>"]);
		expect(notices(await rpc.prompt("/ps bogus"))).toEqual(["uso: /ps [kill <pid>]"]);
		expect(liveCommands("sleep\x0062.2")).toHaveLength(1); // none of the refusals touched the job
	});
});
