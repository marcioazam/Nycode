// Shared by the G3 flag scenarios: the per-test fixtures and one-shot headless runs.
import { expect } from "vitest";
import { sessionTest } from "../sessions/session-helpers.ts";
import { type CliResult, runCli } from "../support/cli.ts";
import { type FakeLlm, type RecordedRequest, reply, systemText, userTexts } from "../support/fake-llm.ts";
import type { Sandbox } from "../support/sandbox.ts";
import { createSandbox } from "../support/sandbox.ts";

export { sessionTest as test };

/** `test` whose sandbox work dir is a git repository with one commit. */
export const gitTest = sessionTest.extend<{ box: Sandbox }>({
	box: async ({ llm }, use) => {
		const box = createSandbox({ llm, git: true });
		await use(box);
		box.cleanup();
	},
});

export interface Asked {
	run: CliResult;
	/** The agent request this run sent last. */
	turn: RecordedRequest;
	/** System prompt and every user text of that request, joined: where instruction text may land. */
	prompt: string;
}

/** Runs `-p <prompt>` once against one scripted reply and returns the request that run sent. */
export async function ask(
	box: Sandbox,
	llm: FakeLlm,
	args: string[] = [],
	options: { env?: Record<string, string>; prompt?: string; code?: number } = {},
): Promise<Asked> {
	const before = llm.turns().length;
	llm.script(reply("ACK"));
	const run = await runCli(box, [...args, "-p", options.prompt ?? "hi"], { env: options.env });
	expect(run.code, run.stderr).toBe(options.code ?? 0);
	const turn = llm.turns()[before];
	if (!turn) throw new Error(`the run sent no model request\n${run.stderr}`);
	return { run, turn, prompt: `${systemText(turn)}\n${userTexts(turn).join("\n")}` };
}

/** The markers of `markers` that appear in `text`, in order. */
export const found = (text: string, markers: readonly string[]): string[] => markers.filter((m) => text.includes(m));
