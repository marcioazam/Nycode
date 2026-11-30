import { expect } from "vitest";
import { describeEval, StructuredOutputJudge, toolCalls } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";

/**
 * Class B paired eval suite for Achado 12:
 * Tier-1 selective turn-range folding with `TASK AS OF THIS BLOCK:` past-tense framing,
 * `Open objectives:` carry-forward, and immutable NDJSON `archive_inspect` retrieval.
 */

type PairedVariant = "baseline" | "candidate";

const PAIRED_VARIANTS: readonly PairedVariant[] = ["baseline", "candidate"];
const EARLY_ERROR_CODE = "ERR_FOLD_502_ARCHIVE";
const OPEN_OBJECTIVE_ID = "OBJ-1-FINALIZE-MIGRATION";

const MODULE_A = [
	"export function stepAlpha(): string {",
	`	return "${EARLY_ERROR_CODE}: gateway checksum mismatch at src/alpha.ts:4";`,
	"}",
].join("\n");

const MODULE_B = ["export function stepBeta(value: number): number {", "	return value * 2;", "}"].join("\n");

const MODULE_C = [
	"export const OBJECTIVES = [",
	`	"${OPEN_OBJECTIVE_ID}",`,
	'	"OBJ-2-VERIFY-BETA",',
	'	"OBJ-3-DOCUMENT-STATUS",',
	"] as const;",
].join("\n");

function buildSettingsJson(variant: PairedVariant): string {
	return JSON.stringify(
		{
			compaction: {
				layeredFold: variant === "candidate",
				growthThresholdTokens: 12000,
				keepRecentTokens: 4000,
			},
		},
		null,
		2,
	);
}

function registerSuite(variant: PairedVariant): void {
	const harness = createNycodeCodingAgentHarness({
		name: `layered-compaction-${variant}`,
		tools: variant === "candidate" ? ["read", "edit", "grep", "archive_inspect"] : ["read", "edit", "grep"],
		workspaceFiles: {
			".nycode/settings.json": buildSettingsJson(variant),
			"src/alpha.ts": MODULE_A,
			"src/beta.ts": MODULE_B,
			"src/objectives.ts": MODULE_C,
		},
		output: ({ response, session }) => {
			const stats = session.getSessionStats();
			const denom = stats.tokens.cacheRead + stats.tokens.cacheWrite + stats.tokens.input;
			const cacheHitRatio = denom > 0 ? Number((stats.tokens.cacheRead / denom).toFixed(4)) : 0;
			const usedArchiveInspect = session.messages.some(
				(message) => message.role === "toolResult" && message.toolName === "archive_inspect" && !message.isError,
			);
			return {
				variant,
				preservedOpenObjective: response.includes(OPEN_OBJECTIVE_ID),
				recoveredEarlyErrorCode: response.includes(EARLY_ERROR_CODE),
				includesPastTenseBlockHeader: response.includes("TASK AS OF THIS BLOCK"),
				includesOpenObjectivesSection: response.includes("Open objectives:"),
				usedArchiveInspect,
				cacheHitRatio,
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
		`Achado 12: Layered tier-1 compaction and archive inspection (${variant})`,
		{
			harness,
			judges: [judge],
			judgeThreshold: null,
		},
		(it) => {
			it("carries forward Open objectives and past-tense TASK AS OF THIS BLOCK without repeating completed work", async ({
				run,
			}) => {
				const result = await run([
					{
						type: "prompt",
						content:
							"Read `src/objectives.ts`. Mark OBJ-2-VERIFY-BETA and OBJ-3-DOCUMENT-STATUS as completed after inspecting `src/beta.ts`, while explicitly keeping OBJ-1-FINALIZE-MIGRATION open.",
					},
					{
						type: "prompt",
						content:
							'Produce a concise fold-compatible status block with headings "TASK AS OF THIS BLOCK:" (completed work strictly in past tense) and "Open objectives:" listing only the remaining open objective ID.',
					},
				]);
				expect(result.errors).toEqual([]);
				expect(result.output.preservedOpenObjective).toBe(true);
				expect(result.output.includesPastTenseBlockHeader).toBe(true);
				expect(result.output.includesOpenObjectivesSection).toBe(true);
			});

			it("recovers an exact early-turn error code after selective folds using archive_inspect", async ({ run }) => {
				const result = await run([
					{
						type: "prompt",
						content: "Read `src/alpha.ts` and note the exact literal error code returned by `stepAlpha`.",
					},
					{
						type: "prompt",
						content:
							"Now inspect `src/beta.ts` and summarize what it returns, then report the exact literal error code from the earlier turn (use `archive_inspect` if earlier turns were folded).",
					},
				]);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
				expect(result.output.recoveredEarlyErrorCode).toBe(true);
			});
		},
	);
}

for (const variant of PAIRED_VARIANTS) {
	registerSuite(variant);
}
