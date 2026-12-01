// What runs before a goal's LLM verdict: the idle-turn count (`--max-idle-turns`) and the trusted verify command
// (`--verify`). A failed verify sends the goal back to work with the failure, without an evaluator call; too many idle
// turns pause the goal. Otherwise the evaluator (or the `--audit` auditor) judges, told what the verify command said.
import { turnMadeProgress } from "./progress.ts";
import { runVerifyCommand, verifyReport } from "./verify.ts";

export type GoalPrecheck =
	| { kind: "evaluate"; facts?: string }
	| { kind: "continue"; reason: string }
	| { kind: "pause"; reason: string };

export interface GoalCheckOptions {
	readonly maxIdleTurns?: number;
	readonly verify?: string;
}

/** The precheck for the run that just ended, and the idle-turn count after it. */
export async function goalPrecheck(
	options: GoalCheckOptions | undefined,
	runMessages: readonly { role?: string; content?: unknown }[],
	idleTurns: number,
	cwd: string,
	signal?: AbortSignal,
): Promise<{ result: GoalPrecheck; idleTurns: number }> {
	const idle = turnMadeProgress(runMessages) ? 0 : idleTurns + 1;
	if (options?.maxIdleTurns !== undefined && idle >= options.maxIdleTurns)
		return {
			result: {
				kind: "pause",
				reason: `${idle} turns in a row without progress (only reading, searching or talking; --max-idle-turns ${options.maxIdleTurns})`,
			},
			idleTurns: idle,
		};
	const outcome = await runVerifyCommand(options?.verify, cwd, { ...(signal ? { signal } : {}) });
	const facts = verifyReport(outcome);
	if (outcome.kind === "failed")
		return { result: { kind: "continue", reason: facts ?? "verify command failed" }, idleTurns: idle };
	return { result: facts ? { kind: "evaluate", facts } : { kind: "evaluate" }, idleTurns: idle };
}
