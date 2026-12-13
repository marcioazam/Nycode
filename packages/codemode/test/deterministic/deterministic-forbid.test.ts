import { describe, expect, it } from "vitest";
import { CodemodeSandbox } from "../../src/index.ts";

const STARTED_AT = Date.UTC(2026, 0, 15, 10, 0, 0);

describe("CodemodeSandbox deterministic forbidNondeterministicGlobals", () => {
	it("throws DeterministicWorkflowError for Date.now(), new Date(), Date(), Math.random(), and performance.now()", async () => {
		const sandbox = new CodemodeSandbox();
		try {
			const cases: Array<{ label: string; code: string; expectedSubstring: string }> = [
				{ label: "Date.now()", code: "return Date.now();", expectedSubstring: "Date.now()" },
				{ label: "new Date()", code: "return new Date().toISOString();", expectedSubstring: "new Date()" },
				{ label: "Date()", code: "return Date();", expectedSubstring: "Date()" },
				{ label: "Math.random()", code: "return Math.random();", expectedSubstring: "Math.random()" },
				{
					label: "performance.now()",
					code: "return performance.now();",
					expectedSubstring: "performance.now()",
				},
				{
					label: "new Date(0).constructor.now()",
					code: "return new Date(0).constructor.now();",
					expectedSubstring: "Date.now()",
				},
			];

			for (const entry of cases) {
				const run = sandbox.start(entry.code, {
					startedAt: STARTED_AT,
					seed: 1,
					forbidNondeterministicGlobals: true,
					timeoutMs: 10_000,
					onCall: () => {},
				});
				const result = await run.result;
				expect(result.ok, entry.label).toBe(false);
				if (!result.ok) {
					expect(result.error.kind).toBe("script");
					expect(result.error.name).toBe("DeterministicWorkflowError");
					expect(result.error.message).toContain(entry.expectedSubstring);
				}
			}
		} finally {
			await sandbox.close();
		}
	});

	it("allows deterministic Date construction with explicit arguments and Date.UTC/Date.parse", async () => {
		const sandbox = new CodemodeSandbox();
		try {
			const run = sandbox.start(
				`
				const d = new Date(1700000000000);
				const utc = Date.UTC(2026, 0, 15, 10, 0, 0);
				const parsed = Date.parse("2026-01-15T10:00:00.000Z");
				return { iso: d.toISOString(), utc, parsed, isDate: d instanceof Date };
				`,
				{
					startedAt: STARTED_AT,
					seed: 1,
					forbidNondeterministicGlobals: true,
					timeoutMs: 10_000,
					onCall: () => {},
				},
			);
			const result = await run.result;
			expect(result.ok).toBe(true);
			if (result.ok) {
				expect(result.value).toEqual({
					iso: "2023-11-14T22:13:20.000Z",
					utc: STARTED_AT,
					parsed: STARTED_AT,
					isDate: true,
				});
			}
		} finally {
			await sandbox.close();
		}
	});

	it("keeps default deterministic start() allowing Date.now() and Math.random()", async () => {
		const sandbox = new CodemodeSandbox();
		try {
			const run = sandbox.start("return [Date.now(), typeof Math.random()];", {
				startedAt: STARTED_AT,
				seed: 7,
				timeoutMs: 10_000,
				onCall: () => {},
			});
			const result = await run.result;
			expect(result).toMatchObject({ ok: true, value: [STARTED_AT, "number"] });
		} finally {
			await sandbox.close();
		}
	});
});
