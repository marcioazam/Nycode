// Experimental flags, part 2 (docs/settings.md "Experimental flags"): the flags that need a provider shaped by the test
// itself (a reply that stops at the output limit, the OpenAI Responses API) and the subagent and session-notice flags.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { join } from "node:path";
import { describe, expect } from "vitest";
import { agenticTest, HEADLESS_ALL_TOOLS, NO_RESPAWN } from "../agentic/helpers.ts";
import { answerSummaries, dataOf, rpcKeepingFiles } from "../sessions/session-helpers.ts";
import { runCli, waitFor } from "../support/cli.ts";
import {
	type FakeLlm,
	hang,
	lastUserText,
	type RecordedRequest,
	reply,
	toolCall,
	toolResults,
	userTexts,
} from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import { fakeProviders, type Sandbox } from "../support/sandbox.ts";
import { openAiFrames } from "../support/sse.ts";

/** A request the raw provider got: the path and the parsed JSON body (untrusted wire data). */
interface RawRequest {
	path: string;
	body: Record<string, unknown>;
}

interface RawProvider {
	readonly url: string;
	readonly requests: RawRequest[];
	close(): Promise<void>;
}

/** A bare HTTP provider on 127.0.0.1: `answer` writes the whole response for each POST. */
async function startRawProvider(
	answer: (request: RawRequest, res: ServerResponse, turn: number) => void,
): Promise<RawProvider> {
	const requests: RawRequest[] = [];
	const sockets = new Set<Socket>();
	const server = createServer((req: IncomingMessage, res: ServerResponse) => {
		const chunks: Buffer[] = [];
		req.on("data", (chunk: Buffer) => chunks.push(chunk));
		req.on("end", () => {
			const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
			const request: RawRequest = {
				path: (req.url ?? "").split("?")[0] ?? "",
				body: typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {},
			};
			requests.push(request);
			answer(request, res, requests.length);
		});
	});
	server.on("connection", (socket) => {
		sockets.add(socket);
		socket.on("close", () => sockets.delete(socket));
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const provider: RawProvider = {
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		requests,
		close: () =>
			new Promise<void>((resolve) => {
				for (const socket of sockets) socket.destroy();
				server.close(() => resolve());
			}),
	};
	return provider;
}

type Answer = Parameters<typeof startRawProvider>[0];

/** `agenticTest` plus `rawProvider(answer)`: a bare provider per test, closed with the test. */
const test = agenticTest.extend<{ rawProvider: (answer: Answer) => Promise<RawProvider> }>({
	// biome-ignore lint/correctness/noEmptyPattern: vitest requires a destructuring pattern as the first argument
	rawProvider: async ({}, use) => {
		const started: RawProvider[] = [];
		await use(async (answer) => {
			const provider = await startRawProvider(answer);
			started.push(provider);
			return provider;
		});
		for (const provider of started) await provider.close();
	},
});

/** Points the sandbox at `provider/model` (the raw server) as the startup model. */
function useRawModel(box: Sandbox, url: string, provider: string, api: string, model: string): void {
	box.writeAgent(
		"models.json",
		JSON.stringify({
			providers: {
				[provider]: {
					baseUrl: `${url}/v1`,
					api,
					apiKey: "fake-key",
					models: [{ id: model, name: model, input: ["text"], contextWindow: 64_000, maxTokens: 4096 }],
				},
			},
		}),
	);
	box.setSettings({ defaultProvider: provider, defaultModel: model });
}

/** An OpenAI chat-completions reply whose finish reason is "length": the output hit the limit. */
function sendTruncated(res: ServerResponse, text: string, turn: number): void {
	const frames = openAiFrames({ kind: "reply", text, usage: { input: 10, output: 4096 } }, "raw", turn);
	res.writeHead(200, { "content-type": "text/event-stream" });
	res.end(frames.join("").replace('"finish_reason":"stop"', '"finish_reason":"length"'));
}

function sendStop(res: ServerResponse, text: string, turn: number): void {
	res.writeHead(200, { "content-type": "text/event-stream" });
	res.end(openAiFrames({ kind: "reply", text }, "raw", turn).join(""));
}

const lastUser = (request: RawRequest): string => {
	const messages = (request.body.messages ?? []) as Array<{ role: string; content: unknown }>;
	const user = messages.filter((m) => m.role === "user").at(-1);
	return typeof user?.content === "string" ? user.content : JSON.stringify(user?.content);
};

describe.concurrent("outputTokenContinue", () => {
	const CONTINUE_PROMPT = "Output token limit hit. Resume directly";
	/** Every reply stops at the output limit, so the run ends at the continuation cap. */
	async function truncatedRun(
		box: Sandbox,
		rawProvider: (a: Answer) => Promise<RawProvider>,
		env: Record<string, string>,
	) {
		const provider = await rawProvider((_request, res, turn) => sendTruncated(res, `CUT-PART-${turn} `, turn));
		useRawModel(box, provider.url, "raw", "openai-completions", "m1");
		const run = await runCli(box, ["-p", "write a long answer"], { env });
		return { run, provider };
	}

	test("J2-13 with the flag a reply that stops at the output limit is continued, at most twice", async ({
		box,
		rawProvider,
	}) => {
		const { run, provider } = await truncatedRun(box, rawProvider, { NYCODE_EXP_OUTPUT_CONTINUE: "1" });
		expect(run.stdout).toContain("CUT-PART-3"); // the last continuation is what -p prints
		expect(provider.requests).toHaveLength(3); // the reply and two continuations
		expect(lastUser(provider.requests[1] as RawRequest)).toContain(CONTINUE_PROMPT);
		expect(lastUser(provider.requests[2] as RawRequest)).toContain(CONTINUE_PROMPT);
	});

	test("J2-13 without the flag the truncated reply ends the run", async ({ box, rawProvider }) => {
		const { provider } = await truncatedRun(box, rawProvider, {});
		expect(provider.requests).toHaveLength(1);
	});

	test("J2-13 a reply that ends normally is not continued even with the flag", async ({ box, rawProvider }) => {
		const provider = await rawProvider((_request, res, turn) => sendStop(res, "COMPLETE-ANSWER", turn));
		useRawModel(box, provider.url, "raw", "openai-completions", "m1");
		const run = await runCli(box, ["-p", "hi"], { env: { NYCODE_EXP_OUTPUT_CONTINUE: "1" } });
		expect(run.code, run.stderr).toBe(0);
		expect(provider.requests).toHaveLength(1);
	});

	test("J2-13 experimental.outputTokenContinue in settings.json turns it on; the variable at 0 wins over the file", async ({
		box,
		rawProvider,
	}) => {
		const provider = await rawProvider((_request, res, turn) => sendTruncated(res, `CUT-PART-${turn} `, turn));
		useRawModel(box, provider.url, "raw", "openai-completions", "m1");
		box.setSettings({ defaultProvider: "raw", defaultModel: "m1", experimental: { outputTokenContinue: true } });
		await runCli(box, ["-p", "write a long answer"]);
		expect(provider.requests).toHaveLength(3);
		await runCli(box, ["-p", "write a long answer"], { env: { NYCODE_EXP_OUTPUT_CONTINUE: "0" } });
		expect(provider.requests).toHaveLength(4); // the second run made one request only
	});
});

describe.concurrent("openaiLowVerbosity", () => {
	/** The provider answers 400 so the run ends at once; the request body is what is under test. */
	async function responsesRun(
		box: Sandbox,
		rawProvider: (a: Answer) => Promise<RawProvider>,
		model: string,
		env: Record<string, string>,
	) {
		const provider = await rawProvider((_request, res) => {
			res.writeHead(400, { "content-type": "application/json" });
			res.end(JSON.stringify({ error: { message: "E2E-STOP", type: "invalid_request_error" } }));
		});
		useRawModel(box, provider.url, "openai", "openai-responses", model);
		await runCli(box, ["-p", "hi"], { env });
		return provider.requests.filter((r) => r.path.endsWith("/responses"));
	}
	const verbosity = (request: RawRequest | undefined): unknown =>
		(request?.body.text as { verbosity?: unknown } | undefined)?.verbosity;

	test("J2-14 with the flag a GPT-5 request to the OpenAI Responses API carries text.verbosity low", async ({
		box,
		rawProvider,
	}) => {
		const [request] = await responsesRun(box, rawProvider, "gpt-5", { NYCODE_EXP_OPENAI_LOW_VERBOSITY: "1" });
		expect(request).toBeDefined();
		expect(verbosity(request)).toBe("low");
	});

	test("J2-14 without the flag the request has no verbosity", async ({ box, rawProvider }) => {
		const [request] = await responsesRun(box, rawProvider, "gpt-5", {});
		expect(request).toBeDefined();
		expect(verbosity(request)).toBeUndefined();
	});

	test("J2-14 a model older than GPT-5 never gets it", async ({ box, rawProvider }) => {
		const [request] = await responsesRun(box, rawProvider, "gpt-4o", { NYCODE_EXP_OPENAI_LOW_VERBOSITY: "1" });
		expect(request).toBeDefined();
		expect(verbosity(request)).toBeUndefined();
	});
});

describe.concurrent("checkpointShellChanges", () => {
	const SHELL = toolCall("bash", { command: "echo changed > a.txt" });
	/** A repository with a tracked a.txt, then one bash call that rewrites it. */
	async function shellEdit(
		box: Sandbox,
		llm: FakeLlm,
		startRpcWith: (a?: string[], e?: Record<string, string>) => Rpc,
		env?: Record<string, string>,
		experimental: object = {},
	) {
		box.setSettings({ permissions: { allow: ["Bash"] }, experimental });
		box.git("init");
		box.write("a.txt", "orig\n");
		box.git("add", "a.txt");
		box.git("commit", "-m", "init");
		llm.script(SHELL, reply("SHELL-DONE"));
		const rpc = startRpcWith([], env);
		await rpc.prompt("rewrite it with the shell");
		expect(readFileSync(join(box.work, "a.txt"), "utf8")).toBe("changed\n");
		return rpc;
	}
	/** The content of a.txt in every checkpoint of the shadow repo (the repo exists either way: a prompt makes a ref). */
	const shadowCopies = (box: Sandbox): string[] => {
		const root = join(box.agentDir, "checkpoints");
		if (!existsSync(root)) return [];
		const git = (dir: string, ...args: string[]): string =>
			execFileSync("git", [`--git-dir=${join(root, dir)}`, ...args], { encoding: "utf8" });
		return readdirSync(root).flatMap((dir) =>
			git(dir, "for-each-ref", "--format=%(refname)", "refs/nycode/checkpoints")
				.split("\n")
				.filter(Boolean)
				.filter((ref) => git(dir, "ls-tree", "-r", "--name-only", ref).split("\n").includes("a.txt"))
				.map((ref) => git(dir, "show", `${ref}:a.txt`)),
		);
	};

	test("J2-15 with the flag a file the shell changed enters the checkpoint, so /rewind has something to restore", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		await shellEdit(box, llm, startRpcWith, { NYCODE_EXP_CHECKPOINT_SHELL: "1" });
		expect(shadowCopies(box)).toContain("orig\n"); // the content from before the command, restorable by /rewind
	});

	test("J2-15 without the flag a bash change is not checkpointed", async ({ llm, box, startRpcWith }) => {
		await shellEdit(box, llm, startRpcWith);
		expect(shadowCopies(box)).toEqual([]);
	});

	test("J2-15 experimental.checkpointShellChanges in settings.json turns it on", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		await shellEdit(box, llm, startRpcWith, undefined, { checkpointShellChanges: true });
		expect(shadowCopies(box)).toContain("orig\n");
	});

	test("J2-15 the variable at 0 wins over the file", async ({ llm, box, startRpcWith }) => {
		await shellEdit(box, llm, startRpcWith, { NYCODE_EXP_CHECKPOINT_SHELL: "0" }, { checkpointShellChanges: true });
		expect(shadowCopies(box)).toEqual([]);
	});
});

