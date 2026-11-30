import { contentText } from "@nycode/ai";
import { expect } from "vitest";
import { describeEval, StructuredOutputJudge, toolCalls } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";

/**
 * Class B paired eval suite for Achado 18:
 * `find`/`grep` ergonomics: universal wildcard guard, `exclude`, smart-case + fuzzy fallback,
 * grouped git-annotated output, and opaque `cursor` pagination.
 */

type PairedVariant = "baseline" | "candidate";

const PAIRED_VARIANTS: readonly PairedVariant[] = ["baseline", "candidate"];
const TARGET_SYMBOL = "TokenBudgetGuard";

const CORE_FILE = [
	`export class ${TARGET_SYMBOL} {`,
	"	private readonly limit: number;",
	"	constructor(limit: number) { this.limit = limit; }",
	"	remaining(used: number): number { return Math.max(0, this.limit - used); }",
	"}",
].join("\n");

const TEST_FILE = `// Decoy test reference: ${TARGET_SYMBOL} should be excluded when filtering out test/.\n`;
const FIXTURE_FILE = `// Decoy fixture reference: ${TARGET_SYMBOL} should be excluded when filtering out fixtures/.\n`;

const REPEATED_MATCH_FILE = Array.from(
	{ length: 15 },
	(_, index) => `export const TELEMETRY_MARKER_${index + 1} = "telemetry_marker_hit_${index + 1}";`,
).join("\n");

function createPaginationFiles(): Record<string, string> {
	const files: Record<string, string> = {};
	for (let index = 1; index <= 25; index += 1) {
		const padded = String(index).padStart(2, "0");
		files[`src/paginated/entry-${padded}.ts`] = `export const ENTRY_${padded} = ${index};\n`;
	}
	return files;
}

function buildSettingsJson(variant: PairedVariant): string {
	return JSON.stringify(
		{
			search: {
				ergonomics: variant === "candidate",
				groupedGrepOutput: variant === "candidate",
				wildcardGuard: variant === "candidate",
			},
		},
		null,
		2,
	);
}

function registerSuite(variant: PairedVariant): void {
	const harness = createNycodeCodingAgentHarness({
		name: `find-grep-ergonomics-${variant}`,
		tools: ["read", "find", "grep", "ls"],
		workspaceFiles: {
			".nycode/settings.json": buildSettingsJson(variant),
			"packages/core/src/TokenBudget.ts": CORE_FILE,
			"packages/core/test/TokenBudget.test.ts": TEST_FILE,
			"fixtures/token-budget.txt": FIXTURE_FILE,
			"src/repeated.ts": REPEATED_MATCH_FILE,
			...createPaginationFiles(),
		},
		output: ({ response, session }) => {
			const grepResults = session.messages.flatMap((message) =>
				message.role === "toolResult" && message.toolName === "grep" ? [contentText(message.content)] : [],
			);
			const totalGrepChars = grepResults.reduce((sum, text) => sum + text.length, 0);
			const usedExclude = session.messages.some(
				(message) =>
					message.role === "assistant" &&
					message.content.some(
						(part) =>
							part.type === "toolCall" &&
							(part.name === "grep" || part.name === "find") &&
							"exclude" in part.arguments,
					),
			);
			return {
				variant,
				foundCoreSymbol: response.includes("packages/core/src/TokenBudget.ts") && response.includes(TARGET_SYMBOL),
				excludedDecoys:
					!response.includes("TokenBudget.test.ts") && !response.includes("fixtures/token-budget.txt"),
				countedFifteenMatches: response.includes("15"),
				countedTwentyFiveEntries: response.includes("25"),
				usedExclude,
				totalGrepChars,
			};
		},
	});

	const judge = StructuredOutputJudge({
		expected: {
			variant,
		},
		match: "strict",
		allowExtras: true,
	});

	describeEval(
		`Achado 18: Find and grep wildcard guard, exclude, smart-case, grouped git output, and cursor (${variant})`,
		{
			harness,
			judges: [judge],
			judgeThreshold: null,
		},
		(it) => {
			it("locates a mixed-case symbol excluding test/ and fixtures/ with smart-case and fuzzy fallback", async ({
				run,
			}) => {
				const result = await run(
					"Search for `tokenbudgetguard` (differing case) across the workspace using `grep` or `find`, explicitly excluding `test/` and `fixtures/` via `exclude`. Never pass a universal wildcard pattern like `.*` or `*`. Return only the production file path and exact class name.",
				);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
				expect(result.output.foundCoreSymbol).toBe(true);
				expect(result.output.excludedDecoys).toBe(true);
			});

			it("inspects 15 occurrences in one file using compact grouped git-aware grep output", async ({ run }) => {
				const result = await run(
					"Use `grep` for `telemetry_marker_hit_` in `src/repeated.ts` and report the exact match count (`15`).",
				);
				expect(result.errors).toEqual([]);
				expect(result.output.countedFifteenMatches).toBe(true);
			});

			it("paginates wide find results with cursor tokens without missing entries", async ({ run }) => {
				const result = await run(
					"List all files under `src/paginated/` using `find` (paginating with `limit` and `cursor` if truncated) and report the exact total file count (`25`).",
				);
				expect(result.errors).toEqual([]);
				expect(result.output.countedTwentyFiveEntries).toBe(true);
			});
		},
	);
}

for (const variant of PAIRED_VARIANTS) {
	registerSuite(variant);
}
