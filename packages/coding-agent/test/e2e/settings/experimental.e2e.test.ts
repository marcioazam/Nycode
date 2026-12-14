// Experimental flags (docs/settings.md "Experimental flags"): each NYCODE_EXP_* variable turns on one eval-gated
// behavior, and the same flag under `experimental` in settings.json does too; the variable wins over the file. A
// disabled flag adds nothing to the request. Observed through the requests that reach the fake provider.
import { join } from "node:path";
import { describe, expect } from "vitest";
import {
	agentTurns,
	HEADLESS_ALL_TOOLS,
	isEvaluatorRequest,
	MET,
	NOT_MET,
	scriptVerdicts,
	agenticTest as test,
} from "../agentic/helpers.ts";
import { answerSummaries, compactionEvents, dataOf, isSummaryRequest, withUsage } from "../sessions/session-helpers.ts";
import { jsonLines, runCli, waitFor } from "../support/cli.ts";
import {
	type FakeLlm,
	httpError,
	lastUserText,
	type RecordedRequest,
	reply,
	systemText,
	toolCall,
	toolNames,
	toolResults,
} from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import { fakeProviders, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";

/** The first request of the agent: it exists once the run reached the model. */
function first(llm: FakeLlm): RecordedRequest {
	const [request] = llm.turns();
	if (!request) throw new Error("the model got no request");
	return request;
}

interface AgenticFixtures {
	llm: FakeLlm;
	box: Sandbox;
	startRpcWith: (args?: string[], env?: Record<string, string>) => Rpc;
}

const count = (text: string, needle: string): number => text.split(needle).length - 1;

/** The `function.parameters.properties` keys of tool `name` in a chat-completions request body. */
function toolParams(request: RecordedRequest, name: string): string[] {
	const tools = request.body.tools as Array<{ function: { name: string; parameters: { properties?: object } } }>;
	const tool = tools.find((t) => t.function.name === name);
	if (!tool) throw new Error(`tool ${name} not offered`);
	return Object.keys(tool.function.parameters.properties ?? {});
}

describe.concurrent("freezeMemorySnapshot", () => {
	// The loader already drops a context file whose blocks a later file repeats (dedupeContainedContextFiles), and the
	// flag's own hash dedupe runs after it, so a copy is sent once with or without the flag: the default is not a
	// contrast here (reported as a finding). The contract that holds is "an identical copy loads once, a different one stays".
	const MARK = "FREEZE-MARK-77";
	const paths = (request: RecordedRequest): string[] =>
		[...systemText(request).matchAll(/<project_instructions path="([^"]+)">/g)].map((m) => m[1] ?? "");

	test("J2-1 with the flag an AGENTS.md copied from the agent dir into the project is sent once", async ({
		llm,
		box,
	}) => {
		box.writeAgent("AGENTS.md", `${MARK} rule\n`);
		box.write("AGENTS.md", `${MARK} rule\n`);
		llm.script(reply("a"));
		const run = await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_FREEZE_MEMORY: "1" } });
		expect(run.code, run.stderr).toBe(0);
		expect(count(systemText(first(llm)), MARK)).toBe(1);
		expect(paths(first(llm))).toContain(join(box.work, "AGENTS.md"));
	});

	test("J2-1 with the flag, files with different contents both stay", async ({ llm, box }) => {
		box.writeAgent("AGENTS.md", "FREEZE-USER-ONLY\n");
		box.write("AGENTS.md", "FREEZE-PROJECT-ONLY\n");
		llm.script(reply("a"));
		const run = await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_FREEZE_MEMORY: "1" } });
		expect(run.code, run.stderr).toBe(0);
		const system = systemText(first(llm));
		expect(system).toContain("FREEZE-USER-ONLY");
		expect(system).toContain("FREEZE-PROJECT-ONLY");
	});
});

