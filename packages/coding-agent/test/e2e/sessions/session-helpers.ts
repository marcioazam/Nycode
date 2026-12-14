// Shared helpers of the session scenarios: session files on disk, the HTML export payload, RPC commands that answer
// the git-checkpoint dialog, and the summary requests of compaction.
import { type Dirent, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "vitest";
import { jsonLines, waitFor } from "../support/cli.ts";
import {
	type FakeLlm,
	type FakeStep,
	lastUserText,
	type RecordedRequest,
	startFakeLlm,
	systemText,
	userTexts,
} from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

/** Every `.jsonl` file under `dir`, recursively (sessions are grouped by working directory below the default dir). */
export function sessionFiles(dir: string): string[] {
	let entries: Dirent[];
	try {
		entries = readdirSync(dir, { withFileTypes: true });
	} catch {
		return [];
	}
	return entries.flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return sessionFiles(path);
		return entry.name.endsWith(".jsonl") ? [path] : [];
	});
}

/** The records of a session file: the header first, then the entries. */
export const readSession = (path: string): Record<string, unknown>[] => jsonLines(readFileSync(path, "utf8"));

/** The session data an exported HTML page embeds (base64 JSON in `#session-data`), decoded to text. */
export function exportedSessionData(html: string): string {
	const match = /<script id="session-data" type="application\/json">([^<]*)<\/script>/.exec(html);
	if (!match?.[1]) throw new Error("the exported HTML has no #session-data payload");
	return Buffer.from(match[1], "base64").toString("utf8");
}

/** The response `data` object of an RPC response. */
export const dataOf = (response: Record<string, unknown>): Record<string, unknown> =>
	(response.data ?? {}) as Record<string, unknown>;

/** `sessionFile` of the current `get_state`. */
export async function sessionFileOf(rpc: Rpc): Promise<string> {
	return String(dataOf(await rpc.request({ type: "get_state" })).sessionFile);
}

let sequence = 0;

/**
 * Sends an RPC command that may raise the git-checkpoint "restore the files?" dialog (fork, tree) and answers it
 * "no, keep the files", then resolves with the command's response.
 */
export function rpcKeepingFiles(rpc: Rpc, command: Record<string, unknown>): Promise<Record<string, unknown>> {
	sequence++;
	const id = `sessions-${sequence}`;
	const from = rpc.proc.records.length;
	rpc.proc.send({ ...command, id });
	const answered = new Set<unknown>();
	return waitFor(`response to ${String(command.type)}`, () => {
		const records = rpc.proc.records.slice(from);
		for (const record of records) {
			const isDialog = record.type === "extension_ui_request" && record.method === "select";
			if (!isDialog || answered.has(record.id) || !String(record.title).startsWith("Restaurar os arquivos"))
				continue;
			answered.add(record.id);
			const options = Array.isArray(record.options) ? record.options : [];
			rpc.proc.send({ type: "extension_ui_response", id: record.id, value: options[1] });
		}
		return records.find((record) => record.type === "response" && record.id === id);
	});
}

/** True for the model request of a compaction summary (history, update or split-turn prefix prompt). */
export function isSummaryRequest(request: RecordedRequest): boolean {
	return (
		/context checkpoint summary|earlier context from an ongoing conversation|NEW conversation messages to incorporate/.test(
			lastUserText(request),
		) || systemText(request).includes("context summarization assistant")
	);
}

/** A reply that reports `input` prompt tokens, so the context size the session sees crosses a threshold. */
export const withUsage = <T extends { usage?: { input: number; output: number } }>(step: T, input: number): T => ({
	...step,
	usage: { input, output: 10 },
});

/**
 * `test` with a private fake provider and sandbox per test (fixtures), so the tests of a file can run concurrently:
 * the scenarios are dominated by CLI start-up time, not by CPU.
 */
export const sessionTest = test.extend<{ llm: FakeLlm; box: Sandbox }>({
	// biome-ignore lint/correctness/noEmptyPattern: vitest requires a destructuring pattern as the first argument
	llm: async ({}, use) => {
		const llm = await startFakeLlm();
		await use(llm);
		await llm.close();
	},
	box: async ({ llm }, use) => {
		const box = createSandbox({ llm });
		await use(box);
		box.cleanup();
	},
});

/** `--session-dir` pointing at the sandbox's session directory. */
export const sessionDirArgs = (box: Sandbox): string[] => ["--session-dir", box.sessions];

/** The user messages the last agent request carried (the loaded history plus the new prompt). */
export function lastHistory(llm: FakeLlm): string[] {
	const last = llm.turns().at(-1);
	return last ? userTexts(last) : [];
}

/** `sessionTest` plus an RPC server started on the sandbox as it is when the test first asks for `rpc`. */
export const rpcTest = sessionTest.extend<{ rpc: Rpc }>({
	rpc: async ({ box }, use) => {
		const rpc = startRpc(box);
		await use(rpc);
		await rpc.close();
	},
});

/** Answers every compaction summary request with `step` (and never consumes the script). */
export function answerSummaries(llm: FakeLlm, step: FakeStep): void {
	llm.route((request) => (isSummaryRequest(request) ? step : undefined));
}

/** The summary text the scripted summarizer returns. */
export const SCRIPTED_SUMMARY = "## Goal\nSCRIPTED-SUMMARY-TEXT";

/** Records of the compaction lifecycle (`compaction_start` and `compaction_end`) in stream order. */
export const compactionEvents = (records: readonly Record<string, unknown>[]): Record<string, unknown>[] =>
	records.filter((record) => record.type === "compaction_start" || record.type === "compaction_end");