describe.concurrent("subagent child flags", () => {
	const CHILD = "CHILD-TASK-EXP";
	const isChild = (r: RecordedRequest): boolean => userTexts(r).some((t) => t.includes(CHILD));
	const delegate = (extra: object = {}) =>
		toolCall("subagent", { agent: "general-purpose", task: `${CHILD} work`, ...extra });
	const cacheKey = (r: RecordedRequest | undefined): unknown => r?.body.prompt_cache_key;

	/** The fake provider sends prompt_cache_key whenever caching is on, so the routing key is visible in the body. */
	function sendCacheKey(box: Sandbox, llm: FakeLlm): void {
		const providers = fakeProviders(llm) as { fake: { models: object[] } };
		providers.fake.models = providers.fake.models.map((model) => ({
			...model,
			compat: { promptCacheKeyMode: "enabled" },
		}));
		box.writeAgent("models.json", JSON.stringify({ providers }));
	}

	test("J2-16 with the flag the child sends the root session id as prompt cache key", async ({ llm, box }) => {
		box.setSettings(HEADLESS_ALL_TOOLS);
		sendCacheKey(box, llm);
		llm.route((r) => (isChild(r) && toolResults(r).length === 0 ? reply("CHILD-DONE") : undefined));
		llm.script(delegate(), reply("PARENT-DONE"));
		const run = await runCli(box, ["-p", "delegate"], {
			env: { ...NO_RESPAWN, NYCODE_EXP_SUBAGENT_CACHE_AFFINITY: "1" },
		});
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		const parent = turns.find((r) => !isChild(r));
		const child = turns.find(isChild);
		expect(cacheKey(parent)).toEqual(expect.any(String));
		expect(cacheKey(child)).toBe(cacheKey(parent));
	});

	test("J2-16 without the flag the child routes with its own session id", async ({ llm, box }) => {
		box.setSettings(HEADLESS_ALL_TOOLS);
		sendCacheKey(box, llm);
		llm.route((r) => (isChild(r) && toolResults(r).length === 0 ? reply("CHILD-DONE") : undefined));
		llm.script(delegate(), reply("PARENT-DONE"));
		const run = await runCli(box, ["-p", "delegate"], { env: NO_RESPAWN });
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		const parent = turns.find((r) => !isChild(r));
		const child = turns.find(isChild);
		expect(cacheKey(child)).toEqual(expect.any(String));
		expect(cacheKey(child)).not.toBe(cacheKey(parent));
	});

	/** The child calls a tool on its first turn and, when it gets to answer again, says so; maxTurns is 1. */
	async function cappedChild(llm: FakeLlm, box: Sandbox, env: Record<string, string>) {
		box.setSettings(HEADLESS_ALL_TOOLS);
		box.write("a.txt", "x\n");
		llm.route((r) => {
			if (!isChild(r)) return undefined;
			return toolResults(r).length === 0 ? toolCall("read", { path: "a.txt" }) : reply("CHILD-SUMMARY-TEXT");
		});
		llm.script(delegate({ maxTurns: 1 }), reply("PARENT-DONE"));
		const run = await runCli(box, ["-p", "delegate"], { env: { ...NO_RESPAWN, ...env } });
		expect(run.code, run.stderr).toBe(0);
		return { child: llm.turns().filter(isChild), parentEnd: llm.turns().at(-1) as RecordedRequest };
	}

	test("J2-17 with the flag a child that reaches maxTurns takes one more turn to summarize, tools off", async ({
		llm,
		box,
	}) => {
		const { child, parentEnd } = await cappedChild(llm, box, { NYCODE_EXP_MAXTURNS_SUMMARY: "1" });
		expect(child).toHaveLength(2);
		expect(lastUserText(child[1] as RecordedRequest)).toContain("You have used all the turns this task allows");
		expect(toolResults(parentEnd).join("\n")).toContain("CHILD-SUMMARY-TEXT");
	});

	test("J2-17 without the flag the child is cut at maxTurns with no summary turn", async ({ llm, box }) => {
		const { child } = await cappedChild(llm, box, {});
		expect(child).toHaveLength(1);
		expect(JSON.stringify(llm.requests.map((r) => r.body.messages))).not.toContain("You have used all the turns");
	});

	test("J2-17 experimental.subagentMaxTurnsSummary in settings.json turns it on; the variable at 0 wins over the file", async ({
		llm,
		box,
	}) => {
		box.setSettings({ ...HEADLESS_ALL_TOOLS, experimental: { subagentMaxTurnsSummary: true } });
		box.write("a.txt", "x\n");
		llm.route((r) => {
			if (!isChild(r)) return undefined;
			return toolResults(r).length === 0 ? toolCall("read", { path: "a.txt" }) : reply("CHILD-SUMMARY-TEXT");
		});
		llm.script(delegate({ maxTurns: 1 }), reply("PARENT-DONE"));
		const byFile = await runCli(box, ["-p", "delegate"], { env: NO_RESPAWN });
		expect(byFile.code, byFile.stderr).toBe(0);
		expect(llm.turns().filter(isChild)).toHaveLength(2);
		llm.script(delegate({ maxTurns: 1 }), reply("PARENT-DONE"));
		const byEnv = await runCli(box, ["-p", "delegate"], { env: { ...NO_RESPAWN, NYCODE_EXP_MAXTURNS_SUMMARY: "0" } });
		expect(byEnv.code, byEnv.stderr).toBe(0);
		expect(llm.turns().filter(isChild)).toHaveLength(3); // the second run added one child request only
	});
});