describe.concurrent("loopGuard", () => {
	const call = () => toolCall("read", { path: "a.txt" });
	test("J2-2 the 3rd identical call in a row carries a reminder; a different call in between resets the count", async ({
		llm,
		box,
	}) => {
		box.write("a.txt", "x\n");
		box.write("b.txt", "y\n");
		llm.script(call(), call(), call(), toolCall("read", { path: "b.txt" }), call(), call(), reply("done"));
		const run = await runCli(box, ["-p", "go"], { env: { NYCODE_EXP_LOOP_GUARD: "1" } });
		expect(run.code, run.stderr).toBe(0);
		const results = toolResults(llm.turns().at(-1) as RecordedRequest);
		expect(results).toHaveLength(6);
		expect(results[2]).toContain("this is the 3th consecutive identical read call");
		// The reset after b.txt: calls 5 and 6 are the 1st and 2nd of a new streak.
		expect(results.filter((r) => r.includes("consecutive identical"))).toHaveLength(1);
	});

	test("J2-2 without the flag the same calls carry no reminder", async ({ llm, box }) => {
		box.write("a.txt", "x\n");
		llm.script(call(), call(), call(), reply("done"));
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		expect(toolResults(llm.turns().at(-1) as RecordedRequest).join("\n")).not.toContain("consecutive identical");
	});
});

describe.concurrent("emptyResponseRetry", () => {
	test("J2-3 a turn with no text and no tool call is asked again (up to twice) with the flag", async ({
		llm,
		box,
	}) => {
		llm.script(reply(""), reply(""), reply("EMPTY-RETRY-OK"));
		const run = await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_EMPTY_RETRY: "1" } });
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()).toHaveLength(3);
		expect(run.stdout).toContain("EMPTY-RETRY-OK");
	});

	test("J2-3 after two retries the third empty turn ends the run", async ({ llm, box }) => {
		llm.script(reply(""), reply(""), reply(""), reply("MUST-NOT-RUN"));
		const run = await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_EMPTY_RETRY: "1" } });
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()).toHaveLength(3);
		expect(run.stdout).not.toContain("MUST-NOT-RUN");
	});

	test("J2-3 without the flag one empty turn ends the run", async ({ llm, box }) => {
		llm.script(reply(""), reply("MUST-NOT-RUN"));
		const run = await runCli(box, ["-p", "hi"]);
		expect(llm.turns()).toHaveLength(1);
		expect(run.stdout).not.toContain("MUST-NOT-RUN");
	});

	test("J2-3 experimental.emptyResponseRetry in settings.json turns it on; the variable at 0 wins", async ({
		llm,
		box,
	}) => {
		box.setSettings({ experimental: { emptyResponseRetry: true } });
		llm.script(reply(""), reply("BY-FILE"));
		const byFile = await runCli(box, ["-p", "hi"]);
		expect(byFile.stdout).toContain("BY-FILE");
		expect(llm.turns()).toHaveLength(2);
		llm.script(reply(""), reply("MUST-NOT-RUN"));
		const byEnv = await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_EMPTY_RETRY: "0" } });
		expect(byEnv.stdout).not.toContain("MUST-NOT-RUN");
		expect(llm.turns()).toHaveLength(3);
	});
});

describe.concurrent("hideDeniedTools", () => {
	test("J2-4 a deny rule without specifier removes the tool from the request only with the flag", async ({
		llm,
		box,
	}) => {
		box.setSettings({ permissions: { deny: ["Bash"] } });
		llm.script(reply("a"), reply("b"));
		await runCli(box, ["-p", "hi"]);
		await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_HIDE_DENIED_TOOLS: "1" } });
		const [off, on] = llm.turns();
		expect(toolNames(off as RecordedRequest)).toContain("bash");
		expect(toolNames(on as RecordedRequest)).not.toContain("bash");
		expect(toolNames(on as RecordedRequest)).toContain("read");
	});

	test("J2-4 a deny rule with a specifier keeps the tool offered", async ({ llm, box }) => {
		box.setSettings({ permissions: { deny: ["Bash(rm *)"] } });
		llm.script(reply("a"));
		await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_HIDE_DENIED_TOOLS: "1" } });
		expect(toolNames(first(llm))).toContain("bash");
	});
});

