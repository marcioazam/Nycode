// Replaces the pre-migration harness: extensions/bash-timeout/index.test.ts (K8): the 600 s default, the 1800 s cap, the timeout
// hint and the background mode, now inside the core bash tool (src/core/tools/shell/bash-timeout.ts, called by bash.ts).
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { resolveNycodeSettings } from "../../../../src/core/settings/settings-nycode.ts";
import {
	type BashOperations,
	createBashTool,
	createBashToolDefinition,
} from "../../../../src/core/tools/shell/bash.ts";
import {
	applyBashTimeout,
	BACKGROUND_MIN_TIMEOUT_S,
	DEFAULT_TIMEOUT_S,
	decideTimeout,
	keepsRunningOnTimeout,
	MAX_TIMEOUT_S,
	NOT_MOVED_TO_BACKGROUND,
	withTimeoutHint,
	wrapForBackground,
} from "../../../../src/core/tools/shell/bash-timeout.ts";
import { createPowerShellToolDefinition } from "../../../../src/core/tools/shell/powershell.ts";
import { backgroundShellAdopt } from "../../../../src/extensions/_shared/seams/background-shell.ts";

describe("decideTimeout", () => {
	it.each([undefined, 0, -5, Number.NaN, Number.POSITIVE_INFINITY])("%s becomes the default", (v) => {
		expect(decideTimeout(v)).toBe(DEFAULT_TIMEOUT_S);
	});

	it("passes a timeout within the cap", () => {
		expect(decideTimeout(5)).toBe(5);
		expect(decideTimeout(MAX_TIMEOUT_S)).toBe(MAX_TIMEOUT_S);
	});

	it("caps a timeout above the cap (the command runs; refusing dropped the whole call)", () => {
		expect(decideTimeout(MAX_TIMEOUT_S + 1)).toBe(MAX_TIMEOUT_S);
		expect(decideTimeout(9000)).toBe(MAX_TIMEOUT_S);
	});
});

/** Records the timeout and command the tool hands to the operations; optionally throws a timeout like the shell does. */
function fakeTool(opts: { backgroundOnTimeout?: boolean; throwTimeout?: number } = {}) {
	const seen: { command?: string; timeout?: number | undefined } = {};
	const operations: BashOperations = {
		exec: async (command, _cwd, { timeout }) => {
			seen.command = command;
			seen.timeout = timeout;
			if (opts.throwTimeout !== undefined) throw new Error(`timeout:${opts.throwTimeout}`);
			return { exitCode: 0 };
		},
	};
	const tool = createBashTool(tmpdir(), {
		...(opts.backgroundOnTimeout === undefined ? {} : { backgroundOnTimeout: opts.backgroundOnTimeout }),
		operations,
	});
	return { tool, seen };
}

describe("bash tool timeout policy", () => {
	it("gives a call without timeout the default", async () => {
		const { tool, seen } = fakeTool();
		await tool.execute("c1", { command: "ls" });
		expect(seen).toEqual({ command: "ls", timeout: DEFAULT_TIMEOUT_S });
	});

	it("runs a call above the cap with the cap", async () => {
		const { tool, seen } = fakeTool();
		await tool.execute("c2", { command: "sleep 9000", timeout: 9000 });
		expect(seen.timeout).toBe(MAX_TIMEOUT_S);
	});

	it("keeps the hint out of the timeout error message (it is its own block, see withTimeoutHint)", async () => {
		const { tool } = fakeTool({ throwTimeout: 1800 });
		const error = await tool.execute("c3", { command: "x" }).then(
			() => undefined,
			(err: unknown) => err,
		);
		const text = (error as Error).message;
		expect(text).toMatch(/Command timed out after 1800 seconds/);
		expect(text).not.toContain("[bash-timeout]");
	});

	it("leaves a normal result without the hint", async () => {
		const { tool } = fakeTool();
		const result = await tool.execute("c4", { command: "ls" });
		expect(JSON.stringify(result.content)).not.toContain("[bash-timeout]");
	});
});

