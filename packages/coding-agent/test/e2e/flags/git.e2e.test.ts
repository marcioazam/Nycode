// Session-placement flags (docs/cli.md): --worktree/-w, --tmux, --fork-from-snapshot and --from-pr, against real git
// repositories, a private tmux server and a fake `gh` executable on the sandbox PATH (the CLI only runs it as a process).
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect } from "vitest";
import { runCli, waitFor } from "../support/cli.ts";
import { type FakeLlm, reply, systemText, toolCall, toolNames, toolResults, userTexts } from "../support/fake-llm.ts";
import { SAFE_PATH, type Sandbox } from "../support/sandbox.ts";
import { startTui } from "../support/tmux.ts";
import { ready } from "../tui/helpers.ts";
import { ask, gitTest as test } from "./helpers.ts";

const ALLOW_BASH = { permissions: { allow: ["Bash"] } };
/** Tool results the model saw in its `index`th request. */
function resultsOf(llm: FakeLlm, index: number): string[] {
	const turn = llm.turns()[index];
	if (!turn) throw new Error(`the model got no request ${index}`);
	return toolResults(turn);
}
const WORKTREES = ".nycode/worktrees";
/** Keeps any `tmux` the CLI runs on a socket directory inside the sandbox: never the user's own server. */
const tmuxEnv = (box: Sandbox): Record<string, string> => ({ TMUX_TMPDIR: box.root });

