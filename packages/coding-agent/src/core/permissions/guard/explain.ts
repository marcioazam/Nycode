// Dry-run diagnostic view of the permission guard: explains which rules matched a tool call,
// what final verdict would be returned, and whether subagent non-waivability applies.
import {
	collectGuardFindings,
	evaluateGuardDecision,
	type GuardCall,
	type GuardVerdict,
	type NormalizedFinding,
} from "./decide.ts";
import type { GuardRuleId } from "./lex/tokens.ts";

export interface GuardExplanation {
	readonly tool: string;
	readonly verdict: GuardVerdict;
	readonly ruleId?: GuardRuleId;
	readonly matchedRules: readonly NormalizedFinding[];
	readonly isSubagent: boolean;
	readonly bypass: boolean;
	readonly mode?: string;
}

/** Evaluates `call` in dry-run mode (never writes audit logs) and returns a structured explanation. */
export function explainDecision(call: GuardCall): GuardExplanation {
	const collected = collectGuardFindings(call);
	const verdict = evaluateGuardDecision(call, collected);
	const matchedRules: readonly NormalizedFinding[] =
		collected.kind === "findings"
			? collected.items
			: collected.kind === "verdict" && collected.verdict.kind !== "allow"
				? [
						{
							level: collected.verdict.kind,
							reason: collected.verdict.reason,
							ruleId: collected.verdict.ruleId,
							nonWaivableInChild: true,
						},
					]
				: [];

	return {
		tool: call.tool,
		verdict,
		...(verdict.ruleId !== undefined ? { ruleId: verdict.ruleId } : {}),
		matchedRules,
		isSubagent: Boolean(call.isSubagent),
		bypass: call.bypass,
		...(call.mode !== undefined ? { mode: call.mode } : {}),
	};
}
