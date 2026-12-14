// Automatic compaction in `--mode json -p` against fake/tiny (context window 4000): the threshold rule, the
// absolute limit (compaction.maxContextTokens, NYCODE_COMPACT_AT), the algorithmic mode, the algorithmic fallback
// and a failing summary request (docs/settings.md "Compaction", docs/compaction.md).
import { readFileSync } from "node:fs";
import { describe, expect } from "vitest";
import { jsonLines, runCli } from "../support/cli.ts";
import { type FakeLlm, type FakeStep, httpError, reply } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";
import {
	answerSummaries,
	compactionEvents,
	dataOf,
	isSummaryRequest,
	lastHistory,
	SCRIPTED_SUMMARY,
	sessionDirArgs,
	sessionFiles,
	sessionTest as test,
	withUsage,
} from "./session-helpers.ts";

const PROMPTS = ["alpha ".repeat(40), "beta ".repeat(40), "gamma final"];
/** Textual summary requests (no cache reuse): the route for the summary prompt is the same, the wire form differs. */
const TEXTUAL = { NYCODE_COMPACT_CACHE_REUSE: "0" };

/** fake/tiny with reserve 500: compaction starts above 3500 tokens; keep budget small so old turns are summarized. */
function tiny(box: Sandbox, compaction: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): void {
	box.setSettings({
		defaultModel: "tiny",
		compaction: { reserveTokens: 500, keepRecentTokens: 50, ...compaction },
		...extra,
	});
}

/** Two replies that report 3700 prompt tokens (over the threshold), then a plain one. */
function scriptHeavyTurns(llm: FakeLlm): void {
	llm.script(withUsage(reply("A1 ".repeat(20)), 3700), withUsage(reply("B1 ".repeat(20)), 3700), reply("C1"));
}

/** Runs the three prompts as one `-p` invocation (sequential prompts in one process) and parses the JSON stream. */
async function runPrompts(box: Sandbox, env: Record<string, string> = {}) {
	const run = await runCli(box, ["--mode", "json", "-p", ...PROMPTS, ...sessionDirArgs(box)], { env });
	return { run, records: jsonLines(run.stdout) };
}

const indexOfType = (records: Record<string, unknown>[], type: string, from = 0): number =>
	records.findIndex((record, index) => index >= from && record.type === type);