describe("--worktree / -w", () => {
	test.for([
		{ name: "-w", args: ["-w", "feat-x"] },
		{ name: "--worktree", args: ["--worktree", "feat-x"] },
		{ name: "--worktree=", args: ["--worktree=feat-x"] },
	])("G3-11 $name feat-x runs in an isolated worktree of the repository", async ({ args }, { llm, box }) => {
		box.setSettings(ALLOW_BASH);
		const command = "pwd; git rev-parse --abbrev-ref HEAD; echo made > made.txt";
		llm.script(toolCall("bash", { command }), reply("WT-DONE"), toolCall("bash", { command: "pwd" }), reply("PLAIN"));
		const run = await runCli(box, [...args, "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const [dir, branch] = (resultsOf(llm, 1)[0] ?? "").split("\n");
		expect(dir).toMatch(new RegExp(`^${box.work}/${WORKTREES}/feat-x-[0-9a-f]+$`));
		expect(branch).toMatch(/^worktree\/feat-x-[0-9a-f]+$/);
		// The file landed in the worktree; the main checkout is untouched and git knows both.
		expect(readFileSync(join(dir ?? "", "made.txt"), "utf8")).toBe("made\n");
		expect(box.git("status", "--porcelain").split("\n").join(" ")).not.toContain("made.txt");
		expect(box.git("worktree", "list")).toContain(`${dir} `);
		expect(box.git("branch", "--show-current").trim()).toBe("main");

		const plain = await runCli(box, ["-p", "go"]);
		expect(plain.code, plain.stderr).toBe(0);
		expect(resultsOf(llm, 3)).toEqual([`${box.work}\n`]);
	});

	test("G3-11 the bare -w names the worktree after a generated id", async ({ llm, box }) => {
		box.setSettings(ALLOW_BASH);
		llm.script(toolCall("bash", { command: "pwd" }), reply("WT-DONE"));
		const run = await runCli(box, ["-w", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		expect(resultsOf(llm, 1)[0]?.trim()).toMatch(new RegExp(`^${box.work}/${WORKTREES}/wt-[0-9a-f-]+$`));
	});

	test("G3-11 outside a git repository -w exits 1 and no model request is made", async ({ llm, box }) => {
		const plain = join(box.root, "plain-dir");
		mkdirSync(plain);
		const run = await runCli(box, ["-w", "-p", "go"], { cwd: plain });
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("Failed to create worktree");
		expect(run.stderr).toContain("is not a git repository");
		const badName = await runCli(box, ["--worktree", "bad/../name", "-p", "go"]);
		expect(badName.code).toBe(1);
		expect(badName.stderr).toContain("Failed to create worktree");
		expect(llm.requests).toHaveLength(0);
	});
});

const tmux = (box: Sandbox, socket: string, ...args: string[]) =>
	spawnSync("tmux", ["-S", socket, "-f", "/dev/null", ...args], { env: box.env(), encoding: "utf8" });

describe("--tmux", () => {
	test("G3-12 with -w, --tmux opens a window named after the worktree, in its directory, running the CLI there", async ({
		box,
	}) => {
		const socket = join(box.root, "t.sock");
		// TMUX makes the CLI's own `tmux new-window` reach the private server the app runs in.
		const tui = startTui(box, { args: ["-w", "tmuxwt", "--tmux"], env: { TMUX: `${socket},1,0` } });
		try {
			// What both windows show, for a timeout: the announcement, an error, or a window that is gone.
			const screens = () =>
				[
					tmux(box, socket, "list-windows", "-t", "main", "-F", "#{window_index} #{window_name} dead=#{pane_dead}")
						.stdout,
					...["main:0", "main:1"].map(
						(t) => `--- ${t}\n${tmux(box, socket, "capture-pane", "-p", "-t", t).stdout}`,
					),
				].join("\n");
			// The new window takes focus, so the announcement is read from the first one. The CLI exits right after it, and
			// tmux (remain-on-exit) writes "Pane is dead" with a linefeed on the last row, scrolling the screen one line: read
			// the history too (-S -), with wrapped lines joined (-J), or the first line of the announcement can be gone.
			const opened = await waitFor(
				"the announcement",
				() => {
					const pane = tmux(box, socket, "capture-pane", "-p", "-J", "-S", "-", "-t", "main:0").stdout;
					return pane.includes("Opened worktree") ? pane : undefined;
				},
				20_000,
				screens,
			);
			expect(opened).toContain(`Opened worktree ${box.work}/${WORKTREES}/tmuxwt-`);
			expect(opened).toContain(' in tmux window "tmuxwt".');
			const listed = await waitFor("a second tmux window", () => {
				const out = tmux(
					box,
					socket,
					"list-windows",
					"-t",
					"main",
					"-F",
					"#{window_name}|#{pane_current_path}",
				).stdout;
				return out.trim().split("\n").length === 2 ? out : undefined;
			});
			const window = listed
				.trim()
				.split("\n")
				.find((line) => line.startsWith("tmuxwt|"));
			expect(window).toMatch(new RegExp(`^tmuxwt\\|${box.work}/${WORKTREES}/tmuxwt-[0-9a-f]+$`));
			// The CLI in the new window is a live TUI whose cwd is the worktree.
			await waitFor("the TUI in the new window", () =>
				ready(tmux(box, socket, "capture-pane", "-p", "-t", "main:tmuxwt").stdout),
			);
			expect(box.git("worktree", "list")).toContain(`${WORKTREES}/tmuxwt-`);
		} finally {
			tui.close();
		}
	});

	test("G3-12 --tmux outside tmux fails with the tmux error; without -w it is ignored", async ({ llm, box }) => {
		const failed = await runCli(box, ["-w", "--tmux", "-p", "go"], { env: tmuxEnv(box) });
		expect(failed.code).toBe(1);
		expect(failed.stderr).toContain("Failed to open tmux window");
		expect(llm.requests).toHaveLength(0);

		const ignored = await ask(box, llm, ["--tmux"], { env: tmuxEnv(box) });
		expect(ignored.run.stdout).toContain("ACK");
		expect(ignored.run.stderr).not.toContain("tmux");
	});
});

/** A seed session plus a hand-made fork manifest over a copy of it; returns the manifest path. */
function writeSnapshot(box: Sandbox, seedFile: string, patch: Record<string, unknown> = {}): string {
	const dir = join(box.root, "snapshot");
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, "session.jsonl"), readFileSync(seedFile));
	const manifest = {
		version: 1,
		sessionFileSnapshotPath: "session.jsonl",
		systemPrompt: "SNAPSHOT-SYSTEM-PROMPT",
		activeTools: ["read"],
		modelProvider: "fake",
		modelId: "m2",
		thinkingLevel: "off",
		prefixCache1h: false,
		...patch,
	};
	const path = join(dir, "manifest.json");
	writeFileSync(path, JSON.stringify(manifest));
	return path;
}

describe("--fork-from-snapshot", () => {
	async function seed(box: Sandbox, llm: FakeLlm): Promise<string> {
		const sessions = box.sessions;
		await ask(box, llm, ["--session-dir", sessions], { prompt: "EARLIER-QUESTION" });
		const file = readdirSync(sessions, { recursive: true, withFileTypes: true }).find((e) =>
			e.name.endsWith(".jsonl"),
		);
		if (!file) throw new Error("the seed run wrote no session");
		return join(file.parentPath, file.name);
	}

	test("G3-13 the child starts from the snapshot's history, system prompt, model and tool set", async ({
		llm,
		box,
	}) => {
		const manifest = writeSnapshot(box, await seed(box, llm));
		const forked = await ask(box, llm, ["--session-dir", box.sessions, "--fork-from-snapshot", manifest], {
			prompt: "NEXT-QUESTION",
		});
		expect(forked.turn.body.model).toBe("m2");
		expect(systemText(forked.turn).startsWith("SNAPSHOT-SYSTEM-PROMPT")).toBe(true);
		expect(userTexts(forked.turn)).toEqual(["EARLIER-QUESTION", "NEXT-QUESTION"]);
		expect(toolNames(forked.turn)).toEqual(["read"]);
	});

	test("G3-13 a missing, malformed, invalid or escaping manifest exits 1 with no model request", async ({
		llm,
		box,
	}) => {
		const good = writeSnapshot(box, await seed(box, llm));
		const dir = join(box.root, "snapshot");
		writeFileSync(join(dir, "broken.json"), "{not json");
		writeFileSync(join(dir, "version.json"), JSON.stringify({ version: 2 }));
		const escaping = writeSnapshot(box, good, { sessionFileSnapshotPath: "../outside.jsonl" });
		const before = llm.requests.length;
		const cases: [string, string][] = [
			[join(dir, "missing.json"), "ENOENT"],
			[join(dir, "broken.json"), "JSON"],
			[join(dir, "version.json"), "Invalid fork snapshot manifest"],
			[escaping, "escapes snapshot directory"],
		];
		for (const [path, message] of cases) {
			const run = await runCli(box, ["--fork-from-snapshot", path, "-p", "x"]);
			expect(run.code, path).toBe(1);
			expect(run.stderr, path).toContain(message);
		}
		const noValue = await runCli(box, ["--fork-from-snapshot"]);
		expect(noValue.code).toBe(1);
		expect(noValue.stderr).toContain("--fork-from-snapshot requires a manifest path");
		expect(llm.requests).toHaveLength(before);
	});
});

const PR_URL = "https://github.com/acme/repo/pull/12";
const PR_BRANCH = "feat/pr-12";

/** A `gh` that answers `pr view [12]` with PR 12 and fails for any other number; logs its arguments. */
function installFakeGh(box: Sandbox): Record<string, string> {
	const bin = join(box.root, "bin");
	mkdirSync(bin, { recursive: true });
	const script = [
		"#!/bin/sh",
		`echo "$@" >> "${box.root}/gh.log"`,
		'if [ "$3" = "12" ] || [ "$3" = "--json" ]; then',
		`  echo '{"number":12,"url":"${PR_URL}","headRefName":"${PR_BRANCH}"}'`,
		"else",
		'  echo "no pull requests found" >&2; exit 1',
		"fi",
		"",
	].join("\n");
	writeFileSync(join(bin, "gh"), script);
	chmodSync(join(bin, "gh"), 0o755);
	return { PATH: `${bin}:${SAFE_PATH}` };
}
const ghCalls = (box: Sandbox): string[] => {
	try {
		return readFileSync(join(box.root, "gh.log"), "utf8").trim().split("\n");
	} catch {
		return [];
	}
};

describe("--from-pr", () => {
	const sessionArgs = (box: Sandbox): string[] => ["--session-dir", box.sessions];
	const seedLinked = (box: Sandbox, llm: FakeLlm) =>
		ask(box, llm, [...sessionArgs(box), "--name", `review ${PR_URL}`], { prompt: "PR-QUESTION" });

	test("G3-14 a PR URL resumes the session whose name links it, with no gh involved", async ({ llm, box }) => {
		await seedLinked(box, llm);
		const resumed = await ask(box, llm, [...sessionArgs(box), "--from-pr", PR_URL], { prompt: "NEXT" });
		expect(userTexts(resumed.turn)).toEqual(["PR-QUESTION", "NEXT"]);
		expect(ghCalls(box)).toEqual([]);
	});

	test.for([
		{ name: "a PR number", args: ["--from-pr", "12"], gh: ["pr view 12 --json number,url,headRefName"] },
		{ name: "--from-pr=12", args: ["--from-pr=12"], gh: ["pr view 12 --json number,url,headRefName"] },
		{ name: "the bare flag (current branch PR)", args: ["--from-pr"], gh: ["pr view --json number,url,headRefName"] },
	])("G3-14 $name resolves through gh and resumes the linked session", async ({ args, gh }, { llm, box }) => {
		const env = installFakeGh(box);
		await seedLinked(box, llm);
		const resumed = await ask(box, llm, [...sessionArgs(box), ...args], { prompt: "NEXT", env });
		expect(userTexts(resumed.turn)).toEqual(["PR-QUESTION", "NEXT"]);
		expect(ghCalls(box)).toEqual(gh);
	});

	test("G3-14 with no linked session it checks out the PR branch and starts a new session", async ({ llm, box }) => {
		const env = installFakeGh(box);
		box.git("branch", PR_BRANCH);
		const started = await ask(box, llm, [...sessionArgs(box), "--from-pr", "12"], { prompt: "FIRST", env });
		expect(started.run.stderr).toContain(
			`No existing session linked to PR ${PR_URL}; checked out branch ${PR_BRANCH}`,
		);
		expect(box.git("branch", "--show-current").trim()).toBe(PR_BRANCH);
		expect(userTexts(started.turn)).toEqual(["FIRST"]);
	});

	test("G3-14 an unknown PR, an invalid reference and a bare flag without gh exit 1 with no model request", async ({
		llm,
		box,
	}) => {
		const env = installFakeGh(box);
		const cases: [string[], Record<string, string> | undefined, string][] = [
			[["--from-pr", "99"], env, "No session linked to PR #99"],
			[["--from-pr", "not-a-pr!"], undefined, 'Invalid PR reference "not-a-pr!"'],
			[["--from-pr"], undefined, "No PR found for current branch"],
		];
		for (const [args, extra, message] of cases) {
			const run = await runCli(box, [...sessionArgs(box), ...args, "-p", "x"], { env: extra });
			expect(run.code, args.join(" ")).toBe(1);
			expect(run.stderr, args.join(" ")).toContain(message);
		}
		expect(llm.requests).toHaveLength(0);
	});
});
