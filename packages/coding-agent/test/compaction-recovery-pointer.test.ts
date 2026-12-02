import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type AssistantMessage, createAssistantMessageEventStream, fauxAssistantMessage } from "@nycode/ai";
import { afterEach, describe, expect, it } from "vitest";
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

	async function run(experimental: Record<string, boolean>, onDisk: boolean) {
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
		for (let i = 0; i < 2; i++) {
			ids.push(sessionManager.appendMessage({ role: "user", content: `question ${i}`, timestamp: 1000 + i * 2 }));
			const assistant: AssistantMessage = {
				...fauxAssistantMessage(`answer ${i}`, { stopReason: "stop", timestamp: 1001 + i * 2 }),
				api: model.api,
				provider: model.provider,
				model: model.id,
				usage,
			};
			ids.push(sessionManager.appendMessage(assistant));
		}
		harness.session.agent.state.messages = sessionManager.buildSessionContext().messages;
		const payloads: string[] = [];
		harness.session.agent.streamFunction = (m, context) => {
			payloads.push(JSON.stringify(context));
			const stream = createAssistantMessageEventStream();
			queueMicrotask(() => {
				const message = {
					...fauxAssistantMessage("the summary"),
					api: m.api,
					provider: m.provider,
					model: m.id,
					usage,
				};
				stream.push({ type: "done", reason: "stop", message });
			});
			return stream;
		};
		const result = await harness.session.compact();
		await harness.session.prompt("next");
		return { result, ids, payloads, dir, sessionManager, file: sessionManager.getSessionFile() };
	}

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
});
