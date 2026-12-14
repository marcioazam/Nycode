// Git-facing extensions: worktree-tools (enter_worktree / exit_worktree, deferred tools loaded by tool_search) and
// commit (/commit commits only the files the session wrote, /conflicts lists conflict blocks).
import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli } from "../../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall } from "../../support/fake-llm.ts";
import { startRpc } from "../../support/rpc.ts";
import { createSandbox, type Sandbox } from "../../support/sandbox.ts";
import { ALLOW_MUTATIONS, notices, scriptBy, toolEnds } from "../helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const LOAD = toolCall("tool_search", { query: "git worktree" });
const ENTERED = /Entered worktree at (\S+) \(branch (\S+)\)\./;
const worktrees = (): string => box.git("worktree", "list", "--porcelain");

/** `-p --mode json` with the deferred worktree tools loaded by tool_search; returns the tool results after the search. */
async function worktreeRun(env?: Record<string, string>) {
	const run = await runCli(box, ["--tools", "+tool_search", "--mode", "json", "-p", "go"], { env });
	expect(run.code, run.stderr).toBe(0);
	return toolEnds(jsonLines(run.stdout)).slice(1);
}

describe("worktree-tools", () => {
	beforeEach(() => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
	});

	test("E2-17 enter_worktree creates a git worktree under .nycode/worktrees; exit_worktree keep leaves it on disk", async () => {
		llm.script(
			LOAD,
			toolCall("enter_worktree", { name: "feat" }),
			toolCall("exit_worktree", { action: "keep" }),
			reply("OK"),
		);
		const [enter, exit] = await worktreeRun();
		const [, dir, branch] = ENTERED.exec(enter?.text ?? "") ?? [];
		expect(dir).toMatch(new RegExp(`^${box.work}/\\.nycode/worktrees/feat-[0-9a-f]+$`));
		expect(branch).toMatch(/^worktree\/feat-[0-9a-f]+$/);
		expect(worktrees()).toContain(`worktree ${dir}\n`);
		expect(worktrees()).toContain(`branch refs/heads/${branch}`);
		expect(existsSync(`${dir}/README.md`)).toBe(true); // a checkout of the repository's commit
		expect(exit?.text).toBe(`Exited worktree and kept ${dir} (branch ${branch}).`);
		expect(worktrees()).toContain(`worktree ${dir}\n`);
	});

	test("E2-18 exit_worktree remove deletes a clean worktree and its branch", async () => {
		llm.script(
			LOAD,
			toolCall("enter_worktree", { name: "gone" }),
			toolCall("exit_worktree", { action: "remove" }),
			reply("OK"),
		);
		const [enter, exit] = await worktreeRun();
		const [, dir, branch] = ENTERED.exec(enter?.text ?? "") ?? [];
		expect(exit?.text).toBe(`Exited and removed worktree ${dir}.`);
		expect(worktrees()).not.toContain(String(dir));
		expect(existsSync(String(dir))).toBe(false);
		expect(box.git("branch", "--list", String(branch))).toBe("");
	});

	test("E2-19 a worktree with changes is not removed without force; force removes it", async () => {
		scriptBy(llm, [
			() => LOAD,
			() => toolCall("enter_worktree", { name: "dirty" }),
			(seen) => toolCall("write", { path: `${ENTERED.exec(seen)?.[1]}/dirty.txt`, content: "work in progress\n" }),
			() => toolCall("exit_worktree", { action: "remove" }),
			() => toolCall("exit_worktree", { action: "remove", force: true }),
			() => reply("OK"),
		]);
		const [enter, write, refused, forced] = await worktreeRun();
		const dir = ENTERED.exec(enter?.text ?? "")?.[1];
		expect(write?.isError).toBe(false);
		expect(refused?.text).toMatch(
			new RegExp(`^Refused removing dirty worktree ${dir} \\(uncommitted changes:\\n\\?\\? dirty.txt`),
		);
		expect(forced?.text).toBe(`Exited and removed worktree ${dir}.`);
		expect(worktrees()).not.toContain(String(dir));
	});

	test("E2-20 a path outside .nycode/worktrees is refused without a UI; exit_worktree with none active says so", async () => {
		llm.script(
			LOAD,
			toolCall("enter_worktree", { name: "x", path: "../elsewhere" }),
			toolCall("exit_worktree", { action: "keep" }),
			reply("OK"),
		);
		const [enter, exit] = await worktreeRun();
		expect(enter?.text).toContain("outside");
		expect(enter?.text).toContain("without interactive confirmation");
		expect(exit?.text).toBe("No active worktree to exit.");
		expect(worktrees()).not.toContain("elsewhere");
		expect(existsSync(`${box.root}/elsewhere`)).toBe(false);
	});

	test("E2-21 outside a git repository the tool says so and creates nothing", async () => {
		box.cleanup();
		box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
		llm.script(LOAD, toolCall("enter_worktree", { name: "x" }), reply("OK"));
		const [enter] = await worktreeRun();
		expect(enter?.text).toBe(`Cannot create worktree: ${box.work} is not inside a git repository.`);
		expect(existsSync(`${box.work}/.nycode`)).toBe(false);
	});

	test("E2-22 NYCODE_DISABLE_WORKTREE_TOOLS=1 keeps both tools out of the session", async () => {
		llm.script(LOAD, toolCall("enter_worktree", { name: "x" }), reply("OK"));
		const [enter] = await worktreeRun({ NYCODE_DISABLE_WORKTREE_TOOLS: "1" });
		expect(enter).toMatchObject({ isError: true, text: "Tool enter_worktree not found" });
		expect(worktrees().match(/^worktree /gm)).toHaveLength(1);
	});
});

