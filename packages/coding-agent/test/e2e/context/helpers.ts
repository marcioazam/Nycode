// Shared by the context and settings scenarios: one headless run and the system prompt it sent.
import { expect } from "vitest";
import { type CliResult, runCli } from "../support/cli.ts";
import { type FakeLlm, type RecordedRequest, reply, systemText } from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import type { Sandbox } from "../support/sandbox.ts";

export { sessionTest as test } from "../sessions/session-helpers.ts";

/** A project whose `.nycode/settings.json` makes `--approve` enough to trust its Claude-shaped config. */
export const APPROVABLE = { ".nycode/settings.json": "{}\n" };

export interface PrintRun {
	run: CliResult;
	turn: RecordedRequest;
	system: string;
}

/** Runs `-p <prompt>` once (the model answers OK) and returns the last agent request and its system prompt. */
export async function printRun(
	box: Sandbox,
	llm: FakeLlm,
	args: string[] = [],
	env?: Record<string, string>,
	prompt = "hi",
): Promise<PrintRun> {
	llm.script(reply("OK"));
	const run = await runCli(box, [...args, "-p", prompt], { env });
	expect(run.code, run.stderr).toBe(0);
	const turn = llm.turns().at(-1);
	if (!turn) throw new Error("the model got no request");
	return { run, turn, system: systemText(turn) };
}

/** Writes each file under the work dir. */
export function writeWork(box: Sandbox, files: Record<string, string>): void {
	for (const [path, content] of Object.entries(files)) box.write(path, content);
}

/** Starts an RPC server on the sandbox, runs `body` and always closes it. */
export async function withRpc<T>(
	box: Sandbox,
	body: (rpc: Rpc) => Promise<T>,
	args: string[] = [],
	env?: Record<string, string>,
): Promise<T> {
	const rpc = startRpc(box, args, env);
	try {
		return await body(rpc);
	} finally {
		await rpc.close();
	}
}

type Rec = Record<string, unknown>;

/** The `message` of every `notify` request in `records`, in order. */
export const notices = (records: readonly Rec[]): string[] =>
	records.filter((r) => r.type === "extension_ui_request" && r.method === "notify").map((r) => String(r.message));

/** Sends a slash command (answered without a model run) and returns what it notified. */
export async function command(rpc: Rpc, text: string): Promise<string[]> {
	return notices(await rpc.prompt(text));
}