describe("withTimeoutHint", () => {
	const timedOut = [{ type: "text" as const, text: "out\n\nCommand timed out after 5 seconds" }];
	/** The hint block appended to a bash timeout, after checking it is the last, separate text block. */
	const hintOf = (canBackground: boolean): string => {
		const out = withTimeoutHint("bash", true, timedOut, () => canBackground);
		expect(out).toHaveLength(2);
		expect(out[0]).toBe(timedOut[0]);
		const hint = out[1] as { type: string; text: string };
		expect(hint.type).toBe("text");
		return hint.text;
	};

	it("appends the nohup hint as its own last text block where no background run can start", () => {
		const text = hintOf(false);
		expect(text).toMatch(new RegExp(`${MAX_TIMEOUT_S} s`));
		expect(text).toMatch(/nohup/);
		expect(text).toMatch(/while kill -0 \S+ 2>\/dev\/null; do sleep \d+; done/);
		expect(text).not.toMatch(/\bpoll\b/);
	});

	// The main session refuses the `while kill -0` loop (bash-main-guard), so there the hint names the background run.
	it("points to run_in_background, with no waiting loop, where a background run can start", () => {
		const text = hintOf(true);
		expect(text).toMatch(/run_in_background: true/);
		expect(text).toMatch(/notified when it finishes/);
		expect(text).not.toMatch(/nohup|kill -0|while /);
	});

	it.each([
		["another tool", "read", true, timedOut],
		["a non-error result", "bash", false, timedOut],
		["another bash error", "bash", true, [{ type: "text" as const, text: "exit 1" }]],
	])("leaves %s untouched without asking whether a background run can start", (_n, tool, isError, content) => {
		const canBackground = vi.fn(() => true);
		expect(withTimeoutHint(tool, isError, content, canBackground)).toBe(content);
		expect(canBackground).not.toHaveBeenCalled();
	});

	// The cause of a failed adoption (a full run registry) would refuse a run_in_background retry the same way, and the
	// main session refuses the nohup recipe's wait: the message already says why.
	it("adds no hint when the command could not move to the background", () => {
		const content = [
			{
				type: "text" as const,
				text: `Command timed out after 120 seconds. ${NOT_MOVED_TO_BACKGROUND}: limite de 8 runs vivos atingido`,
			},
		];
		const canBackground = vi.fn(() => true);
		expect(withTimeoutHint("bash", true, content, canBackground)).toBe(content);
		expect(canBackground).not.toHaveBeenCalled();
	});

	it("finds the timeout in any text block of the result", () => {
		const content = [
			{ type: "text" as const, text: "partial output" },
			{ type: "text" as const, text: "Command timed out after 5 seconds" },
		];
		const out = withTimeoutHint("bash", true, content, () => false);
		expect(out).toHaveLength(3);
		expect((out[2] as { text: string }).text).toMatch(/^\[bash-timeout\] Timeouts are capped/);
	});
});

describe("keepsRunningOnTimeout", () => {
	it("keeps a command running from a timeout of 120 s up", () => {
		expect(BACKGROUND_MIN_TIMEOUT_S).toBe(120);
		expect(keepsRunningOnTimeout("make", BACKGROUND_MIN_TIMEOUT_S)).toBe(true);
		expect(keepsRunningOnTimeout("make", MAX_TIMEOUT_S)).toBe(true);
	});

	// `&&` and `&>` are no background list, and only a leading `sleep` is a plain wait.
	it.each([
		["a chained build", "make && make test"],
		["a redirect of both streams", "make &>build.log"],
		["a build with a short pause after it", "make && sleep 5"],
	])("keeps %s running", (_n, command) => {
		expect(keepsRunningOnTimeout(command, DEFAULT_TIMEOUT_S)).toBe(true);
	});

	it.each([
		["a probe just under the threshold", "make", BACKGROUND_MIN_TIMEOUT_S - 1],
		["a 60 s probe", "npm run dev", 60],
		["an empty command", "  ", DEFAULT_TIMEOUT_S],
		["a command already in the background", "srv &", DEFAULT_TIMEOUT_S],
		["a command already in the background, with blanks after the &", "srv & ", DEFAULT_TIMEOUT_S],
		["a plain wait", "sleep 300; echo done", DEFAULT_TIMEOUT_S],
		["a plain wait after leading blanks", "  sleep 300; echo done", DEFAULT_TIMEOUT_S],
	])("stops %s at its timeout", (_n, command, seconds) => {
		expect(keepsRunningOnTimeout(command, seconds)).toBe(false);
	});
});