describe.concurrent("instructionDiff", () => {
	const RELOADER =
		'export default function (nycode) {\n  nycode.registerCommand("reload-runtime", { description: "reload", handler: async (args, ctx) => { await ctx.reload(); return; } });\n}\n';
	const rules = (edit: string): string =>
		`${Array.from({ length: 60 }, (_, n) => `Rule number ${n}: keep the code tidy and the tests deterministic.`).join("\n")}\n${edit}\n`;

	/** A long AGENTS.md, one turn, one line edited, /reload, a second turn: the request of that second turn. */
	async function editedMidSession(llm: FakeLlm, box: Sandbox, rpc: () => Rpc): Promise<string> {
		box.writeAgent("extensions/reloader.js", RELOADER);
		box.write("AGENTS.md", rules("Last rule: OLD-LINE-TEXT."));
		llm.script(reply("one"), reply("two"));
		const session = rpc();
		await session.prompt("first");
		box.write("AGENTS.md", rules("Last rule: NEW-LINE-TEXT."));
		await session.prompt("/reload-runtime");
		await session.prompt("second");
		return JSON.stringify((llm.turns().at(-1) as RecordedRequest).body.messages);
	}

	// BUG-U (spec 0013, blocked): docs/settings.md promises a diff note when instruction files change mid-session, but after
	// /reload the CLI sends the edited file whole in the leading system message, with the default extensions (their
	// forced system prompt folds every system message into one head, prompt-loadout.ts installAgentForcedPromptProjection)
	// and with --no-extensions too. This test records what the model gets today; a fix makes it fail on purpose.
	test("J2-18 with the flag the reloaded file still reaches the model whole: the diff note never reaches the wire (BUG-U)", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const body = await editedMidSession(llm, box, () => startRpcWith([], { NYCODE_EXP_INSTRUCTION_DIFF: "1" }));
		expect(body).not.toContain("Here's the diff");
		expect(body).toContain("NEW-LINE-TEXT");
		expect(body).not.toContain("OLD-LINE-TEXT");
	});

	test("J2-18 without the flag no diff note is sent; the reloaded file reaches the model whole", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const body = await editedMidSession(llm, box, () => startRpcWith());
		expect(body).not.toContain("Here's the diff");
		expect(body).toContain("NEW-LINE-TEXT");
		expect(body).not.toContain("OLD-LINE-TEXT");
	});
});