describe.concurrent("editMissHint", () => {
	const FILE = "alpha line one\nbeta line two\ngamma line three\n";
	const miss = () => toolCall("edit", { path: "f.txt", oldText: "beta  line two\nGAMMA line three", newText: "x" });
	test("J2-5 a failed edit names the closest lines with the flag, nothing extra without it", async ({ llm, box }) => {
		box.setSettings(ALLOW_MUTATIONS);
		box.write("f.txt", FILE);
		llm.script(toolCall("read", { path: "f.txt" }), miss(), reply("a"));
		llm.script(toolCall("read", { path: "f.txt" }), miss(), reply("b"));
		await runCli(box, ["-p", "go"]);
		await runCli(box, ["-p", "go"], { env: { NYCODE_EXP_EDIT_MISS_HINT: "1" } });
		const [offEnd, onEnd] = [llm.turns()[2], llm.turns()[5]] as RecordedRequest[];
		const off = toolResults(offEnd as RecordedRequest).at(-1) ?? "";
		const on = toolResults(onEnd as RecordedRequest).at(-1) ?? "";
		expect(off).not.toContain("closest lines");
		expect(on).toContain("The closest lines in the file:");
		expect(on).toContain("beta line two");
	});
});

describe.concurrent("subagent tool fields", () => {
	test("J2-6 forkContext and outputSchema appear in the subagent schema only with their flags", async ({
		llm,
		box,
	}) => {
		box.setSettings(HEADLESS_ALL_TOOLS);
		llm.script(reply("a"), reply("b"), reply("c"), reply("d"));
		await runCli(box, ["-p", "hi"]);
		await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_SUBAGENT_FORK: "1" } });
		await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_SUBAGENT_SCHEMA: "1" } });
		const [none, fork, schema] = llm.turns().map((r) => toolParams(r, "subagent"));
		expect(none).not.toContain("forkContext");
		expect(none).not.toContain("outputSchema");
		expect(fork).toContain("forkContext");
		expect(fork).not.toContain("outputSchema");
		expect(schema).toContain("outputSchema");
		expect(schema).not.toContain("forkContext");
	});
});

const SCRIPTED_SUMMARY = "## Goal\nEXP-SUMMARY-TEXT";
const summaries = (llm: FakeLlm): RecordedRequest[] => llm.requests.filter(isSummaryRequest);
/** The text of every message of the last request the model got. */
const history = (llm: FakeLlm): string => {
	const last = llm.turns().at(-1);
	return JSON.stringify(last?.body.messages ?? []);
};

