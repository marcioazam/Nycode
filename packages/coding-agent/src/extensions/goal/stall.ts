/**
 * Stall detection by repeated verdict reason (`experimental.goalStallOnRepeat`, OpenCode audit finding 08).
 *
 * Problem: the Stop-hook cap counts only turns that used no tool, so a loop that keeps running tools while the
 * judge says the same thing ("tests still fail on X") never pauses. Example: five turns of edits that change
 * nothing the judge cares about. Solution: pause once REPEAT_STALL_CAP verdicts in a row give the same reason.
 */

/** Not-met verdicts in a row with the same normalized reason that pause the goal. */
export const REPEAT_STALL_CAP = 3;

export interface ReasonStreak {
	/** Normalized reason of the latest verdict; empty before any. */
	reason: string;
	count: number;
}

export const NO_STREAK: ReasonStreak = { reason: "", count: 0 };

/** Case, punctuation and spacing differences are not progress; digits are kept, a changed count is. */
export function normalizeReason(reason: string): string {
	return reason
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();
}

/** The streak after one more verdict. A reason that normalizes to nothing never repeats. */
export function nextReasonStreak(previous: ReasonStreak, reason: string): ReasonStreak {
	const normalized = normalizeReason(reason);
	if (normalized === "") return NO_STREAK;
	return { reason: normalized, count: normalized === previous.reason ? previous.count + 1 : 1 };
}