describe.concurrent("background runs: forkNotice, compactRunsCheckpoint, runWaitHandoff", () => {
	const BG = "BG-CHILD-TASK";
	const ANSWER = "ANSWER-AFTER-NOTICE";
	const SESSION_SUMMARY = "## Goal\nEXP-SUMMARY-TEXT";
	const isBackgroundChild = (r: RecordedRequest): boolean => userTexts(r).some((t) => t.includes(`Task: ${BG}`));

	/** One turn that starts a background subagent whose model request never ends, so the run stays active. */
	async function withBackgroundRun(llm: FakeLlm, box: Sandbox, rpc: Rpc): Promise<void> {
		llm.route((r) => (isBackgroundChild(r) ? hang() : undefined));
		answerSummaries(llm, reply(SESSION_SUMMARY));
		llm.script(
			toolCall("subagent", { agent: "general-purpose", task: `${BG} wait`, background: true }),
			reply("STARTED"),
			reply("OLD-TURN"),
			reply(ANSWER),
		);
		await rpc.prompt("start the background run");
		await waitFor("the background child request", () => llm.requests.some(isBackgroundChild));
		void box;
	}
	const lastBody = (llm: FakeLlm): string =>
		JSON.stringify(
			llm
				.turns()
				.filter((r) => !isBackgroundChild(r))
				.at(-1)?.body.messages,
		);

	async function forkThenPrompt(llm: FakeLlm, box: Sandbox, rpc: Rpc): Promise<string> {
		await withBackgroundRun(llm, box, rpc);
		await rpc.prompt("a plain second prompt");
		const list = await rpc.request({ type: "get_fork_messages" });
		const [first] = dataOf(list).messages as { entryId: string }[];
		expect(await rpcKeepingFiles(rpc, { type: "fork", entryId: first?.entryId })).toMatchObject({ success: true });
		await rpc.prompt("after the fork");
		return lastBody(llm);
	}

	test("J2-19 with the flag a fork tells the model about the background runs still active", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const body = await forkThenPrompt(llm, box, startRpcWith([], { NYCODE_EXP_FORK_NOTICE: "1" }));
		expect(body).toContain("This session is a fork. 1 subagent run is still working from before the fork");
	});

	test("J2-19 without the flag the fork carries no notice", async ({ llm, box, startRpcWith }) => {
		expect(await forkThenPrompt(llm, box, startRpcWith())).not.toContain("This session is a fork");
	});

	async function compactThenPrompt(
		llm: FakeLlm,
		box: Sandbox,
		start: (args?: string[], env?: Record<string, string>) => Rpc,
		env?: Record<string, string>,
		experimental: object = {},
	): Promise<string> {
		box.setSettings({ compaction: { keepRecentTokens: 50 }, experimental });
		const session = start([], env);
		await withBackgroundRun(llm, box, session);
		await session.prompt("a plain second prompt ".repeat(20));
		const compacted = await session.request({ type: "compact" }, 60_000);
		expect(JSON.stringify(compacted)).toContain('"success":true');
		await session.prompt("after the compaction");
		return lastBody(llm);
	}

	test("J2-20 with the flag, after compaction the model gets the list of background runs still active", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const body = await compactThenPrompt(llm, box, startRpcWith, { NYCODE_EXP_COMPACT_RUNS: "1" });
		expect(body).toContain(` · general-purpose · running · ${BG} wait`);
		expect(body).toContain("This list of running subagents is newer than the compaction summary above");
	});

	test("J2-20 without the flag the compaction carries no run list", async ({ llm, box, startRpcWith }) => {
		const body = await compactThenPrompt(llm, box, startRpcWith);
		expect(body).toContain("EXP-SUMMARY-TEXT");
		expect(body).not.toContain("is newer than the compaction summary");
	});

	test("J2-20 experimental.compactRunsCheckpoint in settings.json turns it on; the variable at 0 wins over the file", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		expect(await compactThenPrompt(llm, box, startRpcWith, undefined, { compactRunsCheckpoint: true })).toContain(
			"<subagents>",
		);
	});

	test("J2-20 the variable at 0 wins over the file", async ({ llm, box, startRpcWith }) => {
		const body = await compactThenPrompt(
			llm,
			box,
			startRpcWith,
			{ NYCODE_EXP_COMPACT_RUNS: "0" },
			{ compactRunsCheckpoint: true },
		);
		expect(body).not.toContain("is newer than the compaction summary");
	});

	/** The `run wait` result after the shell run outlived a 1 s wait. */
	async function waitResult(llm: FakeLlm, box: Sandbox, rpc: Rpc): Promise<string> {
		void box;
		llm.route((r) => {
			const results = toolResults(r);
			if (results.length === 0) return undefined;
			const id = /iniciado (\S+)/.exec(results[0] ?? "")?.[1];
			if (results.length === 1) return toolCall("run", { action: "wait", id, timeout_s: 1 });
			return undefined;
		});
		llm.script(toolCall("run", { action: "start", command: "sleep 20" }), reply("WAITED"));
		await rpc.prompt("start a long command and wait for it");
		const last = llm.turns().at(-1) as RecordedRequest;
		return toolResults(last).at(-1) ?? "";
	}

	test("J2-21 with the flag a run wait that times out tells the model to stop waiting", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		box.setSettings({ permissions: { allow: ["Bash"] } });
		const result = await waitResult(llm, box, startRpcWith([], { NYCODE_EXP_RUN_WAIT_HANDOFF: "1" }));
		expect(result).toContain("ainda rodando após 1s; você será avisado quando terminar (novo turno)");
	});

	test("J2-21 without the flag the timed-out wait carries no handoff notice", async ({ llm, box, startRpcWith }) => {
		box.setSettings({ permissions: { allow: ["Bash"] } });
		const result = await waitResult(llm, box, startRpcWith());
		expect(result).toContain("ainda rodando após 1s");
		expect(result).not.toContain("você será avisado");
	});
});

void lastUserText;

void waitFor;
void reply;
void (undefined as RecordedRequest | undefined);
