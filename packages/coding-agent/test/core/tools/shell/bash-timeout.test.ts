// Replaces the pre-migration harness: extensions/bash-timeout/index.test.ts (K8): the 600 s default, the 1800 s cap, the timeout
// hint and the background mode, now inside the core bash tool (src/core/tools/shell/bash-timeout.ts, called by bash.ts).
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
	headlessBashPolicy,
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
			const t0 = Date.now();
			const r = sh(shell, wrap("echo start; sleep 2; echo done", 1, `slow-${shell}`));
			const dt = Date.now() - t0;
			expect(r.status).toBe(0);
			expect(dt >= 900 && dt < 1900, `returned after ${dt} ms`).toBe(true);
			const m = /pid (\d+), log ([^)]+)\)/.exec(r.stdout);
			expect(m, r.stdout).not.toBeNull();
			if (!m) return;
			expect(r.stdout).toMatch(/start/);
			expect(r.stdout).toMatch(/Still running after 1 s/);
			const pid = Number(m[1]);
			try {
				process.kill(pid, 0); // still alive after the shell exited
				// the suggested wait returns when the job ends, with no long fixed sleep
				const w = /To wait for it, use: (.+?) \(returns/.exec(r.stdout);
				expect(w, r.stdout).not.toBeNull();
				if (!w) return;
				const t1 = Date.now();
				expect(sh(shell, w[1] ?? "").status).toBe(0);
				expect(Date.now() - t1).toBeLessThan(4000);
				expect(readFileSync(m[2] ?? "", "utf8")).toMatch(/start\ndone\n/);
			} finally {
				try {
					process.kill(pid);
				} catch {}
			}
		});
	});

	it("applyBashTimeout leaves the command alone when background mode is off", () => {
		expect(applyBashTimeout("ls", 300, "c", false)).toEqual({ command: "ls", timeout: 300 });
	});

	it("applyBashTimeout wraps from 120 s, adds 60 s and skips a probe, a trailing & or a leading sleep when on", () => {
		const a = applyBashTimeout("make all", 300, "call:1/x", true);
		expect(a.command).toMatch(/make all/);
		expect(a.command).toMatch(/nycode-bg\/call_1_x\.log/);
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

describe("headlessBashPolicy (H9, ADR-0053)", () => {
	const top = { hasUI: false, shellKind: "bash", backgroundOnTimeout: true, userTimeoutSet: false } as const;
	beforeEach(() => {
		for (const name of ["CLAUDE_CODE_DISABLE_BACKGROUND_TASKS", "BASH_DEFAULT_TIMEOUT_MS", "BASH_MAX_TIMEOUT_MS"])
			vi.stubEnv(name, undefined);
	});
	afterEach(() => vi.unstubAllEnvs());

	it("top level: 120 s default and 600 s cap through an overlay, the input env untouched", () => {
		const env = { PATH: "/bin" };
		const policy = headlessBashPolicy({ ...top, env });
		expect(policy?.advertise).toBe(true);
		expect(decideTimeout(undefined, policy?.env, DEFAULT_TIMEOUT_S)).toBe(120);
		expect(decideTimeout(5000, policy?.env, DEFAULT_TIMEOUT_S)).toBe(600);
		expect(policy?.env.PATH).toBe("/bin");
		expect(env).toEqual({ PATH: "/bin" });
	});

	it("a valid user BASH_DEFAULT_TIMEOUT_MS or BASH_MAX_TIMEOUT_MS wins and the numbers are no longer advertised", () => {
		const defaultSet = headlessBashPolicy({ ...top, env: { BASH_DEFAULT_TIMEOUT_MS: "200000" } });
		expect(decideTimeout(undefined, defaultSet?.env)).toBe(200);
		expect(decideTimeout(5000, defaultSet?.env)).toBe(600);
		expect(defaultSet?.advertise).toBe(false);
		const maxSet = headlessBashPolicy({ ...top, env: { BASH_MAX_TIMEOUT_MS: "900000" } });
		expect(decideTimeout(undefined, maxSet?.env)).toBe(120);
		expect(decideTimeout(5000, maxSet?.env)).toBe(900);
		expect(maxSet?.advertise).toBe(false);
		// an invalid value is not a user choice
		expect(headlessBashPolicy({ ...top, env: { BASH_DEFAULT_TIMEOUT_MS: "abc" } })?.advertise).toBe(true);
	});

	it.each([
		["a session with a UI", { hasUI: true }, {}],
		["a caller without a context", { hasUI: undefined }, {}],
		["powershell", { shellKind: "powershell" as const }, {}],
		["the setting off", { backgroundOnTimeout: false }, {}],
		["a user tools.timeouts.bash", { userTimeoutSet: true }, {}],
		["background tasks disabled", {}, { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" }],
		["a subagent (depth 1)", {}, { NYCODE_SUBAGENT_DEPTH: "1" }],
		["a fork snapshot child", {}, { NYCODE_FORK_SNAPSHOT: "1" }],
	])("keeps the K8 policy for %s", (_n, input, env) => {
		expect(headlessBashPolicy({ ...top, ...input, env })).toBeUndefined();
	});

	it("depth 0 is top level; the policy reads process.env by default", () => {
		expect(headlessBashPolicy({ ...top, env: { NYCODE_SUBAGENT_DEPTH: "0" } })).toBeDefined();
		vi.stubEnv("NYCODE_SUBAGENT_DEPTH", "2");
		expect(headlessBashPolicy(top)).toBeUndefined();
		vi.unstubAllEnvs();
	});

	it("wraps a command except a pid-poll loop", () => {
		const wraps = headlessBashPolicy({ ...top, env: {} })?.wraps;
		expect(wraps?.("make && make test")).toBe(true);
		expect(wraps?.("while read l; do echo $l; done < f")).toBe(true);
		expect(wraps?.("while kill -0 123 2>/dev/null; do sleep 2; done")).toBe(false);
		expect(wraps?.("  until ! kill -0 123; do sleep 2; done")).toBe(false);
	});
});

/** What the shell tool hands its operations in a session: whether a timeout may move the command to the run registry. */
describe("background on timeout in a session", () => {
	afterEach(() => {
		backgroundShellAdopt.set(undefined);
		vi.unstubAllEnvs();
	});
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
	async function handed(
		params: { command: string; timeout?: number },
		ctx: unknown,
		on = true,
		extra: { defaultTimeoutMs?: number } = {},
	) {
		const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
		const tool = createBashToolDefinition(tmpdir(), {
			backgroundOnTimeout: on,
			operations: recordingOps(seen),
			...extra,
		});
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
		["a subagent session without a UI (depth 1)", { command: "make", timeout: 300 }, false, true],
		["a session without the run extension", { command: "make", timeout: 300 }, true, false],
		["a command already in the background", { command: "srv &", timeout: 300 }, true, true],
	])("stops %s at its timeout, command untouched", async (_n, params, hasUI, runLoaded) => {
		if (runLoaded) backgroundShellAdopt.set(adoptIntoRegistry);
		if (!hasUI) vi.stubEnv("NYCODE_SUBAGENT_DEPTH", "1");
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

	describe("top-level headless (H9, ADR-0053)", () => {
		beforeEach(() => {
			for (const name of ["CLAUDE_CODE_DISABLE_BACKGROUND_TASKS", "BASH_DEFAULT_TIMEOUT_MS", "BASH_MAX_TIMEOUT_MS"])
				vi.stubEnv(name, undefined);
		});

		const nested = async (ctx: unknown, params: { timeout?: number } = { timeout: 300 }) => {
			const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
			const tool = createBashToolDefinition(tmpdir(), { backgroundOnTimeout: true, operations: recordingOps(seen) });
			await tool.execute("m1/1", { command: "make", ...params }, undefined, undefined, ctx as never);
			return seen;
		};

		it("a nested call gets main's 600 s default and 1800 s cap, command untouched", async () => {
			expect(await nested(sessionCtx(false), {})).toEqual({ command: "make", timeout: 600, adopts: false });
			expect((await nested(sessionCtx(false), { timeout: 5000 })).timeout).toBe(1800);
		});

		it("wraps an eligible command, except a pid-poll loop or a nested call", async () => {
			const wrapped = await handed({ command: "make", timeout: 300 }, sessionCtx(false));
			expect(wrapped.command).toMatch(/__nycodebg_p/);
			expect(wrapped.timeout).toBe(360);
			const poll = "while kill -0 123 2>/dev/null; do sleep 2; done";
			expect(await handed({ command: poll, timeout: 300 }, sessionCtx(false))).toEqual({
				command: poll,
				timeout: 300,
				adopts: false,
			});
			expect((await nested(sessionCtx(false))).command).toBe("make");
		});

		it("powershell is not wrapped and keeps the 600/1800 s policy", async () => {
			const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
			const pwsh = createPowerShellToolDefinition(tmpdir(), {
				operations: recordingOps(seen),
			});
			await pwsh.execute("p1", { command: "Get-Process" }, undefined, undefined, sessionCtx(false));
			expect(seen).toEqual({ command: "Get-Process", timeout: 600, adopts: false });
			await pwsh.execute("p2", { command: "Get-Process", timeout: 5000 }, undefined, undefined, sessionCtx(false));
			expect(seen.timeout).toBe(1800);
		});

		// The A/B round measured this configuration: `nycode -p`, setting on, no BASH_* variables, no tools.timeouts.bash.
		it("default configuration is pinned: 120 s default, 600 s cap, shell trap with 60 s slack", async () => {
			expect(await handed({ command: "make" }, sessionCtx(false))).toMatchObject({ timeout: 180 });
			expect((await handed({ command: "make" }, sessionCtx(false))).command).toMatch(/sleep 120;/);
			const capped = await handed({ command: "make", timeout: 5000 }, sessionCtx(false));
			expect(capped.timeout).toBe(660);
			expect(capped.command).toMatch(/sleep 600;/);
			// a timeout under 120 s is a probe: stopped at its timeout
			expect(await handed({ command: "make", timeout: 60 }, sessionCtx(false))).toEqual({
				command: "make",
				timeout: 60,
				adopts: false,
			});
		});

		it("does not change process.env", async () => {
			const before = { ...process.env };
			await handed({ command: "make" }, sessionCtx(false));
			expect({ ...process.env }).toEqual(before);
			expect(process.env.BASH_DEFAULT_TIMEOUT_MS).toBeUndefined();
			expect(process.env.BASH_MAX_TIMEOUT_MS).toBeUndefined();
		});

		it("a subagent (depth 1) keeps 600 s / 1800 s and is not wrapped", async () => {
			vi.stubEnv("NYCODE_SUBAGENT_DEPTH", "1");
			expect(await handed({ command: "make" }, sessionCtx(false))).toEqual({
				command: "make",
				timeout: 600,
				adopts: false,
			});
			expect((await handed({ command: "make", timeout: 5000 }, sessionCtx(false))).timeout).toBe(1800);
		});

		it("a user tools.timeouts.bash (defaultTimeoutMs) wins: 300 s default, 1800 s cap, no wrapping", async () => {
			const extra = { defaultTimeoutMs: 300_000 };
			expect(await handed({ command: "make" }, sessionCtx(false), true, extra)).toEqual({
				command: "make",
				timeout: 300,
				adopts: false,
			});
			expect((await handed({ command: "make", timeout: 5000 }, sessionCtx(false), true, extra)).timeout).toBe(1800);
		});

		it("keeps today's behavior with the setting off, in a UI session and in a subagent", async () => {
			expect(await handed({ command: "make", timeout: 300 }, sessionCtx(false), false)).toEqual({
				command: "make",
				timeout: 300,
				adopts: false,
			});
			expect((await handed({ command: "make", timeout: 300 }, sessionCtx(true))).command).toBe("make");
			vi.stubEnv("NYCODE_SUBAGENT_DEPTH", "1");
			expect((await handed({ command: "make", timeout: 300 }, sessionCtx(false))).command).toBe("make");
		});

		it("CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 still stops the command at its timeout", async () => {
			vi.stubEnv("CLAUDE_CODE_DISABLE_BACKGROUND_TASKS", "1");
			expect((await handed({ command: "make", timeout: 300 }, sessionCtx(false))).command).toBe("make");
		});

		it("user BASH_DEFAULT_TIMEOUT_MS and BASH_MAX_TIMEOUT_MS win over the headless 120/600 s", async () => {
			vi.stubEnv("BASH_DEFAULT_TIMEOUT_MS", "200000");
			vi.stubEnv("BASH_MAX_TIMEOUT_MS", "900000");
			expect((await handed({ command: "make" }, sessionCtx(false))).timeout).toBe(260);
			expect((await handed({ command: "make", timeout: 5000 }, sessionCtx(false))).timeout).toBe(960);
		});
	});

	it("powershell, built as the session builds it (no backgroundOnTimeout option), stops at its timeout", async () => {
		backgroundShellAdopt.set(adoptIntoRegistry);
		const seen: { command?: string; timeout?: number | undefined; adopts?: boolean } = {};
		const tool = createPowerShellToolDefinition(tmpdir(), { operations: recordingOps(seen) });
		await tool.execute("p1", { command: "Get-Process", timeout: 300 }, undefined, undefined, sessionCtx(true));
		expect(seen).toEqual({ command: "Get-Process", timeout: 300, adopts: false });
	});
});
