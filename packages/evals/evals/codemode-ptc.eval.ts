import { expect } from "vitest";
import { describeEval, StructuredOutputJudge, toolCalls } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";

/**
 * Class B paired eval suite for Achado 16:
 * Codemode out-of-band `payloads`, preflight syntax checks, image hoisting,
 * speculative PTC (sPTC), and durable `replay-completed` resumption.
 */

type PairedVariant = "baseline" | "candidate";

const PAIRED_VARIANTS: readonly PairedVariant[] = ["baseline", "candidate"];

function createFanoutModules(): Record<string, string> {
	const files: Record<string, string> = {};
	for (let index = 1; index <= 8; index += 1) {
		files[`src/mod-${index}.ts`] = `export const MODULE_${index}_TOKEN = "MOD_TOKEN_${index}";\n`;
	}
	return files;
}

function buildSettingsJson(variant: PairedVariant): string {
	return JSON.stringify(
		{
			codemode: {
				speculativePtc: variant === "candidate",
				preflight: variant === "candidate",
				imageHoisting: variant === "candidate",
			},
		},
		null,
		2,
	);
}

function registerSuite(variant: PairedVariant): void {
	const harness = createNycodeCodingAgentHarness({
		name: `codemode-ptc-${variant}`,
		tools: ["read", "write", "find", "grep", "codemode"],
		workspaceFiles: {
			".nycode/settings.json": buildSettingsJson(variant),
			...createFanoutModules(),
		},
		output: ({ response, session }) => {
			const codemodeCalls = session.messages.flatMap((message) =>
				message.role === "assistant"
					? message.content.filter((part) => part.type === "toolCall" && part.name === "codemode")
					: [],
			);
			const codemodeErrors = session.messages.filter(
				(message) => message.role === "toolResult" && message.toolName === "codemode" && message.isError,
			).length;
			const usedPayloads = codemodeCalls.some((part) => {
				if (part.type !== "toolCall") return false;
				return "payloads" in part.arguments;
			});
			const synthesizedAllEight = Array.from({ length: 8 }, (_, index) => `MOD_TOKEN_${index + 1}`).every((token) =>
				response.includes(token),
			);
			return {
				variant,
				codemodeCallCount: codemodeCalls.length,
				codemodeErrors,
				usedPayloads,
				synthesizedAllEight,
			};
		},
	});

	const judge = StructuredOutputJudge({
		expected: {
			variant,
			codemodeErrors: 0,
		},
		match: "strict",
		allowExtras: true,
	});

	describeEval(
		`Achado 16: Codemode payloads, preflight, image hoisting, sPTC, and replay-completed (${variant})`,
		{
			harness,
			judges: [judge],
			judgeThreshold: null,
		},
		(it) => {
			it("writes two files with nested template strings and regexes using out-of-band payloads and preflight", async ({
				run,
			}) => {
				const result = await run(
					"Use `codemode` (preferring out-of-band `payloads` to avoid double escaping) to create `generated/template.ts` with a nested template literal containing backticks and `${value}`, and `generated/regex.ts` with regex `/^([a-z0-9_-]+)\\/(\\d+)$/i`. Confirm zero syntax/escape errors on the first call.",
				);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
			});

			it("reads eight modules in parallel under sPTC with zero stale reads and synthesizes every token", async ({
				run,
			}) => {
				const result = await run(
					"Read all eight files `src/mod-1.ts` through `src/mod-8.ts` in parallel (using `codemode` with read-only sPTC calls when available) and list every `MOD_TOKEN_*` value verbatim. Also note how image hoisting preserves image content returned by inner tools.",
				);
				expect(result.errors).toEqual([]);
				expect(result.output.synthesizedAllEight).toBe(true);
			});

			it("resumes a multi-step fan-out using replay-completed without re-running completed branches", async ({
				run,
			}) => {
				const result = await run(
					"Demonstrate a 3-step `codemode` workflow over `src/mod-1.ts`, `src/mod-2.ts`, and `src/mod-3.ts` and explain how `replay-completed` (`resumeFromRunId`) reuses completed step outputs after a step-3 failure without re-executing steps 1 and 2.",
				);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
			});
		},
	);
}

for (const variant of PAIRED_VARIANTS) {
	registerSuite(variant);
}