describe.concurrent("anchoredContextDelta", () => {
	/** Two turns, a manual /compact, then the session stats: the first usage reading after a compaction. */
	async function contextAfterCompact(
		{ llm, box, startRpcWith }: Pick<AgenticFixtures, "llm" | "box" | "startRpcWith">,
		experimental: Record<string, unknown>,
		env?: Record<string, string>,
	): Promise<Record<string, unknown>> {
		box.setSettings({ compaction: { keepRecentTokens: 50 }, experimental });
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("A1 ".repeat(20)), reply("B1 ".repeat(20)));
		const rpc = startRpcWith([], env);
		await rpc.prompt("first question ".repeat(10));
		await rpc.prompt("second question ".repeat(10));
		expect(await rpc.request({ type: "compact" }, 60_000)).toMatchObject({ success: true });
		return dataOf(await rpc.request({ type: "get_session_stats" })).contextUsage as Record<string, unknown>;
	}

	test("J2-7 right after /compact the context usage is null until the next reply (default)", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		expect(await contextAfterCompact({ llm, box, startRpcWith }, {})).toMatchObject({
			contextWindow: 64000,
			tokens: null,
			percent: null,
		});
	});

	test("J2-7 with the variable it is an estimate from the last usage plus a delta", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const usage = await contextAfterCompact({ llm, box, startRpcWith }, {}, { NYCODE_EXP_CONTEXT_DELTA: "1" });
		expect(usage).toMatchObject({ contextWindow: 64000 });
		expect(usage.tokens).toEqual(expect.any(Number));
		expect(usage.percent).toEqual(expect.any(Number));
	});

	test("J2-7 experimental.anchoredContextDelta in settings.json turns it on", async ({ llm, box, startRpcWith }) => {
		const usage = await contextAfterCompact({ llm, box, startRpcWith }, { anchoredContextDelta: true });
		expect(usage.tokens).toEqual(expect.any(Number));
	});

	test("J2-7 the variable at 0 wins over experimental.anchoredContextDelta in the file", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		expect(
			await contextAfterCompact(
				{ llm, box, startRpcWith },
				{ anchoredContextDelta: true },
				{ NYCODE_EXP_CONTEXT_DELTA: "0" },
			),
		).toMatchObject({
			tokens: null,
			percent: null,
		});
	});
});

describe.concurrent("pruneToolResults", () => {
	const BIG = `${"PRUNE-LINE-0123456789 ".repeat(30).trim()}\n`.repeat(60); // about 40 KB, over the 8192-character cut
	const MARKER = "characters of this old tool result were pruned";

	/** One run of two prompts: the first reads a big file and ends over the threshold; then the second one. */
	async function twoPrompts(llm: FakeLlm, box: Sandbox, env: Record<string, string>, experimental: object = {}) {
		// The absolute limit is above the size estimate (the system prompt is not counted) and below the usage the reply reports.
		box.setSettings({ compaction: { keepRecentTokens: 50, maxContextTokens: 20000 }, experimental });
		box.write("big.txt", BIG);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(
			toolCall("read", { path: "big.txt" }),
			withUsage(reply("A1 filler ".repeat(40)), 25000),
			reply("B1 done"),
		);
		const run = await runCli(box, ["--mode", "json", "-p", "read the big file", "second prompt"], { env });
		expect(run.code, run.stderr).toBe(0);
		return jsonLines(run.stdout);
	}

	test("J2-8 with the flag old large tool results are cut to head and tail and no summary is requested", async ({
		llm,
		box,
	}) => {
		const records = await twoPrompts(llm, box, { NYCODE_EXP_PRUNE_TOOL_RESULTS: "1" });
		expect(summaries(llm)).toHaveLength(0);
		expect(compactionEvents(records)).toEqual([]);
		expect(history(llm)).toContain(MARKER);
	});

	test("J2-8 without the flag the old tool result is kept whole or summarized, never stubbed", async ({
		llm,
		box,
	}) => {
		await twoPrompts(llm, box, {});
		expect(history(llm)).not.toContain(MARKER);
	});

	test("J2-8 experimental.pruneToolResults in settings.json turns it on; the variable at 0 wins over the file", async ({
		llm,
		box,
	}) => {
		await twoPrompts(llm, box, {}, { pruneToolResults: true });
		expect(summaries(llm)).toHaveLength(0);
		expect(history(llm)).toContain(MARKER);
	});

	test("J2-8 the variable at 0 wins over the file", async ({ llm, box }) => {
		await twoPrompts(llm, box, { NYCODE_EXP_PRUNE_TOOL_RESULTS: "0" }, { pruneToolResults: true });
		expect(history(llm)).not.toContain(MARKER);
	});
});

