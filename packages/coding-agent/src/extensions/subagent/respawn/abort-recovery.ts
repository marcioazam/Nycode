/**
 * Pure planner for bounded single-attempt abort recovery:
 * grants at most 1 recovery attempt ONLY when a run ended via an empty
 * `provider-or-compaction` abort with no open tool calls and remaining budget.
 * Never recovers from explicit user aborts or timeouts.
 */

export interface AbortRecoveryInput {
	readonly abortSource: "user" | "provider-or-compaction" | "timeout";
	readonly hasOpenToolCalls: boolean;
	readonly hasAssistantText: boolean;
	readonly recoveryAttempts: number;
	readonly budgetExhausted: boolean;
}

export type AbortRecoveryPlan =
	| { readonly kind: "recover"; readonly reason: string }
	| { readonly kind: "skip"; readonly reason: string };

export const MAX_ABORT_RECOVERY_ATTEMPTS = 1;

/**
 * Pure decision function for recovering an aborted subagent turn.
 */
export function planAbortRecovery(input: AbortRecoveryInput): AbortRecoveryPlan {
	if (input.abortSource === "user") {
		return { kind: "skip", reason: "explicit user abort is never recovered" };
	}
	if (input.abortSource === "timeout") {
		return { kind: "skip", reason: "timeout abort is not eligible for empty-abort recovery" };
	}
	if (input.recoveryAttempts >= MAX_ABORT_RECOVERY_ATTEMPTS) {
		return { kind: "skip", reason: `abort recovery limit reached (${MAX_ABORT_RECOVERY_ATTEMPTS})` };
	}
	if (input.budgetExhausted) {
		return { kind: "skip", reason: "lane spawn budget is exhausted" };
	}
	if (input.hasOpenToolCalls) {
		return { kind: "skip", reason: "cannot auto-recover while tool calls are open" };
	}
	if (input.hasAssistantText) {
		return { kind: "skip", reason: "assistant already produced text; not an empty abort" };
	}
	return {
		kind: "recover",
		reason: "empty provider-or-compaction abort with no open tool calls",
	};
}