describe.concurrent("automatic compaction by threshold", () => {
	test("crossing contextWindow - reserveTokens compacts between prompts; the next request carries the summary", async ({
		llm,
		box,
	}) => {
		tiny(box);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box);
		expect(run.code, run.stderr).toBe(0);

		expect(compactionEvents(records)).toMatchObject([
			{ type: "compaction_start", reason: "threshold" },
			{
				type: "compaction_end",
				reason: "threshold",
				aborted: false,
				willRetry: false,
				result: { summary: SCRIPTED_SUMMARY },
			},
		]);
		// The compaction lands after the second run settled and before the third prompt started.
		const starts = records.flatMap((r, i) => (r.type === "agent_start" ? [i] : []));
		const compactionStart = indexOfType(records, "compaction_start");
		expect(starts).toHaveLength(3);
		expect(compactionStart).toBeGreaterThan(starts[1] ?? Infinity);
		expect(compactionStart).toBeLessThan(starts[2] ?? 0);

		expect(llm.requests.filter(isSummaryRequest)).toHaveLength(1);
		const history = lastHistory(llm);
		expect(history[0]).toContain("SCRIPTED-SUMMARY-TEXT");
		expect(history.at(-1)).toBe("gamma final");
		expect(history.join("\n")).not.toContain("alpha alpha");
		expect(readFileSync(sessionFiles(box.sessions)[0] ?? "", "utf8")).toContain('"type":"compaction"');
	});

	test("below the threshold nothing is compacted (reserveTokens 100 leaves the line at 3900 tokens)", async ({
		llm,
		box,
	}) => {
		tiny(box, { reserveTokens: 100 });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box);
		expect(run.code, run.stderr).toBe(0);
		expect(compactionEvents(records)).toEqual([]);
		expect(llm.requests.filter(isSummaryRequest)).toHaveLength(0);
		expect(lastHistory(llm)).toEqual([PROMPTS[0], PROMPTS[1], PROMPTS[2]]);
	});

	test("compaction.enabled=false keeps automatic compaction off; set_auto_compaction toggles it over RPC and /compact still works", async ({
		llm,
		box,
	}) => {
		tiny(box, { enabled: false });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		scriptHeavyTurns(llm);
		const off = await runPrompts(box);
		expect(compactionEvents(off.records)).toEqual([]);

		const rpc = startRpc(box, ["--session-dir", box.sessions]);
		try {
			const state = dataOf(await rpc.request({ type: "get_state" }));
			expect(state.autoCompactionEnabled).toBe(false);
			expect(await rpc.request({ type: "set_auto_compaction", enabled: true })).toMatchObject({
				command: "set_auto_compaction",
				success: true,
			});
			expect(dataOf(await rpc.request({ type: "get_state" })).autoCompactionEnabled).toBe(true);
			expect(await rpc.request({ type: "set_auto_compaction", enabled: false })).toMatchObject({ success: true });
			// Disabling the automatic rule leaves the manual command available (docs/sessions.md).
			llm.script(reply("R1 ".repeat(40)), reply("R2 ".repeat(40)), reply("R3 ".repeat(40)));
			for (const prompt of ["one question ".repeat(10), "two question ".repeat(10), "three question ".repeat(10)]) {
				await rpc.prompt(prompt);
			}
			expect(await rpc.request({ type: "compact" }, 60_000)).toMatchObject({ success: true });
		} finally {
			await rpc.close();
		}
	});
});

describe.concurrent("overflow recovery", () => {
	test("a provider context-overflow error compacts the session and retries the same prompt once", async ({
		llm,
		box,
	}) => {
		tiny(box, {}, NO_RECOVERY);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(
			reply("A1 ".repeat(20)),
			reply("B1 ".repeat(20)),
			httpError(400, "This model's maximum context length is 4000 tokens: context_length_exceeded"),
			reply("RECOVERED-REPLY"),
		);
		const { run, records } = await runPrompts(box);
		expect(run.code, run.stderr).toBe(0);
		expect(compactionEvents(records)).toMatchObject([
			{ type: "compaction_start", reason: "overflow" },
			{ type: "compaction_end", reason: "overflow", willRetry: true, result: { summary: SCRIPTED_SUMMARY } },
		]);
		expect(run.stdout).toContain("RECOVERED-REPLY");
		const history = lastHistory(llm);
		expect(history[0]).toContain("SCRIPTED-SUMMARY-TEXT");
		expect(history.at(-1)).toBe("gamma final");
	});
});