describe.concurrent("compactPrecompute", () => {
	// fakeant/a1 has a 64000-token window and a prompt cache: with a 500 reserve the summary starts 16000 tokens before
	// the 63500 threshold, so a reply that reports 50000 tokens is inside the lead and below the threshold.
	const ANTHROPIC = {
		defaultProvider: "fakeant",
		defaultModel: "a1",
		compaction: { reserveTokens: 500, keepRecentTokens: 50 },
	};

	/** The precompute needs a live prompt cache: the model declares a 300 s lifetime for the short tier. */
	const withCacheLifetime = (box: Sandbox, llm: FakeLlm): void => {
		const providers = fakeProviders(llm) as { fakeant: { models: object[] } };
		providers.fakeant.models = providers.fakeant.models.map((model) => ({ ...model, promptCache: { short: 300 } }));
		box.writeAgent("models.json", JSON.stringify({ providers }));
	};

	/** Two turns (with one there is nothing before the kept tail to summarize); the second reports 50000 tokens. */
	async function twoTurns(rpc: Rpc): Promise<Record<string, unknown>[]> {
		await rpc.prompt("precompute question one ".repeat(5));
		return rpc.prompt("precompute question two ".repeat(5));
	}
	const scriptTurns = (box: Sandbox, llm: FakeLlm): void => {
		box.setSettings(ANTHROPIC);
		withCacheLifetime(box, llm);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("P1 ".repeat(30)), withUsage(reply("P2 ".repeat(30)), 50_000));
	};

	// docs/compaction.md ("Background precompute"): the precompute "never starts … while an extension handles
	// session_before_compact". The built-in compaction-controls and plan-mode both register that hook, so with the default
	// extensions the flag asks for no summary; the lane's first version expected one (spec 0013, notes of wave 5).
	test("J2-9 with the flag and the default extensions no summary is asked for: built-ins handle session_before_compact", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		scriptTurns(box, llm);
		llm.script(reply("P3"));
		const rpc = startRpcWith([], { NYCODE_EXP_COMPACT_PRECOMPUTE: "1" });
		const records = await twoTurns(rpc);
		await rpc.prompt("third");
		expect(compactionEvents(records)).toEqual([]);
		expect(summaries(llm)).toHaveLength(0);
		expect(llm.turns()).toHaveLength(3);
	});

	test("J2-9 with the flag and no extension handling session_before_compact the summary request leaves in the background", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		scriptTurns(box, llm);
		const records = await twoTurns(startRpcWith(["--no-extensions"], { NYCODE_EXP_COMPACT_PRECOMPUTE: "1" }));
		await waitFor("the background summary request", () => summaries(llm).length > 0, 10_000);
		expect(compactionEvents(records)).toEqual([]); // nothing visible: the summary is held until compaction is due
		expect(llm.turns().filter((r) => !isSummaryRequest(r))).toHaveLength(2);
	});

	test("J2-9 without the flag the third prompt is the third request and no summary was asked for", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		box.setSettings(ANTHROPIC);
		withCacheLifetime(box, llm);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("P1 ".repeat(30)), withUsage(reply("P2 ".repeat(30)), 50_000), reply("P3"));
		const rpc = startRpcWith();
		await rpc.prompt("precompute question one ".repeat(5));
		await rpc.prompt("precompute question two ".repeat(5));
		await rpc.prompt("third");
		expect(summaries(llm)).toHaveLength(0);
		expect(llm.turns()).toHaveLength(3);
	});
});

