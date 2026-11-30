// Token budget of a /goal (audit finding 16): `/goal budget=200k <condition>` stops the loop once
// the goal's billable tokens (input + cache write + output; cache reads excluded) reach the budget.

import type { SessionReader, TokenUsage } from "./session.ts";

const BUDGET_PREFIX = /^budget=(\d+(?:\.\d+)?)([km]?)\s+/i;

/** The condition with an optional leading `budget=<N|Nk|Nm>` taken off. */
export function parseGoalBudget(args: string): { condition: string; tokenBudget?: number } {
	const match = BUDGET_PREFIX.exec(args);
	if (!match) return { condition: args };
	const scale = { "": 1, k: 1_000, m: 1_000_000 }[match[2].toLowerCase() as "" | "k" | "m"];
	const tokenBudget = Math.round(Number(match[1]) * scale);
	return { condition: args.slice(match[0].length).trim(), tokenBudget: tokenBudget > 0 ? tokenBudget : undefined };
}

/** Billable tokens of one usage: cache reads are cheap and repeat every turn, so they do not count. */
export function billableTokens(usage: TokenUsage | undefined): number {
	return (usage?.input ?? 0) + (usage?.cacheWrite ?? 0) + (usage?.output ?? 0);
}

/** Billable tokens of every assistant message on the branch. */
export function sessionBillableTokens(ctx: SessionReader): number {
	let total = 0;
	for (const entry of ctx.sessionManager.getBranch()) {
		if (entry.type === "message" && entry.message.role === "assistant")
			total += billableTokens(entry.message.usage as TokenUsage | undefined);
	}
	return total;
}

/** Used and remaining budget, or undefined for a goal without one. */
export function goalBudgetStatus(
	tokenBudget: number | undefined,
	used: number,
): { used: number; budget: number; exhausted: boolean } | undefined {
	if (tokenBudget === undefined) return undefined;
	return { used, budget: tokenBudget, exhausted: used >= tokenBudget };
}
