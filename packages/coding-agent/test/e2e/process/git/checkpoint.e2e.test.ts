// git-checkpoint: a per-session shadow git repo under <agent dir>/checkpoints keeps the files the session edited, so
// /rewind can put them back. The project's own repository is never touched. Off in -p unless declared.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli, waitFor } from "../../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall } from "../../support/fake-llm.ts";
import { type Rpc, startRpc } from "../../support/rpc.ts";
import { createSandbox, type Sandbox } from "../../support/sandbox.ts";
import { ALLOW_MUTATIONS, notices, type Rec } from "../helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const EDIT = [
	toolCall("read", { path: "a.txt" }),
	toolCall("edit", { path: "a.txt", edits: [{ oldText: "orig", newText: "changed" }] }),
	reply("EDITED"),
];
const SHADOW_ROOT = () => join(box.agentDir, "checkpoints");
const shadowDirs = (): string[] =>
	existsSync(SHADOW_ROOT()) ? readdirSync(SHADOW_ROOT()).map((d) => join(SHADOW_ROOT(), d)) : [];
const shadowGit = (dir: string, ...args: string[]): string =>
	execFileSync("git", [`--git-dir=${dir}`, ...args], { encoding: "utf8" });
const read = (name: string): string => readFileSync(join(box.work, name), "utf8");
const selects = (records: readonly Rec[]) =>
	records.filter((r) => r.type === "extension_ui_request" && r.method === "select");

/** Sends `/rewind` and answers its two questions: the checkpoint (the newest) and the mode (by label prefix). */
async function rewind(rpc: Rpc, modePrefix: string): Promise<string[]> {
	const from = rpc.proc.records.length;
	rpc.proc.send({ type: "prompt", message: "/rewind", id: `rewind-${from}` });
	const wait = (id?: string) =>
		rpc.proc.waitForRecord(
			"a select dialog",
			(r) => r.type === "extension_ui_request" && r.method === "select" && r.id !== id,
			20_000,
			from,
		);
	const which = await wait();
	expect(which.title).toBe("Voltar para:");
	rpc.proc.send({ type: "extension_ui_response", id: which.id, value: (which.options as string[])[0] });
	const mode = await wait(String(which.id));
	const option = (mode.options as string[]).find((o) => o.startsWith(modePrefix));
	expect(option, `no mode starting with "${modePrefix}" in ${JSON.stringify(mode.options)}`).toBeDefined();
	rpc.proc.send({ type: "extension_ui_response", id: mode.id, value: option });
	await rpc.proc.waitForRecord(
		"the rewind response",
		(r) => r.type === "response" && r.id === `rewind-${from}`,
		20_000,
		from,
	);
	return notices(rpc.proc.records.slice(from));
}

describe("git-checkpoint", () => {
	test("E2-28 an edit leaves a checkpoint ref in the shadow repo holding the file as it was; the project repo is untouched", async () => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
		box.write("a.txt", "orig\n");
		const before = box.git("log", "--format=%H%n").trim();
		const rpc = startRpc(box);
		try {
			llm.script(...EDIT);
			await rpc.prompt("edit it");
			expect(read("a.txt")).toBe("changed\n");
			const [dir, ...others] = shadowDirs();
			expect(dir).toBeDefined();
			expect(others).toEqual([]);
			const refs = shadowGit(String(dir), "for-each-ref", "--format=%(refname)", "refs/nycode/checkpoints")
				.trim()
				.split("\n");
			expect(refs.length).toBeGreaterThanOrEqual(1);
			expect(refs[0]).toMatch(/^refs\/nycode\/checkpoints\//);
			expect(shadowGit(String(dir), "show", `${refs[0]}:a.txt`)).toBe("orig\n");
			expect(box.git("log", "--format=%H%n").trim()).toBe(before);
			expect(box.git("for-each-ref", "refs/nycode")).toBe("");
		} finally {
			await rpc.close();
		}
	});

	test("E2-29 /rewind, code only, puts the file back and says so", async () => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
		box.write("a.txt", "orig\n");
		const rpc = startRpc(box);
		try {
			llm.script(...EDIT);
			await rpc.prompt("edit it");
			const notes = await rewind(rpc, "Só o código");
			await waitFor("the file restored", () => read("a.txt") === "orig\n");
			expect(notes.at(-1)).toMatch(/^✓ Voltou para “edit it” · /);
		} finally {
			await rpc.close();
		}
	});

	test("E2-30 /rewind lists nothing before any run; cancelling its list restores nothing", async () => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
		box.write("a.txt", "orig\n");
		const rpc = startRpc(box);
		try {
			expect(notices(await rpc.prompt("/rewind"))).toEqual(["Nenhum checkpoint registrado ainda"]);
			llm.script(...EDIT);
			await rpc.prompt("edit it");
			const from = rpc.proc.records.length;
			rpc.proc.send({ type: "prompt", message: "/rewind", id: "rw" });
			const which = await rpc.proc.waitForRecord(
				"the checkpoint list",
				(r) => r.type === "extension_ui_request" && r.method === "select",
				20_000,
				from,
			);
			expect(which.options as string[]).toHaveLength(1);
			expect((which.options as string[])[0]).toMatch(/^1\. .+ {2}edit it$/);
			rpc.proc.send({ type: "extension_ui_response", id: which.id, cancelled: true }); // dismissing restores nothing
			await rpc.proc.waitForRecord("the response", (r) => r.type === "response" && r.id === "rw", 20_000, from);
			expect(read("a.txt")).toBe("changed\n");
			expect(selects(rpc.proc.records.slice(from))).toHaveLength(1);
		} finally {
			await rpc.close();
		}
	});

	test("E2-31 a project without git still gets a checkpoint, silently, and /rewind restores", async () => {
		box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
		box.write("a.txt", "orig\n");
		const rpc = startRpc(box);
		try {
			llm.script(...EDIT);
			const records = await rpc.prompt("edit it");
			expect(notices(records).filter((n) => /checkpoint|git/i.test(n))).toEqual([]);
			expect(shadowDirs()).toHaveLength(1);
			await rewind(rpc, "Só o código");
			await waitFor("the file restored", () => read("a.txt") === "orig\n");
			expect(existsSync(join(box.work, ".git"))).toBe(false);
		} finally {
			await rpc.close();
		}
	});

	test("E2-32 -p takes no checkpoint by default; fileCheckpointingEnabled=true opts in; NYCODE_DISABLE_FILE_CHECKPOINTING=1 wins", async () => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
		box.write("a.txt", "orig\n");
		llm.script(...EDIT);
		expect((await runCli(box, ["-p", "edit it"])).code).toBe(0);
		expect(read("a.txt")).toBe("changed\n");
		expect(shadowDirs()).toEqual([]);

		box.write("a.txt", "orig\n");
		box.setSettings({ ...ALLOW_MUTATIONS, fileCheckpointingEnabled: true });
		llm.script(...EDIT);
		expect((await runCli(box, ["-p", "edit it"])).code).toBe(0);
		expect(shadowDirs()).toHaveLength(1);

		box.write("a.txt", "orig\n");
		for (const dir of shadowDirs()) execFileSync("rm", ["-r", dir]);
		llm.script(...EDIT);
		expect((await runCli(box, ["-p", "edit it"], { env: { NYCODE_DISABLE_FILE_CHECKPOINTING: "1" } })).code).toBe(0);
		expect(shadowDirs()).toEqual([]);
	});
});
