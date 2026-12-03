// Audit 18: optional token and time budgets for /goal.
import { describe, expect, it } from "vitest";
import { budgetStatus, parseGoalArgs } from "../../../src/extensions/goal/session.ts";

describe("/goal budget flags", () => {
	it("reads leading --budget-tokens and --max-minutes and keeps the condition", () => {
		expect(parseGoalArgs("--budget-tokens 50000 --max-minutes 30 all tests pass")).toEqual({
			kind: "goal",
			condition: "all tests pass",
			budget: { tokens: 50_000, timeMs: 1_800_000 },
		});
		expect(parseGoalArgs("  tests pass  ")).toEqual({ kind: "goal", condition: "tests pass" });
		expect(parseGoalArgs("")).toEqual({ kind: "goal", condition: "" });
	});

	it("rejects a non-positive value and a budget without a condition", () => {
		expect(parseGoalArgs("--budget-tokens zero x")).toMatchObject({ kind: "error" });
		expect(parseGoalArgs("--max-minutes -1 x")).toMatchObject({ kind: "error" });
		expect(parseGoalArgs("--budget-tokens 100")).toMatchObject({ kind: "error" });
	});
});

describe("goal budget status", () => {
	const budget = { tokens: 50_000, timeMs: 600_000 };

	it("is ok below 80%, warns once from 80%, and stops at 100%", () => {
		expect(budgetStatus(undefined, 1e9, 1e9, false)).toEqual({ kind: "ok" });
		expect(budgetStatus(budget, 39_999, 0, false)).toEqual({ kind: "ok" });
		expect(budgetStatus(budget, 40_000, 0, false)).toMatchObject({ kind: "warn" });
		expect(budgetStatus(budget, 45_000, 0, true)).toEqual({ kind: "ok" });
		expect(budgetStatus(budget, 50_000, 0, true)).toMatchObject({
			kind: "exhausted",
			reason: expect.stringContaining("Token budget"),
		});
		expect(budgetStatus(budget, 0, 600_000, true)).toMatchObject({
			kind: "exhausted",
			reason: expect.stringContaining("Time budget"),
		});
		expect(budgetStatus({ timeMs: 600_000 }, 0, 500_000, false)).toMatchObject({ kind: "warn" });
	});
});
