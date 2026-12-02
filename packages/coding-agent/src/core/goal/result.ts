/**
 * How a `/goal` ended, read from the goal's own transcript messages, for the exit code of `nycode -p "/goal ..."`.
 * Exit codes: met 0, impossible 3, budget or time exhausted 6; a paused goal (still set) keeps the run's code.
 */

/** Custom message type the goal's transcript lines (kickoff, verdicts, check-ins) carry. */
export const GOAL_MESSAGE = "goal";

export type GoalResultState = "met" | "impossible" | "budget" | "paused";

export interface GoalResult {
	state: GoalResultState;
	/** Turns the evaluator judged. */
	iterations: number;
}

export const GOAL_IMPOSSIBLE_EXIT_CODE = 3;
export const GOAL_BUDGET_EXIT_CODE = 6;

/** The shape of the goal extension's message details that this reads (`GoalMessageDetails` in `goal-ui.ts`). */
interface GoalDetails {
	kind: string;
	cause?: "impossible" | "budget";
	turn?: number;
	summary?: { iterations: number };
}

interface TranscriptMessage {
	role: string;
	customType?: string;
	details?: unknown;
}

/** The last goal outcome in `messages`; undefined when no goal was set or it was cleared. */
export function goalResultFromMessages(messages: readonly TranscriptMessage[]): GoalResult | undefined {
	let result: GoalResult | undefined;
	for (const message of messages) {
		if (message.role !== "custom" || message.customType !== GOAL_MESSAGE) continue;
		const details = message.details as GoalDetails | undefined;
		switch (details?.kind) {
			case "set":
				result = { state: "paused", iterations: 0 };
				break;
			case "not_met":
				if (result?.state === "paused") result = { state: "paused", iterations: details.turn ?? result.iterations };
				break;
			case "achieved":
				result = { state: "met", iterations: details.summary?.iterations ?? 0 };
				break;
			case "failed":
				result = {
					state: details.cause === "budget" ? "budget" : "impossible",
					iterations: details.summary?.iterations ?? 0,
				};
				break;
			case "cleared":
				result = undefined;
				break;
		}
	}
	return result;
}

export function goalExitCode(result: GoalResult): number {
	if (result.state === "impossible") return GOAL_IMPOSSIBLE_EXIT_CODE;
	if (result.state === "budget") return GOAL_BUDGET_EXIT_CODE;
	return 0;
}