describe.concurrent("absolute limit: compaction.maxContextTokens and NYCODE_COMPACT_AT", () => {
	// fake/m1 has a 64000-token window, so the threshold rule never fires: only the absolute limit can compact.
	const heavyOnM1 = (llm: FakeLlm): void => scriptHeavyTurns(llm);
	const m1 = (box: Sandbox, compaction: Record<string, unknown> = {}): void =>
		box.setSettings({ compaction: { keepRecentTokens: 50, ...compaction } });

	test("without a limit the same session is not compacted", async ({ llm, box }) => {
		m1(box);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		heavyOnM1(llm);
		const { records } = await runPrompts(box);
		expect(compactionEvents(records)).toEqual([]);
		expect(llm.requests.filter(isSummaryRequest)).toHaveLength(0);
	});

	test("NYCODE_COMPACT_AT compacts once the context passes it, even on a 64000-token window", async ({ llm, box }) => {
		m1(box);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		heavyOnM1(llm);
		const { run, records } = await runPrompts(box, { NYCODE_COMPACT_AT: "100" });
		expect(run.code, run.stderr).toBe(0);
		const ended = compactionEvents(records).filter((r) => r.type === "compaction_end" && r.result !== undefined);
		expect(ended).toHaveLength(1);
		expect(lastHistory(llm)[0]).toContain("SCRIPTED-SUMMARY-TEXT");
	});

	test("compaction.maxContextTokens does the same, and NYCODE_COMPACT_AT wins over the setting", async ({
		llm,
		box,
	}) => {
		m1(box, { maxContextTokens: 100 });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		heavyOnM1(llm);
		const bySetting = await runPrompts(box);
		expect(compactionEvents(bySetting.records).some((r) => r.type === "compaction_end" && r.result)).toBe(true);
		expect(lastHistory(llm)[0]).toContain("SCRIPTED-SUMMARY-TEXT");

		// A huge env limit overrides the small setting: no compaction in a fresh sandbox state.
		const requestsBefore = llm.requests.filter(isSummaryRequest).length;
		box.setSettings({ compaction: { keepRecentTokens: 50, maxContextTokens: 100 } });
		heavyOnM1(llm);
		const byEnv = await runPrompts(box, { NYCODE_COMPACT_AT: "900000" });
		expect(byEnv.run.code, byEnv.run.stderr).toBe(0);
		expect(llm.requests.filter(isSummaryRequest).length).toBe(requestsBefore);
	});

	test("compaction.modelThresholds sets the limit per model, and NYCODE_COMPACT_AT wins over it", async ({
		llm,
		box,
	}) => {
		const compacted = (records: Record<string, unknown>[]) =>
			compactionEvents(records).filter((r) => r.type === "compaction_end" && r.result !== undefined);
		m1(box, { modelThresholds: { "fake/m1": 100 } });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		heavyOnM1(llm);
		const byModel = await runPrompts(box);
		expect(byModel.run.code, byModel.run.stderr).toBe(0);
		expect(compacted(byModel.records)).toHaveLength(1);

		// A per-model limit above the 64000 window never fires (compactWhenOverLimit skips it); the env limit wins over it.
		m1(box, { modelThresholds: { "fake/m1": 900000 } });
		heavyOnM1(llm);
		const byEnv = await runPrompts(box, { NYCODE_COMPACT_AT: "100" });
		expect(byEnv.run.code, byEnv.run.stderr).toBe(0);
		expect(compacted(byEnv.records)).toHaveLength(1);
	});

	test("an invalid NYCODE_COMPACT_AT is reported on stderr, ignored, and the run still succeeds", async ({
		llm,
		box,
	}) => {
		m1(box);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		heavyOnM1(llm);
		const { run, records } = await runPrompts(box, { NYCODE_COMPACT_AT: "not-a-number" });
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).toContain('NYCODE_COMPACT_AT="not-a-number" recusado');
		expect(compactionEvents(records)).toEqual([]);
	});
});

describe.concurrent("compaction.mode algorithmic", () => {
	const expectAlgorithmic = (llm: FakeLlm, records: Record<string, unknown>[]): void => {
		const [, end] = compactionEvents(records);
		expect(end).toMatchObject({
			type: "compaction_end",
			aborted: false,
			result: { details: { mode: "algorithmic" } },
		});
		const summary = String(dataOfResult(end).summary);
		expect(summary).toContain("Deterministic algorithmic compaction checkpoint");
		expect(llm.requests.filter(isSummaryRequest)).toHaveLength(0);
		expect(lastHistory(llm)[0]).toContain("Deterministic algorithmic compaction checkpoint");
	};

	test("builds the summary deterministically with no model call (docs/settings.md compaction.mode)", async ({
		llm,
		box,
	}) => {
		tiny(box, { mode: "algorithmic" });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box);
		expect(run.code, run.stderr).toBe(0);
		expectAlgorithmic(llm, records);
	});

	test("the same with the textual summary path (NYCODE_COMPACT_CACHE_REUSE=0)", async ({ llm, box }) => {
		tiny(box, { mode: "algorithmic" });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box, TEXTUAL);
		expect(run.code, run.stderr).toBe(0);
		expectAlgorithmic(llm, records);
	});

	test("an invalid compaction.mode is refused with the allowed values", async ({ llm, box }) => {
		tiny(box, { mode: "magic" });
		scriptHeavyTurns(llm);
		const { run } = await runPrompts(box);
		expect(`${run.stdout}${run.stderr}`).toContain(
			'Invalid compaction.mode setting: magic. Expected "llm" or "algorithmic"',
		);
	});
});