describe("background mode", () => {
	const bgDir = mkdtempSync(join(tmpdir(), "nycodebg-test-"));
	afterAll(() => rmSync(bgDir, { recursive: true }));
	const wrap = (cmd: string, secs: number, id: string) => wrapForBackground(cmd, secs, id, bgDir);
	const sh = (shell: string, script: string) => spawnSync(shell, ["-c", script], { encoding: "utf8", timeout: 20000 });
	const shells = ["sh", "dash", "bash"].filter((s) => spawnSync("sh", ["-c", `command -v ${s}`]).status === 0);

	describe.each(shells)("shell %s", (shell) => {
		it("keeps output and exit code of a fast command (0 and 3)", () => {
			for (const code of [0, 3]) {
				const cmd = `echo out; echo err >&2; exit ${code}`;
				const plain = sh(shell, cmd);
				const wrapped = sh(shell, wrap(cmd, 5, `fast${code}`));
				expect(wrapped.status).toBe(code);
				expect(wrapped.status).toBe(plain.status);
				expect(wrapped.stdout).toBe("out\nerr\n");
				expect(wrapped.stderr).toBe("");
			}
		});

		it("handles heredocs and quotes", () => {
			const cmd = `cat <<'EOF'\n$HOME "dq" 'sq'\nEOF\necho "a b" 'c d'`;
			const r = sh(shell, wrap(cmd, 5, "quotes"));
			expect(r.stdout).toBe(`$HOME "dq" 'sq'\na b c d\n`);
			expect(r.status).toBe(0);
		});

		it("leaves a command that exceeds its time running and reports pid and log", () => {
			const end = join(bgDir, `end-${shell}`); // the command goes on until the test writes it
			const t0 = Date.now();
			const r = sh(
				shell,
				wrap(`echo start; until [ -e ${end} ]; do sleep 0.1; done; echo done; exit 3`, 1, `slow-${shell}`),
			);
			expect(r.status).toBe(0);
			expect(Date.now() - t0).toBeGreaterThanOrEqual(900);
			const m = /pid (\d+), log ([^)]+)\)/.exec(r.stdout);
			expect(m, r.stdout).not.toBeNull();
			if (!m) return;
			expect(r.stdout).toMatch(/start/);
			expect(r.stdout).toMatch(/Still running after 1 s/);
			const pid = Number(m[1]);
			try {
				process.kill(pid, 0); // still alive after the shell exited
				writeFileSync(end, "");
				// the suggested wait polls, with no long fixed sleep, and returns when the job ends
				const w = /To wait for it, use: (.+?) \(returns/.exec(r.stdout);
				expect(w?.[1], r.stdout).toBe(`while kill -0 ${pid} 2>/dev/null; do sleep 2; done`);
				expect(sh(shell, w?.[1] ?? "").status).toBe(0);
				expect(readFileSync(m[2] ?? "", "utf8")).toMatch(/start\ndone\n/);
				const status = /its exit code is in (\S+)\. /.exec(r.stdout)?.[1] ?? "";
				expect(readFileSync(status, "utf8")).toBe("3\n"); // the shell that ran it is long gone
			} finally {
				try {
					process.kill(pid);
				} catch {}
			}
		});

		// A shell starts a background command with SIGINT ignored; dash has no way to undo that.
		it.runIf(shell === "bash")("lets SIGINT end what it runs, as in the foreground", () => {
			const cmd = "timeout -s INT 1 sleep 15";
			expect(sh(shell, cmd).status).toBe(124);
			expect(sh(shell, wrap(cmd, 5, "int")).status).toBe(124);
		});

		it("says how to stop the command with everything it started", async () => {
			const r = sh(shell, wrap("timeout 30 sleep 29; echo after", 1, `stop-${shell}`));
			const stop = /To stop it: (kill [\d ]+)$/m.exec(r.stdout)?.[1] ?? "";
			const pids = stop.split(" ").slice(1).map(Number);
			const alive = (pid: number) => {
				try {
					return process.kill(pid, 0);
				} catch {
					return false;
				}
			};
			try {
				expect(pids.length, r.stdout).toBe(3); // the subshell, `timeout` (its own process group) and `sleep`
				expect(pids.every(alive)).toBe(true);
				sh(shell, stop); // its status may be 1: `timeout` takes `sleep` down before the shell gets to its pid
				await vi.waitFor(() => expect(pids.filter(alive)).toEqual([]), { timeout: 3000 });
			} finally {
				for (const pid of pids.filter(alive)) process.kill(pid);
			}
		});
	});

	// CWE-377/CWE-59: a predictable shared log directory lets another local user pre-create it or plant symlinks.
	describe("private log directory", () => {
		const run = (script: string, tmp: string) =>
			spawnSync("sh", ["-c", `umask 022; ${script}`], { encoding: "utf8", env: { ...process.env, TMPDIR: tmp } });

		it("is per user and owner-only (0700) under TMPDIR, whatever the umask", () => {
			const tmp = mkdtempSync(join(tmpdir(), "nycodebg-priv-"));
			try {
				const r = run(applyBashTimeout("echo hi", 300, "p1", true).command, tmp);
				expect(r.stdout).toBe("hi\n");
				const dir = join(tmp, `nycode-bg-${process.getuid?.() ?? 0}`);
				expect(existsSync(join(dir, "p1.log"))).toBe(true);
				expect(statSync(dir).mode & 0o777).toBe(0o700);
			} finally {
				rmSync(tmp, { recursive: true });
			}
		});

		it("does not write through a planted symlink", () => {
			const tmp = mkdtempSync(join(tmpdir(), "nycodebg-link-"));
			try {
				const victim = join(tmp, "victim");
				mkdirSync(victim);
				const planted = join(tmp, "planted");
				symlinkSync(victim, planted);
				const r = run(wrapForBackground("echo hi", 5, "p2", planted), tmp);
				expect(r.stdout).toBe("hi\n");
				expect(readdirSync(victim)).toEqual([]);
			} finally {
				rmSync(tmp, { recursive: true });
			}
		});
	});

	it("applyBashTimeout leaves the command alone when background mode is off", () => {
		expect(applyBashTimeout("ls", 300, "c", false)).toEqual({ command: "ls", timeout: 300 });
	});

	it("applyBashTimeout wraps from 120 s, adds 60 s and skips a probe, a trailing & or a leading sleep when on", () => {
		const a = applyBashTimeout("make all", 300, "call:1/x", true);
		expect(a.command).toMatch(/make all/);
		expect(a.command).toMatch(/nycode-bg-\$\(id -u\)"/);
		expect(a.command).toMatch(/\$__nycodebg_d\/call_1_x\.log/);
		expect(a.timeout).toBe(360);
		expect(applyBashTimeout("make", BACKGROUND_MIN_TIMEOUT_S, "c", true).timeout).toBe(BACKGROUND_MIN_TIMEOUT_S + 60);
		expect(applyBashTimeout("make", 60, "c", true)).toEqual({ command: "make", timeout: 60 });
		// A default below the threshold (tools.timeouts.bash) is a probe too.
		expect(applyBashTimeout("make", undefined, "c", true, 60)).toEqual({ command: "make", timeout: 60 });
		expect(applyBashTimeout("srv &", undefined, "c", true).command).toBe("srv &");
		expect(applyBashTimeout("sleep 5; echo", undefined, "c", true).command).toBe("sleep 5; echo");
		expect(applyBashTimeout("  ", undefined, "c", true).command).toBe("  ");
		expect(applyBashTimeout("make", undefined, "c", true).timeout).toBe(DEFAULT_TIMEOUT_S + 60);
	});

	it("applyBashTimeout stops at the timeout under CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1", () => {
		vi.stubEnv("CLAUDE_CODE_DISABLE_BACKGROUND_TASKS", "1");
		expect(applyBashTimeout("make", 300, "c", true)).toEqual({ command: "make", timeout: 300 });
	});

	it("the bash tool without a session context wraps a command whose timeout is 120 s or more", async () => {
		const { tool, seen } = fakeTool({ backgroundOnTimeout: true });
		await tool.execute("c:5", { command: "make", timeout: 300 });
		expect(seen.command).toMatch(/__nycodebg_p/);
		expect(seen.timeout).toBe(360);
		await tool.execute("c:6", { command: "make", timeout: 30 });
		expect(seen).toEqual({ command: "make", timeout: 30 });
	});

	it("reads the flag from the Nycode settings resolver (env NYCODE_BASH_TIMEOUT_BG > settings > on)", () => {
		const flag = (settings: Parameters<typeof resolveNycodeSettings>[0], env: Record<string, string>) =>
			resolveNycodeSettings(settings, env).tools.bash.backgroundOnTimeout;
		expect(flag({}, {})).toBe(true);
		expect(flag({ tools: { bash: { backgroundOnTimeout: false } } }, {})).toBe(false);
		expect(flag({ tools: { bash: { backgroundOnTimeout: false } } }, { NYCODE_BASH_TIMEOUT_BG: "1" })).toBe(true);
		expect(flag({}, { NYCODE_BASH_TIMEOUT_BG: "0" })).toBe(false);
	});
});