describe("commit", () => {
	test("E2-23 /commit commits only the files the session wrote, with the message given; other work stays untouched", async () => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
		const rpc = startRpc(box);
		try {
			llm.script(toolCall("write", { path: "made.txt", content: "by the model\n" }), reply("WROTE"));
			await rpc.prompt("write a file");
			box.write("mine.txt", "written by the user\n"); // not from the session: /commit must leave it alone
			expect(notices(await rpc.prompt("/commit add made.txt"))).toEqual(["Commit com 1 arquivo(s): made.txt"]);
			expect(box.git("log", "--format=%s")).toBe("add made.txt\nfixture\n");
			expect(box.git("show", "--name-only", "--format=", "HEAD").trim()).toBe("made.txt");
			expect(box.git("status", "--porcelain").trim()).toBe("?? mine.txt");
		} finally {
			await rpc.close();
		}
	});

	test("E2-24 /commit with nothing the session changed says so and commits nothing", async () => {
		box = createSandbox({ llm, git: true });
		const rpc = startRpc(box);
		try {
			box.write("mine.txt", "written by the user\n");
			expect(notices(await rpc.prompt("/commit nothing to do"))).toEqual([
				"/commit: nenhum arquivo alterado por esta sessão está pendente",
			]);
			expect(box.git("log", "--format=%s")).toBe("fixture\n");
		} finally {
			await rpc.close();
		}
	});

	test("E2-25 /commit outside a git repository fails with a notice", async () => {
		box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
		const rpc = startRpc(box);
		try {
			llm.script(toolCall("write", { path: "made.txt", content: "x\n" }), reply("WROTE"));
			await rpc.prompt("write a file");
			expect(notices(await rpc.prompt("/commit msg"))).toEqual(["/commit: não é um repositório git"]);
			expect(existsSync(`${box.work}/.git`)).toBe(false);
		} finally {
			await rpc.close();
		}
	});

	test("E2-26 /commit without a message asks for one; dismissing the dialog commits nothing", async () => {
		box = createSandbox({ llm, git: true, settings: ALLOW_MUTATIONS });
		const rpc = startRpc(box);
		try {
			llm.script(toolCall("write", { path: "made.txt", content: "x\n" }), reply("WROTE"));
			await rpc.prompt("write a file");
			const from = rpc.proc.records.length;
			rpc.proc.send({ type: "prompt", message: "/commit", id: "commit-bare" });
			const dialog = await rpc.proc.waitForRecord(
				"the message dialog",
				(r) => r.type === "extension_ui_request" && r.method === "input",
				20_000,
				from,
			);
			expect(dialog).toMatchObject({ title: "Mensagem do commit" });
			rpc.proc.send({ type: "extension_ui_response", id: dialog.id, cancelled: true });
			await rpc.proc.waitForRecord(
				"the response",
				(r) => r.type === "response" && r.id === "commit-bare",
				20_000,
				from,
			);
			expect(notices(rpc.proc.records.slice(from))).toEqual(["Uso: /commit <mensagem>"]);
			expect(box.git("log", "--format=%s")).toBe("fixture\n");
		} finally {
			await rpc.close();
		}
	});

	test("E2-27 /conflicts lists the ours/theirs blocks of a file with merge markers", async () => {
		box = createSandbox({ llm, git: true });
		box.write("clash.txt", "head\n<<<<<<< ours\nmine\n=======\ntheirs\n>>>>>>> other\ntail\n");
		const rpc = startRpc(box);
		try {
			const records = await rpc.prompt("/conflicts clash.txt");
			const text = JSON.stringify(records);
			expect(text).toContain("clash.txt: 1 conflict(s)");
			expect(text).toContain("#1 lines 2-6");
			expect(text).toContain("ours:\\n    mine");
			expect(text).toContain("theirs:\\n    theirs");
		} finally {
			await rpc.close();
		}
	});
});