describe.concurrent("summary request failure and compaction.algorithmicFallback", () => {
	const broken = (llm: FakeLlm, step: FakeStep = httpError(500, "E2E-SUMMARY-BROKE")): void =>
		answerSummaries(llm, step);

	test("a recoverable provider error (500) on the summary falls back to the algorithmic summary (default settings)", async ({
		llm,
		box,
	}) => {
		tiny(box, {}, NO_RECOVERY);
		broken(llm);
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box);
		expect(run.code, run.stderr).toBe(0);
		const [, end] = compactionEvents(records);
		expect(end).toMatchObject({
			type: "compaction_end",
			aborted: false,
			result: { details: { mode: "algorithmic-fallback" } },
		});
		expect(lastHistory(llm)[0]).toContain("Deterministic algorithmic compaction checkpoint");
	});

	test("the same with the textual summary path (NYCODE_COMPACT_CACHE_REUSE=0)", async ({ llm, box }) => {
		tiny(box, {}, NO_RECOVERY);
		broken(llm);
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box, TEXTUAL);
		expect(run.code, run.stderr).toBe(0);
		const [, end] = compactionEvents(records);
		expect(end).toMatchObject({ result: { details: { mode: "algorithmic-fallback" } } });
		expect(
			String(dataOfResult(end).details && (dataOfResult(end).details as { fallbackReason?: string }).fallbackReason),
		).toContain("E2E-SUMMARY-BROKE");
		expect(lastHistory(llm)[0]).toContain("Deterministic algorithmic compaction checkpoint");
	});

	test("with algorithmicFallback=false the error surfaces: compaction_end carries it, nothing is compacted, the run goes on", async ({
		llm,
		box,
	}) => {
		tiny(box, { algorithmicFallback: false }, NO_RECOVERY);
		broken(llm);
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box);
		expect(run.code, run.stderr).toBe(0);
		const ends = compactionEvents(records).filter((r) => r.type === "compaction_end");
		expect(ends.length).toBeGreaterThan(0);
		for (const end of ends) {
			expect(end).toMatchObject({ aborted: false });
			expect(end.result).toBeUndefined();
			expect(String(end.errorMessage)).toContain("E2E-SUMMARY-BROKE");
		}
		expect(lastHistory(llm)).toEqual(PROMPTS);
		expect(readFileSync(sessionFiles(box.sessions)[0] ?? "", "utf8")).not.toContain('"type":"compaction"');
	});

	test("an error that is not recoverable (400) is not hidden by the fallback", async ({ llm, box }) => {
		tiny(box, {}, NO_RECOVERY);
		broken(llm, httpError(400, "E2E-SUMMARY-REJECTED"));
		scriptHeavyTurns(llm);
		const { run, records } = await runPrompts(box, TEXTUAL);
		expect(run.code, run.stderr).toBe(0);
		const ends = compactionEvents(records).filter((r) => r.type === "compaction_end");
		expect(ends.length).toBeGreaterThan(0);
		for (const end of ends) {
			expect(end.result).toBeUndefined();
			expect(String(end.errorMessage)).toContain("E2E-SUMMARY-REJECTED");
		}
		expect(lastHistory(llm)).toEqual(PROMPTS);
	});
});

/** `result` of a compaction_end record. */
function dataOfResult(end: Record<string, unknown> | undefined): Record<string, unknown> {
	return (end?.result ?? {}) as Record<string, unknown>;
}