describe.concurrent("imageOffloadOnOverflow", () => {
	// A 1x1 PNG; the CLI forwards it to the model as an image part.
	const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
	const images = (request: RecordedRequest): number =>
		count(JSON.stringify(request.body.messages), '"type":"image_url"');
	const STUB = "[image omitted to fit the context window";
	const OVERFLOW = httpError(400, "This model's maximum context length is 4000 tokens: context_length_exceeded");

	/** Two prompts with an image each, then a third that the provider rejects as too large. */
	async function overflowAfterTwoImages(llm: FakeLlm, rpc: Rpc): Promise<void> {
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("seen one"), reply("seen two"), OVERFLOW, reply("RECOVERED"));
		const image = { type: "image", data: PNG, mimeType: "image/png" };
		await rpc.prompt("first picture", 60_000, { images: [image] });
		await rpc.prompt("second picture", 60_000, { images: [image] });
		await rpc.prompt("third question");
	}

	test("J2-10 with the flag the retry right after the rejection drops the older images instead of asking for a summary", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		box.setSettings({ ...NO_RECOVERY, compaction: { keepRecentTokens: 50 } });
		await overflowAfterTwoImages(llm, startRpcWith([], { NYCODE_EXP_IMAGE_OFFLOAD: "1" }));
		const turns = llm.turns();
		const rejected = turns.findIndex((r) => lastUserText(r) === "third question");
		const retry = turns[rejected + 1] as RecordedRequest;
		expect(images(turns[rejected] as RecordedRequest)).toBe(2); // the rejected request carried both images
		expect(isSummaryRequest(retry)).toBe(false);
		expect(lastUserText(retry)).toBe("third question");
		expect(images(retry)).toBe(1); // the retry keeps only the newest image
		expect(JSON.stringify(retry.body.messages)).toContain(STUB);
	});

	test("J2-10 without the flag the overflow compacts the session instead and the images stay", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		box.setSettings({ ...NO_RECOVERY, compaction: { keepRecentTokens: 50 } });
		await overflowAfterTwoImages(llm, startRpcWith());
		const turns = llm.turns();
		const rejected = turns.findIndex((r) => lastUserText(r) === "third question");
		expect(isSummaryRequest(turns[rejected + 1] as RecordedRequest)).toBe(true);
		expect(JSON.stringify(turns.map((r) => r.body.messages))).not.toContain(STUB);
	});
});

describe.concurrent("goalSessionJudge", () => {
	const verdict = JSON.stringify(MET("the transcript shows DONE-MARK"));
	const SESSION_FORM = "You are now the evaluator, not the coding agent";

	test("J2-11 with the flag the judge is a request of the session itself: same system prompt, the question as the last user turn", async ({
		llm,
		box,
	}) => {
		llm.script(reply("DONE-MARK reached"), reply(verdict));
		const run = await runCli(box, ["--mode", "json", "-p", "/goal print DONE-MARK"], {
			env: { NYCODE_EXP_GOAL_SESSION_JUDGE: "1" },
		});
		expect(run.code, run.stderr).toBe(0);
		expect(jsonLines(run.stdout).at(-1)).toMatchObject({ type: "goal_result", state: "met", iterations: 1 });
		const [kickoff, judge] = llm.turns() as RecordedRequest[];
		expect(llm.turns()).toHaveLength(2);
		expect(isEvaluatorRequest(judge as RecordedRequest)).toBe(false);
		expect(systemText(judge as RecordedRequest)).toBe(systemText(kickoff as RecordedRequest));
		expect(lastUserText(judge as RecordedRequest)).toContain(SESSION_FORM);
		expect(lastUserText(judge as RecordedRequest)).toContain("<goal_condition>\nprint DONE-MARK\n</goal_condition>");
		expect(toolNames(judge as RecordedRequest)).toEqual(toolNames(kickoff as RecordedRequest));
	});

	test("J2-11 without the flag the judge is a separate evaluator request with its own system prompt", async ({
		llm,
		box,
	}) => {
		scriptVerdicts(llm, MET("ok"));
		llm.script(reply("DONE-MARK reached"));
		const run = await runCli(box, ["--mode", "json", "-p", "/goal print DONE-MARK"]);
		expect(run.code, run.stderr).toBe(0);
		const judge = llm.requests.filter(isEvaluatorRequest);
		expect(judge).toHaveLength(1);
		expect(lastUserText(judge[0] as RecordedRequest)).not.toContain(SESSION_FORM);
		expect(systemText(judge[0] as RecordedRequest)).not.toBe(systemText(first(llm)));
	});

	test("J2-11 experimental.goalSessionJudge in settings.json turns it on; the variable at 0 wins over the file", async ({
		llm,
		box,
	}) => {
		box.setSettings({ experimental: { goalSessionJudge: true } });
		llm.script(reply("DONE-MARK reached"), reply(verdict));
		const byFile = await runCli(box, ["--mode", "json", "-p", "/goal print DONE-MARK"]);
		expect(byFile.code, byFile.stderr).toBe(0);
		expect(lastUserText(llm.turns()[1] as RecordedRequest)).toContain(SESSION_FORM);
		scriptVerdicts(llm, MET("ok"));
		llm.script(reply("DONE-MARK again"));
		const byEnv = await runCli(box, ["--mode", "json", "-p", "/goal print DONE-MARK"], {
			env: { NYCODE_EXP_GOAL_SESSION_JUDGE: "0" },
		});
		expect(byEnv.code, byEnv.stderr).toBe(0);
		expect(llm.requests.filter(isEvaluatorRequest)).toHaveLength(1);
	});
});

