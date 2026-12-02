import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type AssistantMessage, createAssistantMessageEventStream, fauxAssistantMessage } from "@nycode/ai";
import { afterEach, describe, expect, it } from "vitest";
import type { CompactionResult } from "../src/core/compaction/compaction.ts";
import { withRecoveryPointer } from "../src/core/compaction/utils.ts";
import type { SessionMessageEntry } from "../src/core/session-manager.ts";
import { SessionManager } from "../src/core/session-manager.ts";
import { createHarness, type Harness } from "./suite/harness.ts";

// Finding 19, item 1 (experimental.compactionRecoveryPointer): the compaction summary ends with a pointer to the
// session log. Off, nothing changes: the summary and every provider payload equal the ones without the feature.
const usage = {
	input: 10,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
	totalTokens: 10,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

interface AutoCompaction {
	_runAutoCompaction: (reason: "overflow" | "threshold", willRetry: boolean) => Promise<boolean>;
	_precompute: { take: () => CompactionResult };
}

describe("compaction recovery pointer", () => {
	const harnesses: Harness[] = [];
	const dirs: string[] = [];
	afterEach(() => {
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
		while (dirs.length > 0) rmSync(dirs.pop() as string, { recursive: true });
	});

	// Strips what differs between two runs of the same scenario: temp paths, timestamps, faux api ids and uuids.
	const normalize = (text: string, dir: string) =>
		text
			.replaceAll(dir, "<dir>")
			.replace(/nycode-suite-[\w-]+/g, "<suite>")
			.replace(/"timestamp":\d+/g, '"timestamp":0')
			.replace(/faux:\d+:\w+/g, "faux")
			.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, "<id>");

	const POINTER = /Session log: [^"\n]*?Read it for details the summary dropped\./;
	const pointerLine = (file: string | undefined, first: string, last: string) =>
		`Session log: ${file}; summarized entries: ${first}..${last}. Read it for details the summary dropped.`;

	// `pairs` user/assistant exchanges, plus `extraAssistant` more assistant entries ending the last turn (a split turn).
	async function setup(experimental: Record<string, boolean>, onDisk: boolean, pairs = 2, extraAssistant = 0) {
		const dir = mkdtempSync(join(tmpdir(), "nycode-pointer-"));
		dirs.push(dir);
		const sessionManager = onDisk ? SessionManager.create(dir, dir) : SessionManager.inMemory(dir);
		const harness = await createHarness({
			sessionManager,
			settings: { compaction: { keepRecentTokens: 1 }, experimental },
		});
		harnesses.push(harness);
		const model = harness.getModel();
		const ids: string[] = [];
		let clock = 1000;
		const addAssistant = (text: string) => {
			const assistant: AssistantMessage = {
				...fauxAssistantMessage(text, { stopReason: "stop", timestamp: clock++ }),
				api: model.api,
				provider: model.provider,
				model: model.id,
				usage,
			};
			ids.push(sessionManager.appendMessage(assistant));
		};
		const addPairs = (count: number) => {
			for (let i = 0; i < count; i++) {
				ids.push(
					sessionManager.appendMessage({ role: "user", content: `question ${ids.length}`, timestamp: clock++ }),
				);
				addAssistant(`answer ${ids.length}`);
			}
		};
		addPairs(pairs);
		for (let i = 0; i < extraAssistant; i++) addAssistant(`more ${i}`);
		harness.session.agent.state.messages = sessionManager.buildSessionContext().messages;
		const payloads: string[] = [];
		harness.session.agent.streamFunction = (m, context) => {
			const payload = JSON.stringify(context);
			payloads.push(payload);
			// An update summarization carries the previous summary forward, pointer line included (like the model does).
			const carried = payload.includes("<previous-summary>") ? payload.match(POINTER)?.[0] : undefined;
			const stream = createAssistantMessageEventStream();
			queueMicrotask(() => {
				const message = {
					...fauxAssistantMessage(carried ? `the summary\n\n${carried}` : "the summary"),
					api: m.api,
					provider: m.provider,
					model: m.id,
					usage,
				};
				stream.push({ type: "done", reason: "stop", message });
			});
			return stream;
		};
		return { harness, sessionManager, ids, payloads, dir, addPairs, file: sessionManager.getSessionFile() };
	}

	async function run(experimental: Record<string, boolean>, onDisk: boolean) {
		const { harness, ids, payloads, dir, sessionManager, file } = await setup(experimental, onDisk);
		const result = await harness.session.compact();
		await harness.session.prompt("next");
		return { result, ids, payloads, dir, sessionManager, file };
	}

	const lastCompaction = (sessionManager: SessionManager) => {
		const entry = sessionManager.getEntries().findLast((e) => e.type === "compaction");
		if (entry?.type !== "compaction") throw new Error("no compaction entry");
		return entry;
	};

	it("on: the summary ends with the log path and the summarized entry ids", async () => {
		const { result, ids, file, sessionManager } = await run({ compactionRecoveryPointer: true }, true);
		expect(file).toBeTruthy();
		const keptIndex = ids.indexOf(result.firstKeptEntryId);
		expect(keptIndex).toBeGreaterThan(0);
		const line = `Session log: ${file}; summarized entries: ${ids[0]}..${ids[keptIndex - 1]}. Read it for details the summary dropped.`;
		expect(result.summary.endsWith(`\n\n${line}`)).toBe(true);
		const stored = sessionManager.getEntries().find((entry) => entry.type === "compaction");
		expect(stored?.type === "compaction" && stored.summary.endsWith(line)).toBe(true);
	});

	it("off: the summary and the provider payloads are the same as without the feature", async () => {
		const off = await run({ compactionRecoveryPointer: false }, true);
		const absent = await run({}, true);
		const clean = (r: Awaited<ReturnType<typeof run>>) =>
			[r.result.summary, ...r.payloads].map((text) => normalize(text, r.dir));
		expect(off.result.summary).not.toContain("Session log:");
		expect(off.payloads.join("")).not.toContain("Session log:");
		expect(clean(off)).toEqual(clean(absent));
	});

	it("on: only the pointer line differs in the payloads", async () => {
		const off = await run({}, true);
		const on = await run({ compactionRecoveryPointer: true }, true);
		const strip = (r: Awaited<ReturnType<typeof run>>) =>
			r.payloads.map((p) =>
				normalize(p.replace(/\\n\\nSession log: [^"]*?Read it for details the summary dropped\./g, ""), r.dir),
			);
		expect(on.payloads.join("")).toContain("Session log:");
		expect(strip(on)).toEqual(strip(off));
	});

	it("on, in-memory session: no line", async () => {
		const { result, payloads } = await run({ compactionRecoveryPointer: true }, false);
		expect(result.summary).not.toContain("Session log:");
		expect(payloads.join("")).not.toContain("Session log:");
	});

	it("on, auto (threshold) compaction: the stored summary ends with the pointer", async () => {
		const { harness, ids, file, sessionManager } = await setup({ compactionRecoveryPointer: true }, true);
		await (harness.session as unknown as AutoCompaction)._runAutoCompaction("threshold", false);
		const stored = lastCompaction(sessionManager);
		const keptIndex = ids.indexOf(stored.firstKeptEntryId);
		expect(keptIndex).toBeGreaterThan(0);
		expect(stored.summary.endsWith(`\n\n${pointerLine(file, ids[0], ids[keptIndex - 1])}`)).toBe(true);
	});

	it("on, repeated compaction: exactly one pointer line, covering the whole history", async () => {
		const { harness, ids, file, sessionManager, addPairs } = await setup({ compactionRecoveryPointer: true }, true);
		await harness.session.compact();
		const firstKept = lastCompaction(sessionManager).firstKeptEntryId;
		addPairs(2);
		harness.session.agent.state.messages = sessionManager.buildSessionContext().messages;
		await harness.session.compact();
		const second = lastCompaction(sessionManager);
		expect(second.firstKeptEntryId).not.toBe(firstKept);
		// The previous summary (with its line) went to the model, and only the new line is stored.
		expect(second.summary.match(/Session log:/g)).toHaveLength(1);
		const keptIndex = ids.indexOf(second.firstKeptEntryId);
		expect(second.summary.endsWith(`\n\n${pointerLine(file, ids[0], ids[keptIndex - 1])}`)).toBe(true);
	});

	it("on, split turn: the range ends before the first kept entry, turn prefix included", async () => {
		const { harness, ids, file, sessionManager } = await setup({ compactionRecoveryPointer: true }, true, 2, 1);
		const result = await harness.session.compact();
		// Entries: u0 a0 u1 a1 a1b; the cut falls on a1b, inside the turn that starts at u1.
		expect(result.firstKeptEntryId).toBe(ids[4]);
		expect(lastCompaction(sessionManager).summary.endsWith(`\n\n${pointerLine(file, ids[0], ids[3])}`)).toBe(true);
	});

	it("on, precompute: the range follows the summary's own first kept entry, not the current preparation", async () => {
		const { harness, ids, file, sessionManager } = await setup({ compactionRecoveryPointer: true }, true);
		const session = harness.session as unknown as AutoCompaction;
		// A background summary prepared earlier: it kept from u1 (ids[2]), while the current cut would keep ids[3].
		session._precompute.take = () => ({
			summary: "stale summary",
			firstKeptEntryId: ids[2],
			tokensBefore: 1,
			details: {},
		});
		await session._runAutoCompaction("threshold", false);
		const stored = lastCompaction(sessionManager);
		expect(stored.firstKeptEntryId).toBe(ids[2]);
		expect(stored.summary).toBe(`stale summary\n\n${pointerLine(file, ids[0], ids[1])}`);
	});

	// CodeQL js/polynomial-redos: a leading `\n*` before a multiline `^` backtracked over every newline run.
	it("strips pointer lines in linear time on a summary with a long run of newlines", () => {
		const entry = (id: string, parentId: string | null): SessionMessageEntry => ({
			type: "message",
			id,
			parentId,
			timestamp: new Date(0).toISOString(),
			message: { role: "user", content: id, timestamp: 0 },
		});
		const summary = `head${"\n".repeat(200_000)}tail`;

		const result = withRecoveryPointer(summary, undefined, "/s.jsonl", [entry("a", null), entry("b", "a")], "b");

		expect(result).toBe(`${summary}\n\n${pointerLine("/s.jsonl", "a", "a")}`);
	}, 5_000);
});