/** What the shell tool hands its operations in a session: whether a timeout may move the command to the run registry. */
describe("background on timeout in a session", () => {
	afterEach(() => backgroundShellAdopt.set(undefined));
	const sessionCtx = (hasUI: boolean) =>
		({
			hasUI,
			cwd: tmpdir(),
			sessionManager: { getSessionId: () => "s1", getSessionFile: () => undefined },
		}) as never;
	const adoptIntoRegistry = () => ({ id: "r1", logPath: join(tmpdir(), "r1.log") });
	const recordingOps = (seen: {
		command?: string;
		timeout?: number | undefined;
		adopts?: boolean;
	}): BashOperations => ({
		exec: async (command, _cwd, { timeout, onTimeoutAdopt }) => {
			seen.command = command;
			seen.timeout = timeout;
			seen.adopts = onTimeoutAdopt !== undefined;
			return { exitCode: 0 };
		},
	});
	async function handed(params: { command: string; timeout?: number }, ctx: unknown, on = true) {
		const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
		const tool = createBashToolDefinition(tmpdir(), { backgroundOnTimeout: on, operations: recordingOps(seen) });
		await tool.execute("m1", params, undefined, undefined, ctx as never);
		return seen;
	}

	it("a session with a UI and the run extension adopts a command whose timeout is 120 s or more", async () => {
		backgroundShellAdopt.set(adoptIntoRegistry);
		expect(await handed({ command: "make", timeout: 300 }, sessionCtx(true))).toEqual({
			command: "make",
			timeout: 300,
			adopts: true,
		});
		expect((await handed({ command: "make" }, sessionCtx(true))).adopts).toBe(true);
		expect((await handed({ command: "make", timeout: 120 }, sessionCtx(true))).adopts).toBe(true);
	});

	it.each([
		["a probe timeout (60 s)", { command: "make", timeout: 60 }, true, true],
		["a session without a UI (-p, subagents)", { command: "make", timeout: 300 }, false, true],
		["a session without the run extension", { command: "make", timeout: 300 }, true, false],
		["a command already in the background", { command: "srv &", timeout: 300 }, true, true],
	])("stops %s at its timeout, command untouched", async (_n, params, hasUI, runLoaded) => {
		if (runLoaded) backgroundShellAdopt.set(adoptIntoRegistry);
		expect(await handed(params, sessionCtx(hasUI))).toEqual({ ...params, adopts: false });
	});

	it("stops it when background tasks are off (CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1) or the setting is off", async () => {
		backgroundShellAdopt.set(adoptIntoRegistry);
		expect((await handed({ command: "make", timeout: 300 }, sessionCtx(true), false)).adopts).toBe(false);
		vi.stubEnv("CLAUDE_CODE_DISABLE_BACKGROUND_TASKS", "1");
		expect(await handed({ command: "make", timeout: 300 }, sessionCtx(true))).toEqual({
			command: "make",
			timeout: 300,
			adopts: false,
		});
	});

	// The floor applies to the timeout the call gets, also when it is the configured default (tools.timeouts.bash).
	it("stops a command at a configured default under 120 s instead of adopting it", async () => {
		backgroundShellAdopt.set(adoptIntoRegistry);
		const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
		const tool = createBashToolDefinition(tmpdir(), {
			backgroundOnTimeout: true,
			defaultTimeoutMs: 60_000,
			operations: recordingOps(seen),
		});
		await tool.execute("m1", { command: "make" }, undefined, undefined, sessionCtx(true));
		expect(seen).toEqual({ command: "make", timeout: 60, adopts: false });
	});

	it("without a context (a direct caller) the shell trap keeps the command running instead", async () => {
		const bash = await handed({ command: "make", timeout: 300 }, undefined);
		expect(bash.adopts).toBe(false);
		expect(bash.command).toMatch(/__nycodebg_p/);
		expect(bash.timeout).toBe(360);
	});

	it("powershell, built as the session builds it (no backgroundOnTimeout option), stops at its timeout", async () => {
		backgroundShellAdopt.set(adoptIntoRegistry);
		const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
		const tool = createPowerShellToolDefinition(tmpdir(), { operations: recordingOps(seen) });
		await tool.execute("p1", { command: "Get-Process", timeout: 300 }, undefined, undefined, sessionCtx(true));
		expect(seen).toEqual({ command: "Get-Process", timeout: 300, adopts: false });
	});
});
