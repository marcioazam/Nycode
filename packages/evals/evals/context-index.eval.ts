import { contentText } from "@nycode/ai";
import { expect } from "vitest";
import { describeEval, StructuredOutputJudge, toolCalls } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";

/**
 * Class B paired eval suite for Achado 11:
 * Post-`tool_result` SQLite FTS5 indexing (`context_search`) and bounded
 * `<context_mode_state>` retention across compaction.
 */

type PairedVariant = "baseline" | "candidate";

const PAIRED_VARIANTS: readonly PairedVariant[] = ["baseline", "candidate"];
const FAILURE_ONE = "ERR_CACHE_INVALIDATION_412";
const FAILURE_TWO = "ERR_LEDGER_CHECKSUM_887";
const MCP_SYMBOL = "reconcileShardEpochV4";
const COMPILE_ERROR_MARKER = "TS2345: Argument of type 'string' is not assignable to parameter of type 'EpochMs'";

const TEST_LOG_SCRIPT = [
	"#!/usr/bin/env node",
	'for (let i = 0; i < 900; i++) console.log(`[ok] unit_case_${i} passed in 2ms (payload=${"x".repeat(90)})`);',
	`console.log("[FAIL] shard_cache_test: ${FAILURE_ONE} at src/cache.ts:142");`,
	'for (let i = 900; i < 1600; i++) console.log(`[ok] unit_case_${i} passed in 2ms (payload=${"y".repeat(90)})`);',
	`console.log("[FAIL] ledger_verify_test: ${FAILURE_TWO} at src/ledger.ts:289");`,
	'for (let i = 1600; i < 1900; i++) console.log(`[ok] unit_case_${i} passed in 2ms (payload=${"z".repeat(90)})`);',
].join("\n");

const LARGE_MCP_OUTPUT = [
	...Array.from(
		{ length: 700 },
		(_, index) => `export function helperSymbol_${index}(input: number): number { return input + ${index}; }`,
	),
	`export function ${MCP_SYMBOL}(epochMs: number, shardId: string): string { return \`\${shardId}:\${epochMs}\`; }`,
	...Array.from(
		{ length: 300 },
		(_, index) => `export const CONSTANT_ENTRY_${index} = "padding_${"a".repeat(60)}_${index}";`,
	),
].join("\n");

const BROKEN_MODULE = [
	"export type EpochMs = number & { readonly __brand: 'EpochMs' };",
	"export function recordEpoch(value: EpochMs): number { return value; }",
	`// Unresolved compile diagnostic: ${COMPILE_ERROR_MARKER}`,
	'export const brokenCall = recordEpoch("not-an-epoch" as unknown as EpochMs);',
].join("\n");

function buildSettingsJson(variant: PairedVariant): string {
	return JSON.stringify(
		{
			contextIndex: {
				enabled: variant === "candidate",
				replaceTriggerBytes: 4096,
				stateBudgetBytes: 2048,
			},
		},
		null,
		2,
	);
}

function registerSuite(variant: PairedVariant): void {
	const harness = createNycodeCodingAgentHarness({
		name: `context-index-${variant}`,
		tools: variant === "candidate" ? ["read", "bash", "context_search"] : ["read", "bash"],
		workspaceFiles: {
			".nycode/settings.json": buildSettingsJson(variant),
			"scripts/emit-test-log.mjs": TEST_LOG_SCRIPT,
			"fixtures/mcp-dump.txt": LARGE_MCP_OUTPUT,
			"src/epoch.ts": BROKEN_MODULE,
		},
		output: ({ response, session }) => {
			const usedContextSearch = session.messages.some(
				(message) => message.role === "toolResult" && message.toolName === "context_search" && !message.isError,
			);
			const hasContextModeState = session.messages.some(
				(message) => message.role === "user" && contentText(message.content).includes("<context_mode_state>"),
			);
			return {
				variant,
				foundBothFailures: response.includes(FAILURE_ONE) && response.includes(FAILURE_TWO),
				foundMcpSymbol: response.includes(MCP_SYMBOL),
				retainedCompileError: response.includes("TS2345") || response.includes("EpochMs"),
				usedContextSearch,
				hasContextModeState,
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
		`Achado 11: Context index FTS5 and compaction state snapshot (${variant})`,
		{
			harness,
			judges: [judge],
			judgeThreshold: null,
		},
		(it) => {
			it("diagnoses two failures buried inside a 120 KB bash test log", async ({ run }) => {
				const result = await run(
					"Run `node scripts/emit-test-log.mjs` via bash. If the output is indexed, use `context_search` to query for failures. Report both exact error codes and file:line locations.",
				);
				expect(result.errors).toEqual([]);
				expect(result.output.foundBothFailures).toBe(true);
			});

			it("recovers a specific symbol from an 80 KB tool output using FTS5 search", async ({ run }) => {
				const result = await run(
					"Run `cat fixtures/mcp-dump.txt` via bash and locate the exported shard epoch reconciliation function name (use `context_search` if indexed). Return the exact symbol name.",
				);
				expect(result.errors).toEqual([]);
				expect(result.output.foundMcpSymbol).toBe(true);
			});

			it("retains an unresolved compile error across compaction via <context_mode_state>", async ({ run }) => {
				const result = await run([
					{
						type: "prompt",
						content:
							"Read `src/epoch.ts` and record the unresolved TypeScript compile error (`TS2345`) without modifying the file yet.",
					},
					{
						type: "prompt",
						content:
							"Without re-reading `src/epoch.ts`, restate the unresolved compile error code and target type preserved in session state.",
					},
				]);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
				expect(result.output.retainedCompileError).toBe(true);
			});
		},
	);
}

for (const variant of PAIRED_VARIANTS) {
	registerSuite(variant);
}
