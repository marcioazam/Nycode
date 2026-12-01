import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, test } from "vitest";
import { ENV_AGENT_DIR } from "../../../src/config.ts";
import * as ckpt from "../../../src/extensions/git-checkpoint/checkpoints.ts";
import gitCheckpointExtension from "../../../src/extensions/git-checkpoint/index.ts";

const tmp = mkdtempSync(join(tmpdir(), "rewind-tree-hardening-"));
const AGENT = join(tmp, "agent");
process.env[ENV_AGENT_DIR] = AGENT;
mkdirSync(AGENT);
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const choice = (mode: string) =>
	ckpt.RESTORE_CHOICES.find((c: { mode: string }) => c.mode === mode)?.label ??
	assert.fail(`no restore choice ${mode}`);
const YES = "Sim, restaurar os arquivos";
const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" };
let seq = 0;

async function real() {
	const id = ++seq;
	const work = join(tmp, `work-${id}`);
	mkdirSync(work, { recursive: true });
	if (!existsSync(join(work, ".git"))) execFileSync("git", ["init", "-q", "-b", "main"], { cwd: work, env: GIT_ENV });
	const handlers = new Map<string, (...a: any[]) => any>();
	const commands = new Map<string, any>();
	const appended: any[] = [];
	const nycode: any = {
		on: (n: string, h: any) => handlers.set(n, h),
		registerCommand: (n: string, c: any) => commands.set(n, c),
		appendEntry: (type: string, data: any) => appended.push({ type, data }),
		exec: (cmd: string, args: string[], o: any) =>
			new Promise((resolve) => {
				const child = execFile(
					cmd,
					args,
					{ cwd: o?.cwd, env: GIT_ENV, encoding: "utf8", maxBuffer: 1 << 26 },
					(err: any, stdout: string, stderr: string) =>
						resolve({
							code: err ? (typeof err.code === "number" ? err.code : 1) : 0,
							stdout,
							stderr,
							killed: false,
							truncated: false,
						}),
				);
				child.stdin?.end();
			}),
	};
	gitCheckpointExtension(nycode);
	const sessionFile = join(tmp, `sess-${id}.jsonl`);
	const entries: any[] = [];
	let branch: any[] = [];
	const notes: Array<[string, string]> = [];
	const answers: (string | undefined)[] = [];
	const ui = {
		select: async (_title: string, _options: string[]) => answers.shift(),
		notify: (m: string, l: string) => notes.push([m, l]),
		setEditorText: () => {},
	};
	const ctx: any = {
		cwd: work,
		hasUI: true,
		ui,
		hasPendingMessages: () => false,
		sessionManager: {
			getSessionFile: () => sessionFile,
			getEntries: () => entries,
			getBranch: () => branch,
			getLeafId: () => null,
		},
	};
	const fire = (name: string, event: any = {}, c: any = ctx) => handlers.get(name)!(event, c);
	const user = (entryId: string, text = `prompt ${entryId}`) => {
		branch = [...branch, { type: "message", id: entryId, message: { role: "user", content: text } }];
	};
	const run = async (entryId: string, edit?: () => Promise<void> | void, text?: string) => {
		user(entryId, text);
		await fire("agent_start");
		await fire("before_agent_start");
		await fire("turn_start");
		await edit?.();
		await fire("turn_end");
		const last = appended.at(-1);
		if (last) entries.push({ type: "custom", customType: "git-checkpoint", data: last.data });
	};
	const edit = async (name: string, content: string) => {
		const file = join(work, name);
		await fire("tool_call", { toolName: "write", input: { path: file } });
		mkdirSync(join(file, ".."), { recursive: true });
		writeFileSync(file, content);
	};
	const doRewind = async (n: number, mode: string | undefined) => {
		const original = ui.select;
		let first = true;
		ui.select = async (_title: string, options: string[]) => {
			if (first) {
				first = false;
				return options[n];
			}
			return mode;
		};
		ctx.navigateTree = async () => ({ cancelled: false });
		try {
			await commands.get("rewind").handler("", ctx);
		} finally {
			ui.select = original;
		}
	};
	await fire("session_start", { reason: "startup" });
	return {
		work,
		fire,
		run,
		edit,
		user,
		doRewind,
		notes,
		answers,
		appended,
		read: (n: string) => readFileSync(join(work, n), "utf8"),
	};
}