describe.concurrent("goalStallOnRepeat", () => {
	const STALL = "3 vereditos seguidos com o mesmo motivo";
	/** Six attempts are scripted; NYCODE_GOAL_MAX_TURNS=5 bounds the run where the stall rule is off. */
	async function stalledGoal(llm: FakeLlm, box: Sandbox, env: Record<string, string>) {
		scriptVerdicts(llm, NOT_MET("the tests still fail on parser.ts"));
		llm.script(...[1, 2, 3, 4, 5, 6].map((n) => reply(`attempt ${n}`)));
		return runCli(box, ["--mode", "json", "-p", "/goal make the tests pass"], {
			env: { NYCODE_GOAL_MAX_TURNS: "5", ...env },
		});
	}

	test("J2-12 with the flag the goal pauses after 3 verdicts in a row with the same reason", async ({ llm, box }) => {
		const run = await stalledGoal(llm, box, { NYCODE_EXP_GOAL_STALL: "1" });
		expect(run.stderr).toContain(STALL);
		expect(agentTurns(llm)).toHaveLength(3);
	});

	test("J2-12 without the flag the same verdicts go on until another cap stops the run", async ({ llm, box }) => {
		const run = await stalledGoal(llm, box, {});
		expect(run.stderr).not.toContain(STALL);
		expect(agentTurns(llm).length).toBeGreaterThan(3);
	});

	test("J2-12 a verdict whose reason changes resets the streak", async ({ llm, box }) => {
		scriptVerdicts(
			llm,
			NOT_MET("fails on parser.ts"),
			NOT_MET("fails on parser.ts"),
			NOT_MET("now fails on lexer.ts"),
			NOT_MET("now fails on lexer.ts"),
			MET("done"),
		);
		llm.script(...[1, 2, 3, 4, 5].map((n) => reply(`attempt ${n}`)));
		const run = await runCli(box, ["--mode", "json", "-p", "/goal make the tests pass"], {
			env: { NYCODE_EXP_GOAL_STALL: "1" },
		});
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).not.toContain(STALL);
		expect(agentTurns(llm)).toHaveLength(5);
	});

	test("J2-12 experimental.goalStallOnRepeat in settings.json turns it on; the variable at 0 wins over the file", async ({
		llm,
		box,
	}) => {
		box.setSettings({ experimental: { goalStallOnRepeat: true } });
		const byFile = await stalledGoal(llm, box, {});
		expect(byFile.stderr).toContain(STALL);
	});

	test("J2-12 the variable at 0 wins over the file", async ({ llm, box }) => {
		box.setSettings({ experimental: { goalStallOnRepeat: true } });
		const byEnv = await stalledGoal(llm, box, { NYCODE_EXP_GOAL_STALL: "0" });
		expect(byEnv.stderr).not.toContain(STALL);
	});
});
