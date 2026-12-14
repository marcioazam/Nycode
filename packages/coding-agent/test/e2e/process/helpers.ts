// Shared pieces of the process, git and task scenarios (E2-*): tool results from event streams, dynamic scripts that
// need an id the tool printed, and a /proc probe for the commands a scenario started.
import { readdirSync, readFileSync } from "node:fs";
import { type FakeLlm, type FakeStep, type RecordedRequest, toolResults } from "../support/fake-llm.ts";

export type Rec = Record<string, unknown>;

/** `harness.headless.lean` hides run, task_stop, todo, memory and subagent in -p; "all" keeps them. */
export const HEADLESS_ALL = { harness: { headless: { tools: "all" } } };

/** Lets the model write, edit and run shell commands without a permission prompt. */
export const ALLOW_MUTATIONS = { permissions: { allow: ["Write", "Edit", "Bash"] } };

export interface ToolEnd {
	name: string;
	isError: boolean;
	text: string;
}

/** The `tool_execution_end` events of a JSON or RPC event stream, with the result text joined. */
export function toolEnds(records: readonly Rec[]): ToolEnd[] {
	return records
		.filter((r) => r.type === "tool_execution_end")
		.map((r) => {
			const content = (r.result as { content?: Array<{ type?: string; text?: string }> } | undefined)?.content ?? [];
			return {
				name: String(r.toolName),
				isError: r.isError === true,
				text: content.map((part) => (part.type === "text" ? (part.text ?? "") : "")).join("\n"),
			};
		});
}

/** The `message` of every `notify` request an extension sent over RPC. */
export const notices = (records: readonly Rec[]): string[] =>
	records.filter((r) => r.type === "extension_ui_request" && r.method === "notify").map((r) => String(r.message));

/**
 * Scripts a conversation whose later tool calls need an id printed by the first call's result: `start` goes out first,
 * then each `then` step is built from the id `idPattern` (one capture group) finds in the latest tool results.
 * The last `then` step is usually the final reply. Background requests (session title) never use a step.
 */
export function followId(
	llm: FakeLlm,
	start: FakeStep,
	idPattern: RegExp,
	then: Array<(id: string) => FakeStep>,
): void {
	let served = 0;
	llm.route((request) => {
		if (request.background) return undefined;
		const index = served++;
		if (index === 0) return start;
		const id = idPattern.exec(toolResults(request).join("\n"))?.[1];
		const step = then[index - 1];
		return step && id ? step(id) : undefined;
	});
}

/** Pids of the live processes whose command line contains `marker` (read from /proc, Linux only). */
export function liveCommands(marker: string): number[] {
	const pids: number[] = [];
	for (const name of readdirSync("/proc")) {
		const pid = Number(name);
		if (!Number.isInteger(pid) || pid === process.pid) continue;
		try {
			const cmdline = readFileSync(`/proc/${name}/cmdline`, "latin1");
			if (cmdline.includes(marker) && !readFileSync(`/proc/${name}/stat`, "latin1").includes(") Z ")) pids.push(pid);
		} catch {
			// Exited meanwhile.
		}
	}
	return pids;
}

/** The agent's `index`-th model request (negative counts from the end); fails the test when it is missing. */
export function turnAt(llm: FakeLlm, index: number): RecordedRequest {
	const turn = llm.turns().at(index);
	if (!turn) throw new Error(`the model got ${llm.turns().length} requests, none at ${index}`);
	return turn;
}

/**
 * Scripts the model's requests in order, each step built from every tool result it has seen so far (joined with
 * newlines): for calls whose arguments depend on what an earlier tool printed. Background requests never use a step.
 */
export function scriptBy(llm: FakeLlm, steps: Array<(seen: string) => FakeStep>): void {
	let served = 0;
	llm.route((request) => {
		if (request.background) return undefined;
		return steps[served++]?.(toolResults(request).join("\n"));
	});
}
