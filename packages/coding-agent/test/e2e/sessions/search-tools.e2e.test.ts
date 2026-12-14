// The deferred search tools: memory_search, session_search, context_search and compaction_archive. Each is behind an
// experimental flag and is loaded by tool_search before the model calls it; the model calls it through the fake
// provider and the next request carries the tool result.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { runTools } from "../tools/helpers.ts";
import { answerSummaries, SCRIPTED_SUMMARY, sessionDirArgs, sessionFiles, sessionTest } from "./session-helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

const find = (query: string) => toolCall("tool_search", { query });
const TOOLS = ["--tools", "+tool_search"];

/** Settings of a headless run that keeps the memory tool, plus one experimental flag. */
const withFlag = (flag: string) => ({
	experimental: { [flag]: true },
	harness: { headless: { tools: "all" } },
});

describe("memory_search, session_search and context_search in print mode", () => {
	beforeEach(async () => {
		llm = await startFakeLlm();
		box = createSandbox({ llm });
	});

	afterEach(async () => {
		box.cleanup();
		await llm.close();
	});

	test("I3-8 memory_search finds a saved memory by its words and says when nothing matches", async () => {
		box.setSettings(withFlag("memorySearch"));
		const { turns, results } = await runTools(
			box,
			llm,
			[
				toolCall("memory", {
					action: "save",
					name: "deploy-notes",
					description: "How releases ship",
					content: "# Rollout\nThe release pipeline uses blue-green switching with canaryquartz checks.",
				}),
				find("search saved memories"),
				toolCall("memory_search", { query: "canaryquartz" }),
				toolCall("memory_search", { query: "nonexistentzebra" }),
				toolCall("memory_search", { query: "ab" }),
			],
			TOOLS,
		);
		// The tool is deferred: absent from the first request, offered after tool_search.
		expect(turns[0] && toolNames(turns[0])).not.toContain("memory_search");
		expect(turns[2] && toolNames(turns[2])).toContain("memory_search");
		expect(results[2]).toMatch(/^deploy-notes#Rollout \(1 hits\): .*\[canaryquartz\]/);
		expect(results[3]).toBe("No memory matches.");
		expect(results[4]).toBe("No memory matches.");
	});

	test("I3-8 without the flag memory_search is not registered", async () => {
		box.setSettings({ harness: { headless: { tools: "all" } } });
		llm.script(find("search saved memories"), reply("NO-MEMORY-SEARCH"));
		const run = await runCli(box, ["-p", "go", ...TOOLS]);
		expect(run.code, run.stderr).toBe(0);
		const second = llm.turns()[1];
		expect(second && toolNames(second)).not.toContain("memory_search");
	});

	test("I3-9 session_search finds an earlier session of the sandbox and nothing for an unknown word", async () => {
		box.setSettings(withFlag("sessionSearch"));
		llm.script(reply("FIRST-REPLY-ZEBRAQUARTZ"));
		const first = await runCli(box, [...sessionDirArgs(box), "-p", "remember the zebraquartz incident"]);
		expect(first.code, first.stderr).toBe(0);
		const [file] = sessionFiles(box.sessions);
		expect(file).toBeDefined();

		const { results } = await runTools(
			box,
			llm,
			[
				find("search earlier sessions"),
				toolCall("session_search", { query: "zebraquartz" }),
				toolCall("session_search", { query: "unknownwombat" }),
			],
			[...sessionDirArgs(box), ...TOOLS],
		);
		expect(results[1]).toContain(`${file}#`);
		expect(results[1]).toMatch(/\(user\): .*\[zebraquartz\]/);
		expect(results[1]).toMatch(/\(assistant\): .*ZEBRAQUARTZ/i);
		expect(results[2]).toBe("No matches in earlier sessions.");
	});

	test("I3-10 context_search finds the middle of a large tool output that the model only saw cut", async () => {
		box.setSettings(withFlag("contextIndex"));
		const lines = Array.from({ length: 800 }, (_, i) => `filler row ${i}`);
		lines[400] = "the needle is needlequartz7421 here";
		box.write("big.txt", `${lines.join("\n")}\n`);
		const { results } = await runTools(
			box,
			llm,
			[
				toolCall("read", { path: "big.txt" }),
				find("search indexed tool output"),
				toolCall("context_search", { query: "needlequartz7421" }),
				toolCall("context_search", { query: "needlequartz7421", handle: "ctx-9" }),
				toolCall("context_search", { query: "wombatabsent" }),
			],
			TOOLS,
		);
		expect(results[0]).toContain("[context index:");
		expect(results[0]).toContain("indexed as ctx-1");
		expect(results[0]).not.toContain("needlequartz7421 here");
		expect(results[2]).toMatch(/^--- ctx-1 \(read\) chunk \d+ ---\n/);
		expect(results[2]).toContain("the needle is needlequartz7421 here");
		expect(results[3]).toBe(
			"Handle ctx-9 is not indexed in this session: it never existed, or it came from before a resume, fork or reload (the index lives in memory and starts empty after them). Run the tool that produced it again to see that output.",
		);
		expect(results[4]).toBe("No indexed output matches.");
	});
});

describe.concurrent("compaction_archive", () => {
	const SETTINGS = { compaction: { keepRecentTokens: 50 }, experimental: { layeredCompaction: true } };
	const PROMPTS = ["alpha question ".repeat(10), "beta question ".repeat(10), "gamma question ".repeat(10)];
	/** The result of the last tool call of the model's last request. */
	const lastResult = (server: FakeLlm): string | undefined => {
		const last = server.turns().at(-1);
		return last ? toolResults(last).at(-1) : undefined;
	};

	sessionTest(
		"I3-11 searches the messages a compaction summarized, writes a block to a file and reports misses",
		async ({ llm: server, box: sandbox }) => {
			sandbox.setSettings(SETTINGS);
			// The block file goes under TMPDIR: keep it inside the sandbox.
			const tmp = join(sandbox.root, "tmp");
			mkdirSync(tmp);
			const rpc = startRpc(sandbox, TOOLS, { TMPDIR: tmp });
			try {
				answerSummaries(server, reply(SCRIPTED_SUMMARY));
				server.script(reply("A1 ".repeat(40)), reply("B1 ".repeat(40)), reply("C1 ".repeat(40)));
				for (const prompt of PROMPTS) await rpc.prompt(prompt);
				expect(await rpc.request({ type: "compact" }, 60_000)).toMatchObject({ success: true });

				server.script(
					find("search the compaction archive"),
					toolCall("compaction_archive", { query: "alpha question" }),
					toolCall("compaction_archive", { query: "wombatabsent" }),
					toolCall("compaction_archive", { block: "nope" }),
					reply("ARCHIVE-DONE"),
				);
				await rpc.prompt("what did alpha say?");
				const last = server.turns().at(-1);
				const results = last ? toolResults(last) : [];
				const hit = /^(b[0-9a-z]+-[0-9a-f]{6})#0 \[user\] alpha question alpha question/.exec(results[1] ?? "");
				expect(hit, results[1]).not.toBeNull();
				const block = hit?.[1] ?? "";
				expect(results[2]).toBe(`No archived message matches. Blocks: ${block} (4)`);
				expect(results[3]).toBe(`No archived block nope. Blocks: ${block}`);

				server.script(toolCall("compaction_archive", { block }), reply("BLOCK-DONE"));
				await rpc.prompt("write that block out");
				const written = new RegExp(
					`^Block ${block} \\(4 messages\\) written to (\\S+); read it with read\\.$`,
				).exec(lastResult(server) ?? "");
				expect(written, lastResult(server)).not.toBeNull();
				const file = written?.[1] ?? "";
				expect(file.startsWith(`${tmp}/`)).toBe(true);
				expect(readFileSync(file, "utf8")).toContain("alpha question");
			} finally {
				await rpc.close();
			}
		},
	);

	sessionTest("I3-11 before any compaction the archive is empty", async ({ llm: server, box: sandbox }) => {
		sandbox.setSettings(SETTINGS);
		const rpc = startRpc(sandbox, TOOLS);
		try {
			server.script(
				find("search the compaction archive"),
				toolCall("compaction_archive", { query: "alpha" }),
				reply("EMPTY-DONE"),
			);
			await rpc.prompt("anything");
			expect(lastResult(server)).toBe("No compaction has been archived in this session yet.");
		} finally {
			await rpc.close();
		}
	});
});
