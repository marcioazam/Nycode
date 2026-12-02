// experimental.runWaitHandoff (docs/audits/engenharia-harness-pesquisa/plano.md, unit A): in the main interactive
// session a `run wait` that times out hands the run over to the finish notice instead of inviting another `run wait`.
// Everywhere else the answer and the record stay as they were. Real shells, a fixed registry clock, 1 s waits.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import { type RunRecord, RunRegistry } from "../../../src/extensions/run/registry.ts";
import { startShell, stopRun } from "../../../src/extensions/run/shell.ts";
import { registerRunTool, summary } from "../../../src/extensions/run/tool.ts";

type RunTool = {
	execute(
		id: string,
		params: { action: "wait"; id: string; timeout_s: number },
		signal: AbortSignal | undefined,
		onUpdate: undefined,
		ctx: { hasUI: boolean; cwd: string },
	): Promise<{ content: Array<{ text: string }> }>;
};

const ENV_KEYS = [
	"NYCODE_RUNS_DIR",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_EXP_RUN_WAIT_HANDOFF",
] as const;
const ON = { experimental: { runWaitHandoff: true } };
/** Today's head line of a wait that timed out. */
const STILL_RUNNING = "ainda rodando após 1s\n";
const HANDED_OVER =
	"ainda rodando após 1s; você será avisado quando terminar (novo turno): não repita run wait nem faça polling.\n";

describe("run wait handoff (experimental.runWaitHandoff)", () => {
	const savedEnv = new Map(ENV_KEYS.map((key) => [key, process.env[key]]));
	let tmp: string;
	let reg: RunRegistry;

	beforeEach(() => {
		tmp = mkdtempSync(join(tmpdir(), "run-wait-handoff-"));
		for (const key of ENV_KEYS) delete process.env[key];
		process.env.NYCODE_RUNS_DIR = join(tmp, "runs");
		reg = new RunRegistry();
		reg.now = () => 1_700_000_000_000; // fixed clock: the summary line is the same at every read
	});

	afterEach(async () => {
		for (const r of reg.liveShells()) stopRun(reg, r, { termMs: 200, killMs: 200 });
		await vi.waitFor(() => expect(reg.liveShells()).toEqual([]), { timeout: 5000 });
		for (const [key, value] of savedEnv) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
		rmSync(tmp, { recursive: true, force: true });
	});

	/** One `run wait` through the registered tool. `env` is set only while the call starts: the tool reads the
	 * environment before its first await, so parallel calls can each see their own. */
	async function wait(
		rec: RunRecord,
		o: {
			settings?: unknown;
			hasUI?: boolean;
			env?: Record<string, string>;
			signal?: AbortSignal;
			timeoutS?: number;
		} = {},
	): Promise<string> {
		let tool: RunTool | undefined;
		const api = {
			getSettings: () => o.settings ?? ON,
			registerTool: (t: RunTool) => {
				tool = t;
			},
		};
		registerRunTool(api as unknown as ExtensionAPI, reg); // the fake carries only what the tool calls
		Object.assign(process.env, o.env);
		const pending = (tool as RunTool | undefined)?.execute(
			"call",
			{ action: "wait", id: rec.id, timeout_s: o.timeoutS ?? 1 },
			o.signal,
			undefined,
			{ hasUI: o.hasUI ?? true, cwd: tmp },
		);
		for (const key of Object.keys(o.env ?? {})) delete process.env[key];
		const result = await pending;
		return result?.content.map((c) => c.text).join("") ?? "";
	}

	it("flag on, main session, wait times out: the run is awaited, the answer says so, and its finish starts a turn", async () => {
		const seen: Array<{ awaited: boolean; waiters: number; stopRequested: boolean | undefined; state: string }> = [];
		reg.onFinish((r) =>
			seen.push({ awaited: r.awaited, waiters: r.waiters, stopRequested: r.stopRequested, state: r.state }),
		);
		const rec = startShell(reg, { command: "until [ -e go ]; do sleep 0.05; done", cwd: tmp });
		expect(rec.awaited).toBe(false);

		const out = await wait(rec);
		expect(rec.state).toBe("running");
		expect(rec.awaited).toBe(true);
		expect(out).toBe(HANDED_OVER + summary(rec, reg.now()));
		expect(out).toContain("· aguardado");
		expect(seen).toEqual([]);

		// The run ends on its own: the finish listener sees exactly what run/index.ts needs to start a turn
		// (awaited, no waiter in flight, not stopped).
		writeFileSync(join(tmp, "go"), "");
		await vi.waitFor(() => expect(seen).toHaveLength(1), { timeout: 5000 });
		expect(seen).toEqual([{ awaited: true, waiters: 0, stopRequested: undefined, state: "done" }]);
	});

	/** Each case waits 1 s on its own still-running shell, all at once: today's text, and the run is not awaited. */
	async function expectUnchanged(cases: Array<Parameters<typeof wait>[1]>): Promise<void> {
		const runs = cases.map(() => startShell(reg, { command: "sleep 30", cwd: tmp }));
		const outs = await Promise.all(runs.map((rec, i) => wait(rec, cases[i])));
		for (const [i, rec] of runs.entries()) {
			expect(outs[i]).toBe(STILL_RUNNING + summary(rec, reg.now()));
			expect(outs[i]).not.toContain("aguardado");
			expect(rec.awaited).toBe(false);
		}
	}

	it("flag off (absent or false), main session: the text is today's and the run is not awaited", async () => {
		await expectUnchanged([{ settings: {} }, { settings: { experimental: { runWaitHandoff: false } } }]);
	});

	it("flag on, headless or subagent: unchanged", async () => {
		await expectUnchanged([
			{ hasUI: false },
			{ env: { NYCODE_SUBAGENT: "1" } },
			{ env: { NYCODE_SUBAGENT_DEPTH: "1" } },
			{ hasUI: false, env: { NYCODE_EXP_RUN_WAIT_HANDOFF: "1" } },
		]);
	});

	it("flag on, main session, the run finishes inside the wait: unchanged, not awaited", async () => {
		const rec = startShell(reg, { command: "echo fim", cwd: tmp });
		const out = await wait(rec, { timeoutS: 20 });
		expect(rec.state).toBe("done");
		expect(out).toBe(summary(rec, reg.now()));
		expect(out).not.toContain("ainda rodando");
		expect(rec.awaited).toBe(false);
	});

	it("flag on, main session, aborted wait: a user interrupt arms no wake-up", async () => {
		const rec = startShell(reg, { command: "sleep 30", cwd: tmp });
		const abort = new AbortController();
		setTimeout(() => abort.abort(), 20);
		const out = await wait(rec, { signal: abort.signal, timeoutS: 20 });
		expect(rec.state).toBe("running");
		expect(out).toBe(`ainda rodando após 20s\n${summary(rec, reg.now())}`);
		expect(rec.awaited).toBe(false);

		const aborted = AbortSignal.abort();
		expect(await wait(rec, { signal: aborted })).toBe(STILL_RUNNING + summary(rec, reg.now()));
		expect(rec.awaited).toBe(false);
	});
});
