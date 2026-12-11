// Shared by the tool and permission scenarios: run one scripted tool conversation and check the run carried on.
import { expect } from "vitest";
import { type CliResult, runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	type FakeStep,
	type RecordedRequest,
	reply,
	toolNames,
	toolResults,
} from "../support/fake-llm.ts";
import type { Sandbox } from "../support/sandbox.ts";

/** Settings that let the model write, edit and run shell commands without a permission prompt (none exists in -p). */
export const ALLOW_MUTATIONS = { permissions: { allow: ["Write", "Edit", "Bash"] } };

export const FINAL = "TOOL-RUN-FINAL";

export interface ToolRun {
	run: CliResult;
	turns: RecordedRequest[];
	/** Tool results the model saw in its last request, in call order. */
	results: string[];
}

/**
 * Scripts `steps` (tool calls) followed by a final text reply, runs `-p` with `args`, and checks the run went on after
 * the last tool result: exit 0, the final reply printed, one model request per step plus the final one.
 */
export async function runTools(
	box: Sandbox,
	llm: FakeLlm,
	steps: FakeStep[],
	args: string[] = [],
	env?: Record<string, string>,
): Promise<ToolRun> {
	const before = llm.turns().length; // a test may call runTools more than once
	llm.script(...steps, reply(FINAL));
	const run = await runCli(box, [...args, "-p", "go"], { env });
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain(FINAL);
	const turns = llm.turns().slice(before);
	expect(turns).toHaveLength(steps.length + 1);
	expect(llm.unscripted).toHaveLength(0);
	const last = turns.at(-1);
	if (!last) throw new Error("the model got no request");
	return { run, turns, results: toolResults(last) };
}

/** The tool names the model was offered in its first request. */
export function offeredTools(run: ToolRun): string[] {
	const first = run.turns[0];
	if (!first) throw new Error("the model got no request");
	return toolNames(first);
}