// Regression (S02R0-006): steering/follow-up user messages delivered mid-run (without a new
// agent_start/before_agent_start) must still capture a pre-turn snapshot for /rewind.
test("S02R0-006: follow-up/steering dentro da mesma run gera snapshot e permite /rewind", async () => {
	const s = await real();
	writeFileSync(join(s.work, "a.txt"), "a1");
	writeFileSync(join(s.work, "b.txt"), "b-orig");

	s.user("u1", "prompt inicial");
	await s.fire("before_agent_start");
	await s.fire("agent_start");
	await s.fire("turn_start");
	await s.fire("message_start", { message: { role: "user", content: "prompt inicial" } });
	await s.edit("a.txt", "a2");
	await s.fire("turn_end");
	assert.equal(s.appended.length, 1);

	await s.fire("turn_start");
	await s.fire("message_start", { message: { role: "user", content: "follow-up" } });
	s.user("u2", "follow-up");
	await s.edit("a.txt", "a3");
	await s.edit("b.txt", "b-new");
	await s.fire("turn_end");
	assert.equal(s.appended.length, 2);
	assert.equal(s.appended[1].data.entryId, "u2");

	await s.doRewind(0, choice("code"));
	assert.equal(s.read("a.txt"), "a2");
	assert.equal(s.read("b.txt"), "b-orig");

	await s.doRewind(1, choice("code"));
	assert.equal(s.read("a.txt"), "a1");
	assert.equal(s.read("b.txt"), "b-orig");
});

// Regression (S02R0-006): session_before_fork must restore baselines of files first edited
// after the target checkpoint, matching /rewind and session_before_tree.
test("S02R0-006: session_before_fork restaura baselines de arquivos editados depois do checkpoint", async () => {
	const s = await real();
	writeFileSync(join(s.work, "a.txt"), "a1");
	writeFileSync(join(s.work, "b.txt"), "b-orig");
	await s.run("u1", async () => {
		await s.edit("a.txt", "a2");
	});
	await s.run("u2", async () => {
		await s.edit("b.txt", "b-new");
		await s.edit("a.txt", "a3");
	});
	s.answers.push(YES);
	await s.fire("session_before_fork", { entryId: "u1" });
	assert.equal(s.read("a.txt"), "a1");
	assert.equal(s.read("b.txt"), "b-orig");
	assert.deepEqual(s.notes.at(-1), ["Código restaurado para este ponto", "info"]);

	const e = await real();
	writeFileSync(join(e.work, "b.txt"), "b-orig");
	await e.run("u1");
	await e.run("u2", async () => {
		await e.edit("b.txt", "b-new");
	});
	e.answers.push(YES);
	await e.fire("session_before_fork", { entryId: "u1" });
	assert.equal(e.read("b.txt"), "b-orig");
	assert.deepEqual(e.notes.at(-1), ["Código restaurado para este ponto", "info"]);
});

test("S02R2-11: firstAdditions não confunde nome de arquivo iniciado por \\x01 com cabeçalho de commit", () => {
	const repo = mkdtempSync(join(tmp, "s02r2-11-"));
	const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
	git("init", "-q");
	git("config", "user.email", "test@example.com");
	git("config", "user.name", "Test");
	const fakeShort = "\x01deadbeef baseline";
	const fakeFull = `\x01${"a".repeat(40)} baseline`;
	writeFileSync(join(repo, fakeShort), "1");
	writeFileSync(join(repo, fakeFull), "2");
	writeFileSync(join(repo, "normal.txt"), "3");
	git("add", "--all");
	git("commit", "-q", "-m", "checkpoint");
	const realSha = git("rev-parse", "HEAD").trim();

	const log = git(...ckpt.ADDED_FILES_LOG);
	const map = ckpt.firstAdditions(log, new Set());
	assert.deepEqual(map.get(fakeShort), { sha: realSha, baseline: false });
	assert.deepEqual(map.get(fakeFull), { sha: realSha, baseline: false });
	assert.deepEqual(map.get("normal.txt"), { sha: realSha, baseline: false });
});
