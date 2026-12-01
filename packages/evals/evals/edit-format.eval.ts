// Edit-format eval (audit finding 13, step 1): the same bug fixes through the current
// `edit` (oldText/newText), through the hashline-lite prototype (`read_tagged` + `edit_lines`) and through
// `apply_patch` (OpenCode audit finding 17, also on multi-file changes, where a patch may save calls).
// Each arm scores exact-file correctness; the harness records input/output tokens and cost per run,
// so the suites compare accuracy against the extra input the format costs. A second group (finding 11) runs edits
// whose first plausible oldText misses with `experimental.editMissHint` off and on, and reports the `read`s after
// the error. Paid: runs only with NYCODE_PROVIDER/NYCODE_MODEL set
// (npm run eval:edit -w packages/evals).

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect } from "vitest";
import { describeEval } from "vitest-evals";
import { createApplyPatchTool } from "@nycode/coding-agent";
import { failedEdits, MISS_HINT_CASES, MULTI_FILE_CASES, readsAfterEditError } from "../src/edit-format-cases.ts";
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
	{ arm: "apply_patch", tools: ["read", "apply_patch"], customTools: [createApplyPatchTool()] },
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

// Multi-file changes: every file must end equal to its fixed content.
for (const { arm, tools, customTools } of ARMS) {
	for (const testCase of MULTI_FILE_CASES) {
		const harness = createNycodeCodingAgentHarness({
			name: `edit-format multi-file ${arm}`,
			tools: [...tools],
			customTools: [...customTools],
			workspaceFiles: Object.fromEntries(testCase.files.map((file) => [file.path, file.buggy])),
			output: async ({ session }) =>
				Object.fromEntries(
					await Promise.all(
						testCase.files.map(async (file) => [
							file.path,
							await readFile(join(session.sessionManager.getCwd(), file.path), "utf8"),
						]),
					),
				),
		});
		describeEval(`Edit format, multi-file: ${arm}`, { harness }, (it) => {
			it(testCase.name, async ({ run }) => {
				const result = await run(`${testCase.task} Use the file tools; do not run shell commands.`);
				expect(result.output).toEqual(Object.fromEntries(testCase.files.map((file) => [file.path, file.fixed])));
				expect(result.usage.totalTokens).toBeGreaterThan(0);
			});
		});
	}
}

// Miss hint (finding 11): same cases with the hint off and on; compare `readsAfterError` and `failedEdits` between
// the suites. With `read` the model usually reads first and no edit fails; the edit-only variant makes it start from
// the prompt's text, so the hint is the only way back to the file's real text.
for (const tools of [["read", "edit"], ["edit"]]) for (const hint of [false, true]) {
	const arm = `${tools.join("+")}, miss hint ${hint ? "on" : "off"}`;
	for (const testCase of MISS_HINT_CASES) {
		const harness = createNycodeCodingAgentHarness({
			name: `edit-format ${arm}`,
			tools,
			workspaceFiles: { [testCase.path]: testCase.buggy },
			output: async ({ session }) => ({
				content: await readFile(join(session.sessionManager.getCwd(), testCase.path), "utf8"),
				readsAfterError: readsAfterEditError(session.messages),
				failedEdits: failedEdits(session.messages),
			}),
		});
		describeEval(`Edit format: ${arm}`, { harness }, (it) => {
			it(testCase.name, async ({ run }) => {
				// The edit tool reads the flag when the session builds its tools, which happens inside run().
				const previous = process.env.NYCODE_EXP_EDIT_MISS_HINT;
				process.env.NYCODE_EXP_EDIT_MISS_HINT = hint ? "1" : "0";
				try {
					const result = await run(`${testCase.task} Use the file tools; do not run shell commands.`);
					expect(result.output).toMatchObject({ content: testCase.fixed });
					expect(result.usage.totalTokens).toBeGreaterThan(0);
				} finally {
					if (previous === undefined) delete process.env.NYCODE_EXP_EDIT_MISS_HINT;
					else process.env.NYCODE_EXP_EDIT_MISS_HINT = previous;
				}
			});
		});
	}
}
