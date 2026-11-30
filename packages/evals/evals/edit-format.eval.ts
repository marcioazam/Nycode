// Edit-format eval (audit finding 13, step 1): the same bug fixes through the current
// `edit` (oldText/newText) and through the hashline-lite prototype (`read_tagged` + `edit_lines`).
// Each arm scores exact-file correctness; the harness records input/output tokens and cost per run,
// so the two suites compare accuracy against the extra input the line tags cost. Paid: runs only
// with NYCODE_PROVIDER/NYCODE_MODEL set (npm run eval:host -w packages/evals -- edit-format).

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect } from "vitest";
import { describeEval } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";
import { hashlineTools } from "../src/hashline-lite.ts";

/** A small file with one planted bug and the exact fixed content. */
export interface EditCase {
	name: string;
	path: string;
	buggy: string;
	fixed: string;
	task: string;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => `export const pad${i} = ${i};`).join("\n");

export const EDIT_CASES: EditCase[] = [
	{
		name: "off-by-one loop bound",
		path: "src/sum.ts",
		buggy: `${range(40)}\nexport function sum(xs: number[]): number {\n\tlet total = 0;\n\tfor (let i = 0; i <= xs.length; i++) total += xs[i];\n\treturn total;\n}\n${range(40)}\n`,
		fixed: `${range(40)}\nexport function sum(xs: number[]): number {\n\tlet total = 0;\n\tfor (let i = 0; i < xs.length; i++) total += xs[i];\n\treturn total;\n}\n${range(40)}\n`,
		task: "sum() in src/sum.ts reads past the end of the array. Fix only that bug.",
	},
	{
		name: "wrong comparison operator",
		path: "src/max.ts",
		buggy: `${range(25)}\nexport function max(a: number, b: number): number {\n\treturn a < b ? a : b;\n}\n${range(25)}\n`,
		fixed: `${range(25)}\nexport function max(a: number, b: number): number {\n\treturn a > b ? a : b;\n}\n${range(25)}\n`,
		task: "max() in src/max.ts returns the smaller value. Fix only that bug.",
	},
	{
		name: "duplicated similar lines, fix the second",
		path: "src/config.ts",
		buggy: `export const a = { retries: 3, timeoutMs: 1000 };\n${range(30)}\nexport const b = { retries: 3, timeoutMs: 1000 };\n`,
		fixed: `export const a = { retries: 3, timeoutMs: 1000 };\n${range(30)}\nexport const b = { retries: 3, timeoutMs: 5000 };\n`,
		task: "In src/config.ts, set timeoutMs of `b` (not `a`) to 5000. Change nothing else.",
	},
];

const ARMS = [
	{ arm: "replace (edit oldText/newText)", tools: ["read", "edit"], customTools: [] },
	{ arm: "hashline-lite (read_tagged + edit_lines)", tools: ["read_tagged", "edit_lines"], customTools: hashlineTools() },
] as const;

for (const { arm, tools, customTools } of ARMS) {
	for (const testCase of EDIT_CASES) {
		const harness = createNycodeCodingAgentHarness({
			name: `edit-format ${arm}`,
			tools: [...tools],
			customTools: [...customTools],
			workspaceFiles: { [testCase.path]: testCase.buggy },
			output: async ({ session }) => readFile(join(session.sessionManager.getCwd(), testCase.path), "utf8"),
		});
		describeEval(`Edit format: ${arm}`, { harness }, (it) => {
			it(testCase.name, async ({ run }) => {
				const result = await run(`${testCase.task} Use the file tools; do not run shell commands.`);
				expect(result.output).toBe(testCase.fixed);
				expect(result.usage.totalTokens).toBeGreaterThan(0);
			});
		});
	}
}
